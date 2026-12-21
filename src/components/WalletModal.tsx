import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  MIN_DEPOSIT_RUB,
  TREASURY_TON_ADDRESS,
  formatRub,
  formatTon,
  isValidTonAddress,
  rubToTon,
} from '../game/rules';
import {
  checkTonDepositStatus,
  createTonDepositIntent,
  saveTonWalletApi,
} from '../lib/api';
import type { MarketRates, PaymentItem, PlayerState } from '../types/game';
import { openExternalLink } from '../utils/storage';

interface WalletModalProps {
  initialTab: 'deposit' | 'withdraw';
  balanceRub: number;
  tonWallet: string;
  rates: MarketRates;
  payments: PaymentItem[];
  treasuryAddress: string;
  authenticated: boolean;
  onRefreshMe: () => Promise<void>;
  onProfileSync: (profile: PlayerState) => void;
  onClose: () => void;
}

const RUB_PRESETS = [100, 300, 500, 1000, 2500];

export const WalletModal: React.FC<WalletModalProps> = ({
  initialTab,
  balanceRub,
  tonWallet,
  rates,
  payments,
  treasuryAddress,
  authenticated,
  onRefreshMe,
  onProfileSync,
  onClose,
}) => {
  const [tab, setTab] = useState<'deposit' | 'withdraw'>(initialTab);
  const [amountRub, setAmountRub] = useState(300);
  const [walletDraft, setWalletDraft] = useState(tonWallet);
  const [walletBusy, setWalletBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [tonIntent, setTonIntent] = useState<{
    payload: string;
    address: string;
    tonAmount: number;
    rubAmount: number;
    comment: string;
    tonkeeperUrl: string;
    walletUrl: string;
  } | null>(null);

  useEffect(() => {
    setWalletDraft(tonWallet);
  }, [tonWallet]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const effectiveAddress = treasuryAddress || TREASURY_TON_ADDRESS;
  const tonEquivalent = rubToTon(balanceRub, rates.tonRubRate);
  const depositTonPreview = rubToTon(Math.max(MIN_DEPOSIT_RUB, amountRub || 0), rates.tonRubRate);

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleSaveWallet = async () => {
    setError(null);
    setInfo(null);
    const trimmed = walletDraft.trim();
    if (trimmed && !isValidTonAddress(trimmed)) {
      setError('Неверный формат адреса TON. Пример: UQ... или EQ... (48 символов).');
      return;
    }
    if (!authenticated) {
      setError('Откройте приложение через Telegram-бота @EasyGameesBot для привязки кошелька.');
      return;
    }
    setWalletBusy(true);
    try {
      const res = await saveTonWalletApi(trimmed);
      onProfileSync(res.profile);
      setInfo(trimmed ? 'Ваш TON-кошелёк успешно привязан к аккаунту!' : 'Кошелёк отвязан.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить кошелёк.');
    } finally {
      setWalletBusy(false);
    }
  };

  const handleCreateTonIntent = async () => {
    setError(null);
    setInfo(null);
    if (amountRub < MIN_DEPOSIT_RUB) {
      setError(`Минимальное пополнение — ${MIN_DEPOSIT_RUB} ₽.`);
      return;
    }
    const trimmedWallet = walletDraft.trim();
    if (trimmedWallet && !isValidTonAddress(trimmedWallet)) {
      setError('Проверьте адрес вашего TON-кошелька (UQ... или EQ...).');
      return;
    }
    setBusy(true);
    try {
      const res = await createTonDepositIntent(amountRub, trimmedWallet || undefined);
      setTonIntent(res);
      setInfo(
        'Реквизиты созданы. Нажмите «Оплатить в Tonkeeper», переведите точную сумму с комментарием, затем нажмите «Проверить перевод TON».'
      );
      if (authenticated) {
        onRefreshMe().catch(() => {});
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось создать счёт TON. Проверьте подключение сервера.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCheckTonPayment = async (payloadToCheck?: string) => {
    const targetPayload = payloadToCheck || tonIntent?.payload;
    if (!targetPayload) return;
    setError(null);
    setInfo(null);
    setChecking(true);
    try {
      const res = await checkTonDepositStatus(targetPayload);
      if (res.paid) {
        if (res.profile) {
          onProfileSync(res.profile);
        } else {
          await onRefreshMe();
        }
        setInfo(
          res.newlyCredited
            ? `Оплата подтверждена в сети TON! Начислено +${formatRub(res.rubAmount || amountRub)}.`
            : 'Этот перевод уже подтверждён и зачислен на баланс.'
        );
      } else {
        setInfo(res.message || 'Перевод пока не виден в блокчейне TON. Подождите 15–30 секунд.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка проверки транзакции TON.');
    } finally {
      setChecking(false);
    }
  };

  const pendingPayments = payments.filter((p) => p.status === 'pending').slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2342]/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Кошелёк TON"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-[#CFE2FC] bg-[#F5F9FF] shadow-2xl animate-pop-in sm:rounded-[28px]">
        <header className="flex items-center justify-between border-b border-[#D8E7FC] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF3FF] text-[#1D6FE2]">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0B2342]">
                Баланс и пополнение TON
              </h2>
              <p className="text-[11px] font-semibold text-[#506A8E] tabular-nums">
                {formatRub(balanceRub)} · {formatTon(tonEquivalent)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть кошелёк"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* Deposit / Withdraw toggle */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#E6F0FD] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('deposit');
                setError(null);
              }}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
                tab === 'deposit' ? 'bg-white text-[#1D6FE2] shadow-xs' : 'text-[#3C5C84]'
              }`}
            >
              <ArrowDownLeft className="h-4 w-4" />
              Пополнить (TON)
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('withdraw');
                setError(null);
              }}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
                tab === 'withdraw' ? 'bg-white text-[#0B2342] shadow-xs' : 'text-[#3C5C84]'
              }`}
            >
              <ArrowUpRight className="h-4 w-4" />
              Вывод
            </button>
          </div>

          {tab === 'withdraw' ? (
            <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF4FC] text-[#506A8E]">
                <ArrowUpRight className="h-6 w-6" />
              </div>
              <h3 className="font-display text-base font-extrabold text-[#0B2342]">
                Вывод временно недоступен
              </h3>
              <p className="max-w-xs text-xs font-medium leading-relaxed text-[#506A8E]">
                Модуль выплат на привязанный TON-кошелёк находится на финальной настройке.
                Вы можете заранее привязать свой адрес во вкладке «Пополнить».
              </p>
              <button
                type="button"
                disabled
                className="mt-1 min-h-[44px] w-full rounded-xl bg-[#CBD5E1] px-4 py-2.5 text-sm font-extrabold text-white"
              >
                Вывод пока недоступен
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-3.5">
              {/* Personal linked TON wallet */}
              <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#0B2342]">
                    Ваш TON-кошелёк (Tonkeeper)
                  </span>
                  {tonWallet && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <ShieldCheck className="h-3 w-3" />
                      Привязан
                    </span>
                  )}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={walletDraft}
                    onChange={(e) => setWalletDraft(e.target.value)}
                    placeholder="UQ... или EQ..."
                    className="min-w-0 flex-1 rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2 font-mono text-[11px] font-bold text-[#0B2342] outline-none focus:border-[#1D6FE2]"
                  />
                  <button
                    type="button"
                    disabled={walletBusy}
                    onClick={handleSaveWallet}
                    className="shrink-0 rounded-xl bg-[#0B2342] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#15345C] disabled:opacity-50"
                  >
                    {walletBusy ? '...' : 'Сохранить'}
                  </button>
                </div>
                <p className="mt-1.5 text-[10px] font-medium text-[#506A8E]">
                  Привязанный адрес помогает автоматически определять ваши переводы и используется для будущих выплат.
                </p>
              </div>

              {/* Amount selection */}
              <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0B2342]">Сумма пополнения (₽)</span>
                  <span className="text-[11px] font-bold text-[#1558BD] tabular-nums">
                    1 TON ≈ {Math.round(rates.tonRubRate)} ₽
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min={MIN_DEPOSIT_RUB}
                    inputMode="numeric"
                    value={amountRub || ''}
                    onChange={(e) => setAmountRub(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    onBlur={() => {
                      if (amountRub < MIN_DEPOSIT_RUB) setAmountRub(MIN_DEPOSIT_RUB);
                    }}
                    className="w-full rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2.5 text-base font-extrabold text-[#0B2342] tabular-nums outline-none focus:border-[#1D6FE2]"
                  />
                  <span className="shrink-0 rounded-xl bg-[#EFF6FF] px-3 py-2.5 text-xs font-extrabold text-[#1558BD] tabular-nums">
                    ≈ {formatTon(depositTonPreview)}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {RUB_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountRub(preset)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums transition ${
                        amountRub === preset
                          ? 'bg-[#1D6FE2] text-white'
                          : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                      }`}
                    >
                      {preset} ₽
                    </button>
                  ))}
                </div>
              </div>

              {!authenticated && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
                  Для автоматического зачисления откройте EasyGames внутри Telegram-бота @EasyGameesBot — аккаунт привяжется по вашему Telegram ID автоматически.
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}
              {info && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-semibold text-[#0B4A99]">
                  {info}
                </div>
              )}

              {/* Generated TON transfer card */}
              {tonIntent ? (
                <div className="flex flex-col gap-2.5 rounded-2xl border border-[#BFDBFE] bg-white p-4">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#506A8E]">К переводу</span>
                    <span className="text-sm font-extrabold text-[#1558BD] tabular-nums">
                      {tonIntent.tonAmount} TON ({formatRub(tonIntent.rubAmount)})
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#F4F8FF] p-2.5">
                    <p className="text-[10px] font-bold uppercase text-[#506A8E]">
                      Адрес получателя (Tonkeeper)
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[11px] font-bold text-[#0B2342]">
                        {tonIntent.address}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('addr', tonIntent.address)}
                        className="shrink-0 text-[#1D6FE2]"
                        aria-label="Скопировать адрес"
                      >
                        {copiedKey === 'addr' ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F4F8FF] p-2.5">
                    <p className="text-[10px] font-bold uppercase text-[#506A8E]">
                      Обязательный комментарий (MEMO)
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#1558BD]">
                        {tonIntent.comment}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('memo', tonIntent.comment)}
                        className="shrink-0 text-[#1D6FE2]"
                        aria-label="Скопировать комментарий"
                      >
                        {copiedKey === 'memo' ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => openExternalLink(tonIntent.tonkeeperUrl)}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0098EA] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#0082C8]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Tonkeeper
                    </button>
                    <button
                      type="button"
                      onClick={() => openExternalLink(tonIntent.walletUrl)}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C6DDFB] bg-[#EEF5FF] px-3 py-2 text-xs font-extrabold text-[#0B2342] hover:bg-[#DCEAFF]"
                    >
                      TON Кошелёк
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={checking || !authenticated}
                    onClick={() => handleCheckTonPayment(tonIntent.payload)}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-2.5 text-xs font-extrabold text-white shadow-md transition hover:bg-[#047857] disabled:bg-[#9FB5CE]"
                  >
                    <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
                    {checking ? 'Проверяем блокчейн TON...' : 'Проверить перевод TON'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTonIntent(null)}
                    className="text-xs font-bold text-[#506A8E] hover:text-[#0B2342]"
                  >
                    Изменить сумму
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-[#D4E3FA] bg-white px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase text-[#506A8E]">
                      Официальный кошелёк приёма TON
                    </p>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[11px] font-bold text-[#0B2342]">
                        {effectiveAddress}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('treasury', effectiveAddress)}
                        className="shrink-0 text-[#1D6FE2]"
                        aria-label="Скопировать кошелёк приёма"
                      >
                        {copiedKey === 'treasury' ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy || amountRub < MIN_DEPOSIT_RUB}
                    onClick={handleCreateTonIntent}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0098EA] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#0082C8] active:scale-[0.98] disabled:bg-[#9FB5CE]"
                  >
                    <Wallet className="h-4 w-4" />
                    {busy
                      ? 'Создаём счёт...'
                      : `Пополнить ${formatRub(Math.max(MIN_DEPOSIT_RUB, amountRub || 0))} · ≈ ${formatTon(depositTonPreview)}`}
                  </button>
                </>
              )}

              {/* Pending TON deposits quick re-check */}
              {pendingPayments.length > 0 && (
                <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3.5">
                  <p className="text-[11px] font-extrabold text-[#0B2342]">
                    Ожидают подтверждения ({pendingPayments.length})
                  </p>
                  <div className="mt-2 flex flex-col gap-2">
                    {pendingPayments.map((p) => (
                      <div
                        key={p.payload}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F8FF] px-3 py-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#0B2342] tabular-nums">
                            {formatRub(p.rubAmount)} · {p.tonAmount} TON
                          </p>
                          <p className="truncate font-mono text-[10px] text-[#506A8E]">{p.comment}</p>
                        </div>
                        <button
                          type="button"
                          disabled={checking}
                          onClick={() => handleCheckTonPayment(p.payload)}
                          className="shrink-0 rounded-lg bg-[#059669] px-2.5 py-1.5 text-[10px] font-extrabold text-white hover:bg-[#047857] disabled:opacity-50"
                        >
                          Проверить
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
