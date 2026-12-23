// Kiểm ngày lễ nhập vào lịch: sự kiện tự lặp phải rơi đúng ngày lễ của mọi năm (kể cả Giao thừa khi tháng Chạp 29 hay 30 ngày).
// Dùng: node scripts/check-holidays.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const out = join(root, '.local', 'holidays-check.mjs');
await build({entryPoints: [join(root, 'src', 'lunar.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'error'});
const {vnHolidays, lunarYearly, toLunar, tetCountdown} = await import(pathToFileURL(out).href + `?t=${Date.now()}`);

// Lịch nghỉ 2027 chép tay: đủ 23 ngày, không lặp, và mốc âm lịch đúng như bài công bố.
const off = vnHolidays(2027).filter((h) => h.id.startsWith('off-'));
assert.equal(off.length, 23);
assert.ok(off.every((h) => h.repeat === '' && h.tag === 'Nghỉ lễ'));
const lunarDay = (d) => `${toLunar(d).day}/${toLunar(d).month}`;
assert.deepEqual(['2027-02-04', '2027-02-10', '2027-04-16'].map(lunarDay), ['28/12', '5/1', '10/3']);
assert.equal(vnHolidays(2026).find((h) => h.name.startsWith('Ngày Thương binh')).tag, 'Kỷ niệm');

assert.deepEqual(tetCountdown('2026-12-22'), {year: 'Đinh Mùi', date: '2027-02-06', left: 46});
assert.equal(tetCountdown('2027-02-05').left, 1);
assert.deepEqual(tetCountdown('2027-02-06'), {year: 'Đinh Mùi', day: 1});
assert.equal(tetCountdown('2027-02-09'), null);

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
