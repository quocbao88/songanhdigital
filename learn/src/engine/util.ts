/** Tiện ích sinh đề dùng chung. */
import type {Option, Question} from './types';

export const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

export const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

/** Số nguyên ngẫu nhiên trong [a, b]. */
export const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

/** Ghép đáp án đúng với vài đáp án sai (không trùng), rồi xáo trộn. */
export function choices<T>(right: T, pool: T[], n: number, key: (t: T) => string): {items: T[]; answer: number} {
  const seen = new Set([key(right)]);
  const others: T[] = [];
  for (const p of shuffle(pool)) {
    if (seen.has(key(p))) continue;
    seen.add(key(p));
    others.push(p);
  }
  const items = shuffle([right, ...others.slice(0, n - 1)]);
  return {items, answer: items.findIndex((i) => key(i) === key(right))};
}

/** Chọn số đúng trong vài số gần đó. */
export function numChoices(right: number, n = 3, min = 0, max = 100): {items: number[]; answer: number} {
  const pool: number[] = [];
  for (let d = 1; pool.length < 12 && d < 30; d++) for (const v of [right - d, right + d]) if (v >= min && v <= max) pool.push(v);
  return choices(right, pool.slice(0, Math.max(n + 2, 4)), n, String);
}

/** "🐟 cá" → tranh và chữ; chỉ có tranh thì không có chữ. */
export function picText(s: string): Option {
  const [first, ...rest] = s.split(' ');
  return /\p{Extended_Pictographic}/u.test(first) ? {pic: first, ...(rest.length ? {text: rest.join(' ')} : {})} : {text: s};
}

export const sig = (q: Question) => q.ask + JSON.stringify(q.visual) + JSON.stringify(q.input ?? '') + JSON.stringify(q.options);

/** Lặp các bộ sinh đề tới đủ số câu, tránh trùng câu. */
export function series(n: number, gens: (() => Question)[]): Question[] {
  const out: Question[] = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 30) {
    const q = pick(gens)();
    if (out.some((o) => sig(o) === sig(q))) continue;
    out.push(q);
  }
  return out;
}

/** Băm ngắn (FNV-1a 32 bit), làm khóa ôn tập ổn định từ nội dung câu hỏi. */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Khóa ôn tập của một câu: môn, bài, và băm nội dung (không phụ thuộc thứ tự đáp án đã xáo). */
export function qKey(subject: string, module: string, q: Question): string {
  if (q.key) return q.key;
  const opts = q.options.map((o) => o.text ?? o.pic ?? o.img ?? '').sort();
  const right = q.answer >= 0 ? JSON.stringify(q.options[q.answer]) : '';
  return `${subject}:${module}:${hash(q.ask + JSON.stringify(q.visual) + JSON.stringify(q.input ?? '') + opts.join('|') + right)}`;
}
