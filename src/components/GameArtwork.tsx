import React from 'react';
import { Bell, Crown, Diamond, Gift, Snowflake, Star, TreePine, Sparkles } from 'lucide-react';
import type { GameId, GiftPrize } from '../types/game';

export function GiftIcon({
  icon,
  className = 'w-6 h-6',
}: {
  icon: GiftPrize['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'snowflake':
      return <Snowflake className={className} />;
    case 'gift':
      return <Gift className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'diamond':
      return <Diamond className={className} />;
    case 'tree':
      return <TreePine className={className} />;
    case 'bell':
      return <Bell className={className} />;
    case 'skate':
      return <Sparkles className={className} />;
  }
}

export function SecondaryCardArt({ id }: { id: GameId }) {
  switch (id) {
    case 'giveaways':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#0F2A5E] via-[#1B499B] to-[#0B1E42] pb-7 sm:pb-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(56,189,248,0.35),transparent_60%)]" />
          <svg viewBox="0 0 120 120" className="relative h-16 w-16 drop-shadow-[0_12px_20px_rgba(0,0,0,0.35)] sm:h-28 sm:w-28">
            <path
              d="M22 66c0-20 17-34 38-34s38 14 38 34c0 6-3 10-8 10H30c-5 0-8-4-8-10Z"
              fill="#E2EEFF"
              stroke="#38BDF8"
              strokeWidth="2.5"
            />
            <path
              d="M28 74c8-6 20-8 32-8s24 2 32 8l12 6c-12 6-26 9-44 9s-32-3-44-9l12-6Z"
              fill="#1D6FE2"
              stroke="#93C5FD"
              strokeWidth="2"
            />
            <path
              d="M44 58l28-11-5 24-10-6-6 6-2-8-5-5Z"
              fill="#1D6FE2"
            />
            <circle cx="92" cy="30" r="6" fill="#FDE047" opacity="0.9" />
            <circle cx="24" cy="34" r="3" fill="#FFFFFF" opacity="0.85" />
          </svg>
        </div>
      );

    case 'mineslot':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#0284C7] via-[#1D6FE2] to-[#0F2C6B] pb-8 sm:pb-12">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.28),transparent_55%)]" />
          <div className="relative grid grid-cols-3 gap-1 rounded-xl border border-white/40 bg-white/15 p-1.5 shadow-xl backdrop-blur-xs sm:gap-2 sm:rounded-2xl sm:p-2.5">
            {[
              { bg: 'from-sky-100 to-blue-200', color: '#0369A1', kind: 'snow' },
              { bg: 'from-amber-200 to-amber-400', color: '#92400E', kind: 'star' },
              { bg: 'from-sky-100 to-blue-200', color: '#0369A1', kind: 'snow' },
              { bg: 'from-cyan-100 to-sky-300', color: '#0C4A6E', kind: 'gem' },
              { bg: 'from-blue-500 to-indigo-700', color: '#FFFFFF', kind: 'gift' },
              { bg: 'from-cyan-100 to-sky-300', color: '#0C4A6E', kind: 'gem' },
              { bg: 'from-amber-200 to-amber-400', color: '#92400E', kind: 'star' },
              { bg: 'from-amber-200 to-amber-400', color: '#92400E', kind: 'star' },
              { bg: 'from-amber-200 to-amber-400', color: '#92400E', kind: 'star' },
            ].map((cell, i) => (
              <div
                key={i}
                className={`flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-b ${cell.bg} shadow-sm sm:h-9 sm:w-9 sm:rounded-lg`}
              >
                {cell.kind === 'star' && <Star className="h-3 w-3 fill-current sm:h-5 sm:w-5" style={{ color: cell.color }} />}
                {cell.kind === 'snow' && <Snowflake className="h-3 w-3 sm:h-5 sm:w-5" style={{ color: cell.color }} />}
                {cell.kind === 'gem' && <Diamond className="h-3 w-3 fill-current sm:h-5 sm:w-5" style={{ color: cell.color }} />}
                {cell.kind === 'gift' && <Gift className="h-3 w-3 sm:h-5 sm:w-5" style={{ color: cell.color }} />}
              </div>
            ))}
          </div>
        </div>
      );

    case 'tower':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#0C4A6E] via-[#0284C7] to-[#1E3A8A] pt-5 pb-8 sm:pt-0 sm:pb-10">
          <div className="relative flex flex-col items-center gap-1 sm:gap-2">
            <div className="flex gap-1 sm:gap-2">
              <div className="flex h-5 w-5 items-center justify-center rounded-md border border-amber-200 bg-amber-300 text-[#0B2342] shadow-md sm:h-9 sm:w-9 sm:rounded-lg">
                <Star className="h-3 w-3 fill-current sm:h-5 sm:w-5" />
              </div>
              <div className="flex h-5 w-5 items-center justify-center rounded-md border border-white/40 bg-white/25 text-white sm:h-9 sm:w-9 sm:rounded-lg">
                <Snowflake className="h-3 w-3 sm:h-5 sm:w-5" />
              </div>
              <div className="flex h-5 w-5 items-center justify-center rounded-md border border-white/50 bg-white/85 text-[#1D6FE2] sm:h-9 sm:w-9 sm:rounded-lg">
                <Gift className="h-3 w-3 sm:h-5 sm:w-5" />
              </div>
            </div>
            <div className="flex gap-1 sm:gap-2">
              <div className="h-5 w-5 rounded-md border border-sky-200/70 bg-sky-100/75 sm:h-9 sm:w-9 sm:rounded-lg" />
              <div className="flex h-5 w-5 items-center justify-center rounded-md border border-white bg-white text-[#1D6FE2] shadow-lg sm:h-9 sm:w-9 sm:rounded-lg">
                <Gift className="h-3 w-3 sm:h-5 sm:w-5" />
              </div>
              <div className="h-5 w-5 rounded-md border border-sky-200/70 bg-sky-100/75 sm:h-9 sm:w-9 sm:rounded-lg" />
            </div>
            <div className="flex gap-1 sm:gap-2">
              <div className="h-5 w-5 rounded-md border border-white/30 bg-white/20 sm:h-9 sm:w-9 sm:rounded-lg" />
              <div className="h-5 w-5 rounded-md border border-white/30 bg-white/20 sm:h-9 sm:w-9 sm:rounded-lg" />
              <div className="h-5 w-5 rounded-md border border-white/60 bg-white/85 sm:h-9 sm:w-9 sm:rounded-lg" />
            </div>
          </div>
        </div>
      );

    case 'giftroad':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#0E2F63] via-[#1B53A8] to-[#081F44] pt-4 pb-10 sm:pt-0 sm:pb-10">
          {/* Dashed snowy road lanes */}
          <div className="absolute inset-x-0 top-[26%] bottom-[32%] flex justify-evenly border-y-2 border-white/35 bg-[#112647]/70 sm:top-[24%] sm:bottom-[26%]">
            <span className="h-full w-0.5 border-l-2 border-dashed border-sky-200/50" />
            <span className="h-full w-0.5 border-l-2 border-dashed border-sky-200/50" />
          </div>

          <div className="relative z-10 flex items-center gap-1.5 sm:gap-3">
            {/* Festive Chicken/Snowman runner */}
            <svg viewBox="0 0 64 64" className="h-10 w-10 drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] sm:h-16 sm:w-16">
              <circle cx="32" cy="36" r="18" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2.5" />
              <path d="M22 21 L42 21 L35 7 L25 14 Z" fill="#1D6FE2" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="35" cy="7" r="3.5" fill="#FFFFFF" />
              <circle cx="27" cy="33" r="2.8" fill="#0B2342" />
              <circle cx="37" cy="33" r="2.8" fill="#0B2342" />
              <polygon points="32,37 39,41 32,45" fill="#F59E0B" />
              <rect x="20" y="42" width="24" height="5" rx="2.5" fill="#1D6FE2" />
            </svg>
            <div className="flex flex-col items-center gap-0.5 sm:gap-1">
              <span className="rounded-full bg-[#F59E0B] px-1.5 py-0.5 text-[8px] font-extrabold text-[#0B2342] shadow-md sm:text-[11px]">
                ×3.6
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 text-[#0B2342] shadow-lg sm:h-10 sm:w-10 sm:rounded-xl">
                <Gift className="h-3.5 w-3.5 sm:h-5 sm:w-5" />
              </div>
            </div>
          </div>
        </div>
      );

    default:
      return (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1D6FE2] to-[#0B2545]">
          <Snowflake className="h-12 w-12 text-white/80" />
        </div>
      );
  }
}

export function rarityStyles(rarity: GiftPrize['rarity']): { label: string; colorClass: string; bgClass: string } {
  switch (rarity) {
    case 'common':
      return { label: 'Обычный', colorClass: 'text-[#3B6296]', bgClass: 'bg-[#E9F2FF] border-[#CFE1FA]' };
    case 'rare':
      return { label: 'Редкий', colorClass: 'text-[#1558BD]', bgClass: 'bg-[#DCEAFF] border-[#9EC3F8]' };
    case 'epic':
      return { label: 'Эпик', colorClass: 'text-[#0B4A99]', bgClass: 'bg-[#CFE7FF] border-[#38BDF8]' };
    case 'legendary':
      return { label: 'Легенда', colorClass: 'text-[#92400E]', bgClass: 'bg-[#FEF3C7] border-[#F59E0B]' };
  }
}
