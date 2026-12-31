/** Trang một bài: học trước, rồi làm bài. */
import {useState} from 'react';
import {Coach, missesOf} from './engine/Coach';
import {GuideCard, guidesFor} from './engine/GuideView';
import {LearnFirst, methodOf} from './engine/MethodLesson';
import {Quiz, Stars} from './engine/Quiz';
import type {Module, Subject} from './engine/types';
import type {Answer} from './progress';
import {Exam} from './subjects/en/Exam';
import {Cards, Speaking} from './subjects/en/views';

type Props = {s: Subject; m: Module; stars: number; record: (answers: Answer[], score?: number, total?: number) => void};

export function Lesson({s, m, stars, record}: Props) {
  const first = !!(m.learn || m.words);
  // Chưa được 2 sao thì mở phần học trước; bài đã chắc thì vào làm luôn.
  const [mode, setMode] = useState<'learn' | 'quiz'>(first && stars < 2 ? 'learn' : 'quiz');
  const [full, setFull] = useState(false);
  const View = m.view ? s.views?.[m.view] : undefined;
  const how = m.view === 'method' ? methodOf(m) : undefined;
  const guides = guidesFor(s.guides, m.group);
  return (
    <div className="learn" data-kid={full ? undefined : ''} data-subject={s.id}>
      <header className="lesson-head">
        <a className="btn back" href={`#${s.id}`}>
          ‹ {s.name}
        </a>
        <div>
          <h1 className="page-title">{m.title}</h1>
          <p className="muted">{how ? how.goal : m.group}</p>
        </div>
        {!m.speaking && <Stars n={stars} />}
      </header>
      {first && m.make && (
        <div className="seg" role="group" aria-label="Chế độ">
          <button aria-pressed={mode === 'learn'} onClick={() => setMode('learn')}>
            1. {m.words ? 'Học từ' : 'Học cách làm'}
          </button>
          <button aria-pressed={mode === 'quiz'} onClick={() => setMode('quiz')}>
            2. Làm bài
          </button>
        </div>
      )}
      {m.speaking ? (
        <Speaking semester={m.semester ?? 1} />
      ) : m.exam ? (
        <Exam semester={m.semester ?? 1} onSaved={(score, total) => record([], score, total)} />
      ) : View ? (
        <View module={m} record={record} onFull={setFull} />
      ) : mode === 'learn' && m.learn ? (
        <LearnFirst ids={m.learn} onQuiz={() => (setMode('quiz'), window.scrollTo(0, 0))} />
      ) : mode === 'learn' && m.words ? (
        <Cards words={m.words} />
      ) : m.make ? (
        <Quiz
          subject={s.id}
          lang={s.lang}
          make={m.make}
          onFinish={(answers, score) => record(answers, score, answers.length)}
          endExtra={(answers, score) => <Coach facts={{subject: s.id, title: m.title, score, total: answers.length, wrong: missesOf(answers)}} />}
        />
      ) : null}
      {guides.map((g) => (
        <GuideCard key={g.id} g={g} />
      ))}
    </div>
  );
}
