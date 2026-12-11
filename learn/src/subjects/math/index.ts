import type {Module, Subject, Suggest} from '../../engine/types';
import {series} from '../../engine/util';
import * as G from './gen';
import {mockExam} from '../../engine/MockExam';
import {mathGuides} from './guide';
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
  c1: [G.countObjs(0, 5), G.countObjs(6, 10), G.readDigit(0, 10), G.moreLess, G.compareNums(0, 10), G.extreme(0, 10), G.orderNums(0, 10), G.split],
  c2: [G.nameShape, G.findShape, G.countShapes, G.assemble],
  c3: [G.add(10), G.sub(10), G.missing(10), G.whichEquals(10), G.word(10)],
  c4: [G.solids, G.position],
};
const HK2 = {
  c6: [G.tensOnes, G.read100, G.compareNums(10, 99), G.board100, G.beforeAfter, G.orderNums(10, 99)],
  c7: [G.longer, G.measure, G.cmCalc],
  c8: [G.addTwo(1), G.addTwo(2), G.subTwo(1), G.subTwo(2), G.word100],
  c9: [G.clock, G.week, G.calPage],
};

export const mathModules: Module[] = [
  {id: 'b1', semester: 1, group: C1, title: 'Bài 1 · Các số 0, 1, 2, 3, 4, 5', icon: '🖐️', make: () => series(N, [G.countObjs(0, 5), G.readDigit(0, 5)])},
  {id: 'b2', semester: 1, group: C1, title: 'Bài 2 · Các số 6, 7, 8, 9, 10', icon: '🔟', make: () => series(N, [G.countObjs(6, 10), G.readDigit(6, 10)])},
  {id: 'b3', semester: 1, group: C1, title: 'Bài 3 · Nhiều hơn, ít hơn, bằng nhau', icon: '⚖️', make: () => series(N, [G.moreLess])},
  {id: 'b4', semester: 1, group: C1, title: 'Bài 4 · So sánh số', icon: '🐊', make: () => series(N, [G.compareNums(0, 10), G.extreme(0, 10), G.orderNums(0, 10)])},
  {id: 'b5', semester: 1, group: C1, title: 'Bài 5 · Mấy và mấy', icon: '✌️', make: () => series(N, [G.split])},
  {id: 'b6', semester: 1, group: C1, title: 'Bài 6 · Luyện tập chung', icon: '🎯', make: () => series(N, HK1.c1)},
  {id: 'b7', semester: 1, group: C2, title: 'Bài 7 · Hình vuông, hình tròn, hình tam giác, hình chữ nhật', icon: '🔺', make: () => series(N, [G.nameShape, G.findShape, G.countShapes])},
  {id: 'b8', semester: 1, group: C2, title: 'Bài 8 · Thực hành lắp ghép, xếp hình', icon: '🧩', make: () => series(6, [G.assemble])},
  {id: 'b9', semester: 1, group: C2, title: 'Bài 9 · Luyện tập chung', icon: '🎯', make: () => series(N, HK1.c2)},
  {id: 'b10', semester: 1, group: C3, title: 'Bài 10 · Phép cộng trong phạm vi 10', icon: '➕', make: () => series(N, [G.add(10), G.add(10), G.word(10)])},
  {id: 'b11', semester: 1, group: C3, title: 'Bài 11 · Phép trừ trong phạm vi 10', icon: '➖', make: () => series(N, [G.sub(10), G.sub(10), G.word(10)])},
  {id: 'b12', semester: 1, group: C3, title: 'Bài 12 · Bảng cộng, bảng trừ trong phạm vi 10', icon: '🧮', make: () => series(N, [G.add(10), G.sub(10), G.missing(10), G.whichEquals(10)])},
  {id: 'b13', semester: 1, group: C3, title: 'Bài 13 · Luyện tập chung', icon: '🎯', make: () => series(N, HK1.c3)},
  {id: 'b14', semester: 1, group: C4, title: 'Bài 14 · Khối lập phương, khối hộp chữ nhật', icon: '🎲', make: () => series(8, [G.solids])},
  {id: 'b15', semester: 1, group: C4, title: 'Bài 15 · Vị trí, định hướng trong không gian', icon: '🧭', make: () => series(N, [G.position])},
  {id: 'b16', semester: 1, group: C4, title: 'Bài 16 · Luyện tập chung', icon: '🎯', make: () => series(N, HK1.c4)},
  {id: 'b17', semester: 1, group: C5, title: 'Bài 17 · Ôn tập các số trong phạm vi 10', icon: '🔢', make: () => series(N, HK1.c1)},
  {id: 'b18', semester: 1, group: C5, title: 'Bài 18 · Ôn tập phép cộng, phép trừ trong phạm vi 10', icon: '🧮', make: () => series(N, HK1.c3)},
  {id: 'b19', semester: 1, group: C5, title: 'Bài 19 · Ôn tập hình học', icon: '📐', make: () => series(N, [...HK1.c2, ...HK1.c4])},
  {id: 'b20', semester: 1, group: C5, title: 'Bài 20 · Ôn tập chung', icon: '🏁', make: () => series(15, [...HK1.c1, ...HK1.c2, ...HK1.c3, ...HK1.c3, ...HK1.c4])},

  {id: 'b21', semester: 2, group: C6, title: 'Bài 21 · Số có hai chữ số', icon: '🥢', make: () => series(N, [G.tensOnes, G.read100, G.beforeAfter])},
  {id: 'b22', semester: 2, group: C6, title: 'Bài 22 · So sánh số có hai chữ số', icon: '🐊', make: () => series(N, [G.compareNums(10, 99), G.extreme(10, 99), G.orderNums(10, 99)])},
  {id: 'b23', semester: 2, group: C6, title: 'Bài 23 · Bảng các số từ 1 đến 100', icon: '💯', make: () => series(8, [G.board100, G.beforeAfter])},
  {id: 'b24', semester: 2, group: C6, title: 'Bài 24 · Luyện tập chung', icon: '🎯', make: () => series(N, HK2.c6)},
  {id: 'b25', semester: 2, group: C7, title: 'Bài 25 · Dài hơn, ngắn hơn', icon: '📏', make: () => series(8, [G.longer])},
  {id: 'b26', semester: 2, group: C7, title: 'Bài 26 · Đơn vị đo độ dài', icon: '📐', make: () => series(8, [G.measure])},
  {id: 'b27', semester: 2, group: C7, title: 'Bài 27 · Thực hành ước lượng và đo độ dài', icon: '🧵', make: () => series(8, [G.measure, G.cmCalc])},
  {id: 'b28', semester: 2, group: C7, title: 'Bài 28 · Luyện tập chung', icon: '🎯', make: () => series(N, HK2.c7)},
  {id: 'b29', semester: 2, group: C8, title: 'Bài 29 · Cộng số có hai chữ số với số có một chữ số', icon: '➕', make: () => series(N, [G.addTwo(1)])},
  {id: 'b30', semester: 2, group: C8, title: 'Bài 30 · Cộng số có hai chữ số với số có hai chữ số', icon: '➕', make: () => series(N, [G.addTwo(2)])},
  {id: 'b31', semester: 2, group: C8, title: 'Bài 31 · Trừ số có hai chữ số cho số có một chữ số', icon: '➖', make: () => series(N, [G.subTwo(1)])},
  {id: 'b32', semester: 2, group: C8, title: 'Bài 32 · Trừ số có hai chữ số cho số có hai chữ số', icon: '➖', make: () => series(N, [G.subTwo(2)])},
  {id: 'b33', semester: 2, group: C8, title: 'Bài 33 · Luyện tập chung', icon: '🎯', make: () => series(N, [...HK2.c8, G.word100])},
  {id: 'b34', semester: 2, group: C9, title: 'Bài 34 · Xem giờ đúng trên đồng hồ', icon: '🕒', make: () => series(N, [G.clock])},
  {id: 'b35', semester: 2, group: C9, title: 'Bài 35 · Các ngày trong tuần', icon: '🗓️', make: () => series(N, [G.week])},
  {id: 'b36', semester: 2, group: C9, title: 'Bài 36 · Thực hành xem lịch và giờ', icon: '📅', make: () => series(N, [G.calPage, G.clock])},
  {id: 'b37', semester: 2, group: C9, title: 'Bài 37 · Luyện tập chung', icon: '🎯', make: () => series(N, HK2.c9)},
  {id: 'b38', semester: 2, group: C10, title: 'Bài 38 · Ôn tập các số và phép tính trong phạm vi 10', icon: '🔟', make: () => series(N, [...HK1.c1, ...HK1.c3])},
  {id: 'b39', semester: 2, group: C10, title: 'Bài 39 · Ôn tập các số và phép tính trong phạm vi 100', icon: '💯', make: () => series(N, [...HK2.c6, ...HK2.c8])},
  {id: 'b40', semester: 2, group: C10, title: 'Bài 40 · Ôn tập hình học và đo lường', icon: '📐', make: () => series(N, [...HK1.c2, ...HK1.c4, ...HK2.c7, ...HK2.c9])},
  {id: 'b41', semester: 2, group: C10, title: 'Bài 41 · Ôn tập chung', icon: '🏆', make: () => series(15, [...HK2.c6, ...HK2.c7, ...HK2.c8, ...HK2.c8, ...HK2.c9, G.word(10)])},

  // Đề thi thử cuối kỳ: 10 câu trộn các chủ đề của học kỳ, bấm giờ, thang điểm 10.
  {id: 'thi-1', semester: 1, group: 'Đề thi thử cuối học kỳ I', title: 'Đề thi thử Toán cuối học kỳ I', icon: '📝', view: 'mock', minutes: 35, make: () => [...series(3, HK1.c1), ...series(1, HK1.c2), ...series(4, HK1.c3), ...series(2, HK1.c4)]},
  {id: 'thi-2', semester: 2, group: 'Đề thi thử cuối học kỳ II', title: 'Đề thi thử Toán cuối học kỳ II', icon: '📝', view: 'mock', minutes: 35, make: () => [...series(3, HK2.c6), ...series(1, HK2.c7), ...series(4, HK2.c8), ...series(2, HK2.c9)]},

  // Toán tư duy (nâng cao, ngoài sách): hiện ở cả hai học kỳ. Cấp sau mở khi cấp trước đạt 2 sao.
  {id: 'td-1', group: TD, title: 'Cấp 1 · Trong phạm vi 10', icon: '🧠', level: 1, make: () => series(8, TUDUY[1])},
  {id: 'td-2', group: TD, title: 'Cấp 2 · Trong phạm vi 20', icon: '🚀', level: 2, needs: 'td-1', make: () => series(8, TUDUY[2])},
  {id: 'td-3', group: TD, title: 'Cấp 3 · Trong phạm vi 100', icon: '🏅', level: 3, needs: 'td-2', make: () => series(8, TUDUY[3])},
];

/** Generator theo từng chủ đề, để kiểm nội dung bằng mã. */
export const GENS = {HK1, HK2, TUDUY: TUDUY as Record<Level, unknown[]>};

const byId = (id: string) => mathModules.find((m) => m.id === id)!;

export const math: Subject = {
  id: 'math',
  name: 'Toán',
  icon: '🔢',
  lang: 'vi',
  intro: 'Theo Toán 1 bộ Kết nối tri thức với cuộc sống, kèm toán tư duy 3 cấp. Đề sinh tự động nên mỗi lần làm là một đề mới.',
  modules: mathModules,
  views: {mock: mockExam('math', 'vi')},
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
