/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: คู่มือการใช้งานระบบ (Help Center) — วิดีโอสอนการใช้งาน (YouTube / Google Drive)
 * บันทึกข้อมูลถาวรใน PostgreSQL ผ่าน dbGetSetting / dbSetSetting
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog } from '../types/schema.ts';

export interface HelpCenterRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
}

export type HelpRoleGroup =
  | 'ADMIN_EXEC'
  | 'TEACHER_LEAD'
  | 'STAFF_5DEPTS'
  | 'STUDENT'
  | 'PARENT'
  | 'ALL';

export type VideoSourceType = 'YOUTUBE' | 'GOOGLE_DRIVE' | 'NONE';

export interface HelpVideoTutorial {
  id: string;
  role_group: HelpRoleGroup;
  role_group_label: string;
  module_name: string;
  title: string;
  description: string;
  duration_label: string;
  source_type: VideoSourceType;
  raw_url: string;
  embed_url: string;
  updated_by: string;
  updated_at: string;
}

const KEY_HELP_VIDEOS = 'help_center_video_tutorials_v1';

const ROLE_GROUP_LABELS: Record<HelpRoleGroup, string> = {
  ADMIN_EXEC: 'ผู้บริหารและแอดมิน',
  TEACHER_LEAD: 'ครูผู้สอนและหัวหน้างาน',
  STAFF_5DEPTS: 'เจ้าหน้าที่ 5 กลุ่มงาน',
  STUDENT: 'นักเรียน/นักศึกษา',
  PARENT: 'ผู้ปกครอง',
  ALL: 'ทุกบทบาทผู้ใช้งาน'
};

export function parseTutorialVideoUrl(rawInput: string): {
  source_type: VideoSourceType;
  raw_url: string;
  embed_url: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { source_type: 'NONE', raw_url: '', embed_url: '' };
  }

  // YouTube formats: watch?v=, youtu.be/, embed/, shorts/
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i
  );
  if (ytMatch && ytMatch[1]) {
    return {
      source_type: 'YOUTUBE',
      raw_url: trimmed,
      embed_url: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`
    };
  }

  // Google Drive formats: /file/d/{id}/view, /file/d/{id}/preview, open?id={id}
  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/i);
  if (driveFileMatch && driveFileMatch[1]) {
    return {
      source_type: 'GOOGLE_DRIVE',
      raw_url: trimmed,
      embed_url: `https://drive.google.com/file/d/${driveFileMatch[1]}/preview`
    };
  }

  const driveOpenMatch = trimmed.match(/drive\.google\.com\/(?:open|uc)\?[^#]*id=([A-Za-z0-9_-]{10,})/i);
  if (driveOpenMatch && driveOpenMatch[1]) {
    return {
      source_type: 'GOOGLE_DRIVE',
      raw_url: trimmed,
      embed_url: `https://drive.google.com/file/d/${driveOpenMatch[1]}/preview`
    };
  }

  return { source_type: 'NONE', raw_url: trimmed, embed_url: '' };
}

const DEFAULT_HELP_VIDEOS: HelpVideoTutorial[] = [
  {
    id: 'vid-edusmart-01',
    role_group: 'TEACHER_LEAD',
    role_group_label: ROLE_GROUP_LABELS.TEACHER_LEAD,
    module_name: 'TRCT EduSmart',
    title: 'วิธีเช็คอินสอน 2 สเต็ปด้วย GPS และบันทึกแผนการสอน 3 ตอน',
    description:
      'แนะนำขั้นตอนเปิดพิกัด GPS ในห้องเรียน ยืนยันตัวตนผู้สอน และบันทึกแผนการสอนครบ 3 ตอนผ่านคอมพิวเตอร์และมือถือ',
    duration_label: '05:40 นาที',
    source_type: 'NONE',
    raw_url: '',
    embed_url: '',
    updated_by: 'ศูนย์เทคโนโลยีสารสนเทศวิทยาลัยฯ',
    updated_at: '2026-11-15T08:00:00.000Z'
  },
  {
    id: 'vid-library-02',
    role_group: 'STAFF_5DEPTS',
    role_group_label: ROLE_GROUP_LABELS.STAFF_5DEPTS,
    module_name: 'TRCT Smart Library',
    title: 'การยืม-คืนหนังสือห้องสมุดด้วยเครื่องสแกนบาร์โค้ดและหน้าจอ Kiosk',
    description:
      'สาธิตการสแกนบัตรสมาชิกนักศึกษา สแกนรหัสบาร์โค้ดหนังสือ การต่ออายุหนังสือ และการตรวจสอบยอดค้างส่งอัตโนมัติ',
    duration_label: '06:15 นาที',
    source_type: 'NONE',
    raw_url: '',
    embed_url: '',
    updated_by: 'งานวิทยบริการและห้องสมุด',
    updated_at: '2026-11-15T08:05:00.000Z'
  },
  {
    id: 'vid-resource-03',
    role_group: 'STAFF_5DEPTS',
    role_group_label: ROLE_GROUP_LABELS.STAFF_5DEPTS,
    module_name: 'กลุ่มงานบริหารทรัพยากร',
    title: 'การจองห้องประชุม จองยานพาหนะส่วนกลาง และแจ้งซ่อมออนไลน์',
    description:
      'ขั้นตอนตรวจปฏิทินห้องประชุมว่าง จองรถตู้พร้อมพนักงานขับรถ และส่งใบแจ้งซ่อมอาคารสถานที่พร้อมแนบรูปภาพจุดชำรุด',
    duration_label: '07:20 นาที',
    source_type: 'NONE',
    raw_url: '',
    embed_url: '',
    updated_by: 'กลุ่มงานบริหารทรัพยากร',
    updated_at: '2026-11-15T08:10:00.000Z'
  },
  {
    id: 'vid-std02-04',
    role_group: 'ADMIN_EXEC',
    role_group_label: ROLE_GROUP_LABELS.ADMIN_EXEC,
    module_name: 'STD02 Sync & Planning',
    title: 'การซิงค์ฐานข้อมูล ศธ.02 การส่งโครงการ และการอนุมัติงบประมาณ',
    description:
      'แนวทางดึงข้อมูลนักเรียน 10 สาขาวิชาจากระบบ ศธ.02 การส่งข้อเสนอโครงการตามแผนยุทธศาสตร์ และตรวจสอบตัวชี้วัด QA',
    duration_label: '08:05 นาที',
    source_type: 'NONE',
    raw_url: '',
    embed_url: '',
    updated_by: 'กลุ่มงานแผนงานและงานทะเบียน',
    updated_at: '2026-11-15T08:15:00.000Z'
  },
  {
    id: 'vid-student-parent-05',
    role_group: 'STUDENT',
    role_group_label: ROLE_GROUP_LABELS.STUDENT,
    module_name: 'Student & Parent Portal',
    title: 'คู่มือการใช้งานบัตรนักศึกษาดิจิทัล การค้นหาหนังสือ OPAC และการติดตามบุตรหลาน',
    description:
      'สำหรับนักเรียนและผู้ปกครองในการดูตารางเรียน ตรวจเวลาเข้า-ออกสถานศึกษา ยืมหนังสือห้องสมุด และกดแจ้งเหตุฉุกเฉิน SOS',
    duration_label: '04:50 นาที',
    source_type: 'NONE',
    raw_url: '',
    embed_url: '',
    updated_by: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    updated_at: '2026-11-15T08:20:00.000Z'
  }
];

function isHelpVideoAdmin(user: EnrichedUser | null): boolean {
  if (!user || user.login_mode === 'EXTERNAL_GUEST') return false;
  return ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(user.role_code);
}

async function getHelpVideos(): Promise<HelpVideoTutorial[]> {
  const stored = await dbGetSetting<HelpVideoTutorial[] | null>(KEY_HELP_VIDEOS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_HELP_VIDEOS, DEFAULT_HELP_VIDEOS);
  return DEFAULT_HELP_VIDEOS;
}

export function createHelpCenterRouter(deps: HelpCenterRouterDeps): Router {
  const router = Router();

  router.get('/help-center/videos', async (_req: Request, res: Response) => {
    try {
      const videos = await getHelpVideos();
      res.json({ success: true, data: videos });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการวิดีโอสอนการใช้งานได้'
      });
    }
  });

  router.post('/help-center/videos', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isHelpVideoAdmin(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะผู้ดูแลระบบหรือหัวหน้ากลุ่มงานเท่านั้นที่สามารถเพิ่มวิดีโอสอนการใช้งานได้'
        });
        return;
      }

      const roleRaw = String(req.body?.role_group || 'ALL').toUpperCase() as HelpRoleGroup;
      const role_group: HelpRoleGroup = ROLE_GROUP_LABELS[roleRaw] ? roleRaw : 'ALL';
      const module_name = String(req.body?.module_name || '').trim() || 'ระบบงานวิทยาลัยฯ';
      const title = String(req.body?.title || '').trim();
      const description = String(req.body?.description || '').trim();
      const duration_label = String(req.body?.duration_label || '').trim() || 'วิดีโอแนะนำการใช้งาน';
      const rawUrlInput = String(req.body?.raw_url || '').trim();

      if (!title) {
        res.status(400).json({ success: false, error: 'กรุณาระบุชื่อวิดีโอสอนการใช้งาน' });
        return;
      }

      const parsed = parseTutorialVideoUrl(rawUrlInput);
      if (rawUrlInput && parsed.source_type === 'NONE') {
        res.status(400).json({
          success: false,
          error: 'กรุณาวางลิงก์จาก YouTube หรือ Google Drive ที่ถูกต้อง'
        });
        return;
      }

      const list = await getHelpVideos();
      const now = new Date().toISOString();
      const newVideo: HelpVideoTutorial = {
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role_group,
        role_group_label: ROLE_GROUP_LABELS[role_group],
        module_name,
        title,
        description: description || 'วิดีโอสาธิตขั้นตอนการใช้งานระบบสำหรับบุคลากรและผู้เรียน',
        duration_label,
        source_type: parsed.source_type,
        raw_url: parsed.raw_url,
        embed_url: parsed.embed_url,
        updated_by: user.full_name,
        updated_at: now
      };

      const nextList = [newVideo, ...list];
      await dbSetSetting(KEY_HELP_VIDEOS, nextList);

      await deps.addAuditLog({
        id: `aud-help-vid-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'CREATE_HELP_VIDEO',
        target_type: 'DATA_RECORD',
        target_id: newVideo.id,
        details: {
          message: `เพิ่มวิดีโอคู่มือการใช้งาน: ${newVideo.title}`,
          source_type: newVideo.source_type,
          module_name: newVideo.module_name
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-HELP-CENTER'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.status(201).json({ success: true, data: newVideo });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกวิดีโอสอนการใช้งานได้'
      });
    }
  });

  router.patch('/help-center/videos/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isHelpVideoAdmin(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะผู้ดูแลระบบหรือหัวหน้ากลุ่มงานเท่านั้นที่สามารถแก้ไขลิงก์วิดีโอได้'
        });
        return;
      }

      const id = String(req.params.id || '');
      const list = await getHelpVideos();
      const idx = list.findIndex((v) => v.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบรายการวิดีโอที่ต้องการแก้ไข' });
        return;
      }

      const rawUrlInput = String(req.body?.raw_url ?? list[idx].raw_url).trim();
      const parsed = parseTutorialVideoUrl(rawUrlInput);
      if (rawUrlInput && parsed.source_type === 'NONE') {
        res.status(400).json({
          success: false,
          error: 'กรุณาวางลิงก์จาก YouTube (youtube.com / youtu.be) หรือ Google Drive (drive.google.com/file/d/...)'
        });
        return;
      }

      const now = new Date().toISOString();
      const updated: HelpVideoTutorial = {
        ...list[idx],
        title: String(req.body?.title || list[idx].title).trim(),
        description: String(req.body?.description ?? list[idx].description).trim(),
        duration_label: String(req.body?.duration_label || list[idx].duration_label).trim(),
        source_type: parsed.source_type,
        raw_url: parsed.raw_url,
        embed_url: parsed.embed_url,
        updated_by: user.full_name,
        updated_at: now
      };

      list[idx] = updated;
      await dbSetSetting(KEY_HELP_VIDEOS, list);

      await deps.addAuditLog({
        id: `aud-help-vid-upd-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'UPDATE_HELP_VIDEO',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `อัปเดตลิงก์วิดีโอคู่มือ: ${updated.title}`,
          source_type: updated.source_type
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-HELP-CENTER'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตลิงก์วิดีโอได้'
      });
    }
  });

  router.delete('/help-center/videos/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isHelpVideoAdmin(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะผู้ดูแลระบบหรือหัวหน้ากลุ่มงานเท่านั้นที่สามารถลบวิดีโอได้'
        });
        return;
      }

      const id = String(req.params.id || '');
      const list = await getHelpVideos();
      const target = list.find((v) => v.id === id);
      if (!target) {
        res.status(404).json({ success: false, error: 'ไม่พบรายการวิดีโอที่ต้องการลบ' });
        return;
      }

      await dbSetSetting(
        KEY_HELP_VIDEOS,
        list.filter((v) => v.id !== id)
      );

      await deps.addAuditLog({
        id: `aud-help-vid-del-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'DELETE_HELP_VIDEO',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: { message: `ลบวิดีโอคู่มือการใช้งาน: ${target.title}` },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-HELP-CENTER'),
        severity: 'WARNING',
        is_immutable: true,
        created_at: new Date().toISOString()
      });

      res.json({ success: true });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถลบวิดีโอได้'
      });
    }
  });

  return router;
}
