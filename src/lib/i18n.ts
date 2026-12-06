import {useSyncExternalStore} from 'react';
import {copies, type Copy, type Lang} from '../content';

const KEY = 'lang';
const listeners = new Set<() => void>();

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    /* localStorage can be blocked (private mode); fall through. */
  }
  return navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

let current: Lang = typeof window === 'undefined' ? 'vi' : detect();

/** Keep <html lang>, the tab title and the description in step with the language. */
function apply(lang: Lang) {
  document.documentElement.lang = lang;
  const {title, description} = copies[lang].meta;
  document.title = title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
}

if (typeof window !== 'undefined') apply(current);

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
  apply(lang);
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, () => current, () => 'vi' as Lang);
}

/** The copy for the active language. */
export function useCopy(): Copy & {lang: Lang} {
  const lang = useLang();
  return {...copies[lang], lang};
}
