/**
 * Tiến độ học theo tài khoản: tải một lần khi mở trang, mỗi bài làm xong gửi đúng một request.
 * Mất mạng thì kết quả nằm trong hộp chờ (localStorage) và được gửi lại lần sau.
 */
import {useCallback, useEffect, useState} from 'react';
import {api, ApiError, type AiLeft} from './api';
import type {Question, SubjectId} from './engine/types';
import {qKey} from './engine/util';

export type Result = {subject: SubjectId; module: string; score: number; total: number; created_at: number};
export type Card = {key: string; subject: SubjectId; q: string | null; box: number; due: string; seen: number; wrong: number};
export type Progress = {
  today: string;
  results: Result[];
  due: Card[];
  weak: Card[];
  boxes: {subject: SubjectId; box: number; n: number}[];
  days: string[];
  ai: AiLeft;
};
export type Answer = {q: Question; ok: boolean; heard?: string; subject?: SubjectId};

const OUTBOX = 'learn-outbox';
const OLD = 'kid-results';

type Pending = {subject: SubjectId; module: string; title?: string; score: number; total: number; items: {key: string; ok: boolean; heard?: string; q?: string}[]};

const readBox = (): Pending[] => {
  try {
    const v = JSON.parse(localStorage.getItem(OUTBOX) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const writeBox = (b: Pending[]) => {
  try {
    if (b.length) localStorage.setItem(OUTBOX, JSON.stringify(b.slice(-30)));
    else localStorage.removeItem(OUTBOX);
  } catch {
    /* hết chỗ: bỏ qua */
  }
};

async function flush() {
  const box = readBox();
  const left: Pending[] = [];
  for (const p of box) {
    try {
      await api('progress', p);
    } catch (e) {
      // Lỗi dữ liệu (4xx) thì bỏ, lỗi mạng/máy chủ thì giữ lại.
      if (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) left.push(p);
    }
  }
  writeBox(left);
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

export function useProgress(enabled: boolean) {
  const [data, setData] = useState<Progress | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      await flush();
      let p = await api<Progress>('progress');
      if (!p.results.length && localStorage.getItem(OLD)) {
        await importOld();
        p = await api<Progress>('progress');
      }
      setData(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được tiến độ');
    }
  }, []);

  useEffect(() => {
    if (enabled) void load();
  }, [enabled, load]);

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
      score: by.size === 1 && score !== undefined ? score : list.filter((a) => a.ok).length,
      total: by.size === 1 && total !== undefined ? total : Math.max(1, list.length),
      items: list.map((a) => {
        const json = JSON.stringify(a.q);
        return {key: qKey(s, module, a.q), ok: a.ok, ...(a.heard ? {heard: a.heard} : {}), ...(json.length <= 2000 ? {q: json} : {})};
      }),
    }));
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
    void (async () => {
      for (const p of sent) {
        try {
          await api('progress', p);
        } catch (e) {
          if (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) writeBox([...readBox(), p]);
        }
      }
    })();
  }, []);

  const setAi = useCallback((ai: AiLeft) => setData((d) => d && {...d, ai}), []);

  return {data, error, reload: load, record, setAi};
}
