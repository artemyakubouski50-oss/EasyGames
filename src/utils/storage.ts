import { getSundayCashbackCountdown } from '../game/rules';
import type { PlayerState } from '../types/game';

const STORAGE_KEY = 'easygames_state_v3_rub';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready?: () => void;
        expand?: () => void;
        initData?: string;
        initDataUnsafe?: {
          user?: {
            id?: number;
            first_name?: string;
            username?: string;
          };
        };
        openLink?: (url: string) => void;
        openTelegramLink?: (url: string) => void;
        HapticFeedback?: {
          impactOccurred?: (style: 'light' | 'medium' | 'heavy') => void;
          notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
        };
      };
    };
  }
}

const INIT_DATA_SESSION_KEY = 'easygames_tg_init_data';

export function getTelegramInitData(): string {
  if (typeof window === 'undefined') return '';
  const direct = window.Telegram?.WebApp?.initData || '';
  if (direct.length > 10) {
    try {
      window.sessionStorage.setItem(INIT_DATA_SESSION_KEY, direct);
    } catch {
      // ignore storage errors
    }
    return direct;
  }

  // Fallback: Telegram often embeds #tgWebAppData=... in hash or search when launched inside WebView
  try {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const fromHash = hashParams.get('tgWebAppData');
    if (fromHash && fromHash.length > 10) {
      window.sessionStorage.setItem(INIT_DATA_SESSION_KEY, fromHash);
      return fromHash;
    }

    const searchParams = new URLSearchParams(window.location.search);
    const fromSearch = searchParams.get('tgWebAppData');
    if (fromSearch && fromSearch.length > 10) {
      window.sessionStorage.setItem(INIT_DATA_SESSION_KEY, fromSearch);
      return fromSearch;
    }

    const cached = window.sessionStorage.getItem(INIT_DATA_SESSION_KEY) || '';
    if (cached.length > 10) return cached;
  } catch {
    // ignore URL/storage errors
  }
  return '';
}

export function readTelegramUser(): PlayerState['user'] {
  try {
    const tgUser = typeof window !== 'undefined' ? window.Telegram?.WebApp?.initDataUnsafe?.user : undefined;
    if (tgUser && typeof tgUser.id === 'number') {
      const firstName = (tgUser.first_name || 'Игрок').trim().slice(0, 80);
      const username = tgUser.username
        ? (tgUser.username.startsWith('@') ? tgUser.username : `@${tgUser.username}`)
        : undefined;
      return {
        id: tgUser.id,
        firstName,
        username,
        walletLabel: `TG ID ${tgUser.id}`,
      };
    }

    // Fallback: parse user JSON directly out of URL tgWebAppData if available
    const initData = getTelegramInitData();
    if (initData) {
      const parsed = new URLSearchParams(initData).get('user');
      if (parsed) {
        const u = JSON.parse(parsed) as { id?: number; first_name?: string; username?: string };
        if (typeof u.id === 'number' && u.id > 0) {
          return {
            id: u.id,
            firstName: (u.first_name || 'Игрок').trim().slice(0, 80),
            username: u.username
              ? (u.username.startsWith('@') ? u.username : `@${u.username}`)
              : undefined,
            walletLabel: `TG ID ${u.id}`,
          };
        }
      }
    }
  } catch {
    // Ignore SDK errors outside Telegram WebView
  }
  return {
    firstName: 'Telegram-аккаунт',
    walletLabel: 'Откройте в @EasyGameesBot',
  };
}

export function createInitialPlayerState(): PlayerState {
  const sunday = getSundayCashbackCountdown();
  const user = readTelegramUser();
  return {
    balanceRub: 0,
    totalWon: 0,
    totalWagered: 0,
    totalLost: 0,
    totalDeposited: 0,
    totalDepositedTon: 0,
    rakebackAccrued: 0,
    cashbackAccrued: 0,
    cashbackSunday: {
      isSunday: sunday.isSunday,
      claimedThisSunday: false,
      canClaim: false,
      msUntilNextSunday: sunday.msUntilNextSunday,
      nextSundayMs: Date.now() + sunday.msUntilNextSunday,
    },
    tonWallet: '',
    gamesPlayed: 0,
    casesOpened: 0,
    inventory: [],
    history: [],
    channelSubscribed: false,
    channelRewardClaimed: false,
    lastDailyCaseAt: null,
    soundEnabled: true,
    banned: false,
    isAdmin: user.id === 8424948291,
    user,
  };
}

export function loadPlayerState(): PlayerState {
  const fallback = createInitialPlayerState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    const tgUser = readTelegramUser();
    return {
      ...fallback,
      ...parsed,
      balanceRub: typeof parsed.balanceRub === 'number' && Number.isFinite(parsed.balanceRub) ? parsed.balanceRub : 0,
      tonWallet: typeof parsed.tonWallet === 'string' ? parsed.tonWallet : '',
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      user: tgUser.id ? tgUser : fallback.user,
    };
  } catch {
    return fallback;
  }
}

export function savePlayerState(state: PlayerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        soundEnabled: state.soundEnabled,
        tonWallet: state.tonWallet,
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function triggerHaptic(type: 'light' | 'medium' | 'success' | 'error' = 'light'): void {
  try {
    const haptic = window.Telegram?.WebApp?.HapticFeedback;
    if (!haptic) return;
    if (type === 'success' || type === 'error') {
      haptic.notificationOccurred?.(type);
    } else {
      haptic.impactOccurred?.(type);
    }
  } catch {
    // ignore haptic errors
  }
}

export function initTelegramWebApp(): void {
  try {
    window.Telegram?.WebApp?.ready?.();
    window.Telegram?.WebApp?.expand?.();
  } catch {
    // ignore outside Telegram
  }
}

export function openExternalLink(url: string): void {
  try {
    const tg = window.Telegram?.WebApp;
    if (url.startsWith('https://t.me/') && tg?.openTelegramLink) {
      tg.openTelegramLink(url);
      return;
    }
    if (tg?.openLink) {
      tg.openLink(url);
      return;
    }
  } catch {
    // fallback below
  }
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
