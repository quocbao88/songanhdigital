import {useState, type FormEvent} from 'react';
import {api, errText} from '../api';
import {parseHomework} from '../homework';
import {ImageText} from '../ocr';
import {useMembers} from '../shared';
import {Sheet} from '../ui';

type Existing = {text: string; due: string | null; assignee_id: number | null};
type Row = {text: string; due: string; on?: boolean};

/** Dán tin nhắn dặn dò → xem, sửa từng việc → thêm vào việc của bé (không gian Gia đình). */
export function PasteHomework({todos, today, onSaved}: {todos: Existing[]; today: string; onSaved: () => Promise<void>}) {
  const members = useMembers();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [who, setWho] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const assignee = who ?? String(members.find((m) => m.role === 'child')?.id ?? '');
  const has = (r: Row) => todos.some((t) => t.text === r.text.trim() && t.due === (r.due || null) && String(t.assignee_id ?? '') === assignee);
  // Việc đã thêm rồi (dán lại cùng tin) thì bỏ chọn sẵn, người dùng vẫn chọn lại được.
  const checked = (r: Row) => r.on ?? !has(r);
  const picked = rows.filter((r) => checked(r) && r.text.trim());
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? {...r, ...patch} : r)));

  const paste = (value: string) => {
    setMessage(value);
    setRows(parseHomework(value, today));
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      for (const r of picked)
        await api('/todos', {body: {text: r.text.trim(), assignee_id: assignee ? Number(assignee) : null, due: r.due || null, repeat: '', space: 'family'}});
      paste('');
      setOpen(false);
    } catch (err) {
      setError(errText(err));
    }
    // Lỗi giữa chừng: tải lại để các việc đã thêm hiện là "đã có", bấm thêm lần nữa không bị trùng.
    await onSaved();
    setBusy(false);
  };

  return (
    <>
      <button type="button" className="btn btn-plain small start" onClick={() => setOpen(true)}>
        📋 Dán tin cô giáo
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Bài về nhà">
        <form className="stack" onSubmit={save}>
          <label className="field">
            <span>Tin nhắn của cô (dán cả tin, nhiều tin cũng được)</span>
            <textarea rows={5} value={message} onChange={(e) => paste(e.target.value)} autoFocus />
          </label>
          <ImageText label="Đọc từ ảnh chụp tin" onText={(texts) => paste([message, ...texts].filter(Boolean).join('\n'))} />
          <label className="field">
            <span>Người làm</span>
            <select value={assignee} onChange={(e) => setWho(e.target.value)}>
              <option value="">Chưa giao</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name}
                </option>
              ))}
            </select>
          </label>
          {members.length > 0 && !members.some((m) => m.role === 'child') && (
            <p className="muted small-text">Chưa có tài khoản Trẻ em. Tạo ở Cài đặt để bé tự đăng nhập và tích bài.</p>
          )}
          {message.trim() && !rows.length && <p className="muted">Không thấy việc nào. Mỗi việc nên nằm trên một dòng, bắt đầu bằng ✅, dấu - hoặc "Đọc", "Làm"…</p>}
          <ul className="hw-list">
            {rows.map((r, i) => (
              <li key={i}>
                <input type="checkbox" checked={checked(r)} onChange={(e) => set(i, {on: e.target.checked})} aria-label={`Thêm việc ${i + 1}`} />
                <textarea rows={2} value={r.text} maxLength={500} onChange={(e) => set(i, {text: e.target.value})} aria-label={`Nội dung việc ${i + 1}`} />
                <label className="hw-due">
                  <span className="muted small-text">{has(r) ? 'Đã có · hạn' : 'Hạn'}</span>
                  <input type="date" value={r.due} onChange={(e) => set(i, {due: e.target.value})} />
                </label>
              </li>
            ))}
          </ul>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="sheet-actions">
            <button className="btn btn-primary" disabled={busy || !picked.length}>
              {busy ? 'Đang thêm…' : picked.length ? `Thêm ${picked.length} việc` : 'Thêm việc'}
            </button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
