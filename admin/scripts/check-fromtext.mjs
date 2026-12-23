// Kiểm phần lấy dữ liệu từ chữ đọc trong ảnh chụp (mẫu tự viết, không phải dữ liệu thật).
// Dùng: node scripts/check-fromtext.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const out = join(root, '.local', 'fromtext-check.mjs');
await build({entryPoints: [join(root, 'src', 'fromText.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'error'});
const {parseBank, parseEvent, parsePaper, parseItems} = await import(pathToFileURL(out).href + `?t=${Date.now()}`);
const today = '2026-12-23';

// Màn hình chuyển khoản thành công: lấy đúng số tiền, không lấy số tài khoản, mã hay phí.
assert.deepEqual(
  parseBank(`10:32
Giao dịch thành công
1,500,000 VND
Thứ Ba, 22/12/2026 10:32
Tên người nhận NGUYEN VAN A
Tài khoản nhận 0123456789
Mã giao dịch 5821,903,114
Phí giao dịch 3.300 VND
Nội dung
tiền học tiếng anh tháng 12`, today),
  {kind: 'out', amount: 1500000, category: 'Học hành', date: '2026-12-22', note: 'tiền học tiếng anh tháng 12'},
);
// Biến động số dư: dấu + là thu, số dư không phải số tiền.
assert.deepEqual(
  parseBank('Số dư TK 0011xxxx +2,000,000 VND lúc 23-12-2026 09:15. Số dư 15,300,000 VND\nND: hoan tien', today),
  {kind: 'in', amount: 2000000, category: 'Khác', date: '2026-12-23', note: 'hoan tien'},
);
assert.equal(parseBank('Chuyển tiền thành công\nSố tiền: 250.000đ\nSố dư: 9.000.000đ', today).amount, 250000);
assert.deepEqual([parseBank('-45,000 VND\n23-12-2026', today).kind, parseBank('GD ngay 23-12-2026\n85.000đ', today).amount], ['out', 85000]);
assert.equal(parseBank('Chúc mừng năm mới\nSố tài khoản 0123456789', today), null);

// Thông báo họp: ngày, giờ, nơi; "16:42" là giờ gửi tin nên không tính.
const ev = parseEvent(`Thông báo họp phụ huynh cuối học kì 1
Thời gian: 8h30 Chủ nhật ngày 10/1
Địa điểm: phòng 101
16:42`, today);
assert.deepEqual([ev.title, ev.date, ev.time, ev.location], ['Thông báo họp phụ huynh cuối học kì 1', '2027-01-10', '08:30', 'phòng 101']);
assert.deepEqual([parseEvent('Lịch nghỉ Tết từ 04/02/2027 đến 10/02/2027', today).date, parseEvent('Lịch nghỉ Tết\n16:42', today).time], ['2027-02-04', '']);
assert.equal(parseEvent('Các con mang 2-3 bút đến buổi liên hoan', today).date, '');

// Giấy tờ: ngày sau "hết hạn", không lấy ngày cấp.
assert.deepEqual(parsePaper('HỘ CHIẾU / PASSPORT\nNgày cấp 05/03/2022\nCó giá trị đến 05/03/2032'), {kind: 'passport', expires: '2032-03-05'});
assert.deepEqual(parsePaper('Giấy chứng nhận bảo hiểm TNDS xe máy\nTừ 01.01.2027 đến ngày 01.01.2028'), {kind: 'carins', expires: '2028-01-01'});
assert.deepEqual(parsePaper('Thẻ bảo hiểm y tế\nHạn: 31/12/2027'), {kind: 'health', expires: '2027-12-31'});

assert.deepEqual(parseItems('Nguyên liệu:\n- 300g thịt ba chỉ\n2. 0,5 kg cà chua\n• Hành lá,\n2 quả trứng\n16:42\nTrộn đều tất cả nguyên liệu rồi ướp trong khoảng ba mươi phút cho thấm gia vị.'), [
  '300g thịt ba chỉ',
  '0.5 kg cà chua',
  'Hành lá',
  '2 quả trứng',
]);

console.log('Đọc từ ảnh đạt.');
