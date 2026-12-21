import assert from 'node:assert/strict';
import test from 'node:test';
import type { CaseConfig } from '../types/game';
import {
  calculateMinesMultiplier,
  calculateTowerMultiplier,
  calculateUpgraderChance,
  clampBet,
  computePlinkoPayout,
  computeSlotPayout,
  formatDurationMs,
  getDailyCaseRemainingMs,
  getRoadMultiplier,
  getRoadStepSafeProbability,
  getSundayCashbackCountdown,
  isValidTonAddress,
  rollCasePrize,
  rubToTon,
} from './rules';

test('upgrader chance gives exactly 47.5% at 2x and clamps cleanly', () => {
  assert.equal(calculateUpgraderChance(2), 47.5);
  assert.equal(calculateUpgraderChance(1.5), 63.3);
  assert.equal(calculateUpgraderChance(100), 2);
  assert.equal(calculateUpgraderChance(1), 90);
});

test('tower multipliers peak at 2.79x', () => {
  assert.equal(calculateTowerMultiplier(0), 1);
  assert.equal(calculateTowerMultiplier(1), 1.22);
  assert.equal(calculateTowerMultiplier(5), 2.79);
});

test('gift road survival odds decrease gradually per step', () => {
  assert.ok(getRoadStepSafeProbability('easy', 0) >= 0.85);
  assert.ok(getRoadStepSafeProbability('medium', 0) >= 0.75);
  assert.ok(getRoadStepSafeProbability('hard', 0) >= 0.65);
  assert.ok(getRoadStepSafeProbability('medium', 0) > getRoadStepSafeProbability('medium', 3));
  assert.ok(getRoadMultiplier('hard', 7) > getRoadMultiplier('easy', 7));
});

test('mines multiplier increases monotonically', () => {
  const m1 = calculateMinesMultiplier(25, 5, 1);
  const m2 = calculateMinesMultiplier(25, 5, 2);
  const m3 = calculateMinesMultiplier(25, 5, 3);
  assert.ok(m1 > 1);
  assert.ok(m2 > m1);
  assert.ok(m3 > m2);
});

test('slot payout reflects triples and pairs', () => {
  assert.equal(computeSlotPayout(100, ['diamond', 'diamond', 'diamond']).payout, 800);
  assert.equal(computeSlotPayout(100, ['star', 'star', 'gift']).payout, 135);
  assert.equal(computeSlotPayout(100, ['bell', 'bell', 'tree']).payout, 115);
  assert.equal(computeSlotPayout(100, ['bell', 'tree', 'snowflake']).payout, 0);
});

test('daily free case drops mostly 0 RUB and rarely 2-6 RUB', () => {
  const daily: CaseConfig = {
    id: 'daily-free',
    name: 'Ежедневный',
    subtitle: 'Тест',
    tag: 'DAILY',
    priceRub: 0,
    isDaily: true,
    accentFrom: '#1D6FE2',
    accentTo: '#38BDF8',
    prizes: [
      { id: 'd-0', name: 'Пусто (0 ₽)', emoji: '❄️', icon: 'snowflake', rarity: 'common', priceRub: 0, weight: 88, isCashOnly: true, category: 'cash' },
      { id: 'd-1', name: '2 ₽', emoji: '₽', icon: 'star', rarity: 'rare', priceRub: 2, weight: 8, isCashOnly: true, category: 'cash' },
      { id: 'd-2', name: '4 ₽', emoji: '₽', icon: 'star', rarity: 'epic', priceRub: 4, weight: 3, isCashOnly: true, category: 'cash' },
      { id: 'd-3', name: '6 ₽', emoji: '₽', icon: 'crown', rarity: 'legendary', priceRub: 6, weight: 1, isCashOnly: true, category: 'cash' },
    ],
  };
  assert.equal(rollCasePrize(daily, () => 0.1).priceRub, 0);
  assert.equal(rollCasePrize(daily, () => 0.85).priceRub, 0);
  assert.equal(rollCasePrize(daily, () => 0.995).priceRub, 6);
  const maxDaily = Math.max(...daily.prizes.map((p) => p.priceRub));
  assert.equal(maxDaily, 6);
});

test('plinko payout, bet clamping, RUB/TON conversion, TON address check, and Sunday cashback work', () => {
  assert.equal(computePlinkoPayout(100, 0).payout, 350);
  assert.equal(clampBet(5), 10);
  assert.equal(clampBet(175), 175);
  assert.equal(rubToTon(320, 320), 1);
  assert.equal(rubToTon(160, 320), 0.5);
  assert.equal(isValidTonAddress('UQBSWPH6iPhsB7A67czIBlBOCqyeoYgJFOHyTnPLT2zSTxyN'), true);
  assert.equal(isValidTonAddress('invalid-wallet'), false);
  assert.equal(getDailyCaseRemainingMs(null, 1000), 0);
  assert.equal(formatDurationMs(3661 * 1000), '01:01:01');
  // 2026-12-20 is Sunday UTC+3 (12:00 UTC = 15:00 MSK)
  assert.equal(getSundayCashbackCountdown(Date.UTC(2026, 11, 20, 12, 0, 0)).isSunday, true);
  // 2026-12-21 is Monday UTC+3
  assert.equal(getSundayCashbackCountdown(Date.UTC(2026, 11, 21, 12, 0, 0)).isSunday, false);
});
