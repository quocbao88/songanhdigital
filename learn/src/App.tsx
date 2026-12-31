import {useEffect, useState} from 'react';
import {api, setSignedIn, type User} from './api';
import {Home} from './Home';
import {Login} from './Login';

const ADMIN_URL = 'https://admin.songanhdigital.io.vn';
/** Máy này từng đăng nhập: mất mạng thì chờ tài khoản, không lặng lẽ chuyển sang tiến độ trên máy. */
const HAD_USER = 'learn-user';

export default function App() {
  // null: học không đăng nhập (mặc định).
  const [user, setUserState] = useState<User | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [login, setLogin] = useState(false);

  const setUser = (u: User | null) => {
    setSignedIn(!!u && !u.must_change);
    if (u) localStorage.setItem(HAD_USER, '1');
    else localStorage.removeItem(HAD_USER);
    setUserState(u);
    setLogin(false);
  };
  const check = () => {
    setError('');
    api<{user: User | null}>('me')
      .then((r) => setUser(r.user))
      .catch((e) => (localStorage.getItem(HAD_USER) ? setError(e instanceof Error ? e.message : 'Không kết nối được') : setUser(null)));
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
          <a className="brand" href="#">
            🏫 Song Anh học
          </a>
          <span className="hello">{user ? `Chào ${user.display_name}` : ''}</span>
          {user && (
            <button className="btn btn-plain small" onClick={logout}>
              Đăng xuất
            </button>
          )}
          {user === null && !login && (
            <button className="btn btn-plain small" onClick={() => setLogin(true)}>
              Bố mẹ đăng nhập
            </button>
          )}
        </div>
      </header>
      {/* Trang học tự đặt data-kid (phòng thi Hương phải bỏ ra được); lúc chờ, báo lỗi và đăng nhập thì đặt ở đây. */}
      <main className="page" data-kid={user === undefined || login || user?.must_change ? '' : undefined}>
        {error && user === undefined ? (
          <div className="card">
            <p className="error">{error}</p>
            <button className="btn btn-primary" onClick={check}>
              Thử lại
            </button>
            <button className="btn btn-plain" onClick={() => setUser(null)}>
              Học luôn, không đăng nhập
            </button>
          </div>
        ) : user === undefined ? (
          <p className="muted">Đang mở…</p>
        ) : login ? (
          <Login onIn={setUser} onCancel={() => setLogin(false)} />
        ) : user?.must_change ? (
          <div className="card">
            <h1 className="page-title">Cần đổi mật khẩu trước</h1>
            <p>
              Tài khoản này đang dùng mật khẩu tạm. Bố mẹ mở <a href={ADMIN_URL}>trang quản lý gia đình</a>, đăng nhập và đổi mật khẩu, rồi quay lại đây đăng nhập.
            </p>
            <button className="btn btn-primary" onClick={logout}>
              Học luôn, không đăng nhập
            </button>
          </div>
        ) : (
          <Home key={user?.id ?? 0} user={user} />
        )}
      </main>
    </div>
  );
}
