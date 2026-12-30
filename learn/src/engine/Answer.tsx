/** Ô trả lời của một câu hỏi: chọn đáp án, xếp thứ tự, điền chữ, ghép cặp, xếp nhóm, chọn từ cho chỗ trống. Trạng thái do nơi gọi giữ. */
import {useMemo, useRef, useState, type MouseEvent, type PointerEvent} from 'react';
import type {Input, Question} from './types';
import {picText, shuffle} from './util';

/** Câu trả lời đang làm: số là vị trí (lựa chọn, ô chữ, cặp, nhóm; -1 là chưa chọn), chữ là nội dung điền. */
export type Val = (string | number)[];

/** So đáp án gõ/xếp: bỏ khoảng trắng thừa, không phân biệt hoa thường. */
const norm = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

export function emptyVal(q: Question): Val {
  switch (q.input?.kind) {
    case 'match':
      return q.input.left.map(() => -1);
    case 'group':
      return q.input.items.map(() => -1);
    case 'cloze':
      return q.input.blanks.map(() => '');
    default:
      return [];
  }
}

export function complete(q: Question, v: Val): boolean {
  switch (q.input?.kind) {
    case 'order':
      return v.length === q.input.tokens.length;
    case 'match':
    case 'group':
    case 'cloze':
      return v.every((x) => x !== -1 && x !== '');
    default:
      return v.length > 0 && v[0] !== '';
  }
}

export function isRight(q: Question, v: Val): boolean {
  const inp = q.input;
  switch (inp?.kind) {
    case undefined:
      return v[0] === q.answer;
    case 'order':
      return norm(v.map((k) => inp.tokens[k as number]).join(inp.join)) === norm(inp.tokens.join(inp.join));
    case 'fill':
      return norm(String(v[0] ?? '')) === norm(inp.answer);
    case 'multi':
      return v.length === inp.right.length && inp.right.every((r) => v.some((k) => inp.opts[k as number] === r));
    case 'match':
      return v.every((k, i) => inp.right[k as number] === inp.right[i]);
    case 'group':
      return v.every((g, i) => g === inp.items[i].g);
    case 'cloze':
      return v.every((s, i) => s === inp.blanks[i].answer);
  }
}

/** Đáp án đúng viết thành chữ (để báo khi bé sai). */
export function rightText(q: Question): string {
  if (q.input?.kind === 'order') return q.input.tokens.join(q.input.join);
  if (q.input?.kind === 'fill') return [q.input.before, q.input.answer, q.input.after].filter(Boolean).join(q.input.pad === 'abc' ? '' : ' ');
  if (q.input) return q.input.answer;
  const o = q.options[q.answer];
  return o?.text ?? o?.pic ?? (o?.art ? `tranh ${'ABCD'[q.answer]}` : '');
}

type Box<K extends Input['kind']> = {inp: Extract<Input, {kind: K}>; v: Val; set: (v: Val) => void; done: boolean};
/** Chữ có thể kèm một tranh ở đầu: "🐟 cá". */
function Label({s}: {s: string}) {
  const {pic, text} = picText(s);
  return (
    <>
      {pic && (
        <span className="pic" aria-hidden={!!text}>
          {pic}
        </span>
      )}
      {text && <span>{text}</span>}
    </>
  );
}
const mark = (done: boolean, ok: boolean) => (done ? (ok ? ' right' : ' wrong') : '');

type Drag = {id: number; x: number; y: number; dx: number; dy: number; over?: string};
/**
 * Kéo thả bằng chuột, ngón tay hay bút: ô kéo được mang data-drag (số), nơi thả mang data-drop.
 * Nhích dưới 8px vẫn tính là chạm, nên cách chạm và bàn phím chạy như cũ.
 */
function useDrag(drop: (id: number, el: Element, e: PointerEvent) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const from = useRef<{id: number; x: number; y: number} | null>(null);
  const moved = useRef(false);
  const target = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
    return el && e.currentTarget.contains(el) ? el : null;
  };
  const stop = () => {
    from.current = null;
    setDrag(null);
  };
  const on = {
    onPointerDown(e: PointerEvent) {
      if (!e.isPrimary || e.button) return;
      moved.current = false;
      const id = (e.target as Element).closest('[data-drag]')?.getAttribute('data-drag');
      from.current = id == null ? null : {id: Number(id), x: e.clientX, y: e.clientY};
    },
    onPointerMove(e: PointerEvent) {
      const f = from.current;
      if (!f || !e.isPrimary) return;
      const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
      if (!moved.current) {
        if (Math.hypot(dx, dy) < 8) return;
        moved.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      setDrag({id: f.id, x: e.clientX, y: e.clientY, dx, dy, over: target(e)?.getAttribute('data-drop') ?? undefined});
    },
    onPointerUp(e: PointerEvent) {
      if (!e.isPrimary) return;
      const el = from.current && moved.current && target(e);
      if (el) drop(from.current!.id, el, e);
      stop();
    },
    onPointerCancel: stop,
    // Kéo xong trình duyệt còn bắn thêm một lần bấm: bỏ đi (bấm bằng bàn phím có detail = 0).
    onClickCapture(e: MouseEvent) {
      if (moved.current && e.detail) e.stopPropagation();
      moved.current = false;
    },
  };
  /** Thuộc tính cho ô chữ đi theo ngón tay. */
  const piece = (id: number) => ({
    'data-drag': id,
    ...(drag?.id === id ? {'data-moving': true, style: {transform: `translate(${drag.dx}px, ${drag.dy}px)`}} : {}),
  });
  return {drag, on, piece};
}

/** Thứ tự hiện các ô: xáo tới khi khác thứ tự đúng (nếu được). */
function mixed({tokens}: Extract<Input, {kind: 'order'}>) {
  let b = shuffle(tokens.map((_, i) => i));
  for (let k = 0; k < 20 && tokens.length > 1 && b.every((x, j) => tokens[x] === tokens[j]); k++) b = shuffle(b);
  return b;
}
const face = (inp: Extract<Input, {kind: 'order'}>, k: number) => (inp.pics ? inp.tokens[k].split(' ')[0] : inp.tokens[k]);
/** Chỗ chen vào: sau mọi ô nằm trước ngón tay (hàng trên, hoặc cùng hàng mà tâm ở bên trái). */
const slotIn = (el: Element, x: number, y: number) =>
  [...el.querySelectorAll('.tok:not([data-moving])')].filter((t) => {
    const b = t.getBoundingClientRect();
    return b.bottom < y || (b.top <= y && b.left + b.width / 2 < x);
  }).length;

/** Xếp thứ tự ngay trong khay như phòng thi thật: kéo ô tới chỗ mới, hoặc chạm hai ô để đổi chỗ. */
function TrayBox({inp, v, set, done}: Box<'order'>) {
  const start = useMemo(() => mixed(inp), [inp]);
  const list = v.length ? (v as number[]) : start;
  const [sel, setSel] = useState(-1);
  const tray = useRef<HTMLDivElement>(null);
  const {drag, on, piece} = useDrag((k, el, e) => {
    const rest = list.filter((x) => x !== k);
    const at = slotIn(el, e.clientX, e.clientY);
    set([...rest.slice(0, at), k, ...rest.slice(at)]);
    setSel(-1);
  });
  const next = drag?.over === 'tray' ? list.filter((x) => x !== drag.id)[slotIn(tray.current!, drag.x, drag.y)] : undefined;
  const tap = (k: number) => {
    if (sel === -1) return setSel(k);
    if (sel !== k) set(list.map((x) => (x === k ? sel : x === sel ? k : x)));
    setSel(-1);
  };
  return (
    <div {...on}>
      <div className={`seq${inp.pics ? ' pics' : ''}`} ref={tray} data-drop="tray" role="group" aria-label="Khay xếp thứ tự">
        {list.map((k) => (
          <button key={k} {...(done ? {} : piece(k))} className={`tok${k === sel ? ' active' : ''}${k === next ? ' next' : ''}`} aria-pressed={k === sel} disabled={done} onClick={() => tap(k)}>
            <Label s={face(inp, k)} />
          </button>
        ))}
      </div>
    </div>
  );
}

function OrderBox({inp, v, set, done}: Box<'order'>) {
  const bank = useMemo(() => mixed(inp), [inp]);
  const built = useRef<HTMLDivElement>(null);
  const others = (k: number) => v.filter((x) => x !== k);
  const slot = (x: number, y: number) => slotIn(built.current!, x, y);
  const {drag, on, piece} = useDrag((k, el, e) => {
    const rest = others(k);
    if (el.getAttribute('data-drop') === 'bank') return set(rest);
    const at = slot(e.clientX, e.clientY);
    set([...rest.slice(0, at), k, ...rest.slice(at)]);
  });
  // Ô sẽ bị đẩy sang phải nếu thả lúc này: hiện vạch chen trước nó.
  const next = drag?.over === 'built' ? others(drag.id)[slot(drag.x, drag.y)] : undefined;
  return (
    <div className="order" {...on}>
      <div className={`order-built${drag?.over === 'built' ? ' over' : ''}`} ref={built} data-drop="built" aria-label="Con xếp">
        {v.length === 0 && <span className="muted">Chạm hoặc kéo các ô bên dưới vào đây, theo thứ tự</span>}
        {v.map((k) => (
          <button key={k} {...(done ? {} : piece(k as number))} className={`tok on${k === next ? ' next' : ''}`} disabled={done} onClick={() => set(v.filter((x) => x !== k))}>
            <Label s={face(inp, k as number)} />
          </button>
        ))}
      </div>
      <div className="order-bank" data-drop="bank">
        {bank.map((k) => (
          <button key={k} {...(done || v.includes(k) ? {} : piece(k))} className="tok" disabled={done || v.includes(k)} onClick={() => set([...v, k])}>
            <Label s={face(inp, k)} />
          </button>
        ))}
      </div>
    </div>
  );
}

function FillBox({inp, v, set, done}: Box<'fill'>) {
  const text = String(v[0] ?? '');
  const keys = inp.keys ?? (inp.pad === 'num' ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] : []);
  const max = Math.max(inp.answer.length, 3);
  return (
    <div className="fill">
      <p className="fill-line">
        {inp.before && <span>{inp.before}</span>}
        <output className={`fill-box${text ? '' : ' empty'}`} aria-label="Ô trả lời">
          {text || '?'}
        </output>
        {inp.after && <span>{inp.after}</span>}
      </p>
      {!done && (
        <div className={`keypad${inp.pad === 'num' ? ' num' : ''}`}>
          {keys.map((k) => (
            <button key={k} className="key" onClick={() => text.length < max && set([text + k])}>
              {k}
            </button>
          ))}
          <button className="key back" aria-label="Xóa" onClick={() => set([text.slice(0, -1)])}>
            ⌫
          </button>
        </div>
      )}
    </div>
  );
}

function MultiBox({inp, v, set, done}: Box<'multi'>) {
  return (
    <div className="opts">
      {inp.opts.map((o, k) => {
        const on = v.includes(k);
        const ok = inp.right.includes(o);
        return (
          <button key={k} className={`opt abc${on ? ' on' : ''}${done ? (ok ? ' right' : on ? ' wrong' : ' off') : ''}`} aria-pressed={on} disabled={done} onClick={() => set(on ? v.filter((x) => x !== k) : [...v, k])}>
            <span className="tick" aria-hidden="true">
              {on ? '✓' : ''}
            </span>
            <span className="abc-l">{'ABCDE'[k]}.</span>
            <Label s={o} />
          </button>
        );
      })}
    </div>
  );
}

/** Nối hai ô: kéo từ ô này sang ô bên kia, hoặc chạm ô trái (đang chờ thì viền đậm) rồi chạm ô phải. Chạm ô trái đã nối để bỏ nối. */
function MatchBox({inp, v, set, done}: Box<'match'>) {
  const [sel, setSel] = useState(0);
  const active = done ? -1 : v[sel] === -1 ? sel : v.indexOf(-1);
  const n = inp.left.length;
  const lines = useRef<SVGSVGElement>(null);
  const join = (l: number, r: number) => l >= 0 && set(v.map((x, i) => (i === l ? r : x === r ? -1 : x)));
  // Ô trái mang số 0..n-1, ô phải mang số n + r.
  const {drag, on} = useDrag((from, el) => {
    const to = Number(el.getAttribute('data-drop'));
    if (from < n !== to < n) join(Math.min(from, to), Math.max(from, to) - n);
  });
  const ends = (id: number) => (done ? {} : {'data-drag': id, 'data-drop': id});
  const look = (id: number) => (drag && (drag.id === id || (drag.over === String(id) && drag.id < n !== id < n)) ? ' active' : '');

  // Khung vẽ cao hơn cột nửa khe hàng ở mỗi đầu nên tâm hàng k luôn ở k + 0,5: không phải đo ô.
  const y = (r: number) => inp.show.indexOf(r) + 0.5;
  let pull = null;
  if (drag && lines.current) {
    const b = lines.current.getBoundingClientRect();
    const left = drag.id < n;
    pull = <line className="pull" x1={left ? 0 : 100} y1={left ? drag.id + 0.5 : y(drag.id - n)} x2={((drag.x - b.left) / b.width) * 100} y2={((drag.y - b.top) / b.height) * n} />;
  }
  return (
    <div className="match" {...on}>
      <div className="match-col">
        {inp.left.map((l, i) => (
          <button
            key={i}
            {...ends(i)}
            className={`cell${v[i] !== -1 ? ' used' : ''}${drag ? look(i) : i === active ? ' active' : ''}${mark(done, inp.right[v[i] as number] === inp.right[i])}`}
            aria-label={v[i] !== -1 ? `${l.text ?? l.pic}, đã nối với ${inp.right[v[i] as number]}` : undefined}
            disabled={done}
            onClick={() => {
              if (v[i] !== -1) set(v.map((x, k) => (k === i ? -1 : x)));
              setSel(i);
            }}
          >
            {l.pic && <span className="pic">{l.pic}</span>}
            {l.text && <span>{l.text}</span>}
          </button>
        ))}
      </div>
      <svg ref={lines} className="match-lines" viewBox={`0 0 100 ${n}`} preserveAspectRatio="none" aria-hidden="true">
        {v.map((r, i) => r !== -1 && <line key={i} className={mark(done, inp.right[r as number] === inp.right[i]).trim()} x1={0} y1={i + 0.5} x2={100} y2={y(r as number)} />)}
        {pull}
      </svg>
      <div className="match-col">
        {inp.show.map((r) => (
          <button key={r} {...ends(n + r)} className={`cell${v.includes(r) ? ' used' : ''}${look(n + r)}`} disabled={done} onClick={() => join(active, r)}>
            <Label s={inp.right[r]} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Xếp vào nhóm: kéo từ vào ô nhóm, hoặc chạm từ (đang chờ thì viền đậm) rồi chạm tên nhóm; chạm từ đã thả để lấy ra. */
function GroupBox({inp, v, set, done}: Box<'group'>) {
  const [sel, setSel] = useState(0);
  const active = done ? -1 : v[sel] === -1 ? sel : v.indexOf(-1);
  const put = (k: number, g: number) => set(v.map((x, i) => (i === k ? g : x)));
  const {drag, on, piece} = useDrag((k, el) => put(k, Number(el.getAttribute('data-drop'))));
  return (
    <div className="group-box" {...on}>
      <div className="order-bank" data-drop={-1}>
        {inp.items.map(
          (it, i) =>
            v[i] === -1 && (
              <button key={i} {...(done ? {} : piece(i))} className={`tok${i === active ? ' active' : ''}`} disabled={done} onClick={() => setSel(i)}>
                <Label s={it.text} />
              </button>
            ),
        )}
        {!v.includes(-1) && !done && <span className="muted">Con xếp hết rồi. Muốn sửa thì kéo từ sang chỗ khác.</span>}
      </div>
      <div className="groups">
        {inp.names.map((n, g) => (
          <div key={g} className={`group${drag?.over === String(g) ? ' over' : ''}`} data-drop={g}>
            <button className="group-name" disabled={active < 0} onClick={() => put(active, g)}>
              {n}
            </button>
            {inp.items.map(
              (it, i) =>
                v[i] === g && (
                  <button key={i} {...(done ? {} : piece(i))} className={`tok on${mark(done, it.g === g)}`} disabled={done} onClick={() => (put(i, -1), setSel(i))}>
                    <Label s={it.text} />
                  </button>
                ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ClozeBox({inp, v, set, done}: Box<'cloze'>) {
  return (
    <p className="cloze">
      {inp.parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < inp.blanks.length && (
            <select className={mark(done, v[i] === inp.blanks[i].answer).trim()} aria-label={`Chỗ trống ${i + 1}`} value={v[i]} disabled={done} onChange={(e) => set(v.map((x, k) => (k === i ? e.target.value : x)))}>
              <option value="">…</option>
              {inp.blanks[i].opts.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          )}
        </span>
      ))}
    </p>
  );
}

/** Ô trả lời cho câu có input. tray: xếp thứ tự ngay trong một khay (phòng thi). */
export function AnswerBox({inp, tray, ...p}: {inp: Input; v: Val; set: (v: Val) => void; done: boolean; tray?: boolean}) {
  switch (inp.kind) {
    case 'order':
      return tray ? <TrayBox inp={inp} {...p} /> : <OrderBox inp={inp} {...p} />;
    case 'fill':
      return <FillBox inp={inp} {...p} />;
    case 'multi':
      return <MultiBox inp={inp} {...p} />;
    case 'match':
      return <MatchBox inp={inp} {...p} />;
    case 'group':
      return <GroupBox inp={inp} {...p} />;
    case 'cloze':
      return <ClozeBox inp={inp} {...p} />;
  }
}
