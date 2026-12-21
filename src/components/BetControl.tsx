import React from 'react';
import { MIN_BET_RUB, formatTon, rubToTon } from '../game/rules';

interface BetControlProps {
  bet: number;
  maxBalance: number;
  tonRubRate: number;
  disabled?: boolean;
  onChange: (nextBet: number) => void;
  presets?: number[];
}

export const BetControl: React.FC<BetControlProps> = ({
  bet,
  maxBalance,
  tonRubRate,
  disabled = false,
  onChange,
  presets = [10, 25, 50, 100, 250],
}) => {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-xs font-bold text-[#0B2342]">Ставка (от {MIN_BET_RUB} ₽)</span>
          <span className="text-[11px] font-semibold text-[#506A8E] tabular-nums">
            ≈ {formatTon(rubToTon(Math.max(MIN_BET_RUB, bet || 0), tonRubRate))}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={MIN_BET_RUB}
            inputMode="numeric"
            disabled={disabled}
            value={bet || ''}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '') {
                onChange(0);
                return;
              }
              const parsed = Math.round(Number(raw));
              if (Number.isFinite(parsed)) {
                onChange(Math.max(0, Math.min(100000, parsed)));
              }
            }}
            onBlur={() => {
              if (bet < MIN_BET_RUB) onChange(MIN_BET_RUB);
            }}
            aria-label="Своя ставка в рублях"
            className="w-24 rounded-lg border border-[#C6DDFB] bg-[#F6FAFF] px-2.5 py-1.5 text-right text-xs font-extrabold text-[#0B2342] tabular-nums outline-none focus:border-[#1D6FE2] disabled:opacity-60"
          />
          <button
            type="button"
            disabled={disabled || maxBalance < MIN_BET_RUB}
            onClick={() => onChange(Math.max(MIN_BET_RUB, Math.floor(maxBalance)))}
            className="rounded-lg bg-[#E4EFFD] px-2 py-1.5 text-[11px] font-extrabold text-[#1558BD] transition hover:bg-[#D2E4FB] disabled:opacity-50"
          >
            МАКС
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {presets.map((amount) => (
          <button
            key={amount}
            type="button"
            disabled={disabled}
            onClick={() => onChange(amount)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums transition ${
              bet === amount
                ? 'bg-[#1D6FE2] text-white'
                : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
            }`}
          >
            {amount} ₽
          </button>
        ))}
      </div>
    </div>
  );
};
