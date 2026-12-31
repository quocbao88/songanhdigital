/** Trang chính và điều hướng. Địa chỉ nằm sau dấu #: (trống) trang chính, #math, #math/b10, #review, #sheet, #parents. */
import {useEffect, useMemo, useState} from 'react';
import type {User} from './api';
import {parseCard} from './cards';
import {Coach, missesOf} from './engine/Coach';
import {Quiz} from './engine/Quiz';
import type {Question, Subject, SubjectId, Suggest} from './engine/types';
import {Lesson} from './Lesson';
import {Parents} from './Parents';
import {starsOf, streak, useProgress} from './progress';
import {SheetPage} from './SheetPage';
import {SubjectPage} from './SubjectPage';
import {SUBJECTS} from './subjects';

const REVIEW_MAX = 12;

/** Học kỳ II bắt đầu khoảng giữa tháng 1 tới hết tháng 5. */
function defaultSemester(): 1 | 2 {
  const d = new Date();
  const m = d.getMonth() + 1;
  return (m === 1 && d.getDate() >= 15) || (m >= 2 && m <= 5) ? 2 : 1;
}

const vnDay = (sec: number) => new Date((sec + 7 * 3600) * 1000).toISOString().slice(0, 10);

/** Nút Quay lại của máy tính bảng cũng đi đúng từng trang vì mỗi trang có địa chỉ riêng. */
function useHash() {
  const [hash, setHash] = useState(() => location.hash.slice(1));
  useEffect(() => {
    const on = () => {
      window.scrollTo(0, 0);
      setHash(location.hash.slice(1));
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

/* ---------- Nhiệm vụ hôm nay ---------- */
function suggestFor(s: Subject, best: Map<string, number>, doneToday: Set<string>, semester: 1 | 2): Suggest[] {
  if (s.daily) return s.daily({best: new Map([...best].filter(([k]) => k.startsWith(`${s.id}:`)).map(([k, v]) => [k.slice(s.id.length + 1), v])), doneToday, semester});
  const list = s.modules.filter((m) => (!m.semester || m.semester === semester) && (m.make || m.view) && !m.exam && !m.speaking);
  const fresh = list.find((m) => (best.get(`${s.id}:${m.id}`) ?? 0) < 2 && !doneToday.has(`${s.id}:${m.id}`));
  const m = fresh ?? list.find((x) => doneToday.has(`${s.id}:${x.id}`)) ?? list[0];
  return m ? [{module: m, why: fresh ? 'Bài con chưa được 2 sao' : 'Ôn lại cho nhớ'}] : [];
}

type Task = {id: string; icon: string; name: string; title: string; subject?: SubjectId; done: boolean};

function Today({tasks, days}: {tasks: Task[]; days: number}) {
  const next = tasks.find((t) => !t.done);
  const done = tasks.filter((t) => t.done).length;
  return (
    <section className="today">
      <div className="today-main" data-subject={next?.subject}>
        <p className="today-count">
          Hôm nay: {done}/{tasks.length} việc{days > 0 && ` · 🔥 học ${days} ngày liền`}
        </p>
        {next ? (
          <>
            <h1>
              <span aria-hidden="true">{next.icon}</span> {next.name}
            </h1>
            <p className="today-title">{next.title}</p>
            <a className="btn btn-primary go" href={`#${next.id}`}>
              {done ? 'Học tiếp' : 'Bắt đầu học'}
            </a>
          </>
        ) : (
          <>
            <h1>Con học xong hôm nay rồi! 🎉</h1>
            <p className="today-title">Con chọn trò chơi ở một môn bên dưới, hoặc nghỉ thôi.</p>
          </>
        )}
      </div>
      <ol className="today-list" aria-label="Việc hôm nay">
        {tasks.map((t) => (
          <li key={t.id}>
            <a href={t.done && t.id === 'review' ? undefined : `#${t.id}`} data-subject={t.subject} className={t.done ? 'done' : t === next ? 'here' : ''}>
              <span className="check" aria-hidden="true">
                {t.done ? '✓' : t.icon}
              </span>
              <span>
                <strong>{t.name}</strong>
                <small>
                  {t.done && <span className="sr-only">Đã xong: </span>}
                  {t.title}
                </small>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** user null: học không đăng nhập, tiến độ nằm trên máy. */
export function Home({user}: {user: User | null}) {
  const P = useProgress(user?.id ?? null);
  const hash = useHash();
  const [sem, setSem] = useState<1 | 2>(defaultSemester);

  const best = useMemo(() => {
    const m = new Map<string, number>();
    // best: toàn bộ lịch sử từ máy chủ; results: thêm bài vừa làm.
    for (const r of [...(P.data?.best ?? []), ...(P.data?.results ?? [])]) m.set(`${r.subject}:${r.module}`, Math.max(m.get(`${r.subject}:${r.module}`) ?? 0, starsOf(r.score, r.total)));
    return m;
  }, [P.data?.best, P.data?.results]);

  const doneToday = useMemo(() => {
    const set = new Set<string>();
    for (const r of P.data?.results ?? []) {
      if (vnDay(r.created_at) !== P.data!.today) continue;
      set.add(r.module === 'review' ? 'review' : `${r.subject}:${r.module}`);
    }
    return set;
  }, [P.data]);

  const [page, moduleId] = hash.split('/');
  const s = SUBJECTS.find((x) => x.id === page);
  const m = s?.modules.find((x) => x.id === moduleId);
  const suggest = SUBJECTS.map((x) => ({s: x, list: suggestFor(x, best, doneToday, sem)}));

  if (s && m)
    return <Lesson key={hash} s={s} m={m} stars={best.get(`${s.id}:${m.id}`) ?? 0} record={(answers, score, total) => P.record(s.id, m.id, answers, score, total, m.title.slice(0, 80))} />;
  if (s) return <SubjectPage key={s.id} s={s} sem={sem} setSem={setSem} best={best} next={suggest.find((x) => x.s === s)!.list[0]?.module.id} />;

  const sub = (title: string, note: string, body: React.ReactNode) => (
    <div className="learn" data-kid="">
      <header className="lesson-head">
        <a className="btn back" href="#">
          ‹ Trang chính
        </a>
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="muted">{note}</p>
        </div>
      </header>
      {body}
    </div>
  );
  if (page === 'parents') return sub('Góc bố mẹ', 'Con hay nhầm gì, bài làm gần đây, cách dạy từng chủ đề.', <Parents p={P.data} />);
  if (page === 'review' && P.data) {
    const qs = P.data.due
      .map(parseCard)
      .filter((q): q is Question => !!q)
      .slice(0, REVIEW_MAX);
    return sub(
      'Ôn bài cũ',
      'Câu con từng sai, và câu đúng đã lâu chưa gặp.',
      <Quiz
        subject="en"
        lang="vi"
        make={() => qs}
        subjectOf={(q) => (q.key ?? 'en:').split(':')[0] as SubjectId}
        onFinish={(answers) => P.record('en', 'review', answers, undefined, undefined, 'Ôn bài cũ')}
        endExtra={(answers, score) => <Coach facts={{subject: 'mix', title: 'Ôn bài cũ', score, total: answers.length, wrong: missesOf(answers)}} />}
      />,
    );
  }
  if (page === 'sheet' && P.data)
    return sub(
      'Phiếu cuối tuần và tạo đề',
      'Máy chọn sẵn phần con học trong tuần. Bố mẹ sửa nếu muốn, rồi in hoặc cho con làm trên máy.',
      <SheetPage p={P.data} sem={sem} next={new Map(suggest.flatMap((x) => (x.list[0] ? [[x.s.id, x.list[0].module.id]] : [])))} record={(answers) => P.record('math', 'de', answers, undefined, undefined, 'Đề tự tạo')} />,
    );

  const due = (P.data?.due ?? []).filter((c) => parseCard(c)).length;
  const tasks: Task[] = [
    ...(due || doneToday.has('review') ? [{id: 'review', icon: '🔁', name: 'Ôn bài cũ', title: due ? `${Math.min(due, REVIEW_MAX)} câu đến hạn` : 'Xong phần ôn', done: !due}] : []),
    ...suggest.flatMap(({s: x, list}) => list.map((t) => ({id: `${x.id}/${t.module.id}`, icon: t.module.icon, name: x.name, title: t.module.title, subject: x.id, done: doneToday.has(`${x.id}:${t.module.id}`)}))),
  ];
  return (
    <div className="learn" data-kid="">
      {P.error && (
        <div className="card">
          <p className="error">{P.error}</p>
          <button className="btn btn-secondary small" onClick={() => void P.reload()}>
            Thử lại
          </button>
        </div>
      )}
      {P.data ? <Today tasks={tasks} days={streak(P.data.days, P.data.today)} /> : !P.error && <p className="muted">Đang tải tiến độ…</p>}
      <nav className="subjects" aria-label="Môn học">
        {SUBJECTS.map((x) => (
          <a key={x.id} href={`#${x.id}`} data-subject={x.id}>
            <span className="icon" aria-hidden="true">
              {x.icon}
            </span>
            <strong>{x.name}</strong>
            <span>⭐ {[...best].reduce((n, [k, v]) => n + (k.startsWith(`${x.id}:`) ? v : 0), 0)}</span>
          </a>
        ))}
      </nav>
      <nav className="tools" aria-label="Dành cho bố mẹ">
        <a href="#sheet">
          <span aria-hidden="true">🖨️</span>
          <span>
            <strong>Phiếu cuối tuần, tạo đề</strong>
            <small>In ra giấy hoặc làm trên máy</small>
          </span>
        </a>
        <a href="#parents">
          <span aria-hidden="true">🧑‍🏫</span>
          <span>
            <strong>Góc bố mẹ</strong>
            <small>Con hay nhầm gì, cách dạy từng bài</small>
          </span>
        </a>
      </nav>
    </div>
  );
}
