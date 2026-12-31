import type {Module, Subject, Suggest} from '../../engine/types';
import {series, shuffle} from '../../engine/util';
import * as G from './gen';
import {mockExam} from '../../engine/MockExam';
import {MethodLesson} from '../../engine/MethodLesson';
import {Memory} from '../../engine/Memory';
import {mathGuides} from './guide';
import * as X from './gen2';
import {METHODS} from './methods';
import {TUDUY, type Level} from './tuduy';

const N = 10;
const C1 = 'Chủ đề 1 · Các số từ 0 đến 10';
// Tên chủ đề, tên bài theo mục lục Toán 1 (Kết nối tri thức), đã đối chiếu với sách tập một, tập hai.
const C2 = 'Chủ đề 2 · Làm quen với một số hình phẳng';
const C3 = 'Chủ đề 3 · Phép cộng, phép trừ trong phạm vi 10';
const C4 = 'Chủ đề 4 · Làm quen với một số hình khối';
const C5 = 'Chủ đề 5 · Ôn tập học kỳ I';
const C6 = 'Chủ đề 6 · Các số đến 100';
const C7 = 'Chủ đề 7 · Độ dài và đo độ dài';
const C8 = 'Chủ đề 8 · Phép cộng, phép trừ (không nhớ) trong phạm vi 100';
const C9 = 'Chủ đề 9 · Thời gian, giờ và lịch';
const C10 = 'Chủ đề 10 · Ôn tập cuối năm';
const TD = 'Toán tư duy';

const HK1 = {
  c1: [X.frameCount, G.countObjs(0, 5), G.countObjs(6, 10), G.readDigit(0, 10), G.moreLess, G.compareNums(0, 10), G.extreme(0, 10), G.orderNums(0, 10), G.split],
  c2: [G.nameShape, G.findShape, G.countShapes, G.assemble],
  c3: [G.add(10), G.sub(10), G.missing(10), G.whichEquals(10), G.word(10), X.toTen, X.jumpQ, X.bondQ(10), X.modelQ(10), ...X.variety(X.calc10, 5)],
  c4: [G.solids, G.position],
};
const HK2 = {
  c6: [G.tensOnes, G.read100, G.compareNums(10, 99), G.board100, G.beforeAfter, G.orderNums(10, 99)],
  c7: [G.longer, G.measure, G.cmCalc],
  c8: [G.addTwo(1), G.addTwo(2), G.subTwo(1), G.subTwo(2), G.word100, X.columnQ, X.columnQ, X.modelQ(100), ...X.variety(X.calc100, 50)],
  c9: [G.clock, G.week, G.calPage],
};
/** Phạm vi 20: sách dạy cộng, trừ qua 10 ở lớp 2; ở đây là phần học thêm. */
const P20 = [X.calcQ(X.calc20), X.calcQ(X.calc20), X.frame20, ...X.variety(X.calc20, 10)];

const [P1, P2, M1, M2] = [() => X.sum(...G.add100Pair(1)), () => X.sum(...G.add100Pair(2)), () => X.diff(...G.sub100Pair(1)), () => X.diff(...G.sub100Pair(2))];

/** Cặp thẻ phép tính và kết quả cho trò lật thẻ. */
const cards = (src: () => X.Calc) => () => X.distinct(src, 6).map((c): [string, string] => [c.e, String(c.v)]);
const GAME = 'Trò chơi';
const G20 = 'Học thêm · Cộng, trừ trong phạm vi 20';

export const mathModules: Module[] = [
  {id: 'b1', learn: ['dem-so'], semester: 1, group: C1, title: 'Bài 1 · Các số 0, 1, 2, 3, 4, 5', icon: '🖐️', make: () => series(N, [G.countObjs(0, 5), G.countObjs(0, 5), G.readDigit(0, 5)])},
  {id: 'b2', learn: ['dem-so'], semester: 1, group: C1, title: 'Bài 2 · Các số 6, 7, 8, 9, 10', icon: '🔟', make: () => series(N, [G.countObjs(6, 10), X.frameCount, G.readDigit(6, 10)])},
  {id: 'b3', learn: ['so-sanh'], semester: 1, group: C1, title: 'Bài 3 · Nhiều hơn, ít hơn, bằng nhau', icon: '⚖️', make: () => series(N, [G.moreLess])},
  {id: 'b4', learn: ['so-sanh'], semester: 1, group: C1, title: 'Bài 4 · So sánh số', icon: '🐊', make: () => series(N, [G.compareNums(0, 10), G.extreme(0, 10), G.orderNums(0, 10)])},
  {id: 'b5', learn: ['tach-so'], semester: 1, group: C1, title: 'Bài 5 · Mấy và mấy', icon: '✌️', make: () => series(N, [G.split, X.bondQ(10)])},
  {id: 'b6', learn: ['dem-so', 'so-sanh', 'tach-so'], semester: 1, group: C1, title: 'Bài 6 · Luyện tập chung', icon: '🎯', make: () => series(N, HK1.c1)},
  {id: 'b7', learn: ['hinh'], semester: 1, group: C2, title: 'Bài 7 · Hình vuông, hình tròn, hình tam giác, hình chữ nhật', icon: '🔺', make: () => series(N, [G.nameShape, G.findShape, G.countShapes])},
  {id: 'b8', learn: ['hinh'], semester: 1, group: C2, title: 'Bài 8 · Thực hành lắp ghép, xếp hình', icon: '🧩', make: () => series(6, [G.assemble])},
  {id: 'b9', learn: ['hinh'], semester: 1, group: C2, title: 'Bài 9 · Luyện tập chung', icon: '🎯', make: () => series(N, HK1.c2)},
  {id: 'b10', learn: ['dem-them', 'ban-10', 'bai-toan'], semester: 1, group: C3, title: 'Bài 10 · Phép cộng trong phạm vi 10', icon: '➕', make: () => series(N, [G.add(10), G.add(10), G.word(10), X.toTen, X.jumpQ, X.modelQ(10), X.trueFalse(X.plus10), X.matchCalc(X.plus10), X.pairsTo(10)])},
  {id: 'b11', learn: ['dem-lui', 'bai-toan'], semester: 1, group: C3, title: 'Bài 11 · Phép trừ trong phạm vi 10', icon: '➖', make: () => series(N, [G.sub(10), G.sub(10), G.word(10), X.jumpQ, X.modelQ(10), X.trueFalse(X.minus10), X.matchCalc(X.minus10), X.orderCalc(X.minus10)])},
  {id: 'b12', learn: ['ban-10', 'gia-dinh'], semester: 1, group: C3, title: 'Bài 12 · Bảng cộng, bảng trừ trong phạm vi 10', icon: '🧮', make: () => series(N, [G.add(10), G.sub(10), G.missing(10), G.whichEquals(10), X.bondQ(10), ...X.variety(X.calc10, 5)])},
  {id: 'b13', learn: ['dem-them', 'dem-lui', 'gia-dinh', 'bai-toan'], semester: 1, group: C3, title: 'Bài 13 · Luyện tập chung', icon: '🎯', make: () => series(N, HK1.c3)},
  {id: 'b14', learn: ['khoi'], semester: 1, group: C4, title: 'Bài 14 · Khối lập phương, khối hộp chữ nhật', icon: '🎲', make: () => series(8, [G.solids])},
  {id: 'b15', learn: ['vi-tri'], semester: 1, group: C4, title: 'Bài 15 · Vị trí, định hướng trong không gian', icon: '🧭', make: () => series(N, [G.position])},
  {id: 'b16', learn: ['khoi', 'vi-tri'], semester: 1, group: C4, title: 'Bài 16 · Luyện tập chung', icon: '🎯', make: () => series(N, HK1.c4)},
  {id: 'b17', learn: ['dem-so', 'so-sanh', 'tach-so'], semester: 1, group: C5, title: 'Bài 17 · Ôn tập các số trong phạm vi 10', icon: '🔢', make: () => series(N, HK1.c1)},
  {id: 'b18', learn: ['ban-10', 'dem-them', 'dem-lui', 'gia-dinh', 'bai-toan'], semester: 1, group: C5, title: 'Bài 18 · Ôn tập phép cộng, phép trừ trong phạm vi 10', icon: '🧮', make: () => series(N, HK1.c3)},
  {id: 'b19', learn: ['hinh', 'khoi', 'vi-tri'], semester: 1, group: C5, title: 'Bài 19 · Ôn tập hình học', icon: '📐', make: () => series(N, [...HK1.c2, ...HK1.c4])},
  {id: 'b20', learn: ['ban-10', 'so-sanh', 'hinh', 'bai-toan'], semester: 1, group: C5, title: 'Bài 20 · Ôn tập chung', icon: '🏁', make: () => series(15, [...HK1.c1, ...HK1.c2, ...HK1.c3, ...HK1.c3, ...HK1.c4])},

  {id: 'b21', learn: ['chuc-don-vi', 'bang-100'], semester: 2, group: C6, title: 'Bài 21 · Số có hai chữ số', icon: '🥢', make: () => series(N, [G.tensOnes, G.read100, G.beforeAfter])},
  {id: 'b22', learn: ['so-sanh-100'], semester: 2, group: C6, title: 'Bài 22 · So sánh số có hai chữ số', icon: '🐊', make: () => series(N, [G.compareNums(10, 99), G.extreme(10, 99), G.orderNums(10, 99)])},
  {id: 'b23', learn: ['bang-100'], semester: 2, group: C6, title: 'Bài 23 · Bảng các số từ 1 đến 100', icon: '💯', make: () => series(8, [G.board100, G.beforeAfter])},
  {id: 'b24', learn: ['chuc-don-vi', 'so-sanh-100', 'bang-100'], semester: 2, group: C6, title: 'Bài 24 · Luyện tập chung', icon: '🎯', make: () => series(N, HK2.c6)},
  {id: 'b25', learn: ['do-dai'], semester: 2, group: C7, title: 'Bài 25 · Dài hơn, ngắn hơn', icon: '📏', make: () => series(8, [G.longer])},
  {id: 'b26', learn: ['do-dai'], semester: 2, group: C7, title: 'Bài 26 · Đơn vị đo độ dài', icon: '📐', make: () => series(8, [G.measure])},
  {id: 'b27', learn: ['do-dai'], semester: 2, group: C7, title: 'Bài 27 · Thực hành ước lượng và đo độ dài', icon: '🧵', make: () => series(8, [G.measure, G.cmCalc])},
  {id: 'b28', learn: ['do-dai'], semester: 2, group: C7, title: 'Bài 28 · Luyện tập chung', icon: '🎯', make: () => series(N, HK2.c7)},
  {id: 'b29', learn: ['cong-100', 'dat-tinh'], semester: 2, group: C8, title: 'Bài 29 · Cộng số có hai chữ số với số có một chữ số', icon: '➕', make: () => series(N, [G.addTwo(1), G.addTwo(1), X.trueFalse(P1), X.matchCalc(P1), X.multiCalc(P1), X.orderCalc(P1)])},
  {id: 'b30', learn: ['tron-chuc', 'cong-100', 'dat-tinh'], semester: 2, group: C8, title: 'Bài 30 · Cộng số có hai chữ số với số có hai chữ số', icon: '➕', make: () => series(N, [G.addTwo(2), G.addTwo(2), X.trueFalse(P2), X.matchCalc(P2), X.compareCalc(P2), X.orderCalc(P2)])},
  {id: 'b31', learn: ['tru-100', 'dat-tinh'], semester: 2, group: C8, title: 'Bài 31 · Trừ số có hai chữ số cho số có một chữ số', icon: '➖', make: () => series(N, [G.subTwo(1), G.subTwo(1), X.trueFalse(M1), X.matchCalc(M1), X.multiCalc(M1), X.orderCalc(M1)])},
  {id: 'b32', learn: ['tron-chuc', 'tru-100', 'dat-tinh'], semester: 2, group: C8, title: 'Bài 32 · Trừ số có hai chữ số cho số có hai chữ số', icon: '➖', make: () => series(N, [G.subTwo(2), G.subTwo(2), X.trueFalse(M2), X.matchCalc(M2), X.compareCalc(M2), X.orderCalc(M2)])},
  {id: 'b33', learn: ['cong-100', 'tru-100', 'dat-tinh', 'bai-toan-100'], semester: 2, group: C8, title: 'Bài 33 · Luyện tập chung', icon: '🎯', make: () => series(N, HK2.c8)},
  {id: 'b34', learn: ['dong-ho'], semester: 2, group: C9, title: 'Bài 34 · Xem giờ đúng trên đồng hồ', icon: '🕒', make: () => series(N, [G.clock])},
  {id: 'b35', learn: ['tuan'], semester: 2, group: C9, title: 'Bài 35 · Các ngày trong tuần', icon: '🗓️', make: () => series(N, [G.week])},
  {id: 'b36', learn: ['tuan', 'dong-ho'], semester: 2, group: C9, title: 'Bài 36 · Thực hành xem lịch và giờ', icon: '📅', make: () => series(N, [G.calPage, G.clock])},
  {id: 'b37', learn: ['dong-ho', 'tuan'], semester: 2, group: C9, title: 'Bài 37 · Luyện tập chung', icon: '🎯', make: () => series(N, HK2.c9)},
  {id: 'b38', learn: ['ban-10', 'dem-them', 'dem-lui', 'gia-dinh'], semester: 2, group: C10, title: 'Bài 38 · Ôn tập các số và phép tính trong phạm vi 10', icon: '🔟', make: () => series(N, [...HK1.c1, ...HK1.c3])},
  {id: 'b39', learn: ['cong-100', 'tru-100', 'dat-tinh', 'bai-toan-100'], semester: 2, group: C10, title: 'Bài 39 · Ôn tập các số và phép tính trong phạm vi 100', icon: '💯', make: () => series(N, [...HK2.c6, ...HK2.c8])},
  {id: 'b40', learn: ['hinh', 'khoi', 'do-dai', 'dong-ho'], semester: 2, group: C10, title: 'Bài 40 · Ôn tập hình học và đo lường', icon: '📐', make: () => series(N, [...HK1.c2, ...HK1.c4, ...HK2.c7, ...HK2.c9])},
  {id: 'b41', learn: ['bang-100', 'cong-100', 'tru-100', 'bai-toan-100'], semester: 2, group: C10, title: 'Bài 41 · Ôn tập chung', icon: '🏆', make: () => series(15, [...HK2.c6, ...HK2.c7, ...HK2.c8, ...HK2.c8, ...HK2.c9, G.word(10)])},

  // Đề thi thử cuối kỳ: 10 câu trộn các chủ đề của học kỳ, bấm giờ, thang điểm 10.
  {id: 'thi-1', semester: 1, group: 'Đề thi thử cuối học kỳ I', title: 'Đề thi thử Toán cuối học kỳ I', icon: '📝', view: 'mock', minutes: 35, make: () => [...series(3, HK1.c1), ...series(1, HK1.c2), ...series(4, HK1.c3), ...series(2, HK1.c4)]},
  {id: 'thi-2', semester: 2, group: 'Đề thi thử cuối học kỳ II', title: 'Đề thi thử Toán cuối học kỳ II', icon: '📝', view: 'mock', minutes: 35, make: () => [...series(3, HK2.c6), ...series(1, HK2.c7), ...series(4, HK2.c8), ...series(2, HK2.c9)]},

  // Phạm vi 20: hiện ở cả hai học kỳ, cho bé đã chắc bảng trong phạm vi 10.
  {id: 'p20-1', group: G20, learn: ['muoi-may'], title: 'Mười mấy cộng, trừ một số', icon: '🔟', make: () => series(N, [X.calcQ(X.teens), X.calcQ(X.teens), X.frame20, X.trueFalse(X.teens), X.matchCalc(X.teens), X.orderCalc(X.teens)])},
  {id: 'p20-2', group: G20, learn: ['tron-10', 'gap-doi'], title: 'Cộng qua 10', icon: '🧲', make: () => series(N, [X.calcQ(X.cross20Plus), X.calcQ(X.cross20Plus), X.trueFalse(X.cross20Plus), X.matchCalc(X.cross20Plus), X.multiCalc(X.cross20Plus)])},
  {id: 'p20-3', group: G20, learn: ['tru-10', 'dem-len'], title: 'Trừ qua 10', icon: '✂️', make: () => series(N, [X.calcQ(X.cross20Minus), X.calcQ(X.cross20Minus), X.trueFalse(X.cross20Minus), X.matchCalc(X.cross20Minus), X.compareCalc(X.cross20Minus)])},
  {id: 'p20-4', group: G20, learn: ['tron-10', 'tru-10', 'muoi-may'], title: 'Trộn cộng và trừ', icon: '🎯', make: () => series(N, P20)},

  {id: 'the-10', group: GAME, title: 'Lật thẻ: bạn của 10', icon: '🃏', view: 'memory', pairs: () => shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 6).map((n) => [`${n} + ?`, String(10 - n)])},
  {id: 'the-tinh-10', group: GAME, title: 'Lật thẻ: tính trong phạm vi 10', icon: '🎴', view: 'memory', pairs: cards(X.calc10)},
  {id: 'the-tinh-20', group: GAME, title: 'Lật thẻ: tính trong phạm vi 20', icon: '🎴', view: 'memory', pairs: cards(X.calc20)},

  // Toán tư duy (nâng cao, ngoài sách): hiện ở cả hai học kỳ. Cấp sau mở khi cấp trước đạt 2 sao.
  {id: 'td-1', group: TD, title: 'Cấp 1 · Trong phạm vi 10', icon: '🧠', level: 1, make: () => series(8, TUDUY[1])},
  {id: 'td-2', group: TD, title: 'Cấp 2 · Trong phạm vi 20', icon: '🚀', level: 2, needs: 'td-1', make: () => series(8, TUDUY[2])},
  {id: 'td-3', group: TD, title: 'Cấp 3 · Trong phạm vi 100', icon: '🏅', level: 3, needs: 'td-2', make: () => series(8, TUDUY[3])},

  // Học cách tính: mỗi mẹo một bài, xếp theo phạm vi.
  ...METHODS.map((m): Module => ({id: `hoc-${m.id}`, group: m.group, title: m.title, icon: m.icon, view: 'method'})),
];

/** Generator theo từng chủ đề, để kiểm nội dung bằng mã. */
export const GENS = {HK1, HK2, P20, TUDUY: TUDUY as Record<Level, unknown[]>};

const byId = (id: string) => mathModules.find((m) => m.id === id)!;

export const math: Subject = {
  id: 'math',
  name: 'Toán',
  icon: '🔢',
  lang: 'vi',
  intro: 'Theo Toán 1 bộ Kết nối tri thức với cuộc sống, kèm toán tư duy 3 cấp. Đề sinh tự động nên mỗi lần làm là một đề mới.',
  modules: mathModules,
  views: {mock: mockExam('math', 'vi'), method: MethodLesson, memory: Memory},
  guides: mathGuides,
  // Mỗi ngày: một bài theo sách (bài đầu tiên chưa được 2 sao) và một bài toán tư duy ở cấp cao nhất đã mở.
  daily: ({best, doneToday, semester}) => {
    const out: Suggest[] = [];
    const book = mathModules.filter((m) => m.semester === semester && m.view !== 'mock');
    const next = book.find((m) => (best.get(m.id) ?? 0) < 2 && !doneToday.has(`math:${m.id}`)) ?? book.find((m) => doneToday.has(`math:${m.id}`)) ?? book[book.length - 1];
    if (next) out.push({module: next, why: (best.get(next.id) ?? 0) < 2 ? 'Bài theo sách con chưa được 2 sao' : 'Ôn tổng hợp cho nhớ'});
    const lv = (best.get('td-2') ?? 0) >= 2 ? 3 : (best.get('td-1') ?? 0) >= 2 ? 2 : 1;
    out.push({module: byId(`td-${lv}`), why: `Toán tư duy cấp ${lv}`});
    return out;
  },
};
