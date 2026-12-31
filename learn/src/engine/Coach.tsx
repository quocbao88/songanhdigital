/**
 * "Lời cô" cuối bài: một câu khen và một mẹo. Cô AI viết theo bài vừa làm (khuôn mẫu chặt, kiểm ở máy chủ);
 * hết lượt AI, mất mạng hay AI viết không đạt thì dùng câu soạn sẵn. Bé chưa đọc trôi nên có nút nghe.
 */
import {useEffect, useState} from 'react';
import {api} from '../api';
import {rightText} from './Answer';
import {talk} from './speech';
import type {Answer} from '../progress';
import type {SubjectId} from './types';

export type Miss = {ask: string; right: string; heard?: string};
export type CoachFacts = {subject: SubjectId | 'mix'; title: string; score: number; total: number; wrong: Miss[]};
type Msg = {khen: string; meo: string; ai: boolean};

/** Câu sai trong bài trắc nghiệm, gọn để gửi cô AI. */
export const missesOf = (answers: Answer[]): Miss[] =>
  answers
    .filter((a) => !a.ok)
    .slice(0, 5)
    .map((a) => ({ask: a.q.ask.slice(0, 120), right: rightText(a.q).slice(0, 60), ...(a.heard ? {heard: a.heard.slice(0, 60)} : {})}));

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Câu soạn sẵn khi không dùng AI. */
export function cannedCoach(f: CoachFacts): Msg {
  const r = f.score / f.total;
  const khen =
    r === 1
      ? pick([`Con làm đúng cả ${f.total} câu, cô rất vui!`, 'Bài này con làm trọn vẹn, giỏi quá!'])
      : r >= 0.7
        ? pick([`Con đúng ${f.score} trên ${f.total} câu, con chăm lắm!`, 'Con làm bài rất cẩn thận, cô khen con!'])
        : pick(['Con đã cố gắng làm hết bài, cô khen con!', 'Con làm xong cả bài rồi, giỏi lắm!']);
  const w = f.wrong[0];
  const meo = w
    ? `Con xem lại câu "${w.ask.slice(0, 50)}": đáp án là ${w.right.slice(0, 40)}.`
    : pick(['Ngày mai con làm bài tiếp theo nhé.', 'Con thử bài khó hơn một chút nhé.']);
  return {khen, meo, ai: false};
}

export function Coach({facts}: {facts: CoachFacts}) {
  const [msg, setMsg] = useState<Msg | null>(null);
  useEffect(() => {
    let live = true;
    const fallback = () => live && setMsg(cannedCoach(facts));
    // Bài quá ngắn hoặc mất mạng: không tốn lượt AI.
    if (facts.total < 3 || (typeof navigator !== 'undefined' && navigator.onLine === false)) fallback();
    else
      api<{ok: boolean; khen?: string; meo?: string}>('coach', {...facts, title: facts.title.slice(0, 80), wrong: facts.wrong.slice(0, 5)})
        .then((r) => (r.ok && r.khen && r.meo ? live && setMsg({khen: r.khen, meo: r.meo, ai: true}) : fallback()))
        .catch(fallback);
    return () => {
      live = false;
    };
    // Chỉ hỏi một lần cho mỗi lượt làm bài.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="coach" aria-live="polite">
      <span className="coach-face" aria-hidden="true">
        👩‍🏫
      </span>
      {msg ? (
        <div className="coach-body">
          <p>
            <strong>{msg.khen}</strong> {msg.meo}
          </p>
          <button className="btn btn-plain small" onClick={() => talk(`${msg.khen} ${msg.meo}`, 'vi')}>
            🔊 Nghe lời cô
          </button>
          {msg.ai && <span className="muted small-text">Cô AI viết theo bài con vừa làm.</span>}
        </div>
      ) : (
        <p className="muted">Cô đang xem bài của con…</p>
      )}
    </div>
  );
}
