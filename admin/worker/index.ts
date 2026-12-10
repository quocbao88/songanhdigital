import {learnImage} from './images';
import {SESSION_COOKIE, SESSION_TTL, hashPassword, newToken, readCookie, sessionCookie, tokenId, verifyPassword} from './auth';
import {events, icsFeed, icsManage} from './calendar';
import {digestApi, scheduled} from './digest';
import {glanceApi} from './glance';
import {goldApi} from './gold';
import {applyRules, budgets, ruleFromTx, txExport, txReport, txRules} from './finance';
import {shop} from './shop';
import {
  HttpError,
  ROLES,
  USER_COLS,
  VI_REPEAT,
  VISIBLE,
  body,
  dateOrNull,
  int,
  intOrNull,
  isAdult,
  json,
  needAdult,
  nextDate,
  now,
  MONEY_SCOPE,
  scopeOf,
  spaceParam,
  str,
  todayVN,
  type Env,
  type Role,
  type Scope,
  type User,
} from './http';

/* ---------------- Đăng nhập ---------------- */

const FAIL_WINDOW = 15 * 60;
const LIMITS = {u: 5, ip: 20};

async function checkFails(db: D1Database, keys: string[]) {
  const rows = await db
    .prepare(`SELECT key, count, first_at FROM login_fails WHERE key IN (${keys.map(() => '?').join(',')})`)
    .bind(...keys)
    .all<{key: string; count: number; first_at: number}>();
  for (const r of rows.results) {
    const limit = r.key.startsWith('u:') ? LIMITS.u : LIMITS.ip;
    const left = r.first_at + FAIL_WINDOW - now();
    if (left > 0 && r.count >= limit) throw new HttpError(429, `Sai quá nhiều lần. Thử lại sau ${Math.ceil(left / 60)} phút.`);
  }
}

async function addFail(db: D1Database, keys: string[]) {
  const t = now();
  await db.batch(
    keys.map((k) =>
      db
        .prepare(
          `INSERT INTO login_fails (key, count, first_at) VALUES (?1, 1, ?2)
           ON CONFLICT(key) DO UPDATE SET
             count = CASE WHEN first_at < ?2 - ${FAIL_WINDOW} THEN 1 ELSE count + 1 END,
             first_at = CASE WHEN first_at < ?2 - ${FAIL_WINDOW} THEN ?2 ELSE first_at END`,
        )
        .bind(k, t),
    ),
  );
}

async function login(req: Request, env: Env) {
  const b = await body<{username?: string; password?: string}>(req, 2000);
  const username = str(b.username, 64, 'tên đăng nhập', 1).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  const keys = [`u:${username}`, `ip:${ip}`];
  await checkFails(env.DB, keys);

  // Lần đầu chưa có ai: tạo tài khoản admin / admin, bắt buộc đổi mật khẩu ngay.
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first<number>('n');
  if (!count) {
    await env.DB.prepare("INSERT OR IGNORE INTO users (username, display_name, pass, is_admin, role, must_change, created_at) VALUES (?, ?, ?, 1, 'admin', 1, ?)")
      .bind('admin', 'Quản trị', await hashPassword('admin'), now())
      .run();
  }

  const row = await env.DB.prepare('SELECT id, pass FROM users WHERE username = ?').bind(username).first<{id: number; pass: string}>();
  // Vừa tạo tài khoản mặc định thì so trực tiếp, khỏi băm lần hai (giữ trong giới hạn CPU gói free).
  const ok = !count && username === 'admin' ? password === 'admin' : await verifyPassword(password, row?.pass ?? null);
  if (!row || !ok) {
    await addFail(env.DB, keys);
    throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu');
  }

  const token = newToken();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM login_fails WHERE key = ?').bind(keys[0]),
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()),
    env.DB.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)').bind(await tokenId(token), row.id, now() + SESSION_TTL),
  ]);
  const user = await env.DB.prepare(`SELECT ${USER_COLS} FROM users u WHERE u.id = ?`).bind(row.id).first<User>();
  return json({user}, 200, {'Set-Cookie': sessionCookie(token)});
}

async function currentUser(req: Request, env: Env): Promise<{user: User; sid: string} | null> {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const sid = await tokenId(token);
  const user = await env.DB.prepare(
    `SELECT ${USER_COLS}
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > ?`,
  )
    .bind(sid, now())
    .first<User>();
  return user ? {user, sid} : null;
}

async function changePassword(req: Request, env: Env, user: User, sid: string) {
  const b = await body<{current?: string; next?: string}>(req, 2000);
  const next = typeof b.next === 'string' ? b.next : '';
  if (next.length < 8) throw new HttpError(400, 'Mật khẩu mới cần ít nhất 8 ký tự');
  if (next.length > 200) throw new HttpError(400, 'Mật khẩu quá dài');
  if (next.toLowerCase() === user.username.toLowerCase() || next === 'admin') throw new HttpError(400, 'Mật khẩu mới quá dễ đoán');
  const row = await env.DB.prepare('SELECT pass FROM users WHERE id = ?').bind(user.id).first<{pass: string}>();
  if (!(await verifyPassword(typeof b.current === 'string' ? b.current : '', row?.pass ?? null))) throw new HttpError(400, 'Mật khẩu hiện tại không đúng');
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET pass = ?, must_change = 0 WHERE id = ?').bind(await hashPassword(next), user.id),
    // Đăng xuất mọi thiết bị khác.
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').bind(user.id, sid),
  ]);
  return json({ok: true});
}

/** Bỏ qua kết quả "0 dòng bị đổi" bằng lỗi 404 (không có hoặc không được phép xem). */
const touched = (r: D1Result, what: string) => {
  if (!r.meta.changes) throw new HttpError(404, `Không tìm thấy ${what}`);
};

/* ---------------- Ghi chú ---------------- */

async function notes(req: Request, env: Env, u: User, parts: string[]) {
  needAdult(u);
  const id = parts[1];
  const m = req.method;
  if (m === 'GET' && !id) {
    const space = spaceParam(req, u);
    const [n, p] = await env.DB.batch([
      env.DB.prepare(
        `SELECT n.id, n.title, n.body, n.pinned, n.updated_at, n.scope, u.display_name AS by_name
         FROM notes n LEFT JOIN users u ON u.id = n.updated_by
         WHERE n.scope = ? AND ${VISIBLE('n.')} ORDER BY n.pinned DESC, n.updated_at DESC LIMIT 500`,
      ).bind(space, u.id),
      env.DB.prepare(
        `SELECT f.id, f.note_id, f.name, f.type, f.size, f.chunks FROM files f JOIN notes n ON n.id = f.note_id
         WHERE f.complete = 1 AND n.scope = ? AND ${VISIBLE('n.')} ORDER BY f.id`,
      ).bind(space, u.id),
    ]);
    return json({notes: n.results, photos: p.results});
  }
  if (m === 'POST' && !id) {
    const b = await body<Record<string, unknown>>(req, 60_000);
    const r = await env.DB.prepare('INSERT INTO notes (title, body, pinned, updated_at, updated_by, scope, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id')
      .bind(str(b.title, 200, 'tiêu đề'), str(b.body, 50_000, 'nội dung'), b.pinned ? 1 : 0, now(), u.id, scopeOf(b.space), u.id)
      .first<number>('id');
    return json({id: r}, 201);
  }
  const nid = int(id, 'id', 1);
  if (m === 'PUT') {
    const b = await body<Record<string, unknown>>(req, 60_000);
    const r = await env.DB.prepare(`UPDATE notes SET title = ?, body = ?, pinned = ?, updated_at = ?, updated_by = ? WHERE id = ? AND ${VISIBLE()}`)
      .bind(str(b.title, 200, 'tiêu đề'), str(b.body, 50_000, 'nội dung'), b.pinned ? 1 : 0, now(), u.id, nid, u.id)
      .run();
    touched(r, 'ghi chú');
    return json({ok: true});
  }
  if (m === 'DELETE') {
    // Ảnh của ghi chú bị xóa theo (khóa ngoại ON DELETE CASCADE, cả các mảnh dữ liệu).
    const ok = await env.DB.prepare(`SELECT 1 FROM notes WHERE id = ? AND ${VISIBLE()}`).bind(nid, u.id).first();
    if (!ok) throw new HttpError(404, 'Không tìm thấy ghi chú');
    await env.DB.batch([
      env.DB.prepare('DELETE FROM file_chunks WHERE file_id IN (SELECT id FROM files WHERE note_id = ?)').bind(nid),
      env.DB.prepare('DELETE FROM files WHERE note_id = ?').bind(nid),
      env.DB.prepare('DELETE FROM notes WHERE id = ?').bind(nid),
    ]);
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/* ---------------- Việc cần làm ---------------- */

type TodoRow = {
  id: number;
  text: string;
  done: number;
  scope: Scope;
  owner_id: number;
  assignee_id: number | null;
  due: string | null;
  repeat: string;
  anchor_day: number | null;
  spawned_id: number | null;
};

const TODO_SELECT = `SELECT t.id, t.text, t.done, t.created_at, t.done_at, t.scope, t.assignee_id, t.due, t.repeat,
  a.display_name AS assignee_name, c.display_name AS by_name
  FROM todos t LEFT JOIN users a ON a.id = t.assignee_id LEFT JOIN users c ON c.id = t.created_by`;
const TODO_ORDER = `ORDER BY t.done ASC, CASE WHEN t.done = 0 AND t.due IS NULL THEN 1 ELSE 0 END, t.due ASC, COALESCE(t.done_at, t.created_at) DESC LIMIT 500`;

async function readTodo(b: Record<string, unknown>, env: Env, u: User, scope: Scope) {
  const repeat = String(b.repeat ?? '');
  if (!VI_REPEAT.includes(repeat)) throw new HttpError(400, 'Kiểu lặp lại không hợp lệ');
  let due = dateOrNull(b.due, 'hạn');
  if (repeat && !due) due = todayVN(); // việc lặp lại luôn có hạn để biết lần sau
  const assignee = intOrNull(b.assignee_id, 'người làm', 1);
  if (assignee !== null) {
    if (scope !== 'family' && assignee !== u.id) throw new HttpError(400, 'Việc riêng chỉ giao cho chính mình');
    if (!(await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(assignee).first())) throw new HttpError(400, 'Không có thành viên này');
  }
  return {text: str(b.text, 500, 'nội dung', 1), assignee, due, repeat, anchor: due && (repeat === 'monthly' || repeat === 'yearly') ? Number(due.slice(8)) : null};
}

async function todos(req: Request, env: Env, u: User, parts: string[]) {
  const id = parts[1];
  const m = req.method;
  if (m === 'GET' && !id) {
    if (!isAdult(u)) {
      // Trẻ em, khách: chỉ việc gia đình giao cho mình.
      const r = await env.DB.prepare(`${TODO_SELECT} WHERE t.scope = 'family' AND t.assignee_id = ? ${TODO_ORDER}`).bind(u.id).all();
      return json({todos: r.results, today: todayVN()});
    }
    const space = spaceParam(req, u);
    const r = await env.DB.prepare(`${TODO_SELECT} WHERE t.scope = ? AND ${VISIBLE('t.')} ${TODO_ORDER}`).bind(space, u.id).all();
    return json({todos: r.results, today: todayVN()});
  }
  if (m === 'POST' && id === 'clear-done') {
    needAdult(u);
    const space = scopeOf((await body<Record<string, unknown>>(req, 200)).space);
    await env.DB.prepare(`DELETE FROM todos WHERE done = 1 AND scope = ? AND ${VISIBLE()}`).bind(space, u.id).run();
    return json({ok: true});
  }
  if (m === 'POST' && !id) {
    needAdult(u);
    const b = await body<Record<string, unknown>>(req, 4000);
    const scope = scopeOf(b.space);
    const t = await readTodo(b, env, u, scope);
    const r = await env.DB.prepare(
      'INSERT INTO todos (text, created_at, created_by, scope, owner_id, assignee_id, due, repeat, anchor_day) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
    )
      .bind(t.text, now(), u.id, scope, u.id, t.assignee, t.due, t.repeat, t.anchor)
      .first<number>('id');
    return json({id: r}, 201);
  }

  const tid = int(id, 'id', 1);
  const row = await env.DB.prepare('SELECT id, text, done, scope, owner_id, assignee_id, due, repeat, anchor_day, spawned_id FROM todos WHERE id = ?')
    .bind(tid)
    .first<TodoRow>();
  const mayView = row && (isAdult(u) ? row.scope === 'family' || row.owner_id === u.id : row.scope === 'family' && row.assignee_id === u.id);
  if (!row || !mayView) throw new HttpError(404, 'Không tìm thấy việc');

  if (m === 'PUT') {
    const b = await body<Record<string, unknown>>(req, 4000);
    const stmts: D1PreparedStatement[] = [];
    // Sửa nội dung: chỉ người lớn.
    if (typeof b.text === 'string') {
      needAdult(u);
      const t = await readTodo(b, env, u, row.scope);
      stmts.push(
        env.DB.prepare('UPDATE todos SET text = ?, assignee_id = ?, due = ?, repeat = ?, anchor_day = ? WHERE id = ?').bind(t.text, t.assignee, t.due, t.repeat, t.anchor, tid),
      );
      Object.assign(row, {text: t.text, assignee_id: t.assignee, due: t.due, repeat: t.repeat, anchor_day: t.anchor});
    }
    if (typeof b.done === 'boolean' && b.done !== !!row.done) {
      if (b.done) {
        stmts.push(env.DB.prepare('UPDATE todos SET done = 1, done_at = ? WHERE id = ?').bind(now(), tid));
        // Việc lặp lại: tạo lần tiếp theo, nhớ lại để bỏ chọn thì xóa được.
        if (row.repeat && row.due) {
          const next = nextDate(row.due, row.repeat, row.anchor_day);
          stmts.push(
            env.DB.prepare(
              `INSERT INTO todos (text, created_at, created_by, scope, owner_id, assignee_id, due, repeat, anchor_day)
               SELECT text, ?, created_by, scope, owner_id, assignee_id, ?, repeat, anchor_day FROM todos WHERE id = ?`,
            ).bind(now(), next, tid),
            env.DB.prepare('UPDATE todos SET spawned_id = last_insert_rowid() WHERE id = ?').bind(tid),
          );
        }
      } else {
        if (row.spawned_id) stmts.push(env.DB.prepare('DELETE FROM todos WHERE id = ? AND done = 0').bind(row.spawned_id));
        stmts.push(env.DB.prepare('UPDATE todos SET done = 0, done_at = NULL, spawned_id = NULL WHERE id = ?').bind(tid));
      }
    }
    if (stmts.length) await env.DB.batch(stmts);
    return json({ok: true});
  }
  if (m === 'DELETE') {
    needAdult(u);
    await env.DB.prepare('DELETE FROM todos WHERE id = ?').bind(tid).run();
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/* ---------------- Thu chi ---------------- */

const CURRENCIES = ['VND', 'EUR', 'USD'];

async function money(req: Request, env: Env, u: User, parts: string[]) {
  needAdult(u);
  const id = parts[1];
  const m = req.method;
  if (m === 'GET' && id === 'export') return txExport(req, env, u);
  if (m === 'GET' && id === 'report') return txReport(req, env, u);
  if (m === 'GET' && !id) {
    const space = MONEY_SCOPE;
    const month = new URL(req.url).searchParams.get('month') ?? '';
    if (!/^\d{4}-\d{2}$/.test(month)) throw new HttpError(400, 'Tháng không hợp lệ');
    // Khoản định kỳ tới ngày mà cron chưa kịp tạo (ví dụ vừa thêm luật): tạo luôn.
    await applyRules(env);
    const [items, sum, photos] = await env.DB.batch([
      env.DB.prepare(
        `SELECT t.*, u.display_name AS by_name FROM tx t LEFT JOIN users u ON u.id = t.created_by
         WHERE substr(t.date, 1, 7) = ? AND t.scope = ? AND ${VISIBLE('t.')} ORDER BY t.date DESC, t.id DESC`,
      ).bind(month, space, u.id),
      env.DB.prepare(
        `SELECT currency, kind, category, SUM(amount) AS total FROM tx
         WHERE substr(date, 1, 7) = ? AND scope = ? AND ${VISIBLE()} GROUP BY currency, kind, category ORDER BY total DESC`,
      ).bind(month, space, u.id),
      env.DB.prepare(
        `SELECT f.id, f.tx_id, f.name, f.type, f.size, f.chunks FROM files f JOIN tx t ON t.id = f.tx_id
         WHERE f.complete = 1 AND substr(t.date, 1, 7) = ? AND t.scope = ? AND ${VISIBLE('t.')} ORDER BY f.id`,
      ).bind(month, space, u.id),
    ]);
    return json({items: items.results, summary: sum.results, photos: photos.results});
  }
  const read = async () => {
    const b = await body<Record<string, unknown>>(req, 4000);
    const date = dateOrNull(b.date, 'ngày');
    if (!date) throw new HttpError(400, 'Thiếu ngày');
    const kind = b.kind === 'in' ? 'in' : b.kind === 'out' ? 'out' : null;
    if (!kind) throw new HttpError(400, 'Loại thu/chi không hợp lệ');
    const currency = String(b.currency ?? 'VND');
    if (!CURRENCIES.includes(currency)) throw new HttpError(400, 'Đơn vị tiền không hợp lệ');
    return {v: [date, kind, int(b.amount, 'số tiền', 1, 1e15), currency, str(b.category, 40, 'danh mục', 1), str(b.note, 300, 'ghi chú')] as const, monthly: !!b.repeat_monthly};
  };
  if (m === 'POST' && !id) {
    const {v, monthly} = await read();
    const scope = MONEY_SCOPE;
    // "Lặp lại hằng tháng": khoản này là lần đầu, các tháng sau tự tạo vào cùng ngày.
    const rule = monthly ? await ruleFromTx(env, u, scope, v) : null;
    const r = await env.DB.prepare('INSERT INTO tx (date, kind, amount, currency, category, note, created_by, created_at, scope, owner_id, rule_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
      .bind(...v, u.id, now(), scope, u.id, rule)
      .first<number>('id');
    return json({id: r}, 201);
  }
  const tid = int(id, 'id', 1);
  if (m === 'PUT') {
    const {v} = await read();
    touched(
      await env.DB.prepare(`UPDATE tx SET date = ?, kind = ?, amount = ?, currency = ?, category = ?, note = ? WHERE id = ? AND ${VISIBLE()}`)
        .bind(...v, tid, u.id)
        .run(),
      'khoản thu chi',
    );
    return json({ok: true});
  }
  if (m === 'DELETE') {
    const ok = await env.DB.prepare(`SELECT 1 FROM tx WHERE id = ? AND ${VISIBLE()}`).bind(tid, u.id).first();
    if (!ok) throw new HttpError(404, 'Không tìm thấy khoản thu chi');
    // Xóa cả ảnh hóa đơn, bỏ liên kết với danh sách đi chợ.
    await env.DB.batch([
      env.DB.prepare('DELETE FROM file_chunks WHERE file_id IN (SELECT id FROM files WHERE tx_id = ?)').bind(tid),
      env.DB.prepare('DELETE FROM files WHERE tx_id = ?').bind(tid),
      env.DB.prepare('UPDATE shop_items SET tx_id = NULL WHERE tx_id = ?').bind(tid),
      env.DB.prepare('DELETE FROM tx WHERE id = ?').bind(tid),
    ]);
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/* ---------------- Link & tài liệu (kể cả ảnh gắn vào ghi chú) ---------------- */

const MAX_FILE = 10 * 1024 * 1024;
const MAX_CHUNKS = 32;

async function docs(req: Request, env: Env, u: User, parts: string[]) {
  needAdult(u);
  const [res, id, sub, idx] = parts;
  const m = req.method;
  if (res === 'links') {
    if (m === 'GET' && !id) {
      const space = spaceParam(req, u);
      const r = await env.DB.prepare(
        `SELECT l.*, u.display_name AS by_name FROM links l LEFT JOIN users u ON u.id = l.created_by
         WHERE l.scope = ? AND ${VISIBLE('l.')} ORDER BY l.created_at DESC LIMIT 1000`,
      )
        .bind(space, u.id)
        .all();
      return json({links: r.results});
    }
    if (m === 'POST' && !id) {
      const b = await body<Record<string, unknown>>(req, 6000);
      const url = str(b.url, 2000, 'đường dẫn', 1);
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        throw new HttpError(400, 'Đường dẫn không hợp lệ');
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new HttpError(400, 'Chỉ nhận đường dẫn http hoặc https');
      const r = await env.DB.prepare('INSERT INTO links (title, url, tag, created_by, created_at, scope, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id')
        .bind(str(b.title, 200, 'tên') || parsed.hostname, parsed.toString(), str(b.tag, 40, 'nhãn'), u.id, now(), scopeOf(b.space), u.id)
        .first<number>('id');
      return json({id: r}, 201);
    }
    if (m === 'DELETE') {
      touched(await env.DB.prepare(`DELETE FROM links WHERE id = ? AND ${VISIBLE()}`).bind(int(id, 'id', 1), u.id).run(), 'link');
      return json({ok: true});
    }
  }
  if (res === 'files') {
    if (m === 'GET' && !id) {
      const space = spaceParam(req, u);
      // Dọn các lần tải lên bị bỏ dở quá một ngày.
      const stale = now() - 86_400;
      await env.DB.batch([
        env.DB.prepare('DELETE FROM file_chunks WHERE file_id IN (SELECT id FROM files WHERE complete = 0 AND created_at < ?)').bind(stale),
        env.DB.prepare('DELETE FROM files WHERE complete = 0 AND created_at < ?').bind(stale),
      ]);
      const r = await env.DB.prepare(
        `SELECT f.id, f.name, f.type, f.size, f.chunks, f.created_at, u.display_name AS by_name FROM files f LEFT JOIN users u ON u.id = f.created_by
         WHERE f.complete = 1 AND f.note_id IS NULL AND f.tx_id IS NULL AND f.gold_id IS NULL AND f.scope = ? AND ${VISIBLE('f.')} ORDER BY f.created_at DESC`,
      )
        .bind(space, u.id)
        .all();
      return json({files: r.results});
    }
    if (m === 'POST' && !id) {
      const b = await body<Record<string, unknown>>(req, 4000);
      const size = int(b.size, 'dung lượng', 1, MAX_FILE);
      const chunks = int(b.chunks, 'số mảnh', 1, MAX_CHUNKS);
      const type = str(b.type, 120, 'kiểu file') || 'application/octet-stream';
      // Ảnh của ghi chú: theo không gian của ghi chú đó.
      const noteId = intOrNull(b.note_id, 'ghi chú', 1);
      const txId = intOrNull(b.tx_id, 'khoản thu chi', 1);
      const goldId = noteId === null && txId === null ? intOrNull(b.gold_id, 'lần tích lũy vàng', 1) : null;
      let scope = scopeOf(b.space);
      if (goldId !== null) {
        // Ảnh sổ vàng: chỉ người lớn, nằm trong sổ chung.
        needAdult(u);
        if (!type.startsWith('image/')) throw new HttpError(400, 'Chỉ gắn được ảnh');
        if (!(await env.DB.prepare('SELECT 1 FROM gold_lots WHERE id = ?').bind(goldId).first())) throw new HttpError(404, 'Không tìm thấy lần tích lũy này');
        scope = MONEY_SCOPE;
      }
      if (noteId !== null || txId !== null) {
        if (!type.startsWith('image/')) throw new HttpError(400, 'Chỉ gắn được ảnh');
        const owner = noteId !== null
          ? await env.DB.prepare(`SELECT scope FROM notes WHERE id = ? AND ${VISIBLE()}`).bind(noteId, u.id).first<{scope: Scope}>()
          : await env.DB.prepare(`SELECT scope FROM tx WHERE id = ? AND ${VISIBLE()}`).bind(txId, u.id).first<{scope: Scope}>();
        if (!owner) throw new HttpError(404, noteId !== null ? 'Không tìm thấy ghi chú' : 'Không tìm thấy khoản thu chi');
        scope = owner.scope;
      }
      const r = await env.DB.prepare('INSERT INTO files (name, type, size, chunks, created_by, created_at, scope, owner_id, note_id, tx_id, gold_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
        .bind(str(b.name, 200, 'tên file', 1), type, size, chunks, u.id, now(), scope, u.id, noteId, noteId === null ? txId : null, goldId)
        .first<number>('id');
      return json({id: r}, 201);
    }
    const fid = int(id, 'id', 1);
    const file = await env.DB.prepare(`SELECT id, name, type, size, chunks, complete, tx_id, gold_id FROM files WHERE id = ? AND ${VISIBLE()}`)
      .bind(fid, u.id)
      .first<{id: number; name: string; type: string; size: number; chunks: number; complete: number; tx_id: number | null; gold_id: number | null}>();
    if (!file) throw new HttpError(404, 'Không tìm thấy file');
    // Ảnh hóa đơn thu chi và sổ vàng: chỉ người lớn (trẻ em, khách không xem được dù biết số file).
    if (file.tx_id !== null || file.gold_id !== null) needAdult(u);
    if (sub === 'chunks') {
      const i = int(idx, 'mảnh', 0, file.chunks - 1);
      if (m === 'PUT') {
        if (file.complete) throw new HttpError(409, 'File đã hoàn tất');
        const b = await body<{data?: string}>(req, 1_000_000);
        const data = typeof b.data === 'string' ? b.data : '';
        if (!data || !/^[A-Za-z0-9+/=]+$/.test(data)) throw new HttpError(400, 'Dữ liệu mảnh không hợp lệ');
        await env.DB.prepare('INSERT OR REPLACE INTO file_chunks (file_id, idx, data) VALUES (?, ?, ?)').bind(fid, i, data).run();
        return json({ok: true});
      }
      if (m === 'GET') {
        if (!file.complete) throw new HttpError(409, 'File chưa tải lên xong');
        const data = await env.DB.prepare('SELECT data FROM file_chunks WHERE file_id = ? AND idx = ?').bind(fid, i).first<string>('data');
        if (data == null) throw new HttpError(404, 'Thiếu mảnh dữ liệu');
        return json({data});
      }
    }
    if (sub === 'complete' && m === 'POST') {
      const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM file_chunks WHERE file_id = ?').bind(fid).first<number>('n');
      if (n !== file.chunks) throw new HttpError(400, 'Tải lên chưa đủ dữ liệu');
      await env.DB.prepare('UPDATE files SET complete = 1 WHERE id = ?').bind(fid).run();
      return json({ok: true});
    }
    if (!sub && m === 'GET') return json({file});
    if (!sub && m === 'DELETE') {
      await env.DB.batch([env.DB.prepare('DELETE FROM file_chunks WHERE file_id = ?').bind(fid), env.DB.prepare('DELETE FROM files WHERE id = ?').bind(fid)]);
      return json({ok: true});
    }
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/* ---------------- Ôn luyện tiếng Anh ---------------- */

async function learn(req: Request, env: Env, user: User, parts: string[]) {
  if (parts[1] === 'img' && req.method === 'GET') {
    const res = learnImage(parts[2] ?? '');
    if (!res) throw new HttpError(404, 'Không có ảnh này');
    return res;
  }
  if (req.method === 'GET') {
    const r = await env.DB.prepare(
      `SELECT r.module, r.score, r.total, r.created_at, u.display_name AS by_name, r.user_id
       FROM learn_results r JOIN users u ON u.id = r.user_id
       ORDER BY r.created_at DESC LIMIT 200`,
    ).all();
    return json({results: r.results});
  }
  if (req.method === 'POST') {
    const b = await body<Record<string, unknown>>(req, 1000);
    const total = int(b.total, 'tổng số câu', 1, 100);
    await env.DB.prepare('INSERT INTO learn_results (user_id, module, score, total, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(user.id, str(b.module, 40, 'bài', 1), int(b.score, 'điểm', 0, total), total, now())
      .run();
    return json({ok: true}, 201);
  }
  throw new HttpError(405, 'Không hỗ trợ');
}

/* ---------------- Thành viên ---------------- */

/** Danh sách tên để giao việc, gắn sự kiện (ai đăng nhập cũng xem được, không có thông tin nhạy cảm). */
async function members(env: Env) {
  const r = await env.DB.prepare('SELECT id, display_name, role FROM users ORDER BY id').all();
  return json({members: r.results});
}

const roleOf = (v: unknown): Role => {
  if (!ROLES.includes(v as Role)) throw new HttpError(400, 'Vai trò không hợp lệ');
  return v as Role;
};

async function users(req: Request, env: Env, me: User, parts: string[]) {
  if (me.role !== 'admin') throw new HttpError(403, 'Chỉ quản trị viên được làm việc này');
  const id = parts[1];
  const m = req.method;
  if (m === 'GET' && !id) {
    const r = await env.DB.prepare('SELECT id, username, display_name, is_admin, role, must_change, created_at FROM users ORDER BY id').all();
    return json({users: r.results});
  }
  if (m === 'POST' && !id) {
    const b = await body<Record<string, unknown>>(req, 2000);
    const username = str(b.username, 32, 'tên đăng nhập', 2).toLowerCase();
    if (!/^[a-z0-9._-]+$/.test(username)) throw new HttpError(400, 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch');
    const password = typeof b.password === 'string' ? b.password : '';
    if (password.length < 8) throw new HttpError(400, 'Mật khẩu tạm cần ít nhất 8 ký tự');
    const role = roleOf(b.role ?? 'adult');
    const exists = await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first();
    if (exists) throw new HttpError(409, 'Tên đăng nhập đã có');
    await env.DB.prepare('INSERT INTO users (username, display_name, pass, is_admin, role, must_change, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)')
      .bind(username, str(b.display_name, 60, 'tên hiển thị', 1), await hashPassword(password), role === 'admin' ? 1 : 0, role, now())
      .run();
    return json({ok: true}, 201);
  }
  const uid = int(id, 'id', 1);
  if (m === 'PUT') {
    const b = await body<Record<string, unknown>>(req, 2000);
    if (typeof b.password === 'string') {
      if (b.password.length < 8) throw new HttpError(400, 'Mật khẩu tạm cần ít nhất 8 ký tự');
      await env.DB.batch([
        env.DB.prepare('UPDATE users SET pass = ?, must_change = 1 WHERE id = ?').bind(await hashPassword(b.password), uid),
        env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(uid),
      ]);
    }
    if (typeof b.display_name === 'string') {
      await env.DB.prepare('UPDATE users SET display_name = ? WHERE id = ?').bind(str(b.display_name, 60, 'tên hiển thị', 1), uid).run();
    }
    if (b.role !== undefined) {
      const role = roleOf(b.role);
      if (uid === me.id && role !== 'admin') throw new HttpError(400, 'Không thể tự bỏ quyền quản trị của mình');
      await env.DB.prepare('UPDATE users SET role = ?, is_admin = ? WHERE id = ?').bind(role, role === 'admin' ? 1 : 0, uid).run();
    }
    return json({ok: true});
  }
  if (m === 'DELETE') {
    if (uid === me.id) throw new HttpError(400, 'Không thể tự xóa tài khoản đang dùng');
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(uid),
      env.DB.prepare('DELETE FROM learn_results WHERE user_id = ?').bind(uid),
      // Việc đang giao cho người này: bỏ người làm, không xóa việc.
      env.DB.prepare('UPDATE todos SET assignee_id = NULL WHERE assignee_id = ?').bind(uid),
      env.DB.prepare('UPDATE events SET member_id = NULL WHERE member_id = ?').bind(uid),
      env.DB.prepare('DELETE FROM users WHERE id = ?').bind(uid),
    ]);
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/* ---------------- Bộ định tuyến ---------------- */

async function api(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const m = req.method;

  // Chặn gửi dữ liệu từ trang khác (bổ sung cho cookie SameSite=Strict).
  if (m !== 'GET' && m !== 'HEAD') {
    const origin = req.headers.get('Origin');
    if (origin && origin !== url.origin) throw new HttpError(403, 'Nguồn yêu cầu không hợp lệ');
  }

  if (parts[0] === 'login' && m === 'POST') return login(req, env);
  // Link lịch cho ứng dụng lịch trên điện thoại: xác thực bằng token bí mật trong đường dẫn, không dùng cookie.
  if (parts[0] === 'ics' && parts[1] && m === 'GET') return icsFeed(env, parts[1], url.host);

  const session = await currentUser(req, env);
  if (parts[0] === 'logout' && m === 'POST') {
    if (session) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.sid).run();
    return json({ok: true}, 200, {'Set-Cookie': sessionCookie('', 0)});
  }
  // Hỏi "đang là ai" khi chưa đăng nhập: trả về null thay vì lỗi, để trang mở màn hình đăng nhập êm.
  if (parts[0] === 'me' && m === 'GET' && !session) return json({user: null});
  if (!session) throw new HttpError(401, 'Chưa đăng nhập');
  const {user, sid} = session;

  if (parts[0] === 'me' && m === 'GET') return json({user});
  if (parts[0] === 'password' && m === 'POST') return changePassword(req, env, user, sid);
  // Chưa đổi mật khẩu mặc định thì chưa được dùng gì khác.
  if (user.must_change) throw new HttpError(403, 'Cần đổi mật khẩu trước');

  switch (parts[0]) {
    case 'notes':
      return notes(req, env, user, parts);
    case 'todos':
      return todos(req, env, user, parts);
    case 'events':
      return events(req, env, user, parts);
    case 'ics':
      return icsManage(req, env, user);
    case 'members':
      if (m === 'GET') return members(env);
      break;
    case 'tx':
      return money(req, env, user, parts);
    case 'gold':
      return goldApi(req, env, user, parts);
    case 'tx-rules':
      return txRules(req, env, user, parts);
    case 'budgets':
      return budgets(req, env, user);
    case 'shop':
      return shop(req, env, user, parts);
    case 'digest':
    case 'notify':
      return digestApi(req, env, user, parts);
    case 'glance':
    case 'places':
      return glanceApi(req, env, user, parts);
    case 'links':
    case 'files':
      return docs(req, env, user, parts);
    case 'learn':
      return learn(req, env, user, parts);
    case 'users':
      return users(req, env, user, parts);
  }
  throw new HttpError(404, 'Không tìm thấy');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env);
    } catch (e) {
      if (e instanceof HttpError) return json({error: e.message}, e.status);
      console.error(e);
      return json({error: 'Lỗi máy chủ'}, 500);
    }
  },
  // Bản tin sáng, tổng kết tuần, khoản định kỳ (Cron Triggers trong wrangler.toml).
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(scheduled(event.cron, env));
  },
} satisfies ExportedHandler<Env>;
