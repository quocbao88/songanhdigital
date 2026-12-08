import {isAdult, type User} from '../api';
import {SpaceSwitch, useSpace} from '../shared';
import {Notes} from './Notes';
import {Todos} from './Todos';

/** Trang đầu: việc cần làm và ghi chú. Trẻ em, khách chỉ thấy việc được giao cho mình. */
export function Home({user}: {user: User}) {
  const [space, setSpace] = useSpace();
  if (!isAdult(user)) {
    return (
      <>
        <h1 className="page-title">Việc của {user.display_name}</h1>
        <Todos user={user} space="family" />
      </>
    );
  }
  return (
    <>
      <h1 className="page-title">Việc & ghi chú</h1>
      <SpaceSwitch space={space} onChange={setSpace} />
      <Todos user={user} space={space} />
      <Notes space={space} />
    </>
  );
}
