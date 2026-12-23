import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {api, errText, isAdult, type User} from '../api';
import {money, parseAmount, today} from '../moneyData';
import {parseMoneySpeech} from '../moneySpeech';
import {parseItems} from '../fromText';
import {ImageText} from '../ocr';
import {Listening, MicButton, useDictation} from '../voice';
import {Icon} from '../icons';

type Item = {id: number; text: string; done: number; by_name?: string | null; done_name?: string | null; tx_id?: number | null; created_by?: number};
type Often = {text: string; n: number};

/** "sữa, trứng và 2 kg gạo" → ["Sữa", "Trứng", "2 kg gạo"] */
export function splitItems(text: string) {
  return text
    .split(/\s*(?:[,;\n]|\.(?=\s|$)|\s(?:và|với|thêm|rồi|xuống dòng)(?=\s|$))\s*/i)
    .map((t) => t.replace(/^(?:mua|cần mua|nhớ mua|thêm)\s+/i, '').trim())
    .filter((t) => t.length > 0)
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
    .slice(0, 30);
}

export function Shop({user}: {user: User}) {
  const adult = isAdult(user);
  const [open, setOpen] = useState<Item[]>([]);
  const [bought, setBought] = useState<Item[]>([]);
  const [often, setOften] = useState<Often[]>([]);
  const [text, setText] = useState('');
  const [pay, setPay] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const dict = useDictation(45_000);

  const load = useCallback(async () => {
    try {
      const r = await api<{open: Item[]; bought: Item[]; often: Often[]}>('/shop');
      setOpen(r.open);
      setBought(r.bought);
      setOften(r.often);
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const add = (texts: string[]) => texts.length && run(() => api('/shop', {body: {texts}}));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const items = splitItems(text);
    if (!items.length) return;
    add(items);
    setText('');
  };

  // Đã mua nhưng chưa ghi vào chi tiêu.
  const unpaid = bought.filter((b) => !b.tx_id);
  const checkout = (e: FormEvent) => {
    e.preventDefault();
    // Nhận cả "235.000", "235k", "235" (hiểu là nghìn đồng).
    const amount = parseMoneySpeech(pay ?? '', today())[0]?.amount ?? parseAmount(pay ?? '', 'VND');
    if (!amount) return setError('Số tiền không hợp lệ');
    setPaying(true);
    run(async () => {
      await api('/shop/checkout', {body: {ids: unpaid.map((b) => b.id), amount}});
      setPay(null);
      setNote(`Đã ghi ${money(amount, 'VND')} vào Thu chi (Ăn uống).`);
    }).finally(() => setPaying(false));
  };

  return (
    <section className="card shop">
      <div className="section-head flat">
        <h2>Đi chợ {open.length > 0 && <span className="count">{open.length}</span>}</h2>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {dict.listening ? (
        <Listening text={dict.text} onStop={dict.stop} onCancel={dict.cancel} hint="Đang nghe… ví dụ “sữa, trứng và rau cải”" />
      ) : (
        <form className="row" onSubmit={submit}>
          <MicButton label="Nói các món cần mua" onClick={() => dict.start((t) => add(splitItems(t)))} />
          <input className="grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="Thêm món: sữa, trứng, rau…" aria-label="Món cần mua" maxLength={500} />
          <button className="btn btn-primary add-btn" aria-label="Thêm">
              <Icon name="plus" size={20} />
              <span className="add-label">Thêm</span>
            </button>
        </form>
      )}
      {dict.error && (
        <p className="error" role="alert">
          {dict.error}
        </p>
      )}
      {/* Đọc xong thì điền vào ô ở trên để xem lại rồi mới bấm Thêm. */}
      <ImageText
        onText={(texts) => {
          const items = parseItems(texts.join('\n'));
          setError(items.length ? '' : 'Không thấy món nào trong ảnh.');
          if (items.length) setText(items.join('; '));
        }}
      />

      {often.length > 0 && (
        <div className="chips" role="group" aria-label="Mua lại">
          <span className="muted small-text chips-label">Mua lại:</span>
          {often.slice(0, 8).map((o) => (
            <button key={o.text} onClick={() => add([o.text])}>
              + {o.text}
            </button>
          ))}
        </div>
      )}

      <ul className="todos">
        {open.map((it) => (
          <li key={it.id}>
            <label>
              <input type="checkbox" checked={false} onChange={() => run(() => api(`/shop/${it.id}`, {method: 'PUT', body: {done: true}}))} />
              <span className="todo-text">
                <span>{it.text}</span>
              </span>
            </label>
            {(adult || it.created_by === user.id) && (
              <button className="icon-btn" aria-label={`Bỏ ${it.text}`} onClick={() => run(() => api(`/shop/${it.id}`, {method: 'DELETE'}))}>
                <Icon name="x" size={18} />
              </button>
            )}
          </li>
        ))}
        {!open.length && <li className="muted">Chưa cần mua gì.</li>}
      </ul>

      {bought.length > 0 && (
        <details className="done-list" open={unpaid.length > 0}>
          <summary>Vừa mua ({bought.length})</summary>
          <ul className="todos">
            {bought.map((it) => (
              <li key={it.id} className="is-done">
                <label>
                  <input type="checkbox" checked disabled={!!it.tx_id} onChange={() => run(() => api(`/shop/${it.id}`, {method: 'PUT', body: {done: false}}))} />
                  <span className="todo-text">
                    <span>{it.text}</span>
                  </span>
                </label>
                <span className="muted small-text">{it.tx_id ? 'đã ghi chi' : (it.done_name ?? '')}</span>
              </li>
            ))}
          </ul>
          {adult && unpaid.length > 0 && pay === null && (
            <button className="btn btn-secondary small" onClick={() => setPay('')}>
              Ghi chi tiêu cho {unpaid.length} món
            </button>
          )}
          {adult && pay !== null && (
            <form className="row wrap pay-form" onSubmit={checkout}>
              <input className="grow" inputMode="numeric" value={pay} onChange={(e) => setPay(e.target.value)} placeholder="Tổng tiền, ví dụ 235.000" aria-label="Tổng tiền đi chợ" autoFocus />
              <button type="button" className="btn btn-plain" onClick={() => setPay(null)}>
                Hủy
              </button>
              <button className="btn btn-primary" disabled={paying}>Ghi chi</button>
            </form>
          )}
        </details>
      )}
      <p className="ok" role="status">
        {note}
      </p>
    </section>
  );
}
