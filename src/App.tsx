import {
  AlertTriangle,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  Flame,
  Grid3x3,
  Heart,
  Infinity as InfinityIcon,
  LogIn,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Star,
  Timer,
  Trophy,
  UserCheck,
  Volume2,
  VolumeX,
  WifiOff,
  XCircle,
  Zap,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { KeypadLayoutModal } from './components/KeypadLayoutModal';
import { MathRushGameOverModal } from './components/MathRushGameOverModal';
import { MathRushLeaderboardModal } from './components/MathRushLeaderboardModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SupportModal } from './components/SupportModal';
import { SutraGuideModal } from './components/SutraGuideModal';
import { TactileKeypad } from './components/TactileKeypad';
import { TimeoutModal } from './components/TimeoutModal';
import { TimerConfigModal } from './components/TimerConfigModal';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { auth, signInWithGoogle, signOutGoogle } from './lib/firebase';
import {
  loadPlayerProfileNickname,
  sanitizeNickname,
  savePlayerNickname,
  submitCloudMathRushScore,
  subscribeGlobalLeaderboard,
  type CloudLeaderboardEntry,
} from './lib/leaderboardService';
import {
  playCorrectSound,
  playErrorSound,
  playMilestoneSound,
  playSkipSound,
  playTapSound,
} from './lib/sound';
import {
  clearMathRushLeaderboard,
  loadHighScores,
  loadLastPlayerName,
  loadMathRushLeaderboard,
  loadPreferences,
  loadStreak,
  recordPracticeToday,
  saveHighScores,
  saveLastPlayerName,
  saveMathRushEntry,
  savePreferences,
  type KeypadLayout,
  type MathRushEntry,
  type StreakData,
  type TimeMode,
} from './lib/storage';
import {
  generateProblem,
  generateRandomSutraProblem,
  getSutraMeta,
  SUTRAS,
  type MathProblem,
  type SutraId,
} from './lib/vedicMath';

const MAX_INPUT_LENGTH = 10;
const MATH_RUSH_DURATION_MS = 180_000;
const MATH_RUSH_MAX_WRONG = 3;

type AppMode = 'practice' | 'math_rush';
type RushPhase = 'ready' | 'playing' | 'gameover';

interface FeedbackState {
  type: 'idle' | 'correct' | 'wrong' | 'skip';
  message?: string;
  revealedAnswer?: number;
  nonce: number;
}

function formatRushClock(ms: number): string {
  const totalSec = Math.max(0, Math.min(180, Math.ceil(ms / 1000)));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const initialPrefs = useMemo(() => loadPreferences(), []);
  const isOnline = useOnlineStatus();

  const [appMode, setAppMode] = useState<AppMode>('practice');
  const [selectedSutra, setSelectedSutra] = useState<SutraId>(initialPrefs.selectedSutra);
  const [timeMode, setTimeMode] = useState<TimeMode>(initialPrefs.timeMode);
  const [timerDuration, setTimerDuration] = useState<number>(initialPrefs.timerDuration);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialPrefs.soundEnabled);
  const [keypadLayout, setKeypadLayout] = useState<KeypadLayout>(initialPrefs.keypadLayout);
  const [highScores, setHighScores] = useState<Record<SutraId, number>>(() => loadHighScores());
  const [streak, setStreak] = useState<StreakData>(() => loadStreak());

  const [problem, setProblem] = useState<MathProblem>(() =>
    generateProblem(initialPrefs.selectedSutra)
  );
  const [input, setInput] = useState<string>('');
  const [score, setScore] = useState<number>(0);
  const [responseTimes, setResponseTimes] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState>({ type: 'idle', nonce: 0 });
  const [milestoneScore, setMilestoneScore] = useState<number | null>(null);

  const [timeLeft, setTimeLeft] = useState<number>(initialPrefs.timerDuration);
  const [isTimedOut, setIsTimedOut] = useState<boolean>(false);

  // Auth & Cloud Leaderboard state
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [playerNickname, setPlayerNickname] = useState<string>(() => loadLastPlayerName());
  const [cloudLeaderboard, setCloudLeaderboard] = useState<CloudLeaderboardEntry[]>([]);
  const [cloudLeaderboardError, setCloudLeaderboardError] = useState<string | null>(null);

  // Math Rush state
  const [rushPhase, setRushPhase] = useState<RushPhase>('ready');
  const [rushTimeLeftMs, setRushTimeLeftMs] = useState<number>(MATH_RUSH_DURATION_MS);
  const [rushCorrect, setRushCorrect] = useState<number>(0);
  const [rushWrong, setRushWrong] = useState<number>(0);
  const [rushEndReason, setRushEndReason] = useState<'timeout' | 'strikes'>('timeout');
  const [rushElapsedSec, setRushElapsedSec] = useState<number>(0);
  const [leaderboardEntries, setLeaderboardEntries] = useState<MathRushEntry[]>(() =>
    loadMathRushLeaderboard()
  );
  const [showLeaderboardModal, setShowLeaderboardModal] = useState<boolean>(false);
  const [showAccountModal, setShowAccountModal] = useState<boolean>(false);
  const [highlightLeaderboardId, setHighlightLeaderboardId] = useState<string | null>(null);

  const [showSutraMenu, setShowSutraMenu] = useState<boolean>(false);
  const [showTimerModal, setShowTimerModal] = useState<boolean>(false);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [showKeypadModal, setShowKeypadModal] = useState<boolean>(false);
  const [showSupportModal, setShowSupportModal] = useState<boolean>(false);

  const questionStartRef = useRef<number>(performance.now());
  const remainingMsRef = useRef<number>(initialPrefs.timerDuration * 1000);
  const rushRemainingMsRef = useRef<number>(MATH_RUSH_DURATION_MS);
  const rushWrongRef = useRef<number>(0);
  const rushCorrectRef = useRef<number>(0);
  const transitionTimeoutRef = useRef<number | null>(null);
  const milestoneTimeoutRef = useRef<number | null>(null);
  const sutraDropdownRef = useRef<HTMLDivElement | null>(null);
  const solvedRef = useRef<boolean>(false);

  rushWrongRef.current = rushWrong;
  rushCorrectRef.current = rushCorrect;

  const activeSutraMeta = useMemo(
    () => getSutraMeta(appMode === 'math_rush' ? problem.sutra : selectedSutra),
    [appMode, problem.sutra, selectedSutra]
  );

  const avgResponseTime = useMemo(() => {
    if (responseTimes.length === 0) return 0;
    const sum = responseTimes.reduce((acc, t) => acc + t, 0);
    return sum / responseTimes.length;
  }, [responseTimes]);

  const isTransitioning = feedback.type === 'correct' || feedback.type === 'skip' || (appMode === 'math_rush' && solvedRef.current && feedback.type === 'wrong');
  const isAnyUtilityModalOpen =
    showTimerModal ||
    showGuideModal ||
    showKeypadModal ||
    showSupportModal ||
    showLeaderboardModal ||
    showAccountModal;

  const isTimerPaused =
    appMode !== 'practice' ||
    isTimedOut ||
    isTransitioning ||
    isAnyUtilityModalOpen ||
    showSutraMenu;

  const isRushPaused =
    appMode !== 'math_rush' ||
    rushPhase !== 'playing' ||
    isTransitioning ||
    isAnyUtilityModalOpen;

  const isGameplayBlocked =
    appMode === 'practice'
      ? isTimedOut || isTransitioning
      : rushPhase !== 'playing' || isTransitioning;

  const clearPendingTransition = useCallback(() => {
    if (transitionTimeoutRef.current !== null) {
      window.clearTimeout(transitionTimeoutRef.current);
      transitionTimeoutRef.current = null;
    }
  }, []);

  const loadFreshProblem = useCallback(
    (sutra: SutraId, durationSec: number) => {
      clearPendingTransition();
      solvedRef.current = false;
      setProblem(generateProblem(sutra));
      setInput('');
      setFeedback({ type: 'idle', nonce: 0 });
      setIsTimedOut(false);
      remainingMsRef.current = durationSec * 1000;
      setTimeLeft(durationSec);
      questionStartRef.current = performance.now();
    },
    [clearPendingTransition]
  );

  const startMathRush = useCallback(() => {
    clearPendingTransition();
    solvedRef.current = false;
    setAppMode('math_rush');
    setRushPhase('playing');
    setRushCorrect(0);
    setRushWrong(0);
    setRushElapsedSec(0);
    setMilestoneScore(null);
    rushRemainingMsRef.current = MATH_RUSH_DURATION_MS;
    setRushTimeLeftMs(MATH_RUSH_DURATION_MS);
    setProblem(generateRandomSutraProblem());
    setInput('');
    setFeedback({ type: 'idle', nonce: 0 });
    setIsTimedOut(false);
    setShowSutraMenu(false);
    setShowLeaderboardModal(false);
    playTapSound(soundEnabled);
  }, [clearPendingTransition, soundEnabled]);

  const endMathRush = useCallback(
    (reason: 'timeout' | 'strikes', finalWrong: number) => {
      clearPendingTransition();
      solvedRef.current = false;
      const elapsed =
        reason === 'timeout'
          ? 180
          : Math.max(1, Math.round((MATH_RUSH_DURATION_MS - rushRemainingMsRef.current) / 1000));
      setRushEndReason(reason);
      setRushWrong(finalWrong);
      setRushElapsedSec(elapsed);
      setRushPhase('gameover');
    },
    [clearPendingTransition]
  );

  const switchToMathRushReady = useCallback(() => {
    clearPendingTransition();
    solvedRef.current = false;
    playTapSound(soundEnabled);
    setAppMode('math_rush');
    setRushPhase('ready');
    setRushCorrect(0);
    setRushWrong(0);
    setRushElapsedSec(0);
    setMilestoneScore(null);
    rushRemainingMsRef.current = MATH_RUSH_DURATION_MS;
    setRushTimeLeftMs(MATH_RUSH_DURATION_MS);
    setInput('');
    setFeedback({ type: 'idle', nonce: 0 });
    setIsTimedOut(false);
    setShowSutraMenu(false);
  }, [clearPendingTransition, soundEnabled]);

  const switchToPractice = useCallback(() => {
    clearPendingTransition();
    playTapSound(soundEnabled);
    setAppMode('practice');
    setRushPhase('ready');
    setMilestoneScore(null);
    loadFreshProblem(selectedSutra, timerDuration);
  }, [clearPendingTransition, soundEnabled, loadFreshProblem, selectedSutra, timerDuration]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudLeaderboard([]);
        setCloudLeaderboardError(null);
      }
    });
    return unsubscribe;
  }, []);

  // Load user's saved leaderboard nickname from Firestore when signed in
  const authUid = user?.uid ?? null;
  const authDisplayName = user?.displayName ?? '';
  useEffect(() => {
    if (!authReady || !authUid || !isOnline) return;
    let cancelled = false;
    loadPlayerProfileNickname(authUid)
      .then((savedNickname) => {
        if (cancelled) return;
        const localName = loadLastPlayerName();
        const resolved = savedNickname
          ? savedNickname
          : localName && localName !== 'Challenger'
          ? sanitizeNickname(localName)
          : sanitizeNickname(authDisplayName || 'Challenger');
        setPlayerNickname(resolved);
        saveLastPlayerName(resolved);
      })
      .catch(() => {
        if (cancelled) return;
        if (authDisplayName) {
          setPlayerNickname((prev) =>
            prev === 'Challenger' ? sanitizeNickname(authDisplayName) : prev
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, authUid, authDisplayName, isOnline]);

  // Subscribe to live global leaderboard only when auth is ready, user is signed in, and online
  useEffect(() => {
    if (!authReady || !authUid || !isOnline) return;
    setCloudLeaderboardError(null);
    const unsubscribe = subscribeGlobalLeaderboard(
      (entries) => {
        setCloudLeaderboard(entries);
        setCloudLeaderboardError(null);
      },
      (message) => {
        setCloudLeaderboardError(message);
      }
    );
    return unsubscribe;
  }, [authReady, authUid, isOnline]);

  // Persist preferences whenever sutra, timeMode, timerDuration, soundEnabled, or keypadLayout changes
  useEffect(() => {
    savePreferences({ selectedSutra, timeMode, timerDuration, soundEnabled, keypadLayout });
  }, [selectedSutra, timeMode, timerDuration, soundEnabled, keypadLayout]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      clearPendingTransition();
      if (milestoneTimeoutRef.current !== null) {
        window.clearTimeout(milestoneTimeoutRef.current);
      }
    };
  }, [clearPendingTransition]);

  // Close mobile sutra dropdown on outside click
  useEffect(() => {
    if (!showSutraMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (sutraDropdownRef.current && !sutraDropdownRef.current.contains(e.target as Node)) {
        setShowSutraMenu(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, [showSutraMenu]);

  // Smooth requestAnimationFrame countdown for Practice Timed Mode
  useEffect(() => {
    if (timeMode !== 'timed' || isTimerPaused) {
      return;
    }

    let frameId = 0;
    let lastTick = performance.now();

    const tick = (now: number) => {
      const delta = now - lastTick;
      lastTick = now;

      remainingMsRef.current = Math.max(0, remainingMsRef.current - delta);
      const nextSeconds = remainingMsRef.current / 1000;
      setTimeLeft(nextSeconds);

      if (remainingMsRef.current <= 0) {
        setIsTimedOut(true);
        setScore((prev) => prev - 1);
        playErrorSound(soundEnabled);
        return;
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [timeMode, isTimerPaused, soundEnabled]);

  // Smooth requestAnimationFrame 3-minute countdown for Math Rush
  useEffect(() => {
    if (isRushPaused) {
      return;
    }

    let frameId = 0;
    let lastTick = performance.now();

    const tick = (now: number) => {
      const delta = now - lastTick;
      lastTick = now;

      rushRemainingMsRef.current = Math.max(0, rushRemainingMsRef.current - delta);
      setRushTimeLeftMs(rushRemainingMsRef.current);

      if (rushRemainingMsRef.current <= 0) {
        if (rushCorrectRef.current > 0) {
          playMilestoneSound(soundEnabled);
        } else {
          playSkipSound(soundEnabled);
        }
        endMathRush('timeout', rushWrongRef.current);
        return;
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [isRushPaused, soundEnabled, endMathRush]);

  const handleSelectSutra = useCallback(
    (nextSutra: SutraId) => {
      setShowSutraMenu(false);
      if (nextSutra === selectedSutra && appMode === 'practice') return;
      playTapSound(soundEnabled);
      setAppMode('practice');
      setRushPhase('ready');
      setSelectedSutra(nextSutra);
      setScore(0);
      setResponseTimes([]);
      setMilestoneScore(null);
      loadFreshProblem(nextSutra, timerDuration);
    },
    [selectedSutra, appMode, timerDuration, soundEnabled, loadFreshProblem]
  );

  const handleSaveTimerConfig = useCallback(
    (nextMode: TimeMode, nextDuration: number) => {
      playTapSound(soundEnabled);
      setTimeMode(nextMode);
      setTimerDuration(nextDuration);
      remainingMsRef.current = nextDuration * 1000;
      setTimeLeft(nextDuration);
      setIsTimedOut(false);
      questionStartRef.current = performance.now();
    },
    [soundEnabled]
  );

  const completeCorrectAnswer = useCallback(() => {
    if (solvedRef.current) return;
    solvedRef.current = true;

    if (appMode === 'math_rush') {
      const nextCorrect = rushCorrect + 1;
      setRushCorrect(nextCorrect);
      setStreak((prev) => recordPracticeToday(prev));

      if (nextCorrect > 0 && nextCorrect % 10 === 0) {
        setMilestoneScore(nextCorrect);
        playMilestoneSound(soundEnabled);
        if (milestoneTimeoutRef.current !== null) {
          window.clearTimeout(milestoneTimeoutRef.current);
        }
        milestoneTimeoutRef.current = window.setTimeout(() => {
          setMilestoneScore(null);
        }, 1800);
      } else {
        playCorrectSound(soundEnabled);
      }

      setFeedback({
        type: 'correct',
        message: 'Correct! +1',
        nonce: Date.now(),
      });

      clearPendingTransition();
      transitionTimeoutRef.current = window.setTimeout(() => {
        solvedRef.current = false;
        setProblem(generateRandomSutraProblem());
        setInput('');
        setFeedback({ type: 'idle', nonce: 0 });
      }, 320);
      return;
    }

    const elapsedSec = Math.max(0.1, (performance.now() - questionStartRef.current) / 1000);
    const nextScore = score + 1;

    setScore(nextScore);
    setResponseTimes((prev) => [...prev, elapsedSec]);

    setHighScores((prev) => {
      if (nextScore > prev[selectedSutra]) {
        const updated = { ...prev, [selectedSutra]: nextScore };
        saveHighScores(updated);
        return updated;
      }
      return prev;
    });

    setStreak((prev) => recordPracticeToday(prev));

    if (nextScore > 0 && nextScore % 10 === 0) {
      setMilestoneScore(nextScore);
      playMilestoneSound(soundEnabled);
      if (milestoneTimeoutRef.current !== null) {
        window.clearTimeout(milestoneTimeoutRef.current);
      }
      milestoneTimeoutRef.current = window.setTimeout(() => {
        setMilestoneScore(null);
      }, 2200);
    } else {
      playCorrectSound(soundEnabled);
    }

    setFeedback({
      type: 'correct',
      message: 'Correct! +1',
      nonce: Date.now(),
    });

    clearPendingTransition();
    transitionTimeoutRef.current = window.setTimeout(() => {
      loadFreshProblem(selectedSutra, timerDuration);
    }, 520);
  }, [
    appMode,
    rushCorrect,
    score,
    selectedSutra,
    timerDuration,
    soundEnabled,
    clearPendingTransition,
    loadFreshProblem,
  ]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (isGameplayBlocked || solvedRef.current) return;
      if (input.length >= MAX_INPUT_LENGTH) return;

      const nextInput =
        input === '0' && digit === '0'
          ? input
          : input === '0' && digit !== '0'
          ? digit
          : input + digit;

      setInput(nextInput);
      setFeedback((prev) => (prev.type === 'wrong' ? { type: 'idle', nonce: prev.nonce } : prev));

      if (nextInput.length > 0 && Number(nextInput) === problem.answer) {
        completeCorrectAnswer();
      } else {
        playTapSound(soundEnabled);
      }
    },
    [
      isGameplayBlocked,
      input,
      problem.answer,
      soundEnabled,
      completeCorrectAnswer,
    ]
  );

  const handleClear = useCallback(() => {
    if (isGameplayBlocked || solvedRef.current) return;
    if (input.length > 0) {
      playTapSound(soundEnabled);
    }
    setInput('');
    setFeedback((prev) => (prev.type === 'wrong' ? { type: 'idle', nonce: prev.nonce } : prev));
  }, [isGameplayBlocked, input.length, soundEnabled]);

  const handleBackspace = useCallback(() => {
    if (isGameplayBlocked || solvedRef.current) return;
    if (input.length === 0) return;

    const nextInput = input.slice(0, -1);
    setInput(nextInput);
    setFeedback((prev) => (prev.type === 'wrong' ? { type: 'idle', nonce: prev.nonce } : prev));

    if (nextInput.length > 0 && Number(nextInput) === problem.answer) {
      completeCorrectAnswer();
    } else {
      playTapSound(soundEnabled);
    }
  }, [
    isGameplayBlocked,
    input,
    problem.answer,
    soundEnabled,
    completeCorrectAnswer,
  ]);

  const handleCheckAnswer = useCallback(() => {
    if (isGameplayBlocked || solvedRef.current) return;
    if (input.trim().length === 0) {
      playErrorSound(soundEnabled);
      setFeedback({
        type: 'wrong',
        message: 'Enter an answer first',
        nonce: Date.now(),
      });
      return;
    }

    const userAnswer = Number(input);
    if (userAnswer === problem.answer) {
      completeCorrectAnswer();
      return;
    }

    playErrorSound(soundEnabled);

    if (appMode === 'math_rush') {
      const nextWrong = rushWrong + 1;
      setRushWrong(nextWrong);
      setInput('');

      if (nextWrong >= MATH_RUSH_MAX_WRONG) {
        endMathRush('strikes', nextWrong);
        return;
      }

      solvedRef.current = true;
      setFeedback({
        type: 'wrong',
        message: `Wrong (${nextWrong}/${MATH_RUSH_MAX_WRONG}) · Ans: ${problem.answer.toLocaleString()}`,
        nonce: Date.now(),
      });

      clearPendingTransition();
      transitionTimeoutRef.current = window.setTimeout(() => {
        solvedRef.current = false;
        setProblem(generateRandomSutraProblem());
        setInput('');
        setFeedback({ type: 'idle', nonce: 0 });
      }, 650);
      return;
    }

    setScore((prev) => prev - 1);
    setInput('');
    setFeedback({
      type: 'wrong',
      message: 'Incorrect (−1) · Try again',
      nonce: Date.now(),
    });
  }, [
    isGameplayBlocked,
    input,
    problem.answer,
    soundEnabled,
    completeCorrectAnswer,
    appMode,
    rushWrong,
    endMathRush,
    clearPendingTransition,
  ]);

  const handleSkip = useCallback(() => {
    if (appMode !== 'practice' || isTimedOut || isTransitioning || solvedRef.current) return;
    playSkipSound(soundEnabled);
    setFeedback({
      type: 'skip',
      message: `Answer: ${problem.answer.toLocaleString()}`,
      revealedAnswer: problem.answer,
      nonce: Date.now(),
    });
    clearPendingTransition();
    transitionTimeoutRef.current = window.setTimeout(() => {
      loadFreshProblem(selectedSutra, timerDuration);
    }, 1050);
  }, [
    appMode,
    isTimedOut,
    isTransitioning,
    problem.answer,
    selectedSutra,
    timerDuration,
    soundEnabled,
    clearPendingTransition,
    loadFreshProblem,
  ]);

  const handleNewQuestion = useCallback(() => {
    if (appMode !== 'practice') return;
    playSkipSound(soundEnabled);
    loadFreshProblem(selectedSutra, timerDuration);
  }, [appMode, selectedSutra, timerDuration, soundEnabled, loadFreshProblem]);

  const persistLocalRushResult = useCallback(
    (playerName: string): string => {
      const cleanName = sanitizeNickname(playerName);
      saveLastPlayerName(cleanName);
      setPlayerNickname(cleanName);
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const entry: MathRushEntry = {
        id,
        playerName: cleanName,
        correct: rushCorrect,
        wrong: rushWrong,
        elapsedSec: rushElapsedSec,
        reason: rushEndReason,
        createdAt: new Date().toISOString(),
      };
      const updated = saveMathRushEntry(entry);
      setLeaderboardEntries(updated);
      setHighlightLeaderboardId(id);
      return id;
    },
    [rushCorrect, rushWrong, rushElapsedSec, rushEndReason]
  );

  const handleGoogleSignIn = useCallback(async () => {
    playTapSound(soundEnabled);
    const signedInUser = await signInWithGoogle();
    const existingNickname = await loadPlayerProfileNickname(signedInUser.uid).catch(() => null);
    const resolved = existingNickname
      ? existingNickname
      : sanitizeNickname(signedInUser.displayName || loadLastPlayerName());
    setPlayerNickname(resolved);
    saveLastPlayerName(resolved);
  }, [soundEnabled]);

  const handleGoogleSignOut = useCallback(async () => {
    playTapSound(soundEnabled);
    await signOutGoogle();
  }, [soundEnabled]);

  const handleSaveNickname = useCallback(
    async (nextNickname: string) => {
      if (!user) return;
      playTapSound(soundEnabled);
      const saved = await savePlayerNickname(user.uid, nextNickname);
      setPlayerNickname(saved);
    },
    [user, soundEnabled]
  );

  const handleSaveCloudAndViewLeaderboard = useCallback(
    async (nickname: string) => {
      if (!user) return;
      playTapSound(soundEnabled);
      const cleanName = sanitizeNickname(nickname, user.displayName || 'Challenger');
      const entryId = await submitCloudMathRushScore({
        uid: user.uid,
        playerName: cleanName,
        correct: rushCorrect,
        wrong: rushWrong,
        elapsedSec: rushElapsedSec,
        reason: rushEndReason,
      });
      setPlayerNickname(cleanName);
      setHighlightLeaderboardId(entryId);
      setRushPhase('ready');
      setShowLeaderboardModal(true);
    },
    [user, soundEnabled, rushCorrect, rushWrong, rushElapsedSec, rushEndReason]
  );

  const handleSignInAndSave = useCallback(
    async (nickname: string) => {
      playTapSound(soundEnabled);
      const signedInUser = await signInWithGoogle();
      const isDefaultPlaceholder = nickname.trim() === '' || nickname.trim() === 'Challenger';
      const chosenName =
        isDefaultPlaceholder && signedInUser.displayName
          ? sanitizeNickname(signedInUser.displayName)
          : sanitizeNickname(nickname, signedInUser.displayName || 'Challenger');

      const entryId = await submitCloudMathRushScore({
        uid: signedInUser.uid,
        playerName: chosenName,
        correct: rushCorrect,
        wrong: rushWrong,
        elapsedSec: rushElapsedSec,
        reason: rushEndReason,
      });
      setPlayerNickname(chosenName);
      setHighlightLeaderboardId(entryId);
      setRushPhase('ready');
      setShowLeaderboardModal(true);
    },
    [soundEnabled, rushCorrect, rushWrong, rushElapsedSec, rushEndReason]
  );

  const handleSaveLocalOnly = useCallback(
    (nickname: string) => {
      playTapSound(soundEnabled);
      persistLocalRushResult(nickname);
      setRushPhase('ready');
      setShowLeaderboardModal(true);
    },
    [soundEnabled, persistLocalRushResult]
  );

  const handlePlayAgainFromGameOver = useCallback(
    async (nickname: string | null) => {
      if (nickname !== null && user && isOnline) {
        const cleanName = sanitizeNickname(nickname, user.displayName || 'Challenger');
        const entryId = await submitCloudMathRushScore({
          uid: user.uid,
          playerName: cleanName,
          correct: rushCorrect,
          wrong: rushWrong,
          elapsedSec: rushElapsedSec,
          reason: rushEndReason,
        });
        setPlayerNickname(cleanName);
        setHighlightLeaderboardId(entryId);
      }
      startMathRush();
    },
    [user, isOnline, rushCorrect, rushWrong, rushElapsedSec, rushEndReason, startMathRush]
  );

  const handleClearLeaderboard = useCallback(() => {
    playTapSound(soundEnabled);
    const cleared = clearMathRushLeaderboard();
    setLeaderboardEntries(cleared);
    setHighlightLeaderboardId(null);
  }, [soundEnabled]);

  // Physical keyboard support (0-9, Enter, Backspace, Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        showTimerModal ||
        showGuideModal ||
        showKeypadModal ||
        showSupportModal ||
        showLeaderboardModal ||
        showAccountModal
      ) {
        if (e.key === 'Escape') {
          setShowTimerModal(false);
          setShowGuideModal(false);
          setShowKeypadModal(false);
          setShowSupportModal(false);
          setShowLeaderboardModal(false);
          setShowAccountModal(false);
        }
        return;
      }

      if (appMode === 'math_rush' && rushPhase === 'gameover') {
        return;
      }

      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        return;
      }

      if (showSutraMenu) {
        if (e.key === 'Escape') {
          setShowSutraMenu(false);
        }
        return;
      }

      if (appMode === 'math_rush' && rushPhase === 'ready') {
        if (e.key === 'Enter') {
          e.preventDefault();
          startMathRush();
        }
        return;
      }

      if (appMode === 'practice' && isTimedOut) {
        if (e.key === 'Enter') {
          e.preventDefault();
          loadFreshProblem(selectedSutra, timerDuration);
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleClear();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleCheckAnswer();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showTimerModal,
    showGuideModal,
    showKeypadModal,
    showSupportModal,
    showLeaderboardModal,
    showAccountModal,
    showSutraMenu,
    appMode,
    rushPhase,
    isTimedOut,
    selectedSutra,
    timerDuration,
    startMathRush,
    loadFreshProblem,
    handleDigit,
    handleBackspace,
    handleClear,
    handleCheckAnswer,
  ]);

  const timerProgressPct =
    appMode === 'math_rush'
      ? Math.max(0, Math.min(100, (rushTimeLeftMs / MATH_RUSH_DURATION_MS) * 100))
      : timeMode === 'timed' && timerDuration > 0
      ? Math.max(0, Math.min(100, (timeLeft / timerDuration) * 100))
      : 100;

  const isLowTime =
    appMode === 'math_rush' ? rushTimeLeftMs <= 15_000 : timeMode === 'timed' && timeLeft < 5;

  const answerBoxStateClass = (() => {
    switch (feedback.type) {
      case 'correct':
        return 'border-emerald-500 bg-emerald-500/10 shadow-[0_0_24px_rgba(16,185,129,0.2)] animate-success-pop';
      case 'wrong':
        return 'border-rose-500 bg-rose-500/10 animate-shake';
      case 'skip':
        return 'border-amber-500/80 bg-amber-500/10';
      default:
        return 'border-slate-700/80 bg-[#0F172A]/85';
    }
  })();

  const activeLeaderboardPreview = user && isOnline ? cloudLeaderboard : leaderboardEntries;
  const bestRushEntry = activeLeaderboardPreview[0] ?? null;

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0F172A] text-slate-100">
      {/* Compact Top App Bar */}
      <header className="shrink-0 border-b border-slate-800/80 bg-[#0F172A]/95 px-3 sm:px-6">
        <div className="mx-auto flex h-12 sm:h-14 max-w-6xl items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="truncate text-[14px] sm:text-lg font-bold tracking-tight text-slate-100">
              Vedic Math Trainer
            </h1>
            <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap shrink-0">
              by Engr. Caed Mark
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!isOnline && (
              <span
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 whitespace-nowrap"
                title="Running offline from local cache"
              >
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setShowAccountModal(true)}
              aria-label={user ? `Account profile (${playerNickname})` : 'Sign in with Google'}
              className={`inline-flex h-9 sm:h-10 items-center justify-center gap-1.5 rounded-lg border px-2 sm:px-2.5 text-xs font-medium transition active:scale-95 whitespace-nowrap shrink-0 ${
                user
                  ? 'border-emerald-500/40 bg-[#1E293B] text-emerald-300 hover:border-emerald-500/70'
                  : 'border-slate-800 bg-[#1E293B] text-slate-200 hover:border-slate-700'
              }`}
            >
              {user ? (
                <>
                  <UserCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span className="hidden sm:inline max-w-[96px] truncate">{playerNickname}</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign In</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playTapSound(true);
              }}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              aria-pressed={soundEnabled}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#1E293B] px-2 text-slate-300 transition hover:border-slate-700 hover:text-slate-100 active:scale-95 shrink-0"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowKeypadModal(true)}
              aria-label="Choose keypad layout"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#1E293B] px-2 sm:px-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-slate-100 active:scale-95 whitespace-nowrap shrink-0"
            >
              <Grid3x3 className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span className="hidden sm:inline">Keypad</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              aria-label="Open Sutra guide"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#1E293B] px-2 sm:px-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-slate-100 active:scale-95 whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span className="hidden sm:inline">Rule</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              aria-label="Feedback and support developer"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#1E293B] px-2 sm:px-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-slate-100 active:scale-95 whitespace-nowrap shrink-0"
            >
              <Heart className="h-4 w-4 text-rose-400" aria-hidden="true" />
              <span className="hidden md:inline">Support</span>
            </button>

            <button
              type="button"
              disabled={appMode === 'math_rush'}
              onClick={() => setShowTimerModal(true)}
              aria-label="Configure timer and practice mode"
              className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#1E293B] px-2 sm:px-3 text-xs font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800 active:scale-95 disabled:opacity-55 whitespace-nowrap shrink-0"
            >
              {appMode === 'math_rush' ? (
                <>
                  <Clock className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span className="font-math">3:00</span>
                </>
              ) : timeMode === 'timed' ? (
                <>
                  <Timer className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span className="font-math">{timerDuration}s</span>
                </>
              ) : (
                <>
                  <InfinityIcon className="h-4 w-4 text-sky-400" aria-hidden="true" />
                  <span className="hidden sm:inline">Unlimited</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="mx-auto flex flex-1 min-h-0 w-full max-w-6xl flex-col gap-2 sm:gap-4 px-3 sm:px-6 py-2 sm:py-4 lg:grid lg:grid-cols-12 lg:gap-6">
        {/* Left Column: Mode Switcher, Sutra Selector & Stats */}
        <section
          aria-label="Mode selection, sutra selector, and session statistics"
          className="shrink-0 flex flex-col gap-2 lg:col-span-5 lg:justify-between lg:gap-3"
        >
          {/* Mode Switcher + Leaderboard Trigger */}
          <div className="grid grid-cols-12 gap-1.5">
            <div className="col-span-9 grid grid-cols-2 rounded-xl border border-slate-800 bg-[#1E293B]/60 p-1">
              <button
                type="button"
                onClick={switchToPractice}
                aria-pressed={appMode === 'practice'}
                className={`flex min-h-[36px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
                  appMode === 'practice'
                    ? 'bg-slate-100 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Practice</span>
              </button>

              <button
                type="button"
                onClick={switchToMathRushReady}
                aria-pressed={appMode === 'math_rush'}
                className={`flex min-h-[36px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
                  appMode === 'math_rush'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-amber-300'
                }`}
              >
                <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Math Rush</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                setShowLeaderboardModal(true);
              }}
              aria-label="Open Math Rush leaderboard"
              className="col-span-3 flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-slate-800 bg-[#1E293B] px-2 text-xs font-semibold text-amber-300 transition hover:border-slate-700 hover:bg-slate-800 active:scale-95 whitespace-nowrap"
            >
              <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Ranks</span>
            </button>
          </div>

          {appMode === 'practice' ? (
            <>
              {/* Mobile Sutra Selector Dropdown */}
              <div className="relative lg:hidden" ref={sutraDropdownRef}>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSutraMenu((o) => !o)}
                    aria-expanded={showSutraMenu}
                    aria-haspopup="listbox"
                    className="flex min-h-[44px] flex-1 items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#1E293B] px-3.5 py-1.5 text-left transition hover:border-slate-600 active:scale-[0.99]"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-400 leading-none">
                        Active Sutra · Engr. Caed Mark
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-slate-100">
                        {activeSutraMeta.name}
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
                        showSutraMenu ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {showSutraMenu && (
                  <div
                    role="listbox"
                    aria-label="Select Vedic Math Sutra"
                    className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-[58dvh] overflow-y-auto rounded-xl border border-slate-700 bg-[#1E293B] shadow-2xl"
                  >
                    {SUTRAS.map((sutra) => {
                      const isActive = sutra.id === selectedSutra;
                      return (
                        <button
                          key={sutra.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onClick={() => handleSelectSutra(sutra.id)}
                          className={`flex w-full min-h-[48px] items-center justify-between gap-3 border-b border-slate-800/80 px-3.5 py-2.5 text-left last:border-b-0 transition ${
                            isActive
                              ? 'bg-amber-500/10 text-amber-300'
                              : 'text-slate-200 hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{sutra.name}</p>
                            <p className="truncate text-xs text-slate-400">{sutra.example}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-math text-xs text-slate-400">
                              Best {highScores[sutra.id]}
                            </span>
                            {isActive && (
                              <Check className="h-4 w-4 text-amber-400" aria-hidden="true" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Desktop Sutra Selector List */}
              <div className="hidden lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-2">
                <div className="flex shrink-0 items-center justify-between">
                  <h2 className="text-xs font-semibold tracking-wide text-slate-400">
                    Select Sutra
                  </h2>
                  <span className="text-xs text-slate-500">Switching resets session</span>
                </div>
                <div className="flex min-h-0 flex-col gap-1.5 overflow-y-auto pr-0.5">
                  {SUTRAS.map((sutra) => {
                    const isActive = sutra.id === selectedSutra;
                    return (
                      <button
                        key={sutra.id}
                        type="button"
                        onClick={() => handleSelectSutra(sutra.id)}
                        className={`flex w-full shrink-0 items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition ${
                          isActive
                            ? 'border-amber-500/70 bg-[#1E293B] shadow-sm'
                            : 'border-slate-800 bg-[#1E293B]/45 hover:border-slate-700 hover:bg-[#1E293B]/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-semibold ${
                              isActive ? 'text-amber-300' : 'text-slate-200'
                            }`}
                          >
                            {sutra.name}
                          </p>
                          <p className="mt-0.5 truncate font-math text-xs text-slate-400">
                            {sutra.example}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="block text-[11px] text-slate-400">Best</span>
                          <span className="font-math text-sm font-semibold text-slate-200">
                            {highScores[sutra.id]}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Desktop Sutra Mental Tip Card */}
                <div className="rounded-xl border border-slate-800 bg-[#1E293B]/45 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mental Rule</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {activeSutraMeta.ruleSummary}
                  </p>
                </div>
              </div>

              {/* Practice Live Stats Bar (4-column unboxed hairline-divided metrics) */}
              <div
                className="grid grid-cols-4 divide-x divide-slate-800 rounded-xl border border-slate-800 bg-[#1E293B]/65"
                aria-label="Live training statistics"
              >
                <div className="flex flex-col items-center justify-center px-1.5 py-1.5 sm:py-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <Star className="h-3 w-3 text-amber-400" aria-hidden="true" />
                    <span>Score</span>
                  </div>
                  <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-slate-100">
                    {score}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center px-1.5 py-1.5 sm:py-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <Timer className="h-3 w-3 text-sky-400" aria-hidden="true" />
                    <span>Avg</span>
                  </div>
                  <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-slate-100">
                    {avgResponseTime.toFixed(1)}s
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center px-1.5 py-1.5 sm:py-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <Trophy className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    <span>Best</span>
                  </div>
                  <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-slate-100">
                    {highScores[selectedSutra]}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center px-1.5 py-1.5 sm:py-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <Flame className="h-3 w-3 text-orange-400" aria-hidden="true" />
                    <span>Streak</span>
                  </div>
                  <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-slate-100">
                    {streak.count}d
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Desktop Math Rush Briefing & Top Ranks Preview */}
              <div className="hidden lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#1E293B]/60 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                    <Zap className="h-4 w-4" aria-hidden="true" />
                    <span>Math Rush Challenge</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-100">
                    Mixed Sutras · 3:00 Speed Run
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Solve random problems drawn from all 10 Vedic Math Sutras before the 3-minute
                    timer runs out. Reaching 3 wrong answers ends the run immediately.
                  </p>
                </div>

                <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-slate-800 bg-[#1E293B]/45 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                      <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>{user && isOnline ? 'Global Leaderboard' : 'Top Leaderboard'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLeaderboardModal(true)}
                      className="text-xs font-medium text-amber-400 hover:text-amber-300"
                    >
                      View All
                    </button>
                  </div>

                  {activeLeaderboardPreview.length === 0 ? (
                    <p className="my-auto text-center text-xs text-slate-400">
                      {user
                        ? 'Complete a run to set the first score on the global leaderboard.'
                        : 'Sign in with Google to view & join the global leaderboard.'}
                    </p>
                  ) : (
                    <div className="mt-2.5 divide-y divide-slate-800 overflow-hidden rounded-lg border border-slate-800 bg-[#0F172A]/70">
                      {activeLeaderboardPreview.slice(0, 5).map((entry, idx) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 shrink-0 font-math font-bold text-amber-400">
                              #{idx + 1}
                            </span>
                            <span className="truncate font-medium text-slate-200">
                              {entry.playerName}
                            </span>
                          </div>
                          <span className="shrink-0 font-math font-bold text-emerald-400">
                            {entry.correct} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Math Rush Live HUD (Mobile + Desktop) */}
              <div
                className="grid grid-cols-3 divide-x divide-slate-800 rounded-xl border border-slate-800 bg-[#1E293B]/75"
                aria-label="Math Rush live score and strikes"
              >
                <div className="flex flex-col items-center justify-center px-2 py-2 sm:py-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <Clock className="h-3 w-3 text-sky-400" aria-hidden="true" />
                    <span>Time</span>
                  </div>
                  <span
                    className={`mt-0.5 font-math text-sm sm:text-base font-bold ${
                      isLowTime ? 'text-rose-400' : 'text-slate-100'
                    }`}
                  >
                    {formatRushClock(rushTimeLeftMs)}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center px-2 py-2 sm:py-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    <span>Correct</span>
                  </div>
                  <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-emerald-400">
                    {rushCorrect}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center px-2 py-2 sm:py-2.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <XCircle className="h-3 w-3 text-rose-400" aria-hidden="true" />
                    <span>Wrong</span>
                  </div>
                  <span
                    className={`mt-0.5 font-math text-sm sm:text-base font-bold ${
                      rushWrong > 0 ? 'text-rose-400' : 'text-slate-100'
                    }`}
                  >
                    {rushWrong}/{MATH_RUSH_MAX_WRONG}
                  </span>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right Column: Active Problem Stage + Actions + Thumb Keypad */}
        <section
          aria-label="Active training workspace"
          className="flex flex-1 min-h-0 flex-col justify-between gap-2 sm:gap-3 lg:col-span-7"
        >
          {/* Problem & Answer Card */}
          <div className="relative flex flex-1 min-h-0 flex-col justify-between rounded-2xl border border-slate-800 bg-[#1E293B]/60 p-3 sm:p-5">
            {appMode === 'math_rush' && rushPhase === 'ready' ? (
              <div className="my-auto flex flex-col items-center justify-center px-2 py-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                  <Zap className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-3 text-lg sm:text-xl font-bold text-slate-100">
                  Math Rush · 3 Minutes
                </h2>
                <p className="mt-1.5 max-w-sm text-xs sm:text-sm leading-relaxed text-slate-300">
                  Random questions from all 10 Vedic Math Sutras. Score as many correct answers as
                  you can before 3:00 expires or 3 wrong answers end the run.
                </p>

                {bestRushEntry && (
                  <p className="mt-3 font-math text-xs font-semibold text-emerald-400">
                    Top Score: {bestRushEntry.correct} correct ({bestRushEntry.playerName})
                  </p>
                )}

                <div className="mt-4 flex w-full max-w-xs flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={startMathRush}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] whitespace-nowrap"
                  >
                    <Zap className="h-4 w-4" aria-hidden="true" />
                    <span>Start Math Rush</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      setShowLeaderboardModal(true);
                    }}
                    className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0F172A]/85 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98] whitespace-nowrap"
                  >
                    <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    <span>Leaderboard</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Top Bar inside Stage: Countdown Timer or Mode Label */}
                <div className="shrink-0">
                  {appMode === 'math_rush' ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-amber-300 truncate">
                          {activeSutraMeta.shortName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-math font-semibold ${
                            isLowTime ? 'text-rose-400' : 'text-slate-200'
                          }`}
                        >
                          {isLowTime && (
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{formatRushClock(rushTimeLeftMs)}</span>
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
                        role="progressbar"
                        aria-valuenow={Math.ceil(rushTimeLeftMs / 1000)}
                        aria-valuemin={0}
                        aria-valuemax={180}
                        aria-label="Remaining Math Rush time"
                      >
                        <div
                          className={`h-full rounded-full transition-[background-color] duration-150 ${
                            isLowTime ? 'bg-rose-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${timerProgressPct}%` }}
                        />
                      </div>
                    </div>
                  ) : timeMode === 'timed' ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-400 truncate">
                          {activeSutraMeta.shortName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-math font-semibold ${
                            isLowTime ? 'text-rose-400' : 'text-slate-300'
                          }`}
                        >
                          {isLowTime && (
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{timeLeft.toFixed(1)}s</span>
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
                        role="progressbar"
                        aria-valuenow={Math.round(timeLeft)}
                        aria-valuemin={0}
                        aria-valuemax={timerDuration}
                        aria-label="Remaining question time"
                      >
                        <div
                          className={`h-full rounded-full transition-[background-color] duration-150 ${
                            isLowTime ? 'bg-rose-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${timerProgressPct}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="truncate">{activeSutraMeta.shortName}</span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <InfinityIcon className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                        <span>Unlimited</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Celebratory 10-Point Milestone Highlight */}
                {milestoneScore !== null && (
                  <div
                    key={milestoneScore}
                    className="animate-milestone pointer-events-none absolute left-1/2 top-10 z-20 -translate-x-1/2 flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/20 px-3.5 py-1.5 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-md whitespace-nowrap"
                  >
                    <Award className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    <span>{milestoneScore}-Point Milestone!</span>
                  </div>
                )}

                {/* Center Problem & Answer Readout */}
                <div className="my-auto flex flex-col items-center justify-center gap-2 sm:gap-3.5 py-1">
                  {problem.topNumber !== undefined &&
                  problem.bottomNumber !== undefined &&
                  problem.operator ? (
                    <div
                      className="inline-grid grid-cols-[auto_1fr] items-baseline gap-x-3 sm:gap-x-4 font-math font-bold tracking-[0.08em] text-slate-50 text-[clamp(1.6rem,5.5vw,2.75rem)] leading-[1.18]"
                      aria-label={problem.display}
                    >
                      <span className="col-start-2 text-right">{problem.topNumber}</span>
                      <span className="col-start-1 text-amber-400 select-none" aria-hidden="true">
                        {problem.operator}
                      </span>
                      <span className="col-start-2 text-right">{problem.bottomNumber}</span>
                      <div className="col-span-2 mt-1.5 sm:mt-2 h-[2px] w-full rounded-full bg-slate-600/80" />
                    </div>
                  ) : problem.squareNumber !== undefined ? (
                    <div className="flex flex-col items-center gap-1 text-center">
                      <span className="text-xs sm:text-sm font-medium tracking-wide text-slate-400">
                        Square
                      </span>
                      <div
                        className="font-math font-bold tracking-[0.06em] text-slate-50 text-[clamp(1.8rem,6.2vw,3rem)] leading-tight"
                        aria-label={problem.display}
                      >
                        <span>{problem.squareNumber}</span>
                        <sup className="ml-0.5 text-[0.55em] text-amber-400">2</sup>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-center">
                      <span className="text-xs sm:text-sm font-medium tracking-wide text-slate-400">
                        Digital root of
                      </span>
                      <span className="font-math font-bold tracking-[0.08em] text-slate-50 text-[clamp(1.7rem,5.8vw,2.75rem)] leading-tight">
                        {problem.display.replace('Digital root of ', '')}
                      </span>
                    </div>
                  )}

                  {/* Tactile Answer Input Box */}
                  <div
                    key={feedback.nonce}
                    className={`flex w-full max-w-md flex-col items-center justify-center rounded-xl border-2 px-4 py-2 sm:py-3 transition-colors duration-150 ${answerBoxStateClass}`}
                  >
                    <div className="flex min-h-[32px] sm:min-h-[42px] items-center justify-center font-math text-2xl sm:text-3xl font-bold tracking-wider">
                      {input ? (
                        <span className="text-slate-50">{input}</span>
                      ) : (
                        <span className="text-sm sm:text-base font-normal tracking-normal text-slate-500">
                          Enter answer
                        </span>
                      )}
                    </div>

                    {feedback.type !== 'idle' && (
                      <div
                        className={`mt-1 flex items-center gap-1.5 text-xs font-medium ${
                          feedback.type === 'correct'
                            ? 'text-emerald-400'
                            : feedback.type === 'wrong'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {feedback.type === 'correct' && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {feedback.type === 'wrong' && (
                          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {feedback.type === 'skip' && (
                          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{feedback.message}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons Row */}
                {appMode === 'math_rush' ? (
                  <div className="shrink-0 grid grid-cols-12 gap-2">
                    <button
                      type="button"
                      onClick={handleCheckAnswer}
                      disabled={isGameplayBlocked}
                      className="col-span-8 flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Check Answer</span>
                    </button>

                    <button
                      type="button"
                      onClick={startMathRush}
                      className="col-span-4 flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0F172A]/80 px-2 py-2 text-xs sm:text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98] whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>Restart</span>
                    </button>
                  </div>
                ) : (
                  <div className="shrink-0 grid grid-cols-12 gap-2">
                    <button
                      type="button"
                      onClick={handleCheckAnswer}
                      disabled={isGameplayBlocked}
                      className="col-span-6 flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Check Answer</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSkip}
                      disabled={isGameplayBlocked}
                      className="col-span-3 flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[#0F172A]/80 px-2 py-2 text-xs sm:text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
                    >
                      <SkipForward
                        className="h-3.5 w-3.5 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span>Skip</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNewQuestion}
                      className="col-span-3 flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[#0F172A]/80 px-2 py-2 text-xs sm:text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98] whitespace-nowrap"
                    >
                      <RefreshCw
                        className="h-3.5 w-3.5 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span>New Q</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Tactile 3x4 Number Keypad in Bottom Thumb Zone */}
          <div className="shrink-0">
            <TactileKeypad
              layout={keypadLayout}
              onDigit={handleDigit}
              onClear={handleClear}
              onBackspace={handleBackspace}
              disabled={isGameplayBlocked}
            />
          </div>
        </section>
      </main>

      {/* Modals */}
      {showTimerModal && (
        <TimerConfigModal
          isOpen={showTimerModal}
          timeMode={timeMode}
          timerDuration={timerDuration}
          onClose={() => setShowTimerModal(false)}
          onSave={handleSaveTimerConfig}
        />
      )}

      <KeypadLayoutModal
        isOpen={showKeypadModal}
        currentLayout={keypadLayout}
        onSelect={(nextLayout) => {
          playTapSound(soundEnabled);
          setKeypadLayout(nextLayout);
        }}
        onClose={() => setShowKeypadModal(false)}
      />

      <SutraGuideModal
        isOpen={showGuideModal}
        sutra={activeSutraMeta}
        onClose={() => setShowGuideModal(false)}
      />

      <SupportModal
        isOpen={showSupportModal}
        onClose={() => setShowSupportModal(false)}
        onCopy={() => playTapSound(soundEnabled)}
      />

      <TimeoutModal
        isOpen={appMode === 'practice' && isTimedOut}
        problem={problem}
        onNext={() => loadFreshProblem(selectedSutra, timerDuration)}
      />

      <MathRushGameOverModal
        isOpen={appMode === 'math_rush' && rushPhase === 'gameover'}
        correct={rushCorrect}
        wrong={rushWrong}
        elapsedSec={rushElapsedSec}
        reason={rushEndReason}
        user={user}
        initialNickname={playerNickname}
        isOnline={isOnline}
        onSaveCloudAndViewLeaderboard={handleSaveCloudAndViewLeaderboard}
        onSignInAndSave={handleSignInAndSave}
        onSaveLocalOnly={handleSaveLocalOnly}
        onPlayAgain={handlePlayAgainFromGameOver}
        onExitToPractice={switchToPractice}
      />

      <MathRushLeaderboardModal
        isOpen={showLeaderboardModal}
        user={user}
        nickname={playerNickname}
        isOnline={isOnline}
        cloudEntries={cloudLeaderboard}
        cloudError={cloudLeaderboardError}
        localEntries={leaderboardEntries}
        highlightId={highlightLeaderboardId}
        onClose={() => setShowLeaderboardModal(false)}
        onStartRush={startMathRush}
        onClearLocal={handleClearLeaderboard}
        onSignIn={handleGoogleSignIn}
        onSaveNickname={handleSaveNickname}
      />

      <AccountModal
        isOpen={showAccountModal}
        user={user}
        nickname={playerNickname}
        isOnline={isOnline}
        onClose={() => setShowAccountModal(false)}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onSaveNickname={handleSaveNickname}
      />
    </div>
  );
}
