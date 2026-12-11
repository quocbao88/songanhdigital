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

export async function api<T>(path: string, body?: unknown): Promise<T> {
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
