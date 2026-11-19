/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: กลุ่มงานบริหารทรัพยากร / งานบุคคล (HR & E-Recruitment Portal)
 * 1. ระบบรับสมัครบุคลากรออนไลน์ (E-Recruitment) — 3 หมวดหมู่ตำแหน่ง + สมัครงานแนบไฟล์ + คัดกรอง/นัดสัมภาษณ์/ประกาศผล
 * 2. ระบบอัปเดตข้อมูลทะเบียนประวัติและบัญชีเงินเดือน (HR Self-Service) — อัปเดตข้อมูลส่วนตัว + Change Log + คิวตรวจงานบุคคล
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface HrPortalRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

// ============================================================================
// 1. E-Recruitment Types
// ============================================================================
export type RecruitmentCategory =
  | 'TEACHER_BY_MAJOR'
  | 'SPECIALIST_LECTURER'
  | 'SUPPORT_STAFF';

export type RecruitmentStage =
  | 'SUBMITTED'
  | 'SCREENING'
  | 'INTERVIEW_SCHEDULED'
  | 'PASSED_SELECTED'
  | 'NOT_SELECTED';

export interface HrUploadedFile {
  label: string;
  file_name: string;
  size_label: string;
  data_url?: string | null;
}

export interface RecruitmentJobOpening {
  id: string;
  job_code: string;
  category: RecruitmentCategory;
  category_label: string;
  major_or_unit: string;
  position_title: string;
  employment_type: string;
  salary_range: string;
  positions_count: number;
  deadline_date: string;
  qualifications: string[];
  status: 'OPEN' | 'CLOSED';
  created_at: string;
}

export interface RecruitmentApplication {
  id: string;
  app_code: string;
  job_id: string;
  job_code: string;
  job_title: string;
  category: RecruitmentCategory;
  category_label: string;
  major_or_unit: string;
  applicant_name: string;
  citizen_id: string;
  phone: string;
  email: string;
  highest_education: string;
  graduated_major: string;
  institution_name: string;
  experience_years: number;
  teaching_license_no?: string | null;
  cover_note: string;
  resume_file?: HrUploadedFile | null;
  education_file?: HrUploadedFile | null;
  stage: RecruitmentStage;
  interview_date?: string | null;
  interview_time?: string | null;
  interview_location?: string | null;
  hr_note?: string | null;
  submitted_at: string;
  updated_at: string;
}

// ============================================================================
// 2. HR Self-Service Profile & Change Log Types
// ============================================================================
export interface AdditionalEducationEntry {
  id: string;
  degree_level: string;
  major: string;
  institution: string;
  graduated_year: string;
  certificate_file?: HrUploadedFile | null;
}

export interface StaffSelfServiceProfile {
  user_id: string;
  employee_code: string;
  full_name: string;
  position_title: string;
  department_name: string;
  bank_name: string;
  bank_branch: string;
  bank_account_no: string;
  bank_account_name: string;
  bookbank_file?: HrUploadedFile | null;
  phone: string;
  email: string;
  current_address: string;
  emergency_contact_name: string;
  emergency_contact_relation: string;
  emergency_contact_phone: string;
  additional_education: AdditionalEducationEntry[];
  last_updated_at: string;
  hr_verification_status: 'VERIFIED' | 'PENDING_HR_VERIFY' | 'NEEDS_REVISION';
}

export interface ProfileFieldDiff {
  field_key: string;
  field_label: string;
  old_value: string;
  new_value: string;
}

export interface HrSelfServiceChangeLog {
  id: string;
  log_code: string;
  user_id: string;
  employee_code: string;
  staff_name: string;
  department_name: string;
  changed_fields: ProfileFieldDiff[];
  staff_note?: string | null;
  status: 'PENDING_HR_VERIFY' | 'VERIFIED' | 'NEEDS_REVISION';
  hr_reviewer_name?: string | null;
  hr_review_note?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

const KEY_RECRUITMENT_JOBS = 'hr_recruitment_jobs_v1';
const KEY_RECRUITMENT_APPS = 'hr_recruitment_applications_v1';
const KEY_HR_PROFILES = 'hr_self_service_profiles_v1';
const KEY_HR_CHANGE_LOGS = 'hr_self_service_change_logs_v1';

const RECRUITMENT_CATEGORY_LABELS: Record<RecruitmentCategory, string> = {
  TEACHER_BY_MAJOR: 'ครูผู้สอน (แยกตามสาขาวิชา)',
  SPECIALIST_LECTURER: 'ผู้เชี่ยวชาญ / วิทยากรพิเศษ',
  SUPPORT_STAFF: 'บุคลากรสายงานสนับสนุน'
};

const DEFAULT_RECRUITMENT_JOBS: RecruitmentJobOpening[] = [
  {
    id: 'job-t-auto-01',
    job_code: 'REC-2569-01',
    category: 'TEACHER_BY_MAJOR',
    category_label: RECRUITMENT_CATEGORY_LABELS.TEACHER_BY_MAJOR,
    major_or_unit: 'สาขาวิชาช่างยนต์และยานยนต์ไฟฟ้า (EV)',
    position_title: 'ครูผู้สอน สาขาวิชาช่างยนต์ / เทคโนโลยียานยนต์ไฟฟ้า',
    employment_type: 'พนักงานจ้างตามภารกิจ (อบจ.ระยอง)',
    salary_range: '18,000 – 22,500 บาท/เดือน',
    positions_count: 2,
    deadline_date: '2026-12-20',
    qualifications: [
      'วุฒิปริญญาตรี ครุศาสตร์อุตสาหกรรมบัณฑิต (ค.อ.บ.) หรือวิศวกรรมศาสตรบัณฑิต (วศ.บ.) สาขาเครื่องกล/ยานยนต์',
      'มีใบอนุญาตประกอบวิชาชีพครู หรือหนังสืออนุญาตให้ประกอบวิชาชีพครูโดยไม่มีใบอนุญาตฯ',
      'สามารถถ่ายทอดภาคปฏิบัติเครื่องยนต์สมัยใหม่และระบบยานยนต์ไฟฟ้า EV ได้'
    ],
    status: 'OPEN',
    created_at: '2026-11-01T08:00:00.000Z'
  },
  {
    id: 'job-t-it-02',
    job_code: 'REC-2569-02',
    category: 'TEACHER_BY_MAJOR',
    category_label: RECRUITMENT_CATEGORY_LABELS.TEACHER_BY_MAJOR,
    major_or_unit: 'สาขาวิชาเทคโนโลยีสารสนเทศ',
    position_title: 'ครูผู้สอน สาขาวิชาเทคโนโลยีสารสนเทศและเครือข่ายคอมพิวเตอร์',
    employment_type: 'พนักงานจ้างตามภารกิจ (อบจ.ระยอง)',
    salary_range: '18,000 – 22,500 บาท/เดือน',
    positions_count: 1,
    deadline_date: '2026-12-22',
    qualifications: [
      'วุฒิปริญญาตรี สาขาเทคโนโลยีสารสนเทศ วิทยาการคอมพิวเตอร์ หรือวิศวกรรมคอมพิวเตอร์',
      'มีความเชี่ยวชาญด้านพัฒนาเว็บแอปพลิเคชัน ฐานข้อมูล และระบบเครือข่ายคอมพิวเตอร์',
      'มีใบประกอบวิชาชีพครูหรือมีประสบการณ์สอนระดับอาชีวศึกษาจะพิจารณาเป็นพิเศษ'
    ],
    status: 'OPEN',
    created_at: '2026-11-02T08:00:00.000Z'
  },
  {
    id: 'job-spec-03',
    job_code: 'REC-2569-03',
    category: 'SPECIALIST_LECTURER',
    category_label: RECRUITMENT_CATEGORY_LABELS.SPECIALIST_LECTURER,
    major_or_unit: 'ศูนย์ความเป็นเลิศอาชีวศึกษา (EEC Automation & Robotics)',
    position_title: 'ผู้เชี่ยวชาญ / วิทยากรพิเศษ ด้านระบบอัตโนมัติ PLC และหุ่นยนต์อุตสาหกรรม',
    employment_type: 'จ้างเหมาบริการวิทยากรพิเศษ (รายชั่วโมง/รายภาคเรียน)',
    salary_range: '800 – 1,200 บาท/ชั่วโมง (ตามคุณวุฒิ)',
    positions_count: 2,
    deadline_date: '2026-12-28',
    qualifications: [
      'เป็นผู้เชี่ยวชาญหรือวิศวกรในสถานประกอบการอุตสาหกรรมที่มีประสบการณ์ไม่น้อยกว่า 5 ปี',
      'สามารถจัดทำใบงานฝึกปฏิบัติระบบ PLC, SCADA และแขนกลอุตสาหกรรมสำหรับนักศึกษา ปวส.',
      'มีหนังสือรับรองประสบการณ์ทำงานหรือผลงานวิชาชีพที่ตรวจสอบได้'
    ],
    status: 'OPEN',
    created_at: '2026-11-04T08:00:00.000Z'
  },
  {
    id: 'job-supp-04',
    job_code: 'REC-2569-04',
    category: 'SUPPORT_STAFF',
    category_label: RECRUITMENT_CATEGORY_LABELS.SUPPORT_STAFF,
    major_or_unit: 'กลุ่มงานบริหารทรัพยากร (งานการเงิน บัญชี และพัสดุ)',
    position_title: 'นักวิชาการพัสดุ / เจ้าหน้าที่บริหารงานทั่วไป (สายสนับสนุน)',
    employment_type: 'พนักงานจ้างทั่วไป / พนักงานจ้างตามภารกิจ',
    salary_range: '15,000 – 18,000 บาท/เดือน',
    positions_count: 1,
    deadline_date: '2026-12-25',
    qualifications: [
      'วุฒิปริญญาตรี สาขาการบัญชี บริหารธุรกิจ รัฐประศาสนศาสตร์ หรือสาขาที่เกี่ยวข้อง',
      'มีความรู้ความเข้าใจระเบียบกระทรวงการคลังว่าด้วยการจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ (e-GP)',
      'สามารถใช้โปรแกรมสำนักงานและระบบสารสนเทศบริหารงานบุคคล/พัสดุได้เป็นอย่างดี'
    ],
    status: 'OPEN',
    created_at: '2026-11-05T08:00:00.000Z'
  }
];

const DEFAULT_RECRUITMENT_APPS: RecruitmentApplication[] = [
  {
    id: 'recapp-01',
    app_code: 'APP-HR-2569-001',
    job_id: 'job-t-auto-01',
    job_code: 'REC-2569-01',
    job_title: DEFAULT_RECRUITMENT_JOBS[0].position_title,
    category: 'TEACHER_BY_MAJOR',
    category_label: RECRUITMENT_CATEGORY_LABELS.TEACHER_BY_MAJOR,
    major_or_unit: DEFAULT_RECRUITMENT_JOBS[0].major_or_unit,
    applicant_name: 'นายธนกฤต วิศวกรรมดี',
    citizen_id: '1219900234567',
    phone: '089-771-4520',
    email: 'thanakrit.eng@example.com',
    highest_education: 'ปริญญาตรี ค.อ.บ. (ครุศาสตร์อุตสาหกรรมบัณฑิต)',
    graduated_major: 'วิศวกรรมเครื่องกลและยานยนต์',
    institution_name: 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
    experience_years: 3,
    teaching_license_no: '6410900188421',
    cover_note: 'มีประสบการณ์สอนปฏิบัติเครื่องยนต์และระบบไฮบริด/EV ในสถานศึกษาอาชีวศึกษา 3 ปี พร้อมเริ่มปฏิบัติงานทันที',
    resume_file: { label: 'เรซูเม่ (Resume / CV)', file_name: 'Resume_Thanakrit_EV.pdf', size_label: '540 KB' },
    education_file: { label: 'วุฒิการศึกษา / ใบประกอบวิชาชีพ', file_name: 'Transcript_License_Thanakrit.pdf', size_label: '820 KB' },
    stage: 'INTERVIEW_SCHEDULED',
    interview_date: '2026-12-05',
    interview_time: '09:30 น.',
    interview_location: 'ห้องประชุมตากสิน 1 ชั้น 2 อาคารอำนวยการ (พร้อมสอบสอน 15 นาที)',
    hr_note: 'ผ่านการคัดกรองคุณสมบัติและเอกสารครบถ้วน นัดสอบสัมภาษณ์และสาธิตการสอน',
    submitted_at: '2026-11-10T09:15:00.000Z',
    updated_at: '2026-11-15T11:00:00.000Z'
  },
  {
    id: 'recapp-02',
    app_code: 'APP-HR-2569-002',
    job_id: 'job-spec-03',
    job_code: 'REC-2569-03',
    job_title: DEFAULT_RECRUITMENT_JOBS[2].position_title,
    category: 'SPECIALIST_LECTURER',
    category_label: RECRUITMENT_CATEGORY_LABELS.SPECIALIST_LECTURER,
    major_or_unit: DEFAULT_RECRUITMENT_JOBS[2].major_or_unit,
    applicant_name: 'นายศุภชัย ออโตเมชัน',
    citizen_id: '1219900556677',
    phone: '081-945-8821',
    email: 'supachai.plc@example.com',
    highest_education: 'ปริญญาโท วศ.ม. (วิศวกรรมไฟฟ้าและระบบควบคุม)',
    graduated_major: 'วิศวกรรมระบบอัตโนมัติและหุ่นยนต์',
    institution_name: 'สถาบันเทคโนโลยีพระจอมเกล้าเจ้าคุณทหารลาดกระบัง',
    experience_years: 9,
    teaching_license_no: null,
    cover_note: 'หัวหน้าทีมวิศวกรระบบ PLC Siemens / Mitsubishi นิคมอุตสาหกรรมมาบตาพุด ประสงค์เป็นวิทยากรพิเศษถ่ายทอดทักษะนักศึกษา ปวส.',
    resume_file: { label: 'เรซูเม่ (Resume / CV)', file_name: 'CV_Supachai_Automation.pdf', size_label: '680 KB' },
    education_file: { label: 'วุฒิการศึกษา / หนังสือรับรองประสบการณ์', file_name: 'Cert_Supachai_MEng.pdf', size_label: '910 KB' },
    stage: 'PASSED_SELECTED',
    interview_date: '2026-11-12',
    interview_time: '13:30 น.',
    interview_location: 'ห้องประชุมผู้บริหาร อาคารอำนวยการ',
    hr_note: 'ผ่านการคัดเลือกเป็นผู้เชี่ยวชาญ/วิทยากรพิเศษ ลำดับที่ 1 ให้มารายงานตัวทำสัญญาจ้างภายในวันที่ 30 พ.ย. 2569',
    submitted_at: '2026-11-06T10:20:00.000Z',
    updated_at: '2026-11-16T14:30:00.000Z'
  },
  {
    id: 'recapp-03',
    app_code: 'APP-HR-2569-003',
    job_id: 'job-supp-04',
    job_code: 'REC-2569-04',
    job_title: DEFAULT_RECRUITMENT_JOBS[3].position_title,
    category: 'SUPPORT_STAFF',
    category_label: RECRUITMENT_CATEGORY_LABELS.SUPPORT_STAFF,
    major_or_unit: DEFAULT_RECRUITMENT_JOBS[3].major_or_unit,
    applicant_name: 'นางสาวปาริชาติ จัดซื้อคล่อง',
    citizen_id: '1219900889900',
    phone: '094-221-6712',
    email: 'parichat.procure@example.com',
    highest_education: 'ปริญญาตรี บช.บ. (บัญชีบัณฑิต)',
    graduated_major: 'การบัญชี',
    institution_name: 'มหาวิทยาลัยบูรพา',
    experience_years: 4,
    teaching_license_no: null,
    cover_note: 'มีประสบการณ์จัดซื้อจัดจ้างระบบ e-GP หน่วยงานท้องถิ่น 4 ปี และจัดทำทะเบียนครุภัณฑ์ประจำปี',
    resume_file: { label: 'เรซูเม่ (Resume / CV)', file_name: 'Resume_Parichat_eGP.pdf', size_label: '410 KB' },
    education_file: { label: 'วุฒิการศึกษา', file_name: 'Degree_Parichat_BUU.pdf', size_label: '590 KB' },
    stage: 'PASSED_SELECTED',
    interview_date: '2026-11-14',
    interview_time: '10:00 น.',
    interview_location: 'ห้องประชุมตากสิน 2 อาคารอำนวยการ',
    hr_note: 'ผ่านการคัดเลือกตำแหน่งนักวิชาการพัสดุ ลำดับที่ 1 รายงานตัวที่งานบุคลากร วันที่ 1 ธ.ค. 2569 เวลา 08:30 น.',
    submitted_at: '2026-11-08T14:10:00.000Z',
    updated_at: '2026-11-17T10:00:00.000Z'
  },
  {
    id: 'recapp-04',
    app_code: 'APP-HR-2569-004',
    job_id: 'job-t-it-02',
    job_code: 'REC-2569-02',
    job_title: DEFAULT_RECRUITMENT_JOBS[1].position_title,
    category: 'TEACHER_BY_MAJOR',
    category_label: RECRUITMENT_CATEGORY_LABELS.TEACHER_BY_MAJOR,
    major_or_unit: DEFAULT_RECRUITMENT_JOBS[1].major_or_unit,
    applicant_name: 'นางสาวกมลชนก พัฒนาซอฟต์แวร์',
    citizen_id: '1219900334455',
    phone: '086-412-9090',
    email: 'kamonchanok.it@example.com',
    highest_education: 'ปริญญาตรี วท.บ. (วิทยาการคอมพิวเตอร์)',
    graduated_major: 'วิทยาการคอมพิวเตอร์',
    institution_name: 'มหาวิทยาลัยเกษตรศาสตร์ วิทยาเขตศรีราชา',
    experience_years: 2,
    teaching_license_no: 'อยู่ระหว่างเทียบโอนมาตรฐานวิชาชีพ',
    cover_note: 'เชี่ยวชาญ TypeScript, React, SQL และระบบเครือข่ายคอมพิวเตอร์ พร้อมพัฒนาทักษะการแข่งขันวิชาชีพนักศึกษา',
    resume_file: { label: 'เรซูเม่ (Resume / CV)', file_name: 'Resume_Kamonchanok_IT.pdf', size_label: '490 KB' },
    education_file: { label: 'วุฒิการศึกษา', file_name: 'Transcript_Kamonchanok.pdf', size_label: '730 KB' },
    stage: 'SCREENING',
    interview_date: null,
    interview_time: null,
    interview_location: null,
    hr_note: 'อยู่ระหว่างงานบุคลากรตรวจสอบเอกสารหลักฐานคุณวุฒิและใบอนุญาตประกอบวิชาชีพ',
    submitted_at: '2026-11-16T15:30:00.000Z',
    updated_at: '2026-11-16T15:30:00.000Z'
  }
];

const DEFAULT_HR_PROFILES: StaffSelfServiceProfile[] = [
  {
    user_id: 'usr-teacher-sample-01',
    employee_code: 'TRCT-64018',
    full_name: 'นายประวิทย์ ช่างกลชำนาญ',
    position_title: 'ครู ชำนาญการ แผนกวิชาช่างกลโรงงาน',
    department_name: 'กลุ่มงานวิชาการ',
    bank_name: 'ธนาคารกรุงไทย (KTB)',
    bank_branch: 'สาขาระยอง',
    bank_account_no: '218-0-54829-1',
    bank_account_name: 'นายประวิทย์ ช่างกลชำนาญ',
    bookbank_file: { label: 'หน้าสมุดบัญชีเงินฝาก', file_name: 'bookbank_ktb_64018.pdf', size_label: '340 KB' },
    phone: '081-654-3210',
    email: 'prawit.mech@trct.ac.th',
    current_address: '112/8 ถ.สุขุมวิท ต.เนินพระ อ.เมืองระยอง จ.ระยอง 21000',
    emergency_contact_name: 'นางสุภาพร ช่างกลชำนาญ',
    emergency_contact_relation: 'คู่สมรส',
    emergency_contact_phone: '089-887-6655',
    additional_education: [
      {
        id: 'edu-01',
        degree_level: 'ปริญญาโท (ค.อ.ม.)',
        major: 'บริหารอาชีวะและเทคนิคศึกษา',
        institution: 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
        graduated_year: '2568',
        certificate_file: { label: 'สำเนาปริญญาบัตร', file_name: 'master_degree_64018.pdf', size_label: '620 KB' }
      }
    ],
    last_updated_at: '2026-11-15T10:15:00.000Z',
    hr_verification_status: 'PENDING_HR_VERIFY'
  }
];

const DEFAULT_HR_CHANGE_LOGS: HrSelfServiceChangeLog[] = [
  {
    id: 'hrlog-01',
    log_code: 'CHG-HR-2569-001',
    user_id: 'usr-teacher-sample-01',
    employee_code: 'TRCT-64018',
    staff_name: 'นายประวิทย์ ช่างกลชำนาญ',
    department_name: 'กลุ่มงานวิชาการ',
    changed_fields: [
      {
        field_key: 'phone',
        field_label: 'เบอร์โทรศัพท์ติดต่อ',
        old_value: '081-654-0009',
        new_value: '081-654-3210'
      },
      {
        field_key: 'additional_education',
        field_label: 'วุฒิการศึกษาเพิ่มเติม',
        old_value: 'ยังไม่มีข้อมูลวุฒิเพิ่มเติม',
        new_value: 'เพิ่มวุฒิ ปริญญาโท (ค.อ.ม.) บริหารอาชีวะและเทคนิคศึกษา (พ.ศ. 2568)'
      }
    ],
    staff_note: 'แจ้งปรับเบอร์โทรศัพท์ใหม่และเพิ่มวุฒิการศึกษาปริญญาโทเพื่อปรับฐานข้อมูลทะเบียนประวัติ ก.พ.7',
    status: 'PENDING_HR_VERIFY',
    hr_reviewer_name: null,
    hr_review_note: null,
    reviewed_at: null,
    created_at: '2026-11-15T10:15:00.000Z'
  }
];

function isHrOrAdmin(user: EnrichedUser | null): boolean {
  if (!user || user.login_mode === 'EXTERNAL_GUEST') return false;
  if (['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(user.role_code)) return true;
  if (user.department_id === 'dept-resource') return true;
  if (/บุคลากร|บุคคล|ทรัพยากร|hr/i.test(user.position_title || '')) return true;
  return false;
}

function isStaffMember(user: EnrichedUser | null): boolean {
  if (!user || user.login_mode === 'EXTERNAL_GUEST') return false;
  return !['STUDENT', 'PARENT'].includes(user.role_code);
}

function normalizeUploadedFile(raw: unknown, fallbackLabel: string): HrUploadedFile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const file_name = String(obj.file_name || '').trim();
  if (!file_name) return null;
  const data_url =
    typeof obj.data_url === 'string' && obj.data_url.startsWith('data:') && obj.data_url.length <= 5_500_000
      ? obj.data_url
      : null;
  return {
    label: String(obj.label || fallbackLabel),
    file_name,
    size_label: String(obj.size_label || 'ไฟล์แนบ'),
    data_url
  };
}

async function getRecruitmentJobs(): Promise<RecruitmentJobOpening[]> {
  const stored = await dbGetSetting<RecruitmentJobOpening[] | null>(KEY_RECRUITMENT_JOBS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_RECRUITMENT_JOBS, DEFAULT_RECRUITMENT_JOBS);
  return DEFAULT_RECRUITMENT_JOBS;
}

async function getRecruitmentApps(): Promise<RecruitmentApplication[]> {
  const stored = await dbGetSetting<RecruitmentApplication[] | null>(KEY_RECRUITMENT_APPS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_RECRUITMENT_APPS, DEFAULT_RECRUITMENT_APPS);
  return DEFAULT_RECRUITMENT_APPS;
}

async function getHrProfiles(): Promise<StaffSelfServiceProfile[]> {
  const stored = await dbGetSetting<StaffSelfServiceProfile[] | null>(KEY_HR_PROFILES, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_HR_PROFILES, DEFAULT_HR_PROFILES);
  return DEFAULT_HR_PROFILES;
}

async function getHrChangeLogs(): Promise<HrSelfServiceChangeLog[]> {
  const stored = await dbGetSetting<HrSelfServiceChangeLog[] | null>(KEY_HR_CHANGE_LOGS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_HR_CHANGE_LOGS, DEFAULT_HR_CHANGE_LOGS);
  return DEFAULT_HR_CHANGE_LOGS;
}

function buildDefaultProfileForUser(user: EnrichedUser): StaffSelfServiceProfile {
  return {
    user_id: user.id,
    employee_code: user.username?.toUpperCase() || `TRCT-${user.id.slice(-5).toUpperCase()}`,
    full_name: user.full_name,
    position_title: user.position_title || user.role?.name_th || 'ครู / บุคลากรทางการศึกษา',
    department_name: user.department?.name_th || 'กลุ่มงานบริหารทรัพยากร',
    bank_name: 'ธนาคารกรุงไทย (KTB)',
    bank_branch: 'สาขาระยอง',
    bank_account_no: '',
    bank_account_name: user.full_name,
    bookbank_file: null,
    phone: user.phone || '',
    email: user.email || '',
    current_address: '',
    emergency_contact_name: '',
    emergency_contact_relation: '',
    emergency_contact_phone: '',
    additional_education: [],
    last_updated_at: new Date().toISOString(),
    hr_verification_status: 'VERIFIED'
  };
}

export function createHrPortalRouter(deps: HrPortalRouterDeps): Router {
  const router = Router();

  // =========================================================================
  // 1. E-RECRUITMENT ENDPOINTS
  // =========================================================================
  router.get('/hr-portal/recruitment', async (_req: Request, res: Response) => {
    try {
      const [jobs, applications] = await Promise.all([
        getRecruitmentJobs(),
        getRecruitmentApps()
      ]);
      res.json({
        success: true,
        data: {
          jobs,
          applications: [...applications].sort(
            (a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime()
          )
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบรับสมัครบุคลากรได้'
      });
    }
  });

  router.post('/hr-portal/recruitment/jobs', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isHrOrAdmin(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะแอดมินหรือเจ้าหน้าที่งานบุคคลเท่านั้นที่สามารถประกาศรับสมัครตำแหน่งงานได้'
        });
        return;
      }

      const catRaw = String(req.body?.category || 'TEACHER_BY_MAJOR').toUpperCase() as RecruitmentCategory;
      const category: RecruitmentCategory = RECRUITMENT_CATEGORY_LABELS[catRaw] ? catRaw : 'TEACHER_BY_MAJOR';
      const major_or_unit = String(req.body?.major_or_unit || '').trim();
      const position_title = String(req.body?.position_title || '').trim();
      const employment_type = String(req.body?.employment_type || 'พนักงานจ้างตามภารกิจ (อบจ.ระยอง)').trim();
      const salary_range = String(req.body?.salary_range || 'ตามโครงสร้างอัตราค่าจ้าง อบจ.ระยอง').trim();
      const positions_count = Math.max(1, Number(req.body?.positions_count) || 1);
      const deadline_date = String(req.body?.deadline_date || '2026-12-30').trim();
      const qualifications = Array.isArray(req.body?.qualifications)
        ? req.body.qualifications.map(String).filter(Boolean)
        : ['มีคุณสมบัติตรงตามมาตรฐานตำแหน่งที่วิทยาลัยฯ กำหนด'];

      if (!position_title || !major_or_unit) {
        res.status(400).json({
          success: false,
          error: 'กรุณาระบุชื่อตำแหน่งและสาขาวิชา/หน่วยงานที่เปิดรับสมัคร'
        });
        return;
      }

      const jobs = await getRecruitmentJobs();
      const now = new Date().toISOString();
      const newJob: RecruitmentJobOpening = {
        id: `job-${Date.now()}`,
        job_code: `REC-2569-${String(jobs.length + 1).padStart(2, '0')}`,
        category,
        category_label: RECRUITMENT_CATEGORY_LABELS[category],
        major_or_unit,
        position_title,
        employment_type,
        salary_range,
        positions_count,
        deadline_date,
        qualifications,
        status: 'OPEN',
        created_at: now
      };

      await dbSetSetting(KEY_RECRUITMENT_JOBS, [newJob, ...jobs]);

      await deps.addAuditLog({
        id: `aud-rec-job-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'CREATE_RECRUITMENT_JOB',
        target_type: 'DATA_RECORD',
        target_id: newJob.id,
        details: {
          message: `เปิดรับสมัครตำแหน่ง ${newJob.position_title} (${newJob.job_code}) หมวด ${newJob.category_label}`
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-HR'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.status(201).json({ success: true, data: newJob });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถประกาศเปิดรับสมัครงานได้'
      });
    }
  });

  router.post('/hr-portal/recruitment/apply', async (req: Request, res: Response) => {
    try {
      const job_id = String(req.body?.job_id || '').trim();
      const applicant_name = String(req.body?.applicant_name || '').trim();
      const citizen_id = String(req.body?.citizen_id || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const email = String(req.body?.email || '').trim();
      const highest_education = String(req.body?.highest_education || '').trim();
      const graduated_major = String(req.body?.graduated_major || '').trim();
      const institution_name = String(req.body?.institution_name || '').trim();
      const experience_years = Math.max(0, Number(req.body?.experience_years) || 0);
      const teaching_license_no = String(req.body?.teaching_license_no || '').trim() || null;
      const cover_note = String(req.body?.cover_note || '').trim();

      if (!job_id || !applicant_name || !phone || !highest_education) {
        res.status(400).json({
          success: false,
          error: 'กรุณาเลือกตำแหน่งงาน กรอกชื่อ-นามสกุล เบอร์โทรศัพท์ และวุฒิการศึกษาสูงสุดให้ครบถ้วน'
        });
        return;
      }

      const jobs = await getRecruitmentJobs();
      const job = jobs.find((j) => j.id === job_id);
      if (!job) {
        res.status(404).json({ success: false, error: 'ไม่พบตำแหน่งงานที่เลือกสมัคร' });
        return;
      }

      const resume_file = normalizeUploadedFile(req.body?.resume_file, 'เรซูเม่ (Resume / CV)');
      const education_file = normalizeUploadedFile(req.body?.education_file, 'วุฒิการศึกษา / ใบประกอบวิชาชีพ');

      const apps = await getRecruitmentApps();
      const now = new Date().toISOString();
      const seq = String(apps.length + 1).padStart(3, '0');

      const newApp: RecruitmentApplication = {
        id: `recapp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        app_code: `APP-HR-2569-${seq}`,
        job_id: job.id,
        job_code: job.job_code,
        job_title: job.position_title,
        category: job.category,
        category_label: job.category_label,
        major_or_unit: job.major_or_unit,
        applicant_name,
        citizen_id: citizen_id || '-',
        phone,
        email: email || '-',
        highest_education,
        graduated_major: graduated_major || '-',
        institution_name: institution_name || '-',
        experience_years,
        teaching_license_no,
        cover_note: cover_note || 'ยื่นใบสมัครงานออนไลน์ตามประกาศรับสมัครของวิทยาลัยฯ',
        resume_file,
        education_file,
        stage: 'SUBMITTED',
        interview_date: null,
        interview_time: null,
        interview_location: null,
        hr_note: 'ได้รับใบสมัครงานออนไลน์แล้ว รอเจ้าหน้าที่งานบุคคลตรวจสอบเอกสารและคุณสมบัติ',
        submitted_at: now,
        updated_at: now
      };

      await dbSetSetting(KEY_RECRUITMENT_APPS, [newApp, ...apps]);

      await deps.addNotification({
        id: `ntf-rec-${Date.now()}`,
        recipient_user_id: 'ALL',
        title: 'ใบสมัครบุคลากรออนไลน์ใหม่ (E-Recruitment)',
        message: `${applicant_name} สมัครตำแหน่ง ${job.position_title} (${newApp.app_code})`,
        type: 'APPROVAL_PENDING',
        is_read: false,
        created_at: now
      });

      res.status(201).json({ success: true, data: newApp });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถส่งใบสมัครงานออนไลน์ได้'
      });
    }
  });

  router.patch('/hr-portal/recruitment/applications/:id/stage', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isHrOrAdmin(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะเจ้าหน้าที่งานบุคคลหรือผู้ดูแลระบบเท่านั้นที่สามารถคัดกรองและนัดสัมภาษณ์ได้'
        });
        return;
      }

      const id = String(req.params.id || '');
      const stageRaw = String(req.body?.stage || 'SCREENING').toUpperCase() as RecruitmentStage;
      if (!['SUBMITTED', 'SCREENING', 'INTERVIEW_SCHEDULED', 'PASSED_SELECTED', 'NOT_SELECTED'].includes(stageRaw)) {
        res.status(400).json({ success: false, error: 'สถานะการคัดกรองไม่ถูกต้อง' });
        return;
      }

      const apps = await getRecruitmentApps();
      const idx = apps.findIndex((a) => a.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบใบสมัครบุคลากรที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      apps[idx] = {
        ...apps[idx],
        stage: stageRaw,
        interview_date:
          req.body?.interview_date !== undefined
            ? String(req.body.interview_date).trim() || null
            : apps[idx].interview_date,
        interview_time:
          req.body?.interview_time !== undefined
            ? String(req.body.interview_time).trim() || null
            : apps[idx].interview_time,
        interview_location:
          req.body?.interview_location !== undefined
            ? String(req.body.interview_location).trim() || null
            : apps[idx].interview_location,
        hr_note:
          req.body?.hr_note !== undefined
            ? String(req.body.hr_note).trim()
            : apps[idx].hr_note,
        updated_at: now
      };

      await dbSetSetting(KEY_RECRUITMENT_APPS, apps);

      await deps.addAuditLog({
        id: `aud-rec-stage-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'UPDATE_RECRUITMENT_STAGE',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `อัปเดตสถานะผู้สมัคร ${apps[idx].applicant_name} (${apps[idx].app_code}) เป็น ${stageRaw}`
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-HR'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: apps[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะผู้สมัครได้'
      });
    }
  });

  // =========================================================================
  // 2. HR SELF-SERVICE PROFILE & CHANGE LOG ENDPOINTS
  // =========================================================================
  router.get('/hr-portal/self-service', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffMember(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'ระบบนี้สำหรับครูและบุคลากรของวิทยาลัยฯ เท่านั้น'
        });
        return;
      }

      const [profiles, changeLogs] = await Promise.all([
        getHrProfiles(),
        getHrChangeLogs()
      ]);

      let myProfile = profiles.find((p) => p.user_id === user.id);
      if (!myProfile) {
        myProfile = buildDefaultProfileForUser(user);
      }

      const sortedLogs = [...changeLogs].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      const myLogs = sortedLogs.filter((l) => l.user_id === user.id);
      const canVerifyAll = isHrOrAdmin(user);

      res.json({
        success: true,
        data: {
          my_profile: myProfile,
          my_change_logs: myLogs,
          can_verify_hr: canVerifyAll,
          all_profiles: canVerifyAll ? profiles : [],
          all_change_logs: canVerifyAll ? sortedLogs : []
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลทะเบียนประวัติบุคลากรได้'
      });
    }
  });

  router.put('/hr-portal/self-service/profile', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffMember(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะครูและบุคลากรของวิทยาลัยฯ เท่านั้นที่สามารถอัปเดตข้อมูลทะเบียนประวัติได้'
        });
        return;
      }

      const profiles = await getHrProfiles();
      const existingIdx = profiles.findIndex((p) => p.user_id === user.id);
      const prev: StaffSelfServiceProfile =
        existingIdx >= 0 ? profiles[existingIdx] : buildDefaultProfileForUser(user);

      const bank_name = String(req.body?.bank_name ?? prev.bank_name).trim();
      const bank_branch = String(req.body?.bank_branch ?? prev.bank_branch).trim();
      const bank_account_no = String(req.body?.bank_account_no ?? prev.bank_account_no).trim();
      const bank_account_name = String(req.body?.bank_account_name ?? prev.bank_account_name).trim();
      const phone = String(req.body?.phone ?? prev.phone).trim();
      const email = String(req.body?.email ?? prev.email).trim();
      const current_address = String(req.body?.current_address ?? prev.current_address).trim();
      const emergency_contact_name = String(req.body?.emergency_contact_name ?? prev.emergency_contact_name).trim();
      const emergency_contact_relation = String(
        req.body?.emergency_contact_relation ?? prev.emergency_contact_relation
      ).trim();
      const emergency_contact_phone = String(req.body?.emergency_contact_phone ?? prev.emergency_contact_phone).trim();
      const staff_note = String(req.body?.staff_note || '').trim();

      const bookbank_file =
        req.body?.bookbank_file === null
          ? null
          : req.body?.bookbank_file
          ? normalizeUploadedFile(req.body.bookbank_file, 'สำเนาหน้าสมุดบัญชีธนาคาร')
          : prev.bookbank_file || null;

      const rawEduList = Array.isArray(req.body?.additional_education)
        ? req.body.additional_education
        : prev.additional_education;
      const additional_education: AdditionalEducationEntry[] = rawEduList
        .slice(0, 10)
        .map((item: Record<string, unknown>, idx: number) => ({
          id: String(item.id || `edu-${Date.now()}-${idx}`),
          degree_level: String(item.degree_level || '').trim(),
          major: String(item.major || '').trim(),
          institution: String(item.institution || '').trim(),
          graduated_year: String(item.graduated_year || '').trim(),
          certificate_file: normalizeUploadedFile(item.certificate_file, 'หลักฐานวุฒิการศึกษา')
        }))
        .filter((e: AdditionalEducationEntry) => e.degree_level || e.major || e.institution);

      const diffs: ProfileFieldDiff[] = [];
      const pushDiff = (key: string, label: string, oldVal: string, newVal: string) => {
        const o = (oldVal || '').trim() || '(ว่าง)';
        const n = (newVal || '').trim() || '(ว่าง)';
        if (o !== n) {
          diffs.push({ field_key: key, field_label: label, old_value: o, new_value: n });
        }
      };

      pushDiff('bank_name', 'ธนาคารรับเงินเดือน', prev.bank_name, bank_name);
      pushDiff('bank_branch', 'สาขาธนาคาร', prev.bank_branch, bank_branch);
      pushDiff('bank_account_no', 'เลขที่บัญชีเงินเดือน', prev.bank_account_no, bank_account_no);
      pushDiff('bank_account_name', 'ชื่อบัญชีรับเงินเดือน', prev.bank_account_name, bank_account_name);
      pushDiff('phone', 'เบอร์โทรศัพท์ติดต่อ', prev.phone, phone);
      pushDiff('email', 'อีเมลติดต่อ', prev.email, email);
      pushDiff('current_address', 'ที่อยู่ปัจจุบัน', prev.current_address, current_address);
      pushDiff('emergency_contact_name', 'ชื่อผู้ติดต่อฉุกเฉิน', prev.emergency_contact_name, emergency_contact_name);
      pushDiff(
        'emergency_contact_relation',
        'ความสัมพันธ์ผู้ติดต่อฉุกเฉิน',
        prev.emergency_contact_relation,
        emergency_contact_relation
      );
      pushDiff(
        'emergency_contact_phone',
        'เบอร์โทรผู้ติดต่อฉุกเฉิน',
        prev.emergency_contact_phone,
        emergency_contact_phone
      );

      const prevBookName = prev.bookbank_file?.file_name || '';
      const nextBookName = bookbank_file?.file_name || '';
      if (prevBookName !== nextBookName) {
        pushDiff('bookbank_file', 'ไฟล์หน้าสมุดบัญชีธนาคาร', prevBookName, nextBookName);
      }

      const formatEduSummary = (list: AdditionalEducationEntry[]) =>
        list.length === 0
          ? 'ไม่มีข้อมูลวุฒิเพิ่มเติม'
          : list.map((e) => `${e.degree_level} ${e.major} (${e.institution} ${e.graduated_year})`).join('; ');
      pushDiff(
        'additional_education',
        'วุฒิการศึกษาเพิ่มเติม',
        formatEduSummary(prev.additional_education),
        formatEduSummary(additional_education)
      );

      if (diffs.length === 0) {
        res.status(400).json({
          success: false,
          error: 'ไม่มีรายการข้อมูลที่เปลี่ยนแปลงจากเดิม กรุณาแก้ไขข้อมูลก่อนกดบันทึก'
        });
        return;
      }

      const now = new Date().toISOString();
      const updatedProfile: StaffSelfServiceProfile = {
        ...prev,
        full_name: user.full_name,
        position_title: user.position_title || prev.position_title,
        department_name: user.department?.name_th || prev.department_name,
        bank_name,
        bank_branch,
        bank_account_no,
        bank_account_name,
        bookbank_file,
        phone,
        email,
        current_address,
        emergency_contact_name,
        emergency_contact_relation,
        emergency_contact_phone,
        additional_education,
        last_updated_at: now,
        hr_verification_status: 'PENDING_HR_VERIFY'
      };

      const nextProfiles =
        existingIdx >= 0
          ? profiles.map((p, i) => (i === existingIdx ? updatedProfile : p))
          : [updatedProfile, ...profiles];

      const logs = await getHrChangeLogs();
      const seq = String(logs.length + 1).padStart(3, '0');
      const newLog: HrSelfServiceChangeLog = {
        id: `hrlog-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        log_code: `CHG-HR-2569-${seq}`,
        user_id: user.id,
        employee_code: updatedProfile.employee_code,
        staff_name: user.full_name,
        department_name: updatedProfile.department_name,
        changed_fields: diffs,
        staff_note: staff_note || null,
        status: 'PENDING_HR_VERIFY',
        hr_reviewer_name: null,
        hr_review_note: null,
        reviewed_at: null,
        created_at: now
      };

      await Promise.all([
        dbSetSetting(KEY_HR_PROFILES, nextProfiles),
        dbSetSetting(KEY_HR_CHANGE_LOGS, [newLog, ...logs])
      ]);

      await deps.addNotification({
        id: `ntf-hrchg-${Date.now()}`,
        recipient_user_id: 'ALL',
        title: 'แจ้งเตือนงานบุคคล: บุคลากรอัปเดตทะเบียนประวัติ/บัญชีเงินเดือน',
        message: `${user.full_name} แก้ไขข้อมูล ${diffs.length} รายการ (${diffs
          .map((d) => d.field_label)
          .slice(0, 3)
          .join(', ')}) รอตรวจสอบ (${newLog.log_code})`,
        type: 'APPROVAL_PENDING',
        is_read: false,
        created_at: now
      });

      await deps.addAuditLog({
        id: `aud-hr-self-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'UPDATE_HR_SELF_SERVICE_PROFILE',
        target_type: 'DATA_RECORD',
        target_id: newLog.id,
        details: {
          message: `อัปเดตข้อมูลทะเบียนประวัติและบัญชีเงินเดือน (${newLog.log_code}) จำนวน ${diffs.length} ฟิลด์`,
          changed_fields: diffs.map((d) => d.field_label)
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-HR-SELF-SERVICE'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({
        success: true,
        data: {
          profile: updatedProfile,
          change_log: newLog
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกการอัปเดตข้อมูลทะเบียนประวัติได้'
      });
    }
  });

  router.patch('/hr-portal/self-service/change-logs/:id/verify', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isHrOrAdmin(user) || !user) {
        res.status(403).json({
          success: false,
          error: 'เฉพาะเจ้าหน้าที่งานบุคคลหรือแอดมินเท่านั้นที่สามารถตรวจสอบยืนยันข้อมูลได้'
        });
        return;
      }

      const id = String(req.params.id || '');
      const statusRaw = String(req.body?.status || 'VERIFIED').toUpperCase();
      if (statusRaw !== 'VERIFIED' && statusRaw !== 'NEEDS_REVISION') {
        res.status(400).json({ success: false, error: 'สถานะการตรวจสอบไม่ถูกต้อง' });
        return;
      }

      const hr_review_note = String(req.body?.hr_review_note || '').trim();
      const logs = await getHrChangeLogs();
      const idx = logs.findIndex((l) => l.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบประวัติการแก้ไขข้อมูลที่ระบุ' });
        return;
      }

      const now = new Date().toISOString();
      logs[idx] = {
        ...logs[idx],
        status: statusRaw,
        hr_reviewer_name: user.full_name,
        hr_review_note:
          hr_review_note ||
          (statusRaw === 'VERIFIED'
            ? 'งานบุคคลตรวจสอบความถูกต้องและปรับปรุงฐานข้อมูลทะเบียนประวัติ/เงินเดือนเรียบร้อยแล้ว'
            : 'กรุณาตรวจสอบและแนบเอกสารยืนยันเพิ่มเติม'),
        reviewed_at: now
      };

      const profiles = await getHrProfiles();
      const pIdx = profiles.findIndex((p) => p.user_id === logs[idx].user_id);
      if (pIdx >= 0) {
        profiles[pIdx] = {
          ...profiles[pIdx],
          hr_verification_status: statusRaw
        };
        await dbSetSetting(KEY_HR_PROFILES, profiles);
      }
      await dbSetSetting(KEY_HR_CHANGE_LOGS, logs);

      await deps.addNotification({
        id: `ntf-hrver-${Date.now()}`,
        recipient_user_id: logs[idx].user_id,
        title:
          statusRaw === 'VERIFIED'
            ? 'งานบุคคลตรวจสอบข้อมูลทะเบียนประวัติเรียบร้อยแล้ว'
            : 'งานบุคคลขอให้ตรวจสอบแก้ไขข้อมูลทะเบียนประวัติเพิ่มเติม',
        message: `คำขอแก้ไข ${logs[idx].log_code}: ${logs[idx].hr_review_note || ''}`,
        type: 'SYSTEM_ALERT',
        is_read: false,
        created_at: now
      });

      await deps.addAuditLog({
        id: `aud-hr-ver-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'VERIFY_HR_PROFILE_CHANGE',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `ตรวจสอบประวัติแก้ไข ${logs[idx].log_code} ของ ${logs[idx].staff_name} เป็น ${statusRaw}`
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-HR'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: logs[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลการตรวจสอบข้อมูลได้'
      });
    }
  });

  return router;
}
