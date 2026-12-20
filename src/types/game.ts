export type NavTab = 'home' | 'cases' | 'leaders' | 'profile';

export type GameId =
  | 'upgrader'
  | 'rocket'
  | 'plinko'
  | 'giftdrop'
  | 'mineslot'
  | 'mines'
  | 'tower'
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

export type GiftIconName =
  | 'heart'
  | 'bear'
  | 'rose'
  | 'cake'
  | 'bouquet'
  | 'rocket'
  | 'trophy'
  | 'ring'
  | 'diamond'
  | 'gift'
  | 'star'
  | 'crown'
  | 'pepe'
  | 'cap'
  | 'watch'
  | 'peach'
  | 'shard'
  | 'champagne'
  | 'snowflake'
  | 'bell'
  | 'tree'
  | 'skate';

export interface GiftPrize {
  id: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  starsValue: number;
  icon: GiftIconName;
  emoji: string;
  weight: number;
  isNft?: boolean;
  isStarsOnly?: boolean;
  category?: 'telegram' | 'nft' | 'stars';
}

export interface OwnedGift {
  uid: string;
  prizeId: string;
  name: string;
  rarity: GiftPrize['rarity'];
  starsValue: number;
  icon: GiftIconName;
  emoji: string;
  isNft?: boolean;
  obtainedAt: number;
}

export interface CaseConfig {
  id: string;
  name: string;
  subtitle: string;
  price: number; // 0 = free daily
  isDaily?: boolean;
  tag?: string;
  accentFrom: string;
  accentTo: string;
  prizes: GiftPrize[];
}

export interface MarketRates {
  starsRubRate: number;
  tonRubRate: number;
  tonUsdRate: number;
  updatedAt: number;
  source: 'live' | 'fallback';
  giftTrends: Record<string, number>; // % 24h drift for live tracking feel
}

export interface LeaderboardEntry {
  uid: string;
  telegramId?: number;
  displayName: string;
  handle: string;
  avatarInitial: string;
  stars: number;
  totalWon: number;
  gamesPlayed: number;
  updatedAt: number;
  isCurrentUser?: boolean;
}

export interface PaymentItem {
  payload: string;
  telegramId?: number;
  method: 'stars' | 'ton';
  amount: number;
  tonAmount?: number;
  rubAmount?: number;
  comment?: string;
  status: 'pending' | 'paid' | 'credited' | 'cancelled';
  createdAt: number;
  paidAt?: number;
  creditedAt?: number;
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
  totalWagered: number;
  totalLost: number;
  totalDeposited: number;
  rakebackAccrued: number;
  cashbackAccrued: number;
  gamesPlayed: number;
  casesOpened: number;
  inventory: OwnedGift[];
  channelSubscribed: boolean;
  channelRewardClaimed: boolean;
  lastDailyCaseAt: number | null;
  history: HistoryEntry[];
  soundEnabled: boolean;
  banned?: boolean;
  banReason?: string | null;
  isAdmin?: boolean;
  user: TelegramUserInfo;
}
