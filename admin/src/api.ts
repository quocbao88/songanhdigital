export type Role = 'admin' | 'adult' | 'child' | 'guest';
export type User = {id: number; username: string; display_name: string; is_admin: number; must_change: number; role: Role};
export const isAdult = (u: Pick<User, 'role'>) => u.role === 'admin' || u.role === 'adult';
export const ROLE_LABEL: Record<Role, string> = {admin: 'Quản trị', adult: 'Người lớn', child: 'Trẻ em', guest: 'Khách'};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Gọi API cùng nguồn. Hết phiên (401) thì báo cho App quay về màn hình đăng nhập. */
export async function api<T = unknown>(path: string, opts: {method?: string; body?: unknown} = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
    headers: opts.body === undefined ? {} : {'Content-Type': 'application/json'},
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    credentials: 'same-origin',
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* phản hồi không phải JSON */
  }
  if (!res.ok) {
    const msg = (data as {error?: string} | null)?.error ?? `Lỗi ${res.status}`;
    if (res.status === 401 && path !== '/login') window.dispatchEvent(new Event('auth:lost'));
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

export const errText = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra');

export const fmtDate = (sec: number) =>
  new Date(sec * 1000).toLocaleString('vi-VN', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});

/** Ngày hôm nay theo giờ máy (YYYY-MM-DD). */
export const today = () => new Date().toLocaleDateString('sv-SE');

/** "2026-12-08" → "08/12" (kèm năm nếu khác năm nay). */
export const fmtDay = (d: string) => {
  const [y, m, day] = d.split('-');
  return y === today().slice(0, 4) ? `${day}/${m}` : `${day}/${m}/${y}`;
};

/** Số ngày từ a đến b (b − a), a và b dạng YYYY-MM-DD. */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
