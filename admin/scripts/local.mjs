// Chạy thử trang admin trên máy mà không cần workerd (máy thiếu Visual C++ Runtime vẫn chạy được).
// Dùng: npm run build && node scripts/local.mjs   → http://localhost:8788
// D1 được giả lập bằng SQLite có sẵn trong Node (node:sqlite), lưu ở .local/dev.sqlite.
import {build} from 'esbuild';
import {mkdirSync, readFileSync, readdirSync, existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, normalize} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const PORT = Number(process.env.PORT ?? 8788);

// Giả lập nguồn ngoài bị lỗi (thử phương án dự phòng): BLOCK_HOSTS=vietinbank.vn,pnj.io
if (process.env.BLOCK_HOSTS) {
  const blocked = process.env.BLOCK_HOSTS.split(',');
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const host = new URL(typeof input === 'string' ? input : input.url).host;
    return blocked.some((b) => host.endsWith(b)) ? Promise.reject(new Error(`chặn thử ${host}`)) : realFetch(input, init);
  };
}

// 1. Cơ sở dữ liệu + migrations
mkdirSync(join(root, '.local'), {recursive: true});
const sqlite = new DatabaseSync(join(root, '.local', process.env.LOCAL_DB ?? 'dev.sqlite'));
sqlite.exec('PRAGMA foreign_keys = ON; CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY)');
for (const f of readdirSync(join(root, 'migrations')).sort()) {
  if (sqlite.prepare('SELECT 1 FROM _migrations WHERE name = ?').get(f)) continue;
  sqlite.exec(readFileSync(join(root, 'migrations', f), 'utf8'));
  sqlite.prepare('INSERT INTO _migrations (name) VALUES (?)').run(f);
  console.log('migration:', f);
}

// Giả lập phần D1 mà Worker dùng: prepare/bind/first/all/run/batch
class Stmt {
  constructor(sql, params = []) {
    this.sql = sql;
    this.params = params;
  }
  bind(...p) {
    return new Stmt(this.sql, p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v)));
  }
  async first(col) {
    const row = sqlite.prepare(this.sql).get(...this.params);
    if (!row) return null;
    return col ? (row[col] ?? null) : {...row};
  }
  async all() {
    return {results: sqlite.prepare(this.sql).all(...this.params).map((r) => ({...r})), success: true};
  }
  async run() {
    const r = sqlite.prepare(this.sql).run(...this.params);
    return {success: true, meta: {changes: Number(r.changes)}};
  }
}
const DB = {
  prepare: (sql) => new Stmt(sql),
  async batch(stmts) {
    sqlite.exec('BEGIN');
    try {
      const out = stmts.map((s) => ({results: sqlite.prepare(s.sql).all(...s.params).map((r) => ({...r})), success: true}));
      sqlite.exec('COMMIT');
      return out;
    } catch (e) {
      sqlite.exec('ROLLBACK');
      throw e;
    }
  },
};

// 2. Trang tĩnh trong dist (giống ASSETS, có fallback SPA)
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
const ASSETS = {
  async fetch(req) {
    const url = new URL(req.url);
    const dist = join(root, 'dist');
    let file = normalize(join(dist, decodeURIComponent(url.pathname)));
    if (!file.startsWith(dist) || !existsSync(file) || url.pathname.endsWith('/')) file = join(dist, 'index.html');
    return new Response(readFileSync(file), {headers: {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream'}});
  },
};

// 3. Đóng gói Worker rồi nạp
const out = join(root, '.local', 'worker.mjs');
await build({entryPoints: [join(root, 'worker', 'index.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning', loader: {'.jpg': 'binary', '.png': 'binary'}});
const worker = (await import(pathToFileURL(out).href + `?t=${Date.now()}`)).default;
// Hộp thư giả: thư "gửi đi" được giữ lại, xem ở /__mails. Chạy cron bằng /__cron?c=<biểu thức cron>.
const mails = [];
const env = {DB, ASSETS, APP_URL: `http://localhost:${PORT}`, MAIL: {send: async (m) => void mails.push({...m, at: Date.now()})}};

createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  headers.set('CF-Connecting-IP', req.socket.remoteAddress ?? 'local');
  const request = new Request(`http://localhost:${PORT}${req.url}`, {method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks)});
  if (req.url === '/__mails') return res.writeHead(200, {'content-type': 'application/json'}).end(JSON.stringify(mails));
  if (req.url.startsWith('/__cron')) {
    const c = new URL(request.url).searchParams.get('c');
    const jobs = [];
    await worker.scheduled({cron: c}, env, {waitUntil: (p) => jobs.push(p)});
    await Promise.all(jobs);
    return res.writeHead(200).end('ok');
  }
  try {
    const r = await worker.fetch(request, env);
    const h = {};
    r.headers.forEach((v, k) => (h[k] = v));
    const cookies = r.headers.getSetCookie?.() ?? [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500).end('error');
  }
}).listen(PORT, () => console.log(`admin chạy thử: http://localhost:${PORT}`));
