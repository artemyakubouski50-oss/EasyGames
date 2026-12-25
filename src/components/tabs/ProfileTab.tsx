import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Gift,
  History,
  Send,
  Shield,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { OFFICIAL_BOT_HANDLE, OFFICIAL_CHANNEL_HANDLE, OFFICIAL_CHANNEL_URL } from '../../data/catalog';
import {
  formatRub,
  formatTon,
  getSundayCashbackCountdown,
  isValidTonAddress,
  rubToTon,
} from '../../game/rules';
import {
  checkServerSubscription,
  claimServerCashback,
  claimServerRakeback,
  saveTonWalletApi,
} from '../../lib/api';
import type { MarketRates, PaymentItem, PlayerState } from '../../types/game';
import { openExternalLink } from '../../utils/storage';
import { GiftEmojiBadge, rarityStyles } from '../GameArtwork';

interface ProfileTabProps {
  state: PlayerState;
  rates: MarketRates;
  payments: PaymentItem[];
  authenticated: boolean;
  onToggleSound: () => void;
  onSellGift: (uid: string) => void;
  onProfileSync: (profile: PlayerState) => void;
  onOpenWallet: () => void;
  onOpenAdmin: () => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  state,
  rates,
  payments,
  authenticated,
  onToggleSound,
  onSellGift,
  onProfileSync,
  onOpenWallet,
  onOpenAdmin,
}) => {
  const [walletDraft, setWalletDraft] = useState(state.tonWallet || '');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setWalletDraft(state.tonWallet || '');
  }, [state.tonWallet]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const sundayInfo = getSundayCashbackCountdown(nowMs);
  const isAdmin = Boolean(state.isAdmin || state.user.id === 8424948291);
  const rakebackReady = Math.floor(state.rakebackAccrued);
  const cashbackReady = Math.floor(state.cashbackAccrued);
  const canClaimCashback =
    authenticated &&
    sundayInfo.isSunday &&
    !state.cashbackSunday?.claimedThisSunday &&
    cashbackReady >= 1;

  const handleSaveWallet = async () => {
    setNotice(null);
    const trimmed = walletDraft.trim();
    if (trimmed && !isValidTonAddress(trimmed)) {
      setNotice({ kind: 'err', text: 'Некорректный адрес TON. Пример: UQ... или EQ... (48 символов).' });
      return;
    }
    if (!authenticated) {
      setNotice({ kind: 'err', text: `Откройте EasyGames через ${OFFICIAL_BOT_HANDLE} для сохранения кошелька.` });
      return;
    }
    setBusyAction('wallet');
    try {
      const res = await saveTonWalletApi(trimmed);
      onProfileSync(res.profile);
      setNotice({ kind: 'ok', text: trimmed ? 'TON-кошелёк успешно привязан!' : 'Кошелёк отвязан.' });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Ошибка сохранения кошелька.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCheckChannel = async () => {
    setNotice(null);
    if (!authenticated) {
      setNotice({ kind: 'err', text: `Откройте приложение в ${OFFICIAL_BOT_HANDLE} для проверки подписки.` });
      return;
    }
    setBusyAction('channel');
    try {
      const res = await checkServerSubscription();
      onProfileSync(res.profile);
      if (res.subscribed) {
        setNotice({
          kind: 'ok',
          text:
            res.rewardRub > 0
              ? `Подписка подтверждена! Начислено +${formatRub(res.rewardRub)}.`
              : 'Подписка на канал подтверждена.',
        });
      } else {
        setNotice({ kind: 'err', text: `Подпишитесь на ${OFFICIAL_CHANNEL_HANDLE} и нажмите «Проверить».` });
      }
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Ошибка проверки подписки.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaimRakeback = async () => {
    setNotice(null);
    setBusyAction('rakeback');
    try {
      const res = await claimServerRakeback();
      onProfileSync(res.profile);
      setNotice({ kind: 'ok', text: `Рейкбек получен: +${formatRub(res.claimed)}` });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Не удалось забрать рейкбек.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaimCashback = async () => {
    setNotice(null);
    setBusyAction('cashback');
    try {
      const res = await claimServerCashback();
      onProfileSync(res.profile);
      setNotice({ kind: 'ok', text: `Воскресный кешбэк получен: +${formatRub(res.claimed)}` });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Не удалось забрать кешбэк.' });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-8">
      {/* User header card (auto-linked Telegram ID, zero guest mode) */}
      <div className="frost-card-elevated rounded-[24px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1D6FE2] to-[#38BDF8] font-display text-lg font-extrabold text-white shadow-md">
              {(state.user.firstName || 'E').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-lg font-extrabold text-[#091E3A]">
                  {state.user.firstName}
                </h1>
                {isAdmin && (
                  <span className="shrink-0 rounded-md bg-[#091E3A] px-1.5 py-0.5 text-[10px] font-extrabold text-sky-300">
                    ADMIN
                  </span>
                )}
              </div>
              <p className="truncate text-xs font-medium text-[#526C8F] tabular-nums">
                {state.user.id
                  ? `ID ${state.user.id}${state.user.username ? ` · ${state.user.username}` : ''}`
                  : `Запустите в ${OFFICIAL_BOT_HANDLE} для авто-входа`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={state.soundEnabled ? 'Выключить звук' : 'Включить звук'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE8FA] bg-[#F4F8FF] text-[#1D6FE2] transition hover:bg-[#EAF2FF] active:scale-95"
            >
              {state.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#64748B]" />}
            </button>
            <button
              type="button"
              onClick={onOpenWallet}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0098EA] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#0082C8] active:scale-[0.98]"
            >
              <Wallet className="h-4 w-4" />
              Пополнить
            </button>
          </div>
        </div>

        {/* Clean 4-column metric strip */}
        <div className="mt-4 grid grid-cols-2 divide-y divide-[#E7EFFB] rounded-2xl bg-[#F4F8FF] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#526C8F]">Баланс</p>
            <p className="mt-0.5 font-display text-base font-extrabold text-[#091E3A] tabular-nums">
              {formatRub(state.balanceRub)}
            </p>
            <p className="text-[10px] font-bold text-[#1558BD] tabular-nums">
              {formatTon(rubToTon(state.balanceRub, rates.tonRubRate))}
            </p>
          </div>
          <div className="p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#526C8F]">Пополнено</p>
            <p className="mt-0.5 font-display text-base font-extrabold text-[#091E3A] tabular-nums">
              {formatTon(state.totalDepositedTon)}
            </p>
            <p className="text-[10px] font-semibold text-[#526C8F] tabular-nums">
              {formatRub(state.totalDeposited)}
            </p>
          </div>
          <div className="p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#526C8F]">Выиграно</p>
            <p className="mt-0.5 font-display text-base font-extrabold text-emerald-700 tabular-nums">
              {formatRub(state.totalWon)}
            </p>
          </div>
          <div className="p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#526C8F]">Активность</p>
            <p className="mt-0.5 font-display text-base font-extrabold text-[#091E3A] tabular-nums">
              {state.gamesPlayed} игр
            </p>
            <p className="text-[10px] font-semibold text-[#526C8F] tabular-nums">
              {state.casesOpened} кейсов
            </p>
          </div>
        </div>

        {/* Admin panel button for Telegram ID 8424948291 */}
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#091E3A] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#13315C] active:scale-[0.99]"
          >
            <Shield className="h-4 w-4 text-sky-300" />
            Открыть админ-панель (ID 8424948291)
          </button>
        )}
      </div>

      {notice && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
            notice.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Linked personal TON wallet */}
      <div className="frost-card rounded-[22px] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#0098EA]" />
            <h2 className="font-display text-sm font-extrabold text-[#0B2342]">
              Привязанный TON-кошелёк
            </h2>
          </div>
          {state.tonWallet && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
              <ShieldCheck className="h-3 w-3" />
              Привязан
            </span>
          )}
        </div>
        <div className="mt-2.5 flex gap-2">
          <input
            type="text"
            value={walletDraft}
            onChange={(e) => setWalletDraft(e.target.value)}
            placeholder="Вставьте адрес Tonkeeper (UQ... или EQ...)"
            className="min-w-0 flex-1 rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2 font-mono text-[11px] font-bold text-[#0B2342] outline-none focus:border-[#1D6FE2]"
          />
          <button
            type="button"
            disabled={busyAction === 'wallet'}
            onClick={handleSaveWallet}
            className="shrink-0 rounded-xl bg-[#0B2342] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#15345C] disabled:opacity-50"
          >
            {busyAction === 'wallet' ? '...' : 'Сохранить'}
          </button>
        </div>
      </div>

      {/* Rakeback & Weekly Sunday Cashback */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="frost-card flex flex-col justify-between gap-3 rounded-[22px] p-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#1D6FE2]">
              Доступно всегда
            </span>
            <h3 className="mt-0.5 font-display text-base font-extrabold text-[#091E3A]">
              Рейкбек 1%
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#526C8F]">
              Начисляется с каждой ставки. Забирай от 1 ₽.
            </p>
            <p className="mt-2 font-display text-xl font-extrabold text-[#1558BD] tabular-nums">
              {formatRub(state.rakebackAccrued)}
            </p>
          </div>
          <button
            type="button"
            disabled={!authenticated || rakebackReady < 1 || busyAction === 'rakeback'}
            onClick={handleClaimRakeback}
            className="min-h-[42px] w-full rounded-xl bg-[#1D6FE2] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#1558BD] disabled:bg-[#9FB5CE]"
          >
            {busyAction === 'rakeback' ? 'Начисляем...' : `Забрать ${formatRub(rakebackReady)}`}
          </button>
        </div>

        <div className="frost-card flex flex-col justify-between gap-3 rounded-[22px] p-4">
          <div>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-[#0B4A99]">
              <CalendarClock className="h-3.5 w-3.5" />
              {sundayInfo.label}
            </span>
            <h3 className="mt-0.5 font-display text-base font-extrabold text-[#0B2342]">
              Воскресный кешбэк 5%
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[#506A8E]">
              Возврат от чистого проигрыша. Выдача строго по воскресеньям (МСК).
            </p>
            <p className="mt-2 font-display text-xl font-extrabold text-[#0B2342] tabular-nums">
              {formatRub(state.cashbackAccrued)}
            </p>
          </div>
          <button
            type="button"
            disabled={!canClaimCashback || busyAction === 'cashback'}
            onClick={handleClaimCashback}
            className="min-h-[42px] w-full rounded-xl bg-[#059669] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#047857] disabled:bg-[#9FB5CE]"
          >
            {state.cashbackSunday?.claimedThisSunday
              ? 'Получено в это воскресенье'
              : !sundayInfo.isSunday
                ? sundayInfo.label
                : busyAction === 'cashback'
                  ? 'Начисляем...'
                  : `Забрать ${formatRub(cashbackReady)}`}
          </button>
        </div>
      </div>

      {/* Single task: Subscribe to @NewsEasyGames */}
      <div className="frost-card flex flex-wrap items-center justify-between gap-3 rounded-[22px] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#1D6FE2]">
            <Send className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#0B2342]">
              Подписка на {OFFICIAL_CHANNEL_HANDLE}
            </h3>
            <p className="text-xs font-medium text-[#506A8E]">
              {state.channelRewardClaimed ? 'Награда +10 ₽ уже получена' : 'Бонус +10 ₽ после проверки ботом'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openExternalLink(OFFICIAL_CHANNEL_URL)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#C6DDFB] bg-[#F1F6FE] px-3 py-2 text-xs font-bold text-[#0B2342]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Канал
          </button>
          <button
            type="button"
            disabled={busyAction === 'channel' || state.channelRewardClaimed}
            onClick={handleCheckChannel}
            className="inline-flex items-center gap-1 rounded-xl bg-[#1D6FE2] px-3 py-2 text-xs font-extrabold text-white disabled:bg-emerald-600"
          >
            {state.channelRewardClaimed ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Готово
              </>
            ) : busyAction === 'channel' ? (
              'Проверка...'
            ) : (
              'Проверить'
            )}
          </button>
        </div>
      </div>

      {/* Inventory with real 3D NFT & TG gift renders */}
      <div className="frost-card rounded-[22px] p-4">
        <div className="mb-3 flex items-center gap-2">
          <Gift className="h-4 w-4 text-[#1D6FE2]" />
          <h2 className="font-display text-sm font-extrabold text-[#0B2342]">
            Инвентарь подарков ({state.inventory.length})
          </h2>
        </div>

        {state.inventory.length === 0 ? (
          <p className="py-4 text-center text-xs font-medium text-[#506A8E]">
            Выиграйте NFT или подарки TG в кейсах, Апгрейдере или Гифтопаде.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {state.inventory.map((item) => {
              const style = rarityStyles(item.rarity);
              return (
                <div
                  key={item.uid}
                  className={`flex flex-col items-center rounded-2xl border p-3 text-center ${style.bgClass}`}
                >
                  <GiftEmojiBadge
                    prizeId={item.prizeId}
                    image={item.image}
                    icon={item.icon}
                    emoji={item.emoji}
                    alt={item.name}
                    size="lg"
                  />
                  <span className="mt-1.5 line-clamp-1 text-xs font-extrabold text-[#0B2342]">
                    {item.name}
                  </span>
                  <span className="text-[11px] font-bold text-[#1558BD] tabular-nums">
                    {formatRub(item.priceRub)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSellGift(item.uid)}
                    className="mt-2 w-full rounded-lg bg-[#0B2342] px-2 py-1.5 text-[10px] font-extrabold text-white hover:bg-[#15345C]"
                  >
                    Продать
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* TON deposit history */}
      {payments.length > 0 && (
        <div className="frost-card rounded-[22px] p-4">
          <h2 className="mb-2.5 font-display text-sm font-extrabold text-[#091E3A]">
            Пополнения TON
          </h2>
          <div className="flex flex-col gap-1.5">
            {payments.slice(0, 8).map((p) => (
              <div
                key={p.payload}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F8FF] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-extrabold text-[#091E3A] tabular-nums">
                    {formatRub(p.rubAmount)} · {p.tonAmount} TON
                  </p>
                  <p className="font-mono text-[10px] text-[#526C8F]">{p.comment}</p>
                </div>
                <span
                  className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                    p.status === 'credited'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {p.status === 'credited' ? 'Зачислено' : 'Ожидает'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Activity history */}
      <div className="frost-card rounded-[22px] p-4">
        <div className="mb-2.5 flex items-center gap-2">
          <History className="h-4 w-4 text-[#1D6FE2]" />
          <h2 className="font-display text-sm font-extrabold text-[#091E3A]">История операций</h2>
        </div>
        {state.history.length === 0 ? (
          <p className="py-3 text-center text-xs font-medium text-[#506A8E]">
            Операций пока нет.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {state.history.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F8FF] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#0B2342]">{entry.gameTitle}</p>
                  <p className="truncate text-[10px] text-[#506A8E]">{entry.detail}</p>
                </div>
                <span
                  className={`shrink-0 font-extrabold tabular-nums ${
                    entry.delta > 0
                      ? 'text-emerald-600'
                      : entry.delta < 0
                        ? 'text-rose-600'
                        : 'text-[#506A8E]'
                  }`}
                >
                  {entry.delta > 0 ? `+${formatRub(entry.delta)}` : formatRub(entry.delta)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
