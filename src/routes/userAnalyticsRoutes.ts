/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: สถิติและประวัติการเข้าใช้งานระบบ (User Analytics & Inactive Tracker)
 * สิทธิ์การเข้าถึง: เฉพาะแอดมินหลัก (SUPER_ADMIN) เท่านั้น
 */

import { Router, type Request, type Response } from 'express';
import {
  dbListUsers,
  dbListAuditLogs,
  dbListEntries,
  dbInsertEntry,
  dbGetSetting,
  dbListLoginLogs,
  type LoginLogRow,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface UserAnalyticsRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
  onReminderSentToDirectChat?: (params: {
    senderUser: EnrichedUser;
    targetUserId?: string | null;
    targetName: string;
    targetPosition?: string;
    departmentName?: string;
    message: string;
  }) => Promise<unknown>;
}

export interface UserAnalyticsRecord {
  id: string;
  user_id: string | null;
  username: string;
  full_name: string;
  role_type: 'ครู' | 'เจ้าหน้าที่' | 'ผู้บริหาร';
  position_title: string;
  department_id: string;
  department_name: string;
  major_code: string | null;
  major_name: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  is_active_today: boolean;
  is_consistent_7d: boolean;
  last_login_at: string | null;
  login_count: number;
  last_action_menu: string;
  last_action_at: string | null;
  reminder_count: number;
  last_reminded_at: string | null;
  last_reminder_message: string | null;
}

export interface ChatReminderRecord {
  id: string;
  target_id: string;
  target_user_id: string | null;
  target_name: string;
  target_position: string;
  department_name: string;
  message: string;
  sent_by: string;
  sent_at: string;
  channel: 'IN_APP_CHAT_INBOX';
}

interface RosterSeedPerson {
  id: string;
  username: string;
  full_name: string;
  role_type: 'ครู' | 'เจ้าหน้าที่' | 'ผู้บริหาร';
  position_title: string;
  department_id: string;
  department_name: string;
  major_code: string | null;
  major_name: string | null;
  seed_login_count: number;
  seed_days_ago: number | null; // null = never logged in (INACTIVE), 0 = today
  seed_hour_offset?: number;
  seed_consistent_7d: boolean;
  seed_last_menu: string;
}

const FIVE_DEPARTMENTS = [
  { id: 'dept-resource', name_th: 'กลุ่มงานบริหารทรัพยากร' },
  { id: 'dept-plan', name_th: 'กลุ่มงานแผนและงบประมาณ' },
  { id: 'dept-acad', name_th: 'กลุ่มงานวิชาการ' },
  { id: 'dept-student', name_th: 'กลุ่มงานพัฒนานักเรียน นักศึกษา' },
  { id: 'dept-strategy', name_th: 'กลุ่มงานกลยุทธ์และความร่วมมือ' }
];

const TEN_MAJORS = [
  { code: '20101', name_th: 'ช่างยนต์' },
  { code: '20102', name_th: 'ช่างกลโรงงาน / เทคนิคการผลิต' },
  { code: '20103', name_th: 'ช่างเชื่อมโลหะ' },
  { code: '20104', name_th: 'ช่างไฟฟ้ากำลัง / ไฟฟ้า' },
  { code: '20105', name_th: 'ช่างอิเล็กทรอนิกส์' },
  { code: '20127', name_th: 'เมคคาทรอนิกส์และหุ่นยนต์' },
  { code: 'EV01', name_th: 'เทคนิคยานยนต์ไฟฟ้า (EV)' },
  { code: '20901', name_th: 'เทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล' },
  { code: '20211', name_th: 'การจัดการธุรกิจค้าปลีก / การบัญชี' },
  { code: '20701', name_th: 'การท่องเที่ยว / การโรงแรม' }
];

const COLLEGE_PERSONNEL_ROSTER: RosterSeedPerson[] = [
  // ผู้บริหารสถานศึกษา
  {
    id: 'anl-exec-01',
    username: 'director.supranee',
    full_name: 'นางสาวสุปราณี เสาวคนธ์',
    role_type: 'ผู้บริหาร',
    position_title: 'รักษาการในตำแหน่ง ผู้อำนวยการสถานศึกษา',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 64,
    seed_days_ago: 0,
    seed_hour_offset: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'แดชบอร์ดผู้บริหาร (MIS) / สายอนุมัติเอกสาร'
  },

  // 1. กลุ่มงานบริหารทรัพยากร
  {
    id: 'anl-resc-01',
    username: 'thanaporn.s',
    full_name: 'นางธนพร สิงห์เสนา',
    role_type: 'เจ้าหน้าที่',
    position_title: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 52,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0)'
  },
  {
    id: 'anl-resc-02',
    username: 'phanita.s',
    full_name: 'นางสาวภนิตา ศรีสวัสดิ์',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานบริหารงานทั่วไป / สำนักงานผู้อำนวยการ',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 38,
    seed_days_ago: 0,
    seed_hour_offset: 3,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (e-Saraban สารบรรณอิเล็กทรอนิกส์)'
  },
  {
    id: 'anl-resc-03',
    username: 'jiraporn.w',
    full_name: 'นางสาวจิราภรณ์ วงศ์สกุล',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานบุคลากร',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 41,
    seed_days_ago: 0,
    seed_hour_offset: 4,
    seed_consistent_7d: true,
    seed_last_menu: 'ทำเนียบผู้บริหารและบุคลากร / HRIS'
  },
  {
    id: 'anl-resc-04',
    username: 'kamolthip.r',
    full_name: 'นางสาวกมลทิพย์ รัตนากร',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานการเงิน',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 27,
    seed_days_ago: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (การเงินและฎีกาเบิกจ่าย)'
  },
  {
    id: 'anl-resc-05',
    username: 'supawadee.t',
    full_name: 'นางสาวสุภาวดี ทองประเสริฐ',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานบัญชี',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 19,
    seed_days_ago: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (รายงานบัญชีสถานศึกษา)'
  },
  {
    id: 'anl-resc-06',
    username: 'anucha.p',
    full_name: 'นายอนุชา พงษ์สวัสดิ์',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานพัสดุ',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 47,
    seed_days_ago: 0,
    seed_hour_offset: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0)'
  },
  {
    id: 'anl-resc-07',
    username: 'paweena.s',
    full_name: 'นางสาวปวีณา ศรีสุวรรณ',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานพัสดุและสินทรัพย์',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 22,
    seed_days_ago: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0)'
  },
  {
    id: 'anl-resc-08',
    username: 'somsak.j',
    full_name: 'นายสมศักดิ์ เจริญผล',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานอาคารสถานที่',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },
  {
    id: 'anl-resc-09',
    username: 'weerachai.s',
    full_name: 'นายวีระชัย ศรีเมือง',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานยานพาหนะและสถานที่',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 11,
    seed_days_ago: 4,
    seed_consistent_7d: false,
    seed_last_menu: 'ระบบงานกลุ่มงาน (จองรถยนต์ราชการ)'
  },
  {
    id: 'anl-resc-10',
    username: 'pimpa.w',
    full_name: 'นางสาวพิมพา วัฒนชัย',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานทะเบียน',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 34,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ทะเบียนนักเรียน ศธ.02'
  },
  {
    id: 'anl-resc-11',
    username: 'pongsakorn.sv',
    full_name: 'นายพงศกร ศรีวิไล',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่ดูแลระบบภูมิทัศน์และสิ่งแวดล้อม',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },
  {
    id: 'anl-resc-12',
    username: 'duangjai.r',
    full_name: 'นางสาวดวงใจ รุ่งโรจน์',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่บริการทั่วไป',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    major_code: null,
    major_name: null,
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // 2. กลุ่มงานแผนและงบประมาณ
  {
    id: 'anl-plan-01',
    username: 'techinpat.s',
    full_name: 'นายเตชินทร์พัฒน์ แสงประจักร',
    role_type: 'เจ้าหน้าที่',
    position_title: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
    department_id: 'dept-plan',
    department_name: 'กลุ่มงานแผนและงบประมาณ',
    major_code: '20901',
    major_name: 'เทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล',
    seed_login_count: 96,
    seed_days_ago: 0,
    seed_hour_offset: 0,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (แผนงานงบประมาณและศูนย์ข้อมูล MIS)'
  },
  {
    id: 'anl-plan-02',
    username: 'kamonchanok.p',
    full_name: 'นางสาวกมลชนก พงศ์ไพบูลย์',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานวางแผนและงบประมาณ',
    department_id: 'dept-plan',
    department_name: 'กลุ่มงานแผนและงบประมาณ',
    major_code: null,
    major_name: null,
    seed_login_count: 31,
    seed_days_ago: 0,
    seed_hour_offset: 3,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (โครงการและงบประมาณ)'
  },
  {
    id: 'anl-plan-03',
    username: 'sunisa.s',
    full_name: 'นางสาวสุนิสา แสงทอง',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานศูนย์ข้อมูลสารสนเทศและประกันคุณภาพ',
    department_id: 'dept-plan',
    department_name: 'กลุ่มงานแผนและงบประมาณ',
    major_code: '20901',
    major_name: 'เทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล',
    seed_login_count: 28,
    seed_days_ago: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (งานประกันคุณภาพ SAR)'
  },

  // 3. กลุ่มงานวิชาการ (สายสนับสนุนวิชาการ)
  {
    id: 'anl-acad-01',
    username: 'siriwadee.p',
    full_name: 'นางสาวศิริวดี ภูมี',
    role_type: 'ครู',
    position_title: 'หัวหน้ากลุ่มงานวิชาการ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20901',
    major_name: 'เทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล',
    seed_login_count: 58,
    seed_days_ago: 0,
    seed_hour_offset: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (ควบคุมการเรียนการสอน)'
  },
  {
    id: 'anl-acad-02',
    username: 'waranya.s',
    full_name: 'นางสาววรัญญา สุขสวัสดิ์',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานพัฒนาหลักสูตรการเรียนการสอน',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: null,
    major_name: null,
    seed_login_count: 26,
    seed_days_ago: 0,
    seed_hour_offset: 4,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (พัฒนาหลักสูตรและตารางสอน)'
  },
  {
    id: 'anl-acad-03',
    username: 'chonthicha.i',
    full_name: 'นางสาวชลธิชา อินทร์ทอง',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานวัดผลและประเมินผล',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: null,
    major_name: null,
    seed_login_count: 35,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync)'
  },
  {
    id: 'anl-acad-04',
    username: 'nanthawan.j',
    full_name: 'นางสาวนันทวัน เจริญสุข',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานวิทยบริการและห้องสมุด / ทวิภาคี',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: null,
    major_name: null,
    seed_login_count: 42,
    seed_days_ago: 0,
    seed_hour_offset: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)'
  },

  // 4. กลุ่มงานพัฒนานักเรียน นักศึกษา
  {
    id: 'anl-std-01',
    username: 'kanyalak.k',
    full_name: 'นางสาวกัญญลักษณ์ ขอบอรัญเลิศสิน',
    role_type: 'ครู',
    position_title: 'หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา',
    department_id: 'dept-student',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    major_code: '20211',
    major_name: 'การจัดการธุรกิจค้าปลีก / การบัญชี',
    seed_login_count: 44,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (เช็กชื่อหน้าเสาธงและปกครอง)'
  },
  {
    id: 'anl-std-02',
    username: 'nattawut.s',
    full_name: 'นายณัฐวุฒิ ศรีมงคล',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานพัฒนานักเรียน นักศึกษา และกิจกรรม',
    department_id: 'dept-student',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    major_code: null,
    major_name: null,
    seed_login_count: 16,
    seed_days_ago: 3,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (งานกิจกรรมและกองทุน กยศ.)'
  },
  {
    id: 'anl-std-03',
    username: 'somchai.n',
    full_name: 'นายสมชาย นิยมธรรม',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานสวัสดิการพยาบาลและเยี่ยมบ้าน',
    department_id: 'dept-student',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    major_code: null,
    major_name: null,
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // 5. กลุ่มงานกลยุทธ์และความร่วมมือ
  {
    id: 'anl-strat-01',
    username: 'pakthinan.c',
    full_name: 'นางสาวภัคธินันท์ ฉัตรสิริสันต์',
    role_type: 'ครู',
    position_title: 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ',
    department_id: 'dept-strategy',
    department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    major_code: '20701',
    major_name: 'การท่องเที่ยว / การโรงแรม',
    seed_login_count: 39,
    seed_days_ago: 0,
    seed_hour_offset: 3,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (ความร่วมมือ MOU เขต EEC)'
  },
  {
    id: 'anl-strat-02',
    username: 'praewpan.w',
    full_name: 'นางสาวแพรวพรรณ วัฒนกิจ',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานความร่วมมือและศูนย์บ่มเพาะวิสาหกิจ',
    department_id: 'dept-strategy',
    department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    major_code: null,
    major_name: null,
    seed_login_count: 14,
    seed_days_ago: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (ศูนย์บ่มเพาะผู้ประกอบการ)'
  },
  {
    id: 'anl-strat-03',
    username: 'krit.w',
    full_name: 'นายกฤตภาส วรโชติ',
    role_type: 'เจ้าหน้าที่',
    position_title: 'เจ้าหน้าที่งานวิจัยพัฒนานวัตกรรมและสิ่งประดิษฐ์',
    department_id: 'dept-strategy',
    department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    major_code: null,
    major_name: null,
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // ครูผู้สอน 10 สาขาวิชา (สังกัดกลุ่มงานวิชาการ)
  // สาขา 1: ช่างยนต์ (20101)
  {
    id: 'anl-m01-1',
    username: 'komsan.y',
    full_name: 'นายคมสันต์ ยานยนต์กิจ',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาช่างยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20101',
    major_name: 'ช่างยนต์',
    seed_login_count: 33,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (บันทึกแผนการสอน 3 ตอน)'
  },
  {
    id: 'anl-m01-2',
    username: 'sompop.j',
    full_name: 'นายสมภพ เจริญช่าง',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20101',
    major_name: 'ช่างยนต์',
    seed_login_count: 18,
    seed_days_ago: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (บันทึกคะแนน e-Grading)'
  },
  {
    id: 'anl-m01-3',
    username: 'ekachai.w',
    full_name: 'นายเอกชัย วงศ์สมบูรณ์',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20101',
    major_name: 'ช่างยนต์',
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // สาขา 2: ช่างกลโรงงาน / เทคนิคการผลิต (20102)
  {
    id: 'anl-m02-1',
    username: 'wichai.c',
    full_name: 'นายวิชัย ชาญช่างกล',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาช่างกลโรงงาน / เทคนิคการผลิต',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20102',
    major_name: 'ช่างกลโรงงาน / เทคนิคการผลิต',
    seed_login_count: 29,
    seed_days_ago: 0,
    seed_hour_offset: 3,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (เช็คอินเข้าสอน GPS)'
  },
  {
    id: 'anl-m02-2',
    username: 'surasak.p',
    full_name: 'นายสุรศักดิ์ พงษ์ไพบูลย์',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างกลโรงงาน',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20102',
    major_name: 'ช่างกลโรงงาน / เทคนิคการผลิต',
    seed_login_count: 12,
    seed_days_ago: 5,
    seed_consistent_7d: false,
    seed_last_menu: 'งานของฉัน (My Workspace)'
  },
  {
    id: 'anl-m02-3',
    username: 'kriengkrai.s',
    full_name: 'นายเกรียงไกร ศรีสวัสดิ์',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคการผลิต',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20102',
    major_name: 'ช่างกลโรงงาน / เทคนิคการผลิต',
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // สาขา 3: ช่างเชื่อมโลหะ (20103)
  {
    id: 'anl-m03-1',
    username: 'thanakorn.sw',
    full_name: 'นายธนากร ศรีวิชัย',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาช่างเชื่อมโลหะ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20103',
    major_name: 'ช่างเชื่อมโลหะ',
    seed_login_count: 24,
    seed_days_ago: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (บันทึกผลฝึกปฏิบัติ)'
  },
  {
    id: 'anl-m03-2',
    username: 'prakit.w',
    full_name: 'นายประกิต วงศ์ช่างเชื่อม',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างเชื่อมโลหะ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20103',
    major_name: 'ช่างเชื่อมโลหะ',
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // สาขา 4: ช่างไฟฟ้ากำลัง / ไฟฟ้า (20104)
  {
    id: 'anl-m04-1',
    username: 'pongpat.a',
    full_name: 'นายพงศ์พัฒน์ อัศวเดช',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาช่างไฟฟ้ากำลัง / ไฟฟ้า',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20104',
    major_name: 'ช่างไฟฟ้ากำลัง / ไฟฟ้า',
    seed_login_count: 45,
    seed_days_ago: 0,
    seed_hour_offset: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (ควบคุมการเรียนการสอน)'
  },
  {
    id: 'anl-m04-2',
    username: 'teerapong.w',
    full_name: 'นายธีรพงษ์ วงศ์ประเสริฐ',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างไฟฟ้ากำลัง',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20104',
    major_name: 'ช่างไฟฟ้ากำลัง / ไฟฟ้า',
    seed_login_count: 21,
    seed_days_ago: 0,
    seed_hour_offset: 4,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (บันทึกคะแนน e-Grading)'
  },
  {
    id: 'anl-m04-3',
    username: 'panupong.j',
    full_name: 'นายภาณุพงศ์ เจริญรัตน์',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาไฟฟ้าและอิเล็กทรอนิกส์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20104',
    major_name: 'ช่างไฟฟ้ากำลัง / ไฟฟ้า',
    seed_login_count: 15,
    seed_days_ago: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)'
  },

  // สาขา 5: ช่างอิเล็กทรอนิกส์ (20105)
  {
    id: 'anl-m05-1',
    username: 'anucha.tk',
    full_name: 'นายอนุชา ทองคำ',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาช่างอิเล็กทรอนิกส์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20105',
    major_name: 'ช่างอิเล็กทรอนิกส์',
    seed_login_count: 30,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (อัปโหลดสื่อการสอนดิจิทัล)'
  },
  {
    id: 'anl-m05-2',
    username: 'suriya.e',
    full_name: 'นายสุริยะ แสงอิเล็กทรอนิกส์',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างอิเล็กทรอนิกส์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20105',
    major_name: 'ช่างอิเล็กทรอนิกส์',
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // สาขา 6: เมคคาทรอนิกส์และหุ่นยนต์ (20127)
  {
    id: 'anl-m06-1',
    username: 'kittipong.n',
    full_name: 'นายกิตติพงศ์ นวัตกรรมดี',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20127',
    major_name: 'เมคคาทรอนิกส์และหุ่นยนต์',
    seed_login_count: 51,
    seed_days_ago: 0,
    seed_hour_offset: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (เช็คอินห้องปฏิบัติการหุ่นยนต์)'
  },
  {
    id: 'anl-m06-2',
    username: 'chanon.r',
    full_name: 'นายชานนท์ รัตนวิจิตร',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20127',
    major_name: 'เมคคาทรอนิกส์และหุ่นยนต์',
    seed_login_count: 25,
    seed_days_ago: 0,
    seed_hour_offset: 3,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (บันทึกคะแนน e-Grading)'
  },
  {
    id: 'anl-m06-3',
    username: 'thanyachanok.s',
    full_name: 'นางสาวธัญชนก ศรีวิเศษ',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเมคคาทรอนิกส์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20127',
    major_name: 'เมคคาทรอนิกส์และหุ่นยนต์',
    seed_login_count: 17,
    seed_days_ago: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (แผนการสอนฐานสมรรถนะ)'
  },

  // สาขา 7: เทคนิคยานยนต์ไฟฟ้า (EV01)
  {
    id: 'anl-m07-1',
    username: 'thanakrit.ev',
    full_name: 'นายธนกฤต พลังงานสะอาด',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาเทคนิคยานยนต์ไฟฟ้า',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: 'EV01',
    major_name: 'เทคนิคยานยนต์ไฟฟ้า (EV)',
    seed_login_count: 37,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (ศูนย์ฝึกปฏิบัติการ EV)'
  },
  {
    id: 'anl-m07-2',
    username: 'supanat.ev',
    full_name: 'นายศุภณัฐ เทคโนโลยียานยนต์',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคยานยนต์ไฟฟ้า',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: 'EV01',
    major_name: 'เทคนิคยานยนต์ไฟฟ้า (EV)',
    seed_login_count: 14,
    seed_days_ago: 3,
    seed_consistent_7d: true,
    seed_last_menu: 'งานของฉัน (My Workspace)'
  },
  {
    id: 'anl-m07-3',
    username: 'poramin.sr',
    full_name: 'นายปรมินทร์ ศรีระยอง',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคยานยนต์ไฟฟ้า',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: 'EV01',
    major_name: 'เทคนิคยานยนต์ไฟฟ้า (EV)',
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // สาขา 8: เทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล (20901)
  {
    id: 'anl-m08-1',
    username: 'araya.tp',
    full_name: 'นางสาวอารยา ทองประเสริฐ',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเทคโนโลยีธุรกิจดิจิทัลและสารสนเทศ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20901',
    major_name: 'เทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล',
    seed_login_count: 43,
    seed_days_ago: 0,
    seed_hour_offset: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (ควบคุมการเรียนการสอน)'
  },
  {
    id: 'anl-m08-2',
    username: 'peerapat.wk',
    full_name: 'นายพีรพัฒน์ วัฒนกุล',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนวิชาคณิตศาสตร์และเทคโนโลยีสารสนเทศประยุกต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20901',
    major_name: 'เทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล',
    seed_login_count: 23,
    seed_days_ago: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (บันทึกคะแนน e-Grading)'
  },

  // สาขา 9: การจัดการธุรกิจค้าปลีก / การบัญชี (20211)
  {
    id: 'anl-m09-1',
    username: 'nattida.p',
    full_name: 'นางสาวณัฐธิดา พาณิชย์เจริญ',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาการจัดการธุรกิจค้าปลีก',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20211',
    major_name: 'การจัดการธุรกิจค้าปลีก / การบัญชี',
    seed_login_count: 36,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (อาชีวศึกษาทวิภาคี)'
  },
  {
    id: 'anl-m09-2',
    username: 'piyachat.t',
    full_name: 'นางสาวปิยะฉัตร ทองดี',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาการจัดการธุรกิจค้าปลีก',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20211',
    major_name: 'การจัดการธุรกิจค้าปลีก / การบัญชี',
    seed_login_count: 19,
    seed_days_ago: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)'
  },
  {
    id: 'anl-m09-3',
    username: 'worameth.s',
    full_name: 'นายวรเมธ ศรีวัฒนา',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาธุรกิจการค้าสมัยใหม่',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20211',
    major_name: 'การจัดการธุรกิจค้าปลีก / การบัญชี',
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // สาขา 10: การท่องเที่ยว / การโรงแรม (20701)
  {
    id: 'anl-m10-1',
    username: 'pattraporn.l',
    full_name: 'นางสาวภัทราพร เลิศบริการ',
    role_type: 'ครู',
    position_title: 'หัวหน้าสาขาวิชาการท่องเที่ยว / การโรงแรม',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20701',
    major_name: 'การท่องเที่ยว / การโรงแรม',
    seed_login_count: 27,
    seed_days_ago: 0,
    seed_hour_offset: 3,
    seed_consistent_7d: true,
    seed_last_menu: 'TRCT EduSmart (บันทึกแผนการสอน 3 ตอน)'
  },
  {
    id: 'anl-m10-2',
    username: 'chanidapa.w',
    full_name: 'นางสาวชนิดาภา วงศ์สุวรรณ',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาการโรงแรม',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20701',
    major_name: 'การท่องเที่ยว / การโรงแรม',
    seed_login_count: 13,
    seed_days_ago: 4,
    seed_consistent_7d: false,
    seed_last_menu: 'งานของฉัน (My Workspace)'
  },
  {
    id: 'anl-m10-3',
    username: 'apisit.s',
    full_name: 'นายอภิสิทธิ์ สายชล',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนประจำสาขาวิชาการท่องเที่ยว',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: '20701',
    major_name: 'การท่องเที่ยว / การโรงแรม',
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },

  // หมวดวิชาสมรรถนะแกนกลาง (สามัญสัมพันธ์ - สังกัดกลุ่มงานวิชาการ)
  {
    id: 'anl-core-01',
    username: 'narumon.j',
    full_name: 'นางสาวนฤมล จันทร์ทอง',
    role_type: 'ครู',
    position_title: 'หัวหน้าหมวดวิชาสมรรถนะแกนกลาง',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: null,
    major_name: null,
    seed_login_count: 29,
    seed_days_ago: 0,
    seed_hour_offset: 2,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบงานกลุ่มงาน (ตารางสอนและหลักสูตร)'
  },
  {
    id: 'anl-core-02',
    username: 'siriporn.w',
    full_name: 'นางสาวศิริพร วงศ์สว่าง',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนวิชาภาษาไทยและการสื่อสาร',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: null,
    major_name: null,
    seed_login_count: 16,
    seed_days_ago: 1,
    seed_consistent_7d: true,
    seed_last_menu: 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)'
  },
  {
    id: 'anl-core-03',
    username: 'alisa.k',
    full_name: 'นางสาวอลิสา เกียรติขจร',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนวิชาภาษาอังกฤษเพื่อการสื่อสารอาชีพ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: null,
    major_name: null,
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  },
  {
    id: 'anl-core-04',
    username: 'jakkrit.t',
    full_name: 'นายจักรกฤษณ์ ทองแท้',
    role_type: 'ครู',
    position_title: 'ครูผู้สอนวิชาสังคมศึกษา พลศึกษา และหน้าที่พลเมือง',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    major_code: null,
    major_name: null,
    seed_login_count: 0,
    seed_days_ago: null,
    seed_consistent_7d: false,
    seed_last_menu: '-'
  }
];

function mapAuditActionToMenuLabel(action: string, targetType?: string): string {
  const act = (action || '').toUpperCase();
  if (act.includes('STD02')) return 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync)';
  if (act.includes('EDUSMART') || act.includes('TEACHING') || act.includes('LESSON')) {
    return 'TRCT EduSmart (ควบคุมการเรียนการสอน)';
  }
  if (act.includes('LIBRARY')) return 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)';
  if (act.includes('GPS') || act.includes('SOS')) return 'ติดตามพิกัด GPS & SOS';
  if (act.includes('INVENTORY') || act.includes('PROCURE')) {
    return 'ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0)';
  }
  if (act.includes('WORKFLOW') || act.includes('APPROV')) return 'สายอนุมัติเอกสาร (Approval Workflow)';
  if (act.includes('TRANSFER') || act.includes('MODULE')) return 'โครงสร้าง 5 กลุ่มงาน (Department Modules)';
  if (act.includes('PERMISSION') || act.includes('USER')) return 'จัดการผู้ใช้งานและสิทธิ์ (RBAC)';
  if (act.includes('PDPA')) return 'ตั้งค่าระบบ (PDPA Compliance)';
  if (act.includes('BACKUP')) return 'ตั้งค่าระบบ (Backup & Recovery)';
  if (act.includes('LOGIN')) return 'เข้าสู่ระบบ (งานของฉัน My Workspace)';
  if (targetType === 'DATA_RECORD') return 'ระบบงานกลุ่มงาน (Operations Console)';
  return 'งานของฉัน (My Workspace)';
}

function classifyRoleType(
  roleCode: string,
  positionTitle: string
): 'ครู' | 'เจ้าหน้าที่' | 'ผู้บริหาร' {
  if (
    roleCode === 'SUPER_ADMIN' ||
    roleCode === 'DEPUTY_ADMIN' ||
    /ผู้อำนวยการ|รองผู้อำนวยการ|นายก|ผู้บริหาร/i.test(positionTitle)
  ) {
    return 'ผู้บริหาร';
  }
  if (
    roleCode === 'TEACHER' ||
    roleCode === 'MODULE_LEAD' ||
    /ครู|อาจารย์|หัวหน้าสาขา|หัวหน้าหมวด/i.test(positionTitle)
  ) {
    return 'ครู';
  }
  return 'เจ้าหน้าที่';
}

function resolveDeptName(deptId: string | undefined | null): { id: string; name: string } {
  const found = FIVE_DEPARTMENTS.find((d) => d.id === deptId);
  if (found) return { id: found.id, name: found.name_th };
  return { id: 'dept-acad', name: 'กลุ่มงานวิชาการ' };
}

function computeSeedTimestamp(daysAgo: number | null, hourOffset = 2): string | null {
  if (daysAgo === null) return null;
  const now = new Date();
  if (daysAgo === 0) {
    const dt = new Date(now.getTime() - Math.max(15, hourOffset * 55) * 60 * 1000);
    return dt.toISOString();
  }
  const dt = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000 - hourOffset * 3600 * 1000);
  return dt.toISOString();
}

function isSameLocalDay(isoString: string | null): boolean {
  if (!isoString) return false;
  const target = new Date(isoString);
  const now = new Date();
  return (
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate()
  );
}

function isWithinLast7Days(isoString: string | null): boolean {
  if (!isoString) return false;
  const diffMs = Date.now() - new Date(isoString).getTime();
  return diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
}

export function createUserAnalyticsRouter(deps: UserAnalyticsRouterDeps): Router {
  const router = Router();

  const requireSuperAdminOnly = (req: Request, res: Response): EnrichedUser | null => {
    const caller = deps.getAuthUser(req);
    if (!caller) {
      res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      return null;
    }
    if (caller.role_code !== 'SUPER_ADMIN') {
      res.status(403).json({
        success: false,
        error: 'ปฏิเสธการเข้าถึง: เฉพาะแอดมินหลัก (Super Admin) เท่านั้นที่สามารถดูสถิติการใช้งานระบบได้'
      });
      return null;
    }
    return caller;
  };

  router.get('/user-analytics/overview', async (req: Request, res: Response) => {
    const caller = requireSuperAdminOnly(req, res);
    if (!caller) return;

    try {
      const [dbUsers, auditLogs, pgLoginLogs, reminderEntries, directoryState] = await Promise.all([
        dbListUsers().catch(() => [] as EnrichedUser[]),
        dbListAuditLogs().catch(() => [] as SystemAuditLog[]),
        dbListLoginLogs(500).catch(() => [] as LoginLogRow[]),
        dbListEntries<ChatReminderRecord>('user_analytics', 'chat_reminder').catch(() => []),
        dbGetSetting<any>('personnel_directory_state', null).catch(() => null)
      ]);

      // Group real audit logs by user_id and user_name
      const logsByKey = new Map<string, SystemAuditLog[]>();
      for (const log of auditLogs) {
        const keys = [log.user_id, (log.user_name || '').trim()].filter(Boolean);
        for (const k of keys) {
          const arr = logsByKey.get(k) || [];
          arr.push(log);
          logsByKey.set(k, arr);
        }
      }

      // Merge dedicated public.login_logs rows (deduping within 5s of matching USER_LOGIN_SUCCESS audit log)
      for (const row of pgLoginLogs) {
        const rowTs = new Date(row.login_at).getTime();
        const existingForUser =
          logsByKey.get(row.user_id) || logsByKey.get((row.user_name || '').trim()) || [];
        const isDuplicate = existingForUser.some(
          (l) =>
            l.action === 'USER_LOGIN_SUCCESS' &&
            Math.abs(new Date(l.created_at).getTime() - rowTs) < 5000
        );
        if (isDuplicate) continue;

        const syntheticLog: SystemAuditLog = {
          id: `login-log-${row.id}`,
          user_id: row.user_id,
          user_name: row.user_name,
          user_role: row.user_role as any,
          action: row.action_type === 'LOGIN' ? 'USER_LOGIN_SUCCESS' : row.action_type,
          target_type: 'SECURITY_ALERT',
          target_id: row.user_id,
          details: {
            department: row.department,
            last_menu_accessed: row.last_menu_accessed
          },
          ip_address: '0.0.0.0',
          user_agent: 'PostgreSQL-LoginLog',
          severity: 'INFO',
          is_immutable: true,
          created_at: row.login_at
        };

        const keys = [row.user_id, (row.user_name || '').trim()].filter(Boolean);
        for (const k of keys) {
          const arr = logsByKey.get(k) || [];
          arr.push(syntheticLog);
          logsByKey.set(k, arr);
        }
      }

      // Group sent reminders by target_id and target_name
      const remindersList: ChatReminderRecord[] = reminderEntries
        .filter((e): e is ChatReminderRecord => Boolean(e && e.target_id))
        .sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime());

      const remindersByKey = new Map<string, ChatReminderRecord[]>();
      for (const rem of remindersList) {
        const keys = [rem.target_id, rem.target_user_id || '', (rem.target_name || '').trim()].filter(Boolean);
        for (const k of keys) {
          const arr = remindersByKey.get(k) || [];
          arr.push(rem);
          remindersByKey.set(k, arr);
        }
      }

      const byFullName = new Map<string, UserAnalyticsRecord>();

      // 1) Seed baseline personnel roster (all 5 departments & 10 majors)
      for (const p of COLLEGE_PERSONNEL_ROSTER) {
        const lastLogin = computeSeedTimestamp(p.seed_days_ago, p.seed_hour_offset ?? 2);
        const isActive = p.seed_login_count > 0 && lastLogin !== null;
        byFullName.set(p.full_name.trim(), {
          id: p.id,
          user_id: null,
          username: p.username,
          full_name: p.full_name,
          role_type: p.role_type,
          position_title: p.position_title,
          department_id: p.department_id,
          department_name: p.department_name,
          major_code: p.major_code,
          major_name: p.major_name,
          status: isActive ? 'ACTIVE' : 'INACTIVE',
          is_active_today: isActive && isSameLocalDay(lastLogin),
          is_consistent_7d: isActive && p.seed_consistent_7d && isWithinLast7Days(lastLogin),
          last_login_at: lastLogin,
          login_count: p.seed_login_count,
          last_action_menu: isActive ? p.seed_last_menu : '-',
          last_action_at: lastLogin,
          reminder_count: 0,
          last_reminded_at: null,
          last_reminder_message: null
        });
      }

      // 2) Merge any extra staff added via Personnel Directory state in PostgreSQL
      if (directoryState && Array.isArray(directoryState.support_departments)) {
        const mapSupDept = (id: string) => {
          if (id === 'sup-dept-1') return { id: 'dept-resource', name: 'กลุ่มงานบริหารทรัพยากร' };
          if (id === 'sup-dept-2') return { id: 'dept-plan', name: 'กลุ่มงานแผนและงบประมาณ' };
          if (id === 'sup-dept-3') return { id: 'dept-acad', name: 'กลุ่มงานวิชาการ' };
          if (id === 'sup-dept-4') return { id: 'dept-student', name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา' };
          return { id: 'dept-strategy', name: 'กลุ่มงานกลยุทธ์และความร่วมมือ' };
        };
        for (const unit of directoryState.support_departments) {
          const deptInfo = mapSupDept(unit.id);
          const people = [unit.head, ...(Array.isArray(unit.members) ? unit.members : [])].filter(Boolean);
          for (const person of people) {
            const cleanName = String(person.full_name || '').trim();
            if (!cleanName || byFullName.has(cleanName)) continue;
            byFullName.set(cleanName, {
              id: person.id || `dir-${cleanName}`,
              user_id: null,
              username: person.id || 'staff',
              full_name: cleanName,
              role_type: classifyRoleType('STAFF', person.position_title || ''),
              position_title: person.position_title || 'บุคลากรสายสนับสนุน',
              department_id: deptInfo.id,
              department_name: deptInfo.name,
              major_code: null,
              major_name: null,
              status: 'INACTIVE',
              is_active_today: false,
              is_consistent_7d: false,
              last_login_at: null,
              login_count: 0,
              last_action_menu: '-',
              last_action_at: null,
              reminder_count: 0,
              last_reminded_at: null,
              last_reminder_message: null
            });
          }
        }
      }

      // 3) Merge real PostgreSQL staff/teacher/executive accounts (exclude STUDENT, PARENT, EXTERNAL_GUEST)
      const staffDbUsers = dbUsers.filter(
        (u) =>
          u.role_code !== 'STUDENT' &&
          u.role_code !== 'PARENT' &&
          u.login_mode !== 'EXTERNAL_GUEST' &&
          u.status !== 'deleted'
      );

      for (const u of staffDbUsers) {
        const cleanName = (u.full_name || '').trim();
        if (!cleanName) continue;
        const existing = byFullName.get(cleanName);
        const deptInfo = resolveDeptName(u.department_id);
        const userLogs = [
          ...(logsByKey.get(u.id) || []),
          ...(logsByKey.get(cleanName) || [])
        ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        const loginLogs = userLogs.filter((l) => l.action === 'USER_LOGIN_SUCCESS');
        const actionLogs = userLogs.filter((l) => l.action !== 'USER_LOGIN_SUCCESS');
        const latestLog = userLogs[0] || null;
        const latestAction = actionLogs[0] || latestLog;

        if (existing) {
          existing.user_id = u.id;
          existing.username = u.username || existing.username;
          if (userLogs.length > 0) {
            const realLoginCount = Math.max(loginLogs.length, 1);
            existing.login_count = existing.login_count + realLoginCount;
            const latestIso = latestLog.created_at;
            if (!existing.last_login_at || new Date(latestIso) > new Date(existing.last_login_at)) {
              existing.last_login_at = latestIso;
            }
            existing.status = 'ACTIVE';
            existing.is_active_today = isSameLocalDay(existing.last_login_at);
            if (isWithinLast7Days(existing.last_login_at) && existing.login_count >= 2) {
              existing.is_consistent_7d = true;
            }
            if (latestAction) {
              const explicitMenu =
                latestAction.details &&
                typeof (latestAction.details as Record<string, unknown>).last_menu_accessed === 'string'
                  ? String((latestAction.details as Record<string, unknown>).last_menu_accessed).trim()
                  : '';
              existing.last_action_menu =
                explicitMenu ||
                mapAuditActionToMenuLabel(latestAction.action, latestAction.target_type);
              existing.last_action_at = latestAction.created_at;
            }
          }
        } else {
          const hasLogs = userLogs.length > 0;
          const lastLoginAt = latestLog ? latestLog.created_at : null;
          const loginCount = hasLogs ? Math.max(loginLogs.length, 1) : 0;
          const matchedMajor = TEN_MAJORS.find(
            (m) =>
              (u.major_code && u.major_code === m.code) ||
              (u.major_name && m.name_th.includes(u.major_name)) ||
              (u.position_title && u.position_title.includes(m.name_th.split('/')[0].trim()))
          );
          const explicitMenu =
            latestAction?.details &&
            typeof (latestAction.details as Record<string, unknown>).last_menu_accessed === 'string'
              ? String((latestAction.details as Record<string, unknown>).last_menu_accessed).trim()
              : '';
          byFullName.set(cleanName, {
            id: u.id,
            user_id: u.id,
            username: u.username,
            full_name: cleanName,
            role_type: classifyRoleType(u.role_code, u.position_title || ''),
            position_title: u.position_title || 'บุคลากรวิทยาลัยฯ',
            department_id: deptInfo.id,
            department_name: deptInfo.name,
            major_code: matchedMajor?.code || null,
            major_name: matchedMajor?.name_th || null,
            status: hasLogs ? 'ACTIVE' : 'INACTIVE',
            is_active_today: hasLogs && isSameLocalDay(lastLoginAt),
            is_consistent_7d: hasLogs && loginCount >= 2 && isWithinLast7Days(lastLoginAt),
            last_login_at: lastLoginAt,
            login_count: loginCount,
            last_action_menu: latestAction
              ? explicitMenu ||
                mapAuditActionToMenuLabel(latestAction.action, latestAction.target_type)
              : '-',
            last_action_at: latestAction ? latestAction.created_at : null,
            reminder_count: 0,
            last_reminded_at: null,
            last_reminder_message: null
          });
        }
      }

      // 4) Attach reminder counts & latest reminder info
      const records = Array.from(byFullName.values()).map((rec) => {
        const rems =
          remindersByKey.get(rec.id) ||
          (rec.user_id ? remindersByKey.get(rec.user_id) : undefined) ||
          remindersByKey.get(rec.full_name) ||
          [];
        if (rems.length > 0) {
          return {
            ...rec,
            reminder_count: rems.length,
            last_reminded_at: rems[0].sent_at,
            last_reminder_message: rems[0].message
          };
        }
        return rec;
      });

      // Sort: Inactive or most recent logins nicely ordered (Active newest first, then Inactive)
      records.sort((a, b) => {
        if (a.status === 'ACTIVE' && b.status === 'INACTIVE') return -1;
        if (a.status === 'INACTIVE' && b.status === 'ACTIVE') return 1;
        if (a.last_login_at && b.last_login_at) {
          return new Date(b.last_login_at).getTime() - new Date(a.last_login_at).getTime();
        }
        return a.full_name.localeCompare(b.full_name, 'th');
      });

      const totalPersonnel = records.length;
      const activeToday = records.filter((r) => r.is_active_today).length;
      const consistent7Days = records.filter((r) => r.is_consistent_7d).length;
      const inactiveCount = records.filter((r) => r.status === 'INACTIVE').length;
      const activeCount = records.filter((r) => r.status === 'ACTIVE').length;
      const teacherCount = records.filter((r) => r.role_type === 'ครู').length;
      const staffCount = records.filter((r) => r.role_type === 'เจ้าหน้าที่').length;
      const executiveCount = records.filter((r) => r.role_type === 'ผู้บริหาร').length;

      // Department breakdown (5 กลุ่มงาน)
      const departmentStats = FIVE_DEPARTMENTS.map((dept) => {
        const members = records.filter((r) => r.department_id === dept.id);
        const total = members.length;
        const active = members.filter((m) => m.status === 'ACTIVE').length;
        const inactive = total - active;
        const today = members.filter((m) => m.is_active_today).length;
        const rate = total > 0 ? Math.round((active / total) * 100) : 0;
        return {
          id: dept.id,
          name_th: dept.name_th,
          total,
          active,
          inactive,
          active_today: today,
          rate_percent: rate
        };
      });

      // Major breakdown (10 สาขาวิชา)
      const majorStats = TEN_MAJORS.map((maj) => {
        const members = records.filter((r) => r.major_code === maj.code);
        const total = members.length;
        const active = members.filter((m) => m.status === 'ACTIVE').length;
        const inactive = total - active;
        const today = members.filter((m) => m.is_active_today).length;
        const rate = total > 0 ? Math.round((active / total) * 100) : 0;
        return {
          code: maj.code,
          name_th: maj.name_th,
          total,
          active,
          inactive,
          active_today: today,
          rate_percent: rate
        };
      });

      return res.json({
        success: true,
        data: {
          generated_at: new Date().toISOString(),
          summary: {
            total_personnel: totalPersonnel,
            teacher_count: teacherCount,
            staff_count: staffCount,
            executive_count: executiveCount,
            active_today: activeToday,
            consistent_7_days: consistent7Days,
            active_count: activeCount,
            inactive_count: inactiveCount
          },
          department_stats: departmentStats,
          major_stats: majorStats,
          records,
          sent_reminders: remindersList.slice(0, 30)
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถโหลดข้อมูลสถิติการใช้งานระบบได้'
      });
    }
  });

  router.post('/user-analytics/send-reminder', async (req: Request, res: Response) => {
    const caller = requireSuperAdminOnly(req, res);
    if (!caller) return;

    try {
      const targetId = String(req.body?.target_id || '').trim();
      const targetUserId = req.body?.target_user_id ? String(req.body.target_user_id).trim() : null;
      const targetName = String(req.body?.target_name || '').trim();
      const targetPosition = String(req.body?.target_position || 'ครู / บุคลากร').trim();
      const departmentName = String(req.body?.department_name || 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง').trim();
      const customMessage = String(req.body?.message || '').trim();

      if (!targetId || !targetName) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุข้อมูลผู้รับข้อความแจ้งเตือนให้ครบถ้วน'
        });
      }

      const messageText =
        customMessage ||
        `เรียน ${targetName} ขอเชิญเข้าสู่ระบบบริหารจัดการสถานศึกษา TRCT E-Management เพื่อตรวจสอบภาระงานและบันทึกข้อมูลประจำกลุ่มงาน/สาขาวิชาของท่าน หากพบปัญหาในการเข้าสู่ระบบกรุณาติดต่อผู้ดูแลระบบหลัก`;

      const now = new Date().toISOString();
      const reminderRecord: ChatReminderRecord = {
        id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        target_id: targetId,
        target_user_id: targetUserId,
        target_name: targetName,
        target_position: targetPosition,
        department_name: departmentName,
        message: messageText,
        sent_by: caller.full_name,
        sent_at: now,
        channel: 'IN_APP_CHAT_INBOX'
      };

      // 1) Persist into user_analytics / chat_reminder log
      await dbInsertEntry(
        'user_analytics',
        'chat_reminder',
        `แจ้งเตือนเข้าใช้งานระบบ: ${targetName}`,
        'SENT',
        reminderRecord,
        caller.id
      );

      // 1.5) Deliver immediately into the recipient's private Direct Chat DM room (PostgreSQL + real-time WebSocket)
      let directChatDelivered = false;
      if (deps.onReminderSentToDirectChat) {
        await deps.onReminderSentToDirectChat({
          senderUser: caller,
          targetUserId,
          targetName,
          targetPosition,
          departmentName,
          message: messageText
        });
        directChatDelivered = true;
      }

      // 2) Push into system_notifications so it appears in the user's Notification / Chat Inbox
      await deps.addNotification({
        id: `ntf-rem-${Date.now()}`,
        recipient_user_id: targetUserId || targetId,
        title: `ข้อความแจ้งเตือนจากผู้ดูแลระบบถึง ${targetName}`,
        message: messageText,
        type: 'SYSTEM_ALERT',
        link_url: '/direct_chat',
        is_read: false,
        created_at: now
      });

      // 3) Record immutable audit log
      await deps.addAuditLog({
        id: `log-rem-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'ANALYTICS_INACTIVE_REMINDER_SENT',
        target_type: 'SECURITY_ALERT',
        target_id: targetUserId || targetId,
        details: {
          target_name: targetName,
          department_name: departmentName,
          channel: directChatDelivered ? 'DIRECT_CHAT_AND_INBOX' : 'IN_APP_CHAT_INBOX',
          message_preview: messageText.slice(0, 120)
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      return res.json({
        success: true,
        message: directChatDelivered
          ? `ส่งข้อความแจ้งเตือนเข้าห้องแชทส่วนตัว (Direct Chat) ของ "${targetName}" และบันทึกประวัติเรียบร้อยแล้ว`
          : `ส่งข้อความกระตุ้นเตือนไปยังกล่องแชทของ "${targetName}" เรียบร้อยแล้ว`,
        data: reminderRecord
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถส่งข้อความแจ้งเตือนได้'
      });
    }
  });

  return router;
}
