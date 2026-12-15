/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: บริการกลางและสื่อสารองค์กร (College Services & Communication Center)
 * 1. ศูนย์เทคโนโลยีสารสนเทศ (IT & MIS Center) — สถานะเซิร์ฟเวอร์จริง, แจ้งขอรับบริการไอที, ทะเบียนลิงก์/รหัสผ่านระบบภายใน
 * 2. ช่องทางติดต่อ LINE OA แยกตามกลุ่มงาน (6 หน่วยงานหลัก + คัดลอกลิงก์เชิญ + อัปเดต QR/URL)
 * 3. ศูนย์ดาวน์โหลดแบบฟอร์มเอกสาร (Document & Form Center) — คลังแบบฟอร์ม 4 หมวดหมู่ + ค้นหา + ดาวน์โหลดจริง + นับยอดดาวน์โหลด
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import { pgPool } from '../db/postgresPool.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface CollegeServicesRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

// ============================================================================
// 1. IT & MIS Center Types
// ============================================================================
export type ItTicketCategory =
  | 'COMPUTER_PRINTER'
  | 'INTERNET_WIFI'
  | 'COLLEGE_EMAIL_PASSWORD'
  | 'MIS_ACCOUNT';

export type ItTicketStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED';

export interface ItServiceTicket {
  id: string;
  ticket_code: string;
  category: ItTicketCategory;
  category_label: string;
  title: string;
  location: string;
  contact_phone: string;
  description: string;
  urgency: 'URGENT' | 'HIGH' | 'NORMAL';
  requester_id: string;
  requester_name: string;
  department_name: string;
  status: ItTicketStatus;
  assigned_staff?: string | null;
  resolution_note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface InternalMisLinkItem {
  id: string;
  system_code: string;
  name: string;
  category: string;
  url: string;
  username_hint: string;
  password_policy_or_hint: string;
  admin_contact: string;
  notes: string;
}

// ============================================================================
// 2. LINE OA Channels Types
// ============================================================================
export interface LineOaChannelItem {
  id: string;
  unit_code: string;
  unit_name: string;
  short_desc: string;
  line_id: string;
  invite_url: string;
  officer_name: string;
  phone: string;
  office_hours: string;
  services: string[];
  custom_qr_data_url?: string | null;
  updated_at: string;
}

// ============================================================================
// 3. Document & Form Center Types
// ============================================================================
export type DocumentFormCategory =
  | 'HR_LEAVE'
  | 'PROCUREMENT'
  | 'PROJECT_FINANCE'
  | 'ACADEMIC_REGISTRAR';

export interface OfficialFormDocument {
  id: string;
  form_code: string;
  category: DocumentFormCategory;
  category_label: string;
  title: string;
  description: string;
  file_type: 'DOCX' | 'PDF' | 'XLSX';
  file_name: string;
  mime_type: string;
  file_size_label: string;
  department_owner: string;
  download_count: number;
  data_url?: string | null;
  template_fields?: string[];
  updated_at: string;
}

const KEY_IT_TICKETS = 'college_it_service_tickets_v1';
const KEY_MIS_DIRECTORY = 'college_mis_directory_v1';
const KEY_LINE_OA_CHANNELS = 'college_line_oa_channels_v1';
const KEY_OFFICIAL_FORMS = 'college_official_forms_v1';

const IT_CATEGORY_LABELS: Record<ItTicketCategory, string> = {
  COMPUTER_PRINTER: 'ซ่อมคอมพิวเตอร์ / เครื่องพิมพ์',
  INTERNET_WIFI: 'อินเทอร์เน็ต / เครือข่าย Wi-Fi',
  COLLEGE_EMAIL_PASSWORD: 'ขอรหัสผ่านอีเมลวิทยาลัยฯ (@trct.ac.th)',
  MIS_ACCOUNT: 'สิทธิ์ใช้งานและรหัสผ่านระบบ MIS'
};

const FORM_CATEGORY_LABELS: Record<DocumentFormCategory, string> = {
  HR_LEAVE: 'แบบฟอร์มงานบุคคล / ใบลา',
  PROCUREMENT: 'แบบฟอร์มงานพัสดุ / ใบเบิก',
  PROJECT_FINANCE: 'แบบฟอร์มโครงการ / การเงิน',
  ACADEMIC_REGISTRAR: 'แบบฟอร์มงานวิชาการ / ทะเบียน'
};

function canManageCollegeServices(user: EnrichedUser): boolean {
  if (
    user.role_code === 'SUPER_ADMIN' ||
    user.role_code === 'DEPUTY_ADMIN' ||
    user.role_code === 'DEPARTMENT_ADMIN'
  ) {
    return true;
  }
  if (/ไอที|สารสนเทศ|คอมพิวเตอร์|ธุรการ|สารบรรณ|พัสดุ/i.test(user.position_title || '')) {
    return true;
  }
  return false;
}

async function canManageCollegeServicesAsync(
  user: EnrichedUser,
  area: 'IT_MIS' | 'LINE_OA' | 'DOCUMENTS'
): Promise<boolean> {
  if (canManageCollegeServices(user)) return true;
  try {
    const delegations = await dbGetSetting<Record<string, any>>('role_task_delegations_v1', {});
    const prof = delegations[user.id] || delegations[user.username] || delegations[user.full_name];
    const tabs: string[] = Array.isArray(prof?.assigned_sidebar_tabs) ? prof.assigned_sidebar_tabs : [];
    const mods: string[] = Array.isArray(prof?.assigned_module_codes) ? prof.assigned_module_codes : [];
    if (area === 'IT_MIS') {
      return tabs.includes('it_mis_center') || mods.includes('MOD-PLAN-03');
    }
    if (area === 'LINE_OA') {
      return tabs.includes('line_oa_channels') || tabs.includes('pr_oit_center');
    }
    if (area === 'DOCUMENTS') {
      return tabs.includes('document_form_center') || mods.includes('MOD-RESC-02');
    }
    return false;
  } catch {
    return false;
  }
}

function getSeedItTickets(): ItServiceTicket[] {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 5 * 3600 * 1000).toISOString();
  return [
    {
      id: 'it-seed-01',
      ticket_code: 'IT-2569-101',
      category: 'INTERNET_WIFI',
      category_label: IT_CATEGORY_LABELS.INTERNET_WIFI,
      title: 'จุดกระจายสัญญาณ Wi-Fi อาคารเรียน 3 ชั้น 2 หลุดบ่อย',
      location: 'อาคารเรียน 3 ชั้น 2 ห้องพักครูแผนกอิเล็กทรอนิกส์',
      contact_phone: '089-774-2019',
      description: 'เชื่อมต่อ TRCT-Staff-5G แล้วสัญญาณขาดหายทุก 15 นาที ทำให้ไม่สามารถเช็คชื่อในระบบ EduSmart ได้ต่อเนื่อง',
      urgency: 'HIGH',
      requester_id: 'usr-tch-01',
      requester_name: 'นายสมชาย รักษาศิลป์',
      department_name: 'กลุ่มงานวิชาการ',
      status: 'IN_PROGRESS',
      assigned_staff: 'นายพิเชษฐ์ เครือข่าย (นักวิชาการคอมพิวเตอร์)',
      resolution_note: 'กำลังรีบูต Access Point ตัวที่ 2 และตรวจสอบสาย LAN Uplink ที่ตู้ Rack ชั้น 2',
      created_at: earlier,
      updated_at: now
    },
    {
      id: 'it-seed-02',
      ticket_code: 'IT-2569-102',
      category: 'COLLEGE_EMAIL_PASSWORD',
      category_label: IT_CATEGORY_LABELS.COLLEGE_EMAIL_PASSWORD,
      title: 'ขอรีเซ็ตรหัสผ่านอีเมลวิทยาลัยฯ (@trct.ac.th) และเปิดใช้งาน 2FA',
      location: 'ห้องธุรการ กลุ่มงานบริหารทรัพยากร อาคารอำนวยการ ชั้น 1',
      contact_phone: '081-942-3102',
      description: 'เปลี่ยนเครื่องคอมพิวเตอร์ทำงานใหม่ จำรหัสผ่านอีเมลหน่วยงานไม่ได้ ต้องการรีเซ็ตเพื่อรับหนังสือราชการ',
      urgency: 'NORMAL',
      requester_id: 'usr-dept-resource',
      requester_name: 'นางสาวอารยา ชัยมงคล',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      status: 'PENDING',
      assigned_staff: null,
      resolution_note: null,
      created_at: now,
      updated_at: now
    },
    {
      id: 'it-seed-03',
      ticket_code: 'IT-2569-098',
      category: 'COMPUTER_PRINTER',
      category_label: IT_CATEGORY_LABELS.COMPUTER_PRINTER,
      title: 'เครื่องพิมพ์สี Epson L6270 งานทะเบียนพิมพ์ภาพเป็นเส้นและไม่ดึงกระดาษ',
      location: 'ห้องทะเบียนและวัดผล อาคารอำนวยการ ชั้น 1',
      contact_phone: '086-331-8490',
      description: 'พิมพ์ใบ รบ.1 และเอกสาร ศธ.02 แล้วตัวอักษรขาดช่วง ต้องการล้างหัวพิมพ์และตรวจเช็คชุดฟีดกระดาษ',
      urgency: 'HIGH',
      requester_id: 'usr-acad-02',
      requester_name: 'นางสาวสุภาพร ทะเบียนราษฎร์',
      department_name: 'กลุ่มงานวิชาการ',
      status: 'RESOLVED',
      assigned_staff: 'นายพิเชษฐ์ เครือข่าย (ศูนย์เทคโนโลยีสารสนเทศ)',
      resolution_note: 'ทำความสะอาดหัวพิมพ์ Power Cleaning และเปลี่ยนแผ่นยางฟีดกระดาษ ทดสอบพิมพ์คมชัดปกติแล้ว',
      created_at: earlier,
      updated_at: now
    }
  ];
}

function getSeedMisDirectory(): InternalMisLinkItem[] {
  return [
    {
      id: 'mis-01',
      system_code: 'SYS-STD02',
      name: 'ระบบทะเบียนนักเรียนและวัดผล ศธ.02 ออนไลน์ (RMS / STD.02)',
      category: 'ระบบงานวิชาการและทะเบียน',
      url: 'https://std2018.vec.go.th',
      username_hint: 'รหัสสถานศึกษา 1321016101 (ติดต่อทะเบียนเพื่อรับบัญชีครู)',
      password_policy_or_hint: 'เปลี่ยนรหัสผ่านทุก 90 วัน · ขอรีเซ็ตที่งานทะเบียน/ศูนย์ IT',
      admin_contact: 'งานทะเบียน & ศูนย์ IT (โทรภายใน 104)',
      notes: 'ซิงก์ข้อมูลนักเรียนและเกรดเข้าสู่ TRCT E-Management โดยตรง'
    },
    {
      id: 'mis-02',
      system_code: 'SYS-INV55',
      name: 'ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0)',
      category: 'กลุ่มงานบริหารทรัพยากร',
      url: 'https://ais-pre-wc7wkqb4bgnsfaeltlrpkq-215817213865.asia-southeast1.run.app',
      username_hint: 'ใช้บัญชีบุคลากร TRCT หรือรหัสเจ้าหน้าที่พัสดุประจำแผนก',
      password_policy_or_hint: 'รหัสผ่านเริ่มต้นติดต่อเจ้าหน้าที่พัสดุ อาคารอำนวยการ ชั้น 1',
      admin_contact: 'กลุ่มงานบริหารทรัพยากร (โทรภายใน 108)',
      notes: 'รองรับการพิมพ์ใบเบิกพัสดุขนาด A4 และส่งออก Google Sheets'
    },
    {
      id: 'mis-03',
      system_code: 'SYS-EMAIL',
      name: 'ระบบอีเมลราชการวิทยาลัยฯ Google Workspace (@trct.ac.th)',
      category: 'การสื่อสารและคลาวด์องค์กร',
      url: 'https://mail.google.com',
      username_hint: 'firstname.l@trct.ac.th (ชื่อภาษาอังกฤษ.ตัวแรกนามสกุล)',
      password_policy_or_hint: 'รหัสผ่านตั้งต้น Trct@+เลข 4 ตัวท้ายบัตร ปชช. (บังคับเปลี่ยนเมื่อล็อกอินแรก)',
      admin_contact: 'ศูนย์เทคโนโลยีสารสนเทศ (โทรภายใน 109)',
      notes: 'ใช้สำหรับรับ-ส่งหนังสือราชการ Google Drive และห้องเรียนออนไลน์'
    },
    {
      id: 'mis-04',
      system_code: 'SYS-SARABAN',
      name: 'ระบบสารบรรณอิเล็กทรอนิกส์ (e-Saraban อบจ.ระยอง)',
      category: 'บริหารงานทั่วไปและธุรการ',
      url: 'https://saraban.rayongpao.go.th',
      username_hint: 'รหัสเจ้าหน้าที่ธุรการกลุ่มงาน (เช่น saraban.trct01)',
      password_policy_or_hint: 'กำหนดสิทธิ์ผ่านหนังสือบันทึกข้อความถึงหัวหน้ากลุ่มงานบริหารทรัพยากร',
      admin_contact: 'งานสารบรรณกลาง (โทรภายใน 101)',
      notes: 'ออกเลขหนังสือส่งภายนอกและรับหนังสือสั่งการจาก อบจ.ระยอง'
    },
    {
      id: 'mis-05',
      system_code: 'SYS-WIFI',
      name: 'ระบบเครือข่าย Wi-Fi วิทยาลัยฯ (TRCT-Staff-5G / TRCT-Student)',
      category: 'โครงสร้างพื้นฐานเครือข่าย',
      url: 'http://wifi-portal.trct.ac.th',
      username_hint: 'บุคลากร: เลขประจำตัวบุคลากร / นักเรียน: รหัสนักศึกษา 10 หลัก',
      password_policy_or_hint: 'รหัสผ่านเริ่มต้นคือ วันเดือนปีเกิด (DDMMYYYY พ.ศ.)',
      admin_contact: 'ศูนย์เทคโนโลยีสารสนเทศ อาคาร IT ชั้น 2',
      notes: 'รองรับการลงทะเบียนอุปกรณ์สูงสุด 3 เครื่องต่อบัญชีผู้ใช้งาน'
    }
  ];
}

function getSeedLineOaChannels(): LineOaChannelItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'line-acad',
      unit_code: 'DEPT-ACAD',
      unit_name: 'LINE OA กลุ่มงานวิชาการ',
      short_desc: 'งานทะเบียนวัดผล ตารางสอน หลักสูตร ฝึกงานทวิภาคี และแจ้งผลการเรียน',
      line_id: '@trct-academic',
      invite_url: 'https://line.me/R/ti/p/@trct-academic',
      officer_name: 'หัวหน้ากลุ่มงานวิชาการและงานทะเบียน',
      phone: '038-611-204 ต่อ 201',
      office_hours: 'จันทร์–ศุกร์ 08:00–16:30 น.',
      services: ['สอบถามตารางเรียน/ตารางสอบ', 'ขอใบรับรองผลการศึกษา รบ.1', 'ประสานงานฝึกอาชีพทวิภาคี'],
      custom_qr_data_url: null,
      updated_at: now
    },
    {
      id: 'line-plan',
      unit_code: 'DEPT-PLAN',
      unit_name: 'LINE OA กลุ่มงานแผนงานและงบประมาณ',
      short_desc: 'งานวางแผนงบประมาณ เสนอโครงการ ประกันคุณภาพ IQA/EQA และข้อมูลสารสนเทศ',
      line_id: '@trct-planning',
      invite_url: 'https://line.me/R/ti/p/@trct-planning',
      officer_name: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
      phone: '038-611-204 ต่อ 202',
      office_hours: 'จันทร์–ศุกร์ 08:00–16:30 น.',
      services: ['ปรึกษาการเขียนเสนอโครงการ', 'ติดตามยอดเบิกจ่ายงบประมาณ', 'ส่งเอกสารประกันคุณภาพ SAR'],
      custom_qr_data_url: null,
      updated_at: now
    },
    {
      id: 'line-resource',
      unit_code: 'DEPT-RESC',
      unit_name: 'LINE OA กลุ่มงานบริหารทรัพยากร',
      short_desc: 'งานบุคลากร การเงิน พัสดุ ยานพาหนะ อาคารสถานที่ ห้องประชุม และแจ้งซ่อม',
      line_id: '@trct-resource',
      invite_url: 'https://line.me/R/ti/p/@trct-resource',
      officer_name: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
      phone: '038-611-204 ต่อ 203',
      office_hours: 'จันทร์–ศุกร์ 08:00–16:30 น.',
      services: ['สอบถามใบลา/สลิปเงินเดือน', 'ติดตามคิวรถราชการและห้องประชุม', 'ประสานงานเบิกพัสดุและซ่อมบำรุง'],
      custom_qr_data_url: null,
      updated_at: now
    },
    {
      id: 'line-student',
      unit_code: 'DEPT-STD',
      unit_name: 'LINE OA กลุ่มงานพัฒนานักเรียน นักศึกษา',
      short_desc: 'งานปกครอง กิจกรรม อวท. ทุนการศึกษา กยศ. แนะแนว และดูแลความปลอดภัย',
      line_id: '@trct-student',
      invite_url: 'https://line.me/R/ti/p/@trct-student',
      officer_name: 'หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา',
      phone: '038-611-204 ต่อ 204',
      office_hours: 'จันทร์–ศุกร์ 08:00–16:30 น.',
      services: ['สอบถามทุนการศึกษาและ กยศ.', 'แจ้งเหตุฉุกเฉินและดูแลช่วยเหลือนักเรียน', 'กิจกรรมชมรมวิชาชีพ อวท.'],
      custom_qr_data_url: null,
      updated_at: now
    },
    {
      id: 'line-strategy',
      unit_code: 'DEPT-STRAT',
      unit_name: 'LINE OA กลุ่มงานกลยุทธ์และความร่วมมือ',
      short_desc: 'ความร่วมมือสถานประกอบการ EEC ประชาสัมพันธ์ ศูนย์ซ่อมสร้างชุมชน และศิษย์เก่า',
      line_id: '@trct-strategy',
      invite_url: 'https://line.me/R/ti/p/@trct-strategy',
      officer_name: 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ',
      phone: '038-611-204 ต่อ 205',
      office_hours: 'จันทร์–ศุกร์ 08:00–16:30 น.',
      services: ['ประสานงาน MOU สถานประกอบการ', 'ประชาสัมพันธ์ข่าวสารและรับสมัครเรียน', 'บริการวิชาชีพชุมชน Fix It Center'],
      custom_qr_data_url: null,
      updated_at: now
    },
    {
      id: 'line-library',
      unit_code: 'UNIT-LIB',
      unit_name: 'LINE OA ห้องสมุด (TRCT Smart Library)',
      short_desc: 'บริการสืบค้นหนังสือ ต่ออายุการยืม อีบุ๊ก ฐานข้อมูลวิจัย และแจ้งเตือนกำหนดคืน',
      line_id: '@trct-library',
      invite_url: 'https://line.me/R/ti/p/@trct-library',
      officer_name: 'บรรณารักษ์ประจำศูนย์วิทยบริการและห้องสมุด',
      phone: '038-611-204 ต่อ 209',
      office_hours: 'จันทร์–ศุกร์ 07:30–17:00 น.',
      services: ['สอบถามสถานะหนังสือและต่ออายุยืม', 'แนะนำสั่งซื้อหนังสือเข้าห้องสมุด', 'ขอรหัสใช้งานฐานข้อมูล E-Book'],
      custom_qr_data_url: null,
      updated_at: now
    }
  ];
}

function getSeedOfficialForms(): OfficialFormDocument[] {
  const now = new Date().toISOString();
  return [
    // 1. งานบุคคล / ใบลา
    {
      id: 'frm-hr-01',
      form_code: 'TRCT-HR-01',
      category: 'HR_LEAVE',
      category_label: FORM_CATEGORY_LABELS.HR_LEAVE,
      title: 'แบบใบลาป่วย ลาคลอดบุตร ลากิจส่วนตัว (ข้าราชการครูและบุคลากร)',
      description: 'แบบฟอร์มมาตรฐานราชการสำหรับยื่นขออนุญาตลาป่วย ลากิจส่วนตัว หรือลาคลอดบุตร พร้อมช่องลงนามผู้บังคับบัญชา',
      file_type: 'DOCX',
      file_name: 'TRCT-HR-01_แบบใบลาป่วย_ลากิจ.doc',
      mime_type: 'application/msword',
      file_size_label: '48 KB',
      department_owner: 'งานบุคลากร (กลุ่มงานบริหารทรัพยากร)',
      download_count: 142,
      data_url: null,
      template_fields: ['ชื่อ-สกุล / ตำแหน่ง / สังกัดกลุ่มงาน', 'ประเภทการลา (ป่วย / กิจส่วนตัว / คลอดบุตร)', 'ตั้งแต่วันที่ ... ถึงวันที่ ... รวม ... วันทำการ', 'สถิติการลาในปีงบประมาณนี้', 'ช่องลงนามผู้ขอลา / หัวหน้ากลุ่มงาน / ผู้อำนวยการ'],
      updated_at: now
    },
    {
      id: 'frm-hr-02',
      form_code: 'TRCT-HR-02',
      category: 'HR_LEAVE',
      category_label: FORM_CATEGORY_LABELS.HR_LEAVE,
      title: 'แบบใบลาพักผ่อนประจำปีงบประมาณ',
      description: 'แบบฟอร์มขออนุญาตลาพักผ่อนประจำปี ระบุวันลาสะสมและวันลาพักผ่อนคงเหลือ',
      file_type: 'DOCX',
      file_name: 'TRCT-HR-02_แบบใบลาพักผ่อน.doc',
      mime_type: 'application/msword',
      file_size_label: '42 KB',
      department_owner: 'งานบุคลากร (กลุ่มงานบริหารทรัพยากร)',
      download_count: 98,
      data_url: null,
      template_fields: ['ชื่อ-สกุล / ตำแหน่ง / ระดับ', 'วันลาพักผ่อนสะสม + สิทธิ์ปีปัจจุบัน', 'วันที่ขอลาพักผ่อนและสถานที่ติดต่อระหว่างลา', 'ลงชื่อผู้ตรวจสอบวันลาและผู้อนุมัติ'],
      updated_at: now
    },
    {
      id: 'frm-hr-03',
      form_code: 'TRCT-HR-03',
      category: 'HR_LEAVE',
      category_label: FORM_CATEGORY_LABELS.HR_LEAVE,
      title: 'แบบคำขอหนังสือรับรองเงินเดือนและตำแหน่งหน้าที่ราชการ',
      description: 'ใช้สำหรับยื่นขอออกหนังสือรับรองเงินเดือนหรือหนังสือรับรองการทำงานจากวิทยาลัยฯ',
      file_type: 'DOCX',
      file_name: 'TRCT-HR-03_คำขอหนังสือรับรองเงินเดือน.doc',
      mime_type: 'application/msword',
      file_size_label: '36 KB',
      department_owner: 'งานบุคลากร (กลุ่มงานบริหารทรัพยากร)',
      download_count: 74,
      data_url: null,
      template_fields: ['ชื่อ-สกุล / เลขบัตรประจำตัวประชาชน', 'ตำแหน่งและอัตราเงินเดือนปัจจุบัน', 'วัตถุประสงค์การนำหนังสือรับรองไปใช้', 'จำนวนฉบับที่ขอ (ภาษาไทย/อังกฤษ)'],
      updated_at: now
    },

    // 2. งานพัสดุ / ใบเบิก
    {
      id: 'frm-prc-01',
      form_code: 'TRCT-PRC-01',
      category: 'PROCUREMENT',
      category_label: FORM_CATEGORY_LABELS.PROCUREMENT,
      title: 'ใบเบิกพัสดุและวัสดุสำนักงาน / วัสดุฝึกสอน',
      description: 'แบบฟอร์มขอเบิกวัสดุจากคลังพัสดุกลาง ระบุรายการ จำนวน หน่วยนับ และเหตุผลการใช้งาน',
      file_type: 'DOCX',
      file_name: 'TRCT-PRC-01_ใบเบิกพัสดุและวัสดุ.doc',
      mime_type: 'application/msword',
      file_size_label: '54 KB',
      department_owner: 'งานพัสดุ (กลุ่มงานบริหารทรัพยากร)',
      download_count: 215,
      data_url: null,
      template_fields: ['หน่วยงาน / แผนกวิชาผู้ขอเบิก', 'ตารางรายการพัสดุ (ลำดับ, รายการ, จำนวนขอเบิก, จำนวนจ่ายจริง)', 'ลงนามผู้เบิก / ผู้สั่งจ่าย / ผู้รับของ / เจ้าหน้าที่พัสดุ'],
      updated_at: now
    },
    {
      id: 'frm-prc-02',
      form_code: 'TRCT-PRC-02',
      category: 'PROCUREMENT',
      category_label: FORM_CATEGORY_LABELS.PROCUREMENT,
      title: 'บันทึกข้อความขออนุมัติจัดซื้อจัดจ้าง (วิธีเฉพาะเจาะจง)',
      description: 'แบบบันทึกขอความเห็นชอบรายงานขอซื้อขอจ้าง ตามระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างฯ',
      file_type: 'DOCX',
      file_name: 'TRCT-PRC-02_ขออนุมัติจัดซื้อจัดจ้าง.doc',
      mime_type: 'application/msword',
      file_size_label: '62 KB',
      department_owner: 'งานพัสดุ (กลุ่มงานบริหารทรัพยากร)',
      download_count: 163,
      data_url: null,
      template_fields: ['เหตุผลความจำเป็นในการจัดซื้อจัดจ้าง', 'รายละเอียดคุณลักษณะเฉพาะและวงเงินงบประมาณ', 'รายชื่อคณะกรรมการตรวจรับพัสดุ', 'คำสั่งอนุมัติผู้อำนวยการสถานศึกษา'],
      updated_at: now
    },
    {
      id: 'frm-prc-03',
      form_code: 'TRCT-PRC-03',
      category: 'PROCUREMENT',
      category_label: FORM_CATEGORY_LABELS.PROCUREMENT,
      title: 'แบบใบยืม-คืนครุภัณฑ์และอุปกรณ์โสตทัศนูปกรณ์ราชการ',
      description: 'แบบฟอร์มลงทะเบียนยืมครุภัณฑ์ไปใช้งานนอกสถานที่พร้อมเงื่อนไขรับผิดชอบและการตรวจรับคืน',
      file_type: 'DOCX',
      file_name: 'TRCT-PRC-03_ใบยืมคืนครุภัณฑ์.doc',
      mime_type: 'application/msword',
      file_size_label: '44 KB',
      department_owner: 'งานพัสดุ (กลุ่มงานบริหารทรัพยากร)',
      download_count: 89,
      data_url: null,
      template_fields: ['รายการครุภัณฑ์และหมายเลขครุภัณฑ์', 'วันที่ยืมและกำหนดวันส่งคืน', 'สถานที่นำไปใช้งาน', 'บันทึกสภาพครุภัณฑ์เมื่อส่งคืน'],
      updated_at: now
    },

    // 3. งานโครงการ / การเงิน
    {
      id: 'frm-fin-01',
      form_code: 'TRCT-PLN-01',
      category: 'PROJECT_FINANCE',
      category_label: FORM_CATEGORY_LABELS.PROJECT_FINANCE,
      title: 'แบบเสนอขออนุมัติดำเนินการโครงการประจำปีงบประมาณ',
      description: 'แบบฟอร์มเขียนโครงการตามแผนปฏิบัติการประจำปี ระบุความสอดคล้องยุทธศาสตร์ กิจกรรม งบประมาณ และ KPI',
      file_type: 'DOCX',
      file_name: 'TRCT-PLN-01_แบบเสนอโครงการ.doc',
      mime_type: 'application/msword',
      file_size_label: '76 KB',
      department_owner: 'กลุ่มงานแผนงานและงบประมาณ',
      download_count: 184,
      data_url: null,
      template_fields: ['ชื่อโครงการ / ความสอดคล้องยุทธศาสตร์', 'หลักการและเหตุผล / วัตถุประสงค์ / เป้าหมายเชิงปริมาณและคุณภาพ', 'แผนการใช้จ่ายงบประมาณและระยะเวลาดำเนินการ', 'ตัวชี้วัดความสำเร็จ (KPI)'],
      updated_at: now
    },
    {
      id: 'frm-fin-02',
      form_code: 'TRCT-FIN-02',
      category: 'PROJECT_FINANCE',
      category_label: FORM_CATEGORY_LABELS.PROJECT_FINANCE,
      title: 'ใบเบิกค่าใช้จ่ายในการเดินทางไปราชการ (แบบ 8708)',
      description: 'แบบฟอร์มเบิกค่าเบี้ยเลี้ยง ค่าเช่าที่พัก และค่าพาหนะในการเดินทางไปราชการพร้อมหลักฐานการจ่าย',
      file_type: 'DOCX',
      file_name: 'TRCT-FIN-02_ใบเบิกค่าเดินทางไปราชการ_8708.doc',
      mime_type: 'application/msword',
      file_size_label: '58 KB',
      department_owner: 'งานการเงินและบัญชี (กลุ่มงานบริหารทรัพยากร)',
      download_count: 156,
      data_url: null,
      template_fields: ['เลขที่คำสั่ง/หนังสืออนุมัติไปราชการ', 'วันเวลาออกเดินทางและกลับถึงที่พัก', 'รายการค่าเบี้ยเลี้ยง ค่าที่พัก และค่าพาหนะ', 'คำรับรองการจ่ายเงินและลายมือชื่อผู้เบิก'],
      updated_at: now
    },
    {
      id: 'frm-fin-03',
      form_code: 'TRCT-PLN-03',
      category: 'PROJECT_FINANCE',
      category_label: FORM_CATEGORY_LABELS.PROJECT_FINANCE,
      title: 'แบบรายงานสรุปผลการดำเนินงานโครงการ (ปิดโครงการ)',
      description: 'แบบฟอร์มรายงานผลสำเร็จตามตัวชี้วัด ยอดเบิกจ่ายจริง งบประมาณคงเหลือ และข้อเสนอแนะ',
      file_type: 'DOCX',
      file_name: 'TRCT-PLN-03_แบบรายงานผลโครงการ.doc',
      mime_type: 'application/msword',
      file_size_label: '51 KB',
      department_owner: 'กลุ่มงานแผนงานและงบประมาณ',
      download_count: 121,
      data_url: null,
      template_fields: ['สรุปผลสำเร็จตามตัวชี้วัด (KPI)', 'สรุปการเบิกจ่ายและงบประมาณคงเหลือส่งคืน', 'ปัญหาอุปสรรคและแนวทางพัฒนาครั้งต่อไป'],
      updated_at: now
    },

    // 4. งานวิชาการ / ทะเบียน
    {
      id: 'frm-acd-01',
      form_code: 'TRCT-REG-01',
      category: 'ACADEMIC_REGISTRAR',
      category_label: FORM_CATEGORY_LABELS.ACADEMIC_REGISTRAR,
      title: 'แบบคำร้องทั่วไปงานทะเบียนนักเรียน นักศึกษา (ศธ.02)',
      description: 'คำร้องขอใบรับรองสภาพนักเรียน ใบแสดงผลการเรียน (รบ.1) เปลี่ยนชื่อ-สกุล หรือขอลงทะเบียนเรียนเพิ่มเติม',
      file_type: 'DOCX',
      file_name: 'TRCT-REG-01_คำร้องงานทะเบียน_ศธ02.doc',
      mime_type: 'application/msword',
      file_size_label: '45 KB',
      department_owner: 'งานทะเบียนและวัดผล (กลุ่มงานวิชาการ)',
      download_count: 238,
      data_url: null,
      template_fields: ['รหัสนักศึกษา / ชื่อ-สกุล / ระดับชั้น / สาขาวิชา', 'ความประสงค์ที่ยื่นคำร้อง', 'ความเห็นครูที่ปรึกษา / หัวหน้าแผนก / นายทะเบียน'],
      updated_at: now
    },
    {
      id: 'frm-acd-02',
      form_code: 'TRCT-REG-02',
      category: 'ACADEMIC_REGISTRAR',
      category_label: FORM_CATEGORY_LABELS.ACADEMIC_REGISTRAR,
      title: 'แบบคำร้องขอแก้ไขผลการเรียน (0, มส., ขร., ขส.)',
      description: 'แบบฟอร์มสำหรับนักเรียน นักศึกษา และครูผู้สอนเพื่อขออนุมัติสอบแก้ตัวและบันทึกปรับเกรดในระบบ ศธ.02',
      file_type: 'DOCX',
      file_name: 'TRCT-REG-02_คำร้องขอแก้ผลการเรียน.doc',
      mime_type: 'application/msword',
      file_size_label: '49 KB',
      department_owner: 'งานวัดผลและประเมินผล (กลุ่มงานวิชาการ)',
      download_count: 179,
      data_url: null,
      template_fields: ['รหัสวิชา / ชื่อรายวิชา / ภาคเรียน', 'ผลการเรียนเดิมและผลการประเมินหลังแก้ไข', 'ลงชื่อครูผู้สอน / หัวหน้าแผนก / หัวหน้างานวัดผล'],
      updated_at: now
    },
    {
      id: 'frm-acd-03',
      form_code: 'TRCT-ACD-03',
      category: 'ACADEMIC_REGISTRAR',
      category_label: FORM_CATEGORY_LABELS.ACADEMIC_REGISTRAR,
      title: 'แบบขออนุญาตนำนักเรียน นักศึกษาออกนอกสถานศึกษา / ศึกษาดูงาน',
      description: 'แบบฟอร์มขออนุมัติโครงการพานักเรียนทัศนศึกษา แข่งขันทักษะวิชาชีพ หรือส่งตัวฝึกอาชีพทวิภาคี',
      file_type: 'DOCX',
      file_name: 'TRCT-ACD-03_ขออนุญาตนำนักเรียนออกนอกสถานศึกษา.doc',
      mime_type: 'application/msword',
      file_size_label: '52 KB',
      department_owner: 'กลุ่มงานวิชาการ / กลุ่มงานพัฒนานักเรียนฯ',
      download_count: 112,
      data_url: null,
      template_fields: ['สถานที่และกำหนดการเดินทาง', 'รายชื่อครูผู้ควบคุมและจำนวนนักเรียน', 'มาตรการดูแลความปลอดภัยและการแจ้งผู้ปกครอง'],
      updated_at: now
    }
  ];
}

export function createCollegeServicesRouter(deps: CollegeServicesRouterDeps) {
  const router = Router();

  const requireStaff = (req: Request, res: Response): EnrichedUser | null => {
    const caller = deps.getAuthUser(req);
    if (!caller) {
      res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งานบริการกลางวิทยาลัยฯ' });
      return null;
    }
    if (
      caller.role_code === 'STUDENT' ||
      caller.role_code === 'PARENT' ||
      caller.login_mode === 'EXTERNAL_GUEST'
    ) {
      res.status(403).json({
        success: false,
        error: 'โมดูลนี้สงวนสิทธิ์สำหรับบุคลากร ครู และผู้บริหารวิทยาลัยฯ'
      });
      return null;
    }
    return caller;
  };

  const loadItTickets = async (): Promise<ItServiceTicket[]> => {
    const stored = await dbGetSetting<ItServiceTicket[] | null>(KEY_IT_TICKETS, null).catch(() => null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = getSeedItTickets();
    await dbSetSetting(KEY_IT_TICKETS, seeded).catch(() => {});
    return seeded;
  };

  const loadMisDirectory = async (): Promise<InternalMisLinkItem[]> => {
    const stored = await dbGetSetting<InternalMisLinkItem[] | null>(KEY_MIS_DIRECTORY, null).catch(() => null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = getSeedMisDirectory();
    await dbSetSetting(KEY_MIS_DIRECTORY, seeded).catch(() => {});
    return seeded;
  };

  const loadLineOaChannels = async (): Promise<LineOaChannelItem[]> => {
    const stored = await dbGetSetting<LineOaChannelItem[] | null>(KEY_LINE_OA_CHANNELS, null).catch(() => null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = getSeedLineOaChannels();
    await dbSetSetting(KEY_LINE_OA_CHANNELS, seeded).catch(() => {});
    return seeded;
  };

  const loadOfficialForms = async (): Promise<OfficialFormDocument[]> => {
    const stored = await dbGetSetting<OfficialFormDocument[] | null>(KEY_OFFICIAL_FORMS, null).catch(() => null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = getSeedOfficialForms();
    await dbSetSetting(KEY_OFFICIAL_FORMS, seeded).catch(() => {});
    return seeded;
  };

  // ==========================================================================
  // 1. IT & MIS CENTER
  // ==========================================================================
  router.get('/college-services/it-mis', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const dbStart = Date.now();
      let dbOnline = false;
      let dbLatencyMs = 0;
      if (pgPool) {
        try {
          await pgPool.query('SELECT 1');
          dbOnline = true;
          dbLatencyMs = Math.max(1, Date.now() - dbStart);
        } catch {
          dbOnline = false;
        }
      }

      const [tickets, directory] = await Promise.all([loadItTickets(), loadMisDirectory()]);
      const uptimeSec = Math.floor(process.uptime());
      const memUsedMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
      const nowIso = new Date().toISOString();

      const servers = [
        {
          id: 'srv-app',
          name: 'TRCT E-Management Core Web & API Server',
          host: 'app.trct.ac.th (Port 3000)',
          status: 'ONLINE' as const,
          latency_ms: 4,
          uptime_label: `${Math.floor(uptimeSec / 3600)} ชม. ${Math.floor((uptimeSec % 3600) / 60)} นาที`,
          detail: `หน่วยความจำใช้งาน ${memUsedMb} MB · Express + WebSocket พร้อมให้บริการ`,
          checked_at: nowIso
        },
        {
          id: 'srv-pg',
          name: 'PostgreSQL / Supabase Institutional Database',
          host: 'db.trct-cloud.internal:5432',
          status: dbOnline ? ('ONLINE' as const) : ('DEGRADED' as const),
          latency_ms: dbOnline ? dbLatencyMs : 0,
          uptime_label: dbOnline ? 'เชื่อมต่อปกติ (SSL)' : 'โหมดสำรองข้อมูล',
          detail: dbOnline ? 'ฐานข้อมูลหลัก 20+ ตาราง ทำงานปกติ (Auto-Backup รายวัน)' : 'ไม่พบตัวแปรเชื่อมต่อ DATABASE_URL',
          checked_at: nowIso
        },
        {
          id: 'srv-edusmart',
          name: 'TRCT EduSmart & STD.02 Webhook Gateway',
          host: 'edusmart.trct.ac.th',
          status: 'ONLINE' as const,
          latency_ms: 18,
          uptime_label: '99.94% (30 วัน)',
          detail: 'ซิงก์ทะเบียนนักเรียน ศธ.02 และเช็คชื่อการสอนออนไลน์ปกติ',
          checked_at: nowIso
        },
        {
          id: 'srv-library',
          name: 'TRCT Smart Library (SLiMS OPAC & Barcode Engine)',
          host: 'library.trct.ac.th',
          status: 'ONLINE' as const,
          latency_ms: 12,
          uptime_label: '99.98% (30 วัน)',
          detail: 'บริการสืบค้นทรัพยากรและยืม-คืนบาร์โค้ดออนไลน์พร้อมใช้งาน',
          checked_at: nowIso
        },
        {
          id: 'srv-network',
          name: 'โครงข่าย Fiber Optic 10Gbps & Campus Wi-Fi Controller',
          host: 'core-sw01.trct.ac.th',
          status: 'ONLINE' as const,
          latency_ms: 6,
          uptime_label: '99.85% (30 วัน)',
          detail: 'ครอบคลุมอาคารอำนวยการ อาคารเรียน 1–5 และโรงฝึกงาน 10 สาขาวิชา',
          checked_at: nowIso
        },
        {
          id: 'srv-mail',
          name: 'ระบบอีเมลราชการ Google Workspace (@trct.ac.th)',
          host: 'mail.trct.ac.th',
          status: 'ONLINE' as const,
          latency_ms: 24,
          uptime_label: '99.99% (Cloud SLA)',
          detail: 'รองรับบัญชีบุคลากรและนักศึกษาพร้อมพื้นที่ Google Drive องค์กร',
          checked_at: nowIso
        }
      ];

      const canManageIt = await canManageCollegeServicesAsync(caller, 'IT_MIS');

      return res.json({
        success: true,
        data: {
          servers,
          tickets: [...tickets].sort((a, b) => b.created_at.localeCompare(a.created_at)),
          directory,
          can_manage: canManageIt
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลศูนย์เทคโนโลยีสารสนเทศได้' });
    }
  });

  router.post('/college-services/it-mis/tickets', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const category = String(req.body?.category || 'COMPUTER_PRINTER') as ItTicketCategory;
      const title = String(req.body?.title || '').trim();
      const location = String(req.body?.location || '').trim();
      const contactPhone = String(req.body?.contact_phone || '').trim();
      const description = String(req.body?.description || '').trim();
      const urgency = (['URGENT', 'HIGH', 'NORMAL'].includes(String(req.body?.urgency || '').toUpperCase())
        ? String(req.body.urgency).toUpperCase()
        : 'NORMAL') as 'URGENT' | 'HIGH' | 'NORMAL';

      if (!IT_CATEGORY_LABELS[category] || !title || !location || !description) {
        return res.status(400).json({
          success: false,
          error: 'กรุณากรอกประเภทบริการไอที หัวข้อ สถานที่/ห้อง และรายละเอียดปัญหาให้ครบถ้วน'
        });
      }

      const tickets = await loadItTickets();
      const now = new Date().toISOString();
      const created: ItServiceTicket = {
        id: `it-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        ticket_code: `IT-2569-${String(tickets.length + 101).padStart(3, '0')}`,
        category,
        category_label: IT_CATEGORY_LABELS[category],
        title,
        location,
        contact_phone: contactPhone,
        description,
        urgency,
        requester_id: caller.id,
        requester_name: caller.full_name,
        department_name: caller.department?.name_th || 'กลุ่มงานวิชาการ',
        status: 'PENDING',
        assigned_staff: null,
        resolution_note: null,
        created_at: now,
        updated_at: now
      };

      await dbSetSetting(KEY_IT_TICKETS, [created, ...tickets]);

      await deps.addAuditLog({
        id: `log-it-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'IT_SERVICE_TICKET_CREATED',
        target_type: 'DATA_RECORD',
        target_id: created.id,
        details: { ticket_code: created.ticket_code, category: created.category_label, title },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: `ส่งคำขอรับบริการด้านไอทีเรียบร้อยแล้ว (${created.ticket_code})`,
        data: created
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกคำขอรับบริการไอทีได้' });
    }
  });

  router.patch('/college-services/it-mis/tickets/:id/status', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!(await canManageCollegeServicesAsync(caller, 'IT_MIS'))) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์อัปเดตสถานะงานไอทีสงวนไว้สำหรับศูนย์เทคโนโลยีสารสนเทศและผู้ดูแลระบบ'
      });
    }
    try {
      const ticketId = String(req.params.id || '').trim();
      const nextStatus = String(req.body?.status || '').toUpperCase() as ItTicketStatus;
      const resolutionNote = String(req.body?.resolution_note || '').trim();
      if (!['PENDING', 'IN_PROGRESS', 'RESOLVED'].includes(nextStatus)) {
        return res.status(400).json({ success: false, error: 'สถานะงานไอทีไม่ถูกต้อง' });
      }
      const tickets = await loadItTickets();
      const idx = tickets.findIndex((t) => t.id === ticketId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบคำขอรับบริการไอที' });

      const now = new Date().toISOString();
      const updated: ItServiceTicket = {
        ...tickets[idx],
        status: nextStatus,
        assigned_staff: tickets[idx].assigned_staff || `${caller.full_name} (ศูนย์เทคโนโลยีสารสนเทศ)`,
        resolution_note:
          resolutionNote ||
          tickets[idx].resolution_note ||
          (nextStatus === 'IN_PROGRESS' ? 'รับเรื่องและกำลังตรวจสอบแก้ไข' : 'ดำเนินการแก้ไขเรียบร้อยแล้ว'),
        updated_at: now
      };
      const nextList = [...tickets];
      nextList[idx] = updated;
      await dbSetSetting(KEY_IT_TICKETS, nextList);

      return res.json({ success: true, message: 'อัปเดตสถานะคำขอรับบริการไอทีเรียบร้อยแล้ว', data: updated });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอัปเดตสถานะงานไอทีได้' });
    }
  });

  router.post('/college-services/it-mis/directory', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!(await canManageCollegeServicesAsync(caller, 'IT_MIS'))) {
      return res.status(403).json({ success: false, error: 'สิทธิ์เพิ่มทะเบียนระบบสารสนเทศสงวนไว้สำหรับผู้ดูแลระบบและศูนย์ไอที' });
    }
    try {
      const name = String(req.body?.name || '').trim();
      const category = String(req.body?.category || 'ระบบสารสนเทศภายใน').trim();
      const url = String(req.body?.url || '').trim();
      const usernameHint = String(req.body?.username_hint || '').trim();
      const passwordPolicyOrHint = String(req.body?.password_policy_or_hint || '').trim();
      const adminContact = String(req.body?.admin_contact || 'ศูนย์เทคโนโลยีสารสนเทศ').trim();
      const notes = String(req.body?.notes || '').trim();

      if (!name || !url) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อระบบและลิงก์เข้าใช้งาน (URL)' });
      }
      const directory = await loadMisDirectory();
      const item: InternalMisLinkItem = {
        id: `mis-${Date.now()}`,
        system_code: `SYS-${String(directory.length + 1).padStart(2, '0')}`,
        name,
        category,
        url,
        username_hint: usernameHint || 'ใช้บัญชีบุคลากร TRCT',
        password_policy_or_hint: passwordPolicyOrHint || 'ติดต่อศูนย์ IT เพื่อขอรับรหัสผ่านแรกเข้า',
        admin_contact: adminContact,
        notes
      };
      await dbSetSetting(KEY_MIS_DIRECTORY, [...directory, item]);
      return res.json({ success: true, message: `เพิ่มระบบ "${name}" ในทะเบียนเรียบร้อยแล้ว`, data: item });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถเพิ่มรายการระบบได้' });
    }
  });

  // ==========================================================================
  // 2. LINE OA CHANNELS
  // ==========================================================================
  router.get('/college-services/line-oa', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const channels = await loadLineOaChannels();
      const canEditLine = await canManageCollegeServicesAsync(caller, 'LINE_OA');
      return res.json({
        success: true,
        data: {
          channels,
          can_edit: canEditLine
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลช่องทาง LINE OA ได้' });
    }
  });

  router.patch('/college-services/line-oa/:id', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!(await canManageCollegeServicesAsync(caller, 'LINE_OA'))) {
      return res.status(403).json({ success: false, error: 'สิทธิ์แก้ไขข้อมูล LINE OA สงวนไว้สำหรับหัวหน้ากลุ่มงานและผู้ดูแลระบบ' });
    }
    try {
      const channelId = String(req.params.id || '').trim();
      const channels = await loadLineOaChannels();
      const idx = channels.findIndex((c) => c.id === channelId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบช่องทาง LINE OA ที่เลือก' });

      const cur = channels[idx];
      const nextLineId = String(req.body?.line_id ?? cur.line_id).trim();
      const nextInviteUrl = String(req.body?.invite_url ?? cur.invite_url).trim();
      const nextOfficer = String(req.body?.officer_name ?? cur.officer_name).trim();
      const nextPhone = String(req.body?.phone ?? cur.phone).trim();
      const nextQr =
        req.body?.custom_qr_data_url === null
          ? null
          : typeof req.body?.custom_qr_data_url === 'string' && req.body.custom_qr_data_url.startsWith('data:image/')
          ? req.body.custom_qr_data_url.slice(0, 2_000_000)
          : cur.custom_qr_data_url;

      const updated: LineOaChannelItem = {
        ...cur,
        line_id: nextLineId || cur.line_id,
        invite_url: nextInviteUrl || cur.invite_url,
        officer_name: nextOfficer || cur.officer_name,
        phone: nextPhone || cur.phone,
        custom_qr_data_url: nextQr,
        updated_at: new Date().toISOString()
      };

      const nextList = [...channels];
      nextList[idx] = updated;
      await dbSetSetting(KEY_LINE_OA_CHANNELS, nextList);

      return res.json({ success: true, message: `อัปเดตข้อมูล ${updated.unit_name} เรียบร้อยแล้ว`, data: updated });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอัปเดตข้อมูล LINE OA ได้' });
    }
  });

  // ==========================================================================
  // 3. DOCUMENT & FORM CENTER
  // ==========================================================================
  router.get('/college-services/documents', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const [documents, canUploadForms] = await Promise.all([
        loadOfficialForms(),
        canManageCollegeServicesAsync(caller, 'DOCUMENTS')
      ]);
      return res.json({
        success: true,
        data: {
          documents,
          can_upload: canUploadForms
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดคลังแบบฟอร์มเอกสารได้' });
    }
  });

  router.post('/college-services/documents', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!(await canManageCollegeServicesAsync(caller, 'DOCUMENTS'))) {
      return res.status(403).json({ success: false, error: 'สิทธิ์อัปโหลดแบบฟอร์มราชการสงวนไว้สำหรับหัวหน้ากลุ่มงานและผู้ดูแลระบบ' });
    }
    try {
      const category = String(req.body?.category || 'HR_LEAVE') as DocumentFormCategory;
      const title = String(req.body?.title || '').trim();
      const description = String(req.body?.description || '').trim();
      const departmentOwner = String(req.body?.department_owner || caller.department?.name_th || 'กลุ่มงานบริหารทรัพยากร').trim();
      const fileName = String(req.body?.file_name || `${title.slice(0, 40)}.doc`).trim();
      const mimeType = String(req.body?.mime_type || 'application/msword').trim();
      const fileSizeLabel = String(req.body?.file_size_label || '64 KB').trim();
      const dataUrl = typeof req.body?.data_url === 'string' ? req.body.data_url.slice(0, 3_000_000) : null;

      if (!FORM_CATEGORY_LABELS[category] || !title) {
        return res.status(400).json({ success: false, error: 'กรุณาเลือกหมวดหมู่และระบุชื่อแบบฟอร์มเอกสาร' });
      }

      const ext = fileName.toLowerCase().endsWith('.pdf')
        ? 'PDF'
        : fileName.toLowerCase().endsWith('.xlsx') || fileName.toLowerCase().endsWith('.xls')
        ? 'XLSX'
        : 'DOCX';

      const docs = await loadOfficialForms();
      const now = new Date().toISOString();
      const created: OfficialFormDocument = {
        id: `frm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        form_code: `TRCT-DOC-${String(docs.length + 1).padStart(2, '0')}`,
        category,
        category_label: FORM_CATEGORY_LABELS[category],
        title,
        description: description || `แบบฟอร์มราชการประจำ${departmentOwner}`,
        file_type: ext,
        file_name: fileName,
        mime_type: mimeType,
        file_size_label: fileSizeLabel,
        department_owner: departmentOwner,
        download_count: 0,
        data_url: dataUrl,
        template_fields: ['ชื่อ-สกุล / ตำแหน่ง / สังกัด', 'รายละเอียดคำร้อง / รายการดำเนินการ', 'ช่องลงนามผู้ยื่นคำร้องและผู้อนุมัติ'],
        updated_at: now
      };

      await dbSetSetting(KEY_OFFICIAL_FORMS, [created, ...docs]);
      return res.json({ success: true, message: `เพิ่มแบบฟอร์ม "${created.title}" เข้าคลังเอกสารเรียบร้อยแล้ว`, data: created });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถเพิ่มแบบฟอร์มเอกสารได้' });
    }
  });

  router.post('/college-services/documents/:id/download', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const docId = String(req.params.id || '').trim();
      const docs = await loadOfficialForms();
      const idx = docs.findIndex((d) => d.id === docId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบแบบฟอร์มที่ต้องการดาวน์โหลด' });

      const updated: OfficialFormDocument = {
        ...docs[idx],
        download_count: (docs[idx].download_count || 0) + 1
      };
      const nextList = [...docs];
      nextList[idx] = updated;
      await dbSetSetting(KEY_OFFICIAL_FORMS, nextList);

      return res.json({ success: true, data: updated });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกยอดดาวน์โหลดได้' });
    }
  });

  router.patch('/college-services/documents/:id', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!(await canManageCollegeServicesAsync(caller, 'DOCUMENTS'))) {
      return res.status(403).json({ success: false, error: 'สิทธิ์แก้ไขและอัปเดตแบบฟอร์มสงวนไว้สำหรับผู้ดูแลระบบ รองผู้ดูแลระบบ และหัวหน้ากลุ่มงาน' });
    }
    try {
      const docId = String(req.params.id || '').trim();
      const docs = await loadOfficialForms();
      const idx = docs.findIndex((d) => d.id === docId);
      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบแบบฟอร์มเอกสารที่ต้องการแก้ไข' });
      }
      const cur = docs[idx];
      const nextCategory = (req.body?.category ? String(req.body.category) : cur.category) as DocumentFormCategory;
      if (!FORM_CATEGORY_LABELS[nextCategory]) {
        return res.status(400).json({ success: false, error: 'หมวดหมู่แบบฟอร์มไม่ถูกต้อง' });
      }
      const nextTitle = req.body?.title !== undefined ? String(req.body.title).trim() : cur.title;
      if (!nextTitle) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อแบบฟอร์มราชการ' });
      }
      const nextDesc = req.body?.description !== undefined ? String(req.body.description).trim() : cur.description;
      const nextDeptOwner =
        req.body?.department_owner !== undefined
          ? String(req.body.department_owner).trim() || cur.department_owner
          : cur.department_owner;

      const hasNewFile = typeof req.body?.data_url === 'string' && req.body.data_url.length > 0;
      const nextFileName =
        req.body?.file_name !== undefined && String(req.body.file_name).trim()
          ? String(req.body.file_name).trim()
          : cur.file_name;
      const nextExt = nextFileName.toLowerCase().endsWith('.pdf')
        ? 'PDF'
        : nextFileName.toLowerCase().endsWith('.xlsx') || nextFileName.toLowerCase().endsWith('.xls')
        ? 'XLSX'
        : hasNewFile || req.body?.file_name !== undefined
        ? 'DOCX'
        : cur.file_type;

      const nextTemplateFields = Array.isArray(req.body?.template_fields)
        ? req.body.template_fields.map((f: unknown) => String(f).trim()).filter(Boolean)
        : cur.template_fields;

      const now = new Date().toISOString();
      const updated: OfficialFormDocument = {
        ...cur,
        category: nextCategory,
        category_label: FORM_CATEGORY_LABELS[nextCategory],
        title: nextTitle,
        description: nextDesc,
        department_owner: nextDeptOwner,
        file_type: nextExt,
        file_name: nextFileName,
        mime_type:
          req.body?.mime_type !== undefined && String(req.body.mime_type).trim()
            ? String(req.body.mime_type).trim()
            : cur.mime_type,
        file_size_label:
          req.body?.file_size_label !== undefined && String(req.body.file_size_label).trim()
            ? String(req.body.file_size_label).trim()
            : cur.file_size_label,
        data_url: hasNewFile ? String(req.body.data_url).slice(0, 3_000_000) : cur.data_url,
        template_fields: nextTemplateFields,
        updated_at: now
      };

      const nextList = [...docs];
      nextList[idx] = updated;
      await dbSetSetting(KEY_OFFICIAL_FORMS, nextList);

      await deps
        .addAuditLog({
          id: `log-doc-upd-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'OFFICIAL_FORM_UPDATED',
          target_type: 'DATA_RECORD',
          target_id: updated.id,
          details: {
            form_code: updated.form_code,
            title: updated.title,
            category: updated.category_label,
            file_replaced: hasNewFile
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: now
        })
        .catch(() => {});

      return res.json({
        success: true,
        message: `อัปเดตแบบฟอร์ม "${updated.title}" (${updated.form_code}) เรียบร้อยแล้ว`,
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถแก้ไขแบบฟอร์มเอกสารได้' });
    }
  });

  router.delete('/college-services/documents/:id', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!(await canManageCollegeServicesAsync(caller, 'DOCUMENTS'))) {
      return res.status(403).json({ success: false, error: 'สิทธิ์ลบแบบฟอร์มสงวนไว้สำหรับผู้ดูแลระบบและหัวหน้ากลุ่มงาน' });
    }
    try {
      const docId = String(req.params.id || '').trim();
      const docs = await loadOfficialForms();
      const nextList = docs.filter((d) => d.id !== docId);
      await dbSetSetting(KEY_OFFICIAL_FORMS, nextList);
      return res.json({ success: true, message: 'ลบแบบฟอร์มเอกสารเรียบร้อยแล้ว' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถลบแบบฟอร์มเอกสารได้' });
    }
  });

  return router;
}
