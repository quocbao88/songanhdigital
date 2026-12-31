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
  stdin: {contents: `export {GENS as MATH} from './src/subjects/math'; export * as VI from './src/subjects/vi/check'; export {english as EN} from './src/subjects/en'; export {METHODS, howTo} from './src/subjects/math/methods'; export {isRight} from './src/engine/Answer'; export {SUBJECTS} from './src/subjects'; export {onPaper, pickQuestions, sheetModules} from './src/sheet';`, resolveDir: root, loader: 'ts'},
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

/** Dạng nối, xếp nhóm, chọn nhiều, xếp thứ tự: chấm đúng bài làm đúng, và phép tính trong ô khớp đáp án. */
function moves(name, q) {
  const inp = q.input;
  const right = {
    match: () => inp.right.map((_, i) => i),
    group: () => inp.items.map((i) => i.g),
    multi: () => inp.right.map((r) => inp.opts.indexOf(r)),
    order: () => inp.tokens.map((_, i) => i),
  }[inp.kind]?.();
  if (!right) return;
  if (!mod.isRight(q, right)) bad(name, 'chấm sai bài làm đúng', q);
  if (inp.kind === 'match') {
    if (inp.left.length < 3 || new Set(inp.right).size !== inp.right.length || new Set(inp.left.map(optKey)).size !== inp.left.length) bad(name, 'cặp trùng hoặc thiếu', q);
    if ([...inp.show].sort().join() !== right.join()) bad(name, 'thiếu ô bên phải', q);
    inp.left.forEach((l, i) => ev(l.text ?? '') !== null && String(ev(l.text)) !== inp.right[i] && bad(name, `nối sai ${l.text}`, q));
  }
  if (inp.kind === 'group') {
    if (new Set(right).size !== inp.names.length || new Set(inp.items.map((i) => i.text)).size !== inp.items.length) bad(name, 'nhóm rỗng hoặc ô trùng', q);
    for (const {text, g} of inp.items) {
      const m = inp.names[g].match(/^(Bé|Lớn) hơn (\d+)$/);
      if (m && (m[1] === 'Bé' ? ev(text) >= +m[2] : ev(text) <= +m[2])) bad(name, `xếp nhóm sai ${text}`, q);
    }
  }
  if (inp.kind === 'multi') {
    if (!inp.right.length || inp.opts.length <= inp.right.length || new Set(inp.opts).size !== inp.opts.length) bad(name, 'lựa chọn trùng hoặc không có đáp án sai', q);
    const n = q.ask.match(/bằng (\d+)$/)?.[1];
    if (n) for (const o of inp.opts) if ((ev(o) === +n) !== inp.right.includes(o)) bad(name, `chọn nhiều sai ${o}`, q);
  }
  if (inp.kind === 'order' && /từ bé đến lớn/.test(q.ask) && inp.tokens.every((t) => ev(t) !== null)) {
    if (inp.tokens.length < 3 || inp.tokens.some((t, i) => i && ev(inp.tokens[i - 1]) >= ev(t))) bad(name, 'xếp thứ tự sai', q);
  }
}

/** Hình dạy cách tính trong một câu hoặc một bước. */
function figure(name, v, q) {
  if (v.kind === 'frame' && ![10, 20].includes(v.cells.length)) bad(name, `khung có ${v.cells.length} ô`, q);
  if (v.kind === 'bond' && v.whole !== null && !v.parts.includes(null) && v.parts[0] + v.parts[1] !== v.whole) bad(name, 'tách số sai', q);
  if (v.kind === 'line' && v.jumps.some(([a, b]) => a < v.from || b < v.from || a > v.to || b > v.to)) bad(name, 'bước nhảy ra ngoài tia số', q);
  if (v.kind === 'rods' && v.rows.some((r) => r.tens > 9 || r.ones > 9 || r.tens < 0 || r.ones < 0)) bad(name, 'bó que sai', q);
  if (v.kind === 'hundred' && v.path.some((n) => n < 1 || n > 100)) bad(name, 'số ngoài bảng 100', q);
}

/** Kiểm chung cho mọi câu. */
function generic(name, q) {
  if (!q || typeof q.ask !== 'string' || !q.ask) return bad(name, 'thiếu câu hỏi', q);
  if (q.input) {
    if (q.answer !== -1 || q.options.length) bad(name, 'câu nhập có lựa chọn', q);
    if (q.input.kind === 'fill' && !/^\d+$/.test(q.input.answer) && q.input.pad === 'num') bad(name, 'đáp án điền không phải số', q);
    moves(name, q);
    if (q.input.kind === 'order' && new Set(q.input.tokens).size !== q.input.tokens.length && q.input.join === ', ') bad(name, 'ô xếp trùng', q);
  } else {
    if (q.options.length < 2) bad(name, 'ít hơn 2 lựa chọn', q);
    if (!(q.answer >= 0 && q.answer < q.options.length)) bad(name, 'đáp án ngoài lựa chọn', q);
    if (new Set(q.options.map(optKey)).size !== q.options.length) bad(name, 'lựa chọn trùng nhau', q);
  }
  figure(name, q.visual, q);
  const said = q.ask.match(/^(\d+ [+−] \d+) = (\d+)\. Đúng hay sai\?$/);
  if (said && (ev(said[1]) === +said[2]) !== (q.answer === 0)) bad(name, `đúng sai chấm nhầm ${said[0]}`, q);
  const cmp = q.ask.match(/^(\d+ [+−] \d+) □ (.+)$/);
  if (cmp && !q.input) {
    const [l, r] = [ev(cmp[1]), ev(cmp[2]) ?? +cmp[2]];
    if (q.options[q.answer].text !== (l > r ? '>' : l < r ? '<' : '=')) bad(name, `so sánh sai ${q.ask}`, q);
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

M.P20.forEach((g, i) => run(`toán phạm vi 20#${i}`, g, [(n, q) => range(n, q, 20)]));

/* Bài học cách tính: phép tính trong từng bước đúng, câu hỏi nhỏ có một đáp án, hình khớp số. */
const steps = (name, list) => {
  if (list.length < 2 || list.length > 6) bad(name, `${list.length} bước`, list);
  for (const s of list) {
    const q = {ask: s.say, eq: s.eq, step: s.ask};
    for (const t of [s.say, s.eq ?? '', s.ask?.q ?? '', s.parent ?? '']) {
      if (/undefined|NaN|null|-\d/.test(t)) bad(name, `lỗi ghép chữ: ${t}`, q);
      for (const m of t.matchAll(/(?<![\d+−] )(\d+(?: [+−] \d+)+) = (\d+)(?! [+−])/g)) {
        const v = m[1].replace(/−/g, '-').split(' ').reduce((a, x, i, all) => (i % 2 ? a : i ? (all[i - 1] === '+' ? a + +x : a - +x) : +x), 0);
        if (v !== +m[2]) bad(name, `phép tính sai: ${m[0]}`, q);
      }
    }
    if (s.ask && (new Set(s.ask.options).size !== s.ask.options.length || s.ask.options.length < 2 || !(s.ask.answer >= 0))) bad(name, 'câu hỏi nhỏ sai', q);
    figure(name, s.fig, q);
  }
};
for (const m of mod.METHODS) {
  for (let i = 0; i < RUNS; i++) steps(`học ${m.id}`, m.steps());
  m.practice.forEach((g, i) => run(`học ${m.id} luyện#${i}`, g, [(n, q) => range(n, q, 100), ...(/100|dat-tinh|tron-chuc/.test(m.id) ? [noCarry] : [])]));
}
const learnIds = new Set(mod.METHODS.map((m) => m.id));
for (const s of mod.SUBJECTS) {
  if (new Set(s.modules.map((m) => m.id)).size !== s.modules.length) bad(s.id, 'mã bài trùng', null);
  for (const m of s.modules) {
    for (const id of m.learn ?? []) if (!learnIds.has(id)) bad(m.id, `không có mẹo ${id}`, null);
    if (m.pairs)
      for (let i = 0; i < RUNS; i++) {
        const p = m.pairs();
        if (p.length !== 6 || new Set(p.flat()).size !== 12) bad(`${s.id} ${m.id}`, 'thẻ trùng hoặc thiếu', p);
      }
  }
}
// Giải thích từng bước cho mọi phép tính không nhớ tới 100 và có nhớ trong phạm vi 20.
let told = 0;
for (let a = 1; a < 100; a++)
  for (let b = 1; b < 100; b++)
    for (const [op, r] of [['+', a + b], ['−', a - b]]) {
      const h = r >= 0 && r < 100 ? mod.howTo(`${a} ${op} ${b} = ?`) : null;
      if (!h) continue;
      told++;
      steps(`giải ${a} ${op} ${b}`, h.steps);
      if (!learnIds.has(h.method) || !h.steps.at(-1).say.includes(String(r))) bad(`giải ${a} ${op} ${b}`, 'không ra đáp án', h.steps.at(-1));
    }
if (told < 3000) bad('giải từng bước', `chỉ có ${told} phép tính`, null);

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
// u4-scene là bài chạm vào tranh, không có lựa chọn.
for (const m of mod.EN.modules.filter((x) => x.id !== 'u4-scene')) {
  if (m.make)
    run(`tiếng Anh ${m.id}`, (() => {
      let buf = [];
      return () => (buf.length ? buf.pop() : ((buf = m.make()), buf.pop()));
    })(), [
      (n, q) => {
        const right = q.options[q.answer]?.text;
        for (const t of [q.ask, q.reply ?? '', right ?? ''].filter((x) => !/^(A or an\?|[A-Z] [a-z])$/.test(x))) for (const [re, why] of EN_BAD) if (why && re.test(t)) bad(n, `${why}: "${t}"`, q);
        if (q.options.some((o) => !o.text && !o.pic && !o.img)) bad(n, 'lựa chọn rỗng', q);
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

// Phiếu cuối tuần: đủ câu, câu nào cũng làm được trên giấy, không lặp câu hay bài đọc.
for (const s of mod.SUBJECTS)
  for (const sem of [1, 2])
    for (let i = 0; i < 15; i++) {
      const name = `phiếu ${s.id} HK${sem}`;
      const qs = mod.pickQuestions(mod.sheetModules(s, sem), 20);
      if (qs.length !== 20) bad(name, `chỉ có ${qs.length} câu`, qs);
      const reads = qs.filter((q) => q.visual.kind === 'passage').map((q) => q.visual.title);
      if (new Set(reads).size !== reads.length) bad(name, 'lặp bài đọc', reads);
      for (const q of qs) if (!mod.onPaper(q)) bad(name, 'câu phải nghe mới làm được', q);
    }

console.log(fails ? `\n${fails} lỗi` : '\nNội dung đạt: không lỗi.');
process.exit(fails ? 1 : 0);
