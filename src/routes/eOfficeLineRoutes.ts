/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route:
 * 1. ระบบ E-Office & ศูนย์รวมอีเมล (Multi-Email Hub) + ถังขยะจัดเก็บและเรียกคืนประวัติ (Email Trash & Audit Restore)
 * 2. คลังประวัติการสนทนาและข้อร้องเรียน LINE (LINE Archive & Complaints)
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface EOfficeLineRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

// ============================================================================
// 1. Multi-Email Hub Types
// ============================================================================
export interface EmailAccount {
  id: string;
  email: string;
  display_name: string;
  department_label: string;
  provider: 'GOOGLE_WORKSPACE' | 'GMAIL' | 'COLLEGE_MAIL_SERVER';
  color_hex: string;
  status: 'CONNECTED' | 'SYNCING';
  last_sync_at: string;
}

export interface EmailAttachment {
  file_name: string;
  size_label: string;
  mime_type?: string;
  data_url?: string | null;
}

export interface EmailMessage {
  id: string;
  message_code: string;
  account_id: string;
  folder: 'INBOX' | 'SENT' | 'TRASH';
  original_folder: 'INBOX' | 'SENT';
  from_name: string;
  from_email: string;
  to_emails: string[];
  cc_emails: string[];
  subject: string;
  body_text: string;
  labels: string[];
  attachments: EmailAttachment[];
  is_read: boolean;
  is_starred: boolean;
  received_at: string;
  deleted_by_name?: string | null;
  deleted_by_role?: string | null;
  deleted_at?: string | null;
  delete_reason?: string | null;
  restored_by_name?: string | null;
  restored_at?: string | null;
}

// ============================================================================
// 2. LINE Archive & Parent Complaints Types
// ============================================================================
export type LineVaultChannel = 'COLLEGE_GROUP' | 'PARENT_LINE_OA';

export interface LineArchiveMessage {
  id: string;
  msg_code: string;
  channel: LineVaultChannel;
  room_name: string;
  sender_name: string;
  sender_role: string;
  message_type: 'TEXT' | 'IMAGE' | 'FILE';
  content: string;
  media_file_name?: string | null;
  media_size_label?: string | null;
  media_data_url?: string | null;
  is_flagged_complaint: boolean;
  sent_at: string;
}

export type ParentComplaintStatus = 'RECEIVED' | 'INVESTIGATING' | 'RESOLVED';

export interface ComplaintReplyEntry {
  id: string;
  replied_by: string;
  department_name: string;
  reply_text: string;
  sent_via: 'LINE_OA_PUSH';
  sent_at: string;
}

export interface ParentComplaintItem {
  id: string;
  ticket_code: string;
  source_line_msg_id?: string | null;
  parent_name: string;
  student_ref: string;
  line_display_name: string;
  category: string;
  subject: string;
  detail: string;
  priority: 'NORMAL' | 'URGENT';
  status: ParentComplaintStatus;
  assigned_department: string;
  assigned_officer?: string | null;
  replies: ComplaintReplyEntry[];
  created_at: string;
  updated_at: string;
}

const KEY_EMAIL_ACCOUNTS = 'eoffice_email_accounts_v1';
const KEY_EMAIL_MESSAGES = 'eoffice_email_messages_v1';
const KEY_LINE_MESSAGES = 'line_archive_messages_v1';
const KEY_LINE_COMPLAINTS = 'line_parent_complaints_v1';

const DEFAULT_EMAIL_ACCOUNTS: EmailAccount[] = [
  {
    id: 'acc-info',
    email: 'info@trct.ac.th',
    display_name: 'สารบรรณกลาง วิทยาลัยฯ',
    department_label: 'สำนักงานอำนวยการ / สารบรรณกลาง',
    provider: 'COLLEGE_MAIL_SERVER',
    color_hex: '#0F2C59',
    status: 'CONNECTED',
    last_sync_at: '2026-11-18T08:30:00.000Z'
  },
  {
    id: 'acc-gmail',
    email: 'trctrayong2570@gmail.com',
    display_name: 'ประสานงานรับสมัครและประชาสัมพันธ์',
    department_label: 'กลุ่มงานกลยุทธ์และความร่วมมือ / ประชาสัมพันธ์',
    provider: 'GMAIL',
    color_hex: '#8B1E1E',
    status: 'CONNECTED',
    last_sync_at: '2026-11-18T08:32:00.000Z'
  },
  {
    id: 'acc-acad',
    email: 'academic@trct.ac.th',
    display_name: 'กลุ่มงานวิชาการและทะเบียนวัดผล',
    department_label: 'กลุ่มงานวิชาการ',
    provider: 'GOOGLE_WORKSPACE',
    color_hex: '#065F46',
    status: 'CONNECTED',
    last_sync_at: '2026-11-18T08:28:00.000Z'
  },
  {
    id: 'acc-resource',
    email: 'resource@trct.ac.th',
    display_name: 'กลุ่มงานบริหารทรัพยากร พัสดุ และบุคคล',
    department_label: 'กลุ่มงานบริหารทรัพยากร',
    provider: 'GOOGLE_WORKSPACE',
    color_hex: '#B45309',
    status: 'CONNECTED',
    last_sync_at: '2026-11-18T08:25:00.000Z'
  }
];

const DEFAULT_EMAIL_MESSAGES: EmailMessage[] = [
  {
    id: 'em-01',
    message_code: 'MAIL-2569-001',
    account_id: 'acc-info',
    folder: 'INBOX',
    original_folder: 'INBOX',
    from_name: 'กองการศึกษา ศาสนาและวัฒนธรรม อบจ.ระยอง',
    from_email: 'edu@rayongpao.go.th',
    to_emails: ['info@trct.ac.th'],
    cc_emails: ['resource@trct.ac.th'],
    subject: 'ด่วนที่สุด ที่ รย 51008/ว 1428 ขอเชิญประชุมชี้แจงแผนปฏิบัติราชการประจำปีงบประมาณ 2570',
    body_text:
      'เรียน ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง\n\nกองการศึกษา ศาสนาและวัฒนธรรม องค์การบริหารส่วนจังหวัดระยอง ขอเชิญท่านและหัวหน้ากลุ่มงานแผนงานและงบประมาณเข้าร่วมประชุมชี้แจงแนวทางการจัดทำคำของบประมาณประจำปี พ.ศ. 2570 ในวันพฤหัสบดีที่ 26 พฤศจิกายน 2569 เวลา 09.30 น. ณ ห้องประชุมชั้น 3 อบจ.ระยอง\n\nจึงเรียนมาเพื่อโปรดพิจารณาเข้าร่วมประชุมตามวันและเวลาดังกล่าว',
    labels: ['หนังสือราชการด่วน', 'อบจ.ระยอง'],
    attachments: [
      { file_name: 'หนังสือเชิญประชุม_รย51008_ว1428.pdf', size_label: '485 KB' },
      { file_name: 'แบบฟอร์มคำของบประมาณ_2570.xlsx', size_label: '210 KB' }
    ],
    is_read: false,
    is_starred: true,
    received_at: '2026-11-18T08:10:00.000Z'
  },
  {
    id: 'em-02',
    message_code: 'MAIL-2569-002',
    account_id: 'acc-gmail',
    folder: 'INBOX',
    original_folder: 'INBOX',
    from_name: 'ฝ่ายทรัพยากรบุคคล บริษัท อุตสาหกรรมยานยนต์ EEC จำกัด',
    from_email: 'hr.mou@eec-automotive.co.th',
    to_emails: ['trctrayong2570@gmail.com'],
    cc_emails: ['academic@trct.ac.th'],
    subject: 'ส่งร่างบันทึกข้อตกลงความร่วมมือ (MOU) โครงการอาชีวศึกษาระบบทวิภาคี รุ่นปีการศึกษา 2570',
    body_text:
      'เรียน ฝ่ายความร่วมมือและงานทวิภาคี วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง\n\nบริษัทฯ ขอส่งร่างบันทึกข้อตกลงความร่วมมือ (MOU) สำหรับการรับนักศึกษาระดับ ปวส. สาขาวิชาช่างยนต์และช่างไฟฟ้ากำลัง เข้าฝึกอาชีพพร้อมเบี้ยเลี้ยงและทุนการศึกษา จำนวน 20 อัตรา เพื่อโปรดตรวจสอบและนัดหมายวันลงนามต่อไป',
    labels: ['ทวิภาคี / MOU', 'ประชาสัมพันธ์'],
    attachments: [{ file_name: 'Draft_MOU_EEC_2570.pdf', size_label: '1.12 MB' }],
    is_read: false,
    is_starred: true,
    received_at: '2026-11-17T14:40:00.000Z'
  },
  {
    id: 'em-03',
    message_code: 'MAIL-2569-003',
    account_id: 'acc-acad',
    folder: 'INBOX',
    original_folder: 'INBOX',
    from_name: 'ศูนย์เทคโนโลยีสารสนเทศและกำลังคนอาชีวศึกษา (ศธ.02)',
    from_email: 'std02-support@vec.go.th',
    to_emails: ['academic@trct.ac.th'],
    cc_emails: [],
    subject: 'แจ้งเปิดรอบส่งข้อมูลทะเบียนนักเรียน ศธ.02 ภาคเรียนที่ 2 ปีการศึกษา 2569',
    body_text:
      'เรียน งานทะเบียนและวัดผล วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง\n\nขอให้สถานศึกษาตรวจสอบความถูกต้องของเลขประจำตัวประชาชน 13 หลัก และสถานะการลงทะเบียนเรียนของนักเรียน ปวช. และ ปวส. ให้แล้วเสร็จภายในวันที่ 10 ธันวาคม 2569',
    labels: ['งานวิชาการ', 'ศธ.02'],
    attachments: [{ file_name: 'คู่มือส่งข้อมูล_ศธ02_2569.pdf', size_label: '640 KB' }],
    is_read: true,
    is_starred: false,
    received_at: '2026-11-16T11:20:00.000Z'
  },
  {
    id: 'em-04',
    message_code: 'MAIL-2569-004',
    account_id: 'acc-resource',
    folder: 'SENT',
    original_folder: 'SENT',
    from_name: 'กลุ่มงานบริหารทรัพยากร พัสดุ และบุคคล',
    from_email: 'resource@trct.ac.th',
    to_emails: ['procurement@rayongpao.go.th'],
    cc_emails: ['info@trct.ac.th'],
    subject: 'ส่งรายงานสรุปการจัดซื้อจัดจ้างครุภัณฑ์ปฏิบัติการช่างอุตสาหกรรม ไตรมาส 1/2570',
    body_text:
      'เรียน กองพัสดุและทรัพย์สิน อบจ.ระยอง\n\nกลุ่มงานบริหารทรัพยากร ขอนำส่งรายงานสรุปผลการจัดซื้อจัดจ้างและตรวจรับพัสดุครุภัณฑ์ประจำไตรมาส 1 ปีงบประมาณ 2570 รายละเอียดตามเอกสารแนบ',
    labels: ['พัสดุและการเงิน'],
    attachments: [{ file_name: 'รายงานพัสดุ_Q1_2570.pdf', size_label: '890 KB' }],
    is_read: true,
    is_starred: false,
    received_at: '2026-11-15T15:05:00.000Z'
  },
  {
    id: 'em-05',
    message_code: 'MAIL-2569-005',
    account_id: 'acc-info',
    folder: 'TRASH',
    original_folder: 'INBOX',
    from_name: 'ฝ่ายประชาสัมพันธ์งานนิทรรศการอาชีวศึกษาภาคตะวันออก',
    from_email: 'expo.east@vocational-thai.org',
    to_emails: ['info@trct.ac.th'],
    cc_emails: [],
    subject: 'แจ้งกำหนดการส่งสิ่งประดิษฐ์คนรุ่นใหม่เข้าประกวดระดับภาคตะวันออก ประจำปี 2569',
    body_text:
      'เรียน ผู้อำนวยการวิทยาลัยฯ ขอเชิญส่งผลงานสิ่งประดิษฐ์คนรุ่นใหม่เข้าร่วมจัดแสดงในงานมหกรรมอาชีวศึกษาภาคตะวันออก ณ จังหวัดชลบุรี (อีเมลนี้ถูกลบไว้ในคลังสำรองและสามารถเรียกคืนได้ตลอดเวลา)',
    labels: ['ประชาสัมพันธ์', 'งานวิชาการ'],
    attachments: [{ file_name: 'กำหนดการประกวดสิ่งประดิษฐ์_2569.pdf', size_label: '520 KB' }],
    is_read: true,
    is_starred: false,
    received_at: '2026-11-12T09:00:00.000Z',
    deleted_by_name: 'เจ้าหน้าที่สารบรรณกลาง (Admin)',
    deleted_by_role: 'SUPER_ADMIN',
    deleted_at: '2026-11-16T16:15:00.000Z',
    delete_reason: 'ดำเนินการส่งต่อกลุ่มงานวิชาการแล้ว ย้ายเก็บคลังสำรอง'
  }
];

const DEFAULT_LINE_MESSAGES: LineArchiveMessage[] = [
  {
    id: 'lmsg-01',
    msg_code: 'LINE-GRP-2569-001',
    channel: 'COLLEGE_GROUP',
    room_name: 'กลุ่มผู้บริหารและหัวหน้ากลุ่มงาน TRCT',
    sender_name: 'ผู้อำนวยการวิทยาลัยฯ',
    sender_role: 'ผู้บริหารสถานศึกษา',
    message_type: 'TEXT',
    content:
      'แจ้งหัวหน้าทั้ง 5 กลุ่มงาน เตรียมสรุปผลการดำเนินงานและข้อมูลประกันคุณภาพการศึกษา เพื่อนำเสนอในการประชุมคณะกรรมการสถานศึกษาวันศุกร์ที่ 27 พ.ย. 2569 เวลา 13.30 น.',
    is_flagged_complaint: false,
    sent_at: '2026-11-18T08:05:00.000Z'
  },
  {
    id: 'lmsg-02',
    msg_code: 'LINE-GRP-2569-002',
    channel: 'COLLEGE_GROUP',
    room_name: 'กลุ่มแจ้งเหตุฉุกเฉินและรักษาความปลอดภัย',
    sender_name: 'ครูเวรประจำวัน (อาคารปฏิบัติการ)',
    sender_role: 'ครูผู้สอน / เวรรักษาการณ์',
    message_type: 'IMAGE',
    content:
      'รายงานตรวจความเรียบร้อยประตูทางเข้าด้านหลังและโรงฝึกปฏิบัติการช่างยนต์ เวลา 07.45 น. ระบบไฟฟ้าและกล้อง CCTV ทำงานปกติ แนบภาพถ่ายยืนยันการตรวจจุด',
    media_file_name: 'checkpoint_workshop_0745.jpg',
    media_size_label: '640 KB',
    is_flagged_complaint: false,
    sent_at: '2026-11-18T07:48:00.000Z'
  },
  {
    id: 'lmsg-03',
    msg_code: 'LINE-GRP-2569-003',
    channel: 'COLLEGE_GROUP',
    room_name: 'กลุ่มงานวิชาการและหัวหน้าแผนกวิชา',
    sender_name: 'หัวหน้ากลุ่มงานวิชาการ',
    sender_role: 'หัวหน้ากลุ่มงาน',
    message_type: 'FILE',
    content:
      'ส่งไฟล์ตารางสอบกลางภาคเรียนที่ 2/2569 ระดับ ปวช. และ ปวส. ทั้ง 10 สาขาวิชา ให้แต่ละแผนกตรวจสอบห้องสอบและรายชื่อครูคุมสอบภายในวันพรุ่งนี้',
    media_file_name: 'ตารางสอบกลางภาค_2_2569_10สาขา.pdf',
    media_size_label: '1.05 MB',
    is_flagged_complaint: false,
    sent_at: '2026-11-17T15:20:00.000Z'
  },
  {
    id: 'lmsg-04',
    msg_code: 'LINE-OA-2569-001',
    channel: 'PARENT_LINE_OA',
    room_name: 'LINE OA วิทยาลัยตากสินระยอง (ผู้ปกครอง)',
    sender_name: 'นางสมพร ใจดี (ผู้ปกครอง ปวช.1 ช่างยนต์)',
    sender_role: 'ผู้ปกครองนักเรียน',
    message_type: 'TEXT',
    content:
      'สอบถามและขอร้องเรียนเรื่องจุดจอดรับ-ส่งนักเรียนหน้าประตูทางเข้าหลักช่วงเวลา 16.00 น. มีรถจักรยานยนต์จอดซ้อนคันทำให้รถผู้ปกครองสัญจรลำบาก อยากให้เจ้าหน้าที่ช่วยจัดระเบียบจราจรครับ',
    is_flagged_complaint: true,
    sent_at: '2026-11-17T16:35:00.000Z'
  },
  {
    id: 'lmsg-05',
    msg_code: 'LINE-OA-2569-002',
    channel: 'PARENT_LINE_OA',
    room_name: 'LINE OA วิทยาลัยตากสินระยอง (ผู้ปกครอง)',
    sender_name: 'นายวิชัย พากเพียร (ผู้ปกครอง ปวส.1 การบัญชี)',
    sender_role: 'ผู้ปกครองนักศึกษา',
    message_type: 'IMAGE',
    content:
      'แจ้งขอความช่วยเหลือ ใบแจ้งยอดค่าบำรุงการศึกษาของบุตรหลานในระบบพอร์ทัลยังไม่แสดงสถานะชำระเงิน ทั้งที่โอนผ่านธนาคารแล้วเมื่อวานนี้ แนบสลิปหลักฐานการโอนครับ',
    media_file_name: 'slip_tuition_6720201008.jpg',
    media_size_label: '295 KB',
    is_flagged_complaint: true,
    sent_at: '2026-11-16T10:15:00.000Z'
  },
  {
    id: 'lmsg-06',
    msg_code: 'LINE-OA-2569-003',
    channel: 'PARENT_LINE_OA',
    room_name: 'LINE OA วิทยาลัยตากสินระยอง (บุคคลภายนอก)',
    sender_name: 'คุณสุรีรัตน์ (บุคคลภายนอก/ผู้สนใจสมัครเรียน)',
    sender_role: 'บุคคลภายนอก',
    message_type: 'TEXT',
    content:
      'สอบถามกำหนดการเปิดรับสมัครนักศึกษาใหม่รอบโควตา ปวช.1 สาขาวิชาเทคโนโลยีสารสนเทศ ปีการศึกษา 2570 เปิดรับสมัครวันไหนคะ',
    is_flagged_complaint: false,
    sent_at: '2026-11-18T09:12:00.000Z'
  }
];

const DEFAULT_LINE_COMPLAINTS: ParentComplaintItem[] = [
  {
    id: 'cmp-01',
    ticket_code: 'CMP-LINE-2569-001',
    source_line_msg_id: 'lmsg-04',
    parent_name: 'นางสมพร ใจดี',
    student_ref: 'นักเรียน ปวช. 1/1 สาขาวิชาช่างยนต์',
    line_display_name: 'Somporn Jaidee',
    category: 'ความปลอดภัยและการจราจร',
    subject: 'ขอให้จัดระเบียบจุดจอดรับ-ส่งนักเรียนหน้าประตูทางเข้าหลักช่วงเลิกเรียน',
    detail:
      'ช่วงเวลา 16.00 – 16.30 น. มีรถจักรยานยนต์จอดซ้อนคันบริเวณทางออกประตูหลัก ทำให้การจราจรติดขัดและเสี่ยงต่ออุบัติเหตุ ขอความอนุเคราะห์ครูเวรและ รปภ. ช่วยดูแลจัดช่องทางรับ-ส่ง',
    priority: 'URGENT',
    status: 'INVESTIGATING',
    assigned_department: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    assigned_officer: 'หัวหน้างานปกครองและครูเวรประจำวัน',
    replies: [
      {
        id: 'rep-01',
        replied_by: 'เจ้าหน้าที่สื่อสารองค์กร (Admin)',
        department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
        reply_text:
          'วิทยาลัยฯ ได้รับเรื่องเรียบร้อยแล้ว ขณะนี้ได้ส่งต่อให้งานปกครองและเจ้าหน้าที่ รปภ. วางกรวยแบ่งช่องทางรับ-ส่งและจัดจุดจอดรถจักรยานยนต์เพิ่มเติมตั้งแต่วันพรุ่งนี้เป็นต้นไปครับ',
        sent_via: 'LINE_OA_PUSH',
        sent_at: '2026-11-17T17:10:00.000Z'
      }
    ],
    created_at: '2026-11-17T16:35:00.000Z',
    updated_at: '2026-11-17T17:10:00.000Z'
  },
  {
    id: 'cmp-02',
    ticket_code: 'CMP-LINE-2569-002',
    source_line_msg_id: 'lmsg-05',
    parent_name: 'นายวิชัย พากเพียร',
    student_ref: 'นักศึกษา ปวส. 1/1 สาขาวิชาการบัญชี (6720201008)',
    line_display_name: 'Wichai P.',
    category: 'การเงินและทะเบียนนักศึกษา',
    subject: 'ตรวจสอบยอดโอนชำระค่าบำรุงการศึกษาที่ยังไม่ปรับสถานะในพอร์ทัล',
    detail:
      'ผู้ปกครองโอนชำระค่าบำรุงการศึกษาผ่าน Mobile Banking เรียบร้อยแล้วและส่งสลิปผ่าน LINE OA ขอให้งานการเงินตรวจสอบและออกใบเสร็จอิเล็กทรอนิกส์',
    priority: 'NORMAL',
    status: 'RESOLVED',
    assigned_department: 'กลุ่มงานบริหารทรัพยากร',
    assigned_officer: 'เจ้าหน้าที่งานการเงินและบัญชี',
    replies: [
      {
        id: 'rep-02',
        replied_by: 'เจ้าหน้าที่งานการเงิน',
        department_name: 'กลุ่มงานบริหารทรัพยากร',
        reply_text:
          'งานการเงินตรวจสอบยอดโอนและปรับสถานะการชำระเงินเป็น "ชำระแล้ว" ในระบบพอร์ทัลเรียบร้อยครับ สามารถดาวน์โหลดใบเสร็จรับเงินได้ทันที ขออภัยในความไม่สะดวกครับ',
        sent_via: 'LINE_OA_PUSH',
        sent_at: '2026-11-16T13:45:00.000Z'
      }
    ],
    created_at: '2026-11-16T10:15:00.000Z',
    updated_at: '2026-11-16T13:45:00.000Z'
  }
];

function isAuthorizedAdminOrStaff(user: EnrichedUser | null): boolean {
  if (!user || user.login_mode === 'EXTERNAL_GUEST') return false;
  return !['STUDENT', 'PARENT'].includes(user.role_code);
}

async function getEmailAccounts(): Promise<EmailAccount[]> {
  const stored = await dbGetSetting<EmailAccount[] | null>(KEY_EMAIL_ACCOUNTS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_EMAIL_ACCOUNTS, DEFAULT_EMAIL_ACCOUNTS);
  return DEFAULT_EMAIL_ACCOUNTS;
}

async function getEmailMessages(): Promise<EmailMessage[]> {
  const stored = await dbGetSetting<EmailMessage[] | null>(KEY_EMAIL_MESSAGES, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_EMAIL_MESSAGES, DEFAULT_EMAIL_MESSAGES);
  return DEFAULT_EMAIL_MESSAGES;
}

async function getLineMessages(): Promise<LineArchiveMessage[]> {
  const stored = await dbGetSetting<LineArchiveMessage[] | null>(KEY_LINE_MESSAGES, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_LINE_MESSAGES, DEFAULT_LINE_MESSAGES);
  return DEFAULT_LINE_MESSAGES;
}

async function getLineComplaints(): Promise<ParentComplaintItem[]> {
  const stored = await dbGetSetting<ParentComplaintItem[] | null>(KEY_LINE_COMPLAINTS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_LINE_COMPLAINTS, DEFAULT_LINE_COMPLAINTS);
  return DEFAULT_LINE_COMPLAINTS;
}

export function createEOfficeLineRouter(deps: EOfficeLineRouterDeps): Router {
  const router = Router();

  // =========================================================================
  // 1. MULTI-EMAIL HUB ENDPOINTS
  // =========================================================================
  router.get('/eoffice-email/state', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user)) {
        res.status(403).json({ success: false, error: 'เฉพาะแอดมินและเจ้าหน้าที่ที่ได้รับมอบหมายเท่านั้น' });
        return;
      }
      const [accounts, messages] = await Promise.all([getEmailAccounts(), getEmailMessages()]);
      res.json({
        success: true,
        data: {
          accounts,
          messages: [...messages].sort(
            (a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime()
          )
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลศูนย์รวมอีเมลได้'
      });
    }
  });

  router.post('/eoffice-email/accounts', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user) || !user) {
        res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์เพิ่มบัญชีอีเมล' });
        return;
      }

      const email = String(req.body?.email || '').trim().toLowerCase();
      const display_name = String(req.body?.display_name || '').trim();
      const department_label = String(req.body?.department_label || 'กลุ่มงานภายในวิทยาลัยฯ').trim();
      const providerRaw = String(req.body?.provider || 'GOOGLE_WORKSPACE').toUpperCase();
      const provider: EmailAccount['provider'] =
        providerRaw === 'GMAIL' || providerRaw === 'COLLEGE_MAIL_SERVER' ? providerRaw : 'GOOGLE_WORKSPACE';
      const color_hex = String(req.body?.color_hex || '#0F2C59').trim();

      if (!email || !email.includes('@') || !display_name) {
        res.status(400).json({ success: false, error: 'กรุณาระบุอีเมลและชื่อบัญชีให้ถูกต้อง' });
        return;
      }

      const accounts = await getEmailAccounts();
      if (accounts.some((a) => a.email.toLowerCase() === email)) {
        res.status(409).json({ success: false, error: 'บัญชีอีเมลนี้เชื่อมต่ออยู่ในระบบแล้ว' });
        return;
      }

      const now = new Date().toISOString();
      const newAcc: EmailAccount = {
        id: `acc-${Date.now()}`,
        email,
        display_name,
        department_label,
        provider,
        color_hex,
        status: 'CONNECTED',
        last_sync_at: now
      };

      await dbSetSetting(KEY_EMAIL_ACCOUNTS, [...accounts, newAcc]);

      await deps.addAuditLog({
        id: `aud-mail-acc-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'CONNECT_EOFFICE_EMAIL_ACCOUNT',
        target_type: 'DATA_RECORD',
        target_id: newAcc.id,
        details: { message: `เชื่อมต่อบัญชีอีเมลใหม่ ${email} (${department_label})` },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-EOFFICE'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.status(201).json({ success: true, data: newAcc });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถเพิ่มบัญชีอีเมลได้'
      });
    }
  });

  router.post('/eoffice-email/messages/send', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user) || !user) {
        res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์ส่งอีเมลราชการ' });
        return;
      }

      const account_id = String(req.body?.account_id || '').trim();
      const toRaw = String(req.body?.to_emails || '').trim();
      const ccRaw = String(req.body?.cc_emails || '').trim();
      const subject = String(req.body?.subject || '').trim();
      const body_text = String(req.body?.body_text || '').trim();
      const labels = Array.isArray(req.body?.labels)
        ? req.body.labels.map(String).filter(Boolean)
        : ['หนังสือราชการ'];

      if (!account_id || !toRaw || !subject) {
        res.status(400).json({ success: false, error: 'กรุณาระบุบัญชีผู้ส่ง อีเมลผู้รับ และหัวข้อเรื่อง' });
        return;
      }

      const accounts = await getEmailAccounts();
      const acc = accounts.find((a) => a.id === account_id) || accounts[0];
      const attachmentsRaw = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
      const attachments: EmailAttachment[] = attachmentsRaw.slice(0, 5).map((f: Record<string, unknown>) => ({
        file_name: String(f.file_name || 'document.pdf'),
        size_label: String(f.size_label || 'ไฟล์แนบ'),
        mime_type: String(f.mime_type || 'application/octet-stream'),
        data_url:
          typeof f.data_url === 'string' && f.data_url.startsWith('data:') && f.data_url.length <= 5_500_000
            ? f.data_url
            : null
      }));

      const messages = await getEmailMessages();
      const now = new Date().toISOString();
      const newMsg: EmailMessage = {
        id: `em-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        message_code: `MAIL-2569-${String(messages.length + 1).padStart(3, '0')}`,
        account_id: acc.id,
        folder: 'SENT',
        original_folder: 'SENT',
        from_name: `${acc.display_name} (${user.full_name})`,
        from_email: acc.email,
        to_emails: toRaw.split(/[,;]+/).map((s) => s.trim()).filter(Boolean),
        cc_emails: ccRaw ? ccRaw.split(/[,;]+/).map((s) => s.trim()).filter(Boolean) : [],
        subject,
        body_text: body_text || '(ไม่มีข้อความเพิ่มเติม)',
        labels,
        attachments,
        is_read: true,
        is_starred: false,
        received_at: now
      };

      await dbSetSetting(KEY_EMAIL_MESSAGES, [newMsg, ...messages]);

      await deps.addAuditLog({
        id: `aud-mail-send-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'SEND_EOFFICE_EMAIL',
        target_type: 'DATA_RECORD',
        target_id: newMsg.id,
        details: { message: `ส่งอีเมล ${newMsg.message_code} จาก ${acc.email} ถึง ${toRaw}: ${subject}` },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-EOFFICE'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.status(201).json({ success: true, data: newMsg });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถส่งอีเมลได้'
      });
    }
  });

  router.patch('/eoffice-email/messages/:id/meta', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user)) {
        res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์อัปเดตอีเมล' });
        return;
      }
      const id = String(req.params.id || '');
      const messages = await getEmailMessages();
      const idx = messages.findIndex((m) => m.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบอีเมลที่ระบุ' });
        return;
      }

      messages[idx] = {
        ...messages[idx],
        is_read: req.body?.is_read !== undefined ? Boolean(req.body.is_read) : messages[idx].is_read,
        is_starred: req.body?.is_starred !== undefined ? Boolean(req.body.is_starred) : messages[idx].is_starred,
        labels: Array.isArray(req.body?.labels)
          ? req.body.labels.map(String).filter(Boolean)
          : messages[idx].labels
      };
      await dbSetSetting(KEY_EMAIL_MESSAGES, messages);
      res.json({ success: true, data: messages[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตข้อมูลอีเมลได้'
      });
    }
  });

  router.post('/eoffice-email/messages/:id/trash', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user) || !user) {
        res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์ย้ายอีเมลลงถังขยะ' });
        return;
      }
      const id = String(req.params.id || '');
      const delete_reason = String(req.body?.delete_reason || 'ย้ายจัดเก็บในถังขยะสำรอง (Audit Archive)').trim();
      const messages = await getEmailMessages();
      const idx = messages.findIndex((m) => m.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบอีเมลที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      const prevFolder = messages[idx].folder === 'TRASH' ? messages[idx].original_folder : messages[idx].folder;
      messages[idx] = {
        ...messages[idx],
        folder: 'TRASH',
        original_folder: prevFolder,
        deleted_by_name: user.full_name,
        deleted_by_role: user.role_code,
        deleted_at: now,
        delete_reason
      };
      await dbSetSetting(KEY_EMAIL_MESSAGES, messages);

      await deps.addAuditLog({
        id: `aud-mail-del-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'MOVE_EMAIL_TO_AUDIT_TRASH',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `ย้ายอีเมล ${messages[idx].message_code} (${messages[idx].subject}) ไปยังถังขยะสำรอง — เหตุผล: ${delete_reason}`
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-EOFFICE'),
        severity: 'WARNING',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: messages[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถย้ายอีเมลไปยังถังขยะได้'
      });
    }
  });

  router.post('/eoffice-email/messages/:id/restore', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user) || !user) {
        res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์เรียกคืนอีเมล' });
        return;
      }
      const id = String(req.params.id || '');
      const messages = await getEmailMessages();
      const idx = messages.findIndex((m) => m.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบอีเมลที่ต้องการเรียกคืน' });
        return;
      }

      const now = new Date().toISOString();
      const restoreTo = messages[idx].original_folder || 'INBOX';
      messages[idx] = {
        ...messages[idx],
        folder: restoreTo,
        restored_by_name: user.full_name,
        restored_at: now
      };
      await dbSetSetting(KEY_EMAIL_MESSAGES, messages);

      await deps.addAuditLog({
        id: `aud-mail-res-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'RESTORE_EMAIL_FROM_TRASH',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `เรียกคืนอีเมล ${messages[idx].message_code} (${messages[idx].subject}) กลับสู่ ${restoreTo}`
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-EOFFICE'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: messages[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถเรียกคืนอีเมลได้'
      });
    }
  });

  // =========================================================================
  // 2. LINE ARCHIVE & PARENT COMPLAINTS ENDPOINTS
  // =========================================================================
  router.get('/line-archive/state', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user)) {
        res.status(403).json({ success: false, error: 'เฉพาะแอดมินและผู้ที่ได้รับมอบหมายเท่านั้น' });
        return;
      }
      const [messages, complaints] = await Promise.all([getLineMessages(), getLineComplaints()]);
      res.json({
        success: true,
        data: {
          messages: [...messages].sort(
            (a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime()
          ),
          complaints: [...complaints].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          )
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดคลังประวัติ LINE ได้'
      });
    }
  });

  router.post('/line-archive/messages', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user) || !user) {
        res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์บันทึกข้อมูลลงคลัง LINE' });
        return;
      }

      const channel: LineVaultChannel =
        req.body?.channel === 'PARENT_LINE_OA' ? 'PARENT_LINE_OA' : 'COLLEGE_GROUP';
      const room_name = String(req.body?.room_name || '').trim();
      const sender_name = String(req.body?.sender_name || '').trim();
      const sender_role = String(req.body?.sender_role || 'ผู้ใช้งาน LINE').trim();
      const message_type: LineArchiveMessage['message_type'] =
        req.body?.message_type === 'IMAGE' || req.body?.message_type === 'FILE'
          ? req.body.message_type
          : 'TEXT';
      const content = String(req.body?.content || '').trim();
      const media_file_name = String(req.body?.media_file_name || '').trim() || null;
      const media_size_label = String(req.body?.media_size_label || '').trim() || null;
      const media_data_url =
        typeof req.body?.media_data_url === 'string' &&
        req.body.media_data_url.startsWith('data:') &&
        req.body.media_data_url.length <= 5_500_000
          ? req.body.media_data_url
          : null;
      const is_flagged_complaint = Boolean(req.body?.is_flagged_complaint);

      if (!room_name || !sender_name || !content) {
        res.status(400).json({ success: false, error: 'กรุณาระบุห้องแชท ชื่อผู้ส่ง และข้อความ' });
        return;
      }

      const list = await getLineMessages();
      const now = new Date().toISOString();
      const prefix = channel === 'PARENT_LINE_OA' ? 'LINE-OA' : 'LINE-GRP';
      const newItem: LineArchiveMessage = {
        id: `lmsg-${Date.now()}`,
        msg_code: `${prefix}-2569-${String(list.length + 1).padStart(3, '0')}`,
        channel,
        room_name,
        sender_name,
        sender_role,
        message_type,
        content,
        media_file_name,
        media_size_label,
        media_data_url,
        is_flagged_complaint,
        sent_at: now
      };

      await dbSetSetting(KEY_LINE_MESSAGES, [newItem, ...list]);
      res.status(201).json({ success: true, data: newItem });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อความลงคลัง LINE ได้'
      });
    }
  });

  router.post('/line-archive/complaints', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user) || !user) {
        res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์เปิดเรื่องร้องเรียน' });
        return;
      }

      const parent_name = String(req.body?.parent_name || '').trim();
      const student_ref = String(req.body?.student_ref || '-').trim();
      const line_display_name = String(req.body?.line_display_name || parent_name).trim();
      const category = String(req.body?.category || 'ข้อเสนอแนะและร้องเรียนทั่วไป').trim();
      const subject = String(req.body?.subject || '').trim();
      const detail = String(req.body?.detail || '').trim();
      const priority: 'NORMAL' | 'URGENT' = req.body?.priority === 'URGENT' ? 'URGENT' : 'NORMAL';
      const assigned_department = String(req.body?.assigned_department || 'กลุ่มงานพัฒนานักเรียน นักศึกษา').trim();
      const source_line_msg_id = String(req.body?.source_line_msg_id || '').trim() || null;

      if (!parent_name || !subject || !detail) {
        res.status(400).json({ success: false, error: 'กรุณากรอกชื่อผู้ปกครอง หัวข้อ และรายละเอียดเรื่องร้องเรียน' });
        return;
      }

      const complaints = await getLineComplaints();
      const now = new Date().toISOString();
      const newTicket: ParentComplaintItem = {
        id: `cmp-${Date.now()}`,
        ticket_code: `CMP-LINE-2569-${String(complaints.length + 1).padStart(3, '0')}`,
        source_line_msg_id,
        parent_name,
        student_ref,
        line_display_name,
        category,
        subject,
        detail,
        priority,
        status: 'RECEIVED',
        assigned_department,
        assigned_officer: null,
        replies: [],
        created_at: now,
        updated_at: now
      };

      await dbSetSetting(KEY_LINE_COMPLAINTS, [newTicket, ...complaints]);

      await deps.addNotification({
        id: `ntf-cmp-${Date.now()}`,
        recipient_user_id: 'ALL',
        title: `เรื่องร้องเรียนจากผู้ปกครองผ่าน LINE OA (${newTicket.ticket_code})`,
        message: `${parent_name}: ${subject} — มอบหมาย ${assigned_department}`,
        type: 'APPROVAL_PENDING',
        is_read: false,
        created_at: now
      });

      res.status(201).json({ success: true, data: newTicket });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกเรื่องร้องเรียนได้'
      });
    }
  });

  router.patch('/line-archive/complaints/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isAuthorizedAdminOrStaff(user) || !user) {
        res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์อัปเดตเรื่องร้องเรียน' });
        return;
      }

      const id = String(req.params.id || '');
      const complaints = await getLineComplaints();
      const idx = complaints.findIndex((c) => c.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบเรื่องร้องเรียนที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      const statusRaw = String(req.body?.status || complaints[idx].status).toUpperCase() as ParentComplaintStatus;
      const validStatus: ParentComplaintStatus = ['RECEIVED', 'INVESTIGATING', 'RESOLVED'].includes(statusRaw)
        ? statusRaw
        : complaints[idx].status;

      const assigned_department =
        req.body?.assigned_department !== undefined
          ? String(req.body.assigned_department).trim() || complaints[idx].assigned_department
          : complaints[idx].assigned_department;
      const assigned_officer =
        req.body?.assigned_officer !== undefined
          ? String(req.body.assigned_officer).trim() || null
          : complaints[idx].assigned_officer;

      const reply_text = String(req.body?.reply_text || '').trim();
      const nextReplies = [...complaints[idx].replies];
      if (reply_text) {
        nextReplies.push({
          id: `rep-${Date.now()}`,
          replied_by: user.full_name,
          department_name: assigned_department,
          reply_text,
          sent_via: 'LINE_OA_PUSH',
          sent_at: now
        });
      }

      complaints[idx] = {
        ...complaints[idx],
        status: validStatus,
        assigned_department,
        assigned_officer,
        replies: nextReplies,
        updated_at: now
      };

      await dbSetSetting(KEY_LINE_COMPLAINTS, complaints);

      await deps.addAuditLog({
        id: `aud-cmp-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'UPDATE_LINE_PARENT_COMPLAINT',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `อัปเดตเรื่องร้องเรียน ${complaints[idx].ticket_code} เป็น ${validStatus} (${assigned_department})${
            reply_text ? ' และส่งข้อความตอบกลับผู้ปกครองผ่าน LINE OA' : ''
          }`
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-LINE-ARCHIVE'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: complaints[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตเรื่องร้องเรียนได้'
      });
    }
  });

  return router;
}
