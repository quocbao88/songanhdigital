// Chạy thử trang admin trên máy mà không cần workerd (máy thiếu Visual C++ Runtime vẫn chạy được).
// Dùng: npm run build && node scripts/local.mjs   → http://localhost:8788
// D1 được giả lập bằng SQLite có sẵn trong Node (node:sqlite), lưu ở .local/dev.sqlite.
import {build} from 'esbuild';
import {readFileSync, existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, normalize} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openD1} from './d1-local.mjs';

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

// 1. Cơ sở dữ liệu + migrations (admin/.local/<LOCAL_DB>, mặc định dev.sqlite)
const DB = openD1(process.env.LOCAL_DB ?? 'dev.sqlite');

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
await build({entryPoints: [join(root, 'worker', 'index.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning'});
const worker = (await import(pathToFileURL(out).href + `?t=${Date.now()}`)).default;
// Hộp thư giả: thư "gửi đi" được giữ lại, xem ở /__mails. Chạy cron bằng /__cron?c=<biểu thức cron>.
const mails = [];
// Workers AI giả (chỉ LLM, cho nhận xét tuần học): /__ai?mode=ok|fail|bad&llm=<chữ trả về>&reset=1. NO_AI=1 để tắt hẳn.
const ai = {mode: 'ok', llm: null, calls: []};
const AI = {
  async run(model, input) {
    ai.calls.push({model, at: Date.now(), input});
    if (ai.mode === 'fail') throw new Error('AI giả: lỗi');
    if (ai.mode === 'bad') return {};
    return {response: ai.llm ?? '{"nhanxet": "Tuần này con học rất chăm, cô khen con. Con cần luyện thêm phần còn sai. Bố mẹ cùng con đọc to mỗi tối 10 phút nhé."}', usage: {prompt_tokens: 400, completion_tokens: 80}};
  },
};
// R2 giả trong bộ nhớ (mảnh file đính kèm + bản sao lưu tuần). Xem ở /__r2.
const r2 = new Map();
const BLOBS = {
  async get(key) {
    const v = r2.get(key);
    if (!v) return null;
    const copy = v.slice(0);
    return {size: copy.byteLength, arrayBuffer: async () => copy, text: async () => new TextDecoder().decode(copy)};
  },
  async put(key, value) {
    const buf = typeof value === 'string' ? new TextEncoder().encode(value).buffer : value instanceof ArrayBuffer ? value.slice(0) : new Uint8Array(value).buffer;
    r2.set(key, buf);
  },
  async delete(keys) {
    for (const key of Array.isArray(keys) ? keys : [keys]) r2.delete(key);
  },
  async list({prefix = ''} = {}) {
    return {objects: [...r2.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({key, size: r2.get(key).byteLength})), truncated: false};
  },
};
const env = {DB, ASSETS, BLOBS, AI: process.env.NO_AI ? undefined : AI, APP_URL: `http://localhost:${PORT}`, SHORT_BASE: process.env.SHORT_BASE, MAIL: {
    // File đính kèm giữ dạng chữ để xem được ở /__mails.
    send: async (m) => void mails.push({...m, attachments: m.attachments?.map((a) => ({...a, content: typeof a.content === 'string' ? a.content : new TextDecoder().decode(a.content)})), at: Date.now()}),
  }};

createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  headers.set('CF-Connecting-IP', req.socket.remoteAddress ?? 'local');
  const request = new Request(`http://localhost:${PORT}${req.url}`, {method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks)});
  if (req.url.startsWith('/__ai')) {
    const q = new URL(request.url).searchParams;
    if (q.has('mode')) ai.mode = q.get('mode');
    if (q.has('llm')) ai.llm = q.get('llm') || null;
    if (q.has('reset')) ai.calls = [];
    return res.writeHead(200, {'content-type': 'application/json'}).end(JSON.stringify(ai));
  }
  if (req.url === '/__mails') return res.writeHead(200, {'content-type': 'application/json'}).end(JSON.stringify(mails));
  if (req.url === '/__r2') return res.writeHead(200, {'content-type': 'application/json'}).end(JSON.stringify({keys: [...r2.keys()].sort(), bytes: [...r2.values()].reduce((a, b) => a + b.byteLength, 0)}));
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
