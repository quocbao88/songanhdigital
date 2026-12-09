-- Trang đầu: thời tiết, tỷ giá, giá vàng từ nguồn miễn phí, lưu tạm để không gọi nguồn ngoài liên tục.

-- Kết quả gần nhất của từng nguồn (JSON), dùng lại khi còn hạn hoặc khi nguồn lỗi.
CREATE TABLE ext_cache (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);

-- Một giá chốt mỗi ngày (giá cuối ngày theo giờ Việt Nam) để so với hôm qua và vẽ biểu đồ nhỏ.
CREATE TABLE ext_daily (
  kind TEXT NOT NULL,                 -- eur_sell, usd_sell, sjc_sell, ring_sell, xau_usd
  date TEXT NOT NULL,                 -- YYYY-MM-DD
  value REAL NOT NULL,
  PRIMARY KEY (kind, date)
);

-- Cài đặt chung của cả nhà (ví dụ danh sách thành phố xem thời tiết).
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
