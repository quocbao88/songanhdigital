/** Ảnh dùng chung cho ghi chú và hóa đơn: ô ảnh nhỏ, nút chọn/chụp ảnh, khung xem ảnh lớn. */
import {useEffect, useRef, type ChangeEvent, type ReactNode} from 'react';
import {usePhotoUrl} from './shared';
import {Icon} from './icons';

export type PhotoFile = {id: number; name: string; type: string; size: number; chunks: number};

export function Thumb({photo, onOpen, onDelete}: {photo: PhotoFile; onOpen: (url: string) => void; onDelete?: () => void}) {
  const url = usePhotoUrl(photo);
  return (
    <span className="thumb">
      <button type="button" className="thumb-img" onClick={() => url && onOpen(url)} aria-label="Xem ảnh lớn" disabled={!url}>
        {url ? <img src={url} alt="" /> : <span className="thumb-wait" aria-hidden="true" />}
      </button>
      {onDelete && (
        <button type="button" className="thumb-x" aria-label="Xóa ảnh này" onClick={onDelete}>
          <Icon name="x" size={18} />
        </button>
      )}
    </span>
  );
}

/** Nút chọn ảnh. capture: mở thẳng camera sau trên điện thoại. */
export function PhotoPick({label, capture, onPick, disabled}: {label: ReactNode; capture?: boolean; onPick: (files: File[]) => void; disabled?: boolean}) {
  return (
    <label className={`btn btn-secondary small file-pick${disabled ? ' is-off' : ''}`}>
      {label}
      <input
        type="file"
        accept="image/*"
        {...(capture ? {capture: 'environment'} : {multiple: true})}
        disabled={disabled}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const files = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          if (files.length) onPick(files);
        }}
      />
    </label>
  );
}

/** Xem ảnh lớn toàn màn hình (Esc hoặc bấm nền để đóng). */
export function Viewer({url, onClose, alt = 'Ảnh'}: {url: string; onClose: () => void; alt?: string}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (url && !d.open) d.showModal();
    if (!url && d.open) d.close();
  }, [url]);
  return (
    <dialog ref={ref} className="viewer" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {url && <img src={url} alt={alt} />}
      <button className="viewer-x" onClick={onClose} aria-label="Đóng ảnh">
        <Icon name="x" size={18} />
      </button>
    </dialog>
  );
}
