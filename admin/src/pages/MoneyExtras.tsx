/** Phần thêm của trang Thu chi: ngân sách theo danh mục, khoản định kỳ, xuất CSV. */
import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {api, errText} from '../api';
import {CATS_OUT, CURRENCIES, DIGITS, money, parseAmount} from '../moneyData';
import type {Scope} from '../shared';

export type Sum = {currency: string; kind: 'in' | 'out'; category: string; total: number};
type Budget = {category: string; currency: string; amount: number};
type Rule = {id: number; kind: 'in' | 'out'; amount: number; currency: string; category: string; note: string; day: number; active: number};

const plain = (minor: number, cur: string) => {
  const d = DIGITS[cur] ?? 0;
  return (minor / 10 ** d).toLocaleString('vi-VN', {maximumFractionDigits: d});
};

/** Ngân sách chi mỗi tháng theo danh mục, so với số đã chi trong tháng đang xem. */
export function Budgets({space, summary}: {space: Scope; summary: Sum[]}) {
  const [list, setList] = useState<Budget[]>([]);
  const [editing, setEditing] = useState(false);
  const [cur, setCur] = useState('VND');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setList((await api<{budgets: Budget[]}>(`/budgets?space=${space}`)).budgets);
    } catch (e) {
      setError(errText(e));
    }
  }, [space]);
  useEffect(() => {
    load();
  }, [load]);

  const open = (c = cur) => {
    setCur(c);
    setDraft(Object.fromEntries(CATS_OUT.map((cat) => [cat, plainOf(cat, c)])));
    setEditing(true);
  };
  const plainOf = (cat: string, c: string) => {
    const b = list.find((x) => x.category === cat && x.currency === c);
    return b ? plain(b.amount, c) : '';
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      for (const cat of CATS_OUT) {
        const raw = (draft[cat] ?? '').trim();
        if (raw === plainOf(cat, cur)) continue;
        const amount = raw ? parseAmount(raw, cur) : 0;
        if (amount === null) throw new Error(`Số tiền cho “${cat}” không hợp lệ`);
        await api('/budgets', {method: 'PUT', body: {space, category: cat, currency: cur, amount}});
      }
      setEditing(false);
      await load();
    } catch (err) {
      setError(errText(err));
    }
  };

  const spent = (b: Budget) => summary.find((s) => s.kind === 'out' && s.category === b.category && s.currency === b.currency)?.total ?? 0;

  return (
    <section className="card budgets" aria-labelledby="budget-h">
      <div className="section-head flat">
        <h2 id="budget-h">Ngân sách tháng</h2>
        {!editing && (
          <button className="btn btn-plain small" onClick={() => open()}>
            {list.length ? 'Sửa' : 'Đặt ngân sách'}
          </button>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!editing && !list.length && <p className="muted">Đặt mức chi tối đa mỗi tháng cho từng danh mục, ứng dụng sẽ báo khi sắp vượt.</p>}
      {!editing && list.length > 0 && (
        <ul className="budget-list">
          {[...list].sort((a, b) => spent(b) / b.amount - spent(a) / a.amount).map((b) => {
            const s = spent(b);
            const pct = Math.round((s / b.amount) * 100);
            const state = pct >= 100 ? 'over' : pct >= 80 ? 'warn' : 'ok';
            return (
              <li key={`${b.category}-${b.currency}`} className={`budget is-${state}`}>
                <div className="budget-top">
                  <span>{b.category}</span>
                  <span className="num">
                    {money(s, b.currency)} / {money(b.amount, b.currency)}
                  </span>
                </div>
                <span className="bar" role="progressbar" aria-label={`${b.category}: đã chi ${pct}% ngân sách`} aria-valuenow={Math.min(pct, 100)} aria-valuemin={0} aria-valuemax={100}>
                  <i style={{width: `${Math.min(100, Math.max(2, pct))}%`}} />
                </span>
                <span className="budget-left small-text">
                  {state === 'over' ? `Vượt ${money(s - b.amount, b.currency)}` : `Còn ${money(b.amount - s, b.currency)}`}
                  {state === 'warn' && ' · sắp hết'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <form onSubmit={save} className="budget-form">
          <label className="field inline">
            <span>Đơn vị</span>
            <select value={cur} onChange={(e) => open(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="grid2">
            {CATS_OUT.map((cat) => (
              <label key={cat} className="field">
                <span>{cat}</span>
                <input inputMode="decimal" value={draft[cat] ?? ''} onChange={(e) => setDraft({...draft, [cat]: e.target.value})} placeholder="Không giới hạn" />
              </label>
            ))}
          </div>
          <div className="row end">
            <button type="button" className="btn btn-plain" onClick={() => setEditing(false)}>
              Hủy
            </button>
            <button className="btn btn-primary">Lưu ngân sách</button>
          </div>
        </form>
      )}
    </section>
  );
}

/** Các khoản tự ghi mỗi tháng (lương, tiền nhà, học phí…). */
export function Rules({space, version}: {space: Scope; version: number}) {
  const [rules, setRules] = useState<Rule[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      setRules((await api<{rules: Rule[]}>(`/tx-rules?space=${space}`)).rules);
    } catch (e) {
      setError(errText(e));
    }
  }, [space]);
  useEffect(() => {
    load();
  }, [load, version]);

  const run = async (fn: () => Promise<unknown>) => {
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  if (!rules.length && !error) return null;
  return (
    <section className="card rules" aria-labelledby="rules-h">
      <h2 id="rules-h">Khoản định kỳ</h2>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ul className="tx-list">
        {rules.map((r) => (
          <li key={r.id} className={r.active ? '' : 'is-paused'}>
            <span className="tx-open static">
              <span className="tx-main">
                <strong>{r.category}</strong>
                <span className="muted">
                  Ngày {r.day} hằng tháng{r.note ? ` · ${r.note}` : ''}
                  {!r.active && ' · đang tạm dừng'}
                </span>
              </span>
              <span className={`num ${r.kind === 'in' ? 'pos' : ''}`}>
                {r.kind === 'in' ? '+' : '−'}
                {money(r.amount, r.currency)}
              </span>
            </span>
            <button className="btn btn-plain small" onClick={() => run(() => api(`/tx-rules/${r.id}`, {method: 'PUT', body: {active: !r.active}}))}>
              {r.active ? 'Tạm dừng' : 'Tiếp tục'}
            </button>
            <button
              className="icon-btn"
              aria-label={`Xóa khoản định kỳ ${r.category}`}
              onClick={() => confirm(`Ngừng ghi “${r.category}” hằng tháng? Các khoản đã ghi vẫn giữ nguyên.`) && run(() => api(`/tx-rules/${r.id}`, {method: 'DELETE'}))}
            >
              🗑
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Row = {date: string; kind: 'in' | 'out'; amount: number; currency: string; category: string; note: string; by_name: string | null};

/** Ô CSV an toàn: bọc ngoặc kép, chặn công thức khi mở bằng Excel. */
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

export async function exportCsv(space: Scope, from: string, to: string, file: string) {
  const {items} = await api<{items: Row[]}>(`/tx/export?space=${space}&from=${from}&to=${to}`);
  const head = ['Ngày', 'Loại', 'Số tiền', 'Đơn vị', 'Danh mục', 'Ghi chú', 'Người ghi'];
  const lines = items.map((r) => {
    const d = DIGITS[r.currency] ?? 0;
    return [r.date, r.kind === 'in' ? 'Thu' : 'Chi', (r.amount / 10 ** d).toFixed(d), r.currency, r.category, r.note, r.by_name ?? ''].map(cell).join(',');
  });
  const blob = new Blob(['﻿', [head.map(cell).join(','), ...lines].join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return items.length;
}
