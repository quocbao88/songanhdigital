import {useEffect, useRef, useState, useSyncExternalStore} from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** True khi người dùng bật "giảm chuyển động" trong hệ thống. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(QUERY);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/** Thêm class `is-in` cho các phần tử [data-reveal] khi chúng cuộn tới. Chỉ chạy một lần mỗi phần tử. */
export function useReveals<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!('IntersectionObserver' in window) || window.matchMedia(QUERY).matches) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }
      },
      {rootMargin: '0px 0px -8% 0px', threshold: 0.12},
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}

/**
 * Tiến độ cuộn của một cảnh ghim (0 → 1). Ghi thẳng vào biến CSS `--p` của phần tử,
 * nên khi cuộn không có React render nào xảy ra. Chỉ `step` (4 giá trị) đi qua state.
 */
export function useScene(stepEdges: readonly number[], disabled: boolean) {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (disabled) {
      el.style.removeProperty('--p');
      return;
    }
    let raf = 0;
    let lastStep = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 0;
      el.style.setProperty('--p', p.toFixed(4));
      let s = 0;
      for (const edge of stepEdges) if (p >= edge) s++;
      if (s !== lastStep) {
        lastStep = s;
        setStep(s);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, {passive: true});
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [disabled, stepEdges]);

  return {ref, step};
}
