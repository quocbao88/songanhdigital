/**
 * Thông tin nhanh ở trang đầu: thời tiết, tỷ giá, giá vàng. Toàn nguồn miễn phí, không cần key:
 *  - Thời tiết: Open-Meteo (CC BY 4.0, phi thương mại, < 10.000 lượt/ngày) và Open-Meteo Air Quality.
 *  - Tỷ giá: bảng tỷ giá công khai trên vietinbank.vn; dự phòng API tỷ giá của Vietcombank.
 *  - Vàng trong nước: bảng giá công khai của PNJ (có vàng miếng SJC, nhẫn trơn 999.9).
 *  - Vàng thế giới: gold-api.com (USD/oz).
 * Kết quả lưu trong D1 (ext_cache): tỷ giá, vàng gần 5 phút (chỉ gọi nguồn khi có người đang xem), thời tiết và xăng lâu hơn.
 * Nguồn lỗi thì trả kết quả cũ kèm cờ stale. Mỗi lần gọi tối đa 6 subrequest (giới hạn Free: 50).
 */
import {HttpError, body, isAdult, json, now, str, todayVN, dayVN, type Env, type User} from './http';
import {BRANDS, norm, type Board} from '../src/goldData';

const UA = 'Mozilla/5.0 (compatible; SongAnhFamily/1.0; +https://admin.songanhdigital.io.vn)';
const TIMEOUT = 5000;
const LUONG_OZ = 37.5 / 31.1034768; // 1 lượng = 37,5 g; 1 ounce vàng = 31,1035 g

export async function get(url: string, init: RequestInit = {}) {
  const r = await fetch(url, {...init, headers: {'User-Agent': UA, Accept: '*/*', ...(init.headers ?? {})}, signal: AbortSignal.timeout(TIMEOUT)});
  if (!r.ok) throw new Error(`${new URL(url).host} trả về ${r.status}`);
  return r;
}

/* ---------------- Lưu tạm ---------------- */

export type Cached<T> = {data: T; at: number; stale: boolean};

/** Dùng kết quả đã lưu nếu còn hạn; hết hạn thì gọi nguồn, lỗi thì trả bản cũ (stale). */
async function cached<T>(env: Env, key: string, ttl: number, load: () => Promise<T>, force = false): Promise<Cached<T> | null> {
  const row = await env.DB.prepare('SELECT value, fetched_at FROM ext_cache WHERE key = ?').bind(key).first<{value: string; fetched_at: number}>();
  if (row && !force && now() - row.fetched_at < ttl) return {data: JSON.parse(row.value) as T, at: row.fetched_at, stale: false};
  try {
    const data = await load();
    const at = now();
    await env.DB.prepare('INSERT INTO ext_cache (key, value, fetched_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, fetched_at = excluded.fetched_at')
      .bind(key, JSON.stringify(data), at)
      .run();
    return {data, at, stale: false};
  } catch (e) {
    console.error(`glance ${key}`, e instanceof Error ? e.message : e);
    return row ? {data: JSON.parse(row.value) as T, at: row.fetched_at, stale: true} : null;
  }
}

/** Ghi giá chốt hôm nay (ghi đè trong ngày, nên giá cuối ngày là giá chốt). */
function daily(env: Env, kind: string, value: number | undefined | null) {
  if (!value || !Number.isFinite(value)) return null;
  return env.DB.prepare('INSERT INTO ext_daily (kind, date, value) VALUES (?, ?, ?) ON CONFLICT(kind, date) DO UPDATE SET value = excluded.value').bind(kind, todayVN(), value);
}

/* ---------------- Thời tiết ---------------- */

export type Place = {name: string; lat: number; lon: number};
const DEFAULT_PLACES: Place[] = [{name: 'Hà Nội', lat: 21.0285, lon: 105.8542}];

export type Weather = {
  now: {temp: number; feels: number; humidity: number; wind: number; code: number; day: boolean};
  days: {date: string; code: number; max: number; min: number; rain: number | null}[];
  /** 24 giờ tới: t giây Unix, time giờ địa phương của nơi đó ("2026-12-16T14:00"). Bản lưu tạm cũ không có. */
  hours?: {t: number; time: string; code: number; temp: number; rain: number | null; day: boolean}[];
  aqi: {us: number; pm25: number} | null;
};

async function loadWeather(p: Place): Promise<Weather> {
  const q = `latitude=${p.lat}&longitude=${p.lon}`;
  const [w, a] = await Promise.all([
    get(
      `https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&hourly=temperature_2m,precipitation_probability,weather_code,is_day&forecast_hours=25&timezone=auto&forecast_days=10`,
    ).then((r) => r.json<any>()),
    get(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=us_aqi,pm2_5`)
      .then((r) => r.json<any>())
      .catch(() => null), // không có chất lượng không khí vẫn hiện thời tiết
  ]);
  const c = w?.current;
  if (typeof c?.temperature_2m !== 'number') throw new Error('Open-Meteo: dữ liệu lạ');
  const d = w.daily ?? {};
  const h = w.hourly ?? {};
  const off = Number(w.utc_offset_seconds) || 0;
  const hours = (Array.isArray(h.time) ? (h.time as string[]) : [])
    .map((time, i) => ({time, t: Date.parse(`${time}:00Z`) / 1000 - off, code: h.weather_code?.[i], temp: h.temperature_2m?.[i], rain: h.precipitation_probability?.[i] ?? null, day: h.is_day?.[i] === 1}))
    .filter((x) => Number.isFinite(x.t) && typeof x.temp === 'number' && typeof x.code === 'number');
  return {
    now: {temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m, wind: c.wind_speed_10m, code: c.weather_code, day: c.is_day === 1},
    days: (d.time ?? []).map((date: string, i: number) => ({
      date,
      code: d.weather_code[i],
      max: d.temperature_2m_max[i],
      min: d.temperature_2m_min[i],
      rain: d.precipitation_probability_max?.[i] ?? null,
    })),
    hours,
    aqi: typeof a?.current?.us_aqi === 'number' ? {us: a.current.us_aqi, pm25: a.current.pm2_5} : null,
  };
}

/**
 * Khung giờ có thể mưa trong ngày `date` (từ 6h tới 21h, giờ địa phương của nơi xem), khả năng mưa từ 50% trở lên:
 * "khoảng 16h–18h", "khoảng 7h và 16h–18h". Không mưa (hay chưa có dữ liệu theo giờ) thì null.
 */
export function rainWindows(w: Weather, date: string, min = 50): string | null {
  const wet = (w.hours ?? []).filter((h) => h.time.slice(0, 10) === date && Number(h.time.slice(11, 13)) >= 6 && Number(h.time.slice(11, 13)) <= 21 && (h.rain ?? 0) >= min).map((h) => Number(h.time.slice(11, 13)));
  if (!wet.length) return null;
  const spans: [number, number][] = [];
  for (const h of wet) {
    const last = spans[spans.length - 1];
    if (last && h === last[1] + 1) last[1] = h;
    else spans.push([h, h]);
  }
  const text = spans.slice(0, 3).map(([a, b]) => (a === b ? `${a}h` : `${a}h–${b + 1}h`));
  const list = text.length > 1 ? `${text.slice(0, -1).join(', ')} và ${text[text.length - 1]}` : text[0];
  return `khoảng ${list}${spans.length > 3 ? '…' : ''}`;
}

export async function getPlaces(env: Env): Promise<Place[]> {
  const v = await env.DB.prepare("SELECT value FROM settings WHERE key = 'places'").first<string>('value');
  try {
    const p = v ? (JSON.parse(v) as Place[]) : [];
    return p.length ? p : DEFAULT_PLACES;
  } catch {
    return DEFAULT_PLACES;
  }
}

const weatherOf = (env: Env, p: Place, force = false) => cached(env, `wx:${p.lat.toFixed(2)},${p.lon.toFixed(2)}`, 30 * 60, () => loadWeather(p), force);

/* ---------------- Tỷ giá ---------------- */

export type Rate = {code: string; cash: number | null; transfer: number | null; sell: number | null; mid?: number | null};
export type Fx = {source: string; url: string; time: string | null; rates: Rate[]};
const CODES = ['EUR', 'USD'];

/**
 * VietinBank: trang tỷ giá dựng sẵn trên máy chủ, trong trang có dữ liệu dạng
 * \"currency_code\":\"EUR\", ... \"cash_rate_big\":27425, \"transfer_rate\":27565, \"sell_rate\":29145.
 */
export function parseVietin(html: string): Fx {
  const rates: Rate[] = [];
  let time: string | null = null;
  for (const code of CODES) {
    const i = html.search(new RegExp(`\\\\?"currency_code\\\\?":\\\\?"${code}\\\\?"`));
    if (i < 0) continue;
    const seg = html.slice(i, i + 900);
    const num = (k: string) => {
      const m = seg.match(new RegExp(`\\\\?"${k}\\\\?":(-?[\\d.]+)`));
      return m ? Number(m[1]) : null;
    };
    const t = seg.match(/\\?"apply_date\\?":\\?"([\d\-T:]+)/);
    if (t && !time) time = t[1];
    rates.push({code, cash: num('cash_rate_big'), transfer: num('transfer_rate'), sell: num('sell_rate'), mid: num('mid_rate')});
  }
  checkRates(rates);
  return {source: 'VietinBank', url: 'https://www.vietinbank.vn/ca-nhan/ty-gia-khcn', time, rates};
}

/** Chặn số vô lý (trang đổi cấu trúc, đọc nhầm cột). */
function checkRates(rates: Rate[]) {
  const eur = rates.find((r) => r.code === 'EUR');
  if (!eur?.sell || eur.sell < 10_000 || eur.sell > 100_000 || (eur.transfer && eur.transfer > eur.sell)) throw new Error('Tỷ giá EUR không hợp lý');
}

async function loadVietin(): Promise<Fx> {
  return parseVietin(await (await get('https://www.vietinbank.vn/ca-nhan/ty-gia-khcn')).text());
}

async function loadVcb(): Promise<Fx> {
  const r = await (await get(`https://www.vietcombank.com.vn/api/exchangerates?date=${todayVN()}`)).json<any>();
  const n = (s: unknown) => {
    const v = Number(String(s ?? '').replace(/,/g, ''));
    return Number.isFinite(v) && v > 0 ? v : null;
  };
  const rates: Rate[] = CODES.flatMap((code) => {
    const x = (r?.Data ?? []).find((d: any) => d.currencyCode === code);
    return x ? [{code, cash: n(x.cash), transfer: n(x.transfer), sell: n(x.sell)}] : [];
  });
  checkRates(rates);
  return {source: 'Vietcombank', url: 'https://www.vietcombank.com.vn/vi-VN/KHCN/Cong-cu-Tien-ich/Ty-gia', time: r?.UpdatedDate ?? null, rates};
}

/** Giá hiển thị cho người dùng: cũ nhất 5 phút (giao diện tự hỏi lại mỗi 5 phút); vừa mở hay tải lại trang thì 1 phút. */
export const PRICE_TTL = 270;
export const FRESH_TTL = 60;
export const fxOf = (env: Env, force = false, ttl = PRICE_TTL) => cached(env, 'fx', ttl, () => loadVietin().catch(() => loadVcb()), force);

/* ---------------- Giá vàng ---------------- */

export type GoldItem = {code: string; name: string; buy: number; sell: number};
export type Gold = {domestic: GoldItem[]; world: {usd: number; time: string | null; source?: string} | null};
const PNJ_PICK: Record<string, string> = {SJC: 'Vàng miếng SJC', N24K: 'Nhẫn trơn 999.9', '24K': 'Nữ trang 999.9'};

/** PNJ báo giá theo nghìn đồng/chỉ: ×1.000 ra đồng, ×10 ra lượng. */
export function parsePnj(r: any): GoldItem[] {
  const items: GoldItem[] = Object.keys(PNJ_PICK).flatMap((code) => {
    const x = (r?.data ?? []).find((d: any) => d.masp === code);
    return x && x.giaban > 0 && x.giamua > 0 ? [{code, name: PNJ_PICK[code], buy: x.giamua * 10_000, sell: x.giaban * 10_000}] : [];
  });
  const sjc = items.find((i) => i.code === 'SJC');
  if (!sjc || sjc.sell < 30e6 || sjc.sell > 1e9 || sjc.buy > sjc.sell) throw new Error('Giá vàng PNJ không hợp lý');
  return items;
}

const okUsd = (v: unknown) => {
  const n = Number(v);
  return n > 500 && n < 50_000 ? n : null;
};

/** Giá vàng thế giới: gold-api.com (cập nhật liên tục); dự phòng currency-api (mã nguồn mở, CC0, cập nhật hằng ngày). */
async function loadWorld(): Promise<Gold['world']> {
  try {
    const w = await (await get('https://api.gold-api.com/price/XAU')).json<any>();
    const usd = okUsd(w?.price);
    if (usd) return {usd, time: w.updatedAt ?? null, source: 'gold-api.com'};
  } catch {
    /* thử nguồn dự phòng */
  }
  for (const url of ['https://latest.currency-api.pages.dev/v1/currencies/xau.json', 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json']) {
    try {
      const w = await (await get(url)).json<any>();
      const usd = okUsd(w?.xau?.usd);
      if (usd) return {usd, time: w.date ?? null, source: 'currency-api (giá ngày)'};
    } catch {
      /* thử địa chỉ kế tiếp */
    }
  }
  return null;
}

async function loadGold(): Promise<Gold> {
  const [pnj, world] = await Promise.all([get('https://edge-api.pnj.io/ecom-frontend/v1/get-gold-price?zone=00').then((r) => r.json<any>()), loadWorld()]);
  return {domestic: parsePnj(pnj), world};
}

const goldOf = (env: Env, force = false, ttl = PRICE_TTL) => cached(env, 'gold', ttl, loadGold, force);

/* ---------------- Bảng giá vàng trong nước (DOJI, SJC, PNJ, Bảo Tín Minh Châu) ---------------- */

export type VnRow = {name: string; buy: number; sell: number};
export type VnBoards = {time: string | null; source: string; url: string; boards: Partial<Record<Board, VnRow[]>>};
const BAOMOI = 'https://baomoi.com/tien-ich-gia-vang-doji.epi';

/**
 * Báo Mới (baomoi.com) tổng hợp bảng giá của các hãng vàng; trang công khai, robots.txt cho phép.
 * Dữ liệu nằm sẵn trong thẻ __NEXT_DATA__ của trang. Không dùng địa chỉ /_next/data/<mã build>/… vì mã build đổi mỗi lần họ cập nhật web.
 * Giá đưa về đồng/chỉ: bảng DOJI báo theo chỉ, các bảng khác theo lượng.
 */
/** Phần nội dung (content) trong thẻ __NEXT_DATA__ của một trang tiện ích Báo Mới. */
function baomoiContent(html: string): any {
  const m = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('Không thấy dữ liệu trên trang Báo Mới');
  return JSON.parse(m[1])?.props?.pageProps?.resp?.data?.content;
}
/** "10-12-2026 22:33" → "2026-12-10T22:33:00". */
function baomoiTime(v: unknown) {
  const t = /^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2})/.exec(String(v ?? ''));
  return t ? `${t[3]}-${t[2]}-${t[1]}T${t[4]}:00` : null;
}

export function parseBaomoi(html: string): VnBoards {
  const c = baomoiContent(html);
  const boards: VnBoards['boards'] = {};
  for (const b of c?.boards ?? []) {
    const code = String(b?.shortName ?? '').toLowerCase() as Board;
    if (!['sjc', 'doji', 'pnj', 'btmc'].includes(code)) continue;
    const rows: VnRow[] = (b.entries ?? []).map((e: any) => ({name: String(e?.name ?? '').trim(), buy: Number(e?.buy) || 0, sell: Number(e?.sell) || 0})).filter((e: VnRow) => e.name && (e.buy > 0 || e.sell > 0));
    const sorted = rows.map((r) => r.sell || r.buy).sort((x, y) => x - y);
    const perLuong = (sorted[Math.floor(sorted.length / 2)] ?? 0) > 40e6;
    boards[code] = perLuong ? rows.map((r) => ({...r, buy: Math.round(r.buy / 10), sell: Math.round(r.sell / 10)})) : rows;
  }
  const ring = boards.doji?.find((r) => norm(r.name).startsWith('nhẫn tròn 9999'));
  if (!ring || ring.buy < 1e6 || ring.buy > 1e8 || (ring.sell && ring.sell < ring.buy)) throw new Error('Giá vàng Báo Mới không hợp lý');
  return {time: baomoiTime(c?.lastUpdateTime), source: 'Báo Mới (baomoi.com)', url: BAOMOI, boards};
}

const loadBaomoi = async () => parseBaomoi(await (await get(BAOMOI)).text());
export const vnBoardsOf = (env: Env, force = false, ttl = PRICE_TTL) =>
  cached(
    env,
    'gold_vn',
    ttl,
    async () => {
      const b = await loadBaomoi();
      // Không ghi được lịch sử thì vẫn hiện giá.
      await recordDoji(env, b).catch((e) => console.error('doji', e instanceof Error ? e.message : e));
      return b;
    },
    force,
  );

/** [giờ "YYYY-MM-DDTHH:MM:SS", null, mua vào, bán ra], cùng dạng FxPoint. */
export type DojiPoint = [string, null, number | null, number | null];
export const DOJI_POINTS = 'doji_points';

/**
 * Lưu giá nhẫn tròn DOJI (đồng/chỉ) mỗi lần lấy được giá mới, để vẽ biểu đồ: không có nguồn giá cũ nào được phép dùng.
 * ext_daily (có trong bản sao lưu): giá chốt doji_buy, doji_sell và _open, _high, _low của từng ngày.
 * ext_cache: các mốc giá của 3 ngày gần nhất.
 */
async function recordDoji(env: Env, b: VnBoards) {
  const p = brandPrice(b, 'Vàng nhẫn Doji');
  if (!p) return;
  const date = todayVN();
  const up = (kind: string, value: number, change: string) =>
    env.DB.prepare(`INSERT INTO ext_daily (kind, date, value) VALUES (?, ?, ?) ON CONFLICT(kind, date) DO ${change}`).bind(kind, date, value);
  const rows = (['buy', 'sell'] as const).flatMap((k) =>
    p[k]
      ? [
          up(`doji_${k}`, p[k], 'UPDATE SET value = excluded.value'),
          up(`doji_${k}_open`, p[k], 'NOTHING'),
          up(`doji_${k}_high`, p[k], 'UPDATE SET value = max(value, excluded.value)'),
          up(`doji_${k}_low`, p[k], 'UPDATE SET value = min(value, excluded.value)'),
        ]
      : [],
  );
  const old = await env.DB.prepare('SELECT value FROM ext_cache WHERE key = ?').bind(DOJI_POINTS).first<string>('value');
  const points = old ? (JSON.parse(old) as DojiPoint[]) : [];
  const time = new Date((now() + 7 * 3600) * 1000).toISOString().slice(0, 19);
  points.push([time, null, p.buy || null, p.sell || null]);
  const keep = [...new Set(points.map((x) => x[0].slice(0, 10)))].slice(-3);
  await env.DB.batch([
    ...rows,
    env.DB.prepare('INSERT INTO ext_cache (key, value, fetched_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, fetched_at = excluded.fetched_at').bind(
      DOJI_POINTS,
      JSON.stringify(points.filter((x) => keep.includes(x[0].slice(0, 10)))),
      now(),
    ),
  ]);
}

/** Giá một thương hiệu trong sổ vàng (đồng/chỉ), nếu có trên bảng giá. */
export function brandPrice(b: VnBoards | undefined, brand: string) {
  const def = BRANDS.find((x) => norm(x.name) === norm(brand));
  if (!b || !def?.board || !def.match) return null;
  const row = b.boards[def.board]?.find((r) => norm(r.name).startsWith(def.match!));
  return row ? {buy: row.buy, sell: row.sell} : null;
}

/* ---------------- Giá xăng E10 (giá bán lẻ trong nước, vùng 1 và vùng 2) ---------------- */

export type FuelRow = {name: string; r1: number; r2: number};
export type Fuel = {time: string | null; source: string; url: string; items: FuelRow[]};
const XANG = 'https://baomoi.com/tien-ich-gia-xang-dau.epi';
/** Dòng hiện ở ô trên trang đầu và được lưu giá chốt hằng ngày. */
export const FUEL_MAIN = 'xăng e10 ron 95 mức 3';

/** Báo Mới, trang "Giá xăng dầu trong nước": chỉ giữ xăng E10 (RON 95 mức 3, mức 5), đồng/lít, vùng 1 (thành phố lớn) và vùng 2 (vùng xa). */
export function parseFuel(html: string): Fuel {
  const c = baomoiContent(html);
  const items: FuelRow[] = (c?.entries ?? [])
    .map((e: any) => ({name: String(e?.name ?? '').trim(), r1: Number(e?.priceRegionOne) || 0, r2: Number(e?.priceRegionTwo) || 0}))
    .filter((e: FuelRow) => e.r1 > 0 && norm(e.name).startsWith('xăng e10'));
  const main = items.find((i) => norm(i.name) === FUEL_MAIN) ?? items[0];
  if (!main || main.r1 < 5_000 || main.r1 > 100_000) throw new Error('Giá xăng Báo Mới không hợp lý');
  return {time: baomoiTime(c?.lastUpdateTime), source: 'Báo Mới (baomoi.com)', url: XANG, items};
}
const loadFuel = async () => parseFuel(await (await get(XANG)).text());
// Giá xăng chỉ đổi theo kỳ điều chỉnh (thường chiều thứ Năm), nên giữ 3 giờ.
const fuelOf = (env: Env, force = false) => cached(env, 'fuel', 3 * 60 * 60, loadFuel, force);
export const fuelMain = (f: Fuel | undefined) => f?.items.find((i) => norm(i.name) === FUEL_MAIN) ?? f?.items[0] ?? null;

/** Thêm dòng nhẫn tròn DOJI vào bảng giá trong nước (đồng/lượng như các dòng khác). */
function withDoji(g: Cached<Gold> | null, vn: VnBoards | undefined): Cached<Gold> | null {
  const d = brandPrice(vn, 'Vàng nhẫn Doji');
  if (!g || !d || g.data.domestic.some((x) => x.code === 'DOJI')) return g;
  return {...g, data: {...g.data, domestic: [{code: 'DOJI', name: 'Nhẫn tròn 9999 Hưng Thịnh Vượng (DOJI)', buy: d.buy * 10, sell: d.sell * 10}, ...g.data.domestic]}};
}

/* ---------------- Gộp lại ---------------- */

const KINDS = ['eur_transfer', 'eur_sell', 'usd_sell', 'sjc_sell', 'ring_sell', 'doji_sell', 'xau_usd'];

/** Lấy tất cả cho trang đầu. Trẻ em, khách chỉ cần thời tiết. */
export async function glance(env: Env, u: User | null, placeIdx = 0, force = false, fresh = false) {
  const ttl = fresh ? FRESH_TTL : PRICE_TTL;
  const places = await getPlaces(env);
  const place = places[Math.min(Math.max(placeIdx, 0), places.length - 1)];
  const adult = !u || isAdult(u);
  const [weather, fx, pnjGold, vn, fuel] = await Promise.all([
    weatherOf(env, place, force),
    adult ? fxOf(env, force, ttl) : null,
    adult ? goldOf(env, force, ttl) : null,
    adult ? vnBoardsOf(env, force, ttl) : null,
    adult ? fuelOf(env, force) : null,
  ]);
  if (!adult) return {places, place: places.indexOf(place), weather};
  const gold = withDoji(pnjGold, vn?.data);

  const eur = fx?.data.rates.find((r) => r.code === 'EUR');
  const usd = fx?.data.rates.find((r) => r.code === 'USD');
  const sjc = gold?.data.domestic.find((g) => g.code === 'SJC');
  const ring = gold?.data.domestic.find((g) => g.code === 'N24K');
  // Giá thế giới quy ra đồng/lượng theo giá USD bán ra của ngân hàng.
  const worldVnd = gold?.data.world && usd?.sell ? Math.round(gold.data.world.usd * LUONG_OZ * usd.sell) : null;

  const today = todayVN();
  const snaps = [
    !fx?.stale && daily(env, 'eur_transfer', eur?.transfer),
    !fx?.stale && daily(env, 'eur_sell', eur?.sell),
    !fx?.stale && daily(env, 'usd_sell', usd?.sell),
    !gold?.stale && daily(env, 'sjc_sell', sjc?.sell),
    !gold?.stale && daily(env, 'ring_sell', ring?.sell),
    !gold?.stale && daily(env, 'xau_usd', gold?.data.world?.usd),
    !fuel?.stale && daily(env, 'fuel_main', fuelMain(fuel?.data)?.r1),
  ].filter((s): s is D1PreparedStatement => !!s);
  const fuelNow = fuelMain(fuel?.data)?.r1 ?? 0;
  const [, hist, fuelBefore] = await Promise.all([
    snaps.length ? env.DB.batch(snaps) : null,
    env.DB.prepare(`SELECT kind, date, value FROM ext_daily WHERE date >= ? AND kind IN (${KINDS.map(() => '?').join(',')}) ORDER BY date`)
      .bind(dayVN(-30), ...KINDS)
      .all<{kind: string; date: string; value: number}>(),
    // Giá kỳ trước: giá chốt gần nhất khác giá hiện tại.
    env.DB.prepare("SELECT value, date FROM ext_daily WHERE kind = 'fuel_main' AND value != ? ORDER BY date DESC LIMIT 1").bind(fuelNow).first<{value: number; date: string}>(),
  ]);
  // Giá chốt gần nhất trước hôm nay, để hiện tăng/giảm.
  const prev: Record<string, number> = {};
  const series: Record<string, number[]> = {};
  for (const h of hist.results) {
    (series[h.kind] ??= []).push(h.value);
    if (h.date < today) prev[h.kind] = h.value;
  }
  return {places, place: places.indexOf(place), weather, fx, gold, worldVnd, prev, series, fuel, fuelPrev: fuelBefore ?? null};
}

export type Glance = Awaited<ReturnType<typeof glance>>;

/* ---------------- API ---------------- */

const num = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, 'Tọa độ không hợp lệ');
  return Math.round(n * 10_000) / 10_000;
};

/* ---------------- Chứng khoán Việt Nam (tab Thị trường) ---------------- */

/**
 * Widget TradingView không được hiện mã sàn HOSE ("Quyền bị từ chối"), nên giá ETF lấy ở Worker, không cần key:
 *  - Chính: bảng giá công khai của VPS (bgapidatafeed.vps.com.vn): giá khớp trong phiên, tham chiếu, trần, sàn.
 *  - Dự phòng: API biểu đồ công khai của DNSE (services.entrade.com.vn): giá đóng cửa phiên gần nhất và phiên trước.
 * Giá sàn VN báo theo nghìn đồng (31.95), đưa về đồng. Chỉ gọi khi có người mở tab Thị trường.
 */
export const VN_STOCKS: readonly {sym: string; name: string}[] = [{sym: 'E1VFVN30', name: 'ETF VN30 (DCVFMVN30)'}];
/** price: giá khớp gần nhất (live) hoặc giá tham chiếu khi phiên hôm nay chưa khớp lệnh. ref: tham chiếu (giá đóng cửa phiên trước). */
export type VnStock = {sym: string; name: string; price: number; ref: number | null; live: boolean; ceil: number | null; floor: number | null; date: string | null; source: 'VPS' | 'DNSE'};

const dong = (v: unknown) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 10_000_000) return null;
  return Math.round(n < 10_000 ? n * 1000 : n);
};

async function vnFromVps(): Promise<Map<string, VnStock>> {
  const r = await (await get(`https://bgapidatafeed.vps.com.vn/getliststockdata/${VN_STOCKS.map((s) => s.sym).join(',')}`)).json<any>();
  const out = new Map<string, VnStock>();
  for (const x of Array.isArray(r) ? r : []) {
    const s = VN_STOCKS.find((v) => v.sym === x?.sym);
    if (!s) continue;
    const ref = dong(x.r);
    const last = dong(x.lastPrice);
    const ceil = dong(x.c);
    const floor = dong(x.f);
    const price = last ?? ref;
    // Giá khớp phải nằm trong biên độ trần/sàn; lệch thì coi là dữ liệu hỏng.
    if (!price || (ceil && floor && (price > ceil || price < floor))) continue;
    out.set(s.sym, {...s, price, ref, live: last !== null, ceil, floor, date: null, source: 'VPS'});
  }
  return out;
}

async function vnFromDnse(s: {sym: string; name: string}): Promise<VnStock> {
  const to = now();
  const r = await (await get(`https://services.entrade.com.vn/chart-api/v2/ohlcs/stock?from=${to - 20 * 86_400}&to=${to}&symbol=${s.sym}&resolution=1D`)).json<any>();
  const t: unknown[] = Array.isArray(r?.t) ? r.t : [];
  const c: unknown[] = Array.isArray(r?.c) ? r.c : [];
  const bars = t.map((x, i) => [Number(x), dong(c[i])] as const).filter((b): b is readonly [number, number] => Number.isFinite(b[0]) && b[0] > 0 && b[1] !== null);
  if (!bars.length) throw new Error(`DNSE không có giá ${s.sym}`);
  const [time, price] = bars[bars.length - 1];
  const ref = bars.length > 1 ? bars[bars.length - 2][1] : null;
  return {...s, price, ref, live: true, ceil: null, floor: null, date: new Date((time + 7 * 3600) * 1000).toISOString().slice(0, 10), source: 'DNSE'};
}

async function loadVnStocks(): Promise<VnStock[]> {
  const vps = await vnFromVps().catch((e) => {
    console.error('vnstock VPS', e instanceof Error ? e.message : e);
    return new Map<string, VnStock>();
  });
  return Promise.all(VN_STOCKS.map((s) => vps.get(s.sym) ?? vnFromDnse(s)));
}

/** Trong giờ giao dịch (thứ Hai–Sáu, 9:00–15:00 giờ VN) lưu gần 5 phút; sáng trước 9:00 lưu tới giờ mở cửa; còn lại lưu 2 giờ. */
function vnTtl() {
  const d = new Date((now() + 7 * 3600) * 1000);
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  const weekday = d.getUTCDay() >= 1 && d.getUTCDay() <= 5;
  if (weekday && h >= 9 && h < 15.1) return PRICE_TTL;
  if (weekday && h < 9) return Math.max(60, Math.min(2 * 3600, Math.round((9 - h) * 3600)));
  return 2 * 3600;
}

export async function glanceApi(req: Request, env: Env, u: User, parts: string[]) {
  const url = new URL(req.url);
  if (parts[0] === 'glance' && req.method === 'GET') {
    return json(await glance(env, u, Number(url.searchParams.get('place') ?? 0) || 0, false, url.searchParams.get('fresh') === '1'));
  }
  if (parts[0] === 'market' && !parts[1] && req.method === 'GET') {
    if (!isAdult(u)) throw new HttpError(403, 'Tài khoản này không dùng được phần này');
    const r = await cached(env, `vnstock2:${VN_STOCKS.map((s) => s.sym).join(',')}`, url.searchParams.get('fresh') === '1' ? Math.min(vnTtl(), FRESH_TTL) : vnTtl(), loadVnStocks);
    return json({stocks: r?.data ?? [], at: r?.at ?? null, stale: r?.stale ?? false});
  }

  // Thành phố xem thời tiết (chung cả nhà): quản trị viên chọn, tối đa 3.
  if (parts[0] === 'places' && parts[1] === 'search' && req.method === 'GET') {
    const q = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
    if (q.length < 2) return json({results: []});
    const r = await (await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=vi&format=json`)).json<any>();
    return json({
      results: (r?.results ?? []).map((x: any) => ({name: x.name, region: [x.admin1, x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude})),
    });
  }
  if (parts[0] === 'places' && !parts[1] && req.method === 'PUT') {
    if (u.role !== 'admin') throw new HttpError(403, 'Chỉ quản trị viên đổi được');
    const b = await body<{places?: unknown}>(req, 5000);
    const list = Array.isArray(b.places) ? b.places : [];
    if (!list.length || list.length > 3) throw new HttpError(400, 'Chọn từ 1 đến 3 thành phố');
    const places: Place[] = list.map((p: any) => ({name: str(p?.name, 60, 'tên thành phố', 1), lat: num(p?.lat, -90, 90), lon: num(p?.lon, -180, 180)}));
    await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('places', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(JSON.stringify(places)).run();
    return json({places});
  }
  throw new HttpError(404, 'Không tìm thấy');
}
