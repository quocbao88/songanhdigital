import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {api, daysBetween, errText, fmtDay, isAdult, type User} from '../api';
import {useMembers, type Scope} from '../shared';
import {Listening, MicButton, tidySpeech, useDictation} from '../voice';
import {Icon} from '../icons';
import {SUBJECT_PREFIX} from '../homework';
import {PasteHomework} from './Homework';

type Todo = {
  id: number;
  text: string;
  done: number;
  scope: Scope;
  assignee_id: number | null;
  assignee_name: string | null;
  due: string | null;
  repeat: string;
  by_name: string | null;
};
type Fields = {text: string; assignee_id: string; due: string; repeat: string};

export const REPEATS: {id: string; label: string}[] = [
  {id: '', label: 'Không lặp'},
  {id: 'daily', label: 'Hằng ngày'},
  {id: 'weekly', label: 'Hằng tuần'},
  {id: 'monthly', label: 'Hằng tháng'},
  {id: 'yearly', label: 'Hằng năm'},
];
const repeatLabel = (r: string) => REPEATS.find((x) => x.id === r)?.label ?? '';
const blank: Fields = {text: '', assignee_id: '', due: '', repeat: ''};

/** "Quá hạn 2 ngày", "Hôm nay", "Ngày mai", "Thứ Sáu 12/12"… */
function dueText(due: string, today: string) {
  const d = daysBetween(today, due);
  if (d < 0) return {text: d === -1 ? 'Quá hạn từ hôm qua' : `Quá hạn ${-d} ngày`, tone: 'late'};
  if (d === 0) return {text: 'Hôm nay', tone: 'today'};
  if (d === 1) return {text: 'Ngày mai', tone: 'soon'};
  if (d < 7) {
    const wd = new Date(`${due}T00:00:00`).toLocaleDateString('vi-VN', {weekday: 'long'});
    return {text: `${wd[0].toUpperCase()}${wd.slice(1)} ${fmtDay(due)}`, tone: 'soon'};
  }
  return {text: fmtDay(due), tone: ''};
}

function TodoFields({f, set, space, me}: {f: Fields; set: (f: Fields) => void; space: Scope; me: User}) {
  const members = useMembers();
  return (
    <div className="todo-opts">
      {space === 'family' ? (
        <label className="field">
          <span>Người làm</span>
          <select value={f.assignee_id} onChange={(e) => set({...f, assignee_id: e.target.value})}>
            <option value="">Chưa giao</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === me.id ? `${m.display_name} (tôi)` : m.display_name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="field">
        <span>Hạn</span>
        <input type="date" value={f.due} onChange={(e) => set({...f, due: e.target.value})} />
      </label>
      <label className="field">
        <span>Lặp lại</span>
        <select value={f.repeat} onChange={(e) => set({...f, repeat: e.target.value})}>
          {REPEATS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

const payload = (f: Fields, space: Scope) => ({
  text: f.text,
  assignee_id: space === 'family' && f.assignee_id ? Number(f.assignee_id) : null,
  due: f.due || null,
  repeat: f.repeat,
  space,
});

export function Todos({user, space}: {user: User; space: Scope}) {
  const adult = isAdult(user);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [today, setToday] = useState('');
  const [form, setForm] = useState<Fields>(blank);
  const [more, setMore] = useState(false);
  const [edit, setEdit] = useState<(Fields & {id: number}) | null>(null);
  const [filter, setFilter] = useState<'all' | 'mine' | 'late'>('all');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const dict = useDictation(30_000);

  const load = useCallback(async () => {
    try {
      const r = await api<{todos: Todo[]; today: string}>(`/todos?space=${adult ? space : 'family'}`);
      setTodos(r.todos);
      setToday(r.today);
    } catch (e) {
      setError(errText(e));
    }
  }, [space, adult]);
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

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!form.text.trim()) return;
    run(async () => {
      await api('/todos', {body: payload(form, space)});
      setForm({...blank, assignee_id: form.assignee_id});
    });
  };

  const toggle = (t: Todo) =>
    run(async () => {
      setNote('');
      await api(`/todos/${t.id}`, {method: 'PUT', body: {done: !t.done}});
      if (!t.done && t.repeat) setNote(`“${t.text}” lặp ${repeatLabel(t.repeat).toLowerCase()}: đã thêm lần tiếp theo.`);
    });

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    run(async () => {
      await api(`/todos/${edit.id}`, {method: 'PUT', body: payload(edit, space)});
      setEdit(null);
    });
  };

  const open = todos.filter((t) => !t.done);
  const late = open.filter((t) => t.due && t.due < today);
  const mine = open.filter((t) => t.assignee_id === user.id);
  const shown = filter === 'late' ? late : filter === 'mine' ? mine : open;
  const done = todos.filter((t) => t.done);

  const meta = (t: Todo) => {
    const due = t.due && !t.done ? dueText(t.due, today) : null;
    return (
      <span className="todo-meta">
        {due && <span className={`tag ${due.tone}`}>{due.text}</span>}
        {t.repeat && <span className="tag">↻ {repeatLabel(t.repeat)}</span>}
        {adult && t.assignee_name && <span className="tag">{t.assignee_id === user.id ? 'Tôi' : t.assignee_name}</span>}
      </span>
    );
  };

  return (
    <section className="card">
      <div className="section-head flat">
        <h2>{adult ? 'Việc cần làm' : 'Việc của mình'}</h2>
        {adult && open.length > 0 && (
          <div className="chips" role="group" aria-label="Lọc việc">
            <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
              Tất cả {open.length}
            </button>
            {space === 'family' && (
              <button aria-pressed={filter === 'mine'} onClick={() => setFilter('mine')}>
                Của tôi {mine.length}
              </button>
            )}
            <button aria-pressed={filter === 'late'} onClick={() => setFilter('late')}>
              Quá hạn {late.length}
            </button>
          </div>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {adult && (
        <form className="stack todo-add" onSubmit={add}>
          {dict.listening && <Listening text={dict.text} onStop={dict.stop} onCancel={dict.cancel} hint="Đang nghe… nói việc cần làm" />}
          <div className="row" hidden={dict.listening}>
            <MicButton label="Nói việc cần làm" onClick={() => dict.start((t) => setForm((f) => ({...f, text: tidySpeech(t).replace(/\n/g, ' ')})))} />
            <input className="grow" value={form.text} onChange={(e) => setForm({...form, text: e.target.value})} placeholder="Thêm việc, ví dụ: mua sữa cho bé" aria-label="Việc mới" maxLength={500} />
            <button className="btn btn-primary add-btn" aria-label="Thêm">
              <Icon name="plus" size={20} />
              <span className="add-label">Thêm</span>
            </button>
          </div>
          {dict.error && (
            <p className="error" role="alert">
              {dict.error}
            </p>
          )}
          {more ? (
            <TodoFields f={form} set={setForm} space={space} me={user} />
          ) : (
            <button type="button" className="btn btn-plain small start" onClick={() => setMore(true)}>
              + Hạn, người làm, lặp lại
            </button>
          )}
        </form>
      )}
      {adult && space === 'family' && today && <PasteHomework todos={todos} today={today} onSaved={load} />}

      <p className="ok" role="status">
        {note}
      </p>

      <ul className="todos">
        {shown.map((t) =>
          edit?.id === t.id ? (
            <li key={t.id} className="todo-edit">
              <form className="stack" onSubmit={save}>
                <input value={edit.text} onChange={(e) => setEdit({...edit, text: e.target.value})} aria-label="Nội dung việc" maxLength={500} autoFocus required />
                <TodoFields f={edit} set={(f) => setEdit({...edit, ...f})} space={space} me={user} />
                <div className="row end">
                  <button type="button" className="btn btn-plain" onClick={() => setEdit(null)}>
                    Hủy
                  </button>
                  <button className="btn btn-primary">Lưu</button>
                </div>
              </form>
            </li>
          ) : (
            <li key={t.id}>
              <label>
                <input type="checkbox" checked={false} onChange={() => toggle(t)} />
                <span className="todo-text">
                  {/* Bài về nhà ghi "Môn: nội dung": hiện môn thành nhãn cho bé dễ nhìn. */}
                  {SUBJECT_PREFIX.test(t.text) ? (
                    <span>
                      <span className="tag subj">{t.text.replace(SUBJECT_PREFIX, '$1')}</span> {t.text.replace(SUBJECT_PREFIX, '$2')}
                    </span>
                  ) : (
                    <span>{t.text}</span>
                  )}
                  {meta(t)}
                </span>
              </label>
              {adult && (
                <>
                  <button
                    className="icon-btn"
                    aria-label={`Sửa: ${t.text}`}
                    onClick={() => setEdit({id: t.id, text: t.text, assignee_id: t.assignee_id ? String(t.assignee_id) : '', due: t.due ?? '', repeat: t.repeat})}
                  >
                    ✎
                  </button>
                  <button className="icon-btn" aria-label={`Xóa: ${t.text}`} onClick={() => run(() => api(`/todos/${t.id}`, {method: 'DELETE'}))}>
                    <Icon name="x" size={18} />
                  </button>
                </>
              )}
            </li>
          ),
        )}
        {!shown.length && <li className="muted">{filter === 'late' ? 'Không có việc quá hạn.' : filter === 'mine' ? 'Chưa có việc nào giao cho bạn.' : 'Không còn việc nào. Tuyệt!'}</li>}
      </ul>

      {done.length > 0 && (
        <details className="done-list">
          <summary>Đã xong ({done.length})</summary>
          <ul className="todos">
            {done.map((t) => (
              <li key={t.id} className="is-done">
                <label>
                  <input type="checkbox" checked onChange={() => toggle(t)} />
                  <span className="todo-text">
                    <span>{t.text}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {adult && (
            <button className="btn btn-plain" onClick={() => run(() => api('/todos/clear-done', {body: {space}}))}>
              Xóa các việc đã xong
            </button>
          )}
        </details>
      )}
    </section>
  );
}
