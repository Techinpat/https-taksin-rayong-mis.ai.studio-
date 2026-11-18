-- ==============================================================================
-- TAKSIN RAYONG COLLEGE OF TECHNOLOGY AND VOCATIONAL EDUCATION, RAYONG PAO
-- วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
-- DECOUPLED ARCHITECTURE & DYNAMIC WORKFLOW DATABASE SCHEMA
-- Target Engine: PostgreSQL 14+ / Supabase
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. ROLES & USERS TABLES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS roles (
    id VARCHAR(50) PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name_th VARCHAR(255) NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    tier_level INT NOT NULL CHECK (tier_level BETWEEN 1 AND 5),
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE roles IS 'System roles categorized into 4-tier administration and staff hierarchy';

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(50) PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    position_title VARCHAR(255),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    role_id VARCHAR(50) NOT NULL REFERENCES roles(id) ON UPDATE CASCADE,
    avatar_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- ==============================================================================
-- 2. DEPARTMENTS TABLE (5 กลุ่มงานหลัก สังกัด อบจ.ระยอง)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS departments (
    id VARCHAR(50) PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    name_th VARCHAR(255) NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    description TEXT,
    head_title VARCHAR(255) NOT NULL,
    color VARCHAR(30) DEFAULT '#0284c7',
    icon VARCHAR(50) DEFAULT 'Layers',
    sort_order INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_departments_sort ON departments(sort_order);

-- ==============================================================================
-- 3. SYSTEM MODULES TABLE (โมดูลงานทั้งหมด)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS system_modules (
    id VARCHAR(50) PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name_th VARCHAR(255) NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100) NOT NULL,
    icon VARCHAR(50) DEFAULT 'Boxes',
    color VARCHAR(30) DEFAULT '#3b82f6',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'MAINTENANCE', 'DISABLED')),
    route_path VARCHAR(255) NOT NULL,
    lead_user_id VARCHAR(50) REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
    config_schema JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_system_modules_code ON system_modules(code);
CREATE INDEX IF NOT EXISTS idx_system_modules_status ON system_modules(status);

-- ==============================================================================
-- 4. MODULE ASSIGNMENTS TABLE (ตารางเชื่อมสังกัดพลวัต - Decoupled Mapping)
-- เก็บประวัติการสังกัดและสถานะปัจจุบัน (ACTIVE/HISTORICAL)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS module_assignments (
    id VARCHAR(50) PRIMARY KEY,
    module_id VARCHAR(50) NOT NULL REFERENCES system_modules(id) ON UPDATE CASCADE ON DELETE CASCADE,
    department_id VARCHAR(50) NOT NULL REFERENCES departments(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'HISTORICAL')),
    assigned_by_user_id VARCHAR(50) NOT NULL REFERENCES users(id) ON UPDATE CASCADE,
    transfer_reason TEXT,
    notes TEXT,
    effective_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expired_date TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_module_assignments_module ON module_assignments(module_id);
CREATE INDEX IF NOT EXISTS idx_module_assignments_dept ON module_assignments(department_id);
CREATE INDEX IF NOT EXISTS idx_module_assignments_status ON module_assignments(status);

-- CRITICAL CONSTRAINT: Only ONE 'ACTIVE' assignment per module at any given time
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_assignment_per_module 
ON module_assignments(module_id) 
WHERE status = 'ACTIVE';

-- ==============================================================================
-- 5. DATA RECORDS TABLE (ธุรกรรมทั้งหมด - Decoupled Architecture Core)
-- **ข้อกำหนดสำคัญ**: ผูกติดกับ `module_id` เท่านั้น ห้ามผูกตายตัวกับ `dept_id`!
-- ทำให้สามารถย้ายโมดูลข้ามกลุ่มงานได้ทันทีโดยข้อมูลไม่พังและสายงานอัปเดตแบบ Dynamic
-- ==============================================================================

CREATE TABLE IF NOT EXISTS data_records (
    id VARCHAR(50) PRIMARY KEY,
    record_code VARCHAR(100) UNIQUE NOT NULL,
    module_id VARCHAR(50) NOT NULL REFERENCES system_modules(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    record_type VARCHAR(50) NOT NULL CHECK (record_type IN (
        'PROJECT',
        'BUDGET_ENCUMBRANCE',
        'STUDENT_RECORD',
        'SARABAN_DOCUMENT',
        'ASSET_ITEM',
        'CURRICULUM_PLAN',
        'DISCIPLINE_RECORD',
        'MOU_CONTRACT',
        'OFFICIAL_ORDER'
    )),
    title VARCHAR(500) NOT NULL,
    description TEXT,
    amount NUMERIC(14, 2) DEFAULT 0.00,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT' CHECK (status IN (
        'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'COMPLETED', 'REJECTED'
    )),
    created_by_user_id VARCHAR(50) NOT NULL REFERENCES users(id) ON UPDATE CASCADE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_data_records_module ON data_records(module_id);
CREATE INDEX IF NOT EXISTS idx_data_records_type ON data_records(record_type);
CREATE INDEX IF NOT EXISTS idx_data_records_status ON data_records(status);
CREATE INDEX IF NOT EXISTS idx_data_records_created_at ON data_records(created_at);
-- GIN index for fast search inside JSONB payloads (e.g. project codes, fiscal year)
CREATE INDEX IF NOT EXISTS idx_data_records_payload ON data_records USING GIN (payload);

-- ==============================================================================
-- 6. ADMIN PERMISSIONS TABLE (Granular RBAC per Module)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS admin_permissions (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(50) NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id VARCHAR(50) NULL REFERENCES roles(id) ON DELETE CASCADE,
    module_id VARCHAR(50) NOT NULL, -- specific module_id or '*' for all
    can_create BOOLEAN DEFAULT FALSE,
    can_read BOOLEAN DEFAULT TRUE,
    can_update BOOLEAN DEFAULT FALSE,
    can_delete BOOLEAN DEFAULT FALSE,
    can_approve BOOLEAN DEFAULT FALSE,
    can_configure BOOLEAN DEFAULT FALSE,
    granted_by VARCHAR(50) NOT NULL REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_perm_target CHECK (user_id IS NOT NULL OR role_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_permissions_user ON admin_permissions(user_id);
CREATE INDEX IF NOT EXISTS idx_permissions_role ON admin_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_permissions_module ON admin_permissions(module_id);

-- ==============================================================================
-- 7. SYSTEM AUDIT LOGS TABLE (Immutable System Logs)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS system_audit_logs (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL REFERENCES users(id) ON UPDATE CASCADE,
    user_name VARCHAR(255) NOT NULL,
    user_role VARCHAR(50) NOT NULL,
    action VARCHAR(100) NOT NULL,
    target_type VARCHAR(50) NOT NULL,
    target_id VARCHAR(100) NOT NULL,
    details JSONB DEFAULT '{}'::jsonb,
    ip_address VARCHAR(50) NOT NULL DEFAULT '127.0.0.1',
    user_agent TEXT,
    severity VARCHAR(20) DEFAULT 'INFO' CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
    is_immutable BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON system_audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON system_audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON system_audit_logs(created_at DESC);

-- ==============================================================================
-- 8. ARCHITECTURAL VIEWS (Decoupled Dynamic Resolution)
-- ==============================================================================

-- View 1: Active module assignments with department details
CREATE OR REPLACE VIEW v_active_modules AS
SELECT 
    m.id AS module_id,
    m.code AS module_code,
    m.name_th AS module_name_th,
    m.name_en AS module_name_en,
    m.category,
    m.icon AS module_icon,
    m.color AS module_color,
    m.status AS module_status,
    m.route_path,
    d.id AS current_department_id,
    d.code AS department_code,
    d.name_th AS department_name_th,
    d.name_en AS department_name_en,
    d.head_title AS department_head_title,
    d.color AS department_color,
    ma.id AS assignment_id,
    ma.effective_date,
    u.full_name AS assigned_by_name
FROM system_modules m
JOIN module_assignments ma ON m.id = ma.module_id AND ma.status = 'ACTIVE'
JOIN departments d ON ma.department_id = d.id
JOIN users u ON ma.assigned_by_user_id = u.id;

-- View 2: Data Records dynamically resolved to their active department
-- Proves that data records are NOT tied to dept_id directly!
CREATE OR REPLACE VIEW v_decoupled_data_records AS
SELECT 
    r.id AS record_id,
    r.record_code,
    r.record_type,
    r.title,
    r.amount,
    r.payload,
    r.status AS record_status,
    r.created_at,
    r.updated_at,
    m.id AS module_id,
    m.code AS module_code,
    m.name_th AS module_name_th,
    d.id AS resolved_department_id,
    d.code AS resolved_department_code,
    d.name_th AS resolved_department_name_th,
    creator.full_name AS created_by_name
FROM data_records r
JOIN system_modules m ON r.module_id = m.id
JOIN module_assignments ma ON m.id = ma.module_id AND ma.status = 'ACTIVE'
JOIN departments d ON ma.department_id = d.id
JOIN users creator ON r.created_by_user_id = creator.id;

-- ==============================================================================
-- 9. ATOMIC MODULE TRANSFER STORED PROCEDURE
-- ย้ายโมดูลข้ามกลุ่มงานอย่างสมบูรณ์แบบโดยธุรกรรมไม่ขาดตอน
-- ==============================================================================

CREATE OR REPLACE FUNCTION fn_transfer_module_department(
    p_module_id VARCHAR(50),
    p_new_department_id VARCHAR(50),
    p_admin_user_id VARCHAR(50),
    p_transfer_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    v_old_department_id VARCHAR(50);
    v_old_assignment_id VARCHAR(50);
    v_new_assignment_id VARCHAR(50);
    v_module_name VARCHAR(255);
    v_old_dept_name VARCHAR(255);
    v_new_dept_name VARCHAR(255);
    v_admin_name VARCHAR(255);
    v_admin_role VARCHAR(50);
BEGIN
    -- 1. Check module existence
    SELECT name_th INTO v_module_name FROM system_modules WHERE id = p_module_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Module with ID % not found', p_module_id;
    END IF;

    -- 2. Check target department existence
    SELECT name_th INTO v_new_dept_name FROM departments WHERE id = p_new_department_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Target Department with ID % not found', p_new_department_id;
    END IF;

    -- 3. Check current active assignment
    SELECT id, department_id INTO v_old_assignment_id, v_old_department_id
    FROM module_assignments
    WHERE module_id = p_module_id AND status = 'ACTIVE'
    FOR UPDATE;

    IF v_old_department_id = p_new_department_id THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Module is already assigned to this department.'
        );
    END IF;

    SELECT name_th INTO v_old_dept_name FROM departments WHERE id = v_old_department_id;

    -- 4. Mark old assignment as HISTORICAL
    IF v_old_assignment_id IS NOT NULL THEN
        UPDATE module_assignments
        SET 
            status = 'HISTORICAL',
            expired_date = CURRENT_TIMESTAMP
        WHERE id = v_old_assignment_id;
    END IF;

    -- 5. Insert new ACTIVE assignment
    v_new_assignment_id := 'asgn-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
    INSERT INTO module_assignments (
        id,
        module_id,
        department_id,
        status,
        assigned_by_user_id,
        transfer_reason,
        effective_date,
        expired_date
    ) VALUES (
        v_new_assignment_id,
        p_module_id,
        p_new_department_id,
        'ACTIVE',
        p_admin_user_id,
        p_transfer_reason,
        CURRENT_TIMESTAMP,
        NULL
    );

    -- 6. Fetch Admin info for audit
    SELECT full_name, r.code INTO v_admin_name, v_admin_role
    FROM users u JOIN roles r ON u.role_id = r.id
    WHERE u.id = p_admin_user_id;

    -- 7. Write immutable audit log
    INSERT INTO system_audit_logs (
        id,
        user_id,
        user_name,
        user_role,
        action,
        target_type,
        target_id,
        details,
        ip_address,
        severity
    ) VALUES (
        'log-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12),
        p_admin_user_id,
        COALESCE(v_admin_name, 'System Administrator'),
        COALESCE(v_admin_role, 'SUPER_ADMIN'),
        'TRANSFER_MODULE_DEPARTMENT',
        'MODULE_TRANSFER',
        p_module_id,
        jsonb_build_object(
            'module_id', p_module_id,
            'module_name', v_module_name,
            'from_department_id', v_old_department_id,
            'from_department_name', v_old_dept_name,
            'to_department_id', p_new_department_id,
            'to_department_name', v_new_dept_name,
            'reason', p_transfer_reason
        ),
        '127.0.0.1',
        'INFO'
    );

    RETURN jsonb_build_object(
        'success', true,
        'new_assignment_id', v_new_assignment_id,
        'module_name', v_module_name,
        'from_department', v_old_dept_name,
        'to_department', v_new_dept_name,
        'transferred_at', CURRENT_TIMESTAMP
    );
END;
$$;
