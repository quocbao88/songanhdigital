/**
 * Lưu trữ mảnh file đính kèm của admin trên Cloudflare R2 (khóa files/<id>/<idx>),
 * vẫn đọc/xóa dự phòng ở bảng file_chunks (D1) cho các file cũ trước khi chuyển sang R2.
 */
import type {Env} from './http';

export const fileChunkKey = (fid: number, idx: number) => `files/${fid}/${idx}`;

export async function putFileChunk(env: Env, fid: number, idx: number, data: string): Promise<void> {
  if (env.BLOBS) {
    await env.BLOBS.put(fileChunkKey(fid, idx), data);
    return;
  }
  await env.DB.prepare('INSERT OR REPLACE INTO file_chunks (file_id, idx, data) VALUES (?, ?, ?)').bind(fid, idx, data).run();
}

export async function getFileChunk(env: Env, fid: number, idx: number): Promise<string | null> {
  if (env.BLOBS) {
    const obj = await env.BLOBS.get(fileChunkKey(fid, idx));
    if (obj) return obj.text();
  }
  return env.DB.prepare('SELECT data FROM file_chunks WHERE file_id = ? AND idx = ?').bind(fid, idx).first<string>('data');
}

export async function hasAllFileChunks(env: Env, fid: number, chunks: number): Promise<boolean> {
  if (env.BLOBS) {
    const prefix = `files/${fid}/`;
    const found = new Set<string>();
    let cursor: string | undefined;
    do {
      const page = await env.BLOBS.list({prefix, cursor});
      for (const obj of page.objects) found.add(obj.key);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    if (Array.from({length: chunks}, (_, i) => fileChunkKey(fid, i)).every((k) => found.has(k))) return true;
  }
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM file_chunks WHERE file_id = ?').bind(fid).first<number>('n');
  return n === chunks;
}

export async function dropFileBlobs(env: Env, rows: Array<{id: number; chunks: number}>): Promise<void> {
  if (!env.BLOBS || !rows.length) return;
  const keys = rows.flatMap((r) => Array.from({length: r.chunks}, (_, i) => fileChunkKey(r.id, i)));
  for (let i = 0; i < keys.length; i += 1000) {
    await env.BLOBS.delete(keys.slice(i, i + 1000));
  }
}
