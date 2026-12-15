/**
 * Giấy tờ có hạn: hộ chiếu, căn cước, bằng lái, đăng kiểm, bảo hiểm…
 * Người lớn trong nhà dùng chung một danh sách. Nhắc ở thẻ "Hôm nay" (còn 30 ngày trở xuống)
 * và trong bản tin sáng vào đúng các mốc còn 30, 7, 1, 0 ngày; đã hết hạn thì nhắc mỗi sáng thứ Hai.
 */
import {HttpError, body, int, isDate, json, needAdult, now, str, type Env, type User} from './http';

export const PAPER_KINDS: Record<string, string> = {
  passport: 'Hộ chiếu',
  id: 'Căn cước',
  license: 'Bằng lái xe',
  inspect: 'Đăng kiểm xe',
  carins: 'Bảo hiểm xe',
  health: 'Bảo hiểm y tế',
  life: 'Bảo hiểm nhân thọ',
  visa: 'Visa / thẻ cư trú',
  other: 'Khác',
};
const MAX_PAPERS = 200;
/** Thẻ "Hôm nay" hiện giấy tờ còn từ chừng này ngày trở xuống (và mọi giấy tờ đã hết hạn). */
export const PAPER_SOON = 30;
/** Bản tin sáng nhắc vào đúng các mốc này. */
const MAIL_MARKS = [30, 7, 1, 0];

export type Paper = {id: number; kind: string; title: string; expires: string; note: string; created_at: number; by_name: string | null};
export type PaperDue = {title: string; kind: string; expires: string; left: number};

const daysLeft = (today: string, d: string) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

/** Giấy tờ đã hết hạn hoặc còn từ PAPER_SOON ngày trở xuống, hạn gần nhất trước. */
export async function papersDue(env: Env, today: string): Promise<PaperDue[]> {
  const until = new Date(Date.parse(`${today}T00:00:00Z`) + PAPER_SOON * 86_400_000).toISOString().slice(0, 10);
  const r = await env.DB.prepare('SELECT title, kind, expires FROM papers WHERE expires <= ? ORDER BY expires, id LIMIT 50').bind(until).all<{title: string; kind: string; expires: string}>();
  return r.results.map((p) => ({...p, left: daysLeft(today, p.expires)}));
}

/** Những giấy tờ bản tin sáng hôm nay cần nhắc: đúng mốc 30/7/1/0 ngày, hoặc đã hết hạn và hôm nay là thứ Hai. */
export function papersToMail(list: PaperDue[], today: string) {
  const monday = new Date(`${today}T00:00:00Z`).getUTCDay() === 1;
  return list.filter((p) => MAIL_MARKS.includes(p.left) || (p.left < 0 && monday));
}

/** "còn 12 ngày (05/01/2027)", "hết hạn hôm nay", "đã hết hạn 3 ngày". */
export function paperWhen(p: {left: number; expires: string}) {
  const d = p.expires.split('-').reverse().join('/');
  if (p.left > 1) return `còn ${p.left} ngày (${d})`;
  if (p.left === 1) return `hết hạn ngày mai (${d})`;
  if (p.left === 0) return `hết hạn hôm nay (${d})`;
  return `đã hết hạn ${-p.left} ngày (${d})`;
}

function readPaper(b: Record<string, unknown>) {
  const kind = typeof b.kind === 'string' && b.kind in PAPER_KINDS ? b.kind : null;
  if (!kind) throw new HttpError(400, 'Loại giấy tờ không hợp lệ');
  const title = str(b.title, 120, 'tên giấy tờ', 1);
  if (!isDate(b.expires) || b.expires < '1990-01-01' || b.expires > '2100-12-31') throw new HttpError(400, 'Ngày hết hạn không hợp lệ');
  const note = str(b.note, 300, 'ghi chú');
  return {kind, title, expires: b.expires, note};
}

export async function papersApi(req: Request, env: Env, u: User, parts: string[]): Promise<Response> {
  needAdult(u);
  const m = req.method;
  const id = parts[1] ? int(parts[1], 'mã giấy tờ', 1) : null;

  if (m === 'GET' && !id) {
    const r = await env.DB.prepare(
      `SELECT p.id, p.kind, p.title, p.expires, p.note, p.created_at, u.display_name AS by_name FROM papers p
       LEFT JOIN users u ON u.id = p.created_by ORDER BY p.expires, p.id LIMIT ${MAX_PAPERS}`,
    ).all<Paper>();
    return json({papers: r.results, kinds: PAPER_KINDS});
  }

  if (m === 'POST' && !id) {
    const p = readPaper(await body<Record<string, unknown>>(req, 4000));
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM papers').first<number>('n');
    if ((count ?? 0) >= MAX_PAPERS) throw new HttpError(400, `Đã có ${MAX_PAPERS} giấy tờ, hãy xóa bớt`);
    const r = await env.DB.prepare('INSERT INTO papers (kind, title, expires, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(p.kind, p.title, p.expires, p.note, u.id, now())
      .run();
    return json({id: r.meta.last_row_id}, 201);
  }

  if (m === 'PUT' && id) {
    const p = readPaper(await body<Record<string, unknown>>(req, 4000));
    const r = await env.DB.prepare('UPDATE papers SET kind = ?, title = ?, expires = ?, note = ? WHERE id = ?').bind(p.kind, p.title, p.expires, p.note, id).run();
    if (!r.meta.changes) throw new HttpError(404, 'Không tìm thấy giấy tờ');
    return json({ok: true});
  }

  if (m === 'DELETE' && id) {
    const r = await env.DB.prepare('DELETE FROM papers WHERE id = ?').bind(id).run();
    if (!r.meta.changes) throw new HttpError(404, 'Không tìm thấy giấy tờ');
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}
