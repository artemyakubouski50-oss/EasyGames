import type { LeaderboardEntry, PaymentItem, PlayerState } from '../types/game';
import { getTelegramInitData } from '../utils/storage';

function buildHeaders(includeJson = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  const initData = getTelegramInitData();
  if (initData) {
    headers['X-Telegram-Init-Data'] = initData;
  }
  return headers;
}

export async function safeJsonFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  try {
    const resp = await fetch(url, {
      ...options,
      headers: {
        ...buildHeaders(Boolean(options.body)),
        ...(options.headers || {}),
      },
    });
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        status: resp.status,
        data: null,
        error: 'Сервер API недоступен. Убедитесь, что приложение запущено с бэкендом.',
      };
    }
    const json = (await resp.json()) as T & { error?: string };
    return {
      ok: resp.ok,
      status: resp.status,
      data: json,
      error: !resp.ok ? json.error || `Ошибка сервера (${resp.status})` : undefined,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: 'Нет соединения с сервером.',
    };
  }
}

export interface MeResponse {
  authenticated: boolean;
  profile?: PlayerState;
  payments?: PaymentItem[];
}

export async function fetchMe() {
  return safeJsonFetch<MeResponse>('/api/me');
}

export async function fetchLeaderboard() {
  return safeJsonFetch<{ rows: LeaderboardEntry[] }>('/api/leaderboard');
}

export async function postGameEvent(payload: {
  gameTitle: string;
  delta: number;
  detail: string;
  isBet?: boolean;
}) {
  return safeJsonFetch<{ ok: boolean; profile?: PlayerState }>('/api/me/event', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function claimRakebackApi() {
  return safeJsonFetch<{ ok: boolean; claimed?: number; profile?: PlayerState }>(
    '/api/me/claim-rakeback',
    { method: 'POST' }
  );
}

export async function claimCashbackApi() {
  return safeJsonFetch<{ ok: boolean; claimed?: number; profile?: PlayerState }>(
    '/api/me/claim-cashback',
    { method: 'POST' }
  );
}
