import React, { useEffect, useRef, useState } from 'react';
import {
  useTonAddress,
  useTonConnectUI,
  useTonWallet,
} from '@tonconnect/ui-react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  TREASURY_TON_ADDRESS,
  formatRub,
  formatTon,
  rubToTon,
} from '../game/rules';
import {
  checkTonDepositStatus,
  createTonDepositIntent,
  saveTonWalletApi,
} from '../lib/api';
import { buildTextCommentBoc } from '../lib/tonBoc';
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

const TON_QUICK_ADD = [0.5, 1, 5, 10, 50];
const MIN_TON_DEPOSIT = 0.1;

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
  const [tonConnectUI] = useTonConnectUI();
  const connectedAddress = useTonAddress(true);
  const connectedWalletInfo = useTonWallet();

  const [tab, setTab] = useState<'deposit' | 'withdraw' | 'history'>(initialTab);
  const [tonInput, setTonInput] = useState<string>('1');
  const [busy, setBusy] = useState(false);
  const [awaitingWallet, setAwaitingWallet] = useState(false);
  const [checking, setChecking] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [activeIntent, setActiveIntent] = useState<{
    payload: string;
    address: string;
    tonAmount: number;
    nanoTon: string;
    rubAmount: number;
    comment: string;
    tonkeeperUrl: string;
    walletUrl: string;
  } | null>(null);

  const lastSyncedAddrRef = useRef<string>(tonWallet || '');
  const pollTimerRef = useRef<number | null>(null);

  const walletDisplayName = connectedWalletInfo?.device?.appName || 'кошельке';
  const effectiveAddress = treasuryAddress || TREASURY_TON_ADDRESS;
  const parsedTon = Math.max(0, Number(tonInput.replace(',', '.')) || 0);
  const rubPreview = Math.round(parsedTon * rates.tonRubRate);
  const tonBalance = rubToTon(balanceRub, rates.tonRubRate);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (awaitingWallet) {
          setAwaitingWallet(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [awaitingWallet, onClose]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    };
  }, []);

  // Automatically bind connected TonConnect wallet address to player's Telegram profile
  useEffect(() => {
    if (!connectedAddress || !authenticated) return;
    if (connectedAddress === lastSyncedAddrRef.current) return;
    lastSyncedAddrRef.current = connectedAddress;
    saveTonWalletApi(connectedAddress)
      .then((res) => {
        onProfileSync(res.profile);
      })
      .catch(() => {
        // non-blocking sync
      });
  }, [connectedAddress, authenticated, onProfileSync]);

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const addTonAmount = (delta: number) => {
    const next = Math.round((parsedTon + delta) * 100) / 100;
    setTonInput(String(next));
    setError(null);
  };

  const startAutoVerify = (payload: string) => {
    if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    let attempts = 0;
    pollTimerRef.current = window.setInterval(async () => {
      attempts += 1;
      if (attempts > 22) {
        if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
        return;
      }
      try {
        const res = await checkTonDepositStatus(payload);
        if (res.paid) {
          if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
          setAwaitingWallet(false);
          if (res.profile) {
            onProfileSync(res.profile);
          } else {
            await onRefreshMe();
          }
          setInfo(
            `Перевод подтверждён в сети TON. Зачислено +${formatRub(res.rubAmount || rubPreview)}.`
          );
        }
      } catch {
        // keep polling quietly
      }
    }, 4000);
  };

  const handleOpenWalletDeposit = async () => {
    setError(null);
    setInfo(null);

    if (parsedTon < MIN_TON_DEPOSIT) {
      setError(`Минимальная сумма пополнения — ${MIN_TON_DEPOSIT} TON.`);
      return;
    }

    // Step 1: If no wallet is connected yet, open native TON Connect modal
    if (!connectedAddress) {
      try {
        await tonConnectUI.openModal();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось открыть список кошельков.');
      }
      return;
    }

    // Step 2: Create server deposit intent for exact TON amount
    setBusy(true);
    try {
      const intent = await createTonDepositIntent({
        tonAmount: parsedTon,
        senderWallet: connectedAddress,
      });
      setActiveIntent(intent);
      setAwaitingWallet(true);

      const commentPayload = buildTextCommentBoc(intent.comment);
      await tonConnectUI.sendTransaction({
        validUntil: Math.floor(Date.now() / 1000) + 600,
        messages: [
          {
            address: intent.address,
            amount: intent.nanoTon,
            payload: commentPayload,
          },
        ],
      });

      setAwaitingWallet(false);
      setInfo('Транзакция отправлена. Автоматически проверяем подтверждение в блокчейне TON...');
      startAutoVerify(intent.payload);
      if (authenticated) {
        onRefreshMe().catch(() => {});
      }
    } catch (err) {
      setAwaitingWallet(false);
      const msg = err instanceof Error ? err.message : String(err);
      if (/reject|cancel|declin|отмен/i.test(msg)) {
        setError('Перевод отменён в кошельке.');
      } else {
        setError(msg || 'Не удалось отправить запрос в кошелёк.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualIntent = async () => {
    setError(null);
    setInfo(null);
    if (parsedTon < MIN_TON_DEPOSIT) {
      setError(`Минимальная сумма пополнения — ${MIN_TON_DEPOSIT} TON.`);
      return;
    }
    setBusy(true);
    try {
      const intent = await createTonDepositIntent({
        tonAmount: parsedTon,
        senderWallet: connectedAddress || tonWallet || undefined,
      });
      setActiveIntent(intent);
      setShowManual(true);
      setInfo('Реквизиты созданы. Отправьте точную сумму с комментарием, затем проверьте перевод.');
      if (authenticated) onRefreshMe().catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать счёт.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckPayment = async (payloadToCheck?: string) => {
    const targetPayload = payloadToCheck || activeIntent?.payload;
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
            ? `Перевод подтверждён. Начислено +${formatRub(res.rubAmount || rubPreview)}.`
            : 'Этот перевод уже подтверждён и зачислен.'
        );
      } else {
        setInfo(res.message || 'Перевод пока не найден в блокчейне TON. Подождите 15–30 секунд.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка проверки транзакции.');
    } finally {
      setChecking(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await tonConnectUI.disconnect();
      lastSyncedAddrRef.current = '';
      setInfo('Кошелёк отключён.');
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2342]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Кошелёк TON"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-[#DCE8FA] bg-[#F4F8FF] shadow-2xl animate-pop-in sm:rounded-[28px]">
        {/* Mobile grab handle */}
        <div aria-hidden="true" className="flex justify-center bg-white pt-2 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-[#DCE8FA]" />
        </div>
        {/* Header */}
        <header className="flex items-center justify-between border-b border-[#E3ECFA] bg-white px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0098EA]/10 text-[#0098EA]">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0B2342]">Кошелёк</h2>
              <p className="text-[11px] font-semibold text-[#506A8E] tabular-nums">
                {formatRub(balanceRub)} · {formatTon(tonBalance)}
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
          {/* 3-tab segmented switch (matching reference video) */}
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#E6F0FD] p-1">
            {(
              [
                { id: 'deposit', label: 'Пополнить', Icon: ArrowDownLeft },
                { id: 'withdraw', label: 'Вывести', Icon: ArrowUpRight },
                { id: 'history', label: 'История', Icon: Clock },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setError(null);
                }}
                className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-xs font-extrabold transition ${
                  tab === id ? 'bg-[#1D6FE2] text-white shadow-sm' : 'text-[#3C5C84] hover:text-[#0B2342]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {tab === 'withdraw' && (
            <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-[#D4E3FA] bg-white p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF4FC] text-[#506A8E]">
                <ArrowUpRight className="h-6 w-6" />
              </div>
              <h3 className="font-display text-base font-extrabold text-[#0B2342]">
                Вывод временно недоступен
              </h3>
              <p className="max-w-xs text-xs font-medium leading-relaxed text-[#506A8E]">
                Модуль выплат на привязанный TON-кошелёк находится на финальной настройке.
                Вы можете подключить свой кошелёк заранее во вкладке «Пополнить».
              </p>
              <button
                type="button"
                disabled
                className="mt-1 min-h-[44px] w-full rounded-xl bg-[#CBD5E1] px-4 py-2.5 text-sm font-extrabold text-white"
              >
                Вывод пока недоступен
              </button>
            </div>
          )}

          {tab === 'history' && (
            <div className="mt-4 flex flex-col gap-2">
              {payments.length === 0 ? (
                <div className="rounded-2xl border border-[#D4E3FA] bg-white p-6 text-center text-xs font-semibold text-[#506A8E]">
                  Пополнений TON пока нет.
                </div>
              ) : (
                payments.map((p) => (
                  <div
                    key={p.payload}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#D4E3FA] bg-white px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0B2342] tabular-nums">
                        {p.tonAmount} TON · {formatRub(p.rubAmount)}
                      </p>
                      <p className="truncate font-mono text-[10px] text-[#506A8E]">{p.comment}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                          p.status === 'credited'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {p.status === 'credited' ? 'Зачислено' : 'Ожидает'}
                      </span>
                      {p.status === 'pending' && (
                        <button
                          type="button"
                          disabled={checking}
                          onClick={() => handleCheckPayment(p.payload)}
                          className="rounded-lg bg-[#059669] px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-[#047857] disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'deposit' && (
            <div className="mt-4 flex flex-col gap-3.5">
              {/* Single crypto badge: TON only */}
              <div className="flex items-center justify-between rounded-2xl border border-[#BFDBFE] bg-white px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0098EA] text-white shadow-xs">
                    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                      <path d="M12 2 3 6.5l9 15.5L21 6.5 12 2Zm0 2.7 5.8 2.9L12 17.6 6.2 7.6 12 4.7Z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0B2342]">TON (Крипта)</p>
                    <p className="text-[10px] font-semibold text-[#506A8E] tabular-nums">
                      1 TON ≈ {Math.round(rates.tonRubRate)} ₽
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#EBF5FF] px-2.5 py-1 text-[10px] font-extrabold text-[#0098EA]">
                  Tonkeeper · Wallet
                </span>
              </div>

              {/* Connected wallet bar */}
              {connectedAddress ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-emerald-700">
                        Подключён ({walletDisplayName})
                      </p>
                      <p className="truncate font-mono text-[11px] font-extrabold text-[#0B2342]">
                        {connectedAddress.slice(0, 6)}...{connectedAddress.slice(-6)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[10px] font-extrabold text-[#506A8E] ring-1 ring-emerald-200 hover:text-rose-600"
                  >
                    <LogOut className="h-3 w-3" />
                    Сменить
                  </button>
                </div>
              ) : null}

              {/* Big TON amount input (matching the reference video) */}
              <div className="rounded-2xl border border-[#C6DDFB] bg-white p-4 shadow-xs">
                <p className="text-xs font-bold text-[#506A8E]">Сумма пополнения</p>
                <div className="mt-2.5 flex items-center justify-center gap-3 rounded-2xl border border-[#D4E3FA] bg-[#F5F9FF] px-4 py-3">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={tonInput}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9.,]/g, '');
                      setTonInput(clean);
                      setError(null);
                    }}
                    placeholder="1"
                    className="w-28 bg-transparent text-center font-display text-4xl font-extrabold text-[#0B2342] tabular-nums outline-none"
                  />
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0098EA] text-white shadow-sm">
                    <span className="text-xs font-extrabold">TON</span>
                  </div>
                </div>
                <p className="mt-2 text-center text-xs font-extrabold text-[#1558BD] tabular-nums">
                  ≈ {formatRub(rubPreview)} на баланс
                </p>

                {/* Quick +TON chips */}
                <div className="mt-3 grid grid-cols-5 gap-1.5">
                  {TON_QUICK_ADD.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => addTonAmount(val)}
                      className="rounded-xl bg-[#EEF4FC] py-2 text-xs font-extrabold text-[#0B2342] tabular-nums transition hover:bg-[#DCEAFF] active:scale-95"
                    >
                      +{val}
                    </button>
                  ))}
                </div>
              </div>

              {!authenticated && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] font-semibold text-amber-800">
                  Для автоматического зачисления откройте EasyGames через @EasyGameesBot — аккаунт привяжется автоматически.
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

              {/* Primary CTA matching video ("Открыть кошелёк") */}
              <button
                type="button"
                disabled={busy || (Boolean(connectedAddress) && parsedTon < MIN_TON_DEPOSIT)}
                onClick={handleOpenWalletDeposit}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1D6FE2] px-4 py-3 text-sm font-extrabold text-white shadow-[0_12px_24px_-10px_rgba(29,111,226,0.75)] transition hover:bg-[#1558BD] active:scale-[0.98] disabled:bg-[#9FB5CE]"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Подготовка перевода...
                  </>
                ) : connectedAddress ? (
                  <>
                    <Wallet className="h-4 w-4" />
                    Открыть кошелёк ({parsedTon} TON)
                  </>
                ) : (
                  <>
                    <Wallet className="h-4 w-4" />
                    Подключить кошелёк
                  </>
                )}
              </button>

              {/* Collapsible manual fallback */}
              <button
                type="button"
                onClick={() => {
                  if (!showManual && !activeIntent) {
                    handleManualIntent();
                  } else {
                    setShowManual((v) => !v);
                  }
                }}
                className="flex items-center justify-center gap-1 py-1 text-[11px] font-bold text-[#506A8E] hover:text-[#0B2342]"
              >
                Перевести вручную по адресу
                {showManual ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              {showManual && (
                <div className="flex flex-col gap-2.5 rounded-2xl border border-[#D4E3FA] bg-white p-3.5">
                  <div className="rounded-xl bg-[#F4F8FF] p-2.5">
                    <p className="text-[10px] font-bold uppercase text-[#506A8E]">Адрес получателя</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[11px] font-bold text-[#0B2342]">
                        {activeIntent?.address || effectiveAddress}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('addr', activeIntent?.address || effectiveAddress)}
                        className="shrink-0 text-[#1D6FE2]"
                        aria-label="Скопировать адрес"
                      >
                        {copiedKey === 'addr' ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {activeIntent ? (
                    <>
                      <div className="rounded-xl bg-[#F4F8FF] p-2.5">
                        <p className="text-[10px] font-bold uppercase text-[#506A8E]">
                          Комментарий (MEMO)
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-extrabold text-[#1558BD]">
                            {activeIntent.comment}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('memo', activeIntent.comment)}
                            className="shrink-0 text-[#1D6FE2]"
                            aria-label="Скопировать комментарий"
                          >
                            {copiedKey === 'memo' ? (
                              <Check className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openExternalLink(activeIntent.tonkeeperUrl)}
                          className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#0098EA] px-3 py-2 text-xs font-extrabold text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Tonkeeper
                        </button>
                        <button
                          type="button"
                          disabled={checking || !authenticated}
                          onClick={() => handleCheckPayment(activeIntent.payload)}
                          className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#059669] px-3 py-2 text-xs font-extrabold text-white disabled:bg-[#9FB5CE]"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                          Проверить
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleManualIntent}
                      className="rounded-xl bg-[#0B2342] py-2 text-xs font-extrabold text-white"
                    >
                      Сформировать реквизиты
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom confirmation sheet matching the reference video */}
        {awaitingWallet && activeIntent && (
          <div className="absolute inset-0 z-20 flex items-end bg-[#0B2342]/60 backdrop-blur-[2px]">
            <div className="flex w-full flex-col items-center gap-3 rounded-t-[28px] border-t border-[#CFE2FC] bg-white px-6 py-7 text-center shadow-2xl">
              <button
                type="button"
                onClick={() => setAwaitingWallet(false)}
                aria-label="Скрыть ожидание"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#EEF4FC] text-[#506A8E]"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EBF5FF] text-[#0098EA]">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#0B2342]">
                Подтвердите действие в {walletDisplayName}
              </h3>
              <p className="text-xs font-medium text-[#506A8E]">
                Это займёт пару секунд · {activeIntent.tonAmount} TON
              </p>
              <button
                type="button"
                onClick={() => openExternalLink(activeIntent.tonkeeperUrl)}
                className="mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1D6FE2] px-4 py-2.5 text-sm font-extrabold text-white"
              >
                <ExternalLink className="h-4 w-4" />
                Открыть кошелёк
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
