import React, { useState } from 'react';
import { Gift, Star } from 'lucide-react';
import { TELEGRAM_GIFTS_CATALOG } from '../../data/catalog';
import { MIN_BET_STARS, formatStars } from '../../game/rules';
import type { GiftPrize, MarketRates } from '../../types/game';
import { playClickSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { BetControl } from '../BetControl';
import { GiftEmojiBadge, rarityStyles } from '../GameArtwork';
import { GameModalShell } from '../GameModalShell';

interface GiftDropGameProps {
  stars: number;
  rates: MarketRates;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onWinGift: (prize: GiftPrize, cost: number) => void;
  onClose: () => void;
}

function pickScaledGift(bet: number): GiftPrize {
  // Roll multiplier with house edge and pick closest Telegram/NFT gift scaled to stake
  const r = Math.random();
  let mult = 0.55;
  if (r < 0.44) mult = 0.35;
  else if (r < 0.72) mult = 0.65;
  else if (r < 0.87) mult = 1.1;
  else if (r < 0.95) mult = 1.65;
  else if (r < 0.99) mult = 2.6;
  else mult = 5.0;

  const targetVal = Math.max(5, Math.round(bet * mult));
  let best = TELEGRAM_GIFTS_CATALOG[0];
  let bestDiff = Math.abs(best.starsValue - targetVal);
  for (const item of TELEGRAM_GIFTS_CATALOG) {
    const diff = Math.abs(item.starsValue - targetVal);
    if (diff < bestDiff) {
      best = item;
      bestDiff = diff;
    }
  }
  return {
    ...best,
    starsValue: targetVal,
  };
}

export const GiftDropGame: React.FC<GiftDropGameProps> = ({
  stars,
  rates,
  soundEnabled,
  onToggleSound,
  onWinGift,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [openedIdx, setOpenedIdx] = useState<number | null>(null);
  const [lastPrize, setLastPrize] = useState<GiftPrize | null>(null);
  const [lastCost, setLastCost] = useState(50);

  const safeBet = Math.max(MIN_BET_STARS, Math.round(bet || MIN_BET_STARS));

  const openBox = (idx: number) => {
    if (openedIdx !== null || bet < MIN_BET_STARS || stars < safeBet || safeBet < MIN_BET_STARS) return;
    const prize = pickScaledGift(safeBet);
    setOpenedIdx(idx);
    setLastPrize(prize);
    setLastCost(safeBet);
    onWinGift(prize, safeBet);
    playWinSound(soundEnabled);
    triggerHaptic('success');
    window.setTimeout(() => playClickSound(soundEnabled), 80);
  };

  const resetBoxes = () => {
    setOpenedIdx(null);
    setLastPrize(null);
  };

  return (
    <GameModalShell
      title="Гифтопад"
      subtitle="Своя ставка от 10 ★ · выбери коробку"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-3 rounded-3xl border border-[#C6DDFB] bg-gradient-to-b from-[#0E3168] to-[#1D6FE2] p-4">
          {Array.from({ length: 6 }, (_, idx) => {
            const isPicked = openedIdx === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={openedIdx !== null || stars < safeBet}
                onClick={() => openBox(idx)}
                className={`flex aspect-square flex-col items-center justify-center rounded-2xl border-2 p-2 transition duration-200 ${
                  isPicked
                    ? 'scale-105 border-[#FDE047] bg-white text-[#0B2342] shadow-lg'
                    : openedIdx !== null
                      ? 'border-white/25 bg-white/15 text-white/50'
                      : 'border-white/75 bg-gradient-to-b from-[#FFFFFF] to-[#DBEAFE] text-[#1D6FE2] shadow-[0_6px_0_rgba(11,35,66,0.28)] hover:-translate-y-1 active:translate-y-0 disabled:opacity-60'
                }`}
              >
                {isPicked && lastPrize ? (
                  <>
                    <GiftEmojiBadge emoji={lastPrize.emoji} size="lg" />
                    <span className="mt-1 text-[10px] font-extrabold text-[#92400E] tabular-nums">
                      {formatStars(lastPrize.starsValue)} ★
                    </span>
                  </>
                ) : (
                  <>
                    <Gift className="h-9 w-9" />
                    <span className="mt-1 text-[10px] font-bold">#{idx + 1}</span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {lastPrize ? (
          <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-[#CFE2FC] bg-white p-4 text-center animate-pop-in">
            <span
              className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${rarityStyles(lastPrize.rarity).bgClass} ${rarityStyles(lastPrize.rarity).colorClass}`}
            >
              {rarityStyles(lastPrize.rarity).label}
            </span>
            <p className="font-display text-lg font-extrabold text-[#0B2342]">
              {lastPrize.emoji} {lastPrize.name}
            </p>
            <p className="text-xs font-semibold text-[#506A8E] tabular-nums">
              Ставка: {formatStars(lastCost)} ★ · Ценность подарка: {formatStars(lastPrize.starsValue)} ★
            </p>
            <button
              type="button"
              onClick={resetBoxes}
              className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1D6FE2] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#1558BD] active:scale-95"
            >
              <Gift className="h-4 w-4" />
              <span>Выбрать коробку ещё раз</span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#D4E3FA] bg-white p-4">
            <BetControl
              bet={bet}
              maxStars={stars}
              starsRubRate={rates.starsRubRate}
              label="Цена коробки (своя ставка)"
              onChange={setBet}
            />
            {stars < safeBet && (
              <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
                <Star className="h-3.5 w-3.5" />
                Недостаточно звёзд — пополните баланс через «+» вверху.
              </p>
            )}
          </div>
        )}
      </div>
    </GameModalShell>
  );
};
