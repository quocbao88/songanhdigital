import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {api, daysBetween, errText, fmtDay, isAdult, today, type User} from '../api';
import {SPACES, spaceLabel, useMembers, type Scope} from '../shared';
import {Icon} from '../icons';
import {lunarFeast, lunarLong, lunarShort, lunarYearly, toLunar, vnHolidays, type VnHoliday} from '../lunar';
import {Sheet} from '../ui';
import {parseEvent} from '../fromText';
import {ImageText} from '../ocr';

type Ev = {
  id: number;
  scope: Scope;
  title: string;
  date: string;
  time: string | null;
  duration: number;
  repeat: string;
  member_id: number | null;
  member_name: string | null;
  location: string;
  note: string;
  alarm: number | null;
};
type DueTodo = {id: number; text: string; due: string; scope: Scope};
type Item = {key: string; date: string; time: string | null; title: string; sub: string; kind: Scope | 'todo' | 'lunar'; ev?: Ev};

const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const EV_REPEATS = [
  {id: '', label: 'Không lặp'},
  {id: 'weekly', label: 'Hằng tuần'},
  {id: 'monthly', label: 'Hằng tháng'},
  {id: 'yearly', label: 'Hằng năm'},
  {id: 'lunar', label: 'Hằng năm (âm lịch)'},
];
const TIMED_ALARMS = [
  {v: '', label: 'Không nhắc'},
  {v: '0', label: 'Đúng giờ'},
  {v: '10', label: 'Trước 10 phút'},
  {v: '30', label: 'Trước 30 phút'},
  {v: '60', label: 'Trước 1 giờ'},
  {v: '120', label: 'Trước 2 giờ'},
  {v: '1440', label: 'Trước 1 ngày'},
];
// Sự kiện cả ngày: tính theo mốc 0h. Số âm = sau 0h hôm đó.
const DAY_ALARMS = [
  {v: '', label: 'Không nhắc'},
  {v: '-420', label: '7:00 sáng hôm đó'},
  {v: '300', label: '19:00 tối hôm trước'},
  {v: '1020', label: '7:00 sáng hôm trước'},
  {v: '9660', label: '7:00 sáng, trước 1 tuần'},
];
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240, 480];
const durLabel = (m: number) => (m < 60 ? `${m} phút` : m % 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m / 60} giờ`);

/* ---------- Ngày tháng (chuỗi YYYY-MM-DD, tính theo UTC để không lệch múi giờ) ---------- */
const D = (s: string) => new Date(`${s}T00:00:00Z`);
const S = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => S(new Date(D(s).getTime() + n * 86_400_000));
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1–12
const pad = (n: number) => String(n).padStart(2, '0');
const addMonths = (ym: string, n: number) => {
  const [y, m] = ym.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return S(t).slice(0, 7);
};
const endTime = (time: string, dur: number) => {
  const [h, m] = time.split(':').map(Number);
  const t = (h * 60 + m + dur) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
};

const sameTitle = (a: string, b: string) => a.trim().normalize('NFC').toLowerCase() === b.trim().normalize('NFC').toLowerCase();

/** Các ngày sự kiện xảy ra trong [from, to]. Giống ứng dụng lịch: ngày 31 không có trong tháng thì tháng đó bỏ qua. */
function occurrences(e: Ev, from: string, to: string): string[] {
  if (e.date > to) return [];
  if (!e.repeat) return e.date >= from ? [e.date] : [];
  if (e.repeat === 'lunar') return lunarYearly(e.date, from, to);
  const out: string[] = [];
  if (e.repeat === 'weekly') {
    let d = addDays(e.date, Math.max(0, Math.ceil(daysBetween(e.date, from) / 7)) * 7);
    for (; d <= to; d = addDays(d, 7)) out.push(d);
    return out;
  }
  const [, em, ed] = e.date.split('-').map(Number);
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  for (let y = fy, m = fm; y < ty || (y === ty && m <= tm); m === 12 ? ((y += 1), (m = 1)) : (m += 1)) {
    if (e.repeat === 'yearly' && m !== em) continue;
    if (ed > daysIn(y, m)) continue;
    const d = `${y}-${pad(m)}-${pad(ed)}`;
    if (d >= e.date && d >= from && d <= to) out.push(d);
  }
  return out;
}

type Form = {
  id?: number;
  title: string;
  date: string;
  allDay: boolean;
  time: string;
  duration: number;
  repeat: string;
  member_id: string;
  space: Scope;
  location: string;
  note: string;
  alarm: string;
};

/** Điền sự kiện từ chữ đọc trong ảnh thông báo, giấy mời; người dùng xem lại rồi mới lưu. */
function fillEvent(form: Form, texts: string[]): Form {
  const found = parseEvent(texts.join('\n'), today());
  return {
    ...form,
    title: found.title || form.title,
    date: found.date || form.date,
    allDay: !found.time,
    time: found.time || form.time,
    alarm: found.time ? '30' : '-420',
    location: found.location || form.location,
    note: found.note,
  };
}

function EventForm({form, set, onSave, onCancel, onDelete, me}: {form: Form; set: (f: Form) => void; onSave: () => void; onCancel: () => void; onDelete?: () => void; me: User}) {
  const members = useMembers();
  const alarms = form.allDay ? DAY_ALARMS : TIMED_ALARMS;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave();
  };
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>{form.id ? 'Sửa sự kiện' : 'Sự kiện mới'}</h2>
      {!form.id && <ImageText label="Đọc từ ảnh thông báo" onText={(texts) => set(fillEvent(form, texts))} />}
      <label className="field">
        <span>Tên sự kiện</span>
        <input value={form.title} onChange={(e) => set({...form, title: e.target.value})} placeholder="Ví dụ: Họp phụ huynh lớp 1A" maxLength={200} required autoFocus />
      </label>
      <div className="grid2">
        <label className="field">
          <span>Ngày</span>
          <input type="date" value={form.date} onChange={(e) => e.target.value && set({...form, date: e.target.value})} required />
        </label>
        <label className="field">
          <span>Lặp lại</span>
          <select value={form.repeat} onChange={(e) => set({...form, repeat: e.target.value})}>
            {EV_REPEATS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {form.repeat === 'lunar' && (
        <p className="muted small-text">
          Lặp vào ngày {lunarShort({...toLunar(form.date), leap: false})} âm lịch mỗi năm (giỗ, sinh nhật âm lịch).
          {toLunar(form.date).day === 30 ? ' Năm nào tháng đó chỉ có 29 ngày thì tính ngày 29.' : ''}
          {toLunar(form.date).leap ? ' Ngày gốc ở tháng nhuận: các năm sau tính theo tháng thường.' : ''}
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={form.allDay} onChange={(e) => set({...form, allDay: e.target.checked, alarm: e.target.checked ? '-420' : '30'})} />
        Cả ngày
      </label>
      {!form.allDay && (
        <div className="grid2">
          <label className="field">
            <span>Bắt đầu</span>
            <input type="time" value={form.time} onChange={(e) => e.target.value && set({...form, time: e.target.value})} required />
          </label>
          <label className="field">
            <span>Thời lượng · kết thúc {endTime(form.time, form.duration)}</span>
            <select value={form.duration} onChange={(e) => set({...form, duration: Number(e.target.value)})}>
              {[...new Set([...DURATIONS, form.duration])]
                .sort((a, b) => a - b)
                .map((m) => (
                  <option key={m} value={m}>
                    {durLabel(m)}
                  </option>
                ))}
            </select>
          </label>
        </div>
      )}
      <div className="grid2">
        <label className="field">
          <span>Nhắc trên điện thoại</span>
          <select value={form.alarm} onChange={(e) => set({...form, alarm: e.target.value})}>
            {alarms.map((a) => (
              <option key={a.v} value={a.v}>
                {a.label}
              </option>
            ))}
            {!alarms.some((a) => a.v === form.alarm) && <option value={form.alarm}>Như đã đặt</option>}
          </select>
        </label>
        <label className="field">
          <span>Của ai</span>
          <select value={form.member_id} onChange={(e) => set({...form, member_id: e.target.value})}>
            <option value="">Cả nhà / không ghi</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === me.id ? `${m.display_name} (tôi)` : m.display_name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Không gian</span>
        <select value={form.space} onChange={(e) => set({...form, space: e.target.value as Scope})} disabled={!!form.id}>
          {SPACES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label} · {s.hint.toLowerCase()}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Địa điểm</span>
        <input value={form.location} onChange={(e) => set({...form, location: e.target.value})} maxLength={200} />
      </label>
      <label className="field">
        <span>Ghi chú</span>
        <textarea value={form.note} onChange={(e) => set({...form, note: e.target.value})} rows={2} maxLength={2000} />
      </label>
      <div className="row end wrap">
        {onDelete && (
          <button type="button" className="btn btn-plain danger" onClick={onDelete}>
            Xóa
          </button>
        )}
        <span className="grow" />
        <button type="button" className="btn btn-plain" onClick={onCancel}>
          Hủy
        </button>
        <button className="btn btn-primary">Lưu</button>
      </div>
    </form>
  );
}

function HolidaySheet({
  open,
  onClose,
  defaultYear,
  events,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  defaultYear: number;
  events: Ev[];
  onImported: () => Promise<void>;
}) {
  const [year, setYear] = useState(defaultYear);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | 'off' | 'lunar' | 'solar'>('all');
  const [space, setSpace] = useState<Scope>('family');
  const [alarm, setAlarm] = useState('-420');
  const [repeat, setRepeat] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (open) {
      setYear(defaultYear);
      setPicked(new Set());
      setErr('');
    }
  }, [open, defaultYear]);

  const list = useMemo(() => {
    const kw = q.trim().normalize('NFC').toLowerCase();
    return vnHolidays(year).filter((h) => {
      if (kind === 'off' && h.tag !== 'Nghỉ lễ') return false;
      if (kind === 'lunar' && h.calendar !== 'lunar') return false;
      if (kind === 'solar' && h.calendar !== 'solar') return false;
      if (!kw) return true;
      const dmy = h.date.split('-').reverse().join('/');
      return h.name.normalize('NFC').toLowerCase().includes(kw) || dmy.includes(kw) || h.lunarLabel.toLowerCase().includes(kw) || h.tag.toLowerCase().includes(kw);
    });
  }, [year, q, kind]);

  // Đã có: cùng tên và đang tự lặp, hoặc đúng ngày đó (bản không lặp của năm khác không tính).
  const isExisting = (h: VnHoliday) => events.some((e) => sameTitle(e.title, h.name) && (e.repeat !== '' || e.date === h.date));
  // Lấy từ cả năm, không theo ô tìm kiếm hay bộ lọc đang chọn.
  const targets = vnHolidays(year).filter((h) => picked.has(h.id) && !isExisting(h));
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  // Năm đã có lịch nghỉ công bố thì "nghỉ lễ" là các ngày được nghỉ, không chọn thêm sự kiện ngày lễ trùng lên đó.
  const published = vnHolidays(year).some((h) => h.id.startsWith('off-'));
  const isDayOff = (h: VnHoliday) => (published ? h.id.startsWith('off-') : h.tag === 'Nghỉ lễ');
  const selectAllNew = (onlyOff = false) => {
    const n = new Set<string>();
    for (const h of list) if (!isExisting(h) && (!onlyOff || isDayOff(h))) n.add(h.id);
    setPicked(n);
  };

  const runImport = async () => {
    if (!targets.length) return;
    setBusy(true);
    setErr('');
    try {
      for (const h of targets) {
        await api('/events', {
          body: {
            title: h.name,
            date: (repeat && h.start) || h.date,
            time: null,
            duration: 0,
            repeat: repeat ? h.repeat : '',
            member_id: null,
            location: '',
            note: h.calendar === 'lunar' ? `Ngày lễ âm lịch (${h.lunarLabel})` : 'Ngày lễ Việt Nam',
            // Đánh dấu ngày nghỉ thì không cần nhắc: cả chục ngày cùng réo mỗi sáng.
            alarm: alarm === '' || h.id.startsWith('off-') ? null : Number(alarm),
            space,
          },
        });
      }
      await onImported();
      onClose();
    } catch (e) {
      // Tải lại để những ngày đã lưu thành "Đã có", bấm lại không tạo trùng.
      await onImported();
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Ngày lễ Việt Nam">
      <div className="stack">
        <div className="hol-bar">
          <input
            type="search"
            aria-label="Tìm ngày lễ Việt Nam"
            placeholder="Tìm tên lễ, ngày (vd: 30/4, Trung thu)…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select aria-label="Năm" value={year} onChange={(e) => {
              setYear(Number(e.target.value));
              setPicked(new Set());
            }}
          >
            {[defaultYear - 1, defaultYear, defaultYear + 1, defaultYear + 2].map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </select>
        </div>
        <div className="seg" role="group" aria-label="Lọc ngày lễ">
          {(
            [
              ['all', 'Tất cả'],
              ['off', 'Nghỉ lễ'],
              ['lunar', 'Âm lịch'],
              ['solar', 'Dương lịch'],
            ] as const
          ).map(([k, label]) => (
            <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {label}
            </button>
          ))}
        </div>
        <div className="grid2">
          <label className="field">
            <span>Không gian</span>
            <select value={space} onChange={(e) => setSpace(e.target.value as Scope)}>
              {SPACES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Nhắc nhở</span>
            <select value={alarm} onChange={(e) => setAlarm(e.target.value)}>
              {DAY_ALARMS.map((a) => (
                <option key={a.v} value={a.v}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="hol-actions">
          <label className="check">
            <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
            <span>Tự lặp hằng năm</span>
          </label>
          <div className="row wrap">
            <button type="button" className="btn btn-plain small" onClick={() => selectAllNew(true)}>
              {published ? `Chọn lịch nghỉ ${year}` : 'Chọn ngày nghỉ lễ'}
            </button>
            <button type="button" className="btn btn-plain small" onClick={() => selectAllNew(false)}>
              Chọn chưa có
            </button>
            {picked.size > 0 && (
              <button type="button" className="btn btn-plain small" onClick={() => setPicked(new Set())}>
                Bỏ chọn
              </button>
            )}
          </div>
        </div>
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
        <ul className="hol-list">
          {list.map((h) => {
            const exists = isExisting(h);
            return (
              <li key={h.id} className={exists ? 'is-exists' : undefined}>
                <label className="hol-row">
                  <input type="checkbox" checked={!exists && picked.has(h.id)} disabled={exists} onChange={() => toggle(h.id)} />
                  <span className="hol-main">
                    <strong>
                      {h.name}
                      {h.tag === 'Nghỉ lễ' && <span className="hol-tag">Nghỉ lễ</span>}
                    </strong>
                    <span className="muted small-text">
                      {h.date.split('-').reverse().join('/')} · {h.lunarLabel}
                    </span>
                  </span>
                  {exists && <span className="muted small-text">Đã có</span>}
                </label>
              </li>
            );
          })}
          {!list.length && <li className="muted">Không tìm thấy ngày lễ nào.</li>}
        </ul>
        <div className="row end">
          <button type="button" className="btn btn-plain" onClick={onClose} disabled={busy}>
            Đóng
          </button>
          <button type="button" className="btn btn-primary" disabled={!targets.length || busy} onClick={runImport}>
            {busy ? 'Đang nhập…' : `Nhập ${targets.length || ''} ngày lễ`}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

export function Calendar({user}: {user: User}) {
  const adult = isAdult(user);
  const now = today();
  const [month, setMonth] = useState(now.slice(0, 7));
  const [day, setDay] = useState(now);
  const [events, setEvents] = useState<Ev[]>([]);
  const [todos, setTodos] = useState<DueTodo[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [holOpen, setHolOpen] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await api<{events: Ev[]; todos: DueTodo[]}>('/events');
      setEvents(r.events);
      setTodos(r.todos);
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Lưới bắt đầu từ thứ Hai trước ngày 1, kết thúc ở Chủ nhật sau ngày cuối tháng.
  const grid = useMemo(() => {
    const first = `${month}-01`;
    const start = addDays(first, -((D(first).getUTCDay() + 6) % 7));
    const [y, m] = month.split('-').map(Number);
    const last = `${month}-${pad(daysIn(y, m))}`;
    const end = addDays(last, 6 - ((D(last).getUTCDay() + 6) % 7));
    const days: string[] = [];
    for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
    return days;
  }, [month]);

  const upcomingEnd = addDays(now, 30);
  const byDay = useMemo(() => {
    const from = grid[0] < now ? grid[0] : now;
    const to = grid[grid.length - 1] > upcomingEnd ? grid[grid.length - 1] : upcomingEnd;
    const map = new Map<string, Item[]>();
    const push = (d: string, it: Item) => map.set(d, [...(map.get(d) ?? []), it]);
    for (const e of events) {
      for (const d of occurrences(e, from, to)) {
        const bits = [e.member_name, e.location].filter(Boolean).join(' · ');
        push(d, {key: `e${e.id}-${d}`, date: d, time: e.time, title: e.title, sub: bits, kind: e.scope, ev: e});
      }
    }
    for (const t of todos) if (t.due >= from && t.due <= to) push(t.due, {key: `t${t.id}`, date: t.due, time: null, title: t.text, sub: 'Hạn việc cần làm', kind: 'todo'});
    // Lễ tết, mùng 1, rằm theo âm lịch: tự tính, không lưu. Ngày đã có sự kiện cùng tên (nhập từ "Ngày lễ VN") thì không thêm nữa.
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const f = lunarFeast(d);
      if (f && !map.get(d)?.some((it) => it.ev && sameTitle(it.title, f.name))) push(d, {key: `l${d}`, date: d, time: null, title: f.name, sub: `${lunarShort(toLunar(d))} âm lịch`, kind: 'lunar'});
    }
    for (const list of map.values()) list.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
    return map;
  }, [events, todos, grid, now, upcomingEnd]);

  const upcoming = useMemo(() => {
    const out: Item[] = [];
    for (let d = addDays(now, 1); d <= upcomingEnd && out.length < 12; d = addDays(d, 1)) out.push(...(byDay.get(d) ?? []));
    return out.slice(0, 12);
  }, [byDay, now, upcomingEnd]);

  const blank = (date: string): Form => ({title: '', date, allDay: false, time: '08:00', duration: 60, repeat: '', member_id: '', space: 'family', location: '', note: '', alarm: '30'});
  const openEdit = (e: Ev) =>
    setForm({
      id: e.id,
      title: e.title,
      date: e.date,
      allDay: !e.time,
      time: e.time ?? '08:00',
      duration: e.duration || 60,
      repeat: e.repeat,
      member_id: e.member_id ? String(e.member_id) : '',
      space: e.scope,
      location: e.location,
      note: e.note,
      alarm: e.alarm === null ? '' : String(e.alarm),
    });

  const save = async () => {
    if (!form) return;
    setError('');
    const b = {
      title: form.title,
      date: form.date,
      time: form.allDay ? null : form.time,
      duration: form.allDay ? 0 : form.duration,
      repeat: form.repeat,
      member_id: form.member_id ? Number(form.member_id) : null,
      location: form.location,
      note: form.note,
      alarm: form.alarm === '' ? null : Number(form.alarm),
      space: form.space,
    };
    try {
      if (form.id) await api(`/events/${form.id}`, {method: 'PUT', body: b});
      else await api('/events', {body: b});
      setForm(null);
      setDay(form.date);
      setMonth(form.date.slice(0, 7));
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const remove = async () => {
    if (!form?.id) return;
    const repeating = form.repeat ? ' Mọi lần lặp lại cũng bị xóa.' : '';
    if (!confirm(`Xóa sự kiện "${form.title}"?${repeating}`)) return;
    try {
      await api(`/events/${form.id}`, {method: 'DELETE'});
      setForm(null);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const pick = (d: string) => {
    setDay(d);
    if (d.slice(0, 7) !== month) setMonth(d.slice(0, 7));
  };

  const row = (it: Item, withDate = false) => (
    <li key={it.key} className={`ev ev-${it.kind}`}>
      <button className="ev-open" onClick={() => adult && it.ev && openEdit(it.ev)} disabled={!adult || !it.ev}>
        <span className="ev-time">
          {withDate && <strong>{fmtDay(it.date)}</strong>}
          {it.time ? (
            <span>
              {it.time}
              {it.ev?.duration ? `–${endTime(it.time, it.ev.duration)}` : ''}
            </span>
          ) : (
            <span>{it.kind === 'todo' ? 'Hạn' : it.kind === 'lunar' ? 'Âm lịch' : 'Cả ngày'}</span>
          )}
        </span>
        <span className="ev-main">
          <strong>{it.title}</strong>
          <span className="muted">
            {[it.kind === 'todo' || it.kind === 'lunar' ? '' : spaceLabel(it.kind), it.ev?.repeat ? `↻ ${EV_REPEATS.find((r) => r.id === it.ev?.repeat)?.label}` : '', it.sub].filter(Boolean).join(' · ')}
          </span>
        </span>
      </button>
    </li>
  );

  const monthName = `tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;
  const dayItems = byDay.get(day) ?? [];
  const dayName = D(day).toLocaleDateString('vi-VN', {weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC'});

  return (
    <>
      <div className="section-head">
        <h1 className="page-title">Lịch gia đình</h1>
        {adult && !form && (
          <div className="cal-head-actions">
            <button className="btn btn-secondary" onClick={() => setHolOpen(true)}>
              Ngày lễ VN
            </button>
            <button className="btn btn-primary" onClick={() => setForm(blank(day))}>
              + Sự kiện
            </button>
          </div>
        )}
      </div>
      <HolidaySheet open={holOpen} onClose={() => setHolOpen(false)} defaultYear={Number(month.slice(0, 4))} events={events} onImported={load} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {form && <EventForm form={form} set={setForm} onSave={save} onCancel={() => setForm(null)} onDelete={form.id ? remove : undefined} me={user} />}

      <div className="cal-layout">
        <section className="card cal">
          <div className="cal-head">
            <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Tháng trước">
              <Icon name="left" size={20} />
            </button>
            <h2 aria-live="polite">{monthName[0].toUpperCase() + monthName.slice(1)}</h2>
            <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Tháng sau">
              <Icon name="right" size={20} />
            </button>
            <button className="btn btn-plain small" onClick={() => pick(now)}>
              Hôm nay
            </button>
          </div>
          <div className="cal-grid">
            {WEEK.map((w) => (
              <span key={w} className="cal-wd" aria-hidden="true">
                {w}
              </span>
            ))}
            {grid.map((d) => {
              const items = (byDay.get(d) ?? []).filter((it) => it.kind !== 'lunar');
              const lu = toLunar(d);
              const feast = lunarFeast(d);
              const label = `${D(d).toLocaleDateString('vi-VN', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'})}, ${lunarShort(lu)} âm lịch${feast ? `, ${feast.name}` : ''}${items.length ? `, ${items.length} mục` : ''}`;
              return (
                <button
                  key={d}
                  className={`cal-day${d.slice(0, 7) !== month ? ' out' : ''}${d === now ? ' today' : ''}${feast ? (feast.major ? ' feast' : ' moon') : ''}`}
                  aria-pressed={d === day}
                  aria-label={label}
                  onClick={() => pick(d)}
                >
                  <span className="cal-num">{Number(d.slice(8))}</span>
                  <span className="cal-lunar" aria-hidden="true">
                    {lu.day === 1 ? `${lu.day}/${lu.month}` : lu.day}
                  </span>
                  <span className="cal-items" aria-hidden="true">
                    {items.slice(0, 3).map((it) => (
                      <i key={it.key} className={`chip-${it.kind}`}>
                        {it.title}
                      </i>
                    ))}
                    {items.length > 3 && <i className="chip-more">+{items.length - 3}</i>}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="cal-legend muted small-text" aria-hidden="true">
            <i className="chip-family" /> Gia đình <i className="chip-personal" /> Cá nhân <i className="chip-work" /> Công việc <i className="chip-todo" /> Hạn việc <span className="cal-lunar-key">8</span> Ngày âm lịch (đỏ: lễ tết, cam: mùng 1, rằm)
          </p>
        </section>

        <div className="stack">
          <section className="card">
            <h2>{dayName[0].toUpperCase() + dayName.slice(1)}</h2>
            <p className="muted small-text cal-lunar-line">Âm lịch: {lunarLong(toLunar(day))}</p>
            <ul className="ev-list">
              {dayItems.map((it) => row(it))}
              {!dayItems.length && <li className="muted">Không có gì trong ngày này.</li>}
            </ul>
            {adult && !form && (
              <button className="btn btn-plain small start" onClick={() => setForm(blank(day))}>
                + Thêm vào ngày này
              </button>
            )}
          </section>
          <section className="card">
            <h2>Sắp tới</h2>
            <ul className="ev-list">
              {upcoming.map((it) => row(it, true))}
              {!upcoming.length && <li className="muted">30 ngày tới chưa có gì.</li>}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
