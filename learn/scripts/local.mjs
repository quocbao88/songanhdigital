// Chạy thử trang học trên máy mà không cần workerd.
// Dùng: npm run build && node scripts/local.mjs   → http://localhost:8789
import {build} from 'esbuild';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, normalize} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const PORT = Number(process.env.PORT ?? 8789);
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};

// Giống Static Assets của Cloudflare: có file thì trả file, không thì trả index.html (SPA).
const ASSETS = {
  async fetch(req) {
    const url = new URL(req.url);
    const dist = join(root, 'dist');
    let file = normalize(join(dist, decodeURIComponent(url.pathname)));
    if (!file.startsWith(dist) || !existsSync(file) || url.pathname.endsWith('/')) file = join(dist, 'index.html');
    return new Response(readFileSync(file), {headers: {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream'}});
  },
};

mkdirSync(join(root, '.local'), {recursive: true});
const out = join(root, '.local', 'worker.mjs');
await build({entryPoints: [join(root, 'worker', 'index.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'warning', loader: {'.jpg': 'binary', '.png': 'binary'}});
const worker = (await import(pathToFileURL(out).href + `?t=${Date.now()}`)).default;

createServer(async (req, res) => {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  const request = new Request(`http://localhost:${PORT}${req.url}`, {method: req.method, headers});
  try {
    const r = await worker.fetch(request, {ASSETS});
    const h = {};
    r.headers.forEach((v, k) => (h[k] = v));
    res.writeHead(r.status, h);
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500).end('error');
  }
}).listen(PORT, () => console.log(`học tiếng Anh chạy thử: http://localhost:${PORT}`));
