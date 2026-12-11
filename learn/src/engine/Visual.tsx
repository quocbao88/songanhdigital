import type {PlantPart} from '../subjects/en/data';
import type {Visual as V} from './types';

/** Cây minh họa: phần đang hỏi được tô màu, các phần khác để xám. */
function Plant({part}: {part: PlantPart}) {
  const on = (p: PlantPart) => (p === part ? 'hl' : 'dim');
  return (
    <svg viewBox="0 0 200 220" className="plant" role="img" aria-label="Hình cái cây">
      <line x1="10" y1="160" x2="190" y2="160" className="ground" />
      <g className={on('root')}>
        <path d="M100 160 v28 M100 170 l-18 22 M100 172 l20 20 M100 180 l-10 22 M100 180 l12 24" />
      </g>
      <g className={on('stem')}>
        <path d="M100 160 V70" />
      </g>
      <g className={on('leaf')}>
        <path d="M100 125 C 70 105, 50 120, 52 130 C 70 138, 90 132, 100 125 Z" />
        <path d="M100 105 C 130 85, 150 100, 148 110 C 130 118, 110 112, 100 105 Z" />
      </g>
      <g className={on('flower')}>
        <circle cx="100" cy="52" r="10" />
        <circle cx="100" cy="32" r="12" />
        <circle cx="119" cy="46" r="12" />
        <circle cx="112" cy="68" r="12" />
        <circle cx="88" cy="68" r="12" />
        <circle cx="81" cy="46" r="12" />
      </g>
      <g className={on('fruit')}>
        <circle cx="150" cy="128" r="13" />
        <path d="M148 110 v6" />
      </g>
    </svg>
  );
}

const Dots = ({n, crossed = 0}: {n: number; crossed?: number}) => (
  <span className="dots" aria-hidden="true">
    {Array.from({length: n}, (_, i) => (
      <i key={i} className={i >= n - crossed ? 'x' : ''} />
    ))}
  </span>
);

export function Visual({v}: {v: V}) {
  switch (v.kind) {
    case 'pics':
      return (
        <div className={`v-pics n${v.items.length}`} aria-hidden="true">
          {v.items.map((p, i) => (
            <span key={i}>{p}</span>
          ))}
        </div>
      );
    case 'count':
      return (
        <div className="v-count" aria-hidden="true">
          {Array.from({length: v.n}, (_, i) => (
            <span key={i}>{v.pic}</span>
          ))}
        </div>
      );
    case 'color':
      return <div className="v-color" style={{background: v.hex}} aria-hidden="true" />;
    case 'scene':
      return (
        <div className={`v-scene pos-${v.pos}${v.base === 'sky' ? ' sky' : ''}`} aria-hidden="true">
          {v.base !== 'sky' && <span className="base">{v.base}</span>}
          <span className="item">
            {Array.from({length: v.n}, (_, i) => (
              <span key={i}>{v.item}</span>
            ))}
          </span>
        </div>
      );
    case 'room':
      return (
        <div className="v-room">
          <span className="room-name">{v.name}</span>
          <span className="room-items" aria-hidden="true">
            {v.items.map((p, i) => (
              <span key={i}>{p}</span>
            ))}
          </span>
        </div>
      );
    case 'plant':
      return <Plant part={v.part} />;
    case 'math':
      if (v.op === 'cmp')
        return (
          <div className="v-math">
            <div>
              <b>{v.a}</b>
              <Dots n={v.a} />
            </div>
            <b className="op">?</b>
            <div>
              <b>{v.b}</b>
              <Dots n={v.b} />
            </div>
          </div>
        );
      return (
        <div className="v-math">
          <div>
            <b>{v.a}</b>
            <Dots n={v.a} crossed={v.op === '-' ? v.b : 0} />
          </div>
          <b className="op">{v.op === '+' ? '+' : '−'}</b>
          <div>
            <b>{v.b}</b>
            {v.op === '+' && <Dots n={v.b} />}
          </div>
          <b className="op">=</b>
          <b className="op">?</b>
        </div>
      );
    case 'word':
      return (
        <div className="v-word">
          {v.pic && (
            <span className="pic" aria-hidden="true">
              {v.pic}
            </span>
          )}
          <span className="text">{v.text}</span>
        </div>
      );
    case 'listen':
      return (
        <div className="v-listen" aria-hidden="true">
          👂
        </div>
      );
    case 'photo':
      return <img className="v-photo" src={v.src} alt={v.alt} />;
    // Tranh chạm được do Quiz tự vẽ (SceneTask).
    case 'none':
    case 'find':
    case 'place':
      return null;
    default:
      return null;
  }
}
