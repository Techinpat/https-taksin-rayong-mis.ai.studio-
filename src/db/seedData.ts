/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Seed Data & Database Store for Decoupled Architecture
 */

import type { Department, SystemModule, ModuleAssignment, DataRecord, User, Role, AdminPermission, SystemAuditLog } from '../types/schema.ts';

export const initialRoles: Role[] = [
  {
    id: 'role-super-admin',
    code: 'SUPER_ADMIN',
    name_th: 'ผู้ดูแลระบบสูงสุด (Super Admin)',
    name_en: 'Super Administrator',
    tier_level: 1,
    description: 'จัดการได้ทุกอย่าง สร้าง/ลบแอดมินรอง ลากย้ายโมดูล เปิด-ปิดระบบ และเข้าถึง Backup/Security'
  },
  {
    id: 'role-deputy-admin',
    code: 'DEPUTY_ADMIN',
    name_th: 'ผู้ดูแลระบบรอง (Deputy Admin)',
    name_en: 'Deputy Administrator',
    tier_level: 2,
    description: 'ดูแลภาพรวม อนุมัติการปรับปรุงโครงสร้าง และกำกับติดตามตามที่ได้รับมอบหมาย'
  },
  {
    id: 'role-pao-education',
    code: 'PAO_EDUCATION',
    name_th: 'กองการศึกษา ศาสนา และวัฒนธรรม (ต้นสังกัด อบจ.ระยอง • Read-Only)',
    name_en: 'PAO Division of Education, Religion and Culture (Read-Only Oversight)',
    tier_level: 2,
    description: 'หน่วยงานต้นสังกัด อบจ.ระยอง (Read-Only) ดูรายงานสถิติผู้เรียน 10 สาขาวิชา อัตราเข้าเรียน/การสอน ผลสัมฤทธิ์ และความพร้อมประกันคุณภาพ IQA/EQA'
  },
  {
    id: 'role-pao-strategy',
    code: 'PAO_STRATEGY',
    name_th: 'สำนักยุทธศาสตร์และงบประมาณ (ต้นสังกัด อบจ.ระยอง • Read-Only)',
    name_en: 'PAO Bureau of Strategy and Budget (Read-Only Oversight)',
    tier_level: 2,
    description: 'หน่วยงานต้นสังกัด อบจ.ระยอง (Read-Only) ดูรายงานแผนพัฒนา 5 ปี แผนปฏิบัติการประจำปี สถานะโครงการรายไตรมาส และการเบิกจ่ายงบประมาณ'
  },
  {
    id: 'role-dept-admin',
    code: 'DEPARTMENT_ADMIN',
    name_th: 'ผู้ดูแลประจำกลุ่มงาน (Department Admin)',
    name_en: 'Department Administrator',
    tier_level: 3,
    description: 'จัดการเฉพาะโมดูลที่สังกัดอยู่ในกลุ่มงาน 5 กลุ่มงานของตนเองเท่านั้น'
  },
  {
    id: 'role-module-lead',
    code: 'MODULE_LEAD',
    name_th: 'หัวหน้างานประจำโมดูล (Module Lead)',
    name_en: 'Module Lead / Supervisor',
    tier_level: 4,
    description: 'หัวหน้างานเฉพาะด้าน อนุมัติเอกสารและธุรกรรมในโมดูลที่รับผิดชอบ'
  },
  {
    id: 'role-staff',
    code: 'STAFF',
    name_th: 'เจ้าหน้าที่ผู้ปฏิบัติงาน (Staff)',
    name_en: 'Operational Staff',
    tier_level: 4,
    description: 'เจ้าหน้าที่บันทึกข้อมูล ยื่นคำขอ และปฏิบัติการตามหน้าที่'
  },
  {
    id: 'role-teacher',
    code: 'TEACHER',
    name_th: 'ครูผู้สอน / ครูที่ปรึกษา',
    name_en: 'Teacher & Advisor',
    tier_level: 4,
    description: 'บันทึกเวลาเรียน คะแนน e-Grading วิจัยในชั้นเรียน และเยี่ยมบ้าน'
  },
  {
    id: 'role-student',
    code: 'STUDENT',
    name_th: 'นักเรียน / นักศึกษา',
    name_en: 'Student',
    tier_level: 4,
    description: 'เข้าดูผลการเรียน ตารางสอน ยื่นคำร้อง และบันทึก Logbook ฝึกงาน'
  }
];

export const initialUsers: User[] = [
  {
    id: 'usr-001',
    username: 'superadmin.taksin',
    full_name: 'นายสมเกียรติ สว่างอารมณ์',
    position_title: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    email: 'director@taksinrayong.ac.th',
    phone: '038-611111',
    role_id: 'role-super-admin',
    role_code: 'SUPER_ADMIN',
    is_active: true,
    created_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'usr-002',
    username: 'deputy.academic',
    full_name: 'ดร.วรรณา รุ่งเรืองวิทย์',
    position_title: 'รองผู้อำนวยการฝ่ายวิชาการและแผนงาน',
    email: 'deputy.acad@taksinrayong.ac.th',
    phone: '038-611112',
    role_id: 'role-deputy-admin',
    role_code: 'DEPUTY_ADMIN',
    is_active: true,
    created_at: '2026-01-02T08:00:00Z'
  },
  {
    id: 'usr-003',
    username: 'admin.plan',
    full_name: 'นางปราณี กิจวิมลเลิศ',
    position_title: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
    email: 'plan.head@taksinrayong.ac.th',
    phone: '038-611113',
    role_id: 'role-dept-admin',
    role_code: 'DEPARTMENT_ADMIN',
    department_id: 'dept-plan',
    is_active: true,
    created_at: '2026-01-03T08:00:00Z'
  },
  {
    id: 'usr-004',
    username: 'admin.acad',
    full_name: 'นายธีรภัทร ชลิตานนท์',
    position_title: 'หัวหน้ากลุ่มงานวิชาการ',
    email: 'acad.head@taksinrayong.ac.th',
    phone: '038-611114',
    role_id: 'role-dept-admin',
    role_code: 'DEPARTMENT_ADMIN',
    department_id: 'dept-acad',
    is_active: true,
    created_at: '2026-01-03T08:00:00Z'
  },
  {
    id: 'usr-005',
    username: 'admin.student',
    full_name: 'นายชวลิต มณีโชติ',
    position_title: 'หัวหน้ากลุ่มงานพัฒนานักเรียนและกิจการนักศึกษา',
    email: 'student.head@taksinrayong.ac.th',
    phone: '038-611115',
    role_id: 'role-dept-admin',
    role_code: 'DEPARTMENT_ADMIN',
    department_id: 'dept-student',
    is_active: true,
    created_at: '2026-01-03T08:00:00Z'
  },
  {
    id: 'usr-006',
    username: 'admin.strategy',
    full_name: 'นางกมลวรรณ ภัทรประสิทธิ์',
    position_title: 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ',
    email: 'strategy.head@taksinrayong.ac.th',
    phone: '038-611116',
    role_id: 'role-dept-admin',
    role_code: 'DEPARTMENT_ADMIN',
    department_id: 'dept-strategy',
    is_active: true,
    created_at: '2026-01-03T08:00:00Z'
  },
  {
    id: 'usr-007',
    username: 'admin.resource',
    full_name: 'นายประวิทย์ ทรัพยากรณ์',
    position_title: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
    email: 'resource.head@taksinrayong.ac.th',
    phone: '038-611117',
    role_id: 'role-dept-admin',
    role_code: 'DEPARTMENT_ADMIN',
    department_id: 'dept-resource',
    is_active: true,
    created_at: '2026-01-03T08:00:00Z'
  },
  {
    id: 'usr-008',
    username: 'lead.saraban',
    full_name: 'นางสาวณิชาภา บุญรักษา',
    position_title: 'หัวหน้างานสารบรรณและธุรการ',
    email: 'saraban@taksinrayong.ac.th',
    phone: '038-611118',
    role_id: 'role-module-lead',
    role_code: 'MODULE_LEAD',
    department_id: 'dept-resource',
    is_active: true,
    created_at: '2026-01-05T08:00:00Z'
  },
  {
    id: 'usr-009',
    username: 'teacher.somying',
    full_name: 'นางสมหญิง ใจดี',
    position_title: 'ครูชำนาญการ / ครูที่ปรึกษา แผนกช่างยนต์',
    email: 'somying.j@taksinrayong.ac.th',
    phone: '038-611119',
    role_id: 'role-teacher',
    role_code: 'TEACHER',
    department_id: 'dept-acad',
    is_active: true,
    created_at: '2026-01-08T08:00:00Z'
  },
  {
    id: 'usr-010',
    username: 'std.kittisak',
    full_name: 'นายกิตติศักดิ์ พงษ์ไพศาล',
    position_title: 'นักศึกษา ปวช.1 แผนกวิชาช่างยนต์ (รหัส 67201010089)',
    email: 'std67201010089@taksinrayong.ac.th',
    phone: '089-1234567',
    role_id: 'role-student',
    role_code: 'STUDENT',
    department_id: 'dept-student',
    is_active: true,
    created_at: '2026-01-10T08:00:00Z'
  }
];

export const initialDepartments: Department[] = [
  {
    id: 'dept-plan',
    code: 'DEPT-01',
    name_th: 'กลุ่มงานแผนงานและงบประมาณ',
    name_en: 'Planning and Budget Department',
    description: 'จัดทำแผนพัฒนาการศึกษา แผนปฏิบัติการประจำปี คำของบประมาณ ควบคุมภายใน และประเมิน LPA อบจ.ระยอง',
    head_title: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
    color: '#0284c7', // Sky Blue
    icon: 'Target',
    sort_order: 1,
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'dept-acad',
    code: 'DEPT-02',
    name_th: 'กลุ่มงานวิชาการ',
    name_en: 'Academic Affairs Department',
    description: 'บริหารหลักสูตร 7 สาขา ตารางสอน วัดผลประเมินผล ทะเบียน ศธ.02 ประกันคุณภาพ SAR/สมศ. และฝึกงานทวิภาคี',
    head_title: 'หัวหน้ากลุ่มงานวิชาการ',
    color: '#2563eb', // Indigo Blue
    icon: 'GraduationCap',
    sort_order: 2,
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'dept-student',
    code: 'DEPT-03',
    name_th: 'กลุ่มงานพัฒนานักเรียนและกิจการนักศึกษา',
    name_en: 'Student Development & Student Affairs',
    description: 'กิจกรรมหน้าเสาธง อวท. ลูกเสือ รด. งานปกครองตัดคะแนนความประพฤติ สวัสดิการนักเรียน และเยี่ยมบ้าน GPS',
    head_title: 'หัวหน้ากลุ่มงานพัฒนานักเรียนและกิจการนักศึกษา',
    color: '#059669', // Emerald
    icon: 'Users',
    sort_order: 3,
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'dept-strategy',
    code: 'DEPT-04',
    name_th: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    name_en: 'Strategy and Partnerships Department',
    description: 'บริหารสัญญา MOU กับภาคอุตสาหกรรม ศูนย์ทดสอบฝีมือแรงงาน มาตรฐานคุณวุฒิ และศูนย์บ่มเพาะวิสาหกิจ Maker Space',
    head_title: 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ',
    color: '#7c3aed', // Purple
    icon: 'Briefcase',
    sort_order: 4,
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'dept-resource',
    code: 'DEPT-05',
    name_th: 'กลุ่มงานบริหารทรัพยากร',
    name_en: 'Resource Management Department',
    description: 'ระบบ e-Saraban, ทะเบียนบุคลากร HRIS, พัสดุจัดซื้อ PR, ทะเบียนครุภัณฑ์ QR Code, การเงิน และอาคารสถานที่',
    head_title: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
    color: '#d97706', // Amber
    icon: 'Building2',
    sort_order: 5,
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  }
];

export const initialModules: SystemModule[] = [
  // 1. แผนงานและงบประมาณ
  {
    id: 'mod-plan-01',
    code: 'MOD-PLAN-01',
    name_th: 'งานโครงการ แผนงาน และระบบ M&E',
    name_en: 'Project Planning & M&E System',
    description: 'จัดทำแผนพัฒนา 5 ปี แผนปฏิบัติการ ขออนุมัติโครงการ และระบบติดตามประเมินผล KPI',
    category: 'แผนงานและงบประมาณ',
    icon: 'FileSpreadsheet',
    color: '#0284c7',
    status: 'ACTIVE',
    route_path: '/plan/projects',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-plan-02',
    code: 'MOD-PLAN-02',
    name_th: 'งานงบประมาณและระบบกันเงิน (Encumbrance)',
    name_en: 'Budgeting & Encumbrance System',
    description: 'คำของบประมาณ ประมาณการรายรับ-จ่าย กันเงินงบประมาณอัตโนมัติเมื่อขอซื้อหรืออนุมัติโครงการ',
    category: 'แผนงานและงบประมาณ',
    icon: 'Coins',
    color: '#0284c7',
    status: 'ACTIVE',
    route_path: '/plan/budget',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-plan-03',
    code: 'MOD-PLAN-03',
    name_th: 'งานสำรวจความต้องการวัสดุฝึก/ครุภัณฑ์',
    name_en: 'Training Equipment & Supply Needs Survey',
    description: 'สำรวจความต้องการวัสดุฝึกจาก 7 สาขาวิชา เพื่อส่งต่อให้งานพัสดุแบบไร้รอยต่อ',
    category: 'แผนงานและงบประมาณ',
    icon: 'ClipboardList',
    color: '#0284c7',
    status: 'ACTIVE',
    route_path: '/plan/equipment-survey',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-plan-04',
    code: 'MOD-PLAN-04',
    name_th: 'งานควบคุมภายใน (ปค.1, ปค.4, ปค.5)',
    name_en: 'Internal Control System (PK.1, 4, 5)',
    description: 'สร้างแบบประเมินความเสี่ยงและรายงานควบคุมภายในสถานศึกษาตามระเบียบกระทรวงการคลัง',
    category: 'แผนงานและงบประมาณ',
    icon: 'ShieldCheck',
    color: '#0284c7',
    status: 'ACTIVE',
    route_path: '/plan/internal-control',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-plan-05',
    code: 'MOD-PLAN-05',
    name_th: 'งานประเมินมาตรฐานประสิทธิภาพ อปท. (LPA)',
    name_en: 'Local Performance Assessment (LPA)',
    description: 'จัดเก็บหลักฐานตัวชี้วัด LPA เพื่อส่งต่อกองการศึกษา ศาสนา และวัฒนธรรม อบจ.ระยอง',
    category: 'แผนงานและงบประมาณ',
    icon: 'Award',
    color: '#0284c7',
    status: 'ACTIVE',
    route_path: '/plan/lpa-assessment',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },

  // 2. วิชาการ
  {
    id: 'mod-acad-01',
    code: 'MOD-ACAD-01',
    name_th: 'งานหลักสูตรสถานศึกษา หมวดวิชา 7 สาขา',
    name_en: 'Curriculum & Department Courses',
    description: 'แผนการเรียน ตารางสอนครู/ห้องเรียน แจ้งสอนแทน และบันทึกหลังสอนออนไลน์',
    category: 'วิชาการ',
    icon: 'BookOpen',
    color: '#2563eb',
    status: 'ACTIVE',
    route_path: '/acad/curriculum',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-acad-02',
    code: 'MOD-ACAD-02',
    name_th: 'งานนิเทศการจัดการเรียนรู้',
    name_en: 'Instructional Supervision',
    description: 'นัดหมายนิเทศ บันทึกแบบสังเกตการสอนในชั้นเรียน และสรุปผลพัฒนาการสอน',
    category: 'วิชาการ',
    icon: 'Eye',
    color: '#2563eb',
    status: 'ACTIVE',
    route_path: '/acad/supervision',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-acad-03',
    code: 'MOD-ACAD-03',
    name_th: 'งานห้องสมุด สื่อดิจิทัล และวิจัยในชั้นเรียน',
    name_en: 'Library, Media & Research Repository',
    description: 'สืบค้นหนังสือสื่อการเรียนรู้ และคลังจัดเก็บวิจัยสถาบัน/วิจัยในชั้นเรียน',
    category: 'วิชาการ',
    icon: 'Library',
    color: '#2563eb',
    status: 'ACTIVE',
    route_path: '/acad/library-research',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-acad-04',
    code: 'MOD-ACAD-04',
    name_th: 'งานวัดผล ประเมินผล และ e-Grading',
    name_en: 'Evaluation, Grading & Academic Standing',
    description: 'บันทึกเวลาเรียน คำนวณเกรดอัตโนมัติ เตือนรายชื่อ มส. และยื่นคำร้องสอบแก้ตัว/เรียนซ่อม',
    category: 'วิชาการ',
    icon: 'Calculator',
    color: '#2563eb',
    status: 'ACTIVE',
    route_path: '/acad/grading',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-acad-05',
    code: 'MOD-ACAD-05',
    name_th: 'งานรับเข้า ทะเบียนนักเรียน และ ศธ.02',
    name_en: 'Admissions, Student Registry & MOE.02',
    description: 'รับสมัครนักเรียนออนไลน์ ออกรหัส ทะเบียนประวัติ เชื่อม ศธ.02 และ One-Stop Service ขอเอกสาร',
    category: 'วิชาการ',
    icon: 'UserCheck',
    color: '#2563eb',
    status: 'ACTIVE',
    route_path: '/acad/registration',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-acad-06',
    code: 'MOD-ACAD-06',
    name_th: 'งานประกันคุณภาพสถานศึกษา (SAR/IQA/EQA)',
    name_en: 'Quality Assurance (SAR, IQA & EQA)',
    description: 'คลังหลักฐาน SAR รองรับตัวชี้วัด IQA และ EQA (สมศ.) ดึงสถิติผลการเรียนและโครงการอัตโนมัติ',
    category: 'วิชาการ',
    icon: 'CheckCheck',
    color: '#2563eb',
    status: 'ACTIVE',
    route_path: '/acad/qa-sar',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-acad-07',
    code: 'MOD-ACAD-07',
    name_th: 'งานฝึกประสบการณ์วิชาชีพและทวิศึกษา',
    name_en: 'Vocational Internship & Dual Education',
    description: 'ฐานข้อมูลสถานประกอบการ หนังสือส่งตัว นักศึกษาบันทึก Logbook ผ่านมือถือ และประเมินผลออนไลน์',
    category: 'วิชาการ',
    icon: 'Building',
    color: '#2563eb',
    status: 'ACTIVE',
    route_path: '/acad/internship',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-acad-08',
    code: 'MOD-ACAD-08',
    name_th: 'ระบบเชื่อมต่อ ศธ.02 & ตรวจสอบข้อมูลอัตโนมัติ (STD02 Sync & Validator)',
    name_en: 'MOE STD02 Live Webhook Sync & Smart Validator',
    description: 'เชื่อมต่อ Proxy Webhook ศธ.02 (Pull/Push) ตรวจสอบเลขบัตร 13 หลัก รหัสไม่ซ้ำ รหัสสาขา 10 สาขา และนำเข้า/ส่งออก CSV มาตรฐาน ใช้ข้อมูลร่วมกันทุกโมดูล',
    category: 'วิชาการ',
    icon: 'FileSpreadsheet',
    color: '#2563eb',
    status: 'ACTIVE',
    route_path: '/acad/std02-sync',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-acad-09',
    code: 'MOD-ACAD-09',
    name_th: 'ระบบควบคุมการเรียนการสอนเรียลไทม์ 10 สาขา (TRCT EduSmart)',
    name_en: 'TRCT EduSmart Real-Time Instructional Control',
    description: 'บอร์ดติดตามการสอนเรียลไทม์ 10 สาขา แผนการสอน 3 ตอน คลังสื่อ เช็คอินการสอน 2 สเต็ปพร้อม GPS และยืนยันตัวตน Face Liveness',
    category: 'วิชาการ',
    icon: 'BookOpen',
    color: '#8B1E1E',
    status: 'ACTIVE',
    route_path: '/acad/edusmart',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },

  // 3. พัฒนานักเรียน
  {
    id: 'mod-stud-01',
    code: 'MOD-STUD-01',
    name_th: 'งานกิจกรรมนักเรียน อวท. ลูกเสือ รด.',
    name_en: 'Student Activities, Scouts & ROTC',
    description: 'เช็คชื่อเข้าแถวหน้าเสาธงรายวัน บันทึกกิจกรรม อวท. ลูกเสือวิสามัญ และ รด.',
    category: 'พัฒนานักเรียน',
    icon: 'Flag',
    color: '#059669',
    status: 'ACTIVE',
    route_path: '/student/activities',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-stud-02',
    code: 'MOD-STUD-02',
    name_th: 'งานปกครอง วินัย และตัดคะแนนความประพฤติ',
    name_en: 'Discipline & Behavior Merit Scoring',
    description: 'บันทึกพฤติกรรม ตัดคะแนนตามระเบียบ ศธ. พ.ศ. 2538 ออกหนังสือเชิญผู้ปกครองอัตโนมัติ',
    category: 'พัฒนานักเรียน',
    icon: 'AlertTriangle',
    color: '#059669',
    status: 'ACTIVE',
    route_path: '/student/discipline',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-stud-03',
    code: 'MOD-STUD-03',
    name_th: 'งานสวัสดิการนักเรียนและประกันอุบัติเหตุ',
    name_en: 'Student Welfare & Accident Insurance',
    description: 'เบิกจ่ายเงินอุดหนุนเครื่องแบบ/อุปกรณ์ ทะเบียนประกันอุบัติเหตุและการเคลมค่ารักษา',
    category: 'พัฒนานักเรียน',
    icon: 'HeartHandshake',
    color: '#059669',
    status: 'ACTIVE',
    route_path: '/student/welfare',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-stud-04',
    code: 'MOD-STUD-04',
    name_th: 'งานแนะแนว เยี่ยมบ้าน GPS และแผน IEP',
    name_en: 'Guidance, Home Visit GPS & IEP',
    description: 'บันทึกเยี่ยมบ้านพร้อมภาพถ่ายและพิกัด GPS คัดกรองความเสี่ยง และทำแผนช่วยเหลือ IEP',
    category: 'พัฒนานักเรียน',
    icon: 'MapPin',
    color: '#059669',
    status: 'ACTIVE',
    route_path: '/student/home-visit',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-stud-05',
    code: 'MOD-STUD-05',
    name_th: 'งานครูที่ปรึกษาและรายงานผู้ปกครอง',
    name_en: 'Advisor Dashboard & Parent Reports',
    description: 'Dashboard ติดตามนักเรียนรายห้อง ผลการเรียน การเข้าแถว วินัย สร้างรายงานส่งผู้ปกครอง',
    category: 'พัฒนานักเรียน',
    icon: 'LayoutDashboard',
    color: '#059669',
    status: 'ACTIVE',
    route_path: '/student/advisor-dash',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },

  // 4. กลยุทธ์และความร่วมมือ
  {
    id: 'mod-strat-01',
    code: 'MOD-STRAT-01',
    name_th: 'งานความร่วมมือ MOU สถานประกอบการ',
    name_en: 'MOU & Industry Partnerships',
    description: 'สัญญาความร่วมมือ วันหมดอายุ แจ้งเตือนต่ออายุ และบันทึกกิจกรรมพัฒนาทักษะวิชาชีพ',
    category: 'กลยุทธ์และความร่วมมือ',
    icon: 'Handshake',
    color: '#7c3aed',
    status: 'ACTIVE',
    route_path: '/strategy/mou',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-strat-02',
    code: 'MOD-STRAT-02',
    name_th: 'งานศูนย์ทดสอบฝีมือแรงงานและคุณวุฒิวิชาชีพ',
    name_en: 'Skill Testing & Professional Standard Center',
    description: 'รับสมัครสอบ ตารางสอบ บันทึกผลสอบ และออกใบรับรองมาตรฐานวิชาชีพ',
    category: 'กลยุทธ์และความร่วมมือ',
    icon: 'BadgeCheck',
    color: '#7c3aed',
    status: 'ACTIVE',
    route_path: '/strategy/skill-test',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-strat-03',
    code: 'MOD-STRAT-03',
    name_th: 'งานส่งเสริมสิ่งประดิษฐ์และศูนย์บ่มเพาะวิสาหกิจ',
    name_en: 'Invention & Business Incubator (Maker Space)',
    description: 'ขึ้นทะเบียนโครงงานนวัตกรรม จองพื้นที่ Maker Space บัญชีกองทุนหมุนเวียนบ่มเพาะ',
    category: 'กลยุทธ์และความร่วมมือ',
    icon: 'Sparkles',
    color: '#7c3aed',
    status: 'ACTIVE',
    route_path: '/strategy/incubator',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },

  // 5. บริหารทรัพยากร
  {
    id: 'mod-resc-01',
    code: 'MOD-RESC-01',
    name_th: 'งานสารบรรณอิเล็กทรอนิกส์ (e-Saraban)',
    name_en: 'e-Saraban Official Correspondence',
    description: 'ออกเลขรับ-ส่งหนังสือราชการ เสนอเกษียนหนังสือออนไลน์ และสารบบค้นหาดิจิทัล',
    category: 'บริหารทรัพยากร',
    icon: 'Mail',
    color: '#d97706',
    status: 'ACTIVE',
    route_path: '/resource/saraban',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-resc-02',
    code: 'MOD-RESC-02',
    name_th: 'งานบุคลากร HRIS และวันลาออนไลน์',
    name_en: 'Human Resources (HRIS) & Leave System',
    description: 'ทะเบียนประวัติข้าราชการ/พนักงานครู สังกัด อบจ. ลงเวลาปฏิบัติราชการ และยื่นใบลา',
    category: 'บริหารทรัพยากร',
    icon: 'UserCog',
    color: '#d97706',
    status: 'ACTIVE',
    route_path: '/resource/hris',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-resc-03',
    code: 'MOD-RESC-03',
    name_th: 'งานพัสดุ สินทรัพย์ และครุภัณฑ์ QR Code',
    name_en: 'Procurement, Asset & QR Code Inventory',
    description: 'ใบขอซื้อขอจ้าง PR ตรวจรับพัสดุ ทะเบียนคุมครุภัณฑ์ สร้างและสแกน QR Code ติดสินทรัพย์',
    category: 'บริหารทรัพยากร',
    icon: 'PackageCheck',
    color: '#d97706',
    status: 'ACTIVE',
    route_path: '/resource/procurement',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-resc-04',
    code: 'MOD-RESC-04',
    name_th: 'งานการเงิน บัญชี และฎีกาเบิกจ่ายเงิน',
    name_en: 'Finance, Accounting & Payment Vouchers',
    description: 'จัดทำฎีกาเบิกจ่ายเงิน อบจ. รายงานเงินคงเหลือประจำวัน และตัดจ่ายงบประมาณ',
    category: 'บริหารทรัพยากร',
    icon: 'Receipt',
    color: '#d97706',
    status: 'ACTIVE',
    route_path: '/resource/finance',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-resc-05',
    code: 'MOD-RESC-05',
    name_th: 'งานอาคารสถานที่ ยานพาหนะ และซ่อมบำรุง',
    name_en: 'Facility, Vehicle Booking & Maintenance',
    description: 'จองห้องประชุม จองรถยนต์ราชการ แจ้งซ่อมบำรุง และสัญญาเช่าร้านค้าโรงอาหาร',
    category: 'บริหารทรัพยากร',
    icon: 'Car',
    color: '#d97706',
    status: 'ACTIVE',
    route_path: '/resource/facility',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-resc-06',
    code: 'MOD-RESC-06',
    name_th: 'งานจัดทำประกาศ คำสั่งแต่งตั้งและมอบหมายหน้าที่ราชการ',
    name_en: 'Official Order & Announcement Generator (Word .docx)',
    description: 'ดึงโครงสร้างองค์กรล่าสุดจากระบบสร้างคำสั่งแต่งตั้งและมอบหมายงานมาตรฐานสำนักนายกรัฐมนตรี',
    category: 'บริหารทรัพยากร',
    icon: 'ScrollText',
    color: '#d97706',
    status: 'ACTIVE',
    route_path: '/resource/official-orders',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-resc-07',
    code: 'MOD-RESC-07',
    name_th: 'ระบบติดตามพิกัดและดูแลความปลอดภัย (GPS Tracking & Emergency Response)',
    name_en: 'GPS Tracking & Emergency Response System',
    description: 'ส่งพิกัด GPS ยานพาหนะ ครู และนักเรียนแบบ Real-time ปุ่มแจ้งเหตุฉุกเฉิน SOS แผนที่ Google Maps และประวัติเส้นทางเดินรถ',
    category: 'บริหารทรัพยากร',
    icon: 'MapPin',
    color: '#0284c7',
    status: 'ACTIVE',
    route_path: '/resource/gps-tracking',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-resc-08',
    code: 'MOD-RESC-08',
    name_th: 'ผังโครงสร้างการบริหารงานวิทยาลัย (Official Organization Chart)',
    name_en: 'Official Organization Chart & Personnel Hierarchy',
    description: 'ผังโครงสร้างการบริหารงานวิทยาลัยแบบลำดับชั้น สลับมุมมองโครงสร้างงาน/ทำเนียบบุคลากร ลากย้าย อัปโหลดรูปภาพ และส่งออก PDF แนวนอน',
    category: 'บริหารทรัพยากร',
    icon: 'Layers',
    color: '#059669',
    status: 'ACTIVE',
    route_path: '/resource/org-chart',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'mod-resc-09',
    code: 'MOD-RESC-09',
    name_th: 'ระบบควบคุมและรายงานพัสดุออนไลน์',
    name_en: 'Online Inventory Control & Reporting System (v5.5.0)',
    description: 'ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0 - กลุ่มงานบริหารทรัพยากร) สั่งพิมพ์ใบเบิกพัสดุขนาด A4 และส่งออกรายงาน Google Sheets',
    category: 'บริหารทรัพยากร',
    icon: 'PackageCheck',
    color: '#d97706',
    status: 'ACTIVE',
    route_path: '/resource/inventory-online',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:00:00Z'
  }
];

export const initialModuleAssignments: ModuleAssignment[] = [
  // Dept 1: แผนงานและงบประมาณ
  { id: 'asgn-001', module_id: 'mod-plan-01', department_id: 'dept-plan', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-002', module_id: 'mod-plan-02', department_id: 'dept-plan', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-003', module_id: 'mod-plan-03', department_id: 'dept-plan', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-004', module_id: 'mod-plan-04', department_id: 'dept-plan', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-005', module_id: 'mod-plan-05', department_id: 'dept-plan', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },

  // Dept 2: วิชาการ
  { id: 'asgn-006', module_id: 'mod-acad-01', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-007', module_id: 'mod-acad-02', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-008', module_id: 'mod-acad-03', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-009', module_id: 'mod-acad-04', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-010', module_id: 'mod-acad-05', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-011', module_id: 'mod-acad-06', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-012', module_id: 'mod-acad-07', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-029', module_id: 'mod-acad-08', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-030', module_id: 'mod-acad-09', department_id: 'dept-acad', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },

  // Dept 3: พัฒนานักเรียน
  { id: 'asgn-013', module_id: 'mod-stud-01', department_id: 'dept-student', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-014', module_id: 'mod-stud-02', department_id: 'dept-student', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-015', module_id: 'mod-stud-03', department_id: 'dept-student', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-016', module_id: 'mod-stud-04', department_id: 'dept-student', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-017', module_id: 'mod-stud-05', department_id: 'dept-student', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },

  // Dept 4: กลยุทธ์และความร่วมมือ
  { id: 'asgn-018', module_id: 'mod-strat-01', department_id: 'dept-strategy', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-019', module_id: 'mod-strat-02', department_id: 'dept-strategy', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-020', module_id: 'mod-strat-03', department_id: 'dept-strategy', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },

  // Dept 5: บริหารทรัพยากร
  { id: 'asgn-021', module_id: 'mod-resc-01', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-022', module_id: 'mod-resc-02', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-023', module_id: 'mod-resc-03', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-024', module_id: 'mod-resc-04', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-025', module_id: 'mod-resc-05', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-026', module_id: 'mod-resc-06', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-027', module_id: 'mod-resc-07', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-028', module_id: 'mod-resc-08', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' },
  { id: 'asgn-031', module_id: 'mod-resc-09', department_id: 'dept-resource', status: 'ACTIVE', assigned_by_user_id: 'usr-001', effective_date: '2026-01-01T00:00:00Z', expired_date: null, created_at: '2026-01-01T00:00:00Z' }
];

// CRITICAL: All data records are tied strictly to module_id.
// Notice there is NO dept_id column on data_records!
export const initialDataRecords: DataRecord[] = [
  {
    id: 'rec-001',
    record_code: 'PRJ-2567-001',
    module_id: 'mod-plan-01', // Linked to 'งานโครงการ แผนงาน'
    record_type: 'PROJECT',
    title: 'โครงการพัฒนาระเบียงเศรษฐกิจภาคตะวันออก (EEC Vocational Skills Model)',
    description: 'โครงการพัฒนาทักษะวิชาชีพชั้นสูงด้านยานยนต์ไฟฟ้าและหุ่นยนต์อุตสาหกรรม',
    amount: 850000.00,
    payload: {
      fiscal_year: 2567,
      target_participants: 250,
      kpi_target: 'ร้อยละ 85 ของผู้เข้าร่วมมีสมรรถนะตรงตามมาตรฐาน อวท.',
      quarter: 'Q2',
      pao_grant_code: 'RAYONG-PAO-EDU-2567-098'
    },
    status: 'APPROVED',
    created_by_user_id: 'usr-003',
    created_at: '2026-01-10T09:30:00Z',
    updated_at: '2026-01-12T14:20:00Z'
  },
  {
    id: 'rec-002',
    record_code: 'ENC-2567-042',
    module_id: 'mod-plan-02', // Linked to 'งานงบประมาณ'
    record_type: 'BUDGET_ENCUMBRANCE',
    title: 'การกันเงินงบประมาณจัดซื้อชุดฝึกจำลองแขนกลอุตสาหกรรม 6 แกน',
    description: 'กันเงินงบประมาณ อบจ.ระยอง ประจำปีงบประมาณ 2567 เพื่อสนับสนุนสาขาวิชาเมคคาทรอนิกส์',
    amount: 1450000.00,
    payload: {
      budget_category: 'งบลงทุนค่าครุภัณฑ์',
      source_of_fund: 'เงินอุดหนุน อบจ.ระยอง',
      pr_reference_no: 'PR-6701-015',
      encumbrance_status: 'LOCKED'
    },
    status: 'APPROVED',
    created_by_user_id: 'usr-003',
    created_at: '2026-01-15T11:00:00Z',
    updated_at: '2026-01-15T11:00:00Z'
  },
  {
    id: 'rec-003',
    record_code: 'STD-2567-0089',
    module_id: 'mod-acad-05', // Linked to 'งานรับเข้า ทะเบียนนักเรียน และ ศธ.02'
    record_type: 'STUDENT_RECORD',
    title: 'ทะเบียนประวัตินักศึกษา นายกิตติศักดิ์ พงษ์ไพศาล (ปวช.1 ช่างยนต์)',
    description: 'นักศึกษาขึ้นทะเบียนปีการศึกษา 2567 เลขประจำตัว 67201010089',
    payload: {
      student_code: '67201010089',
      citizen_id_masked: '1-2199-XXXXX-12-8',
      major_code: 'AUTO-MECH-01',
      program_level: 'ปวช.',
      admission_year: 2567,
      moe_02_status: 'SYNCHRONIZED',
      gpa_accumulative: 3.65
    },
    status: 'COMPLETED',
    created_by_user_id: 'usr-004',
    created_at: '2026-01-18T10:15:00Z',
    updated_at: '2026-01-18T10:15:00Z'
  },
  {
    id: 'rec-004',
    record_code: 'DOC-SRB-2567-0105',
    module_id: 'mod-resc-01', // Linked to 'งานสารบรรณอิเล็กทรอนิกส์'
    record_type: 'SARABAN_DOCUMENT',
    title: 'หนังสือราชการ ที่ รย 51007/ว 204 เรื่อง การจัดส่งบุคลากรเข้าร่วมฝึกอบรมเทคโนโลยีชีวภาพ',
    description: 'หนังสือภายนอกรับจากองค์การบริหารส่วนจังหวัดระยอง เสนอผู้อำนวยการเกษียนสั่งการ',
    payload: {
      book_number: 'รย 51007/ว 204',
      sender_organization: 'องค์การบริหารส่วนจังหวัดระยอง',
      urgency_level: 'ด่วนมาก',
      confidential_level: 'ปกติ',
      director_signature_status: 'SIGNED_ONLINE'
    },
    status: 'COMPLETED',
    created_by_user_id: 'usr-008',
    created_at: '2026-01-20T08:45:00Z',
    updated_at: '2026-01-20T16:00:00Z'
  },
  {
    id: 'rec-005',
    record_code: 'AST-QR-2567-0512',
    module_id: 'mod-resc-03', // Linked to 'งานพัสดุและสินทรัพย์'
    record_type: 'ASSET_ITEM',
    title: 'ครุภัณฑ์เครื่องพิมพ์ 3 มิติความเร็วสูง Bambu Lab X1-Carbon (QR Code: TR-AST-0512)',
    description: 'ครุภัณฑ์ประจำศูนย์บ่มเพาะวิสาหกิจและนวัตกรรมตากสินระยอง',
    amount: 79000.00,
    payload: {
      qr_code: 'TR-AST-0512',
      serial_number: 'BL-X1C-2026-89112',
      location_room: 'ห้อง Maker Space อาคาร 2 ชั้น 3',
      depreciation_years: 5,
      custodian_name: 'นายช่างเทคนิค กิตติ'
    },
    status: 'COMPLETED',
    created_by_user_id: 'usr-007',
    created_at: '2026-01-25T13:20:00Z',
    updated_at: '2026-01-25T13:20:00Z'
  },
  {
    id: 'rec-006',
    record_code: 'ORD-TH-2567-0012',
    module_id: 'mod-resc-06', // Linked to 'งานจัดทำประกาศ คำสั่งแต่งตั้ง'
    record_type: 'OFFICIAL_ORDER',
    title: 'คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง ที่ 12/2567 เรื่อง แต่งตั้งหัวหน้ากลุ่มงานและหัวหน้างาน',
    description: 'คำสั่งแต่งตั้งและมอบหมายหน้าที่ราชการตามโครงสร้างการบริหารงาน ประจำปีการศึกษา 2567',
    payload: {
      order_number: '12/2567',
      order_type: 'APPOINTMENT_OFFICIAL_ORDER',
      effective_academic_year: '2567',
      font_standard: 'TH SarabunPSK 16pt',
      is_docx_ready: true,
      signatory_name: 'นายสมเกียรติ สว่างอารมณ์',
      signatory_title: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง'
    },
    status: 'APPROVED',
    created_by_user_id: 'usr-001',
    created_at: '2026-01-28T15:00:00Z',
    updated_at: '2026-01-28T15:00:00Z'
  }
];

export const initialPermissions: AdminPermission[] = [
  // Super Admin: All permissions on all modules
  {
    id: 'perm-001',
    role_id: 'role-super-admin',
    module_id: '*',
    can_create: true,
    can_read: true,
    can_update: true,
    can_delete: true,
    can_approve: true,
    can_configure: true,
    granted_by: 'usr-001',
    updated_at: '2026-01-01T08:00:00Z'
  },
  // Deputy Admin: Broad cross-department approvals and supervision
  {
    id: 'perm-002',
    role_id: 'role-deputy-admin',
    module_id: '*',
    can_create: true,
    can_read: true,
    can_update: true,
    can_delete: false,
    can_approve: true,
    can_configure: false,
    granted_by: 'usr-001',
    updated_at: '2026-01-01T08:00:00Z'
  },
  // Plan Admin (usr-003): Full control on all Planning & Budget modules
  { id: 'perm-003', user_id: 'usr-003', module_id: 'mod-plan-01', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-004', user_id: 'usr-003', module_id: 'mod-plan-02', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-005', user_id: 'usr-003', module_id: 'mod-plan-03', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-006', user_id: 'usr-003', module_id: 'mod-plan-04', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-007', user_id: 'usr-003', module_id: 'mod-plan-05', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },

  // Academic Admin (usr-004): Full control on Academic modules
  { id: 'perm-008', user_id: 'usr-004', module_id: 'mod-acad-01', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-009', user_id: 'usr-004', module_id: 'mod-acad-02', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-010', user_id: 'usr-004', module_id: 'mod-acad-03', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-011', user_id: 'usr-004', module_id: 'mod-acad-04', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-012', user_id: 'usr-004', module_id: 'mod-acad-05', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-013', user_id: 'usr-004', module_id: 'mod-acad-06', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-014', user_id: 'usr-004', module_id: 'mod-acad-07', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },

  // Student Admin (usr-005): Full control on Student Development modules
  { id: 'perm-015', user_id: 'usr-005', module_id: 'mod-stud-01', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-016', user_id: 'usr-005', module_id: 'mod-stud-02', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-017', user_id: 'usr-005', module_id: 'mod-stud-03', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-018', user_id: 'usr-005', module_id: 'mod-stud-04', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-019', user_id: 'usr-005', module_id: 'mod-stud-05', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },

  // Strategy Admin (usr-006): Full control on Strategy modules
  { id: 'perm-020', user_id: 'usr-006', module_id: 'mod-strat-01', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-021', user_id: 'usr-006', module_id: 'mod-strat-02', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-022', user_id: 'usr-006', module_id: 'mod-strat-03', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },

  // Resource Admin (usr-007): Full control on Back-Office modules
  { id: 'perm-023', user_id: 'usr-007', module_id: 'mod-resc-01', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-024', user_id: 'usr-007', module_id: 'mod-resc-02', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-025', user_id: 'usr-007', module_id: 'mod-resc-03', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-026', user_id: 'usr-007', module_id: 'mod-resc-04', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-027', user_id: 'usr-007', module_id: 'mod-resc-05', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },
  { id: 'perm-028', user_id: 'usr-007', module_id: 'mod-resc-06', can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true, granted_by: 'usr-001', updated_at: '2026-01-01T08:00:00Z' },

  // Module Lead (usr-008): Lead on e-Saraban
  { id: 'perm-029', user_id: 'usr-008', module_id: 'mod-resc-01', can_create: true, can_read: true, can_update: true, can_delete: false, can_approve: true, can_configure: false, granted_by: 'usr-007', updated_at: '2026-01-05T08:00:00Z' },

  // Teacher (usr-009): Curriculum, Grading, Home Visit
  { id: 'perm-030', user_id: 'usr-009', module_id: 'mod-acad-01', can_create: true, can_read: true, can_update: true, can_delete: false, can_approve: false, can_configure: false, granted_by: 'usr-004', updated_at: '2026-01-08T08:00:00Z' },
  { id: 'perm-031', user_id: 'usr-009', module_id: 'mod-acad-04', can_create: true, can_read: true, can_update: true, can_delete: false, can_approve: false, can_configure: false, granted_by: 'usr-004', updated_at: '2026-01-08T08:00:00Z' },
  { id: 'perm-032', user_id: 'usr-009', module_id: 'mod-stud-04', can_create: true, can_read: true, can_update: true, can_delete: false, can_approve: false, can_configure: false, granted_by: 'usr-005', updated_at: '2026-01-08T08:00:00Z' }
];

export const initialAuditLogs: SystemAuditLog[] = [
  {
    id: 'log-001',
    user_id: 'usr-001',
    user_name: 'นายสมเกียรติ สว่างอารมณ์ (ผอ.)',
    user_role: 'SUPER_ADMIN',
    action: 'INITIALIZE_DECOUPLED_ARCHITECTURE',
    target_type: 'SCHEMA_MIGRATION',
    target_id: 'DATABASE_BOOTSTRAP',
    details: {
      architecture: 'Decoupled Dynamic Schema',
      college: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      organization: 'องค์การบริหารส่วนจังหวัดระยอง',
      departments_initialized: 5,
      modules_initialized: 26,
      constraints: 'Transaction data bound to module_id only (zero dept_id coupling)'
    },
    ip_address: '192.168.10.1 (Internal LAN)',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0',
    severity: 'INFO',
    is_immutable: true,
    created_at: '2026-01-01T08:00:00Z'
  },
  {
    id: 'log-002',
    user_id: 'usr-001',
    user_name: 'นายสมเกียรติ สว่างอารมณ์ (ผอ.)',
    user_role: 'SUPER_ADMIN',
    action: 'ASSIGN_MODULE_INITIAL',
    target_type: 'MODULE_TRANSFER',
    target_id: 'mod-plan-01',
    details: {
      module_code: 'MOD-PLAN-01',
      department_code: 'DEPT-01',
      status: 'ACTIVE',
      reason: 'การจัดตั้งโครงสร้างองค์กรเริ่มต้น ประจำปีงบประมาณ 2567'
    },
    ip_address: '192.168.10.1',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0',
    severity: 'INFO',
    is_immutable: true,
    created_at: '2026-01-01T08:05:00Z'
  }
];
