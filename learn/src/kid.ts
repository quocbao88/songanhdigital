/** Tên bé và kết quả làm bài, lưu ngay trên máy (localStorage). Không có máy chủ, không có tài khoản. */

export type Result = {module: string; score: number; total: number; created_at: number; by_name: string};

const NAME = 'kid-name';
const RESULTS = 'kid-results';
const MAX = 300;

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

export const getName = () => (read(NAME) ?? '').slice(0, 30);

export function setName(name: string) {
  try {
    localStorage.setItem(NAME, name.trim().slice(0, 30));
  } catch {
    /* chế độ riêng tư có thể chặn lưu: vẫn học được */
  }
}

const isResult = (r: unknown): r is Result => {
  const x = r as Result;
  return !!x && typeof x.module === 'string' && Number.isFinite(x.score) && Number.isFinite(x.total) && x.total > 0 && Number.isFinite(x.created_at) && typeof x.by_name === 'string';
};

/** Kết quả của bé có tên này (mới nhất trước). */
export function loadResults(name: string): Result[] {
  try {
    const all: unknown = JSON.parse(read(RESULTS) ?? '[]');
    return (Array.isArray(all) ? all : []).filter(isResult).filter((r) => r.by_name === name);
  } catch {
    return [];
  }
}

export function saveResult(module: string, score: number, total: number) {
  try {
    const all: unknown = JSON.parse(read(RESULTS) ?? '[]');
    const list = (Array.isArray(all) ? all : []).filter(isResult);
    list.unshift({module, score, total, created_at: Math.floor(Date.now() / 1000), by_name: getName()});
    localStorage.setItem(RESULTS, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* không lưu được thì vẫn cho bé xem điểm */
  }
}

export const fmtDate = (sec: number) =>
  new Date(sec * 1000).toLocaleString('vi-VN', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
