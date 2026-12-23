/**
 * Hiểu câu nói (hoặc câu gõ nhanh) về thu chi, chạy hoàn toàn trên máy:
 *   "ăn sáng 35 nghìn, đổ xăng 80k"         → 2 khoản chi
 *   "hôm qua trả tiền điện 1 triệu 2"        → chi 1.200.000, Điện nước, ngày hôm qua
 *   "nhận lương 25 triệu"                    → thu, Lương
 *   "freelance 350 euro"                     → thu 350 EUR
 * Kết quả luôn được hiện ra để người dùng xem và sửa trước khi lưu.
 */

export type Kind = 'in' | 'out';
export type Currency = 'VND' | 'EUR' | 'USD';
export type TxDraft = {
  kind: Kind;
  /** Số tiền theo đơn vị chính (đồng, euro…), chưa đổi ra cent. */
  amount: number;
  currency: Currency;
  category: string;
  date: string;
  note: string;
  /** Câu gốc của khoản này. */
  text: string;
  /** Đã tự nhân 1.000 vì nói thiếu "nghìn" ("ăn sáng 35"). */
  guessed: boolean;
};

/* ---------------- Số tiền ---------------- */

const DIGIT: Record<string, number> = {
  không: 0,
  một: 1,
  mốt: 1,
  hai: 2,
  ba: 3,
  bốn: 4,
  tư: 4,
  năm: 5,
  lăm: 5,
  nhăm: 5,
  sáu: 6,
  bảy: 7,
  bẩy: 7,
  tám: 8,
  chín: 9,
};
const SCALE: Record<string, number> = {
  k: 1e3,
  nghìn: 1e3,
  ngàn: 1e3,
  nghin: 1e3,
  ngan: 1e3,
  tr: 1e6,
  triệu: 1e6,
  trieu: 1e6,
  củ: 1e6,
  tỷ: 1e9,
  tỉ: 1e9,
  lít: 1e5, // tiếng lóng: 1 lít = 100 nghìn
  xị: 1e5,
};
const SKIP = new Set(['linh', 'lẻ']);

/** "150.000" → 150000, "1,5" → 1.5, "12.50" → 12.5 */
function literal(t: string): number | null {
  if (!/^\d+(?:[.,]\d+)*$/.test(t)) return null;
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ''));
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

const isNumWord = (t: string) =>
  literal(t) !== null || t in DIGIT || t in SCALE || SKIP.has(t) || ['mười', 'mươi', 'trăm', 'chục', 'rưỡi', 'rưởi'].includes(t);

type Run = {start: number; end: number; value: number; big: boolean};

/** Đọc một dãy từ chỉ số: "1 triệu 2", "hai trăm rưỡi", "150 nghìn", "35". */
function evalRun(tokens: string[]): {value: number; big: boolean; valid: boolean; used: number} {
  let total = 0;
  let group = 0;
  let pending: number | null = null;
  let lastScale = 0;
  let lastSmall = 0;
  let hasLiteral = false;
  let hasMult = false;
  let used = 0;
  for (const t of tokens) {
    const lit = literal(t);
    if (lit !== null) {
      // "12 25 triệu": hai số liền nhau là hai cụm khác nhau.
      if (pending !== null || (hasLiteral && !lastScale && !group)) break;
      pending = lit;
      hasLiteral = true;
    } else if (t in DIGIT) {
      if (pending !== null) break;
      pending = DIGIT[t];
    } else if (t === 'mười') {
      group += 10 * (pending ?? 1);
      pending = null;
      hasMult = true;
    } else if (t === 'mươi' || t === 'chục') {
      group += (pending ?? 1) * 10;
      pending = null;
      lastSmall = 10;
      hasMult = true;
    } else if (t === 'trăm') {
      group += (pending ?? 1) * 100;
      pending = null;
      lastSmall = 100;
      hasMult = true;
    } else if (t === 'rưỡi' || t === 'rưởi') {
      if (pending !== null) pending += lastSmall ? lastSmall / 2 : 0.5;
      else if (group && lastSmall) group += lastSmall / 2;
      else if (lastScale) total += lastScale / 2;
      hasMult = true;
    } else if (t in SCALE) {
      const g = group + (pending ?? 0);
      if (!g) break;
      total += g * SCALE[t];
      lastScale = SCALE[t];
      group = 0;
      pending = null;
      lastSmall = 0;
      hasMult = true;
    }
    used++;
  }
  const g = group + (pending ?? 0);
  if (g) {
    // "1 triệu 2" = 1.200.000; "2 nghìn 5" = 2.500: số lẻ sau đơn vị lớn tính theo hàng ngay dưới.
    if (lastScale) total += (g * lastScale) / 10 ** String(Math.floor(g)).length;
    else total += g;
  }
  return {value: total, big: lastScale >= 1e3, valid: total > 0 && (hasLiteral || hasMult), used: Math.max(1, used)};
}

/** Số đứng sau những từ này là tháng, ngày, lớp…, không phải tiền. */
const NOT_MONEY_AFTER = new Set(['tháng', 'ngày', 'mùng', 'lớp', 'số', 'phòng', 'tầng', 'năm']);

function findRuns(words: string[]): Run[] {
  const runs: Run[] = [];
  for (let i = 0; i < words.length; ) {
    if (!isNumWord(words[i]) || words[i] in SCALE || SKIP.has(words[i])) {
      i++;
      continue;
    }
    if (i > 0 && NOT_MONEY_AFTER.has(words[i - 1]) && literal(words[i]) !== null) {
      i++;
      continue;
    }
    let j = i;
    while (j < words.length && isNumWord(words[j])) j++;
    const r = evalRun(words.slice(i, j));
    if (r.valid) runs.push({start: i, end: i + r.used, value: r.value, big: r.big});
    i += r.used;
  }
  return runs;
}

/* ---------------- Tiền tệ, thu/chi, danh mục, ngày ---------------- */

const CURRENCY_WORDS: [string, Currency][] = [
  ['đô la', 'USD'],
  ['đô-la', 'USD'],
  ['ơ rô', 'EUR'],
  ['euro', 'EUR'],
  ['eur', 'EUR'],
  ['ơrô', 'EUR'],
  ['đô', 'USD'],
  ['usd', 'USD'],
  ['dollar', 'USD'],
  ['đồng', 'VND'],
  ['vnd', 'VND'],
  ['vnđ', 'VND'],
  ['đ', 'VND'],
];

const IN_WORDS = ['thu', 'thu nhập', 'nhận', 'được trả', 'khách trả', 'lương', 'thưởng', 'bán', 'hoàn tiền', 'tiền về', 'lãi', 'được cho', 'lì xì', 'mừng tuổi', 'freelance'];
const OUT_WORDS = ['chi', 'trả', 'mua', 'tiêu', 'đóng', 'nạp', 'tốn', 'thanh toán', 'đổ', 'gửi', 'cho', 'biếu', 'mừng'];

const OUT_CATS: Record<string, string[]> = {
  'Ăn uống': ['ăn', 'uống', 'ăn sáng', 'ăn trưa', 'ăn tối', 'cơm', 'phở', 'bún', 'bánh mì', 'bánh', 'cà phê', 'cafe', 'trà sữa', 'trà', 'sữa', 'đi chợ', 'chợ', 'siêu thị', 'rau', 'thịt', 'trứng', 'gạo', 'hoa quả', 'trái cây', 'nhà hàng', 'quán', 'nhậu', 'bia', 'đồ ăn', 'thức ăn', 'grabfood', 'shopeefood'],
  'Nhà cửa': ['nhà', 'tiền nhà', 'thuê nhà', 'sửa nhà', 'đồ gia dụng', 'nội thất', 'bình gas', 'gas', 'chung cư', 'phí quản lý', 'giúp việc', 'dọn nhà'],
  'Điện nước': ['điện', 'tiền điện', 'tiền nước', 'hóa đơn nước', 'nước sinh hoạt', 'internet', 'mạng', 'wifi', 'cước', 'cước điện thoại', 'nạp tiền điện thoại', 'truyền hình', '4g'],
  'Đi lại': ['xăng', 'đổ xăng', 'grab', 'taxi', 'xe ôm', 'gửi xe', 'vé xe', 'xe buýt', 'vé máy bay', 'máy bay', 'tàu', 'sửa xe', 'rửa xe', 'thay nhớt', 'phí cầu đường', 'xe'],
  'Học hành': ['học', 'học phí', 'học thêm', 'sách', 'vở', 'bút', 'đồ dùng học tập', 'trường', 'lớp', 'gia sư', 'khóa học', 'tiếng anh'],
  'Sức khỏe': ['thuốc', 'khám', 'khám bệnh', 'bệnh viện', 'bác sĩ', 'nha khoa', 'răng', 'vitamin', 'bảo hiểm', 'xét nghiệm', 'tiêm', 'vắc xin'],
  'Mua sắm': ['quần áo', 'áo', 'quần', 'giày', 'dép', 'túi', 'shopee', 'lazada', 'tiki', 'đồ chơi', 'mỹ phẩm', 'son', 'điện thoại', 'máy tính'],
  'Giải trí': ['phim', 'xem phim', 'rạp', 'du lịch', 'đi chơi', 'chơi', 'netflix', 'spotify', 'youtube', 'karaoke', 'game', 'khách sạn', 'sinh nhật', 'quà', 'liên hoan'],
};
const IN_CATS: Record<string, string[]> = {
  Lương: ['lương'],
  Thưởng: ['thưởng', 'lì xì', 'mừng tuổi'],
  Freelance: ['freelance', 'dự án', 'khách', 'khách trả', 'upwork', 'fiverr', 'hợp đồng', 'job'],
};

/** Vị trí (tính theo ký tự) của từ khóa xuất hiện như một từ trọn vẹn, -1 nếu không có. */
const at = (hay: string, kw: string) => {
  const i = ` ${hay} `.indexOf(` ${kw} `);
  return i;
};

function guessKind(s: string): Kind | null {
  let best: {pos: number; len: number; kind: Kind} | null = null;
  for (const [list, kind] of [
    [IN_WORDS, 'in'],
    [OUT_WORDS, 'out'],
  ] as const) {
    for (const w of list) {
      const pos = at(s, w);
      if (pos < 0) continue;
      if (!best || pos < best.pos || (pos === best.pos && w.length > best.len)) best = {pos, len: w.length, kind};
    }
  }
  return best?.kind ?? null;
}

export function guessCategory(s: string, kind: Kind) {
  let best = {cat: 'Khác', score: 0};
  for (const [cat, words] of Object.entries(kind === 'out' ? OUT_CATS : IN_CATS)) {
    for (const w of words) if (at(s, w) >= 0 && w.length > best.score) best = {cat, score: w.length};
  }
  // Chỉ có chữ "mua" mà không rõ mua gì: xếp vào Mua sắm.
  if (kind === 'out' && best.score === 0 && at(s, 'mua') >= 0) return 'Mua sắm';
  return best.cat;
}

const D = (s: string) => new Date(`${s}T00:00:00Z`);
const S = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => S(new Date(D(s).getTime() + n * 86_400_000));
const WEEKDAY: Record<string, number> = {hai: 1, '2': 1, ba: 2, '3': 2, tư: 3, '4': 3, năm: 4, '5': 4, sáu: 5, '6': 5, bảy: 6, '7': 6};

/** Tìm và bỏ cụm chỉ ngày trong câu. Trả về ngày (YYYY-MM-DD) hoặc null nếu không nói. */
function takeDate(s: string, today: string): {date: string | null; rest: string} {
  const rules: [RegExp, (m: RegExpMatchArray) => string | null][] = [
    [/(?:^| )(?:hôm|sáng|trưa|chiều|tối) nay(?= |$)/, () => today],
    [/(?:^| )(?:hôm|sáng|trưa|chiều|tối|đêm) qua(?= |$)/, () => addDays(today, -1)],
    [/(?:^| )hôm kia(?= |$)/, () => addDays(today, -2)],
    [
      /(?:^| )(?:ngày|mùng|mồng) (\d{1,2})(?: tháng (\d{1,2}))?(?= |$)/,
      (m) => {
        const [y, mo] = today.split('-').map(Number);
        let month = m[2] ? Number(m[2]) : mo;
        let year = y;
        const day = Number(m[1]);
        let d = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        // "ngày 28" nói vào đầu tháng: là tháng trước.
        if (d > today) {
          if (m[2]) year -= 1;
          else month -= 1;
          if (month < 1) {
            month = 12;
            year -= 1;
          }
          d = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }
        return S(D(d)) === d ? d : null;
      },
    ],
    [
      /(?:^| )(?:thứ (hai|ba|tư|năm|sáu|bảy|[2-7])|(chủ nhật))( tuần trước)?(?= |$)/,
      (m) => {
        const want = m[2] ? 0 : WEEKDAY[m[1]];
        const back = (D(today).getUTCDay() - want + 7) % 7;
        return addDays(today, -back - (m[3] ? 7 : 0));
      },
    ],
  ];
  for (const [re, fn] of rules) {
    const m = s.match(re);
    if (m) return {date: fn(m), rest: (s.slice(0, m.index) + ' ' + s.slice((m.index ?? 0) + m[0].length)).trim()};
  }
  return {date: null, rest: s};
}

const FILLER_BEFORE_AMOUNT = new Set(['hết', 'mất', 'tốn', 'là', 'giá', 'khoảng', 'tầm', 'được', 'với']);
const LEADING = /^(?:ghi|thêm|khoản|một khoản|chi tiêu|chi|thu)\s+/;

/** Chuẩn hóa: chữ thường, tách "150k", "1tr2", "€12" thành từng từ. */
function normalize(text: string) {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/€/g, ' euro ')
    .replace(/\$/g, ' đô ')
    .replace(/(\d)\s*(k|tr|củ|đ)(?=\d|[^\p{L}]|$)/gu, '$1 $2 ')
    .replace(/[“”"!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSegment(seg: string, today: string): Omit<TxDraft, 'kind' | 'date' | 'category'> & {kind: Kind | null; date: string | null} | null {
  const {date, rest} = takeDate(seg, today);
  const words = rest.split(' ').filter(Boolean);
  const runs = findRuns(words);
  if (!runs.length) return null;
  // Ưu tiên số có "nghìn/triệu…" hoặc có đơn vị tiền ngay sau; không thì lấy số lớn nhất ("mua 2 hộp sữa 300").
  const curAt = (i: number) => CURRENCY_WORDS.find(([w]) => words.slice(i, i + w.split(' ').length).join(' ') === w);
  const pick = runs.find((r) => r.big || curAt(r.end)) ?? runs.reduce((a, b) => (b.value > a.value ? b : a));

  const cur = curAt(pick.end);
  let currency: Currency = cur?.[1] ?? 'VND';
  if (!cur) {
    for (const [w, c] of CURRENCY_WORDS) if (w.length > 1 && at(rest, w) >= 0) currency = c;
  }
  let amount = pick.value;
  let guessed = false;
  if (currency === 'VND' && amount < 1000 && !pick.big) {
    amount *= 1000;
    guessed = true;
  }
  amount = currency === 'VND' ? Math.round(amount) : Math.round(amount * 100) / 100;

  // Ghi chú = câu bỏ đi số tiền, đơn vị tiền, ngày và vài từ đệm.
  let from = pick.start;
  while (from > 0 && FILLER_BEFORE_AMOUNT.has(words[from - 1])) from--;
  const to = pick.end + (cur ? cur[0].split(' ').length : 0);
  const note = [...words.slice(0, from), ...words.slice(to)]
    .join(' ')
    .replace(LEADING, '')
    .trim();

  return {
    kind: guessKind(rest),
    amount,
    currency,
    date,
    note: note.replace(/^./, (c) => c.toUpperCase()).slice(0, 300),
    text: seg,
    guessed,
  };
}

/** Một câu có thể gồm nhiều khoản, ngăn bởi dấu phẩy, chấm phẩy, "và", "rồi". */
export function parseMoneySpeech(text: string, today: string): TxDraft[] {
  const segs = normalize(text)
    .split(/\s*(?:[;\n]|[,.](?=\s|$)|(?:^|\s)(?:và|rồi|xong|xuống dòng)(?=\s|$))\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: TxDraft[] = [];
  let carry = '';
  let lastKind: Kind = 'out';
  let lastDate = today;
  for (const s of segs) {
    const seg = carry ? `${carry} ${s}` : s;
    const p = parseSegment(seg, today);
    if (!p) {
      // Phần không có số tiền ("ăn sáng, 35 nghìn"): ghép vào khoản sau.
      carry = seg;
      continue;
    }
    carry = '';
    const kind: Kind = p.kind ?? lastKind;
    const date = p.date ?? lastDate;
    lastKind = kind;
    lastDate = date;
    out.push({...p, kind, date, category: guessCategory(seg, kind)});
  }
  // Câu cuối không có số tiền: thêm vào ghi chú của khoản trước.
  if (carry && out.length) {
    const last = out[out.length - 1];
    last.note = `${last.note} ${carry}`.trim().slice(0, 300);
  }
  return out;
}
