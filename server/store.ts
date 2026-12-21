import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface StoredGift {
  uid: string;
  prizeId: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  priceRub: number;
  icon: string;
  emoji: string;
  image?: string;
  isNft?: boolean;
  obtainedAt: number;
}

export interface StoredHistory {
  id: string;
  gameTitle: string;
  delta: number; // RUB delta
  detail: string;
  timestamp: number;
}

export interface BotUserRecord {
  telegramId: number;
  firstName: string;
  username?: string;
  balanceRub: number;
  totalWon: number;
  totalWagered: number;
  totalLost: number;
  totalDeposited: number; // RUB equivalent
  totalDepositedTon: number;
  rakebackAccrued: number; // 1% of wager (RUB)
  cashbackAccrued: number; // 5% of net losses (RUB), claimable strictly on Sundays MSK
  lastCashbackClaimedSundayKey: string | null;
  tonWallet?: string;
  gamesPlayed: number;
  casesOpened: number;
  inventory: StoredGift[];
  history: StoredHistory[];
  channelSubscribed: boolean;
  channelRewardClaimed: boolean;
  lastDailyCaseAt: number | null;
  soundEnabled: boolean;
  banned: boolean;
  banReason?: string;
  createdAt: number;
  lastSeenAt: number;
}

export interface PaymentRecord {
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

export interface AdminLogRecord {
  id: string;
  adminId: number;
  targetTelegramId?: number;
  action: string;
  detail: string;
  timestamp: number;
}

export interface DatabaseSchema {
  version: number;
  users: Record<string, BotUserRecord>;
  payments: Record<string, PaymentRecord>;
  processedTxHashes: Record<string, string>; // txHash -> payload
  adminLogs: AdminLogRecord[];
}

export const RAKEBACK_RATE = 0.01; // 1% of every wager
export const CASHBACK_RATE = 0.05; // 5% of net loss, unlocked every Sunday

export interface SundayCashbackInfo {
  isSunday: boolean;
  currentSundayKey: string;
  nextSundayMs: number;
  msUntilNextSunday: number;
}

/**
 * Moscow time (UTC+3) Sunday window calculation for weekly cashback.
 */
export function getSundayCashbackInfo(nowMs: number = Date.now()): SundayCashbackInfo {
  const mskOffset = 3 * 60 * 60 * 1000;
  const mskDate = new Date(nowMs + mskOffset);
  const year = mskDate.getUTCFullYear();
  const month = mskDate.getUTCMonth();
  const date = mskDate.getUTCDate();
  const day = mskDate.getUTCDay(); // 0 = Sunday

  const isSunday = day === 0;
  const currentSundayDate = new Date(Date.UTC(year, month, date - day));
  const currentSundayKey = currentSundayDate.toISOString().slice(0, 10);

  if (isSunday) {
    return {
      isSunday: true,
      currentSundayKey,
      nextSundayMs: nowMs,
      msUntilNextSunday: 0,
    };
  }

  const daysToNext = 7 - day;
  const nextSundayMs = Date.UTC(year, month, date + daysToNext, 0, 0, 0, 0) - mskOffset;
  return {
    isSunday: false,
    currentSundayKey,
    nextSundayMs,
    msUntilNextSunday: Math.max(0, nextSundayMs - nowMs),
  };
}

export function isValidTonAddress(raw: string): boolean {
  const trimmed = raw.trim();
  return /^(UQ|EQ|kQ|0Q)[A-Za-z0-9_-]{46}$/.test(trimmed) || /^-?\d+:[a-fA-F0-9]{64}$/.test(trimmed);
}

const DEFAULT_DB_PATH = process.env.EASYGAMES_DB_PATH
  ? path.resolve(process.env.EASYGAMES_DB_PATH)
  : path.resolve(process.cwd(), 'data', 'easygames-db.json');

function createEmptyDb(): DatabaseSchema {
  return {
    version: 2,
    users: {},
    payments: {},
    processedTxHashes: {},
    adminLogs: [],
  };
}

let dbCache: DatabaseSchema | null = null;
let saveTimer: NodeJS.Timeout | null = null;

function ensureDbDir() {
  const dir = path.dirname(DEFAULT_DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function migrateGift(raw: Record<string, unknown>): StoredGift {
  const legacyVal = typeof raw.starsValue === 'number' ? Math.round(raw.starsValue * 1.8) : 0;
  const priceRub =
    typeof raw.priceRub === 'number' && Number.isFinite(raw.priceRub)
      ? Math.max(0, round2(raw.priceRub))
      : legacyVal;
  return {
    uid: String(raw.uid || `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    prizeId: String(raw.prizeId || 'gift'),
    name: String(raw.name || 'Подарок').slice(0, 80),
    rarity:
      raw.rarity === 'legendary' || raw.rarity === 'epic' || raw.rarity === 'rare'
        ? raw.rarity
        : 'common',
    priceRub,
    icon: String(raw.icon || 'gift'),
    emoji: String(raw.emoji || '🎁'),
    image: typeof raw.image === 'string' && raw.image.trim() ? raw.image.trim() : undefined,
    isNft: Boolean(raw.isNft),
    obtainedAt: typeof raw.obtainedAt === 'number' ? raw.obtainedAt : Date.now(),
  };
}

function migrateUser(raw: Record<string, unknown>, fallbackId: number): BotUserRecord {
  const legacyStars = typeof raw.stars === 'number' ? raw.stars : 0;
  const balanceRub =
    typeof raw.balanceRub === 'number' && Number.isFinite(raw.balanceRub)
      ? Math.max(0, round2(raw.balanceRub))
      : Math.max(0, round2(legacyStars * 1.8));
  const totalDeposited =
    typeof raw.totalDeposited === 'number' && Number.isFinite(raw.totalDeposited)
      ? Math.max(0, round2(raw.totalDeposited))
      : 0;
  const totalDepositedTon =
    typeof raw.totalDepositedTon === 'number' && Number.isFinite(raw.totalDepositedTon)
      ? Math.max(0, Math.round(raw.totalDepositedTon * 10000) / 10000)
      : 0;
  const invRaw = Array.isArray(raw.inventory) ? raw.inventory : [];
  const histRaw = Array.isArray(raw.history) ? raw.history : [];

  return {
    telegramId: typeof raw.telegramId === 'number' ? raw.telegramId : fallbackId,
    firstName: String(raw.firstName || 'Игрок').trim().slice(0, 80),
    username: typeof raw.username === 'string' && raw.username.trim() ? raw.username.trim() : undefined,
    balanceRub,
    totalWon: typeof raw.totalWon === 'number' && Number.isFinite(raw.totalWon) ? Math.max(0, round2(raw.totalWon)) : 0,
    totalWagered:
      typeof raw.totalWagered === 'number' && Number.isFinite(raw.totalWagered)
        ? Math.max(0, round2(raw.totalWagered))
        : 0,
    totalLost:
      typeof raw.totalLost === 'number' && Number.isFinite(raw.totalLost)
        ? Math.max(0, round2(raw.totalLost))
        : 0,
    totalDeposited,
    totalDepositedTon,
    rakebackAccrued:
      typeof raw.rakebackAccrued === 'number' && Number.isFinite(raw.rakebackAccrued)
        ? Math.max(0, round2(raw.rakebackAccrued))
        : 0,
    cashbackAccrued:
      typeof raw.cashbackAccrued === 'number' && Number.isFinite(raw.cashbackAccrued)
        ? Math.max(0, round2(raw.cashbackAccrued))
        : 0,
    lastCashbackClaimedSundayKey:
      typeof raw.lastCashbackClaimedSundayKey === 'string' ? raw.lastCashbackClaimedSundayKey : null,
    tonWallet:
      typeof raw.tonWallet === 'string' && isValidTonAddress(raw.tonWallet) ? raw.tonWallet.trim() : undefined,
    gamesPlayed: typeof raw.gamesPlayed === 'number' ? Math.max(0, Math.round(raw.gamesPlayed)) : 0,
    casesOpened: typeof raw.casesOpened === 'number' ? Math.max(0, Math.round(raw.casesOpened)) : 0,
    inventory: invRaw.map((g) => migrateGift((g || {}) as Record<string, unknown>)).slice(0, 80),
    history: histRaw
      .map((h) => {
        const rec = (h || {}) as Record<string, unknown>;
        return {
          id: String(rec.id || `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
          gameTitle: String(rec.gameTitle || 'Игра').slice(0, 80),
          delta: typeof rec.delta === 'number' && Number.isFinite(rec.delta) ? round2(rec.delta) : 0,
          detail: String(rec.detail || '').slice(0, 160),
          timestamp: typeof rec.timestamp === 'number' ? rec.timestamp : Date.now(),
        };
      })
      .slice(0, 40),
    channelSubscribed: Boolean(raw.channelSubscribed),
    channelRewardClaimed: Boolean(raw.channelRewardClaimed),
    lastDailyCaseAt: typeof raw.lastDailyCaseAt === 'number' ? raw.lastDailyCaseAt : null,
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true,
    banned: Boolean(raw.banned),
    banReason: typeof raw.banReason === 'string' ? raw.banReason : undefined,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    lastSeenAt: typeof raw.lastSeenAt === 'number' ? raw.lastSeenAt : Date.now(),
  };
}

export function getDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  try {
    if (fs.existsSync(DEFAULT_DB_PATH)) {
      const raw = fs.readFileSync(DEFAULT_DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema> & {
        users?: Record<string, Record<string, unknown>>;
        payments?: Record<string, Record<string, unknown>>;
        processedTxHashes?: Record<string, string>;
        adminLogs?: AdminLogRecord[];
      };

      const users: Record<string, BotUserRecord> = {};
      if (parsed.users && typeof parsed.users === 'object') {
        for (const [key, val] of Object.entries(parsed.users)) {
          const idNum = Number(key);
          if (Number.isInteger(idNum) && idNum > 0 && val && typeof val === 'object') {
            users[key] = migrateUser(val, idNum);
          }
        }
      }

      const payments: Record<string, PaymentRecord> = {};
      if (parsed.payments && typeof parsed.payments === 'object') {
        for (const [key, val] of Object.entries(parsed.payments)) {
          if (!val || typeof val !== 'object') continue;
          if (val.method === 'ton') {
            payments[key] = {
              payload: String(val.payload || key),
              telegramId: typeof val.telegramId === 'number' ? val.telegramId : undefined,
              method: 'ton',
              rubAmount: typeof val.rubAmount === 'number' ? round2(val.rubAmount) : 0,
              tonAmount: typeof val.tonAmount === 'number' ? Math.round(val.tonAmount * 10000) / 10000 : 0,
              comment: String(val.comment || ''),
              senderWallet: typeof val.senderWallet === 'string' ? val.senderWallet : undefined,
              status:
                val.status === 'credited' || val.status === 'paid' || val.status === 'cancelled'
                  ? val.status
                  : 'pending',
              txHash: typeof val.txHash === 'string' ? val.txHash : undefined,
              createdAt: typeof val.createdAt === 'number' ? val.createdAt : Date.now(),
              paidAt: typeof val.paidAt === 'number' ? val.paidAt : undefined,
              creditedAt: typeof val.creditedAt === 'number' ? val.creditedAt : undefined,
            };
          }
        }
      }

      dbCache = {
        version: 2,
        users,
        payments,
        processedTxHashes:
          parsed.processedTxHashes && typeof parsed.processedTxHashes === 'object'
            ? parsed.processedTxHashes
            : {},
        adminLogs: Array.isArray(parsed.adminLogs) ? parsed.adminLogs.slice(0, 120) : [],
      };
      return dbCache;
    }
  } catch (err) {
    console.error('Failed to read DB file, starting fresh:', err);
  }
  dbCache = createEmptyDb();
  return dbCache;
}

export function flushDbNow(): void {
  if (!dbCache) return;
  try {
    ensureDbDir();
    const tmpPath = `${DEFAULT_DB_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(dbCache, null, 2), 'utf8');
    fs.renameSync(tmpPath, DEFAULT_DB_PATH);
  } catch (err) {
    console.error('Failed to write DB file:', err);
  }
}

export function scheduleSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushDbNow();
  }, 150);
}

export function upsertBotUser(info: {
  id: number;
  firstName?: string;
  username?: string;
}): BotUserRecord {
  const db = getDb();
  const key = String(info.id);
  const now = Date.now();
  const existing = db.users[key];
  const cleanName = (info.firstName || existing?.firstName || 'Игрок').trim().slice(0, 80);
  const cleanUsername = info.username
    ? (info.username.startsWith('@') ? info.username : `@${info.username}`).slice(0, 64)
    : existing?.username;

  if (existing) {
    existing.firstName = cleanName;
    if (cleanUsername) existing.username = cleanUsername;
    existing.lastSeenAt = now;
    scheduleSave();
    return existing;
  }

  const created: BotUserRecord = {
    telegramId: info.id,
    firstName: cleanName,
    username: cleanUsername,
    balanceRub: 0,
    totalWon: 0,
    totalWagered: 0,
    totalLost: 0,
    totalDeposited: 0,
    totalDepositedTon: 0,
    rakebackAccrued: 0,
    cashbackAccrued: 0,
    lastCashbackClaimedSundayKey: null,
    gamesPlayed: 0,
    casesOpened: 0,
    inventory: [],
    history: [],
    channelSubscribed: false,
    channelRewardClaimed: false,
    lastDailyCaseAt: null,
    soundEnabled: true,
    banned: false,
    createdAt: now,
    lastSeenAt: now,
  };
  db.users[key] = created;
  flushDbNow();
  return created;
}

export function getBotUser(telegramId: number): BotUserRecord | null {
  const db = getDb();
  return db.users[String(telegramId)] || null;
}

export function pushHistory(user: BotUserRecord, gameTitle: string, delta: number, detail: string) {
  const entry: StoredHistory = {
    id: `${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    gameTitle: gameTitle.slice(0, 80),
    delta: round2(delta),
    detail: detail.slice(0, 160),
    timestamp: Date.now(),
  };
  user.history = [entry, ...user.history].slice(0, 40);
}

/**
 * Credits a verified TON deposit exactly once (idempotent by payload and blockchain txHash).
 */
export function creditTonDeposit(
  payload: string,
  source: 'toncenter' | 'admin',
  txHash?: string,
  paidTonOverride?: number
): { credited: boolean; payment: PaymentRecord | null; user: BotUserRecord | null } {
  const db = getDb();
  const payment = db.payments[payload];
  if (!payment) {
    return { credited: false, payment: null, user: null };
  }
  if (txHash && db.processedTxHashes[txHash] && db.processedTxHashes[txHash] !== payload) {
    return { credited: false, payment, user: null };
  }
  if (payment.status === 'credited') {
    const user = payment.telegramId ? db.users[String(payment.telegramId)] || null : null;
    return { credited: false, payment, user };
  }

  const now = Date.now();
  payment.status = 'paid';
  payment.paidAt = payment.paidAt || now;
  if (txHash) {
    payment.txHash = txHash;
    db.processedTxHashes[txHash] = payload;
  }

  if (payment.telegramId && payment.rubAmount > 0) {
    const user = upsertBotUser({ id: payment.telegramId });
    const creditedTon =
      typeof paidTonOverride === 'number' && paidTonOverride > 0
        ? Math.round(paidTonOverride * 10000) / 10000
        : payment.tonAmount;

    user.balanceRub = Math.max(0, round2(user.balanceRub + payment.rubAmount));
    user.totalDeposited = Math.max(0, round2(user.totalDeposited + payment.rubAmount));
    user.totalDepositedTon = Math.max(
      0,
      Math.round((user.totalDepositedTon + creditedTon) * 10000) / 10000
    );
    const label = source === 'admin' ? 'TON (подтверждено админом)' : 'TON (блокчейн)';
    pushHistory(
      user,
      'Пополнение TON',
      payment.rubAmount,
      `${label}: +${payment.rubAmount} ₽ (${creditedTon.toFixed(3)} TON)`
    );
    payment.status = 'credited';
    payment.creditedAt = now;
    flushDbNow();
    return { credited: true, payment, user };
  }

  flushDbNow();
  return { credited: false, payment, user: null };
}

export function addAdminLog(adminId: number, action: string, detail: string, targetTelegramId?: number) {
  const db = getDb();
  const log: AdminLogRecord = {
    id: `adm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    adminId,
    targetTelegramId,
    action: action.slice(0, 64),
    detail: detail.slice(0, 200),
    timestamp: Date.now(),
  };
  db.adminLogs = [log, ...db.adminLogs].slice(0, 120);
  flushDbNow();
}

export function buildLeaderboard(currentTelegramId?: number | null) {
  const db = getDb();
  return Object.values(db.users)
    .filter((u) => !u.banned && (u.totalWon > 0 || u.gamesPlayed > 0 || u.casesOpened > 0 || u.totalDeposited > 0))
    .sort((a, b) => {
      if (b.totalWon !== a.totalWon) return b.totalWon - a.totalWon;
      if (b.gamesPlayed !== a.gamesPlayed) return b.gamesPlayed - a.gamesPlayed;
      return b.lastSeenAt - a.lastSeenAt;
    })
    .slice(0, 50)
    .map((u) => ({
      uid: String(u.telegramId),
      telegramId: u.telegramId,
      displayName: u.firstName || 'Игрок',
      handle: u.username || `ID ${String(u.telegramId).slice(-4)}`,
      avatarInitial: (u.firstName || 'E').slice(0, 1).toUpperCase(),
      balanceRub: round2(u.balanceRub),
      totalWon: round2(u.totalWon),
      gamesPlayed: u.gamesPlayed,
      updatedAt: u.lastSeenAt,
      isCurrentUser: Boolean(currentTelegramId && u.telegramId === currentTelegramId),
    }));
}

export function cleanupOldPendingPayments() {
  const db = getDb();
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  let changed = false;
  for (const [k, v] of Object.entries(db.payments)) {
    if (v.status === 'pending' && v.createdAt < cutoff) {
      delete db.payments[k];
      changed = true;
    }
  }
  if (changed) scheduleSave();
}
