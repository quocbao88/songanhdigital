/** Phiếu cuối tuần và tạo đề: chọn môn, chọn phần ôn, rồi in ra giấy hoặc làm ngay trên máy. */
import {useMemo, useState} from 'react';
import {Coach, missesOf} from './engine/Coach';
import {PaperQ, paperAnswer} from './engine/Paper';
import {Quiz} from './engine/Quiz';
import type {Question, Subject, SubjectId} from './engine/types';
import {parseCard} from './cards';
import type {Answer, Progress} from './progress';
import {onPaper, pickQuestions, sheetModules} from './sheet';
import {SUBJECTS} from './subjects';
import {methodById} from './subjects/math/methods';

const COUNTS = [0, 4, 6, 8, 10, 15, 20];
const START: Record<SubjectId, number> = {math: 8, vi: 6, en: 4};
const WEEK = 7 * 24 * 3600;
/** Số câu con hay sai đưa thêm vào mỗi môn. */
const MAX_WEAK = 2;

/** Phần con học trong 7 ngày qua; chưa học gì thì lấy nhóm của bài kế tiếp. */
function recentGroups(s: Subject, p: Progress, sem: 1 | 2, next: string | undefined): string[] {
  const from = Date.now() / 1000 - WEEK;
  const ids = new Set(p.results.filter((r) => r.subject === s.id && r.created_at >= from).map((r) => r.module));
  const mods = sheetModules(s, sem);
  const got = [...new Set(mods.filter((m) => ids.has(m.id)).map((m) => m.group))];
  if (got.length) return got;
  const m = mods.find((x) => x.id === next) ?? mods[0];
  return m ? [m.group] : [];
}

type Item = {s: Subject; q: Question};

export function SheetPage({p, sem, next, record}: {p: Progress; sem: 1 | 2; next: Map<SubjectId, string>; record: (answers: Answer[]) => void}) {
  const [semester, setSemester] = useState(sem);
  const [count, setCount] = useState(START);
  const [groups, setGroups] = useState(() => new Map(SUBJECTS.map((s) => [s.id, recentGroups(s, p, sem, next.get(s.id))])));
  const [weak, setWeak] = useState(true);
  const [keys, setKeys] = useState(true);
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);

  const items = useMemo((): Item[] => {
    return SUBJECTS.flatMap((s) => {
      const n = count[s.id];
      const mods = sheetModules(s, semester).filter((m) => groups.get(s.id)!.includes(m.group));
      if (!n) return [];
      const missed = weak ? [...p.weak, ...p.due].filter((c) => c.subject === s.id && c.wrong > 0).flatMap((c) => parseCard(c) ?? []) : [];
      const old = missed.filter((q, i) => onPaper(q) && missed.findIndex((x) => x.key === q.key) === i).slice(0, Math.min(MAX_WEAK, n));
      return [...old, ...pickQuestions(mods, n - old.length)].map((q) => ({s, q: {...q, lang: q.lang ?? s.lang}}));
    });
    // round: bấm "Đổi câu khác" thì sinh lại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semester, count, groups, weak, round, p]);

  const tips = useMemo(() => {
    const ids = new Set(sheetModules(SUBJECTS.find((s) => s.id === 'math')!, semester).filter((m) => count.math && groups.get('math')!.includes(m.group)).flatMap((m) => m.learn ?? []));
    return [...ids].slice(0, 3).flatMap((id) => methodById(id) ?? []);
  }, [semester, count, groups]);

  const toggle = (s: SubjectId, g: string) => {
    const now = groups.get(s)!;
    setGroups(new Map(groups).set(s, now.includes(g) ? now.filter((x) => x !== g) : [...now, g]));
  };
  const changeSem = (k: 1 | 2) => {
    setSemester(k);
    setGroups(new Map(SUBJECTS.map((s) => [s.id, recentGroups(s, p, k, next.get(s.id))])));
  };

  if (playing) {
    const of = new Map(items.map((i) => [i.q, i.s.id]));
    return (
      <>
        <button className="btn btn-plain back" onClick={() => setPlaying(false)}>
          ‹ Sửa đề
        </button>
        <Quiz
          subject="math"
          lang="vi"
          make={() => items.map((i) => i.q)}
          subjectOf={(q) => of.get(q)!}
          onFinish={record}
          endExtra={(answers, score) => <Coach facts={{subject: 'mix', title: 'Đề tự tạo', score, total: answers.length, wrong: missesOf(answers)}} />}
        />
      </>
    );
  }

  return (
    <>
      <section className="card sheet-form">
        <div className="seg" role="group" aria-label="Học kỳ">
          {([1, 2] as const).map((k) => (
            <button key={k} aria-pressed={semester === k} onClick={() => changeSem(k)}>
              Học kỳ {k === 1 ? 'I' : 'II'}
            </button>
          ))}
        </div>
        {SUBJECTS.map((s) => {
          const all = [...new Set(sheetModules(s, semester).map((m) => m.group))];
          const on = groups.get(s.id)!;
          return (
            <fieldset key={s.id} data-subject={s.id}>
              <legend>
                <span aria-hidden="true">{s.icon}</span> {s.name}
              </legend>
              <label className="sheet-count">
                Số câu
                <select value={count[s.id]} onChange={(e) => setCount({...count, [s.id]: Number(e.target.value)})}>
                  {COUNTS.map((c) => (
                    <option key={c} value={c}>
                      {c || 'Không ra'}
                    </option>
                  ))}
                </select>
              </label>
              {count[s.id] > 0 && (
                <details>
                  <summary>
                    Phần ôn: {on.length ? on.join('; ') : 'chưa chọn'} <span className="link">Đổi</span>
                  </summary>
                  {all.map((g) => (
                    <label key={g} className="sheet-pick">
                      <input type="checkbox" checked={on.includes(g)} onChange={() => toggle(s.id, g)} /> {g}
                    </label>
                  ))}
                </details>
              )}
            </fieldset>
          );
        })}
        <label className="sheet-pick">
          <input type="checkbox" checked={weak} onChange={(e) => setWeak(e.target.checked)} /> Thêm vài câu con hay sai
        </label>
        <label className="sheet-pick">
          <input type="checkbox" checked={keys} onChange={(e) => setKeys(e.target.checked)} /> In kèm trang đáp án cho bố mẹ
        </label>
        <div className="sheet-go">
          <button className="btn btn-primary" disabled={!items.length} onClick={() => window.print()}>
            🖨️ In phiếu
          </button>
          <button className="btn btn-secondary" disabled={!items.length} onClick={() => setPlaying(true)}>
            ▶️ Làm trên máy
          </button>
          <button className="btn btn-plain" onClick={() => setRound(round + 1)}>
            🎲 Đổi câu khác
          </button>
        </div>
        {!items.length && <p className="error">Chưa có câu nào. Bố mẹ chọn ít nhất một môn và một phần ôn.</p>}
      </section>

      {items.length > 0 && (
        <article className="sheet" aria-label="Xem trước phiếu">
          <header>
            <h2>Phiếu bài tập cuối tuần</h2>
            <p>
              Họ và tên: <i className="p-blank long" /> Ngày: <i className="p-blank" />
            </p>
            {tips.length > 0 && (
              <p className="p-tips">
                <b>Mẹo cần nhớ:</b> {tips.map((m) => `${m.title.split(':')[0]}: ${m.rhyme}`).join(' ')}
              </p>
            )}
          </header>
          {SUBJECTS.filter((s) => items.some((i) => i.s === s)).map((s) => (
            <section key={s.id}>
              <h3>{s.name}</h3>
              <ol>
                {items.map((i, k) => i.s === s && <PaperQ key={`${round}-${k}`} q={i.q} n={k + 1} />)}
              </ol>
            </section>
          ))}
          <footer>
            <p>
              Con làm đúng <i className="p-blank" /> / {items.length} câu. Bố mẹ nhận xét: <i className="p-blank long" />
            </p>
          </footer>
          {keys && (
            <section className="p-keys">
              <h3>Đáp án (dành cho bố mẹ)</h3>
              <ol>
                {items.map((i, k) => (
                  <li key={k}>
                    <b>Câu {k + 1}.</b> {paperAnswer(i.q)}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </article>
      )}
    </>
  );
}
