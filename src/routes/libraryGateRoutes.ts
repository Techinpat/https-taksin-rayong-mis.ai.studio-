/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * TRCT Smart Library Gate & SLiMS Integration Routes
 * เชื่อมโยงตาราง Supabase / PostgreSQL:
 * - gate_devices (SGT10001, FGT10001)
 * - gate_events (IN, OUT, PASS, ALARM, MEMBER_ALLOW, MEMBER_DENY)
 * - gate_commands (ALARM, WARNING, MUTE, READER_ON, READER_OFF, READER_RESTART, FLAP_MODE)
 * - gate_today_summary (View)
 * - test_books, test_members
 */

import crypto from 'crypto';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { pgPool } from '../db/postgresPool.ts';
import { dbGetSetting, type EnrichedUser } from '../db/pgRepository.ts';
import type { SystemAuditLog } from '../types/schema.ts';

export interface LibraryGateRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
}

function getBangkokDateKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
}

const VALID_COMMANDS = new Set([
  'ALARM',
  'WARNING',
  'MUTE',
  'READER_ON',
  'READER_OFF',
  'READER_RESTART',
  'FLAP_MODE'
]);

const VALID_EVENT_TYPES = new Set([
  'IN',
  'OUT',
  'PASS',
  'ALARM',
  'MEMBER_ALLOW',
  'MEMBER_DENY'
]);

function canManageLibraryGate(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (user.login_mode === 'EXTERNAL_GUEST') return false;
  const roleCode = String(user.role_code || '').toUpperCase();
  if (['SUPER_ADMIN', 'DEPUTY_ADMIN', 'ADMIN', 'LIBRARIAN'].includes(roleCode)) {
    return true;
  }
  const titleText = `${user.position_title || ''} ${user.username || ''} ${user.full_name || ''} ${user.email || ''}`;
  const isLibrarianTitle = /บรรณารักษ์|ห้องสมุด|วิทยบริการ|librarian|library/i.test(titleText);
  const isAcadStaff =
    user.department_id === 'dept-acad' &&
    ['DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF'].includes(roleCode);

  if (isLibrarianTitle && ['DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF', 'TEACHER'].includes(roleCode)) {
    return true;
  }
  return isAcadStaff;
}

async function canManageLibraryGateAsync(user: EnrichedUser | null): Promise<boolean> {
  if (!user) return false;
  if (canManageLibraryGate(user)) return true;
  try {
    const delegations = await dbGetSetting<Record<string, any>>('role_task_delegations_v1', {});
    const prof = delegations[user.id] || delegations[user.username] || delegations[user.full_name];
    const tabs: string[] = Array.isArray(prof?.assigned_sidebar_tabs) ? prof.assigned_sidebar_tabs : [];
    const mods: string[] = Array.isArray(prof?.assigned_module_codes) ? prof.assigned_module_codes : [];
    return tabs.includes('smart_library') || mods.includes('MOD-ACAD-06');
  } catch {
    return false;
  }
}

function resolvePublicSupabaseEnv(): {
  supabaseUrl: string;
  supabaseAnonKey: string;
  configured: boolean;
} {
  let rawUrl = (
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  if (!rawUrl && process.env.DATABASE_URL) {
    const refMatch =
      process.env.DATABASE_URL.match(/postgres\.([a-z0-9]{15,30})/i) ||
      process.env.DATABASE_URL.match(/db\.([a-z0-9]{15,30})\.supabase\.co/i);
    if (refMatch?.[1]) {
      rawUrl = `https://${refMatch[1]}.supabase.co`;
    }
  }

  const anonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const validUrl =
    rawUrl.startsWith('http') &&
    !rawUrl.includes('YOUR_PROJECT_REF') &&
    rawUrl !== 'https://supabase.co';
  const validAnon = anonKey.length >= 20 && !anonKey.includes('YOUR_SUPABASE_ANON_KEY');

  return {
    supabaseUrl: validUrl ? rawUrl : '',
    supabaseAnonKey: validAnon ? anonKey : '',
    configured: validUrl && validAnon
  };
}

let schemaEnsured = false;

async function ensureGateSchemaIfConnected(): Promise<boolean> {
  if (!pgPool) return false;
  if (schemaEnsured) return true;

  const client = await pgPool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.gate_devices (
        gate_name TEXT PRIMARY KEY,
        device_type TEXT NOT NULL CHECK (device_type IN ('SECURITY_GATE', 'FLAP_GATE')),
        location TEXT DEFAULT '',
        is_online BOOLEAN NOT NULL DEFAULT FALSE,
        cpu_temp DOUBLE PRECISION,
        readers JSONB DEFAULT '[]'::jsonb,
        arduinos JSONB DEFAULT '[]'::jsonb,
        flap_status JSONB DEFAULT '{}'::jsonb,
        last_seen_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.gate_events (
        id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        gate_name TEXT NOT NULL,
        device_type TEXT NOT NULL DEFAULT 'SECURITY_GATE',
        event_type TEXT NOT NULL CHECK (event_type IN ('IN', 'OUT', 'PASS', 'ALARM', 'MEMBER_ALLOW', 'MEMBER_DENY')),
        barcode_or_card TEXT NOT NULL DEFAULT '',
        item_title TEXT,
        detail JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.gate_commands (
        id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
        gate_name TEXT NOT NULL,
        command TEXT NOT NULL CHECK (command IN ('ALARM', 'WARNING', 'MUTE', 'READER_ON', 'READER_OFF', 'READER_RESTART', 'FLAP_MODE')),
        payload JSONB DEFAULT '{}'::jsonb,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'error')),
        result TEXT,
        requested_by TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        executed_at TIMESTAMPTZ
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.test_books (
        barcode TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        is_borrowed BOOLEAN NOT NULL DEFAULT FALSE,
        borrower_id TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.test_members (
        member_id TEXT PRIMARY KEY,
        member_name TEXT NOT NULL,
        member_type TEXT NOT NULL DEFAULT 'นักศึกษา',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        expire_date DATE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const viewCheck = await client.query(`SELECT to_regclass('public.gate_today_summary') AS rel`);
    if (!viewCheck.rows[0]?.rel) {
      await client.query(`
        CREATE VIEW public.gate_today_summary AS
        SELECT
          gate_name,
          COUNT(*) FILTER (WHERE event_type = 'IN')::int AS in_count,
          COUNT(*) FILTER (WHERE event_type = 'OUT')::int AS out_count,
          COUNT(*) FILTER (WHERE event_type = 'ALARM')::int AS alarm_count,
          COUNT(*) FILTER (WHERE event_type = 'PASS')::int AS pass_count,
          COUNT(*) FILTER (WHERE event_type = 'MEMBER_ALLOW')::int AS member_allow_count,
          COUNT(*) FILTER (WHERE event_type = 'MEMBER_DENY')::int AS member_deny_count
        FROM public.gate_events
        WHERE created_at >= (date_trunc('day', NOW() AT TIME ZONE 'Asia/Bangkok') AT TIME ZONE 'Asia/Bangkok')
        GROUP BY gate_name;
      `);
    }

    // Seed baseline devices only if empty
    const devCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.gate_devices`);
    if ((devCount.rows[0]?.cnt ?? 0) === 0) {
      await client.query(`
        INSERT INTO public.gate_devices (gate_name, device_type, location, is_online, cpu_temp, readers, arduinos, flap_status, last_seen_at, updated_at)
        VALUES
          (
            'SGT10001',
            'SECURITY_GATE',
            'ประตูทางเข้า-ออก อาคารห้องสมุด ชั้น 1 (RFID Security Gate)',
            TRUE,
            46.4,
            '[{"id":"RDR-01","name":"UHF/HF RFID Antenna Left","status":"ACTIVE","power_dbm":27},{"id":"RDR-02","name":"UHF/HF RFID Antenna Right","status":"ACTIVE","power_dbm":27}]'::jsonb,
            '[{"id":"ARD-SGT-01","port":"/dev/ttyUSB0","role":"IR People Counter & Alarm Relay","status":"CONNECTED"}]'::jsonb,
            '{}'::jsonb,
            NOW(),
            NOW()
          ),
          (
            'FGT10001',
            'FLAP_GATE',
            'ช่องทางสแกนบัตรสมาชิกเข้าห้องสมุด (Flap Barrier Gate)',
            TRUE,
            42.8,
            '[{"id":"CARD-IN","name":"Mifare/Barcode Reader (Entry)","status":"ACTIVE"},{"id":"CARD-OUT","name":"Mifare/Barcode Reader (Exit)","status":"ACTIVE"}]'::jsonb,
            '[{"id":"ARD-FGT-01","port":"/dev/ttyACM0","role":"Flap Motor & IR Safety Beam","status":"CONNECTED"}]'::jsonb,
            '{"mode":"RFID card","direction":"In/Out","barrier_state":"CLOSED","safety_beam":"CLEAR"}'::jsonb,
            NOW(),
            NOW()
          )
        ON CONFLICT (gate_name) DO NOTHING;
      `);
    }

    // Seed baseline test_books only if empty
    const bookCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.test_books`);
    if ((bookCount.rows[0]?.cnt ?? 0) === 0) {
      await client.query(`
        INSERT INTO public.test_books (barcode, title, is_borrowed, borrower_id, updated_at)
        VALUES
          ('00667', 'คู่มือระบบส่งกำลังและยานยนต์ไฟฟ้า EV', TRUE, '67301430001', NOW()),
          ('00668', 'การเขียนโปรแกรม PLC อุตสาหกรรมขั้นสูง', FALSE, NULL, NOW()),
          ('00105', 'งานเชื่อมโลหะด้วยไฟฟ้าและการตรวจสอบรอยเชื่อมมาตรฐานสากล', FALSE, NULL, NOW())
        ON CONFLICT (barcode) DO NOTHING;
      `);
    }

    // Seed baseline test_members only if empty
    const memberCount = await client.query(`SELECT COUNT(*)::int AS cnt FROM public.test_members`);
    if ((memberCount.rows[0]?.cnt ?? 0) === 0) {
      await client.query(`
        INSERT INTO public.test_members (member_id, member_name, member_type, is_active, expire_date, updated_at)
        VALUES
          ('67301430001', 'นายกิตติพงศ์ วงศ์สุวรรณ', 'นักศึกษา ปวส.', TRUE, '2027-03-31', NOW()),
          ('67201040002', 'นายธนกร ศรีสวัสดิ์', 'นักศึกษา ปวช.', TRUE, '2027-03-31', NOW()),
          ('00991', 'นายทดสอบ บัตรหมดอายุ', 'สมาชิกบุคคลภายนอก', FALSE, '2025-12-31', NOW())
        ON CONFLICT (member_id) DO NOTHING;
      `);
    }

    schemaEnsured = true;
    return true;
  } catch (err) {
    console.warn('[Library Gate Schema Warning]', err);
    return false;
  } finally {
    client.release();
  }
}

// -----------------------------------------------------------------------------
// In-Memory Preview Store (Used strictly when DATABASE_URL is not configured in sandbox)
// -----------------------------------------------------------------------------
interface FallbackStore {
  devices: any[];
  events: any[];
  commands: any[];
  testBooks: any[];
  testMembers: any[];
}

function createInitialFallbackStore(): FallbackStore {
  const now = Date.now();
  const isoAgo = (minutes: number) => new Date(now - minutes * 60 * 1000).toISOString();
  const dayAgo = (days: number, hour = 10) => {
    const d = new Date(now - days * 24 * 60 * 60 * 1000);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };

  return {
    devices: [
      {
        gate_name: 'SGT10001',
        device_type: 'SECURITY_GATE',
        location: 'ประตูทางเข้า-ออก อาคารห้องสมุด ชั้น 1 (RFID Security Gate)',
        is_online: true,
        cpu_temp: 46.2,
        readers: [
          { id: 'RDR-01', name: 'เสาซ้าย (RFID Reader A)', status: 'ACTIVE', power_dbm: 27 },
          { id: 'RDR-02', name: 'เสาขวา (RFID Reader B)', status: 'ACTIVE', power_dbm: 27 }
        ],
        arduinos: [
          { id: 'ARD-SGT-01', port: '/dev/ttyUSB0', role: 'IR Counter & Buzzer Relay', status: 'CONNECTED' }
        ],
        flap_status: {},
        last_seen_at: new Date(now - 12 * 1000).toISOString(),
        updated_at: new Date(now - 12 * 1000).toISOString()
      },
      {
        gate_name: 'FGT10001',
        device_type: 'FLAP_GATE',
        location: 'ช่องทางสแกนบัตรสมาชิกเข้าห้องสมุด (Flap Barrier Gate)',
        is_online: true,
        cpu_temp: 42.5,
        readers: [
          { id: 'CARD-IN', name: 'เครื่องอ่านบัตรฝั่งเข้า', status: 'ACTIVE' },
          { id: 'CARD-OUT', name: 'เครื่องอ่านบัตรฝั่งออก', status: 'ACTIVE' }
        ],
        arduinos: [
          { id: 'ARD-FGT-01', port: '/dev/ttyACM0', role: 'Flap Motor Controller', status: 'CONNECTED' }
        ],
        flap_status: {
          mode: 'RFID card',
          direction: 'In/Out',
          barrier_state: 'READY',
          safety_beam: 'CLEAR'
        },
        last_seen_at: new Date(now - 9 * 1000).toISOString(),
        updated_at: new Date(now - 9 * 1000).toISOString()
      }
    ],
    events: [
      {
        id: 'evt-001',
        gate_name: 'SGT10001',
        device_type: 'SECURITY_GATE',
        event_type: 'IN',
        barcode_or_card: '',
        item_title: 'ตรวจนับผู้เข้าห้องสมุดผ่านเซ็นเซอร์ IR',
        detail: { source: 'IR_SENSOR', direction: 'IN' },
        created_at: isoAgo(3)
      },
      {
        id: 'evt-002',
        gate_name: 'FGT10001',
        device_type: 'FLAP_GATE',
        event_type: 'MEMBER_ALLOW',
        barcode_or_card: '67301430001',
        item_title: 'นายกิตติพงศ์ วงศ์สุวรรณ (ปวส.1 เทคนิคยานยนต์ไฟฟ้า)',
        detail: { direction: 'IN', member_type: 'นักศึกษา ปวส.' },
        created_at: isoAgo(5)
      },
      {
        id: 'evt-003',
        gate_name: 'SGT10001',
        device_type: 'SECURITY_GATE',
        event_type: 'PASS',
        barcode_or_card: '00667',
        item_title: 'คู่มือระบบส่งกำลังและยานยนต์ไฟฟ้า EV',
        detail: { is_borrowed: true, slims_status: 'CHECKED_OUT' },
        created_at: isoAgo(8)
      },
      {
        id: 'evt-004',
        gate_name: 'SGT10001',
        device_type: 'SECURITY_GATE',
        event_type: 'OUT',
        barcode_or_card: '',
        item_title: 'ตรวจนับผู้ออกจากห้องสมุดผ่านเซ็นเซอร์ IR',
        detail: { source: 'IR_SENSOR', direction: 'OUT' },
        created_at: isoAgo(11)
      },
      {
        id: 'evt-005',
        gate_name: 'SGT10001',
        device_type: 'SECURITY_GATE',
        event_type: 'ALARM',
        barcode_or_card: '00668',
        item_title: 'การเขียนโปรแกรม PLC อุตสาหกรรมขั้นสูง',
        detail: { is_borrowed: false, reason: 'หนังสือยังไม่ผ่านการทำรายการยืม' },
        created_at: isoAgo(24)
      },
      {
        id: 'evt-006',
        gate_name: 'FGT10001',
        device_type: 'FLAP_GATE',
        event_type: 'MEMBER_ALLOW',
        barcode_or_card: '67201040002',
        item_title: 'นายธนกร ศรีสวัสดิ์ (ปวช.2 ช่างไฟฟ้ากำลัง)',
        detail: { direction: 'IN' },
        created_at: isoAgo(40)
      },
      {
        id: 'evt-007',
        gate_name: 'FGT10001',
        device_type: 'FLAP_GATE',
        event_type: 'MEMBER_DENY',
        barcode_or_card: '00991',
        item_title: 'บัตรสมาชิกหมดอายุ / ถูกระงับสิทธิ์',
        detail: { reason: 'EXPIRED_OR_INACTIVE' },
        created_at: isoAgo(58)
      },
      {
        id: 'evt-008',
        gate_name: 'SGT10001',
        device_type: 'SECURITY_GATE',
        event_type: 'IN',
        barcode_or_card: '',
        item_title: 'ตรวจนับผู้เข้าห้องสมุดผ่านเซ็นเซอร์ IR',
        detail: { source: 'IR_SENSOR' },
        created_at: dayAgo(1, 10)
      },
      {
        id: 'evt-009',
        gate_name: 'SGT10001',
        device_type: 'SECURITY_GATE',
        event_type: 'IN',
        barcode_or_card: '',
        item_title: 'ตรวจนับผู้เข้าห้องสมุดผ่านเซ็นเซอร์ IR',
        detail: { source: 'IR_SENSOR' },
        created_at: dayAgo(2, 11)
      },
      {
        id: 'evt-010',
        gate_name: 'SGT10001',
        device_type: 'SECURITY_GATE',
        event_type: 'IN',
        barcode_or_card: '',
        item_title: 'ตรวจนับผู้เข้าห้องสมุดผ่านเซ็นเซอร์ IR',
        detail: { source: 'IR_SENSOR' },
        created_at: dayAgo(3, 14)
      }
    ],
    commands: [
      {
        id: 'cmd-001',
        gate_name: 'SGT10001',
        command: 'MUTE',
        payload: { source: 'LIBRARIAN_CONSOLE' },
        status: 'done',
        result: 'ปิดเสียงสัญญาณเตือน SGT10001 เรียบร้อย',
        requested_by: 'usr-admin',
        created_at: isoAgo(22),
        executed_at: isoAgo(22)
      },
      {
        id: 'cmd-002',
        gate_name: 'FGT10001',
        command: 'FLAP_MODE',
        payload: { mode: 'RFID card', direction: 'In/Out' },
        status: 'done',
        result: 'ตั้งค่าช่องทาง RFID card (In/Out) สำเร็จ',
        requested_by: 'usr-admin',
        created_at: isoAgo(95),
        executed_at: isoAgo(95)
      }
    ],
    testBooks: [
      {
        barcode: '00667',
        title: 'คู่มือระบบส่งกำลังและยานยนต์ไฟฟ้า EV',
        is_borrowed: true,
        borrower_id: '67301430001',
        updated_at: isoAgo(15)
      },
      {
        barcode: '00668',
        title: 'การเขียนโปรแกรม PLC อุตสาหกรรมขั้นสูง',
        is_borrowed: false,
        borrower_id: null,
        updated_at: isoAgo(30)
      },
      {
        barcode: '00105',
        title: 'งานเชื่อมโลหะด้วยไฟฟ้าและการตรวจสอบรอยเชื่อมมาตรฐานสากล',
        is_borrowed: false,
        borrower_id: null,
        updated_at: isoAgo(120)
      }
    ],
    testMembers: [
      {
        member_id: '67301430001',
        member_name: 'นายกิตติพงศ์ วงศ์สุวรรณ',
        member_type: 'นักศึกษา ปวส.',
        is_active: true,
        expire_date: '2027-03-31',
        updated_at: isoAgo(30)
      },
      {
        member_id: '67201040002',
        member_name: 'นายธนกร ศรีสวัสดิ์',
        member_type: 'นักศึกษา ปวช.',
        is_active: true,
        expire_date: '2027-03-31',
        updated_at: isoAgo(45)
      },
      {
        member_id: '00991',
        member_name: 'นายทดสอบ บัตรหมดอายุ',
        member_type: 'สมาชิกบุคคลภายนอก',
        is_active: false,
        expire_date: '2025-12-31',
        updated_at: isoAgo(60)
      }
    ]
  };
}

const fallbackStore = createInitialFallbackStore();

export function createLibraryGateRouter(deps: LibraryGateRouterDeps): Router {
  const router = Router();

  // Public Supabase client config (ANON_KEY only, NEVER service_role)
  router.get('/library-gate/public-config', (_req: Request, res: Response) => {
    const pub = resolvePublicSupabaseEnv();
    return res.json({ success: true, data: pub });
  });

  // System Readiness & Mode Status
  router.get('/library-gate/readiness', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    const pub = resolvePublicSupabaseEnv();
    const pgReady = await ensureGateSchemaIfConnected();
    const slimsMode =
      String(process.env.SLIMS_MODE || 'SUPABASE_TEST').toUpperCase() === 'SLIMS_PRODUCTION'
        ? 'SLIMS_PRODUCTION'
        : 'SUPABASE_TEST';
    const slimsBaseUrl = String(process.env.SLIMS_BASE_URL || 'http://slims.trct.ac.th').trim();

    return res.json({
      success: true,
      data: {
        pgConnected: pgReady,
        slimsMode,
        slimsBaseUrl,
        supabaseConfigured: pub.configured,
        supabaseUrl: pub.supabaseUrl
      }
    });
  });

  // 1. gate_devices
  router.get('/library-gate/devices', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    try {
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `SELECT gate_name, device_type, location, is_online, cpu_temp, readers, arduinos, flap_status, last_seen_at, updated_at
           FROM public.gate_devices
           ORDER BY gate_name ASC`
        );
        return res.json({ success: true, data: result.rows });
      }
      return res.json({ success: true, data: fallbackStore.devices });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'โหลดอุปกรณ์ไม่สำเร็จ' });
    }
  });

  // 2. gate_today_summary
  router.get('/library-gate/summary', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    try {
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(`SELECT * FROM public.gate_today_summary`);
        return res.json({ success: true, data: result.rows });
      }
      // Compute today's summary from fallbackStore.events (Bangkok local date)
      const todayKey = getBangkokDateKey();
      const map = new Map<string, any>();
      for (const ev of fallbackStore.events) {
        if (getBangkokDateKey(ev.created_at) !== todayKey) continue;
        const entry = map.get(ev.gate_name) || {
          gate_name: ev.gate_name,
          in_count: 0,
          out_count: 0,
          alarm_count: 0,
          pass_count: 0,
          member_allow_count: 0,
          member_deny_count: 0
        };
        if (ev.event_type === 'IN') entry.in_count += 1;
        if (ev.event_type === 'OUT') entry.out_count += 1;
        if (ev.event_type === 'ALARM') entry.alarm_count += 1;
        if (ev.event_type === 'PASS') entry.pass_count += 1;
        if (ev.event_type === 'MEMBER_ALLOW') entry.member_allow_count += 1;
        if (ev.event_type === 'MEMBER_DENY') entry.member_deny_count += 1;
        map.set(ev.gate_name, entry);
      }
      return res.json({ success: true, data: Array.from(map.values()) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'โหลดข้อมูลสรุปวันนี้ไม่สำเร็จ' });
    }
  });

  // 3. gate_events (Filtered & Paginated)
  router.get('/library-gate/events', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    try {
      const startDate = String(req.query.startDate || '').trim();
      const endDate = String(req.query.endDate || '').trim();
      const gateName = String(req.query.gateName || '').trim();
      const eventType = String(req.query.eventType || '').trim();
      const search = String(req.query.search || '').trim();
      const page = Math.max(1, Number(req.query.page || 1) || 1);
      const pageSize = Math.max(1, Math.min(500, Number(req.query.pageSize || 20) || 20));

      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const where: string[] = [];
        const params: unknown[] = [];

        if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
          params.push(`${startDate}T00:00:00+07:00`);
          where.push(`created_at >= $${params.length}::timestamptz`);
        }
        if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
          params.push(`${endDate}T23:59:59.999+07:00`);
          where.push(`created_at <= $${params.length}::timestamptz`);
        }
        if (gateName && gateName !== 'ALL') {
          params.push(gateName);
          where.push(`gate_name = $${params.length}`);
        }
        if (eventType && eventType !== 'ALL' && VALID_EVENT_TYPES.has(eventType)) {
          params.push(eventType);
          where.push(`event_type = $${params.length}`);
        }
        if (search) {
          params.push(`%${search}%`);
          where.push(`(barcode_or_card ILIKE $${params.length} OR COALESCE(item_title, '') ILIKE $${params.length})`);
        }

        const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
        const countRes = await pgPool.query(
          `SELECT COUNT(*)::int AS total FROM public.gate_events ${whereClause}`,
          params
        );
        const total = Number(countRes.rows[0]?.total ?? 0);

        const offset = (page - 1) * pageSize;
        const rowsRes = await pgPool.query(
          `SELECT id, gate_name, device_type, event_type, barcode_or_card::text AS barcode_or_card, item_title, detail, created_at
           FROM public.gate_events
           ${whereClause}
           ORDER BY created_at DESC
           LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, pageSize, offset]
        );

        return res.json({ success: true, data: rowsRes.rows, total });
      }

      // Fallback filtering
      const filtered = fallbackStore.events.filter((ev) => {
        const day = String(ev.created_at).slice(0, 10);
        if (startDate && day < startDate) return false;
        if (endDate && day > endDate) return false;
        if (gateName && gateName !== 'ALL' && ev.gate_name !== gateName) return false;
        if (eventType && eventType !== 'ALL' && ev.event_type !== eventType) return false;
        if (search) {
          const q = search.toLowerCase();
          const codeMatch = String(ev.barcode_or_card || '').toLowerCase().includes(q);
          const titleMatch = String(ev.item_title || '').toLowerCase().includes(q);
          if (!codeMatch && !titleMatch) return false;
        }
        return true;
      });
      const offset = (page - 1) * pageSize;
      return res.json({
        success: true,
        data: filtered.slice(offset, offset + pageSize),
        total: filtered.length
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'โหลดประวัติเหตุการณ์ไม่สำเร็จ' });
    }
  });

  // 4. gate_commands (GET list & POST command — Restricted to admin/librarian)
  router.get('/library-gate/commands', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    try {
      const limit = Math.max(1, Math.min(50, Number(req.query.limit || 15) || 15));
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `SELECT id, gate_name, command, payload, status, result, requested_by, created_at, executed_at
           FROM public.gate_commands
           ORDER BY created_at DESC
           LIMIT $1`,
          [limit]
        );
        return res.json({ success: true, data: result.rows });
      }
      return res.json({ success: true, data: fallbackStore.commands.slice(0, limit) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'โหลดประวัติคำสั่งไม่สำเร็จ' });
    }
  });

  router.post('/library-gate/commands', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    if (!(await canManageLibraryGateAsync(authUser))) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Role Admin หรือ Librarian เท่านั้นที่สามารถส่งคำสั่งควบคุมประตูได้'
      });
    }

    try {
      const gateName = String(req.body?.gate_name || '').trim();
      const command = String(req.body?.command || '').trim();
      const payload =
        req.body?.payload && typeof req.body.payload === 'object' ? req.body.payload : {};

      if (!gateName || !VALID_COMMANDS.has(command)) {
        return res.status(400).json({
          success: false,
          error: 'ข้อมูลคำสั่งควบคุมประตู (gate_name หรือ command) ไม่ถูกต้อง'
        });
      }

      const pgReady = await ensureGateSchemaIfConnected();
      let createdRow: any;

      if (pgReady && pgPool) {
        const insertRes = await pgPool.query(
          `INSERT INTO public.gate_commands (gate_name, command, payload, status, requested_by)
           VALUES ($1, $2, $3::jsonb, 'pending', $4)
           RETURNING id, gate_name, command, payload, status, result, requested_by, created_at, executed_at`,
          [gateName, command, JSON.stringify(payload), authUser.id]
        );
        createdRow = insertRes.rows[0];
      } else {
        createdRow = {
          id: `cmd-${Date.now()}`,
          gate_name: gateName,
          command,
          payload,
          status: 'pending',
          result: null,
          requested_by: authUser.id,
          created_at: new Date().toISOString(),
          executed_at: null
        };
        fallbackStore.commands = [createdRow, ...fallbackStore.commands].slice(0, 50);

        if (command === 'FLAP_MODE') {
          fallbackStore.devices = fallbackStore.devices.map((d) =>
            d.gate_name === gateName
              ? {
                  ...d,
                  flap_status: { ...(d.flap_status || {}), ...payload },
                  updated_at: new Date().toISOString()
                }
              : d
          );
        }
      }

      await deps
        .addAuditLog({
          id: `audit-gate-cmd-${Date.now()}`,
          user_id: authUser.id,
          user_name: authUser.full_name,
          user_role: authUser.role_code,
          action: `LIBRARY_GATE_COMMAND_${command}`,
          target_type: 'CONFIG_UPDATE',
          target_id: gateName,
          details: { gateName, command, payload },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: command === 'READER_OFF' || command === 'READER_RESTART' ? 'WARNING' : 'INFO',
          is_immutable: true,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      return res.json({ success: true, data: createdRow });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ส่งคำสั่งควบคุมประตูไม่สำเร็จ' });
    }
  });

  // 5. test_books CRUD (Preserves leading zeros strictly as TEXT)
  router.get('/library-gate/test-books', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    try {
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `SELECT barcode::text AS barcode, title, is_borrowed, borrower_id::text AS borrower_id, updated_at
           FROM public.test_books
           ORDER BY updated_at DESC`
        );
        return res.json({ success: true, data: result.rows });
      }
      return res.json({ success: true, data: fallbackStore.testBooks });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'โหลด test_books ไม่สำเร็จ' });
    }
  });

  router.put('/library-gate/test-books', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    if (!(await canManageLibraryGateAsync(authUser))) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Role Admin หรือ Librarian เท่านั้นที่แก้ไข test_books ได้'
      });
    }
    try {
      const barcode = String(req.body?.barcode ?? '').trim();
      const title = String(req.body?.title ?? '').trim();
      const isBorrowed = Boolean(req.body?.is_borrowed);
      const borrowerId = req.body?.borrower_id ? String(req.body.borrower_id).trim() : null;

      if (!barcode || !title) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุรหัสบาร์โค้ดและชื่อหนังสือ' });
      }

      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `INSERT INTO public.test_books (barcode, title, is_borrowed, borrower_id, updated_at)
           VALUES ($1, $2, $3, $4, NOW())
           ON CONFLICT (barcode) DO UPDATE
             SET title = EXCLUDED.title,
                 is_borrowed = EXCLUDED.is_borrowed,
                 borrower_id = EXCLUDED.borrower_id,
                 updated_at = NOW()
           RETURNING barcode::text AS barcode, title, is_borrowed, borrower_id::text AS borrower_id, updated_at`,
          [barcode, title, isBorrowed, borrowerId]
        );
        return res.json({ success: true, data: result.rows[0] });
      }

      const nextRow = {
        barcode,
        title,
        is_borrowed: isBorrowed,
        borrower_id: borrowerId,
        updated_at: new Date().toISOString()
      };
      fallbackStore.testBooks = [
        nextRow,
        ...fallbackStore.testBooks.filter((b) => b.barcode !== barcode)
      ];
      return res.json({ success: true, data: nextRow });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'บันทึก test_books ไม่สำเร็จ' });
    }
  });

  router.patch('/library-gate/test-books/:barcode/toggle', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    if (!(await canManageLibraryGateAsync(authUser))) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Role Admin หรือ Librarian เท่านั้น'
      });
    }
    try {
      const barcode = String(req.params.barcode || '').trim();
      const nextBorrowed = Boolean(req.body?.is_borrowed);
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `UPDATE public.test_books
           SET is_borrowed = $2,
               borrower_id = CASE WHEN $2 THEN COALESCE(borrower_id, 'TEST-PATRON') ELSE NULL END,
               updated_at = NOW()
           WHERE barcode = $1
           RETURNING barcode::text AS barcode, title, is_borrowed, borrower_id::text AS borrower_id, updated_at`,
          [barcode, nextBorrowed]
        );
        if (result.rows.length === 0) {
          return res.status(404).json({ success: false, error: 'ไม่พบรหัสบาร์โค้ดหนังสือที่ระบุ' });
        }
        return res.json({ success: true, data: result.rows[0] });
      }

      let found: any = null;
      fallbackStore.testBooks = fallbackStore.testBooks.map((b) => {
        if (b.barcode === barcode) {
          found = {
            ...b,
            is_borrowed: nextBorrowed,
            borrower_id: nextBorrowed ? b.borrower_id || 'TEST-PATRON' : null,
            updated_at: new Date().toISOString()
          };
          return found;
        }
        return b;
      });
      if (!found) {
        return res.status(404).json({ success: false, error: 'ไม่พบรหัสบาร์โค้ดหนังสือที่ระบุ' });
      }
      return res.json({ success: true, data: found });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'สลับสถานะหนังสือไม่สำเร็จ' });
    }
  });

  router.delete('/library-gate/test-books/:barcode', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    if (!(await canManageLibraryGateAsync(authUser))) {
      return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอ' });
    }
    try {
      const barcode = String(req.params.barcode || '').trim();
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        await pgPool.query(`DELETE FROM public.test_books WHERE barcode = $1`, [barcode]);
        return res.json({ success: true });
      }
      fallbackStore.testBooks = fallbackStore.testBooks.filter((b) => b.barcode !== barcode);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ลบหนังสือจำลองไม่สำเร็จ' });
    }
  });

  // 6. test_members CRUD
  router.get('/library-gate/test-members', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    try {
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `SELECT member_id::text AS member_id, member_name, member_type, is_active, expire_date::text AS expire_date, updated_at
           FROM public.test_members
           ORDER BY updated_at DESC`
        );
        return res.json({ success: true, data: result.rows });
      }
      return res.json({ success: true, data: fallbackStore.testMembers });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'โหลด test_members ไม่สำเร็จ' });
    }
  });

  router.put('/library-gate/test-members', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    if (!(await canManageLibraryGateAsync(authUser))) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Role Admin หรือ Librarian เท่านั้นที่แก้ไข test_members ได้'
      });
    }
    try {
      const memberId = String(req.body?.member_id ?? '').trim();
      const memberName = String(req.body?.member_name ?? '').trim();
      const memberType = String(req.body?.member_type ?? 'นักศึกษา').trim();
      const isActive = Boolean(req.body?.is_active);
      const expireDate = req.body?.expire_date ? String(req.body.expire_date).slice(0, 10) : null;

      if (!memberId || !memberName) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุรหัสสมาชิกและชื่อสมาชิก' });
      }

      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `INSERT INTO public.test_members (member_id, member_name, member_type, is_active, expire_date, updated_at)
           VALUES ($1, $2, $3, $4, $5::date, NOW())
           ON CONFLICT (member_id) DO UPDATE
             SET member_name = EXCLUDED.member_name,
                 member_type = EXCLUDED.member_type,
                 is_active = EXCLUDED.is_active,
                 expire_date = EXCLUDED.expire_date,
                 updated_at = NOW()
           RETURNING member_id::text AS member_id, member_name, member_type, is_active, expire_date::text AS expire_date, updated_at`,
          [memberId, memberName, memberType, isActive, expireDate]
        );
        return res.json({ success: true, data: result.rows[0] });
      }

      const nextRow = {
        member_id: memberId,
        member_name: memberName,
        member_type: memberType,
        is_active: isActive,
        expire_date: expireDate,
        updated_at: new Date().toISOString()
      };
      fallbackStore.testMembers = [
        nextRow,
        ...fallbackStore.testMembers.filter((m) => m.member_id !== memberId)
      ];
      return res.json({ success: true, data: nextRow });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'บันทึก test_members ไม่สำเร็จ' });
    }
  });

  router.patch('/library-gate/test-members/:memberId/toggle', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    if (!(await canManageLibraryGateAsync(authUser))) {
      return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอ' });
    }
    try {
      const memberId = String(req.params.memberId || '').trim();
      const nextActive = Boolean(req.body?.is_active);
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `UPDATE public.test_members
           SET is_active = $2, updated_at = NOW()
           WHERE member_id = $1
           RETURNING member_id::text AS member_id, member_name, member_type, is_active, expire_date::text AS expire_date, updated_at`,
          [memberId, nextActive]
        );
        if (result.rows.length === 0) {
          return res.status(404).json({ success: false, error: 'ไม่พบรหัสสมาชิกที่ระบุ' });
        }
        return res.json({ success: true, data: result.rows[0] });
      }

      let found: any = null;
      fallbackStore.testMembers = fallbackStore.testMembers.map((m) => {
        if (m.member_id === memberId) {
          found = { ...m, is_active: nextActive, updated_at: new Date().toISOString() };
          return found;
        }
        return m;
      });
      if (!found) {
        return res.status(404).json({ success: false, error: 'ไม่พบรหัสสมาชิกที่ระบุ' });
      }
      return res.json({ success: true, data: found });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'สลับสิทธิ์สมาชิกไม่สำเร็จ' });
    }
  });

  router.delete('/library-gate/test-members/:memberId', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    if (!(await canManageLibraryGateAsync(authUser))) {
      return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอ' });
    }
    try {
      const memberId = String(req.params.memberId || '').trim();
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        await pgPool.query(`DELETE FROM public.test_members WHERE member_id = $1`, [memberId]);
        return res.json({ success: true });
      }
      fallbackStore.testMembers = fallbackStore.testMembers.filter((m) => m.member_id !== memberId);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ลบสมาชิกจำลองไม่สำเร็จ' });
    }
  });

  // 7. Interactive Gate & People Counter Simulator (Restricted to admin/librarian)
  router.post('/library-gate/simulate', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
    }
    if (!(await canManageLibraryGateAsync(authUser))) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Role Admin หรือ Librarian เท่านั้นที่จำลองเหตุการณ์ประตูได้'
      });
    }

    try {
      const action = String(req.body?.action || '').trim().toUpperCase();
      const barcode = String(req.body?.barcode ?? '').trim();
      const memberId = String(req.body?.member_id ?? '').trim();
      const direction = String(req.body?.direction || 'IN').trim().toUpperCase() === 'OUT' ? 'OUT' : 'IN';
      const alsoCountInOut = Boolean(req.body?.alsoCountInOut);
      const pgReady = await ensureGateSchemaIfConnected();

      if (action === 'HEARTBEAT') {
        if (pgReady && pgPool) {
          await pgPool.query(
            `UPDATE public.gate_devices
             SET is_online = TRUE,
                 cpu_temp = CASE WHEN gate_name = 'SGT10001' THEN COALESCE(cpu_temp, 45.8) ELSE COALESCE(cpu_temp, 42.4) END,
                 last_seen_at = NOW(),
                 updated_at = NOW()
             WHERE gate_name IN ('SGT10001', 'FGT10001')`
          );
          const devs = await pgPool.query(`SELECT * FROM public.gate_devices ORDER BY gate_name ASC`);
          return res.json({ success: true, devices: devs.rows });
        }
        const nowIso = new Date().toISOString();
        fallbackStore.devices = fallbackStore.devices.map((d) => ({
          ...d,
          is_online: true,
          last_seen_at: nowIso,
          updated_at: nowIso
        }));
        return res.json({ success: true, devices: fallbackStore.devices });
      }

      if (action === 'COUNT_IN' || action === 'COUNT_OUT') {
        const dir = action === 'COUNT_OUT' ? 'OUT' : 'IN';
        const gateName = String(req.body?.gate_name || 'SGT10001').trim() || 'SGT10001';
        const deviceType = gateName === 'FGT10001' ? 'FLAP_GATE' : 'SECURITY_GATE';
        const title =
          dir === 'IN'
            ? 'ตรวจนับผู้เข้าห้องสมุดผ่านเซ็นเซอร์ IR (ทดสอบระบบ)'
            : 'ตรวจนับผู้ออกจากห้องสมุดผ่านเซ็นเซอร์ IR (ทดสอบระบบ)';
        const detail = { source: 'SIMULATOR', direction: dir, requested_by: authUser.username };

        if (pgReady && pgPool) {
          const evRes = await pgPool.query(
            `INSERT INTO public.gate_events (gate_name, device_type, event_type, barcode_or_card, item_title, detail, created_at)
             VALUES ($1, $2, $3, '', $4, $5::jsonb, NOW())
             RETURNING id, gate_name, device_type, event_type, barcode_or_card::text AS barcode_or_card, item_title, detail, created_at`,
            [gateName, deviceType, dir, title, JSON.stringify(detail)]
          );
          await pgPool.query(
            `UPDATE public.gate_devices SET is_online = TRUE, last_seen_at = NOW(), updated_at = NOW() WHERE gate_name = $1`,
            [gateName]
          );
          return res.json({ success: true, events: [evRes.rows[0]] });
        }

        const created = {
          id: `evt-sim-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          gate_name: gateName,
          device_type: deviceType,
          event_type: dir,
          barcode_or_card: '',
          item_title: title,
          detail,
          created_at: new Date().toISOString()
        };
        fallbackStore.events = [created, ...fallbackStore.events];
        return res.json({ success: true, events: [created] });
      }

      if (action === 'SCAN_BOOK') {
        if (!barcode) {
          return res.status(400).json({ success: false, error: 'กรุณาระบุบาร์โค้ดหนังสือสำหรับทดสอบ' });
        }
        let book: any = null;
        if (pgReady && pgPool) {
          const bRes = await pgPool.query(
            `SELECT barcode::text AS barcode, title, is_borrowed, borrower_id::text AS borrower_id
             FROM public.test_books WHERE barcode = $1 LIMIT 1`,
            [barcode]
          );
          book = bRes.rows[0] || null;
        } else {
          book = fallbackStore.testBooks.find((b) => b.barcode === barcode) || null;
        }

        const isBorrowed = Boolean(book?.is_borrowed);
        const eventType = isBorrowed ? 'PASS' : 'ALARM';
        const itemTitle = book?.title || `ไม่พบข้อมูลหนังสือรหัส ${barcode} ในตาราง test_books`;
        const detail = {
          source: 'SIMULATOR_RFID',
          is_borrowed: isBorrowed,
          borrower_id: book?.borrower_id || null,
          reason: isBorrowed ? 'ผ่านรายการยืมเรียบร้อย' : 'หนังสือยังไม่ผ่านการทำรายการยืม'
        };

        if (pgReady && pgPool) {
          const evRes = await pgPool.query(
            `INSERT INTO public.gate_events (gate_name, device_type, event_type, barcode_or_card, item_title, detail, created_at)
             VALUES ('SGT10001', 'SECURITY_GATE', $1, $2, $3, $4::jsonb, NOW())
             RETURNING id, gate_name, device_type, event_type, barcode_or_card::text AS barcode_or_card, item_title, detail, created_at`,
            [eventType, barcode, itemTitle, JSON.stringify(detail)]
          );
          await pgPool.query(
            `UPDATE public.gate_devices SET is_online = TRUE, last_seen_at = NOW(), updated_at = NOW() WHERE gate_name = 'SGT10001'`
          );
          return res.json({ success: true, allowed: isBorrowed, events: [evRes.rows[0]] });
        }

        const created = {
          id: `evt-sim-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          gate_name: 'SGT10001',
          device_type: 'SECURITY_GATE',
          event_type: eventType,
          barcode_or_card: barcode,
          item_title: itemTitle,
          detail,
          created_at: new Date().toISOString()
        };
        fallbackStore.events = [created, ...fallbackStore.events];
        return res.json({ success: true, allowed: isBorrowed, events: [created] });
      }

      if (action === 'SCAN_MEMBER') {
        if (!memberId) {
          return res.status(400).json({ success: false, error: 'กรุณาระบุรหัสสมาชิกสำหรับทดสอบ' });
        }
        let member: any = null;
        if (pgReady && pgPool) {
          const mRes = await pgPool.query(
            `SELECT member_id::text AS member_id, member_name, member_type, is_active, expire_date::text AS expire_date
             FROM public.test_members WHERE member_id = $1 LIMIT 1`,
            [memberId]
          );
          member = mRes.rows[0] || null;
        } else {
          member = fallbackStore.testMembers.find((m) => m.member_id === memberId) || null;
        }

        const todayBangkok = getBangkokDateKey();
        const notExpired = !member?.expire_date || String(member.expire_date).slice(0, 10) >= todayBangkok;
        const allowed = Boolean(member && member.is_active && notExpired);
        const eventType = allowed ? 'MEMBER_ALLOW' : 'MEMBER_DENY';
        const itemTitle = member
          ? `${member.member_name} (${member.member_type})${allowed ? '' : ' — ถูกระงับสิทธิ์หรือบัตรหมดอายุ'}`
          : `ไม่พบข้อมูลบัตรสมาชิก ${memberId} ในระบบ`;
        const detail = {
          source: 'SIMULATOR_FLAP',
          direction,
          is_active: Boolean(member?.is_active),
          expire_date: member?.expire_date || null,
          reason: allowed ? 'VALID_MEMBER' : !member ? 'NOT_FOUND' : !member.is_active ? 'INACTIVE' : 'EXPIRED'
        };

        const insertedEvents: any[] = [];
        if (pgReady && pgPool) {
          const ev1 = await pgPool.query(
            `INSERT INTO public.gate_events (gate_name, device_type, event_type, barcode_or_card, item_title, detail, created_at)
             VALUES ('FGT10001', 'FLAP_GATE', $1, $2, $3, $4::jsonb, NOW())
             RETURNING id, gate_name, device_type, event_type, barcode_or_card::text AS barcode_or_card, item_title, detail, created_at`,
            [eventType, memberId, itemTitle, JSON.stringify(detail)]
          );
          insertedEvents.push(ev1.rows[0]);

          if (allowed && alsoCountInOut) {
            const ev2 = await pgPool.query(
              `INSERT INTO public.gate_events (gate_name, device_type, event_type, barcode_or_card, item_title, detail, created_at)
               VALUES ('FGT10001', 'FLAP_GATE', $1, $2, $3, $4::jsonb, NOW())
               RETURNING id, gate_name, device_type, event_type, barcode_or_card::text AS barcode_or_card, item_title, detail, created_at`,
              [
                direction,
                memberId,
                `${direction === 'IN' ? 'ผ่านประตูเข้า' : 'ผ่านประตูออก'}: ${member.member_name}`,
                JSON.stringify({ source: 'SIMULATOR_FLAP_COUNTER', direction })
              ]
            );
            insertedEvents.push(ev2.rows[0]);
          }

          await pgPool.query(
            `UPDATE public.gate_devices SET is_online = TRUE, last_seen_at = NOW(), updated_at = NOW() WHERE gate_name = 'FGT10001'`
          );
          return res.json({ success: true, allowed, events: insertedEvents });
        }

        const created1 = {
          id: `evt-sim-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          gate_name: 'FGT10001',
          device_type: 'FLAP_GATE',
          event_type: eventType,
          barcode_or_card: memberId,
          item_title: itemTitle,
          detail,
          created_at: new Date().toISOString()
        };
        insertedEvents.push(created1);
        if (allowed && alsoCountInOut) {
          insertedEvents.push({
            id: `evt-sim-${Date.now() + 1}-${Math.floor(Math.random() * 1000)}`,
            gate_name: 'FGT10001',
            device_type: 'FLAP_GATE',
            event_type: direction,
            barcode_or_card: memberId,
            item_title: `${direction === 'IN' ? 'ผ่านประตูเข้า' : 'ผ่านประตูออก'}: ${member.member_name}`,
            detail: { source: 'SIMULATOR_FLAP_COUNTER', direction },
            created_at: new Date().toISOString()
          });
        }
        fallbackStore.events = [...insertedEvents.slice().reverse(), ...fallbackStore.events];
        return res.json({ success: true, allowed, events: insertedEvents });
      }

      return res.status(400).json({
        success: false,
        error: 'action ไม่ถูกต้อง (รองรับ COUNT_IN, COUNT_OUT, SCAN_BOOK, SCAN_MEMBER, HEARTBEAT)'
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'จำลองเหตุการณ์ประตูไม่สำเร็จ' });
    }
  });

  return router;
}

function verifyControllerApiKey(req: Request): boolean {
  const configuredKey = String(process.env.GATE_API_KEY || '').trim();
  if (!configuredKey) return false;

  const headerKey = String(req.headers['x-gate-api-key'] || '').trim();
  const authHeader = String(req.headers.authorization || '').trim();
  const bearerKey = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const queryKey = String(req.query.api_key || '').trim();
  const provided = headerKey || bearerKey || queryKey;
  if (!provided) return false;

  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(configuredKey, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Hardware Controller Endpoints สำหรับ Raspberry Pi / Arduino / ESP32:
 * - GET /gate/GetCheckoutStatus/:barcode
 * - GET|POST /gate/countInout/:direction
 * - GET /flap/CHECK_MEMBER/:member_id
 * - GET|POST /flap/IN_OUT/:direction/:member_id
 * - POST /gate/heartbeat
 * - GET /gate/commands/pending/:gate_name
 * - POST /gate/commands/:id/ack
 *
 * ความปลอดภัย: ต้องผ่านสิทธิ์ admin/librarian session หรือ X-Gate-Api-Key (GATE_API_KEY) เสมอ
 */
export function createLibraryGateControllerRouter(deps: LibraryGateRouterDeps): Router {
  const router = Router();

  const authorizeHardwareOrStaff = async (req: Request, res: Response): Promise<boolean> => {
    const authUser = deps.getAuthUser(req);
    if (authUser && (await canManageLibraryGateAsync(authUser))) {
      return true;
    }
    if (verifyControllerApiKey(req)) {
      return true;
    }
    res.status(401).json({
      success: false,
      error:
        'Unauthorized: กรุณาระบุ Header X-Gate-Api-Key (ตรงกับ GATE_API_KEY) หรือเข้าสู่ระบบ Admin/Librarian'
    });
    return false;
  };

  // 1) GET /gate/GetCheckoutStatus/:barcode
  router.get('/gate/GetCheckoutStatus/:barcode', async (req: Request, res: Response) => {
    if (!(await authorizeHardwareOrStaff(req, res))) return;
    try {
      const barcode = String(req.params.barcode || '').trim();
      if (!barcode) {
        return res.status(400).json({ success: false, allowed: false, error: 'barcode is required' });
      }
      const pgReady = await ensureGateSchemaIfConnected();
      let book: any = null;
      if (pgReady && pgPool) {
        const bRes = await pgPool.query(
          `SELECT barcode::text AS barcode, title, is_borrowed, borrower_id::text AS borrower_id
           FROM public.test_books WHERE barcode = $1 LIMIT 1`,
          [barcode]
        );
        book = bRes.rows[0] || null;
      } else {
        book = fallbackStore.testBooks.find((b) => b.barcode === barcode) || null;
      }

      const isBorrowed = Boolean(book?.is_borrowed);
      const eventType = isBorrowed ? 'PASS' : 'ALARM';
      const itemTitle = book?.title || `ไม่พบรายการหนังสือ (${barcode})`;
      const detail = {
        source: 'GATE_CONTROLLER',
        is_borrowed: isBorrowed,
        borrower_id: book?.borrower_id || null
      };

      if (pgReady && pgPool) {
        await pgPool.query(
          `INSERT INTO public.gate_events (gate_name, device_type, event_type, barcode_or_card, item_title, detail, created_at)
           VALUES ('SGT10001', 'SECURITY_GATE', $1, $2, $3, $4::jsonb, NOW())`,
          [eventType, barcode, itemTitle, JSON.stringify(detail)]
        );
        await pgPool.query(
          `UPDATE public.gate_devices SET is_online = TRUE, last_seen_at = NOW(), updated_at = NOW() WHERE gate_name = 'SGT10001'`
        );
      } else {
        fallbackStore.events = [
          {
            id: `evt-ctrl-${Date.now()}`,
            gate_name: 'SGT10001',
            device_type: 'SECURITY_GATE',
            event_type: eventType,
            barcode_or_card: barcode,
            item_title: itemTitle,
            detail,
            created_at: new Date().toISOString()
          },
          ...fallbackStore.events
        ];
      }

      return res.json({
        success: true,
        barcode,
        title: itemTitle,
        is_borrowed: isBorrowed,
        allowed: isBorrowed,
        event_type: eventType,
        status: isBorrowed ? 'CHECKED_OUT' : 'NOT_CHECKED_OUT'
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'GetCheckoutStatus failed' });
    }
  });

  // 2) GET|POST /gate/countInout/:direction (IN | OUT)
  const handleCountInOut = async (req: Request, res: Response) => {
    if (!(await authorizeHardwareOrStaff(req, res))) return;
    try {
      const rawDir = String(req.params.direction || req.query.direction || req.body?.direction || '')
        .trim()
        .toUpperCase();
      if (rawDir !== 'IN' && rawDir !== 'OUT') {
        return res.status(400).json({ success: false, error: 'direction must be IN or OUT' });
      }
      const gateName = String(req.query.gate_name || req.body?.gate_name || 'SGT10001').trim() || 'SGT10001';
      const deviceType = gateName === 'FGT10001' ? 'FLAP_GATE' : 'SECURITY_GATE';
      const title =
        rawDir === 'IN'
          ? 'ตรวจนับผู้เข้าห้องสมุดผ่านเซ็นเซอร์ IR'
          : 'ตรวจนับผู้ออกจากห้องสมุดผ่านเซ็นเซอร์ IR';
      const detail = { source: 'GATE_CONTROLLER', direction: rawDir };
      const pgReady = await ensureGateSchemaIfConnected();

      if (pgReady && pgPool) {
        const evRes = await pgPool.query(
          `INSERT INTO public.gate_events (gate_name, device_type, event_type, barcode_or_card, item_title, detail, created_at)
           VALUES ($1, $2, $3, '', $4, $5::jsonb, NOW())
           RETURNING id, gate_name, device_type, event_type, barcode_or_card::text AS barcode_or_card, item_title, detail, created_at`,
          [gateName, deviceType, rawDir, title, JSON.stringify(detail)]
        );
        await pgPool.query(
          `UPDATE public.gate_devices SET is_online = TRUE, last_seen_at = NOW(), updated_at = NOW() WHERE gate_name = $1`,
          [gateName]
        );
        const sumRes = await pgPool.query(`SELECT * FROM public.gate_today_summary WHERE gate_name = $1`, [
          gateName
        ]);
        return res.json({
          success: true,
          direction: rawDir,
          gate_name: gateName,
          event: evRes.rows[0],
          today_summary: sumRes.rows[0] || null
        });
      }

      const created = {
        id: `evt-ctrl-${Date.now()}`,
        gate_name: gateName,
        device_type: deviceType,
        event_type: rawDir,
        barcode_or_card: '',
        item_title: title,
        detail,
        created_at: new Date().toISOString()
      };
      fallbackStore.events = [created, ...fallbackStore.events];
      return res.json({ success: true, direction: rawDir, gate_name: gateName, event: created });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'countInout failed' });
    }
  };
  router.get('/gate/countInout/:direction', handleCountInOut);
  router.post('/gate/countInout/:direction', handleCountInOut);

  // 3) GET /flap/CHECK_MEMBER/:member_id
  router.get('/flap/CHECK_MEMBER/:member_id', async (req: Request, res: Response) => {
    if (!(await authorizeHardwareOrStaff(req, res))) return;
    try {
      const memberId = String(req.params.member_id || '').trim();
      if (!memberId) {
        return res.status(400).json({ success: false, allowed: false, error: 'member_id is required' });
      }
      const pgReady = await ensureGateSchemaIfConnected();
      let member: any = null;
      if (pgReady && pgPool) {
        const mRes = await pgPool.query(
          `SELECT member_id::text AS member_id, member_name, member_type, is_active, expire_date::text AS expire_date
           FROM public.test_members WHERE member_id = $1 LIMIT 1`,
          [memberId]
        );
        member = mRes.rows[0] || null;
      } else {
        member = fallbackStore.testMembers.find((m) => m.member_id === memberId) || null;
      }

      const todayBangkok = getBangkokDateKey();
      const notExpired = !member?.expire_date || String(member.expire_date).slice(0, 10) >= todayBangkok;
      const allowed = Boolean(member && member.is_active && notExpired);
      return res.json({
        success: true,
        allowed,
        member_id: memberId,
        member_name: member?.member_name || null,
        member_type: member?.member_type || null,
        is_active: Boolean(member?.is_active),
        expire_date: member?.expire_date || null,
        reason: allowed ? 'VALID' : !member ? 'NOT_FOUND' : !member.is_active ? 'INACTIVE' : 'EXPIRED'
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, allowed: false, error: err?.message || 'CHECK_MEMBER failed' });
    }
  });

  // 4) GET|POST /flap/IN_OUT/:direction/:member_id
  const handleFlapInOut = async (req: Request, res: Response) => {
    if (!(await authorizeHardwareOrStaff(req, res))) return;
    try {
      const direction = String(req.params.direction || 'IN').trim().toUpperCase() === 'OUT' ? 'OUT' : 'IN';
      const memberId = String(req.params.member_id || '').trim();
      if (!memberId) {
        return res.status(400).json({ success: false, error: 'member_id is required' });
      }
      const pgReady = await ensureGateSchemaIfConnected();
      let member: any = null;
      if (pgReady && pgPool) {
        const mRes = await pgPool.query(
          `SELECT member_id::text AS member_id, member_name, member_type, is_active, expire_date::text AS expire_date
           FROM public.test_members WHERE member_id = $1 LIMIT 1`,
          [memberId]
        );
        member = mRes.rows[0] || null;
      } else {
        member = fallbackStore.testMembers.find((m) => m.member_id === memberId) || null;
      }

      const todayBangkok = getBangkokDateKey();
      const notExpired = !member?.expire_date || String(member.expire_date).slice(0, 10) >= todayBangkok;
      const allowed = Boolean(member && member.is_active && notExpired);
      const eventType = allowed ? 'MEMBER_ALLOW' : 'MEMBER_DENY';
      const itemTitle = member
        ? `${member.member_name} (${member.member_type})`
        : `ไม่พบข้อมูลบัตรสมาชิก ${memberId}`;
      const detail = { source: 'FLAP_CONTROLLER', direction, allowed };

      if (pgReady && pgPool) {
        const evRes = await pgPool.query(
          `INSERT INTO public.gate_events (gate_name, device_type, event_type, barcode_or_card, item_title, detail, created_at)
           VALUES ('FGT10001', 'FLAP_GATE', $1, $2, $3, $4::jsonb, NOW())
           RETURNING id, gate_name, device_type, event_type, barcode_or_card::text AS barcode_or_card, item_title, detail, created_at`,
          [eventType, memberId, itemTitle, JSON.stringify(detail)]
        );
        if (allowed) {
          await pgPool.query(
            `INSERT INTO public.gate_events (gate_name, device_type, event_type, barcode_or_card, item_title, detail, created_at)
             VALUES ('FGT10001', 'FLAP_GATE', $1, $2, $3, $4::jsonb, NOW())`,
            [
              direction,
              memberId,
              `${direction === 'IN' ? 'ผ่านประตูเข้า' : 'ผ่านประตูออก'}: ${member.member_name}`,
              JSON.stringify({ source: 'FLAP_CONTROLLER_COUNTER', direction })
            ]
          );
        }
        await pgPool.query(
          `UPDATE public.gate_devices SET is_online = TRUE, last_seen_at = NOW(), updated_at = NOW() WHERE gate_name = 'FGT10001'`
        );
        return res.json({ success: true, allowed, event_type: eventType, event: evRes.rows[0] });
      }

      const created = {
        id: `evt-flap-${Date.now()}`,
        gate_name: 'FGT10001',
        device_type: 'FLAP_GATE',
        event_type: eventType,
        barcode_or_card: memberId,
        item_title: itemTitle,
        detail,
        created_at: new Date().toISOString()
      };
      fallbackStore.events = [created, ...fallbackStore.events];
      return res.json({ success: true, allowed, event_type: eventType, event: created });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'flap IN_OUT failed' });
    }
  };
  router.get('/flap/IN_OUT/:direction/:member_id', handleFlapInOut);
  router.post('/flap/IN_OUT/:direction/:member_id', handleFlapInOut);

  // 5) Heartbeat & Pending Commands for Raspberry Pi
  router.post('/gate/heartbeat', async (req: Request, res: Response) => {
    if (!(await authorizeHardwareOrStaff(req, res))) return;
    try {
      const gateName = String(req.body?.gate_name || '').trim();
      if (!gateName) {
        return res.status(400).json({ success: false, error: 'gate_name is required' });
      }
      const cpuTemp =
        req.body?.cpu_temp !== undefined && Number.isFinite(Number(req.body.cpu_temp))
          ? Number(req.body.cpu_temp)
          : null;
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        await pgPool.query(
          `UPDATE public.gate_devices
           SET is_online = TRUE,
               cpu_temp = COALESCE($2, cpu_temp),
               readers = COALESCE($3::jsonb, readers),
               arduinos = COALESCE($4::jsonb, arduinos),
               flap_status = COALESCE($5::jsonb, flap_status),
               last_seen_at = NOW(),
               updated_at = NOW()
           WHERE gate_name = $1`,
          [
            gateName,
            cpuTemp,
            req.body?.readers ? JSON.stringify(req.body.readers) : null,
            req.body?.arduinos ? JSON.stringify(req.body.arduinos) : null,
            req.body?.flap_status ? JSON.stringify(req.body.flap_status) : null
          ]
        );
      }
      return res.json({ success: true, gate_name: gateName, timestamp: new Date().toISOString() });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'heartbeat failed' });
    }
  });

  router.get('/gate/commands/pending/:gate_name', async (req: Request, res: Response) => {
    if (!(await authorizeHardwareOrStaff(req, res))) return;
    try {
      const gateName = String(req.params.gate_name || '').trim();
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const result = await pgPool.query(
          `SELECT id, gate_name, command, payload, created_at
           FROM public.gate_commands
           WHERE gate_name = $1 AND status = 'pending'
           ORDER BY created_at ASC
           LIMIT 20`,
          [gateName]
        );
        return res.json({ success: true, data: result.rows });
      }
      return res.json({
        success: true,
        data: fallbackStore.commands.filter((c) => c.gate_name === gateName && c.status === 'pending')
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'pending commands failed' });
    }
  });

  router.post('/gate/commands/:id/ack', async (req: Request, res: Response) => {
    if (!(await authorizeHardwareOrStaff(req, res))) return;
    try {
      const cmdId = String(req.params.id || '').trim();
      const status = req.body?.status === 'error' ? 'error' : 'done';
      const resultText = String(req.body?.result || 'Executed by gate controller');
      const pgReady = await ensureGateSchemaIfConnected();
      if (pgReady && pgPool) {
        const updated = await pgPool.query(
          `UPDATE public.gate_commands
           SET status = $2, result = $3, executed_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [cmdId, status, resultText]
        );
        return res.json({ success: true, data: updated.rows[0] || null });
      }
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'command ack failed' });
    }
  });

  return router;
}
