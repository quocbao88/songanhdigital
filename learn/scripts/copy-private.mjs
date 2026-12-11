// Chép tranh đề cương (learn/private/learn, không lên GitHub) vào dist/img sau khi build.
// Tranh được phục vụ như file tĩnh của Static Assets: miễn phí, không giới hạn, không tính vào 100.000 request Worker mỗi ngày.
import {cpSync, existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const from = join(root, 'private', 'learn');
const to = join(root, 'dist', 'img');
if (!existsSync(from) || !readdirSync(from).length) {
  console.error('Thiếu tranh đề cương trong learn/private/learn (thư mục này không lên GitHub, chỉ có trên máy chủ dự án).');
  process.exit(1);
}
cpSync(from, to, {recursive: true});
console.log(`đã chép ${readdirSync(to).length} tranh vào dist/img`);
