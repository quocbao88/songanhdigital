/** Trò lật thẻ tìm cặp: 6 cặp, lật hai thẻ khớp nhau thì giữ. */
import {useMemo, useState} from 'react';
import {starsOf} from '../progress';
import {Stars} from './Quiz';
import {talk} from './speech';
import type {ViewProps} from './types';
import {shuffle} from './util';

/** Lật nhầm trong số lần này vẫn đủ 3 sao: lúc đầu bé phải lật để biết thẻ nằm đâu. */
const FREE = 6;

export function Memory({module, record}: ViewProps) {
  const [round, setRound] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cards = useMemo(() => shuffle(module.pairs!().flatMap(([a, b], pair) => [{t: a, pair}, {t: b, pair}])), [round]);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const pairs = cards.length / 2;
  const total = pairs * 2;
  const score = Math.max(1, total - Math.max(0, misses - FREE));

  const flip = (i: number) => {
    // Đang mở hai thẻ không khớp: chạm thẻ khác thì úp lại rồi mở thẻ mới, không bắt bé chờ.
    const now = open.length === 2 ? [i] : [...open, i];
    setOpen(now);
    if (now.length < 2) return;
    const [a, b] = now.map((k) => cards[k].pair);
    if (a !== b) return setMisses(misses + 1);
    const next = [...found, a];
    setFound(next);
    setOpen([]);
    if (next.length === pairs) {
      talk('Con tìm đủ rồi, giỏi quá!', 'vi');
      record([], score, total);
    }
  };
  const again = () => {
    setRound(round + 1);
    setOpen([]);
    setFound([]);
    setMisses(0);
  };

  if (found.length === pairs)
    return (
      <div className="card quiz-end">
        <Stars n={starsOf(score, total)} />
        <h2>Con tìm đủ {pairs} cặp!</h2>
        <p className="muted">Lật nhầm {misses} lần. Lần sau thử lật nhầm ít hơn nhé.</p>
        <button className="btn btn-primary" onClick={again}>
          Chơi lại
        </button>
      </div>
    );
  return (
    <div className="card memory">
      <p className="hint">
        Lật hai thẻ đi với nhau. Đã tìm {found.length}/{pairs} cặp.
      </p>
      <div className="memory-cards">
        {cards.map((c, i) => {
          const up = open.includes(i) || found.includes(c.pair);
          return (
            <button key={`${round}-${i}`} className={`flip${up ? ' up' : ''}${found.includes(c.pair) ? ' found' : ''}`} aria-label={up ? c.t : `Thẻ ${i + 1}, đang úp`} disabled={up} onClick={() => flip(i)}>
              <span className={/\p{Extended_Pictographic}/u.test(c.t) ? 'pic' : ''}>{up ? c.t : ''}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
