/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pure Frontend Supabase Direct Client & API Bridge (Zero Express / Zero pg dependency)
 * Enables full static deployment on Vercel using @supabase/supabase-js directly.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getEnvSupabasePublicConfig,
  getSupabaseClient
} from '../lib/supabaseClient.ts';
import {
  initialAuditLogs,
  initialDataRecords,
  initialDepartments,
  initialModuleAssignments,
  initialModules,
  initialPermissions,
  initialRoles,
  initialUsers
} from '../db/seedData.ts';
import type {
  AdminPermission,
  DataRecord,
  Department,
  ModuleAssignment,
  Role,
  SystemAuditLog,
  SystemConfig,
  SystemModule,
  User
} from '../types/schema.ts';
import type { EnrichedAuthUser } from '../components/AuthLoginView.tsx';

const LEGACY_SESSION_USER_KEY = 'trct_supabase_session_user_v1';
const SETTINGS_CACHE_PREFIX = 'trct_supabase_setting_v1:';
const ENTRIES_CACHE_PREFIX = 'trct_supabase_entries_v1:';

const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  maintenance_mode: false,
  maintenance_message:
    'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง: ปิดปรับปรุงระบบสารสนเทศชั่วคราวเพื่ออัปเกรดฐานข้อมูล',
  allow_super_admin_bypass: true,
  updated_at: new Date().toISOString()
};

const DESIGNATED_TEAM_DEFAULTS: Array<{
  id: string;
  username: string;
  full_name: string;
  position_title: string;
  email: string;
  role_id: string;
  role_code: User['role_code'];
  department_id: string | null;
}> = [
  {
    id: 'usr-admin',
    username: 'admin',
    full_name: 'ผู้ดูแลระบบสูงสุด (Super Admin)',
    position_title: 'ผู้ดูแลระบบสารสนเทศ (Admin)',
    email: 'admin@trct.ac.th',
    role_id: 'role-super-admin',
    role_code: 'SUPER_ADMIN',
    department_id: null
  },
  {
    id: 'usr-owner-techinpat',
    username: 'techinpat.s',
    full_name: 'นายเตชินทร์พัฒน์ แสงประจักร (Owner)',
    position_title: 'ผู้ดูแลระบบสูงสุด (Owner) · หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
    email: 'techinpatsangprajuk@gmail.com',
    role_id: 'role-super-admin',
    role_code: 'SUPER_ADMIN',
    department_id: 'dept-plan'
  },
  {
    id: 'usr-deputy-thanadol',
    username: 'thanadollek13',
    full_name: 'นายธนดล (ผู้ดูแลระบบรอง / Deputy Admin)',
    position_title: 'ผู้ดูแลระบบรองจาก Owner · แก้ไขและอัปเดตแบบฟอร์มต่างๆ และงานที่ได้รับมอบหมาย',
    email: 'thanadollek13@gmail.com',
    role_id: 'role-deputy-admin',
    role_code: 'DEPUTY_ADMIN',
    department_id: 'dept-plan'
  },
  {
    id: 'usr-lead-bamee',
    username: 'bamee.timsom',
    full_name: 'ผู้รับผิดชอบงานห้องสมุด ประชาสัมพันธ์ และเทคโนโลยีสารสนเทศ',
    position_title: 'หัวหน้างานห้องสมุดทั้งหมด งานประชาสัมพันธ์ และงานเทคโนโลยีและสารสนเทศ (IT & MIS)',
    email: 'bamee.timsom@gmail.com',
    role_id: 'role-module-lead',
    role_code: 'MODULE_LEAD',
    department_id: 'dept-acad'
  }
];

function buildDefaultDelegationsMap() {
  return {
    'usr-deputy-thanadol': {
      person_key: 'usr-deputy-thanadol',
      user_id: 'usr-deputy-thanadol',
      username: 'thanadollek13',
      full_name: 'นายธนดล (ผู้ดูแลระบบรอง / Deputy Admin)',
      position_title: 'ผู้ดูแลระบบรองจาก Owner · แก้ไขและอัปเดตแบบฟอร์มต่างๆ และงานที่ได้รับมอบหมาย',
      assigned_department_ids: ['dept-plan', 'dept-resource', 'dept-acad', 'dept-student', 'dept-strategy'],
      assigned_sidebar_tabs: ['document_form_center', 'role_delegation', 'executive_dashboard'],
      assigned_module_codes: [],
      is_group_admin: true,
      group_admin_department_ids: ['dept-plan', 'dept-resource', 'dept-acad', 'dept-student', 'dept-strategy'],
      updated_by: 'SYSTEM_DEFAULT',
      updated_at: new Date().toISOString()
    },
    'usr-lead-bamee': {
      person_key: 'usr-lead-bamee',
      user_id: 'usr-lead-bamee',
      username: 'bamee.timsom',
      full_name: 'ผู้รับผิดชอบงานห้องสมุด ประชาสัมพันธ์ และเทคโนโลยีสารสนเทศ',
      position_title: 'หัวหน้างานห้องสมุดทั้งหมด งานประชาสัมพันธ์ และงานเทคโนโลยีและสารสนเทศ (IT & MIS)',
      assigned_department_ids: ['dept-acad', 'dept-strategy', 'dept-plan'],
      assigned_sidebar_tabs: [
        'smart_library',
        'pr_oit_center',
        'it_mis_center',
        'server_capacity_calculator'
      ],
      assigned_module_codes: ['MOD-ACAD-06', 'MOD-STRAT-PR', 'MOD-PLAN-03'],
      is_group_admin: false,
      group_admin_department_ids: [],
      updated_by: 'SYSTEM_DEFAULT',
      updated_at: new Date().toISOString()
    }
  };
}

let inMemorySessionUser: EnrichedAuthUser | null = null;

function readCachedSessionUser(): EnrichedAuthUser | null {
  return inMemorySessionUser;
}

function writeCachedSessionUser(user: EnrichedAuthUser | null): void {
  inMemorySessionUser = user;
  try {
    window.sessionStorage.removeItem(LEGACY_SESSION_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readLocalSetting<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`${SETTINGS_CACHE_PREFIX}${key}`);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // Ignore
  }
  return fallback;
}

function writeLocalSetting<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(`${SETTINGS_CACHE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore
  }
}

export async function dbGetSettingDirect<T>(key: string, fallback: T): Promise<T> {
  const client = await getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('system_settings')
        .select('value')
        .eq('key', key)
        .maybeSingle();
      if (!error && data && data.value !== undefined && data.value !== null) {
        writeLocalSetting(key, data.value);
        return data.value as T;
      }
    } catch {
      // Fallback to local cache
    }
  }
  return readLocalSetting(key, fallback);
}

export async function dbSetSettingDirect<T>(key: string, value: T): Promise<boolean> {
  writeLocalSetting(key, value);
  const client = await getSupabaseClient();
  if (client) {
    try {
      const { error } = await client.from('system_settings').upsert(
        {
          key,
          value,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'key' }
      );
      if (!error) return true;
    } catch {
      // Fallback gracefully
    }
  }
  return false;
}

async function listEntriesDirect(domain: string, entityType?: string): Promise<any[]> {
  const cacheKey = `${ENTRIES_CACHE_PREFIX}${domain}:${entityType || 'ALL'}`;
  const client = await getSupabaseClient();
  if (client) {
    try {
      let query = client
        .from('module_entries')
        .select('*')
        .eq('domain', domain)
        .order('created_at', { ascending: false });
      if (entityType) query = query.eq('entity_type', entityType);
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        try {
          window.localStorage.setItem(cacheKey, JSON.stringify(data));
        } catch {
          // Ignore quota
        }
        return data;
      }
    } catch {
      // Fallback
    }
  }
  try {
    const raw = window.localStorage.getItem(cacheKey);
    return raw ? (JSON.parse(raw) as any[]) : [];
  } catch {
    return [];
  }
}

async function insertEntryDirect(
  domain: string,
  entityType: string,
  title: string,
  status: string,
  data: Record<string, unknown>,
  userId?: string | null
): Promise<any> {
  const id = `ent-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const nowIso = new Date().toISOString();
  const row = {
    id,
    domain,
    entity_type: entityType,
    title,
    status,
    data,
    created_by_user_id: userId || null,
    created_at: nowIso,
    updated_at: nowIso
  };
  const client = await getSupabaseClient();
  if (client) {
    try {
      const { data: inserted, error } = await client
        .from('module_entries')
        .insert(row)
        .select('*')
        .single();
      if (!error && inserted) return inserted;
    } catch {
      // Fallback
    }
  }
  const cacheKey = `${ENTRIES_CACHE_PREFIX}${domain}:${entityType}`;
  const prev = await listEntriesDirect(domain, entityType);
  try {
    window.localStorage.setItem(cacheKey, JSON.stringify([row, ...prev]));
  } catch {
    // Ignore
  }
  return row;
}

export interface SupabaseHealthStatus {
  configured: boolean;
  connected: boolean;
  supabaseUrl: string;
  tableCounts: Record<string, number>;
  error: string | null;
  checkedAt: string;
}

export async function fetchSupabaseHealth(): Promise<SupabaseHealthStatus> {
  const cfg = getEnvSupabasePublicConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      connected: false,
      supabaseUrl: '',
      tableCounts: {},
      error: 'ยังไม่ได้ตั้งค่า Environment Variables: VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY',
      checkedAt: new Date().toISOString()
    };
  }

  const client = await getSupabaseClient();
  if (!client) {
    return {
      configured: false,
      connected: false,
      supabaseUrl: cfg.supabaseUrl,
      tableCounts: {},
      error: 'ไม่สามารถสร้าง Supabase Client ได้',
      checkedAt: new Date().toISOString()
    };
  }

  const tablesToCheck = [
    'departments',
    'users',
    'system_modules',
    'tasks',
    'documents',
    'gate_devices'
  ];

  const counts: Record<string, number> = {};
  let anySuccess = false;
  let lastError: string | null = null;

  const results = await Promise.allSettled(
    tablesToCheck.map(async (tbl) => {
      const { count, error } = await client
        .from(tbl)
        .select('*', { count: 'exact', head: true });
      if (error) throw error;
      return { tbl, count: Number(count ?? 0) };
    })
  );

  for (const res of results) {
    if (res.status === 'fulfilled') {
      counts[res.value.tbl] = res.value.count;
      anySuccess = true;
    } else {
      lastError = String((res.reason as { message?: string })?.message || res.reason || '');
    }
  }

  if (!anySuccess) {
    // Check auth session endpoint as final connectivity probe
    try {
      const { error } = await client.auth.getSession();
      if (!error) {
        anySuccess = true;
        lastError = null;
      } else {
        lastError = error.message;
      }
    } catch (err: any) {
      lastError = err?.message || 'เชื่อมต่อ Supabase ไม่สำเร็จ';
    }
  }

  return {
    configured: true,
    connected: anySuccess,
    supabaseUrl: cfg.supabaseUrl,
    tableCounts: counts,
    error: anySuccess ? null : lastError || 'เชื่อมต่อ Supabase ไม่สำเร็จ',
    checkedAt: new Date().toISOString()
  };
}

export async function fetchDepartmentsDirect(): Promise<Department[]> {
  const client = await getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('departments')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data as Department[];
      }
    } catch {
      // Fallback
    }
  }
  return initialDepartments;
}

export async function fetchRolesDirect(): Promise<Role[]> {
  const client = await getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('roles')
        .select('*')
        .order('tier_level', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data as Role[];
      }
    } catch {
      // Fallback
    }
  }
  return initialRoles;
}

function enrichUserRecord(
  raw: Record<string, any>,
  roles: Role[],
  depts: Department[]
): EnrichedAuthUser {
  const matchedTeam = DESIGNATED_TEAM_DEFAULTS.find(
    (t) =>
      t.id === raw.id ||
      t.email.toLowerCase() === String(raw.email || '').toLowerCase()
  );
  const roleObj =
    roles.find((r) => r.id === raw.role_id || r.code === raw.role_code) ||
    roles.find((r) => r.id === matchedTeam?.role_id) ||
    roles.find((r) => r.code === 'STAFF');
  const deptObj =
    depts.find((d) => d.id === (raw.department_id || matchedTeam?.department_id)) || null;

  return {
    id: String(raw.id || matchedTeam?.id || `usr-${Date.now()}`),
    username: String(raw.username || matchedTeam?.username || raw.email || 'staff'),
    full_name: String(raw.full_name || matchedTeam?.full_name || raw.email || 'ผู้ใช้งานระบบ'),
    position_title: String(
      raw.position_title || matchedTeam?.position_title || 'บุคลากรวิทยาลัยฯ'
    ),
    email: String(raw.email || ''),
    phone: String(raw.phone || ''),
    role_id: String(raw.role_id || roleObj?.id || 'role-staff'),
    role_code: (raw.role_code || roleObj?.code || matchedTeam?.role_code || 'STAFF') as User['role_code'],
    department_id: raw.department_id ?? matchedTeam?.department_id ?? null,
    avatar_url: raw.avatar_url || null,
    is_active: raw.is_active !== false,
    created_at: String(raw.created_at || new Date().toISOString()),
    login_mode: raw.login_mode || 'STAFF',
    student_code: raw.student_code || null,
    role: roleObj ? { name_th: roleObj.name_th, tier_level: roleObj.tier_level } : undefined,
    department: deptObj ? { name_th: deptObj.name_th, code: deptObj.code } : null
  };
}

export async function fetchUsersDirect(): Promise<EnrichedAuthUser[]> {
  const [roles, depts] = await Promise.all([fetchRolesDirect(), fetchDepartmentsDirect()]);
  const client = await getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('users')
        .select('id,username,full_name,position_title,email,phone,role_id,department_id,avatar_url,is_active,created_at,status,deleted_at')
        .is('deleted_at', null)
        .order('created_at', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row) => enrichUserRecord(row, roles, depts));
      }
    } catch {
      // Fallback
    }
  }
  const merged = [...initialUsers];
  for (const t of DESIGNATED_TEAM_DEFAULTS) {
    if (!merged.some((u) => u.email.toLowerCase() === t.email.toLowerCase())) {
      merged.push({
        id: t.id,
        username: t.username,
        full_name: t.full_name,
        position_title: t.position_title,
        email: t.email,
        phone: '',
        role_id: t.role_id,
        role_code: t.role_code,
        department_id: t.department_id ?? undefined,
        is_active: true,
        created_at: new Date().toISOString()
      });
    }
  }
  return merged.map((u) => enrichUserRecord(u, roles, depts));
}

const SAFE_USER_PROFILE_COLUMNS =
  'id,username,full_name,position_title,email,phone,role_id,department_id,avatar_url,is_active,created_at,status,deleted_at';
const SAFE_USER_PROFILE_COLUMNS_BASE =
  'id,username,full_name,position_title,email,phone,role_id,department_id,avatar_url,is_active,created_at';

async function fetchSafeUserProfileByEmail(
  client: SupabaseClient,
  email: string
): Promise<Record<string, any> | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;
  try {
    const { data, error } = await client
      .from('users')
      .select(SAFE_USER_PROFILE_COLUMNS)
      .ilike('email', cleanEmail)
      .is('deleted_at', null)
      .limit(1);
    if (!error) {
      const row = Array.isArray(data) && data.length > 0 ? data[0] : null;
      return row && row.status !== 'deleted' ? row : null;
    }
    // Retry without soft-delete columns if schema doesn't define deleted_at/status yet
    if (/deleted_at|status|column/i.test(error.message || '')) {
      const fallback = await client
        .from('users')
        .select(SAFE_USER_PROFILE_COLUMNS_BASE)
        .ilike('email', cleanEmail)
        .limit(1);
      if (!fallback.error && Array.isArray(fallback.data) && fallback.data.length > 0) {
        return fallback.data[0];
      }
    }
  } catch {
    // Table may not exist or be protected by RLS; caller falls back to Supabase Auth metadata
  }
  return null;
}

function resolveTrustedAppRole(appMeta: Record<string, any>): User['role_code'] | undefined {
  const raw = String(appMeta.role || '').toUpperCase();
  if (raw === 'ADMIN') return 'SUPER_ADMIN';
  if (
    ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF', 'TEACHER'].includes(
      raw
    )
  ) {
    return raw as User['role_code'];
  }
  return undefined;
}

function buildAuthenticatedUser(
  supaUser: { id?: string; email?: string | null; user_metadata?: Record<string, any>; app_metadata?: Record<string, any> },
  dbUserRow: Record<string, any> | null,
  roles: Role[],
  depts: Department[]
): EnrichedAuthUser {
  if (dbUserRow) {
    return enrichUserRecord(dbUserRow, roles, depts);
  }
  const meta = (supaUser.user_metadata || {}) as Record<string, any>;
  const appMeta = (supaUser.app_metadata || {}) as Record<string, any>;
  const rawEmail = String(supaUser.email || '').toLowerCase();
  const matchedTeam = DESIGNATED_TEAM_DEFAULTS.find(
    (t) => t.email.toLowerCase() === rawEmail
  );
  const trustedAppRole = resolveTrustedAppRole(appMeta);
  const roleCode: User['role_code'] = matchedTeam?.role_code || trustedAppRole || 'STAFF';

  return enrichUserRecord(
    {
      id: matchedTeam?.id || supaUser.id || `usr-${Date.now()}`,
      username: matchedTeam?.username || rawEmail.split('@')[0],
      full_name: matchedTeam?.full_name || meta.full_name || rawEmail,
      position_title:
        matchedTeam?.position_title || meta.position_title || 'บุคลากร (Supabase Auth)',
      email: rawEmail,
      role_code: roleCode,
      department_id: matchedTeam ? matchedTeam.department_id : meta.department_id || 'dept-acad',
      is_active: true
    },
    roles,
    depts
  );
}

export async function loginWithSupabase(params: {
  identifier: string;
  password: string;
}): Promise<{ user: EnrichedAuthUser; message: string }> {
  const identifier = params.identifier.trim();
  const password = params.password;
  if (!identifier || !password) {
    throw new Error('กรุณากรอกอีเมลหรือชื่อผู้ใช้งาน และรหัสผ่าน');
  }

  const client = await getSupabaseClient();
  if (!client) {
    throw new Error(
      'ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY (หรือใช้โหมดทดลองใช้งานในแท็บที่ 4)'
    );
  }

  const cleanLower = identifier.toLowerCase();
  let emailToTry = '';

  if (cleanLower.includes('@')) {
    emailToTry = cleanLower;
  } else {
    const matchedByUsername = DESIGNATED_TEAM_DEFAULTS.find(
      (t) => t.username.toLowerCase() === cleanLower
    );
    if (matchedByUsername) {
      emailToTry = matchedByUsername.email.toLowerCase();
    } else {
      try {
        const { data, error } = await client
          .from('users')
          .select('email')
          .ilike('username', cleanLower)
          .limit(1);
        if (!error && Array.isArray(data) && data.length > 0 && data[0]?.email) {
          emailToTry = String(data[0].email).toLowerCase();
        }
      } catch {
        // Ignore; ask user to enter full email below
      }
    }
  }

  if (!emailToTry) {
    throw new Error(
      'ไม่พบชื่อผู้ใช้งานนี้ กรุณากรอกเป็นอีเมลเต็ม (เช่น admin@trct.ac.th)'
    );
  }

  const { data: authData, error: authError } = await client.auth.signInWithPassword({
    email: emailToTry,
    password
  });

  if (authError || !authData?.user) {
    const msg = String(authError?.message || '');
    if (/email not confirmed/i.test(msg)) {
      throw new Error(
        'บัญชีนี้ยังไม่ได้ยืนยันอีเมล — กรุณาไปที่ Supabase → Authentication → Users แล้วเปิด Auto Confirm User หรือกดยืนยันในอีเมล'
      );
    }
    if (/email logins are disabled|provider/i.test(msg)) {
      throw new Error(
        'ยังไม่ได้เปิดใช้งานการล็อกอินด้วยอีเมลใน Supabase (Authentication → Providers → Email)'
      );
    }
    if (/invalid login credentials/i.test(msg)) {
      throw new Error(
        'อีเมลหรือรหัสผ่านไม่ถูกต้อง — หรือยังไม่ได้สร้างบัญชีนี้ใน Supabase → Authentication → Users (หากเพิ่งย้ายขึ้น Vercel กรุณาเพิ่มอีเมลนี้และติ๊ก Auto Confirm User ในหน้า Supabase ก่อน)'
      );
    }
    throw new Error(msg ? `ไม่สามารถเข้าสู่ระบบได้: ${msg}` : 'อีเมล/ชื่อผู้ใช้งาน หรือรหัสผ่านไม่ถูกต้อง');
  }

  const [roles, depts, dbUserRow] = await Promise.all([
    fetchRolesDirect(),
    fetchDepartmentsDirect(),
    fetchSafeUserProfileByEmail(client, authData.user.email || emailToTry)
  ]);

  if (dbUserRow && dbUserRow.is_active === false) {
    await client.auth.signOut().catch(() => {});
    throw new Error('บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ');
  }

  const enriched = buildAuthenticatedUser(authData.user, dbUserRow, roles, depts);
  writeCachedSessionUser(enriched);

  // Best-effort login log insert
  void (async () => {
    try {
      await client.from('login_logs').insert({
        user_id: enriched.id,
        user_name: enriched.full_name,
        user_role: enriched.role_code,
        department: enriched.department?.name_th || enriched.department_id || null,
        action_type: 'LOGIN',
        last_menu_accessed: 'เข้าสู่ระบบผ่าน Supabase (Vercel)'
      });
    } catch {
      // Non-fatal
    }
  })();

  return {
    user: enriched,
    message: `เข้าสู่ระบบสำเร็จ: ${enriched.full_name}`
  };
}

export async function registerStaffWithSupabase(params: {
  full_name: string;
  username?: string;
  email: string;
  position_title?: string;
  phone?: string;
  department_id?: string | null;
  password: string;
}): Promise<{ pending_approval: boolean; message: string; user?: EnrichedAuthUser }> {
  const client = await getSupabaseClient();
  if (!client) {
    throw new Error('ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY');
  }
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanUsername = (params.username || cleanEmail.split('@')[0] || `user${Date.now()}`)
    .trim()
    .toLowerCase();

  const isReservedAccount = DESIGNATED_TEAM_DEFAULTS.some(
    (t) => t.email.toLowerCase() === cleanEmail || t.username.toLowerCase() === cleanUsername
  );
  if (isReservedAccount) {
    throw new Error(
      'บัญชีผู้ดูแลหลักนี้สงวนสิทธิ์ให้สร้างโดยตรงในหน้า Supabase → Authentication → Users เท่านั้น'
    );
  }

  const { data: signUpData, error: signUpError } = await client.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: {
        full_name: params.full_name.trim(),
        username: cleanUsername,
        position_title: params.position_title?.trim() || 'บุคลากร / ผู้ปฏิบัติงาน',
        department_id: params.department_id || null
      }
    }
  });
  if (signUpError) {
    throw new Error(`ลงทะเบียนผ่าน Supabase ไม่สำเร็จ: ${signUpError.message}`);
  }

  const newId = signUpData.user?.id || `usr-${Date.now().toString().slice(-6)}`;

  try {
    await client.from('users').insert({
      id: newId,
      username: cleanUsername,
      password_hash: 'supabase_auth_managed',
      full_name: params.full_name.trim(),
      position_title: params.position_title?.trim() || 'บุคลากร / ผู้ปฏิบัติงาน',
      email: cleanEmail,
      phone: params.phone?.trim() || '',
      role_id: 'role-staff',
      department_id: params.department_id || null,
      is_active: false
    });
  } catch {
    // Non-fatal if RLS prevents insert into users
  }

  return {
    pending_approval: true,
    message: `ลงทะเบียนบัญชี ${params.full_name.trim()} สำเร็จแล้ว กรุณายืนยันอีเมล (หากเปิดใช้งาน) และรอผู้ดูแลระบบอนุมัติเปิดใช้งาน`
  };
}

export async function loginStudentOrParentWithSupabase(params: {
  student_code: string;
  credential: string;
  login_type: 'STUDENT' | 'PARENT';
  is_register?: boolean;
  full_name?: string;
  major_name?: string;
  level?: string;
  parent_name?: string;
  parent_phone?: string;
}): Promise<{ user: EnrichedAuthUser; message: string }> {
  const studentCode = params.student_code.trim();
  const credential = params.credential.trim();
  if (!studentCode || !credential) {
    throw new Error('กรุณากรอกรหัสประจำตัวนักเรียน และเลขบัตรประชาชน หรือวันเดือนปีเกิด');
  }

  const client = await getSupabaseClient();
  let matchedStudent: Record<string, any> | null = null;

  if (client) {
    try {
      const { data } = await client
        .from('students')
        .select('*')
        .ilike('student_code', studentCode)
        .limit(1);
      if (data && data.length > 0) {
        const s = data[0];
        const credMatch =
          !s.citizen_id ||
          s.citizen_id === credential ||
          s.birth_date === credential ||
          s.student_code === credential;
        if (!credMatch && !params.is_register) {
          throw new Error('รหัสประจำตัวนักเรียน หรือเลขบัตรประชาชน/วันเกิดไม่ตรงกับข้อมูลในระบบ');
        }
        matchedStudent = s;
      } else if (params.is_register) {
        const nameParts = (params.full_name || 'สมชาย รักเรียน').trim().split(/\s+/);
        const firstName = nameParts[0] || 'สมชาย';
        const lastName = nameParts.slice(1).join(' ') || 'รักเรียน';
        const digits = credential.replace(/\D/g, '');
        const newRow = {
          id: `std-${Date.now()}`,
          student_code: studentCode,
          citizen_id: digits.length === 13 ? digits : '1219900123456',
          birth_date: digits.length !== 13 ? credential : '2008-05-15',
          title: 'นาย',
          first_name: firstName,
          last_name: lastName,
          major_code: '20101',
          major_name: params.major_name || 'สาขาวิชาช่างยนต์',
          level: params.level || 'ปวช.',
          class_group: '1/1',
          parent_name: params.parent_name || `ผู้ปกครองของ ${firstName} ${lastName}`,
          parent_phone: params.parent_phone || '089-123-4567'
        };
        const { data: inserted } = await client
          .from('students')
          .insert(newRow)
          .select('*')
          .single();
        matchedStudent = inserted || newRow;
      }
    } catch (err: any) {
      if (err?.message?.includes('ไม่ตรงกับข้อมูล')) throw err;
    }
  }

  const displayName = matchedStudent
    ? params.login_type === 'PARENT'
      ? matchedStudent.parent_name || `ผู้ปกครองของ ${matchedStudent.first_name || ''} ${matchedStudent.last_name || ''}`.trim()
      : `${matchedStudent.title || ''}${matchedStudent.first_name || 'นักศึกษา'} ${matchedStudent.last_name || ''}`.trim()
    : params.login_type === 'PARENT'
    ? params.parent_name || `ผู้ปกครองนักศึกษา (${studentCode})`
    : params.full_name || `นักศึกษา (${studentCode})`;

  const roleCode: User['role_code'] = params.login_type === 'PARENT' ? 'PARENT' : 'STUDENT';
  const authUser: EnrichedAuthUser = {
    id:
      params.login_type === 'PARENT'
        ? matchedStudent?.parent_user_id || `usr-parent-${studentCode}`
        : matchedStudent?.user_id || `usr-student-${studentCode}`,
    username: `${params.login_type.toLowerCase()}.${studentCode}`,
    full_name: displayName,
    position_title:
      params.login_type === 'PARENT'
        ? 'ผู้ปกครองนักศึกษา (Parent Portal)'
        : `${matchedStudent?.level || params.level || 'ปวช.'} • ${matchedStudent?.major_name || params.major_name || 'สาขาวิชาช่างยนต์'}`,
    email: `${studentCode}@student.trct.ac.th`,
    phone: matchedStudent?.parent_phone || params.parent_phone || '',
    role_id: params.login_type === 'PARENT' ? 'role-parent' : 'role-student',
    role_code: roleCode,
    department_id: 'dept-acad',
    student_code: studentCode,
    login_mode: params.login_type,
    is_active: true,
    created_at: new Date().toISOString(),
    role: {
      name_th: params.login_type === 'PARENT' ? 'ผู้ปกครองนักเรียน (Parent)' : 'นักเรียน / นักศึกษา',
      tier_level: 4
    },
    department: {
      name_th: 'กลุ่มงานวิชาการ',
      code: 'DEPT-ACAD'
    }
  };

  writeCachedSessionUser(authUser);
  return {
    user: authUser,
    message: `${params.is_register ? 'สมัครสมาชิกและเข้าสู่' : 'เข้าสู่'}ระบบพอร์ทัล${params.login_type === 'PARENT' ? 'ผู้ปกครอง' : 'นักเรียน'}สำเร็จ`
  };
}

export function enterSandboxDemo(
  persona: 'FULL_SYSTEM' | 'STUDENT_DEMO' | 'PARENT_DEMO' = 'FULL_SYSTEM'
): { user: EnrichedAuthUser; message: string } {
  const demoRoleCode: User['role_code'] =
    persona === 'STUDENT_DEMO'
      ? 'STUDENT'
      : persona === 'PARENT_DEMO'
      ? 'PARENT'
      : 'SUPER_ADMIN';

  const sandboxUser: EnrichedAuthUser = {
    id: 'usr-sandbox-demo-guest',
    username: 'guest_demo',
    email: 'guest.demo@trct.ac.th',
    full_name:
      demoRoleCode === 'STUDENT'
        ? 'นักศึกษาตัวอย่าง (โหมดทดลองใช้งาน Demo Mode)'
        : demoRoleCode === 'PARENT'
        ? 'ผู้ปกครองตัวอย่าง (โหมดทดลองใช้งาน Demo Mode)'
        : 'ผู้เยี่ยมชม / ทดลองใช้งานระบบ (Sandbox Demo)',
    position_title:
      demoRoleCode === 'STUDENT'
        ? 'นักศึกษา ปวช./ปวส. (ข้อมูลจำลอง Sandbox)'
        : demoRoleCode === 'PARENT'
        ? 'ผู้ปกครองนักศึกษา (ข้อมูลจำลอง Sandbox)'
        : 'ผู้ดูแลระบบ / ทดลองใช้งานบน Vercel (Demo Mode)',
    phone: '038-000-000',
    role_id:
      demoRoleCode === 'STUDENT'
        ? 'role-student'
        : demoRoleCode === 'PARENT'
        ? 'role-parent'
        : 'role-super-admin',
    role_code: demoRoleCode,
    department_id: 'dept-acad',
    student_code: '6720101001',
    login_mode: 'SANDBOX_DEMO',
    is_active: true,
    created_at: new Date().toISOString(),
    role: {
      name_th: 'โหมดทดลองใช้งาน (Sandbox Demo)',
      tier_level: 1
    },
    department: {
      name_th: 'โหมดสาธิตระบบ (Sandbox Demo)',
      code: 'DEPT-ACAD'
    }
  };

  writeCachedSessionUser(sandboxUser);
  return {
    user: sandboxUser,
    message: 'เข้าสู่โหมดทดลองใช้งานระบบ (Demo Mode) สำเร็จ'
  };
}

export async function getCurrentSessionUser(): Promise<EnrichedAuthUser | null> {
  const cached = readCachedSessionUser();
  if (cached) return cached;

  const client = await getSupabaseClient();
  if (!client) return null;

  try {
    const { data } = await client.auth.getSession();
    const supaUser = data.session?.user;
    if (!supaUser) return null;

    const email = String(supaUser.email || '').toLowerCase();
    const [roles, depts, dbUserRow] = await Promise.all([
      fetchRolesDirect(),
      fetchDepartmentsDirect(),
      fetchSafeUserProfileByEmail(client, email)
    ]);

    if (dbUserRow && dbUserRow.is_active === false) {
      await client.auth.signOut().catch(() => {});
      return null;
    }

    const enriched = buildAuthenticatedUser(supaUser, dbUserRow, roles, depts);
    writeCachedSessionUser(enriched);
    return enriched;
  } catch {
    return null;
  }
}

export async function logoutSupabaseSession(): Promise<void> {
  writeCachedSessionUser(null);
  const client = await getSupabaseClient();
  if (client) {
    try {
      await client.auth.signOut();
    } catch {
      // Ignore
    }
  }
}

export async function fetchSystemConfigDirect(): Promise<SystemConfig> {
  return dbGetSettingDirect<SystemConfig>('system_config', DEFAULT_SYSTEM_CONFIG);
}

export async function fetchSmartLibraryStateDirect<T = any>(fallbackLibrary?: T): Promise<{
  library: T | null;
  shared_students: any[];
}> {
  const [libState, students] = await Promise.all([
    dbGetSettingDirect<T | null>('smart_library_state', fallbackLibrary ?? null),
    (async () => {
      const client = await getSupabaseClient();
      if (!client) return [];
      try {
        const { data } = await client
          .from('students')
          .select('student_code,title,first_name,last_name,major_name,level,class_group')
          .limit(300);
        return data || [];
      } catch {
        return [];
      }
    })()
  ]);
  return {
    library: libState ?? fallbackLibrary ?? null,
    shared_students: students
  };
}

export async function saveSmartLibraryStateDirect<T = any>(nextState: T): Promise<boolean> {
  return dbSetSettingDirect('smart_library_state', nextState);
}

export async function fetchBootstrapWorkspaceData(activeUser: EnrichedAuthUser): Promise<{
  departments: Department[];
  modules: (SystemModule & { current_department?: Department | null; active_assignment_id?: string })[];
  assignments: ModuleAssignment[];
  records: DataRecord[];
  roles: Role[];
  users: EnrichedAuthUser[];
  permissions: AdminPermission[];
  auditLogs: SystemAuditLog[];
  systemConfig: SystemConfig;
  delegations: Record<string, any>;
}> {
  const client = await getSupabaseClient();
  const [departments, roles, users, systemConfig, delegations] = await Promise.all([
    fetchDepartmentsDirect(),
    fetchRolesDirect(),
    fetchUsersDirect(),
    fetchSystemConfigDirect(),
    dbGetSettingDirect<Record<string, any>>(
      'role_task_delegations_v1',
      buildDefaultDelegationsMap()
    )
  ]);

  let modulesList: SystemModule[] = initialModules;
  let assignmentsList: ModuleAssignment[] = initialModuleAssignments;
  let recordsList: DataRecord[] = initialDataRecords;
  let permissionsList: AdminPermission[] = initialPermissions;
  let auditLogsList: SystemAuditLog[] = initialAuditLogs;

  if (client) {
    const [mRes, aRes, rRes, pRes, lRes] = await Promise.allSettled([
      client.from('system_modules').select('*').order('code', { ascending: true }),
      client.from('module_assignments').select('*').order('created_at', { ascending: false }),
      client.from('data_records').select('*').order('created_at', { ascending: false }).limit(200),
      activeUser.role_code === 'SUPER_ADMIN'
        ? client.from('admin_permissions').select('*')
        : Promise.resolve({ data: null }),
      activeUser.role_code === 'SUPER_ADMIN'
        ? client
            .from('system_audit_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100)
        : Promise.resolve({ data: null })
    ]);

    if (mRes.status === 'fulfilled' && Array.isArray(mRes.value.data) && mRes.value.data.length > 0) {
      modulesList = mRes.value.data as SystemModule[];
    }
    if (aRes.status === 'fulfilled' && Array.isArray(aRes.value.data) && aRes.value.data.length > 0) {
      assignmentsList = aRes.value.data as ModuleAssignment[];
    }
    if (rRes.status === 'fulfilled' && Array.isArray(rRes.value.data) && rRes.value.data.length > 0) {
      recordsList = rRes.value.data as DataRecord[];
    }
    if (pRes.status === 'fulfilled' && Array.isArray((pRes.value as any).data)) {
      permissionsList = (pRes.value as any).data as AdminPermission[];
    }
    if (lRes.status === 'fulfilled' && Array.isArray((lRes.value as any).data)) {
      auditLogsList = (lRes.value as any).data as SystemAuditLog[];
    }
  }

  const enrichedModules = modulesList.map((mod) => {
    const activeAsgn = assignmentsList.find(
      (a) => a.module_id === mod.id && a.status === 'ACTIVE'
    );
    const dept = activeAsgn
      ? departments.find((d) => d.id === activeAsgn.department_id) || null
      : null;
    return {
      ...mod,
      current_department: dept,
      active_assignment_id: activeAsgn?.id
    };
  });

  return {
    departments,
    modules: enrichedModules,
    assignments: assignmentsList,
    records: recordsList,
    roles,
    users,
    permissions: permissionsList,
    auditLogs: auditLogsList,
    systemConfig,
    delegations:
      delegations && Object.keys(delegations).length > 0
        ? delegations
        : buildDefaultDelegationsMap()
  };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

async function parseJsonBody(init?: RequestInit): Promise<Record<string, any>> {
  if (!init?.body) return {};
  if (typeof init.body === 'string') {
    try {
      return JSON.parse(init.body) as Record<string, any>;
    } catch {
      return {};
    }
  }
  return {};
}

/**
 * In-app Supabase-backed API dispatcher: intercepts legacy `/api/*` calls from any module
 * so Vercel static deployments never hit non-existent `/api/...` routes or return HTML 404 errors.
 */
export async function dispatchClientApi(urlStr: string, init?: RequestInit): Promise<Response> {
  const parsed = new URL(urlStr, window.location.origin);
  const path = parsed.pathname;
  const method = String(init?.method || 'GET').toUpperCase();
  const body = await parseJsonBody(init);
  const client: SupabaseClient | null = await getSupabaseClient();
  const currentUser = await getCurrentSessionUser();

  try {
    // 1. Health & Database Status
    if (path === '/api/health' || path === '/api/database/status') {
      const health = await fetchSupabaseHealth();
      return jsonResponse({
        status: health.connected ? 'ok' : 'disconnected',
        ok: health.connected,
        database: {
          configured: health.configured,
          connected: health.connected,
          mode: health.connected ? 'SUPABASE_CONNECTED' : 'SUPABASE_DISCONNECTED',
          is_supabase: true,
          host: health.supabaseUrl ? new URL(health.supabaseUrl).hostname : null,
          table_counts: health.tableCounts,
          error: health.error
        },
        checked_at: health.checkedAt
      });
    }

    // 2. Auth endpoints
    if (path === '/api/auth/current-user' || path === '/api/auth/me') {
      return jsonResponse({
        success: Boolean(currentUser),
        authenticated: Boolean(currentUser),
        data: currentUser
      });
    }
    if (path === '/api/auth/login' && method === 'POST') {
      const res = await loginWithSupabase({
        identifier: String(body.identifier || body.email || body.username || ''),
        password: String(body.password || '')
      });
      return jsonResponse({ success: true, message: res.message, data: res.user });
    }
    if (path === '/api/auth/register' && method === 'POST') {
      const res = await registerStaffWithSupabase({
        full_name: String(body.full_name || ''),
        username: body.username ? String(body.username) : undefined,
        email: String(body.email || ''),
        position_title: body.position_title ? String(body.position_title) : undefined,
        phone: body.phone ? String(body.phone) : undefined,
        department_id: body.department_id ? String(body.department_id) : null,
        password: String(body.password || '')
      });
      return jsonResponse({ success: true, ...res }, 201);
    }
    if (path === '/api/auth/student-login' && method === 'POST') {
      const res = await loginStudentOrParentWithSupabase({
        student_code: String(body.student_code || ''),
        credential: String(body.credential || ''),
        login_type: body.login_type === 'PARENT' ? 'PARENT' : 'STUDENT',
        is_register: Boolean(body.is_register),
        full_name: body.full_name ? String(body.full_name) : undefined,
        major_name: body.major_name ? String(body.major_name) : undefined,
        level: body.level ? String(body.level) : undefined,
        parent_name: body.parent_name ? String(body.parent_name) : undefined,
        parent_phone: body.parent_phone ? String(body.parent_phone) : undefined
      });
      return jsonResponse({ success: true, message: res.message, data: res.user });
    }
    if (path === '/api/auth/demo-login' && method === 'POST') {
      const res = enterSandboxDemo((body.persona || 'FULL_SYSTEM') as any);
      return jsonResponse({ success: true, message: res.message, data: res.user });
    }
    if (path === '/api/auth/logout' && method === 'POST') {
      await logoutSupabaseSession();
      return jsonResponse({ success: true, message: 'ออกจากระบบเรียบร้อยแล้ว' });
    }
    if (path === '/api/auth/profile' && method === 'PUT' && currentUser) {
      const updatedUser: EnrichedAuthUser = {
        ...currentUser,
        full_name: body.full_name ? String(body.full_name) : currentUser.full_name,
        phone: body.phone !== undefined ? String(body.phone) : currentUser.phone,
        position_title: body.position_title
          ? String(body.position_title)
          : currentUser.position_title,
        avatar_url: body.avatar_url !== undefined ? body.avatar_url : currentUser.avatar_url
      };
      if (client) {
        await client
          .from('users')
          .update({
            full_name: updatedUser.full_name,
            phone: updatedUser.phone,
            position_title: updatedUser.position_title,
            avatar_url: updatedUser.avatar_url,
            updated_at: new Date().toISOString()
          })
          .eq('id', currentUser.id);
      }
      writeCachedSessionUser(updatedUser);
      return jsonResponse({ success: true, message: 'อัปเดตโปรไฟล์สำเร็จ', data: updatedUser });
    }

    // 3. Core Tables (Departments, Roles, Users, Modules, Assignments, Records, Permissions, Logs)
    if (path === '/api/departments') {
      return jsonResponse({ success: true, data: await fetchDepartmentsDirect() });
    }
    if (path === '/api/roles') {
      return jsonResponse({ success: true, data: await fetchRolesDirect() });
    }
    if (path === '/api/users' && method === 'GET') {
      return jsonResponse({ success: true, data: await fetchUsersDirect() });
    }
    if (path === '/api/modules' && method === 'GET') {
      const ws = currentUser
        ? await fetchBootstrapWorkspaceData(currentUser)
        : null;
      return jsonResponse({ success: true, data: ws?.modules || initialModules });
    }
    if (path === '/api/module-assignments' && method === 'GET') {
      const ws = currentUser
        ? await fetchBootstrapWorkspaceData(currentUser)
        : null;
      return jsonResponse({
        success: true,
        data: ws?.assignments || initialModuleAssignments
      });
    }
    if (path === '/api/data-records' && method === 'GET') {
      const ws = currentUser
        ? await fetchBootstrapWorkspaceData(currentUser)
        : null;
      return jsonResponse({ success: true, data: ws?.records || initialDataRecords });
    }
    if (path === '/api/data-records' && method === 'POST') {
      const newRec = {
        id: `rec-${Date.now()}`,
        record_code: String(body.record_code || `REC-${Date.now().toString().slice(-6)}`),
        module_id: String(body.module_id || 'mod-acad-01'),
        record_type: String(body.record_type || 'GENERAL'),
        title: String(body.title || 'รายการบันทึกใหม่'),
        description: String(body.description || ''),
        amount: Number(body.amount || 0),
        payload: body.payload || {},
        status: String(body.status || 'SUBMITTED'),
        created_by_user_id: currentUser?.id || 'usr-admin',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      if (client) {
        await client.from('data_records').insert(newRec);
      }
      return jsonResponse({ success: true, data: newRec }, 201);
    }
    if (path === '/api/admin-permissions') {
      return jsonResponse({ success: true, data: initialPermissions });
    }
    if (path === '/api/audit-logs') {
      if (client) {
        const { data } = await client
          .from('system_audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);
        if (data && data.length > 0) return jsonResponse({ success: true, data });
      }
      return jsonResponse({ success: true, data: initialAuditLogs });
    }
    if (path === '/api/db-stats') {
      const health = await fetchSupabaseHealth();
      return jsonResponse({
        success: true,
        data: {
          mode: 'SUPABASE_DIRECT',
          connected: health.connected,
          counts: health.tableCounts
        }
      });
    }

    // 4. System Config, Role Delegations, Smart Library State
    if (path === '/api/system/config') {
      if (method === 'GET') {
        return jsonResponse({ success: true, data: await fetchSystemConfigDirect() });
      }
      const nextCfg = { ...DEFAULT_SYSTEM_CONFIG, ...body, updated_at: new Date().toISOString() };
      await dbSetSettingDirect('system_config', nextCfg);
      return jsonResponse({ success: true, data: nextCfg });
    }
    if (path === '/api/system/maintenance' && method === 'POST') {
      const cur = await fetchSystemConfigDirect();
      const nextCfg: SystemConfig = {
        ...cur,
        maintenance_mode: Boolean(body.enabled),
        updated_at: new Date().toISOString()
      };
      await dbSetSettingDirect('system_config', nextCfg);
      return jsonResponse({
        success: true,
        message: nextCfg.maintenance_mode
          ? 'เปิดโหมดปิดปรับปรุงระบบแล้ว'
          : 'ปิดโหมดบำรุงรักษาและเปิดใช้งานระบบปกติแล้ว',
        data: nextCfg
      });
    }
    if (path === '/api/role-delegations/state') {
      if (method === 'GET') {
        const [delegations, users] = await Promise.all([
          dbGetSettingDirect<Record<string, any>>(
            'role_task_delegations_v1',
            buildDefaultDelegationsMap()
          ),
          fetchUsersDirect()
        ]);
        return jsonResponse({ success: true, data: delegations, users });
      }
      if (method === 'PUT' || method === 'POST') {
        const cur = await dbGetSettingDirect<Record<string, any>>(
          'role_task_delegations_v1',
          buildDefaultDelegationsMap()
        );
        const key = String(body.person_key || body.user_id || '');
        const next = key ? { ...cur, [key]: body } : (body.delegations || cur);
        await dbSetSettingDirect('role_task_delegations_v1', next);
        return jsonResponse({ success: true, message: 'บันทึกการมอบหมายสิทธิ์สำเร็จ', data: next });
      }
    }
    if (path === '/api/smart-library/state') {
      if (method === 'GET') {
        const state = await fetchSmartLibraryStateDirect(null);
        return jsonResponse({
          success: true,
          data: state.library,
          shared_students: state.shared_students
        });
      }
      if (method === 'PUT' || method === 'POST') {
        const nextLib = body.library || body;
        await saveSmartLibraryStateDirect(nextLib);
        return jsonResponse({ success: true, data: nextLib });
      }
    }

    // 5. College Services (Official Document Forms + Create/Edit)
    if (path.startsWith('/api/college-services/documents')) {
      const KEY_FORMS = 'college_services_official_forms_v1';
      const forms = await dbGetSettingDirect<any[]>(KEY_FORMS, []);
      if (path === '/api/college-services/documents' && method === 'GET') {
        return jsonResponse({
          success: true,
          data: { documents: forms, can_upload: true }
        });
      }
      if (path === '/api/college-services/documents' && method === 'POST') {
        const doc = {
          id: `form-${Date.now()}`,
          category: String(body.category || 'HR_LEAVE'),
          title: String(body.title || 'แบบฟอร์มราชการ'),
          description: String(body.description || ''),
          department_owner: String(
            body.department_owner || currentUser?.department?.name_th || 'กลุ่มงานบริหารทรัพยากร'
          ),
          file_name: String(body.file_name || 'form.pdf'),
          mime_type: String(body.mime_type || 'application/pdf'),
          file_size_label: String(body.file_size_label || '64 KB'),
          data_url: body.data_url || null,
          download_count: 0,
          uploaded_by: currentUser?.full_name || 'ผู้ดูแลระบบ',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        const next = [doc, ...forms];
        await dbSetSettingDirect(KEY_FORMS, next);
        return jsonResponse({ success: true, data: doc }, 201);
      }
      const matchId = path.match(/^\/api\/college-services\/documents\/([^/]+)(\/download)?$/);
      if (matchId) {
        const docId = decodeURIComponent(matchId[1]);
        const isDownload = Boolean(matchId[2]);
        if (isDownload && method === 'POST') {
          const next = forms.map((f) =>
            f.id === docId ? { ...f, download_count: (f.download_count || 0) + 1 } : f
          );
          await dbSetSettingDirect(KEY_FORMS, next);
          return jsonResponse({ success: true, data: next.find((f) => f.id === docId) || null });
        }
        if (method === 'PATCH' || method === 'PUT') {
          let updatedDoc: any = null;
          const next = forms.map((f) => {
            if (f.id !== docId) return f;
            updatedDoc = {
              ...f,
              ...body,
              updated_by: currentUser?.full_name || 'ผู้ดูแลระบบ',
              updated_at: new Date().toISOString()
            };
            return updatedDoc;
          });
          await dbSetSettingDirect(KEY_FORMS, next);
          return jsonResponse({ success: true, data: updatedDoc });
        }
        if (method === 'DELETE') {
          const next = forms.filter((f) => f.id !== docId);
          await dbSetSettingDirect(KEY_FORMS, next);
          return jsonResponse({ success: true, message: 'ลบแบบฟอร์มเรียบร้อยแล้ว' });
        }
      }
    }

    // 6. PR & OIT Center (HomePinnedPrOitWidget & PrOitCenterView)
    if (path.startsWith('/api/pr-oit')) {
      const news = await dbGetSettingDirect<any[]>('pr_oit_news_v1', []);
      const disclosures = await dbGetSettingDirect<any[]>('pr_oit_disclosures_v1', []);
      if (path === '/api/pr-oit/summary') {
        return jsonResponse({
          success: true,
          data: {
            pinned_news: news.filter((n) => n.is_pinned).slice(0, 5),
            recent_news: news.slice(0, 6),
            disclosures: disclosures.slice(0, 6)
          }
        });
      }
      if (path === '/api/pr-oit/news' && method === 'GET') {
        return jsonResponse({ success: true, data: news });
      }
      if (path === '/api/pr-oit/disclosures' && method === 'GET') {
        return jsonResponse({ success: true, data: disclosures });
      }
      if (path === '/api/pr-oit/news' && method === 'POST') {
        const item = {
          id: `news-${Date.now()}`,
          ...body,
          views: 0,
          downloads: 0,
          created_by: currentUser?.full_name || 'งานประชาสัมพันธ์',
          created_at: new Date().toISOString()
        };
        await dbSetSettingDirect('pr_oit_news_v1', [item, ...news]);
        return jsonResponse({ success: true, data: item }, 201);
      }
      if (path === '/api/pr-oit/disclosures' && method === 'POST') {
        const item = {
          id: `oit-${Date.now()}`,
          ...body,
          downloads: 0,
          created_by: currentUser?.full_name || 'งานประชาสัมพันธ์',
          created_at: new Date().toISOString()
        };
        await dbSetSettingDirect('pr_oit_disclosures_v1', [item, ...disclosures]);
        return jsonResponse({ success: true, data: item }, 201);
      }
    }

    // 7. Students & Majors direct Supabase access
    if (path === '/api/students' && method === 'GET' && client) {
      const { data } = await client.from('students').select('*').order('student_code', { ascending: true });
      return jsonResponse({ success: true, data: data || [] });
    }
    if (path === '/api/majors' && method === 'GET' && client) {
      const { data } = await client.from('majors').select('*').order('major_code', { ascending: true });
      return jsonResponse({ success: true, data: data || [] });
    }

    // 8. Generic module_entries / system_settings persistence for remaining SPA endpoints
    const normalizedDomain = path
      .replace(/^\/api\/(v1\/)?/, '')
      .split('/')[0]
      .replace(/[^a-zA-Z0-9_-]/g, '_');
    const settingKey = `api_store:${path.replace(/[^a-zA-Z0-9_/-]/g, '_')}`;

    if (method === 'GET') {
      const saved = await dbGetSettingDirect<any>(settingKey, null);
      if (saved !== null) {
        return jsonResponse({ success: true, data: saved });
      }
      const entries = await listEntriesDirect(normalizedDomain);
      return jsonResponse({
        success: true,
        data: entries.map((e) => ({ id: e.id, title: e.title, status: e.status, ...e.data }))
      });
    }

    // Mutating fallback: save to system_settings or module_entries in Supabase
    const createdEntry = await insertEntryDirect(
      normalizedDomain,
      path,
      String(body.title || body.name || path),
      String(body.status || 'ACTIVE'),
      body,
      currentUser?.id
    );
    return jsonResponse({
      success: true,
      message: 'บันทึกข้อมูลลงฐานข้อมูล Supabase สำเร็จ',
      data: { id: createdEntry.id, ...body }
    });
  } catch (err: any) {
    return jsonResponse(
      {
        success: false,
        error: err?.message || 'ไม่สามารถเชื่อมต่อ Supabase ได้'
      },
      err?.message?.includes('ไม่ถูกต้อง') ? 401 : 500
    );
  }
}
