/** Tranh minh họa tự dựng: nền vẽ bằng SVG, người và vật là biểu tượng của máy. Khung 320 × 170, y là chân của vật. */
import type {ReactNode} from 'react';
import type {Art as A, ArtBg} from './types';

const Sky = ({c = '#bfe6ff'}: {c?: string}) => <rect width="320" height="170" fill={c} />;
const Cloud = ({x, y, c = '#fff'}: {x: number; y: number; c?: string}) => (
  <g fill={c}>
    <circle cx={x} cy={y} r="9" />
    <circle cx={x + 13} cy={y - 5} r="12" />
    <circle cx={x + 28} cy={y} r="9" />
  </g>
);
const Grass = ({c = '#8fd16f', back = '#b5e39a'}: {c?: string; back?: string}) => (
  <>
    <ellipse cx="70" cy="135" rx="150" ry="42" fill={back} />
    <ellipse cx="270" cy="135" rx="130" ry="36" fill={back} />
    <rect y="125" width="320" height="45" fill={c} />
  </>
);
const Sun = () => <circle cx="292" cy="26" r="14" fill="#ffd34d" />;

/** Rải n điểm đều mà không thành hàng (dãy R2), cố định qua mỗi lần vẽ. */
const scatter = (n: number, h: number) => Array.from({length: n}, (_, i) => ({x: ((i * 0.7549) % 1) * 320, y: ((i * 0.5698) % 1) * h}));

const BG: Record<ArtBg, ReactNode> = {
  sân: (
    <>
      <Sky />
      <Sun />
      <Cloud x={30} y={26} />
      <Cloud x={190} y={34} />
      <Grass />
    </>
  ),
  đồng: (
    <>
      <Sky />
      <Sun />
      <Cloud x={60} y={28} />
      <path d="M0 110 L70 62 L140 104 L210 56 L320 112 V170 H0 Z" fill="#9fc9a4" />
      <rect y="104" width="320" height="66" fill="#a9d96c" />
      <path d="M0 120 H320 M0 138 H320 M0 158 H320" stroke="#83bb4c" strokeWidth="4" />
    </>
  ),
  sông: (
    <>
      <Sky />
      <Sun />
      <Cloud x={40} y={26} />
      <Grass />
      <path d="M0 140 C 70 122, 130 150, 200 134 S 300 128, 320 136 V170 H0 Z" fill="#6db9ee" />
      <path d="M30 154 h34 M130 158 h40 M230 150 h36" stroke="#d6eeff" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  biển: (
    <>
      <Sky />
      <Sun />
      <Cloud x={50} y={30} />
      <rect y="78" width="320" height="60" fill="#4fb0e8" />
      <path d="M20 94 h30 M110 100 h36 M210 92 h30 M260 108 h34 M60 114 h30" stroke="#d6eeff" strokeWidth="3" strokeLinecap="round" />
      <path d="M0 132 C 60 120, 110 142, 170 130 S 280 122, 320 134 V170 H0 Z" fill="#f6dfa4" />
    </>
  ),
  bể: (
    <>
      <rect width="320" height="170" fill="#e8f4f8" />
      <rect y="52" width="320" height="14" fill="#cfd8dc" />
      <rect y="66" width="320" height="104" fill="#56c0ea" />
      <path d="M0 92 H320 M0 146 H320" stroke="#fff" strokeWidth="5" strokeDasharray="14 10" />
      <path d="M0 92 H320 M0 146 H320" stroke="#ef6a5a" strokeWidth="5" strokeDasharray="14 10" strokeDashoffset="12" />
    </>
  ),
  mưa: (
    <>
      <Sky c="#a9b8c6" />
      <Cloud x={30} y={26} c="#7d8b99" />
      <Cloud x={130} y={22} c="#8896a4" />
      <Cloud x={240} y={28} c="#7d8b99" />
      <Grass c="#76ab63" back="#93bd84" />
      <g stroke="#e4f2ff" strokeWidth="2.5" strokeLinecap="round">
        {scatter(60, 116).map(({x, y}, i) => (
          <line key={i} x1={x} y1={y + 42} x2={x - 4} y2={y + 54} />
        ))}
      </g>
    </>
  ),
  đêm: (
    <>
      <Sky c="#233463" />
      {scatter(30, 90).map(({x, y}, i) => (
        <circle key={i} cx={x} cy={y + 4} r={i % 3 ? 1.6 : 2.6} fill="#fff4c4" />
      ))}
      <Grass c="#37613f" back="#2d5041" />
    </>
  ),
  nhà: (
    <>
      <rect width="320" height="170" fill="#ffeccc" />
      <rect y="132" width="320" height="38" fill="#d8a873" />
      <rect y="128" width="320" height="5" fill="#b98853" />
      <rect x="20" y="18" width="62" height="50" rx="3" fill="#bfe6ff" stroke="#b98853" strokeWidth="5" />
      <path d="M51 18 V68 M20 43 H82" stroke="#b98853" strokeWidth="3" />
      <rect x="244" y="24" width="50" height="36" rx="3" fill="#fff" stroke="#e2b77f" strokeWidth="4" />
      <path d="M250 55 L264 38 L274 48 L282 42 L290 55 Z" fill="#8fd16f" />
    </>
  ),
  lớp: (
    <>
      <rect width="320" height="170" fill="#e9f5df" />
      <rect y="138" width="320" height="32" fill="#d8a873" />
      <rect x="74" y="14" width="172" height="86" rx="4" fill="#2f6b4f" stroke="#b98853" strokeWidth="6" />
      <text x="96" y="52" fill="#fff" fontSize="26" fontFamily="inherit">
        a ă â
      </text>
      <path d="M96 78 h70" stroke="#ffffff88" strokeWidth="3" />
    </>
  ),
};

export function Art({a}: {a: A}) {
  return (
    <svg className="art" viewBox="0 0 320 170" aria-hidden="true">
      {BG[a.bg]}
      {a.items.map(({pic, x, y, size}, i) => (
        // Cỡ âm: lật ngang để vật quay mặt sang phải.
        <text key={i} transform={`translate(${x} ${y - Math.abs(size) * 0.12})${size < 0 ? ' scale(-1 1)' : ''}`} fontSize={Math.abs(size)} textAnchor="middle">
          {pic}
        </text>
      ))}
    </svg>
  );
}
