/** Đọc to tiếng Anh và tiếng Việt bằng giọng có sẵn của máy (Web Speech API): miễn phí, không cần mạng ở hầu hết thiết bị.
 *
 * Những chỗ làm máy im lặng mà phần dưới xử lý:
 * - iPhone/iPad chỉ cho đọc sau khi trang đã đọc một lần ngay trong lần chạm của người dùng
 *   (câu hỏi tự đọc khi sang câu mới không phải lần chạm), nên lần chạm đầu tiên mở khóa giọng đọc.
 * - iPhone để im lặng (công tắc/nút Tác vụ) thì giọng đọc cũng im: lần chạm đầu phát một đoạn âm thanh
 *   câm để trang được dùng loa như khi phát nhạc; trang Học vẫn nhắc tắt chế độ im lặng.
 * - Sau khi chuyển sang app khác rồi quay lại, Safari/Chrome có thể kẹt ở trạng thái tạm dừng: gọi resume().
 * - Chrome có lúc bỏ câu đọc ngay sau cancel(), và dọn mất câu đang đọc nếu không còn ai giữ:
 *   giữ tham chiếu, và chưa bắt đầu sau 1 giây thì đọc lại một lần.
 * - Chrome trên Android hay im lặng hoàn toàn vì ba lẽ: (1) speak() gọi ngay sau cancel() bị bỏ, nên chờ một nhịp;
 *   (2) câu mở khóa chỉ có khoảng trắng có thể kẹt ở trạng thái đang đọc, nên Android không cần câu đó;
 *   (3) gán giọng (u.voice) mà máy chưa có dữ liệu giọng đó thì không ra tiếng, nên chỉ đặt ngôn ngữ cho máy tự chọn.
 *   Vẫn im thì báo lên giao diện (onTrouble) để nhắc bố mẹ kiểm tra âm lượng và bộ giọng nói của máy. */

export type Lang = 'en' | 'vi';

const voice: Record<Lang, SpeechSynthesisVoice | null> = {en: null, vi: null};

function chooseVoice() {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  // Ưu tiên giọng tự nhiên (Edge/Chrome/Safari), rồi tới en-US / en-GB bất kỳ.
  voice.en =
    en.find((v) => /natural|samantha|aria|jenny|google us/i.test(v.name)) ??
    en.find((v) => norm(v.lang) === 'en-US') ??
    en.find((v) => norm(v.lang) === 'en-GB') ??
    en[0] ??
    null;
  // Tiếng Việt: Windows/Edge có HoaiMy, NamMinh, An; iPhone có Linh; Android có Google tiếng Việt.
  const vi = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('vi'));
  voice.vi = vi.find((v) => /natural|online|hoaimy|linh|google/i.test(v.name)) ?? vi[0] ?? null;
  for (const f of listeners) f();
}

const listeners = new Set<() => void>();
/** Báo khi danh sách giọng đọc thay đổi (máy tải giọng muộn). */
export const onVoices = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));
/** Máy có giọng đọc tiếng Việt không. */
export const hasVoice = (lang: Lang) => canSpeak() && (lang === 'en' || !!voice.vi);
// Android có máy báo 'en_US'.
const norm = (lang: string) => lang.replace('_', '-');

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

export const isIOS = () =>
  typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** 0,2 giây âm thanh câm (WAV 8 kHz, 8 bit). */
function silence(): string {
  const n = 1600;
  const b = new DataView(new ArrayBuffer(44 + n));
  const str = (o: number, t: string) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  b.setUint32(4, 36 + n, true);
  str(8, 'WAVEfmt ');
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true);
  b.setUint32(28, 8000, true);
  b.setUint16(32, 1, true);
  b.setUint16(34, 8, true);
  str(36, 'data');
  b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([b.buffer], {type: 'audio/wav'}));
}

let unlocked = false;
/** Gọi trong một lần chạm/bấm của người dùng. */
export function unlockSpeech() {
  if (unlocked || !canSpeak()) return;
  unlocked = true;
  // Android Chrome chỉ cần một lần chạm (đã có), và câu trắng có thể làm kẹt hàng đợi đọc.
  if (isAndroid()) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  window.speechSynthesis.speak(u);
  if (isIOS()) {
    const a = new Audio(silence());
    a.setAttribute('playsinline', '');
    a.play().catch(() => {});
  }
}

if (canSpeak()) {
  chooseVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', chooseVoice);
  for (const ev of ['pointerdown', 'keydown'] as const) document.addEventListener(ev, unlockSpeech, {capture: true, once: true});
}

// Giữ câu đang đọc để trình duyệt không dọn mất giữa chừng.
const keep = new Set<SpeechSynthesisUtterance>();
let talking: SpeechSynthesisUtterance | null = null;

function utter(text: string, rate: number, lang: Lang) {
  // Dấu … và ’ đọc không tự nhiên: thay bằng khoảng lặng ngắn và dấu nháy thường.
  const u = new SpeechSynthesisUtterance(text.replace(/…/g, ', ').replace(/’/g, "'").replace(/□/g, lang === 'vi' ? ' ô trống ' : ' blank '));
  if (!voice[lang]) chooseVoice();
  const v = voice[lang];
  // Android: chỉ đặt ngôn ngữ, để máy tự chọn giọng đã cài (giọng liệt kê mà chưa tải dữ liệu thì im lặng).
  u.lang = v && !isAndroid() ? norm(v.lang) : lang === 'vi' ? 'vi-VN' : 'en-US';
  if (v && !isAndroid()) u.voice = v;
  u.rate = rate;
  keep.add(u);
  const drop = () => keep.delete(u);
  u.addEventListener('end', drop);
  u.addEventListener('error', drop);
  return u;
}

/* ---------- Báo khi máy không ra tiếng ---------- */

let trouble = false;
const troubleListeners = new Set<() => void>();
const setTrouble = (v: boolean) => {
  if (trouble === v) return;
  trouble = v;
  for (const f of troubleListeners) f();
};
/** Máy đã thử đọc mà không bắt đầu được (im lặng): giao diện nên nhắc kiểm tra loa và bộ giọng nói. */
export const hasTrouble = () => trouble;
export const onTrouble = (f: () => void) => (troubleListeners.add(f), () => void troubleListeners.delete(f));

function start(u: SpeechSynthesisUtterance) {
  const synth = window.speechSynthesis;
  const android = isAndroid();
  talking = u;
  let started = false;
  u.addEventListener('start', () => {
    started = true;
    setTrouble(false);
  });
  const go = () => {
    if (talking !== u) return;
    synth.resume();
    synth.speak(u);
  };
  // Android bỏ câu đọc gọi ngay sau cancel(): chờ một nhịp rồi mới đọc.
  const restart = () => {
    synth.cancel();
    if (android) setTimeout(go, 150);
    else go();
  };
  if (synth.speaking || synth.pending) restart();
  else go();
  const check = (again: boolean) =>
    setTimeout(() => {
      if (started || talking !== u) return;
      // Máy khác Android: đang tải giọng (speaking = true) thì cứ chờ. Android: speaking kẹt cũng phải đọc lại.
      if (synth.speaking && !android) return;
      if (again) {
        restart();
        check(false);
      } else setTrouble(true);
    }, again ? 1200 : 2500);
  check(true);
}

export function speak(text: string, rate = 0.85, lang: Lang = 'en') {
  if (!canSpeak()) return;
  if (!text.trim()) return unlockSpeech();
  start(utter(text, rate, lang));
}

/** Đọc tiếng Việt (tốc độ thường, giọng vi-VN nếu máy có). */
export const speakVi = (text: string, rate = 0.95) => speak(text, rate, 'vi');

/** Đọc to và chờ đọc xong (có hạn giờ phòng khi trình duyệt không báo "đã xong"). */
export function say(text: string, rate = 0.85, lang: Lang = 'en'): Promise<void> {
  if (!canSpeak() || !text.trim()) return Promise.resolve();
  return new Promise((resolve) => {
    const u = utter(text, rate, lang);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, 2500 + text.length * 110);
    u.addEventListener('end', finish);
    u.addEventListener('error', finish);
    start(u);
  });
}

export function hush() {
  talking = null;
  if (canSpeak()) window.speechSynthesis.cancel();
}

/* ---------- Nghe bé trả lời (nhận dạng giọng nói của trình duyệt) ---------- */

type Rec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: {resultIndex: number; results: ArrayLike<ArrayLike<{transcript: string}> & {isFinal: boolean}>}) => void) | null;
  onerror: ((e: {error: string}) => void) | null;
  onend: (() => void) | null;
};
type RecCtor = new () => Rec;

const Recognition = (): RecCtor | undefined =>
  typeof window === 'undefined' ? undefined : ((window as unknown as Record<string, RecCtor | undefined>).SpeechRecognition ?? (window as unknown as Record<string, RecCtor | undefined>).webkitSpeechRecognition);

export const canListen = () => !!Recognition();

export type Heard = {texts: string[]; error?: string};

let current: Rec | null = null;

/** Nghe một câu trả lời. Trả về các cách hiểu (tốt nhất trước) hoặc mã lỗi. */
export function listen(onPartial: (t: string) => void, ms = 8000, lang: Lang = 'en'): Promise<Heard> {
  const R = Recognition();
  if (!R) return Promise.resolve({texts: [], error: 'unsupported'});
  stopListening();
  return new Promise((resolve) => {
    const rec = new R();
    current = rec;
    rec.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.continuous = false;
    const finals: string[] = [];
    let error: string | undefined;
    rec.onresult = (e) => {
      let partial = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          for (let k = 0; k < r.length; k++) if (r[k].transcript.trim()) finals.push(r[k].transcript.trim());
        } else partial += r[0].transcript;
      }
      onPartial(finals[0] ?? partial);
    };
    rec.onerror = (e) => {
      error = e.error;
    };
    const timer = setTimeout(() => rec.stop(), ms);
    rec.onend = () => {
      clearTimeout(timer);
      if (current === rec) current = null;
      resolve({texts: finals, error: finals.length ? undefined : (error ?? 'no-speech')});
    };
    try {
      rec.start();
    } catch {
      clearTimeout(timer);
      resolve({texts: [], error: 'start-failed'});
    }
  });
}

/** Bé nói xong sớm: dừng nghe, giữ phần đã nghe được. */
export function finishListening() {
  current?.stop();
}

export function stopListening() {
  const r = current;
  current = null;
  if (r) {
    r.onresult = null;
    r.abort();
  }
}

const RATE: Record<Lang, number> = {en: 0.85, vi: 0.95};
/** Đọc chậm vừa cho bé lớp 1. */
export const talk = (text: string, lang: Lang) => speak(text, RATE[lang], lang);
