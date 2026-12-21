import cardGiftDrop from '../assets/images/card_giftdrop_1797788397835.jpg';
import cardMines from '../assets/images/card_mines_1797788397140.jpg';
import cardPlinko from '../assets/images/card_plinko_1797788398400.jpg';
import cardRocket from '../assets/images/card_rocket_1797788395804.jpg';
import cardUpgrader from '../assets/images/card_upgrader_1797788396937.jpg';

// Generated glossy 3D collectible renders (ES-imported so Vite bundles them cleanly into dist/)
import nftCapImg from '../assets/images/nft_cap_1797844669226.jpg';
import nftPeachImg from '../assets/images/nft_peach_1797844669400.jpg';
import nftPepeImg from '../assets/images/nft_pepe_1797844668154.jpg';
import nftShardImg from '../assets/images/nft_shard_1797844670729.jpg';
import nftSignetImg from '../assets/images/nft_signet_1797844671062.jpg';
import nftWatchImg from '../assets/images/nft_watch_1797844669890.jpg';

import tgBearImg from '../assets/images/tg_bear_1797844693005.jpg';
import tgBouquetImg from '../assets/images/tg_bouquet_1797844694919.jpg';
import tgCakeImg from '../assets/images/tg_cake_1797844695562.jpg';
import tgChampagneImg from '../assets/images/tg_champagne_1797844720614.jpg';
import tgDiamondImg from '../assets/images/tg_diamond_1797844721855.jpg';
import tgGiftImg from '../assets/images/tg_gift_1797844693091.jpg';
import tgHeartImg from '../assets/images/tg_heart_1797844693973.jpg';
import tgRingImg from '../assets/images/tg_ring_1797844723068.jpg';
import tgRocketImg from '../assets/images/tg_rocket_1797844721209.jpg';
import tgRoseImg from '../assets/images/tg_rose_1797844695019.jpg';
import tgTrophyImg from '../assets/images/tg_trophy_1797844720319.jpg';

import type { CaseConfig, GameId, GiftIconName, GiftPrize } from '../types/game';

export const GAME_IMAGES = {
  upgrader: cardUpgrader,
  rocket: cardRocket,
  plinko: cardPlinko,
  giftdrop: cardGiftDrop,
  mines: cardMines,
} as const;

export const GIFT_IMAGES_BY_ID: Record<string, string> = {
  'tg-heart': tgHeartImg,
  'tg-bear': tgBearImg,
  'tg-gift': tgGiftImg,
  'tg-rose': tgRoseImg,
  'tg-cake': tgCakeImg,
  'tg-bouquet': tgBouquetImg,
  'tg-rocket': tgRocketImg,
  'tg-champagne': tgChampagneImg,
  'tg-trophy': tgTrophyImg,
  'tg-ring': tgRingImg,
  'tg-diamond': tgDiamondImg,
  'nft-shard': nftShardImg,
  'nft-peach': nftPeachImg,
  'nft-signet': nftSignetImg,
  'nft-watch': nftWatchImg,
  'nft-cap': nftCapImg,
  'nft-pepe': nftPepeImg,
};

export const GIFT_IMAGES_BY_ICON: Partial<Record<GiftIconName, string>> = {
  heart: tgHeartImg,
  bear: tgBearImg,
  gift: tgGiftImg,
  rose: tgRoseImg,
  cake: tgCakeImg,
  bouquet: tgBouquetImg,
  rocket: tgRocketImg,
  champagne: tgChampagneImg,
  trophy: tgTrophyImg,
  ring: tgRingImg,
  diamond: tgDiamondImg,
  shard: nftShardImg,
  peach: nftPeachImg,
  signet: nftSignetImg,
  watch: nftWatchImg,
  cap: nftCapImg,
  pepe: nftPepeImg,
};

export function resolveGiftImage(prize?: { id?: string; prizeId?: string; icon?: GiftIconName; image?: string }): string | undefined {
  if (!prize) return undefined;
  if (
    prize.image &&
    (prize.image.startsWith('data:') ||
      prize.image.startsWith('http') ||
      prize.image.startsWith('/assets/') ||
      prize.image.startsWith('/src/'))
  ) {
    return prize.image;
  }
  const byId = prize.id ? GIFT_IMAGES_BY_ID[prize.id] : undefined;
  if (byId) return byId;
  const byPrizeId = prize.prizeId ? GIFT_IMAGES_BY_ID[prize.prizeId] : undefined;
  if (byPrizeId) return byPrizeId;
  if (prize.icon && GIFT_IMAGES_BY_ICON[prize.icon]) return GIFT_IMAGES_BY_ICON[prize.icon];
  return undefined;
}

export interface GameCatalogItem {
  id: GameId;
  title: string;
  subtitle: string;
  section: 'best' | 'fast';
  badge?: string;
  multiplierBadge?: string;
  isNew?: boolean;
  image?: string;
  accent: string;
}

export const GAMES_CATALOG: GameCatalogItem[] = [
  {
    id: 'upgrader',
    title: 'Апгрейдер',
    subtitle: 'NFT и подарки TG · ×2 = 47.5%',
    section: 'best',
    image: GAME_IMAGES.upgrader,
    accent: '#2B7FFF',
  },
  {
    id: 'rocket',
    title: 'Ракетка',
    subtitle: 'Успей забрать иксы',
    section: 'best',
    image: GAME_IMAGES.rocket,
    accent: '#1877F2',
  },
  {
    id: 'plinko',
    title: 'Плинко',
    subtitle: 'До ×3.5 за бросок',
    section: 'best',
    image: GAME_IMAGES.plinko,
    accent: '#0EA5E9',
  },
  {
    id: 'giftdrop',
    title: 'Гифтопад',
    subtitle: 'Своя ставка от 10 ₽',
    section: 'fast',
    isNew: true,
    image: GAME_IMAGES.giftdrop,
    accent: '#2563EB',
  },
  {
    id: 'mineslot',
    title: 'MineSlot',
    subtitle: 'Слот 3×1 до ×8',
    section: 'fast',
    accent: '#0B3B8C',
  },
  {
    id: 'mines',
    title: 'Мины',
    subtitle: 'Собирай кристаллы',
    section: 'fast',
    image: GAME_IMAGES.mines,
    accent: '#1D4ED8',
  },
  {
    id: 'tower',
    title: 'Башня',
    subtitle: 'Подъём до ×2.79',
    section: 'fast',
    multiplierBadge: '×2.79',
    accent: '#0E48A8',
  },
  {
    id: 'giftroad',
    title: 'Дорога подарков',
    subtitle: 'Трасса до ×8.8',
    section: 'fast',
    badge: 'ХИТ',
    multiplierBadge: '×3.95',
    accent: '#1E3A8A',
  },
];

// All Telegram Gifts & NFT Gifts (prices in RUB, live TON conversion displayed everywhere)
export const ALL_TELEGRAM_GIFTS: GiftPrize[] = [
  { id: 'tg-heart', name: 'Сердце TG', rarity: 'common', priceRub: 30, icon: 'heart', emoji: '❤️', image: tgHeartImg, weight: 28, category: 'tg' },
  { id: 'tg-bear', name: 'Мишка TG', rarity: 'common', priceRub: 30, icon: 'bear', emoji: '🧸', image: tgBearImg, weight: 28, category: 'tg' },
  { id: 'tg-gift', name: 'Коробка TG', rarity: 'common', priceRub: 50, icon: 'gift', emoji: '🎁', image: tgGiftImg, weight: 22, category: 'tg' },
  { id: 'tg-rose', name: 'Роза TG', rarity: 'common', priceRub: 50, icon: 'rose', emoji: '🌹', image: tgRoseImg, weight: 22, category: 'tg' },
  { id: 'tg-cake', name: 'Тортик TG', rarity: 'rare', priceRub: 90, icon: 'cake', emoji: '🎂', image: tgCakeImg, weight: 16, category: 'tg' },
  { id: 'tg-bouquet', name: 'Букет TG', rarity: 'rare', priceRub: 90, icon: 'bouquet', emoji: '💐', image: tgBouquetImg, weight: 16, category: 'tg' },
  { id: 'tg-rocket', name: 'Ракета TG', rarity: 'rare', priceRub: 95, icon: 'rocket', emoji: '🚀', image: tgRocketImg, weight: 14, category: 'tg' },
  { id: 'tg-champagne', name: 'Шампанское TG', rarity: 'rare', priceRub: 100, icon: 'champagne', emoji: '🍾', image: tgChampagneImg, weight: 14, category: 'tg' },
  { id: 'tg-trophy', name: 'Кубок TG', rarity: 'epic', priceRub: 180, icon: 'trophy', emoji: '🏆', image: tgTrophyImg, weight: 9, category: 'tg' },
  { id: 'tg-ring', name: 'Кольцо TG', rarity: 'epic', priceRub: 190, icon: 'ring', emoji: '💍', image: tgRingImg, weight: 9, category: 'tg' },
  { id: 'tg-diamond', name: 'Бриллиант TG', rarity: 'epic', priceRub: 210, icon: 'diamond', emoji: '💎', image: tgDiamondImg, weight: 8, category: 'tg' },
  { id: 'nft-shard', name: 'Crystal Shard NFT', rarity: 'epic', priceRub: 540, icon: 'shard', emoji: '🔮', image: nftShardImg, weight: 5, isNft: true, category: 'nft' },
  { id: 'nft-peach', name: 'Glass Peach NFT', rarity: 'epic', priceRub: 950, icon: 'peach', emoji: '🍑', image: nftPeachImg, weight: 4, isNft: true, category: 'nft' },
  { id: 'nft-signet', name: 'Signet Ring NFT', rarity: 'legendary', priceRub: 1650, icon: 'signet', emoji: '💠', image: nftSignetImg, weight: 3, isNft: true, category: 'nft' },
  { id: 'nft-watch', name: 'Swiss Watch NFT', rarity: 'legendary', priceRub: 2450, icon: 'watch', emoji: '⌚', image: nftWatchImg, weight: 2, isNft: true, category: 'nft' },
  { id: 'nft-cap', name: 'Durov Cap NFT', rarity: 'legendary', priceRub: 3900, icon: 'cap', emoji: '🧢', image: nftCapImg, weight: 1.5, isNft: true, category: 'nft' },
  { id: 'nft-pepe', name: 'Plush Pepe NFT', rarity: 'legendary', priceRub: 6800, icon: 'pepe', emoji: '🐸', image: nftPepeImg, weight: 1, isNft: true, category: 'nft' },
];

export const CASES_CATALOG: CaseConfig[] = [
  {
    id: 'daily-free',
    name: 'Ежедневный',
    subtitle: 'Почти всегда 0 ₽, редко 2–6 ₽',
    tag: 'DAILY',
    priceRub: 0,
    isDaily: true,
    accentFrom: '#1D6FE2',
    accentTo: '#38BDF8',
    prizes: [
      { id: 'd-0', name: 'Пусто (0 ₽)', emoji: '❄️', icon: 'snowflake', rarity: 'common', priceRub: 0, weight: 88, isCashOnly: true, category: 'cash' },
      { id: 'd-1', name: '2 ₽', emoji: '₽', icon: 'star', rarity: 'rare', priceRub: 2, weight: 8, isCashOnly: true, category: 'cash' },
      { id: 'd-2', name: '4 ₽', emoji: '₽', icon: 'star', rarity: 'epic', priceRub: 4, weight: 3, isCashOnly: true, category: 'cash' },
      { id: 'd-3', name: '6 ₽', emoji: '₽', icon: 'crown', rarity: 'legendary', priceRub: 6, weight: 1, isCashOnly: true, category: 'cash' },
    ],
  },
  {
    id: 'tg-starter',
    name: 'Telegram Gifts',
    subtitle: 'Сердце, Мишка, Роза, Кольцо',
    tag: 'TG GIFTS',
    priceRub: 65,
    accentFrom: '#0EA5E9',
    accentTo: '#1E40AF',
    prizes: [
      { id: 'tg-heart', name: 'Сердце TG', emoji: '❤️', icon: 'heart', rarity: 'common', priceRub: 30, image: tgHeartImg, weight: 30, category: 'tg' },
      { id: 'tg-bear', name: 'Мишка TG', emoji: '🧸', icon: 'bear', rarity: 'common', priceRub: 30, image: tgBearImg, weight: 28, category: 'tg' },
      { id: 'tg-rose', name: 'Роза TG', emoji: '🌹', icon: 'rose', rarity: 'common', priceRub: 50, image: tgRoseImg, weight: 17, category: 'tg' },
      { id: 'tg-gift', name: 'Коробка TG', emoji: '🎁', icon: 'gift', rarity: 'common', priceRub: 50, image: tgGiftImg, weight: 12, category: 'tg' },
      { id: 'tg-cake', name: 'Тортик TG', emoji: '🎂', icon: 'cake', rarity: 'rare', priceRub: 90, image: tgCakeImg, weight: 7, category: 'tg' },
      { id: 'tg-trophy', name: 'Кубок TG', emoji: '🏆', icon: 'trophy', rarity: 'epic', priceRub: 180, image: tgTrophyImg, weight: 4, category: 'tg' },
      { id: 'tg-diamond', name: 'Бриллиант TG', emoji: '💎', icon: 'diamond', rarity: 'epic', priceRub: 210, image: tgDiamondImg, weight: 2, category: 'tg' },
    ],
  },
  {
    id: 'cash-vault',
    name: 'Рублёвый сейф',
    subtitle: 'Мгновенные выплаты на баланс ₽',
    tag: 'CASH ₽',
    priceRub: 120,
    accentFrom: '#2563EB',
    accentTo: '#0EA5E9',
    prizes: [
      { id: 'sv-30', name: '30 ₽', emoji: '₽', icon: 'snowflake', rarity: 'common', priceRub: 30, weight: 44, isCashOnly: true, category: 'cash' },
      { id: 'sv-75', name: '75 ₽', emoji: '₽', icon: 'bell', rarity: 'common', priceRub: 75, weight: 30, isCashOnly: true, category: 'cash' },
      { id: 'sv-150', name: '150 ₽', emoji: '₽', icon: 'star', rarity: 'rare', priceRub: 150, weight: 16, isCashOnly: true, category: 'cash' },
      { id: 'sv-320', name: '320 ₽', emoji: '₽', icon: 'crown', rarity: 'epic', priceRub: 320, weight: 8, isCashOnly: true, category: 'cash' },
      { id: 'sv-900', name: '900 ₽', emoji: '₽', icon: 'diamond', rarity: 'legendary', priceRub: 900, weight: 2, isCashOnly: true, category: 'cash' },
    ],
  },
  {
    id: 'nft-royalty',
    name: 'NFT Коллекция',
    subtitle: 'Shard, Watch, Durov Cap, Pepe',
    tag: 'NFT',
    priceRub: 480,
    accentFrom: '#0B3B8C',
    accentTo: '#3B82F6',
    prizes: [
      { id: 'tg-trophy', name: 'Кубок TG', emoji: '🏆', icon: 'trophy', rarity: 'common', priceRub: 180, image: tgTrophyImg, weight: 36, category: 'tg' },
      { id: 'tg-diamond', name: 'Бриллиант TG', emoji: '💎', icon: 'diamond', rarity: 'rare', priceRub: 210, image: tgDiamondImg, weight: 29, category: 'tg' },
      { id: 'nft-shard', name: 'Crystal Shard NFT', emoji: '🔮', icon: 'shard', rarity: 'epic', priceRub: 540, image: nftShardImg, weight: 19, isNft: true, category: 'nft' },
      { id: 'nft-peach', name: 'Glass Peach NFT', emoji: '🍑', icon: 'peach', rarity: 'epic', priceRub: 950, image: nftPeachImg, weight: 9, isNft: true, category: 'nft' },
      { id: 'nft-signet', name: 'Signet Ring NFT', emoji: '💠', icon: 'signet', rarity: 'legendary', priceRub: 1650, image: nftSignetImg, weight: 4, isNft: true, category: 'nft' },
      { id: 'nft-watch', name: 'Swiss Watch NFT', emoji: '⌚', icon: 'watch', rarity: 'legendary', priceRub: 2450, image: nftWatchImg, weight: 1.8, isNft: true, category: 'nft' },
      { id: 'nft-cap', name: 'Durov Cap NFT', emoji: '🧢', icon: 'cap', rarity: 'legendary', priceRub: 3900, image: nftCapImg, weight: 0.9, isNft: true, category: 'nft' },
      { id: 'nft-pepe', name: 'Plush Pepe NFT', emoji: '🐸', icon: 'pepe', rarity: 'legendary', priceRub: 6800, image: nftPepeImg, weight: 0.3, isNft: true, category: 'nft' },
    ],
  },
];

export const OFFICIAL_CHANNEL_URL = 'https://t.me/NewsEasyGames';
export const OFFICIAL_CHANNEL_HANDLE = '@NewsEasyGames';
export const OFFICIAL_BOT_HANDLE = '@EasyGameesBot';
