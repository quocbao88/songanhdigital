/** Bài học kỳ II: Our World 1, Unit 5–9. Câu hỏi sinh tự động, câu mẫu do mình viết. */
import * as D from './data';
import * as H from './data2';
import type {Thing} from './data2';
import {tipsFor} from './tips';
import {choices, pick, series, shuffle} from '../../engine/util';
import type {Module, Question, ReadItem} from '../../engine/types';
import {buildWord, cardPairs, matchWords, pickAll, sortWords} from './mix';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const noun = D.noun;
const IRREG: Record<string, string> = {foot: 'feet', sheep: 'sheep', fish: 'fish', dress: 'dresses', mouth: 'mouths', 'T-shirt': 'T-shirts'};
/** Số nhiều: hat → hats, dress → dresses, sheep → sheep. */
export const plural = (w: Thing) => (w.pl ? noun(w) : (IRREG[noun(w)] ?? noun(w) + 's'));
const withPic = <T extends {pic?: string}>(ws: T[]) => ws.filter((w) => w.pic);
const pron = () => pick(['he', 'she'] as const);

/** Nghe từ, chọn hình (ask có thể là câu lệnh như "Touch your nose!"). */
export const hearPick = (words: Thing[], say: (w: Thing) => string = noun) => (): Question => hearPickOf(pick(withPic(words)), words, say);
export function hearPickOf(right: Thing, words: Thing[], say: (w: Thing) => string = noun): Question {
  const {items, answer} = choices(right, withPic(words), 3, (w) => w.en);
  return {ask: say(right), hint: 'Nghe và chọn hình đúng', visual: {kind: 'listen'}, options: items.map((w) => ({pic: w.pic})), answer, reply: say(right)};
}

/** Nhìn hình: What's this? / What are these? */
const whatThis = (words: Thing[]) => (): Question => {
  const right = pick(withPic(words));
  const {items, answer} = choices(right, withPic(words).filter((w) => !!w.pl === !!right.pl), 3, (w) => w.en);
  const ask = right.pl ? 'What are these?' : 'What’s this?';
  return {
    ask,
    hint: 'Nhìn hình, chọn từ đúng',
    visual: {kind: 'pics', items: [right.pic!]},
    options: items.map((w) => ({text: w.en})),
    answer,
    reply: right.pl ? `They’re ${right.en}.` : `It’s ${right.en}.`,
  };
};

/* ---------- Unit 5 ---------- */
const wearing = (): Question => {
  const p = pron();
  const right = pick(withPic(H.clothes));
  const {items, answer} = choices(right, withPic(H.clothes), 3, (w) => w.en);
  const He = cap(p);
  return {
    ask: `What’s ${p} wearing?`,
    hint: `Bạn ${p === 'he' ? 'trai' : 'gái'} đang mặc gì?`,
    visual: {kind: 'pics', items: [H.PERSON[p], right.pic!]},
    options: items.map((w) => ({text: `${He}’s wearing ${w.en}.`})),
    answer,
    reply: `${He}’s wearing ${right.en}.`,
  };
};

/** Một cái hay nhiều cái: It's a hat. / They're hats. */
const oneOrMany = (words: Thing[]) => (): Question => {
  const right = pick(withPic(words).filter((w) => !w.pl && /^an? /.test(w.en)));
  const n = pick([1, 1, 2, 3]);
  const other = pick(withPic(words).filter((w) => w.en !== right.en && !w.pl && /^an? /.test(w.en)));
  const say = (w: Thing, many: boolean) => (many ? `They’re ${plural(w)}.` : `It’s ${w.en}.`);
  const opts = shuffle([say(right, n > 1), say(right, n === 1), say(other, n > 1)]);
  return {
    ask: n > 1 ? 'What are these?' : 'What’s this?',
    hint: n > 1 ? 'Nhiều cái: They’re …s' : 'Một cái: It’s a …',
    visual: n > 1 ? {kind: 'count', pic: right.pic!, n} : {kind: 'pics', items: [right.pic!]},
    options: opts.map((text) => ({text})),
    answer: opts.indexOf(say(right, n > 1)),
    reply: say(right, n > 1),
  };
};

/* ---------- Unit 6 ---------- */
const wants = (): Question => {
  const p = pron();
  const He = cap(p);
  const right = pick(withPic(H.toys));
  const other = pick(withPic(H.toys).filter((w) => w.en !== right.en));
  const good = `${He} wants ${right.en}.`;
  const opts = shuffle([good, `${He} want ${right.en}.`, `${He} wants ${other.en}.`]);
  return {
    ask: `What does ${p} want?`,
    hint: `Bạn ${p === 'he' ? 'trai' : 'gái'} muốn gì? (he/she wants)`,
    visual: {kind: 'pics', items: [H.PERSON[p], '💭', right.pic!]},
    options: opts.map((text) => ({text})),
    answer: opts.indexOf(good),
    reply: good,
  };
};

/* ---------- Unit 7 ---------- */
const BODY_N: Record<string, number> = {eye: 2, ear: 2, nose: 1, mouth: 1, hand: 2, leg: 2, arm: 2};
const howManyBody = (): Question => {
  const part = pick(H.body.filter((w) => noun(w) in BODY_N));
  const n = BODY_N[noun(part)];
  const {items, answer} = choices(D.numbers[n - 1], D.numbers.slice(0, 4), 3, (w) => w.en);
  const pl = n > 1 ? plural(part) : noun(part);
  return {
    ask: `How many ${plural(part)} do you have?`,
    hint: 'Con có mấy …?',
    visual: {kind: 'count', pic: part.pic!, n},
    options: items.map((w) => ({text: cap(w.en)})),
    answer,
    reply: `I have ${D.numbers[n - 1].en} ${pl}.`,
  };
};
const touch = hearPick(H.body, (w) => `Touch your ${noun(w)}!`);
const canDo = (): Question => {
  const p = pick(['he', 'she', 'I'] as const);
  const right = pick(H.moves);
  const {items, answer} = choices(right, H.moves, 3, (w) => w.en);
  const who = p === 'I' ? 'I' : cap(p);
  return {
    ask: p === 'I' ? 'What can you do?' : `What can ${p} do?`,
    hint: 'Nhìn hình: làm được gì? (can + …)',
    visual: {kind: 'pics', items: p === 'I' ? [right.pic!] : [H.PERSON[p], right.pic!]},
    options: items.map((w) => ({text: `${who} can ${w.en}.`})),
    answer,
    reply: `${who} can ${right.en}.`,
  };
};

/* ---------- Unit 8 ---------- */
const doesLike = (): Question => {
  const p = pron();
  const He = cap(p);
  const f = pick(withPic([...H.food, ...H.drinks]));
  const yes = Math.random() < 0.5;
  const what = /^an? /.test(f.en) ? plural(f) : noun(f);
  const good = yes ? `Yes, ${p} does.` : `No, ${p} doesn’t.`;
  const opts = shuffle([`Yes, ${p} does.`, `No, ${p} doesn’t.`, `Yes, ${p} is.`]);
  return {
    ask: `Does ${p} like ${what}?`,
    hint: `Bạn ${p === 'he' ? 'trai' : 'gái'} có thích không? 😋 thích, 😖 không thích`,
    visual: {kind: 'pics', items: [H.PERSON[p], f.pic!, yes ? '😋' : '😖']},
    options: opts.map((text) => ({text})),
    answer: opts.indexOf(good),
    reply: yes ? `Yes, ${p} does. ${He} likes ${what}.` : `No, ${p} doesn’t. ${He} doesn’t like ${what}.`,
  };
};
const AAN: Thing[] = [...H.food, ...H.toys, ...H.animals].filter((w) => w.pic && /^an? /.test(w.en));
const aOrAn = (): Question => {
  const right = pick(Math.random() < 0.5 ? AAN.filter((w) => w.en.startsWith('an ')) : AAN);
  const n = noun(right);
  const opts = shuffle([`a ${n}`, `an ${n}`]);
  return {
    ask: 'A or an?',
    hint: 'Trước a, e, i, o, u dùng "an": an apple, an egg',
    visual: {kind: 'pics', items: [right.pic!]},
    options: opts.map((text) => ({text})),
    answer: opts.indexOf(right.en),
    reply: right.en,
  };
};
const iLike = (): Question => {
  const all = withPic([...H.food, ...H.drinks]);
  const right = pick(all);
  const {items, answer} = choices(right, all, 3, (w) => w.en);
  const what = (w: Thing) => (/^an? /.test(w.en) ? plural(w) : noun(w));
  return {
    ask: 'What do you like?',
    hint: 'Con thích món gì? (I like …)',
    visual: {kind: 'pics', items: ['😋', right.pic!]},
    options: items.map((w) => ({text: `I like ${what(w)}.`})),
    answer,
    reply: `I like ${what(right)}.`,
  };
};

/* ---------- Unit 9 ---------- */
/** Cảnh gợi ý hành động (emoji con vật không tự thể hiện đang làm gì). */
const SCENE: Record<string, string> = {swim: '🌊', fly: '☁️', climb: '🌳', run: '💨'};
const theyDoing = (): Question => {
  const pairs = H.animals.filter((a) => a.pic).flatMap((a) => (H.animalCan[noun(a)]?.yes ?? []).filter((v) => SCENE[v]).map((v) => ({a, v})));
  const {a, v} = pick(pairs);
  const acts = Object.keys(SCENE);
  const {items, answer} = choices(v, acts, 3, (x) => x);
  return {
    ask: `What are the ${plural(a)} doing?`,
    hint: 'Nhìn tranh: các con vật đang làm gì? (They’re …ing)',
    visual: {kind: 'pics', items: [a.pic!, a.pic!, SCENE[v]]},
    options: items.map((x) => ({text: `They’re ${H.ing(x)}.`})),
    answer,
    reply: `They’re ${H.ing(v)}.`,
  };
};
const canAnimal = (): Question => {
  const a = pick(H.animals.filter((x) => x.pic && H.animalCan[noun(x)]?.no.length));
  const facts = H.animalCan[noun(a)];
  const yes = Math.random() < 0.5;
  const v = pick(yes ? facts.yes : facts.no);
  const good = yes ? 'Yes, it can.' : 'No, it can’t.';
  const opts = ['Yes, it can.', 'No, it can’t.'];
  return {
    ask: `Can ${a.en} ${v}?`,
    hint: `Con vật này có ${H.moves.find((m) => m.en === v)?.vi ?? H.animalActions.find((m) => m.en === v)?.vi ?? v} được không?`,
    visual: {kind: 'pics', items: [a.pic!]},
    options: opts.map((text) => ({text})),
    answer: opts.indexOf(good),
    reply: yes ? `Yes, it can. ${cap(plural(a))} can ${v}.` : `No, it can’t.`,
  };
};

/* ---------- Âm đầu (phonics tạm theo từ vựng học kỳ II) ---------- */
const PH_WORDS: Thing[] = withPic([...H.clothes, ...H.toys, ...H.body, ...H.food, ...H.animals]).filter((w) => !/^(ch|sh|th|wh)/.test(noun(w)));
const firstLetter = (): Question => {
  const right = pick(PH_WORDS);
  const l = noun(right)[0].toLowerCase();
  const letters = [...new Set(PH_WORDS.map((w) => noun(w)[0].toLowerCase()))];
  const {items, answer} = choices(l, letters, 3, (x) => x);
  return {
    ask: noun(right),
    hint: 'Nghe từ, chọn chữ cái đầu tiên',
    visual: {kind: 'listen'},
    options: items.map((x) => ({text: `${x.toUpperCase()} ${x}`})),
    answer,
    reply: `${noun(right)} – ${l}`,
  };
};

/* ---------- Nhại theo cô ---------- */
const SAY: Record<number, string[]> = {
  5: ['I’m wearing a red hat.', 'She’s wearing a pink dress.', 'He’s wearing blue pants.', 'What’s that? It’s a jacket.', 'What are those? They’re socks.'],
  6: ['I want a kite.', 'He wants a robot.', 'She wants a teddy bear.', 'What’s this? It’s a puzzle.', 'What are these? They’re cars.'],
  7: ['This is my nose.', 'Touch your head.', 'I can jump.', 'I can run and walk.', 'My arms are strong.', 'Her hair is long.'],
  8: ['I like bananas.', 'I don’t like soup.', 'Do you like rice? Yes, I do.', 'I like milk.', 'I want an apple, please.'],
  9: ['The ducks are swimming.', 'The frogs are jumping.', 'I want to see the horses.', 'Can a turtle swim? Yes, it can.', 'The goats are climbing.'],
};
const UNIT_WORDS: Record<number, Thing[]> = {5: H.clothes, 6: H.toys, 7: H.body, 8: [...H.food, ...H.drinks], 9: H.animals};
export const sayItems = (u: number) => (): ReadItem[] => {
  const ws = shuffle(withPic(UNIT_WORDS[u])).slice(0, 4);
  const words: ReadItem[] = ws.map((w) => ({text: noun(w), kind: 'word', pic: w.pic, tip: tipsFor(noun(w)), review: hearPickOf(w, UNIT_WORDS[u])}));
  const sents: ReadItem[] = shuffle(SAY[u])
    .slice(0, 3)
    .map((t) => ({text: t, kind: 'sentence', tip: tipsFor(t)}));
  return [...words, ...sents];
};

/* ---------- Danh sách bài ---------- */
const N = 10;
const U = {5: 'Unit 5 · Cool Clothes', 6: 'Unit 6 · My Toys', 7: 'Unit 7 · My Body', 8: 'Unit 8 · I Like Food', 9: 'Unit 9 · Animal Friends'};
const say = (u: 5 | 6 | 7 | 8 | 9, icon: string): Module => ({id: `u${u}-say`, group: U[u], title: 'Nhại theo cô · nói từ và câu', icon, view: 'read', read: sayItems(u), semester: 2});

const KINDS = [
  {name: 'Clothes', words: H.clothes},
  {name: 'Toys', words: H.toys},
  {name: 'Animals', words: H.animals},
  {name: 'Food', words: H.food},
  {name: 'Drinks', words: H.drinks},
];
const ALL = KINDS.flatMap((k) => k.words);

export const modules2: Module[] = [
  {id: 'u5-words', group: U[5], title: 'Quần áo · clothes', icon: '👕', words: H.clothes, make: () => series(N, [whatThis(H.clothes), hearPick(H.clothes), matchWords(H.clothes), buildWord(H.clothes)])},
  {id: 'u5-wear', group: U[5], title: 'What’s she wearing?', icon: '👗', make: () => series(N, [wearing, oneOrMany(H.clothes)])},
  say(5, '🎤'),
  {id: 'u6-words', group: U[6], title: 'Đồ chơi · toys', icon: '🧸', words: H.toys, make: () => series(N, [whatThis(H.toys), hearPick(H.toys), matchWords(H.toys), buildWord(H.toys)])},
  {id: 'u6-want', group: U[6], title: 'What does he want? · this / these', icon: '🪁', make: () => series(N, [wants, oneOrMany(H.toys)])},
  say(6, '🎤'),
  {id: 'u7-words', group: U[7], title: 'Cơ thể · Touch your nose!', icon: '👃', words: [...H.body, ...H.moves, ...H.bodyAdj], make: () => series(N, [touch, howManyBody, matchWords(H.body), buildWord(H.body)])},
  {id: 'u7-can', group: U[7], title: 'I can jump · can', icon: '🤸', words: H.moves, make: () => series(N, [canDo])},
  say(7, '🎤'),
  {id: 'u8-words', group: U[8], title: 'Đồ ăn, đồ uống · food', icon: '🍎', words: [...H.food, ...H.drinks], make: () => series(N, [whatThis([...H.food, ...H.drinks]), hearPick([...H.food, ...H.drinks]), aOrAn, matchWords(H.food), buildWord([...H.food, ...H.drinks]), sortWords(KINDS.slice(3, 5))])},
  {id: 'u8-like', group: U[8], title: 'Do you like …? Yes, I do', icon: '😋', make: () => series(N, [doesLike, iLike])},
  say(8, '🎤'),
  {id: 'u9-words', group: U[9], title: 'Con vật · animals', icon: '🐄', words: [...H.animals, ...H.animalActions], make: () => series(N, [whatThis(H.animals), hearPick(H.animals), matchWords(H.animals), buildWord(H.animals)])},
  {id: 'u9-doing', group: U[9], title: 'They’re swimming · Can it fly?', icon: '🦆', make: () => series(N, [theyDoing, canAnimal])},
  say(9, '🎤'),
  {id: 'hk2-phonics', group: 'Phonics · Ôn tập', title: 'Âm đầu của từ mới', icon: '🔤', make: () => series(N, [firstLetter])},
  {id: 'on-56', group: 'Phonics · Ôn tập', title: 'Ôn Unit 5–6', icon: '🔁', make: () => series(12, [wearing, oneOrMany(H.clothes), wants, whatThis(H.toys), hearPick(H.clothes)])},
  {id: 'on-79', group: 'Phonics · Ôn tập', title: 'Ôn Unit 7–9', icon: '🔁', make: () => series(12, [touch, canDo, doesLike, aOrAn, theyDoing, canAnimal])},
  {id: 'mix-2', group: 'Trò chơi từ vựng', title: 'Nối, xếp chữ, xếp nhóm · Unit 5–9', icon: '🧩', make: () => series(8, [matchWords(ALL), matchWords(ALL), buildWord(ALL), buildWord(ALL), sortWords(KINDS), sortWords(KINDS), pickAll(KINDS)])},
  {id: 'the-2', group: 'Trò chơi từ vựng', title: 'Lật thẻ: hình và từ · Unit 5–9', icon: '🃏', view: 'memory', pairs: cardPairs(ALL)},
].map((m) => ({...m, semester: 2 as const}));

