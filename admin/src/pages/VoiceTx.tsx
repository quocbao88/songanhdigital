import {useState, type FormEvent} from 'react';
import {api, errText} from '../api';
import {parseBank} from '../fromText';
import {ImageText} from '../ocr';
import {CATS_IN, CATS_OUT, CURRENCIES, DIGITS, money, parseAmount, today} from '../moneyData';
import {parseMoneySpeech, type Kind} from '../moneySpeech';
import {Listening, MicButton, canDictate, useDictation} from '../voice';
import {Icon} from '../icons';

type Row = {kind: Kind; amount: string; currency: string; category: string; date: string; note: string; guessed: boolean};

const amountText = (n: number, cur: string) => n.toLocaleString('vi-VN', {maximumFractionDigits: DIGITS[cur] ?? 0});

/** Nói (hoặc gõ nhanh) một câu, xem lại các khoản đã hiểu, sửa nếu cần rồi lưu. */
export function VoiceTx({onSaved}: {onSaved: (dates: string[]) => void}) {
  const dict = useDictation(60_000);
  const [typed, setTyped] = useState('');
  const [heard, setHeard] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const review = (source: string, drafts: {kind: Kind; amount: number; currency?: string; category: string; date: string; note: string; guessed?: boolean}[]) => {
    setError('');
    setHeard(source);
    setRows(drafts.map(({currency = 'VND', guessed = false, ...d}) => ({...d, amount: amountText(d.amount, currency), currency, guessed})));
  };
  const understand = (text: string) => review(text, parseMoneySpeech(text, today()));

  /** Mỗi ảnh chuyển khoản / biến động số dư là một khoản. */
  const fromImages = (texts: string[]) => {
    const found = texts.map((t) => parseBank(t, today())).filter((d) => d !== null);
    if (found.length) review('ảnh chụp màn hình', found);
    if (found.length < texts.length) setError(`Không thấy số tiền trong ${texts.length - found.length} ảnh.`);
  };

  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    if (typed.trim()) understand(typed.trim());
  };

  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? {...r, ...patch, guessed: 'amount' in patch ? false : r.guessed} : r)));

  const clear = () => {
    setRows([]);
    setHeard('');
    setTyped('');
    setError('');
  };

  const saveAll = async () => {
    setError('');
    const parsed = rows.map((r) => ({r, amount: parseAmount(r.amount, r.currency)}));
    const bad = parsed.findIndex((p) => !p.amount);
    if (bad >= 0) return setError(`Khoản ${bad + 1}: số tiền không hợp lệ.`);
    setBusy(true);
    const saved: string[] = [];
    try {
      for (const {r, amount} of parsed) {
        await api('/tx', {body: {date: r.date, kind: r.kind, amount, currency: r.currency, category: r.category, note: r.note}});
        saved.push(r.date);
        setRows((cur) => cur.slice(1));
      }
      clear();
      onSaved(saved);
    } catch (e) {
      setError(`Đã lưu ${saved.length} khoản. Khoản tiếp theo bị lỗi: ${errText(e)}`);
      if (saved.length) onSaved(saved);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card voice-card">
      <div>
        <h2>{canDictate() ? 'Nói để ghi thu chi' : 'Gõ nhanh thu chi'}</h2>
        <p className="muted small-text">Ví dụ: “ăn sáng 35 nghìn, đổ xăng 80 nghìn” · “hôm qua trả tiền điện 1 triệu 2” · “nhận lương 25 triệu”</p>
      </div>

      {dict.listening ? (
        <Listening text={dict.text} onStop={dict.stop} onCancel={dict.cancel} hint="Đang nghe… nói khoản thu chi, nhiều khoản thì ngắt bằng “và”" />
      ) : (
        <form className="row" onSubmit={submitTyped}>
          <MicButton label="Bấm rồi nói khoản thu chi" onClick={() => dict.start(understand)} />
          <input className="grow" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="hoặc gõ: ăn sáng 35k" aria-label="Gõ nhanh khoản thu chi" maxLength={500} />
          <button className="btn btn-secondary">Hiểu</button>
        </form>
      )}
      <ImageText label="Đọc từ ảnh chuyển khoản" onText={fromImages} />
      {(dict.error || error) && (
        <p className="error" role="alert">
          {error || dict.error}
        </p>
      )}

      {heard && !rows.length && !busy && (
        <p className="error" role="status">
          Chưa thấy số tiền trong “{heard}”. Thử nói kèm số tiền, ví dụ “ăn sáng 35 nghìn”.
        </p>
      )}

      {rows.length > 0 && (
        <>
          <p className="muted small-text">
            Đã hiểu từ “{heard}”. Xem lại rồi bấm Lưu{rows.length > 1 ? ` (${rows.length} khoản)` : ''}:
          </p>
          <ul className="drafts">
            {rows.map((r, i) => {
              const cats = r.kind === 'out' ? CATS_OUT : CATS_IN;
              const minor = parseAmount(r.amount, r.currency);
              return (
                <li key={i} className={`draft ${r.kind}`}>
                  <div className="draft-head">
                    <div className="seg" role="group" aria-label={`Loại khoản ${i + 1}`}>
                      {(['out', 'in'] as const).map((k) => (
                        <button type="button" key={k} aria-pressed={r.kind === k} onClick={() => set(i, {kind: k, category: k === r.kind ? r.category : (k === 'out' ? CATS_OUT : CATS_IN).at(-1)!})}>
                          {k === 'out' ? 'Chi' : 'Thu'}
                        </button>
                      ))}
                    </div>
                    <strong className={`num ${r.kind === 'in' ? 'pos' : ''}`}>{minor ? `${r.kind === 'in' ? '+' : '−'}${money(minor, r.currency)}` : '—'}</strong>
                    <button type="button" className="icon-btn" aria-label={`Bỏ khoản ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                      <Icon name="x" size={18} />
                    </button>
                  </div>
                  <div className="draft-grid">
                    <label className="field">
                      <span>Số tiền{r.guessed ? ' (hiểu là nghìn đồng)' : ''}</span>
                      <input inputMode="decimal" value={r.amount} onChange={(e) => set(i, {amount: e.target.value})} />
                    </label>
                    <label className="field">
                      <span>Đơn vị</span>
                      <select value={r.currency} onChange={(e) => set(i, {currency: e.target.value})}>
                        {CURRENCIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>Danh mục</span>
                      <select value={r.category} onChange={(e) => set(i, {category: e.target.value})}>
                        {cats.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>Ngày</span>
                      <input type="date" value={r.date} onChange={(e) => e.target.value && set(i, {date: e.target.value})} />
                    </label>
                    <label className="field wide">
                      <span>Ghi chú</span>
                      <input value={r.note} onChange={(e) => set(i, {note: e.target.value})} maxLength={300} />
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="row end">
            <button type="button" className="btn btn-plain" onClick={clear} disabled={busy}>
              Bỏ
            </button>
            <button type="button" className="btn btn-primary" onClick={saveAll} disabled={busy}>
              {busy ? 'Đang lưu…' : rows.length > 1 ? `Lưu ${rows.length} khoản` : 'Lưu'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
