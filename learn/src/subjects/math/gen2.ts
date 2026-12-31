/**
 * Dạng bài thêm cho môn Toán: đúng sai, nối, xếp nhóm, chọn nhiều, khung 10 ô, tia số, tách số, đặt tính, sơ đồ.
 * Mỗi dạng nhận một nguồn phép tính (Calc) nên dùng được cho mọi phạm vi. Đáp án do mã tính.
 */
import type {Question, Visual} from '../../engine/types';
import {pick, rnd, shuffle} from '../../engine/util';
import {MINUS as M, OBJ, add100Pair, fillQ, numQ, spk, sub100Pair, textQ} from './gen';

export type Calc = {e: string; v: number};
type Src = () => Calc;
export const sum = (a: number, b: number): Calc => ({e: `${a} + ${b}`, v: a + b});
export const diff = (a: number, b: number): Calc => ({e: `${a} ${M} ${b}`, v: a - b});
const either = (...s: Src[]): Src => () => pick(s)();

/* ---------- Nguồn phép tính ---------- */
export const plus10: Src = () => {
  const a = rnd(1, 8);
  return sum(a, rnd(1, 10 - a));
};
export const minus10: Src = () => {
  const a = rnd(3, 10);
  return diff(a, rnd(1, a - 1));
};
export const calc10 = either(plus10, minus10);

/** Hai số có một chữ số, tổng lớn hơn 10. */
export const crossAdd = (): [number, number] => {
  const a = rnd(3, 9);
  return [a, rnd(11 - a, 9)];
};
/** Mười mấy trừ một số lớn hơn phần lẻ. */
export const crossSub = (): [number, number] => {
  const u = rnd(1, 7);
  return [10 + u, rnd(u + 1, 9)];
};
export const cross20Plus: Src = () => sum(...crossAdd());
export const cross20Minus: Src = () => diff(...crossSub());
export const teens: Src = () => {
  const u = rnd(2, 8);
  return Math.random() < 0.5 ? sum(10 + u, rnd(1, 9 - u)) : diff(10 + u, rnd(1, u));
};
export const doubles: Src = () => {
  const n = rnd(3, 9);
  return sum(n, Math.random() < 0.5 || n === 9 ? n : n + 1);
};
export const nearMinus: Src = () => {
  const b = rnd(7, 9);
  return diff(b + rnd(2, 4), b);
};
export const calc20 = either(teens, cross20Plus, cross20Minus);

export const plus100: Src = () => sum(...add100Pair());
export const minus100: Src = () => diff(...sub100Pair());
export const calc100 = either(plus100, minus100);
export const tens100: Src = () => {
  const u = rnd(0, 9);
  const t = rnd(2, 8);
  return Math.random() < 0.5 ? sum(t * 10 + u, rnd(1, 9 - t) * 10) : diff(t * 10 + u, rnd(1, t - 1) * 10);
};

/** n phép tính có kết quả khác nhau. */
export function distinct(src: Src, n: number): Calc[] {
  const out: Calc[] = [];
  for (let g = 0; out.length < n && g < 300; g++) {
    const c = src();
    if (!out.some((x) => x.v === c.v || x.e === c.e)) out.push(c);
  }
  return out;
}

/** Số sai không vượt phạm vi đang học (10, 20 hay 100). */
const inRange = (v: number, x: number) => x <= (v <= 10 ? 10 : v <= 20 ? 20 : 100);

/* ---------- Dạng bài ---------- */
/** Tính: chọn hoặc bấm số. */
export const calcQ = (src: Src) => (): Question => {
  const c = src();
  const ask = `${c.e} = ?`;
  const vis: Visual = {kind: 'expr', text: ask};
  const o = {speech: spk(ask), reply: spk(`${c.e} = ${c.v}`)};
  return Math.random() < 0.4 ? numQ(ask, 'Tính rồi chọn kết quả', vis, c.v, {max: c.v > 20 ? 99 : 20, ...o}) : fillQ(ask, 'Tính rồi bấm số', vis, c.v, {before: `${c.e} =`, ...o});
};

/** Đúng hay sai? Kết quả sai lấy từ lỗi hay gặp: lệch 1, lệch 10. */
export const trueFalse = (src: Src) => (): Question => {
  const c = src();
  const right = Math.random() < 0.5;
  const v = right ? c.v : pick([c.v - 1, c.v + 1, ...(c.v > 20 && c.v < 90 ? [c.v + 10, c.v - 10] : [])].filter((x) => x >= 0 && inRange(c.v, x)));
  return {
    ask: `${c.e} = ${v}. Đúng hay sai?`,
    speech: `${spk(`${c.e} = ${v}`)}. Đúng hay sai?`,
    hint: 'Tự tính trước, rồi so với kết quả trên bảng',
    visual: {kind: 'expr', text: `${c.e} = ${v}`},
    options: [{text: '👍 Đúng'}, {text: '👎 Sai'}],
    answer: right ? 0 : 1,
    lang: 'vi',
    reply: `${spk(`${c.e} = ${c.v}`)}.`,
  };
};

/** Nối phép tính với kết quả. */
export const matchCalc = (src: Src) => (): Question => {
  const list = distinct(src, 4);
  const right = list.map((c) => String(c.v));
  return {
    ask: 'Nối phép tính với kết quả đúng',
    hint: 'Kéo từ phép tính sang kết quả, hoặc chạm hai ô',
    visual: {kind: 'none'},
    options: [],
    answer: -1,
    lang: 'vi',
    input: {kind: 'match', left: list.map((c) => ({text: c.e})), right, show: shuffle(right.map((_, i) => i)), answer: list.map((c) => `${c.e} = ${c.v}`).join('; ')},
  };
};

/** Xếp phép tính vào nhóm bé hơn, lớn hơn một số. */
export const groupCalc = (src: Src, cut: number) => (): Question => {
  const pool = distinct(src, 12).filter((c) => c.v !== cut);
  const lo = pool.filter((c) => c.v < cut).slice(0, 3);
  const hi = pool.filter((c) => c.v > cut).slice(0, 3);
  if (lo.length < 2 || hi.length < 2) return matchCalc(src)();
  const items = shuffle([...lo.map((c) => ({text: c.e, g: 0})), ...hi.map((c) => ({text: c.e, g: 1}))]);
  const names = [`Bé hơn ${cut}`, `Lớn hơn ${cut}`];
  return {
    ask: `Kết quả bé hơn hay lớn hơn ${cut}? Xếp vào nhóm đúng`,
    hint: 'Kéo từng phép tính vào nhóm, hoặc chạm phép tính rồi chạm tên nhóm',
    visual: {kind: 'none'},
    options: [],
    answer: -1,
    lang: 'vi',
    input: {kind: 'group', names, items, answer: names.map((n, g) => `${n}: ${items.filter((i) => i.g === g).map((i) => i.text).join(', ')}`).join('; ')},
  };
};

/** Chọn mọi phép tính có kết quả bằng n. */
const multi = (n: number, right: string[], wrong: string[]): Question => ({
  ask: `Chọn mọi phép tính có kết quả bằng ${n}`,
  hint: 'Có thể có nhiều đáp án đúng',
  visual: {kind: 'none'},
  options: [],
  answer: -1,
  lang: 'vi',
  input: {kind: 'multi', opts: shuffle([...right, ...wrong]), right, answer: right.join(', ')},
});
export const pairsTo = (n: number) => (): Question => {
  const all = shuffle(Array.from({length: n - 1}, (_, i) => i + 1));
  const k = rnd(2, 3);
  const right: string[] = [];
  for (const a of all) if (right.length < k && !right.includes(`${n - a} + ${a}`)) right.push(`${a} + ${n - a}`);
  // Đáp án sai có tổng lệch 1.
  const bad = shuffle(all.filter((a) => a < n - 1)).slice(0, 5 - right.length).map((a) => `${a} + ${n - a - 1}`);
  return multi(n, right, bad);
};
export const multiCalc = (src: Src) => (): Question => {
  for (let g = 0; g < 60; g++) {
    const all = Array.from({length: 40}, src);
    const v = pick(all).v;
    const right = [...new Set(all.filter((c) => c.v === v).map((c) => c.e))].slice(0, 3);
    const wrong = [...new Set(all.filter((c) => c.v !== v).map((c) => c.e))].slice(0, 5 - right.length);
    if (right.length >= 2) return multi(v, right, wrong);
  }
  return matchCalc(src)();
};

/** So sánh kết quả phép tính với một số, hoặc hai phép tính với nhau. */
export const compareCalc = (src: Src) => (): Question => {
  const c = src();
  const d = Math.random() < 0.5 ? src() : null;
  const right = d ? d.v : pick([c.v, c.v + 1, Math.max(0, c.v - 1), c.v + 2].filter((x) => inRange(c.v, x)));
  const s = c.v > right ? '>' : c.v < right ? '<' : '=';
  const text = `${c.e} □ ${d ? d.e : right}`;
  return {
    ask: text,
    speech: 'Tính rồi chọn dấu lớn hơn, bé hơn hoặc bằng',
    hint: 'Tính từng bên trước, rồi mới chọn dấu',
    visual: {kind: 'expr', text},
    options: ['>', '<', '='].map((t) => ({text: t})),
    answer: ['>', '<', '='].indexOf(s),
    lang: 'vi',
    reply: d ? `Bên trái bằng ${c.v}, bên phải bằng ${right}.` : `Bên trái bằng ${c.v}.`,
  };
};

/** Xếp phép tính theo kết quả từ bé đến lớn. */
export const orderCalc = (src: Src) => (): Question => ({
  ask: 'Xếp các phép tính theo kết quả từ bé đến lớn',
  hint: 'Tính từng phép tính trước rồi mới xếp',
  visual: {kind: 'none'},
  options: [],
  answer: -1,
  lang: 'vi',
  input: {kind: 'order', tokens: distinct(src, 4).sort((x, y) => x.v - y.v).map((c) => c.e), join: ', '},
});

type Cell = 'a' | 'b' | 'x' | '';
const fillCells = (n: number, size: number): Cell[] => Array.from({length: size}, (_, i) => (i < n ? 'a' : ''));
export const frameCount = (): Question => {
  const n = rnd(3, 10);
  return numQ('Trong khung có mấy hạt?', 'Hàng trên đầy là 5, đếm tiếp hàng dưới', {kind: 'frame', cells: fillCells(n, 10)}, n, {min: 0, max: 10, reply: `Có ${n} hạt.`});
};
export const frame20 = (): Question => {
  const n = rnd(11, 19);
  return numQ('Hai khung có tất cả mấy hạt?', 'Khung đầy là 10, chỉ đếm khung thứ hai', {kind: 'frame', cells: fillCells(n, 20)}, n, {min: 10, max: 20, reply: `10 và ${n - 10} là ${n}.`});
};
export const toTen = (): Question => {
  const n = rnd(1, 9);
  return fillQ('Cần thêm mấy hạt để đầy khung 10?', 'Đếm ô trống', {kind: 'frame', cells: fillCells(n, 10)}, 10 - n, {before: `${n} +`, after: '= 10', reply: `${n} và ${10 - n} là bạn của 10.`});
};

/** Nhìn bước nhảy trên tia số, chọn phép tính. */
export const jumpQ = (): Question => {
  const up = Math.random() < 0.5;
  const k = rnd(2, 4);
  const a = up ? rnd(1, 10 - k) : rnd(k, 10);
  const to = up ? a + k : a - k;
  const right = up ? `${a} + ${k}` : `${a} ${M} ${k}`;
  const wrong = [up ? `${a} ${M} ${k}` : `${a} + ${k}`, up ? `${a} + ${k + 1}` : `${a} ${M} ${k - 1}`, up ? `${a} + ${k - 1}` : `${to} ${M} ${k}`].filter((x) => {
    const [x1, op, y1] = x.split(' ');
    const v = op === '+' ? +x1 + +y1 : +x1 - +y1;
    return v >= 0 && v <= 10;
  });
  const d = up ? 1 : -1;
  return textQ('Chú ếch nhảy theo phép tính nào?', 'Xem ếch đứng ở số nào, nhảy tới hay lùi mấy bước', {kind: 'line', from: 0, to: 10, mark: a, jumps: Array.from({length: k}, (_, i) => [a + i * d, a + (i + 1) * d, up ? '+1' : `${M}1`] as [number, number, string])}, right, [...wrong, `${to} + 0`], {
    reply: `Ếch từ số ${a} ${up ? 'nhảy tới' : 'nhảy lùi'} ${k} bước, tới số ${to}.`,
  });
};

/** Điền số còn thiếu vào sơ đồ tách số. whole: cố định số ở trên. */
export const bondQ = (max: number, whole?: number) => (): Question => {
  const n = whole ?? rnd(3, max);
  const a = rnd(1, n - 1);
  const top = whole === undefined && Math.random() < 0.3;
  const reply = `${n} gồm ${a} và ${n - a}.`;
  return top
    ? fillQ('Gộp hai phần lại được mấy?', 'Cộng hai số ở dưới', {kind: 'bond', whole: null, parts: [a, n - a]}, n, {reply})
    : fillQ('Phần còn thiếu là số mấy?', 'Hai số ở dưới gộp lại bằng số ở trên', {kind: 'bond', whole: n, parts: Math.random() < 0.5 ? [a, null] : [null, a]}, n - a, {reply});
};

/** Đặt tính theo cột dọc rồi điền kết quả. */
export const columnQ = (): Question => {
  const add = Math.random() < 0.5;
  const [a, b] = add ? add100Pair(pick([1, 2] as const)) : sub100Pair(pick([1, 2] as const));
  const r = add ? a + b : a - b;
  const op = add ? '+' : M;
  return fillQ('Tính theo cột dọc, viết kết quả', 'Tính cột đơn vị trước, rồi tới cột chục', {kind: 'column', a, b, op: op as '+' | '−', res: ''}, r, {reply: spk(`${a} ${op} ${b} = ${r}`)});
};

/** Nhìn sơ đồ đoạn thẳng, tìm số còn thiếu. */
export const modelQ = (max: number) => (): Question => {
  const o = pick(OBJ);
  const plusQ = Math.random() < 0.5;
  const [a, b] = max > 20 ? (plusQ ? add100Pair() : sub100Pair(1)) : plusQ ? [rnd(1, 6), rnd(1, 4)] : (() => {
    const x = rnd(4, 10);
    return [x, rnd(1, x - 1)] as [number, number];
  })();
  const top = Math.min(max, 99);
  return plusQ
    ? numQ(`Lan có ${a} ${o.vi}, Minh có ${b} ${o.vi}. Cả hai bạn có bao nhiêu ${o.vi}?`, 'Nhìn sơ đồ: gộp hai phần lại', {kind: 'model', parts: [['Lan', a], ['Minh', b]], total: ['Cả hai bạn', null]}, a + b, {max: top, reply: spk(`${a} + ${b} = ${a + b}`)})
    : numQ(`Có ${a} ${o.vi}, trong đó ${b} ${o.vi} của Lan, còn lại của Minh. Minh có bao nhiêu ${o.vi}?`, 'Nhìn sơ đồ: biết tất cả và một phần', {kind: 'model', parts: [['Lan', b], ['Minh', null]], total: ['Tất cả', a]}, a - b, {max: top, reply: spk(`${a} ${M} ${b} = ${a - b}`)});
};

/** Các dạng làm thay đổi không khí, thêm vào bài theo từng phạm vi. */
export const variety = (src: Src, cut: number) => [trueFalse(src), matchCalc(src), groupCalc(src, cut), multiCalc(src), compareCalc(src), orderCalc(src)];
