import {useEffect, useState} from 'react';
import {api, setUnauth, type User} from './api';
import {Icon} from './Modal';
import Links from './Links';
import Login from './Login';
import Tray from './Tray';
import {Toaster} from './toast';

type Tab = 'files' | 'links';
const ADMIN_URL = 'https://admin.songanhdigital.io.vn';

export function Mark({size = 22}: {size?: number}) {
  return (
    <svg className="reg" viewBox="0 0 32 32" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="16" cy="16" r="7" />
      <path d="M16 2v9M16 21v9M2 16h9M21 16h9" />
    </svg>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>(location.hash === '#links' ? 'links' : 'files');

  useEffect(() => {
    setUnauth(() => setUser(null));
    api<{user: User | null}>('GET', '/api/me')
      .then((r) => setUser(r.user))
      .catch(() => setUser(null));
  }, []);

  const go = (t: Tab) => {
    setTab(t);
    history.replaceState(null, '', t === 'links' ? '#links' : location.pathname);
  };

  const logout = async () => {
    await api('POST', '/api/logout').catch(() => {});
    setUser(null);
  };

  if (user === undefined) return <div className="boot" aria-busy="true" />;
  if (!user) return <><Login onDone={setUser} /><Toaster /></>;

  const adult = user.role === 'admin' || user.role === 'adult';
  return (
    <>
      <div className="page">
        <header className="top">
          <div className="brand">
            <Mark />
            <span>khay in</span>
          </div>
          <div className="who">
            <span>{user.display_name}</span>
            <button className="linkish" onClick={logout}>
              Thoát
            </button>
          </div>
          {adult && !user.must_change && (
            <nav className="tabs" aria-label="Mục chính">
              <button aria-current={tab === 'files' ? 'page' : undefined} onClick={() => go('files')}>
                <Icon name="print" /> Tệp
              </button>
              <button aria-current={tab === 'links' ? 'page' : undefined} onClick={() => go('links')}>
                <Icon name="link" /> Link rút gọn
              </button>
            </nav>
          )}
        </header>
        {user.must_change ? (
          <p className="notice">
            Cần đổi mật khẩu trước khi dùng. Hãy đăng nhập ở <a href={ADMIN_URL}>trang quản lý gia đình</a> để đổi, rồi quay lại đây.
          </p>
        ) : !adult ? (
          <p className="notice">Tài khoản này không dùng được trang này. Hãy đăng nhập bằng tài khoản người lớn.</p>
        ) : tab === 'files' ? (
          <Tray />
        ) : (
          <Links />
        )}
      </div>
      <Toaster />
    </>
  );
}
