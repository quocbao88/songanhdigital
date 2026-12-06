/**
 * Toàn bộ chữ trên trang / Every word on the page, in two languages: vi + en.
 *
 * TRƯỚC KHI ĐƯA LÊN MẠNG / BEFORE GOING LIVE — các mục [THAY] là thông tin giữ chỗ:
 *   - brand.email / phone / zalo : thông tin liên hệ giữ chỗ
 *   - scene.frameUrl             : tên miền hiển thị trong khung trình duyệt minh họa
 * Hai bản vi và en phải có cùng cấu trúc: TypeScript sẽ báo lỗi nếu lệch.
 */

/** Không đổi theo ngôn ngữ / Same in both languages. */
export const brand = {
  name: 'Song Anh Digital',
  short: 'Song Anh',
  tail: 'Digital',
  /** [THAY] email thật */
  email: 'hello@example.com',
  /** [THAY] số điện thoại thật */
  phone: '0900 000 000',
  /** [THAY] số Zalo thật */
  zalo: '0900 000 000',
};

export type Lang = 'vi' | 'en';

const vi = {
  meta: {
    title: 'Song Anh Digital — Thiết kế & bảo trì website',
    description: 'Song Anh Digital thiết kế, xây dựng và bảo trì website cho doanh nghiệp: nhanh, đẹp, an toàn và luôn được cập nhật.',
  },
  ui: {
    skip: 'Bỏ qua, tới nội dung chính',
    home: 'Trang chủ',
    primaryNav: 'Điều hướng chính',
    cta: 'Nhận tư vấn',
    menuOpen: 'Mở menu',
    menuClose: 'Đóng menu',
    language: 'Ngôn ngữ',
    langVi: 'Tiếng Việt',
    langEn: 'English',
    footerNav: 'Liên kết chân trang',
    top: 'Lên đầu trang',
    phone: 'Điện thoại',
  },
  nav: [
    {label: 'Quy trình', href: '#process'},
    {label: 'Giá trị', href: '#value'},
    {label: 'Gói dịch vụ', href: '#plans'},
    {label: 'Liên hệ', href: '#contact'},
  ],
  hero: {
    line1: 'Website của bạn.',
    line2: 'Luôn chạy tốt.',
    sub: 'Chúng tôi thiết kế, xây dựng và bảo trì website cho doanh nghiệp, từ ngày đầu đến mỗi ngày sau đó.',
    cta: 'Nhận tư vấn',
    more: 'Xem cách chúng tôi làm',
  },
  scene: {
    eyebrow: 'Quy trình',
    title: 'Từ ý tưởng đến vận hành.',
    /** [THAY] tên miền minh họa */
    frameUrl: 'yourbrand.com',
    stepLabel: 'Bước',
    live: 'Đang hoạt động',
    checks: ['Cập nhật', 'Sao lưu', 'Bảo mật'],
    steps: [
      {title: 'Khảo sát', body: 'Hiểu doanh nghiệp, khách hàng và mục tiêu trước khi vẽ nét đầu tiên.'},
      {title: 'Thiết kế & xây dựng', body: 'Duyệt giao diện cùng bạn, rồi lập trình và kiểm thử trên mọi thiết bị.'},
      {title: 'Ra mắt', body: 'Cài đặt tên miền, kiểm tra lần cuối và đưa website lên mạng.'},
      {title: 'Bảo trì', body: 'Cập nhật, sao lưu và xử lý sự cố đều đặn để website luôn ổn định.'},
    ],
  },
  value: {
    eyebrow: 'Giá trị',
    title: 'Nhanh. Đẹp. Chắc. Bền.',
    sub: 'Một website tốt không dừng lại ở ngày ra mắt.',
    items: [
      {key: 'speed', tag: 'Nhanh', body: 'Trang tải gọn nhẹ, mượt cả trên điện thoại và đường truyền yếu.'},
      {key: 'design', tag: 'Đẹp', body: 'Giao diện theo đúng thương hiệu của bạn, duyệt cùng bạn trước khi làm tiếp.'},
      {key: 'solid', tag: 'Chắc', body: 'Nền móng ổn định, bảo mật và đủ chỗ để mở rộng khi doanh nghiệp lớn lên.'},
      {key: 'care', tag: 'Bền', body: 'Sau ngày ra mắt vẫn có người cập nhật, sao lưu và xử lý khi có sự cố.'},
    ],
  },
  plans: {
    eyebrow: 'Gói dịch vụ',
    title: 'Ba cách đồng hành.',
    sub: 'Báo giá theo nhu cầu thực tế của bạn.',
    badge: 'Đề xuất',
    items: [
      {id: 'build', name: 'Xây mới', price: 'Liên hệ', unit: 'báo giá theo yêu cầu', lines: ['Thiết kế theo thương hiệu', 'Chuẩn SEO, tối ưu tốc độ', 'Hiển thị tốt trên điện thoại'], cta: 'Nhận báo giá', featured: false},
      {id: 'full', name: 'Trọn gói', price: 'Liên hệ', unit: 'báo giá theo yêu cầu', lines: ['Xây mới và bảo trì cùng một đầu mối', 'Ưu tiên xử lý yêu cầu', 'Tư vấn cải thiện liên tục'], cta: 'Nhận báo giá', featured: true},
      {id: 'care', name: 'Bảo trì', price: 'Liên hệ', unit: 'báo giá theo yêu cầu', lines: ['Cập nhật và vá lỗi định kỳ', 'Sao lưu và theo dõi hoạt động', 'Hỗ trợ khi có sự cố'], cta: 'Nhận báo giá', featured: false},
    ],
  },
  contact: {
    eyebrow: 'Liên hệ',
    title: 'Bắt đầu dự án của bạn.',
    body: 'Để lại thông tin, chúng tôi sẽ liên hệ lại để trao đổi nhu cầu của bạn.',
    channels: 'Kênh liên hệ',
    form: {
      name: 'Họ tên',
      namePh: 'Tên của bạn',
      email: 'Email',
      emailPh: 'ban@congty.vn',
      plan: 'Gói dịch vụ',
      submit: 'Gửi yêu cầu tư vấn',
      invalid: 'Vui lòng nhập họ tên và email hợp lệ.',
      sent: 'Ứng dụng email của bạn sẽ mở ra với nội dung đã soạn sẵn. Nếu không, hãy gửi tới',
      mailSubject: 'Yêu cầu tư vấn',
      mailName: 'Họ tên',
      mailPlan: 'Gói',
    },
  },
  footer: {
    tagline: 'Thiết kế & bảo trì website',
  },
};

export type Copy = typeof vi;

const en: Copy = {
  meta: {
    title: 'Song Anh Digital — Website design & maintenance',
    description: 'Song Anh Digital designs, builds and maintains websites for businesses: fast, good-looking, secure and always up to date.',
  },
  ui: {
    skip: 'Skip to main content',
    home: 'Home',
    primaryNav: 'Primary',
    cta: 'Get a consultation',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    language: 'Language',
    langVi: 'Tiếng Việt',
    langEn: 'English',
    footerNav: 'Footer links',
    top: 'Back to top',
    phone: 'Phone',
  },
  nav: [
    {label: 'Process', href: '#process'},
    {label: 'Value', href: '#value'},
    {label: 'Plans', href: '#plans'},
    {label: 'Contact', href: '#contact'},
  ],
  hero: {
    line1: 'Your website.',
    line2: 'Always running well.',
    sub: 'We design, build and maintain websites for businesses, from day one and every day after.',
    cta: 'Get a consultation',
    more: 'See how we work',
  },
  scene: {
    eyebrow: 'Process',
    title: 'From idea to operation.',
    frameUrl: 'yourbrand.com',
    stepLabel: 'Step',
    live: 'Online',
    checks: ['Updates', 'Backups', 'Security'],
    steps: [
      {title: 'Discovery', body: 'We learn your business, customers and goals before we draw the first line.'},
      {title: 'Design & build', body: 'Review the interface with you, then build and test on every device.'},
      {title: 'Launch', body: 'Set up the domain, run final checks and put the site online.'},
      {title: 'Maintenance', body: 'Regular updates, backups and incident handling keep the site steady.'},
    ],
  },
  value: {
    eyebrow: 'Value',
    title: 'Fast. Beautiful. Solid. Lasting.',
    sub: 'A good website doesn’t stop at launch day.',
    items: [
      {key: 'speed', tag: 'Fast', body: 'Pages load light and smooth, even on phones and weak connections.'},
      {key: 'design', tag: 'Beautiful', body: 'An interface true to your brand, reviewed with you before we go further.'},
      {key: 'solid', tag: 'Solid', body: 'A stable, secure base with room to grow as your business does.'},
      {key: 'care', tag: 'Lasting', body: 'After launch, someone is still there to update, back up and fix issues.'},
    ],
  },
  plans: {
    eyebrow: 'Plans',
    title: 'Three ways to work together.',
    sub: 'Quotes based on what you actually need.',
    badge: 'Recommended',
    items: [
      {id: 'build', name: 'New build', price: 'Contact us', unit: 'quote on request', lines: ['Design true to your brand', 'SEO-ready and speed-tuned', 'Great on mobile'], cta: 'Get a quote', featured: false},
      {id: 'full', name: 'Full service', price: 'Contact us', unit: 'quote on request', lines: ['Build and maintenance, one point of contact', 'Priority handling of requests', 'Ongoing improvement advice'], cta: 'Get a quote', featured: true},
      {id: 'care', name: 'Maintenance', price: 'Contact us', unit: 'quote on request', lines: ['Regular updates and fixes', 'Backups and monitoring', 'Support when something breaks'], cta: 'Get a quote', featured: false},
    ],
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Start your project.',
    body: 'Leave your details and we’ll get back to you to discuss what you need.',
    channels: 'Contact channels',
    form: {
      name: 'Name',
      namePh: 'Your name',
      email: 'Email',
      emailPh: 'you@company.com',
      plan: 'Plan',
      submit: 'Request a consultation',
      invalid: 'Please enter your name and a valid email.',
      sent: 'Your mail app should open with your request drafted. If not, write to',
      mailSubject: 'Consultation request',
      mailName: 'Name',
      mailPlan: 'Plan',
    },
  },
  footer: {
    tagline: 'Website design & maintenance',
  },
};

export const copies: Record<Lang, Copy> = {vi, en};
