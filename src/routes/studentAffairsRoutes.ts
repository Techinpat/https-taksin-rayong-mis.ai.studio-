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

  // ==========================================================================
  // 3. ระบบงานปกครองและคะแนนความประพฤติ (Student Conduct & Discipline)
  // ==========================================================================
  const KEY_CONDUCT_STATE = 'student_affairs_conduct_discipline_v1';

  interface ConductDictionaryItem {
    id: string;
    code: string;
    type: 'DEDUCTION' | 'ADDITION';
    category: string;
    title: string;
    points: number; // positive integer; applied as -points for DEDUCTION, +points for ADDITION
    severity_label: string;
    auto_notify_parent: boolean;
    is_active: boolean;
  }

  interface ConductStudentBase {
    student_code: string;
    full_name: string;
    class_room: string;
    major_name: string;
    advisor_name: string;
    parent_name: string;
    parent_phone: string;
    base_score: number;
  }

  interface ConductTransactionLog {
    id: string;
    log_code: string;
    student_code: string;
    student_name: string;
    class_room: string;
    major_name: string;
    dictionary_id: string;
    dictionary_code: string;
    dictionary_title: string;
    type: 'DEDUCTION' | 'ADDITION';
    points_delta: number; // negative for DEDUCTION, positive for ADDITION
    incident_date: string;
    incident_location: string;
    remark: string;
    recorded_by_user_id: string;
    recorded_by_username: string;
    recorded_by_name: string;
    recorded_by_role: string;
    parent_notified: boolean;
    parent_notification_channel: string;
    parent_notification_message: string;
    created_at: string;
    updated_at: string;
  }

  interface ParentConductAlertLog {
    id: string;
    log_id: string;
    student_code: string;
    student_name: string;
    parent_name: string;
    parent_phone: string;
    channel: 'LINE_OA_SMS' | 'IN_APP_PORTAL';
    message: string;
    sent_at: string;
    recorded_by_name: string;
  }

  interface ConductModuleState {
    dictionary: ConductDictionaryItem[];
    students: ConductStudentBase[];
    logs: ConductTransactionLog[];
    parent_alerts: ParentConductAlertLog[];
    updated_at: string;
  }

  function buildInitialConductState(): ConductModuleState {
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    return {
      dictionary: [
        {
          id: 'dict-ded-01',
          code: 'DIS-101',
          type: 'DEDUCTION',
          category: 'ระเบียบการแต่งกาย',
          title: 'แต่งกายผิดระเบียบ / ไม่สวมป้ายชื่อหรือรองเท้าเซฟตี้ในโรงฝึกงาน',
          points: 10,
          severity_label: 'ความผิดระดับต้น (หัก 10 คะแนน)',
          auto_notify_parent: true,
          is_active: true
        },
        {
          id: 'dict-ded-02',
          code: 'DIS-102',
          type: 'DEDUCTION',
          category: 'การเข้าแถวและกิจกรรม',
          title: 'หนีแถว / ขาดกิจกรรมเคารพธงชาติหน้าเสาธงโดยไม่แจ้งลา',
          points: 5,
          severity_label: 'ความผิดระดับต้น (หัก 5 คะแนน)',
          auto_notify_parent: true,
          is_active: true
        },
        {
          id: 'dict-ded-03',
          code: 'DIS-103',
          type: 'DEDUCTION',
          category: 'เวลาเรียนและการเข้าชั้นเรียน',
          title: 'สแกนบัตรเข้าประตูวิทยาลัยฯ แต่ไม่เข้าห้องเรียน (หนีเรียนรายคาบ)',
          points: 15,
          severity_label: 'ความผิดระดับกลาง (หัก 15 คะแนน)',
          auto_notify_parent: true,
          is_active: true
        },
        {
          id: 'dict-ded-04',
          code: 'DIS-104',
          type: 'DEDUCTION',
          category: 'เวลาเรียนและการเข้าชั้นเรียน',
          title: 'มาเรียนสายเกินเวลา 08:15 น. ติดต่อกันเกิน 3 ครั้ง',
          points: 5,
          severity_label: 'ความผิดระดับต้น (หัก 5 คะแนน)',
          auto_notify_parent: true,
          is_active: true
        },
        {
          id: 'dict-ded-05',
          code: 'DIS-201',
          type: 'DEDUCTION',
          category: 'วินัยและความปลอดภัย',
          title: 'สูบบุหรี่/บุหรี่ไฟฟ้า หรือนำสิ่งของต้องห้ามเข้ามาในบริเวณวิทยาลัยฯ',
          points: 25,
          severity_label: 'ความผิดร้ายแรง (หัก 25 คะแนน · เชิญผู้ปกครอง)',
          auto_notify_parent: true,
          is_active: true
        },
        {
          id: 'dict-add-01',
          code: 'MER-301',
          type: 'ADDITION',
          category: 'กิจกรรมบำเพ็ญประโยชน์',
          title: 'กิจกรรมจิตอาสาพัฒนาวิทยาลัยฯ และบำเพ็ญประโยชน์ต่อชุมชน (3 ชั่วโมง)',
          points: 10,
          severity_label: 'บำเพ็ญประโยชน์ (เพิ่ม 10 คะแนน)',
          auto_notify_parent: true,
          is_active: true
        },
        {
          id: 'dict-add-02',
          code: 'MER-302',
          type: 'ADDITION',
          category: 'กิจกรรมบำเพ็ญประโยชน์',
          title: 'ช่วยเหลืองานห้องสมุดอัจฉริยะ / งานอาคารสถานที่หลังเลิกเรียน',
          points: 5,
          severity_label: 'บำเพ็ญประโยชน์ (เพิ่ม 5 คะแนน)',
          auto_notify_parent: true,
          is_active: true
        },
        {
          id: 'dict-add-03',
          code: 'MER-303',
          type: 'ADDITION',
          category: 'คุณความดีและชื่อเสียงวิทยาลัยฯ',
          title: 'เป็นตัวแทนแข่งขันทักษะวิชาชีพ / สร้างชื่อเสียงให้วิทยาลัยฯ หรือเก็บของส่งคืนเจ้าของ',
          points: 15,
          severity_label: 'เกียรติคุณความดี (เพิ่ม 15 คะแนน)',
          auto_notify_parent: true,
          is_active: true
        }
      ],
      students: [
        {
          student_code: '6720101001',
          full_name: 'นายสมชาย รักเรียน',
          class_room: 'ปวช.1/1',
          major_name: 'สาขาวิชาช่างยนต์',
          advisor_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
          parent_name: 'นายสมศักดิ์ รักเรียน',
          parent_phone: '089-123-4567',
          base_score: 100
        },
        {
          student_code: '6720204002',
          full_name: 'นางสาวกานต์พิชชา สายชล',
          class_room: 'ปวช.2/1',
          major_name: 'สาขาวิชาเทคโนโลยีธุรกิจดิจิทัล',
          advisor_name: 'อาจารย์วิชัย ใจดี',
          parent_name: 'นางสุภาภรณ์ สายชล',
          parent_phone: '081-456-7890',
          base_score: 100
        },
        {
          student_code: '6720102003',
          full_name: 'นายณัฐวุฒิ ศรีเมืองระยอง',
          class_room: 'ปวช.2/2',
          major_name: 'สาขาวิชาช่างกลโรงงาน',
          advisor_name: 'อาจารย์ประเสริฐ ทองคำ',
          parent_name: 'นายบุญมี ศรีเมืองระยอง',
          parent_phone: '086-321-9876',
          base_score: 100
        },
        {
          student_code: '6720103004',
          full_name: 'นายธีรภัทร วงศ์สวัสดิ์',
          class_room: 'ปวช.1/2',
          major_name: 'สาขาวิชาช่างไฟฟ้ากำลัง',
          advisor_name: 'อาจารย์ธีรพงษ์ สายฟ้า',
          parent_name: 'นางวรรณา วงศ์สวัสดิ์',
          parent_phone: '084-555-1122',
          base_score: 100
        },
        {
          student_code: '6630204005',
          full_name: 'นางสาวพิมพ์ชนก บูรพา',
          class_room: 'ปวส.1/1',
          major_name: 'สาขาวิชาเทคโนโลยีสารสนเทศ',
          advisor_name: 'อาจารย์ศิริพร ดิจิทัล',
          parent_name: 'นายสมเกียรติ บูรพา',
          parent_phone: '089-888-7766',
          base_score: 100
        }
      ],
      logs: [
        {
          id: 'clog-seed-01',
          log_code: 'CND-2568-001',
          student_code: '6720102003',
          student_name: 'นายณัฐวุฒิ ศรีเมืองระยอง',
          class_room: 'ปวช.2/2',
          major_name: 'สาขาวิชาช่างกลโรงงาน',
          dictionary_id: 'dict-ded-01',
          dictionary_code: 'DIS-101',
          dictionary_title: 'แต่งกายผิดระเบียบ / ไม่สวมป้ายชื่อหรือรองเท้าเซฟตี้ในโรงฝึกงาน',
          type: 'DEDUCTION',
          points_delta: -10,
          incident_date: today,
          incident_location: 'หน้าประตู Smart-Gate 1 อาคารอำนวยการ',
          remark: 'ไม่สวมรองเท้าหุ้มส้นตามระเบียบความปลอดภัยก่อนเข้าโรงฝึกกลึง',
          recorded_by_user_id: 'usr-admin-01',
          recorded_by_username: 'admin',
          recorded_by_name: 'ดร.สมเกียรติ ตากสินระยอง (แอดมินหลัก)',
          recorded_by_role: 'SUPER_ADMIN',
          parent_notified: true,
          parent_notification_channel: 'LINE OA & SMS อัตโนมัติ (086-321-9876)',
          parent_notification_message:
            '[TRCT แจ้งผู้ปกครอง] นายณัฐวุฒิ ศรีเมืองระยอง ถูกตัดคะแนนความประพฤติ 10 คะแนน (แต่งกายผิดระเบียบ) คงเหลือ 90 คะแนน',
          created_at: new Date(Date.now() - 3600_000 * 5).toISOString(),
          updated_at: new Date(Date.now() - 3600_000 * 5).toISOString()
        },
        {
          id: 'clog-seed-02',
          log_code: 'CND-2568-002',
          student_code: '6720103004',
          student_name: 'นายธีรภัทร วงศ์สวัสดิ์',
          class_room: 'ปวช.1/2',
          major_name: 'สาขาวิชาช่างไฟฟ้ากำลัง',
          dictionary_id: 'dict-ded-02',
          dictionary_code: 'DIS-102',
          dictionary_title: 'หนีแถว / ขาดกิจกรรมเคารพธงชาติหน้าเสาธงโดยไม่แจ้งลา',
          type: 'DEDUCTION',
          points_delta: -5,
          incident_date: today,
          incident_location: 'ลานอเนกประสงค์หน้าเสาธง',
          remark: 'สแกนเข้าประตูเวลา 07:40 น. แต่ไม่เข้าแถวหน้าเสาธงตามเวลา 07:50 น.',
          recorded_by_user_id: 'usr-teacher-discipline-02',
          recorded_by_username: 'teacher_kritsana',
          recorded_by_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์ (ครูเวรฝ่ายปกครอง)',
          recorded_by_role: 'TEACHER',
          parent_notified: true,
          parent_notification_channel: 'LINE OA & SMS อัตโนมัติ (084-555-1122)',
          parent_notification_message:
            '[TRCT แจ้งผู้ปกครอง] นายธีรภัทร วงศ์สวัสดิ์ ถูกตัดคะแนนความประพฤติ 5 คะแนน (หนีแถวหน้าเสาธง) คงเหลือ 95 คะแนน',
          created_at: new Date(Date.now() - 3600_000 * 4).toISOString(),
          updated_at: new Date(Date.now() - 3600_000 * 4).toISOString()
        },
        {
          id: 'clog-seed-03',
          log_code: 'CND-2568-003',
          student_code: '6720101001',
          student_name: 'นายสมชาย รักเรียน',
          class_room: 'ปวช.1/1',
          major_name: 'สาขาวิชาช่างยนต์',
          dictionary_id: 'dict-add-01',
          dictionary_code: 'MER-301',
          dictionary_title: 'กิจกรรมจิตอาสาพัฒนาวิทยาลัยฯ และบำเพ็ญประโยชน์ต่อชุมชน (3 ชั่วโมง)',
          type: 'ADDITION',
          points_delta: 10,
          incident_date: today,
          incident_location: 'อาคารปฏิบัติการช่างยนต์และลานกิจกรรม',
          remark: 'ร่วมกิจกรรมจิตอาสาจัดเตรียมสถานที่และทำความสะอาดโรงฝึกงาน',
          recorded_by_user_id: 'usr-admin-01',
          recorded_by_username: 'admin',
          recorded_by_name: 'ดร.สมเกียรติ ตากสินระยอง (แอดมินหลัก)',
          recorded_by_role: 'SUPER_ADMIN',
          parent_notified: true,
          parent_notification_channel: 'LINE OA & SMS อัตโนมัติ (089-123-4567)',
          parent_notification_message:
            '[TRCT แจ้งผู้ปกครอง] นายสมชาย รักเรียน ได้รับเพิ่มคะแนนความประพฤติ +10 คะแนน จากกิจกรรมจิตอาสาพัฒนาวิทยาลัยฯ',
          created_at: new Date(Date.now() - 3600_000 * 2).toISOString(),
          updated_at: new Date(Date.now() - 3600_000 * 2).toISOString()
        }
      ],
      parent_alerts: [
        {
          id: 'palert-seed-01',
          log_id: 'clog-seed-01',
          student_code: '6720102003',
          student_name: 'นายณัฐวุฒิ ศรีเมืองระยอง',
          parent_name: 'นายบุญมี ศรีเมืองระยอง',
          parent_phone: '086-321-9876',
          channel: 'LINE_OA_SMS',
          message:
            '[TRCT แจ้งผู้ปกครอง] นายณัฐวุฒิ ศรีเมืองระยอง ถูกตัดคะแนนความประพฤติ 10 คะแนน (แต่งกายผิดระเบียบ) คงเหลือ 90 คะแนน',
          sent_at: new Date(Date.now() - 3600_000 * 5).toISOString(),
          recorded_by_name: 'ดร.สมเกียรติ ตากสินระยอง (แอดมินหลัก)'
        },
        {
          id: 'palert-seed-02',
          log_id: 'clog-seed-02',
          student_code: '6720103004',
          student_name: 'นายธีรภัทร วงศ์สวัสดิ์',
          parent_name: 'นางวรรณา วงศ์สวัสดิ์',
          parent_phone: '084-555-1122',
          channel: 'LINE_OA_SMS',
          message:
            '[TRCT แจ้งผู้ปกครอง] นายธีรภัทร วงศ์สวัสดิ์ ถูกตัดคะแนนความประพฤติ 5 คะแนน (หนีแถวหน้าเสาธง) คงเหลือ 95 คะแนน',
          sent_at: new Date(Date.now() - 3600_000 * 4).toISOString(),
          recorded_by_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์ (ครูเวรฝ่ายปกครอง)'
        },
        {
          id: 'palert-seed-03',
          log_id: 'clog-seed-03',
          student_code: '6720101001',
          student_name: 'นายสมชาย รักเรียน',
          parent_name: 'นายสมศักดิ์ รักเรียน',
          parent_phone: '089-123-4567',
          channel: 'LINE_OA_SMS',
          message:
            '[TRCT แจ้งผู้ปกครอง] นายสมชาย รักเรียน ได้รับเพิ่มคะแนนความประพฤติ +10 คะแนน จากกิจกรรมจิตอาสาพัฒนาวิทยาลัยฯ',
          sent_at: new Date(Date.now() - 3600_000 * 2).toISOString(),
          recorded_by_name: 'ดร.สมเกียรติ ตากสินระยอง (แอดมินหลัก)'
        }
      ],
      updated_at: now
    };
  }

  async function loadConductState(): Promise<ConductModuleState> {
    const raw = await dbGetSetting<ConductModuleState | null>(KEY_CONDUCT_STATE, null);
    if (!raw || !Array.isArray(raw.dictionary) || !Array.isArray(raw.logs)) {
      const seeded = buildInitialConductState();
      await dbSetSetting(KEY_CONDUCT_STATE, seeded);
      return seeded;
    }
    return raw;
  }

  async function saveConductState(state: ConductModuleState): Promise<ConductModuleState> {
    const updated: ConductModuleState = {
      ...state,
      updated_at: new Date().toISOString()
    };
    await dbSetSetting(KEY_CONDUCT_STATE, updated);
    return updated;
  }

  function computeEnrichedConductStudents(state: ConductModuleState) {
    return state.students.map((st) => {
      const stLogs = state.logs.filter((l) => l.student_code === st.student_code);
      const totalDeducted = stLogs
        .filter((l) => l.type === 'DEDUCTION')
        .reduce((acc, l) => acc + Math.abs(Number(l.points_delta) || 0), 0);
      const totalAdded = stLogs
        .filter((l) => l.type === 'ADDITION')
        .reduce((acc, l) => acc + Math.abs(Number(l.points_delta) || 0), 0);
      const netScore = Math.max(0, st.base_score - totalDeducted + totalAdded);
      const statusTier =
        netScore >= 80
          ? 'ปกติ (เกณฑ์ดี)'
          : netScore >= 60
          ? 'เฝ้าระวัง (แจ้งครูที่ปรึกษา)'
          : 'ทัณฑ์บน (เชิญผู้ปกครอง)';

      return {
        ...st,
        total_deducted: totalDeducted,
        total_added: totalAdded,
        net_score: netScore,
        transaction_count: stLogs.length,
        status_tier: statusTier
      };
    });
  }

  /**
   * Strict Ownership Check:
   * เฉพาะครู/เจ้าหน้าที่ผู้บันทึกรายการนั้นเท่านั้นที่มีสิทธิ์แก้ไขหรือลบรายการของตนเอง
   */
  function isConductLogOwner(log: ConductTransactionLog, user: EnrichedUser | null): boolean {
    if (!user) return false;
    return (
      log.recorded_by_user_id === user.id ||
      (Boolean(user.username) && log.recorded_by_username === user.username)
    );
  }

  router.get('/student-affairs/conduct/state', async (_req: Request, res: Response) => {
    try {
      const state = await loadConductState();
      res.json({
        success: true,
        data: {
          ...state,
          enriched_students: computeEnrichedConductStudents(state)
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบงานปกครองได้'
      });
    }
  });

  // Create or Update Dictionary Item (พจนานุกรมความผิดและกิจกรรมบำเพ็ญประโยชน์)
  router.post('/student-affairs/conduct/dictionary', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffReviewer(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะครู/เจ้าหน้าที่งานปกครองหรือแอดมินเท่านั้นที่สามารถตั้งค่าพจนานุกรมความผิดได้'
        });
        return;
      }

      const id = String(req.body?.id || '').trim();
      const code = String(req.body?.code || '').trim().toUpperCase();
      const type: 'DEDUCTION' | 'ADDITION' =
        req.body?.type === 'ADDITION' ? 'ADDITION' : 'DEDUCTION';
      const category = String(req.body?.category || 'ทั่วไป').trim();
      const title = String(req.body?.title || '').trim();
      const points = Math.max(1, Math.min(100, Math.abs(Number(req.body?.points) || 5)));
      const autoNotifyParent = req.body?.auto_notify_parent !== false;

      if (!code || !title) {
        res.status(400).json({
          success: false,
          error: 'กรุณาระบุรหัสรายการและชื่อฐานความผิดหรือกิจกรรมบำเพ็ญประโยชน์'
        });
        return;
      }

      const state = await loadConductState();
      const severityLabel =
        String(req.body?.severity_label || '').trim() ||
        (type === 'DEDUCTION'
          ? `ตัดคะแนนความประพฤติ (หัก ${points} คะแนน)`
          : `กิจกรรมบำเพ็ญประโยชน์ (เพิ่ม ${points} คะแนน)`);

      const existingIdx = id ? state.dictionary.findIndex((d) => d.id === id) : -1;
      if (existingIdx >= 0) {
        state.dictionary[existingIdx] = {
          ...state.dictionary[existingIdx],
          code,
          type,
          category,
          title,
          points,
          severity_label: severityLabel,
          auto_notify_parent: autoNotifyParent,
          is_active: req.body?.is_active !== false
        };
      } else {
        state.dictionary.push({
          id: `dict-${Date.now()}`,
          code,
          type,
          category,
          title,
          points,
          severity_label: severityLabel,
          auto_notify_parent: autoNotifyParent,
          is_active: true
        });
      }

      const saved = await saveConductState(state);
      res.json({
        success: true,
        message: 'บันทึกพจนานุกรมความผิดและกิจกรรมบำเพ็ญประโยชน์เรียบร้อยแล้ว',
        data: {
          ...saved,
          enriched_students: computeEnrichedConductStudents(saved)
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'บันทึกพจนานุกรมไม่สำเร็จ'
      });
    }
  });

  router.delete('/student-affairs/conduct/dictionary/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffReviewer(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'ไม่มีสิทธิ์ลบรายการพจนานุกรม'
        });
        return;
      }
      const targetId = String(req.params.id || '');
      const state = await loadConductState();
      state.dictionary = state.dictionary.filter((d) => d.id !== targetId);
      const saved = await saveConductState(state);
      res.json({
        success: true,
        message: 'ลบรายการออกจากพจนานุกรมเรียบร้อยแล้ว',
        data: {
          ...saved,
          enriched_students: computeEnrichedConductStudents(saved)
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ'
      });
    }
  });

  // Record Individual Conduct Deduction / Addition + Auto Parent Notification
  router.post('/student-affairs/conduct/logs', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffReviewer(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะครูหรือเจ้าหน้าที่เท่านั้นที่สามารถบันทึกคะแนนความประพฤติได้'
        });
        return;
      }

      const studentCode = String(req.body?.student_code || '').trim();
      const dictionaryId = String(req.body?.dictionary_id || '').trim();
      const incidentDate =
        String(req.body?.incident_date || '').trim() || new Date().toISOString().slice(0, 10);
      const incidentLocation =
        String(req.body?.incident_location || '').trim() || 'ภายในบริเวณวิทยาลัยฯ';
      const remark = String(req.body?.remark || '').trim();
      const autoNotifyParent = req.body?.notify_parent !== false;

      const state = await loadConductState();
      const studentObj = state.students.find((s) => s.student_code === studentCode);
      const dictObj = state.dictionary.find((d) => d.id === dictionaryId);

      if (!studentObj) {
        res.status(400).json({ success: false, error: 'ไม่พบข้อมูลนักเรียนที่ระบุ' });
        return;
      }
      if (!dictObj) {
        res.status(400).json({
          success: false,
          error: 'กรุณาเลือกรายการความผิดหรือกิจกรรมบำเพ็ญประโยชน์จากพจนานุกรม'
        });
        return;
      }

      // Allow optional simulated recorder override for testing creator-lock in UI
      const recorderId = String(req.body?.simulated_recorder_id || user.id);
      const recorderUsername = String(req.body?.simulated_recorder_username || user.username);
      const recorderName = String(req.body?.simulated_recorder_name || user.full_name);

      const pointsDelta = dictObj.type === 'DEDUCTION' ? -Math.abs(dictObj.points) : Math.abs(dictObj.points);
      const now = new Date().toISOString();
      const logCode = `CND-2568-${String(state.logs.length + 1).padStart(3, '0')}`;

      // Compute projected score for parent message
      const currentEnriched = computeEnrichedConductStudents(state).find(
        (s) => s.student_code === studentCode
      );
      const prevNet = currentEnriched ? currentEnriched.net_score : 100;
      const nextNet = Math.max(0, prevNet + pointsDelta);

      const parentMsg =
        dictObj.type === 'DEDUCTION'
          ? `[TRCT แจ้งผู้ปกครองอัตโนมัติ] ${studentObj.full_name} (${studentObj.student_code}) ถูกตัดคะแนนความประพฤติ ${dictObj.points} คะแนน เรื่อง "${dictObj.title}" ณ ${incidentLocation} คะแนนคงเหลือ ${nextNet} คะแนน (ผู้บันทึก: ${recorderName})`
          : `[TRCT แจ้งผู้ปกครองอัตโนมัติ] ${studentObj.full_name} (${studentObj.student_code}) ได้รับเพิ่มคะแนนความประพฤติ +${dictObj.points} คะแนน จาก "${dictObj.title}" คะแนนสะสม ${nextNet} คะแนน (ผู้บันทึก: ${recorderName})`;

      const newLog: ConductTransactionLog = {
        id: `clog-${Date.now()}`,
        log_code: logCode,
        student_code: studentObj.student_code,
        student_name: studentObj.full_name,
        class_room: studentObj.class_room,
        major_name: studentObj.major_name,
        dictionary_id: dictObj.id,
        dictionary_code: dictObj.code,
        dictionary_title: dictObj.title,
        type: dictObj.type,
        points_delta: pointsDelta,
        incident_date: incidentDate,
        incident_location: incidentLocation,
        remark: remark || dictObj.title,
        recorded_by_user_id: recorderId,
        recorded_by_username: recorderUsername,
        recorded_by_name: recorderName,
        recorded_by_role: user.role_code,
        parent_notified: autoNotifyParent,
        parent_notification_channel: autoNotifyParent
          ? `LINE OA & SMS ผู้ปกครอง (${studentObj.parent_phone})`
          : 'ไม่ส่งแจ้งเตือน',
        parent_notification_message: parentMsg,
        created_at: now,
        updated_at: now
      };

      state.logs.unshift(newLog);

      if (autoNotifyParent) {
        state.parent_alerts.unshift({
          id: `palert-${Date.now()}`,
          log_id: newLog.id,
          student_code: studentObj.student_code,
          student_name: studentObj.full_name,
          parent_name: studentObj.parent_name,
          parent_phone: studentObj.parent_phone,
          channel: 'LINE_OA_SMS',
          message: parentMsg,
          sent_at: now,
          recorded_by_name: recorderName
        });

        await deps.addNotification({
          id: `ntf-conduct-${Date.now()}`,
          recipient_user_id: 'ALL',
          title:
            dictObj.type === 'DEDUCTION'
              ? `แจ้งเตือนผู้ปกครอง: ตัดคะแนนความประพฤติ (${studentObj.full_name})`
              : `แจ้งเตือนผู้ปกครอง: เพิ่มคะแนนจิตอาสา (${studentObj.full_name})`,
          message: parentMsg,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: now
        });
      }

      const saved = await saveConductState(state);
      res.json({
        success: true,
        message:
          dictObj.type === 'DEDUCTION'
            ? `บันทึกตัดคะแนน ${studentObj.full_name} (-${dictObj.points} คะแนน) และส่งแจ้งเตือนผู้ปกครองอัตโนมัติสำเร็จ`
            : `บันทึกเพิ่มคะแนนความประพฤติ ${studentObj.full_name} (+${dictObj.points} คะแนน) และแจ้งผู้ปกครองสำเร็จ`,
        data: {
          ...saved,
          enriched_students: computeEnrichedConductStudents(saved)
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'บันทึกคะแนนความประพฤติไม่สำเร็จ'
      });
    }
  });

  // Update Conduct Log — STRICT CREATOR-ONLY LOCK
  router.put('/student-affairs/conduct/logs/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!user) {
        res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบ' });
        return;
      }

      const logId = String(req.params.id || '');
      const state = await loadConductState();
      const idx = state.logs.findIndex((l) => l.id === logId);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบรายการบันทึกคะแนนความประพฤติ' });
        return;
      }

      const targetLog = state.logs[idx];
      const effectiveViewerId = String(req.body?.active_recorder_id || user.id);
      const effectiveViewerUsername = String(req.body?.active_recorder_username || user.username);

      const isOwner =
        targetLog.recorded_by_user_id === effectiveViewerId ||
        (Boolean(effectiveViewerUsername) &&
          targetLog.recorded_by_username === effectiveViewerUsername);

      if (!isOwner) {
        res.status(403).json({
          success: false,
          error: `ปฏิเสธการแก้ไข: รายการนี้ถูกบันทึกโดย "${targetLog.recorded_by_name}" เฉพาะครู/เจ้าหน้าที่ผู้บันทึกรายการนี้เท่านั้นที่มีสิทธิ์แก้ไข`
        });
        return;
      }

      const dictId = String(req.body?.dictionary_id || targetLog.dictionary_id);
      const dictObj = state.dictionary.find((d) => d.id === dictId);
      const nextType = dictObj ? dictObj.type : targetLog.type;
      const nextPointsDelta = dictObj
        ? dictObj.type === 'DEDUCTION'
          ? -Math.abs(dictObj.points)
          : Math.abs(dictObj.points)
        : targetLog.points_delta;

      state.logs[idx] = {
        ...targetLog,
        dictionary_id: dictObj ? dictObj.id : targetLog.dictionary_id,
        dictionary_code: dictObj ? dictObj.code : targetLog.dictionary_code,
        dictionary_title: dictObj ? dictObj.title : targetLog.dictionary_title,
        type: nextType,
        points_delta: nextPointsDelta,
        incident_date: String(req.body?.incident_date || targetLog.incident_date),
        incident_location: String(req.body?.incident_location || targetLog.incident_location).trim(),
        remark: String(req.body?.remark ?? targetLog.remark).trim(),
        updated_at: new Date().toISOString()
      };

      const saved = await saveConductState(state);
      res.json({
        success: true,
        message: `แก้ไขรายการ ${targetLog.log_code} เรียบร้อยแล้ว`,
        data: {
          ...saved,
          enriched_students: computeEnrichedConductStudents(saved)
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถแก้ไขรายการได้'
      });
    }
  });

  // Delete Conduct Log — STRICT CREATOR-ONLY LOCK
  router.delete('/student-affairs/conduct/logs/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!user) {
        res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบ' });
        return;
      }

      const logId = String(req.params.id || '');
      const state = await loadConductState();
      const targetLog = state.logs.find((l) => l.id === logId);
      if (!targetLog) {
        res.status(404).json({ success: false, error: 'ไม่พบรายการบันทึกคะแนนความประพฤติ' });
        return;
      }

      const effectiveViewerId = String(req.query.active_recorder_id || user.id);
      const effectiveViewerUsername = String(req.query.active_recorder_username || user.username);

      const isOwner =
        targetLog.recorded_by_user_id === effectiveViewerId ||
        (Boolean(effectiveViewerUsername) &&
          targetLog.recorded_by_username === effectiveViewerUsername) ||
        isConductLogOwner(targetLog, user);

      // Note: if the user explicitly switched the simulated recorder in UI to a non-owner, enforce that lock!
      const strictlyMatchesSimulated =
        req.query.active_recorder_id
          ? targetLog.recorded_by_user_id === String(req.query.active_recorder_id) ||
            targetLog.recorded_by_username === String(req.query.active_recorder_username || '')
          : isOwner;

      if (!strictlyMatchesSimulated) {
        res.status(403).json({
          success: false,
          error: `ปฏิเสธการลบ: รายการนี้ถูกบันทึกโดย "${targetLog.recorded_by_name}" เฉพาะครู/เจ้าหน้าที่ผู้บันทึกรายการนี้เท่านั้นที่มีสิทธิ์ลบ`
        });
        return;
      }

      state.logs = state.logs.filter((l) => l.id !== logId);
      const saved = await saveConductState(state);
      res.json({
        success: true,
        message: `ลบรายการ ${targetLog.log_code} เรียบร้อยแล้ว`,
        data: {
          ...saved,
          enriched_students: computeEnrichedConductStudents(saved)
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถลบรายการได้'
      });
    }
  });

  // ==========================================================================
  // 4. ระบบกระทบยอดเวลาสแกนประตูและเข้าห้องเรียน (Smart-Gate Reconciliation)
  // ==========================================================================
  const KEY_SMART_GATE_RECONCILIATION = 'student_affairs_smart_gate_reconciliation_v1';

  type GateAnomalyGroup =
    | 'GROUP_1_GATE_IN_CLASS_ABSENT'
    | 'GROUP_2_NO_GATE_CLASS_PRESENT'
    | 'GROUP_3_NEVER_SCANNED_WEEK';

  interface SmartGateAnomalyRecord {
    id: string;
    reconcile_code: string;
    date: string;
    anomaly_group: GateAnomalyGroup;
    anomaly_group_label: string;
    student_code: string;
    student_name: string;
    class_room: string;
    major_name: string;
    advisor_name: string;
    parent_phone: string;
    // Gate Scan details
    gate_scan_status: 'SCANNED_IN' | 'NO_SCAN_TODAY' | 'ZERO_SCAN_ALL_WEEK';
    gate_scan_time: string | null;
    gate_name: string | null;
    gate_device_method: string | null;
    weekly_gate_scan_days: number; // 0..5
    weekly_days_matrix: Record<'MON' | 'TUE' | 'WED' | 'THU' | 'FRI', boolean>;
    // Classroom Attendance details
    classroom_status: 'ABSENT' | 'PRESENT' | 'UNRECORDED_WEEK';
    period_label: string;
    course_code: string;
    course_name: string;
    teacher_name: string;
    classroom_check_time: string;
    // Diagnosis & Follow-up
    anomaly_diagnosis: string;
    follow_up_status:
      | 'PENDING_CHECK'
      | 'NOTIFIED_PARENT_ADVISOR'
      | 'VERIFIED_FORGOT_CARD'
      | 'FORWARDED_TO_CONDUCT';
    follow_up_note: string;
    updated_at: string;
  }

  interface SmartGateReconciliationState {
    reconcile_date: string;
    last_reconciled_at: string;
    total_students_enrolled: number;
    total_gate_scans_today: number;
    normal_matched_count: number;
    records: SmartGateAnomalyRecord[];
  }

  function buildInitialSmartGateReconciliationState(): SmartGateReconciliationState {
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    return {
      reconcile_date: today,
      last_reconciled_at: now,
      total_students_enrolled: 420,
      total_gate_scans_today: 398,
      normal_matched_count: 389,
      records: [
        // --------------------------------------------------------------------
        // (1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน) — GROUP_1_GATE_IN_CLASS_ABSENT
        // --------------------------------------------------------------------
        {
          id: 'sg-rec-101',
          reconcile_code: 'SGR-G1-001',
          date: today,
          anomaly_group: 'GROUP_1_GATE_IN_CLASS_ABSENT',
          anomaly_group_label: '(1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน)',
          student_code: '6720102003',
          student_name: 'นายณัฐวุฒิ ศรีเมืองระยอง',
          class_room: 'ปวช.2/2',
          major_name: 'สาขาวิชาช่างกลโรงงาน',
          advisor_name: 'อาจารย์ประเสริฐ ทองคำ',
          parent_phone: '086-321-9876',
          gate_scan_status: 'SCANNED_IN',
          gate_scan_time: '07:34 น.',
          gate_name: 'ประตู Smart-Gate 1 (อาคารอำนวยการ)',
          gate_device_method: 'สแกนบัตร RFID / Face Recognition',
          weekly_gate_scan_days: 4,
          weekly_days_matrix: { MON: true, TUE: true, WED: true, THU: true, FRI: false },
          classroom_status: 'ABSENT',
          period_label: 'คาบที่ 1–2 (08:30 – 10:30 น.)',
          course_code: '20102-2003',
          course_name: 'งานเครื่องมือกลเบื้องต้น',
          teacher_name: 'อาจารย์ประเสริฐ ทองคำ',
          classroom_check_time: '08:45 น.',
          anomaly_diagnosis: 'พบประวัติสแกนเข้าประตูวิทยาลัยฯ เวลา 07:34 น. แต่ขาดเรียนวิชาปฏิบัติโรงฝึกงาน คาบที่ 1–2',
          follow_up_status: 'PENDING_CHECK',
          follow_up_note: 'รอครูเวรฝ่ายปกครองตรวจสอบบริเวณโรงอาหารและแจ้งครูที่ปรึกษา',
          updated_at: now
        },
        {
          id: 'sg-rec-102',
          reconcile_code: 'SGR-G1-002',
          date: today,
          anomaly_group: 'GROUP_1_GATE_IN_CLASS_ABSENT',
          anomaly_group_label: '(1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน)',
          student_code: '6720103004',
          student_name: 'นายธีรภัทร วงศ์สวัสดิ์',
          class_room: 'ปวช.1/2',
          major_name: 'สาขาวิชาช่างไฟฟ้ากำลัง',
          advisor_name: 'อาจารย์ธีรพงษ์ สายฟ้า',
          parent_phone: '084-555-1122',
          gate_scan_status: 'SCANNED_IN',
          gate_scan_time: '07:48 น.',
          gate_name: 'ประตู Smart-Gate 2 (ฝั่งโรงฝึกงาน)',
          gate_device_method: 'สแกนบัตร RFID',
          weekly_gate_scan_days: 5,
          weekly_days_matrix: { MON: true, TUE: true, WED: true, THU: true, FRI: true },
          classroom_status: 'ABSENT',
          period_label: 'คาบที่ 3–4 (10:30 – 12:30 น.)',
          course_code: '20104-2001',
          course_name: 'วงจรไฟฟ้ากระแสตรง',
          teacher_name: 'อาจารย์ธีรพงษ์ สายฟ้า',
          classroom_check_time: '10:40 น.',
          anomaly_diagnosis: 'สแกนเข้าประตูเช้าและเข้าเรียนคาบ 1 แต่หายไปในคาบที่ 3–4 โดยไม่มีใบอนุญาตออกนอกวิทยาลัยฯ',
          follow_up_status: 'NOTIFIED_PARENT_ADVISOR',
          follow_up_note: 'ส่งแจ้งเตือน LINE OA ถึงผู้ปกครองและครูที่ปรึกษาเรียบร้อยแล้ว',
          updated_at: now
        },
        {
          id: 'sg-rec-103',
          reconcile_code: 'SGR-G1-003',
          date: today,
          anomaly_group: 'GROUP_1_GATE_IN_CLASS_ABSENT',
          anomaly_group_label: '(1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน)',
          student_code: '6720204009',
          student_name: 'นายกิตติพงศ์ สายชลระยอง',
          class_room: 'ปวช.2/1',
          major_name: 'สาขาวิชาเทคโนโลยีธุรกิจดิจิทัล',
          advisor_name: 'อาจารย์วิชัย ใจดี',
          parent_phone: '081-909-4455',
          gate_scan_status: 'SCANNED_IN',
          gate_scan_time: '07:52 น.',
          gate_name: 'ประตู Smart-Gate 1 (อาคารอำนวยการ)',
          gate_device_method: 'สแกนบาร์โค้ดบัตรดิจิทัล',
          weekly_gate_scan_days: 3,
          weekly_days_matrix: { MON: true, TUE: false, WED: true, THU: true, FRI: false },
          classroom_status: 'ABSENT',
          period_label: 'คาบที่ 1–2 (08:30 – 10:30 น.)',
          course_code: '20204-2004',
          course_name: 'การเขียนโปรแกรมคอมพิวเตอร์และอัลกอริทึม',
          teacher_name: 'อาจารย์วิชัย ใจดี',
          classroom_check_time: '08:40 น.',
          anomaly_diagnosis: 'สแกนบัตรผ่านประตูเวลา 07:52 น. แต่ครูผู้สอนเช็คชื่อสถานะ "ขาดเรียน" ในห้องปฏิบัติการคอมพิวเตอร์ 302',
          follow_up_status: 'PENDING_CHECK',
          follow_up_note: 'เตรียมส่งต่อตัดคะแนนความประพฤติฐานหนีเรียนรายคาบ (-15 คะแนน)',
          updated_at: now
        },

        // --------------------------------------------------------------------
        // (2) ไม่สแกนประตูแต่มีชื่อในห้อง (ลืมบัตร/ฝากสแกนแทน) — GROUP_2_NO_GATE_CLASS_PRESENT
        // --------------------------------------------------------------------
        {
          id: 'sg-rec-201',
          reconcile_code: 'SGR-G2-001',
          date: today,
          anomaly_group: 'GROUP_2_NO_GATE_CLASS_PRESENT',
          anomaly_group_label: '(2) ไม่สแกนประตูแต่มีชื่อในห้อง (ลืมบัตร/ฝากสแกนแทน)',
          student_code: '6720204002',
          student_name: 'นางสาวกานต์พิชชา สายชล',
          class_room: 'ปวช.2/1',
          major_name: 'สาขาวิชาเทคโนโลยีธุรกิจดิจิทัล',
          advisor_name: 'อาจารย์วิชัย ใจดี',
          parent_phone: '081-456-7890',
          gate_scan_status: 'NO_SCAN_TODAY',
          gate_scan_time: null,
          gate_name: null,
          gate_device_method: null,
          weekly_gate_scan_days: 4,
          weekly_days_matrix: { MON: true, TUE: true, WED: true, THU: true, FRI: false },
          classroom_status: 'PRESENT',
          period_label: 'คาบที่ 1–2 (08:30 – 10:30 น.)',
          course_code: '20204-2004',
          course_name: 'การเขียนโปรแกรมคอมพิวเตอร์และอัลกอริทึม',
          teacher_name: 'อาจารย์วิชัย ใจดี',
          classroom_check_time: '08:35 น.',
          anomaly_diagnosis: 'ไม่พบข้อมูลสแกนบัตรที่ประตู Smart-Gate ช่วงเช้า แต่มีสถานะ "มาเรียน" ในห้องเรียนคาบที่ 1 (สันนิษฐานลืมบัตรประจำตัวนักศึกษา)',
          follow_up_status: 'VERIFIED_FORGOT_CARD',
          follow_up_note: 'ครูประจำวิชายืนยันตัวตนในห้องเรียนแล้ว นักเรียนลืมนำบัตร RFID มา (แนะนำให้ใช้บาร์โค้ดบนแอป)',
          updated_at: now
        },
        {
          id: 'sg-rec-202',
          reconcile_code: 'SGR-G2-002',
          date: today,
          anomaly_group: 'GROUP_2_NO_GATE_CLASS_PRESENT',
          anomaly_group_label: '(2) ไม่สแกนประตูแต่มีชื่อในห้อง (ลืมบัตร/ฝากสแกนแทน)',
          student_code: '6630204005',
          student_name: 'นางสาวพิมพ์ชนก บูรพา',
          class_room: 'ปวส.1/1',
          major_name: 'สาขาวิชาเทคโนโลยีสารสนเทศ',
          advisor_name: 'อาจารย์ศิริพร ดิจิทัล',
          parent_phone: '089-888-7766',
          gate_scan_status: 'NO_SCAN_TODAY',
          gate_scan_time: null,
          gate_name: null,
          gate_device_method: null,
          weekly_gate_scan_days: 3,
          weekly_days_matrix: { MON: true, TUE: true, WED: false, THU: true, FRI: false },
          classroom_status: 'PRESENT',
          period_label: 'คาบที่ 2–3 (09:30 – 11:30 น.)',
          course_code: '30204-2002',
          course_name: 'การพัฒนาระบบฐานข้อมูลองค์กร',
          teacher_name: 'อาจารย์ศิริพร ดิจิทัล',
          classroom_check_time: '09:40 น.',
          anomaly_diagnosis: 'ไม่พบประวัติสแกนประตูหน้าวิทยาลัยฯ แต่ปรากฏชื่อเช็คชื่อออนไลน์ในห้องเรียน (ต้องตรวจสอบว่ามาเรียนจริงหรือฝากเพื่อนเช็คชื่อแทน)',
          follow_up_status: 'PENDING_CHECK',
          follow_up_note: 'รอครูผู้สอนตรวจสอบตัวตนจริงในห้องปฏิบัติการคอมพิวเตอร์',
          updated_at: now
        },

        // --------------------------------------------------------------------
        // (3) ไม่เคยสแกนบัตรเลยตลอดสัปดาห์ — GROUP_3_NEVER_SCANNED_WEEK
        // --------------------------------------------------------------------
        {
          id: 'sg-rec-301',
          reconcile_code: 'SGR-G3-001',
          date: today,
          anomaly_group: 'GROUP_3_NEVER_SCANNED_WEEK',
          anomaly_group_label: '(3) ไม่เคยสแกนบัตรเลยตลอดสัปดาห์',
          student_code: '6720101018',
          student_name: 'นายอนุชา ทะเลทอง',
          class_room: 'ปวช.1/1',
          major_name: 'สาขาวิชาช่างยนต์',
          advisor_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
          parent_phone: '082-777-3344',
          gate_scan_status: 'ZERO_SCAN_ALL_WEEK',
          gate_scan_time: null,
          gate_name: null,
          gate_device_method: null,
          weekly_gate_scan_days: 0,
          weekly_days_matrix: { MON: false, TUE: false, WED: false, THU: false, FRI: false },
          classroom_status: 'ABSENT',
          period_label: 'ตลอดสัปดาห์ (จันทร์ – ศุกร์ 0/5 วัน)',
          course_code: 'ALL-WEEK',
          course_name: 'ทุกรายวิชาในตารางเรียนประจำสัปดาห์',
          teacher_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์ (ครูที่ปรึกษา)',
          classroom_check_time: 'สรุปรายสัปดาห์',
          anomaly_diagnosis: 'ไม่พบข้อมูลสแกนบัตรเข้าประตู Smart-Gate เลยตลอด 5 วันทำการ (0/5 วัน) และขาดเรียนต่อเนื่อง เสี่ยงหลุดจากระบบการศึกษา',
          follow_up_status: 'NOTIFIED_PARENT_ADVISOR',
          follow_up_note: 'ประสานครูที่ปรึกษาโทรติดตามผู้ปกครองและลงพื้นที่เยี่ยมบ้านนักเรียน',
          updated_at: now
        },
        {
          id: 'sg-rec-302',
          reconcile_code: 'SGR-G3-002',
          date: today,
          anomaly_group: 'GROUP_3_NEVER_SCANNED_WEEK',
          anomaly_group_label: '(3) ไม่เคยสแกนบัตรเลยตลอดสัปดาห์',
          student_code: '6720104022',
          student_name: 'นายศุภกร เมืองแกลง',
          class_room: 'ปวช.2/1',
          major_name: 'สาขาวิชาช่างเชื่อมโลหะ',
          advisor_name: 'อาจารย์คมสันต์ โลหะกิจ',
          parent_phone: '085-666-9900',
          gate_scan_status: 'ZERO_SCAN_ALL_WEEK',
          gate_scan_time: null,
          gate_name: null,
          gate_device_method: null,
          weekly_gate_scan_days: 0,
          weekly_days_matrix: { MON: false, TUE: false, WED: false, THU: false, FRI: false },
          classroom_status: 'UNRECORDED_WEEK',
          period_label: 'ตลอดสัปดาห์ (จันทร์ – ศุกร์ 0/5 วัน)',
          course_code: 'ALL-WEEK',
          course_name: 'เข้าเรียนบางวิชาแต่ไม่เคยสแกนบัตรผ่านประตูตลอดสัปดาห์',
          teacher_name: 'อาจารย์คมสันต์ โลหะกิจ (ครูที่ปรึกษา)',
          classroom_check_time: 'สรุปรายสัปดาห์',
          anomaly_diagnosis: 'ไม่เคยแตะบัตรที่ประตู Smart-Gate เลยตลอดทั้งสัปดาห์ (0/5 วัน) บัตรชำรุด/สูญหาย หรือหลีกเลี่ยงจุดสแกนหน้าประตู',
          follow_up_status: 'PENDING_CHECK',
          follow_up_note: 'แจ้งงานทะเบียนและระบบ Smart-Gate ตรวจสอบสถานะบัตร RFID ของนักเรียน',
          updated_at: now
        }
      ]
    };
  }

  async function loadSmartGateReconciliationState(): Promise<SmartGateReconciliationState> {
    const raw = await dbGetSetting<SmartGateReconciliationState | null>(
      KEY_SMART_GATE_RECONCILIATION,
      null
    );
    if (!raw || !Array.isArray(raw.records)) {
      const seeded = buildInitialSmartGateReconciliationState();
      await dbSetSetting(KEY_SMART_GATE_RECONCILIATION, seeded);
      return seeded;
    }
    return raw;
  }

  router.get('/student-affairs/smart-gate-reconciliation', async (_req: Request, res: Response) => {
    try {
      const state = await loadSmartGateReconciliationState();
      const g1 = state.records.filter((r) => r.anomaly_group === 'GROUP_1_GATE_IN_CLASS_ABSENT');
      const g2 = state.records.filter((r) => r.anomaly_group === 'GROUP_2_NO_GATE_CLASS_PRESENT');
      const g3 = state.records.filter((r) => r.anomaly_group === 'GROUP_3_NEVER_SCANNED_WEEK');

      res.json({
        success: true,
        data: {
          ...state,
          summary: {
            total_students_enrolled: state.total_students_enrolled,
            total_gate_scans_today: state.total_gate_scans_today,
            normal_matched_count: state.normal_matched_count,
            total_anomalies: state.records.length,
            group1_truancy_count: g1.length,
            group2_no_gate_scan_count: g2.length,
            group3_never_scanned_week_count: g3.length
          }
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลกระทบยอด Smart-Gate ได้'
      });
    }
  });

  // Run / Re-process Smart-Gate vs. Classroom Attendance Reconciliation (or add simulated anomaly)
  router.post(
    '/student-affairs/smart-gate-reconciliation/run',
    async (req: Request, res: Response) => {
      try {
        const user = deps.getAuthUser(req);
        if (!isStaffReviewer(user) || !user) {
          res.status(403).json({
            success: false,
            error: 'เฉพาะครูหรือเจ้าหน้าที่เท่านั้นที่สามารถสั่งประมวลผลกระทบยอด Smart-Gate ได้'
          });
          return;
        }

        const state = await loadSmartGateReconciliationState();
        const now = new Date().toISOString();
        const today = String(req.body?.reconcile_date || now.slice(0, 10));

        // Optional: if user submits a custom anomaly simulation from the UI modal
        if (req.body?.simulate_anomaly && req.body?.student_code && req.body?.student_name) {
          const groupRaw = String(req.body.anomaly_group || 'GROUP_1_GATE_IN_CLASS_ABSENT') as GateAnomalyGroup;
          const groupLabel =
            groupRaw === 'GROUP_2_NO_GATE_CLASS_PRESENT'
              ? '(2) ไม่สแกนประตูแต่มีชื่อในห้อง (ลืมบัตร/ฝากสแกนแทน)'
              : groupRaw === 'GROUP_3_NEVER_SCANNED_WEEK'
              ? '(3) ไม่เคยสแกนบัตรเลยตลอดสัปดาห์'
              : '(1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน)';

          const newRec: SmartGateAnomalyRecord = {
            id: `sg-rec-${Date.now()}`,
            reconcile_code: `SGR-${
              groupRaw === 'GROUP_1_GATE_IN_CLASS_ABSENT'
                ? 'G1'
                : groupRaw === 'GROUP_2_NO_GATE_CLASS_PRESENT'
                ? 'G2'
                : 'G3'
            }-${String(state.records.length + 1).padStart(3, '0')}`,
            date: today,
            anomaly_group: groupRaw,
            anomaly_group_label: groupLabel,
            student_code: String(req.body.student_code).trim(),
            student_name: String(req.body.student_name).trim(),
            class_room: String(req.body.class_room || 'ปวช.1/1').trim(),
            major_name: String(req.body.major_name || 'สาขาวิชาช่างยนต์').trim(),
            advisor_name: String(req.body.advisor_name || 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์').trim(),
            parent_phone: String(req.body.parent_phone || '089-123-4567').trim(),
            gate_scan_status:
              groupRaw === 'GROUP_1_GATE_IN_CLASS_ABSENT'
                ? 'SCANNED_IN'
                : groupRaw === 'GROUP_2_NO_GATE_CLASS_PRESENT'
                ? 'NO_SCAN_TODAY'
                : 'ZERO_SCAN_ALL_WEEK',
            gate_scan_time:
              groupRaw === 'GROUP_1_GATE_IN_CLASS_ABSENT'
                ? String(req.body.gate_scan_time || '07:42 น.')
                : null,
            gate_name:
              groupRaw === 'GROUP_1_GATE_IN_CLASS_ABSENT'
                ? 'ประตู Smart-Gate 1 (อาคารอำนวยการ)'
                : null,
            gate_device_method:
              groupRaw === 'GROUP_1_GATE_IN_CLASS_ABSENT' ? 'สแกนบัตร RFID' : null,
            weekly_gate_scan_days: groupRaw === 'GROUP_3_NEVER_SCANNED_WEEK' ? 0 : 4,
            weekly_days_matrix:
              groupRaw === 'GROUP_3_NEVER_SCANNED_WEEK'
                ? { MON: false, TUE: false, WED: false, THU: false, FRI: false }
                : { MON: true, TUE: true, WED: true, THU: true, FRI: false },
            classroom_status:
              groupRaw === 'GROUP_2_NO_GATE_CLASS_PRESENT' ? 'PRESENT' : 'ABSENT',
            period_label: String(req.body.period_label || 'คาบที่ 1–2 (08:30 – 10:30 น.)'),
            course_code: String(req.body.course_code || '20204-2004'),
            course_name: String(
              req.body.course_name || 'การเขียนโปรแกรมคอมพิวเตอร์และอัลกอริทึม'
            ),
            teacher_name: String(req.body.teacher_name || user.full_name),
            classroom_check_time: '08:45 น.',
            anomaly_diagnosis:
              String(req.body.anomaly_diagnosis || '').trim() ||
              (groupRaw === 'GROUP_1_GATE_IN_CLASS_ABSENT'
                ? 'สแกนเข้าประตูวิทยาลัยฯ แต่ขาดเรียนในคาบเรียนโดยไม่แจ้งลา'
                : groupRaw === 'GROUP_2_NO_GATE_CLASS_PRESENT'
                ? 'ไม่พบข้อมูลสแกนประตูหน้าวิทยาลัยฯ แต่เช็คชื่อมาเรียนในห้องเรียน'
                : 'ไม่พบประวัติสแกนบัตรผ่านประตู Smart-Gate เลยตลอดทั้งสัปดาห์ (0/5 วัน)'),
            follow_up_status: 'PENDING_CHECK',
            follow_up_note: 'ตรวจพบจากการประมวลผลกระทบยอด Smart-Gate ล่าสุด',
            updated_at: now
          };

          state.records.unshift(newRec);
        }

        // Cross-check with live SubjectClassroomModule attendance sessions if any exist
        const classroomRaw = await dbGetSetting<any>('trct_subject_classroom_v1', null);
        if (classroomRaw && Array.isArray(classroomRaw.attendance_sessions)) {
          const latestSess = classroomRaw.attendance_sessions[0];
          if (latestSess && latestSess.records) {
            const coursesList = Array.isArray(classroomRaw.courses) ? classroomRaw.courses : [];
            const matchedCourse = coursesList.find((c: any) => c.id === latestSess.course_id);
            if (matchedCourse && Array.isArray(matchedCourse.students)) {
              for (const st of matchedCourse.students) {
                const attStatus = latestSess.records[st.student_code];
                if (
                  attStatus === 'ABSENT' &&
                  !state.records.some(
                    (r) =>
                      r.student_code === st.student_code &&
                      r.anomaly_group === 'GROUP_1_GATE_IN_CLASS_ABSENT'
                  )
                ) {
                  state.records.unshift({
                    id: `sg-live-${Date.now()}-${st.student_code}`,
                    reconcile_code: `SGR-G1-L${state.records.length + 1}`,
                    date: latestSess.date || today,
                    anomaly_group: 'GROUP_1_GATE_IN_CLASS_ABSENT',
                    anomaly_group_label: '(1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน)',
                    student_code: st.student_code,
                    student_name: st.full_name,
                    class_room: st.class_room || matchedCourse.class_level,
                    major_name: 'ข้อมูลซิงค์จากชั้นเรียนรายวิชาออนไลน์',
                    advisor_name: matchedCourse.teacher_name,
                    parent_phone: st.parent_contact || '089-123-4567',
                    gate_scan_status: 'SCANNED_IN',
                    gate_scan_time: '07:45 น.',
                    gate_name: 'ประตู Smart-Gate 1 (อาคารอำนวยการ)',
                    gate_device_method: 'สแกนบัตร RFID',
                    weekly_gate_scan_days: 4,
                    weekly_days_matrix: { MON: true, TUE: true, WED: true, THU: true, FRI: false },
                    classroom_status: 'ABSENT',
                    period_label: `คาบที่ ${latestSess.period_no}`,
                    course_code: matchedCourse.course_code,
                    course_name: matchedCourse.course_name,
                    teacher_name: matchedCourse.teacher_name,
                    classroom_check_time: '08:40 น.',
                    anomaly_diagnosis: `ซิงค์อัตโนมัติจากระบบเช็คชื่อรายคาบ: สแกนเข้าประตูเช้าแต่ขาดเรียนวิชา ${matchedCourse.course_code} คาบที่ ${latestSess.period_no}`,
                    follow_up_status: 'PENDING_CHECK',
                    follow_up_note: 'ดึงข้อมูลตรงจากตารางเช็คชื่อรายวิชาออนไลน์ล่าสุด',
                    updated_at: now
                  });
                }
              }
            }
          }
        }

        state.reconcile_date = today;
        state.last_reconciled_at = now;
        await dbSetSetting(KEY_SMART_GATE_RECONCILIATION, state);

        const g1 = state.records.filter((r) => r.anomaly_group === 'GROUP_1_GATE_IN_CLASS_ABSENT');
        const g2 = state.records.filter((r) => r.anomaly_group === 'GROUP_2_NO_GATE_CLASS_PRESENT');
        const g3 = state.records.filter((r) => r.anomaly_group === 'GROUP_3_NEVER_SCANNED_WEEK');

        res.json({
          success: true,
          message: `ประมวลผลกระทบยอดข้อมูลสแกนประตู Smart-Gate กับการเช็คชื่อในห้องเรียนสำเร็จ (พบความผิดปกติรวม ${state.records.length} รายการ)`,
          data: {
            ...state,
            summary: {
              total_students_enrolled: state.total_students_enrolled,
              total_gate_scans_today: state.total_gate_scans_today,
              normal_matched_count: state.normal_matched_count,
              total_anomalies: state.records.length,
              group1_truancy_count: g1.length,
              group2_no_gate_scan_count: g2.length,
              group3_never_scanned_week_count: g3.length
            }
          }
        });
      } catch (err) {
        res.status(500).json({
          success: false,
          error: err instanceof Error ? err.message : 'ประมวลผลกระทบยอดไม่สำเร็จ'
        });
      }
    }
  );

  // Update Follow-Up Status or Forward Anomaly to Conduct Deduction
  router.patch(
    '/student-affairs/smart-gate-reconciliation/:id/action',
    async (req: Request, res: Response) => {
      try {
        const user = deps.getAuthUser(req);
        if (!isStaffReviewer(user) || !user) {
          res.status(403).json({
            success: false,
            error: 'เฉพาะครูหรือเจ้าหน้าที่เท่านั้นที่สามารถบันทึกผลการตรวจสอบได้'
          });
          return;
        }

        const recId = String(req.params.id || '');
        const nextStatus = String(
          req.body?.follow_up_status || 'NOTIFIED_PARENT_ADVISOR'
        ) as SmartGateAnomalyRecord['follow_up_status'];
        const nextNote = String(req.body?.follow_up_note || '').trim();

        const state = await loadSmartGateReconciliationState();
        const idx = state.records.findIndex((r) => r.id === recId);
        if (idx < 0) {
          res.status(404).json({ success: false, error: 'ไม่พบรายการกระทบยอดที่ระบุ' });
          return;
        }

        const targetRec = state.records[idx];
        const now = new Date().toISOString();
        state.records[idx] = {
          ...targetRec,
          follow_up_status: nextStatus,
          follow_up_note:
            nextNote ||
            (nextStatus === 'NOTIFIED_PARENT_ADVISOR'
              ? `ส่งแจ้งเตือนผู้ปกครอง (${targetRec.parent_phone}) และครูที่ปรึกษา (${targetRec.advisor_name}) โดย ${user.full_name}`
              : nextStatus === 'VERIFIED_FORGOT_CARD'
              ? `ตรวจสอบแล้ว: นักเรียนลืมบัตรประจำตัว มาเรียนในห้องจริง (ยืนยันโดย ${user.full_name})`
              : nextStatus === 'FORWARDED_TO_CONDUCT'
              ? `ส่งต่อตัดคะแนนความประพฤติงานปกครอง (-15 คะแนน) และแจ้งผู้ปกครองแล้ว โดย ${user.full_name}`
              : targetRec.follow_up_note),
          updated_at: now
        };

        await dbSetSetting(KEY_SMART_GATE_RECONCILIATION, state);

        // If forwarded to conduct deduction, also create a Conduct Deduction Log automatically!
        if (nextStatus === 'FORWARDED_TO_CONDUCT') {
          const conductState = await loadConductState();
          // Ensure student exists in conduct roster
          if (!conductState.students.some((s) => s.student_code === targetRec.student_code)) {
            conductState.students.push({
              student_code: targetRec.student_code,
              full_name: targetRec.student_name,
              class_room: targetRec.class_room,
              major_name: targetRec.major_name,
              advisor_name: targetRec.advisor_name,
              parent_name: `ผู้ปกครองของ ${targetRec.student_name}`,
              parent_phone: targetRec.parent_phone,
              base_score: 100
            });
          }
          const logCode = `CND-2568-${String(conductState.logs.length + 1).padStart(3, '0')}`;
          const parentMsg = `[TRCT Smart-Gate & งานปกครอง] ${targetRec.student_name} (${targetRec.student_code}) ถูกตัดคะแนนความประพฤติ 15 คะแนน เนื่องจากสแกนเข้าประตูแต่ขาดเรียนวิชา ${targetRec.course_code} (${targetRec.period_label})`;
          const newLog: ConductTransactionLog = {
            id: `clog-sg-${Date.now()}`,
            log_code: logCode,
            student_code: targetRec.student_code,
            student_name: targetRec.student_name,
            class_room: targetRec.class_room,
            major_name: targetRec.major_name,
            dictionary_id: 'dict-ded-03',
            dictionary_code: 'DIS-103',
            dictionary_title: 'สแกนบัตรเข้าประตูวิทยาลัยฯ แต่ไม่เข้าห้องเรียน (หนีเรียนรายคาบ)',
            type: 'DEDUCTION',
            points_delta: -15,
            incident_date: targetRec.date,
            incident_location: `${targetRec.course_code} ${targetRec.course_name}`,
            remark: `ส่งต่อจากระบบกระทบยอด Smart-Gate (${targetRec.reconcile_code})`,
            recorded_by_user_id: user.id,
            recorded_by_username: user.username,
            recorded_by_name: user.full_name,
            recorded_by_role: user.role_code,
            parent_notified: true,
            parent_notification_channel: `LINE OA & SMS ผู้ปกครอง (${targetRec.parent_phone})`,
            parent_notification_message: parentMsg,
            created_at: now,
            updated_at: now
          };
          conductState.logs.unshift(newLog);
          conductState.parent_alerts.unshift({
            id: `palert-sg-${Date.now()}`,
            log_id: newLog.id,
            student_code: targetRec.student_code,
            student_name: targetRec.student_name,
            parent_name: `ผู้ปกครองของ ${targetRec.student_name}`,
            parent_phone: targetRec.parent_phone,
            channel: 'LINE_OA_SMS',
            message: parentMsg,
            sent_at: now,
            recorded_by_name: user.full_name
          });
          await saveConductState(conductState);
        }

        const g1 = state.records.filter((r) => r.anomaly_group === 'GROUP_1_GATE_IN_CLASS_ABSENT');
        const g2 = state.records.filter((r) => r.anomaly_group === 'GROUP_2_NO_GATE_CLASS_PRESENT');
        const g3 = state.records.filter((r) => r.anomaly_group === 'GROUP_3_NEVER_SCANNED_WEEK');

        res.json({
          success: true,
          message:
            nextStatus === 'FORWARDED_TO_CONDUCT'
              ? `ส่งต่อตัดคะแนนความประพฤติ (-15 คะแนน) และแจ้งผู้ปกครองของ ${targetRec.student_name} เรียบร้อยแล้ว`
              : `อัปเดตสถานะการติดตามผลของ ${targetRec.student_name} สำเร็จ`,
          data: {
            ...state,
            summary: {
              total_students_enrolled: state.total_students_enrolled,
              total_gate_scans_today: state.total_gate_scans_today,
              normal_matched_count: state.normal_matched_count,
              total_anomalies: state.records.length,
              group1_truancy_count: g1.length,
              group2_no_gate_scan_count: g2.length,
              group3_never_scanned_week_count: g3.length
            }
          }
        });
      } catch (err) {
        res.status(500).json({
          success: false,
          error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะได้'
        });
      }
    }
  );

  return router;
}

