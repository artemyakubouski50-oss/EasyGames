import type { CaseConfig, CountdownParts, GiftPrize, PlayerState } from '../types/game';

export const NEW_YEAR_2027_MS = Date.UTC(2026, 11, 31, 21, 0, 0); // 2027-01-01 00:00 MSK
export const DAILY_CASE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function getCountdownTo2027(nowMs: number): CountdownParts {
  const diff = Math.max(0, NEW_YEAR_2027_MS - nowMs);
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isNewYear: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isNewYear: false };
}

export function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function formatStars(value: number): string {
  return Math.round(value).toLocaleString('ru-RU');
}

export function formatMultiplier(value: number): string {
  return `${value.toFixed(2)}×`;
}

// Lowered odds & tighter RTP across all games
export function calculateMinesMultiplier(
  totalCells: number,
  minesCount: number,
  revealedSafe: number
): number {
  if (revealedSafe <= 0) return 1;
  const safeTotal = totalCells - minesCount;
  if (revealedSafe > safeTotal || minesCount <= 0 || minesCount >= totalCells) {
    return 1;
  }
  let probability = 1;
  for (let i = 0; i < revealedSafe; i++) {
    probability *= (safeTotal - i) / (totalCells - i);
  }
  const raw = 0.82 / probability;
  return Math.max(1.03, Math.round(raw * 100) / 100);
}

export function generateMinesBoard(totalCells: number, minesCount: number, rng: () => number = Math.random): number[] {
  const indices = Array.from({ length: totalCells }, (_, i) => i);
  const clampedMines = Math.max(1, Math.min(totalCells - 1, minesCount));
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, clampedMines).sort((a, b) => a - b);
}

export function calculateUpgraderChance(targetMultiplier: number): number {
  const clamped = Math.max(1.2, Math.min(10, targetMultiplier));
  const chance = (0.76 / clamped) * 100;
  return Math.max(5, Math.min(62, Math.round(chance * 10) / 10));
}

export function resolveUpgraderRoll(chancePercent: number, rollPercent: number): boolean {
  return rollPercent >= 0 && rollPercent < chancePercent;
}

export const PLINKO_SLOTS = [3.5, 1.8, 1.1, 0.5, 0.25, 0.5, 1.1, 1.8, 3.5] as const;

export function computePlinkoPayout(bet: number, slotIndex: number): { multiplier: number; payout: number } {
  const safeIndex = Math.max(0, Math.min(PLINKO_SLOTS.length - 1, slotIndex));
  const multiplier = PLINKO_SLOTS[safeIndex];
  const payout = Math.round(bet * multiplier);
  return { multiplier, payout };
}

export type SlotSymbol = 'star' | 'gift' | 'snowflake' | 'diamond' | 'bell' | 'tree';

export function computeSlotPayout(bet: number, row: [SlotSymbol, SlotSymbol, SlotSymbol]): {
  multiplier: number;
  payout: number;
  label: string;
} {
  const [a, b, c] = row;
  if (a === b && b === c) {
    const table: Record<SlotSymbol, number> = {
      diamond: 7,
      star: 5,
      gift: 3.5,
      bell: 2.5,
      tree: 2,
      snowflake: 1.8,
    };
    const multiplier = table[a];
    return {
      multiplier,
      payout: Math.round(bet * multiplier),
      label: 'Три в ряд!',
    };
  }
  if (a === b || b === c || a === c) {
    const matched = a === b ? a : b === c ? b : a;
    const multiplier = matched === 'diamond' || matched === 'star' ? 1.2 : 1.05;
    return {
      multiplier,
      payout: Math.round(bet * multiplier),
      label: 'Пара совпала',
    };
  }
  return { multiplier: 0, payout: 0, label: 'Попробуйте ещё раз' };
}

// Lowered multipliers for Башня (formerly the 3-lane vertical bridge game)
export const TOWER_MULTIPLIERS = [1.14, 1.32, 1.54, 1.82, 2.18] as const;

export function calculateTowerMultiplier(stepsCleared: number): number {
  if (stepsCleared <= 0) return 1;
  const idx = Math.min(TOWER_MULTIPLIERS.length - 1, stepsCleared - 1);
  return TOWER_MULTIPLIERS[idx];
}

// Backwards-compatible alias kept clean for any reference
export const calculateGiftRoadMultiplier = calculateTowerMultiplier;

// Chicken Road-style horizontal game: Дорога подарков
export type RoadDifficulty = 'easy' | 'medium' | 'hard';

export const GIFT_ROAD_LANES: Record<RoadDifficulty, readonly number[]> = {
  easy: [1.08, 1.19, 1.32, 1.48, 1.66, 1.88, 2.15],
  medium: [1.15, 1.35, 1.60, 1.92, 2.34, 2.88, 3.60],
  hard: [1.28, 1.68, 2.25, 3.05, 4.20, 5.90, 8.40],
};

export function getRoadStepSafeProbability(difficulty: RoadDifficulty, stepIndex: number): number {
  const baseSafe: Record<RoadDifficulty, number> = {
    easy: 0.72,
    medium: 0.58,
    hard: 0.44,
  };
  const decay = Math.max(0, stepIndex) * 0.035;
  return Math.max(0.22, Math.round((baseSafe[difficulty] - decay) * 100) / 100);
}

export function getRoadMultiplier(difficulty: RoadDifficulty, stepsCleared: number): number {
  if (stepsCleared <= 0) return 1;
  const table = GIFT_ROAD_LANES[difficulty];
  return table[Math.min(table.length - 1, stepsCleared - 1)];
}

export function rollCrashPoint(rng: () => number = Math.random): number {
  const u = Math.max(0.001, Math.min(0.999, rng()));
  // Tighter curve with lower high-multiplier frequency
  if (u < 0.22) {
    return Math.round((1.02 + (u / 0.22) * 0.24) * 100) / 100;
  }
  const raw = 0.76 / (1 - u);
  return Math.max(1.03, Math.min(12, Math.round(raw * 100) / 100));
}

export function rollCasePrize(caseConfig: CaseConfig, rng: () => number = Math.random): GiftPrize {
  const totalWeight = caseConfig.prizes.reduce((sum, p) => sum + Math.max(1, p.weight), 0);
  let cursor = rng() * totalWeight;
  for (const prize of caseConfig.prizes) {
    cursor -= Math.max(1, prize.weight);
    if (cursor <= 0) {
      return prize;
    }
  }
  return caseConfig.prizes[caseConfig.prizes.length - 1];
}

export function getDailyCaseRemainingMs(lastOpenedAt: number | null, nowMs: number): number {
  if (!lastOpenedAt) return 0;
  return Math.max(0, lastOpenedAt + DAILY_CASE_COOLDOWN_MS - nowMs);
}

export function formatDurationMs(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${padTwo(hours)}:${padTwo(minutes)}:${padTwo(seconds)}`;
}

export function applyHistory(
  state: PlayerState,
  gameTitle: string,
  delta: number,
  detail: string,
  nowMs: number = Date.now()
): PlayerState {
  const nextStars = Math.max(0, Math.round(state.stars + delta));
  const entry = {
    id: `${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    gameTitle,
    delta: Math.round(delta),
    detail,
    timestamp: nowMs,
  };
  return {
    ...state,
    stars: nextStars,
    totalWon: delta > 0 ? state.totalWon + Math.round(delta) : state.totalWon,
    history: [entry, ...state.history].slice(0, 20),
  };
}
