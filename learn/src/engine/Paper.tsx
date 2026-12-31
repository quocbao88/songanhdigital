/** Một câu hỏi trên giấy: không có nút bấm, có chỗ viết, khoanh, nối bằng bút chì. */
import {useMemo} from 'react';
import {rightText} from './Answer';
import {Art} from './Art';
import type {Input, Option, Question} from './types';
import {picText, shuffle} from './util';
import {Visual} from './Visual';

const Opt = ({o}: {o: Option}) => (
  <>
    {o.pic && <span className="pic">{o.pic}</span>}
    {o.img && <img src={o.img} alt="" />}
    {o.art && <Art a={o.art} />}
    {o.text}
  </>
);
/** Ô để viết, mỗi chữ số một ô như vở ô ly. */
const Boxes = ({n}: {n: number}) => (
  <span className="p-boxes">
    {Array.from({length: n}, (_, i) => (
      <i key={i} />
    ))}
  </span>
);

function PaperInput({inp, calc}: {inp: Input; calc: string}) {
  // Xáo một lần cho mỗi câu, để bản xem trước và bản in giống nhau.
  const tokens = useMemo(() => {
    if (inp.kind !== 'order') return [];
    const mixed = shuffle(inp.tokens);
    return mixed.join() === inp.tokens.join() ? mixed.reverse() : mixed;
  }, [inp]);
  switch (inp.kind) {
    case 'fill':
      return (
        <p className="p-fill">
          {inp.before ?? calc} <Boxes n={Math.max(1, inp.answer.length)} /> {inp.after}
        </p>
      );
    case 'order':
      return (
        <>
          <p className="p-tokens">
            {tokens.map((t, i) => (
              <span key={i}>{t}</span>
            ))}
          </p>
          <p className="p-line" />
        </>
      );
    case 'multi':
      return (
        <ul className="p-opts">
          {inp.opts.map((o) => (
            <li key={o}>
              <i className="p-tick" /> <Opt o={picText(o)} />
            </li>
          ))}
        </ul>
      );
    case 'match':
      return (
        <div className="p-match">
          {inp.left.map((l, i) => (
            <div key={i}>
              <span>
                <Opt o={l} /> <b>•</b>
              </span>
              <span>
                <b>•</b> <Opt o={picText(inp.right[inp.show[i]])} />
              </span>
            </div>
          ))}
        </div>
      );
    case 'group':
      return (
        <>
          <p className="p-tokens">
            {inp.items.map((i) => (
              <span key={i.text}>
                <Opt o={picText(i.text)} />
              </span>
            ))}
          </p>
          <div className="p-groups">
            {inp.names.map((n) => (
              <div key={n}>{n}</div>
            ))}
          </div>
        </>
      );
    case 'cloze':
      return (
        <p className="p-fill">
          {inp.parts.map((t, i) => (
            <span key={i}>
              {t}
              {inp.blanks[i] && <> …………… ({inp.blanks[i].opts.join(' / ')}) </>}
            </span>
          ))}
        </p>
      );
  }
}

/** Câu so sánh viết dấu vào ô, không khoanh. */
const noThumb = (t: string) => t.replace(/^👍 |^👎 /, '');
const isCompare = (q: Question) => q.visual.kind === 'expr' && q.options.some((o) => o.text === '=');

/** Lời của đề trên giấy. Câu tính thì không nhắc lại phép tính hai lần. */
function wording(q: Question): {title: string; calc: string} {
  const v = q.visual;
  if (v.kind === 'expr' && q.ask.startsWith(v.text)) {
    if (q.input) return {title: v.text.includes('□') ? 'Viết số vào ô trống' : 'Tính', calc: v.text.replace(/\?$/, '')};
    if (isCompare(q)) return {title: 'Điền dấu >, < hoặc = vào ô trống', calc: ''};
    return {title: q.options.length === 2 ? 'Đúng hay sai?' : 'Khoanh vào kết quả đúng', calc: ''};
  }
  // Lời tiếng Anh của dạng xếp chữ đọc luôn đáp án: in lời hướng dẫn thay thế.
  if (v.kind === 'word') return {title: q.input ? 'Nhìn hình, xếp các chữ cái thành từ' : q.hint, calc: ''};
  return {title: q.ask, calc: ''};
}

/** Đáp án cho bố mẹ: câu khoanh thì ghi cả chữ cái, vì đáp án có khi là một hình. */
export const paperAnswer = (q: Question) => (q.input || isCompare(q) ? rightText(q) : `${'ABCDEF'[q.answer]}. ${noThumb(rightText(q))}`);

export function PaperQ({q, n}: {q: Question; n: number}) {
  const v = q.visual;
  const {title, calc} = wording(q);
  // Ô trống nằm sẵn trong hình (đặt tính, tách số) hoặc trong phép tính thì không vẽ thêm ô.
  const inside = v.kind === 'column' || v.kind === 'bond' || calc.includes('□');
  return (
    <li className="p-q">
      <p className="p-ask">
        <b>Câu {n}.</b> {title}
        {q.lang === 'en' && !q.input && <small> ({q.hint})</small>}
      </p>
      {v.kind === 'expr' && v.text.includes('□') ? (
        <p className="p-fill">
          {v.text.split('□')[0]} <Boxes n={q.input?.kind === 'fill' ? q.input.answer.length : 1} /> {v.text.split('□')[1]}
        </p>
      ) : (
        !calc && v.kind !== 'none' && <Visual v={v} />
      )}
      {q.input && !(q.input.kind === 'fill' && inside) && <PaperInput inp={q.input} calc={calc} />}
      {!q.input && !isCompare(q) && (
        <ul className="p-opts">
          {q.options.map((o, k) => (
            <li key={k}>
              <b>{'ABCDEF'[k]}.</b> <Opt o={o.text ? {...o, text: noThumb(o.text)} : o} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
