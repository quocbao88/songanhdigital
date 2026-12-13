/** Link chia sẻ công khai: /f/<token> mở hoặc tải file. Chỉ ĐỌC D1 và KV, không ghi gì (không đếm lượt tải). */
import {HttpError, now} from '../../admin/worker/http';
import {TOKEN_RE, type FilesEnv} from './files';
import {fileResponse} from './serve';

export const SHARE_PREFIX = '/f/';

const page = (status: number, msg: string) =>
  new Response(
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Kho file</title>` +
      `<body style="font:18px/1.5 system-ui,sans-serif;max-width:28rem;margin:18vh auto;padding:0 1.25rem;text-align:center;color:#222"><p style="font-size:3rem;margin:0">📄</p><h1 style="font-size:1.25rem">${msg}</h1>`,
    {status, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': status === 404 ? 'public, max-age=60' : 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer'}},
  );

export async function resolveFile(req: Request, env: FilesEnv): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}});
  const url = new URL(req.url);
  const token = url.pathname.slice(SHARE_PREFIX.length).replace(/\/+$/, '');
  // Sai định dạng thì bỏ ngay, không đụng D1.
  if (!TOKEN_RE.test(token)) return page(404, 'Link này không tồn tại, đã hết hạn hoặc đã bị thu hồi');
  const f = await env.DB.prepare(
    `SELECT f.id, f.name, f.size FROM tray_shares s JOIN tray_files f ON f.id = s.file_id
     WHERE s.token = ? AND f.status = 'done' AND (s.expires_at IS NULL OR s.expires_at > ?)`,
  )
    .bind(token, now())
    .first<{id: string; name: string; size: number}>();
  if (!f) return page(404, 'Link này không tồn tại, đã hết hạn hoặc đã bị thu hồi');
  try {
    return await fileResponse(req, env, f, url.searchParams.get('dl') === '1');
  } catch (e) {
    if (e instanceof HttpError) return page(e.status, e.message);
    throw e;
  }
}
