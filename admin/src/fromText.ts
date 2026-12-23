/**
 * Lấy dữ liệu từ chữ đọc được trong ảnh chụp màn hình (chuyển khoản, thông báo, giấy tờ, danh sách mua).
 * Chỉ dùng luật chữ; kết quả luôn được điền vào ô để người dùng xem và sửa trước khi lưu.
 */
import {guessCategory, type Kind} from './moneySpeech';

/** Bỏ biểu tượng, gạch đầu dòng, số thứ tự "1." ở đầu dòng; bỏ dòng trống. */
const lines = (text: string) =>
  text
    .normalize('NFC')
    .split('\n')
    .map((l) =>
      l
        .replace(/^[^\p{L}\p{N}+-]+/u, '')
        .replace(/^(?:[-+]\s+(?!\d{1,3}[.,]\d{3})|[-+](?=\p{L})|\d{1,2}[.)]\s+)/u, '')
        .trim(),
    )
    .filter(Boolean);

const iso = (y: number, m: number, d: number) => {
  const s = new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  return m >= 1 && m <= 12 && Number(s.slice(8)) === d ? s : '';
};

/** Mọi ngày trong câu: 23/12/2026, 23-12-2026, 23.12.2026, "ngày 1 tháng 2 năm 2027", 18/12 (không năm: year = 0). */
function datesIn(s: string) {
  const out: {day: number; month: number; year: number; at: number}[] = [];
  for (const m of s.matchAll(/(?<![\d.,])(\d{1,2})(?:\s*tháng\s*|[/.-])(\d{1,2})(?:(?:\s*năm\s*|[/.-])(\d{4}))?(?![\d.,]*\d)/giu)) {
    // "2-3 bút chì" không phải ngày: thiếu năm thì chỉ nhận dấu "/" hoặc chữ "tháng".
    if (!m[3] && !/\/|tháng/i.test(m[0])) continue;
    out.push({day: Number(m[1]), month: Number(m[2]), year: Number(m[3] ?? 0), at: m.index});
  }
  return out;
}

/* ---------------- Chuyển khoản, biến động số dư ---------------- */

export type BankTx = {kind: Kind; amount: number; category: string; date: string; note: string};

// Số tiền viết có nhóm nghìn hoặc đi kèm VND/đ.
const MONEY = /(?:(?<!\d)([+\-−–])\s*)?(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+|\d{4,})(?![\d.,]*\d)\s*(VND|VNĐ|đ|₫|d(?!\p{L}))?/giu;

export function parseBank(text: string, today: string): BankTx | null {
  const all = lines(text);
  let best: {amount: number; sign: string; score: number} | null = null;
  for (const [i, line] of all.entries()) {
    // Số dư, phí, số tài khoản, mã giao dịch không phải số tiền giao dịch.
    const label = `${all[i - 1] ?? ''} ${line}`;
    for (const m of line.matchAll(MONEY)) {
      const sign = m[1] ?? '';
      // Số có dấu +/− luôn là tiền giao dịch, kể cả khi câu mở đầu bằng "Số dư TK …".
      const before = line.slice(0, m.index);
      if (!sign && (/số dư|so du|(?<!\p{L})phí|tài khoản|số tk|\bSTK\b|mã|hạn mức/iu.test(before) || /^số dư/i.test(all[i - 1] ?? ''))) continue;
      const grouped = /[.,]/.test(m[2]);
      const unit = m[3] ?? '';
      // Dãy số trơn không đơn vị, không dấu: số tài khoản, mã…
      if (!grouped && !unit && !sign) continue;
      const score = (sign ? 4 : 0) + (/số tiền|so tien/iu.test(label) ? 3 : 0) + (unit ? 2 : 0);
      if (!best || score > best.score) best = {amount: Number(m[2].replace(/[.,]/g, '')), sign, score};
    }
  }
  if (!best?.amount) return null;

  const joined = all.join('\n');
  const kind: Kind = best.sign === '+' || (!best.sign && /nhận được|tiền vào|ghi có|nhận tiền/iu.test(joined)) ? 'in' : 'out';

  // Nội dung chuyển khoản: cùng dòng sau nhãn, hoặc dòng ngay dưới nhãn.
  const after = (label: RegExp) => {
    for (const [i, line] of all.entries()) {
      const m = label.exec(line);
      if (m) return line.slice(m.index + m[0].length).replace(/^[\s:.\-]+/, '') || (all[i + 1] ?? '');
    }
    return '';
  };
  const message = after(/(?:nội dung(?: chuyển (?:tiền|khoản))?|noi dung|lời nhắn|diễn giải|(?<!\p{L})ND(?=\s*:))/iu);
  const receiver = after(/(?:tên người nhận|người nhận|người thụ hưởng|chuyển đến|tới người)/iu);
  const note = (message || (receiver ? `Chuyển cho ${receiver}` : '')).slice(0, 300);

  const d = datesIn(joined).find((x) => x.year);
  const date = (d && iso(d.year, d.month, d.day)) || today;
  return {kind, amount: best.amount, category: guessCategory(note.toLowerCase(), kind), date: date > today ? today : date, note};
}

/* ---------------- Thông báo, giấy mời → sự kiện ---------------- */

export type EventDraft = {title: string; date: string; time: string; location: string; note: string};

const EVENT_WORDS = /họp|mời|lễ|nghỉ|khai giảng|tổng kết|sinh nhật|tiệc|cưới|khám|hẹn|kiểm tra|(?<!\p{L})thi(?!\p{L})|dã ngoại|tham quan|biểu diễn|đóng học/iu;

export function parseEvent(text: string, today: string): EventDraft {
  const all = lines(text);
  const joined = all.join('\n');
  // Ngày: ưu tiên ngày chưa qua; không ghi năm thì lấy lần tới.
  const dates = datesIn(joined)
    .map((d) => {
      if (d.year) return iso(d.year, d.month, d.day);
      const y = Number(today.slice(0, 4));
      const s = iso(y, d.month, d.day);
      return s && s < today ? iso(y + 1, d.month, d.day) : s;
    })
    .filter(Boolean);
  const date = dates.find((d) => d >= today) ?? dates[0] ?? '';

  // Giờ: "8 giờ 30", "8h30", "lúc 14:00". "16:42" trơn thường là giờ gửi tin nên bỏ qua.
  const t =
    /(?<![\d:])(\d{1,2})\s*(?:giờ|h|g(?!\p{L}))\s*(\d{2})?(?![\p{L}\d])/iu.exec(joined) ?? /(?:lúc|thời gian|bắt đầu)[^\d\n]{0,12}(\d{1,2}):(\d{2})/iu.exec(joined);
  const time = t && Number(t[1]) < 24 && Number(t[2] ?? 0) < 60 ? `${t[1].padStart(2, '0')}:${t[2] ?? '00'}` : '';

  const title = all.find((l) => EVENT_WORDS.test(l) && l.length >= 8) ?? all.find((l) => l.split(' ').length >= 3) ?? all[0] ?? '';
  const location = /(?:địa điểm|tại)\s*:?\s*([^\n.;]+)/iu.exec(joined)?.[1]?.trim() ?? '';
  return {title: title.slice(0, 200), date, time, location: location.slice(0, 200), note: joined.slice(0, 2000)};
}

/* ---------------- Giấy tờ có hạn ---------------- */

export type PaperDraft = {kind: string; expires: string};

// Mã loại phải khớp KINDS trong pages/Papers.tsx.
const PAPER_KINDS: [string, RegExp][] = [
  ['passport', /hộ chiếu|passport/i],
  ['license', /giấy phép lái xe|bằng lái|driver'?s? licen[cs]e|driving/i],
  ['id', /căn cước|citizen identity|chứng minh nhân dân/i],
  ['inspect', /đăng kiểm|kiểm định/i],
  ['life', /nhân thọ/i],
  ['health', /bảo hiểm y tế|(?<!\p{L})BHYT(?!\p{L})/iu],
  ['carins', /bảo hiểm[\s\S]*(?:xe|trách nhiệm dân sự|TNDS)/i],
  ['visa', /visa|thị thực|tạm trú|residence/i],
];

/** Chỉ lấy loại và ngày hết hạn; không giữ số giấy tờ. */
export function parsePaper(text: string): PaperDraft {
  const joined = lines(text).join('\n');
  const full = datesIn(joined)
    .filter((d) => d.year)
    .map((d) => ({date: iso(d.year, d.month, d.day), at: d.at}))
    .filter((d) => d.date);
  // Ngày đứng ngay sau "hết hạn", "đến ngày"…; không có nhãn thì ngày muộn nhất (ngày hết hạn sau ngày cấp).
  const label = /hết hạn|hạn sử dụng|giá trị đến|hiệu lực đến|đến ngày|date of expiry|expiry|valid until/i.exec(joined);
  const labelled = label ? full.find((d) => d.at >= label.index) : undefined;
  const expires = labelled?.date ?? full.map((d) => d.date).sort().at(-1) ?? '';
  return {kind: PAPER_KINDS.find(([, re]) => re.test(joined))?.[0] ?? 'other', expires};
}

/* ---------------- Danh sách cần mua ---------------- */

/** Mỗi dòng ngắn là một món; bỏ tiêu đề ("Nguyên liệu:"), giờ gửi và câu dài. */
export function parseItems(text: string) {
  return lines(text)
    .map((l) => l.replace(/(\d),(\d)/g, '$1.$2').replace(/[;,.]+$/, ''))
    .filter((l) => /\p{L}{2}/u.test(l) && l.length <= 60 && !l.endsWith(':') && !/^\d{1,2}:\d{2}/.test(l))
    .slice(0, 30);
}
