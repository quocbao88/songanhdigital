/**
 * Sao lưu dữ liệu: một file SQL (các lệnh INSERT) khôi phục được vào D1 mới đã áp migration.
 * Quản trị viên tải về bất cứ lúc nào, hoặc nhận qua email mỗi tối Chủ nhật (cron tuần có sẵn, không thêm cron).
 * Không gồm: phiên đăng nhập, lần đăng nhập sai, bộ nhớ tạm nguồn ngoài, nhật ký học từng câu, sổ hạn mức AI
 * và nội dung file đính kèm (file_chunks, quá lớn để gửi thư). Bản đầy đủ: `wrangler d1 export`.
 */
import {HttpError, body, json, now, todayVN, type Env, type User} from './http';
import {layout, sendMail} from './digest';

const SKIP = new Set(['sessions', 'login_fails', 'ext_cache', 'file_chunks', 'learn_events', 'ai_usage']);
/** Thư lớn hơn chừng này thì không đính kèm (giới hạn kích thước thư). */
const MAX_MAIL = 8 * 1024 * 1024;

const ident = (s: string) => `"${s.replace(/"/g, '""')}"`;
function lit(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (v instanceof ArrayBuffer || ArrayBuffer.isView(v) || Array.isArray(v)) {
    const bytes = Array.isArray(v) ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    let hex = '';
    for (const b of bytes) hex += (b as number).toString(16).padStart(2, '0');
    return `X'${hex}'`;
  }
  return `'${String(v).replace(/'/g, "''")}'`;
}

/** Tạo file sao lưu. Trả về nội dung SQL và số dòng từng bảng. */
export async function buildBackup(env: Env) {
  const names = (
    await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'd1_%' ORDER BY name").all<{name: string}>()
  ).results
    .map((t) => t.name)
    .filter((t) => !SKIP.has(t));
  // Đọc mọi bảng trong một db.batch (tính là 1 truy vấn): gọi lẻ từng bảng thì vượt trần 50 truy vấn mỗi lượt của gói Free.
  // Theo rowid: dòng cha trong cùng bảng (tự tham chiếu) thường có id nhỏ hơn.
  const info = await env.DB.batch<Record<string, unknown>>(
    names.flatMap((t) => [
      env.DB.prepare(`PRAGMA foreign_key_list(${ident(t)})`),
      env.DB.prepare(`PRAGMA table_info(${ident(t)})`),
      env.DB.prepare(`SELECT * FROM ${ident(t)} ORDER BY rowid`),
    ]),
  );
  const read = (t: string, part: 0 | 1 | 2) => info[names.indexOf(t) * 3 + part].results;
  // Bảng cha trước bảng con (khóa ngoại), để khôi phục từng lệnh một không bị lỗi.
  const parents = new Map(names.map((t) => [t, [...new Set(read(t, 0).map((f) => String(f.table)))].filter((p) => p !== t && names.includes(p))]));
  const tables: string[] = [];
  const visit = (t: string, path: Set<string>) => {
    if (tables.includes(t) || path.has(t)) return;
    path.add(t);
    for (const p of parents.get(t) ?? []) visit(p, path);
    tables.push(t);
  };
  for (const t of names) visit(t, new Set());
  const out: string[] = [
    `-- Sao lưu Song Anh (admin) ${todayVN()}, tạo lúc ${new Date(now() * 1000).toISOString()}`,
    '-- Khôi phục: tạo D1 mới, áp migration (wrangler d1 migrations apply), rồi chạy file này (wrangler d1 execute <db> --file <file>).',
    `-- Không gồm: ${[...SKIP].join(', ')}.`,
    'PRAGMA defer_foreign_keys = true;',
  ];
  const counts: Record<string, number> = {};
  for (const t of tables) {
    const cols = read(t, 1).map((c) => String(c.name));
    if (!cols.length) continue;
    const rows = read(t, 2);
    counts[t] = rows.length;
    if (!rows.length) continue;
    const head = `INSERT OR REPLACE INTO ${ident(t)} (${cols.map(ident).join(', ')}) VALUES `;
    for (const r of rows) out.push(`${head}(${cols.map((c) => lit(r[c])).join(', ')});`);
  }
  return {sql: `${out.join('\n')}\n`, counts};
}

const fileName = () => `songanh-sao-luu-${todayVN()}.sql`;

async function mailBackup(env: Env, to: string) {
  const {sql, counts} = await buildBackup(env);
  const bytes = new TextEncoder().encode(sql);
  const rows = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([t, n]) => `${t}: ${n}`)
    .join(', ');
  const big = bytes.byteLength > MAX_MAIL;
  const mail = layout(
    env,
    `Sao lưu dữ liệu ${todayVN().split('-').reverse().join('/')}`,
    [
      {
        h: big ? 'Bản sao lưu quá lớn để gửi thư' : 'Bản sao lưu đính kèm',
        rows: [
          big
            ? `File ${(bytes.byteLength / 1024 / 1024).toFixed(1)} MB, vượt giới hạn thư. Hãy tải về trong Cài đặt › Sao lưu dữ liệu.`
            : `File <b>${fileName()}</b> (${Math.max(1, Math.round(bytes.byteLength / 1024))} KB). Giữ thư này ở nơi an toàn: trong file có toàn bộ dữ liệu của gia đình.`,
          `Số dòng: ${rows || 'chưa có dữ liệu'}.`,
          'Không gồm nội dung file đính kèm của ghi chú và tài liệu, file trong Kho file, phiên đăng nhập.',
        ],
      },
    ],
    'Bạn nhận thư này vì đã bật sao lưu hàng tuần trong Cài đặt của Song Anh. Tắt ở đó bất cứ lúc nào.',
  );
  await sendMail(env, to, {
    subject: `Sao lưu Song Anh ${todayVN().split('-').reverse().join('/')}`,
    ...mail,
    attachments: big ? undefined : [{disposition: 'attachment', filename: fileName(), type: 'application/sql', content: bytes}],
  });
}

/** Cron tối Chủ nhật: lưu bản sao lưu lên R2 (nếu có) và gửi cho quản trị viên đã bật. */
export async function sendBackups(env: Env) {
  if (env.BLOBS) {
    try {
      const {sql} = await buildBackup(env);
      await env.BLOBS.put(`backups/${fileName()}`, new TextEncoder().encode(sql), {httpMetadata: {contentType: 'application/sql'}});
    } catch (e) {
      console.error('backup to R2', e);
    }
  }
  const r = await env.DB.prepare("SELECT id, email FROM users WHERE role = 'admin' AND mail_backup = 1 AND email IS NOT NULL").all<{id: number; email: string}>();
  for (const u of r.results) {
    try {
      await mailBackup(env, u.email);
    } catch (e) {
      console.error(`backup mail to user ${u.id}`, e);
    }
  }
}

export async function backupApi(req: Request, env: Env, u: User, parts: string[]): Promise<Response> {
  if (u.role !== 'admin') throw new HttpError(403, 'Chỉ quản trị viên được sao lưu dữ liệu');
  const m = req.method;
  const sub = parts[1];

  if (m === 'GET' && sub === 'file') {
    const {sql} = await buildBackup(env);
    return new Response(sql, {
      headers: {'Content-Type': 'application/sql; charset=utf-8', 'Content-Disposition': `attachment; filename="${fileName()}"`, 'Cache-Control': 'no-store'},
    });
  }
  if (m === 'GET' && !sub) {
    const r = await env.DB.prepare('SELECT email, mail_backup FROM users WHERE id = ?').bind(u.id).first<{email: string | null; mail_backup: number}>();
    return json({email: r?.email ?? null, mail_backup: !!r?.mail_backup, ready: !!env.MAIL});
  }
  if (m === 'PUT' && !sub) {
    const b = await body<{mail_backup?: unknown}>(req, 200);
    const email = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(u.id).first<string>('email');
    const on = !!b.mail_backup;
    if (on && !email) throw new HttpError(400, 'Hãy lưu email ở mục Bản tin qua email trước');
    await env.DB.prepare('UPDATE users SET mail_backup = ? WHERE id = ?').bind(on ? 1 : 0, u.id).run();
    return json({ok: true});
  }
  if (m === 'POST' && sub === 'test') {
    const email = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(u.id).first<string>('email');
    if (!email) throw new HttpError(400, 'Hãy lưu email ở mục Bản tin qua email trước');
    try {
      await mailBackup(env, email);
    } catch (e) {
      if (e instanceof HttpError) throw e;
      console.error('send backup mail', e);
      throw new HttpError(502, `Chưa gửi được: ${e instanceof Error ? e.message : 'lỗi gửi thư'}. Địa chỉ nhận cần được xác minh trong Cloudflare Email Routing.`);
    }
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}
