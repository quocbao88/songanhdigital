# Tủ truyện Song Anh

Truyện tập đọc tiếng Việt. React và Vite phục vụ giao diện. Worker `songanh-truyen` đọc nội dung từ D1 riêng qua `/api/*`. Cloudflare Static Assets phục vụ tranh trong `/story-art/*`. D1 giữ chữ, thông tin nguồn và các URL ảnh theo đúng thứ tự. Truyện mở ở chế độ cuộn liên tục. Với sách có trang gốc, bé có thể đổi sang lật trang và tiếp tục tại đoạn đang đọc. Trình duyệt giữ vị trí đọc trên thiết bị.

## Chạy trên máy

Từ `truyen/`, dùng Node 22.18 trở lên.

```sh
npm ci
npm run migrate -- --sample
npm run local
```

Mở [tủ truyện local](http://localhost:8798). Lệnh `--sample` nhập sáu truyện tự soạn. Dữ liệu D1 mô phỏng nằm trong `.wrangler/`.

### Đọc ở nguồn

`npm run crawl -- --links` lấy tiêu đề, chủ đề và URL công khai, rồi lưu vào `.local/drafts.sqlite`. `npm run migrate -- --links` đưa danh sách đó vào D1 local. Mở [Đọc ở nguồn](http://localhost:8798/nguon) để tìm truyện và đọc trên trang gốc. Lần chạy tiếp theo cập nhật danh mục từ hai nguồn.

### Truyện có giấy phép mở

Chạy `npm run crawl -- --storybooks` rồi `npm run migrate` để đưa truyện tiếng Việt từ [Storybooks Canada](https://storybookscanada.ca/stories/vi/) vào tủ local. Crawler chỉ duyệt truyện có giấy phép CC BY hoặc CC BY-NC 3.0/4.0 và đầy đủ thông tin ghi công. Truyện CC BY-NC dành cho mục đích phi thương mại. D1 lưu chữ, ghi công và URL tranh. Trình đọc hiển thị liên kết về bản tiếng Việt, bản gốc và giấy phép.

## Nhập truyện từ nguồn

1. Chạy `npm run crawl -- --catalog` để lập `.local/catalog.json` từ sitemap và trang liệt kê công khai. Các URL WordPress là ứng viên cần lọc, vì sitemap còn chứa bài ngoài truyện.
2. Chọn trang truyện tiếng Việt và ghi căn cứ cho việc sử dụng chữ và nhúng ảnh trong `.local/sources.json`. Mỗi phần tử có ba trường `url`, `topic` và `permission`. `permission` có thể chứa mã, đường dẫn giấy phép hoặc tham chiếu tới phép sử dụng đã nhận. Hai nguồn hỗ trợ là Truyện Thiếu Nhi và thư viện `/vi/storybooks/` của ReadKidz.
3. Chạy `npm run crawl -- .local/sources.json`. Bản nháp lưu trong `.local/drafts.sqlite`. ReadKidz giữ từng trang, còn Truyện Thiếu Nhi giữ luồng bài và vị trí xen kẽ giữa chữ với ảnh. Crawl lại nội dung đã đổi sẽ đưa bản nháp về trạng thái chờ duyệt.
4. Chạy `npm run review` để xem danh sách, `npm run review -- <id>` để đọc bản nháp, rồi `npm run review -- <id> --approve` sau khi kiểm tra chữ, tiếng Việt và thứ tự ảnh.
5. Chạy `npm run migrate` để kiểm tra toàn lô, áp schema và nhập các bản đã duyệt vào D1 local. Nội dung có cùng URL giữ nguyên ID. Lần chạy sau cập nhật những truyện có nội dung hoặc thông tin thay đổi.

`npm run migrate -- --expanded` cập nhật các bản kể đã mở rộng trong D1 local theo mã truyện hiện tại. Bản kể dài dùng tiêu đề cảnh và tranh xen giữa các đoạn trong chế độ cuộn. Tranh mới nằm trong `public/story-art/scenes/`. Lệnh `--catalog` cũng dùng các bản kể đã mở rộng.

## Phát hành

Sau khi chủ dự án yêu cầu deploy, chạy `npm run lint` và `npm run build`. Sao lưu D1 truyện bằng `npx wrangler d1 export DB --remote --env production --output .local/truyen-production.sql`. Dùng `npm run migrate -- --catalog --remote` để nhập trọn tủ, rồi `npx wrangler deploy --env production` để phát hành tại `truyen.songanh.ap.vn`.

Tủ truyện mở trực tiếp. Lịch sử, vị trí đọc và kiểu hiển thị được lưu trên từng trình duyệt. Nếu trình duyệt chỉ có một hồ sơ cũ từ thời còn đăng nhập, tủ tiếp tục dùng lịch sử đó. Nếu trình duyệt có nhiều hồ sơ cũ, tủ dùng lịch sử chung trên máy và giữ nguyên dữ liệu từng hồ sơ cũ.
