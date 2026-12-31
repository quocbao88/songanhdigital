/** Dạng bài Tiếng Anh nhiều thao tác: nối, xếp chữ, xếp nhóm, chọn nhiều, lật thẻ. Dùng chung cho hai học kỳ. */
import type {Input, Question} from '../../engine/types';
import {pick, shuffle} from '../../engine/util';
import {noun, type Word} from './data';

/** Từ có hình, bỏ từ trùng hình hoặc trùng chữ. */
const pics = (words: Word[]) => words.filter((w, i) => w.pic && words.findIndex((x) => x.pic === w.pic || noun(x) === noun(w)) === i);
const play = (ask: string, hint: string, input: Input): Question => ({ask, hint, visual: {kind: 'none'}, options: [], answer: -1, input});

/** Nối hình với từ. */
export const matchWords = (words: Word[]) => (): Question => {
  const list = shuffle(pics(words)).slice(0, 4);
  const right = list.map(noun);
  return play('Match the pictures and the words.', 'Nối hình với từ: kéo, hoặc chạm hai ô', {
    kind: 'match',
    left: list.map((w) => ({pic: w.pic})),
    right,
    show: shuffle(right.map((_, i) => i)),
    answer: list.map((w) => `${w.pic} ${noun(w)}`).join(', '),
  });
};

/** Nhìn hình, xếp chữ cái thành từ (từ 3 đến 5 chữ cái). */
export const buildWord = (words: Word[]) => (): Question => {
  const w = pick(pics(words).filter((x) => /^[a-z]{3,5}$/.test(noun(x))));
  return {ask: `Spell the word: ${noun(w)}`, hint: 'Nghe từ, rồi xếp các chữ cái', visual: {kind: 'word', text: '', pic: w.pic!}, options: [], answer: -1, reply: noun(w), input: {kind: 'order', tokens: [...noun(w)], join: ''}};
};

export type Kind = {name: string; words: Word[]};
/** Hai loại từ và các từ chỉ thuộc một loại. */
function two(kinds: Kind[]) {
  const [a, b] = shuffle(kinds).slice(0, 2);
  const only = (x: Kind, y: Kind) => shuffle(pics(x.words).filter((w) => !y.words.some((o) => noun(o) === noun(w) || o.pic === w.pic)));
  return {a, b, as: only(a, b), bs: only(b, a)};
}
const card = (w: Word) => `${w.pic} ${noun(w)}`;

/** Xếp từ vào hai nhóm. */
export const sortWords = (kinds: Kind[]) => (): Question => {
  const {a, b, as, bs} = two(kinds);
  const items = shuffle([...as.slice(0, 3).map((w) => ({text: card(w), g: 0})), ...bs.slice(0, 3).map((w) => ({text: card(w), g: 1}))]);
  const names = [a.name, b.name];
  return play(`${a.name} or ${b.name.toLowerCase()}?`, 'Xếp từng thẻ vào nhóm đúng', {
    kind: 'group',
    names,
    items,
    answer: names.map((n, g) => `${n}: ${items.filter((i) => i.g === g).map((i) => i.text).join(', ')}`).join('; '),
  });
};

/** Chọn mọi từ cùng loại. */
export const pickAll = (kinds: Kind[]) => (): Question => {
  const {a, as, bs} = two(kinds);
  const right = as.slice(0, pick([2, 3])).map(card);
  return play(`Find all the words in the group "${a.name}".`, 'Có nhiều đáp án đúng, con chọn cho đủ', {kind: 'multi', opts: shuffle([...right, ...bs.slice(0, 5 - right.length).map(card)]), right, answer: right.join(', ')});
};

/** Cặp thẻ hình và chữ cho trò lật thẻ. */
export const cardPairs = (words: Word[]) => (): [string, string][] => shuffle(pics(words)).slice(0, 6).map((w) => [w.pic!, noun(w)]);
