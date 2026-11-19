/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: กลุ่มงานพัฒนานักเรียน นักศึกษา (Student Affairs Portal)
 * 1. ระบบยื่นขอทุนการศึกษา (Scholarship Portal) — คลังทุน 5 ประเภท + ใบสมัครออนไลน์ + ติดตามสถานะอนุมัติ
 * 2. ระบบรับสมัครนักศึกษาวิชาทหาร (รด.) — สมัครชั้นปี 1–3 / รายงานตัวเลื่อนชั้นปี + เอกสาร + ผลทดสอบสมรรถภาพร่างกาย
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface StudentAffairsRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

// ============================================================================
// 1. Scholarship Portal Types
// ============================================================================
export type ScholarshipCategory =
  | 'NEED_BASED'
  | 'ACADEMIC_EXCELLENCE'
  | 'SPECIAL_TALENT'
  | 'STUDENT_LOAN_SLF'
  | 'ENTERPRISE_SPONSOR';

export type ScholarshipAppStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'INTERVIEW_SCHEDULED'
  | 'APPROVED'
  | 'REJECTED';

export interface ScholarshipProgram {
  id: string;
  code: string;
  category: ScholarshipCategory;
  category_label: string;
  title: string;
  sponsor: string;
  amount_label: string;
  quota_total: number;
  quota_remaining: number;
  deadline_date: string;
  eligibility_criteria: string[];
  required_documents: string[];
  status: 'OPEN' | 'CLOSED';
  created_at: string;
}

export interface UploadedEvidenceFile {
  label: string;
  file_name: string;
  size_label: string;
  data_url?: string | null;
}

export interface ScholarshipApplication {
  id: string;
  app_code: string;
  scholarship_id: string;
  scholarship_title: string;
  scholarship_category: ScholarshipCategory;
  scholarship_category_label: string;
  student_code: string;
  student_name: string;
  study_level: string;
  major_name: string;
  gpa: string;
  phone: string;
  family_income_per_month: number;
  family_members_count: number;
  guardian_occupation: string;
  reason_statement: string;
  evidence_files: UploadedEvidenceFile[];
  status: ScholarshipAppStatus;
  reviewer_note?: string | null;
  submitted_by_user_id: string;
  submitted_at: string;
  updated_at: string;
}

// ============================================================================
// 2. ROTC (นักศึกษาวิชาทหาร รด.) Types
// ============================================================================
export type RotcRegistrationType =
  | 'YEAR_1_NEW'
  | 'YEAR_2_PROMOTE'
  | 'YEAR_3_PROMOTE';

export type RotcFitnessStatus =
  | 'PENDING_TEST'
  | 'PASSED'
  | 'FAILED'
  | 'EXEMPT_PROMOTED';

export interface RotcApplication {
  id: string;
  reg_code: string;
  registration_type: RotcRegistrationType;
  registration_type_label: string;
  student_code: string;
  full_name: string;
  citizen_id: string;
  birth_date: string;
  gender: 'ชาย' | 'หญิง';
  study_level: string;
  major_name: string;
  phone: string;
  guardian_phone: string;
  height_cm: number;
  weight_kg: number;
  chest_cm: number;
  uniform_shirt_size: string;
  uniform_pants_waist: string;
  boot_size_eu: string;
  id_card_doc?: UploadedEvidenceFile | null;
  house_reg_doc?: UploadedEvidenceFile | null;
  medical_cert_doc?: UploadedEvidenceFile | null;
  pushups_score?: number | null;
  situps_score?: number | null;
  run_800m_time?: string | null;
  fitness_status: RotcFitnessStatus;
  officer_note?: string | null;
  submitted_by_user_id: string;
  submitted_at: string;
  updated_at: string;
}

const KEY_SCHOLARSHIP_PROGRAMS = 'student_scholarships_catalog_v1';
const KEY_SCHOLARSHIP_APPS = 'student_scholarship_applications_v1';
const KEY_ROTC_APPS = 'student_rotc_applications_v1';

const SCHOLARSHIP_CATEGORY_LABELS: Record<ScholarshipCategory, string> = {
  NEED_BASED: 'ทุนขาดแคลนทุนทรัพย์',
  ACADEMIC_EXCELLENCE: 'ทุนเรียนดี',
  SPECIAL_TALENT: 'ทุนความสามารถพิเศษ',
  STUDENT_LOAN_SLF: 'ทุน กยศ.',
  ENTERPRISE_SPONSOR: 'ทุนจากสถานประกอบการ'
};

const ROTC_TYPE_LABELS: Record<RotcRegistrationType, string> = {
  YEAR_1_NEW: 'สมัครใหม่ ชั้นปีที่ 1',
  YEAR_2_PROMOTE: 'รายงานตัวเลื่อนชั้นปีที่ 2',
  YEAR_3_PROMOTE: 'รายงานตัวเลื่อนชั้นปีที่ 3'
};

const DEFAULT_SCHOLARSHIP_PROGRAMS: ScholarshipProgram[] = [
  {
    id: 'sch-need-01',
    code: 'SCH-2569-01',
    category: 'NEED_BASED',
    category_label: SCHOLARSHIP_CATEGORY_LABELS.NEED_BASED,
    title: 'ทุนช่วยเหลือผู้ขาดแคลนทุนทรัพย์ องค์การบริหารส่วนจังหวัดระยอง',
    sponsor: 'องค์การบริหารส่วนจังหวัดระยอง และกองทุนสวัสดิการวิทยาลัยฯ',
    amount_label: '5,000 บาท / ภาคเรียน (ทุนให้เปล่า)',
    quota_total: 40,
    quota_remaining: 18,
    deadline_date: '2026-12-15',
    eligibility_criteria: [
      'เป็นนักเรียน นักศึกษาระดับ ปวช. หรือ ปวส. ของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      'รายได้ครอบครัวรวมไม่เกิน 15,000 บาทต่อเดือน หรือประสบปัญหาด้านเศรษฐกิจ',
      'มีความประพฤติดี คะแนนความประพฤติไม่ต่ำกว่า 85 คะแนน และมีเวลาเรียนไม่น้อยกว่าร้อยละ 80'
    ],
    required_documents: [
      'สำเนาบัตรประจำตัวประชาชนและทะเบียนบ้านของนักศึกษา/ผู้ปกครอง',
      'หนังสือรับรองรายได้ครอบครัว หรือภาพถ่ายสภาพที่พักอาศัย',
      'ใบรายงานผลการเรียนภาคเรียนล่าสุด (ปพ.1 / รบ.1)'
    ],
    status: 'OPEN',
    created_at: '2026-11-01T08:00:00.000Z'
  },
  {
    id: 'sch-acad-02',
    code: 'SCH-2569-02',
    category: 'ACADEMIC_EXCELLENCE',
    category_label: SCHOLARSHIP_CATEGORY_LABELS.ACADEMIC_EXCELLENCE,
    title: 'ทุนส่งเสริมความเป็นเลิศทางวิชาการ (ทุนเรียนดี ประจำปีการศึกษา 2569)',
    sponsor: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    amount_label: '4,000 บาท + ยกเว้นค่าบำรุงการศึกษา',
    quota_total: 25,
    quota_remaining: 14,
    deadline_date: '2026-12-20',
    eligibility_criteria: [
      'มีผลการเรียนเฉลี่ยสะสม (GPAX) ตั้งแต่ 3.50 ขึ้นไป และไม่มีรายวิชาที่ติด 0, ร, มส',
      'ไม่เคยถูกลงโทษทางวินัยนักศึกษาตลอดระยะเวลาที่ศึกษา',
      'ผ่านการรับรองจากครูที่ปรึกษาและหัวหน้าสาขาวิชา'
    ],
    required_documents: [
      'ใบแสดงผลการเรียนเฉลี่ยสะสม (GPAX) จากงานทะเบียน',
      'สำเนาบัตรประจำตัวนักศึกษา',
      'หนังสือรับรองความประพฤติจากครูที่ปรึกษา'
    ],
    status: 'OPEN',
    created_at: '2026-11-02T08:00:00.000Z'
  },
  {
    id: 'sch-talent-03',
    code: 'SCH-2569-03',
    category: 'SPECIAL_TALENT',
    category_label: SCHOLARSHIP_CATEGORY_LABELS.SPECIAL_TALENT,
    title: 'ทุนความสามารถพิเศษด้านทักษะวิชาชีพ นวัตกรรมหุ่นยนต์ กีฬา และศิลปวัฒนธรรม',
    sponsor: 'สมาคมศิษย์เก่าและคณะกรรมการสถานศึกษาขั้นพื้นฐาน',
    amount_label: '6,000 บาท / ปีการศึกษา',
    quota_total: 15,
    quota_remaining: 9,
    deadline_date: '2026-12-25',
    eligibility_criteria: [
      'เป็นผู้ได้รับรางวัลการแข่งขันทักษะวิชาชีพ อวท. ระดับจังหวัด/ภาค/ชาติ หรือนักกีฬาตัวแทนจังหวัด',
      'มีผลการเรียนเฉลี่ยสะสมไม่ต่ำกว่า 2.50',
      'พร้อมร่วมเป็นตัวแทนสร้างชื่อเสียงให้วิทยาลัยฯ ในปีการศึกษาปัจจุบัน'
    ],
    required_documents: [
      'สำเนาเกียรติบัตร โล่รางวัล หรือแฟ้มสะสมผลงาน (Portfolio)',
      'หนังสือรับรองจากครูผู้ควบคุมทีมหรือหัวหน้างานกิจกรรม'
    ],
    status: 'OPEN',
    created_at: '2026-11-03T08:00:00.000Z'
  },
  {
    id: 'sch-slf-04',
    code: 'SCH-2569-04',
    category: 'STUDENT_LOAN_SLF',
    category_label: SCHOLARSHIP_CATEGORY_LABELS.STUDENT_LOAN_SLF,
    title: 'กองทุนเงินให้กู้ยืมเพื่อการศึกษา (กยศ.) ระดับ ปวช. และ ปวส. (ผู้กู้รายใหม่และรายเก่า)',
    sponsor: 'กองทุนเงินให้กู้ยืมเพื่อการศึกษา (กยศ.) กระทรวงการคลัง',
    amount_label: 'ค่าเล่าเรียนตามจริง + ค่าครองชีพ 2,400–3,000 บาท/เดือน',
    quota_total: 150,
    quota_remaining: 82,
    deadline_date: '2027-01-15',
    eligibility_criteria: [
      'ผู้กู้ยืมกลุ่มที่ 1 ขาดแคลนทุนทรัพย์ (รายได้ครอบครัวไม่เกิน 360,000 บาท/ปี) หรือกลุ่มที่ 2 สาขาขาดแคลน EEC',
      'มีชั่วโมงกิจกรรมจิตสาธารณะไม่น้อยกว่า 36 ชั่วโมงต่อปีการศึกษา',
      'ยืนยันคำขอกู้ผ่านแอปพลิเคชัน กยศ. Connect ควบคู่การส่งเอกสารกับงานแนะแนว'
    ],
    required_documents: [
      'แบบคำขอกู้ยืมเงิน กยศ. พร้อมหนังสือรับรองรายได้ (กยศ.102)',
      'สำเนาบัตรประชาชนและทะเบียนบ้านนักศึกษา บิดา มารดา',
      'บันทึกชั่วโมงจิตสาธารณะ (อย่างน้อย 36 ชม.)'
    ],
    status: 'OPEN',
    created_at: '2026-11-04T08:00:00.000Z'
  },
  {
    id: 'sch-ent-05',
    code: 'SCH-2569-05',
    category: 'ENTERPRISE_SPONSOR',
    category_label: SCHOLARSHIP_CATEGORY_LABELS.ENTERPRISE_SPONSOR,
    title: 'ทุนทวิภาคีและทุนความร่วมมือสถานประกอบการอุตสาหกรรม EEC จังหวัดระยอง',
    sponsor: 'เครือข่ายสถานประกอบการนิคมอุตสาหกรรมมาบตาพุดและปลวกแดง',
    amount_label: '12,000 บาท / ปีการศึกษา + เบี้ยเลี้ยงฝึกอาชีพ',
    quota_total: 30,
    quota_remaining: 16,
    deadline_date: '2026-12-30',
    eligibility_criteria: [
      'นักศึกษาระดับ ปวช.3 หรือ ปวส. สาขาช่างยนต์ ช่างกลโรงงาน ช่างไฟฟ้า อิเล็กทรอนิกส์ เชื่อมโลหะ และโลจิสติกส์',
      'ผลการเรียนเฉลี่ยสะสม (GPAX) ไม่ต่ำกว่า 2.75 และสุขภาพร่างกายแข็งแรง',
      'พร้อมเข้าฝึกอาชีพในสถานประกอบการเครือข่ายระบบทวิภาคี'
    ],
    required_documents: [
      'ใบสมัครทุนทวิภาคีพร้อมประวัติส่วนตัว (Resume)',
      'ใบรายงานผลการเรียนล่าสุด และหนังสือยินยอมจากผู้ปกครอง'
    ],
    status: 'OPEN',
    created_at: '2026-11-05T08:00:00.000Z'
  }
];

const DEFAULT_SCHOLARSHIP_APPS: ScholarshipApplication[] = [
  {
    id: 'schapp-01',
    app_code: 'APP-SCH-2569-001',
    scholarship_id: 'sch-need-01',
    scholarship_title: DEFAULT_SCHOLARSHIP_PROGRAMS[0].title,
    scholarship_category: 'NEED_BASED',
    scholarship_category_label: SCHOLARSHIP_CATEGORY_LABELS.NEED_BASED,
    student_code: '6720101001',
    student_name: 'นายสมชาย รักเรียน',
    study_level: 'ปวช. 1/1',
    major_name: 'สาขาวิชาช่างยนต์',
    gpa: '3.45',
    phone: '089-412-5501',
    family_income_per_month: 11500,
    family_members_count: 4,
    guardian_occupation: 'รับจ้างทั่วไป / เกษตรกรรม',
    reason_statement: 'ครอบครัวมีรายได้ไม่แน่นอนและมีน้องกำลังศึกษาอยู่อีก 1 คน ประสงค์ขอรับทุนเพื่อแบ่งเบาภาระค่าเดินทางและอุปกรณ์ฝึกปฏิบัติการช่างยนต์',
    evidence_files: [
      { label: 'หนังสือรับรองรายได้ครอบครัว', file_name: 'รับรองรายได้_6720101001.pdf', size_label: '420 KB' },
      { label: 'ใบรายงานผลการเรียนล่าสุด', file_name: 'ปพ1_6720101001.pdf', size_label: '310 KB' }
    ],
    status: 'UNDER_REVIEW',
    reviewer_note: 'เอกสารครบถ้วน ครูที่ปรึกษารับรองแล้ว รอคณะกรรมการพิจารณาทุนประชุมวันที่ 25 พ.ย. 2569',
    submitted_by_user_id: 'student-6720101001',
    submitted_at: '2026-11-12T09:15:00.000Z',
    updated_at: '2026-11-14T10:30:00.000Z'
  },
  {
    id: 'schapp-02',
    app_code: 'APP-SCH-2569-002',
    scholarship_id: 'sch-acad-02',
    scholarship_title: DEFAULT_SCHOLARSHIP_PROGRAMS[1].title,
    scholarship_category: 'ACADEMIC_EXCELLENCE',
    scholarship_category_label: SCHOLARSHIP_CATEGORY_LABELS.ACADEMIC_EXCELLENCE,
    student_code: '6720201008',
    student_name: 'นางสาวณัฐธิดา พากเพียร',
    study_level: 'ปวส. 1/1',
    major_name: 'สาขาวิชาการบัญชี',
    gpa: '3.92',
    phone: '092-774-1120',
    family_income_per_month: 18000,
    family_members_count: 3,
    guardian_occupation: 'ค้าขายรายย่อย',
    reason_statement: 'มีผลการเรียนเฉลี่ยสะสม 3.92 และร่วมกิจกรรมช่วยเหลืองานวิชาการของแผนกบัญชีอย่างต่อเนื่อง',
    evidence_files: [
      { label: 'ใบแสดงผลการเรียน GPAX', file_name: 'gpax_6720201008.pdf', size_label: '295 KB' }
    ],
    status: 'APPROVED',
    reviewer_note: 'อนุมัติทุนเรียนดี ประจำภาคเรียนที่ 2/2569 (ติดต่อรับทุนที่งานแนะแนวอาคารอำนวยการ)',
    submitted_by_user_id: 'student-6720201008',
    submitted_at: '2026-11-10T11:00:00.000Z',
    updated_at: '2026-11-15T14:20:00.000Z'
  },
  {
    id: 'schapp-03',
    app_code: 'APP-SCH-2569-003',
    scholarship_id: 'sch-ent-05',
    scholarship_title: DEFAULT_SCHOLARSHIP_PROGRAMS[4].title,
    scholarship_category: 'ENTERPRISE_SPONSOR',
    scholarship_category_label: SCHOLARSHIP_CATEGORY_LABELS.ENTERPRISE_SPONSOR,
    student_code: '6630104012',
    student_name: 'นายกิตติศักดิ์ ไฟฟ้าดี',
    study_level: 'ปวส. 2/1',
    major_name: 'สาขาวิชาช่างไฟฟ้ากำลัง',
    gpa: '3.38',
    phone: '084-652-8891',
    family_income_per_month: 16500,
    family_members_count: 4,
    guardian_occupation: 'พนักงานบริษัทเอกชน',
    reason_statement: 'สนใจฝึกอาชีพในระบบทวิภาคีด้านระบบควบคุมไฟฟ้าอุตสาหกรรมในนิคมมาบตาพุด',
    evidence_files: [
      { label: 'Resume และใบแสดงผลการเรียน', file_name: 'resume_6630104012.pdf', size_label: '610 KB' }
    ],
    status: 'INTERVIEW_SCHEDULED',
    reviewer_note: 'นัดสัมภาษณ์ร่วมกับตัวแทนสถานประกอบการ วันที่ 28 พ.ย. 2569 เวลา 10:00 น. ห้องประชุมตากสิน 2',
    submitted_by_user_id: 'student-6630104012',
    submitted_at: '2026-11-13T13:40:00.000Z',
    updated_at: '2026-11-16T09:00:00.000Z'
  }
];

const DEFAULT_ROTC_APPS: RotcApplication[] = [
  {
    id: 'rotc-01',
    reg_code: 'ROTC-2569-001',
    registration_type: 'YEAR_1_NEW',
    registration_type_label: ROTC_TYPE_LABELS.YEAR_1_NEW,
    student_code: '6720101001',
    full_name: 'นายสมชาย รักเรียน',
    citizen_id: '1219900123456',
    birth_date: '2009-05-14',
    gender: 'ชาย',
    study_level: 'ปวช. 1/1',
    major_name: 'สาขาวิชาช่างยนต์',
    phone: '089-412-5501',
    guardian_phone: '081-334-9902',
    height_cm: 172,
    weight_kg: 61,
    chest_cm: 86,
    uniform_shirt_size: 'L',
    uniform_pants_waist: '31',
    boot_size_eu: '42',
    id_card_doc: { label: 'สำเนาบัตรประชาชน', file_name: 'idcard_6720101001.pdf', size_label: '320 KB' },
    house_reg_doc: { label: 'สำเนาทะเบียนบ้าน', file_name: 'house_6720101001.pdf', size_label: '380 KB' },
    medical_cert_doc: { label: 'ใบรับรองแพทย์', file_name: 'medcert_6720101001.pdf', size_label: '410 KB' },
    pushups_score: 26,
    situps_score: 38,
    run_800m_time: '03:02',
    fitness_status: 'PASSED',
    officer_note: 'ผ่านเกณฑ์ทดสอบสมรรถภาพร่างกายทั้ง 3 สถานี ครบถ้วนสมบูรณ์ (รอรับชุดฝึก รด.)',
    submitted_by_user_id: 'student-6720101001',
    submitted_at: '2026-11-10T08:30:00.000Z',
    updated_at: '2026-11-15T15:10:00.000Z'
  },
  {
    id: 'rotc-02',
    reg_code: 'ROTC-2569-002',
    registration_type: 'YEAR_1_NEW',
    registration_type_label: ROTC_TYPE_LABELS.YEAR_1_NEW,
    student_code: '6720102005',
    full_name: 'นายปิยะวัฒน์ ก้าวหน้า',
    citizen_id: '1219900456789',
    birth_date: '2009-08-22',
    gender: 'ชาย',
    study_level: 'ปวช. 1/2',
    major_name: 'สาขาวิชาช่างกลโรงงาน',
    phone: '095-112-3344',
    guardian_phone: '081-775-2210',
    height_cm: 169,
    weight_kg: 58,
    chest_cm: 84,
    uniform_shirt_size: 'M',
    uniform_pants_waist: '30',
    boot_size_eu: '41',
    id_card_doc: { label: 'สำเนาบัตรประชาชน', file_name: 'idcard_6720102005.pdf', size_label: '280 KB' },
    house_reg_doc: { label: 'สำเนาทะเบียนบ้าน', file_name: 'house_6720102005.pdf', size_label: '350 KB' },
    medical_cert_doc: { label: 'ใบรับรองแพทย์', file_name: 'medcert_6720102005.pdf', size_label: '390 KB' },
    pushups_score: null,
    situps_score: null,
    run_800m_time: null,
    fitness_status: 'PENDING_TEST',
    officer_note: 'เอกสารครบถ้วน กำหนดสอบสมรรถภาพร่างกาย ณ สนามกีฬาวิทยาลัยฯ วันที่ 29 พ.ย. 2569',
    submitted_by_user_id: 'student-6720102005',
    submitted_at: '2026-11-14T10:00:00.000Z',
    updated_at: '2026-11-14T10:00:00.000Z'
  },
  {
    id: 'rotc-03',
    reg_code: 'ROTC-2569-003',
    registration_type: 'YEAR_2_PROMOTE',
    registration_type_label: ROTC_TYPE_LABELS.YEAR_2_PROMOTE,
    student_code: '6620103014',
    full_name: 'นายวรพล อุตสาหะ',
    citizen_id: '1219900778899',
    birth_date: '2008-03-19',
    gender: 'ชาย',
    study_level: 'ปวช. 2/1',
    major_name: 'สาขาวิชาช่างไฟฟ้ากำลัง',
    phone: '088-551-9023',
    guardian_phone: '089-662-4411',
    height_cm: 175,
    weight_kg: 66,
    chest_cm: 89,
    uniform_shirt_size: 'L',
    uniform_pants_waist: '32',
    boot_size_eu: '43',
    id_card_doc: { label: 'สำเนาบัตรประชาชน', file_name: 'idcard_6620103014.pdf', size_label: '310 KB' },
    house_reg_doc: { label: 'สำเนาทะเบียนบ้าน', file_name: 'house_6620103014.pdf', size_label: '330 KB' },
    medical_cert_doc: { label: 'ใบรับรองแพทย์', file_name: 'medcert_6620103014.pdf', size_label: '290 KB' },
    pushups_score: 28,
    situps_score: 40,
    run_800m_time: '02:55',
    fitness_status: 'EXEMPT_PROMOTED',
    officer_note: 'รายงานตัวเลื่อนชั้นปีที่ 2 เรียบร้อย ส่งรายชื่อขึ้นทะเบียนศูนย์ฝึก นศท. มทบ.14 แล้ว',
    submitted_by_user_id: 'student-6620103014',
    submitted_at: '2026-11-11T09:20:00.000Z',
    updated_at: '2026-11-16T11:15:00.000Z'
  },
  {
    id: 'rotc-04',
    reg_code: 'ROTC-2569-004',
    registration_type: 'YEAR_3_PROMOTE',
    registration_type_label: ROTC_TYPE_LABELS.YEAR_3_PROMOTE,
    student_code: '6520104009',
    full_name: 'นางสาวแพรวา วีระกล้า',
    citizen_id: '1219900991122',
    birth_date: '2007-11-04',
    gender: 'หญิง',
    study_level: 'ปวช. 3/1',
    major_name: 'สาขาวิชาเทคโนโลยีสารสนเทศ',
    phone: '091-234-7788',
    guardian_phone: '081-998-6543',
    height_cm: 162,
    weight_kg: 51,
    chest_cm: 80,
    uniform_shirt_size: 'S',
    uniform_pants_waist: '27',
    boot_size_eu: '38',
    id_card_doc: { label: 'สำเนาบัตรประชาชน', file_name: 'idcard_6520104009.pdf', size_label: '295 KB' },
    house_reg_doc: { label: 'สำเนาทะเบียนบ้าน', file_name: 'house_6520104009.pdf', size_label: '315 KB' },
    medical_cert_doc: { label: 'ใบรับรองแพทย์', file_name: 'medcert_6520104009.pdf', size_label: '305 KB' },
    pushups_score: 20,
    situps_score: 34,
    run_800m_time: '03:35',
    fitness_status: 'PASSED',
    officer_note: 'ผ่านเกณฑ์ นศท. หญิง ชั้นปีที่ 3 ครบถ้วน พร้อมเข้ารับการฝึกภาคสนามเขาชนไก่',
    submitted_by_user_id: 'student-6520104009',
    submitted_at: '2026-11-09T14:00:00.000Z',
    updated_at: '2026-11-16T13:00:00.000Z'
  }
];

function isStaffReviewer(user: EnrichedUser | null): boolean {
  if (!user || user.login_mode === 'EXTERNAL_GUEST') return false;
  return !['STUDENT', 'PARENT'].includes(user.role_code);
}

async function getScholarshipPrograms(): Promise<ScholarshipProgram[]> {
  const stored = await dbGetSetting<ScholarshipProgram[] | null>(KEY_SCHOLARSHIP_PROGRAMS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_SCHOLARSHIP_PROGRAMS, DEFAULT_SCHOLARSHIP_PROGRAMS);
  return DEFAULT_SCHOLARSHIP_PROGRAMS;
}

async function getScholarshipApps(): Promise<ScholarshipApplication[]> {
  const stored = await dbGetSetting<ScholarshipApplication[] | null>(KEY_SCHOLARSHIP_APPS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_SCHOLARSHIP_APPS, DEFAULT_SCHOLARSHIP_APPS);
  return DEFAULT_SCHOLARSHIP_APPS;
}

async function getRotcApps(): Promise<RotcApplication[]> {
  const stored = await dbGetSetting<RotcApplication[] | null>(KEY_ROTC_APPS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_ROTC_APPS, DEFAULT_ROTC_APPS);
  return DEFAULT_ROTC_APPS;
}

export function createStudentAffairsRouter(deps: StudentAffairsRouterDeps): Router {
  const router = Router();

  // =========================================================================
  // 1. SCHOLARSHIP PORTAL ENDPOINTS
  // =========================================================================
  router.get('/student-affairs/scholarships', async (_req: Request, res: Response) => {
    try {
      const [programs, applications] = await Promise.all([
        getScholarshipPrograms(),
        getScholarshipApps()
      ]);
      res.json({
        success: true,
        data: {
          programs,
          applications: [...applications].sort(
            (a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime()
          )
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลทุนการศึกษาได้'
      });
    }
  });

  router.post('/student-affairs/scholarships/catalog', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffReviewer(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะเจ้าหน้าที่และแอดมินเท่านั้นที่สามารถประกาศทุนใหม่ได้' });
        return;
      }

      const catRaw = String(req.body?.category || 'NEED_BASED').toUpperCase() as ScholarshipCategory;
      const category: ScholarshipCategory = SCHOLARSHIP_CATEGORY_LABELS[catRaw] ? catRaw : 'NEED_BASED';
      const title = String(req.body?.title || '').trim();
      const sponsor = String(req.body?.sponsor || '').trim() || 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง';
      const amount_label = String(req.body?.amount_label || '').trim() || 'ตามประกาศวิทยาลัยฯ';
      const quota_total = Math.max(1, Number(req.body?.quota_total) || 10);
      const deadline_date = String(req.body?.deadline_date || '').trim() || '2026-12-30';
      const eligibility_criteria = Array.isArray(req.body?.eligibility_criteria)
        ? req.body.eligibility_criteria.map(String).filter(Boolean)
        : ['เป็นนักศึกษาปัจจุบันของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง'];
      const required_documents = Array.isArray(req.body?.required_documents)
        ? req.body.required_documents.map(String).filter(Boolean)
        : ['สำเนาบัตรประจำตัวนักศึกษาและใบรายงานผลการเรียนล่าสุด'];

      if (!title) {
        res.status(400).json({ success: false, error: 'กรุณาระบุชื่อทุนการศึกษา' });
        return;
      }

      const programs = await getScholarshipPrograms();
      const now = new Date().toISOString();
      const newProgram: ScholarshipProgram = {
        id: `sch-${Date.now()}`,
        code: `SCH-2569-${String(programs.length + 1).padStart(2, '0')}`,
        category,
        category_label: SCHOLARSHIP_CATEGORY_LABELS[category],
        title,
        sponsor,
        amount_label,
        quota_total,
        quota_remaining: quota_total,
        deadline_date,
        eligibility_criteria,
        required_documents,
        status: 'OPEN',
        created_at: now
      };

      await dbSetSetting(KEY_SCHOLARSHIP_PROGRAMS, [newProgram, ...programs]);
      res.status(201).json({ success: true, data: newProgram });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถสร้างรายการทุนการศึกษาได้'
      });
    }
  });

  router.post('/student-affairs/scholarships/apply', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      const scholarship_id = String(req.body?.scholarship_id || '').trim();
      const student_code = String(req.body?.student_code || '').trim();
      const student_name = String(req.body?.student_name || '').trim();
      const study_level = String(req.body?.study_level || 'ปวช. 1').trim();
      const major_name = String(req.body?.major_name || 'สาขาวิชาช่างยนต์').trim();
      const gpa = String(req.body?.gpa || '').trim() || '-';
      const phone = String(req.body?.phone || '').trim();
      const family_income_per_month = Math.max(0, Number(req.body?.family_income_per_month) || 0);
      const family_members_count = Math.max(1, Number(req.body?.family_members_count) || 1);
      const guardian_occupation = String(req.body?.guardian_occupation || '').trim() || '-';
      const reason_statement = String(req.body?.reason_statement || '').trim();
      const evidence_files_raw = Array.isArray(req.body?.evidence_files) ? req.body.evidence_files : [];

      if (!scholarship_id || !student_code || !student_name) {
        res.status(400).json({
          success: false,
          error: 'กรุณาเลือกทุนการศึกษา กรอกรหัสนักศึกษา และชื่อ-สกุลให้ครบถ้วน'
        });
        return;
      }

      const programs = await getScholarshipPrograms();
      const targetProgram = programs.find((p) => p.id === scholarship_id);
      if (!targetProgram) {
        res.status(404).json({ success: false, error: 'ไม่พบรายการทุนการศึกษาที่เลือก' });
        return;
      }

      const evidence_files: UploadedEvidenceFile[] = evidence_files_raw
        .slice(0, 5)
        .map((f: Record<string, unknown>) => ({
          label: String(f.label || 'เอกสารประกอบการสมัคร'),
          file_name: String(f.file_name || 'attachment.pdf'),
          size_label: String(f.size_label || 'ไฟล์แนบ'),
          data_url:
            typeof f.data_url === 'string' && f.data_url.startsWith('data:') && f.data_url.length <= 5_500_000
              ? f.data_url
              : null
        }));

      const apps = await getScholarshipApps();
      const now = new Date().toISOString();
      const seq = String(apps.length + 1).padStart(3, '0');
      const newApp: ScholarshipApplication = {
        id: `schapp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        app_code: `APP-SCH-2569-${seq}`,
        scholarship_id: targetProgram.id,
        scholarship_title: targetProgram.title,
        scholarship_category: targetProgram.category,
        scholarship_category_label: targetProgram.category_label,
        student_code,
        student_name,
        study_level,
        major_name,
        gpa,
        phone,
        family_income_per_month,
        family_members_count,
        guardian_occupation,
        reason_statement: reason_statement || 'ยื่นคำขอรับทุนการศึกษาตามคุณสมบัติประกาศวิทยาลัยฯ',
        evidence_files,
        status: 'SUBMITTED',
        reviewer_note: 'ได้รับใบสมัครออนไลน์แล้ว อยู่ระหว่างเจ้าหน้าที่งานแนะแนวตรวจสอบเอกสารเบื้องต้น',
        submitted_by_user_id: user?.id || `student-${student_code}`,
        submitted_at: now,
        updated_at: now
      };

      await dbSetSetting(KEY_SCHOLARSHIP_APPS, [newApp, ...apps]);

      await deps.addNotification({
        id: `ntf-sch-${Date.now()}`,
        recipient_user_id: 'ALL',
        title: 'ใบสมัครขอรับทุนการศึกษาใหม่',
        message: `${student_name} (${student_code}) ยื่นสมัคร ${targetProgram.category_label} (${newApp.app_code})`,
        type: 'APPROVAL_PENDING',
        is_read: false,
        created_at: now
      });

      res.status(201).json({ success: true, data: newApp });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถส่งใบสมัครขอรับทุนการศึกษาได้'
      });
    }
  });

  router.patch('/student-affairs/scholarships/applications/:id/status', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffReviewer(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะเจ้าหน้าที่กลุ่มงานพัฒนานักเรียน นักศึกษา หรือผู้ดูแลระบบเท่านั้นที่สามารถพิจารณาทุนได้'
        });
        return;
      }

      const id = String(req.params.id || '');
      const statusRaw = String(req.body?.status || 'UNDER_REVIEW').toUpperCase() as ScholarshipAppStatus;
      if (!['SUBMITTED', 'UNDER_REVIEW', 'INTERVIEW_SCHEDULED', 'APPROVED', 'REJECTED'].includes(statusRaw)) {
        res.status(400).json({ success: false, error: 'สถานะการพิจารณาทุนไม่ถูกต้อง' });
        return;
      }

      const reviewer_note = String(req.body?.reviewer_note || '').trim();
      const apps = await getScholarshipApps();
      const idx = apps.findIndex((a) => a.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบใบสมัครขอรับทุนที่ระบุ' });
        return;
      }

      const prevStatus = apps[idx].status;
      const now = new Date().toISOString();
      apps[idx] = {
        ...apps[idx],
        status: statusRaw,
        reviewer_note: reviewer_note || apps[idx].reviewer_note,
        updated_at: now
      };
      await dbSetSetting(KEY_SCHOLARSHIP_APPS, apps);

      // Update remaining quota if newly approved
      if (prevStatus !== 'APPROVED' && statusRaw === 'APPROVED') {
        const programs = await getScholarshipPrograms();
        const pIdx = programs.findIndex((p) => p.id === apps[idx].scholarship_id);
        if (pIdx >= 0 && programs[pIdx].quota_remaining > 0) {
          programs[pIdx] = { ...programs[pIdx], quota_remaining: programs[pIdx].quota_remaining - 1 };
          await dbSetSetting(KEY_SCHOLARSHIP_PROGRAMS, programs);
        }
      }

      await deps.addAuditLog({
        id: `aud-sch-st-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'UPDATE_SCHOLARSHIP_STATUS',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `อัปเดตสถานะทุน ${apps[idx].app_code} (${apps[idx].student_name}) เป็น ${statusRaw}`,
          reviewer_note
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-SCHOLARSHIP'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: apps[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะพิจารณาทุนได้'
      });
    }
  });

  // =========================================================================
  // 2. ROTC REGISTRATION & PHYSICAL FITNESS ENDPOINTS (รด.)
  // =========================================================================
  router.get('/student-affairs/rotc', async (_req: Request, res: Response) => {
    try {
      const applications = await getRotcApps();
      const sorted = [...applications].sort(
        (a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime()
      );
      res.json({ success: true, data: sorted });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลสมัครนักศึกษาวิชาทหาร (รด.) ได้'
      });
    }
  });

  router.post('/student-affairs/rotc/apply', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      const regTypeRaw = String(req.body?.registration_type || 'YEAR_1_NEW').toUpperCase() as RotcRegistrationType;
      const registration_type: RotcRegistrationType = ROTC_TYPE_LABELS[regTypeRaw] ? regTypeRaw : 'YEAR_1_NEW';

      const student_code = String(req.body?.student_code || '').trim();
      const full_name = String(req.body?.full_name || '').trim();
      const citizen_id = String(req.body?.citizen_id || '').trim();
      const birth_date = String(req.body?.birth_date || '').trim();
      const gender: 'ชาย' | 'หญิง' = req.body?.gender === 'หญิง' ? 'หญิง' : 'ชาย';
      const study_level = String(req.body?.study_level || 'ปวช. 1').trim();
      const major_name = String(req.body?.major_name || 'สาขาวิชาช่างยนต์').trim();
      const phone = String(req.body?.phone || '').trim();
      const guardian_phone = String(req.body?.guardian_phone || '').trim();
      const height_cm = Number(req.body?.height_cm) || 0;
      const weight_kg = Number(req.body?.weight_kg) || 0;
      const chest_cm = Number(req.body?.chest_cm) || 0;
      const uniform_shirt_size = String(req.body?.uniform_shirt_size || 'L').trim();
      const uniform_pants_waist = String(req.body?.uniform_pants_waist || '30').trim();
      const boot_size_eu = String(req.body?.boot_size_eu || '41').trim();

      if (!student_code || !full_name || !citizen_id) {
        res.status(400).json({
          success: false,
          error: 'กรุณากรอกรหัสนักศึกษา ชื่อ-สกุล และเลขประจำตัวประชาชน 13 หลักให้ครบถ้วน'
        });
        return;
      }
      if (height_cm < 120 || weight_kg < 30) {
        res.status(400).json({
          success: false,
          error: 'กรุณาระบุส่วนสูง (ซม.) และน้ำหนัก (กก.) ที่ถูกต้อง'
        });
        return;
      }

      const normalizeDoc = (
        raw: unknown,
        defaultLabel: string
      ): UploadedEvidenceFile | null => {
        if (!raw || typeof raw !== 'object') return null;
        const obj = raw as Record<string, unknown>;
        const file_name = String(obj.file_name || '').trim();
        if (!file_name) return null;
        const data_url =
          typeof obj.data_url === 'string' && obj.data_url.startsWith('data:') && obj.data_url.length <= 5_500_000
            ? obj.data_url
            : null;
        return {
          label: String(obj.label || defaultLabel),
          file_name,
          size_label: String(obj.size_label || 'ไฟล์แนบ'),
          data_url
        };
      };

      const id_card_doc = normalizeDoc(req.body?.id_card_doc, 'สำเนาบัตรประชาชน');
      const house_reg_doc = normalizeDoc(req.body?.house_reg_doc, 'สำเนาทะเบียนบ้าน');
      const medical_cert_doc = normalizeDoc(req.body?.medical_cert_doc, 'ใบรับรองแพทย์');

      const apps = await getRotcApps();
      const now = new Date().toISOString();
      const seq = String(apps.length + 1).padStart(3, '0');
      const isPromote = registration_type !== 'YEAR_1_NEW';

      const newApp: RotcApplication = {
        id: `rotc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        reg_code: `ROTC-2569-${seq}`,
        registration_type,
        registration_type_label: ROTC_TYPE_LABELS[registration_type],
        student_code,
        full_name,
        citizen_id,
        birth_date: birth_date || '2009-01-01',
        gender,
        study_level,
        major_name,
        phone,
        guardian_phone,
        height_cm,
        weight_kg,
        chest_cm,
        uniform_shirt_size,
        uniform_pants_waist,
        boot_size_eu,
        id_card_doc,
        house_reg_doc,
        medical_cert_doc,
        pushups_score: null,
        situps_score: null,
        run_800m_time: null,
        fitness_status: isPromote ? 'EXEMPT_PROMOTED' : 'PENDING_TEST',
        officer_note: isPromote
          ? 'บันทึกข้อมูลรายงานตัวเลื่อนชั้นปีแล้ว รอผู้กำกับ นศท. ตรวจสอบหลักฐาน'
          : 'ลงทะเบียนสมัคร รด. ชั้นปีที่ 1 เรียบร้อย รอตารางทดสอบสมรรถภาพร่างกาย',
        submitted_by_user_id: user?.id || `student-${student_code}`,
        submitted_at: now,
        updated_at: now
      };

      await dbSetSetting(KEY_ROTC_APPS, [newApp, ...apps]);

      await deps.addNotification({
        id: `ntf-rotc-${Date.now()}`,
        recipient_user_id: 'ALL',
        title: 'ใบสมัครนักศึกษาวิชาทหาร (รด.) ใหม่',
        message: `${full_name} (${student_code}) — ${newApp.registration_type_label} (${newApp.reg_code})`,
        type: 'APPROVAL_PENDING',
        is_read: false,
        created_at: now
      });

      res.status(201).json({ success: true, data: newApp });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกใบสมัครนักศึกษาวิชาทหาร (รด.) ได้'
      });
    }
  });

  router.patch('/student-affairs/rotc/:id/fitness', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffReviewer(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะผู้กำกับ นศท. เจ้าหน้าที่ หรือแอดมินเท่านั้นที่สามารถบันทึกผลทดสอบสมรรถภาพได้'
        });
        return;
      }

      const id = String(req.params.id || '');
      const statusRaw = String(req.body?.fitness_status || 'PENDING_TEST').toUpperCase() as RotcFitnessStatus;
      if (!['PENDING_TEST', 'PASSED', 'FAILED', 'EXEMPT_PROMOTED'].includes(statusRaw)) {
        res.status(400).json({ success: false, error: 'สถานะผลทดสอบสมรรถภาพไม่ถูกต้อง' });
        return;
      }

      const apps = await getRotcApps();
      const idx = apps.findIndex((a) => a.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบรายชื่อผู้สมัคร รด. ที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      apps[idx] = {
        ...apps[idx],
        pushups_score:
          req.body?.pushups_score !== undefined && req.body?.pushups_score !== ''
            ? Number(req.body.pushups_score)
            : apps[idx].pushups_score,
        situps_score:
          req.body?.situps_score !== undefined && req.body?.situps_score !== ''
            ? Number(req.body.situps_score)
            : apps[idx].situps_score,
        run_800m_time:
          req.body?.run_800m_time !== undefined
            ? String(req.body.run_800m_time).trim() || null
            : apps[idx].run_800m_time,
        fitness_status: statusRaw,
        officer_note:
          req.body?.officer_note !== undefined
            ? String(req.body.officer_note).trim()
            : apps[idx].officer_note,
        updated_at: now
      };

      await dbSetSetting(KEY_ROTC_APPS, apps);

      await deps.addAuditLog({
        id: `aud-rotc-fit-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'UPDATE_ROTC_FITNESS',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `บันทึกผลทดสอบสมรรถภาพ รด. ของ ${apps[idx].full_name} (${apps[idx].reg_code}): ${statusRaw}`
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-ROTC'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: apps[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลทดสอบสมรรถภาพร่างกายได้'
      });
    }
  });

  return router;
}
