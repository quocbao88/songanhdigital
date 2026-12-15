import {useCallback, useEffect, useState, type CSSProperties, type FormEvent} from 'react';
import {ROLE_LABEL, api, errText, isAdult, type Role, type User} from '../api';
import {dropMembers} from '../shared';
import {THEMES, useTheme} from '../theme';
import {Icon} from '../icons';
import {IconLabel} from '../ui';

export function PasswordForm({onDone}: {onDone?: () => void}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState<{ok: boolean; text: string} | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== again) return setMsg({ok: false, text: 'Hai lần nhập mật khẩu mới không khớp'});
    try {
      await api('/password', {body: {current, next}});
      setCurrent('');
      setNext('');
      setAgain('');
      setMsg({ok: true, text: 'Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.'});
      onDone?.();
    } catch (err) {
      setMsg({ok: false, text: errText(err)});
    }
  };

  return (
    <form className="stack" onSubmit={submit}>
      <label className="field">
        <span>Mật khẩu hiện tại</span>
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
      </label>
      <label className="field">
        <span>Mật khẩu mới (ít nhất 8 ký tự)</span>
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required />
      </label>
      <label className="field">
        <span>Nhập lại mật khẩu mới</span>
        <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={8} required />
      </label>
      {msg && (
        <p className={msg.ok ? 'ok' : 'error'} role="status">
          {msg.text}
        </p>
      )}
      <button className="btn btn-primary">Đổi mật khẩu</button>
    </form>
  );
}

type Member = {id: number; username: string; display_name: string; role: Role; must_change: number};

const ROLE_HINT: Record<Role, string> = {
  admin: 'Dùng mọi phần, thêm/xóa thành viên',
  adult: 'Dùng mọi phần, có không gian cá nhân và công việc riêng',
  child: 'Việc được giao, lịch gia đình, học tiếng Anh',
  guest: 'Việc được giao và lịch gia đình (ví dụ ông bà, người giúp việc)',
};
const ROLES = Object.keys(ROLE_LABEL) as Role[];

function Members({me}: {me: User}) {
  const [list, setList] = useState<Member[]>([]);
  const [form, setForm] = useState({username: '', display_name: '', password: '', role: 'adult' as Role});
  const [msg, setMsg] = useState<{ok: boolean; text: string} | null>(null);

  const load = useCallback(async () => {
    try {
      setList((await api<{users: Member[]}>('/users')).users);
    } catch (e) {
      setMsg({ok: false, text: errText(e)});
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      dropMembers();
      setMsg({ok: true, text: ok});
      await load();
    } catch (e) {
      setMsg({ok: false, text: errText(e)});
    }
  };

  const add = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api('/users', {body: form});
      setForm({username: '', display_name: '', password: '', role: form.role});
    }, 'Đã thêm thành viên. Lần đầu đăng nhập, họ sẽ phải đặt mật khẩu riêng.');
  };

  const reset = (u: Member) => {
    const pw = prompt(`Mật khẩu tạm mới cho ${u.display_name} (ít nhất 8 ký tự). Họ sẽ phải đổi khi đăng nhập:`);
    if (pw) run(() => api(`/users/${u.id}`, {method: 'PUT', body: {password: pw}}), `Đã đặt mật khẩu tạm cho ${u.display_name}.`);
  };

  return (
    <section className="card">
      <h2>Thành viên</h2>
      <ul className="list">
        {list.map((u) => (
          <li key={u.id}>
            <span className="list-main static">
              <strong>{u.display_name}</strong>
              <span className="muted">
                {u.username}
                {u.must_change ? ' · chưa đổi mật khẩu tạm' : ''}
              </span>
            </span>
            <select
              className="role-pick"
              value={u.role}
              aria-label={`Vai trò của ${u.display_name}`}
              disabled={u.id === me.id}
              onChange={(e) => run(() => api(`/users/${u.id}`, {method: 'PUT', body: {role: e.target.value}}), `${u.display_name}: ${ROLE_LABEL[e.target.value as Role]}.`)}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
            <button className="btn btn-plain small" onClick={() => reset(u)}>
              Đặt lại
            </button>
            {u.id !== me.id && (
              <button className="icon-btn" aria-label={`Xóa ${u.display_name}`} onClick={() => confirm(`Xóa tài khoản ${u.display_name}? Kết quả học của tài khoản này cũng bị xóa.`) && run(() => api(`/users/${u.id}`, {method: 'DELETE'}), 'Đã xóa tài khoản.')}>
                <Icon name="trash" size={20} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form className="stack" onSubmit={add}>
        <h3>Thêm thành viên</h3>
        <div className="grid2">
          <label className="field">
            <span>Tên hiển thị</span>
            <input value={form.display_name} onChange={(e) => setForm({...form, display_name: e.target.value})} placeholder="Ví dụ: Bé Na" required maxLength={60} />
          </label>
          <label className="field">
            <span>Tên đăng nhập</span>
            <input value={form.username} onChange={(e) => setForm({...form, username: e.target.value.toLowerCase()})} placeholder="vd: bena" autoCapitalize="none" pattern="[a-z0-9._\-]{2,32}" required />
          </label>
        </div>
        <label className="field">
          <span>Mật khẩu tạm (ít nhất 8 ký tự)</span>
          <input type="text" value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} minLength={8} required autoComplete="off" />
        </label>
        <label className="field">
          <span>Vai trò</span>
          <select value={form.role} onChange={(e) => setForm({...form, role: e.target.value as Role})}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]} · {ROLE_HINT[r]}
              </option>
            ))}
          </select>
        </label>
        {msg && (
          <p className={msg.ok ? 'ok' : 'error'} role="status">
            {msg.text}
          </p>
        )}
        <button className="btn btn-primary">Thêm thành viên</button>
      </form>
    </section>
  );
}

/** Link lịch (iCal) để điện thoại tự hiện sự kiện, hạn việc và nhắc giờ. */
function CalendarLink() {
  const [active, setActive] = useState<boolean | null>(null);
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState<{ok: boolean; text: string} | null>(null);

  useEffect(() => {
    api<{active: boolean}>('/ics')
      .then((r) => setActive(r.active))
      .catch((e) => setMsg({ok: false, text: errText(e)}));
  }, []);

  const create = async () => {
    if (active && !confirm('Tạo link mới? Link cũ sẽ ngừng hoạt động trên mọi máy đã thêm nó.')) return;
    try {
      setUrl((await api<{url: string}>('/ics', {body: {}})).url);
      setActive(true);
      setMsg(null);
    } catch (e) {
      setMsg({ok: false, text: errText(e)});
    }
  };
  const revoke = async () => {
    if (!confirm('Thu hồi link lịch? Lịch trên các điện thoại đã thêm sẽ không cập nhật nữa.')) return;
    try {
      await api('/ics', {method: 'DELETE'});
      setActive(false);
      setUrl('');
      setMsg({ok: true, text: 'Đã thu hồi link lịch.'});
    } catch (e) {
      setMsg({ok: false, text: errText(e)});
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setMsg({ok: true, text: 'Đã sao chép link.'});
    } catch {
      setMsg({ok: false, text: 'Không sao chép được, hãy chọn và sao chép link bằng tay.'});
    }
  };

  return (
    <section className="card">
      <h2>Lịch trên điện thoại</h2>
      <p className="muted">
        Thêm lịch gia đình vào ứng dụng Lịch của iPhone hoặc Google Lịch: sự kiện, hạn việc và lời nhắc hiện ngay trên điện thoại. Link là riêng của bạn, ai có link đều xem được lịch, nên đừng gửi cho người khác.
      </p>
      {url ? (
        <div className="stack">
          <label className="field">
            <span>Link lịch của bạn (chỉ hiện một lần)</span>
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <div className="row wrap">
            <a className="btn btn-primary" href={url.replace(/^https?:/, 'webcal:')}>
              Mở bằng ứng dụng Lịch
            </a>
            <button className="btn btn-secondary" onClick={copy}>
              Sao chép link
            </button>
          </div>
          <ul className="help">
            <li>
              <strong>iPhone:</strong> bấm “Mở bằng ứng dụng Lịch” rồi chọn Đăng ký. iPhone mặc định bỏ lời nhắc của lịch đăng ký: khi đăng ký, tắt mục “Xóa cảnh báo” (hoặc vào Cài đặt › Lịch › Tài khoản › Lịch đã đăng ký) để được nhắc.
            </li>
            <li>
              <strong>Google Lịch:</strong> trên máy tính, vào Lịch khác › Từ URL, dán link. Google cập nhật chậm (vài giờ, có khi một ngày) và không dùng lời nhắc từ link này.
            </li>
          </ul>
        </div>
      ) : (
        active !== null && (
          <div className="row wrap">
            <button className="btn btn-primary" onClick={create}>
              {active ? 'Tạo link mới' : 'Tạo link lịch'}
            </button>
            {active && (
              <button className="btn btn-plain" onClick={revoke}>
                Thu hồi link
              </button>
            )}
          </div>
        )
      )}
      {active && !url && <p className="muted small-text">Đã có link đang dùng. Link chỉ hiện lúc tạo; nếu mất link, hãy tạo link mới.</p>}
      {msg && (
        <p className={msg.ok ? 'ok' : 'error'} role="status">
          {msg.text}
        </p>
      )}
    </section>
  );
}

type Notify = {email: string | null; mail_daily: number; mail_weekly: number; ready: boolean};

/** Bản tin qua email: 6:30 sáng mỗi ngày, 20:00 tối Chủ nhật (giờ Việt Nam). */
function MailDigest({user}: {user: User}) {
  const adult = isAdult(user);
  const [ready, setReady] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [daily, setDaily] = useState(false);
  const [weekly, setWeekly] = useState(false);
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ok: boolean; text: string} | null>(null);

  useEffect(() => {
    api<Notify>('/notify')
      .then((r) => {
        setReady(r.ready);
        setEmail(r.email ?? '');
        setSaved(r.email ?? '');
        setDaily(!!r.mail_daily);
        setWeekly(!!r.mail_weekly);
      })
      .catch((e) => setMsg({ok: false, text: errText(e)}));
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/notify', {method: 'PUT', body: {email, mail_daily: daily, mail_weekly: weekly}});
      setSaved(email.trim().toLowerCase());
      setMsg({ok: true, text: email ? 'Đã lưu.' : 'Đã tắt bản tin qua email.'});
    } catch (err) {
      setMsg({ok: false, text: errText(err)});
    } finally {
      setBusy(false);
    }
  };
  const test = async (kind: 'daily' | 'weekly') => {
    setBusy(true);
    try {
      await api('/notify/test', {body: {kind}});
      setMsg({ok: true, text: `Đã gửi thử tới ${saved}. Nếu không thấy, hãy xem cả mục Thư rác.`});
    } catch (err) {
      setMsg({ok: false, text: errText(err)});
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2>Bản tin qua email</h2>
      <p className="muted">
        Mỗi sáng 6:30: thời tiết và giờ có thể mưa, lịch hôm nay, việc đến hạn, đồ cần mua{adult ? ', ngân sách sắp vượt, giấy tờ sắp hết hạn' : ''}. Ngày nào không có gì thì không gửi.
        {adult && ' Tối Chủ nhật 20:00: tổng kết thu chi và việc đã xong trong tuần.'}
      </p>
      {ready === false && (
        <p className="notice small-text">
          Máy chủ chưa bật gửi email. Quản trị viên cần bật Email Routing cho tên miền trong Cloudflare, rồi thêm và xác minh địa chỉ nhận của từng người. Trong lúc chờ, bạn vẫn lưu được lựa chọn ở đây.
        </p>
      )}
      <form className="stack" onSubmit={save}>
        <label className="field">
          <span>Email nhận bản tin</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@vidu.com" maxLength={200} />
        </label>
        <label className="check">
          <input type="checkbox" checked={daily} disabled={!email} onChange={(e) => setDaily(e.target.checked)} />
          <span>Bản tin buổi sáng (6:30)</span>
        </label>
        {adult && (
          <label className="check">
            <input type="checkbox" checked={weekly} disabled={!email} onChange={(e) => setWeekly(e.target.checked)} />
            <span>Tổng kết tuần (20:00 Chủ nhật)</span>
          </label>
        )}
        <div className="row wrap">
          <button className="btn btn-primary" disabled={busy}>
            Lưu
          </button>
          {saved && ready && (
            <>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => test('daily')}>
                Gửi thử bản tin sáng
              </button>
              {adult && (
                <button type="button" className="btn btn-plain" disabled={busy} onClick={() => test('weekly')}>
                  Gửi thử tổng kết tuần
                </button>
              )}
            </>
          )}
        </div>
      </form>
      {msg && (
        <p className={msg.ok ? 'ok' : 'error'} role="status">
          {msg.text}
        </p>
      )}
    </section>
  );
}

/** Sao lưu dữ liệu (chỉ quản trị viên): tải file SQL về máy, hoặc nhận qua email mỗi tối Chủ nhật. */
function Backup() {
  const [st, setSt] = useState<{email: string | null; mail_backup: boolean; ready: boolean} | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ok: boolean; text: string} | null>(null);

  useEffect(() => {
    api<{email: string | null; mail_backup: boolean; ready: boolean}>('/backup')
      .then((r) => {
        setSt(r);
        setOn(r.mail_backup);
      })
      .catch((e) => setMsg({ok: false, text: errText(e)}));
  }, []);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ok: true, text: ok});
    } catch (e) {
      setMsg({ok: false, text: errText(e)});
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="card">
        <h2>Tải bản sao lưu</h2>
        <p className="muted">
          Một file SQL chứa việc, lịch, thu chi, sổ vàng, ghi chú, link, giấy tờ, tài khoản và tiến độ học. Không gồm nội dung file đính kèm, file trong Kho file và phiên đăng nhập.
        </p>
        <a className="btn btn-primary" href="/api/backup/file" download>
          <IconLabel icon="download">Tải về máy</IconLabel>
        </a>
        <p className="muted small-text">Trong file có toàn bộ dữ liệu của gia đình (kể cả mật khẩu đã mã hóa): cất ở nơi an toàn, đừng gửi cho người khác.</p>
      </section>
      <section className="card">
        <h2>Sao lưu tự động qua email</h2>
        <p className="muted">Mỗi tối Chủ nhật lúc 20:00, gửi file sao lưu tới email của bạn{st?.email ? ` (${st.email})` : ''}.</p>
        {st && !st.email && <p className="notice small-text">Hãy lưu email ở mục Bản tin qua email trước.</p>}
        {st?.ready === false && <p className="notice small-text">Máy chủ chưa bật gửi email. Cần bật Email Routing cho tên miền trong Cloudflare và xác minh địa chỉ nhận. Trong lúc chờ, vẫn tải về được ở trên.</p>}
        <label className="check">
          <input type="checkbox" checked={on} disabled={!st?.email || busy} onChange={(e) => setOn(e.target.checked)} />
          <span>Gửi bản sao lưu mỗi tuần</span>
        </label>
        <div className="row wrap">
          <button className="btn btn-primary" disabled={!st?.email || busy} onClick={() => run(() => api('/backup', {method: 'PUT', body: {mail_backup: on}}), on ? 'Đã bật sao lưu hàng tuần.' : 'Đã tắt sao lưu hàng tuần.')}>
            Lưu
          </button>
          {st?.email && st.ready && (
            <button className="btn btn-secondary" disabled={busy} onClick={() => run(() => api('/backup/test', {body: {}}), `Đã gửi bản sao lưu tới ${st.email}. Nếu không thấy, hãy xem cả mục Thư rác.`)}>
              Gửi thử ngay
            </button>
          )}
        </div>
        {msg && (
          <p className={msg.ok ? 'ok' : 'error'} role="status">
            {msg.text}
          </p>
        )}
      </section>
    </>
  );
}

/** Sáng / Tối / Theo máy. Lưu trên máy này (mỗi điện thoại chọn riêng). */
function Appearance() {
  const [theme, setTheme] = useTheme();
  return (
    <section className="card">
      <h2>Giao diện</h2>
      <div className="seg" role="group" aria-label="Giao diện sáng hoặc tối">
        {THEMES.map((t) => (
          <button type="button" key={t.id} aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="muted small-text">{theme === 'auto' ? 'Tự đổi sáng/tối theo cài đặt của máy.' : 'Chỉ áp dụng trên máy này.'}</p>
    </section>
  );
}

type Place = {name: string; lat: number; lon: number};
type Found = Place & {region: string};

/** Thành phố xem thời tiết ở trang đầu (chung cả nhà, tối đa 3). */
function Places() {
  const [places, setPlaces] = useState<Place[]>([]);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Found[] | null>(null);
  const [msg, setMsg] = useState<{ok: boolean; text: string} | null>(null);

  useEffect(() => {
    api<{places: Place[]}>('/glance')
      .then((r) => setPlaces(r.places))
      .catch((e) => setMsg({ok: false, text: errText(e)}));
  }, []);

  const save = async (next: Place[]) => {
    try {
      setPlaces((await api<{places: Place[]}>('/places', {method: 'PUT', body: {places: next}})).places);
      setMsg({ok: true, text: 'Đã lưu.'});
    } catch (e) {
      setMsg({ok: false, text: errText(e)});
    }
  };
  const search = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      setFound((await api<{results: Found[]}>(`/places/search?q=${encodeURIComponent(q)}`)).results);
    } catch (err) {
      setMsg({ok: false, text: errText(err)});
    }
  };

  return (
    <section className="card">
      <h2>Thời tiết ở trang đầu</h2>
      <p className="muted">Tối đa 3 thành phố, thành phố đầu tiên hiện mặc định và có trong bản tin sáng.</p>
      <ul className="list">
        {places.map((p, i) => (
          <li key={p.name + i}>
            <span className="list-main">
              <strong>{p.name}</strong>
              {i === 0 && <span className="muted">Mặc định</span>}
            </span>
            {i > 0 && (
              <button className="btn btn-plain small" onClick={() => save([p, ...places.filter((_, j) => j !== i)])}>
                Đặt mặc định
              </button>
            )}
            {places.length > 1 && (
              <button className="icon-btn" aria-label={`Bỏ ${p.name}`} onClick={() => save(places.filter((_, j) => j !== i))}>
                <Icon name="x" size={18} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {places.length < 3 && (
        <form className="row" onSubmit={search}>
          <input className="grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm thành phố, ví dụ Đà Nẵng" aria-label="Tìm thành phố" maxLength={80} />
          <button className="btn btn-secondary" disabled={q.trim().length < 2}>
            Tìm
          </button>
        </form>
      )}
      {found && (
        <ul className="list">
          {found.map((f) => (
            <li key={`${f.lat},${f.lon}`}>
              <span className="list-main">
                <strong>{f.name}</strong>
                <span className="muted">{f.region}</span>
              </span>
              <button
                className="btn btn-secondary small"
                onClick={() => {
                  setFound(null);
                  setQ('');
                  save([...places, {name: f.name, lat: f.lat, lon: f.lon}]);
                }}
              >
                Thêm
              </button>
            </li>
          ))}
          {!found.length && <li className="muted">Không tìm thấy.</li>}
        </ul>
      )}
      {msg && (
        <p className={msg.ok ? 'ok' : 'error'} role="status">
          {msg.text}
        </p>
      )}
    </section>
  );
}

type Sec = 'account' | 'look' | 'ics' | 'mail' | 'places' | 'members' | 'backup';
type Row = {id: Sec; icon: string; label: string; sub: string; color: string; admin?: boolean};
const ROWS: Row[] = [
  {id: 'account', icon: 'lock', label: 'Mật khẩu', sub: 'Đổi mật khẩu đăng nhập', color: '#5b6478'},
  {id: 'look', icon: 'moon', label: 'Giao diện', sub: 'Sáng, tối hoặc theo máy', color: '#4558f0'},
  {id: 'ics', icon: 'phone', label: 'Lịch trên điện thoại', sub: 'Hiện lịch gia đình trong app Lịch', color: '#7c4ddb'},
  {id: 'mail', icon: 'mail', label: 'Bản tin qua email', sub: 'Bản tin sáng, tổng kết tuần', color: '#d9466f'},
  {id: 'places', icon: 'cloud', label: 'Thời tiết ở trang đầu', sub: 'Thành phố xem thời tiết', color: '#0b87a8', admin: true},
  {id: 'members', icon: 'users', label: 'Thành viên', sub: 'Thêm người, vai trò, mật khẩu tạm', color: '#0f8a4a', admin: true},
  {id: 'backup', icon: 'download', label: 'Sao lưu dữ liệu', sub: 'Tải về hoặc nhận qua email mỗi tuần', color: '#c2580a', admin: true},
];

export function Settings({user, onLogout}: {user: User; onLogout: () => void}) {
  const [sec, setSec] = useState<Sec | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [sec]);
  const rows = ROWS.filter((r) => !r.admin || user.role === 'admin');

  if (sec) {
    const row = ROWS.find((r) => r.id === sec)!;
    return (
      <>
        <button className="btn btn-plain set-back" onClick={() => setSec(null)}>
          <Icon name="left" size={20} />
          Cài đặt
        </button>
        <h1 className="page-title">{row.label}</h1>
        {sec === 'account' && (
          <section className="card">
            <p className="muted">
              Đang đăng nhập: <strong>{user.display_name}</strong> ({user.username})
            </p>
            <PasswordForm />
          </section>
        )}
        {sec === 'look' && <Appearance />}
        {sec === 'ics' && <CalendarLink />}
        {sec === 'mail' && <MailDigest user={user} />}
        {sec === 'places' && <Places />}
        {sec === 'members' && <Members me={user} />}
        {sec === 'backup' && <Backup />}
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">Cài đặt</h1>
      <section className="card set-profile" aria-label="Tài khoản">
        <span className="avatar" aria-hidden="true">
          {user.display_name.trim().charAt(0).toUpperCase() || '?'}
        </span>
        <p>
          <strong>{user.display_name}</strong>
          <span className="muted">
            {user.username} · {ROLE_LABEL[user.role]}
          </span>
        </p>
      </section>
      <nav className="card set-group" aria-label="Mục cài đặt">
        {rows.map((r) => (
          <button key={r.id} className="set-row" style={{'--sc': r.color} as CSSProperties} onClick={() => setSec(r.id)}>
            <span className="set-ico" aria-hidden="true">
              <Icon name={r.icon} size={20} />
            </span>
            <span className="set-text">
              <strong>{r.label}</strong>
              <span>{r.sub}</span>
            </span>
            <Icon name="right" size={18} />
          </button>
        ))}
      </nav>
      <button className="btn btn-secondary wide set-out" onClick={onLogout}>
        <Icon name="logout" size={20} />
        Đăng xuất
      </button>
    </>
  );
}
