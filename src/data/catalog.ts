import type {
  CaseConfig,
  GameCatalogItem,
  GiftPrize,
  GiveawayItem,
  LeaderboardEntry,
  TaskItem,
} from '../types/game';

export const SNOW_GLOBE_IMAGE = '/src/assets/images/newyear_snowglobe_1797788396550.jpg';

export const TOP_GAMES: GameCatalogItem[] = [
  {
    id: 'upgrader',
    title: 'Апгрейдер',
    subtitle: 'Умножь приз до ×10',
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

// Strictly excludes UFC, PvP with players, Pickaxe (Кирка), Plane (Самолётик), and Pepe Jump
export const FAST_GAMES: GameCatalogItem[] = [
  {
    id: 'giveaways',
    title: 'Розыгрыши',
    subtitle: '6 активных',
    section: 'fast',
    badge: '6 активных',
    accentFrom: '#1E3A8A',
    accentTo: '#0F172A',
  },
  {
    id: 'giftdrop',
    title: 'Гифтопад',
    subtitle: 'Мгновенные подарки',
    section: 'fast',
    image: '/src/assets/images/card_giftdrop_1797788397835.jpg',
    badge: 'NEW',
    accentFrom: '#1D4ED8',
    accentTo: '#0B1F4A',
  },
  {
    id: 'mineslot',
    title: 'MineSlot',
    subtitle: 'Слот 3×1 до ×7',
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
    subtitle: 'Подъём до ×2.18',
    section: 'fast',
    badge: '×2.18',
    accentFrom: '#0369A1',
    accentTo: '#0F2E61',
  },
  {
    id: 'giftroad',
    title: 'Дорога подарков',
    subtitle: 'Перейди трассу до ×8.4',
    section: 'fast',
    badge: 'ХИТ',
    accentFrom: '#1D6FE2',
    accentTo: '#082047',
  },
];

export const ALL_GAMES: GameCatalogItem[] = [...TOP_GAMES, ...FAST_GAMES];

// Tighter drop rates favoring common gifts
export const GIFT_POOL: GiftPrize[] = [
  { id: 'snow-1', name: 'Снежинка', rarity: 'common', starsValue: 20, icon: 'snowflake', weight: 58 },
  { id: 'bell-1', name: 'Зимний колокольчик', rarity: 'common', starsValue: 30, icon: 'bell', weight: 40 },
  { id: 'skate-1', name: 'Коньки 2027', rarity: 'common', starsValue: 45, icon: 'skate', weight: 24 },
  { id: 'tree-1', name: 'Голубая ёлочка', rarity: 'rare', starsValue: 75, icon: 'tree', weight: 10 },
  { id: 'gift-1', name: 'Сапфировый подарок', rarity: 'rare', starsValue: 130, icon: 'gift', weight: 5 },
  { id: 'star-1', name: 'Северная звезда', rarity: 'epic', starsValue: 240, icon: 'star', weight: 2 },
  { id: 'diamond-1', name: 'Ледяной бриллиант', rarity: 'epic', starsValue: 420, icon: 'diamond', weight: 0.8 },
  { id: 'crown-1', name: 'Корона Нового года', rarity: 'legendary', starsValue: 900, icon: 'crown', weight: 0.25 },
];

export const CASES_CATALOG: CaseConfig[] = [
  {
    id: 'daily-free',
    name: 'Ежедневный кейс',
    subtitle: 'Бесплатно каждые 24 часа',
    price: 0,
    isDaily: true,
    accentFrom: '#1D6FE2',
    accentTo: '#38BDF8',
    prizes: [
      { id: 'd-snow', name: 'Снежинка удачи', rarity: 'common', starsValue: 20, icon: 'snowflake', weight: 62 },
      { id: 'd-bell', name: 'Серебряный бубенец', rarity: 'common', starsValue: 35, icon: 'bell', weight: 26 },
      { id: 'd-tree', name: 'Морозная ель', rarity: 'rare', starsValue: 70, icon: 'tree', weight: 8 },
      { id: 'd-gift', name: 'Новогодний бокс', rarity: 'rare', starsValue: 120, icon: 'gift', weight: 3 },
      { id: 'd-star', name: 'Синяя звезда', rarity: 'epic', starsValue: 240, icon: 'star', weight: 0.8 },
      { id: 'd-crown', name: 'Зимняя корона', rarity: 'legendary', starsValue: 650, icon: 'crown', weight: 0.2 },
    ],
  },
  {
    id: 'frost-box',
    name: 'Снежный кейс',
    subtitle: 'Звёзды и зимние подарки',
    price: 120,
    accentFrom: '#0EA5E9',
    accentTo: '#1E40AF',
    prizes: [
      { id: 'f-bell', name: 'Серебряный бубенец', rarity: 'common', starsValue: 40, icon: 'bell', weight: 52 },
      { id: 'f-skate', name: 'Серебряные коньки', rarity: 'common', starsValue: 65, icon: 'skate', weight: 30 },
      { id: 'f-tree', name: 'Морозная ель', rarity: 'rare', starsValue: 110, icon: 'tree', weight: 12 },
      { id: 'f-gift', name: 'Ледяной подарок', rarity: 'rare', starsValue: 165, icon: 'gift', weight: 4 },
      { id: 'f-diamond', name: 'Аква-бриллиант', rarity: 'epic', starsValue: 360, icon: 'diamond', weight: 1.5 },
      { id: 'f-crown', name: 'Корона севера', rarity: 'legendary', starsValue: 850, icon: 'crown', weight: 0.5 },
    ],
  },
  {
    id: 'sapphire-gift',
    name: 'Сапфировый кейс',
    subtitle: 'Редкие подарки и звёзды',
    price: 280,
    accentFrom: '#1D4ED8',
    accentTo: '#0B2545',
    prizes: [
      { id: 's-tree', name: 'Хрустальная ель', rarity: 'rare', starsValue: 110, icon: 'tree', weight: 50 },
      { id: 's-gift', name: 'Сапфировый бокс', rarity: 'rare', starsValue: 190, icon: 'gift', weight: 32 },
      { id: 's-star', name: 'Полярная звезда', rarity: 'epic', starsValue: 340, icon: 'star', weight: 12 },
      { id: 's-diamond', name: 'Кристалл 2027', rarity: 'epic', starsValue: 560, icon: 'diamond', weight: 4.5 },
      { id: 's-crown', name: 'Корона императора', rarity: 'legendary', starsValue: 1250, icon: 'crown', weight: 1.5 },
    ],
  },
  {
    id: 'royal-2027',
    name: 'Королевский 2027',
    subtitle: 'Коллекция элитных подарков',
    price: 550,
    accentFrom: '#0B2E6B',
    accentTo: '#2563EB',
    prizes: [
      { id: 'r-gift', name: 'Царский подарок', rarity: 'rare', starsValue: 220, icon: 'gift', weight: 54 },
      { id: 'r-star', name: 'Звезда полуночи', rarity: 'epic', starsValue: 410, icon: 'star', weight: 28 },
      { id: 'r-diamond', name: 'Сияющий бриллиант', rarity: 'epic', starsValue: 740, icon: 'diamond', weight: 13 },
      { id: 'r-crown', name: 'Новогодняя корона', rarity: 'legendary', starsValue: 1900, icon: 'crown', weight: 5 },
    ],
  },
];

export const INITIAL_TASKS: TaskItem[] = [
  {
    id: 'task-daily-login',
    title: 'Ежедневный вход в EasyGames',
    description: 'Забери стартовый новогодний бонус на баланс',
    rewardStars: 50,
    actionType: 'daily',
  },
  {
    id: 'task-first-case',
    title: 'Открой бесплатный кейс',
    description: 'Зайди в раздел «Кейсы» и крути ежедневный бокс',
    rewardStars: 75,
    actionType: 'case',
  },
  {
    id: 'task-play-game',
    title: 'Сыграй в любую мини-игру',
    description: 'Запусти Ракетку, Мины, Башню или Дорогу подарков',
    rewardStars: 100,
    actionType: 'play',
  },
  {
    id: 'task-subscribe',
    title: 'Подпишись на канал EasyGames',
    description: 'Новости розыгрышей и зимних промокодов',
    rewardStars: 120,
    actionType: 'link',
    targetUrl: 'https://t.me/NewsEasyGames',
  },
];

export const GIVEAWAYS_LIST: GiveawayItem[] = [
  {
    id: 'gw-1',
    title: 'Большой новогодний пул 2027',
    prizeLabel: '200 подарков',
    starsPool: 25000,
    participants: 1842,
    endsInHours: 11,
    entryFee: 0,
  },
  {
    id: 'gw-2',
    title: 'Сапфировый бриллиант',
    prizeLabel: 'Редкий подарок',
    starsPool: 5000,
    participants: 614,
    endsInHours: 6,
    entryFee: 0,
  },
  {
    id: 'gw-3',
    title: 'Зимний спринт звёзд',
    prizeLabel: '1 500 звёзд',
    starsPool: 1500,
    participants: 329,
    endsInHours: 4,
    entryFee: 10,
  },
  {
    id: 'gw-4',
    title: 'Снежный экспресс',
    prizeLabel: '500 звёзд',
    starsPool: 500,
    participants: 198,
    endsInHours: 2,
    entryFee: 0,
  },
  {
    id: 'gw-5',
    title: 'Корона полночи',
    prizeLabel: 'Легендарный приз',
    starsPool: 12000,
    participants: 905,
    endsInHours: 18,
    entryFee: 25,
  },
  {
    id: 'gw-6',
    title: 'Ночной подарок EasyGames',
    prizeLabel: '3 000 звёзд',
    starsPool: 3000,
    participants: 447,
    endsInHours: 9,
    entryFee: 0,
  },
];

export const INITIAL_LEADERBOARD: LeaderboardEntry[] = [
  { id: 'lb-1', name: 'Алексей М.', handle: '@frost_alex', stars: 18450, wins: 142 },
  { id: 'lb-2', name: 'Мария К.', handle: '@snow_masha', stars: 15200, wins: 118 },
  { id: 'lb-3', name: 'Даниил В.', handle: '@ice_dan', stars: 12940, wins: 96 },
  { id: 'lb-4', name: 'София Л.', handle: '@blue_star', stars: 9810, wins: 84 },
  { id: 'lb-5', name: 'Никита С.', handle: '@nik_2027', stars: 8420, wins: 71 },
  { id: 'lb-6', name: 'Алина П.', handle: '@winter_ali', stars: 6790, wins: 63 },
  { id: 'lb-7', name: 'Егор Т.', handle: '@egor_easy', stars: 5340, wins: 49 },
  { id: 'lb-8', name: 'Виктория Р.', handle: '@viki_gift', stars: 4120, wins: 38 },
];

export const CALENDAR_REWARDS = [
  { day: 1, stars: 30, label: 'Снежинка' },
  { day: 2, stars: 45, label: 'Бубенец' },
  { day: 3, stars: 60, label: 'Коньки' },
  { day: 4, stars: 75, label: 'Гирлянда' },
  { day: 5, stars: 100, label: 'Ёлочка' },
  { day: 6, stars: 125, label: 'Сапфир' },
  { day: 7, stars: 160, label: 'Подарок' },
  { day: 8, stars: 200, label: 'Звезда' },
  { day: 9, stars: 250, label: 'Кристалл' },
  { day: 10, stars: 320, label: 'Корона' },
  { day: 11, stars: 400, label: 'Праздник' },
  { day: 12, stars: 500, label: '2027' },
];
