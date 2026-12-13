/** Làm bài dùng chung cho mọi môn: chọn đáp án, xếp thứ tự, điền vào ô, có gợi ý từng bước. */
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {SceneTask} from '../subjects/en/Scene';
import type {Answer} from '../progress';
import {starsOf} from '../progress';
import {speak, type Lang} from './speech';
import type {Input, Question, SubjectId} from './types';
import {shuffle} from './util';
import {Visual} from './Visual';

export const Stars = ({n}: {n: number}) => (
  <span className="stars" aria-label={`${n} sao`}>
    {[0, 1, 2].map((i) => (
      <span key={i} className={i < n ? 'star' : 'star off'}>
        ⭐
      </span>
    ))}
  </span>
);

const RATE: Record<Lang, number> = {en: 0.85, vi: 0.95};
export const talk = (text: string, lang: Lang) => speak(text, RATE[lang], lang);

const PRAISE: Record<Lang, {right: string; end: [string, string]}> = {
  en: {right: 'Good job!', end: ['Great job!', 'Good try! Let’s practice again.']},
  vi: {right: 'Đúng rồi!', end: ['Con giỏi quá!', 'Con cố gắng lắm! Mình luyện thêm nhé.']},
};

/* ---------- Xếp thứ tự ---------- */
function OrderInput({inp, done, onSubmit}: {inp: Extract<Input, {kind: 'order'}>; done: boolean; onSubmit: (s: string) => void}) {
  const bank = useMemo(() => {
    // Xáo tới khi khác thứ tự đúng (nếu được).
    let b = shuffle(inp.tokens.map((t, i) => ({t, i})));
    for (let k = 0; k < 5 && inp.tokens.length > 1 && b.every((x, j) => x.t === inp.tokens[j]); k++) b = shuffle(b);
    return b;
  }, [inp]);
  const [built, setBuilt] = useState<number[]>([]);
  const used = new Set(built);
  return (
    <div className="order">
      <div className="order-built" aria-label="Con xếp">
        {built.length === 0 && <span className="muted">Chạm vào các ô bên dưới theo thứ tự</span>}
        {built.map((k) => (
          <button key={k} className="tok on" disabled={done} onClick={() => setBuilt(built.filter((x) => x !== k))}>
            {bank[k].t}
          </button>
        ))}
      </div>
      <div className="order-bank">
        {bank.map((x, k) => (
          <button key={k} className="tok" disabled={done || used.has(k)} onClick={() => setBuilt([...built, k])}>
            {x.t}
          </button>
        ))}
      </div>
      {!done && (
        <button className="btn btn-primary" disabled={built.length !== bank.length} onClick={() => onSubmit(built.map((k) => bank[k].t).join(inp.join))}>
          Kiểm tra
        </button>
      )}
    </div>
  );
}

/* ---------- Điền vào ô ---------- */
function FillInput({inp, done, onSubmit}: {inp: Extract<Input, {kind: 'fill'}>; done: boolean; onSubmit: (s: string) => void}) {
  const [v, setV] = useState('');
  const keys = inp.keys ?? (inp.pad === 'num' ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] : []);
  const max = Math.max(inp.answer.length, 3);
  return (
    <div className="fill">
      <p className="fill-line">
        {inp.before && <span>{inp.before}</span>}
        <output className={`fill-box${v ? '' : ' empty'}`} aria-label="Ô trả lời">
          {v || '?'}
        </output>
        {inp.after && <span>{inp.after}</span>}
      </p>
      {!done && (
        <>
          <div className={`keypad${inp.pad === 'num' ? ' num' : ''}`}>
            {keys.map((k) => (
              <button key={k} className="key" onClick={() => v.length < max && setV(v + k)}>
                {k}
              </button>
            ))}
            <button className="key back" aria-label="Xóa" onClick={() => setV(v.slice(0, -1))}>
              ⌫
            </button>
          </div>
          <button className="btn btn-primary" disabled={!v} onClick={() => onSubmit(v)}>
            Kiểm tra
          </button>
        </>
      )}
    </div>
  );
}

/** Đáp án đúng viết thành chữ (để báo khi bé sai). */
export function rightText(q: Question): string {
  if (q.input?.kind === 'order') return q.input.tokens.join(q.input.join);
  if (q.input?.kind === 'fill') return [q.input.before, q.input.answer, q.input.after].filter(Boolean).join(' ');
  const o = q.options[q.answer];
  return o?.text ?? o?.pic ?? '';
}

export type QuizProps = {
  subject: SubjectId;
  lang: Lang;
  make: () => Question[];
  /** Bài làm xong: trả từng câu đúng/sai để lưu và ôn lại. */
  onFinish: (answers: Answer[], score: number) => void;
  /** Câu hỏi từ nhiều môn (bài ôn trộn): môn của từng câu. */
  subjectOf?: (q: Question) => SubjectId;
  /** Thêm vào màn kết thúc (vd. lời cô); hàm thì nhận các câu vừa làm. */
  endExtra?: ReactNode | ((answers: Answer[], score: number) => ReactNode);
};

export function Quiz({subject, lang, make, onFinish, subjectOf, endExtra}: QuizProps) {
  const [qs, setQs] = useState<Question[]>(make);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [hintN, setHintN] = useState(0);
  const [done, setDone] = useState(false);
  const q = qs[i];
  const ql: Lang = q?.lang ?? lang;
  const score = answers.filter((a) => a.ok).length;

  useEffect(() => {
    if (q && !done) {
      const t = setTimeout(() => talk(q.speech ?? q.ask, ql), 250);
      return () => clearTimeout(t);
    }
  }, [q, done, ql]);

  const answered = picked !== null || typed !== null;
  const ok = q?.input ? typed !== null && norm(typed) === norm(q.input.kind === 'order' ? q.input.tokens.join(q.input.join) : q.input.answer) : picked === q?.answer;

  const settle = (right: boolean) => {
    setAnswers((a) => [...a, {q, ok: right, subject: subjectOf ? subjectOf(q) : subject}]);
    const r = PRAISE[ql];
    talk(right ? (q.reply ?? r.right) : (q.reply ?? rightText(q)), ql);
  };

  const choose = (k: number) => {
    if (answered) return;
    setPicked(k);
    settle(k === q.answer);
  };
  const submit = (s: string) => {
    if (answered || !q.input) return;
    setTyped(s);
    settle(norm(s) === norm(q.input.kind === 'order' ? q.input.tokens.join(q.input.join) : q.input.answer));
  };

  const next = () => {
    if (i + 1 < qs.length) {
      setI(i + 1);
      setPicked(null);
      setTyped(null);
      setHintN(0);
      return;
    }
    setDone(true);
    talk(score >= qs.length * 0.7 ? PRAISE[lang].end[0] : PRAISE[lang].end[1], lang);
    onFinish(answers, score);
  };

  const again = () => {
    setQs(make());
    setI(0);
    setPicked(null);
    setTyped(null);
    setAnswers([]);
    setHintN(0);
    setDone(false);
  };

  if (!q && !done) return <p className="muted card">Chưa có câu nào ở đây.</p>;

  if (done)
    return (
      <div className="card quiz-end">
        <Stars n={starsOf(score, qs.length)} />
        <h2>
          Con đúng {score}/{qs.length} câu
        </h2>
        <p className="muted">{score === qs.length ? 'Xuất sắc! 🎉' : score >= qs.length * 0.7 ? 'Giỏi lắm!' : 'Mình luyện thêm một lượt nhé!'}</p>
        {typeof endExtra === 'function' ? endExtra(answers, score) : endExtra}
        <button className="btn btn-primary" onClick={again}>
          Làm lại
        </button>
      </div>
    );

  const scene = q.visual.kind === 'find' || q.visual.kind === 'place' ? q.visual : null;
  const pics = q.options.length > 0 && q.options.every((o) => (o.pic || o.img) && !o.text);
  return (
    <div className="card quiz">
      <div className="quiz-top">
        <progress value={i + (answered ? 1 : 0)} max={qs.length} aria-label="Tiến độ" />
        <span className="muted">
          {i + 1}/{qs.length}
        </span>
      </div>
      <p className="hint">{q.hint}</p>
      {scene ? <SceneTask key={i} v={scene} done={answered} onDone={(r) => choose(r ? q.answer : -1)} /> : <Visual v={q.visual} />}
      <button className="ask" onClick={() => talk(q.speech ?? q.ask, ql)}>
        <span aria-hidden="true">🔊</span> {q.visual.kind === 'listen' || q.visual.kind === 'word' ? 'Nghe lại' : q.ask}
      </button>
      {q.hints && q.hints.length > 0 && !answered && (
        <div className="hints">
          {q.hints.slice(0, hintN).map((h, k) => (
            <p key={k} className="hint-step">
              💡 {h}
            </p>
          ))}
          {hintN < q.hints.length && (
            <button
              className="btn btn-plain small"
              onClick={() => {
                talk(q.hints![hintN], 'vi');
                setHintN(hintN + 1);
              }}
            >
              💡 Gợi ý {hintN > 0 ? 'tiếp' : ''}
            </button>
          )}
        </div>
      )}
      {q.input?.kind === 'order' && <OrderInput key={i} inp={q.input} done={answered} onSubmit={submit} />}
      {q.input?.kind === 'fill' && <FillInput key={i} inp={q.input} done={answered} onSubmit={submit} />}
      {!q.input && (
        <div className={`opts${pics ? ' pics' : ''}${q.options.length > 4 ? ' many' : ''}`}>
          {q.options.map((o, k) => {
            const state = !answered ? '' : k === q.answer ? 'right' : k === picked ? 'wrong' : 'off';
            return (
              <button key={k} className={`opt ${state}`} onClick={() => choose(k)} disabled={answered && state === 'off'}>
                {o.pic && (
                  <span className="pic" aria-hidden={!!o.text}>
                    {o.pic}
                  </span>
                )}
                {o.img && <img src={o.img} alt="" draggable={false} />}
                {o.text && <span>{o.text}</span>}
                {(o.pic || o.img) && !o.text && <span className="sr-only">Lựa chọn {k + 1}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="quiz-foot" aria-live="polite">
        {answered && (
          <>
            <p className={ok ? 'ok big' : 'error big'}>
              {subject === 'en' ? (ok ? '🎉 Giỏi lắm!' : '💪 Chưa đúng, mình nghe đáp án nhé') : ok ? '✔ Đúng rồi!' : '✘ Chưa đúng'}
            </p>
            {!ok && q.input && <p className="right-answer">Đáp án: {rightText(q)}</p>}
            {q.reply && (
              <button className="reply" onClick={() => talk(q.reply!, ql)}>
                🔊 {q.reply}
              </button>
            )}
            <button className="btn btn-primary" onClick={next} autoFocus>
              {i + 1 < qs.length ? 'Câu tiếp' : 'Xem kết quả'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** So đáp án gõ/xếp: bỏ khoảng trắng thừa, không phân biệt hoa thường. */
const norm = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
