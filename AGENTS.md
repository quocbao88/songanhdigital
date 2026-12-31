# Hướng dẫn cho AI agent (Claude Code, Codex, Cursor…)

Repo gồm năm phần:
- Trang giới thiệu (`/`, Worker `polished-field-21af`).
- Ứng dụng gia đình (`admin/`, Worker `songanh-admin`, D1 `songanh-admin`, admin.songanhdigital.io.vn).
- Trang học lớp 1 cho bé (`learn/`, `songanh-learn`, songanh.ap.vn): ba môn Tiếng Anh (Our World 1), Tiếng Việt và Toán (Kết nối tri thức) cả năm 2026–2027. Giao diện là file tĩnh; chỉ `/api/*` chạy Worker (`learn/worker/`). Mở là học được, không cần đăng nhập: khi đó tiến độ và thẻ ôn nằm trên máy (`learn/src/guest.ts`), không ghi D1 và không dùng AI. Bố mẹ có thể đăng nhập (chung tài khoản với admin, cùng D1 `songanh-admin`, cookie `__Host-sid`) để tiến độ lưu ở D1, dùng chung giữa các máy, có báo cáo tuần và phần AI. Có Workers AI (xem mục riêng). Tranh đề cương tiếng Anh được chép vào `dist/img/` lúc build.
- Trang quản lý file "Kho file" (`files/`, Worker `songanh-files`, files.songanh.ap.vn): danh sách file, link chia sẻ và quản lý link rút gọn. Xem mục riêng bên dưới.
- Tủ truyện tập đọc (`truyen/`, Worker `songanh-truyen`, D1 riêng `songanh-truyen`, truyen.songanh.ap.vn): mở là đọc, không đăng nhập. Cách chạy, nhập truyện, giấy phép và phát hành ở `truyen/README.md`; chỉ đưa vào truyện có ghi nguồn và quyền sử dụng.

## Bắt buộc: mọi thứ nằm trong gói MIỄN PHÍ của Cloudflare

Mọi tính năng, sửa đổi và cấu hình đều phải chạy được trên gói Free của Cloudflare (Workers, D1, Static Assets, Cron Triggers, Email Routing). Không dùng dịch vụ trả phí, không bật gói trả phí, không thêm sản phẩm chỉ có ở gói Paid.

Giới hạn gói Free cần thiết kế theo (kiểm tra lại tại https://developers.cloudflare.com/workers/platform/limits/ và https://developers.cloudflare.com/d1/platform/limits/ trước khi dựa vào số cụ thể):

| Hạng mục | Giới hạn Free | Cách giữ trong giới hạn |
|---|---|---|
| Request Worker | 100.000/ngày | Tài nguyên tĩnh do Static Assets phục vụ (không tính vào giới hạn này); chỉ `/api/*` chạy Worker (admin, trang học, Kho file; Kho file thêm `/f/*` và `/s/*`). Xem mục chống cạn bên dưới |
| CPU mỗi request | 10 ms | Không xử lý nặng trong Worker; nén ảnh, tạo CSV, phân tích giọng nói làm ở trình duyệt |
| Subrequest (fetch ra ngoài) | 50 mỗi request | Gộp, lưu tạm kết quả nguồn ngoài trong D1, không gọi lặp |
| Cron Triggers | 5 mỗi tài khoản | Đang dùng 2; ưu tiên ghép việc vào cron có sẵn thay vì thêm cron |
| Workers AI | 10.000 neuron/ngày (tính theo ngày UTC) | Mọi lời gọi qua `spend()` trong `admin/worker/ai.ts` (xem mục Workers AI) |
| D1 | 5 triệu dòng đọc, 100.000 dòng ghi/ngày; 500 MB mỗi database | Có index cho truy vấn thường dùng; dọn dữ liệu cũ; file lưu thành mảnh nhỏ |
| Kích thước Worker | 64 MiB (tài liệu 12/2026; trước đây ghi 3 MB) | Không nhét thư viện lớn vào Worker |
| Workers KV | 1 GB, 100.000 lần đọc, 1.000 lần ghi/xóa/liệt kê mỗi ngày, giá trị tối đa 25 MiB (số liệu 2020, kiểm lại trước khi dựa vào) | Chỉ dùng cho nội dung file của trang Kho file; mỗi mảnh 10 MB là một lần ghi; hạn mức tổng 900 MB trong mã |
| Email | Email Routing miễn phí, chỉ gửi tới địa chỉ đã xác minh | Không dùng dịch vụ email trả phí |

Không dùng: Durable Objects, Queues, R2 trả phí, Workers AI vượt hạn mức free (chỉ dùng trong hạn mức, không bật gói trả phí), Images, Browser Rendering, Logpush, hay bất cứ thứ gì cần thẻ thanh toán. Nguồn dữ liệu bên ngoài (API thời tiết, tỷ giá, giá vàng…) cũng phải miễn phí và được phép dùng; không dùng API key không cấp cho dự án này.

Khi một yêu cầu không làm được trong gói Free, nói rõ và đề xuất cách khác thay vì âm thầm dùng tính năng trả phí.

## Workers AI (trang học và bản tin tuần)

Chỉ dùng trong hạn mức Free 10.000 neuron/ngày. Quy tắc cứng:
- Mọi lời gọi AI phải đi qua `spend()` (`admin/worker/ai.ts`): kiểm hạn mức cả nhà và từng người, ghi sổ `ai_usage`, rồi mới gọi. Không gọi `env.AI.run` ở chỗ khác. Mô hình đặt một chỗ (`MODELS`).
- Hạn mức mỗi ngày: nghe giọng (Whisper) 5.000 neuron cả nhà, 20 phút mỗi bé; LLM 2.000 neuron cả nhà, 40 lượt mỗi bé; còn 3.000 neuron dự phòng cho sai số ước tính.
- Máy chấm đúng/sai bằng mã. AI chỉ làm hai việc: nghe giọng bé (Whisper) và viết lời (nhận xét cuối bài `/api/coach`, lời đáp cô Mia `/api/chat`, đoạn nhận xét trong thư tuần `admin/worker/learnweek.ts`).
- Khuôn mẫu chặt: dữ kiện gửi AI có cấu trúc, không có tên bé; đầu ra phải qua `safeVi()` / `safeEn()` / kiểm JSON, không đạt thì dùng câu soạn sẵn. Hết hạn mức, AI lỗi hay mất mạng thì giao diện vẫn chạy (câu soạn sẵn, nhận giọng của trình duyệt, bố mẹ chấm); không có chức năng nào được kẹt vì AI.
- Chất lượng AI thật (giọng trẻ em, tiếng Việt có dấu) chưa kiểm chứng đầy đủ; bố mẹ luôn là người chấm cuối cùng cho phần đọc/nói.
- Thêm lời gọi AI mới thì thêm vào cả bộ AI giả của máy chạy thử (`learn/scripts/local.mjs`, `admin/scripts/local.mjs`) và thử các nhánh lỗi: hết hạn mức, AI lỗi, đầu ra xấu.

## Trang học không cần đăng nhập

- `/api/progress`, `/api/coach`, `/api/chat`, `/api/speech` vẫn đòi đăng nhập: trang là công khai, mở ra cho khách thì người lạ ghi được vào D1 và dùng hết hạn mức AI. Đừng bỏ bước kiểm này.
- Khách: `api()` tự từ chối các đường AI, không tốn request; giao diện dùng câu soạn sẵn, nhận giọng của trình duyệt, bố mẹ chấm. Cách tính thẻ ôn ở `guest.ts` phải giống `worker/progress.ts`; `check-progress.mjs` so hai bên từng bước.
- Khi đang đăng nhập, sao và thẻ ôn được chép về máy để hết phiên (30 ngày) bé không thấy mất hết. Chiều ngược lại không có: bài làm khi chưa đăng nhập không được đưa lên tài khoản.

## Giao diện, học cách tính và phiếu cuối tuần (trang học)

- Đường dẫn dạng `#` (trang chính), `#math`, `#math/b10`, `#review`, `#sheet`, `#parents` (`learn/src/Home.tsx`). Trang môn ở `SubjectPage.tsx`, trang bài ở `Lesson.tsx`, góc bố mẹ ở `Parents.tsx`.
- Giao diện cho bé nằm trong `learn/src/kid-theme.css`, chỉ áp trong vùng có `data-kid`. Mỗi môn một màu theo `data-subject` (biến `--u`, `--u-edge`, `--u-soft`, `--u-ink`); đừng thêm màu riêng cho từng bài. Nút cho bé cao từ 56px. Tông màu theo trang admin (`admin/src/modern.css`): nền, thẻ, chữ và màu chàm thương hiệu; Toán tím, Tiếng Việt cam, Tiếng Anh xanh dương. Xanh lá chỉ dùng để báo làm đúng.
- Phòng thi Hương bỏ `data-kid` khi đang làm bài (`onFull` trong `HuongExam.tsx`) để giữ giao diện giống trang thi thật.
- Toán "học trước rồi làm": 27 mẹo ở `subjects/math/methods.ts` (`METHODS`), mỗi mẹo có câu vần, đồ cần chuẩn bị, các bước có hình, lời cho bố mẹ và trò chơi ở nhà. Bài trong sách gắn mẹo bằng `learn: ['ban-10', …]`; mã phải có trong `METHODS`. Làm sai phép tính thì nút "Xem cách làm" lấy các bước từ `howTo()`.
- Cộng, trừ có nhớ trong phạm vi 20 là phần "Học thêm" (chương trình lớp 1 chỉ có không nhớ); trong phạm vi 100 chỉ ra phép không nhớ.
- Hình dạy (khung 10, tia số, tách số, bó chục, đặt tính, bảng 100, sơ đồ thanh) ở `engine/Figures.tsx`.
- Phiếu cuối tuần và tạo đề (`SheetPage.tsx`, `sheet.ts`, `engine/Paper.tsx`): chọn câu và in ngay trên trình duyệt bằng `window.print()`, không gọi Worker. `onPaper()` loại câu phải nghe mới làm được; thêm dạng câu mới thì thêm cách in vào `PaperQ`. Phiếu luôn nền trắng, khổ A4, đáp án ở trang riêng.

## Đề luyện thi Hương, Trạng Nguyên Tiếng Việt (trang học)

- 5 đề ở `learn/src/subjects/vi/huong.ts`, phòng thi ở `HuongExam.tsx`: 30 câu, 30 phút, 300 điểm, 5 câu mỗi trang, nộp bài mới chấm, hết giờ tự nộp. Đề là nội dung tĩnh, không gọi AI để ra đề hay chấm.
- Mọi câu tự soạn theo cấu trúc được công bố, không chép đề của Ban Tổ chức hay đề trên mạng. Chỉ dùng âm, vần đã học tới bài 83.
- Khóa ôn tập là `vi:huong-<đề>:<số câu>`: sửa câu thì giữ nguyên vị trí. Chỉ câu sai vào "Ôn bài cũ".
- Độ khó theo đề thật: đáp án sai phải cùng vần hoặc gần giống đáp án đúng; tìm vần và tìm lỗi chính tả trong cả câu văn; câu xếp bảng chữ cái chỉ hiện hình. KHÔNG đặt hình cạnh chữ của đáp án (bé nhìn hình là chọn được, khỏi đọc); `check.ts` chặn việc này.
- Phòng thi bố trí giống trang thi thật để bé quen (khung câu hỏi trắng, cột đồng hồ, số câu và nút Nộp bài bên phải, khay xếp thứ tự xanh nhạt), chiếm cả trang và luôn nền sáng. Không dùng logo, linh vật hay hoa văn của Ban Tổ chức.
- Kéo thả và nối ô (`useDrag` trong `engine/Answer.tsx`) dùng Pointer Events, chạy cả chuột lẫn cảm ứng; chạm lần lượt và bàn phím vẫn phải dùng được. Ô kéo được có `touch-action: none`.
- Tranh minh họa tự dựng ở `engine/Art.tsx` (nền SVG và biểu tượng emoji), viết trong đề dạng `art: 'nền: vật x y cỡ, …'`. Không lấy tranh của đề thật. Chỉ dùng emoji từ bản 13 trở xuống để máy tính bảng cũ hiện được; tranh không được trái nội dung hay làm lộ đáp án.
- Ô trả lời của mọi dạng câu (xếp thứ tự, điền, chọn nhiều, ghép cặp, xếp nhóm, chọn từ) nằm chung ở `learn/src/engine/Answer.tsx`. Thêm dạng mới thì thêm phép chấm ở đó và phép kiểm trong `huongCheck` (`vi/check.ts`).

## Link rút gọn (songanh.ap.vn/s/<mã>)

- Người lớn tạo/xóa ở trang Tài liệu của admin (`admin/worker/short.ts` › `shortApi`, bảng `short_links`, migration 0009). Mọi người lớn trong nhà thấy chung danh sách.
- Chuyển hướng công khai do Worker trang học làm (`resolveShort`, `run_worker_first` có `/s/*`): 302 tới link dài, chỉ ĐỌC D1 theo khóa chính, KHÔNG ghi gì (không đếm lượt bấm, để bị dội cũng không cạn hạn mức ghi D1). Mã sai định dạng bị từ chối trước khi đụng D1.
- Đích chỉ nhận http/https, không chứa tên đăng nhập hay mật khẩu, không trỏ về chính trang rút gọn; tối đa 500 link. Đây là link công khai: ai có mã đều mở được, đừng đưa vào đây thứ cần bí mật.
- Biến `SHORT_BASE` trong `admin/wrangler.toml` là địa chỉ gốc hiện cho người dùng.

## Kho file (files.songanh.ap.vn)

- Dành cho file cần in: người lớn tải lên, mở ra in ở máy khác, hoặc gửi link cho nơi in. Chỉ người lớn đăng nhập (chung tài khoản với admin) dùng được; trẻ em và tài khoản cần đổi mật khẩu bị chặn.
- Nội dung file nằm ở Workers KV (binding `BLOBS`), chia mảnh 10 MB, khóa `f/<id>/<n>`. D1 giữ danh sách: `tray_files`, `tray_shares` (migration 0010; bảng `files` cũ của admin là đính kèm ghi chú, đừng nhầm). Mỗi file tối đa 100 MB, tổng 900 MB, tối đa 300 file: KV Free chỉ có 1 GB và 1.000 lần ghi mỗi ngày. Muốn nhiều chỗ hơn thì phải đổi sang R2 (cần thẻ, hiện bị cấm); chỗ lưu nằm sau `files/worker/serve.ts` và `files.ts` nên chỉ phải sửa hai nơi đó.
- Tải lên: `POST /api/files` → `PUT /api/files/<id>/c/<n>` từng mảnh → `POST /api/files/<id>/done`. File chưa đủ mảnh quá 1 ngày bị dọn khi có người tạo file mới; link chia sẻ hết hạn cũng dọn lúc đó (không có cron riêng).
- Link chia sẻ `/f/<mã 24 ký tự>` công khai, có hạn 1/7/30 ngày hoặc không hết hạn, thu hồi được. Đường này chỉ ĐỌC D1 và KV, không ghi, không đếm lượt tải. Mã sai định dạng bị từ chối trước khi đụng D1.
- An toàn: loại file suy từ đuôi, chỉ PDF, ảnh, văn bản thường, mp3, mp4 được mở thẳng; HTML, SVG, JS… luôn bị bắt tải xuống (`attachment`) vì file được phục vụ cùng tên miền với cookie đăng nhập. Đã đặt `nosniff`. Không nới danh sách `INLINE` trong `files/worker/names.ts` nếu chưa nghĩ kỹ.
- KV nhất quán muộn: file vừa tải lên có thể báo 503 "đang đồng bộ" ở vài giây đầu; giao diện chỉ cần thử lại.
- Link rút gọn quản lý được cả ở trang này (dùng chung `shortApi` và bảng `short_links` với admin); mã rút gọn vẫn mở được ở `songanh.ap.vn/s/<mã>` và `files.songanh.ap.vn/s/<mã>`. Thu hồi link chia sẻ hay xóa file thì link rút gọn trỏ vào nó cũng bị xóa.
- Cần làm trước khi deploy: tạo KV (`cd files && npx wrangler kv namespace create songanh-files`) và dán id vào `files/wrangler.toml` (đang là `DAN_ID_KV_VAO_DAY`); áp migration 0010; deploy Worker `songanh-files`. Sau đó trên dashboard thêm rule giới hạn tốc độ cho `files.songanh.ap.vn/f/*` và `/api/*`.
- Chạy thử: `cd files && npm run local` (cổng 8797, KV giả trong bộ nhớ; `LOCAL_DB` dùng chung file SQLite với admin; `/__kv` xem và làm mất mảnh để thử lỗi).

## Giấy tờ có hạn, nhắc mưa, sao lưu (admin)

- Giấy tờ có hạn (`admin/worker/papers.ts`, bảng `papers`, migration 0011): người lớn dùng chung, quản lý ở tab Giấy tờ của trang Tài liệu. Thẻ Hôm nay hiện giấy tờ còn ≤ 30 ngày hoặc đã hết hạn; bản tin sáng chỉ nhắc ở mốc còn 30, 7, 1, 0 ngày, đã hết hạn thì nhắc sáng thứ Hai. Không lưu số giấy tờ.
- Nhắc mưa: bản tin sáng có dòng "có thể mưa khoảng …" (`rainWindows` trong `glance.ts`, từ 6h tới 21h, khả năng mưa ≥ 50%); có mưa thì bản tin vẫn gửi dù không có việc gì khác.
- Sao lưu (`admin/worker/backup.ts`): file SQL (INSERT OR REPLACE, bảng cha trước bảng con) khôi phục được vào D1 mới đã áp migration. Quản trị viên tải ở Cài đặt › Sao lưu dữ liệu, hoặc bật nhận qua email tối Chủ nhật (ghép vào cron tuần, không thêm cron). Không gồm phiên đăng nhập, bộ nhớ tạm, nhật ký học, sổ AI và nội dung file (`file_chunks`, KV của Kho file); bản đầy đủ vẫn là `wrangler d1 export`. Thêm bảng mới thì tự có trong bản sao lưu; bảng chỉ là dữ liệu tạm thì thêm vào `SKIP`.
- Gửi email: binding `[[send_email]] name = "MAIL"` trong `admin/wrangler.toml`. Thư chỉ đi khi tên miền đã bật Email Routing và địa chỉ nhận đã được xác minh trong Email Routing (việc của chủ dự án trên dashboard).

## Bài về nhà từ tin nhắn cô giáo (admin)

- Trang đầu › Việc (không gian Gia đình, người lớn) có nút "Dán tin cô giáo": `parseHomework` (`admin/src/homework.ts`) tách tin thành từng việc bằng luật chữ, không gọi AI. Người lớn xem, sửa, bỏ chọn rồi mới thêm; việc đã có (cùng nội dung, hạn, người làm) được bỏ chọn sẵn.
- Mỗi việc là một dòng `todos` thường, ghi "Môn: nội dung" (không thêm cột); danh sách hiện môn thành nhãn. Hạn mặc định là ngày đi học kế tiếp sau ngày ghi trong tin; tin có dòng "Hạn nộp … dd/mm" thì các việc của tin đó lấy ngày này.
- Cô đổi cách viết làm tách sai thì thêm mẫu vào `admin/scripts/check-homework.mjs`, không chép tên cô, tên lớp, tên trường.

## Đọc chữ từ ảnh chụp màn hình (admin)

- `ImageText` (`admin/src/ocr.tsx`) đọc ảnh bằng Tesseract (`tesseract.js`, Apache-2.0) ngay trên trình duyệt: ảnh không gửi đi đâu, không tốn request Worker hay neuron. Bộ đọc (khoảng 5 MB) chỉ tải khi bấm chọn ảnh, từ chính trang admin, không dùng CDN. Dữ liệu chữ tiếng Việt được `vite.config.ts` chép vào `dist/ocr/`.
- Ảnh được phóng to và đổi thành chữ đen nền trắng trước khi đọc (`clean`), nhờ vậy nền tối và chữ đỏ mới đọc được.
- Dùng ở: Dán tin cô giáo (`homework.ts`), Thu chi (ảnh chuyển khoản), Lịch (thông báo, giấy mời), Giấy tờ (chỉ lấy loại và ngày hết hạn), Đi chợ, Ghi chú. Luật lấy dữ liệu ở `admin/src/fromText.ts`, kiểm bằng `scripts/check-fromtext.mjs`.
- Kết quả chỉ được điền vào ô để người dùng xem rồi mới lưu; không tự lưu. Ảnh chụp nghiêng và chữ viết tay đọc kém.
- Ảnh thật (tin của cô, ảnh ngân hàng) không commit vào repo; mẫu thử là chữ tự viết.

## Thị trường (widget TradingView)

- Tab Thu chi › Thị trường (`admin/src/pages/Market.tsx`, chỉ người lớn): 4 ô giá nhỏ (`mini-symbol-overview`) và một biểu đồ có tab (`symbol-overview`). Danh sách mã ở `SYMBOLS` (mã TradingView, ví dụ `OANDA:XAUUSD`, `FX_IDC:EURVND`).
- Widget miễn phí, trình duyệt tải thẳng từ TradingView: không tốn request Worker, không cần API key. TradingView không có API dữ liệu miễn phí; đừng lấy giá từ đây cho Worker (cào dữ liệu trái điều khoản).
- Nhúng thẳng iframe `https://www.tradingview-widget.com/embed-widget/<tên>/?locale=vi_VN#<JSON>`, KHÔNG chạy script `embed-widget-*.js` của TradingView trong trang admin (script lạ cùng tên miền với phiên đăng nhập). Nếu TradingView đổi địa chỉ iframe thì widget trắng: mở trang mẫu dùng script chính thức, xem `src` của iframe nó tạo rồi sửa `tvSrc`.
- Widget TradingView KHÔNG hiện được mã sàn HOSE (ETF, cổ phiếu, chỉ số VN30 đều báo "Quyền bị từ chối"). ETF VN30 (`E1VFVN30`) nên lấy giá ở Worker: `GET /api/market` (người lớn). Nguồn chính là bảng giá công khai của VPS (`bgapidatafeed.vps.com.vn/getliststockdata/<mã,mã>`: giá khớp, tham chiếu, trần, sàn; giá theo nghìn đồng); VPS lỗi, thiếu mã hay giá ngoài trần/sàn thì sang API biểu đồ công khai của DNSE (`services.entrade.com.vn/chart-api/v2/ohlcs/stock`, giá đóng cửa phiên gần nhất so với phiên trước). Lưu tạm `ext_cache` gần 5 phút trong giờ giao dịch, sáng trước 9:00 lưu tới giờ mở cửa, còn lại 2 giờ. Giao diện là bảng "Chứng chỉ quỹ ETF" như bảng giá vàng (`VnBoard`); chưa có lệnh khớp thì hiện giá tham chiếu và "—". Mỗi mã có nút "Xem biểu đồ" (bấm mới tải) nhúng `dchart.vndirect.com.vn/?symbol=<mã>&theme=<light|dark>` và link "TradingView ↗" mở `tradingview.com/chart/?symbol=HOSE:<mã>` ở tab mới. Trang dchart là biểu đồ của VNDIRECT (dùng thư viện TradingView), không phải widget công bố chính thức, chưa thấy điều khoản cho phép hay cấm nhúng; chủ dự án đồng ý dùng 12/2026. VNDIRECT chặn thì khung trắng, chỉ còn link. Không nhúng được TradingView vì thử lại 12/2026, widget mini và advanced-chart vẫn chặn mã HOSE, còn trang chart cấm nhúng iframe (`frame-ancestors 'none'`). Thêm mã HOSE khác: sửa `VN_STOCKS` trong `admin/worker/glance.ts`. Hai nguồn này không chính thức như các nguồn giá vàng, tỷ giá khác: cả hai hỏng thì dùng bản lưu cũ hoặc báo "Chưa lấy được giá ETF", các ô TradingView vẫn chạy.
- iframe đặt `color-scheme: normal` (nếu không, giao diện tối làm nền iframe trắng đục); đổi sáng/tối thì tạo lại iframe. Giữ dòng ghi nguồn TradingView.

## Biểu đồ EUR VietinBank và tự làm mới giá (admin)

- `FxChart.tsx` vẽ bằng `lightweight-charts` của TradingView (Apache-2.0, giữ logo ghi nguồn), tải lười; hiện ở Thu chi › Thị trường và trong chi tiết ô EUR/VND ở trang đầu.
- Dữ liệu: `GET /api/fx/eur` (`worker/fxchart.ts`, người lớn), lưu một dòng `ext_cache` khóa `fxeur` (không cần migration). Giá đang áp dụng đọc từ HTML trang tỷ giá VietinBank; nến ngày từ 05/2023 và các mốc trong ngày (khoảng 30 phút một lần) gọi Server Action của chính trang đó, mỗi lượt tối đa 20 mốc. `robots.txt` của họ cho phép trang này, chỉ cấm `/api`, `/admin`, `/draft`.
- Nến ngày của VietinBank chỉ tính 08:00–22:00; nến hôm nay ghép theo đúng khung đó.
- Mã Server Action (`ACTION`) đổi khi VietinBank dựng lại web: biểu đồ vẫn hiện phần đã lưu kèm dòng "Chưa lấy được hết giá mới". Lấy mã mới: mở trang tỷ giá, tab Network, đổi ngày hay mở "Biểu đồ tỷ giá", xem header `Next-Action` của các request POST; hoặc tìm `createServerReference` trong file `/_next/static/chunks/*.js` có chữ `exchange_rate_chart`.
- Biểu đồ vàng nhẫn DOJI (đồng/chỉ) dùng chung `FxChart` (`item="doji"`), hiện ở Thu chi › Thị trường và trong chi tiết ô DOJI ở trang đầu. `GET /api/fx/doji` chỉ đọc giá app tự lưu: `recordDoji` (`worker/glance.ts`) ghi mỗi lần lấy được bảng giá Báo Mới (có người mở trang, hoặc bản tin sáng) vào `ext_daily` (`doji_buy`, `doji_sell` là giá chốt, thêm `_open`, `_high`, `_low`) và các mốc 3 ngày gần nhất vào `ext_cache` khóa `doji_points`. Không cần migration. Trước 31/12/2026 chỉ có giá bán chốt ngày, từ 11/12/2026.
- Không lấy giá DOJI cũ từ nơi khác (đã xem 12/2026): API biểu đồ của banggia.doji.vn trả dữ liệu mã hóa, đừng giải mã; điều khoản Simplize cấm sao chép khi chưa có đồng ý bằng văn bản; giavang.org chỉ có lịch sử SJC.
- Giá tự làm mới: tỷ giá, vàng, ETF lưu tạm gần 5 phút; vừa mở hay tải lại trang (`?fresh=1`) thì không cũ quá 1 phút.

## Lịch âm, bản đồ Windy, mã QR nhận tiền (admin)

- Lịch âm (`admin/src/lunar.ts`, dùng chung cho giao diện và Worker): thuật toán thiên văn của Hồ Ngọc Đức, múi giờ +7, tính tại chỗ, không gọi nguồn ngoài. Lịch Việt Nam khác Trung Quốc ở vài năm (Tết 1985, 2007, 2030); đừng thay bằng `Intl` lịch `chinese` (múi +8). Cách kiểm: chạy cùng hàm với múi +8 so từng ngày với `Intl` (chỉ lệch ở vài tháng có sóc sát nửa đêm, nơi ICU tính khác), cộng danh sách ngày Tết Việt Nam đã biết.
  - Trang Lịch: ô ngày có ngày âm (mùng 1, rằm màu cam; lễ tết màu đỏ), lễ tết hiện trong danh sách như mục "Âm lịch" (tự tính, không lưu). Danh sách lễ ở `FEASTS`.
  - Kiểu lặp `lunar` ("Hằng năm (âm lịch)") cho ngày giỗ, sinh nhật âm: `occurrences()` ở giao diện, `occursOn()` ở bản tin, link iCal ghi từng lần (1 năm trước tới 5 năm sau, UID `event-<id>-<ngày>`) vì RRULE không diễn tả được. Ngày 30 mà năm đó tháng thiếu thì lấy 29; gốc ở tháng nhuận thì các năm sau theo tháng thường.
  - Trang chủ, thẻ Hôm nay, tiêu đề bản tin sáng có ngày âm; hôm nay hoặc ngày mai là lễ, mùng 1, rằm thì bản tin có mục "Âm lịch" và vẫn gửi dù không có việc gì khác.
  - Lịch nghỉ lễ đã công bố (nghỉ bù đổi theo năm, không tính được) chép tay ở `DAYS_OFF`; mỗi năm thêm một dòng, sửa số ngày trong `scripts/check-holidays.mjs`. Trang Lịch › Ngày lễ › "Chọn lịch nghỉ <năm>" nhập thành sự kiện cả ngày, không lặp, không nhắc.
  - Trang đầu có thẻ đếm ngược Tết (`tetCountdown`), hiện từ 100 ngày trước và trong ba ngày Tết.
- Bản đồ Windy (trong chi tiết thời tiết, `WindyMap` ở `Glance.tsx`): iframe `embed.windy.com/embed2.html`, chỉ tải khi bấm "Bản đồ mưa" hoặc "Gió, bão". Điều khoản Windy (account.windy.com/agreements/windy-terms-of-use): widget nhúng miễn phí cho cá nhân, phải giữ logo Windy, không sửa widget, không dùng cho trang thương mại. Không dùng lớp radar (điều khoản loại trừ ảnh radar). iframe đặt `color-scheme: normal`.
- Mã QR nhận tiền (Thu chi › Sổ › "Mã QR nhận tiền", `QrPay.tsx`): chuỗi VietQR (EMVCo của Napas, CRC16-CCITT) tạo ở trình duyệt bằng `vietQrPayload` (`admin/src/vietqr.ts`), vẽ bằng thư viện `qrcode-generator` (MIT); không gọi dịch vụ ngoài. Đã đối chiếu trùng từng ký tự với ảnh của img.vietqr.io. Danh sách ngân hàng (`admin/src/banks.ts`) chép một lần từ api.vietqr.io/v2/banks; ngân hàng mới thì chép lại file này. Tài khoản nhận (tối đa 5, chỉ ngân hàng, số tài khoản, tên, tên gợi nhớ) lưu chung cho người lớn ở bảng `settings` khóa `qr_accounts` qua `GET/PUT /api/qr-accounts` (`admin/worker/qr.ts`). Mã luôn đen trên nền trắng để quét được ở giao diện tối.

## Chống cạn 100.000 request Worker mỗi ngày

Hạn mức này tính chung cả tài khoản; cạn thì `/api/*` của admin lỗi tới 7 giờ sáng hôm sau.

- Thứ gì phục vụ được như file tĩnh thì phải là file tĩnh: nội dung bài học, bài đọc, cẩm nang bố mẹ đều nằm trong gói giao diện, không gọi API. Trang học chỉ gọi Worker khi đăng nhập, tải/lưu tiến độ (mỗi bài một lần khi kết thúc), nghe giọng, lời cô và chuyển hướng link rút gọn `/s/*`; không thêm polling.
- Đường Worker không cần đăng nhập phải rẻ: từ chối trước khi đụng D1, không ghi D1 cho request chưa xác thực (trừ bộ đếm đăng nhập sai).
- Polling định kỳ ở giao diện chỉ dành cho giá ở admin (chủ dự án yêu cầu 12/2026): `useAutoRefresh` (`admin/src/auto.ts`), 5 phút một lượt, chỉ khi tab đang hiện. Không thêm polling cho việc khác; không thêm cron khi chưa cần.
- Bảng sinh dữ liệu từ request công khai (như `login_fails`) phải được dọn trong cron sáng (`scheduled` ở `admin/worker/digest.ts`).
- Lớp chặn ở rìa Cloudflare (WAF) do chủ dự án bật trên dashboard: thử thách ngoài Việt Nam cho host admin và host trang học, giới hạn tốc độ `/api/*` (và `/s/*` của host trang học, `/f/*` và `/s/*` của host Kho file) theo IP, Bot Fight Mode. Khi nghi bị dội: bật Under Attack Mode, xem Workers → Metrics.

## Quy tắc khác

- Ảnh và PDF của trường (đề cương học) để trong `learn/private/` (đã gitignore), chép vào `dist/img/` lúc build (`learn/scripts/copy-private.mjs`). Không đưa vào `public/` hay GitHub (repo công khai). Trang học không cần đăng nhập và `dist/img/` là file tĩnh nên ai biết địa chỉ cũng mở được; không thêm các ảnh khác của trường vào đây nếu chưa hỏi.
- Tên trường của bé và tài liệu của trường (đề cương, `K1_ND ôn tập…pdf`) là riêng tư: không viết vào code, bình luận, commit hay tài liệu trong repo công khai.
- Sách giáo khoa (các file `sach-giao-khoa-*.pdf` để ở thư mục ngoài repo) có bản quyền: không commit, không chép văn bản bài đọc. Chỉ dùng danh sách bài, vần và tên chủ đề làm khung; bài đọc, câu ví dụ, câu hỏi đều tự viết (`learn/src/subjects/vi/words.ts`, `hk2.ts`, `en/data2.ts`…).
- Nội dung học sinh gen tự động phải qua `cd learn && node scripts/check-content.mjs` (500 đề mỗi bộ sinh: một đáp án đúng, đúng phạm vi số, tiếng Việt chỉ dùng âm vần đã học tới bài đó, ngữ pháp tiếng Anh ghép chuỗi). Thêm bộ sinh đề mới thì thêm vào kiểm này.
- Không đăng nhập vào bản chạy thật, không gõ mật khẩu hay token thật. Thông tin đăng nhập thử tạo trong `admin/.local/` (gitignore).
- Chạy thử trên máy: `cd admin && npm run local` (D1 giả bằng SQLite, có `/__mails`, `/__cron?c=<cron>` và `/__ai` để đổi chế độ AI giả). Trang học: `cd learn && npm run local` (cổng 8789; cần `npm run build` trước, dùng chung file SQLite với admin qua `LOCAL_DB`; `/__ai?mode=ok|wrong|fail|bad&llm=…&say=…` điều khiển Workers AI giả).
- Chỉ deploy (`wrangler deploy`, `wrangler d1 migrations apply --remote`) khi chủ dự án bảo deploy. Làm xong và kiểm thử trên máy hết các chức năng rồi deploy một lần.
- Trước khi deploy: `npm run lint` và `npm run build` sạch ở `admin/`, `learn/` và `files/`, `node scripts/check-content.mjs` và `node scripts/check-progress.mjs` ở `learn/`, `node scripts/check-backup.mjs`, `node scripts/check-holidays.mjs`, `node scripts/check-homework.mjs`, `node scripts/check-fromtext.mjs` và `node scripts/check-doji.mjs` ở `admin/` đạt, sao lưu D1 (`wrangler d1 export`), rồi áp migration trước khi deploy Worker mới (admin trước, rồi trang học, rồi Kho file).
