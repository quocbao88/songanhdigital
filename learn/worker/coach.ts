/**
 * Lời cô sau mỗi bài: LLM viết một câu khen và một mẹo, theo dữ kiện có cấu trúc (khuôn mẫu chặt).
 * Máy đã chấm đúng/sai bằng mã; AI chỉ viết lời. Đầu ra không đạt kiểm tra, hết hạn mức hay AI lỗi: trả ok:false,
 * giao diện dùng câu soạn sẵn.
 */
import {body, int, json, str, type User} from '../../admin/worker/http';
import {firstJson, runLlm, safeVi, type Msg} from '../../admin/worker/ai';
import {SUBJECTS, type Subject} from './progress';
import type {LearnEnv} from './index';

const NAME: Record<Subject | 'mix', string> = {en: 'Tiếng Anh', vi: 'Tiếng Việt', math: 'Toán', mix: 'Ôn tập nhiều môn'};
const MAX = 130;

const SYSTEM = `Bạn là cô giáo lớp 1 ở Việt Nam, hiền và vui. Học sinh 6 tuổi vừa làm xong một bài luyện tập; máy đã chấm điểm.
Viết lời nhận xét ngắn dựa ĐÚNG vào dữ kiện. Chỉ trả về một đối tượng JSON, không viết gì thêm:
{"khen": "...", "meo": "..."}
- "khen": một câu khen cụ thể về bài vừa làm, xưng "cô", gọi "con", tối đa 110 ký tự.
- "meo": một mẹo ngắn, dễ làm, giúp con làm tốt hơn câu đã sai (không sai câu nào thì gợi ý luyện tiếp), tối đa 110 ký tự.
- Tiếng Việt có dấu, câu ngắn, từ dễ hiểu. Không emoji, không ký hiệu, không đường link.
- Chỉ nhắc tới số, chữ, từ có trong dữ kiện. Không bịa thêm.`;

type Wrong = {ask?: unknown; right?: unknown; heard?: unknown};

export async function coach(req: Request, env: LearnEnv, user: User): Promise<Response> {
  const b = await body<{subject?: unknown; title?: unknown; score?: unknown; total?: unknown; wrong?: unknown}>(req, 6_000);
  const subject = SUBJECTS.includes(b.subject as Subject) ? (b.subject as Subject) : 'mix';
  const title = str(b.title, 80, 'tên bài', 1);
  const total = int(b.total, 'tổng số câu', 1, 200);
  const score = int(b.score, 'điểm', 0, total);
  const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const wrong = (Array.isArray(b.wrong) ? (b.wrong as Wrong[]) : []).slice(0, 5).map((w) => ({
    cau: clip(w.ask, 120),
    dap_an: clip(w.right, 60),
    ...(clip(w.heard, 60) ? {con_noi: clip(w.heard, 60)} : {}),
  }));
  const facts = JSON.stringify({mon: NAME[subject], bai: title, dung: score, tong_so_cau: total, cau_sai: wrong});
  const messages: Msg[] = [
    {role: 'system', content: SYSTEM},
    {role: 'user', content: facts},
  ];
  const out = await runLlm(env, user.id, messages, 400, (text) => {
    const j = firstJson(text);
    const khen = safeVi(j?.khen, facts, MAX);
    const meo = safeVi(j?.meo, facts, MAX);
    return khen && meo ? {khen, meo} : null;
  });
  return json(out ? {ok: true, ...out} : {ok: false});
}
