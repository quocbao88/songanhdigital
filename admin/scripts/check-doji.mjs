// Kiểm phần tự lưu giá nhẫn tròn DOJI cho biểu đồ: mở, cao, thấp, đóng trong ngày; ngày cũ chỉ có giá chốt; nguồn lỗi.
// Dùng: node scripts/check-doji.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openD1} from './d1-local.mjs';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const out = join(root, '.local', 'doji-check.mjs');
await build({entryPoints: [join(root, 'worker', 'fxchart.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'error'});
const {fxApi} = await import(pathToFileURL(out).href + `?t=${Date.now()}`);
rmSync(join(root, '.local', 'check-doji.sqlite'), {force: true});
const env = {DB: openD1('check-doji.sqlite')};
const db = env.DB.sqlite;
db.exec("INSERT INTO ext_daily (kind, date, value) VALUES ('doji_sell', '2026-12-11', 13500000)");

let price = null; // [mua, bán]; null: nguồn lỗi
globalThis.fetch = async () => {
  if (!price) throw new Error('nguồn lỗi (thử)');
  const content = {lastUpdateTime: '31-12-2026 15:03', boards: [{shortName: 'doji', entries: [{name: 'NHẪN TRÒN 9999 HƯNG THỊNH VƯỢNG', buy: price[0], sell: price[1]}]}]};
  return new Response(`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({props: {pageProps: {resp: {data: {content}}}}})}</script>`);
};
const ask = async (q = '?full=1', role = 'admin') => (await fxApi(new Request(`https://x/api/fx/doji${q}`), env, {id: 1, role}, ['fx', 'doji'])).json();

for (price of [[12_850_000, 13_300_000], [12_900_000, 13_400_000], [12_800_000, 13_250_000], [12_860_000, 13_320_000]]) {
  db.exec("UPDATE ext_cache SET fetched_at = 0 WHERE key = 'gold_vn'"); // hết hạn bản lưu tạm
  await ask();
}
let r = await ask();
assert.equal(r.points.length, 4, 'còn hạn thì không lưu thêm mốc');
assert.deepEqual(r.days[0], ['2026-12-11', null, null, null, null, 13_500_000, 13_500_000, 13_500_000, 13_500_000], 'ngày cũ chỉ có giá chốt');
assert.deepEqual(r.days.at(-1).slice(1), [12_850_000, 12_900_000, 12_800_000, 12_860_000, 13_300_000, 13_400_000, 13_250_000, 13_320_000], 'mở, cao, thấp, đóng');
assert.equal(r.error, false);

price = null;
db.exec("UPDATE ext_cache SET fetched_at = 0 WHERE key = 'gold_vn'");
r = await ask();
assert.equal(r.error, true, 'nguồn lỗi thì báo');
assert.equal(r.points.length, 4, 'nguồn lỗi thì giữ giá đã lưu, không ghi thêm');
await assert.rejects(() => ask('', 'child'), 'trẻ em không xem được');
console.log('Giá DOJI đạt.');
