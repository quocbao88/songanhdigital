import {useState, type MouseEvent} from 'react';
import {img, inRect, items, places, spot, spots, type Item, type Place, type Rect} from './sceneData';
import {speak} from '../../engine/speech';

const box = (r: Rect) => ({left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%`});

/** Đồ vật đặt trong tranh: (x, y) là điểm giữa cạnh dưới, tính theo %. */
function Placed({item, x, y, fresh}: {item: Item; x: number; y: number; fresh?: boolean}) {
  const it = items[item];
  // Chiều cao theo % tranh = rộng × (912/607) / tỉ lệ ảnh.
  const h = (it.w * (912 / 607)) / it.ratio;
  return (
    <img
      className={`placed${fresh ? ' fresh' : ''}`}
      src={it.src}
      alt=""
      style={{left: `${x - it.w / 2}%`, top: `${y - h}%`, width: `${it.w}%`}}
      draggable={false}
    />
  );
}

type Find = {kind: 'find'; target: string; example?: string};
type Put = {kind: 'place'; demo: {item: Item; place: Place}; task: {item: Item; place: Place}};

/**
 * Bài chạm tranh Part II.
 * - find: "Here is the clock. Where is the TV?": bé chạm vào đồ vật.
 * - place: cô đặt mẫu một đồ vật, bé chọn đúng đồ vật rồi chạm vào chỗ cần đặt.
 */
export function SceneTask({v, done, locked = false, onDone}: {v: Find | Put; done: boolean; /** chưa cho chạm (cô đang đọc) */ locked?: boolean; onDone: (ok: boolean) => void}) {
  const off = done || locked;
  const [tap, setTap] = useState<{x: number; y: number} | null>(null);
  const [held, setHeld] = useState<Item | null>(null);
  const [mistake, setMistake] = useState(false);
  const [shake, setShake] = useState<Item | null>(null);
  const [nudge, setNudge] = useState(false);

  const point = (e: MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget.getBoundingClientRect();
    const t = e.target as HTMLElement;
    // Bấm bằng bàn phím (không có tọa độ chuột): lấy giữa vùng đang chọn.
    if (e.detail === 0 && t.dataset.spot) {
      const r = spot(t.dataset.spot).rect;
      return {x: r.x + r.w / 2, y: r.y + r.h / 2};
    }
    return {x: ((e.clientX - el.left) / el.width) * 100, y: ((e.clientY - el.top) / el.height) * 100};
  };

  const onScene = (e: MouseEvent<HTMLDivElement>) => {
    if (off) return;
    const p = point(e);
    if (v.kind === 'find') {
      setTap(p);
      onDone(inRect(spot(v.target).rect, p.x, p.y, 1.5));
      return;
    }
    if (!held) {
      setNudge(true);
      speak(`Choose ${items[v.task.item].en} first.`);
      return;
    }
    setTap(p);
    onDone(!mistake && places[v.task.place].zones.some((z) => inRect(z, p.x, p.y, 1.5)));
  };

  const choose = (it: Item) => {
    if (off || v.kind !== 'place') return;
    if (it === v.task.item) {
      setHeld(it);
      setNudge(false);
      return;
    }
    setMistake(true);
    setShake(it);
    setTimeout(() => setShake(null), 400);
    speak(`That's ${items[it].en}.`);
  };

  return (
    <div className="scene-task">
      {v.kind === 'place' && (
        <div className="tray" role="group" aria-label="Đồ vật">
          {(['lamp', 'chair'] as Item[]).map((it, k) => (
            <button
              key={it}
              className={`tray-item${held === it ? ' held' : ''}${shake === it ? ' wrong' : ''}`}
              aria-pressed={held === it}
              aria-label={`Hình ${k + 1}`}
              onClick={() => choose(it)}
              disabled={off}
            >
              <img src={items[it].src} alt="" draggable={false} />
            </button>
          ))}
        </div>
      )}
      {v.kind === 'place' && !done && (
        <p className={`muted small${nudge ? ' error' : ''}`}>{held ? 'Giờ chạm vào chỗ cần đặt trong tranh' : 'Chọn đúng đồ vật trước'}</p>
      )}
      <div className={`scene${!off && (v.kind === 'find' || held) ? ' armed' : ''}`} onClick={onScene}>
        <img src={img('scene.jpg')} alt="Tranh phòng khách trong đề" draggable={false} />
        {spots.map((s, k) => (
          <button key={s.id} type="button" className="spot" data-spot={s.id} style={box(s.rect)} aria-label={`Chỗ ${k + 1}`} tabIndex={off ? -1 : 0} />
        ))}
        {v.kind === 'find' && v.example && <span className="ring example" style={box(spot(v.example).rect)} aria-hidden="true" />}
        {v.kind === 'place' && <Placed item={v.demo.item} {...places[v.demo.place].demo} />}
        {v.kind === 'place' && tap && held && <Placed item={held} x={tap.x} y={tap.y} fresh />}
        {done && v.kind === 'find' && <span className="ring right" style={box(spot(v.target).rect)} aria-hidden="true" />}
        {done &&
          v.kind === 'place' &&
          places[v.task.place].zones.map((z, k) => <span key={k} className="ring right soft" style={box(z)} aria-hidden="true" />)}
        {tap && v.kind === 'find' && <span className="tap" style={{left: `${tap.x}%`, top: `${tap.y}%`}} aria-hidden="true" />}
      </div>
    </div>
  );
}
