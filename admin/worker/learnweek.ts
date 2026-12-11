/**
 * Báo cáo học tuần của từng bé (trang học songanh.ap.vn), gửi kèm bản tổng kết tối Chủ nhật.
 * Số liệu tính bằng mã; LLM chỉ viết một đoạn nhận xét ngắn theo số liệu (khuôn mẫu chặt), không đạt thì dùng câu soạn sẵn.
 * Tính một lần cho mỗi lượt cron rồi dùng chung cho mọi người nhận thư.
 */
import {SPEECH_NEURONS_PER_MIN, firstJson, runLlm, safeVi} from './ai';
import {now, type Env} from './http';

const SUBJ: Record<string, string> = {en: 'Tiếng Anh', vi: 'Tiếng Việt', math: 'Toán'};

export type KidWeek = {
  name: string;
  days: number;
  lessons: number;
  subjects: {name: string; lessons: number; pct: number}[];
  weak: {title: string; pct: number}[];
  speakMin: number;
  tuduy: number | null;
  mistakes: string[];
  note: string;
  ai: boolean;
};

const pct = (s: number, t: number) => Math.round((s / Math.max(1, t)) * 100);

const SYSTEM = `Bạn là cô giáo lớp 1 ở Việt Nam, viết nhận xét tuần học gửi bố mẹ của một học sinh 6 tuổi.
Dựa ĐÚNG vào số liệu được cho. Chỉ trả về JSON, không viết gì thêm: {"nhanxet": "..."}
- 2 đến 3 câu, tối đa 300 ký tự, gọi học sinh là "con", xưng "cô".
- Câu 1: điều con làm tốt. Câu 2: phần cần luyện thêm. Câu 3: một việc cụ thể, dễ làm bố mẹ có thể cùng con làm tuần tới.
- Tiếng Việt có dấu, lời ấm áp, không emoji, không ký hiệu, không đường link. Không bịa số liệu.`;

/** Câu soạn sẵn khi không dùng AI. */
function canned(k: Omit<KidWeek, 'note' | 'ai'>): string {
  if (!k.lessons) return 'Tuần này con chưa làm bài nào trên trang học. Bố mẹ nhắc con học mỗi ngày 10 phút nhé.';
  const best = [...k.subjects].sort((a, b) => b.pct - a.pct)[0];
  const weak = k.weak[0];
  return [
    `Tuần này con học ${k.days} ngày, làm ${k.lessons} bài.`,
    best ? `Môn ${best.name} con làm tốt nhất (${best.pct}% câu đúng).` : '',
    weak ? `Bố mẹ cùng con luyện thêm bài "${weak.title}" nhé.` : 'Bố mẹ giữ nhịp học đều mỗi ngày cho con nhé.',
  ]
    .filter(Boolean)
    .join(' ');
}

export async function learnWeek(env: Env): Promise<KidWeek[]> {
  const since = now() - 7 * 86_400;
  const sinceDay = new Date(since * 1000).toISOString().slice(0, 10);
  const kids = await env.DB.prepare("SELECT id, display_name FROM users WHERE role = 'child' ORDER BY id").all<{id: number; display_name: string}>();
  const out: KidWeek[] = [];
  for (const kid of kids.results) {
    const [res, spk, miss, names] = await env.DB.batch([
      env.DB.prepare('SELECT subject, module, title, score, total, created_at FROM learn_results WHERE user_id = ? AND created_at >= ? ORDER BY created_at').bind(kid.id, since),
      env.DB.prepare("SELECT COALESCE(SUM(neurons), 0) AS n FROM ai_usage WHERE user_id = ? AND kind = 'speech' AND day >= ?").bind(kid.id, sinceDay),
      env.DB.prepare(
        `SELECT e.key, COUNT(*) AS n, c.q FROM learn_events e LEFT JOIN learn_cards c ON c.user_id = e.user_id AND c.key = e.key
         WHERE e.user_id = ? AND e.at >= ? AND e.ok = 0 GROUP BY e.key, c.q ORDER BY n DESC LIMIT 3`,
      ).bind(kid.id, since),
      // Kết quả cũ (trước khi lưu tên bài) lấy tên từ lần làm khác của cùng bài.
      env.DB.prepare('SELECT subject, module, MAX(title) AS title FROM learn_results WHERE user_id = ? AND title IS NOT NULL GROUP BY subject, module').bind(kid.id),
    ]);
    const known = new Map((names.results as {subject: string; module: string; title: string}[]).map((r) => [`${r.subject}:${r.module}`, r.title]));
    const rows = res.results as {subject: string; module: string; title: string | null; score: number; total: number; created_at: number}[];
    const days = new Set(rows.map((r) => new Date((r.created_at + 7 * 3600) * 1000).toISOString().slice(0, 10))).size;
    const bySubj = new Map<string, {s: number; t: number; n: number}>();
    const byMod = new Map<string, {title: string; s: number; t: number}>();
    let tuduy: number | null = null;
    for (const r of rows) {
      const a = bySubj.get(r.subject) ?? {s: 0, t: 0, n: 0};
      bySubj.set(r.subject, {s: a.s + r.score, t: a.t + r.total, n: a.n + 1});
      if (r.module !== 'review') {
        const k = `${r.subject}:${r.module}`;
        const m = byMod.get(k) ?? {title: r.title ?? known.get(k) ?? '', s: 0, t: 0};
        byMod.set(k, {title: r.title ?? m.title, s: m.s + r.score, t: m.t + r.total});
      }
      const td = /^td-(\d)$/.exec(r.module);
      if (td && r.score / r.total >= 0.7) tuduy = Math.max(tuduy ?? 0, Number(td[1]));
    }
    const mistakes: string[] = [];
    for (const m of miss.results as {key: string; n: number; q: string | null}[]) {
      try {
        const q = JSON.parse(m.q ?? 'null') as {ask?: unknown; options?: {text?: unknown; pic?: unknown}[]; answer?: unknown; input?: {answer?: unknown; tokens?: unknown; join?: unknown}} | null;
        const ask = typeof q?.ask === 'string' ? q.ask.replace(/\s+/g, ' ').trim().slice(0, 70) : '';
        const o = typeof q?.answer === 'number' ? q.options?.[q.answer] : undefined;
        const right = Array.isArray(q?.input?.tokens)
          ? q.input.tokens.join(typeof q.input.join === 'string' ? q.input.join : ' ')
          : typeof q?.input?.answer === 'string'
            ? q.input.answer
            : typeof o?.text === 'string'
              ? o.text
              : typeof o?.pic === 'string'
                ? o.pic
                : '';
        if (ask) mistakes.push(right ? `${ask} → ${String(right).slice(0, 40)}` : ask);
      } catch {
        /* bỏ thẻ hỏng */
      }
    }
    const base = {
      name: kid.display_name,
      days,
      lessons: rows.length,
      subjects: [...bySubj.entries()].map(([k, v]) => ({name: SUBJ[k] ?? k, lessons: v.n, pct: pct(v.s, v.t)})),
      weak: [...byMod.values()]
        .map((m) => ({title: m.title, pct: pct(m.s, m.t)}))
        // Bài không rõ tên thì không đưa vào thư (không hiện mã bài khó hiểu).
        .filter((m) => m.pct < 70 && m.title)
        .sort((a, b) => a.pct - b.pct)
        .slice(0, 3),
      speakMin: Math.round(((spk.results[0] as {n: number} | undefined)?.n ?? 0) / SPEECH_NEURONS_PER_MIN),
      tuduy,
      mistakes,
    };
    let note: string | null = null;
    if (base.lessons) {
      const facts = JSON.stringify({
        so_ngay_hoc: base.days,
        so_bai: base.lessons,
        cac_mon: base.subjects.map((s) => ({mon: s.name, so_bai: s.lessons, phan_tram_dung: s.pct})),
        bai_can_luyen: base.weak,
        phut_luyen_noi_doc_to: base.speakMin,
        cap_toan_tu_duy: base.tuduy,
        cau_hay_sai: base.mistakes,
      });
      note = await runLlm(env, kid.id, [{role: 'system', content: SYSTEM}, {role: 'user', content: facts}], 500, (text) => safeVi(firstJson(text)?.nhanxet, facts, 320));
    }
    out.push({...base, note: note ?? canned(base), ai: !!note});
  }
  return out;
}
