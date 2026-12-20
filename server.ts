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
  creditUserDeposit,
  flushDbNow,
  getBotUser,
  getDb,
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

// Read secrets strictly from environment variables (never hardcode tokens or private addresses).
function getBotToken(): string | null {
  const raw = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return raw && raw.length > 10 ? raw : null;
}

function getChannelUsername(): string {
  const raw = (process.env.TELEGRAM_CHANNEL_USERNAME || '@NewsEasyGames').trim();
  return raw.startsWith('@') ? raw : `@${raw}`;
}

function getTonAddress(): string | null {
  const raw = process.env.TON_DEPOSIT_ADDRESS?.trim();
  return raw && raw.length >= 20 ? raw : null;
}

function getBaseStarsRubRate(): number {
  const raw = Number(process.env.STARS_RUB_RATE || '1.8');
  return Number.isFinite(raw) && raw > 0.1 && raw < 100 ? raw : 1.8;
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
      error: 'Откройте EasyGames внутри Telegram-бота, чтобы подтвердить профиль.',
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
  return {
    stars: user.stars,
    totalWon: user.totalWon,
    totalWagered: user.totalWagered,
    totalLost: user.totalLost,
    totalDeposited: user.totalDeposited,
    rakebackAccrued: round2(user.rakebackAccrued),
    cashbackAccrued: round2(user.cashbackAccrued),
    gamesPlayed: user.gamesPlayed,
    casesOpened: user.casesOpened,
    inventory: user.inventory,
    history: user.history.slice(0, 30),
    channelSubscribed: user.channelSubscribed,
    channelRewardClaimed: user.channelRewardClaimed,
    lastDailyCaseAt: user.lastDailyCaseAt,
    soundEnabled: user.soundEnabled,
    banned: user.banned,
    banReason: user.banReason || null,
    isAdmin: isAdminTelegramId(user.telegramId),
    user: {
      id: user.telegramId,
      firstName: user.firstName,
      username: user.username,
      walletLabel: `TG-${String(user.telegramId).slice(-4)}`,
    },
  };
}

function applyWagerAccruals(user: BotUserRecord, wagerStars: number, payoutStars: number) {
  const cleanWager = Math.max(0, Math.round(wagerStars));
  const cleanPayout = Math.max(0, Math.round(payoutStars));
  if (cleanWager > 0) {
    user.totalWagered += cleanWager;
    user.rakebackAccrued = round2(user.rakebackAccrued + cleanWager * RAKEBACK_RATE);
  }
  const netDelta = cleanPayout - cleanWager;
  if (netDelta < 0) {
    const loss = Math.abs(netDelta);
    user.totalLost += loss;
    user.cashbackAccrued = round2(user.cashbackAccrued + loss * CASHBACK_RATE);
  }
}

// Live TON/RUB market rates cache (refreshed every 5 min)
interface CachedRates {
  starsRubRate: number;
  tonRubRate: number;
  tonUsdRate: number;
  updatedAt: number;
  source: 'live' | 'fallback';
  giftTrends: Record<string, number>;
}

const GIFT_IDS = [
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

let ratesCache: CachedRates | null = null;

function buildGiftTrends(seed: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < GIFT_IDS.length; i++) {
    const id = GIFT_IDS[i];
    if (id.startsWith('tg-')) {
      out[id] = 0;
    } else {
      const wave = Math.sin(seed / 300000 + i * 1.7);
      out[id] = Math.round(wave * 6.5 * 10) / 10;
    }
  }
  return out;
}

async function fetchMarketRates(): Promise<CachedRates> {
  const now = Date.now();
  if (ratesCache && now - ratesCache.updatedAt < 5 * 60 * 1000) {
    return ratesCache;
  }

  const starsRubRate = getBaseStarsRubRate();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const resp = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=rub,usd',
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const data = (await resp.json()) as {
        'the-open-network'?: { rub?: number; usd?: number };
      };
      const tonRub = Number(data?.['the-open-network']?.rub);
      const tonUsd = Number(data?.['the-open-network']?.usd);
      if (Number.isFinite(tonRub) && tonRub > 10 && Number.isFinite(tonUsd) && tonUsd > 0.1) {
        ratesCache = {
          starsRubRate,
          tonRubRate: Math.round(tonRub * 100) / 100,
          tonUsdRate: Math.round(tonUsd * 1000) / 1000,
          updatedAt: now,
          source: 'live',
          giftTrends: buildGiftTrends(now),
        };
        return ratesCache;
      }
    }
  } catch {
    // Fallback to last known or default rate
  }

  ratesCache = {
    starsRubRate,
    tonRubRate: ratesCache?.tonRubRate || 340,
    tonUsdRate: ratesCache?.tonUsdRate || 3.6,
    updatedAt: now,
    source: 'fallback',
    giftTrends: buildGiftTrends(now),
  };
  return ratesCache;
}

const DAILY_CASE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const CHANNEL_REWARD_STARS = 5;
const MIN_BET_STARS = 10;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // Initialize DB file early
  getDb();

  // Safe bot & platform status (never exposes secrets)
  app.get('/api/bot/status', async (_req, res) => {
    const token = getBotToken();
    const channel = getChannelUsername();
    const cryptoConfigured = Boolean(getTonAddress());
    const starsRubRate = getBaseStarsRubRate();

    if (!token) {
      res.json({ configured: false, channel, cryptoConfigured, starsRubRate });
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
          cryptoConfigured,
          starsRubRate,
        });
        return;
      }
      res.json({ configured: false, channel, cryptoConfigured, starsRubRate });
    } catch {
      res.json({ configured: false, channel, cryptoConfigured, starsRubRate });
    }
  });

  // Live TON/RUB/Stars rate & NFT gift drift tracker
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

  // Load or register verified Telegram user profile
  app.get('/api/me', (req, res) => {
    const verified = getVerifiedUser(req);
    if (!verified) {
      res.json({ authenticated: false });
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
      profile: serializeUserForClient(user),
      payments: myPayments,
    });
  });

  // Sync sound preference only
  app.post('/api/me/preferences', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (typeof req.body?.soundEnabled === 'boolean') {
      user.soundEnabled = req.body.soundEnabled;
      scheduleSave();
    }
    res.json({ ok: true, profile: serializeUserForClient(user) });
  });

  // Authoritative game event handler (enforces ban, min balance, accrues rakeback & cashback)
  app.post('/api/me/event', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }

    const gameTitle = String(req.body?.gameTitle || 'Игра').slice(0, 80);
    const deltaRaw = Number(req.body?.delta);
    const delta = Number.isFinite(deltaRaw) ? Math.round(deltaRaw) : 0;
    const detail = String(req.body?.detail || '').slice(0, 160);
    const isBet = Boolean(req.body?.isBet);

    if (delta < 0) {
      const wager = Math.abs(delta);
      if (isBet && wager < MIN_BET_STARS) {
        res.status(400).json({ error: `Минимальная ставка ${MIN_BET_STARS} ★` });
        return;
      }
      if (user.stars < wager) {
        res.status(400).json({ error: 'Недостаточно звёзд на балансе.' });
        return;
      }
      user.stars -= wager;
      if (isBet) {
        user.gamesPlayed += 1;
        applyWagerAccruals(user, wager, 0);
      }
    } else if (delta > 0) {
      if (delta > 50_000_000) {
        res.status(400).json({ error: 'Некорректная сумма выигрыша.' });
        return;
      }
      user.stars += delta;
      user.totalWon += delta;
      // Reduce cashback accrued when user wins back
      const reduceCashback = Math.min(user.cashbackAccrued, delta * CASHBACK_RATE);
      user.cashbackAccrued = round2(Math.max(0, user.cashbackAccrued - reduceCashback));
    }

    pushHistory(user, gameTitle, delta, detail);
    scheduleSave();
    res.json({ ok: true, profile: serializeUserForClient(user) });
  });

  // GiftDrop win (deduct bet + add gift to inventory + rakeback/cashback)
  app.post('/api/me/giftdrop', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }
    const cost = Math.round(Number(req.body?.cost) || 0);
    const gift = req.body?.gift as StoredGift | undefined;
    if (cost < MIN_BET_STARS || user.stars < cost) {
      res.status(400).json({ error: 'Недостаточно звёзд для открытия коробки.' });
      return;
    }
    if (!gift || typeof gift.name !== 'string') {
      res.status(400).json({ error: 'Некорректные данные подарка.' });
      return;
    }
    const cleanGift: StoredGift = {
      uid: `g_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      prizeId: String(gift.prizeId || 'gift').slice(0, 80),
      name: String(gift.name).slice(0, 80),
      rarity: ['common', 'rare', 'epic', 'legendary'].includes(gift.rarity) ? gift.rarity : 'common',
      starsValue: Math.max(0, Math.min(1000000, Math.round(Number(gift.starsValue) || 0))),
      icon: String(gift.icon || 'gift').slice(0, 32),
      emoji: String(gift.emoji || '🎁').slice(0, 16),
      isNft: Boolean(gift.isNft),
      obtainedAt: Date.now(),
    };
    user.stars -= cost;
    user.gamesPlayed += 1;
    user.inventory = [cleanGift, ...user.inventory].slice(0, 120);
    applyWagerAccruals(user, cost, cleanGift.starsValue);
    pushHistory(user, 'Гифтопад', -cost, `${cleanGift.emoji} ${cleanGift.name} (${cleanGift.starsValue} ★)`);
    scheduleSave();
    res.json({ ok: true, profile: serializeUserForClient(user), gift: cleanGift });
  });

  // Upgrader result
  app.post('/api/me/upgrade', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }
    const stakedGiftUid = typeof req.body?.stakedGiftUid === 'string' ? req.body.stakedGiftUid : null;
    const stakeStars = Math.round(Number(req.body?.stakeStars) || 0);
    const won = Boolean(req.body?.won);
    const targetGift = req.body?.targetGift as StoredGift | undefined;

    if (!targetGift || typeof targetGift.name !== 'string') {
      res.status(400).json({ error: 'Некорректная цель апгрейда.' });
      return;
    }

    let wagerValue = stakeStars;
    let stakeLabel = `${stakeStars} ★`;

    if (stakedGiftUid) {
      const idx = user.inventory.findIndex((g) => g.uid === stakedGiftUid);
      if (idx === -1) {
        res.status(400).json({ error: 'Подарок не найден в инвентаре.' });
        return;
      }
      const removed = user.inventory.splice(idx, 1)[0];
      wagerValue = removed.starsValue;
      stakeLabel = `${removed.emoji} ${removed.name}`;
    } else {
      if (stakeStars < MIN_BET_STARS || user.stars < stakeStars) {
        res.status(400).json({ error: 'Недостаточно звёзд для апгрейда.' });
        return;
      }
      user.stars -= stakeStars;
    }

    const targetValue = Math.max(0, Math.min(1000000, Math.round(Number(targetGift.starsValue) || 0)));
    user.gamesPlayed += 1;
    applyWagerAccruals(user, wagerValue, won ? targetValue : 0);

    if (won) {
      const newGift: StoredGift = {
        uid: `u_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        prizeId: String(targetGift.prizeId || 'gift').slice(0, 80),
        name: String(targetGift.name).slice(0, 80),
        rarity: ['common', 'rare', 'epic', 'legendary'].includes(targetGift.rarity) ? targetGift.rarity : 'rare',
        starsValue: targetValue,
        icon: String(targetGift.icon || 'gift').slice(0, 32),
        emoji: String(targetGift.emoji || '🎁').slice(0, 16),
        isNft: Boolean(targetGift.isNft),
        obtainedAt: Date.now(),
      };
      user.inventory = [newGift, ...user.inventory].slice(0, 120);
      user.totalWon += targetValue;
    }

    pushHistory(
      user,
      'Апгрейдер',
      stakedGiftUid ? 0 : -stakeStars,
      `${won ? 'Успех' : 'Мимо'}: ${stakeLabel} → ${targetGift.emoji} ${targetGift.name}`
    );
    scheduleSave();
    res.json({ ok: true, profile: serializeUserForClient(user) });
  });

  // Cases opening (enforces 24h cooldown on daily case server-side)
  app.post('/api/me/cases', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }
    const isDaily = Boolean(req.body?.isDaily);
    const caseName = String(req.body?.caseName || 'Кейс').slice(0, 80);
    const priceEach = Math.max(0, Math.round(Number(req.body?.priceEach) || 0));
    const prizes = Array.isArray(req.body?.prizes) ? req.body.prizes.slice(0, 5) : [];
    if (prizes.length === 0) {
      res.status(400).json({ error: 'Пустой результат кейса.' });
      return;
    }

    if (isDaily) {
      if (user.lastDailyCaseAt && Date.now() < user.lastDailyCaseAt + DAILY_CASE_COOLDOWN_MS) {
        res.status(400).json({ error: 'Ежедневный кейс уже открыт. Подождите 24 часа.' });
        return;
      }
      user.lastDailyCaseAt = Date.now();
    } else {
      const totalCost = priceEach * prizes.length;
      if (totalCost <= 0 || user.stars < totalCost) {
        res.status(400).json({ error: 'Недостаточно звёзд для открытия кейса.' });
        return;
      }
      user.stars -= totalCost;
      applyWagerAccruals(
        user,
        totalCost,
        prizes.reduce((s: number, p: { starsValue?: number }) => s + Math.max(0, Number(p?.starsValue) || 0), 0)
      );
    }

    let starsWon = 0;
    const addedGifts: StoredGift[] = [];
    for (const p of prizes as Array<{
      id?: string;
      name?: string;
      rarity?: StoredGift['rarity'];
      starsValue?: number;
      icon?: string;
      emoji?: string;
      isNft?: boolean;
      isStarsOnly?: boolean;
    }>) {
      const val = Math.max(0, Math.min(isDaily ? 3 : 500000, Math.round(Number(p.starsValue) || 0)));
      if (p.isStarsOnly || isDaily) {
        starsWon += val;
      } else {
        addedGifts.push({
          uid: `c_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          prizeId: String(p.id || 'gift').slice(0, 80),
          name: String(p.name || 'Подарок').slice(0, 80),
          rarity: p.rarity && ['common', 'rare', 'epic', 'legendary'].includes(p.rarity) ? p.rarity : 'common',
          starsValue: val,
          icon: String(p.icon || 'gift').slice(0, 32),
          emoji: String(p.emoji || '🎁').slice(0, 16),
          isNft: Boolean(p.isNft),
          obtainedAt: Date.now(),
        });
      }
    }

    if (starsWon > 0) {
      user.stars += starsWon;
      user.totalWon += starsWon;
    }
    user.inventory = [...addedGifts, ...user.inventory].slice(0, 120);
    user.casesOpened += prizes.length;
    const netDelta = starsWon - (isDaily ? 0 : priceEach * prizes.length);
    const summary = prizes
      .map((p: { emoji?: string; name?: string }) => `${p?.emoji || '🎁'} ${p?.name || ''}`)
      .slice(0, 3)
      .join(', ');
    pushHistory(user, caseName, netDelta, summary);
    scheduleSave();
    res.json({ ok: true, profile: serializeUserForClient(user) });
  });

  // Sell gift from inventory
  app.post('/api/me/sell-gift', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }
    const uid = String(req.body?.uid || '');
    const idx = user.inventory.findIndex((g) => g.uid === uid);
    if (idx === -1) {
      res.status(404).json({ error: 'Подарок не найден.' });
      return;
    }
    const [gift] = user.inventory.splice(idx, 1);
    user.stars += gift.starsValue;
    pushHistory(user, 'Продажа подарка', gift.starsValue, `${gift.emoji} ${gift.name}`);
    scheduleSave();
    res.json({ ok: true, profile: serializeUserForClient(user) });
  });

  // Claim Rakeback (1% of wager, minimum 1 ★)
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
      res.status(400).json({ error: 'Минимум для вывода рейкбека — 1 ★.' });
      return;
    }
    user.rakebackAccrued = round2(user.rakebackAccrued - claimable);
    user.stars += claimable;
    pushHistory(user, 'Рейкбек (1%)', claimable, `Начислен рейкбек +${claimable} ★`);
    flushDbNow();
    res.json({ ok: true, claimed: claimable, profile: serializeUserForClient(user) });
  });

  // Claim Cashback (5% of net losses, minimum 1 ★)
  app.post('/api/me/claim-cashback', (req, res) => {
    const verified = requireVerifiedUser(req, res);
    if (!verified) return;
    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }
    const claimable = Math.floor(user.cashbackAccrued);
    if (claimable < 1) {
      res.status(400).json({ error: 'Минимум для вывода кешбэка — 1 ★.' });
      return;
    }
    user.cashbackAccrued = round2(user.cashbackAccrued - claimable);
    user.stars += claimable;
    pushHistory(user, 'Кешбэк (5%)', claimable, `Возврат кешбэка +${claimable} ★`);
    flushDbNow();
    res.json({ ok: true, claimed: claimable, profile: serializeUserForClient(user) });
  });

  // Create real Telegram Stars (XTR) invoice link (minimum 10 Stars)
  app.post('/api/payments/stars-invoice', async (req, res) => {
    const verified = getVerifiedUser(req);
    const amountRaw = Number(req.body?.amount);
    const amount = Number.isFinite(amountRaw) ? Math.round(amountRaw) : 0;
    const sendToChat = Boolean(req.body?.sendToChat);

    if (verified) {
      const u = upsertBotUser(verified);
      if (u.banned) {
        res.status(403).json({ error: u.banReason || 'Ваш аккаунт заблокирован.' });
        return;
      }
    }

    if (amount < MIN_BET_STARS || amount > 100000) {
      res.status(400).json({ error: `Сумма пополнения должна быть от ${MIN_BET_STARS} до 100 000 ★` });
      return;
    }

    const token = getBotToken();
    if (!token) {
      res.status(503).json({
        configured: false,
        error: 'Бот не подключён: задайте TELEGRAM_BOT_TOKEN в настройках сервера.',
      });
      return;
    }

    cleanupOldPendingPayments();
    const userPart = verified ? String(verified.id) : 'guest';
    const payload = `eg_stars_${userPart}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const rates = await fetchMarketRates();
    const rubAmount = Math.round(amount * rates.starsRubRate * 100) / 100;

    try {
      const invoiceParams = {
        title: `Пополнение ${amount} ★`,
        description: `Зачисление ${amount} звёзд на баланс EasyGames`,
        payload,
        provider_token: '',
        currency: 'XTR',
        prices: [{ label: `${amount} звёзд`, amount }],
      };

      const linkResp = (await telegramApi('createInvoiceLink', invoiceParams)) as {
        ok?: boolean;
        result?: string;
        description?: string;
      } | null;

      if (!linkResp?.ok || typeof linkResp.result !== 'string') {
        res.status(502).json({
          configured: true,
          error: linkResp?.description || 'Не удалось создать инвойс Telegram Stars.',
        });
        return;
      }

      const db = getDb();
      db.payments[payload] = {
        payload,
        telegramId: verified?.id,
        method: 'stars',
        amount,
        rubAmount,
        status: 'pending',
        createdAt: Date.now(),
      };
      flushDbNow();

      let sentToChat = false;
      if (sendToChat && verified?.id) {
        const msgResp = (await telegramApi('sendInvoice', {
          chat_id: verified.id,
          ...invoiceParams,
        })) as { ok?: boolean } | null;
        sentToChat = Boolean(msgResp?.ok);
      }

      res.json({
        configured: true,
        invoiceUrl: linkResp.result,
        amount,
        payload,
        sentToChat,
      });
    } catch {
      res.status(502).json({ error: 'Ошибка соединения с Telegram Bot API.' });
    }
  });

  // Verify & credit a paid Telegram Stars invoice (persistent & idempotent)
  app.get('/api/payments/status/:payload', (req, res) => {
    const payload = String(req.params.payload || '').trim();
    if (!/^[a-zA-Z0-9_\-]{8,128}$/.test(payload)) {
      res.status(400).json({ error: 'Некорректный идентификатор платежа' });
      return;
    }
    const db = getDb();
    const record = db.payments[payload];
    if (!record) {
      res.json({ found: false, paid: false, status: 'not_found', amount: 0 });
      return;
    }

    if (record.status === 'paid' && record.telegramId) {
      const result = creditUserDeposit(payload);
      res.json({
        found: true,
        paid: true,
        newlyCredited: result.credited,
        status: result.payment?.status || 'credited',
        amount: record.amount,
        balance: result.user?.stars,
      });
      return;
    }

    res.json({
      found: true,
      paid: record.status === 'paid' || record.status === 'credited',
      newlyCredited: false,
      status: record.status,
      amount: record.amount,
      balance: record.telegramId ? db.users[String(record.telegramId)]?.stars : undefined,
    });
  });

  // Build Tonkeeper / Wallet crypto top-up intent and save pending record for admin approval
  app.post('/api/payments/ton-intent', async (req, res) => {
    const verified = getVerifiedUser(req);
    const starsRaw = Number(req.body?.amount);
    const stars = Number.isFinite(starsRaw) ? Math.round(starsRaw) : 0;

    if (stars < MIN_BET_STARS || stars > 1000000) {
      res.status(400).json({ error: `Сумма должна быть от ${MIN_BET_STARS} ★` });
      return;
    }

    const address = getTonAddress();
    const rates = await fetchMarketRates();
    const rubAmount = Math.round(stars * rates.starsRubRate * 100) / 100;
    const tonAmount = Math.max(0.01, Math.round((rubAmount / rates.tonRubRate) * 1000) / 1000);
    const nanoTon = Math.round(tonAmount * 1_000_000_000);
    const userLabel = verified ? String(verified.id) : 'guest';
    const shortRand = crypto.randomBytes(2).toString('hex').toUpperCase();
    const comment = `EG-${userLabel}-${stars}-${shortRand}`;
    const payload = `eg_ton_${userLabel}_${Date.now()}_${shortRand}`;

    if (verified) {
      const db = getDb();
      db.payments[payload] = {
        payload,
        telegramId: verified.id,
        method: 'ton',
        amount: stars,
        tonAmount,
        rubAmount,
        comment,
        status: 'pending',
        createdAt: Date.now(),
      };
      flushDbNow();
    }

    if (!address) {
      res.json({
        configured: false,
        payload,
        tonAmount,
        rubAmount,
        stars,
        comment,
        error: 'Задайте TON_DEPOSIT_ADDRESS в настройках сервера для приёма TON.',
      });
      return;
    }

    const encodedComment = encodeURIComponent(comment);
    res.json({
      configured: true,
      payload,
      address,
      tonAmount,
      rubAmount,
      stars,
      comment,
      tonkeeperUrl: `https://app.tonkeeper.com/transfer/${encodeURIComponent(address)}?amount=${nanoTon}&text=${encodedComment}`,
      walletUrl: `ton://transfer/${encodeURIComponent(address)}?amount=${nanoTon}&text=${encodedComment}`,
    });
  });

  // Real Telegram channel subscription check via getChatMember (verified ID only)
  app.post('/api/telegram/check-subscription', async (req, res) => {
    const channel = getChannelUsername();
    const verified = getVerifiedUser(req);

    if (!verified) {
      res.json({
        configured: Boolean(getBotToken()),
        subscribed: false,
        channel,
        error: 'Откройте EasyGames через Telegram-бота @EasyGameesBot для проверки подписки.',
      });
      return;
    }

    const user = upsertBotUser(verified);
    if (user.banned) {
      res.status(403).json({ error: user.banReason || 'Ваш аккаунт заблокирован.' });
      return;
    }
    if (user.channelRewardClaimed) {
      res.json({
        configured: true,
        subscribed: true,
        alreadyClaimed: true,
        channel,
        profile: serializeUserForClient(user),
      });
      return;
    }

    const token = getBotToken();
    if (!token) {
      res.json({
        configured: false,
        subscribed: false,
        channel,
        error: 'Бот ещё не подключён на сервере.',
      });
      return;
    }

    try {
      const resp = (await telegramApi('getChatMember', {
        chat_id: channel,
        user_id: verified.id,
      })) as { ok?: boolean; result?: { status?: string }; description?: string } | null;

      if (!resp?.ok || !resp.result?.status) {
        res.json({
          configured: true,
          subscribed: false,
          channel,
          error:
            resp?.description ||
            `Не удалось проверить подписку. Убедитесь, что бот добавлен администратором в ${channel}.`,
        });
        return;
      }

      const status = resp.result.status;
      const subscribed =
        status === 'creator' ||
        status === 'administrator' ||
        status === 'member' ||
        status === 'restricted';

      if (subscribed && !user.channelRewardClaimed) {
        user.channelSubscribed = true;
        user.channelRewardClaimed = true;
        user.stars += CHANNEL_REWARD_STARS;
        user.totalWon += CHANNEL_REWARD_STARS;
        pushHistory(user, 'Подписка на канал', CHANNEL_REWARD_STARS, `Подписка ${channel} подтверждена`);
        flushDbNow();
      }

      res.json({
        configured: true,
        subscribed,
        status,
        channel,
        rewarded: subscribed,
        profile: serializeUserForClient(user),
      });
    } catch {
      res.json({
        configured: true,
        subscribed: false,
        channel,
        error: 'Ошибка запроса к Telegram Bot API.',
      });
    }
  });

  // =========================================================================
  // ADMIN PANEL API (strictly locked to Telegram ID 8424948291 via HMAC auth)
  // =========================================================================
  app.get('/api/admin/overview', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const db = getDb();
    const usersList = Object.values(db.users);
    const paymentsList = Object.values(db.payments).sort((a, b) => b.createdAt - a.createdAt);

    res.json({
      adminId: ADMIN_TELEGRAM_ID,
      stats: {
        totalUsers: usersList.length,
        bannedUsers: usersList.filter((u) => u.banned).length,
        totalStarsInEconomy: usersList.reduce((s, u) => s + u.stars, 0),
        totalDeposited: usersList.reduce((s, u) => s + u.totalDeposited, 0),
        totalWagered: usersList.reduce((s, u) => s + u.totalWagered, 0),
        pendingTonPayments: paymentsList.filter((p) => p.method === 'ton' && p.status === 'pending').length,
      },
      pendingPayments: paymentsList.filter((p) => p.status === 'pending').slice(0, 40),
      recentPayments: paymentsList.slice(0, 40),
      logs: db.adminLogs.slice(0, 50),
    });
  });

  app.get('/api/admin/users', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const q = String(req.query.q || '').trim().toLowerCase();
    const db = getDb();
    const rows = Object.values(db.users)
      .filter((u) => {
        if (!q) return true;
        return (
          String(u.telegramId).includes(q) ||
          u.firstName.toLowerCase().includes(q) ||
          (u.username || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .slice(0, 100)
      .map((u) => ({
        telegramId: u.telegramId,
        firstName: u.firstName,
        username: u.username || '',
        stars: u.stars,
        totalWon: u.totalWon,
        totalWagered: u.totalWagered,
        totalDeposited: u.totalDeposited,
        rakebackAccrued: round2(u.rakebackAccrued),
        cashbackAccrued: round2(u.cashbackAccrued),
        gamesPlayed: u.gamesPlayed,
        banned: u.banned,
        banReason: u.banReason || '',
        lastSeenAt: u.lastSeenAt,
      }));
    res.json({ users: rows });
  });

  app.post('/api/admin/users/:id/stars', async (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Некорректный Telegram ID.' });
      return;
    }
    const mode = req.body?.mode as 'add' | 'sub' | 'set';
    const amountRaw = Number(req.body?.amount);
    const amount = Number.isFinite(amountRaw) ? Math.round(amountRaw) : -1;
    const reason = String(req.body?.reason || '').trim().slice(0, 120);

    if (!['add', 'sub', 'set'].includes(mode) || amount < 0 || amount > 10_000_000) {
      res.status(400).json({ error: 'Укажите корректную операцию и сумму.' });
      return;
    }

    const target = upsertBotUser({ id: targetId });
    const prevStars = target.stars;
    if (mode === 'add') {
      target.stars += amount;
      pushHistory(target, 'Начисление админа', amount, reason || `Выдано +${amount} ★`);
    } else if (mode === 'sub') {
      target.stars = Math.max(0, target.stars - amount);
      pushHistory(target, 'Списание админа', -(prevStars - target.stars), reason || `Списано −${amount} ★`);
    } else {
      target.stars = amount;
      pushHistory(target, 'Корректировка баланса', target.stars - prevStars, reason || `Баланс установлен: ${amount} ★`);
    }

    addAdminLog(
      admin.id,
      `balance_${mode}`,
      `${prevStars} → ${target.stars} ★${reason ? ` (${reason})` : ''}`,
      targetId
    );

    if (mode === 'add' && amount > 0 && req.body?.notify !== false) {
      await telegramApi('sendMessage', {
        chat_id: targetId,
        text: `🎁 Администратор начислил вам +${amount} ★${reason ? `\nПричина: ${reason}` : ''}\nТекущий баланс: ${target.stars} ★`,
      }).catch(() => {});
    }

    res.json({ ok: true, user: serializeUserForClient(target) });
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
    const reason = String(req.body?.reason || '').trim().slice(0, 160);
    const target = upsertBotUser({ id: targetId });
    target.banned = banned;
    target.banReason = banned ? reason || 'Нарушение правил сервиса.' : undefined;
    flushDbNow();
    addAdminLog(admin.id, banned ? 'ban' : 'unban', reason || (banned ? 'Заблокирован' : 'Разблокирован'), targetId);
    res.json({ ok: true, banned: target.banned, banReason: target.banReason || '' });
  });

  app.post('/api/admin/payments/:payload/approve', async (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const payload = String(req.params.payload || '').trim();
    const result = creditUserDeposit(payload);
    if (!result.payment) {
      res.status(404).json({ error: 'Платёж не найден.' });
      return;
    }
    addAdminLog(
      admin.id,
      'approve_payment',
      `Подтверждён платёж ${result.payment.method.toUpperCase()} +${result.payment.amount} ★ (${payload})`,
      result.payment.telegramId
    );
    if (result.credited && result.payment.telegramId && result.user) {
      await telegramApi('sendMessage', {
        chat_id: result.payment.telegramId,
        text: `✅ Пополнение подтверждено!\nЗачислено: +${result.payment.amount} ★\nБаланс: ${result.user.stars} ★`,
      }).catch(() => {});
    }
    res.json({ ok: true, credited: result.credited, payment: result.payment });
  });

  // =========================================================================
  // Telegram Bot Updates (webhook + long polling)
  // =========================================================================
  async function handleStartMessage(chatId: number) {
    const webAppUrl = (process.env.WEBAPP_URL || process.env.APP_URL || '').trim();
    const channelUrl = (process.env.TELEGRAM_CHANNEL_URL || 'https://t.me/NewsEasyGames').trim();

    const inlineKeyboard: Array<Array<Record<string, unknown>>> = [];
    if (webAppUrl.startsWith('https://')) {
      inlineKeyboard.push([
        {
          text: '🎮 Открыть EasyGames',
          web_app: { url: webAppUrl },
        },
      ]);
    }
    inlineKeyboard.push([{ text: 'Канал EasyGames', url: channelUrl }]);

    try {
      await telegramApi('sendMessage', {
        chat_id: chatId,
        text:
          '❄️ EasyGames — Telegram-игры и коллекционные подарки.\n\n' +
          'Внутри: Апгрейдер (NFT и подарки TG), Ракетка, Плинко, Гифтопад, MineSlot, Мины, Башня и Дорога подарков.\n' +
          'Доступны рейкбек 1%, кешбэк 5% и пополнение через Telegram Stars и TON.',
        reply_markup: { inline_keyboard: inlineKeyboard },
      });
    } catch {
      // ignore transient errors
    }
  }

  async function processUpdate(update: Record<string, unknown>) {
    // 1. Telegram Stars pre_checkout_query (must answer within 10s!)
    const preCheckout = update?.pre_checkout_query as {
      id?: string;
      from?: { id?: number; first_name?: string; username?: string };
      currency?: string;
      total_amount?: number;
      invoice_payload?: string;
    } | undefined;
    if (preCheckout?.id) {
      const payload = String(preCheckout.invoice_payload || '');
      const db = getDb();
      const known = db.payments[payload];
      const userId = preCheckout.from?.id;
      const user = userId ? getBotUser(userId) : null;
      const isCurrencyValid = preCheckout.currency === 'XTR';
      const isPayloadValid = Boolean(known || payload.startsWith('eg_stars_'));
      const isNotBanned = !user?.banned;
      const isAmountValid = !known || Number(preCheckout.total_amount) === known.amount;

      const ok = isCurrencyValid && isPayloadValid && isNotBanned && isAmountValid;
      let errorMessage = 'Платёж устарел. Попробуйте создать счёт заново.';
      if (!isNotBanned) errorMessage = 'Ваш аккаунт заблокирован.';
      else if (!isCurrencyValid) errorMessage = 'Поддерживается только оплата в Telegram Stars (XTR).';

      await telegramApi('answerPreCheckoutQuery', {
        pre_checkout_query_id: preCheckout.id,
        ok,
        error_message: ok ? undefined : errorMessage,
      }).catch(() => {});
      return;
    }

    const message = update?.message as {
      chat?: { id?: number };
      from?: { id?: number; first_name?: string; username?: string };
      text?: string;
      successful_payment?: {
        invoice_payload?: string;
        total_amount?: number;
        currency?: string;
        telegram_payment_charge_id?: string;
      };
    } | undefined;

    // Auto-register ANY real bot user on message so they appear in admin & leaderboard
    if (message?.from?.id) {
      upsertBotUser({
        id: message.from.id,
        firstName: message.from.first_name,
        username: message.from.username,
      });
    }

    // 2. Successful Telegram Stars payment — persist & credit server-side immediately!
    if (message?.successful_payment?.invoice_payload) {
      const sp = message.successful_payment;
      const payload = String(sp.invoice_payload);
      const amount = Math.max(0, Math.round(Number(sp.total_amount) || 0));
      const chargeId = sp.telegram_payment_charge_id;
      const payerId = message.from?.id || message.chat?.id;
      const db = getDb();

      if (!db.payments[payload]) {
        db.payments[payload] = {
          payload,
          telegramId: payerId,
          method: 'stars',
          amount,
          status: 'paid',
          telegramChargeId: chargeId,
          createdAt: Date.now(),
          paidAt: Date.now(),
        };
      } else if (!db.payments[payload].telegramId && payerId) {
        db.payments[payload].telegramId = payerId;
      }

      const result = creditUserDeposit(payload, chargeId);
      if (message.chat?.id) {
        const balanceLine = result.user ? `\nТекущий баланс: ${result.user.stars} ★` : '';
        await telegramApi('sendMessage', {
          chat_id: message.chat.id,
          text: `✅ Оплата получена! Зачислено +${amount} ★ на баланс EasyGames.${balanceLine}`,
        }).catch(() => {});
      }
      return;
    }

    const chatId = message?.chat?.id;
    const text = typeof message?.text === 'string' ? message.text.trim() : '';
    if (chatId && text.startsWith('/start')) {
      await handleStartMessage(chatId);
    }
  }

  // Telegram webhook (handles /start, pre_checkout_query, successful_payment)
  app.post('/api/telegram/webhook', async (req, res) => {
    res.sendStatus(200);
    if (!getBotToken()) return;
    if (req.body && typeof req.body === 'object') {
      await processUpdate(req.body as Record<string, unknown>);
    }
  });

  // Automatic long polling when no webhook is active
  async function startBotPolling() {
    const token = getBotToken();
    if (!token || process.env.TELEGRAM_WEBHOOK_ONLY === 'true') return;
    try {
      const info = (await telegramApi('getWebhookInfo')) as {
        ok?: boolean;
        result?: { url?: string };
      } | null;
      if (info?.ok && info.result?.url) {
        return;
      }
    } catch {
      // continue
    }

    let offset = 0;
    let active = true;
    const pollLoop = async () => {
      while (active) {
        try {
          const data = (await telegramApi('getUpdates', {
            offset,
            timeout: 20,
            allowed_updates: ['message', 'pre_checkout_query'],
          })) as {
            ok?: boolean;
            error_code?: number;
            result?: Array<Record<string, unknown> & { update_id: number }>;
          } | null;

          if (!data?.ok) {
            if (data?.error_code === 409) {
              active = false;
              return;
            }
            await new Promise((r) => setTimeout(r, 4000));
            continue;
          }

          for (const upd of data.result || []) {
            offset = upd.update_id + 1;
            await processUpdate(upd);
          }
        } catch {
          await new Promise((r) => setTimeout(r, 4000));
        }
      }
    };

    void pollLoop();
    console.log('EasyGames Telegram bot polling started');
  }

  void startBotPolling();

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EasyGames server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
