#!/usr/bin/env bash
# ==============================================================================
# Script sao lưu CSDL hằng ngày (hỗ trợ cả SQLite và MySQL) — Linux / macOS / VPS
# Dự án: Website truy xuất nguồn gốc nông sản bằng mã QR tích hợp chatbot AI
# Nhóm 6 (D4T) — QL29-W — HUTECH (Đáp ứng yêu cầu phi chức năng PF05)
#
# Cách chạy thủ công:
#   chmod +x scripts/backup_db.sh
#   ./scripts/backup_db.sh
#
# Lên lịch chạy tự động hằng ngày lúc 02:00 sáng bằng crontab:
#   crontab -e
#   0 2 * * * /duong/dan/toi/nongsan-trace-d4t/scripts/backup_db.sh >> /var/log/d4t-backup.log 2>&1
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${PROJECT_ROOT}/backend/.env"

# Nạp biến môi trường từ backend/.env nếu tồn tại
if [[ -f "${ENV_FILE}" ]]; then
  set -a
  # shellcheck disable=SC1090
  source <(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "${ENV_FILE}" | sed 's/\r$//')
  set +a
fi

DB_CLIENT="${DB_CLIENT:-sqlite}"
BACKUP_DIR="${BACKUP_DIR:-${PROJECT_ROOT}/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +"%Y%m%d_%H%M%S")"

mkdir -p "${BACKUP_DIR}"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Bắt đầu sao lưu CSDL (chế độ: ${DB_CLIENT})..."

if [[ "${DB_CLIENT}" == "mysql" ]]; then
  MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
  MYSQL_PORT="${MYSQL_PORT:-3306}"
  MYSQL_USER="${MYSQL_USER:-root}"
  MYSQL_PASSWORD="${MYSQL_PASSWORD:-}"
  MYSQL_DATABASE="${MYSQL_DATABASE:-nongsan_trace_d4t}"

  OUT_FILE="${BACKUP_DIR}/mysql_${MYSQL_DATABASE}_${TIMESTAMP}.sql.gz"

  if ! command -v mysqldump >/dev/null 2>&1; then
    echo "LỖI: Không tìm thấy lệnh mysqldump. Hãy cài mysql-client hoặc chạy trong container mysql." >&2
    exit 1
  fi

  MYSQL_PWD="${MYSQL_PASSWORD}" mysqldump \
    --host="${MYSQL_HOST}" \
    --port="${MYSQL_PORT}" \
    --user="${MYSQL_USER}" \
    --single-transaction \
    --routines \
    --triggers \
    --default-character-set=utf8mb4 \
    "${MYSQL_DATABASE}" | gzip -9 > "${OUT_FILE}"

  echo "Đã tạo bản sao lưu MySQL: ${OUT_FILE} ($(du -h "${OUT_FILE}" | cut -f1))"
else
  # Chế độ SQLite mặc định
  RAW_SQLITE_PATH="${SQLITE_PATH:-../database/nongsan_trace.sqlite}"
  if [[ "${RAW_SQLITE_PATH}" = /* ]]; then
    DB_FILE="${RAW_SQLITE_PATH}"
  else
    DB_FILE="$(cd "${PROJECT_ROOT}/backend" && realpath -m "${RAW_SQLITE_PATH}")"
  fi

  if [[ ! -f "${DB_FILE}" ]]; then
    echo "LỖI: Không tìm thấy tệp CSDL SQLite tại: ${DB_FILE}" >&2
    exit 1
  fi

  RAW_COPY="${BACKUP_DIR}/sqlite_nongsan_${TIMESTAMP}.sqlite"
  OUT_FILE="${RAW_COPY}.gz"

  # Ưu tiên lệnh sqlite3 .backup để đảm bảo nhất quán giao dịch; fallback sang cp
  if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 "${DB_FILE}" ".backup '${RAW_COPY}'"
  else
    cp "${DB_FILE}" "${RAW_COPY}"
  fi

  gzip -9 "${RAW_COPY}"
  echo "Đã tạo bản sao lưu SQLite: ${OUT_FILE} ($(du -h "${OUT_FILE}" | cut -f1))"
fi

# Dọn dẹp các bản sao lưu cũ hơn RETENTION_DAYS ngày (mặc định giữ 14 ngày)
DELETED_COUNT="$(find "${BACKUP_DIR}" -type f \( -name "sqlite_*.gz" -o -name "mysql_*.gz" \) -mtime +"${RETENTION_DAYS}" -print -delete | wc -l)"
echo "Đã dọn ${DELETED_COUNT} bản sao lưu cũ hơn ${RETENTION_DAYS} ngày."
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Hoàn tất sao lưu thành công!"
