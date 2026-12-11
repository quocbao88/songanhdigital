import {useEffect, useState} from 'react';
import {api, type AiLeft, type User} from './api';
import {Home} from './Home';
import {Login} from './Login';

const ADMIN_URL = 'https://admin.songanhdigital.io.vn';

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [error, setError] = useState('');

  const check = () => {
    setError('');
    api<{user: User | null; ai?: AiLeft}>('me')
      .then((r) => setUser(r.user))
      .catch((e) => setError(e instanceof Error ? e.message : 'Không kết nối được'));
  };
  useEffect(check, []);

  const logout = async () => {
    try {
      await api('logout', {});
    } catch {
      /* vẫn đăng xuất trên máy */
    }
    setUser(null);
  };

  return (
    <div className="shell learn-site">
      <header className="top">
        <div className="top-inner">
          <div className="top-title">
            <span className="hello">{user ? `Chào ${user.display_name}` : 'Học cùng bé'}</span>
            <span className="brand">Song Anh học</span>
          </div>
          {user && (
            <button className="btn btn-plain small" onClick={logout}>
              Đăng xuất
            </button>
          )}
        </div>
      </header>
      <main className="page">
        {error && user === undefined ? (
          <div className="card">
            <p className="error">{error}</p>
            <button className="btn btn-primary" onClick={check}>
              Thử lại
            </button>
          </div>
        ) : user === undefined ? (
          <p className="muted">Đang mở…</p>
        ) : user === null ? (
          <Login onIn={setUser} />
        ) : user.must_change ? (
          <div className="card">
            <h1 className="page-title">Cần đổi mật khẩu trước</h1>
            <p>
              Tài khoản này đang dùng mật khẩu tạm. Bố mẹ mở <a href={ADMIN_URL}>trang quản lý gia đình</a>, đăng nhập và đổi mật khẩu, rồi quay lại đây đăng nhập.
            </p>
            <button className="btn btn-primary" onClick={logout}>
              Đã đổi, đăng nhập lại
            </button>
          </div>
        ) : (
          <Home user={user} />
        )}
      </main>
    </div>
  );
}
