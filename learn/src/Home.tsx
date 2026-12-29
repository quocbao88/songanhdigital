/** Trang chính: nhiệm vụ hôm nay, ba môn theo học kỳ, bài ôn, phần cho phụ huynh. */
import {useEffect, useMemo, useState} from 'react';
import type {User} from './api';
import {rightText} from './engine/Answer';
import {Coach, missesOf} from './engine/Coach';
import {GuideCard, guidesFor} from './engine/GuideView';
import {Quiz, Stars, talk} from './engine/Quiz';
import {canSpeak, hasTrouble, hasVoice, isAndroid, isIOS, onTrouble, onVoices, speak} from './engine/speech';
import type {Module, Question, Subject, SubjectId, Suggest} from './engine/types';
import {fmtDate} from './kid';
import {starsOf, streak, useProgress, type Answer, type Card, type Progress} from './progress';
import {SUBJECTS, subjectById} from './subjects';
import {Exam} from './subjects/en/Exam';
import {Cards, Speaking} from './subjects/en/views';

const SUBJ_KEY = 'learn-subject';
const REVIEW_MAX = 12;

/** Mỗi Unit một màu (chỉ dùng cho giao diện Tiếng Anh): bé nhận ra "mình đang ở đâu" bằng màu và hình, không cần đọc. */
const UNIT_COLORS = ['#2b7fff', '#19a974', '#ff8a1f', '#8a5cf6', '#ee5fa7', '#12a8b8', '#ef5b5b'];
const unitColor = (s: Subject, group: string) => {
  const groups = [...new Set(s.modules.map((m) => m.group))];
  return UNIT_COLORS[Math.max(0, groups.indexOf(group)) % UNIT_COLORS.length];
};
const colorStyle = (c: string) => ({'--u': c}) as React.CSSProperties;

/** Học kỳ II bắt đầu khoảng giữa tháng 1 tới hết tháng 5. */
function defaultSemester(): 1 | 2 {
  const d = new Date();
  const m = d.getMonth() + 1;
  return (m === 1 && d.getDate() >= 15) || (m >= 2 && m <= 5) ? 2 : 1;
}

const vnDay = (sec: number) => new Date((sec + 7 * 3600) * 1000).toISOString().slice(0, 10);
const subjectOfKey = (key: string) => key.split(':')[0] as SubjectId;

function parseCard(c: Card): Question | null {
  try {
    const q = JSON.parse(c.q ?? 'null') as Question | null;
    if (!q || typeof q.ask !== 'string' || !Array.isArray(q.options)) return null;
    return {...q, key: c.key, lang: q.lang ?? subjectById(c.subject).lang};
  } catch {
    return null;
  }
}

type Record_ = (subject: SubjectId, module: string, answers: Answer[], score?: number, total?: number) => void;

/** Lưu kèm tên bài (để báo cáo tuần cho bố mẹ ghi đúng tên bài). */
const titleOf = (subject: SubjectId, module: string) => subjectById(subject).modules.find((m) => m.id === module)?.title.slice(0, 80);

/* ---------- Một bài ---------- */
function ModulePage({s, m, record, onBack}: {s: Subject; m: Module; record: Record_; onBack: () => void}) {
  const [mode, setMode] = useState<'cards' | 'quiz'>(m.words ? 'cards' : 'quiz');
  const View = m.view ? s.views?.[m.view] : undefined;
  return (
    <div className="learn" data-subject={s.id} style={colorStyle(unitColor(s, m.group))}>
      <button className="btn btn-plain back" onClick={onBack}>
        ‹ {s.name}
      </button>
      <h1 className="page-title">
        <span aria-hidden="true">{m.icon}</span> {m.title}
      </h1>
      <p className="muted">{m.group}</p>
      {guidesFor(s.guides, m.group).map((g) => (
        <GuideCard key={g.id} g={g} />
      ))}
      {m.words && m.make && (
        <div className="seg" role="group" aria-label="Chế độ">
          <button aria-pressed={mode === 'cards'} onClick={() => setMode('cards')}>
            Học từ
          </button>
          <button aria-pressed={mode === 'quiz'} onClick={() => setMode('quiz')}>
            Làm bài
          </button>
        </div>
      )}
      {m.speaking ? (
        <Speaking semester={m.semester ?? 1} />
      ) : m.exam ? (
        <Exam semester={m.semester ?? 1} onSaved={(score, total) => record(s.id, m.id, [], score, total)} />
      ) : View ? (
        <View module={m} record={(answers, score, total) => record(s.id, m.id, answers, score, total)} />
      ) : mode === 'cards' && m.words ? (
        <Cards words={m.words} />
      ) : m.make ? (
        <Quiz
          key={m.id}
          subject={s.id}
          lang={s.lang}
          make={m.make}
          onFinish={(answers, score) => record(s.id, m.id, answers, score, answers.length)}
          endExtra={(answers, score) => <Coach facts={{subject: s.id, title: m.title, score, total: answers.length, wrong: missesOf(answers)}} />}
        />
      ) : null}
    </div>
  );
}

/* ---------- Nhiệm vụ hôm nay ---------- */
function suggestFor(s: Subject, best: Map<string, number>, doneToday: Set<string>, semester: 1 | 2): Suggest[] {
  if (s.daily) return s.daily({best: new Map([...best].filter(([k]) => k.startsWith(`${s.id}:`)).map(([k, v]) => [k.slice(s.id.length + 1), v])), doneToday, semester});
  const list = s.modules.filter((m) => (!m.semester || m.semester === semester) && (m.make || m.view) && !m.exam && !m.speaking);
  const fresh = list.find((m) => (best.get(`${s.id}:${m.id}`) ?? 0) < 2 && !doneToday.has(`${s.id}:${m.id}`));
  const m = fresh ?? list.find((x) => doneToday.has(`${s.id}:${x.id}`)) ?? list[0];
  return m ? [{module: m, why: fresh ? 'Bài con chưa được 2 sao' : 'Ôn lại cho nhớ'}] : [];
}

function Mission({p, semester, best, doneToday, onReview, onOpen}: {p: Progress; semester: 1 | 2; best: Map<string, number>; doneToday: Set<string>; onReview: () => void; onOpen: (s: Subject, m: Module) => void}) {
  const n = streak(p.days, p.today);
  const reviewedToday = doneToday.has('review');
  const due = p.due.filter((c) => parseCard(c)).length;
  const tasks = SUBJECTS.flatMap((s) => suggestFor(s, best, doneToday, semester).map((x) => ({s, ...x})));
  const total = tasks.length + (due || reviewedToday ? 1 : 0);
  const done = tasks.filter((t) => doneToday.has(`${t.s.id}:${t.module.id}`)).length + (reviewedToday && !due ? 1 : 0);
  return (
    <section className="card mission">
      <div className="mission-head">
        <h2>Nhiệm vụ hôm nay</h2>
        <span className="muted">
          {done}/{total} {n > 0 && <span className="streak">🔥 {n} ngày liên tiếp</span>}
        </span>
      </div>
      <ul className="tasks">
        {(due > 0 || reviewedToday) && (
          <li>
            <button className={`task${!due ? ' done' : ''}`} onClick={onReview} disabled={!due}>
              <span className="check" aria-hidden="true">
                {!due ? '✅' : '🔁'}
              </span>
              <span className="grow">
                <strong>Ôn bài cũ</strong>
                <span className="muted">{due ? `${Math.min(due, REVIEW_MAX)} câu đến hạn ôn` : 'Xong phần ôn hôm nay'}</span>
              </span>
            </button>
          </li>
        )}
        {tasks.map((t) => {
          const ok = doneToday.has(`${t.s.id}:${t.module.id}`);
          return (
            <li key={`${t.s.id}:${t.module.id}`}>
              <button className={`task${ok ? ' done' : ''}`} onClick={() => onOpen(t.s, t.module)}>
                <span className="check" aria-hidden="true">
                  {ok ? '✅' : t.module.icon}
                </span>
                <span className="grow">
                  <strong>
                    {t.s.name} · {t.module.title}
                  </strong>
                  <span className="muted">{t.why}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Phụ huynh ---------- */
function Parents({p}: {p: Progress}) {
  const weak = p.weak.map((c) => ({c, q: parseCard(c)})).filter((x) => x.q);
  const cards = p.boxes.reduce((s, b) => s + b.n, 0);
  const learned = p.boxes.filter((b) => b.box >= 4).reduce((s, b) => s + b.n, 0);
  return (
    <details className="card parents">
      <summary>Dành cho bố mẹ: con hay nhầm gì?</summary>
      <p className="muted">
        Con đã gặp {cards} câu, nhớ chắc {learned} câu (đúng nhiều lần cách nhau nhiều ngày). Câu sai sẽ tự quay lại trong phần Ôn bài cũ.
      </p>
      {weak.length === 0 ? (
        <p className="muted">Chưa có câu nào con hay sai.</p>
      ) : (
        <ul className="list">
          {weak.map(({c, q}) => (
            <li key={c.key}>
              <span className="list-main static">
                <strong>
                  {subjectById(c.subject).icon} {q!.ask}
                </strong>
                <span className="muted">
                  Đáp án: {rightText(q!)} · sai {c.wrong}/{c.seen} lần
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

/* ---------- Trang chính ---------- */
/** user null: học không đăng nhập, tiến độ nằm trên máy. */
export function Home({user}: {user: User | null}) {
  const P = useProgress(user?.id ?? null);
  const [subj, setSubjState] = useState<SubjectId>(() => {
    const v = localStorage.getItem(SUBJ_KEY);
    return v === 'en' || v === 'vi' || v === 'math' ? v : 'vi';
  });
  const [sem, setSem] = useState<1 | 2>(defaultSemester);
  const [open, setOpen] = useState<{s: Subject; m: Module} | 'review' | 'guide' | null>(null);
  const [, setVoices] = useState(0);
  useEffect(() => onVoices(() => setVoices((n) => n + 1)), []);
  useEffect(() => onTrouble(() => setVoices((n) => n + 1)), []);

  const setSubj = (s: SubjectId) => {
    setSubjState(s);
    localStorage.setItem(SUBJ_KEY, s);
  };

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

  const go = (s: Subject, m: Module) => {
    setOpen({s, m});
    window.scrollTo(0, 0);
  };

  if (open === 'review' && P.data) {
    const qs = P.data.due
      .map(parseCard)
      .filter((q): q is Question => !!q)
      .slice(0, REVIEW_MAX);
    return (
      <div className="learn">
        <button className="btn btn-plain back" onClick={() => setOpen(null)}>
          ‹ Trang chính
        </button>
        <h1 className="page-title">🔁 Ôn bài cũ</h1>
        <p className="muted">Những câu đến hạn ôn: câu con từng sai, và câu đúng đã lâu chưa gặp.</p>
        <Quiz
          subject="en"
          lang="vi"
          make={() => qs}
          subjectOf={(q) => subjectOfKey(q.key ?? 'en:')}
          onFinish={(answers) => P.record('en', 'review', answers, undefined, undefined, 'Ôn bài cũ')}
          endExtra={(answers, score) => <Coach facts={{subject: 'mix', title: 'Ôn bài cũ', score, total: answers.length, wrong: missesOf(answers)}} />}
        />
      </div>
    );
  }

  if (open === 'guide') {
    const gs = subjectById(subj);
    return (
      <div className="learn">
        <button className="btn btn-plain back" onClick={() => setOpen(null)}>
          ‹ Quay lại
        </button>
        <h1 className="page-title">
          <span aria-hidden="true">📘</span> Cẩm nang bố mẹ · {gs.name}
        </h1>
        <p className="muted">Cách giảng từng chủ đề cho con dễ hiểu, mẹo nhớ, mẹo tính nhẩm, lỗi con hay nhầm và trò chơi học ở nhà.</p>
        {guidesFor(gs.guides).map((g, i) => (
          <GuideCard key={g.id} g={g} open={i === 0} />
        ))}
      </div>
    );
  }
  if (open && open !== 'review') return <ModulePage s={open.s} m={open.m} record={(sub, mod, a, sc, t) => P.record(sub, mod, a, sc, t, titleOf(sub, mod))} onBack={() => setOpen(null)} />;

  const s = subjectById(subj);
  const mods = s.modules.filter((m) => !m.semester || m.semester === sem);
  const groups = [...new Map(mods.map((m) => [m.group, mods.filter((x) => x.group === m.group)])).entries()];
  const recent = (P.data?.results ?? []).slice(0, 12);
  const kidEn = s.id === 'en';
  const enStars = [...best].filter(([k]) => k.startsWith('en:')).reduce((n, [, v]) => n + v, 0);

  const soundCheck = canSpeak() ? (
    <div className="sound-check">
      <button type="button" className="btn btn-secondary small" onClick={() => (s.lang === 'vi' ? talk('Xin chào con! Con có nghe rõ không?', 'vi') : speak('Hello! Can you hear me?'))}>
        🔊 Thử loa
      </button>
      <span className="muted small-text">
        {s.lang === 'vi' && !hasVoice('vi')
          ? 'Máy này chưa có giọng đọc tiếng Việt nên máy đọc bằng giọng khác. Bố mẹ cài thêm tiếng Việt trong phần Ngôn ngữ / Giọng nói của máy.'
          : hasTrouble() && isAndroid()
            ? 'Máy chưa phát được tiếng đọc. Bố mẹ tăng âm lượng Nội dung đa phương tiện, rồi vào Cài đặt → Hệ thống → Ngôn ngữ → Chuyển văn bản thành giọng nói, chọn Dịch vụ giọng nói của Google (cài hoặc cập nhật nếu chưa có) và tải giọng tiếng Anh, tiếng Việt.'
            : isIOS()
              ? 'Không nghe thấy? Tắt chế độ Im lặng của iPhone/iPad rồi tăng âm lượng.'
              : isAndroid()
                ? 'Không nghe thấy? Tăng âm lượng Nội dung đa phương tiện của điện thoại (không phải âm chuông).'
                : 'Không nghe thấy? Kiểm tra âm lượng và loa của máy.'}
      </span>
    </div>
  ) : (
    <p className="error">Trình duyệt này không đọc to được. Hãy dùng Chrome, Edge hoặc Safari.</p>
  );

  return (
    <div className="learn" data-subject={s.id}>
      {P.error && (
        <div className="card">
          <p className="error">{P.error}</p>
          <button className="btn btn-secondary small" onClick={() => void P.reload()}>
            Thử lại
          </button>
        </div>
      )}
      {P.data ? (
        <Mission p={P.data} semester={sem} best={best} doneToday={doneToday} onReview={() => setOpen('review')} onOpen={go} />
      ) : (
        !P.error && <p className="muted">Đang tải tiến độ…</p>
      )}

      <div className="seg subjects" role="tablist" aria-label="Môn học">
        {SUBJECTS.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === subj} aria-pressed={x.id === subj} onClick={() => setSubj(x.id)}>
            <span aria-hidden="true">{x.icon}</span> {x.name}
          </button>
        ))}
      </div>
      <div className="seg sem" role="group" aria-label="Học kỳ">
        {([1, 2] as const).map((k) => (
          <button key={k} aria-pressed={sem === k} onClick={() => setSem(k)}>
            Học kỳ {k === 1 ? 'I' : 'II'}
          </button>
        ))}
      </div>
      {kidEn ? (
        <>
          <section className="en-hero">
            <span className="en-mia" aria-hidden="true">
              👩‍🏫
            </span>
            <div className="en-hero-text">
              <p className="en-hello">Hello!</p>
              <p>Cùng học tiếng Anh nào</p>
            </div>
            <button type="button" className="en-say" aria-label="Nghe cô Mia chào" onClick={() => speak('Hello! Let’s learn English!')}>
              🔊
            </button>
            <span className="en-total" aria-label={`${enStars} sao`}>
              ⭐ {enStars}
            </span>
          </section>
          <details className="parent-note" open={hasTrouble()}>
            <summary>Dành cho bố mẹ: giới thiệu, cẩm nang, thử loa</summary>
            <p className="muted subject-intro">{s.intro}</p>
            {s.guides?.length ? (
              <button className="btn btn-secondary small guide-open" onClick={() => setOpen('guide')}>
                📘 Cẩm nang bố mẹ dạy {s.name}
              </button>
            ) : null}
            {soundCheck}
          </details>
        </>
      ) : (
        <>
          <p className="muted subject-intro">{s.intro}</p>
          {s.guides?.length ? (
            <button className="btn btn-secondary small guide-open" onClick={() => setOpen('guide')}>
              📘 Cẩm nang bố mẹ dạy {s.name}
            </button>
          ) : null}
          {soundCheck}
        </>
      )}

      {groups.length === 0 && <p className="card muted">Phần này đang được soạn.</p>}
      {groups.map(([g, ms]) => (
        <section key={g} className="unit" style={kidEn ? colorStyle(unitColor(s, g)) : undefined}>
          <h2 className="group-title">{g}</h2>
          <ul className="mods">
            {ms.map((m) => {
              const locked = !!m.needs && (best.get(`${s.id}:${m.needs}`) ?? 0) < 2;
              return (
                <li key={m.id}>
                  <button className={`mod${locked ? ' locked' : ''}`} onClick={() => go(s, m)} disabled={locked}>
                    <span className="icon" aria-hidden="true">
                      {locked ? '🔒' : m.icon}
                    </span>
                    <span className="name">{m.title}</span>
                    {locked ? <span className="muted small-text">Đạt 2 sao cấp trước để mở</span> : !m.speaking && <Stars n={best.get(`${s.id}:${m.id}`) ?? 0} />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {P.data && <Parents p={P.data} />}

      {recent.length > 0 && (
        <section className="card">
          <h2>Lần làm bài gần đây</h2>
          <ul className="list">
            {recent.map((r, k) => {
              const sub = subjectById(r.subject);
              const title = r.module === 'review' ? 'Ôn bài cũ' : (sub.modules.find((m) => m.id === r.module)?.title ?? r.module);
              return (
                <li key={k}>
                  <span className="list-main static">
                    <strong>
                      {sub.icon} {title} · {r.score}/{r.total}
                    </strong>
                    <span className="muted">{fmtDate(r.created_at)}</span>
                  </span>
                  <Stars n={starsOf(r.score, r.total)} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
