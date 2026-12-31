/** Tự làm mới giá và theo dõi giao diện sáng/tối, dùng chung. */
import {useEffect, useState} from 'react';

export const REFRESH_MS = 5 * 60_000;

/**
 * Gọi run(true) khi mở (hay tải lại trang), rồi run(false) mỗi 5 phút trong lúc đang xem. Tab bị ẩn thì không gọi
 * (đỡ tốn request Worker); quay lại sau hơn 5 phút thì gọi ngay. run phải ổn định (useCallback).
 */
export function useAutoRefresh(run: (first: boolean) => void) {
  useEffect(() => {
    let last = Date.now();
    run(true);
    const check = () => {
      if (document.hidden || Date.now() - last < REFRESH_MS) return;
      last = Date.now();
      run(false);
    };
    const timer = setInterval(check, 10_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, [run]);
}

export type Mode = 'light' | 'dark';
const mode = (): Mode => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/** Theo dõi sáng/tối của app để widget và biểu đồ đổi màu cùng. */
export function useMode() {
  const [m, setM] = useState<Mode>(mode);
  useEffect(() => {
    const o = new MutationObserver(() => setM(mode()));
    o.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
    return () => o.disconnect();
  }, []);
  return m;
}
