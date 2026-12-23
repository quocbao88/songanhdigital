/** Đọc chữ trong ảnh chụp màn hình bằng Tesseract, chạy hẳn trên máy: ảnh không gửi đi đâu. */
import {useEffect, useRef, useState} from 'react';
import {errText} from './api';
import {PhotoPick} from './photos';
import {IconLabel} from './ui';

/**
 * Phóng to và đổi thành chữ đen trên nền trắng: chữ nhỏ, nền tối, chữ màu đỏ đọc sai nhiều.
 * Lấy kênh sáng nhất/tối nhất thay vì độ sáng trung bình để chữ đỏ vẫn tương phản với nền.
 */
async function clean(file: Blob) {
  const img = await createImageBitmap(file);
  const scale = Math.max(1, Math.min(2.5, 1800 / img.width));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d', {willReadFrequently: true})!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const p = data.data;
  let sum = 0;
  for (let i = 0; i < p.length; i += 4) sum += (p[i] + p[i + 1] + p[i + 2]) / 3;
  const dark = sum / (p.length / 4) < 128;
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = dark ? 255 - Math.max(p[i], p[i + 1], p[i + 2]) : Math.min(p[i], p[i + 1], p[i + 2]);
  ctx.putImageData(data, 0, 0);
  return canvas;
}

/** Bộ đọc nặng vài MB nên chỉ tải khi bấm chọn ảnh lần đầu; trình duyệt giữ lại cho lần sau. */
async function readImages(files: File[]) {
  const [{createWorker}, worker, core] = await Promise.all([
    import('tesseract.js'),
    import('tesseract.js/dist/worker.min.js?url'),
    import('tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'),
  ]);
  const reader = await createWorker('vie', 1, {workerPath: worker.default, corePath: core.default, langPath: '/ocr', workerBlobURL: false});
  try {
    const texts: string[] = [];
    for (const f of files) texts.push((await reader.recognize(await clean(f))).data.text.trim());
    return texts.filter(Boolean);
  } finally {
    await reader.terminate();
  }
}

/** Nút chọn ảnh chụp màn hình (chọn được nhiều ảnh); đọc xong thì đưa chữ từng ảnh cho `onText`. */
export function ImageText({onText, label = 'Đọc từ ảnh chụp'}: {onText: (texts: string[]) => void; label?: string}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Đọc mất vài giây: gọi onText mới nhất (ô đang gõ dở không bị ghi đè); đã đóng biểu mẫu thì thôi.
  const latest = useRef(onText);
  latest.current = onText;
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const pick = async (files: File[]) => {
    setBusy(true);
    setError('');
    try {
      const texts = await readImages(files);
      if (!alive.current) return;
      if (texts.length) latest.current(texts);
      else setError('Không thấy chữ nào trong ảnh.');
    } catch (e) {
      setError(`Không đọc được ảnh: ${errText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="row wrap">
      <PhotoPick label={<IconLabel icon="image">{busy ? 'Đang đọc ảnh…' : label}</IconLabel>} onPick={pick} disabled={busy} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
