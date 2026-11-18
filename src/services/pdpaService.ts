/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - PDPA (Personal Data Protection Act B.E. 2562) Service Engine
 */

import type {
  CookieConsentLog,
  CookieConsentSettings,
  DataSubjectRequest,
  SensitivePersonnelRecord,
  SystemAuditLog
} from '../types/schema.ts';

// Helper to mask 13-digit Thai National ID
export function maskCitizenId(raw: string): string {
  const clean = raw.replace(/\D/g, '');
  if (clean.length !== 13) return 'X-XXXX-XXXXX-XX-X';
  return `${clean[0]}-${clean.slice(1, 5)}-XXXXX-${clean.slice(10, 12)}-${clean[12]}`;
}

// Helper to mask Thai phone numbers
export function maskPhone(raw: string): string {
  const clean = raw.replace(/\D/g, '');
  if (clean.length === 10) {
    return `${clean.slice(0, 3)}-XXX-${clean.slice(6)}`;
  }
  if (clean.length === 9) {
    return `${clean.slice(0, 2)}-XXX-${clean.slice(5)}`;
  }
  return 'XXX-XXX-XXXX';
}

export function maskHealthData(raw: string): string {
  if (!raw || raw === '-') return '-';
  return '[ปกปิดข้อมูลสุขภาพอ่อนไหวตาม พ.ร.บ. PDPA ม.26]';
}

export function maskBehaviorData(raw: string): string {
  if (!raw || raw === '-') return '-';
  return '[ข้อมูลประเมินพฤติกรรม/วินัย - ปกปิดตามสิทธิ์การเข้าถึง]';
}

// Initial Sensitive Personnel & Student Records for Taksin Rayong College
export const initialPersonnelRecords: SensitivePersonnelRecord[] = [
  {
    id: 'per-001',
    student_or_staff_id: 'STD-65-01042',
    full_name: 'นายกิตติศักดิ์ พงษ์สวัสดิ์',
    citizen_id_raw: '1219900876451',
    citizen_id_masked: '1-2199-XXXXX-45-1',
    phone_raw: '0894567812',
    phone_masked: '089-XXX-7812',
    email: 'kittisak.p@taksinrayong.ac.th',
    health_data_raw: 'โรคภูมิแพ้อากาศรุนแรง, แพ้อาหารทะเลและยาในกลุ่มซัลฟา',
    health_data_masked: '[ปกปิดข้อมูลสุขภาพอ่อนไหวตาม พ.ร.บ. PDPA ม.26]',
    behavior_records_raw: 'คะแนนความประพฤติ 96/100, ได้รับเกียรติบัตรจิตอาสาช่วยงาน อบจ.ระยอง',
    behavior_records_masked: '[ข้อมูลประเมินพฤติกรรม/วินัย - ปกปิดตามสิทธิ์การเข้าถึง]',
    department_or_faculty: 'สาขาวิชาช่างแมคคาทรอนิกส์และหุ่นยนต์ (ปวส.2)',
    user_type: 'STUDENT',
    status: 'ACTIVE',
    last_consent_date: '2024-05-18T08:30:00Z'
  },
  {
    id: 'per-002',
    student_or_staff_id: 'STD-66-02115',
    full_name: 'นางสาวพิมพ์ชนก รัตนวารี',
    citizen_id_raw: '1210100458923',
    citizen_id_masked: '1-2101-XXXXX-92-3',
    phone_raw: '0812349081',
    phone_masked: '081-XXX-9081',
    email: 'pimchanok.r@taksinrayong.ac.th',
    health_data_raw: 'โรคโลหิตจาง (Thalassemia), ต้องหลีกเลี่ยงกิจกรรมกลางแจ้งที่หนักหน่วง',
    health_data_masked: '[ปกปิดข้อมูลสุขภาพอ่อนไหวตาม พ.ร.บ. PDPA ม.26]',
    behavior_records_raw: 'คะแนนความประพฤติ 100/100, ประธานชมรมวิชาการภาษาต่างประเทศ',
    behavior_records_masked: '[ข้อมูลประเมินพฤติกรรม/วินัย - ปกปิดตามสิทธิ์การเข้าถึง]',
    department_or_faculty: 'สาขาวิชาการท่องเที่ยวและการโรงแรม (ปวช.3)',
    user_type: 'STUDENT',
    status: 'ACTIVE',
    last_consent_date: '2024-06-02T10:15:00Z'
  },
  {
    id: 'per-003',
    student_or_staff_id: 'STD-64-00981',
    full_name: 'นายธนกฤต ชัยมงคล',
    citizen_id_raw: '1219900334812',
    citizen_id_masked: '1-2199-XXXXX-81-2',
    phone_raw: '0867891234',
    phone_masked: '086-XXX-1234',
    email: 'thanakrit.c@alumni.taksinrayong.ac.th',
    health_data_raw: 'ไม่มีโรคประจำตัว (ผ่านเกณฑ์ตรวจสุขภาพการฝึกงาน EEC)',
    health_data_masked: '[ปกปิดข้อมูลสุขภาพอ่อนไหวตาม พ.ร.บ. PDPA ม.26]',
    behavior_records_raw: 'คะแนนความประพฤติ 88/100, เคยถูกตัดคะแนน 5 คะแนนกรณีเข้าสาย ภาคเรียนที่ 1/2565',
    behavior_records_masked: '[ข้อมูลประเมินพฤติกรรม/วินัย - ปกปิดตามสิทธิ์การเข้าถึง]',
    department_or_faculty: 'สาขาวิชาโลจิสติกส์และซัพพลายเชน (ศิษย์เก่าจบปีการศึกษา 2566)',
    user_type: 'ALUMNI',
    status: 'GRADUATED',
    last_consent_date: '2023-03-25T14:20:00Z'
  },
  {
    id: 'per-004',
    student_or_staff_id: 'STF-58-00045',
    full_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
    citizen_id_raw: '3210100789124',
    citizen_id_masked: '3-2101-XXXXX-12-4',
    phone_raw: '0851122334',
    phone_masked: '085-XXX-2334',
    email: 'cholticha.p@taksinrayong.ac.th',
    health_data_raw: 'ไมเกรนเรื้อรัง, แพ้ยาแอสไพริน',
    health_data_masked: '[ปกปิดข้อมูลสุขภาพอ่อนไหวตาม พ.ร.บ. PDPA ม.26]',
    behavior_records_raw: 'ประเมินผลการปฏิบัติราชการประจำปี: ระดับดีเด่น (94.5%)',
    behavior_records_masked: '[ข้อมูลประเมินพฤติกรรม/วินัย - ปกปิดตามสิทธิ์การเข้าถึง]',
    department_or_faculty: 'กลุ่มงานวิชาการและจัดการเรียนรู้ / สาขาเทคโนโลยีสารสนเทศ',
    user_type: 'STAFF',
    status: 'ACTIVE',
    last_consent_date: '2024-01-10T09:00:00Z'
  },
  {
    id: 'per-005',
    student_or_staff_id: 'STD-67-03411',
    full_name: 'นายวรพจน์ ศรีสุวรรณ',
    citizen_id_raw: '1219900991823',
    citizen_id_masked: '1-2199-XXXXX-82-3',
    phone_raw: '0901239876',
    phone_masked: '090-XXX-9876',
    email: 'worapoj.s@taksinrayong.ac.th',
    health_data_raw: 'โรคหอบหืดประจำตัว ต้องพกยาพ่นติดตัวตลอดเวลา',
    health_data_masked: '[ปกปิดข้อมูลสุขภาพอ่อนไหวตาม พ.ร.บ. PDPA ม.26]',
    behavior_records_raw: 'คะแนนความประพฤติ 92/100, ได้รับการยกย่องด้านจิตสาธารณะ',
    behavior_records_masked: '[ข้อมูลประเมินพฤติกรรม/วินัย - ปกปิดตามสิทธิ์การเข้าถึง]',
    department_or_faculty: 'สาขาวิชาช่างไฟฟ้ากำลัง (ปวช.1)',
    user_type: 'STUDENT',
    status: 'ACTIVE',
    last_consent_date: '2024-05-20T11:40:00Z'
  }
];

// Initial Data Subject Requests (DSR)
export const initialDsrRequests: DataSubjectRequest[] = [
  {
    id: 'dsr-001',
    ticket_number: 'DSR-2567-001',
    requester_name: 'นายธนกฤต ชัยมงคล',
    requester_type: 'ALUMNI',
    citizen_id_masked: '1-2199-XXXXX-81-2',
    email: 'thanakrit.c@alumni.taksinrayong.ac.th',
    phone_masked: '086-XXX-1234',
    request_type: 'ERASURE',
    title: 'ขอลบประวัติข้อมูลสุขภาพและข้อมูลผู้ปกครองเดิมหลังสำเร็จการศึกษา',
    description: 'ข้าพเจ้าสำเร็จการศึกษาจากวิทยาลัยฯ ครบ 2 ปีแล้ว มีความประสงค์ขอให้ลบข้อมูลผลตรวจสุขภาพเดิม ข้อมูลชีวมาตร (Biometric) และข้อมูลการติดต่อของผู้ปกครองเดิมออกจากฐานข้อมูลนักศึกษาตามมาตรา 33 แห่ง พ.ร.บ. PDPA โดยคงไว้เฉพาะประวัติการศึกษา (Transcript) เท่านั้น',
    attached_evidence: 'สำเนาหนังสือรับรองสำเร็จการศึกษา_ปวส2566.pdf',
    status: 'PENDING_DPO_REVIEW',
    sla_deadline: '2024-12-15T23:59:59Z',
    submitted_at: '2024-11-15T09:30:00Z'
  },
  {
    id: 'dsr-002',
    ticket_number: 'DSR-2567-002',
    requester_name: 'นายกิตติศักดิ์ พงษ์สวัสดิ์',
    requester_type: 'STUDENT',
    citizen_id_masked: '1-2199-XXXXX-45-1',
    email: 'kittisak.p@taksinrayong.ac.th',
    phone_masked: '089-XXX-7812',
    request_type: 'ACCESS',
    title: 'ขอเข้าถึงและรับสำเนาบันทึกการประเมินทักษะการฝึกงานในสถานประกอบการนิคมมาบตาพุด',
    description: 'มีความประสงค์ขอรับสำเนาอิเล็กทรอนิกส์ของผลการนิเทศและแบบประเมินสมรรถนะรายบุคคลจากผู้ควบคุมงานสถานประกอบการ เพื่อนำไปประกอบการยื่นขอรับทุนการศึกษาต่อระดับปริญญาตรีสายเทคโนโลยีบัณฑิต',
    attached_evidence: 'บัตรประจำตัวนักศึกษา_STD6501042.jpg',
    status: 'APPROVED',
    sla_deadline: '2024-12-10T23:59:59Z',
    submitted_at: '2024-11-10T14:15:00Z',
    reviewed_by_dpo_id: 'usr-001',
    reviewed_by_dpo_name: 'ดร.สมเกียรติ สว่างอารมณ์ (Super Admin / รักษาการ DPO)',
    dpo_decision_notes: 'อนุมัติการให้สิทธิ์เข้าถึงตาม ม.30 แห่ง พ.ร.บ. PDPA เนื่องจากเป็นข้อมูลของเจ้าของข้อมูลโดยตรง และไม่กระทบต่อสิทธิเสรีภาพของผู้อื่น จัดส่งไฟล์ดิจิทัลพร้อมรหัสผ่านแล้ว'
  },
  {
    id: 'dsr-003',
    ticket_number: 'DSR-2567-003',
    requester_name: 'นางสาวพิมพ์ชนก รัตนวารี',
    requester_type: 'STUDENT',
    citizen_id_masked: '1-2101-XXXXX-92-3',
    email: 'pimchanok.r@taksinrayong.ac.th',
    phone_masked: '081-XXX-9081',
    request_type: 'RECTIFICATION',
    title: 'ขอแก้ไขข้อมูลที่อยู่ตามทะเบียนบ้านและหมายเลขโทรศัพท์ติดต่อฉุกเฉิน',
    description: 'เนื่องจากครอบครัวได้ย้ายที่อยู่อาศัยใหม่ในอำเภอเมืองระยอง จึงขอปรับปรุงข้อมูลที่อยู่ในระบบสารสนเทศนักเรียนให้เป็นปัจจุบัน พร้อมแนบสำเนาทะเบียนบ้านใหม่และหนังสือรับรองของผู้ปกครอง',
    attached_evidence: 'สำเนาทะเบียนบ้านใหม่_2567.pdf',
    status: 'EXECUTED',
    sla_deadline: '2024-12-05T23:59:59Z',
    submitted_at: '2024-11-05T11:00:00Z',
    reviewed_by_dpo_id: 'usr-002',
    reviewed_by_dpo_name: 'นางวราภรณ์ สุขสมบัติ (Deputy Admin)',
    dpo_decision_notes: 'ตรวจสอบเอกสารทะเบียนบ้านราชการถูกต้อง ดำเนินการปรับปรุงข้อมูลในตารางนักเรียนเรียบร้อยแล้ว',
    execution_timestamp: '2024-11-06T15:20:00Z'
  },
  {
    id: 'dsr-004',
    ticket_number: 'DSR-2567-004',
    requester_name: 'นายวรพจน์ ศรีสุวรรณ',
    requester_type: 'STUDENT',
    citizen_id_masked: '1-2199-XXXXX-82-3',
    email: 'worapoj.s@taksinrayong.ac.th',
    phone_masked: '090-XXX-9876',
    request_type: 'DATA_PORTABILITY',
    title: 'ขอโอนย้ายข้อมูลผลการเรียนและแฟ้มสะสมงานดิจิทัล (E-Portfolio) ในรูปแบบ JSON/CSV',
    description: 'ขอใช้สิทธิขอรับข้อมูลส่วนบุคคลตาม ม.31 ในรูปแบบที่สามารถอ่านหรือใช้งานได้โดยทั่วไปด้วยเครื่องมือหรืออุปกรณ์ที่ทำงานได้โดยอัตโนมัติ เพื่อนำไปเชื่อมต่อกับระบบคัดเลือกฝึกงานของ EEC Smart Career Portal',
    attached_evidence: 'คำร้องขอพอร์ตข้อมูลการเรียน.pdf',
    status: 'UNDER_INVESTIGATION',
    sla_deadline: '2024-12-18T23:59:59Z',
    submitted_at: '2024-11-18T16:45:00Z'
  }
];

// Initial Cookie Consent Logs
export const initialConsentLogs: CookieConsentLog[] = [
  {
    id: 'cst-001',
    session_id: 'sess-rayong-9a1b2c',
    ip_address: '182.232.14.88',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0',
    consent_settings: {
      necessary: true,
      analytics: true,
      functional: true,
      updated_at: '2024-11-19T08:15:30Z'
    },
    consent_type: 'ACCEPT_ALL',
    timestamp: '2024-11-19T08:15:30Z'
  },
  {
    id: 'cst-002',
    session_id: 'sess-rayong-4d5e6f',
    ip_address: '171.96.220.104',
    user_agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15',
    consent_settings: {
      necessary: true,
      analytics: false,
      functional: false,
      updated_at: '2024-11-19T09:22:11Z'
    },
    consent_type: 'REJECT_OPTIONAL',
    timestamp: '2024-11-19T09:22:11Z'
  },
  {
    id: 'cst-003',
    session_id: 'sess-rayong-7g8h9i',
    ip_address: '49.228.180.52',
    user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/129.0',
    consent_settings: {
      necessary: true,
      analytics: true,
      functional: false,
      updated_at: '2024-11-19T10:04:45Z'
    },
    consent_type: 'CUSTOM_PREFERENCES',
    timestamp: '2024-11-19T10:04:45Z'
  }
];
