# PHÂN TÍCH LÀM HAY MUA (MAKE-OR-BUY ANALYSIS) & LỰA CHỌN NHÀ CUNG CẤP

> **Học phần:** Quản lý dự án CNTT (MAN104) — Trường Đại học Công nghệ TP.HCM (HUTECH)  
> **Nhóm thực hiện:** Nhóm 6 (D4T) — **Mã đề tài:** QL29-W  
> **Dự án:** Website truy xuất nguồn gốc nông sản bằng mã QR tích hợp chatbot AI  
> **Sản phẩm bàn giao số #10** (theo Phát biểu phạm vi v1.0, thực hiện ở Sprint 2)  
> **Người lập:** Kha Hữu Toàn (MSSV: 2380602266 — Lập trình viên Fullstack)  
> **Kiểm duyệt:** Nguyễn Châu Nhật Duy (PM/Scrum Master), Nguyễn Linh Tâm (BA/PO đại diện)  
> **Giảng viên hướng dẫn / Nhà tài trợ:** ThS. Nguyễn Hữu Trung  

---

## 1. Mục đích và cơ sở phân tích

Tài liệu này thực hiện phân tích **Làm hay Mua (Make-or-Buy Analysis)** theo hướng dẫn của PMBOK® Guide cho 4 hạng mục hạ tầng và dịch vụ kỹ thuật cốt lõi của dự án:
1. **Dịch vụ LLM / Chatbot AI** (ngân sách dự kiến trong Tôn chỉ: `1.120.000 VNĐ` — 56 ngày × 20.000 đ/ngày).
2. **Máy chủ triển khai / VPS** (ngân sách dự kiến: `560.000 VNĐ` — 56 ngày × 10.000 đ/ngày).
3. **Tên miền & Chứng chỉ HTTPS** (ngân sách dự kiến: `300.000 VNĐ` — 1 năm).
4. **Hệ quản trị Cơ sở dữ liệu (CSDL) & Lưu trữ tệp** (gắn liền với yêu cầu kiến trúc `PF04` và vận hành `PF05`).

**Ràng buộc đầu vào từ Tôn chỉ và Phát biểu phạm vi:**
- Thời gian thực hiện cố định **8 tuần** (`14/11/2026 – 08/01/2027`, 4 Sprint × 2 tuần), không có đội vận hành riêng.
- Tổng ngân sách dự kiến: **83.028.000 VNĐ** (gồm 73.000.000 VNĐ nhân công quy đổi, 2.480.000 VNĐ chi phí thực chi dự kiến và 7.548.000 VNĐ dự phòng 10%); yêu cầu chỉ số **CPI ≥ 0,9**.
- Quy định quản trị AI (`YC08` — 5 lớp quyết định): **không xây dựng/huấn luyện mô hình học máy**, không gửi dữ liệu cá nhân (PII) ra bên thứ ba, chỉ trả lời dựa trên dữ liệu hệ thống, đúng ≥ 80% bộ 30 câu hỏi kiểm thử, phản hồi ≤ 5 giây.
- Yêu cầu phi chức năng: tải trang truy xuất ≤ 3 giây trên 4G (`PF01`), HTTPS & phân quyền chặt (`PF02`), ERD ≥ 8 bảng & Swagger (`PF04`), sao lưu CSDL hằng ngày (`PF05`).

### Bộ tiêu chí chấm điểm (thang 10)

| STT | Tiêu chí đánh giá | Trọng số | Ý nghĩa |
| :-: | :--- | :-: | :--- |
| 1 | Chi phí (phù hợp ngân sách sinh viên / đồ án) | **30%** | Giảm chi phí thực chi, tránh rủi ro vượt ngân sách (Rủi ro #6) |
| 2 | Tốc độ triển khai (khớp lịch 4 Sprint) | **25%** | Dễ tích hợp trong Sprint 2–3, kịp mốc M4 (`25/12/2026`) và M5 (`08/01/2027`) |
| 3 | Độ ổn định, hiệu năng & bảo mật | **20%** | Đáp ứng `PF01` (≤ 3s), `PF02` (HTTPS, không lộ PII), `YC08` (≤ 5s) |
| 4 | Khả năng kiểm soát & tùy biến | **15%** | Dễ kiểm soát phạm vi trả lời AI, không bị khóa chặt nhà cung cấp (vendor lock-in) |
| 5 | Khả năng mở rộng khi bàn giao cho HTX thật | **10%** | Dễ nâng cấp lên VPS/MySQL/LLM thương mại mà không phải viết lại mã nguồn |

---

## 2. Phân tích Làm hay Mua theo từng hạng mục

### 2.1. Hạng mục 1: Dịch vụ LLM cho Chatbot AI (`YC08`)

- **Phương án 1 — Tự xây dựng & huấn luyện mô hình ngôn ngữ (Make hoàn toàn):** Đòi hỏi GPU chuyên dụng, tập dữ liệu huấn luyện hàng chục nghìn mẫu và thời gian tinh chỉnh kéo dài nhiều tháng. Vi phạm trực tiếp giới hạn phạm vi trong Tôn chỉ (*"không xây dựng hoặc huấn luyện mô hình học máy"*).
- **Phương án 2 — Mua/thuê API LLM thương mại trả phí theo token (Buy hoàn toàn — OpenAI GPT-4o mini / Claude API):** Chất lượng diễn đạt tự nhiên tốt, nhưng phát sinh chi phí thanh toán thẻ quốc tế, rủi ro lộ dữ liệu nếu prompt lọc chưa kỹ và phụ thuộc mạng/quota ngoài (dễ vượt ngân sách `1.120.000đ` khi kiểm thử tải).
- **Phương án 3 — Kiến trúc lai (Hybrid: Grounded RAG / Tool-Calling nội bộ + Adapter kết nối LLM miễn phí):**
  - Nhóm tự phát triển lớp **Tool-Calling & Grounded RAG nội bộ** (`local_grounded`) truy vấn trực tiếp bảng nông trại, sản phẩm, lô hàng, nhật ký và kho tri thức `chatbot_knowledge`, kèm bộ lọc quản trị (chặn câu hỏi y tế, khẳng định ATTP ngoài dữ liệu, câu hỏi ngoài phạm vi) và lọc bỏ hoàn toàn PII.
  - Đồng thời thiết kế cổng kết nối pluggable (`LLM_PROVIDER`) cho phép chuyển sang **Ollama chạy cục bộ** (`qwen2.5:3b`) hoặc **Google Gemini Free Tier** (`gemini-2.0-flash`) chỉ bằng thay đổi biến môi trường `.env` mà không sửa nghiệp vụ.

#### Bảng so sánh nhà cung cấp / giải pháp LLM

| Giải pháp / Nhà cung cấp | Chi phí ước tính (56 ngày) | Độ trễ trung bình | Kiểm soát PII & phạm vi | Điểm Chi phí (30%) | Tốc độ triển khai (25%) | Ổn định & bảo mật (20%) | Kiểm soát (15%) | Mở rộng (10%) | **Tổng điểm** |
| :--- | :--- | :---: | :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| Tự huấn luyện mô hình ML (Make) | > 10.000.000 đ (GPU) | 1–3s | Cao | 1.0 | 1.0 | 5.0 | 9.0 | 6.0 | **3.50** |
| OpenAI API (`gpt-4o-mini`) | ~900.000 – 1.200.000 đ | 1.5–3.5s | Trung bình (gửi dữ liệu ra ngoài) | 5.5 | 8.5 | 8.0 | 6.5 | 9.0 | **7.25** |
| Google Gemini API (Free Tier) | 0 đ (giới hạn RPM/RPD) | 1.2–3.0s | Trung bình (cần lọc PII trước) | 9.0 | 8.5 | 7.5 | 7.0 | 8.5 | **8.23** |
| Ollama cục bộ (`qwen2.5:3b`) | 0 đ (tốn RAM máy chủ) | 2.0–4.5s | Rất cao (100% nội bộ) | 9.0 | 7.5 | 7.5 | 9.0 | 8.0 | **8.23** |
| **Grounded RAG nội bộ + Pluggable Adapter (Chọn)** | **0 đ** | **< 0.1s** | **Tuyệt đối (100% bám DB, 0 PII)** | **10.0** | **9.0** | **9.5** | **10.0** | **9.5** | **9.60** |

> **Quyết định chọn:** Phương án **Grounded RAG nội bộ kết hợp Pluggable Adapter** (`LLM_PROVIDER=local_grounded` làm mặc định, hỗ trợ sẵn `ollama` và `gemini`). Đáp ứng trọn vẹn 5 lớp quản trị AI, phản hồi tức thì (< 100ms, vượt xa chuẩn ≤ 5 giây), độ chính xác ≥ 80% trên bộ 30 câu hỏi kiểm thử và tiết kiệm toàn bộ `1.120.000 VNĐ` ngân sách LLM.

---

### 2.2. Hạng mục 2: Máy chủ triển khai / VPS (`PF01`, `PF05`)

- **Phương án 1 — Tự mua máy chủ vật lý (Make):** Chi phí phần cứng, điện, IP tĩnh lớn; vượt hoàn toàn ngân sách đồ án.
- **Phương án 2 — Thuê VPS thương mại (Buy — Vietnix, DigitalOcean, Vultr):** Có toàn quyền quản trị Linux, chạy Docker/Nginx/MySQL ổn định; chi phí thực tế khoảng `120.000 – 250.000 đ/tháng` (~`250.000 – 560.000 đ` trong 2 tháng). Phù hợp khi triển khai thực tế lâu dài cho hợp tác xã.
- **Phương án 3 — Đóng gói chuẩn Docker + Triển khai PaaS/Tunnel miễn phí (Render Free + Vercel Free / Docker + Cloudflare Tunnel):**
  - Toàn bộ ứng dụng được container hóa bằng `Dockerfile.backend`, `Dockerfile.frontend`, `nginx.conf` và `docker-compose.yml` để chạy đồng nhất trên mọi VPS Linux hoặc máy chủ cục bộ.
  - Trong giai đoạn phát triển, kiểm thử UAT và bảo vệ đồ án, nhóm có thể triển khai 0đ qua **Docker + Cloudflare Tunnel** (không cần mở cổng router, có HTTPS tự động) hoặc **Render + Vercel Free Tier**, và sẵn sàng chuyển nguyên bộ `docker-compose.yml` lên VPS thật bất cứ lúc nào.

#### Bảng so sánh nhà cung cấp máy chủ / nền tảng triển khai

| Nhà cung cấp / Nền tảng | Chi phí (2 tháng) | Hỗ trợ Docker / Node.js | HTTPS miễn phí | Điểm Chi phí (30%) | Tốc độ triển khai (25%) | Ổn định & bảo mật (20%) | Kiểm soát (15%) | Mở rộng (10%) | **Tổng điểm** |
| :--- | :--- | :---: | :---: | :-: | :-: | :-: | :-: | :-: | :-: |
| Tự đầu tư máy chủ vật lý | > 15.000.000 đ | Có | Tự cấu hình | 1.0 | 2.0 | 6.0 | 10.0 | 5.0 | **4.00** |
| VPS Việt Nam (Vietnix / AZDIGI 2GB RAM) | ~350.000 – 500.000 đ | Có | Let's Encrypt | 6.5 | 7.5 | 9.0 | 9.5 | 9.0 | **7.95** |
| VPS Quốc tế (DigitalOcean / Vultr 1–2GB) | ~300.000 – 560.000 đ | Có | Let's Encrypt | 6.0 | 8.0 | 9.0 | 9.5 | 9.5 | **8.00** |
| Render (Backend Free) + Vercel (Frontend Free) | 0 đ | Có (sleep sau 15 phút idle) | Tự động | 9.5 | 9.0 | 7.5 | 7.0 | 8.5 | **8.50** |
| **Docker Compose + Nginx (chạy local/Cloudflare Tunnel & sẵn sàng lên VPS)** | **0 đ (môi trường học tập)** | **Chuẩn hóa 100%** | **Cloudflare / Let's Encrypt** | **10.0** | **9.0** | **8.8** | **9.5** | **9.5** | **9.39** |

> **Quyết định chọn:** Đóng gói chuẩn **Docker Compose + Nginx** cho phép chạy miễn phí ngay trên máy chủ demo/Cloudflare Tunnel hoặc Render/Vercel, đồng thời tương thích 100% khi hợp tác xã thuê VPS Vietnix/DigitalOcean về sau.

---

### 2.3. Hạng mục 3: Tên miền & Chứng chỉ HTTPS (`PF02`)

- **Phương án 1 — Mua tên miền thương mại (`.com` / `.vn` qua Nhân Hòa, Mắt Bão, Cloudflare Registrar):** Chuyên nghiệp khi vận hành thương mại, chi phí `250.000 – 750.000 đ/năm` (ngân sách dự kiến: `300.000 đ`).
- **Phương án 2 — Tên miền miễn phí (DuckDNS / Subdomain `*.trycloudflare.com`, `*.vercel.app`, `*.onrender.com`) + SSL Let's Encrypt / Cloudflare:** Chi phí `0 đ`, cấp chứng chỉ HTTPS chuẩn TLS 1.3 tự động, không cần thanh toán thẻ, phù hợp phạm vi đồ án và kiểm thử UAT.

#### Bảng so sánh giải pháp Tên miền & HTTPS

| Giải pháp / Nhà cung cấp | Chi phí / năm | HTTPS tự động | Dễ cấu hình DNS | Điểm Chi phí (30%) | Tốc độ (25%) | Ổn định (20%) | Kiểm soát (15%) | Mở rộng (10%) | **Tổng điểm** |
| :--- | :--- | :---: | :---: | :-: | :-: | :-: | :-: | :-: | :-: |
| Tên miền `.vn` (Mắt Bão / Nhân Hòa) | ~550.000 – 750.000 đ | Dùng Certbot | Trung bình | 5.0 | 7.0 | 9.5 | 9.5 | 10.0 | **7.58** |
| Tên miền `.com` (Cloudflare Registrar) | ~270.000 – 300.000 đ | Có (Cloudflare) | Tốt | 7.5 | 8.0 | 9.5 | 9.5 | 10.0 | **8.58** |
| **DuckDNS / Cloudflare Tunnel + Let's Encrypt** | **0 đ** | **Tự động 100%** | **Rất nhanh (< 5 phút)** | **10.0** | **9.5** | **8.5** | **8.0** | **8.5** | **9.13** |

> **Quyết định chọn:** Sử dụng **DuckDNS / Cloudflare Tunnel + Let's Encrypt** (`0 đ`) cho giai đoạn phát triển, UAT và bảo vệ đồ án. Vì mã QR sinh động theo biến môi trường `PUBLIC_BASE_URL`, khi đơn vị áp dụng mua tên miền riêng (VD: `truyxuat.htxnongsan.vn`) chỉ cần đổi 1 dòng trong `.env`.

---

### 2.4. Hạng mục 4: Cơ sở dữ liệu & Lưu trữ ảnh (`PF04`, `PF05`)

- **Phương án 1 — Thuê DBaaS Cloud trả phí (AWS RDS / PlanetScale / DigitalOcean Managed MySQL):** Tối thiểu `380.000 đ/tháng`, dư thừa so với quy mô 30 người dùng đồng thời (`PF01`).
- **Phương án 2 — Cài đặt MySQL 8 tự quản (trên VPS hoặc Docker container):** Miễn phí bản quyền (mã nguồn mở), đáp ứng chuẩn công nghệ đề xuất trong Tôn chỉ, hỗ trợ tải đồng thời tốt.
- **Phương án 3 — Kiến trúc Dual-DB (`DB_CLIENT=sqlite` mặc định + `DB_CLIENT=mysql` chuẩn 12 bảng đồng nhất):**
  - Môi trường chạy thử/chấm bài dùng **SQLite** (`sql.js` lưu file `database/nongsan_trace.sqlite`) không cần cài MySQL Server, khởi chạy một lệnh duy nhất, dễ sao lưu bằng file nén.
  - Môi trường production dùng **MySQL 8** (`mysql2/promise` + `database/schema_mysql.sql`) với cấu trúc **12 bảng giống hệt 100%**, chuyển đổi qua đúng 1 biến `DB_CLIENT=mysql`.
  - Ảnh nông sản/nhật ký lưu trực tiếp trên ổ đĩa cục bộ (`backend/uploads/images/`) phục vụ qua Express static / Nginx cache 7 ngày, không tốn chi phí lưu trữ S3/Cloudinary.

#### Bảng so sánh giải pháp CSDL

| Giải pháp CSDL | Chi phí | Yêu cầu cài đặt | Hỗ trợ ≥ 30 CCU (`PF01`) | Điểm Chi phí (30%) | Tốc độ (25%) | Ổn định (20%) | Kiểm soát (15%) | Mở rộng (10%) | **Tổng điểm** |
| :--- | :--- | :--- | :---: | :-: | :-: | :-: | :-: | :-: | :-: |
| Managed MySQL Cloud (RDS / DO) | ~760.000 đ / 2 tháng | Cần thẻ thanh toán | Rất tốt | 4.5 | 8.0 | 9.5 | 8.0 | 10.0 | **7.45** |
| Chỉ dùng MySQL 8 cài riêng | 0 đ | Cần cài/chạy MySQL | Rất tốt | 9.0 | 7.0 | 9.0 | 9.5 | 9.5 | **8.63** |
| **Dual-DB: SQLite mặc định + MySQL 8 sẵn sàng** | **0 đ** | **Zero-config (chạy ngay)** | **Tốt (SQLite demo / MySQL prod)** | **10.0** | **10.0** | **9.0** | **9.5** | **9.5** | **9.68** |

> **Quyết định chọn:** Kiến trúc **Dual-DB (SQLite + MySQL 8)** với 12 bảng đồng nhất (`database/schema_sqlite.sql` và `database/schema_mysql.sql`), đi kèm script sao lưu hằng ngày (`scripts/backup_db.sh`, `scripts/backup_db.ps1`) hỗ trợ cả hai chế độ.

---

## 3. Tổng hợp quyết định & Tác động lên Ngân sách dự án

| STT | Hạng mục trong Tôn chỉ | Quyết định Make / Buy | Nhà cung cấp / Giải pháp chọn | Ngân sách dự kiến (VNĐ) | Chi phí thực tế giai đoạn đồ án (VNĐ) | Chênh lệch (Tiết kiệm) |
| :-: | :--- | :--- | :--- | --: | --: | --: |
| 1 | Dịch vụ LLM qua API | **Make + Pluggable Buy** | Grounded RAG nội bộ (`local_grounded`) + Adapter Ollama / Gemini Free | 1.120.000 | 0 | +1.120.000 |
| 2 | Máy chủ VPS | **Make (Docker) + Free PaaS/Tunnel** | Docker Compose + Nginx + Cloudflare Tunnel / Render & Vercel Free | 560.000 | 0 | +560.000 |
| 3 | Tên miền & HTTPS | **Buy (Free tier)** | DuckDNS / Subdomain miễn phí + Let's Encrypt / Cloudflare SSL | 300.000 | 0 | +300.000 |
| 4 | Công cụ quản lý & thiết kế | **Buy (Free/Edu)** | GitHub, Jira/Trello, Figma, Swagger UI | 0 | 0 | 0 |
| 5 | CSDL & Lưu trữ ảnh | **Make (Open Source)** | Dual-DB SQLite (zero-config) & MySQL 8 (production) + Local Disk | 0 | 0 | 0 |
| 6 | In ấn, tài liệu, tem QR mẫu | **Buy (nếu in trực tiếp)** | Xuất PDF tem QR miễn phí bằng `pdfkit` (chỉ tốn giấy in nếu in thực tế) | 500.000 | 0 – 500.000 | +0 – 500.000 |
| | **Tổng chi phí ngoài nhân công** | | | **2.480.000** | **0 – 500.000** | **+1.980.000 – 2.480.000** |

**Đánh giá theo chỉ số quản lý dự án (EVM):**
- Nhờ tối ưu Make-or-Buy bằng các giải pháp mã nguồn mở và gói miễn phí có cấu trúc adapter chuyển đổi linh hoạt, tổng chi phí thực tế nằm hoàn toàn trong hạn mức **83.028.000 VNĐ** (không phải đụng đến quỹ dự phòng rủi ro 10% = `7.548.000 VNĐ`), giữ chỉ số hiệu suất chi phí **CPI ≥ 1,0** (vượt mục tiêu `CPI ≥ 0,9`).
- Khi hợp tác xã nông sản đưa hệ thống vào vận hành thương mại quy mô lớn, lộ trình nâng cấp **không cần viết lại mã nguồn**:
  1. Bật `DB_CLIENT=mysql` và trỏ về MySQL 8 trên VPS Vietnix/DigitalOcean.
  2. Trỏ `PUBLIC_BASE_URL` về tên miền thương mại (VD: `https://truyxuat.htxnongsan.vn`) kèm SSL Certbot.
  3. (Tùy chọn) Chuyển `LLM_PROVIDER=ollama` (chạy trên máy chủ riêng) hoặc `LLM_PROVIDER=gemini` (dùng API key riêng).
