import crypto from 'crypto';

export const ADMIN_TELEGRAM_ID = 8424948291;

export interface VerifiedTelegramUser {
  id: number;
  firstName: string;
  username?: string;
  authDate: number;
}

/**
 * Cryptographically verifies Telegram Mini App `initData` using HMAC-SHA256
 * with the server's TELEGRAM_BOT_TOKEN. Prevents spoofing of user IDs (including admin ID).
 */
export function verifyTelegramInitData(
  initDataRaw: string | undefined | null,
  botToken: string | null,
  maxAgeSeconds: number = 7 * 86400
): VerifiedTelegramUser | null {
  if (!initDataRaw || !botToken) return null;
  const trimmed = initDataRaw.trim();
  if (trimmed.length < 10 || trimmed.length > 4096) return null;

  try {
    const params = new URLSearchParams(trimmed);
    const hash = params.get('hash');
    if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return null;

    const pairs: string[] = [];
    for (const [key, value] of params.entries()) {
      if (key === 'hash') continue;
      pairs.push(`${key}=${value}`);
    }
    pairs.sort();
    const dataCheckString = pairs.join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    const computedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    const a = Buffer.from(computedHash, 'hex');
    const b = Buffer.from(hash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const authDate = Number(params.get('auth_date') || '0');
    if (!Number.isFinite(authDate) || authDate <= 0) return null;
    const age = Math.floor(Date.now() / 1000) - authDate;
    if (age > maxAgeSeconds || age < -300) return null;

    const userRaw = params.get('user');
    if (!userRaw) return null;
    const parsedUser = JSON.parse(userRaw) as {
      id?: number;
      first_name?: string;
      username?: string;
    };
    const id = Number(parsedUser.id);
    if (!Number.isInteger(id) || id <= 0) return null;

    return {
      id,
      firstName: String(parsedUser.first_name || 'Игрок').trim().slice(0, 80),
      username: parsedUser.username
        ? (String(parsedUser.username).startsWith('@')
            ? String(parsedUser.username)
            : `@${parsedUser.username}`
          ).slice(0, 64)
        : undefined,
      authDate,
    };
  } catch {
    return null;
  }
}

export function isAdminTelegramId(telegramId: number | null | undefined): boolean {
  return telegramId === ADMIN_TELEGRAM_ID;
}
