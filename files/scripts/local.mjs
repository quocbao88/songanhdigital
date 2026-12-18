// Chạy thử trang "Kho file" trên máy, không cần workerd:
// - file tĩnh trong dist (giống Static Assets: SPA fallback),
// - Worker /api/*, /f/*, /s/* đóng gói bằng esbuild,
// - D1 giả dùng CHUNG file với admin (admin/.local/<LOCAL_DB>), nên tài khoản tạo ở admin đăng nhập được ở đây,
// - R2 giả trong bộ nhớ. Xem khóa: GET /__r2 ; làm mất một mảnh: GET /__r2?drop=<khóa> ; xóa hết: GET /__r2?clear=1
// Dùng: npm run build && node scripts/local.mjs   → http://localhost:8797
import {build} from 'esbuild';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, normalize} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openD1} from '../../admin/scripts/d1-local.mjs';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const PORT = Number(process.env.PORT ?? 8797);
const dist = join(root, 'dist');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.png': 'image/png'};

const DB = openD1(process.env.LOCAL_DB ?? 'dev.sqlite');

const ASSETS = {
  async fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname);
    let file = normalize(join(dist, path));
    const missing = !file.startsWith(dist) || !existsSync(file) || path.endsWith('/');
    if (missing && /^\/assets\//.test(path)) return new Response('Not found', {status: 404});
    if (missing) file = join(dist, 'index.html');
    return new Response(readFileSync(file), {headers: {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'X-Robots-Tag': 'noindex, nofollow'}});
  },
};

// R2 giả: chỉ phần Worker dùng (get().arrayBuffer(), put ArrayBuffer, delete string|string[]). Đếm số lần ghi/xóa để kiểm.
const r2 = new Map();
const r2Stats = {puts: 0, deletes: 0};
const BLOBS = {
  async get(key) {
    const v = r2.get(key);
    if (!v) return null;
    const copy = v.slice(0);
    return {size: copy.byteLength, arrayBuffer: async () => copy};
  },
  async put(key, value) {
    r2Stats.puts++;
    r2.set(key, value instanceof ArrayBuffer ? value.slice(0) : new Uint8Array(value).buffer);
  },
  async delete(keys) {
    for (const key of Array.isArray(keys) ? keys : [keys]) {
      r2Stats.deletes++;
      r2.delete(key);
    }
  },
};

mkdirSync(join(root, '.local'), {recursive: true});
const out = join(root, '.local', 'worker.mjs');
await build({entryPoints: [join(root, 'worker', 'index.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning'});
const worker = (await import(pathToFileURL(out).href + `?t=${Date.now()}`)).default;
const env = {DB, ASSETS, BLOBS, SHORT_BASE: process.env.SHORT_BASE};

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/__r2') {
    if (url.searchParams.has('drop')) r2.delete(url.searchParams.get('drop'));
    if (url.searchParams.has('clear')) r2.clear();
    return res.writeHead(200, {'content-type': 'application/json'}).end(JSON.stringify({keys: [...r2.keys()].sort(), bytes: [...r2.values()].reduce((a, b) => a + b.byteLength, 0), ...r2Stats}));
  }
  // Giống run_worker_first = ["/api/*", "/f/*", "/s/*"].
  if (!/^\/(api|f|s)\//.test(url.pathname)) {
    const r = await ASSETS.fetch(new Request(url));
    return res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  headers.set('CF-Connecting-IP', req.socket.remoteAddress ?? 'local');
  const request = new Request(url, {method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks)});
  try {
    const r = await worker.fetch(request, env);
    const h = {};
    r.headers.forEach((v, k) => (h[k] = v));
    const cookies = r.headers.getSetCookie?.() ?? [];
    if (cookies.length) h['set-cookie'] = cookies;
    res.writeHead(r.status, h);
    try {
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      // Luồng file đứt giữa chừng (thiếu mảnh): cắt kết nối như Cloudflare.
      res.destroy(e);
    }
  } catch (e) {
    console.error(e);
    res.writeHead(500).end('error');
  }
}).listen(PORT, () => console.log(`kho file chạy thử: http://localhost:${PORT}`));
