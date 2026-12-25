import React, { useEffect } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDone();
    }, 650);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-[#091E3A]"
      style={{
        background:
          'radial-gradient(circle at 50% 32%, #FFFFFF 0%, #EAF2FF 52%, #D4E6FF 100%)',
      }}
      onClick={onDone}
      role="button"
      tabIndex={0}
      aria-label="Пропустить заставку EasyGames"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onDone();
      }}
    >
      <div className="flex flex-col items-center gap-4 animate-pop-in">
        <div className="h-22 w-22 overflow-hidden rounded-[26px] shadow-[0_22px_48px_-14px_rgba(29,111,226,0.52)] ring-4 ring-white">
          <img
            src="/easygames-icon.jpg"
            alt="EasyGames"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="text-center">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#091E3A]">
            Easy<span className="text-[#1D6FE2]">Games</span>
          </h1>
          <p className="mt-1 text-xs font-semibold tracking-wide text-[#526C8F]">
            Игры, кейсы и подарки Telegram
          </p>
        </div>
      </div>

      <div className="absolute bottom-14 left-1/2 w-48 max-w-[70vw] -translate-x-1/2">
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-[#D4E3FA]">
          <div className="animate-splash-bar h-full w-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#1D6FE2] to-[#0D4AA8]" />
        </div>
      </div>
    </div>
  );
};
