/** Danh sách đi chợ chung: ai trong nhà cũng xem, thêm, đánh dấu "đã mua" được. */
import {HttpError, body, int, isAdult, json, needAdult, now, scopeOf, str, todayVN, type Env, type User} from './http';

const DAY = 86_400;
/** So sánh tên món không phân biệt hoa thường, kể cả chữ có dấu (lower() của SQLite chỉ đổi chữ ASCII). */
const key = (t: string) => t.normalize('NFC').toLocaleLowerCase('vi').replace(/s+/g, ' ').trim();

export async function shop(req: Request, env: Env, u: User, parts: string[]) {
  const [, id] = parts;
  const m = req.method;

  if (m === 'GET' && !id) {
    const [open, bought, often] = await env.DB.batch([
      env.DB.prepare(
        `SELECT s.id, s.text, s.done, s.created_at, s.created_by, c.display_name AS by_name FROM shop_items s LEFT JOIN users c ON c.id = s.created_by
         WHERE s.done = 0 ORDER BY s.created_at LIMIT 300`,
      ),
      // Đã mua trong 2 ngày gần đây: còn hiện để bỏ chọn hoặc ghi chi tiêu.
      env.DB.prepare(
        `SELECT s.id, s.text, s.done, s.done_at, s.tx_id, d.display_name AS done_name FROM shop_items s LEFT JOIN users d ON d.id = s.done_by
         WHERE s.done = 1 AND s.done_at > ? ORDER BY s.done_at DESC LIMIT 100`,
      ).bind(now() - 2 * DAY),
      // Gợi ý "mua lại": những món hay mua trong 90 ngày.
      env.DB.prepare('SELECT text, done_at FROM shop_items WHERE done = 1 AND done_at > ? ORDER BY done_at DESC LIMIT 600').bind(now() - 90 * DAY),
    ]);
    const counts = new Map<string, {text: string; n: number}>();
    for (const r of often.results as {text: string}[]) {
      const c = counts.get(key(r.text)) ?? {text: r.text, n: 0};
      c.n++;
      counts.set(key(r.text), c);
    }
    const onList = new Set((open.results as {text: string}[]).map((r) => key(r.text)));
    const suggest = [...counts.entries()]
      .filter(([k]) => !onList.has(k))
      .sort((a, b) => b[1].n - a[1].n)
      .slice(0, 12)
      .map(([, v]) => v);
    return json({open: open.results, bought: bought.results, often: suggest});
  }

  if (m === 'POST' && !id) {
    const b = await body<{texts?: unknown}>(req, 8000);
    const texts = (Array.isArray(b.texts) ? b.texts : []).map((t) => str(t, 120, 'tên món', 1)).slice(0, 30);
    if (!texts.length) throw new HttpError(400, 'Thiếu tên món');
    // Món đang có trong danh sách (hoặc lặp trong lần thêm này) thì bỏ qua.
    const open = await env.DB.prepare('SELECT text FROM shop_items WHERE done = 0').all<{text: string}>();
    const seen = new Set(open.results.map((r) => key(r.text)));
    const fresh = texts.filter((t) => !seen.has(key(t)) && seen.add(key(t)));
    if (fresh.length) await env.DB.batch(fresh.map((t) => env.DB.prepare('INSERT INTO shop_items (text, created_by, created_at) VALUES (?, ?, ?)').bind(t, u.id, now())));
    return json({ok: true, added: fresh.length}, 201);
  }

  /** Ghi một khoản chi cho các món vừa mua (chỉ người lớn, vì thu chi là phần của người lớn). */
  if (m === 'POST' && id === 'checkout') {
    needAdult(u);
    const b = await body<Record<string, unknown>>(req, 4000);
    const ids = (Array.isArray(b.ids) ? b.ids : []).map((x) => int(x, 'món', 1)).slice(0, 100);
    if (!ids.length) throw new HttpError(400, 'Chưa chọn món nào');
    const amount = int(b.amount, 'số tiền', 1, 1e15);
    const scope = scopeOf(b.space);
    const items = await env.DB.prepare(`SELECT id, text FROM shop_items WHERE done = 1 AND tx_id IS NULL AND id IN (${ids.map(() => '?').join(',')})`)
      .bind(...ids)
      .all<{id: number; text: string}>();
    if (!items.results.length) throw new HttpError(400, 'Các món này đã được ghi chi tiêu');
    const note = `Đi chợ: ${items.results.map((i) => i.text).join(', ')}`.slice(0, 300);
    const txId = await env.DB.prepare(
      "INSERT INTO tx (date, kind, amount, currency, category, note, created_by, created_at, scope, owner_id) VALUES (?, 'out', ?, 'VND', ?, ?, ?, ?, ?, ?) RETURNING id",
    )
      .bind(todayVN(), amount, str(b.category, 40, 'danh mục') || 'Ăn uống', note, u.id, now(), scope, u.id)
      .first<number>('id');
    await env.DB.prepare(`UPDATE shop_items SET tx_id = ? WHERE id IN (${items.results.map(() => '?').join(',')})`)
      .bind(txId, ...items.results.map((i) => i.id))
      .run();
    return json({ok: true, tx_id: txId});
  }

  const sid = int(id, 'id', 1);
  if (m === 'PUT') {
    const b = await body<{done?: unknown}>(req, 500);
    const r = b.done
      ? await env.DB.prepare('UPDATE shop_items SET done = 1, done_at = ?, done_by = ? WHERE id = ?').bind(now(), u.id, sid).run()
      : await env.DB.prepare('UPDATE shop_items SET done = 0, done_at = NULL, done_by = NULL WHERE id = ? AND tx_id IS NULL').bind(sid).run();
    if (!r.meta.changes) throw new HttpError(b.done ? 404 : 409, b.done ? 'Không tìm thấy món này' : 'Món này đã được ghi vào chi tiêu');
    return json({ok: true});
  }
  if (m === 'DELETE') {
    // Ai cũng xóa được món mình vừa thêm nhầm; người lớn xóa được mọi món.
    const r = isAdult(u)
      ? await env.DB.prepare('DELETE FROM shop_items WHERE id = ?').bind(sid).run()
      : await env.DB.prepare('DELETE FROM shop_items WHERE id = ? AND created_by = ? AND done = 0').bind(sid, u.id).run();
    if (!r.meta.changes) throw new HttpError(404, 'Không tìm thấy món này');
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/** Dọn lịch sử mua quá 180 ngày (gọi từ cron). */
export const cleanShop = (env: Env) => env.DB.prepare('DELETE FROM shop_items WHERE done = 1 AND done_at < ?').bind(now() - 180 * DAY).run();
