import React, { useState } from 'react';
import { Banknote, Bomb, Diamond } from 'lucide-react';
import {
  MIN_BET_RUB,
  calculateMinesMultiplier,
  formatMultiplier,
  formatRub,
  generateMinesBoard,
} from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { BetControl } from '../BetControl';
import { GameModalShell } from '../GameModalShell';

interface MinesGameProps {
  balanceRub: number;
  tonRubRate: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const TOTAL_CELLS = 25;
const MINE_OPTIONS = [3, 5, 8, 12];

export const MinesGame: React.FC<MinesGameProps> = ({
  balanceRub,
  tonRubRate,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [minesCount, setMinesCount] = useState(5);
  const [phase, setPhase] = useState<'idle' | 'playing' | 'won' | 'lost'>('idle');
  const [mines, setMines] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [message, setMessage] = useState('Выбери количество мин и открывай кристаллы');

  const currentMult = calculateMinesMultiplier(TOTAL_CELLS, minesCount, revealed.length);

  const start = () => {
    if (bet < MIN_BET_RUB || balanceRub < bet) return;
    setMines(generateMinesBoard(TOTAL_CELLS, minesCount));
    setRevealed([]);
    setPhase('playing');
    setMessage('Открывай безопасные клетки и вовремя забирай выигрыш');
    onApplyResult('Мины', -bet, `Ставка ${formatRub(bet)} (${minesCount} мин)`);
    playClickSound(soundEnabled);
    triggerHaptic('light');
  };

  const revealCell = (idx: number) => {
    if (phase !== 'playing' || revealed.includes(idx)) return;
    const nextRevealed = [...revealed, idx];
    setRevealed(nextRevealed);

    if (mines.includes(idx)) {
      setPhase('lost');
      setMessage('Мина! Раунд завершён.');
      playLoseSound(soundEnabled);
      triggerHaptic('error');
      return;
    }

    const nextMult = calculateMinesMultiplier(TOTAL_CELLS, minesCount, nextRevealed.length);
    if (nextRevealed.length >= TOTAL_CELLS - minesCount) {
      const payout = Math.round(bet * nextMult);
      setPhase('won');
      setMessage(`Всё поле открыто! +${formatRub(payout)} (${formatMultiplier(nextMult)})`);
      onApplyResult('Мины', payout, `Макс ${formatMultiplier(nextMult)}`);
      playWinSound(soundEnabled);
      triggerHaptic('success');
    } else {
      setMessage(`Кристалл! Текущий кэф ${formatMultiplier(nextMult)}`);
      playClickSound(soundEnabled);
      triggerHaptic('light');
    }
  };

  const cashOut = () => {
    if (phase !== 'playing' || revealed.length === 0) return;
    const payout = Math.round(bet * currentMult);
    setPhase('won');
    setMessage(`Забрано ${formatRub(payout)} (${formatMultiplier(currentMult)})`);
    onApplyResult('Мины', payout, `Вывод на ${formatMultiplier(currentMult)}`);
    playWinSound(soundEnabled);
    triggerHaptic('success');
  };

  return (
    <GameModalShell
      title="Мины"
      subtitle="5×5 · Открывай кристаллы и избегай мин"
      balanceRub={balanceRub}
      tonRubRate={tonRubRate}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-5 gap-2 rounded-3xl border border-[#C6DDFB] bg-[#0E3168] p-3">
          {Array.from({ length: TOTAL_CELLS }, (_, idx) => {
            const isRevealed = revealed.includes(idx);
            const isMine = mines.includes(idx);
            const showMine = isMine && (phase === 'lost' || phase === 'won');

            return (
              <button
                key={idx}
                type="button"
                disabled={phase !== 'playing' || isRevealed}
                onClick={() => revealCell(idx)}
                className={`flex aspect-square items-center justify-center rounded-xl border transition ${
                  showMine
                    ? 'border-[#FCA5A5] bg-[#FEE2E2] text-[#DC2626]'
                    : isRevealed
                      ? 'border-[#38BDF8] bg-[#E0F2FE] text-[#0284C7]'
                      : phase === 'playing'
                        ? 'border-white/50 bg-white/95 text-[#1D6FE2] shadow-sm hover:-translate-y-0.5'
                        : 'border-white/20 bg-white/15 text-white/40'
                }`}
              >
                {showMine ? (
                  <Bomb className="h-5 w-5" />
                ) : isRevealed ? (
                  <Diamond className="h-5 w-5 fill-current" />
                ) : null}
              </button>
            );
          })}
        </div>

        <p className="text-center text-xs font-semibold text-[#3C5C84]">{message}</p>

        <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B2342]">Количество мин</span>
            <div className="flex gap-1.5">
              {MINE_OPTIONS.map((count) => (
                <button
                  key={count}
                  type="button"
                  disabled={phase === 'playing'}
                  onClick={() => setMinesCount(count)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums ${
                    minesCount === count ? 'bg-[#0B2342] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <BetControl
            bet={bet}
            maxBalance={balanceRub}
            tonRubRate={tonRubRate}
            disabled={phase === 'playing'}
            onChange={setBet}
          />

          {phase === 'playing' ? (
            <button
              type="button"
              disabled={revealed.length === 0}
              onClick={cashOut}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#047857] disabled:bg-[#9FB5CE]"
            >
              <Banknote className="h-4 w-4" />
              <span className="tabular-nums">
                {revealed.length === 0
                  ? 'Открой первый кристалл'
                  : `Забрать ${formatRub(Math.round(bet * currentMult))} (${formatMultiplier(currentMult)})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={bet < MIN_BET_RUB || balanceRub < bet}
              onClick={start}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#1558BD] disabled:bg-[#9FB5CE]"
            >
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
