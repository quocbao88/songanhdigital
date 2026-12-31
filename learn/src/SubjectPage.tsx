/** Trang một môn: học cách tính (Toán), bài theo sách, trò chơi. Mỗi chủ đề là một nhóm đóng mở được để bé khỏi cuộn dài. */
import {useEffect} from 'react';
import {Stars} from './engine/Quiz';
import type {Module, Subject} from './engine/types';

type Props = {s: Subject; sem: 1 | 2; setSem: (k: 1 | 2) => void; best: Map<string, number>; next?: string};

/** Bài vừa mở, để khi quay lại bé thấy đúng chỗ cũ. */
let last = '';

const byGroup = (list: Module[]) => [...new Set(list.map((m) => m.group))].map((g) => ({g, ms: list.filter((m) => m.group === g)}));

export function SubjectPage({s, sem, setSem, best, next}: Props) {
  const starsAt = (id: string) => best.get(`${s.id}:${id}`) ?? 0;
  const mods = s.modules.filter((m) => !m.semester || m.semester === sem);
  const how = mods.filter((m) => m.view === 'method');
  const book = mods.filter((m) => m.semester);
  const extra = mods.filter((m) => !m.semester && m.view !== 'method');
  const sections = [
    {name: 'Học cách tính cùng bố mẹ', note: 'Xem mẹo, cùng làm, rồi mới luyện tập.', list: how},
    {name: 'Bài theo sách', note: '', list: book},
    {name: 'Luyện thêm và trò chơi', note: '', list: extra},
  ].filter((x) => x.list.length);
  // Mở sẵn nhóm có bài vừa học, không thì nhóm có bài kế tiếp.
  const at = mods.some((m) => `${s.id}/${m.id}` === last) ? last : `${s.id}/${next}`;

  useEffect(() => {
    if (last.startsWith(`${s.id}/`)) document.getElementById(last)?.scrollIntoView({block: 'center'});
  }, [s.id]);

  return (
    <div className="learn" data-kid="" data-subject={s.id}>
      <header className="subject-head">
        <a className="btn back" href="#">
          ‹ Trang chính
        </a>
        <h1>
          <span aria-hidden="true">{s.icon}</span> {s.name}
        </h1>
        <div className="seg" role="group" aria-label="Học kỳ">
          {([1, 2] as const).map((k) => (
            <button key={k} aria-pressed={sem === k} onClick={() => setSem(k)}>
              Học kỳ {k === 1 ? 'I' : 'II'}
            </button>
          ))}
        </div>
      </header>

      {sections.map((sec) => (
        <section key={sec.name} className="subject-sec">
          {sections.length > 1 && <h2>{sec.name}</h2>}
          {sec.note && <p className="muted">{sec.note}</p>}
          {byGroup(sec.list).map(({g, ms}, gi) => (
            <details key={g} className="unit" open={ms.some((m) => `${s.id}/${m.id}` === at) || (sec.list === how && gi === 0)}>
              <summary>
                <span>{g}</span>
                <span className="unit-stars">
                  <span aria-hidden="true">⭐</span> {ms.reduce((n, m) => n + starsAt(m.id), 0)}/{ms.filter((m) => !m.speaking).length * 3}
                </span>
              </summary>
              <ul className="mods">
                {ms.map((m) => {
                  const locked = !!m.needs && starsAt(m.needs) < 2;
                  const id = `${s.id}/${m.id}`;
                  return (
                    <li key={m.id}>
                      <button
                        id={id}
                        className={`mod${locked ? ' locked' : ''}${m.id === next ? ' next' : ''}`}
                        disabled={locked}
                        onClick={() => {
                          last = id;
                          location.hash = id;
                        }}
                      >
                        <span className="icon" aria-hidden="true">
                          {locked ? '🔒' : m.icon}
                        </span>
                        <span className="name">{m.title}</span>
                        {locked ? <span className="muted small-text">Đạt 2 sao cấp trước để mở</span> : !m.speaking && <Stars n={starsAt(m.id)} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
          ))}
        </section>
      ))}
    </div>
  );
}
