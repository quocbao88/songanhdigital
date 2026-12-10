/** Thu chi nâng cao: khoản định kỳ hằng tháng, ngân sách theo danh mục, xuất CSV. */
import {HttpError, MONEY_SCOPE, VISIBLE, body, int, json, needAdult, now, str, todayVN, type Env, type Scope, type User} from './http';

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
    const space = MONEY_SCOPE;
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
    const space = MONEY_SCOPE;
    const r = await env.DB.prepare('SELECT category, currency, amount FROM budgets WHERE scope = ? AND owner_id = ? ORDER BY category')
      .bind(space, budgetOwner(space, u))
      .all();
    return json({budgets: r.results});
  }
  if (req.method === 'PUT') {
    const b = await body<Record<string, unknown>>(req, 1000);
    const space = MONEY_SCOPE;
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
  const space = MONEY_SCOPE;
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

/* ---------------- Báo cáo thu chi ---------------- */

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
/** Cộng n tháng vào "YYYY-MM". */
export function addMonths(m: string, n: number) {
  const i = Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1 + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
}
const span = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5)) - Number(from.slice(5)) + 1;

/** Tỷ giá quy về VND (giá mua chuyển khoản), đọc từ bản đã lưu cho thông tin nhanh; không gọi ra ngoài. */
async function vndRates(env: Env) {
  const rates: Record<string, number> = {VND: 1};
  let time: string | null = null;
  const row = await env.DB.prepare("SELECT value FROM ext_cache WHERE key = 'fx'").first<{value: string}>();
  if (row) {
    try {
      const fx = JSON.parse(row.value) as {time: string | null; rates: {code: string; transfer: number | null; mid?: number | null; sell: number | null}[]};
      time = fx.time;
      for (const r of fx.rates) {
        const v = r.transfer ?? r.mid ?? r.sell;
        if (v) rates[r.code] = v;
      }
    } catch {
      /* bản lưu hỏng: bỏ qua, dùng giá chốt bên dưới */
    }
  }
  for (const [code, kind] of [['EUR', 'eur_transfer'], ['USD', 'usd_sell']] as const) {
    if (rates[code]) continue;
    const d = await env.DB.prepare('SELECT value, date FROM ext_daily WHERE kind = ? ORDER BY date DESC LIMIT 1').bind(kind).first<{value: number; date: string}>();
    if (d) {
      rates[code] = d.value;
      time ??= d.date;
    }
  }
  return {rates, time};
}

/**
 * Số liệu báo cáo cho khoảng tháng from..to: tổng theo tháng (cả kỳ trước để so sánh và 12 tháng gần nhất cho biểu đồ),
 * chi theo danh mục (kỳ này và kỳ trước), chi cố định / linh hoạt, ai ghi chi, khoản chi lớn nhất.
 * Chỉ trả số đã cộng theo nhóm; quy đổi tiền và vẽ biểu đồ làm ở trình duyệt.
 */
export async function txReport(req: Request, env: Env, u: User) {
  needAdult(u);
  const q = new URL(req.url).searchParams;
  const from = q.get('from') ?? '';
  const to = q.get('to') ?? '';
  if (!MONTH.test(from) || !MONTH.test(to) || from > to) throw new HttpError(400, 'Khoảng tháng không hợp lệ');
  const n = span(from, to);
  if (n > 36) throw new HttpError(400, 'Báo cáo tối đa 36 tháng');
  const prevFrom = addMonths(from, -n);
  const prevTo = addMonths(from, -1);
  const seriesFrom = addMonths(to, -(Math.max(12, n) - 1));
  const scanFrom = prevFrom < seriesFrom ? prevFrom : seriesFrom;
  const d = (m: string, end = false) => `${m}-${end ? '31' : '01'}`;
  const s = MONEY_SCOPE;
  const [monthly, cats, fixed, people, top] = await env.DB.batch([
    env.DB.prepare(
      `SELECT substr(date, 1, 7) AS month, currency, kind, SUM(amount) AS total FROM tx
       WHERE date BETWEEN ? AND ? AND scope = ? GROUP BY month, currency, kind ORDER BY month`,
    ).bind(d(scanFrom), d(to, true), s),
    env.DB.prepare(
      `SELECT CASE WHEN date >= ? THEN 'cur' ELSE 'prev' END AS period, currency, category, SUM(amount) AS total, COUNT(*) AS n FROM tx
       WHERE kind = 'out' AND date BETWEEN ? AND ? AND scope = ? GROUP BY period, currency, category`,
    ).bind(d(from), d(prevFrom), d(to, true), s),
    env.DB.prepare(
      `SELECT currency, rule_id IS NOT NULL AS fixed, SUM(amount) AS total FROM tx
       WHERE kind = 'out' AND date BETWEEN ? AND ? AND scope = ? GROUP BY currency, fixed`,
    ).bind(d(from), d(to, true), s),
    env.DB.prepare(
      `SELECT t.created_by AS id, COALESCE(u.display_name, 'Không rõ') AS name, t.currency, SUM(t.amount) AS total FROM tx t LEFT JOIN users u ON u.id = t.created_by
       WHERE t.kind = 'out' AND t.date BETWEEN ? AND ? AND t.scope = ? GROUP BY t.created_by, t.currency`,
    ).bind(d(from), d(to, true), s),
    env.DB.prepare(
      `SELECT id, date, amount, currency, category, note FROM (
         SELECT id, date, amount, currency, category, note, ROW_NUMBER() OVER (PARTITION BY currency ORDER BY amount DESC, id) AS rn FROM tx
         WHERE kind = 'out' AND date BETWEEN ? AND ? AND scope = ?) WHERE rn <= 5`,
    ).bind(d(from), d(to, true), s),
  ]);
  const fx = await vndRates(env);
  return json({
    from,
    to,
    prevFrom,
    prevTo,
    seriesFrom,
    monthly: monthly.results,
    cats: cats.results,
    fixed: fixed.results,
    people: people.results,
    top: top.results,
    fx,
  });
}
