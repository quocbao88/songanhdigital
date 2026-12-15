import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {ROLE_LABEL, api, errText, type Role, type User} from './api';
import {Calendar} from './pages/Calendar';
import {Docs} from './pages/Docs';
import {Home} from './pages/Home';
import {Money} from './pages/Money';
import {PasswordForm, Settings} from './pages/Settings';
import {Icon} from './icons';

type Tab = 'notes' | 'calendar' | 'money' | 'docs' | 'settings';
type TabDef = {id: Tab; label: string; short?: string; roles: Role[]};
const ALL: Role[] = ['admin', 'adult', 'child', 'guest'];
const ADULTS: Role[] = ['admin', 'adult'];
const TABS: TabDef[] = [
  {id: 'notes', label: 'Việc & ghi chú', short: 'Việc', roles: ALL},
  {id: 'calendar', label: 'Lịch', roles: ALL},
  {id: 'money', label: 'Thu chi', roles: ADULTS},
  {id: 'docs', label: 'Tài liệu', roles: ADULTS},
  {id: 'settings', label: 'Cài đặt', roles: ALL},
];

/** Logo: chữ SA trên nền màu chuyển, kèm tên. */
function Brand({compact}: {compact?: boolean}) {
  return (
    <span className={`brand-mark${compact ? ' compact' : ''}`}>
      <span className="logo" aria-hidden="true">
        SA
      </span>
      <span className="brand-text">
        <strong>Song Anh</strong>
        <span>Gia đình</span>
      </span>
    </span>
  );
}

function Login({onDone}: {onDone: (u: User) => void}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api<{user: User}>('/login', {body: {username, password}});
      onDone(r.user);
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <form className="card auth-card" onSubmit={submit}>
        <Brand />
        <div>
          <h1>Chào mừng về nhà</h1>
          <p className="muted">Đăng nhập để xem việc, lịch và thu chi của cả nhà.</p>
        </div>
        <label className="field">
          <span>Tên đăng nhập</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required />
        </label>
        <label className="field">
          <span>Mật khẩu</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        <p className="error" role="alert">
          {error}
        </p>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
    </main>
  );
}

function ForceChange({user, onDone, onLogout}: {user: User; onDone: () => void; onLogout: () => void}) {
  return (
    <main className="auth">
      <div className="card auth-card">
        <Brand />
        <h1>Đặt mật khẩu mới</h1>
        <p className="muted">
          Chào {user.display_name}. Tài khoản đang dùng mật khẩu tạm, hãy đặt mật khẩu riêng (ít nhất 8 ký tự) trước khi tiếp tục.
        </p>
        <PasswordForm onDone={onDone} />
        <button className="btn btn-plain" onClick={onLogout}>
          Đăng xuất
        </button>
      </div>
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem('tab') as Tab) || 'notes');
  const tabs = user ? TABS.filter((t) => t.roles.includes(user.role)) : [];
  // Tab đã nhớ nhưng vai trò hiện tại không có (ví dụ đổi tài khoản trên cùng máy): về trang đầu.
  const current: Tab = tabs.some((t) => t.id === tab) ? tab : 'notes';

  const loadMe = useCallback(async () => {
    try {
      const r = await api<{user: User | null}>('/me');
      setUser(r.user ?? null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    loadMe();
    const lost = () => setUser(null);
    // Trang con mở tab khác (ví dụ thẻ Sổ vàng ở trang đầu mở Thu chi): window.dispatchEvent(new CustomEvent('app:tab', {detail: 'money'})).
    const go = (e: Event) => setTab((e as CustomEvent<Tab>).detail);
    window.addEventListener('auth:lost', lost);
    window.addEventListener('app:tab', go);
    return () => {
      window.removeEventListener('auth:lost', lost);
      window.removeEventListener('app:tab', go);
    };
  }, [loadMe]);

  useEffect(() => {
    localStorage.setItem('tab', tab);
    window.scrollTo(0, 0);
  }, [tab]);

  const logout = async () => {
    try {
      await api('/logout', {method: 'POST', body: {}});
    } finally {
      setUser(null);
    }
  };

  if (user === undefined) return <main className="auth muted">Đang tải…</main>;
  if (user === null) return <Login onDone={setUser} />;
  if (user.must_change) return <ForceChange user={user} onDone={loadMe} onLogout={logout} />;

  const initial = user.display_name.trim().charAt(0).toUpperCase() || '?';
  return (
    <div className="shell" data-tab={current}>
      <nav className="rail" aria-label="Chức năng">
        <span className="rail-brand">
          <Brand />
        </span>
        {tabs.map((t) => (
          <button key={t.id} className="rail-item" data-id={t.id} aria-current={current === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <span className="rail-ico">
              <Icon name={t.id} size={20} />
            </span>
            <span>{t.short ?? t.label}</span>
          </button>
        ))}
        <div className="rail-foot">
          <button className="rail-user" onClick={() => setTab('settings')} aria-label={`${user.display_name}: tài khoản và cài đặt`}>
            <span className="avatar" aria-hidden="true">
              {initial}
            </span>
            <span className="rail-user-text">
              <strong>{user.display_name}</strong>
              <span>{ROLE_LABEL[user.role]}</span>
            </span>
          </button>
          <button className="rail-item rail-out" onClick={logout}>
            <span className="rail-ico">
              <Icon name="logout" size={20} />
            </span>
            <span>Thoát</span>
          </button>
        </div>
      </nav>
      <header className="top">
        <div className="top-inner">
          <Brand compact />
          <button className="who" onClick={() => setTab('settings')} aria-label={`${user.display_name}: tài khoản và cài đặt`}>
            <span className="avatar" aria-hidden="true">
              {initial}
            </span>
          </button>
        </div>
      </header>

      <main className="page">
        {current === 'notes' && <Home user={user} />}
        {current === 'calendar' && <Calendar user={user} />}
        {current === 'money' && <Money />}
        {current === 'docs' && <Docs />}
        {current === 'settings' && <Settings user={user} onLogout={logout} />}
      </main>

      <nav className="tabbar" aria-label="Chức năng">
        {/* Trên điện thoại, Cài đặt mở từ ảnh đại diện ở đầu trang để thanh tab gọn. */}
        {tabs
          .filter((t) => t.id !== 'settings')
          .map((t) => (
            <button key={t.id} data-id={t.id} aria-current={current === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <span className="tab-ico">
                <Icon name={t.id} />
              </span>
              {t.short ?? t.label}
            </button>
          ))}
      </nav>
    </div>
  );
}
