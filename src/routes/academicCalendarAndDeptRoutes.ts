/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Dynamic Academic & Fiscal Calendar + Flexible Organization/Department Manager Routes
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  DatabaseUnavailableError,
  type EnrichedUser,
  dbGetSetting,
  dbSetSetting,
  dbListDepartments,
  dbCreateDepartment,
  dbUpdateDepartment,
  dbDeleteOrDissolveDepartment,
  requirePgPool
} from '../db/pgRepository.ts';
import type { SystemAuditLog } from '../types/schema.ts';
import {
  type AcademicFiscalCalendarConfig,
  buildDefaultCalendarConfig
} from '../utils/academicFiscalCalendar.ts';

export const ACADEMIC_CALENDAR_SETTING_KEY = 'academic_fiscal_calendar_v1';

export interface AcademicCalendarDeptRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
}

function isAdminOrHrUser(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (user.role_code === 'SUPER_ADMIN' || user.role_code === 'DEPUTY_ADMIN') return true;
  const isHrDeptAdmin =
    user.department_id === 'dept-resource' &&
    ['DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF'].includes(user.role_code);
  const isHrTitle = /บุคลากร|บุคคล|ทรัพยากร|hr/i.test(
    `${user.position_title || ''} ${user.username || ''}`
  );
  return (isHrDeptAdmin && isHrTitle) || (user.department_id === 'dept-resource' && user.role_code === 'DEPARTMENT_ADMIN');
}

function isCalendarManagerUser(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (
    user.role_code === 'SUPER_ADMIN' ||
    user.role_code === 'DEPUTY_ADMIN' ||
    user.role_code === 'DEPARTMENT_ADMIN'
  ) {
    return true;
  }
  if (isAdminOrHrUser(user)) return true;
  const isAcademicOrPlan =
    (user.department_id === 'dept-acad' ||
      user.department_id === 'dept-plan' ||
      user.department_id === 'dept-resource') &&
    ['MODULE_LEAD', 'STAFF', 'TEACHER'].includes(user.role_code);
  return isAcademicOrPlan;
}

export async function getActiveAcademicFiscalCalendar(): Promise<AcademicFiscalCalendarConfig> {
  const fallback = buildDefaultCalendarConfig();
  const saved = await dbGetSetting<Partial<AcademicFiscalCalendarConfig>>(
    ACADEMIC_CALENDAR_SETTING_KEY,
    fallback
  );
  return {
    ...fallback,
    ...saved,
    terms: Array.isArray(saved.terms) && saved.terms.length > 0 ? saved.terms : fallback.terms,
    holidays: Array.isArray(saved.holidays) ? saved.holidays : fallback.holidays
  };
}

function handleRouteError(res: Response, err: any, fallbackMessage: string) {
  if (err instanceof DatabaseUnavailableError || err?.statusCode === 503) {
    return res.status(503).json({ success: false, error: err.message });
  }
  const msg = String(err?.message || fallbackMessage);
  if (
    msg.includes('ไม่สามารถลบ') ||
    msg.includes('ไม่พบกลุ่มงาน') ||
    msg.includes('กรุณาระบุ') ||
    msg.includes('duplicate key')
  ) {
    return res.status(400).json({
      success: false,
      error: msg.includes('duplicate key') ? 'รหัสกลุ่มงาน (Department Code) ซ้ำกับที่มีอยู่ในระบบ' : msg
    });
  }
  return res.status(500).json({ success: false, error: msg });
}

export function createAcademicCalendarAndDeptRouter(deps: AcademicCalendarDeptRouterDeps) {
  const router = Router();

  // ===========================================================================
  // 1. Dynamic Academic & Fiscal Calendar Endpoints
  // ===========================================================================
  router.get('/system/academic-fiscal-calendar', async (_req: Request, res: Response) => {
    try {
      const data = await getActiveAcademicFiscalCalendar();
      return res.json({ success: true, data });
    } catch (err: any) {
      return handleRouteError(res, err, 'ไม่สามารถโหลดข้อมูลปฏิทินการศึกษาและปีงบประมาณได้');
    }
  });

  router.put('/system/academic-fiscal-calendar', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนแก้ไขปฏิทินกลาง' });
      }
      if (!isCalendarManagerUser(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์ไม่เพียงพอ: อนุญาตเฉพาะผู้บริหาร ผู้ดูแลระบบ งานบุคลากร หรือกลุ่มงานวิชาการ/แผนงานเท่านั้น'
        });
      }

      const fallback = buildDefaultCalendarConfig();
      const body = req.body || {};

      const rangeStartBe = Math.max(2500, Math.min(2650, Number(body.rangeStartBe) || fallback.rangeStartBe));
      const futureYearsAhead = Math.max(1, Math.min(20, Number(body.futureYearsAhead) || fallback.futureYearsAhead));
      const activeAcademicYearBe = Math.max(
        2500,
        Math.min(2700, Number(body.activeAcademicYearBe) || fallback.activeAcademicYearBe)
      );
      const activeFiscalYearBe = Math.max(
        2500,
        Math.min(2700, Number(body.activeFiscalYearBe) || fallback.activeFiscalYearBe)
      );
      const activeSemester =
        body.activeSemester === '1' || body.activeSemester === '2' || body.activeSemester === '3'
          ? body.activeSemester
          : fallback.activeSemester;

      const terms = Array.isArray(body.terms)
        ? body.terms
            .filter((t: any) => t && t.academicYearBe && t.semester)
            .map((t: any) => ({
              id: String(t.id || `term-${t.academicYearBe}-${t.semester}`),
              academicYearBe: Number(t.academicYearBe),
              semester: (t.semester === '2' || t.semester === '3' ? t.semester : '1') as '1' | '2' | '3',
              label: String(t.label || `ภาคเรียนที่ ${t.semester}/${t.academicYearBe}`).trim(),
              startDate: String(t.startDate || '').slice(0, 10),
              endDate: String(t.endDate || '').slice(0, 10),
              midtermStartDate: String(t.midtermStartDate || '').slice(0, 10),
              midtermEndDate: String(t.midtermEndDate || '').slice(0, 10),
              finalStartDate: String(t.finalStartDate || '').slice(0, 10),
              finalEndDate: String(t.finalEndDate || '').slice(0, 10),
              notes: String(t.notes || '').trim()
            }))
        : fallback.terms;

      const holidays = Array.isArray(body.holidays)
        ? body.holidays
            .filter((h: any) => h && h.date && h.title)
            .map((h: any) => ({
              id: String(h.id || `hol-${Date.now()}-${Math.floor(Math.random() * 1000)}`),
              date: String(h.date).slice(0, 10),
              title: String(h.title).trim(),
              type: (['NATIONAL', 'ROYAL', 'BUDDHIST', 'COLLEGE_SPECIAL'].includes(h.type)
                ? h.type
                : 'NATIONAL') as 'NATIONAL' | 'ROYAL' | 'BUDDHIST' | 'COLLEGE_SPECIAL',
              academicYearBe: Number(h.academicYearBe) || activeAcademicYearBe,
              isHoliday: h.isHoliday !== false
            }))
        : fallback.holidays;

      const nextConfig: AcademicFiscalCalendarConfig = {
        rangeStartBe,
        futureYearsAhead,
        activeAcademicYearBe,
        activeSemester,
        activeFiscalYearBe,
        announcementDocNo: String(body.announcementDocNo || fallback.announcementDocNo).trim(),
        announcementTitle: String(body.announcementTitle || fallback.announcementTitle).trim(),
        announcementPreamble: String(body.announcementPreamble || fallback.announcementPreamble).trim(),
        directorName: String(body.directorName || fallback.directorName).trim(),
        directorPosition: String(body.directorPosition || fallback.directorPosition).trim(),
        terms,
        holidays,
        updatedAt: new Date().toISOString()
      };

      const saved = await dbSetSetting(ACADEMIC_CALENDAR_SETTING_KEY, nextConfig);

      await deps
        .addAuditLog({
          id: `log-cal-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'UPDATE_ACADEMIC_FISCAL_CALENDAR',
          target_type: 'CONFIG_UPDATE',
          target_id: ACADEMIC_CALENDAR_SETTING_KEY,
          details: {
            activeAcademicYearBe: saved.activeAcademicYearBe,
            activeSemester: saved.activeSemester,
            activeFiscalYearBe: saved.activeFiscalYearBe,
            termsCount: saved.terms.length,
            holidaysCount: saved.holidays.length
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      return res.json({
        success: true,
        message: 'บันทึกปฏิทินการศึกษา ปีงบประมาณ และกำหนดการเปิด-ปิดภาคเรียนลง PostgreSQL สำเร็จ',
        data: saved
      });
    } catch (err: any) {
      return handleRouteError(res, err, 'ไม่สามารถบันทึกปฏิทินการศึกษาและปีงบประมาณได้');
    }
  });

  // ===========================================================================
  // 2. Dynamic Organization & Department CRUD Endpoints
  // ===========================================================================
  router.post('/departments', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      }
      if (!isAdminOrHrUser(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Admin หรือเจ้าหน้าที่งานบุคลากร (HR) เท่านั้นที่สามารถเพิ่มกลุ่มงานหลักได้'
        });
      }

      const { code, name_th, name_en, description, head_title, color, icon, sort_order, leader_name, leader_position } =
        req.body || {};

      if (!name_th || !String(name_th).trim()) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อกลุ่มงานหลัก (ภาษาไทย)' });
      }

      const result = await dbCreateDepartment({
        code,
        name_th: String(name_th).trim(),
        name_en: name_en ? String(name_en).trim() : undefined,
        description: description ? String(description).trim() : undefined,
        head_title: head_title ? String(head_title).trim() : undefined,
        color: color ? String(color).trim() : undefined,
        icon: icon ? String(icon).trim() : undefined,
        sort_order: sort_order !== undefined ? Number(sort_order) : undefined,
        leader_name: leader_name ? String(leader_name).trim() : undefined,
        leader_position: leader_position ? String(leader_position).trim() : undefined,
        updated_by: caller.full_name
      });

      await deps
        .addAuditLog({
          id: `log-dept-create-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'CREATE_DEPARTMENT',
          target_type: 'CONFIG_UPDATE',
          target_id: result.department.id,
          details: {
            code: result.department.code,
            name_th: result.department.name_th,
            orgNodeId: result.orgNodeId
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      const allDepartments = await dbListDepartments();
      return res.status(201).json({
        success: true,
        message: `เพิ่มกลุ่มงานหลัก "${result.department.name_th}" ลงฐานข้อมูลสำเร็จ`,
        data: result.department,
        orgNodeId: result.orgNodeId,
        departments: allDepartments
      });
    } catch (err: any) {
      return handleRouteError(res, err, 'ไม่สามารถเพิ่มกลุ่มงานหลักได้');
    }
  });

  router.put('/departments/:id', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      }
      if (!isAdminOrHrUser(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Admin หรือเจ้าหน้าที่งานบุคลากร (HR) เท่านั้นที่สามารถแก้ไขกลุ่มงานหลักได้'
        });
      }

      const { code, name_th, name_en, description, head_title, color, icon, sort_order, leader_name, leader_position } =
        req.body || {};

      const updated = await dbUpdateDepartment(req.params.id, {
        code,
        name_th,
        name_en,
        description,
        head_title,
        color,
        icon,
        sort_order: sort_order !== undefined ? Number(sort_order) : undefined,
        leader_name,
        leader_position,
        updated_by: caller.full_name
      });

      if (!updated) {
        return res.status(404).json({ success: false, error: 'ไม่พบกลุ่มงานหลักที่ระบุ' });
      }

      await deps
        .addAuditLog({
          id: `log-dept-upd-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'UPDATE_DEPARTMENT',
          target_type: 'CONFIG_UPDATE',
          target_id: updated.id,
          details: { name_th: updated.name_th, code: updated.code },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      const allDepartments = await dbListDepartments();
      return res.json({
        success: true,
        message: `บันทึกการแก้ไขกลุ่มงาน "${updated.name_th}" สำเร็จ`,
        data: updated,
        departments: allDepartments
      });
    } catch (err: any) {
      return handleRouteError(res, err, 'ไม่สามารถแก้ไขข้อมูลกลุ่มงานได้');
    }
  });

  async function handleDissolveDepartment(req: Request, res: Response) {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      }
      if (!isAdminOrHrUser(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Admin หรือเจ้าหน้าที่งานบุคลากร (HR) เท่านั้นที่สามารถยุบ/ลบกลุ่มงานได้'
        });
      }

      const reassignToDeptId = String(
        req.body?.reassign_to_dept_id || req.query?.reassign_to_dept_id || ''
      ).trim();
      const reason = String(req.body?.reason || req.query?.reason || '').trim();

      const result = await dbDeleteOrDissolveDepartment({
        id: req.params.id,
        reassignToDeptId: reassignToDeptId || undefined,
        reason: reason || undefined,
        adminUserId: caller.id
      });

      await deps
        .addAuditLog({
          id: `log-dept-del-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'DISSOLVE_DEPARTMENT',
          target_type: 'MODULE_TRANSFER',
          target_id: result.deletedDepartment.id,
          details: {
            deleted_department: result.deletedDepartment.name_th,
            reassigned_to: result.reassignedTo.name_th,
            moved_modules: result.movedModulesCount,
            moved_subunits: result.movedSubUnitsCount,
            reason
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'WARNING',
          is_immutable: true,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      const allDepartments = await dbListDepartments();
      return res.json({
        success: true,
        message: `ยุบกลุ่มงาน "${result.deletedDepartment.name_th}" และโอนย้าย ${result.movedModulesCount} โมดูล / ${result.movedSubUnitsCount} งานย่อย ไปยัง "${result.reassignedTo.name_th}" สำเร็จ`,
        data: result,
        departments: allDepartments
      });
    } catch (err: any) {
      return handleRouteError(res, err, 'ไม่สามารถลบ/ยุบกลุ่มงานหลักได้');
    }
  }

  router.delete('/departments/:id', handleDissolveDepartment);
  router.post('/departments/:id/dissolve', handleDissolveDepartment);

  // Move a SUB_UNIT node directly across departments in Org Chart
  router.post('/org-chart/move-subunit', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
      }
      if (!isAdminOrHrUser(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์ไม่เพียงพอ: เฉพาะ Admin หรือเจ้าหน้าที่งานบุคลากร (HR) เท่านั้นที่สามารถย้ายงานย่อยข้ามกลุ่มงานได้'
        });
      }

      const { node_id, target_department_id, target_parent_id } = req.body || {};
      if (!node_id || !target_department_id) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุ node_id และ target_department_id'
        });
      }

      const pool = requirePgPool();
      const deptNodeRes = await pool.query(
        `SELECT id FROM org_chart_nodes WHERE department_id = $1 AND node_tier = 'DEPARTMENT' ORDER BY sort_order ASC LIMIT 1`,
        [target_department_id]
      );
      const resolvedParentId = target_parent_id || deptNodeRes.rows[0]?.id || `org-${target_department_id}`;
      const maxSortRes = await pool.query(
        `SELECT COALESCE(MAX(sort_order), 0)::int AS max_sort FROM org_chart_nodes WHERE parent_id = $1`,
        [resolvedParentId]
      );
      const nextSort = (maxSortRes.rows[0]?.max_sort || 0) + 1;

      const updatedRes = await pool.query(
        `UPDATE org_chart_nodes
         SET parent_id = $1,
             department_id = $2,
             sort_order = $3,
             updated_by = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND node_tier = 'SUB_UNIT'
         RETURNING *`,
        [resolvedParentId, target_department_id, nextSort, caller.full_name, node_id]
      );

      if (updatedRes.rows.length === 0) {
        return res.status(404).json({ success: false, error: 'ไม่พบกล่องงานย่อยที่ต้องการย้าย' });
      }

      return res.json({
        success: true,
        message: `ย้าย "${updatedRes.rows[0].title_th}" ข้ามกลุ่มงานเรียบร้อยแล้ว`,
        data: updatedRes.rows[0]
      });
    } catch (err: any) {
      return handleRouteError(res, err, 'ไม่สามารถย้ายงานย่อยข้ามกลุ่มงานได้');
    }
  });

  return router;
}
