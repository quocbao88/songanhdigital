import * as D from './data';
import type {PlantPart, Word} from './data';
import * as S from './sceneData';

/* ---------- Kiểu câu hỏi ---------- */

export type Visual =
  | {kind: 'pics'; items: string[]; caption?: string}
  | {kind: 'count'; pic: string; n: number}
  | {kind: 'color'; hex: string}
  | {kind: 'scene'; item: string; base: string; pos: 'in' | 'on' | 'under'; n: number}
  | {kind: 'room'; name: string; items: string[]}
  | {kind: 'plant'; part: PlantPart}
  | {kind: 'math'; a: number; b: number; op: '+' | '-' | 'cmp'}
  | {kind: 'word'; text: string; pic?: string}
  | {kind: 'listen'}
  | {kind: 'none'}
  | {kind: 'photo'; src: string; alt: string}
  | {kind: 'find'; target: string; example?: string}
  | {kind: 'place'; demo: {item: S.Item; place: S.Place}; task: {item: S.Item; place: S.Place}};

export {pick, shuffle};

export type Option = {text?: string; pic?: string; img?: string};

export type Question = {
  /** Câu hỏi tiếng Anh, máy đọc to */
  ask: string;
  /** Hướng dẫn tiếng Việt cho bé (và bố mẹ) */
  hint: string;
  visual: Visual;
  options: Option[];
  answer: number;
  /** Câu trả lời đầy đủ, đọc to sau khi bé chọn đúng */
  reply?: string;
};

export type Module = {
  id: string;
  group: string;
  title: string;
  icon: string;
  /** Thẻ từ để học trước khi làm bài */
  words?: Word[];
  make?: () => Question[];
  speaking?: boolean;
  /** Thi thử nói với cô giáo */
  exam?: boolean;
};

/* ---------- Tiện ích ---------- */

const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Ghép đáp án đúng với vài đáp án sai (không trùng), rồi xáo trộn. */
function choices<T>(right: T, pool: T[], n: number, key: (t: T) => string): {items: T[]; answer: number} {
  const others = shuffle(pool.filter((p) => key(p) !== key(right)));
  const items = shuffle([right, ...others.slice(0, n - 1)]);
  return {items, answer: items.findIndex((i) => key(i) === key(right))};
}

/** Lặp generator tới đủ số câu, tránh trùng câu hỏi liên tiếp. */
function series(n: number, gens: (() => Question)[]): Question[] {
  const out: Question[] = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 20) {
    const q = pick(gens)();
    const key = q.ask + JSON.stringify(q.visual);
    if (out.some((o) => o.ask + JSON.stringify(o.visual) === key)) continue;
    out.push(q);
  }
  return out;
}

/* ---------- Dạng bài dùng chung cho từ vựng ---------- */

/** Nhìn hình, chọn từ đúng. */
const lookChoose = (words: Word[], ask = 'What is it?') => (): Question => {
  const withPic = words.filter((w) => w.pic);
  const right = pick(withPic);
  const {items, answer} = choices(right, withPic, 3, (w) => w.en);
  return {
    ask,
    hint: 'Nhìn hình, chọn từ đúng',
    visual: {kind: 'pics', items: [right.pic!]},
    options: items.map((w) => ({text: w.en})),
    answer,
    reply: ask === 'What is it?' ? `It's ${D.phrase(right)}.` : right.en,
  };
};

/** Nghe từ, chọn hình đúng. */
const listenChoose = (words: Word[]) => (): Question => {
  const withPic = words.filter((w) => w.pic);
  const right = pick(withPic);
  const {items, answer} = choices(right, withPic, 3, (w) => w.en);
  return {
    ask: D.noun(right),
    hint: 'Nghe và chọn hình đúng',
    visual: {kind: 'listen'},
    options: items.map((w) => ({pic: w.pic})),
    answer,
    reply: right.en,
  };
};

/* ---------- Unit 1 ---------- */

const howMany = (): Question => {
  const things = D.classroom.filter((w) => w.pic && !['classroom', 'paper', 'a student'].includes(w.en));
  const thing = pick(things);
  const n = 1 + Math.floor(Math.random() * 10);
  const name = n === 1 ? D.noun(thing) : `${D.noun(thing)}s`;
  const {items, answer} = choices(D.numbers[n - 1], D.numbers, 3, (w) => w.en);
  return {
    ask: `How many ${D.noun(thing)}s?`,
    hint: 'Đếm và chọn số đúng',
    visual: {kind: 'count', pic: thing.pic!, n},
    options: items.map((w) => ({text: cap(w.en)})),
    answer,
    reply: `${cap(D.numbers[n - 1].en)} ${name}.`,
  };
};

const whatColor = (): Question => {
  const right = pick(D.colors);
  const {items, answer} = choices(right, D.colors, 3, (c) => c.en);
  return {
    ask: 'What color is it?',
    hint: 'Đây là màu gì?',
    visual: {kind: 'color', hex: right.hex},
    options: items.map((c) => ({text: c.en})),
    answer,
    reply: `It's ${right.en}.`,
  };
};

const isIt = (): Question => {
  const things = D.classroom.filter((w) => w.pic && w.en.startsWith('a'));
  const shown = pick(things);
  const yes = Math.random() < 0.5;
  const asked = yes ? shown : pick(things.filter((w) => w.en !== shown.en));
  const options = ['Yes, it is.', "No, it isn't."];
  return {
    ask: `Is it ${asked.en}?`,
    hint: 'Đúng hay sai?',
    visual: {kind: 'pics', items: [shown.pic!]},
    options: options.map((text) => ({text})),
    answer: yes ? 0 : 1,
    reply: yes ? `Yes, it is. It's ${shown.en}.` : `No, it isn't. It's ${shown.en}.`,
  };
};

/* ---------- Unit 2 ---------- */

const picOf = (name: string) => D.world.find((w) => D.noun(w) === name)?.pic ?? '';

const whereIs = (): Question => {
  const s = pick(D.scenes);
  const many = Math.random() < 0.35;
  const item = many ? D.plural[s.item] : s.item;
  const base = s.base;
  const subject = many ? "They're" : "It's";
  const opts = (['in', 'on', 'under'] as const).map((p) => `${subject} ${p} the ${base}.`);
  return {
    ask: many ? `Where are the ${item}?` : `Where is the ${item}?`,
    hint: 'Ở trong (in), ở trên (on) hay ở dưới (under)?',
    visual: {kind: 'scene', item: picOf(s.item), base: base === 'sky' ? 'sky' : picOf(base), pos: s.pos, n: many ? 2 : 1},
    options: opts.map((text) => ({text})),
    answer: ['in', 'on', 'under'].indexOf(s.pos),
    reply: `${subject} ${s.pos} the ${base}.`,
  };
};

const itOrThey = (): Question => {
  const w = pick(D.world.filter((x) => D.plural[D.noun(x)]));
  const many = Math.random() < 0.5;
  const name = D.noun(w);
  const right = many ? `They're ${D.plural[name]}.` : `It's ${w.en}.`;
  const wrong = many ? `It's ${w.en}.` : `They're ${D.plural[name]}.`;
  const items = shuffle([right, wrong]);
  return {
    ask: many ? 'What are they?' : 'What is it?',
    hint: 'Một con/cái (It) hay nhiều (They)?',
    visual: {kind: 'pics', items: many ? [w.pic!, w.pic!, w.pic!] : [w.pic!]},
    options: items.map((text) => ({text})),
    answer: items.indexOf(right),
    reply: right,
  };
};

/* ---------- Unit 3 ---------- */

const whoIsHe = (): Question => {
  const p = pick(D.whoIs);
  const right = `${p.he ? "He's" : "She's"} my ${p.say}.`;
  const pool = D.whoIs.map((x) => `${x.he ? "He's" : "She's"} my ${x.say}.`);
  const {items, answer} = choices(right, pool, 3, (s) => s);
  return {
    ask: p.he ? "Who's he?" : "Who's she?",
    hint: 'Đây là ai?',
    visual: {kind: 'pics', items: [p.pic]},
    options: items.map((text) => ({text})),
    answer,
    reply: right,
  };
};

const howManySiblings = (): Question => {
  const sib = pick([
    {w: 'brother', pic: '👦'},
    {w: 'sister', pic: '👧'},
  ]);
  const n = 1 + Math.floor(Math.random() * 3);
  const say = (k: number) => `I have ${D.numbers[k - 1].en} ${sib.w}${k > 1 ? 's' : ''}.`;
  const items = shuffle([1, 2, 3]);
  return {
    ask: `How many ${sib.w}s do you have?`,
    hint: 'Đếm anh chị em trong hình',
    visual: {kind: 'count', pic: sib.pic, n},
    options: items.map((k) => ({text: say(k)})),
    answer: items.indexOf(n),
    reply: say(n),
  };
};

const whichAdjective = (): Question => {
  const [a, b] = pick(D.adjectivePairs);
  const target = Math.random() < 0.5 ? a : b;
  const wa = D.adjectives.find((w) => w.en === a)!;
  const wb = D.adjectives.find((w) => w.en === b)!;
  const items = shuffle([wa, wb]);
  return {
    ask: `Which one is ${target}?`,
    hint: `Chọn hình "${target}"`,
    visual: {kind: 'listen'},
    options: items.map((w) => ({pic: w.pic})),
    answer: items.findIndex((w) => w.en === target),
    reply: target,
  };
};

/* ---------- Unit 4 ---------- */

const PERSON = {he: '👦', she: '👧'};

const whatDoing = (): Question => {
  const d = pick(D.doings);
  const act = D.actions.find((a) => a.en === d.action)!;
  const subject = d.he ? "He's" : "She's";
  const {items, answer} = choices(act, D.actions, 3, (a) => a.en);
  return {
    ask: d.he ? "What's he doing?" : "What's she doing?",
    hint: 'Bạn ấy đang làm gì?',
    visual: {kind: 'pics', items: [d.he ? PERSON.he : PERSON.she, act.pic!]},
    options: items.map((a) => ({text: `${subject} ${a.en}.`})),
    answer,
    reply: `${subject} ${act.en}.`,
  };
};

const whereIsPerson = (): Question => {
  const d = pick(D.doings);
  const room = D.rooms.find((r) => D.noun(r) === d.room)!;
  const subject = d.he ? "He's" : "She's";
  const {items, answer} = choices(room, D.rooms, 3, (r) => r.en);
  return {
    ask: d.he ? 'Where is he?' : 'Where is she?',
    hint: 'Bạn ấy đang ở phòng nào?',
    visual: {kind: 'pics', items: [d.he ? PERSON.he : PERSON.she, room.pic!]},
    options: items.map((r) => ({text: `${subject} in the ${D.noun(r)}.`})),
    answer,
    reply: `${subject} in the ${d.room}.`,
  };
};

const isThere = (): Question => {
  const room = pick(Object.keys(D.roomContents).filter((r) => D.roomContents[r].length));
  const inside = D.roomContents[room];
  const yes = Math.random() < 0.5;
  const all = D.houseThings.map(D.noun);
  const thing = yes ? pick(inside) : pick(all.filter((t) => !inside.includes(t)));
  const pics = inside.map((t) => D.houseThings.find((w) => D.noun(w) === t)?.pic ?? '');
  return {
    ask: `Is there a ${thing} in the ${room}?`,
    hint: 'Trong phòng có đồ vật này không?',
    visual: {kind: 'room', name: room, items: pics},
    options: [{text: 'Yes, there is.'}, {text: "No, there isn't."}],
    answer: yes ? 0 : 1,
    reply: yes ? 'Yes, there is.' : "No, there isn't.",
  };
};

/* ---------- Speaking Part II: tranh phòng khách ---------- */

/** "Here is the clock. Where is the TV?": bé chạm vào đồ vật trong tranh. */
export const whereTap = (): Question => whereTapOf(pick(S.askable));
export const whereTapOf = (id: string): Question => {
  const t = S.spot(id);
  return {
    ask: `Here is the clock. Where is ${t.en}?`,
    hint: 'Nghe cô hỏi, rồi chạm vào đồ vật đó trong tranh',
    visual: {kind: 'find', target: t.id, example: 'clock'},
    options: [],
    answer: 0,
    reply: `Here is ${t.en}.`,
  };
};

/** "Which is the lamp/chair?": chọn đúng hình. */
export const whichIs = (): Question => {
  const it = pick<S.Item>(['lamp', 'chair']);
  const order = shuffle<S.Item>(['lamp', 'chair']);
  return {
    ask: `Which is ${S.items[it].en}?`,
    hint: 'Chọn đúng hình',
    visual: {kind: 'none'},
    options: order.map((o) => ({img: S.items[o].src})),
    answer: order.indexOf(it),
    reply: `This is ${S.items[it].en}.`,
  };
};

/** "I'm putting the chair next to the sofa. Now, you put the lamp on the table." */
export const placeIt = (): Question => {
  const all = Object.keys(S.places) as S.Place[];
  const item = pick<S.Item>(['lamp', 'chair']);
  const other: S.Item = item === 'lamp' ? 'chair' : 'lamp';
  const place = pick(all);
  const demoPlace = pick(all.filter((p) => p !== place));
  return {
    ask: `I'm putting ${S.items[other].en} ${demoPlace}. Now, you put ${S.items[item].en} ${place}.`,
    hint: 'Chọn đúng đồ vật, rồi chạm vào chỗ cô bảo đặt',
    visual: {kind: 'place', demo: {item: other, place: demoPlace}, task: {item, place}},
    options: [],
    answer: 0,
    reply: `${cap(S.items[item].en)} is ${place}.`,
  };
};

/* ---------- Phonics ---------- */

const whichSound = (): Question => {
  const g = pick(D.phonics);
  // Bỏ các từ chứa cả hai âm (moon, mountain, girl…) để không gây nhầm.
  const words = g.words.filter((w) => !(w.w.includes(g.pair[0]) && w.w.includes(g.pair[1])));
  const w = pick(words);
  return {
    ask: w.w,
    hint: `Từ này có âm "${g.pair[0]}" hay "${g.pair[1]}"?`,
    visual: {kind: 'word', text: w.w, pic: w.pic},
    options: g.pair.map((s) => ({text: s})),
    answer: g.pair.indexOf(w.s),
    reply: `${w.s}. ${w.w}.`,
  };
};

const whatsTheWord = (): Question => {
  const g = pick(D.phonics);
  const w = pick(g.words);
  const pool = D.phonics.flatMap((x) => x.words.map((y) => y.w));
  const {items, answer} = choices(w.w, [...new Set(pool)], 3, (s) => s);
  return {
    ask: w.w,
    hint: 'Nghe và chọn đúng từ',
    visual: {kind: 'listen'},
    options: items.map((text) => ({text})),
    answer,
    reply: w.w,
  };
};

/* ---------- Science ---------- */

const plantPart = (): Question => {
  const p = pick(D.plantParts);
  const {items, answer} = choices(p, D.plantParts, 3, (w) => w.en);
  return {
    ask: 'What is it?',
    hint: 'Phần được tô màu là gì?',
    visual: {kind: 'plant', part: p.part},
    options: items.map((w) => ({text: `It's ${w.en}.`})),
    answer,
    reply: `It's ${p.en}.`,
  };
};

const plantsNeed = (): Question => {
  const right = pick(D.plantNeeds);
  const wrong = shuffle(D.notNeeds).slice(0, 2);
  const items = shuffle([right, ...wrong]);
  return {
    ask: 'What do plants need?',
    hint: 'Cây cần gì để sống?',
    visual: {kind: 'pics', items: ['🌱']},
    options: items.map((w) => ({text: w.en, pic: w.pic})),
    answer: items.indexOf(right),
    reply: `Plants need ${right.en}.`,
  };
};

/* ---------- Maths ---------- */

const W = (n: number) => (n === 0 ? 'zero' : D.numbers[n - 1].en);

const compare = (): Question => {
  const a = 1 + Math.floor(Math.random() * 10);
  const b = Math.random() < 0.2 ? a : 1 + Math.floor(Math.random() * 10);
  const rel = a > b ? 'is greater than' : a < b ? 'is less than' : 'is equal to';
  const opts = ['is greater than', 'is less than', 'is equal to'];
  return {
    ask: `${cap(W(a))} … ${W(b)}`,
    hint: 'Lớn hơn, bé hơn hay bằng?',
    visual: {kind: 'math', a, b, op: 'cmp'},
    options: opts.map((text) => ({text})),
    answer: opts.indexOf(rel),
    reply: `${cap(W(a))} ${rel} ${W(b)}.`,
  };
};

const addSub = (): Question => {
  const plus = Math.random() < 0.5;
  let a: number;
  let b: number;
  if (plus) {
    a = 1 + Math.floor(Math.random() * 9);
    b = 1 + Math.floor(Math.random() * (10 - a));
  } else {
    a = 2 + Math.floor(Math.random() * 9);
    b = 1 + Math.floor(Math.random() * (a - 1));
  }
  const r = plus ? a + b : a - b;
  const pool = Array.from({length: 10}, (_, i) => i + 1);
  const {items, answer} = choices(r, pool, 3, String);
  const sentence = `${cap(W(a))} ${plus ? 'plus' : 'minus'} ${W(b)} equals`;
  return {
    ask: `${sentence} …?`,
    hint: plus ? 'Cộng lại bằng mấy?' : 'Bớt đi còn mấy?',
    visual: {kind: 'math', a, b, op: plus ? '+' : '-'},
    options: items.map((n) => ({text: W(n)})),
    answer,
    reply: `${sentence} ${W(r)}.`,
  };
};

/* ---------- Danh sách bài ---------- */

const N = 10;

export const modules: Module[] = [
  {id: 'u1-words', group: 'Unit 1 · My classroom', title: 'Đồ dùng lớp học', icon: '✏️', words: D.classroom, make: () => series(N, [lookChoose(D.classroom), listenChoose(D.classroom)])},
  {id: 'u1-numbers', group: 'Unit 1 · My classroom', title: 'Số đếm 1–10 · How many?', icon: '🔢', words: D.numbers, make: () => series(N, [howMany])},
  {id: 'u1-colors', group: 'Unit 1 · My classroom', title: 'Màu sắc · What color is it?', icon: '🎨', make: () => series(N, [whatColor])},
  {id: 'u1-isit', group: 'Unit 1 · My classroom', title: 'Is it a …? Yes / No', icon: '❓', make: () => series(N, [isIt])},
  {id: 'u2-words', group: 'Unit 2 · My world', title: 'Thế giới quanh em', icon: '🦋', words: D.world, make: () => series(N, [lookChoose(D.world), listenChoose(D.world)])},
  {id: 'u2-where', group: 'Unit 2 · My world', title: 'Where is …? in · on · under', icon: '📍', words: D.prepositions, make: () => series(N, [whereIs])},
  {id: 'u2-they', group: 'Unit 2 · My world', title: 'It’s … / They’re …', icon: '🐦', make: () => series(N, [itOrThey])},
  {id: 'u3-family', group: 'Unit 3 · My family', title: 'Gia đình', icon: '👨‍👩‍👧', words: D.family, make: () => series(N, [lookChoose(D.family, 'Who is it?'), listenChoose(D.family), whoIsHe])},
  {id: 'u3-adj', group: 'Unit 3 · My family', title: 'Tính từ · young, old, tall…', icon: '🦒', words: D.adjectives, make: () => series(N, [whichAdjective])},
  {id: 'u3-have', group: 'Unit 3 · My family', title: 'How many brothers?', icon: '👦', make: () => series(N, [howManySiblings, whoIsHe])},
  {id: 'u4-rooms', group: 'Unit 4 · My house', title: 'Các phòng trong nhà', icon: '🏠', words: [...D.rooms, ...D.houseThings.slice(0, 2)], make: () => series(N, [lookChoose(D.rooms), listenChoose(D.rooms), isThere])},
  {id: 'u4-doing', group: 'Unit 4 · My house', title: 'What’s he doing?', icon: '😴', words: D.actions, make: () => series(N, [whatDoing, whereIsPerson])},
  {id: 'phonics', group: 'Phonics', title: 'Âm p/b, t/d, s/z, m/n, f/v, g/l', icon: '🔤', make: () => series(N, [whichSound, whatsTheWord])},
  {id: 'science', group: 'Science · Maths', title: 'Thế giới thực vật', icon: '🌻', words: [...D.plants, ...D.plantParts, ...D.plantNeeds], make: () => series(N, [lookChoose(D.plants), plantPart, plantsNeed])},
  {id: 'maths', group: 'Science · Maths', title: 'So sánh, cộng, trừ trong 10', icon: '➕', make: () => series(N, [compare, addSub])},
  {id: 'speaking', group: 'Speaking', title: 'Luyện nói theo đề', icon: '🗣️', speaking: true},
  {id: 'u4-scene', group: 'Speaking', title: 'Part II · Tranh phòng khách', icon: '🛋️', make: () => series(N, [whereTap, whereTap, whichIs, placeIt])},
  {id: 'exam', group: 'Speaking', title: 'Thi thử nói với cô giáo · 5 phút', icon: '👩‍🏫', exam: true},
];
