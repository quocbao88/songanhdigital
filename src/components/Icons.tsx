/** Biểu tượng nhỏ dùng chung. Tất cả là trang trí (aria-hidden) vì luôn có chữ đi kèm. */

type P = {className?: string};

export const Check = ({className}: P) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M4 10.5l4 4 8-9" />
  </svg>
);

export const Lock = ({className}: P) => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1.5 1.5 0 0 0-1.5 1.5v5A1.5 1.5 0 0 0 4 14h8a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 12 6h-.5V4.5A3.5 3.5 0 0 0 8 1Zm2 5H6V4.5a2 2 0 1 1 4 0V6Z" />
  </svg>
);

export const MenuIcon = ({open}: {open: boolean}) => (
  <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    {open ? <path d="M3 3l12 12M15 3L3 15" /> : <path d="M2 6h14M2 12h14" />}
  </svg>
);

/* Hình minh họa cho bốn thẻ dịch vụ: nét đơn sắc, đồng nhất độ dày. */
export const Art = ({name}: {name: string}) => {
  const common = {viewBox: '0 0 112 112', fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true} as const;
  switch (name) {
    // Bảo trì: vòng lặp cập nhật đều đặn
    case 'care':
      return (
        <svg {...common}>
          <circle cx="56" cy="56" r="38" opacity=".35" />
          <path d="M84 40a32 32 0 0 0-56-4" />
          <path d="M28 24v12h12" />
          <path d="M28 72a32 32 0 0 0 56 4" />
          <path d="M84 88V76H72" />
          <circle cx="56" cy="56" r="6" fill="currentColor" stroke="none" />
        </svg>
      );
    // Hiện đại hóa: khối cũ chuyển sang khối mới
    case 'modernise':
      return (
        <svg {...common}>
          <rect x="14" y="34" width="34" height="44" rx="8" strokeDasharray="5 6" opacity=".5" />
          <path d="M54 56h16" />
          <path d="M64 49l7 7-7 7" />
          <rect x="76" y="34" width="24" height="44" rx="8" fill="currentColor" stroke="none" />
        </svg>
      );
    // Phát triển tính năng: xây thêm tầng lên nền có sẵn
    case 'build':
      return (
        <svg {...common}>
          <rect x="22" y="22" width="68" height="20" rx="7" opacity=".35" />
          <rect x="22" y="46" width="68" height="20" rx="7" opacity=".65" />
          <rect x="22" y="70" width="68" height="20" rx="7" fill="currentColor" stroke="none" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M56 14l34 12v26c0 22-14 38-34 46-20-8-34-24-34-46V26l34-12Z" opacity=".35" />
          <path d="M40 56l11 11 22-24" />
        </svg>
      );
  }
};
