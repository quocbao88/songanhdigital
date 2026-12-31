/** Sổ vàng: các lần tích lũy vàng/bạc, giá trị theo giá hiện tại, bán, nhập từ Excel (file xuất của app Tích Chỉ), xuất CSV. */
import {useCallback, useMemo, useState, type FormEvent} from 'react';
import {api, errText} from '../api';
import {useAutoRefresh} from '../auto';
import {BRANDS, METAL_NAME, QTY, UNIT_TO_CHI, norm, type Metal} from '../goldData';
import {money, parseAmount, today} from '../moneyData';
import {PhotoPick, Thumb, Viewer, type PhotoFile} from '../photos';
import {compressImage, forgetPhoto, uploadFile} from '../shared';
import {cellDate, cellNumber, readXlsx, type Cell} from '../xlsx';
import {Icon} from '../icons';
import {IconLabel} from '../ui';

export type Lot = {id: number; metal: Metal; brand: string; date: string; qty: number; price: number; note: string; sold_date: string | null; sold_price: number | null; by_name: string | null};
type Photo = PhotoFile & {gold_id: number};
type Price = {buy: number; sell: number};
export type GoldData = {
  lots: Lot[];
  photos: Photo[];
  prices: Record<string, Price>;
  time: string | null;
  source: string | null;
  url: string | null;
  stale: boolean;
  silver: {price: number; date: string} | null;
};
type NewLot = Omit<Lot, 'id' | 'by_name' | 'qty'> & {qty: number};

const MAX_PHOTOS = 4;

/* ---------------- Định dạng ---------------- */

export const tr = (v: number) => `${(v / 1e6).toLocaleString('vi-VN', {maximumFractionDigits: 2})} tr đ`;
const k = (v: number) => `${(v / 1000).toLocaleString('vi-VN', {maximumFractionDigits: 0})}k`;
export const chi = (q: number) => `${(q / QTY).toLocaleString('vi-VN', {maximumFractionDigits: 3})} chỉ`;
const dmy = (d: string) => d.split('-').reverse().join('/');
const when = (t: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(t);
  return m ? `${m[4]}:${m[5]} ${m[3]}/${m[2]}/${m[1]}` : t;
};
const plainVnd = (v: number) => v.toLocaleString('vi-VN');
const amount = (q: number, price: number) => Math.round((q / QTY) * price);

/** Giá cửa hàng mua lại hôm nay (đồng/chỉ): giá trị hiện tại tính theo giá này. */
export function buyNow(d: Pick<GoldData, 'prices' | 'silver'>, l: Pick<Lot, 'metal' | 'brand'>) {
  if (l.metal === 'silver') return d.silver?.price ?? null;
  const key = Object.keys(d.prices).find((b) => norm(b) === norm(l.brand));
  return key ? d.prices[key].buy : null;
}

/** Tổng của một loại (vàng hoặc bạc): chi phí, giá trị hiện tại, số lượng, số lần, lãi/lỗ, số lần chưa có giá. */
export function summary(d: GoldData, metal: Metal) {
  const open = d.lots.filter((l) => l.metal === metal && !l.sold_date);
  let cost = 0;
  let value = 0;
  let qty = 0;
  let unpriced = 0;
  for (const l of open) {
    const c = amount(l.qty, l.price);
    const p = buyNow(d, l);
    cost += c;
    qty += l.qty;
    if (p === null) unpriced++;
    value += p === null ? c : amount(l.qty, p);
  }
  const sold = d.lots.filter((l) => l.metal === metal && l.sold_date);
  const realized = sold.reduce((s, l) => s + amount(l.qty, l.sold_price ?? 0) - amount(l.qty, l.price), 0);
  return {open, sold, cost, value, qty, count: open.length, gain: value - cost, unpriced, realized};
}

/* ---------------- Nhập từ Excel ---------------- */

const headIdx = (head: Cell[], ...names: string[]) => head.findIndex((h) => names.includes(norm(String(h))));

/** Đọc file Excel của app Tích Chỉ: sheet "Sổ Vàng" (đang giữ) và "Lịch Sử Bán" (đã bán). */
async function parseTichChi(file: File) {
  const sheets = await readXlsx(file);
  const lots: NewLot[] = [];
  const problems: string[] = [];
  for (const s of sheets) {
    const hi = s.rows.findIndex((r) => r.some((c) => norm(String(c)) === 'thương hiệu'));
    if (hi < 0) continue;
    const h = s.rows[hi];
    const col = {
      metal: headIdx(h, 'lưu trữ', 'loại'),
      brand: headIdx(h, 'thương hiệu'),
      unit: headIdx(h, 'đơn vị'),
      qty: headIdx(h, 'số lượng'),
      date: headIdx(h, 'ngày', 'ngày mua'),
      price: headIdx(h, 'giá', 'giá mua', 'đơn giá'),
      soldDate: headIdx(h, 'ngày bán'),
      soldPrice: headIdx(h, 'giá bán'),
      note: headIdx(h, 'ghi chú'),
    };
    if (col.qty < 0 || col.date < 0 || col.price < 0) continue;
    s.rows.slice(hi + 1).forEach((r, i) => {
      if (r.every((c) => String(c).trim() === '')) return;
      const at = `${s.name}, dòng ${hi + i + 2}`;
      const unit = norm(String(r[col.unit] ?? 'chỉ')) || 'chỉ';
      const f = UNIT_TO_CHI[unit];
      const q = cellNumber(r[col.qty]);
      const p = cellNumber(r[col.price]);
      const date = cellDate(r[col.date]);
      const sold_date = col.soldDate >= 0 ? cellDate(r[col.soldDate]) : null;
      const sp = col.soldPrice >= 0 ? cellNumber(r[col.soldPrice]) : null;
      if (!f) return problems.push(`${at}: không hiểu đơn vị "${r[col.unit]}"`);
      if (!q || q <= 0 || p === null || p < 0 || !date) return problems.push(`${at}: thiếu số lượng, giá hoặc ngày`);
      const brand = String(r[col.brand] ?? '').trim() || 'Vàng khác';
      lots.push({
        metal: norm(String(r[col.metal] ?? '')).startsWith('bạc') || norm(brand).startsWith('bạc') ? 'silver' : 'gold',
        brand,
        date,
        qty: q * f,
        price: Math.round(p / f),
        note: String(r[col.note] ?? '').trim(),
        sold_date,
        sold_price: sold_date && sp !== null ? Math.round(sp / f) : null,
      });
    });
  }
  if (!lots.length && !problems.length) throw new Error('Không thấy bảng Sổ vàng trong file (cần cột Thương Hiệu, Ngày, Số Lượng, Giá).');
  return {lots, problems};
}

/* ---------------- Xuất CSV ---------------- */

const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
function exportCsv(lots: Lot[]) {
  const head = ['Loại', 'Thương hiệu', 'Ngày mua', 'Số lượng (chỉ)', 'Giá mua (đ/chỉ)', 'Thành tiền', 'Ngày bán', 'Giá bán (đ/chỉ)', 'Ghi chú', 'Người ghi'];
  const lines = lots.map((l) =>
    [METAL_NAME[l.metal], l.brand, l.date, String(l.qty / QTY), String(l.price), String(amount(l.qty, l.price)), l.sold_date ?? '', l.sold_price === null ? '' : String(l.sold_price), l.note, l.by_name ?? '']
      .map(cell)
      .join(','),
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿', [head.map(cell).join(','), ...lines].join('\r\n')], {type: 'text/csv;charset=utf-8'}));
  a.download = `so-vang-${today()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/* ---------------- Màn hình ---------------- */

type Form = {id?: number; metal: Metal; brand: string; date: string; qty: string; price: string; note: string};
const blank = (metal: Metal): Form => ({metal, brand: metal === 'gold' ? BRANDS[0].name : 'Bạc', date: today(), qty: '', price: '', note: ''});
type Sell = {qty: string; price: string; date: string};

export function GoldBook() {
  const [d, setD] = useState<GoldData | null>(null);
  const [metal, setMetal] = useState<Metal>('gold');
  const [form, setForm] = useState<Form | null>(null);
  const [sell, setSell] = useState<Sell | null>(null);
  const [pending, setPending] = useState<{blob: Blob; url: string}[]>([]);
  const [imp, setImp] = useState<{name: string; lots: NewLot[]; problems: string[]} | null>(null);
  const [silverDraft, setSilverDraft] = useState('');
  const [view, setView] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async (fresh = false) => {
    try {
      setD(await api<GoldData>(`/gold${fresh ? '?fresh=1' : ''}`));
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useAutoRefresh(load);

  const s = useMemo(() => (d ? summary(d, metal) : null), [d, metal]);
  const brands = useMemo(() => {
    const list = BRANDS.filter((b) => b.metal === (form?.metal ?? metal)).map((b) => b.name);
    for (const l of d?.lots ?? []) if (l.metal === (form?.metal ?? metal) && !list.some((b) => norm(b) === norm(l.brand))) list.push(l.brand);
    return list;
  }, [d, form?.metal, metal]);

  const run = async (label: string, fn: () => Promise<void>) => {
    setError('');
    setNote('');
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy('');
    }
  };

  const clearPending = () => {
    pending.forEach((p) => URL.revokeObjectURL(p.url));
    setPending([]);
  };
  const close = () => {
    clearPending();
    setForm(null);
    setSell(null);
  };
  const openNew = () => {
    clearPending();
    setSell(null);
    setForm(blank(metal));
    requestAnimationFrame(() => document.getElementById('gold-form')?.scrollIntoView({behavior: 'smooth', block: 'start'}));
  };
  const openEdit = (l: Lot) => {
    clearPending();
    setSell(null);
    setForm({id: l.id, metal: l.metal, brand: l.brand, date: l.date, qty: (l.qty / QTY).toLocaleString('vi-VN', {maximumFractionDigits: 3}), price: plainVnd(l.price), note: l.note});
    requestAnimationFrame(() => document.getElementById('gold-form')?.scrollIntoView({behavior: 'smooth', block: 'start'}));
  };

  const qtyOf = (v: string) => {
    const n = Number(v.replace(/\s/g, '').replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const priceNow = (f: Pick<Form, 'metal' | 'brand'>, side: 'buy' | 'sell') => {
    if (!d) return null;
    if (f.metal === 'silver') return d.silver?.price ?? null;
    const key = Object.keys(d.prices).find((b) => norm(b) === norm(f.brand));
    return key ? d.prices[key][side] || d.prices[key].buy : null;
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const qty = qtyOf(form.qty);
    const price = parseAmount(form.price, 'VND');
    if (!qty) return setError('Số lượng không hợp lệ');
    if (price === null) return setError('Đơn giá không hợp lệ');
    const lot = d?.lots.find((l) => l.id === form.id);
    const b = {metal: form.metal, brand: form.brand, date: form.date, qty, price, note: form.note, sold_date: lot?.sold_date ?? null, sold_price: lot?.sold_price ?? null};
    run('Đang lưu…', async () => {
      if (form.id) await api(`/gold/${form.id}`, {method: 'PUT', body: b});
      else {
        const {id} = await api<{id: number}>('/gold', {body: b});
        for (const p of pending) await uploadFile(p.blob, `vang-${Date.now()}.jpg`, {gold_id: id});
      }
      setMetal(form.metal);
      await load();
      close();
    });
  };

  const remove = (l: Lot) => {
    if (!confirm(`Xóa lần tích lũy ${chi(l.qty)} ${l.brand} ngày ${dmy(l.date)}? Ảnh đính kèm cũng bị xóa.`)) return;
    run('Đang xóa…', async () => {
      await api(`/gold/${l.id}`, {method: 'DELETE'});
      await load();
      close();
    });
  };

  const confirmSell = (l: Lot) => {
    if (!sell) return;
    const qty = qtyOf(sell.qty);
    const price = parseAmount(sell.price, 'VND');
    if (!qty || qty * QTY > l.qty + 0.5) return setError(`Số lượng bán từ 0,001 đến ${chi(l.qty)}`);
    if (price === null) return setError('Giá bán không hợp lệ');
    run('Đang ghi bán…', async () => {
      await api(`/gold/${l.id}/sell`, {body: {qty, price, date: sell.date}});
      await load();
      close();
    });
  };

  const unsell = (l: Lot) =>
    run('Đang hủy bán…', async () => {
      await api(`/gold/${l.id}/unsell`, {body: {}});
      await load();
      close();
    });

  const addPhotos = (files: File[]) =>
    run('Đang xử lý ảnh…', async () => {
      const have = form?.id ? (d?.photos.filter((p) => p.gold_id === form.id).length ?? 0) : pending.length;
      const blobs: Blob[] = [];
      for (const f of files.slice(0, Math.max(0, MAX_PHOTOS - have))) blobs.push(await compressImage(f));
      if (form?.id) {
        for (const b of blobs) await uploadFile(b, `vang-${Date.now()}.jpg`, {gold_id: form.id});
        await load();
      } else setPending((p) => [...p, ...blobs.map((blob) => ({blob, url: URL.createObjectURL(blob)}))]);
    });

  const removePhoto = (p: Photo) => {
    if (!confirm('Xóa ảnh này?')) return;
    run('Đang xóa ảnh…', async () => {
      await api(`/files/${p.id}`, {method: 'DELETE'});
      forgetPhoto(p.id);
      await load();
    });
  };

  const pickImport = (f: File | undefined) => {
    if (!f) return;
    run('Đang đọc file…', async () => {
      const r = await parseTichChi(f);
      setImp({name: f.name, ...r});
    });
  };
  const doImport = () => {
    if (!imp) return;
    run('Đang nhập…', async () => {
      const r = await api<{added: number; skipped: number}>('/gold/import', {body: {lots: imp.lots}});
      setImp(null);
      await load();
      setNote(`Đã nhập ${r.added} dòng${r.skipped ? `, bỏ qua ${r.skipped} dòng đã có sẵn` : ''}.`);
    });
  };

  const saveSilver = (e: FormEvent) => {
    e.preventDefault();
    const price = silverDraft.trim() ? parseAmount(silverDraft, 'VND') : 0;
    if (price === null) return setError('Giá bạc không hợp lệ');
    run('Đang lưu giá bạc…', async () => {
      await api('/gold/silver-price', {method: 'PUT', body: {price}});
      setSilverDraft('');
      await load();
    });
  };

  if (!d || !s) return error ? <p className="error">{error}</p> : <p className="muted">Đang tải sổ vàng…</p>;

  const editing = form?.id ? d.lots.find((l) => l.id === form.id) : undefined;
  const photos = form?.id ? d.photos.filter((p) => p.gold_id === form.id) : [];
  const photoCount = (id: number) => d.photos.filter((p) => p.gold_id === id).length;
  const fQty = form ? qtyOf(form.qty) : null;
  const fPrice = form ? parseAmount(form.price, 'VND') : null;
  const priceRows = BRANDS.filter((b) => d.prices[b.name]);
  const impQty = imp?.lots.filter((l) => !l.sold_date).reduce((t, l) => t + l.qty, 0) ?? 0;
  const impCost = imp?.lots.filter((l) => !l.sold_date).reduce((t, l) => t + l.qty * l.price, 0) ?? 0;

  return (
    <div className="gold">
      <div className="chips" role="group" aria-label="Loại tích lũy">
        {(['gold', 'silver'] as const).map((m) => (
          <button key={m} aria-pressed={metal === m} onClick={() => setMetal(m)}>
            {METAL_NAME[m]}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <section className="card gold-sum" aria-label={`Tổng ${METAL_NAME[metal].toLowerCase()} đang giữ`}>
        <div className="gold-tiles">
          <div>
            <span>Tổng chi phí</span>
            <strong>{tr(s.cost)}</strong>
          </div>
          <div>
            <span>Giá trị hiện tại</span>
            <strong>{tr(s.value)}</strong>
          </div>
          <div>
            <span>Tổng số lượng</span>
            <strong>{chi(s.qty)}</strong>
          </div>
          <div>
            <span>Tích lũy</span>
            <strong>{s.count} lần</strong>
          </div>
        </div>
        {s.count > 0 && (
          <p className={`gold-gain ${s.gain > 0 ? 'pos' : s.gain < 0 ? 'neg' : ''}`}>
            {s.gain > 0 ? '▲ Lãi' : s.gain < 0 ? '▼ Lỗ' : 'Hòa vốn'} {s.gain !== 0 && `${tr(Math.abs(s.gain))} (${((Math.abs(s.gain) / s.cost) * 100).toLocaleString('vi-VN', {maximumFractionDigits: 1})}%)`}
          </p>
        )}
        <p className="muted small-text">
          {metal === 'gold' ? (
            <>
              Giá trị tính theo giá cửa hàng mua vào
              {d.time ? ` lúc ${when(d.time)}` : ''}
              {d.source && d.url && (
                <>
                  {' '}
                  (nguồn{' '}
                  <a href={d.url} target="_blank" rel="noreferrer">
                    {d.source}
                  </a>
                  )
                </>
              )}
              .{d.stale && ' Chưa cập nhật được giá mới, đang dùng giá lần trước.'}
              {!d.time && ' Chưa lấy được giá vàng, giá trị đang tính theo giá mua.'}
            </>
          ) : d.silver ? (
            `Giá bạc tự nhập: ${money(d.silver.price, 'VND')}/chỉ (ngày ${dmy(d.silver.date)}).`
          ) : (
            'Chưa có nguồn giá bạc miễn phí: nhập giá bạc hiện tại bên dưới để tính giá trị.'
          )}
          {s.unpriced > 0 && metal === 'gold' && ` ${s.unpriced} lần chưa có giá thương hiệu, tạm tính theo giá mua.`}
        </p>
        {metal === 'silver' && (
          <form className="row wrap gold-silver" onSubmit={saveSilver}>
            <label className="field">
              <span>Giá bạc hiện tại (đ/chỉ)</span>
              <input inputMode="numeric" value={silverDraft} onChange={(e) => setSilverDraft(e.target.value)} placeholder={d.silver ? plainVnd(d.silver.price) : '1.500.000'} />
            </label>
            <button className="btn btn-secondary small" disabled={!!busy}>
              Lưu giá bạc
            </button>
          </form>
        )}
        {s.realized !== 0 && (
          <p className="small-text">
            Đã bán: {s.realized > 0 ? 'lãi' : 'lỗ'} <span className={s.realized > 0 ? 'pos' : 'neg'}>{tr(Math.abs(s.realized))}</span>
          </p>
        )}
      </section>

      <div className="row wrap gold-actions">
        <button className="btn btn-primary" onClick={openNew}>
          + Thêm tích lũy
        </button>
        <label className="btn btn-secondary file-btn">
          Nhập từ Excel
          <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => (pickImport(e.target.files?.[0]), (e.target.value = ''))} />
        </label>
        <button className="btn btn-secondary" onClick={() => exportCsv(d.lots)} disabled={!d.lots.length}>
          Xuất Excel (CSV)
        </button>
        {busy && (
          <span className="muted small-text" role="status">
            {busy}
          </span>
        )}
      </div>
      {note && (
        <p className="ok" role="status">
          {note}
        </p>
      )}

      {imp && (
        <section className="card notice" aria-labelledby="imp-h">
          <h2 id="imp-h">Nhập từ {imp.name}</h2>
          <p>
            Tìm thấy {imp.lots.filter((l) => !l.sold_date).length} lần tích lũy ({chi(impQty * QTY)}, tổng {tr(impCost)}) và {imp.lots.filter((l) => l.sold_date).length} lần đã bán.
          </p>
          {imp.problems.length > 0 && (
            <details>
              <summary>{imp.problems.length} dòng không đọc được, sẽ bỏ qua</summary>
              <ul className="small-text">
                {imp.problems.slice(0, 20).map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </details>
          )}
          <p className="muted small-text">Dòng nào đã có trong sổ (cùng ngày, thương hiệu, số lượng, giá) sẽ không bị nhập lại.</p>
          <div className="row end">
            <button className="btn btn-plain" onClick={() => setImp(null)}>
              Hủy
            </button>
            <button className="btn btn-primary" onClick={doImport} disabled={!imp.lots.length || !!busy}>
              Nhập {imp.lots.length} dòng
            </button>
          </div>
        </section>
      )}

      {form && (
        <form id="gold-form" className="card tx-form gold-form" onSubmit={save}>
          <h2>{form.id ? (editing?.sold_date ? 'Lần đã bán' : 'Sửa tích lũy') : 'Thêm tích lũy'}</h2>
          <div className="seg" role="group" aria-label="Loại tích lũy">
            {(['gold', 'silver'] as const).map((m) => (
              <button type="button" key={m} aria-pressed={form.metal === m} onClick={() => setForm({...form, metal: m, brand: m === 'gold' ? BRANDS[0].name : 'Bạc'})}>
                {METAL_NAME[m]}
              </button>
            ))}
          </div>
          <div className="grid2">
            <label className="field">
              <span>Thương hiệu</span>
              <select value={form.brand} onChange={(e) => setForm({...form, brand: e.target.value})}>
                {brands.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Ngày mua</span>
              <input type="date" value={form.date} max={today()} onChange={(e) => setForm({...form, date: e.target.value})} required />
            </label>
            <label className="field">
              <span>Số lượng (chỉ)</span>
              <input inputMode="decimal" value={form.qty} onChange={(e) => setForm({...form, qty: e.target.value})} placeholder="1 hoặc 0,5" required />
            </label>
            <div className="field">
              <label htmlFor="gold-price">Đơn giá (đ/chỉ)</label>
              <div className="row gold-price">
                <input id="gold-price" inputMode="numeric" value={form.price} onChange={(e) => setForm({...form, price: e.target.value})} placeholder="13.650.000" required />
                <button
                  type="button"
                  className="btn btn-secondary small"
                  disabled={priceNow(form, 'sell') === null}
                  title={priceNow(form, 'sell') === null ? 'Thương hiệu này chưa có giá tự động' : 'Điền giá bán ra hiện tại của cửa hàng'}
                  onClick={() => {
                    const p = priceNow(form, 'sell');
                    if (p) setForm({...form, price: plainVnd(p)});
                  }}
                >
                  Giá hiện tại
                </button>
              </div>
            </div>
          </div>
          {fQty && fPrice !== null && <p className="muted small-text">Thành tiền: {money(Math.round(fQty * fPrice), 'VND')}</p>}
          <label className="field">
            <span>Ghi chú</span>
            <textarea rows={2} value={form.note} onChange={(e) => setForm({...form, note: e.target.value})} maxLength={300} placeholder="Không bắt buộc" />
          </label>
          <div className="receipts">
            <div className="row wrap">
              <PhotoPick label={<IconLabel icon="camera">Chụp ảnh</IconLabel>} capture onPick={addPhotos} disabled={!!busy || (form.id ? photos.length : pending.length) >= MAX_PHOTOS} />
              <PhotoPick label={<IconLabel icon="image">Chọn ảnh</IconLabel>} onPick={addPhotos} disabled={!!busy || (form.id ? photos.length : pending.length) >= MAX_PHOTOS} />
            </div>
            {(photos.length > 0 || pending.length > 0) && (
              <div className="thumbs">
                {photos.map((p) => (
                  <Thumb key={p.id} photo={p} onOpen={setView} onDelete={() => removePhoto(p)} />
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

          {editing && !editing.sold_date && sell && (
            <fieldset className="gold-sell">
              <legend>Bán</legend>
              <div className="grid2">
                <label className="field">
                  <span>Số lượng bán (chỉ)</span>
                  <input inputMode="decimal" value={sell.qty} onChange={(e) => setSell({...sell, qty: e.target.value})} />
                </label>
                <label className="field">
                  <span>Giá bán (đ/chỉ)</span>
                  <input inputMode="numeric" value={sell.price} onChange={(e) => setSell({...sell, price: e.target.value})} />
                </label>
                <label className="field">
                  <span>Ngày bán</span>
                  <input type="date" value={sell.date} min={editing.date} max={today()} onChange={(e) => setSell({...sell, date: e.target.value})} />
                </label>
              </div>
              <p className="muted small-text">Giá điền sẵn là giá cửa hàng đang mua vào. Bán một phần thì phần còn lại vẫn nằm trong sổ.</p>
              <div className="row end">
                <button type="button" className="btn btn-plain" onClick={() => setSell(null)}>
                  Thôi
                </button>
                <button type="button" className="btn btn-primary" onClick={() => confirmSell(editing)} disabled={!!busy}>
                  Xác nhận bán
                </button>
              </div>
            </fieldset>
          )}
          {editing?.sold_date && (
            <p className="small-text">
              Đã bán ngày {dmy(editing.sold_date)} giá {money(editing.sold_price ?? 0, 'VND')}/chỉ.{' '}
              <button type="button" className="link-btn" onClick={() => unsell(editing)}>
                Hủy ghi bán
              </button>
            </p>
          )}

          <div className="row end wrap">
            {editing && (
              <button type="button" className="btn btn-plain danger" onClick={() => remove(editing)}>
                Xóa
              </button>
            )}
            {editing && !editing.sold_date && !sell && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const p = buyNow(d, editing);
                  setSell({qty: (editing.qty / QTY).toLocaleString('vi-VN', {maximumFractionDigits: 3}), price: p ? plainVnd(p) : '', date: today()});
                }}
              >
                Bán
              </button>
            )}
            <button type="button" className="btn btn-plain" onClick={close}>
              Hủy
            </button>
            <button className="btn btn-primary" disabled={!!busy}>
              Lưu
            </button>
          </div>
        </form>
      )}

      {metal === 'gold' && priceRows.length > 0 && (
        <section className="card" aria-labelledby="gold-price-h">
          <div className="section-head">
            <h2 id="gold-price-h">Giá vàng (đ/chỉ)</h2>
            <button className="btn btn-plain small" onClick={() => run('Đang lấy giá mới…', () => load(true))} disabled={!!busy}>
              Làm mới
            </button>
          </div>
          <div>
            <table className="g-table gold-table">
              <thead>
                <tr>
                  <th scope="col">Sản phẩm</th>
                  <th scope="col">Mua vào</th>
                  <th scope="col">Bán ra</th>
                </tr>
              </thead>
              <tbody>
                {priceRows.map((b) => (
                  <tr key={b.name}>
                    <th scope="row">{b.name}</th>
                    <td className="num">{k(d.prices[b.name].buy)}</td>
                    <td className="num">{d.prices[b.name].sell ? k(d.prices[b.name].sell) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small-text">Mua vào: giá cửa hàng mua lại của bạn. Bán ra: giá bạn mua của cửa hàng.</p>
        </section>
      )}

      <section className="card" aria-labelledby="gold-open-h">
        <h2 id="gold-open-h">Đang giữ ({s.count})</h2>
        {s.open.length === 0 ? (
          <p className="muted">Chưa có lần tích lũy {METAL_NAME[metal].toLowerCase()} nào. Bấm “Thêm tích lũy” hoặc nhập từ file Excel.</p>
        ) : (
          <ul className="tx-list">
            {s.open.map((l) => {
              const p = buyNow(d, l);
              const cost = amount(l.qty, l.price);
              const g = p === null ? null : amount(l.qty, p) - cost;
              return (
                <li key={l.id}>
                  <button className="tx-open" onClick={() => openEdit(l)} aria-label={`Sửa ${l.brand} ${chi(l.qty)} ngày ${dmy(l.date)}`}>
                    <span className="tx-main">
                      <strong>
                        {chi(l.qty)} · {l.brand}
                      </strong>
                      <span className="muted">
                        {dmy(l.date)} · {k(l.price)}/chỉ
                        {l.note ? ` · ${l.note}` : ''}
                        {photoCount(l.id) > 0 && <span aria-label={`${photoCount(l.id)} ảnh`}> · <Icon name="receipt" size={14} className="inline-ico" />{photoCount(l.id) > 1 ? photoCount(l.id) : ''}</span>}
                      </span>
                    </span>
                    <span className="gold-val">
                      <span className="num">{tr(cost)}</span>
                      {g !== null && (
                        <span className={`num small-text ${g > 0 ? 'pos' : g < 0 ? 'neg' : 'muted'}`}>
                          {g > 0 ? '▲ ' : g < 0 ? '▼ ' : ''}
                          {tr(Math.abs(g))}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {s.sold.length > 0 && (
        <section className="card" aria-labelledby="gold-sold-h">
          <h2 id="gold-sold-h">Lịch sử bán</h2>
          <ul className="tx-list">
            {s.sold.map((l) => {
              const g = amount(l.qty, l.sold_price ?? 0) - amount(l.qty, l.price);
              return (
                <li key={l.id}>
                  <button className="tx-open" onClick={() => openEdit(l)} aria-label={`Xem lần bán ${l.brand} ngày ${dmy(l.sold_date!)}`}>
                    <span className="tx-main">
                      <strong>
                        {chi(l.qty)} · {l.brand}
                      </strong>
                      <span className="muted">
                        Mua {dmy(l.date)} {k(l.price)} → bán {dmy(l.sold_date!)} {k(l.sold_price ?? 0)}
                      </span>
                    </span>
                    <span className={`num ${g > 0 ? 'pos' : g < 0 ? 'neg' : ''}`}>
                      {g > 0 ? '+' : g < 0 ? '−' : ''}
                      {tr(Math.abs(g))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <Viewer url={view} onClose={() => setView('')} alt="Ảnh tích lũy vàng" />
    </div>
  );
}

/** Thẻ tóm tắt ở trang đầu (người lớn, khi sổ đã có dữ liệu). */
export function GoldCard() {
  const [d, setD] = useState<GoldData | null>(null);
  const load = useCallback((first: boolean) => {
    api<GoldData>(first ? '/gold?fresh=1' : '/gold')
      .then(setD)
      .catch(() => setD((old) => old));
  }, []);
  useAutoRefresh(load);
  if (!d || !d.lots.some((l) => !l.sold_date)) return null;
  const metals = (['gold', 'silver'] as const).filter((m) => d.lots.some((l) => l.metal === m && !l.sold_date));
  const open = () => {
    sessionStorage.setItem('moneyTab', 'gold');
    window.dispatchEvent(new CustomEvent('app:tab', {detail: 'money'}));
  };
  return (
    <section className="card gold-card" aria-labelledby="gold-card-h">
      <div className="section-head">
        <h2 id="gold-card-h">Sổ vàng</h2>
        <button className="btn btn-plain small" onClick={open}>
          Xem chi tiết →
        </button>
      </div>
      {metals.map((m) => {
        const s = summary(d, m);
        return (
          <div key={m} className="gold-card-row">
            {metals.length > 1 && <h3>{METAL_NAME[m]}</h3>}
            <div className="gold-tiles">
              <div>
                <span>Tổng chi phí</span>
                <strong>{tr(s.cost)}</strong>
              </div>
              <div>
                <span>Giá trị hiện tại</span>
                <strong>{tr(s.value)}</strong>
                {s.cost > 0 && s.gain !== 0 && (
                  <em className={s.gain > 0 ? 'pos' : 'neg'}>
                    {s.gain > 0 ? '▲' : '▼'} {((Math.abs(s.gain) / s.cost) * 100).toLocaleString('vi-VN', {maximumFractionDigits: 1})}%
                  </em>
                )}
              </div>
              <div>
                <span>Tổng số lượng</span>
                <strong>{chi(s.qty)}</strong>
              </div>
              <div>
                <span>Tích lũy</span>
                <strong>{s.count} lần</strong>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
