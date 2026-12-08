/**
 * Nói thay gõ: nhận giọng nói tiếng Việt bằng tính năng có sẵn của trình duyệt (Web Speech API).
 * Miễn phí, không qua máy chủ của mình (Chrome gửi âm thanh tới Google, Safari tới Apple để đổi ra chữ).
 */
import {useEffect, useRef, useState} from 'react';
import {Icon} from './icons';

type Alt = {transcript: string};
type Result = ArrayLike<Alt> & {isFinal: boolean};
type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: {results: ArrayLike<Result>}) => void) | null;
  onerror: ((e: {error: string}) => void) | null;
  onend: (() => void) | null;
};
type RecCtor = new () => Rec;

const Recognition = (): RecCtor | undefined => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as Record<string, RecCtor | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
export const canDictate = () => !!Recognition();

const ERRORS: Record<string, string> = {
  'not-allowed': 'Chưa được dùng micro. Hãy cho phép micro cho trang này trong cài đặt trình duyệt rồi thử lại.',
  'service-not-allowed': 'Trình duyệt đang tắt nhận giọng nói. Trên iPhone, bật Đọc chính tả trong Cài đặt › Cài đặt chung › Bàn phím.',
  'audio-capture': 'Không tìm thấy micro trên máy.',
  network: 'Nhận giọng nói cần có mạng. Kiểm tra kết nối rồi thử lại.',
  'no-speech': 'Chưa nghe thấy gì. Bấm micro rồi nói gần máy hơn nhé.',
  'language-not-supported': 'Trình duyệt này chưa nhận được tiếng Việt.',
};
export const dictationError = (code: string) => ERRORS[code] ?? 'Không nhận được giọng nói, thử lại nhé.';

/**
 * Ghép kết quả thành một đoạn. Chrome trên Android ở chế độ nghe liên tục hay trả lại cả câu cũ
 * trong kết quả mới ("ăn sáng", "ăn sáng 30 nghìn"): bỏ phần lặp đó.
 */
export function joinResults(results: ArrayLike<Result>) {
  const parts: string[] = [];
  for (let i = 0; i < results.length; i++) {
    const t = results[i][0]?.transcript.trim() ?? '';
    if (!t) continue;
    const prev = parts[parts.length - 1];
    if (prev && t.toLowerCase().startsWith(prev.toLowerCase())) parts[parts.length - 1] = t;
    else if (!(prev && prev.toLowerCase().endsWith(t.toLowerCase()))) parts.push(t);
  }
  return parts.join(' ');
}

/**
 * Nghe cho tới khi người dùng bấm Xong (hoặc im lặng lâu, hoặc quá maxMs).
 * text: phần đã nghe được, cập nhật liên tục để hiện ra màn hình.
 */
export function useDictation(maxMs = 90_000) {
  const [listening, setListening] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const rec = useRef<Rec | null>(null);

  useEffect(() => () => rec.current?.abort(), []);

  /** Gọi ngay trong lúc bấm nút (Safari chỉ cho mở micro khi người dùng vừa bấm). */
  const start = (onDone: (text: string) => void) => {
    const R = Recognition();
    if (!R) return setError('Trình duyệt này chưa nhận giọng nói. Hãy dùng Chrome hoặc Safari.');
    rec.current?.abort();
    const r = new R();
    rec.current = r;
    r.lang = 'vi-VN';
    r.interimResults = true;
    r.continuous = true;
    r.maxAlternatives = 1;
    let heard = '';
    let err = '';
    r.onresult = (e) => {
      heard = joinResults(e.results);
      setText(heard);
    };
    r.onerror = (e) => {
      if (e.error !== 'aborted') err = e.error;
    };
    const timer = setTimeout(() => r.stop(), maxMs);
    r.onend = () => {
      clearTimeout(timer);
      if (rec.current !== r) return;
      rec.current = null;
      setListening(false);
      if (heard.trim()) onDone(heard.trim());
      else if (err || !heard) setError(dictationError(err || 'no-speech'));
    };
    setText('');
    setError('');
    try {
      r.start();
      setListening(true);
    } catch {
      clearTimeout(timer);
      rec.current = null;
      setError(dictationError(''));
    }
  };

  /** Nói xong: dừng nghe, giữ phần đã nghe (onDone được gọi khi trình duyệt trả kết quả cuối). */
  const stop = () => rec.current?.stop();
  /** Hủy: bỏ phần đang nghe. */
  const cancel = () => {
    const r = rec.current;
    rec.current = null;
    r?.abort();
    setListening(false);
    setText('');
  };

  return {listening, text, error, setError, start, stop, cancel};
}

/** Khung "đang nghe": chữ hiện dần, nút Xong và Hủy. */
export function Listening({text, onStop, onCancel, hint}: {text: string; onStop: () => void; onCancel: () => void; hint?: string}) {
  return (
    <div className="listening" role="status" aria-live="polite">
      <span className="rec-dot" aria-hidden="true" />
      <p className={text ? '' : 'muted'}>{text || hint || 'Đang nghe… cứ nói tự nhiên'}</p>
      <div className="row end">
        <button type="button" className="btn btn-plain small" onClick={onCancel}>
          Hủy
        </button>
        <button type="button" className="btn btn-primary small" onClick={onStop}>
          Xong
        </button>
      </div>
    </div>
  );
}

/** "ăn sáng 30 nghìn xuống dòng mua sữa" → viết hoa đầu câu, "xuống dòng" thành dấu xuống dòng. */
export function tidySpeech(t: string) {
  return t
    .replace(/\s*\b(xuống dòng|dòng mới)\b\s*/gi, '\n')
    .split('\n')
    .map((line) => line.trim().replace(/^./, (c) => c.toUpperCase()))
    .filter(Boolean)
    .join('\n');
}

/** Nút micro tròn. Không hiện gì nếu trình duyệt không nhận giọng nói (ví dụ Firefox). */
export function MicButton({label, onClick, small}: {label: string; onClick: () => void; small?: boolean}) {
  if (!canDictate()) return null;
  return (
    <button type="button" className={`mic-btn${small ? ' small' : ''}`} aria-label={label} title={label} onClick={onClick}>
      <Icon name="mic" size={small ? 18 : 22} />
    </button>
  );
}

/** Dòng đầu, tối đa 8 từ, làm tiêu đề ghi chú. */
export function titleFrom(text: string) {
  const words = text.split('\n')[0].replace(/[.,;:!?]+$/, '').split(/\s+/).filter(Boolean);
  return words.length > 8 ? `${words.slice(0, 8).join(' ')}…` : words.join(' ');
}
