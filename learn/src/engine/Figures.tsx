/** Hình dạy cách tính: khung 10 ô, tia số, tách số, bó que tính, đặt tính, bảng 100, sơ đồ đoạn thẳng. Vẽ SVG/HTML để in ra vẫn rõ. */
import type {Visual} from './types';

type P<K extends Visual['kind']> = {v: Extract<Visual, {kind: K}>};
const upto = (n: number) => Array.from({length: n}, (_, i) => i);

export function Frame({v}: P<'frame'>) {
  const frames = v.cells.length > 10 ? 2 : 1;
  const count = (k: string) => v.cells.filter((c) => c === k).length;
  return (
    <svg className="f-frame" viewBox={`0 0 ${frames * 220 - 6} 90`} role="img" aria-label={`Khung 10 ô: ${count('a') + count('b')} hạt${count('x') ? `, bớt ${count('x')} hạt` : ''}`}>
      {upto(frames * 10).map((i) => {
        const x = Math.floor(i / 10) * 220 + (i % 5) * 42 + 2;
        const y = Math.floor((i % 10) / 5) * 42 + 3;
        const c = v.cells[i];
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect className="cell" width="42" height="42" />
            {c && <circle className={`bead ${c}`} cx="21" cy="21" r="15" />}
            {c === 'x' && <path className="cross" d="M8 8 L34 34 M34 8 L8 34" />}
          </g>
        );
      })}
    </svg>
  );
}

export function Line({v}: P<'line'>) {
  const n = v.to - v.from;
  const gap = Math.max(34, 420 / n);
  const x = (k: number) => 22 + (k - v.from) * gap;
  // Bước dài thì vồng cao hơn, để chữ của hai bước không đè nhau.
  const top = (a: number, b: number) => 62 - Math.min(44, 20 + Math.abs(b - a) * 5);
  return (
    <svg className="f-line" viewBox={`0 0 ${44 + n * gap} 118`} role="img" aria-label={`Tia số từ ${v.from} đến ${v.to}`}>
      <path className="axis" d={`M6 78 H${38 + n * gap}`} />
      {upto(n + 1).map((i) => {
        const k = v.from + i;
        return (
          <g key={k}>
            <path className="axis" d={`M${x(k)} 72 v12`} />
            {k === v.mark && <circle className="mark" cx={x(k)} cy="101" r="14" />}
            <text className={k === v.mark ? 'on' : ''} x={x(k)} y="107">
              {k}
            </text>
          </g>
        );
      })}
      {v.jumps.map(([a, b, label], i) => (
        <g key={i}>
          <path className="jump" d={`M${x(a)} 70 Q${(x(a) + x(b)) / 2} ${top(a, b) - 22} ${x(b)} 70`} />
          <path className="tip" d={`M${x(b)} 72 l${b > a ? -9 : 9} -4 l${b > a ? 5 : -5} -7 Z`} />
          <text className="step" x={(x(a) + x(b)) / 2} y={top(a, b) - 6}>
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function Bond({v}: P<'bond'>) {
  const node = (n: number | null, x: number, y: number, cls: string) => (
    <g>
      <circle className={`node ${n === null ? 'unk' : cls}`} cx={x} cy={y} r="30" />
      <text x={x} y={y + 9}>
        {n ?? '?'}
      </text>
    </g>
  );
  return (
    <svg className="f-bond" viewBox="0 0 240 160" role="img" aria-label={`${v.whole ?? 'mấy'} gồm ${v.parts.map((p) => p ?? 'mấy').join(' và ')}`}>
      <path className="arm" d="M120 38 L56 122 M120 38 L184 122" />
      {node(v.whole, 120, 38, 'whole')}
      {node(v.parts[0], 56, 122, 'a')}
      {node(v.parts[1], 184, 122, 'b')}
    </svg>
  );
}

/** Một bó 10 que, buộc dây ở giữa. */
const Bundle = ({x, y, gone}: {x: number; y: number; gone: boolean}) => (
  <g transform={`translate(${x} ${y})`} className={gone ? 'gone' : ''}>
    {upto(10).map((i) => (
      <rect key={i} className="stick" x={i * 3} width="2.4" height="44" />
    ))}
    <rect className="tie" x="-1" y="18" width="32" height="7" rx="2" />
    {gone && <path className="cross" d="M0 2 L30 42 M30 2 L0 42" />}
  </g>
);
export function Rods({v}: P<'rods'>) {
  const wide = Math.max(3, ...v.rows.map((r) => Math.min(5, r.tens))) * 38 + 18;
  // Quá 5 bó thì xuống dòng thứ hai.
  const high = v.rows.map((r) => (r.tens > 5 ? 108 : 58));
  const H = 30 + high.reduce((s, h) => s + h, 0);
  const W = wide + 118;
  let y = 30;
  return (
    <svg className="f-rods" viewBox={`0 0 ${W} ${H}`} style={{maxWidth: W * 1.35}} role="img" aria-label={v.rows.map((r) => `${r.tens} chục và ${r.ones} đơn vị`).join('; ')}>
      <rect className={`col${v.hl === 'tens' ? ' hl' : ''}`} x="1" y="1" width={wide - 1} height={H - 2} />
      <rect className={`col${v.hl === 'ones' ? ' hl' : ''}`} x={wide} y="1" width="117" height={H - 2} />
      <text x={wide / 2} y="20">
        Chục
      </text>
      <text x={wide + 58} y="20">
        Đơn vị
      </text>
      {v.rows.map((r, i) => {
        const y0 = y;
        y += high[i];
        const [gt, go] = r.gone ?? [0, 0];
        return (
          <g key={i}>
            {upto(r.tens).map((k) => (
              <Bundle key={k} x={12 + (k % 5) * 38} y={y0 + 6 + Math.floor(k / 5) * 50} gone={k >= r.tens - gt} />
            ))}
            {upto(r.ones).map((k) => (
              <g key={k} transform={`translate(${wide + 9 + k * 11.5} ${y0 + 6})`} className={k >= r.ones - go ? 'gone' : ''}>
                <rect className="stick" width="4" height="44" />
                {k >= r.ones - go && <path className="cross" d="M-3 14 L7 30 M7 14 L-3 30" />}
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function Column({v}: P<'column'>) {
  const digits = (n: number) => [n > 9 ? String(Math.floor(n / 10)) : '', String(n % 10)];
  const row = (d: string[], key: string) => d.map((x, i) => <span key={key + i} className={v.hl === (i ? 'ones' : 'tens') ? 'hl' : ''}>{x}</span>);
  const res = [v.res[1] ?? '', v.res[0] ?? ''];
  return (
    <div className="f-column" role="img" aria-label={`Đặt tính ${v.a} ${v.op} ${v.b}`}>
      <small />
      <small>chục</small>
      <small>đơn vị</small>
      <span />
      {row(digits(v.a), 'a')}
      <b>{v.op}</b>
      {row(digits(v.b), 'b')}
      <hr />
      <span />
      {row(res, 'r')}
    </div>
  );
}

export function Hundred({v}: P<'hundred'>) {
  const rows = v.path.map((n) => Math.floor((n - 1) / 10));
  const lo = Math.max(0, Math.min(...rows) - 1);
  const hi = Math.min(9, Math.max(...rows) + 1);
  return (
    <div className="f-hundred" role="img" aria-label={`Bảng số, đi qua ${v.path.join(', ')}`}>
      {upto((hi - lo + 1) * 10).map((i) => {
        const n = lo * 10 + i + 1;
        const at = v.path.indexOf(n);
        return (
          <span key={n} className={at === -1 ? '' : at === v.path.length - 1 ? 'end' : 'on'}>
            {n}
          </span>
        );
      })}
    </div>
  );
}

export function Model({v}: P<'model'>) {
  const known = v.parts.map(([, n]) => n ?? (v.total[1] ?? 0) - v.parts.reduce((s, [, m]) => s + (m ?? 0), 0));
  return (
    <div className="f-model" role="img" aria-label={`${v.parts.map(([l, n]) => `${l}: ${n ?? 'mấy'}`).join(', ')}, ${v.total[0]}: ${v.total[1] ?? 'mấy'}`}>
      <div className="bar">
        {v.parts.map(([l, n], i) => (
          <span key={i} className={`${'ab'[i]}${n === null ? ' unk' : ''}`} style={{flexGrow: Math.max(known[i], 1)}}>
            <b>{n ?? '?'}</b>
            <small>{l}</small>
          </span>
        ))}
      </div>
      <div className={`sum${v.total[1] === null ? ' unk' : ''}`}>
        {v.total[0]}: <b>{v.total[1] ?? '?'}</b>
      </div>
    </div>
  );
}
