import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// Ephemeral HMAC key fallback if not configured in env
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Lightweight in-memory rate limiter for public spam-sensitive routes
interface RateBucket {
  count: number;
  resetAt: number;
}
const rateBuckets = new Map<string, RateBucket>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

// Strict cleanup to avoid unbounded memory growth
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets.entries()) {
    if (now > v.resetAt) rateBuckets.delete(k);
  }
}, 60_000).unref();

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Rate-limit gate for public visitor comments / messages (prevents rapid spam)
app.post('/api/rate-check', (req: Request, res: Response) => {
  const action = typeof req.body?.action === 'string' ? req.body.action : 'comment';
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const key = `${action}:${ip}`;
  const allowed =
    action === 'message'
      ? checkRateLimit(key, 3, 60_000)
      : action === 'memory'
      ? checkRateLimit(key, 4, 60_000)
      : action === 'forum'
      ? checkRateLimit(key, 5, 60_000)
      : action === 'forumComment'
      ? checkRateLimit(key, 6, 45_000)
      : action === 'memoryReply'
      ? checkRateLimit(key, 6, 45_000)
      : checkRateLimit(key, 5, 45_000);

  if (!allowed) {
    res.status(429).json({
      allowed: false,
      error: 'Bạn gửi thao tác quá nhanh. Vui lòng chờ một chút rồi thử lại.',
    });
    return;
  }
  res.json({ allowed: true });
});

// Resolve SoundCloud short links (on.soundcloud.com) safely with SSRF protections
const ALLOWED_SC_HOSTS = new Set([
  'on.soundcloud.com',
  'soundcloud.com',
  'www.soundcloud.com',
  'm.soundcloud.com',
]);

app.get('/api/music/resolve', async (req: Request, res: Response) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!rawUrl || rawUrl.length > 500) {
    res.status(400).json({ error: 'URL không hợp lệ.' });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).json({ error: 'Định dạng URL không hợp lệ.' });
    return;
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_SC_HOSTS.has(parsed.hostname.toLowerCase())) {
    res.status(400).json({ error: 'Chỉ hỗ trợ liên kết HTTPS từ SoundCloud.' });
    return;
  }

  // Only allow short links to be expanded
  if (parsed.hostname.toLowerCase() !== 'on.soundcloud.com') {
    res.json({ resolvedUrl: parsed.toString() });
    return;
  }

  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(`sc:${ip}`, 30, 60_000)) {
    res.status(429).json({ error: 'Quá nhiều yêu cầu.' });
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': 'babjxoxo-music-resolver/1.0',
      },
    });
    clearTimeout(timer);

    const location = resp.headers.get('location');
    if (location) {
      const target = new URL(location, parsed.toString());
      if (target.protocol === 'https:' && ALLOWED_SC_HOSTS.has(target.hostname.toLowerCase())) {
        // Strip tracking query params for cleaner SoundCloud Widget embed
        target.search = '';
        res.json({ resolvedUrl: target.toString() });
        return;
      }
    }
    res.json({ resolvedUrl: parsed.toString() });
  } catch {
    res.json({ resolvedUrl: parsed.toString() });
  }
});

// Cryptographic album vault key derivation (zero-leak deterministic digest per album salt)
// Returns HMAC-SHA256 hex digest suitable for Firestore vault doc ID lookup
app.post('/api/vault/derive', (req: Request, res: Response) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(`vault:${ip}`, 10, 60_000)) {
    res.status(429).json({ error: 'Thử sai quá nhiều lần. Vui lòng chờ 1 phút.' });
    return;
  }

  const salt = typeof req.body?.salt === 'string' ? req.body.salt : '';
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(salt) || passcode.length < 3 || passcode.length > 128) {
    res.status(400).json({ error: 'Mật khẩu phải từ 3 ký tự trở lên.' });
    return;
  }

  const derived = crypto.scryptSync(passcode, salt, 32).toString('hex');
  res.json({ key: derived });
});

// Helper: generate signed opaque token for unlocked session UI confirmation
app.post('/api/vault/sign-session', (req: Request, res: Response) => {
  const albumId = typeof req.body?.albumId === 'string' ? req.body.albumId : '';
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(albumId)) {
    res.status(400).json({ error: 'Album ID không hợp lệ.' });
    return;
  }
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(albumId)
    .digest('hex');
  res.json({ token: sig });
});

// API 404 fallback
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Không tìm thấy endpoint.' });
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Server error:', err.message);
  res.status(500).json({ error: 'Lỗi máy chủ nội bộ.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`babjxoxo server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
