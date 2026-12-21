import type { LeaderboardEntry, OwnedGift, PaymentItem, PlayerState } from '../types/game';
import { getTelegramInitData } from '../utils/storage';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function resolveApiUrl(apiPath: string): string {
  return `${API_BASE}${apiPath}`;
}

function getHeaders(): HeadersInit {
  const initData = getTelegramInitData();
  return {
    'Content-Type': 'application/json',
    ...(initData ? { 'X-Telegram-Init-Data': initData } : {}),
  };
}

async function apiRequest<T>(apiPath: string, options: RequestInit = {}): Promise<T> {
  const resp = await fetch(resolveApiUrl(apiPath), {
    ...options,
    headers: {
      ...getHeaders(),
      ...(options.headers || {}),
    },
  });
  const text = await resp.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    if (!resp.ok || text.trim().startsWith('<!doctype') || text.trim().startsWith('<html')) {
      throw new Error(
        'Сервер API не подключён на этом домене. Запустите полный сервер (server.ts) или укажите VITE_API_URL.'
      );
    }
    throw new Error('Сервер вернул некорректный ответ.');
  }
  if (!resp.ok) {
    throw new Error(String(json.error || `Ошибка сервера (${resp.status})`));
  }
  return json as T;
}

export interface MeResponse {
  authenticated: boolean;
  botConfigured?: boolean;
  tonAddress?: string;
  profile?: PlayerState;
  payments?: PaymentItem[];
}

export async function fetchMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/me');
}

export async function saveTonWalletApi(tonWallet: string): Promise<{ ok: boolean; profile: PlayerState }> {
  return apiRequest('/api/me/wallet', {
    method: 'POST',
    body: JSON.stringify({ tonWallet }),
  });
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const res = await apiRequest<{ rows: LeaderboardEntry[] }>('/api/leaderboard');
  return Array.isArray(res.rows) ? res.rows : [];
}

export async function applyServerResult(
  gameTitle: string,
  delta: number,
  detail: string
): Promise<PlayerState> {
  const res = await apiRequest<{ ok: boolean; profile: PlayerState }>('/api/me/apply-result', {
    method: 'POST',
    body: JSON.stringify({ gameTitle, delta, detail }),
  });
  return res.profile;
}

export async function addServerGift(gift: OwnedGift): Promise<PlayerState> {
  const res = await apiRequest<{ ok: boolean; profile: PlayerState }>('/api/me/inventory/add', {
    method: 'POST',
    body: JSON.stringify({ gift }),
  });
  return res.profile;
}

export async function sellServerGift(uid: string): Promise<{ soldValue: number; profile: PlayerState }> {
  return apiRequest('/api/me/inventory/sell', {
    method: 'POST',
    body: JSON.stringify({ uid }),
  });
}

export async function openServerDailyCase(): Promise<{
  prizeId: string;
  rubReward: number;
  name: string;
  profile: PlayerState;
}> {
  return apiRequest('/api/me/open-daily', { method: 'POST' });
}

export async function saveServerSound(soundEnabled: boolean): Promise<void> {
  await apiRequest('/api/me/sound', {
    method: 'POST',
    body: JSON.stringify({ soundEnabled }),
  });
}

export async function claimServerRakeback(): Promise<{ claimed: number; profile: PlayerState }> {
  return apiRequest('/api/me/claim-rakeback', { method: 'POST' });
}

export async function claimServerCashback(): Promise<{ claimed: number; profile: PlayerState }> {
  return apiRequest('/api/me/claim-cashback', { method: 'POST' });
}

export async function checkServerSubscription(): Promise<{
  subscribed: boolean;
  rewardRub: number;
  channel: string;
  profile: PlayerState;
}> {
  return apiRequest('/api/telegram/check-subscription', { method: 'POST' });
}

export async function createTonDepositIntent(params: {
  tonAmount?: number;
  rubAmount?: number;
  senderWallet?: string;
}): Promise<{
  configured: boolean;
  payload: string;
  address: string;
  tonAmount: number;
  nanoTon: string;
  rubAmount: number;
  tonRubRate: number;
  comment: string;
  tonkeeperUrl: string;
  walletUrl: string;
}> {
  return apiRequest('/api/payments/ton-intent', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function checkTonDepositStatus(payload: string): Promise<{
  found: boolean;
  paid: boolean;
  newlyCredited?: boolean;
  rubAmount?: number;
  tonAmount?: number;
  txHash?: string;
  message?: string;
  error?: string;
  profile?: PlayerState;
}> {
  return apiRequest(`/api/payments/ton-check/${encodeURIComponent(payload)}`, {
    method: 'POST',
  });
}

// ============================================================================
// Admin API (strictly verified on server for Telegram ID 8424948291)
// ============================================================================
export interface AdminOverviewUser {
  telegramId: number;
  firstName: string;
  username: string;
  tonWallet: string;
  balanceRub: number;
  totalDeposited: number;
  totalDepositedTon: number;
  totalWagered: number;
  totalWon: number;
  rakebackAccrued: number;
  cashbackAccrued: number;
  gamesPlayed: number;
  casesOpened: number;
  inventoryCount: number;
  channelSubscribed?: boolean;
  banned: boolean;
  banReason: string;
  createdAt?: number;
  lastSeenAt: number;
}

export interface AdminOverviewResponse {
  adminId: number;
  tonAddress: string;
  totals: {
    users: number;
    banned: number;
    walletsLinked: number;
    totalBalanceRub: number;
    totalDepositedRub: number;
    totalDepositedTon: number;
    totalWageredRub: number;
    totalWonRub: number;
  };
  users: AdminOverviewUser[];
  payments: PaymentItem[];
  logs: {
    id: string;
    adminId: number;
    targetTelegramId?: number;
    action: string;
    detail: string;
    timestamp: number;
  }[];
}

export async function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  return apiRequest<AdminOverviewResponse>('/api/admin/overview');
}

export async function adminUpdateBalance(
  telegramId: number,
  mode: 'add' | 'sub' | 'set',
  amount: number,
  note: string
): Promise<{ ok: boolean; balanceRub: number }> {
  return apiRequest(`/api/admin/users/${telegramId}/balance`, {
    method: 'POST',
    body: JSON.stringify({ mode, amount, note }),
  });
}

export async function adminSetBan(
  telegramId: number,
  banned: boolean,
  reason: string
): Promise<{ ok: boolean; banned: boolean }> {
  return apiRequest(`/api/admin/users/${telegramId}/ban`, {
    method: 'POST',
    body: JSON.stringify({ banned, reason }),
  });
}

export async function adminCreditPayment(payload: string): Promise<{ ok: boolean }> {
  return apiRequest(`/api/admin/payments/${encodeURIComponent(payload)}/credit`, {
    method: 'POST',
  });
}
