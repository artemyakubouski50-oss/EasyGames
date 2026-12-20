import React, { useState } from 'react';
import {
  Check,
  Coins,
  ExternalLink,
  History,
  Lock,
  Percent,
  Plus,
  RotateCcw,
  Send,
  Shield,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHANNEL_REWARD_STARS, CHANNEL_URL, CHANNEL_USERNAME } from '../../data/catalog';
import { formatRub, formatStars, starsToRub } from '../../game/rules';
import { safeJsonFetch } from '../../lib/api';
import type { MarketRates, OwnedGift, PaymentItem, PlayerState } from '../../types/game';
import { GiftEmojiBadge, rarityStyles } from '../GameArtwork';

interface ProfileTabProps {
  player: PlayerState;
  rates: MarketRates;
  payments: PaymentItem[];
  isTelegramAuth: boolean;
  onOpenWallet: () => void;
  onOpenAdmin: () => void;
  onChannelVerified: (serverProfile?: PlayerState) => void;
  onClaimRakeback: () => Promise<string | null>;
  onClaimCashback: () => Promise<string | null>;
  onSellGift: (gift: OwnedGift) => void;
  onToggleSound: () => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  player,
  rates,
  payments,
  isTelegramAuth,
  onOpenWallet,
  onOpenAdmin,
  onChannelVerified,
  onClaimRakeback,
  onClaimCashback,
  onSellGift,
  onToggleSound,
}) => {
  const [checkingSub, setCheckingSub] = useState(false);
  const [subMessage, setSubMessage] = useState<string | null>(null);
  const [subError, setSubError] = useState<string | null>(null);
  const [bonusMessage, setBonusMessage] = useState<string | null>(null);
  const [bonusBusy, setBonusBusy] = useState<'rakeback' | 'cashback' | null>(null);

  const rakebackClaimable = Math.floor(player.rakebackAccrued || 0);
  const cashbackClaimable = Math.floor(player.cashbackAccrued || 0);

  const handleCheckSubscription = async () => {
    setCheckingSub(true);
    setSubMessage(null);
    setSubError(null);
    const resp = await safeJsonFetch<{
      subscribed?: boolean;
      alreadyClaimed?: boolean;
      profile?: PlayerState;
      error?: string;
    }>('/api/telegram/check-subscription', { method: 'POST' });
    setCheckingSub(false);

    if (resp.ok && resp.data?.subscribed) {
      onChannelVerified(resp.data.profile);
      setSubMessage(
        resp.data.alreadyClaimed
          ? 'Подписка уже подтверждена ранее.'
          : `Подписка подтверждена! Награда +${CHANNEL_REWARD_STARS} ★ зачислена.`
      );
    } else {
      setSubError(
        resp.data?.error || resp.error || `Подпишитесь на ${CHANNEL_USERNAME} и повторите проверку.`
      );
    }
  };

  const handleRakeback = async () => {
    setBonusBusy('rakeback');
    setBonusMessage(null);
    const msg = await onClaimRakeback();
    setBonusMessage(msg);
    setBonusBusy(null);
  };

  const handleCashback = async () => {
    setBonusBusy('cashback');
    setBonusMessage(null);
    const msg = await onClaimCashback();
    setBonusMessage(msg);
    setBonusBusy(null);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Player summary & Balance (NO Google Sign-In) */}
      <section className="frost-card flex flex-col gap-4 rounded-[26px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2B82F6] to-[#0D46A0] font-display text-2xl font-extrabold text-white shadow-md">
              {player.user.firstName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#0B2342]">
                {player.user.firstName}
              </h2>
              <p className="text-xs font-medium text-[#506A8E]">
                {player.user.username || player.user.walletLabel}
                {player.user.id ? ` · ID ${player.user.id}` : ''}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold text-[#1558BD] tabular-nums">
                <span>{player.gamesPlayed} игр</span>
                <span aria-hidden="true">·</span>
                <span>{player.casesOpened} кейсов</span>
                <span aria-hidden="true">·</span>
                <span>{isTelegramAuth ? 'Синхронизация активна' : 'Гостевой режим'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {player.isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0B2342] px-3.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#153969]"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Админ</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={player.soundEnabled ? 'Выключить звук' : 'Включить звук'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4E3FA] bg-white text-[#1D6FE2] hover:bg-[#EEF4FC]"
            >
              {player.soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#64748B]" />
              )}
            </button>
          </div>
        </div>

        {/* Dual Currency Balance + Top Up / Withdraw */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4E3FA] bg-[#F4F9FF] p-4">
          <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-display text-2xl font-extrabold text-[#92400E]">
              <Star className="h-5 w-5 fill-[#F59E0B] text-[#F59E0B]" />
              {formatStars(player.stars)}
            </span>
            <span className="text-lg font-extrabold text-[#1558BD]">
              {formatRub(starsToRub(player.stars, rates.starsRubRate))}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenWallet}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#1D6FE2] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#1558BD] active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>Пополнить</span>
            </button>
            <button
              type="button"
              disabled
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-bold text-[#94A3B8]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Вывод</span>
            </button>
          </div>
        </div>

        {!isTelegramAuth && (
          <p className="rounded-xl border border-[#CFE2FC] bg-[#EEF5FF] px-3.5 py-2 text-xs font-medium text-[#1E40AF]">
            Откройте EasyGames внутри Telegram-бота <strong>@EasyGameesBot</strong> для автоматической синхронизации баланса, пополнений и участия в рейтинге.
          </p>
        )}
      </section>

      {/* Rakeback & Cashback */}
      <section className="flex flex-col gap-3">
        <h3 className="font-display text-lg font-extrabold text-[#0B2342]">Рейкбек и кешбэк</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="frost-card flex flex-col justify-between gap-3 rounded-[22px] p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
                  <Percent className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#0B2342]">Рейкбек 1%</p>
                  <p className="text-[11px] font-medium text-[#506A8E]">С каждой ставки</p>
                </div>
              </div>
              <span className="font-display text-lg font-extrabold text-[#0284C7] tabular-nums">
                {(player.rakebackAccrued || 0).toFixed(2)} ★
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#506A8E] tabular-nums">
              <span>Оборот: {formatStars(player.totalWagered || 0)} ★</span>
              <button
                type="button"
                disabled={rakebackClaimable < 1 || bonusBusy !== null}
                onClick={() => void handleRakeback()}
                className="min-h-[34px] rounded-xl bg-[#1D6FE2] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#1558BD] disabled:bg-[#CBD5E1]"
              >
                {bonusBusy === 'rakeback'
                  ? '...'
                  : rakebackClaimable >= 1
                    ? `Забрать ${rakebackClaimable} ★`
                    : 'От 1 ★'}
              </button>
            </div>
          </div>

          <div className="frost-card flex flex-col justify-between gap-3 rounded-[22px] p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#059669]">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#0B2342]">Кешбэк 5%</p>
                  <p className="text-[11px] font-medium text-[#506A8E]">От чистого проигрыша</p>
                </div>
              </div>
              <span className="font-display text-lg font-extrabold text-[#059669] tabular-nums">
                {(player.cashbackAccrued || 0).toFixed(2)} ★
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#506A8E] tabular-nums">
              <span>Всего потерь: {formatStars(player.totalLost || 0)} ★</span>
              <button
                type="button"
                disabled={cashbackClaimable < 1 || bonusBusy !== null}
                onClick={() => void handleCashback()}
                className="min-h-[34px] rounded-xl bg-[#059669] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#047857] disabled:bg-[#CBD5E1]"
              >
                {bonusBusy === 'cashback'
                  ? '...'
                  : cashbackClaimable >= 1
                    ? `Забрать ${cashbackClaimable} ★`
                    : 'От 1 ★'}
              </button>
            </div>
          </div>
        </div>
        {bonusMessage && (
          <p className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#166534]">
            {bonusMessage}
          </p>
        )}
      </section>

      {/* Single Real Task: Channel Subscription */}
      <section className="flex flex-col gap-3">
        <h3 className="font-display text-lg font-extrabold text-[#0B2342]">Задание</h3>
        <div className="frost-card flex flex-col gap-3 rounded-[22px] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1D6FE2] text-white">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#0B2342]">
                Подписаться на {CHANNEL_USERNAME}
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#506A8E]">
                Подпишитесь на канал и нажмите «Проверить».
              </p>
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold text-[#92400E] tabular-nums">
                <Star className="h-3.5 w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                +{CHANNEL_REWARD_STARS}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CFE2FC] bg-white px-3.5 text-xs font-bold text-[#1D6FE2] hover:bg-[#EEF5FF]"
            >
              <span>Открыть канал</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {player.channelRewardClaimed ? (
              <span className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#DCFCE7] px-3.5 text-xs font-extrabold text-[#166534]">
                <Check className="h-4 w-4" />
                Подтверждено
              </span>
            ) : (
              <button
                type="button"
                disabled={checkingSub}
                onClick={() => void handleCheckSubscription()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1D6FE2] px-4 text-xs font-extrabold text-white transition hover:bg-[#1558BD] active:scale-95 disabled:bg-[#9FB5CE]"
              >
                {checkingSub ? 'Проверяем...' : 'Проверить'}
              </button>
            )}
          </div>
        </div>

        {subMessage && (
          <p className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#166534]">
            {subMessage}
          </p>
        )}
        {subError && (
          <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#B91C1C]">
            {subError}
          </p>
        )}
      </section>

      {/* Recent Deposits */}
      {payments.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#1D6FE2]" />
            <h3 className="font-display text-lg font-extrabold text-[#0B2342]">
              Мои пополнения ({formatStars(player.totalDeposited || 0)} ★)
            </h3>
          </div>
          <div className="frost-card divide-y divide-[#E4EEFC] overflow-hidden rounded-2xl">
            {payments.slice(0, 6).map((p) => (
              <div key={p.payload} className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                <div>
                  <p className="font-bold text-[#0B2342]">
                    {p.method === 'stars' ? 'Telegram Stars' : 'Крипта (TON)'} · +{formatStars(p.amount)} ★
                  </p>
                  <p className="text-[10px] font-medium text-[#506A8E]">
                    {new Date(p.createdAt).toLocaleString('ru-RU')}
                  </p>
                </div>
                <span
                  className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                    p.status === 'credited'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {p.status === 'credited' ? 'Зачислено' : 'Ожидает'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Inventory */}
      <section className="flex flex-col gap-3">
        <h3 className="font-display text-lg font-extrabold text-[#0B2342]">
          Мои подарки и NFT ({player.inventory.length})
        </h3>
        {player.inventory.length === 0 ? (
          <div className="frost-card rounded-2xl p-6 text-center text-xs font-medium text-[#506A8E]">
            Пока пусто. Выиграйте подарок Telegram или NFT в кейсах, Апгрейдере или Гифтопаде!
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {player.inventory.map((gift) => {
              const style = rarityStyles(gift.rarity);
              return (
                <div
                  key={gift.uid}
                  className={`flex flex-col justify-between gap-2 rounded-2xl border p-3 ${style.bgClass} ${style.glowClass}`}
                >
                  <div className="flex flex-col items-center text-center">
                    <GiftEmojiBadge emoji={gift.emoji} icon={gift.icon} size="lg" />
                    <p className="mt-1.5 line-clamp-1 text-xs font-bold text-[#0B2342]">
                      {gift.name}
                    </p>
                    <p className="text-[10px] font-semibold text-[#506A8E]">
                      {style.label} · {formatRub(starsToRub(gift.starsValue, rates.starsRubRate))}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSellGift(gift)}
                    className="flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl bg-white/95 px-2 text-xs font-extrabold text-[#92400E] shadow-xs transition hover:bg-white active:scale-95 tabular-nums"
                  >
                    <span>Продать · {formatStars(gift.starsValue)}</span>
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
            {player.history.slice(0, 12).map((entry) => (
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
