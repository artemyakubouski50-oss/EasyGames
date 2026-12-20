import type { PlayerState, TelegramUserInfo } from '../types/game';

const STORAGE_KEY = 'easygames_state_v2';

interface TelegramWebApp {
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  isVersionAtLeast?: (version: string) => boolean;
  openInvoice?: (url: string, callback?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void) => void;
  openLink?: (url: string) => void;
  openTelegramLink?: (url: string) => void;
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
  };
  initData?: string;
  initDataUnsafe?: {
    user?: {
      id?: number;
      first_name?: string;
      username?: string;
    };
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramInitData(): string {
  if (typeof window === 'undefined') return '';
  return window.Telegram?.WebApp?.initData || '';
}

export function detectTelegramUser(): TelegramUserInfo {
  if (typeof window !== 'undefined') {
    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (tgUser?.first_name) {
      const idTail = tgUser.id ? String(tgUser.id).slice(-4) : '0000';
      return {
        id: tgUser.id,
        firstName: tgUser.first_name,
        username: tgUser.username ? `@${tgUser.username}` : undefined,
        walletLabel: `TG-${idTail}`,
      };
    }
  }
  return {
    firstName: 'Гость',
    walletLabel: 'EG-LOCAL',
  };
}

export function initTelegramWebApp(): void {
  if (typeof window === 'undefined') return;
  const tg = window.Telegram?.WebApp;
  if (!tg) return;
  try {
    tg.ready?.();
    tg.expand?.();
    if (tg.isVersionAtLeast?.('6.1')) {
      tg.setHeaderColor?.('#EFF6FF');
      tg.setBackgroundColor?.('#F1F6FE');
    }
  } catch {
    // non-Telegram browser environment
  }
}

export function triggerHaptic(type: 'light' | 'medium' | 'success' | 'error'): void {
  if (typeof window === 'undefined') return;
  const hf = window.Telegram?.WebApp?.HapticFeedback;
  if (!hf) return;
  try {
    if (type === 'success' || type === 'error') {
      hf.notificationOccurred?.(type);
    } else {
      hf.impactOccurred?.(type);
    }
  } catch {
    // ignore
  }
}

// No free starter stars: stars are valuable and topped up via Telegram Invoices or Crypto.
export function createInitialPlayerState(): PlayerState {
  return {
    stars: 0,
    totalWon: 0,
    totalWagered: 0,
    totalLost: 0,
    totalDeposited: 0,
    rakebackAccrued: 0,
    cashbackAccrued: 0,
    gamesPlayed: 0,
    casesOpened: 0,
    inventory: [],
    channelSubscribed: false,
    channelRewardClaimed: false,
    lastDailyCaseAt: null,
    history: [],
    soundEnabled: true,
    banned: false,
    banReason: null,
    isAdmin: false,
    user: detectTelegramUser(),
  };
}

export function loadPlayerState(): PlayerState {
  const fallback = createInitialPlayerState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    const detectedUser = detectTelegramUser();
    return {
      ...fallback,
      ...parsed,
      stars:
        typeof parsed.stars === 'number' && Number.isFinite(parsed.stars)
          ? Math.max(0, Math.round(parsed.stars))
          : 0,
      totalWagered: typeof parsed.totalWagered === 'number' ? Math.max(0, Math.round(parsed.totalWagered)) : 0,
      totalLost: typeof parsed.totalLost === 'number' ? Math.max(0, Math.round(parsed.totalLost)) : 0,
      totalDeposited: typeof parsed.totalDeposited === 'number' ? Math.max(0, Math.round(parsed.totalDeposited)) : 0,
      rakebackAccrued: typeof parsed.rakebackAccrued === 'number' ? Math.max(0, parsed.rakebackAccrued) : 0,
      cashbackAccrued: typeof parsed.cashbackAccrued === 'number' ? Math.max(0, parsed.cashbackAccrued) : 0,
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      channelSubscribed: Boolean(parsed.channelSubscribed),
      channelRewardClaimed: Boolean(parsed.channelRewardClaimed),
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [],
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      banned: Boolean(parsed.banned),
      banReason: typeof parsed.banReason === 'string' ? parsed.banReason : null,
      isAdmin: false, // ALWAYS verified by the server via Telegram initData HMAC
      user: detectedUser.id ? detectedUser : parsed.user || fallback.user,
    };
  } catch {
    return fallback;
  }
}

export function savePlayerState(state: PlayerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
