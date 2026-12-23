/** Giấy tờ có hạn (hộ chiếu, đăng kiểm, bảo hiểm…): người lớn dùng chung, nhắc ở thẻ Hôm nay và bản tin sáng. */
import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {api, errText} from '../api';
import {IconLabel, Sheet} from '../ui';
import {parsePaper} from '../fromText';
import {ImageText} from '../ocr';
import {Icon} from '../icons';

type Paper = {id: number; kind: string; title: string; expires: string; note: string; created_at: number; by_name: string | null};

const KINDS: [string, string][] = [
  ['passport', 'Hộ chiếu'],
  ['id', 'Căn cước'],
  ['license', 'Bằng lái xe'],
  ['inspect', 'Đăng kiểm xe'],
  ['carins', 'Bảo hiểm xe'],
  ['health', 'Bảo hiểm y tế'],
  ['life', 'Bảo hiểm nhân thọ'],
  ['visa', 'Visa / thẻ cư trú'],
  ['other', 'Khác'],
];
const KIND = Object.fromEntries(KINDS);
const HINT: Record<string, string> = {
  passport: 'Hộ chiếu của mẹ',
  id: 'Căn cước của bố',
  license: 'Bằng lái B2 của bố',
  inspect: 'Đăng kiểm xe 30A-…',
  carins: 'Bảo hiểm bắt buộc xe máy',
  health: 'Thẻ BHYT của bé',
  life: 'Bảo hiểm nhân thọ của mẹ',
  visa: 'Thẻ cư trú của bố',
  other: 'Tên giấy tờ',
};

const todayStr = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
export const daysLeft = (d: string, today = todayStr()) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
const dmy = (d: string) => d.split('-').reverse().join('/');

/** "còn 12 ngày", "hết hạn hôm nay", "đã hết hạn 3 ngày". */
export function leftText(left: number) {
  if (left > 1) return `còn ${left} ngày`;
  if (left === 1) return 'hết hạn ngày mai';
  if (left === 0) return 'hết hạn hôm nay';
  return `đã hết hạn ${-left} ngày`;
}
/** Mức nhắc: hết hạn (đỏ), còn ≤ 30 ngày (cam), còn lâu. */
export const levelOf = (left: number) => (left < 0 ? 'lv-over' : left <= 30 ? 'lv-soon' : 'lv-ok');

const EMPTY = {kind: 'passport', title: '', expires: '', note: ''};

export function Papers() {
  const [list, setList] = useState<Paper[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState<typeof EMPTY & {id?: number}>(EMPTY);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setList((await api<{papers: Paper[]}>('/papers')).papers);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoaded(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const openNew = () => {
    setForm(EMPTY);
    setError('');
    setOpen(true);
  };
  const edit = (p: Paper) => {
    setForm({id: p.id, kind: p.kind, title: p.title, expires: p.expires, note: p.note});
    setError('');
    setOpen(true);
  };

  /** Điền loại và ngày hết hạn đọc được; người dùng xem lại rồi mới lưu. */
  const fromImages = (texts: string[]) => {
    const found = parsePaper(texts.join('\n'));
    setError(found.expires ? '' : 'Không thấy ngày hết hạn trong ảnh.');
    setForm((f) => {
      const kind = found.kind === 'other' ? f.kind : found.kind;
      return {...f, kind, title: f.title || (found.kind === 'other' ? '' : KIND[kind]), expires: found.expires || f.expires};
    });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const b = {kind: form.kind, title: form.title, expires: form.expires, note: form.note};
      if (form.id) await api(`/papers/${form.id}`, {method: 'PUT', body: b});
      else await api('/papers', {body: b});
      setOpen(false);
      await load();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const del = async () => {
    if (!form.id || !confirm(`Xóa "${form.title}"? Không thể hoàn tác.`)) return;
    setBusy(true);
    try {
      await api(`/papers/${form.id}`, {method: 'DELETE'});
      setOpen(false);
      await load();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const soon = list.filter((p) => daysLeft(p.expires) <= 30).length;

  return (
    <section className="card" aria-labelledby="papers-h">
      <div className="list-head">
        <h2 id="papers-h">Giấy tờ có hạn</h2>
        <button className="btn btn-primary small" onClick={openNew}>
          <IconLabel icon="plus">Thêm giấy tờ</IconLabel>
        </button>
        <p className="muted small-text">
          Hộ chiếu, đăng kiểm, bảo hiểm… Thẻ Hôm nay nhắc khi còn 30 ngày; bản tin sáng nhắc lúc còn 30, 7, 1 ngày và đúng ngày hết hạn.
          {soon > 0 && <strong className="warn-text"> {soon} giấy tờ cần gia hạn sớm.</strong>}
        </p>
      </div>
      {error && !open && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ul className="list papers">
        {list.map((p) => {
          const left = daysLeft(p.expires);
          const lv = levelOf(left);
          return (
            <li key={p.id} className={`paper ${lv}`}>
              <span className="list-ico paper-ico" aria-hidden="true">
                <Icon name="file" size={20} />
              </span>
              <button className="list-main" onClick={() => edit(p)} aria-label={`${p.title}, ${KIND[p.kind] ?? ''}, hết hạn ${dmy(p.expires)}, ${leftText(left)}. Sửa`}>
                <strong>{p.title}</strong>
                <span className="muted">
                  {KIND[p.kind] ?? 'Khác'} · hết hạn {dmy(p.expires)}
                  {p.note ? ` · ${p.note}` : ''}
                </span>
              </button>
              <span className={`paper-left ${lv}`}>{lv === 'lv-ok' && left > 365 ? `còn ${Math.floor(left / 365)} năm+` : leftText(left)}</span>
            </li>
          );
        })}
        {loaded && !list.length && <li className="muted">Chưa có giấy tờ nào. Thêm hộ chiếu, đăng kiểm hay bảo hiểm để được nhắc trước khi hết hạn.</li>}
      </ul>

      <Sheet open={open} onClose={() => setOpen(false)} title={form.id ? 'Sửa giấy tờ' : 'Thêm giấy tờ'}>
        <form className="stack" onSubmit={save}>
          <ImageText label="Đọc từ ảnh giấy tờ" onText={fromImages} />
          <label className="field">
            <span>Loại</span>
            <select value={form.kind} onChange={(e) => setForm({...form, kind: e.target.value})}>
              {KINDS.map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Tên</span>
            <input value={form.title} onChange={(e) => setForm({...form, title: e.target.value})} placeholder={`ví dụ ${HINT[form.kind] ?? 'Tên giấy tờ'}`} maxLength={120} required />
          </label>
          <label className="field">
            <span>Ngày hết hạn</span>
            <input type="date" value={form.expires} onChange={(e) => setForm({...form, expires: e.target.value})} min="1990-01-01" max="2100-12-31" required />
          </label>
          <label className="field">
            <span>Ghi chú (không bắt buộc)</span>
            <input value={form.note} onChange={(e) => setForm({...form, note: e.target.value})} placeholder="ví dụ gia hạn ở phòng xuất nhập cảnh quận" maxLength={300} />
          </label>
          <p className="muted small-text">Không cần ghi số giấy tờ; chỉ cần tên và ngày hết hạn để được nhắc.</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="row end sheet-actions">
            {form.id && (
              <button type="button" className="btn btn-plain over-text" onClick={del} disabled={busy}>
                Xóa
              </button>
            )}
            <button className="btn btn-primary" disabled={busy}>
              {form.id ? 'Lưu' : 'Thêm'}
            </button>
          </div>
        </form>
      </Sheet>
    </section>
  );
}
