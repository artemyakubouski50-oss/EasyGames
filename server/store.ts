import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface StoredGift {
  uid: string;
  prizeId: string;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  starsValue: number;
  icon: string;
  emoji: string;
  isNft?: boolean;
  obtainedAt: number;
}

export interface StoredHistory {
  id: string;
  gameTitle: string;
  delta: number;
  detail: string;
  timestamp: number;
}

export interface BotUserRecord {
  telegramId: number;
  firstName: string;
  username?: string;
  stars: number;
  totalWon: number;
  totalWagered: number;
  totalLost: number;
  totalDeposited: number;
  rakebackAccrued: number; // fractional stars accrued at 1% of wager
  cashbackAccrued: number; // fractional stars accrued at 5% of net losses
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
  method: 'stars' | 'ton';
  amount: number; // Stars amount
  tonAmount?: number;
  rubAmount?: number;
  comment?: string;
  status: 'pending' | 'paid' | 'credited' | 'cancelled';
  telegramChargeId?: string;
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
  processedChargeIds: Record<string, string>; // telegram_payment_charge_id -> payload
  adminLogs: AdminLogRecord[];
}

export const RAKEBACK_RATE = 0.01; // 1% of every wager
export const CASHBACK_RATE = 0.05; // 5% of net loss

const DEFAULT_DB_PATH = process.env.EASYGAMES_DB_PATH
  ? path.resolve(process.env.EASYGAMES_DB_PATH)
  : path.resolve(process.cwd(), 'data', 'easygames-db.json');

function createEmptyDb(): DatabaseSchema {
  return {
    version: 1,
    users: {},
    payments: {},
    processedChargeIds: {},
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

export function getDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  try {
    if (fs.existsSync(DEFAULT_DB_PATH)) {
      const raw = fs.readFileSync(DEFAULT_DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      dbCache = {
        version: 1,
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        payments: parsed.payments && typeof parsed.payments === 'object' ? parsed.payments : {},
        processedChargeIds:
          parsed.processedChargeIds && typeof parsed.processedChargeIds === 'object'
            ? parsed.processedChargeIds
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

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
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
    stars: 0,
    totalWon: 0,
    totalWagered: 0,
    totalLost: 0,
    totalDeposited: 0,
    rakebackAccrued: 0,
    cashbackAccrued: 0,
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
    delta: Math.round(delta),
    detail: detail.slice(0, 160),
    timestamp: Date.now(),
  };
  user.history = [entry, ...user.history].slice(0, 40);
}

export function creditUserDeposit(
  payload: string,
  chargeId?: string
): { credited: boolean; payment: PaymentRecord | null; user: BotUserRecord | null } {
  const db = getDb();
  const payment = db.payments[payload];
  if (!payment) {
    return { credited: false, payment: null, user: null };
  }
  if (chargeId && db.processedChargeIds[chargeId] && db.processedChargeIds[chargeId] !== payload) {
    return { credited: false, payment, user: null };
  }
  if (payment.status === 'credited') {
    const user = payment.telegramId ? db.users[String(payment.telegramId)] || null : null;
    return { credited: false, payment, user };
  }

  const now = Date.now();
  payment.status = 'paid';
  payment.paidAt = payment.paidAt || now;
  if (chargeId) {
    payment.telegramChargeId = chargeId;
    db.processedChargeIds[chargeId] = payload;
  }

  if (payment.telegramId && payment.amount > 0) {
    const user = upsertBotUser({ id: payment.telegramId });
    user.stars = Math.max(0, Math.round(user.stars + payment.amount));
    user.totalDeposited = Math.max(0, Math.round(user.totalDeposited + payment.amount));
    const methodLabel = payment.method === 'stars' ? 'Telegram Stars' : 'Крипта (TON)';
    pushHistory(user, 'Пополнение', payment.amount, `${methodLabel} (+${payment.amount} ★)`);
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
      stars: u.stars,
      totalWon: u.totalWon,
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
