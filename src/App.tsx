import {
  AlertTriangle,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Flame,
  Grid3x3,
  Heart,
  Infinity as InfinityIcon,
  RefreshCw,
  SkipForward,
  Star,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  WifiOff,
  XCircle,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeypadLayoutModal } from './components/KeypadLayoutModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SupportModal } from './components/SupportModal';
import { SutraGuideModal } from './components/SutraGuideModal';
import { TactileKeypad } from './components/TactileKeypad';
import { TimeoutModal } from './components/TimeoutModal';
import { TimerConfigModal } from './components/TimerConfigModal';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  playCorrectSound,
  playErrorSound,
  playMilestoneSound,
  playSkipSound,
  playTapSound,
} from './lib/sound';
import {
  loadHighScores,
  loadPreferences,
  loadStreak,
  recordPracticeToday,
  saveHighScores,
  savePreferences,
  type KeypadLayout,
  type StreakData,
  type TimeMode,
} from './lib/storage';
import {
  generateProblem,
  getSutraMeta,
  SUTRAS,
  type MathProblem,
  type SutraId,
} from './lib/vedicMath';

const MAX_INPUT_LENGTH = 10;

interface FeedbackState {
  type: 'idle' | 'correct' | 'wrong' | 'skip';
  message?: string;
  revealedAnswer?: number;
  nonce: number;
}

export default function App() {
  const initialPrefs = useMemo(() => loadPreferences(), []);
  const isOnline = useOnlineStatus();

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

  const [showSutraMenu, setShowSutraMenu] = useState<boolean>(false);
  const [showTimerModal, setShowTimerModal] = useState<boolean>(false);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [showKeypadModal, setShowKeypadModal] = useState<boolean>(false);
  const [showSupportModal, setShowSupportModal] = useState<boolean>(false);

  const questionStartRef = useRef<number>(performance.now());
  const remainingMsRef = useRef<number>(initialPrefs.timerDuration * 1000);
  const transitionTimeoutRef = useRef<number | null>(null);
  const milestoneTimeoutRef = useRef<number | null>(null);
  const sutraDropdownRef = useRef<HTMLDivElement | null>(null);
  const solvedRef = useRef<boolean>(false);

  const activeSutraMeta = useMemo(() => getSutraMeta(selectedSutra), [selectedSutra]);

  const avgResponseTime = useMemo(() => {
    if (responseTimes.length === 0) return 0;
    const sum = responseTimes.reduce((acc, t) => acc + t, 0);
    return sum / responseTimes.length;
  }, [responseTimes]);

  const isTransitioning = feedback.type === 'correct' || feedback.type === 'skip';
  const isTimerPaused =
    isTimedOut ||
    isTransitioning ||
    showTimerModal ||
    showGuideModal ||
    showKeypadModal ||
    showSupportModal ||
    showSutraMenu;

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

  // Smooth requestAnimationFrame countdown for Timed Mode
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

  const handleSelectSutra = useCallback(
    (nextSutra: SutraId) => {
      setShowSutraMenu(false);
      if (nextSutra === selectedSutra) return;
      playTapSound(soundEnabled);
      setSelectedSutra(nextSutra);
      setScore(0);
      setResponseTimes([]);
      setMilestoneScore(null);
      loadFreshProblem(nextSutra, timerDuration);
    },
    [selectedSutra, timerDuration, soundEnabled, loadFreshProblem]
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
    score,
    selectedSutra,
    timerDuration,
    soundEnabled,
    clearPendingTransition,
    loadFreshProblem,
  ]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (isTimedOut || isTransitioning || solvedRef.current) return;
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
      isTimedOut,
      isTransitioning,
      input,
      problem.answer,
      soundEnabled,
      completeCorrectAnswer,
    ]
  );

  const handleClear = useCallback(() => {
    if (isTimedOut || isTransitioning || solvedRef.current) return;
    if (input.length > 0) {
      playTapSound(soundEnabled);
    }
    setInput('');
    setFeedback((prev) => (prev.type === 'wrong' ? { type: 'idle', nonce: prev.nonce } : prev));
  }, [isTimedOut, isTransitioning, input.length, soundEnabled]);

  const handleBackspace = useCallback(() => {
    if (isTimedOut || isTransitioning || solvedRef.current) return;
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
    isTimedOut,
    isTransitioning,
    input,
    problem.answer,
    soundEnabled,
    completeCorrectAnswer,
  ]);

  const handleCheckAnswer = useCallback(() => {
    if (isTimedOut || isTransitioning || solvedRef.current) return;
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
    } else {
      playErrorSound(soundEnabled);
      setScore((prev) => prev - 1);
      setInput('');
      setFeedback({
        type: 'wrong',
        message: 'Incorrect (−1) · Try again',
        nonce: Date.now(),
      });
    }
  }, [
    isTimedOut,
    isTransitioning,
    input,
    problem.answer,
    soundEnabled,
    completeCorrectAnswer,
  ]);

  const handleSkip = useCallback(() => {
    if (isTimedOut || isTransitioning || solvedRef.current) return;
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
    playSkipSound(soundEnabled);
    loadFreshProblem(selectedSutra, timerDuration);
  }, [selectedSutra, timerDuration, soundEnabled, loadFreshProblem]);

  // Physical keyboard support (0-9, Enter, Backspace, Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showTimerModal || showGuideModal || showKeypadModal || showSupportModal) {
        if (e.key === 'Escape') {
          setShowTimerModal(false);
          setShowGuideModal(false);
          setShowKeypadModal(false);
          setShowSupportModal(false);
        }
        return;
      }

      if (showSutraMenu) {
        if (e.key === 'Escape') {
          setShowSutraMenu(false);
        }
        return;
      }

      if (isTimedOut) {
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
    showSutraMenu,
    isTimedOut,
    selectedSutra,
    timerDuration,
    loadFreshProblem,
    handleDigit,
    handleBackspace,
    handleClear,
    handleCheckAnswer,
  ]);

  const timerProgressPct =
    timeMode === 'timed' && timerDuration > 0
      ? Math.max(0, Math.min(100, (timeLeft / timerDuration) * 100))
      : 100;
  const isLowTime = timeMode === 'timed' && timeLeft < 5;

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

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0F172A] text-slate-100">
      {/* Compact Top App Bar */}
      <header className="shrink-0 border-b border-slate-800/80 bg-[#0F172A]/95 px-3 sm:px-6">
        <div className="mx-auto flex h-12 sm:h-14 max-w-6xl items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="truncate text-[15px] sm:text-lg font-bold tracking-tight text-slate-100">
              Vedic Math Trainer
            </h1>
            <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap shrink-0">
              by Engr. Caed Mark
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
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
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playTapSound(true);
              }}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              aria-pressed={soundEnabled}
              className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-lg border border-slate-800 bg-[#1E293B] px-2 text-slate-300 transition hover:border-slate-700 hover:text-slate-100 active:scale-95 shrink-0"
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
              className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#1E293B] px-2 sm:px-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-slate-100 active:scale-95 whitespace-nowrap shrink-0"
            >
              <Grid3x3 className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span className="hidden sm:inline">Keypad</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              aria-label="Open Sutra guide"
              className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#1E293B] px-2 sm:px-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-slate-100 active:scale-95 whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span className="hidden sm:inline">Rule</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              aria-label="Feedback and support developer"
              className="inline-flex min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#1E293B] px-2 sm:px-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-slate-100 active:scale-95 whitespace-nowrap shrink-0"
            >
              <Heart className="h-4 w-4 text-rose-400" aria-hidden="true" />
              <span className="hidden md:inline">Support</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTimerModal(true)}
              aria-label="Configure timer and practice mode"
              className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-800 bg-[#1E293B] px-2 sm:px-3 text-xs font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800 active:scale-95 whitespace-nowrap shrink-0"
            >
              {timeMode === 'timed' ? (
                <>
                  <Timer className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span className="font-math">{timerDuration}s</span>
                </>
              ) : (
                <>
                  <InfinityIcon className="h-4 w-4 text-sky-400" aria-hidden="true" />
                  <span className="hidden xs:inline sm:inline">Unlimited</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="mx-auto flex flex-1 min-h-0 w-full max-w-6xl flex-col gap-2 sm:gap-4 px-3 sm:px-6 py-2 sm:py-4 lg:grid lg:grid-cols-12 lg:gap-6">
        {/* Left Column: Sutra Selector & Stats (Desktop sidebar + Mobile top controls) */}
        <section
          aria-label="Sutra selection and session statistics"
          className="shrink-0 flex flex-col gap-2 lg:col-span-5 lg:justify-between lg:gap-4"
        >
          {/* Mobile Sutra Selector Dropdown */}
          <div className="relative lg:hidden" ref={sutraDropdownRef}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSutraMenu((o) => !o)}
                aria-expanded={showSutraMenu}
                aria-haspopup="listbox"
                className="flex min-h-[44px] flex-1 items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#1E293B] px-3.5 py-2 text-left transition hover:border-slate-600 active:scale-[0.99]"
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
                className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-[60dvh] overflow-y-auto rounded-xl border border-slate-700 bg-[#1E293B] shadow-2xl"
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
                        {isActive && <Check className="h-4 w-4 text-amber-400" aria-hidden="true" />}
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

          {/* Live Stats Bar (4-column unboxed hairline-divided metrics) */}
          <div
            className="grid grid-cols-4 divide-x divide-slate-800 rounded-xl border border-slate-800 bg-[#1E293B]/65"
            aria-label="Live training statistics"
          >
            <div className="flex flex-col items-center justify-center px-1.5 py-2 sm:py-2.5">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <Star className="h-3 w-3 text-amber-400" aria-hidden="true" />
                <span>Score</span>
              </div>
              <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-slate-100">
                {score}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center px-1.5 py-2 sm:py-2.5">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <Timer className="h-3 w-3 text-sky-400" aria-hidden="true" />
                <span>Avg</span>
              </div>
              <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-slate-100">
                {avgResponseTime.toFixed(1)}s
              </span>
            </div>

            <div className="flex flex-col items-center justify-center px-1.5 py-2 sm:py-2.5">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <Trophy className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                <span>Best</span>
              </div>
              <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-slate-100">
                {highScores[selectedSutra]}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center px-1.5 py-2 sm:py-2.5">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <Flame className="h-3 w-3 text-orange-400" aria-hidden="true" />
                <span>Streak</span>
              </div>
              <span className="mt-0.5 font-math text-sm sm:text-base font-bold text-slate-100">
                {streak.count}d
              </span>
            </div>
          </div>
        </section>

        {/* Right Column: Active Problem Stage + Actions + Thumb Keypad */}
        <section
          aria-label="Active training workspace"
          className="flex flex-1 min-h-0 flex-col justify-between gap-2 sm:gap-3 lg:col-span-7"
        >
          {/* Problem & Answer Card */}
          <div className="relative flex flex-1 min-h-0 flex-col justify-between rounded-2xl border border-slate-800 bg-[#1E293B]/60 p-3 sm:p-5">
            {/* Top Bar inside Stage: Countdown Timer or Mode Label */}
            <div className="shrink-0">
              {timeMode === 'timed' ? (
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
                      {isLowTime && <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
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
            <div className="my-auto flex flex-col items-center justify-center gap-2.5 sm:gap-3.5 py-1">
              {problem.topNumber !== undefined &&
              problem.bottomNumber !== undefined &&
              problem.operator ? (
                <div
                  className="inline-grid grid-cols-[auto_1fr] items-baseline gap-x-3 sm:gap-x-4 font-math font-bold tracking-[0.08em] text-slate-50 text-[clamp(1.65rem,5.8vw,2.75rem)] leading-[1.18]"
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
                    className="font-math font-bold tracking-[0.06em] text-slate-50 text-[clamp(1.85rem,6.5vw,3rem)] leading-tight"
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
                  <span className="font-math font-bold tracking-[0.08em] text-slate-50 text-[clamp(1.75rem,6vw,2.75rem)] leading-tight">
                    {problem.display.replace('Digital root of ', '')}
                  </span>
                </div>
              )}

              {/* Tactile Answer Input Box */}
              <div
                key={feedback.nonce}
                className={`flex w-full max-w-md flex-col items-center justify-center rounded-xl border-2 px-4 py-2 sm:py-3 transition-colors duration-150 ${answerBoxStateClass}`}
              >
                <div className="flex min-h-[34px] sm:min-h-[42px] items-center justify-center font-math text-2xl sm:text-3xl font-bold tracking-wider">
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

            {/* Action Buttons Row: Check Answer, Skip, New Q */}
            <div className="shrink-0 grid grid-cols-12 gap-2">
              <button
                type="button"
                onClick={handleCheckAnswer}
                disabled={isTimedOut || isTransitioning}
                className="col-span-6 flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Check Answer</span>
              </button>

              <button
                type="button"
                onClick={handleSkip}
                disabled={isTimedOut || isTransitioning}
                className="col-span-3 flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[#0F172A]/80 px-2 py-2 text-xs sm:text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
              >
                <SkipForward className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span>Skip</span>
              </button>

              <button
                type="button"
                onClick={handleNewQuestion}
                className="col-span-3 flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[#0F172A]/80 px-2 py-2 text-xs sm:text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98] whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span>New Q</span>
              </button>
            </div>
          </div>

          {/* Tactile 3x4 Number Keypad in Bottom Thumb Zone */}
          <div className="shrink-0">
            <TactileKeypad
              layout={keypadLayout}
              onDigit={handleDigit}
              onClear={handleClear}
              onBackspace={handleBackspace}
              disabled={isTimedOut || isTransitioning}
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
        isOpen={isTimedOut}
        problem={problem}
        onNext={() => loadFreshProblem(selectedSutra, timerDuration)}
      />
    </div>
  );
}
