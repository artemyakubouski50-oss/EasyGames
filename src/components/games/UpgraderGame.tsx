import React, { useState } from 'react';
import { ArrowUpRight, Star } from 'lucide-react';
import {
  calculateUpgraderChance,
  formatMultiplier,
  formatStars,
  resolveUpgraderRoll,
} from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface UpgraderGameProps {
  stars: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const MULT_OPTIONS = [1.5, 2, 3, 5, 10];

export const UpgraderGame: React.FC<UpgraderGameProps> = ({
  stars,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [targetMult, setTargetMult] = useState(2);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [resultText, setResultText] = useState('Выбери множитель и крути колесо апгрейда');

  const chance = calculateUpgraderChance(targetMult);
  const potentialWin = Math.round(bet * targetMult);

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const winArcLength = (chance / 100) * circumference;

  const spin = () => {
    if (spinning || stars < bet) return;
    setSpinning(true);
    setResultText('Крутим стрелку...');
    onApplyResult('Апгрейдер', -bet, `Попытка ${formatMultiplier(targetMult)}`);
    playClickSound(soundEnabled);
    triggerHaptic('light');

    const rollPercent = Math.random() * 100;
    const won = resolveUpgraderRoll(chance, rollPercent);
    const targetAngle = (rollPercent / 100) * 360;
    const nextRotation = rotation + 1440 + ((targetAngle - (rotation % 360) + 360) % 360);
    setRotation(nextRotation);

    window.setTimeout(() => {
      setSpinning(false);
      if (won) {
        onApplyResult('Апгрейдер', potentialWin, `Успешный апгрейд ${formatMultiplier(targetMult)}`);
        setResultText(`Апгрейд успешен! +${formatStars(potentialWin)} ★`);
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else {
        setResultText('Стрелка прошла мимо зоны шанса. Попробуй снова!');
        playLoseSound(soundEnabled);
        triggerHaptic('error');
      }
    }, 1500);
  };

  return (
    <GameModalShell
      title="Апгрейдер"
      subtitle="Превращай ставку в крупный выигрыш"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative flex h-60 w-60 items-center justify-center rounded-full border border-[#CBE0FD] bg-gradient-to-b from-white to-[#E6F0FF] shadow-[0_18px_38px_-18px_rgba(29,111,226,0.45)]">
          <svg viewBox="0 0 220 220" className="h-56 w-56 -rotate-90">
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="#D8E7FC"
              strokeWidth="18"
            />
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

          {/* Rotating pointer */}
          <div
            className="pointer-events-none absolute inset-0 flex items-start justify-center"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 1450ms cubic-bezier(0.12, 0.85, 0.2, 1)' : 'none',
            }}
          >
            <div className="mt-2 h-8 w-3 rounded-full bg-[#F59E0B] shadow-md ring-2 ring-white" />
          </div>

          <div className="pointer-events-none absolute flex flex-col items-center text-center">
            <span className="text-[11px] font-bold text-[#506A8E]">Шанс</span>
            <span className="font-display text-3xl font-extrabold text-[#0B2342] tabular-nums">
              {chance.toFixed(1)}%
            </span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-extrabold text-[#1558BD] tabular-nums">
              <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
              {formatStars(potentialWin)}
            </span>
          </div>
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{resultText}</p>

        <div className="w-full rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Ставка (★)</span>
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

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Цель</span>
            <div className="flex flex-wrap gap-1.5">
              {MULT_OPTIONS.map((mult) => (
                <button
                  key={mult}
                  type="button"
                  disabled={spinning}
                  onClick={() => setTargetMult(mult)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition tabular-nums ${
                    targetMult === mult ? 'bg-[#0B2342] text-white' : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                  }`}
                >
                  {formatMultiplier(mult)}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={spinning || stars < bet}
            onClick={spin}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
          >
            <ArrowUpRight className="h-4 w-4" />
            <span className="tabular-nums">
              {spinning ? 'Крутится...' : `Апгрейд · ${bet} ★ → ${formatStars(potentialWin)} ★`}
            </span>
          </button>
        </div>
      </div>
    </GameModalShell>
  );
};
