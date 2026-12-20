import type { PlayerState, TelegramUserInfo } from '../types/game';

const STORAGE_KEY = 'easygames_state_v1';

interface TelegramWebApp {
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  isVersionAtLeast?: (version: string) => boolean;
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
  };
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

export function detectTelegramUser(): TelegramUserInfo {
  if (typeof window !== 'undefined') {
    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (tgUser?.first_name) {
      const idTail = tgUser.id ? String(tgUser.id).slice(-4) : '2027';
      return {
        id: tgUser.id,
        firstName: tgUser.first_name,
        username: tgUser.username ? `@${tgUser.username}` : undefined,
        walletLabel: `EG...${idTail}`,
      };
    }
  }
  return {
    firstName: 'Игрок EasyGames',
    username: '@easy_player',
    walletLabel: 'EG27...TxyN',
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

export function createInitialPlayerState(): PlayerState {
  return {
    stars: 500,
    totalWon: 0,
    gamesPlayed: 0,
    casesOpened: 0,
    inventory: [
      {
        uid: 'starter-gift-1',
        prizeId: 'snow-1',
        name: 'Снежинка приветствия',
        rarity: 'common',
        starsValue: 25,
        icon: 'snowflake',
        obtainedAt: Date.now(),
      },
    ],
    completedTaskIds: [],
    claimedCalendarDays: [],
    joinedGiveawayIds: [],
    lastDailyCaseAt: null,
    history: [],
    soundEnabled: true,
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
      stars: typeof parsed.stars === 'number' && Number.isFinite(parsed.stars) ? Math.max(0, Math.round(parsed.stars)) : fallback.stars,
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : fallback.inventory,
      completedTaskIds: Array.isArray(parsed.completedTaskIds) ? parsed.completedTaskIds : [],
      claimedCalendarDays: Array.isArray(parsed.claimedCalendarDays) ? parsed.claimedCalendarDays : [],
      joinedGiveawayIds: Array.isArray(parsed.joinedGiveawayIds) ? parsed.joinedGiveawayIds : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 20) : [],
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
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
