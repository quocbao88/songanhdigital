import {useEffect, useState} from 'react';
import {api, fmtDay} from '../api';
import {money} from '../moneyData';
import {leftText} from './Papers';

type Line = {title: string; time: string | null; sub: string};
type Todo = {text: string; due: string; late: number; who: string};
type Budget = {category: string; scope: string; spent: number; amount: number; currency: string; pct: number};
type PaperDue = {title: string; kind: string; expires: string; left: number};
export type Daily = {date: string; weekday: string; events: Line[]; tomorrow: Line[]; overdue: Todo[]; dueToday: Todo[]; shop: string[]; budgets: Budget[]; papers?: PaperDue[]; lunar?: {short: string; long: string; today: string | null; tomorrow: string | null}};

/** Thẻ "Hôm nay": lịch hôm nay, ngày mai, việc trễ hạn, ngân sách sắp vượt và giấy tờ sắp hết hạn. Cùng dữ liệu với bản tin email buổi sáng. */
export function Today() {
  const [d, setD] = useState<Daily | null>(null);
  useEffect(() => {
    api<Daily>('/digest')
      .then(setD)
      .catch(() => setD(null));
  }, []);
  if (!d) return null;

  const line = (e: Line, i: number) => (
    <li key={i}>
      <span className="today-time">{e.time ?? 'Cả ngày'}</span>
      <span>
        {e.title}
        {e.sub && <span className="muted small-text"> · {e.sub}</span>}
      </span>
    </li>
  );

  return (
    <section className="card today" aria-labelledby="today-h">
      <div className="section-head flat">
        <h2 id="today-h">
          Hôm nay <span className="muted today-date">{`${d.weekday}, ${fmtDay(d.date)}`}</span>
          {d.lunar && (
            <span className="muted today-date" title={`Âm lịch: ${d.lunar.long}`}>
              {' '}· {d.lunar.short} âm
            </span>
          )}
        </h2>
      </div>
      {d.lunar?.today && <p className="today-note moon-text">🌕 Hôm nay là {d.lunar.today}</p>}
      {d.lunar?.tomorrow && <p className="today-note moon-text">🌕 Ngày mai là {d.lunar.tomorrow}</p>}
      {d.events.length > 0 ? <ul className="today-list">{d.events.map(line)}</ul> : <p className="muted">Không có lịch hôm nay.</p>}
      {d.tomorrow.length > 0 && (
        <>
          <h3 className="today-sub">Ngày mai</h3>
          <ul className="today-list">{d.tomorrow.slice(0, 3).map(line)}</ul>
        </>
      )}
      {(d.overdue.length > 0 || d.dueToday.length > 0) && (
        <p className="today-note">
          {d.dueToday.length > 0 && <span>{d.dueToday.length} việc đến hạn hôm nay</span>}
          {d.overdue.length > 0 && <span className="warn-text">{d.overdue.length} việc trễ hạn</span>}
        </p>
      )}
      {d.papers?.map((p, i) => (
        <p key={`paper-${i}`} className={`today-note ${p.left < 0 ? 'over-text' : 'warn-text'}`}>
          {p.title}: {leftText(p.left)} ({p.expires.split('-').reverse().join('/')})
        </p>
      ))}
      {d.budgets.map((b) => (
        <p key={`${b.scope}-${b.category}-${b.currency}`} className={b.pct >= 100 ? 'today-note over-text' : 'today-note warn-text'}>
          {b.category}: đã chi {money(b.spent, b.currency)} / {money(b.amount, b.currency)} ({b.pct}%)
        </p>
      ))}
    </section>
  );
}
