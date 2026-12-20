import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Read bot token strictly from environment secrets (never hardcode tokens).
function getBotToken(): string | null {
  const raw = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return raw && raw.length > 10 ? raw : null;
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

async function startServer() {
  const app = express();
  app.use(express.json());

  // Safe status check: never exposes the bot token.
  app.get('/api/bot/status', async (_req, res) => {
    const token = getBotToken();
    if (!token) {
      res.json({ configured: false });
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
        });
        return;
      }
      res.json({ configured: false });
    } catch {
      res.json({ configured: false });
    }
  });

  async function handleStartMessage(chatId: number) {
    const webAppUrl = (process.env.WEBAPP_URL || process.env.APP_URL || '').trim();
    const supportUrl = (process.env.TELEGRAM_SUPPORT_URL || 'https://t.me/NewsEasyGames').trim();
    const channelUrl = (process.env.TELEGRAM_CHANNEL_URL || 'https://t.me/NewsEasyGames').trim();

    const inlineKeyboard: Array<Array<Record<string, unknown>>> = [];
    if (webAppUrl.startsWith('https://')) {
      inlineKeyboard.push([
        {
          text: '🎮 Играть',
          web_app: { url: webAppUrl },
        },
      ]);
    }
    inlineKeyboard.push([
      { text: 'Поддержка', url: supportUrl },
      { text: 'Канал', url: channelUrl },
    ]);

    try {
      await telegramApi('sendMessage', {
        chat_id: chatId,
        text:
          '❄️ EasyGames — новогодние подарки за игру!\n\n' +
          'Каждые 24 часа — бесплатный кейс.\n' +
          'Внутри: ракетка, апгрейдер, мины, плинко, MineSlot, гифтопад, Pepe Jump, самолётик и дорога подарков.',
        reply_markup: { inline_keyboard: inlineKeyboard },
      });
    } catch {
      // ignore transient network errors
    }
  }

  // Optional Telegram webhook handler responding to /start just like the reference video.
  app.post('/api/telegram/webhook', async (req, res) => {
    res.sendStatus(200);
    if (!getBotToken()) return;
    const message = req.body?.message;
    const chatId = message?.chat?.id;
    const text = typeof message?.text === 'string' ? message.text.trim() : '';
    if (!chatId || !text.startsWith('/start')) return;
    await handleStartMessage(chatId);
  });

  // Automatic long polling when TELEGRAM_BOT_TOKEN is set and no webhook is configured.
  async function startBotPolling() {
    const token = getBotToken();
    if (!token || process.env.TELEGRAM_WEBHOOK_ONLY === 'true') return;
    try {
      const info = (await telegramApi('getWebhookInfo')) as {
        ok?: boolean;
        result?: { url?: string };
      } | null;
      if (info?.ok && info.result?.url) {
        return; // Webhook is already active; do not conflict with it.
      }
    } catch {
      // continue to polling attempt
    }

    let offset = 0;
    let active = true;

    const pollLoop = async () => {
      while (active) {
        try {
          const data = (await telegramApi('getUpdates', {
            offset,
            timeout: 20,
            allowed_updates: ['message'],
          })) as {
            ok?: boolean;
            error_code?: number;
            result?: Array<{
              update_id: number;
              message?: { chat?: { id?: number }; text?: string };
            }>;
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
            const chatId = upd.message?.chat?.id;
            const text = typeof upd.message?.text === 'string' ? upd.message.text.trim() : '';
            if (chatId && text.startsWith('/start')) {
              await handleStartMessage(chatId);
            }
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
