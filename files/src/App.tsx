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
    <svg className="reg" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="mk" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4558f0" />
          <stop offset="1" stopColor="#7a4df2" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#mk)" />
      <path d="M9 21.5h13.2a4.3 4.3 0 0 0 .7-8.55A6.3 6.3 0 0 0 10.8 11.7 5 5 0 0 0 9 21.5z" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M16 20v-6m-2.6 2.4L16 13.8l2.6 2.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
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
            <span>Kho file</span>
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
                <Icon name="folder" /> Tệp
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
