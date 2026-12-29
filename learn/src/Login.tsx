/** Đăng nhập bằng tài khoản của trang quản lý gia đình (dùng chung một bộ tài khoản). */
import {useState} from 'react';
import {api, type User} from './api';

export function Login({onIn, onCancel}: {onIn: (u: User) => void; onCancel: () => void}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card login"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          const r = await api<{user: User}>('login', {username, password});
          onIn(r.user);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Không đăng nhập được');
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1 className="page-title">Đăng nhập (không bắt buộc)</h1>
      <p className="muted">Dùng tài khoản đã tạo ở trang quản lý gia đình để lưu tiến độ chung giữa các máy, nhận báo cáo tuần và có cô AI nhận xét. Không đăng nhập vẫn học được mọi bài.</p>
      <label>
        <span>Tên đăng nhập</span>
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      </label>
      <label>
        <span>Mật khẩu</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary" disabled={busy}>
        {busy ? 'Đang vào…' : 'Đăng nhập'}
      </button>
      <button type="button" className="btn btn-plain" onClick={onCancel}>
        Học luôn, không đăng nhập
      </button>
    </form>
  );
}
