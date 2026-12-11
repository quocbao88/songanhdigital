/**
 * So câu bé đọc (chữ Whisper nghe được) với câu mẫu, theo từng tiếng/từ.
 * Tiếng Việt so CÓ dấu (sai dấu là sai tiếng); tiếng Anh bỏ hoa thường, dấu câu, hiểu vài dạng viết tắt.
 */
import type {Lang} from './speech';

const EN_SAME: Record<string, string> = {"it's": 'it is', "i'm": 'i am', "you're": 'you are', "he's": 'he is', "she's": 'she is', "that's": 'that is', "what's": 'what is', "don't": 'do not', "can't": 'can not', cannot: 'can not', "isn't": 'is not', "they're": 'they are', "we're": 'we are', "let's": 'let us'};
const NUM_VI: Record<string, string> = {'0': 'không', '1': 'một', '2': 'hai', '3': 'ba', '4': 'bốn', '5': 'năm', '6': 'sáu', '7': 'bảy', '8': 'tám', '9': 'chín', '10': 'mười'};
const NUM_EN: Record<string, string> = {'1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten'};

export function tokens(text: string, lang: Lang): string[] {
  let t = text.normalize('NFC').toLowerCase().replace(/[’`]/g, "'");
  if (lang === 'en') for (const [a, b] of Object.entries(EN_SAME)) t = t.replace(new RegExp(`\\b${a}(?![\\w'])`, 'g'), b);
  // "oà/oá" và "òa/óa" là hai cách đặt dấu cùng một tiếng
  if (lang === 'vi') t = t.normalize('NFD').replace(/(o|u)([\u0300\u0301\u0303\u0309\u0323])(a|e|y)/gu, '$1$3$2').normalize('NFC');
  return t
    .replace(/[^\p{L}\p{N}'\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (lang === 'vi' ? (NUM_VI[w] ?? w) : (NUM_EN[w] ?? w)));
}

export type Mark = {word: string; ok: boolean};

/** Đánh dấu từng tiếng của câu mẫu: đọc được (ok) hay nghi sai. Dùng dãy con chung dài nhất để chịu được tiếng thừa/thiếu. */
export function compare(target: string, heard: string, lang: Lang): {marks: Mark[]; score: number} {
  const shown = target.split(/\s+/).filter(Boolean);
  const a = tokens(target, lang);
  const b = tokens(heard, lang);
  const n = a.length;
  const m = b.length;
  const L = Array.from({length: n + 1}, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ok = new Array<boolean>(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] === b[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  // Ghép lại theo chữ hiển thị (giữ dấu câu); số tiếng khớp nhau khi câu mẫu không có kí tự lạ.
  const marks: Mark[] = shown.length === n ? shown.map((w, i) => ({word: w, ok: ok[i]})) : a.map((w, i) => ({word: w, ok: ok[i]}));
  return {marks, score: n ? ok.filter(Boolean).length / n : 0};
}
