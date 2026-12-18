/**
 * API quản lý file (chỉ người lớn đã đăng nhập). Nội dung file chia mảnh 10 MB lưu ở R2 (khóa f/<id>/<n>), D1 giữ danh sách.
 * Tải lên: POST /api/files (khai tên, dung lượng) → PUT /api/files/<id>/c/<n> từng mảnh → POST /api/files/<id>/done.
 */
import {HttpError, body, int, json, needAdult, now, type User} from '../../admin/worker/http';
import {canInline, cleanName} from './names';
import {CHUNK, MAX_FILE, MAX_FILES, MAX_TOTAL, chunkCount, chunkKey, chunkLen, fileResponse} from './serve';

export type FilesEnv = {DB: D1Database; ASSETS: Fetcher; BLOBS: R2Bucket; SHORT_BASE?: string};

const ID_RE = /^[a-f0-9]{24}$/;
export const TOKEN_RE = /^[a-z2-9]{24}$/;
const TOKEN_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SHARE_DAYS = [0, 1, 7, 30]; // 0 = không hết hạn
const MAX_SHARES_PER_FILE = 10;
const PENDING_TTL = 24 * 3600;

type Row = {id: string; name: string; size: number; chunks: number; got_mask: number; status: string; created_by: number | null; created_at: number};
type ShareRow = {token: string; file_id: string; expires_at: number | null; created_at: number};

const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
const newToken = () => {
  let s = '';
  // Phần dư làm lệch rất nhẹ, không đáng kể với 24 ký tự (khoảng 119 bit).
  for (const b of crypto.getRandomValues(new Uint8Array(24))) s += TOKEN_ALPHABET[b % TOKEN_ALPHABET.length];
  return s;
};

export const shareUrl = (origin: string, token: string) => `${origin}/f/${token}`;

const shareView = (origin: string, s: ShareRow) => ({token: s.token, url: shareUrl(origin, s.token), expires_at: s.expires_at, created_at: s.created_at});

async function dropBlobs(env: FilesEnv, id: string, chunks: number) {
  if (chunks <= 0) return;
  await env.BLOBS.delete(Array.from({length: chunks}, (_, n) => chunkKey(id, n)));
}

/** Dọn dần: file tải lên dở quá 1 ngày, link chia sẻ đã hết hạn (kèm link rút gọn trỏ vào nó). Không cần cron riêng. */
async function sweep(env: FilesEnv, origin: string) {
  const t = now();
  const stale = await env.DB.prepare("SELECT id, chunks FROM tray_files WHERE status = 'pending' AND created_at < ? LIMIT 5").bind(t - PENDING_TTL).all<{id: string; chunks: number}>();
  for (const f of stale.results) {
    await dropBlobs(env, f.id, f.chunks);
    await env.DB.prepare('DELETE FROM tray_files WHERE id = ?').bind(f.id).run();
  }
  const old = await env.DB.prepare('SELECT token FROM tray_shares WHERE expires_at IS NOT NULL AND expires_at < ? LIMIT 20').bind(t).all<{token: string}>();
  for (const s of old.results) await dropShare(env, origin, s.token);
}

async function dropShare(env: FilesEnv, origin: string, token: string) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM tray_shares WHERE token = ?').bind(token),
    env.DB.prepare('DELETE FROM short_links WHERE url = ?').bind(shareUrl(origin, token)),
  ]);
}

async function getFile(env: FilesEnv, id: string): Promise<Row> {
  if (!ID_RE.test(id)) throw new HttpError(404, 'Không tìm thấy file');
  const r = await env.DB.prepare('SELECT id, name, size, chunks, got_mask, status, created_by, created_at FROM tray_files WHERE id = ?').bind(id).first<Row>();
  if (!r) throw new HttpError(404, 'Không tìm thấy file');
  return r;
}

export async function filesApi(req: Request, env: FilesEnv, user: User, parts: string[]): Promise<Response> {
  needAdult(user);
  const m = req.method;
  const url = new URL(req.url);
  const origin = url.origin;

  // Thu hồi link chia sẻ
  if (parts[0] === 'shares') {
    if (m !== 'DELETE' || !parts[1]) throw new HttpError(404, 'Không tìm thấy');
    if (!TOKEN_RE.test(parts[1])) throw new HttpError(404, 'Không tìm thấy link');
    const r = await env.DB.prepare('SELECT 1 AS x FROM tray_shares WHERE token = ?').bind(parts[1]).first();
    if (!r) throw new HttpError(404, 'Không tìm thấy link');
    await dropShare(env, origin, parts[1]);
    return json({ok: true});
  }

  if (!parts[1]) {
    if (m === 'GET') {
      const files = await env.DB.prepare(
        `SELECT f.id, f.name, f.size, f.created_at, u.display_name AS by_name FROM tray_files f
         LEFT JOIN users u ON u.id = f.created_by WHERE f.status = 'done' ORDER BY f.created_at DESC, f.id LIMIT ${MAX_FILES}`,
      ).all<{id: string; name: string; size: number; created_at: number; by_name: string | null}>();
      const shares = await env.DB.prepare('SELECT token, file_id, expires_at, created_at FROM tray_shares ORDER BY created_at DESC').all<ShareRow>();
      const used = await env.DB.prepare('SELECT COALESCE(SUM(size), 0) AS n FROM tray_files').first<number>('n');
      const t = now();
      return json({
        quota: {used: used ?? 0, max: MAX_TOTAL, max_file: MAX_FILE},
        files: files.results.map((f) => ({
          ...f,
          inline: canInline(f.name),
          shares: shares.results.filter((s) => s.file_id === f.id && (s.expires_at === null || s.expires_at > t)).map((s) => shareView(origin, s)),
        })),
      });
    }
    if (m === 'POST') {
      const b = await body<Record<string, unknown>>(req, 4000);
      const name = cleanName(b.name);
      const size = Number(b.size);
      if (!Number.isInteger(size) || size < 1) throw new HttpError(400, 'File rỗng hoặc dung lượng không hợp lệ');
      if (size > MAX_FILE) throw new HttpError(400, `File quá lớn (tối đa ${MAX_FILE / 1024 / 1024} MB)`);
      await sweep(env, origin);
      const st = await env.DB.prepare('SELECT COUNT(*) AS c, COALESCE(SUM(size), 0) AS n FROM tray_files').first<{c: number; n: number}>();
      if ((st?.c ?? 0) >= MAX_FILES) throw new HttpError(400, `Đã có ${MAX_FILES} file, hãy xóa bớt`);
      if ((st?.n ?? 0) + size > MAX_TOTAL) throw new HttpError(400, 'Hết chỗ chứa, hãy xóa bớt file cũ');
      const id = newId();
      const chunks = chunkCount(size);
      await env.DB.prepare("INSERT INTO tray_files (id, name, size, chunks, got_mask, status, created_by, created_at) VALUES (?, ?, ?, ?, 0, 'pending', ?, ?)")
        .bind(id, name, size, chunks, user.id, now())
        .run();
      return json({id, name, chunk: CHUNK, chunks}, 201);
    }
    throw new HttpError(405, 'Không hỗ trợ');
  }

  const f = await getFile(env, parts[1]);
  const sub = parts[2];

  if (!sub) {
    if (m === 'PATCH') {
      if (f.status !== 'done') throw new HttpError(409, 'File chưa tải lên xong');
      const b = await body<Record<string, unknown>>(req, 4000);
      const name = cleanName(b.name);
      await env.DB.prepare('UPDATE tray_files SET name = ? WHERE id = ?').bind(name, f.id).run();
      return json({id: f.id, name, inline: canInline(name)});
    }
    if (m === 'DELETE') {
      // Xóa nội dung trước: nếu R2 lỗi giữa chừng thì dòng D1 còn đó và xóa lại được.
      await dropBlobs(env, f.id, f.chunks);
      const sh = await env.DB.prepare('SELECT token FROM tray_shares WHERE file_id = ?').bind(f.id).all<{token: string}>();
      await env.DB.batch([
        env.DB.prepare('DELETE FROM tray_shares WHERE file_id = ?').bind(f.id),
        ...sh.results.map((s) => env.DB.prepare('DELETE FROM short_links WHERE url = ?').bind(shareUrl(origin, s.token))),
        env.DB.prepare('DELETE FROM tray_files WHERE id = ?').bind(f.id),
      ]);
      return json({ok: true});
    }
    throw new HttpError(405, 'Không hỗ trợ');
  }

  if (sub === 'c' && m === 'PUT') {
    if (f.status !== 'pending') throw new HttpError(409, 'File đã tải lên xong');
    const n = int(parts[3], 'số thứ tự mảnh', 0, f.chunks - 1);
    const want = chunkLen(f.size, n);
    const declared = req.headers.get('Content-Length');
    if (declared !== null && Number(declared) !== want) throw new HttpError(400, 'Mảnh sai kích thước');
    const buf = await req.arrayBuffer();
    if (buf.byteLength !== want) throw new HttpError(400, 'Mảnh sai kích thước');
    await env.BLOBS.put(chunkKey(f.id, n), buf);
    await env.DB.prepare("UPDATE tray_files SET got_mask = got_mask | ? WHERE id = ? AND status = 'pending'").bind(2 ** n, f.id).run();
    return json({ok: true, n});
  }

  if (sub === 'done' && m === 'POST') {
    if (f.status === 'done') return json({id: f.id, name: f.name, size: f.size});
    const full = 2 ** f.chunks - 1;
    if (f.got_mask !== full) {
      const missing = Array.from({length: f.chunks}, (_, i) => i).filter((i) => !(Math.floor(f.got_mask / 2 ** i) % 2));
      throw new HttpError(409, `Còn thiếu mảnh ${missing.join(', ')}`);
    }
    await env.DB.prepare("UPDATE tray_files SET status = 'done' WHERE id = ?").bind(f.id).run();
    return json({id: f.id, name: f.name, size: f.size});
  }

  if (sub === 'raw' && (m === 'GET' || m === 'HEAD')) {
    if (f.status !== 'done') throw new HttpError(409, 'File chưa tải lên xong');
    return fileResponse(req, env, f, url.searchParams.get('dl') === '1');
  }

  if (sub === 'share' && m === 'POST') {
    if (f.status !== 'done') throw new HttpError(409, 'File chưa tải lên xong');
    const b = await body<Record<string, unknown>>(req, 1000);
    const days = Number(b.days);
    if (!SHARE_DAYS.includes(days)) throw new HttpError(400, 'Thời hạn không hợp lệ');
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM tray_shares WHERE file_id = ?').bind(f.id).first<number>('n');
    if ((c ?? 0) >= MAX_SHARES_PER_FILE) throw new HttpError(400, `Mỗi file tối đa ${MAX_SHARES_PER_FILE} link chia sẻ, hãy thu hồi bớt`);
    const t = now();
    const row: ShareRow = {token: newToken(), file_id: f.id, expires_at: days ? t + days * 86_400 : null, created_at: t};
    await env.DB.prepare('INSERT INTO tray_shares (token, file_id, expires_at, created_by, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(row.token, f.id, row.expires_at, user.id, t)
      .run();
    return json(shareView(origin, row), 201);
  }

  throw new HttpError(404, 'Không tìm thấy');
}
