-- Thu chi gộp thành một sổ chung của cả nhà: bỏ chia gia đình / cá nhân / công việc.
-- Mọi khoản, khoản định kỳ, ảnh hóa đơn chuyển về sổ chung (scope 'family'); người ghi (owner_id, created_by) giữ nguyên.

UPDATE tx SET scope = 'family' WHERE scope != 'family';
UPDATE tx_rules SET scope = 'family' WHERE scope != 'family';
UPDATE files SET scope = 'family' WHERE tx_id IS NOT NULL AND scope != 'family';

-- Ngân sách: gộp về ngân sách chung. Danh mục đã có ngân sách chung thì giữ ngân sách chung;
-- chưa có thì lấy mức lớn nhất trong các ngân sách riêng của danh mục đó.
INSERT OR IGNORE INTO budgets (scope, owner_id, category, currency, amount)
  SELECT 'family', 0, category, currency, MAX(amount) FROM budgets WHERE scope != 'family' GROUP BY category, currency;
DELETE FROM budgets WHERE scope != 'family';
