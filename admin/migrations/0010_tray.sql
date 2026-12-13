-- Trang "Kho file" (files.songanh.ap.vn): file tải lên để in. Nội dung file nằm ở Workers KV (mảnh 10 MB), D1 chỉ giữ danh sách.
CREATE TABLE tray_files (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  size INTEGER NOT NULL,
  chunks INTEGER NOT NULL,
  -- Bit n bật khi mảnh n đã lên KV; đủ mảnh mới chuyển status sang 'done'.
  got_mask INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  created_by INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX tray_files_created ON tray_files(created_at);

-- Link chia sẻ công khai /f/<token>: ai có token đều mở được tới khi hết hạn (expires_at NULL = không hết hạn).
CREATE TABLE tray_shares (
  token TEXT PRIMARY KEY,
  file_id TEXT NOT NULL,
  expires_at INTEGER,
  created_by INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX tray_shares_file ON tray_shares(file_id);
