/** Danh mục, đơn vị tiền và cách đọc số tiền: dùng chung cho form và nhập bằng giọng nói. */

export const CATS_OUT = ['Ăn uống', 'Nhà cửa', 'Điện nước', 'Đi lại', 'Học hành', 'Sức khỏe', 'Mua sắm', 'Giải trí', 'Khác'];
export const CATS_IN = ['Lương', 'Freelance', 'Thưởng', 'Khác'];
export const CURRENCIES = ['VND', 'EUR', 'USD'];
/** Số chữ số thập phân: VND lưu theo đồng, EUR/USD lưu theo cent. */
export const DIGITS: Record<string, number> = {VND: 0, EUR: 2, USD: 2};

export const today = () => new Date().toLocaleDateString('sv-SE');
export const thisMonth = () => today().slice(0, 7);

export const money = (minor: number, cur: string) =>
  new Intl.NumberFormat('vi-VN', {style: 'currency', currency: cur, maximumFractionDigits: DIGITS[cur] ?? 0}).format(minor / 10 ** (DIGITS[cur] ?? 0));

/** Đọc số tiền người dùng gõ ("150.000", "12,50") thành đơn vị nhỏ nhất. */
export function parseAmount(s: string, cur: string): number | null {
  const d = DIGITS[cur] ?? 0;
  let t = s.replace(/\s/g, '');
  if (d === 0) t = t.replace(/[.,]/g, '');
  else t = t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 10 ** d);
}
