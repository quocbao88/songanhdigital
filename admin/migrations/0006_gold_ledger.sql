-- Sổ vàng: mỗi dòng là một lần tích lũy (mua) vàng hoặc bạc; bán thì ghi ngày và giá bán vào dòng đó
-- (bán một phần thì tách thành dòng riêng). Số lượng lưu theo phần nghìn chỉ để cộng không sai số.

CREATE TABLE gold_lots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  metal TEXT NOT NULL DEFAULT 'gold' CHECK (metal IN ('gold', 'silver')),
  brand TEXT NOT NULL,
  date TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  price INTEGER NOT NULL CHECK (price >= 0),
  note TEXT NOT NULL DEFAULT '',
  sold_date TEXT,
  sold_price INTEGER,
  created_by INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX gold_lots_open ON gold_lots(sold_date, date);

-- Ảnh hóa đơn / giấy đảm bảo của từng lần mua.
ALTER TABLE files ADD COLUMN gold_id INTEGER;
CREATE INDEX files_gold ON files(gold_id);
