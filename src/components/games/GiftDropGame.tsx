import React, { useState } from 'react';
import { Gift } from 'lucide-react';
import { ALL_TELEGRAM_GIFTS } from '../../data/catalog';
import { MIN_BET_RUB, formatRub, formatTon, rubToTon } from '../../game/rules';
import type { GiftPrize } from '../../types/game';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { BetControl } from '../BetControl';
import { GiftEmojiBadge, rarityStyles } from '../GameArtwork';
import { GameModalShell } from '../GameModalShell';

interface GiftDropGameProps {
  balanceRub: number;
  tonRubRate: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onWinGift: (prize: GiftPrize) => void;
  onClose: () => void;
}

export const GiftDropGame: React.FC<GiftDropGameProps> = ({
  balanceRub,
  tonRubRate,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onWinGift,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [dropping, setDropping] = useState(false);
  const [wonPrize, setWonPrize] = useState<GiftPrize | null>(null);
  const [cashWin, setCashWin] = useState<number | null>(null);
  const [message, setMessage] = useState('Лови падающие подарки TG и NFT со своей ставкой');

  const dropGift = () => {
    if (dropping || bet < MIN_BET_RUB || balanceRub < bet) return;
    setDropping(true);
    setWonPrize(null);
    setCashWin(null);
    onApplyResult('Гифтопад', -bet, `Ставка ${formatRub(bet)}`);
    playClickSound(soundEnabled);

    window.setTimeout(() => {
      const r = Math.random();
      if (r < 0.08) {
        const pool = ALL_TELEGRAM_GIFTS.filter((g) => g.priceRub <= bet * 3.5);
        const picked = pool[Math.floor(Math.random() * pool.length)] || ALL_TELEGRAM_GIFTS[0];
        setWonPrize(picked);
        onWinGift(picked);
        setMessage(`Пойман подарок: ${picked.name} (${formatRub(picked.priceRub)})!`);
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else if (r < 0.36) {
        const mult = 1.2 + Math.random() * 0.9;
        const payout = Math.round(bet * mult);
        setCashWin(payout);
        onApplyResult('Гифтопад', payout, `Денежный приз ×${mult.toFixed(2)}`);
        setMessage(`Выпал денежный бонус +${formatRub(payout)}!`);
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else if (r < 0.6) {
        const refund = Math.round(bet * 0.45);
        setCashWin(refund);
        onApplyResult('Гифтопад', refund, 'Частичный возврат');
        setMessage(`Маленький дроп: +${formatRub(refund)}`);
        playLoseSound(soundEnabled);
      } else {
        setMessage('Подарок пролетел мимо. Попробуй ещё!');
        playLoseSound(soundEnabled);
        triggerHaptic('error');
      }
      setDropping(false);
    }, 650);
  };

  return (
    <GameModalShell
      title="Гифтопад"
      subtitle="Своя ставка от 10 ₽ · Шанс поймать NFT"
      balanceRub={balanceRub}
      tonRubRate={tonRubRate}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="flex min-h-[210px] flex-col items-center justify-center rounded-3xl border border-[#C6DDFB] bg-gradient-to-b from-[#EBF4FF] to-[#D8E9FE] p-6 text-center">
          {dropping ? (
            <div className="flex flex-col items-center gap-2">
              <div className="animate-bounce rounded-2xl bg-white p-4 shadow-lg">
                <Gift className="h-12 w-12 text-[#1D6FE2]" />
              </div>
              <p className="text-xs font-extrabold text-[#1558BD]">Подарок летит...</p>
            </div>
          ) : wonPrize ? (
            <div
              className={`flex flex-col items-center rounded-2xl border p-4 shadow-md ${
                rarityStyles(wonPrize.rarity).bgClass
              }`}
            >
              <GiftEmojiBadge
                prizeId={wonPrize.id}
                image={wonPrize.image}
                icon={wonPrize.icon}
                emoji={wonPrize.emoji}
                alt={wonPrize.name}
                size="xl"
              />
              <h3 className="mt-2 font-display text-base font-extrabold text-[#0B2342]">
                {wonPrize.name}
              </h3>
              <p className="text-xs font-bold text-[#1558BD] tabular-nums">
                {formatRub(wonPrize.priceRub)} · {formatTon(rubToTon(wonPrize.priceRub, tonRubRate))}
              </p>
            </div>
          ) : cashWin !== null ? (
            <div className="flex flex-col items-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#93C5FD] bg-white font-display text-3xl font-extrabold text-[#1558BD] shadow-md">
                ₽
              </div>
              <p className="mt-2 font-display text-xl font-extrabold text-emerald-700 tabular-nums">
                +{formatRub(cashWin)}
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-3">
              {ALL_TELEGRAM_GIFTS.slice(0, 4).map((g) => (
                <div key={g.id} className="rounded-2xl bg-white/80 p-1.5 shadow-sm">
                  <GiftEmojiBadge
                    prizeId={g.id}
                    image={g.image}
                    icon={g.icon}
                    emoji={g.emoji}
                    alt={g.name}
                    size="lg"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{message}</p>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <BetControl
            bet={bet}
            maxBalance={balanceRub}
            tonRubRate={tonRubRate}
            disabled={dropping}
            onChange={setBet}
          />
          <button
            type="button"
            disabled={dropping || bet < MIN_BET_RUB || balanceRub < bet}
            onClick={dropGift}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] disabled:bg-[#9FB5CE]"
          >
            <Gift className="h-4 w-4" />
            <span className="tabular-nums">
              {dropping ? 'Ловим...' : `Ловить подарок · ${formatRub(Math.max(MIN_BET_RUB, bet || 0))}`}
            </span>
          </button>
        </div>
      </div>
    </GameModalShell>
  );
};
