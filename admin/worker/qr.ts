/**
 * Tài khoản nhận tiền cho mã QR chuyển khoản (Thu chi › Mã QR nhận tiền). Người lớn dùng chung,
 * lưu một dòng JSON trong bảng settings (khóa qr_accounts), không cần migration. Mã QR tạo ở trình duyệt.
 */
import {HttpError, body, json, needAdult, type Env, type User} from './http';
import {MAX_QR_ACCOUNTS, accountError, plain, type QrAccount} from '../src/vietqr';

const KEY = 'qr_accounts';

async function load(env: Env): Promise<QrAccount[]> {
  const v = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(KEY).first<string>('value');
  try {
    const list = v ? (JSON.parse(v) as QrAccount[]) : [];
    return Array.isArray(list) ? list.filter((a) => !accountError(a)) : [];
  } catch {
    return [];
  }
}

export async function qrApi(req: Request, env: Env, u: User): Promise<Response> {
  needAdult(u);
  if (req.method === 'GET') return json({accounts: await load(env)});
  if (req.method === 'PUT') {
    const b = await body<{accounts?: unknown}>(req, 4000);
    if (!Array.isArray(b.accounts) || b.accounts.length > MAX_QR_ACCOUNTS) throw new HttpError(400, `Tối đa ${MAX_QR_ACCOUNTS} tài khoản`);
    const accounts = b.accounts.map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const a = {
        bin: String(r.bin ?? ''),
        account: String(r.account ?? '').replace(/\s+/g, ''),
        name: plain(String(r.name ?? '')).toUpperCase(),
        label: String(r.label ?? '').trim(),
      };
      const err = accountError(a);
      if (err) throw new HttpError(400, err);
      return a;
    });
    await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(KEY, JSON.stringify(accounts)).run();
    return json({accounts});
  }
  throw new HttpError(405, 'Không hỗ trợ');
}
