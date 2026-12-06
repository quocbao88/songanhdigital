import {useState, type CSSProperties, type FormEvent, type MouseEvent} from 'react';
import {brand} from '../content';
import {useReveals} from '../lib/hooks';
import {useCopy} from '../lib/i18n';
import {Art, Check} from './Icons';

const delay = (i: number) => ({'--d': i}) as CSSProperties;

/** Bốn giá trị: nhanh, đẹp, chắc, bền. */
export function Value() {
  const {value} = useCopy();
  const ref = useReveals<HTMLElement>();
  return (
    <section id="value" ref={ref} className="section alt" aria-labelledby="value-title">
      <div className="wrap">
        <div className="section-head center">
          <p className="t-eyebrow" data-reveal>
            {value.eyebrow}
          </p>
          <h2 id="value-title" className="t-h2" data-reveal style={delay(1)}>
            {value.title}
          </h2>
          <p className="t-lead" data-reveal style={delay(2)}>
            {value.sub}
          </p>
        </div>
        <ul className="tiles">
          {value.items.map((item, i) => (
            <li key={item.key} className="tile" data-reveal style={delay(i % 2)}>
              <div>
                <h3>{item.tag}</h3>
                <p>{item.body}</p>
              </div>
              <Art name={item.key} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Chọn gói rồi chuyển xuống form với gói đã được chọn sẵn. */
function pickPlan(e: MouseEvent<HTMLAnchorElement>, id: string) {
  e.preventDefault();
  const select = document.querySelector<HTMLSelectElement>('#contact select[name="plan"]');
  if (select) select.value = id;
  document.getElementById('contact')?.scrollIntoView();
}

/** Ba gói dịch vụ. Chỉ gói đề xuất có nút chính. */
export function Plans() {
  const {plans} = useCopy();
  const ref = useReveals<HTMLElement>();
  return (
    <section id="plans" ref={ref} className="section" aria-labelledby="plans-title">
      <div className="wrap">
        <div className="section-head center">
          <p className="t-eyebrow" data-reveal>
            {plans.eyebrow}
          </p>
          <h2 id="plans-title" className="t-h2" data-reveal style={delay(1)}>
            {plans.title}
          </h2>
          <p className="t-lead" data-reveal style={delay(2)}>
            {plans.sub}
          </p>
        </div>
        <ul className="plans">
          {plans.items.map((p, i) => (
            <li key={p.id} className={`plan${p.featured ? ' featured' : ''}`} data-reveal style={delay(i)}>
              {p.featured && <span className="badge">{plans.badge}</span>}
              <h3>{p.name}</h3>
              <p className="price">{p.price}</p>
              <p className="unit">{p.unit}</p>
              <ul>
                {p.lines.map((l) => (
                  <li key={l}>
                    <Check />
                    {l}
                  </li>
                ))}
              </ul>
              <a href="#contact" className={`btn ${p.featured ? 'btn-primary' : 'btn-secondary'}`} onClick={(e) => pickPlan(e, p.id)}>
                {p.cta}
                <span className="sr-only"> — {p.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

type Status = 'idle' | 'invalid' | 'sent';

/** Liên hệ. Form soạn sẵn thư gửi qua ứng dụng email của khách, nên trang vẫn hoàn toàn tĩnh. */
export function Contact() {
  const {contact, plans, ui} = useCopy();
  const ref = useReveals<HTMLElement>();
  const [status, setStatus] = useState<Status>('idle');
  const f = contact.form;
  const featured = plans.items.find((p) => p.featured)?.id ?? plans.items[0].id;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      setStatus('invalid');
      form.reportValidity();
      return;
    }
    const data = new FormData(form);
    const plan = plans.items.find((p) => p.id === String(data.get('plan')))?.name ?? '';
    const subject = encodeURIComponent(`${f.mailSubject}: ${plan}`);
    const body = encodeURIComponent(`${f.mailName}: ${String(data.get('name'))}\nEmail: ${String(data.get('email'))}\n${f.mailPlan}: ${plan}`);
    window.location.href = `mailto:${brand.email}?subject=${subject}&body=${body}`;
    setStatus('sent');
  };

  const channels = [
    {k: ui.phone, v: brand.phone, href: `tel:${brand.phone.replace(/\s/g, '')}`},
    {k: 'Zalo', v: brand.zalo, href: `https://zalo.me/${brand.zalo.replace(/\s/g, '')}`, ext: true},
    {k: 'Email', v: brand.email, href: `mailto:${brand.email}`},
  ];

  return (
    <section id="contact" ref={ref} className="section alt" aria-labelledby="contact-title">
      <div className="wrap contact-grid">
        <div data-reveal>
          <p className="t-eyebrow">{contact.eyebrow}</p>
          <h2 id="contact-title" className="t-h2" style={{marginTop: 12}}>
            {contact.title}
          </h2>
          <p className="t-lead" style={{marginTop: 16}}>
            {contact.body}
          </p>
          <div className="channels">
            <p>{contact.channels}</p>
            <ul>
              {channels.map((c) => (
                <li key={c.k}>
                  <span className="k">{c.k}</span>
                  <a href={c.href} {...(c.ext ? {target: '_blank', rel: 'noopener noreferrer'} : {})}>
                    {c.v}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <form className="form" noValidate onSubmit={onSubmit} aria-describedby="form-status" data-reveal style={delay(1)}>
          <label className="field">
            <span>{f.name}</span>
            <input name="name" required autoComplete="name" placeholder={f.namePh} onInput={() => setStatus('idle')} />
          </label>
          <label className="field">
            <span>{f.email}</span>
            <input name="email" type="email" required autoComplete="email" placeholder={f.emailPh} onInput={() => setStatus('idle')} />
          </label>
          <label className="field">
            <span>{f.plan}</span>
            <select name="plan" defaultValue={featured}>
              {plans.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary">
            {f.submit}
          </button>
          <p id="form-status" role="status" className="status">
            {status === 'invalid' && f.invalid}
            {status === 'sent' && `${f.sent} ${brand.email}.`}
          </p>
        </form>
      </div>
    </section>
  );
}

export function Footer() {
  const {nav, ui, footer} = useCopy();
  return (
    <footer className="footer">
      <div className="wrap footer-row">
        <p>
          © {new Date().getFullYear()} {brand.name} · {footer.tagline}
        </p>
        <nav aria-label={ui.footerNav}>
          {nav.map((n) => (
            <a key={n.href} href={n.href}>
              {n.label}
            </a>
          ))}
          <a href="#top">{ui.top}</a>
        </nav>
      </div>
    </footer>
  );
}
