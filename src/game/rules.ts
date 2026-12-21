import type { CaseConfig, GiftPrize, MarketRates, PlayerState } from '../types/game';

export const DAILY_CASE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const MIN_BET_RUB = 10;
export const MIN_DEPOSIT_RUB = 50;
export const TREASURY_TON_ADDRESS = 'UQBSWPH6iPhsB7A67czIBlBOCqyeoYgJFOHyTnPLT2zSTxyN';

export const DEFAULT_MARKET_RATES: MarketRates = {
  tonRubRate: 320,
  tonUsdRate: 3.4,
  updatedAt: Date.now(),
  source: 'fallback',
  giftTrends: {},
};

export function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatRub(rub: number): string {
  const safe = Number.isFinite(rub) ? rub : 0;
  const rounded = Math.abs(safe) >= 100 || Number.isInteger(safe) ? Math.round(safe) : Math.round(safe * 10) / 10;
  return `${rounded.toLocaleString('ru-RU')} ₽`;
}

export function rubToTon(rub: number, tonRubRate: number = DEFAULT_MARKET_RATES.tonRubRate): number {
  if (!Number.isFinite(tonRubRate) || tonRubRate <= 0) return 0;
  return Math.round((Math.max(0, rub) / tonRubRate) * 1000) / 1000;
}

export function formatTon(ton: number): string {
  const safe = Number.isFinite(ton) ? ton : 0;
  const decimals = safe > 0 && safe < 0.1 ? 3 : 2;
  return `${safe.toFixed(decimals)} TON`;
}

export function formatRubTonPair(rub: number, tonRubRate: number = DEFAULT_MARKET_RATES.tonRubRate): string {
  return `${formatRub(rub)} · ${formatTon(rubToTon(rub, tonRubRate))}`;
}

export function formatMultiplier(value: number): string {
  return `${value.toFixed(2)}×`;
}

export function clampBet(raw: number, fallback: number = MIN_BET_RUB): number {
  if (!Number.isFinite(raw)) return fallback;
  return Math.max(MIN_BET_RUB, Math.round(raw));
}

export function isValidTonAddress(raw: string): boolean {
  const trimmed = raw.trim();
  return /^(UQ|EQ|kQ|0Q)[A-Za-z0-9_-]{46}$/.test(trimmed) || /^-?\d+:[a-fA-F0-9]{64}$/.test(trimmed);
}

// Moscow-time (UTC+3) Sunday cashback countdown
export function getSundayCashbackCountdown(nowMs: number = Date.now()): {
  isSunday: boolean;
  msUntilNextSunday: number;
  label: string;
} {
  const mskOffset = 3 * 60 * 60 * 1000;
  const mskDate = new Date(nowMs + mskOffset);
  const day = mskDate.getUTCDay();
  if (day === 0) {
    return {
      isSunday: true,
      msUntilNextSunday: 0,
      label: 'Сегодня воскресенье — доступно!',
    };
  }
  const daysToNext = 7 - day;
  const nextSundayUtcMs = Date.UTC(
    mskDate.getUTCFullYear(),
    mskDate.getUTCMonth(),
    mskDate.getUTCDate() + daysToNext,
    0,
    0,
    0,
    0
  ) - mskOffset;
  const remaining = Math.max(0, nextSundayUtcMs - nowMs);
  const totalHours = Math.floor(remaining / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return {
    isSunday: false,
    msUntilNextSunday: remaining,
    label: days > 0 ? `До воскресенья: ${days} дн. ${hours} ч.` : `До воскресенья: ${hours} ч.`,
  };
}

// Mines multiplier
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
  const raw = 0.9 / probability;
  return Math.max(1.05, Math.round(raw * 100) / 100);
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

// Fair Upgrader odds: ×2 = 47.5% (95% RTP)
export function calculateUpgraderChance(targetMultiplier: number): number {
  const clamped = Math.max(1.05, Math.min(50, targetMultiplier));
  const chance = 95 / clamped;
  return Math.max(2, Math.min(90, Math.round(chance * 10) / 10));
}

export function resolveUpgraderRoll(chancePercent: number, rollPercent: number): boolean {
  return rollPercent >= 0 && rollPercent < chancePercent;
}

export const PLINKO_SLOTS = [3.5, 1.8, 1.1, 0.5, 0.3, 0.5, 1.1, 1.8, 3.5] as const;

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
      diamond: 8,
      star: 5.5,
      gift: 4,
      bell: 3,
      tree: 2.4,
      snowflake: 2,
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
    const multiplier = matched === 'diamond' || matched === 'star' ? 1.35 : 1.15;
    return {
      multiplier,
      payout: Math.round(bet * multiplier),
      label: 'Пара совпала',
    };
  }
  return { multiplier: 0, payout: 0, label: 'Попробуйте ещё раз' };
}

// Башня: max multiplier ×2.79
export const TOWER_MULTIPLIERS = [1.22, 1.48, 1.82, 2.24, 2.79] as const;

export function calculateTowerMultiplier(stepsCleared: number): number {
  if (stepsCleared <= 0) return 1;
  const idx = Math.min(TOWER_MULTIPLIERS.length - 1, stepsCleared - 1);
  return TOWER_MULTIPLIERS[idx];
}

// Дорога подарков (Chicken Road style)
export type RoadDifficulty = 'easy' | 'medium' | 'hard';

export const GIFT_ROAD_LANES: Record<RoadDifficulty, readonly number[]> = {
  easy: [1.1, 1.24, 1.4, 1.6, 1.82, 2.08, 2.4],
  medium: [1.18, 1.42, 1.72, 2.1, 2.58, 3.18, 3.95],
  hard: [1.32, 1.78, 2.42, 3.3, 4.55, 6.3, 8.8],
};

export function getRoadStepSafeProbability(difficulty: RoadDifficulty, stepIndex: number): number {
  const baseSafe: Record<RoadDifficulty, number> = {
    easy: 0.86,
    medium: 0.78,
    hard: 0.66,
  };
  const decay = Math.max(0, stepIndex) * 0.025;
  return Math.max(0.38, Math.round((baseSafe[difficulty] - decay) * 100) / 100);
}

export function getRoadMultiplier(difficulty: RoadDifficulty, stepsCleared: number): number {
  if (stepsCleared <= 0) return 1;
  const table = GIFT_ROAD_LANES[difficulty];
  return table[Math.min(table.length - 1, stepsCleared - 1)];
}

export function rollCrashPoint(rng: () => number = Math.random): number {
  const u = Math.max(0.001, Math.min(0.999, rng()));
  if (u < 0.14) {
    return Math.round((1.03 + (u / 0.14) * 0.22) * 100) / 100;
  }
  const raw = 0.88 / (1 - u);
  return Math.max(1.05, Math.min(20, Math.round(raw * 100) / 100));
}

export function rollCasePrize(caseConfig: CaseConfig, rng: () => number = Math.random): GiftPrize {
  const totalWeight = caseConfig.prizes.reduce((sum, p) => sum + Math.max(0, p.weight), 0);
  if (totalWeight <= 0) return caseConfig.prizes[0];
  let cursor = rng() * totalWeight;
  for (const prize of caseConfig.prizes) {
    cursor -= Math.max(0, prize.weight);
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
  const nextBal = Math.max(0, round2(state.balanceRub + delta));
  const entry = {
    id: `${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    gameTitle,
    delta: round2(delta),
    detail,
    timestamp: nowMs,
  };
  return {
    ...state,
    balanceRub: nextBal,
    totalWon: delta > 0 ? round2(state.totalWon + delta) : state.totalWon,
    history: [entry, ...state.history].slice(0, 25),
  };
}
