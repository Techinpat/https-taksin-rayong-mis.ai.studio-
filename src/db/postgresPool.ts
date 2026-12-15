/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * PostgreSQL / Supabase (Session & Transaction Pooler) Connection Pool,
 * Forced Supabase SSL (rejectUnauthorized: false), Full Schema Auto-Migrate & Super Admin Bootstrap
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import {
  initialRoles,
  initialDepartments,
  initialModules,
  initialModuleAssignments
} from './seedData.ts';
import {
  getEnvBoolean,
  getEnvNumber,
  getEnvString,
  getEnvStringOrDefault,
  isEnvExplicitlyDisabled
} from '../utils/envHelper.ts';
import { hashPassword } from '../utils/authHelper.ts';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ParsedDbConfig {
  configured: boolean;
  isPooler: boolean;
  isSupabase: boolean;
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  ssl: boolean;
}

function isSupabaseHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower.includes('supabase.co') ||
    lower.includes('supabase.com') ||
    lower.includes('supabase.in') ||
    lower.includes('pooler.supabase')
  );
}

function isSupabasePoolerHost(hostname: string, port: number, searchParams?: URLSearchParams): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower.includes('pooler.supabase.com') ||
    lower.includes('pooler.supabase') ||
    port === 6543 ||
    searchParams?.get('pgbouncer') === 'true'
  );
}

export function resolveDbConfig(): ParsedDbConfig {
  const rawUrl = getEnvString('DATABASE_URL');

  if (rawUrl) {
    try {
      const sanitizedUrl = rawUrl.replace(/:(\[)([^\]@]+)(\])@/, ':$2@');
      const parsed = new URL(sanitizedUrl);
      const host = parsed.hostname || getEnvString('DB_HOST') || '';
      if (!host || host.toLowerCase() === 'none') {
        return {
          configured: false,
          isPooler: false,
          isSupabase: false,
          host: 'none',
          port: 5432,
          user: 'postgres',
          password: '',
          database: 'postgres',
          ssl: false
        };
      }

      const parsedPort = parsed.port ? Number(parsed.port) : NaN;
      const port =
        Number.isFinite(parsedPort) && parsedPort >= 1 && parsedPort <= 65535
          ? parsedPort
          : getEnvNumber('DB_PORT', 5432, 1, 65535);

      const supabaseFlag = isSupabaseHost(host);
      const poolerFlag = isSupabasePoolerHost(host, port, parsed.searchParams);
      const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
      const dbSslRaw = getEnvString('DB_SSL')?.toLowerCase();

      const sslEnabled =
        supabaseFlag || poolerFlag
          ? true
          : dbSslRaw === 'false' || sslMode === 'disable'
            ? false
            : dbSslRaw === 'true' ||
              sslMode === 'require' ||
              sslMode === 'no-verify' ||
              sslMode === 'verify-full';

      const user = parsed.username
        ? decodeURIComponent(parsed.username)
        : getEnvStringOrDefault('DB_USER', 'postgres');
      const password = parsed.password
        ? decodeURIComponent(parsed.password)
        : getEnvStringOrDefault('DB_PASS', '');
      const database =
        parsed.pathname.replace(/^\//, '') || getEnvStringOrDefault('DB_NAME', 'postgres');

      return {
        configured: true,
        isPooler: poolerFlag,
        isSupabase: supabaseFlag,
        host,
        port,
        user,
        password,
        database,
        ssl: sslEnabled
      };
    } catch (err: any) {
      console.warn('[PostgreSQL Config Warning] Invalid DATABASE_URL format, checking DB_HOST fallback:', err?.message);
    }
  }

  const host = getEnvString('DB_HOST');
  if (!host) {
    return {
      configured: false,
      isPooler: false,
      isSupabase: false,
      host: 'none',
      port: 5432,
      user: 'postgres',
      password: '',
      database: 'postgres',
      ssl: false
    };
  }

  const port = getEnvNumber('DB_PORT', 5432, 1, 65535);
  const supabaseFlag = isSupabaseHost(host);
  const poolerFlag = isSupabasePoolerHost(host, port);
  const ssl = supabaseFlag || poolerFlag ? true : getEnvBoolean('DB_SSL', false);

  return {
    configured: true,
    isPooler: poolerFlag,
    isSupabase: supabaseFlag,
    host,
    port,
    user: getEnvStringOrDefault('DB_USER', 'postgres'),
    password: getEnvStringOrDefault('DB_PASS', ''),
    database: getEnvStringOrDefault('DB_NAME', 'postgres'),
    ssl
  };
}

const dbConfig = resolveDbConfig();

const rawStorageDriver = getEnvString('STORAGE_DRIVER')?.toLowerCase();
export const storageEnabled = !isEnvExplicitlyDisabled('STORAGE_DRIVER');
export const storageDriver = storageEnabled ? rawStorageDriver || 'local' : 'none';
export const localStoragePath = path.resolve(
  process.cwd(),
  getEnvStringOrDefault('STORAGE_LOCAL_PATH', './storage')
);

export function ensureLocalStorageDirectories(): {
  driver: string;
  rootPath: string;
  ready: boolean;
} {
  if (!storageEnabled || storageDriver === 'none') {
    return { driver: 'none', rootPath: localStoragePath, ready: false };
  }

  try {
    fs.mkdirSync(localStoragePath, { recursive: true });
    fs.mkdirSync(path.join(localStoragePath, 'backups'), { recursive: true });
    fs.mkdirSync(path.join(localStoragePath, 'documents'), { recursive: true });
    fs.mkdirSync(path.join(localStoragePath, 'signatures'), { recursive: true });
    return { driver: storageDriver, rootPath: localStoragePath, ready: true };
  } catch (err: any) {
    console.warn('[Storage Warning] Local storage directories unavailable (graceful skip):', err?.message || err);
    return { driver: storageDriver, rootPath: localStoragePath, ready: false };
  }
}

export const pgPool: pg.Pool | null = dbConfig.configured
  ? new Pool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      ssl: dbConfig.ssl || dbConfig.isSupabase || dbConfig.isPooler ? { rejectUnauthorized: false } : false,
      max: 12,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 6000,
      allowExitOnIdle: true
    })
  : null;

if (pgPool) {
  pgPool.on('error', (err) => {
    console.warn('[PostgreSQL Pool Warning]', err?.message || err);
  });
}

let lastInitState: {
  connected: boolean;
  configured: boolean;
  mode: 'POSTGRES_CONNECTED' | 'POSTGRES_DISCONNECTED';
  schemaInitialized: boolean;
  autoMigrateError: string | null;
  seeded: boolean;
  pgVersion: string | null;
  lastCheckedAt: string;
  error: string | null;
} = {
  connected: false,
  configured: dbConfig.configured,
  mode: 'POSTGRES_DISCONNECTED',
  schemaInitialized: false,
  autoMigrateError: null,
  seeded: false,
  pgVersion: null,
  lastCheckedAt: new Date().toISOString(),
  error: dbConfig.configured ? null : 'Database env not configured (DATABASE_URL / DB_HOST missing or "none")'
};

// Complete Production Auto-Migrate DDL (All Core + Tasks + Documents + Operational + Settings tables)
const CORE_AUTO_MIGRATE_STATEMENTS: Array<{ name: string; sql: string }> = [
  {
    name: 'table:roles',
    sql: `
      CREATE TABLE IF NOT EXISTS roles (
        id VARCHAR(50) PRIMARY KEY,
        code VARCHAR(50) UNIQUE NOT NULL,
        name_th VARCHAR(255) NOT NULL,
        name_en VARCHAR(255) NOT NULL,
        tier_level INT NOT NULL CHECK (tier_level BETWEEN 1 AND 5),
        description TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:departments',
    sql: `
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
    `
  },
  {
    name: 'table:users',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(50) PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        position_title VARCHAR(255),
        email VARCHAR(255) UNIQUE NOT NULL,
        phone VARCHAR(50),
        role_id VARCHAR(50) NOT NULL REFERENCES roles(id) ON UPDATE CASCADE,
        department_id VARCHAR(50) NULL REFERENCES departments(id) ON UPDATE CASCADE ON DELETE SET NULL,
        avatar_url TEXT,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'alter:users.department_id',
    sql: `
      ALTER TABLE users ADD COLUMN IF NOT EXISTS department_id VARCHAR(50) NULL REFERENCES departments(id) ON UPDATE CASCADE ON DELETE SET NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'active';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS student_code VARCHAR(50) NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS level_grade VARCHAR(50) NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS classroom_name VARCHAR(255) NULL;
    `
  },
  {
    name: 'table:system_modules',
    sql: `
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
    `
  },
  {
    name: 'table:module_assignments',
    sql: `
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
    `
  },
  {
    name: 'table:data_records',
    sql: `
      CREATE TABLE IF NOT EXISTS data_records (
        id VARCHAR(50) PRIMARY KEY,
        record_code VARCHAR(100) UNIQUE NOT NULL,
        module_id VARCHAR(50) NOT NULL REFERENCES system_modules(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        record_type VARCHAR(50) NOT NULL,
        title VARCHAR(500) NOT NULL,
        description TEXT,
        amount NUMERIC(14, 2) DEFAULT 0.00,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
        created_by_user_id VARCHAR(50) NOT NULL REFERENCES users(id) ON UPDATE CASCADE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:tasks',
    sql: `
      CREATE TABLE IF NOT EXISTS tasks (
        id VARCHAR(60) PRIMARY KEY,
        task_code VARCHAR(80) UNIQUE NOT NULL,
        title VARCHAR(500) NOT NULL,
        description TEXT,
        module_id VARCHAR(50) NULL REFERENCES system_modules(id) ON UPDATE CASCADE ON DELETE SET NULL,
        department_id VARCHAR(50) NULL REFERENCES departments(id) ON UPDATE CASCADE ON DELETE SET NULL,
        assigned_to_user_id VARCHAR(50) NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
        created_by_user_id VARCHAR(50) NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
        priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
        status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
        due_date TIMESTAMPTZ NULL,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:documents',
    sql: `
      CREATE TABLE IF NOT EXISTS documents (
        id VARCHAR(60) PRIMARY KEY,
        doc_number VARCHAR(100) UNIQUE NOT NULL,
        doc_type VARCHAR(50) NOT NULL DEFAULT 'OFFICIAL_ORDER',
        title VARCHAR(500) NOT NULL,
        description TEXT,
        module_id VARCHAR(50) NULL REFERENCES system_modules(id) ON UPDATE CASCADE ON DELETE SET NULL,
        department_id VARCHAR(50) NULL REFERENCES departments(id) ON UPDATE CASCADE ON DELETE SET NULL,
        file_path TEXT,
        status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_by_user_id VARCHAR(50) NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:admin_permissions',
    sql: `
      CREATE TABLE IF NOT EXISTS admin_permissions (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) NULL REFERENCES users(id) ON DELETE CASCADE,
        role_id VARCHAR(50) NULL REFERENCES roles(id) ON DELETE CASCADE,
        module_id VARCHAR(50) NOT NULL,
        can_create BOOLEAN DEFAULT FALSE,
        can_read BOOLEAN DEFAULT TRUE,
        can_update BOOLEAN DEFAULT FALSE,
        can_delete BOOLEAN DEFAULT FALSE,
        can_approve BOOLEAN DEFAULT FALSE,
        can_configure BOOLEAN DEFAULT FALSE,
        granted_by VARCHAR(50) NOT NULL REFERENCES users(id),
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:system_audit_logs',
    sql: `
      CREATE TABLE IF NOT EXISTS system_audit_logs (
        id VARCHAR(60) PRIMARY KEY,
        user_id VARCHAR(50) NOT NULL REFERENCES users(id) ON UPDATE CASCADE,
        user_name VARCHAR(255) NOT NULL,
        user_role VARCHAR(50) NOT NULL,
        action VARCHAR(100) NOT NULL,
        target_type VARCHAR(50) NOT NULL,
        target_id VARCHAR(100) NOT NULL,
        details JSONB DEFAULT '{}'::jsonb,
        ip_address VARCHAR(50) NOT NULL DEFAULT '127.0.0.1',
        user_agent TEXT,
        severity VARCHAR(20) DEFAULT 'INFO',
        is_immutable BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:approval_workflows',
    sql: `
      CREATE TABLE IF NOT EXISTS approval_workflows (
        id VARCHAR(60) PRIMARY KEY,
        document_code VARCHAR(100) NOT NULL,
        title VARCHAR(500) NOT NULL,
        module_id VARCHAR(50) NOT NULL,
        department_id VARCHAR(50) NULL,
        creator_user_id VARCHAR(50) NOT NULL,
        current_step INT NOT NULL DEFAULT 1,
        status VARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS',
        steps JSONB NOT NULL DEFAULT '[]'::jsonb,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:system_notifications',
    sql: `
      CREATE TABLE IF NOT EXISTS system_notifications (
        id VARCHAR(60) PRIMARY KEY,
        recipient_user_id VARCHAR(50) NULL,
        title VARCHAR(500) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(50) NOT NULL DEFAULT 'INFO',
        link_url TEXT,
        is_read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:module_entries',
    sql: `
      CREATE TABLE IF NOT EXISTS module_entries (
        id VARCHAR(80) PRIMARY KEY,
        domain VARCHAR(60) NOT NULL,
        entity_type VARCHAR(60) NOT NULL,
        title VARCHAR(500) NOT NULL,
        status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
        data JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_by_user_id VARCHAR(50) NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:system_settings',
    sql: `
      CREATE TABLE IF NOT EXISTS system_settings (
        key VARCHAR(80) PRIMARY KEY,
        value JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:majors',
    sql: `
      CREATE TABLE IF NOT EXISTS majors (
        id VARCHAR(60) PRIMARY KEY,
        major_code VARCHAR(50) NOT NULL,
        major_name_th VARCHAR(255) NOT NULL,
        level VARCHAR(30) NOT NULL DEFAULT 'ปวช.',
        year_level VARCHAR(50) NOT NULL DEFAULT 'ปวช. 1',
        class_group VARCHAR(50) NOT NULL DEFAULT '1/1',
        department_id VARCHAR(50) DEFAULT 'dept-acad',
        advisor_name VARCHAR(255) DEFAULT '',
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (major_code, level, class_group)
      );
    `
  },
  {
    name: 'table:students',
    sql: `
      CREATE TABLE IF NOT EXISTS students (
        id VARCHAR(60) PRIMARY KEY,
        student_code VARCHAR(50) UNIQUE NOT NULL,
        citizen_id VARCHAR(30) NOT NULL DEFAULT '',
        birth_date VARCHAR(30) NOT NULL DEFAULT '',
        title VARCHAR(30) DEFAULT '',
        first_name VARCHAR(150) NOT NULL,
        last_name VARCHAR(150) NOT NULL DEFAULT '',
        major_id VARCHAR(60) NULL REFERENCES majors(id) ON UPDATE CASCADE ON DELETE SET NULL,
        major_code VARCHAR(50) DEFAULT '',
        major_name VARCHAR(255) DEFAULT '',
        level VARCHAR(30) DEFAULT 'ปวช.',
        class_group VARCHAR(50) DEFAULT '',
        gpa NUMERIC(4, 2) DEFAULT 0.00,
        attendance_rate NUMERIC(5, 2) DEFAULT 100.00,
        conduct_points INT DEFAULT 100,
        parent_name VARCHAR(255) DEFAULT '',
        parent_phone VARCHAR(50) DEFAULT '',
        parent_relation VARCHAR(80) DEFAULT 'ผู้ปกครอง',
        loan_status VARCHAR(80) DEFAULT 'ไม่ได้กู้ยืม',
        loan_details JSONB NOT NULL DEFAULT '{}'::jsonb,
        tuition_receipts JSONB NOT NULL DEFAULT '[]'::jsonb,
        grades_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        user_id VARCHAR(50) NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
        parent_user_id VARCHAR(50) NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
        student_status VARCHAR(80) DEFAULT 'กำลังศึกษา',
        import_source VARCHAR(50) DEFAULT 'MANUAL',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'alter:students_student_status',
    sql: `
      ALTER TABLE students
      ADD COLUMN IF NOT EXISTS student_status VARCHAR(80) DEFAULT 'กำลังศึกษา';
    `
  },
  {
    name: 'table:gps_tracking_beacons',
    sql: `
      CREATE TABLE IF NOT EXISTS gps_tracking_beacons (
        id VARCHAR(60) PRIMARY KEY,
        user_id VARCHAR(50) NOT NULL,
        user_name VARCHAR(255) NOT NULL,
        user_role VARCHAR(50) NOT NULL DEFAULT 'STAFF',
        department_id VARCHAR(50) NULL,
        entity_type VARCHAR(30) NOT NULL DEFAULT 'STAFF_TEACHER' CHECK (entity_type IN ('VEHICLE', 'STAFF_TEACHER', 'STUDENT')),
        vehicle_plate VARCHAR(100) DEFAULT '',
        vehicle_type VARCHAR(100) DEFAULT '',
        phone VARCHAR(80) DEFAULT '',
        latitude DOUBLE PRECISION NOT NULL,
        longitude DOUBLE PRECISION NOT NULL,
        speed_kmh DOUBLE PRECISION DEFAULT 0,
        battery_level INT DEFAULT 100,
        accuracy_m DOUBLE PRECISION DEFAULT 10,
        mission_title VARCHAR(500) DEFAULT '',
        status VARCHAR(30) NOT NULL DEFAULT 'SHARING' CHECK (status IN ('SHARING', 'STOPPED', 'SOS')),
        pdpa_consented_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:gps_route_logs',
    sql: `
      CREATE TABLE IF NOT EXISTS gps_route_logs (
        id VARCHAR(70) PRIMARY KEY,
        beacon_id VARCHAR(60) NOT NULL,
        user_id VARCHAR(50) NOT NULL,
        user_name VARCHAR(255) NOT NULL,
        entity_type VARCHAR(30) NOT NULL DEFAULT 'STAFF_TEACHER',
        vehicle_plate VARCHAR(100) DEFAULT '',
        mission_title VARCHAR(500) DEFAULT '',
        latitude DOUBLE PRECISION NOT NULL,
        longitude DOUBLE PRECISION NOT NULL,
        speed_kmh DOUBLE PRECISION DEFAULT 0,
        battery_level INT DEFAULT 100,
        zone_status VARCHAR(40) NOT NULL DEFAULT 'IN_CAMPUS',
        recorded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:gps_sos_alerts',
    sql: `
      CREATE TABLE IF NOT EXISTS gps_sos_alerts (
        id VARCHAR(60) PRIMARY KEY,
        beacon_id VARCHAR(60) NULL,
        user_id VARCHAR(50) NOT NULL,
        user_name VARCHAR(255) NOT NULL,
        user_role VARCHAR(50) NOT NULL DEFAULT 'STUDENT',
        phone VARCHAR(80) DEFAULT '',
        entity_type VARCHAR(30) NOT NULL DEFAULT 'STUDENT',
        vehicle_plate VARCHAR(100) DEFAULT '',
        incident_type VARCHAR(50) NOT NULL DEFAULT 'OTHER',
        incident_label VARCHAR(255) NOT NULL,
        details TEXT DEFAULT '',
        latitude DOUBLE PRECISION NOT NULL,
        longitude DOUBLE PRECISION NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ACKNOWLEDGED', 'RESOLVED')),
        resolved_by_name VARCHAR(255) DEFAULT '',
        resolved_note TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:org_chart_nodes',
    sql: `
      CREATE TABLE IF NOT EXISTS org_chart_nodes (
        id VARCHAR(60) PRIMARY KEY,
        parent_id VARCHAR(60) NULL,
        node_tier VARCHAR(30) NOT NULL CHECK (node_tier IN ('TOP_EXEC', 'STAFF_UNIT', 'DEPARTMENT', 'SUB_UNIT')),
        department_id VARCHAR(50) NULL,
        module_id VARCHAR(50) NULL,
        title_th VARCHAR(500) NOT NULL,
        subtitle_th VARCHAR(500) DEFAULT '',
        color_theme VARCHAR(30) NOT NULL DEFAULT 'GOLD' CHECK (color_theme IN ('LIGHT_GREEN', 'DARK_BLUE', 'BLUE', 'GOLD')),
        sort_order INT NOT NULL DEFAULT 1,
        leader_name VARCHAR(255) DEFAULT '',
        leader_position VARCHAR(255) DEFAULT '',
        leader_phone VARCHAR(80) DEFAULT '',
        leader_avatar_url TEXT DEFAULT '',
        staff_members JSONB NOT NULL DEFAULT '[]'::jsonb,
        updated_by VARCHAR(100) DEFAULT '',
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:org_chart_delegations',
    sql: `
      CREATE TABLE IF NOT EXISTS org_chart_delegations (
        id VARCHAR(60) PRIMARY KEY,
        user_id VARCHAR(50) NOT NULL,
        user_name VARCHAR(255) NOT NULL DEFAULT '',
        department_id VARCHAR(50) NULL,
        node_id VARCHAR(60) NULL,
        can_edit_text BOOLEAN DEFAULT TRUE,
        can_upload_photo BOOLEAN DEFAULT TRUE,
        can_reorder BOOLEAN DEFAULT FALSE,
        granted_by VARCHAR(255) NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:avatar_blobs',
    sql: `
      CREATE TABLE IF NOT EXISTS avatar_blobs (
        filename VARCHAR(255) PRIMARY KEY,
        mime_type VARCHAR(80) NOT NULL DEFAULT 'image/jpeg',
        data BYTEA NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `
  },
  {
    name: 'table:login_logs',
    sql: `
      CREATE TABLE IF NOT EXISTS public.login_logs (
        id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        user_role TEXT NOT NULL,
        department TEXT,
        action_type TEXT DEFAULT 'LOGIN',
        last_menu_accessed TEXT,
        login_at TIMESTAMPTZ DEFAULT NOW()
      );
    `
  },
  {
    name: 'table:direct_messages',
    sql: `
      CREATE TABLE IF NOT EXISTS public.direct_messages (
        id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        receiver_id TEXT NOT NULL,
        department_room TEXT,
        message_text TEXT NOT NULL,
        attachment_url TEXT,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `
  },
  {
    name: 'table:task_notifications',
    sql: `
      CREATE TABLE IF NOT EXISTS public.task_notifications (
        id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        department TEXT NOT NULL,
        assigned_to_id TEXT,
        assigned_to_name TEXT,
        status TEXT DEFAULT 'PENDING',
        priority TEXT DEFAULT 'NORMAL',
        completed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `
  },
  {
    name: 'rls:analytics_chat_notifications',
    sql: `
      ALTER TABLE public.login_logs ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.task_notifications ENABLE ROW LEVEL SECURITY;

      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname = 'public' AND tablename = 'login_logs' AND policyname = 'Allow all access for authenticated'
        ) THEN
          CREATE POLICY "Allow all access for authenticated" ON public.login_logs FOR ALL USING (true);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname = 'public' AND tablename = 'direct_messages' AND policyname = 'Allow all access for authenticated'
        ) THEN
          CREATE POLICY "Allow all access for authenticated" ON public.direct_messages FOR ALL USING (true);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname = 'public' AND tablename = 'task_notifications' AND policyname = 'Allow all access for authenticated'
        ) THEN
          CREATE POLICY "Allow all access for authenticated" ON public.task_notifications FOR ALL USING (true);
        END IF;
      END $$;
    `
  },
  {
    name: 'indexes:core',
    sql: `
      CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
      CREATE INDEX IF NOT EXISTS idx_users_dept ON users(department_id);
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_departments_sort ON departments(sort_order);
      CREATE INDEX IF NOT EXISTS idx_module_assignments_module ON module_assignments(module_id);
      CREATE INDEX IF NOT EXISTS idx_module_assignments_dept ON module_assignments(department_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_assignment_per_module ON module_assignments(module_id) WHERE status = 'ACTIVE';
      CREATE INDEX IF NOT EXISTS idx_data_records_module ON data_records(module_id);
      CREATE INDEX IF NOT EXISTS idx_tasks_dept ON tasks(department_id);
      CREATE INDEX IF NOT EXISTS idx_documents_dept ON documents(department_id);
      CREATE INDEX IF NOT EXISTS idx_module_entries_domain_type ON module_entries(domain, entity_type);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON system_audit_logs(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_students_code ON students(student_code);
      CREATE INDEX IF NOT EXISTS idx_students_major ON students(major_id);
      CREATE INDEX IF NOT EXISTS idx_majors_code ON majors(major_code);
      CREATE INDEX IF NOT EXISTS idx_gps_beacons_status ON gps_tracking_beacons(status, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_gps_route_logs_beacon ON gps_route_logs(beacon_id, recorded_at DESC);
      CREATE INDEX IF NOT EXISTS idx_gps_sos_status ON gps_sos_alerts(status, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_org_chart_parent ON org_chart_nodes(parent_id, sort_order ASC);
      CREATE INDEX IF NOT EXISTS idx_org_chart_dept ON org_chart_nodes(department_id, sort_order ASC);
      CREATE INDEX IF NOT EXISTS idx_login_logs_user_id ON public.login_logs(user_id, login_at DESC);
      CREATE INDEX IF NOT EXISTS idx_direct_messages_room ON public.direct_messages(department_room, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_direct_messages_receiver ON public.direct_messages(receiver_id, is_read, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_task_notifications_status ON public.task_notifications(status, department, created_at DESC);
    `
  }
];

async function runSafeAutoMigrate(client: pg.PoolClient): Promise<{ ok: boolean; error: string | null }> {
  const errors: string[] = [];

  for (const stmt of CORE_AUTO_MIGRATE_STATEMENTS) {
    try {
      await client.query(stmt.sql);
    } catch (err: any) {
      const msg = `${stmt.name}: ${err?.message || err}`;
      errors.push(msg);
      console.warn(`[Auto-Migrate Warning] ${msg}`);
    }
  }

  return {
    ok: errors.length === 0,
    error: errors.length > 0 ? errors.join(' | ') : null
  };
}

async function bootstrapStructureAndSuperAdmin(client: pg.PoolClient): Promise<boolean> {
  let bootstrapped = false;

  await client.query('BEGIN');
  try {
    // 1. Ensure canonical RBAC roles exist (Admin, Deputy Admin, หัวหน้ากลุ่มงาน, ผู้ปฏิบัติงาน, ฯลฯ)
    const canonicalRoles = [
      ...initialRoles,
      {
        id: 'role-staff',
        code: 'STAFF',
        name_th: 'ผู้ปฏิบัติงาน / เจ้าหน้าที่ (Staff)',
        name_en: 'Operational Staff',
        tier_level: 4,
        description: 'บันทึกและปฏิบัติงานในกลุ่มงานและโมดูลที่ได้รับมอบหมาย'
      },
      {
        id: 'role-parent',
        code: 'PARENT',
        name_th: 'ผู้ปกครองนักเรียน (Parent)',
        name_en: 'Parent / Guardian',
        tier_level: 4,
        description: 'ติดตามผลการเรียน การเข้าเรียน สถานะ กยศ. และใบเสร็จค่าเทอมของบุตรหลาน'
      }
    ];
    for (const r of canonicalRoles) {
      await client.query(
        `INSERT INTO roles (id, code, name_th, name_en, tier_level, description)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
        [r.id, r.code, r.name_th, r.name_en, r.tier_level, r.description]
      );
    }

    // 2. Ensure the 5 institutional departments exist if empty
    const deptCntRes = await client.query('SELECT COUNT(*)::int AS cnt FROM departments');
    if ((deptCntRes.rows[0]?.cnt ?? 0) === 0) {
      for (const d of initialDepartments) {
        await client.query(
          `INSERT INTO departments (id, code, name_th, name_en, description, head_title, color, icon, sort_order, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT (id) DO NOTHING`,
          [
            d.id,
            d.code,
            d.name_th,
            d.name_en,
            d.description,
            d.head_title,
            d.color,
            d.icon,
            d.sort_order,
            d.created_at,
            d.updated_at
          ]
        );
      }
    }

    // 3. Ensure default Super Admin account exists (admin@trct.ac.th) + designated college team accounts
    const defaultAdminHash = hashPassword('Admin@1234');
    const existingAdmin = await client.query(
      `SELECT id, password_hash FROM users WHERE email = 'admin@trct.ac.th' OR id = 'usr-admin' LIMIT 1`
    );

    let superAdminId = 'usr-admin';
    if (existingAdmin.rows.length === 0) {
      await client.query(
        `INSERT INTO users (id, username, password_hash, full_name, position_title, email, phone, role_id, department_id, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULL, TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [
          'usr-admin',
          'admin',
          defaultAdminHash,
          'ผู้ดูแลระบบสูงสุด (Super Admin)',
          'ผู้ดูแลระบบสารสนเทศ (Admin)',
          'admin@trct.ac.th',
          '038-000-000',
          'role-super-admin'
        ]
      );
      bootstrapped = true;
    } else {
      superAdminId = existingAdmin.rows[0].id;
      if (existingAdmin.rows[0].password_hash === 'bcrypt_placeholder_seed') {
        await client.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [
          defaultAdminHash,
          superAdminId
        ]);
      }
    }

    // 3b. Ensure designated Owner, Deputy Admin, and Module Lead accounts exist idempotently (never overwrite existing passwords)
    const teamInitHash = hashPassword(getEnvStringOrDefault('TRCT_TEAM_INIT_PASSWORD', 'Trct@2569!'));
    const designatedTeamAccounts = [
      {
        id: 'usr-owner-techinpat',
        username: 'techinpat.s',
        full_name: 'นายเตชินทร์พัฒน์ แสงประจักร (Owner)',
        position_title: 'ผู้ดูแลระบบสูงสุด (Owner) · หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
        email: 'techinpatsangprajuk@gmail.com',
        phone: '',
        role_id: 'role-super-admin',
        department_id: 'dept-plan'
      },
      {
        id: 'usr-deputy-thanadol',
        username: 'thanadollek13',
        full_name: 'นายธนดล (ผู้ดูแลระบบรอง / Deputy Admin)',
        position_title: 'ผู้ดูแลระบบรองจาก Owner · แก้ไขและอัปเดตแบบฟอร์มต่างๆ และงานที่ได้รับมอบหมาย',
        email: 'thanadollek13@gmail.com',
        phone: '',
        role_id: 'role-deputy-admin',
        department_id: 'dept-plan'
      },
      {
        id: 'usr-lead-bamee',
        username: 'bamee.timsom',
        full_name: 'ผู้รับผิดชอบงานห้องสมุด ประชาสัมพันธ์ และเทคโนโลยีสารสนเทศ',
        position_title: 'หัวหน้างานห้องสมุดทั้งหมด งานประชาสัมพันธ์ และงานเทคโนโลยีและสารสนเทศ (IT & MIS)',
        email: 'bamee.timsom@gmail.com',
        phone: '',
        role_id: 'role-module-lead',
        department_id: 'dept-acad'
      }
    ];

    const resolvedTeamIds: Record<string, { id: string; username: string; full_name: string; position_title: string }> = {};
    for (const acc of designatedTeamAccounts) {
      const existingByEmail = await client.query(
        `SELECT id, username, full_name, position_title FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL LIMIT 1`,
        [acc.email]
      );
      if (existingByEmail.rows.length === 0) {
        await client.query(
          `INSERT INTO users (id, username, password_hash, full_name, position_title, email, phone, role_id, department_id, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
           ON CONFLICT (id) DO NOTHING`,
          [
            acc.id,
            acc.username,
            teamInitHash,
            acc.full_name,
            acc.position_title,
            acc.email.toLowerCase(),
            acc.phone,
            acc.role_id,
            acc.department_id
          ]
        );
        resolvedTeamIds[acc.email.toLowerCase()] = {
          id: acc.id,
          username: acc.username,
          full_name: acc.full_name,
          position_title: acc.position_title
        };
        bootstrapped = true;
      } else {
        const row = existingByEmail.rows[0];
        await client.query(
          `UPDATE users SET is_active = TRUE, role_id = $1 WHERE id = $2 AND role_id <> $1`,
          [acc.role_id, row.id]
        );
        resolvedTeamIds[acc.email.toLowerCase()] = {
          id: row.id,
          username: row.username,
          full_name: row.full_name,
          position_title: row.position_title
        };
      }
    }

    // 3c. Seed default module & sidebar delegations for designated team members (only if not yet configured)
    const delegationSettingRes = await client.query(
      `SELECT value FROM system_settings WHERE key = 'role_task_delegations_v1' LIMIT 1`
    );
    const existingDelegations: Record<string, any> =
      (delegationSettingRes.rows[0]?.value && typeof delegationSettingRes.rows[0].value === 'object'
        ? delegationSettingRes.rows[0].value
        : {}) || {};
    let delegationChanged = false;
    const nowIso = new Date().toISOString();

    const bameeInfo = resolvedTeamIds['bamee.timsom@gmail.com'];
    if (bameeInfo && !existingDelegations[bameeInfo.id] && !existingDelegations[bameeInfo.username]) {
      const bameeProfile = {
        person_key: bameeInfo.id,
        user_id: bameeInfo.id,
        username: bameeInfo.username,
        full_name: bameeInfo.full_name,
        position_title: bameeInfo.position_title,
        assigned_department_ids: ['dept-acad', 'dept-plan', 'dept-strategy'],
        assigned_sidebar_tabs: [
          'smart_library',
          'pr_oit_center',
          'it_mis_center',
          'server_capacity_calculator',
          'line_oa_channels',
          'operations'
        ],
        assigned_module_codes: ['MOD-ACAD-06', 'MOD-PLAN-03', 'MOD-STRAT-PR'],
        is_group_admin: false,
        group_admin_department_ids: [],
        updated_by: 'System Owner Assignment',
        updated_at: nowIso
      };
      existingDelegations[bameeInfo.id] = bameeProfile;
      existingDelegations[bameeInfo.username] = bameeProfile;
      existingDelegations[bameeInfo.full_name] = bameeProfile;
      delegationChanged = true;
    }

    const thanadolInfo = resolvedTeamIds['thanadollek13@gmail.com'];
    if (thanadolInfo && !existingDelegations[thanadolInfo.id] && !existingDelegations[thanadolInfo.username]) {
      const thanadolProfile = {
        person_key: thanadolInfo.id,
        user_id: thanadolInfo.id,
        username: thanadolInfo.username,
        full_name: thanadolInfo.full_name,
        position_title: thanadolInfo.position_title,
        assigned_department_ids: ['dept-resource', 'dept-plan', 'dept-acad', 'dept-student', 'dept-strategy'],
        assigned_sidebar_tabs: [
          'document_form_center',
          'e_saraban_audit',
          'smart_library',
          'pr_oit_center',
          'it_mis_center',
          'role_task_delegation',
          'operations',
          'workflow',
          'departments'
        ],
        assigned_module_codes: ['MOD-RESC-02', 'MOD-PLAN-01', 'MOD-PLAN-03', 'MOD-ACAD-06'],
        is_group_admin: true,
        group_admin_department_ids: ['dept-resource', 'dept-plan', 'dept-acad', 'dept-student', 'dept-strategy'],
        updated_by: 'System Owner Assignment',
        updated_at: nowIso
      };
      existingDelegations[thanadolInfo.id] = thanadolProfile;
      existingDelegations[thanadolInfo.username] = thanadolProfile;
      existingDelegations[thanadolInfo.full_name] = thanadolProfile;
      delegationChanged = true;
    }

    if (delegationChanged) {
      await client.query(
        `INSERT INTO system_settings (key, value, updated_at)
         VALUES ('role_task_delegations_v1', $1::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [JSON.stringify(existingDelegations)]
      );
    }

    // 4. Clean up legacy placeholder mock rows from earlier demo seeds (only rows with bcrypt_placeholder_seed)
    const legacyUsersRes = await client.query(
      `SELECT id FROM users WHERE password_hash = 'bcrypt_placeholder_seed' AND id <> $1`,
      [superAdminId]
    );
    if (legacyUsersRes.rows.length > 0) {
      const legacyIds = legacyUsersRes.rows.map((r) => r.id);
      await client.query(`UPDATE system_modules SET lead_user_id = $1 WHERE lead_user_id = ANY($2::varchar[])`, [
        superAdminId,
        legacyIds
      ]);
      await client.query(
        `UPDATE module_assignments SET assigned_by_user_id = $1 WHERE assigned_by_user_id = ANY($2::varchar[])`,
        [superAdminId, legacyIds]
      );
      await client.query(
        `UPDATE data_records SET created_by_user_id = $1 WHERE created_by_user_id = ANY($2::varchar[])`,
        [superAdminId, legacyIds]
      );
      await client.query(
        `UPDATE admin_permissions SET granted_by = $1 WHERE granted_by = ANY($2::varchar[])`,
        [superAdminId, legacyIds]
      );
      await client.query(
        `UPDATE system_audit_logs SET user_id = $1 WHERE user_id = ANY($2::varchar[])`,
        [superAdminId, legacyIds]
      );
      await client.query(
        `DELETE FROM users WHERE password_hash = 'bcrypt_placeholder_seed' AND id <> $1`,
        [superAdminId]
      );
      // Remove legacy mock records & mock logs seeded by old demo
      await client.query(
        `DELETE FROM data_records WHERE id IN ('rec-001','rec-002','rec-003','rec-004','rec-005','rec-006')`
      );
      await client.query(`DELETE FROM system_audit_logs WHERE id IN ('log-001','log-002','log-003')`);
    }

    // 5. Ensure organizational modules & active assignments skeleton exist (idempotent ON CONFLICT DO NOTHING)
    for (const m of initialModules) {
      await client.query(
        `INSERT INTO system_modules (id, code, name_th, name_en, description, category, icon, color, status, route_path, lead_user_id, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) ON CONFLICT (id) DO NOTHING`,
        [
          m.id,
          m.code,
          m.name_th,
          m.name_en,
          m.description,
          m.category,
          m.icon,
          m.color,
          m.status,
          m.route_path,
          superAdminId,
          m.created_at,
          m.updated_at
        ]
      );
    }

    for (const a of initialModuleAssignments) {
      await client.query(
        `INSERT INTO module_assignments (id, module_id, department_id, status, assigned_by_user_id, transfer_reason, notes, effective_date, expired_date, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT (id) DO NOTHING`,
        [
          a.id,
          a.module_id,
          a.department_id,
          a.status,
          superAdminId,
          a.transfer_reason || null,
          a.notes || null,
          a.effective_date,
          a.expired_date,
          a.created_at
        ]
      );
    }

    // 6. Ensure canonical Official Organization Chart tree exists if org_chart_nodes is empty
    const orgCntRes = await client.query('SELECT COUNT(*)::int AS cnt FROM org_chart_nodes');
    if ((orgCntRes.rows[0]?.cnt ?? 0) === 0) {
      const defaultOrgNodes: Array<{
        id: string;
        parent_id: string | null;
        node_tier: 'TOP_EXEC' | 'STAFF_UNIT' | 'DEPARTMENT' | 'SUB_UNIT';
        department_id: string | null;
        module_id: string | null;
        title_th: string;
        subtitle_th: string;
        color_theme: 'LIGHT_GREEN' | 'DARK_BLUE' | 'BLUE' | 'GOLD';
        sort_order: number;
        leader_name: string;
        leader_position: string;
      }> = [
        {
          id: 'org-top-exec',
          parent_id: null,
          node_tier: 'TOP_EXEC',
          department_id: null,
          module_id: null,
          title_th: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
          subtitle_th: 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา',
          color_theme: 'LIGHT_GREEN',
          sort_order: 1,
          leader_name: 'นางสาวสุปราณี เสาวคนธ์',
          leader_position: 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา'
        },
        {
          id: 'org-staff-sec',
          parent_id: 'org-top-exec',
          node_tier: 'STAFF_UNIT',
          department_id: 'dept-resource',
          module_id: 'mod-resc-01',
          title_th: 'งานเลขานุการและสำนักงานผู้อำนวยการ',
          subtitle_th: 'หน่วยงานสนับสนุนบริหารและประสานงานผู้อำนวยการ',
          color_theme: 'DARK_BLUE',
          sort_order: 1,
          leader_name: 'นางสาวภนิตา ศรีสวัสดิ์',
          leader_position: 'หัวหน้าสำนักงานผู้อำนวยการ'
        },
        // 5 Horizontal Department Nodes (BLUE)
        {
          id: 'org-dept-plan',
          parent_id: 'org-top-exec',
          node_tier: 'DEPARTMENT',
          department_id: 'dept-plan',
          module_id: null,
          title_th: 'กลุ่มงานแผนงานและงบประมาณ',
          subtitle_th: 'Planning and Budget Department',
          color_theme: 'BLUE',
          sort_order: 1,
          leader_name: 'นางสาววิภาวี ศรีสุวรรณ',
          leader_position: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ'
        },
        {
          id: 'org-dept-acad',
          parent_id: 'org-top-exec',
          node_tier: 'DEPARTMENT',
          department_id: 'dept-acad',
          module_id: null,
          title_th: 'กลุ่มงานวิชาการ',
          subtitle_th: 'Academic Affairs Department',
          color_theme: 'BLUE',
          sort_order: 2,
          leader_name: 'นายกิตติพงศ์ วงศ์สวัสดิ์',
          leader_position: 'หัวหน้ากลุ่มงานวิชาการ'
        },
        {
          id: 'org-dept-student',
          parent_id: 'org-top-exec',
          node_tier: 'DEPARTMENT',
          department_id: 'dept-student',
          module_id: null,
          title_th: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
          subtitle_th: 'Student Development & Affairs Department',
          color_theme: 'BLUE',
          sort_order: 3,
          leader_name: 'นายประเสริฐ ทองคำ',
          leader_position: 'หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา'
        },
        {
          id: 'org-dept-strategy',
          parent_id: 'org-top-exec',
          node_tier: 'DEPARTMENT',
          department_id: 'dept-strategy',
          module_id: null,
          title_th: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
          subtitle_th: 'Strategy and Partnerships Department',
          color_theme: 'BLUE',
          sort_order: 4,
          leader_name: 'ดร.นภัสสร เกียรติขจร',
          leader_position: 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ'
        },
        {
          id: 'org-dept-resource',
          parent_id: 'org-top-exec',
          node_tier: 'DEPARTMENT',
          department_id: 'dept-resource',
          module_id: null,
          title_th: 'กลุ่มงานบริหารทรัพยากร',
          subtitle_th: 'Resource Management Department',
          color_theme: 'BLUE',
          sort_order: 5,
          leader_name: 'นางสาวชุติมา รัตนโชติ',
          leader_position: 'หัวหน้ากลุ่มงานบริหารทรัพยากร'
        },
        // Vertical Sub-Units under Dept 1: แผนงานและงบประมาณ (GOLD)
        { id: 'org-sub-plan-1', parent_id: 'org-dept-plan', node_tier: 'SUB_UNIT', department_id: 'dept-plan', module_id: 'mod-plan-01', title_th: 'งานวางแผนและงบประมาณ', subtitle_th: 'แผนพัฒนา 5 ปี แผนปฏิบัติการประจำปี และระบบ M&E', color_theme: 'GOLD', sort_order: 1, leader_name: 'นางสาวกมลชนก พงศ์ไพบูลย์', leader_position: 'หัวหน้างานวางแผนและงบประมาณ' },
        { id: 'org-sub-plan-2', parent_id: 'org-dept-plan', node_tier: 'SUB_UNIT', department_id: 'dept-plan', module_id: 'mod-plan-02', title_th: 'งานงบประมาณและระบบกันเงิน', subtitle_th: 'คำของบประมาณ ประมาณการรายรับ-จ่าย และคุมงบประมาณ', color_theme: 'GOLD', sort_order: 2, leader_name: 'นางสาวปิยะดา เจริญทรัพย์', leader_position: 'หัวหน้างานงบประมาณ' },
        { id: 'org-sub-plan-3', parent_id: 'org-dept-plan', node_tier: 'SUB_UNIT', department_id: 'dept-plan', module_id: 'mod-plan-03', title_th: 'งานสำรวจความต้องการวัสดุฝึก/ครุภัณฑ์', subtitle_th: 'สำรวจความต้องการวัสดุฝึก 7 สาขาวิชา', color_theme: 'GOLD', sort_order: 3, leader_name: 'นายธนากร ศรีวิชัย', leader_position: 'หัวหน้างานสำรวจวัสดุฝึก' },
        { id: 'org-sub-plan-4', parent_id: 'org-dept-plan', node_tier: 'SUB_UNIT', department_id: 'dept-plan', module_id: 'mod-plan-04', title_th: 'งานควบคุมภายในและบริหารความเสี่ยง', subtitle_th: 'จัดทำรายงาน ปค.1, ปค.4, ปค.5', color_theme: 'GOLD', sort_order: 4, leader_name: 'นางสาวศิริพร วัฒนากูล', leader_position: 'หัวหน้างานควบคุมภายใน' },
        { id: 'org-sub-plan-5', parent_id: 'org-dept-plan', node_tier: 'SUB_UNIT', department_id: 'dept-plan', module_id: 'mod-plan-05', title_th: 'งานประเมินมาตรฐานประสิทธิภาพ อปท. (LPA)', subtitle_th: 'ตัวชี้วัดมาตรฐาน LPA อบจ.ระยอง', color_theme: 'GOLD', sort_order: 5, leader_name: 'นางสาวสุภาวดี รัตนพงศ์', leader_position: 'หัวหน้างานประเมิน LPA' },
        // Vertical Sub-Units under Dept 2: วิชาการ (GOLD)
        { id: 'org-sub-acad-1', parent_id: 'org-dept-acad', node_tier: 'SUB_UNIT', department_id: 'dept-acad', module_id: 'mod-acad-01', title_th: 'งานพัฒนาหลักสูตรการเรียนการสอน', subtitle_th: 'บริหารหลักสูตรสถานศึกษา 7 สาขาวิชา และตารางสอน', color_theme: 'GOLD', sort_order: 1, leader_name: 'นายณัฐพล อินทร์สว่าง', leader_position: 'หัวหน้างานพัฒนาหลักสูตรฯ' },
        { id: 'org-sub-acad-2', parent_id: 'org-dept-acad', node_tier: 'SUB_UNIT', department_id: 'dept-acad', module_id: 'mod-acad-02', title_th: 'งานนิเทศการจัดการเรียนรู้', subtitle_th: 'นิเทศการสอนและพัฒนาคุณภาพการเรียนรู้', color_theme: 'GOLD', sort_order: 2, leader_name: 'นางสาวอารยา ทองประเสริฐ', leader_position: 'หัวหน้างานนิเทศการสอน' },
        { id: 'org-sub-acad-3', parent_id: 'org-dept-acad', node_tier: 'SUB_UNIT', department_id: 'dept-acad', module_id: 'mod-acad-03', title_th: 'งานวิทยบริการและห้องสมุดดิจิทัล', subtitle_th: 'ห้องสมุด สื่อการเรียนรู้ และวิจัยในชั้นเรียน', color_theme: 'GOLD', sort_order: 3, leader_name: 'นางสาวนันทิดา ศรีมงคล', leader_position: 'หัวหน้างานวิทยบริการและห้องสมุด' },
        { id: 'org-sub-acad-4', parent_id: 'org-dept-acad', node_tier: 'SUB_UNIT', department_id: 'dept-acad', module_id: 'mod-acad-04', title_th: 'งานวัดผลและประเมินผล', subtitle_th: 'ประเมินผลการเรียน คำนวณเกรด และตรวจสอบ มส.', color_theme: 'GOLD', sort_order: 4, leader_name: 'นายวรเมธ พิทักษ์กุล', leader_position: 'หัวหน้างานวัดผลและประเมินผล' },
        { id: 'org-sub-acad-5', parent_id: 'org-dept-acad', node_tier: 'SUB_UNIT', department_id: 'dept-acad', module_id: 'mod-acad-05', title_th: 'งานทะเบียนนักเรียน นักศึกษา (ศธ.02)', subtitle_th: 'รับสมัคร ทะเบียนประวัตินักเรียน และเชื่อมข้อมูล ศธ.02', color_theme: 'GOLD', sort_order: 5, leader_name: 'นางสาวพิมพ์ชนก สุขสวัสดิ์', leader_position: 'หัวหน้างานทะเบียน' },
        { id: 'org-sub-acad-6', parent_id: 'org-dept-acad', node_tier: 'SUB_UNIT', department_id: 'dept-acad', module_id: 'mod-acad-06', title_th: 'งานประกันคุณภาพและมาตรฐานการศึกษา', subtitle_th: 'ระบบประกันคุณภาพ IQA / SAR / สมศ.', color_theme: 'GOLD', sort_order: 6, leader_name: 'นางสาวดวงกมล เลิศวิทยา', leader_position: 'หัวหน้างานประกันคุณภาพฯ' },
        { id: 'org-sub-acad-7', parent_id: 'org-dept-acad', node_tier: 'SUB_UNIT', department_id: 'dept-acad', module_id: 'mod-acad-07', title_th: 'งานอาชีวศึกษาระบบทวิภาคีและฝึกงาน', subtitle_th: 'ฝึกประสบการณ์วิชาชีพและทวิศึกษา', color_theme: 'GOLD', sort_order: 7, leader_name: 'นายพงศกร วัฒนชัย', leader_position: 'หัวหน้างานอาชีวศึกษาระบบทวิภาคี' },
        // Vertical Sub-Units under Dept 3: พัฒนานักเรียน นักศึกษา (GOLD)
        { id: 'org-sub-stud-1', parent_id: 'org-dept-student', node_tier: 'SUB_UNIT', department_id: 'dept-student', module_id: 'mod-stud-01', title_th: 'งานกิจกรรมนักเรียน นักศึกษา (อวท./ลูกเสือ/รด.)', subtitle_th: 'กิจกรรมหน้าเสาธง องค์การนักวิชาชีพฯ ลูกเสือ และ รด.', color_theme: 'GOLD', sort_order: 1, leader_name: 'นายเกรียงไกร ชัยมงคล', leader_position: 'หัวหน้างานกิจกรรมนักเรียนฯ' },
        { id: 'org-sub-stud-2', parent_id: 'org-dept-student', node_tier: 'SUB_UNIT', department_id: 'dept-student', module_id: 'mod-stud-02', title_th: 'งานปกครองและวินัยนักเรียน นักศึกษา', subtitle_th: 'ดูแลระเบียบวินัย คะแนนความประพฤติ และความปลอดภัย', color_theme: 'GOLD', sort_order: 2, leader_name: 'ว่าที่ ร.ต. ทรงพล เดชะคุปต์', leader_position: 'หัวหน้างานปกครอง' },
        { id: 'org-sub-stud-3', parent_id: 'org-dept-student', node_tier: 'SUB_UNIT', department_id: 'dept-student', module_id: 'mod-stud-03', title_th: 'งานสวัสดิการพยาบาลและทุนการศึกษา', subtitle_th: 'ทุนการศึกษา กยศ. ประกันอุบัติเหตุ และห้องพยาบาล', color_theme: 'GOLD', sort_order: 3, leader_name: 'นางสาวมณีรัตน์ ศรีสะอาด', leader_position: 'หัวหน้างานสวัสดิการนักเรียนฯ' },
        { id: 'org-sub-stud-4', parent_id: 'org-dept-student', node_tier: 'SUB_UNIT', department_id: 'dept-student', module_id: 'mod-stud-04', title_th: 'งานแนะแนวอาชีพและการจัดหางาน (เยี่ยมบ้าน GPS)', subtitle_th: 'แนะแนวศึกษาต่อ อาชีพ เยี่ยมบ้านนักเรียน และแผน IEP', color_theme: 'GOLD', sort_order: 4, leader_name: 'นางสาวกุลธิดา วงศ์สุวรรณ', leader_position: 'หัวหน้างานแนะแนวอาชีพฯ' },
        { id: 'org-sub-stud-5', parent_id: 'org-dept-student', node_tier: 'SUB_UNIT', department_id: 'dept-student', module_id: 'mod-stud-05', title_th: 'งานครูที่ปรึกษาและประสานงานผู้ปกครอง', subtitle_th: 'ดูแลนักเรียนรายห้องและรายงานผู้ปกครอง', color_theme: 'GOLD', sort_order: 5, leader_name: 'นางสาวพรทิพย์ จันทร์เพ็ญ', leader_position: 'หัวหน้างานครูที่ปรึกษา' },
        // Vertical Sub-Units under Dept 4: กลยุทธ์และความร่วมมือ (GOLD)
        { id: 'org-sub-strat-1', parent_id: 'org-dept-strategy', node_tier: 'SUB_UNIT', department_id: 'dept-strategy', module_id: 'mod-strat-01', title_th: 'งานความร่วมมือและเครือข่ายสถานประกอบการ (MOU)', subtitle_th: 'บริหารความร่วมมือภาครัฐ เอกชน และอุตสาหกรรม EEC', color_theme: 'GOLD', sort_order: 1, leader_name: 'นายอัครเดช บวรศักดิ์', leader_position: 'หัวหน้างานความร่วมมือ' },
        { id: 'org-sub-strat-2', parent_id: 'org-dept-strategy', node_tier: 'SUB_UNIT', department_id: 'dept-strategy', module_id: 'mod-strat-02', title_th: 'งานศูนย์ทดสอบมาตรฐานฝีมือแรงงานและคุณวุฒิวิชาชีพ', subtitle_th: 'ทดสอบมาตรฐานฝีมือแรงงานและรับรองสมรรถนะวิชาชีพ', color_theme: 'GOLD', sort_order: 2, leader_name: 'นายธีรภัทร รุ่งเรือง', leader_position: 'หัวหน้างานศูนย์ทดสอบฯ' },
        { id: 'org-sub-strat-3', parent_id: 'org-dept-strategy', node_tier: 'SUB_UNIT', department_id: 'dept-strategy', module_id: 'mod-strat-03', title_th: 'งานวิจัย พัฒนานวัตกรรม และศูนย์บ่มเพาะวิสาหกิจ', subtitle_th: 'สิ่งประดิษฐ์คนรุ่นใหม่ นวัตกรรม และศูนย์บ่มเพาะฯ', color_theme: 'GOLD', sort_order: 3, leader_name: 'นางสาววรรณวิภา โชติช่วง', leader_position: 'หัวหน้างานศูนย์บ่มเพาะวิสาหกิจ' },
        { id: 'org-sub-strat-4', parent_id: 'org-dept-strategy', node_tier: 'SUB_UNIT', department_id: 'dept-strategy', module_id: null, title_th: 'งานประชาสัมพันธ์และสื่อสารองค์กร', subtitle_th: 'เผยแพร่ข่าวสารและภาพลักษณ์สถานศึกษา', color_theme: 'GOLD', sort_order: 4, leader_name: 'นางสาวพัชรีภรณ์ สายชล', leader_position: 'หัวหน้างานประชาสัมพันธ์' },
        // Vertical Sub-Units under Dept 5: บริหารทรัพยากร (GOLD)
        { id: 'org-sub-resc-1', parent_id: 'org-dept-resource', node_tier: 'SUB_UNIT', department_id: 'dept-resource', module_id: 'mod-resc-01', title_th: 'งานบริหารงานทั่วไปและสารบรรณ (e-Saraban)', subtitle_th: 'ธุรการ สารบรรณอิเล็กทรอนิกส์ และรับ-ส่งหนังสือราชการ', color_theme: 'GOLD', sort_order: 1, leader_name: 'นางสาวภนิตา ศรีสวัสดิ์', leader_position: 'หัวหน้างานบริหารงานทั่วไป' },
        { id: 'org-sub-resc-2', parent_id: 'org-dept-resource', node_tier: 'SUB_UNIT', department_id: 'dept-resource', module_id: 'mod-resc-02', title_th: 'งานบุคลากรและพัฒนาทรัพยากรบุคคล (HRIS)', subtitle_th: 'ทะเบียนประวัติบุคลากร การลา และประเมินผลการปฏิบัติงาน', color_theme: 'GOLD', sort_order: 2, leader_name: 'นางสาวรัตนาภรณ์ มีสุข', leader_position: 'หัวหน้างานบุคลากร' },
        { id: 'org-sub-resc-3', parent_id: 'org-dept-resource', node_tier: 'SUB_UNIT', department_id: 'dept-resource', module_id: 'mod-resc-03', title_th: 'งานพัสดุและทะเบียนสินทรัพย์ครุภัณฑ์', subtitle_th: 'จัดซื้อจัดจ้าง ตรวจรับพัสดุ และครุภัณฑ์ QR Code', color_theme: 'GOLD', sort_order: 3, leader_name: 'นายอนุชา วงศ์เจริญ', leader_position: 'หัวหน้างานพัสดุ' },
        { id: 'org-sub-resc-4', parent_id: 'org-dept-resource', node_tier: 'SUB_UNIT', department_id: 'dept-resource', module_id: 'mod-resc-04', title_th: 'งานการเงินและบัญชี', subtitle_th: 'รับ-จ่ายเงิน ฎีกาเบิกจ่าย และรายงานการเงิน อบจ.', color_theme: 'GOLD', sort_order: 4, leader_name: 'นางสาวเบญจมาศ ทองดี', leader_position: 'หัวหน้างานการเงินและบัญชี' },
        { id: 'org-sub-resc-5', parent_id: 'org-dept-resource', node_tier: 'SUB_UNIT', department_id: 'dept-resource', module_id: 'mod-resc-05', title_th: 'งานอาคารสถานที่ ยานพาหนะ และติดตามพิกัด GPS', subtitle_th: 'ดูแลอาคารสถานที่ จองรถราชการ และระบบติดตามพิกัด GPS', color_theme: 'GOLD', sort_order: 5, leader_name: 'นายสมศักดิ์ พิทักษ์ทรัพย์', leader_position: 'หัวหน้างานอาคารสถานที่และยานพาหนะ' },
        { id: 'org-sub-resc-6', parent_id: 'org-dept-resource', node_tier: 'SUB_UNIT', department_id: 'dept-resource', module_id: 'mod-resc-06', title_th: 'งานศูนย์ข้อมูลสารสนเทศและคำสั่งราชการ', subtitle_th: 'บริหารระบบเครือข่าย ฐานข้อมูล และจัดทำคำสั่งแต่งตั้ง', color_theme: 'GOLD', sort_order: 6, leader_name: 'นายเตชินท์ แสงประจักษ์', leader_position: 'หัวหน้างานศูนย์ข้อมูลสารสนเทศ' }
      ];

      for (const n of defaultOrgNodes) {
        await client.query(
          `INSERT INTO org_chart_nodes (
             id, parent_id, node_tier, department_id, module_id,
             title_th, subtitle_th, color_theme, sort_order,
             leader_name, leader_position, staff_members
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, '[]'::jsonb)
           ON CONFLICT (id) DO NOTHING`,
          [
            n.id,
            n.parent_id,
            n.node_tier,
            n.department_id,
            n.module_id,
            n.title_th,
            n.subtitle_th,
            n.color_theme,
            n.sort_order,
            n.leader_name,
            n.leader_position
          ]
        );
      }
      bootstrapped = true;
    }

    // Ensure Top Executive box always reflects Acting Director Supranee Saowakon if still set to generic placeholder
    await client.query(
      `UPDATE org_chart_nodes
       SET leader_name = 'นางสาวสุปราณี เสาวคนธ์',
           subtitle_th = 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา',
           leader_position = 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา'
       WHERE id = 'org-top-exec'
         AND (leader_name = '' OR leader_name = 'ผู้อำนวยการวิทยาลัย' OR leader_name = 'นายสมเกียรติ สว่างอารมณ์')`
    );

    await client.query('COMMIT');
    return bootstrapped;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
}

export async function initPostgresDatabase(): Promise<typeof lastInitState> {
  ensureLocalStorageDirectories();

  if (!dbConfig.configured || !pgPool) {
    lastInitState = {
      connected: false,
      configured: false,
      mode: 'POSTGRES_DISCONNECTED',
      schemaInitialized: false,
      autoMigrateError: null,
      seeded: false,
      pgVersion: null,
      lastCheckedAt: new Date().toISOString(),
      error: 'Database env not configured (DATABASE_URL / DB_HOST unset or "none")'
    };
    console.warn('[PostgreSQL Not Configured] Set DATABASE_URL or DB_HOST to connect to Supabase PostgreSQL.');
    return lastInitState;
  }

  let client: pg.PoolClient | null = null;
  try {
    client = await pgPool.connect();
    const verRes = await client.query('SELECT version() AS ver');
    const pgVersion = verRes.rows[0]?.ver || 'PostgreSQL';

    const migrateResult = await runSafeAutoMigrate(client);
    let bootstrapped = false;
    try {
      bootstrapped = await bootstrapStructureAndSuperAdmin(client);
    } catch (bootErr: any) {
      console.warn('[PostgreSQL Bootstrap Warning]', bootErr?.message || bootErr);
    }

    lastInitState = {
      connected: true,
      configured: true,
      mode: 'POSTGRES_CONNECTED',
      schemaInitialized: migrateResult.ok,
      autoMigrateError: migrateResult.error,
      seeded: bootstrapped,
      pgVersion,
      lastCheckedAt: new Date().toISOString(),
      error: migrateResult.error
    };
    console.log(
      `[Supabase PostgreSQL${dbConfig.isPooler ? ' Session Pooler' : ''}] Connected (${dbConfig.host}:${dbConfig.port}/${dbConfig.database}) | SSL: ${dbConfig.ssl ? 'rejectUnauthorized=false' : 'disabled'} | AutoMigrate: ${migrateResult.ok ? 'OK' : 'PARTIAL'}`
    );
    return lastInitState;
  } catch (err: any) {
    lastInitState = {
      connected: false,
      configured: true,
      mode: 'POSTGRES_DISCONNECTED',
      schemaInitialized: false,
      autoMigrateError: null,
      seeded: false,
      pgVersion: null,
      lastCheckedAt: new Date().toISOString(),
      error: err?.message || 'Database connection failed'
    };
    console.warn(`[PostgreSQL Init Error] ${lastInitState.error}`);
    return lastInitState;
  } finally {
    if (client) {
      try {
        client.release();
      } catch {
        // Ignore release error
      }
    }
  }
}

export async function getDbConnectionStatus() {
  const storage = ensureLocalStorageDirectories();
  let tableCounts: Record<string, number> = {};
  let liveOk = false;
  let pgVersion = lastInitState.pgVersion;
  let errMsg: string | null = dbConfig.configured
    ? null
    : 'Database env not configured (DATABASE_URL / DB_HOST unset or "none")';
  let tableQueryWarning: string | null = null;

  if (pgPool && dbConfig.configured) {
    try {
      const dbProbePromise = (async () => {
        const verRes = await pgPool!.query('SELECT version() AS ver');
        liveOk = true;
        pgVersion = verRes.rows[0]?.ver || pgVersion;

        try {
          const res = await pgPool!.query(`
            SELECT
              (SELECT COUNT(*)::int FROM departments) AS departments,
              (SELECT COUNT(*)::int FROM system_modules) AS system_modules,
              (SELECT COUNT(*)::int FROM module_assignments WHERE status = 'ACTIVE') AS active_assignments,
              (SELECT COUNT(*)::int FROM data_records) AS data_records,
              (SELECT COUNT(*)::int FROM users) AS users,
              (SELECT COUNT(*)::int FROM tasks) AS tasks,
              (SELECT COUNT(*)::int FROM documents) AS documents,
              (SELECT COUNT(*)::int FROM majors) AS majors,
              (SELECT COUNT(*)::int FROM students) AS students
          `);
          const row = res.rows[0];
          tableCounts = {
            departments: row.departments,
            system_modules: row.system_modules,
            active_assignments: row.active_assignments,
            data_records: row.data_records,
            users: row.users,
            tasks: row.tasks,
            documents: row.documents,
            majors: row.majors,
            students: row.students
          };
        } catch (tableErr: any) {
          tableQueryWarning = tableErr?.message || 'Tables not initialized yet';
        }
      })();

      await Promise.race([
        dbProbePromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Database health check timed out after 2.5s')), 2500)
        )
      ]);
    } catch (err: any) {
      liveOk = false;
      errMsg = err?.message || 'Database connection/query failed';
    }
  }

  const jwtSecret = getEnvString('JWT_SECRET');
  const encryptionKey = getEnvString('ENCRYPTION_MASTER_KEY');

  return {
    database: {
      configured: dbConfig.configured,
      connected: liveOk,
      mode: liveOk ? 'POSTGRES_CONNECTED' : 'POSTGRES_DISCONNECTED',
      pooler_mode: dbConfig.isPooler,
      is_supabase: dbConfig.isSupabase,
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      name: dbConfig.database,
      ssl: dbConfig.ssl,
      ssl_reject_unauthorized: dbConfig.ssl ? false : null,
      pg_version: pgVersion,
      auto_migrate_ok: lastInitState.schemaInitialized,
      auto_migrate_error: lastInitState.autoMigrateError || tableQueryWarning,
      table_counts: tableCounts,
      error: errMsg || lastInitState.autoMigrateError || tableQueryWarning
    },
    storage: {
      driver: storage.driver,
      local_path: storage.rootPath,
      ready: storage.ready
    },
    security: {
      jwt_secret_configured: Boolean(jwtSecret && jwtSecret.length >= 32),
      encryption_master_key_configured: Boolean(encryptionKey && encryptionKey.length >= 32)
    },
    checked_at: new Date().toISOString()
  };
}
