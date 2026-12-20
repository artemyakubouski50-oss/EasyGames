import React from 'react';
import { Check, Gift, Star } from 'lucide-react';
import { CALENDAR_REWARDS } from '../data/catalog';
import { GameModalShell } from './GameModalShell';

interface CalendarModalProps {
  stars: number;
  claimedDays: number[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onClaimDay: (day: number, rewardStars: number, label: string) => void;
  onClose: () => void;
}

export const CalendarModal: React.FC<CalendarModalProps> = ({
  stars,
  claimedDays,
  soundEnabled,
  onToggleSound,
  onClaimDay,
  onClose,
}) => {
  const nextAvailableDay =
    CALENDAR_REWARDS.find((item) => !claimedDays.includes(item.day))?.day ?? null;

  return (
    <GameModalShell
      title="Новогодний календарь"
      subtitle="Открывай по одной зимней награде"
      stars={stars}
      soundEnabled={soundEnabled}
      onToggleSound={onToggleSound}
      onClose={onClose}
    >
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {CALENDAR_REWARDS.map((item) => {
          const claimed = claimedDays.includes(item.day);
          const isNext = item.day === nextAvailableDay;

          return (
            <button
              key={item.day}
              type="button"
              disabled={!isNext}
              onClick={() => onClaimDay(item.day, item.stars, item.label)}
              className={`relative flex min-h-[104px] flex-col items-center justify-between rounded-2xl border p-3 text-center transition ${
                claimed
                  ? 'border-[#BBDCFF] bg-[#E8F3FF] text-[#1558BD]'
                  : isNext
                    ? 'border-[#1D6FE2] bg-gradient-to-b from-[#FFFFFF] to-[#DCEBFF] text-[#0B2342] shadow-[0_10px_22px_-12px_rgba(29,111,226,0.55)] hover:-translate-y-0.5 active:scale-95'
                    : 'border-[#DCE8F8] bg-white/60 text-[#6F88A8] opacity-80'
              }`}
            >
              <span className="text-[11px] font-bold">День {item.day}</span>
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  claimed
                    ? 'bg-[#1D6FE2] text-white'
                    : isNext
                      ? 'bg-[#1D6FE2]/12 text-[#1D6FE2]'
                      : 'bg-[#EEF4FC] text-[#8CA4C4]'
                }`}
              >
                {claimed ? <Check className="h-5 w-5" /> : <Gift className="h-5 w-5" />}
              </div>
              <div className="flex items-center gap-1 text-xs font-extrabold tabular-nums">
                <Star className={`h-3.5 w-3.5 ${claimed ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#F59E0B]'}`} />
                <span>+{item.stars}</span>
              </div>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-center text-xs font-medium text-[#506A8E]">
        {nextAvailableDay
          ? `Доступен подарок за день ${nextAvailableDay} — нажми на подсвеченную карточку.`
          : 'Все 12 праздничных наград получены! С наступающим 2027 годом!'}
      </p>
    </GameModalShell>
  );
};
