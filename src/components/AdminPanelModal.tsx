import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Coins,
  RefreshCw,
  Search,
  Shield,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { formatRub, formatTon, rubToTon } from '../game/rules';
import {
  adminCreditPayment,
  adminSetBan,
  adminUpdateBalance,
  fetchAdminOverview,
  type AdminOverviewResponse,
  type AdminOverviewUser,
} from '../lib/api';

interface AdminPanelModalProps {
  tonRubRate: number;
  onClose: () => void;
  onProfileChanged?: () => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  tonRubRate,
  onClose,
  onProfileChanged,
}) => {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<'users' | 'payments' | 'logs'>('users');
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<AdminOverviewUser | null>(null);
  const [balanceMode, setBalanceMode] = useState<'add' | 'sub' | 'set'>('add');
  const [balanceAmount, setBalanceAmount] = useState(100);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminOverview();
      setData(res);
      if (selectedUser) {
        const refreshed = res.users.find((u) => u.telegramId === selectedUser.telegramId) || null;
        setSelectedUser(refreshed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Нет доступа к админ-панели.');
    } finally {
      setLoading(false);
    }
  }, [selectedUser]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleBalanceSubmit = async () => {
    if (!selectedUser) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminUpdateBalance(selectedUser.telegramId, balanceMode, balanceAmount, note);
      setNotice(`Баланс обновлён: ${formatRub(res.balanceRub)}`);
      setNote('');
      await load();
      onProfileChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка обновления баланса.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBan = async (user: AdminOverviewUser) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminSetBan(
        user.telegramId,
        !user.banned,
        !user.banned ? 'Блокировка администратором' : ''
      );
      setNotice(!user.banned ? `Пользователь ${user.telegramId} заблокирован.` : `Пользователь ${user.telegramId} разблокирован.`);
      await load();
      onProfileChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка изменения статуса бана.');
    } finally {
      setBusy(false);
    }
  };

  const handleManualCredit = async (payload: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adminCreditPayment(payload);
      setNotice('TON-платёж успешно подтверждён и зачислен!');
      await load();
      onProfileChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось подтвердить платёж.');
    } finally {
      setBusy(false);
    }
  };

  const filteredUsers = (data?.users || []).filter((u) => {
    const raw = search.trim().toLowerCase();
    if (!raw) return true;
    const clean = raw.replace(/^@+/, '');
    const uname = (u.username || '').toLowerCase();
    const unameClean = uname.replace(/^@+/, '');
    return (
      String(u.telegramId).includes(clean) ||
      u.firstName.toLowerCase().includes(raw) ||
      uname.includes(raw) ||
      unameClean.includes(clean) ||
      u.tonWallet.toLowerCase().includes(raw)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2342]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Админ-панель EasyGames"
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] border border-[#BFDBFE] bg-[#F5F9FF] shadow-2xl animate-pop-in sm:rounded-[28px]">
        <header className="flex items-center justify-between border-b border-[#D8E7FC] bg-[#0B2342] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Shield className="h-5 w-5 text-sky-300" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold">Админ-панель EasyGames</h2>
              <p className="text-[11px] font-medium text-sky-200">
                Владелец ID {data?.adminId || 8424948291} · Валюты ₽ и TON
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              aria-label="Обновить данные"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть админ-панель"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {error && (
            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-700">
              <p>{error}</p>
              {!data && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">
                  Убедитесь, что приложение открыто через кнопку «Играть» внутри @EasyGameesBot под аккаунтом ID 8424948291, а сервер запущен на этом домене.
                </p>
              )}
            </div>
          )}
          {notice && (
            <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
              {notice}
            </div>
          )}

          {data && (
            <>
              {/* Treasury strip */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C6DDFB] bg-white px-3.5 py-2.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0B2342]">
                  <Wallet className="h-3.5 w-3.5 text-[#0098EA]" />
                  Tonkeeper приёма:
                </span>
                <span className="truncate font-mono font-bold text-[#1558BD]">{data.tonAddress}</span>
              </div>

              {/* KPI grid */}
              <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3">
                  <p className="text-[10px] font-bold uppercase text-[#506A8E]">Игроков</p>
                  <p className="mt-1 font-display text-xl font-extrabold text-[#0B2342] tabular-nums">
                    {data.totals.users}
                  </p>
                  <p className="text-[10px] text-[#506A8E]">
                    Кошельков: {data.totals.walletsLinked} · Бан: {data.totals.banned}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3">
                  <p className="text-[10px] font-bold uppercase text-[#506A8E]">Баланс игроков</p>
                  <p className="mt-1 font-display text-lg font-extrabold text-[#0B2342] tabular-nums">
                    {formatRub(data.totals.totalBalanceRub)}
                  </p>
                  <p className="text-[10px] font-bold text-[#1558BD] tabular-nums">
                    ≈ {formatTon(rubToTon(data.totals.totalBalanceRub, tonRubRate))}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3">
                  <p className="text-[10px] font-bold uppercase text-[#506A8E]">Пополнений</p>
                  <p className="mt-1 font-display text-lg font-extrabold text-emerald-700 tabular-nums">
                    {formatRub(data.totals.totalDepositedRub)}
                  </p>
                  <p className="text-[10px] font-bold text-[#0098EA] tabular-nums">
                    {formatTon(data.totals.totalDepositedTon)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3">
                  <p className="text-[10px] font-bold uppercase text-[#506A8E]">Оборот</p>
                  <p className="mt-1 font-display text-lg font-extrabold text-[#0B2342] tabular-nums">
                    {formatRub(data.totals.totalWageredRub)}
                  </p>
                  <p className="text-[10px] text-[#506A8E] tabular-nums">
                    Выплат: {formatRub(data.totals.totalWonRub)}
                  </p>
                </div>
              </div>

              {/* Navigation tabs */}
              <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#E6F0FD] p-1">
                <button
                  type="button"
                  onClick={() => setTab('users')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                    tab === 'users' ? 'bg-white text-[#1D6FE2] shadow-xs' : 'text-[#3C5C84]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Игроки ({data.users.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('payments')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                    tab === 'payments' ? 'bg-white text-[#1D6FE2] shadow-xs' : 'text-[#3C5C84]'
                  }`}
                >
                  <Coins className="h-3.5 w-3.5" />
                  Депозиты TON ({data.payments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('logs')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                    tab === 'logs' ? 'bg-white text-[#1D6FE2] shadow-xs' : 'text-[#3C5C84]'
                  }`}
                >
                  Журнал ({data.logs.length})
                </button>
              </div>

              {tab === 'users' && (
                <div className="flex flex-col gap-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#506A8E]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Поиск по @username, ID, имени или TON-кошельку..."
                      className="w-full rounded-xl border border-[#C6DDFB] bg-white py-2.5 pl-9 pr-3 text-xs font-semibold text-[#0B2342] outline-none focus:border-[#1D6FE2]"
                    />
                  </div>
                  {filteredUsers.length === 0 && (
                    <div className="rounded-2xl border border-[#D4E3FA] bg-white p-5 text-center text-xs font-semibold text-[#506A8E]">
                      {data.users.length === 0
                        ? 'Подписчиков пока нет. Как только игрок нажмёт /start в @EasyGameesBot, он появится здесь автоматически.'
                        : 'По этому запросу никто не найден.'}
                    </div>
                  )}

                  {selectedUser && (
                    <div className="rounded-2xl border border-[#93C5FD] bg-white p-4 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-display text-sm font-extrabold text-[#0B2342]">
                            {selectedUser.firstName}{' '}
                            {selectedUser.username && (
                              <span className="text-[#1D6FE2]">{selectedUser.username}</span>
                            )}
                          </p>
                          <p className="text-[11px] font-semibold text-[#506A8E] tabular-nums">
                            ID: {selectedUser.telegramId} · Баланс:{' '}
                            <strong className="text-[#0B2342]">
                              {formatRub(selectedUser.balanceRub)}
                            </strong>{' '}
                            ({formatTon(rubToTon(selectedUser.balanceRub, tonRubRate))})
                          </p>
                          {selectedUser.tonWallet && (
                            <p className="mt-0.5 font-mono text-[10px] font-bold text-[#0098EA]">
                              Кошелёк: {selectedUser.tonWallet}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedUser(null)}
                          className="text-xs font-bold text-[#506A8E] hover:text-[#0B2342]"
                        >
                          Скрыть
                        </button>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-1.5">
                        {(['add', 'sub', 'set'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setBalanceMode(m)}
                            className={`rounded-lg py-1.5 text-xs font-extrabold transition ${
                              balanceMode === m
                                ? m === 'sub'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-[#1D6FE2] text-white'
                                : 'bg-[#EEF4FC] text-[#0B2342]'
                            }`}
                          >
                            {m === 'add' ? '+ Выдать ₽' : m === 'sub' ? '− Убавить ₽' : '= Установить'}
                          </button>
                        ))}
                      </div>

                      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="number"
                          min={0}
                          value={balanceAmount}
                          onChange={(e) => setBalanceAmount(Math.max(0, Number(e.target.value) || 0))}
                          placeholder="Сумма ₽"
                          className="w-full rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2 text-xs font-extrabold text-[#0B2342] tabular-nums outline-none focus:border-[#1D6FE2] sm:w-36"
                        />
                        <input
                          type="text"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Причина / заметка"
                          className="min-w-0 flex-1 rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2 text-xs font-semibold text-[#0B2342] outline-none focus:border-[#1D6FE2]"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleBalanceSubmit}
                          className="shrink-0 rounded-xl bg-[#0B2342] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#15345C] disabled:opacity-50"
                        >
                          Применить
                        </button>
                      </div>
                      <p className="mt-1.5 text-[10px] font-semibold text-[#506A8E] tabular-nums">
                        Эквивалент операции: ≈ {formatTon(rubToTon(balanceAmount, tonRubRate))}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    {filteredUsers.map((u) => (
                      <div
                        key={u.telegramId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4E3FA] bg-white px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs font-extrabold text-[#0B2342]">
                              {u.firstName}
                            </span>
                            {u.username && (
                              <span className="text-[11px] font-semibold text-[#1D6FE2]">
                                {u.username}
                              </span>
                            )}
                            {u.channelSubscribed && (
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                                Канал ✓
                              </span>
                            )}
                            {u.banned && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                                БАН
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] font-medium text-[#506A8E] tabular-nums">
                            ID {u.telegramId} · Баланс:{' '}
                            <strong className="text-[#0B2342]">{formatRub(u.balanceRub)}</strong> ·
                            Депозит: {formatTon(u.totalDepositedTon)}
                          </p>
                          {u.tonWallet && (
                            <p className="truncate font-mono text-[10px] text-[#0098EA]">
                              {u.tonWallet.slice(0, 10)}...{u.tonWallet.slice(-8)}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUser(u);
                              setBalanceMode('add');
                            }}
                            className="rounded-lg bg-emerald-50 px-2 py-1.5 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-100"
                          >
                            + ₽
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUser(u);
                              setBalanceMode('sub');
                            }}
                            className="rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] font-extrabold text-amber-800 hover:bg-amber-100"
                          >
                            − ₽
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUser(u);
                              setBalanceMode('set');
                            }}
                            className="rounded-lg bg-[#EBF3FF] px-2.5 py-1.5 text-[11px] font-extrabold text-[#1558BD] hover:bg-[#DCEAFF]"
                          >
                            = Баланс
                          </button>
                          {u.telegramId !== data.adminId && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleBan(u)}
                              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold ${
                                u.banned
                                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                              }`}
                            >
                              {u.banned ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                              {u.banned ? 'Разбан' : 'Бан'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'payments' && (
                <div className="flex flex-col gap-2">
                  {data.payments.length === 0 ? (
                    <p className="rounded-2xl border border-[#D4E3FA] bg-white p-6 text-center text-xs font-semibold text-[#506A8E]">
                      Заявок на пополнение TON пока нет.
                    </p>
                  ) : (
                    data.payments.map((p) => (
                      <div
                        key={p.payload}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4E3FA] bg-white px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#0B2342] tabular-nums">
                            {formatRub(p.rubAmount)} · {p.tonAmount} TON
                          </p>
                          <p className="truncate font-mono text-[10px] text-[#506A8E]">
                            ID {p.telegramId || '—'} · MEMO: {p.comment}
                          </p>
                          {p.senderWallet && (
                            <p className="truncate font-mono text-[10px] text-[#0098EA]">
                              От: {p.senderWallet}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                              p.status === 'credited'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {p.status === 'credited' ? 'Зачислено' : 'Ожидает'}
                          </span>
                          {p.status !== 'credited' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleManualCredit(p.payload)}
                              className="rounded-lg bg-[#059669] px-2.5 py-1.5 text-[10px] font-extrabold text-white hover:bg-[#047857]"
                            >
                              Подтвердить
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'logs' && (
                <div className="flex flex-col gap-1.5">
                  {data.logs.length === 0 ? (
                    <p className="rounded-2xl border border-[#D4E3FA] bg-white p-6 text-center text-xs font-semibold text-[#506A8E]">
                      Журнал действий пуст.
                    </p>
                  ) : (
                    data.logs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-[#D4E3FA] bg-white px-3.5 py-2 text-[11px]"
                      >
                        <div className="flex items-center justify-between font-bold text-[#0B2342]">
                          <span>
                            {log.action}
                            {log.targetTelegramId ? ` → ID ${log.targetTelegramId}` : ''}
                          </span>
                          <span className="text-[10px] font-medium text-[#506A8E]">
                            {new Date(log.timestamp).toLocaleString('ru-RU')}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#506A8E]">{log.detail}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
