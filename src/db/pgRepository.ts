/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Pure PostgreSQL (Supabase) Repository Layer — Zero Mock Data
 */

import type pg from 'pg';
import { pgPool } from './postgresPool.ts';
import type {
  Department,
  SystemModule,
  ModuleAssignment,
  DataRecord,
  User,
  Role,
  AdminPermission,
  SystemAuditLog,
  ApprovalWorkflowInstance,
  SystemNotification
} from '../types/schema.ts';
import type {
  MajorProgram,
  StudentMasterRecord,
  LoanDetails,
  TuitionReceiptItem,
  StudentGradeItem
} from '../types/phase4Schema.ts';
import { hashPasswordAsync } from '../utils/authHelper.ts';

export class DatabaseUnavailableError extends Error {
  statusCode = 503;
  constructor(message = 'ไม่สามารถเชื่อมต่อฐานข้อมูล PostgreSQL (Supabase) ได้ กรุณาตรวจสอบการตั้งค่าฐานข้อมูล') {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

export function requirePgPool(): pg.Pool {
  if (!pgPool) {
    throw new DatabaseUnavailableError();
  }
  return pgPool;
}

// ============================================================================
// Roles & Departments
// ============================================================================
let provincialRolesEnsured = false;
export async function dbListRoles(): Promise<Role[]> {
  const pool = requirePgPool();
  if (!provincialRolesEnsured) {
    try {
      await pool.query(`
        INSERT INTO roles (id, code, name_th, name_en, tier_level, description)
        VALUES
          (
            'role-pao-education',
            'PAO_EDUCATION',
            'กองการศึกษา ศาสนา และวัฒนธรรม (ต้นสังกัด อบจ.ระยอง • Read-Only)',
            'PAO Division of Education, Religion and Culture (Read-Only Oversight)',
            2,
            'หน่วยงานต้นสังกัด อบจ.ระยอง (Read-Only) ดูรายงานสถิติผู้เรียน 10 สาขาวิชา อัตราเข้าเรียน/การสอน ผลสัมฤทธิ์ และความพร้อมประกันคุณภาพ IQA/EQA'
          ),
          (
            'role-pao-strategy',
            'PAO_STRATEGY',
            'สำนักยุทธศาสตร์และงบประมาณ (ต้นสังกัด อบจ.ระยอง • Read-Only)',
            'PAO Bureau of Strategy and Budget (Read-Only Oversight)',
            2,
            'หน่วยงานต้นสังกัด อบจ.ระยอง (Read-Only) ดูรายงานแผนพัฒนา 5 ปี แผนปฏิบัติการประจำปี สถานะโครงการรายไตรมาส และการเบิกจ่ายงบประมาณ'
          )
        ON CONFLICT (id) DO UPDATE SET
          code = EXCLUDED.code,
          name_th = EXCLUDED.name_th,
          name_en = EXCLUDED.name_en,
          tier_level = EXCLUDED.tier_level,
          description = EXCLUDED.description;
      `);
      provincialRolesEnsured = true;
    } catch {
      // Non-fatal if DB is read-only
    }
  }
  const res = await pool.query(`SELECT id, code, name_th, name_en, tier_level, description FROM roles ORDER BY tier_level ASC, id ASC`);
  return res.rows;
}

export async function dbListDepartments(): Promise<Department[]> {
  const pool = requirePgPool();
  const res = await pool.query(`
    SELECT id, code, name_th, name_en, description, head_title, color, icon, sort_order, created_at, updated_at
    FROM departments
    ORDER BY sort_order ASC, id ASC
  `);
  return res.rows.map((r) => ({
    ...r,
    created_at: new Date(r.created_at).toISOString(),
    updated_at: new Date(r.updated_at).toISOString()
  }));
}

export async function dbCreateDepartment(params: {
  code?: string;
  name_th: string;
  name_en?: string;
  description?: string;
  head_title?: string;
  color?: string;
  icon?: string;
  sort_order?: number;
  leader_name?: string;
  leader_position?: string;
  updated_by?: string;
}): Promise<{ department: Department; orgNodeId: string }> {
  const pool = requirePgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const maxSortRes = await client.query(`SELECT COALESCE(MAX(sort_order), 0)::int AS max_sort FROM departments`);
    const nextSort = params.sort_order && params.sort_order > 0 ? params.sort_order : (maxSortRes.rows[0]?.max_sort || 0) + 1;
    const deptId = `dept-custom-${Date.now()}`;
    const rawCode = String(params.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const deptCode = rawCode || `DEPT-${String(nextSort).padStart(2, '0')}-${String(Date.now()).slice(-3)}`;
    const nameTh = String(params.name_th).trim();
    const nameEn = String(params.name_en || nameTh).trim();
    const headTitle = String(params.head_title || `หัวหน้า${nameTh}`).trim();
    const description = String(params.description || '').trim();
    const color = String(params.color || '#2563eb').trim();
    const icon = String(params.icon || 'Layers').trim();

    const insertDeptRes = await client.query(
      `INSERT INTO departments (id, code, name_th, name_en, description, head_title, color, icon, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [deptId, deptCode, nameTh, nameEn, description, headTitle, color, icon, nextSort]
    );
    const deptRow = insertDeptRes.rows[0];

    const orgNodeId = `org-${deptId}`;
    await client.query(
      `INSERT INTO org_chart_nodes (
         id, parent_id, node_tier, department_id, module_id,
         title_th, subtitle_th, color_theme, sort_order,
         leader_name, leader_position, leader_phone, staff_members, updated_by
       )
       VALUES ($1, 'org-top-exec', 'DEPARTMENT', $2, NULL, $3, $4, 'BLUE', $5, $6, $7, '', '[]'::jsonb, $8)
       ON CONFLICT (id) DO NOTHING`,
      [
        orgNodeId,
        deptId,
        nameTh,
        nameEn,
        nextSort,
        String(params.leader_name || 'รอระบุหัวหน้ากลุ่มงาน').trim(),
        String(params.leader_position || headTitle).trim(),
        String(params.updated_by || 'System Admin')
      ]
    );

    await client.query('COMMIT');
    return {
      department: {
        ...deptRow,
        created_at: new Date(deptRow.created_at).toISOString(),
        updated_at: new Date(deptRow.updated_at).toISOString()
      },
      orgNodeId
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function dbUpdateDepartment(
  id: string,
  params: {
    code?: string;
    name_th?: string;
    name_en?: string;
    description?: string;
    head_title?: string;
    color?: string;
    icon?: string;
    sort_order?: number;
    leader_name?: string;
    leader_position?: string;
    updated_by?: string;
  }
): Promise<Department | null> {
  const pool = requirePgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingRes = await client.query(`SELECT * FROM departments WHERE id = $1 LIMIT 1`, [id]);
    if (existingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    const updatedRes = await client.query(
      `UPDATE departments
       SET code = COALESCE($1, code),
           name_th = COALESCE($2, name_th),
           name_en = COALESCE($3, name_en),
           description = COALESCE($4, description),
           head_title = COALESCE($5, head_title),
           color = COALESCE($6, color),
           icon = COALESCE($7, icon),
           sort_order = COALESCE($8, sort_order),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING *`,
      [
        params.code !== undefined ? String(params.code).trim().toUpperCase() : null,
        params.name_th !== undefined ? String(params.name_th).trim() : null,
        params.name_en !== undefined ? String(params.name_en).trim() : null,
        params.description !== undefined ? String(params.description).trim() : null,
        params.head_title !== undefined ? String(params.head_title).trim() : null,
        params.color !== undefined ? String(params.color).trim() : null,
        params.icon !== undefined ? String(params.icon).trim() : null,
        params.sort_order !== undefined ? Number(params.sort_order) : null,
        id
      ]
    );
    const deptRow = updatedRes.rows[0];

    await client.query(
      `UPDATE org_chart_nodes
       SET title_th = COALESCE($1, title_th),
           subtitle_th = COALESCE($2, subtitle_th),
           sort_order = COALESCE($3, sort_order),
           leader_name = COALESCE($4, leader_name),
           leader_position = COALESCE($5, leader_position),
           updated_by = COALESCE($6, updated_by),
           updated_at = CURRENT_TIMESTAMP
       WHERE department_id = $7 AND node_tier = 'DEPARTMENT'`,
      [
        params.name_th !== undefined ? String(params.name_th).trim() : null,
        params.name_en !== undefined ? String(params.name_en).trim() : null,
        params.sort_order !== undefined ? Number(params.sort_order) : null,
        params.leader_name !== undefined ? String(params.leader_name).trim() : null,
        params.leader_position !== undefined ? String(params.leader_position).trim() : null,
        params.updated_by || null,
        id
      ]
    );

    await client.query('COMMIT');
    return {
      ...deptRow,
      created_at: new Date(deptRow.created_at).toISOString(),
      updated_at: new Date(deptRow.updated_at).toISOString()
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function dbDeleteOrDissolveDepartment(params: {
  id: string;
  reassignToDeptId?: string;
  reason?: string;
  adminUserId: string;
}): Promise<{
  deletedDepartment: Department;
  reassignedTo: Department;
  movedModulesCount: number;
  movedSubUnitsCount: number;
}> {
  const pool = requirePgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const allDeptsRes = await client.query(`SELECT * FROM departments ORDER BY sort_order ASC, id ASC FOR UPDATE`);
    if (allDeptsRes.rows.length <= 1) {
      throw new Error('ไม่สามารถลบ/ยุบกลุ่มงานสุดท้ายขององค์กรได้ (ระบบต้องมีอย่างน้อย 1 กลุ่มงานหลัก)');
    }

    const oldDept = allDeptsRes.rows.find((d) => d.id === params.id);
    if (!oldDept) {
      throw new Error('ไม่พบกลุ่มงานหลักที่ต้องการลบ/ยุบในฐานข้อมูล');
    }

    const targetDept = params.reassignToDeptId
      ? allDeptsRes.rows.find((d) => d.id === params.reassignToDeptId && d.id !== params.id)
      : allDeptsRes.rows.find((d) => d.id !== params.id);

    if (!targetDept) {
      throw new Error('กรุณาระบุกลุ่มงานปลายทางสำหรับรองรับโมดูลและบุคลากรเดิม');
    }

    // 1. Move ACTIVE module_assignments to targetDept while recording HISTORICAL snapshot
    const activeAsgnRes = await client.query(
      `SELECT * FROM module_assignments WHERE department_id = $1 AND status = 'ACTIVE' FOR UPDATE`,
      [oldDept.id]
    );
    const nowIso = new Date().toISOString();
    const dissolveReason =
      String(params.reason || '').trim() ||
      `ยุบกลุ่มงาน "${oldDept.name_th}" และโอนย้ายงานไปยัง "${targetDept.name_th}"`;

    for (const asgn of activeAsgnRes.rows) {
      await client.query(
        `UPDATE module_assignments
         SET status = 'HISTORICAL',
             expired_date = $1,
             notes = COALESCE(notes || ' | ', '') || $2
         WHERE id = $3`,
        [nowIso, `โอนย้ายเมื่อยุบ ${oldDept.name_th} -> ${targetDept.name_th}`, asgn.id]
      );
      const newAsgnId = `asgn-dissolve-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      await client.query(
        `INSERT INTO module_assignments (
           id, module_id, department_id, status, assigned_by_user_id,
           transfer_reason, notes, effective_date, expired_date, created_at
         )
         VALUES ($1, $2, $3, 'ACTIVE', $4, $5, $6, $7, NULL, $7)`,
        [
          newAsgnId,
          asgn.module_id,
          targetDept.id,
          params.adminUserId,
          dissolveReason,
          `โอนสังกัดจากการยุบกลุ่มงาน ${oldDept.name_th}`,
          nowIso
        ]
      );
    }

    // Reassign remaining HISTORICAL FK references so ON DELETE RESTRICT succeeds cleanly
    await client.query(
      `UPDATE module_assignments
       SET department_id = $1,
           notes = COALESCE(notes || ' ', '') || $2
       WHERE department_id = $3`,
      [targetDept.id, `[เดิมสังกัด: ${oldDept.name_th}]`, oldDept.id]
    );

    // 2. Migrate org_chart_nodes (move SUB_UNIT / STAFF_UNIT to targetDept, remove DEPARTMENT box)
    const oldOrgDeptRes = await client.query(
      `SELECT id FROM org_chart_nodes WHERE department_id = $1 AND node_tier = 'DEPARTMENT'`,
      [oldDept.id]
    );
    const oldOrgDeptIds = oldOrgDeptRes.rows.map((r) => String(r.id));

    const targetOrgDeptRes = await client.query(
      `SELECT id FROM org_chart_nodes WHERE department_id = $1 AND node_tier = 'DEPARTMENT' ORDER BY sort_order ASC LIMIT 1`,
      [targetDept.id]
    );
    const targetOrgDeptNodeId = targetOrgDeptRes.rows[0]?.id || `org-${targetDept.id}`;

    const movedSubRes = await client.query(
      `UPDATE org_chart_nodes
       SET department_id = $1,
           parent_id = CASE WHEN node_tier = 'SUB_UNIT' THEN $2 ELSE parent_id END,
           updated_at = CURRENT_TIMESTAMP
       WHERE node_tier != 'DEPARTMENT'
         AND (department_id = $3 OR parent_id = ANY($4::text[]))
       RETURNING id`,
      [targetDept.id, targetOrgDeptNodeId, oldDept.id, oldOrgDeptIds]
    );

    await client.query(
      `DELETE FROM org_chart_nodes WHERE department_id = $1 AND node_tier = 'DEPARTMENT'`,
      [oldDept.id]
    );

    // 3. Reassign users, tasks, documents, approval_workflows, org_chart_delegations
    await client.query(`UPDATE users SET department_id = $1 WHERE department_id = $2`, [targetDept.id, oldDept.id]);
    await client.query(`UPDATE tasks SET department_id = $1 WHERE department_id = $2`, [targetDept.id, oldDept.id]);
    await client.query(`UPDATE documents SET department_id = $1 WHERE department_id = $2`, [targetDept.id, oldDept.id]);
    await client.query(`UPDATE approval_workflows SET department_id = $1 WHERE department_id = $2`, [
      targetDept.id,
      oldDept.id
    ]);
    await client.query(`DELETE FROM org_chart_delegations WHERE department_id = $1`, [oldDept.id]);

    // 4. Delete department
    await client.query(`DELETE FROM departments WHERE id = $1`, [oldDept.id]);

    await client.query('COMMIT');
    return {
      deletedDepartment: {
        ...oldDept,
        created_at: new Date(oldDept.created_at).toISOString(),
        updated_at: new Date(oldDept.updated_at).toISOString()
      },
      reassignedTo: {
        ...targetDept,
        created_at: new Date(targetDept.created_at).toISOString(),
        updated_at: new Date(targetDept.updated_at).toISOString()
      },
      movedModulesCount: activeAsgnRes.rows.length,
      movedSubUnitsCount: movedSubRes.rowCount ?? 0
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================================
// Users & Authentication
// ============================================================================
export type EnrichedUser = User & {
  role?: Role;
  department?: Department | null;
};

let userSoftDeleteColsReady = false;
async function ensureUserSoftDeleteColumns(pool: pg.Pool): Promise<void> {
  if (userSoftDeleteColsReady) return;
  try {
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'active';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS student_code VARCHAR(50) NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS level_grade VARCHAR(50) NULL;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS classroom_name VARCHAR(255) NULL;
    `);
    userSoftDeleteColsReady = true;
  } catch {
    // Ignore if already exists or read-only
  }
}

function normalizeStudentLevelGrade(rawLevel?: string | null, rawClassGroup?: string | null): string | null {
  const lvl = String(rawLevel || '').trim();
  const grp = String(rawClassGroup || '').trim();
  const combined = `${lvl} ${grp}`;
  if (/ปวส\.?\s*2|ปวส\.?\s*ปีที่\s*2|^2\//i.test(combined) && /ปวส/i.test(lvl)) return 'ปวส.2';
  if (/ปวส\.?\s*1|ปวส\.?\s*ปีที่\s*1|^1\//i.test(combined) && /ปวส/i.test(lvl)) return 'ปวส.1';
  if (/ปวส/i.test(lvl)) {
    if (grp.startsWith('2')) return 'ปวส.2';
    return 'ปวส.1';
  }
  if (/ปวช\.?\s*3|ปวช\.?\s*ปีที่\s*3/i.test(combined)) return 'ปวช.3';
  if (/ปวช\.?\s*2|ปวช\.?\s*ปีที่\s*2/i.test(combined)) return 'ปวช.2';
  if (/ปวช\.?\s*1|ปวช\.?\s*ปีที่\s*1/i.test(combined)) return 'ปวช.1';
  if (/ปวช/i.test(lvl)) {
    if (grp.startsWith('3')) return 'ปวช.3';
    if (grp.startsWith('2')) return 'ปวช.2';
    return 'ปวช.1';
  }
  return lvl || null;
}

function mapUserRow(row: any): EnrichedUser {
  const roleObj: Role | undefined = row.r_id
    ? {
        id: row.r_id,
        code: row.r_code,
        name_th: row.r_name_th,
        name_en: row.r_name_en,
        tier_level: row.r_tier_level,
        description: row.r_description
      }
    : undefined;

  const deptObj: Department | null = row.d_id
    ? {
        id: row.d_id,
        code: row.d_code,
        name_th: row.d_name_th,
        name_en: row.d_name_en,
        description: row.d_description || '',
        head_title: row.d_head_title || '',
        color: row.d_color || '#0284c7',
        icon: row.d_icon || 'Layers',
        sort_order: row.d_sort_order || 1,
        created_at: row.d_created_at ? new Date(row.d_created_at).toISOString() : new Date().toISOString(),
        updated_at: row.d_updated_at ? new Date(row.d_updated_at).toISOString() : new Date().toISOString()
      }
    : null;

  const isDeleted = Boolean(row.deleted_at) || String(row.status || '').toLowerCase() === 'deleted';
  const effectiveStatus = isDeleted
    ? 'deleted'
    : row.status
    ? String(row.status)
    : row.is_active
    ? 'active'
    : 'suspended';

  const resolvedLevelGrade =
    row.u_level_grade || normalizeStudentLevelGrade(row.s_level, row.s_class_group) || null;
  const resolvedMajorName = row.s_major_name || null;
  const resolvedClassGroup = row.s_class_group || '';
  const resolvedClassroom =
    row.u_classroom_name ||
    (resolvedLevelGrade
      ? `${resolvedLevelGrade}${resolvedClassGroup ? ` (${resolvedClassGroup})` : ''}${resolvedMajorName ? ` • ${resolvedMajorName}` : ''}`
      : null);

  return {
    id: row.id,
    username: row.username,
    full_name: row.full_name,
    position_title: row.position_title || '',
    email: row.email,
    phone: row.phone || '',
    role_id: row.role_id,
    role_code: row.r_code || 'STAFF',
    department_id: row.department_id || undefined,
    student_code: row.u_student_code || row.s_student_code || null,
    level_grade: resolvedLevelGrade,
    classroom_name: resolvedClassroom,
    major_code: row.s_major_code || null,
    major_name: resolvedMajorName,
    avatar_url: row.avatar_url || undefined,
    is_active: isDeleted ? false : Boolean(row.is_active),
    status: effectiveStatus,
    deleted_at: row.deleted_at ? new Date(row.deleted_at).toISOString() : null,
    created_at: new Date(row.created_at).toISOString(),
    role: roleObj,
    department: deptObj
  };
}

const USER_SELECT_SQL = `
  SELECT
    u.id, u.username, u.full_name, u.position_title, u.email, u.phone,
    u.role_id, u.department_id, u.avatar_url, u.is_active, u.status, u.deleted_at,
    u.student_code AS u_student_code, u.level_grade AS u_level_grade, u.classroom_name AS u_classroom_name,
    u.created_at,
    r.id AS r_id, r.code AS r_code, r.name_th AS r_name_th, r.name_en AS r_name_en, r.tier_level AS r_tier_level, r.description AS r_description,
    d.id AS d_id, d.code AS d_code, d.name_th AS d_name_th, d.name_en AS d_name_en, d.description AS d_description,
    d.head_title AS d_head_title, d.color AS d_color, d.icon AS d_icon, d.sort_order AS d_sort_order,
    d.created_at AS d_created_at, d.updated_at AS d_updated_at,
    s.student_code AS s_student_code, s.level AS s_level, s.class_group AS s_class_group,
    s.major_code AS s_major_code, s.major_name AS s_major_name
  FROM users u
  JOIN roles r ON u.role_id = r.id
  LEFT JOIN departments d ON u.department_id = d.id
  LEFT JOIN students s ON s.user_id = u.id
`;

export async function dbListUsers(): Promise<EnrichedUser[]> {
  const pool = requirePgPool();
  await ensureUserSoftDeleteColumns(pool);
  const res = await pool.query(`${USER_SELECT_SQL} ORDER BY r.tier_level ASC, u.created_at DESC`);
  return res.rows.map(mapUserRow);
}

export async function dbGetUserById(id: string): Promise<EnrichedUser | null> {
  const pool = requirePgPool();
  await ensureUserSoftDeleteColumns(pool);
  const res = await pool.query(`${USER_SELECT_SQL} WHERE u.id = $1 LIMIT 1`, [id]);
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function dbFindUserForAuth(identifier: string): Promise<{ user: EnrichedUser; password_hash: string } | null> {
  const pool = requirePgPool();
  await ensureUserSoftDeleteColumns(pool);
  const res = await pool.query(
    `
    SELECT
      u.id, u.username, u.password_hash, u.full_name, u.position_title, u.email, u.phone,
      u.role_id, u.department_id, u.avatar_url, u.is_active, u.status, u.deleted_at,
      u.student_code AS u_student_code, u.level_grade AS u_level_grade, u.classroom_name AS u_classroom_name,
      u.created_at,
      r.id AS r_id, r.code AS r_code, r.name_th AS r_name_th, r.name_en AS r_name_en, r.tier_level AS r_tier_level, r.description AS r_description,
      d.id AS d_id, d.code AS d_code, d.name_th AS d_name_th, d.name_en AS d_name_en, d.description AS d_description,
      d.head_title AS d_head_title, d.color AS d_color, d.icon AS d_icon, d.sort_order AS d_sort_order,
      d.created_at AS d_created_at, d.updated_at AS d_updated_at
    FROM users u
    JOIN roles r ON u.role_id = r.id
    LEFT JOIN departments d ON u.department_id = d.id
    WHERE (LOWER(u.email) = LOWER($1) OR LOWER(u.username) = LOWER($1))
      AND u.deleted_at IS NULL
      AND COALESCE(u.status, 'active') <> 'deleted'
    LIMIT 1
    `,
    [identifier.trim()]
  );
  if (!res.rows[0]) return null;
  return {
    user: mapUserRow(res.rows[0]),
    password_hash: res.rows[0].password_hash
  };
}

export async function dbCreateUser(input: {
  id: string;
  username: string;
  password_hash: string;
  full_name: string;
  position_title?: string;
  email: string;
  phone?: string;
  role_id: string;
  department_id?: string | null;
  avatar_url?: string | null;
  is_active?: boolean;
  student_code?: string | null;
  level_grade?: string | null;
  classroom_name?: string | null;
}): Promise<EnrichedUser> {
  const pool = requirePgPool();
  await ensureUserSoftDeleteColumns(pool);
  await pool.query(
    `INSERT INTO users (id, username, password_hash, full_name, position_title, email, phone, role_id, department_id, avatar_url, is_active, status, student_code, level_grade, classroom_name)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'active', $12, $13, $14)`,
    [
      input.id,
      input.username.trim(),
      input.password_hash,
      input.full_name.trim(),
      input.position_title?.trim() || '',
      input.email.trim().toLowerCase(),
      input.phone?.trim() || '',
      input.role_id,
      input.department_id || null,
      input.avatar_url || null,
      input.is_active !== undefined ? input.is_active : true,
      input.student_code || null,
      input.level_grade || null,
      input.classroom_name || null
    ]
  );
  const created = await dbGetUserById(input.id);
  if (!created) throw new Error('User creation failed');
  return created;
}

export async function dbUpdateUser(
  id: string,
  patch: {
    full_name?: string;
    position_title?: string;
    email?: string;
    phone?: string;
    role_id?: string;
    department_id?: string | null;
    avatar_url?: string | null;
    is_active?: boolean;
    status?: string;
    deleted_at?: string | null;
    student_code?: string | null;
    level_grade?: string | null;
    classroom_name?: string | null;
    password_hash?: string;
  }
): Promise<EnrichedUser | null> {
  const pool = requirePgPool();
  await ensureUserSoftDeleteColumns(pool);
  const sets: string[] = ['updated_at = CURRENT_TIMESTAMP'];
  const vals: any[] = [];

  if (patch.full_name !== undefined) {
    vals.push(patch.full_name.trim());
    sets.push(`full_name = $${vals.length}`);
  }
  if (patch.position_title !== undefined) {
    vals.push(patch.position_title.trim());
    sets.push(`position_title = $${vals.length}`);
  }
  if (patch.email !== undefined) {
    vals.push(patch.email.trim().toLowerCase());
    sets.push(`email = $${vals.length}`);
  }
  if (patch.phone !== undefined) {
    vals.push(patch.phone.trim());
    sets.push(`phone = $${vals.length}`);
  }
  if (patch.role_id !== undefined) {
    vals.push(patch.role_id);
    sets.push(`role_id = $${vals.length}`);
  }
  if (patch.department_id !== undefined) {
    vals.push(patch.department_id || null);
    sets.push(`department_id = $${vals.length}`);
  }
  if (patch.avatar_url !== undefined) {
    vals.push(patch.avatar_url || null);
    sets.push(`avatar_url = $${vals.length}`);
  }
  if (patch.is_active !== undefined) {
    vals.push(Boolean(patch.is_active));
    sets.push(`is_active = $${vals.length}`);
    if (patch.status === undefined) {
      vals.push(patch.is_active ? 'active' : 'suspended');
      sets.push(`status = $${vals.length}`);
    }
  }
  if (patch.status !== undefined) {
    vals.push(patch.status);
    sets.push(`status = $${vals.length}`);
  }
  if (patch.deleted_at !== undefined) {
    vals.push(patch.deleted_at ? new Date(patch.deleted_at).toISOString() : null);
    sets.push(`deleted_at = $${vals.length}`);
  }
  if (patch.student_code !== undefined) {
    vals.push(patch.student_code || null);
    sets.push(`student_code = $${vals.length}`);
  }
  if (patch.level_grade !== undefined) {
    vals.push(patch.level_grade || null);
    sets.push(`level_grade = $${vals.length}`);
  }
  if (patch.classroom_name !== undefined) {
    vals.push(patch.classroom_name || null);
    sets.push(`classroom_name = $${vals.length}`);
  }
  if (patch.password_hash !== undefined) {
    vals.push(patch.password_hash);
    sets.push(`password_hash = $${vals.length}`);
  }

  vals.push(id);
  await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
  return dbGetUserById(id);
}

export async function dbSoftDeleteUser(id: string): Promise<EnrichedUser | null> {
  const pool = requirePgPool();
  await ensureUserSoftDeleteColumns(pool);
  await pool.query(
    `UPDATE users
     SET status = 'deleted',
         deleted_at = CURRENT_TIMESTAMP,
         is_active = FALSE,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [id]
  );
  return dbGetUserById(id);
}

export async function dbRestoreUser(id: string): Promise<EnrichedUser | null> {
  const pool = requirePgPool();
  await ensureUserSoftDeleteColumns(pool);
  await pool.query(
    `UPDATE users
     SET status = 'active',
         deleted_at = NULL,
         is_active = TRUE,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [id]
  );
  return dbGetUserById(id);
}

export async function dbDeleteUser(id: string, _reassignUserId: string): Promise<boolean> {
  const softDeleted = await dbSoftDeleteUser(id);
  return Boolean(softDeleted);
}

// ============================================================================
// Modules & Decoupled Assignments
// ============================================================================
export async function dbListModules(): Promise<
  Array<SystemModule & { current_department?: Department | null; active_assignment_id?: string }>
> {
  const pool = requirePgPool();
  const res = await pool.query(`
    SELECT
      m.id, m.code, m.name_th, m.name_en, m.description, m.category, m.icon, m.color,
      m.status, m.route_path, m.lead_user_id, m.config_schema, m.created_at, m.updated_at,
      ma.id AS active_assignment_id,
      d.id AS d_id, d.code AS d_code, d.name_th AS d_name_th, d.name_en AS d_name_en,
      d.description AS d_description, d.head_title AS d_head_title, d.color AS d_color,
      d.icon AS d_icon, d.sort_order AS d_sort_order, d.created_at AS d_created_at, d.updated_at AS d_updated_at
    FROM system_modules m
    LEFT JOIN module_assignments ma ON m.id = ma.module_id AND ma.status = 'ACTIVE'
    LEFT JOIN departments d ON ma.department_id = d.id
    ORDER BY m.code ASC, m.created_at ASC
  `);

  return res.rows.map((r) => ({
    id: r.id,
    code: r.code,
    name_th: r.name_th,
    name_en: r.name_en,
    description: r.description || '',
    category: r.category,
    icon: r.icon || 'Boxes',
    color: r.color || '#3b82f6',
    status: r.status,
    route_path: r.route_path,
    lead_user_id: r.lead_user_id || undefined,
    config_schema: r.config_schema || {},
    created_at: new Date(r.created_at).toISOString(),
    updated_at: new Date(r.updated_at).toISOString(),
    active_assignment_id: r.active_assignment_id || undefined,
    current_department: r.d_id
      ? {
          id: r.d_id,
          code: r.d_code,
          name_th: r.d_name_th,
          name_en: r.d_name_en,
          description: r.d_description || '',
          head_title: r.d_head_title || '',
          color: r.d_color || '#0284c7',
          icon: r.d_icon || 'Layers',
          sort_order: r.d_sort_order || 1,
          created_at: new Date(r.d_created_at).toISOString(),
          updated_at: new Date(r.d_updated_at).toISOString()
        }
      : null
  }));
}

export async function dbListModuleAssignments(): Promise<
  Array<
    ModuleAssignment & {
      module_name_th: string;
      module_code: string;
      department_name_th: string;
      department_code: string;
      assigned_by_name: string;
    }
  >
> {
  const pool = requirePgPool();
  const res = await pool.query(`
    SELECT
      ma.id, ma.module_id, ma.department_id, ma.status, ma.assigned_by_user_id,
      ma.transfer_reason, ma.notes, ma.effective_date, ma.expired_date, ma.created_at,
      m.name_th AS module_name_th, m.code AS module_code,
      d.name_th AS department_name_th, d.code AS department_code,
      u.full_name AS assigned_by_name
    FROM module_assignments ma
    LEFT JOIN system_modules m ON ma.module_id = m.id
    LEFT JOIN departments d ON ma.department_id = d.id
    LEFT JOIN users u ON ma.assigned_by_user_id = u.id
    ORDER BY ma.created_at DESC
  `);
  return res.rows.map((r) => ({
    id: r.id,
    module_id: r.module_id,
    department_id: r.department_id,
    status: r.status,
    assigned_by_user_id: r.assigned_by_user_id,
    transfer_reason: r.transfer_reason || undefined,
    notes: r.notes || undefined,
    effective_date: new Date(r.effective_date).toISOString(),
    expired_date: r.expired_date ? new Date(r.expired_date).toISOString() : null,
    created_at: new Date(r.created_at).toISOString(),
    module_name_th: r.module_name_th || r.module_id,
    module_code: r.module_code || '',
    department_name_th: r.department_name_th || r.department_id,
    department_code: r.department_code || '',
    assigned_by_name: r.assigned_by_name || 'System Administrator'
  }));
}

export async function dbTransferModule(params: {
  moduleId: string;
  targetDeptId: string;
  adminUserId: string;
  reason?: string;
  ipAddress: string;
  userAgent: string;
}) {
  const pool = requirePgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const modRes = await client.query(`SELECT * FROM system_modules WHERE id = $1`, [params.moduleId]);
    if (modRes.rows.length === 0) throw new Error('Module not found');
    const targetModule = modRes.rows[0];

    const deptRes = await client.query(`SELECT * FROM departments WHERE id = $1`, [params.targetDeptId]);
    if (deptRes.rows.length === 0) throw new Error('Target Department not found');
    const targetDept = deptRes.rows[0];

    const curAsgnRes = await client.query(
      `SELECT ma.*, d.name_th AS dept_name_th FROM module_assignments ma
       JOIN departments d ON ma.department_id = d.id
       WHERE ma.module_id = $1 AND ma.status = 'ACTIVE' FOR UPDATE`,
      [params.moduleId]
    );
    const curAsgn = curAsgnRes.rows[0];
    if (curAsgn && curAsgn.department_id === params.targetDeptId) {
      throw new Error('โมดูลนี้สังกัดกลุ่มงานนี้อยู่แล้ว');
    }

    const adminRes = await client.query(
      `SELECT u.id, u.full_name, r.code AS role_code FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = $1`,
      [params.adminUserId]
    );
    const adminUser = adminRes.rows[0] || { id: params.adminUserId, full_name: 'Super Admin', role_code: 'SUPER_ADMIN' };

    const now = new Date().toISOString();

    if (curAsgn) {
      await client.query(
        `UPDATE module_assignments SET status = 'HISTORICAL', expired_date = $1 WHERE id = $2`,
        [now, curAsgn.id]
      );
    }

    const newAsgnId = `asgn-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const reason = params.reason || 'ปรับปรุงโครงสร้างการบริหารตามคำสั่งมอบหมายราชการ';
    const notes = `ย้ายจาก ${curAsgn?.dept_name_th || 'ไม่ระบุ'} ไปยัง ${targetDept.name_th}`;

    await client.query(
      `INSERT INTO module_assignments (id, module_id, department_id, status, assigned_by_user_id, transfer_reason, notes, effective_date, expired_date, created_at)
       VALUES ($1, $2, $3, 'ACTIVE', $4, $5, $6, $7, NULL, $7)`,
      [newAsgnId, params.moduleId, params.targetDeptId, adminUser.id, reason, notes, now]
    );

    const logId = `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const auditDetails = {
      module_code: targetModule.code,
      module_name_th: targetModule.name_th,
      from_department_id: curAsgn?.department_id,
      from_department_name: curAsgn?.dept_name_th,
      to_department_id: targetDept.id,
      to_department_name: targetDept.name_th,
      reason
    };

    await client.query(
      `INSERT INTO system_audit_logs (id, user_id, user_name, user_role, action, target_type, target_id, details, ip_address, user_agent, severity, is_immutable, created_at)
       VALUES ($1, $2, $3, $4, 'TRANSFER_MODULE_DEPARTMENT', 'MODULE_TRANSFER', $5, $6, $7, $8, 'INFO', TRUE, $9)`,
      [
        logId,
        adminUser.id,
        adminUser.full_name,
        adminUser.role_code,
        params.moduleId,
        JSON.stringify(auditDetails),
        params.ipAddress,
        params.userAgent,
        now
      ]
    );

    const cntRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM data_records WHERE module_id = $1`, [
      params.moduleId
    ]);
    await client.query('COMMIT');

    return {
      targetModule,
      targetDept,
      linkedRecordsCount: cntRes.rows[0]?.cnt ?? 0,
      newAssignment: {
        id: newAsgnId,
        module_id: params.moduleId,
        department_id: params.targetDeptId,
        status: 'ACTIVE' as const,
        assigned_by_user_id: adminUser.id,
        transfer_reason: reason,
        notes,
        effective_date: now,
        expired_date: null,
        created_at: now
      }
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function dbCreateModule(params: {
  code: string;
  name_th: string;
  name_en?: string;
  description?: string;
  category?: string;
  icon?: string;
  color?: string;
  department_id: string;
  lead_user_id?: string | null;
  custom_fields?: unknown;
  created_by_user_id: string;
}) {
  const pool = requirePgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const now = new Date().toISOString();
    const modId = `mod-dyn-${Date.now()}`;
    const routePath = `/modules/${params.code.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`;

    await client.query(
      `INSERT INTO system_modules (id, code, name_th, name_en, description, category, icon, color, status, route_path, lead_user_id, config_schema, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ACTIVE', $9, $10, $11, $12, $12)`,
      [
        modId,
        params.code,
        params.name_th,
        params.name_en || params.code,
        params.description || '',
        params.category || 'CUSTOM_DYNAMIC_MODULE',
        params.icon || 'Sparkles',
        params.color || '#0284c7',
        routePath,
        params.lead_user_id || params.created_by_user_id,
        JSON.stringify({ custom_fields: params.custom_fields || [] }),
        now
      ]
    );

    const asgnId = `asgn-dyn-${Date.now()}`;
    await client.query(
      `INSERT INTO module_assignments (id, module_id, department_id, status, assigned_by_user_id, transfer_reason, effective_date, expired_date, created_at)
       VALUES ($1, $2, $3, 'ACTIVE', $4, 'สร้างโมดูลงานใหม่ (Dynamic Module Builder)', $5, NULL, $5)`,
      [asgnId, modId, params.department_id, params.created_by_user_id, now]
    );

    await client.query('COMMIT');
    const mods = await dbListModules();
    return mods.find((m) => m.id === modId)!;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function dbToggleModuleStatus(moduleId: string, newStatus: 'ACTIVE' | 'MAINTENANCE') {
  const pool = requirePgPool();
  await pool.query(`UPDATE system_modules SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [
    newStatus,
    moduleId
  ]);
}

// ============================================================================
// Data Records (Decoupled)
// ============================================================================
export async function dbListDataRecords(moduleId?: string, recordType?: string): Promise<DataRecord[]> {
  const pool = requirePgPool();
  const conds: string[] = [];
  const params: any[] = [];

  if (moduleId) {
    params.push(moduleId);
    conds.push(`r.module_id = $${params.length}`);
  }
  if (recordType) {
    params.push(recordType);
    conds.push(`r.record_type = $${params.length}`);
  }

  const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  const res = await pool.query(
    `
    SELECT
      r.id, r.record_code, r.module_id, r.record_type, r.title, r.description,
      r.amount, r.payload, r.status, r.created_by_user_id, r.created_at, r.updated_at,
      m.code AS m_code, m.name_th AS m_name_th, m.name_en AS m_name_en, m.category AS m_category,
      m.icon AS m_icon, m.color AS m_color, m.status AS m_status, m.route_path AS m_route_path,
      d.id AS d_id, d.code AS d_code, d.name_th AS d_name_th, d.name_en AS d_name_en,
      d.head_title AS d_head_title, d.color AS d_color, d.icon AS d_icon, d.sort_order AS d_sort_order
    FROM data_records r
    LEFT JOIN system_modules m ON r.module_id = m.id
    LEFT JOIN module_assignments ma ON m.id = ma.module_id AND ma.status = 'ACTIVE'
    LEFT JOIN departments d ON ma.department_id = d.id
    ${whereSql}
    ORDER BY r.created_at DESC
    `,
    params
  );

  return res.rows.map((row) => ({
    id: row.id,
    record_code: row.record_code,
    module_id: row.module_id,
    record_type: row.record_type,
    title: row.title,
    description: row.description || '',
    amount: row.amount !== null && row.amount !== undefined ? Number(row.amount) : 0,
    payload: row.payload || {},
    status: row.status,
    created_by_user_id: row.created_by_user_id,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
    module_info: row.m_code
      ? {
          id: row.module_id,
          code: row.m_code,
          name_th: row.m_name_th,
          name_en: row.m_name_en,
          description: '',
          category: row.m_category,
          icon: row.m_icon,
          color: row.m_color,
          status: row.m_status,
          route_path: row.m_route_path,
          created_at: new Date(row.created_at).toISOString(),
          updated_at: new Date(row.updated_at).toISOString()
        }
      : undefined,
    current_department: row.d_id
      ? {
          id: row.d_id,
          code: row.d_code,
          name_th: row.d_name_th,
          name_en: row.d_name_en,
          description: '',
          head_title: row.d_head_title,
          color: row.d_color,
          icon: row.d_icon,
          sort_order: row.d_sort_order,
          created_at: new Date(row.created_at).toISOString(),
          updated_at: new Date(row.updated_at).toISOString()
        }
      : undefined
  }));
}

export async function dbCreateDataRecord(input: {
  id: string;
  record_code: string;
  module_id: string;
  record_type: string;
  title: string;
  description?: string;
  amount?: number;
  payload?: Record<string, unknown>;
  status?: string;
  created_by_user_id: string;
}): Promise<DataRecord> {
  const pool = requirePgPool();
  const now = new Date().toISOString();
  await pool.query(
    `INSERT INTO data_records (id, record_code, module_id, record_type, title, description, amount, payload, status, created_by_user_id, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)`,
    [
      input.id,
      input.record_code,
      input.module_id,
      input.record_type,
      input.title,
      input.description || '',
      input.amount ?? 0,
      JSON.stringify(input.payload || {}),
      input.status || 'PENDING_APPROVAL',
      input.created_by_user_id,
      now
    ]
  );
  const all = await dbListDataRecords(input.module_id);
  return all.find((r) => r.id === input.id) || {
    id: input.id,
    record_code: input.record_code,
    module_id: input.module_id,
    record_type: input.record_type as any,
    title: input.title,
    description: input.description || '',
    amount: input.amount ?? 0,
    payload: input.payload || {},
    status: (input.status as any) || 'PENDING_APPROVAL',
    created_by_user_id: input.created_by_user_id,
    created_at: now,
    updated_at: now
  };
}

// ============================================================================
// Tasks & Documents (Explicit Tables)
// ============================================================================
export async function dbListTasks() {
  const pool = requirePgPool();
  const res = await pool.query(`
    SELECT t.*, d.name_th AS department_name_th, u.full_name AS assigned_to_name
    FROM tasks t
    LEFT JOIN departments d ON t.department_id = d.id
    LEFT JOIN users u ON t.assigned_to_user_id = u.id
    ORDER BY t.created_at DESC
  `);
  return res.rows;
}

export async function dbCreateTask(input: {
  title: string;
  description?: string;
  module_id?: string | null;
  department_id?: string | null;
  assigned_to_user_id?: string | null;
  created_by_user_id: string;
  priority?: string;
  due_date?: string | null;
  payload?: Record<string, unknown>;
}) {
  const pool = requirePgPool();
  const id = `task-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const taskCode = `TSK-${new Date().getFullYear() + 543}-${String(Date.now()).slice(-5)}`;
  const res = await pool.query(
    `INSERT INTO tasks (id, task_code, title, description, module_id, department_id, assigned_to_user_id, created_by_user_id, priority, status, due_date, payload)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'OPEN', $10, $11)
     RETURNING *`,
    [
      id,
      taskCode,
      input.title,
      input.description || '',
      input.module_id || null,
      input.department_id || null,
      input.assigned_to_user_id || null,
      input.created_by_user_id,
      input.priority || 'NORMAL',
      input.due_date || null,
      JSON.stringify(input.payload || {})
    ]
  );
  return res.rows[0];
}

export async function dbUpdateTask(
  id: string,
  patch: { title?: string; description?: string; status?: string; priority?: string; department_id?: string | null; assigned_to_user_id?: string | null }
) {
  const pool = requirePgPool();
  const sets: string[] = ['updated_at = CURRENT_TIMESTAMP'];
  const vals: any[] = [];
  if (patch.title !== undefined) { vals.push(patch.title); sets.push(`title = $${vals.length}`); }
  if (patch.description !== undefined) { vals.push(patch.description); sets.push(`description = $${vals.length}`); }
  if (patch.status !== undefined) { vals.push(patch.status); sets.push(`status = $${vals.length}`); }
  if (patch.priority !== undefined) { vals.push(patch.priority); sets.push(`priority = $${vals.length}`); }
  if (patch.department_id !== undefined) { vals.push(patch.department_id || null); sets.push(`department_id = $${vals.length}`); }
  if (patch.assigned_to_user_id !== undefined) { vals.push(patch.assigned_to_user_id || null); sets.push(`assigned_to_user_id = $${vals.length}`); }
  vals.push(id);
  const res = await pool.query(`UPDATE tasks SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
  return res.rows[0] || null;
}

export async function dbDeleteTask(id: string): Promise<boolean> {
  const pool = requirePgPool();
  const res = await pool.query(`DELETE FROM tasks WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function dbListDocuments() {
  const pool = requirePgPool();
  const res = await pool.query(`
    SELECT doc.*, d.name_th AS department_name_th, u.full_name AS created_by_name
    FROM documents doc
    LEFT JOIN departments d ON doc.department_id = d.id
    LEFT JOIN users u ON doc.created_by_user_id = u.id
    ORDER BY doc.created_at DESC
  `);
  return res.rows;
}

export async function dbCreateDocument(input: {
  doc_number?: string;
  doc_type?: string;
  title: string;
  description?: string;
  module_id?: string | null;
  department_id?: string | null;
  file_path?: string | null;
  status?: string;
  payload?: Record<string, unknown>;
  created_by_user_id: string;
}) {
  const pool = requirePgPool();
  const id = `doc-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const docNumber = input.doc_number || `DOC-RY-${new Date().getFullYear() + 543}-${String(Date.now()).slice(-5)}`;
  const res = await pool.query(
    `INSERT INTO documents (id, doc_number, doc_type, title, description, module_id, department_id, file_path, status, payload, created_by_user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      id,
      docNumber,
      input.doc_type || 'OFFICIAL_DOCUMENT',
      input.title,
      input.description || '',
      input.module_id || null,
      input.department_id || null,
      input.file_path || null,
      input.status || 'ACTIVE',
      JSON.stringify(input.payload || {}),
      input.created_by_user_id
    ]
  );
  return res.rows[0];
}

export async function dbUpdateDocument(
  id: string,
  patch: { title?: string; description?: string; status?: string; doc_type?: string; file_path?: string | null }
) {
  const pool = requirePgPool();
  const sets: string[] = ['updated_at = CURRENT_TIMESTAMP'];
  const vals: any[] = [];
  if (patch.title !== undefined) { vals.push(patch.title); sets.push(`title = $${vals.length}`); }
  if (patch.description !== undefined) { vals.push(patch.description); sets.push(`description = $${vals.length}`); }
  if (patch.status !== undefined) { vals.push(patch.status); sets.push(`status = $${vals.length}`); }
  if (patch.doc_type !== undefined) { vals.push(patch.doc_type); sets.push(`doc_type = $${vals.length}`); }
  if (patch.file_path !== undefined) { vals.push(patch.file_path); sets.push(`file_path = $${vals.length}`); }
  vals.push(id);
  const res = await pool.query(`UPDATE documents SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
  return res.rows[0] || null;
}

export async function dbDeleteDocument(id: string): Promise<boolean> {
  const pool = requirePgPool();
  const res = await pool.query(`DELETE FROM documents WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

// ============================================================================
// Admin Permissions & Audit Logs
// ============================================================================
export async function dbListPermissions(): Promise<AdminPermission[]> {
  const pool = requirePgPool();
  const res = await pool.query(`SELECT * FROM admin_permissions ORDER BY updated_at DESC`);
  return res.rows.map((r) => ({
    ...r,
    user_id: r.user_id || undefined,
    role_id: r.role_id || undefined,
    updated_at: new Date(r.updated_at).toISOString()
  }));
}

export async function dbReplacePermissions(
  targetType: 'ROLE' | 'USER',
  targetId: string,
  perms: Array<Partial<AdminPermission>>,
  grantedBy: string
): Promise<AdminPermission[]> {
  const pool = requirePgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (targetType === 'ROLE') {
      await client.query(`DELETE FROM admin_permissions WHERE role_id = $1`, [targetId]);
    } else {
      await client.query(`DELETE FROM admin_permissions WHERE user_id = $1`, [targetId]);
    }
    const now = new Date().toISOString();
    for (let i = 0; i < perms.length; i++) {
      const p = perms[i];
      await client.query(
        `INSERT INTO admin_permissions (id, user_id, role_id, module_id, can_create, can_read, can_update, can_delete, can_approve, can_configure, granted_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          `perm-${Date.now()}-${i}`,
          targetType === 'USER' ? targetId : null,
          targetType === 'ROLE' ? targetId : null,
          p.module_id || '*',
          Boolean(p.can_create),
          Boolean(p.can_read),
          Boolean(p.can_update),
          Boolean(p.can_delete),
          Boolean(p.can_approve),
          Boolean(p.can_configure),
          grantedBy,
          now
        ]
      );
    }
    await client.query('COMMIT');
    return dbListPermissions();
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function dbListAuditLogs(limit = 200): Promise<SystemAuditLog[]> {
  const pool = requirePgPool();
  const res = await pool.query(`SELECT * FROM system_audit_logs ORDER BY created_at DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    ...r,
    details: r.details || {},
    created_at: new Date(r.created_at).toISOString()
  }));
}

export async function dbAddAuditLog(log: SystemAuditLog): Promise<void> {
  if (!pgPool) return;
  try {
    await pgPool.query(
      `INSERT INTO system_audit_logs (id, user_id, user_name, user_role, action, target_type, target_id, details, ip_address, user_agent, severity, is_immutable, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       ON CONFLICT (id) DO NOTHING`,
      [
        log.id,
        log.user_id,
        log.user_name,
        log.user_role,
        log.action,
        log.target_type,
        log.target_id,
        JSON.stringify(log.details || {}),
        log.ip_address || '127.0.0.1',
        log.user_agent || 'MIS-Server',
        log.severity || 'INFO',
        log.is_immutable !== false,
        log.created_at || new Date().toISOString()
      ]
    );
  } catch (err: any) {
    console.warn('[AuditLog DB Warning]', err?.message || err);
  }
}

// ============================================================================
// Approval Workflows & Notifications
// ============================================================================
export async function dbListWorkflows(): Promise<ApprovalWorkflowInstance[]> {
  const pool = requirePgPool();
  const res = await pool.query(`SELECT * FROM approval_workflows ORDER BY created_at DESC`);
  return res.rows.map((r) => {
    const meta = (r.payload || {}) as Record<string, any>;
    return {
      id: r.id,
      document_code: r.document_code,
      title: r.title,
      description: meta.description || '',
      module_id: r.module_id,
      module_name: meta.module_name || r.module_id,
      creator_user_id: r.creator_user_id,
      creator_name: meta.creator_name || 'ผู้ใช้งาน',
      creator_role: meta.creator_role || 'STAFF',
      amount: meta.amount !== undefined ? Number(meta.amount) : undefined,
      current_step: r.current_step,
      status: r.status,
      steps: r.steps || [],
      current_department_info: meta.current_department_info,
      attachments: meta.attachments || [],
      created_at: new Date(r.created_at).toISOString(),
      updated_at: new Date(r.updated_at).toISOString()
    };
  });
}

export async function dbSaveWorkflow(
  wf: ApprovalWorkflowInstance & { department_id?: string | null }
): Promise<ApprovalWorkflowInstance> {
  const pool = requirePgPool();
  const payload = {
    module_name: wf.module_name,
    description: wf.description || '',
    creator_name: wf.creator_name,
    creator_role: wf.creator_role,
    amount: wf.amount,
    current_department_info: wf.current_department_info,
    attachments: wf.attachments || []
  };
  await pool.query(
    `INSERT INTO approval_workflows (id, document_code, title, module_id, department_id, creator_user_id, current_step, status, steps, payload, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     ON CONFLICT (id) DO UPDATE SET
       current_step = EXCLUDED.current_step,
       status = EXCLUDED.status,
       steps = EXCLUDED.steps,
       payload = EXCLUDED.payload,
       updated_at = EXCLUDED.updated_at`,
    [
      wf.id,
      wf.document_code,
      wf.title,
      wf.module_id,
      wf.department_id || wf.current_department_info?.id || null,
      wf.creator_user_id,
      wf.current_step,
      wf.status,
      JSON.stringify(wf.steps || []),
      JSON.stringify(payload),
      wf.created_at,
      wf.updated_at
    ]
  );
  return wf;
}

export async function dbListNotifications(): Promise<SystemNotification[]> {
  const pool = requirePgPool();
  const res = await pool.query(`SELECT * FROM system_notifications ORDER BY created_at DESC LIMIT 100`);
  return res.rows.map((r) => ({
    ...r,
    created_at: new Date(r.created_at).toISOString()
  }));
}

export async function dbAddNotification(ntf: SystemNotification): Promise<void> {
  if (!pgPool) return;
  try {
    await pgPool.query(
      `INSERT INTO system_notifications (id, recipient_user_id, title, message, type, link_url, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        ntf.id,
        ntf.recipient_user_id || null,
        ntf.title,
        ntf.message,
        ntf.type || 'INFO',
        ntf.link_url || null,
        Boolean(ntf.is_read),
        ntf.created_at || new Date().toISOString()
      ]
    );
  } catch (err: any) {
    console.warn('[Notification DB Warning]', err?.message || err);
  }
}

export async function dbMarkNotificationsRead(id?: string): Promise<void> {
  const pool = requirePgPool();
  if (id) {
    await pool.query(`UPDATE system_notifications SET is_read = TRUE WHERE id = $1`, [id]);
  } else {
    await pool.query(`UPDATE system_notifications SET is_read = TRUE`);
  }
}

// ============================================================================
// Settings & Module Entries (Universal PostgreSQL Persistence for All Modules)
// ============================================================================
export async function dbGetSetting<T>(key: string, fallback: T): Promise<T> {
  if (!pgPool) return fallback;
  try {
    const res = await pgPool.query(`SELECT value FROM system_settings WHERE key = $1 LIMIT 1`, [key]);
    if (res.rows[0]?.value) {
      return { ...fallback, ...res.rows[0].value };
    }
  } catch {
    // Table may not exist yet
  }
  return fallback;
}

export async function dbSetSetting<T>(key: string, value: T): Promise<T> {
  const pool = requirePgPool();
  await pool.query(
    `INSERT INTO system_settings (key, value, updated_at)
     VALUES ($1, $2, CURRENT_TIMESTAMP)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
    [key, JSON.stringify(value)]
  );
  return value;
}

export async function dbListEntries<T = any>(domain: string, entityType?: string): Promise<T[]> {
  const pool = requirePgPool();
  const res = entityType
    ? await pool.query(
        `SELECT data FROM module_entries WHERE domain = $1 AND entity_type = $2 ORDER BY created_at DESC`,
        [domain, entityType]
      )
    : await pool.query(`SELECT data FROM module_entries WHERE domain = $1 ORDER BY created_at DESC`, [domain]);
  return res.rows.map((r) => r.data as T);
}

export async function dbInsertEntry<T extends { id: string }>(
  domain: string,
  entityType: string,
  title: string,
  status: string,
  data: T,
  userId?: string
): Promise<T> {
  const pool = requirePgPool();
  await pool.query(
    `INSERT INTO module_entries (id, domain, entity_type, title, status, data, created_by_user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, status = EXCLUDED.status, data = EXCLUDED.data, updated_at = CURRENT_TIMESTAMP`,
    [data.id, domain, entityType, title, status, JSON.stringify(data), userId || null]
  );
  return data;
}

export async function dbUpdateEntry<T extends { id: string }>(
  domain: string,
  id: string,
  updater: (current: T) => { title?: string; status?: string; data: T }
): Promise<T | null> {
  const pool = requirePgPool();
  const res = await pool.query(`SELECT data, title, status FROM module_entries WHERE domain = $1 AND id = $2 LIMIT 1`, [
    domain,
    id
  ]);
  if (res.rows.length === 0) return null;
  const current = res.rows[0].data as T;
  const next = updater(current);
  await pool.query(
    `UPDATE module_entries SET title = $1, status = $2, data = $3, updated_at = CURRENT_TIMESTAMP WHERE domain = $4 AND id = $5`,
    [next.title || res.rows[0].title, next.status || res.rows[0].status, JSON.stringify(next.data), domain, id]
  );
  return next.data;
}

export async function dbDeleteEntry(domain: string, id: string): Promise<boolean> {
  const pool = requirePgPool();
  const res = await pool.query(`DELETE FROM module_entries WHERE domain = $1 AND id = $2`, [domain, id]);
  return (res.rowCount ?? 0) > 0;
}

export async function dbGetRealStats() {
  const pool = requirePgPool();
  const res = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM departments) AS total_departments,
      (SELECT COUNT(*)::int FROM system_modules) AS total_modules,
      (SELECT COUNT(*)::int FROM module_assignments WHERE status = 'ACTIVE') AS active_assignments,
      (SELECT COUNT(*)::int FROM module_assignments WHERE status = 'HISTORICAL') AS historical_transfers,
      (SELECT COUNT(*)::int FROM data_records) AS total_data_records,
      (SELECT COUNT(*)::int FROM users) AS total_users,
      (SELECT COUNT(*)::int FROM system_audit_logs) AS total_audit_logs,
      (SELECT COUNT(*)::int FROM tasks) AS total_tasks,
      (SELECT COUNT(*)::int FROM documents) AS total_documents,
      (SELECT COUNT(*)::int FROM majors) AS total_majors,
      (SELECT COUNT(*)::int FROM students) AS total_students
  `);
  return res.rows[0];
}

// ============================================================================
// Academic Registry: Majors, Students & ศธ.02 Bulk Import + Auth
// ============================================================================
function cleanDigits(val: unknown): string {
  return String(val || '').replace(/[^0-9]/g, '');
}

export function normalizeDateToIso(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const yr = Number(s.slice(0, 4));
    if (yr > 2400) {
      return `${yr - 543}${s.slice(4)}`;
    }
    return s;
  }
  const slashMatch = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const d = slashMatch[1].padStart(2, '0');
    const m = slashMatch[2].padStart(2, '0');
    let y = Number(slashMatch[3]);
    if (y > 2400) y -= 543;
    return `${String(y).padStart(4, '0')}-${m}-${d}`;
  }
  const ymdSlash = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (ymdSlash) {
    let y = Number(ymdSlash[1]);
    if (y > 2400) y -= 543;
    const m = ymdSlash[2].padStart(2, '0');
    const d = ymdSlash[3].padStart(2, '0');
    return `${String(y).padStart(4, '0')}-${m}-${d}`;
  }
  return s;
}

function makeSlug(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
}

function mapMajorRow(row: any): MajorProgram {
  return {
    id: row.id,
    major_code: row.major_code,
    major_name_th: row.major_name_th,
    level: row.level || 'ปวช.',
    year_level: row.year_level || 'ปวช. 1',
    class_group: row.class_group || '1/1',
    department_id: row.department_id || 'dept-acad',
    advisor_name: row.advisor_name || '',
    is_active: row.is_active !== false,
    student_count: row.student_count !== undefined ? Number(row.student_count) : 0,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : undefined,
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : undefined
  };
}

function mapStudentRow(row: any): StudentMasterRecord {
  const loanDetailsRaw = (row.loan_details && typeof row.loan_details === 'object' ? row.loan_details : {}) as Partial<LoanDetails>;
  return {
    id: row.id,
    student_code: row.student_code,
    citizen_id: row.citizen_id || '',
    birth_date: row.birth_date || '',
    title: row.title || '',
    first_name: row.first_name || '',
    last_name: row.last_name || '',
    major_id: row.major_id || null,
    major_code: row.major_code || row.m_major_code || '',
    major_name: row.major_name || row.m_major_name_th || '',
    level: row.level || row.m_level || 'ปวช.',
    class_group: row.class_group || row.m_class_group || '',
    gpa: Number(row.gpa ?? 0),
    attendance_rate: Number(row.attendance_rate ?? 100),
    conduct_points: Number(row.conduct_points ?? 100),
    parent_name: row.parent_name || '',
    parent_phone: row.parent_phone || '',
    parent_relation: row.parent_relation || 'ผู้ปกครอง',
    loan_status: row.loan_status || loanDetailsRaw.loan_status || 'ไม่ได้กู้ยืม',
    loan_details: {
      loan_status: row.loan_status || loanDetailsRaw.loan_status || 'ไม่ได้กู้ยืม',
      loan_type: loanDetailsRaw.loan_type || 'กยศ.',
      contract_no: loanDetailsRaw.contract_no || '',
      academic_year: loanDetailsRaw.academic_year || '2568',
      approved_amount: Number(loanDetailsRaw.approved_amount ?? 0),
      disbursed_status: loanDetailsRaw.disbursed_status || '-',
      remarks: loanDetailsRaw.remarks || ''
    },
    tuition_receipts: Array.isArray(row.tuition_receipts) ? (row.tuition_receipts as TuitionReceiptItem[]) : [],
    grades_json: Array.isArray(row.grades_json) ? (row.grades_json as StudentGradeItem[]) : [],
    user_id: row.user_id || null,
    parent_user_id: row.parent_user_id || null,
    student_status: row.student_status || 'กำลังศึกษา',
    import_source: row.import_source || 'MANUAL',
    created_at: row.created_at ? new Date(row.created_at).toISOString() : undefined,
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : undefined
  };
}

export async function dbListMajors(): Promise<MajorProgram[]> {
  const pool = requirePgPool();
  const res = await pool.query(`
    SELECT m.*, COUNT(s.id)::int AS student_count
    FROM majors m
    LEFT JOIN students s ON s.major_id = m.id
    GROUP BY m.id
    ORDER BY m.level ASC, m.major_code ASC, m.class_group ASC
  `);
  return res.rows.map(mapMajorRow);
}

export async function dbUpsertMajor(input: {
  id?: string;
  major_code: string;
  major_name_th: string;
  level: string;
  year_level?: string;
  class_group: string;
  department_id?: string;
  advisor_name?: string;
  is_active?: boolean;
}): Promise<MajorProgram> {
  const pool = requirePgPool();
  const cleanCode = input.major_code.trim();
  const cleanLevel = input.level.trim() || 'ปวช.';
  const cleanGroup = input.class_group.trim() || '1/1';
  const id = input.id || `maj-${makeSlug(`${cleanCode}-${cleanLevel}-${cleanGroup}`)}-${Date.now().toString().slice(-4)}`;

  if (input.id) {
    const res = await pool.query(
      `UPDATE majors
       SET major_code = $1, major_name_th = $2, level = $3, year_level = $4, class_group = $5,
           department_id = $6, advisor_name = $7, is_active = $8, updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING *, 0::int AS student_count`,
      [
        cleanCode,
        input.major_name_th.trim(),
        cleanLevel,
        input.year_level?.trim() || `${cleanLevel} ${cleanGroup}`,
        cleanGroup,
        input.department_id || 'dept-acad',
        input.advisor_name?.trim() || '',
        input.is_active !== false,
        input.id
      ]
    );
    if (res.rows[0]) return mapMajorRow(res.rows[0]);
  }

  const res = await pool.query(
    `INSERT INTO majors (id, major_code, major_name_th, level, year_level, class_group, department_id, advisor_name, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (major_code, level, class_group) DO UPDATE SET
       major_name_th = EXCLUDED.major_name_th,
       year_level = EXCLUDED.year_level,
       advisor_name = CASE WHEN EXCLUDED.advisor_name <> '' THEN EXCLUDED.advisor_name ELSE majors.advisor_name END,
       is_active = EXCLUDED.is_active,
       updated_at = CURRENT_TIMESTAMP
     RETURNING *, 0::int AS student_count`,
    [
      id,
      cleanCode,
      input.major_name_th.trim(),
      cleanLevel,
      input.year_level?.trim() || `${cleanLevel} ${cleanGroup}`,
      cleanGroup,
      input.department_id || 'dept-acad',
      input.advisor_name?.trim() || '',
      input.is_active !== false
    ]
  );
  return mapMajorRow(res.rows[0]);
}

export async function dbDeleteMajor(id: string): Promise<boolean> {
  const pool = requirePgPool();
  const res = await pool.query(`DELETE FROM majors WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function dbListStudents(filters?: {
  q?: string;
  major_id?: string;
  level?: string;
}): Promise<StudentMasterRecord[]> {
  const pool = requirePgPool();
  const conds: string[] = [];
  const params: any[] = [];

  if (filters?.major_id) {
    params.push(filters.major_id);
    conds.push(`s.major_id = $${params.length}`);
  }
  if (filters?.level) {
    params.push(filters.level);
    conds.push(`s.level = $${params.length}`);
  }
  if (filters?.q && filters.q.trim()) {
    params.push(`%${filters.q.trim()}%`);
    const idx = params.length;
    conds.push(
      `(s.student_code ILIKE $${idx} OR s.first_name ILIKE $${idx} OR s.last_name ILIKE $${idx} OR s.major_name ILIKE $${idx} OR s.citizen_id ILIKE $${idx})`
    );
  }

  const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  const res = await pool.query(
    `SELECT s.*, m.major_code AS m_major_code, m.major_name_th AS m_major_name_th, m.level AS m_level, m.class_group AS m_class_group
     FROM students s
     LEFT JOIN majors m ON s.major_id = m.id
     ${whereSql}
     ORDER BY s.level ASC, s.major_code ASC, s.class_group ASC, s.student_code ASC
     LIMIT 2500`,
    params
  );
  return res.rows.map(mapStudentRow);
}

export async function dbGetStudentByCode(studentCode: string): Promise<StudentMasterRecord | null> {
  const pool = requirePgPool();
  const res = await pool.query(
    `SELECT s.*, m.major_code AS m_major_code, m.major_name_th AS m_major_name_th, m.level AS m_level, m.class_group AS m_class_group
     FROM students s
     LEFT JOIN majors m ON s.major_id = m.id
     WHERE LOWER(s.student_code) = LOWER($1)
     LIMIT 1`,
    [studentCode.trim()]
  );
  return res.rows[0] ? mapStudentRow(res.rows[0]) : null;
}

async function ensureStudentAndParentUsers(
  client: pg.PoolClient,
  params: {
    student_code: string;
    full_name: string;
    parent_name?: string;
    parent_phone?: string;
    default_password: string;
    precomputed_hash?: string;
  }
): Promise<{ studentUserId: string; parentUserId: string }> {
  const slug = makeSlug(params.student_code) || String(Date.now());
  const studentUserId = `usr-std-${slug}`.slice(0, 48);
  const parentUserId = `usr-par-${slug}`.slice(0, 48);
  const stdUsername = `std_${slug}`.slice(0, 95);
  const parUsername = `parent_${slug}`.slice(0, 95);
  const stdEmail = `${slug}@student.trct.ac.th`;
  const parEmail = `parent.${slug}@parent.trct.ac.th`;

  const passHash = params.precomputed_hash || (await hashPasswordAsync(params.default_password));

  await client.query(
    `INSERT INTO users (id, username, password_hash, full_name, position_title, email, phone, role_id, department_id, is_active)
     VALUES ($1, $2, $3, $4, 'นักเรียน / นักศึกษา', $5, '', 'role-student', NULL, TRUE)
     ON CONFLICT (id) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       updated_at = CURRENT_TIMESTAMP`,
    [studentUserId, stdUsername, passHash, params.full_name.trim(), stdEmail]
  );

  await client.query(
    `INSERT INTO users (id, username, password_hash, full_name, position_title, email, phone, role_id, department_id, is_active)
     VALUES ($1, $2, $3, $4, 'ผู้ปกครองนักเรียน', $5, $6, 'role-parent', NULL, TRUE)
     ON CONFLICT (id) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       phone = CASE WHEN EXCLUDED.phone <> '' THEN EXCLUDED.phone ELSE users.phone END,
       updated_at = CURRENT_TIMESTAMP`,
    [
      parentUserId,
      parUsername,
      passHash,
      (params.parent_name || `ผู้ปกครอง ${params.full_name}`).trim(),
      parEmail,
      (params.parent_phone || '').trim()
    ]
  );

  return { studentUserId, parentUserId };
}

export async function dbFindStudentForAuth(
  studentCode: string,
  credential: string
): Promise<{ student: StudentMasterRecord; studentUserId: string; parentUserId: string } | null> {
  const pool = requirePgPool();
  const cleanCode = studentCode.trim();
  const rawCred = credential.trim();
  const cleanCredDigits = cleanDigits(rawCred);
  const normalizedCredDate = normalizeDateToIso(rawCred);

  const res = await pool.query(
    `SELECT s.*, m.major_code AS m_major_code, m.major_name_th AS m_major_name_th, m.level AS m_level, m.class_group AS m_class_group
     FROM students s
     LEFT JOIN majors m ON s.major_id = m.id
     WHERE LOWER(s.student_code) = LOWER($1)
     LIMIT 1`,
    [cleanCode]
  );
  if (!res.rows[0]) return null;

  const student = mapStudentRow(res.rows[0]);
  const storedCitizenDigits = cleanDigits(student.citizen_id);
  const storedBirthIso = normalizeDateToIso(student.birth_date);

  const citizenMatches =
    Boolean(storedCitizenDigits) && Boolean(cleanCredDigits) && storedCitizenDigits === cleanCredDigits;
  const birthMatches =
    Boolean(storedBirthIso) && Boolean(normalizedCredDate) && storedBirthIso === normalizedCredDate;
  const rawBirthMatches =
    Boolean(student.birth_date) && student.birth_date.trim() === rawCred;

  if (!citizenMatches && !birthMatches && !rawBirthMatches) {
    return null;
  }

  let studentUserId = student.user_id || '';
  let parentUserId = student.parent_user_id || '';
  if (!studentUserId || !parentUserId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const provisioned = await ensureStudentAndParentUsers(client, {
        student_code: student.student_code,
        full_name: `${student.title}${student.first_name} ${student.last_name}`.trim(),
        parent_name: student.parent_name,
        parent_phone: student.parent_phone,
        default_password: student.citizen_id || student.birth_date || student.student_code
      });
      studentUserId = provisioned.studentUserId;
      parentUserId = provisioned.parentUserId;
      await client.query(`UPDATE students SET user_id = $1, parent_user_id = $2 WHERE id = $3`, [
        studentUserId,
        parentUserId,
        student.id
      ]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  return { student, studentUserId, parentUserId };
}

export async function dbSaveStudent(input: Partial<StudentMasterRecord> & { student_code: string; first_name: string }): Promise<StudentMasterRecord> {
  const pool = requirePgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const code = input.student_code.trim();
    const majorCode = (input.major_code || 'GEN-01').trim();
    const majorName = (input.major_name || 'สาขาวิชาทั่วไป').trim();
    const level = (input.level || 'ปวช.').trim();
    const classGroup = (input.class_group || '1/1').trim();
    let majorId = input.major_id || null;

    if (!majorId && majorCode) {
      const majIdCandidate = `maj-${makeSlug(`${majorCode}-${level}-${classGroup}`)}`;
      const majRes = await client.query(
        `INSERT INTO majors (id, major_code, major_name_th, level, year_level, class_group, department_id, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, 'dept-acad', TRUE)
         ON CONFLICT (major_code, level, class_group) DO UPDATE SET
           major_name_th = EXCLUDED.major_name_th,
           updated_at = CURRENT_TIMESTAMP
         RETURNING id`,
        [majIdCandidate, majorCode, majorName, level, `${level} ${classGroup}`, classGroup]
      );
      majorId = majRes.rows[0]?.id || null;
    }

    const fullName = `${input.title || ''}${input.first_name} ${input.last_name || ''}`.trim();
    const { studentUserId, parentUserId } = await ensureStudentAndParentUsers(client, {
      student_code: code,
      full_name: fullName,
      parent_name: input.parent_name,
      parent_phone: input.parent_phone,
      default_password: input.citizen_id || input.birth_date || code
    });

    const studentId = input.id || `stu-${makeSlug(code) || Date.now()}`;
    const birthIso = normalizeDateToIso(input.birth_date || '');
    const citizenClean = cleanDigits(input.citizen_id) || String(input.citizen_id || '').trim();
    const loanStatus = input.loan_status || input.loan_details?.loan_status || 'ไม่ได้กู้ยืม';
    const loanDetails: LoanDetails = {
      loan_status: loanStatus,
      loan_type: input.loan_details?.loan_type || 'กยศ.',
      contract_no: input.loan_details?.contract_no || '',
      academic_year: input.loan_details?.academic_year || '2568',
      approved_amount: Number(input.loan_details?.approved_amount ?? 0),
      disbursed_status: input.loan_details?.disbursed_status || '-',
      remarks: input.loan_details?.remarks || ''
    };
    const receipts = Array.isArray(input.tuition_receipts) ? input.tuition_receipts : [];
    const grades = Array.isArray(input.grades_json) ? input.grades_json : [];

    await client.query(
      `INSERT INTO students (
         id, student_code, citizen_id, birth_date, title, first_name, last_name,
         major_id, major_code, major_name, level, class_group, gpa, attendance_rate, conduct_points,
         parent_name, parent_phone, parent_relation, loan_status, loan_details, tuition_receipts, grades_json,
         user_id, parent_user_id, import_source, updated_at
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,CURRENT_TIMESTAMP)
       ON CONFLICT (student_code) DO UPDATE SET
         citizen_id = EXCLUDED.citizen_id,
         birth_date = EXCLUDED.birth_date,
         title = EXCLUDED.title,
         first_name = EXCLUDED.first_name,
         last_name = EXCLUDED.last_name,
         major_id = EXCLUDED.major_id,
         major_code = EXCLUDED.major_code,
         major_name = EXCLUDED.major_name,
         level = EXCLUDED.level,
         class_group = EXCLUDED.class_group,
         gpa = EXCLUDED.gpa,
         attendance_rate = EXCLUDED.attendance_rate,
         conduct_points = EXCLUDED.conduct_points,
         parent_name = EXCLUDED.parent_name,
         parent_phone = EXCLUDED.parent_phone,
         parent_relation = EXCLUDED.parent_relation,
         loan_status = EXCLUDED.loan_status,
         loan_details = EXCLUDED.loan_details,
         tuition_receipts = EXCLUDED.tuition_receipts,
         grades_json = EXCLUDED.grades_json,
         user_id = COALESCE(students.user_id, EXCLUDED.user_id),
         parent_user_id = COALESCE(students.parent_user_id, EXCLUDED.parent_user_id),
         updated_at = CURRENT_TIMESTAMP`,
      [
        studentId,
        code,
        citizenClean,
        birthIso,
        input.title || '',
        input.first_name.trim(),
        (input.last_name || '').trim(),
        majorId,
        majorCode,
        majorName,
        level,
        classGroup,
        Number(input.gpa ?? 0),
        Number(input.attendance_rate ?? 100),
        Number(input.conduct_points ?? 100),
        input.parent_name || '',
        input.parent_phone || '',
        input.parent_relation || 'ผู้ปกครอง',
        loanStatus,
        JSON.stringify(loanDetails),
        JSON.stringify(receipts),
        JSON.stringify(grades),
        studentUserId,
        parentUserId,
        input.import_source || 'MANUAL'
      ]
    );

    await client.query('COMMIT');
    const saved = await dbGetStudentByCode(code);
    if (!saved) throw new Error('Student save verification failed');
    return saved;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function dbDeleteStudent(id: string): Promise<boolean> {
  const pool = requirePgPool();
  const res = await pool.query(`DELETE FROM students WHERE id = $1`, [id]);
  return (res.rowCount ?? 0) > 0;
}

export interface Std02ImportRow {
  student_code: string;
  citizen_id?: string;
  birth_date?: string;
  title?: string;
  first_name: string;
  last_name?: string;
  major_code?: string;
  major_name?: string;
  level?: string;
  class_group?: string;
  gpa?: number | string;
  attendance_rate?: number | string;
  conduct_points?: number | string;
  parent_name?: string;
  parent_phone?: string;
  parent_relation?: string;
  loan_status?: string;
  loan_type?: string;
  loan_contract_no?: string;
  loan_amount?: number | string;
  receipt_no?: string;
  tuition_amount?: number | string;
  tuition_paid_date?: string;
  tuition_semester?: string;
}

export async function dbBulkImportStd02Students(rows: Std02ImportRow[]): Promise<{
  total_rows: number;
  imported_count: number;
  created_majors: number;
  auto_created_accounts: number;
  skipped_rows: number;
}> {
  const pool = requirePgPool();
  const validRows = rows.filter((r) => String(r.student_code || '').trim() && String(r.first_name || '').trim());
  const skippedRows = rows.length - validRows.length;

  // Pre-compute password hashes concurrently in small batches so event loop stays responsive even for 1000+ students
  const hashes = new Map<string, string>();
  const batchSize = 25;
  for (let i = 0; i < validRows.length; i += batchSize) {
    const slice = validRows.slice(i, i + batchSize);
    await Promise.all(
      slice.map(async (row) => {
        const code = String(row.student_code).trim();
        const secret = cleanDigits(row.citizen_id) || normalizeDateToIso(row.birth_date) || code;
        hashes.set(code, await hashPasswordAsync(secret));
      })
    );
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Deduplicate and upsert Majors first
    const majorMap = new Map<string, string>();
    let createdMajors = 0;

    for (const r of validRows) {
      const mCode = String(r.major_code || 'GEN-01').trim();
      const mName = String(r.major_name || 'สาขาวิชาชีพ').trim();
      const level = String(r.level || 'ปวช.').trim();
      const cGroup = String(r.class_group || '1/1').trim();
      const key = `${mCode}|${level}|${cGroup}`;
      if (!majorMap.has(key)) {
        const majId = `maj-${makeSlug(`${mCode}-${level}-${cGroup}`)}`;
        const res = await client.query(
          `INSERT INTO majors (id, major_code, major_name_th, level, year_level, class_group, department_id, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, 'dept-acad', TRUE)
           ON CONFLICT (major_code, level, class_group) DO UPDATE SET
             major_name_th = EXCLUDED.major_name_th,
             updated_at = CURRENT_TIMESTAMP
           RETURNING id`,
          [majId, mCode, mName, level, `${level} ${cGroup}`, cGroup]
        );
        majorMap.set(key, res.rows[0].id);
        createdMajors++;
      }
    }

    // 2. Upsert student + parent user accounts and student master record
    let importedCount = 0;
    let autoCreatedAccounts = 0;

    for (const r of validRows) {
      const code = String(r.student_code).trim();
      const mCode = String(r.major_code || 'GEN-01').trim();
      const mName = String(r.major_name || 'สาขาวิชาชีพ').trim();
      const level = String(r.level || 'ปวช.').trim();
      const cGroup = String(r.class_group || '1/1').trim();
      const majorId = majorMap.get(`${mCode}|${level}|${cGroup}`) || null;

      const title = String(r.title || '').trim();
      const firstName = String(r.first_name).trim();
      const lastName = String(r.last_name || '').trim();
      const fullName = `${title}${firstName} ${lastName}`.trim();
      const citizenClean = cleanDigits(r.citizen_id) || String(r.citizen_id || '').trim();
      const birthIso = normalizeDateToIso(r.birth_date || '');

      const { studentUserId, parentUserId } = await ensureStudentAndParentUsers(client, {
        student_code: code,
        full_name: fullName,
        parent_name: r.parent_name,
        parent_phone: r.parent_phone,
        default_password: citizenClean || birthIso || code,
        precomputed_hash: hashes.get(code)
      });
      autoCreatedAccounts += 2;

      const loanStatus = String(r.loan_status || 'ไม่ได้กู้ยืม').trim() || 'ไม่ได้กู้ยืม';
      const loanDetails: LoanDetails = {
        loan_status: loanStatus,
        loan_type: String(r.loan_type || 'กยศ.').trim(),
        contract_no: String(r.loan_contract_no || '').trim(),
        academic_year: '2568',
        approved_amount: Number(r.loan_amount || 0) || 0,
        disbursed_status: loanStatus.includes('อนุมัติ') ? 'โอนเข้าสถานศึกษาแล้ว' : '-',
        remarks: 'นำเข้าจากระบบข้อมูลนักเรียน (ศธ.02)'
      };

      const receipts: TuitionReceiptItem[] = [];
      const tuitionAmt = Number(r.tuition_amount || 0);
      if (r.receipt_no || tuitionAmt > 0) {
        receipts.push({
          id: `rcpt-${makeSlug(code)}-${Date.now().toString().slice(-4)}`,
          receipt_no: String(r.receipt_no || `RC-2568-${code.slice(-4)}`).trim(),
          semester: String(r.tuition_semester || '1/2568').trim(),
          academic_year: '2568',
          description: 'ค่าบำรุงการศึกษาและลงทะเบียนเรียน',
          amount: tuitionAmt,
          paid_date: normalizeDateToIso(r.tuition_paid_date || '') || new Date().toISOString().split('T')[0],
          payment_method: 'โอนชำระ / องค์กรปกครองส่วนท้องถิ่น',
          status: tuitionAmt > 0 ? 'PAID' : 'WAIVED'
        });
      }

      const gpaVal = Math.min(4, Math.max(0, Number(r.gpa ?? 0) || 0));
      const attVal = Math.min(100, Math.max(0, Number(r.attendance_rate ?? 100) || 100));
      const conductVal = Math.min(100, Math.max(0, Number(r.conduct_points ?? 100) || 100));
      const studentId = `stu-${makeSlug(code) || Date.now()}`;

      await client.query(
        `INSERT INTO students (
           id, student_code, citizen_id, birth_date, title, first_name, last_name,
           major_id, major_code, major_name, level, class_group, gpa, attendance_rate, conduct_points,
           parent_name, parent_phone, parent_relation, loan_status, loan_details, tuition_receipts, grades_json,
           user_id, parent_user_id, import_source, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,'[]'::jsonb,$22,$23,'STD02_IMPORT',CURRENT_TIMESTAMP)
         ON CONFLICT (student_code) DO UPDATE SET
           citizen_id = CASE WHEN EXCLUDED.citizen_id <> '' THEN EXCLUDED.citizen_id ELSE students.citizen_id END,
           birth_date = CASE WHEN EXCLUDED.birth_date <> '' THEN EXCLUDED.birth_date ELSE students.birth_date END,
           title = EXCLUDED.title,
           first_name = EXCLUDED.first_name,
           last_name = EXCLUDED.last_name,
           major_id = EXCLUDED.major_id,
           major_code = EXCLUDED.major_code,
           major_name = EXCLUDED.major_name,
           level = EXCLUDED.level,
           class_group = EXCLUDED.class_group,
           gpa = EXCLUDED.gpa,
           attendance_rate = EXCLUDED.attendance_rate,
           conduct_points = EXCLUDED.conduct_points,
           parent_name = CASE WHEN EXCLUDED.parent_name <> '' THEN EXCLUDED.parent_name ELSE students.parent_name END,
           parent_phone = CASE WHEN EXCLUDED.parent_phone <> '' THEN EXCLUDED.parent_phone ELSE students.parent_phone END,
           loan_status = EXCLUDED.loan_status,
           loan_details = EXCLUDED.loan_details,
           tuition_receipts = CASE WHEN jsonb_array_length(EXCLUDED.tuition_receipts) > 0 THEN EXCLUDED.tuition_receipts ELSE students.tuition_receipts END,
           user_id = COALESCE(students.user_id, EXCLUDED.user_id),
           parent_user_id = COALESCE(students.parent_user_id, EXCLUDED.parent_user_id),
           import_source = 'STD02_IMPORT',
           updated_at = CURRENT_TIMESTAMP`,
        [
          studentId,
          code,
          citizenClean,
          birthIso,
          title,
          firstName,
          lastName,
          majorId,
          mCode,
          mName,
          level,
          cGroup,
          gpaVal,
          attVal,
          conductVal,
          String(r.parent_name || '').trim(),
          String(r.parent_phone || '').trim(),
          String(r.parent_relation || 'ผู้ปกครอง').trim(),
          loanStatus,
          JSON.stringify(loanDetails),
          JSON.stringify(receipts),
          studentUserId,
          parentUserId
        ]
      );
      importedCount++;
    }

    await client.query('COMMIT');
    return {
      total_rows: rows.length,
      imported_count: importedCount,
      created_majors: createdMajors,
      auto_created_accounts: autoCreatedAccounts,
      skipped_rows: skippedRows
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export interface SafeStd02RegistryRow {
  student_code: string;
  citizen_id?: string;
  title?: string;
  first_name: string;
  last_name?: string;
  full_name?: string;
  major_code?: string;
  major_name?: string;
  level?: string;
  class_group?: string;
  student_status?: string;
  gpa?: number | string;
}

export interface SafeStd02SnapshotItem {
  student_code: string;
  citizen_id: string;
  full_name: string;
  major_code: string;
  major_name: string;
  level: string;
  class_group: string;
  student_status: string;
  matched_by?: 'STUDENT_CODE' | 'CITIZEN_ID' | 'NEW_INSERT';
  changed_fields?: string[];
  protected_internal_preserved?: {
    loan_status: string;
    parent_account_linked: boolean;
    attendance_rate: number;
    conduct_points: number;
  };
}

/**
 * Non-Destructive Safe Upsert for STD.02 Pull / Verified Sync:
 * - Matches existing student by `student_code` OR `citizen_id` (13-digit national ID)
 * - Updates ONLY basic registry fields: full name (title, first_name, last_name), major (major_id, major_code, major_name), level/class_group, and student_status
 * - STRICTLY PRESERVES all internal college data (library loans, scholarships/loan_status/loan_details, parent accounts & contacts, Smart-Gate attendance_rate & conduct_points, tuition_receipts, grades_json)
 */
export async function dbSafeUpsertStd02Students(rows: SafeStd02RegistryRow[]): Promise<{
  total_rows: number;
  updated_count: number;
  inserted_count: number;
  unchanged_count: number;
  matched_by_student_code: number;
  matched_by_citizen_id: number;
  before_snapshots: SafeStd02SnapshotItem[];
  after_snapshots: SafeStd02SnapshotItem[];
}> {
  const pool = requirePgPool();
  const validRows = rows.filter(
    (r) => String(r.student_code || '').trim() && (String(r.first_name || '').trim() || String(r.full_name || '').trim())
  );

  const hashes = new Map<string, string>();
  for (const row of validRows) {
    const code = String(row.student_code).trim();
    const secret = cleanDigits(row.citizen_id) || code;
    hashes.set(code, await hashPasswordAsync(secret));
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Ensure student_status column exists even on older databases
    await client.query(
      `ALTER TABLE students ADD COLUMN IF NOT EXISTS student_status VARCHAR(80) DEFAULT 'กำลังศึกษา'`
    );

    const majorMap = new Map<string, string>();
    for (const r of validRows) {
      const mCode = String(r.major_code || '20101').trim();
      const mName = String(r.major_name || 'สาขาวิชาชีพ').trim();
      const level = String(r.level || 'ปวช.1').trim();
      const cGroup = String(r.class_group || '1').trim();
      const key = `${mCode}|${level}|${cGroup}`;
      if (!majorMap.has(key)) {
        const majId = `maj-${makeSlug(`${mCode}-${level}-${cGroup}`)}`;
        const mRes = await client.query(
          `INSERT INTO majors (id, major_code, major_name_th, level, year_level, class_group, department_id, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, 'dept-acad', TRUE)
           ON CONFLICT (major_code, level, class_group) DO UPDATE SET
             major_name_th = EXCLUDED.major_name_th,
             updated_at = CURRENT_TIMESTAMP
           RETURNING id`,
          [majId, mCode, mName, level, `${level} ${cGroup}`, cGroup]
        );
        majorMap.set(key, mRes.rows[0].id);
      }
    }

    let updatedCount = 0;
    let insertedCount = 0;
    let unchangedCount = 0;
    let matchedByCode = 0;
    let matchedByCitizen = 0;
    const beforeSnapshots: SafeStd02SnapshotItem[] = [];
    const afterSnapshots: SafeStd02SnapshotItem[] = [];

    for (const r of validRows) {
      const code = String(r.student_code).trim();
      const citizenClean = cleanDigits(r.citizen_id) || String(r.citizen_id || '').trim();
      const title = String(r.title || '').trim();
      const firstName = String(r.first_name || '').trim();
      const lastName = String(r.last_name || '').trim();
      const fullName = String(r.full_name || `${title}${firstName} ${lastName}`).trim();
      const mCode = String(r.major_code || '20101').trim();
      const mName = String(r.major_name || 'สาขาวิชาชีพ').trim();
      const level = String(r.level || 'ปวช.1').trim();
      const cGroup = String(r.class_group || '1').trim();
      const studentStatus = String(r.student_status || 'กำลังศึกษา').trim() || 'กำลังศึกษา';
      const majorId = majorMap.get(`${mCode}|${level}|${cGroup}`) || null;

      // Match existing record by student_code OR citizen_id
      const existingRes = await client.query(
        `SELECT * FROM students
         WHERE LOWER(student_code) = LOWER($1)
            OR ($2 <> '' AND citizen_id = $2)
         ORDER BY CASE WHEN LOWER(student_code) = LOWER($1) THEN 0 ELSE 1 END
         LIMIT 1`,
        [code, citizenClean]
      );

      if (existingRes.rows.length > 0) {
        const ex = existingRes.rows[0];
        const matchedBy: 'STUDENT_CODE' | 'CITIZEN_ID' =
          String(ex.student_code || '').toLowerCase() === code.toLowerCase() ? 'STUDENT_CODE' : 'CITIZEN_ID';
        if (matchedBy === 'STUDENT_CODE') matchedByCode++;
        else matchedByCitizen++;

        const prevFullName = `${ex.title || ''}${ex.first_name || ''} ${ex.last_name || ''}`.trim();
        const prevStatus = String(ex.student_status || 'กำลังศึกษา').trim();
        const prevMajorCode = String(ex.major_code || '').trim();
        const prevMajorName = String(ex.major_name || '').trim();
        const prevLevel = String(ex.level || '').trim();
        const prevGroup = String(ex.class_group || '').trim();

        const changedFields: string[] = [];
        if (prevFullName !== fullName) changedFields.push('full_name');
        if (prevMajorCode !== mCode || prevMajorName !== mName) changedFields.push('major');
        if (prevLevel !== level || prevGroup !== cGroup) changedFields.push('level');
        if (prevStatus !== studentStatus) changedFields.push('student_status');

        const protectedInfo = {
          loan_status: String(ex.loan_status || 'ไม่ได้กู้ยืม'),
          parent_account_linked: Boolean(ex.parent_user_id || ex.parent_name),
          attendance_rate: Number(ex.attendance_rate ?? 100),
          conduct_points: Number(ex.conduct_points ?? 100)
        };

        beforeSnapshots.push({
          student_code: String(ex.student_code || ''),
          citizen_id: String(ex.citizen_id || ''),
          full_name: prevFullName,
          major_code: prevMajorCode,
          major_name: prevMajorName,
          level: prevLevel,
          class_group: prevGroup,
          student_status: prevStatus,
          matched_by: matchedBy,
          changed_fields: changedFields,
          protected_internal_preserved: protectedInfo
        });

        // NON-DESTRUCTIVE UPDATE: strictly update ONLY basic registry fields!
        // Never overwrite loan_status, loan_details, tuition_receipts, grades_json, parent_user_id, parent_name, parent_phone, attendance_rate, conduct_points
        if (changedFields.length > 0 || (!ex.citizen_id && citizenClean)) {
          await client.query(
            `UPDATE students SET
               citizen_id = CASE WHEN students.citizen_id = '' AND $2 <> '' THEN $2 ELSE students.citizen_id END,
               title = $3,
               first_name = $4,
               last_name = $5,
               major_id = COALESCE($6, students.major_id),
               major_code = $7,
               major_name = $8,
               level = $9,
               class_group = $10,
               student_status = $11,
               updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [
              ex.id,
              citizenClean,
              title,
              firstName,
              lastName,
              majorId,
              mCode,
              mName,
              level,
              cGroup,
              studentStatus
            ]
          );
          updatedCount++;
        } else {
          unchangedCount++;
        }

        afterSnapshots.push({
          student_code: String(ex.student_code || code),
          citizen_id: String(ex.citizen_id || citizenClean),
          full_name: fullName,
          major_code: mCode,
          major_name: mName,
          level,
          class_group: cGroup,
          student_status: studentStatus,
          matched_by: matchedBy,
          changed_fields: changedFields,
          protected_internal_preserved: protectedInfo
        });
      } else {
        // Safe insert for brand-new student not yet in college DB
        const { studentUserId, parentUserId } = await ensureStudentAndParentUsers(client, {
          student_code: code,
          full_name: fullName,
          default_password: citizenClean || code,
          precomputed_hash: hashes.get(code)
        });

        const studentId = `stu-${makeSlug(code) || Date.now()}`;
        const gpaVal = Math.min(4, Math.max(0, Number(r.gpa ?? 0) || 0));

        await client.query(
          `INSERT INTO students (
             id, student_code, citizen_id, birth_date, title, first_name, last_name,
             major_id, major_code, major_name, level, class_group, gpa, attendance_rate, conduct_points,
             parent_name, parent_phone, parent_relation, loan_status, loan_details, tuition_receipts, grades_json,
             user_id, parent_user_id, student_status, import_source, updated_at
           )
           VALUES ($1,$2,$3,'',$4,$5,$6,$7,$8,$9,$10,$11,$12,100,100,'','','ผู้ปกครอง','ไม่ได้กู้ยืม','{}'::jsonb,'[]'::jsonb,'[]'::jsonb,$13,$14,$15,'STD02_SAFE_UPSERT',CURRENT_TIMESTAMP)`,
          [
            studentId,
            code,
            citizenClean,
            title,
            firstName,
            lastName,
            majorId,
            mCode,
            mName,
            level,
            cGroup,
            gpaVal,
            studentUserId,
            parentUserId,
            studentStatus
          ]
        );
        insertedCount++;

        afterSnapshots.push({
          student_code: code,
          citizen_id: citizenClean,
          full_name: fullName,
          major_code: mCode,
          major_name: mName,
          level,
          class_group: cGroup,
          student_status: studentStatus,
          matched_by: 'NEW_INSERT',
          changed_fields: ['full_name', 'major', 'level', 'student_status']
        });
      }
    }

    await client.query('COMMIT');
    return {
      total_rows: validRows.length,
      updated_count: updatedCount,
      inserted_count: insertedCount,
      unchanged_count: unchangedCount,
      matched_by_student_code: matchedByCode,
      matched_by_citizen_id: matchedByCitizen,
      before_snapshots: beforeSnapshots,
      after_snapshots: afterSnapshots
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================================
// Dedicated Supabase / PostgreSQL Tables:
// 1. public.login_logs
// 2. public.direct_messages
// 3. public.task_notifications
// ============================================================================

export interface LoginLogRow {
  id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  department: string | null;
  action_type: string;
  last_menu_accessed: string | null;
  login_at: string;
}

export async function dbInsertLoginLog(params: {
  user_id: string;
  user_name: string;
  user_role: string;
  department?: string | null;
  action_type?: string;
  last_menu_accessed?: string | null;
}): Promise<LoginLogRow | null> {
  if (!pgPool) return null;
  const res = await pgPool.query(
    `INSERT INTO public.login_logs (user_id, user_name, user_role, department, action_type, last_menu_accessed)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, user_id, user_name, user_role, department, action_type, last_menu_accessed, login_at`,
    [
      params.user_id,
      params.user_name,
      params.user_role,
      params.department || null,
      params.action_type || 'LOGIN',
      params.last_menu_accessed || null
    ]
  );
  const row = res.rows[0];
  return row ? { ...row, login_at: new Date(row.login_at).toISOString() } : null;
}

export async function dbListLoginLogs(limit = 500): Promise<LoginLogRow[]> {
  if (!pgPool) return [];
  const res = await pgPool.query(
    `SELECT id, user_id, user_name, user_role, department, action_type, last_menu_accessed, login_at
     FROM public.login_logs
     ORDER BY login_at DESC
     LIMIT $1`,
    [limit]
  );
  return res.rows.map((r) => ({
    ...r,
    login_at: new Date(r.login_at).toISOString()
  }));
}

export interface DirectMessageRow {
  id: string;
  sender_id: string;
  sender_name: string;
  receiver_id: string;
  department_room: string | null;
  message_text: string;
  attachment_url: string | null;
  is_read: boolean;
  created_at: string;
}

export async function dbInsertDirectMessage(params: {
  sender_id: string;
  sender_name: string;
  receiver_id: string;
  department_room?: string | null;
  message_text: string;
  attachment_url?: string | null;
  is_read?: boolean;
}): Promise<DirectMessageRow | null> {
  if (!pgPool) return null;
  const res = await pgPool.query(
    `INSERT INTO public.direct_messages (sender_id, sender_name, receiver_id, department_room, message_text, attachment_url, is_read)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, sender_id, sender_name, receiver_id, department_room, message_text, attachment_url, is_read, created_at`,
    [
      params.sender_id,
      params.sender_name,
      params.receiver_id,
      params.department_room || null,
      params.message_text,
      params.attachment_url || null,
      Boolean(params.is_read)
    ]
  );
  const row = res.rows[0];
  return row ? { ...row, created_at: new Date(row.created_at).toISOString() } : null;
}

export async function dbListDirectMessages(limit = 500): Promise<DirectMessageRow[]> {
  if (!pgPool) return [];
  const res = await pgPool.query(
    `SELECT id, sender_id, sender_name, receiver_id, department_room, message_text, attachment_url, is_read, created_at
     FROM public.direct_messages
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );
  return res.rows.map((r) => ({
    ...r,
    created_at: new Date(r.created_at).toISOString()
  }));
}

export async function dbMarkDirectMessagesRead(params: {
  department_room?: string | null;
  receiver_id?: string | null;
}): Promise<void> {
  if (!pgPool) return;
  if (params.department_room) {
    await pgPool.query(
      `UPDATE public.direct_messages
       SET is_read = TRUE
       WHERE department_room = $1 AND is_read = FALSE`,
      [params.department_room]
    );
  } else if (params.receiver_id) {
    await pgPool.query(
      `UPDATE public.direct_messages
       SET is_read = TRUE
       WHERE receiver_id = $1 AND is_read = FALSE`,
      [params.receiver_id]
    );
  }
}

export interface TaskNotificationRow {
  id: string;
  title: string;
  description: string | null;
  department: string;
  assigned_to_id: string | null;
  assigned_to_name: string | null;
  status: string;
  priority: string;
  completed_at: string | null;
  created_at: string;
}

export async function dbListTaskNotifications(limit = 300): Promise<TaskNotificationRow[]> {
  if (!pgPool) return [];
  const res = await pgPool.query(
    `SELECT id, title, description, department, assigned_to_id, assigned_to_name, status, priority, completed_at, created_at
     FROM public.task_notifications
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  );
  return res.rows.map((r) => ({
    ...r,
    completed_at: r.completed_at ? new Date(r.completed_at).toISOString() : null,
    created_at: new Date(r.created_at).toISOString()
  }));
}

export async function dbInsertTaskNotification(params: {
  title: string;
  description?: string | null;
  department: string;
  assigned_to_id?: string | null;
  assigned_to_name?: string | null;
  status?: string;
  priority?: string;
  completed_at?: string | null;
}): Promise<TaskNotificationRow | null> {
  if (!pgPool) return null;
  const res = await pgPool.query(
    `INSERT INTO public.task_notifications (title, description, department, assigned_to_id, assigned_to_name, status, priority, completed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, title, description, department, assigned_to_id, assigned_to_name, status, priority, completed_at, created_at`,
    [
      params.title,
      params.description || null,
      params.department,
      params.assigned_to_id || null,
      params.assigned_to_name || null,
      params.status || 'PENDING',
      params.priority || 'NORMAL',
      params.completed_at || null
    ]
  );
  const row = res.rows[0];
  return row
    ? {
        ...row,
        completed_at: row.completed_at ? new Date(row.completed_at).toISOString() : null,
        created_at: new Date(row.created_at).toISOString()
      }
    : null;
}

export async function dbMarkTaskNotificationCompletedByTitle(params: {
  title: string;
  department: string;
  completed_at?: string;
}): Promise<void> {
  if (!pgPool) return;
  const completedAt = params.completed_at || new Date().toISOString();
  const updated = await pgPool.query(
    `UPDATE public.task_notifications
     SET status = 'COMPLETED', completed_at = $1
     WHERE title = $2 AND department = $3`,
    [completedAt, params.title, params.department]
  );
  if ((updated.rowCount ?? 0) === 0) {
    await pgPool.query(
      `INSERT INTO public.task_notifications (title, department, status, priority, completed_at)
       VALUES ($1, $2, 'COMPLETED', 'NORMAL', $3)`,
      [params.title, params.department, completedAt]
    );
  }
}

