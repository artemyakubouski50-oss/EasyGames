import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Coins,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Star,
  Users,
  X,
} from 'lucide-react';
import { formatStars } from '../game/rules';
import { safeJsonFetch } from '../lib/api';
import type { PaymentItem } from '../types/game';

interface AdminUserRow {
  telegramId: number;
  firstName: string;
  username: string;
  stars: number;
  totalWon: number;
  totalWagered: number;
  totalDeposited: number;
  rakebackAccrued: number;
  cashbackAccrued: number;
  gamesPlayed: number;
  banned: boolean;
  banReason: string;
  lastSeenAt: number;
}

interface AdminLogRow {
  id: string;
  adminId: number;
  targetTelegramId?: number;
  action: string;
  detail: string;
  timestamp: number;
}

interface AdminOverview {
  adminId: number;
  stats: {
    totalUsers: number;
    bannedUsers: number;
    totalStarsInEconomy: number;
    totalDeposited: number;
    totalWagered: number;
    pendingTonPayments: number;
  };
  pendingPayments: PaymentItem[];
  recentPayments: PaymentItem[];
  logs: AdminLogRow[];
}

interface AdminPanelModalProps {
  onClose: () => void;
  onSelfUpdated: () => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({ onClose, onSelfUpdated }) => {
  const [section, setSection] = useState<'users' | 'payments' | 'logs'>('users');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Per-user quick action modal state
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [amountInput, setAmountInput] = useState('100');
  const [reasonInput, setReasonInput] = useState('');

  const loadData = useCallback(async (search = '') => {
    setLoading(true);
    setErrorMsg(null);
    const [ovResp, usResp] = await Promise.all([
      safeJsonFetch<AdminOverview>('/api/admin/overview'),
      safeJsonFetch<{ users: AdminUserRow[] }>(
        `/api/admin/users?q=${encodeURIComponent(search.trim())}`
      ),
    ]);
    if (!ovResp.ok) {
      setErrorMsg(ovResp.error || 'Нет доступа к админ-панели.');
      setLoading(false);
      return;
    }
    if (ovResp.data) setOverview(ovResp.data);
    if (usResp.ok && usResp.data) setUsers(usResp.data.users);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData('');
  }, [loadData]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleBalanceAction = async (target: AdminUserRow, mode: 'add' | 'sub' | 'set') => {
    const amount = Math.round(Number(amountInput) || 0);
    if (amount < 0 || (mode !== 'set' && amount <= 0)) {
      setErrorMsg('Введите корректное количество звёзд.');
      return;
    }
    setBusyId(`${target.telegramId}-${mode}`);
    setErrorMsg(null);
    setNotice(null);
    const resp = await safeJsonFetch(`/api/admin/users/${target.telegramId}/stars`, {
      method: 'POST',
      body: JSON.stringify({ mode, amount, reason: reasonInput.trim(), notify: true }),
    });
    setBusyId(null);
    if (!resp.ok) {
      setErrorMsg(resp.error || 'Не удалось изменить баланс.');
      return;
    }
    const label = mode === 'add' ? `+${amount}` : mode === 'sub' ? `−${amount}` : `=${amount}`;
    setNotice(`Баланс игрока ${target.firstName} (${target.telegramId}) обновлён (${label} ★).`);
    setReasonInput('');
    await loadData(queryText);
    onSelfUpdated();
  };

  const handleToggleBan = async (target: AdminUserRow) => {
    setBusyId(`${target.telegramId}-ban`);
    setErrorMsg(null);
    setNotice(null);
    const nextBanned = !target.banned;
    const resp = await safeJsonFetch(`/api/admin/users/${target.telegramId}/ban`, {
      method: 'POST',
      body: JSON.stringify({
        banned: nextBanned,
        reason: nextBanned ? reasonInput.trim() || 'Нарушение правил EasyGames.' : '',
      }),
    });
    setBusyId(null);
    if (!resp.ok) {
      setErrorMsg(resp.error || 'Не удалось обновить статус блокировки.');
      return;
    }
    setNotice(
      nextBanned
        ? `Игрок ${target.firstName} (${target.telegramId}) заблокирован.`
        : `Игрок ${target.firstName} (${target.telegramId}) разблокирован.`
    );
    setSelectedUser(null);
    setReasonInput('');
    await loadData(queryText);
  };

  const handleApprovePayment = async (payload: string) => {
    setBusyId(payload);
    setErrorMsg(null);
    setNotice(null);
    const resp = await safeJsonFetch<{ ok: boolean; credited: boolean }>(
      `/api/admin/payments/${encodeURIComponent(payload)}/approve`,
      { method: 'POST' }
    );
    setBusyId(null);
    if (!resp.ok) {
      setErrorMsg(resp.error || 'Не удалось подтвердить платёж.');
      return;
    }
    setNotice('Платёж подтверждён и звёзды зачислены пользователю.');
    await loadData(queryText);
    onSelfUpdated();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B2342]/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Админ-панель EasyGames"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-[#CFE2FC] bg-[#F5F9FF] shadow-2xl sm:rounded-[28px]">
        <header className="flex items-center justify-between border-b border-[#D8E7FC] bg-[#0B2342] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D6FE2]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold">Админ-панель</h2>
              <p className="text-[11px] font-medium text-sky-200">
                Управление пользователями, балансами, банами и платежами
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadData(queryText)}
              aria-label="Обновить данные"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть админ-панель"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* KPI Stats */}
          {overview && (
            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#506A8E]">Игроков</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-[#0B2342] tabular-nums">
                  {overview.stats.totalUsers}
                </p>
                {overview.stats.bannedUsers > 0 && (
                  <p className="text-[10px] font-bold text-[#DC2626]">
                    В бане: {overview.stats.bannedUsers}
                  </p>
                )}
              </div>
              <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#506A8E]">Звёзд в игре</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-[#92400E] tabular-nums">
                  {formatStars(overview.stats.totalStarsInEconomy)} ★
                </p>
              </div>
              <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#506A8E]">Пополнено</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-[#059669] tabular-nums">
                  {formatStars(overview.stats.totalDeposited)} ★
                </p>
              </div>
              <div className="rounded-2xl border border-[#D4E3FA] bg-white p-3">
                <p className="text-[10px] font-bold uppercase text-[#506A8E]">Оборот</p>
                <p className="mt-0.5 font-display text-xl font-extrabold text-[#1558BD] tabular-nums">
                  {formatStars(overview.stats.totalWagered)} ★
                </p>
              </div>
            </div>
          )}

          {/* Section tabs */}
          <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-[#DCE8FA] bg-white p-1">
            <button
              type="button"
              onClick={() => setSection('users')}
              className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-extrabold transition ${
                section === 'users' ? 'bg-[#1D6FE2] text-white' : 'text-[#506A8E]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Игроки</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('payments')}
              className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-extrabold transition ${
                section === 'payments' ? 'bg-[#1D6FE2] text-white' : 'text-[#506A8E]'
              }`}
            >
              <Coins className="h-3.5 w-3.5" />
              <span>
                Платежи
                {overview && overview.stats.pendingTonPayments > 0
                  ? ` (${overview.stats.pendingTonPayments})`
                  : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSection('logs')}
              className={`rounded-xl py-2 text-xs font-extrabold transition ${
                section === 'logs' ? 'bg-[#1D6FE2] text-white' : 'text-[#506A8E]'
              }`}
            >
              Логи
            </button>
          </div>

          {notice && (
            <div className="mb-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#166534]">
              {notice}
            </div>
          )}
          {errorMsg && (
            <div className="mb-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {section === 'users' && (
            <div className="flex flex-col gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadData(queryText);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647E9F]" />
                  <input
                    type="text"
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="Поиск по ID, имени или @username"
                    className="w-full rounded-xl border border-[#C6DDFB] bg-white py-2.5 pl-9 pr-3 text-xs font-semibold text-[#0B2342] outline-none focus:border-[#1D6FE2]"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#1D6FE2] px-4 text-xs font-extrabold text-white hover:bg-[#1558BD]"
                >
                  Найти
                </button>
              </form>

              {selectedUser && (
                <div className="rounded-2xl border-2 border-[#1D6FE2] bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-extrabold text-[#0B2342]">
                        {selectedUser.firstName}{' '}
                        <span className="text-xs font-semibold text-[#506A8E]">
                          {selectedUser.username || ''} · ID {selectedUser.telegramId}
                        </span>
                      </p>
                      <p className="text-xs font-bold text-[#92400E] tabular-nums">
                        Баланс: {formatStars(selectedUser.stars)} ★ · Пополнено:{' '}
                        {formatStars(selectedUser.totalDeposited)} ★
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedUser(null)}
                      className="rounded-lg bg-[#EEF4FC] p-1.5 text-[#506A8E]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="number"
                      min={0}
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="Кол-во звёзд"
                      className="rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2 text-xs font-extrabold text-[#0B2342] tabular-nums outline-none focus:border-[#1D6FE2]"
                    />
                    <input
                      type="text"
                      value={reasonInput}
                      onChange={(e) => setReasonInput(e.target.value)}
                      placeholder="Причина (необязательно)"
                      className="rounded-xl border border-[#C6DDFB] bg-[#F6FAFF] px-3 py-2 text-xs font-medium text-[#0B2342] outline-none focus:border-[#1D6FE2]"
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleBalanceAction(selectedUser, 'add')}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#059669] px-2 text-xs font-extrabold text-white hover:bg-[#047857]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Выдать
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleBalanceAction(selectedUser, 'sub')}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#D97706] px-2 text-xs font-extrabold text-white hover:bg-[#B45309]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                      Списать
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleBalanceAction(selectedUser, 'set')}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#1D6FE2] px-2 text-xs font-extrabold text-white hover:bg-[#1558BD]"
                    >
                      Задать
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void handleToggleBan(selectedUser)}
                      className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-extrabold text-white ${
                        selectedUser.banned
                          ? 'bg-[#0B2342] hover:bg-[#153969]'
                          : 'bg-[#DC2626] hover:bg-[#B91C1C]'
                      }`}
                    >
                      <Ban className="h-3.5 w-3.5" />
                      {selectedUser.banned ? 'Разбан' : 'Бан'}
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#E4EEFC] overflow-hidden rounded-2xl border border-[#D4E3FA] bg-white">
                {users.length === 0 ? (
                  <p className="p-6 text-center text-xs font-medium text-[#506A8E]">
                    Пользователи пока не найдены.
                  </p>
                ) : (
                  users.map((u) => (
                    <button
                      key={u.telegramId}
                      type="button"
                      onClick={() => {
                        setSelectedUser(u);
                        setNotice(null);
                        setErrorMsg(null);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#F1F6FE]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-[#0B2342]">
                            {u.firstName}
                          </span>
                          {u.banned && (
                            <span className="rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[9px] font-extrabold text-[#DC2626]">
                              БАН
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] font-medium text-[#506A8E]">
                          {u.username || 'без @'} · ID {u.telegramId} · {u.gamesPlayed} игр
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="inline-flex items-center gap-1 text-xs font-extrabold text-[#92400E]">
                          <Star className="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                          {formatStars(u.stars)}
                        </p>
                        <p className="text-[10px] font-semibold text-[#506A8E]">
                          деп: {formatStars(u.totalDeposited)}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'payments' && (
            <div className="divide-y divide-[#E4EEFC] overflow-hidden rounded-2xl border border-[#D4E3FA] bg-white">
              {!overview || overview.recentPayments.length === 0 ? (
                <p className="p-6 text-center text-xs font-medium text-[#506A8E]">
                  Платежей пока нет.
                </p>
              ) : (
                overview.recentPayments.map((p) => (
                  <div key={p.payload} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-extrabold text-[#0B2342]">
                        {p.method === 'stars' ? '⭐ Telegram Stars' : '💎 TON'} · +{formatStars(p.amount)} ★
                      </p>
                      <p className="truncate text-[10px] font-medium text-[#506A8E]">
                        ID {p.telegramId || 'гость'} ·{' '}
                        {p.status === 'credited'
                          ? 'Зачислен'
                          : p.status === 'paid'
                            ? 'Оплачен'
                            : 'Ожидает'}
                        {p.comment ? ` · ${p.comment}` : ''}
                      </p>
                    </div>
                    {p.status === 'pending' && p.telegramId ? (
                      <button
                        type="button"
                        disabled={busyId === p.payload}
                        onClick={() => void handleApprovePayment(p.payload)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#059669] px-3 text-[11px] font-extrabold text-white hover:bg-[#047857]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Зачислить
                      </button>
                    ) : (
                      <span
                        className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                          p.status === 'credited'
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : 'bg-[#EEF4FC] text-[#506A8E]'
                        }`}
                      >
                        {p.status === 'credited' ? 'Готово' : p.status}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'logs' && (
            <div className="divide-y divide-[#E4EEFC] overflow-hidden rounded-2xl border border-[#D4E3FA] bg-white">
              {!overview || overview.logs.length === 0 ? (
                <p className="p-6 text-center text-xs font-medium text-[#506A8E]">
                  Журнал действий пуст.
                </p>
              ) : (
                overview.logs.map((l) => (
                  <div key={l.id} className="px-4 py-2.5 text-xs">
                    <p className="font-bold text-[#0B2342]">
                      {l.action}{' '}
                      {l.targetTelegramId ? (
                        <span className="text-[#1558BD]">→ ID {l.targetTelegramId}</span>
                      ) : null}
                    </p>
                    <p className="text-[11px] text-[#506A8E]">{l.detail}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
