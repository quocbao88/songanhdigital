/**
 * Bộ sinh đề Toán 1 (Kết nối tri thức với cuộc sống), cả năm. Đề tự viết theo đúng nội dung từng chủ đề,
 * không chép sách. Mọi đáp án do mã tính; kiểm bằng scripts/check-content.mjs (500 đề mỗi bộ sinh).
 */
import type {Question, Visual} from '../../engine/types';
import {choices, numChoices, pick, rnd, shuffle} from '../../engine/util';
import {COLORS, COMPOSITES, SHAPE_VI, SOLID_VI, clockUri, compositeUri, shapeUri, shapesUri, solidUri, type ShapeName} from './draw';

/* ---------- Tiện ích ---------- */

type Obj = {pic: string; vi: string; away: string};
/** Đồ vật để đếm và làm bài toán có lời. away: cách "bớt đi" tự nhiên với đồ vật đó. */
export const OBJ: Obj[] = [
  {pic: '🍎', vi: 'quả táo', away: 'ăn mất'},
  {pic: '🐟', vi: 'con cá', away: 'bơi đi'},
  {pic: '⭐', vi: 'ngôi sao', away: 'tắt đi'},
  {pic: '🌸', vi: 'bông hoa', away: 'hái đi'},
  {pic: '🚗', vi: 'chiếc ô tô', away: 'chạy đi'},
  {pic: '🐤', vi: 'chú gà con', away: 'chạy đi'},
  {pic: '🎈', vi: 'quả bóng bay', away: 'bay đi'},
  {pic: '🐞', vi: 'con bọ rùa', away: 'bò đi'},
  {pic: '🧁', vi: 'cái bánh', away: 'ăn mất'},
  {pic: '🦆', vi: 'con vịt', away: 'bơi đi'},
];

/** Đọc biểu thức bằng tiếng Việt cho giọng đọc. */
export const spk = (s: string) =>
  s
    .replace(/\+/g, ' cộng ')
    .replace(/[−-]/g, ' trừ ')
    .replace(/=/g, ' bằng ')
    .replace(/>/g, ' lớn hơn ')
    .replace(/</g, ' bé hơn ')
    .replace(/□/g, ' ô trống ')
    .replace(/\?/g, ' mấy ')
    .replace(/\bcm\b/g, ' xăng-ti-mét')
    .replace(/→/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

export const MINUS = '−';

/** Câu chọn số. */
export function numQ(ask: string, hint: string, visual: Visual, ans: number, o: {min?: number; max?: number; speech?: string; reply?: string; unit?: string; hints?: string[]} = {}): Question {
  const {items, answer} = numChoices(ans, 3, o.min ?? 0, o.max ?? 100);
  return {ask, hint, visual, options: items.map((n) => ({text: `${n}${o.unit ?? ''}`})), answer, lang: 'vi', speech: o.speech, reply: o.reply, hints: o.hints};
}

/** Câu điền số vào ô. */
export function fillQ(ask: string, hint: string, visual: Visual, ans: number | string, o: {before?: string; after?: string; speech?: string; reply?: string; hints?: string[]} = {}): Question {
  return {ask, hint, visual, options: [], answer: -1, input: {kind: 'fill', answer: String(ans), pad: 'num', before: o.before, after: o.after}, lang: 'vi', speech: o.speech, reply: o.reply, hints: o.hints};
}

/** Câu chọn chữ. */
export function textQ(ask: string, hint: string, visual: Visual, right: string, pool: string[], o: {n?: number; speech?: string; reply?: string; hints?: string[]} = {}): Question {
  const {items, answer} = choices(right, pool, o.n ?? 3, (s) => s);
  return {ask, hint, visual, options: items.map((t) => ({text: t})), answer, lang: 'vi', speech: o.speech, reply: o.reply, hints: o.hints};
}

const either = (a: () => Question, b: () => Question) => (Math.random() < 0.5 ? a() : b());

/* ---------- Đọc số ---------- */
const UNITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
export function readVi(n: number): string {
  if (n < 10) return UNITS[n];
  if (n === 100) return 'một trăm';
  const t = Math.floor(n / 10);
  const u = n % 10;
  if (t === 1) return u === 0 ? 'mười' : `mười ${u === 5 ? 'lăm' : UNITS[u]}`;
  const tail = u === 0 ? '' : ` ${u === 1 ? 'mốt' : u === 4 ? 'tư' : u === 5 ? 'lăm' : UNITS[u]}`;
  return `${UNITS[t]} mươi${tail}`;
}

/* ================= HỌC KỲ I ================= */

/* ---- Chủ đề 1: Các số từ 0 đến 10 ---- */

export const countObjs = (lo: number, hi: number) => (): Question => {
  const o = pick(OBJ);
  const n = rnd(lo, hi);
  return numQ(`Có mấy ${o.vi}?`, 'Đếm rồi chọn số đúng', {kind: 'count', pic: o.pic, n}, n, {min: 0, max: 10, reply: `Có ${n} ${o.vi}.`});
};

export const readDigit = (lo: number, hi: number) => (): Question => {
  const n = rnd(lo, hi);
  return numQ(`Số ${readVi(n)} viết là số nào?`, 'Nghe đọc số, chọn số đúng', {kind: 'text', text: readVi(n), big: true}, n, {min: 0, max: 10});
};

export const moreLess = (): Question => {
  const [a, b] = shuffle(OBJ).slice(0, 2);
  const x = rnd(1, 8);
  const y = Math.random() < 0.3 ? x : rnd(1, 8);
  const right = x > y ? 'Nhiều hơn' : x < y ? 'Ít hơn' : 'Bằng nhau';
  return {
    ask: `Số ${a.vi} nhiều hơn, ít hơn hay bằng số ${b.vi}?`,
    hint: 'Nối mỗi hình hàng trên với một hình hàng dưới',
    visual: {kind: 'two', left: {pic: a.pic, n: x}, right: {pic: b.pic, n: y}},
    options: ['Nhiều hơn', 'Ít hơn', 'Bằng nhau'].map((t) => ({text: t})),
    answer: ['Nhiều hơn', 'Ít hơn', 'Bằng nhau'].indexOf(right),
    lang: 'vi',
    reply: `Số ${a.vi} ${right.toLowerCase()} số ${b.vi}.`,
  };
};

const SIGNS = ['>', '<', '='];
export const compareNums = (lo: number, hi: number) => (): Question => {
  const a = rnd(lo, hi);
  const b = Math.random() < 0.2 ? a : rnd(lo, hi);
  const s = a > b ? '>' : a < b ? '<' : '=';
  return {
    ask: `${a} □ ${b}`,
    speech: `Chọn dấu lớn hơn, bé hơn hoặc bằng: ${a} và ${b}`,
    hint: 'Chọn dấu >, < hoặc =',
    visual: {kind: 'expr', text: `${a} □ ${b}`},
    options: SIGNS.map((t) => ({text: t})),
    answer: SIGNS.indexOf(s),
    lang: 'vi',
    reply: spk(`${a} ${s} ${b}`),
  };
};

export const extreme = (lo: number, hi: number) => (): Question => {
  const nums = shuffle(Array.from({length: hi - lo + 1}, (_, i) => lo + i)).slice(0, 4);
  const big = Math.random() < 0.5;
  const right = big ? Math.max(...nums) : Math.min(...nums);
  return {
    ask: `Số nào ${big ? 'lớn nhất' : 'bé nhất'}?`,
    hint: `Tìm số ${big ? 'lớn nhất' : 'bé nhất'}`,
    visual: {kind: 'none'},
    options: nums.map((n) => ({text: String(n)})),
    answer: nums.indexOf(right),
    lang: 'vi',
  };
};

export const orderNums = (lo: number, hi: number) => (): Question => {
  const nums = shuffle(Array.from({length: hi - lo + 1}, (_, i) => lo + i)).slice(0, 4);
  const up = Math.random() < 0.6;
  const sorted = [...nums].sort((x, y) => (up ? x - y : y - x));
  return {
    ask: `Xếp các số theo thứ tự từ ${up ? 'bé đến lớn' : 'lớn đến bé'}`,
    hint: 'Chạm lần lượt vào các số',
    visual: {kind: 'none'},
    options: [],
    answer: -1,
    input: {kind: 'order', tokens: sorted.map(String), join: ', '},
    lang: 'vi',
  };
};

/** Mấy và mấy (tách, gộp số). */
export const split = (): Question => {
  const n = rnd(2, 10);
  const a = rnd(1, n - 1);
  const o = pick(OBJ);
  return fillQ(`${n} gồm ${a} và mấy?`, 'Đếm phần còn lại', {kind: 'groups', pic: o.pic, a, b: n - a, op: '+'}, n - a, {before: `${n} gồm ${a} và`, reply: `${n} gồm ${a} và ${n - a}.`});
};

/* ---- Chủ đề 2: Hình phẳng ---- */
const SHAPES: ShapeName[] = ['square', 'circle', 'triangle', 'rect'];
const shapeName = (s: ShapeName) => SHAPE_VI[s].charAt(0).toUpperCase() + SHAPE_VI[s].slice(1);

export const nameShape = (): Question => {
  const s = pick(SHAPES);
  return textQ('Đây là hình gì?', 'Nhìn hình, chọn tên đúng', {kind: 'img', src: shapeUri(s, pick(COLORS)), alt: 'một hình'}, shapeName(s), SHAPES.map(shapeName), {n: 4});
};

export const findShape = (): Question => {
  const s = pick(SHAPES);
  const {items, answer} = choices(s, SHAPES, 3, (x) => x);
  return {
    ask: `Đâu là ${SHAPE_VI[s]}?`,
    hint: 'Chọn hình đúng',
    visual: {kind: 'none'},
    options: items.map((x) => ({img: shapeUri(x, pick(COLORS))})),
    answer,
    lang: 'vi',
  };
};

export const countShapes = (): Question => {
  const items = Array.from({length: rnd(6, 10)}, () => ({s: pick(SHAPES), color: pick(COLORS)}));
  const s = pick(SHAPES);
  const n = items.filter((x) => x.s === s).length;
  return numQ(`Có mấy ${SHAPE_VI[s]}?`, 'Đếm từng hình, đánh dấu hình đã đếm', {kind: 'img', src: shapesUri(items), alt: 'nhiều hình', wide: true}, n, {min: 0, max: 10});
};

export const assemble = (): Question => {
  const c = pick(COMPOSITES);
  const label = (p: ShapeName[]) => p.map((x) => SHAPE_VI[x]).join(' và ');
  const pairs: ShapeName[][] = [];
  for (let i = 0; i < SHAPES.length; i++) for (let k = i + 1; k < SHAPES.length; k++) pairs.push([SHAPES[i], SHAPES[k]]);
  const key = (p: ShapeName[]) => [...p].sort().join();
  const pool = pairs.map(label);
  const right = label(pairs.find((p) => key(p) === key(c.parts))!);
  return textQ(`Hình ${c.name} được ghép từ những hình nào?`, 'Nhìn từng phần của hình', {kind: 'img', src: compositeUri(c.id), alt: c.name}, right, pool, {reply: `Ghép ${right}.`});
};

/* ---- Chủ đề 3: Phép cộng, phép trừ trong phạm vi 10 ---- */

export const add = (max: number) => (): Question => {
  const a = rnd(0, max - 1);
  const b = rnd(1, max - a);
  const o = pick(OBJ);
  const vis: Visual = a + b <= 10 && Math.random() < 0.5 ? {kind: 'groups', pic: o.pic, a, b, op: '+'} : {kind: 'expr', text: `${a} + ${b} = ?`};
  return either(
    () => numQ(`${a} + ${b} = ?`, 'Tính rồi chọn kết quả', vis, a + b, {max, speech: spk(`${a} + ${b} = ?`), reply: spk(`${a} + ${b} = ${a + b}`)}),
    () => fillQ(`${a} + ${b} = ?`, 'Tính rồi bấm số', vis, a + b, {before: `${a} + ${b} =`, speech: spk(`${a} + ${b} = ?`), reply: spk(`${a} + ${b} = ${a + b}`)}),
  );
};

export const sub = (max: number) => (): Question => {
  const a = rnd(1, max);
  const b = rnd(0, a);
  const o = pick(OBJ);
  const vis: Visual = Math.random() < 0.5 ? {kind: 'groups', pic: o.pic, a, b, op: '-'} : {kind: 'expr', text: `${a} ${MINUS} ${b} = ?`};
  const e = `${a} ${MINUS} ${b}`;
  return either(
    () => numQ(`${e} = ?`, 'Tính rồi chọn kết quả', vis, a - b, {max, speech: spk(`${e} = ?`), reply: spk(`${e} = ${a - b}`)}),
    () => fillQ(`${e} = ?`, 'Tính rồi bấm số', vis, a - b, {before: `${e} =`, speech: spk(`${e} = ?`), reply: spk(`${e} = ${a - b}`)}),
  );
};

/** Tìm số trong ô trống: □ + b = c, a + □ = c, c − □ = a, □ − b = a. */
export const missing = (max: number) => (): Question => {
  const c = rnd(2, max);
  const a = rnd(0, c);
  const b = c - a;
  const forms: [string, number][] = [
    [`□ + ${b} = ${c}`, a],
    [`${a} + □ = ${c}`, b],
    [`${c} ${MINUS} □ = ${a}`, b],
    [`□ ${MINUS} ${b} = ${a}`, c],
  ];
  const [text, ans] = pick(forms);
  return fillQ(`${text}`, 'Số nào điền vào ô trống?', {kind: 'expr', text}, ans, {speech: spk(text), hints: ['Thử từng số vào ô trống rồi tính lại.', 'Phép cộng và phép trừ là hai phép ngược nhau.']});
};

export const whichEquals = (max: number) => (): Question => {
  const v = rnd(2, max);
  const make = (target: number) => {
    if (Math.random() < 0.5) {
      const a = rnd(0, target);
      return `${a} + ${target - a}`;
    }
    const a = rnd(target, max);
    return `${a} ${MINUS} ${a - target}`;
  };
  const right = make(v);
  const pool: string[] = [];
  for (let g = 0; pool.length < 6 && g < 50; g++) {
    const w = rnd(0, max);
    if (w !== v) pool.push(make(w));
  }
  return textQ(`Phép tính nào có kết quả bằng ${v}?`, 'Tính từng phép tính', {kind: 'none'}, right, pool, {speech: `Phép tính nào có kết quả bằng ${v}?`});
};

export const word = (max: number) => (): Question => {
  const o = pick(OBJ);
  if (Math.random() < 0.5) {
    const a = rnd(1, max - 1);
    const b = rnd(1, max - a);
    const ask = `Có ${a} ${o.vi}, thêm ${b} ${o.vi}. Có tất cả mấy ${o.vi}?`;
    return either(
      () => numQ(ask, 'Bài toán có lời: nghe kĩ rồi tính', a + b <= 10 ? {kind: 'groups', pic: o.pic, a, b, op: '+'} : {kind: 'none'}, a + b, {max, reply: `${spk(`${a} + ${b} = ${a + b}`)}. Có tất cả ${a + b} ${o.vi}.`, hints: ['"Thêm", "tất cả" thì làm phép cộng.']}),
      () => textQ(ask, 'Chọn phép tính đúng', {kind: 'none'}, `${a} + ${b}`, [`${Math.max(a, b)} ${MINUS} ${Math.min(a, b)}`, `${a} + ${b + 1}`, `${a + 1} + ${b}`], {reply: spk(`${a} + ${b} = ${a + b}`)}),
    );
  }
  const a = rnd(2, max);
  const b = rnd(1, a - 1);
  const ask = `Có ${a} ${o.vi}, ${o.away} ${b} ${o.vi}. Còn lại mấy ${o.vi}?`;
  return either(
    () => numQ(ask, 'Bài toán có lời: nghe kĩ rồi tính', a <= 10 ? {kind: 'groups', pic: o.pic, a, b, op: '-'} : {kind: 'none'}, a - b, {max, reply: `${spk(`${a} ${MINUS} ${b} = ${a - b}`)}. Còn lại ${a - b} ${o.vi}.`, hints: ['"Bớt đi", "còn lại" thì làm phép trừ.']}),
    () => textQ(ask, 'Chọn phép tính đúng', {kind: 'none'}, `${a} ${MINUS} ${b}`, [`${a} + ${b}`, `${a} ${MINUS} ${b === 1 ? 2 : b - 1}`, `${b} + ${a}`].filter((x) => x !== `${a} ${MINUS} ${b}`), {reply: spk(`${a} ${MINUS} ${b} = ${a - b}`)}),
  );
};

/* ---- Chủ đề 4: Hình khối, vị trí ---- */
const SOLID_THINGS = {cube: ['🎲', '🧊'], box: ['📦', '🧱'], other: ['⚽', '🥫', '🏀', '🍊']};

export const solids = (): Question => {
  const s = pick(['cube', 'box'] as const);
  if (Math.random() < 0.5) {
    const opts = shuffle([{img: solidUri('cube')}, {img: solidUri('box')}]);
    return {ask: `Đâu là ${SOLID_VI[s]}?`, hint: 'Chọn khối đúng', visual: {kind: 'none'}, options: opts, answer: opts.findIndex((o) => o.img === solidUri(s)), lang: 'vi'};
  }
  const right = pick(SOLID_THINGS[s]);
  const wrong = shuffle([...SOLID_THINGS[s === 'cube' ? 'box' : 'cube'], ...SOLID_THINGS.other]).slice(0, 2);
  const opts = shuffle([right, ...wrong]);
  return {ask: `Đồ vật nào có dạng ${SOLID_VI[s]}?`, hint: 'Nhìn hình dạng đồ vật', visual: {kind: 'none'}, options: opts.map((p) => ({pic: p})), answer: opts.indexOf(right), lang: 'vi'};
};

const ANIMALS: [string, string][] = [
  ['🐶', 'con chó'],
  ['🐱', 'con mèo'],
  ['🐰', 'con thỏ'],
  ['🐸', 'con ếch'],
  ['🐻', 'con gấu'],
  ['🐷', 'con lợn'],
  ['🐵', 'con khỉ'],
];

export const position = (): Question => {
  const n = pick([3, 4, 5]);
  const row = shuffle(ANIMALS).slice(0, n);
  const vertical = Math.random() < 0.35;
  const opts = (right: number) => {
    const others = shuffle(row.map((_, i) => i).filter((i) => i !== right)).slice(0, 2);
    const idx = shuffle([right, ...others]);
    return {options: idx.map((i) => ({pic: row[i][0]})), answer: idx.indexOf(right)};
  };
  const visual: Visual = {kind: 'row', items: row.map((r) => r[0]), vertical};
  if (vertical) {
    const i = rnd(0, n - 2);
    const up = Math.random() < 0.5;
    const ref = up ? i + 1 : i; // hỏi con ở trên con thứ i+1, hoặc ở dưới con thứ i
    const right = up ? i : i + 1;
    return {ask: `Con nào ở ngay ${up ? 'trên' : 'dưới'} ${row[ref][1]}?`, hint: 'Nhìn chồng từ trên xuống dưới', visual, ...opts(right), lang: 'vi'};
  }
  if (n % 2 === 1 && Math.random() < 0.35) return {ask: 'Con nào đứng ở giữa?', hint: 'Bên trái và bên phải có số con bằng nhau', visual, ...opts((n - 1) / 2), lang: 'vi'};
  const left = Math.random() < 0.5;
  const i = left ? rnd(1, n - 1) : rnd(0, n - 2);
  const right = left ? i - 1 : i + 1;
  return {
    ask: `Con nào đứng ngay bên ${left ? 'trái' : 'phải'} ${row[i][1]}?`,
    hint: 'Bên trái, bên phải tính theo tay của con khi con nhìn vào màn hình',
    visual,
    ...opts(right),
    lang: 'vi',
  };
};

/* ================= HỌC KỲ II ================= */

/* ---- Chủ đề 6: Các số đến 100 ---- */
export const tensOnes = (): Question => {
  const n = rnd(11, 99);
  const t = Math.floor(n / 10);
  const o = n % 10;
  return pick([
    () => numQ('Có tất cả bao nhiêu que tính?', 'Mỗi bó là 1 chục que tính', {kind: 'tens', tens: t, ones: o}, n, {min: 10, max: 99}),
    () => fillQ(`${t} chục và ${o} đơn vị là số nào?`, 'Viết số chục trước, số đơn vị sau', {kind: 'tens', tens: t, ones: o}, n),
    () => fillQ(`Số ${n} gồm mấy chục?`, 'Chữ số bên trái là số chục', {kind: 'expr', text: String(n)}, t, {after: `chục và ${o} đơn vị`}),
  ])();
};

export const read100 = (): Question => {
  const n = rnd(11, 99);
  const swap = Number(String(n).split('').reverse().join(''));
  const pool = [...new Set([swap, n + 1, n - 1, n + 10, n - 10])].filter((x) => x >= 10 && x <= 99 && x !== n);
  if (Math.random() < 0.5) return textQ(`Số ${n} đọc là gì?`, 'Chọn cách đọc đúng', {kind: 'expr', text: String(n)}, readVi(n), pool.map(readVi), {speech: 'Số này đọc là gì?'});
  const {items, answer} = choices(n, pool, 3, String);
  return {ask: `Số ${readVi(n)} viết là số nào?`, hint: 'Nghe đọc, chọn số đúng', visual: {kind: 'text', text: readVi(n), big: true}, options: items.map((x) => ({text: String(x)})), answer, lang: 'vi'};
};

export const board100 = (): Question => {
  const t = rnd(1, 8);
  const u = rnd(2, 9);
  const c = t * 10 + u; // ô giữa: không ở mép bảng, nên ô xung quanh không nhảy dòng
  const cells = [c - 11, c - 10, c - 9, c - 1, c, c + 1, c + 9, c + 10, c + 11];
  const hide = rnd(0, 8);
  return fillQ('Số nào ở ô có dấu "?"', 'Sang phải thêm 1, xuống dưới thêm 10', {kind: 'grid', cols: 3, cells: cells.map((x, i) => (i === hide ? null : String(x)))}, cells[hide], {
    hints: ['Trong bảng số, mỗi ô bên phải lớn hơn 1.', 'Mỗi ô ở dưới lớn hơn 10.'],
  });
};

export const beforeAfter = (): Question => {
  const n = rnd(11, 98);
  const after = Math.random() < 0.5;
  return fillQ(`Số liền ${after ? 'sau' : 'trước'} của ${n} là số nào?`, after ? 'Liền sau: thêm 1' : 'Liền trước: bớt 1', {kind: 'expr', text: after ? `${n} → ?` : `? → ${n}`}, after ? n + 1 : n - 1);
};

/* ---- Chủ đề 7: Độ dài ---- */
const BAR_COLORS = ['#e8453c', '#2f80ed', '#27ae60'];
export const longer = (): Question => {
  const cms = shuffle([rnd(3, 5), rnd(6, 9), rnd(10, 14)]).slice(0, pick([2, 3]));
  const labels = ['A', 'B', 'C'].slice(0, cms.length);
  const long = Math.random() < 0.5;
  const right = cms.indexOf(long ? Math.max(...cms) : Math.min(...cms));
  return {
    ask: `Băng giấy nào ${long ? 'dài nhất' : 'ngắn nhất'}?`,
    hint: 'Các băng giấy bắt đầu cùng một chỗ',
    visual: {kind: 'bars', items: cms.map((cm, i) => ({label: labels[i], cm, color: BAR_COLORS[i]}))},
    options: labels.map((l) => ({text: `Băng ${l}`})),
    answer: right,
    lang: 'vi',
  };
};

export const measure = (): Question => {
  const cm = rnd(2, 15);
  return numQ('Băng giấy dài mấy xăng-ti-mét?', 'Đầu băng giấy đặt ở vạch 0', {kind: 'bars', items: [{label: '', cm, color: pick(BAR_COLORS)}], ruler: true}, cm, {min: 1, max: 20, unit: ' cm', reply: `Băng giấy dài ${cm} xăng-ti-mét.`});
};

export const cmCalc = (): Question => {
  if (Math.random() < 0.5) {
    const u = rnd(0, 8);
    const b = rnd(1, 9 - u);
    const a = rnd(u ? 0 : 1, 4) * 10 + u;
    const plus = Math.random() < 0.5;
    const e = plus ? `${a} cm + ${b} cm` : `${a + b} cm ${MINUS} ${b} cm`;
    return fillQ(`${e} = ?`, 'Tính như số, nhớ viết cm', {kind: 'expr', text: `${e} = ?`}, plus ? a + b : a, {before: `${e} =`, after: 'cm', speech: spk(`${e} = ?`)});
  }
  const u = rnd(1, 9);
  const a = rnd(1, 3) * 10 + u;
  const b = rnd(1, u);
  return numQ(`Sợi dây dài ${a} cm, cắt đi ${b} cm. Sợi dây còn lại dài mấy xăng-ti-mét?`, 'Cắt đi thì làm phép trừ', {kind: 'none'}, a - b, {min: 1, max: 99, unit: ' cm', speech: `Sợi dây dài ${a} xăng-ti-mét, cắt đi ${b} xăng-ti-mét. Sợi dây còn lại dài mấy xăng-ti-mét?`});
};

/* ---- Chủ đề 8: Cộng, trừ không nhớ trong phạm vi 100 ---- */
/** digits: 1 = số có hai chữ số cộng số có một chữ số (Bài 29), 2 = hai chữ số cộng hai chữ số (Bài 30), không có = trộn. */
export function add100Pair(digits?: 1 | 2): [number, number] {
  const kind = digits === 1 ? 0 : digits === 2 ? rnd(1, 2) : rnd(0, 2);
  if (kind === 0) {
    const u = rnd(0, 8);
    return [rnd(1, 9) * 10 + u, rnd(1, 9 - u)];
  }
  if (kind === 1) {
    const a = rnd(1, 8) * 10;
    return [a, rnd(1, 9 - a / 10) * 10];
  }
  const at = rnd(1, 8);
  const bt = rnd(1, 9 - at);
  const au = rnd(0, 9);
  const bu = rnd(0, 9 - au);
  return [at * 10 + au, bt * 10 + bu];
}
export function sub100Pair(digits?: 1 | 2): [number, number] {
  const at = rnd(1, 9);
  const kind = digits === 1 ? 0 : digits === 2 ? rnd(1, 2) : rnd(0, 2);
  const au = rnd(kind === 0 ? 1 : 0, 9);
  if (kind === 0) return [at * 10 + au, rnd(1, au)];
  if (kind === 1) return [at * 10, rnd(1, at) * 10];
  return [at * 10 + au, rnd(1, at) * 10 + rnd(0, au)];
}

export const addTwo = (digits?: 1 | 2) => (): Question => {
  const [a, b] = add100Pair(digits);
  const e = `${a} + ${b}`;
  return either(
    () => fillQ(`${e} = ?`, 'Cộng đơn vị với đơn vị, chục với chục', {kind: 'expr', text: `${e} = ?`}, a + b, {before: `${e} =`, speech: spk(`${e} = ?`)}),
    () => numQ(`${e} = ?`, 'Cộng đơn vị với đơn vị, chục với chục', {kind: 'expr', text: `${e} = ?`}, a + b, {min: 0, max: 99, speech: spk(`${e} = ?`)}),
  );
};

export const subTwo = (digits?: 1 | 2) => (): Question => {
  const [a, b] = sub100Pair(digits);
  const e = `${a} ${MINUS} ${b}`;
  return either(
    () => fillQ(`${e} = ?`, 'Trừ đơn vị với đơn vị, chục với chục', {kind: 'expr', text: `${e} = ?`}, a - b, {before: `${e} =`, speech: spk(`${e} = ?`)}),
    () => numQ(`${e} = ?`, 'Trừ đơn vị với đơn vị, chục với chục', {kind: 'expr', text: `${e} = ?`}, a - b, {min: 0, max: 99, speech: spk(`${e} = ?`)}),
  );
};
export const add100 = addTwo();
export const sub100 = subTwo();

const W100: ((a: number, b: number) => [string, 'add' | 'sub'])[] = [
  (a, b) => [`Lớp 1A có ${a} quyển truyện, lớp 1B có ${b} quyển truyện. Hai lớp có tất cả bao nhiêu quyển truyện?`, 'add'],
  (a, b) => [`Vườn có ${a} cây cam và ${b} cây bưởi. Vườn có tất cả bao nhiêu cây?`, 'add'],
  (a, b) => [`Mẹ hái được ${a} quả trứng gà. Mẹ đã bán ${b} quả. Mẹ còn lại bao nhiêu quả trứng?`, 'sub'],
  (a, b) => [`Thư viện có ${a} quyển sách. Các bạn mượn ${b} quyển. Thư viện còn bao nhiêu quyển sách?`, 'sub'],
];
export const word100 = (): Question => {
  const t = pick(W100);
  const add = t(0, 0)[1] === 'add';
  const [a, b] = add ? add100Pair() : sub100Pair();
  const [ask] = t(a, b);
  const ans = add ? a + b : a - b;
  return numQ(ask, 'Bài toán có lời: nghe kĩ rồi tính', {kind: 'none'}, ans, {min: 0, max: 99, hints: [add ? '"Tất cả" thì làm phép cộng.' : '"Còn lại" thì làm phép trừ.', `Phép tính: ${a} ${add ? '+' : MINUS} ${b}`]});
};

/* ---- Chủ đề 9: Thời gian, giờ và lịch ---- */
export const WEEK = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export const clock = (): Question => {
  const h = rnd(1, 12);
  if (Math.random() < 0.5) return textQ('Đồng hồ chỉ mấy giờ?', 'Kim ngắn chỉ giờ, kim dài chỉ số 12', {kind: 'img', src: clockUri(h), alt: 'đồng hồ'}, `${h} giờ`, Array.from({length: 12}, (_, i) => `${i + 1} giờ`), {reply: `Đồng hồ chỉ ${h} giờ.`});
  const others = shuffle(Array.from({length: 12}, (_, i) => i + 1).filter((x) => x !== h)).slice(0, 2);
  const hs = shuffle([h, ...others]);
  return {ask: `Đồng hồ nào chỉ ${h} giờ?`, hint: 'Kim ngắn chỉ giờ', visual: {kind: 'none'}, options: hs.map((x) => ({img: clockUri(x)})), answer: hs.indexOf(h), lang: 'vi'};
};

export const week = (): Question => {
  const i = rnd(0, 6);
  const kind = rnd(0, 2);
  if (kind === 2) return numQ('Một tuần lễ có mấy ngày?', 'Đếm từ Thứ Hai tới Chủ nhật', {kind: 'row', items: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']}, 7, {min: 1, max: 10});
  const next = kind === 0;
  const ans = WEEK[(i + (next ? 1 : 6)) % 7];
  return textQ(`Hôm nay là ${WEEK[i]}. ${next ? 'Ngày mai' : 'Hôm qua'} là thứ mấy?`, 'Các ngày nối tiếp: Thứ Hai, Thứ Ba, … Thứ Bảy, Chủ nhật', {kind: 'text', text: WEEK[i], big: true}, ans, WEEK);
};

/** Một ngày trong năm học (tháng 9/2026 – 5/2027), tránh ngày cuối tháng để "ngày mai" cùng tháng. */
function schoolDate(): Date {
  const months: [number, number][] = [
    [2026, 8],
    [2026, 9],
    [2026, 10],
    [2026, 11],
    [2027, 0],
    [2027, 1],
    [2027, 2],
    [2027, 3],
    [2027, 4],
  ];
  const [y, m] = pick(months);
  return new Date(Date.UTC(y, m, rnd(1, 27)));
}

export const calPage = (): Question => {
  const d = schoolDate();
  const wd = WEEK[d.getUTCDay()];
  const day = d.getUTCDate();
  const month = d.getUTCMonth() + 1;
  const visual: Visual = {kind: 'calpage', weekday: wd, day, month};
  const kind = rnd(0, 2);
  if (kind === 0) return textQ('Tờ lịch cho biết hôm nay là thứ mấy?', 'Đọc dòng chữ dưới số ngày', visual, wd, WEEK);
  if (kind === 1) return numQ('Tờ lịch cho biết hôm nay là ngày bao nhiêu?', 'Số to ở giữa tờ lịch là ngày', visual, day, {min: 1, max: 31});
  const nw = WEEK[(d.getUTCDay() + 1) % 7];
  const right = `${nw}, ngày ${day + 1}`;
  const pool = [`${wd}, ngày ${day + 1}`, `${nw}, ngày ${day}`, `${WEEK[(d.getUTCDay() + 6) % 7]}, ngày ${day - 1 || day + 2}`];
  return textQ('Ngày mai là thứ mấy, ngày bao nhiêu?', 'Ngày mai: thứ tiếp theo, ngày thêm 1', visual, right, pool);
};
