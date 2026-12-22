/**
 * Bản tin: "Hôm nay" (lịch, việc đến hạn/quá hạn, đi chợ, ngân sách sắp vượt) cho thẻ đầu trang và email 6:30 sáng,
 * cùng bản tổng kết tuần gửi tối Chủ nhật. Email đi qua Cloudflare Email Routing (miễn phí),
 * chỉ tới những địa chỉ đã xác minh trong Email Routing.
 */
import {dueTodos, visibleEvents} from './calendar';
import {applyRules} from './finance';
import {HttpError, LOGIN_FAIL_WINDOW, USER_COLS, body, dayVN, isAdult, json, now, todayVN, type Env, type User} from './http';
import {cleanShop} from './shop';
import {fuelMain, glance, rainWindows, type Glance} from './glance';
import {PAPER_KINDS, paperWhen, papersDue, papersToMail} from './papers';
import {wmoText} from '../src/wmo';
import {learnWeek, type KidWeek} from './learnweek';
import {lunarFeast, lunarLong, lunarShort, lunarToSolar, toLunar} from '../src/lunar';

export const CRON_DAILY = '30 23 * * *'; // 6:30 sáng giờ Việt Nam
export const CRON_WEEKLY = '0 13 * * SUN'; // 20:00 tối Chủ nhật giờ Việt Nam

type Ev = Awaited<ReturnType<typeof visibleEvents>>[number];
type Line = {title: string; time: string | null; sub: string};

const days = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Sự kiện (kể cả lặp lại) có rơi vào ngày d không. Giống ứng dụng lịch: ngày 31 không có thì tháng đó bỏ qua. */
function occursOn(e: Ev, d: string) {
  if (e.date > d) return false;
  if (e.repeat === 'weekly') return days(e.date, d) % 7 === 0;
  if (e.repeat === 'monthly') return e.date.slice(8) === d.slice(8);
  if (e.repeat === 'yearly') return e.date.slice(5) === d.slice(5);
  if (e.repeat === 'lunar') {
    // Ngày gốc ở tháng nhuận: năm đó là chính ngày gốc, các năm sau theo tháng thường.
    const o = toLunar(e.date);
    return e.date === d || lunarToSolar(o.day, o.month, toLunar(d).year) === d;
  }
  return e.date === d;
}

const endTime = (t: string, dur: number) => {
  const [h, m] = t.split(':').map(Number);
  const x = (h * 60 + m + dur) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

const eventLines = (evs: Ev[], d: string): Line[] =>
  evs
    .filter((e) => occursOn(e, d))
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
    .map((e) => ({
      title: e.title,
      time: e.time ? `${e.time}${e.duration ? `–${endTime(e.time, e.duration)}` : ''}` : null,
      sub: [e.member_name, e.location].filter(Boolean).join(' · '),
    }));

/** Bỏ sự kiện cả ngày chỉ nhắc lại đúng ngày lễ âm lịch mà mục "Âm lịch" đã báo. */
const notFeast = (feast: {name: string} | null) => (l: Line) => !(l.title === feast?.name && !l.time && !l.sub);

const DIGITS: Record<string, number> = {VND: 0, EUR: 2, USD: 2};
export const fmtMoney = (minor: number, cur: string) => {
  const d = DIGITS[cur] ?? 0;
  try {
    return new Intl.NumberFormat('vi-VN', {style: 'currency', currency: cur, maximumFractionDigits: d}).format(minor / 10 ** d);
  } catch {
    return `${(minor / 10 ** d).toFixed(d)} ${cur}`;
  }
};
const fmtDay = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const weekday = (d: string) => {
  const names = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return names[new Date(`${d}T00:00:00Z`).getUTCDay()];
};

type BudgetRow = {scope: string; category: string; currency: string; amount: number; spent: number};

/** Ngân sách tháng này của người lớn này (gia đình + của riêng họ), kèm số đã chi. */
async function budgetStatus(env: Env, u: User, month: string) {
  const r = await env.DB.prepare(
    `SELECT b.scope, b.category, b.currency, b.amount,
       COALESCE((SELECT SUM(t.amount) FROM tx t WHERE t.kind = 'out' AND substr(t.date, 1, 7) = ? AND t.scope = b.scope
         AND t.category = b.category AND t.currency = b.currency AND (b.scope = 'family' OR t.owner_id = b.owner_id)), 0) AS spent
     FROM budgets b WHERE (b.scope = 'family' AND b.owner_id = 0) OR (b.scope != 'family' AND b.owner_id = ?)`,
  )
    .bind(month, u.id)
    .all<BudgetRow>();
  return r.results;
}

export async function buildDaily(env: Env, u: User, today = todayVN()) {
  const tomorrow = dayVN(1) > today ? dayVN(1) : today;
  const [evs, todos, members, shop] = await Promise.all([
    visibleEvents(env, u),
    dueTodos(env, u),
    env.DB.prepare('SELECT id, display_name FROM users').all<{id: number; display_name: string}>(),
    env.DB.prepare('SELECT text FROM shop_items WHERE done = 0 ORDER BY created_at LIMIT 30').all<{text: string}>(),
  ]);
  const name = new Map(members.results.map((m) => [m.id, m.display_name]));
  const todo = (t: (typeof todos)[number]) => ({
    text: t.text,
    due: t.due,
    late: days(t.due, today),
    who: t.assignee_id ? (name.get(t.assignee_id) ?? '') : '',
  });
  const papers = isAdult(u) ? await papersDue(env, today) : [];
  const budgets = isAdult(u)
    ? (await budgetStatus(env, u, today.slice(0, 7)))
        .filter((b) => b.spent >= b.amount * 0.8)
        .map((b) => ({category: b.category, scope: b.scope, spent: b.spent, amount: b.amount, currency: b.currency, pct: Math.round((b.spent / b.amount) * 100)}))
        .sort((a, b) => b.pct - a.pct)
    : [];
  const feastToday = lunarFeast(today);
  const feastTomorrow = lunarFeast(tomorrow);
  return {
    date: today,
    weekday: weekday(today),
    /** Âm lịch: "8/11", tên đầy đủ, lễ tết / mùng 1 / rằm hôm nay và ngày mai. */
    lunar: {short: lunarShort(toLunar(today)), long: lunarLong(toLunar(today)), today: feastToday?.name ?? null, tomorrow: tomorrow > today ? (feastTomorrow?.name ?? null) : null},
    events: eventLines(evs, today).filter(notFeast(feastToday)),
    tomorrow: eventLines(evs, tomorrow).filter(notFeast(feastTomorrow)),
    overdue: todos.filter((t) => t.due < today).map(todo),
    dueToday: todos.filter((t) => t.due === today).map(todo),
    shop: shop.results.map((s) => s.text),
    budgets,
    papers,
  };
}
export type Daily = Awaited<ReturnType<typeof buildDaily>>;
export const dailyIsEmpty = (d: Daily) => !d.events.length && !d.tomorrow.length && !d.overdue.length && !d.dueToday.length && !d.shop.length && !d.budgets.length;

export async function buildWeekly(env: Env, u: User, today = todayVN(), learn?: KidWeek[]) {
  const from = dayVN(-6) < today ? dayVN(-6) : today;
  const prevFrom = dayVN(-13);
  const prevTo = dayVN(-7);
  const [sums, cats, prev, doneCount, evs] = await Promise.all([
    env.DB.prepare(`SELECT currency, kind, SUM(amount) AS total FROM tx WHERE date BETWEEN ? AND ? AND (scope = 'family' OR owner_id = ?) GROUP BY currency, kind`)
      .bind(from, today, u.id)
      .all<{currency: string; kind: string; total: number}>(),
    env.DB.prepare(
      `SELECT currency, category, SUM(amount) AS total FROM tx WHERE kind = 'out' AND date BETWEEN ? AND ? AND (scope = 'family' OR owner_id = ?)
       GROUP BY currency, category ORDER BY total DESC LIMIT 6`,
    )
      .bind(from, today, u.id)
      .all<{currency: string; category: string; total: number}>(),
    env.DB.prepare(`SELECT currency, SUM(amount) AS total FROM tx WHERE kind = 'out' AND date BETWEEN ? AND ? AND (scope = 'family' OR owner_id = ?) GROUP BY currency`)
      .bind(prevFrom, prevTo, u.id)
      .all<{currency: string; total: number}>(),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM todos WHERE done = 1 AND done_at >= ? AND (scope = 'family' OR owner_id = ?)`)
      .bind(now() - 7 * 86_400, u.id)
      .first<number>('n'),
    visibleEvents(env, u),
  ]);
  const money = new Map<string, {in: number; out: number; prevOut: number}>();
  for (const s of sums.results) {
    const m = money.get(s.currency) ?? {in: 0, out: 0, prevOut: 0};
    if (s.kind === 'in') m.in += s.total;
    else m.out += s.total;
    money.set(s.currency, m);
  }
  for (const p of prev.results) {
    const m = money.get(p.currency) ?? {in: 0, out: 0, prevOut: 0};
    m.prevOut = p.total;
    money.set(p.currency, m);
  }
  const next: (Line & {date: string})[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = dayVN(i);
    for (const l of eventLines(evs, d)) next.push({...l, date: d});
  }
  return {
    from,
    to: today,
    money: [...money.entries()].map(([currency, m]) => ({currency, ...m})),
    topCats: cats.results,
    todosDone: doneCount ?? 0,
    next,
    learn: learn ?? (await learnWeek(env).catch((e) => (console.error('learnWeek', e), [] as KidWeek[]))),
    budgets: await budgetStatus(env, u, today.slice(0, 7)),
  };
}
export type Weekly = Awaited<ReturnType<typeof buildWeekly>>;

/* ---------------- Email ---------------- */

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]!);
const appUrl = (env: Env) => env.APP_URL ?? 'https://admin.songanhdigital.io.vn';

export function layout(env: Env, title: string, sections: {h: string; rows: string[]}[], foot: string) {
  const html = `<!doctype html><html lang="vi"><body style="margin:0;background:#eef2f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#082f32">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:#0f1e3c;color:#ffffff;padding:22px 24px"><div style="font-size:13px;opacity:.8">Song Anh · Gia đình</div><div style="font-size:22px;font-weight:600;margin-top:4px">${esc(title)}</div></td></tr>
${sections
  .map(
    (s) => `<tr><td style="padding:18px 24px 4px"><div style="font-size:15px;font-weight:600;margin-bottom:6px">${esc(s.h)}</div>
${s.rows.map((r) => `<div style="padding:8px 0;border-bottom:1px solid #e5eaf0;font-size:15px;line-height:1.45">${r}</div>`).join('')}</td></tr>`,
  )
  .join('')}
<tr><td style="padding:20px 24px 24px"><a href="${appUrl(env)}" style="display:inline-block;background:#2172db;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">Mở Song Anh</a>
<div style="font-size:12px;color:#5a6a78;margin-top:16px">${esc(foot)}</div></td></tr>
</table></td></tr></table></body></html>`;
  const text = `${title}\n\n${sections.map((s) => `${s.h}\n${s.rows.map((r) => `- ${r.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')}`).join('\n')}`).join('\n\n')}\n\n${appUrl(env)}\n${foot}`;
  return {html, text};
}

const muted = (s: string) => (s ? ` <span style="color:#5a6a78">· ${esc(s)}</span>` : '');
const line = (l: Line) => `<b>${esc(l.time ?? 'Cả ngày')}</b> ${esc(l.title)}${muted(l.sub)}`;
/** Một dòng thời tiết, tỷ giá, giá vàng ở đầu bản tin sáng (trẻ em chỉ có thời tiết). */
function glanceRows(g: Glance | null, today: string): string[] {
  if (!g) return [];
  const rows: string[] = [];
  const w = g.weather?.data;
  const rain = w && !g.weather?.stale ? rainWindows(w, today) : null;
  if (rain) rows.push(`<b style="color:#1c5cc4">☔ Hôm nay có thể mưa ${esc(rain)}</b>. Nhớ mang áo mưa, ô cho cả nhà.`);
  if (w) {
    const d = w.days[0];
    const p = g.places[g.place]?.name ?? '';
    rows.push(`<b>${esc(p)}</b>: ${esc(wmoText(w.now.code))}, ${Math.round(w.now.temp)}°C${d ? ` · ${Math.round(d.min)}–${Math.round(d.max)}°C` : ''}${d?.rain != null ? ` · mưa ${d.rain}%` : ''}`);
  }
  if ('fx' in g) {
    const eur = g.fx?.data.rates.find((r) => r.code === 'EUR');
    const sjc = g.gold?.data.domestic.find((x) => x.code === 'SJC');
    const doji = g.gold?.data.domestic.find((x) => x.code === 'DOJI');
    const fuel = fuelMain(g.fuel?.data);
    const bits = [
      eur?.transfer && `EUR mua CK ${eur.transfer.toLocaleString('vi-VN')} đ (${esc(g.fx!.data.source)})`,
      doji
        ? `Nhẫn DOJI Hưng Thịnh Vượng bán ${(doji.sell / 10).toLocaleString('vi-VN')} đ/chỉ`
        : sjc && `Vàng SJC bán ${(sjc.sell / 1e6).toLocaleString('vi-VN', {maximumFractionDigits: 1})} tr/lượng`,
      fuel && `Xăng E10 ${fuel.r1.toLocaleString('vi-VN')} đ/lít`,
    ].filter(Boolean);
    if (bits.length) rows.push(bits.join(' · '));
  }
  return rows;
}

const FOOT = 'Bạn nhận thư này vì đã bật bản tin trong Cài đặt của Song Anh. Tắt ở đó bất cứ lúc nào.';

/** Bản tin sáng có nên gửi không: có lịch/việc/đồ cần mua/ngân sách, trời có thể mưa, hoặc giấy tờ tới mốc nhắc. */
export const dailyWorthSending = (d: Daily, g: Glance | null) => !dailyIsEmpty(d) || !!d.lunar.today || !!d.lunar.tomorrow || papersToMail(d.papers, d.date).length > 0 || (!!g?.weather?.data && !g.weather.stale && !!rainWindows(g.weather.data, d.date));

export function renderDaily(env: Env, d: Daily, g: Glance | null = null) {
  const s: {h: string; rows: string[]}[] = [];
  const gl = glanceRows(g, d.date);
  const papers = papersToMail(d.papers, d.date);
  const moon = [d.lunar.today && `🌕 Hôm nay là <b>${esc(d.lunar.today)}</b>.`, d.lunar.tomorrow && `🌕 Ngày mai là <b>${esc(d.lunar.tomorrow)}</b>, nhớ chuẩn bị.`].filter(Boolean) as string[];
  if (moon.length) s.push({h: 'Âm lịch', rows: moon});
  if (gl.length) s.push({h: 'Thời tiết & giá', rows: gl});
  if (d.events.length) s.push({h: 'Lịch hôm nay', rows: d.events.map(line)});
  if (d.overdue.length) s.push({h: `Quá hạn (${d.overdue.length})`, rows: d.overdue.map((t) => `<span style="color:#c4320a">●</span> ${esc(t.text)}${muted([`trễ ${t.late} ngày`, t.who].filter(Boolean).join(' · '))}`)});
  if (d.dueToday.length) s.push({h: `Đến hạn hôm nay (${d.dueToday.length})`, rows: d.dueToday.map((t) => `${esc(t.text)}${muted(t.who)}`)});
  if (d.shop.length) s.push({h: `Cần mua (${d.shop.length})`, rows: [esc(d.shop.join(', '))]});
  if (d.budgets.length)
    s.push({h: 'Ngân sách tháng này', rows: d.budgets.map((b) => `${esc(b.category)}: đã chi ${esc(fmtMoney(b.spent, b.currency))} / ${esc(fmtMoney(b.amount, b.currency))} <b style="color:${b.pct >= 100 ? '#c4320a' : '#b26a00'}">${b.pct}%</b>`)});
  if (papers.length)
    s.push({
      h: 'Giấy tờ cần gia hạn',
      rows: papers.map((p) => `<span style="color:${p.left < 0 ? '#c4320a' : '#b26a00'}">●</span> <b>${esc(p.title)}</b>${muted(PAPER_KINDS[p.kind] ?? '')}<br>${esc(paperWhen(p))}`),
    });
  if (d.tomorrow.length) s.push({h: 'Ngày mai', rows: d.tomorrow.map(line)});
  if (s.length === (gl.length ? 1 : 0) + (moon.length ? 1 : 0)) s.push({h: 'Hôm nay', rows: ['Không có lịch hay việc đến hạn. Chúc cả nhà một ngày nhẹ nhàng!']});
  const title = `${d.weekday}, ${fmtDay(d.date)} · ${d.lunar.short} âm lịch`;
  const rainy = gl.some((r) => r.includes('☔'));
  const bits = [d.lunar.today ?? (d.lunar.tomorrow && `mai là ${d.lunar.tomorrow.replace(/^./, (c) => c.toLowerCase())}`), rainy && 'có thể mưa', papers.length && `${papers.length} giấy tờ cần gia hạn`, d.events.length && `${d.events.length} lịch`, d.overdue.length + d.dueToday.length && `${d.overdue.length + d.dueToday.length} việc`, d.shop.length && `${d.shop.length} món cần mua`].filter(Boolean);
  return {subject: `Hôm nay ${fmtDay(d.date)}${bits.length ? `: ${bits.join(', ')}` : ''}`, ...layout(env, title, s, FOOT)};
}

export function renderWeekly(env: Env, w: Weekly) {
  const s: {h: string; rows: string[]}[] = [];
  s.push({
    h: 'Thu chi 7 ngày qua',
    rows: w.money.length
      ? w.money.map((m) => {
          const diff = m.prevOut ? Math.round(((m.out - m.prevOut) / m.prevOut) * 100) : null;
          const cmp = diff === null ? '' : diff === 0 ? ' (bằng tuần trước)' : ` (${diff > 0 ? 'tăng' : 'giảm'} ${Math.abs(diff)}% so với tuần trước)`;
          return `Thu <b>${esc(fmtMoney(m.in, m.currency))}</b> · Chi <b>${esc(fmtMoney(m.out, m.currency))}</b>${esc(cmp)}`;
        })
      : ['Tuần này chưa ghi khoản nào.'],
  });
  if (w.topCats.length) s.push({h: 'Chi nhiều nhất', rows: w.topCats.map((c) => `${esc(c.category)}: ${esc(fmtMoney(c.total, c.currency))}`)});
  const over = w.budgets.filter((b) => b.spent >= b.amount * 0.8);
  if (over.length) s.push({h: 'Ngân sách tháng', rows: over.map((b) => `${esc(b.category)}: ${Math.round((b.spent / b.amount) * 100)}% (${esc(fmtMoney(b.spent, b.currency))} / ${esc(fmtMoney(b.amount, b.currency))})`)});
  s.push({h: 'Việc đã xong', rows: [`${w.todosDone} việc trong tuần. ${w.todosDone ? 'Giỏi lắm!' : ''}`]});
  for (const k of w.learn) {
    const rows: string[] = [];
    rows.push(
      k.lessons
        ? `<b>${k.days} ngày học, ${k.lessons} bài.</b> ${k.subjects.map((x) => `${esc(x.name)}: ${x.lessons} bài, đúng ${x.pct}%`).join(' · ')}`
        : 'Tuần này chưa làm bài nào trên trang học.',
    );
    if (k.weak.length) rows.push(`Cần luyện thêm: ${k.weak.map((x) => `${esc(x.title)} (${x.pct}%)`).join(', ')}`);
    if (k.mistakes.length) rows.push(`Câu hay sai: ${k.mistakes.map((x) => `“${esc(x)}”`).join(', ')}`);
    const extra = [k.speakMin ? `luyện nói, đọc to khoảng ${k.speakMin} phút` : '', k.tuduy ? `toán tư duy đạt cấp ${k.tuduy}` : ''].filter(Boolean);
    if (extra.length) rows.push(esc(extra.join(' · ').replace(/^./, (c) => c.toUpperCase())));
    rows.push(`<i>${esc(k.note)}</i>${k.ai ? muted('cô giáo AI viết theo số liệu') : ''}`);
    s.push({h: `Học tập của ${k.name}`, rows});
  }
  if (w.next.length) s.push({h: 'Tuần tới', rows: w.next.map((l) => `<b>${esc(weekday(l.date))} ${fmtDay(l.date)}</b> · ${esc(l.time ?? 'Cả ngày')} ${esc(l.title)}${muted(l.sub)}`)});
  return {subject: `Tổng kết tuần ${fmtDay(w.from)}–${fmtDay(w.to)}`, ...layout(env, `Tổng kết tuần ${fmtDay(w.from)}–${fmtDay(w.to)}`, s, FOOT)};
}

export async function sendMail(env: Env, to: string, mail: {subject: string; html: string; text: string; attachments?: EmailAttachment[]}) {
  if (!env.MAIL) throw new HttpError(503, 'Máy chủ chưa bật gửi email (Cloudflare Email Routing). Xem hướng dẫn trong Cài đặt.');
  const from = env.MAIL_FROM ?? 'ban-tin@songanhdigital.io.vn';
  await env.MAIL.send({from: {name: 'Song Anh · Gia đình', email: from}, to, subject: mail.subject, text: mail.text, html: mail.html, ...(mail.attachments ? {attachments: mail.attachments} : {})});
}

/* ---------------- API ---------------- */

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;

export async function digestApi(req: Request, env: Env, u: User, parts: string[]) {
  const [res, sub] = parts;
  if (res === 'digest' && req.method === 'GET') return json(await buildDaily(env, u));

  if (res === 'notify' && !sub && req.method === 'GET') {
    const r = await env.DB.prepare('SELECT email, mail_daily, mail_weekly FROM users WHERE id = ?').bind(u.id).first();
    return json({...r, ready: !!env.MAIL});
  }
  if (res === 'notify' && !sub && req.method === 'PUT') {
    const b = await body<Record<string, unknown>>(req, 1000);
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    if (email && !EMAIL.test(email)) throw new HttpError(400, 'Email không hợp lệ');
    const daily = b.mail_daily && email ? 1 : 0;
    const weekly = b.mail_weekly && email && isAdult(u) ? 1 : 0;
    await env.DB.prepare('UPDATE users SET email = ?, mail_daily = ?, mail_weekly = ? WHERE id = ?')
      .bind(email || null, daily, weekly, u.id)
      .run();
    return json({ok: true});
  }
  if (res === 'notify' && sub === 'test' && req.method === 'POST') {
    const b = await body<{kind?: string}>(req, 200);
    const email = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(u.id).first<string>('email');
    if (!email) throw new HttpError(400, 'Hãy lưu địa chỉ email trước');
    const mail = b.kind === 'weekly' && isAdult(u) ? renderWeekly(env, await buildWeekly(env, u)) : renderDaily(env, await buildDaily(env, u), await glance(env, u).catch(() => null));
    try {
      await sendMail(env, email, mail);
    } catch (e) {
      if (e instanceof HttpError) throw e;
      console.error('send test mail', e);
      throw new HttpError(502, `Chưa gửi được: ${e instanceof Error ? e.message : 'lỗi gửi thư'}. Địa chỉ nhận cần được xác minh trong Cloudflare Email Routing.`);
    }
    return json({ok: true});
  }
  throw new HttpError(404, 'Không tìm thấy');
}

/* ---------------- Hẹn giờ (Cron Triggers, miễn phí) ---------------- */

export async function scheduled(cron: string, env: Env) {
  const today = todayVN();
  if (cron !== CRON_WEEKLY) {
    // Việc nhà mỗi sáng: tạo khoản định kỳ, dọn phiên hết hạn, lần đăng nhập sai cũ và lịch sử đi chợ cũ.
    await applyRules(env, today);
    await cleanShop(env);
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()).run();
    // login_fails chỉ cần giữ trong khung khóa đăng nhập; không dọn thì bị dội tên đăng nhập lạ sẽ phình mãi.
    await env.DB.prepare('DELETE FROM login_fails WHERE first_at < ?').bind(now() - LOGIN_FAIL_WINDOW).run();
    // Trang học: nhật ký từng câu giữ 60 ngày, sổ hạn mức AI giữ 35 ngày.
    await env.DB.batch([
      env.DB.prepare('DELETE FROM learn_events WHERE at < ?').bind(now() - 60 * 86_400),
      env.DB.prepare('DELETE FROM ai_usage WHERE day < ?').bind(new Date((now() - 35 * 86_400) * 1000).toISOString().slice(0, 10)),
    ]);
  }
  // Làm mới thời tiết, tỷ giá, giá vàng một lần cho cả bản tin (và ghi giá chốt trong ngày).
  const g = cron === CRON_WEEKLY ? null : await glance(env, null, 0, true).catch(() => null);
  const col = cron === CRON_WEEKLY ? 'mail_weekly' : 'mail_daily';
  const users = await env.DB.prepare(`SELECT ${USER_COLS}, u.email FROM users u WHERE u.${col} = 1 AND u.email IS NOT NULL`).all<User & {email: string}>();
  // Báo cáo học của các bé: tính (và gọi AI) một lần cho cả lượt gửi.
  let learn: KidWeek[] | undefined;
  if (cron === CRON_WEEKLY && users.results.some(isAdult)) learn = await learnWeek(env).catch((e) => (console.error('learnWeek', e), []));
  for (const u of users.results) {
    try {
      if (cron === CRON_WEEKLY) {
        if (isAdult(u)) await sendMail(env, u.email, renderWeekly(env, await buildWeekly(env, u, today, learn)));
      } else {
        const d = await buildDaily(env, u, today);
        // Không có gì thì không gửi, đỡ làm phiền.
        const gu = g && !isAdult(u) ? {places: g.places, place: g.place, weather: g.weather} : g;
        if (dailyWorthSending(d, gu)) await sendMail(env, u.email, renderDaily(env, d, gu));
      }
    } catch (e) {
      console.error(`digest mail to user ${u.id}`, e);
    }
  }
}
