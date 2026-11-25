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
import { GoogleGenAI } from '@google/genai';
import {
  dbGetSetting,
  dbSetSetting,
  dbListEntries,
  dbInsertEntry,
  dbListTaskNotifications,
  dbInsertTaskNotification,
  dbMarkTaskNotificationCompletedByTitle,
  dbGetRealStats,
  dbListUsers,
  dbListStudents,
  dbListMajors,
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

export interface TelegramBotCommandLog {
  id: string;
  command: string;
  raw_text: string;
  chat_id: string;
  from_name: string;
  source: 'WEBHOOK' | 'POLLING' | 'MANUAL_TEST';
  status: 'REPLIED' | 'SKIPPED_DISABLED' | 'FAILED' | 'PREVIEW_ONLY';
  reply_preview: string;
  processed_at: string;
}

export interface TelegramAiChatLog {
  id: string;
  question: string;
  answer: string;
  chat_id: string;
  chat_type: string;
  from_name: string;
  source: 'WEBHOOK' | 'POLLING' | 'SANDBOX_TEST';
  status: 'REPLIED' | 'TEST_OK' | 'SKIPPED_DISABLED' | 'FAILED';
  model: string;
  latency_ms: number;
  grounded_summary: string;
  processed_at: string;
}

export interface TelegramBotHubConfig {
  bot_token: string;
  bot_username: string;
  enabled: boolean;
  auto_reply_enabled: boolean;
  ai_responder_enabled: boolean;
  last_update_offset: number;
  department_chat_ids: Record<string, string>;
  updated_at: string;
  updated_by: string;
  last_test_at: string | null;
  last_test_status: 'SUCCESS' | 'FAILED' | null;
  last_test_detail: string | null;
  last_command_at: string | null;
  last_command_text: string | null;
  command_logs: TelegramBotCommandLog[];
  ai_chat_logs: TelegramAiChatLog[];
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
    const rawLogs = Array.isArray(raw?.command_logs) ? raw.command_logs : [];
    const safeLogs: TelegramBotCommandLog[] = rawLogs
      .filter((item): item is TelegramBotCommandLog => Boolean(item && typeof item.command === 'string'))
      .slice(0, 15);

    const rawAiLogs = Array.isArray(raw?.ai_chat_logs) ? raw.ai_chat_logs : [];
    const safeAiLogs: TelegramAiChatLog[] = rawAiLogs
      .filter((item): item is TelegramAiChatLog => Boolean(item && typeof item.question === 'string'))
      .slice(0, 30);

    return {
      bot_token: typeof raw?.bot_token === 'string' ? raw.bot_token.trim() : '',
      bot_username: typeof raw?.bot_username === 'string' ? raw.bot_username.trim() : '',
      enabled: raw?.enabled !== false,
      auto_reply_enabled: raw?.auto_reply_enabled !== false,
      ai_responder_enabled: raw?.ai_responder_enabled !== false,
      last_update_offset:
        typeof raw?.last_update_offset === 'number' && Number.isFinite(raw.last_update_offset)
          ? raw.last_update_offset
          : 0,
      department_chat_ids: deptIds,
      updated_at: typeof raw?.updated_at === 'string' ? raw.updated_at : '',
      updated_by: typeof raw?.updated_by === 'string' ? raw.updated_by : '',
      last_test_at: typeof raw?.last_test_at === 'string' ? raw.last_test_at : null,
      last_test_status:
        raw?.last_test_status === 'SUCCESS' || raw?.last_test_status === 'FAILED'
          ? raw.last_test_status
          : null,
      last_test_detail: typeof raw?.last_test_detail === 'string' ? raw.last_test_detail : null,
      last_command_at: typeof raw?.last_command_at === 'string' ? raw.last_command_at : null,
      last_command_text: typeof raw?.last_command_text === 'string' ? raw.last_command_text : null,
      command_logs: safeLogs,
      ai_chat_logs: safeAiLogs
    };
  };

  const normalizeTelegramCommand = (rawText: string): string => {
    const firstToken = String(rawText || '').trim().split(/\s+/)[0] || '';
    if (!firstToken.startsWith('/')) return '';
    return firstToken.split('@')[0].toLowerCase();
  };

  const buildTelegramBotCommandReply = async (
    rawText: string
  ): Promise<{ matched: boolean; command: string; replyText: string }> => {
    const cmd = normalizeTelegramCommand(rawText);
    const nowStr = formatThaiDateTime(new Date().toISOString());

    if (cmd === '/start' || cmd === '/help') {
      const replyText = [
        '🤖 เมนูคำสั่งและผู้ช่วย AI อัจฉริยะ TRCT MIS (@TRCTRAYONG_bot)',
        'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        '--------------------------------',
        '📌 คำสั่งพื้นฐานที่บอทรองรับ:',
        '• /start หรือ /help — แสดงเมนูคำสั่งที่บอทรองรับ',
        '• /status — สรุปงานค้าง งานเกินกำหนด และงานที่ดำเนินการแล้วส่งกลับทันที',
        '• /summary — สรุปยอดผู้เรียน บุคลากร และการเบิกจ่ายงบประมาณส่งกลับทันที',
        '--------------------------------',
        '🧠 ถาม-ตอบด้วย AI ข้อมูลเฉพาะภายในวิทยาลัยฯ:',
        'พิมพ์คำถามเป็นภาษาไทยได้เลย เช่น งานค้างกลุ่มงาน, ยอดผู้เรียน/บุคลากร, โครงการ/งบประมาณ, ตารางสอน หรือผลกีฬาสี',
        `🕒 อัปเดตเมื่อ: ${nowStr} น.`
      ].join('\n');
      return { matched: true, command: cmd, replyText };
    }

    if (cmd === '/status') {
      const tasks = await loadTasks();
      const totalCount = tasks.length;
      const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;
      const pendingCount = tasks.filter((t) => t.status === 'PENDING').length;
      const overdueCount = tasks.filter((t) => t.status === 'OVERDUE').length;
      const openCount = pendingCount + overdueCount;
      const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

      const deptLines = Object.values(DEPARTMENT_DIRECTORY).map((dept) => {
        const deptTasks = tasks.filter((t) => t.department_id === dept.id);
        const deptOpen = deptTasks.filter((t) => t.status !== 'COMPLETED').length;
        const deptDone = deptTasks.filter((t) => t.status === 'COMPLETED').length;
        return `• ${dept.name_th}: ค้าง ${deptOpen} | เสร็จสิ้น ${deptDone}`;
      });

      const urgentTasks = tasks
        .filter((t) => t.status !== 'COMPLETED')
        .sort((a, b) => {
          if (a.status === 'OVERDUE' && b.status !== 'OVERDUE') return -1;
          if (a.status !== 'OVERDUE' && b.status === 'OVERDUE') return 1;
          return 0;
        })
        .slice(0, 3);

      const lines: string[] = [
        '📊 สรุปสถานะงาน Smart Notification Center (/status)',
        'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        '--------------------------------',
        `📋 งานทั้งหมดในระบบ: ${totalCount} รายการ`,
        `✅ ดำเนินการแล้ว: ${completedCount} รายการ (${completionPct}%)`,
        `⏳ งานค้างดำเนินการ (รวมเกินกำหนด): ${openCount} รายการ`,
        `   ├─ รอดำเนินการ (Pending): ${pendingCount} รายการ`,
        `   └─ เกินกำหนด (Overdue): ${overdueCount} รายการ`,
        '--------------------------------',
        '🏢 แยกตามกลุ่มงาน:',
        ...deptLines
      ];

      if (urgentTasks.length > 0) {
        lines.push('--------------------------------');
        lines.push('🚨 รายการค้างเร่งด่วนล่าสุด:');
        urgentTasks.forEach((t, idx) => {
          const badge = t.status === 'OVERDUE' ? '🔴 เกินกำหนด' : '🟡 รอดำเนินการ';
          lines.push(`${idx + 1}. ${t.title} (${badge}) — ${t.assignee_name}`);
        });
      }

      lines.push('--------------------------------');
      lines.push(`🕒 ข้อมูล ณ ${nowStr} น.`);
      return { matched: true, command: '/status', replyText: lines.join('\n') };
    }

    if (cmd === '/summary') {
      const [
        realStats,
        users,
        students,
        personnelDirState,
        admissionEntries,
        budgetEncumbrances,
        strategicPlans,
        collegeProjects
      ] = await Promise.all([
        dbGetRealStats().catch(() => null),
        dbListUsers().catch(() => [] as EnrichedUser[]),
        dbListStudents().catch(() => []),
        dbGetSetting<any>('personnel_directory_state', null).catch(() => null),
        dbListEntries<any>('operations', 'admission').catch(() => []),
        dbListEntries<any>('operations', 'budget_encumbrance').catch(() => []),
        dbGetSetting<any[]>('planning_strategic_budget_v1', []).catch(() => []),
        dbGetSetting<any[]>('planning_college_projects_v1', []).catch(() => [])
      ]);

      // 1) Students summary (PostgreSQL students table -> fallback admission entries)
      const totalStudents =
        students.length > 0
          ? students.length
          : Number(realStats?.total_students || 0) || admissionEntries.length;
      const pvcCount = students.filter((s) => String(s.level || '').includes('ปวช')).length;
      const pvsCount = students.filter((s) => String(s.level || '').includes('ปวส')).length;

      // 2) Personnel / Staff summary (active non-student/non-parent accounts + personnel directory)
      const activeUsers = users.filter((u) => u.is_active !== false);
      const staffAccounts = activeUsers.filter(
        (u) => !['STUDENT', 'PARENT', 'EXTERNAL_PATRON'].includes(u.role_code)
      );
      const dirPersonnel = Array.isArray(personnelDirState?.personnel)
        ? personnelDirState.personnel
        : [];
      const uniqueStaffNames = new Set<string>(
        staffAccounts.map((u) => String(u.full_name || '').trim()).filter(Boolean)
      );
      for (const p of dirPersonnel) {
        const name = String(p?.full_name || p?.name || '').trim();
        if (name) uniqueStaffNames.add(name);
      }
      const totalPersonnel = Math.max(staffAccounts.length, uniqueStaffNames.size);
      const execCount = staffAccounts.filter((u) =>
        ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(u.role_code)
      ).length;

      // 3) Budget & Disbursement summary
      const fiscalPlans = Array.isArray(strategicPlans)
        ? strategicPlans.filter((p) => p?.plan_type === 'FISCAL_YEAR')
        : [];
      const activePlanPool =
        fiscalPlans.length > 0
          ? fiscalPlans
          : Array.isArray(strategicPlans)
          ? strategicPlans
          : [];

      let allocatedBudget = 0;
      let disbursedBudget = 0;
      let budgetSourceLabel = 'แผนงบประมาณประจำปี';

      if (Array.isArray(budgetEncumbrances) && budgetEncumbrances.length > 0) {
        allocatedBudget = budgetEncumbrances.reduce(
          (sum, b) => sum + Number(b?.total_allocated || 0),
          0
        );
        disbursedBudget = budgetEncumbrances.reduce(
          (sum, b) => sum + Number(b?.disbursed_amount || 0) + Number(b?.encumbered_amount || 0),
          0
        );
        budgetSourceLabel = `ทะเบียนคุมงบประมาณ (${budgetEncumbrances.length} รายการ)`;
      }

      if (allocatedBudget === 0 && activePlanPool.length > 0) {
        allocatedBudget = activePlanPool.reduce(
          (sum, p) => sum + Number(p?.allocated_budget || 0),
          0
        );
        disbursedBudget = activePlanPool.reduce(
          (sum, p) => sum + Number(p?.disbursed_budget || 0),
          0
        );
        budgetSourceLabel = `แผนปฏิบัติการและงบประมาณ (${activePlanPool.length} แผน)`;
      }

      const projectAllocated = Array.isArray(collegeProjects)
        ? collegeProjects.reduce((sum, p) => sum + Number(p?.allocated_budget || 0), 0)
        : 0;
      const projectSpent = Array.isArray(collegeProjects)
        ? collegeProjects.reduce((sum, p) => sum + Number(p?.spent_budget || 0), 0)
        : 0;

      if (allocatedBudget === 0 && projectAllocated > 0) {
        allocatedBudget = projectAllocated;
        disbursedBudget = projectSpent;
        budgetSourceLabel = `งบประมาณโครงการวิทยาลัย (${collegeProjects.length} โครงการ)`;
      }

      const remainingBudget = Math.max(0, allocatedBudget - disbursedBudget);
      const disbursementPct =
        allocatedBudget > 0 ? Number(((disbursedBudget / allocatedBudget) * 100).toFixed(1)) : 0;

      const fmtNum = (n: number) => Number(n || 0).toLocaleString('th-TH');
      const lines = [
        '🏛️ สรุปข้อมูลภาพรวมวิทยาลัยฯ (/summary)',
        'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        '--------------------------------',
        `🎓 จำนวนผู้เรียนทั้งหมด: ${fmtNum(totalStudents)} คน`,
        ...(pvcCount > 0 || pvsCount > 0
          ? [`   └─ ระดับ ปวช. ${fmtNum(pvcCount)} คน | ระดับ ปวส. ${fmtNum(pvsCount)} คน`]
          : []),
        `👨‍🏫 จำนวนบุคลากรและผู้บริหาร: ${fmtNum(totalPersonnel)} คน`,
        `   └─ ผู้บริหาร/หัวหน้ากลุ่มงาน ${fmtNum(execCount)} คน | บัญชีผู้ใช้ในระบบ ${fmtNum(activeUsers.length)} บัญชี`,
        '--------------------------------',
        `💰 การเบิกจ่ายงบประมาณ (${budgetSourceLabel}):`,
        `   • งบประมาณที่ได้รับจัดสรร: ${fmtNum(allocatedBudget)} บาท`,
        `   • เบิกจ่าย/ก่อหนี้ผูกพันแล้ว: ${fmtNum(disbursedBudget)} บาท (${disbursementPct}%)`,
        `   • งบประมาณคงเหลือ: ${fmtNum(remainingBudget)} บาท`,
        ...(projectAllocated > 0 && allocatedBudget !== projectAllocated
          ? [
              `   • งบโครงการสถานศึกษา: เบิกจ่ายแล้ว ${fmtNum(projectSpent)} / ${fmtNum(projectAllocated)} บาท`
            ]
          : []),
        '--------------------------------',
        `🕒 ดึงข้อมูลจริงจาก PostgreSQL ณ ${nowStr} น.`
      ];
      return { matched: true, command: '/summary', replyText: lines.join('\n') };
    }

    return { matched: false, command: cmd, replyText: '' };
  };

  const sendTelegramTextMessage = async (
    token: string,
    chatId: string,
    text: string,
    replyToMessageId?: number
  ): Promise<{ ok: boolean; status: number; description: string; message_id: number | null }> => {
    const tgRes = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: text.slice(0, 4000),
          ...(replyToMessageId ? { reply_to_message_id: replyToMessageId } : {})
        })
      }
    );
    const tgJson = (await tgRes.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    };
    return {
      ok: Boolean(tgRes.ok && tgJson.ok),
      status: tgRes.status,
      description: tgJson.description || (tgRes.ok ? 'OK' : `HTTP ${tgRes.status}`),
      message_id: tgJson.result?.message_id ?? null
    };
  };

  const buildCollegeInternalRagContext = async (): Promise<{
    contextText: string;
    summaryLabel: string;
  }> => {
    const [
      tasks,
      realStats,
      users,
      students,
      majors,
      personnelDirState,
      admissionEntries,
      budgetEncumbrances,
      projectEntries,
      strategicPlans,
      collegeProjects,
      timetableSubState,
      edusmartSlots,
      sportsState
    ] = await Promise.all([
      loadTasks().catch(() => [] as SmartNotificationTask[]),
      dbGetRealStats().catch(() => null),
      dbListUsers().catch(() => [] as EnrichedUser[]),
      dbListStudents().catch(() => []),
      dbListMajors().catch(() => []),
      dbGetSetting<any>('personnel_directory_state', null).catch(() => null),
      dbListEntries<any>('operations', 'admission').catch(() => []),
      dbListEntries<any>('operations', 'budget_encumbrance').catch(() => []),
      dbListEntries<any>('operations', 'project').catch(() => []),
      dbGetSetting<any[]>('planning_strategic_budget_v1', []).catch(() => []),
      dbGetSetting<any[]>('planning_college_projects_v1', []).catch(() => []),
      dbGetSetting<any>('trct_academic_timetable_dual_checkin_sub_v1', null).catch(() => null),
      dbListEntries<any>('edusmart', 'timetable_slot').catch(() => []),
      dbGetSetting<any>('trct_intramural_sports_v1', null).catch(() => null)
    ]);

    const fmtNum = (n: unknown) => Number(n || 0).toLocaleString('th-TH');
    const sections: string[] = [];

    // 1. College General Info & 5 Departments
    sections.push(
      [
        '=== 1. ข้อมูลพื้นฐานวิทยาลัยฯ และโครงสร้าง 5 กลุ่มงาน ===',
        'ชื่อสถานศึกษา: วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (สังกัด อบจ.ระยอง)',
        'บัญชี Telegram Bot: @TRCTRAYONG_bot',
        ...Object.values(DEPARTMENT_DIRECTORY).map(
          (d) => `- ${d.name_th} (รหัส ${d.id}) | หัวหน้ากลุ่มงาน: ${d.head_name}`
        )
      ].join('\n')
    );

    // 2. Smart Notification Tasks (งานค้าง / เกินกำหนด / เสร็จแล้ว)
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED');
    const pendingTasks = tasks.filter((t) => t.status === 'PENDING');
    const overdueTasks = tasks.filter((t) => t.status === 'OVERDUE');
    const deptTaskSummary = Object.values(DEPARTMENT_DIRECTORY).map((d) => {
      const dt = tasks.filter((t) => t.department_id === d.id);
      return `- ${d.name_th}: ทั้งหมด ${dt.length} | ค้าง/เกินกำหนด ${dt.filter((x) => x.status !== 'COMPLETED').length} | เสร็จแล้ว ${dt.filter((x) => x.status === 'COMPLETED').length}`;
    });
    const taskLines = tasks.slice(0, 35).map((t) => {
      const st =
        t.status === 'COMPLETED'
          ? 'ดำเนินการแล้ว'
          : t.status === 'OVERDUE'
          ? 'เกินกำหนด'
          : 'รอดำเนินการ/ค้าง';
      return `- [${t.task_code}] ${t.title} | สถานะ: ${st} | กลุ่มงาน: ${t.department_name} | ผู้รับผิดชอบ: ${t.assignee_name} (${t.assignee_position}) | กำหนดส่ง: ${t.due_date ? formatThaiDateTime(t.due_date) : '-'}${t.completed_by ? ` | บันทึกเสร็จโดย: ${t.completed_by}` : ''}`;
    });
    sections.push(
      [
        '=== 2. สถานะงาน Smart Notification Center ===',
        `รวมทั้งหมด ${tasks.length} รายการ | ดำเนินการแล้ว ${completedTasks.length} รายการ | รอดำเนินการ ${pendingTasks.length} รายการ | เกินกำหนด ${overdueTasks.length} รายการ`,
        'สรุปรายกลุ่มงาน:',
        ...deptTaskSummary,
        'รายละเอียดรายการงาน:',
        ...(taskLines.length > 0 ? taskLines : ['- ไม่มีรายการงานในฐานข้อมูล'])
      ].join('\n')
    );

    // 3. Students, Majors & Personnel
    const totalStudents =
      students.length > 0
        ? students.length
        : Number(realStats?.total_students || 0) || admissionEntries.length;
    const pvcCount = students.filter((s) => String(s.level || '').includes('ปวช')).length;
    const pvsCount = students.filter((s) => String(s.level || '').includes('ปวส')).length;

    const activeUsers = users.filter((u) => u.is_active !== false);
    const staffAccounts = activeUsers.filter(
      (u) => !['STUDENT', 'PARENT', 'EXTERNAL_PATRON'].includes(u.role_code)
    );
    const dirPersonnel = Array.isArray(personnelDirState?.personnel) ? personnelDirState.personnel : [];
    const staffNameSet = new Set<string>(
      staffAccounts.map((u) => String(u.full_name || '').trim()).filter(Boolean)
    );
    for (const p of dirPersonnel) {
      const nm = String(p?.full_name || p?.name || '').trim();
      if (nm) staffNameSet.add(nm);
    }
    const totalPersonnel = Math.max(staffAccounts.length, staffNameSet.size);
    const majorLines = majors
      .slice(0, 20)
      .map(
        (m) =>
          `- ${m.major_name_th} (${m.major_code}) ระดับ ${m.level} กลุ่ม ${m.class_group} | นักเรียน ${m.student_count ?? 0} คน | ครูที่ปรึกษา: ${m.advisor_name || '-'}`
      );
    const keyStaffLines = staffAccounts
      .slice(0, 25)
      .map(
        (u) =>
          `- ${u.full_name} | ตำแหน่ง: ${u.position_title || u.role_code} | สังกัด: ${u.department?.name_th || '-'}`
      );
    sections.push(
      [
        '=== 3. ข้อมูลผู้เรียน สาขาวิชา และบุคลากร ===',
        `จำนวนผู้เรียนทั้งหมด: ${fmtNum(totalStudents)} คน (ปวช. ${fmtNum(pvcCount)} คน, ปวส. ${fmtNum(pvsCount)} คน)`,
        `จำนวนบุคลากรและผู้บริหารทั้งหมด: ${fmtNum(totalPersonnel)} คน (บัญชีผู้ใช้งานในระบบทั้งหมด ${fmtNum(activeUsers.length)} บัญชี)`,
        `จำนวนสาขา/ห้องเรียนในระบบ: ${majors.length} กลุ่มเรียน`,
        ...(majorLines.length > 0 ? ['รายชื่อสาขาวิชาและยอดผู้เรียน:', ...majorLines] : []),
        ...(keyStaffLines.length > 0 ? ['รายชื่อผู้บริหารและบุคลากรสำคัญ:', ...keyStaffLines] : [])
      ].join('\n')
    );

    // 4. Projects & Budgets
    const plansArr = Array.isArray(strategicPlans) ? strategicPlans : [];
    const projectsArr = Array.isArray(collegeProjects) ? collegeProjects : [];
    const fiscalPlans = plansArr.filter((p) => p?.plan_type === 'FISCAL_YEAR');
    const primaryPlans = fiscalPlans.length > 0 ? fiscalPlans : plansArr;

    let allocatedBudget = 0;
    let disbursedBudget = 0;
    if (budgetEncumbrances.length > 0) {
      allocatedBudget = budgetEncumbrances.reduce(
        (s, b) => s + Number(b?.total_allocated || 0),
        0
      );
      disbursedBudget = budgetEncumbrances.reduce(
        (s, b) => s + Number(b?.disbursed_amount || 0) + Number(b?.encumbered_amount || 0),
        0
      );
    } else if (primaryPlans.length > 0) {
      allocatedBudget = primaryPlans.reduce((s, p) => s + Number(p?.allocated_budget || 0), 0);
      disbursedBudget = primaryPlans.reduce((s, p) => s + Number(p?.disbursed_budget || 0), 0);
    }

    const combinedProjects = [...projectsArr, ...projectEntries];
    const totalProjAlloc = combinedProjects.reduce(
      (s, p) => s + Number(p?.allocated_budget || 0),
      0
    );
    const totalProjSpent = combinedProjects.reduce(
      (s, p) => s + Number(p?.spent_budget || 0),
      0
    );
    if (allocatedBudget === 0 && totalProjAlloc > 0) {
      allocatedBudget = totalProjAlloc;
      disbursedBudget = totalProjSpent;
    }

    const planLines = plansArr.slice(0, 15).map(
      (p) =>
        `- [${p.plan_code}] ${p.title} (${p.period_label || p.plan_type}) | รับผิดชอบ: ${p.responsible_dept} | งบจัดสรร ${fmtNum(p.allocated_budget)} บาท | เบิกจ่ายแล้ว ${fmtNum(p.disbursed_budget)} บาท (${p.progress_percent ?? 0}%)`
    );
    const projLines = combinedProjects.slice(0, 15).map(
      (p) =>
        `- [${p.project_code || p.id}] ${p.title} | ผู้รับผิดชอบ: ${p.project_owner || '-'} (${p.responsible_dept || '-'}) | งบ ${fmtNum(p.allocated_budget)} บาท | ใช้จ่ายแล้ว ${fmtNum(p.spent_budget)} บาท | สถานะ: ${p.status || '-'}`
    );
    const encLines = budgetEncumbrances.slice(0, 10).map(
      (b) =>
        `- ${b.budget_name || b.title || b.id}: จัดสรร ${fmtNum(b.total_allocated)} บาท | เบิกจ่าย ${fmtNum(b.disbursed_amount)} บาท | ผูกพัน ${fmtNum(b.encumbered_amount)} บาท`
    );

    sections.push(
      [
        '=== 4. ข้อมูลโครงการและงบประมาณ ===',
        `สรุปงบประมาณหลัก: ได้รับจัดสรร ${fmtNum(allocatedBudget)} บาท | เบิกจ่าย/ผูกพันแล้ว ${fmtNum(disbursedBudget)} บาท | คงเหลือ ${fmtNum(Math.max(0, allocatedBudget - disbursedBudget))} บาท (${allocatedBudget > 0 ? ((disbursedBudget / allocatedBudget) * 100).toFixed(1) : '0'}%)`,
        ...(encLines.length > 0 ? ['รายการทะเบียนคุมงบประมาณ:', ...encLines] : []),
        ...(planLines.length > 0 ? ['รายการแผนปฏิบัติการและแผนยุทธศาสตร์:', ...planLines] : []),
        ...(projLines.length > 0 ? ['รายการโครงการวิทยาลัย:', ...projLines] : [])
      ].join('\n')
    );

    // 5. Timetable & Substitute Teaching
    const subSlots = Array.isArray(timetableSubState?.slots) ? timetableSubState.slots : [];
    const subReqs = Array.isArray(timetableSubState?.substitute_requests)
      ? timetableSubState.substitute_requests
      : [];
    const timetableLines: string[] = [];
    for (const s of subSlots.slice(0, 20)) {
      timetableLines.push(
        `- ${s.day_label || s.day_code} คาบ ${s.period_no} (${s.time_range}) | วิชา ${s.subject_code} ${s.subject_name} | ห้องเรียน: ${s.classroom} | ห้องสอน: ${s.room_no} | ผู้สอน: ${s.active_teacher_name}${s.is_substituted ? ` (สอนแทน ${s.original_teacher_name})` : ''} | เช็คอินครู: ${s.teacher_checked_in ? 'เช็คอินแล้ว' : 'ยังไม่เช็คอิน'}`
      );
    }
    for (const e of edusmartSlots.slice(0, 10)) {
      timetableLines.push(
        `- [EduSmart] ${e.day || e.day_label || ''} ${e.time_range || e.period || ''} | ${e.subject_name || e.title || ''} | สาขา/ห้อง: ${e.classroom || e.major_name || ''} | ครูผู้สอน: ${e.teacher_name || '-'}`
      );
    }
    const subReqLines = subReqs.slice(0, 10).map(
      (r: any) =>
        `- [${r.doc_no || r.id}] ${r.day_label || r.day_code} คาบ ${r.period_no} วิชา ${r.subject_name} (${r.classroom}) | มอบหมายโดย ${r.assigner_name || '-'} ให้ ${r.substitute_teacher_name || '-'} | สถานะ: ${r.status}`
    );
    sections.push(
      [
        '=== 5. ข้อมูลตารางเรียน-ตารางสอน และคำร้องสอนแทน ===',
        `จำนวนคาบสอนในระบบตารางสอน: ${subSlots.length + edusmartSlots.length} คาบ | คำร้องสอนแทน: ${subReqs.length} รายการ`,
        ...(timetableLines.length > 0 ? timetableLines : ['- ยังไม่มีข้อมูลตารางสอนบันทึกไว้ในระบบ']),
        ...(subReqLines.length > 0 ? ['รายการมอบ-รับมอบการสอนแทน:', ...subReqLines] : [])
      ].join('\n')
    );

    // 6. Intramural Sports Results
    if (sportsState && Array.isArray(sportsState.houses)) {
      const houses = sportsState.houses as any[];
      const matches = Array.isArray(sportsState.matches) ? sportsState.matches : [];
      const medals = Array.isArray(sportsState.medals) ? sportsState.medals : [];
      const houseNameMap = new Map<string, string>(houses.map((h) => [h.id, h.name]));

      const houseStandings = houses.map((h) => {
        const hMedals = medals.filter((m: any) => m.house_id === h.id);
        const gold = hMedals.filter((m: any) => m.medal_type === 'GOLD').length;
        const silver = hMedals.filter((m: any) => m.medal_type === 'SILVER').length;
        const bronze = hMedals.filter((m: any) => m.medal_type === 'BRONZE').length;
        const score = gold * 5 + silver * 3 + bronze * 1;
        return `- ${h.name} (${h.code}): ทอง ${gold} | เงิน ${silver} | ทองแดง ${bronze} | คะแนนรวมเหรียญ ${score} คะแนน | ประธานสี: ${h.chairperson_name || '-'} | ครูที่ปรึกษา: ${h.advisor_name || '-'}`;
      });

      const matchLines = matches.slice(0, 15).map((m: any) => {
        const ha = houseNameMap.get(m.house_a_id) || m.house_a_id;
        const hb = houseNameMap.get(m.house_b_id) || m.house_b_id;
        const winner =
          m.winner_house_id === 'DRAW'
            ? 'เสมอ'
            : m.winner_house_id
            ? `ชนะ: ${houseNameMap.get(m.winner_house_id) || m.winner_house_id}`
            : 'รอผล';
        return `- [${m.match_code}] ${m.sport_name} (${m.round_name}): ${ha} ${m.score_a} - ${m.score_b} ${hb} | สถานะ: ${m.status} (${winner})${m.mvp_athlete_name ? ` | MVP: ${m.mvp_athlete_name}` : ''}`;
      });

      const mvpLines = medals
        .filter((m: any) => m.is_mvp)
        .slice(0, 10)
        .map(
          (m: any) =>
            `- ${m.athlete_name} (${houseNameMap.get(m.house_id) || m.house_id}) กีฬา ${m.sport_name} — ${m.mvp_score_label || m.event_name}`
        );

      sections.push(
        [
          '=== 6. ข้อมูลผลกีฬาสีและกีฬาภายใน (Intramural Sports) ===',
          `งานแข่งขัน: ${sportsState.event_title || 'กีฬาสีภายใน'} (ปีการศึกษา ${sportsState.academic_year || '2569'})`,
          'ตารางสรุปเหรียญรางวัลแต่ละคณะสี:',
          ...houseStandings,
          ...(matchLines.length > 0 ? ['ผลการแข่งขันและโปรแกรมล่าสุด:', ...matchLines] : []),
          ...(mvpLines.length > 0 ? ['นักกีฬายอดเยี่ยม (MVP):', ...mvpLines] : [])
        ].join('\n')
      );
    } else {
      sections.push(
        '=== 6. ข้อมูลผลกีฬาสีและกีฬาภายใน ===\n- ยังไม่มีข้อมูลตารางแข่งขันหรือผลกีฬาสีบันทึกในระบบ'
      );
    }

    const summaryLabel = `งาน ${tasks.length} รายการ | นักเรียน ${totalStudents} | บุคลากร ${totalPersonnel} | แผน/โครงการ ${plansArr.length + combinedProjects.length} | ตารางสอน ${subSlots.length + edusmartSlots.length} คาบ`;
    return {
      contextText: sections.join('\n\n'),
      summaryLabel
    };
  };

  const answerQuestionWithCollegeRag = async (
    questionText: string
  ): Promise<{
    ok: boolean;
    answer: string;
    model: string;
    latencyMs: number;
    groundedSummary: string;
    statusCode?: number;
    error?: string;
  }> => {
    const startedAt = Date.now();
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return {
        ok: false,
        answer: '',
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - startedAt,
        groundedSummary: '',
        statusCode: 503,
        error:
          'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ กรุณาตรวจสอบการตั้งค่าใน Settings > Secrets'
      };
    }

    const cleanQuestion = String(questionText || '').trim();
    if (!cleanQuestion) {
      return {
        ok: false,
        answer: '',
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - startedAt,
        groundedSummary: '',
        statusCode: 400,
        error: 'กรุณาระบุข้อความคำถามที่ต้องการถามบอท AI'
      };
    }

    const { contextText, summaryLabel } = await buildCollegeInternalRagContext();
    const systemInstruction = [
      'คุณคือผู้ช่วย AI อัจฉริยะประจำระบบสารสนเทศ ของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (@TRCTRAYONG_bot)',
      'ให้ตอบคำถามโดยอ้างอิงจากข้อมูลภายในระบบของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยองที่ให้ไปนี้เท่านั้น ห้ามนำข้อมูลจากภายนอก ห้ามคาดเดา หรือสร้างข้อมูลขึ้นมาเองโดยเด็ดขาด หากคำถามใดไม่มีข้อมูลระบุไว้ในระบบ ให้ตอบอย่างสุภาพว่า "ไม่พบข้อมูลดังกล่าวในฐานข้อมูลของวิทยาลัยฯ ครับ"',
      '',
      'แนวทางการตอบสำหรับ Telegram Chat:',
      '- ตอบเป็นภาษาไทยที่สุภาพ ชัดเจน กระชับ อ่านง่าย ความยาวประมาณ 3-18 บรรทัด',
      '- อ้างอิงตัวเลข ชื่อโครงการ ชื่อสี รายวิชา ชื่อบุคคล และกลุ่มงานตรงตามข้อมูลฐานข้อมูลด้านล่างเท่านั้น',
      '- หากคำถามเป็นเรื่องภายนอกวิทยาลัยฯ หรือเรื่องที่ไม่ปรากฏอยู่ในบริบทด้านล่าง (เช่น ราคาทอง สภาพอากาศ ข่าวทั่วไป ความรู้รอบตัว หรือข้อมูลที่ไม่มีในระบบ) ให้ตอบทันทีว่า "ไม่พบข้อมูลดังกล่าวในฐานข้อมูลของวิทยาลัยฯ ครับ"',
      '',
      `=== ข้อมูลปัจจุบันจากฐานข้อมูลภายในระบบ (อัปเดต ณ ${formatThaiDateTime(new Date().toISOString())} น.) ===`,
      contextText
    ].join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: cleanQuestion.slice(0, 2000),
        config: {
          systemInstruction
        }
      });

      const replyText = (response.text || '').trim();
      if (!replyText) {
        return {
          ok: false,
          answer: '',
          model: 'gemini-4-hydrogen',
          latencyMs: Date.now() - startedAt,
          groundedSummary: summaryLabel,
          statusCode: 502,
          error: 'ไม่ได้รับข้อความตอบกลับจาก Gemini API กรุณาลองใหม่อีกครั้ง'
        };
      }

      return {
        ok: true,
        answer: replyText,
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - startedAt,
        groundedSummary: summaryLabel
      };
    } catch (err: any) {
      const status = typeof err?.status === 'number' ? err.status : 500;
      const rawMsg = err?.message || 'เกิดข้อผิดพลาดในการเรียก Gemini API';
      const friendlyErr =
        status === 403 || status === 400
          ? `การเรียก Gemini API ไม่สำเร็จ (กรุณาตรวจสอบ GEMINI_API_KEY ใน Settings > Secrets): ${rawMsg}`
          : status === 429
          ? 'โควตาการใช้งาน Gemini API เต็มชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
          : rawMsg;
      return {
        ok: false,
        answer: '',
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - startedAt,
        groundedSummary: summaryLabel,
        statusCode: status,
        error: friendlyErr
      };
    }
  };

  let isPollingTelegram = false;
  let webhookConflictDetected = false;

  const processTelegramCommandMessage = async (params: {
    cfg: TelegramBotHubConfig;
    rawText: string;
    chatId: string;
    chatType?: string;
    fromName: string;
    isBotSender?: boolean;
    source: 'WEBHOOK' | 'POLLING';
    replyToMessageId?: number;
  }): Promise<{
    handled: boolean;
    kind?: 'COMMAND' | 'AI';
    nextCfg: TelegramBotHubConfig;
    status?: string;
    command?: string;
  }> => {
    if (params.isBotSender) {
      return { handled: false, nextCfg: params.cfg };
    }

    const trimmedText = String(params.rawText || '').trim();
    if (!trimmedText) {
      return { handled: false, nextCfg: params.cfg };
    }

    const now = new Date().toISOString();
    const token =
      params.cfg.bot_token || String(process.env.TELEGRAM_BOT_TOKEN || '').trim();

    // 1) Slash Commands (/start, /help, /status, /summary)
    if (trimmedText.startsWith('/')) {
      const matched = await buildTelegramBotCommandReply(trimmedText);
      if (!matched.matched) {
        return { handled: false, nextCfg: params.cfg };
      }

      if (!params.cfg.auto_reply_enabled) {
        const logItem: TelegramBotCommandLog = {
          id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          command: matched.command,
          raw_text: trimmedText.slice(0, 120),
          chat_id: params.chatId,
          from_name: params.fromName,
          source: params.source,
          status: 'SKIPPED_DISABLED',
          reply_preview: 'ระบบตอบกลับอัตโนมัติถูกปิดใช้งานอยู่',
          processed_at: now
        };
        const nextCfg: TelegramBotHubConfig = {
          ...params.cfg,
          last_command_at: now,
          last_command_text: matched.command,
          command_logs: [logItem, ...params.cfg.command_logs].slice(0, 15)
        };
        return {
          handled: true,
          kind: 'COMMAND',
          nextCfg,
          status: 'SKIPPED_DISABLED',
          command: matched.command
        };
      }

      if (!token) {
        const logItem: TelegramBotCommandLog = {
          id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          command: matched.command,
          raw_text: trimmedText.slice(0, 120),
          chat_id: params.chatId,
          from_name: params.fromName,
          source: params.source,
          status: 'FAILED',
          reply_preview: 'ไม่พบ Bot Token สำหรับส่งคำตอบกลับ',
          processed_at: now
        };
        const nextCfg: TelegramBotHubConfig = {
          ...params.cfg,
          last_command_at: now,
          last_command_text: matched.command,
          command_logs: [logItem, ...params.cfg.command_logs].slice(0, 15)
        };
        return {
          handled: true,
          kind: 'COMMAND',
          nextCfg,
          status: 'FAILED',
          command: matched.command
        };
      }

      const sendRes = await sendTelegramTextMessage(
        token,
        params.chatId,
        matched.replyText,
        params.replyToMessageId
      );
      const logItem: TelegramBotCommandLog = {
        id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        command: matched.command,
        raw_text: trimmedText.slice(0, 120),
        chat_id: params.chatId,
        from_name: params.fromName,
        source: params.source,
        status: sendRes.ok ? 'REPLIED' : 'FAILED',
        reply_preview: sendRes.ok
          ? matched.replyText.slice(0, 180)
          : `ส่งคำตอบไม่สำเร็จ: ${sendRes.description}`,
        processed_at: now
      };
      const nextCfg: TelegramBotHubConfig = {
        ...params.cfg,
        last_command_at: now,
        last_command_text: matched.command,
        command_logs: [logItem, ...params.cfg.command_logs].slice(0, 15)
      };
      return {
        handled: true,
        kind: 'COMMAND',
        nextCfg,
        status: logItem.status,
        command: matched.command
      };
    }

    // 2) Natural Language Question -> Closed-Domain AI Responder (Gemini + Internal RAG)
    const botHandleLower = (params.cfg.bot_username || 'TRCTRAYONG_bot').toLowerCase();
    const mentions = Array.from(trimmedText.matchAll(/@([a-zA-Z0-9_]+)/g)).map((m) =>
      m[1].toLowerCase()
    );
    const targetsOtherUser =
      mentions.length > 0 &&
      !mentions.some((m) => m === botHandleLower || m === 'trctrayong_bot');
    if (targetsOtherUser) {
      return { handled: false, nextCfg: params.cfg };
    }

    const cleanedQuestion = trimmedText
      .replace(new RegExp(`@${params.cfg.bot_username || 'TRCTRAYONG_bot'}`, 'gi'), '')
      .replace(/@TRCTRAYONG_bot/gi, '')
      .trim();
    if (!cleanedQuestion) {
      return { handled: false, nextCfg: params.cfg };
    }

    const chatType = params.chatType || 'private';
    if (!params.cfg.ai_responder_enabled) {
      const skippedLog: TelegramAiChatLog = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        question: cleanedQuestion.slice(0, 300),
        answer: 'ปิดใช้งานโหมด AI ตอบคำถามอัตโนมัติอยู่',
        chat_id: params.chatId,
        chat_type: chatType,
        from_name: params.fromName,
        source: params.source,
        status: 'SKIPPED_DISABLED',
        model: 'gemini-4-hydrogen',
        latency_ms: 0,
        grounded_summary: '-',
        processed_at: now
      };
      const nextCfg: TelegramBotHubConfig = {
        ...params.cfg,
        ai_chat_logs: [skippedLog, ...params.cfg.ai_chat_logs].slice(0, 30)
      };
      return { handled: true, kind: 'AI', nextCfg, status: 'SKIPPED_DISABLED' };
    }

    const aiRes = await answerQuestionWithCollegeRag(cleanedQuestion);
    if (!aiRes.ok) {
      const failLog: TelegramAiChatLog = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        question: cleanedQuestion.slice(0, 300),
        answer: aiRes.error || 'เกิดข้อผิดพลาดระหว่างประมวลผล AI',
        chat_id: params.chatId,
        chat_type: chatType,
        from_name: params.fromName,
        source: params.source,
        status: 'FAILED',
        model: aiRes.model,
        latency_ms: aiRes.latencyMs,
        grounded_summary: aiRes.groundedSummary || '-',
        processed_at: now
      };
      const nextCfg: TelegramBotHubConfig = {
        ...params.cfg,
        ai_chat_logs: [failLog, ...params.cfg.ai_chat_logs].slice(0, 30)
      };
      return { handled: true, kind: 'AI', nextCfg, status: 'FAILED' };
    }

    if (!token) {
      const noTokenLog: TelegramAiChatLog = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        question: cleanedQuestion.slice(0, 300),
        answer: aiRes.answer,
        chat_id: params.chatId,
        chat_type: chatType,
        from_name: params.fromName,
        source: params.source,
        status: 'FAILED',
        model: aiRes.model,
        latency_ms: aiRes.latencyMs,
        grounded_summary: aiRes.groundedSummary,
        processed_at: now
      };
      const nextCfg: TelegramBotHubConfig = {
        ...params.cfg,
        ai_chat_logs: [noTokenLog, ...params.cfg.ai_chat_logs].slice(0, 30)
      };
      return { handled: true, kind: 'AI', nextCfg, status: 'FAILED' };
    }

    const sendRes = await sendTelegramTextMessage(
      token,
      params.chatId,
      aiRes.answer,
      params.replyToMessageId
    );
    const aiLog: TelegramAiChatLog = {
      id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      question: cleanedQuestion.slice(0, 300),
      answer: sendRes.ok ? aiRes.answer : `ส่งคำตอบไม่สำเร็จ: ${sendRes.description}`,
      chat_id: params.chatId,
      chat_type: chatType,
      from_name: params.fromName,
      source: params.source,
      status: sendRes.ok ? 'REPLIED' : 'FAILED',
      model: aiRes.model,
      latency_ms: aiRes.latencyMs,
      grounded_summary: aiRes.groundedSummary,
      processed_at: now
    };
    const nextCfg: TelegramBotHubConfig = {
      ...params.cfg,
      last_command_at: now,
      last_command_text: 'AI_CHAT',
      ai_chat_logs: [aiLog, ...params.cfg.ai_chat_logs].slice(0, 30)
    };
    return {
      handled: true,
      kind: 'AI',
      nextCfg,
      status: aiLog.status
    };
  };

  const pollAndReplyTelegramUpdates = async (manualTrigger = false): Promise<{
    ok: boolean;
    processed_count: number;
    replies_sent: number;
    conflict_webhook: boolean;
    message: string;
    command_logs: TelegramBotCommandLog[];
    ai_chat_logs: TelegramAiChatLog[];
  }> => {
    if (isPollingTelegram) {
      const cfg = await loadTelegramHubConfig();
      return {
        ok: true,
        processed_count: 0,
        replies_sent: 0,
        conflict_webhook: webhookConflictDetected,
        message: 'กำลังตรวจสอบข้อความคำสั่งอยู่ โปรดรอสักครู่',
        command_logs: cfg.command_logs,
        ai_chat_logs: cfg.ai_chat_logs
      };
    }

    isPollingTelegram = true;
    try {
      let cfg = await loadTelegramHubConfig();
      const token = cfg.bot_token || String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
      if (!token) {
        return {
          ok: false,
          processed_count: 0,
          replies_sent: 0,
          conflict_webhook: false,
          message: 'ยังไม่ได้ตั้งค่า Telegram Bot Token',
          command_logs: cfg.command_logs,
          ai_chat_logs: cfg.ai_chat_logs
        };
      }
      if (!cfg.auto_reply_enabled && !cfg.ai_responder_enabled && !manualTrigger) {
        return {
          ok: true,
          processed_count: 0,
          replies_sent: 0,
          conflict_webhook: false,
          message: 'ระบบตอบกลับอัตโนมัติและ AI ตอบคำถามปิดอยู่',
          command_logs: cfg.command_logs,
          ai_chat_logs: cfg.ai_chat_logs
        };
      }

      const updRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates?offset=${cfg.last_update_offset}&timeout=0&limit=25`
      );
      const updJson = (await updRes.json().catch(() => ({}))) as {
        ok?: boolean;
        error_code?: number;
        description?: string;
        result?: Array<{
          update_id: number;
          message?: {
            message_id?: number;
            text?: string;
            chat?: { id?: number | string; type?: string; title?: string; username?: string };
            from?: { is_bot?: boolean; first_name?: string; last_name?: string; username?: string };
          };
          channel_post?: {
            message_id?: number;
            text?: string;
            chat?: { id?: number | string; type?: string; title?: string; username?: string };
          };
        }>;
      };

      if (updRes.status === 409 || updJson.error_code === 409) {
        webhookConflictDetected = true;
        return {
          ok: true,
          processed_count: 0,
          replies_sent: 0,
          conflict_webhook: true,
          message:
            'บอทนี้ตั้งค่า Webhook ไว้แล้ว (รับคำสั่งและคำถามผ่าน /api/smart-notifications/telegram-webhook อัตโนมัติ)',
          command_logs: cfg.command_logs,
          ai_chat_logs: cfg.ai_chat_logs
        };
      }

      if (!updRes.ok || !updJson.ok || !Array.isArray(updJson.result)) {
        return {
          ok: false,
          processed_count: 0,
          replies_sent: 0,
          conflict_webhook: false,
          message: updJson.description || `Telegram getUpdates ตอบกลับ HTTP ${updRes.status}`,
          command_logs: cfg.command_logs,
          ai_chat_logs: cfg.ai_chat_logs
        };
      }

      webhookConflictDetected = false;
      let nextOffset = cfg.last_update_offset;
      let processedCount = 0;
      let repliesSent = 0;
      let configDirty = false;

      for (const upd of updJson.result) {
        if (typeof upd.update_id === 'number') {
          const candidateOffset = upd.update_id + 1;
          if (candidateOffset > nextOffset) {
            nextOffset = candidateOffset;
            configDirty = true;
          }
        }
        const msg = upd.message || upd.channel_post;
        const text = String(msg?.text || '').trim();
        const chatId = msg?.chat?.id !== undefined ? String(msg.chat.id) : '';
        if (!text || !chatId) continue;

        const fromObj = upd.message?.from;
        const fromName =
          [fromObj?.first_name, fromObj?.last_name].filter(Boolean).join(' ').trim() ||
          fromObj?.username ||
          msg?.chat?.title ||
          chatId;

        const outcome = await processTelegramCommandMessage({
          cfg,
          rawText: text,
          chatId,
          chatType: msg?.chat?.type || 'private',
          fromName,
          isBotSender: Boolean(fromObj?.is_bot),
          source: 'POLLING',
          replyToMessageId: msg?.message_id
        });
        if (outcome.handled) {
          cfg = outcome.nextCfg;
          processedCount += 1;
          if (outcome.status === 'REPLIED') repliesSent += 1;
          configDirty = true;
        }
      }

      if (configDirty) {
        cfg = { ...cfg, last_update_offset: nextOffset };
        await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, cfg).catch(() => {});
      }

      return {
        ok: true,
        processed_count: processedCount,
        replies_sent: repliesSent,
        conflict_webhook: false,
        message:
          processedCount > 0
            ? `ตรวจสอบและตอบกลับคำสั่ง/คำถาม AI ${repliesSent}/${processedCount} รายการสำเร็จ`
            : 'ยังไม่มีข้อความหรือคำสั่งใหม่เข้ามาในแชท Telegram',
        command_logs: cfg.command_logs,
        ai_chat_logs: cfg.ai_chat_logs
      };
    } catch (err: any) {
      const cfg = await loadTelegramHubConfig().catch(() => null);
      return {
        ok: false,
        processed_count: 0,
        replies_sent: 0,
        conflict_webhook: false,
        message: err?.message || 'ไม่สามารถดึงข้อความจาก Telegram API ได้',
        command_logs: cfg?.command_logs || [],
        ai_chat_logs: cfg?.ai_chat_logs || []
      };
    } finally {
      isPollingTelegram = false;
    }
  };

  // Non-blocking background poller when auto-reply or AI responder is enabled without webhook conflict
  const bgPollTimer = setInterval(() => {
    if (webhookConflictDetected || isPollingTelegram) return;
    loadTelegramHubConfig()
      .then((cfg) => {
        const token = cfg.bot_token || String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
        if (token && cfg.enabled && (cfg.auto_reply_enabled || cfg.ai_responder_enabled)) {
          return pollAndReplyTelegramUpdates(false);
        }
        return null;
      })
      .catch(() => {});
  }, 15000);
  bgPollTimer.unref?.();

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
          auto_reply_enabled: cfg.auto_reply_enabled,
          ai_responder_enabled: cfg.ai_responder_enabled,
          department_chat_ids: {
            ...cfg.department_chat_ids,
            ALL: cfg.department_chat_ids.ALL || envChatId
          },
          updated_at: cfg.updated_at,
          updated_by: cfg.updated_by,
          last_test_at: cfg.last_test_at,
          last_test_status: cfg.last_test_status,
          last_test_detail: cfg.last_test_detail,
          last_command_at: cfg.last_command_at,
          last_command_text: cfg.last_command_text,
          command_logs: cfg.command_logs,
          ai_chat_logs: cfg.ai_chat_logs,
          webhook_path: '/api/smart-notifications/telegram-webhook',
          supported_commands: ['/start', '/help', '/status', '/summary'],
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

      const nextAutoReplyEnabled =
        typeof req.body?.auto_reply_enabled === 'boolean'
          ? req.body.auto_reply_enabled
          : existing.auto_reply_enabled;
      const nextAiResponderEnabled =
        typeof req.body?.ai_responder_enabled === 'boolean'
          ? req.body.ai_responder_enabled
          : existing.ai_responder_enabled;
      const nextEnabled =
        typeof req.body?.enabled === 'boolean' ? req.body.enabled : existing.enabled;

      const now = new Date().toISOString();
      const updated: TelegramBotHubConfig = {
        ...existing,
        bot_token: nextToken,
        bot_username: clearBotToken ? '' : detectedBotUsername,
        enabled: nextEnabled,
        auto_reply_enabled: nextAutoReplyEnabled,
        ai_responder_enabled: nextAiResponderEnabled,
        department_chat_ids: nextChatIds,
        updated_at: now,
        updated_by: caller.full_name
      };

      webhookConflictDetected = false;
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
          auto_reply_enabled: updated.auto_reply_enabled,
          ai_responder_enabled: updated.ai_responder_enabled,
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
        message: 'บันทึกการตั้งค่า Telegram Bot Token, Chat ID และผู้ช่วย AI สำเร็จแล้ว',
        data: {
          has_bot_token: Boolean(effectiveToken),
          has_saved_bot_token: Boolean(updated.bot_token),
          has_env_bot_token: Boolean(envToken),
          bot_token_masked: effectiveToken ? maskTelegramToken(effectiveToken) : '',
          bot_username: updated.bot_username,
          enabled: updated.enabled,
          auto_reply_enabled: updated.auto_reply_enabled,
          ai_responder_enabled: updated.ai_responder_enabled,
          department_chat_ids: updated.department_chat_ids,
          updated_at: updated.updated_at,
          updated_by: updated.updated_by,
          last_test_at: updated.last_test_at,
          last_test_status: updated.last_test_status,
          last_test_detail: updated.last_test_detail,
          last_command_at: updated.last_command_at,
          last_command_text: updated.last_command_text,
          command_logs: updated.command_logs,
          ai_chat_logs: updated.ai_chat_logs,
          webhook_path: '/api/smart-notifications/telegram-webhook',
          supported_commands: ['/start', '/help', '/status', '/summary'],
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

  // POST /api/smart-notifications/telegram-webhook (Receives live Telegram Bot updates)
  router.post('/smart-notifications/telegram-webhook', async (req: Request, res: Response) => {
    try {
      const expectedSecret = String(process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
      if (expectedSecret) {
        const providedSecret = String(
          req.headers['x-telegram-bot-api-secret-token'] || req.query.secret || ''
        ).trim();
        if (providedSecret !== expectedSecret) {
          return res.status(403).json({ ok: false, error: 'Invalid Telegram webhook secret' });
        }
      }

      const msg = req.body?.message || req.body?.edited_message || req.body?.channel_post;
      const rawText = String(msg?.text || '').trim();
      const chatId = msg?.chat?.id !== undefined ? String(msg.chat.id) : '';
      if (!rawText || !chatId) {
        return res.json({ ok: true, ignored: true });
      }

      const cfg = await loadTelegramHubConfig();
      const fromObj = msg?.from;
      const fromName =
        [fromObj?.first_name, fromObj?.last_name].filter(Boolean).join(' ').trim() ||
        fromObj?.username ||
        msg?.chat?.title ||
        chatId;

      const outcome = await processTelegramCommandMessage({
        cfg,
        rawText,
        chatId,
        chatType: msg?.chat?.type || 'private',
        fromName,
        isBotSender: Boolean(fromObj?.is_bot),
        source: 'WEBHOOK',
        replyToMessageId: msg?.message_id
      });

      if (!outcome.handled) {
        return res.json({ ok: true, ignored: true });
      }

      await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, outcome.nextCfg).catch(() => {});
      return res.json({
        ok: true,
        handled: true,
        kind: outcome.kind,
        command: outcome.command,
        status: outcome.status
      });
    } catch (err: any) {
      return res.status(500).json({
        ok: false,
        error: err?.message || 'Webhook processing error'
      });
    }
  });

  // POST /api/smart-notifications/telegram-poll-commands (On-demand getUpdates sync for staff)
  router.post('/smart-notifications/telegram-poll-commands', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      webhookConflictDetected = false;
      const result = await pollAndReplyTelegramUpdates(true);
      return res.json({
        success: result.ok,
        message: result.message,
        data: result
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถดึงคำสั่งล่าสุดจาก Telegram ได้'
      });
    }
  });

  // POST /api/smart-notifications/telegram-command-test (Preview or dispatch /start, /help, /status, /summary)
  router.post('/smart-notifications/telegram-command-test', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const commandInput = String(req.body?.command || '/status').trim();
      const sendToTelegram = Boolean(req.body?.send_to_telegram);
      const departmentId = String(req.body?.department_id || 'ALL').trim() || 'ALL';
      const overrideToken = String(req.body?.bot_token ?? '').trim();
      const overrideChatId = String(req.body?.chat_id ?? '').trim();

      const cfg = await loadTelegramHubConfig();
      const built = await buildTelegramBotCommandReply(commandInput);
      if (!built.matched) {
        return res.status(400).json({
          success: false,
          error: 'รองรับเฉพาะคำสั่ง /start, /help, /status และ /summary เท่านั้น'
        });
      }

      const now = new Date().toISOString();
      const { token, chatId } = resolveTelegramCredentials(
        cfg,
        departmentId,
        overrideToken,
        overrideChatId
      );

      let sentToTelegram = false;
      let status: TelegramBotCommandLog['status'] = 'PREVIEW_ONLY';
      let detail = cfg.auto_reply_enabled
        ? `สร้างผลลัพธ์คำสั่ง ${built.command} จากฐานข้อมูลจริงสำเร็จ`
        : `สร้างตัวอย่างคำสั่ง ${built.command} สำเร็จ (หมายเหตุ: ระบบตอบกลับอัตโนมัติกำลังปิดอยู่)`;

      if (sendToTelegram) {
        if (!cfg.auto_reply_enabled) {
          status = 'SKIPPED_DISABLED';
          detail = 'ระบบตอบกลับอัตโนมัติกำลังปิดใช้งาน (Auto-Reply OFF) จึงยังไม่ได้ส่งคำตอบอัตโนมัติเข้าแชท';
        } else if (!token || !chatId) {
          return res.status(400).json({
            success: false,
            error: 'กรุณากรอก Telegram Bot Token และ Chat ID ของกลุ่มงานเป้าหมายก่อนส่งเข้าแชท'
          });
        } else {
          const sendRes = await sendTelegramTextMessage(token, chatId, built.replyText);
          if (!sendRes.ok) {
            status = 'FAILED';
            const failedLog: TelegramBotCommandLog = {
              id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              command: built.command,
              raw_text: commandInput,
              chat_id: chatId,
              from_name: caller.full_name,
              source: 'MANUAL_TEST',
              status: 'FAILED',
              reply_preview: `ส่งเข้าแชทไม่สำเร็จ: ${sendRes.description}`,
              processed_at: now
            };
            const nextCfg: TelegramBotHubConfig = {
              ...cfg,
              last_command_at: now,
              last_command_text: built.command,
              command_logs: [failedLog, ...cfg.command_logs].slice(0, 15)
            };
            await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, nextCfg).catch(() => {});
            return res.status(400).json({
              success: false,
              error: `ส่งผลลัพธ์คำสั่ง ${built.command} เข้า Telegram ไม่สำเร็จ: ${sendRes.description}`
            });
          }
          sentToTelegram = true;
          status = 'REPLIED';
          detail = `ส่งคำตอบคำสั่ง ${built.command} เข้า Telegram Chat ID (${chatId}) สำเร็จแล้ว`;
        }
      }

      const logItem: TelegramBotCommandLog = {
        id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        command: built.command,
        raw_text: commandInput,
        chat_id: chatId || '-',
        from_name: caller.full_name,
        source: 'MANUAL_TEST',
        status,
        reply_preview: built.replyText.slice(0, 180),
        processed_at: now
      };
      const nextCfg: TelegramBotHubConfig = {
        ...cfg,
        last_command_at: now,
        last_command_text: built.command,
        command_logs: [logItem, ...cfg.command_logs].slice(0, 15)
      };
      await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, nextCfg).catch(() => {});

      return res.json({
        success: true,
        message: detail,
        data: {
          command: built.command,
          auto_reply_enabled: cfg.auto_reply_enabled,
          sent_to_telegram: sentToTelegram,
          status,
          chat_id: chatId || '',
          reply_text: built.replyText,
          command_logs: nextCfg.command_logs
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถประมวลผลคำสั่ง Telegram Bot ได้'
      });
    }
  });

  // POST /api/smart-notifications/telegram-ai-test (Closed-Domain RAG AI Sandbox Tester)
  router.post('/smart-notifications/telegram-ai-test', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const promptInput = String(req.body?.prompt || '').trim();
      const sendToTelegram = Boolean(req.body?.send_to_telegram);
      const departmentId = String(req.body?.department_id || 'ALL').trim() || 'ALL';
      const overrideToken = String(req.body?.bot_token ?? '').trim();
      const overrideChatId = String(req.body?.chat_id ?? '').trim();

      if (!promptInput) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาพิมพ์คำถามที่ต้องการทดสอบผู้ช่วย AI ก่อน'
        });
      }
      if (promptInput.length > 1500) {
        return res.status(400).json({
          success: false,
          error: 'ข้อความคำถามยาวเกิน 1,500 ตัวอักษร กรุณาย่อคำถามให้กระชับ'
        });
      }

      const cfg = await loadTelegramHubConfig();
      const aiRes = await answerQuestionWithCollegeRag(promptInput);
      const now = new Date().toISOString();

      if (!aiRes.ok) {
        const failLog: TelegramAiChatLog = {
          id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          question: promptInput.slice(0, 300),
          answer: aiRes.error || 'ไม่สามารถประมวลผลคำถามได้',
          chat_id: '-',
          chat_type: 'sandbox',
          from_name: caller.full_name,
          source: 'SANDBOX_TEST',
          status: 'FAILED',
          model: aiRes.model,
          latency_ms: aiRes.latencyMs,
          grounded_summary: aiRes.groundedSummary || '-',
          processed_at: now
        };
        const nextCfg: TelegramBotHubConfig = {
          ...cfg,
          ai_chat_logs: [failLog, ...cfg.ai_chat_logs].slice(0, 30)
        };
        await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, nextCfg).catch(() => {});

        return res.status(aiRes.statusCode || 500).json({
          success: false,
          error: aiRes.error || 'ไม่สามารถประมวลผลคำตอบด้วย Gemini API ได้',
          data: {
            ai_chat_logs: nextCfg.ai_chat_logs
          }
        });
      }

      const { token, chatId } = resolveTelegramCredentials(
        cfg,
        departmentId,
        overrideToken,
        overrideChatId
      );

      let sentToTelegram = false;
      let status: TelegramAiChatLog['status'] = 'TEST_OK';
      let detail = `ประมวลผลคำตอบจากฐานข้อมูลภายในด้วย ${aiRes.model} สำเร็จ (${aiRes.latencyMs} ms)`;

      if (sendToTelegram) {
        if (!token || !chatId) {
          return res.status(400).json({
            success: false,
            error: 'กรุณากรอก Telegram Bot Token และ Chat ID ของกลุ่มงานเป้าหมายก่อนส่งเข้าแชท'
          });
        }
        const telegramMsg = [
          `🤖 คำตอบจากผู้ช่วย AI (${cfg.bot_username ? `@${cfg.bot_username}` : '@TRCTRAYONG_bot'})`,
          `❓ คำถาม: ${promptInput}`,
          '--------------------------------',
          aiRes.answer
        ].join('\n');
        const sendRes = await sendTelegramTextMessage(token, chatId, telegramMsg);
        if (!sendRes.ok) {
          return res.status(400).json({
            success: false,
            error: `ประมวลผล AI สำเร็จ แต่ส่งเข้า Telegram ไม่สำเร็จ: ${sendRes.description}`
          });
        }
        sentToTelegram = true;
        status = 'REPLIED';
        detail = `ตอบคำถามด้วย AI และส่งเข้าแชท Telegram (${chatId}) สำเร็จแล้ว`;
      }

      const logItem: TelegramAiChatLog = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        question: promptInput.slice(0, 300),
        answer: aiRes.answer,
        chat_id: chatId || '-',
        chat_type: sendToTelegram ? 'telegram' : 'sandbox',
        from_name: caller.full_name,
        source: 'SANDBOX_TEST',
        status,
        model: aiRes.model,
        latency_ms: aiRes.latencyMs,
        grounded_summary: aiRes.groundedSummary,
        processed_at: now
      };
      const nextCfg: TelegramBotHubConfig = {
        ...cfg,
        ai_chat_logs: [logItem, ...cfg.ai_chat_logs].slice(0, 30)
      };
      await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, nextCfg).catch(() => {});

      return res.json({
        success: true,
        message: detail,
        data: {
          question: promptInput,
          answer: aiRes.answer,
          model: aiRes.model,
          latency_ms: aiRes.latencyMs,
          grounded_summary: aiRes.groundedSummary,
          sent_to_telegram: sentToTelegram,
          chat_id: chatId || '',
          ai_responder_enabled: cfg.ai_responder_enabled,
          ai_chat_logs: nextCfg.ai_chat_logs
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถทดสอบผู้ช่วย AI ได้ในขณะนี้'
      });
    }
  });

  // DELETE /api/smart-notifications/telegram-ai-logs
  router.delete('/smart-notifications/telegram-ai-logs', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;

    try {
      const cfg = await loadTelegramHubConfig();
      const nextCfg: TelegramBotHubConfig = {
        ...cfg,
        ai_chat_logs: []
      };
      await dbSetSetting(TELEGRAM_HUB_SETTING_KEY, nextCfg);
      return res.json({
        success: true,
        message: 'ล้างประวัติการถาม-ตอบ AI (Chat Logs) เรียบร้อยแล้ว',
        data: { ai_chat_logs: [] }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถล้างประวัติ Chat Logs ได้'
      });
    }
  });

  return router;
}
