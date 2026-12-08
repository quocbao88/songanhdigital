/** Đọc to tiếng Anh bằng giọng có sẵn của máy (Web Speech API): miễn phí, không cần mạng ở hầu hết thiết bị. */

let voice: SpeechSynthesisVoice | null = null;

function chooseVoice() {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  // Ưu tiên giọng tự nhiên (Edge/Chrome/Safari), rồi tới en-US / en-GB bất kỳ.
  voice =
    en.find((v) => /natural|samantha|aria|jenny|google us/i.test(v.name)) ??
    en.find((v) => v.lang === 'en-US') ??
    en.find((v) => v.lang === 'en-GB') ??
    en[0] ??
    null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  chooseVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', chooseVoice);
}

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string, rate = 0.85) {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  // Dấu … và ’ đọc không tự nhiên: thay bằng khoảng lặng ngắn và dấu nháy thường.
  const u = new SpeechSynthesisUtterance(text.replace(/…/g, ', ').replace(/’/g, "'"));
  u.lang = voice?.lang ?? 'en-US';
  if (voice) u.voice = voice;
  u.rate = rate;
  synth.speak(u);
}

/** Đọc to và chờ đọc xong (có hạn giờ phòng khi trình duyệt không báo "đã xong"). */
export function say(text: string, rate = 0.85): Promise<void> {
  if (!canSpeak() || !text.trim()) return Promise.resolve();
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/…/g, ', ').replace(/’/g, "'"));
    u.lang = voice?.lang ?? 'en-US';
    if (voice) u.voice = voice;
    u.rate = rate;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, 1500 + text.length * 110);
    u.onend = finish;
    u.onerror = finish;
    synth.speak(u);
  });
}

export function hush() {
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
export function listen(onPartial: (t: string) => void, ms = 8000): Promise<Heard> {
  const R = Recognition();
  if (!R) return Promise.resolve({texts: [], error: 'unsupported'});
  stopListening();
  return new Promise((resolve) => {
    const rec = new R();
    current = rec;
    rec.lang = 'en-US';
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
