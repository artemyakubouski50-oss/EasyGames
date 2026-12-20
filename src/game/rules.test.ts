import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLINKO_SLOTS,
  calculateGiftRoadMultiplier,
  calculateMinesMultiplier,
  calculateUpgraderChance,
  computePlinkoPayout,
  computeSlotPayout,
  formatDurationMs,
  generateMinesBoard,
  getCountdownTo2027,
  getDailyCaseRemainingMs,
  resolveUpgraderRoll,
  rollCasePrize,
  rollCrashPoint,
} from './rules';
import type { CaseConfig } from '../types/game';

test('countdown to 2027 returns valid components before and after midnight', () => {
  const before = Date.UTC(2026, 11, 20, 17, 34, 45);
  const parts = getCountdownTo2027(before);
  assert.equal(parts.isNewYear, false);
  assert.equal(parts.days, 11);
  assert.equal(parts.hours, 3);
  assert.equal(parts.minutes, 25);
  assert.equal(parts.seconds, 15);

  const after = Date.UTC(2027, 0, 2, 0, 0, 0);
  const zero = getCountdownTo2027(after);
  assert.equal(zero.isNewYear, true);
  assert.equal(zero.days, 0);
});

test('mines multiplier increases monotonically with revealed safe tiles', () => {
  const m0 = calculateMinesMultiplier(25, 5, 0);
  const m1 = calculateMinesMultiplier(25, 5, 1);
  const m3 = calculateMinesMultiplier(25, 5, 3);
  assert.equal(m0, 1);
  assert.ok(m1 > m0);
  assert.ok(m3 > m1);
});

test('mines board generator creates unique sorted mine indices of requested length', () => {
  const board = generateMinesBoard(25, 5, () => 0.42);
  assert.equal(board.length, 5);
  assert.equal(new Set(board).size, 5);
  for (let i = 1; i < board.length; i++) {
    assert.ok(board[i] > board[i - 1]);
  }
});

test('upgrader chance decreases with higher target multiplier and clamps safely', () => {
  const low = calculateUpgraderChance(2);
  const high = calculateUpgraderChance(5);
  assert.ok(low > high);
  assert.ok(calculateUpgraderChance(100) >= 8);
  assert.ok(resolveUpgraderRoll(47, 10));
  assert.equal(resolveUpgraderRoll(47, 50), false);
});

test('plinko payout matches center and edge slot multipliers', () => {
  const edge = computePlinkoPayout(100, 0);
  const center = computePlinkoPayout(100, Math.floor(PLINKO_SLOTS.length / 2));
  assert.equal(edge.multiplier, 5.5);
  assert.equal(edge.payout, 550);
  assert.equal(center.multiplier, 0.4);
  assert.equal(center.payout, 40);
});

test('slot payout detects triples, pairs, and misses', () => {
  const triple = computeSlotPayout(100, ['diamond', 'diamond', 'diamond']);
  assert.equal(triple.multiplier, 12);
  assert.equal(triple.payout, 1200);

  const pair = computeSlotPayout(100, ['star', 'gift', 'star']);
  assert.equal(pair.multiplier, 2);
  assert.equal(pair.payout, 200);

  const miss = computeSlotPayout(100, ['tree', 'bell', 'gift']);
  assert.equal(miss.payout, 0);
});

test('gift road multiplier grows per cleared step and crash point respects bounds', () => {
  assert.equal(calculateGiftRoadMultiplier(0), 1);
  assert.ok(calculateGiftRoadMultiplier(3) > calculateGiftRoadMultiplier(1));
  assert.ok(rollCrashPoint(() => 0.5) >= 1.05);
  assert.ok(rollCrashPoint(() => 0.9999) <= 25);
});

test('daily case cooldown and weighted prize roll work deterministically', () => {
  const now = 1_000_000_000;
  assert.equal(getDailyCaseRemainingMs(null, now), 0);
  const remain = getDailyCaseRemainingMs(now - 60_000, now);
  assert.ok(remain > 0);
  assert.equal(formatDurationMs(3_661_000), '01:01:01');

  const sampleCase: CaseConfig = {
    id: 'test',
    name: 'Test',
    subtitle: 'Sub',
    price: 0,
    accentFrom: '#fff',
    accentTo: '#000',
    prizes: [
      { id: 'a', name: 'A', rarity: 'common', starsValue: 10, icon: 'star', weight: 80 },
      { id: 'b', name: 'B', rarity: 'legendary', starsValue: 500, icon: 'crown', weight: 20 },
    ],
  };
  assert.equal(rollCasePrize(sampleCase, () => 0.1).id, 'a');
  assert.equal(rollCasePrize(sampleCase, () => 0.95).id, 'b');
});
