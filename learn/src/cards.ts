import type {Question} from './engine/types';
import type {Card} from './progress';
import {subjectById} from './subjects';

/** Câu hỏi lưu trong thẻ ôn; dữ liệu hỏng thì bỏ qua. */
export function parseCard(c: Card): Question | null {
  try {
    const q = JSON.parse(c.q ?? 'null') as Question | null;
    if (!q || typeof q.ask !== 'string' || !Array.isArray(q.options)) return null;
    return {...q, key: c.key, lang: q.lang ?? subjectById(c.subject).lang};
  } catch {
    return null;
  }
}
