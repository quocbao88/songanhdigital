import type {Module, Subject, Suggest} from '../../engine/types';
import {series} from '../../engine/util';
import * as G from './gen';
import {TUDUY, type Level} from './tuduy';

const N = 10;
const C1 = 'Chủ đề 1 · Các số từ 0 đến 10';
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
  c8: [G.add100, G.sub100, G.word100],
  c9: [G.clock, G.week, G.calPage],
};

export const mathModules: Module[] = [
  {id: 'm-0-5', semester: 1, group: C1, title: 'Các số 0, 1, 2, 3, 4, 5', icon: '🖐️', make: () => series(N, [G.countObjs(0, 5), G.readDigit(0, 5)])},
  {id: 'm-6-10', semester: 1, group: C1, title: 'Các số 6, 7, 8, 9, 10', icon: '🔟', make: () => series(N, [G.countObjs(6, 10), G.readDigit(6, 10)])},
  {id: 'm-more', semester: 1, group: C1, title: 'Nhiều hơn, ít hơn, bằng nhau', icon: '⚖️', make: () => series(N, [G.moreLess])},
  {id: 'm-cmp10', semester: 1, group: C1, title: 'So sánh số: >, <, =', icon: '🐊', make: () => series(N, [G.compareNums(0, 10), G.extreme(0, 10), G.orderNums(0, 10)])},
  {id: 'm-split', semester: 1, group: C1, title: 'Mấy và mấy', icon: '✌️', make: () => series(N, [G.split])},
  {id: 'm-shapes', semester: 1, group: C2, title: 'Hình vuông, tròn, tam giác, chữ nhật', icon: '🔺', make: () => series(N, [G.nameShape, G.findShape, G.countShapes])},
  {id: 'm-assemble', semester: 1, group: C2, title: 'Lắp ghép, xếp hình', icon: '🧩', make: () => series(6, [G.assemble, G.countShapes])},
  {id: 'm-add10', semester: 1, group: C3, title: 'Phép cộng trong phạm vi 10', icon: '➕', make: () => series(N, [G.add(10)])},
  {id: 'm-sub10', semester: 1, group: C3, title: 'Phép trừ trong phạm vi 10', icon: '➖', make: () => series(N, [G.sub(10)])},
  {id: 'm-table10', semester: 1, group: C3, title: 'Bảng cộng, bảng trừ', icon: '🧮', make: () => series(N, [G.add(10), G.sub(10), G.missing(10), G.whichEquals(10)])},
  {id: 'm-word10', semester: 1, group: C3, title: 'Bài toán có lời', icon: '📝', make: () => series(8, [G.word(10)])},
  {id: 'm-solids', semester: 1, group: C4, title: 'Khối lập phương, khối hộp chữ nhật', icon: '🎲', make: () => series(8, [G.solids])},
  {id: 'm-position', semester: 1, group: C4, title: 'Vị trí: trên, dưới, phải, trái, ở giữa', icon: '🧭', make: () => series(N, [G.position])},
  {id: 'm-hk1', semester: 1, group: C5, title: 'Ôn tập tổng hợp học kỳ I', icon: '🏁', make: () => series(15, [...HK1.c1, ...HK1.c2, ...HK1.c3, ...HK1.c3, ...HK1.c4])},

  {id: 'm-tens', semester: 2, group: C6, title: 'Chục và đơn vị', icon: '🥢', make: () => series(N, [G.tensOnes])},
  {id: 'm-read100', semester: 2, group: C6, title: 'Đọc, viết số đến 100', icon: '💯', make: () => series(N, [G.read100, G.beforeAfter])},
  {id: 'm-cmp100', semester: 2, group: C6, title: 'So sánh số có hai chữ số', icon: '🐊', make: () => series(N, [G.compareNums(10, 99), G.extreme(10, 99), G.orderNums(10, 99)])},
  {id: 'm-board100', semester: 2, group: C6, title: 'Bảng các số từ 1 đến 100', icon: '🔢', make: () => series(8, [G.board100])},
  {id: 'm-length', semester: 2, group: C7, title: 'Dài hơn, ngắn hơn · Đo bằng cm', icon: '📏', make: () => series(N, [G.longer, G.measure])},
  {id: 'm-cm', semester: 2, group: C7, title: 'Tính với đơn vị cm', icon: '🧵', make: () => series(8, [G.cmCalc])},
  {id: 'm-add100', semester: 2, group: C8, title: 'Phép cộng trong phạm vi 100', icon: '➕', make: () => series(N, [G.add100])},
  {id: 'm-sub100', semester: 2, group: C8, title: 'Phép trừ trong phạm vi 100', icon: '➖', make: () => series(N, [G.sub100])},
  {id: 'm-word100', semester: 2, group: C8, title: 'Bài toán có lời', icon: '📝', make: () => series(8, [G.word100])},
  {id: 'm-clock', semester: 2, group: C9, title: 'Xem giờ đúng trên đồng hồ', icon: '🕒', make: () => series(N, [G.clock])},
  {id: 'm-week', semester: 2, group: C9, title: 'Các ngày trong tuần · Xem lịch', icon: '📅', make: () => series(N, [G.week, G.calPage])},
  {id: 'm-hk2', semester: 2, group: C10, title: 'Ôn tập tổng hợp cuối năm', icon: '🏆', make: () => series(15, [...HK2.c6, ...HK2.c7, ...HK2.c8, ...HK2.c8, ...HK2.c9, G.word(10)])},

  // Toán tư duy: hiện ở cả hai học kỳ. Cấp sau mở khi cấp trước đạt 2 sao.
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
  // Mỗi ngày: một bài theo sách (bài đầu tiên chưa được 2 sao) và một bài toán tư duy ở cấp cao nhất đã mở.
  daily: ({best, doneToday, semester}) => {
    const out: Suggest[] = [];
    const book = mathModules.filter((m) => m.semester === semester);
    const next = book.find((m) => (best.get(m.id) ?? 0) < 2 && !doneToday.has(`math:${m.id}`)) ?? book.find((m) => doneToday.has(`math:${m.id}`)) ?? book[book.length - 1];
    if (next) out.push({module: next, why: (best.get(next.id) ?? 0) < 2 ? 'Bài theo sách con chưa được 2 sao' : 'Ôn tổng hợp cho nhớ'});
    const lv = (best.get('td-2') ?? 0) >= 2 ? 3 : (best.get('td-1') ?? 0) >= 2 ? 2 : 1;
    out.push({module: byId(`td-${lv}`), why: `Toán tư duy cấp ${lv}`});
    return out;
  },
};
