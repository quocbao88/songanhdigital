// Kiểm nội dung sinh tự động bằng mã: mỗi bộ sinh đề chạy 500 lần.
// Dùng: node scripts/check-content.mjs
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
mkdirSync(join(root, '.local'), {recursive: true});
const out = join(root, '.local', 'content.mjs');
await build({
  stdin: {contents: `export {GENS as MATH} from './src/subjects/math'; export * as VI from './src/subjects/vi/check'; export {english as EN} from './src/subjects/en';`, resolveDir: root, loader: 'ts'},
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: out,
  logLevel: 'error',
  loader: {'.tsx': 'tsx'},
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'],
});
// Giả trình duyệt tối thiểu (speech.ts chạm window khi nạp)
globalThis.window = {};
globalThis.document = {addEventListener() {}};
const mod = await import(pathToFileURL(out).href + `?t=${Date.now()}`);

const RUNS = 500;
let fails = 0;
const seen = new Map();
const bad = (name, msg, q) => {
  fails++;
  const k = name + msg.replace(/\d+/g, '#');
  seen.set(k, (seen.get(k) ?? 0) + 1);
  if (seen.get(k) <= 2) console.log(`FAIL ${name}: ${msg}\n   ${JSON.stringify(q).slice(0, 300)}`);
};
const nums = (s) => (String(s).match(/\d+/g) ?? []).map(Number);
const optKey = (o) => o.text ?? o.pic ?? o.img ?? JSON.stringify(o.art);
const textOf = (q) => [q.ask, q.speech ?? '', JSON.stringify(q.visual), ...q.options.map((o) => o.text ?? ''), q.input?.kind === 'fill' ? q.input.answer : '', q.input?.kind === 'order' ? q.input.tokens.join(' ') : ''].join(' ').replace(/data:image[^"]*/g, '').replace(/#[0-9a-f]{6}/gi, '');
const ev = (e) => {
  const m = e.replace(/−/g, '-').match(/^\s*(\d+)\s*([+-])\s*(\d+)\s*$/);
  return m ? (m[2] === '+' ? +m[1] + +m[3] : +m[1] - +m[3]) : null;
};

/** Kiểm chung cho mọi câu. */
function generic(name, q) {
  if (!q || typeof q.ask !== 'string' || !q.ask) return bad(name, 'thiếu câu hỏi', q);
  if (q.input) {
    if (q.answer !== -1 || q.options.length) bad(name, 'câu nhập có lựa chọn', q);
    if (q.input.kind === 'fill' && !/^\d+$/.test(q.input.answer) && q.input.pad === 'num') bad(name, 'đáp án điền không phải số', q);
    if (q.input.kind === 'order' && new Set(q.input.tokens).size !== q.input.tokens.length && q.input.join === ', ') bad(name, 'ô xếp trùng', q);
  } else {
    if (q.options.length < 2) bad(name, 'ít hơn 2 lựa chọn', q);
    if (!(q.answer >= 0 && q.answer < q.options.length)) bad(name, 'đáp án ngoài lựa chọn', q);
    if (new Set(q.options.map(optKey)).size !== q.options.length) bad(name, 'lựa chọn trùng nhau', q);
  }
  // Phép tính trong đề phải khớp đáp án
  const right = q.input?.kind === 'fill' ? q.input.answer : q.options[q.answer]?.text;
  const m = q.ask.match(/^(\d+ [+−] \d+)( cm)? = \?$/) ?? q.ask.replace(/ cm/g, '').match(/^(\d+ [+−] \d+) = \?$/);
  if (m && right !== undefined && String(ev(m[1].replace(/ cm/g, ''))) !== String(right).replace(' cm', '')) bad(name, `tính sai ${m[1]} ≠ ${right}`, q);
  const blank = q.ask.match(/^(.*)□(.*)=(.*)$/);
  if (blank && q.input?.kind === 'fill') {
    const filled = q.ask.replace('□', q.input.answer).replace(/−/g, '-');
    const [l, r] = filled.split('=');
    const lv = ev(l);
    const rv = ev(r) ?? Number(r);
    if (lv !== rv) bad(name, `ô trống sai: ${filled}`, q);
  }
  if (nums(textOf(q)).some((n) => n < 0)) bad(name, 'số âm', q);
}

function range(name, q, max) {
  const ns = nums(textOf(q)).filter((n) => !(n >= 2026 && n <= 2027));
  if (ns.some((n) => n > max)) bad(name, `có số lớn hơn ${max}`, q);
}

function noCarry(name, q) {
  const m = q.ask.replace(/ cm/g, '').match(/(\d+) ([+−]) (\d+)/);
  if (!m) return;
  const [a, b] = [+m[1], +m[3]];
  if (m[2] === '+' && ((a % 10) + (b % 10) > 9 || a + b > 100)) bad(name, `cộng có nhớ ${a}+${b}`, q);
  if (m[2] === '−' && ((a % 10) < (b % 10) || a < b)) bad(name, `trừ có nhớ ${a}−${b}`, q);
}

function run(name, gen, checks) {
  for (let i = 0; i < RUNS; i++) {
    let q;
    try {
      q = gen();
    } catch (e) {
      bad(name, `lỗi khi sinh đề: ${e.message}`, null);
      return;
    }
    generic(name, q);
    for (const c of checks) {
      try {
        c(name, q);
      } catch (e) {
        bad(name, e.message, q);
      }
    }
  }
}

const M = mod.MATH;
M.HK1.c1.forEach((g, i) => run(`toán HK1 c1#${i}`, g, [(n, q) => range(n, q, 10)]));
M.HK1.c2.forEach((g, i) => run(`toán HK1 c2#${i}`, g, [(n, q) => range(n, q, 10)]));
M.HK1.c3.forEach((g, i) => run(`toán HK1 c3#${i}`, g, [(n, q) => range(n, q, 10)]));
M.HK1.c4.forEach((g, i) => run(`toán HK1 c4#${i}`, g, [(n, q) => range(n, q, 10)]));
M.HK2.c6.forEach((g, i) => run(`toán HK2 c6#${i}`, g, [(n, q) => range(n, q, 100)]));
M.HK2.c7.forEach((g, i) => run(`toán HK2 c7#${i}`, g, [(n, q) => range(n, q, 100), noCarry]));
M.HK2.c8.forEach((g, i) => run(`toán HK2 c8#${i}`, g, [(n, q) => range(n, q, 100), noCarry]));
M.HK2.c9.forEach((g, i) => run(`toán HK2 c9#${i}`, g, [(n, q) => range(n, q, 31)]));
for (const [lv, max] of [[1, 10], [2, 20], [3, 100]]) M.TUDUY[lv].forEach((g, i) => run(`tư duy ${lv}#${i}`, g, [(n, q) => range(n, q, max)]));

if (mod.VI?.checks) for (const [name, gen, check] of mod.VI.checks()) run(name, gen, check ? [check] : []);

/* Tiếng Anh học kỳ II: mỗi bài sinh nhiều lượt, kiểm ngữ pháp thường sai khi ghép câu tự động. */
const EN_BAD = [
  [/\ba [aeiou]/i, 'a + nguyên âm'],
  [/\ban [^aeiou\s]/i, 'an + phụ âm'],
  [/\b(sheeps|fishs|foots|feets|pantss|shoess|sockss|glovess|dresss|a pants|a shoes|a socks|a gloves)\b/i, 'số nhiều sai'],
  [/\b(he|she) want\b.*\./i, null],
  [/\b(an? an?|the an?)\b /i, 'mạo từ lặp'],
  [/undefined|NaN|\[object/, 'lỗi ghép chuỗi'],
];
const enText = (q) => [q.ask, q.reply ?? '', ...q.options.map((o) => o.text ?? '')];
for (const m of mod.EN.modules.filter((x) => x.semester === 2)) {
  if (m.make)
    run(`tiếng Anh ${m.id}`, (() => {
      let buf = [];
      return () => (buf.length ? buf.pop() : ((buf = m.make()), buf.pop()));
    })(), [
      (n, q) => {
        const right = q.options[q.answer]?.text;
        for (const t of [q.ask, q.reply ?? '', right ?? ''].filter((x) => !/^(A or an\?|[A-Z] [a-z])$/.test(x))) for (const [re, why] of EN_BAD) if (why && re.test(t)) bad(n, `${why}: "${t}"`, q);
        if (q.options.some((o) => !o.text && !o.pic)) bad(n, 'lựa chọn rỗng', q);
        for (const t of enText(q)) if (/undefined|NaN/.test(t)) bad(n, 'lỗi ghép chuỗi', q);
      },
    ]);
  if (m.read)
    for (let i = 0; i < 50; i++) {
      const items = m.read();
      if (items.length < 5) bad(m.id, 'ít mục nhại', items);
      for (const it of items) {
        if (!it.text || /undefined/.test(it.text)) bad(m.id, 'mục nhại rỗng', it);
        if (it.review) generic(m.id + ' review', it.review);
      }
    }
}

console.log(fails ? `\n${fails} lỗi` : '\nNội dung đạt: không lỗi.');
process.exit(fails ? 1 : 0);
