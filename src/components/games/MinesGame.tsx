import React, { useMemo, useState } from 'react';
import { Bomb, Diamond, Sparkles, Star } from 'lucide-react';
import {
  calculateMinesMultiplier,
  formatMultiplier,
  formatStars,
  generateMinesBoard,
} from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface MinesGameProps {
  stars: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const TOTAL_CELLS = 25;
const BET_OPTIONS = [10, 25, 50, 100, 250];
const MINE_OPTIONS = [3, 5, 8, 12];

export const MinesGame: React.FC<MinesGameProps> = ({
  stars,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [minesCount, setMinesCount] = useState(5);
  const [phase, setPhase] = useState<'idle' | 'playing' | 'won' | 'lost'>('idle');
  const [mineIndices, setMineIndices] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [statusMessage, setStatusMessage] = useState('Выбери ставку и начни раунд');

  const multiplier = useMemo(
    () => calculateMinesMultiplier(TOTAL_CELLS, minesCount, revealed.length),
    [minesCount, revealed.length]
  );

  const nextMultiplier = useMemo(
    () => calculateMinesMultiplier(TOTAL_CELLS, minesCount, revealed.length + 1),
    [minesCount, revealed.length]
  );

  const currentWin = Math.round(bet * multiplier);

  const startRound = () => {
    if (bet < 10 || stars < bet) {
      setStatusMessage(bet < 10 ? 'Минимальная ставка — 10 ★' : 'Недостаточно звёзд для ставки');
      return;
    }
    const board = generateMinesBoard(TOTAL_CELLS, minesCount);
    setMineIndices(board);
    setRevealed([]);
    setPhase('playing');
    setStatusMessage('Открывай ледяные плитки и избегай бомб');
    onApplyResult('Мины', -bet, `Ставка ${bet} ★ (${minesCount} мин)`);
    playClickSound(soundEnabled);
    triggerHaptic('light');
  };

  const revealCell = (index: number) => {
    if (phase !== 'playing' || revealed.includes(index)) return;
    const isMine = mineIndices.includes(index);
    const nextRevealed = [...revealed, index];
    setRevealed(nextRevealed);

    if (isMine) {
      setPhase('lost');
      setStatusMessage(`Мина! Раунд завершён (−${bet} ★)`);
      playLoseSound(soundEnabled);
      triggerHaptic('error');
      return;
    }

    const nextMult = calculateMinesMultiplier(TOTAL_CELLS, minesCount, nextRevealed.length);
    const safeLimit = TOTAL_CELLS - minesCount;
    playClickSound(soundEnabled);
    triggerHaptic('light');

    if (nextRevealed.length >= safeLimit) {
      const payout = Math.round(bet * nextMult);
      setPhase('won');
      setStatusMessage(`Все кристаллы найдены! Выигрыш +${formatStars(payout)} ★`);
      onApplyResult('Мины', payout, `Полная зачистка ${formatMultiplier(nextMult)}`);
      playWinSound(soundEnabled);
      triggerHaptic('success');
    } else {
      setStatusMessage(`Множитель ${formatMultiplier(nextMult)} — можно забрать или открыть ещё`);
    }
  };

  const cashOut = () => {
    if (phase !== 'playing' || revealed.length === 0) return;
    const payout = Math.round(bet * multiplier);
    setPhase('won');
    setStatusMessage(`Забрано ${formatStars(payout)} ★ (${formatMultiplier(multiplier)})`);
    onApplyResult('Мины', payout, `Вывод на ${formatMultiplier(multiplier)}`);
    playWinSound(soundEnabled);
    triggerHaptic('success');
  };

  return (
    <GameModalShell
      title="Мины"
      subtitle="Находи кристаллы, обходи снежные мины"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between rounded-2xl border border-[#D4E3FA] bg-white px-4 py-3">
          <div>
            <p className="text-[11px] font-semibold text-[#506A8E]">Текущий множитель</p>
            <p className="font-display text-2xl font-extrabold text-[#1D6FE2] tabular-nums">
              {formatMultiplier(multiplier)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold text-[#506A8E]">
              {phase === 'playing' ? 'Следующий шаг' : 'Статус'}
            </p>
            <p className="text-sm font-bold text-[#0B2342] tabular-nums">
              {phase === 'playing' ? formatMultiplier(nextMultiplier) : `${minesCount} мин`}
            </p>
          </div>
        </div>

        <div
          className="grid grid-cols-5 gap-2 rounded-3xl border border-[#C8DDFB] bg-gradient-to-b from-[#DCEBFF] to-[#EDF4FF] p-3"
          data-testid="mines-grid"
        >
          {Array.from({ length: TOTAL_CELLS }, (_, idx) => {
            const isRevealed = revealed.includes(idx);
            const isMine = mineIndices.includes(idx);
            const showEndMine = (phase === 'lost' || phase === 'won') && isMine;
            const showSafe = isRevealed && !isMine;

            return (
              <button
                key={idx}
                type="button"
                aria-label={`Плитка ${idx + 1}`}
                disabled={phase !== 'playing' || isRevealed}
                onClick={() => revealCell(idx)}
                className={`flex aspect-square items-center justify-center rounded-xl border font-bold transition duration-150 ${
                  showSafe
                    ? 'border-[#38BDF8] bg-gradient-to-b from-[#FFFFFF] to-[#D9F1FF] text-[#0284C7] shadow-inner'
                    : showEndMine
                      ? isRevealed
                        ? 'border-[#DC2626] bg-[#FEE2E2] text-[#DC2626]'
                        : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#EF4444]/80'
                      : phase === 'playing'
                        ? 'border-white bg-gradient-to-b from-[#FFFFFF] to-[#CFE3FF] text-[#1D6FE2] shadow-[0_4px_0_#A6C7F5] hover:-translate-y-0.5 active:translate-y-0'
                        : 'border-white/70 bg-white/75 text-[#9BB4D4]'
                }`}
              >
                {showSafe && <Diamond className="h-6 w-6 fill-[#38BDF8] text-[#0284C7]" />}
                {showEndMine && <Bomb className="h-5 w-5" />}
                {!showSafe && !showEndMine && phase === 'playing' && (
                  <Sparkles className="h-4 w-4 opacity-40" />
                )}
              </button>
            );
          })}
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{statusMessage}</p>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0B2342]">Ставка (от 10 ★)</span>
              <input
                type="number"
                min={10}
                disabled={phase === 'playing'}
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
                  disabled={phase === 'playing'}
                  onClick={() => setBet(amount)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition tabular-nums ${
                    bet === amount
                      ? 'bg-[#1D6FE2] text-white'
                      : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                  }`}
                >
                  {amount}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Количество мин</span>
            <div className="flex gap-1.5">
              {MINE_OPTIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  disabled={phase === 'playing'}
                  onClick={() => setMinesCount(count)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition tabular-nums ${
                    minesCount === count
                      ? 'bg-[#0B2342] text-white'
                      : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          {phase === 'playing' ? (
            <button
              type="button"
              disabled={revealed.length === 0}
              onClick={cashOut}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#047857] active:scale-[0.98] disabled:bg-[#9FB5CE]"
            >
              <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
              <span className="tabular-nums">
                {revealed.length === 0
                  ? 'Открой хотя бы одну плитку'
                  : `Забрать ${formatStars(currentWin)} ★ (${formatMultiplier(multiplier)})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={bet < 10 || stars < bet}
              onClick={startRound}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
            >
              <span>{phase === 'idle' ? 'Начать игру' : 'Сыграть ещё'}</span>
              <span className="tabular-nums">· {Math.max(10, bet || 0)} ★</span>
            </button>
          )}
        </div>
      </div>
    </GameModalShell>
  );
};
