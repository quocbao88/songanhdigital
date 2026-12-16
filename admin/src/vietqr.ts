/**
 * Mã QR chuyển khoản VietQR (chuẩn EMVCo của Napas), tạo hoàn toàn trên máy, không gọi dịch vụ ngoài.
 * Dùng chung cho giao diện và Worker (Worker chỉ kiểm dữ liệu tài khoản).
 */
import {BANKS} from './banks';

export type QrAccount = {bin: string; account: string; name: string; label: string};
export const MAX_QR_ACCOUNTS = 5;

export const bankOf = (bin: string) => BANKS.find((b) => b[0] === bin);

/** Bỏ dấu tiếng Việt, chỉ giữ chữ, số, dấu cách (nội dung chuyển khoản và tên chủ tài khoản). */
export function plain(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Kiểm một tài khoản; trả lỗi bằng tiếng Việt hoặc null nếu hợp lệ. */
export function accountError(a: Partial<QrAccount>): string | null {
  if (typeof a.bin !== 'string' || !bankOf(a.bin)) return 'Chọn ngân hàng';
  if (typeof a.account !== 'string' || !/^[0-9A-Za-z]{4,19}$/.test(a.account)) return 'Số tài khoản chỉ gồm chữ số (4–19 ký tự), không dấu cách';
  if (typeof a.name !== 'string' || a.name.length > 50) return 'Tên chủ tài khoản tối đa 50 ký tự';
  if (typeof a.label !== 'string' || a.label.length > 40) return 'Tên gợi nhớ tối đa 40 ký tự';
  return null;
}

const tlv = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;

/** CRC-16/CCITT-FALSE (đa thức 0x1021, khởi đầu 0xFFFF), như EMVCo yêu cầu. */
export function crc16(s: string) {
  let crc = 0xffff;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Nội dung chuyển khoản tối đa 25 ký tự không dấu (giới hạn nhiều ngân hàng chấp nhận). */
export const MAX_NOTE = 25;

/**
 * Chuỗi dữ liệu VietQR. Có số tiền thì là mã dùng một lần (12), không có thì mã tĩnh (11):
 * người chuyển tự nhập số tiền.
 */
export function vietQrPayload(a: Pick<QrAccount, 'bin' | 'account'>, amount?: number, note?: string) {
  const amt = amount && amount > 0 ? String(Math.round(amount)) : '';
  const msg = plain(note ?? '').slice(0, MAX_NOTE).trim();
  const p =
    tlv('00', '01') +
    tlv('01', amt ? '12' : '11') +
    tlv('38', tlv('00', 'A000000727') + tlv('01', tlv('00', a.bin) + tlv('01', a.account)) + tlv('02', 'QRIBFTTA')) +
    tlv('53', '704') +
    (amt ? tlv('54', amt) : '') +
    tlv('58', 'VN') +
    (msg ? tlv('62', tlv('08', msg)) : '');
  return p + '6304' + crc16(p + '6304');
}
