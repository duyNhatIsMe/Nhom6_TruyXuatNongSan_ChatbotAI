-- =============================================================================
-- Hệ thống Truy xuất nguồn gốc nông sản bằng mã QR tích hợp Chatbot AI
-- Nhóm 6 D4T (QL29-W) - Đại học Công nghệ TP.HCM (HUTECH)
-- Lược đồ CSDL SQLite 3 (tương thích 100% 12 bảng/cột với schema_mysql.sql)
-- =============================================================================

PRAGMA foreign_keys = ON;

-- 1. Bảng vai trò người dùng (ADMIN, PRODUCER, CONSUMER)
CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE CHECK (code IN ('ADMIN', 'PRODUCER', 'CONSUMER')),
    name TEXT NOT NULL,
    description TEXT
);

-- 2. Bảng người dùng
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role_id INTEGER NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phone TEXT,
    organization TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    reset_token TEXT,
    reset_token_expires TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (role_id) REFERENCES roles (id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_users_role_id ON users (role_id);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users (is_active);
CREATE INDEX IF NOT EXISTS idx_users_reset_token ON users (reset_token);

-- 3. Bảng nông trại / hợp tác xã
CREATE TABLE IF NOT EXISTS farms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    province TEXT NOT NULL,
    area_hectares REAL NOT NULL DEFAULT 0.0,
    certification TEXT,
    phone TEXT,
    description TEXT,
    image_url TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (owner_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_farms_owner_id ON farms (owner_id);
CREATE INDEX IF NOT EXISTS idx_farms_province ON farms (province);

-- 4. Bảng sản phẩm nông sản
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farm_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    variety TEXT,
    category TEXT NOT NULL,
    description TEXT,
    storage_guide TEXT,
    usage_guide TEXT,
    image_url TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (farm_id) REFERENCES farms (id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_products_farm_id ON products (farm_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category);
CREATE INDEX IF NOT EXISTS idx_products_name ON products (name);

-- 5. Bảng lô hàng nông sản (gắn mã QR truy xuất duy nhất)
CREATE TABLE IF NOT EXISTS batches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    farm_id INTEGER NOT NULL,
    trace_code TEXT NOT NULL UNIQUE,
    batch_number TEXT NOT NULL,
    harvest_date TEXT,
    expiry_date TEXT,
    quantity REAL NOT NULL DEFAULT 0.0,
    unit TEXT NOT NULL DEFAULT 'kg',
    status TEXT NOT NULL DEFAULT 'dang_canh_tac'
        CHECK (status IN ('dang_canh_tac', 'da_thu_hoach', 'dang_phan_phoi', 'hoan_thanh', 'tam_dung')),
    notes TEXT,
    qr_scan_count INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (product_id) REFERENCES products (id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (farm_id) REFERENCES farms (id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users (id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_batches_product_id ON batches (product_id);
CREATE INDEX IF NOT EXISTS idx_batches_farm_id ON batches (farm_id);
CREATE INDEX IF NOT EXISTS idx_batches_status ON batches (status);
CREATE INDEX IF NOT EXISTS idx_batches_harvest_date ON batches (harvest_date);
CREATE INDEX IF NOT EXISTS idx_batches_created_by ON batches (created_by);

-- 6. Bảng nhật ký sản xuất (6 giai đoạn canh tác -> phân phối)
CREATE TABLE IF NOT EXISTS production_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id INTEGER NOT NULL,
    stage TEXT NOT NULL
        CHECK (stage IN ('gieo_trong', 'cham_soc', 'thu_hoach', 'so_che', 'van_chuyen', 'phan_phoi')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    logged_at TEXT NOT NULL,
    location TEXT,
    image_url TEXT,
    is_locked INTEGER NOT NULL DEFAULT 0 CHECK (is_locked IN (0, 1)),
    locked_at TEXT,
    created_by INTEGER NOT NULL,
    updated_by INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (batch_id) REFERENCES batches (id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (updated_by) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_production_logs_batch_id ON production_logs (batch_id);
CREATE INDEX IF NOT EXISTS idx_production_logs_stage ON production_logs (stage);
CREATE INDEX IF NOT EXISTS idx_production_logs_logged_at ON production_logs (logged_at);
CREATE INDEX IF NOT EXISTS idx_production_logs_is_locked ON production_logs (is_locked);

-- 7. Bảng lịch sử chỉnh sửa nhật ký đã chốt (Audit trail cho Admin)
CREATE TABLE IF NOT EXISTS log_edit_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    production_log_id INTEGER NOT NULL,
    edited_by INTEGER NOT NULL,
    edit_reason TEXT NOT NULL,
    old_data_json TEXT NOT NULL,
    new_data_json TEXT NOT NULL,
    edited_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (production_log_id) REFERENCES production_logs (id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (edited_by) REFERENCES users (id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_log_edit_history_log_id ON log_edit_history (production_log_id);
CREATE INDEX IF NOT EXISTS idx_log_edit_history_edited_by ON log_edit_history (edited_by);
CREATE INDEX IF NOT EXISTS idx_log_edit_history_edited_at ON log_edit_history (edited_at);

-- 8. Bảng ghi nhận lượt quét mã QR công khai
CREATE TABLE IF NOT EXISTS qr_scans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id INTEGER NOT NULL,
    ip_hash TEXT NOT NULL,
    user_agent TEXT,
    scanned_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (batch_id) REFERENCES batches (id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_qr_scans_batch_id ON qr_scans (batch_id);
CREATE INDEX IF NOT EXISTS idx_qr_scans_scanned_at ON qr_scans (scanned_at);
CREATE INDEX IF NOT EXISTS idx_qr_scans_batch_ip_time ON qr_scans (batch_id, ip_hash, scanned_at);

-- 9. Bảng báo cáo nghi vấn lô hàng từ người tiêu dùng (YC09)
CREATE TABLE IF NOT EXISTS batch_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    batch_id INTEGER NOT NULL,
    user_id INTEGER,
    reporter_name TEXT NOT NULL,
    reporter_contact TEXT NOT NULL,
    reason TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'moi'
        CHECK (status IN ('moi', 'dang_xu_ly', 'da_xu_ly', 'tu_choi')),
    resolution_note TEXT,
    resolved_by INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (batch_id) REFERENCES batches (id) ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (resolved_by) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_batch_reports_batch_id ON batch_reports (batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_reports_user_id ON batch_reports (user_id);
CREATE INDEX IF NOT EXISTS idx_batch_reports_status ON batch_reports (status);
CREATE INDEX IF NOT EXISTS idx_batch_reports_created_at ON batch_reports (created_at);

-- 10. Bảng kho tri thức cho Chatbot AI (RAG nội bộ)
CREATE TABLE IF NOT EXISTS chatbot_knowledge (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    keywords TEXT NOT NULL,
    content TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_chatbot_knowledge_category ON chatbot_knowledge (category);
CREATE INDEX IF NOT EXISTS idx_chatbot_knowledge_is_active ON chatbot_knowledge (is_active);

-- 11. Bảng nhật ký hội thoại Chatbot AI
CREATE TABLE IF NOT EXISTS chatbot_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    batch_id INTEGER,
    trace_code TEXT,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sources_json TEXT,
    provider TEXT NOT NULL DEFAULT 'local_grounded',
    response_time_ms INTEGER NOT NULL DEFAULT 0,
    in_scope INTEGER NOT NULL DEFAULT 1 CHECK (in_scope IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (batch_id) REFERENCES batches (id) ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_chatbot_logs_session_id ON chatbot_logs (session_id);
CREATE INDEX IF NOT EXISTS idx_chatbot_logs_batch_id ON chatbot_logs (batch_id);
CREATE INDEX IF NOT EXISTS idx_chatbot_logs_trace_code ON chatbot_logs (trace_code);
CREATE INDEX IF NOT EXISTS idx_chatbot_logs_in_scope ON chatbot_logs (in_scope);
CREATE INDEX IF NOT EXISTS idx_chatbot_logs_created_at ON chatbot_logs (created_at);

-- 12. Bảng cấu hình hệ thống (bật/tắt chatbot, thông tin chung)
CREATE TABLE IF NOT EXISTS system_settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL,
    updated_by INTEGER,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (updated_by) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_system_settings_updated_by ON system_settings (updated_by);
