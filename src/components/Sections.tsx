import {useState, type CSSProperties, type FormEvent, type MouseEvent} from 'react';
import {brand} from '../content';
import {useReveals} from '../lib/hooks';
import {useCopy} from '../lib/i18n';
import {Art, Check} from './Icons';

const delay = (i: number) => ({'--d': i}) as CSSProperties;

/** Bốn dịch vụ cho hệ thống đã có, kèm dòng công nghệ thường dùng. */
export function Services() {
  const {services} = useCopy();
  const ref = useReveals<HTMLElement>();
  return (
    <section id="services" ref={ref} className="section alt" aria-labelledby="services-title">
      <div className="wrap">
        <div className="section-head center">
          <p className="t-eyebrow" data-reveal>
            {services.eyebrow}
          </p>
          <h2 id="services-title" className="t-h2" data-reveal style={delay(1)}>
            {services.title}
          </h2>
          <p className="t-lead" data-reveal style={delay(2)}>
            {services.sub}
          </p>
        </div>
        <ul className="tiles">
          {services.items.map((item, i) => (
            <li key={item.key} className="tile" data-reveal style={delay(i % 2)}>
              <div>
                <h3>{item.tag}</h3>
                <p>{item.body}</p>
              </div>
              <Art name={item.key} />
            </li>
          ))}
        </ul>
        <div className="stack" data-reveal>
          <h3>{services.stackLabel}</h3>
          <ul>
            {brand.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Chọn hình thức rồi chuyển xuống form với lựa chọn đã được điền sẵn. */
function pickPlan(e: MouseEvent<HTMLAnchorElement>, id: string) {
  e.preventDefault();
  const select = document.querySelector<HTMLSelectElement>('#contact select[name="plan"]');
  if (select) select.value = id;
  document.getElementById('contact')?.scrollIntoView();
}

/** Ba hình thức hợp tác. Chỉ retainer có nút chính. */
export function Pricing() {
  const {pricing} = useCopy();
  const ref = useReveals<HTMLElement>();
  return (
    <section id="pricing" ref={ref} className="section" aria-labelledby="pricing-title">
      <div className="wrap">
        <div className="section-head center">
          <p className="t-eyebrow" data-reveal>
            {pricing.eyebrow}
          </p>
          <h2 id="pricing-title" className="t-h2" data-reveal style={delay(1)}>
            {pricing.title}
          </h2>
          <p className="t-lead" data-reveal style={delay(2)}>
            {pricing.sub}
          </p>
        </div>
        <ul className="plans">
          {pricing.items.map((p, i) => {
            const price = brand.prices[p.id];
            return (
              <li key={p.id} className={`plan${p.featured ? ' featured' : ''}`} data-reveal style={delay(i)}>
                {p.featured && <span className="badge">{pricing.badge}</span>}
                <h3>{p.name}</h3>
                <p className="price">
                  {price ? (
                    <>
                      <span className="from">{pricing.from}</span> {price}
                    </>
                  ) : (
                    pricing.onRequest
                  )}
                </p>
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
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Người đứng sau trang, và những điều khách châu Âu cần biết khi làm việc từ xa. */
export function About() {
  const {about} = useCopy();
  const ref = useReveals<HTMLElement>();
  return (
    <section id="about" ref={ref} className="section alt" aria-labelledby="about-title">
      <div className="wrap about">
        <div data-reveal>
          <p className="t-eyebrow">{about.eyebrow}</p>
          <h2 id="about-title" className="t-h2" style={{marginTop: 12}}>
            {about.hi} {brand.person}.
          </h2>
          <p className="t-lead" style={{marginTop: 16}}>
            {about.body}
          </p>
        </div>
        <div className="facts" data-reveal style={delay(1)}>
          <h3>{about.factsTitle}</h3>
          <ul>
            <li>
              <Check />
              <span>
                {about.hoursLabel} <strong>{brand.hours}</strong>
              </span>
            </li>
            {about.facts.map((f) => (
              <li key={f}>
                <Check />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

type Status = 'idle' | 'invalid' | 'sent';

/** Liên hệ. Form soạn sẵn thư gửi qua ứng dụng email của khách, nên trang vẫn hoàn toàn tĩnh. */
export function Contact() {
  const {contact, pricing, ui} = useCopy();
  const ref = useReveals<HTMLElement>();
  const [status, setStatus] = useState<Status>('idle');
  const f = contact.form;
  const featured = pricing.items.find((p) => p.featured)?.id ?? pricing.items[0].id;
  const reset = () => setStatus('idle');

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      setStatus('invalid');
      form.reportValidity();
      return;
    }
    const data = new FormData(form);
    const get = (k: string) => String(data.get(k) ?? '').trim();
    const plan = pricing.items.find((p) => p.id === get('plan'))?.name ?? '';
    const lines = [`${f.mailName}: ${get('name')}`, `Email: ${get('email')}`];
    if (get('company')) lines.push(`${f.mailCompany}: ${get('company')}`);
    lines.push(`${f.mailPlan}: ${plan}`);
    if (get('message')) lines.push('', `${f.mailMessage}:`, get('message'));
    const subject = encodeURIComponent(`${f.mailSubject}: ${plan}`);
    window.location.href = `mailto:${brand.email}?subject=${subject}&body=${encodeURIComponent(lines.join('\n'))}`;
    setStatus('sent');
  };

  const wa = brand.whatsapp.replace(/[^\d]/g, '');
  const channels = [
    {k: 'Email', v: brand.email, href: `mailto:${brand.email}`},
    {k: 'WhatsApp', v: brand.whatsapp, href: `https://wa.me/${wa}`, ext: true},
    {k: 'LinkedIn', v: brand.linkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), href: brand.linkedin, ext: true},
  ];

  return (
    <section id="contact" ref={ref} className="section" aria-labelledby="contact-title">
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
                    {c.ext && <span className="sr-only"> {ui.newTab}</span>}
                  </a>
                </li>
              ))}
            </ul>
            <p className="reply">{contact.reply}</p>
          </div>
        </div>

        <form className="form" noValidate onSubmit={onSubmit} aria-describedby="form-status" data-reveal style={delay(1)}>
          <label className="field">
            <span>{f.name}</span>
            <input name="name" required autoComplete="name" placeholder={f.namePh} onInput={reset} />
          </label>
          <label className="field">
            <span>{f.email}</span>
            <input name="email" type="email" required autoComplete="email" placeholder={f.emailPh} onInput={reset} />
          </label>
          <label className="field">
            <span>
              {f.company} <em>({f.optional})</em>
            </span>
            <input name="company" autoComplete="organization" placeholder={f.companyPh} />
          </label>
          <label className="field">
            <span>{f.plan}</span>
            <select name="plan" defaultValue={featured}>
              {pricing.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{f.message}</span>
            <textarea name="message" rows={4} placeholder={f.messagePh} />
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
          © {new Date().getFullYear()} {brand.name} · {footer.tagline} · {footer.privacy}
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
