/** Báo cáo thu chi: tổng kỳ này so với kỳ trước, biểu đồ theo tháng, danh mục, cố định / linh hoạt, ai chi, khoản lớn nhất. */
import {useEffect, useMemo, useState} from 'react';
import {api, errText} from '../api';
import {DIGITS, money} from '../moneyData';
import {exportCsv} from './MoneyExtras';

type Kind = 'in' | 'out';
type Report = {
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  seriesFrom: string;
  monthly: {month: string; currency: string; kind: Kind; total: number}[];
  cats: {
    period: 'cur' | 'prev';
    currency: string;
    category: string;
    total: number;
    n: number;
  }[];
  fixed: {currency: string; fixed: number; total: number}[];
  people: {id: number; name: string; currency: string; total: number}[];
  top: {
    id: number;
    date: string;
    amount: number;
    currency: string;
    category: string;
    note: string;
  }[];
  fx: {rates: Record<string, number>; time: string | null};
};
type Row = {
  date: string;
  kind: Kind;
  amount: number;
  currency: string;
  category: string;
  note: string;
  by_name: string | null;
};
type Preset = 'month' | '3m' | 'year' | 'custom';

const PRESETS: [Preset, string][] = [
  ['month', 'Tháng'],
  ['3m', '3 tháng'],
  ['year', 'Cả năm'],
  ['custom', 'Tùy chọn'],
];
const ALL = 'ALL';

export function addMonths(m: string, n: number) {
  const i = Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1 + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
}
const monthsBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let m = from; m <= to && out.length < 60; m = addMonths(m, 1)) out.push(m);
  return out;
};
/** Giữ khoảng tự chọn trong 36 tháng (giới hạn của báo cáo): kéo đầu còn lại theo ô vừa đổi. */
const MAX_MONTHS = 36;
const fit = (from: string, to: string, changed: 'from' | 'to') => {
  const [a, b] = from <= to ? [from, to] : [to, from];
  if (monthsBetween(a, b).length <= MAX_MONTHS) return {from, to};
  return changed === 'from' ? {from, to: addMonths(from, from <= to ? MAX_MONTHS - 1 : -(MAX_MONTHS - 1))} : {from: addMonths(to, to >= from ? -(MAX_MONTHS - 1) : MAX_MONTHS - 1), to};
};
const mLabel = (m: string) => `${m.slice(5)}/${m.slice(0, 4)}`;
const rangeLabel = (a: string, b: string) => (a === b ? `tháng ${mLabel(a)}` : a.slice(0, 4) === b.slice(0, 4) && a.endsWith('-01') && b.endsWith('-12') ? `năm ${a.slice(0, 4)}` : `${mLabel(a)} – ${mLabel(b)}`);
/** Thời điểm tỷ giá: "2026-12-10T22:30:00" → "22:30 10/12/2026"; dạng khác giữ nguyên. */
const when = (t: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(t);
  return m ? `${m[4] ? `${m[4]}:${m[5]} ` : ''}${m[3]}/${m[2]}/${m[1]}` : t;
};
const dm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Thay đổi so với kỳ trước, kèm chữ để không chỉ dựa vào màu. `upIsGood`: thu tăng là tốt, chi tăng là xấu. */
function Change({cur, prev, upIsGood}: {cur: number; prev: number; upIsGood: boolean}) {
  if (!prev && !cur) return null;
  if (!prev) return <span className="rp-chg">mới</span>;
  const r = (cur - prev) / prev;
  if (Math.abs(r) < 0.005) return <span className="rp-chg">không đổi</span>;
  const good = r > 0 === upIsGood;
  return (
    <span className={`rp-chg ${good ? 'pos' : 'neg'}`}>
      {r > 0 ? '▲' : '▼'} {pct(Math.abs(r))}
    </span>
  );
}

export function MoneyReport({month}: {month: string}) {
  const [preset, setPreset] = useState<Preset>('month');
  const [custom, setCustom] = useState({
    from: addMonths(month, -5),
    to: month,
  });
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState(ALL);
  const [picked, setPicked] = useState<string | null>(null);
  const [openCat, setOpenCat] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [note, setNote] = useState('');

  const [from, to] = useMemo(() => {
    if (preset === 'month') return [month, month];
    if (preset === '3m') return [addMonths(month, -2), month];
    if (preset === 'year') return [`${month.slice(0, 4)}-01`, `${month.slice(0, 4)}-12`];
    return custom.from <= custom.to ? [custom.from, custom.to] : [custom.to, custom.from];
  }, [preset, month, custom]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    setOpenCat(null);
    setRows(null);
    setPicked(null);
    api<Report>(`/tx/report?from=${from}&to=${to}`)
      .then((r) => live && setData(r))
      .catch((e) => live && setError(errText(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [from, to]);

  // Các đơn vị tiền có trong số liệu; quy đổi về VND chỉ khi có đủ tỷ giá.
  const currencies = useMemo(() => {
    if (!data) return [];
    const s = new Set<string>();
    for (const r of [...data.monthly, ...data.cats]) s.add(r.currency);
    return [...s].sort((a, b) => (a === 'VND' ? -1 : b === 'VND' ? 1 : a.localeCompare(b)));
  }, [data]);
  const canConvert = !!data && currencies.length > 1 && currencies.every((c) => data.fx.rates[c]);
  const view = mode === ALL ? (canConvert ? ALL : (currencies[0] ?? 'VND')) : currencies.includes(mode) ? mode : (currencies[0] ?? 'VND');
  const shown = view === ALL ? 'VND' : view;

  /** Số tiền theo cách xem đang chọn (đơn vị nhỏ nhất của `shown`), hoặc null nếu không thuộc cách xem này. */
  const val = (amount: number, cur: string): number | null => {
    if (view !== ALL) return cur === view ? amount : null;
    if (cur === 'VND') return amount;
    const rate = data?.fx.rates[cur];
    return rate ? Math.round((amount / 10 ** (DIGITS[cur] ?? 0)) * rate) : null;
  };
  const fmt = (v: number) => money(v, shown);

  const r = useMemo(() => {
    if (!data) return null;
    const add = (m: Map<string, number>, k: string, v: number | null) => v !== null && m.set(k, (m.get(k) ?? 0) + v);
    const byMonth = new Map<string, number>();
    for (const x of data.monthly) add(byMonth, `${x.month}|${x.kind}`, val(x.total, x.currency));
    const get = (m: string, k: Kind) => byMonth.get(`${m}|${k}`) ?? 0;
    const sum = (a: string, b: string, k: Kind) => monthsBetween(a, b).reduce((s, m) => s + get(m, k), 0);
    const cur = {
      in: sum(data.from, data.to, 'in'),
      out: sum(data.from, data.to, 'out'),
    };
    const prev = {
      in: sum(data.prevFrom, data.prevTo, 'in'),
      out: sum(data.prevFrom, data.prevTo, 'out'),
    };

    const series = monthsBetween(data.seriesFrom, data.to).map((m) => ({
      m,
      in: get(m, 'in'),
      out: get(m, 'out'),
      inPeriod: m >= data.from,
    }));

    const catCur = new Map<string, number>();
    const catPrev = new Map<string, number>();
    for (const c of data.cats) add(c.period === 'cur' ? catCur : catPrev, c.category, val(c.total, c.currency));
    const cats = [...catCur.entries()]
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([category, total]) => ({
        category,
        total,
        prev: catPrev.get(category) ?? 0,
      }));
    const gone = [...catPrev.entries()].filter(([k, v]) => v > 0 && !catCur.has(k)).map(([k]) => k);

    const fixed = data.fixed.reduce((s, f) => s + (f.fixed ? (val(f.total, f.currency) ?? 0) : 0), 0);
    const ppl = new Map<string, number>();
    for (const p of data.people) add(ppl, p.name, val(p.total, p.currency));
    const people = [...ppl.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const top = data.top
      .map((t) => ({...t, v: val(t.amount, t.currency)}))
      .filter((t): t is typeof t & {v: number} => t.v !== null)
      .sort((a, b) => b.v - a.v)
      .slice(0, 5);
    return {cur, prev, series, cats, gone, fixed, people, top};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, view]);

  const openCategory = async (c: string) => {
    if (openCat === c) return setOpenCat(null);
    setOpenCat(c);
    if (rows) return;
    try {
      setRows((await api<{items: Row[]}>(`/tx/export?from=${from}-01&to=${to}-31`)).items);
    } catch (e) {
      setError(errText(e));
    }
  };

  const download = async () => {
    setNote('');
    const file = from === to ? `thu-chi-${from}.csv` : `thu-chi-${from}_${to}.csv`;
    try {
      const n = await exportCsv(`${from}-01`, `${to}-31`, file);
      setNote(n ? `Đã xuất ${n} khoản ra ${file}.` : 'Không có khoản nào để xuất.');
    } catch (e) {
      setError(errText(e));
    }
  };

  const periodName = rangeLabel(from, to);
  const prevName = data ? rangeLabel(data.prevFrom, data.prevTo) : '';
  const left = r ? r.cur.in - r.cur.out : 0;
  const prevLeft = r ? r.prev.in - r.prev.out : 0;
  const rate = r && r.cur.in > 0 ? left / r.cur.in : null;
  const prevRate = r && r.prev.in > 0 ? prevLeft / r.prev.in : null;
  const empty = !!r && !r.cur.in && !r.cur.out;

  return (
    <div className="report">
      <h2 className="print-only">Báo cáo thu chi {periodName}</h2>
      <div className="chips rp-periods no-print" role="group" aria-label="Kỳ báo cáo">
        {PRESETS.map(([id, label]) => (
          <button key={id} aria-pressed={preset === id} onClick={() => setPreset(id)}>
            {label}
          </button>
        ))}
      </div>
      {preset === 'custom' && (
        <div className="row wrap rp-custom no-print">
          <label className="field">
            <span>Từ tháng</span>
            <input type="month" value={custom.from} onChange={(e) => e.target.value && setCustom(fit(e.target.value, custom.to, 'from'))} />
          </label>
          <label className="field">
            <span>Đến tháng</span>
            <input type="month" value={custom.to} onChange={(e) => e.target.value && setCustom(fit(custom.from, e.target.value, 'to'))} />
          </label>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!r && loading && <p className="muted">Đang tải báo cáo…</p>}

      {r && data && (
        <>
          <div className="rp-meta">
            <span>
              <strong>{periodName[0].toUpperCase() + periodName.slice(1)}</strong>
              <span className="muted"> · so với {prevName}</span>
            </span>
            {currencies.length > 1 && (
              <div className="chips rp-cur no-print" role="group" aria-label="Đơn vị tiền">
                {canConvert && (
                  <button aria-pressed={view === ALL} onClick={() => setMode(ALL)}>
                    Quy đổi VND
                  </button>
                )}
                {currencies.map((c) => (
                  <button key={c} aria-pressed={view === c} onClick={() => setMode(c)}>
                    Chỉ {c}
                  </button>
                ))}
              </div>
            )}
          </div>

          <section className="card rp-kpis" aria-label="Tổng kỳ này" aria-busy={loading}>
            <div>
              <span className="muted">Thu</span>
              <strong className="pos">{fmt(r.cur.in)}</strong>
              <Change cur={r.cur.in} prev={r.prev.in} upIsGood />
            </div>
            <div>
              <span className="muted">Chi</span>
              <strong>{fmt(r.cur.out)}</strong>
              <Change cur={r.cur.out} prev={r.prev.out} upIsGood={false} />
            </div>
            <div>
              <span className="muted">Còn lại</span>
              <strong className={left < 0 ? 'neg' : 'pos'}>{fmt(left)}</strong>
              {(r.prev.in > 0 || r.prev.out > 0) && left !== prevLeft && (
                <span className={`rp-chg ${left > prevLeft ? 'pos' : 'neg'}`}>
                  {left > prevLeft ? '▲' : '▼'} {fmt(Math.abs(left - prevLeft))}
                </span>
              )}
            </div>
            <div>
              <span className="muted">Để dành được</span>
              <strong>{rate === null ? '—' : pct(rate)}</strong>
              {rate !== null && prevRate !== null && Math.round(rate * 100) !== Math.round(prevRate * 100) && (
                <span className={`rp-chg ${rate > prevRate ? 'pos' : 'neg'}`}>
                  {rate > prevRate ? '▲' : '▼'} {Math.abs(Math.round(rate * 100) - Math.round(prevRate * 100))} điểm
                </span>
              )}
            </div>
          </section>
          {view === ALL && (
            <p className="muted small-text rp-fx">
              Quy đổi theo giá mua chuyển khoản:{' '}
              {currencies
                .filter((c) => c !== 'VND')
                .map((c) => `1 ${c} = ${Math.round(data.fx.rates[c]).toLocaleString('vi-VN')} đ`)
                .join(' · ')}
              {data.fx.time ? ` (${when(data.fx.time)})` : ''}
            </p>
          )}

          <MonthChart series={r.series} fmt={fmt} picked={picked} onPick={setPicked} />

          {empty ? (
            <p className="muted">Chưa có khoản nào trong {periodName}.</p>
          ) : (
            <>
              {r.cats.length > 0 && (
                <section className="card" aria-labelledby="rp-cat-h">
                  <h2 id="rp-cat-h">Chi theo danh mục</h2>
                  <p className="muted small-text no-print">Bấm vào danh mục để xem từng khoản.</p>
                  <ul className="rp-cats">
                    {r.cats.map((c) => (
                      <li key={c.category}>
                        <button className="rp-cat" aria-expanded={openCat === c.category} onClick={() => openCategory(c.category)}>
                          <span>{c.category}</span>
                          <span className="bar" aria-hidden="true">
                            <i
                              style={{
                                width: `${Math.max(3, (c.total / r.cats[0].total) * 100)}%`,
                              }}
                            />
                          </span>
                          <span className="num">{fmt(c.total)}</span>
                          <span className="rp-cat-chg">
                            <Change cur={c.total} prev={c.prev} upIsGood={false} />
                          </span>
                        </button>
                        {openCat === c.category && (
                          <ul className="rp-items">
                            {!rows && <li className="muted">Đang tải…</li>}
                            {rows
                              ?.filter((x) => x.kind === 'out' && x.category === c.category && (view === ALL || x.currency === view))
                              .sort((a, b) => b.amount - a.amount)
                              .map((x, i) => (
                                <li key={i}>
                                  <span className="muted">{dm(x.date)}</span>
                                  <span className="rp-item-note">
                                    {x.note || '—'}
                                    {x.by_name ? <span className="muted"> · {x.by_name}</span> : null}
                                  </span>
                                  <span className="num">{money(x.amount, x.currency)}</span>
                                </li>
                              ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                  {r.gone.length > 0 && <p className="muted small-text">Kỳ trước có chi, kỳ này không: {r.gone.join(', ')}.</p>}
                </section>
              )}

              {r.cur.out > 0 && (
                <div className="rp-grid">
                  <section className="card" aria-labelledby="rp-fix-h">
                    <h2 id="rp-fix-h">Cố định và linh hoạt</h2>
                    <div className="rp-split" aria-hidden="true">
                      {r.fixed > 0 && <i className="rp-fixed" style={{flexGrow: r.fixed}} />}
                      {r.cur.out - r.fixed > 0 && <i className="rp-flex" style={{flexGrow: r.cur.out - r.fixed}} />}
                    </div>
                    <ul className="rp-legend">
                      <li>
                        <i className="rp-fixed" aria-hidden="true" />
                        Cố định <span className="num">{fmt(r.fixed)}</span> <span className="muted">({pct(r.fixed / r.cur.out)})</span>
                      </li>
                      <li>
                        <i className="rp-flex" aria-hidden="true" />
                        Linh hoạt <span className="num">{fmt(r.cur.out - r.fixed)}</span> <span className="muted">({pct(1 - r.fixed / r.cur.out)})</span>
                      </li>
                    </ul>
                    <p className="muted small-text">Cố định là các khoản tự tạo từ khoản định kỳ hằng tháng.</p>
                  </section>

                  {r.people.length > 0 && (
                    <section className="card" aria-labelledby="rp-ppl-h">
                      <h2 id="rp-ppl-h">Ai ghi chi</h2>
                      <ul className="rp-rows">
                        {r.people.map(([name, v]) => (
                          <li key={name}>
                            <span>{name}</span>
                            <span className="num">
                              {fmt(v)} <span className="muted">· {pct(v / r.cur.out)}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              )}

              {r.top.length > 0 && (
                <section className="card" aria-labelledby="rp-top-h">
                  <h2 id="rp-top-h">Khoản chi lớn nhất</h2>
                  <ol className="rp-rows">
                    {r.top.map((t) => (
                      <li key={t.id}>
                        <span>
                          <span className="muted">{dm(t.date)}</span> · {t.category}
                          {t.note ? <span className="muted"> · {t.note}</span> : null}
                        </span>
                        <span className="num">{money(t.amount, t.currency)}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </>
          )}

          <section className="card rp-actions no-print" aria-label="Xuất báo cáo">
            <div className="row wrap">
              <button className="btn btn-secondary small" onClick={download}>
                Tải CSV {periodName}
              </button>
              <button className="btn btn-secondary small" onClick={() => window.print()}>
                In / lưu PDF
              </button>
            </div>
            <p className="ok" role="status">
              {note}
            </p>
          </section>
        </>
      )}
    </div>
  );
}

/** Cột thu và chi theo tháng, đường "còn lại". Vẽ bằng HTML và một SVG không chữ để giữ nét trên mọi cỡ màn hình. */
function MonthChart({series, fmt, picked, onPick}: {series: {m: string; in: number; out: number; inPeriod: boolean}[]; fmt: (v: number) => string; picked: string | null; onPick: (m: string) => void}) {
  if (!series.some((s) => s.in || s.out)) return null;
  const lefts = series.map((s) => s.in - s.out);
  const hi = Math.max(1, ...series.map((s) => Math.max(s.in, s.out)), ...lefts);
  const lo = Math.min(0, ...lefts);
  const h = hi - lo;
  const y = (v: number) => ((hi - v) / h) * 100;
  const zero = y(0);
  const n = series.length;
  const step = n > 24 ? 3 : n > 12 ? 2 : 1;
  const sel = series.find((s) => s.m === picked) ?? [...series].reverse().find((s) => s.inPeriod && (s.in || s.out)) ?? series[n - 1];
  const pts = series.map((s, i) => `${((i + 0.5) / n) * 100},${y(s.in - s.out)}`).join(' ');

  return (
    <section className="card rp-chart-card" aria-labelledby="rp-chart-h">
      <div className="rp-chart-head">
        <h2 id="rp-chart-h">{n} tháng gần nhất</h2>
        <ul className="rp-legend rp-legend-inline" aria-hidden="true">
          <li>
            <i className="rp-in" />
            Thu
          </li>
          <li>
            <i className="rp-out" />
            Chi
          </li>
          <li>
            <i className="rp-line" />
            Còn lại
          </li>
        </ul>
      </div>
      <div className="rp-chart">
        <span className="rp-axis rp-axis-top" aria-hidden="true">
          {fmt(hi)}
        </span>
        <div className="rp-plot" role="group" aria-label="Thu và chi theo tháng">
          <span className="rp-zero" style={{top: `${zero}%`}} aria-hidden="true" />
          {series.map((s, i) => (
            <button
              key={s.m}
              className={`rp-col ${s.inPeriod ? '' : 'rp-dim'}`}
              aria-pressed={s.m === sel.m}
              aria-label={`Tháng ${mLabel(s.m)}: thu ${fmt(s.in)}, chi ${fmt(s.out)}, còn lại ${fmt(s.in - s.out)}`}
              onClick={() => onPick(s.m)}
            >
              <i className="rp-in" style={{top: `${y(s.in)}%`, bottom: `${100 - zero}%`}} />
              <i className="rp-out" style={{top: `${y(s.out)}%`, bottom: `${100 - zero}%`}} />
              <span className="rp-m" aria-hidden="true">
                {(n - 1 - i) % step === 0 ? Number(s.m.slice(5)) : ''}
              </span>
            </button>
          ))}
          <svg className="rp-line-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={pts} vectorEffect="non-scaling-stroke" />
          </svg>
          {series.map((s, i) => (
            <span
              key={s.m}
              className="rp-dot"
              style={{
                left: `${((i + 0.5) / n) * 100}%`,
                top: `${y(s.in - s.out)}%`,
              }}
              aria-hidden="true"
            />
          ))}
        </div>
      </div>
      <p className="rp-pick" aria-live="polite">
        <strong>Tháng {mLabel(sel.m)}</strong>
        <span>
          Thu <span className="num pos">{fmt(sel.in)}</span>
        </span>
        <span>
          Chi <span className="num">{fmt(sel.out)}</span>
        </span>
        <span>
          Còn lại <span className={`num ${sel.in - sel.out < 0 ? 'neg' : ''}`}>{fmt(sel.in - sel.out)}</span>
        </span>
      </p>
    </section>
  );
}
