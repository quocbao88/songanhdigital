import {readAloud} from '../../engine/ReadAloud';
import type {Module, Subject, Suggest} from '../../engine/types';
import {groupSound, hk1Read, hk1Set, hk2Gens, hk2Read, matchPic, multiSound, newIn, picWords, readTrue, rimeFind, rimeListen, rimePair, sameRime, setOf, spellAny, readAsk, fillWord, orderTopic} from './gen';
import {Memory} from '../../engine/Memory';
import {mockExam} from '../../engine/MockExam';
import {viGuides} from './guide';
import {TOPICS} from './hk2';
import {EXAMS} from './huong';
import {HuongExam} from './HuongExam';

/** Học vần (tập một): mỗi 5 bài một bài luyện (sách có bài ôn tập sau mỗi 4 bài mới), mỗi 10 bài một lần luyện đọc to. */
const hk1: Module[] = [];
for (let g = 1; g <= 80; g += 10) {
  const group = `Học vần · Bài ${g}–${g + 9}`;
  for (const lo of [g, g + 5]) {
    const hi = lo + 4;
    const news = newIn(lo, hi).map((l) => l.title);
    hk1.push({id: `v${lo}`, semester: 1, group, title: `Bài ${lo}–${hi} · ${news.join(', ')}`, icon: lo < 31 ? '🔤' : '🎵', make: () => hk1Set(lo, hi, 10)});
  }
  hk1.push({id: `r${g}`, semester: 1, group, title: `Luyện đọc to · Bài ${g}–${g + 9}`, icon: '🎤', view: 'read', read: () => hk1Read(g, g + 9)});
}
hk1.push(
  {id: 'v81', semester: 1, group: 'Ôn tập học kỳ I · Bài 81–83', title: 'Ôn tập âm, vần cả học kỳ', icon: '🏁', make: () => hk1Set(31, 83, 15)},
  {id: 'r81', semester: 1, group: 'Ôn tập học kỳ I · Bài 81–83', title: 'Luyện đọc to cả học kỳ', icon: '🎤', view: 'read', read: () => hk1Read(31, 83)},
);

/** Đọc hiểu (tập hai): mỗi chủ đề có đọc hiểu, vần và chính tả, luyện đọc to. */
const hk2: Module[] = TOPICS.flatMap((t): Module[] => {
  const group = `Chủ đề ${t.n} · ${t.name}`;
  return [
    {id: `c${t.n}-doc`, semester: 2, group, title: 'Đọc hiểu và hoàn thiện câu', icon: t.icon, make: () => setOf(8, [readAsk(t), readAsk(t), readAsk(t), readTrue(t), fillWord(t), orderTopic(t)])},
    {id: `c${t.n}-van`, semester: 2, group, title: t.rimes.length ? `Vần ${t.rimes.map((r) => r.rime).filter((r, i, a) => a.indexOf(r) === i).join(', ')} · Chính tả` : 'Tiếng cùng vần · Chính tả', icon: '✏️', make: () => setOf(8, [rimeFind(t), rimeListen(t), sameRime, spellAny, rimePair, () => groupSound(31, 83), () => multiSound(31, 83), () => matchPic(31, 83)])},
    {id: `c${t.n}-to`, semester: 2, group, title: 'Luyện đọc to', icon: '🎤', view: 'read', read: () => hk2Read(t)},
  ];
});
hk2.push({id: 'c9-on', semester: 2, group: 'Ôn tập cuối năm', title: 'Ôn tập tổng hợp', icon: '🏆', make: () => setOf(15, TOPICS.flatMap(hk2Gens))});

const thi: Module[] = [
  {id: 'thi-1', semester: 1, group: 'Đề thi thử cuối học kỳ I', title: 'Đề thi thử Tiếng Việt cuối học kỳ I', icon: '📝', view: 'mock', minutes: 30, make: () => hk1Set(1, 83, 10)},
  {id: 'thi-2', semester: 2, group: 'Đề thi thử cuối học kỳ II', title: 'Đề thi thử Tiếng Việt cuối học kỳ II', icon: '📝', view: 'mock', minutes: 35, make: () => setOf(10, TOPICS.flatMap(hk2Gens))},
];

/** Luyện vòng thi Hương (đầu tháng 1): để trên cùng học kỳ I cho dễ thấy. */
const huong: Module[] = EXAMS.map((list, i) => ({
  id: `huong-${i + 1}`,
  semester: 1,
  group: 'Luyện thi Trạng Nguyên Tiếng Việt · Vòng thi Hương',
  title: `Đề luyện thi Hương số ${i + 1}`,
  icon: '🏮',
  view: 'huong',
  minutes: 30,
  make: () => list.map((g) => g()),
}));

/** Lật thẻ tranh và chữ, chia theo số bài đã học. */
const the = (id: string, lo: number, hi: number, title: string): Module => ({id, group: 'Trò chơi', title, icon: '🃏', view: 'memory', pairs: () => picWords(lo, hi, 6).map((w) => [w.pic!, w.w])});
const games: Module[] = [the('the-1', 1, 30, 'Lật thẻ: tranh và chữ · Bài 1–30'), the('the-2', 31, 83, 'Lật thẻ: tranh và chữ · Bài 31–83')];

export const viModules = [...huong, ...hk1, ...hk2, ...thi, ...games];

export const vietnamese: Subject = {
  id: 'vi',
  name: 'Tiếng Việt',
  icon: '📖',
  lang: 'vi',
  intro: 'Theo Tiếng Việt 1 bộ Kết nối tri thức với cuộc sống: học vần ở học kỳ I (bài 1–83), đọc hiểu theo 8 chủ đề ở học kỳ II. Bé chỉ gặp âm, vần đã học. Bài đọc do trang tự soạn theo chủ đề sách.',
  modules: viModules,
  views: {read: readAloud('vi'), mock: mockExam('vi', 'vi'), huong: HuongExam, memory: Memory},
  guides: viGuides,
  // Mỗi ngày: bài luyện đầu tiên chưa được 2 sao và bài đọc to cùng nhóm.
  daily: ({best, doneToday, semester}) => {
    const list = viModules.filter((m) => m.semester === semester);
    const quiz = list.filter((m) => m.make && !m.view);
    const next = quiz.find((m) => (best.get(m.id) ?? 0) < 2 && !doneToday.has(`vi:${m.id}`)) ?? quiz.find((m) => doneToday.has(`vi:${m.id}`)) ?? quiz[quiz.length - 1];
    const out: Suggest[] = [];
    if (next) out.push({module: next, why: (best.get(next.id) ?? 0) < 2 ? 'Bài theo sách con chưa được 2 sao' : 'Ôn lại cho nhớ'});
    const read = list.find((m) => m.view === 'read' && m.group === next?.group);
    if (read) out.push({module: read, why: 'Đọc to cho bố mẹ nghe'});
    return out;
  },
};
