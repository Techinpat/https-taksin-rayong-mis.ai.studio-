/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Realistic Seed Data for Phase 3: Prompts 9-15
 */

import type {
  StrategicPlan,
  ProjectProposal,
  BudgetEncumbrance,
  MaterialRequisitionSurvey,
  InternalControlPKDocument,
  CurriculumProgram,
  TeacherScheduleSlot,
  TeachingSupervisionRecord,
  DigitalLibraryAndResearch,
  StudentAdmissionRecord,
  CourseGradeRecord,
  StudentOneStopRequest,
  SarQualityIndicator,
  InternshipPartnerCompany,
  StudentInternshipLogbook,
  FlagAssemblyDailyRecord,
  StudentDisciplineRecord,
  StudentWelfareClaim,
  HomeVisitRecord,
  IndividualEducationPlan,
  ClassAdvisorSummary
} from '../types/phase3Schema.ts';

// ============================================================================
// PROMPT 9 SEED: Projects & M&E
// ============================================================================
export const initialStrategicPlans: StrategicPlan[] = [
  {
    id: 'sp-2566-2570',
    plan_type: '5_YEAR_DEVELOPMENT',
    fiscal_year: 2567,
    title: 'แผนพัฒนาการศึกษา 5 ปี วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (พ.ศ. 2566 - 2570)',
    vision: 'ผลิตและพัฒนากำลังคนอาชีวศึกษาชั้นนำ สู่มาตรฐานสากลและรองรับเขตพัฒนาพิเศษภาคตะวันออก (EEC)',
    total_budget: 145000000,
    status: 'ACTIVE',
    milestones_count: 24,
    created_at: '2023-10-01T08:00:00Z'
  },
  {
    id: 'sp-action-2567',
    plan_type: 'ANNUAL_ACTION_PLAN',
    fiscal_year: 2567,
    title: 'แผนปฏิบัติการประจำปีงบประมาณ พ.ศ. 2567 สังกัด อบจ.ระยอง',
    vision: 'ยกระดับห้องปฏิบัติการและทักษะดิจิทัล-หุ่นยนต์อุตสาหกรรมสู่อาชีวะยุคใหม่',
    total_budget: 32500000,
    status: 'ACTIVE',
    milestones_count: 48,
    created_at: '2024-01-05T08:00:00Z'
  }
];

export const initialProjectProposals: ProjectProposal[] = [
  {
    id: 'prj-01',
    project_code: 'PRJ-2567-001',
    title: 'โครงการอบรมเชิงปฏิบัติการหุ่นยนต์อุตสาหกรรมและแขนกลอัตโนมัติ EEC Smart Tech',
    module_id: 'mod-plan-01',
    fiscal_year: 2567,
    strategic_alignment: 'ยุทธศาสตร์ที่ 1: พัฒนาศักยภาพกำลังคนสู่มาตรฐานอุตสาหกรรมเป้าหมาย S-Curve',
    proposer_user_id: 'usr-008',
    proposer_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
    target_group: 'นักศึกษา ปวช.3 และ ปวส.2 สาขาแมคคาทรอนิกส์และยานยนต์',
    target_participants: 120,
    actual_participants: 128,
    allocated_budget: 450000,
    spent_budget: 432500,
    status: 'REPORT_SUBMITTED',
    kpis: [
      { indicator: 'ผู้เข้าร่วมมีความรู้ความเข้าใจเพิ่มขึ้นหลังการอบรม', target: '>= 85%', actual: '92.4%', achieved: true },
      { indicator: 'นักศึกษาผ่านการทดสอบปฏิบัติการเขียนโปรแกรมควบคุม PLC', target: '>= 80%', actual: '87.5%', achieved: true }
    ],
    satisfaction_score: 4.88,
    obstacles_summary: 'จำนวนชุดคอมพิวเตอร์สำหรับการจำลอง Simulator ในวันแรกมีความหนาแน่น ได้จัดสรรรอบเพิ่มเติมสำเร็จ',
    final_report_doc_url: '/docs/reports/PRJ-2567-001-summary.pdf',
    created_at: '2026-02-10T09:00:00Z'
  },
  {
    id: 'prj-02',
    project_code: 'PRJ-2567-002',
    title: 'โครงการพัฒนาระบบคลาวด์และปัญญาประดิษฐ์เพื่อการบริหารจัดการศึกษา (Smart MIS)',
    module_id: 'mod-plan-01',
    fiscal_year: 2567,
    strategic_alignment: 'ยุทธศาสตร์ที่ 3: ปฏิรูประบบการบริหารจัดการภาครัฐด้วยนวัตกรรมดิจิทัล',
    proposer_user_id: 'usr-003',
    proposer_name: 'นางกนกวรรณ จิตต์มั่นคง',
    target_group: 'บุคลากรทางการศึกษาและนักเรียนทุกระดับชั้น',
    target_participants: 1500,
    actual_participants: 1480,
    allocated_budget: 850000,
    spent_budget: 720000,
    status: 'IN_PROGRESS',
    kpis: [
      { indicator: 'การลดการใช้กระดาษในกระบวนการขออนุมัติและธุรการ', target: '>= 70%', actual: '78.2%', achieved: true },
      { indicator: 'ความเสถียรของระบบและการพร้อมใช้งาน (Uptime)', target: '>= 99.5%', actual: '99.9%', achieved: true }
    ],
    satisfaction_score: 4.75,
    obstacles_summary: 'กำลังทยอยฝึกอบรมการใช้งานลายเซ็นดิจิทัลและรหัส PIN ให้แก่คณะครู',
    created_at: '2026-03-01T10:30:00Z'
  },
  {
    id: 'prj-03',
    project_code: 'PRJ-2567-003',
    title: 'โครงการแข่งขันทักษะวิชาชีพและสิ่งประดิษฐ์นวัตกรรมคนรุ่นใหม่ ประจำปี 2567',
    module_id: 'mod-acad-01',
    fiscal_year: 2567,
    strategic_alignment: 'ยุทธศาสตร์ที่ 2: เสริมสร้างความเป็นเลิศทางวิชาชีพและส่งเสริมงานวิจัยนวัตกรรม',
    proposer_user_id: 'usr-004',
    proposer_name: 'นายประสิทธิ์ พรหมดี',
    target_group: 'ตัวแทนนักเรียน-นักศึกษาทั้ง 7 สาขาวิชา',
    target_participants: 250,
    actual_participants: 0,
    allocated_budget: 380000,
    spent_budget: 0,
    status: 'APPROVED',
    kpis: [
      { indicator: 'ผลงานสิ่งประดิษฐ์ได้รับรางวัลระดับจังหวัด/ภาค', target: '>= 5 ผลงาน', actual: 'อยู่ระหว่างดำเนินการ', achieved: false }
    ],
    created_at: '2026-10-15T11:00:00Z'
  }
];

// ============================================================================
// PROMPT 10 SEED: Budget, Encumbrance & LPA
// ============================================================================
export const initialBudgetEncumbrances: BudgetEncumbrance[] = [
  {
    id: 'bg-01',
    budget_code: 'BG-67-0101',
    budget_name: 'งบดำเนินงาน: ค่าวัสดุฝึกการเรียนการสอน 7 สาขาวิชา',
    total_allocated: 4800000,
    encumbered_amount: 950000,
    disbursed_amount: 2850000,
    remaining_usable: 1000000,
    fiscal_year: 2567,
    quarter: 3,
    related_module_id: 'mod-plan-02',
    status: 'NORMAL'
  },
  {
    id: 'bg-02',
    budget_code: 'BG-67-0205',
    budget_name: 'งบลงทุน: จัดซื้อครุภัณฑ์การศึกษาห้องปฏิบัติการ AI และหุ่นยนต์',
    total_allocated: 6500000,
    encumbered_amount: 4500000,
    disbursed_amount: 1200000,
    remaining_usable: 800000,
    fiscal_year: 2567,
    quarter: 3,
    related_module_id: 'mod-plan-02',
    status: 'NORMAL'
  },
  {
    id: 'bg-03',
    budget_code: 'BG-67-0301',
    budget_name: 'งบอุดหนุน: ทุนการศึกษาและสวัสดิการนักเรียน อบจ.ระยอง',
    total_allocated: 2500000,
    encumbered_amount: 200000,
    disbursed_amount: 2150000,
    remaining_usable: 150000,
    fiscal_year: 2567,
    quarter: 4,
    related_module_id: 'mod-plan-02',
    status: 'WARNING_LOW'
  }
];

export const initialMaterialSurveys: MaterialRequisitionSurvey[] = [
  {
    id: 'mat-01',
    survey_code: 'SURV-2567-01',
    department_branch: 'ช่างยนต์ / ยานยนต์ไฟฟ้า (EV)',
    item_name: 'ชุดเครื่องมือวัดวิเคราะห์ระบบแรงดันสูงรถยนต์ไฟฟ้า (EV High Voltage Tester)',
    item_type: 'TRAINING_EQUIPMENT',
    quantity: 4,
    unit: 'ชุด',
    estimated_unit_price: 65000,
    total_estimated_price: 260000,
    priority: 'HIGH',
    justification: 'รองรับการเปิดสอนหลักสูตรยานยนต์ไฟฟ้าตามข้อตกลงร่วมกับนิคมอุตสาหกรรมมาบตาพุด',
    procurement_status: 'FORWARDED_TO_PROCUREMENT',
    created_at: '2026-03-05T09:30:00Z'
  },
  {
    id: 'mat-02',
    survey_code: 'SURV-2567-02',
    department_branch: 'เทคโนโลยีสารสนเทศ (IT-AI)',
    item_name: 'ชุดบอร์ดประมวลผล Edge AI & IoT Microcontroller Kit',
    item_type: 'WORKSHOP_MATERIAL',
    quantity: 40,
    unit: 'กล่อง',
    estimated_unit_price: 3500,
    total_estimated_price: 140000,
    priority: 'HIGH',
    justification: 'ใช้สำหรับวิชาโครงงานระบบสมองกลฝังตัวในโรงงานอัจฉริยะ',
    procurement_status: 'PR_ISSUED',
    created_at: '2026-03-12T14:15:00Z'
  },
  {
    id: 'mat-03',
    survey_code: 'SURV-2567-03',
    department_branch: 'แมคคาทรอนิกส์และหุ่นยนต์',
    item_name: 'สายพานลำเลียงจำลองพร้อมเซนเซอร์คัดแยกวัตถุอัตโนมัติ',
    item_type: 'TRAINING_EQUIPMENT',
    quantity: 2,
    unit: 'ชุด',
    estimated_unit_price: 120000,
    total_estimated_price: 240000,
    priority: 'MEDIUM',
    justification: 'ทดแทนชุดเดิมที่ชำรุดจากการฝึกปฏิบัติงานต่อเนื่อง',
    procurement_status: 'SURVEYED',
    created_at: '2026-04-02T10:00:00Z'
  }
];

export const initialInternalControlDocs: InternalControlPKDocument[] = [
  {
    id: 'pk-01',
    form_type: 'PK_5',
    document_number: 'แบบ ปค. 5 (ประจำปี 2567)',
    title: 'รายงานการประเมินผลการควบคุมภายในของสถานศึกษา สังกัด อบจ.ระยอง',
    fiscal_year: 2567,
    department_id: 'dept-plan',
    risk_assessment: [
      {
        risk_factor: 'ความเสี่ยงด้านการเบิกจ่ายงบประมาณโครงการไม่ทันตามกำหนดไตรมาส',
        likelihood: 'MEDIUM',
        impact: 'HIGH',
        mitigation_measure: 'ติดตั้งระบบแจ้งเตือนการกันเงินงบประมาณ (Encumbrance Alert) และ Dashboard ติดตามเร่งรัดทุก 15 วัน',
        responsible_person: 'นางกนกวรรณ จิตต์มั่นคง'
      },
      {
        risk_factor: 'ความเสี่ยงด้านความปลอดภัยทางไซเบอร์และการรั่วไหลของข้อมูลนักเรียน (PDPA)',
        likelihood: 'LOW',
        impact: 'HIGH',
        mitigation_measure: 'ติดตั้ง Web Application Firewall, Geo-IP Blocking และ Masking ข้อมูลบัตรประชาชนตามมาตรฐาน',
        responsible_person: 'นายสุรเชษฐ์ เจริญสุข'
      }
    ],
    lpa_category: 'FINANCIAL_GOVERNANCE',
    lpa_score: 96.5,
    submitted_to_rayong_pao: true,
    submission_date: '2026-03-25T16:00:00Z',
    status: 'SUBMITTED_TO_PAO'
  },
  {
    id: 'pk-02',
    form_type: 'LPA_EVIDENCE',
    document_number: 'LPA-EDU-2567-04',
    title: 'หลักฐานตัวชี้วัดประสิทธิภาพ อปท. (LPA) ด้านการจัดการศึกษาและการเรียนรู้อาชีวศึกษา',
    fiscal_year: 2567,
    risk_assessment: [],
    lpa_category: 'EDUCATIONAL_QUALITY',
    lpa_score: 98.2,
    submitted_to_rayong_pao: true,
    submission_date: '2026-04-10T11:20:00Z',
    status: 'SUBMITTED_TO_PAO'
  }
];

// ============================================================================
// PROMPT 11 SEED: Curriculum, Schedules, Supervision & Library
// ============================================================================
export const initialCurriculumPrograms: CurriculumProgram[] = [
  {
    id: 'curr-01',
    branch_code: 'AUTO-EV',
    branch_name_th: 'สาขาวิชาช่างยนต์และยานยนต์ไฟฟ้า (EEC Automotive)',
    level: 'High_Vocational',
    standards_accreditation: 'มาตรฐานอาชีพ TPQI ระดับ 4 และสถาบันยานยนต์',
    total_credits: 83,
    active_students_count: 340,
    lead_teacher: 'อาจารย์ธีรภัทร ยานยนต์'
  },
  {
    id: 'curr-02',
    branch_code: 'MECHA-ROBOT',
    branch_name_th: 'สาขาวิชาแมคคาทรอนิกส์และหุ่นยนต์อุตสาหกรรม',
    level: 'High_Vocational',
    standards_accreditation: 'มาตรฐานเยอรมันและสมาคมหุ่นยนต์ไทย (TARA)',
    total_credits: 85,
    active_students_count: 280,
    lead_teacher: 'อาจารย์ชลธิชา ปัญญารักษ์'
  },
  {
    id: 'curr-03',
    branch_code: 'ELEC-POWER',
    branch_name_th: 'สาขาวิชาช่างไฟฟ้ากำลังและการควบคุมอัตโนมัติ',
    level: 'Vocational',
    standards_accreditation: 'มาตรฐานฝีมือแรงงานแห่งชาติ สาขาช่างไฟฟ้าในอาคาร',
    total_credits: 104,
    active_students_count: 310,
    lead_teacher: 'อาจารย์สมศักดิ์ สายไฟ'
  },
  {
    id: 'curr-04',
    branch_code: 'IT-AI',
    branch_name_th: 'สาขาวิชาเทคโนโลยีสารสนเทศและปัญญาประดิษฐ์',
    level: 'High_Vocational',
    standards_accreditation: 'มาตรฐานวิชาชีพไอทีและ Cloud Architecture (AWS/Google)',
    total_credits: 84,
    active_students_count: 245,
    lead_teacher: 'อาจารย์ศิรประภา ดาต้า'
  },
  {
    id: 'curr-05',
    branch_code: 'LOGIS-EEC',
    branch_name_th: 'สาขาวิชาการจัดการโลจิสติกส์และซัพพลายเชน',
    level: 'High_Vocational',
    standards_accreditation: 'สมาคมผู้ประกอบการโลจิสติกส์ท่าเรือมาบตาพุด',
    total_credits: 82,
    active_students_count: 220,
    lead_teacher: 'อาจารย์พิมลพร ขนส่ง'
  },
  {
    id: 'curr-06',
    branch_code: 'ACCT-DIGITAL',
    branch_name_th: 'สาขาวิชาการบัญชีดิจิทัลและ ERP',
    level: 'Vocational',
    standards_accreditation: 'สภาวิชาชีพบัญชี ในพระบรมราชูปถัมภ์',
    total_credits: 102,
    active_students_count: 260,
    lead_teacher: 'อาจารย์นงลักษณ์ การเงิน'
  },
  {
    id: 'curr-07',
    branch_code: 'ELECTRONIC',
    branch_name_th: 'สาขาวิชาช่างอิเล็กทรอนิกส์และไมโครคอนโทรลเลอร์',
    level: 'Vocational',
    standards_accreditation: 'มาตรฐานสากล IPC และช่างติดตั้งวงจรความถี่สูง',
    total_credits: 103,
    active_students_count: 195,
    lead_teacher: 'อาจารย์กิตติกรณ์ วงจร'
  }
];

export const initialScheduleSlots: TeacherScheduleSlot[] = [
  {
    id: 'sch-01',
    day_of_week: 'จันทร์',
    period_time: '08:30 - 11:30',
    course_code: '30102-2004',
    course_name: 'การควบคุมหุ่นยนต์อุตสาหกรรมในสายการผลิต (Industrial Robotics Control)',
    teacher_id: 'usr-008',
    teacher_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
    classroom_lab: 'Lab Robot EEC 302',
    student_group: 'ปวส.2 แมคคาทรอนิกส์ (กลุ่ม 1)',
    is_substituted: false
  },
  {
    id: 'sch-02',
    day_of_week: 'อังคาร',
    period_time: '09:30 - 12:30',
    course_code: '30204-2101',
    course_name: 'สถาปัตยกรรมคลาวด์และฐานข้อมูลเพื่อการบริหาร',
    teacher_id: 'usr-003',
    teacher_name: 'นางกนกวรรณ จิตต์มั่นคง',
    classroom_lab: 'Com Lab 405 (AI Studio)',
    student_group: 'ปวส.1 เทคโนโลยีสารสนเทศ',
    is_substituted: true,
    substitute_teacher_name: 'อาจารย์ศิรประภา ดาต้า',
    substitute_reason: 'ติดภารกิจประชุมคณะกรรมการ อบจ.ระยอง'
  },
  {
    id: 'sch-03',
    day_of_week: 'พุธ',
    period_time: '13:00 - 16:00',
    course_code: '20101-2001',
    course_name: 'งานระบบส่งกำลังยานยนต์และระบบขับเคลื่อนไฟฟ้า',
    teacher_id: 'usr-004',
    teacher_name: 'นายประสิทธิ์ พรหมดี',
    classroom_lab: 'โรงฝึกงานยานยนต์ EEC 1',
    student_group: 'ปวช.2 ช่างยนต์ 1',
    is_substituted: false
  }
];

export const initialSupervisions: TeachingSupervisionRecord[] = [
  {
    id: 'sup-01',
    supervision_code: 'SUP-2567-001',
    teacher_id: 'usr-008',
    teacher_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
    course_code: '30102-2004',
    course_name: 'การควบคุมหุ่นยนต์อุตสาหกรรม',
    supervisor_name: 'นายประสิทธิ์ พรหมดี (หัวหน้ากลุ่มงานวิชาการ)',
    observation_date: '2026-03-10',
    rubric_scores: {
      lesson_planning: 10,
      active_learning_delivery: 10,
      classroom_management: 9,
      media_technology_use: 10,
      learning_assessment: 9
    },
    total_score: 48,
    rating: 'EXCELLENT',
    feedback_notes: 'จัดกิจกรรมการเรียนรู้แบบ Project-Based Learning ดีเยี่ยม ผู้เรียนได้ลงมือสั่งการแขนกลจริง มีความปลอดภัยสูง',
    follow_up_action: 'ขยายผลเป็นต้นแบบการจัดการเรียนการสอนแบบ Active Learning ระดับวิทยาลัย'
  }
];

export const initialLibraryItems: DigitalLibraryAndResearch[] = [
  {
    id: 'lib-01',
    item_type: 'CLASSROOM_RESEARCH',
    title: 'การพัฒนาชุดฝึกจำลองแขนกล 6 แกนสำหรับพัฒนาทักษะวิชาชีพนักศึกษาอาชีวะ EEC',
    author: 'อาจารย์ชลธิชา ปัญญารักษ์',
    category: 'วิจัยในชั้นเรียน',
    download_count: 245,
    doi_or_call_number: 'CR-2567-004',
    abstract: 'งานวิจัยศึกษาผลสัมฤทธิ์การใช้ชุดฝึกจำลองแขนกล 6 แกน เปรียบเทียบก่อนและหลังเรียนพบว่าคะแนนทักษะปฏิบัติสูงขึ้นอย่างมีนัยสำคัญทางสถิติ (p < .01)',
    file_url: '/library/research-robotics-2026.pdf',
    published_year: 2567
  },
  {
    id: 'lib-02',
    item_type: 'E_BOOK',
    title: 'คู่มือมาตรฐานการขับเคลื่อนระบบความปลอดภัยแบตเตอรี่รถยนต์ไฟฟ้าแรงดันสูง',
    author: 'แผนกวิชาช่างยนต์ วิทยาลัยฯ ตากสินระยอง',
    category: 'ตำราและคู่มือวิชาการ',
    download_count: 512,
    doi_or_call_number: 'EB-EV-6701',
    abstract: 'คู่มือปฏิบัติด้านความปลอดภัยในการถอดประกอบและตรวจสอบเซลล์แบตเตอรี่ Lithium-ion ตามเกณฑ์ สอศ.',
    file_url: '/library/ev-battery-safety.pdf',
    published_year: 2567
  }
];

// ============================================================================
// PROMPT 12 SEED: Registrar, e-Grading & Std 02
// ============================================================================
export const initialAdmissions: StudentAdmissionRecord[] = [
  {
    id: 'adm-01',
    admission_id: 'ADM-67-001',
    application_no: 'APP-2567-01042',
    citizen_id_masked: '1-2199-XXXXX-88-1',
    full_name: 'นายกิตติภูมิ ทรัพย์เจริญ',
    applied_branch: 'แมคคาทรอนิกส์และหุ่นยนต์',
    applied_level: 'ปวส.1',
    gpa_previous: 3.65,
    status: 'ENROLLED',
    std02_registered_code: '6720901001',
    registration_date: '2026-05-15'
  },
  {
    id: 'adm-02',
    admission_id: 'ADM-67-002',
    application_no: 'APP-2567-01043',
    citizen_id_masked: '1-2198-XXXXX-12-4',
    full_name: 'นางสาวพัชราภรณ์ วิริยะกุล',
    applied_branch: 'เทคโนโลยีสารสนเทศและ AI',
    applied_level: 'ปวส.1',
    gpa_previous: 3.82,
    status: 'ENROLLED',
    std02_registered_code: '6720901002',
    registration_date: '2026-05-15'
  },
  {
    id: 'adm-03',
    admission_id: 'ADM-67-003',
    application_no: 'APP-2567-01044',
    citizen_id_masked: '1-2195-XXXXX-45-7',
    full_name: 'นายณัฐดนัย สมบูรณ์ทรัพย์',
    applied_branch: 'ช่างยนต์และ EV',
    applied_level: 'ปวช.1',
    gpa_previous: 3.20,
    status: 'EXAM_PASSED',
    registration_date: '2026-05-16'
  }
];

export const initialGradeRecords: CourseGradeRecord[] = [
  {
    id: 'grd-01',
    student_id: 'std-6701',
    student_code: '6720901001',
    student_name: 'นายกิตติภูมิ ทรัพย์เจริญ',
    classroom: 'ปวส.1 แมคคาทรอนิกส์ 1',
    course_code: '30102-2004',
    course_name: 'การควบคุมหุ่นยนต์อุตสาหกรรม',
    attendance_percent: 94.5,
    is_ms: false,
    score_midterm: 28,
    score_final: 29,
    score_practical: 38,
    total_score: 95,
    grade_letter: '4.0'
  },
  {
    id: 'grd-02',
    student_id: 'std-6702',
    student_code: '6720901002',
    student_name: 'นางสาวพัชราภรณ์ วิริยะกุล',
    classroom: 'ปวส.1 ไอที 1',
    course_code: '30204-2101',
    course_name: 'สถาปัตยกรรมคลาวด์และฐานข้อมูล',
    attendance_percent: 92.0,
    is_ms: false,
    score_midterm: 27,
    score_final: 28,
    score_practical: 36,
    total_score: 91,
    grade_letter: '4.0'
  },
  {
    id: 'grd-03',
    student_id: 'std-6703',
    student_code: '6720101015',
    student_name: 'นายธนาธิป เกียรติชัย',
    classroom: 'ปวช.2 ช่างยนต์ 1',
    course_code: '20101-2001',
    course_name: 'งานระบบส่งกำลังยานยนต์',
    attendance_percent: 74.0, // < 80% => หมดสิทธิ์สอบ (มส)
    is_ms: true,
    score_midterm: 18,
    score_final: 0,
    score_practical: 25,
    total_score: 43,
    grade_letter: 'มส',
    retest_status: 'REQUESTED'
  }
];

export const initialOneStopRequests: StudentOneStopRequest[] = [
  {
    id: 'os-01',
    request_no: 'REQ-2567-0081',
    student_code: '6720901001',
    student_name: 'นายกิตติภูมิ ทรัพย์เจริญ',
    request_type: 'TRANSCRIPT_ROB_01',
    reason: 'ใช้ยื่นสมัครขอรับทุนการศึกษาต่อระดับปริญญาตรีสถาบันเทคโนโลยีไทย-ญี่ปุ่น',
    status: 'ISSUED_DIGITALLY',
    digital_copy_url: '/docs/rob-01-6720901001.pdf',
    fee_amount: 0,
    payment_status: 'WAIVED_PAO_WELFARE',
    requested_at: '2026-04-12T09:15:00Z'
  },
  {
    id: 'os-02',
    request_no: 'REQ-2567-0082',
    student_code: '6720901002',
    student_name: 'นางสาวพัชราภรณ์ วิริยะกุล',
    request_type: 'ENROLLMENT_CERTIFICATE',
    reason: 'ขอใบรับรองสถานะนักศึกษาฉบับภาษาอังกฤษเพื่อสมัครฝึกงานกับบริษัท ปตท.เคมิคอล จำกัด (มหาชน)',
    status: 'READY_FOR_PICKUP',
    fee_amount: 0,
    payment_status: 'WAIVED_PAO_WELFARE',
    requested_at: '2026-04-14T10:45:00Z'
  }
];

// ============================================================================
// PROMPT 13 SEED: Quality Assurance (SAR) & Dual Vocational Internship
// ============================================================================
export const initialSarIndicators: SarQualityIndicator[] = [
  {
    id: 'sar-01',
    standard_no: 1,
    standard_title: 'มาตรฐานที่ 1: คุณลักษณะของผู้สำเร็จการศึกษาอาชีวศึกษาที่พึงประสงค์',
    indicator_code: 'IQA-STD-1.1',
    indicator_name: 'ร้อยละของผู้สำเร็จการศึกษาที่มีงานทำหรือประกอบอาชีพอิสระภายใน 1 ปี',
    target_benchmark: '>= 88.0%',
    actual_result: '93.4%',
    evaluation_score: 5,
    auto_synced_from: 'โมดูลงานฝึกประสบการณ์และติดตามผู้สำเร็จการศึกษา',
    evidence_doc_count: 8,
    responsible_unit: 'กลุ่มงานวิชาการและงานวิจัย',
    status: 'EXCEEDED'
  },
  {
    id: 'sar-02',
    standard_no: 2,
    standard_title: 'มาตรฐานที่ 2: การจัดการอาชีวศึกษาระบบทวิภาคีและสมรรถนะวิชาชีพ',
    indicator_code: 'IQA-STD-2.2',
    indicator_name: 'ร้อยละของนักศึกษาทวิภาคีที่ผ่านการประเมินมาตรฐานวิชาชีพจากสถานประกอบการ',
    target_benchmark: '>= 85.0%',
    actual_result: '91.8%',
    evaluation_score: 5,
    auto_synced_from: 'โมดูลงานฝึกประสบการณ์วิชาชีพ (Logbook System)',
    evidence_doc_count: 12,
    responsible_unit: 'งานพัฒนาหลักสูตรและทวิศึกษา',
    status: 'EXCEEDED'
  },
  {
    id: 'sar-03',
    standard_no: 3,
    standard_title: 'มาตรฐานที่ 3: การสร้างสังคมแห่งการเรียนรู้และการวิจัยนวัตกรรม',
    indicator_code: 'IQA-STD-3.1',
    indicator_name: 'จำนวนผลงานวิจัย นวัตกรรม และสิ่งประดิษฐ์คนรุ่นใหม่ที่นำไปใช้ประโยชน์จริง',
    target_benchmark: '>= 12 ผลงาน/ปี',
    actual_result: '14 ผลงาน',
    evaluation_score: 4,
    auto_synced_from: 'โมดูลโครงการ แผนงาน และคลังวิจัยดิจิทัล',
    evidence_doc_count: 6,
    responsible_unit: 'งานวิจัย นวัตกรรม และสิ่งประดิษฐ์',
    status: 'MET_TARGET'
  }
];

export const initialInternshipCompanies: InternshipPartnerCompany[] = [
  {
    id: 'comp-01',
    company_name: 'บริษัท จีซี มัลติมีเดีย แอนด์ เคมีคอล จำกัด (มหาชน) นิคมฯ มาบตาพุด',
    industry_sector: 'ปิโตรเคมีและพลังงานทดแทน',
    location: 'นิคมอุตสาหกรรมมาบตาพุด อ.เมือง จ.ระยอง',
    mou_signed_date: '2023-05-18',
    active_interns_capacity: 30,
    current_interns_count: 24,
    stipend_daily: 450,
    contact_person: 'นายวิเชียร พงษ์ไพโรจน์ (ผู้จัดการฝ่ายทรัพยากรบุคคล)',
    contact_phone: '038-999-123',
    rating_score: 4.95
  },
  {
    id: 'comp-02',
    company_name: 'บริษัท บีวายดี ออโต้ (ประเทศไทย) จำกัด นิคมฯ ดับบลิวเอชเอ ระยอง 36',
    industry_sector: 'ยานยนต์ไฟฟ้า (EV) และระบบอัตโนมัติ',
    location: 'นิคมฯ WHA ระยอง 36 อ.นิคมพัฒนา จ.ระยอง',
    mou_signed_date: '2024-02-10',
    active_interns_capacity: 45,
    current_interns_count: 38,
    stipend_daily: 480,
    contact_person: 'นางสาวสุภาวดี ชัยมงคล (หัวหน้างานประสานงานวิชาการ)',
    contact_phone: '038-888-456',
    rating_score: 4.90
  },
  {
    id: 'comp-03',
    company_name: 'บริษัท เอสซีจี เคมิคอลส์ จำกัด (มหาชน) สาขาระยอง',
    industry_sector: 'หุ่นยนต์อุตสาหกรรมและระบบซ่อมบำรุง',
    location: 'อ.บ้านฉาง จ.ระยอง',
    mou_signed_date: '2023-08-22',
    active_interns_capacity: 25,
    current_interns_count: 20,
    stipend_daily: 460,
    contact_person: 'นายสมบัติ วงศ์สุวรรณ (วิศวกรพี่เลี้ยง)',
    contact_phone: '038-777-789',
    rating_score: 4.88
  }
];

export const initialInternshipLogbooks: StudentInternshipLogbook[] = [
  {
    id: 'log-01',
    student_code: '6720901001',
    student_name: 'นายกิตติภูมิ ทรัพย์เจริญ',
    company_name: 'บริษัท บีวายดี ออโต้ (ประเทศไทย) จำกัด',
    training_branch: 'แมคคาทรอนิกส์และหุ่นยนต์',
    dispatch_letter_no: 'อบจ.รย 0501/2567-ว142',
    period_start: '2026-06-01',
    period_end: '2026-10-31',
    daily_logs_count: 85,
    last_log_entry: {
      date: '2026-11-10',
      task_description: 'ตรวจสอบความแม่นยำของจุดเชื่อม Robot Spot Welding Line 3 และปรับตั้งค่า Calibrate พารามิเตอร์ระบบกล้อง Vision',
      supervisor_comment: 'ปฏิบัติงานได้คล่องแคล่ว มีวินัยสูง และเข้าใจระเบียบความปลอดภัยโรงงานดีเยี่ยม',
      verified_by_mentor: true
    },
    evaluation_mentor_score: 96,
    evaluation_teacher_score: 94,
    overall_status: 'IN_TRAINING'
  }
];

// ============================================================================
// PROMPT 14 SEED: Student Affairs, Discipline 2538 & Welfare
// ============================================================================
export const initialFlagAssemblyRecords: FlagAssemblyDailyRecord[] = [
  {
    id: 'flag-01',
    assembly_date: '2026-11-11',
    total_students: 1850,
    present_count: 1776,
    late_count: 42,
    absent_count: 18,
    sick_count: 14,
    activity_type: 'MORNING_ASSEMBLY',
    attendance_percent: 96.0,
    weather_condition: 'ท้องฟ้าแจ่มใส ลมพัดสบาย',
    duty_teacher: 'อาจารย์สมศักดิ์ สายไฟ และคณะครูเวรประจำวัน'
  },
  {
    id: 'flag-02',
    assembly_date: '2026-11-10',
    total_students: 1850,
    present_count: 1758,
    late_count: 55,
    absent_count: 22,
    sick_count: 15,
    activity_type: 'SCOUT_DRILL',
    attendance_percent: 95.0,
    weather_condition: 'แดดอ่อน กิจกรรมสวนสนามลูกเสือวิสามัญ',
    duty_teacher: 'อาจารย์ธีรภัทร ยานยนต์'
  }
];

export const initialDisciplineRecords: StudentDisciplineRecord[] = [
  {
    id: 'disc-01',
    student_code: '6720101015',
    student_name: 'นายธนาธิป เกียรติชัย',
    classroom: 'ปวช.2 ช่างยนต์ 1',
    incident_date: '2026-11-05',
    infraction_category: 'LATE_ATTENDANCE',
    demerit_points: 5,
    remaining_points: 65, // ตัดสะสมจนเหลือ 65 (เข้าเกณฑ์ตักเตือนผู้ปกครอง < 70)
    legal_framework: 'ระเบียบ ศธ. ว่าด้วยการลงโทษนักเรียนและนักศึกษา พ.ศ. 2538 (ข้อ 5 ว่าด้วยการทำทัณฑ์บนและเชิญผู้ปกครอง)',
    disciplinary_action: 'PARENT_SUMMONS',
    parental_letter_issued: true,
    parental_letter_no: 'อบจ.รย 0503/เตือน-2567-018',
    resolved: false
  },
  {
    id: 'disc-02',
    student_code: '6720101088',
    student_name: 'นายธนากร ปิ่นแก้ว',
    classroom: 'ปวช.1 ช่างไฟฟ้า 2',
    incident_date: '2026-10-28',
    infraction_category: 'UNIFORM_VIOLATION',
    demerit_points: 5,
    remaining_points: 90,
    legal_framework: 'ระเบียบ ศธ. พ.ศ. 2538',
    disciplinary_action: 'WRITTEN_REPRIMAND',
    parental_letter_issued: false,
    resolved: true
  }
];

export const initialWelfareClaims: StudentWelfareClaim[] = [
  {
    id: 'welf-01',
    student_code: '6720901001',
    student_name: 'นายกิตติภูมิ ทรัพย์เจริญ',
    claim_type: 'UNIFORM_SUBSIDY',
    amount: 1200,
    incident_description: 'เงินอุดหนุนค่าเครื่องแบบนักเรียนอาชีวะ อบจ.ระยอง ประจำภาคเรียนที่ 1',
    claim_status: 'DISBURSED',
    disbursement_date: '2026-06-15',
    pao_receipt_no: 'PAO-RY-WELF-2567-0091'
  },
  {
    id: 'welf-02',
    student_code: '6720101015',
    student_name: 'นายธนาธิป เกียรติชัย',
    claim_type: 'ACCIDENT_INSURANCE',
    amount: 4500,
    incident_description: 'อุบัติเหตุล้มขณะเดินทางกลับบ้าน ส่งรักษาแผลถลอกและเอ็กซเรย์ที่โรงพยาบาลระยอง',
    hospital_clinic: 'โรงพยาบาลระยอง',
    claim_status: 'APPROVED',
    disbursement_date: '2026-11-08',
    pao_receipt_no: 'PAO-RY-INS-2567-0034'
  }
];

// ============================================================================
// PROMPT 15 SEED: Guidance, GPS Home Visit & Advisor Dashboard
// ============================================================================
export const initialHomeVisits: HomeVisitRecord[] = [
  {
    id: 'hv-01',
    student_code: '6720101015',
    student_name: 'นายธนาธิป เกียรติชัย',
    classroom: 'ปวช.2 ช่างยนต์ 1',
    advisor_teacher: 'อาจารย์ธีรภัทร ยานยนต์',
    visit_date: '2567-07-20',
    gps_latitude: 12.6823,
    gps_longitude: 101.2816,
    gps_location_name: 'ต.เนินพระ อ.เมืองระยอง จ.ระยอง (ใกล้ตลาดมาบตาพุด)',
    house_photo_url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=600&auto=format&fit=crop&q=80',
    living_condition: 'VULNERABLE_POVERTY',
    screening_risks: {
      economic_risk: true,
      broken_home_risk: true,
      substance_abuse_risk: false,
      chronic_illness_risk: false,
      transportation_hardship: true
    },
    notes: 'อาศัยอยู่กับยาย บิดามารดาแยกทางกัน มอเตอร์ไซค์ชำรุดทำให้เดินทางมาเรียนสายบ่อยครั้ง แนะนำเสนอขอทุนอาหารกลางวันและทุนการศึกษา อบจ.ระยอง',
    referred_to_guidance: true,
    support_grant_recommended: true
  },
  {
    id: 'hv-02',
    student_code: '6720901001',
    student_name: 'นายกิตติภูมิ ทรัพย์เจริญ',
    classroom: 'ปวส.1 แมคคาทรอนิกส์ 1',
    advisor_teacher: 'อาจารย์ชลธิชา ปัญญารักษ์',
    visit_date: '2567-07-22',
    gps_latitude: 12.7214,
    gps_longitude: 101.3521,
    gps_location_name: 'ต.ตะพง อ.เมืองระยอง จ.ระยอง',
    house_photo_url: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=600&auto=format&fit=crop&q=80',
    living_condition: 'STABLE_COMFORT',
    screening_risks: {
      economic_risk: false,
      broken_home_risk: false,
      substance_abuse_risk: false,
      chronic_illness_risk: false,
      transportation_hardship: false
    },
    notes: 'ครอบครัวอบอุ่น ผู้ปกครองส่งเสริมการศึกษาด้านหุ่นยนต์ EEC เป็นอย่างดียิ่ง',
    referred_to_guidance: false,
    support_grant_recommended: false
  }
];

export const initialIeps: IndividualEducationPlan[] = [
  {
    id: 'iep-01',
    student_code: '6720101015',
    student_name: 'นายธนาธิป เกียรติชัย',
    classroom: 'ปวช.2 ช่างยนต์ 1',
    counselor_name: 'อาจารย์วิภาดา สุขใจ (ครูแนะแนว)',
    iep_focus: 'EMOTIONAL_COUNSELING',
    action_steps: [
      { step: 'พูดคุยสร้างแรงบันดาลใจและเป้าหมายอาชีพช่างเทคนิค EEC', deadline: '2026-11-15', completed: true },
      { step: 'ประสานงานขอรับทุนการศึกษาพิเศษ อบจ.ระยอง บรรเทาภาระครอบครัว', deadline: '2026-11-30', completed: true },
      { step: 'จัดเพื่อนบัดดี้ (Peer Tutor) ช่วยทบทวนเนื้อหาวิชาที่ขาดเรียน', deadline: '2026-12-15', completed: false }
    ],
    monthly_progress_notes: 'นักศึกษามีสีหน้าสดชื่นขึ้น เข้าเรียนตรงเวลามากขึ้นในสัปดาห์ล่าสุด และตั้งใจทำงานที่ได้รับมอบหมาย',
    status: 'ACTIVE_INTERVENTION',
    created_at: '2026-10-15T14:00:00Z'
  }
];

export const initialClassAdvisorSummaries: ClassAdvisorSummary[] = [
  {
    classroom: 'ปวส.1 แมคคาทรอนิกส์ 1 (EEC)',
    advisor_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
    total_students: 32,
    average_gpa: 3.52,
    assembly_attendance_rate: 98.4,
    discipline_risk_students_count: 0,
    home_visits_completed_percent: 100,
    monthly_report_status: 'APPROVED_BY_DEPT_HEAD'
  },
  {
    classroom: 'ปวช.2 ช่างยนต์ 1 (ยานยนต์)',
    advisor_name: 'อาจารย์ธีรภัทร ยานยนต์',
    total_students: 35,
    average_gpa: 2.88,
    assembly_attendance_rate: 91.2,
    discipline_risk_students_count: 2,
    home_visits_completed_percent: 94.2,
    monthly_report_status: 'SUBMITTED'
  },
  {
    classroom: 'ปวส.1 เทคโนโลยีสารสนเทศ 1 (AI)',
    advisor_name: 'นางกนกวรรณ จิตต์มั่นคง',
    total_students: 28,
    average_gpa: 3.65,
    assembly_attendance_rate: 97.0,
    discipline_risk_students_count: 0,
    home_visits_completed_percent: 100,
    monthly_report_status: 'APPROVED_BY_DEPT_HEAD'
  }
];
