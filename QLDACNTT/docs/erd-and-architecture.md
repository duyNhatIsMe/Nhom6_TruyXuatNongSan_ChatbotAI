# Thiết Kế Cơ Sở Dữ Liệu (ERD) & Kiến Trúc Hệ Thống

> **Dự án:** Website truy xuất nguồn gốc nông sản bằng mã QR tích hợp Chatbot AI  
> **Nhóm thực hiện:** Nhóm 6 D4T (Lớp QL29-W) — Trường Đại học Công nghệ TP.HCM (HUTECH)  
> **Phụ trách kỹ thuật Fullstack & CSDL:** Kha Hữu Toàn  

---

## 1. Tổng Quan Kiến Trúc Hệ Thống

Hệ thống được thiết kế theo mô hình **Client–Server phân tách (SPA + RESTful API)**, ưu tiên khả năng vận hành 100% miễn phí tại môi trường phát triển/demo bằng SQLite tích hợp sẵn, đồng thời tương thích hoàn toàn với MySQL 8.0 khi triển khai production.

```mermaid
flowchart LR
    subgraph Client["Giao diện Người dùng (React + Vite + TailwindCSS)"]
        PublicUI["Trang công khai\n(Trang chủ, Tra cứu, Truy xuất VI/EN)"]
        ProducerUI["Cổng Nhà sản xuất\n(Nông trại, Sản phẩm, Lô, Nhật ký, Tem QR)"]
        AdminUI["Cổng Quản trị\n(Người dùng, Audit Nhật ký, Chatbot, Thống kê)"]
        ChatWidget["Widget Chatbot AI\n(Nhận biết mã lô tự động)"]
    end

    subgraph API["Backend API (Node.js + Express - Port 4000)"]
        Auth["Auth & RBAC\n(JWT + bcryptjs)"]
        CoreAPI["REST Controllers\n(YC01 - YC09)"]
        QRService["Dịch vụ QR & Báo cáo\n(qrcode PNG, pdfkit PDF, exceljs XLSX)"]
        ChatbotSvc["Chatbot Grounded RAG\n(Tool-Calling nội bộ, lọc PII & phạm vi)"]
        UploadSvc["Quản lý Ảnh thật\n(Multer -> /uploads/images)"]
        Swagger["Swagger OpenAPI\n(/api-docs)"]
    end

    subgraph Storage["Tầng Lưu Trữ (Dual DB Adapter)"]
        SQLite[("SQLite 3\n(Mặc định zero-config)")]
        MySQL[("MySQL 8.0\n(Tùy chọn Production)")]
        Disk[("Thư mục ảnh thật\nbackend/uploads/images/")]
    end

    PublicUI --> CoreAPI
    ProducerUI --> Auth
    AdminUI --> Auth
    ChatWidget --> ChatbotSvc
    Auth --> CoreAPI
    CoreAPI --> QRService
    CoreAPI --> UploadSvc
    CoreAPI --> SQLite
    CoreAPI -.->|DB_CLIENT=mysql| MySQL
    ChatbotSvc --> SQLite
    UploadSvc --> Disk
```

### Luồng Truy Xuất Mã QR & Hỏi Đáp Chatbot AI

```mermaid
sequenceDiagram
    actor User as Người tiêu dùng
    participant Web as Trang /trace/:traceCode
    participant API as Express Backend
    participant DB as CSDL (SQLite / MySQL)
    participant AI as Chatbot Grounded RAG

    User->>Web: Quét tem mã QR trên bao bì nông sản
    Web->>API: GET /api/public/trace/:traceCode
    API->>DB: Truy vấn batches + products + farms + production_logs + log_edit_history
    API->>DB: Kiểm tra chống spam 60s (IP hash + batch_id) -> ghi qr_scans & tăng qr_scan_count
    DB-->>API: Dữ liệu đầy đủ hành trình 6 giai đoạn
    API-->>Web: JSON công khai (đã ẩn toàn bộ PII)
    Web-->>User: Hiển thị thông tin lô, ảnh thật & timeline 6 giai đoạn (VI/EN)

    User->>Web: Đặt câu hỏi trên Chatbot AI về lô đang xem
    Web->>API: POST /api/chatbot/ask { message, traceCode, sessionId }
    API->>DB: Kiểm tra system_settings.chatbot_enabled
    API->>AI: Gọi công cụ truy vấn dữ liệu lô & chatbot_knowledge (không truyền PII)
    AI->>DB: Ghi log hội thoại vào chatbot_logs (sources_json, response_time_ms, in_scope)
    AI-->>Web: Trả lời bám dữ liệu thật kèm nguồn trích dẫn
```

---

## 2. Sơ Đồ Thực Thể Liên Kết (ERD — 12 Bảng)

Lược đồ gồm **12 bảng chuẩn hóa** khớp 100% tên bảng, tên cột và ràng buộc giữa [`database/schema_mysql.sql`](../database/schema_mysql.sql) và [`database/schema_sqlite.sql`](../database/schema_sqlite.sql).

```mermaid
erDiagram
    roles ||--o{ users : "phan_quyen"
    users ||--o{ farms : "so_huu (owner_id)"
    users ||--o{ batches : "tao_lo (created_by)"
    users ||--o{ production_logs : "ghi_nhat_ky (created_by)"
    users ||--o{ production_logs : "cap_nhat (updated_by)"
    users ||--o{ log_edit_history : "chinh_sua_admin (edited_by)"
    users ||--o{ batch_reports : "gui_bao_cao (user_id)"
    users ||--o{ batch_reports : "xu_ly (resolved_by)"
    users ||--o{ system_settings : "cau_hinh (updated_by)"

    farms ||--o{ products : "san_xuat"
    farms ||--o{ batches : "xuat_lo"
    products ||--o{ batches : "thuoc_san_pham"

    batches ||--o{ production_logs : "hanh_trinh_6_giai_doan"
    batches ||--o{ qr_scans : "luot_quet_qr"
    batches ||--o{ batch_reports : "bao_cao_nghi_van"
    batches ||--o{ chatbot_logs : "ngu_canh_hoi_dap"

    production_logs ||--o{ log_edit_history : "lich_su_sua_sau_chot"

    roles {
        int id PK
        enum code UK "ADMIN | PRODUCER | CONSUMER"
        varchar name
        text description
    }

    users {
        int id PK
        int role_id FK
        varchar full_name
        varchar email UK
        varchar password_hash
        varchar phone
        varchar organization
        tinyint is_active
        varchar reset_token
        datetime reset_token_expires
        datetime created_at
        datetime updated_at
    }

    farms {
        int id PK
        int owner_id FK
        varchar name
        varchar address
        varchar province
        decimal area_hectares
        varchar certification
        varchar phone
        text description
        varchar image_url
        datetime created_at
        datetime updated_at
    }

    products {
        int id PK
        int farm_id FK
        varchar name
        varchar variety
        varchar category
        text description
        text storage_guide
        text usage_guide
        varchar image_url
        datetime created_at
        datetime updated_at
    }

    batches {
        int id PK
        int product_id FK
        int farm_id FK
        varchar trace_code UK
        varchar batch_number
        date harvest_date
        date expiry_date
        decimal quantity
        varchar unit
        enum status
        text notes
        int qr_scan_count
        int created_by FK
        datetime created_at
        datetime updated_at
    }

    production_logs {
        int id PK
        int batch_id FK
        enum stage
        varchar title
        text content
        datetime logged_at
        varchar location
        varchar image_url
        tinyint is_locked
        datetime locked_at
        int created_by FK
        int updated_by FK
        datetime created_at
        datetime updated_at
    }

    log_edit_history {
        int id PK
        int production_log_id FK
        int edited_by FK
        text edit_reason
        longtext old_data_json
        longtext new_data_json
        datetime edited_at
    }

    qr_scans {
        int id PK
        int batch_id FK
        varchar ip_hash
        varchar user_agent
        datetime scanned_at
    }

    batch_reports {
        int id PK
        int batch_id FK
        int user_id FK
        varchar reporter_name
        varchar reporter_contact
        varchar reason
        text description
        enum status
        text resolution_note
        int resolved_by FK
        datetime created_at
        datetime updated_at
    }

    chatbot_knowledge {
        int id PK
        varchar category
        varchar title
        text keywords
        text content
        tinyint is_active
        datetime created_at
        datetime updated_at
    }

    chatbot_logs {
        int id PK
        varchar session_id
        int batch_id FK
        varchar trace_code
        text question
        text answer
        longtext sources_json
        varchar provider
        int response_time_ms
        tinyint in_scope
        datetime created_at
    }

    system_settings {
        varchar setting_key PK
        text setting_value
        int updated_by FK
        datetime updated_at
    }
```

---

## 3. Từ Điển Dữ Liệu Chi Tiết (12 Bảng)

### Bảng 1: `roles` — Vai trò người dùng
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh vai trò |
| `code` | `ENUM('ADMIN','PRODUCER','CONSUMER')` | `TEXT` | `NOT NULL, UNIQUE, CHECK` | Mã vai trò chuẩn dùng trong RBAC |
| `name` | `VARCHAR(100)` | `TEXT` | `NOT NULL` | Tên hiển thị tiếng Việt |
| `description` | `TEXT` | `TEXT` | `NULL` | Mô tả phạm vi quyền hạn |

### Bảng 2: `users` — Tài khoản người dùng
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh người dùng |
| `role_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> roles.id` | Vai trò được gán |
| `full_name` | `VARCHAR(150)` | `TEXT` | `NOT NULL` | Họ và tên đầy đủ |
| `email` | `VARCHAR(190)` | `TEXT` | `NOT NULL, UNIQUE` | Email đăng nhập duy nhất |
| `password_hash` | `VARCHAR(255)` | `TEXT` | `NOT NULL` | Mật khẩu đã băm bằng `bcryptjs` |
| `phone` | `VARCHAR(30)` | `TEXT` | `NULL` | Số điện thoại liên hệ (không lộ ra public trace/AI) |
| `organization` | `VARCHAR(200)` | `TEXT` | `NULL` | Tên HTX / Nông trại / Đơn vị công tác |
| `is_active` | `TINYINT(1)` | `INTEGER` | `NOT NULL, DEFAULT 1` | `1`: hoạt động, `0`: bị khóa bởi Admin |
| `reset_token` | `VARCHAR(255)` | `TEXT` | `NULL, INDEX` | Mã token đặt lại mật khẩu tạm thời |
| `reset_token_expires` | `DATETIME` | `TEXT` | `NULL` | Thời điểm hết hạn `reset_token` |
| `created_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm tạo tài khoản |
| `updated_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm cập nhật gần nhất |

### Bảng 3: `farms` — Hồ sơ nông trại / Hợp tác xã
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh nông trại |
| `owner_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> users.id` | Nhà sản xuất sở hữu nông trại |
| `name` | `VARCHAR(200)` | `TEXT` | `NOT NULL` | Tên nông trại / Hợp tác xã |
| `address` | `VARCHAR(300)` | `TEXT` | `NOT NULL` | Địa chỉ chi tiết vùng trồng |
| `province` | `VARCHAR(100)` | `TEXT` | `NOT NULL, INDEX` | Tỉnh/Thành phố (phục vụ lọc tra cứu) |
| `area_hectares` | `DECIMAL(10,2)` | `REAL` | `NOT NULL, DEFAULT 0` | Diện tích canh tác (hecta) |
| `certification` | `VARCHAR(200)` | `TEXT` | `NULL` | Chứng nhận canh tác (VietGAP, GlobalGAP, UTZ...) |
| `phone` | `VARCHAR(30)` | `TEXT` | `NULL` | Hotline công khai của nông trại/HTX |
| `description` | `TEXT` | `TEXT` | `NULL` | Giới thiệu quy trình, thế mạnh vùng trồng |
| `image_url` | `VARCHAR(500)` | `TEXT` | `NULL` | Đường dẫn ảnh thật (`/uploads/images/farm-*.jpg`) |
| `created_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm tạo |
| `updated_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm cập nhật |

### Bảng 4: `products` — Danh mục sản phẩm nông sản
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh sản phẩm |
| `farm_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> farms.id` | Nông trại sản xuất |
| `name` | `VARCHAR(200)` | `TEXT` | `NOT NULL, INDEX` | Tên sản phẩm nông sản |
| `variety` | `VARCHAR(150)` | `TEXT` | `NULL` | Giống cây trồng (Cát Hòa Lộc, ST25, Ri6...) |
| `category` | `VARCHAR(100)` | `TEXT` | `NOT NULL, INDEX` | Nhóm hàng (Trái cây tươi, Rau củ sạch, Gạo, Cà phê & Trà) |
| `description` | `TEXT` | `TEXT` | `NULL` | Mô tả đặc tính cảm quan, chất lượng |
| `storage_guide` | `TEXT` | `TEXT` | `NULL` | Hướng dẫn bảo quản chuẩn (Chatbot AI tham chiếu trực tiếp) |
| `usage_guide` | `TEXT` | `TEXT` | `NULL` | Hướng dẫn sử dụng/chế biến |
| `image_url` | `VARCHAR(500)` | `TEXT` | `NULL` | Đường dẫn ảnh thật (`/uploads/images/prod-*.jpg`) |
| `created_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm tạo |
| `updated_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm cập nhật |

### Bảng 5: `batches` — Lô hàng nông sản & mã QR truy xuất
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh lô hàng |
| `product_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> products.id` | Sản phẩm của lô hàng |
| `farm_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> farms.id` | Nông trại xuất lô |
| `trace_code` | `VARCHAR(64)` | `TEXT` | `NOT NULL, UNIQUE` | Mã truy xuất QR ngẫu nhiên khó đoán (`D4T-XXX-XXXXXXXX`) |
| `batch_number` | `VARCHAR(100)` | `TEXT` | `NOT NULL` | Số hiệu lô quản lý nội bộ (`LO-2026-XHL-001`) |
| `harvest_date` | `DATE` | `TEXT` | `NULL, INDEX` | Ngày thu hoạch (định dạng `YYYY-MM-DD`) |
| `expiry_date` | `DATE` | `TEXT` | `NULL` | Hạn sử dụng khuyến nghị |
| `quantity` | `DECIMAL(12,2)` | `REAL` | `NOT NULL, DEFAULT 0` | Sản lượng lô hàng |
| `unit` | `VARCHAR(50)` | `TEXT` | `NOT NULL, DEFAULT 'kg'` | Đơn vị tính (`kg`, `hộp 500g`, `thùng`...) |
| `status` | `ENUM(...)` | `TEXT` | `NOT NULL, CHECK` | `dang_canh_tac`, `da_thu_hoach`, `dang_phan_phoi`, `hoan_thanh`, `tam_dung` |
| `notes` | `TEXT` | `TEXT` | `NULL` | Ghi chú kiểm định / xuất lô |
| `qr_scan_count` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, DEFAULT 0` | Tổng lượt quét QR hợp lệ (đồng bộ với `qr_scans`) |
| `created_by` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> users.id` | Tài khoản tạo lô |
| `created_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm tạo |
| `updated_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm cập nhật |

### Bảng 6: `production_logs` — Nhật ký sản xuất 6 giai đoạn
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh nhật ký |
| `batch_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> batches.id` | Lô hàng tương ứng |
| `stage` | `ENUM(...)` | `TEXT` | `NOT NULL, CHECK` | `gieo_trong`, `cham_soc`, `thu_hoach`, `so_che`, `van_chuyen`, `phan_phoi` |
| `title` | `VARCHAR(255)` | `TEXT` | `NOT NULL` | Tiêu đề công đoạn |
| `content` | `TEXT` | `TEXT` | `NOT NULL` | Nội dung chi tiết thao tác canh tác/kiểm định |
| `logged_at` | `DATETIME` | `TEXT` | `NOT NULL, INDEX` | Thời điểm thực hiện thực tế tại vườn/xưởng |
| `location` | `VARCHAR(255)` | `TEXT` | `NULL` | Địa điểm thực hiện công đoạn |
| `image_url` | `VARCHAR(500)` | `TEXT` | `NULL` | Ảnh minh chứng thật (`/uploads/images/stage-*.jpg`) |
| `is_locked` | `TINYINT(1)` | `INTEGER` | `NOT NULL, DEFAULT 0` | `0`: đang mở, `1`: đã chốt (chặn Producer sửa/xóa) |
| `locked_at` | `DATETIME` | `TEXT` | `NULL` | Thời điểm bấm chốt nhật ký |
| `created_by` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> users.id` | Người tạo bản ghi |
| `updated_by` | `INT UNSIGNED` | `INTEGER` | `NULL, FK -> users.id` | Người cập nhật sau cùng |
| `created_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm tạo |
| `updated_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm cập nhật |

### Bảng 7: `log_edit_history` — Lịch sử chỉnh sửa nhật ký đã chốt (Audit Trail)
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh lịch sử sửa |
| `production_log_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> production_logs.id` | Nhật ký đã chốt bị điều chỉnh |
| `edited_by` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> users.id` | Quản trị viên thực hiện chỉnh sửa |
| `edit_reason` | `TEXT` | `TEXT` | `NOT NULL` | Lý do chỉnh sửa bắt buộc phải nhập |
| `old_data_json` | `LONGTEXT` | `TEXT` | `NOT NULL` | Ảnh chụp JSON dữ liệu trước khi sửa |
| `new_data_json` | `LONGTEXT` | `TEXT` | `NOT NULL` | Ảnh chụp JSON dữ liệu sau khi sửa |
| `edited_at` | `DATETIME` | `TEXT` | `NOT NULL, INDEX` | Thời điểm chỉnh sửa |

### Bảng 8: `qr_scans` — Ghi nhận lượt quét mã QR
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh lượt quét |
| `batch_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> batches.id` | Lô hàng được quét |
| `ip_hash` | `VARCHAR(128)` | `TEXT` | `NOT NULL` | Mã băm SHA-256 địa chỉ IP (chống spam 60s, không lưu IP thô) |
| `user_agent` | `VARCHAR(500)` | `TEXT` | `NULL` | Thông tin trình duyệt/thiết bị quét |
| `scanned_at` | `DATETIME` | `TEXT` | `NOT NULL, INDEX` | Thời điểm quét phục vụ thống kê ngày/tuần/tháng |

### Bảng 9: `batch_reports` — Báo cáo nghi vấn lô hàng (YC09)
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh báo cáo |
| `batch_id` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, FK -> batches.id` | Lô hàng bị phản ánh |
| `user_id` | `INT UNSIGNED` | `INTEGER` | `NULL, FK -> users.id` | Tài khoản người báo cáo (NULL nếu khách vãng lai) |
| `reporter_name` | `VARCHAR(150)` | `TEXT` | `NOT NULL` | Họ tên người gửi phản ánh |
| `reporter_contact` | `VARCHAR(190)` | `TEXT` | `NOT NULL` | SĐT hoặc Email liên hệ xác minh |
| `reason` | `VARCHAR(200)` | `TEXT` | `NOT NULL` | Lý do nghi vấn ngắn gọn |
| `description` | `TEXT` | `TEXT` | `NOT NULL` | Mô tả chi tiết dấu hiệu bất thường |
| `status` | `ENUM(...)` | `TEXT` | `NOT NULL, CHECK` | `moi`, `dang_xu_ly`, `da_xu_ly`, `tu_choi` |
| `resolution_note` | `TEXT` | `TEXT` | `NULL` | Ghi chú kết quả kiểm tra/xử lý |
| `resolved_by` | `INT UNSIGNED` | `INTEGER` | `NULL, FK -> users.id` | Admin hoặc Producer xử lý báo cáo |
| `created_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm gửi |
| `updated_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm cập nhật tiến độ |

### Bảng 10: `chatbot_knowledge` — Kho tri thức Chatbot AI
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh bài tri thức |
| `category` | `VARCHAR(100)` | `TEXT` | `NOT NULL, INDEX` | Chủ đề (`bao_quan`, `huong_dan_qr`, `quy_trinh`, `chung_nhan`, `chinh_sach_ai`...) |
| `title` | `VARCHAR(255)` | `TEXT` | `NOT NULL` | Tiêu đề bài tri thức |
| `keywords` | `TEXT` | `TEXT` | `NOT NULL` | Danh sách từ khóa tìm kiếm tiếng Việt |
| `content` | `TEXT` | `TEXT` | `NOT NULL` | Nội dung chuẩn hóa để Chatbot trích dẫn trả lời |
| `is_active` | `TINYINT(1)` | `INTEGER` | `NOT NULL, DEFAULT 1` | `1`: đang kích hoạt, `0`: tạm ẩn |
| `created_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm tạo |
| `updated_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm cập nhật |

### Bảng 11: `chatbot_logs` — Nhật ký hội thoại Chatbot AI
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `INT UNSIGNED` | `INTEGER` | `PK, AUTO_INCREMENT` | Mã định danh log hội thoại |
| `session_id` | `VARCHAR(120)` | `TEXT` | `NOT NULL, INDEX` | Mã phiên trò chuyện ẩn danh |
| `batch_id` | `INT UNSIGNED` | `INTEGER` | `NULL, FK -> batches.id` | Lô hàng đang xem (nếu có) |
| `trace_code` | `VARCHAR(64)` | `TEXT` | `NULL, INDEX` | Mã truy xuất gắn với câu hỏi |
| `question` | `TEXT` | `TEXT` | `NOT NULL` | Câu hỏi của người dùng |
| `answer` | `TEXT` | `TEXT` | `NOT NULL` | Câu trả lời do hệ thống sinh ra |
| `sources_json` | `LONGTEXT` | `TEXT` | `NULL` | Danh sách nguồn dữ liệu trích dẫn (JSON array) |
| `provider` | `VARCHAR(64)` | `TEXT` | `NOT NULL` | Bộ xử lý AI (`local_grounded`, `ollama`, `gemini_free`...) |
| `response_time_ms` | `INT UNSIGNED` | `INTEGER` | `NOT NULL, DEFAULT 0` | Thời gian phản hồi tính bằng mili-giây (mục tiêu <= 5000ms) |
| `in_scope` | `TINYINT(1)` | `INTEGER` | `NOT NULL, DEFAULT 1` | `1`: trong phạm vi truy xuất, `0`: từ chối ngoài phạm vi/y tế |
| `created_at` | `DATETIME` | `TEXT` | `NOT NULL, INDEX` | Thời điểm hội thoại |

### Bảng 12: `system_settings` — Cấu hình động toàn hệ thống
| Cột | Kiểu MySQL 8 | Kiểu SQLite 3 | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `setting_key` | `VARCHAR(120)` | `TEXT` | `PK` | Khóa cấu hình (VD: `chatbot_enabled`, `qr_spam_window_seconds`) |
| `setting_value` | `TEXT` | `TEXT` | `NOT NULL` | Giá trị cấu hình dạng chuỗi |
| `updated_by` | `INT UNSIGNED` | `INTEGER` | `NULL, FK -> users.id` | Quản trị viên thay đổi cấu hình gần nhất |
| `updated_at` | `DATETIME` | `TEXT` | `NOT NULL` | Thời điểm cập nhật |

---

## 4. Quy Tắc Nghiệp Vụ & Bảo Mật Cốt Lõi

1. **Phân quyền 3 vai trò (RBAC) & Kiểm soát sở hữu dữ liệu:**
   - `CONSUMER` / Khách: xem trang công khai, quét QR, hỏi Chatbot AI, gửi báo cáo nghi vấn và xem báo cáo của chính mình.
   - `PRODUCER`: chỉ CRUD được `farms`, `products`, `batches`, `production_logs` thuộc `owner_id = user.id`; chỉ xem/xử lý `batch_reports` thuộc lô của mình.
   - `ADMIN`: toàn quyền quản trị người dùng, dữ liệu toàn hệ thống, bật/tắt Chatbot AI, quản lý `chatbot_knowledge`, xem `chatbot_logs` và xuất báo cáo tổng hợp.
2. **Bất biến nhật ký sau khi chốt (`is_locked = 1`) & Audit Trail:**
   - Sau khi Nhà sản xuất chốt nhật ký (`PATCH /api/logs/:id/lock`), mọi thao tác sửa/xóa từ `PRODUCER` đều bị từ chối với mã lỗi `403 Forbidden`.
   - Chỉ `ADMIN` được phép chỉnh sửa nhật ký đã chốt và bắt buộc nhập `edit_reason`; hệ thống tự động chụp ảnh `old_data_json` và `new_data_json` lưu vào `log_edit_history` để hiển thị minh bạch trên trang truy xuất công khai.
3. **Chống spam lượt quét QR:**
   - Khi người dùng mở `/api/public/trace/:traceCode`, hệ thống băm địa chỉ IP bằng SHA-256 (`ip_hash`) và chỉ ghi nhận tối đa 1 lượt quét mới vào `qr_scans` trong cửa sổ 60 giây (`qr_spam_window_seconds`) cho cùng cặp `(batch_id, ip_hash)`.
4. **An toàn dữ liệu & Quản trị Chatbot AI:**
   - Dữ liệu đưa vào Chatbot AI chỉ lấy từ bảng công khai (`farms`, `products`, `batches`, `production_logs`, `chatbot_knowledge`), tuyệt đối không truy vấn hay truyền `email`, `password_hash`, `phone` cá nhân của `users` hoặc `reporter_contact`.
   - Khi `system_settings.chatbot_enabled = 'false'`, Chatbot ngưng phản hồi ngay lập tức và trả thông báo bảo trì lịch sự.
