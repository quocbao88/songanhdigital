# Hướng dẫn cho AI agent (Claude Code, Codex, Cursor…)

Repo gồm ba phần:
- Trang giới thiệu (`/`, Worker `polished-field-21af`).
- Ứng dụng gia đình (`admin/`, Worker `songanh-admin`, D1 `songanh-admin`, admin.songanhdigital.io.vn).
- Trang học tiếng Anh cho bé (`learn/`, `songanh-learn`, songanh.ap.vn): chỉ có file tĩnh, KHÔNG có Worker, không đăng nhập, không D1; bé nhập tên và kết quả lưu ngay trên máy (localStorage). Tranh đề cương được chép vào `dist/img/` lúc build.

## Bắt buộc: mọi thứ nằm trong gói MIỄN PHÍ của Cloudflare

Mọi tính năng, sửa đổi và cấu hình đều phải chạy được trên gói Free của Cloudflare (Workers, D1, Static Assets, Cron Triggers, Email Routing). Không dùng dịch vụ trả phí, không bật gói trả phí, không thêm sản phẩm chỉ có ở gói Paid.

Giới hạn gói Free cần thiết kế theo (kiểm tra lại tại https://developers.cloudflare.com/workers/platform/limits/ và https://developers.cloudflare.com/d1/platform/limits/ trước khi dựa vào số cụ thể):

| Hạng mục | Giới hạn Free | Cách giữ trong giới hạn |
|---|---|---|
| Request Worker | 100.000/ngày | Tài nguyên tĩnh do Static Assets phục vụ (không tính vào giới hạn này); chỉ `/api/*` chạy Worker. Xem mục chống cạn bên dưới |
| CPU mỗi request | 10 ms | Không xử lý nặng trong Worker; nén ảnh, tạo CSV, phân tích giọng nói làm ở trình duyệt |
| Subrequest (fetch ra ngoài) | 50 mỗi request | Gộp, lưu tạm kết quả nguồn ngoài trong D1, không gọi lặp |
| Cron Triggers | 5 mỗi tài khoản | Đang dùng 2; ưu tiên ghép việc vào cron có sẵn thay vì thêm cron |
| D1 | 5 triệu dòng đọc, 100.000 dòng ghi/ngày; 500 MB mỗi database | Có index cho truy vấn thường dùng; dọn dữ liệu cũ; file lưu thành mảnh nhỏ |
| Kích thước Worker | 64 MiB (tài liệu 12/2026; trước đây ghi 3 MB) | Không nhét thư viện lớn vào Worker |
| Email | Email Routing miễn phí, chỉ gửi tới địa chỉ đã xác minh | Không dùng dịch vụ email trả phí |

Không dùng: Durable Objects, Queues, R2 trả phí, Workers AI vượt hạn mức free, Images, Browser Rendering, Logpush, hay bất cứ thứ gì cần thẻ thanh toán. Nguồn dữ liệu bên ngoài (API thời tiết, tỷ giá, giá vàng…) cũng phải miễn phí và được phép dùng; không dùng API key không cấp cho dự án này.

Khi một yêu cầu không làm được trong gói Free, nói rõ và đề xuất cách khác thay vì âm thầm dùng tính năng trả phí.

## Chống cạn 100.000 request Worker mỗi ngày

Hạn mức này tính chung cả tài khoản; cạn thì `/api/*` của admin lỗi tới 7 giờ sáng hôm sau.

- Thứ gì phục vụ được như file tĩnh thì phải là file tĩnh: không thêm `run_worker_first` hay Worker mới cho trang công khai (trang học hiện không có Worker).
- Đường Worker không cần đăng nhập phải rẻ: từ chối trước khi đụng D1, không ghi D1 cho request chưa xác thực (trừ bộ đếm đăng nhập sai).
- Không thêm polling định kỳ ở giao diện; không thêm cron khi chưa cần.
- Bảng sinh dữ liệu từ request công khai (như `login_fails`) phải được dọn trong cron sáng (`scheduled` ở `admin/worker/digest.ts`).
- Lớp chặn ở rìa Cloudflare (WAF) do chủ dự án bật trên dashboard: thử thách ngoài Việt Nam cho host admin, giới hạn tốc độ `/api/*` theo IP, Bot Fight Mode. Khi nghi bị dội: bật Under Attack Mode, xem Workers → Metrics.

## Quy tắc khác

- Ảnh và PDF của trường (đề cương học) để trong `learn/private/` (đã gitignore), chép vào `dist/img/` lúc build (`learn/scripts/copy-private.mjs`). Không đưa vào `public/` hay GitHub (repo công khai). Trang học không có đăng nhập (chủ dự án chọn vậy), nên ai có địa chỉ trang đều xem được tranh khi học; không thêm các ảnh khác của trường vào đây nếu chưa hỏi.
- Không đăng nhập vào bản chạy thật, không gõ mật khẩu hay token thật. Thông tin đăng nhập thử tạo trong `admin/.local/` (gitignore).
- Chạy thử trên máy: `cd admin && npm run local` (D1 giả bằng SQLite, có `/__mails` và `/__cron?c=<cron>`). Trang học: `cd learn && npm run local` (cổng 8789).
- Chỉ deploy (`wrangler deploy`, `wrangler d1 migrations apply --remote`) khi chủ dự án bảo deploy. Làm xong và kiểm thử trên máy hết các chức năng rồi deploy một lần.
- Trước khi deploy: `npm run lint` và `npm run build` sạch.
