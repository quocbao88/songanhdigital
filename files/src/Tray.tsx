import {useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {ApiError, api, type FileItem, type Quota, type ShortLink} from './api';
import {copyText, expiryText, extLabel, fmtDate, fmtSize} from './format';
import Modal, {Icon} from './Modal';
import {toast} from './toast';
import {uploadFile, type Cancel} from './upload';

type Up = {key: number; file: File; sent: number; state: 'wait' | 'run' | 'err'; error?: string; cancel: Cancel};

export function Copy({text, label = 'Chép', done = 'Đã sao chép'}: {text: string; label?: string; done?: string}) {
  return (
    <button
      className="btn ghost sm"
      onClick={async () => toast((await copyText(text)) ? done : 'Không sao chép được, hãy chọn rồi chép tay')}
    >
      <Icon name="copy" /> {label}
    </button>
  );
}

const KINDS: Record<string, string> = {
  pdf: 'pdf',
  doc: 'doc', docx: 'doc', odt: 'doc', rtf: 'doc', txt: 'doc',
  xls: 'sheet', xlsx: 'sheet', csv: 'sheet', ods: 'sheet',
  ppt: 'slide', pptx: 'slide', odp: 'slide',
  png: 'img', jpg: 'img', jpeg: 'img', gif: 'img', webp: 'img', heic: 'img', bmp: 'img',
  mp3: 'media', mp4: 'media', wav: 'media', m4a: 'media', mov: 'media',
  zip: 'zip', rar: 'zip', '7z': 'zip',
};

function Tile({name}: {name: string}) {
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';
  return (
    <div className={`tile k-${KINDS[ext] ?? 'other'}`} aria-hidden="true">
      {extLabel(name)}
    </div>
  );
}

export default function Tray() {
  const [files, setFiles] = useState<FileItem[] | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [ups, setUps] = useState<Up[]>([]);
  const [tick, setTick] = useState(0);
  const [over, setOver] = useState(false);
  const [share, setShare] = useState<string | null>(null);
  const [rename, setRename] = useState<FileItem | null>(null);
  const [remove, setRemove] = useState<FileItem | null>(null);
  const seq = useRef(0);
  const running = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const quotaRef = useRef<Quota | null>(null);
  quotaRef.current = quota;

  const load = useCallback(async () => {
    try {
      const r = await api<{files: FileItem[]; quota: Quota}>('GET', '/api/files');
      setFiles(r.files);
      setQuota(r.quota);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Không tải được danh sách');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const add = useCallback((list: File[]) => {
    const qt = quotaRef.current;
    let free = qt ? qt.max - qt.used : Infinity;
    const items: Up[] = list.map((file) => {
      const base = {key: ++seq.current, file, sent: 0, cancel: {cancelled: false} as Cancel};
      if (file.size === 0) return {...base, state: 'err' as const, error: 'File rỗng'};
      if (qt && file.size > qt.max_file) return {...base, state: 'err' as const, error: `Quá lớn (tối đa ${fmtSize(qt.max_file)})`};
      if (file.size > free) return {...base, state: 'err' as const, error: 'Hết chỗ chứa, hãy xóa bớt file cũ'};
      free -= file.size;
      return {...base, state: 'wait' as const};
    });
    if (items.length) setUps((u) => [...u, ...items]);
  }, []);

  // Chạy lần lượt từng file trong hàng đợi.
  useEffect(() => {
    if (running.current) return;
    const next = ups.find((u) => u.state === 'wait');
    if (!next) return;
    running.current = true;
    const patch = (p: Partial<Up>) => setUps((u) => u.map((x) => (x.key === next.key ? {...x, ...p} : x)));
    patch({state: 'run'});
    uploadFile(next.file, (sent) => patch({sent}), next.cancel)
      .then(async () => {
        setUps((u) => u.filter((x) => x.key !== next.key));
        toast(`Đã tải lên ${next.file.name}`);
        await load();
      })
      .catch((e) => {
        if (next.cancel.cancelled) setUps((u) => u.filter((x) => x.key !== next.key));
        else patch({state: 'err', error: e instanceof ApiError ? e.message : 'Tải lên lỗi'});
      })
      .finally(() => {
        running.current = false;
        setTick((t) => t + 1);
      });
  }, [ups, tick, load]);

  // Kéo thả file vào bất kỳ chỗ nào trên trang; tránh trình duyệt mở file thay vì tải lên.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setOver(true);
    };
    const overFn = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setOver(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      add([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', overFn);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', overFn);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [add]);

  // Đang tải lên mà đóng trang thì hỏi lại.
  const busy = ups.some((u) => u.state !== 'err');
  useEffect(() => {
    if (!busy) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [busy]);

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    add([...(e.target.files ?? [])]);
    e.target.value = '';
  };

  const shown = (files ?? []).filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()));
  const pct = quota ? Math.min(100, (quota.used / quota.max) * 100) : 0;
  const shareFile = files?.find((f) => f.id === share) ?? null;

  return (
    <>
      <section className={`drop${over ? ' over' : ''}`} aria-label="Tải file lên">
        <div className="drop-ico" aria-hidden="true">
          <Icon name="upload" size={28} />
        </div>
        <p className="drop-title">{over ? 'Thả để tải lên' : 'Thả file vào đây'}</p>
        <p className="drop-sub">PDF, Word, Excel, ảnh… tối đa {quota ? fmtSize(quota.max_file) : '100 MB'} mỗi file</p>
        <button className="btn primary" onClick={() => input.current?.click()}>
          <Icon name="plus" /> Chọn file
        </button>
        <input ref={input} type="file" multiple hidden onChange={pick} />
      </section>

      {ups.length > 0 && (
        <ul className="ups" aria-label="Đang tải lên">
          {ups.map((u) => (
            <li key={u.key} className={u.state === 'err' ? 'bad' : ''}>
              <div className="up-main">
                <span className="up-name">{u.file.name}</span>
                <span className="up-meta">
                  {u.state === 'err' ? u.error : u.state === 'wait' ? 'Đang chờ' : `${fmtSize(u.sent)} / ${fmtSize(u.file.size)}`}
                </span>
                {u.state !== 'err' && (
                  <div className="bar" role="progressbar" aria-valuenow={Math.round((u.sent / u.file.size) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Tải lên ${u.file.name}`}>
                    <i style={{width: `${(u.sent / u.file.size) * 100}%`}} />
                  </div>
                )}
              </div>
              <button
                className="btn ghost sm"
                onClick={() => {
                  if (u.state === 'err') setUps((l) => l.filter((x) => x.key !== u.key));
                  else {
                    u.cancel.cancelled = true;
                    u.cancel.xhr?.abort();
                    if (u.state === 'wait') setUps((l) => l.filter((x) => x.key !== u.key));
                  }
                }}
              >
                {u.state === 'err' ? 'Bỏ qua' : 'Hủy'}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="meter-row">
        <div
          className="meter"
          role="meter"
          aria-label="Dung lượng đã dùng"
          aria-valuemin={0}
          aria-valuemax={quota?.max ?? 0}
          aria-valuenow={quota?.used ?? 0}
        >
          <i style={{width: `${pct}%`}} />
        </div>
        <p className="mono">
          {quota ? `${fmtSize(quota.used)} / ${fmtSize(quota.max)}` : '…'}
          {files ? ` · ${files.length} file` : ''}
        </p>
      </div>

      {err && (
        <p className="err" role="alert">
          {err}{' '}
          <button className="linkish" onClick={() => void load()}>
            Thử lại
          </button>
        </p>
      )}

      {files && files.length > 6 && (
        <input className="search" type="search" placeholder="Tìm theo tên file" aria-label="Tìm theo tên file" value={q} onChange={(e) => setQ(e.target.value)} />
      )}

      {files === null && !err ? (
        <p className="empty">Đang tải…</p>
      ) : files && files.length === 0 ? (
        <p className="empty">Chưa có file nào. Thả file đầu tiên vào khung phía trên.</p>
      ) : shown.length === 0 && files ? (
        <p className="empty">Không có file nào tên như vậy.</p>
      ) : (
        <ul className="list">
          {shown.map((f) => {
            const live = f.shares.length;
            return (
              <li key={f.id} className="row">
                <Tile name={f.name} />
                <div className="row-main">
                  <p className="name">{f.name}</p>
                  <p className="mono meta">
                    {fmtSize(f.size)} · {fmtDate(f.created_at)}
                    {f.by_name ? ` · ${f.by_name}` : ''}
                  </p>
                </div>
                <div className="row-act">
                  <a className="btn primary" href={`/api/files/${f.id}/raw${f.inline ? '' : '?dl=1'}`} target={f.inline ? '_blank' : undefined} rel="noopener">
                    <Icon name={f.inline ? 'print' : 'down'} /> {f.inline ? 'Mở để in' : 'Tải về'}
                  </a>
                  <button className="ico" aria-label={`Chia sẻ ${f.name}`} onClick={() => setShare(f.id)}>
                    <Icon name="share" />
                    {live > 0 && <b className="dot">{live}</b>}
                  </button>
                  <button className="ico" aria-label={`Đổi tên ${f.name}`} onClick={() => setRename(f)}>
                    <Icon name="edit" />
                  </button>
                  <button className="ico" aria-label={`Xóa ${f.name}`} onClick={() => setRemove(f)}>
                    <Icon name="trash" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ShareDialog file={shareFile} onClose={() => setShare(null)} reload={load} />
      <RenameDialog file={rename} onClose={() => setRename(null)} reload={load} />
      <DeleteDialog file={remove} onClose={() => setRemove(null)} reload={load} />
    </>
  );
}

const DAYS = [
  {d: 1, t: '1 ngày'},
  {d: 7, t: '7 ngày'},
  {d: 30, t: '30 ngày'},
  {d: 0, t: 'Không hết hạn'},
];

function ShareDialog({file, onClose, reload}: {file: FileItem | null; onClose: () => void; reload: () => Promise<void>}) {
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState('');
  const [shorts, setShorts] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');

  useEffect(() => {
    setErr('');
  }, [file?.id]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setErr('');
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Có lỗi, thử lại sau');
    }
    setBusy('');
  };

  return (
    <Modal open={!!file} onClose={onClose} title={file ? `Chia sẻ “${file.name}”` : 'Chia sẻ'}>
      {file && (
        <>
          <p className="fine">Ai có link đều mở được file này, kể cả khi chưa đăng nhập. Hết hạn hoặc thu hồi thì link không còn mở được.</p>
          {file.shares.length > 0 && (
            <ul className="shares">
              {file.shares.map((s) => (
                <li key={s.token}>
                  <p className="mono meta">{expiryText(s.expires_at)}</p>
                  <input className="url" readOnly value={s.url} aria-label="Link chia sẻ" onFocus={(e) => e.currentTarget.select()} />
                  {shorts[s.token] && (
                    <p className="made">
                      <span className="short">{shorts[s.token]}</span>
                      <Copy text={shorts[s.token]} label="Chép link ngắn" />
                    </p>
                  )}
                  <div className="btns">
                    <Copy text={s.url} />
                    {!shorts[s.token] && (
                      <button
                        className="btn ghost sm"
                        disabled={busy === `s${s.token}`}
                        onClick={() =>
                          run(`s${s.token}`, async () => {
                            const r = await api<ShortLink>('POST', '/api/short', {url: s.url, title: file.name});
                            setShorts((m) => ({...m, [s.token]: r.short}));
                          })
                        }
                      >
                        <Icon name="link" /> Rút gọn
                      </button>
                    )}
                    <button
                      className="btn ghost sm danger"
                      disabled={busy === `d${s.token}`}
                      onClick={() =>
                        run(`d${s.token}`, async () => {
                          await api('DELETE', `/api/shares/${s.token}`);
                          await reload();
                        })
                      }
                    >
                      Thu hồi
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <fieldset className="days">
            <legend>Tạo link mới, hạn dùng</legend>
            {DAYS.map((o) => (
              <label key={o.d} className={days === o.d ? 'on' : ''}>
                <input type="radio" name="days" checked={days === o.d} onChange={() => setDays(o.d)} />
                {o.t}
              </label>
            ))}
          </fieldset>
          {err && (
            <p className="err" role="alert">
              {err}
            </p>
          )}
          <button
            className="btn primary wide"
            disabled={busy === 'new'}
            onClick={() =>
              run('new', async () => {
                await api('POST', `/api/files/${file.id}/share`, {days});
                await reload();
              })
            }
          >
            Tạo link chia sẻ
          </button>
        </>
      )}
    </Modal>
  );
}

function RenameDialog({file, onClose, reload}: {file: FileItem | null; onClose: () => void; reload: () => Promise<void>}) {
  return (
    <Modal open={!!file} onClose={onClose} title="Đổi tên file">
      {file && <RenameForm key={file.id} file={file} onClose={onClose} reload={reload} />}
    </Modal>
  );
}

function RenameForm({file, onClose, reload}: {file: FileItem; onClose: () => void; reload: () => Promise<void>}) {
  const [name, setName] = useState(file.name);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api('PATCH', `/api/files/${file.id}`, {name});
      await reload();
      onClose();
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'Có lỗi, thử lại sau');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <label>
        Tên mới
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={200}
          required
          data-autofocus
          onFocus={(e) => {
            // Chọn sẵn phần tên, để nguyên đuôi file.
            const i = file.name.lastIndexOf('.');
            e.currentTarget.setSelectionRange(0, i > 0 ? i : file.name.length);
          }}
        />
      </label>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
      <div className="btns end">
        <button type="button" className="btn ghost" onClick={onClose}>
          Hủy
        </button>
        <button className="btn primary" disabled={busy}>
          Lưu
        </button>
      </div>
    </form>
  );
}

function DeleteDialog({file, onClose, reload}: {file: FileItem | null; onClose: () => void; reload: () => Promise<void>}) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setErr('');
    setBusy(false);
  }, [file]);
  return (
    <Modal open={!!file} onClose={onClose} title="Xóa file?">
      {file && (
        <>
          <p>
            Xóa <b>{file.name}</b>? Các link chia sẻ của file này cũng mất tác dụng. Không khôi phục được.
          </p>
          {err && (
            <p className="err" role="alert">
              {err}
            </p>
          )}
          <div className="btns end">
            <button className="btn ghost" onClick={onClose}>
              Giữ lại
            </button>
            <button
              className="btn danger-fill"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api('DELETE', `/api/files/${file.id}`);
                  await reload();
                  toast('Đã xóa file');
                  onClose();
                } catch (x) {
                  setErr(x instanceof Error ? x.message : 'Có lỗi, thử lại sau');
                  setBusy(false);
                }
              }}
            >
              Xóa file
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
