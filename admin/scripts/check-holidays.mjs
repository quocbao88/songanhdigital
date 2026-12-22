// Kiểm ngày lễ nhập vào lịch: sự kiện tự lặp phải rơi đúng ngày lễ của mọi năm (kể cả Giao thừa khi tháng Chạp 29 hay 30 ngày).
// Dùng: node scripts/check-holidays.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const out = join(root, '.local', 'holidays-check.mjs');
await build({entryPoints: [join(root, 'src', 'lunar.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'error'});
const {vnHolidays, lunarYearly, toLunar} = await import(pathToFileURL(out).href + `?t=${Date.now()}`);

const YEARS = Array.from({length: 25}, (_, i) => 2026 + i);
const eve = (y) => vnHolidays(y).find((h) => h.name.startsWith('Giao thừa'));
const lengths = new Set(YEARS.map((y) => toLunar(eve(y).date).day));
assert.deepEqual([...lengths].sort(), [29, 30]);
for (const from of YEARS) {
  const h = eve(from);
  for (const y of YEARS.filter((y) => y >= from)) {
    assert.ok(lunarYearly(h.start, `${y}-01-01`, `${y}-12-31`).includes(eve(y).date), `nhập năm ${from}, sai Giao thừa năm ${y}`);
  }
}
console.log('Ngày lễ đạt.');
