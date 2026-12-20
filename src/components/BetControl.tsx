import React from 'react';
import { MIN_BET_STARS, formatRub, starsToRub } from '../game/rules';

interface BetControlProps {
  bet: number;
  maxStars: number;
  starsRubRate: number;
  disabled?: boolean;
  label?: string;
  onChange: (nextBet: number) => void;
}

const QUICK_BETS = [10, 25, 50, 100, 250];

export const BetControl: React.FC<BetControlProps> = ({
  bet,
  maxStars,
  starsRubRate,
  disabled = false,
  label = 'Ставка (от 10 ★)',
  onChange,
}) => {
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Number(e.target.value);
    if (!Number.isFinite(raw)) {
      onChange(MIN_BET_STARS);
      return;
    }
    onChange(Math.max(0, Math.round(raw)));
  };

  const handleBlur = () => {
    if (bet < MIN_BET_STARS) {
      onChange(MIN_BET_STARS);
    }
  };

  const rubValue = starsToRub(bet, starsRubRate);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#0B2342]">{label}</span>
        <span className="text-[11px] font-semibold text-[#506A8E] tabular-nums">
          ≈ {formatRub(rubValue)}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            type="number"
            min={MIN_BET_STARS}
            step={1}
            disabled={disabled}
            value={bet || ''}
            onChange={handleInputChange}
            onBlur={handleBlur}
            aria-label="Своя ставка в звёздах"
            placeholder="10"
            className="w-full rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2 pr-10 text-sm font-extrabold text-[#0B2342] tabular-nums outline-none transition focus:border-[#1D6FE2] focus:bg-white disabled:opacity-60"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-[#F59E0B]">
            ★
          </span>
        </div>

        <button
          type="button"
          disabled={disabled || maxStars < MIN_BET_STARS}
          onClick={() => onChange(Math.max(MIN_BET_STARS, Math.floor(maxStars)))}
          className="rounded-xl border border-[#CFE2FC] bg-[#EEF5FF] px-3 py-2 text-xs font-extrabold text-[#1558BD] transition hover:bg-[#DCEAFF] disabled:opacity-50"
        >
          MAX
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_BETS.map((amount) => (
          <button
            key={amount}
            type="button"
            disabled={disabled}
            onClick={() => onChange(amount)}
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
  );
};
