/** Kiểm nội dung Tiếng Việt bằng mã (chạy qua scripts/check-content.mjs). */
import type {Question} from '../../engine/types';
import {composeQ, groupSound, matchPic, multiSound, picTrue, fillRime, hk1Read, hk2Gens, listenPick, orderQ, partQ, picWord, spellQ, toneQ, wordPic} from './gen';
import {isRight, rightText} from '../../engine/Answer';
import {picText} from '../../engine/util';
import {TOPICS} from './hk2';
import {EXAMS} from './huong';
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
  matchPic: (q) => (q.input?.kind === 'match' ? q.input.right : []),
  groupSound: (q) => (q.input?.kind === 'group' ? q.input.items.map((i) => i.text) : []),
  multiSound: (q) => (q.input?.kind === 'multi' ? q.input.opts : []),
  picTrue: (q) => [(q.visual as {text: string}).text],
};

/** Mọi chữ bé đọc trong một câu của đề thi Hương. */
function textsOf(q: Question): string[] {
  const v = q.visual;
  const inp = q.input;
  const out = [q.ask, q.reply ?? '', ...q.options.map((o) => o.text ?? '')];
  if (v.kind === 'text') out.push(v.text);
  if (v.kind === 'art') out.push(v.text ?? '');
  if (v.kind === 'passage') out.push(v.title, v.text);
  if (inp?.kind === 'multi') out.push(...inp.opts);
  if (inp?.kind === 'match') out.push(...inp.left.map((l) => l.text ?? ''), ...inp.right);
  if (inp?.kind === 'group') out.push(...inp.names, ...inp.items.map((i) => i.text));
  if (inp?.kind === 'cloze') out.push(...inp.parts, ...inp.blanks.flatMap((b) => b.opts));
  if (inp?.kind === 'order') out.push(inp.tokens.join(inp.join));
  if (inp?.kind === 'fill') out.push(rightText(q));
  // Vần, chữ cái trong ngoặc kép và lời giải về luật chính tả không phải là tiếng.
  return out.map((t) => t.replace(/"[^"]*"/g, ' ').replace(/Viết (k|gh|ngh)|viết (g|gh)(?= |:)|trước e, ê, i|viết c\./g, ' ').replace(/^vần \S+$/, 'vần'));
}

const hasRime = (text: string, rime: string) => words(text).some((w) => parse(w).rime === rime);

/** Đề thi Hương: chữ trong phạm vi đã học, đáp án đúng, và máy chấm đúng bài làm đúng. */
function huongCheck(n: string, x: unknown) {
  const q = x as Question;
  const inp = q.input;
  const bad = (m: string) => {
    throw new Error(`${n}: ${m}`);
  };
  readableAt(83, bad, textsOf(q));
  // Câu hỏi về vần: đáp án đúng có vần đó, đáp án sai thì không ("không có vần": ngược lại).
  const r = /có vần "(\S+)"/.exec(q.ask);
  if (r) {
    const want = !q.ask.includes('không có vần');
    const list = inp?.kind === 'multi' ? inp.opts.map((t) => ({t, ok: inp.right.includes(t)})) : q.options.map((o, k) => ({t: o.text!, ok: k === q.answer}));
    for (const {t, ok} of list) if (hasRime(t, r[1]) !== (ok === want)) bad(`"${t}" và vần ${r[1]} không khớp đáp án`);
  }
  // Hình đứng cạnh chữ của đáp án thì bé khỏi cần đọc.
  const shown = [...q.options, ...(inp?.kind === 'multi' ? inp.opts : inp?.kind === 'group' ? inp.items.map((i) => i.text) : inp?.kind === 'match' ? inp.right : []).map(picText)];
  if (shown.some((o) => o.pic && o.text)) bad('hình cạnh đáp án làm lộ đáp án');
  switch (inp?.kind) {
    case undefined:
      if (q.options.length !== 4) bad('không đủ 4 lựa chọn');
      break;
    case 'multi':
      if (inp.opts.length !== 5 || new Set(inp.opts).size !== 5) bad('không đủ 5 lựa chọn');
      if (!isRight(q, inp.right.map((t) => inp.opts.indexOf(t))) || isRight(q, [0, 1, 2, 3, 4])) bad('chấm sai');
      break;
    case 'match':
      if (new Set(inp.right).size !== inp.right.length || [...inp.show].sort().join() !== inp.right.map((_, i) => i).join()) bad('cặp trùng hoặc thiếu');
      if (!isRight(q, inp.right.map((_, i) => i)) || isRight(q, inp.right.map((_, i) => (i + 1) % inp.right.length))) bad('chấm sai');
      break;
    case 'group':
      for (const {text, g} of inp.items) if (inp.names[g].startsWith('vần ') && !hasRime(text, inp.names[g].slice(4))) bad(`"${text}" không thuộc ${inp.names[g]}`);
      if (!isRight(q, inp.items.map((i) => i.g)) || isRight(q, inp.items.map(() => 0))) bad('chấm sai');
      break;
    case 'cloze':
      if (inp.parts.length !== inp.blanks.length + 1 || inp.blanks.some((b) => new Set(b.opts).size !== 3)) bad('chỗ trống sai');
      if (!isRight(q, inp.blanks.map((b) => b.answer))) bad('chấm sai');
      break;
    case 'order':
      if (inp.pics && inp.tokens.some((t) => !picText(t).pic || !picText(t).text)) bad('ô thiếu hình hoặc thiếu tên gọi');
      if (/chữ cái/.test(q.ask) && !inp.tokens.map((t) => picText(t).text!).every((t, i, all) => !i || all[i - 1].localeCompare(t, 'vi') < 0)) bad('sai thứ tự bảng chữ cái');
      if (!isRight(q, inp.tokens.map((_, i) => i)) || isRight(q, inp.tokens.map((_, i) => i).reverse())) bad('chấm sai');
      break;
    case 'fill': {
      // Các phím phải ghép ra được đáp án.
      let rest = inp.answer;
      while (rest) {
        const k = [...inp.keys!].sort((a, b) => b.length - a.length).find((x) => rest.startsWith(x));
        if (!k) return bad(`phím không đủ để viết "${inp.answer}"`);
        rest = rest.slice(k.length);
      }
      if (!isRight(q, [inp.answer]) || isRight(q, [])) bad('chấm sai');
    }
  }
}

/** Tiếng xếp nhóm, chọn nhiều phải có đúng âm đầu hoặc vần ghi trên đề. */
function soundCheck(n: string, q: Question) {
  const has = (w: string, label: string) => {
    const [, what, part] = /(vần|âm đầu) "?([^"]+)"?$/.exec(label)!;
    return parse(w)[what === 'vần' ? 'rime' : 'onset'] === part;
  };
  const inp = q.input;
  const bad = (w: string) => {
    throw new Error(`${n}: "${w}" xếp sai nhóm`);
  };
  if (inp?.kind === 'group') for (const {text, g} of inp.items) if (!has(text, inp.names[g]) || has(text, inp.names[1 - g])) bad(text);
  if (inp?.kind === 'multi') for (const w of inp.opts) if (has(w, q.ask) !== inp.right.includes(w)) bad(w);
}

export function checks(): Check[] {
  const out: Check[] = [];
  const gens = {listenPick, picWord, wordPic, toneQ, partQ, composeQ, spellQ, fillRime, orderQ, matchPic, groupSound, multiSound, picTrue};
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
          soundCheck(n, qq);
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
  EXAMS.forEach((list, e) => {
    if (list.length !== 30) throw new Error(`đề Hương ${e + 1} có ${list.length} câu`);
    list.forEach((g, i) => out.push([`đề Hương ${e + 1} câu ${i + 1}`, g, huongCheck]));
  });
  for (const t of TOPICS) hk2Gens(t).forEach((g, i) => out.push([`tiếng việt chủ đề ${t.n}#${i}`, () => g() ?? {ask: 'bỏ qua', hint: '', visual: {kind: 'none'}, options: [{text: 'a'}, {text: 'b'}], answer: 0}, undefined]));
  return out;
}
