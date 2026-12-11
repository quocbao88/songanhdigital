/**
 * Toán tư duy 3 cấp (dạng bài kiểu Kangaroo, Toán tư duy lớp 1): quy luật, đếm hình, cân thăng bằng, tìm số,
 * tháp số, logic thứ tự, sudoku hình 4×4, chuỗi phép tính, bài đố.
 * Cấp 1: trong phạm vi 10. Cấp 2: trong phạm vi 20. Cấp 3: trong phạm vi 100.
 * Mỗi câu có 2–3 bước gợi ý soạn sẵn. Đáp án do mã tính và là duy nhất.
 */
import type {Question} from '../../engine/types';
import {choices, numChoices, pick, rnd, shuffle} from '../../engine/util';
import {FIGURES, figureUri} from './draw';
import {spk} from './gen';

export type Level = 1 | 2 | 3;
const MAX: Record<Level, number> = {1: 10, 2: 20, 3: 100};
const MINUS = '−';

const num = (ask: string, hint: string, visual: Question['visual'], ans: number, hints: string[], max = 100, speech?: string): Question => {
  const {items, answer} = numChoices(ans, 4, 0, max);
  return {ask, hint, visual, options: items.map((n) => ({text: String(n)})), answer, hints, lang: 'vi', speech};
};
const fill = (ask: string, hint: string, visual: Question['visual'], ans: number, hints: string[], speech?: string): Question => ({
  ask,
  hint,
  visual,
  options: [],
  answer: -1,
  input: {kind: 'fill', answer: String(ans), pad: 'num'},
  hints,
  lang: 'vi',
  speech,
});

/* ---------- Quy luật ---------- */
const PAT_PICS = ['🔴', '🔵', '🟡', '🟢', '⭐', '🌙', '🍎', '🍌'];
export const pattern = (l: Level) => (): Question => {
  if (l === 1 && Math.random() < 0.5) {
    const [a, b, c] = shuffle(PAT_PICS).slice(0, 3);
    const unit = pick([[a, b], [a, a, b], [a, b, b], [a, b, c]]);
    const seq = Array.from({length: unit.length * 2 + 1}, (_, i) => unit[i % unit.length]);
    const right = seq.pop()!;
    const {items, answer} = choices(right, [a, b, c], 3, (x) => x);
    return {
      ask: 'Hình tiếp theo là hình nào?',
      hint: 'Tìm nhóm hình được lặp lại',
      visual: {kind: 'row', items: [...seq, '?']},
      options: items.map((p) => ({pic: p})),
      answer,
      hints: [`Nhóm lặp lại là: ${unit.join(' ')}`, 'Đọc lại từ đầu theo nhóm, rồi xem hình tiếp theo.'],
      lang: 'vi',
    };
  }
  const steps = l === 1 ? [1, 2] : l === 2 ? [2, 3, 5, -1, -2] : [5, 10, 3, 4, -5, -10];
  const step = pick(steps);
  const len = 5;
  const max = MAX[l];
  const start = step > 0 ? rnd(0, max - step * (len - 1)) : rnd(-step * (len - 1), max);
  const seq = Array.from({length: len}, (_, i) => start + step * i);
  const hide = l === 1 ? len - 1 : rnd(1, len - 1);
  const cells = seq.map((x, i) => (i === hide ? '?' : String(x)));
  return fill(
    'Số nào thay cho dấu "?"',
    'Mỗi số hơn kém số trước bao nhiêu?',
    {kind: 'row', items: cells},
    seq[hide],
    [`Xem hai số cạnh nhau: ${seq[0]} và ${seq[1]}.`, step > 0 ? `Mỗi lần thêm ${step}.` : `Mỗi lần bớt ${-step}.`],
  );
};

/* ---------- Đếm hình ---------- */
const WHAT = {triangle: 'hình tam giác', square: 'hình vuông', rect: 'hình chữ nhật'};
export const countFigure = (l: Level) => (): Question => {
  const f = pick(FIGURES.filter((x) => x.level === l));
  return num(`Hình bên có tất cả bao nhiêu ${WHAT[f.what]}?`, 'Đếm hình nhỏ trước, rồi hình ghép', {kind: 'img', src: figureUri(f.lines), alt: 'hình để đếm'}, f.count, [
    `Đếm các ${WHAT[f.what]} nhỏ, đứng riêng.`,
    `Rồi đếm các ${WHAT[f.what]} ghép từ 2 hình nhỏ, 3 hình nhỏ…`,
    'Cộng tất cả lại.',
  ], 20);
};

/* ---------- Cân thăng bằng ---------- */
const PETS = ['🐱', '🐶', '🐰', '🐥'];
export const balance = (l: Level) => (): Question => {
  const [p, q] = shuffle(PETS).slice(0, 2);
  if (l === 1) {
    const x = rnd(1, 5);
    return num(`Mỗi ${p} nặng mấy?`, 'Hai bên cân nặng bằng nhau', {kind: 'balance', pans: [{left: [p, p], right: [String(2 * x)]}]}, x, [`Hai ${p} nặng ${2 * x}.`, `Hai số giống nhau cộng lại bằng ${2 * x}.`], 10, `Hai con vật nặng ${2 * x}. Mỗi con nặng mấy?`);
  }
  if (l === 2) {
    const x = rnd(2, 9);
    const k = rnd(1, 20 - x);
    return num(`${p} nặng mấy?`, 'Hai bên cân nặng bằng nhau', {kind: 'balance', pans: [{left: [p, String(k)], right: [String(x + k)]}]}, x, [`${p} cùng quả cân ${k} nặng bằng ${x + k}.`, `Lấy ${x + k} bớt đi ${k}.`], 20);
  }
  const x = rnd(2, 9);
  if (Math.random() < 0.5)
    return num(`${q} nặng mấy?`, 'Xem cân thứ nhất rồi cân thứ hai', {kind: 'balance', pans: [{left: [p], right: [String(x)]}, {left: [q], right: [p, p]}]}, 2 * x, [`${p} nặng ${x}.`, `${q} nặng bằng hai ${p}: ${x} + ${x}.`], 30);
  const y = rnd(2, 9);
  return num(`${q} nặng mấy?`, 'Xem cân thứ nhất rồi cân thứ hai', {kind: 'balance', pans: [{left: [p], right: [String(x)]}, {left: [p, q], right: [String(x + y)]}]}, y, [`${p} nặng ${x}.`, `${p} và ${q} nặng ${x + y}, bớt phần của ${p}.`], 30);
};

/* ---------- Tìm số trong ô trống ---------- */
export const missingNum = (l: Level) => (): Question => {
  let a: number, b: number;
  if (l === 3) {
    a = rnd(1, 8) * 10 + rnd(0, 4);
    b = rnd(1, 9 - Math.floor(a / 10)) * 10 + rnd(0, 4);
  } else {
    const max = MAX[l];
    // phạm vi 20 không nhớ: hàng đơn vị cộng không quá 9
    a = l === 2 ? 10 + rnd(0, 8) : rnd(0, max - 1);
    b = l === 2 ? rnd(1, 9 - (a % 10)) : rnd(1, max - a);
  }
  const c = a + b;
  const [text, ans] = pick<[string, number]>([
    [`□ + ${b} = ${c}`, a],
    [`${a} + □ = ${c}`, b],
    [`${c} ${MINUS} □ = ${a}`, b],
    [`□ ${MINUS} ${b} = ${a}`, c],
  ]);
  return fill(text, 'Số nào điền vào ô trống?', {kind: 'expr', text}, ans, ['Phép trừ là ngược của phép cộng.', text.startsWith(`□ ${MINUS}`) ? `Ô trống bớt ${b} còn ${a}, vậy ô trống là ${a} + ${b}.` : 'Thử đặt một số vào ô rồi tính xem có đúng không.'], spk(text));
};

/* ---------- Tháp số: mỗi ô bằng tổng hai ô ngay dưới ---------- */
export const pyramid = (l: Level) => (): Question => {
  const base = l === 1 ? [rnd(1, 5), rnd(1, 5)] : l === 2 ? [rnd(1, 5), rnd(1, 5), rnd(1, 5)] : [rnd(2, 10), rnd(2, 10), rnd(2, 10)];
  const rows: number[][] = [base];
  while (rows[0].length > 1) rows.unshift(rows[0].slice(1).map((x, i) => x + rows[0][i]));
  const flat = rows.flatMap((r, i) => r.map((_, k) => [i, k] as const));
  const [hi, hk] = pick(flat);
  const ans = rows[hi][hk];
  return fill('Số nào ở ô có dấu "?"', 'Mỗi ô bằng tổng hai ô ngay bên dưới', {kind: 'pyramid', rows: rows.map((r, i) => r.map((x, k) => (i === hi && k === hk ? null : x)))}, ans, [
    'Mỗi ô ở trên = ô dưới bên trái + ô dưới bên phải.',
    hi === rows.length - 1 ? 'Ô ở hàng dưới cùng: lấy ô bên trên trừ đi ô bên cạnh.' : 'Cộng hai ô ngay bên dưới ô dấu hỏi.',
  ]);
};

/* ---------- Logic thứ tự ---------- */
const KIDS = ['An', 'Bình', 'Chi', 'Dũng'];
const RACERS: [string, string][] = [
  ['🐰', 'Thỏ'],
  ['🐢', 'Rùa'],
  ['🐱', 'Mèo'],
  ['🐶', 'Chó'],
];
export const logic = (l: Level) => (): Question => {
  const n = l === 3 ? 4 : 3;
  if (Math.random() < 0.5) {
    const order = shuffle(KIDS).slice(0, n); // cao nhất trước
    const facts = order.slice(0, -1).map((x, i) => `${x} cao hơn ${order[i + 1]}`);
    const text = (l === 1 ? facts : shuffle(facts)).join('. ') + '.';
    const tall = Math.random() < 0.5;
    const right = tall ? order[0] : order[n - 1];
    const {items, answer} = choices(right, order, n, (x) => x);
    return {ask: `${text} Ai ${tall ? 'cao nhất' : 'thấp nhất'}?`, hint: 'Xếp các bạn từ cao đến thấp', visual: {kind: 'none'}, options: items.map((t) => ({text: t})), answer, hints: ['Bạn cao nhất không thấp hơn ai cả.', `Thử xếp: ${order[0]} … rồi tới ai?`], lang: 'vi'};
  }
  const order = shuffle(RACERS).slice(0, n); // về đích trước tiên trước
  const facts = order.slice(0, -1).map((x, i) => `${x[1]} về đích trước ${order[i + 1][1]}`);
  const text = (l === 1 ? facts : shuffle(facts)).join('. ') + '.';
  const first = Math.random() < 0.5;
  const right = first ? order[0] : order[n - 1];
  const {items, answer} = choices(right, order, n, (x) => x[1]);
  return {
    ask: `${text} Con nào về ${first ? 'nhất' : 'cuối cùng'}?`,
    hint: 'Xếp các con vật theo thứ tự về đích',
    visual: {kind: 'none'},
    options: items.map((x) => ({pic: x[0], text: x[1]})),
    answer,
    hints: ['Con về nhất thì về trước tất cả các con khác.', 'Viết lần lượt: con về trước, rồi con về sau.'],
    lang: 'vi',
  };
};

/* ---------- Sudoku hình 4×4 ---------- */
const FRUITS = ['🍎', '🍌', '🍇', '🍓'];
export function sudokuGrid(): number[][] {
  let g = [
    [0, 1, 2, 3],
    [2, 3, 0, 1],
    [1, 0, 3, 2],
    [3, 2, 1, 0],
  ];
  const perm = shuffle([0, 1, 2, 3]);
  g = g.map((r) => r.map((v) => perm[v]));
  if (Math.random() < 0.5) g = [g[1], g[0], g[2], g[3]];
  if (Math.random() < 0.5) g = [g[0], g[1], g[3], g[2]];
  if (Math.random() < 0.5) g = g.map((r) => [r[1], r[0], r[2], r[3]]);
  if (Math.random() < 0.5) g = g[0].map((_, c) => g.map((r) => r[c]));
  return g;
}
/** Các số còn có thể đặt vào ô (r, c) khi đã biết các ô không bị che. */
export function candidates(g: (number | null)[][], r: number, c: number): number[] {
  const seen = new Set<number>();
  for (let k = 0; k < 4; k++) {
    if (g[r][k] !== null) seen.add(g[r][k]!);
    if (g[k][c] !== null) seen.add(g[k][c]!);
  }
  const br = r - (r % 2);
  const bc = c - (c % 2);
  for (const [i, k] of [
    [br, bc],
    [br, bc + 1],
    [br + 1, bc],
    [br + 1, bc + 1],
  ])
    if (g[i][k] !== null) seen.add(g[i][k]!);
  return [0, 1, 2, 3].filter((v) => !seen.has(v));
}
export const sudoku = (l: Level) => (): Question => {
  for (;;) {
    const full = sudokuGrid();
    const holes = shuffle(Array.from({length: 16}, (_, i) => i)).slice(0, l === 1 ? 1 : l === 2 ? 5 : 8);
    const g: (number | null)[][] = full.map((r, i) => r.map((v, k) => (holes.includes(i * 4 + k) ? null : v)));
    const target = holes.find((h) => candidates(g, Math.floor(h / 4), h % 4).length === 1);
    if (target === undefined) continue;
    const r = Math.floor(target / 4);
    const c = target % 4;
    const right = full[r][c];
    const opts = shuffle([0, 1, 2, 3]);
    return {
      ask: 'Ô có dấu "?" cần hình nào?',
      hint: 'Mỗi hàng, mỗi cột, mỗi ô 2×2 có đủ 4 hình khác nhau',
      visual: {kind: 'grid', cols: 4, cells: g.flat().map((v, i) => (i === target ? null : v === null ? '' : FRUITS[v]))},
      options: opts.map((v) => ({pic: FRUITS[v]})),
      answer: opts.indexOf(right),
      hints: ['Xem hàng có dấu "?": hình nào đã có rồi?', 'Xem thêm cột và ô vuông 2×2 chứa dấu "?".', 'Hình còn thiếu chính là đáp án.'],
      lang: 'vi',
    };
  }
};

/* ---------- Chuỗi phép tính ---------- */
export const chain = (l: Level) => (): Question => {
  const max = MAX[l];
  const steps = l === 1 ? 2 : 3;
  const unit = l === 3 ? 10 : 1;
  let v = rnd(1, Math.floor(max / 2 / unit)) * unit;
  const ops: string[] = [];
  const start = v;
  for (let i = 0; i < steps; i++) {
    const up = v + unit <= max && (v - unit < 0 || Math.random() < 0.5);
    const room = Math.floor((up ? max - v : v) / unit);
    const k = rnd(1, Math.max(1, Math.min(l === 1 ? 4 : 6, room))) * unit;
    v += up ? k : -k;
    ops.push(`${up ? '+' : MINUS}${k}`);
  }
  const text = [String(start), ...ops, '?'].join(' → ');
  return fill('Đi theo mũi tên. Cuối cùng được số mấy?', 'Tính lần lượt từng bước', {kind: 'expr', text}, v, [`Bắt đầu từ ${start}.`, `Bước đầu: ${start} ${ops[0].replace(/^(\+|−)/, '$1 ')}.`], spk(text));
};

/* ---------- Bài đố ---------- */
type Riddle = () => {ask: string; ans: number; hints: string[]; max: number};
const RIDDLES: Record<Level, Riddle[]> = {
  1: [
    () => ({ask: 'Gà có 2 chân. 2 con gà có tất cả mấy chân?', ans: 4, hints: ['Con gà thứ nhất 2 chân, con thứ hai 2 chân.', '2 + 2 = ?'], max: 10}),
    () => ({ask: 'Mỗi bàn tay có 5 ngón. Hai bàn tay có mấy ngón?', ans: 10, hints: ['5 + 5 = ?'], max: 10}),
    () => {
      const a = rnd(1, 5);
      const d = rnd(1, 4);
      return {ask: `An có ${a} cái kẹo. Bình có nhiều hơn An ${d} cái. Bình có mấy cái kẹo?`, ans: a + d, hints: ['"Nhiều hơn" thì làm phép cộng.', `${a} + ${d} = ?`], max: 10};
    },
    () => {
      const n = rnd(4, 7);
      const k = rnd(1, n - 1);
      return {ask: `Hàng có ${n} bạn. Lan đứng thứ ${k} tính từ bên trái. Bên phải Lan có mấy bạn?`, ans: n - k, hints: [`Bên trái Lan và Lan có ${k} bạn.`, `${n} − ${k} = ?`], max: 10};
    },
  ],
  2: [
    () => {
      const a = rnd(5, 8);
      const d = rnd(2, 9);
      return {ask: `Năm nay An ${a} tuổi. Chị An hơn An ${d} tuổi. Chị An năm nay mấy tuổi?`, ans: a + d, hints: ['Chị hơn em mấy tuổi thì cộng thêm mấy tuổi.', `${a} + ${d} = ?`], max: 20};
    },
    () => {
      const a = rnd(5, 8);
      const k = rnd(2, 9);
      return {ask: `Năm nay An ${a} tuổi. ${k} năm nữa An bao nhiêu tuổi?`, ans: a + k, hints: ['Mỗi năm thêm 1 tuổi.', `${a} + ${k} = ?`], max: 20};
    },
    () => {
      const n = rnd(3, 5);
      return {ask: `Có ${n} con gà, mỗi con có 2 chân. Có tất cả mấy chân?`, ans: 2 * n, hints: ['Đếm thêm 2 cho mỗi con gà: 2, 4, 6…'], max: 20};
    },
    () => {
      const n = rnd(6, 12);
      const k = rnd(2, n - 1);
      return {ask: `Một hàng có ${n} bạn. Tính từ trái sang, Mai đứng thứ ${k}. Tính từ phải sang, Mai đứng thứ mấy?`, ans: n - k + 1, hints: [`Bên phải Mai có ${n} − ${k} bạn.`, 'Thêm chính Mai nữa là 1.'], max: 20};
    },
  ],
  3: [
    () => {
      const n = rnd(3, 6);
      return {ask: `Nhà có ${n} người, mỗi người cần 1 đôi đũa. Cần tất cả mấy chiếc đũa?`, ans: 2 * n, hints: ['Một đôi đũa có 2 chiếc.', 'Đếm thêm 2 cho mỗi người.'], max: 20};
    },
    () => {
      const k = rnd(3, 8);
      return {ask: `Bố cưa một khúc gỗ thành ${k} đoạn. Bố đã cưa mấy lần?`, ans: k - 1, hints: ['Cưa 1 lần được 2 đoạn.', 'Cưa 2 lần được 3 đoạn. Vậy số lần cưa ít hơn số đoạn mấy?'], max: 10};
    },
    () => {
      const d = rnd(2, 6) * 2;
      return {ask: `An có nhiều hơn Bình ${d} viên bi. An cho Bình 1 viên. Bây giờ An còn nhiều hơn Bình mấy viên?`, ans: d - 2, hints: ['An bớt 1 viên thì chỉ còn hơn ' + (d - 1) + ' viên.', 'Bình thêm 1 viên nên khoảng cách bớt thêm 1 nữa.'], max: 20};
    },
    () => {
      const a = rnd(2, 4) * 10;
      const b = rnd(1, a / 10 - 1) * 10;
      return {ask: `Hộp thứ nhất có ${a} cái bút. Hộp thứ hai có ít hơn hộp thứ nhất ${b} cái. Cả hai hộp có bao nhiêu cái bút?`, ans: a + a - b, hints: [`Hộp thứ hai: ${a} − ${b}.`, 'Rồi cộng số bút của hai hộp.'], max: 100};
    },
  ],
};
export const riddle = (l: Level) => (): Question => {
  const r = pick(RIDDLES[l])();
  return num(r.ask, 'Nghe kĩ đề, gợi ý có ở nút 💡', {kind: 'none'}, r.ans, r.hints, r.max);
};

/* ---------- Khác loại ---------- */
const SETS = [
  ['🍎', '🍌', '🍇', '🍓', '🍊'],
  ['🚗', '🚌', '🚲', '✈️', '🚂'],
  ['🐶', '🐱', '🐰', '🐸', '🐻'],
  ['✏️', '📏', '📚', '🎒', '✂️'],
];
export const oddOne = (): Question => {
  const [a, b] = shuffle(SETS).slice(0, 2);
  const same = shuffle(a).slice(0, 3);
  const odd = pick(b);
  const items = shuffle([...same, odd]);
  return {ask: 'Hình nào khác loại với các hình còn lại?', hint: 'Ba hình cùng một nhóm, một hình khác nhóm', visual: {kind: 'none'}, options: items.map((p) => ({pic: p})), answer: items.indexOf(odd), hints: ['Ba hình nào giống nhau một điểm?'], lang: 'vi'};
};

export const TUDUY: Record<Level, (() => Question)[]> = {
  1: [pattern(1), countFigure(1), balance(1), missingNum(1), pyramid(1), logic(1), sudoku(1), chain(1), riddle(1), oddOne],
  2: [pattern(2), countFigure(2), balance(2), missingNum(2), pyramid(2), logic(2), sudoku(2), chain(2), riddle(2)],
  3: [pattern(3), countFigure(3), balance(3), missingNum(3), pyramid(3), logic(3), sudoku(3), chain(3), riddle(3)],
};
