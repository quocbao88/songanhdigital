/**
 * Worker của trang học: chỉ chạy cho /api/* (run_worker_first), mọi thứ khác là file tĩnh.
 * Tài khoản, phiên và khóa đăng nhập sai dùng chung với admin (cùng D1). Trang học không tạo tài khoản.
 */
import {HttpError, body, json, str, type User} from '../../admin/worker/http';
import {currentUser, login, logout} from '../../admin/worker/session';
import {remaining, transcribe} from '../../admin/worker/ai';
import {SHORT_PREFIX, resolveShort} from '../../admin/worker/short';
import {chat} from './chat';
import {coach} from './coach';
import {progress} from './progress';

export type LearnEnv = {DB: D1Database; ASSETS: Fetcher; AI?: Ai};

/** WAV 16 kHz mono 16 bit = 32.000 byte mỗi giây. Giới hạn 30 giây mỗi lần nói. */
const WAV_BPS = 32_000;
const MAX_SECS = 30;

async function speech(req: Request, env: LearnEnv, user: User): Promise<Response> {
  const b = await body<{audio?: unknown; lang?: unknown; prompt?: unknown}>(req, Math.ceil(((MAX_SECS * WAV_BPS + 44) * 4) / 3) + 2_000);
  const audio = typeof b.audio === 'string' ? b.audio : '';
  // "UklGR" là "RIFF" (đầu file WAV) ở dạng base64.
  if (!audio.startsWith('UklGR') || !/^[A-Za-z0-9+/]+=*$/.test(audio.slice(0, 200))) throw new HttpError(400, 'Âm thanh không hợp lệ');
  const lang = b.lang === 'vi' ? 'vi' : 'en';
  const prompt = str(b.prompt, 300, 'câu mẫu');
  const secs = ((audio.length * 3) / 4 - 44) / WAV_BPS;
  if (secs < 0.3) throw new HttpError(400, 'Đoạn ghi âm quá ngắn');
  const text = await transcribe(env, user.id, audio, secs, lang, prompt);
  // Hết hạn mức hoặc AI lỗi vẫn trả 200: giao diện chuyển sang nhận giọng của trình duyệt.
  return json(text === null ? {ok: false} : {ok: true, text});
}

async function api(req: Request, env: LearnEnv): Promise<Response> {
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
  if (parts[0] === 'me' && m === 'GET') {
    if (!session) return json({user: null});
    return json({user: session.user, ai: session.user.must_change ? null : await remaining(env, session.user.id)});
  }
  if (!session) throw new HttpError(401, 'Chưa đăng nhập');
  const {user} = session;
  // Đổi mật khẩu chỉ làm ở trang quản lý gia đình (admin), trang học không có màn hình đó.
  if (user.must_change) throw new HttpError(403, 'Cần đổi mật khẩu ở trang quản lý gia đình trước');

  switch (parts[0]) {
    case 'progress':
      return progress(req, env, user, parts);
    case 'speech':
      if (m === 'POST') return speech(req, env, user);
      break;
    case 'chat':
      if (m === 'POST') return chat(req, env, user);
      break;
    case 'coach':
      if (m === 'POST') return coach(req, env, user);
      break;
  }
  throw new HttpError(404, 'Không tìm thấy');
}

export default {
  async fetch(req: Request, env: LearnEnv): Promise<Response> {
    const url = new URL(req.url);
    // Link rút gọn công khai: chỉ đọc D1, xem admin/worker/short.ts.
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
} satisfies ExportedHandler<LearnEnv>;
