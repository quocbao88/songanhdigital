/**
 * Luyện đọc to: bé đọc, Whisper (Workers AI) nghe, máy tô xanh tiếng khớp, cam tiếng nghi sai.
 * Máy chỉ gợi ý: bố mẹ bấm xác nhận đúng/chưa đúng. Hết hạn mức AI, mất mạng hay không có micro thì bố mẹ tự nghe và chấm.
 */
import {useEffect, useMemo, useRef, useState, type ComponentType} from 'react';
import type {Answer} from '../progress';
import {compare, type Mark} from './compare';
import {canRecord, record as startRecording, transcribe, type Recording} from './recorder';
import {hasVoice, hush, onVoices, speak, type Lang} from './speech';
import {Stars} from './Quiz';
import {Coach} from './Coach';
import type {ReadItem, ViewProps} from './types';

const SECS: Record<ReadItem['kind'], number> = {word: 5, sentence: 12, para: 30};
const RATE: Record<Lang, number> = {vi: 0.8, en: 0.75};
/** Tiếng Việt: bé đọc chữ. Tiếng Anh: bé nghe cô rồi nói theo. */
const L = {
  vi: {listen: '🔊 Nghe cô đọc', go: '🎤 Con đọc', stop: '⏹ Đọc xong', ok: '✅ Đọc đúng', again: '🔁 Cần đọc lại', score: 'Con đọc đúng'},
  en: {listen: '🔊 Nghe cô nói', go: '🎤 Con nói theo', stop: '⏹ Nói xong', ok: '✅ Nói đúng', again: '🔁 Cần nói lại', score: 'Con nói đúng'},
};

type Phase = 'idle' | 'rec' | 'wait' | 'done';
type Heard = {marks: Mark[] | null; text: string | null; secs: number};

export function readAloud(lang: Lang): ComponentType<ViewProps> {
  return function ReadAloud({module, record}: ViewProps) {
    const items = useMemo(() => module.read?.() ?? [], [module]);
    const [i, setI] = useState(0);
    const [phase, setPhase] = useState<Phase>('idle');
    const [heard, setHeard] = useState<Heard | null>(null);
    const [results, setResults] = useState<{ok: boolean; heard?: string; wpm?: number}[]>([]);
    const [level, setLevel] = useState(0);
    const [left, setLeft] = useState(0);
    const [micError, setMicError] = useState('');
    const [voice, setVoice] = useState(() => hasVoice(lang));
    const rec = useRef<Recording | null>(null);
    useEffect(() => onVoices(() => setVoice(hasVoice(lang))), []);
    useEffect(() => () => (rec.current?.cancel(), hush()), []);

    const item = items[i];
    const t = L[lang];
    const finished = i >= items.length;
    const canMic = canRecord() && !micError;

    // Đồng hồ đếm ngược và vạch âm lượng khi đang ghi
    useEffect(() => {
      if (phase !== 'rec') return;
      const t0 = Date.now();
      const max = SECS[item.kind];
      const id = setInterval(() => {
        const s = (Date.now() - t0) / 1000;
        setLevel(rec.current?.level() ?? 0);
        setLeft(Math.max(0, Math.ceil(max - s)));
        if (s >= max) void stop();
      }, 120);
      return () => clearInterval(id);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase]);

    async function start() {
      hush();
      setHeard(null);
      try {
        rec.current = await startRecording(SECS[item.kind]);
        setPhase('rec');
      } catch {
        setMicError('Không mở được micro. Bố mẹ cho phép dùng micro trong trình duyệt, hoặc nghe con đọc rồi chấm giúp con.');
        setPhase('done');
        setHeard({marks: null, text: null, secs: 0});
      }
    }

    async function stop() {
      const r = rec.current;
      if (!r) return;
      rec.current = null;
      setPhase('wait');
      const {wav, secs} = await r.stop();
      const text = secs >= 0.4 ? await transcribe(wav, lang, item.text) : null;
      setHeard({marks: text === null ? null : compare(item.text, text, lang).marks, text, secs});
      setPhase('done');
    }

    function judge(ok: boolean) {
      const words = item.text.split(/\s+/).length;
      const wpm = item.kind === 'para' && heard?.secs ? Math.round((words / heard.secs) * 60) : undefined;
      const next = [...results, {ok, heard: heard?.text ?? undefined, wpm}];
      setResults(next);
      setHeard(null);
      setPhase('idle');
      setI(i + 1);
      if (next.length === items.length) {
        const answers: Answer[] = items.flatMap((it, k) => (it.review ? [{q: it.review, ok: next[k].ok, heard: next[k].heard}] : []));
        record(answers, next.filter((x) => x.ok).length, items.length);
      }
    }

    if (!items.length) return <p className="muted">Bài này chưa có nội dung đọc.</p>;

    if (finished) {
      const score = results.filter((r) => r.ok).length;
      const wpm = results.map((r) => r.wpm).filter((x): x is number => !!x);
      return (
        <div className="card read-end">
          <Stars n={score >= items.length * 0.9 ? 3 : score >= items.length * 0.6 ? 2 : score ? 1 : 0} />
          <p className="big">
            {L[lang].score} {score}/{items.length}
          </p>
          <Coach
            facts={{
              subject: lang,
              title: module.title,
              score,
              total: items.length,
              wrong: items.flatMap((it, k) => (results[k]?.ok ? [] : [{ask: `Đọc to: ${it.text.slice(0, 100)}`, right: it.text.slice(0, 60), ...(results[k]?.heard ? {heard: results[k].heard!.slice(0, 60)} : {})}])).slice(0, 5),
            }}
          />
          {wpm.length > 0 && <p className="muted">Tốc độ đọc đoạn văn: khoảng {Math.round(wpm.reduce((a, b) => a + b, 0) / wpm.length)} tiếng mỗi phút (chỉ để bố mẹ theo dõi).</p>}
          <button
            className="btn btn-primary"
            onClick={() => {
              setI(0);
              setResults([]);
            }}
          >
            Đọc lại từ đầu
          </button>
        </div>
      );
    }

    return (
      <div className="card quiz read">
        <div className="quiz-top">
          <progress value={i} max={items.length} aria-label="Tiến độ" />
          <span className="muted">
            {i + 1}/{items.length}
          </span>
        </div>
        {item.title && <h3 className="read-title">{item.title}</h3>}
        <div className={`read-text ${item.kind}`} lang={lang === 'vi' ? 'vi' : 'en'}>
          {item.pic && (
            <span className="pic" aria-hidden="true">
              {item.pic}
            </span>
          )}
          {heard?.marks ? (
            <span>
              {heard.marks.map((m, k) => (
                <span key={k} className={m.ok ? 'm-ok' : 'm-bad'}>
                  {m.word}{' '}
                </span>
              ))}
            </span>
          ) : (
            <span>{item.text}</span>
          )}
        </div>

        {item.tip && <p className="read-tip small-text">💡 {item.tip}</p>}

        <div className="read-actions">
          {voice && (
            <button className="btn btn-plain" onClick={() => speak(item.text, RATE[lang], lang)} disabled={phase === 'rec' || phase === 'wait'}>
              {t.listen}
            </button>
          )}
          {canMic && phase === 'idle' && (
            <button className="btn btn-primary" onClick={start}>
              {t.go}
            </button>
          )}
          {phase === 'rec' && (
            <button className="btn btn-primary rec" onClick={() => void stop()}>
              {t.stop} ({left}s)
              <span className="meter" style={{transform: `scaleX(${Math.min(1, level * 3)})`}} />
            </button>
          )}
          {phase === 'wait' && <span className="muted">Cô đang nghe…</span>}
        </div>

        {phase === 'done' && heard && (
          <p className="muted read-note">
            {heard.marks
              ? heard.marks.every((m) => m.ok)
                ? 'Máy nghe con đọc khớp cả bài. Bố mẹ xác nhận giúp con nhé.'
                : 'Chữ màu cam là chỗ máy nghe chưa rõ. Bố mẹ nghe lại và chấm giúp con.'
              : micError || 'Máy chưa nghe được (hết lượt AI hôm nay hoặc mất mạng). Bố mẹ nghe con đọc rồi chấm giúp con.'}
          </p>
        )}
        {(phase === 'done' || !canMic) && phase !== 'wait' && (
          <div className="read-judge">
            <span className="muted small-text">Bố mẹ chấm:</span>
            <button className="btn btn-plain" onClick={() => judge(true)}>
              {t.ok}
            </button>
            <button className="btn btn-plain" onClick={() => judge(false)}>
              {t.again}
            </button>
            {canMic && (
              <button className="btn btn-plain" onClick={() => (setHeard(null), setPhase('idle'))}>
                🎤 Thử lại
              </button>
            )}
          </div>
        )}
      </div>
    );
  };
}
