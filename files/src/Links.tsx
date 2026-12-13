import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {api, type ShortLink} from './api';
import {bare, fmtDate} from './format';
import Modal, {Icon} from './Modal';
import {Copy} from './Tray';
import {toast} from './toast';
import {copyText} from './format';

export default function Links() {
  const [links, setLinks] = useState<ShortLink[] | null>(null);
  const [base, setBase] = useState('');
  const [err, setErr] = useState('');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<(ShortLink & {existing?: boolean}) | null>(null);
  const [q, setQ] = useState('');
  const [rm, setRm] = useState<ShortLink | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{base: string; links: ShortLink[]}>('GET', '/api/short');
      setLinks(r.links);
      setBase(r.base);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Không tải được danh sách');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr('');
    setMade(null);
    try {
      const r = await api<ShortLink & {existing?: boolean}>('POST', '/api/short', {url, title, code});
      setMade(r);
      setUrl('');
      setTitle('');
      setCode('');
      toast((await copyText(r.short)) ? 'Đã tạo và sao chép link' : 'Đã tạo link');
      await load();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'Có lỗi, thử lại sau');
    }
    setBusy(false);
  };

  const del = async (l: ShortLink) => {
    try {
      await api('DELETE', `/api/short/${l.code}`);
      if (made?.code === l.code) setMade(null);
      toast('Đã xóa link');
      await load();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'Có lỗi, thử lại sau');
    }
    setRm(null);
  };

  const shown = (links ?? []).filter((l) => `${l.code} ${l.title} ${l.url}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <form className="panel" onSubmit={submit}>
        <h2 className="h">Rút gọn link</h2>
        <label>
          <span>Link dài (Google Drive, tài liệu…)</span>
          <input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/…" required autoCapitalize="none" spellCheck={false} />
        </label>
        <div className="two">
          <label>
            <span>
              Tên gợi nhớ <em>(không bắt buộc)</em>
            </span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Đề cương HK1" />
          </label>
          <label>
            <span>
              Mã riêng <em>(không bắt buộc)</em>
            </span>
            <span className="prefixed">
              <span aria-hidden="true">{bare(base) || 's/'}</span>
              <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={32} placeholder="de-cuong" autoCapitalize="none" spellCheck={false} aria-label="Mã riêng" />
            </span>
          </label>
        </div>
        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
        <button className="btn primary wide" disabled={busy}>
          <Icon name="link" /> {busy ? 'Đang rút gọn…' : 'Rút gọn'}
        </button>
        <p className="fine">Để trống mã thì hệ thống tự đặt 6 ký tự. Ai có link ngắn đều mở được, đừng rút gọn thứ cần giữ kín.</p>
      </form>

      {made && (
        <div className="made-card" role="status">
          <p className="mono meta">{made.existing ? 'Link này đã có sẵn' : 'Đã tạo, và sao chép vào bộ nhớ tạm'}</p>
          <p className="short big">{made.short}</p>
          <div className="btns">
            <Copy text={made.short} label="Chép lại" />
            {'share' in navigator && (
              <button className="btn ghost sm" onClick={() => void navigator.share({url: made.short, title: made.title || undefined}).catch(() => {})}>
                <Icon name="share" /> Chia sẻ
              </button>
            )}
          </div>
        </div>
      )}

      <div className="list-head">
        <h2 className="h">Các link đã rút gọn</h2>
        {links && <span className="mono meta">{links.length} link</span>}
      </div>
      {links && links.length > 6 && (
        <input className="search" type="search" placeholder="Tìm theo mã, tên hoặc đích đến" aria-label="Tìm link" value={q} onChange={(e) => setQ(e.target.value)} />
      )}
      {links === null && !err ? (
        <p className="empty">Đang tải…</p>
      ) : links && links.length === 0 ? (
        <p className="empty">Chưa có link nào. Dán một link dài vào ô phía trên.</p>
      ) : shown.length === 0 ? (
        <p className="empty">Không tìm thấy link nào khớp.</p>
      ) : (
        <ul className="list">
          {shown.map((l) => (
            <li key={l.code} className="row link-row">
              <div className="row-main">
                <p className="short">
                  <span className="muted">{bare(base)}</span>
                  <b>{l.code}</b>
                </p>
                {l.title && <p className="name">{l.title}</p>}
                <p className="mono meta dest" title={l.url}>
                  → {bare(l.url)}
                </p>
                <p className="mono meta">
                  {fmtDate(l.created_at)}
                  {l.by_name ? ` · ${l.by_name}` : ''}
                </p>
              </div>
              <div className="row-act">
                <Copy text={l.short} />
                <button className="ico" aria-label={`Xóa link ${l.code}`} onClick={() => setRm(l)}>
                  <Icon name="trash" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!rm} onClose={() => setRm(null)} title="Xóa link rút gọn?">
        {rm && (
          <>
            <p>
              Xóa <b className="short">{bare(rm.short)}</b>? Ai đang giữ link này sẽ không mở được nữa.
            </p>
            <div className="btns end">
              <button className="btn ghost" onClick={() => setRm(null)}>
                Giữ lại
              </button>
              <button className="btn danger-fill" onClick={() => void del(rm)}>
                Xóa link
              </button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
