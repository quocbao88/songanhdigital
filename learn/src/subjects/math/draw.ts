/** Hình vẽ SVG cho môn Toán (hình phẳng, khối, đồng hồ, hình đếm). Trả chuỗi data: URI để dùng như ảnh. */

export const uri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const wrap = (body: string, w = 100, h = 100) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}"><rect width="${w}" height="${h}" rx="12" fill="#ffffff"/>${body}</svg>`;

export type ShapeName = 'square' | 'circle' | 'triangle' | 'rect';
export const SHAPE_VI: Record<ShapeName, string> = {square: 'hình vuông', circle: 'hình tròn', triangle: 'hình tam giác', rect: 'hình chữ nhật'};
export const COLORS = ['#e8453c', '#2f80ed', '#27ae60', '#f2a516', '#9b51e0'];

/** Một hình phẳng, tô màu, viền đậm. */
export function shapeSvg(s: ShapeName, color = '#2f80ed', x = 50, y = 50, k = 1): string {
  const st = `fill="${color}" stroke="#1d2433" stroke-width="${2.5 / k}" stroke-linejoin="round"`;
  const g = (inner: string) => `<g transform="translate(${x} ${y}) scale(${k})">${inner}</g>`;
  switch (s) {
    case 'square':
      return g(`<rect x="-30" y="-30" width="60" height="60" ${st}/>`);
    case 'circle':
      return g(`<circle r="32" ${st}/>`);
    case 'triangle':
      return g(`<path d="M0 -32 L34 28 L-34 28 Z" ${st}/>`);
    case 'rect':
      return g(`<rect x="-40" y="-22" width="80" height="44" ${st}/>`);
  }
}

export const shapeUri = (s: ShapeName, color?: string) => uri(wrap(shapeSvg(s, color)));

/** Nhiều hình trên một dải, dùng để đếm. */
export function shapesUri(items: {s: ShapeName; color: string}[]): string {
  const cols = Math.min(items.length, 5);
  const rows = Math.ceil(items.length / cols);
  const w = cols * 50 + 10;
  const h = rows * 50 + 10;
  const body = items.map((it, i) => shapeSvg(it.s, it.color, 30 + (i % cols) * 50, 30 + Math.floor(i / cols) * 50, 0.58)).join('');
  return uri(wrap(body, w, h));
}

export type SolidName = 'cube' | 'box';
export const SOLID_VI: Record<SolidName, string> = {cube: 'khối lập phương', box: 'khối hộp chữ nhật'};

/** Khối lập phương / khối hộp chữ nhật vẽ phối cảnh. */
export function solidUri(s: SolidName, color = '#f2a516'): string {
  const [w, h, d] = s === 'cube' ? [44, 44, 22] : [62, 30, 22];
  const x = 50 - (w + d) / 2;
  const y = 50 - (h - d) / 2;
  const st = 'stroke="#1d2433" stroke-width="2.5" stroke-linejoin="round"';
  const front = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" ${st}/>`;
  const top = `<path d="M${x} ${y} l${d} ${-d} h${w} l${-d} ${d} Z" fill="#ffffff" fill-opacity="0.55" ${st}/>`;
  const side = `<path d="M${x + w} ${y} l${d} ${-d} v${h} l${-d} ${d} Z" fill="#000000" fill-opacity="0.18" ${st}/>`;
  return uri(wrap(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>${side}${top}${front}`));
}

/** Đồng hồ kim, giờ đúng (phút = 0) hoặc rưỡi. */
export function clockUri(h: number, m = 0): string {
  const nums = Array.from({length: 12}, (_, i) => {
    const a = ((i + 1) / 12) * 2 * Math.PI;
    return `<text x="${50 + 33 * Math.sin(a)}" y="${50 - 33 * Math.cos(a) + 4}" font-size="11" font-family="Arial, sans-serif" font-weight="700" text-anchor="middle" fill="#1d2433">${i + 1}</text>`;
  }).join('');
  const ha = (((h % 12) + m / 60) / 12) * 2 * Math.PI;
  const ma = (m / 60) * 2 * Math.PI;
  const hand = (a: number, len: number, wd: number, c: string) =>
    `<line x1="50" y1="50" x2="${50 + len * Math.sin(a)}" y2="${50 - len * Math.cos(a)}" stroke="${c}" stroke-width="${wd}" stroke-linecap="round"/>`;
  return uri(
    wrap(
      `<circle cx="50" cy="50" r="44" fill="#fff8e6" stroke="#1d2433" stroke-width="3"/>${nums}${hand(ha, 20, 5, '#e8453c')}${hand(ma, 30, 3, '#2f80ed')}<circle cx="50" cy="50" r="3.5" fill="#1d2433"/>`,
    ),
  );
}

/**
 * Hình để đếm (toán tư duy). count: số hình cần đếm, đã kiểm bằng tay.
 * Mỗi hình là các đoạn thẳng trong khung 100×100.
 */
export const FIGURES: {id: string; level: number; what: 'triangle' | 'square' | 'rect'; count: number; lines: string}[] = [
  // Tam giác có 1 đường từ đỉnh xuống đáy: 2 nhỏ + 1 lớn = 3
  {id: 'tri-1', level: 1, what: 'triangle', count: 3, lines: 'M50 10 L90 85 L10 85 Z M50 10 L50 85'},
  // Hình vuông có 1 đường chéo: 2
  {id: 'sq-diag1', level: 1, what: 'triangle', count: 2, lines: 'M15 15 H85 V85 H15 Z M15 15 L85 85'},
  // Hình chữ nhật chia đôi: 2 hình chữ nhật nhỏ + 1 lớn = 3
  {id: 'rect-2', level: 1, what: 'rect', count: 3, lines: 'M10 25 H90 V75 H10 Z M50 25 V75'},
  // Tam giác có 2 đường từ đỉnh: 3 + 2 + 1 = 6
  {id: 'tri-2', level: 2, what: 'triangle', count: 6, lines: 'M50 10 L90 85 L10 85 Z M50 10 L37 85 M50 10 L63 85'},
  // Hình vuông chia 4 ô (2×2): 4 nhỏ + 1 lớn = 5 hình vuông
  {id: 'grid-2', level: 2, what: 'square', count: 5, lines: 'M15 15 H85 V85 H15 Z M50 15 V85 M15 50 H85'},
  // Hình chữ nhật chia 3 dải: 3 + 2 + 1 = 6
  {id: 'rect-3', level: 2, what: 'rect', count: 6, lines: 'M8 25 H92 V75 H8 Z M36 25 V75 M64 25 V75'},
  // Hình vuông có 2 đường chéo: 4 nhỏ + 4 nửa hình vuông = 8
  {id: 'sq-diag2', level: 3, what: 'triangle', count: 8, lines: 'M15 15 H85 V85 H15 Z M15 15 L85 85 M85 15 L15 85'},
  // Tam giác có 3 đường từ đỉnh: 4 + 3 + 2 + 1 = 10
  {id: 'tri-3', level: 3, what: 'triangle', count: 10, lines: 'M50 8 L92 88 L8 88 Z M50 8 L29 88 M50 8 L50 88 M50 8 L71 88'},
  // Lưới 3×3: 9 + 4 + 1 = 14 hình vuông
  {id: 'grid-3', level: 3, what: 'square', count: 14, lines: 'M10 10 H90 V90 H10 Z M36.7 10 V90 M63.3 10 V90 M10 36.7 H90 M10 63.3 H90'},
];

export const figureUri = (lines: string) => uri(wrap(`<path d="${lines}" fill="#eaf2ff" fill-rule="evenodd" stroke="#1d2433" stroke-width="2.5" stroke-linejoin="round"/>`));

/** Hình ghép từ các hình phẳng (bài lắp ghép, xếp hình). parts: tên các hình dùng để ghép. */
export const COMPOSITES: {id: string; name: string; parts: ShapeName[]; body: string}[] = [
  {id: 'house', name: 'ngôi nhà', parts: ['square', 'triangle'], body: shapeSvg('square', '#f2a516', 50, 66, 0.55) + `<path d="M50 18 L80 49 L20 49 Z" fill="#e8453c" stroke="#1d2433" stroke-width="2.5" stroke-linejoin="round"/>`},
  {id: 'icecream', name: 'cây kem', parts: ['circle', 'triangle'], body: shapeSvg('circle', '#f78fb3', 50, 34, 0.6) + `<path d="M30 48 L70 48 L50 90 Z" fill="#f2a516" stroke="#1d2433" stroke-width="2.5" stroke-linejoin="round"/>`},
  {id: 'car', name: 'chiếc xe', parts: ['rect', 'circle'], body: shapeSvg('rect', '#2f80ed', 50, 50, 0.9) + shapeSvg('circle', '#1d2433', 30, 76, 0.32) + shapeSvg('circle', '#1d2433', 70, 76, 0.32)},
  {id: 'robot', name: 'chú rô-bốt', parts: ['square', 'rect'], body: shapeSvg('square', '#27ae60', 50, 28, 0.4) + shapeSvg('rect', '#9b51e0', 50, 57, 0.7)},
];

export const compositeUri = (id: string) => uri(wrap(COMPOSITES.find((c) => c.id === id)!.body));
