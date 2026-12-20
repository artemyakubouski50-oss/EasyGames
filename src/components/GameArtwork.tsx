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

    case 'pepejump':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#073B75] via-[#0E5AA7] to-[#38BDF8] pb-8 sm:pb-10">
          <div className="absolute bottom-11 left-4 right-4 h-2 rounded-full bg-white/90 shadow-[0_6px_14px_rgba(3,44,96,0.45)] sm:bottom-16 sm:h-3" />
          <svg viewBox="0 0 120 120" className="relative h-16 w-16 drop-shadow-[0_12px_16px_rgba(5,32,74,0.45)] sm:h-28 sm:w-28">
            <path d="M40 42 C48 16, 78 14, 88 30 L76 44 Z" fill="#1D6FE2" stroke="#FFFFFF" strokeWidth="2.5" />
            <circle cx="88" cy="30" r="6" fill="#FFFFFF" />
            <rect x="36" y="38" width="44" height="9" rx="4.5" fill="#FFFFFF" />
            <ellipse cx="58" cy="68" rx="24" ry="18" fill="#52C478" stroke="#FFFFFF" strokeWidth="2.5" />
            <circle cx="48" cy="52" r="8" fill="#FFFFFF" />
            <circle cx="68" cy="52" r="8" fill="#FFFFFF" />
            <circle cx="49" cy="52" r="4" fill="#0B2342" />
            <circle cx="69" cy="52" r="4" fill="#0B2342" />
            <path d="M46 71 Q58 78 70 71" fill="none" stroke="#14532D" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="44" cy="84" rx="7" ry="4" fill="#3FA764" />
            <ellipse cx="72" cy="84" rx="7" ry="4" fill="#3FA764" />
          </svg>
        </div>
      );

    case 'plane':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#0C2661] pb-6 sm:pb-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_25%,rgba(125,211,252,0.5),transparent_55%)]" />
          <svg viewBox="0 0 120 120" className="relative h-16 w-16 drop-shadow-[0_12px_20px_rgba(0,0,0,0.3)] sm:h-28 sm:w-28">
            <path d="M18 82 Q52 68 88 30" fill="none" stroke="#E0F2FE" strokeWidth="3" strokeDasharray="6 6" opacity="0.8" />
            <g transform="rotate(-30 62 56)">
              <path d="M26 56 L98 52 C104 52 104 60 98 60 L26 60 Z" fill="#FFFFFF" />
              <path d="M52 54 L66 26 L76 26 L68 54 Z" fill="#DBEAFE" />
              <path d="M52 58 L64 84 L74 84 L66 58 Z" fill="#93C5FD" />
              <path d="M26 56 L36 40 L44 40 L38 56 Z" fill="#38BDF8" />
              <circle cx="84" cy="56" r="3" fill="#1D6FE2" />
            </g>
          </svg>
        </div>
      );

    case 'giftroad':
      return (
        <div className="relative flex h-full w-full items-center justify-end overflow-hidden bg-gradient-to-r from-[#0C4A6E] via-[#0284C7] to-[#1E3A8A] pr-6 sm:pr-12">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_45%,rgba(125,211,252,0.45),transparent_55%)]" />
          <div className="relative flex items-center gap-2.5 sm:gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/60 bg-white/95 text-[#1D6FE2] shadow-lg sm:h-16 sm:w-16 sm:rounded-2xl">
              <Gift className="h-5 w-5 sm:h-8 sm:w-8" />
            </div>
            <div className="flex h-12 w-12 -translate-y-2 items-center justify-center rounded-xl border-2 border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 text-[#0B2342] shadow-lg sm:h-18 sm:w-18 sm:rounded-2xl">
              <Star className="h-6 w-6 fill-current sm:h-9 sm:w-9" />
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/50 bg-sky-100/85 text-[#0284C7] shadow-lg sm:h-16 sm:w-16 sm:rounded-2xl">
              <Snowflake className="h-5 w-5 sm:h-8 sm:w-8" />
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
