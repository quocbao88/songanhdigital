/**
 * Tiến độ khi học không đăng nhập: lưu ngay trên máy, không gọi máy chủ (người lạ không ghi được vào D1).
 * Cách tính thẻ ôn giống hệt worker/progress.ts: đúng thì lên hộp khi tới hạn, sai thì về hộp 1.
 */
import type {Card, Pending, Progress, Result} from './progress';

const KEY = 'learn-guest';
const GAP = [0, 1, 2, 4, 8, 16];
type Store = {
  /** Bản chép từ tài khoản, chưa học thêm gì khi không đăng nhập: được thay bằng bản mới hơn. */
  copy?: boolean;
  results: Result[];
  best: Progress['best'];
  days: string[];
  cards: Record<string, Card>;
};

const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const plus = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Dùng khi máy chặn localStorage: vẫn học được tới khi đóng trang. */
let mem: Store | null = null;

function read(): Store {
  if (mem) return mem;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Store | null;
    if (s && Array.isArray(s.results) && Array.isArray(s.best) && Array.isArray(s.days) && s.cards) return s;
  } catch {
    /* hỏng hoặc bị chặn: bắt đầu lại */
  }
  return {results: [], best: [], days: [], cards: {}};
}

function write(s: Store) {
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
      mem = null;
      return true;
    } catch {
      return false;
    }
  };
  if (save()) return;
  // Hết chỗ: bỏ nội dung các câu đã thuộc trước, rồi tới mọi câu; điểm và sao luôn giữ.
  for (const min of [2, 1]) {
    for (const c of Object.values(s.cards)) if (c.box >= min) c.q = null;
    if (save()) return;
  }
  mem = s;
}

export function guestProgress(): Progress {
  const s = read();
  const now = today();
  const cards = Object.values(s.cards);
  const boxes = new Map<string, Progress['boxes'][number]>();
  for (const {subject, box} of cards) {
    const k = `${subject}${box}`;
    boxes.set(k, {subject, box, n: (boxes.get(k)?.n ?? 0) + 1});
  }
  return {
    today: now,
    results: s.results,
    best: s.best,
    due: cards.filter((c) => c.q && c.due <= now).sort((a, b) => a.box - b.box || a.due.localeCompare(b.due)).slice(0, 40),
    weak: cards.filter((c) => c.wrong > 0).sort((a, b) => b.wrong / b.seen - a.wrong / a.seen || b.wrong - a.wrong).slice(0, 20),
    boxes: [...boxes.values()],
    days: s.days,
    ai: {speechSecs: 0, llmCalls: 0},
  };
}

export function guestRecord(list: Pending[]) {
  const s = read();
  const now = today();
  delete s.copy;
  for (const p of list) {
    const r = {subject: p.subject, module: p.module, score: p.score, total: p.total};
    s.results = [{...r, created_at: p.at ?? Math.floor(Date.now() / 1000)}, ...s.results].slice(0, 400);
    const old = s.best.find((b) => b.subject === r.subject && b.module === r.module);
    if (!old) s.best.push(r);
    else if (r.score / r.total > old.score / old.total) Object.assign(old, r);
    for (const {key, ok, q} of p.items) {
      const c = s.cards[key];
      const box = !ok ? 1 : !c ? 2 : c.due <= now ? Math.min(c.box + 1, 5) : c.box;
      const due = ok && c && c.due > now ? c.due : plus(now, GAP[box]);
      s.cards[key] = {key, subject: p.subject, q: q ?? c?.q ?? null, box, due, seen: (c?.seen ?? 0) + 1, wrong: (c?.wrong ?? 0) + (ok ? 0 : 1)};
    }
  }
  if (!s.days.includes(now)) s.days = [now, ...s.days].slice(0, 120);
  write(s);
}

/** Đang đăng nhập: chép sao và thẻ ôn về máy, để khi hết phiên bé không thấy mất hết. Máy đã có bài học riêng thì không đè. */
export function guestCopy(p: Progress) {
  const s = read();
  if (!s.copy && s.results.length) return;
  write({copy: true, results: p.results, best: p.best.map(({subject, module, score, total}) => ({subject, module, score, total})), days: p.days, cards: Object.fromEntries([...p.weak, ...p.due].map((c) => [c.key, c]))});
}
