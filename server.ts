import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  CASHBACK_RATE,
  RAKEBACK_RATE,
  addAdminLog,
  buildLeaderboard,
  cleanupOldPendingPayments,
  creditTonDeposit,
  flushDbNow,
  getDb,
  getSundayCashbackInfo,
  isValidTonAddress,
  pushHistory,
  round2,
  scheduleSave,
  upsertBotUser,
  type BotUserRecord,
  type StoredGift,
} from './server/store.js';
import {
  ADMIN_TELEGRAM_ID,
  isAdminTelegramId,
  verifyTelegramInitData,
  type VerifiedTelegramUser,
} from './server/telegramAuth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Public receiving TON wallet (Tonkeeper payout/deposit address)
const DEFAULT_TON_ADDRESS = 'UQBSWPH6iPhsB7A67czIBlBOCqyeoYgJFOHyTnPLT2zSTxyN';

// Read secrets strictly from environment variables (never hardcode tokens or private keys).
function getBotToken(): string | null {
  const raw = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return raw && raw.length > 10 ? raw : null;
}

function getChannelUsername(): string {
  const raw = (process.env.TELEGRAM_CHANNEL_USERNAME || '@NewsEasyGames').trim();
  const stripped = raw
    .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
    .replace(/^(t\.me|telegram\.me)\//i, '')
    .replace(/\/.*$/, '')
    .replace(/^@+/, '')
    .trim();
  return `@${stripped || 'NewsEasyGames'}`;
}

function getTonAddress(): string {
  const raw = process.env.TON_DEPOSIT_ADDRESS?.trim();
  return raw && isValidTonAddress(raw) ? raw : DEFAULT_TON_ADDRESS;
}

function getToncenterApiKey(): string | null {
  const raw = process.env.TONCENTER_API_KEY?.trim();
  return raw && raw.length > 6 ? raw : null;
}

async function telegramApi(method: string, payload: Record<string, unknown> = {}) {
  const token = getBotToken();
  if (!token) return null;
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return response.json();
}

function getVerifiedUser(req: Request): VerifiedTelegramUser | null {
  const initData =
    (typeof req.headers['x-telegram-init-data'] === 'string'
      ? req.headers['x-telegram-init-data']
      : null) ||
    (typeof req.body?.initData === 'string' ? req.body.initData : null);
  return verifyTelegramInitData(initData, getBotToken());
}

function requireVerifiedUser(req: Request, res: Response): VerifiedTelegramUser | null {
  const user = getVerifiedUser(req);
  if (!user) {
    res.status(401).json({
      error: 'Откройте EasyGames внутри Telegram-бота @EasyGameesBot для автоматической привязки аккаунта.',
    });
    return null;
  }
  return user;
}

function requireAdmin(req: Request, res: Response): VerifiedTelegramUser | null {
  const user = requireVerifiedUser(req, res);
  if (!user) return null;
  if (!isAdminTelegramId(user.id)) {
    res.status(403).json({ error: 'Доступ запрещён: требуется аккаунт администратора.' });
    return null;
  }
  return user;
}

function serializeUserForClient(user: BotUserRecord) {
  const sunday = getSundayCashbackInfo();
  const cashbackClaimedThisSunday = user.lastCashbackClaimedSundayKey === sunday.currentSundayKey;

  return {
    balanceRub: round2(user.balanceRub),
    totalWon: round2(user.totalWon),
    totalWagered: round2(user.totalWagered),
    totalLost: round2(user.totalLost),
    totalDeposited: round2(user.totalDeposited),
    totalDepositedTon: Math.round(user.totalDepositedTon * 10000) / 10000,
    rakebackAccrued: round2(user.rakebackAccrued),
    cashbackAccrued: round2(user.cashbackAccrued),
    cashbackSunday: {
      isSunday: sunday.isSunday,
      claimedThisSunday: cashbackClaimedThisSunday,
      canClaim: sunday.isSunday && !cashbackClaimedThisSunday && user.cashbackAccrued >= 1,
      msUntilNextSunday: sunday.msUntilNextSunday,
      nextSundayMs: sunday.nextSundayMs,
    },
    tonWallet: user.tonWallet || '',
    gamesPlayed: user.gamesPlayed,
    casesOpened: user.casesOpened,
    inventory: user.inventory,
    history: user.history,
    channelSubscribed: user.channelSubscribed,
    channelRewardClaimed: user.channelRewardClaimed,
    lastDailyCaseAt: user.lastDailyCaseAt,
    soundEnabled: user.soundEnabled,
    banned: user.banned,
    banReason: user.banReason,
    isAdmin: isAdminTelegramId(user.telegramId),
    user: {
      id: user.telegramId,
      firstName: user.firstName,
      username: user.username,
      walletLabel: user.tonWallet
        ? `${user.tonWallet.slice(0, 6)}...${user.tonWallet.slice(-4)}`
        : `TG ID ${user.telegramId}`,
    },
  };
}

interface RatesCache {
  tonRubRate: number;
  tonUsdRate: number;
  updatedAt: number;
  source: 'live' | 'fallback';
  giftTrends: Record<string, number>;
}

let ratesCache: RatesCache | null = null;

function computeGiftTrends(seedMs: number): Record<string, number> {
  const bucket = Math.floor(seedMs / (60 * 60 * 1000));
  const ids = [
    'tg-heart',
    'tg-bear',
    'tg-gift',
    'tg-rose',
    'tg-cake',
    'tg-bouquet',
    'tg-rocket',
    'tg-champagne',
    'tg-trophy',
    'tg-ring',
    'tg-diamond',
    'nft-shard',
    'nft-peach',
    'nft-signet',
    'nft-watch',
    'nft-cap',
    'nft-pepe',
  ];
  const trends: Record<string, number> = {};
  ids.forEach((id, idx) => {
    const wave = Math.sin(bucket * 0.7 + idx * 1.45) * 6;
    trends[id] = id.startsWith('nft-') ? Math.round(wave * 10) / 10 : 0;
  });
  return trends;
}

async function fetchMarketRates(): Promise<RatesCache> {
  const now = Date.now();
  if (ratesCache && now - ratesCache.updatedAt < 5 * 60 * 1000) {
    return ratesCache;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=rub,usd',
      { signal: controller.signal }
    );
    clearTimeout(timer);

    if (resp.ok) {
      const json = (await resp.json()) as {
        'the-open-network'?: { rub?: number; usd?: number };
      };
      const tonRub = json['the-open-network']?.rub;
      const tonUsd = json['the-open-network']?.usd;
      if (typeof tonRub === 'number' && tonRub > 10) {
        ratesCache = {
          tonRubRate: Math.round(tonRub * 100) / 100,
          tonUsdRate: typeof tonUsd === 'number' ? Math.round(tonUsd * 1000) / 1000 : 3.4,
          updatedAt: now,
          source: 'live',
          giftTrends: computeGiftTrends(now),
        };
        return ratesCache;
      }
    }
  } catch {
    // Use fallback below
  }

  ratesCache = {
    tonRubRate: ratesCache?.tonRubRate || 320,
    tonUsdRate: ratesCache?.tonUsdRate || 3.4,
    updatedAt: now,
    source: 'fallback',
    giftTrends: computeGiftTrends(now),
  };
  return ratesCache;
}

interface ToncenterTx {
  transaction_id?: { hash?: string };
  utime?: number;
  in_msg?: {
    source?: string;
    value?: string;
    message?: string;
    msg_data?: { text?: string };
  };
}

function decodeTxComment(tx: ToncenterTx): string {
  const direct = tx.in_msg?.message;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  const b64 = tx.in_msg?.msg_data?.text;
  if (typeof b64 === 'string' && b64.trim()) {
    try {
      return Buffer.from(b64, 'base64').toString('utf8').trim();
    } catch {
      return '';
    }
  }
  return '';
}

function normalizeTonAddr(addr?: string): string {
  return (addr || '').trim().toLowerCase();
}

const DAILY_CASE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const CHANNEL_REWARD_RUB = 10;
const MIN_BET_RUB = 10;
const MIN_DEPOSIT_RUB = 50;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Clean CORS middleware so static frontend (e.g. Vercel with VITE_API_URL) can talk to this backend
  const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const allowAll = allowedOrigins.length === 0;
      const isAllowed =
        allowAll ||
        allowedOrigins.includes(origin) ||
        origin.endsWith('.vercel.app') ||
        origin.includes('localhost');
      if (isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Telegram-Init-Data');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      }
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  // Initialize DB file early
  getDb();

  // Safe platform status (never exposes secrets)
  app.get('/api/bot/status', async (_req, res) => {
    const token = getBotToken();
    const channel = getChannelUsername();
    const tonAddress = getTonAddress();
    const rates = await fetchMarketRates();

    if (!token) {
      res.json({
        configured: false,
        channel,
        tonAddress,
        tonRubRate: rates.tonRubRate,
        cryptoConfigured: true,
      });
      return;
    }
    try {
      const me = (await telegramApi('getMe')) as {
        ok?: boolean;
        result?: { username?: string; first_name?: string };
      } | null;
      if (me?.ok && me.result) {
        res.json({
          configured: true,
          username: me.result.username,
          firstName: me.result.first_name,
          channel,
          tonAddress,
          tonRubRate: rates.tonRubRate,
          cryptoConfigured: true,
        });
        return;
      }
      res.json({
        configured: false,
        channel,
        tonAddress,
        tonRubRate: rates.tonRubRate,
        cryptoConfigured: true,
      });
    } catch {
      res.json({
        configured: false,
        channel,
        tonAddress,
        tonRubRate: rates.tonRubRate,
        cryptoConfigured: true,
      });
    }
  });

  // Live TON/RUB rate & NFT gift drift tracker
  app.get('/api/market/rates', async (_req, res) => {
    const rates = await fetchMarketRates();
    res.json(rates);
  });

  // Public leaderboard strictly from real Telegram bot users (no Google login, no fakes)
  app.get('/api/leaderboard', (req, res) => {
    const verified = getVerifiedUser(req);
    const rows = buildLeaderboard(verified?.id ?? null);
    res.json({ rows });
  });

  // Load or register verified Telegram user profile automatically by Telegram ID
  app.get('/api/me', (req, res) => {
    const verified = getVerifiedUser(req);
    if (!verified) {
      res.json({
        authenticated: false,
        botConfigured: Boolean(getBotToken()),
        tonAddress: getTonAddress(),
      });
      return;
    }
    const user = upsertBotUser(verified);
    const db = getDb();
    const myPayments = Object.values(db.payments)
      .filter((p) => p.telegramId === verified.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20);

    res.json({
      authenticated: true,
      tonAddress: getTonAddress(),
      profile: serializeUserForClient(user),
      payments: myPayments,
    });
  });

  // Save/link player's personal TON wallet (UQ.../EQ...)
  app.post('/api/me/wallet', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const rawAddress = String(req.body?.tonWallet || '').trim();
    const user = upsertBotUser(verified);

    if (!rawAddress) {
      user.tonWallet = undefined;
      flushDbNow();
      res.json({ ok: true, profile: serializeUserForClient(user) });
      return;
    }

    if (!isValidTonAddress(rawAddress)) {
      res.status(400).json({
        error: 'Некорректный адрес TON-кошелька. Укажите адрес формата UQ... или EQ... (48 символов).',
      });
      return;
    }

    user.tonWallet = rawAddress;
    pushHistory(user, 'Кошелёк TON', 0, `Привязан ${rawAddress.slice(0, 6)}...${rawAddress.slice(-4)}`);
    flushDbNow();
    res.json({ ok: true, profile: serializeUserForClient(user) });
  });

  // Apply game wager / payout delta server-side with rakeback (1%) & Sunday cashback (5% net loss)
  app.post('/api/me/apply-result', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }

    const gameTitle = String(req.body?.gameTitle || 'Игра').slice(0, 80);
    const deltaRaw = Number(req.body?.delta);
    const detail = String(req.body?.detail || '').slice(0, 160);
    if (!Number.isFinite(deltaRaw) || Math.abs(deltaRaw) > 5_000_000) {
      res.status(400).json({ error: 'Некорректное изменение баланса.' });
      return;
    }
    const delta = round2(deltaRaw);

    if (delta < 0) {
      const wager = Math.abs(delta);
      if (wager > 0 && wager < MIN_BET_RUB) {
        res.status(400).json({ error: `Минимальная ставка — ${MIN_BET_RUB} ₽.` });
        return;
      }
      if (user.balanceRub < wager) {
        res.status(400).json({ error: 'Недостаточно средств на балансе.' });
        return;
      }
      user.balanceRub = Math.max(0, round2(user.balanceRub - wager));
      user.totalWagered = round2(user.totalWagered + wager);
      user.totalLost = round2(user.totalLost + wager);
      user.rakebackAccrued = round2(user.rakebackAccrued + wager * RAKEBACK_RATE);
      user.cashbackAccrued = round2(user.cashbackAccrued + wager * CASHBACK_RATE);
      if (gameTitle.toLowerCase().includes('кейс')) {
        user.casesOpened += 1;
      } else {
        user.gamesPlayed += 1;
      }
    } else if (delta > 0) {
      user.balanceRub = round2(user.balanceRub + delta);
      user.totalWon = round2(user.totalWon + delta);
      user.cashbackAccrued = Math.max(0, round2(user.cashbackAccrued - delta * CASHBACK_RATE));
    }

    pushHistory(user, gameTitle, delta, detail);
    scheduleSave();
    res.json({ ok: true, profile: serializeUserForClient(user) });
  });

  // Add won NFT / TG gift to player inventory
  app.post('/api/me/inventory/add', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }

    const g = req.body?.gift;
    if (!g || typeof g !== 'object') {
      res.status(400).json({ error: 'Некорректный предмет.' });
      return;
    }
    const priceRub = round2(Number(g.priceRub) || 0);
    if (!Number.isFinite(priceRub) || priceRub < 0 || priceRub > 5_000_000) {
      res.status(400).json({ error: 'Некорректная стоимость подарка.' });
      return;
    }

    const rarity =
      g.rarity === 'legendary' || g.rarity === 'epic' || g.rarity === 'rare'
        ? g.rarity
        : 'common';
    const gift: StoredGift = {
      uid: String(g.uid || `g_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).slice(0, 80),
      prizeId: String(g.prizeId || 'gift').slice(0, 80),
      name: String(g.name || 'Подарок').slice(0, 80),
      rarity,
      priceRub,
      icon: String(g.icon || 'gift').slice(0, 32),
      emoji: String(g.emoji || '🎁').slice(0, 16),
      image: typeof g.image === 'string' && g.image.trim() ? g.image.trim().slice(0, 300) : undefined,
      isNft: Boolean(g.isNft),
      obtainedAt: Date.now(),
    };
    user.inventory = [gift, ...user.inventory].slice(0, 80);
    flushDbNow();
    res.json({ ok: true, profile: serializeUserForClient(user) });
  });

  // Sell gift from inventory for RUB balance
  app.post('/api/me/inventory/sell', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }

    const uid = String(req.body?.uid || '');
    const idx = user.inventory.findIndex((item) => item.uid === uid);
    if (idx === -1) {
      res.status(404).json({ error: 'Предмет не найден в инвентаре.' });
      return;
    }
    const [removed] = user.inventory.splice(idx, 1);
    const value = Math.max(0, round2(removed.priceRub));
    user.balanceRub = round2(user.balanceRub + value);
    pushHistory(user, 'Продажа подарка', value, `${removed.name} (+${value} ₽)`);
    flushDbNow();
    res.json({ ok: true, soldValue: value, profile: serializeUserForClient(user) });
  });

  // Daily free case (strictly server-side cooldown & low value: mostly 0 ₽, rarely 2–6 ₽)
  app.post('/api/me/open-daily', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }

    const now = Date.now();
    if (user.lastDailyCaseAt && user.lastDailyCaseAt + DAILY_CASE_COOLDOWN_MS > now) {
      const remainingMs = user.lastDailyCaseAt + DAILY_CASE_COOLDOWN_MS - now;
      res.status(429).json({
        error: 'Ежедневный кейс уже открыт.',
        remainingMs,
        profile: serializeUserForClient(user),
      });
      return;
    }

    const roll = Math.random();
    let prizeId = 'd-0';
    let rubReward = 0;
    let name = 'Пусто (0 ₽)';
    if (roll >= 0.99) {
      prizeId = 'd-3';
      rubReward = 6;
      name = '6 ₽';
    } else if (roll >= 0.96) {
      prizeId = 'd-2';
      rubReward = 4;
      name = '4 ₽';
    } else if (roll >= 0.88) {
      prizeId = 'd-1';
      rubReward = 2;
      name = '2 ₽';
    }

    user.lastDailyCaseAt = now;
    user.casesOpened += 1;
    if (rubReward > 0) {
      user.balanceRub = round2(user.balanceRub + rubReward);
      user.totalWon = round2(user.totalWon + rubReward);
    }
    pushHistory(user, 'Ежедневный кейс', rubReward, rubReward > 0 ? `Выпало +${rubReward} ₽` : 'Пусто (0 ₽)');
    flushDbNow();
    res.json({ ok: true, prizeId, rubReward, name, profile: serializeUserForClient(user) });
  });

  // Save sound toggle
  app.post('/api/me/sound', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    user.soundEnabled = Boolean(req.body?.soundEnabled);
    scheduleSave();
    res.json({ ok: true, soundEnabled: user.soundEnabled });
  });

  // Claim Rakeback (1% of every wager, claimable anytime from 1 ₽)
  app.post('/api/me/claim-rakeback', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }
    const claimable = Math.floor(user.rakebackAccrued);
    if (claimable < 1) {
      res.status(400).json({ error: 'Минимум для получения рейкбека — 1 ₽.' });
      return;
    }
    user.rakebackAccrued = round2(user.rakebackAccrued - claimable);
    user.balanceRub = round2(user.balanceRub + claimable);
    pushHistory(user, 'Рейкбек (1%)', claimable, `Начислен рейкбек +${claimable} ₽`);
    flushDbNow();
    res.json({ ok: true, claimed: claimable, profile: serializeUserForClient(user) });
  });

  // Claim Weekly Cashback (5% of net losses, strictly unlocked on Sundays MSK)
  app.post('/api/me/claim-cashback', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }
    const sunday = getSundayCashbackInfo();
    if (!sunday.isSunday) {
      res.status(400).json({ error: 'Еженедельный кешбэк доступен только по воскресеньям (МСК).' });
      return;
    }
    if (user.lastCashbackClaimedSundayKey === sunday.currentSundayKey) {
      res.status(400).json({ error: 'Кешбэк за это воскресенье уже получен.' });
      return;
    }
    const claimable = Math.floor(user.cashbackAccrued);
    if (claimable < 1) {
      res.status(400).json({ error: 'Минимум для получения кешбэка — 1 ₽.' });
      return;
    }
    user.cashbackAccrued = round2(user.cashbackAccrued - claimable);
    user.lastCashbackClaimedSundayKey = sunday.currentSundayKey;
    user.balanceRub = round2(user.balanceRub + claimable);
    pushHistory(user, 'Воскресный кешбэк (5%)', claimable, `Еженедельный возврат +${claimable} ₽`);
    flushDbNow();
    res.json({ ok: true, claimed: claimable, profile: serializeUserForClient(user) });
  });

  // Verify channel subscription to @NewsEasyGames (+10 ₽ bonus)
  app.post('/api/telegram/check-subscription', async (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    const channel = getChannelUsername();
    const token = getBotToken();

    if (!token) {
      res.status(503).json({ error: 'Бот @EasyGameesBot временно недоступен для проверки подписки.' });
      return;
    }

    try {
      const result = (await telegramApi('getChatMember', {
        chat_id: channel,
        user_id: verified.id,
      })) as { ok?: boolean; result?: { status?: string }; description?: string } | null;

      if (!result?.ok || !result.result?.status) {
        res.status(400).json({
          subscribed: false,
          error: `Не удалось проверить подписку на ${channel}. Убедитесь, что бот @EasyGameesBot добавлен администратором канала.`,
        });
        return;
      }

      const status = result.result.status;
      const subscribed = ['creator', 'administrator', 'member', 'restricted'].includes(status);
      user.channelSubscribed = subscribed;

      let rewardRub = 0;
      if (subscribed && !user.channelRewardClaimed) {
        user.channelRewardClaimed = true;
        user.balanceRub = round2(user.balanceRub + CHANNEL_REWARD_RUB);
        rewardRub = CHANNEL_REWARD_RUB;
        pushHistory(user, 'Подписка на канал', CHANNEL_REWARD_RUB, `Бонус за ${channel} (+${CHANNEL_REWARD_RUB} ₽)`);
      }
      flushDbNow();

      res.json({
        subscribed,
        rewardRub,
        channel,
        profile: serializeUserForClient(user),
      });
    } catch {
      res.status(500).json({ error: 'Ошибка соединения с Telegram API при проверке подписки.' });
    }
  });

  // =========================================================================
  // TON-ONLY DEPOSITS (Tonkeeper / Wallet -> UQBSWPH6iPhsB7A67czIBlBOCqyeoYgJFOHyTnPLT2zSTxyN)
  // =========================================================================
  app.post('/api/payments/ton-intent', async (req, res) => {
    const verified = getVerifiedUser(req);
    const rubRaw = Number(req.body?.rubAmount);
    const rubAmount = Number.isFinite(rubRaw) ? round2(rubRaw) : 0;
    const senderWalletRaw = typeof req.body?.senderWallet === 'string' ? req.body.senderWallet.trim() : '';

    if (rubAmount < MIN_DEPOSIT_RUB || rubAmount > 1_000_000) {
      res.status(400).json({ error: `Сумма пополнения должна быть от ${MIN_DEPOSIT_RUB} до 1 000 000 ₽.` });
      return;
    }

    if (verified) {
      const user = upsertBotUser(verified);
      if (user.banned) {
        res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
        return;
      }
      if (senderWalletRaw && isValidTonAddress(senderWalletRaw)) {
        user.tonWallet = senderWalletRaw;
        scheduleSave();
      }
    }

    cleanupOldPendingPayments();
    const address = getTonAddress();
    const rates = await fetchMarketRates();
    const tonAmount = Math.max(0.05, Math.round((rubAmount / rates.tonRubRate) * 1000) / 1000);
    const nanoTon = Math.round(tonAmount * 1_000_000_000);
    const userLabel = verified ? String(verified.id) : 'tg';
    const shortRand = crypto.randomBytes(2).toString('hex').toUpperCase();
    const comment = `EG-${userLabel}-${Math.round(rubAmount)}-${shortRand}`;
    const payload = `eg_ton_${userLabel}_${Date.now()}_${shortRand}`;

    if (verified) {
      const db = getDb();
      const user = upsertBotUser(verified);
      db.payments[payload] = {
        payload,
        telegramId: verified.id,
        method: 'ton',
        rubAmount,
        tonAmount,
        comment,
        senderWallet:
          (senderWalletRaw && isValidTonAddress(senderWalletRaw) ? senderWalletRaw : user.tonWallet) ||
          undefined,
        status: 'pending',
        createdAt: Date.now(),
      };
      flushDbNow();
    }

    const encodedComment = encodeURIComponent(comment);
    res.json({
      configured: true,
      payload,
      address,
      tonAmount,
      rubAmount,
      tonRubRate: rates.tonRubRate,
      comment,
      tonkeeperUrl: `https://app.tonkeeper.com/transfer/${encodeURIComponent(address)}?amount=${nanoTon}&text=${encodedComment}`,
      walletUrl: `ton://transfer/${encodeURIComponent(address)}?amount=${nanoTon}&text=${encodedComment}`,
    });
  });

  // Real Toncenter blockchain verification for incoming TON deposits (idempotent by txHash)
  app.post('/api/payments/ton-check/:payload', async (req, res) => {
    const payload = String(req.params.payload || '').trim();
    if (!/^[a-zA-Z0-9_\-]{8,128}$/.test(payload)) {
      res.status(400).json({ error: 'Некорректный идентификатор платежа.' });
      return;
    }

    const db = getDb();
    const record = db.payments[payload];
    if (!record) {
      res.status(404).json({ error: 'Заявка на пополнение не найдена.' });
      return;
    }

    if (record.status === 'credited') {
      res.json({
        found: true,
        paid: true,
        newlyCredited: false,
        rubAmount: record.rubAmount,
        tonAmount: record.tonAmount,
        txHash: record.txHash,
      });
      return;
    }

    const address = getTonAddress();
    const apiKey = getToncenterApiKey();
    const url = new URL('https://toncenter.com/api/v2/getTransactions');
    url.searchParams.set('address', address);
    url.searchParams.set('limit', '30');
    if (apiKey) url.searchParams.set('api_key', apiKey);

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const resp = await fetch(url.toString(), { signal: controller.signal });
      clearTimeout(timer);

      if (!resp.ok) {
        res.status(502).json({
          found: false,
          paid: false,
          error: 'Сеть Toncenter временно перегружена. Повторите проверку через минуту.',
        });
        return;
      }

      const data = (await resp.json()) as { ok?: boolean; result?: ToncenterTx[] };
      const txs = Array.isArray(data.result) ? data.result : [];
      const minNano = Math.floor(record.tonAmount * 0.97 * 1_000_000_000);
      const targetComment = record.comment.trim().toLowerCase();
      const senderNorm = normalizeTonAddr(record.senderWallet);
      const createdSec = Math.floor(record.createdAt / 1000) - 120;

      const matched = txs.find((tx) => {
        const hash = tx.transaction_id?.hash;
        if (!hash || db.processedTxHashes[hash]) return false;
        const valNano = Number(tx.in_msg?.value || '0');
        if (!Number.isFinite(valNano) || valNano < minNano) return false;
        if (typeof tx.utime === 'number' && tx.utime < createdSec) return false;

        const comment = decodeTxComment(tx).toLowerCase();
        const srcNorm = normalizeTonAddr(tx.in_msg?.source);
        const commentMatches = Boolean(targetComment && comment.includes(targetComment));
        const senderMatches = Boolean(senderNorm && srcNorm && srcNorm === senderNorm && !comment);
        return commentMatches || senderMatches;
      });

      if (!matched || !matched.transaction_id?.hash) {
        res.json({
          found: false,
          paid: false,
          message: 'Перевод пока не обнаружен в блокчейне TON. Если вы уже отправили, подождите 15–30 секунд.',
        });
        return;
      }

      const paidTon = Number(matched.in_msg?.value || '0') / 1_000_000_000;
      const result = creditTonDeposit(payload, 'toncenter', matched.transaction_id.hash, paidTon);

      res.json({
        found: true,
        paid: true,
        newlyCredited: result.credited,
        rubAmount: record.rubAmount,
        tonAmount: Math.round(paidTon * 1000) / 1000,
        txHash: matched.transaction_id.hash,
        profile: result.user ? serializeUserForClient(result.user) : undefined,
      });
    } catch {
      res.status(502).json({
        found: false,
        paid: false,
        error: 'Не удалось связаться с Toncenter. Повторите проверку чуть позже.',
      });
    }
  });

  // Telegram Bot Webhook (handles /start only; Stars payments disabled)
  app.post('/api/bot/webhook', async (req, res) => {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (expectedSecret && req.headers['x-telegram-bot-api-secret-token'] !== expectedSecret) {
      res.sendStatus(403);
      return;
    }

    const update = req.body as {
      message?: {
        chat?: { id?: number };
        from?: { id?: number; first_name?: string; username?: string };
        text?: string;
      };
    };

    try {
      const msg = update.message;
      if (msg?.chat?.id && msg.from?.id && msg.text?.startsWith('/start')) {
        upsertBotUser({
          id: msg.from.id,
          firstName: msg.from.first_name,
          username: msg.from.username,
        });
        const appUrl = (process.env.WEBAPP_URL || process.env.APP_URL || 'https://easy-games-neon.vercel.app').replace(
          /\/$/,
          ''
        );
        await telegramApi('sendMessage', {
          chat_id: msg.chat.id,
          text:
            `Добро пожаловать в EasyGames! 🎮\n\n` +
            `• Валюты: ₽ и TON\n` +
            `• Пополнение напрямую через Tonkeeper\n` +
            `• Еженедельный кешбэк 5% каждое воскресенье\n` +
            `• Канал новостей: ${getChannelUsername()}`,
          reply_markup: {
            inline_keyboard: [[{ text: '🎮 Открыть EasyGames', web_app: { url: appUrl } }]],
          },
        });
      }
    } catch (err) {
      console.error('Webhook handling error:', err);
    }

    res.json({ ok: true });
  });

  // =========================================================================
  // ADMIN PANEL (strictly Telegram ID 8424948291 verified by HMAC-SHA256)
  // =========================================================================
  app.get('/api/admin/overview', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const db = getDb();
    const users = Object.values(db.users).sort((a, b) => b.lastSeenAt - a.lastSeenAt);
    const payments = Object.values(db.payments).sort((a, b) => b.createdAt - a.createdAt).slice(0, 60);

    const totals = users.reduce(
      (acc, u) => {
        acc.users += 1;
        acc.totalBalanceRub += u.balanceRub;
        acc.totalDepositedRub += u.totalDeposited;
        acc.totalDepositedTon += u.totalDepositedTon;
        acc.totalWageredRub += u.totalWagered;
        acc.totalWonRub += u.totalWon;
        if (u.banned) acc.banned += 1;
        if (u.tonWallet) acc.walletsLinked += 1;
        return acc;
      },
      {
        users: 0,
        banned: 0,
        walletsLinked: 0,
        totalBalanceRub: 0,
        totalDepositedRub: 0,
        totalDepositedTon: 0,
        totalWageredRub: 0,
        totalWonRub: 0,
      }
    );

    res.json({
      adminId: ADMIN_TELEGRAM_ID,
      tonAddress: getTonAddress(),
      totals: {
        ...totals,
        totalBalanceRub: round2(totals.totalBalanceRub),
        totalDepositedRub: round2(totals.totalDepositedRub),
        totalDepositedTon: Math.round(totals.totalDepositedTon * 1000) / 1000,
        totalWageredRub: round2(totals.totalWageredRub),
        totalWonRub: round2(totals.totalWonRub),
      },
      users: users.map((u) => ({
        telegramId: u.telegramId,
        firstName: u.firstName,
        username: u.username || '',
        tonWallet: u.tonWallet || '',
        balanceRub: round2(u.balanceRub),
        totalDeposited: round2(u.totalDeposited),
        totalDepositedTon: Math.round(u.totalDepositedTon * 1000) / 1000,
        totalWagered: round2(u.totalWagered),
        totalWon: round2(u.totalWon),
        rakebackAccrued: round2(u.rakebackAccrued),
        cashbackAccrued: round2(u.cashbackAccrued),
        gamesPlayed: u.gamesPlayed,
        casesOpened: u.casesOpened,
        inventoryCount: u.inventory.length,
        banned: u.banned,
        banReason: u.banReason || '',
        lastSeenAt: u.lastSeenAt,
      })),
      payments,
      logs: db.adminLogs.slice(0, 60),
    });
  });

  app.post('/api/admin/users/:id/balance', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Некорректный Telegram ID.' });
      return;
    }
    const mode = req.body?.mode === 'set' || req.body?.mode === 'sub' ? req.body.mode : 'add';
    const amountRaw = Number(req.body?.amount);
    if (!Number.isFinite(amountRaw) || amountRaw < 0 || amountRaw > 10_000_000) {
      res.status(400).json({ error: 'Некорректная сумма (₽).' });
      return;
    }
    const amount = round2(amountRaw);
    const note = String(req.body?.note || '').trim().slice(0, 120);
    const user = upsertBotUser({ id: targetId });
    const prev = user.balanceRub;

    if (mode === 'set') {
      user.balanceRub = amount;
    } else if (mode === 'sub') {
      user.balanceRub = Math.max(0, round2(prev - amount));
    } else {
      user.balanceRub = round2(prev + amount);
    }

    const diff = round2(user.balanceRub - prev);
    pushHistory(
      user,
      'Администратор',
      diff,
      note || (diff >= 0 ? `Начисление +${diff} ₽` : `Списание ${diff} ₽`)
    );
    addAdminLog(
      admin.id,
      mode === 'set' ? 'set_balance' : mode === 'sub' ? 'sub_balance' : 'add_balance',
      `${prev} ₽ → ${user.balanceRub} ₽${note ? ` (${note})` : ''}`,
      targetId
    );
    flushDbNow();
    res.json({ ok: true, balanceRub: user.balanceRub });
  });

  app.post('/api/admin/users/:id/ban', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Некорректный Telegram ID.' });
      return;
    }
    if (targetId === ADMIN_TELEGRAM_ID) {
      res.status(400).json({ error: 'Нельзя заблокировать главного администратора.' });
      return;
    }
    const banned = Boolean(req.body?.banned);
    const reason = String(req.body?.reason || '').trim().slice(0, 140);
    const user = upsertBotUser({ id: targetId });
    user.banned = banned;
    user.banReason = banned ? reason || 'Аккаунт ограничен администрацией.' : undefined;
    addAdminLog(admin.id, banned ? 'ban' : 'unban', reason || (banned ? 'Блокировка' : 'Разблокировка'), targetId);
    flushDbNow();
    res.json({ ok: true, banned: user.banned });
  });

  app.post('/api/admin/payments/:payload/credit', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const payload = String(req.params.payload || '').trim();
    const result = creditTonDeposit(payload, 'admin');
    if (!result.credited) {
      res.status(400).json({ error: 'Заявка не найдена или уже зачислена.' });
      return;
    }
    addAdminLog(
      admin.id,
      'manual_ton_credit',
      `Подтверждён TON-платёж ${result.payment?.rubAmount} ₽ (${result.payment?.tonAmount} TON)`,
      result.payment?.telegramId
    );
    res.json({ ok: true, payment: result.payment });
  });

  // Serve Vite in dev or dist/ in prod
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get(/^(?!\/api\/).*/, (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EasyGames server running on http://localhost:${PORT}`);
    console.log(`TON deposit address: ${getTonAddress()}`);
    console.log(`Channel: ${getChannelUsername()}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
