/** Phát file từ các mảnh trong KV: có Range (xem video, tải tiếp), nạp từng mảnh một nên không giữ cả file trong bộ nhớ. */
import {HttpError} from '../../admin/worker/http';
import {canInline, contentDisposition, mimeOf} from './names';

/** Mỗi mảnh 10 MB: vừa dưới giới hạn body 100 MB, vừa ít lần ghi KV (gói Free chỉ có 1.000 lần ghi mỗi ngày). */
export const CHUNK = 10 * 1024 * 1024;
export const MAX_FILE = 100 * 1024 * 1024;
/** Gói Free của KV có 1 GB; chừa phần dư cho sai số. */
export const MAX_TOTAL = 900 * 1024 * 1024;
export const MAX_FILES = 300;

export const chunkKey = (id: string, n: number) => `f/${id}/${n}`;
export const chunkCount = (size: number) => Math.ceil(size / CHUNK);
export const chunkLen = (size: number, n: number) => Math.min(CHUNK, size - n * CHUNK);

export type Blobbed = {id: string; name: string; size: number};

function parseRange(h: string | null, size: number): {start: number; end: number} | 'bad' | null {
  if (!h) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(h.trim());
  if (!m) return h.includes(',') ? null : 'bad'; // nhiều đoạn một lúc: bỏ qua, trả cả file
  if (m[1] === '' && m[2] === '') return 'bad';
  let start: number;
  let end: number;
  if (m[1] === '') {
    const n = Number(m[2]);
    if (n === 0) return 'bad';
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
    if (start >= size || start > end) return 'bad';
  }
  return {start, end};
}

export async function fileResponse(req: Request, env: {BLOBS: KVNamespace}, f: Blobbed, download: boolean): Promise<Response> {
  const range = parseRange(req.headers.get('Range'), f.size);
  const base: Record<string, string> = {
    'Content-Type': mimeOf(f.name),
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': contentDisposition(download || !canInline(f.name) ? 'attachment' : 'inline', f.name),
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  };
  if (range === 'bad') return new Response(null, {status: 416, headers: {...base, 'Content-Range': `bytes */${f.size}`}});
  const {start, end} = range ?? {start: 0, end: f.size - 1};
  const headers: Record<string, string> = {...base, 'Content-Length': String(end - start + 1)};
  if (range) headers['Content-Range'] = `bytes ${start}-${end}/${f.size}`;
  const status = range ? 206 : 200;
  if (req.method === 'HEAD') return new Response(null, {status, headers});

  const first = Math.floor(start / CHUNK);
  const last = Math.floor(end / CHUNK);
  // KV nhất quán muộn: file vừa tải lên có thể chưa thấy ở mọi vùng. Kiểm mảnh đầu trước khi gửi tiêu đề để trả lỗi rõ ràng.
  const firstBuf = await env.BLOBS.get(chunkKey(f.id, first), 'arrayBuffer');
  if (!firstBuf || firstBuf.byteLength !== chunkLen(f.size, first)) throw new HttpError(503, 'File đang được đồng bộ, thử lại sau ít phút');

  let i = first;
  let pre: ArrayBuffer | null = firstBuf;
  const stream = new ReadableStream<Uint8Array>({
    async pull(ctrl) {
      const buf = pre ?? (await env.BLOBS.get(chunkKey(f.id, i), 'arrayBuffer'));
      pre = null;
      if (!buf || buf.byteLength !== chunkLen(f.size, i)) return ctrl.error(new Error('thiếu mảnh'));
      const from = i === first ? start - i * CHUNK : 0;
      const to = i === last ? end - i * CHUNK + 1 : buf.byteLength;
      ctrl.enqueue(new Uint8Array(buf, from, to - from));
      i++;
      if (i > last) ctrl.close();
    },
  });
  return new Response(stream, {status, headers});
}
