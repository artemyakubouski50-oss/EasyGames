import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Gauge, Gift, Star, TrendingDown, TrendingUp } from 'lucide-react';
import { TELEGRAM_GIFTS_CATALOG } from '../../data/catalog';
import {
  MIN_BET_STARS,
  calculateUpgraderChance,
  formatMultiplier,
  formatRub,
  formatStars,
  resolveUpgraderRoll,
  starsToRub,
  starsToTon,
} from '../../game/rules';
import type { GiftPrize, MarketRates, OwnedGift } from '../../types/game';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { BetControl } from '../BetControl';
import { GiftEmojiBadge, rarityStyles } from '../GameArtwork';
import { GameModalShell } from '../GameModalShell';

interface UpgraderGameProps {
  stars: number;
  inventory: OwnedGift[];
  rates: MarketRates;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onUpgradeGiftResult: (
    stakedGift: OwnedGift | null,
    stakeStars: number,
    targetGift: GiftPrize,
    won: boolean
  ) => void;
  onClose: () => void;
}

type SpinSpeed = 'slow' | 'normal' | 'fast';

const SPEED_OPTIONS: { id: SpinSpeed; label: string; ms: number; spins: number }[] = [
  { id: 'slow', label: 'Медленная', ms: 3400, spins: 2160 },
  { id: 'normal', label: 'Обычная', ms: 1600, spins: 1440 },
  { id: 'fast', label: 'Быстрая', ms: 420, spins: 720 },
];

export const UpgraderGame: React.FC<UpgraderGameProps> = ({
  stars,
  inventory,
  rates,
  soundEnabled,
  onToggleSound,
  onUpgradeGiftResult,
  onClose,
}) => {
  const [stakeMode, setStakeMode] = useState<'stars' | 'gift'>('stars');
  const [bet, setBet] = useState(50);
  const [selectedGiftUid, setSelectedGiftUid] = useState<string | null>(inventory[0]?.uid ?? null);
  const [targetGiftId, setTargetGiftId] = useState<string>('tg-ring');
  const [speed, setSpeed] = useState<SpinSpeed>('normal');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'telegram' | 'nft'>('all');
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [resultText, setResultText] = useState('Выбери подарок Telegram/NFT и крути апгрейд');
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const stakedGift = stakeMode === 'gift' ? inventory.find((g) => g.uid === selectedGiftUid) || null : null;
  const stakeStars = stakeMode === 'gift' ? stakedGift?.starsValue || 0 : bet;

  const targetGift = useMemo(
    () => TELEGRAM_GIFTS_CATALOG.find((g) => g.id === targetGiftId) || TELEGRAM_GIFTS_CATALOG[0],
    [targetGiftId]
  );

  const visibleTargets = useMemo(() => {
    return TELEGRAM_GIFTS_CATALOG.filter((g) => {
      if (categoryFilter === 'telegram') return !g.isNft;
      if (categoryFilter === 'nft') return Boolean(g.isNft);
      return true;
    });
  }, [categoryFilter]);

  const multiplier = stakeStars > 0 ? targetGift.starsValue / stakeStars : 0;
  const chance = multiplier > 1 ? calculateUpgraderChance(multiplier) : 0;
  const validUpgrade =
    stakeStars >= MIN_BET_STARS &&
    (stakeMode === 'gift' ? Boolean(stakedGift) : stars >= stakeStars) &&
    targetGift.starsValue > stakeStars;

  const activeSpeed = SPEED_OPTIONS.find((s) => s.id === speed) || SPEED_OPTIONS[1];
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const winArcLength = (Math.max(0, Math.min(100, chance)) / 100) * circumference;

  const spin = () => {
    if (spinning || !validUpgrade) return;
    setSpinning(true);
    setResultText(`Крутим за ${targetGift.emoji} ${targetGift.name}...`);
    playClickSound(soundEnabled);
    triggerHaptic('light');

    const rollPercent = Math.random() * 100;
    const won = resolveUpgraderRoll(chance, rollPercent);
    const targetAngle = (rollPercent / 100) * 360;
    const nextRotation = rotation + activeSpeed.spins + ((targetAngle - (rotation % 360) + 360) % 360);
    setRotation(nextRotation);

    spinTimerRef.current = window.setTimeout(() => {
      spinTimerRef.current = null;
      setSpinning(false);
      onUpgradeGiftResult(stakeMode === 'gift' ? stakedGift : null, stakeStars, targetGift, won);
      if (won) {
        setResultText(`Победа! Выигран ${targetGift.emoji} ${targetGift.name} (${formatStars(targetGift.starsValue)} ★)!`);
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else {
        setResultText(`Мимо шанса (${chance.toFixed(1)}%). Попробуй ещё раз!`);
        playLoseSound(soundEnabled);
        triggerHaptic('error');
      }
      if (stakeMode === 'gift' && stakedGift) {
        setSelectedGiftUid(null);
      }
    }, activeSpeed.ms + 50);
  };

  return (
    <GameModalShell
      title="Апгрейдер"
      subtitle="Реальные подарки TG и NFT · честный ×2 = 47.5%"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {/* Live Wheel + Target Summary */}
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-[#CBE0FD] bg-gradient-to-b from-white to-[#EAF3FF] p-4 shadow-sm sm:flex-row sm:justify-around">
          <div className="relative flex h-52 w-52 shrink-0 items-center justify-center rounded-full border border-[#CBE0FD] bg-white shadow-inner">
            <svg viewBox="0 0 220 220" className="h-48 w-48 -rotate-90">
              <circle cx="110" cy="110" r={radius} fill="none" stroke="#DCE8FA" strokeWidth="18" />
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="#1D6FE2"
                strokeWidth="18"
                strokeLinecap="round"
                strokeDasharray={`${winArcLength} ${circumference}`}
              />
            </svg>

            <div
              className="pointer-events-none absolute inset-0 flex items-start justify-center"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: spinning
                  ? `transform ${activeSpeed.ms}ms cubic-bezier(0.12, 0.85, 0.2, 1)`
                  : 'none',
              }}
            >
              <div className="mt-1.5 h-8 w-3 rounded-full bg-[#F59E0B] shadow-md ring-2 ring-white" />
            </div>

            <div className="pointer-events-none absolute flex flex-col items-center text-center">
              <span className="text-[10px] font-bold uppercase tracking-wide text-[#506A8E]">Шанс</span>
              <span className="font-display text-3xl font-extrabold text-[#0B2342] tabular-nums">
                {chance > 0 ? `${chance.toFixed(1)}%` : '—'}
              </span>
              <span className="text-[11px] font-extrabold text-[#1558BD] tabular-nums">
                {multiplier > 1 ? formatMultiplier(multiplier) : 'Выше ставки'}
              </span>
            </div>
          </div>

          <div className="flex w-full max-w-[240px] flex-col items-center gap-2 rounded-2xl border border-[#D4E3FA] bg-white p-3.5 text-center">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1558BD]">
              {targetGift.isNft ? 'NFT Цель' : 'Подарок TG'}
            </span>
            <GiftEmojiBadge emoji={targetGift.emoji} size="xl" />
            <p className="font-display text-base font-extrabold text-[#0B2342]">{targetGift.name}</p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold tabular-nums">
              <span className="inline-flex items-center gap-0.5 text-[#92400E]">
                <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                {formatStars(targetGift.starsValue)}
              </span>
              <span className="text-[#94A3B8]">·</span>
              <span className="text-[#0B2342]">
                {formatRub(starsToRub(targetGift.starsValue, rates.starsRubRate))}
              </span>
            </div>
            <p className="text-[10px] font-semibold text-[#506A8E] tabular-nums">
              ≈ {starsToTon(targetGift.starsValue, rates)} TON
            </p>
          </div>
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{resultText}</p>

        {/* Speed Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4E3FA] bg-white px-4 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B2342]">
            <Gauge className="h-4 w-4 text-[#1D6FE2]" />
            Скорость крутки
          </span>
          <div className="flex gap-1.5">
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={spinning}
                onClick={() => setSpeed(opt.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  speed === opt.id
                    ? 'bg-[#0B2342] text-white'
                    : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stake Mode (Stars vs Owned Gift) */}
        <div className="rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl bg-[#EEF4FC] p-1">
            <button
              type="button"
              disabled={spinning}
              onClick={() => setStakeMode('stars')}
              className={`rounded-lg py-1.5 text-xs font-bold transition ${
                stakeMode === 'stars' ? 'bg-white text-[#1D6FE2] shadow-xs' : 'text-[#506A8E]'
              }`}
            >
              Ставка звёздами
            </button>
            <button
              type="button"
              disabled={spinning}
              onClick={() => {
                setStakeMode('gift');
                if (!selectedGiftUid && inventory[0]) setSelectedGiftUid(inventory[0].uid);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold transition ${
                stakeMode === 'gift' ? 'bg-white text-[#1D6FE2] shadow-xs' : 'text-[#506A8E]'
              }`}
            >
              <Gift className="h-3.5 w-3.5" />
              Из инвентаря ({inventory.length})
            </button>
          </div>

          {stakeMode === 'stars' ? (
            <BetControl
              bet={bet}
              maxStars={stars}
              starsRubRate={rates.starsRubRate}
              disabled={spinning}
              onChange={setBet}
            />
          ) : inventory.length === 0 ? (
            <p className="py-3 text-center text-xs font-medium text-[#506A8E]">
              В инвентаре пока нет подарков. Выиграй подарок в кейсе или Гифтопаде!
            </p>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {inventory.map((g) => {
                const active = selectedGiftUid === g.uid;
                return (
                  <button
                    key={g.uid}
                    type="button"
                    disabled={spinning}
                    onClick={() => setSelectedGiftUid(g.uid)}
                    className={`flex min-w-[96px] shrink-0 flex-col items-center rounded-xl border p-2 text-center transition ${
                      active
                        ? 'border-[#1D6FE2] bg-[#EAF3FF] ring-2 ring-[#1D6FE2]/20'
                        : 'border-[#DCE8FA] bg-[#F8FBFF]'
                    }`}
                  >
                    <GiftEmojiBadge emoji={g.emoji} size="md" />
                    <span className="mt-1 line-clamp-1 text-[10px] font-bold text-[#0B2342]">{g.name}</span>
                    <span className="text-[10px] font-extrabold text-[#92400E] tabular-nums">{g.starsValue} ★</span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            disabled={spinning || !validUpgrade}
            onClick={spin}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
          >
            <ArrowUpRight className="h-4 w-4" />
            <span className="tabular-nums">
              {spinning
                ? 'Крутится...'
                : !validUpgrade && targetGift.starsValue <= stakeStars
                  ? 'Выбери подарок дороже ставки'
                  : `Апгрейд · ${formatStars(stakeStars)} ★ → ${targetGift.emoji} ${targetGift.name}`}
            </span>
          </button>
        </div>

        {/* Target Gift Catalog with Live Price Tracker */}
        <div className="rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-extrabold text-[#0B2342]">
              Выбери цель (курс {rates.source === 'live' ? 'онлайн' : 'базовый'})
            </h3>
            <div className="flex gap-1">
              {[
                { id: 'all', label: 'Все' },
                { id: 'telegram', label: 'TG' },
                { id: 'nft', label: 'NFT' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id as 'all' | 'telegram' | 'nft')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    categoryFilter === cat.id ? 'bg-[#1D6FE2] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
            {visibleTargets.map((gift) => {
              const selected = gift.id === targetGiftId;
              const style = rarityStyles(gift.rarity);
              const trend = rates.giftTrends[gift.id] ?? 0;
              return (
                <button
                  key={gift.id}
                  type="button"
                  disabled={spinning}
                  onClick={() => setTargetGiftId(gift.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-center transition ${style.bgClass} ${
                    selected ? 'ring-2 ring-[#1D6FE2]' : 'hover:brightness-98'
                  }`}
                >
                  <GiftEmojiBadge emoji={gift.emoji} size="md" />
                  <p className="line-clamp-1 text-[11px] font-extrabold text-[#0B2342]">{gift.name}</p>
                  <p className="text-[11px] font-extrabold text-[#92400E] tabular-nums">
                    {formatStars(gift.starsValue)} ★
                  </p>
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-[#506A8E] tabular-nums">
                    <span>{formatRub(starsToRub(gift.starsValue, rates.starsRubRate))}</span>
                    {gift.isNft && trend !== 0 && (
                      <span className={`inline-flex items-center font-bold ${trend > 0 ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
                        {trend > 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                        {Math.abs(trend)}%
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </GameModalShell>
  );
};
