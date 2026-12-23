import {isAdult, type User} from '../api';
import {lunarLong, lunarShort, tetCountdown, toLunar} from '../lunar';
import {SpaceSwitch, useSpace} from '../shared';
import {Glance} from './Glance';
import {GoldCard} from './Gold';
import {Market} from './Market';
import {Notes} from './Notes';
import {Shop} from './Shop';
import {Today} from './Today';
import {Todos} from './Todos';

/** Ngày, giờ theo giờ Hà Nội (UTC+7), không theo múi giờ của máy đang dùng. */
const TZ = 'Asia/Ho_Chi_Minh';
function nowVN() {
  const d = new Date();
  const date = d.toLocaleDateString('sv-SE', {timeZone: TZ});
  const hour = Number(d.toLocaleString('en-GB', {timeZone: TZ, hour: '2-digit', hourCycle: 'h23'}));
  const day = d.toLocaleDateString('vi-VN', {timeZone: TZ, weekday: 'long', day: 'numeric', month: 'numeric'});
  return {date, hour, day: day.charAt(0).toUpperCase() + day.slice(1)};
}
const greet = (h: number) => (h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối');

/** Đầu trang: lời chào, ngày dương và âm; bên phải (máy tính) hoặc bên dưới (điện thoại) là phần chọn không gian. */
function Hello({user, children}: {user: User; children?: React.ReactNode}) {
  const t = nowVN();
  const lu = toLunar(t.date);
  return (
    <div className="home-head">
      <div className="page-head">
        <p className="eyebrow">
          {t.day} · <span title={`Âm lịch: ${lunarLong(lu)}`}>{lunarShort(lu)} âm lịch</span>
        </p>
        <h1 className="page-title">
          {greet(t.hour)}, {user.display_name}
        </h1>
      </div>
      {children}
    </div>
  );
}

/** Đếm ngược Tết: hiện từ 100 ngày trước, tính tại chỗ theo âm lịch. */
function Tet() {
  const t = tetCountdown(nowVN().date);
  if (!t) return null;
  return (
    <p className="card tet-card">
      <span className="tet-icon" aria-hidden="true">
        🧧
      </span>
      {'day' in t ? (
        <span>
          Chúc mừng năm mới! Hôm nay mùng {t.day} Tết {t.year}.
        </span>
      ) : (
        <span>
          Còn <strong>{t.left}</strong> ngày nữa tới Tết {t.year}
          <span className="muted small-text"> · mùng 1 là {t.date.split('-').reverse().join('/')}</span>
        </span>
      )}
    </p>
  );
}

/**
 * Trang đầu. Thứ tự theo mức hay dùng: thông tin nhanh (thời tiết, giá) → hôm nay → việc cần làm → đi chợ → vàng → ghi chú.
 * Máy tính rộng: hai cột (hôm nay, việc | đi chợ, vàng, ghi chú). Trẻ em, khách chỉ thấy việc được giao và đi chợ.
 */
export function Home({user}: {user: User}) {
  const [space, setSpace] = useSpace();
  if (!isAdult(user)) {
    return (
      <>
        <Hello user={user} />
        <Tet />
        <Glance />
        <div className="home-grid">
          <div className="home-col">
            <Today />
            <Todos user={user} space="family" />
          </div>
          <div className="home-col">
            <Shop user={user} />
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      {/* Chọn không gian áp dụng cho cả việc cần làm và ghi chú nên đặt ở đầu trang. */}
      <Hello user={user}>
        <SpaceSwitch space={space} onChange={setSpace} />
      </Hello>
      <Tet />
      <Glance />
      <Market compact />
      <div className="home-grid">
        <div className="home-col">
          <Today />
          <Todos user={user} space={space} />
        </div>
        <div className="home-col">
          {/* Danh sách đi chợ là chung của cả nhà; chỉ hiện ở không gian Gia đình. */}
          {space === 'family' && <Shop user={user} />}
          <GoldCard />
          <Notes space={space} />
        </div>
      </div>
    </>
  );
}
