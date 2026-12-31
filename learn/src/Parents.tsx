/** Góc bố mẹ: con hay nhầm gì, bài làm gần đây, cẩm nang dạy từng môn, thử loa. */
import {useEffect, useState} from 'react';
import {parseCard} from './cards';
import {rightText} from './engine/Answer';
import {GuideCard, guidesFor} from './engine/GuideView';
import {Stars} from './engine/Quiz';
import {canSpeak, hasTrouble, hasVoice, isAndroid, isIOS, onTrouble, onVoices, talk} from './engine/speech';
import type {SubjectId} from './engine/types';
import {fmtDate} from './kid';
import {starsOf, type Progress} from './progress';
import {SUBJECTS, subjectById} from './subjects';

/** Lượt làm không thuộc bài nào trong danh sách. */
const TITLES: Record<string, string> = {review: 'Ôn bài cũ', de: 'Đề tự tạo'};

function SoundCheck() {
  const [, setVoices] = useState(0);
  useEffect(() => onVoices(() => setVoices((n) => n + 1)), []);
  useEffect(() => onTrouble(() => setVoices((n) => n + 1)), []);
  if (!canSpeak()) return <p className="error">Trình duyệt này không đọc to được. Hãy dùng Chrome, Edge hoặc Safari.</p>;
  return (
    <>
      <div className="sheet-go">
        <button className="btn btn-secondary" onClick={() => talk('Xin chào con! Con có nghe rõ không?', 'vi')}>
          🔊 Tiếng Việt
        </button>
        <button className="btn btn-secondary" onClick={() => talk('Hello! Can you hear me?', 'en')}>
          🔊 Tiếng Anh
        </button>
      </div>
      <p className="muted">
        {hasTrouble() && isAndroid()
          ? 'Máy chưa phát được tiếng đọc. Bố mẹ tăng âm lượng Nội dung đa phương tiện, rồi vào Cài đặt → Hệ thống → Ngôn ngữ → Chuyển văn bản thành giọng nói, chọn Dịch vụ giọng nói của Google (cài hoặc cập nhật nếu chưa có) và tải giọng tiếng Anh, tiếng Việt.'
          : isIOS()
            ? 'Không nghe thấy? Tắt chế độ Im lặng của iPhone/iPad rồi tăng âm lượng.'
            : isAndroid()
              ? 'Không nghe thấy? Tăng âm lượng Nội dung đa phương tiện của điện thoại (không phải âm chuông).'
              : 'Không nghe thấy? Kiểm tra âm lượng và loa của máy.'}
      </p>
      {!hasVoice('vi') && <p className="muted">Máy này chưa có giọng đọc tiếng Việt nên máy đọc bằng giọng khác. Bố mẹ cài thêm tiếng Việt trong phần Ngôn ngữ / Giọng nói của máy.</p>}
    </>
  );
}

export function Parents({p}: {p: Progress | null}) {
  const [subj, setSubj] = useState<SubjectId>('math');
  const weak = (p?.weak ?? []).map((c) => ({c, q: parseCard(c)})).filter((x) => x.q);
  const cards = (p?.boxes ?? []).reduce((s, b) => s + b.n, 0);
  const learned = (p?.boxes ?? []).filter((b) => b.box >= 4).reduce((s, b) => s + b.n, 0);
  const recent = (p?.results ?? []).slice(0, 12);
  const s = subjectById(subj);
  return (
    <>
      <section className="card">
        <h2>Con hay nhầm gì?</h2>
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
      </section>

      <section className="card">
        <h2>Bài làm gần đây</h2>
        {!recent.length && <p className="muted">Con chưa làm bài nào.</p>}
        <ul className="list">
          {recent.map((r, k) => {
            const sub = subjectById(r.subject);
            return (
              <li key={k}>
                <span className="list-main static">
                  <strong>
                    {sub.icon} {TITLES[r.module] ?? sub.modules.find((m) => m.id === r.module)?.title ?? r.module} · {r.score}/{r.total}
                  </strong>
                  <span className="muted">{fmtDate(r.created_at)}</span>
                </span>
                <Stars n={starsOf(r.score, r.total)} />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <h2>Thử loa</h2>
        <SoundCheck />
      </section>

      <section>
        <h2>Cẩm nang dạy con</h2>
        <div className="seg" role="group" aria-label="Môn học">
          {SUBJECTS.map((x) => (
            <button key={x.id} aria-pressed={x.id === subj} onClick={() => setSubj(x.id)}>
              {x.name}
            </button>
          ))}
        </div>
        <p className="muted">{s.intro}</p>
        {guidesFor(s.guides).map((g) => (
          <GuideCard key={g.id} g={g} />
        ))}
      </section>
    </>
  );
}
