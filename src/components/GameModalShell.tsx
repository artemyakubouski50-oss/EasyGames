import React, { useEffect } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { formatRub, formatTon, rubToTon } from '../game/rules';

interface GameModalShellProps {
  title: string;
  subtitle?: string;
  balanceRub: number;
  tonRubRate: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

export const GameModalShell: React.FC<GameModalShellProps> = ({
  title,
  subtitle,
  balanceRub,
  tonRubRate,
  soundEnabled,
  onToggleSound,
  onClose,
  children,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#0B2342]/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-[#CFE2FC] bg-[#F5F9FF] shadow-[0_30px_70px_-20px_rgba(11,35,66,0.5)] animate-pop-in sm:rounded-[28px]">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#D8E7FC] bg-white/95 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть игру"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4E3FA] bg-[#F1F6FE] text-[#0B2342] transition hover:bg-[#E3EEFF] active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-extrabold text-[#0B2342] sm:text-lg">
                {title}
              </h2>
              {subtitle && (
                <p className="truncate text-xs font-medium text-[#506A8E]">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFE2FC] bg-[#EFF6FF] px-3 py-1.5 text-[11px] font-extrabold text-[#0B2342] tabular-nums">
              <span>{formatRub(balanceRub)}</span>
              <span className="text-[#93C5FD]">|</span>
              <span className="text-[#1558BD]">{formatTon(rubToTon(balanceRub, tonRubRate))}</span>
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4E3FA] bg-[#F1F6FE] text-[#1D6FE2] transition hover:bg-[#E3EEFF] active:scale-95"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#64748B]" />}
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
};
