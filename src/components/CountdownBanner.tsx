import React, { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Gift } from 'lucide-react';
import { SNOW_GLOBE_IMAGE } from '../data/catalog';
import { getCountdownTo2027, padTwo } from '../game/rules';

interface CountdownBannerProps {
  onOpenCases: () => void;
  onOpenCalendar: () => void;
  onOpenTasks: () => void;
  dailyCaseReady: boolean;
}

export const CountdownBanner: React.FC<CountdownBannerProps> = ({
  onOpenCases,
  onOpenCalendar,
  onOpenTasks,
  dailyCaseReady,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const countdown = getCountdownTo2027(now);

  return (
    <section
      aria-label="Новогодний обратный отсчёт 2027"
      className="relative overflow-hidden rounded-[26px] border border-white/90 bg-gradient-to-br from-[#FFFFFF] via-[#EAF3FF] to-[#D6E8FF] p-4 shadow-[0_14px_34px_-18px_rgba(21,88,189,0.38)] sm:p-5"
    >
      {/* Subtle arctic sparkle highlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-[#38BDF8]/20 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 left-12 h-32 w-32 rounded-full bg-[#1D6FE2]/12 blur-2xl"
      />

      <div className="relative z-10 flex items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#BFDBFE] bg-white shadow-sm sm:h-12 sm:w-12">
              <span className="text-[9px] font-bold leading-none text-[#1D6FE2] sm:text-[10px]">ДЕК</span>
              <span className="mt-0.5 font-display text-base font-extrabold leading-none text-[#0B2342] tabular-nums sm:text-lg">
                31
              </span>
            </div>

            <div className="min-w-0">
              <h2 className="font-display text-[17px] font-extrabold leading-tight tracking-tight text-[#0B2342] sm:text-xl">
                С наступающим 2027!
              </h2>
              <p className="mt-0.5 text-[11px] font-semibold text-[#3C5C84] sm:text-sm tabular-nums">
                до Нового года{' '}
                <span className="font-bold text-[#1558BD]">
                  {countdown.isNewYear
                    ? '0 дн. 00:00:00'
                    : `${countdown.days} дн. ${padTwo(countdown.hours)}:${padTwo(countdown.minutes)}:${padTwo(countdown.seconds)}`}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenCases}
              className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-xl bg-[#1D6FE2] px-3 py-2 text-[11px] font-bold text-white shadow-[0_8px_18px_-6px_rgba(29,111,226,0.65)] transition hover:bg-[#1558BD] active:scale-95 sm:min-h-[40px] sm:gap-1.5 sm:px-4 sm:text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE2]"
            >
              <span>Кейс</span>
              <ArrowRight className="h-3.5 w-3.5" />
              {dailyCaseReady && (
                <span className="hidden rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-bold sm:inline-block">
                  Free
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCalendar}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#C5DCFA] bg-white/95 px-2.5 py-2 text-[11px] font-bold text-[#0B2342] transition hover:bg-white active:scale-95 sm:min-h-[40px] sm:px-3.5 sm:text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE2]"
            >
              <CalendarDays className="h-3.5 w-3.5 text-[#1D6FE2]" />
              <span>Календарь</span>
            </button>

            <button
              type="button"
              onClick={onOpenTasks}
              aria-label="Открыть бонусы и задания"
              title="Бонусы и задания"
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-[#C5DCFA] bg-white/95 px-2.5 py-2 text-xs font-bold text-[#1D6FE2] transition hover:bg-white active:scale-95 sm:min-h-[40px] sm:min-w-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE2]"
            >
              <Gift className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#E8F2FF] shadow-[0_12px_26px_-10px_rgba(21,88,189,0.45)] sm:h-28 sm:w-28 animate-gentle-float">
          {!imgFailed ? (
            <img
              src={SNOW_GLOBE_IMAGE}
              alt="Новогодний снежный шар EasyGames"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full scale-110 object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-b from-[#FFFFFF] to-[#CBE1FF]">
              <Gift className="h-10 w-10 text-[#1D6FE2]" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
