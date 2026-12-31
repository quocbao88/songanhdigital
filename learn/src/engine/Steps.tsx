/** Các bước của một cách tính, đi từng bước một. Dùng ở bài học, ở phần Học trước và khi bé làm sai phép tính. */
import {useEffect, useState} from 'react';
import {talk} from './speech';
import type {Step} from './types';
import {Visual} from './Visual';

/** ask: bật câu hỏi nhỏ, con trả lời đúng mới sang bước sau. */
export function Steps({steps, ask = false, onDone, doneText}: {steps: Step[]; ask?: boolean; onDone?: () => void; doneText?: string}) {
  const [i, setI] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [ok, setOk] = useState(false);
  const s = steps[i];
  const wait = ask && !!s.ask && !ok;
  const say = wait ? s.ask!.q : s.say;
  useEffect(() => {
    const t = setTimeout(() => talk(say, 'vi'), 250);
    return () => clearTimeout(t);
  }, [say, i]);
  const move = (k: number) => {
    setI(k);
    setWrong([]);
    setOk(false);
  };
  // Chưa trả lời thì hiện hình của bước trước, để không lộ đáp án.
  const shown = wait && i > 0 ? steps[i - 1] : s;
  const last = i + 1 === steps.length;
  return (
    <div className="steps">
      <ol className="step-dots" aria-label={`Bước ${i + 1} trên ${steps.length}`}>
        {steps.map((_, k) => (
          <li key={k} className={k < i ? 'past' : k === i ? 'here' : ''} />
        ))}
      </ol>
      <div className="step-fig">
        <Visual v={shown.fig} />
        {shown.eq && <p className="step-eq">{shown.eq}</p>}
      </div>
      <div className="step-side">
        <button className="step-say" onClick={() => talk(say, 'vi')}>
          <span aria-hidden="true">🔊</span>
          <span>{say}</span>
        </button>
        {wait && (
          <div className="step-opts">
            {s.ask!.options.map((o, k) => (
              <button key={k} className={`opt${wrong.includes(k) ? ' wrong' : ''}`} disabled={wrong.includes(k)} onClick={() => (k === s.ask!.answer ? setOk(true) : setWrong([...wrong, k]))}>
                {o}
              </button>
            ))}
          </div>
        )}
        {wait && wrong.length > 0 && (
          <p className="step-try" role="status">
            Chưa đúng. Con nhìn lại hình rồi thử lần nữa nhé.
          </p>
        )}
        {s.parent && (
          <p className="step-parent">
            <strong>Bố mẹ:</strong> {s.parent}
          </p>
        )}
        <div className="step-nav">
          <button className="btn btn-secondary" disabled={i === 0} onClick={() => move(i - 1)}>
            Bước trước
          </button>
          {!last && (
            <button className="btn btn-primary" disabled={wait} onClick={() => move(i + 1)}>
              Bước sau
            </button>
          )}
          {last && onDone && (
            <button className="btn btn-primary" disabled={wait} onClick={onDone}>
              {doneText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
