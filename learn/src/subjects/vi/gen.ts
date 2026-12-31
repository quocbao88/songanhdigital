/** Sinh bài tập Tiếng Việt. Học kỳ I theo bài âm, vần đã học; học kỳ II theo chủ đề. Đáp án do mã tính. */
import type {Input, Question, ReadItem} from '../../engine/types';
import {choices, pick, shuffle} from '../../engine/util';
import {compose, known, LESSONS, parse, words as wordsOf, type Lesson, type Tone} from './sequence';
import {RIME_PAIRS, SPELL, TOPICS, type Topic} from './hk2';
import {SENTENCES, WORDS, type WordItem} from './words';

const TONE_NAME: Record<Tone, string> = {ngang: 'không dấu', huyền: 'dấu huyền', sắc: 'dấu sắc', hỏi: 'dấu hỏi', ngã: 'dấu ngã', nặng: 'dấu nặng'};
const TONE_MARK: Record<Tone, string> = {ngang: '(a)', huyền: '(à)', sắc: '(á)', hỏi: '(ả)', ngã: '(ã)', nặng: '(ạ)'};

const vi = (q: Omit<Question, 'lang'>): Question => ({...q, lang: 'vi'});
const single = (w: string) => !w.includes(' ');

/** Từ dùng được tới bài hi; ưu tiên từ có âm/vần mới trong các bài [lo, hi]. */
function pool(lo: number, hi: number, f: (w: WordItem) => boolean = () => true) {
  const all = WORDS.filter((w) => w.n <= hi && f(w));
  const fresh = all.filter((w) => w.n >= lo);
  return {all, fresh};
}
function target(lo: number, hi: number, f?: (w: WordItem) => boolean): WordItem | null {
  const {all, fresh} = pool(lo, hi, f);
  if (!all.length) return null;
  return fresh.length && Math.random() < 0.75 ? pick(fresh) : pick(all);
}
/** Từ gần giống (cùng vần hoặc cùng âm đầu) để làm đáp án nhiễu. */
function similar(t: WordItem, hi: number): string[] {
  const s = parse(t.w);
  const rest = WORDS.filter((w) => w.n <= hi && w.w !== t.w && single(w.w) === single(t.w));
  const close = rest.filter((w) => {
    if (!single(w.w)) return false;
    const p = parse(w.w);
    return p.rime === s.rime || p.onset === s.onset;
  });
  return shuffle([...shuffle(close).slice(0, 4), ...shuffle(rest).slice(0, 4)]).map((w) => w.w);
}

/** Một bài tập không có từ hợp lệ thì lùi về bài tập nghe chọn chữ. */
type Gen = (lo: number, hi: number) => Question | null;

/* Nghe cô đọc, chọn chữ đúng */
export const listenPick: Gen = (lo, hi) => {
  const t = target(lo, hi);
  if (!t) return null;
  const {items, answer} = choices(t.w, similar(t, hi), 3, (x) => x);
  if (items.length < 2) return null;
  return vi({ask: 'Nghe cô đọc, chọn chữ đúng', speech: `Chọn chữ: ${t.w}`, hint: 'Bấm 🔊 để nghe lại', visual: {kind: 'listen'}, options: items.map((x) => ({text: x})), answer, reply: t.w});
};

/* Nhìn tranh, chọn từ */
export const picWord: Gen = (lo, hi) => {
  const t = target(lo, hi, (w) => !!w.pic);
  if (!t) return null;
  const others = similar(t, hi);
  const {items, answer} = choices(t.w, others, 3, (x) => x);
  if (items.length < 2) return null;
  return vi({ask: 'Tranh vẽ gì? Chọn chữ đúng', hint: 'Nhìn tranh, đọc từng chữ', visual: {kind: 'pics', items: [t.pic!]}, options: items.map((x) => ({text: x})), answer, reply: t.w});
};

/* Đọc chữ, chọn tranh */
export const wordPic: Gen = (lo, hi) => {
  const t = target(lo, hi, (w) => !!w.pic);
  if (!t) return null;
  const pics = WORDS.filter((w) => w.pic && w.n <= hi && w.pic !== t.pic && w.w !== t.w);
  const {items, answer} = choices(t, pics, 3, (w) => w.pic!);
  if (items.length < 2) return null;
  return vi({ask: `Đọc chữ rồi chọn tranh đúng`, speech: 'Đọc chữ rồi chọn tranh đúng', hint: 'Tự đọc trước, rồi mới bấm 🔊', visual: {kind: 'text', text: t.w, big: true}, options: items.map((w) => ({pic: w.pic})), answer, reply: t.w});
};

/* Tiếng này có dấu gì? */
export const toneQ: Gen = (lo, hi) => {
  const k = known(hi);
  if (k.tones.size < 2) return null;
  const t = target(lo, hi, (w) => single(w.w));
  if (!t) return null;
  const tone = parse(t.w).tone;
  const opts = [...k.tones];
  const {items, answer} = choices(tone, opts, Math.min(4, opts.length), (x) => x);
  return vi({ask: `Tiếng "${t.w}" có dấu gì?`, speech: `Tiếng ${t.w} có dấu gì?`, hint: 'Nhìn kĩ phía trên hoặc dưới chữ', visual: {kind: 'text', text: t.w, big: true}, options: items.map((x) => ({text: `${TONE_NAME[x]} ${TONE_MARK[x]}`.trim()})), answer, reply: `Tiếng ${t.w} có ${TONE_NAME[tone]}.`});
};

/* Âm đầu (trước bài 31) hoặc vần (từ bài 31) */
export const partQ: Gen = (lo, hi) => {
  const k = known(hi);
  const useRime = hi >= 31;
  const t = target(lo, hi, (w) => single(w.w) && (useRime ? parse(w.w).rime.length >= 2 : parse(w.w).onset !== ''));
  if (!t) return null;
  const s = parse(t.w);
  const right = useRime ? s.rime : s.onset;
  const pool = useRime ? [...k.rimes].filter((r) => r.length >= 2) : [...k.onsets].filter(Boolean);
  // Ưu tiên nhiễu cùng chữ đầu (an/ăn/ân…)
  const close = pool.filter((x) => x !== right && x[0] === right[0]);
  const {items, answer} = choices(right, [...shuffle(close).slice(0, 2), ...shuffle(pool)], 3, (x) => x);
  if (items.length < 2) return null;
  const what = useRime ? 'vần' : 'âm đầu';
  return vi({ask: `Tiếng "${t.w}" có ${what} gì?`, speech: `Tiếng ${t.w} có ${what} gì?`, hint: useRime ? 'Che âm đầu và dấu, đọc phần còn lại' : 'Âm đầu đứng trước vần', visual: {kind: 'text', text: t.w, big: true, pic: t.pic}, options: items.map((x) => ({text: x})), answer, reply: `Tiếng ${t.w} có ${what} ${right}.`});
};

/** Âm đầu + vần viết đúng luật chính tả (c/k, g/gh, ng/ngh, qu, gi) và tách ngược lại đúng như cũ. */
function spelledOk(onset: string, rime: string): boolean {
  const front = /^[eêi]/.test(rime);
  if (['c', 'g', 'ng'].includes(onset) && front) return false;
  if (['k', 'gh', 'ngh'].includes(onset) && !front) return false;
  if (onset === 'qu' && /^[uo]/.test(rime)) return false;
  if (onset === 'gi' && rime.startsWith('i')) return false;
  const p = parse(compose(onset, rime, 'ngang'));
  return p.onset === onset && p.rime === rime;
}

/* Ghép âm đầu + vần + thanh */
export const composeQ: Gen = (lo, hi) => {
  const k = known(hi);
  const t = target(lo, hi, (w) => single(w.w) && parse(w.w).onset !== '');
  if (!t) return null;
  const s = parse(t.w);
  const right = compose(s.onset, s.rime, s.tone);
  const wrong = new Set<string>();
  // Vần kết thúc bằng p, t, c, ch chỉ đi với dấu sắc, dấu nặng
  const stop = /(p|t|c|ch)$/.test(s.rime);
  for (const tn of k.tones) if (tn !== s.tone && (!stop || tn === 'sắc' || tn === 'nặng')) wrong.add(compose(s.onset, s.rime, tn));
  for (const o of shuffle([...k.onsets].filter((o) => o && o !== s.onset && spelledOk(o, s.rime))).slice(0, 2)) wrong.add(compose(o, s.rime, s.tone));
  const {items, answer} = choices(right, shuffle([...wrong]), 3, (x) => x);
  const parts = s.tone === 'ngang' ? `${s.onset} + ${s.rime}` : `${s.onset} + ${s.rime} + ${TONE_NAME[s.tone]}`;
  return vi({ask: `Ghép: ${parts}`, speech: `Ghép ${parts.split(' + ').join(', ')}. Được tiếng gì?`, hint: 'Đọc âm đầu, nối vần, rồi thêm dấu', visual: {kind: 'text', text: parts}, options: items.map((x) => ({text: x})), answer, reply: `${parts} thành ${right}.`});
};

/* Chính tả c/k, g/gh, ng/ngh (khi đã học đủ hai chữ của cặp) */
export const spellQ: Gen = (_lo, hi) => {
  const k = known(hi);
  const pairs = SPELL.filter((p) => p.rule && k.onsets.has(p.pair[0]) && k.onsets.has(p.pair[1]));
  if (!pairs.length) return null;
  const p = pick(pairs);
  const ws = p.words.filter((w) => wordsOf(w.w).every((x) => k.rimes.has(parse(x).rime)) && k.tones.has(parse(w.w).tone));
  if (!ws.length) return null;
  return spellOf(p, pick(ws));
};
function spellOf(p: (typeof SPELL)[number], w: {w: string; pic?: string}): Question {
  const s = parse(w.w);
  const right = s.onset;
  const rest = w.w.slice(right.length);
  const items = [...p.pair];
  return vi({
    ask: `Điền ${p.pair[0]} hay ${p.pair[1]}?`,
    speech: `Điền ${p.pair[0]} hay ${p.pair[1]} vào tiếng ${w.w}?`,
    hint: p.rule ?? 'Đọc to tiếng đó rồi chọn',
    visual: {kind: 'text', text: `…${rest}`, pic: w.pic, big: true},
    options: items.map((x) => ({text: x})),
    answer: items.indexOf(right),
    reply: `${w.w}: viết ${right}.${p.rule ? ' ' + p.rule : ''}`,
  });
}

/* Chọn vần đúng cho tranh (từ bài 31) */
export const fillRime: Gen = (lo, hi) => {
  if (hi < 31) return null;
  const k = known(hi);
  const t = target(lo, hi, (w) => single(w.w) && !!w.pic && parse(w.w).rime.length >= 2);
  if (!t) return null;
  const s = parse(t.w);
  const right = compose('', s.rime, s.tone);
  const rimes = [...k.rimes].filter((r) => r.length >= 2 && r !== s.rime);
  const close = rimes.filter((r) => r[0] === s.rime[0] || r.slice(-1) === s.rime.slice(-1));
  const {items, answer} = choices(right, [...shuffle(close).slice(0, 3), ...shuffle(rimes)].map((r) => compose('', r, s.tone)), 3, (x) => x);
  return vi({ask: 'Chọn vần đúng cho tranh', speech: `Tranh vẽ ${t.w}. Chọn vần đúng.`, hint: 'Nói tên tranh thật chậm, nghe phần vần', visual: {kind: 'text', text: `${s.onset}…`, pic: t.pic, big: true}, options: items.map((x) => ({text: x})), answer, reply: t.w});
};

/* Xếp các tiếng thành câu */
export const orderQ: Gen = (lo, hi) => {
  const ok = SENTENCES.filter((s) => s.n <= hi);
  if (!ok.length) return null;
  const fresh = ok.filter((s) => s.n >= lo);
  const s = fresh.length && Math.random() < 0.7 ? pick(fresh) : pick(ok);
  return orderOf(s.s);
};
export function orderOf(sentence: string): Question {
  const tokens = sentence.replace(/[.!?]$/, '').split(/\s+/);
  return vi({ask: 'Xếp các tiếng thành câu', speech: sentence, hint: 'Bấm 🔊 nghe câu, rồi chạm theo thứ tự', visual: {kind: 'none'}, options: [], answer: -1, input: {kind: 'order', tokens, join: ' '}, reply: sentence});
}

/* ---------- Dạng nhiều thao tác: nối, xếp nhóm, chọn nhiều, đúng sai ---------- */
const play = (ask: string, hint: string, input: Input): Question => vi({ask, hint, visual: {kind: 'none'}, options: [], answer: -1, input});

/** Các từ có tranh khác nhau, ưu tiên từ mới học. */
export function picWords(lo: number, hi: number, n: number): WordItem[] {
  const {all, fresh} = pool(lo, hi, (w) => !!w.pic);
  const out: WordItem[] = [];
  for (const w of [...shuffle(fresh), ...shuffle(all)]) if (out.length < n && !out.some((x) => x.pic === w.pic || x.w === w.w)) out.push(w);
  return out;
}

/* Nối tranh với chữ */
export const matchPic: Gen = (lo, hi) => {
  const list = picWords(lo, hi, 4);
  if (list.length < 3) return null;
  return play('Nối tranh với chữ đúng', 'Kéo từ tranh sang chữ, hoặc chạm hai ô', {
    kind: 'match',
    left: list.map((w) => ({pic: w.pic})),
    right: list.map((w) => w.w),
    show: shuffle(list.map((_, i) => i)),
    answer: list.map((w) => `${w.pic} ${w.w}`).join(', '),
  });
};

/** Hai âm đầu (trước bài 31) hoặc hai vần, mỗi bên có ít nhất hai tiếng. */
function twoSounds(lo: number, hi: number) {
  const rime = hi >= 31;
  const part = (w: WordItem) => (rime ? parse(w.w).rime : parse(w.w).onset);
  const {all, fresh} = pool(lo, hi, (w) => single(w.w) && (rime ? part(w).length >= 2 : part(w) !== ''));
  const by = new Map<string, string[]>();
  for (const w of all) by.set(part(w), [...(by.get(part(w)) ?? []), w.w]);
  const ok = [...by.keys()].filter((k) => by.get(k)!.length >= 2);
  const news = ok.filter((k) => fresh.some((w) => part(w) === k));
  const a = pick(news.length ? news : ok);
  const others = ok.filter((k) => k !== a);
  if (!a || !others.length) return null;
  // Vần gần giống thì mới phải đọc kĩ.
  const close = others.filter((k) => k[0] === a[0]);
  const b = pick(close.length ? close : others);
  return {what: rime ? 'vần' : 'âm đầu', a, b, as: shuffle(by.get(a)!).slice(0, 3), bs: shuffle(by.get(b)!).slice(0, 3)};
}

/* Xếp tiếng vào hai nhóm theo âm đầu hoặc vần */
export const groupSound: Gen = (lo, hi) => {
  const s = twoSounds(lo, hi);
  if (!s) return null;
  const items = shuffle([...s.as.map((text) => ({text, g: 0})), ...s.bs.map((text) => ({text, g: 1}))]);
  return play('Xếp các tiếng vào đúng nhóm', 'Kéo từng tiếng vào nhóm, hoặc chạm tiếng rồi chạm tên nhóm', {
    kind: 'group',
    names: [`${s.what} ${s.a}`, `${s.what} ${s.b}`],
    items,
    answer: `${s.what} ${s.a}: ${s.as.join(', ')}; ${s.what} ${s.b}: ${s.bs.join(', ')}`,
  });
};

/* Chọn mọi tiếng có âm đầu hoặc vần cho trước */
export const multiSound: Gen = (lo, hi) => {
  const s = twoSounds(lo, hi);
  return s && play(`Chọn mọi tiếng có ${s.what} "${s.a}"`, 'Có nhiều đáp án đúng, con chọn cho đủ', {kind: 'multi', opts: shuffle([...s.as, ...s.bs]), right: s.as, answer: s.as.join(', ')});
};

/* Tranh và chữ có đúng với nhau không? */
export const picTrue: Gen = (lo, hi) => {
  const t = target(lo, hi, (w) => !!w.pic);
  if (!t) return null;
  const near = similar(t, hi).filter((w) => WORDS.every((x) => x.w !== w || x.pic !== t.pic));
  const right = !near.length || Math.random() < 0.5;
  return vi({ask: 'Chữ có đúng với tranh không?', speech: 'Con đọc chữ, rồi xem có đúng với tranh không?', hint: 'Tự đọc chữ trước, rồi nhìn tranh', visual: {kind: 'text', text: right ? t.w : near[0], big: true, pic: t.pic}, options: [{text: '👍 Đúng'}, {text: '👎 Sai'}], answer: right ? 0 : 1, reply: `Tranh vẽ ${t.w}.`});
};

export const HK1_GENS: Gen[] = [listenPick, picWord, wordPic, toneQ, partQ, composeQ, spellQ, fillRime, orderQ, matchPic, groupSound, multiSound, picTrue];

/** n câu cho các bài [lo, hi]; dạng nào không đủ từ thì bỏ qua. */
export function hk1Set(lo: number, hi: number, n: number, gens: Gen[] = HK1_GENS): Question[] {
  const out: Question[] = [];
  const seen = new Set<string>();
  for (let guard = 0; out.length < n && guard < n * 40; guard++) {
    const q = pick(gens)(lo, hi) ?? listenPick(lo, hi);
    if (!q) break;
    const sig = q.ask + JSON.stringify(q.visual) + (q.speech ?? '');
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(q);
  }
  return out;
}

/** Bài mới trong khoảng [lo, hi] (bỏ bài ôn tập) để đặt tên bài luyện. */
export const newIn = (lo: number, hi: number): Lesson[] => LESSONS.filter((l) => l.n >= lo && l.n <= hi && !l.review);

/* ---------- Học kỳ II ---------- */

const ALL_RIMES = TOPICS.flatMap((t) => t.rimes);

/* Tiếng nào có vần X? */
export const rimeFind = (t: Topic) => (): Question | null => {
  if (!t.rimes.length) return null;
  const r = pick(t.rimes);
  const others = ALL_RIMES.filter((x) => x.rime !== r.rime).map((x) => x.w);
  const {items, answer} = choices(r.w, others, 3, (x) => x);
  return vi({ask: `Từ nào có vần ${r.rime}?`, speech: `Từ nào có vần ${r.rime}?`, hint: 'Đọc từng từ, tìm vần giống chữ trên bảng', visual: {kind: 'text', text: r.rime, big: true}, options: items.map((x) => ({text: x})), answer, reply: r.w});
};

/* Nghe đọc từ có vần khó, chọn đúng */
export const rimeListen = (t: Topic) => (): Question | null => {
  if (!t.rimes.length) return null;
  const r = pick(t.rimes);
  const others = ALL_RIMES.filter((x) => x.w !== r.w).map((x) => x.w);
  const {items, answer} = choices(r.w, others, 3, (x) => x);
  return vi({ask: 'Nghe cô đọc, chọn từ đúng', speech: `Chọn từ: ${r.w}`, hint: 'Bấm 🔊 để nghe lại', visual: r.pic ? {kind: 'pics', items: [r.pic]} : {kind: 'listen'}, options: items.map((x) => ({text: x})), answer, reply: r.w});
};

/* Tiếng nào cùng vần với tiếng cho trước? */
export const sameRime = (): Question | null => {
  const ones = WORDS.filter((w) => single(w.w));
  for (let i = 0; i < 20; i++) {
    const a = pick(ones);
    const ra = parse(a.w).rime;
    const mates = ones.filter((w) => w.w !== a.w && parse(w.w).rime === ra && parse(w.w).onset !== parse(a.w).onset);
    if (!mates.length) continue;
    const b = pick(mates);
    const wrong = ones.filter((w) => parse(w.w).rime !== ra).map((w) => w.w);
    const {items, answer} = choices(b.w, wrong, 3, (x) => x);
    return vi({ask: `Tiếng nào cùng vần với "${a.w}"?`, speech: `Tiếng nào cùng vần với tiếng ${a.w}?`, hint: 'Hai tiếng cùng vần thì phần cuối đọc giống nhau', visual: {kind: 'text', text: a.w, big: true}, options: items.map((x) => ({text: x})), answer, reply: `${a.w} và ${b.w} cùng vần ${ra}.`});
  }
  return null;
};

/* Chọn chữ phù hợp (s/x, tr/ch, l/n, r/d, c/k, g/gh, ng/ngh) */
export const spellAny = (): Question => {
  const p = pick(SPELL);
  return spellOf(p, pick(p.words));
};

/* Điền vần ai/ay, an/ang… */
export const rimePair = (): Question => {
  const p = pick(RIME_PAIRS);
  const w = pick(p.words);
  const s = parse(w.w);
  const items = p.pair.map((r) => compose('', r, s.tone));
  return vi({ask: `Điền ${p.pair[0]} hay ${p.pair[1]}?`, speech: `Điền vần ${p.pair[0]} hay ${p.pair[1]} vào tiếng ${w.w}?`, hint: 'Đọc to tiếng đó, nghe kĩ phần cuối', visual: {kind: 'text', text: `${s.onset}…`, pic: w.pic, big: true}, options: items.map((x) => ({text: x})), answer: p.pair.indexOf(w.rime), reply: w.w});
};

/* Đọc hiểu: đoạn văn và một câu hỏi */
export const readAsk = (t: Topic) => (): Question => {
  const p = pick(t.passages);
  const a = pick(p.asks);
  const {items, answer} = choices(a.right, a.wrong, 3, (x) => x);
  return vi({ask: a.q, hint: 'Đọc bài rồi trả lời. Bấm 🔊 để nghe câu hỏi', visual: {kind: 'passage', title: p.title, text: p.text}, options: items.map((x) => ({text: x})), answer, reply: a.right});
};

/* Đọc bài rồi xét câu trả lời đúng hay sai */
export const readTrue = (t: Topic) => (): Question => {
  const p = pick(t.passages);
  const a = pick(p.asks);
  const right = Math.random() < 0.5;
  const said = right ? a.right : pick(a.wrong);
  return vi({ask: `${a.q} Bạn trả lời: "${said}". Đúng hay sai?`, hint: 'Tìm câu trả lời trong bài', visual: {kind: 'passage', title: p.title, text: p.text}, options: [{text: '👍 Đúng'}, {text: '👎 Sai'}], answer: right ? 0 : 1, reply: a.right});
};

/* Chọn từ ngữ hoàn thiện câu */
export const fillWord = (t: Topic) => (): Question => {
  const f = pick(t.fills);
  const {items, answer} = choices(f.right, f.wrong, 3, (x) => x);
  const text = `${f.before} … ${f.after}`.trim();
  return vi({ask: 'Chọn từ ngữ hợp với chỗ trống', speech: `${f.before}, chỗ trống, ${f.after}. Chọn từ ngữ hợp với chỗ trống.`, hint: 'Đặt từng từ vào chỗ trống rồi đọc cả câu', visual: {kind: 'text', text}, options: items.map((x) => ({text: x})), answer, reply: `${f.before} ${f.right} ${f.after}`.replace(/\s+([.,!?])/g, '$1')});
};

/* Xếp từ thành câu, lấy câu ngắn trong bài đọc */
export const orderTopic = (t: Topic) => (): Question => {
  const sents = t.passages.flatMap((p) => p.text.split(/(?<=[.!?])\s+/)).filter((s) => !/["“:]/.test(s) && s.split(/\s+/).length >= 3 && s.split(/\s+/).length <= 7);
  return orderOf(pick(sents));
};

export const hk2Gens = (t: Topic): (() => Question | null)[] => [readAsk(t), readAsk(t), readTrue(t), fillWord(t), orderTopic(t), rimeFind(t), rimeListen(t), sameRime, spellAny, rimePair, () => groupSound(31, 83)];

export function setOf(n: number, gens: (() => Question | null)[]): Question[] {
  const out: Question[] = [];
  const seen = new Set<string>();
  for (let guard = 0; out.length < n && guard < n * 40; guard++) {
    const q = pick(gens)();
    if (!q) continue;
    const sig = q.ask + JSON.stringify(q.visual) + (q.speech ?? '') + JSON.stringify(q.options);
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(q);
  }
  return out;
}

/** Câu ôn tập cho một từ bé đọc chưa đúng: nghe rồi chọn đúng chữ. */
export function listenOf(w: string, hi: number): Question {
  const item = WORDS.find((x) => x.w === w) ?? {w, n: hi};
  const {items, answer} = choices(w, similar(item, Math.max(hi, item.n)), 3, (x) => x);
  return vi({ask: 'Nghe cô đọc, chọn chữ đúng', speech: `Chọn chữ: ${w}`, hint: 'Bấm 🔊 để nghe lại', visual: {kind: 'listen'}, options: items.map((x) => ({text: x})), answer, reply: w});
}

/** Mục luyện đọc to cho các bài [lo, hi]: vài từ mới và vài câu. */
export function hk1Read(lo: number, hi: number): ReadItem[] {
  const {all, fresh} = pool(lo, hi);
  const ws = shuffle(fresh.length >= 4 ? fresh : all).slice(0, 4);
  const ss = SENTENCES.filter((s) => s.n <= hi);
  const sfresh = ss.filter((s) => s.n >= lo);
  const sents = shuffle(sfresh.length >= 2 ? sfresh : ss).slice(0, ws.length < 4 ? 4 : 3);
  return [
    ...ws.map((w): ReadItem => ({text: w.w, kind: 'word', pic: w.pic, review: listenOf(w.w, hi)})),
    ...sents.map((s): ReadItem => ({text: s.s, kind: 'sentence', review: orderOf(s.s)})),
  ];
}

/** Luyện đọc to học kỳ II: từng đoạn của bài đọc trong chủ đề, kèm vài từ có vần khó. */
export function hk2Read(t: Topic): ReadItem[] {
  const words = shuffle(t.rimes).slice(0, 3).map((r): ReadItem => ({text: r.w, kind: 'word', pic: r.pic}));
  const paras = t.passages.flatMap((p) => p.text.split('\n').map((text, k): ReadItem => ({text, kind: 'para', title: k === 0 ? p.title : undefined})));
  return [...words, ...paras];
}
