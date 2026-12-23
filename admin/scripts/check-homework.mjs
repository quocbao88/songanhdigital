// Kiểm bộ tách tin nhắn dặn dò thành việc cho bé (mẫu viết lại, không chứa tên người hay tên lớp thật).
// Dùng: node scripts/check-homework.mjs
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const out = join(root, '.local', 'homework-check.mjs');
await build({entryPoints: [join(root, 'src', 'homework.ts')], bundle: true, format: 'esm', platform: 'neutral', outfile: out, logLevel: 'error'});
const {parseHomework} = await import(pathToFileURL(out).href + `?t=${Date.now()}`);

const daily = `🌻1A - Ngày 22/12 @All
📚 Cô A xin gửi bố mẹ dặn dò ngày hôm nay:
✅ Đọc nhiều lần bài 72: ươm ươp - SGK Tiếng Việt (trang 156, 157)
✅ Làm bài tập Tiết 1 - VBT Toán (trang 59 - 61)
✅ Làm bài tập Tiết 1 - VBT Tiếng Việt (trang 61, 62)
Chúc bố mẹ và các con buổi tối vui vẻ ạ! 💗`;
assert.deepEqual(parseHomework(daily, '2026-12-22'), [
  {text: 'Tiếng Việt: Đọc nhiều lần bài 72: ươm ươp - SGK Tiếng Việt (trang 156, 157)', due: '2026-12-23'},
  {text: 'Toán: Làm bài tập Tiết 1 - VBT Toán (trang 59 - 61)', due: '2026-12-23'},
  {text: 'Tiếng Việt: Làm bài tập Tiết 1 - VBT Tiếng Việt (trang 61, 62)', due: '2026-12-23'},
]);

// Nhiều tin dán một lúc: mỗi tin một ngày, thứ Sáu 18/12 thì hạn là thứ Hai 21/12.
const several = `T5 17/12/2026
Dặn dò môn Tiếng Anh ngày 17/12/2026: @All
Cô B gửi tới các con nhiệm vụ môn Tiếng Anh như sau:
- Hoàn thành Weekend Review 4 - trang 69, 70 (sách TA tăng cường)
Cảm ơn bố mẹ đã đọc tin!
Audio R2.4 (1).mp3
889.64 KB
16:32
💌 Bố mẹ thân mến! @All
📖 Ngày mai các con sẽ làm bài kiểm tra cuối học kì 1 môn Toán. Bố mẹ vui lòng nhắc các con chuẩn bị đầy đủ đồ dùng học tập ạ: 2–3 bút chì gọt nhọn, tẩy, thước kẻ
📚Cô A xin gửi bố mẹ dặn dò ngày hôm nay:
✅ Hoàn thành phiếu bổ trợ môn Toán
✅ Hoàn thành phiếu ôn tập môn Toán - Số 07
Ngày 18/12
- Nghe file đính kèm`;
assert.deepEqual(parseHomework(several, '2026-12-22'), [
  {text: 'Tiếng Anh: Hoàn thành Weekend Review 4 - trang 69, 70 (sách TA tăng cường)', due: '2026-12-18'},
  {text: 'Toán: Chuẩn bị đầy đủ đồ dùng học tập: 2–3 bút chì gọt nhọn, tẩy, thước kẻ', due: '2026-12-18'},
  {text: 'Toán: Hoàn thành phiếu bổ trợ môn Toán', due: '2026-12-18'},
  {text: 'Toán: Hoàn thành phiếu ôn tập môn Toán - Số 07', due: '2026-12-18'},
  {text: 'Nghe file đính kèm', due: '2026-12-21'},
]);

// Đọc bài không ghi tên môn vẫn là Tiếng Việt; lời dặn tâm thế không thành việc, danh sách đồ dùng thì có.
const exam = `🌻1A - Ngày 15/12 @All
📚 Cô A xin gửi bố mẹ dặn dò ngày hôm nay:
✅ Hoàn thành phiếu bổ trợ cuối học kì 1 môn Tiếng Việt
✅ Đọc và trả lời câu hỏi BÀI ĐỌC 8 trong Phiếu luyện đọc
Chúc bố mẹ và các con buổi tối vui vẻ ạ! 💗
T4 16/12/2026
💌 Bố mẹ thân mến! @All
📖 Ngày mai các con sẽ làm bài kiểm tra cuối học kì 1 môn Tiếng Việt. Bố mẹ lưu ý cho con đi học đúng giờ để con có thời gian ổn định chỗ ngồi và chuẩn bị tâm thế thật thoải mái trước khi làm bài nhé ạ!
✍️ Đồ dùng cần chuẩn bị: 2–3 bút chì gọt nhọn, tẩy, thước kẻ
📚Cô A xin gửi bố mẹ dặn dò ngày hôm nay:
✅ Hoàn thành phiếu ôn tập môn Tiếng Việt - Số 07
Cảm ơn bố mẹ luôn đồng hành cùng cô và các con! 🌷`;
assert.deepEqual(parseHomework(exam, '2026-12-22'), [
  {text: 'Tiếng Việt: Hoàn thành phiếu bổ trợ cuối học kì 1 môn Tiếng Việt', due: '2026-12-16'},
  {text: 'Tiếng Việt: Đọc và trả lời câu hỏi BÀI ĐỌC 8 trong Phiếu luyện đọc', due: '2026-12-16'},
  {text: 'Tiếng Việt: Đồ dùng cần chuẩn bị: 2–3 bút chì gọt nhọn, tẩy, thước kẻ', due: '2026-12-17'},
  {text: 'Tiếng Việt: Hoàn thành phiếu ôn tập môn Tiếng Việt - Số 07', due: '2026-12-17'},
]);

// Tin có "Hạn nộp": hạn đó áp cho các việc phía trên của chính tin ấy, không đổi ngày của tin sau.
const speaking = `20:13 14/12/2026
🌸Bố mẹ thân mến, @All
Để giúp các con rèn luyện phản xạ giao tiếp Tiếng Anh trôi chảy hơn trong bài thi nói cuối kì I, cô xin gửi tới các con bài tập Speaking tuần này!

📌 Nhiệm vụ của học sinh:
- Lắng nghe kỹ các câu hỏi trong video của cô giáo
- Luyện tập trả lời các câu hỏi.
- Quay video thực hành và gửi về cho cô để nhận góp ý, nhận xét.

⏰ Hạn nộp video: Thứ 6 ngày 18/12.
⭐Rất mong bố mẹ nhắc nhở và hỗ trợ các con hoàn thành bài tập đúng hạn. Cô cảm ơn sự quan tâm và đồng hành của bố mẹ!
Dặn dò môn Tiếng Anh ngày 10/12/2026: @All
Cô B gửi tới các con nhiệm vụ môn Tiếng Anh như sau:
- Hoàn thành Worksheet 4.7 - trang 62 (sách TA tăng cường)`;
assert.deepEqual(parseHomework(speaking, '2026-12-22'), [
  {text: 'Tiếng Anh: Lắng nghe kỹ các câu hỏi trong video của cô giáo', due: '2026-12-18'},
  {text: 'Tiếng Anh: Luyện tập trả lời các câu hỏi', due: '2026-12-18'},
  {text: 'Tiếng Anh: Quay video thực hành và gửi về cho cô để nhận góp ý, nhận xét', due: '2026-12-18'},
  {text: 'Tiếng Anh: Hoàn thành Worksheet 4.7 - trang 62 (sách TA tăng cường)', due: '2026-12-11'},
]);

// Chữ đọc từ ảnh chụp màn hình: ký tự rác trước đầu dòng, "Đọc" đọc nhầm, dòng ngày dính giờ.
const shot = `201314/12/2026
Ai Cô A xin gửi bố mẹ dặn dò ngày hôm nay:
CA Hoàn thành phiếu ôn tập môn Tiếng Việt
{Đ bọc và trả lời câu hỏi BÀI ĐỌC 4 trong Phiếu luyện đọc
Ñg Làm bài tập Tiết 1 - VBT Toán (trang 59 - 61)
L2] Hạn nộp video: Thứ 6 ngày 18/12.`;
assert.deepEqual(parseHomework(shot, '2026-12-22'), [
  {text: 'Tiếng Việt: Hoàn thành phiếu ôn tập môn Tiếng Việt', due: '2026-12-18'},
  {text: 'Tiếng Việt: Đọc và trả lời câu hỏi BÀI ĐỌC 4 trong Phiếu luyện đọc', due: '2026-12-18'},
  {text: 'Toán: Làm bài tập Tiết 1 - VBT Toán (trang 59 - 61)', due: '2026-12-18'},
]);
assert.deepEqual(parseHomework('—ÚHÐ.”—ú-ø7øõ7—_C_-—D—GÙ9-⁄<⁄ợ77Y\n—mrrr mt:bmrm\' mxmxmorf©f 91: :', '2026-12-22'), []);
assert.equal(parseHomework('T416/12/2026\n- Đọc bài', '2026-12-22')[0].due, '2026-12-17');
assert.equal(parseHomework('1510/12/2026\n- Đọc bài', '2026-12-22')[0].due, '2026-12-11');

// Tin ngày 31/12 dán vào đầu năm sau vẫn thuộc năm cũ; tin không có ngày lấy hôm nay.
assert.equal(parseHomework('Ngày 31/12\n- Đọc bài', '2027-01-02')[0].due, '2027-01-01');
assert.equal(parseHomework('làm bài tập toán', '2026-12-22')[0].due, '2026-12-23');
assert.deepEqual(parseHomework('Chúc các con chuẩn bị thi tốt!\nCảm ơn bố mẹ', '2026-12-22'), []);

console.log('Bài về nhà đạt.');
