/** Tiến độ học: kết quả từng bài, thẻ ôn tập (Leitner 5 hộp), nhật ký từng câu. */
import {HttpError, body, int, json, now, str, todayVN, type User} from '../../admin/worker/http';
import {remaining} from '../../admin/worker/ai';
import type {LearnEnv} from './index';

export const SUBJECTS = ['en', 'vi', 'math'] as const;
export type Subject = (typeof SUBJECTS)[number];

const subjectOf = (v: unknown): Subject => {
  if (!SUBJECTS.includes(v as Subject)) throw new HttpError(400, 'Môn không hợp lệ');
  return v as Subject;
};

/** Giãn cách theo hộp: hộp 1 → 1 ngày, 2 → 2, 3 → 4, 4 → 8, 5 → 16. */
const GAP_SQL = (box: string) => `(CASE ${box} WHEN 1 THEN 1 WHEN 2 THEN 2 WHEN 3 THEN 4 WHEN 4 THEN 8 ELSE 16 END)`;

const KEY = /^(en|vi|math):[^\u0000-\u001f]{1,140}$/;
/** Câu hỏi lưu để ôn lại; hình SVG trong câu dài nhất khoảng 10.500 ký tự. Giữ bằng MAX_Q ở src/progress.ts. */
const MAX_Q = 12_000;

type Item = {key?: unknown; ok?: unknown; heard?: unknown; q?: unknown};
type Post = {subject?: unknown; module?: unknown; title?: unknown; score?: unknown; total?: unknown; items?: unknown; at?: unknown; user?: unknown};

export async function progress(req: Request, env: LearnEnv, user: User, parts: string[]): Promise<Response> {
  const m = req.method;
  if (m === 'GET' && !parts[1]) {
    const since = now() - 120 * 86_400;
    const today = todayVN();
    // Chỉ gửi thẻ đến hạn (để ôn) và thẻ hay sai (cho phụ huynh), kèm số thẻ theo hộp: không gửi cả kho thẻ.
    const [results, due, weak, boxes, days, best] = await env.DB.batch([
      env.DB.prepare('SELECT subject, module, score, total, created_at FROM learn_results WHERE user_id = ? ORDER BY created_at DESC LIMIT 400').bind(user.id),
      env.DB.prepare('SELECT key, subject, q, box, due, seen, wrong FROM learn_cards WHERE user_id = ? AND due <= ? AND q IS NOT NULL ORDER BY box, due LIMIT 40').bind(user.id, today),
      env.DB.prepare('SELECT key, subject, q, box, due, seen, wrong FROM learn_cards WHERE user_id = ? AND wrong > 0 ORDER BY wrong * 1.0 / seen DESC, wrong DESC, last_at DESC LIMIT 20').bind(user.id),
      env.DB.prepare('SELECT subject, box, COUNT(*) AS n FROM learn_cards WHERE user_id = ? GROUP BY subject, box').bind(user.id),
      env.DB.prepare("SELECT DISTINCT date(created_at + 25200, 'unixepoch') AS d FROM learn_results WHERE user_id = ? AND created_at > ? ORDER BY d DESC").bind(user.id, since),
      // Lần làm tốt nhất của từng bài, tính trên toàn bộ lịch sử: sao và bài mở khóa không mất khi quá 400 kết quả.
      env.DB.prepare('SELECT subject, module, score, total, MAX(score * 1.0 / total) AS r FROM learn_results WHERE user_id = ? GROUP BY subject, module').bind(user.id),
    ]);
    return json({
      today,
      results: results.results,
      best: best.results,
      due: due.results,
      weak: weak.results,
      boxes: boxes.results,
      days: (days.results as {d: string}[]).map((r) => r.d),
      ai: await remaining(env, user.id),
    });
  }

  if (m === 'POST' && !parts[1]) {
    const b = await body<Post>(req, 1_000_000);
    // Hộp chờ của bé này mà phiên đã là của người khác: không nhận, máy giữ lại chờ đúng bé đăng nhập.
    if (b.user !== undefined && b.user !== user.id) throw new HttpError(409, 'Kết quả này của tài khoản khác');
    const subject = subjectOf(b.subject);
    const module = str(b.module, 80, 'bài', 1);
    const total = int(b.total, 'tổng số câu', 1, 200);
    const score = int(b.score, 'điểm', 0, total);
    const title = typeof b.title === 'string' ? b.title.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80) || null : null;
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 80) as Item[];
    // Giờ làm bài do máy gửi (bài gửi muộn vẫn tính đúng ngày); giờ lệch quá thì lấy giờ máy chủ.
    const at = Number(b.at);
    const sentAt = Number.isInteger(at) && at > now() - 30 * 86_400 && at < now() + 3600;
    const t = sentAt ? at : now();
    // Gửi lại một bài đã lưu (đóng máy trước khi nhận trả lời): bỏ qua, không ghi hai lần.
    if (sentAt && (await env.DB.prepare('SELECT 1 FROM learn_results WHERE user_id = ? AND created_at = ? AND subject = ? AND module = ? LIMIT 1').bind(user.id, t, subject, module).first()))
      return json({ok: true});
    const today = todayVN();
    const stmts: D1PreparedStatement[] = [
      env.DB.prepare('INSERT INTO learn_results (user_id, subject, module, title, score, total, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(user.id, subject, module, title, score, total, t),
    ];
    for (const it of items) {
      if (typeof it.key !== 'string' || !KEY.test(it.key) || !it.key.startsWith(`${subject}:`)) continue;
      const ok = it.ok === true ? 1 : 0;
      const heard = typeof it.heard === 'string' ? it.heard.slice(0, 200) : null;
      const q = typeof it.q === 'string' && it.q.length <= MAX_Q ? it.q : null;
      stmts.push(
        env.DB.prepare('INSERT INTO learn_events (user_id, at, subject, module, key, ok, heard) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(user.id, t, subject, module, it.key, ok, heard),
        env.DB.prepare(
          `INSERT INTO learn_cards (user_id, key, subject, q, box, due, seen, wrong, last_at)
           VALUES (?1, ?2, ?3, ?4, CASE WHEN ?5 THEN 2 ELSE 1 END, date(?6, CASE WHEN ?5 THEN '+2 days' ELSE '+1 day' END), 1, 1 - ?5, ?7)
           ON CONFLICT(user_id, key) DO UPDATE SET
             q = coalesce(?4, q),
             box = CASE WHEN ?5 = 0 THEN 1 WHEN due <= ?6 THEN min(box + 1, 5) ELSE box END,
             due = CASE WHEN ?5 = 0 THEN date(?6, '+1 day')
                        WHEN due <= ?6 THEN date(?6, '+' || ${GAP_SQL('min(box + 1, 5)')} || ' days')
                        ELSE due END,
             seen = seen + 1,
             wrong = wrong + 1 - ?5,
             last_at = ?7`,
        ).bind(user.id, it.key, subject, q, ok, today, t),
      );
    }
    await env.DB.batch(stmts);
    return json({ok: true});
  }

  // Chuyển kết quả cũ (lưu trên máy khi trang chưa có đăng nhập) vào tài khoản, chỉ một lần khi tài khoản chưa có kết quả nào.
  if (m === 'POST' && parts[1] === 'import') {
    const b = await body<{results?: unknown}>(req, 60_000);
    const has = await env.DB.prepare('SELECT 1 FROM learn_results WHERE user_id = ? LIMIT 1').bind(user.id).first();
    if (has) return json({imported: 0});
    const list = (Array.isArray(b.results) ? b.results : []).slice(0, 300) as {module?: unknown; score?: unknown; total?: unknown; created_at?: unknown}[];
    const stmts: D1PreparedStatement[] = [];
    for (const r of list) {
      try {
        const total = int(r.total, 'tổng', 1, 200);
        const score = int(r.score, 'điểm', 0, total);
        const at = int(r.created_at, 'thời gian', 1_700_000_000, now());
        stmts.push(
          env.DB.prepare("INSERT INTO learn_results (user_id, subject, module, score, total, created_at) VALUES (?, 'en', ?, ?, ?, ?)").bind(user.id, str(r.module, 80, 'bài', 1), score, total, at),
        );
      } catch {
        /* bỏ dòng hỏng */
      }
    }
    if (stmts.length) await env.DB.batch(stmts);
    return json({imported: stmts.length});
  }

  throw new HttpError(404, 'Không tìm thấy');
}
