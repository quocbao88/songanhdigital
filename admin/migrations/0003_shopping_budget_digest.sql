-- Sprint 2: danh sách đi chợ, khoản định kỳ, ngân sách, ảnh hóa đơn.
-- Sprint 3: email bản tin sáng và tổng kết tuần.

-- Danh sách đi chợ chung của cả nhà (mọi vai trò đều xem, thêm, đánh dấu được).
CREATE TABLE shop_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER,
  done_by INTEGER,
  tx_id INTEGER,                      -- khoản chi đã ghi cho lần mua này
  created_by INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX shop_done ON shop_items(done, done_at);

-- Khoản thu chi lặp lại hằng tháng (tiền nhà, điện, học phí, lương…).
CREATE TABLE tx_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL DEFAULT 'family',
  owner_id INTEGER NOT NULL,
  kind TEXT NOT NULL,                 -- in | out
  amount INTEGER NOT NULL,            -- đơn vị nhỏ nhất như bảng tx
  currency TEXT NOT NULL DEFAULT 'VND',
  category TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  day INTEGER NOT NULL,               -- ngày trong tháng (1–31; tháng ngắn hơn thì lấy ngày cuối)
  active INTEGER NOT NULL DEFAULT 1,
  last_month TEXT,                    -- YYYY-MM đã tạo khoản gần nhất
  created_at INTEGER NOT NULL
);
CREATE INDEX tx_rules_due ON tx_rules(active, last_month);
ALTER TABLE tx ADD COLUMN rule_id INTEGER;

-- Ngân sách chi tiêu theo danh mục mỗi tháng. Gia đình: dùng chung; cá nhân/công việc: của chủ sở hữu.
CREATE TABLE budgets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL DEFAULT 'family',
  owner_id INTEGER NOT NULL DEFAULT 0, -- 0 với ngân sách gia đình
  category TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'VND',
  amount INTEGER NOT NULL
);
CREATE UNIQUE INDEX budgets_key ON budgets(scope, owner_id, category, currency);

-- Ảnh hóa đơn gắn vào khoản thu chi.
ALTER TABLE files ADD COLUMN tx_id INTEGER;
CREATE INDEX files_tx ON files(tx_id);

-- Bản tin qua email.
ALTER TABLE users ADD COLUMN email TEXT;
ALTER TABLE users ADD COLUMN mail_daily INTEGER NOT NULL DEFAULT 0;   -- bản tin sáng 6:30
ALTER TABLE users ADD COLUMN mail_weekly INTEGER NOT NULL DEFAULT 0;  -- tổng kết tối Chủ nhật
