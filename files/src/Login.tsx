import {useState, type FormEvent} from 'react';
import {api, type User} from './api';
import {Mark} from './App';

export default function Login({onDone}: {onDone: (u: User) => void}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api<{user: User}>('POST', '/api/login', {username, password});
      onDone(r.user);
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'Không đăng nhập được');
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <div className="brand big">
        <Mark size={56} />
        <span>Kho file</span>
      </div>
      <p className="tag">Tải file lên, mở hoặc in ở bất kỳ máy nào.</p>
      <form onSubmit={submit}>
        <label>
          Tên đăng nhập
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required />
        </label>
        <label>
          Mật khẩu
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
        <button className="btn primary wide" disabled={busy}>
          {busy ? 'Đang vào…' : 'Đăng nhập'}
        </button>
      </form>
      <p className="fine">Dùng chung tài khoản với trang quản lý gia đình.</p>
    </main>
  );
}
