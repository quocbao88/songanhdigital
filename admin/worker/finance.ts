/** Thu chi nâng cao: khoản định kỳ hằng tháng, ngân sách theo danh mục, xuất CSV. */
import {HttpError, VISIBLE, body, int, json, needAdult, now, scopeOf, spaceParam, str, todayVN, type Env, type Scope, type User} from './http';

const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

type Rule = {id: number; scope: Scope; owner_id: number; kind: string; amount: number; currency: string; category: string; note: string; day: number};

/**
 * Tạo các khoản định kỳ đã tới ngày trong tháng này mà chưa tạo.
 * Gọi từ cron mỗi sáng và khi mở trang Thu chi. Cập nhật last_month trước, chỉ thêm khoản khi
 * cập nhật thành công (changes() = 1), nên hai lần gọi cùng lúc không tạo trùng.
 */
export async function applyRules(env: Env, today = todayVN()) {
  const month = today.slice(0, 7);
  const day = Number(today.slice(8));
  const due = await env.DB.prepare('SELECT id, scope, owner_id, kind, amount, currency, category, note, day FROM tx_rules WHERE active = 1 AND (last_month IS NULL OR last_month < ?)')
    .bind(month)
    .all<Rule>();
  const stmts: D1PreparedStatement[] = [];
  for (const r of due.results) {
    const d = Math.min(r.day, daysIn(month));
    if (day < d) continue;
    stmts.push(
      env.DB.prepare('UPDATE tx_rules SET last_month = ? WHERE id = ? AND (last_month IS NULL OR last_month < ?)').bind(month, r.id, month),
      env.DB.prepare(
        `INSERT INTO tx (date, kind, amount, currency, category, note, created_by, created_at, scope, owner_id, rule_id)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1`,
      ).bind(`${month}-${pad(d)}`, r.kind, r.amount, r.currency, r.category, r.note, r.owner_id, now(), r.scope, r.owner_id, r.id),
    );
  }
  if (stmts.length) await env.DB.batch(stmts);
  return stmts.length / 2;
}

/** Tạo luật định kỳ từ một khoản vừa thêm (ngày của khoản là ngày lặp lại hằng tháng). */
export function ruleFromTx(env: Env, u: User, scope: Scope, v: readonly [string, string, number, string, string, string]) {
  const [date, kind, amount, currency, category, note] = v;
  return env.DB.prepare(
    'INSERT INTO tx_rules (scope, owner_id, kind, amount, currency, category, note, day, last_month, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
  )
    .bind(scope, u.id, kind, amount, currency, category, note, Number(date.slice(8)), date.slice(0, 7), now())
    .first<number>('id');
}

export async function txRules(req: Request, env: Env, u: User, parts: string[]) {
  needAdult(u);
  const id = parts[1];
  if (req.method === 'GET' && !id) {
    const space = spaceParam(req, u);
    const r = await env.DB.prepare(`SELECT id, kind, amount, currency, category, note, day, active, last_month FROM tx_rules WHERE scope = ? AND ${VISIBLE()} ORDER BY active DESC, day`)
      .bind(space, u.id)
      .all();
    return json({rules: r.results});
  }
  const rid = int(id, 'id', 1);
  if (req.method === 'PUT') {
    const b = await body<Record<string, unknown>>(req, 1000);
    const r = await env.DB.prepare(`UPDATE tx_rules SET active = ? WHERE id = ? AND ${VISIBLE()}`)
      .bind(b.active ? 1 : 0, rid, u.id)
      .run();
    if (!r.meta.changes) throw new HttpError(404, 'Không tìm thấy khoản định kỳ');
    return json({ok: true});
  }
  if (req.method === 'DELETE') {
    // Giữ các khoản đã tạo, chỉ bỏ liên kết.
    const ok = await env.DB.prepare(`SELECT 1 FROM tx_rules WHERE id = ? AND ${VISIBLE()}`).bind(rid, u.id).first();
    if (!ok) throw new HttpError(404, 'Không tìm thấy khoản định kỳ');
    await env.DB.batch([env.DB.prepare('UPDATE tx SET rule_id = NULL WHERE rule_id = ?').bind(rid), env.DB.prepare('DELETE FROM tx_rules WHERE id = ?').bind(rid)]);
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/** Chủ của ngân sách: 0 với gia đình (dùng chung), id người dùng với cá nhân/công việc. */
const budgetOwner = (scope: Scope, u: User) => (scope === 'family' ? 0 : u.id);

export async function budgets(req: Request, env: Env, u: User) {
  needAdult(u);
  if (req.method === 'GET') {
    const space = spaceParam(req, u);
    const r = await env.DB.prepare('SELECT category, currency, amount FROM budgets WHERE scope = ? AND owner_id = ? ORDER BY category')
      .bind(space, budgetOwner(space, u))
      .all();
    return json({budgets: r.results});
  }
  if (req.method === 'PUT') {
    const b = await body<Record<string, unknown>>(req, 1000);
    const space = scopeOf(b.space);
    const category = str(b.category, 40, 'danh mục', 1);
    const currency = String(b.currency ?? 'VND');
    if (!['VND', 'EUR', 'USD'].includes(currency)) throw new HttpError(400, 'Đơn vị tiền không hợp lệ');
    const amount = int(b.amount ?? 0, 'ngân sách', 0, 1e15);
    const owner = budgetOwner(space, u);
    if (!amount) {
      await env.DB.prepare('DELETE FROM budgets WHERE scope = ? AND owner_id = ? AND category = ? AND currency = ?').bind(space, owner, category, currency).run();
    } else {
      await env.DB.prepare(
        `INSERT INTO budgets (scope, owner_id, category, currency, amount) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(scope, owner_id, category, currency) DO UPDATE SET amount = excluded.amount`,
      )
        .bind(space, owner, category, currency, amount)
        .run();
    }
    return json({ok: true});
  }
  throw new HttpError(405, 'Không hỗ trợ');
}

/** Các khoản trong khoảng ngày, để trình duyệt tự làm file CSV. */
export async function txExport(req: Request, env: Env, u: User) {
  needAdult(u);
  const space = spaceParam(req, u);
  const q = new URL(req.url).searchParams;
  const from = q.get('from') ?? '';
  const to = q.get('to') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new HttpError(400, 'Khoảng ngày không hợp lệ');
  const r = await env.DB.prepare(
    `SELECT t.date, t.kind, t.amount, t.currency, t.category, t.note, u.display_name AS by_name FROM tx t LEFT JOIN users u ON u.id = t.created_by
     WHERE t.date BETWEEN ? AND ? AND t.scope = ? AND ${VISIBLE('t.')} ORDER BY t.date, t.id LIMIT 20000`,
  )
    .bind(from, to, space, u.id)
    .all();
  return json({items: r.results});
}
