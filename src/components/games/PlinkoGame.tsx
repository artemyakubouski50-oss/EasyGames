import React, { useEffect, useRef, useState } from 'react';
import { CircleDot } from 'lucide-react';
import { PLINKO_SLOTS, computePlinkoPayout, formatStars } from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface PlinkoGameProps {
  stars: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const ROWS = 8;

interface ActiveBall {
  path: number[]; // -1 or +1 at each row
  step: number;
  progress: number;
  bet: number;
  finalSlot: number;
}

export const PlinkoGame: React.FC<PlinkoGameProps> = ({
  stars,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [lastResult, setLastResult] = useState('Брось шарик — поймай крайний слот ×3.5');
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<ActiveBall[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const drawFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0D2F68');
      bg.addColorStop(1, '#1D6FE2');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const topY = 34;
      const rowGap = 24;
      const colGap = 36;

      // Pegs
      for (let r = 0; r < ROWS; r++) {
        const count = r + 2;
        const rowWidth = (count - 1) * colGap;
        const startX = w / 2 - rowWidth / 2;
        for (let c = 0; c < count; c++) {
          const px = startX + c * colGap;
          const py = topY + r * rowGap;
          ctx.fillStyle = 'rgba(224,242,254,0.95)';
          ctx.beginPath();
          ctx.arc(px, py, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Advance balls
      const remaining: ActiveBall[] = [];
      for (const ball of ballsRef.current) {
        ball.progress += 0.085;
        if (ball.progress >= 1) {
          ball.progress = 0;
          ball.step += 1;
        }
        if (ball.step >= ROWS) {
          const { multiplier, payout } = computePlinkoPayout(ball.bet, ball.finalSlot);
          setActiveSlot(ball.finalSlot);
          onApplyResult('Плинко', payout, `Слот ${multiplier}×`);
          setLastResult(`Выпал слот ×${multiplier}: +${formatStars(payout)} ★`);
          if (payout >= ball.bet) {
            playWinSound(soundEnabled);
            triggerHaptic('success');
          } else {
            playLoseSound(soundEnabled);
          }
          continue;
        }

        // Compute smooth position
        let posOffset = 0;
        for (let i = 0; i < ball.step; i++) posOffset += ball.path[i] * 0.5;
        const nextOffset = posOffset + ball.path[ball.step] * 0.5;
        const bx = w / 2 + (posOffset + (nextOffset - posOffset) * ball.progress) * colGap;
        const by = topY + (ball.step + ball.progress) * rowGap - Math.sin(ball.progress * Math.PI) * 5;

        ctx.fillStyle = '#FDE047';
        ctx.shadowColor = '#FDE047';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        remaining.push(ball);
      }

      ballsRef.current = remaining;
      if (remaining.length > 0) {
        rafRef.current = requestAnimationFrame(drawFrame);
      } else {
        rafRef.current = null;
      }
    };

    drawFrame();

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [onApplyResult, soundEnabled]);

  const dropBall = () => {
    if (stars < bet) {
      setLastResult('Недостаточно звёзд для броска');
      return;
    }
    const path = Array.from({ length: ROWS }, () => (Math.random() < 0.5 ? -1 : 1));
    const rightMoves = path.filter((d) => d === 1).length;
    onApplyResult('Плинко', -bet, `Бросок ${bet} ★`);
    playClickSound(soundEnabled);
    triggerHaptic('light');

    ballsRef.current.push({
      path,
      step: 0,
      progress: 0,
      bet,
      finalSlot: rightMoves,
    });

    if (!rafRef.current) {
      const animate = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const w = canvas.width;
        const h = canvas.height;
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0D2F68');
        bg.addColorStop(1, '#1D6FE2');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const topY = 34;
        const rowGap = 24;
        const colGap = 36;

        for (let r = 0; r < ROWS; r++) {
          const count = r + 2;
          const rowWidth = (count - 1) * colGap;
          const startX = w / 2 - rowWidth / 2;
          for (let c = 0; c < count; c++) {
            const px = startX + c * colGap;
            const py = topY + r * rowGap;
            ctx.fillStyle = 'rgba(224,242,254,0.95)';
            ctx.beginPath();
            ctx.arc(px, py, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        const remaining: ActiveBall[] = [];
        for (const ball of ballsRef.current) {
          ball.progress += 0.085;
          if (ball.progress >= 1) {
            ball.progress = 0;
            ball.step += 1;
          }
          if (ball.step >= ROWS) {
            const { multiplier, payout } = computePlinkoPayout(ball.bet, ball.finalSlot);
            setActiveSlot(ball.finalSlot);
            onApplyResult('Плинко', payout, `Слот ${multiplier}×`);
            setLastResult(`Выпал слот ×${multiplier}: +${formatStars(payout)} ★`);
            if (payout >= ball.bet) {
              playWinSound(soundEnabled);
              triggerHaptic('success');
            } else {
              playLoseSound(soundEnabled);
            }
            continue;
          }
          let posOffset = 0;
          for (let i = 0; i < ball.step; i++) posOffset += ball.path[i] * 0.5;
          const nextOffset = posOffset + ball.path[ball.step] * 0.5;
          const bx = w / 2 + (posOffset + (nextOffset - posOffset) * ball.progress) * colGap;
          const by = topY + (ball.step + ball.progress) * rowGap - Math.sin(ball.progress * Math.PI) * 5;

          ctx.fillStyle = '#FDE047';
          ctx.shadowColor = '#FDE047';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(bx, by, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          remaining.push(ball);
        }

        ballsRef.current = remaining;
        if (remaining.length > 0) {
          rafRef.current = requestAnimationFrame(animate);
        } else {
          rafRef.current = null;
        }
      };
      rafRef.current = requestAnimationFrame(animate);
    }
  };

  return (
    <GameModalShell
      title="Плинко"
      subtitle="Бросай снежные шарики в слоты до ×3.5"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3">
        <div className="overflow-hidden rounded-3xl border border-[#B8D4FC] bg-[#0D2F68]">
          <canvas
            ref={canvasRef}
            width={420}
            height={235}
            className="block h-[220px] w-full"
            data-testid="plinko-canvas"
          />
          <div className="grid grid-cols-9 gap-1 bg-[#0B2342] p-2">
            {PLINKO_SLOTS.map((mult, idx) => (
              <div
                key={idx}
                className={`flex h-9 items-center justify-center rounded-lg text-[10px] font-extrabold tabular-nums transition ${
                  activeSlot === idx
                    ? 'scale-105 bg-[#FDE047] text-[#0B2342]'
                    : mult >= 2.5
                      ? 'bg-[#1D6FE2] text-white'
                      : mult >= 1.5
                        ? 'bg-[#0EA5E9] text-white'
                        : 'bg-[#1E3A68] text-sky-100'
                }`}
              >
                {mult}×
              </div>
            ))}
          </div>
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{lastResult}</p>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Ставка (★)</span>
            <div className="flex flex-wrap gap-1.5">
              {BET_OPTIONS.map((amount) => (
                <button
                  key={amount}
                  type="button"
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
            disabled={stars < bet}
            onClick={dropBall}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
          >
            <CircleDot className="h-4 w-4" />
            <span className="tabular-nums">Бросить шарик · {bet} ★</span>
          </button>
        </div>
      </div>
    </GameModalShell>
  );
};
