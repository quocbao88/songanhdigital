import {isAdult, type User} from '../api';
import {SpaceSwitch, useSpace} from '../shared';
import {Glance} from './Glance';
import {GoldCard} from './Gold';
import {Notes} from './Notes';
import {Shop} from './Shop';
import {Today} from './Today';
import {Todos} from './Todos';
import {lunarShort, toLunar} from '../lunar';

const todayText = () => {
  const t = new Date().toLocaleDateString('vi-VN', {weekday: 'long', day: 'numeric', month: 'numeric'});
  // Ngày theo giờ Việt Nam để tính âm lịch.
  const vn = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  return `${t.charAt(0).toUpperCase() + t.slice(1)} (${lunarShort(toLunar(vn))} âm)`;
};
const greet = () => {
  const h = new Date().getHours();
  return h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
};

/** Lời chào đầu trang: ngày hôm nay và tên người dùng. */
function Hello({user, title}: {user: User; title: string}) {
  return (
    <div className="page-head">
      <p className="eyebrow">
        {todayText()} · {greet()}, {user.display_name}
      </p>
      <h1 className="page-title">{title}</h1>
    </div>
  );
}

/** Trang đầu: hôm nay, việc cần làm, đi chợ và ghi chú. Trẻ em, khách chỉ thấy việc được giao và danh sách đi chợ. */
export function Home({user}: {user: User}) {
  const [space, setSpace] = useSpace();
  if (!isAdult(user)) {
    return (
      <>
        <Hello user={user} title={`Việc của ${user.display_name}`} />
        <Glance />
        <Today />
        <Todos user={user} space="family" />
        <Shop user={user} />
      </>
    );
  }
  return (
    <>
      <Hello user={user} title="Việc & ghi chú" />
      <Glance />
      {/* Máy tính: hai cột (việc bên trái; ghi chú, sổ vàng bên phải). Điện thoại: một cột. */}
      <div className="home-grid">
        <div className="home-col">
          <Today />
          <SpaceSwitch space={space} onChange={setSpace} />
          <Todos user={user} space={space} />
          {/* Danh sách đi chợ là chung của cả nhà; chỉ hiện ở không gian Gia đình. */}
          {space === 'family' && <Shop user={user} />}
        </div>
        <div className="home-col">
          <GoldCard />
          <Notes space={space} />
        </div>
      </div>
    </>
  );
}
