import {useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {api, errText, fmtDate} from '../api';
import {compressImage, forgetPhoto, uploadFile, usePhotoUrl, type Scope} from '../shared';
import {Listening, canDictate, tidySpeech, titleFrom, useDictation} from '../voice';

type Note = {id: number; title: string; body: string; pinned: number; updated_at: number; by_name: string | null};
type Photo = {id: number; note_id: number; name: string; type: string; size: number; chunks: number};
type Pending = {blob: Blob; url: string};
type Draft = {id?: number; title: string; body: string; pinned: boolean; pending: Pending[]};

const MAX_PHOTOS = 12;

function Thumb({photo, onOpen, onDelete}: {photo: Photo; onOpen: (url: string) => void; onDelete?: () => void}) {
  const url = usePhotoUrl(photo);
  return (
    <span className="thumb">
      <button type="button" className="thumb-img" onClick={() => url && onOpen(url)} aria-label="Xem ảnh lớn" disabled={!url}>
        {url ? <img src={url} alt="" /> : <span className="thumb-wait" aria-hidden="true" />}
      </button>
      {onDelete && (
        <button type="button" className="thumb-x" aria-label="Xóa ảnh này" onClick={onDelete}>
          ✕
        </button>
      )}
    </span>
  );
}

/** Nút chọn ảnh. capture: mở thẳng camera sau trên điện thoại. */
function PhotoPick({label, capture, onPick, disabled}: {label: string; capture?: boolean; onPick: (files: File[]) => void; disabled?: boolean}) {
  return (
    <label className={`btn btn-secondary small file-pick${disabled ? ' is-off' : ''}`}>
      {label}
      <input
        type="file"
        accept="image/*"
        {...(capture ? {capture: 'environment'} : {multiple: true})}
        disabled={disabled}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          if (files.length) onPick(files);
        }}
      />
    </label>
  );
}

export function Notes({space}: {space: Scope}) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [view, setView] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const dict = useDictation(120_000);

  /** Lời nói thêm vào cuối nội dung; chưa có tiêu đề thì lấy mấy chữ đầu làm tiêu đề. */
  const applySpeech = (raw: string) => {
    const t = tidySpeech(raw);
    setDraft((d) => (d ? {...d, body: d.body ? `${d.body}\n${t}` : t, title: d.title || titleFrom(t)} : d));
  };
  const voiceNote = () => {
    close();
    setDraft({title: '', body: '', pinned: false, pending: []});
    dict.start(applySpeech);
  };

  const load = useCallback(async () => {
    try {
      const r = await api<{notes: Note[]; photos: Photo[]}>(`/notes?space=${space}`);
      setNotes(r.notes);
      setPhotos(r.photos);
    } catch (e) {
      setError(errText(e));
    }
  }, [space]);
  useEffect(() => {
    load();
    setDraft(null);
  }, [load]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (view && !d.open) d.showModal();
    if (!view && d.open) d.close();
  }, [view]);

  const run = async (fn: () => Promise<unknown>) => {
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const close = () => {
    dict.cancel();
    draft?.pending.forEach((p) => URL.revokeObjectURL(p.url));
    setDraft(null);
  };

  const compress = async (files: File[]) => {
    setBusy('Đang xử lý ảnh…');
    const out: Pending[] = [];
    try {
      for (const f of files) {
        const blob = await compressImage(f);
        out.push({blob, url: URL.createObjectURL(blob)});
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy('');
    }
    return out;
  };

  /** Chụp ảnh từ đầu trang: mở luôn một ghi chú mới có sẵn ảnh. */
  const quickPhoto = async (files: File[]) => {
    const pending = await compress(files);
    if (!pending.length) return;
    const stamp = new Date().toLocaleString('vi-VN', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
    close();
    setDraft({title: `Ảnh ${stamp}`, body: '', pinned: false, pending});
  };

  const addPhotos = async (files: File[]) => {
    if (!draft) return;
    const pending = await compress(files);
    setDraft((d) => (d ? {...d, pending: [...d.pending, ...pending]} : d));
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    run(async () => {
      const b = {title: draft.title, body: draft.body, pinned: draft.pinned, space};
      let id = draft.id;
      if (id) await api(`/notes/${id}`, {method: 'PUT', body: b});
      else {
        id = (await api<{id: number}>('/notes', {body: b})).id;
        // Nếu tải ảnh lỗi giữa chừng, bấm Lưu lần nữa sẽ sửa đúng ghi chú này chứ không tạo bản thứ hai.
        setDraft((d) => (d ? {...d, id} : d));
      }
      try {
        for (const [i, p] of draft.pending.entries()) {
          setBusy(`Đang tải ảnh ${i + 1}/${draft.pending.length}…`);
          await uploadFile(p.blob, `anh-${Date.now()}.jpg`, {note_id: id});
          setDraft((d) => (d ? {...d, pending: d.pending.filter((x) => x !== p)} : d));
        }
      } finally {
        setBusy('');
      }
      close();
    });
  };

  const removePhoto = (p: Photo) => {
    if (!confirm('Xóa ảnh này khỏi ghi chú?')) return;
    run(async () => {
      await api(`/files/${p.id}`, {method: 'DELETE'});
      forgetPhoto(p.id);
    });
  };

  const photosOf = (id?: number) => (id ? photos.filter((p) => p.note_id === id) : []);
  const draftCount = draft ? photosOf(draft.id).length + draft.pending.length : 0;

  return (
    <section>
      <div className="section-head">
        <h2>Ghi chú</h2>
        {!draft && (
          <div className="row wrap">
            {canDictate() && (
              <button className="btn btn-secondary small" onClick={voiceNote}>
                🎙 Nói ghi chú
              </button>
            )}
            <PhotoPick label="📷 Chụp ảnh" capture onPick={quickPhoto} disabled={!!busy} />
            <button className="btn btn-secondary small" onClick={() => setDraft({title: '', body: '', pinned: false, pending: []})}>
              + Ghi chú mới
            </button>
          </div>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {busy && !draft && (
        <p className="muted" role="status">
          {busy}
        </p>
      )}

      {draft && (
        <form className="card editor" onSubmit={save}>
          <input value={draft.title} onChange={(e) => setDraft({...draft, title: e.target.value})} placeholder="Tiêu đề" aria-label="Tiêu đề" maxLength={200} autoFocus={!dict.listening} />
          <textarea value={draft.body} onChange={(e) => setDraft({...draft, body: e.target.value})} placeholder="Nội dung" aria-label="Nội dung" rows={5} maxLength={50000} />
          {dict.listening && <Listening text={dict.text} onStop={dict.stop} onCancel={dict.cancel} hint="Đang nghe… nói “xuống dòng” để sang dòng mới" />}
          {dict.error && (
            <p className="error" role="alert">
              {dict.error}
            </p>
          )}

          {draftCount > 0 && (
            <div className="thumbs" aria-label="Ảnh của ghi chú">
              {photosOf(draft.id).map((p) => (
                <Thumb key={p.id} photo={p} onOpen={setView} onDelete={() => removePhoto(p)} />
              ))}
              {draft.pending.map((p, i) => (
                <span key={p.url} className="thumb">
                  <button type="button" className="thumb-img" onClick={() => setView(p.url)} aria-label="Xem ảnh lớn">
                    <img src={p.url} alt="" />
                  </button>
                  <button
                    type="button"
                    className="thumb-x"
                    aria-label="Bỏ ảnh này"
                    onClick={() => {
                      URL.revokeObjectURL(p.url);
                      setDraft({...draft, pending: draft.pending.filter((_, j) => j !== i)});
                    }}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="row wrap">
            {canDictate() && !dict.listening && (
              <button type="button" className="btn btn-secondary small" onClick={() => dict.start(applySpeech)}>
                🎙 Nói thêm
              </button>
            )}
            <PhotoPick label="📷 Chụp ảnh" capture onPick={addPhotos} disabled={!!busy || draftCount >= MAX_PHOTOS} />
            <PhotoPick label="🖼 Thêm ảnh có sẵn" onPick={addPhotos} disabled={!!busy || draftCount >= MAX_PHOTOS} />
          </div>
          {draft.pending.length > 0 && <p className="muted small-text">Ảnh được thu nhỏ trên máy trước khi tải lên và bỏ thông tin vị trí. Bấm Lưu để tải lên.</p>}

          <label className="check">
            <input type="checkbox" checked={draft.pinned} onChange={(e) => setDraft({...draft, pinned: e.target.checked})} />
            Ghim lên đầu
          </label>
          <p className="muted" role="status">
            {busy}
          </p>
          <div className="row end">
            <button type="button" className="btn btn-plain" onClick={close} disabled={!!busy}>
              Hủy
            </button>
            <button className="btn btn-primary" disabled={!!busy || dict.listening}>
              Lưu
            </button>
          </div>
        </form>
      )}

      <ul className="note-grid">
        {notes.map((n) => {
          const ps = photosOf(n.id);
          return (
            <li key={n.id} className="card note">
              {ps.length > 0 && (
                <div className="note-photos">
                  {ps.slice(0, 3).map((p) => (
                    <Thumb key={p.id} photo={p} onOpen={setView} />
                  ))}
                  {ps.length > 3 && <span className="more-photos">+{ps.length - 3}</span>}
                </div>
              )}
              <button className="note-open" onClick={() => setDraft({id: n.id, title: n.title, body: n.body, pinned: !!n.pinned, pending: []})}>
                <h3>
                  {n.pinned ? '📌 ' : ''}
                  {n.title || 'Không tiêu đề'}
                </h3>
                {n.body && <p>{n.body}</p>}
              </button>
              <div className="meta">
                <span>
                  {n.by_name ?? ''} · {fmtDate(n.updated_at)}
                </span>
                <button
                  className="icon-btn"
                  aria-label={`Xóa ghi chú ${n.title}`}
                  onClick={() =>
                    confirm(ps.length ? `Xóa ghi chú này và ${ps.length} ảnh?` : 'Xóa ghi chú này?') &&
                    run(async () => {
                      await api(`/notes/${n.id}`, {method: 'DELETE'});
                      ps.forEach((p) => forgetPhoto(p.id));
                    })
                  }
                >
                  🗑
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {!notes.length && !draft && <p className="muted">Chưa có ghi chú nào.</p>}

      <dialog ref={dialog} className="viewer" onClose={() => setView('')} onClick={(e) => e.target === e.currentTarget && setView('')}>
        {view && <img src={view} alt="Ảnh trong ghi chú" />}
        <button className="viewer-x" onClick={() => setView('')} aria-label="Đóng ảnh">
          ✕
        </button>
      </dialog>
    </section>
  );
}
