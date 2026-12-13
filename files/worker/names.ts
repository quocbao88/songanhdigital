/** Tên file, loại nội dung và cách trình duyệt được phép mở file. Loại nội dung suy từ đuôi file, không tin lời client. */
import {HttpError} from '../../admin/worker/http';

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain; charset=utf-8',
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  rtf: 'application/rtf',
  csv: 'text/csv; charset=utf-8',
  zip: 'application/zip',
};

/**
 * Chỉ các loại này được mở thẳng trong trình duyệt. HTML, SVG, JS… không có ở đây nên luôn bị bắt tải xuống:
 * file được phục vụ cùng tên miền với cookie đăng nhập, mở HTML tải lên sẽ chạy được mã trong phiên của người xem.
 */
const INLINE = new Set(['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'txt', 'mp4', 'mp3']);

export const extOf = (name: string) => {
  const i = name.lastIndexOf('.');
  return i > 0 && i < name.length - 1 ? name.slice(i + 1).toLowerCase() : '';
};
export const mimeOf = (name: string) => MIME[extOf(name)] ?? 'application/octet-stream';
export const canInline = (name: string) => INLINE.has(extOf(name));

/** Làm sạch tên file: bỏ ký tự điều khiển, ký tự đảo chiều chữ, dấu gạch chéo; cắt còn 120 ký tự nhưng giữ đuôi. */
export function cleanName(raw: unknown): string {
  let s = typeof raw === 'string' ? raw.normalize('NFC') : '';
  s = s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\\/]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  if (!s) throw new HttpError(400, 'Thiếu tên file');
  if (s.length > 120) {
    const e = extOf(s);
    const ext = e && e.length <= 10 ? `.${e}` : '';
    s = s.slice(0, 120 - ext.length).trimEnd() + ext;
  }
  return s;
}

export function contentDisposition(kind: 'inline' | 'attachment', name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\%]/g, '_');
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
