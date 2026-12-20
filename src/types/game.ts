export type NavTab = 'home' | 'cases' | 'leaders' | 'profile';

export type GameId =
  | 'upgrader'
  | 'rocket'
  | 'plinko'
  | 'giveaways'
  | 'giftdrop'
  | 'mineslot'
  | 'mines'
  | 'pepejump'
  | 'plane'
  | 'giftroad';

export interface GameCatalogItem {
  id: GameId;
  title: string;
  subtitle: string;
  section: 'top' | 'fast';
  image?: string;
  badge?: string;
  accentFrom: string;
  accentTo: string;
}

export interface GiftPrize {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  starsValue: number;
  icon: 'snowflake' | 'gift' | 'star' | 'crown' | 'diamond' | 'tree' | 'bell' | 'skate';
  weight: number;
}

export interface OwnedGift {
  uid: string;
  prizeId: string;
  name: string;
  rarity: GiftPrize['rarity'];
  starsValue: number;
  icon: GiftPrize['icon'];
  obtainedAt: number;
}

export interface CaseConfig {
  id: string;
  name: string;
  subtitle: string;
  price: number; // 0 = free daily
  isDaily?: boolean;
  accentFrom: string;
  accentTo: string;
  prizes: GiftPrize[];
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  rewardStars: number;
  actionType: 'daily' | 'play' | 'case' | 'link';
  targetUrl?: string;
}

export interface GiveawayItem {
  id: string;
  title: string;
  prizeLabel: string;
  starsPool: number;
  participants: number;
  endsInHours: number;
  entryFee: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  handle: string;
  stars: number;
  wins: number;
  isCurrentUser?: boolean;
}

export interface HistoryEntry {
  id: string;
  gameTitle: string;
  delta: number;
  detail: string;
  timestamp: number;
}

export interface TelegramUserInfo {
  id?: number;
  firstName: string;
  username?: string;
  walletLabel: string;
}

export interface PlayerState {
  stars: number;
  totalWon: number;
  gamesPlayed: number;
  casesOpened: number;
  inventory: OwnedGift[];
  completedTaskIds: string[];
  claimedCalendarDays: number[];
  joinedGiveawayIds: string[];
  lastDailyCaseAt: number | null;
  history: HistoryEntry[];
  soundEnabled: boolean;
  user: TelegramUserInfo;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isNewYear: boolean;
}
