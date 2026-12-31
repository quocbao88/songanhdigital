/** Làm bài dùng chung cho mọi môn: chọn đáp án, xếp thứ tự, điền vào ô, có gợi ý từng bước. */
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {SceneTask} from '../subjects/en/Scene';
import type {Answer} from '../progress';
import {starsOf} from '../progress';
import {Art} from './Art';
import {AnswerBox, complete, emptyVal, isRight, rightText, type Val} from './Answer';
import {talk, type Lang} from './speech';
import {Steps} from './Steps';
import {howTo} from '../subjects/math/methods';
import type {Question, Step, SubjectId} from './types';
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

const PRAISE: Record<Lang, {right: string; end: [string, string]}> = {
  en: {right: 'Good job!', end: ['Great job!', 'Good try! Let’s practice again.']},
  vi: {right: 'Đúng rồi!', end: ['Con giỏi quá!', 'Con cố gắng lắm! Mình luyện thêm nhé.']},
};

/** Các bước giải phép tính của câu này (không phải phép tính thì không có). */
function explain(q: Question): Step[] | null {
  const v = q.visual;
  const calc = v.kind === 'column' ? `${v.a} ${v.op} ${v.b}` : /^\d+ [+−] \d+(?= = )/.exec(q.ask)?.[0];
  return calc ? (howTo(`${calc} = ?`)?.steps ?? null) : null;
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
  // Câu nhập: phần bé đang làm, và đã bấm Kiểm tra chưa.
  const [val, setVal] = useState<Val | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [hintN, setHintN] = useState(0);
  // Con làm sai phép tính: mở phần xem cách làm.
  const [how, setHow] = useState(false);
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

  const answered = picked !== null || checked;
  const cur = val ?? (q ? emptyVal(q) : []);
  const steps = useMemo(() => (q ? explain(q) : null), [q]);
  const ok = !!q && (q.input ? checked && isRight(q, cur) : picked === q.answer);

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
  const submit = () => {
    if (answered) return;
    setChecked(true);
    settle(isRight(q, cur));
  };

  const next = () => {
    if (i + 1 < qs.length) {
      setI(i + 1);
      setPicked(null);
      setVal(null);
      setChecked(false);
      setHintN(0);
      setHow(false);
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
    setVal(null);
    setChecked(false);
    setAnswers([]);
    setHintN(0);
    setHow(false);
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
  const pics = q.options.length > 0 && q.options.every((o) => (o.pic || o.img || o.art) && !o.text);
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
      {q.input && <AnswerBox key={i} inp={q.input} v={cur} set={setVal} done={answered} />}
      {q.input && !answered && (
        <button className="btn btn-primary" disabled={!complete(q, cur)} onClick={submit}>
          Kiểm tra
        </button>
      )}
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
                {o.art && <Art a={o.art} />}
                {o.text && <span>{o.text}</span>}
                {(o.pic || o.img || o.art) && !o.text && <span className="sr-only">Lựa chọn {k + 1}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="quiz-foot" aria-live="polite">
        {answered && (
          <>
            <p className={ok ? 'ok big' : 'error big'}>
              {ok ? '🎉 Đúng rồi!' : '💪 Chưa đúng, mình xem lại nhé'}
            </p>
            {!ok && q.input && <p className="right-answer">Đáp án: {rightText(q)}</p>}
            {q.reply && (
              <button className="reply" onClick={() => talk(q.reply!, ql)}>
                🔊 {q.reply}
              </button>
            )}
            {!ok && steps && !how && (
              <button className="btn btn-secondary" onClick={() => setHow(true)}>
                🧮 Xem cách làm
              </button>
            )}
            {!ok && steps && how && <Steps steps={steps} />}
            <button className="btn btn-primary" onClick={next} autoFocus>
              {i + 1 < qs.length ? 'Câu tiếp' : 'Xem kết quả'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
