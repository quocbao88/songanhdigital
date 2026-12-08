/**
 * Speaking Part II: tranh phòng khách trong đề cương (912×607) và hai hình nhỏ (cây đèn, cái ghế).
 * Vị trí đồ vật tính theo % chiều rộng/cao của tranh, đo trên chính bức tranh.
 */

export const img = (name: string) => `/api/learn/img/${name}`;

export type Rect = {x: number; y: number; w: number; h: number};

export type Spot = {id: string; en: string; vi: string; rect: Rect};

/** Thứ tự là thứ tự xếp lớp: vùng sau nằm trên vùng trước khi chồng lên nhau. */
export const spots: Spot[] = [
  {id: 'window', en: 'the window', vi: 'cửa sổ', rect: {x: 4, y: 3, w: 26, h: 37}},
  {id: 'door', en: 'the door', vi: 'cửa ra vào', rect: {x: 95.4, y: 6.6, w: 4.6, h: 61}},
  {id: 'picture', en: 'the picture', vi: 'bức tranh', rect: {x: 32.5, y: 13.5, w: 18.2, h: 16.6}},
  {id: 'clock', en: 'the clock', vi: 'đồng hồ', rect: {x: 53, y: 5.4, w: 14.3, h: 20.1}},
  {id: 'books', en: 'the books', vi: 'tủ sách', rect: {x: 83.7, y: 23.9, w: 10.6, h: 41.2}},
  {id: 'tv', en: 'the TV', vi: 'ti vi', rect: {x: 66.3, y: 31, w: 15.7, h: 16.8}},
  {id: 'sofa', en: 'the sofa', vi: 'ghế sofa', rect: {x: 23.6, y: 38.9, w: 36.5, h: 26.2}},
  {id: 'table', en: 'the table', vi: 'cái bàn', rect: {x: 29.8, y: 57.7, w: 36.3, h: 24.7}},
];

export const spot = (id: string) => spots.find((s) => s.id === id)!;

/** Đồ vật hỏi "Where is the …?" (đúng mẫu đề: TV, sofa; thêm vài đồ dễ thấy). */
export const askable = ['tv', 'sofa', 'table', 'window', 'door', 'picture'];

/* ---------- Đặt đồ vật ---------- */

export type Item = 'lamp' | 'chair';
export const items: Record<Item, {en: string; vi: string; src: string; /** rộng theo % tranh, tỉ lệ ảnh */ w: number; ratio: number}> = {
  lamp: {en: 'the lamp', vi: 'cây đèn', src: img('lamp.png'), w: 8.5, ratio: 73 / 147},
  chair: {en: 'the chair', vi: 'cái ghế', src: img('chair.png'), w: 10, ratio: 119 / 183},
};

export type Place = 'on the table' | 'under the table' | 'next to the sofa' | 'next to the TV';

/** Vùng chạm được coi là đúng cho mỗi vị trí, và chỗ đặt đồ vật khi cô làm mẫu. */
export const places: Record<Place, {vi: string; zones: Rect[]; demo: {x: number; y: number}}> = {
  'on the table': {vi: 'trên bàn', zones: [{x: 29.8, y: 52, w: 36.3, h: 20}], demo: {x: 40, y: 66}},
  'under the table': {vi: 'dưới gầm bàn', zones: [{x: 31, y: 70, w: 34, h: 16}], demo: {x: 48, y: 82}},
  'next to the sofa': {
    vi: 'cạnh ghế sofa',
    zones: [
      {x: 12, y: 36, w: 12.5, h: 32},
      {x: 59.5, y: 36, w: 8, h: 32},
    ],
    demo: {x: 63.5, y: 64},
  },
  'next to the TV': {
    vi: 'cạnh ti vi',
    zones: [
      {x: 57, y: 26, w: 9.5, h: 24},
      {x: 82, y: 26, w: 4, h: 24},
    ],
    demo: {x: 61.5, y: 48},
  },
};

export const inRect = (r: Rect, x: number, y: number, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/* ---------- Thẻ tranh Part III ---------- */

export const cards = {
  bedroom: img('bedroom.jpg'),
  kitchen: img('kitchen.jpg'),
  livingRoom: img('living-room.jpg'),
  family: img('family.jpg'),
};
