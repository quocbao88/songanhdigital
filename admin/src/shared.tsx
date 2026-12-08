import {useEffect, useState} from 'react';
import {api, type Role} from './api';

/* ---------------- Không gian: Gia đình / Cá nhân / Công việc ---------------- */

export type Scope = 'family' | 'personal' | 'work';
export const SPACES: {id: Scope; label: string; hint: string}[] = [
  {id: 'family', label: 'Gia đình', hint: 'Cả nhà cùng thấy'},
  {id: 'personal', label: 'Cá nhân', hint: 'Chỉ mình bạn thấy'},
  {id: 'work', label: 'Công việc', hint: 'Chỉ mình bạn thấy'},
];
export const spaceLabel = (s: string) => SPACES.find((x) => x.id === s)?.label ?? s;

const readSpace = (): Scope => {
  const s = localStorage.getItem('space');
  return s === 'personal' || s === 'work' ? s : 'family';
};

/** Không gian đang chọn, nhớ giữa các trang và các lần mở. */
export function useSpace() {
  const [space, setSpace] = useState<Scope>(readSpace);
  useEffect(() => {
    const sync = () => setSpace(readSpace());
    window.addEventListener('space', sync);
    return () => window.removeEventListener('space', sync);
  }, []);
  const set = (s: Scope) => {
    localStorage.setItem('space', s);
    window.dispatchEvent(new Event('space'));
  };
  return [space, set] as const;
}

export function SpaceSwitch({space, onChange}: {space: Scope; onChange: (s: Scope) => void}) {
  return (
    <div className="space-switch">
      <div className="seg" role="group" aria-label="Không gian">
        {SPACES.map((s) => (
          <button key={s.id} aria-pressed={space === s.id} onClick={() => onChange(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      <span className="muted small-text">{SPACES.find((s) => s.id === space)?.hint}</span>
    </div>
  );
}

/* ---------------- Thành viên (để giao việc, gắn sự kiện) ---------------- */

export type Member = {id: number; display_name: string; role: Role};
let membersCache: Promise<Member[]> | null = null;

export function useMembers() {
  const [list, setList] = useState<Member[]>([]);
  useEffect(() => {
    membersCache ??= api<{members: Member[]}>('/members').then((r) => r.members);
    membersCache.then(setList).catch(() => (membersCache = null));
  }, []);
  return list;
}
/** Gọi sau khi thêm/xóa/đổi tên thành viên. */
export const dropMembers = () => (membersCache = null);

/* ---------------- File: tải lên / tải về theo từng mảnh base64 (D1 không giữ blob lớn) ---------------- */

export const MAX_FILE = 10 * 1024 * 1024;
const CHUNK = 512 * 1024;

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

const fromBase64 = (s: string) => {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

export async function uploadFile(blob: Blob, name: string, extra: Record<string, unknown>, onProgress?: (pct: number) => void) {
  const chunks = Math.max(1, Math.ceil(blob.size / CHUNK));
  const {id} = await api<{id: number}>('/files', {body: {name, type: blob.type, size: blob.size, chunks, ...extra}});
  for (let i = 0; i < chunks; i++) {
    onProgress?.(Math.round((i / chunks) * 100));
    await api(`/files/${id}/chunks/${i}`, {method: 'PUT', body: {data: await toBase64(blob.slice(i * CHUNK, (i + 1) * CHUNK))}});
  }
  await api(`/files/${id}/complete`, {body: {}});
  return id;
}

export async function downloadFile(f: {id: number; chunks: number; type: string}, onProgress?: (pct: number) => void) {
  const parts: Uint8Array[] = [];
  for (let i = 0; i < f.chunks; i++) {
    onProgress?.(Math.round((i / f.chunks) * 100));
    parts.push(fromBase64((await api<{data: string}>(`/files/${f.id}/chunks/${i}`)).data));
  }
  return new Blob(parts as BlobPart[], {type: f.type || 'application/octet-stream'});
}

/* ---------------- Ảnh: nén trên máy trước khi tải lên ---------------- */

/**
 * Thu ảnh về cạnh dài tối đa 1600px, JPEG chất lượng 0,8 (thường 200–400 KB).
 * Trình duyệt tự xoay ảnh theo EXIF khi vẽ, và bản nén không giữ EXIF (vị trí GPS…).
 */
export async function compressImage(file: File, max = 1600, quality = 0.8): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k);
    const h = Math.round(img.naturalHeight * k);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không xử lý được ảnh');
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality));
    if (!blob) throw new Error('Không nén được ảnh');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Ảnh đã tải về được giữ trong bộ nhớ của tab, khỏi tải lại khi chuyển trang. */
const photoCache = new Map<number, Promise<string>>();

export function usePhotoUrl(f: {id: number; chunks: number; type: string} | null) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!f) return;
    let live = true;
    if (!photoCache.has(f.id)) {
      const p = downloadFile(f).then((b) => URL.createObjectURL(b));
      p.catch(() => photoCache.delete(f.id));
      photoCache.set(f.id, p);
    }
    photoCache
      .get(f.id)!
      .then((u) => live && setUrl(u))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [f?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

export function forgetPhoto(id: number) {
  photoCache.get(id)?.then((u) => URL.revokeObjectURL(u));
  photoCache.delete(id);
}
