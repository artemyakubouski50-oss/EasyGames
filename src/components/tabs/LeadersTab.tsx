import React, { useCallback, useEffect, useState } from 'react';
import { Crown, RefreshCw, Star, Trophy, Users } from 'lucide-react';
import { formatRub, formatStars, starsToRub } from '../../game/rules';
import { fetchLeaderboard } from '../../lib/api';
import type { LeaderboardEntry, MarketRates } from '../../types/game';

interface LeadersTabProps {
  rates: MarketRates;
}

export const LeadersTab: React.FC<LeadersTabProps> = ({ rates }) => {
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLeaders = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const resp = await fetchLeaderboard();
    if (!resp.ok || !resp.data) {
      setErrorMsg(resp.error || 'Не удалось загрузить таблицу лидеров.');
      setLoading(false);
      return;
    }
    setRows(resp.data.rows || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadLeaders();
    const interval = window.setInterval(() => {
      void loadLeaders();
    }, 30000);
    return () => window.clearInterval(interval);
  }, [loadLeaders]);

  const top3 = rows.slice(0, 3);
  const myRank = rows.findIndex((r) => r.isCurrentUser) + 1;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0B2342]">
            Таблица лидеров
          </h2>
          <p className="mt-1 text-xs font-medium text-[#506A8E] sm:text-sm">
            Топ игроков Telegram-бота @EasyGameesBot
          </p>
        </div>
        <div className="flex items-center gap-3">
          {myRank > 0 && (
            <div className="text-right">
              <p className="text-[11px] font-semibold text-[#506A8E]">Ваша позиция</p>
              <p className="font-display text-xl font-extrabold text-[#1D6FE2] tabular-nums">
                #{myRank}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void loadLeaders()}
            aria-label="Обновить рейтинг"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4E3FA] bg-white text-[#1D6FE2] hover:bg-[#EEF4FC]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading && rows.length === 0 ? (
        <div className="frost-card rounded-[24px] p-8 text-center text-xs font-semibold text-[#506A8E]">
          Загружаем рейтинг...
        </div>
      ) : errorMsg ? (
        <div className="frost-card rounded-[24px] p-8 text-center text-xs font-semibold text-[#B91C1C]">
          {errorMsg}
        </div>
      ) : rows.length === 0 ? (
        <div className="frost-card flex flex-col items-center gap-2.5 rounded-[24px] p-10 text-center">
          <Users className="h-9 w-9 text-[#1D6FE2]/60" />
          <p className="font-display text-base font-extrabold text-[#0B2342]">
            Рейтинг пока пуст
          </p>
          <p className="max-w-xs text-xs font-medium text-[#506A8E]">
            Откройте игру через бота @EasyGameesBot и сделайте первую ставку, чтобы попасть в топ!
          </p>
        </div>
      ) : (
        <>
          {top3.length > 0 && (
            <div className="grid grid-cols-3 items-end gap-2.5 sm:gap-4">
              {[top3[1], top3[0], top3[2]].map((entry, idx) => {
                if (!entry) return <div key={idx} />;
                const rank = idx === 1 ? 1 : idx === 0 ? 2 : 3;
                const heightClass =
                  rank === 1 ? 'min-h-[168px]' : rank === 2 ? 'min-h-[144px]' : 'min-h-[132px]';
                return (
                  <div
                    key={entry.uid}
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
                    <div className="w-full min-w-0">
                      <p className="truncate font-display text-xs font-extrabold text-[#0B2342] sm:text-sm">
                        {entry.displayName}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1558BD] tabular-nums">
                        <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                        {formatStars(entry.totalWon)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="frost-card divide-y divide-[#E4EEFC] overflow-hidden rounded-[24px]">
            {rows.map((entry, idx) => (
              <div
                key={entry.uid}
                className={`flex items-center justify-between gap-3 px-4 py-3.5 ${
                  entry.isCurrentUser ? 'bg-[#E8F2FF]' : 'bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 shrink-0 text-center font-display text-sm font-extrabold text-[#506A8E] tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1D6FE2] to-[#38BDF8] font-display text-xs font-extrabold text-white">
                    {entry.avatarInitial}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#0B2342]">
                      {entry.displayName}
                      {entry.isCurrentUser && (
                        <span className="ml-1.5 text-xs font-bold text-[#1D6FE2]">(Вы)</span>
                      )}
                    </p>
                    <p className="truncate text-xs font-medium text-[#506A8E]">
                      {entry.handle} · {entry.gamesPlayed} игр
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right tabular-nums">
                  <div className="inline-flex items-center gap-1 text-sm font-extrabold text-[#0B2342]">
                    {idx === 0 ? (
                      <Trophy className="h-4 w-4 text-[#F59E0B]" />
                    ) : (
                      <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
                    )}
                    <span>{formatStars(entry.totalWon)}</span>
                  </div>
                  <p className="text-[10px] font-semibold text-[#506A8E]">
                    {formatRub(starsToRub(entry.totalWon, rates.starsRubRate))}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
