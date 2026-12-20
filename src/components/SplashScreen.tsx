import React, { useEffect } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDone();
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-[#0B2342]"
      style={{
        background:
          'radial-gradient(circle at 50% 35%, #FFFFFF 0%, #E7F1FF 48%, #CBE1FF 100%)',
      }}
      onClick={onDone}
      role="button"
      tabIndex={0}
      aria-label="Пропустить заставку EasyGames"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onDone();
      }}
    >
      <div className="flex flex-col items-center gap-5 animate-pop-in">
        <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-[#2B82F6] via-[#1D6FE2] to-[#0D46A0] shadow-[0_20px_50px_-14px_rgba(29,111,226,0.55)] ring-4 ring-white/80">
          <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
            <path
              d="M14 18h20v7H22v6h10v7H22v6h12v7H14V18Z"
              fill="#FFFFFF"
            />
            <path
              d="M40 25c0-4 3-7 7-7h5v7h-4c-1 0-1 1-1 2v10c0 1 0 2 1 2h4v-6h-3v-6h10v16c0 4-3 7-7 7h-5c-4 0-7-3-7-7V25Z"
              fill="#AEE3FF"
            />
            <circle cx="52" cy="14" r="3.5" fill="#FDE047" />
          </svg>
        </div>

        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0B2342]">
            Easy<span className="text-[#1D6FE2]">Games</span>
          </h1>
          <p className="mt-1 text-sm font-medium text-[#4B6B94]">
            Новогодний сезон 2027
          </p>
        </div>
      </div>

      <div className="absolute bottom-14 left-1/2 w-56 max-w-[75vw] -translate-x-1/2">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80 shadow-inner ring-1 ring-[#BFDBFE]">
          <div className="animate-splash-bar h-full w-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#1D6FE2] to-[#0D4AA8]" />
        </div>
      </div>
    </div>
  );
};
