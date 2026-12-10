import {isAdult, type User} from '../api';
import {SpaceSwitch, useSpace} from '../shared';
import {Glance} from './Glance';
import {GoldCard} from './Gold';
import {Notes} from './Notes';
import {Shop} from './Shop';
import {Today} from './Today';
import {Todos} from './Todos';

/** Trang đầu: hôm nay, việc cần làm, đi chợ và ghi chú. Trẻ em, khách chỉ thấy việc được giao và danh sách đi chợ. */
export function Home({user}: {user: User}) {
  const [space, setSpace] = useSpace();
  if (!isAdult(user)) {
    return (
      <>
        <h1 className="page-title">Việc của {user.display_name}</h1>
        <Glance />
        <Today />
        <Todos user={user} space="family" />
        <Shop user={user} />
      </>
    );
  }
  return (
    <>
      <h1 className="page-title">Việc & ghi chú</h1>
      <Glance />
      <Today />
      <GoldCard />
      <SpaceSwitch space={space} onChange={setSpace} />
      <Todos user={user} space={space} />
      {/* Danh sách đi chợ là chung của cả nhà; chỉ hiện ở không gian Gia đình. */}
      {space === 'family' && <Shop user={user} />}
      <Notes space={space} />
    </>
  );
}
