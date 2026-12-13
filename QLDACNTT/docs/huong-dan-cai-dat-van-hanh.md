# HƯỚNG DẪN CÀI ĐẶT, TRIỂN KHAI VÀ VẬN HÀNH HỆ THỐNG

> **Dự án:** Website truy xuất nguồn gốc nông sản bằng mã QR tích hợp chatbot AI  
> **Nhóm thực hiện:** Nhóm 6 (D4T) — Mã đề tài: QL29-W — HUTECH  
> **Phụ trách kỹ thuật & triển khai:** Kha Hữu Toàn (Fullstack Developer)  

Tài liệu này hướng dẫn đầy đủ từ bước chạy thử trên máy cá nhân (Local) đến triển khai thực tế miễn phí (Docker Compose, Render/Vercel, Cloudflare Tunnel), cấu hình HTTPS (`PF02`) và tự động sao lưu CSDL hằng ngày (`PF05`).

---

## 1. Yêu cầu môi trường

| Thành phần | Phiên bản khuyến nghị | Mục đích |
| :--- | :--- | :--- |
| **Node.js** | `>= 20.x LTS` | Chạy Backend API (Express) và build Frontend (Vite) |
| **npm** | `>= 10.x` | Quản lý thư viện dự án |
| **Git** | Bất kỳ bản mới | Tải và quản lý mã nguồn |
| **MySQL Server** *(tùy chọn)* | `8.0+` | Chỉ cần nếu chạy chế độ `DB_CLIENT=mysql` |
| **Docker & Docker Compose** *(tùy chọn)* | `24+` / `v2` | Triển khai đồng bộ Frontend + Backend + Nginx |
| **Ollama** *(tùy chọn)* | Bản mới nhất | Chỉ cần nếu muốn dùng LLM cục bộ `LLM_PROVIDER=ollama` |

---

## 2. Cài đặt và chạy Local (Chế độ SQLite mặc định — 0đ, chạy ngay)

Chế độ mặc định sử dụng **SQLite** (`sql.js`) nên không cần cài đặt MySQL Server. Hệ thống tự tạo 12 bảng từ `database/schema_sqlite.sql` và nạp sẵn dữ liệu mẫu từ `database/seed_data.json`.

### Bước 1: Cấu hình và khởi chạy Backend (cổng `4000`)

```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

*(Trên Windows PowerShell, dùng `Copy-Item .env.example .env` thay cho `cp`.)*

Kiểm tra nhanh sau khi khởi chạy:
- API trạng thái Chatbot: `http://localhost:4000/api/chatbot/status`
- Tài liệu Swagger OpenAPI: `http://localhost:4000/api-docs`

### Bước 2: Khởi chạy Frontend (cổng `5173`)

Mở một cửa sổ terminal mới tại thư mục gốc dự án:

```bash
cd frontend
npm install
npm run dev
```

Truy cập website tại: **`http://localhost:5173`**

> Vite đã cấu hình proxy tự động `/api`, `/uploads` và `/api-docs` sang `http://localhost:4000` trong `frontend/vite.config.js`, nên ảnh nông sản thật và API hoạt động đồng nhất mà không gặp lỗi CORS.

### Bước 3: Chạy kiểm thử tự động & Benchmark 30 câu hỏi Chatbot

```bash
cd backend
npm test
npm run benchmark:chatbot
```

---

## 3. Cài đặt Local với MySQL 8 (`DB_CLIENT=mysql`)

Khi cần chạy trực tiếp trên MySQL 8 (khớp cấu hình production trên VPS):

1. Khởi tạo CSDL và 12 bảng từ `database/schema_mysql.sql`:
   ```bash
   mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS nongsan_trace_d4t CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   mysql -u root -p nongsan_trace_d4t < database/schema_mysql.sql
   ```
2. Cập nhật tệp `backend/.env`:
   ```env
   DB_CLIENT=mysql
   MYSQL_HOST=127.0.0.1
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=mat_khau_cua_ban
   MYSQL_DATABASE=nongsan_trace_d4t
   ```
3. Nạp dữ liệu mẫu và khởi chạy lại Backend:
   ```bash
   cd backend
   npm run seed
   npm start
   ```

---

## 4. Giải thích toàn bộ biến môi trường (`backend/.env`)

| Biến môi trường | Giá trị mặc định | Mô tả |
| :--- | :--- | :--- |
| `PORT` | `4000` | Cổng lắng nghe của Express API |
| `NODE_ENV` | `development` | Môi trường chạy (`development` hoặc `production`) |
| `PUBLIC_BASE_URL` | `http://localhost:5173` | **Quan trọng:** URL công khai của Frontend dùng để nhúng vào mã QR (`/trace/:traceCode`). Khi deploy nhớ đổi sang domain thật (VD: `https://nongsan-d4t.duckdns.org`) |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Danh sách origin được phép gọi API, ngăn cách bằng dấu phẩy |
| `JWT_SECRET` | *(chuỗi mẫu)* | Khóa bí mật ký JWT — **bắt buộc đổi sang chuỗi ngẫu nhiên ≥ 32 ký tự khi lên production** |
| `JWT_EXPIRES_IN` | `7d` | Thời hạn hiệu lực của access token |
| `DB_CLIENT` | `sqlite` | Chọn `sqlite` (mặc định, zero-config) hoặc `mysql` (MySQL 8) |
| `SQLITE_PATH` | `../database/nongsan_trace.sqlite` | Đường dẫn tệp CSDL SQLite (tính từ thư mục `backend/`) |
| `MYSQL_HOST` / `PORT` / `USER` / `PASSWORD` / `DATABASE` | `127.0.0.1` / `3306` / ... | Thông số kết nối MySQL khi `DB_CLIENT=mysql` |
| `LLM_PROVIDER` | `local_grounded` | Bộ xử lý AI: `local_grounded` (RAG nội bộ bám DB, 0đ), `ollama` (LLM cục bộ), hoặc `gemini` (Gemini Free Tier) |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | `http://127.0.0.1:11434` / `qwen2.5:3b` | Cấu hình khi bật `LLM_PROVIDER=ollama` |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | *(trống)* / `gemini-2.0-flash` | Cấu hình khi bật `LLM_PROVIDER=gemini` |
| `QR_SCAN_COOLDOWN_SECONDS` | `60` | Thời gian chống spam đếm lượt quét QR lặp lại từ cùng 1 IP cho cùng 1 lô |

---

## 5. Triển khai miễn phí chuẩn Production

### Phương án A: Triển khai bằng Docker Compose + Nginx (Khuyến nghị)

Hệ thống đã có sẵn `deploy/Dockerfile.backend`, `deploy/Dockerfile.frontend`, `deploy/nginx.conf` và `docker-compose.yml`.

#### Chế độ mặc định (SQLite — không cần cài MySQL)
```bash
# Tạo file .env ở thư mục gốc nếu muốn tùy biến PUBLIC_BASE_URL và JWT_SECRET
docker compose up -d --build
```
- Truy cập website: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/api-docs`
- Kiểm tra trạng thái container: `docker compose ps`

#### Chế độ kèm MySQL 8 thật (Production trên VPS)
```bash
DB_CLIENT=mysql MYSQL_HOST=mysql docker compose --profile mysql up -d --build
# Nạp dữ liệu mẫu lần đầu vào container backend
docker compose exec backend npm run seed
```

### Phương án B: Triển khai Cloud miễn phí (Render + Vercel)

1. **Backend trên Render (Free Web Service):**
   - Kết nối repository GitHub, đặt **Root Directory** là `backend` (hoặc dùng `deploy/Dockerfile.backend` với Docker context là thư mục gốc `.`).
   - Build Command: `npm install`, Start Command: `npm run seed && npm start`.
   - Khai báo biến môi trường: `NODE_ENV=production`, `JWT_SECRET=<chuỗi bí mật>`, `DB_CLIENT=sqlite`, `LLM_PROVIDER=local_grounded`, `PUBLIC_BASE_URL=https://<ten-app>.vercel.app`, `CORS_ORIGINS=https://<ten-app>.vercel.app`.
2. **Frontend trên Vercel (Free Hobby):**
   - Import repository GitHub, đặt **Root Directory** là `frontend`, Framework: `Vite`.
   - Thêm file `frontend/vercel.json` (hoặc cấu hình Rewrite trên dashboard Vercel) chuyển `/api/*` và `/uploads/*` về URL Backend Render, hoặc đặt biến môi trường `VITE_API_BASE_URL=https://<ten-api>.onrender.com`.

### Phương án C: Công khai website có HTTPS tức thì bằng Cloudflare Tunnel (0đ)

Rất hữu ích khi demo quét mã QR thật bằng điện thoại trong buổi bảo vệ hoặc kiểm thử UAT mà chưa cần thuê VPS/tên miền:

1. Chạy ứng dụng bằng Docker (`http://localhost:8080`) hoặc local (`frontend:5173`, `backend:4000`).
2. Cài đặt `cloudflared` (miễn phí từ Cloudflare) và chạy:
   ```bash
   cloudflared tunnel --url http://localhost:8080
   ```
3. Cloudflare cấp ngay một đường dẫn HTTPS công khai dạng `https://<random-slug>.trycloudflare.com`.
4. Cập nhật `PUBLIC_BASE_URL=https://<random-slug>.trycloudflare.com` trong `.env` và khởi động lại backend → mọi mã QR sinh mới khi quét bằng camera điện thoại 4G sẽ mở thẳng trang truy xuất qua HTTPS.

---

## 6. Cấu hình tên miền miễn phí & HTTPS trên VPS (Let's Encrypt)

Nếu triển khai trên VPS Linux (Ubuntu 22.04/24.04) theo đúng `PF02`:

1. **Đăng ký tên miền miễn phí trên DuckDNS** (`https://www.duckdns.org`): tạo subdomain ví dụ `nongsan-d4t.duckdns.org` và trỏ bản ghi A về địa chỉ IP công khai của VPS.
2. **Cài Nginx & Certbot miễn phí:**
   ```bash
   sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
   ```
3. **Cấu hình Nginx** trỏ về `http://127.0.0.1:8080` (hoặc dùng trực tiếp `deploy/nginx.conf`) với `server_name nongsan-d4t.duckdns.org;`.
4. **Cấp chứng chỉ SSL miễn phí và tự động gia hạn:**
   ```bash
   sudo certbot --nginx -d nongsan-d4t.duckdns.org --redirect
   sudo certbot renew --dry-run
   ```
5. Cập nhật `PUBLIC_BASE_URL=https://nongsan-d4t.duckdns.org` và `CORS_ORIGINS=https://nongsan-d4t.duckdns.org` trong `backend/.env` (hoặc `docker-compose.yml`).

---

## 7. Sao lưu và Khôi phục CSDL hằng ngày (`PF05`)

Dự án cung cấp sẵn 2 script sao lưu tự động hỗ trợ cả **SQLite** và **MySQL**, tự nén tệp backup và tự động dọn dẹp các bản sao lưu cũ hơn **14 ngày** (giữ gọn dung lượng ổ đĩa).

### 7.1. Trên Linux / VPS (`scripts/backup_db.sh` + Cron)

Chạy thử thủ công:
```bash
chmod +x scripts/backup_db.sh
./scripts/backup_db.sh
```
Lên lịch tự động chạy **02:00 sáng hằng ngày** bằng `crontab -e`:
```cron
0 2 * * * /opt/nongsan-trace-d4t/scripts/backup_db.sh >> /var/log/d4t-backup.log 2>&1
```

### 7.2. Trên Windows (`scripts/backup_db.ps1` + Task Scheduler)

Chạy thử thủ công trong PowerShell:
```powershell
pwsh -File .\scripts\backup_db.ps1
```
Đăng ký lịch chạy tự động **02:00 sáng hằng ngày** (chạy PowerShell với quyền Administrator tại thư mục gốc dự án):
```powershell
$action  = New-ScheduledTaskAction -Execute "pwsh.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$PWD\scripts\backup_db.ps1`""
$trigger = New-ScheduledTaskTrigger -Daily -At 2:00AM
Register-ScheduledTask -TaskName "D4T-NongSan-DailyBackup" -Action $action -Trigger $trigger -Description "Sao luu CSDL hang ngay du an truy xuat nong san D4T"
```

### 7.3. Quy trình khôi phục (Restore)

- **Với SQLite:**
  1. Dừng dịch vụ backend (`docker compose stop backend` hoặc `Ctrl+C`).
  2. Giải nén tệp `backups/sqlite_nongsan_YYYYMMDD_HHMMSS.sqlite.gz` (hoặc `.zip`) và ghi đè vào `database/nongsan_trace.sqlite`.
  3. Khởi động lại backend.
- **Với MySQL:**
  ```bash
  gunzip -c backups/mysql_nongsan_trace_d4t_YYYYMMDD_HHMMSS.sql.gz | mysql -u root -p nongsan_trace_d4t
  ```

---

## 8. Xử lý sự cố thường gặp (Troubleshooting)

| Triệu chứng | Nguyên nhân phổ biến | Cách khắc phục |
| :--- | :--- | :--- |
| Quét QR bằng điện thoại không mở được trang | `PUBLIC_BASE_URL` đang để `http://localhost:5173` | Đổi `PUBLIC_BASE_URL` sang IP LAN (`http://192.168.x.x:5173`) khi demo cùng Wi-Fi, hoặc URL HTTPS Cloudflare Tunnel / tên miền thật |
| Không thấy ảnh nông sản trên Frontend | Chưa chạy Backend hoặc sai đường dẫn `/uploads` | Kiểm tra Backend đang chạy ở cổng `4000` và các tệp ảnh tồn tại trong `backend/uploads/images/` |
| Lỗi `EADDRINUSE: address already in use :::4000` | Có tiến trình Node cũ đang chiếm cổng `4000` | Đổi `PORT` trong `backend/.env` hoặc tắt tiến trình cũ |
| Chatbot báo tạm ngưng / bảo trì | Quản trị viên đã gạt công tắc tắt Chatbot trong bảng điều khiển | Đăng nhập tài khoản Admin → mục **Quản trị Chatbot AI** → bật lại trạng thái Chatbot |
| Muốn làm mới lại toàn bộ dữ liệu mẫu | Đã thử nghiệm thêm/xóa nhiều bản ghi trong lúc demo | Chạy `cd backend && npm run seed:reset` để khởi tạo lại CSDL sạch như ban đầu |
