/**
 * Worker của trang "Kho file" (files.songanh.ap.vn): chỉ chạy cho /api/*, /f/* (link chia sẻ file) và /s/* (link rút gọn),
 * mọi thứ khác là file tĩnh. Tài khoản và phiên dùng chung với admin (cùng D1); trang này không tạo tài khoản.
 */
import {HttpError, json} from '../../admin/worker/http';
import {currentUser, login, logout} from '../../admin/worker/session';
import {SHORT_PREFIX, resolveShort, shortApi} from '../../admin/worker/short';
import {filesApi, type FilesEnv} from './files';
import {SHARE_PREFIX, resolveFile} from './public';

async function api(req: Request, env: FilesEnv): Promise<Response> {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const m = req.method;

  if (m !== 'GET' && m !== 'HEAD') {
    const origin = req.headers.get('Origin');
    if (origin && origin !== url.origin) throw new HttpError(403, 'Nguồn yêu cầu không hợp lệ');
  }

  if (parts[0] === 'login' && m === 'POST') return login(req, env, {bootstrap: false});
  const session = await currentUser(req, env);
  if (parts[0] === 'logout' && m === 'POST') return logout(env, session);
  if (parts[0] === 'me' && m === 'GET') return json({user: session?.user ?? null});
  if (!session) throw new HttpError(401, 'Chưa đăng nhập');
  const {user} = session;
  // Đổi mật khẩu chỉ làm ở trang quản lý gia đình (admin).
  if (user.must_change) throw new HttpError(403, 'Cần đổi mật khẩu ở trang quản lý gia đình trước');

  switch (parts[0]) {
    case 'files':
    case 'shares':
      return filesApi(req, env, user, parts);
    case 'short':
      return shortApi(req, env, user, parts);
  }
  throw new HttpError(404, 'Không tìm thấy');
}

export default {
  async fetch(req: Request, env: FilesEnv): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith(SHARE_PREFIX)) return resolveFile(req, env);
    if (url.pathname.startsWith(SHORT_PREFIX)) return resolveShort(req, env);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env);
    } catch (e) {
      if (e instanceof HttpError) return json({error: e.message}, e.status);
      console.error(e);
      return json({error: 'Lỗi máy chủ'}, 500);
    }
  },
} satisfies ExportedHandler<FilesEnv>;
