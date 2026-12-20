import React, { useState } from 'react';
import { Gift, Star } from 'lucide-react';
import { GIFT_POOL } from '../../data/catalog';
import { formatStars } from '../../game/rules';
import type { GiftPrize } from '../../types/game';
import { playClickSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GiftIcon, rarityStyles } from '../GameArtwork';
import { GameModalShell } from '../GameModalShell';

interface GiftDropGameProps {
  stars: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onWinGift: (prize: GiftPrize, cost: number) => void;
  onClose: () => void;
}

const DROP_COST = 75;

function pickGift(): GiftPrize {
  const total = GIFT_POOL.reduce((s, p) => s + p.weight, 0);
  let cursor = Math.random() * total;
  for (const item of GIFT_POOL) {
    cursor -= item.weight;
    if (cursor <= 0) return item;
  }
  return GIFT_POOL[0];
}

export const GiftDropGame: React.FC<GiftDropGameProps> = ({
  stars,
  soundEnabled,
  onToggleSound,
  onWinGift,
  onClose,
}) => {
  const [openedIdx, setOpenedIdx] = useState<number | null>(null);
  const [lastPrize, setLastPrize] = useState<GiftPrize | null>(null);

  const openBox = (idx: number) => {
    if (stars < DROP_COST) return;
    const prize = pickGift();
    setOpenedIdx(idx);
    setLastPrize(prize);
    onWinGift(prize, DROP_COST);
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
      subtitle="Выбери одну из 6 новогодних коробок"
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
                disabled={openedIdx !== null || stars < DROP_COST}
                onClick={() => openBox(idx)}
                className={`flex aspect-square flex-col items-center justify-center rounded-2xl border-2 p-2 transition duration-200 ${
                  isPicked
                    ? 'scale-105 border-[#FDE047] bg-white text-[#0B2342] shadow-lg'
                    : openedIdx !== null
                      ? 'border-white/25 bg-white/15 text-white/50'
                      : 'border-white/75 bg-gradient-to-b from-[#FFFFFF] to-[#DBEAFE] text-[#1D6FE2] shadow-[0_6px_0_rgba(11,35,66,0.28)] hover:-translate-y-1 active:translate-y-0'
                }`}
              >
                {isPicked && lastPrize ? (
                  <>
                    <GiftIcon icon={lastPrize.icon} className="h-8 w-8 text-[#1D6FE2]" />
                    <span className="mt-1 text-[10px] font-extrabold text-[#92400E] tabular-nums">
                      +{lastPrize.starsValue} ★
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
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#CFE2FC] bg-white p-4 text-center animate-pop-in">
            <span
              className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${rarityStyles(lastPrize.rarity).bgClass} ${rarityStyles(lastPrize.rarity).colorClass}`}
            >
              {rarityStyles(lastPrize.rarity).label}
            </span>
            <p className="font-display text-lg font-extrabold text-[#0B2342]">
              {lastPrize.name}
            </p>
            <p className="text-xs font-semibold text-[#506A8E] tabular-nums">
              Подарок добавлен в профиль · стоимость {formatStars(lastPrize.starsValue)} ★
            </p>
            <button
              type="button"
              disabled={stars < DROP_COST}
              onClick={resetBoxes}
              className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1D6FE2] px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#1558BD] active:scale-95 disabled:bg-[#9FB5CE]"
            >
              <Gift className="h-4 w-4" />
              <span>Открыть ещё · {DROP_COST} ★</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-2xl border border-[#D4E3FA] bg-white px-4 py-3">
            <span className="text-xs font-bold text-[#0B2342]">Цена коробки</span>
            <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[#92400E] tabular-nums">
              <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
              {DROP_COST}
            </span>
          </div>
        )}
      </div>
    </GameModalShell>
  );
};
