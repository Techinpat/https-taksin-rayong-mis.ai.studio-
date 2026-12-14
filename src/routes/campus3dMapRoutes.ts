/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * TRCT 3D School Campus Map Backend Routes (PostgreSQL / Supabase system_settings)
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  DatabaseUnavailableError,
  type EnrichedUser,
  dbGetSetting,
  dbSetSetting
} from '../db/pgRepository.ts';
import type { SystemAuditLog } from '../types/schema.ts';
import {
  createDefaultCampusMapSchema,
  type CampusMapSchema
} from '../components/campus3d/campusMapData.ts';

export const CAMPUS_3D_MAP_SETTING_KEY = 'trct_campus_3d_map_v3_clean_trct';

export interface Campus3dMapRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
}

function canEditCampusMap(user: EnrichedUser | null): boolean {
  if (!user) return false;
  return ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF'].includes(
    user.role_code
  );
}

function normalizeSchema(raw: Partial<CampusMapSchema> | null | undefined): CampusMapSchema {
  const fallback = createDefaultCampusMapSchema();
  if (!raw || typeof raw !== 'object') return fallback;

  const buildings =
    Array.isArray(raw.buildings) && raw.buildings.length > 0 ? raw.buildings : fallback.buildings;
  const pins = Array.isArray(raw.pins) ? raw.pins : fallback.pins;

  return {
    schema_version: typeof raw.schema_version === 'string' ? raw.schema_version : fallback.schema_version,
    college_code: typeof raw.college_code === 'string' ? raw.college_code : fallback.college_code,
    college_name_th:
      typeof raw.college_name_th === 'string' ? raw.college_name_th : fallback.college_name_th,
    college_name_en:
      typeof raw.college_name_en === 'string' ? raw.college_name_en : fallback.college_name_en,
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : new Date().toISOString(),
    main_gate_position:
      Array.isArray(raw.main_gate_position) && raw.main_gate_position.length === 3
        ? (raw.main_gate_position as [number, number, number])
        : fallback.main_gate_position,
    buildings,
    pins
  };
}

export function createCampus3dMapRouter(deps: Campus3dMapRouterDeps): Router {
  const router = Router();

  router.get('/campus-3d-map', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งานแผนที่ 3 มิติ' });
    }
    try {
      const fallback = createDefaultCampusMapSchema();
      const saved = await dbGetSetting<Partial<CampusMapSchema>>(CAMPUS_3D_MAP_SETTING_KEY, fallback);
      const data = normalizeSchema(saved);
      return res.json({ success: true, data });
    } catch (err: any) {
      if (err instanceof DatabaseUnavailableError || err?.statusCode === 503) {
        return res.status(503).json({ success: false, error: err?.message || 'ฐานข้อมูลไม่พร้อมใช้งาน' });
      }
      console.error('[GET /api/campus-3d-map]', err);
      return res.status(500).json({ success: false, error: 'ไม่สามารถโหลดข้อมูลแผนที่ 3 มิติได้' });
    }
  });

  router.put('/campus-3d-map', async (req: Request, res: Response) => {
    const authUser = deps.getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
    }
    if (!canEditCampusMap(authUser)) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์ไม่เพียงพอ: การแก้ไขข้อมูลแผนที่ 3 มิติและปักหมุดอนุญาตเฉพาะผู้ดูแลและเจ้าหน้าที่เท่านั้น'
      });
    }

    try {
      const payload = req.body as Partial<CampusMapSchema> | null;
      if (!payload || !Array.isArray(payload.buildings) || payload.buildings.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'ข้อมูลโครงสร้างอาคาร (buildings) ไม่ถูกต้องหรือไม่ครบถ้วน'
        });
      }

      const normalized = normalizeSchema({
        ...payload,
        updated_at: new Date().toISOString()
      });

      await dbSetSetting(CAMPUS_3D_MAP_SETTING_KEY, normalized);

      await deps
        .addAuditLog({
          id: `audit-campus3d-${Date.now()}`,
          user_id: authUser.id,
          user_name: authUser.full_name,
          user_role: authUser.role_code,
          action: 'UPDATE_CAMPUS_3D_MAP',
          target_type: 'CONFIG_UPDATE',
          target_id: CAMPUS_3D_MAP_SETTING_KEY,
          details: {
            summary: `อัปเดตแผนที่วิทยาลัย 3 มิติ (${normalized.buildings.length} อาคาร, ${normalized.pins.length} หมุดจุดสนใจ)`,
            buildingsCount: normalized.buildings.length,
            pinsCount: normalized.pins.length
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      return res.json({ success: true, data: normalized });
    } catch (err: any) {
      if (err instanceof DatabaseUnavailableError || err?.statusCode === 503) {
        return res.status(503).json({ success: false, error: err?.message || 'ฐานข้อมูลไม่พร้อมใช้งาน' });
      }
      console.error('[PUT /api/campus-3d-map]', err);
      return res.status(500).json({ success: false, error: 'ไม่สามารถบันทึกข้อมูลแผนที่ 3 มิติได้' });
    }
  });

  return router;
}
