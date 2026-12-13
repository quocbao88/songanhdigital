// Chạy thử trang học trên máy, không cần workerd:
// - file tĩnh trong dist (giống Static Assets: SPA fallback, 404 cho tranh/asset thiếu),
// - Worker /api/* đóng gói bằng esbuild,
// - D1 giả dùng CHUNG file với admin (admin/.local/<LOCAL_DB>) nên tài khoản tạo ở admin đăng nhập được ở đây,
// - Workers AI giả: đổi chế độ bằng /__ai?mode=ok|wrong|fail|bad (&llm=<chữ trả về>, &say=<chữ Whisper nghe được>), xem các lần gọi ở GET /__ai.
// Dùng: npm run build && node scripts/local.mjs   → http://localhost:8789
import {build} from 'esbuild';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, normalize} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openD1} from '../../admin/scripts/d1-local.mjs';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const PORT = Number(process.env.PORT ?? 8789);
const dist = join(root, 'dist');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json'};

const DB = openD1(process.env.LOCAL_DB ?? 'dev.sqlite');

const ASSETS = {
  async fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname);
    let file = normalize(join(dist, path));
    const missing = !file.startsWith(dist) || !existsSync(file) || path.endsWith('/');
    if (missing && /^\/(img|assets|icons)\//.test(path)) return new Response('Not found', {status: 404});
    if (missing) file = join(dist, 'index.html');
    return new Response(readFileSync(file), {headers: {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'X-Robots-Tag': 'noindex, nofollow'}});
  },
};

// Workers AI giả
const ai = {mode: 'ok', llm: null, say: null, calls: []};
const AI = {
  async run(model, input) {
    ai.calls.push({model, at: Date.now(), input: model.includes('whisper') ? {language: input.language, initial_prompt: input.initial_prompt, bytes: input.audio?.length} : input});
    await new Promise((r) => setTimeout(r, 50));
    if (ai.mode === 'fail') throw new Error('AI giả: lỗi');
    if (ai.mode === 'bad') return {};
    if (model.includes('whisper')) {
      if (ai.say) return {text: ai.say};
      const said = String(input.initial_prompt ?? '');
      if (ai.mode === 'wrong') return {text: said.split(' ').slice(0, -1).concat('banana').join(' ')};
      return {text: said};
    }
    if (!ai.llm && String(input.messages?.[0]?.content).includes('Mia')) return {response: '{"reply": "Nice! I like that too."}', usage: {prompt_tokens: 150, completion_tokens: 12}};
    return {response: ai.llm ?? '{"khen": "Con làm bài rất chăm chỉ!", "meo": "Con đọc chậm từng từ nhé."}', usage: {prompt_tokens: 300, completion_tokens: 40}};
  },
};

mkdirSync(join(root, '.local'), {recursive: true});
const out = join(root, '.local', 'worker.mjs');
await build({entryPoints: [join(root, 'worker', 'index.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning'});
const worker = (await import(pathToFileURL(out).href + `?t=${Date.now()}`)).default;
const env = {DB, ASSETS, AI: process.env.NO_AI ? undefined : AI};

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/__ai') {
    if (url.searchParams.has('mode')) ai.mode = url.searchParams.get('mode');
    if (url.searchParams.has('llm')) ai.llm = url.searchParams.get('llm') || null;
    if (url.searchParams.has('say')) ai.say = url.searchParams.get('say') || null;
    if (url.searchParams.has('reset')) ai.calls = [];
    return res.writeHead(200, {'content-type': 'application/json'}).end(JSON.stringify(ai));
  }
  // Giống run_worker_first = ["/api/*", "/s/*"]: chỉ /api/* và link rút gọn vào Worker.
  if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/s/')) {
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
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500).end('error');
  }
}).listen(PORT, () => console.log(`trang học chạy thử: http://localhost:${PORT}`));
