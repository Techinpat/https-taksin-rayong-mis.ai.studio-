/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: ระบบบริหารจัดการเวรและออกคำสั่งอัตโนมัติ (Duty & Roster System)
 * 1. ตารางเวรปฏิบัติหน้าที่ (เวรพูดหน้าเสาธง, เวรตรวจตอนเช้าตามจุดต่างๆ, เวรรักษาการณ์วันหยุด)
 * 2. ระบบเช็คอินและส่งรูปรายงานผลเวร (Duty Check-in + GPS + Photo + Daily Incident Report)
 * 3. แดชบอร์ดสถิติการปฏิบัติหน้าที่เวร (รายวัน / รายสัปดาห์ / รายเดือน / รายไตรมาส / รายปี)
 * 4. ระบบสร้างคำสั่งเวรอัตโนมัติ (Auto-Order Generator) + บันทึกเทมเพลตคำสั่ง/บันทึกข้อความ A4
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  dbListUsers,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface DutyRosterRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

export type DutyType =
  | 'FLAGPOLE_SPEECH'
  | 'MORNING_GATE'
  | 'MORNING_WORKSHOP'
  | 'MORNING_BUILDING'
  | 'HOLIDAY_SECURITY';

export type DutyStatus = 'SCHEDULED' | 'CHECKED_IN' | 'ABSENT' | 'EXCUSED';
export type IncidentLevel = 'NORMAL' | 'ATTENTION' | 'URGENT';
export type OrderTemplateType = 'OFFICIAL_ORDER' | 'OFFICIAL_MEMO';

export interface DutyRosterEntry {
  id: string;
  duty_date: string; // YYYY-MM-DD
  duty_type: DutyType;
  duty_type_label: string;
  checkpoint_name: string;
  time_slot: string;
  staff_id: string;
  staff_name: string;
  staff_position: string;
  department_name: string;
  order_no?: string | null;
  status: DutyStatus;
  checkin_at?: string | null;
  gps_lat?: number | null;
  gps_lng?: number | null;
  gps_accuracy_m?: number | null;
  gps_location_label?: string | null;
  photo_data_url?: string | null;
  incident_report?: string | null;
  incident_level: IncidentLevel;
  created_at: string;
  updated_at: string;
}

export interface DutyOrderAssignmentSnapshot {
  duty_date: string;
  duty_type: DutyType;
  duty_type_label: string;
  checkpoint_name: string;
  time_slot: string;
  staff_name: string;
  staff_position: string;
}

export interface DutyOrderRecord {
  id: string;
  doc_template: OrderTemplateType;
  order_number: string;
  order_title: string;
  start_date: string;
  end_date: string;
  duty_types: DutyType[];
  staff_names: string[];
  total_assignments: number;
  director_name: string;
  director_title: string;
  issuing_unit: string;
  assignments_snapshot: DutyOrderAssignmentSnapshot[];
  created_by: string;
  created_at: string;
}

const KEY_DUTY_ENTRIES = 'duty_roster_entries_v1';
const KEY_DUTY_ORDERS = 'duty_auto_orders_v1';

export const DUTY_TYPE_CONFIG: Record<
  DutyType,
  { label: string; checkpoint: string; time_slot: string; weekendOnly?: boolean; weekdayOnly?: boolean }
> = {
  FLAGPOLE_SPEECH: {
    label: 'เวรพูดหน้าเสาธง',
    checkpoint: 'ลานหน้าเสาธง วิทยาลัยฯ',
    time_slot: '07:45 – 08:15 น.',
    weekdayOnly: true
  },
  MORNING_GATE: {
    label: 'เวรตรวจตอนเช้า (ประตูหน้า)',
    checkpoint: 'ประตูหน้าวิทยาลัยฯ',
    time_slot: '07:00 – 08:00 น.',
    weekdayOnly: true
  },
  MORNING_WORKSHOP: {
    label: 'เวรตรวจตอนเช้า (โรงฝึกงาน)',
    checkpoint: 'อาคารโรงฝึกงานช่างอุตสาหกรรม',
    time_slot: '07:00 – 08:00 น.',
    weekdayOnly: true
  },
  MORNING_BUILDING: {
    label: 'เวรตรวจตอนเช้า (อาคารเรียน)',
    checkpoint: 'อาคารเรียน 1–3 และทางเดินกลาง',
    time_slot: '07:00 – 08:00 น.',
    weekdayOnly: true
  },
  HOLIDAY_SECURITY: {
    label: 'เวรรักษาการณ์วันหยุด',
    checkpoint: 'ป้อมยามและตรวจรอบบริเวณวิทยาลัยฯ',
    time_slot: '08:00 – 16:30 น.',
    weekendOnly: true
  }
};

function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, days: number): string {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return formatIsoDate(next);
}

function buildDefaultDutyEntries(): DutyRosterEntry[] {
  const today = new Date();
  const todayStr = formatIsoDate(today);
  const nowIso = today.toISOString();

  const staffSeed = [
    {
      id: 'staff-duty-01',
      name: 'นายกิตติพงษ์ ช่างยนต์',
      position: 'ครูชำนาญการ สาขาช่างยนต์',
      dept: 'กลุ่มงานวิชาการ'
    },
    {
      id: 'staff-duty-02',
      name: 'นางสาวสุภาวดี ใจดี',
      position: 'ครูผู้สอน สาขาการบัญชี',
      dept: 'กลุ่มงานวิชาการ'
    },
    {
      id: 'staff-duty-03',
      name: 'นายสมชาย รักงาน',
      position: 'เจ้าพนักงานธุรการปฏิบัติงาน',
      dept: 'กลุ่มงานบริหารทรัพยากร'
    },
    {
      id: 'staff-duty-04',
      name: 'นายธนวัฒน์ พัฒนกิจ',
      position: 'ครูผู้ช่วย งานปกครองและกิจการนักเรียน',
      dept: 'กลุ่มงานพัฒนานักเรียน นักศึกษา'
    },
    {
      id: 'staff-duty-05',
      name: 'นางสาวพิมพ์ชนก แผนงาน',
      position: 'นักวิเคราะห์นโยบายและแผน',
      dept: 'กลุ่มงานแผนงานและงบประมาณ'
    },
    {
      id: 'staff-duty-06',
      name: 'นายวิชัย ช่างไฟฟ้า',
      position: 'ครูผู้สอน สาขาไฟฟ้ากำลัง',
      dept: 'กลุ่มงานวิชาการ'
    }
  ];

  const entries: DutyRosterEntry[] = [
    // Today (Day 0) — mixed Checked-in & Scheduled so user can test Duty Check-in immediately!
    {
      id: 'duty-today-01',
      duty_date: todayStr,
      duty_type: 'MORNING_GATE',
      duty_type_label: DUTY_TYPE_CONFIG.MORNING_GATE.label,
      checkpoint_name: DUTY_TYPE_CONFIG.MORNING_GATE.checkpoint,
      time_slot: DUTY_TYPE_CONFIG.MORNING_GATE.time_slot,
      staff_id: staffSeed[3].id,
      staff_name: staffSeed[3].name,
      staff_position: staffSeed[3].position,
      department_name: staffSeed[3].dept,
      order_no: 'คำสั่ง วอท.ตากสินระยอง ที่ 118/2569',
      status: 'CHECKED_IN',
      checkin_at: `${todayStr}T07:12:00.000Z`,
      gps_lat: 12.68341,
      gps_lng: 101.28152,
      gps_accuracy_m: 14,
      gps_location_label: 'ประตูหน้า วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      photo_data_url: null,
      incident_report: 'ตรวจระเบียบการแต่งกายและจราจรหน้าประตูวิทยาลัยฯ นักศึกษาสวมหมวกนิรภัยครบถ้วน เหตุการณ์ปกติ',
      incident_level: 'NORMAL',
      created_at: nowIso,
      updated_at: nowIso
    },
    {
      id: 'duty-today-02',
      duty_date: todayStr,
      duty_type: 'FLAGPOLE_SPEECH',
      duty_type_label: DUTY_TYPE_CONFIG.FLAGPOLE_SPEECH.label,
      checkpoint_name: DUTY_TYPE_CONFIG.FLAGPOLE_SPEECH.checkpoint,
      time_slot: DUTY_TYPE_CONFIG.FLAGPOLE_SPEECH.time_slot,
      staff_id: staffSeed[1].id,
      staff_name: staffSeed[1].name,
      staff_position: staffSeed[1].position,
      department_name: staffSeed[1].dept,
      order_no: 'คำสั่ง วอท.ตากสินระยอง ที่ 118/2569',
      status: 'SCHEDULED',
      checkin_at: null,
      gps_lat: null,
      gps_lng: null,
      gps_accuracy_m: null,
      gps_location_label: null,
      photo_data_url: null,
      incident_report: null,
      incident_level: 'NORMAL',
      created_at: nowIso,
      updated_at: nowIso
    },
    {
      id: 'duty-today-03',
      duty_date: todayStr,
      duty_type: 'MORNING_WORKSHOP',
      duty_type_label: DUTY_TYPE_CONFIG.MORNING_WORKSHOP.label,
      checkpoint_name: DUTY_TYPE_CONFIG.MORNING_WORKSHOP.checkpoint,
      time_slot: DUTY_TYPE_CONFIG.MORNING_WORKSHOP.time_slot,
      staff_id: staffSeed[0].id,
      staff_name: staffSeed[0].name,
      staff_position: staffSeed[0].position,
      department_name: staffSeed[0].dept,
      order_no: 'คำสั่ง วอท.ตากสินระยอง ที่ 118/2569',
      status: 'SCHEDULED',
      checkin_at: null,
      gps_lat: null,
      gps_lng: null,
      gps_accuracy_m: null,
      gps_location_label: null,
      photo_data_url: null,
      incident_report: null,
      incident_level: 'NORMAL',
      created_at: nowIso,
      updated_at: nowIso
    },
    {
      id: 'duty-today-04',
      duty_date: todayStr,
      duty_type: 'MORNING_BUILDING',
      duty_type_label: DUTY_TYPE_CONFIG.MORNING_BUILDING.label,
      checkpoint_name: DUTY_TYPE_CONFIG.MORNING_BUILDING.checkpoint,
      time_slot: DUTY_TYPE_CONFIG.MORNING_BUILDING.time_slot,
      staff_id: staffSeed[4].id,
      staff_name: staffSeed[4].name,
      staff_position: staffSeed[4].position,
      department_name: staffSeed[4].dept,
      order_no: 'คำสั่ง วอท.ตากสินระยอง ที่ 118/2569',
      status: 'CHECKED_IN',
      checkin_at: `${todayStr}T07:19:00.000Z`,
      gps_lat: 12.68365,
      gps_lng: 101.28188,
      gps_accuracy_m: 18,
      gps_location_label: 'อาคารเรียน 2 ชั้น 1 วิทยาลัยฯ',
      photo_data_url: null,
      incident_report: 'ตรวจความเรียบร้อยห้องเรียนและเปิดระบบไฟฟ้าแสงสว่างครบทุกชั้น เหตุการณ์ปกติ',
      incident_level: 'NORMAL',
      created_at: nowIso,
      updated_at: nowIso
    }
  ];

  // Historical records across this week, this month, this quarter, and this year for rich Analytics
  const historicalOffsets: {
    daysAgo: number;
    type: DutyType;
    staffIdx: number;
    status: DutyStatus;
    note: string;
  }[] = [
    { daysAgo: 1, type: 'FLAGPOLE_SPEECH', staffIdx: 0, status: 'CHECKED_IN', note: 'ให้โอวาทเรื่องความปลอดภัยในการฝึกปฏิบัติงาน' },
    { daysAgo: 1, type: 'MORNING_GATE', staffIdx: 1, status: 'CHECKED_IN', note: 'ดูแลการจราจรหน้าประตู เหตุการณ์ปกติ' },
    { daysAgo: 1, type: 'MORNING_WORKSHOP', staffIdx: 5, status: 'ABSENT', note: 'ไม่พบการเช็คอินปฏิบัติหน้าที่ตามกำหนด' },
    { daysAgo: 2, type: 'MORNING_BUILDING', staffIdx: 2, status: 'CHECKED_IN', note: 'ตรวจความเรียบร้อยอาคารเรียน 1–3 ปกติ' },
    { daysAgo: 2, type: 'FLAGPOLE_SPEECH', staffIdx: 3, status: 'CHECKED_IN', note: 'แจ้งข่าวกิจกรรม อวท. หน้าเสาธง' },
    { daysAgo: 3, type: 'HOLIDAY_SECURITY', staffIdx: 2, status: 'CHECKED_IN', note: 'ตรวจเวรรักษาการณ์วันหยุดรอบเช้า-บ่าย ประตูรั้วล็อกเรียบร้อย' },
    { daysAgo: 4, type: 'HOLIDAY_SECURITY', staffIdx: 5, status: 'CHECKED_IN', note: 'ตรวจระบบไฟฟ้าและอาคารโรงฝึกงานวันหยุด เหตุการณ์ปกติ' },
    { daysAgo: 5, type: 'MORNING_GATE', staffIdx: 4, status: 'ABSENT', note: 'ไม่ได้บันทึกการเช็คอินปฏิบัติหน้าที่' },
    { daysAgo: 6, type: 'MORNING_WORKSHOP', staffIdx: 0, status: 'CHECKED_IN', note: 'ตรวจอุปกรณ์เซฟตี้โรงฝึกงานครบถ้วน' },
    { daysAgo: 10, type: 'FLAGPOLE_SPEECH', staffIdx: 4, status: 'CHECKED_IN', note: 'ประชาสัมพันธ์ตารางสอบกลางภาค' },
    { daysAgo: 12, type: 'MORNING_GATE', staffIdx: 2, status: 'CHECKED_IN', note: 'ดูแลความเรียบร้อยหน้าประตู เหตุการณ์ปกติ' },
    { daysAgo: 15, type: 'MORNING_BUILDING', staffIdx: 1, status: 'EXCUSED', note: 'ไปราชการอบรม อบจ.ระยอง (มีคำสั่งมอบหมายแทน)' },
    { daysAgo: 22, type: 'HOLIDAY_SECURITY', staffIdx: 3, status: 'CHECKED_IN', note: 'ตรวจเวรรักษาการณ์วันหยุด เหตุการณ์ปกติ' },
    { daysAgo: 45, type: 'MORNING_GATE', staffIdx: 0, status: 'CHECKED_IN', note: 'ตรวจเวรตอนเช้าประตูหน้า เรียบร้อย' },
    { daysAgo: 52, type: 'MORNING_WORKSHOP', staffIdx: 5, status: 'ABSENT', note: 'ขาดปฏิบัติหน้าที่เวรตรวจโรงฝึกงาน' },
    { daysAgo: 78, type: 'FLAGPOLE_SPEECH', staffIdx: 1, status: 'CHECKED_IN', note: 'อบรมคุณธรรมจริยธรรมหน้าเสาธง' },
    { daysAgo: 125, type: 'HOLIDAY_SECURITY', staffIdx: 2, status: 'CHECKED_IN', note: 'อยู่เวรรักษาการณ์วันหยุดราชการ เหตุการณ์ปกติ' },
    { daysAgo: 150, type: 'MORNING_BUILDING', staffIdx: 4, status: 'CHECKED_IN', note: 'ตรวจอาคารเรียนช่วงเช้า เรียบร้อยดี' },
    // Upcoming weekend holiday security
    { daysAgo: -2, type: 'HOLIDAY_SECURITY', staffIdx: 3, status: 'SCHEDULED', note: '' },
    { daysAgo: -3, type: 'HOLIDAY_SECURITY', staffIdx: 5, status: 'SCHEDULED', note: '' }
  ];

  historicalOffsets.forEach((h, idx) => {
    const dStr = addDays(today, -h.daysAgo);
    const cfg = DUTY_TYPE_CONFIG[h.type];
    const staff = staffSeed[h.staffIdx];
    entries.push({
      id: `duty-hist-${idx + 1}`,
      duty_date: dStr,
      duty_type: h.type,
      duty_type_label: cfg.label,
      checkpoint_name: cfg.checkpoint,
      time_slot: cfg.time_slot,
      staff_id: staff.id,
      staff_name: staff.name,
      staff_position: staff.position,
      department_name: staff.dept,
      order_no: 'คำสั่ง วอท.ตากสินระยอง ที่ 118/2569',
      status: h.status,
      checkin_at: h.status === 'CHECKED_IN' ? `${dStr}T07:20:00.000Z` : null,
      gps_lat: h.status === 'CHECKED_IN' ? 12.6833 + idx * 0.00004 : null,
      gps_lng: h.status === 'CHECKED_IN' ? 101.2816 + idx * 0.00003 : null,
      gps_accuracy_m: h.status === 'CHECKED_IN' ? 15 : null,
      gps_location_label: h.status === 'CHECKED_IN' ? cfg.checkpoint : null,
      photo_data_url: null,
      incident_report: h.note || null,
      incident_level: h.status === 'ABSENT' ? 'ATTENTION' : 'NORMAL',
      created_at: nowIso,
      updated_at: nowIso
    });
  });

  return entries.sort((a, b) => b.duty_date.localeCompare(a.duty_date));
}

function isStaffOrAdmin(user: EnrichedUser | null): boolean {
  if (!user || user.login_mode === 'EXTERNAL_GUEST') return false;
  return !['STUDENT', 'PARENT'].includes(user.role_code);
}

function isDutySupervisor(user: EnrichedUser | null): boolean {
  if (!user || user.login_mode === 'EXTERNAL_GUEST') return false;
  return ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(user.role_code);
}

async function getDutyEntries(): Promise<DutyRosterEntry[]> {
  const stored = await dbGetSetting<DutyRosterEntry[] | null>(KEY_DUTY_ENTRIES, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  const seeded = buildDefaultDutyEntries();
  await dbSetSetting(KEY_DUTY_ENTRIES, seeded);
  return seeded;
}

async function getDutyOrders(): Promise<DutyOrderRecord[]> {
  const stored = await dbGetSetting<DutyOrderRecord[] | null>(KEY_DUTY_ORDERS, null);
  return Array.isArray(stored) ? stored : [];
}

export function createDutyRosterRouter(deps: DutyRosterRouterDeps): Router {
  const router = Router();

  // =========================================================================
  // GET OVERVIEW: Roster entries + Saved Orders + Real College Staff List
  // =========================================================================
  router.get('/duty-roster/overview', async (_req: Request, res: Response) => {
    try {
      const [entries, orders, users] = await Promise.all([
        getDutyEntries(),
        getDutyOrders(),
        dbListUsers().catch(() => [])
      ]);

      const staffDirectory = users
        .filter((u) => !['STUDENT', 'PARENT'].includes(u.role_code) && u.login_mode !== 'EXTERNAL_GUEST')
        .map((u) => ({
          id: u.id,
          full_name: u.full_name,
          position_title: u.position_title || u.role?.name_th || 'บุคลากรวิทยาลัยฯ',
          department_name: u.department?.name_th || 'กลุ่มงานบริหารทั่วไป'
        }));

      res.json({
        success: true,
        data: {
          entries: [...entries].sort((a, b) => b.duty_date.localeCompare(a.duty_date)),
          orders: [...orders].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          ),
          staff_directory: staffDirectory
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบบริหารจัดการเวรได้'
      });
    }
  });

  // =========================================================================
  // POST MANUAL ENTRY
  // =========================================================================
  router.post('/duty-roster/entries', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffOrAdmin(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะบุคลากรและผู้ดูแลระบบเท่านั้นที่สามารถเพิ่มตารางเวรได้' });
        return;
      }

      const duty_date = String(req.body?.duty_date || '').trim();
      const dutyTypeRaw = String(req.body?.duty_type || 'MORNING_GATE').toUpperCase() as DutyType;
      const duty_type: DutyType = DUTY_TYPE_CONFIG[dutyTypeRaw] ? dutyTypeRaw : 'MORNING_GATE';
      const cfg = DUTY_TYPE_CONFIG[duty_type];

      const staff_id = String(req.body?.staff_id || user.id).trim();
      const staff_name = String(req.body?.staff_name || user.full_name).trim();
      const staff_position = String(req.body?.staff_position || user.position_title || 'บุคลากรวิทยาลัยฯ').trim();
      const department_name = String(
        req.body?.department_name || user.department?.name_th || 'กลุ่มงานกิจการนักเรียน'
      ).trim();
      const checkpoint_name = String(req.body?.checkpoint_name || cfg.checkpoint).trim();
      const time_slot = String(req.body?.time_slot || cfg.time_slot).trim();
      const order_no = String(req.body?.order_no || '').trim() || null;

      if (!duty_date || !staff_name) {
        res.status(400).json({ success: false, error: 'กรุณาระบุวันที่ปฏิบัติหน้าที่และชื่อผู้รับผิดชอบเวร' });
        return;
      }

      const now = new Date().toISOString();
      const newEntry: DutyRosterEntry = {
        id: `duty-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        duty_date,
        duty_type,
        duty_type_label: cfg.label,
        checkpoint_name,
        time_slot,
        staff_id,
        staff_name,
        staff_position,
        department_name,
        order_no,
        status: 'SCHEDULED',
        checkin_at: null,
        gps_lat: null,
        gps_lng: null,
        gps_accuracy_m: null,
        gps_location_label: null,
        photo_data_url: null,
        incident_report: null,
        incident_level: 'NORMAL',
        created_at: now,
        updated_at: now
      };

      const entries = await getDutyEntries();
      await dbSetSetting(KEY_DUTY_ENTRIES, [newEntry, ...entries]);

      await deps.addAuditLog({
        id: `aud-duty-add-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'CREATE_DUTY_ENTRY',
        target_type: 'DATA_RECORD',
        target_id: newEntry.id,
        details: {
          message: `เพิ่มตารางเวร ${cfg.label} วันที่ ${duty_date} ผู้รับผิดชอบ: ${staff_name}`
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-DUTY-ROSTER'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.status(201).json({ success: true, data: newEntry });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกตารางเวรได้'
      });
    }
  });

  // =========================================================================
  // POST DUTY CHECK-IN (GPS + PHOTO + DAILY INCIDENT REPORT)
  // =========================================================================
  router.post('/duty-roster/entries/:id/checkin', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffOrAdmin(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะบุคลากรเท่านั้นที่สามารถเช็คอินปฏิบัติหน้าที่เวรได้' });
        return;
      }

      const id = String(req.params.id || '');
      const entries = await getDutyEntries();
      const idx = entries.findIndex((e) => e.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบรายการตารางเวรที่เลือก' });
        return;
      }

      const gps_lat =
        typeof req.body?.gps_lat === 'number' && Number.isFinite(req.body.gps_lat)
          ? req.body.gps_lat
          : 12.6833;
      const gps_lng =
        typeof req.body?.gps_lng === 'number' && Number.isFinite(req.body.gps_lng)
          ? req.body.gps_lng
          : 101.2816;
      const gps_accuracy_m =
        typeof req.body?.gps_accuracy_m === 'number' && Number.isFinite(req.body.gps_accuracy_m)
          ? Math.round(req.body.gps_accuracy_m)
          : 18;
      const gps_location_label =
        String(req.body?.gps_location_label || '').trim() || entries[idx].checkpoint_name;
      const photo_data_url =
        typeof req.body?.photo_data_url === 'string' && req.body.photo_data_url.startsWith('data:image/')
          ? req.body.photo_data_url
          : entries[idx].photo_data_url || null;
      const incident_report = String(req.body?.incident_report || '').trim();
      const levelRaw = String(req.body?.incident_level || 'NORMAL').toUpperCase() as IncidentLevel;
      const incident_level: IncidentLevel = ['NORMAL', 'ATTENTION', 'URGENT'].includes(levelRaw)
        ? levelRaw
        : 'NORMAL';

      if (!incident_report) {
        res.status(400).json({ success: false, error: 'กรุณาพิมพ์รายงานเหตุการณ์ประจำวันก่อนกดส่งรายงานผลเวร' });
        return;
      }
      if (photo_data_url && photo_data_url.length > 5_500_000) {
        res.status(400).json({ success: false, error: 'ไฟล์ภาพถ่ายบรรยากาศมีขนาดใหญ่เกิน 4 MB' });
        return;
      }

      const now = new Date().toISOString();
      entries[idx] = {
        ...entries[idx],
        status: 'CHECKED_IN',
        checkin_at: now,
        gps_lat,
        gps_lng,
        gps_accuracy_m,
        gps_location_label,
        photo_data_url,
        incident_report,
        incident_level,
        updated_at: now
      };

      await dbSetSetting(KEY_DUTY_ENTRIES, entries);

      await deps.addAuditLog({
        id: `aud-duty-chk-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'DUTY_CHECKIN_REPORT',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `เช็คอินปฏิบัติหน้าที่ ${entries[idx].duty_type_label} (${entries[idx].checkpoint_name})`,
          gps_lat,
          gps_lng,
          incident_level
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-DUTY-ROSTER'),
        severity: incident_level === 'URGENT' ? 'CRITICAL' : 'INFO',
        is_immutable: true,
        created_at: now
      });

      if (incident_level === 'URGENT') {
        await deps.addNotification({
          id: `ntf-duty-urg-${Date.now()}`,
          recipient_user_id: 'ALL',
          title: `แจ้งเหตุเร่งด่วนจากเวร${entries[idx].duty_type_label}`,
          message: `${entries[idx].checkpoint_name} — ${incident_report} (ผู้รายงาน: ${user.full_name})`,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: now
        });
      }

      res.json({ success: true, data: entries[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการเช็คอินปฏิบัติหน้าที่เวรได้'
      });
    }
  });

  // =========================================================================
  // PATCH DUTY STATUS (Admin / Supervisor can mark ABSENT / EXCUSED / CHECKED_IN)
  // =========================================================================
  router.patch('/duty-roster/entries/:id/status', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isDutySupervisor(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะผู้บริหาร แอดมิน หรือหัวหน้ากลุ่มงานเท่านั้นที่สามารถปรับสถานะการปฏิบัติหน้าที่เวรได้'
        });
        return;
      }

      const id = String(req.params.id || '');
      const statusRaw = String(req.body?.status || 'SCHEDULED').toUpperCase() as DutyStatus;
      if (!['SCHEDULED', 'CHECKED_IN', 'ABSENT', 'EXCUSED'].includes(statusRaw)) {
        res.status(400).json({ success: false, error: 'สถานะที่ระบุไม่ถูกต้อง' });
        return;
      }

      const entries = await getDutyEntries();
      const idx = entries.findIndex((e) => e.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบรายการเวรที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      entries[idx] = {
        ...entries[idx],
        status: statusRaw,
        checkin_at: statusRaw === 'CHECKED_IN' ? entries[idx].checkin_at || now : entries[idx].checkin_at,
        updated_at: now
      };
      await dbSetSetting(KEY_DUTY_ENTRIES, entries);
      res.json({ success: true, data: entries[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถปรับสถานะเวรได้'
      });
    }
  });

  router.delete('/duty-roster/entries/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isDutySupervisor(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะผู้ดูแลระบบหรือหัวหน้ากลุ่มงานเท่านั้นที่สามารถลบรายการเวรได้' });
        return;
      }
      const id = String(req.params.id || '');
      const entries = await getDutyEntries();
      await dbSetSetting(
        KEY_DUTY_ENTRIES,
        entries.filter((e) => e.id !== id)
      );
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถลบรายการเวรได้'
      });
    }
  });

  // =========================================================================
  // POST AUTO-ORDER GENERATOR (Round-Robin Schedule + Official A4 Order/Memo)
  // =========================================================================
  router.post('/duty-roster/auto-generate', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffOrAdmin(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะบุคลากรและผู้ดูแลระบบเท่านั้นที่สามารถสร้างคำสั่งเวรอัตโนมัติได้' });
        return;
      }

      const start_date = String(req.body?.start_date || '').trim();
      const end_date = String(req.body?.end_date || '').trim();
      const staffList = Array.isArray(req.body?.staff_list) ? req.body.staff_list : [];
      const dutyTypesRaw = Array.isArray(req.body?.duty_types) ? req.body.duty_types : [];
      const doc_template: OrderTemplateType =
        req.body?.doc_template === 'OFFICIAL_MEMO' ? 'OFFICIAL_MEMO' : 'OFFICIAL_ORDER';
      const order_number =
        String(req.body?.order_number || '').trim() ||
        `ที่ ${Math.floor(120 + Math.random() * 80)}/${new Date().getFullYear() + 543}`;
      const order_title =
        String(req.body?.order_title || '').trim() ||
        'แต่งตั้งคณะครูและบุคลากรปฏิบัติหน้าที่เวรประจำวัน เวรพูดหน้าเสาธง และเวรรักษาการณ์วันหยุด';
      const director_name =
        String(req.body?.director_name || '').trim() || 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง';
      const director_title =
        String(req.body?.director_title || '').trim() ||
        'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง';
      const issuing_unit =
        String(req.body?.issuing_unit || '').trim() ||
        'กลุ่มงานกิจการนักเรียนและบริหารทั่วไป วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง';

      if (!start_date || !end_date) {
        res.status(400).json({ success: false, error: 'กรุณาระบุวันเริ่มต้นและวันสิ้นสุดของการจัดเวร' });
        return;
      }

      const startObj = new Date(`${start_date}T00:00:00`);
      const endObj = new Date(`${end_date}T00:00:00`);
      if (Number.isNaN(startObj.getTime()) || Number.isNaN(endObj.getTime()) || endObj < startObj) {
        res.status(400).json({ success: false, error: 'ช่วงวันที่ไม่ถูกต้อง (วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น)' });
        return;
      }

      const diffDays = Math.floor((endObj.getTime() - startObj.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      if (diffDays > 62) {
        res.status(400).json({ success: false, error: 'สามารถจัดตารางเวรอัตโนมัติได้ครั้งละไม่เกิน 62 วัน' });
        return;
      }

      const validStaff = staffList
        .map((s: Record<string, unknown>, idx: number) => ({
          id: String(s.id || `staff-${idx + 1}`),
          full_name: String(s.full_name || '').trim(),
          position_title: String(s.position_title || 'บุคลากรวิทยาลัยฯ').trim(),
          department_name: String(s.department_name || 'กลุ่มงานกิจการนักเรียน').trim()
        }))
        .filter((s: { full_name: string }) => Boolean(s.full_name));

      if (validStaff.length === 0) {
        res.status(400).json({ success: false, error: 'กรุณาเลือกรายชื่อบุคลากรอย่างน้อย 1 ท่าน' });
        return;
      }

      const validDutyTypes: DutyType[] = dutyTypesRaw.filter(
        (t: unknown): t is DutyType => typeof t === 'string' && Boolean(DUTY_TYPE_CONFIG[t as DutyType])
      );
      if (validDutyTypes.length === 0) {
        res.status(400).json({ success: false, error: 'กรุณาเลือกประเภทเวรอย่างน้อย 1 ประเภท' });
        return;
      }

      const now = new Date().toISOString();
      const generatedEntries: DutyRosterEntry[] = [];
      const snapshot: DutyOrderAssignmentSnapshot[] = [];
      let pointer = 0;

      for (let d = 0; d < diffDays; d++) {
        const curDate = new Date(startObj);
        curDate.setDate(startObj.getDate() + d);
        const dayOfWeek = curDate.getDay(); // 0=Sun, 6=Sat
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        const dateStr = formatIsoDate(curDate);

        for (const dtype of validDutyTypes) {
          const cfg = DUTY_TYPE_CONFIG[dtype];
          if (cfg.weekdayOnly && isWeekend) continue;
          if (cfg.weekendOnly && !isWeekend) continue;

          const assignedStaff = validStaff[pointer % validStaff.length];
          pointer += 1;

          generatedEntries.push({
            id: `duty-auto-${Date.now()}-${d}-${pointer}`,
            duty_date: dateStr,
            duty_type: dtype,
            duty_type_label: cfg.label,
            checkpoint_name: cfg.checkpoint,
            time_slot: cfg.time_slot,
            staff_id: assignedStaff.id,
            staff_name: assignedStaff.full_name,
            staff_position: assignedStaff.position_title,
            department_name: assignedStaff.department_name,
            order_no:
              doc_template === 'OFFICIAL_ORDER'
                ? `คำสั่ง วอท.ตากสินระยอง ${order_number}`
                : `บันทึกข้อความ ${order_number}`,
            status: 'SCHEDULED',
            checkin_at: null,
            gps_lat: null,
            gps_lng: null,
            gps_accuracy_m: null,
            gps_location_label: null,
            photo_data_url: null,
            incident_report: null,
            incident_level: 'NORMAL',
            created_at: now,
            updated_at: now
          });

          snapshot.push({
            duty_date: dateStr,
            duty_type: dtype,
            duty_type_label: cfg.label,
            checkpoint_name: cfg.checkpoint,
            time_slot: cfg.time_slot,
            staff_name: assignedStaff.full_name,
            staff_position: assignedStaff.position_title
          });
        }
      }

      if (generatedEntries.length === 0) {
        res.status(400).json({
          success: false,
          error:
            'ไม่มีวันปฏิบัติหน้าที่ที่ตรงกับประเภทเวรที่เลือกในช่วงวันที่นี้ (เช่น เลือกเฉพาะเวรวันหยุดในช่วงวันจันทร์–ศุกร์)'
        });
        return;
      }

      const orderRecord: DutyOrderRecord = {
        id: `ord-${Date.now()}`,
        doc_template,
        order_number,
        order_title,
        start_date,
        end_date,
        duty_types: validDutyTypes,
        staff_names: validStaff.map((s: { full_name: string }) => s.full_name),
        total_assignments: generatedEntries.length,
        director_name,
        director_title,
        issuing_unit,
        assignments_snapshot: snapshot,
        created_by: user.full_name,
        created_at: now
      };

      const [existingEntries, existingOrders] = await Promise.all([
        getDutyEntries(),
        getDutyOrders()
      ]);

      await Promise.all([
        dbSetSetting(KEY_DUTY_ENTRIES, [...generatedEntries, ...existingEntries]),
        dbSetSetting(KEY_DUTY_ORDERS, [orderRecord, ...existingOrders])
      ]);

      await deps.addAuditLog({
        id: `aud-duty-ord-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'AUTO_GENERATE_DUTY_ORDER',
        target_type: 'DATA_RECORD',
        target_id: orderRecord.id,
        details: {
          message: `สร้างคำสั่งเวรอัตโนมัติ ${order_number} จำนวน ${generatedEntries.length} รอบเวร (${start_date} ถึง ${end_date})`,
          doc_template
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-DUTY-ROSTER'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.status(201).json({
        success: true,
        data: {
          order: orderRecord,
          created_count: generatedEntries.length
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถสร้างคำสั่งเวรอัตโนมัติได้'
      });
    }
  });

  return router;
}
