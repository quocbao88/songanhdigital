export type User = {id: number; username: string; display_name: string; role: 'admin' | 'adult' | 'child' | 'guest'; must_change: number};
export type Share = {token: string; url: string; expires_at: number | null; created_at: number};
export type FileItem = {id: string; name: string; size: number; created_at: number; by_name: string | null; inline: boolean; shares: Share[]};
export type Quota = {used: number; max: number; max_file: number};
export type ShortLink = {code: string; url: string; title: string; created_at: number; by_name: string | null; short: string};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

let onUnauth: () => void = () => {};
export const setUnauth = (f: () => void) => {
  onUnauth = f;
};

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(path, {
      method,
      headers: body === undefined ? undefined : {'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'Không kết nối được, kiểm tra mạng rồi thử lại');
  }
  let data: {error?: string} | null = null;
  try {
    data = await r.json();
  } catch {
    /* không có nội dung JSON */
  }
  if (!r.ok) {
    if (r.status === 401 && path !== '/api/login') onUnauth();
    throw new ApiError(r.status, data?.error ?? 'Có lỗi, thử lại sau');
  }
  return data as T;
}
