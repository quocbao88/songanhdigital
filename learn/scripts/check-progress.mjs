// Kiểm lưu tiến độ từ máy tới D1 (bằng SQLite): sao không mất, câu dài vẫn ôn được, gửi lỗi không mất bài, không lẫn bé.
// Dùng: node scripts/check-progress.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {rmSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openD1} from '../../admin/scripts/d1-local.mjs';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const bundle = async (entry, name, plugins = []) => {
  const outfile = join(root, '.local', name);
  await build({entryPoints: [join(root, entry)], bundle: true, format: 'esm', platform: 'neutral', outfile, logLevel: 'error', plugins});
  return import(pathToFileURL(outfile).href + `?t=${Date.now()}`);
};
// Chạy hook ngoài React: chỉ cần record và reload.
const react = {
  name: 'react-stub',
  setup(b) {
    b.onResolve({filter: /^react$/}, () => ({path: 'react', namespace: 'stub'}));
    b.onLoad({filter: /.*/, namespace: 'stub'}, () => ({contents: 'export const useState = (v) => [v, () => {}], useCallback = (f) => f, useEffect = () => {};'}));
  },
};
const worker = (await bundle('worker/index.ts', 'progress-worker.mjs')).default;
const {useProgress} = await bundle('src/progress.ts', 'progress-client.mjs', [react]);

rmSync(join(root, '..', 'admin', '.local', 'check-progress.sqlite'), {force: true});
const DB = openD1('check-progress.sqlite');
for (const id of [1, 2]) {
  DB.sqlite.prepare("INSERT INTO users (id, username, display_name, pass, role, created_at) VALUES (?, ?, 'Bé', 'x', 'child', 0)").run(id, `kid${id}`);
  DB.sqlite.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, 4000000000)').run(createHash('sha256').update(`t${id}`).digest('hex'), id);
}
const rows = (sql, ...p) => DB.sqlite.prepare(sql).all(...p);

let loggedIn = 1; // phiên đang đăng nhập trên máy
let fail = 0; // mã lỗi giả cho lần gửi
const call = (path, init = {}) => worker.fetch(new Request(`https://x${path}`, {...init, headers: {...init.headers, Cookie: `__Host-sid=t${loggedIn}`}}), {DB});
globalThis.fetch = async (path, init) => (fail && init.method === 'POST' ? new Response('{}', {status: fail}) : call(path, init));
const store = new Map();
let quota = Infinity;
let blocked = false;
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => {
    if (blocked || v.length > quota) throw new Error('đầy');
    store.set(k, v);
  },
  removeItem: (k) => store.delete(k),
};
const box = (k) => JSON.parse(store.get(k) ?? '[]');

const q = (ask, pad = 0) => ({ask, hint: '', visual: {kind: 'img', src: 'x'.repeat(pad), alt: ''}, options: [{text: '1'}, {text: '2'}], answer: 0});
const kid1 = useProgress(1);
const kid2 = useProgress(2);
const lessons = (user) => rows('SELECT module FROM learn_results WHERE user_id = ? ORDER BY id', user).map((r) => r.module);

// Câu có hình lớn (đồng hồ khoảng 10.500 ký tự) vẫn được lưu để ôn.
kid1.record('math', 'clock', [{q: q('mấy giờ?', 10_500), ok: false}]);
await kid1.reload();
assert.ok(rows('SELECT q FROM learn_cards WHERE user_id = 1')[0].q.length > 10_000);

// Hết phiên, bị chặn, lỗi máy chủ: giữ lại, gửi sau, không ghi hai lần.
for (const status of [401, 403, 409, 429, 500]) {
  fail = status;
  kid1.record('vi', `loi-${status}`, [{q: q(`câu ${status}`), ok: true}]);
  await kid1.reload();
  assert.equal(box('learn-outbox:1').at(-1).module, `loi-${status}`);
}
const queued = box('learn-outbox:1');
assert.equal(queued.length, 5);

// Bé khác đăng nhập: không gửi hộp của bé 1; lượt gửi dở của bé 1 cũng bị từ chối.
fail = 0;
loggedIn = 2;
await kid2.reload();
assert.deepEqual(lessons(2), []);
await kid1.reload();
assert.deepEqual(lessons(2), []);
assert.equal(box('learn-outbox:1').length, 5);

loggedIn = 1;
await kid1.reload();
assert.equal(box('learn-outbox:1').length, 0);
assert.equal(lessons(1).length, 6);
store.set('learn-outbox:1', JSON.stringify(queued));
await kid1.reload();
assert.equal(lessons(1).length, 6, 'gửi lại không được ghi thêm');

// Bài gửi muộn giữ đúng ngày làm.
const past = Math.floor(Date.now() / 1000) - 3 * 86_400;
store.set('learn-outbox:1', JSON.stringify([{subject: 'vi', module: 'muon', score: 1, total: 1, at: past, items: []}]));
await kid1.reload();
assert.equal(rows("SELECT created_at FROM learn_results WHERE module = 'muon'")[0].created_at, past);

// Hộp chờ của bản cũ được chuyển cho bé đang đăng nhập.
store.set('learn-outbox', JSON.stringify([{subject: 'vi', module: 'cu', score: 1, total: 1, items: []}]));
await kid1.reload();
assert.ok(lessons(1).includes('cu') && !store.has('learn-outbox'));

// Máy hết chỗ: bỏ nội dung câu, giữ điểm. Không lưu được gì: gửi thẳng.
fail = 500;
quota = 1000;
kid1.record('vi', 'day', [{q: q('dài', 5000), ok: true}]);
await kid1.reload();
assert.equal(box('learn-outbox:1')[0].items[0].q, undefined);
fail = 0;
quota = Infinity;
await kid1.reload();
blocked = true;
kid1.record('vi', 'khoa', [{q: q('a'), ok: true}]);
await new Promise((r) => setTimeout(r, 100));
assert.ok(lessons(1).includes('khoa'));
blocked = false;

// Sao: bài làm từ lâu vẫn còn sau hơn 400 kết quả mới.
DB.sqlite.exec("INSERT INTO learn_results (user_id, subject, module, score, total, created_at) VALUES (1, 'vi', 'xua', 5, 5, 100), (1, 'vi', 'xua', 1, 5, 101)");
for (let i = 0; i < 400; i++) DB.sqlite.prepare("INSERT INTO learn_results (user_id, subject, module, score, total, created_at) VALUES (1, 'vi', 'moi', 1, 5, ?)").run(past + i);
const data = await (await call('/api/progress')).json();
assert.ok(!data.results.some((r) => r.module === 'xua'));
assert.equal(data.best.find((r) => r.module === 'xua').score, 5);

console.log('Tiến độ đạt.');
