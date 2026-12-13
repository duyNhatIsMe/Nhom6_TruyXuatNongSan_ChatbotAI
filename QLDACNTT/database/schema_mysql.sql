-- =============================================================================
-- Hệ thống Truy xuất nguồn gốc nông sản bằng mã QR tích hợp Chatbot AI
-- Nhóm 6 D4T (QL29-W) - Đại học Công nghệ TP.HCM (HUTECH)
-- Lược đồ CSDL chuẩn MySQL 8.0+ (12 bảng, utf8mb4)
--
-- Hướng dẫn tạo database thủ công (nếu chưa có):
--   CREATE DATABASE IF NOT EXISTS nongsan_trace_d4t
--     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--   USE nongsan_trace_d4t;
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Bảng vai trò người dùng (ADMIN, PRODUCER, CONSUMER)
CREATE TABLE IF NOT EXISTS roles (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    code ENUM('ADMIN', 'PRODUCER', 'CONSUMER') NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_roles_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng người dùng
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    role_id INT UNSIGNED NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NULL,
    organization VARCHAR(200) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    reset_token VARCHAR(255) NULL,
    reset_token_expires DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_role_id (role_id),
    KEY idx_users_is_active (is_active),
    KEY idx_users_reset_token (reset_token),
    CONSTRAINT fk_users_role FOREIGN KEY (role_id)
        REFERENCES roles (id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bảng nông trại / hợp tác xã
CREATE TABLE IF NOT EXISTS farms (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    owner_id INT UNSIGNED NOT NULL,
    name VARCHAR(200) NOT NULL,
    address VARCHAR(300) NOT NULL,
    province VARCHAR(100) NOT NULL,
    area_hectares DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    certification VARCHAR(200) NULL,
    phone VARCHAR(30) NULL,
    description TEXT NULL,
    image_url VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_farms_owner_id (owner_id),
    KEY idx_farms_province (province),
    CONSTRAINT fk_farms_owner FOREIGN KEY (owner_id)
        REFERENCES users (id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Bảng sản phẩm nông sản
CREATE TABLE IF NOT EXISTS products (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    farm_id INT UNSIGNED NOT NULL,
    name VARCHAR(200) NOT NULL,
    variety VARCHAR(150) NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT NULL,
    storage_guide TEXT NULL,
    usage_guide TEXT NULL,
    image_url VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_products_farm_id (farm_id),
    KEY idx_products_category (category),
    KEY idx_products_name (name),
    CONSTRAINT fk_products_farm FOREIGN KEY (farm_id)
        REFERENCES farms (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Bảng lô hàng nông sản (gắn mã QR truy xuất duy nhất)
CREATE TABLE IF NOT EXISTS batches (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    product_id INT UNSIGNED NOT NULL,
    farm_id INT UNSIGNED NOT NULL,
    trace_code VARCHAR(64) NOT NULL,
    batch_number VARCHAR(100) NOT NULL,
    harvest_date DATE NULL,
    expiry_date DATE NULL,
    quantity DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    unit VARCHAR(50) NOT NULL DEFAULT 'kg',
    status ENUM('dang_canh_tac', 'da_thu_hoach', 'dang_phan_phoi', 'hoan_thanh', 'tam_dung')
        NOT NULL DEFAULT 'dang_canh_tac',
    notes TEXT NULL,
    qr_scan_count INT UNSIGNED NOT NULL DEFAULT 0,
    created_by INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_batches_trace_code (trace_code),
    KEY idx_batches_product_id (product_id),
    KEY idx_batches_farm_id (farm_id),
    KEY idx_batches_status (status),
    KEY idx_batches_harvest_date (harvest_date),
    KEY idx_batches_created_by (created_by),
    CONSTRAINT fk_batches_product FOREIGN KEY (product_id)
        REFERENCES products (id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_batches_farm FOREIGN KEY (farm_id)
        REFERENCES farms (id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_batches_created_by FOREIGN KEY (created_by)
        REFERENCES users (id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bảng nhật ký sản xuất (6 giai đoạn canh tác -> phân phối)
CREATE TABLE IF NOT EXISTS production_logs (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    batch_id INT UNSIGNED NOT NULL,
    stage ENUM('gieo_trong', 'cham_soc', 'thu_hoach', 'so_che', 'van_chuyen', 'phan_phoi') NOT NULL,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    logged_at DATETIME NOT NULL,
    location VARCHAR(255) NULL,
    image_url VARCHAR(500) NULL,
    is_locked TINYINT(1) NOT NULL DEFAULT 0,
    locked_at DATETIME NULL,
    created_by INT UNSIGNED NOT NULL,
    updated_by INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_production_logs_batch_id (batch_id),
    KEY idx_production_logs_stage (stage),
    KEY idx_production_logs_logged_at (logged_at),
    KEY idx_production_logs_is_locked (is_locked),
    CONSTRAINT fk_production_logs_batch FOREIGN KEY (batch_id)
        REFERENCES batches (id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_production_logs_created_by FOREIGN KEY (created_by)
        REFERENCES users (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_production_logs_updated_by FOREIGN KEY (updated_by)
        REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Bảng lịch sử chỉnh sửa nhật ký đã chốt (Audit trail cho Admin)
CREATE TABLE IF NOT EXISTS log_edit_history (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    production_log_id INT UNSIGNED NOT NULL,
    edited_by INT UNSIGNED NOT NULL,
    edit_reason TEXT NOT NULL,
    old_data_json LONGTEXT NOT NULL,
    new_data_json LONGTEXT NOT NULL,
    edited_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_log_edit_history_log_id (production_log_id),
    KEY idx_log_edit_history_edited_by (edited_by),
    KEY idx_log_edit_history_edited_at (edited_at),
    CONSTRAINT fk_log_edit_history_log FOREIGN KEY (production_log_id)
        REFERENCES production_logs (id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_log_edit_history_user FOREIGN KEY (edited_by)
        REFERENCES users (id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Bảng ghi nhận lượt quét mã QR công khai
CREATE TABLE IF NOT EXISTS qr_scans (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    batch_id INT UNSIGNED NOT NULL,
    ip_hash VARCHAR(128) NOT NULL,
    user_agent VARCHAR(500) NULL,
    scanned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_qr_scans_batch_id (batch_id),
    KEY idx_qr_scans_scanned_at (scanned_at),
    KEY idx_qr_scans_batch_ip_time (batch_id, ip_hash, scanned_at),
    CONSTRAINT fk_qr_scans_batch FOREIGN KEY (batch_id)
        REFERENCES batches (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Bảng báo cáo nghi vấn lô hàng từ người tiêu dùng (YC09)
CREATE TABLE IF NOT EXISTS batch_reports (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    batch_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NULL,
    reporter_name VARCHAR(150) NOT NULL,
    reporter_contact VARCHAR(190) NOT NULL,
    reason VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    status ENUM('moi', 'dang_xu_ly', 'da_xu_ly', 'tu_choi') NOT NULL DEFAULT 'moi',
    resolution_note TEXT NULL,
    resolved_by INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_batch_reports_batch_id (batch_id),
    KEY idx_batch_reports_user_id (user_id),
    KEY idx_batch_reports_status (status),
    KEY idx_batch_reports_created_at (created_at),
    CONSTRAINT fk_batch_reports_batch FOREIGN KEY (batch_id)
        REFERENCES batches (id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_batch_reports_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_batch_reports_resolved_by FOREIGN KEY (resolved_by)
        REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Bảng kho tri thức cho Chatbot AI (RAG nội bộ)
CREATE TABLE IF NOT EXISTS chatbot_knowledge (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    category VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    keywords TEXT NOT NULL,
    content TEXT NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_chatbot_knowledge_category (category),
    KEY idx_chatbot_knowledge_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Bảng nhật ký hội thoại Chatbot AI
CREATE TABLE IF NOT EXISTS chatbot_logs (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    session_id VARCHAR(120) NOT NULL,
    batch_id INT UNSIGNED NULL,
    trace_code VARCHAR(64) NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sources_json LONGTEXT NULL,
    provider VARCHAR(64) NOT NULL DEFAULT 'local_grounded',
    response_time_ms INT UNSIGNED NOT NULL DEFAULT 0,
    in_scope TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_chatbot_logs_session_id (session_id),
    KEY idx_chatbot_logs_batch_id (batch_id),
    KEY idx_chatbot_logs_trace_code (trace_code),
    KEY idx_chatbot_logs_in_scope (in_scope),
    KEY idx_chatbot_logs_created_at (created_at),
    CONSTRAINT fk_chatbot_logs_batch FOREIGN KEY (batch_id)
        REFERENCES batches (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Bảng cấu hình hệ thống (bật/tắt chatbot, thông tin chung)
CREATE TABLE IF NOT EXISTS system_settings (
    setting_key VARCHAR(120) NOT NULL,
    setting_value TEXT NOT NULL,
    updated_by INT UNSIGNED NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (setting_key),
    KEY idx_system_settings_updated_by (updated_by),
    CONSTRAINT fk_system_settings_updated_by FOREIGN KEY (updated_by)
        REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
