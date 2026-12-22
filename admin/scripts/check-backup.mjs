// Kiểm sao lưu: dùng ít truy vấn D1 (gói Free: 50 mỗi lượt) và file SQL khôi phục đủ dòng vào database mới.
// Dùng: node scripts/check-backup.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openD1} from './d1-local.mjs';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const fresh = (name) => {
  rmSync(join(root, '.local', name), {force: true});
  return openD1(name);
};
const out = join(root, '.local', 'backup-check.mjs');
await build({entryPoints: [join(root, 'worker', 'backup.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'error'});
const {buildBackup} = await import(pathToFileURL(out).href + `?t=${Date.now()}`);

const db = fresh('check-backup.sqlite');
db.sqlite.exec(`
  INSERT INTO users (id, username, display_name, pass, role, created_at) VALUES (1, 'a', 'Bố ''A''', 'h', 'admin', 0);
  INSERT INTO learn_results (user_id, subject, module, score, total, created_at) VALUES (1, 'vi', 'b1', 5, 5, 1), (1, 'vi', 'b2', 4, 5, 2);
  INSERT INTO settings (key, value) VALUES ('k', 'v');
`);

// Đếm truy vấn như D1: mỗi lệnh lẻ là 1, cả một batch cũng là 1.
let queries = 0;
const counted = (stmt) => ({
  ...Object.fromEntries(['all', 'first', 'run'].map((m) => [m, (...a) => (queries++, stmt[m](...a))])),
  bind: (...p) => counted(stmt.bind(...p)),
  stmt,
});
const {sql, counts} = await buildBackup({
  DB: {prepare: (s) => counted(db.prepare(s)), batch: (list) => (queries++, db.batch(list.map((c) => c.stmt)))},
});
assert.ok(queries <= 2, `sao lưu dùng ${queries} truy vấn`);

const restored = fresh('check-restore.sqlite');
restored.sqlite.exec(`BEGIN; ${sql} COMMIT;`);
for (const [table, n] of Object.entries(counts)) {
  assert.equal(restored.sqlite.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get().n, n, table);
}
assert.equal(restored.sqlite.prepare('SELECT display_name FROM users').get().display_name, "Bố 'A'");
console.log(`Sao lưu đạt: ${Object.keys(counts).length} bảng, ${queries} truy vấn.`);
