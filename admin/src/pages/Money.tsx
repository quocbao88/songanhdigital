import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {api, errText} from '../api';
import {CATS_IN, CATS_OUT, CURRENCIES, DIGITS, money, parseAmount, thisMonth, today} from '../moneyData';
import {SpaceSwitch, useSpace} from '../shared';
import {VoiceTx} from './VoiceTx';

type Tx = {id: number; date: string; kind: 'in' | 'out'; amount: number; currency: string; category: string; note: string; by_name: string | null};
type Sum = {currency: string; kind: 'in' | 'out'; category: string; total: number};

type Form = {id?: number; date: string; kind: 'in' | 'out'; amount: string; currency: string; category: string; note: string};
const blank = (): Form => ({date: today(), kind: 'out', amount: '', currency: 'VND', category: CATS_OUT[0], note: ''});

export function Money() {
  const [space, setSpace] = useSpace();
  const [month, setMonth] = useState(thisMonth);
  const [items, setItems] = useState<Tx[]>([]);
  const [summary, setSummary] = useState<Sum[]>([]);
  const [form, setForm] = useState<Form>(blank);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await api<{items: Tx[]; summary: Sum[]}>(`/tx?month=${month}&space=${space}`);
      setItems(r.items);
      setSummary(r.summary);
    } catch (e) {
      setError(errText(e));
    }
  }, [month, space]);
  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const amount = parseAmount(form.amount, form.currency);
    if (!amount) return setError('Số tiền không hợp lệ');
    try {
      const b = {date: form.date, kind: form.kind, amount, currency: form.currency, category: form.category, note: form.note};
      if (form.id) await api(`/tx/${form.id}`, {method: 'PUT', body: b});
      else await api('/tx', {body: {...b, space}});
      setForm({...blank(), currency: form.currency, date: form.date});
      if (form.date.slice(0, 7) !== month) setMonth(form.date.slice(0, 7));
      else await load();
    } catch (err) {
      setError(errText(err));
    }
  };

  const remove = async (t: Tx) => {
    if (!confirm(`Xóa khoản "${t.category} ${money(t.amount, t.currency)}"?`)) return;
    try {
      await api(`/tx/${t.id}`, {method: 'DELETE'});
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const edit = (t: Tx) => {
    const d = DIGITS[t.currency] ?? 0;
    setForm({id: t.id, date: t.date, kind: t.kind, amount: (t.amount / 10 ** d).toLocaleString('vi-VN', {maximumFractionDigits: d}), currency: t.currency, category: t.category, note: t.note});
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  // Tổng theo đơn vị tiền
  const totals = useMemo(() => {
    const m = new Map<string, {in: number; out: number; cats: {category: string; total: number}[]}>();
    for (const s of summary) {
      const t = m.get(s.currency) ?? {in: 0, out: 0, cats: []};
      t[s.kind] += s.total;
      if (s.kind === 'out') t.cats.push({category: s.category, total: s.total});
      m.set(s.currency, t);
    }
    return [...m.entries()];
  }, [summary]);

  const cats = form.kind === 'out' ? CATS_OUT : CATS_IN;

  return (
    <>
      <div className="section-head">
        <h1 className="page-title">Thu chi</h1>
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Chọn tháng" />
      </div>
      <SpaceSwitch space={space} onChange={setSpace} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {totals.length === 0 && <p className="muted">Tháng này chưa có khoản nào.</p>}
      {totals.map(([cur, t]) => (
        <section key={cur} className="card">
          <div className="stats">
            <div>
              <span className="muted">Thu</span>
              <strong className="pos">{money(t.in, cur)}</strong>
            </div>
            <div>
              <span className="muted">Chi</span>
              <strong>{money(t.out, cur)}</strong>
            </div>
            <div>
              <span className="muted">Còn lại</span>
              <strong className={t.in - t.out < 0 ? 'neg' : 'pos'}>{money(t.in - t.out, cur)}</strong>
            </div>
          </div>
          {t.cats.length > 0 && (
            <ul className="bars" aria-label={`Chi theo danh mục (${cur})`}>
              {t.cats.map((c) => (
                <li key={c.category}>
                  <span>{c.category}</span>
                  <span className="bar">
                    <i style={{width: `${Math.max(3, (c.total / t.out) * 100)}%`}} />
                  </span>
                  <span className="num">{money(c.total, cur)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <VoiceTx
        space={space}
        onSaved={(dates) => {
          const m = dates[dates.length - 1].slice(0, 7);
          if (m !== month) setMonth(m);
          else load();
        }}
      />

      <form className="card tx-form" onSubmit={submit}>
        <h2>{form.id ? 'Sửa khoản' : 'Thêm khoản'}</h2>
        <div className="seg" role="group" aria-label="Loại">
          {(['out', 'in'] as const).map((k) => (
            <button type="button" key={k} aria-pressed={form.kind === k} onClick={() => setForm({...form, kind: k, category: (k === 'out' ? CATS_OUT : CATS_IN)[0]})}>
              {k === 'out' ? 'Chi' : 'Thu'}
            </button>
          ))}
        </div>
        <div className="grid2">
          <label className="field">
            <span>Số tiền</span>
            <input inputMode="decimal" value={form.amount} onChange={(e) => setForm({...form, amount: e.target.value})} placeholder={form.currency === 'VND' ? '150.000' : '12,50'} required />
          </label>
          <label className="field">
            <span>Đơn vị</span>
            <select value={form.currency} onChange={(e) => setForm({...form, currency: e.target.value})}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Danh mục</span>
            <select value={form.category} onChange={(e) => setForm({...form, category: e.target.value})}>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Ngày</span>
            <input type="date" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})} required />
          </label>
        </div>
        <label className="field">
          <span>Ghi chú</span>
          <input value={form.note} onChange={(e) => setForm({...form, note: e.target.value})} maxLength={300} placeholder="Không bắt buộc" />
        </label>
        <div className="row end">
          {form.id && (
            <button type="button" className="btn btn-plain" onClick={() => setForm(blank())}>
              Hủy sửa
            </button>
          )}
          <button className="btn btn-primary">{form.id ? 'Lưu thay đổi' : 'Thêm'}</button>
        </div>
      </form>

      {items.length > 0 && (
        <section className="card">
          <h2>Các khoản trong tháng</h2>
          <ul className="tx-list">
            {items.map((t) => (
              <li key={t.id}>
                <button className="tx-open" onClick={() => edit(t)} aria-label={`Sửa ${t.category} ngày ${t.date}`}>
                  <span className="tx-main">
                    <strong>{t.category}</strong>
                    <span className="muted">
                      {t.date.split('-').reverse().join('/')}
                      {t.note ? ` · ${t.note}` : ''}
                      {t.by_name ? ` · ${t.by_name}` : ''}
                    </span>
                  </span>
                  <span className={`num ${t.kind === 'in' ? 'pos' : ''}`}>
                    {t.kind === 'in' ? '+' : '−'}
                    {money(t.amount, t.currency)}
                  </span>
                </button>
                <button className="icon-btn" aria-label={`Xóa ${t.category} ngày ${t.date}`} onClick={() => remove(t)}>
                  🗑
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
