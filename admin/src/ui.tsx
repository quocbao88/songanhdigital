/** Thành phần giao diện dùng chung: bảng trượt (Sheet), chọn tháng, tab con. */
import {useEffect, useRef, type ReactNode} from 'react';
import {Icon} from './icons';

/**
 * Bảng nhập liệu: trượt lên từ đáy trên điện thoại, hộp thoại giữa màn hình trên máy tính.
 * Đóng bằng nút ✕, phím Esc hoặc bấm ra ngoài.
 */
export function Sheet({open, onClose, title, children}: {open: boolean; onClose: () => void; title: string; children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={() => open && onClose()} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && (
        <div className="sheet-body">
          <div className="sheet-head">
            <h2>{title}</h2>
            <button type="button" className="icon-btn sheet-x" aria-label="Đóng" onClick={onClose}>
              <Icon name="x" size={20} />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

const shiftMonth = (m: string, n: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

/** Chọn tháng: ‹ Tháng 12/2026 ›. Bấm vào tên tháng để chọn tháng bất kỳ. */
export function MonthNav({value, onChange}: {value: string; onChange: (m: string) => void}) {
  return (
    <div className="month-nav" role="group" aria-label="Chọn tháng">
      <button type="button" className="icon-btn" aria-label="Tháng trước" onClick={() => onChange(shiftMonth(value, -1))}>
        <Icon name="left" size={20} />
      </button>
      <label className="month-label">
        <span aria-hidden="true">
          Tháng {Number(value.slice(5))}/{value.slice(0, 4)}
        </span>
        <input
          type="month"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              /* trình duyệt không cho mở bảng chọn: vẫn gõ được */
            }
          }}
          aria-label={`Chọn tháng, đang xem tháng ${Number(value.slice(5))}/${value.slice(0, 4)}`}
        />
      </label>
      <button type="button" className="icon-btn" aria-label="Tháng sau" onClick={() => onChange(shiftMonth(value, 1))}>
        <Icon name="right" size={20} />
      </button>
    </div>
  );
}

/** Tab con trong một trang (ví dụ Sổ / Báo cáo / Sổ vàng / Thị trường của Thu chi). */
export function SubTabs<T extends string>({tabs, value, onChange, label, className = ''}: {tabs: readonly (readonly [T, string])[]; value: T; onChange: (t: T) => void; label: string; className?: string}) {
  return (
    <div className={`seg subtabs ${className}`} role="group" aria-label={label}>
      {tabs.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** Nhãn nút có icon. */
export const IconLabel = ({icon, children}: {icon: string; children: ReactNode}) => (
  <>
    <Icon name={icon} size={18} />
    {children}
  </>
);
