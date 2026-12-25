import React from 'react';
import { Crown, RefreshCw, Trophy } from 'lucide-react';
import { formatRub, formatTon, rubToTon } from '../../game/rules';
import type { LeaderboardEntry, MarketRates } from '../../types/game';

interface LeadersTabProps {
  rows: LeaderboardEntry[];
  loading: boolean;
  rates: MarketRates;
  onRefresh: () => void;
}

export const LeadersTab: React.FC<LeadersTabProps> = ({ rows, loading, rates, onRefresh }) => {
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#091E3A]">
            Лидеры
          </h1>
          <p className="text-xs font-medium text-[#526C8F]">
            Реальный рейтинг игроков @EasyGameesBot
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Обновить таблицу лидеров"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE8FA] bg-white text-[#1D6FE2] shadow-xs transition hover:bg-[#F0F6FF] active:scale-95"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="frost-card flex flex-col items-center gap-2.5 rounded-[24px] px-6 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF2FF] text-[#1D6FE2]">
            <Trophy className="h-6 w-6" />
          </div>
          <h3 className="font-display text-base font-extrabold text-[#091E3A]">
            Рейтинг пока пуст
          </h3>
          <p className="max-w-xs text-xs font-medium leading-relaxed text-[#526C8F]">
            Запустите мини-приложение в @EasyGameesBot и сыграйте первый раунд, чтобы попасть в таблицу лидеров.
          </p>
        </div>
      ) : (
        <div className="frost-card overflow-hidden rounded-[24px] divide-y divide-[#E7EFFB]">
          {rows.map((row, idx) => {
            const rank = idx + 1;
            const isTop = rank <= 3;

            return (
              <div
                key={row.uid}
                className={`flex items-center gap-3 px-4 py-3.5 transition ${
                  row.isCurrentUser ? 'bg-[#F0F6FF]' : 'bg-white'
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold tabular-nums ${
                    rank === 1
                      ? 'bg-amber-300/90 text-[#091E3A]'
                      : rank === 2
                        ? 'bg-slate-200 text-[#091E3A]'
                        : rank === 3
                          ? 'bg-orange-200 text-[#7C2D12]'
                          : 'bg-[#F2F6FC] text-[#526C8F]'
                  }`}
                >
                  {rank === 1 ? <Crown className="h-4 w-4" /> : rank}
                </div>

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1D6FE2] to-[#38BDF8] font-display text-sm font-extrabold text-white shadow-xs">
                  {row.avatarInitial}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-[#091E3A]">
                    {row.displayName}
                    {row.isCurrentUser && (
                      <span className="ml-1.5 text-[11px] font-bold text-[#1D6FE2]">(вы)</span>
                    )}
                  </p>
                  <p className="truncate text-[11px] font-medium text-[#526C8F] tabular-nums">
                    {row.handle} · {row.gamesPlayed} игр
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={`font-display text-sm font-extrabold tabular-nums ${
                      isTop ? 'text-[#1558BD]' : 'text-[#091E3A]'
                    }`}
                  >
                    {formatRub(row.totalWon)}
                  </p>
                  <p className="text-[10px] font-semibold text-[#526C8F] tabular-nums">
                    {formatTon(rubToTon(row.totalWon, rates.tonRubRate))}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
