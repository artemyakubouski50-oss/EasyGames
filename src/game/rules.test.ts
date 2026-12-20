import assert from 'node:assert/strict';
import test from 'node:test';
import { CASES_CATALOG } from '../data/catalog';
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
  rollCasePrize,
  starsToRub,
  starsToTon,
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

test('gift road survival odds are raised and decrease gradually per step', () => {
  assert.ok(getRoadStepSafeProbability('easy', 0) >= 0.85);
  assert.ok(getRoadStepSafeProbability('medium', 0) >= 0.75);
  assert.ok(getRoadStepSafeProbability('hard', 0) >= 0.65);
  assert.ok(
    getRoadStepSafeProbability('medium', 0) > getRoadStepSafeProbability('medium', 3)
  );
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

test('slot payout reflects boosted triples and pairs', () => {
  assert.equal(computeSlotPayout(100, ['diamond', 'diamond', 'diamond']).payout, 800);
  assert.equal(computeSlotPayout(100, ['star', 'star', 'gift']).payout, 135);
  assert.equal(computeSlotPayout(100, ['bell', 'bell', 'tree']).payout, 115);
  assert.equal(computeSlotPayout(100, ['bell', 'tree', 'snowflake']).payout, 0);
});

test('daily free case drops mostly 0 stars and rarely 1-3 stars', () => {
  const daily = CASES_CATALOG.find((c) => c.isDaily);
  assert.ok(daily);
  assert.equal(rollCasePrize(daily, () => 0.1).starsValue, 0);
  assert.equal(rollCasePrize(daily, () => 0.85).starsValue, 0);
  const maxDaily = Math.max(...daily.prizes.map((p) => p.starsValue));
  assert.equal(maxDaily, 3);
});

test('plinko payout, bet clamping, RUB/TON conversions, and cooldown work', () => {
  assert.equal(computePlinkoPayout(100, 0).payout, 350);
  assert.equal(clampBet(5), 10);
  assert.equal(clampBet(175), 175);
  assert.equal(starsToRub(100, 1.8), 180);
  assert.equal(starsToTon(100, { starsRubRate: 1.8, tonRubRate: 360 }), 0.5);
  assert.equal(getDailyCaseRemainingMs(null, 1000), 0);
  assert.equal(formatDurationMs(3661 * 1000), '01:01:01');
});
