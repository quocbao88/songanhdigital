import {useEffect, useRef, useState} from 'react';
import {pick, shuffle, whereTapOf, whichIs, placeIt, type Question} from './modules';
import {askable, cards, img} from './sceneData';
import {SceneTask} from './Scene';
import {Coach} from '../../engine/Coach';
import {canSpeak, hush, say, speak} from '../../engine/speech';
import {finishHearing, hear, hearMode, prepareHear, releaseHear, stopHearing} from '../../engine/hear';
import * as H from './data2';
import {hearPickOf} from './modules2';

/* ---------- Kịch bản thi (đúng các câu trong đề cương) ---------- */

type Photo = {src: string; alt: string};
type Base = {part: 1 | 2 | 3; photo?: Photo; /** tranh emoji khi không có ảnh */ pic?: string};
type Say = Base & {type: 'say'; text: string};
type Oral = Base & {type: 'oral'; ask: string; model: string; keys: string[] | 'any'; vi: string};
type Act = Base & {type: 'act'; q: Question};
type Step = Say | Oral | Act;

const NUMS = ['one', 'two', 'three', 'four', 'for', 'five', 'six', 'seven', 'eight', 'nine', 'ten', ...'2345678910'.split('')];
const AGES = ['five', 'six', 'seven', 'eight', '5', '6', '7', '8'];
const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'pink', 'purple', 'black', 'white', 'brown', 'gray', 'grey'];

const PART_NAME: Record<1 | 2, Record<1 | 2 | 3, string>> = {
  1: {1: 'Part I · Chào hỏi', 2: 'Part II · Tranh phòng khách', 3: 'Part III · Thẻ tranh'},
  2: {1: 'Part I · Chào hỏi', 2: 'Part II · Chỉ vào hình', 3: 'Part III · Thẻ tranh'},
};

/** Gợi ý cho Whisper: một câu trung tính, KHÔNG có từ trả lời (Whisper đôi khi lặp lại gợi ý khi không nghe rõ, lặp thì bị loại). */
const PROMPT = 'A young child answers an English teacher.';

const FOODS = ['apple', 'banana', 'cookie', 'chicken', 'egg', 'fish', 'orange', 'pizza', 'rice', 'salad', 'sandwich', 'soup', 'milk', 'juice', 'water', 'tea', 'lemonade', 'noodle', 'bread', 'cake', 'ice cream', 'candy', 'mango'];
const TOYS = ['ball', 'bike', 'car', 'drum', 'game', 'kite', 'truck', 'puppet', 'top', 'train', 'doll', 'puzzle', 'robot', 'teddy', 'bear', 'lego', 'block'];
const CLOTHES = ['dress', 'glove', 'hat', 'jacket', 'shirt', 'shoe', 'skirt', 'sock', 'pants', 't shirt', 'tshirt', 'shorts'];

function buildExam2(): Step[] {
  const toy = pick(H.toys.filter((t) => t.pic));
  const cloth = pick(H.clothes.filter((t) => t.pic));
  const flyer = H.animals.find((a) => a.en === 'a duck')!;
  const walkers = H.animals.filter((a) => a.pic && H.animalCan[a.en.slice(2)]?.no.includes('fly'));
  const flyQ: Question = {...hearPickOf(flyer, [flyer, ...shuffle(walkers).slice(0, 2)]), ask: 'Which animal can fly?', reply: 'The duck can fly.'};
  const foodQ: Question = {...hearPickOf(pick(H.food.filter((f) => f.pic)), [...H.toys, ...H.clothes]), ask: 'Show me something you can eat.'};
  const card = (pic: string, rows: [string, string, string[], string][]): Step[] => [
    {part: 3, type: 'say', text: 'Look at this card.', pic},
    ...rows.map(([ask, model, keys, vi]): Step => ({part: 3, type: 'oral', pic, ask, model, keys, vi})),
  ];
  const part3 = [
    card('👧👗', [
      ['What’s she wearing?', 'She’s wearing a dress.', ['dress'], 'Bạn ấy đang mặc gì?'],
      ['Is she wearing a hat?', 'No, she isn’t.', ['no', 'nope'], 'Bạn ấy có đội mũ không?'],
    ]),
    card('👦💭🪁', [['What does he want?', 'He wants a kite.', ['kite'], 'Bạn ấy muốn gì?']]),
    card('🦆🦆🌊', [
      ['What are they?', 'They’re ducks.', ['duck'], 'Đây là con gì?'],
      ['What are they doing?', 'They’re swimming.', ['swim'], 'Chúng đang làm gì?'],
    ]),
    card('👧🍎😋', [
      ['Does she like apples?', 'Yes, she does.', ['yes', 'yeah'], 'Bạn ấy có thích táo không?'],
      ['What’s this?', 'It’s an apple.', ['apple'], '(Cô chỉ vào quả táo)'],
    ]),
    card('🐸', [
      ['Can a frog jump?', 'Yes, it can.', ['yes', 'yeah'], 'Con ếch có nhảy được không?'],
      ['Can a frog fly?', 'No, it can’t.', ['no', 'nope'], 'Con ếch có bay được không?'],
    ]),
  ];
  return [
    {part: 1, type: 'say', text: 'Hello! I’m your teacher. Let’s start the speaking test. Part one.'},
    {part: 1, type: 'oral', ask: 'What’s your name?', model: 'My name’s …', keys: 'any', vi: 'Con tên là gì?'},
    {part: 1, type: 'oral', ask: 'How old are you?', model: 'I’m six years old.', keys: AGES, vi: 'Con mấy tuổi?'},
    {part: 1, type: 'oral', ask: 'What’s your favorite toy?', model: 'My favorite toy is my teddy bear.', keys: TOYS, vi: 'Đồ chơi con thích nhất là gì?'},
    {part: 1, type: 'oral', ask: 'What do you like to eat?', model: 'I like bananas.', keys: FOODS, vi: 'Con thích ăn gì?'},
    {part: 1, type: 'oral', ask: 'What are you wearing today?', model: 'I’m wearing a T-shirt.', keys: [...CLOTHES, ...COLORS], vi: 'Hôm nay con mặc gì?'},
    {part: 2, type: 'say', text: 'Part two. Look and point.'},
    {part: 2, type: 'act', q: {...hearPickOf(toy, H.toys), ask: `Point to the ${toy.en.replace(/^an? /, '')}.`}},
    {part: 2, type: 'act', q: {...hearPickOf(cloth, H.clothes), ask: `Point to the ${cloth.en.replace(/^an? /, '')}.`}},
    {part: 2, type: 'act', q: flyQ},
    {part: 2, type: 'act', q: foodQ},
    {part: 3, type: 'say', text: 'Part three.'},
    ...shuffle(part3).slice(0, 4).flat(),
    {part: 3, type: 'say', text: 'That’s the end of the test. Well done! Goodbye!'},
  ];
}

function buildExam(sem: 1 | 2 = 1): Step[] {
  if (sem === 2) return buildExam2();
  const scene: Photo = {src: img('scene.jpg'), alt: 'Tranh phòng khách trong đề'};
  const first = pick(['tv', 'sofa']);
  const second = pick(askable.filter((a) => a !== first));
  const bedroom: Photo = {src: cards.bedroom, alt: 'Bạn nhỏ đang ngủ'};
  const kitchen: Photo = {src: cards.kitchen, alt: 'Mẹ đang nấu ăn'};
  const living: Photo = {src: cards.livingRoom, alt: 'Phòng khách'};
  const family: Photo = {src: cards.family, alt: 'Gia đình bốn người'};
  const part3: Step[][] = [
    [
      {part: 3, type: 'say', text: 'Look at this card.', photo: bedroom},
      {part: 3, type: 'oral', photo: bedroom, ask: 'Where is he?', model: 'He’s in the bedroom.', keys: ['bedroom', 'bed room'], vi: 'Bạn ấy ở phòng nào?'},
      {part: 3, type: 'oral', photo: bedroom, ask: 'What’s he doing?', model: 'He’s sleeping.', keys: ['sleep'], vi: 'Bạn ấy đang làm gì?'},
    ],
    [
      {part: 3, type: 'say', text: 'Look at this card.', photo: kitchen},
      {part: 3, type: 'oral', photo: kitchen, ask: 'Where is she?', model: 'She’s in the kitchen.', keys: ['kitchen'], vi: 'Cô ấy ở phòng nào?'},
      {part: 3, type: 'oral', photo: kitchen, ask: 'What’s she doing?', model: 'She’s cooking.', keys: ['cook'], vi: 'Cô ấy đang làm gì?'},
    ],
    [
      {part: 3, type: 'say', text: 'Look at this card.', photo: living},
      {part: 3, type: 'oral', photo: living, ask: 'What is it?', model: 'It’s the living room.', keys: ['living'], vi: 'Đây là phòng gì?'},
      {part: 3, type: 'oral', photo: living, ask: 'Is there a TV in the living room?', model: 'Yes, there is.', keys: ['yes', 'yeah'], vi: 'Trong phòng có ti vi không?'},
      {part: 3, type: 'oral', photo: living, ask: 'Is there a bed in the living room?', model: 'No, there isn’t.', keys: ['no', 'nope'], vi: 'Trong phòng có giường không?'},
    ],
    [
      {part: 3, type: 'say', text: 'Look at this card.', photo: family},
      {part: 3, type: 'oral', photo: family, ask: 'How many people are there?', model: 'There are four people.', keys: ['four', 'for', '4'], vi: 'Có mấy người?'},
      {part: 3, type: 'oral', photo: family, ask: 'Who’s he?', model: 'He’s the father.', keys: ['father', 'dad', 'daddy', 'papa'], vi: '(Cô chỉ vào người bố)'},
      {part: 3, type: 'oral', photo: family, ask: 'Who’s she?', model: 'She’s the mother.', keys: ['mother', 'mom', 'mum', 'mommy', 'mummy', 'mama'], vi: '(Cô chỉ vào người mẹ)'},
    ],
  ];
  return [
    {part: 1, type: 'say', text: 'Hello! I’m your teacher. Let’s start the speaking test. Part one.'},
    {part: 1, type: 'oral', ask: 'What’s your name?', model: 'My name’s …', keys: 'any', vi: 'Con tên là gì?'},
    {part: 1, type: 'oral', ask: 'How old are you?', model: 'I’m six years old.', keys: AGES, vi: 'Con mấy tuổi?'},
    {part: 1, type: 'oral', ask: 'What color do you like?', model: 'I like red.', keys: COLORS, vi: 'Con thích màu gì?'},
    {part: 1, type: 'oral', ask: 'How many people are there in your family?', model: 'Three.', keys: NUMS, vi: 'Nhà con có mấy người?'},
    {part: 2, type: 'say', text: 'Part two. Look at the picture.', photo: scene},
    {part: 2, type: 'act', q: whereTapOf(first)},
    {part: 2, type: 'act', q: whereTapOf(second)},
    {part: 2, type: 'act', q: whichIs()},
    {part: 2, type: 'act', q: placeIt()},
    {part: 3, type: 'say', text: 'Part three.'},
    ...shuffle(part3).flat(),
    {part: 3, type: 'say', text: 'That’s the end of the test. Well done! Goodbye!'},
  ];
}

/* ---------- Chấm câu nói ---------- */

const norm = (t: string) =>
  ` ${t
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
const expand = (t: string) =>
  t
    .replace(/'s /g, ' is ')
    .replace(/'m /g, ' am ')
    .replace(/'re /g, ' are ')
    .replace(/n't /g, ' not ');
const words = (t: string) => expand(norm(t)).trim().split(' ').filter(Boolean);

/** ok: có ý đúng; full: nói thành câu gần giống câu mẫu. */
function grade(s: Oral, texts: string[]) {
  let best = {ok: false, full: false};
  for (const t of texts) {
    const n = norm(t);
    if (!n.trim()) continue;
    const ok = s.keys === 'any' ? true : s.keys.some((k) => n.includes(` ${k}`));
    let full: boolean;
    if (s.keys === 'any') full = /\b(my name|name is|i am|i'm)\b/.test(n);
    else {
      const model = words(s.model);
      const said = new Set(words(t));
      full = model.filter((w) => said.has(w)).length / model.length >= 0.75;
    }
    if (+ok * 2 + +full > +best.ok * 2 + +best.full) best = {ok, full};
  }
  return best;
}

const PRAISE = ['Very good!', 'Excellent!', 'Great job!', 'Well done!'];

/* ---------- Bài thi ---------- */

type Row = {part: 1 | 2 | 3; ask: string; model: string; ok: boolean; heard?: string; manual?: boolean};
type Stage = 'talk' | 'listen' | 'judge' | 'act' | 'feedback';

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Exam({onSaved, semester = 1}: {onSaved: (score: number, total: number) => void; semester?: 1 | 2}) {
  const [phase, setPhase] = useState<'intro' | 'run' | 'end'>('intro');
  const mode = hearMode();
  const [mic, setMic] = useState(mode !== null);
  const [micNote, setMicNote] = useState('');
  const [steps, setSteps] = useState<Step[]>([]);
  const [idx, setIdx] = useState(0);
  const [stage, setStage] = useState<Stage>('talk');
  const [bubble, setBubble] = useState('');
  const [heard, setHeard] = useState('');
  const [verdict, setVerdict] = useState<boolean | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [t0, setT0] = useState(0);
  const [now, setNow] = useState(0);
  const [finished, setFinished] = useState(false);

  const token = useRef(0);
  const micOn = useRef(mic);
  const waiter = useRef<((v: boolean) => void) | null>(null);
  const out = useRef<Row[]>([]);

  const resolve = (v: boolean) => {
    const w = waiter.current;
    waiter.current = null;
    w?.(v);
  };
  const wait = () => new Promise<boolean>((r) => (waiter.current = r));

  // Rời trang giữa chừng: dừng đọc, dừng nghe.
  useEffect(
    () => () => {
      token.current++;
      hush();
      releaseHear();
    },
    [],
  );

  // Tới lượt bé: đưa tranh, hình lựa chọn hoặc nút chấm vào màn hình.
  useEffect(() => {
    if (stage !== 'act' && stage !== 'judge' && stage !== 'listen') return;
    const el = document.querySelector(stage === 'act' ? '.exam .scene-task, .exam .opts' : '.exam .exam-status');
    el?.scrollIntoView({block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }, [stage, idx]);

  useEffect(() => {
    if (phase !== 'run') return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [phase]);

  async function run(list: Step[]) {
    const t = ++token.current;
    const alive = () => token.current === t;
    out.current = [];
    for (let i = 0; i < list.length; i++) {
      if (!alive()) return;
      const s = list[i];
      setIdx(i);
      setHeard('');
      setVerdict(null);
      setPicked(null);
      if (s.type === 'say') {
        setStage('talk');
        setBubble(s.text);
        await say(s.text);
        await sleep(300);
        continue;
      }
      const ask = s.type === 'oral' ? s.ask : s.q.ask;
      setStage('talk');
      setBubble(ask);
      await say(ask);
      if (!alive()) return;

      let ok = false;
      let full = false;
      let said = '';
      let manual = false;
      if (s.type === 'act') {
        setStage('act');
        ok = await wait();
      } else {
        let retried = false;
        for (;;) {
          if (!micOn.current) {
            setStage('judge');
            manual = true;
            ok = full = await wait();
            break;
          }
          setStage('listen');
          setHeard('');
          const r = await hear(setHeard, 8000, 'en', PROMPT, true);
          if (!alive()) return;
          if (r.error && !['no-speech', 'aborted'].includes(r.error)) {
            // Không dùng được micro (chưa cho phép, không có micro, mất mạng…): chuyển sang bố mẹ chấm.
            micOn.current = false;
            setMic(false);
            setMicNote(
              r.error === 'not-allowed' || r.error === 'service-not-allowed'
                ? 'Trình duyệt chưa cho dùng micro, nên chuyển sang bố mẹ chấm.'
                : r.error === 'ai'
                  ? 'Hôm nay máy đã hết lượt nghe (hoặc mất mạng), nên chuyển sang bố mẹ chấm.'
                  : 'Không nghe được qua micro, nên chuyển sang bố mẹ chấm.',
            );
            continue;
          }
          if (!r.texts.length) {
            if (!retried) {
              retried = true;
              setStage('talk');
              setBubble('Can you say that again?');
              await say('Can you say that again?');
              if (!alive()) return;
              setBubble(ask);
              continue;
            }
            setStage('judge');
            manual = true;
            ok = full = await wait();
            break;
          }
          said = r.texts[0];
          setHeard(said);
          ({ok, full} = grade(s, r.texts));
          break;
        }
      }
      if (!alive()) return;

      const model = s.type === 'oral' ? s.model : (s.q.reply ?? '');
      out.current = [...out.current, {part: s.part, ask, model, ok, heard: said || undefined, manual}];
      setRows(out.current);
      setVerdict(ok);
      setStage('feedback');
      const fb = ok ? (s.type === 'oral' && !full ? `Good! You can say: ${model}` : pick(PRAISE)) : `Listen. ${model}`;
      setBubble(fb);
      await say(fb);
      if (!alive()) return;
      await sleep(900);
    }
    if (!alive()) return;
    finish(true);
  }

  async function finish(complete: boolean) {
    token.current++;
    hush();
    stopHearing();
    resolve(false);
    setNow(Date.now());
    setFinished(complete);
    setPhase('end');
    const r = out.current;
    if (complete && r.length) {
      onSaved(r.filter((x) => x.ok).length, r.length);
    }
  }

  const start = () => {
    // Gọi đọc ngay trong lần bấm để Safari trên iPhone cho phép đọc tiếp về sau.
    speak(' ');
    micOn.current = mic;
    if (mic) prepareHear();
    const list = buildExam(semester);
    setSteps(list);
    setRows([]);
    setMicNote('');
    setT0(Date.now());
    setNow(Date.now());
    setPhase('run');
    run(list);
  };

  /** Bố mẹ sửa điểm khi máy nghe nhầm. */
  const regrade = (k: number, ok: boolean) => {
    out.current = out.current.map((r, j) => (j === k ? {...r, ok, manual: true} : r));
    setRows(out.current);
    if (k === out.current.length - 1) setVerdict(ok);
  };

  /* ----- Màn mở đầu ----- */
  if (phase === 'intro')
    return (
      <div className="card exam-intro">
        <div className="teacher-face" aria-hidden="true">
          👩‍🏫
        </div>
        <h2>Thi thử nói tiếng Anh với cô</h2>
        <p className="muted">
          {semester === 2
            ? 'Khoảng 5 phút, 3 phần theo Unit 5–9: chào hỏi, chỉ vào hình, thẻ tranh. Cô đọc câu hỏi, con trả lời to. Ở Part II con chạm vào hình đúng.'
            : 'Khoảng 5 phút, đủ 3 phần như đề: chào hỏi, tranh phòng khách, thẻ tranh. Cô đọc câu hỏi, con trả lời to. Ở Part II con chạm vào tranh.'}
        </p>
        {!canSpeak() && <p className="error">Trình duyệt này không đọc to được. Hãy dùng Chrome, Edge hoặc Safari.</p>}
        {mode ? (
          <label className="switch-row">
            <input type="checkbox" checked={mic} onChange={(e) => setMic(e.target.checked)} />
            <span>
              <strong>Cô nghe con nói qua micro</strong>
              <span className="muted small">
                {mode === 'browser'
                  ? 'Giọng con được gửi tới dịch vụ nhận giọng nói của trình duyệt (Google trên Chrome, Microsoft trên Edge, Apple trên Safari) để chuyển thành chữ. Tắt đi thì bố mẹ nghe và chấm.'
                  : 'Giọng con được gửi tới AI nhận giọng nói của Cloudflare (Whisper) để chuyển thành chữ, không lưu bản ghi. Tắt đi thì bố mẹ nghe và chấm.'}
              </span>
            </span>
          </label>
        ) : (
          <p className="muted small">Trình duyệt này không dùng được micro, nên bố mẹ nghe con trả lời và bấm chấm.</p>
        )}
        <p className="muted small">Bố mẹ ngồi cạnh con. Máy nghe giọng trẻ con đôi khi nhầm, bố mẹ có thể chấm lại sau mỗi câu.</p>
        <button className="btn btn-primary big-btn" onClick={start}>
          Bắt đầu thi
        </button>
      </div>
    );

  /* ----- Kết quả ----- */
  if (phase === 'end') {
    const score = rows.filter((r) => r.ok).length;
    const ratio = rows.length ? score / rows.length : 0;
    const starsN = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.4 ? 1 : 0;
    return (
      <div className="card exam-end">
        <div className="stars big-stars" aria-label={`${starsN} sao`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={i < starsN ? 'star' : 'star off'}>
              ⭐
            </span>
          ))}
        </div>
        <h2>
          {finished ? 'Con đã thi xong!' : 'Đã dừng bài thi'} Đúng {score}/{rows.length} câu
        </h2>
        <p className="muted">Thời gian: {mmss(now - t0)}</p>
        {finished && rows.length > 0 && (
          <Coach
            facts={{
              subject: 'en',
              title: semester === 2 ? 'Thi thử nói Unit 5–9' : 'Thi thử nói',
              score,
              total: rows.length,
              wrong: rows.filter((r) => !r.ok).slice(0, 5).map((r) => ({ask: r.ask, right: r.model.slice(0, 60), ...(r.heard ? {heard: r.heard.slice(0, 60)} : {})})),
            }}
          />
        )}
        <div className="part-sum">
          {([1, 2, 3] as const).map((p) => {
            const r = rows.filter((x) => x.part === p);
            return (
              <div key={p}>
                <span className="muted small">{PART_NAME[semester][p]}</span>
                <strong>
                  {r.filter((x) => x.ok).length}/{r.length}
                </strong>
              </div>
            );
          })}
        </div>
        <ul className="exam-rows">
          {rows.map((r, k) => (
            <li key={k} className={r.ok ? 'ok-row' : 'bad-row'}>
              <span className="mark" aria-label={r.ok ? 'Đúng' : 'Chưa đúng'}>
                {r.ok ? '✔' : '✘'}
              </span>
              <span className="row-body">
                <button className="link-btn" onClick={() => speak(r.ask)}>
                  🔊 {r.ask}
                </button>
                {r.heard && <span className="muted small">Con nói: “{r.heard}”</span>}
                <button className="link-btn ok" onClick={() => speak(r.model)}>
                  Câu mẫu: {r.model}
                </button>
              </span>
              <button className="btn btn-plain small" onClick={() => regrade(k, !r.ok)}>
                {r.ok ? 'Chấm sai' : 'Chấm đúng'}
              </button>
            </li>
          ))}
        </ul>
        {finished && <p className="muted small">Điểm đã lưu lúc thi xong; chấm lại ở đây chỉ để xem, không đổi điểm đã lưu.</p>}
        <button className="btn btn-primary" onClick={start}>
          Thi lại
        </button>
      </div>
    );
  }

  /* ----- Đang thi ----- */
  const s = steps[idx];
  const graded = steps.filter((x) => x.type !== 'say').length;
  const q = s.type === 'act' ? s.q : null;
  const sceneV = q && (q.visual.kind === 'find' || q.visual.kind === 'place') ? q.visual : null;
  const last = rows.length - 1;

  return (
    <div className="card exam">
      <div className="exam-top">
        <span className="chip">{PART_NAME[semester][s.part]}</span>
        <progress value={rows.length} max={graded} aria-label="Tiến độ" />
        <span className="timer" aria-label="Thời gian">
          ⏱ {mmss(now - t0)} / 5:00
        </span>
        <button className="btn btn-plain small" onClick={() => finish(false)}>
          Dừng
        </button>
      </div>

      <div className="teacher">
        <span className={`teacher-face${stage === 'talk' || stage === 'feedback' ? ' talking' : ''}`} aria-hidden="true">
          👩‍🏫
        </span>
        <div className="bubble" aria-live="polite">
          <p>{bubble}</p>
          {s.type === 'oral' && <p className="muted small">{s.vi}</p>}
          {s.type !== 'say' && (
            <button className="link-btn" onClick={() => speak(s.type === 'oral' ? s.ask : s.q.ask)}>
              🔊 Nghe lại câu hỏi
            </button>
          )}
        </div>
      </div>

      {s.photo && !sceneV && <img className="exam-photo" src={s.photo.src} alt={s.photo.alt} />}
      {s.pic && !s.photo && (
        <div className="exam-pic" aria-hidden="true">
          {s.pic}
        </div>
      )}
      {sceneV && <SceneTask key={idx} v={sceneV} done={stage === 'feedback'} locked={stage !== 'act'} onDone={resolve} />}
      {q && !sceneV && (
        <div className="opts pics">
          {q.options.map((o, k) => {
            const st = picked === null ? '' : k === q.answer ? 'right' : k === picked ? 'wrong' : 'off';
            return (
              <button
                key={k}
                className={`opt ${st}`}
                disabled={stage !== 'act'}
                onClick={() => {
                  setPicked(k);
                  resolve(k === q.answer);
                }}
              >
                {o.img && <img src={o.img} alt="" draggable={false} />}
                {o.pic && (
                  <span className="pic" aria-hidden="true">
                    {o.pic}
                  </span>
                )}
                <span className="sr-only">Hình {k + 1}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="exam-status" aria-live="polite">
        {stage === 'listen' && (
          <>
            <p className="listening">
              <span className="mic-dot" aria-hidden="true" /> Cô đang nghe con nói…
            </p>
            <p className="heard">{heard || ' '}</p>
            <button className="btn btn-plain" onClick={finishHearing}>
              Con nói xong
            </button>
          </>
        )}
        {stage === 'judge' && (
          <>
            <p>Con trả lời to nhé. Bố mẹ nghe rồi bấm:</p>
            <div className="judge">
              <button className="btn btn-primary" onClick={() => resolve(true)}>
                ✔ Con nói đúng
              </button>
              <button className="btn btn-plain" onClick={() => resolve(false)}>
                ✘ Chưa đúng
              </button>
            </div>
          </>
        )}
        {stage === 'feedback' && verdict !== null && (
          <>
            <p className={verdict ? 'ok big' : 'error big'}>{verdict ? '✔ Đúng rồi!' : '✘ Chưa đúng'}</p>
            {heard && <p className="heard">Con nói: “{heard}”</p>}
            {s.type === 'oral' && !rows[last]?.manual && (
              <button className="link-btn" onClick={() => regrade(last, !verdict)}>
                Máy nghe nhầm? {verdict ? 'Chấm là sai' : 'Chấm là đúng'}
              </button>
            )}
          </>
        )}
        {micNote && <p className="muted small">{micNote}</p>}
      </div>
    </div>
  );
}
