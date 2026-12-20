import React, { useEffect, useState } from 'react';
import { Check, Gift, History, Send, Star, Volume2, VolumeX } from 'lucide-react';
import { INITIAL_TASKS } from '../../data/catalog';
import { formatStars } from '../../game/rules';
import type { OwnedGift, PlayerState, TaskItem } from '../../types/game';
import { GiftIcon, rarityStyles } from '../GameArtwork';

interface ProfileTabProps {
  player: PlayerState;
  onClaimTask: (task: TaskItem) => void;
  onSellGift: (gift: OwnedGift) => void;
  onToggleSound: () => void;
  onOpenCalendar: () => void;
}

interface BotStatus {
  configured: boolean;
  username?: string;
  firstName?: string;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  player,
  onClaimTask,
  onSellGift,
  onToggleSound,
  onOpenCalendar,
}) => {
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);

  useEffect(() => {
    fetch('/api/bot/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setBotStatus(data);
        }
      })
      .catch(() => {
        setBotStatus(null);
      });
  }, []);

  return (
    <div className="flex flex-col gap-5">
      {/* Player summary card */}
      <section className="frost-card flex flex-col gap-4 rounded-[26px] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2B82F6] to-[#0D46A0] font-display text-2xl font-extrabold text-white shadow-md">
            {player.user.firstName.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0B2342]">
              {player.user.firstName}
            </h2>
            <p className="text-xs font-medium text-[#506A8E]">
              {player.user.username || player.user.walletLabel} · {player.user.walletLabel}
            </p>
            <div className="mt-1.5 flex items-center gap-3 text-xs font-bold text-[#1558BD] tabular-nums">
              <span>{player.gamesPlayed} игр</span>
              <span aria-hidden="true">·</span>
              <span>{player.casesOpened} кейсов</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#FCE5A2] bg-[#FFF8E1] px-3.5 py-2 text-sm font-extrabold text-[#92400E] tabular-nums">
            <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" />
            <span>{formatStars(player.stars)}</span>
          </div>

          <button
            type="button"
            onClick={onOpenCalendar}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1D6FE2] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#1558BD] active:scale-95"
          >
            <Gift className="h-4 w-4" />
            <span>Календарь</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={player.soundEnabled ? 'Выключить звук' : 'Включить звук'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4E3FA] bg-white text-[#1D6FE2] hover:bg-[#EEF4FC]"
          >
            {player.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#64748B]" />}
          </button>
        </div>
      </section>

      {/* Telegram Bot status banner (never displays any secret token) */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[#CFE2FC] bg-gradient-to-r from-[#E9F2FF] to-[#FFFFFF] px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D6FE2] text-white">
            <Send className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-extrabold text-[#0B2342]">Telegram-бот EasyGames</p>
            <p className="text-[11px] font-medium text-[#506A8E]">
              {botStatus?.configured
                ? `Подключён${botStatus.username ? ` · @${botStatus.username}` : ''}`
                : 'Задайте TELEGRAM_BOT_TOKEN в настройках сервера для запуска webhook'}
            </p>
          </div>
        </div>
      </section>

      {/* Tasks */}
      <section className="flex flex-col gap-3">
        <h3 className="font-display text-lg font-extrabold text-[#0B2342]">
          Задания и бонусы
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {INITIAL_TASKS.map((task) => {
            const done = player.completedTaskIds.includes(task.id);
            const requirementMet =
              task.actionType === 'daily' ||
              task.actionType === 'link' ||
              (task.actionType === 'case' && player.casesOpened > 0) ||
              (task.actionType === 'play' && player.gamesPlayed > 0);

            return (
              <div
                key={task.id}
                className="frost-card flex items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B2342]">{task.title}</p>
                  <p className="mt-0.5 text-xs font-medium text-[#506A8E]">{task.description}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold text-[#92400E] tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    +{task.rewardStars}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={done || (!requirementMet && task.actionType !== 'link')}
                  onClick={() => onClaimTask(task)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    done
                      ? 'bg-[#E8F3FF] text-[#1558BD]'
                      : requirementMet
                        ? 'bg-[#1D6FE2] text-white hover:bg-[#1558BD] active:scale-95'
                        : 'bg-[#E9EFF8] text-[#7D94B2]'
                  }`}
                >
                  {done ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Готово</span>
                    </>
                  ) : requirementMet ? (
                    <span>Забрать</span>
                  ) : (
                    <span>В процессе</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Inventory */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-extrabold text-[#0B2342]">
            Мои подарки ({player.inventory.length})
          </h3>
        </div>
        {player.inventory.length === 0 ? (
          <div className="frost-card rounded-2xl p-6 text-center text-xs font-medium text-[#506A8E]">
            Пока пусто. Открой ежедневный кейс или сыграй в Гифтопад!
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {player.inventory.map((gift) => {
              const style = rarityStyles(gift.rarity);
              return (
                <div
                  key={gift.uid}
                  className={`flex flex-col justify-between gap-2 rounded-2xl border p-3 ${style.bgClass}`}
                >
                  <div className="flex flex-col items-center text-center">
                    <GiftIcon icon={gift.icon} className={`h-8 w-8 ${style.colorClass}`} />
                    <p className="mt-1.5 line-clamp-1 text-xs font-bold text-[#0B2342]">
                      {gift.name}
                    </p>
                    <p className="text-[11px] font-semibold text-[#506A8E]">{style.label}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSellGift(gift)}
                    className="flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl bg-white/95 px-2 text-xs font-extrabold text-[#92400E] shadow-xs transition hover:bg-white active:scale-95 tabular-nums"
                  >
                    <span>Обменять · {gift.starsValue}</span>
                    <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* History */}
      {player.history.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#1D6FE2]" />
            <h3 className="font-display text-lg font-extrabold text-[#0B2342]">
              Недавние события
            </h3>
          </div>
          <div className="frost-card divide-y divide-[#E4EEFC] overflow-hidden rounded-2xl">
            {player.history.slice(0, 8).map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#0B2342]">{entry.gameTitle}</p>
                  <p className="truncate font-medium text-[#506A8E]">{entry.detail}</p>
                </div>
                <span
                  className={`shrink-0 font-extrabold tabular-nums ${
                    entry.delta >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {entry.delta >= 0 ? `+${formatStars(entry.delta)}` : formatStars(entry.delta)} ★
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
