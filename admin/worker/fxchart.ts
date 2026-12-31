/**
 * Biểu đồ EUR/VND theo VietinBank (GET /api/fx/eur, chỉ người lớn). Nguồn là trang tỷ giá công khai của VietinBank:
 *  - Giá đang áp dụng: đọc từ HTML của trang (fxOf ở glance.ts, cùng bản lưu với trang đầu).
 *  - Nến ngày (mở, cao, thấp, đóng) từ 05/2023 và các mốc đổi giá trong ngày (khoảng 30 phút một lần): gọi đúng các
 *    hàm mà biểu đồ trên trang đó gọi (Next.js Server Action).
 * Mã các hàm này ĐỔI khi VietinBank dựng lại web. Khi đó phần đã lưu vẫn hiện, nến mới tự ghép từ giá đang áp dụng
 * (chỉ những lúc có người mở trang); lấy mã mới theo hướng dẫn ở AGENTS.md rồi sửa ACTION.
 * Mọi thứ nằm trong một dòng ext_cache (khóa fxeur), không cần bảng riêng: mất thì tự lấy lại từ nguồn.
 */
import {DOJI_POINTS, PRICE_TTL, FRESH_TTL, fxOf, get, vnBoardsOf, type DojiPoint} from './glance';
import {HttpError, dayVN, isAdult, json, now, todayVN, type Env, type User} from './http';

const PAGE = 'https://www.vietinbank.vn/ca-nhan/ty-gia-khcn';
const ACTION = {
  /** (từ ngày, tới ngày, ngoại tệ, loại giá) → nến ngày; hai ngày để trống là toàn bộ. */
  history: 'ff24b60505a8da357a655878afe7dd2d1f9f0e52',
  /** (ngày) → các giờ đổi giá của ngày LIỀN TRƯỚC. */
  times: '9b0456493693d662167a0eb907a29a0e684923ca',
  /** (giờ đổi giá, [ngoại tệ]) → bảng giá tại giờ đó. */
  at: '1e43a43a5124d6cc3cb463bc54021b34f39a4065',
};
const KEY = 'fxeur';
/** Số mốc trong ngày lấy tối đa mỗi lượt (gói Free: 50 subrequest mỗi request). */
const MAX_AT = 20;

type N = number | null;
/** [ngày, mua CK: mở, cao, thấp, đóng, bán: mở, cao, thấp, đóng] */
export type FxDay = [string, N, N, N, N, N, N, N, N];
/** [giờ VietinBank áp dụng "YYYY-MM-DDTHH:MM:SS", mua tiền mặt, mua CK, bán] */
export type FxPoint = [string, N, N, N];
type State = {days: FxDay[]; points: FxPoint[]; histTo: string; histAt: number; full: string[]; more: boolean; error: boolean};

const EMPTY: State = {days: [], points: [], histTo: '', histAt: 0, full: [], more: false, error: false};

const price = (v: unknown): N => {
  const n = Number(v);
  return n > 10_000 && n < 100_000 ? n : null;
};

async function action<T>(id: string, args: unknown[]): Promise<T[]> {
  const r = await get(PAGE, {method: 'POST', headers: {'Next-Action': id, 'Content-Type': 'text/plain;charset=UTF-8', Accept: 'text/x-component'}, body: JSON.stringify(args)});
  if (!r.headers.get('content-type')?.includes('text/x-component')) throw new Error('VietinBank: mã hàm lấy giá đã đổi');
  const line = (await r.text()).split('\n').find((l) => l.startsWith('1:'));
  const data: unknown = line ? JSON.parse(line.slice(2)) : null;
  if (!Array.isArray(data)) throw new Error('VietinBank: dữ liệu lạ');
  return data as T[];
}

type Bar = {apply_date?: string; open?: number; max?: number; min?: number; close?: number};

/** Lấy nến ngày còn thiếu (lần đầu là toàn bộ) và chép đè vào days. */
async function syncHistory(s: State) {
  const range = s.histTo ? [s.histTo, todayVN()] : ['', ''];
  const lists = await Promise.all(['transfer_rate', 'sell_rate'].map((rate) => action<Bar>(ACTION.history, [...range, 'EUR', rate])));
  const days = new Map(s.days.map((d) => [d[0], d]));
  const today = todayVN();
  lists.forEach((list, k) => {
    for (const x of list) {
      const date = String(x.apply_date ?? '').slice(0, 10);
      const bar = [price(x.open), price(x.max), price(x.min), price(x.close)];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= today || bar.includes(null)) continue;
      const row = days.get(date) ?? ([date, null, null, null, null, null, null, null, null] as FxDay);
      row.splice(1 + k * 4, 4, ...bar);
      days.set(date, row);
      if (date > s.histTo) s.histTo = date;
    }
  });
  s.days = [...days.values()].sort((a, b) => a[0].localeCompare(b[0]));
}

/** Lấy các mốc giá còn thiếu của hôm nay và hôm qua, mới nhất trước. */
async function syncIntraday(s: State) {
  const have = new Set(s.points.map((p) => p[0]));
  let budget = MAX_AT;
  let more = false;
  for (const [date, next] of [[todayVN(), dayVN(1)], [dayVN(-1), todayVN()]]) {
    if (s.full.includes(date)) continue;
    const list = await action<{apply_date?: string}>(ACTION.times, [next]);
    const missing = list.map((x) => String(x.apply_date ?? '')).filter((t) => t.startsWith(date) && !have.has(t));
    const take = missing.slice(0, budget);
    budget -= take.length;
    const got = await Promise.allSettled(take.map((t) => action<Record<string, unknown>>(ACTION.at, [t, ['EUR']])));
    let failed = 0;
    got.forEach((r, i) => {
      const x = r.status === 'fulfilled' ? r.value.find((v) => v.currency_code === 'EUR') : undefined;
      if (!x) return void failed++;
      s.points.push([take[i], price(x.cash_rate_big), price(x.transfer_rate), price(x.sell_rate)]);
    });
    if (failed && failed === take.length) throw new Error('VietinBank: không lấy được giá theo giờ');
    if (take.length < missing.length) more = true;
    else if (!failed && date < todayVN()) s.full = [...s.full.slice(-6), date];
  }
  s.more = more;
}

/** Nến ngày của VietinBank chỉ tính giá trong khung này (đối chiếu 12/2026): mở là giá 08:00, đóng là giá 22:00. */
const inSession = (p: FxPoint) => p[0].slice(11, 16) >= '08:00' && p[0].slice(11, 16) <= '22:00';

/**
 * Ngày mà VietinBank chưa trả nến (hôm nay, hoặc khi nguồn lịch sử hỏng): ghép nến từ các mốc đã có, cùng khung giờ.
 * Hôm nay chưa tới 08:00 thì chưa có nến. Ngày cũ không có mốc nào trong khung thì dùng mọi mốc.
 */
function candlesFromPoints(s: State) {
  const byDate = new Map<string, FxPoint[]>();
  for (const p of s.points) {
    const date = p[0].slice(0, 10);
    if (date > s.histTo) byDate.set(date, [...(byDate.get(date) ?? []), p]);
  }
  if (!byDate.size) return;
  const days = new Map(s.days.map((d) => [d[0], d]));
  const bar = (values: N[]): [N, N, N, N] => {
    const v = values.filter((x): x is number => x !== null);
    return v.length ? [v[0], Math.max(...v), Math.min(...v), v[v.length - 1]] : [null, null, null, null];
  };
  for (const [date, all] of byDate) {
    const session = all.filter(inSession);
    const pts = session.length ? session : date < todayVN() ? all : [];
    if (pts.length) days.set(date, [date, ...bar(pts.map((p) => p[2])), ...bar(pts.map((p) => p[3]))]);
  }
  s.days = [...days.values()].sort((a, b) => a[0].localeCompare(b[0]));
}

async function sync(env: Env, s: State, maxAge: number) {
  s.error = false;
  const fail = (e: unknown) => {
    s.error = true;
    s.more = false;
    console.error('fxchart', e instanceof Error ? e.message : e);
  };

  // Giá đang áp dụng. Bản lưu có thể là Vietcombank (dự phòng): không đưa vào biểu đồ VietinBank.
  const fx = await fxOf(env, false, maxAge);
  const eur = fx && !fx.stale && fx.data.source === 'VietinBank' ? fx.data.rates.find((r) => r.code === 'EUR') : undefined;
  const t = fx?.data.time;
  if (eur && t && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(t)) {
    if (!s.points.some((p) => p[0] === t)) s.points.push([t, price(eur.cash), price(eur.transfer), price(eur.sell)]);
  } else s.error = true;

  const wantHistory = s.histTo < dayVN(-1) && now() - s.histAt >= 3600;
  const firstHistory = wantHistory && !s.histTo;
  if (wantHistory) {
    s.histAt = now();
    await syncHistory(s).catch(fail);
  }
  // Lượt đầu tải toàn bộ lịch sử đã nặng (CPU gói Free 10 ms): để giá trong ngày cho lượt sau.
  if (firstHistory && !s.error) s.more = true;
  else await syncIntraday(s).catch(fail);

  s.points.sort((a, b) => a[0].localeCompare(b[0]));
  candlesFromPoints(s);
  // Chỉ giữ giá theo giờ của 3 ngày gần nhất.
  const keep = [...new Set(s.points.map((p) => p[0].slice(0, 10)))].slice(-3);
  s.points = s.points.filter((p) => keep.includes(p[0].slice(0, 10)));
}

/** Nhẫn tròn DOJI (GET /api/fx/doji, đồng/chỉ): đọc giá app tự lưu (recordDoji ở glance.ts), cùng dạng trả về với EUR. */
async function dojiChart(env: Env, full: boolean, maxAge: number) {
  const vn = await vnBoardsOf(env, false, maxAge);
  const [rows, pts] = await Promise.all([
    env.DB.prepare("SELECT kind, date, value FROM ext_daily WHERE kind IN ('doji_buy', 'doji_buy_open', 'doji_buy_high', 'doji_buy_low', 'doji_sell', 'doji_sell_open', 'doji_sell_high', 'doji_sell_low') AND date >= ? ORDER BY date")
      .bind(full ? '' : dayVN(-10))
      .all<{kind: string; date: string; value: number}>(),
    env.DB.prepare('SELECT value FROM ext_cache WHERE key = ?').bind(DOJI_POINTS).first<string>('value'),
  ]);
  const byDate = new Map<string, Record<string, number>>();
  for (const r of rows.results) byDate.set(r.date, {...byDate.get(r.date), [r.kind]: r.value});
  const days = [...byDate].map(([date, v]): FxDay => {
    // Ngày cũ chỉ có giá chốt: nến là một vạch ngang.
    const bar = (k: string): [N, N, N, N] => {
      const close = v[k] ?? null;
      return [v[`${k}_open`] ?? close, v[`${k}_high`] ?? close, v[`${k}_low`] ?? close, close];
    };
    return [date, ...bar('doji_buy'), ...bar('doji_sell')];
  });
  return {days, points: pts ? (JSON.parse(pts) as DojiPoint[]) : [], at: vn?.at ?? 0, histTo: '', more: false, error: !vn || vn.stale};
}

/** ?full=1 trả toàn bộ nến ngày (lúc mở); không thì chỉ 10 ngày cuối. ?fresh=1: vừa mở trang, lấy giá mới. */
export async function fxApi(req: Request, env: Env, u: User, parts: string[]) {
  if (!isAdult(u)) throw new HttpError(403, 'Tài khoản này không dùng được phần này');
  if (!['eur', 'doji'].includes(parts[1]) || req.method !== 'GET') throw new HttpError(404, 'Không tìm thấy');
  const q = new URL(req.url).searchParams;
  const maxAge = q.get('fresh') === '1' ? FRESH_TTL : PRICE_TTL;

  if (parts[1] === 'doji') return json(await dojiChart(env, q.get('full') === '1', maxAge));

  const row = await env.DB.prepare('SELECT value, fetched_at FROM ext_cache WHERE key = ?').bind(KEY).first<{value: string; fetched_at: number}>();
  const s: State = row ? {...EMPTY, ...(JSON.parse(row.value) as State)} : structuredClone(EMPTY);
  let at = row?.fetched_at ?? 0;
  // Còn mốc chưa lấy hết thì lượt sau lấy tiếp ngay, không đợi hết hạn.
  if (!row || now() - at >= (s.more ? 2 : maxAge)) {
    await sync(env, s, maxAge);
    at = now();
    await env.DB.prepare('INSERT INTO ext_cache (key, value, fetched_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, fetched_at = excluded.fetched_at')
      .bind(KEY, JSON.stringify(s), at)
      .run();
  }
  return json({days: q.get('full') === '1' ? s.days : s.days.slice(-10), points: s.points, at, histTo: s.histTo, more: s.more, error: s.error});
}
