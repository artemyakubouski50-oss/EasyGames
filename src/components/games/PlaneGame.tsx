import React, { useEffect, useRef, useState } from 'react';
import { Plane, Star } from 'lucide-react';
import { formatMultiplier, formatStars } from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface PlaneGameProps {
  stars: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const BET_OPTIONS = [10, 25, 50, 100];
const TARGET_OPTIONS = [1.5, 2, 3, 6];

export const PlaneGame: React.FC<PlaneGameProps> = ({
  stars,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [target, setTarget] = useState(6);
  const [phase, setPhase] = useState<'idle' | 'flying' | 'won' | 'lost'>('idle');
  const [currentMult, setCurrentMult] = useState(1);
  const [status, setStatus] = useState('Долетит ли самолётик до выбранного икса?');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const launch = () => {
    if (phase === 'flying' || stars < bet) return;
    setPhase('flying');
    setCurrentMult(1);
    onApplyResult('Самолётик', -bet, `Рейс на ${formatMultiplier(target)}`);
    playClickSound(soundEnabled);
    triggerHaptic('light');

    const winChance = Math.min(0.8, 0.92 / target);
    const willWin = Math.random() < winChance;
    const stopAt = willWin ? target : Math.max(1.1, Math.round((1 + Math.random() * (target - 1.15)) * 100) / 100);

    let stepMult = 1;
    timerRef.current = window.setInterval(() => {
      stepMult = Math.round((stepMult + 0.08 + target * 0.025) * 100) / 100;
      if (stepMult >= stopAt) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setCurrentMult(stopAt);
        if (willWin) {
          const payout = Math.round(bet * target);
          setPhase('won');
          setStatus(`Посадка выполнена! +${formatStars(payout)} ★`);
          onApplyResult('Самолётик', payout, `Достигнут ${formatMultiplier(target)}`);
          playWinSound(soundEnabled);
          triggerHaptic('success');
        } else {
          setPhase('lost');
          setStatus(`Турбулентность на ${formatMultiplier(stopAt)}. Попробуй снова!`);
          playLoseSound(soundEnabled);
          triggerHaptic('error');
        }
      } else {
        setCurrentMult(stepMult);
      }
    }, 55);
  };

  const progress = Math.min(100, ((currentMult - 1) / Math.max(0.5, target - 1)) * 100);

  return (
    <GameModalShell
      title="Самолётик"
      subtitle="Выбери цель до ×6 и запускай рейс"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="relative flex h-44 flex-col items-center justify-center overflow-hidden rounded-3xl border border-[#B8D4FC] bg-gradient-to-br from-[#0F316E] via-[#1D6FE2] to-[#38BDF8] p-6 text-white">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-100">
            Цель: {formatMultiplier(target)}
          </p>
          <p className="mt-1 font-display text-5xl font-extrabold tabular-nums">
            {formatMultiplier(currentMult)}
          </p>

          <div className="mt-5 h-3 w-full max-w-sm overflow-hidden rounded-full bg-white/25">
            <div
              className="relative h-full rounded-full bg-white transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div
            className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-sky-50"
          >
            <Plane className="h-4 w-4" />
            <span>{status}</span>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Ставка (★)</span>
            <div className="flex flex-wrap gap-1.5">
              {BET_OPTIONS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  disabled={phase === 'flying'}
                  onClick={() => setBet(amount)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums ${
                    bet === amount ? 'bg-[#1D6FE2] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                  }`}
                >
                  {amount}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Цель полёта</span>
            <div className="flex flex-wrap gap-1.5">
              {TARGET_OPTIONS.map((mult) => (
                <button
                  key={mult}
                  type="button"
                  disabled={phase === 'flying'}
                  onClick={() => setTarget(mult)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums ${
                    target === mult ? 'bg-[#0B2342] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                  }`}
                >
                  {formatMultiplier(mult)}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={phase === 'flying' || stars < bet}
            onClick={launch}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
          >
            <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
            <span className="tabular-nums">
              {phase === 'flying'
                ? 'В полёте...'
                : `Взлёт · ${bet} ★ → ${formatStars(Math.round(bet * target))} ★`}
            </span>
          </button>
        </div>
      </div>
    </GameModalShell>
  );
};
