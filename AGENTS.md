# Hướng dẫn cho AI agent (Claude Code, Codex, Cursor…)

Repo gồm trang giới thiệu (`/`, Worker `polished-field-21af`) và ứng dụng gia đình (`admin/`, Worker `songanh-admin`, D1 `songanh-admin`, admin.songanhdigital.io.vn).

## Bắt buộc: mọi thứ nằm trong gói MIỄN PHÍ của Cloudflare

Mọi tính năng, sửa đổi và cấu hình đều phải chạy được trên gói Free của Cloudflare (Workers, D1, Static Assets, Cron Triggers, Email Routing). Không dùng dịch vụ trả phí, không bật gói trả phí, không thêm sản phẩm chỉ có ở gói Paid.

Giới hạn gói Free cần thiết kế theo (kiểm tra lại tại https://developers.cloudflare.com/workers/platform/limits/ và https://developers.cloudflare.com/d1/platform/limits/ trước khi dựa vào số cụ thể):

| Hạng mục | Giới hạn Free | Cách giữ trong giới hạn |
|---|---|---|
| Request Worker | 100.000/ngày | Tài nguyên tĩnh do Static Assets phục vụ (không tính vào giới hạn này); chỉ `/api/*` chạy Worker |
| CPU mỗi request | 10 ms | Không xử lý nặng trong Worker; nén ảnh, tạo CSV, phân tích giọng nói làm ở trình duyệt |
| Subrequest (fetch ra ngoài) | 50 mỗi request | Gộp, lưu tạm kết quả nguồn ngoài trong D1, không gọi lặp |
| Cron Triggers | 5 mỗi tài khoản | Đang dùng 2; ưu tiên ghép việc vào cron có sẵn thay vì thêm cron |
| D1 | 5 triệu dòng đọc, 100.000 dòng ghi/ngày; 500 MB mỗi database | Có index cho truy vấn thường dùng; dọn dữ liệu cũ; file lưu thành mảnh nhỏ |
| Kích thước Worker | 3 MB (nén) | Không nhét thư viện lớn vào Worker |
| Email | Email Routing miễn phí, chỉ gửi tới địa chỉ đã xác minh | Không dùng dịch vụ email trả phí |

Không dùng: Durable Objects, Queues, R2 trả phí, Workers AI vượt hạn mức free, Images, Browser Rendering, Logpush, hay bất cứ thứ gì cần thẻ thanh toán. Nguồn dữ liệu bên ngoài (API thời tiết, tỷ giá, giá vàng…) cũng phải miễn phí và được phép dùng; không dùng API key không cấp cho dự án này.

Khi một yêu cầu không làm được trong gói Free, nói rõ và đề xuất cách khác thay vì âm thầm dùng tính năng trả phí.

## Quy tắc khác

- Ảnh và PDF của trường (đề cương học) là riêng tư: để trong `admin/private/` (đã gitignore), chỉ phục vụ qua API có đăng nhập. Không đưa vào `public/` hay GitHub (repo công khai).
- Không đăng nhập vào bản chạy thật, không gõ mật khẩu hay token thật. Thông tin đăng nhập thử tạo trong `admin/.local/` (gitignore).
- Chạy thử trên máy: `cd admin && npm run local` (D1 giả bằng SQLite, có `/__mails` và `/__cron?c=<cron>`).
- Chỉ deploy (`wrangler deploy`, `wrangler d1 migrations apply --remote`) khi chủ dự án bảo deploy. Làm xong và kiểm thử trên máy hết các chức năng rồi deploy một lần.
- Trước khi deploy: `npm run lint` và `npm run build` sạch.
