/**
 * Trò chuyện với cô Mia: cô hỏi từng câu theo kịch bản, bé nói (micro, Whisper hoặc nhận giọng của trình duyệt)
 * hoặc chạm câu trả lời mẫu. Cô AI chỉ viết lời đáp ngắn, kiểm lại ở máy chủ; không được thì dùng câu soạn sẵn.
 */
import {useEffect, useMemo, useRef, useState} from 'react';
import {api} from '../../api';
import {Coach} from '../../engine/Coach';
import {finishHearing, hear, hearMode, prepareHear, releaseHear} from '../../engine/hear';
import {Stars} from '../../engine/Quiz';
import {hush, say, speak} from '../../engine/speech';
import type {ViewProps} from '../../engine/types';
import {pick, shuffle} from '../../engine/util';
import {CANNED, CHAT, MOVE_ON, RETRY, type ChatQ} from './chatData';

const PROMPT = 'A young child answers an English teacher.';
const norm = (t: string) => ` ${t.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
const fits = (q: ChatQ, text: string) => q.keys === 'any' || q.keys.some((k) => norm(text).includes(` ${k}`));
const TURNS = 5;

type Stage = 'start' | 'ask' | 'listen' | 'hear' | 'wait' | 'reply' | 'end';
type Turn = {q: ChatQ; said: string; ok: boolean};

export function Chat({module, record}: ViewProps) {
  const sem = module.semester === 2 ? 2 : 1;
  const qs = useMemo(() => shuffle(CHAT[sem]).slice(0, TURNS), [sem]);
  const [stage, setStage] = useState<Stage>('start');
  const [i, setI] = useState(0);
  const [bubble, setBubble] = useState('');
  const [heard, setHeard] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [tap, setTap] = useState(hearMode() === null);
  const [note, setNote] = useState('');
  const [aiMia, setAiMia] = useState(false);
  // Cô chưa nghe được câu nào: hiện thêm câu mẫu để chạm, bé ngại nói không bị kẹt.
  const [quiet, setQuiet] = useState(false);
  const alive = useRef(true);
  const tries = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      hush();
      releaseHear();
    };
  }, []);
  const q = qs[i];

  async function ask(k: number) {
    setI(k);
    tries.current = 0;
    setHeard('');
    setAiMia(false);
    setQuiet(false);
    setStage('ask');
    setBubble(qs[k].ask);
    await say(qs[k].ask);
    if (alive.current) setStage('listen');
  }

  function begin() {
    speak(' ');
    if (!tap) prepareHear();
    void (async () => {
      setStage('ask');
      const hi = 'Hi! I’m Mia. Let’s talk!';
      setBubble(hi);
      await say(hi);
      if (alive.current) void ask(0);
    })();
  }

  /** Bé đã trả lời: cô đáp lại (AI nếu được, không thì câu soạn sẵn), rồi sang câu sau. */
  async function answered(said: string) {
    if (!alive.current) return;
    const ok = fits(q, said);
    if (!ok && tries.current === 0) {
      // Lệch ý lần đầu: cô cho thử lại, chưa tính là một lượt.
      tries.current = 1;
      const again = pick(RETRY);
      setHeard('');
      setBubble(again);
      setStage('ask');
      await say(again);
      if (alive.current) setStage('listen');
      return;
    }
    setTurns((t) => [...t, {q, said, ok}]);
    setHeard(said);
    setStage('wait');
    let reply = ok ? pick(CANNED) : pick(MOVE_ON);
    let viaAi = false;
    if (ok && navigator.onLine !== false) {
      try {
        const r = await api<{ok: boolean; reply?: string}>('chat', {ask: q.ask, said, onTopic: true, vocab: q.vocab});
        if (r.ok && r.reply) [reply, viaAi] = [r.reply, true];
      } catch {
        /* dùng câu soạn sẵn */
      }
    }
    if (!alive.current) return;
    setAiMia(viaAi);
    setBubble(reply);
    setStage('reply');
    await say(reply);
  }

  async function listenNow() {
    setStage('hear');
    setHeard('');
    const r = await hear(setHeard, 8000, 'en', PROMPT, true);
    if (!alive.current) return;
    if (r.error && !['no-speech', 'aborted'].includes(r.error)) {
      setTap(true);
      setNote(r.error === 'ai' ? 'Hôm nay máy đã hết lượt nghe (hoặc mất mạng), con chạm câu trả lời nhé.' : 'Máy chưa nghe được qua micro, con chạm câu trả lời nhé.');
      return;
    }
    if (!r.texts.length) {
      setQuiet(true);
      setBubble('Can you say that again?');
      setStage('ask');
      await say('Can you say that again?');
      if (alive.current) setStage('listen');
      return;
    }
    await answered(r.texts[0]);
  }

  function next() {
    hush();
    if (i + 1 < qs.length) void ask(i + 1);
    else {
      setStage('end');
      const score = turns.filter((t) => t.ok).length;
      record([], score, qs.length);
    }
  }

  if (stage === 'start')
    return (
      <div className="card exam-intro">
        <div className="teacher-face" aria-hidden="true">
          👩‍🏫
        </div>
        <h2>Trò chuyện với cô Mia</h2>
        <p className="muted">Cô Mia hỏi {TURNS} câu về những điều con đã học. Con trả lời bằng tiếng Anh, cô đáp lại. Không chấm đúng sai, chỉ vui nói chuyện.</p>
        {hearMode() ? (
          <label className="switch-row">
            <input type="checkbox" checked={!tap} onChange={(e) => setTap(!e.target.checked)} />
            <span>
              <strong>Cô nghe con nói qua micro</strong>
              <span className="muted small">Tắt đi thì con chạm câu trả lời mẫu rồi đọc to lên.</span>
            </span>
          </label>
        ) : (
          <p className="muted small">Trình duyệt này không dùng được micro, nên con chạm câu trả lời mẫu rồi đọc to lên.</p>
        )}
        <button className="btn btn-primary big-btn" onClick={begin}>
          Bắt đầu nói chuyện
        </button>
      </div>
    );

  if (stage === 'end') {
    const score = turns.filter((t) => t.ok).length;
    return (
      <div className="card quiz-end">
        <Stars n={score >= 5 ? 3 : score >= 3 ? 2 : 1} />
        <h2>Bye bye! Cô Mia rất vui được nói chuyện với con.</h2>
        <p className="muted">
          Con trả lời đúng ý {score}/{qs.length} câu.
        </p>
        <Coach facts={{subject: 'en', title: module.title, score, total: qs.length, wrong: turns.filter((t) => !t.ok).map((t) => ({ask: t.q.ask, right: t.q.says[0], ...(t.said ? {heard: t.said} : {})}))}} />
      </div>
    );
  }

  return (
    <div className="card exam chat">
      <div className="exam-top">
        <span className="chip">
          {i + 1}/{qs.length}
        </span>
        <progress value={i + (stage === 'reply' ? 1 : 0)} max={qs.length} aria-label="Tiến độ" />
      </div>
      <div className="teacher">
        <span className={`teacher-face${stage === 'ask' || stage === 'reply' ? ' talking' : ''}`} aria-hidden="true">
          👩‍🏫
        </span>
        <div className="bubble" aria-live="polite">
          <p>{bubble}</p>
          {stage !== 'reply' && <p className="muted small">{q.vi}</p>}
          <button className="link-btn" onClick={() => speak(stage === 'reply' ? bubble : q.ask)}>
            🔊 Nghe lại
          </button>
          {aiMia && stage === 'reply' && <span className="muted small-text">Cô Mia AI nói</span>}
        </div>
      </div>
      <div className="exam-pic" aria-hidden="true">
        {q.pic}
      </div>
      <div className="exam-status" aria-live="polite">
        {stage === 'listen' && !tap && (
          <button className="btn btn-primary big-btn" onClick={() => void listenNow()}>
            🎤 Con nói
          </button>
        )}
        {stage === 'hear' && (
          <>
            <p className="listening">
              <span className="mic-dot" aria-hidden="true" /> Cô đang nghe con nói…
            </p>
            <p className="heard">{heard || ' '}</p>
            <button className="btn btn-plain" onClick={finishHearing}>
              Con nói xong
            </button>
          </>
        )}
        {stage === 'listen' && (tap || quiet) && (
          <>
            <p className="muted">Con chạm một câu rồi đọc to lên nhé:</p>
            <div className="chat-says">
              {q.says.map((s) => (
                <button
                  key={s}
                  className="btn btn-secondary"
                  onClick={() => {
                    speak(s);
                    void answered(s);
                  }}
                >
                  🔊 {s}
                </button>
              ))}
            </div>
          </>
        )}
        {stage === 'wait' && <p className="muted">Cô Mia đang nghĩ…</p>}
        {stage === 'reply' && (
          <>
            {heard && <p className="heard">Con nói: “{heard}”</p>}
            <button className="btn btn-primary" onClick={next}>
              {i + 1 < qs.length ? 'Câu tiếp ›' : 'Chào cô Mia'}
            </button>
          </>
        )}
        {note && <p className="muted small">{note}</p>}
      </div>
    </div>
  );
}
