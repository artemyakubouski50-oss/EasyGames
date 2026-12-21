import React, { useEffect, useRef, useState } from 'react';
import { Banknote, Rocket } from 'lucide-react';
import {
  MIN_BET_RUB,
  formatMultiplier,
  formatRub,
  formatTon,
  rollCrashPoint,
  rubToTon,
} from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface RocketGameProps {
  balanceRub: number;
  tonRubRate: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];

export const RocketGame: React.FC<RocketGameProps> = ({
  balanceRub,
  tonRubRate,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [phase, setPhase] = useState<'idle' | 'flying' | 'cashed' | 'crashed'>('idle');
  const [multiplier, setMultiplier] = useState(1);
  const [history, setHistory] = useState<number[]>([1.42, 1.09, 2.18, 1.24, 1.65]);
  const [message, setMessage] = useState('Запусти ракетку и успей забрать выигрыш до взлёта');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const flightRef = useRef({ startMs: 0, crashAt: 2.5, current: 1, active: false });

  useEffect(() => {
    const draw = (mult: number, state: 'idle' | 'flying' | 'cashed' | 'crashed') => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#07224D');
      bg.addColorStop(0.65, '#0F3E86');
      bg.addColorStop(1, '#1D6FE2');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 32; i++) {
        const sx = (i * 73) % w;
        const sy = (i * 41) % (h - 28);
        const r = i % 4 === 0 ? 2 : 1.1;
        ctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 5) * 0.12})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      for (let y = h - 36; y > 24; y -= 42) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const progress = Math.min(1, (mult - 1) / 4.2);
      const startX = 48;
      const startY = h - 38;
      const endX = startX + progress * (w - 115);
      const endY = startY - Math.pow(progress, 0.85) * (h - 92);

      const trail = ctx.createLinearGradient(startX, startY, endX, endY);
      trail.addColorStop(0, 'rgba(56,189,248,0.15)');
      trail.addColorStop(1, state === 'crashed' ? 'rgba(248,113,113,0.9)' : 'rgba(186,230,253,0.95)');

      ctx.strokeStyle = trail;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(startX + (endX - startX) * 0.55, startY - 6, endX, endY);
      ctx.stroke();

      ctx.fillStyle = state === 'crashed' ? 'rgba(248,113,113,0.18)' : 'rgba(56,189,248,0.18)';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(startX + (endX - startX) * 0.55, startY - 6, endX, endY);
      ctx.lineTo(endX, startY);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(endX, endY);
      ctx.rotate(-0.48 - progress * 0.12);
      ctx.fillStyle = state === 'crashed' ? '#FCA5A5' : '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(4, -10, -14, -7);
      ctx.lineTo(-14, 7);
      ctx.quadraticCurveTo(4, 10, 16, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = state === 'crashed' ? '#DC2626' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(1, 0, 4, 0, Math.PI * 2);
      ctx.fill();

      if (state === 'flying') {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(-14, -5);
        ctx.lineTo(-27 - Math.random() * 8, 0);
        ctx.lineTo(-14, 5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    draw(multiplier, phase);
  }, [multiplier, phase]);

  useEffect(() => {
    return () => {
      flightRef.current.active = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startFlight = () => {
    if (bet < MIN_BET_RUB || balanceRub < bet) {
      setMessage(
        bet < MIN_BET_RUB ? `Минимальная ставка — ${MIN_BET_RUB} ₽` : 'Недостаточно средств для запуска'
      );
      return;
    }
    const crashPoint = rollCrashPoint();
    flightRef.current = { startMs: performance.now(), crashAt: crashPoint, current: 1, active: true };
    setPhase('flying');
    setMultiplier(1);
    setMessage('Ракетка в полёте — нажми «Забрать» вовремя!');
    onApplyResult('Ракетка', -bet, `Ставка ${formatRub(bet)}`);
    playClickSound(soundEnabled);
    triggerHaptic('light');

    const step = (now: number) => {
      if (!flightRef.current.active) return;
      const elapsedSec = (now - flightRef.current.startMs) / 1000;
      const nextMult = Math.max(1, Math.round(Math.exp(elapsedSec * 0.42) * 100) / 100);

      if (nextMult >= flightRef.current.crashAt) {
        flightRef.current.active = false;
        setMultiplier(flightRef.current.crashAt);
        setPhase('crashed');
        setHistory((prev) => [flightRef.current.crashAt, ...prev].slice(0, 6));
        setMessage(`Улетела на ${formatMultiplier(flightRef.current.crashAt)}`);
        playLoseSound(soundEnabled);
        triggerHaptic('error');
        return;
      }

      flightRef.current.current = nextMult;
      setMultiplier(nextMult);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const cashOut = () => {
    if (phase !== 'flying' || !flightRef.current.active) return;
    flightRef.current.active = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const mult = flightRef.current.current;
    const payout = Math.round(bet * mult);
    setPhase('cashed');
    setHistory((prev) => [mult, ...prev].slice(0, 6));
    setMessage(`Отлично! Забрано ${formatRub(payout)} на ${formatMultiplier(mult)}`);
    onApplyResult('Ракетка', payout, `Вывод на ${formatMultiplier(mult)}`);
    playWinSound(soundEnabled);
    triggerHaptic('success');
  };

  return (
    <GameModalShell
      title="Ракетка"
      subtitle="Лови высокий множитель до улёта"
      balanceRub={balanceRub}
      tonRubRate={tonRubRate}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {history.map((item, idx) => (
            <span
              key={idx}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${
                item >= 2 ? 'bg-[#DCEAFF] text-[#1558BD]' : 'bg-[#E8EFF8] text-[#506A8E]'
              }`}
            >
              {formatMultiplier(item)}
            </span>
          ))}
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-[#B8D4FC] shadow-inner">
          <canvas
            ref={canvasRef}
            width={560}
            height={250}
            className="block h-[220px] w-full sm:h-[250px]"
            data-testid="rocket-canvas"
          />
          <div className="pointer-events-none absolute left-5 top-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
              {phase === 'crashed' ? 'Улетела' : phase === 'cashed' ? 'Забрано' : 'Множитель'}
            </p>
            <p
              className={`font-display text-4xl font-extrabold tabular-nums drop-shadow-md sm:text-5xl ${
                phase === 'crashed' ? 'text-rose-200' : phase === 'cashed' ? 'text-emerald-200' : 'text-white'
              }`}
            >
              {formatMultiplier(multiplier)}
            </p>
          </div>
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{message}</p>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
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
                disabled={phase === 'flying'}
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
                  disabled={phase === 'flying'}
                  onClick={() => setBet(amount)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition tabular-nums ${
                    bet === amount ? 'bg-[#1D6FE2] text-white' : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                  }`}
                >
                  {amount} ₽
                </button>
              ))}
            </div>
          </div>

          {phase === 'flying' ? (
            <button
              type="button"
              onClick={cashOut}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#047857] active:scale-[0.98]"
            >
              <Banknote className="h-4 w-4" />
              <span className="tabular-nums">Забрать {formatRub(Math.round(bet * multiplier))}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={bet < MIN_BET_RUB || balanceRub < bet}
              onClick={startFlight}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
            >
              <Rocket className="h-4 w-4" />
              <span className="tabular-nums">
                {phase === 'idle'
                  ? `Запустить · ${formatRub(Math.max(MIN_BET_RUB, bet || 0))}`
                  : `Новый полёт · ${formatRub(Math.max(MIN_BET_RUB, bet || 0))}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </GameModalShell>
  );
};
