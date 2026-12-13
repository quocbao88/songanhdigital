/**
 * Link rút gọn: https://songanh.ap.vn/s/<mã> chuyển tới đường dẫn dài (ví dụ link Google Drive).
 * - Tạo / xem / xóa: API của admin, chỉ người lớn (shortApi).
 * - Chuyển hướng công khai: Worker trang học (resolveShort), chỉ ĐỌC D1 theo khóa chính, không ghi gì.
 *   Mã sai định dạng bị từ chối trước khi đụng D1.
 */
import {HttpError, body, json, needAdult, now, str, type Env, type User} from './http';

export const SHORT_PREFIX = '/s/';
export const DEFAULT_BASE = 'https://songanh.ap.vn';
const MAX_URL = 4000;
const MAX_LINKS = 500;
/** Bỏ chữ dễ nhầm (0/o, 1/l/i). */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const GEN_LEN = 6;
/** Mã tự đặt: 3–32 ký tự a-z, 0-9, gạch nối; không bắt đầu hay kết thúc bằng gạch nối. */
const CODE_RE = /^[a-z0-9](?:[a-z0-9-]{1,30})[a-z0-9]$/;

export const normCode = (v: unknown): string | null => {
  const c = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return CODE_RE.test(c) ? c : null;
};

const baseOf = (env: {SHORT_BASE?: string}) => (env.SHORT_BASE ?? DEFAULT_BASE).replace(/\/+$/, '');

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(GEN_LEN));
  let s = '';
  // Phần dư làm lệch rất nhẹ, không ảnh hưởng vì mã không phải bí mật.
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return s;
}

/** Kiểm tra đường dẫn đích; trả về dạng chuẩn hóa. */
export function parseTarget(raw: unknown, base: string): string {
  let text = str(raw, MAX_URL, 'đường dẫn', 1);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = `https://${text}`;
  let u: URL;
  try {
    u = new URL(text);
  } catch {
    throw new HttpError(400, 'Đường dẫn không hợp lệ');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new HttpError(400, 'Chỉ nhận đường dẫn http hoặc https');
  if (u.username || u.password) throw new HttpError(400, 'Đường dẫn không được chứa tên đăng nhập hay mật khẩu');
  if (!u.hostname.includes('.') && u.hostname !== 'localhost') throw new HttpError(400, 'Đường dẫn không hợp lệ');
  if (u.hostname === new URL(base).hostname) throw new HttpError(400, 'Đây đã là link của trang này, không cần rút gọn');
  const out = u.toString();
  if (out.length > MAX_URL) throw new HttpError(400, 'Đường dẫn quá dài');
  return out;
}

type Row = {code: string; url: string; title: string; created_at: number; by_name: string | null};

export async function shortApi(req: Request, env: Env, u: User, parts: string[]): Promise<Response> {
  needAdult(u);
  const m = req.method;
  const base = baseOf(env);
  const view = (r: Row) => ({code: r.code, url: r.url, title: r.title, created_at: r.created_at, by_name: r.by_name, short: `${base}${SHORT_PREFIX}${r.code}`});

  if (m === 'GET' && !parts[1]) {
    const r = await env.DB.prepare(
      `SELECT s.code, s.url, s.title, s.created_at, u.display_name AS by_name FROM short_links s
       LEFT JOIN users u ON u.id = s.created_by ORDER BY s.created_at DESC, s.rowid DESC LIMIT ${MAX_LINKS}`,
    ).all<Row>();
    return json({base: `${base}${SHORT_PREFIX}`, links: r.results.map(view)});
  }

  if (m === 'POST' && !parts[1]) {
    const b = await body<Record<string, unknown>>(req, MAX_URL + 2000);
    const url = parseTarget(b.url, base);
    const title = str(b.title, 120, 'tên');
    const custom = typeof b.code === 'string' && b.code.trim() !== '';
    let code = custom ? normCode(b.code) : null;
    if (custom && !code) throw new HttpError(400, 'Mã chỉ gồm chữ thường, số và dấu gạch nối, dài 3–32 ký tự');

    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM short_links').first<number>('n');
    // Cùng một đường dẫn đã rút gọn (không đặt mã riêng): trả lại link cũ thay vì tạo thêm.
    if (!custom) {
      const old = await env.DB.prepare(
        'SELECT s.code, s.url, s.title, s.created_at, NULL AS by_name FROM short_links s WHERE s.url = ? ORDER BY s.created_at LIMIT 1',
      )
        .bind(url)
        .first<Row>();
      if (old) return json({...view(old), existing: true});
    }
    if ((count ?? 0) >= MAX_LINKS) throw new HttpError(400, `Đã có ${MAX_LINKS} link rút gọn, hãy xóa bớt link cũ`);

    for (let attempt = 0; attempt < 6; attempt++) {
      const c = code ?? randomCode();
      const t = now();
      const r = await env.DB.prepare('INSERT OR IGNORE INTO short_links (code, url, title, created_by, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind(c, url, title, u.id, t)
        .run();
      if (r.meta.changes) return json({...view({code: c, url, title, created_at: t, by_name: u.display_name}), existing: false}, 201);
      if (custom) throw new HttpError(409, 'Mã này đã có người dùng, hãy chọn mã khác');
    }
    throw new HttpError(503, 'Chưa tạo được mã, thử lại sau');
  }

  if (m === 'DELETE' && parts[1]) {
    const code = normCode(decodeURIComponent(parts[1]));
    const r = code ? await env.DB.prepare('DELETE FROM short_links WHERE code = ?').bind(code).run() : null;
    if (!r?.meta.changes) throw new HttpError(404, 'Không tìm thấy link');
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

const page = (status: number, msg: string) =>
  new Response(
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Song Anh</title>` +
      `<body style="font:18px/1.5 system-ui,sans-serif;max-width:28rem;margin:18vh auto;padding:0 1.25rem;text-align:center;color:#222"><p style="font-size:3rem;margin:0">🔗</p><h1 style="font-size:1.25rem">${msg}</h1><p><a href="/">Về trang chủ</a></p>`,
    {status, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': status === 404 ? 'public, max-age=60' : 'no-store', 'X-Robots-Tag': 'noindex'}},
  );

/** Công khai: /s/<mã> → 302 tới đường dẫn đích. Chỉ đọc D1. */
export async function resolveShort(req: Request, env: {DB: D1Database}): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}});
  const raw = new URL(req.url).pathname.slice(SHORT_PREFIX.length).replace(/\/+$/, '');
  let code: string | null = null;
  try {
    code = normCode(decodeURIComponent(raw));
  } catch {
    /* mã hỏng: coi như không có */
  }
  if (!code) return page(404, 'Link này không tồn tại hoặc đã bị xóa');
  const row = await env.DB.prepare('SELECT url FROM short_links WHERE code = ?').bind(code).first<{url: string}>();
  if (!row) return page(404, 'Link này không tồn tại hoặc đã bị xóa');
  return new Response(null, {
    status: 302,
    headers: {
      Location: row.url,
      // Trình duyệt giữ 5 phút cho các lần bấm lặp lại; xóa link thì chậm nhất 5 phút là hết hiệu lực.
      'Cache-Control': 'public, max-age=300',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  });
}
