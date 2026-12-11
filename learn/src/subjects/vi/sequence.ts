/**
 * Thứ tự bài học âm, vần: Tiếng Việt 1 tập một, bộ Kết nối tri thức với cuộc sống.
 * Đã đối chiếu với mục lục sách (bài 1–83). Chỉ dùng danh sách âm, vần và tên bài; bài tập, từ, câu là trang tự soạn.
 *
 * Bé chỉ gặp chữ đã học: mỗi tiếng được tách thành âm đầu + vần + thanh, và chỉ dùng khi đủ cả ba đã học.
 */

export type Tone = 'ngang' | 'huyền' | 'sắc' | 'hỏi' | 'ngã' | 'nặng';
export type Lesson = {n: number; title: string; onsets?: string[]; rimes?: string[]; tones?: Tone[]; review?: boolean};

/** Chữ cái ghi nguyên âm đứng một mình làm vần (a, e, ê…), học như "âm". */
const V = (s: string) => s.split(' ');

export const LESSONS: Lesson[] = [
  {n: 1, title: 'A a', rimes: V('a')},
  {n: 2, title: 'B b, dấu huyền', onsets: V('b'), tones: ['huyền']},
  {n: 3, title: 'C c, dấu sắc', onsets: V('c'), tones: ['sắc']},
  {n: 4, title: 'E e, Ê ê', rimes: V('e ê')},
  {n: 5, title: 'Ôn tập và kể chuyện', review: true},
  {n: 6, title: 'O o, dấu hỏi', rimes: V('o'), tones: ['hỏi']},
  {n: 7, title: 'Ô ô, dấu nặng', rimes: V('ô'), tones: ['nặng']},
  {n: 8, title: 'D d, Đ đ', onsets: V('d đ')},
  {n: 9, title: 'Ơ ơ, dấu ngã', rimes: V('ơ'), tones: ['ngã']},
  {n: 10, title: 'Ôn tập và kể chuyện', review: true},
  {n: 11, title: 'I i, K k', rimes: V('i'), onsets: V('k')},
  {n: 12, title: 'H h, L l', onsets: V('h l')},
  {n: 13, title: 'U u, Ư ư', rimes: V('u ư')},
  {n: 14, title: 'Ch ch, Kh kh', onsets: V('ch kh')},
  {n: 15, title: 'Ôn tập và kể chuyện', review: true},
  {n: 16, title: 'M m, N n', onsets: V('m n')},
  {n: 17, title: 'G g, Gi gi', onsets: V('g gi')},
  {n: 18, title: 'Gh gh, Nh nh', onsets: V('gh nh')},
  {n: 19, title: 'Ng ng, Ngh ngh', onsets: V('ng ngh')},
  {n: 20, title: 'Ôn tập và kể chuyện', review: true},
  {n: 21, title: 'R r, S s', onsets: V('r s')},
  {n: 22, title: 'T t, Tr tr', onsets: V('t tr')},
  {n: 23, title: 'Th th, ia', onsets: V('th'), rimes: V('ia')},
  {n: 24, title: 'ua, ưa', rimes: V('ua ưa')},
  {n: 25, title: 'Ôn tập và kể chuyện', review: true},
  {n: 26, title: 'Ph ph, Qu qu', onsets: V('ph qu')},
  {n: 27, title: 'V v, X x', onsets: V('v x')},
  {n: 28, title: 'Y y', rimes: V('y')},
  {n: 29, title: 'Luyện tập chính tả', review: true},
  {n: 30, title: 'Ôn tập và kể chuyện', review: true},
  {n: 31, title: 'an, ăn, ân', rimes: V('an ăn ân')},
  {n: 32, title: 'on, ôn, ơn', rimes: V('on ôn ơn')},
  {n: 33, title: 'en, ên, in, un', rimes: V('en ên in un')},
  {n: 34, title: 'am, ăm, âm', rimes: V('am ăm âm')},
  {n: 35, title: 'Ôn tập và kể chuyện', review: true},
  {n: 36, title: 'om, ôm, ơm', rimes: V('om ôm ơm')},
  {n: 37, title: 'em, êm, im, um', rimes: V('em êm im um')},
  {n: 38, title: 'ai, ay, ây', rimes: V('ai ay ây')},
  {n: 39, title: 'oi, ôi, ơi', rimes: V('oi ôi ơi')},
  {n: 40, title: 'Ôn tập và kể chuyện', review: true},
  {n: 41, title: 'ui, ưi', rimes: V('ui ưi')},
  {n: 42, title: 'ao, eo', rimes: V('ao eo')},
  {n: 43, title: 'au, âu, êu', rimes: V('au âu êu')},
  {n: 44, title: 'iu, ưu', rimes: V('iu ưu')},
  {n: 45, title: 'Ôn tập và kể chuyện', review: true},
  {n: 46, title: 'ac, ăc, âc', rimes: V('ac ăc âc')},
  {n: 47, title: 'oc, ôc, uc, ưc', rimes: V('oc ôc uc ưc')},
  {n: 48, title: 'at, ăt, ât', rimes: V('at ăt ât')},
  {n: 49, title: 'ot, ôt, ơt', rimes: V('ot ôt ơt')},
  {n: 50, title: 'Ôn tập và kể chuyện', review: true},
  {n: 51, title: 'et, êt, it', rimes: V('et êt it')},
  {n: 52, title: 'ut, ưt', rimes: V('ut ưt')},
  {n: 53, title: 'ap, ăp, âp', rimes: V('ap ăp âp')},
  {n: 54, title: 'op, ôp, ơp', rimes: V('op ôp ơp')},
  {n: 55, title: 'Ôn tập và kể chuyện', review: true},
  {n: 56, title: 'ep, êp, ip, up', rimes: V('ep êp ip up')},
  {n: 57, title: 'anh, ênh, inh', rimes: V('anh ênh inh')},
  {n: 58, title: 'ach, êch, ich', rimes: V('ach êch ich')},
  {n: 59, title: 'ang, ăng, âng', rimes: V('ang ăng âng')},
  {n: 60, title: 'Ôn tập và kể chuyện', review: true},
  {n: 61, title: 'ong, ông, ung, ưng', rimes: V('ong ông ung ưng')},
  {n: 62, title: 'iêc, iên, iêp', rimes: V('iêc iên iêp')},
  {n: 63, title: 'iêng, iêm, yên', rimes: V('iêng iêm yên')},
  {n: 64, title: 'iêt, iêu, yêu', rimes: V('iêt iêu yêu')},
  {n: 65, title: 'Ôn tập và kể chuyện', review: true},
  {n: 66, title: 'uôi, uôm', rimes: V('uôi uôm')},
  {n: 67, title: 'uôc, uôt', rimes: V('uôc uôt')},
  {n: 68, title: 'uôn, uông', rimes: V('uôn uông')},
  {n: 69, title: 'ươi, ươu', rimes: V('ươi ươu')},
  {n: 70, title: 'Ôn tập và kể chuyện', review: true},
  {n: 71, title: 'ươc, ươt', rimes: V('ươc ươt')},
  {n: 72, title: 'ươm, ươp', rimes: V('ươm ươp')},
  {n: 73, title: 'ươn, ương', rimes: V('ươn ương')},
  {n: 74, title: 'oa, oe', rimes: V('oa oe')},
  {n: 75, title: 'Ôn tập và kể chuyện', review: true},
  {n: 76, title: 'oan, oăn, oat, oăt', rimes: V('oan oăn oat oăt')},
  {n: 77, title: 'oai, uê, uy', rimes: V('oai uê uy')},
  {n: 78, title: 'uân, uât', rimes: V('uân uât')},
  {n: 79, title: 'uyên, uyêt', rimes: V('uyên uyêt')},
  {n: 80, title: 'Ôn tập và kể chuyện', review: true},
  {n: 81, title: 'Ôn tập', review: true},
  {n: 82, title: 'Ôn tập', review: true},
  {n: 83, title: 'Ôn tập', review: true},
];

/* ---------- Tách tiếng: âm đầu + vần + thanh ---------- */

const TONE_MARK: Record<string, Tone> = {'̀': 'huyền', '́': 'sắc', '̉': 'hỏi', '̃': 'ngã', '̣': 'nặng'};
export const TONE_CHAR: Record<Tone, string> = {ngang: '', huyền: '̀', sắc: '́', hỏi: '̉', ngã: '̃', nặng: '̣'};
const ONSETS = ['ngh', 'ng', 'gh', 'gi', 'kh', 'nh', 'ph', 'qu', 'th', 'tr', 'ch', 'b', 'c', 'd', 'đ', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'x'];

export type Syl = {onset: string; rime: string; tone: Tone; plain: string};

/** Tách một tiếng (chữ thường). */
export function parse(syl: string): Syl {
  const d = syl.toLowerCase().normalize('NFD');
  let tone: Tone = 'ngang';
  let base = '';
  for (const ch of d) {
    if (TONE_MARK[ch]) tone = TONE_MARK[ch];
    else base += ch;
  }
  const plain = base.normalize('NFC');
  let onset = ONSETS.find((o) => plain.startsWith(o) && plain.length > o.length) ?? '';
  let rime = plain.slice(onset.length);
  // "gì", "gìn": gi + i… viết gọn
  if (!onset && plain.startsWith('gi')) onset = 'gi';
  if (onset === 'g' && rime.startsWith('i') && rime.length > 1 && 'aeêoôơuư'.includes(rime[1])) {
    onset = 'gi';
    rime = rime.slice(1);
  }
  if (onset === 'gi' && rime === '') rime = 'i';
  return {onset, rime, tone, plain};
}

/** Ghép âm đầu + vần + thanh thành tiếng có dấu, đặt dấu đúng vị trí. */
export function compose(onset: string, rime: string, tone: Tone): string {
  const s = onset + rime;
  if (tone === 'ngang') return s;
  // Vị trí dấu: nguyên âm có mũ/móc (ê, ơ, ô, â, ă, ư) ưu tiên; "oa, oe, uy" đặt ở chữ sau; còn lại theo quy tắc thường.
  const vowels = 'aăâeêioôơuưy';
  const idx = [...s].map((c, i) => (vowels.includes(c) ? i : -1)).filter((i) => i >= 0);
  const chars = [...s];
  let at = idx[0];
  const special = idx.find((i) => 'ăâêôơư'.includes(chars[i]));
  if (special !== undefined) at = idx.filter((i) => 'ăâêôơư'.includes(chars[i])).pop()!;
  else if (idx.length >= 2) {
    const hasFinal = idx[idx.length - 1] < chars.length - 1;
    // qu, gi: chữ u/i thuộc âm đầu
    const vs = idx.filter((i) => !((onset === 'qu' && chars[i] === 'u' && i === 1) || (onset === 'gi' && chars[i] === 'i' && i === 1 && idx.length > 1)));
    if (vs.length >= 2) {
      const pair = chars[vs[0]] + chars[vs[1]];
      at = hasFinal || ['oa', 'oe', 'uy', 'uê'].includes(pair) ? vs[1] : vs[0];
    } else at = vs[0];
  }
  chars[at] = (chars[at] + TONE_CHAR[tone]).normalize('NFC');
  return chars.join('').normalize('NFC');
}

/* ---------- Đã học tới bài n ---------- */
export type Known = {onsets: Set<string>; rimes: Set<string>; tones: Set<Tone>};
export function known(n: number): Known {
  const k: Known = {onsets: new Set(['']), rimes: new Set(), tones: new Set(['ngang'])};
  for (const l of LESSONS) {
    if (l.n > n) break;
    l.onsets?.forEach((x) => k.onsets.add(x));
    l.rimes?.forEach((x) => k.rimes.add(x));
    l.tones?.forEach((x) => k.tones.add(x));
  }
  return k;
}

export const words = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

/** Mọi tiếng trong đoạn chữ đều đã học tới bài n? */
export function readable(text: string, n: number): boolean {
  const k = known(n);
  return words(text).every((w) => {
    const s = parse(w);
    return k.onsets.has(s.onset) && k.rimes.has(s.rime) && k.tones.has(s.tone);
  });
}

/** Bài đầu tiên đọc được đoạn chữ này (Infinity nếu chưa có trong học kỳ I). */
export function firstLesson(text: string): number {
  for (const l of LESSONS) if (readable(text, l.n)) return l.n;
  return Infinity;
}

/** Đoạn chữ có dùng âm/vần/thanh mới của bài n? */
export function uses(text: string, l: Lesson): boolean {
  return words(text).some((w) => {
    const s = parse(w);
    return !!(l.onsets?.includes(s.onset) || l.rimes?.includes(s.rime) || (l.tones?.includes(s.tone) && l.n > 1));
  });
}
