/**
 * Phòng thi luyện vòng thi Hương, bố cục giống phòng thi thật để bé quen tay (khung câu hỏi trắng, cột đồng hồ và số câu bên phải, khay
 * xếp thứ tự), không dùng logo hay hình trang trí của Ban Tổ chức. 30 câu chia 6 trang, bấm giờ, làm câu nào trước cũng được, nộp bài mới chấm (hết giờ tự nộp).
 * Bài đang làm được giữ trong tab: lỡ tải lại hay bấm quay lại thì vào làm tiếp.
 */
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Art} from '../../engine/Art';
import {AnswerBox, complete, emptyVal, isRight, rightText, type Val} from '../../engine/Answer';
import {Coach, missesOf} from '../../engine/Coach';
import {Stars} from '../../engine/Quiz';
import type {Question, ViewProps} from '../../engine/types';
import {Visual} from '../../engine/Visual';
import {starsOf} from '../../progress';

const PER_PAGE = 5;
const POINTS = 10;
type Run = {qs: Question[]; vals: Val[]; t0: number};

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const clock = (s: number) => [s / 3600, (s / 60) % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(' : ');

function loadRun(key: string, limit: number): Run | null {
  try {
    const r = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Run | null;
    return r && Date.now() - r.t0 < limit * 1000 ? r : null;
  } catch {
    return null;
  }
}
function saveRun(key: string, r: Run | null) {
  try {
    if (r) sessionStorage.setItem(key, JSON.stringify(r));
    else sessionStorage.removeItem(key);
  } catch {
    /* máy không cho lưu: vẫn làm bài bình thường */
  }
}

function Choice({q, v, set, done}: {q: Question; v: Val; set: (v: Val) => void; done: boolean}) {
  return (
    <div className={`opts${q.options[0].art ? ' arts' : ''}`}>
      {q.options.map((o, k) => {
        const on = v[0] === k;
        return (
          <button key={k} className={`opt abc${on ? ' on' : ''}${done ? (k === q.answer ? ' right' : on ? ' wrong' : ' off') : ''}`} aria-pressed={on} disabled={done} onClick={() => set([k])}>
            <span className="radio" aria-hidden="true" />
            <span className="abc-l">{'ABCD'[k]}.</span>
            {o.art ? <Art a={o.art} /> : <span>{o.text}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function HuongExam({module, record, onFull}: ViewProps) {
  const limit = (module.minutes ?? 30) * 60;
  const key = `huong:${module.id}`;
  const [draft, setDraft] = useState(() => loadRun(key, limit));
  const [run, setRun] = useState<Run | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const [page, setPage] = useState(0);
  const [asking, setAsking] = useState(false);
  // Câu cần cuộn tới sau khi lật trang.
  const target = useRef<number | null>(null);

  const left = run ? Math.max(0, limit - Math.round(((end ?? now) - run.t0) / 1000)) : limit;
  const oks = run ? run.qs.map((q, i) => isRight(q, run.vals[i])) : [];
  const score = oks.filter(Boolean).length;

  const start = (r: Run) => {
    saveRun(key, r);
    setRun(r);
    setEnd(null);
    setNow(Date.now());
    setPage(0);
    setAsking(false);
    window.scrollTo(0, 0);
  };
  const submit = () => {
    if (!run || end !== null) return;
    saveRun(key, null);
    setDraft(null);
    setAsking(false);
    setEnd(Date.now());
    // Chỉ câu sai vào thẻ ôn tập: mỗi đề 30 câu, đưa cả câu đúng vào thì phần Ôn bài cũ dồn quá nhiều.
    record(
      run.qs.map((q, i) => ({q, ok: oks[i]})).filter((a) => !a.ok),
      score,
      run.qs.length,
    );
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    if (target.current !== null) document.getElementById(`cau-${target.current + 1}`)?.scrollIntoView();
    target.current = null;
  });

  const full = !!run;
  useLayoutEffect(() => {
    onFull?.(full);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);

  const running = !!run && end === null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => {
    if (running && left === 0) submit();
    // submit đọc bài làm của lần vẽ hiện tại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, left]);

  if (!run)
    return (
      <div className="card exam-intro">
        <div className="teacher-face" aria-hidden="true">
          🏮
        </div>
        <h2>{module.title}</h2>
        <p className="muted">
          30 câu, mỗi câu 10 điểm, cao nhất 300 điểm, làm trong {module.minutes} phút. Con làm câu nào trước cũng được và sửa được tới khi nộp bài. Hết giờ máy tự nộp. Giống thi thật, đề
          không đọc thành tiếng: con tự đọc câu hỏi nhé.
        </p>
        <button className="btn btn-primary big-btn" onClick={() => start(draft ?? fresh(module.make!()))}>
          {draft ? 'Làm tiếp bài đang dở' : 'Bắt đầu làm bài'}
        </button>
        <p className="muted small-text">Đề do trang tự soạn theo cấu trúc vòng thi Hương lớp 1, không phải đề của Ban Tổ chức.</p>
      </div>
    );

  const done = end !== null;
  const pages = Math.ceil(run.qs.length / PER_PAGE);
  const missing = run.qs.filter((q, i) => !complete(q, run.vals[i])).length;
  const go = (i: number) => {
    target.current = i;
    setPage(Math.floor(i / PER_PAGE));
    setNow(Date.now());
  };
  const set = (i: number, v: Val) => {
    const next = {...run, vals: run.vals.map((x, k) => (k === i ? v : x))};
    setRun(next);
    saveRun(key, next);
  };

  // Bài đang làm đã lưu sẵn: thoát ra rồi vào lại thì làm tiếp, đồng hồ vẫn chạy.
  const leave = () => {
    if (!done) setDraft(run);
    setRun(null);
  };

  return (
    <div className="huong">
      <header className="huong-head">
        <button className="huong-leave" onClick={leave}>
          ‹ Thoát
        </button>
        <p>Luyện thi Hương · Tiếng Việt lớp 1</p>
        <h1>{module.title}</h1>
      </header>

      <aside className="huong-side">
        <div className="huong-time">
          <span aria-hidden="true">⏰</span>
          <div>
            <small>{done ? 'Đã làm trong' : 'Còn lại'}</small>
            <strong className={!done && left < 300 ? 'low' : ''}>{clock(done ? limit - left : left)}</strong>
          </div>
        </div>
        <div className="huong-nums" role="group" aria-label="Số câu">
          {run.qs.map((q, i) => (
            <button
              key={i}
              className={`${done ? (oks[i] ? 'right' : 'wrong') : complete(q, run.vals[i]) ? 'filled' : ''}${Math.floor(i / PER_PAGE) === page ? ' here' : ''}`}
              aria-label={`Câu ${i + 1}${done ? (oks[i] ? ', đúng' : ', sai') : complete(q, run.vals[i]) ? ', đã làm' : ''}`}
              onClick={() => go(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        {!done && !asking && (
          <button className="btn btn-primary" onClick={() => setAsking(true)}>
            🎓 Nộp bài
          </button>
        )}
        {asking && (
          <div className="huong-ask" role="alertdialog" aria-label="Nộp bài">
            <span>{missing ? `Còn ${missing} câu chưa làm xong. Con nộp luôn không?` : 'Con đã làm hết. Nộp bài nhé?'}</span>
            <button className="btn btn-primary" onClick={submit}>
              Nộp luôn
            </button>
            <button className="btn btn-plain" onClick={() => setAsking(false)}>
              Làm tiếp
            </button>
          </div>
        )}
      </aside>

      <div className="huong-main">
        {done && (
          <div className="quiz-end">
            <Stars n={starsOf(score, run.qs.length)} />
            <h2>
              {score * POINTS}/{run.qs.length * POINTS} điểm
            </h2>
            <p className="muted">
              Con đúng {score}/{run.qs.length} câu, làm trong {mmss(limit - left)}. Chạm vào số câu màu đỏ để xem lại.
            </p>
            <Coach key={end} facts={{subject: 'vi', title: module.title, score, total: run.qs.length, wrong: missesOf(run.qs.map((q, i) => ({q, ok: oks[i]})))}} />
            <button className="btn btn-primary" onClick={() => start(fresh(module.make!()))}>
              Làm lại đề này
            </button>
          </div>
        )}
        {run.qs.map((q, i) => {
          // Mọi câu được giữ sẵn, chỉ ẩn trang khác: thứ tự ô chữ không đổi khi lật trang.
          const v = run.vals[i];
          const p = {v, set: (x: Val) => set(i, x), done};
          return (
            <section key={`${run.t0}-${i}`} id={`cau-${i + 1}`} className="huong-q" hidden={Math.floor(i / PER_PAGE) !== page}>
              <h2>
                Câu hỏi {i + 1} {done && <span className={oks[i] ? 'ok' : 'error'}>{oks[i] ? '✔ Đúng' : '✘ Chưa đúng'}</span>}
              </h2>
              <p>{q.ask}</p>
              {q.input && <p className="huong-note">({q.input.kind === 'order' && !q.input.pics ? 'Kéo các ô tới chỗ đúng, hoặc chạm hai ô để đổi chỗ' : q.hint}.)</p>}
              {q.visual.kind !== 'none' && <Visual v={q.visual} />}
              {q.input ? <AnswerBox inp={q.input} tray {...p} /> : <Choice q={q} {...p} />}
              {done && !oks[i] && <p className="right-answer">Đáp án: {rightText(q)}</p>}
              {done && q.reply && <p className="muted">{q.reply}</p>}
            </section>
          );
        })}
        <div className="huong-pager">
          <button disabled={page === 0} onClick={() => go((page - 1) * PER_PAGE)}>
            ← Trang trước
          </button>
          <span aria-label={`Trang ${page + 1} trên ${pages}`}>{page + 1}</span>
          <button disabled={page === pages - 1} onClick={() => go((page + 1) * PER_PAGE)}>
            Trang sau →
          </button>
        </div>
      </div>
    </div>
  );
}

const fresh = (qs: Question[]): Run => ({qs, vals: qs.map(emptyVal), t0: Date.now()});
