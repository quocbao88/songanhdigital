// Chạy thử trang học trên máy: phục vụ thư mục dist giống Static Assets của Cloudflare (không có Worker).
// Dùng: npm run build && node scripts/local.mjs   → http://localhost:8789
import {existsSync, readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join, normalize} from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const PORT = Number(process.env.PORT ?? 8789);
const dist = join(root, 'dist');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json'};

// Có file thì trả file, không thì trả index.html (trang một màn hình), thiếu file trong /img/ hoặc /assets/ thì 404.
createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = normalize(join(dist, path));
  const missing = !file.startsWith(dist) || !existsSync(file) || path.endsWith('/');
  if (missing && /^\/(img|assets|icons)\//.test(path)) return res.writeHead(404).end('Not found');
  if (missing) file = join(dist, 'index.html');
  res.writeHead(200, {'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'X-Robots-Tag': 'noindex, nofollow'});
  res.end(readFileSync(file));
}).listen(PORT, () => console.log(`học tiếng Anh chạy thử: http://localhost:${PORT}`));
