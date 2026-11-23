/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route:
 * 1. ระบบสารบรรณอิเล็กทรอนิกส์ (E-Saraban & Audit Trail) (กลุ่มงานบริหารทรัพยากร/ธุรการ)
 * 2. ระบบการเงินและติดตามค่าลงทะเบียน (Fee & Billing Management)
 * 3. คลังงานวิจัย สิ่งประดิษฐ์ และระบบศิษย์เก่า/หอพัก (Research, Alumni & Dormitory)
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface SarabanFinanceResearchRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

// ============================================================================
// 1. ระบบสารบรรณอิเล็กทรอนิกส์ (E-Saraban & Audit Trail)
// ============================================================================
export type SarabanDocType = 'INBOUND' | 'OUTBOUND' | 'INTERNAL_MEMO';
export type SarabanUrgencyLevel = 'NORMAL' | 'URGENT' | 'VERY_URGENT' | 'MOST_URGENT';

export interface SarabanAttachment {
  id: string;
  file_name: string;
  file_type: 'PDF' | 'ZIP';
  file_size_label: string;
  data_url?: string | null;
}

export interface SarabanReadReceipt {
  staff_id: string;
  staff_code: string;
  full_name: string;
  position_title: string;
  department_name: string;
  has_read: boolean;
  read_at: string | null;
  acknowledged_note?: string;
}

export interface SarabanDocument {
  id: string;
  reg_number: string; // เลขทะเบียนรับ/ส่ง เช่น ศธ 0512.01/2569-0142
  book_number: string; // ที่หนังสือ เช่น รย 51001/ว 0418
  doc_type: SarabanDocType;
  urgency: SarabanUrgencyLevel;
  urgency_label: string;
  subject: string;
  from_agency: string;
  to_recipient: string;
  issued_date: string;
  received_date: string;
  is_central_circular: boolean; // ตัวเลือก "หนังสือกองกลาง" เพื่อเวียนแจ้งบุคลากรทุกคนอัตโนมัติ
  is_pinned: boolean; // ปุ่ม "ปักหมุดหนังสือสำคัญ (Pin)" ไว้บนสุดของกล่องรับหนังสือ
  pinned_at: string | null;
  pinned_by_name: string | null;
  summary_note: string;
  attachments: SarabanAttachment[];
  read_receipts: SarabanReadReceipt[];
  created_by_id: string;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export interface SarabanState {
  staff_directory: Array<{
    staff_id: string;
    staff_code: string;
    full_name: string;
    position_title: string;
    department_name: string;
  }>;
  documents: SarabanDocument[];
}

const KEY_SARABAN_STATE = 'trct_e_saraban_audit_trail_v1';

const DEFAULT_SARABAN_STAFF = [
  {
    staff_id: 'stf-001',
    staff_code: 'TRCT-DIR-01',
    full_name: 'นางสาวประภารัตน์ พันธุ์พาณิชย์',
    position_title: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    department_name: 'ฝ่ายบริหารงานวิทยาลัย'
  },
  {
    staff_id: 'stf-002',
    staff_code: 'TRCT-DEP-01',
    full_name: 'นายสมศักดิ์ เกียรติระยอง',
    position_title: 'รองผู้อำนวยการฝ่ายบริหารทรัพยากร',
    department_name: 'กลุ่มงานบริหารทรัพยากร'
  },
  {
    staff_id: 'stf-003',
    staff_code: 'TRCT-DEP-02',
    full_name: 'นางสาวกานดา วิชาการเด่น',
    position_title: 'รองผู้อำนวยการฝ่ายวิชาการ',
    department_name: 'กลุ่มงานวิชาการ'
  },
  {
    staff_id: 'stf-004',
    staff_code: 'TRCT-ADM-01',
    full_name: 'นางสาวสุดารัตน์ งานสารบรรณ',
    position_title: 'หัวหน้างานธุรการและสารบรรณกลาง',
    department_name: 'กลุ่มงานบริหารทรัพยากร / ธุรการ'
  },
  {
    staff_id: 'stf-005',
    staff_code: 'TRCT-FIN-01',
    full_name: 'นางสาววรรณา การเงินคล่อง',
    position_title: 'หัวหน้างานการเงินและบัญชี',
    department_name: 'กลุ่มงานบริหารทรัพยากร / การเงิน'
  },
  {
    staff_id: 'stf-006',
    staff_code: 'TRCT-TCH-01',
    full_name: 'อ.วิชัย เทคโนโลยี',
    position_title: 'หัวหน้าแผนกวิชาเทคโนโลยีสารสนเทศ',
    department_name: 'กลุ่มงานวิชาการ'
  },
  {
    staff_id: 'stf-007',
    staff_code: 'TRCT-TCH-02',
    full_name: 'อ.นภัสสร วินัยเด่น',
    position_title: 'หัวหน้างานปกครองและพัฒนานักเรียน นักศึกษา',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา'
  },
  {
    staff_id: 'stf-008',
    staff_code: 'TRCT-TCH-03',
    full_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
    position_title: 'ครูที่ปรึกษา ปวช.2/1 สาขาวิชาช่างยนต์',
    department_name: 'กลุ่มงานวิชาการ'
  },
  {
    staff_id: 'stf-009',
    staff_code: 'TRCT-TCH-04',
    full_name: 'อ.ศิริพร การบัญชี',
    position_title: 'ครูที่ปรึกษา ปวส.1/1 สาขาวิชาการบัญชี',
    department_name: 'กลุ่มงานวิชาการ'
  },
  {
    staff_id: 'stf-010',
    staff_code: 'TRCT-PLAN-01',
    full_name: 'นายณัฐพล แผนงานดี',
    position_title: 'หัวหน้างานวางแผนและงบประมาณ',
    department_name: 'กลุ่มงานแผนงานและงบประมาณ'
  }
];

function getUrgencyLabel(u: SarabanUrgencyLevel): string {
  switch (u) {
    case 'MOST_URGENT':
      return 'ด่วนที่สุด';
    case 'VERY_URGENT':
      return 'ด่วนมาก';
    case 'URGENT':
      return 'ด่วน';
    default:
      return 'ปกติ';
  }
}

function buildInitialSarabanState(): SarabanState {
  const mkReceipts = (readCount: number, baseTimeIso: string): SarabanReadReceipt[] => {
    const baseMs = new Date(baseTimeIso).getTime();
    return DEFAULT_SARABAN_STAFF.map((stf, idx) => {
      const hasRead = idx < readCount;
      const readAt = hasRead
        ? new Date(baseMs + (idx + 1) * 14 * 60 * 1000).toISOString()
        : null;
      return {
        staff_id: stf.staff_id,
        staff_code: stf.staff_code,
        full_name: stf.full_name,
        position_title: stf.position_title,
        department_name: stf.department_name,
        has_read: hasRead,
        read_at: readAt,
        acknowledged_note: hasRead ? 'เปิดอ่านและรับทราบหนังสือราชการแล้ว' : ''
      };
    });
  };

  return {
    staff_directory: DEFAULT_SARABAN_STAFF,
    documents: [
      {
        id: 'srb-doc-001',
        reg_number: 'รับที่ 0418/2569',
        book_number: 'รย 51009/ว 1245',
        doc_type: 'INBOUND',
        urgency: 'MOST_URGENT',
        urgency_label: 'ด่วนที่สุด',
        subject: 'แนวทางปฏิบัติการเบิกจ่ายงบประมาณและการจัดซื้อจัดจ้าง ประจำปีงบประมาณ พ.ศ. 2569 ของสถานศึกษาสังกัด อบจ.ระยอง',
        from_agency: 'สำนักการศึกษา ศาสนาและวัฒนธรรม องค์การบริหารส่วนจังหวัดระยอง',
        to_recipient: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง และบุคลากรทุกกลุ่มงาน',
        issued_date: '2026-11-20',
        received_date: '2026-11-21',
        is_central_circular: true,
        is_pinned: true,
        pinned_at: '2026-11-21T08:45:00.000Z',
        pinned_by_name: 'นางสาวสุดารัตน์ งานสารบรรณ',
        summary_note: 'หนังสือกองกลางเวียนแจ้งหัวหน้ากลุ่มงานและครูผู้รับผิดชอบโครงการทุกท่าน เพื่อถือปฏิบัติตามกรอบปฏิทินงบประมาณ อบจ.ระยอง',
        attachments: [
          {
            id: 'att-001',
            file_name: 'แนวทางปฏิบัติงบประมาณ_อบจระยอง_2569.pdf',
            file_type: 'PDF',
            file_size_label: '2.4 MB'
          },
          {
            id: 'att-002',
            file_name: 'แบบฟอร์มประกอบการเบิกจ่าย_แนบท้าย.zip',
            file_type: 'ZIP',
            file_size_label: '5.8 MB'
          }
        ],
        read_receipts: mkReceipts(8, '2026-11-21T09:00:00.000Z'),
        created_by_id: 'stf-004',
        created_by_name: 'นางสาวสุดารัตน์ งานสารบรรณ',
        created_at: '2026-11-21T08:30:00.000Z',
        updated_at: '2026-11-21T08:45:00.000Z'
      },
      {
        id: 'srb-doc-002',
        reg_number: 'รับที่ 0419/2569',
        book_number: 'ศธ 0601/ว 3890',
        doc_type: 'INBOUND',
        urgency: 'VERY_URGENT',
        urgency_label: 'ด่วนมาก',
        subject: 'ขอเชิญส่งผลงานสิ่งประดิษฐ์คนรุ่นใหม่และงานวิจัยนวัตกรรมอาชีวศึกษา ระดับจังหวัดระยอง ประจำปีการศึกษา 2569',
        from_agency: 'สำนักงานคณะกรรมการการอาชีวศึกษา (สอศ.)',
        to_recipient: 'บุคลากรสายการสอนและหัวหน้าแผนกวิชาทุกสาขา',
        issued_date: '2026-11-21',
        received_date: '2026-11-22',
        is_central_circular: true,
        is_pinned: true,
        pinned_at: '2026-11-22T09:10:00.000Z',
        pinned_by_name: 'นางสาวสุดารัตน์ งานสารบรรณ',
        summary_note: 'เวียนแจ้งครูผู้สอนและที่ปรึกษาชมรมวิชาชีพทุกแผนก ส่งรายชื่อโครงงานภายในวันที่ 15 ธันวาคม 2569',
        attachments: [
          {
            id: 'att-003',
            file_name: 'เกณฑ์การประกวดสิ่งประดิษฐ์คนรุ่นใหม่_2569.pdf',
            file_type: 'PDF',
            file_size_label: '3.1 MB'
          }
        ],
        read_receipts: mkReceipts(6, '2026-11-22T09:15:00.000Z'),
        created_by_id: 'stf-004',
        created_by_name: 'นางสาวสุดารัตน์ งานสารบรรณ',
        created_at: '2026-11-22T09:00:00.000Z',
        updated_at: '2026-11-22T09:10:00.000Z'
      },
      {
        id: 'srb-doc-003',
        reg_number: 'ส่งที่ 0195/2569',
        book_number: 'รย 51009.04/0195',
        doc_type: 'OUTBOUND',
        urgency: 'URGENT',
        urgency_label: 'ด่วน',
        subject: 'รายงานผลการตรวจสอบพัสดุประจำปีและแผนการจัดหาครุภัณฑ์ปฏิบัติการเทคโนโลยีดิจิทัล',
        from_agency: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (งานพัสดุกลาง)',
        to_recipient: 'ปลัดองค์การบริหารส่วนจังหวัดระยอง',
        issued_date: '2026-11-22',
        received_date: '2026-11-22',
        is_central_circular: false,
        is_pinned: false,
        pinned_at: null,
        pinned_by_name: null,
        summary_note: 'หนังสือส่งออกรายงานผลการตรวจนับครุภัณฑ์ประจำปี พร้อมไฟล์แนบ ZIP รายการครุภัณฑ์ทั้งหมด',
        attachments: [
          {
            id: 'att-004',
            file_name: 'รายงานตรวจสอบพัสดุประจำปี_2569.pdf',
            file_type: 'PDF',
            file_size_label: '1.9 MB'
          },
          {
            id: 'att-005',
            file_name: 'ทะเบียนครุภัณฑ์ทั้งหมด_TRCT_2569.zip',
            file_type: 'ZIP',
            file_size_label: '8.2 MB'
          }
        ],
        read_receipts: mkReceipts(4, '2026-11-22T11:00:00.000Z'),
        created_by_id: 'stf-002',
        created_by_name: 'นายสมศักดิ์ เกียรติระยอง',
        created_at: '2026-11-22T10:30:00.000Z',
        updated_at: '2026-11-22T10:30:00.000Z'
      },
      {
        id: 'srb-doc-004',
        reg_number: 'รับที่ 0420/2569',
        book_number: 'บมจ.ปตท. 084/2569',
        doc_type: 'INBOUND',
        urgency: 'NORMAL',
        urgency_label: 'ปกติ',
        subject: 'ตอบรับนักศึกษาฝึกอาชีพในสถานประกอบการ (ระบบทวิภาคี) ประจำภาคเรียนที่ 2/2569',
        from_agency: 'บริษัท พีทีที โกลบอล เคมิคอล จำกัด (มหาชน) จ.ระยอง',
        to_recipient: 'หัวหน้างานอาชีวศึกษาระบบทวิภาคี และครูที่ปรึกษาแผนกช่างอุตสาหกรรม',
        issued_date: '2026-11-22',
        received_date: '2026-11-23',
        is_central_circular: true,
        is_pinned: false,
        pinned_at: null,
        pinned_by_name: null,
        summary_note: 'แจ้งรายชื่อนักศึกษาที่ผ่านการคัดเลือกเข้าฝึกงานทวิภาคี จำนวน 18 คน พร้อมกำหนดการปฐมนิเทศความปลอดภัย',
        attachments: [
          {
            id: 'att-006',
            file_name: 'รายชื่อนักศึกษาทวิภาคี_PTTGC_2_2569.pdf',
            file_type: 'PDF',
            file_size_label: '1.4 MB'
          }
        ],
        read_receipts: mkReceipts(3, '2026-11-23T08:15:00.000Z'),
        created_by_id: 'stf-004',
        created_by_name: 'นางสาวสุดารัตน์ งานสารบรรณ',
        created_at: '2026-11-23T08:00:00.000Z',
        updated_at: '2026-11-23T08:00:00.000Z'
      }
    ]
  };
}

async function getSarabanState(): Promise<SarabanState> {
  const saved = await dbGetSetting<SarabanState | null>(KEY_SARABAN_STATE, null);
  if (saved && Array.isArray(saved.documents) && saved.documents.length > 0) {
    return saved;
  }
  const initial = buildInitialSarabanState();
  await dbSetSetting(KEY_SARABAN_STATE, initial);
  return initial;
}

async function saveSarabanState(state: SarabanState): Promise<SarabanState> {
  await dbSetSetting(KEY_SARABAN_STATE, state);
  return state;
}

// ============================================================================
// 2. ระบบการเงินและติดตามค่าลงทะเบียน (Fee & Billing Management)
// ============================================================================
export type BillingPaymentStatus = 'PAID' | 'PARTIAL' | 'UNPAID_OVERDUE';

export interface FeeStructureItem {
  id: string;
  semester: string; // เช่น "2/2569"
  study_level: 'ปวช.' | 'ปวส.';
  major_group: string;
  title: string;
  tuition_fee: number; // ค่าหน่วยกิต/ค่าลงทะเบียน
  maintenance_fee: number; // ค่าบำรุงการศึกษา
  lab_practice_fee: number; // ค่าวัสดุฝึกปฏิบัติการ
  insurance_welfare_fee: number; // ค่าประกันอุบัติเหตุและสวัสดิการ
  total_amount: number;
  due_date: string;
  updated_at: string;
}

export interface StudentBillingRecord {
  id: string;
  invoice_no: string;
  semester: string;
  student_code: string;
  student_name: string;
  study_level: string;
  classroom: string;
  major_name: string;
  advisor_id: string;
  advisor_name: string;
  parent_phone: string;
  fee_structure_id: string;
  fee_title: string;
  total_due: number;
  amount_paid: number;
  balance_remaining: number;
  status: BillingPaymentStatus;
  payment_method: 'CASH_COUNTER' | 'KRUSTB_QR_PROMPTPAY' | 'BANK_TRANSFER' | 'SCHOLARSHIP_WAIVER' | '-';
  receipt_no: string | null;
  paid_at: string | null;
  due_date: string;
  advisor_notified_count: number;
  last_advisor_notified_at: string | null;
  remark: string;
  updated_at: string;
}

export interface AdvisorOverdueNotificationLog {
  id: string;
  semester: string;
  advisor_name: string;
  classroom: string;
  overdue_students_count: number;
  total_overdue_amount: number;
  student_names: string[];
  sent_by_name: string;
  sent_at: string;
  message: string;
}

export interface FeeBillingState {
  fee_structures: FeeStructureItem[];
  student_bills: StudentBillingRecord[];
  advisor_alert_logs: AdvisorOverdueNotificationLog[];
}

const KEY_FEE_BILLING_STATE = 'trct_fee_billing_management_v1';

function buildInitialFeeBillingState(): FeeBillingState {
  const structures: FeeStructureItem[] = [
    {
      id: 'fee-str-01',
      semester: '2/2569',
      study_level: 'ปวช.',
      major_group: 'ประเภทวิชาอุตสาหกรรม / เทคโนโลยีสารสนเทศ (สนับสนุนทุนเรียนฟรี 15 ปี อบจ.ระยอง)',
      title: 'ค่าบำรุงการศึกษาและวัสดุฝึกปฏิบัติการ ระดับ ปวช. ภาคเรียนที่ 2/2569',
      tuition_fee: 0,
      maintenance_fee: 1200,
      lab_practice_fee: 1000,
      insurance_welfare_fee: 300,
      total_amount: 2500,
      due_date: '2026-11-30',
      updated_at: '2026-10-15T09:00:00.000Z'
    },
    {
      id: 'fee-str-02',
      semester: '2/2569',
      study_level: 'ปวช.',
      major_group: 'ประเภทวิชาพณิชยกรรม / บริหารธุรกิจ / การท่องเที่ยว',
      title: 'ค่าบำรุงการศึกษาและปฏิบัติการคอมพิวเตอร์ธุรกิจ ระดับ ปวช. ภาคเรียนที่ 2/2569',
      tuition_fee: 0,
      maintenance_fee: 1200,
      lab_practice_fee: 700,
      insurance_welfare_fee: 300,
      total_amount: 2200,
      due_date: '2026-11-30',
      updated_at: '2026-10-15T09:00:00.000Z'
    },
    {
      id: 'fee-str-03',
      semester: '2/2569',
      study_level: 'ปวส.',
      major_group: 'ประเภทวิชาอุตสาหกรรม / ช่างเทคนิคอุตสาหกรรม / เมคคาทรอนิกส์',
      title: 'ค่าลงทะเบียนเรียนและค่าบำรุงการศึกษา ระดับ ปวส. (สายช่างอุตสาหกรรม) ภาคเรียนที่ 2/2569',
      tuition_fee: 2400,
      maintenance_fee: 1500,
      lab_practice_fee: 1500,
      insurance_welfare_fee: 400,
      total_amount: 5800,
      due_date: '2026-11-30',
      updated_at: '2026-10-15T09:00:00.000Z'
    },
    {
      id: 'fee-str-04',
      semester: '2/2569',
      study_level: 'ปวส.',
      major_group: 'ประเภทวิชาบริหารธุรกิจ / การบัญชี / เทคโนโลยีธุรกิจดิจิทัล',
      title: 'ค่าลงทะเบียนเรียนและค่าบำรุงการศึกษา ระดับ ปวส. (สายบริหารธุรกิจ) ภาคเรียนที่ 2/2569',
      tuition_fee: 2100,
      maintenance_fee: 1500,
      lab_practice_fee: 900,
      insurance_welfare_fee: 400,
      total_amount: 4900,
      due_date: '2026-11-30',
      updated_at: '2026-10-15T09:00:00.000Z'
    }
  ];

  const bills: StudentBillingRecord[] = [
    {
      id: 'bill-001',
      invoice_no: 'INV-2569-2-0001',
      semester: '2/2569',
      student_code: '6720101001',
      student_name: 'นายธนภัทร สายชล',
      study_level: 'ปวช.2',
      classroom: 'ปวช.2/1',
      major_name: 'เทคโนโลยีสารสนเทศ',
      advisor_id: 'stf-006',
      advisor_name: 'อ.วิชัย เทคโนโลยี',
      parent_phone: '081-234-5678',
      fee_structure_id: 'fee-str-01',
      fee_title: 'ค่าบำรุงการศึกษาและวัสดุฝึกปฏิบัติการ ระดับ ปวช. ภาคเรียนที่ 2/2569',
      total_due: 2500,
      amount_paid: 2500,
      balance_remaining: 0,
      status: 'PAID',
      payment_method: 'KRUSTB_QR_PROMPTPAY',
      receipt_no: 'RCP-2569-0841',
      paid_at: '2026-11-05T10:15:00.000Z',
      due_date: '2026-11-30',
      advisor_notified_count: 0,
      last_advisor_notified_at: null,
      remark: 'ชำระครบถ้วนผ่าน QR PromptPay วิทยาลัยฯ',
      updated_at: '2026-11-05T10:15:00.000Z'
    },
    {
      id: 'bill-002',
      invoice_no: 'INV-2569-2-0002',
      semester: '2/2569',
      student_code: '6720101002',
      student_name: 'นางสาวกมลชนก รักเรียน',
      study_level: 'ปวช.2',
      classroom: 'ปวช.2/1',
      major_name: 'เทคโนโลยีสารสนเทศ',
      advisor_id: 'stf-006',
      advisor_name: 'อ.วิชัย เทคโนโลยี',
      parent_phone: '089-456-7890',
      fee_structure_id: 'fee-str-01',
      fee_title: 'ค่าบำรุงการศึกษาและวัสดุฝึกปฏิบัติการ ระดับ ปวช. ภาคเรียนที่ 2/2569',
      total_due: 2500,
      amount_paid: 0,
      balance_remaining: 2500,
      status: 'UNPAID_OVERDUE',
      payment_method: '-',
      receipt_no: null,
      paid_at: null,
      due_date: '2026-11-30',
      advisor_notified_count: 1,
      last_advisor_notified_at: '2026-11-20T14:00:00.000Z',
      remark: 'ค้างชำระเต็มจำนวน อยู่ระหว่างประสานผู้ปกครอง',
      updated_at: '2026-11-20T14:00:00.000Z'
    },
    {
      id: 'bill-003',
      invoice_no: 'INV-2569-2-0003',
      semester: '2/2569',
      student_code: '6720102005',
      student_name: 'นายภูวดล ช่างกล',
      study_level: 'ปวช.2',
      classroom: 'ปวช.2/1',
      major_name: 'ช่างยนต์',
      advisor_id: 'stf-008',
      advisor_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
      parent_phone: '086-778-9900',
      fee_structure_id: 'fee-str-01',
      fee_title: 'ค่าบำรุงการศึกษาและวัสดุฝึกปฏิบัติการ ระดับ ปวช. ภาคเรียนที่ 2/2569',
      total_due: 2500,
      amount_paid: 1000,
      balance_remaining: 1500,
      status: 'PARTIAL',
      payment_method: 'CASH_COUNTER',
      receipt_no: 'RCP-2569-0912',
      paid_at: '2026-11-12T11:30:00.000Z',
      due_date: '2026-11-30',
      advisor_notified_count: 1,
      last_advisor_notified_at: '2026-11-21T09:30:00.000Z',
      remark: 'ผ่อนชำระงวดที่ 1 แล้ว คงเหลือค้างชำระ 1,500 บาท',
      updated_at: '2026-11-21T09:30:00.000Z'
    },
    {
      id: 'bill-004',
      invoice_no: 'INV-2569-2-0004',
      semester: '2/2569',
      student_code: '6630101008',
      student_name: 'นายกิตติพงศ์ ไฟฟ้ากำลัง',
      study_level: 'ปวส.1',
      classroom: 'ปวส.1/1',
      major_name: 'ช่างไฟฟ้ากำลัง',
      advisor_id: 'stf-008',
      advisor_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
      parent_phone: '082-334-5566',
      fee_structure_id: 'fee-str-03',
      fee_title: 'ค่าลงทะเบียนเรียนและค่าบำรุงการศึกษา ระดับ ปวส. (สายช่างอุตสาหกรรม) ภาคเรียนที่ 2/2569',
      total_due: 5800,
      amount_paid: 0,
      balance_remaining: 5800,
      status: 'UNPAID_OVERDUE',
      payment_method: '-',
      receipt_no: null,
      paid_at: null,
      due_date: '2026-11-30',
      advisor_notified_count: 1,
      last_advisor_notified_at: '2026-11-21T09:30:00.000Z',
      remark: 'รอยื่นเอกสารผ่อนผันค่าลงทะเบียนกับงานการเงิน',
      updated_at: '2026-11-21T09:30:00.000Z'
    },
    {
      id: 'bill-005',
      invoice_no: 'INV-2569-2-0005',
      semester: '2/2569',
      student_code: '6630201012',
      student_name: 'นางสาวพิมพ์ชนก การบัญชี',
      study_level: 'ปวส.1',
      classroom: 'ปวส.1/1',
      major_name: 'การบัญชี',
      advisor_id: 'stf-009',
      advisor_name: 'อ.ศิริพร การบัญชี',
      parent_phone: '084-112-3344',
      fee_structure_id: 'fee-str-04',
      fee_title: 'ค่าลงทะเบียนเรียนและค่าบำรุงการศึกษา ระดับ ปวส. (สายบริหารธุรกิจ) ภาคเรียนที่ 2/2569',
      total_due: 4900,
      amount_paid: 4900,
      balance_remaining: 0,
      status: 'PAID',
      payment_method: 'BANK_TRANSFER',
      receipt_no: 'RCP-2569-0950',
      paid_at: '2026-11-14T15:20:00.000Z',
      due_date: '2026-11-30',
      advisor_notified_count: 0,
      last_advisor_notified_at: null,
      remark: 'ชำระครบถ้วนโอนเข้าบัญชีธนาคารกรุงไทย วิทยาลัยฯ',
      updated_at: '2026-11-14T15:20:00.000Z'
    },
    {
      id: 'bill-006',
      invoice_no: 'INV-2569-2-0006',
      semester: '2/2569',
      student_code: '6630201019',
      student_name: 'นายณัฐวุฒิ พาณิชย์ดิจิทัล',
      study_level: 'ปวส.1',
      classroom: 'ปวส.1/1',
      major_name: 'การบัญชี',
      advisor_id: 'stf-009',
      advisor_name: 'อ.ศิริพร การบัญชี',
      parent_phone: '085-998-7766',
      fee_structure_id: 'fee-str-04',
      fee_title: 'ค่าลงทะเบียนเรียนและค่าบำรุงการศึกษา ระดับ ปวส. (สายบริหารธุรกิจ) ภาคเรียนที่ 2/2569',
      total_due: 4900,
      amount_paid: 2000,
      balance_remaining: 2900,
      status: 'PARTIAL',
      payment_method: 'KRUSTB_QR_PROMPTPAY',
      receipt_no: 'RCP-2569-0988',
      paid_at: '2026-11-18T13:10:00.000Z',
      due_date: '2026-11-30',
      advisor_notified_count: 0,
      last_advisor_notified_at: null,
      remark: 'แบ่งชำระงวดแรก 2,000 บาท ค้างชำระ 2,900 บาท',
      updated_at: '2026-11-18T13:10:00.000Z'
    }
  ];

  const advisorAlerts: AdvisorOverdueNotificationLog[] = [
    {
      id: 'adv-alert-001',
      semester: '2/2569',
      advisor_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
      classroom: 'ปวช.2/1 และ ปวส.1/1 (สายช่าง)',
      overdue_students_count: 2,
      total_overdue_amount: 7300,
      student_names: ['นายภูวดล ช่างกล (ค้าง 1,500 บ.)', 'นายกิตติพงศ์ ไฟฟ้ากำลัง (ค้าง 5,800 บ.)'],
      sent_by_name: 'นางสาววรรณา การเงินคล่อง',
      sent_at: '2026-11-21T09:30:00.000Z',
      message: 'แจ้งรายชื่อนักเรียนค้างชำระค่าลงทะเบียนภาคเรียนที่ 2/2569 จำนวน 2 ราย ยอดค้างรวม 7,300 บาท ขอความอนุเคราะห์ครูที่ปรึกษาติดตามและแจ้งผู้ปกครอง'
    }
  ];

  return {
    fee_structures: structures,
    student_bills: bills,
    advisor_alert_logs: advisorAlerts
  };
}

async function getFeeBillingState(): Promise<FeeBillingState> {
  const saved = await dbGetSetting<FeeBillingState | null>(KEY_FEE_BILLING_STATE, null);
  if (saved && Array.isArray(saved.student_bills) && saved.student_bills.length > 0) {
    return saved;
  }
  const initial = buildInitialFeeBillingState();
  await dbSetSetting(KEY_FEE_BILLING_STATE, initial);
  return initial;
}

async function saveFeeBillingState(state: FeeBillingState): Promise<FeeBillingState> {
  await dbSetSetting(KEY_FEE_BILLING_STATE, state);
  return state;
}

// ============================================================================
// 3. คลังงานวิจัย สิ่งประดิษฐ์ และระบบศิษย์เก่า/หอพัก (Research, Alumni & Dormitory)
// ============================================================================
export type ResearchInnovationCategory = 'TEACHER_RESEARCH' | 'STUDENT_INNOVATION';

export interface ResearchInnovationItem {
  id: string;
  code: string;
  category: ResearchInnovationCategory;
  category_label: string;
  title: string;
  authors: string[];
  advisor_name: string;
  department_major: string;
  academic_year: string;
  award_highlight: string;
  abstract_text: string;
  file_name: string;
  file_size_label: string;
  view_count: number;
  download_count: number;
  published_at: string;
}

export type AlumniEmploymentStatus =
  | 'EMPLOYED_IN_FIELD'
  | 'EMPLOYED_OTHER'
  | 'HIGHER_EDUCATION'
  | 'ENTREPRENEUR'
  | 'SEEKING_JOB';

export interface AlumniRecord {
  id: string;
  student_code: string;
  full_name: string;
  graduation_year: string;
  graduated_level: 'ปวช.' | 'ปวส.';
  major_name: string;
  employment_status: AlumniEmploymentStatus;
  employment_status_label: string;
  company_or_university: string;
  job_position: string;
  province: string;
  monthly_income: number;
  phone: string;
  email: string;
  updated_at: string;
}

export type DormCheckStatus = 'IN_DORM' | 'CHECKED_OUT_HOME' | 'LATE_RETURN' | 'ABSENT_CURFEW';

export interface DormResidentRecord {
  id: string;
  building_name: string;
  room_number: string;
  bed_no: string;
  student_code: string;
  student_name: string;
  study_level: string;
  major_name: string;
  parent_phone: string;
  current_status: DormCheckStatus;
  last_check_in_at: string | null;
  last_check_out_at: string | null;
  curfew_note: string;
  updated_by: string;
}

export interface DormCheckLog {
  id: string;
  resident_id: string;
  room_number: string;
  student_code: string;
  student_name: string;
  action_type: 'CHECK_IN' | 'CHECK_OUT_HOME' | 'NIGHT_ROLL_CALL_IN' | 'CURFEW_VIOLATION';
  action_label: string;
  recorded_at: string;
  recorded_by_name: string;
  note: string;
}

export interface ResearchAlumniDormState {
  research_items: ResearchInnovationItem[];
  alumni_records: AlumniRecord[];
  dorm_residents: DormResidentRecord[];
  dorm_logs: DormCheckLog[];
}

const KEY_RESEARCH_ALUMNI_DORM_STATE = 'trct_research_alumni_dorm_v1';

function getEmploymentStatusLabel(st: AlumniEmploymentStatus): string {
  switch (st) {
    case 'EMPLOYED_IN_FIELD':
      return 'มีงานทำตรงสาขาที่สำเร็จการศึกษา';
    case 'EMPLOYED_OTHER':
      return 'มีงานทำนอกสาขา';
    case 'HIGHER_EDUCATION':
      return 'ศึกษาต่อระดับอุดมศึกษา (ปริญญาตรี/ปวส.)';
    case 'ENTREPRENEUR':
      return 'ประกอบธุรกิจส่วนตัว / อาชีพอิสระ';
    default:
      return 'อยู่ระหว่างหางานทำ';
  }
}

function buildInitialResearchAlumniDormState(): ResearchAlumniDormState {
  return {
    research_items: [
      {
        id: 'res-001',
        code: 'INV-2569-001',
        category: 'STUDENT_INNOVATION',
        category_label: 'สิ่งประดิษฐ์คนรุ่นใหม่ (นักศึกษา)',
        title: 'ระบบคัดแยกคุณภาพทุเรียนหมอนทองระยองอัจฉริยะด้วยเซนเซอร์วัดคลื่นเสียงร่วมกับ IoT',
        authors: ['นายธนภัทร สายชล (ปวช.2)', 'นายกิตติพงศ์ ไฟฟ้ากำลัง (ปวส.1)'],
        advisor_name: 'อ.วิชัย เทคโนโลยี',
        department_major: 'เทคโนโลยีสารสนเทศ & ช่างไฟฟ้ากำลัง',
        academic_year: '2569',
        award_highlight: 'รางวัลชนะเลิศเหรียญทอง สิ่งประดิษฐ์คนรุ่นใหม่ระดับจังหวัดระยอง',
        abstract_text:
          'โครงงานสิ่งประดิษฐ์ชุดเครื่องมือวัดความสุกของทุเรียนหมอนทองโดยไม่ทำลายเปลือก ใช้ไมโครคอนโทรลเลอร์ประมวลผลความถี่เสียงเคาะและส่งค่าความสุกขึ้นแดชบอร์ดคลาวด์สำหรับเกษตรกรชาวสวนระยอง',
        file_name: 'รายงานฉบับสมบูรณ์_เครื่องคัดแยกทุเรียนอัจฉริยะ_IoT.pdf',
        file_size_label: '4.6 MB',
        view_count: 342,
        download_count: 128,
        published_at: '2026-11-10T09:00:00.000Z'
      },
      {
        id: 'res-002',
        code: 'RES-2569-002',
        category: 'TEACHER_RESEARCH',
        category_label: 'งานวิจัยในชั้นเรียนและนวัตกรรมการสอน (ครูผู้สอน)',
        title: 'การพัฒนาชุดฝึกปฏิบัติการแขนกลอุตสาหกรรมจำลองร่วมกับเทคโนโลยี Digital Twin สำหรับนักศึกษาระดับ ปวส.',
        authors: ['อ.ธีรพงษ์ ช่างกลโรงงาน', 'อ.วิชัย เทคโนโลยี'],
        advisor_name: 'ฝ่ายวิจัยและพัฒนาสื่อการเรียนการสอน',
        department_major: 'สาขาวิชาช่างกลโรงงาน / เมคคาทรอนิกส์',
        academic_year: '2569',
        award_highlight: 'ตีพิมพ์ในวารสารวิชาการอาชีวศึกษาภาคตะวันออก (EEC Vocational Journal)',
        abstract_text:
          'การวิจัยเชิงทดลองเพื่อเปรียบเทียบผลสัมฤทธิ์ทางการเรียนและทักษะการเขียนโปรแกรมควบคุม PLC แขนกลอุตสาหกรรม พบว่าผู้เรียนมีทักษะปฏิบัติสูงขึ้นร้อยละ 28.4 หลังใช้ชุดฝึก Digital Twin',
        file_name: 'วิจัยชั้นเรียน_ชุดฝึกแขนกล_Digital_Twin_2569.pdf',
        file_size_label: '3.2 MB',
        view_count: 215,
        download_count: 94,
        published_at: '2026-11-02T10:30:00.000Z'
      },
      {
        id: 'res-003',
        code: 'INV-2569-003',
        category: 'STUDENT_INNOVATION',
        category_label: 'สิ่งประดิษฐ์คนรุ่นใหม่ (นักศึกษา)',
        title: 'รถเข็นผู้ป่วยไฟฟ้าอัจฉริยะสั่งการด้วยท่าทางศีรษะและระบบแจ้งเตือนฉุกเฉิน GPS',
        authors: ['นายภูวดล ช่างกล (ปวช.2)', 'นายศุภณัฐ เมคคาทรอนิกส์ (ปวส.2)'],
        advisor_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
        department_major: 'สาขาวิชาช่างยนต์ & เมคคาทรอนิกส์',
        academic_year: '2569',
        award_highlight: 'รางวัลรองชนะเลิศอันดับ 1 นวัตกรรมสิ่งประดิษฐ์เพื่อสังคมและชุมชน',
        abstract_text:
          'ออกแบบระบบควบคุมทิศทางรถเข็นไฟฟ้าสำหรับผู้สูงอายุและผู้พิการทางแขน พร้อมโมดูลตรวจจับการเอียงล้มและส่งพิกัดฉุกเฉินไปยัง LINE ผู้ดูแลทันที',
        file_name: 'เอกสารสิ่งประดิษฐ์_รถเข็นไฟฟ้าอัจฉริยะ_GPS.pdf',
        file_size_label: '5.1 MB',
        view_count: 289,
        download_count: 112,
        published_at: '2026-11-15T14:00:00.000Z'
      },
      {
        id: 'res-004',
        code: 'RES-2569-004',
        category: 'TEACHER_RESEARCH',
        category_label: 'งานวิจัยในชั้นเรียนและนวัตกรรมการสอน (ครูผู้สอน)',
        title: 'การประยุกต์ใช้บอร์ดเกมจำลองงบการเงินดิจิทัลเพื่อยกระดับผลสัมฤทธิ์รายวิชาการบัญชีต้นทุน',
        authors: ['อ.ศิริพร การบัญชี'],
        advisor_name: 'กลุ่มงานวิชาการและประกันคุณภาพ',
        department_major: 'สาขาวิชาการบัญชี',
        academic_year: '2569',
        award_highlight: 'รางวัลสื่อการสอนสร้างสรรค์ดีเด่น ประจำปีการศึกษา 2569',
        abstract_text:
          'พัฒนานวัตกรรมบอร์ดเกมจำลองต้นทุนโรงงานอุตสาหกรรมในเขต EEC ช่วยให้นักศึกษาเข้าใจการคำนวณต้นทุนการผลิตและจุดคุ้มทุนได้อย่างแม่นยำ',
        file_name: 'งานวิจัย_บอร์ดเกมจำลองงบการเงิน_การบัญชีต้นทุน.pdf',
        file_size_label: '2.8 MB',
        view_count: 178,
        download_count: 76,
        published_at: '2026-10-28T11:00:00.000Z'
      }
    ],
    alumni_records: [
      {
        id: 'alm-001',
        student_code: '6430101001',
        full_name: 'นายพีรพัฒน์ เจริญผล',
        graduation_year: '2568',
        graduated_level: 'ปวส.',
        major_name: 'ช่างไฟฟ้ากำลัง',
        employment_status: 'EMPLOYED_IN_FIELD',
        employment_status_label: 'มีงานทำตรงสาขาที่สำเร็จการศึกษา',
        company_or_university: 'บริษัท พีทีที โกลบอล เคมิคอล จำกัด (มหาชน) นิคมฯ มาบตาพุด',
        job_position: 'ช่างเทคนิคซ่อมบำรุงระบบไฟฟ้า (Electrical Technician)',
        province: 'ระยอง',
        monthly_income: 24500,
        phone: '081-909-1122',
        email: 'peeraphat.alm@trct.ac.th',
        updated_at: '2026-11-10T09:00:00.000Z'
      },
      {
        id: 'alm-002',
        student_code: '6430201004',
        full_name: 'นางสาวชลธิชา วงศ์สวัสดิ์',
        graduation_year: '2568',
        graduated_level: 'ปวส.',
        major_name: 'การบัญชี',
        employment_status: 'EMPLOYED_IN_FIELD',
        employment_status_label: 'มีงานทำตรงสาขาที่สำเร็จการศึกษา',
        company_or_university: 'บริษัท เอสซีจี เคมิคอลส์ จำกัด (มหาชน) จ.ระยอง',
        job_position: 'เจ้าหน้าที่บัญชีต้นทุนและภาษีอากร',
        province: 'ระยอง',
        monthly_income: 21000,
        phone: '089-334-2211',
        email: 'chonticha.alm@trct.ac.th',
        updated_at: '2026-11-12T10:00:00.000Z'
      },
      {
        id: 'alm-003',
        student_code: '6520101009',
        full_name: 'นายอภิสิทธิ์ โค้ดดิ้งไทย',
        graduation_year: '2568',
        graduated_level: 'ปวช.',
        major_name: 'เทคโนโลยีสารสนเทศ',
        employment_status: 'HIGHER_EDUCATION',
        employment_status_label: 'ศึกษาต่อระดับอุดมศึกษา (ปริญญาตรี/ปวส.)',
        company_or_university: 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ วิทยาเขตระยอง',
        job_position: 'นักศึกษาคณะวิศวกรรมศาสตร์และเทคโนโลยี',
        province: 'ระยอง',
        monthly_income: 0,
        phone: '086-554-7788',
        email: 'apisit.alm@trct.ac.th',
        updated_at: '2026-11-14T11:30:00.000Z'
      },
      {
        id: 'alm-004',
        student_code: '6430102015',
        full_name: 'นายอนุชา ออโต้เซอร์วิส',
        graduation_year: '2567',
        graduated_level: 'ปวส.',
        major_name: 'ช่างยนต์',
        employment_status: 'ENTREPRENEUR',
        employment_status_label: 'ประกอบธุรกิจส่วนตัว / อาชีพอิสระ',
        company_or_university: 'อู่ระยองอีวี แอนด์ ไฮบริด เซอร์วิส (ธุรกิจส่วนตัว)',
        job_position: 'เจ้าของกิจการศูนย์ซ่อมบำรุงรถยนต์ไฟฟ้าและไฮบริด',
        province: 'ระยอง',
        monthly_income: 45000,
        phone: '082-887-6655',
        email: 'anucha.ev@trct.ac.th',
        updated_at: '2026-11-18T14:20:00.000Z'
      }
    ],
    dorm_residents: [
      {
        id: 'dorm-res-001',
        building_name: 'หอพักนักศึกษาชาย อาคารตากสิน 1',
        room_number: 'M-201',
        bed_no: 'A',
        student_code: '6720101001',
        student_name: 'นายธนภัทร สายชล',
        study_level: 'ปวช.2',
        major_name: 'เทคโนโลยีสารสนเทศ',
        parent_phone: '081-234-5678',
        current_status: 'IN_DORM',
        last_check_in_at: '2026-11-22T17:40:00.000Z',
        last_check_out_at: '2026-11-22T07:35:00.000Z',
        curfew_note: 'เช็คชื่อเข้าหอพักตามเวลาปกติ (ก่อน 20:30 น.)',
        updated_by: 'อ.นภัสสร วินัยเด่น (ครูหอพัก)'
      },
      {
        id: 'dorm-res-002',
        building_name: 'หอพักนักศึกษาชาย อาคารตากสิน 1',
        room_number: 'M-201',
        bed_no: 'B',
        student_code: '6720102005',
        student_name: 'นายภูวดล ช่างกล',
        study_level: 'ปวช.2',
        major_name: 'ช่างยนต์',
        parent_phone: '086-778-9900',
        current_status: 'LATE_RETURN',
        last_check_in_at: '2026-11-22T21:15:00.000Z',
        last_check_out_at: '2026-11-22T07:45:00.000Z',
        curfew_note: 'เข้าหอพักหลังเวลาเคอร์ฟิว 20:30 น. (แจ้งซ้อมสิ่งประดิษฐ์ที่แผนกช่างยนต์)',
        updated_by: 'อ.นภัสสร วินัยเด่น (ครูหอพัก)'
      },
      {
        id: 'dorm-res-003',
        building_name: 'หอพักนักศึกษาหญิง อาคารตากสิน 2',
        room_number: 'F-304',
        bed_no: 'A',
        student_code: '6720101002',
        student_name: 'นางสาวกมลชนก รักเรียน',
        study_level: 'ปวช.2',
        major_name: 'เทคโนโลยีสารสนเทศ',
        parent_phone: '089-456-7890',
        current_status: 'IN_DORM',
        last_check_in_at: '2026-11-22T18:10:00.000Z',
        last_check_out_at: '2026-11-22T07:30:00.000Z',
        curfew_note: 'เช็คชื่อเข้าหอพักเรียบร้อย',
        updated_by: 'อ.นภัสสร วินัยเด่น (ครูหอพัก)'
      },
      {
        id: 'dorm-res-004',
        building_name: 'หอพักนักศึกษาหญิง อาคารตากสิน 2',
        room_number: 'F-304',
        bed_no: 'B',
        student_code: '6630201012',
        student_name: 'นางสาวพิมพ์ชนก การบัญชี',
        study_level: 'ปวส.1',
        major_name: 'การบัญชี',
        parent_phone: '084-112-3344',
        current_status: 'CHECKED_OUT_HOME',
        last_check_in_at: '2026-11-20T18:00:00.000Z',
        last_check_out_at: '2026-11-21T16:30:00.000Z',
        curfew_note: 'ขออนุญาตลากลับบ้านเสาร์-อาทิตย์ (ผู้ปกครองยืนยันรับทราบแล้ว)',
        updated_by: 'อ.นภัสสร วินัยเด่น (ครูหอพัก)'
      }
    ],
    dorm_logs: [
      {
        id: 'dlog-001',
        resident_id: 'dorm-res-001',
        room_number: 'M-201',
        student_code: '6720101001',
        student_name: 'นายธนภัทร สายชล',
        action_type: 'NIGHT_ROLL_CALL_IN',
        action_label: 'สแกนเช็คชื่อเข้าหอพักรอบค่ำ',
        recorded_at: '2026-11-22T17:40:00.000Z',
        recorded_by_name: 'อ.นภัสสร วินัยเด่น',
        note: 'เข้าหอพักปกติ'
      },
      {
        id: 'dlog-002',
        resident_id: 'dorm-res-002',
        room_number: 'M-201',
        student_code: '6720102005',
        student_name: 'นายภูวดล ช่างกล',
        action_type: 'CURFEW_VIOLATION',
        action_label: 'เข้าหอพักล่าช้ากว่าเวลา 20:30 น.',
        recorded_at: '2026-11-22T21:15:00.000Z',
        recorded_by_name: 'อ.นภัสสร วินัยเด่น',
        note: 'ทำโครงงานสิ่งประดิษฐ์ที่แผนกวิชาช่างยนต์ มีครูที่ปรึกษารับรอง'
      },
      {
        id: 'dlog-003',
        resident_id: 'dorm-res-004',
        room_number: 'F-304',
        student_code: '6630201012',
        student_name: 'นางสาวพิมพ์ชนก การบัญชี',
        action_type: 'CHECK_OUT_HOME',
        action_label: 'เช็คเอาท์ลากลับบ้านผู้ปกครอง',
        recorded_at: '2026-11-21T16:30:00.000Z',
        recorded_by_name: 'อ.นภัสสร วินัยเด่น',
        note: 'ผู้ปกครองมารับกลับบ้านช่วงสุดสัปดาห์'
      }
    ]
  };
}

async function getResearchAlumniDormState(): Promise<ResearchAlumniDormState> {
  const saved = await dbGetSetting<ResearchAlumniDormState | null>(
    KEY_RESEARCH_ALUMNI_DORM_STATE,
    null
  );
  if (saved && Array.isArray(saved.research_items) && saved.research_items.length > 0) {
    return saved;
  }
  const initial = buildInitialResearchAlumniDormState();
  await dbSetSetting(KEY_RESEARCH_ALUMNI_DORM_STATE, initial);
  return initial;
}

async function saveResearchAlumniDormState(
  state: ResearchAlumniDormState
): Promise<ResearchAlumniDormState> {
  await dbSetSetting(KEY_RESEARCH_ALUMNI_DORM_STATE, state);
  return state;
}

// ============================================================================
// Router Factory
// ============================================================================
export function createSarabanFinanceResearchRouter(
  deps: SarabanFinanceResearchRouterDeps
): Router {
  const router = Router();

  // --------------------------------------------------------------------------
  // 1. E-SARABAN & AUDIT TRAIL ENDPOINTS
  // --------------------------------------------------------------------------
  router.get('/e-saraban/state', async (_req: Request, res: Response) => {
    try {
      const state = await getSarabanState();
      // Sort pinned first, then by received_date/created_at desc
      const sortedDocs = [...state.documents].sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
      res.json({
        success: true,
        data: {
          ...state,
          documents: sortedDocs
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบสารบรรณอิเล็กทรอนิกส์ได้'
      });
    }
  });

  // Register Inbound / Outbound / Internal Document
  router.post('/e-saraban/documents', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      const state = await getSarabanState();
      const now = new Date().toISOString();

      const docType = (req.body?.doc_type || 'INBOUND') as SarabanDocType;
      const urgency = (req.body?.urgency || 'NORMAL') as SarabanUrgencyLevel;
      const subject = String(req.body?.subject || '').trim();
      if (!subject) {
        res.status(400).json({ success: false, error: 'กรุณาระบุเรื่องหนังสือราชการ' });
        return;
      }

      const seq = String(state.documents.length + 421).padStart(4, '0');
      const prefix = docType === 'OUTBOUND' ? 'ส่งที่' : docType === 'INTERNAL_MEMO' ? 'บันทึกที่' : 'รับที่';
      const regNumber = String(req.body?.reg_number || `${prefix} ${seq}/2569`).trim();
      const bookNumber = String(req.body?.book_number || `รย 51009/ว ${seq}`).trim();
      const fromAgency = String(req.body?.from_agency || 'สำนักการศึกษา อบจ.ระยอง').trim();
      const toRecipient = String(
        req.body?.to_recipient || 'ผู้อำนวยการวิทยาลัยฯ และบุคลากรทุกกลุ่มงาน'
      ).trim();
      const issuedDate = String(req.body?.issued_date || now.slice(0, 10));
      const receivedDate = String(req.body?.received_date || now.slice(0, 10));
      const isCentralCircular = Boolean(req.body?.is_central_circular);
      const isPinned = Boolean(req.body?.is_pinned);
      const summaryNote = String(req.body?.summary_note || '').trim();

      const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
      const attachments: SarabanAttachment[] =
        rawAttachments.length > 0
          ? rawAttachments.map((att: Record<string, unknown>, idx: number) => ({
              id: `att-${Date.now()}-${idx}`,
              file_name: String(att.file_name || 'เอกสารแนบราชการ.pdf'),
              file_type: String(att.file_name || '').toLowerCase().endsWith('.zip') ? 'ZIP' : 'PDF',
              file_size_label: String(att.file_size_label || '1.5 MB'),
              data_url: typeof att.data_url === 'string' ? att.data_url : null
            }))
          : [
              {
                id: `att-${Date.now()}-0`,
                file_name: `${subject.slice(0, 32).replace(/\s+/g, '_')}.pdf`,
                file_type: 'PDF',
                file_size_label: '1.8 MB',
                data_url: null
              }
            ];

      const creatorName = user?.full_name || 'นางสาวสุดารัตน์ งานสารบรรณ';
      const readReceipts: SarabanReadReceipt[] = state.staff_directory.map((stf) => {
        const isCreator =
          stf.full_name === creatorName || (user && stf.staff_id === user.id);
        return {
          staff_id: stf.staff_id,
          staff_code: stf.staff_code,
          full_name: stf.full_name,
          position_title: stf.position_title,
          department_name: stf.department_name,
          has_read: Boolean(isCreator),
          read_at: isCreator ? now : null,
          acknowledged_note: isCreator ? 'ผู้ลงทะเบียนรับ-ส่งหนังสือราชการ' : ''
        };
      });

      const newDoc: SarabanDocument = {
        id: `srb-doc-${Date.now()}`,
        reg_number: regNumber,
        book_number: bookNumber,
        doc_type: docType,
        urgency,
        urgency_label: getUrgencyLabel(urgency),
        subject,
        from_agency: fromAgency,
        to_recipient: toRecipient,
        issued_date: issuedDate,
        received_date: receivedDate,
        is_central_circular: isCentralCircular,
        is_pinned: isPinned,
        pinned_at: isPinned ? now : null,
        pinned_by_name: isPinned ? creatorName : null,
        summary_note: summaryNote || subject,
        attachments,
        read_receipts: readReceipts,
        created_by_id: user?.id || 'stf-004',
        created_by_name: creatorName,
        created_at: now,
        updated_at: now
      };

      state.documents.unshift(newDoc);
      await saveSarabanState(state);

      if (isCentralCircular) {
        await deps.addNotification({
          id: `ntf-srb-${Date.now()}`,
          recipient_user_id: 'ALL',
          title: `[หนังสือกองกลาง - ${newDoc.urgency_label}] ${newDoc.book_number}`,
          message: `เวียนแจ้งบุคลากรทุกคนอัตโนมัติ: ${newDoc.subject} (จาก: ${newDoc.from_agency})`,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: now
        });
      }

      res.status(201).json({
        success: true,
        message: isCentralCircular
          ? `ลงทะเบียน "${newDoc.reg_number}" และเวียนแจ้งหนังสือกองกลางถึงบุคลากรทุกคน (${readReceipts.length} ท่าน) อัตโนมัติแล้ว`
          : `ลงทะเบียนหนังสือราชการ "${newDoc.reg_number}" สำเร็จ`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ลงทะเบียนหนังสือราชการไม่สำเร็จ'
      });
    }
  });

  // Toggle Pin important document to top of inbox
  router.patch('/e-saraban/documents/:id/pin', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      const state = await getSarabanState();
      const doc = state.documents.find((d) => d.id === req.params.id);
      if (!doc) {
        res.status(404).json({ success: false, error: 'ไม่พบหนังสือราชการที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      doc.is_pinned = !doc.is_pinned;
      doc.pinned_at = doc.is_pinned ? now : null;
      doc.pinned_by_name = doc.is_pinned ? user?.full_name || 'เจ้าหน้าที่สารบรรณ' : null;
      doc.updated_at = now;

      await saveSarabanState(state);
      const sortedDocs = [...state.documents].sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      res.json({
        success: true,
        message: doc.is_pinned
          ? `ปักหมุดหนังสือสำคัญ "${doc.book_number}" ไว้บนสุดของกล่องรับหนังสือแล้ว`
          : `ยกเลิกการปักหมุดหนังสือ "${doc.book_number}" แล้ว`,
        data: {
          ...state,
          documents: sortedDocs
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะปักหมุดหนังสือได้'
      });
    }
  });

  // Mark document as read by staff member (records real timestamp)
  router.post('/e-saraban/documents/:id/read', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      const state = await getSarabanState();
      const doc = state.documents.find((d) => d.id === req.params.id);
      if (!doc) {
        res.status(404).json({ success: false, error: 'ไม่พบหนังสือราชการที่ระบุ' });
        return;
      }

      const targetStaffId = String(req.body?.staff_id || '').trim();
      const targetStaffName = String(
        req.body?.full_name || user?.full_name || 'นางสาวประภารัตน์ พันธุ์พาณิชย์'
      ).trim();
      const now = new Date().toISOString();

      let matched = doc.read_receipts.find(
        (r) =>
          (targetStaffId && r.staff_id === targetStaffId) ||
          r.full_name === targetStaffName
      );

      if (!matched) {
        matched = {
          staff_id: targetStaffId || `stf-${Date.now()}`,
          staff_code: user?.username || 'TRCT-STF',
          full_name: targetStaffName,
          position_title: user?.position_title || 'บุคลากรวิทยาลัยฯ',
          department_name: 'บุคลากรส่วนกลาง',
          has_read: true,
          read_at: now,
          acknowledged_note: 'เปิดอ่านและลงเวลาจริงในระบบ E-Saraban'
        };
        doc.read_receipts.push(matched);
      } else {
        matched.has_read = true;
        matched.read_at = now;
        matched.acknowledged_note =
          String(req.body?.note || '').trim() || 'เปิดอ่านและรับทราบหนังสือราชการแล้ว';
      }

      doc.updated_at = now;
      await saveSarabanState(state);

      res.json({
        success: true,
        message: `บันทึกเวลาเปิดอ่านจริงของ "${matched.full_name}" เมื่อ ${new Date(now).toLocaleString('th-TH')} สำเร็จ`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกสถานะการเปิดอ่านได้'
      });
    }
  });

  // --------------------------------------------------------------------------
  // 2. FEE & BILLING MANAGEMENT ENDPOINTS
  // --------------------------------------------------------------------------
  router.get('/fee-billing/state', async (_req: Request, res: Response) => {
    try {
      const state = await getFeeBillingState();
      res.json({ success: true, data: state });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบการเงินและค่าลงทะเบียนได้'
      });
    }
  });

  // Create or update semester fee structure
  router.post('/fee-billing/structures', async (req: Request, res: Response) => {
    try {
      const state = await getFeeBillingState();
      const now = new Date().toISOString();

      const semester = String(req.body?.semester || '2/2569').trim();
      const studyLevel = (req.body?.study_level === 'ปวส.' ? 'ปวส.' : 'ปวช.') as 'ปวช.' | 'ปวส.';
      const majorGroup = String(req.body?.major_group || 'ทุกสาขาวิชา').trim();
      const title = String(req.body?.title || '').trim();
      if (!title) {
        res.status(400).json({ success: false, error: 'กรุณาระบุชื่อรายการค่าลงทะเบียน/ค่าบำรุงการศึกษา' });
        return;
      }

      const tuitionFee = Math.max(0, Number(req.body?.tuition_fee || 0));
      const maintenanceFee = Math.max(0, Number(req.body?.maintenance_fee || 0));
      const labPracticeFee = Math.max(0, Number(req.body?.lab_practice_fee || 0));
      const insuranceWelfareFee = Math.max(0, Number(req.body?.insurance_welfare_fee || 0));
      const totalAmount = tuitionFee + maintenanceFee + labPracticeFee + insuranceWelfareFee;
      const dueDate = String(req.body?.due_date || '2026-11-30');

      const newItem: FeeStructureItem = {
        id: `fee-str-${Date.now()}`,
        semester,
        study_level: studyLevel,
        major_group: majorGroup,
        title,
        tuition_fee: tuitionFee,
        maintenance_fee: maintenanceFee,
        lab_practice_fee: labPracticeFee,
        insurance_welfare_fee: insuranceWelfareFee,
        total_amount: totalAmount,
        due_date: dueDate,
        updated_at: now
      };

      state.fee_structures.unshift(newItem);
      await saveFeeBillingState(state);

      res.status(201).json({
        success: true,
        message: `บันทึกรายการค่าลงทะเบียน "${title}" (ยอดรวม ${totalAmount.toLocaleString()} บาท) สำเร็จ`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกรายการค่าลงทะเบียนได้'
      });
    }
  });

  // Record individual student payment status
  router.patch('/fee-billing/bills/:id/payment', async (req: Request, res: Response) => {
    try {
      const state = await getFeeBillingState();
      const bill = state.student_bills.find((b) => b.id === req.params.id);
      if (!bill) {
        res.status(404).json({ success: false, error: 'ไม่พบใบแจ้งค่าลงทะเบียนของนักเรียนที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      const amountPaid = Math.max(0, Math.min(bill.total_due, Number(req.body?.amount_paid ?? bill.total_due)));
      const balance = Math.max(0, bill.total_due - amountPaid);
      const status: BillingPaymentStatus =
        balance === 0 ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID_OVERDUE';

      bill.amount_paid = amountPaid;
      bill.balance_remaining = balance;
      bill.status = status;
      bill.payment_method = (req.body?.payment_method || 'KRUSTB_QR_PROMPTPAY') as StudentBillingRecord['payment_method'];
      bill.receipt_no =
        amountPaid > 0
          ? bill.receipt_no || `RCP-2569-${String(Math.floor(1000 + Math.random() * 9000))}`
          : null;
      bill.paid_at = amountPaid > 0 ? now : null;
      bill.remark =
        String(req.body?.remark || '').trim() ||
        (status === 'PAID'
          ? 'ชำระค่าลงทะเบียนครบถ้วนแล้ว'
          : status === 'PARTIAL'
            ? `ชำระบางส่วนแล้ว คงเหลือค้างชำระ ${balance.toLocaleString()} บาท`
            : 'ค้างชำระค่าลงทะเบียน');
      bill.updated_at = now;

      await saveFeeBillingState(state);
      res.json({
        success: true,
        message: `บันทึกสถานะการชำระเงินของ ${bill.student_name} (${status === 'PAID' ? 'ชำระครบแล้ว' : status === 'PARTIAL' ? 'ผ่อนชำระบางส่วน' : 'ค้างชำระ'}) สำเร็จ`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกสถานะการชำระเงินได้'
      });
    }
  });

  // Notify Advisors of Overdue Students
  router.post('/fee-billing/notify-advisors', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      const state = await getFeeBillingState();
      const now = new Date().toISOString();
      const targetAdvisorName = String(req.body?.advisor_name || 'ALL').trim();

      const overdueBills = state.student_bills.filter(
        (b) =>
          b.balance_remaining > 0 &&
          (targetAdvisorName === 'ALL' || b.advisor_name === targetAdvisorName)
      );

      if (overdueBills.length === 0) {
        res.status(400).json({
          success: false,
          error: 'ไม่พบรายชื่อนักเรียนค้างชำระสำหรับครูที่ปรึกษาที่เลือก'
        });
        return;
      }

      // Group by advisor
      const byAdvisor = new Map<string, StudentBillingRecord[]>();
      for (const b of overdueBills) {
        b.advisor_notified_count += 1;
        b.last_advisor_notified_at = now;
        const list = byAdvisor.get(b.advisor_name) || [];
        list.push(b);
        byAdvisor.set(b.advisor_name, list);
      }

      const senderName = user?.full_name || 'นางสาววรรณา การเงินคล่อง (หัวหน้างานการเงิน)';

      for (const [advName, list] of byAdvisor.entries()) {
        const totalOverdue = list.reduce((sum, item) => sum + item.balance_remaining, 0);
        const classrooms = Array.from(new Set(list.map((i) => i.classroom))).join(', ');
        const studentNames = list.map(
          (i) => `${i.student_name} (${i.student_code} - ค้าง ${i.balance_remaining.toLocaleString()} บ.)`
        );
        const msg = `แจ้งรายชื่อนักเรียนค้างชำระค่าลงทะเบียน ภาคเรียนที่ 2/2569 ถึง ${advName} (${classrooms}) จำนวน ${list.length} ราย ยอดค้างรวม ${totalOverdue.toLocaleString()} บาท`;

        state.advisor_alert_logs.unshift({
          id: `adv-alert-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          semester: '2/2569',
          advisor_name: advName,
          classroom: classrooms,
          overdue_students_count: list.length,
          total_overdue_amount: totalOverdue,
          student_names: studentNames,
          sent_by_name: senderName,
          sent_at: now,
          message: msg
        });

        await deps.addNotification({
          id: `ntf-fee-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          recipient_user_id: 'ALL',
          title: `แจ้งครูที่ปรึกษา (${advName}): นักเรียนค้างชำระค่าลงทะเบียน ${list.length} ราย`,
          message: msg,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: now
        });
      }

      await saveFeeBillingState(state);
      res.json({
        success: true,
        message: `ส่งรายชื่อนักเรียนค้างชำระจำนวน ${overdueBills.length} ราย แจ้งเตือนไปยังครูที่ปรึกษา (${byAdvisor.size} ท่าน) สำเร็จ`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถส่งแจ้งเตือนครูที่ปรึกษาได้'
      });
    }
  });

  // --------------------------------------------------------------------------
  // 3. RESEARCH, ALUMNI & DORMITORY ENDPOINTS
  // --------------------------------------------------------------------------
  router.get('/research-alumni-dorm/state', async (_req: Request, res: Response) => {
    try {
      const state = await getResearchAlumniDormState();
      res.json({ success: true, data: state });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลคลังงานวิจัย ศิษย์เก่า และหอพักได้'
      });
    }
  });

  // Add new Teacher Research or Student Innovation
  router.post('/research-alumni-dorm/research', async (req: Request, res: Response) => {
    try {
      const state = await getResearchAlumniDormState();
      const now = new Date().toISOString();

      const category = (
        req.body?.category === 'TEACHER_RESEARCH' ? 'TEACHER_RESEARCH' : 'STUDENT_INNOVATION'
      ) as ResearchInnovationCategory;
      const title = String(req.body?.title || '').trim();
      if (!title) {
        res.status(400).json({ success: false, error: 'กรุณาระบุชื่องานวิจัยหรือสิ่งประดิษฐ์' });
        return;
      }

      const authorsRaw = String(req.body?.authors || 'บุคลากรและนักศึกษา TRCT')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const newItem: ResearchInnovationItem = {
        id: `res-${Date.now()}`,
        code: `${category === 'TEACHER_RESEARCH' ? 'RES' : 'INV'}-2569-${String(state.research_items.length + 1).padStart(3, '0')}`,
        category,
        category_label:
          category === 'TEACHER_RESEARCH'
            ? 'งานวิจัยในชั้นเรียนและนวัตกรรมการสอน (ครูผู้สอน)'
            : 'สิ่งประดิษฐ์คนรุ่นใหม่ (นักศึกษา)',
        title,
        authors: authorsRaw,
        advisor_name: String(req.body?.advisor_name || 'ฝ่ายวิจัยและพัฒนานวัตกรรม').trim(),
        department_major: String(req.body?.department_major || 'เทคโนโลยีสารสนเทศ').trim(),
        academic_year: String(req.body?.academic_year || '2569').trim(),
        award_highlight: String(req.body?.award_highlight || 'ผลงานผ่านการคัดเลือกระดับสถานศึกษา').trim(),
        abstract_text: String(req.body?.abstract_text || title).trim(),
        file_name: String(req.body?.file_name || `${title.slice(0, 28).replace(/\s+/g, '_')}.pdf`),
        file_size_label: String(req.body?.file_size_label || '3.5 MB'),
        view_count: 1,
        download_count: 0,
        published_at: now
      };

      state.research_items.unshift(newItem);
      await saveResearchAlumniDormState(state);

      res.status(201).json({
        success: true,
        message: `เผยแพร่ผลงาน "${newItem.title}" เข้าสู่คลังงานวิจัยและสิ่งประดิษฐ์สำเร็จ`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลงานวิจัย/สิ่งประดิษฐ์ได้'
      });
    }
  });

  // Increment View or Download Counter on Research / Innovation Item
  router.post('/research-alumni-dorm/research/:id/metric', async (req: Request, res: Response) => {
    try {
      const state = await getResearchAlumniDormState();
      const item = state.research_items.find((r) => r.id === req.params.id);
      if (!item) {
        res.status(404).json({ success: false, error: 'ไม่พบผลงานวิจัยหรือสิ่งประดิษฐ์ที่ระบุ' });
        return;
      }

      const metricType = req.body?.metric === 'DOWNLOAD' ? 'DOWNLOAD' : 'VIEW';
      if (metricType === 'DOWNLOAD') {
        item.download_count += 1;
        item.view_count += 1;
      } else {
        item.view_count += 1;
      }

      await saveResearchAlumniDormState(state);
      res.json({
        success: true,
        message:
          metricType === 'DOWNLOAD'
            ? `ดาวน์โหลดเอกสาร "${item.file_name}" สำเร็จ (ยอดดาวน์โหลดสะสม ${item.download_count.toLocaleString()} ครั้ง)`
            : `เปิดอ่านบทคัดย่อ "${item.title}" (ยอดเข้าชมสะสม ${item.view_count.toLocaleString()} ครั้ง)`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถิติการเข้าชม/ดาวน์โหลดได้'
      });
    }
  });

  // Add or update Alumni record
  router.post('/research-alumni-dorm/alumni', async (req: Request, res: Response) => {
    try {
      const state = await getResearchAlumniDormState();
      const now = new Date().toISOString();

      const studentCode = String(req.body?.student_code || '').trim();
      const fullName = String(req.body?.full_name || '').trim();
      if (!studentCode || !fullName) {
        res.status(400).json({ success: false, error: 'กรุณาระบุรหัสประจำตัวและชื่อ-นามสกุลศิษย์เก่า' });
        return;
      }

      const empStatus = (req.body?.employment_status || 'EMPLOYED_IN_FIELD') as AlumniEmploymentStatus;
      const newAlumni: AlumniRecord = {
        id: `alm-${Date.now()}`,
        student_code: studentCode,
        full_name: fullName,
        graduation_year: String(req.body?.graduation_year || '2568').trim(),
        graduated_level: req.body?.graduated_level === 'ปวช.' ? 'ปวช.' : 'ปวส.',
        major_name: String(req.body?.major_name || 'เทคโนโลยีสารสนเทศ').trim(),
        employment_status: empStatus,
        employment_status_label: getEmploymentStatusLabel(empStatus),
        company_or_university: String(
          req.body?.company_or_university || 'สถานประกอบการในเขตพัฒนาพิเศษภาคตะวันออก (EEC)'
        ).trim(),
        job_position: String(req.body?.job_position || 'ช่างเทคนิคปฏิบัติการ').trim(),
        province: String(req.body?.province || 'ระยอง').trim(),
        monthly_income: Math.max(0, Number(req.body?.monthly_income || 0)),
        phone: String(req.body?.phone || '081-000-0000').trim(),
        email: String(req.body?.email || `${studentCode}@alumni.trct.ac.th`).trim(),
        updated_at: now
      };

      state.alumni_records.unshift(newAlumni);
      await saveResearchAlumniDormState(state);

      res.status(201).json({
        success: true,
        message: `บันทึกข้อมูลทะเบียนศิษย์เก่าและภาวะการมีงานทำของ "${fullName}" สำเร็จ`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลศิษย์เก่าได้'
      });
    }
  });

  // Record Dormitory Check-In / Check-Out
  router.post('/research-alumni-dorm/dormitory/check', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      const state = await getResearchAlumniDormState();
      const resident = state.dorm_residents.find((r) => r.id === req.body?.resident_id);
      if (!resident) {
        res.status(404).json({ success: false, error: 'ไม่พบข้อมูลนักศึกษาหอพักที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      const nextStatus = (req.body?.status || 'IN_DORM') as DormCheckStatus;
      const note = String(req.body?.note || '').trim();
      const officerName = user?.full_name || 'อ.นภัสสร วินัยเด่น (ครูหอพัก)';

      resident.current_status = nextStatus;
      if (nextStatus === 'IN_DORM' || nextStatus === 'LATE_RETURN') {
        resident.last_check_in_at = now;
      } else if (nextStatus === 'CHECKED_OUT_HOME') {
        resident.last_check_out_at = now;
      }
      resident.curfew_note =
        note ||
        (nextStatus === 'IN_DORM'
          ? 'เช็คชื่อเข้าหอพักเรียบร้อยตามเวลาปกติ'
          : nextStatus === 'CHECKED_OUT_HOME'
            ? 'เช็คเอาท์ลากลับบ้านผู้ปกครองรับทราบ'
            : nextStatus === 'LATE_RETURN'
              ? 'เข้าหอพักล่าช้าหลังเวลาเคอร์ฟิว 20:30 น.'
              : 'ขาดการเช็คชื่อเข้าหอพักรอบค่ำ');
      resident.updated_by = officerName;

      const actionLabel =
        nextStatus === 'IN_DORM'
          ? 'เช็คชื่อเข้าหอพักปกติ'
          : nextStatus === 'CHECKED_OUT_HOME'
            ? 'เช็คเอาท์ลากลับบ้านผู้ปกครอง'
            : nextStatus === 'LATE_RETURN'
              ? 'เข้าหอพักล่าช้าหลังเคอร์ฟิว'
              : 'ไม่พบตัวในหอพักรอบเช็คชื่อค่ำ (แจ้งผู้ปกครอง)';

      state.dorm_logs.unshift({
        id: `dlog-${Date.now()}`,
        resident_id: resident.id,
        room_number: resident.room_number,
        student_code: resident.student_code,
        student_name: resident.student_name,
        action_type:
          nextStatus === 'IN_DORM'
            ? 'CHECK_IN'
            : nextStatus === 'CHECKED_OUT_HOME'
              ? 'CHECK_OUT_HOME'
              : 'CURFEW_VIOLATION',
        action_label: actionLabel,
        recorded_at: now,
        recorded_by_name: officerName,
        note: resident.curfew_note
      });

      await saveResearchAlumniDormState(state);

      res.json({
        success: true,
        message: `บันทึกสถานะหอพักของ ${resident.student_name} (${resident.room_number}): ${actionLabel}`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการเช็คชื่อหอพักได้'
      });
    }
  });

  return router;
}
