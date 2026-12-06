import {useEffect, useState} from 'react';
import {brand, type Lang} from '../content';
import {setLang, useCopy} from '../lib/i18n';
import {MenuIcon} from './Icons';

function LangSwitch({lang}: {lang: Lang}) {
  const {ui} = useCopy();
  const options: {code: Lang; label: string; name: string}[] = [
    {code: 'en', label: 'EN', name: ui.langEn},
    {code: 'de', label: 'DE', name: ui.langDe},
    {code: 'vi', label: 'VI', name: ui.langVi},
  ];
  return (
    <div className="seg" role="group" aria-label={ui.language}>
      {options.map((o) => (
        <button key={o.code} type="button" lang={o.code} aria-label={o.name} aria-pressed={lang === o.code} onClick={() => setLang(o.code)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Thanh điều hướng cố định: vùng kính duy nhất của trang. */
export function Header() {
  const {ui, nav, lang} = useCopy();
  const [open, setOpen] = useState(false);

  // Escape đóng menu; đổi sang màn hình rộng thì tự đóng.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const mq = window.matchMedia('(min-width: 900px)');
    const onMq = () => mq.matches && setOpen(false);
    window.addEventListener('keydown', onKey);
    mq.addEventListener('change', onMq);
    return () => {
      window.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onMq);
    };
  }, [open]);

  return (
    <header className="nav surface-dark">
      <div className="wrap nav-inner">
        <a href="#top" className="brand" aria-label={`${brand.name} — ${ui.home}`}>
          {brand.short}
          <span>{brand.tail}</span>
        </a>

        <nav className="nav-links" aria-label={ui.primaryNav}>
          {nav.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="nav-end">
          <LangSwitch lang={lang} />
          <a href="#contact" className="btn btn-primary nav-cta">
            {ui.cta}
          </a>
          <button type="button" className="menu-btn" aria-expanded={open} aria-controls="menu" aria-label={open ? ui.menuClose : ui.menuOpen} onClick={() => setOpen((v) => !v)}>
            <MenuIcon open={open} />
          </button>
        </div>
      </div>

      <div id="menu" className="menu" data-open={open}>
        <nav aria-label={ui.primaryNav}>
          {nav.map((item) => (
            <a key={item.href} href={item.href} className="menu-link" onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
        </nav>
        <a href="#contact" className="btn btn-primary" onClick={() => setOpen(false)}>
          {ui.cta}
        </a>
      </div>
    </header>
  );
}
