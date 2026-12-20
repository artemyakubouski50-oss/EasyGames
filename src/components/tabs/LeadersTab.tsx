import React, { useMemo } from 'react';
import { Crown, Star, Trophy } from 'lucide-react';
import { INITIAL_LEADERBOARD } from '../../data/catalog';
import { formatStars } from '../../game/rules';
import type { LeaderboardEntry, PlayerState } from '../../types/game';

interface LeadersTabProps {
  player: PlayerState;
}

export const LeadersTab: React.FC<LeadersTabProps> = ({ player }) => {
  const ranked = useMemo<LeaderboardEntry[]>(() => {
    const me: LeaderboardEntry = {
      id: 'current-user',
      name: player.user.firstName,
      handle: player.user.username || player.user.walletLabel,
      stars: player.stars + player.totalWon,
      wins: player.gamesPlayed,
      isCurrentUser: true,
    };
    return [...INITIAL_LEADERBOARD, me].sort((a, b) => b.stars - a.stars);
  }, [player.gamesPlayed, player.stars, player.totalWon, player.user]);

  const top3 = ranked.slice(0, 3);
  const myRank = ranked.findIndex((r) => r.isCurrentUser) + 1;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0B2342]">
            Таблица лидеров
          </h2>
          <p className="mt-1 text-xs font-medium text-[#506A8E] sm:text-sm">
            Лучшие игроки новогоднего сезона EasyGames 2027
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold text-[#506A8E]">Ваша позиция</p>
          <p className="font-display text-xl font-extrabold text-[#1D6FE2] tabular-nums">
            #{myRank}
          </p>
        </div>
      </div>

      {/* Podium */}
      <div className="grid grid-cols-3 items-end gap-2.5 sm:gap-4">
        {[top3[1], top3[0], top3[2]].map((entry, idx) => {
          if (!entry) return null;
          const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
          const heightClass = rank === 1 ? 'min-h-[168px]' : rank === 2 ? 'min-h-[144px]' : 'min-h-[132px]';
          return (
            <div
              key={entry.id}
              className={`frost-card flex flex-col items-center justify-end gap-2 rounded-[22px] p-3 text-center ${heightClass} ${
                rank === 1 ? 'border-[#60A5FA] bg-gradient-to-b from-[#FFFFFF] to-[#DCEBFF]' : ''
              }`}
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl font-display text-sm font-extrabold ${
                  rank === 1
                    ? 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white shadow-md'
                    : rank === 2
                      ? 'bg-gradient-to-br from-[#1D6FE2] to-[#38BDF8] text-white'
                      : 'bg-[#DCEAFF] text-[#0B2342]'
                }`}
              >
                {rank === 1 ? <Crown className="h-5 w-5" /> : `#${rank}`}
              </div>
              <div className="min-w-0 w-full">
                <p className="truncate font-display text-xs font-extrabold text-[#0B2342] sm:text-sm">
                  {entry.name}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1558BD] tabular-nums">
                  <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                  {formatStars(entry.stars)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ranking List */}
      <div className="frost-card overflow-hidden rounded-[24px] divide-y divide-[#E4EEFC]">
        {ranked.map((entry, idx) => (
          <div
            key={entry.id}
            className={`flex items-center justify-between gap-3 px-4 py-3.5 ${
              entry.isCurrentUser ? 'bg-[#E8F2FF]' : 'bg-white'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="w-6 shrink-0 text-center font-display text-sm font-extrabold text-[#506A8E] tabular-nums">
                {idx + 1}
              </span>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1D6FE2] to-[#38BDF8] font-display text-xs font-extrabold text-white">
                {entry.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0B2342]">
                  {entry.name}
                  {entry.isCurrentUser && (
                    <span className="ml-1.5 text-xs font-bold text-[#1D6FE2]">(Вы)</span>
                  )}
                </p>
                <p className="truncate text-xs font-medium text-[#506A8E]">
                  {entry.handle} · {entry.wins} игр
                </p>
              </div>
            </div>

            <div className="inline-flex shrink-0 items-center gap-1 text-sm font-extrabold text-[#0B2342] tabular-nums">
              {idx === 0 ? (
                <Trophy className="h-4 w-4 text-[#F59E0B]" />
              ) : (
                <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
              )}
              <span>{formatStars(entry.stars)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
