/**
 * Mật khẩu và phiên đăng nhập.
 *
 * Mật khẩu băm bằng PBKDF2-SHA256 có salt riêng. Số vòng để thấp (5.000) vì gói Workers free
 * chỉ cho khoảng 10 ms CPU mỗi lượt truy cập; bù lại bằng giới hạn số lần đăng nhập sai.
 * Chuỗi lưu có ghi số vòng, nên sau này có thể tăng mà không làm hỏng mật khẩu cũ.
 */

const ITER = 5_000;
const enc = new TextEncoder();

export const SESSION_COOKIE = '__Host-sid';
export const SESSION_TTL = 30 * 24 * 3600; // 30 ngày

function b64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unb64(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function derive(password: string, salt: Uint8Array, iter: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter}, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, ITER);
  return `pbkdf2$${ITER}$${b64(salt)}$${b64(hash)}`;
}

/** So khớp mật khẩu. Không có chuỗi băm (người dùng không tồn tại) vẫn băm thử để thời gian phản hồi như nhau. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const parts = stored?.split('$') ?? [];
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') {
    await derive(password, new Uint8Array(16), ITER);
    return false;
  }
  const iter = Number(parts[1]);
  const expected = unb64(parts[3]);
  const actual = await derive(password, unb64(parts[2]), iter);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
  return diff === 0;
}

export function newToken(): string {
  return b64(crypto.getRandomValues(new Uint8Array(32)));
}

/** Trong D1 chỉ lưu SHA-256 của token, nên lộ bảng sessions cũng không dùng được phiên. */
export async function tokenId(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get('Cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export function sessionCookie(token: string, maxAge = SESSION_TTL): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
