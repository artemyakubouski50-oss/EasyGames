import React, { useState } from 'react';
import { Bell, Diamond, Gift, Play, Snowflake, Star, TreePine } from 'lucide-react';
import {
  MIN_BET_RUB,
  computeSlotPayout,
  formatRub,
  type SlotSymbol,
} from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { BetControl } from '../BetControl';
import { GameModalShell } from '../GameModalShell';

interface MineSlotGameProps {
  balanceRub: number;
  tonRubRate: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const SYMBOLS: SlotSymbol[] = ['snowflake', 'tree', 'bell', 'gift', 'star', 'diamond'];

function rollSymbol(): SlotSymbol {
  const r = Math.random();
  if (r < 0.24) return 'snowflake';
  if (r < 0.46) return 'tree';
  if (r < 0.65) return 'bell';
  if (r < 0.8) return 'gift';
  if (r < 0.92) return 'star';
  return 'diamond';
}

function SymbolIcon({ symbol }: { symbol: SlotSymbol }) {
  switch (symbol) {
    case 'diamond':
      return <Diamond className="h-10 w-10 fill-sky-300 text-[#0284C7]" />;
    case 'star':
      return <Star className="h-10 w-10 fill-amber-300 text-amber-500" />;
    case 'gift':
      return <Gift className="h-10 w-10 text-[#1D6FE2]" />;
    case 'bell':
      return <Bell className="h-10 w-10 fill-amber-200 text-amber-600" />;
    case 'tree':
      return <TreePine className="h-10 w-10 text-emerald-600" />;
    default:
      return <Snowflake className="h-10 w-10 text-[#0EA5E9]" />;
  }
}

export const MineSlotGame: React.FC<MineSlotGameProps> = ({
  balanceRub,
  tonRubRate,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [reels, setReels] = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>(['star', 'diamond', 'star']);
  const [spinning, setSpinning] = useState(false);
  const [message, setMessage] = useState('Поймай пару или три одинаковых символа до ×8');

  const spin = () => {
    if (spinning || bet < MIN_BET_RUB || balanceRub < bet) return;
    setSpinning(true);
    onApplyResult('MineSlot', -bet, `Ставка ${formatRub(bet)}`);
    playClickSound(soundEnabled);

    const flash = window.setInterval(() => {
      setReels([
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
      ]);
    }, 85);

    window.setTimeout(() => {
      window.clearInterval(flash);
      const result: [SlotSymbol, SlotSymbol, SlotSymbol] = [rollSymbol(), rollSymbol(), rollSymbol()];
      setReels(result);
      const payoutInfo = computeSlotPayout(bet, result);
      if (payoutInfo.payout > 0) {
        onApplyResult('MineSlot', payoutInfo.payout, `${payoutInfo.label} ×${payoutInfo.multiplier}`);
        setMessage(`${payoutInfo.label} +${formatRub(payoutInfo.payout)} (×${payoutInfo.multiplier})`);
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else {
        setMessage('Попробуйте ещё раз!');
        playLoseSound(soundEnabled);
      }
      setSpinning(false);
    }, 820);
  };

  return (
    <GameModalShell
      title="MineSlot"
      subtitle="3×1 слот · Выплаты до ×8"
      balanceRub={balanceRub}
      tonRubRate={tonRubRate}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-3 rounded-3xl border border-[#C6DDFB] bg-gradient-to-b from-[#0E3168] to-[#1D6FE2] p-5 shadow-inner">
          {reels.map((sym, idx) => (
            <div
              key={idx}
              className={`flex aspect-square items-center justify-center rounded-2xl border-2 border-white bg-white/95 shadow-lg ${
                spinning ? 'animate-pulse' : ''
              }`}
            >
              <SymbolIcon symbol={sym} />
            </div>
          ))}
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{message}</p>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <BetControl
            bet={bet}
            maxBalance={balanceRub}
            tonRubRate={tonRubRate}
            disabled={spinning}
            onChange={setBet}
          />
          <button
            type="button"
            disabled={spinning || bet < MIN_BET_RUB || balanceRub < bet}
            onClick={spin}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#1558BD] disabled:bg-[#9FB5CE]"
          >
            <Play className="h-4 w-4" />
            <span className="tabular-nums">
              {spinning ? 'Крутим...' : `Крутить · ${formatRub(Math.max(MIN_BET_RUB, bet || 0))}`}
            </span>
          </button>
        </div>
      </div>
    </GameModalShell>
  );
};
