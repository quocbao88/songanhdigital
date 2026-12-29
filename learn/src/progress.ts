/**
 * Không đăng nhập thì tiến độ nằm trên máy (guest.ts). Có đăng nhập thì theo tài khoản: tải một lần khi mở trang, mỗi bài làm xong gửi đúng một request.
 * Mất mạng thì kết quả nằm trong hộp chờ (localStorage) và được gửi lại lần sau.
 */
import {useCallback, useEffect, useState} from 'react';
import {api, ApiError, type AiLeft} from './api';
import type {Question, SubjectId} from './engine/types';
import {qKey} from './engine/util';
import {guestCopy, guestProgress, guestRecord} from './guest';

export type Result = {subject: SubjectId; module: string; score: number; total: number; created_at: number};
export type Card = {key: string; subject: SubjectId; q: string | null; box: number; due: string; seen: number; wrong: number};
export type Progress = {
  today: string;
  results: Result[];
  /** Lần tốt nhất của từng bài (toàn bộ lịch sử), để tính sao. */
  best: {subject: SubjectId; module: string; score: number; total: number}[];
  due: Card[];
  weak: Card[];
  boxes: {subject: SubjectId; box: number; n: number}[];
  days: string[];
  ai: AiLeft;
};
export type Answer = {q: Question; ok: boolean; heard?: string; subject?: SubjectId};

/** Hộp chờ riêng từng bé. Khóa không có mã bé là của bản cũ. */
const OUTBOX = 'learn-outbox';
const boxKey = (userId: number) => `${OUTBOX}:${userId}`;
/** Giữ bằng MAX_Q ở worker/progress.ts. */
const MAX_Q = 12_000;
const OLD = 'kid-results';

export type Pending = {subject: SubjectId; module: string; title?: string; score: number; total: number; at?: number; items: {key: string; ok: boolean; heard?: string; q?: string}[]};

const readBox = (key: string): Pending[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
/** false: máy không lưu được (hết chỗ, chặn localStorage). */
const writeBox = (key: string, b: Pending[]): boolean => {
  const save = (list: Pending[]) => {
    try {
      if (list.length) localStorage.setItem(key, JSON.stringify(list.slice(-30)));
      else localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  };
  // Hết chỗ thì bỏ nội dung câu hỏi (chỉ dùng để ôn lại), giữ điểm.
  return save(b) || save(b.map((p) => ({...p, items: p.items.map(({q: _, ...item}) => item)})));
};

/** Chỉ bỏ khi chính dữ liệu bị từ chối; mất mạng, hết phiên, bị chặn, lỗi máy chủ thì giữ lại gửi sau. */
const rejected = (e: unknown) => e instanceof ApiError && [400, 413, 415].includes(e.status);

let sending: Promise<void> = Promise.resolve();
/** Gửi lần lượt, mỗi lúc một lượt; gửi xong mới xóa khỏi hộp nên đóng máy giữa chừng không mất bài. */
function flush(userId: number) {
  const key = boxKey(userId);
  sending = sending.then(async () => {
    for (const p of readBox(key)) {
      try {
        await api('progress', {...p, user: userId});
      } catch (e) {
        if (!rejected(e)) continue;
      }
      const done = JSON.stringify(p);
      writeBox(
        key,
        readBox(key).filter((x) => JSON.stringify(x) !== done),
      );
    }
  });
  return sending;
}

/** Hộp chờ của bản cũ không ghi của bé nào: chuyển cho bé đang đăng nhập (như bản cũ vẫn gửi). */
function adoptOld(userId: number) {
  const old = readBox(OUTBOX);
  if (old.length && writeBox(boxKey(userId), [...old, ...readBox(boxKey(userId))])) localStorage.removeItem(OUTBOX);
}

/** Chuyển kết quả cũ lưu trên máy (khi trang chưa có đăng nhập) vào tài khoản, một lần. */
async function importOld() {
  let old: unknown;
  try {
    old = JSON.parse(localStorage.getItem(OLD) ?? 'null');
  } catch {
    return;
  }
  if (!Array.isArray(old) || !old.length) return;
  try {
    await api('progress/import', {results: old});
    localStorage.removeItem(OLD);
  } catch {
    /* lần sau thử lại */
  }
}

/** Số ngày học liên tiếp tính tới hôm nay (hoặc hôm qua nếu hôm nay chưa học). */
export function streak(days: string[], today: string): number {
  const set = new Set(days);
  const d = new Date(`${today}T00:00:00Z`);
  if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

export const starsOf = (score: number, total: number) => {
  const r = score / total;
  return r >= 0.9 ? 3 : r >= 0.7 ? 2 : r >= 0.4 ? 1 : 0;
};

export function useProgress(userId: number | null) {
  const [data, setData] = useState<Progress | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    if (userId === null) return setData(guestProgress());
    try {
      adoptOld(userId);
      await flush(userId);
      let p = await api<Progress>('progress');
      if (!p.results.length && localStorage.getItem(OLD)) {
        await importOld();
        p = await api<Progress>('progress');
      }
      setData(p);
      guestCopy(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được tiến độ');
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Lưu một bài vừa làm. Câu hỏi có môn riêng (bài ôn trộn môn) thì tách theo môn. */
  const record = useCallback((subject: SubjectId, module: string, answers: Answer[], score?: number, total?: number, title?: string) => {
    const by = new Map<SubjectId, Answer[]>();
    for (const a of answers) by.set(a.subject ?? subject, [...(by.get(a.subject ?? subject) ?? []), a]);
    if (!by.size) by.set(subject, []);
    const t = Math.floor(Date.now() / 1000);
    const sent: Pending[] = [...by.entries()].map(([s, list]) => ({
      subject: s,
      module,
      ...(title ? {title} : {}),
      at: t,
      score: by.size === 1 && score !== undefined ? score : list.filter((a) => a.ok).length,
      total: by.size === 1 && total !== undefined ? total : Math.max(1, list.length),
      items: list.map((a) => {
        const json = JSON.stringify(a.q);
        return {key: qKey(s, module, a.q), ok: a.ok, ...(a.heard ? {heard: a.heard} : {}), ...(json.length <= MAX_Q ? {q: json} : {})};
      }),
    }));
    if (userId === null) {
      guestRecord(sent);
      return setData(guestProgress());
    }
    const keys = new Set(sent.flatMap((p) => p.items.map((i) => i.key)));
    // Cập nhật ngay trên máy, không tải lại cả tiến độ.
    setData((d) =>
      d && {
        ...d,
        results: [...sent.map((p) => ({subject: p.subject, module, score: p.score, total: p.total, created_at: t})), ...d.results],
        due: d.due.filter((c) => !keys.has(c.key)),
        days: d.days.includes(d.today) ? d.days : [d.today, ...d.days],
      },
    );
    // Ghi vào hộp chờ trước rồi mới gửi. Máy không lưu được thì gửi thẳng.
    const key = boxKey(userId);
    if (writeBox(key, [...readBox(key), ...sent])) void flush(userId);
    else for (const p of sent) void api('progress', {...p, user: userId}).catch(() => {});
  }, [userId]);

  const setAi = useCallback((ai: AiLeft) => setData((d) => d && {...d, ai}), []);

  return {data, error, reload: load, record, setAi};
}
