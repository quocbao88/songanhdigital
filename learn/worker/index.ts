import {learnImage} from './images';

type Env = {ASSETS: Fetcher};

/**
 * Trang học tiếng Anh không có đăng nhập và không có cơ sở dữ liệu: kết quả của bé lưu trên máy.
 * Worker chỉ làm một việc: phục vụ tranh của đề cương (đóng gói trong Worker, không nằm trên GitHub).
 */
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/img/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method Not Allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
      // Tranh chỉ để hiện trong trang: mở thẳng đường dẫn tranh trên thanh địa chỉ thì không trả (không phải bảo mật, chỉ tránh gửi link lẻ).
      const dest = req.headers.get('Sec-Fetch-Dest');
      const res = dest && dest !== 'image' ? null : learnImage(decodeURIComponent(url.pathname.slice(5)));
      return res ?? new Response('Not found', {status: 404});
    }
    return env.ASSETS.fetch(req);
  },
};
