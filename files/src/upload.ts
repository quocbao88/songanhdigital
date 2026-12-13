import {ApiError, api} from './api';

export type Cancel = {cancelled: boolean; xhr?: XMLHttpRequest};

/** Gửi một mảnh bằng XHR để có tiến độ; lỗi mạng hoặc 5xx thì thử lại tối đa 3 lần. */
function putChunk(id: string, n: number, blob: Blob, onProgress: (loaded: number) => void, cancel: Cancel): Promise<void> {
  const attempt = () =>
    new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      cancel.xhr = xhr;
      xhr.open('PUT', `/api/files/${id}/c/${n}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => onProgress(e.loaded);
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) return resolve();
        let msg = 'Tải lên lỗi';
        try {
          msg = JSON.parse(xhr.responseText).error ?? msg;
        } catch {
          /* giữ thông báo mặc định */
        }
        reject(new ApiError(xhr.status, msg));
      };
      xhr.onerror = () => reject(new ApiError(0, 'Mất kết nối khi tải lên'));
      xhr.onabort = () => reject(new ApiError(-1, 'Đã hủy'));
      xhr.send(blob);
    });
  return (async () => {
    for (let i = 0; ; i++) {
      try {
        return await attempt();
      } catch (e) {
        const st = e instanceof ApiError ? e.status : 0;
        const retry = (st === 0 || st >= 500 || st === 429) && i < 2 && !cancel.cancelled;
        if (!retry) throw e;
        onProgress(0);
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      }
    }
  })();
}

export async function uploadFile(file: File, onProgress: (sent: number) => void, cancel: Cancel): Promise<void> {
  const c = await api<{id: string; chunk: number; chunks: number}>('POST', '/api/files', {name: file.name, size: file.size});
  let before = 0;
  try {
    for (let n = 0; n < c.chunks; n++) {
      if (cancel.cancelled) throw new ApiError(-1, 'Đã hủy');
      const blob = file.slice(n * c.chunk, (n + 1) * c.chunk);
      await putChunk(c.id, n, blob, (l) => onProgress(before + l), cancel);
      before += blob.size;
      onProgress(before);
    }
    await api('POST', `/api/files/${c.id}/done`);
  } catch (e) {
    // Bỏ phần đã tải dở để khỏi chiếm chỗ.
    api('DELETE', `/api/files/${c.id}`).catch(() => {});
    throw e;
  }
}
