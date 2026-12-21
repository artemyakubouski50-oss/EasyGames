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
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0B2342]">Лидеры</h1>
          <p className="text-xs font-medium text-[#506A8E]">
            Реальные игроки Telegram-бота @EasyGameesBot
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Обновить таблицу лидеров"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#CFE2FC] bg-white text-[#1D6FE2] shadow-xs hover:bg-[#EEF5FF]"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-[#CFE2FC] bg-white p-8 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF5FF] text-[#1D6FE2]">
            <Trophy className="h-6 w-6" />
          </div>
          <h3 className="font-display text-base font-extrabold text-[#0B2342]">
            Таблица пока пуста
          </h3>
          <p className="max-w-xs text-xs font-medium text-[#506A8E]">
            Откройте мини-приложение в @EasyGameesBot и сыграйте первый раунд, чтобы занять первое место!
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row, idx) => {
            const rank = idx + 1;
            const isTop = rank <= 3;

            return (
              <div
                key={row.uid}
                className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition ${
                  row.isCurrentUser
                    ? 'border-[#3B82F6] bg-[#EFF6FF] shadow-sm'
                    : 'border-[#D4E3FA] bg-white'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold tabular-nums ${
                    rank === 1
                      ? 'bg-amber-300 text-[#0B2342]'
                      : rank === 2
                        ? 'bg-slate-200 text-[#0B2342]'
                        : rank === 3
                          ? 'bg-orange-200 text-[#7C2D12]'
                          : 'bg-[#EEF4FC] text-[#506A8E]'
                  }`}
                >
                  {rank === 1 ? <Crown className="h-4 w-4" /> : rank}
                </div>

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1D6FE2] to-[#38BDF8] text-sm font-extrabold text-white">
                  {row.avatarInitial}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold text-[#0B2342]">
                      {row.displayName}
                    </span>
                    {row.isCurrentUser && (
                      <span className="rounded bg-[#1D6FE2] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                        ВЫ
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] font-medium text-[#506A8E]">
                    {row.handle} · Игр: {row.gamesPlayed}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={`font-display text-sm font-extrabold tabular-nums ${
                      isTop ? 'text-[#1558BD]' : 'text-[#0B2342]'
                    }`}
                  >
                    {formatRub(row.totalWon)}
                  </p>
                  <p className="text-[10px] font-bold text-[#506A8E] tabular-nums">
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
