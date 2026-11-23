import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser,
} from '../db/pgRepository.ts';
import type { SystemAuditLog } from '../types/schema.ts';

export interface ExternalAppModuleItem {
  id: string;
  title: string;
  short_label: string;
  group_name: string;
  target_url: string;
  allowed_roles: string[];
  description?: string;
  is_system_default?: boolean;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export interface ExternalModulesRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
}

const EXTERNAL_MODULES_SETTING_KEY = 'trct_dynamic_external_modules_v1';

export const DEFAULT_CENTRAL_VEHICLE_URL =
  'https://script.google.com/macros/s/AKfycbzhRWc6EMT0o-cQRlJPVAW4isJwV0hP35e1FEpj6lS8Gntflu8bd3ohB5DVgkNzl5sn/exec';

export const DEFAULT_EXTERNAL_MODULES: ExternalAppModuleItem[] = [
  {
    id: 'central_vehicle_management',
    title: 'ระบบบริหารจัดการรถยนต์ส่วนกลาง (กลุ่มงานบริหารทรัพยากร)',
    short_label: 'ระบบบริหารจัดการรถยนต์ส่วนกลาง',
    group_name: 'กลุ่มงานบริหารทรัพยากร',
    target_url: DEFAULT_CENTRAL_VEHICLE_URL,
    allowed_roles: [
      'SUPER_ADMIN',
      'DEPUTY_ADMIN',
      'DEPARTMENT_ADMIN',
      'MODULE_LEAD',
      'STAFF',
      'TEACHER',
    ],
    description:
      'ระบบบริหารจัดการรถยนต์ส่วนกลาง ขออนุมัติใช้รถราชการ ตรวจสอบตารางเดินรถ และพิมพ์ใบขออนุญาตใช้รถยนต์ส่วนกลาง',
    is_system_default: true,
    created_by_name: 'ผู้ดูแลระบบสูงสุด (System Default)',
    created_at: '2025-05-01T08:00:00.000Z',
    updated_at: '2025-05-01T08:00:00.000Z',
  },
];

async function loadExternalModules(): Promise<ExternalAppModuleItem[]> {
  try {
    const raw = await dbGetSetting<ExternalAppModuleItem[] | string | null>(
      EXTERNAL_MODULES_SETTING_KEY,
      null
    );
    if (raw) {
      const parsed: ExternalAppModuleItem[] =
        typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hasDefault = parsed.some(
          (item: ExternalAppModuleItem) => item.id === 'central_vehicle_management'
        );
        if (!hasDefault) {
          const merged = [DEFAULT_EXTERNAL_MODULES[0], ...parsed];
          await dbSetSetting(EXTERNAL_MODULES_SETTING_KEY, merged);
          return merged;
        }
        return parsed;
      }
    }
  } catch (err) {
    console.error('[externalModulesRoutes] Failed to load external modules:', err);
  }
  await dbSetSetting(EXTERNAL_MODULES_SETTING_KEY, DEFAULT_EXTERNAL_MODULES).catch(
    () => {}
  );
  return DEFAULT_EXTERNAL_MODULES;
}

async function saveExternalModules(items: ExternalAppModuleItem[]): Promise<void> {
  await dbSetSetting(EXTERNAL_MODULES_SETTING_KEY, items);
}

function canManageExternalModules(user: EnrichedUser | null): boolean {
  if (!user) return false;
  return user.role_code === 'SUPER_ADMIN' || user.role_code === 'DEPUTY_ADMIN';
}

export function createExternalModulesRouter(deps: ExternalModulesRouterDeps) {
  const router = Router();

  // GET /api/external-modules
  router.get('/external-modules', async (_req: Request, res: Response) => {
    try {
      const modules = await loadExternalModules();
      return res.json({
        success: true,
        status: 'ok',
        modules,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถโหลดรายการระบบงานภายนอกได้',
      });
    }
  });

  // POST /api/external-modules
  router.post('/external-modules', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!canManageExternalModules(user)) {
        return res.status(403).json({
          success: false,
          error:
            'เฉพาะแอดมินหลัก (Super Admin) และแอดมินรอง (Deputy Admin) เท่านั้นที่สามารถเพิ่มหรือจัดการระบบงานภายนอกได้',
        });
      }

      const {
        title,
        short_label,
        group_name,
        target_url,
        allowed_roles,
        description,
      } = req.body || {};

      if (!title || !String(title).trim()) {
        return res
          .status(400)
          .json({ success: false, error: 'กรุณาระบุชื่อเมนูระบบงานภายนอก' });
      }
      if (!group_name || !String(group_name).trim()) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาเลือกกลุ่มงานที่ต้องการให้แสดงใน Sidebar',
        });
      }
      if (!target_url || !String(target_url).trim()) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุลิงก์ URL ของระบบงานภายนอก',
        });
      }

      const cleanUrl = String(target_url).trim();
      if (!/^https?:\/\//i.test(cleanUrl)) {
        return res.status(400).json({
          success: false,
          error: 'ลิงก์ URL ต้องขึ้นต้นด้วย https:// หรือ http://',
        });
      }

      const rolesArray: string[] =
        Array.isArray(allowed_roles) && allowed_roles.length > 0
          ? allowed_roles.map((r) => String(r).trim()).filter(Boolean)
          : ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN', 'STAFF', 'TEACHER'];

      const modules = await loadExternalModules();
      const now = new Date().toISOString();
      const cleanTitle = String(title).trim();
      const cleanShortLabel =
        short_label && String(short_label).trim()
          ? String(short_label).trim()
          : cleanTitle;

      const newItem: ExternalAppModuleItem = {
        id: `ext_mod_${Date.now()}`,
        title: cleanTitle,
        short_label: cleanShortLabel,
        group_name: String(group_name).trim(),
        target_url: cleanUrl,
        allowed_roles: Array.from(new Set(['SUPER_ADMIN', ...rolesArray])),
        description: description ? String(description).trim() : '',
        is_system_default: false,
        created_by_name: user?.full_name || user?.username || 'ผู้ดูแลระบบ',
        created_at: now,
        updated_at: now,
      };

      const updated = [...modules, newItem];
      await saveExternalModules(updated);

      await deps
        .addAuditLog({
          id: `log-ext-create-${Date.now()}`,
          user_id: user?.id || 'usr-admin',
          user_name: user?.full_name || 'ผู้ดูแลระบบ',
          user_role: user?.role_code || 'SUPER_ADMIN',
          action: 'CREATE_EXTERNAL_MODULE',
          target_type: 'CONFIG_UPDATE',
          target_id: newItem.id,
          details: {
            module_id: newItem.id,
            title: newItem.title,
            group_name: newItem.group_name,
            target_url: newItem.target_url,
            allowed_roles: newItem.allowed_roles,
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: now,
        })
        .catch(() => {});

      return res.json({
        success: true,
        status: 'ok',
        module: newItem,
        modules: updated,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถบันทึกข้อมูลระบบงานภายนอกได้',
      });
    }
  });

  // PUT /api/external-modules/:id
  router.put('/external-modules/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!canManageExternalModules(user)) {
        return res.status(403).json({
          success: false,
          error:
            'เฉพาะแอดมินหลักและแอดมินรองเท่านั้นที่สามารถแก้ไขระบบงานภายนอกได้',
        });
      }

      const targetId = String(req.params.id || '').trim();
      const modules = await loadExternalModules();
      const idx = modules.findIndex((m) => m.id === targetId);
      if (idx === -1) {
        return res
          .status(404)
          .json({ success: false, error: 'ไม่พบระบบงานภายนอกที่ต้องการแก้ไข' });
      }

      const existing = modules[idx];
      const {
        title,
        short_label,
        group_name,
        target_url,
        allowed_roles,
        description,
      } = req.body || {};

      const cleanTitle =
        title && String(title).trim() ? String(title).trim() : existing.title;
      const cleanShort =
        short_label && String(short_label).trim()
          ? String(short_label).trim()
          : cleanTitle;
      const cleanGroup =
        group_name && String(group_name).trim()
          ? String(group_name).trim()
          : existing.group_name;
      const cleanUrl =
        target_url && String(target_url).trim()
          ? String(target_url).trim()
          : existing.target_url;

      if (!/^https?:\/\//i.test(cleanUrl)) {
        return res.status(400).json({
          success: false,
          error: 'ลิงก์ URL ต้องขึ้นต้นด้วย https:// หรือ http://',
        });
      }

      const rolesArray: string[] =
        Array.isArray(allowed_roles) && allowed_roles.length > 0
          ? allowed_roles.map((r) => String(r).trim()).filter(Boolean)
          : existing.allowed_roles;

      const now = new Date().toISOString();
      const updatedItem: ExternalAppModuleItem = {
        ...existing,
        title: cleanTitle,
        short_label: cleanShort,
        group_name: cleanGroup,
        target_url: cleanUrl,
        allowed_roles: Array.from(new Set(['SUPER_ADMIN', ...rolesArray])),
        description:
          description !== undefined
            ? String(description).trim()
            : existing.description,
        updated_at: now,
      };

      const updatedList = [...modules];
      updatedList[idx] = updatedItem;
      await saveExternalModules(updatedList);

      await deps
        .addAuditLog({
          id: `log-ext-update-${Date.now()}`,
          user_id: user?.id || 'usr-admin',
          user_name: user?.full_name || 'ผู้ดูแลระบบ',
          user_role: user?.role_code || 'SUPER_ADMIN',
          action: 'UPDATE_EXTERNAL_MODULE',
          target_type: 'CONFIG_UPDATE',
          target_id: updatedItem.id,
          details: {
            module_id: updatedItem.id,
            title: updatedItem.title,
            group_name: updatedItem.group_name,
            target_url: updatedItem.target_url,
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: now,
        })
        .catch(() => {});

      return res.json({
        success: true,
        status: 'ok',
        module: updatedItem,
        modules: updatedList,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถอัปเดตข้อมูลระบบงานภายนอกได้',
      });
    }
  });

  // DELETE /api/external-modules/:id
  router.delete('/external-modules/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!canManageExternalModules(user)) {
        return res.status(403).json({
          success: false,
          error:
            'เฉพาะแอดมินหลักและแอดมินรองเท่านั้นที่สามารถลบระบบงานภายนอกได้',
        });
      }

      const targetId = String(req.params.id || '').trim();
      if (targetId === 'central_vehicle_management') {
        return res.status(400).json({
          success: false,
          error:
            'ไม่สามารถลบระบบบริหารจัดการรถยนต์ส่วนกลาง (ระบบมาตรฐานหลักของวิทยาลัยฯ) ได้ แต่สามารถแก้ไขลิงก์หรือสิทธิ์ได้',
        });
      }

      const modules = await loadExternalModules();
      const filtered = modules.filter((m) => m.id !== targetId);
      await saveExternalModules(filtered);

      await deps
        .addAuditLog({
          id: `log-ext-del-${Date.now()}`,
          user_id: user?.id || 'usr-admin',
          user_name: user?.full_name || 'ผู้ดูแลระบบ',
          user_role: user?.role_code || 'SUPER_ADMIN',
          action: 'DELETE_EXTERNAL_MODULE',
          target_type: 'CONFIG_UPDATE',
          target_id: targetId,
          details: { deleted_module_id: targetId },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: new Date().toISOString(),
        })
        .catch(() => {});

      return res.json({
        success: true,
        status: 'ok',
        modules: filtered,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถลบระบบงานภายนอกได้',
      });
    }
  });

  return router;
}
