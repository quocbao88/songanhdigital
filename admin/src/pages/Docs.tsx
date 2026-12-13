import {useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent} from 'react';
import {api, errText, fmtDate} from '../api';
import {ShortLinks} from './ShortLinks';
import {MAX_FILE, SpaceSwitch, downloadFile, uploadFile, useSpace} from '../shared';

type Link = {id: number; title: string; url: string; tag: string; created_at: number; by_name: string | null};
type FileRow = {id: number; name: string; type: string; size: number; chunks: number; created_at: number; by_name: string | null};

const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function Docs() {
  const [space, setSpace] = useSpace();
  const [links, setLinks] = useState<Link[]>([]);
  const [files, setFiles] = useState<FileRow[]>([]);
  const [form, setForm] = useState({title: '', url: '', tag: ''});
  const [filter, setFilter] = useState('');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [l, f] = await Promise.all([api<{links: Link[]}>(`/links?space=${space}`), api<{files: FileRow[]}>(`/files?space=${space}`)]);
      setLinks(l.links);
      setFiles(f.files);
    } catch (e) {
      setError(errText(e));
    }
  }, [space]);
  useEffect(() => {
    load();
  }, [load]);

  const tags = useMemo(() => [...new Set(links.map((l) => l.tag).filter(Boolean))].sort(), [links]);
  const shown = filter ? links.filter((l) => l.tag === filter) : links;

  const addLink = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const url = /^https?:\/\//i.test(form.url) ? form.url : `https://${form.url}`;
      await api('/links', {body: {...form, url, space}});
      setForm({title: '', url: '', tag: form.tag});
      await load();
    } catch (err) {
      setError(errText(err));
    }
  };

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const list = [...(input.files ?? [])];
    input.value = '';
    setError('');
    for (const file of list) {
      if (file.size > MAX_FILE) {
        setError(`"${file.name}" lớn hơn 10 MB, chưa tải lên được.`);
        continue;
      }
      try {
        await uploadFile(file, file.name, {space}, (pct) => setProgress(`Đang tải "${file.name}" ${pct}%`));
      } catch (err) {
        setError(`"${file.name}": ${errText(err)}`);
      }
    }
    setProgress('');
    await load();
  };

  const download = async (f: FileRow) => {
    setError('');
    try {
      const url = URL.createObjectURL(await downloadFile(f, (pct) => setProgress(`Đang tải về "${f.name}" ${pct}%`)));
      const a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setError(errText(e));
    } finally {
      setProgress('');
    }
  };

  const del = async (path: string, label: string) => {
    if (!confirm(`Xóa "${label}"? Không thể hoàn tác.`)) return;
    try {
      await api(path, {method: 'DELETE'});
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <>
      <h1 className="page-title">Kho link & tài liệu</h1>
      <SpaceSwitch space={space} onChange={setSpace} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <ShortLinks />

      <section className="card">
        <h2>Tài liệu</h2>
        <p className="muted">Hóa đơn, giấy tờ scan, file PDF… mỗi file tối đa 10 MB.</p>
        <label className="btn btn-secondary file-pick">
          + Tải file lên
          <input type="file" multiple onChange={upload} disabled={!!progress} />
        </label>
        <p className="muted" role="status">
          {progress}
        </p>
        <ul className="list">
          {files.map((f) => (
            <li key={f.id}>
              <button className="list-main" onClick={() => download(f)} disabled={!!progress}>
                <strong>📄 {f.name}</strong>
                <span className="muted">
                  {size(f.size)} · {f.by_name ?? ''} · {fmtDate(f.created_at)}
                </span>
              </button>
              <button className="icon-btn" aria-label={`Xóa ${f.name}`} onClick={() => del(`/files/${f.id}`, f.name)}>
                🗑
              </button>
            </li>
          ))}
          {!files.length && <li className="muted">Chưa có tài liệu.</li>}
        </ul>
      </section>

      <section className="card">
        <h2>Link</h2>
        <form className="link-form" onSubmit={addLink}>
          <input value={form.url} onChange={(e) => setForm({...form, url: e.target.value})} placeholder="Đường dẫn, ví dụ shopee.vn/…" aria-label="Đường dẫn" required />
          <input value={form.title} onChange={(e) => setForm({...form, title: e.target.value})} placeholder="Tên (không bắt buộc)" aria-label="Tên" maxLength={200} />
          <input value={form.tag} onChange={(e) => setForm({...form, tag: e.target.value})} placeholder="Nhãn, ví dụ Học" aria-label="Nhãn" maxLength={40} list="tags" />
          <datalist id="tags">
            {tags.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <button className="btn btn-primary">Lưu link</button>
        </form>
        {tags.length > 0 && (
          <div className="chips" role="group" aria-label="Lọc theo nhãn">
            <button aria-pressed={!filter} onClick={() => setFilter('')}>
              Tất cả
            </button>
            {tags.map((t) => (
              <button key={t} aria-pressed={filter === t} onClick={() => setFilter(t)}>
                {t}
              </button>
            ))}
          </div>
        )}
        <ul className="list">
          {shown.map((l) => (
            <li key={l.id}>
              <a className="list-main" href={l.url} target="_blank" rel="noopener noreferrer">
                <strong>🔗 {l.title}</strong>
                <span className="muted">
                  {l.tag ? `${l.tag} · ` : ''}
                  {new URL(l.url).hostname}
                </span>
              </a>
              <button className="icon-btn" aria-label={`Xóa link ${l.title}`} onClick={() => del(`/links/${l.id}`, l.title)}>
                🗑
              </button>
            </li>
          ))}
          {!shown.length && <li className="muted">Chưa có link.</li>}
        </ul>
      </section>
    </>
  );
}
