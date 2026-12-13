/** Màn hình riêng của môn Tiếng Anh: thẻ từ, luyện nói theo đề. */
import {useState} from 'react';
import {speaking, type Word} from './data';
import {speaking2} from './data2';
import {speak} from '../../engine/speech';

/* ---------- Thẻ từ ---------- */
export function Cards({words}: {words: Word[]}) {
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

/* ---------- Luyện nói ---------- */
export function Speaking({semester = 1}: {semester?: 1 | 2}) {
  const parts = semester === 2 ? speaking2 : speaking;
  const [shown, setShown] = useState<Record<string, boolean>>({});
  return (
    <div className="speak">
      <p className="muted">Bấm 🔊 để nghe câu hỏi, con trả lời to, rồi bấm "Xem câu mẫu" để so sánh.</p>
      {parts.map((part) => (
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
                        <span aria-hidden="true">🔊</span> {l.q}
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

