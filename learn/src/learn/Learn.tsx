import {useCallback, useEffect, useMemo, useState} from 'react';
import {fmtDate, getName, loadResults, saveResult, setName, type Result} from '../kid';
import {speaking, type Word} from './data';
import {modules, type Module, type Question} from './modules';
import {canSpeak, isIOS, speak} from './speech';
import {Visual} from './Visual';
import {SceneTask} from './Scene';
import {Exam} from './Exam';

const stars = (score: number, total: number) => {
  const r = score / total;
  return r >= 0.9 ? 3 : r >= 0.7 ? 2 : r >= 0.4 ? 1 : 0;
};
const Stars = ({n}: {n: number}) => (
  <span className="stars" aria-label={`${n} sao`}>
    {[0, 1, 2].map((i) => (i < n ? '⭐' : '☆')).join('')}
  </span>
);

/* ---------- Thẻ từ ---------- */
function Cards({words}: {words: Word[]}) {
  return (
    <ul className="flash">
      {words.map((w) => (
        <li key={w.en}>
          <button onClick={() => speak(w.en)} aria-label={`Nghe: ${w.en}`}>
            {w.pic && (
              <span className="pic" aria-hidden="true">
                {w.pic}
              </span>
            )}
            <span className="en">{w.en}</span>
            <span className="vi">{w.vi}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Làm bài ---------- */
function Quiz({mod, onSaved}: {mod: Module; onSaved: () => void}) {
  const [qs, setQs] = useState<Question[]>(() => mod.make!());
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const q = qs[i];

  // Đọc câu hỏi mỗi khi sang câu mới.
  useEffect(() => {
    if (q && !done) {
      const t = setTimeout(() => speak(q.ask), 250);
      return () => clearTimeout(t);
    }
  }, [q, done]);

  const choose = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    if (k === q.answer) setScore((s) => s + 1);
    speak(k === q.answer ? (q.reply ?? 'Good job!') : (q.reply ?? ''));
  };

  const next = () => {
    if (i + 1 < qs.length) {
      setI(i + 1);
      setPicked(null);
      return;
    }
    setDone(true);
    speak(score >= qs.length * 0.7 ? 'Great job!' : 'Good try! Let’s practice again.');
    saveResult(mod.id, score, qs.length);
    onSaved();
  };

  const again = () => {
    setQs(mod.make!());
    setI(0);
    setPicked(null);
    setScore(0);
    setDone(false);
  };

  if (done)
    return (
      <div className="card quiz-end">
        <Stars n={stars(score, qs.length)} />
        <h2>
          Con đúng {score}/{qs.length} câu
        </h2>
        <p className="muted">{score === qs.length ? 'Xuất sắc! 🎉' : score >= qs.length * 0.7 ? 'Giỏi lắm!' : 'Mình luyện thêm một lượt nhé!'}</p>
        <button className="btn btn-primary" onClick={again}>
          Làm lại
        </button>
      </div>
    );

  const answered = picked !== null;
  const scene = q.visual.kind === 'find' || q.visual.kind === 'place' ? q.visual : null;
  return (
    <div className="card quiz">
      <div className="quiz-top">
        <progress value={i + (answered ? 1 : 0)} max={qs.length} aria-label="Tiến độ" />
        <span className="muted">
          {i + 1}/{qs.length}
        </span>
      </div>
      <p className="hint">{q.hint}</p>
      {scene ? <SceneTask key={i} v={scene} done={answered} onDone={(ok) => choose(ok ? q.answer : -1)} /> : <Visual v={q.visual} />}
      <button className="ask" onClick={() => speak(q.ask)}>
        <span aria-hidden="true">🔊</span> {q.visual.kind === 'listen' || q.visual.kind === 'word' ? 'Nghe lại' : q.ask}
      </button>
      <div className={`opts${q.options.every((o) => (o.pic || o.img) && !o.text) ? ' pics' : ''}`}>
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
      <div className="quiz-foot" aria-live="polite">
        {answered && (
          <>
            <p className={picked === q.answer ? 'ok big' : 'error big'}>{picked === q.answer ? '✔ Đúng rồi!' : '✘ Chưa đúng'}</p>
            {q.reply && (
              <button className="reply" onClick={() => speak(q.reply!)}>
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

/* ---------- Luyện nói ---------- */
function Speaking() {
  const [shown, setShown] = useState<Record<string, boolean>>({});
  return (
    <div className="speak">
      <p className="muted">Bấm 🔊 để nghe câu hỏi, con trả lời to, rồi bấm "Xem câu mẫu" để so sánh.</p>
      {speaking.map((part) => (
        <section key={part.title}>
          <h3>{part.title}</h3>
          <ul className="speak-cards">
            {part.cards.map((c, ci) => (
              <li key={ci} className="card">
                {c.img ? (
                  <img className="speak-img" src={c.img} alt={c.alt ?? ''} />
                ) : (
                  c.pic && (
                    <span className="pic" aria-hidden="true">
                      {c.pic}
                    </span>
                  )
                )}
                {c.lines.map((l, li) => {
                  const key = `${part.title}-${ci}-${li}`;
                  return (
                    <div key={key} className="speak-line">
                      <button className="ask" onClick={() => speak(l.q)}>
                        🔊 {l.q}
                      </button>
                      {shown[key] ? (
                        <button className="reply" onClick={() => speak(l.a)}>
                          🔊 {l.a}
                        </button>
                      ) : (
                        <button className="btn btn-plain small" onClick={() => setShown({...shown, [key]: true})}>
                          Xem câu mẫu
                        </button>
                      )}
                    </div>
                  );
                })}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ---------- Tên bé ---------- */
function WhoAmI({name, onChange}: {name: string; onChange: (n: string) => void}) {
  const [edit, setEdit] = useState(!name);
  const [text, setText] = useState(name);
  const save = () => {
    onChange(text);
    setEdit(false);
  };
  if (!edit)
    return (
      <div className="who-row">
        <span>
          Xin chào, <strong>{name || 'bạn nhỏ'}</strong>! 👋
        </span>
        <button className="btn btn-plain small" onClick={() => setEdit(true)}>
          Đổi tên
        </button>
      </div>
    );
  return (
    <form
      className="who-row"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className="grow">
        <span className="sr-only">Tên của con</span>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={30} placeholder="Con tên là gì?" autoComplete="given-name" />
      </label>
      <button type="submit" className="btn btn-primary small">
        Lưu
      </button>
      {name && (
        <button type="button" className="btn btn-plain small" onClick={() => (setText(name), setEdit(false))}>
          Hủy
        </button>
      )}
    </form>
  );
}

/* ---------- Trang chính ---------- */
export function Learn() {
  const [open, setOpen] = useState<Module | null>(null);
  const [mode, setMode] = useState<'cards' | 'quiz' | 'speak' | 'exam'>('quiz');
  const [name, setNameState] = useState(getName);
  const [results, setResults] = useState<Result[]>(() => loadResults(getName()));
  const load = useCallback(() => setResults(loadResults(getName())), []);
  const rename = (n: string) => {
    setName(n);
    setNameState(getName());
    load();
  };

  const best = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of results) m.set(r.module, Math.max(m.get(r.module) ?? 0, stars(r.score, r.total)));
    return m;
  }, [results]);

  const groups = useMemo(() => {
    const g = new Map<string, Module[]>();
    for (const m of modules) g.set(m.group, [...(g.get(m.group) ?? []), m]);
    return [...g.entries()];
  }, []);

  const start = (m: Module) => {
    setOpen(m);
    setMode(m.exam ? 'exam' : m.speaking ? 'speak' : m.words ? 'cards' : 'quiz');
    window.scrollTo(0, 0);
  };

  if (open)
    return (
      <div className="learn">
        <button className="btn btn-plain back" onClick={() => setOpen(null)}>
          ‹ Các bài ôn
        </button>
        <h1 className="page-title">
          <span aria-hidden="true">{open.icon}</span> {open.title}
        </h1>
        <p className="muted">{open.group}</p>
        {!open.speaking && !open.exam && open.words && (
          <div className="seg" role="group" aria-label="Chế độ">
            <button aria-pressed={mode === 'cards'} onClick={() => setMode('cards')}>
              Học từ
            </button>
            <button aria-pressed={mode === 'quiz'} onClick={() => setMode('quiz')}>
              Làm bài
            </button>
          </div>
        )}
        {mode === 'cards' && open.words && <Cards words={open.words} />}
        {mode === 'quiz' && open.make && <Quiz key={open.id} mod={open} onSaved={load} />}
        {mode === 'speak' && <Speaking />}
        {mode === 'exam' && <Exam onSaved={load} />}
      </div>
    );

  return (
    <div className="learn">
      <section className="banner">
        <h1 className="page-title">
          Ôn tiếng Anh <em>lớp 1</em>
        </h1>
        <p>Theo đề cương cuối học kỳ I, năm học 2026–2027. Mỗi bài 10 câu, máy đọc to câu hỏi và câu trả lời. Có bài thi thử nói với cô 5 phút.</p>
      </section>
      <WhoAmI name={name} onChange={rename} />
      {canSpeak() ? (
        <div className="sound-check">
          <button type="button" className="btn btn-secondary small" onClick={() => speak('Hello! Can you hear me?')}>
            🔊 Thử loa
          </button>
          <span className="muted small-text">
            {isIOS()
              ? 'Không nghe thấy? Tắt chế độ Im lặng của iPhone/iPad (công tắc hoặc nút Tác vụ bên cạnh máy) rồi tăng âm lượng.'
              : 'Không nghe thấy? Kiểm tra âm lượng và loa của máy.'}
          </span>
        </div>
      ) : (
        <p className="error">Trình duyệt này không đọc to được. Hãy dùng Chrome, Edge hoặc Safari.</p>
      )}

      {groups.map(([g, ms]) => (
        <section key={g}>
          <h2 className="group-title">{g}</h2>
          <ul className="mods">
            {ms.map((m) => (
              <li key={m.id}>
                <button className="mod" onClick={() => start(m)}>
                  <span className="icon" aria-hidden="true">
                    {m.icon}
                  </span>
                  <span className="name">{m.title}</span>
                  {!m.speaking && <Stars n={best.get(m.id) ?? 0} />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {results.length > 0 && (
        <section className="card">
          <h2>Lần làm bài gần đây</h2>
          <ul className="list">
            {results.slice(0, 15).map((r, k) => (
              <li key={k}>
                <span className="list-main static">
                  <strong>
                    {modules.find((m) => m.id === r.module)?.title ?? r.module} · {r.score}/{r.total}
                  </strong>
                  <span className="muted">
                    {fmtDate(r.created_at)}
                  </span>
                </span>
                <Stars n={stars(r.score, r.total)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
