/** Gọi API của trang học (cùng tên miền, cookie phiên HttpOnly). */

export type User = {id: number; username: string; display_name: string; role: string; must_change: number};
export type AiLeft = {speechSecs: number; llmCalls: number};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Không đăng nhập thì không có phần AI: báo ngay, khỏi tốn request Worker. Giao diện tự dùng câu soạn sẵn. */
const AI = ['coach', 'chat', 'speech'];
let signedIn = false;
export const isSignedIn = () => signedIn;
export const setSignedIn = (v: boolean) => {
  signedIn = v;
};

export async function api<T>(path: string, body?: unknown): Promise<T> {
  if (!signedIn && AI.includes(path)) throw new ApiError(401, 'Chưa đăng nhập');
  let r: Response;
  try {
    r = await fetch(`/api/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? {} : {'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'Mất mạng, con thử lại sau nhé.');
  }
  let data: unknown = null;
  try {
    data = await r.json();
  } catch {
    /* không phải JSON */
  }
  if (!r.ok) throw new ApiError(r.status, (data as {error?: string})?.error ?? 'Có lỗi, thử lại sau.');
  return data as T;
}
