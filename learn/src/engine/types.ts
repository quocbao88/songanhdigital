/** Kiểu dùng chung cho cả ba môn: câu hỏi, hình minh họa, bài học, môn học. */
import type {ComponentType} from 'react';
import type {Answer} from '../progress';
import type {PlantPart, Word} from '../subjects/en/data';
import type {Item, Place} from '../subjects/en/sceneData';
import type {Lang} from './speech';

export type SubjectId = 'en' | 'vi' | 'math';

export type Visual =
  | {kind: 'pics'; items: string[]; caption?: string}
  | {kind: 'count'; pic: string; n: number}
  | {kind: 'color'; hex: string}
  | {kind: 'scene'; item: string; base: string; pos: 'in' | 'on' | 'under'; n: number}
  | {kind: 'room'; name: string; items: string[]}
  | {kind: 'plant'; part: PlantPart}
  | {kind: 'math'; a: number; b: number; op: '+' | '-' | 'cmp'}
  | {kind: 'word'; text: string; pic?: string}
  | {kind: 'listen'}
  | {kind: 'none'}
  | {kind: 'photo'; src: string; alt: string}
  | {kind: 'find'; target: string; example?: string}
  | {kind: 'place'; demo: {item: Item; place: Place}; task: {item: Item; place: Place}}
  /* ---- Toán ---- */
  | {kind: 'expr'; text: string}
  | {kind: 'img'; src: string; alt: string; wide?: boolean}
  | {kind: 'groups'; pic: string; a: number; b: number; op: '+' | '-'}
  | {kind: 'two'; left: {pic: string; n: number}; right: {pic: string; n: number}}
  | {kind: 'tens'; tens: number; ones: number}
  | {kind: 'bars'; items: {label: string; cm: number; color: string}[]; ruler?: boolean}
  | {kind: 'row'; items: string[]; vertical?: boolean; labels?: string[]}
  | {kind: 'balance'; pans: {left: string[]; right: string[]}[]}
  | {kind: 'grid'; cells: (string | null)[]; cols: number}
  | {kind: 'pyramid'; rows: (number | null)[][]}
  | {kind: 'calpage'; weekday: string; day: number; month: number}
  /* ---- Tiếng Việt ---- */
  | {kind: 'text'; text: string; pic?: string; big?: boolean}
  | {kind: 'passage'; title: string; text: string; art?: Art}
  | {kind: 'art'; art: Art; text?: string};

/** Tranh minh họa: nền và các biểu tượng đặt lên (xem Art.tsx). */
export type ArtBg = 'sân' | 'đồng' | 'sông' | 'biển' | 'bể' | 'mưa' | 'đêm' | 'nhà' | 'lớp';
export type Art = {bg: ArtBg; items: {pic: string; x: number; y: number; size: number}[]};

export type Option = {text?: string; pic?: string; img?: string; art?: Art};

/** Bé không chọn đáp án mà xếp thứ tự (ghép chữ, xếp câu) hoặc gõ vào ô. */
export type Input =
  /* pics: các ô chỉ hiện hình, giấu tên gọi */
  | {kind: 'order'; tokens: string[]; join: string; pics?: true}
  | {kind: 'fill'; answer: string; pad: 'num' | 'abc'; keys?: string[]; before?: string; after?: string}
  /* Các dạng dưới đây có answer là đáp án viết thành chữ, để báo khi sai và ghi trong thư tuần. */
  /** Chọn mọi đáp án đúng */
  | {kind: 'multi'; opts: string[]; right: string[]; answer: string}
  /** Ghép cặp: left[i] đi với right[i]; show là thứ tự hiện cột phải */
  | {kind: 'match'; left: Option[]; right: string[]; show: number[]; answer: string}
  /** Xếp từ vào nhóm: g là vị trí nhóm trong names */
  | {kind: 'group'; names: string[]; items: {text: string; g: number}[]; answer: string}
  /** Chọn từ cho từng chỗ trống: parts nhiều hơn blanks một phần tử */
  | {kind: 'cloze'; parts: string[]; blanks: {opts: string[]; answer: string}[]; answer: string};

export type Question = {
  /** Câu hỏi, máy đọc to */
  ask: string;
  /** Hướng dẫn tiếng Việt cho bé (và bố mẹ) */
  hint: string;
  visual: Visual;
  options: Option[];
  /** Vị trí đáp án đúng trong options (-1 khi dùng input) */
  answer: number;
  /** Câu trả lời đầy đủ, đọc to sau khi bé chọn */
  reply?: string;
  input?: Input;
  /** Gợi ý từng bước (toán tư duy) */
  hints?: string[];
  /** Ngôn ngữ đọc to; mặc định theo môn */
  lang?: Lang;
  /** Đọc to câu này thay cho ask (ví dụ ask có kí hiệu) */
  speech?: string;
  /** Khóa ôn tập; không có thì tính từ nội dung */
  key?: string;
};

export type Module = {
  id: string;
  group: string;
  title: string;
  icon: string;
  /** Học kỳ 1 hay 2 */
  semester?: 1 | 2;
  /** Đề thi thử: số phút làm bài */
  minutes?: number;
  /** Cấp toán tư duy (1–3) */
  level?: number;
  /** Thẻ từ để học trước khi làm bài */
  words?: Word[];
  make?: () => Question[];
  speaking?: boolean;
  /** Thi thử nói với cô giáo */
  exam?: boolean;
  /** Bài có màn hình riêng (đề thi, luyện đọc…) */
  view?: string;
  /** Khóa tới khi bài này (cùng môn) đạt 2 sao */
  needs?: string;
  /** Luyện đọc to: các mục để bé đọc (view 'read') */
  read?: () => ReadItem[];
};

/** Một mục luyện đọc to. review: câu ôn tập khi bé đọc chưa đúng (không có thì không tạo thẻ ôn). */
export type ReadItem = {text: string; kind: 'word' | 'sentence' | 'para'; title?: string; pic?: string; review?: Question; /** mẹo phát âm cho bố mẹ */ tip?: string};

export type Subject = {
  id: SubjectId;
  name: string;
  icon: string;
  lang: Lang;
  intro: string;
  modules: Module[];
  /** Bài gợi ý cho nhiệm vụ hôm nay (không có thì lấy bài đầu tiên chưa được 2 sao). */
  daily?: (ctx: DailyCtx) => Suggest[];
  /** Màn hình riêng cho bài có view (luyện đọc, đề thi…) */
  views?: Record<string, ComponentType<ViewProps>>;
  /** Cẩm nang cho bố mẹ: cách giảng từng chủ đề */
  guides?: Guide[];
};

/** Cẩm nang bố mẹ cho một chủ đề (groups: tên nhóm bài áp dụng; rỗng = cả môn). */
export type Guide = {
  id: string;
  title: string;
  groups: string[];
  /** Mục tiêu: con cần làm được gì */
  goal?: string;
  /** Cách giảng, theo thứ tự */
  steps?: string[];
  /** Mẹo tính nhẩm, mẹo nhớ: tên, cách làm, ví dụ */
  tricks?: {name: string; how: string; ex?: string}[];
  /** Lỗi con hay mắc và cách sửa */
  mistakes?: string[];
  /** Trò chơi ở nhà */
  play?: string[];
};

export type ViewProps = {module: Module; record: (answers: Answer[], score?: number, total?: number) => void};

/** Gợi ý cho "Nhiệm vụ hôm nay": bài nên làm và lí do. */
export type Suggest = {module: Module; why: string};
export type DailyCtx = {best: Map<string, number>; doneToday: Set<string>; semester: 1 | 2};
