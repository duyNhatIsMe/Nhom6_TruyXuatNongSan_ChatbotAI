# Website Truy Xuất Nguồn Gốc Nông Sản Bằng Mã QR Tích Hợp Chatbot AI

> **Học phần:** Quản lý dự án CNTT (MAN104) — Trường Đại học Công nghệ TP.HCM (HUTECH)  
> **Nhóm thực hiện:** Nhóm 6 (D4T) — **Mã đề tài:** `QL29-W`  
> **Giảng viên hướng dẫn / Nhà tài trợ:** ThS. Nguyễn Hữu Trung  
> **Thời gian thực hiện:** `14/11/2026 – 08/01/2027` (8 tuần — 4 Sprint theo Agile/Scrum)  
> **Ngân sách kế hoạch (Tôn chỉ):** `83.028.000 VNĐ` (đã gồm 10% dự phòng)

---

## 1. Giới thiệu dự án

Hệ thống giúp các **nhà sản xuất / hợp tác xã nông sản** số hóa toàn bộ hồ sơ nông trại, danh mục nông sản, lô hàng và nhật ký canh tác theo 6 giai đoạn (*Gieo trồng → Chăm sóc → Thu hoạch → Sơ chế → Vận chuyển → Phân phối*), đồng thời sinh tem mã QR định danh riêng cho từng lô.

**Người tiêu dùng** chỉ cần dùng camera điện thoại quét mã QR trên bao bì để xem trọn bộ hành trình nông sản trong vòng 1 phút mà **không cần đăng nhập**, chuyển đổi giao diện Việt/Anh, gửi báo cáo nghi vấn nếu phát hiện bất thường và hỏi đáp trực tiếp với **Trợ lý Chatbot AI** bám sát dữ liệu thực tế của lô đang xem.

---

## 2. Thành viên Nhóm 6 (D4T) & Phân công vai trò

| STT | Họ và tên | MSSV | Vai trò | Trách nhiệm chính |
| :-: | :--- | :---: | :--- | :--- |
| 1 | **Nguyễn Châu Nhật Duy** | `2380600347` | PM / Scrum Master / Tester | Lập kế hoạch, điều phối Scrum, theo dõi tiến độ/chi phí/rủi ro, kiểm thử & UAT |
| 2 | **Nguyễn Linh Tâm** | `2380601980` | BA / Product Owner đại diện | Khảo sát nghiệp vụ, viết SOW/Scope/User Story, quản lý Product Backlog, nghiệm thu |
| 3 | **Nguyễn Văn Tiến** | `2380602239` | UI/UX Designer | Thiết kế wireframe/mockup Figma, chuẩn hóa trải nghiệm mobile-first & tem QR mẫu |
| 4 | **Kha Hữu Toàn** | `2380602266` | **Lập trình viên Fullstack** | Thiết kế CSDL (12 bảng), xây dựng REST API & Swagger, nghiệp vụ truy xuất & khóa nhật ký, sinh/in QR (PNG/PDF), tích hợp Chatbot AI, báo cáo Excel, phân tích Làm hay Mua & triển khai hệ thống |
| 5 | **Nguyễn Quốc Toàn** | `2380602274` | Lập trình viên Frontend | Xây dựng giao diện ReactJS (trang công khai, trang truy xuất, quản trị, khung chat), kết nối API |

### Các mốc bàn giao chính (Milestones)

| Mốc | Ngày | Nội dung & Sản phẩm chính |
| :-: | :---: | :--- |
| **M1** | `14/11/2026` | Khởi động dự án, thông qua Tôn chỉ dự án & Product Backlog ban đầu |
| **M2** | `27/11/2026` | Kết thúc Sprint 1: SOW, Phát biểu phạm vi, WBS, Baseline, Thiết kế CSDL & Wireframe |
| **M3** | `11/12/2026` | Kết thúc Sprint 2 (v0.1): Tài khoản, phân quyền 3 vai trò, quản lý nông trại/sản phẩm/lô hàng/nhật ký |
| **M4** | `25/12/2026` | Kết thúc Sprint 3 (v0.2): Sinh & in mã QR, trang truy xuất công khai, tra cứu, Chatbot AI |
| — | `31/12/2026` | Bản `v1.0-rc` đủ YC01–YC08 chạy kiểm thử chấp nhận (UAT) |
| **M5** | `08/01/2027` | Nghiệm thu và bàn giao `v1.0`: Mã nguồn, tài liệu kỹ thuật, kết quả UAT, video demo & báo cáo |

---

## 3. Tính năng hoàn thiện (YC01 – YC10 & PF01 – PF05)

- **YC01 — Tài khoản & Phân quyền 3 vai trò:** Đăng ký, đăng nhập (JWT + bcryptjs), quên/đặt lại mật khẩu, quản lý người dùng (`ADMIN`, `PRODUCER`, `CONSUMER`), kiểm soát quyền sở hữu dữ liệu chặt chẽ.
- **YC02 — Quản lý Nông trại & Sản phẩm:** Full CRUD kèm upload ảnh thật (`multer`, kiểm tra MIME & giới hạn 5MB), hướng dẫn bảo quản và sử dụng.
- **YC03 — Lô hàng & Nhật ký 6 giai đoạn:** Tự sinh mã truy xuất ngẫu nhiên khó đoán (`D4T-XXXX-XXXXXXXX`). Hỗ trợ **Chốt nhật ký** — sau khi chốt, Nhà sản xuất không thể sửa/xóa; chỉ Quản trị viên mới được chỉnh sửa kèm **lý do bắt buộc** và tự động lưu lịch sử trước/sau (`log_edit_history`).
- **YC04 — Sinh và In mã QR:** Xem trước tem nhãn, tải ảnh **PNG**, tải tem **PDF** (`pdfkit`) và hỗ trợ in trực tiếp (`@media print`).
- **YC05 & YC06 — Trang truy xuất công khai & Tra cứu:** Không cần đăng nhập, mobile-first, hiển thị dòng thời gian 6 giai đoạn + xem ảnh lớn, chống spam ghi nhận lượt quét QR (cooldown 60s/IP/lô), tra cứu theo mã lô / sản phẩm / nông trại / tỉnh / danh mục.
- **YC07 — Báo cáo thống kê & Xuất Excel:** Biểu đồ lượt quét theo ngày/tuần/tháng, top sản phẩm, phân bố trạng thái lô, xuất báo cáo `.xlsx` nhiều sheet (`exceljs`).
- **YC08 — Chatbot AI có quản trị:** Tự nhận ngữ cảnh `traceCode` đang xem, truy vấn dữ liệu hệ thống theo cơ chế Tool-Calling / Grounded RAG, không lộ PII, từ chối tư vấn y tế/khẳng định ATTP ngoài dữ liệu, ghi đầy đủ `chatbot_logs`, công tắc Bật/Tắt khẩn cấp và CRUD kho tri thức cho Admin.
- **YC09 — Báo cáo nghi vấn lô hàng:** Người tiêu dùng gửi phản ánh bất thường; Nhà sản xuất và Admin tiếp nhận, cập nhật trạng thái xử lý.
- **YC10 — Trang truy xuất song ngữ:** Chuyển đổi nhanh Tiếng Việt / Tiếng Anh (`VI / EN`) trên trang `/trace/:traceCode`.
- **PF01 – PF05:** Kiến trúc tách lớp Frontend – REST API (Swagger `/api-docs`) – Backend – CSDL **12 bảng** (hỗ trợ cả SQLite và MySQL 8), Docker + Nginx sẵn sàng HTTPS và script sao lưu CSDL hằng ngày.

---

## 4. Kiến trúc hệ thống & Cấu trúc thư mục

```mermaid
flowchart TB
    Browser["Trình duyệt Web / Điện thoại quét QR"] -->|"HTTP/HTTPS"| FE["Frontend: ReactJS + Vite + TailwindCSS\n(Nginx Reverse Proxy khi deploy)"]
    FE -->|"/api/*, /uploads/*, /api-docs"| BE["Backend: Node.js + Express REST API\n(JWT Auth, RBAC, Multer, QR/PDF, ExcelJS, Swagger)"]
    BE --> AI["Chatbot AI Service\n(Grounded RAG + Pluggable Ollama/Gemini Adapter)"]
    BE --> DB["Dual-DB Layer (12 bảng)\nSQLite (mặc định) / MySQL 8 (production)"]
    BE --> FS["Lưu trữ ảnh cục bộ\nbackend/uploads/images/"]
    AI --> DB
```

```text
nongsan-trace-d4t/
├── backend/                     # Node.js + Express REST API (cổng 4000)
│   ├── src/                     # config/, controllers/, middlewares/, routes/, services/, utils/
│   ├── scripts/                 # benchmark_chatbot.js (kiểm thử 30 câu hỏi chatbot)
│   ├── tests/                   # api.test.js (kiểm thử tự động CRUD, RBAC, QR, Excel, AI)
│   └── uploads/images/          # Ảnh thật nông trại, nông sản và 6 giai đoạn canh tác
├── frontend/                    # ReactJS + Vite + TailwindCSS + Recharts (cổng 5173)
│   └── src/                     # api/, components/, context/, pages/, utils/
├── database/                    # schema_mysql.sql, schema_sqlite.sql (12 bảng), seed_data.json
├── deploy/                      # Dockerfile.backend, Dockerfile.frontend, nginx.conf
├── scripts/                     # backup_db.sh (Linux/cron), backup_db.ps1 (Windows Task Scheduler)
├── docs/                        # Tài liệu ERD, cài đặt, sử dụng, Làm hay Mua, 30 câu hỏi chatbot
├── docker-compose.yml           # Triển khai Fullstack (+ profile mysql tùy chọn)
└── README.md
```

---

## 5. Hướng dẫn chạy nhanh (Quick Start)

### Cách 1: Chạy trực tiếp trên máy (Node.js ≥ 20, mặc định SQLite không cần cài MySQL)

**Terminal 1 — Backend:**
```bash
cd backend
cp .env.example .env       # PowerShell: Copy-Item .env.example .env
npm install
npm run seed               # Khởi tạo 12 bảng & nạp 36 lô hàng, 168 nhật ký mẫu
npm run dev
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm install
npm run dev
```

- **Website:** `http://localhost:5173`
- **Swagger API Docs:** `http://localhost:4000/api-docs` (hoặc `http://localhost:5173/api-docs`)

### Cách 2: Chạy bằng Docker Compose (chuẩn Production với Nginx)

```bash
docker compose up -d --build
```
- **Website:** `http://localhost:8080`
- **Swagger API Docs:** `http://localhost:8080/api-docs`
- *(Chạy kèm MySQL 8 thật: `DB_CLIENT=mysql MYSQL_HOST=mysql docker compose --profile mysql up -d --build`)*

### Chạy kiểm thử tự động & Benchmark Chatbot

```bash
cd backend
npm test                   # Chạy bộ test tự động toàn bộ API & phân quyền
npm run benchmark:chatbot  # Chạy bộ 30 câu hỏi kiểm thử Chatbot AI
```

---

## 6. Tài khoản Demo & Mã lô truy xuất mẫu

| Vai trò | Tài khoản | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Quản trị viên (`ADMIN`)** | `admin` | `123` | Toàn quyền hệ thống, sửa nhật ký đã chốt, quản trị AI |
| **Nhà sản xuất 1 (`PRODUCER`)** | `producer1` | `123` | HTX Nông Sản Xanh Đồng Tháp & Bình Thuận |
| **Nhà sản xuất 2 (`PRODUCER`)** | `producer2` | `123` | Nông Trại Cao Nguyên Đà Lạt & Đắk Lắk |
| **Người tiêu dùng (`CONSUMER`)** | `user` | `123` | Theo dõi báo cáo nghi vấn & hồ sơ cá nhân |

**Một số mã lô mẫu để truy xuất nhanh** (mở `/trace/<mã-lô>`):
- `D4T-XHL-8F3K9M2P` — Xoài Cát Hòa Lộc Cao Lãnh (Đồng Tháp)
- `D4T-GAO-7N2R5V8W` — Gạo Thơm ST25 Đồng Tháp
- `D4T-TLB-4P9X6C1Q` — Thanh Long Ruột Đỏ Bình Thuận
- `D4T-SR6-3K8M2H7T` — Sầu Riêng Ri6 Cơm Vàng
- `D4T-DTL-5W9B4J6E` — Dâu Tây Giống Nhật Đà Lạt

---

## 7. Danh mục tài liệu đi kèm

| Tài liệu | Đường dẫn | Nội dung chính |
| :--- | :--- | :--- |
| Thiết kế CSDL & Kiến trúc | `docs/erd-and-architecture.md` | Sơ đồ ERD Mermaid 12 bảng, từ điển dữ liệu, kiến trúc lớp |
| Hướng dẫn Cài đặt & Vận hành | `docs/huong-dan-cai-dat-van-hanh.md` | Cài local SQLite/MySQL, biến `.env`, Docker/Render/Vercel/Cloudflare Tunnel, HTTPS, Backup |
| Hướng dẫn Sử dụng | `docs/huong-dan-su-dung.md` | Hướng dẫn từng bước cho 3 vai trò: Người tiêu dùng, Nhà sản xuất, Quản trị viên |
| Phân tích Làm hay Mua (#10) | `docs/phan-tich-lam-hay-mua.md` | Make-or-Buy cho LLM, VPS, Tên miền, CSDL & ma trận chấm điểm nhà cung cấp |
| Bộ 30 câu hỏi kiểm thử Chatbot | `docs/bo-30-cau-hoi-kiem-thu-chatbot.md` | 30 câu hỏi kiểm thử theo 5 lớp quản trị AI & kết quả benchmark |
| Đặc tả REST API (Swagger) | `http://localhost:4000/api-docs` | Giao diện OpenAPI trực quan cho toàn bộ endpoint `YC01 – YC09` |
