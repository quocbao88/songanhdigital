import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {api, errText} from '../api';
import {CATS_IN, CATS_OUT, CURRENCIES, DIGITS, money, parseAmount, thisMonth, today} from '../moneyData';
import {PhotoPick, Thumb, Viewer, type PhotoFile} from '../photos';
import {compressImage, forgetPhoto, uploadFile} from '../shared';
import {Budgets, exportCsv, Rules, type Sum} from './MoneyExtras';
import {GoldBook} from './Gold';
import {Market} from './Market';
import {MoneyReport} from './MoneyReport';
import {VoiceTx} from './VoiceTx';
import {Icon} from '../icons';
import {IconLabel, MonthNav, Sheet, SubTabs} from '../ui';
import {QrPay} from './QrPay';

type Tx = {
  id: number;
  date: string;
  kind: 'in' | 'out';
  amount: number;
  currency: string;
  category: string;
  note: string;
  by_name: string | null;
};
type Photo = PhotoFile & {tx_id: number};

type Form = {
  id?: number;
  date: string;
  kind: 'in' | 'out';
  amount: string;
  currency: string;
  category: string;
  note: string;
  monthly: boolean;
};
const blank = (): Form => ({
  date: today(),
  kind: 'out',
  amount: '',
  currency: 'VND',
  category: CATS_OUT[0],
  note: '',
  monthly: false,
});
const MAX_RECEIPTS = 4;

export function Money() {
  const [month, setMonth] = useState(thisMonth);
  const [items, setItems] = useState<Tx[]>([]);
  const [summary, setSummary] = useState<Sum[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [form, setForm] = useState<Form>(blank);
  // Ảnh hóa đơn chọn trước khi lưu khoản mới.
  const [pending, setPending] = useState<{blob: Blob; url: string}[]>([]);
  const [busy, setBusy] = useState('');
  const [view, setView] = useState('');
  const [rulesV, setRulesV] = useState(0);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState<'book' | 'report' | 'gold' | 'market'>(() => {
    const t = sessionStorage.getItem('moneyTab');
    return t === 'report' || t === 'gold' || t === 'market' ? t : 'book';
  });

  const load = useCallback(async () => {
    try {
      const r = await api<{items: Tx[]; summary: Sum[]; photos: Photo[]}>(`/tx?month=${month}`);
      setItems(r.items);
      setSummary(r.summary);
      setPhotos(r.photos);
    } catch (e) {
      setError(errText(e));
    }
  }, [month]);
  useEffect(() => {
    if (tab === 'book') load();
  }, [load, tab]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const amount = parseAmount(form.amount, form.currency);
    if (!amount) return setError('Số tiền không hợp lệ');
    try {
      const b = {
        date: form.date,
        kind: form.kind,
        amount,
        currency: form.currency,
        category: form.category,
        note: form.note,
      };
      if (form.id) await api(`/tx/${form.id}`, {method: 'PUT', body: b});
      else {
        const {id} = await api<{id: number}>('/tx', {
          body: {...b, repeat_monthly: form.monthly},
        });
        if (form.monthly) setRulesV((v) => v + 1);
        if (pending.length) {
          setBusy('Đang tải ảnh hóa đơn…');
          for (const p of pending)
            await uploadFile(p.blob, `hoa-don-${Date.now()}.jpg`, {
              tx_id: id,
            });
          clearPending();
        }
      }
      setForm({...blank(), currency: form.currency, date: form.date});
      setSheet(false);
      if (form.date.slice(0, 7) !== month) setMonth(form.date.slice(0, 7));
      else await load();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy('');
    }
  };

  const clearPending = () => {
    pending.forEach((p) => URL.revokeObjectURL(p.url));
    setPending([]);
  };

  /** Ảnh hóa đơn: khoản đang sửa thì tải lên ngay, khoản mới thì giữ lại tới khi lưu. */
  const addReceipts = async (files: File[]) => {
    setError('');
    setBusy('Đang xử lý ảnh…');
    try {
      const room = MAX_RECEIPTS - (form.id ? photos.filter((p) => p.tx_id === form.id).length : pending.length);
      const blobs: Blob[] = [];
      for (const f of files.slice(0, Math.max(0, room))) blobs.push(await compressImage(f));
      if (form.id) {
        setBusy('Đang tải ảnh hóa đơn…');
        for (const b of blobs) await uploadFile(b, `hoa-don-${Date.now()}.jpg`, {tx_id: form.id});
        await load();
      } else setPending((p) => [...p, ...blobs.map((blob) => ({blob, url: URL.createObjectURL(blob)}))]);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy('');
    }
  };

  const removeReceipt = async (p: Photo) => {
    if (!confirm('Xóa ảnh hóa đơn này?')) return;
    try {
      await api(`/files/${p.id}`, {method: 'DELETE'});
      forgetPhoto(p.id);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const download = async (whole: boolean) => {
    setError('');
    setNote('');
    const y = month.slice(0, 4);
    const [from, to, file] = whole ? [`${y}-01-01`, `${y}-12-31`, `thu-chi-${y}.csv`] : [`${month}-01`, `${month}-31`, `thu-chi-${month}.csv`];
    try {
      const n = await exportCsv(from, to, file);
      setNote(n ? `Đã xuất ${n} khoản ra ${file}.` : 'Không có khoản nào để xuất.');
    } catch (e) {
      setError(errText(e));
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
    clearPending();
    setForm({
      id: t.id,
      date: t.date,
      kind: t.kind,
      amount: (t.amount / 10 ** d).toLocaleString('vi-VN', {
        maximumFractionDigits: d,
      }),
      currency: t.currency,
      category: t.category,
      note: t.note,
      monthly: false,
    });
    setSheet(true);
  };

  const openNew = () => {
    clearPending();
    setError('');
    setForm({...blank(), currency: form.id ? 'VND' : form.currency, date: month === thisMonth() ? today() : `${month}-01`});
    setSheet(true);
  };
  const closeSheet = () => {
    clearPending();
    setForm(blank());
    setSheet(false);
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
  const receipts = form.id ? photos.filter((p) => p.tx_id === form.id) : [];
  const receiptCount = form.id ? receipts.length : pending.length;
  const photoCount = (id: number) => photos.filter((p) => p.tx_id === id).length;

  return (
    <>
      <div className="section-head page-head-row">
        <h1 className="page-title">Thu chi</h1>
        {(tab === 'book' || tab === 'report') && <MonthNav value={month} onChange={setMonth} />}
      </div>
      <SubTabs
        className="money-tabs no-print"
        label="Xem"
        tabs={
          [
            ['book', 'Sổ'],
            ['report', 'Báo cáo'],
            ['gold', 'Sổ vàng'],
            ['market', 'Thị trường'],
          ] as const
        }
        value={tab}
        onChange={(id) => {
          setTab(id);
          sessionStorage.setItem('moneyTab', id);
        }}
      />
      {tab === 'market' ? (
        <Market />
      ) : tab === 'gold' ? (
        <GoldBook />
      ) : tab === 'report' ? (
        <MoneyReport month={month} />
      ) : (
        <>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          {totals.length === 0 && (
            <section className="card empty-card">
              <span className="empty-ico" aria-hidden="true">
                <Icon name="money" size={26} />
              </span>
              <p>
                <strong>Tháng này chưa có khoản nào.</strong>
                <br />
                <span className="muted">Ghi khoản đầu tiên bằng nút bên dưới, hoặc nói/gõ nhanh một câu.</span>
              </p>
            </section>
          )}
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
                        <i
                          style={{
                            width: `${Math.max(3, (c.total / t.out) * 100)}%`,
                          }}
                        />
                      </span>
                      <span className="num">{money(c.total, cur)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="money-actions">
            <button className="btn btn-primary" onClick={openNew}>
              <IconLabel icon="plus">Ghi khoản</IconLabel>
            </button>
            <QrPay />
          </div>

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
                          {photoCount(t.id) > 0 && <span aria-label={`${photoCount(t.id)} ảnh hóa đơn`}> · <Icon name="receipt" size={14} className="inline-ico" />{photoCount(t.id) > 1 ? photoCount(t.id) : ''}</span>}
                        </span>
                      </span>
                      <span className={`num ${t.kind === 'in' ? 'pos' : ''}`}>
                        {t.kind === 'in' ? '+' : '−'}
                        {money(t.amount, t.currency)}
                      </span>
                    </button>
                    <button className="icon-btn" aria-label={`Xóa ${t.category} ngày ${t.date}`} onClick={() => remove(t)}>
                      <Icon name="trash" size={20} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <VoiceTx
            onSaved={(dates) => {
              const m = dates[dates.length - 1].slice(0, 7);
              if (m !== month) setMonth(m);
              else load();
            }}
          />

          <Budgets summary={summary} />

          <Rules version={rulesV} />

          <section className="card export" aria-labelledby="export-h">
            <div>
              <h2 id="export-h">Xuất ra bảng tính</h2>
              <p className="muted small-text">File CSV mở được bằng Excel, Google Sheets, Numbers.</p>
            </div>
            <div className="row wrap">
              <button className="btn btn-secondary small" onClick={() => download(false)}>
                <Icon name="download" size={18} />
                Tháng {month.slice(5)}/{month.slice(0, 4)}
              </button>
              <button className="btn btn-secondary small" onClick={() => download(true)}>
                Cả năm {month.slice(0, 4)}
              </button>
            </div>
            <p className="ok" role="status">
              {note}
            </p>
          </section>
          <Sheet open={sheet} onClose={closeSheet} title={form.id ? 'Sửa khoản' : 'Thêm khoản'}>
            <form className="tx-form stack" onSubmit={submit}>
              <div className="seg" role="group" aria-label="Loại">
                {(['out', 'in'] as const).map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={form.kind === k}
                    onClick={() =>
                      setForm({
                        ...form,
                        kind: k,
                        category: (k === 'out' ? CATS_OUT : CATS_IN)[0],
                      })
                    }
                  >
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
              {!form.id && (
                <label className="check">
                  <input type="checkbox" checked={form.monthly} onChange={(e) => setForm({...form, monthly: e.target.checked})} />
                  <span>Lặp lại hằng tháng vào ngày {Number(form.date.slice(8)) || ''}</span>
                </label>
              )}
              <div className="receipts">
                <div className="row wrap">
                  <PhotoPick label={<IconLabel icon="camera">Chụp hóa đơn</IconLabel>} capture onPick={addReceipts} disabled={!!busy || receiptCount >= MAX_RECEIPTS} />
                  <PhotoPick label={<IconLabel icon="image">Chọn ảnh</IconLabel>} onPick={addReceipts} disabled={!!busy || receiptCount >= MAX_RECEIPTS} />
                  {busy && (
                    <span className="muted small-text" role="status">
                      {busy}
                    </span>
                  )}
                </div>
                {receiptCount > 0 && (
                  <div className="thumbs">
                    {receipts.map((p) => (
                      <Thumb key={p.id} photo={p} onOpen={setView} onDelete={() => removeReceipt(p)} />
                    ))}
                    {pending.map((p, i) => (
                      <span className="thumb" key={p.url}>
                        <button type="button" className="thumb-img" onClick={() => setView(p.url)} aria-label="Xem ảnh lớn">
                          <img src={p.url} alt="" />
                        </button>
                        <button
                          type="button"
                          className="thumb-x"
                          aria-label="Bỏ ảnh này"
                          onClick={() => {
                            URL.revokeObjectURL(p.url);
                            setPending(pending.filter((_, j) => j !== i));
                          }}
                        >
                          <Icon name="x" size={18} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <div className="row end sheet-actions">
                {form.id && (
                  <button
                    type="button"
                    className="btn btn-plain"
                    onClick={closeSheet}
                  >
                    Hủy sửa
                  </button>
                )}
                <button className="btn btn-primary" disabled={!!busy}>
                  {form.id ? 'Lưu thay đổi' : 'Thêm'}
                </button>
              </div>
            </form>
          </Sheet>
          <Viewer url={view} onClose={() => setView('')} alt="Ảnh hóa đơn" />
        </>
      )}
    </>
  );
}
