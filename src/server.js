import http from 'http';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { runScrape, OUTPUT_PATH } from './scrape.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');
const PORT = Number(process.env.PORT || 3000);
const SCRAPE_HOUR = Math.min(23, Math.max(0, Number(process.env.SCRAPE_HOUR ?? 3)));
const SCRAPE_MINUTE = Math.min(59, Math.max(0, Number(process.env.SCRAPE_MINUTE ?? 0)));
const RUN_SCRAPE_ON_START =
  String(process.env.RUN_SCRAPE_ON_START ?? 'true').toLowerCase() === 'true';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function msUntilNextRun(hour, minute) {
  const now = new Date();
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next - now;
}

function scheduleDailyScrape() {
  const run = () => {
    console.log(
      `[cron] Запланированное обновление (${String(SCRAPE_HOUR).padStart(2, '0')}:${String(SCRAPE_MINUTE).padStart(2, '0')})`
    );
    return runScrape({ silent: false });
  };

  const loop = () => {
    const delay = msUntilNextRun(SCRAPE_HOUR, SCRAPE_MINUTE);
    setTimeout(() => {
      run()
        .catch((err) => console.error('[cron] Ошибка парсинга:', err))
        .finally(() => loop());
    }, delay);
  };

  loop();
  console.log(
    `Расписание: каждый день в ${String(SCRAPE_HOUR).padStart(2, '0')}:${String(SCRAPE_MINUTE).padStart(2, '0')} (локальное время сервера)`
  );
}

function safePublicPath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\//, '');
  const abs = path.normalize(path.join(publicDir, rel));
  if (!abs.startsWith(path.normalize(publicDir))) return null;
  return abs;
}

async function handleApiListings(res) {
  try {
    const raw = await fs.readFile(OUTPUT_PATH, 'utf8');
    const data = JSON.parse(raw);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  } catch (e) {
    if (e.code === 'ENOENT') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          lastUpdatedAt: null,
          totalCount: 0,
          count: 0,
          listings: [],
          error:
            'Нет данных. Запустите npm run scrape или дождитесь автообновления.',
        })
      );
      return;
    }
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: String(e.message), listings: [], count: 0 }));
  }
}

async function handleStatic(urlPath, res) {
  const abs = safePublicPath(urlPath);
  if (!abs) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  try {
    const buf = await fs.readFile(abs);
    const ext = path.extname(abs).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(buf);
  } catch (e) {
    if (e.code === 'ENOENT' && urlPath !== '/api/listings') {
      const indexPath = path.join(publicDir, 'index.html');
      try {
        const html = await fs.readFile(indexPath);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = req.url || '/';
  if (req.method === 'GET' && url.startsWith('/api/listings')) {
    await handleApiListings(res);
    return;
  }
  if (req.method === 'POST' && url.startsWith('/api/scrape')) {
    const token = process.env.SCRAPE_SECRET;
    const q = new URL(req.url, 'http://localhost').searchParams;
    if (token && q.get('token') !== token) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Forbidden' }));
      return;
    }
    try {
      const result = await runScrape({ silent: true });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ...result }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: String(e.message) }));
    }
    return;
  }
  if (req.method === 'GET') {
    await handleStatic(url, res);
    return;
  }
  res.writeHead(405);
  res.end('Method Not Allowed');
});

async function maybeInitialScrape() {
  if (!RUN_SCRAPE_ON_START) return;
  try {
    await fs.access(OUTPUT_PATH);
  } catch {
    console.log('Файл данных нет — первая выгрузка…');
    await runScrape();
  }
}

maybeInitialScrape()
  .then(() => {
    scheduleDailyScrape();
    server.listen(PORT, () => {
      console.log(`Сайт: http://localhost:${PORT}`);
    });
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
