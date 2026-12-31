/** Bài học cách tính: bố mẹ làm mẫu, con cùng làm, con tự làm, rồi chơi ở nhà. Nội dung ở subjects/math/methods.ts. */
import {useState} from 'react';
import {methodById} from '../subjects/math/methods';
import {Quiz} from './Quiz';
import {Steps} from './Steps';
import type {Method, Module, ViewProps} from './types';
import {series} from './util';

const PHASES = ['Xem cách làm', 'Cùng làm', 'Con tự làm', 'Chơi ở nhà'];

function Play({m, again}: {m: Method; again: () => void}) {
  return (
    <div className="card play-home">
      <h2>🏡 Chơi ở nhà, không cần màn hình</h2>
      <p className="big">{m.play}</p>
      <p>
        Mẹo cần nhớ: <strong>{m.rhyme}</strong>
      </p>
      <p className="muted">Chơi 5 đến 10 phút, dừng khi con còn vui. Hai, ba hôm sau hỏi lại mẹo này một lần.</p>
      <button className="btn btn-secondary" onClick={again}>
        Xem lại từ đầu
      </button>
    </div>
  );
}

/** Bài trong nhóm Học cách tính có mã "hoc-<mẹo>". */
export const methodOf = (m: Module) => methodById(m.id.slice('hoc-'.length));

/** Câu mẹo và việc cần làm ở lượt này. */
const Intro = ({m, together}: {m: Method; together: boolean}) => (
  <p className="intro">
    <strong>
      {m.icon} {m.rhyme}
    </strong>{' '}
    <span className="muted">{together ? 'Số mới, con trả lời từng bước. Bố mẹ chờ con nghĩ, chưa nhắc vội.' : `Bố mẹ và con cùng xem. Chuẩn bị: ${m.prepare}.`}</span>
  </p>
);

export function MethodLesson({module, record}: ViewProps) {
  const m = methodOf(module)!;
  const [phase, setPhase] = useState(0);
  const [example, setExample] = useState(() => ({n: 0, steps: m.steps()}));
  const go = (p: number) => {
    setPhase(p);
    setExample((e) => ({n: e.n + 1, steps: m.steps()}));
    window.scrollTo(0, 0);
  };
  return (
    <div className="method">
      <div className="phases" role="group" aria-label="Các phần của bài">
        {PHASES.map((p, k) => (
          <button key={p} aria-pressed={k === phase} onClick={() => go(k)}>
            <b>{k + 1}</b> {p}
          </button>
        ))}
      </div>
      {phase < 2 && (
        <section className="card">
          <Intro m={m} together={phase === 1} />
          <Steps key={example.n} steps={example.steps} ask={phase === 1} onDone={() => go(phase + 1)} doneText={phase === 0 ? 'Cùng làm nào' : 'Con tự làm'} />
          <button className="btn btn-plain" onClick={() => go(phase)}>
            🎲 Ví dụ khác
          </button>
        </section>
      )}
      {phase === 2 && (
        <Quiz
          key={example.n}
          subject="math"
          lang="vi"
          make={() => series(6, m.practice)}
          onFinish={(answers, score) => record(answers, score, answers.length)}
          endExtra={
            <button className="btn btn-secondary" onClick={() => go(3)}>
              🏡 Trò chơi ở nhà
            </button>
          }
        />
      )}
      {phase === 3 && <Play m={m} again={() => go(0)} />}
    </div>
  );
}

/** Phần Học trước của một bài theo sách: lần lượt từng mẹo, xem mẫu rồi cùng làm, sau đó mới làm bài. */
export function LearnFirst({ids, onQuiz}: {ids: string[]; onQuiz: () => void}) {
  // Mỗi mẹo hai lượt: lượt chẵn xem mẫu, lượt lẻ cùng làm.
  const [turn, setTurn] = useState(() => ({n: 0, steps: methodById(ids[0])!.steps()}));
  const k = Math.floor(turn.n / 2);
  const m = methodById(ids[k])!;
  const go = (n: number) => {
    if (n >= ids.length * 2) return onQuiz();
    setTurn({n, steps: methodById(ids[Math.floor(n / 2)])!.steps()});
  };
  const together = turn.n % 2 === 1;
  return (
    <section className="card learn-first">
      {ids.length > 1 && (
        <div className="phases" role="group" aria-label="Các mẹo của bài">
          {ids.map((id, i) => (
            <button key={id} aria-pressed={i === k} onClick={() => go(i * 2)}>
              <b>{i + 1}</b> {methodById(id)!.title}
            </button>
          ))}
        </div>
      )}
      {ids.length === 1 && <h2>{m.title}</h2>}
      <Intro m={m} together={together} />
      <Steps key={turn.n} steps={turn.steps} ask={together} onDone={() => go(turn.n + 1)} doneText={!together ? 'Cùng làm nào' : k + 1 < ids.length ? 'Mẹo tiếp theo' : 'Con làm bài'} />
    </section>
  );
}
