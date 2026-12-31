/** Chọn câu cho phiếu in và đề tự tạo. Chạy hoàn toàn trên máy, dùng lại các bộ sinh đề của ba môn. */
import type {Module, Question, Subject} from './engine/types';
import {shuffle, sig} from './engine/util';

/** Bài có câu hỏi in ra giấy được (bỏ bài phải nghe, nói hoặc chạm vào tranh). */
export const sheetModules = (s: Subject, semester: 1 | 2): Module[] => s.modules.filter((m) => m.make && !m.view && m.id !== 'u4-scene' && (!m.semester || m.semester === semester));

/** Trên giấy không có tiếng đọc: bỏ câu phải nghe mới làm được. */
export function onPaper(q: Question): boolean {
  const v = q.visual;
  if (v.kind === 'listen' || v.kind === 'find' || v.kind === 'place' || /^Nghe /.test(q.ask)) return false;
  // "Có mấy …?" mà không vẽ gì (số 0) thì trên giấy trông như in thiếu hình.
  if (v.kind === 'count' && v.n === 0) return false;
  // "Điền s hay x?" mà không có tranh thì không biết là từ nào.
  if (/^Điền .+ hay /.test(q.ask)) return v.kind === 'text' && !!v.pic;
  return true;
}

/** n câu khác nhau, xoay vòng giữa các dạng bài để phiếu không bị một màu. */
export function pickQuestions(mods: Module[], n: number): Question[] {
  const byKind = new Map<string, Question[]>();
  const seen = new Set<string>();
  let have = 0;
  for (let round = 0; round < 6 && have < n * 3; round++)
    for (const q of shuffle(mods).flatMap((m) => m.make!())) {
      if (!onPaper(q) || seen.has(sig(q))) continue;
      seen.add(sig(q));
      const kind = q.input?.kind ?? q.visual.kind;
      byKind.set(kind, [...(byKind.get(kind) ?? []), q]);
      have++;
    }
  const out: Question[] = [];
  const piles = shuffle([...byKind.values()]);
  const read = new Set<string>();
  for (let i = 0; out.length < n && i < have; i++)
    for (const p of piles) {
      const q = p[i];
      if (!q || out.length >= n) continue;
      // Mỗi bài đọc chỉ in một lần.
      if (q.visual.kind === 'passage') {
        if (read.has(q.visual.title)) continue;
        read.add(q.visual.title);
      }
      out.push(q);
    }
  return out;
}
