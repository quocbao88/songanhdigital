/**
 * Thu âm micro thành WAV 16 kHz, mono, 16 bit (đúng dạng Whisper trên Workers AI cần), trả base64.
 * Dùng ScriptProcessorNode vì chạy được cả trên Safari iOS cũ; xử lý nhẹ, chỉ trong trình duyệt.
 */
import {api} from '../api';
import type {Lang} from './speech';

export const RATE = 16_000;
export const MAX_SECS = 30;

export const canRecord = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== 'undefined';

export type Recording = {stop: () => Promise<{wav: string; secs: number}>; cancel: () => void; level: () => number};

let shared: AudioContext | null = null;
/** Mở sẵn AudioContext trong lúc bấm nút, để thu âm về sau (không do bấm nút) vẫn chạy được (bài thi nói). */
export function warmAudio() {
  if (!canRecord() || (shared && shared.state !== 'closed')) return;
  shared = new AudioContext();
  void shared.resume().catch(() => {});
}
export function coolAudio() {
  void shared?.close().catch(() => {});
  shared = null;
}

export async function record(maxSecs = MAX_SECS): Promise<Recording> {
  // Tạo AudioContext ngay trong lúc bé bấm nút (trước mọi await): Safari iOS và Chrome chỉ cho chạy âm thanh khi có thao tác.
  const own = !shared || shared.state === 'closed';
  const ctx = own ? new AudioContext() : shared!;
  const resumed = ctx.resume();
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio: {channelCount: 1, echoCancellation: true, noiseSuppression: true}});
  } catch (e) {
    if (own) void ctx.close();
    throw e;
  }
  await resumed.catch(() => {});
  const src = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const chunks: Float32Array[] = [];
  let peak = 0;
  let total = 0;
  const limit = ctx.sampleRate * maxSecs;
  node.onaudioprocess = (e) => {
    if (total >= limit) return;
    const d = e.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(d));
    total += d.length;
    let p = 0;
    for (let i = 0; i < d.length; i += 16) p = Math.max(p, Math.abs(d[i]));
    peak = p;
  };
  src.connect(node);
  node.connect(ctx.destination);
  const close = () => {
    node.disconnect();
    src.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    if (own) void ctx.close();
  };
  return {
    level: () => peak,
    cancel: close,
    stop: async () => {
      close();
      const pcm = downsample(join(chunks, total), ctx.sampleRate, RATE);
      return {wav: toBase64(wav(pcm)), secs: pcm.length / RATE};
    },
  };
}

function join(chunks: Float32Array[], n: number) {
  const out = new Float32Array(n);
  let o = 0;
  for (const c of chunks) {
    out.set(c.subarray(0, Math.min(c.length, n - o)), o);
    o += c.length;
    if (o >= n) break;
  }
  return out;
}

/** Hạ tần số lấy mẫu bằng cách lấy trung bình từng khoảng (đủ tốt cho giọng nói). */
export function downsample(x: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return x;
  const ratio = from / to;
  const out = new Float32Array(Math.floor(x.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio);
    const b = Math.min(x.length, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let k = a; k < b; k++) s += x[k];
    out[i] = s / Math.max(1, b - a);
  }
  return out;
}

export function wav(pcm: Float32Array): Uint8Array {
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return new Uint8Array(buf);
}

function toBase64(b: Uint8Array) {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Gửi bản ghi cho Whisper. null khi hết hạn mức, AI lỗi hay mất mạng: giao diện dùng cách khác. */
export async function transcribe(wavB64: string, lang: Lang, prompt: string): Promise<string | null> {
  try {
    const r = await api<{ok: boolean; text?: string}>('speech', {audio: wavB64, lang, prompt: prompt.slice(0, 300)});
    return r.ok && typeof r.text === 'string' ? r.text : null;
  } catch {
    return null;
  }
}
