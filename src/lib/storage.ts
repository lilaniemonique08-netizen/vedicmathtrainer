import type { SutraId } from './vedicMath';

export type TimeMode = 'unlimited' | 'timed';
export type KeypadLayout = 'calculator' | 'phone';

export interface StreakData {
  count: number;
  lastDate: string | null;
}

export interface MathRushEntry {
  id: string;
  playerName: string;
  correct: number;
  wrong: number;
  elapsedSec: number;
  reason: 'timeout' | 'strikes';
  createdAt: string;
}

export interface PersistedPreferences {
  selectedSutra: SutraId;
  timeMode: TimeMode;
  timerDuration: number;
  highScores: Record<SutraId, number>;
  streak: StreakData;
}

const STORAGE_KEYS = {
  HIGH_SCORES: 'vmt_high_scores_v1',
  PREFERENCES: 'vmt_preferences_v1',
  STREAK: 'vmt_streak_v1',
  MATH_RUSH_LEADERBOARD: 'vmt_math_rush_leaderboard_v1',
  PLAYER_NAME: 'vmt_player_name_v1',
} as const;

const DEFAULT_HIGH_SCORES: Record<SutraId, number> = {
  nikhilam: 0,
  urdhva: 0,
  ekadhikena: 0,
  digital_root: 0,
  addition_subtraction: 0,
  proportionately: 0,
  base_multiplication: 0,
  osculation_11: 0,
  division_9: 0,
  squaring_base: 0,
};

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateString(date = new Date()): string {
  const yesterday = new Date(date);
  yesterday.setDate(yesterday.getDate() - 1);
  return getLocalDateString(yesterday);
}

export function loadHighScores(): Record<SutraId, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HIGH_SCORES);
    if (!raw) return { ...DEFAULT_HIGH_SCORES };
    const parsed = JSON.parse(raw) as Partial<Record<SutraId, number>>;
    return {
      nikhilam: typeof parsed.nikhilam === 'number' ? parsed.nikhilam : 0,
      urdhva: typeof parsed.urdhva === 'number' ? parsed.urdhva : 0,
      ekadhikena: typeof parsed.ekadhikena === 'number' ? parsed.ekadhikena : 0,
      digital_root: typeof parsed.digital_root === 'number' ? parsed.digital_root : 0,
      addition_subtraction:
        typeof parsed.addition_subtraction === 'number' ? parsed.addition_subtraction : 0,
      proportionately:
        typeof parsed.proportionately === 'number' ? parsed.proportionately : 0,
      base_multiplication:
        typeof parsed.base_multiplication === 'number' ? parsed.base_multiplication : 0,
      osculation_11: typeof parsed.osculation_11 === 'number' ? parsed.osculation_11 : 0,
      division_9: typeof parsed.division_9 === 'number' ? parsed.division_9 : 0,
      squaring_base: typeof parsed.squaring_base === 'number' ? parsed.squaring_base : 0,
    };
  } catch {
    return { ...DEFAULT_HIGH_SCORES };
  }
}

export function saveHighScores(highScores: Record<SutraId, number>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.HIGH_SCORES, JSON.stringify(highScores));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPreferences(): {
  selectedSutra: SutraId;
  timeMode: TimeMode;
  timerDuration: number;
  soundEnabled: boolean;
  keypadLayout: KeypadLayout;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PREFERENCES);
    if (!raw) {
      return {
        selectedSutra: 'nikhilam',
        timeMode: 'unlimited',
        timerDuration: 30,
        soundEnabled: true,
        keypadLayout: 'calculator',
      };
    }
    const parsed = JSON.parse(raw) as {
      selectedSutra?: SutraId;
      timeMode?: TimeMode;
      timerDuration?: number;
      soundEnabled?: boolean;
      keypadLayout?: KeypadLayout;
    };
    const validSutras: SutraId[] = [
      'nikhilam',
      'urdhva',
      'ekadhikena',
      'digital_root',
      'addition_subtraction',
      'proportionately',
      'base_multiplication',
      'osculation_11',
      'division_9',
      'squaring_base',
    ];
    const selectedSutra =
      parsed.selectedSutra && validSutras.includes(parsed.selectedSutra)
        ? parsed.selectedSutra
        : 'nikhilam';
    const timeMode: TimeMode = parsed.timeMode === 'timed' ? 'timed' : 'unlimited';
    const timerDuration =
      typeof parsed.timerDuration === 'number' &&
      parsed.timerDuration >= 5 &&
      parsed.timerDuration <= 300
        ? Math.round(parsed.timerDuration)
        : 30;
    const soundEnabled = typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true;
    const keypadLayout: KeypadLayout =
      parsed.keypadLayout === 'phone' ? 'phone' : 'calculator';
    return { selectedSutra, timeMode, timerDuration, soundEnabled, keypadLayout };
  } catch {
    return {
      selectedSutra: 'nikhilam',
      timeMode: 'unlimited',
      timerDuration: 30,
      soundEnabled: true,
      keypadLayout: 'calculator',
    };
  }
}

export function savePreferences(prefs: {
  selectedSutra: SutraId;
  timeMode: TimeMode;
  timerDuration: number;
  soundEnabled: boolean;
  keypadLayout: KeypadLayout;
}): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStreak(): StreakData {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STREAK);
    if (!raw) return { count: 0, lastDate: null };
    const parsed = JSON.parse(raw) as StreakData;
    const today = getLocalDateString();
    const yesterday = getYesterdayDateString();
    if (parsed.lastDate === today || parsed.lastDate === yesterday) {
      return {
        count: typeof parsed.count === 'number' && parsed.count > 0 ? parsed.count : 0,
        lastDate: parsed.lastDate,
      };
    }
    return { count: 0, lastDate: parsed.lastDate ?? null };
  } catch {
    return { count: 0, lastDate: null };
  }
}

export function recordPracticeToday(current: StreakData): StreakData {
  const today = getLocalDateString();
  if (current.lastDate === today && current.count > 0) {
    return current;
  }
  const yesterday = getYesterdayDateString();
  const nextCount = current.lastDate === yesterday ? current.count + 1 : 1;
  const updated: StreakData = { count: nextCount, lastDate: today };
  try {
    localStorage.setItem(STORAGE_KEYS.STREAK, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

const MAX_LEADERBOARD_ENTRIES = 20;

export function sortMathRushLeaderboard(entries: MathRushEntry[]): MathRushEntry[] {
  return [...entries].sort((a, b) => {
    if (b.correct !== a.correct) return b.correct - a.correct;
    if (a.wrong !== b.wrong) return a.wrong - b.wrong;
    if (a.elapsedSec !== b.elapsedSec) return a.elapsedSec - b.elapsedSec;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function loadMathRushLeaderboard(): MathRushEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MATH_RUSH_LEADERBOARD);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is MathRushEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as MathRushEntry).id === 'string' &&
        typeof (item as MathRushEntry).playerName === 'string' &&
        typeof (item as MathRushEntry).correct === 'number' &&
        typeof (item as MathRushEntry).wrong === 'number' &&
        typeof (item as MathRushEntry).elapsedSec === 'number'
    );
    return sortMathRushLeaderboard(valid).slice(0, MAX_LEADERBOARD_ENTRIES);
  } catch {
    return [];
  }
}

export function saveMathRushEntry(entry: MathRushEntry): MathRushEntry[] {
  const existing = loadMathRushLeaderboard();
  const next = sortMathRushLeaderboard([entry, ...existing]).slice(0, MAX_LEADERBOARD_ENTRIES);
  try {
    localStorage.setItem(STORAGE_KEYS.MATH_RUSH_LEADERBOARD, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function clearMathRushLeaderboard(): MathRushEntry[] {
  try {
    localStorage.removeItem(STORAGE_KEYS.MATH_RUSH_LEADERBOARD);
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function loadLastPlayerName(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PLAYER_NAME);
    return raw && raw.trim().length > 0 ? raw.trim().slice(0, 20) : 'Challenger';
  } catch {
    return 'Challenger';
  }
}

export function saveLastPlayerName(name: string): void {
  const clean = name.trim().slice(0, 20);
  if (!clean) return;
  try {
    localStorage.setItem(STORAGE_KEYS.PLAYER_NAME, clean);
  } catch {
    // Ignore storage quota errors
  }
}
