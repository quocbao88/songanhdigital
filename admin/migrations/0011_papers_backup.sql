-- Giấy tờ có hạn (hộ chiếu, đăng kiểm, bảo hiểm…): người lớn trong nhà dùng chung, nhắc ở thẻ Hôm nay và bản tin sáng.
CREATE TABLE papers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  expires TEXT NOT NULL, -- YYYY-MM-DD
  note TEXT NOT NULL DEFAULT '',
  created_by INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX papers_expires ON papers(expires);

-- Quản trị viên chọn nhận bản sao lưu dữ liệu qua email mỗi tối Chủ nhật.
ALTER TABLE users ADD COLUMN mail_backup INTEGER NOT NULL DEFAULT 0;
