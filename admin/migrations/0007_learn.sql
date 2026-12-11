-- Trang học (songanh.ap.vn) dùng chung D1 và tài khoản với admin.

-- Kết quả làm bài giờ có môn: en (Tiếng Anh), vi (Tiếng Việt), math (Toán).
ALTER TABLE learn_results ADD COLUMN subject TEXT NOT NULL DEFAULT 'en';

-- Thẻ ôn tập (Leitner 5 hộp). key là mã câu ổn định; q là đề sinh tự động (Toán) để dựng lại câu khi ôn.
CREATE TABLE learn_cards (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  subject TEXT NOT NULL,
  q TEXT,
  box INTEGER NOT NULL DEFAULT 1,
  due TEXT NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0,
  wrong INTEGER NOT NULL DEFAULT 0,
  last_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);
CREATE INDEX learn_cards_due ON learn_cards(user_id, due);

-- Nhật ký từng câu (để biết bé hay nhầm gì, báo cáo tuần). Cron sáng dọn sau 60 ngày.
CREATE TABLE learn_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  subject TEXT NOT NULL,
  module TEXT NOT NULL,
  key TEXT NOT NULL,
  ok INTEGER NOT NULL,
  heard TEXT
);
CREATE INDEX learn_events_user ON learn_events(user_id, at);

-- Sổ hạn mức Workers AI (gói Free: 10.000 neuron/ngày, tính theo ngày UTC). Cron sáng dọn sau 35 ngày.
CREATE TABLE ai_usage (
  day TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  neurons REAL NOT NULL DEFAULT 0,
  calls INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, user_id, kind)
);
