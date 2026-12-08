-- Sprint 1: vai trò, không gian (gia đình / cá nhân / công việc), việc có hạn và lặp lại,
-- lịch gia đình với link iCal, ảnh gắn vào ghi chú.

-- Vai trò: admin | adult | child | guest. is_admin giữ lại cho tương thích, luôn = (role = 'admin').
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'adult';
UPDATE users SET role = 'admin' WHERE is_admin = 1;
-- Mã băm SHA-256 của token link lịch (iCal). Token gốc chỉ hiện một lần khi tạo.
ALTER TABLE users ADD COLUMN ics_hash TEXT;
CREATE UNIQUE INDEX users_ics ON users(ics_hash) WHERE ics_hash IS NOT NULL;

-- Không gian: family (cả nhà thấy) | personal | work (chỉ chủ sở hữu thấy).
-- Dữ liệu cũ đều là của chung gia đình.
ALTER TABLE notes ADD COLUMN scope TEXT NOT NULL DEFAULT 'family';
ALTER TABLE notes ADD COLUMN owner_id INTEGER;
UPDATE notes SET owner_id = updated_by;

ALTER TABLE todos ADD COLUMN scope TEXT NOT NULL DEFAULT 'family';
ALTER TABLE todos ADD COLUMN owner_id INTEGER;
ALTER TABLE todos ADD COLUMN assignee_id INTEGER;
ALTER TABLE todos ADD COLUMN due TEXT;                          -- YYYY-MM-DD
ALTER TABLE todos ADD COLUMN repeat TEXT NOT NULL DEFAULT '';   -- '' | daily | weekly | monthly | yearly
ALTER TABLE todos ADD COLUMN anchor_day INTEGER;                -- ngày gốc trong tháng (lặp tháng/năm)
ALTER TABLE todos ADD COLUMN spawned_id INTEGER;                -- việc lần sau được tạo khi đánh dấu xong
UPDATE todos SET owner_id = created_by;
CREATE INDEX todos_scope ON todos(scope, owner_id, done);
CREATE INDEX todos_assignee ON todos(assignee_id, done);

ALTER TABLE tx ADD COLUMN scope TEXT NOT NULL DEFAULT 'family';
ALTER TABLE tx ADD COLUMN owner_id INTEGER;
UPDATE tx SET owner_id = created_by;

ALTER TABLE links ADD COLUMN scope TEXT NOT NULL DEFAULT 'family';
ALTER TABLE links ADD COLUMN owner_id INTEGER;
UPDATE links SET owner_id = created_by;

ALTER TABLE files ADD COLUMN scope TEXT NOT NULL DEFAULT 'family';
ALTER TABLE files ADD COLUMN owner_id INTEGER;
-- Ảnh chụp gắn vào ghi chú (NULL = tài liệu thường trong Kho tài liệu).
ALTER TABLE files ADD COLUMN note_id INTEGER REFERENCES notes(id) ON DELETE CASCADE;
UPDATE files SET owner_id = created_by;
CREATE INDEX files_note ON files(note_id);

-- Lịch
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scope TEXT NOT NULL DEFAULT 'family',
  owner_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,                 -- YYYY-MM-DD (giờ Việt Nam)
  time TEXT,                          -- HH:MM, NULL = cả ngày
  duration INTEGER NOT NULL DEFAULT 60, -- phút
  repeat TEXT NOT NULL DEFAULT '',    -- '' | weekly | monthly | yearly
  member_id INTEGER,                  -- sự kiện của ai (ví dụ lịch thi của bé)
  location TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  alarm INTEGER,                      -- nhắc trước bao nhiêu phút; NULL = không nhắc
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX events_date ON events(date);
CREATE INDEX events_scope ON events(scope, owner_id);
