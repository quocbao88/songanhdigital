/** Giao diện sáng/tối: chọn trong Cài đặt, lưu trên từng máy. "auto" đi theo cài đặt của máy. */
import {useEffect, useState} from 'react';

export type Theme = 'auto' | 'light' | 'dark';
export const THEMES: {id: Theme; label: string}[] = [
  {id: 'light', label: 'Sáng'},
  {id: 'dark', label: 'Tối'},
  {id: 'auto', label: 'Theo máy'},
];
const KEY = 'theme';
const BG = {light: '#eef2f5', dark: '#0b1220'};
const media = window.matchMedia('(prefers-color-scheme: dark)');

export function getTheme(): Theme {
  const t = localStorage.getItem(KEY);
  return t === 'light' || t === 'dark' ? t : 'auto';
}

/** Đặt data-theme trên <html> và màu thanh trạng thái (theme-color). index.html làm việc này trước khi tải app để không nháy màu. */
export function applyTheme(t = getTheme()) {
  const mode = t === 'auto' ? (media.matches ? 'dark' : 'light') : t;
  document.documentElement.dataset.theme = mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BG[mode]);
}

// Đang để "Theo máy" thì đổi theo máy ngay khi máy chuyển sáng/tối.
media.addEventListener('change', () => getTheme() === 'auto' && applyTheme());

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(getTheme);
  useEffect(() => applyTheme(theme), [theme]);
  const setTheme = (t: Theme) => {
    if (t === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, t);
    setThemeState(t);
  };
  return [theme, setTheme] as const;
}
