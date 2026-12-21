export type TabId = 'home' | 'cases' | 'leaders' | 'profile';

export type GameId =
  | 'upgrader'
  | 'rocket'
  | 'plinko'
  | 'giftdrop'
  | 'mineslot'
  | 'mines'
  | 'tower'
  | 'giftroad';

export type GiftRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type GiftIconName =
  | 'heart'
  | 'bear'
  | 'gift'
  | 'rose'
  | 'cake'
  | 'bouquet'
  | 'rocket'
  | 'champagne'
  | 'trophy'
  | 'ring'
  | 'diamond'
  | 'shard'
  | 'peach'
  | 'signet'
  | 'watch'
  | 'cap'
  | 'pepe'
  | 'star'
  | 'crown'
  | 'snowflake'
  | 'bell'
  | 'candy';

export interface GiftPrize {
  id: string;
  name: string;
  rarity: GiftRarity;
  priceRub: number;
  icon: GiftIconName;
  emoji: string;
  image?: string;
  weight: number;
  isCashOnly?: boolean;
  isNft?: boolean;
  category?: 'tg' | 'nft' | 'cash';
}

export interface OwnedGift {
  uid: string;
  prizeId: string;
  name: string;
  rarity: GiftRarity;
  priceRub: number;
  icon: GiftIconName;
  emoji: string;
  image?: string;
  isNft?: boolean;
  obtainedAt: number;
}

export interface CaseConfig {
  id: string;
  name: string;
  subtitle: string;
  tag: string;
  priceRub: number;
  isDaily?: boolean;
  accentFrom: string;
  accentTo: string;
  prizes: GiftPrize[];
}

export interface HistoryEntry {
  id: string;
  gameTitle: string;
  delta: number; // RUB delta
  detail: string;
  timestamp: number;
}

export interface TelegramUserSummary {
  id?: number;
  firstName: string;
  username?: string;
  walletLabel: string;
}

export interface CashbackSundayInfo {
  isSunday: boolean;
  claimedThisSunday: boolean;
  canClaim: boolean;
  msUntilNextSunday: number;
  nextSundayMs: number;
}

export interface PaymentItem {
  payload: string;
  telegramId?: number;
  method: 'ton';
  rubAmount: number;
  tonAmount: number;
  comment: string;
  senderWallet?: string;
  status: 'pending' | 'paid' | 'credited' | 'cancelled';
  txHash?: string;
  createdAt: number;
  paidAt?: number;
  creditedAt?: number;
}

export interface PlayerState {
  balanceRub: number;
  totalWon: number;
  totalWagered: number;
  totalLost: number;
  totalDeposited: number;
  totalDepositedTon: number;
  rakebackAccrued: number;
  cashbackAccrued: number;
  cashbackSunday: CashbackSundayInfo;
  tonWallet: string;
  gamesPlayed: number;
  casesOpened: number;
  inventory: OwnedGift[];
  history: HistoryEntry[];
  channelSubscribed: boolean;
  channelRewardClaimed: boolean;
  lastDailyCaseAt: number | null;
  soundEnabled: boolean;
  banned: boolean;
  banReason?: string;
  isAdmin: boolean;
  user: TelegramUserSummary;
}

export interface LeaderboardEntry {
  uid: string;
  telegramId?: number;
  displayName: string;
  handle: string;
  avatarInitial: string;
  balanceRub: number;
  totalWon: number;
  gamesPlayed: number;
  updatedAt: number;
  isCurrentUser: boolean;
}

export interface MarketRates {
  tonRubRate: number;
  tonUsdRate: number;
  updatedAt: number;
  source: 'live' | 'fallback';
  giftTrends: Record<string, number>;
}
