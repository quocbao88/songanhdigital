-- Link rút gọn (songanh.ap.vn/s/<mã>): người lớn tạo ở trang Tài liệu của admin, trang học chuyển hướng.
-- Tra cứu công khai chỉ đọc theo khóa chính; không ghi D1 mỗi lượt bấm (tránh bị dội làm cạn hạn mức ghi).
CREATE TABLE short_links (
  code TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  created_by INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX short_links_created ON short_links(created_at);
CREATE INDEX short_links_url ON short_links(url);
