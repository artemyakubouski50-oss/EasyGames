import type { CaseConfig, GameCatalogItem, GiftPrize } from '../types/game';

export const CHANNEL_URL = 'https://t.me/NewsEasyGames';
export const CHANNEL_USERNAME = '@NewsEasyGames';
export const CHANNEL_REWARD_STARS = 5;

export const TOP_GAMES: GameCatalogItem[] = [
  {
    id: 'upgrader',
    title: 'Апгрейдер',
    subtitle: 'NFT и подарки TG · ×2 = 47.5%',
    section: 'top',
    image: '/src/assets/images/card_upgrader_1797788396937.jpg',
    accentFrom: '#2F80ED',
    accentTo: '#0B3B8C',
  },
  {
    id: 'rocket',
    title: 'Ракетка',
    subtitle: 'Успей забрать иксы',
    section: 'top',
    image: '/src/assets/images/card_rocket_1797788395804.jpg',
    accentFrom: '#0C2D6B',
    accentTo: '#1D6FE2',
  },
  {
    id: 'plinko',
    title: 'Плинко',
    subtitle: 'До ×3.5 за бросок',
    section: 'top',
    image: '/src/assets/images/card_plinko_1797788398400.jpg',
    accentFrom: '#1270CC',
    accentTo: '#0A2C66',
  },
];

// No giveaways, no UFC, no PvP, no Pickaxe, no Plane, no Pepe Jump
export const FAST_GAMES: GameCatalogItem[] = [
  {
    id: 'giftdrop',
    title: 'Гифтопад',
    subtitle: 'Своя ставка от 10 ★',
    section: 'fast',
    image: '/src/assets/images/card_giftdrop_1797788397835.jpg',
    badge: 'NEW',
    accentFrom: '#1D4ED8',
    accentTo: '#0B1F4A',
  },
  {
    id: 'mineslot',
    title: 'MineSlot',
    subtitle: 'Слот 3×1 до ×8',
    section: 'fast',
    accentFrom: '#0EA5E9',
    accentTo: '#1E40AF',
  },
  {
    id: 'mines',
    title: 'Мины',
    subtitle: 'Собирай кристаллы',
    section: 'fast',
    image: '/src/assets/images/card_mines_1797788397140.jpg',
    accentFrom: '#1766C4',
    accentTo: '#0B254A',
  },
  {
    id: 'tower',
    title: 'Башня',
    subtitle: 'Подъём до ×2.79',
    section: 'fast',
    badge: '×2.79',
    accentFrom: '#0369A1',
    accentTo: '#0F2E61',
  },
  {
    id: 'giftroad',
    title: 'Дорога подарков',
    subtitle: 'Трасса до ×8.8',
    section: 'fast',
    badge: 'ХИТ',
    accentFrom: '#1D6FE2',
    accentTo: '#082047',
  },
];

// Real Telegram Gifts & NFT collectibles with base Stars prices
export const TELEGRAM_GIFTS_CATALOG: GiftPrize[] = [
  { id: 'tg-heart', name: 'Сердце TG', emoji: '❤️', icon: 'heart', rarity: 'common', starsValue: 15, weight: 40, category: 'telegram' },
  { id: 'tg-bear', name: 'Мишка TG', emoji: '🧸', icon: 'bear', rarity: 'common', starsValue: 15, weight: 40, category: 'telegram' },
  { id: 'tg-gift', name: 'Подарок TG', emoji: '🎁', icon: 'gift', rarity: 'common', starsValue: 25, weight: 32, category: 'telegram' },
  { id: 'tg-rose', name: 'Роза TG', emoji: '🌹', icon: 'rose', rarity: 'common', starsValue: 25, weight: 32, category: 'telegram' },
  { id: 'tg-cake', name: 'Тортик TG', emoji: '🎂', icon: 'cake', rarity: 'rare', starsValue: 50, weight: 20, category: 'telegram' },
  { id: 'tg-bouquet', name: 'Букет TG', emoji: '💐', icon: 'bouquet', rarity: 'rare', starsValue: 50, weight: 20, category: 'telegram' },
  { id: 'tg-rocket', name: 'Ракета TG', emoji: '🚀', icon: 'rocket', rarity: 'rare', starsValue: 50, weight: 18, category: 'telegram' },
  { id: 'tg-champagne', name: 'Шампанское', emoji: '🍾', icon: 'champagne', rarity: 'rare', starsValue: 50, weight: 18, category: 'telegram' },
  { id: 'tg-trophy', name: 'Кубок TG', emoji: '🏆', icon: 'trophy', rarity: 'epic', starsValue: 100, weight: 12, category: 'telegram' },
  { id: 'tg-ring', name: 'Кольцо TG', emoji: '💍', icon: 'ring', rarity: 'epic', starsValue: 100, weight: 12, category: 'telegram' },
  { id: 'tg-diamond', name: 'Бриллиант TG', emoji: '💎', icon: 'diamond', rarity: 'epic', starsValue: 100, weight: 10, category: 'telegram' },
  { id: 'nft-shard', name: 'Astral Shard', emoji: '🔮', icon: 'shard', rarity: 'epic', starsValue: 540, weight: 5, isNft: true, category: 'nft' },
  { id: 'nft-peach', name: 'Precious Peach', emoji: '🍑', icon: 'peach', rarity: 'epic', starsValue: 680, weight: 4, isNft: true, category: 'nft' },
  { id: 'nft-signet', name: 'Signet Ring', emoji: '💍', icon: 'ring', rarity: 'legendary', starsValue: 890, weight: 3, isNft: true, category: 'nft' },
  { id: 'nft-watch', name: 'Swiss Watch', emoji: '⌚', icon: 'watch', rarity: 'legendary', starsValue: 1250, weight: 2, isNft: true, category: 'nft' },
  { id: 'nft-cap', name: "Durov's Cap", emoji: '🧢', icon: 'cap', rarity: 'legendary', starsValue: 1850, weight: 1, isNft: true, category: 'nft' },
  { id: 'nft-pepe', name: 'Plush Pepe', emoji: '🐸', icon: 'pepe', rarity: 'legendary', starsValue: 2400, weight: 0.6, isNft: true, category: 'nft' },
];

export const GIFT_POOL: GiftPrize[] = TELEGRAM_GIFTS_CATALOG.slice(0, 11);

export const CASES_CATALOG: CaseConfig[] = [
  {
    id: 'daily-free',
    name: 'Ежедневный кейс',
    subtitle: 'Почти всегда 0 ★ · редко 1–3 ★',
    tag: 'FREE · 24ч',
    price: 0,
    isDaily: true,
    accentFrom: '#1D6FE2',
    accentTo: '#38BDF8',
    prizes: [
      { id: 'd-0', name: 'Пусто (0 ★)', emoji: '❄️', icon: 'snowflake', rarity: 'common', starsValue: 0, weight: 88, isStarsOnly: true, category: 'stars' },
      { id: 'd-1', name: '1 Звезда', emoji: '⭐', icon: 'star', rarity: 'rare', starsValue: 1, weight: 8, isStarsOnly: true, category: 'stars' },
      { id: 'd-2', name: '2 Звезды', emoji: '✨', icon: 'star', rarity: 'epic', starsValue: 2, weight: 3, isStarsOnly: true, category: 'stars' },
      { id: 'd-3', name: '3 Звезды', emoji: '🌟', icon: 'crown', rarity: 'legendary', starsValue: 3, weight: 1, isStarsOnly: true, category: 'stars' },
    ],
  },
  {
    id: 'tg-starter',
    name: 'Telegram Gifts',
    subtitle: 'Сердце, Мишка, Роза, Кольцо',
    tag: 'TG GIFTS',
    price: 35,
    accentFrom: '#0EA5E9',
    accentTo: '#1E40AF',
    prizes: [
      { id: 'tg-heart', name: 'Сердце TG', emoji: '❤️', icon: 'heart', rarity: 'common', starsValue: 15, weight: 34, category: 'telegram' },
      { id: 'tg-bear', name: 'Мишка TG', emoji: '🧸', icon: 'bear', rarity: 'common', starsValue: 15, weight: 32, category: 'telegram' },
      { id: 'tg-gift', name: 'Подарок TG', emoji: '🎁', icon: 'gift', rarity: 'common', starsValue: 25, weight: 16, category: 'telegram' },
      { id: 'tg-rose', name: 'Роза TG', emoji: '🌹', icon: 'rose', rarity: 'common', starsValue: 25, weight: 10, category: 'telegram' },
      { id: 'tg-cake', name: 'Тортик TG', emoji: '🎂', icon: 'cake', rarity: 'rare', starsValue: 50, weight: 5, category: 'telegram' },
      { id: 'tg-bouquet', name: 'Букет TG', emoji: '💐', icon: 'bouquet', rarity: 'rare', starsValue: 50, weight: 2, category: 'telegram' },
      { id: 'tg-ring', name: 'Кольцо TG', emoji: '💍', icon: 'ring', rarity: 'epic', starsValue: 100, weight: 1, category: 'telegram' },
    ],
  },
  {
    id: 'stars-lux',
    name: 'Звёздный Люкс',
    subtitle: 'Кубки, Бриллианты и звёзды',
    tag: 'STARS + TG',
    price: 110,
    accentFrom: '#1D4ED8',
    accentTo: '#0B2545',
    prizes: [
      { id: 'sl-rose', name: 'Роза TG', emoji: '🌹', icon: 'rose', rarity: 'common', starsValue: 25, weight: 34, category: 'telegram' },
      { id: 'sl-cake', name: 'Тортик TG', emoji: '🎂', icon: 'cake', rarity: 'rare', starsValue: 50, weight: 30, category: 'telegram' },
      { id: 'sl-rocket', name: 'Ракета TG', emoji: '🚀', icon: 'rocket', rarity: 'rare', starsValue: 50, weight: 16, category: 'telegram' },
      { id: 'sl-trophy', name: 'Кубок TG', emoji: '🏆', icon: 'trophy', rarity: 'epic', starsValue: 100, weight: 10, category: 'telegram' },
      { id: 'sl-diamond', name: 'Бриллиант TG', emoji: '💎', icon: 'diamond', rarity: 'epic', starsValue: 100, weight: 6, category: 'telegram' },
      { id: 'sl-250', name: '250 Звёзд', emoji: '🌟', icon: 'star', rarity: 'epic', starsValue: 250, weight: 2.8, isStarsOnly: true, category: 'stars' },
      { id: 'sl-shard', name: 'Astral Shard', emoji: '🔮', icon: 'shard', rarity: 'legendary', starsValue: 540, weight: 1.2, isNft: true, category: 'nft' },
    ],
  },
  {
    id: 'nft-collection',
    name: 'NFT Коллекция',
    subtitle: 'Plush Pepe, Durov Cap, Watch',
    tag: 'NFT DROP',
    price: 490,
    accentFrom: '#0B2E6B',
    accentTo: '#2563EB',
    prizes: [
      { id: 'nc-diamond', name: 'Бриллиант TG', emoji: '💎', icon: 'diamond', rarity: 'rare', starsValue: 100, weight: 46, category: 'telegram' },
      { id: 'nc-300', name: '300 Звёзд', emoji: '⭐', icon: 'star', rarity: 'rare', starsValue: 300, weight: 24, isStarsOnly: true, category: 'stars' },
      { id: 'nc-shard', name: 'Astral Shard', emoji: '🔮', icon: 'shard', rarity: 'epic', starsValue: 540, weight: 14, isNft: true, category: 'nft' },
      { id: 'nc-peach', name: 'Precious Peach', emoji: '🍑', icon: 'peach', rarity: 'epic', starsValue: 680, weight: 8, isNft: true, category: 'nft' },
      { id: 'nc-signet', name: 'Signet Ring', emoji: '💍', icon: 'ring', rarity: 'legendary', starsValue: 890, weight: 4, isNft: true, category: 'nft' },
      { id: 'nc-watch', name: 'Swiss Watch', emoji: '⌚', icon: 'watch', rarity: 'legendary', starsValue: 1250, weight: 2.5, isNft: true, category: 'nft' },
      { id: 'nc-cap', name: "Durov's Cap", emoji: '🧢', icon: 'cap', rarity: 'legendary', starsValue: 1850, weight: 1, isNft: true, category: 'nft' },
      { id: 'nc-pepe', name: 'Plush Pepe', emoji: '🐸', icon: 'pepe', rarity: 'legendary', starsValue: 2400, weight: 0.5, isNft: true, category: 'nft' },
    ],
  },
];
