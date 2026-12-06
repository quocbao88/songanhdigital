/**
 * Every word on the page, in three languages: en (default) + de + vi.
 *
 * BEFORE GOING LIVE / TRƯỚC KHI ĐƯA LÊN MẠNG — các mục [THAY] là thông tin giữ chỗ:
 *   - brand.person / email / whatsapp / linkedin / hours / stack / prices
 *   - scene.frameUrl : tên miền hiển thị trong khung trình duyệt minh họa
 * Ba bản en, de, vi phải có cùng cấu trúc: TypeScript sẽ báo lỗi nếu lệch.
 * Bản tiếng Đức dùng "Sie" (trang trọng, B2B).
 */

/** Same in every language. */
export const brand = {
  name: 'Song Anh Digital',
  short: 'Song Anh',
  tail: 'Digital',
  /** [THAY] tên hiển thị của bạn */
  person: '[Your name]',
  /** [THAY] email thật */
  email: 'hello@example.com',
  /** [THAY] số WhatsApp dạng quốc tế */
  whatsapp: '+84 900 000 000',
  /** [THAY] URL hồ sơ LinkedIn */
  linkedin: 'https://www.linkedin.com/in/your-profile',
  /** [THAY] khung giờ làm việc theo giờ châu Âu (VN 14:00–22:00 = 08:00–16:00 CET) */
  hours: '08:00–16:00 CET',
  /** [THAY] công nghệ bạn thường làm */
  stack: ['WordPress', 'PHP', 'Laravel', 'React', 'Node.js', 'MySQL', 'Linux', 'Cloudflare'],
  /** [THAY] giá EUR, ví dụ '€1,500'. Để trống thì trang hiện "On request". */
  prices: {project: '', retainer: '', ondemand: ''} as Record<string, string>,
};

export const langs = ['en', 'de', 'vi'] as const;
export type Lang = (typeof langs)[number];

const en = {
  meta: {
    title: 'Song Anh Digital — Freelance web maintenance & development',
    description: 'Freelance developer helping European businesses maintain, secure and extend their websites and web applications. Remote, reliable, in your working hours.',
  },
  ui: {
    skip: 'Skip to main content',
    home: 'Home',
    primaryNav: 'Primary',
    cta: 'Get in touch',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    language: 'Language',
    langEn: 'English',
    langDe: 'Deutsch',
    langVi: 'Tiếng Việt',
    footerNav: 'Footer links',
    top: 'Back to top',
    newTab: '(opens in a new tab)',
  },
  nav: [
    {label: 'Process', href: '#process'},
    {label: 'Services', href: '#services'},
    {label: 'Pricing', href: '#pricing'},
    {label: 'About', href: '#about'},
    {label: 'Contact', href: '#contact'},
  ],
  hero: {
    line1: 'Your systems.',
    line2: 'In good hands.',
    sub: 'I help European businesses maintain and extend the websites and web applications they already run. Remote, reliable, in your working hours.',
    cta: 'Get in touch',
    more: 'See how I work',
  },
  scene: {
    eyebrow: 'Process',
    title: 'From handover to steady running.',
    /** [THAY] tên miền minh họa */
    frameUrl: 'yourcompany.eu',
    stepLabel: 'Step',
    live: 'Online',
    checks: ['Updates', 'Backups', 'Monitoring'],
    steps: [
      {title: 'Audit', body: 'I review the code, hosting, access and backups, and tell you plainly what I find.'},
      {title: 'Stabilise', body: 'Urgent fixes first, then updates, monitoring and a backup routine that is actually tested.'},
      {title: 'Improve', body: 'New features and integrations, planned in small steps you can review.'},
      {title: 'Maintain', body: 'A monthly retainer keeps everything patched, watched and documented.'},
    ],
  },
  services: {
    eyebrow: 'Services',
    title: 'What I do.',
    sub: 'Websites and web systems that already exist, and the work that keeps them useful.',
    stackLabel: 'Typical stack',
    items: [
      {key: 'care', tag: 'Maintenance & support', body: 'Updates, security patches, backups and fixes, handled before they turn into problems.'},
      {key: 'build', tag: 'Feature development', body: 'New pages, features and integrations, built into the system you already have.'},
      {key: 'modernise', tag: 'Modernisation', body: 'Upgrade outdated frameworks, move hosting and untangle legacy code, step by step.'},
      {key: 'secure', tag: 'Performance & security', body: 'Faster pages, better Core Web Vitals, hardened servers and fewer surprises.'},
    ],
  },
  pricing: {
    eyebrow: 'Pricing',
    title: 'Simple ways to work together.',
    sub: 'A fixed quote for projects, a monthly plan for ongoing care. Prices in EUR.',
    badge: 'Recommended',
    from: 'from',
    onRequest: 'On request',
    items: [
      {id: 'project', name: 'Project', unit: 'Fixed scope, fixed quote', lines: ['Scope agreed and quoted up front', 'New features, integrations or a rebuild', 'Handover with documentation'], cta: 'Request a quote', featured: false},
      {id: 'retainer', name: 'Monthly retainer', unit: 'Billed monthly', lines: ['Updates, security patches and backups', 'Monitoring and a monthly report', 'Reserved hours, priority response'], cta: 'Discuss a retainer', featured: true},
      {id: 'ondemand', name: 'On demand', unit: 'Billed by the hour', lines: ['Bug fixes and urgent issues', 'No long-term commitment', 'You pay only for time spent'], cta: 'Ask for help', featured: false},
    ],
  },
  about: {
    eyebrow: 'About',
    hi: 'Hi, I’m',
    body: 'I’m a freelance developer based in Vietnam. I take over existing websites and web systems, keep them secure and up to date, and build what comes next. You work with me directly: no account managers, no hand-offs.',
    factsTitle: 'Working with me',
    hoursLabel: 'Available',
    facts: ['Clear English and a written update after each task', 'GDPR-aware: careful with your data, NDAs welcome', 'Contracts and invoices in EUR', 'A reply within one business day'],
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Tell me about your system.',
    body: 'A few lines are enough: what you run, what bothers you, and what you would like next.',
    reply: 'I reply within one business day (CET).',
    channels: 'Reach me directly',
    form: {
      name: 'Name',
      namePh: 'Your name',
      email: 'Email',
      emailPh: 'you@company.eu',
      company: 'Company',
      companyPh: 'Company name',
      optional: 'optional',
      plan: 'Engagement',
      message: 'Message',
      messagePh: 'What do you run, and what do you need?',
      submit: 'Send message',
      invalid: 'Please enter your name and a valid email.',
      sent: 'Your mail app should open with your message drafted. If not, write to',
      mailSubject: 'Enquiry',
      mailName: 'Name',
      mailCompany: 'Company',
      mailPlan: 'Engagement',
      mailMessage: 'Message',
    },
  },
  footer: {
    tagline: 'Freelance web maintenance & development',
    privacy: 'No cookies, no tracking.',
  },
};

export type Copy = typeof en;

const de: Copy = {
  meta: {
    title: 'Song Anh Digital — Website-Wartung & Weiterentwicklung (Freelance)',
    description: 'Freiberufliche Unterstützung für Unternehmen in Europa: Websites und Webanwendungen warten, absichern und weiterentwickeln. Remote, zuverlässig, zu Ihren Geschäftszeiten.',
  },
  ui: {
    skip: 'Zum Inhalt springen',
    home: 'Startseite',
    primaryNav: 'Hauptnavigation',
    cta: 'Kontakt',
    menuOpen: 'Menü öffnen',
    menuClose: 'Menü schließen',
    language: 'Sprache',
    langEn: 'English',
    langDe: 'Deutsch',
    langVi: 'Tiếng Việt',
    footerNav: 'Links in der Fußzeile',
    top: 'Nach oben',
    newTab: '(öffnet in neuem Tab)',
  },
  nav: [
    {label: 'Ablauf', href: '#process'},
    {label: 'Leistungen', href: '#services'},
    {label: 'Preise', href: '#pricing'},
    {label: 'Über mich', href: '#about'},
    {label: 'Kontakt', href: '#contact'},
  ],
  hero: {
    line1: 'Ihre Systeme.',
    line2: 'In guten Händen.',
    sub: 'Ich unterstütze Unternehmen in Europa freiberuflich dabei, ihre bestehenden Websites und Webanwendungen zu warten und weiterzuentwickeln. Remote, zuverlässig, zu Ihren Geschäftszeiten.',
    cta: 'Kontakt aufnehmen',
    more: 'So arbeite ich',
  },
  scene: {
    eyebrow: 'Ablauf',
    title: 'Von der Übergabe zum stabilen Betrieb.',
    frameUrl: 'yourcompany.eu',
    stepLabel: 'Schritt',
    live: 'Online',
    checks: ['Updates', 'Backups', 'Monitoring'],
    steps: [
      {title: 'Analyse', body: 'Ich prüfe Code, Hosting, Zugänge und Backups und sage Ihnen klar, was ich vorfinde.'},
      {title: 'Stabilisieren', body: 'Zuerst dringende Fehler, dann Updates, Monitoring und ein Backup, das wirklich getestet ist.'},
      {title: 'Weiterentwickeln', body: 'Neue Funktionen und Schnittstellen, geplant in kleinen Schritten, die Sie prüfen können.'},
      {title: 'Betreuen', body: 'Ein monatlicher Wartungsvertrag hält alles aktuell, überwacht und dokumentiert.'},
    ],
  },
  services: {
    eyebrow: 'Leistungen',
    title: 'Was ich mache.',
    sub: 'Bestehende Websites und Websysteme und die Arbeit, die sie nützlich hält.',
    stackLabel: 'Typischer Stack',
    items: [
      {key: 'care', tag: 'Wartung & Support', body: 'Updates, Sicherheitspatches, Backups und Fehlerbehebung, bevor daraus Probleme werden.'},
      {key: 'build', tag: 'Weiterentwicklung', body: 'Neue Seiten, Funktionen und Schnittstellen, eingebaut in Ihr bestehendes System.'},
      {key: 'modernise', tag: 'Modernisierung', body: 'Veraltete Frameworks aktualisieren, Hosting umziehen und Altcode Schritt für Schritt entwirren.'},
      {key: 'secure', tag: 'Performance & Sicherheit', body: 'Schnellere Seiten, bessere Core Web Vitals, gehärtete Server und weniger Überraschungen.'},
    ],
  },
  pricing: {
    eyebrow: 'Preise',
    title: 'Einfache Wege der Zusammenarbeit.',
    sub: 'Ein Festpreis für Projekte, ein Monatsplan für die laufende Betreuung. Preise in EUR.',
    badge: 'Empfohlen',
    from: 'ab',
    onRequest: 'Auf Anfrage',
    items: [
      {id: 'project', name: 'Projekt', unit: 'Fester Umfang, fester Preis', lines: ['Umfang und Angebot vorab geklärt', 'Neue Funktionen, Schnittstellen oder Relaunch', 'Übergabe mit Dokumentation'], cta: 'Angebot anfragen', featured: false},
      {id: 'retainer', name: 'Wartungsvertrag', unit: 'Monatliche Abrechnung', lines: ['Updates, Sicherheitspatches und Backups', 'Monitoring und monatlicher Bericht', 'Reservierte Stunden, bevorzugte Reaktion'], cta: 'Wartung besprechen', featured: true},
      {id: 'ondemand', name: 'Nach Bedarf', unit: 'Abrechnung nach Stunden', lines: ['Fehlerbehebung und dringende Fälle', 'Keine langfristige Bindung', 'Sie zahlen nur den tatsächlichen Aufwand'], cta: 'Hilfe anfragen', featured: false},
    ],
  },
  about: {
    eyebrow: 'Über mich',
    hi: 'Hallo, ich bin',
    body: 'Ich arbeite freiberuflich in der Webentwicklung, mit Sitz in Vietnam. Ich übernehme bestehende Websites und Websysteme, halte sie sicher und aktuell und entwickle sie weiter. Sie arbeiten direkt mit mir: keine Account-Manager, keine Übergaben.',
    factsTitle: 'Zusammenarbeit',
    hoursLabel: 'Erreichbar',
    facts: ['Klares Englisch und ein schriftliches Update nach jeder Aufgabe', 'DSGVO-bewusst: sorgfältig mit Ihren Daten, NDAs gerne', 'Verträge und Rechnungen in EUR', 'Antwort innerhalb eines Werktags'],
  },
  contact: {
    eyebrow: 'Kontakt',
    title: 'Erzählen Sie mir von Ihrem System.',
    body: 'Ein paar Zeilen genügen: was Sie betreiben, was Sie stört und was als Nächstes kommen soll.',
    reply: 'Antwort innerhalb eines Werktags (MEZ).',
    channels: 'Direkt erreichbar',
    form: {
      name: 'Name',
      namePh: 'Ihr Name',
      email: 'E-Mail',
      emailPh: 'sie@firma.de',
      company: 'Firma',
      companyPh: 'Firmenname',
      optional: 'optional',
      plan: 'Art der Zusammenarbeit',
      message: 'Nachricht',
      messagePh: 'Was betreiben Sie, und was brauchen Sie?',
      submit: 'Nachricht senden',
      invalid: 'Bitte geben Sie Ihren Namen und eine gültige E-Mail-Adresse ein.',
      sent: 'Ihr E-Mail-Programm sollte sich mit der vorbereiteten Nachricht öffnen. Falls nicht, schreiben Sie an',
      mailSubject: 'Anfrage',
      mailName: 'Name',
      mailCompany: 'Firma',
      mailPlan: 'Zusammenarbeit',
      mailMessage: 'Nachricht',
    },
  },
  footer: {
    tagline: 'Freiberufliche Website-Wartung & Weiterentwicklung',
    privacy: 'Keine Cookies, kein Tracking.',
  },
};

const vi: Copy = {
  meta: {
    title: 'Song Anh Digital — Bảo trì & phát triển web (freelance)',
    description: 'Lập trình viên freelance giúp doanh nghiệp châu Âu bảo trì, bảo mật và phát triển website, ứng dụng web. Làm từ xa, đáng tin, theo giờ làm việc của bạn.',
  },
  ui: {
    skip: 'Bỏ qua, tới nội dung chính',
    home: 'Trang chủ',
    primaryNav: 'Điều hướng chính',
    cta: 'Liên hệ',
    menuOpen: 'Mở menu',
    menuClose: 'Đóng menu',
    language: 'Ngôn ngữ',
    langEn: 'English',
    langDe: 'Deutsch',
    langVi: 'Tiếng Việt',
    footerNav: 'Liên kết chân trang',
    top: 'Lên đầu trang',
    newTab: '(mở trong thẻ mới)',
  },
  nav: [
    {label: 'Quy trình', href: '#process'},
    {label: 'Dịch vụ', href: '#services'},
    {label: 'Bảng giá', href: '#pricing'},
    {label: 'Về tôi', href: '#about'},
    {label: 'Liên hệ', href: '#contact'},
  ],
  hero: {
    line1: 'Hệ thống của bạn.',
    line2: 'Luôn có người lo.',
    sub: 'Tôi giúp doanh nghiệp châu Âu bảo trì và phát triển website, ứng dụng web họ đang vận hành. Làm từ xa, đáng tin cậy, theo giờ làm việc của bạn.',
    cta: 'Liên hệ',
    more: 'Xem cách tôi làm',
  },
  scene: {
    eyebrow: 'Quy trình',
    title: 'Từ bàn giao đến vận hành ổn định.',
    frameUrl: 'yourcompany.eu',
    stepLabel: 'Bước',
    live: 'Đang hoạt động',
    checks: ['Cập nhật', 'Sao lưu', 'Giám sát'],
    steps: [
      {title: 'Đánh giá', body: 'Tôi xem mã nguồn, hosting, quyền truy cập và sao lưu, rồi báo rõ những gì tìm thấy.'},
      {title: 'Ổn định', body: 'Sửa lỗi khẩn trước, sau đó cập nhật, giám sát và quy trình sao lưu đã được kiểm tra.'},
      {title: 'Cải tiến', body: 'Tính năng và tích hợp mới, chia thành từng bước nhỏ để bạn duyệt.'},
      {title: 'Duy trì', body: 'Gói bảo trì hằng tháng giữ mọi thứ được vá lỗi, giám sát và ghi chép đầy đủ.'},
    ],
  },
  services: {
    eyebrow: 'Dịch vụ',
    title: 'Tôi làm gì.',
    sub: 'Website và hệ thống web đã có, cùng những việc giữ cho chúng luôn hữu ích.',
    stackLabel: 'Công nghệ thường dùng',
    items: [
      {key: 'care', tag: 'Bảo trì & hỗ trợ', body: 'Cập nhật, vá bảo mật, sao lưu và sửa lỗi trước khi chúng thành vấn đề.'},
      {key: 'build', tag: 'Phát triển tính năng', body: 'Trang, tính năng và tích hợp mới, xây thẳng vào hệ thống bạn đang có.'},
      {key: 'modernise', tag: 'Hiện đại hóa', body: 'Nâng cấp framework cũ, chuyển hosting và gỡ rối mã cũ từng bước.'},
      {key: 'secure', tag: 'Hiệu năng & bảo mật', body: 'Trang nhanh hơn, Core Web Vitals tốt hơn, máy chủ chắc hơn, ít bất ngờ hơn.'},
    ],
  },
  pricing: {
    eyebrow: 'Bảng giá',
    title: 'Những cách hợp tác đơn giản.',
    sub: 'Báo giá trọn gói cho dự án, gói tháng cho chăm sóc lâu dài. Giá tính bằng EUR.',
    badge: 'Đề xuất',
    from: 'từ',
    onRequest: 'Theo yêu cầu',
    items: [
      {id: 'project', name: 'Dự án', unit: 'Phạm vi cố định, giá cố định', lines: ['Thống nhất phạm vi và báo giá trước', 'Tính năng mới, tích hợp hoặc làm lại', 'Bàn giao kèm tài liệu'], cta: 'Yêu cầu báo giá', featured: false},
      {id: 'retainer', name: 'Bảo trì hằng tháng', unit: 'Thanh toán theo tháng', lines: ['Cập nhật, vá bảo mật và sao lưu', 'Giám sát và báo cáo hằng tháng', 'Giờ làm dành riêng, ưu tiên phản hồi'], cta: 'Trao đổi gói tháng', featured: true},
      {id: 'ondemand', name: 'Theo nhu cầu', unit: 'Tính theo giờ', lines: ['Sửa lỗi và sự cố khẩn', 'Không ràng buộc dài hạn', 'Chỉ tính thời gian thực làm'], cta: 'Nhờ hỗ trợ', featured: false},
    ],
  },
  about: {
    eyebrow: 'Về tôi',
    hi: 'Xin chào, tôi là',
    body: 'Tôi là lập trình viên freelance ở Việt Nam. Tôi nhận lại website và hệ thống web đang chạy, giữ chúng an toàn, cập nhật, và phát triển tiếp. Bạn làm việc trực tiếp với tôi: không qua người trung gian, không chuyển tay.',
    factsTitle: 'Làm việc cùng tôi',
    hoursLabel: 'Giờ làm việc',
    facts: ['Trao đổi bằng tiếng Anh, báo cáo bằng văn bản sau mỗi việc', 'Tuân thủ GDPR: cẩn thận với dữ liệu, sẵn sàng ký NDA', 'Hợp đồng và hóa đơn bằng EUR', 'Phản hồi trong một ngày làm việc'],
  },
  contact: {
    eyebrow: 'Liên hệ',
    title: 'Kể tôi nghe về hệ thống của bạn.',
    body: 'Vài dòng là đủ: bạn đang chạy gì, điều gì đang làm bạn phiền, và bạn muốn làm gì tiếp theo.',
    reply: 'Tôi phản hồi trong một ngày làm việc (giờ CET).',
    channels: 'Liên hệ trực tiếp',
    form: {
      name: 'Họ tên',
      namePh: 'Tên của bạn',
      email: 'Email',
      emailPh: 'ban@congty.com',
      company: 'Công ty',
      companyPh: 'Tên công ty',
      optional: 'không bắt buộc',
      plan: 'Hình thức hợp tác',
      message: 'Lời nhắn',
      messagePh: 'Bạn đang chạy hệ thống gì, và cần gì?',
      submit: 'Gửi lời nhắn',
      invalid: 'Vui lòng nhập họ tên và email hợp lệ.',
      sent: 'Ứng dụng email của bạn sẽ mở ra với nội dung đã soạn sẵn. Nếu không, hãy gửi tới',
      mailSubject: 'Yêu cầu',
      mailName: 'Họ tên',
      mailCompany: 'Công ty',
      mailPlan: 'Hình thức',
      mailMessage: 'Lời nhắn',
    },
  },
  footer: {
    tagline: 'Bảo trì & phát triển web, freelance',
    privacy: 'Không cookie, không theo dõi.',
  },
};

export const copies: Record<Lang, Copy> = {en, de, vi};
