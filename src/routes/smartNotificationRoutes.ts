/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: กล่องข้อความแจ้งเตือนสถานะการดำเนินงาน (Smart Notification Center)
 * - ระบบติดตามสถานะงานอัตโนมัติ (Task Status Alerts) แยก 3 แท็บ (ดำเนินการแล้ว / ค้างอยู่-ยังไม่บันทึก / รายงานสรุปภาพรวม)
 * - ครอบคลุม 5 มิติหลักของวิทยาลัยฯ (เช็คอินการสอนของครู, อัปโหลดข้อมูล ศธ.02, ตรวจรับ/เบิกจ่ายพัสดุ, ส่งเอกสาร อวท., สถิติเข้าใช้งานระบบ)
 * - ระบบสายบังคับบัญชา 3 ระดับ (1. ผู้รับผิดชอบโดยตรง -> 2. หัวหน้ากลุ่มงานทั้ง 5 กลุ่มงาน -> 3. แอดมินหลัก)
 * - เมื่อกด "บันทึกดำเนินการเสร็จสิ้น" เปลี่ยนสถานะเป็นสีเขียว + แจ้งผลให้หัวหน้ากลุ่มงานและแอดมินหลักทันที (PostgreSQL + Direct Chat + System Notification)
 * - ส่งออกสรุปรายงานแจ้งเตือนเข้า LINE / Telegram พร้อมบันทึกประวัติใน PostgreSQL
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  dbListEntries,
  dbInsertEntry,
  dbListTaskNotifications,
  dbInsertTaskNotification,
  dbMarkTaskNotificationCompletedByTitle,
  type TaskNotificationRow,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export type SmartTaskCategory =
  | 'TEACHER_CHECKIN'
  | 'STD02_UPLOAD'
  | 'INVENTORY_PROCUREMENT'
  | 'AVT_DOCUMENT'
  | 'USER_ANALYTICS';

export type SmartTaskStatus = 'COMPLETED' | 'PENDING' | 'OVERDUE';

export interface EscalationRecipient {
  level: 1 | 2 | 3;
  role_label: string;
  recipient_name: string;
  recipient_username: string;
  notified_at: string;
  status: 'NOTIFIED' | 'REPORTED_COMPLETE';
}

export interface SmartNotificationTask {
  id: string;
  task_code: string;
  category: SmartTaskCategory;
  category_label: string;
  title: string;
  description: string;
  status: SmartTaskStatus;
  severity: 'HIGH' | 'MEDIUM' | 'NORMAL';
  department_id: string;
  department_name: string;
  assignee_name: string;
  assignee_username: string;
  assignee_position: string;
  department_head_name: string;
  department_head_username: string;
  super_admin_name: string;
  due_date: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  completed_by: string | null;
  completion_note: string | null;
  related_menu_tab: string;
  inactive_names?: string[];
  escalation_chain: EscalationRecipient[];
}

export interface SmartNotificationExportLog {
  id: string;
  channel: 'LINE' | 'TELEGRAM';
  scope_label: string;
  department_id: string;
  pending_count: number;
  overdue_count: number;
  completed_count: number;
  delivery_mode: 'API_SENT' | 'READY_TO_SHARE';
  sent_by: string;
  sent_by_role: string;
  sent_at: string;
  message_preview: string;
}

export interface SmartNotificationRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
  onNotifyDirectChat?: (params: {
    senderUser: EnrichedUser;
    targetUserId?: string | null;
    targetName: string;
    targetPosition?: string;
    departmentName?: string;
    message: string;
  }) => Promise<unknown>;
}

const TASKS_SETTING_KEY = 'smart_notification_tasks_v1';
const TELEGRAM_HUB_SETTING_KEY = 'telegram_bot_hub_config_v1';
const EXPORT_DOMAIN = 'smart_notifications';
const EXPORT_ENTRY_TYPE = 'external_export';
const COMPLETION_ENTRY_TYPE = 'completion_report';

export interface TelegramBotHubConfig {
  bot_token: string;
  bot_username: string;
  enabled: boolean;
  department_chat_ids: Record<string, string>;
  updated_at: string;
  updated_by: string;
  last_test_at: string | null;
  last_test_status: 'SUCCESS' | 'FAILED' | null;
  last_test_detail: string | null;
}

const DEFAULT_TELEGRAM_CHAT_IDS: Record<string, string> = {
  ALL: '',
  'dept-acad': '',
  'dept-resource': '',
  'dept-plan': '',
  'dept-student': '',
  'dept-strategy': ''
};

function maskTelegramToken(token: string): string {
  const clean = String(token || '').trim();
  if (!clean) return '';
  if (clean.length <= 12) return `${clean.slice(0, 3)}***${clean.slice(-2)}`;
  return `${clean.slice(0, 9)}••••••${clean.slice(-5)}`;
}

const SUPER_ADMIN_NAME = 'นายเตชินทร์พัฒน์ แสงประจักร';

const DEPARTMENT_DIRECTORY: Record<
  string,
  { id: string; name_th: string; head_name: string; head_username: string }
> = {
  'dept-resource': {
    id: 'dept-resource',
    name_th: 'กลุ่มงานบริหารทรัพยากร',
    head_name: 'นางธนพร สิงห์เสนา',
    head_username: 'thanaporn.s'
  },
  'dept-plan': {
    id: 'dept-plan',
    name_th: 'กลุ่มงานแผนและงบประมาณ',
    head_name: 'นายเตชินทร์พัฒน์ แสงประจักร',
    head_username: 'techinpat.s'
  },
  'dept-acad': {
    id: 'dept-acad',
    name_th: 'กลุ่มงานวิชาการ',
    head_name: 'นางสาวศิริวดี ภูมี',
    head_username: 'siriwadee.p'
  },
  'dept-student': {
    id: 'dept-student',
    name_th: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    head_name: 'นางสาวกัญญลักษณ์ ขอบอรัญเลิศสิน',
    head_username: 'kanyalak.k'
  },
  'dept-strategy': {
    id: 'dept-strategy',
    name_th: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    head_name: 'นางสาวภัคธินันท์ ฉัตรสิริสันต์',
    head_username: 'pakthinan.c'
  }
};

const CATEGORY_META: Record<
  SmartTaskCategory,
  { label: string; related_menu_tab: string }
> = {
  TEACHER_CHECKIN: {
    label: 'เช็คอินการสอนของครู',
    related_menu_tab: 'trct_edusmart'
  },
  STD02_UPLOAD: {
    label: 'อัปโหลดข้อมูล ศธ.02',
    related_menu_tab: 'std02_sync'
  },
  INVENTORY_PROCUREMENT: {
    label: 'ตรวจรับ/เบิกจ่ายพัสดุ',
    related_menu_tab: 'inventory_online_report'
  },
  AVT_DOCUMENT: {
    label: 'ส่งเอกสาร อวท.',
    related_menu_tab: 'operations'
  },
  USER_ANALYTICS: {
    label: 'สถิติการเข้าใช้งานระบบ',
    related_menu_tab: 'user_analytics'
  }
};

function buildEscalationChain(
  assigneeName: string,
  assigneeUsername: string,
  deptId: string,
  notifiedAt: string,
  completed: boolean
): EscalationRecipient[] {
  const dept = DEPARTMENT_DIRECTORY[deptId] || DEPARTMENT_DIRECTORY['dept-acad'];
  const status: 'NOTIFIED' | 'REPORTED_COMPLETE' = completed ? 'REPORTED_COMPLETE' : 'NOTIFIED';
  return [
    {
      level: 1,
      role_label: 'ระดับ 1: ผู้รับผิดชอบงานโดยตรง',
      recipient_name: assigneeName,
      recipient_username: assigneeUsername,
      notified_at: notifiedAt,
      status
    },
    {
      level: 2,
      role_label: `ระดับ 2: หัวหน้า${dept.name_th}`,
      recipient_name: dept.head_name,
      recipient_username: dept.head_username,
      notified_at: notifiedAt,
      status
    },
    {
      level: 3,
      role_label: 'ระดับ 3: แอดมินหลัก (Super Admin)',
      recipient_name: SUPER_ADMIN_NAME,
      recipient_username: 'techinpat.s',
      notified_at: notifiedAt,
      status
    }
  ];
}

function createInitialCollegeTasks(): SmartNotificationTask[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();

  const makeTask = (params: {
    id: string;
    task_code: string;
    category: SmartTaskCategory;
    title: string;
    description: string;
    status: SmartTaskStatus;
    severity: 'HIGH' | 'MEDIUM' | 'NORMAL';
    department_id: string;
    assignee_name: string;
    assignee_username: string;
    assignee_position: string;
    due_date: string;
    created_at: string;
    completed_at?: string | null;
    completed_by?: string | null;
    completion_note?: string | null;
    inactive_names?: string[];
  }): SmartNotificationTask => {
    const dept = DEPARTMENT_DIRECTORY[params.department_id] || DEPARTMENT_DIRECTORY['dept-acad'];
    const cat = CATEGORY_META[params.category];
    const isDone = params.status === 'COMPLETED';
    return {
      id: params.id,
      task_code: params.task_code,
      category: params.category,
      category_label: cat.label,
      title: params.title,
      description: params.description,
      status: params.status,
      severity: params.severity,
      department_id: dept.id,
      department_name: dept.name_th,
      assignee_name: params.assignee_name,
      assignee_username: params.assignee_username,
      assignee_position: params.assignee_position,
      department_head_name: dept.head_name,
      department_head_username: dept.head_username,
      super_admin_name: SUPER_ADMIN_NAME,
      due_date: params.due_date,
      created_at: params.created_at,
      updated_at: params.completed_at || params.created_at,
      completed_at: params.completed_at || null,
      completed_by: params.completed_by || null,
      completion_note: params.completion_note || null,
      related_menu_tab: cat.related_menu_tab,
      inactive_names: params.inactive_names,
      escalation_chain: buildEscalationChain(
        params.assignee_name,
        params.assignee_username,
        dept.id,
        params.completed_at || params.created_at,
        isDone
      )
    };
  };

  return [
    // --- งานค้าง / เกินกำหนด (PENDING / OVERDUE - สีส้ม-แดง) ---
    makeTask({
      id: 'sn-chk-01',
      task_code: 'CHK-2569-01',
      category: 'TEACHER_CHECKIN',
      title: 'ค้างบันทึกเช็คอินการสอนคาบปฏิบัติ สาขาวิชาช่างยนต์ (ปวช.2)',
      description:
        'ระบบ TRCT EduSmart ตรวจพบว่ายังไม่มีการบันทึกเช็คอินเข้าสอนและเช็คชื่อผู้เรียนรายวิชางานเครื่องยนต์ดีเซล ประจำสัปดาห์นี้',
      status: 'OVERDUE',
      severity: 'HIGH',
      department_id: 'dept-acad',
      assignee_name: 'นายเอกชัย วงศ์สมบูรณ์',
      assignee_username: 'ekachai.w',
      assignee_position: 'ครูผู้สอนประจำสาขาวิชาช่างยนต์',
      due_date: hoursAgo(2),
      created_at: hoursAgo(5)
    }),
    makeTask({
      id: 'sn-chk-02',
      task_code: 'CHK-2569-02',
      category: 'TEACHER_CHECKIN',
      title: 'รอตรวจยืนยันบันทึกหลังสอนและเช็คอิน สาขาวิชาช่างกลโรงงาน',
      description:
        'ครูผู้สอนยังไม่ได้อัปโหลดใบเช็คชื่อคาบบ่ายและบันทึกเวลาปฏิบัติงานโรงฝึกงานประจำวันในระบบควบคุมการเรียนการสอน',
      status: 'PENDING',
      severity: 'MEDIUM',
      department_id: 'dept-acad',
      assignee_name: 'นายสุรศักดิ์ พงษ์ไพบูลย์',
      assignee_username: 'surasak.p',
      assignee_position: 'ครูผู้สอนประจำสาขาวิชาช่างกลโรงงาน',
      due_date: hoursFromNow(3),
      created_at: hoursAgo(3)
    }),
    makeTask({
      id: 'sn-std02-01',
      task_code: 'STD02-2569-01',
      category: 'STD02_UPLOAD',
      title: 'ค้างอัปโหลดและตรวจสอบความถูกต้องข้อมูลทะเบียน ศธ.02 รอบกลางภาค',
      description:
        'มีรายชื่อนักศึกษาใหม่โอนย้ายสาขาวิชา 6 รายการ ที่ยังไม่ได้ซิงค์ไฟล์ CSV/JSON เข้าระบบ ศธ.02 (STD02 Sync) ก่อนปิดรอบรายงาน สอศ.',
      status: 'OVERDUE',
      severity: 'HIGH',
      department_id: 'dept-acad',
      assignee_name: 'นางสาวชลธิชา อินทร์ทอง',
      assignee_username: 'chonthicha.i',
      assignee_position: 'เจ้าหน้าที่งานวัดผลและประเมินผล',
      due_date: hoursAgo(4),
      created_at: hoursAgo(12)
    }),
    makeTask({
      id: 'sn-inv-01',
      task_code: 'INV-2569-01',
      category: 'INVENTORY_PROCUREMENT',
      title: 'ค้างบันทึกใบตรวจรับและเบิกจ่ายวัสดุฝึกปฏิบัติ สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
      description:
        'รายการจัดซื้อชุดเครื่องมือทดสอบแบตเตอรี่แรงดันสูง ยังไม่ได้บันทึกผลตรวจรับพัสดุและออกเลขครุภัณฑ์ในระบบควบคุมพัสดุออนไลน์',
      status: 'OVERDUE',
      severity: 'HIGH',
      department_id: 'dept-resource',
      assignee_name: 'นายอนุชา พงษ์สวัสดิ์',
      assignee_username: 'anucha.p',
      assignee_position: 'เจ้าหน้าที่งานพัสดุ',
      due_date: hoursAgo(1),
      created_at: hoursAgo(9)
    }),
    makeTask({
      id: 'sn-inv-02',
      task_code: 'INV-2569-02',
      category: 'INVENTORY_PROCUREMENT',
      title: 'รอลงทะเบียนคุมการเบิกจ่ายวัสดุสำนักงานประจำเดือน (5 กลุ่มงาน)',
      description:
        'ใบเบิกวัสดุสำนักงานรอบปลายเดือนจำนวน 4 ใบ ยังรอการอนุมัติตัดยอดคงคลังและแนบใบสำคัญรับของในระบบพัสดุ',
      status: 'PENDING',
      severity: 'MEDIUM',
      department_id: 'dept-resource',
      assignee_name: 'นางสาวปวีณา ศรีสุวรรณ',
      assignee_username: 'paweena.s',
      assignee_position: 'เจ้าหน้าที่งานพัสดุและสินทรัพย์',
      due_date: hoursFromNow(5),
      created_at: hoursAgo(4)
    }),
    makeTask({
      id: 'sn-avt-01',
      task_code: 'AVT-2569-01',
      category: 'AVT_DOCUMENT',
      title: 'ค้างส่งเอกสารรายงานกิจกรรมองค์การนักวิชาชีพในอนาคตแห่งประเทศไทย (อวท.)',
      description:
        'แบบรายงานผลการแข่งขันทักษะวิชาชีพและรายชื่อคณะกรรมการ อวท. ระดับสถานศึกษา ยังไม่แนบไฟล์อนุมัติส่งกลุ่มงานพัฒนานักเรียนฯ',
      status: 'OVERDUE',
      severity: 'HIGH',
      department_id: 'dept-student',
      assignee_name: 'นายณัฐวุฒิ ศรีมงคล',
      assignee_username: 'nattawut.s',
      assignee_position: 'เจ้าหน้าที่งานพัฒนานักเรียน นักศึกษา และกิจกรรม',
      due_date: hoursAgo(3),
      created_at: hoursAgo(14)
    }),
    makeTask({
      id: 'sn-anl-01',
      task_code: 'ANL-2569-01',
      category: 'USER_ANALYTICS',
      title: 'พบเจ้าหน้าที่สายสนับสนุนกลุ่มงานบริหารทรัพยากรยังไม่เข้าใช้งานระบบเกิน 7 วัน (3 ราย)',
      description:
        'ระบบ User Analytics ตรวจพบบุคลากรที่ยังไม่เคยล็อกอินหรือไม่มีความเคลื่อนไหวในระบบเพื่ออัปเดตภาระงานประจำเดือน',
      status: 'PENDING',
      severity: 'MEDIUM',
      department_id: 'dept-resource',
      assignee_name: 'นางสาวจิราภรณ์ วงศ์สกุล',
      assignee_username: 'jiraporn.w',
      assignee_position: 'เจ้าหน้าที่งานบุคลากร',
      due_date: hoursFromNow(8),
      created_at: hoursAgo(6),
      inactive_names: [
        'นายสมศักดิ์ เจริญผล (งานอาคารสถานที่)',
        'นายพงศกร ศรีวิไล (ภูมิทัศน์และสิ่งแวดล้อม)',
        'นางสาวดวงใจ รุ่งโรจน์ (บริการทั่วไป)'
      ]
    }),
    makeTask({
      id: 'sn-anl-02',
      task_code: 'ANL-2569-02',
      category: 'USER_ANALYTICS',
      title: 'ติดตามการส่งรายงานความก้าวหน้า MOU สถานประกอบการ EEC & ศูนย์บ่มเพาะ',
      description:
        'ข้อมูลสรุปผลการจับคู่ฝึกอาชีพทวิภาคีไตรมาสปัจจุบันยังไม่ได้รับการบันทึกเข้าสู่ระบบรายงานกลยุทธ์และความร่วมมือ',
      status: 'PENDING',
      severity: 'MEDIUM',
      department_id: 'dept-strategy',
      assignee_name: 'นางสาวแพรวพรรณ วัฒนกิจ',
      assignee_username: 'praewpan.w',
      assignee_position: 'เจ้าหน้าที่งานความร่วมมือและศูนย์บ่มเพาะวิสาหกิจ',
      due_date: hoursFromNow(6),
      created_at: hoursAgo(7),
      inactive_names: ['นายกฤตภาส วรโชติ (งานวิจัยพัฒนานวัตกรรมและสิ่งประดิษฐ์)']
    }),

    // --- งานที่ดำเนินการเรียบร้อยแล้ว (COMPLETED - สีเขียว) ---
    makeTask({
      id: 'sn-chk-done-01',
      task_code: 'CHK-2569-00',
      category: 'TEACHER_CHECKIN',
      title: 'บันทึกเช็คอินการสอนครบทุกคาบ สาขาวิชาช่างยนต์ (ภาคเช้า)',
      description:
        'หัวหน้าสาขาวิชาและครูผู้สอนบันทึกเช็คอินเวลาเข้าสอนและเช็คชื่อผู้เรียน ปวช.1–ปวส.2 ครบ 100% ผ่านระบบ TRCT EduSmart',
      status: 'COMPLETED',
      severity: 'NORMAL',
      department_id: 'dept-acad',
      assignee_name: 'นายคมสันต์ ยานยนต์กิจ',
      assignee_username: 'komsan.y',
      assignee_position: 'หัวหน้าสาขาวิชาช่างยนต์',
      due_date: hoursAgo(3),
      created_at: hoursAgo(8),
      completed_at: hoursAgo(2),
      completed_by: 'นายคมสันต์ ยานยนต์กิจ',
      completion_note: 'เช็คอินครบทุกคาบเช้า พร้อมสรุปจำนวนผู้เรียนมาเรียนครบถ้วนแล้ว'
    }),
    makeTask({
      id: 'sn-std02-done-01',
      task_code: 'STD02-2569-00',
      category: 'STD02_UPLOAD',
      title: 'อัปโหลดข้อมูลนักเรียน 418 คน 10 สาขาวิชา เข้าสู่ฐานข้อมูล ศธ.02 รอบต้นภาคเรียน',
      description:
        'ตรวจสอบความถูกต้องเลขประจำตัวประชาชน 13 หลัก รหัสสาขาวิชา และซิงค์สถานะเข้าสู่ระบบทะเบียน ศธ.02 สำเร็จสมบูรณ์',
      status: 'COMPLETED',
      severity: 'NORMAL',
      department_id: 'dept-acad',
      assignee_name: 'นางสาวพิมพา วัฒนชัย',
      assignee_username: 'pimpa.w',
      assignee_position: 'เจ้าหน้าที่งานทะเบียน',
      due_date: hoursAgo(24),
      created_at: hoursAgo(48),
      completed_at: hoursAgo(20),
      completed_by: 'นางสาวพิมพา วัฒนชัย',
      completion_note: 'ยืนยันซิงค์รายชื่อผู้เรียน 418 รายการสมบูรณ์ ตรวจสอบไม่พบรายการซ้ำซ้อน'
    }),
    makeTask({
      id: 'sn-plan-done-01',
      task_code: 'PLN-2569-01',
      category: 'USER_ANALYTICS',
      title: 'สรุปรายงานสถิติการเข้าใช้งานระบบและการเบิกจ่ายงบประมาณประจำสัปดาห์',
      description:
        'จัดทำรายงานความเคลื่อนไหวการเข้าใช้งาน MIS ของบุคลากรทั้ง 5 กลุ่มงาน และตรวจสอบแผนการใช้จ่ายงบประมาณ อบจ.ระยอง เรียบร้อยแล้ว',
      status: 'COMPLETED',
      severity: 'NORMAL',
      department_id: 'dept-plan',
      assignee_name: 'นางสาวสุนิสา แสงทอง',
      assignee_username: 'sunisa.s',
      assignee_position: 'เจ้าหน้าที่งานศูนย์ข้อมูลสารสนเทศและประกันคุณภาพ',
      due_date: hoursAgo(6),
      created_at: hoursAgo(18),
      completed_at: hoursAgo(5),
      completed_by: 'นางสาวสุนิสา แสงทอง',
      completion_note: 'ส่งรายงานฉบับสมบูรณ์ให้หัวหน้ากลุ่มงานแผนฯ และผู้บริหารเรียบร้อยแล้ว'
    }),
    makeTask({
      id: 'sn-inv-done-01',
      task_code: 'INV-2569-00',
      category: 'INVENTORY_PROCUREMENT',
      title: 'ตรวจรับพัสดุครุภัณฑ์คอมพิวเตอร์ห้องปฏิบัติการเทคโนโลยีสารสนเทศ',
      description:
        'คณะกรรมการตรวจรับพัสดุบันทึกผลตรวจรับและลงทะเบียนหมายเลขครุภัณฑ์พร้อมรูปถ่ายหลักฐานเรียบร้อย',
      status: 'COMPLETED',
      severity: 'NORMAL',
      department_id: 'dept-resource',
      assignee_name: 'นางสาวกมลทิพย์ รัตนากร',
      assignee_username: 'kamolthip.r',
      assignee_position: 'เจ้าหน้าที่งานการเงิน',
      due_date: hoursAgo(10),
      created_at: hoursAgo(28),
      completed_at: hoursAgo(9),
      completed_by: 'นางสาวกมลทิพย์ รัตนากร',
      completion_note: 'ตรวจรับและตั้งเบิกจ่ายตามระเบียบพัสดุ อบจ.ระยอง เรียบร้อยแล้ว'
    }),
    makeTask({
      id: 'sn-avt-done-01',
      task_code: 'AVT-2569-00',
      category: 'AVT_DOCUMENT',
      title: 'ส่งแผนปฏิบัติการประจำปีและรายชื่อครูที่ปรึกษาชมรมวิชาชีพ อวท.',
      description:
        'จัดส่งหนังสือแต่งตั้งครูที่ปรึกษาชมรมวิชาชีพครบทั้ง 10 สาขาวิชา พร้อมแผนกิจกรรมพัฒนาผู้เรียน',
      status: 'COMPLETED',
      severity: 'NORMAL',
      department_id: 'dept-student',
      assignee_name: 'นายสมชาย นิยมธรรม',
      assignee_username: 'somchai.n',
      assignee_position: 'เจ้าหน้าที่งานสวัสดิการพยาบาลและเยี่ยมบ้าน',
      due_date: hoursAgo(12),
      created_at: hoursAgo(30),
      completed_at: hoursAgo(11),
      completed_by: 'นายสมชาย นิยมธรรม',
      completion_note: 'เสนอลงนามผู้อำนวยการสถานศึกษาและแจ้งทุกสาขาวิชาแล้ว'
    })
  ];
}

function canExportExternalReports(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (
    user.role_code === 'SUPER_ADMIN' ||
    user.role_code === 'DEPUTY_ADMIN' ||
    user.role_code === 'DEPARTMENT_ADMIN'
  ) {
    return true;
  }
  return /หัวหน้ากลุ่มงาน|ผู้อำนวยการ|รองผู้อำนวยการ/i.test(user.position_title || '');
}

function formatThaiDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

function buildExecutiveLineSummaryText(params: {
  tasks: SmartNotificationTask[];
  scopeLabel: string;
  senderName: string;
  generatedAt: string;
}): string {
  const pendingOrOverdue = params.tasks.filter((t) => t.status !== 'COMPLETED');
  const overdueCount = pendingOrOverdue.filter((t) => t.status === 'OVERDUE').length;
  const pendingCount = pendingOrOverdue.filter((t) => t.status === 'PENDING').length;
  const completedCount = params.tasks.filter((t) => t.status === 'COMPLETED').length;
  const total = params.tasks.length;
  const rate = total > 0 ? Math.round((completedCount / total) * 100) : 100;

  const lines: string[] = [
    '📢 สรุปรายงานสถานะการดำเนินงาน (TRCT Smart Notification)',
    'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    `ขอบเขต: ${params.scopeLabel}`,
    `ข้อมูล ณ วันที่: ${formatThaiDateTime(params.generatedAt)} น.`,
    '--------------------------------',
    `✅ ดำเนินการเรียบร้อยแล้ว: ${completedCount} รายการ (${rate}%)`,
    `⚠️ งานค้าง/ยังไม่บันทึกข้อมูล: ${pendingOrOverdue.length} รายการ (เกินกำหนด ${overdueCount} | รอดำเนินการ ${pendingCount})`,
    '--------------------------------'
  ];

  if (pendingOrOverdue.length === 0) {
    lines.push('🎉 ไม่พบรายการงานค้าง ทุกกลุ่มงานบันทึกข้อมูลครบถ้วนแล้ว');
  } else {
    lines.push('📌 รายการงานค้างและผู้รับผิดชอบ:');
    pendingOrOverdue.forEach((task, idx) => {
      const tag = task.status === 'OVERDUE' ? '[เกินกำหนด]' : '[รอดำเนินการ]';
      lines.push(
        `${idx + 1}. ${tag} ${task.title}\n   • กลุ่มงาน: ${task.department_name}\n   • ผู้รับผิดชอบ: ${task.assignee_name}\n   • หัวหน้ากลุ่มงาน: ${task.department_head_name}`
      );
      if (task.inactive_names && task.inactive_names.length > 0) {
        lines.push(`   • รายชื่อผู้ยังไม่เข้าใช้งาน/ยังไม่บันทึก: ${task.inactive_names.join(', ')}`);
      }
    });
  }

  lines.push('--------------------------------');
  lines.push(`ผู้ส่งสรุปรายงาน: ${params.senderName}`);
  lines.push('ระบบแจ้งเตือนอัตโนมัติ TRCT E-Management');

  return lines.join('\n');
}

export function createSmartNotificationRouter(deps: SmartNotificationRouterDeps) {
  const router = Router();

  const loadTasks = async (): Promise<SmartNotificationTask[]> => {
    const [stored, pgTaskRows] = await Promise.all([
      dbGetSetting<SmartNotificationTask[] | null>(TASKS_SETTING_KEY, null).catch(() => null),
      dbListTaskNotifications(300).catch(() => [] as TaskNotificationRow[])
    ]);

    let tasks: SmartNotificationTask[];
    if (Array.isArray(stored) && stored.length > 0) {
      tasks = [...stored];
    } else {
      tasks = createInitialCollegeTasks();
      await dbSetSetting(TASKS_SETTING_KEY, tasks).catch(() => {});
    }

    // Seed public.task_notifications on first run when PostgreSQL table is empty
    if (pgTaskRows.length === 0) {
      for (const t of tasks) {
        await dbInsertTaskNotification({
          title: t.title,
          description: t.description,
          department: t.department_name,
          assigned_to_id: t.assignee_username,
          assigned_to_name: t.assignee_name,
          status: t.status,
          priority: t.severity,
          completed_at: t.completed_at
        }).catch(() => {});
      }
      return tasks;
    }

    // Reconcile completion status & merge external rows inserted directly into public.task_notifications
    const byKey = new Map<string, number>();
    tasks.forEach((t, idx) => byKey.set(`${t.title.trim()}||${t.department_name.trim()}`, idx));

    const extraTasks: SmartNotificationTask[] = [];
    for (const row of pgTaskRows) {
      const key = `${row.title.trim()}||${row.department.trim()}`;
      const matchIdx = byKey.get(key);
      if (matchIdx !== undefined) {
        if (row.status === 'COMPLETED' && tasks[matchIdx].status !== 'COMPLETED') {
          tasks[matchIdx] = {
            ...tasks[matchIdx],
            status: 'COMPLETED',
            severity: 'NORMAL',
            completed_at: row.completed_at || new Date().toISOString()
          };
        }
        continue;
      }

      const matchedDept =
        Object.values(DEPARTMENT_DIRECTORY).find(
          (d) => d.name_th === row.department || d.id === row.department
        ) || DEPARTMENT_DIRECTORY['dept-acad'];
      const normalizedStatus: SmartTaskStatus =
        row.status === 'COMPLETED' ? 'COMPLETED' : row.status === 'OVERDUE' ? 'OVERDUE' : 'PENDING';
      const normalizedSeverity: 'HIGH' | 'MEDIUM' | 'NORMAL' =
        row.priority === 'HIGH' ? 'HIGH' : row.priority === 'MEDIUM' ? 'MEDIUM' : 'NORMAL';
      const assigneeName = row.assigned_to_name || 'ผู้รับผิดชอบกลุ่มงาน';
      const assigneeUsername = row.assigned_to_id || assigneeName.toLowerCase().replace(/\s+/g, '.');

      extraTasks.push({
        id: row.id,
        task_code: `TASK-${row.id.slice(0, 6).toUpperCase()}`,
        category: 'USER_ANALYTICS',
        category_label: CATEGORY_META.USER_ANALYTICS.label,
        title: row.title,
        description: row.description || `รายการแจ้งเตือนงานในสังกัด ${matchedDept.name_th}`,
        status: normalizedStatus,
        severity: normalizedSeverity,
        department_id: matchedDept.id,
        department_name: matchedDept.name_th,
        assignee_name: assigneeName,
        assignee_username: assigneeUsername,
        assignee_position: 'บุคลากรผู้รับผิดชอบงาน',
        department_head_name: matchedDept.head_name,
        department_head_username: matchedDept.head_username,
        super_admin_name: SUPER_ADMIN_NAME,
        due_date: row.created_at,
        created_at: row.created_at,
        updated_at: row.completed_at || row.created_at,
        completed_at: row.completed_at,
        completed_by: normalizedStatus === 'COMPLETED' ? assigneeName : null,
        completion_note: null,
        related_menu_tab: CATEGORY_META.USER_ANALYTICS.related_menu_tab,
        escalation_chain: buildEscalationChain(
          assigneeName,
          assigneeUsername,
          matchedDept.id,
          row.created_at,
          normalizedStatus === 'COMPLETED'
        )
      });
    }

    return [...extraTasks, ...tasks];
  };

  const saveTasks = async (tasks: SmartNotificationTask[]): Promise<void> => {
    await dbSetSetting(TASKS_SETTING_KEY, tasks);
  };

  const loadTelegramHubConfig = async (): Promise<TelegramBotHubConfig> => {
    const raw = await dbGetSetting<Partial<TelegramBotHubConfig> | null>(
      TELEGRAM_HUB_SETTING_KEY,
      null
    ).catch(() => null);
    const deptIds: Record<string, string> = { ...DEFAULT_TELEGRAM_CHAT_IDS };
    if (raw && raw.department_chat_ids && typeof raw.department_chat_ids === 'object') {
      for (const key of Object.keys(DEFAULT_TELEGRAM_CHAT_IDS)) {
        const val = raw.department_chat_ids[key];
        if (typeof val === 'string') {
          deptIds[key] = val.trim();
        }
      }
    }
    return {
      bot_token: typeof raw?.bot_token === 'string' ? raw.bot_token.trim() : '',
      bot_username: typeof raw?.bot_username === 'string' ? raw.bot_username.trim() : '',
      enabled: raw?.enabled !== false,
      department_chat_ids: deptIds,
      updated_at: typeof raw?.updated_at === 'string' ? raw.updated_at : '',
      updated_by: typeof raw?.updated_by === 'string' ? raw.updated_by : '',
      last_test_at: typeof raw?.last_test_at === 'string' ? raw.last_test_at : null,
      last_test_status:
        raw?.last_test_status === 'SUCCESS' || raw?.last_test_status === 'FAILED'
          ? raw.last_test_status
          : null,
      last_test_detail: typeof raw?.last_test_detail === 'string' ? raw.last_test_detail : null
    };
  };

  const resolveTelegramCredentials = (
    cfg: TelegramBotHubConfig,
    departmentId?: string,
    overrideToken?: string,
    overrideChatId?: string
  ): { token: string; chatId: string } => {
    const token =
      String(overrideToken || '').trim() ||
      cfg.bot_token ||
      String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const deptKey = String(departmentId || 'ALL').trim() || 'ALL';
    const chatId =
      String(overrideChatId || '').trim() ||
      cfg.department_chat_ids[deptKey] ||
      cfg.department_chat_ids.ALL ||
      String(process.env.TELEGRAM_CHAT_ID || '').trim();
    return { token, chatId };
  };

  const requireStaff = (req: Request, res: Response): EnrichedUser | null => {
    const caller = deps.getAuthUser(req);
    if (!caller) {
      res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งานกล่องข้อความแจ้งเตือน' });
      return null;
    }
    if (caller.role_code === 'STUDENT' || caller.role_code === 'PARENT') {
      res.status(403).json({
        success: false,
        error: 'ระบบแจ้งเตือนสถานะการดำเนินงานสงวนสิทธิ์สำหรับบุคลากร ครู และผู้บริหารวิทยาลัยฯ'
      });
      return null;
    }
    return caller;
  };

  // GET /api/smart-notifications/summary
  router.get('/smart-notifications/summary', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const [allTasks, exportLogs] = await Promise.all([
        loadTasks(),
        dbListEntries<SmartNotificationExportLog>(EXPORT_DOMAIN, EXPORT_ENTRY_TYPE).catch(() => [])
      ]);

      const isExecutiveOrAdmin =
        caller.role_code === 'SUPER_ADMIN' || caller.role_code === 'DEPUTY_ADMIN';
      const isDeptHead =
        caller.role_code === 'DEPARTMENT_ADMIN' ||
        /หัวหน้ากลุ่มงาน/i.test(caller.position_title || '');

      // Scope visibility by 3-level hierarchy:
      // - Super Admin / Deputy Admin: all 5 departments (Level 3)
      // - Department Head: their department + directly assigned (Level 2)
      // - Staff / Teacher: directly assigned + their department's tasks (Level 1)
      const callerNormName = String(caller.full_name || '').trim();
      const visibleTasks = isExecutiveOrAdmin
        ? allTasks
        : allTasks.filter((t) => {
            if (t.assignee_username === caller.username || t.assignee_name === callerNormName) {
              return true;
            }
            if (caller.department_id && t.department_id === caller.department_id) {
              return true;
            }
            if (
              isDeptHead &&
              (t.department_head_username === caller.username ||
                t.department_head_name === callerNormName)
            ) {
              return true;
            }
            return false;
          });

      const tasksForView = visibleTasks.length > 0 ? visibleTasks : allTasks;

      const completedTasks = tasksForView.filter((t) => t.status === 'COMPLETED');
      const overdueTasks = tasksForView.filter((t) => t.status === 'OVERDUE');
      const pendingTasks = tasksForView.filter((t) => t.status === 'PENDING');
      const pendingAndOverdue = tasksForView.filter((t) => t.status !== 'COMPLETED');

      const departmentSummary = Object.values(DEPARTMENT_DIRECTORY).map((dept) => {
        const deptTasks = allTasks.filter((t) => t.department_id === dept.id);
        const done = deptTasks.filter((t) => t.status === 'COMPLETED').length;
        const overdue = deptTasks.filter((t) => t.status === 'OVERDUE').length;
        const pending = deptTasks.filter((t) => t.status === 'PENDING').length;
        const total = deptTasks.length;
        const inactiveCount = deptTasks
          .filter((t) => t.status !== 'COMPLETED')
          .reduce((acc, t) => acc + (t.inactive_names?.length || 0), 0);

        return {
          department_id: dept.id,
          department_name: dept.name_th,
          head_name: dept.head_name,
          total,
          completed: done,
          pending,
          overdue,
          pending_and_overdue: pending + overdue,
          completion_rate: total > 0 ? Math.round((done / total) * 100) : 100,
          inactive_personnel_count: inactiveCount
        };
      });

      const categorySummary = (Object.keys(CATEGORY_META) as SmartTaskCategory[]).map((catKey) => {
        const catTasks = tasksForView.filter((t) => t.category === catKey);
        const done = catTasks.filter((t) => t.status === 'COMPLETED').length;
        const unresolved = catTasks.filter((t) => t.status !== 'COMPLETED').length;
        const overdue = catTasks.filter((t) => t.status === 'OVERDUE').length;
        return {
          category: catKey,
          label: CATEGORY_META[catKey].label,
          related_menu_tab: CATEGORY_META[catKey].related_menu_tab,
          total: catTasks.length,
          completed: done,
          pending_and_overdue: unresolved,
          overdue
        };
      });

      const sortedLogs = [...exportLogs]
        .filter((item): item is SmartNotificationExportLog => Boolean(item && item.id))
        .sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime())
        .slice(0, 20);

      const tgHubCfg = await loadTelegramHubConfig();
      const hasAnyHubChatId = Object.values(tgHubCfg.department_chat_ids).some(
        (v) => v.trim().length > 0
      );
      const lineConfigured = Boolean(
        (process.env.LINE_CHANNEL_ACCESS_TOKEN && process.env.LINE_TARGET_ID) ||
          process.env.LINE_NOTIFY_TOKEN
      );
      const telegramConfigured = Boolean(
        (tgHubCfg.bot_token || process.env.TELEGRAM_BOT_TOKEN) &&
          (hasAnyHubChatId || process.env.TELEGRAM_CHAT_ID)
      );

      return res.json({
        success: true,
        data: {
          tasks: tasksForView,
          counts: {
            total: tasksForView.length,
            completed: completedTasks.length,
            pending: pendingTasks.length,
            overdue: overdueTasks.length,
            pending_and_overdue: pendingAndOverdue.length,
            completion_rate:
              tasksForView.length > 0
                ? Math.round((completedTasks.length / tasksForView.length) * 100)
                : 100
          },
          department_summary: departmentSummary,
          category_summary: categorySummary,
          export_logs: sortedLogs,
          can_export_external: canExportExternalReports(caller),
          viewer_scope: isExecutiveOrAdmin ? 'ALL_COLLEGE' : isDeptHead ? 'DEPARTMENT_HEAD' : 'STAFF',
          integration_status: {
            line_configured: lineConfigured,
            telegram_configured: telegramConfigured
          }
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถโหลดข้อมูลแจ้งเตือนสถานะการดำเนินงานได้'
      });
    }
  });

  // POST /api/smart-notifications/:id/complete
  // ผู้รับผิดชอบกด "[บันทึกดำเนินการเสร็จสิ้น]" -> เปลี่ยนสถานะเป็นสีเขียว + แจ้งผลไปยังหัวหน้ากลุ่มงานและแอดมินหลักทันที
  router.post('/smart-notifications/:id/complete', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const taskId = String(req.params.id || '').trim();
      const note = String(req.body?.note || '').trim();
      const tasks = await loadTasks();
      const idx = tasks.findIndex((t) => t.id === taskId);

      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายการแจ้งเตือนที่ต้องการบันทึก' });
      }

      const target = tasks[idx];
      const now = new Date().toISOString();
      const finalNote =
        note || `ดำเนินการบันทึกข้อมูลและตรวจสอบความถูกต้องเรียบร้อยแล้ว โดย ${caller.full_name}`;

      const updatedTask: SmartNotificationTask = {
        ...target,
        status: 'COMPLETED',
        severity: 'NORMAL',
        completed_at: now,
        completed_by: caller.full_name,
        completion_note: finalNote,
        updated_at: now,
        escalation_chain: target.escalation_chain.map((step) => ({
          ...step,
          notified_at: now,
          status: 'REPORTED_COMPLETE'
        }))
      };

      const nextTasks = [...tasks];
      nextTasks[idx] = updatedTask;
      await saveTasks(nextTasks);

      await dbMarkTaskNotificationCompletedByTitle({
        title: updatedTask.title,
        department: updatedTask.department_name,
        completed_at: now
      }).catch(() => {});

      // 1) Persist completion report entry
      await dbInsertEntry(
        EXPORT_DOMAIN,
        COMPLETION_ENTRY_TYPE,
        `รายงานผลเสร็จสิ้น: ${updatedTask.title}`,
        'COMPLETED',
        {
          id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          task_id: updatedTask.id,
          task_code: updatedTask.task_code,
          department_name: updatedTask.department_name,
          completed_by: caller.full_name,
          completion_note: finalNote,
          notified_head: updatedTask.department_head_name,
          notified_super_admin: updatedTask.super_admin_name,
          completed_at: now
        },
        caller.id
      );

      // 2) Send immediate status report notifications to Level 2 (หัวหน้ากลุ่มงาน) & Level 3 (แอดมินหลัก)
      const reportMessage =
        `[รายงานผลดำเนินการเสร็จสิ้น] รหัส ${updatedTask.task_code}: "${updatedTask.title}" (${updatedTask.department_name}) ` +
        `ดำเนินการเสร็จสิ้นแล้วโดย ${caller.full_name} — หมายเหตุ: ${finalNote}`;

      await Promise.all([
        deps.addNotification({
          id: `ntf-sn-head-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          recipient_user_id: updatedTask.department_head_username || 'dept-head',
          title: `รายงานผลเสร็จสิ้นถึงหัวหน้า${updatedTask.department_name}`,
          message: reportMessage,
          type: 'SYSTEM_ALERT',
          link_url: '/smart_notifications',
          is_read: false,
          created_at: now
        }),
        deps.addNotification({
          id: `ntf-sn-admin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          recipient_user_id: 'usr-super-admin',
          title: `รายงานผลเสร็จสิ้นถึงแอดมินหลัก (${updatedTask.task_code})`,
          message: reportMessage,
          type: 'SYSTEM_ALERT',
          link_url: '/smart_notifications',
          is_read: false,
          created_at: now
        })
      ]);

      // 3) Deliver real-time report message into Direct Chat to Department Head & Super Admin
      if (deps.onNotifyDirectChat) {
        const recipients = Array.from(
          new Set([updatedTask.department_head_name, updatedTask.super_admin_name])
        ).filter((name) => name && name !== caller.full_name);

        for (const recipientName of recipients) {
          await deps
            .onNotifyDirectChat({
              senderUser: caller,
              targetName: recipientName,
              departmentName: updatedTask.department_name,
              message: reportMessage
            })
            .catch(() => {});
        }
      }

      // 4) Record immutable audit log
      await deps.addAuditLog({
        id: `log-sn-done-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'SMART_NOTIFICATION_TASK_COMPLETED',
        target_type: 'DATA_RECORD',
        target_id: updatedTask.id,
        details: {
          task_code: updatedTask.task_code,
          department_name: updatedTask.department_name,
          notified_head: updatedTask.department_head_name,
          notified_super_admin: updatedTask.super_admin_name,
          note: finalNote
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      return res.json({
        success: true,
        message: `บันทึกดำเนินการเสร็จสิ้นแล้ว และส่งรายงานผลไปยัง "${updatedTask.department_head_name}" (หัวหน้ากลุ่มงาน) และ "${updatedTask.super_admin_name}" (แอดมินหลัก) ทันที`,
        data: updatedTask
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถบันทึกสถานะดำเนินการเสร็จสิ้นได้'
      });
    }
  });

  // POST /api/smart-notifications/:id/escalate
  // แจ้งเตือนซ้ำตามสายบังคับบัญชา 3 ระดับ (ผู้รับผิดชอบ + หัวหน้ากลุ่มงาน + แอดมินหลัก)
  router.post('/smart-notifications/:id/escalate', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const taskId = String(req.params.id || '').trim();
      const tasks = await loadTasks();
      const idx = tasks.findIndex((t) => t.id === taskId);
      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายการงานที่ต้องการแจ้งเตือน' });
      }

      const target = tasks[idx];
      const now = new Date().toISOString();
      const updatedTask: SmartNotificationTask = {
        ...target,
        updated_at: now,
        escalation_chain: target.escalation_chain.map((step) => ({
          ...step,
          notified_at: now
        }))
      };
      const nextTasks = [...tasks];
      nextTasks[idx] = updatedTask;
      await saveTasks(nextTasks);

      const escalationMsg =
        `[แจ้งเตือนติดตามงานค้าง 3 ระดับ] รหัส ${target.task_code}: "${target.title}" ` +
        `(${target.department_name}) ผู้รับผิดชอบ: ${target.assignee_name} — กรุณาเร่งดำเนินการและกดบันทึกเสร็จสิ้นในระบบแจ้งเตือน`;

      if (deps.onNotifyDirectChat) {
        const recipients = Array.from(
          new Set([target.assignee_name, target.department_head_name, target.super_admin_name])
        ).filter((name) => name && name !== caller.full_name);

        for (const recipientName of recipients) {
          await deps
            .onNotifyDirectChat({
              senderUser: caller,
              targetName: recipientName,
              departmentName: target.department_name,
              message: escalationMsg
            })
            .catch(() => {});
        }
      }

      await deps.addAuditLog({
        id: `log-sn-esc-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'SMART_NOTIFICATION_ESCALATED_3_LEVELS',
        target_type: 'DATA_RECORD',
        target_id: target.id,
        details: {
          task_code: target.task_code,
          assignee: target.assignee_name,
          head: target.department_head_name,
          super_admin: target.super_admin_name
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'WARNING',
        is_immutable: true,
        created_at: now
      });

      return res.json({
        success: true,
        message: `ส่งแจ้งเตือนติดตามงาน 3 ระดับไปยัง ${target.assignee_name}, หัวหน้า${target.department_name} และแอดมินหลักเรียบร้อยแล้ว`,
        data: updatedTask
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถส่งการแจ้งเตือนตามสายบังคับบัญชาได้'
      });
    }
  });

  // POST /api/smart-notifications/tasks
  // สร้างรายการติดตามงานใหม่พร้อมแจ้งเตือน 3 ระดับอัตโนมัติ (สำหรับหัวหน้ากลุ่มงาน / แอดมิน)
  router.post('/smart-notifications/tasks', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!canExportExternalReports(caller)) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์การสร้างรายการติดตามงานอัตโนมัติสงวนไว้สำหรับหัวหน้ากลุ่มงานและผู้ดูแลระบบ'
      });
    }

    try {
      const title = String(req.body?.title || '').trim();
      const description = String(req.body?.description || '').trim();
      const category = (req.body?.category || 'TEACHER_CHECKIN') as SmartTaskCategory;
      const departmentId = String(req.body?.department_id || caller.department_id || 'dept-acad');
      const assigneeName = String(req.body?.assignee_name || '').trim();
      const assigneePosition = String(req.body?.assignee_position || 'บุคลากรผู้รับผิดชอบงาน').trim();
      const severity = (req.body?.severity || 'HIGH') as 'HIGH' | 'MEDIUM' | 'NORMAL';
      const dueDate = req.body?.due_date
        ? new Date(req.body.due_date).toISOString()
        : new Date(Date.now() + 24 * 3600 * 1000).toISOString();

      if (!title || !assigneeName) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุหัวข้อรายการติดตามงานและชื่อผู้รับผิดชอบ'
        });
      }

      const dept = DEPARTMENT_DIRECTORY[departmentId] || DEPARTMENT_DIRECTORY['dept-acad'];
      const catMeta = CATEGORY_META[category] || CATEGORY_META.TEACHER_CHECKIN;
      const now = new Date().toISOString();
      const tasks = await loadTasks();
      const codePrefix =
        category === 'TEACHER_CHECKIN'
          ? 'CHK'
          : category === 'STD02_UPLOAD'
          ? 'STD02'
          : category === 'INVENTORY_PROCUREMENT'
          ? 'INV'
          : category === 'AVT_DOCUMENT'
          ? 'AVT'
          : 'ANL';

      const newTask: SmartNotificationTask = {
        id: `sn-custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        task_code: `${codePrefix}-2569-${String(tasks.length + 1).padStart(2, '0')}`,
        category,
        category_label: catMeta.label,
        title,
        description:
          description ||
          `รายการติดตามสถานะการดำเนินงานที่มอบหมายโดย ${caller.full_name} แจ้งเตือนครบทั้ง 3 ระดับสายบังคับบัญชา`,
        status: severity === 'HIGH' ? 'OVERDUE' : 'PENDING',
        severity,
        department_id: dept.id,
        department_name: dept.name_th,
        assignee_name: assigneeName,
        assignee_username: assigneeName.toLowerCase().replace(/\s+/g, '.'),
        assignee_position: assigneePosition,
        department_head_name: dept.head_name,
        department_head_username: dept.head_username,
        super_admin_name: SUPER_ADMIN_NAME,
        due_date: dueDate,
        created_at: now,
        updated_at: now,
        completed_at: null,
        completed_by: null,
        completion_note: null,
        related_menu_tab: catMeta.related_menu_tab,
        escalation_chain: buildEscalationChain(
          assigneeName,
          assigneeName.toLowerCase().replace(/\s+/g, '.'),
          dept.id,
          now,
          false
        )
      };

      await saveTasks([newTask, ...tasks]);

      await dbInsertTaskNotification({
        title: newTask.title,
        description: newTask.description,
        department: newTask.department_name,
        assigned_to_id: newTask.assignee_username,
        assigned_to_name: newTask.assignee_name,
        status: newTask.status,
        priority: newTask.severity
      }).catch(() => {});

      if (deps.onNotifyDirectChat) {
        const recipients = Array.from(
          new Set([assigneeName, dept.head_name, SUPER_ADMIN_NAME])
        ).filter((name) => name && name !== caller.full_name);

        for (const recipientName of recipients) {
          await deps
            .onNotifyDirectChat({
              senderUser: caller,
              targetName: recipientName,
              departmentName: dept.name_th,
              message: `[แจ้งเตือนงานค้างใหม่ 3 ระดับ] ${newTask.task_code}: ${newTask.title} — ผู้รับผิดชอบ: ${assigneeName}`
            })
            .catch(() => {});
        }
      }

      return res.json({
        success: true,
        message: `สร้างรายการแจ้งเตือน "${newTask.title}" และแจ้งเตือนครบทั้ง 3 ระดับสายบังคับบัญชาแล้ว`,
        data: newTask
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถสร้างรายการติดตามงานได้'
      });
    }
  });

  // POST /api/smart-notifications/export
  // ส่งสรุปรายงานแจ้งเตือนเข้า LINE หรือ Telegram (สำหรับหัวหน้ากลุ่มงานและแอดมินหลัก)
  router.post('/smart-notifications/export', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    if (!canExportExternalReports(caller)) {
      return res.status(403).json({
        success: false,
        error: 'การส่งออกสรุปรายงานเข้า LINE / Telegram สงวนสิทธิ์เฉพาะหัวหน้ากลุ่มงานและผู้ดูแลระบบ'
      });
    }

    try {
      const channel: 'LINE' | 'TELEGRAM' =
        String(req.body?.channel || 'LINE').toUpperCase() === 'TELEGRAM' ? 'TELEGRAM' : 'LINE';
      const departmentId = String(req.body?.department_id || 'ALL').trim();

      const allTasks = await loadTasks();
      const filteredTasks =
        departmentId && departmentId !== 'ALL'
          ? allTasks.filter((t) => t.department_id === departmentId)
          : allTasks;

      const scopeLabel =
        departmentId && departmentId !== 'ALL' && DEPARTMENT_DIRECTORY[departmentId]
          ? DEPARTMENT_DIRECTORY[departmentId].name_th
          : 'ทุกกลุ่มงาน (ทั้ง 5 กลุ่มงานของวิทยาลัยฯ)';

      const now = new Date().toISOString();
      const formattedMessage = buildExecutiveLineSummaryText({
        tasks: filteredTasks,
        scopeLabel,
        senderName: caller.full_name,
        generatedAt: now
      });

      let deliveryMode: 'API_SENT' | 'READY_TO_SHARE' = 'READY_TO_SHARE';

      // Attempt real server-side API push if environment credentials are configured
      if (channel === 'LINE') {
        const lineChannelToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;
        const lineTargetId = process.env.LINE_TARGET_ID;
        const lineNotifyToken = process.env.LINE_NOTIFY_TOKEN;

        if (lineChannelToken && lineTargetId) {
          try {
            const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${lineChannelToken}`
              },
              body: JSON.stringify({
                to: lineTargetId,
                messages: [{ type: 'text', text: formattedMessage.slice(0, 4900) }]
              })
            });
            if (lineRes.ok) deliveryMode = 'API_SENT';
          } catch {
            // Fall back to ready-to-share payload cleanly
          }
        } else if (lineNotifyToken) {
          try {
            const form = new URLSearchParams();
            form.append('message', `\n${formattedMessage.slice(0, 990)}`);
            const notifyRes = await fetch('https://notify-api.line.me/api/notify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                Authorization: `Bearer ${lineNotifyToken}`
              },
              body: form.toString()
            });
            if (notifyRes.ok) deliveryMode = 'API_SENT';
          } catch {
            // Fall back to ready-to-share payload cleanly
          }
        }
      } else if (channel === 'TELEGRAM') {
        const tgHubCfg = await loadTelegramHubConfig();
        const { token: tgBotToken, chatId: tgChatId } = resolveTelegramCredentials(
          tgHubCfg,
          departmentId,
          typeof req.body?.bot_token === 'string' ? req.body.bot_token : undefined,
          typeof req.body?.chat_id === 'string' ? req.body.chat_id : undefined
        );
        if (tgBotToken && tgChatId) {
          try {
            const tgRes = await fetch(
              `https://api.telegram.org/bot${encodeURIComponent(tgBotToken)}/sendMessage`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: tgChatId,
                  text: formattedMessage.slice(0, 4000)
                })
              }
            );
            if (tgRes.ok) deliveryMode = 'API_SENT';
          } catch {
            // Fall back to ready-to-share payload cleanly
          }
        }
      }

      const pendingCount = filteredTasks.filter((t) => t.status === 'PENDING').length;
      const overdueCount = filteredTasks.filter((t) => t.status === 'OVERDUE').length;
      const completedCount = filteredTasks.filter((t) => t.status === 'COMPLETED').length;

      const exportLog: SmartNotificationExportLog = {
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        channel,
        scope_label: scopeLabel,
        department_id: departmentId,
        pending_count: pendingCount,
        overdue_count: overdueCount,
        completed_count: completedCount,
        delivery_mode: deliveryMode,
        sent_by: caller.full_name,
        sent_by_role: caller.position_title || caller.role_code,
        sent_at: now,
        message_preview: formattedMessage.slice(0, 260)
      };

      await dbInsertEntry(
        EXPORT_DOMAIN,
        EXPORT_ENTRY_TYPE,
        `ส่งสรุปรายงานแจ้งเตือนเข้า ${channel} (${scopeLabel})`,
        deliveryMode,
        exportLog,
        caller.id
      );

      await deps.addAuditLog({
        id: `log-sn-exp-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: `SMART_NOTIFICATION_EXPORT_${channel}`,
        target_type: 'DATA_RECORD',
        target_id: exportLog.id,
        details: {
          channel,
          scope_label: scopeLabel,
          pending_count: pendingCount,
          overdue_count: overdueCount,
          delivery_mode: deliveryMode
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      const encodedMsg = encodeURIComponent(formattedMessage);
      const lineShareUrl = `https://line.me/R/share?text=${encodedMsg}`;
      const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent('https://mis.taksinrayong.ac.th')}&text=${encodedMsg}`;

      return res.json({
        success: true,
        message:
          deliveryMode === 'API_SENT'
            ? `ส่งสรุปรายงานแจ้งเตือนเข้ากลุ่ม ${channel} ของผู้บริหาร/หัวหน้ากลุ่มงานสำเร็จแล้ว`
            : `จัดเตรียมและบันทึกสรุปรายงานแจ้งเตือนสำหรับ ${channel} เรียบร้อยแล้ว (พร้อมคัดลอกหรือส่งเข้ากลุ่มทันที)`,
        data: {
          delivery_mode: deliveryMode,
          formatted_message: formattedMessage,
          line_share_url: lineShareUrl,
          telegram_share_url: telegramShareUrl,
          export_log: exportLog
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถส่งออกสรุปรายงานแจ้งเตือนได้'
      });
    }
  });

  // GET /api/smart-notifications/telegram-config
  router.get('/smart-notifications/telegram-config', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const cfg = await loadTelegramHubConfig();
      const envToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
      const envChatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
      const effectiveToken = cfg.bot_token || envToken;

      return res.json({
        success: true,
        data: {
          has_bot_token: Boolean(effectiveToken),
          has_saved_bot_token: Boolean(cfg.bot_token),
          has_env_bot_token: Boolean(envToken),
          bot_token_masked: effectiveToken ? maskTelegramToken(effectiveToken) : '',
          bot_username: cfg.bot_username,
          enabled: cfg.enabled,
          department_chat_ids: {
            ...cfg.department_chat_ids,
            ALL: cfg.department_chat_ids.ALL || envChatId
          },
          updated_at: cfg.updated_at,
          updated_by: cfg.updated_by,
          last_test_at: cfg.last_test_at,
          last_test_status: cfg.last_test_status,
          last_test_detail: cfg.last_test_detail,
          can_export_external: canExportExternalReports(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถโหลดการตั้งค่า Telegram Bot Hub ได้'
      });
    }
  });

  // PUT /api/smart-notifications/telegram-config
  router.put('/smart-notifications/telegram-config', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const existing = await loadTelegramHubConfig();
      const incomingToken = String(req.body?.bot_token ?? '').trim();
      const clearBotToken = Boolean(req.body?.clear_bot_token);
      const nextToken = clearBotToken ? '' : incomingToken || existing.bot_token;

      const nextChatIds: Record<string, string> = { ...existing.department_chat_ids };
      if (req.body?.department_chat_ids && typeof req.body.department_chat_ids === 'object') {
        for (const key of Object.keys(DEFAULT_TELEGRAM_CHAT_IDS)) {
          if (key in req.body.department_chat_ids) {
            nextChatIds[key] = String(req.body.department_chat_ids[key] ?? '').trim();
          }
        }
      }

      let detectedBotUsername = existing.bot_username;
      if (incomingToken) {
        try {
          const meRes = await fetch(
            `https://api.telegram.org/bot${encodeURIComponent(incomingToken)}/getMe`
          );
          if (meRes.ok) {
            const meJson = (await meRes.json()) as { ok?: boolean; result?: { username?: string } };
            if (meJson.ok && meJson.result?.username) {
              detectedBotUsername = meJson.result.username;
            }
          }
        } catch {
          // Non-fatal if offline or network blocked; still persist config
        }
      }

      const now = new Date().toISOString();
      const updated: TelegramBotHubConfig = {
        bot_token: nextToken,
        bot_username: clearBotToken ? '' : detectedBotUsername,
        enabled: req.body?.enabled !== false,
        department_chat_ids: nextChatIds,
        updated_at: now,
        updated_by: caller.full_name,
        last_test_at: existing.last_test_at,
        last_test_status: existing.last_test_status,
        last_test_detail: existing.last_test_detail
      };

      await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, updated);

      await deps.addAuditLog({
        id: `log-tg-cfg-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'TELEGRAM_BOT_HUB_CONFIG_SAVED',
        target_type: 'CONFIG_UPDATE',
        target_id: TELEGRAM_HUB_SETTING_KEY,
        details: {
          has_bot_token: Boolean(updated.bot_token),
          configured_departments: Object.entries(updated.department_chat_ids)
            .filter(([, val]) => Boolean(val))
            .map(([k]) => k)
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      const envToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
      const effectiveToken = updated.bot_token || envToken;

      return res.json({
        success: true,
        message: 'บันทึกการตั้งค่า Telegram Bot Token และ Chat ID กลุ่มงานลงฐานข้อมูลสำเร็จ',
        data: {
          has_bot_token: Boolean(effectiveToken),
          has_saved_bot_token: Boolean(updated.bot_token),
          has_env_bot_token: Boolean(envToken),
          bot_token_masked: effectiveToken ? maskTelegramToken(effectiveToken) : '',
          bot_username: updated.bot_username,
          enabled: updated.enabled,
          department_chat_ids: updated.department_chat_ids,
          updated_at: updated.updated_at,
          updated_by: updated.updated_by,
          last_test_at: updated.last_test_at,
          last_test_status: updated.last_test_status,
          last_test_detail: updated.last_test_detail,
          can_export_external: canExportExternalReports(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถบันทึกการตั้งค่า Telegram Bot Hub ได้'
      });
    }
  });

  // POST /api/smart-notifications/telegram-test
  router.post('/smart-notifications/telegram-test', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const existing = await loadTelegramHubConfig();
      const departmentId = String(req.body?.department_id || 'ALL').trim() || 'ALL';
      const overrideToken = String(req.body?.bot_token ?? '').trim();
      const overrideChatId = String(req.body?.chat_id ?? '').trim();

      // Persist latest Chat IDs / Token if passed in the test payload
      const nextChatIds: Record<string, string> = { ...existing.department_chat_ids };
      if (req.body?.department_chat_ids && typeof req.body.department_chat_ids === 'object') {
        for (const key of Object.keys(DEFAULT_TELEGRAM_CHAT_IDS)) {
          if (key in req.body.department_chat_ids) {
            nextChatIds[key] = String(req.body.department_chat_ids[key] ?? '').trim();
          }
        }
      }
      if (overrideChatId) {
        nextChatIds[departmentId] = overrideChatId;
      }

      const tokenToUse =
        overrideToken || existing.bot_token || String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
      const chatIdToUse =
        overrideChatId ||
        nextChatIds[departmentId] ||
        nextChatIds.ALL ||
        String(process.env.TELEGRAM_CHAT_ID || '').trim();

      if (!tokenToUse) {
        return res.status(400).json({
          success: false,
          error: 'กรุณากรอก Telegram Bot Token จาก @BotFather ก่อนทดสอบส่งข้อความ'
        });
      }
      if (!chatIdToUse) {
        return res.status(400).json({
          success: false,
          error: 'กรุณากรอก Chat ID ของกลุ่มงานที่ต้องการทดสอบก่อนส่งข้อความ'
        });
      }

      const scopeLabel =
        departmentId !== 'ALL' && DEPARTMENT_DIRECTORY[departmentId]
          ? DEPARTMENT_DIRECTORY[departmentId].name_th
          : 'ห้องรวมผู้บริหาร / ทุกกลุ่มงาน';

      const customMsg = String(req.body?.message || '').trim();
      const testText =
        customMsg ||
        [
          '🔔 ทดสอบการเชื่อมต่อ Telegram Bot Hub (Test Connection)',
          'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
          `กลุ่มงานเป้าหมาย: ${scopeLabel}`,
          `Chat ID: ${chatIdToUse}`,
          `ผู้ทดสอบ: ${caller.full_name}`,
          `เวลา: ${formatThaiDateTime(new Date().toISOString())} น.`
        ].join('\n');

      let botUsername = existing.bot_username;
      try {
        const meRes = await fetch(
          `https://api.telegram.org/bot${encodeURIComponent(tokenToUse)}/getMe`
        );
        if (meRes.ok) {
          const meJson = (await meRes.json()) as { ok?: boolean; result?: { username?: string } };
          if (meJson.ok && meJson.result?.username) {
            botUsername = meJson.result.username;
          }
        }
      } catch {
        // Continue to sendMessage check
      }

      const tgRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(tokenToUse)}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatIdToUse,
            text: testText.slice(0, 4000)
          })
        }
      );
      const tgJson = (await tgRes.json().catch(() => ({}))) as {
        ok?: boolean;
        description?: string;
        result?: {
          message_id?: number;
          chat?: { title?: string; username?: string; id?: number | string };
        };
      };

      const now = new Date().toISOString();
      const isOk = Boolean(tgRes.ok && tgJson.ok);
      const chatTitle =
        tgJson.result?.chat?.title ||
        tgJson.result?.chat?.username ||
        String(tgJson.result?.chat?.id || chatIdToUse);
      const detailMsg = isOk
        ? `ส่งข้อความเข้า "${chatTitle}" สำเร็จ (Message ID: ${tgJson.result?.message_id ?? '-'})`
        : tgJson.description || `Telegram Bot API ตอบกลับ HTTP ${tgRes.status}`;

      const updated: TelegramBotHubConfig = {
        ...existing,
        bot_token: overrideToken || existing.bot_token,
        bot_username: botUsername,
        department_chat_ids: nextChatIds,
        updated_at: now,
        updated_by: caller.full_name,
        last_test_at: now,
        last_test_status: isOk ? 'SUCCESS' : 'FAILED',
        last_test_detail: detailMsg
      };
      await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, updated).catch(() => {});

      if (!isOk) {
        return res.status(400).json({
          success: false,
          error: `เชื่อมต่อ Telegram ไม่สำเร็จ: ${detailMsg}`,
          data: {
            ok: false,
            chat_id: chatIdToUse,
            bot_username: botUsername,
            error_description: detailMsg
          }
        });
      }

      return res.json({
        success: true,
        message: `ทดสอบส่งข้อความเข้า Telegram สำเร็จ (${chatTitle})`,
        data: {
          ok: true,
          message_id: tgJson.result?.message_id ?? null,
          chat_title: chatTitle,
          chat_id: chatIdToUse,
          bot_username: botUsername,
          detail: detailMsg,
          tested_at: now
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถเชื่อมต่อ Telegram Bot API ได้ในขณะนี้'
      });
    }
  });

  return router;
}
