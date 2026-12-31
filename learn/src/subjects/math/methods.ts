/**
 * Học cách tính cùng bố mẹ: mỗi mẹo là một bài gồm xem mẫu, cùng làm, tự làm, rồi chơi.
 * Đi theo thứ tự vật thật → hình → phép tính. Các bước do mã dựng từ hai số nên lần nào cũng có ví dụ mới;
 * howTo() dùng lại chính các bước này để giải thích một phép tính bé vừa làm sai.
 */
import type {Method, Step} from '../../engine/types';
import {numChoices, pick, rnd, shuffle} from '../../engine/util';
import {clockUri, shapeUri, solidUri} from './draw';
import * as G from './gen';
import * as X from './gen2';

const M = G.MINUS;
const RANGE = {
  so: 'Học số và so sánh',
  r10: 'Cộng, trừ trong phạm vi 10',
  r20: 'Cộng, trừ trong phạm vi 20',
  r100: 'Số có hai chữ số, cộng trừ trong phạm vi 100',
  khac: 'Hình, đo độ dài, giờ và lịch',
};
export const METHOD_GROUPS = Object.values(RANGE);

type Cell = 'a' | 'b' | 'x' | '';
const cells = (...p: [Cell, number][]) => p.flatMap(([c, n]) => Array<Cell>(n).fill(c));
const ten = (n: number) => Math.floor(n / 10);
const one = (n: number) => n % 10;
const ask = (q: string, ans: number, max = 20): Step['ask'] => {
  const {items, answer} = numChoices(ans, 3, 0, max);
  return {q, options: items.map(String), answer};
};
const askText = (q: string, right: string, wrong: string[]): Step['ask'] => {
  const options = shuffle([right, ...wrong]);
  return {q, options, answer: options.indexOf(right)};
};
/** Các bước nhảy 1 đơn vị trên tia số. */
const hops = (from: number, to: number): [number, number, string][] => {
  const d = to > from ? 1 : -1;
  return Array.from({length: Math.abs(to - from)}, (_, i) => [from + i * d, from + (i + 1) * d, d > 0 ? '+1' : `${M}1`]);
};
const list = (from: number, to: number) => hops(from, to).map(([, b]) => b).join(', ');

/* ---------- Phạm vi 10 ---------- */
export function demThem(a: number, b: number): Step[] {
  const [big, small] = a >= b ? [a, b] : [b, a];
  const to = Math.max(10, big + small);
  return [
    {say: `Tính ${a} + ${b}. Mình tìm số lớn hơn trước nhé.`, eq: `${a} + ${b} = ?`, fig: {kind: 'line', from: 0, to, jumps: []}, ask: a === b ? undefined : ask('Số nào lớn hơn?', big, 10), parent: 'Hỏi con: "Bắt đầu từ số nào thì đếm ít hơn?"'},
    {say: a >= b ? `Con đứng sẵn ở số ${big}. Không cần đếm lại từ 1.` : `Đổi chỗ hai số cho dễ: ${big} + ${small}. Con đứng sẵn ở số ${big}.`, eq: `${big} + ${small} = ?`, fig: {kind: 'line', from: 0, to, jumps: [], mark: big}, parent: `Cho con đặt ngón tay vào số ${big}, nói to "${big}".`},
    {say: `Nhảy thêm ${small} bước: ${list(big, big + small)}.`, fig: {kind: 'line', from: 0, to, jumps: hops(big, big + small)}, ask: ask('Con dừng ở số nào?', big + small), parent: `Con giơ từng ngón tay khi đếm "${list(big, big + small)}". Nhớ: số ${big} không giơ ngón nào.`},
    {say: `${a} + ${b} = ${a + b}.`, eq: `${a} + ${b} = ${a + b}`, fig: {kind: 'line', from: 0, to, jumps: hops(big, big + small), mark: big + small}, parent: 'Con đọc lại cả phép tính thật to.'},
  ];
}
export function demLui(a: number, b: number): Step[] {
  return [
    {say: `Tính ${a} ${M} ${b}. Trừ là bớt đi, nên con đi lùi.`, eq: `${a} ${M} ${b} = ?`, fig: {kind: 'line', from: 0, to: Math.max(10, a), jumps: [], mark: a}, parent: `Đặt ${a} hạt đậu lên bàn, cho con cất đi ${b} hạt trước, rồi mới nhìn tia số.`},
    {say: `Từ số ${a}, lùi ${b} bước: ${list(a, a - b)}.`, fig: {kind: 'line', from: 0, to: Math.max(10, a), jumps: hops(a, a - b)}, ask: ask('Con dừng ở số nào?', a - b), parent: `Con lùi từng bước, bố mẹ đếm số bước. Số ${a} là chỗ đứng, chưa tính là bước nào.`},
    {say: `${a} ${M} ${b} = ${a - b}.`, eq: `${a} ${M} ${b} = ${a - b}`, fig: {kind: 'line', from: 0, to: Math.max(10, a), jumps: hops(a, a - b), mark: a - b}, parent: `Thử lại bằng phép cộng: ${a - b} + ${b} = ${a}.`},
  ];
}
/** Trừ khi hai số gần nhau: đi từ số bé lên số lớn. */
export function demLen(a: number, b: number): Step[] {
  const from = Math.max(0, b - 1);
  const over = b < 10 && a > 10;
  const jumps: [number, number, string][] = over ? [[b, 10, `+${10 - b}`], [10, a, `+${a - 10}`]] : hops(b, a);
  return [
    {say: `Tính ${a} ${M} ${b}. Hai số này gần nhau, nên mình đi từ ${b} lên ${a}.`, eq: `${a} ${M} ${b} = ?`, fig: {kind: 'line', from, to: a + 1, jumps: [], mark: b}, parent: 'Hỏi con: "Từ số bé lên số lớn còn cách mấy bước?"'},
    ...(over
      ? ([
          {say: `Từ ${b} lên 10 là ${10 - b} bước.`, fig: {kind: 'line', from, to: a + 1, jumps: jumps.slice(0, 1), mark: 10}, ask: ask(`Từ ${b} lên 10 là mấy bước?`, 10 - b, 10)},
          {say: `Từ 10 lên ${a} là ${a - 10} bước nữa. Tất cả ${a - b} bước.`, eq: `${10 - b} + ${a - 10} = ${a - b}`, fig: {kind: 'line', from, to: a + 1, jumps}, ask: ask('Tất cả mấy bước?', a - b, 10)},
        ] as Step[])
      : ([{say: `Đi từng bước: ${list(b, a)}. Tất cả ${a - b} bước.`, fig: {kind: 'line', from, to: a + 1, jumps}, ask: ask('Tất cả mấy bước?', a - b, 10)}] as Step[])),
    {say: `${a} ${M} ${b} = ${a - b}.`, eq: `${a} ${M} ${b} = ${a - b}`, fig: {kind: 'bond', whole: a, parts: [b, a - b]}, parent: `Thử lại: ${b} + ${a - b} = ${a}.`},
  ];
}
const ban10 = (): Step[] => {
  const a = rnd(5, 9);
  const b = 10 - a;
  return [
    {say: `Khung này có 10 ô. Trong khung có ${a} hạt.`, fig: {kind: 'frame', cells: cells(['a', a], ['', b])}, parent: 'Kẻ khung 2 hàng, mỗi hàng 5 ô ra giấy. Cho con xếp hạt đậu vào, đầy hàng trên rồi mới tới hàng dưới.'},
    {say: `Còn ${b} ô trống. Xếp thêm ${b} hạt thì đầy khung.`, fig: {kind: 'frame', cells: cells(['a', a], ['b', b])}, ask: ask('Cần thêm mấy hạt để đủ 10?', b, 10)},
    {say: `${a} và ${b} là đôi bạn của 10.`, eq: `${a} + ${b} = 10`, fig: {kind: 'bond', whole: 10, parts: [a, b]}, parent: `Đổi chỗ vẫn đúng: ${b} + ${a} = 10.`},
    {say: 'Có năm đôi bạn: 1 và 9, 2 và 8, 3 và 7, 4 và 6, 5 và 5.', fig: {kind: 'frame', cells: cells(['a', 5], ['b', 5])}, parent: 'Mỗi ngày thuộc một đôi. Bố mẹ nói một số, con nói bạn của số đó.'},
  ];
};
const giaDinh = (): Step[] => {
  const a = rnd(1, 4);
  const b = rnd(a + 1, 9 - a);
  const c = a + b;
  return [
    {say: `Ba số ${a}, ${b}, ${c} là một gia đình. ${c} tách thành ${a} và ${b}.`, fig: {kind: 'bond', whole: c, parts: [a, b]}, parent: `Lấy ${c} hạt đậu, cho con chia vào hai tay: tay này ${a}, tay kia ${b}.`},
    {say: `Gộp hai phần lại thì được ${c}.`, eq: `${a} + ${b} = ${c}      ${b} + ${a} = ${c}`, fig: {kind: 'bond', whole: null, parts: [a, b]}, ask: ask(`${a} + ${b} bằng mấy?`, c, 10)},
    {say: `Lấy đi một phần thì còn phần kia: ${c} ${M} ${a} = ${b}.`, eq: `${c} ${M} ${a} = ${b}      ${c} ${M} ${b} = ${a}`, fig: {kind: 'bond', whole: c, parts: [a, null]}, ask: ask(`${c} ${M} ${a} bằng mấy?`, b, 10), parent: 'Lấy tay che một phần của hình, hỏi con phần bị che là số mấy.'},
    {say: `Biết một phép cộng là con biết luôn bốn phép tính.`, eq: `${a} + ${b} = ${c}      ${c} ${M} ${b} = ${a}`, fig: {kind: 'bond', whole: c, parts: [a, b]}},
  ];
};

/* ---------- Phạm vi 20 ---------- */
/** Mười mấy cộng, trừ một số mà không qua 10: chục giữ nguyên. */
export function muoiMay(a: number, b: number, op: '+' | typeof M): Step[] {
  const u = one(a);
  const r = op === '+' ? u + b : u - b;
  const after: Step['fig'] = {kind: 'frame', cells: op === '+' ? cells(['a', 10 + u], ['b', b], ['', 10 - u - b]) : cells(['a', 10 + r], ['x', b], ['', 10 - u])};
  return [
    {say: `Tính ${a} ${op} ${b}. ${a} là 10 và ${u}.`, eq: `${a} = 10 + ${u}`, fig: {kind: 'frame', cells: cells(['a', 10 + u], ['', 10 - u])}, ask: ask(`${a} gồm 10 và mấy?`, u, 10), parent: 'Khung đầy là 10, không cần đếm lại. Con chỉ đếm hạt ở khung thứ hai.'},
    {say: `Khung 10 giữ nguyên. Chỉ tính phần lẻ: ${u} ${op} ${b} = ${r}.`, eq: `${u} ${op} ${b} = ${r}`, fig: after, ask: ask(`${u} ${op} ${b} bằng mấy?`, r, 10)},
    {say: `10 và ${r} là ${10 + r}. Vậy ${a} ${op} ${b} = ${10 + r}.`, eq: `${a} ${op} ${b} = ${10 + r}`, fig: op === '+' ? after : {kind: 'frame', cells: cells(['a', 10 + r], ['', 10 - r])}},
  ];
}
/** Cộng qua 10: tách số bé để số lớn đủ 10. */
export function tron10(x: number, y: number): Step[] {
  const [a, b] = x >= y ? [x, y] : [y, x];
  const need = 10 - a;
  const rest = b - need;
  return [
    {say: `Tính ${x} + ${y}. Khung thứ nhất có ${a} hạt, khung thứ hai có ${b} hạt.`, eq: x === a ? `${a} + ${b} = ?` : `${x} + ${y} = ${a} + ${b}`, fig: {kind: 'frame', cells: cells(['a', a], ['', need], ['b', b], ['', 10 - b])}, parent: 'Kẻ hai khung 10 ô, cho con tự xếp hạt đậu hai màu.'},
    {say: `${a} cần thêm ${need} để đủ 10.`, eq: `${a} + ${need} = 10`, fig: {kind: 'frame', cells: cells(['a', a], ['', need], ['b', b], ['', 10 - b])}, ask: ask(`${a} cần thêm mấy để đủ 10?`, need, 10), parent: 'Đây là "bạn của 10". Con quên thì đếm ô trống ở khung thứ nhất.'},
    {say: `Lấy ${need} từ ${b} chuyển sang. ${b} tách thành ${need} và ${rest}.`, eq: `${b} = ${need} + ${rest}`, fig: {kind: 'bond', whole: b, parts: [need, rest]}, ask: ask(`${b} bớt ${need} còn mấy?`, rest, 10), parent: `Cho con tự tay chuyển ${need} hạt sang khung thứ nhất.`},
    {say: `Khung thứ nhất đầy 10, còn ${rest} hạt lẻ. 10 và ${rest} là ${10 + rest}.`, eq: `10 + ${rest} = ${10 + rest}`, fig: {kind: 'frame', cells: cells(['a', a], ['b', need], ['b', rest], ['', 10 - rest])}, ask: ask(`10 + ${rest} bằng mấy?`, 10 + rest)},
    {say: `Vậy ${x} + ${y} = ${x + y}.`, eq: `${x} + ${y} = ${x + y}`, fig: {kind: 'frame', cells: cells(['a', a], ['b', b], ['', 20 - a - b])}, parent: 'Con kể lại cách làm: "Tách, tròn 10, cộng nốt".'},
  ];
}
const gapDoi = (): Step[] => {
  const n = rnd(5, 8);
  return [
    {say: `Hai số giống nhau là một cặp sinh đôi. ${n} + ${n} = ${2 * n}.`, eq: `${n} + ${n} = ${2 * n}`, fig: {kind: 'frame', cells: cells(['a', n], ['', 10 - n], ['b', n], ['', 10 - n])}, ask: ask(`${n} + ${n} bằng mấy?`, 2 * n), parent: 'Học thuộc các cặp sinh đôi: 5 và 5 là 10, 6 và 6 là 12, 7 và 7 là 14, 8 và 8 là 16, 9 và 9 là 18.'},
    {say: `Bây giờ tính ${n} + ${n + 1}. Hai số này đứng cạnh nhau.`, eq: `${n} + ${n + 1} = ?`, fig: {kind: 'frame', cells: cells(['a', n], ['', 10 - n], ['b', n + 1], ['', 9 - n])}, parent: `Chỉ cho con thấy khung thứ hai chỉ hơn khung thứ nhất 1 hạt.`},
    {say: `Lấy ${n} + ${n}, rồi thêm 1. ${2 * n} thêm 1 là ${2 * n + 1}.`, eq: `${n} + ${n} + 1 = ${2 * n + 1}`, fig: {kind: 'line', from: 2 * n - 2, to: 2 * n + 3, jumps: [[2 * n, 2 * n + 1, '+1']]}, ask: ask(`${2 * n} thêm 1 là mấy?`, 2 * n + 1)},
    {say: `Vậy ${n} + ${n + 1} = ${2 * n + 1}.`, eq: `${n} + ${n + 1} = ${2 * n + 1}`, fig: {kind: 'bond', whole: 2 * n + 1, parts: [n, n + 1]}},
  ];
};
/** Trừ qua 10: lấy từ khung 10, rồi gộp phần lẻ. */
export function truTu10(a: number, b: number): Step[] {
  const u = a - 10;
  const left = 10 - b;
  return [
    {say: `Tính ${a} ${M} ${b}. ${a} là 10 và ${u}.`, eq: `${a} = 10 + ${u}`, fig: {kind: 'frame', cells: cells(['a', 10], ['b', u], ['', 10 - u])}, ask: ask(`${a} gồm 10 và mấy?`, u, 10), parent: `Phần lẻ chỉ có ${u}, không đủ để bớt ${b}. Vì thế mình lấy từ khung 10.`},
    {say: `Bớt ${b} ở khung 10. 10 ${M} ${b} = ${left}.`, eq: `10 ${M} ${b} = ${left}`, fig: {kind: 'frame', cells: cells(['a', left], ['x', b], ['b', u], ['', 10 - u])}, ask: ask(`10 ${M} ${b} bằng mấy?`, left, 10), parent: `Đây lại là "bạn của 10": ${b} và ${left}.`},
    {say: `Gộp ${left} còn lại với ${u} lẻ: ${left} + ${u} = ${a - b}.`, eq: `${left} + ${u} = ${a - b}`, fig: {kind: 'frame', cells: cells(['a', left], ['b', u], ['', 10 - left - u])}, ask: ask(`${left} + ${u} bằng mấy?`, a - b)},
    {say: `Vậy ${a} ${M} ${b} = ${a - b}.`, eq: `${a} ${M} ${b} = ${a - b}`, fig: {kind: 'bond', whole: a, parts: [b, a - b]}, parent: `Thử lại: ${a - b} + ${b} = ${a}.`},
  ];
}

/* ---------- Phạm vi 100 ---------- */
const chucDonVi = (): Step[] => {
  const n = rnd(2, 7) * 10 + rnd(1, 9);
  const [t, o] = [ten(n), one(n)];
  return [
    {say: 'Đếm từng que thì lâu. Cứ 10 que mình bó lại thành 1 bó, gọi là 1 chục.', fig: {kind: 'rods', rows: [{tens: 1, ones: 0}]}, parent: 'Dùng que tính, tăm hoặc ống hút và dây chun. Cho con tự đếm đủ 10 rồi bó.'},
    {say: `Ở đây có ${t} bó. ${t} bó là ${t} chục, là ${t * 10}.`, fig: {kind: 'rods', rows: [{tens: t, ones: o}], hl: 'tens'}, ask: ask('Có mấy bó?', t, 9)},
    {say: `Còn ${o} que lẻ, là ${o} đơn vị.`, fig: {kind: 'rods', rows: [{tens: t, ones: o}], hl: 'ones'}, ask: ask('Có mấy que lẻ?', o, 9)},
    {say: `${t} chục và ${o} đơn vị là ${G.readVi(n)}.`, eq: `${n} = ${t * 10} + ${o}`, fig: {kind: 'rods', rows: [{tens: t, ones: o}]}, ask: ask('Viết là số nào?', n, 99), parent: 'Con viết số chục trước, số đơn vị sau. Đọc to hai lần.'},
  ];
};
const soSanh100 = (): Step[] => {
  const same = Math.random() < 0.4;
  const t = rnd(3, 6);
  const a = t * 10 + rnd(1, 4);
  const b = same ? t * 10 + rnd(5, 9) : (t - rnd(1, 2)) * 10 + rnd(5, 9);
  const s = a > b ? '>' : '<';
  return [
    {say: `So sánh ${a} và ${b}. Nhìn số chục trước.`, eq: `${a} ? ${b}`, fig: {kind: 'rods', rows: [{tens: ten(a), ones: one(a)}, {tens: ten(b), ones: one(b)}], hl: 'tens'}, parent: 'Lấy tay che chữ số bên phải của cả hai số.'},
    same
      ? {say: `Số chục bằng nhau, đều là ${t}. Mình so tiếp số đơn vị: ${one(a)} bé hơn ${one(b)}.`, fig: {kind: 'rods', rows: [{tens: t, ones: one(a)}, {tens: t, ones: one(b)}], hl: 'ones'}, ask: ask('Số đơn vị nào lớn hơn?', one(b), 9)}
      : {say: `${ten(a)} chục nhiều hơn ${ten(b)} chục. Không cần nhìn đơn vị nữa.`, fig: {kind: 'rods', rows: [{tens: ten(a), ones: one(a)}, {tens: ten(b), ones: one(b)}], hl: 'tens'}, ask: ask('Bên nào nhiều chục hơn: số chục nào lớn hơn?', ten(a), 9), parent: `Con hay nhầm ${b} lớn hơn vì có số ${one(b)}. Nhắc con: một bó đã bằng 10 que lẻ rồi.`},
    {say: `Vậy ${a} ${s === '>' ? 'lớn hơn' : 'bé hơn'} ${b}.`, eq: `${a} ${s} ${b}`, fig: {kind: 'none'}, ask: askText('Điền dấu nào?', s, [s === '>' ? '<' : '>']), parent: 'Dấu luôn há miệng về phía số lớn.'},
  ];
};
/** Cộng, trừ số tròn chục: đi xuống hoặc đi lên trên bảng 100. */
export function tronChuc(a: number, b: number, op: '+' | typeof M): Step[] {
  const d = op === '+' ? 1 : -1;
  const path = Array.from({length: ten(b) + 1}, (_, i) => a + i * 10 * d);
  const r = path[path.length - 1];
  return [
    {say: `Tính ${a} ${op} ${b}. ${b} là ${ten(b)} chục.`, eq: `${a} ${op} ${b} = ?`, fig: {kind: 'hundred', path: [a]}, ask: ask(`${b} là mấy chục?`, ten(b), 9), parent: 'Mở bảng 100 trong sách, cho con đặt ngón tay vào số đầu tiên.'},
    {say: `Mỗi chục là đi ${op === '+' ? 'xuống' : 'lên'} một hàng: ${path.slice(1).join(', ')}.`, fig: {kind: 'hundred', path}, ask: ask('Con dừng ở số nào?', r, 99), parent: 'Chỉ cho con thấy số đơn vị không đổi, chỉ số chục thay đổi.'},
    {say: `Số đơn vị vẫn là ${one(a)}. Vậy ${a} ${op} ${b} = ${r}.`, eq: `${a} ${op} ${b} = ${r}`, fig: {kind: 'rods', rows: [{tens: ten(r), ones: one(r)}]}},
  ];
}
export function cong100(a: number, b: number): Step[] {
  const r = a + b;
  const rows = [a, b].map((n) => ({tens: ten(n), ones: one(n)}));
  return [
    {say: `Tính ${a} + ${b}. Xếp bó chục vào một cột, que lẻ vào một cột.`, eq: `${a} + ${b} = ?`, fig: {kind: 'rods', rows}, parent: 'Con xếp que tính thật hoặc vẽ gạch ra giấy: gạch dài là chục, chấm tròn là đơn vị.'},
    {say: `Gộp que lẻ trước: ${one(a)} + ${one(b)} = ${one(r)}.`, eq: `${one(a)} + ${one(b)} = ${one(r)}`, fig: {kind: 'rods', rows, hl: 'ones'}, ask: ask('Có mấy que lẻ?', one(r), 9)},
    {say: `Gộp các bó chục: ${ten(a)} chục và ${ten(b)} chục là ${ten(r)} chục.`, eq: `${ten(a) * 10} + ${ten(b) * 10} = ${ten(r) * 10}`, fig: {kind: 'rods', rows, hl: 'tens'}, ask: ask('Có mấy chục?', ten(r), 9)},
    {say: `${ten(r)} chục và ${one(r)} đơn vị là ${r}. Vậy ${a} + ${b} = ${r}.`, eq: `${a} + ${b} = ${r}`, fig: {kind: 'rods', rows: [{tens: ten(r), ones: one(r)}]}, parent: 'Con quen rồi thì bỏ que tính, nhẩm: đơn vị với đơn vị, chục với chục.'},
  ];
}
export function tru100(a: number, b: number): Step[] {
  const r = a - b;
  const at = {tens: ten(a), ones: one(a)};
  return [
    {say: `Tính ${a} ${M} ${b}. ${a} có ${ten(a)} chục và ${one(a)} đơn vị.`, eq: `${a} ${M} ${b} = ?`, fig: {kind: 'rods', rows: [at]}, parent: `Con lấy ra ${ten(a)} bó và ${one(a)} que lẻ.`},
    {say: `Bớt que lẻ trước: ${one(a)} ${M} ${one(b)} = ${one(r)}.`, eq: `${one(a)} ${M} ${one(b)} = ${one(r)}`, fig: {kind: 'rods', rows: [{...at, gone: [0, one(b)]}], hl: 'ones'}, ask: ask('Còn mấy que lẻ?', one(r), 9)},
    {say: ten(b) ? `Bớt ${ten(b)} bó chục: ${ten(a)} chục bớt ${ten(b)} chục còn ${ten(r)} chục.` : `Không bớt bó nào, vẫn còn ${ten(a)} chục.`, fig: {kind: 'rods', rows: [{...at, gone: [ten(b), one(b)]}], hl: 'tens'}, ask: ask('Còn mấy chục?', ten(r), 9)},
    {say: `Vậy ${a} ${M} ${b} = ${r}.`, eq: `${a} ${M} ${b} = ${r}`, fig: {kind: 'rods', rows: [{tens: ten(r), ones: one(r)}]}, parent: `Thử lại: ${r} + ${b} = ${a}.`},
  ];
}
/** Hai số có que lẻ để tính: 40 − 10 thì cột đơn vị không có gì để dạy. */
function withOnes(pair: typeof G.add100Pair, digits: 1 | 2): [number, number] {
  const [a, b] = pair(digits);
  return one(a) && one(b) ? [a, b] : withOnes(pair, digits);
}
const datTinh = (): Step[] => {
  const plus = Math.random() < 0.5;
  // Hay gặp lỗi nhất khi số thứ hai chỉ có một chữ số, nên cho gặp nhiều.
  const digits = Math.random() < 0.5 ? 1 : 2;
  const [a, b] = withOnes(plus ? G.add100Pair : G.sub100Pair, digits);
  const op = plus ? '+' : M;
  const r = plus ? a + b : a - b;
  const base = {kind: 'column' as const, a, b, op: op as '+' | '−'};
  const o = `${one(a)} ${op} ${one(b)} = ${one(r)}`;
  const t = ten(b) ? `${ten(a)} ${op} ${ten(b)} = ${ten(r)}` : `Hạ ${ten(a)}`;
  const word = plus ? 'cộng' : 'trừ';
  return [
    {say: `Đặt tính ${a} ${op} ${b}. Đơn vị thẳng cột đơn vị, chục thẳng cột chục.`, eq: `${a} ${op} ${b} = ?`, fig: {...base, res: ''}, ask: askText(`Số ${one(b)} viết thẳng cột nào?`, 'Cột đơn vị', ['Cột chục']), parent: b < 10 ? `Con hay viết số ${b} vào cột chục. Cho con chỉ tay: "${b} là ${b} đơn vị, đứng dưới số ${one(a)}".` : 'Dùng vở ô ly, mỗi chữ số một ô.'},
    {say: `Tính từ phải sang trái. Cột đơn vị: ${o}, viết ${one(r)}.`, fig: {...base, res: String(one(r)), hl: 'ones'}, ask: ask(`${one(a)} ${op} ${one(b)} bằng mấy?`, one(r), 9)},
    {say: ten(b) ? `Cột chục: ${t}, viết ${ten(r)}.` : `Cột chục: số dưới không có gì, hạ ${ten(a)} xuống.`, fig: {...base, res: ten(r) ? `${one(r)}${ten(r)}` : String(one(r)), hl: 'tens'}, ask: ten(r) ? ask('Cột chục viết số mấy?', ten(r), 9) : undefined},
    {say: `Kết quả là ${r}. Con nhớ: thẳng cột, ${word} từ phải sang trái.`, eq: `${a} ${op} ${b} = ${r}`, fig: {...base, res: ten(r) ? `${one(r)}${ten(r)}` : String(one(r))}},
  ];
};

/* ---------- Bài toán có lời ---------- */
const baiToan = (big: boolean) => (): Step[] => {
  const o = pick(G.OBJ);
  const plus = Math.random() < 0.5;
  const [a, b] = big ? (plus ? G.add100Pair(2) : G.sub100Pair(1)) : plus ? [rnd(3, 6), rnd(1, 4)] : ([[7, 3], [8, 2], [9, 4], [6, 2], [10, 3], [5, 1]] as const)[rnd(0, 5)];
  const r = plus ? a + b : a - b;
  const op = plus ? '+' : M;
  const max = big ? 99 : 10;
  const de = plus ? `Có ${a} ${o.vi}, thêm ${b} ${o.vi} nữa.` : `Có ${a} ${o.vi}, ${o.away} ${b} ${o.vi}.`;
  const hoi = plus ? `Có tất cả bao nhiêu ${o.vi}?` : `Còn lại bao nhiêu ${o.vi}?`;
  const parts: [string, number | null][] = plus ? [['lúc đầu', a], ['thêm', b]] : [[o.away, b], ['còn lại', null]];
  return [
    {say: `Bước 1, đọc đề hai lần. ${de} ${hoi}`, fig: {kind: 'pics', items: [o.pic]}, parent: 'Hỏi con: "Đề cho biết gì? Đề hỏi gì?" Con kể lại câu chuyện bằng lời của mình.'},
    {say: `Bước 2, vẽ ra. ${plus ? 'Hai phần gộp lại là tất cả.' : 'Biết tất cả và một phần, tìm phần còn lại.'}`, fig: {kind: 'model', parts, total: plus ? ['tất cả', null] : ['lúc đầu', a]}, ask: askText('Đây là chuyện gì?', plus ? 'Gộp lại' : 'Bớt đi', [plus ? 'Bớt đi' : 'Gộp lại']), parent: 'Con vẽ một thanh dài rồi chia làm hai phần. Vẽ xấu cũng được, miễn đúng phần nào đã biết.'},
    {say: `Bước 3, viết phép tính: ${a} ${op} ${b} = ${r}.`, eq: `${a} ${op} ${b} = ${r}`, fig: {kind: 'model', parts: plus ? parts : [parts[0], ['còn lại', r]], total: plus ? ['tất cả', r] : ['lúc đầu', a]}, ask: ask(`${a} ${op} ${b} bằng mấy?`, r, max)},
    {say: `Bước 4, trả lời: ${plus ? 'Có tất cả' : 'Còn lại'} ${r} ${o.vi}.`, fig: {kind: 'pics', items: [o.pic]}, parent: 'Con nói cả câu trả lời, không chỉ nói con số. Rồi hỏi lại: "Có hợp lý không?"'},
  ];
};

/* ---------- Số, hình, đo lường ---------- */
const demSo = (): Step[] => {
  const o = pick(G.OBJ);
  const n = rnd(6, 9);
  return [
    {say: `Mình đếm ${o.vi}. Chạm vào từng hình, mỗi lần chạm đọc một số.`, fig: {kind: 'count', pic: o.pic, n}, ask: ask('Có tất cả mấy?', n, 10), parent: 'Đếm đồ thật thì đẩy vật đã đếm sang một bên, để không đếm lại.'},
    {say: 'Đếm lại cho dễ nhìn: xếp vào khung. Đầy hàng trên là 5.', fig: {kind: 'frame', cells: cells(['a', 5], ['', 5])}, parent: 'Một bàn tay cũng là 5. Cho con đặt bàn tay cạnh hàng trên.'},
    {say: `5 và ${n - 5} nữa là ${n}. Không cần đếm lại từ 1.`, eq: `5 + ${n - 5} = ${n}`, fig: {kind: 'frame', cells: cells(['a', 5], ['b', n - 5], ['', 10 - n])}, ask: ask('Hàng dưới có mấy hạt?', n - 5, 5)},
    {say: `Số cuối cùng con đếm là số tất cả: ${n}.`, fig: {kind: 'text', text: `${n} · ${G.readVi(n)}`, big: true}, parent: `Hỏi: "Có tất cả mấy ${o.vi}?" Nếu con đếm lại từ đầu, nhắc con số cuối cùng chính là câu trả lời.`},
  ];
};
const soSanh10 = (): Step[] => {
  const [p, q] = shuffle(G.OBJ).slice(0, 2);
  const a = rnd(3, 8);
  const b = pick([a - 2, a + 1, a - 1, a + 2].filter((x) => x >= 1 && x <= 9));
  const s = a > b ? '>' : '<';
  return [
    {say: 'Xếp hai hàng thẳng nhau, rồi nối từng đôi. Hàng nào thừa là nhiều hơn.', fig: {kind: 'two', left: {pic: p.pic, n: a}, right: {pic: q.pic, n: b}}, ask: ask('Số nào lớn hơn?', Math.max(a, b), 10), parent: 'Dùng thìa và bát: mỗi bát một thìa, thừa bên nào thì bên đó nhiều hơn.'},
    {say: `${Math.max(a, b)} nhiều hơn ${Math.min(a, b)}. Cá sấu tham ăn, luôn há miệng về số lớn.`, eq: `${a} ${s} ${b}`, fig: {kind: 'row', items: [String(a), '🐊', String(b)]}, ask: askText(`Điền dấu nào vào giữa ${a} và ${b}?`, s, [s === '>' ? '<' : '>', '=']), parent: 'Cho con lấy hai bàn tay làm miệng cá sấu, há về phía số lớn.'},
    {say: `Đọc từ trái sang phải: ${a} ${s === '>' ? 'lớn hơn' : 'bé hơn'} ${b}.`, eq: `${a} ${s} ${b}`, fig: {kind: 'line', from: 0, to: 10, jumps: [], mark: Math.max(a, b)}, parent: 'Trên tia số, số bên phải luôn lớn hơn.'},
  ];
};
const tachSo = (): Step[] => {
  const n = rnd(5, 9);
  const a = rnd(1, n - 1);
  const o = pick(G.OBJ);
  return [
    {say: `Có ${n} ${o.vi}. Mình chia thành hai phần.`, fig: {kind: 'count', pic: o.pic, n}, parent: `Đưa con ${n} hạt đậu, để con tự chia vào hai tay theo ý con.`},
    {say: `Phần này ${a}, phần kia ${n - a}. ${n} gồm ${a} và ${n - a}.`, fig: {kind: 'bond', whole: n, parts: [a, null]}, ask: ask(`${n} gồm ${a} và mấy?`, n - a, 10)},
    {say: `Đổi chỗ vẫn đúng: ${n} gồm ${n - a} và ${a}.`, fig: {kind: 'bond', whole: n, parts: [n - a, a]}, parent: `Đố con tìm hết các cách chia ${n}: ${Array.from({length: Math.floor(n / 2)}, (_, i) => `${i + 1} và ${n - i - 1}`).join(', ')}.`},
  ];
};
const bang100 = (): Step[] => {
  const n = rnd(3, 7) * 10 + rnd(3, 7);
  return [
    {say: `Tìm số ${n}: hàng có số chục là ${ten(n)}, cột có số đơn vị là ${one(n)}.`, fig: {kind: 'hundred', path: [n]}, parent: 'Tay trái chỉ hàng, tay phải chỉ cột, hai tay gặp nhau ở số cần tìm.'},
    {say: `Sang phải một ô là thêm 1: ${n + 1}. Đó là số liền sau.`, fig: {kind: 'hundred', path: [n, n + 1]}, ask: ask(`Số liền sau của ${n} là số nào?`, n + 1, 99)},
    {say: `Sang trái một ô là bớt 1: ${n - 1}. Đó là số liền trước.`, fig: {kind: 'hundred', path: [n, n - 1]}, ask: ask(`Số liền trước của ${n} là số nào?`, n - 1, 99)},
    {say: `Xuống một hàng là thêm 10: ${n + 10}.`, eq: `${n} + 10 = ${n + 10}`, fig: {kind: 'hundred', path: [n, n + 10]}, ask: ask('Xuống một hàng là số nào?', n + 10, 99)},
  ];
};
const hinh = (): Step[] => [
  {say: 'Hình tam giác có 3 cạnh. Con đếm: một, hai, ba.', fig: {kind: 'img', src: shapeUri('triangle', '#27ae60'), alt: 'hình tam giác'}, ask: ask('Hình tam giác có mấy cạnh?', 3, 6), parent: 'Cho con lấy ngón tay đi dọc từng cạnh, đi hết cạnh nào đếm cạnh đó.'},
  {say: 'Hình vuông có 4 cạnh dài bằng nhau. Xoay nghiêng vẫn là hình vuông.', fig: {kind: 'img', src: shapeUri('square', '#2f80ed'), alt: 'hình vuông'}, ask: askText('4 cạnh của hình vuông thế nào?', 'Dài bằng nhau', ['Hai dài, hai ngắn']), parent: 'Cắt một hình vuông bằng giấy, xoay các kiểu rồi hỏi con đó là hình gì.'},
  {say: 'Hình chữ nhật cũng có 4 cạnh, nhưng hai cạnh dài, hai cạnh ngắn.', fig: {kind: 'img', src: shapeUri('rect', '#f2a516'), alt: 'hình chữ nhật'}, ask: askText('Cánh cửa có dạng hình gì?', 'Hình chữ nhật', ['Hình tròn', 'Hình tam giác'])},
  {say: 'Hình tròn không có cạnh, lăn được.', fig: {kind: 'img', src: shapeUri('circle', '#e8453c'), alt: 'hình tròn'}, ask: askText('Hình nào lăn được?', 'Hình tròn', ['Hình vuông', 'Hình tam giác']), parent: 'Đi tìm trong nhà: mỗi loại hình tìm hai đồ vật.'},
];
const khoi = (): Step[] => [
  {say: 'Khối lập phương giống viên xúc xắc. Mặt nào cũng là hình vuông bằng nhau.', fig: {kind: 'img', src: solidUri('cube'), alt: 'khối lập phương'}, ask: askText('Các mặt của khối lập phương là hình gì?', 'Hình vuông', ['Hình tròn', 'Hình tam giác']), parent: 'Cho con cầm xúc xắc hoặc khối rubik, sờ từng mặt.'},
  {say: 'Khối hộp chữ nhật giống hộp sữa. Có mặt dài, có mặt ngắn.', fig: {kind: 'img', src: solidUri('box'), alt: 'khối hộp chữ nhật'}, ask: askText('Hộp sữa giống khối nào?', 'Khối hộp chữ nhật', ['Khối lập phương']), parent: 'Đặt hộp sữa cạnh xúc xắc, hỏi con khác nhau ở đâu.'},
];
const viTri = (): Step[] => [
  {say: 'Tay con cầm bút thường là tay phải. Bên đó là bên phải, bên kia là bên trái.', fig: {kind: 'row', items: ['🐶', '🐱', '🐰']}, ask: askText('Con nào ở bên trái con mèo?', 'Con chó', ['Con thỏ']), parent: 'Ngồi cùng hướng với con. Con thuận tay trái thì buộc dây vào tay phải cho con nhớ.'},
  {say: 'Con mèo đứng giữa: một bên là chó, một bên là thỏ.', fig: {kind: 'row', items: ['🐶', '🐱', '🐰']}, ask: askText('Con nào đứng giữa?', 'Con mèo', ['Con chó', 'Con thỏ'])},
  {say: 'Xếp chồng thì có trên và dưới. Con khỉ ở trên con gấu.', fig: {kind: 'row', items: ['🐵', '🐻'], vertical: true}, ask: askText('Con nào ở dưới?', 'Con gấu', ['Con khỉ']), parent: 'Chơi giấu đồ: "Gấu bông ở dưới ghế", "Bút ở bên phải quyển vở".'},
];
const doDai = (): Step[] => {
  const n = rnd(5, 12);
  return [
    {say: 'Muốn so sánh, đặt các đầu bằng nhau. Bên nào thò ra xa hơn thì dài hơn.', fig: {kind: 'bars', items: [{label: 'A', cm: n, color: '#2f80ed'}, {label: 'B', cm: n - 2, color: '#27ae60'}]}, ask: askText('Băng nào dài hơn?', 'Băng A', ['Băng B']), parent: 'Lấy hai chiếc bút, cho con tự đặt đầu bằng nhau.'},
    {say: 'Đo bằng thước: đặt vạch 0 trùng với đầu băng giấy.', fig: {kind: 'bars', items: [{label: '', cm: n, color: '#e8453c'}], ruler: true}, parent: 'Con hay đặt từ mép thước. Chỉ cho con vạch số 0 nằm ở đâu.'},
    {say: `Đầu kia chỉ số ${n}. Băng giấy dài ${n} cm.`, eq: `${n} cm`, fig: {kind: 'bars', items: [{label: '', cm: n, color: '#e8453c'}], ruler: true}, ask: ask('Băng giấy dài mấy xăng-ti-mét?', n, 15), parent: 'Trước khi đo, đố con đoán xem dài khoảng mấy xăng-ti-mét.'},
  ];
};
const dongHo = (): Step[] => {
  const h = rnd(2, 11);
  const h2 = h === 11 ? 3 : h + 1;
  return [
    {say: 'Kim ngắn chỉ giờ, kim dài chỉ phút.', fig: {kind: 'img', src: clockUri(h), alt: 'đồng hồ'}, ask: askText('Kim nào chỉ giờ?', 'Kim ngắn', ['Kim dài']), parent: 'Làm đồng hồ bằng đĩa giấy, hai que làm kim, để con tự xoay.'},
    {say: `Kim dài chỉ số 12 là giờ đúng. Kim ngắn chỉ số ${h}. Vậy là ${h} giờ.`, fig: {kind: 'img', src: clockUri(h), alt: `đồng hồ chỉ ${h} giờ`}, ask: ask('Đồng hồ chỉ mấy giờ?', h, 12)},
    {say: `Kim ngắn đi tới số ${h2}, kim dài lại chỉ số 12: ${h2} giờ.`, fig: {kind: 'img', src: clockUri(h2), alt: `đồng hồ chỉ ${h2} giờ`}, ask: ask('Bây giờ là mấy giờ?', h2, 12), parent: 'Gắn với việc của con: 7 giờ đi học, 11 giờ ăn trưa, 9 giờ tối đi ngủ.'},
  ];
};
const tuan = (): Step[] => {
  const i = rnd(1, 5);
  const days = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  return [
    {say: 'Một tuần có 7 ngày: Thứ Hai, Thứ Ba, Thứ Tư, Thứ Năm, Thứ Sáu, Thứ Bảy, Chủ nhật.', fig: {kind: 'row', items: days}, ask: ask('Một tuần có mấy ngày?', 7, 10), parent: 'Mỗi ngày một ngón tay, đọc thành vè cho con thuộc.'},
    {say: `Hôm nay là ${G.WEEK[i]}. Ngày mai là ngày tiếp theo: ${G.WEEK[i + 1]}.`, fig: {kind: 'row', items: days}, ask: askText(`Sau ${G.WEEK[i]} là ngày nào?`, G.WEEK[i + 1], [G.WEEK[i - 1 || 6], G.WEEK[0]].filter((x) => x !== G.WEEK[i + 1])), parent: 'Sáng nào cũng cho con xem lịch và nói: hôm nay thứ mấy, ngày mai thứ mấy.'},
    {say: 'Hết Thứ Bảy là Chủ nhật, rồi quay lại Thứ Hai.', fig: {kind: 'row', items: ['T7', 'CN', 'T2']}, ask: askText('Sau Chủ nhật là ngày nào?', 'Thứ Hai', ['Thứ Bảy', 'Thứ Ba'])},
  ];
};

/* ---------- Danh sách ---------- */
const teen = (): [number, number, '+' | typeof M] => {
  const u = rnd(2, 8);
  return Math.random() < 0.5 ? [10 + u, rnd(1, 9 - u), '+'] : [10 + u, rnd(1, u - 1), M];
};
const near = (): [number, number] => pick([[11, 9], [12, 9], [11, 8], [12, 8], [13, 9], [9, 7], [10, 8], [8, 6]] as [number, number][]);
const back = (): [number, number] => {
  const a = rnd(4, 10);
  return [a, rnd(1, 3)];
};
const forth = (): [number, number] => {
  const small = rnd(1, 3);
  const big = rnd(small + 1, 10 - small);
  return Math.random() < 0.6 ? [small, big] : [big, small];
};
const roundTens = (): [number, number, '+' | typeof M] => {
  const u = rnd(0, 9);
  if (Math.random() < 0.5) {
    const t = rnd(1, 6);
    return [t * 10 + (u || 1), rnd(1, Math.min(3, 9 - t)) * 10, '+'];
  }
  const t = rnd(3, 9);
  return [t * 10 + (u || 1), rnd(1, Math.min(3, t - 1)) * 10, M];
};

export const METHODS: Method[] = [
  {id: 'dem-so', group: RANGE.so, icon: '🖐️', title: 'Đếm không sót', goal: 'Con đếm đúng và nói được có tất cả bao nhiêu.', prepare: '10 hạt đậu hoặc nắp chai', rhyme: 'Chạm một cái, đọc một số.', steps: demSo, practice: [G.countObjs(5, 10), X.frameCount], play: 'Đi chợ tí hon: "Con lấy cho mẹ 7 cái thìa." Lấy xong đếm lại cùng nhau.'},
  {id: 'so-sanh', group: RANGE.so, icon: '🐊', title: 'So sánh: cá sấu há miệng', goal: 'Con biết số nào lớn hơn và viết đúng dấu >, <.', prepare: 'Vài cái bát và thìa', rhyme: 'Cá sấu há miệng về số lớn.', steps: soSanh10, practice: [G.compareNums(0, 10), G.moreLess, G.extreme(0, 10)], play: 'Mỗi người tung một xúc xắc. Con lấy hai tay làm miệng cá sấu há về số lớn.'},
  {id: 'tach-so', group: RANGE.so, icon: '✌️', title: 'Tách một số thành hai phần', goal: 'Con thấy một số chia được thành nhiều cặp. Đây là gốc của cộng và trừ.', prepare: '10 hạt đậu', rhyme: 'Chia hai tay, gộp lại vẫn thế.', steps: tachSo, practice: [G.split, X.bondQ(10)], play: 'Giấu kẹo: có 6 cái, bố mẹ giấu một nắm, con nhìn phần còn lại rồi đoán trong tay có mấy cái.'},

  {id: 'ban-10', group: RANGE.r10, icon: '🤝', title: 'Bạn của 10', goal: 'Con thuộc năm đôi số cộng lại bằng 10. Cộng, trừ qua 10 sau này đều cần mẹo này.', prepare: 'Khung 10 ô kẻ trên giấy và 10 hạt đậu', rhyme: '1 với 9, 2 với 8, 3 với 7, 4 với 6, 5 với 5.', steps: ban10, practice: [X.toTen, X.bondQ(10, 10), X.pairsTo(10)], play: 'Bài tây bỏ J, Q, K: lật hai lá, cộng lại bằng 10 thì được giữ.'},
  {id: 'dem-them', group: RANGE.r10, icon: '🐸', title: 'Cộng: đứng ở số lớn, nhảy thêm', goal: 'Con cộng nhanh mà không đếm lại từ 1.', prepare: 'Tia số 0 đến 10 vẽ trên giấy, một quân cờ', rhyme: 'Số lớn để trong đầu, số bé giơ ngón tay.', steps: () => demThem(...forth()), practice: [X.calcQ(X.plus10), X.jumpQ, X.trueFalse(X.plus10)], play: 'Dán tia số xuống sàn bằng băng giấy, con đứng vào số rồi nhảy.'},
  {id: 'dem-lui', group: RANGE.r10, icon: '🦀', title: 'Trừ: đi lùi từng bước', goal: 'Con hiểu trừ là bớt đi và tính được bằng cách đi lùi.', prepare: '10 hạt đậu và tia số', rhyme: 'Cộng thì tiến, trừ thì lùi.', steps: () => demLui(...back()), practice: [X.calcQ(X.minus10), X.jumpQ, X.trueFalse(X.minus10)], play: 'Mười cái kẹo trên đĩa, ăn vài cái, hỏi còn mấy cái.'},
  {id: 'gia-dinh', group: RANGE.r10, icon: '👨‍👩‍👧', title: 'Gia đình phép tính', goal: 'Từ ba số, con viết được hai phép cộng và hai phép trừ.', prepare: 'Ba mảnh giấy ghi ba số', rhyme: 'Gộp hai phần được cả, lấy một phần còn một phần.', steps: giaDinh, practice: [G.missing(10), X.bondQ(10), X.matchCalc(X.calc10)], play: 'Úp một trong ba mảnh giấy, con nhìn hai số kia rồi đoán số bị úp.'},
  {id: 'bai-toan', group: RANGE.r10, icon: '📖', title: 'Bài toán có lời: đọc, vẽ, tính, trả lời', goal: 'Con tự biết khi nào cộng, khi nào trừ.', prepare: 'Giấy và bút màu', rhyme: 'Đọc hai lần, vẽ một lần, tính, rồi trả lời.', steps: baiToan(false), practice: [G.word(10), X.modelQ(10)], play: 'Con tự nghĩ một đề toán về đồ chơi để đố bố mẹ.'},

  {id: 'muoi-may', group: RANGE.r20, icon: '🔟', title: 'Mười mấy: chục giữ nguyên', goal: 'Con tính 13 + 4, 17 − 5 mà chỉ cần làm với phần lẻ.', prepare: 'Hai khung 10 ô và 20 hạt đậu', rhyme: 'Mười đứng yên, chỉ tính số lẻ.', steps: () => muoiMay(...teen()), practice: [X.calcQ(X.teens), X.trueFalse(X.teens), X.frame20], play: 'Hai bàn tay bố là 10, con giơ thêm ngón tay: "mười và ba là mười ba".'},
  {id: 'tron-10', group: RANGE.r20, icon: '🧲', title: 'Cộng qua 10: tròn 10 trước', goal: 'Con tính 8 + 5, 9 + 6 không phải đếm ngón tay.', prepare: 'Hai khung 10 ô, hạt đậu hai màu', rhyme: 'Tách số bé, tròn 10, cộng nốt.', steps: () => tron10(...X.crossAdd()), practice: [X.calcQ(X.cross20Plus), X.trueFalse(X.cross20Plus), X.matchCalc(X.cross20Plus)], play: 'Tung hai xúc xắc cùng một lá bài, tìm cặp tròn 10 rồi cộng nốt.'},
  {id: 'gap-doi', group: RANGE.r20, icon: '👯', title: 'Cặp sinh đôi và gần sinh đôi', goal: 'Con thuộc 6 + 6, 7 + 7, 8 + 8 và suy ra 6 + 7, 7 + 8.', prepare: 'Hai khung 10 ô và hạt đậu', rhyme: 'Gấp đôi số bé, rồi thêm 1.', steps: gapDoi, practice: [X.calcQ(X.doubles), X.matchCalc(X.doubles)], play: 'Hai người cùng giơ số ngón tay bằng nhau, con nói ngay tổng.'},
  {id: 'tru-10', group: RANGE.r20, icon: '✂️', title: 'Trừ qua 10: lấy từ 10', goal: 'Con tính 13 − 5, 15 − 8 bằng bạn của 10.', prepare: 'Hai khung 10 ô và 20 hạt đậu', rhyme: 'Lấy từ 10, gộp số lẻ.', steps: () => truTu10(...X.crossSub()), practice: [X.calcQ(X.cross20Minus), X.trueFalse(X.cross20Minus), X.matchCalc(X.cross20Minus)], play: 'Cửa hàng: con có 1 tờ 10 đồng và vài đồng lẻ, mua món 8 đồng thì còn bao nhiêu?'},
  {id: 'dem-len', group: RANGE.r20, icon: '🪜', title: 'Trừ hai số gần nhau: đi lên', goal: 'Gặp 12 − 9, 11 − 8 con đi từ số bé lên số lớn cho nhanh.', prepare: 'Tia số 0 đến 20', rhyme: 'Gần nhau thì đi lên, xa nhau thì lấy từ 10.', steps: () => demLen(...near()), practice: [X.calcQ(X.nearMinus)], play: 'Hỏi tuổi: "Chị 11 tuổi, con 8 tuổi, chị hơn con mấy tuổi?"'},

  {id: 'chuc-don-vi', group: RANGE.r100, icon: '🥢', title: 'Bó chục và que lẻ', goal: 'Con hiểu 34 là 3 chục và 4 đơn vị, không phải số 3 và số 4 đứng cạnh nhau.', prepare: 'Khoảng 50 que tính và dây chun', rhyme: 'Đủ 10 que thì bó.', steps: chucDonVi, practice: [G.tensOnes, G.read100], play: 'Ngân hàng que tính: 10 que lẻ đổi lấy 1 bó.'},
  {id: 'so-sanh-100', group: RANGE.r100, icon: '⚖️', title: 'So sánh: nhìn chục trước', goal: 'Con so sánh đúng 41 và 38.', prepare: 'Que tính đã bó chục', rhyme: 'Chục nhiều hơn là lớn hơn.', steps: soSanh100, practice: [G.compareNums(10, 99), G.extreme(10, 99), G.orderNums(10, 99)], play: 'Rút hai lá bài ghép thành số có hai chữ số, ai có số lớn hơn thì thắng.'},
  {id: 'bang-100', group: RANGE.r100, icon: '💯', title: 'Đi trên bảng 100', goal: 'Con tìm nhanh số liền trước, liền sau, thêm 10, bớt 10.', prepare: 'Bảng số từ 1 đến 100', rhyme: 'Sang phải thêm 1, xuống dưới thêm 10.', steps: bang100, practice: [G.board100, G.beforeAfter], play: 'Bố mẹ đọc lệnh "xuống một, sang phải hai", con di quân cờ rồi đọc số.'},
  {id: 'tron-chuc', group: RANGE.r100, icon: '🎢', title: 'Cộng, trừ số tròn chục', goal: 'Con nhẩm được 34 + 20, 76 − 30.', prepare: 'Bảng 100 và một quân cờ', rhyme: 'Đơn vị giữ nguyên, chỉ đổi số chục.', steps: () => tronChuc(...roundTens()), practice: [X.calcQ(X.tens100), X.matchCalc(X.tens100)], play: 'Đếm tiền chơi: mỗi tờ là 10, thêm hai tờ thì được bao nhiêu?'},
  {id: 'cong-100', group: RANGE.r100, icon: '➕', title: 'Cộng: lẻ với lẻ, chục với chục', goal: 'Con nhẩm được 43 + 25 bằng cách tách.', prepare: 'Que tính đã bó chục', rhyme: 'Lẻ với lẻ, bó với bó.', steps: () => cong100(...withOnes(G.add100Pair, Math.random() < 0.4 ? 1 : 2)), practice: [G.addTwo(1), G.addTwo(2), X.trueFalse(X.plus100)], play: 'Đi siêu thị tí hon: hai món 32 đồng và 15 đồng hết bao nhiêu?'},
  {id: 'tru-100', group: RANGE.r100, icon: '➖', title: 'Trừ: bớt que lẻ, bớt bó chục', goal: 'Con nhẩm được 68 − 25.', prepare: 'Que tính đã bó chục', rhyme: 'Bớt lẻ trước, bớt bó sau.', steps: () => tru100(...withOnes(G.sub100Pair, Math.random() < 0.4 ? 1 : 2)), practice: [G.subTwo(1), G.subTwo(2), X.trueFalse(X.minus100)], play: 'Con có 58 que tính, cho bố 23 que, còn mấy que? Lấy que thật để thử.'},
  {id: 'dat-tinh', group: RANGE.r100, icon: '📝', title: 'Đặt tính thẳng cột', goal: 'Con viết phép tính dọc thẳng cột và tính từ phải sang trái.', prepare: 'Vở ô ly và bút chì', rhyme: 'Thẳng cột, tính từ phải sang trái.', steps: datTinh, practice: [X.columnQ], play: 'Bố mẹ cố tình viết lệch cột, con làm cô giáo tìm lỗi.'},
  {id: 'bai-toan-100', group: RANGE.r100, icon: '🛒', title: 'Bài toán có lời với số lớn', goal: 'Con đọc đề, vẽ sơ đồ rồi mới tính.', prepare: 'Giấy và bút màu', rhyme: 'Đọc hai lần, vẽ một lần, tính, rồi trả lời.', steps: baiToan(true), practice: [G.word100, X.modelQ(100)], play: 'Dùng hóa đơn đi chợ, bỏ bớt số không, cho con cộng hai món.'},

  {id: 'hinh', group: RANGE.khac, icon: '🔺', title: 'Đếm cạnh để gọi tên hình', goal: 'Con phân biệt hình vuông, chữ nhật, tam giác, tròn.', prepare: 'Giấy màu và kéo', rhyme: 'Đếm cạnh rồi hãy gọi tên.', steps: hinh, practice: [G.nameShape, G.findShape, G.countShapes], play: 'Săn hình trong nhà: ai tìm được 3 đồ vật hình tròn trước thì thắng.'},
  {id: 'khoi', group: RANGE.khac, icon: '🎲', title: 'Khối lập phương, khối hộp', goal: 'Con nhận ra hai loại khối qua đồ vật thật.', prepare: 'Xúc xắc và hộp sữa', rhyme: 'Xúc xắc là lập phương, hộp sữa là hộp chữ nhật.', steps: khoi, practice: [G.solids], play: 'Xếp tháp bằng hộp giấy cũ, vừa xếp vừa gọi tên khối.'},
  {id: 'vi-tri', group: RANGE.khac, icon: '🧭', title: 'Trái, phải, trên, dưới, giữa', goal: 'Con nói đúng vị trí của đồ vật.', prepare: 'Ba con thú bông', rhyme: 'Tay cầm bút là tay phải.', steps: viTri, practice: [G.position], play: 'Trò "Cô bảo": "Giơ tay trái", "Đứng bên phải mẹ".'},
  {id: 'do-dai', group: RANGE.khac, icon: '📏', title: 'Đo từ vạch số 0', goal: 'Con so sánh và đo được đồ vật bằng thước.', prepare: 'Thước kẻ có vạch xăng-ti-mét', rhyme: 'Vạch 0 đặt đầu, đọc số cuối.', steps: doDai, practice: [G.longer, G.measure], play: 'Đoán chiều dài cái bút, rồi đo xem ai đoán gần hơn.'},
  {id: 'dong-ho', group: RANGE.khac, icon: '🕒', title: 'Xem giờ đúng', goal: 'Con đọc được giờ đúng trên đồng hồ kim.', prepare: 'Đồng hồ kim hoặc đồng hồ bằng đĩa giấy', rhyme: 'Kim ngắn chỉ giờ, kim dài số 12.', steps: dongHo, practice: [G.clock], play: 'Bố mẹ nói giờ, con xoay kim. Rồi đổi vai.'},
  {id: 'tuan', group: RANGE.khac, icon: '🗓️', title: 'Bảy ngày trong tuần', goal: 'Con biết hôm qua, hôm nay, ngày mai là thứ mấy.', prepare: 'Tờ lịch treo tường', rhyme: 'Hết Thứ Bảy là Chủ nhật.', steps: tuan, practice: [G.week, G.calPage], play: 'Dán việc của con vào từng ngày: thứ mấy học vẽ, thứ mấy đi bơi.'},
];
export const methodById = (id: string) => METHODS.find((m) => m.id === id);

/** Các bước giải một phép tính bất kỳ trong đề ("8 + 5 = ?"), để giải thích khi bé làm sai. Phép quá dễ hoặc không nhận ra thì trả null. */
export function howTo(text: string): {method: string; steps: Step[]} | null {
  const m = /^(\d+) ([+−]) (\d+) = \?$/.exec(text.replace(/ cm/g, ''));
  if (!m) return null;
  const [a, b] = [Number(m[1]), Number(m[3])];
  if (!a || !b || a === b && m[2] === M) return null;
  if (m[2] === '+') {
    if (a + b <= 10) return {method: 'dem-them', steps: demThem(a, b)};
    if (a < 10 && b < 10) return {method: 'tron-10', steps: tron10(a, b)};
    if (one(a) + one(b) > 9) return null;
    if (a > 10 && a < 20 && b < 10) return {method: 'muoi-may', steps: muoiMay(a, b, '+')};
    if (one(b) === 0) return {method: 'tron-chuc', steps: tronChuc(a, b, '+')};
    return {method: 'cong-100', steps: cong100(a, b)};
  }
  if (a < b) return null;
  if (a <= 10) return b > 5 ? {method: 'dem-len', steps: demLen(a, b)} : {method: 'dem-lui', steps: demLui(a, b)};
  if (a < 20 && b < 10 && b > one(a)) return a - b <= 3 ? {method: 'dem-len', steps: demLen(a, b)} : {method: 'tru-10', steps: truTu10(a, b)};
  if (one(a) < one(b)) return null;
  if (a < 20 && b < 10) return {method: 'muoi-may', steps: muoiMay(a, b, M)};
  if (one(b) === 0 && a - b > 0) return {method: 'tron-chuc', steps: tronChuc(a, b, M)};
  return {method: 'tru-100', steps: tru100(a, b)};
}
