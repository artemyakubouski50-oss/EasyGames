import React, { useEffect, useRef, useState } from 'react';
import { Bell, Diamond, Gift, RefreshCw, Snowflake, Star, TreePine } from 'lucide-react';
import { computeSlotPayout, formatStars, type SlotSymbol } from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface MineSlotGameProps {
  stars: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const SYMBOLS: SlotSymbol[] = ['snowflake', 'tree', 'bell', 'gift', 'star', 'diamond'];
const BET_OPTIONS = [10, 25, 50, 100, 250];

function renderSymbol(symbol: SlotSymbol) {
  switch (symbol) {
    case 'diamond':
      return <Diamond className="h-9 w-9 fill-[#38BDF8] text-[#0369A1]" />;
    case 'star':
      return <Star className="h-9 w-9 fill-[#F59E0B] text-[#B45309]" />;
    case 'gift':
      return <Gift className="h-9 w-9 text-[#1D6FE2]" />;
    case 'bell':
      return <Bell className="h-9 w-9 text-[#0284C7]" />;
    case 'tree':
      return <TreePine className="h-9 w-9 text-[#059669]" />;
    case 'snowflake':
      return <Snowflake className="h-9 w-9 text-[#2563EB]" />;
  }
}

export const MineSlotGame: React.FC<MineSlotGameProps> = ({
  stars,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [spinning, setSpinning] = useState(false);
  const [reels, setReels] = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>(['star', 'gift', 'star']);
  const [status, setStatus] = useState('Собери пару или три символа в ряд');
  const intervalRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const spin = () => {
    if (spinning || bet < 10 || stars < bet) return;
    const wager = Math.round(bet);
    setSpinning(true);
    setStatus('Барабаны вращаются...');
    onApplyResult('MineSlot', -wager, `Спин ${wager} ★`);
    playClickSound(soundEnabled);
    triggerHaptic('light');

    intervalRef.current = window.setInterval(() => {
      setReels([
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
      ]);
    }, 85);

    timeoutRef.current = window.setTimeout(() => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      timeoutRef.current = null;
      const finalRow: [SlotSymbol, SlotSymbol, SlotSymbol] = [
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
      ];
      setReels(finalRow);
      setSpinning(false);
      const result = computeSlotPayout(wager, finalRow);
      if (result.payout > 0) {
        onApplyResult('MineSlot', result.payout, `${result.label} ×${result.multiplier}`);
        setStatus(`${result.label} (×${result.multiplier}): +${formatStars(result.payout)} ★`);
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else {
        setStatus('В этот раз без совпадения. Крути ещё!');
        playLoseSound(soundEnabled);
      }
    }, 780);
  };

  return (
    <GameModalShell
      title="MineSlot"
      subtitle="Зимний слот 3×1 с выплатой до ×8"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-3 rounded-3xl border border-[#B8D4FC] bg-gradient-to-b from-[#0E397A] to-[#1D6FE2] p-5 shadow-inner">
          {reels.map((symbol, idx) => (
            <div
              key={idx}
              className={`flex aspect-square items-center justify-center rounded-2xl border-2 border-white bg-gradient-to-b from-white to-[#E6F1FF] shadow-md transition-transform ${
                spinning ? 'scale-95 opacity-90' : 'scale-100'
              }`}
            >
              {renderSymbol(symbol)}
            </div>
          ))}
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{status}</p>

        <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold text-[#3C5C84]">
          <div className="rounded-xl border border-[#D8E7FC] bg-white p-2">💎💎💎 ×8</div>
          <div className="rounded-xl border border-[#D8E7FC] bg-white p-2">⭐⭐⭐ ×5.5</div>
          <div className="rounded-xl border border-[#D8E7FC] bg-white p-2">Пара ×1.15–1.35</div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0B2342]">Ставка (от 10 ★)</span>
              <input
                type="number"
                min={10}
                disabled={spinning}
                value={bet || ''}
                onChange={(e) => setBet(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                onBlur={() => {
                  if (bet < 10) setBet(10);
                }}
                aria-label="Своя ставка в звёздах"
                className="w-24 rounded-lg border border-[#C6DDFB] bg-[#F6FAFF] px-2.5 py-1 text-right text-xs font-extrabold text-[#0B2342] tabular-nums outline-none focus:border-[#1D6FE2]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BET_OPTIONS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  disabled={spinning}
                  onClick={() => setBet(amount)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition tabular-nums ${
                    bet === amount ? 'bg-[#1D6FE2] text-white' : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                  }`}
                >
                  {amount}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={spinning || bet < 10 || stars < bet}
            onClick={spin}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
          >
            <RefreshCw className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
            <span className="tabular-nums">{spinning ? 'Вращение...' : `Крутить · ${Math.max(10, bet || 0)} ★`}</span>
          </button>
        </div>
      </div>
    </GameModalShell>
  );
};
