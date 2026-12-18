/** Tiện ích dùng chung cho các API: lỗi, JSON, kiểm tra dữ liệu, quyền theo vai trò và không gian. */

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** R2 lưu mảnh file đính kèm và bản sao lưu tuần (Standard Storage). */
  BLOBS?: R2Bucket;
  /** Gửi email qua Cloudflare Email Routing (chỉ có khi đã bật trong wrangler.toml). */
  MAIL?: SendEmail;
  /** Workers AI (gói Free), chỉ dùng qua spend() trong ai.ts */
  AI?: Ai;
  /** Địa chỉ gửi, phải thuộc tên miền đã bật Email Routing. */
  MAIL_FROM?: string;
  APP_URL?: string;
  /** Địa chỉ gốc của link rút gọn (trang học), mặc định https://songanh.ap.vn */
  SHORT_BASE?: string;
}

export type Role = 'admin' | 'adult' | 'child' | 'guest';
export const ROLES: Role[] = ['admin', 'adult', 'child', 'guest'];

export type User = {id: number; username: string; display_name: string; is_admin: number; must_change: number; role: Role};
export const USER_COLS = 'u.id, u.username, u.display_name, u.is_admin, u.must_change, u.role';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const now = () => Math.floor(Date.now() / 1000);

export const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers},
  });

export async function body<T>(req: Request, max = 1_100_000): Promise<T> {
  if (!(req.headers.get('Content-Type') ?? '').includes('application/json')) throw new HttpError(415, 'Cần gửi JSON');
  const text = await req.text();
  if (text.length > max) throw new HttpError(413, 'Dữ liệu quá lớn');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(400, 'JSON không hợp lệ');
  }
}

export const str = (v: unknown, max: number, field: string, min = 0): string => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min) throw new HttpError(400, `Thiếu ${field}`);
  if (s.length > max) throw new HttpError(400, `${field} quá dài`);
  return s;
};

export const int = (v: unknown, field: string, min = 0, max = Number.MAX_SAFE_INTEGER): number => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${field} không hợp lệ`);
  return n;
};

/** Số nguyên hoặc null (bỏ trống). */
export const intOrNull = (v: unknown, field: string, min = 0, max = Number.MAX_SAFE_INTEGER): number | null =>
  v === null || v === undefined || v === '' ? null : int(v, field, min, max);

/* ---------- Ngày tháng (giờ Việt Nam, UTC+7, không đổi giờ mùa hè) ---------- */

export const VN_OFFSET = 7 * 3600;

export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export const dateOrNull = (v: unknown, field: string): string | null => {
  if (v === null || v === undefined || v === '') return null;
  if (!isDate(v)) throw new HttpError(400, `${field} không hợp lệ`);
  return v;
};

/** Ngày theo giờ Việt Nam, lệch n ngày so với hôm nay. */
export const dayVN = (n = 0) => new Date((now() + VN_OFFSET + n * 86_400) * 1000).toISOString().slice(0, 10);

export const todayVN = () => new Date((now() + VN_OFFSET) * 1000).toISOString().slice(0, 10);

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // m: 0–11

/** Hạn của lần lặp tiếp theo. anchor = ngày gốc trong tháng, để 31/1 → 28/2 → 31/3. */
export function nextDate(date: string, repeat: string, anchor: number | null): string {
  const [y, m, d] = date.split('-').map(Number);
  const day = anchor ?? d;
  let t: Date;
  if (repeat === 'daily') t = new Date(Date.UTC(y, m - 1, d + 1));
  else if (repeat === 'weekly') t = new Date(Date.UTC(y, m - 1, d + 7));
  else if (repeat === 'monthly') {
    const ny = m === 12 ? y + 1 : y;
    const nm = m === 12 ? 0 : m;
    t = new Date(Date.UTC(ny, nm, Math.min(day, daysIn(ny, nm))));
  } else if (repeat === 'yearly') t = new Date(Date.UTC(y + 1, m - 1, Math.min(day, daysIn(y + 1, m - 1))));
  else return date;
  return t.toISOString().slice(0, 10);
}

/* ---------- Quyền ---------- */

/** Người lớn (quản trị hoặc thành viên người lớn): dùng được mọi phần. */
export const isAdult = (u: User) => u.role === 'admin' || u.role === 'adult';

export function needAdult(u: User) {
  if (!isAdult(u)) throw new HttpError(403, 'Tài khoản này không dùng được phần này');
}

export type Scope = 'family' | 'personal' | 'work';
export const SCOPES: Scope[] = ['family', 'personal', 'work'];

export function scopeOf(v: unknown): Scope {
  const s = (v ?? 'family') as Scope;
  if (!SCOPES.includes(s)) throw new HttpError(400, 'Không gian không hợp lệ');
  return s;
}

/** Không gian đang xem, từ ?space=. Trẻ em và khách chỉ có không gian gia đình. */
/** Thu chi chỉ có một sổ chung cho cả nhà (không chia gia đình / cá nhân / công việc). */
export const MONEY_SCOPE: Scope = 'family';

/** Số giây một lần đăng nhập sai còn được tính (khóa đăng nhập); cron sáng dọn các dòng cũ hơn mức này. */
export const LOGIN_FAIL_WINDOW = 15 * 60;

export function spaceParam(req: Request, u: User): Scope {
  const s = scopeOf(new URL(req.url).searchParams.get('space') ?? 'family');
  if (s !== 'family') needAdult(u);
  return s;
}

/**
 * Điều kiện SQL "người này thấy được dòng này": dữ liệu gia đình, hoặc dữ liệu riêng của chính họ.
 * Dùng kèm bind(user.id).
 */
export const VISIBLE = (alias = '') => `(${alias}scope = 'family' OR ${alias}owner_id = ?)`;

export const VI_REPEAT = ['', 'daily', 'weekly', 'monthly', 'yearly'];
