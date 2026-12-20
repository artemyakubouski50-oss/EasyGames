import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, RotateCcw } from 'lucide-react';
import { formatStars } from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface PepeJumpGameProps {
  stars: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  hasStar?: boolean;
}

export const PepeJumpGame: React.FC<PepeJumpGameProps> = ({
  stars,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [phase, setPhase] = useState<'idle' | 'playing' | 'over'>('idle');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [earnedStars, setEarnedStars] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const steerRef = useRef<-1 | 0 | 1>(0);
  const simRef = useRef({
    px: 180,
    py: 260,
    vx: 0,
    vy: -8,
    score: 0,
    collected: 0,
    platforms: [] as Platform[],
    active: false,
  });

  const makePlatforms = (): Platform[] => {
    const list: Platform[] = [{ x: 130, y: 310, w: 100 }];
    for (let i = 1; i < 9; i++) {
      list.push({
        x: 24 + Math.random() * 240,
        y: 310 - i * 44,
        w: 84,
        hasStar: i % 2 === 0,
      });
    }
    return list;
  };

  const drawScene = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const sim = simRef.current;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0C356A');
    bg.addColorStop(0.55, '#1D6FE2');
    bg.addColorStop(1, '#7DD3FC');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle snow specks
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.arc((i * 59 + sim.score) % w, (i * 47 + sim.score * 2) % h, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ice platforms
    for (const plat of sim.platforms) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(plat.x + 4, plat.y + 8, plat.w - 8, 4);

      if (plat.hasStar) {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(plat.x + plat.w / 2, plat.y - 12, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Pepe jumper character with blue winter hat
    ctx.save();
    ctx.translate(sim.px, sim.py);
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Winter hat
    ctx.fillStyle = '#1D4ED8';
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(12, -8);
    ctx.lineTo(8, -22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(8, -22, 4, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-6, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(6, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0B2342';
    ctx.beginPath();
    ctx.arc(-6, -4, 2.2, 0, Math.PI * 2);
    ctx.arc(6, -4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  useEffect(() => {
    simRef.current.platforms = makePlatforms();
    drawScene();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') steerRef.current = -1;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') steerRef.current = 1;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (
        (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') &&
        steerRef.current === -1
      ) {
        steerRef.current = 0;
      }
      if (
        (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') &&
        steerRef.current === 1
      ) {
        steerRef.current = 0;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startGame = () => {
    simRef.current = {
      px: 180,
      py: 260,
      vx: 0,
      vy: -9.5,
      score: 0,
      collected: 0,
      platforms: makePlatforms(),
      active: true,
    };
    setScore(0);
    setEarnedStars(0);
    setPhase('playing');
    playClickSound(soundEnabled);
    triggerHaptic('light');

    const step = () => {
      const sim = simRef.current;
      if (!sim.active) return;

      sim.vx = steerRef.current * 4.8;
      sim.px += sim.vx;
      if (sim.px < -12) sim.px = 372;
      if (sim.px > 372) sim.px = -12;

      sim.vy += 0.34;
      sim.py += sim.vy;

      // Landing on platforms when falling
      if (sim.vy > 0) {
        for (const plat of sim.platforms) {
          if (
            sim.px + 12 >= plat.x &&
            sim.px - 12 <= plat.x + plat.w &&
            sim.py + 13 >= plat.y &&
            sim.py + 13 <= plat.y + 18
          ) {
            sim.vy = -9.6;
            playClickSound(soundEnabled);
            break;
          }
        }
      }

      // Collect stars
      for (const plat of sim.platforms) {
        if (plat.hasStar) {
          const sx = plat.x + plat.w / 2;
          const sy = plat.y - 12;
          if (Math.hypot(sim.px - sx, sim.py - sy) < 22) {
            plat.hasStar = false;
            sim.collected += 10;
            playWinSound(soundEnabled);
          }
        }
      }

      // Camera scroll upward
      if (sim.py < 145) {
        const shift = 145 - sim.py;
        sim.py = 145;
        sim.score += Math.round(shift * 0.4);
        for (const plat of sim.platforms) {
          plat.y += shift;
          if (plat.y > 350) {
            plat.y = -12;
            plat.x = 20 + Math.random() * 250;
            plat.hasStar = Math.random() < 0.55;
          }
        }
      }

      setScore(sim.score);
      drawScene();

      if (sim.py > 375) {
        sim.active = false;
        const reward = Math.min(250, Math.max(5, Math.round(sim.score / 5) + sim.collected));
        setEarnedStars(reward);
        setBestScore((prev) => Math.max(prev, sim.score));
        setPhase('over');
        onApplyResult('Pepe Jump', reward, `Высота ${sim.score} м`);
        playLoseSound(soundEnabled);
        triggerHaptic('success');
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <GameModalShell
      title="Pepe Jump"
      subtitle="Прыгай по льдинам и собирай звёзды"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col items-center gap-3">
        <div className="flex w-full items-center justify-between rounded-2xl border border-[#D4E3FA] bg-white px-4 py-2.5 text-xs font-bold tabular-nums">
          <span className="text-[#0B2342]">Высота: {score} м</span>
          <span className="text-[#1558BD]">Рекорд: {bestScore} м</span>
        </div>

        <div className="relative w-full max-w-[360px] overflow-hidden rounded-3xl border border-[#B8D4FC] shadow-lg">
          <canvas
            ref={canvasRef}
            width={360}
            height={340}
            className="block w-full"
            data-testid="pepejump-canvas"
          />

          {phase === 'idle' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B2342]/40 p-4 text-center text-white">
              <p className="font-display text-2xl font-extrabold">Pepe Jump</p>
              <p className="mt-1 text-xs font-medium text-sky-100">
                Стрелки или кнопки снизу — бесплатно и со звёздами за рекорд
              </p>
              <button
                type="button"
                onClick={startGame}
                className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-white px-6 py-2.5 text-sm font-extrabold text-[#1558BD] shadow-lg active:scale-95"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Начать</span>
              </button>
            </div>
          )}

          {phase === 'over' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B2342]/55 p-4 text-center text-white">
              <p className="font-display text-2xl font-extrabold">Финиш!</p>
              <p className="mt-1 text-sm font-bold text-amber-300 tabular-nums">
                Награда: +{formatStars(earnedStars)} ★
              </p>
              <button
                type="button"
                onClick={startGame}
                className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#1D6FE2] px-6 py-2.5 text-sm font-extrabold text-white shadow-lg active:scale-95"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ещё раз</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid w-full max-w-[360px] grid-cols-2 gap-3">
          <button
            type="button"
            aria-label="Двигаться влево"
            onPointerDown={() => {
              steerRef.current = -1;
            }}
            onPointerUp={() => {
              steerRef.current = 0;
            }}
            onPointerLeave={() => {
              steerRef.current = 0;
            }}
            className="flex min-h-[50px] items-center justify-center gap-1 rounded-2xl border border-[#C8DDFB] bg-white text-sm font-bold text-[#0B2342] shadow-sm active:bg-[#DCEAFF]"
          >
            <ChevronLeft className="h-5 w-5" />
            <span>Влево</span>
          </button>
          <button
            type="button"
            aria-label="Двигаться вправо"
            onPointerDown={() => {
              steerRef.current = 1;
            }}
            onPointerUp={() => {
              steerRef.current = 0;
            }}
            onPointerLeave={() => {
              steerRef.current = 0;
            }}
            className="flex min-h-[50px] items-center justify-center gap-1 rounded-2xl border border-[#C8DDFB] bg-white text-sm font-bold text-[#0B2342] shadow-sm active:bg-[#DCEAFF]"
          >
            <span>Вправо</span>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </GameModalShell>
  );
};
