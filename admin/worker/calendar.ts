/**
 * Lịch gia đình và link lịch (iCal) để thêm vào lịch Google/Apple trên điện thoại.
 * Lời nhắc do lịch của điện thoại lo (VALARM), nên không cần máy chủ gửi thông báo.
 */
import {tokenId, newToken} from './auth';
import {HttpError, VISIBLE, VN_OFFSET, body, dateOrNull, dayVN, int, intOrNull, isAdult, json, needAdult, now, scopeOf, str, type Env, type User} from './http';
import {lunarShort, lunarYearly, toLunar} from '../src/lunar';

/** lunar: hằng năm theo âm lịch (ngày giỗ, sinh nhật âm). */
const EV_REPEAT = ['', 'weekly', 'monthly', 'yearly', 'lunar'];

type EventRow = {
  id: number;
  scope: string;
  owner_id: number;
  title: string;
  date: string;
  time: string | null;
  duration: number;
  repeat: string;
  member_id: number | null;
  location: string;
  note: string;
  alarm: number | null;
  updated_at: number;
};
type DueTodo = {id: number; text: string; due: string; scope: string; assignee_id: number | null};

/** Sự kiện người này thấy: của gia đình, và (với người lớn) của riêng họ. */
export async function visibleEvents(env: Env, u: User) {
  const sql = isAdult(u)
    ? `SELECT e.*, m.display_name AS member_name FROM events e LEFT JOIN users m ON m.id = e.member_id WHERE ${VISIBLE('e.')} ORDER BY e.date, e.time LIMIT 3000`
    : `SELECT e.*, m.display_name AS member_name FROM events e LEFT JOIN users m ON m.id = e.member_id WHERE e.scope = 'family' ORDER BY e.date, e.time LIMIT 3000`;
  const stmt = env.DB.prepare(sql);
  return (await (isAdult(u) ? stmt.bind(u.id) : stmt).all<EventRow & {member_name: string | null}>()).results;
}

/** Việc còn hạn chưa làm: người lớn thấy việc gia đình + việc riêng; trẻ em/khách thấy việc giao cho mình. */
export async function dueTodos(env: Env, u: User) {
  const r = isAdult(u)
    ? await env.DB.prepare(`SELECT id, text, due, scope, assignee_id FROM todos WHERE done = 0 AND due IS NOT NULL AND ${VISIBLE()} ORDER BY due LIMIT 1000`)
        .bind(u.id)
        .all<DueTodo>()
    : await env.DB.prepare(`SELECT id, text, due, scope, assignee_id FROM todos WHERE done = 0 AND due IS NOT NULL AND scope = 'family' AND assignee_id = ? ORDER BY due LIMIT 1000`)
        .bind(u.id)
        .all<DueTodo>();
  return r.results;
}

async function readEvent(b: Record<string, unknown>, env: Env) {
  const date = dateOrNull(b.date, 'ngày');
  if (!date) throw new HttpError(400, 'Thiếu ngày');
  const time = b.time === null || b.time === undefined || b.time === '' ? null : String(b.time);
  if (time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, 'Giờ không hợp lệ');
  const repeat = String(b.repeat ?? '');
  if (!EV_REPEAT.includes(repeat)) throw new HttpError(400, 'Kiểu lặp lại không hợp lệ');
  const member = intOrNull(b.member_id, 'người liên quan', 1);
  if (member !== null && !(await env.DB.prepare('SELECT 1 FROM users WHERE id = ?').bind(member).first())) throw new HttpError(400, 'Không có thành viên này');
  return {
    title: str(b.title, 200, 'tên sự kiện', 1),
    date,
    time,
    duration: time === null ? 0 : int(b.duration ?? 60, 'thời lượng', 5, 24 * 60),
    repeat,
    member,
    location: str(b.location, 200, 'địa điểm'),
    note: str(b.note, 2000, 'ghi chú'),
    // Phút nhắc trước giờ bắt đầu; số âm = nhắc sau mốc 0h của sự kiện cả ngày (ví dụ -480 = 8:00 sáng hôm đó).
    alarm: intOrNull(b.alarm, 'lời nhắc', -1440, 40320),
  };
}

export async function events(req: Request, env: Env, u: User, parts: string[]) {
  const id = parts[1];
  const m = req.method;
  if (m === 'GET' && !id) {
    const [ev, todos] = await Promise.all([visibleEvents(env, u), dueTodos(env, u)]);
    return json({events: ev, todos});
  }
  needAdult(u);
  if (m === 'POST' && !id) {
    const raw = await body<Record<string, unknown>>(req, 8000);
    const b = await readEvent(raw, env);
    const scope = scopeOf(raw.space);
    const r = await env.DB.prepare(
      `INSERT INTO events (scope, owner_id, title, date, time, duration, repeat, member_id, location, note, alarm, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
      .bind(scope, u.id, b.title, b.date, b.time, b.duration, b.repeat, b.member, b.location, b.note, b.alarm, now(), now())
      .first<number>('id');
    return json({id: r}, 201);
  }
  const eid = int(id, 'id', 1);
  if (m === 'PUT') {
    const b = await readEvent(await body<Record<string, unknown>>(req, 8000), env);
    const r = await env.DB.prepare(
      `UPDATE events SET title = ?, date = ?, time = ?, duration = ?, repeat = ?, member_id = ?, location = ?, note = ?, alarm = ?, updated_at = ?
       WHERE id = ? AND ${VISIBLE()}`,
    )
      .bind(b.title, b.date, b.time, b.duration, b.repeat, b.member, b.location, b.note, b.alarm, now(), eid, u.id)
      .run();
    if (!r.meta.changes) throw new HttpError(404, 'Không tìm thấy sự kiện');
    return json({ok: true});
  }
  if (m === 'DELETE') {
    const r = await env.DB.prepare(`DELETE FROM events WHERE id = ? AND ${VISIBLE()}`).bind(eid, u.id).run();
    if (!r.meta.changes) throw new HttpError(404, 'Không tìm thấy sự kiện');
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/* ---------------- Link lịch (iCal) ---------------- */

/** Tạo link mới (link cũ hết hiệu lực) hoặc thu hồi. Token chỉ trả về một lần; máy chủ giữ mã băm. */
export async function icsManage(req: Request, env: Env, u: User) {
  if (req.method === 'GET') {
    const has = await env.DB.prepare('SELECT ics_hash IS NOT NULL AS has FROM users WHERE id = ?').bind(u.id).first<number>('has');
    return json({active: !!has});
  }
  if (req.method === 'POST') {
    const token = newToken();
    await env.DB.prepare('UPDATE users SET ics_hash = ? WHERE id = ?').bind(await tokenId(token), u.id).run();
    const origin = new URL(req.url).origin;
    return json({url: `${origin}/api/ics/${token}.ics`});
  }
  if (req.method === 'DELETE') {
    await env.DB.prepare('UPDATE users SET ics_hash = NULL WHERE id = ?').bind(u.id).run();
    return json({ok: true});
  }
  throw new HttpError(405, 'Không hỗ trợ');
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Gấp dòng iCal ở 75 byte (UTF-8), dòng tiếp theo bắt đầu bằng một dấu cách. */
function fold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const utc = (sec: number) => new Date(sec * 1000).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const ymd = (d: string) => d.replace(/-/g, '');
const dayAfter = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
/** Giờ Việt Nam (ngày + HH:MM) → giây UTC. */
const vnToUtc = (date: string, time: string) => Date.parse(`${date}T${time}:00Z`) / 1000 - VN_OFFSET;

const trigger = (min: number) => (min >= 0 ? `-PT${min}M` : `PT${-min}M`);
const RRULE: Record<string, string> = {weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY', yearly: 'FREQ=YEARLY'};

export async function icsFeed(env: Env, token: string, host: string) {
  const t = token.replace(/\.ics$/, '');
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(t)) throw new HttpError(404, 'Không tìm thấy');
  const u = await env.DB.prepare('SELECT id, username, display_name, is_admin, must_change, role FROM users WHERE ics_hash = ?')
    .bind(await tokenId(t))
    .first<User>();
  if (!u) throw new HttpError(404, 'Không tìm thấy');
  const [ev, todos] = await Promise.all([visibleEvents(env, u), dueTodos(env, u)]);
  const stamp = utc(now());
  const L: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Song Anh//Gia dinh//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc('Song Anh · Gia đình')}`,
    'X-WR-TIMEZONE:Asia/Ho_Chi_Minh',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];
  // Lặp theo âm lịch không viết được bằng RRULE: ghi từng lần (1 năm trước tới 5 năm sau), mỗi lần một UID.
  const lunarFrom = dayVN(-366);
  const lunarTo = dayVN(5 * 366);
  const runs = ev.flatMap((e) => (e.repeat === 'lunar' ? lunarYearly(e.date, lunarFrom, lunarTo).map((d) => ({e, d, uid: `event-${e.id}-${d}`})) : [{e, d: e.date, uid: `event-${e.id}`}]));
  for (const {e, d, uid} of runs) {
    L.push('BEGIN:VEVENT', `UID:${uid}@${host}`, `DTSTAMP:${stamp}`, `LAST-MODIFIED:${utc(e.updated_at)}`);
    if (e.time) {
      const s = vnToUtc(d, e.time);
      L.push(`DTSTART:${utc(s)}`, `DTEND:${utc(s + e.duration * 60)}`);
    } else {
      L.push(`DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(dayAfter(d))}`);
    }
    if (RRULE[e.repeat]) L.push(`RRULE:${RRULE[e.repeat]}`);
    const who = e.member_name ? ` (${e.member_name})` : '';
    const lunar = e.repeat === 'lunar' ? ` · ${lunarShort({...toLunar(e.date), leap: false})} âm lịch` : '';
    L.push(`SUMMARY:${esc(e.title + who + lunar)}`);
    if (e.location) L.push(`LOCATION:${esc(e.location)}`);
    if (e.note) L.push(`DESCRIPTION:${esc(e.note)}`);
    if (e.scope !== 'family') L.push('CLASS:PRIVATE');
    if (e.alarm !== null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:${trigger(e.alarm)}`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  for (const td of todos) {
    L.push(
      'BEGIN:VEVENT',
      `UID:todo-${td.id}@${host}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(td.due)}`,
      `DTEND;VALUE=DATE:${ymd(dayAfter(td.due))}`,
      `SUMMARY:${esc(`Hạn: ${td.text}`)}`,
      'TRANSP:TRANSPARENT',
      // Nhắc 8:00 sáng ngày đến hạn.
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(td.text)}`,
      'TRIGGER:PT8H',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  L.push('END:VCALENDAR');
  return new Response(L.map(fold).join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="song-anh.ics"',
      'Cache-Control': 'private, max-age=300',
      'X-Robots-Tag': 'noindex',
    },
  });
}
