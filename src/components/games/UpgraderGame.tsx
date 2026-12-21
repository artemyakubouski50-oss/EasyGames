import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, TrendingDown, TrendingUp } from 'lucide-react';
import { ALL_TELEGRAM_GIFTS } from '../../data/catalog';
import {
  MIN_BET_RUB,
  calculateUpgraderChance,
  formatRub,
  formatTon,
  resolveUpgraderRoll,
  rubToTon,
} from '../../game/rules';
import type { GiftPrize, MarketRates } from '../../types/game';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { BetControl } from '../BetControl';
import { GiftEmojiBadge, rarityStyles } from '../GameArtwork';
import { GameModalShell } from '../GameModalShell';

interface UpgraderGameProps {
  balanceRub: number;
  tonRubRate: number;
  soundEnabled: boolean;
  rates: MarketRates;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onWinGift: (prize: GiftPrize) => void;
  onClose: () => void;
}

type SpeedMode = 'normal' | 'slow' | 'fast';

const SPEED_MS: Record<SpeedMode, number> = {
  slow: 3600,
  normal: 1900,
  fast: 450,
};

export const UpgraderGame: React.FC<UpgraderGameProps> = ({
  balanceRub,
  tonRubRate,
  soundEnabled,
  rates,
  onToggleSound,
  onApplyResult,
  onWinGift,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [filter, setFilter] = useState<'all' | 'tg' | 'nft'>('all');
  const [selectedGift, setSelectedGift] = useState<GiftPrize>(
    ALL_TELEGRAM_GIFTS.find((g) => g.id === 'tg-champagne') || ALL_TELEGRAM_GIFTS[0]
  );
  const [speed, setSpeed] = useState<SpeedMode>('normal');
  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);
  const [resultText, setResultText] = useState<string>('Выбери подарок TG или NFT и запусти колесо');
  const [won, setWon] = useState<boolean | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const visibleGifts = ALL_TELEGRAM_GIFTS.filter((g) =>
    filter === 'all' ? true : filter === 'nft' ? Boolean(g.isNft) : !g.isNft
  );

  const safeBet = Math.max(MIN_BET_RUB, bet || 0);
  const mult = Math.max(1.05, selectedGift.priceRub / safeBet);
  const chance = calculateUpgraderChance(mult);
  const arcDeg = (chance / 100) * 360;

  const spin = () => {
    if (spinning || bet < MIN_BET_RUB || balanceRub < bet) return;
    setSpinning(true);
    setWon(null);
    onApplyResult('Апгрейдер', -bet, `Ставка ${formatRub(bet)} на ${selectedGift.name}`);
    playClickSound(soundEnabled);

    const rollPercent = Math.random() * 100;
    const isWin = resolveUpgraderRoll(chance, rollPercent);
    const targetSectorDeg = (rollPercent / 100) * 360;
    const baseRotations = speed === 'slow' ? 2160 : speed === 'fast' ? 720 : 1440;
    const finalAngle = angle + baseRotations + ((targetSectorDeg - (angle % 360) + 360) % 360);
    setAngle(finalAngle);

    timerRef.current = window.setTimeout(() => {
      setSpinning(false);
      setWon(isWin);
      if (isWin) {
        onWinGift(selectedGift);
        setResultText(`Успех! Вы выиграли ${selectedGift.name} (${formatRub(selectedGift.priceRub)})`);
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else {
        setResultText(`Не повезло (выпало ${rollPercent.toFixed(1)}%). Попробуйте ещё!`);
        playLoseSound(soundEnabled);
        triggerHaptic('error');
      }
    }, SPEED_MS[speed]);
  };

  return (
    <GameModalShell
      title="Апгрейдер"
      subtitle="Реальные TG и NFT подарки · ×2 = 47.5%"
      balanceRub={balanceRub}
      tonRubRate={tonRubRate}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {/* Top wheel & selected NFT */}
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-[#C6DDFB] bg-white p-4 sm:flex-row sm:justify-around">
          <div className="relative flex h-44 w-44 items-center justify-center">
            <div
              className="h-full w-full rounded-full border-4 border-[#DCEAFE] shadow-inner"
              style={{
                background: `conic-gradient(#1D6FE2 0deg ${arcDeg}deg, #E8F0FC ${arcDeg}deg 360deg)`,
              }}
            />
            {/* Pointer */}
            <div
              className="absolute inset-0"
              style={{
                transform: `rotate(${angle}deg)`,
                transition: spinning ? `transform ${SPEED_MS[speed]}ms cubic-bezier(0.12, 0.85, 0.2, 1)` : 'none',
              }}
            >
              <div className="absolute left-1/2 top-0 h-5 w-1.5 -translate-x-1/2 -translate-y-1 rounded-full bg-[#F59E0B] shadow" />
            </div>
            <div className="absolute flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white shadow-md">
              <span className="text-[10px] font-bold uppercase text-[#506A8E]">Шанс</span>
              <span className="font-display text-2xl font-extrabold text-[#1558BD] tabular-nums">
                {chance.toFixed(1)}%
              </span>
              <span className="text-[10px] font-bold text-[#506A8E] tabular-nums">
                ×{mult.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center text-center">
            <GiftEmojiBadge
              prizeId={selectedGift.id}
              image={selectedGift.image}
              icon={selectedGift.icon}
              emoji={selectedGift.emoji}
              alt={selectedGift.name}
              size="xl"
            />
            <h3 className="mt-2 font-display text-base font-extrabold text-[#0B2342]">
              {selectedGift.name}
            </h3>
            <p className="text-xs font-extrabold text-[#1558BD] tabular-nums">
              {formatRub(selectedGift.priceRub)} · {formatTon(rubToTon(selectedGift.priceRub, tonRubRate))}
            </p>
            {(rates.giftTrends[selectedGift.id] || 0) !== 0 && (
              <span
                className={`mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold tabular-nums ${
                  (rates.giftTrends[selectedGift.id] || 0) > 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {(rates.giftTrends[selectedGift.id] || 0) > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {(rates.giftTrends[selectedGift.id] || 0) > 0
                  ? `+${rates.giftTrends[selectedGift.id]}%`
                  : `${rates.giftTrends[selectedGift.id]}%`}
              </span>
            )}
          </div>
        </div>

        <p
          className={`text-center text-xs font-bold ${
            won === true ? 'text-emerald-600' : won === false ? 'text-rose-600' : 'text-[#3C5C84]'
          }`}
        >
          {resultText}
        </p>

        {/* Controls */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <BetControl
            bet={bet}
            maxBalance={balanceRub}
            tonRubRate={tonRubRate}
            disabled={spinning}
            onChange={setBet}
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Скорость крутки</span>
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'slow', label: 'Медленно' },
                  { id: 'normal', label: 'Обычная' },
                  { id: 'fast', label: 'Быстро' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={spinning}
                  onClick={() => setSpeed(s.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                    speed === s.id ? 'bg-[#0B2342] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={spinning || bet < MIN_BET_RUB || balanceRub < bet}
            onClick={spin}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] disabled:bg-[#9FB5CE]"
          >
            <ArrowUpRight className="h-4 w-4" />
            <span className="tabular-nums">
              {spinning ? 'Крутим...' : `Апгрейд · ${formatRub(safeBet)}`}
            </span>
          </button>
        </div>

        {/* Gift picker with real 3D NFT & TG images */}
        <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3.5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#0B2342]">Выберите целевой подарок</span>
            <div className="flex gap-1">
              {(
                [
                  { id: 'all', label: 'Все' },
                  { id: 'tg', label: 'TG Gifts' },
                  { id: 'nft', label: 'NFT' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  disabled={spinning}
                  onClick={() => setFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    filter === f.id ? 'bg-[#1D6FE2] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid max-h-60 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
            {visibleGifts.map((gift) => {
              const active = selectedGift.id === gift.id;
              const style = rarityStyles(gift.rarity);
              return (
                <button
                  key={gift.id}
                  type="button"
                  disabled={spinning}
                  onClick={() => setSelectedGift(gift)}
                  className={`flex flex-col items-center rounded-xl border p-2 text-center transition ${
                    active
                      ? 'border-[#1D6FE2] bg-[#EBF3FF] ring-2 ring-[#1D6FE2]/30'
                      : `${style.bgClass} hover:border-[#60A5FA]`
                  }`}
                >
                  <GiftEmojiBadge
                    prizeId={gift.id}
                    image={gift.image}
                    icon={gift.icon}
                    emoji={gift.emoji}
                    alt={gift.name}
                    size="md"
                  />
                  <span className="mt-1 line-clamp-1 text-[10px] font-extrabold text-[#0B2342]">
                    {gift.name}
                  </span>
                  <span className="text-[10px] font-bold text-[#1558BD] tabular-nums">
                    {formatRub(gift.priceRub)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </GameModalShell>
  );
};
