/** Sổ vàng: thương hiệu, đơn vị, cách đọc số. Dùng chung cho trình duyệt và Worker. */

export type Metal = 'gold' | 'silver';
export type Board = 'sjc' | 'doji' | 'pnj' | 'btmc';

/**
 * Thương hiệu chọn được trong sổ, và dòng giá tương ứng trên bảng giá (`match`: đầu tên sản phẩm, không phân biệt hoa thường).
 * Thương hiệu không có `board` thì không có giá tự động.
 */
export const BRANDS: {name: string; metal: Metal; board?: Board; match?: string}[] = [
  {name: 'Vàng nhẫn Doji', metal: 'gold', board: 'doji', match: 'nhẫn tròn 9999'},
  {name: 'Vàng miếng SJC', metal: 'gold', board: 'sjc', match: 'sjc 1l'},
  {name: 'Vàng nhẫn SJC', metal: 'gold', board: 'sjc', match: 'vàng nhẫn sjc 99,99% 1 chỉ'},
  {name: 'Vàng nhẫn PNJ', metal: 'gold', board: 'pnj', match: 'nhẫn trơn pnj 999.9'},
  {name: 'Vàng nhẫn Bảo Tín Minh Châu', metal: 'gold', board: 'btmc', match: 'nhẫn tròn trơn'},
  {name: 'Vàng miếng Bảo Tín Minh Châu', metal: 'gold', board: 'btmc', match: 'vàng miếng vrtl'},
  {name: 'Nữ trang 9999 Doji', metal: 'gold', board: 'doji', match: 'nữ trang 9999'},
  {name: 'Vàng khác', metal: 'gold'},
  {name: 'Bạc', metal: 'silver'},
];

export const METAL_NAME: Record<Metal, string> = {gold: 'Vàng', silver: 'Bạc'};

/** Số lượng lưu theo phần nghìn chỉ. */
export const QTY = 1000;

/** Đổi đơn vị trong file nhập sang chỉ: hệ số nhân số lượng (giá chia cho cùng hệ số). */
export const UNIT_TO_CHI: Record<string, number> = {chỉ: 1, chi: 1, lượng: 10, luong: 10, cây: 10, cay: 10, phân: 0.1, phan: 0.1, gram: 1 / 3.75, gam: 1 / 3.75, g: 1 / 3.75, kg: 1000 / 3.75};

export const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
