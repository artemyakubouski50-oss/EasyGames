import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  Check,
  Copy,
  ExternalLink,
  History,
  Lock,
  RefreshCw,
  Send,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import { MIN_BET_STARS, formatRub, formatStars, starsToRub, starsToTon } from '../game/rules';
import { safeJsonFetch } from '../lib/api';
import type { MarketRates, PaymentItem } from '../types/game';

interface WalletModalProps {
  stars: number;
  rates: MarketRates;
  payments: PaymentItem[];
  onRefreshMe: () => Promise<void> | void;
  onCreditLocalFallback: (amount: number, detail: string) => void;
  isTelegramAuth: boolean;
  onClose: () => void;
}

interface StarsInvoiceResponse {
  configured?: boolean;
  invoiceUrl?: string;
  payload?: string;
  amount?: number;
  sentToChat?: boolean;
  error?: string;
}

interface TonIntent {
  configured: boolean;
  payload?: string;
  address?: string;
  tonAmount: number;
  rubAmount: number;
  stars: number;
  comment: string;
  tonkeeperUrl?: string;
  walletUrl?: string;
  error?: string;
}

const PRESETS = [10, 50, 100, 250, 500, 1000];

export const WalletModal: React.FC<WalletModalProps> = ({
  stars,
  rates,
  payments,
  onRefreshMe,
  onCreditLocalFallback,
  isTelegramAuth,
  onClose,
}) => {
  const [tab, setTab] = useState<'deposit' | 'history' | 'withdraw'>('deposit');
  const [method, setMethod] = useState<'stars' | 'crypto'>('stars');
  const [amount, setAmount] = useState(50);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [starsInvoice, setStarsInvoice] = useState<{ url: string; payload: string; amount: number } | null>(null);
  const [tonIntent, setTonIntent] = useState<TonIntent | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const safeAmount = Math.max(MIN_BET_STARS, Math.round(amount || MIN_BET_STARS));
  const rubPreview = starsToRub(safeAmount, rates.starsRubRate);
  const tonPreview = starsToTon(safeAmount, rates);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copyText = (value: string, key: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const checkInvoiceOnce = async (payload: string, silent = false): Promise<boolean> => {
    if (!silent) setChecking(true);
    const resp = await safeJsonFetch<{
      found?: boolean;
      paid?: boolean;
      newlyCredited?: boolean;
      status?: string;
      amount?: number;
      balance?: number;
    }>(`/api/payments/status/${encodeURIComponent(payload)}`);
    if (!silent) setChecking(false);

    if (resp.ok && resp.data?.paid && resp.data.amount && resp.data.amount > 0) {
      if (isTelegramAuth) {
        await onRefreshMe();
      } else if (resp.data.newlyCredited) {
        onCreditLocalFallback(resp.data.amount, `Telegram Stars (+${resp.data.amount} ★)`);
      }
      setStatusMsg(`Оплата подтверждена! Зачислено +${formatStars(resp.data.amount)} ★.`);
      setErrorMsg(null);
      setStarsInvoice(null);
      return true;
    }

    if (!silent) {
      setStatusMsg('Оплата ещё не подтверждена Telegram. Если вы уже оплатили, подождите 5–10 секунд и нажмите ещё раз.');
    }
    return false;
  };

  const pollInvoicePayment = async (payload: string) => {
    for (let i = 0; i < 15; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const paid = await checkInvoiceOnce(payload, true);
      if (paid) return true;
    }
    return false;
  };

  const handleCreateStarsInvoice = async (sendToChat = false) => {
    if (safeAmount < MIN_BET_STARS) {
      setErrorMsg(`Минимальное пополнение — ${MIN_BET_STARS} ★.`);
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    const resp = await safeJsonFetch<StarsInvoiceResponse>('/api/payments/stars-invoice', {
      method: 'POST',
      body: JSON.stringify({ amount: safeAmount, sendToChat }),
    });
    setBusy(false);

    if (!resp.ok || !resp.data?.invoiceUrl || !resp.data?.payload) {
      setErrorMsg(resp.error || resp.data?.error || 'Не удалось создать счёт Telegram Stars.');
      return;
    }

    const { invoiceUrl, payload, sentToChat } = resp.data;
    setStarsInvoice({ url: invoiceUrl, payload, amount: safeAmount });

    if (sendToChat) {
      setStatusMsg(
        sentToChat
          ? 'Счёт отправлен в чат с ботом! После оплаты нажмите «Проверить оплату».'
          : 'Ссылка на оплату готова. Откройте её в Telegram и после оплаты нажмите «Проверить оплату».'
      );
      return;
    }

    const tg = window.Telegram?.WebApp;
    if (tg?.openInvoice) {
      try {
        tg.openInvoice(invoiceUrl, async (status) => {
          if (status === 'paid') {
            setStatusMsg('Оплата получена, зачисляем звёзды...');
            const credited = await pollInvoicePayment(payload);
            if (!credited) {
              setStatusMsg('Платёж принят Telegram. Нажмите «Проверить оплату» или перезайдите через минуту.');
            }
          } else if (status === 'cancelled') {
            setErrorMsg('Оплата отменена.');
          } else if (status === 'failed') {
            setErrorMsg('Не удалось провести оплату. Попробуйте кнопку «Отправить счёт в чат бота».');
          }
        });
      } catch {
        setStatusMsg('Откройте ссылку оплаты ниже или отправьте счёт в чат бота.');
      }
    } else {
      setStatusMsg('Счёт Telegram Stars создан! Откройте ссылку оплаты в Telegram:');
    }
  };

  const handleCreateTonIntent = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    const resp = await safeJsonFetch<TonIntent>('/api/payments/ton-intent', {
      method: 'POST',
      body: JSON.stringify({ amount: safeAmount }),
    });
    setBusy(false);
    if (!resp.ok || !resp.data) {
      setErrorMsg(resp.error || 'Не удалось сформировать счёт в крипте.');
      return;
    }
    setTonIntent(resp.data);
    if (!resp.data.configured && resp.data.error) {
      setErrorMsg(resp.data.error);
    } else {
      setStatusMsg('Отправьте точную сумму с комментарием. После проверки администратором звёзды будут зачислены.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2342]/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Кошелёк и пополнение"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-[#CFE2FC] bg-[#F5F9FF] shadow-2xl sm:rounded-[28px]">
        <header className="flex items-center justify-between border-b border-[#D8E7FC] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#1D6FE2] to-[#0B3B8C] text-white">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#0B2342]">Кошелёк</h2>
              <p className="text-[11px] font-semibold text-[#506A8E] tabular-nums">
                Баланс: {formatRub(starsToRub(stars, rates.starsRubRate))} · {formatStars(stars)} ★
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть кошелёк"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4E3FA] bg-[#F1F6FE] text-[#0B2342] hover:bg-[#E3EEFF]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-2xl border border-[#DCE8FA] bg-white p-1">
            <button
              type="button"
              onClick={() => {
                setTab('deposit');
                setErrorMsg(null);
                setStatusMsg(null);
              }}
              className={`rounded-xl py-2.5 text-xs font-extrabold transition ${
                tab === 'deposit' ? 'bg-[#1D6FE2] text-white shadow-sm' : 'text-[#506A8E]'
              }`}
            >
              Пополнить
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('history');
                void onRefreshMe();
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-extrabold transition ${
                tab === 'history' ? 'bg-[#1D6FE2] text-white shadow-sm' : 'text-[#506A8E]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              История
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('withdraw');
                setErrorMsg(null);
                setStatusMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-extrabold transition ${
                tab === 'withdraw' ? 'bg-[#0B2342] text-white shadow-sm' : 'text-[#506A8E]'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              Вывод
            </button>
          </div>

          {tab === 'withdraw' ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF4FC] text-[#506A8E]">
                <ArrowDownLeft className="h-7 w-7" />
              </div>
              <p className="font-display text-base font-extrabold text-[#0B2342]">
                Вывод временно недоступен
              </p>
              <p className="text-xs font-medium text-[#506A8E]">
                Раздел вывода звёзд и подарков находится в разработке и скоро станет доступен.
              </p>
              <button
                type="button"
                disabled
                className="mt-1 min-h-[44px] w-full rounded-xl bg-[#CBD5E1] px-4 text-sm font-extrabold text-white"
              >
                Вывести (скоро)
              </button>
            </div>
          ) : tab === 'history' ? (
            <div className="divide-y divide-[#E4EEFC] overflow-hidden rounded-2xl border border-[#D4E3FA] bg-white">
              {payments.length === 0 ? (
                <p className="p-6 text-center text-xs font-medium text-[#506A8E]">
                  История пополнений пока пуста.
                </p>
              ) : (
                payments.map((p) => (
                  <div key={p.payload} className="flex items-center justify-between gap-2 px-4 py-3 text-xs">
                    <div>
                      <p className="font-extrabold text-[#0B2342]">
                        {p.method === 'stars' ? '⭐ Telegram Stars' : '💎 Крипта (TON)'} · +{formatStars(p.amount)} ★
                      </p>
                      <p className="text-[10px] font-medium text-[#506A8E]">
                        {new Date(p.createdAt).toLocaleString('ru-RU')}
                      </p>
                    </div>
                    <span
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                        p.status === 'credited'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : p.status === 'paid'
                            ? 'bg-[#DBEAFE] text-[#1E40AF]'
                            : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {p.status === 'credited'
                        ? 'Зачислено'
                        : p.status === 'paid'
                          ? 'Оплачено'
                          : 'Ожидает'}
                    </span>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMethod('stars');
                    setTonIntent(null);
                    setErrorMsg(null);
                    setStatusMsg(null);
                  }}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
                    method === 'stars'
                      ? 'border-[#1D6FE2] bg-white shadow-sm ring-2 ring-[#1D6FE2]/15'
                      : 'border-[#DCE8FA] bg-white/70 hover:bg-white'
                  }`}
                >
                  <Star className="h-5 w-5 fill-[#F59E0B] text-[#F59E0B]" />
                  <span className="text-xs font-extrabold text-[#0B2342]">Telegram Stars</span>
                  <span className="text-[10px] font-semibold text-[#506A8E]">Инвойс от 10 ★</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMethod('crypto');
                    setStarsInvoice(null);
                    setErrorMsg(null);
                    setStatusMsg(null);
                  }}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
                    method === 'crypto'
                      ? 'border-[#1D6FE2] bg-white shadow-sm ring-2 ring-[#1D6FE2]/15'
                      : 'border-[#DCE8FA] bg-white/70 hover:bg-white'
                  }`}
                >
                  <Wallet className="h-5 w-5 text-[#1D6FE2]" />
                  <span className="text-xs font-extrabold text-[#0B2342]">Крипта (TON)</span>
                  <span className="text-[10px] font-semibold text-[#506A8E]">Tonkeeper / Wallet</span>
                </button>
              </div>

              <div className="rounded-2xl border border-[#D4E3FA] bg-white p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0B2342]">Сумма (от 10 ★)</span>
                  <span className="font-bold text-[#1558BD] tabular-nums">
                    ≈ {formatRub(rubPreview)} · {tonPreview} TON
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={MIN_BET_STARS}
                    max={100000}
                    value={amount || ''}
                    onChange={(e) => setAmount(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    onBlur={() => {
                      if (amount < MIN_BET_STARS) setAmount(MIN_BET_STARS);
                    }}
                    className="w-full rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2.5 pr-10 text-base font-extrabold text-[#0B2342] tabular-nums outline-none focus:border-[#1D6FE2] focus:bg-white"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#F59E0B]">
                    ★
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setAmount(p)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums transition ${
                        amount === p ? 'bg-[#1D6FE2] text-white' : 'bg-[#EEF4FC] text-[#0B2342] hover:bg-[#DCEAFF]'
                      }`}
                    >
                      {p} ★
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]">
                  {errorMsg}
                </div>
              )}

              {statusMsg && (
                <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs font-semibold text-[#1E40AF]">
                  {statusMsg}
                </div>
              )}

              {method === 'stars' ? (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={busy || safeAmount < MIN_BET_STARS}
                    onClick={() => void handleCreateStarsInvoice(false)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
                  >
                    <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                    <span>{busy ? 'Создаём счёт...' : `Оплатить ${formatStars(safeAmount)} ★ в Telegram`}</span>
                  </button>

                  {isTelegramAuth && (
                    <button
                      type="button"
                      disabled={busy || safeAmount < MIN_BET_STARS}
                      onClick={() => void handleCreateStarsInvoice(true)}
                      className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#CFE2FC] bg-white px-4 text-xs font-bold text-[#1558BD] hover:bg-[#EEF5FF] disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Отправить счёт в чат бота</span>
                    </button>
                  )}

                  {starsInvoice && (
                    <div className="flex flex-col gap-2 rounded-2xl border border-[#CFE2FC] bg-white p-3">
                      <a
                        href={starsInvoice.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#0B2342] px-4 text-xs font-extrabold text-white hover:bg-[#153969]"
                      >
                        <span>Открыть счёт ({starsInvoice.amount} ★)</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        disabled={checking}
                        onClick={() => void checkInvoiceOnce(starsInvoice.payload)}
                        className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 text-xs font-extrabold text-[#1D6FE2]"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                        <span>{checking ? 'Проверяем...' : 'Проверить оплату'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCreateTonIntent}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B2342] px-4 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#153969] active:scale-[0.98] disabled:bg-[#9FB5CE]"
                  >
                    <Wallet className="h-4 w-4" />
                    <span>{busy ? 'Формируем счёт...' : `Сформировать перевод · ${tonPreview} TON`}</span>
                  </button>

                  {tonIntent && (
                    <div className="flex flex-col gap-2 rounded-2xl border border-[#D4E3FA] bg-white p-3.5 text-xs">
                      {tonIntent.address && (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase text-[#506A8E]">Адрес TON</p>
                            <p className="truncate font-mono text-[11px] font-bold text-[#0B2342]">
                              {tonIntent.address}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText(tonIntent.address!, 'addr')}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF4FC] text-[#1D6FE2]"
                          >
                            {copiedKey === 'addr' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase text-[#506A8E]">Комментарий (обязательно)</p>
                          <p className="truncate font-mono text-[11px] font-bold text-[#0B2342]">
                            {tonIntent.comment}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(tonIntent.comment, 'memo')}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF4FC] text-[#1D6FE2]"
                        >
                          {copiedKey === 'memo' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      {tonIntent.tonkeeperUrl && (
                        <div className="mt-1 grid grid-cols-2 gap-2">
                          <a
                            href={tonIntent.tonkeeperUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#0098EA] px-3 text-xs font-extrabold text-white hover:brightness-95"
                          >
                            <span>Tonkeeper</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          {tonIntent.walletUrl && (
                            <a
                              href={tonIntent.walletUrl}
                              className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#CFE2FC] bg-[#EEF5FF] px-3 text-xs font-extrabold text-[#1558BD] hover:bg-[#DCEAFF]"
                            >
                              <span>Wallet / TON</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <p className="text-center text-[10px] font-medium text-[#647E9F]">
                Курс: 1 ★ ≈ {rates.starsRubRate.toFixed(2)} ₽ · 1 TON ≈ {Math.round(rates.tonRubRate).toLocaleString('ru-RU')} ₽ ({rates.source === 'live' ? 'онлайн' : 'базовый'})
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
