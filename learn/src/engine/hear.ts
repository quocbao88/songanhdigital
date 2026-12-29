/**
 * Nghe bé trả lời một câu: dùng nhận giọng của trình duyệt khi có (miễn phí, có chữ tạm thời),
 * không có thì thu âm và gửi Whisper (Workers AI, tính vào hạn mức nói của bé).
 * Whisper: tự dừng khi bé nói xong (im lặng ~1,3 giây); không nghe thấy tiếng thì không gửi AI.
 */
import {isSignedIn} from '../api';
import {canRecord, coolAudio, record, transcribe, warmAudio, type Recording} from './recorder';
import {canListen, finishListening, listen, stopListening, type Heard, type Lang} from './speech';

export type HearMode = 'browser' | 'whisper' | null;
export const hearMode = (): HearMode => (canListen() ? 'browser' : canRecord() && isSignedIn() ? 'whisper' : null);

const LOUD = 0.08;
const QUIET_MS = 1300;
let cur: {rec: Recording; finish: (cancel: boolean) => void} | null = null;
let gen = 0;

/** Gọi trong lần bấm "Bắt đầu" để trình duyệt cho thu âm về sau. */
export const prepareHear = () => {
  if (hearMode() === 'whisper') warmAudio();
};
export const releaseHear = () => {
  stopHearing();
  coolAudio();
};

const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** rejectEcho: gợi ý không phải câu bé cần nói, nên chữ nghe được mà lặp lại gợi ý là Whisper tự bịa, coi như chưa nghe thấy. */
export async function hear(onPartial: (t: string) => void, ms: number, lang: Lang, prompt: string, rejectEcho = false): Promise<Heard> {
  const mode = hearMode();
  if (mode === 'browser') return listen(onPartial, ms, lang);
  if (mode === null) return {texts: [], error: 'unsupported'};
  stopHearing();
  const my = ++gen;
  let rec: Recording;
  try {
    rec = await record(ms / 1000 + 1);
  } catch {
    return {texts: [], error: 'not-allowed'};
  }
  if (my !== gen) {
    rec.cancel();
    return {texts: [], error: 'aborted'};
  }
  let spoke = false;
  const cancelled = await new Promise<boolean>((res) => {
    let quiet = 0;
    const t0 = Date.now();
    const id = setInterval(() => {
      if (rec.level() > LOUD) {
        spoke = true;
        quiet = 0;
      } else if (spoke) quiet += 100;
      if ((spoke && quiet >= QUIET_MS) || Date.now() - t0 >= ms) finish(false);
    }, 100);
    const finish = (cancel: boolean) => {
      clearInterval(id);
      cur = null;
      res(cancel);
    };
    cur = {rec, finish};
  });
  if (cancelled) {
    rec.cancel();
    return {texts: [], error: 'aborted'};
  }
  const {wav, secs} = await rec.stop();
  if (!spoke || secs < 0.4) return {texts: [], error: 'no-speech'};
  onPartial('…');
  const text = await transcribe(wav, lang, prompt);
  if (text === null) return {texts: [], error: 'ai'};
  const t = text.trim();
  if (rejectEcho && plain(t).includes(plain(prompt).slice(0, 24))) return {texts: [], error: 'no-speech'};
  return t ? {texts: [t]} : {texts: [], error: 'no-speech'};
}

/** Bé bấm "Con nói xong". */
export function finishHearing() {
  if (cur) cur.finish(false);
  else finishListening();
}
export function stopHearing() {
  gen++;
  if (cur) cur.finish(true);
  stopListening();
}
