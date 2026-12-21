import React, { useState } from 'react';
import { Banknote, Gift, Snowflake } from 'lucide-react';
import {
  MIN_BET_RUB,
  calculateTowerMultiplier,
  formatMultiplier,
  formatRub,
  formatTon,
  rubToTon,
} from '../../game/rules';
import { playClickSound, playLoseSound, playWinSound } from '../../utils/audio';
import { triggerHaptic } from '../../utils/storage';
import { GameModalShell } from '../GameModalShell';

interface TowerGameProps {
  balanceRub: number;
  tonRubRate: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onApplyResult: (gameTitle: string, delta: number, detail: string) => void;
  onClose: () => void;
}

const ROWS = 5;
const BET_OPTIONS = [10, 25, 50, 100, 250];

export const TowerGame: React.FC<TowerGameProps> = ({
  balanceRub,
  tonRubRate,
  soundEnabled,
  onToggleSound,
  onApplyResult,
  onClose,
}) => {
  const [bet, setBet] = useState(50);
  const [phase, setPhase] = useState<'idle' | 'playing' | 'won' | 'lost'>('idle');
  const [currentRow, setCurrentRow] = useState(0);
  const [badLanes, setBadLanes] = useState<number[][]>([]);
  const [chosenLanes, setChosenLanes] = useState<number[]>([]);
  const [message, setMessage] = useState('Поднимайся по башне и обходи ловушки');

  const multiplier = calculateTowerMultiplier(currentRow);

  const start = () => {
    if (bet < MIN_BET_RUB || balanceRub < bet) return;
    const traps = Array.from({ length: ROWS }, (_, r) => {
      const trapCount = r >= 2 && Math.random() < 0.45 ? 2 : 1;
      const pool = [0, 1, 2];
      const rowTraps: number[] = [];
      for (let i = 0; i < trapCount; i++) {
        const pick = Math.floor(Math.random() * pool.length);
        rowTraps.push(pool.splice(pick, 1)[0]);
      }
      return rowTraps;
    });
    setBadLanes(traps);
    setChosenLanes([]);
    setCurrentRow(0);
    setPhase('playing');
    setMessage('Этаж 1 из 5 — выбери надёжную плитку');
    onApplyResult('Башня', -bet, `Ставка ${formatRub(bet)}`);
    playClickSound(soundEnabled);
    triggerHaptic('light');
  };

  const pickLane = (rowIdx: number, laneIdx: number) => {
    if (phase !== 'playing' || rowIdx !== currentRow) return;
    const isTrap = (badLanes[rowIdx] || []).includes(laneIdx);
    const nextChosen = [...chosenLanes, laneIdx];
    setChosenLanes(nextChosen);

    if (isTrap) {
      setPhase('lost');
      setMessage('Ловушка! Башня обрушилась.');
      playLoseSound(soundEnabled);
      triggerHaptic('error');
      return;
    }

    const nextRow = currentRow + 1;
    setCurrentRow(nextRow);
    const nextMult = calculateTowerMultiplier(nextRow);

    if (nextRow >= ROWS) {
      const payout = Math.round(bet * nextMult);
      setPhase('won');
      setMessage(`Вершина взята! +${formatRub(payout)} (${formatMultiplier(nextMult)})`);
      onApplyResult('Башня', payout, `Финиш ${formatMultiplier(nextMult)}`);
      playWinSound(soundEnabled);
      triggerHaptic('success');
    } else {
      setMessage(`Этаж пройден! ${formatMultiplier(nextMult)} — шаг ${nextRow + 1} из ${ROWS}`);
      playClickSound(soundEnabled);
      triggerHaptic('light');
    }
  };

  const cashOut = () => {
    if (phase !== 'playing' || currentRow === 0) return;
    const payout = Math.round(bet * multiplier);
    setPhase('won');
    setMessage(`Забрано ${formatRub(payout)} (${formatMultiplier(multiplier)})`);
    onApplyResult('Башня', payout, `Вывод на ${formatMultiplier(multiplier)}`);
    playWinSound(soundEnabled);
    triggerHaptic('success');
  };

  return (
    <GameModalShell
      title="Башня"
      subtitle="5 этажей до ×2.79"
      balanceRub={balanceRub}
      tonRubRate={tonRubRate}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col-reverse gap-2 rounded-3xl border border-[#C6DDFB] bg-gradient-to-b from-[#0E3168] to-[#1D6FE2] p-3.5">
          {Array.from({ length: ROWS }, (_, rowIdx) => {
            const isCurrent = phase === 'playing' && rowIdx === currentRow;
            const rowDone = rowIdx < chosenLanes.length;
            const rowMult = calculateTowerMultiplier(rowIdx + 1);

            return (
              <div key={rowIdx} className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-right text-xs font-extrabold text-sky-100 tabular-nums">
                  {formatMultiplier(rowMult)}
                </span>
                <div className="grid flex-1 grid-cols-3 gap-2">
                  {[0, 1, 2].map((laneIdx) => {
                    const isPicked = rowDone && chosenLanes[rowIdx] === laneIdx;
                    const isBad = (badLanes[rowIdx] || []).includes(laneIdx);
                    const revealBad = (phase === 'lost' || phase === 'won') && isBad;

                    return (
                      <button
                        key={laneIdx}
                        type="button"
                        disabled={!isCurrent}
                        onClick={() => pickLane(rowIdx, laneIdx)}
                        className={`flex h-12 items-center justify-center rounded-xl border font-bold transition ${
                          isPicked && !isBad
                            ? 'border-[#38BDF8] bg-[#E0F2FE] text-[#0284C7]'
                            : revealBad
                              ? 'border-[#FCA5A5] bg-[#FEE2E2] text-[#DC2626]'
                              : isCurrent
                                ? 'border-white bg-white/95 text-[#1D6FE2] shadow-md hover:-translate-y-0.5 active:translate-y-0'
                                : 'border-white/25 bg-white/15 text-white/40'
                        }`}
                      >
                        {isPicked && !isBad ? (
                          <Gift className="h-5 w-5" />
                        ) : revealBad ? (
                          <Snowflake className="h-5 w-5" />
                        ) : (
                          <Gift className="h-4 w-4 opacity-70" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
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
                disabled={phase === 'playing'}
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
                  disabled={phase === 'playing'}
                  onClick={() => setBet(amount)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums ${
                    bet === amount ? 'bg-[#1D6FE2] text-white' : 'bg-[#EEF4FC] text-[#0B2342]'
                  }`}
                >
                  {amount} ₽
                </button>
              ))}
            </div>
          </div>

          {phase === 'playing' ? (
            <button
              type="button"
              disabled={currentRow === 0}
              onClick={cashOut}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-[#047857] disabled:bg-[#9FB5CE]"
            >
              <Banknote className="h-4 w-4" />
              <span className="tabular-nums">
                {currentRow === 0
                  ? 'Сделай первый шаг'
                  : `Забрать ${formatRub(Math.round(bet * multiplier))} (${formatMultiplier(multiplier)})`}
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
                  ? `Начать подъём · ${formatRub(Math.max(MIN_BET_RUB, bet || 0))}`
                  : `Сыграть ещё · ${formatRub(Math.max(MIN_BET_RUB, bet || 0))}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </GameModalShell>
  );
};
