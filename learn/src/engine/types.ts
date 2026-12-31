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
  /* ---- Hình dạy cách tính ---- */
  /** Khung 10 ô (mỗi khung 2 hàng × 5): a, b là hạt hai màu, x là hạt bị bớt, '' là ô trống. Dài hơn 10 thì vẽ khung thứ hai. */
  | {kind: 'frame'; cells: ('a' | 'b' | 'x' | '')[]}
  /** Tia số và các bước nhảy [từ, tới, chữ ghi trên bước]. mark: số đang đứng. */
  | {kind: 'line'; from: number; to: number; jumps: [number, number, string][]; mark?: number}
  /** Sơ đồ tách số: một số và hai phần, null là ô "?" */
  | {kind: 'bond'; whole: number | null; parts: (number | null)[]}
  /** Bó que tính xếp vào hai cột Chục, Đơn vị. gone: số bó, số que bị bớt của hàng đó. */
  | {kind: 'rods'; rows: {tens: number; ones: number; gone?: [number, number]}[]; hl?: 'tens' | 'ones'}
  /** Đặt tính theo cột dọc. res: các chữ số đã viết ở kết quả, tính từ hàng đơn vị. */
  | {kind: 'column'; a: number; b: number; op: '+' | '−'; res: string; hl?: 'tens' | 'ones'}
  /** Bảng 100: các số đã đi qua, theo thứ tự */
  | {kind: 'hundred'; path: number[]}
  /** Sơ đồ đoạn thẳng của bài toán có lời, null là số phải tìm */
  | {kind: 'model'; parts: [string, number | null][]; total: [string, number | null]}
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
  /** Mẹo tính nên học trước khi làm bài này (mã trong subjects/math/methods.ts) */
  learn?: string[];
  /** Trò lật thẻ: các cặp thẻ [mặt này, mặt kia] */
  pairs?: () => [string, string][];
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

/** Một bước trong phần học cách tính. ask: câu hỏi nhỏ bé trả lời ở lượt "Cùng làm". */
export type Step = {say: string; fig: Visual; eq?: string; parent?: string; ask?: {q: string; options: string[]; answer: number}};
/** Bài học một cách tính: xem mẫu, cùng làm với bố mẹ, tự làm, rồi chơi. */
export type Method = {
  id: string;
  title: string;
  icon: string;
  group: string;
  goal: string;
  /** Đồ vật chuẩn bị */
  prepare: string;
  /** Câu mẹo ngắn để bé thuộc */
  rhyme: string;
  /** Mỗi lần gọi là một ví dụ với số khác */
  steps: () => Step[];
  practice: (() => Question)[];
  play: string;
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

export type ViewProps = {
  module: Module;
  record: (answers: Answer[], score?: number, total?: number) => void;
  /** Màn hình chiếm cả trang và có giao diện riêng (phòng thi Hương) */
  onFull?: (on: boolean) => void;
};

/** Gợi ý cho "Nhiệm vụ hôm nay": bài nên làm và lí do. */
export type Suggest = {module: Module; why: string};
export type DailyCtx = {best: Map<string, number>; doneToday: Set<string>; semester: 1 | 2};
