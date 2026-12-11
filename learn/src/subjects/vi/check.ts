/** Kiểm nội dung Tiếng Việt bằng mã (chạy qua scripts/check-content.mjs). */
import type {Question} from '../../engine/types';
import {composeQ, fillRime, hk1Read, hk2Gens, listenPick, orderQ, partQ, picWord, spellQ, toneQ, wordPic} from './gen';
import {TOPICS} from './hk2';
import {known, parse, words} from './sequence';

type Check = [string, () => unknown, ((n: string, q: unknown) => void) | undefined];

/** Mọi tiếng bé phải tự đọc đều dùng âm, vần, thanh đã học tới bài hi. */
function readableAt(hi: number, fail: (msg: string) => void, texts: string[]) {
  const k = known(hi);
  for (const t of texts)
    for (const w of words(t)) {
      const s = parse(w);
      if (!k.onsets.has(s.onset) || !k.rimes.has(s.rime) || !k.tones.has(s.tone)) fail(`"${w}" chưa học tới bài ${hi} (${s.onset}|${s.rime}|${s.tone})`);
    }
}

const READ_TEXT: Record<string, (q: Question) => string[]> = {
  listenPick: (q) => q.options.map((o) => o.text ?? ''),
  picWord: (q) => q.options.map((o) => o.text ?? ''),
  wordPic: (q) => [(q.visual as {text: string}).text],
  toneQ: (q) => [(q.visual as {text: string}).text],
  partQ: (q) => [(q.visual as {text: string}).text],
  composeQ: (q) => q.options.map((o) => o.text ?? ''),
  spellQ: () => [],
  fillRime: () => [],
  orderQ: (q) => (q.input?.kind === 'order' ? q.input.tokens : []),
};

export function checks(): Check[] {
  const out: Check[] = [];
  const gens = {listenPick, picWord, wordPic, toneQ, partQ, composeQ, spellQ, fillRime, orderQ};
  for (let lo = 1; lo <= 76; lo += 5) {
    const hi = lo + 4;
    for (const [name, g] of Object.entries(gens)) {
      out.push([
        `tiếng việt bài ${lo}–${hi} ${name}`,
        () => g(lo, hi) ?? {ask: 'bỏ qua', hint: '', visual: {kind: 'none'}, options: [{text: 'a'}, {text: 'b'}], answer: 0},
        (n, q) => {
          const qq = q as Question;
          if (qq.ask === 'bỏ qua') return;
          readableAt(hi, (m) => {
            throw new Error(`${n}: ${m}`);
          }, READ_TEXT[name](qq));
        },
      ]);
    }
    out.push([
      `tiếng việt đọc to bài ${lo}–${hi + 5}`,
      () => {
        const items = hk1Read(lo, Math.min(83, hi + 5));
        if (!items.length) throw new Error('không có mục đọc');
        readableAt(Math.min(83, hi + 5), (m) => {
          throw new Error(m);
        }, items.map((i) => i.text));
        return {ask: 'đọc to', hint: '', visual: {kind: 'none'}, options: [{text: 'a'}, {text: 'b'}], answer: 0};
      },
      undefined,
    ]);
  }
  for (const t of TOPICS) hk2Gens(t).forEach((g, i) => out.push([`tiếng việt chủ đề ${t.n}#${i}`, () => g() ?? {ask: 'bỏ qua', hint: '', visual: {kind: 'none'}, options: [{text: 'a'}, {text: 'b'}], answer: 0}, undefined]));
  return out;
}
