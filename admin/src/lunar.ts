/**
 * Âm lịch Việt Nam (múi giờ +7), theo thuật toán thiên văn của Hồ Ngọc Đức (công bố tự do, dùng rộng rãi).
 * Dùng chung cho giao diện và Worker (bản tin sáng, link lịch). Không gọi nguồn ngoài.
 * Kiểm thử: chạy cùng thuật toán với múi giờ +8 phải khớp lịch âm Trung Quốc của Intl (ICU) từng ngày.
 */

const INT = Math.floor;
const PI = Math.PI;
export const VN_TZ = 7;

/** Số ngày Julius của một ngày dương lịch. */
function jdFromDate(dd: number, mm: number, yy: number) {
  const a = INT((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
  if (jd < 2299161) jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
  return jd;
}

function jdToDate(jd: number): [number, number, number] {
  let b: number;
  let c: number;
  if (jd > 2299160) {
    const a = jd + 32044;
    b = INT((4 * a + 3) / 146097);
    c = a - INT((b * 146097) / 4);
  } else {
    b = 0;
    c = jd + 32082;
  }
  const d = INT((4 * c + 3) / 1461);
  const e = c - INT((1461 * d) / 4);
  const m = INT((5 * e + 2) / 153);
  return [e - INT((153 * m + 2) / 5) + 1, m + 3 - 12 * INT(m / 10), b * 100 + d - 4800 + INT(m / 10)];
}

/** Thời điểm sóc (trăng mới) thứ k tính từ 1/1/1900, theo ngày Julius (giờ quốc tế). */
function newMoon(k: number) {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return jd1 + C1 - deltat;
}

/** Hoàng kinh mặt trời (radian) tại ngày Julius jdn. */
function sunLongitude(jdn: number) {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - PI * 2 * INT(L / (PI * 2));
  return L;
}

const newMoonDay = (k: number, tz: number) => INT(newMoon(k) + 0.5 + tz / 24);
/** Cung hoàng đạo (0–11, mỗi cung 30°) lúc 0h ngày dayNumber giờ địa phương. */
const sunSector = (dayNumber: number, tz: number) => INT((sunLongitude(dayNumber - 0.5 - tz / 24) / PI) * 6);

/** Ngày bắt đầu tháng 11 âm lịch (tháng chứa đông chí) của năm yy. */
function lunarMonth11(yy: number, tz: number) {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = INT(off / 29.530588853);
  const nm = newMoonDay(k, tz);
  return sunSector(nm, tz) >= 9 ? newMoonDay(k - 1, tz) : nm;
}

/** Vị trí tháng nhuận tính từ tháng 11 (tháng đầu tiên không chứa trung khí). */
function leapMonthOffset(a11: number, tz: number) {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = sunSector(newMoonDay(k + i, tz), tz);
  do {
    last = arc;
    i++;
    arc = sunSector(newMoonDay(k + i, tz), tz);
  } while (arc !== last && i < 14);
  return i - 1;
}

export type Lunar = {day: number; month: number; year: number; leap: boolean};

/** Dương lịch → âm lịch. */
export function solarToLunar(dd: number, mm: number, yy: number, tz = VN_TZ): Lunar {
  const dayNumber = jdFromDate(dd, mm, yy);
  // Ước lượng k có thể lệch một tháng khi sóc sát nửa đêm (bản gốc khi đó cho "ngày 0"): dò tới đúng tháng chứa ngày này.
  let k = INT((dayNumber - 2415021.076998695) / 29.530588853) + 1;
  while (newMoonDay(k, tz) > dayNumber) k--;
  while (newMoonDay(k + 1, tz) <= dayNumber) k++;
  const monthStart = newMoonDay(k, tz);
  let a11 = lunarMonth11(yy, tz);
  let b11 = a11;
  let year: number;
  if (a11 >= monthStart) {
    year = yy;
    a11 = lunarMonth11(yy - 1, tz);
  } else {
    year = yy + 1;
    b11 = lunarMonth11(yy + 1, tz);
  }
  const day = dayNumber - monthStart + 1;
  const diff = INT((monthStart - a11) / 29);
  let leap = false;
  let month = diff + 11;
  if (b11 - a11 > 365) {
    const leapDiff = leapMonthOffset(a11, tz);
    if (diff >= leapDiff) {
      month = diff + 10;
      if (diff === leapDiff) leap = true;
    }
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) year -= 1;
  return {day, month, year, leap};
}

/** Ngày đầu tháng âm (số ngày Julius) và số ngày của tháng; null nếu tháng nhuận không có năm đó. */
function lunarMonthStart(month: number, year: number, leap: boolean, tz: number) {
  const a11 = month < 11 ? lunarMonth11(year - 1, tz) : lunarMonth11(year, tz);
  const b11 = month < 11 ? lunarMonth11(year, tz) : lunarMonth11(year + 1, tz);
  const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  let off = month - 11;
  if (off < 0) off += 12;
  if (b11 - a11 > 365) {
    const leapOff = leapMonthOffset(a11, tz);
    let leapMonth = leapOff - 2;
    if (leapMonth < 0) leapMonth += 12;
    if (leap && month !== leapMonth) return null;
    if (leap || off >= leapOff) off += 1;
  } else if (leap) return null;
  const start = newMoonDay(k + off, tz);
  return {start, length: newMoonDay(k + off + 1, tz) - start};
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = ([d, m, y]: [number, number, number]) => `${y}-${pad(m)}-${pad(d)}`;

/**
 * Âm lịch → dương lịch (YYYY-MM-DD). Ngày 30 mà tháng năm đó chỉ có 29 ngày thì lấy ngày 29 (như cách tính ngày giỗ).
 * Tháng nhuận không có năm đó thì null.
 */
export function lunarToSolar(day: number, month: number, year: number, leap = false, tz = VN_TZ): string | null {
  const m = lunarMonthStart(month, year, leap, tz);
  if (!m) return null;
  return ymd(jdToDate(m.start + Math.min(day, m.length) - 1));
}

/* ---------------- Tiện ích cho app (chuỗi YYYY-MM-DD) ---------------- */

const memo = new Map<string, Lunar>();
/** Âm lịch của một ngày "YYYY-MM-DD" (giờ Việt Nam). */
export function toLunar(date: string): Lunar {
  let l = memo.get(date);
  if (!l) {
    const [y, m, d] = date.split('-').map(Number);
    l = solarToLunar(d, m, y);
    if (memo.size > 5000) memo.clear();
    memo.set(date, l);
  }
  return l;
}

export const MONTH_NAMES = ['Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười', 'Mười Một', 'Chạp'];
const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
/** Tên năm âm lịch, ví dụ 2026 → "Bính Ngọ". */
export const canChi = (year: number) => `${CAN[(year + 6) % 10]} ${CHI[(year + 8) % 12]}`;

/** "8/11" hoặc "8/6 nhuận". */
export const lunarShort = (l: Lunar) => `${l.day}/${l.month}${l.leap ? ' nhuận' : ''}`;
/** "mùng 8 tháng Mười Một năm Bính Ngọ". */
export const lunarLong = (l: Lunar) => `${l.day <= 10 ? 'mùng ' : ''}${l.day} tháng ${MONTH_NAMES[l.month - 1]}${l.leap ? ' nhuận' : ''} năm ${canChi(l.year)}`;

/** Ngày lễ, tết theo âm lịch (không tính tháng nhuận). */
const FEASTS: Record<string, string> = {
  '1-1': 'Tết Nguyên đán',
  '1-2': 'Mùng 2 Tết',
  '1-3': 'Mùng 3 Tết',
  '1-15': 'Rằm tháng Giêng',
  '3-3': 'Tết Hàn thực',
  '3-10': 'Giỗ Tổ Hùng Vương',
  '4-15': 'Lễ Phật đản',
  '5-5': 'Tết Đoan ngọ',
  '7-15': 'Rằm tháng Bảy (Vu Lan)',
  '8-15': 'Tết Trung thu',
  '12-23': 'Ông Công ông Táo',
};

const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const prevDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

export type VnHoliday = {
  id: string;
  name: string;
  date: string;
  /** Ngày gốc phải lưu khi sự kiện tự lặp, nếu khác date. */
  start?: string;
  calendar: 'solar' | 'lunar';
  lunarLabel: string;
  /** '' là chỉ đúng ngày đó, không lặp (ngày trong đợt nghỉ của một năm). */
  repeat: 'yearly' | 'lunar' | '';
  tag: 'Nghỉ lễ' | 'Truyền thống' | 'Kỷ niệm';
};

/**
 * Lịch nghỉ đã công bố cho người nghỉ thứ Bảy, Chủ nhật: [tên, từ ngày, đến ngày]. Nghỉ bù đổi theo từng năm nên chép tay.
 * 2027: laodong.vn, bài "Cập nhật lịch nghỉ lễ, Tết năm 2027" ngày 26/11/2026.
 */
const DAYS_OFF: Record<number, readonly (readonly [string, string, string])[]> = {
  2027: [
    ['Nghỉ Tết Dương lịch', '01-01', '01-03'],
    ['Nghỉ Tết Nguyên đán', '02-04', '02-10'],
    ['Nghỉ Giỗ Tổ Hùng Vương', '04-16', '04-18'],
    ['Nghỉ lễ 30/4 - 1/5', '04-30', '05-03'],
    ['Nghỉ ngày Thương binh - Liệt sĩ', '07-27', '07-27'],
    ['Nghỉ lễ Quốc khánh', '09-02', '09-05'],
    ['Nghỉ Ngày Văn hóa Việt Nam', '11-24', '11-24'],
  ],
};

/** offFrom: từ năm này là ngày nghỉ lễ hưởng lương. */
const SOLAR_HOLIDAYS: readonly {mmdd: string; name: string; tag: VnHoliday['tag']; offFrom?: number}[] = [
  {mmdd: '01-01', name: 'Tết Dương lịch', tag: 'Nghỉ lễ'},
  {mmdd: '02-14', name: 'Lễ Tình nhân (Valentine)', tag: 'Kỷ niệm'},
  {mmdd: '02-27', name: 'Ngày Thầy thuốc Việt Nam', tag: 'Kỷ niệm'},
  {mmdd: '03-08', name: 'Ngày Quốc tế Phụ nữ', tag: 'Kỷ niệm'},
  {mmdd: '03-26', name: 'Ngày thành lập Đoàn TNCS HCM', tag: 'Kỷ niệm'},
  {mmdd: '04-30', name: 'Ngày Giải phóng miền Nam', tag: 'Nghỉ lễ'},
  {mmdd: '05-01', name: 'Ngày Quốc tế Lao động', tag: 'Nghỉ lễ'},
  {mmdd: '06-01', name: 'Ngày Quốc tế Thiếu nhi', tag: 'Kỷ niệm'},
  {mmdd: '06-28', name: 'Ngày Gia đình Việt Nam', tag: 'Kỷ niệm'},
  {mmdd: '07-27', name: 'Ngày Thương binh - Liệt sĩ', tag: 'Kỷ niệm', offFrom: 2027},
  {mmdd: '08-19', name: 'Ngày Cách mạng tháng Tám', tag: 'Kỷ niệm'},
  {mmdd: '09-02', name: 'Ngày Quốc khánh', tag: 'Nghỉ lễ'},
  {mmdd: '10-10', name: 'Ngày Giải phóng Thủ đô', tag: 'Kỷ niệm'},
  {mmdd: '10-13', name: 'Ngày Doanh nhân Việt Nam', tag: 'Kỷ niệm'},
  {mmdd: '10-20', name: 'Ngày Phụ nữ Việt Nam', tag: 'Kỷ niệm'},
  {mmdd: '11-20', name: 'Ngày Nhà giáo Việt Nam', tag: 'Kỷ niệm'},
  {mmdd: '11-24', name: 'Ngày Văn hóa Việt Nam', tag: 'Kỷ niệm', offFrom: 2026},
  {mmdd: '12-22', name: 'Ngày thành lập QĐND Việt Nam', tag: 'Kỷ niệm'},
  {mmdd: '12-24', name: 'Đêm Giáng sinh', tag: 'Kỷ niệm'},
  {mmdd: '12-25', name: 'Lễ Giáng sinh', tag: 'Kỷ niệm'},
];

const LUNAR_HOLIDAY_OFF: ReadonlySet<string> = new Set(['1-1', '1-2', '1-3', '3-10']);

/** Danh sách ngày lễ Việt Nam (cả dương lịch và âm lịch) quy đổi ra ngày dương trong năm `year`. */
export function vnHolidays(year: number): VnHoliday[] {
  const out: VnHoliday[] = SOLAR_HOLIDAYS.map((h) => ({
    id: `s-${h.mmdd}`,
    name: h.name,
    date: `${year}-${h.mmdd}`,
    calendar: 'solar',
    lunarLabel: `${lunarShort(toLunar(`${year}-${h.mmdd}`))} âm lịch`,
    repeat: 'yearly',
    tag: h.offFrom && year >= h.offFrom ? 'Nghỉ lễ' : h.tag,
  }));
  for (const [name, from, to] of DAYS_OFF[year] ?? []) {
    for (let date = `${year}-${from}`; date <= `${year}-${to}`; date = nextDay(date)) {
      out.push({id: `off-${date}`, name, date, calendar: 'solar', lunarLabel: `${lunarShort(toLunar(date))} âm lịch`, repeat: '', tag: 'Nghỉ lễ'});
    }
  }
  const yStr = String(year);
  for (const ly of [year - 1, year]) {
    const tet = lunarToSolar(1, 1, ly);
    if (tet) {
      const eve = prevDay(tet);
      if (eve.startsWith(yStr)) {
        // Tháng Chạp có năm 29, có năm 30 ngày: lặp từ một ngày 30 thì năm nào cũng rơi vào ngày cuối (tháng thiếu tự lấy 29).
        let y = toLunar(eve).year;
        while (toLunar(lunarToSolar(30, 12, y)!).day !== 30) y--;
        out.push({
          id: `l-eve-${eve}`,
          name: 'Giao thừa (Tất niên)',
          date: eve,
          start: lunarToSolar(30, 12, y)!,
          calendar: 'lunar',
          lunarLabel: `${lunarShort(toLunar(eve))} âm lịch`,
          repeat: 'lunar',
          tag: 'Truyền thống',
        });
      }
    }
    for (const [md, name] of Object.entries(FEASTS)) {
      const [m, d] = md.split('-').map(Number);
      const date = lunarToSolar(d, m, ly);
      if (!date || !date.startsWith(yStr)) continue;
      out.push({
        id: `l-${md}-${date}`,
        name,
        date,
        calendar: 'lunar',
        lunarLabel: `${d}/${m} âm lịch`,
        repeat: 'lunar',
        tag: LUNAR_HOLIDAY_OFF.has(md) ? 'Nghỉ lễ' : 'Truyền thống',
      });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Đếm ngược Tết cho trang đầu: left là số ngày còn lại tới mùng 1 (date), còn trong ba ngày Tết thì trả day (mùng mấy).
 * Còn hơn 100 ngày thì null.
 */
export function tetCountdown(today: string): {year: string; day: number} | {year: string; date: string; left: number} | null {
  const l = toLunar(today);
  if (l.month === 1 && !l.leap && l.day <= 3) return {year: canChi(l.year), day: l.day};
  const y = Number(today.slice(0, 4));
  const thisTet = lunarToSolar(1, 1, y)!;
  const date = thisTet > today ? thisTet : lunarToSolar(1, 1, y + 1)!;
  const left = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  return left <= 100 ? {year: canChi(Number(date.slice(0, 4))), date, left} : null;
}

/**
 * Tên ngày đặc biệt theo âm lịch: lễ tết, giao thừa, mùng 1, rằm. Ngày thường thì null.
 * major = lễ tết (hiện nổi bật); mùng 1 và rằm là ngày thắp hương hằng tháng.
 */
export function lunarFeast(date: string): {name: string; major: boolean} | null {
  const l = toLunar(date);
  if (!l.leap && FEASTS[`${l.month}-${l.day}`]) return {name: FEASTS[`${l.month}-${l.day}`], major: true};
  if (!l.leap && l.month === 12) {
    const n = toLunar(nextDay(date));
    if (n.month === 1 && n.day === 1) return {name: 'Giao thừa (Tất niên)', major: true};
  }
  if (l.day === 1) return {name: `Mùng 1 tháng ${MONTH_NAMES[l.month - 1]}${l.leap ? ' nhuận' : ''}`, major: false};
  if (l.day === 15) return {name: `Rằm tháng ${MONTH_NAMES[l.month - 1]}${l.leap ? ' nhuận' : ''}`, major: false};
  return null;
}

/**
 * Các lần trong [from, to] của sự kiện lặp "hằng năm theo âm lịch" bắt đầu từ ngày dương start
 * (ví dụ ngày giỗ). Ngày gốc rơi vào tháng nhuận thì các năm sau tính theo tháng thường.
 */
export function lunarYearly(start: string, from: string, to: string): string[] {
  if (start > to) return [];
  const l = toLunar(start);
  const out: string[] = [];
  const y0 = toLunar(from < start ? start : from).year;
  const y1 = toLunar(to).year;
  for (let y = y0; y <= y1; y++) {
    const d = y === l.year && l.leap ? start : lunarToSolar(l.day, l.month, y);
    if (d && d >= start && d >= from && d <= to) out.push(d);
  }
  return out;
}
