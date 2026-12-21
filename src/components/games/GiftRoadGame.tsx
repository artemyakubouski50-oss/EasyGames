import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Banknote, Gift, ShieldAlert } from 'lucide-react';
import {
  GIFT_ROAD_LANES,
  MIN_BET_RUB,
  formatMultiplier,
  formatRub,
  formatTon,
  getRoadMultiplier,
  getRoadStepSafeProbability,
  rubToTon,
  type RoadDifficulty,
} from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface GiftRoadGameProps {
  balanceRub: number;
  tonRubRate: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const DIFFICULTIES: { id: RoadDifficulty; label: string }[] = [
  { id: 'easy', label: 'Лёгкий' },
  { id: 'medium', label: 'Средний' },
  { id: 'hard', label: 'Сложный' },
];

export const GiftRoadGame: React.FC<GiftRoadGameProps> = ({
  balanceRub,
  tonRubRate,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [difficulty, setDifficulty] = useState<RoadDifficulty>('medium');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'stepping' | 'won' | 'lost'>('idle');
  const [step, setStep] = useState(0);
  const [hitLane, setHitLane] = useState<number | null>(null);
  const [message, setMessage] = useState('Переведи снеговика через трассу к подарку');
  const stepTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current) window.clearTimeout(stepTimerRef.current);
    };
  }, []);

  const lanes = GIFT_ROAD_LANES[difficulty];
  const currentMult = getRoadMultiplier(difficulty, step);
  const currentWin = Math.round(bet * currentMult);

  const startRun = () => {
    if (bet < MIN_BET_RUB || balanceRub < bet) return;
    setStep(0);
    setHitLane(null);
    setPhase('playing');
    setMessage('Нажми «Шаг вперёд», чтобы перейти на первую полосу');
    onApplyResult(
      'Дорога подарков',
      -bet,
      `Ставка ${formatRub(bet)} (${DIFFICULTIES.find((d) => d.id === difficulty)?.label})`
    );
    playClickSound(soundEnabled);
    triggerHaptic('light');
  };

  const stepForward = () => {
    if (phase !== 'playing') return;
    const nextStep = step + 1;
    setPhase('stepping');
    playClickSound(soundEnabled);

    stepTimerRef.current = window.setTimeout(() => {
      stepTimerRef.current = null;
      const safeProb = getRoadStepSafeProbability(difficulty, step);
      const survived = Math.random() < safeProb;

      if (!survived) {
        setHitLane(nextStep);
        setStep(nextStep);
        setPhase('lost');
        setMessage('Снегоход перекрыл полосу! Раунд завершён.');
        playLoseSound(soundEnabled);
        triggerHaptic('error');
        return;
      }

      setStep(nextStep);
      const nextMult = getRoadMultiplier(difficulty, nextStep);

      if (nextStep >= lanes.length) {
        const payout = Math.round(bet * nextMult);
        setPhase('won');
        setMessage(`Финиш! Забрано ${formatRub(payout)} (${formatMultiplier(nextMult)})`);
        onApplyResult('Дорога подарков', payout, `Финиш ${formatMultiplier(nextMult)}`);
        playWinSound(soundEnabled);
        triggerHaptic('success');
      } else {
        setPhase('playing');
        setMessage(`Полоса ${nextStep} пройдена! ${formatMultiplier(nextMult)} — забери или шагай дальше`);
        triggerHaptic('light');
      }
    }, 280);
  };

  const cashOut = () => {
    if (phase !== 'playing' || step === 0) return;
    const payout = Math.round(bet * currentMult);
    setPhase('won');
    setMessage(`Забрано ${formatRub(payout)} (${formatMultiplier(currentMult)})`);
    onApplyResult('Дорога подарков', payout, `Вывод на ${formatMultiplier(currentMult)}`);
    playWinSound(soundEnabled);
    triggerHaptic('success');
  };

  return (
    <GameModalShell
      title="Дорога подарков"
      subtitle="Переходи снежные полосы и умножай баланс"
      balanceRub={balanceRub}
      tonRubRate={tonRubRate}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="overflow-x-auto rounded-3xl border border-[#BBD7FC] bg-[#0B2342] p-2.5 shadow-inner no-scrollbar">
          <div className="relative flex min-w-[560px] items-stretch gap-1.5">
            <div className="relative flex w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#93C5FD]/40 bg-gradient-to-b from-[#1D4E8F] to-[#123462] py-5 text-white">
              <span className="text-[10px] font-bold uppercase tracking-wide text-sky-200">
                Старт
              </span>
              {step === 0 && (
                <div className="mt-2 animate-gentle-float">
                  <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-md">
                    <circle cx="32" cy="36" r="18" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2.5" />
                    <path d="M22 21 L42 21 L35 7 L25 14 Z" fill="#1D6FE2" stroke="#FFFFFF" strokeWidth="2" />
                    <circle cx="35" cy="7" r="3.5" fill="#FFFFFF" />
                    <circle cx="27" cy="33" r="2.8" fill="#0B2342" />
                    <circle cx="37" cy="33" r="2.8" fill="#0B2342" />
                    <polygon points="32,37 39,41 32,45" fill="#F59E0B" />
                  </svg>
                </div>
              )}
            </div>

            {lanes.map((mult, idx) => {
              const laneNumber = idx + 1;
              const isCleared = step >= laneNumber && hitLane !== laneNumber;
              const isCurrent = step === laneNumber && hitLane !== laneNumber;
              const isHit = hitLane === laneNumber;
              const isNext = phase === 'playing' && laneNumber === step + 1;

              return (
                <div
                  key={laneNumber}
                  className={`relative flex flex-1 flex-col items-center justify-between overflow-hidden rounded-2xl border px-1 py-3 transition ${
                    isHit
                      ? 'border-[#EF4444] bg-[#7F1D1D]/70'
                      : isCleared
                        ? 'border-[#38BDF8] bg-[#1D4E8F]'
                        : isNext
                          ? 'border-[#FDE047]/80 bg-[#1B3358]'
                          : 'border-white/15 bg-[#122645]'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-1/2 w-0 -translate-x-1/2 border-l border-dashed border-sky-100/25"
                  />

                  <span
                    className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                      isHit
                        ? 'bg-[#EF4444] text-white'
                        : isCleared
                          ? 'bg-[#F59E0B] text-[#0B2342]'
                          : isNext
                            ? 'bg-white text-[#0B2342]'
                            : 'bg-white/15 text-sky-100'
                    }`}
                  >
                    {mult.toFixed(2)}×
                  </span>

                  <div className="relative z-10 my-3 flex h-12 w-full items-center justify-center">
                    {isHit ? (
                      <div className="flex flex-col items-center text-rose-200">
                        <ShieldAlert className="h-7 w-7" />
                        <span className="mt-0.5 text-[9px] font-bold">СТОП</span>
                      </div>
                    ) : isCurrent ? (
                      <div className="animate-pop-in">
                        <svg viewBox="0 0 64 64" className="h-11 w-11 drop-shadow-md">
                          <circle cx="32" cy="36" r="18" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2.5" />
                          <path d="M22 21 L42 21 L35 7 L25 14 Z" fill="#1D6FE2" stroke="#FFFFFF" strokeWidth="2" />
                          <circle cx="35" cy="7" r="3.5" fill="#FFFFFF" />
                          <circle cx="27" cy="33" r="2.8" fill="#0B2342" />
                          <circle cx="37" cy="33" r="2.8" fill="#0B2342" />
                          <polygon points="32,37 39,41 32,45" fill="#F59E0B" />
                        </svg>
                      </div>
                    ) : isCleared ? (
                      <div className="h-5 w-5 rounded-full border-2 border-[#38BDF8] bg-[#38BDF8]/30" />
                    ) : (
                      <div className="h-7 w-1.5 rounded-full bg-white/15" />
                    )}
                  </div>

                  <span className="relative z-10 text-[9px] font-bold text-sky-200/80 tabular-nums">
                    #{laneNumber}
                  </span>
                </div>
              );
            })}

            <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#FDE047]/60 bg-gradient-to-b from-[#1D6FE2] to-[#0B3B8C] py-5 text-white">
              <Gift className="h-7 w-7 text-[#FDE047]" />
              <span className="mt-1 text-[10px] font-extrabold text-[#FDE047] tabular-nums">
                {lanes[lanes.length - 1].toFixed(2)}×
              </span>
            </div>
          </div>
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{message}</p>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Сложность</span>
            <div className="flex gap-1.5">
              {DIFFICULTIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={phase === 'playing' || phase === 'stepping'}
                  onClick={() => {
                    setDifficulty(item.id);
                    setStep(0);
                    setHitLane(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    difficulty === item.id
                      ? 'bg-[#0B2342] text-white'
                      : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-[#0B2342]">Ставка (от {MIN_BET_RUB} ₽)</span>
                <span className="text-[11px] font-semibold text-[#506A8E] tabular-nums">
                  ≈ {formatTon(rubToTon(Math.max(MIN_BET_RUB, bet || 0), tonRubRate))}
                </span>
              </div>
              <input
                type="number"
                min={MIN_BET_RUB}
                disabled={phase === 'playing' || phase === 'stepping'}
                value={bet || ''}
                onChange={(e) => setBet(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                onBlur={() => {
                  if (bet < MIN_BET_RUB) setBet(MIN_BET_RUB);
                }}
                aria-label="Своя ставка в рублях"
                className="w-24 rounded-lg border border-[#C6DDFB] bg-[#F6FAFF] px-2.5 py-1 text-right text-xs font-extrabold text-[#0B2342] tabular-nums outline-none focus:border-[#1D6FE2]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BET_OPTIONS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  disabled={phase === 'playing' || phase === 'stepping'}
                  onClick={() => setBet(amount)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums transition ${
                    bet === amount ? 'bg-[#1D6FE2] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                  }`}
                >
                  {amount} ₽
                </button>
              ))}
            </div>
          </div>

          {phase === 'playing' || phase === 'stepping' ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={phase === 'stepping' || step === 0}
                onClick={cashOut}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#047857] active:scale-95 disabled:bg-[#9FB5CE] sm:text-sm"
              >
                <Banknote className="h-4 w-4" />
                <span className="tabular-nums">
                  {step === 0 ? 'Забрать' : `Забрать ${formatRub(currentWin)}`}
                </span>
              </button>
              <button
                type="button"
                disabled={phase === 'stepping'}
                onClick={stepForward}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[#1D6FE2] px-3 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-95 disabled:bg-[#9FB5CE] sm:text-sm"
              >
                <span>{phase === 'stepping' ? 'Шаг...' : 'Шаг вперёд'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={bet < MIN_BET_RUB || balanceRub < bet}
              onClick={startRun}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
            >
              <ArrowRight className="h-4 w-4" />
              <span className="tabular-nums">
                {phase === 'idle'
                  ? `Начать игру · ${formatRub(Math.max(MIN_BET_RUB, bet || 0))}`
                  : `Сыграть ещё · ${formatRub(Math.max(MIN_BET_RUB, bet || 0))}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </GameModalShell>
  );
};
