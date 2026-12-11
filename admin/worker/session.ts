/**
 * Đăng nhập, đăng xuất và đọc phiên: dùng chung cho Worker admin và Worker trang học (cùng một D1),
 * nên cả nhà chỉ có một bộ tài khoản, một bộ khóa khi đăng nhập sai nhiều lần.
 * Cookie phiên gắn theo từng tên miền, nên mỗi trang đăng nhập riêng một lần.
 */
import {SESSION_COOKIE, SESSION_TTL, hashPassword, newToken, readCookie, sessionCookie, tokenId, verifyPassword} from './auth';
import {HttpError, LOGIN_FAIL_WINDOW, USER_COLS, body, json, now, str, type User} from './http';

type Db = {DB: D1Database};

const LIMITS = {u: 5, ip: 20};

async function checkFails(db: D1Database, keys: string[]) {
  const rows = await db
    .prepare(`SELECT key, count, first_at FROM login_fails WHERE key IN (${keys.map(() => '?').join(',')})`)
    .bind(...keys)
    .all<{key: string; count: number; first_at: number}>();
  for (const r of rows.results) {
    const limit = r.key.startsWith('u:') ? LIMITS.u : LIMITS.ip;
    const left = r.first_at + LOGIN_FAIL_WINDOW - now();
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
             count = CASE WHEN first_at < ?2 - ${LOGIN_FAIL_WINDOW} THEN 1 ELSE count + 1 END,
             first_at = CASE WHEN first_at < ?2 - ${LOGIN_FAIL_WINDOW} THEN ?2 ELSE first_at END`,
        )
        .bind(k, t),
    ),
  );
}

/**
 * bootstrap: lần đầu chưa có ai thì tạo tài khoản admin / admin (bắt buộc đổi mật khẩu ngay).
 * Chỉ admin bật; trang học không tạo tài khoản.
 */
export async function login(req: Request, env: Db, opts: {bootstrap: boolean}) {
  const b = await body<{username?: string; password?: string}>(req, 2000);
  const username = str(b.username, 64, 'tên đăng nhập', 1).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  const keys = [`u:${username}`, `ip:${ip}`];
  await checkFails(env.DB, keys);

  const count = opts.bootstrap ? await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first<number>('n') : 1;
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

export async function currentUser(req: Request, env: Db): Promise<{user: User; sid: string} | null> {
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

export async function logout(env: Db, session: {sid: string} | null) {
  if (session) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.sid).run();
  return json({ok: true}, 200, {'Set-Cookie': sessionCookie('', 0)});
}
