/** Cẩm nang bố mẹ: thẻ mở/đóng cho từng chủ đề. */
import type {Guide} from './types';

export function GuideCard({g, open = false}: {g: Guide; open?: boolean}) {
  return (
    <details className="card guide" open={open}>
      <summary>
        <span aria-hidden="true">📘</span> {g.title}
      </summary>
      {g.goal && (
        <p className="guide-goal">
          <strong>Mục tiêu:</strong> {g.goal}
        </p>
      )}
      {g.steps && (
        <>
          <h3>Cách giảng</h3>
          <ol>
            {g.steps.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>
        </>
      )}
      {g.tricks && (
        <>
          <h3>Mẹo cho con</h3>
          <ul className="tricks">
            {g.tricks.map((t, i) => (
              <li key={i}>
                <strong>{t.name}.</strong> {t.how}
                {t.ex && <span className="ex">Ví dụ: {t.ex}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {g.mistakes && (
        <>
          <h3>Con hay nhầm</h3>
          <ul>
            {g.mistakes.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </>
      )}
      {g.play && (
        <>
          <h3>Chơi mà học ở nhà</h3>
          <ul>
            {g.play.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}

/** Cẩm nang theo nhóm bài: chủ đề đang học lên trước, phần chung sau cùng. */
export function guidesFor(guides: Guide[] | undefined, group?: string): Guide[] {
  if (!guides) return [];
  if (group) return guides.filter((g) => g.groups.includes(group));
  return [...guides.filter((g) => !g.groups.length), ...guides.filter((g) => g.groups.length)];
}
