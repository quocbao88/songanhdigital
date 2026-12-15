import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {api, errText, fmtDate} from '../api';
import {IconLabel, Sheet} from '../ui';
import {Icon} from '../icons';

type Short = {code: string; url: string; title: string; created_at: number; by_name: string | null; short: string; existing?: boolean};

const bare = (s: string) => s.replace(/^https?:\/\//, '');
const host = (u: string) => {
  try {
    return new URL(u).hostname;
  } catch {
    return u;
  }
};

/** Chép vào bộ nhớ tạm; trình duyệt chặn thì dùng cách cũ. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      /* không chép được */
    }
    ta.remove();
    return ok;
  }
}

export function ShortLinks() {
  const [links, setLinks] = useState<Short[]>([]);
  const [base, setBase] = useState('https://songanh.ap.vn/s/');
  const [form, setForm] = useState({url: '', title: '', code: ''});
  const [made, setMade] = useState<Short | null>(null);
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{base: string; links: Short[]}>('/short');
      setLinks(r.links);
      setBase(r.base);
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const copy = async (s: Short) => {
    const ok = await copyText(s.short);
    setCopied(ok ? s.code : '');
    if (!ok) setError('Chưa sao chép được, hãy bấm giữ vào link để chép.');
    else setTimeout(() => setCopied((c) => (c === s.code ? '' : c)), 2500);
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMade(null);
    try {
      const r = await api<Short>('/short', {body: form});
      setMade(r);
      setForm({url: '', title: '', code: ''});
      await load();
      await copy(r);
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const del = async (s: Short) => {
    if (!confirm(`Xóa link rút gọn ${bare(s.short)}?\nNgười đã có link này sẽ không mở được nữa.`)) return;
    try {
      await api(`/short/${s.code}`, {method: 'DELETE'});
      if (made?.code === s.code) setMade(null);
      await load();
    } catch (err) {
      setError(errText(err));
    }
  };

  const share = (s: Short) => navigator.share?.({title: s.title || 'Link', url: s.short}).catch(() => undefined);

  const close = () => {
    setSheet(false);
    setMade(null);
    setError('');
  };

  return (
    <section className="card" aria-labelledby="short-h">
      <div className="list-head">
        <h2 id="short-h">Link rút gọn</h2>
        <button
          className="btn btn-primary small"
          onClick={() => {
            setMade(null);
            setError('');
            setSheet(true);
          }}
        >
          <IconLabel icon="plus">Tạo link ngắn</IconLabel>
        </button>
        <p className="muted small-text">Đổi link dài (ví dụ Google Drive) thành link ngắn dễ gửi. Ai có link ngắn đều mở được, kể cả người chưa đăng nhập.</p>
      </div>
      {error && !sheet && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ul className="list">
        {links.map((s) => (
          <li key={s.code}>
            <span className="list-ico link" aria-hidden="true">
              <Icon name="link" size={20} />
            </span>
            <div className="list-main static">
              <strong className="short-url">{bare(s.short)}</strong>
              <span className="muted">
                {s.title ? `${s.title} · ` : ''}
                {host(s.url)} · {fmtDate(s.created_at)}
                {s.by_name ? ` · ${s.by_name}` : ''}
              </span>
            </div>
            <button className="icon-btn" aria-label={`Sao chép ${bare(s.short)}`} onClick={() => copy(s)}>
              <Icon name={copied === s.code ? 'check' : 'copy'} size={20} />
            </button>
            <button className="icon-btn" aria-label={`Xóa link rút gọn ${bare(s.short)}`} onClick={() => del(s)}>
              <Icon name="trash" size={20} />
            </button>
          </li>
        ))}
        {!links.length && <li className="muted">Chưa có link rút gọn.</li>}
      </ul>

      <Sheet open={sheet} onClose={close} title="Tạo link ngắn">
        <form className="stack short-form" onSubmit={create}>
          <label className="field">
            <span>Link dài</span>
            <input
              value={form.url}
              onChange={(e) => setForm({...form, url: e.target.value})}
              placeholder="Dán link dài vào đây"
              aria-label="Link dài cần rút gọn"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </label>
          <label className="field">
            <span>Tên gợi nhớ (không bắt buộc)</span>
            <input value={form.title} onChange={(e) => setForm({...form, title: e.target.value})} aria-label="Tên gợi nhớ" maxLength={120} />
          </label>
          <div className="field">
            <span>Mã riêng (không bắt buộc)</span>
            <label className="short-code">
              <span>{bare(base)}</span>
              <input
                value={form.code}
                onChange={(e) => setForm({...form, code: e.target.value.toLowerCase()})}
                placeholder="mã riêng"
                aria-label="Mã riêng cho link ngắn"
                maxLength={32}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
          </div>
          <p className="muted short-hint">Ví dụ bai-giang. Để trống thì hệ thống tự đặt mã ngẫu nhiên 6 ký tự.</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {made && (
            <div className="short-made" role="status">
              <p className="muted">{made.existing ? 'Link này đã được rút gọn từ trước:' : 'Đã tạo link ngắn:'}</p>
              <p className="short-url">{bare(made.short)}</p>
              <div className="short-actions">
                <button type="button" className="btn btn-secondary small" onClick={() => copy(made)}>
                  <Icon name={copied === made.code ? 'check' : 'copy'} size={18} />
                  {copied === made.code ? 'Đã sao chép' : 'Sao chép'}
                </button>
                {typeof navigator.share === 'function' && (
                  <button type="button" className="btn btn-secondary small" onClick={() => share(made)}>
                    <Icon name="share" size={18} />
                    Chia sẻ
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="row end sheet-actions">
            {made && (
              <button type="button" className="btn btn-plain" onClick={close}>
                Xong
              </button>
            )}
            <button className="btn btn-primary" disabled={busy}>
              {busy ? 'Đang tạo…' : 'Rút gọn link'}
            </button>
          </div>
        </form>
      </Sheet>
    </section>
  );
}
