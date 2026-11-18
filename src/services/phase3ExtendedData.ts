/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Realistic Seed Data for Phase 3 Extended (Prompts 16, 17, 18)
 */

import type {
  MouAgreement,
  SkillStandardExam,
  IncubatorProject,
  SarabanDocument,
  PersonnelHrisRecord,
  AssetInventoryItem,
  ProcurementRequisition,
  FacilityAndVehicleBooking,
  OfficialOrderDocument,
  AppendixDepartmentItem
} from '../types/phase3ExtendedSchema.ts';

import type { Department, SystemModule, ModuleAssignment, User } from '../types/schema.ts';

// ============================================================================
// PROMPT 16 SEED: MOUs, Skills Testing & Business Incubator
// ============================================================================
export const initialMous: MouAgreement[] = [
  {
    id: 'mou-01',
    mou_number: 'MOU-RY-2566-012',
    partner_name: 'บริษัท พีทีที โกลบอล เคมิคอล จำกัด (มหาชน) นิคมฯ มาบตาพุด',
    partner_type: 'INDUSTRIAL_ENTERPRISE',
    signing_date: '2023-08-15',
    expiration_date: '2026-08-14',
    days_remaining: 640,
    status: 'ACTIVE',
    key_objectives: 'พัฒนาบุคลากรทักษะสูงด้านการควบคุมกระบวนการผลิตปิโตรเคมีและการฝึกอบรมความปลอดภัยโรงงานอุตสาหกรรม',
    responsible_lead: 'นายวราวุธ พันธมิตร (หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ)',
    file_url: '/docs/mou/MOU-PTTGC-2566.pdf',
    activities: [
      {
        id: 'act-01',
        date: '2026-03-20',
        title: 'การมอบทุนการศึกษาประจำปีและส่งนักศึกษาทวิภาคีเข้าฝึกงานในสายการผลิต 24 คน',
        participants_count: 24,
        outcome_summary: 'นักศึกษาได้รับเบี้ยเลี้ยงวันละ 450 บาท และรับประกาศนียบัตรความปลอดภัยระดับสากล'
      }
    ]
  },
  {
    id: 'mou-02',
    mou_number: 'MOU-RY-2565-004',
    partner_name: 'บริษัท บีวายดี ออโต้ (ประเทศไทย) จำกัด นิคมฯ WHA ระยอง 36',
    partner_type: 'INDUSTRIAL_ENTERPRISE',
    signing_date: '2022-12-01',
    expiration_date: '2025-11-30',
    days_remaining: 18,
    status: 'EXPIRING_SOON',
    key_objectives: 'ร่วมพัฒนาศูนย์ความเป็นเลิศยานยนต์ไฟฟ้า (EV Excellence Center) และถ่ายทอดเทคโนโลยีระบบขับเคลื่อนแบตเตอรี่',
    responsible_lead: 'อาจารย์ธีรภัทร ยานยนต์',
    file_url: '/docs/mou/MOU-BYD-EV-2022.pdf',
    activities: [
      {
        id: 'act-02',
        date: '2026-02-15',
        title: 'จัดตั้งสถานีทดสอบมอเตอร์ขับเคลื่อนรถยนต์ไฟฟ้าในวิทยาลัยฯ ตากสินระยอง',
        participants_count: 85,
        outcome_summary: 'สนับสนุนชุดอุปกรณ์ฝึกปฏิบัติการมูลค่า 1.2 ล้านบาท'
      }
    ]
  },
  {
    id: 'mou-03',
    mou_number: 'MOU-RY-2567-001',
    partner_name: 'สมาคมผู้ประกอบการระบบอัตโนมัติและหุ่นยนต์ไทย (TARA)',
    partner_type: 'UNIVERSITY_INSTITUTE',
    signing_date: '2024-01-10',
    expiration_date: '2027-01-09',
    days_remaining: 785,
    status: 'ACTIVE',
    key_objectives: 'ยกระดับหลักสูตรแมคคาทรอนิกส์และเป็นศูนย์ทดสอบมาตรฐานวิชาชีพช่างหุ่นยนต์อุตสาหกรรมใน EEC',
    responsible_lead: 'อาจารย์ชลธิชา ปัญญารักษ์',
    activities: [
      {
        id: 'act-03',
        date: '2026-04-05',
        title: 'อบรมมาตรฐาน System Integrator (SI) หุ่นยนต์แขนกลสำหรับครูอาชีวะ EEC',
        participants_count: 32,
        outcome_summary: 'ครูผู้สอนผ่านการรับรองมาตรฐานสากล TARA ระดับ Advance ทั้งหมด 100%'
      }
    ]
  }
];

export const initialSkillExams: SkillStandardExam[] = [
  {
    id: 'exam-01',
    exam_code: 'EXAM-TPQI-2567-01',
    title: 'การทดสอบมาตรฐานคุณวุฒิวิชาชีพ: สาขาช่างควบคุมหุ่นยนต์อุตสาหกรรม ระดับ 4',
    certification_body: 'TPQI',
    target_standard_level: 'สถาบันคุณวุฒิวิชาชีพ (องค์การมหาชน) - มาตรฐาน TPQI ระดับ 4',
    exam_date: '2026-11-28',
    registration_deadline: '2026-11-20',
    max_seats: 40,
    registered_count: 38,
    status: 'OPEN_FOR_APPLICATION',
    results: [
      {
        student_code: '6720901001',
        student_name: 'นายกิตติภูมิ ทรัพย์เจริญ',
        branch_name: 'แมคคาทรอนิกส์และหุ่นยนต์',
        score: 94,
        is_passed: true,
        certificate_no: 'TPQI-ROB4-2567-0042'
      },
      {
        student_code: '6720901002',
        student_name: 'นางสาวพัชราภรณ์ วิริยะกุล',
        branch_name: 'เทคโนโลยีสารสนเทศและ AI',
        score: 91,
        is_passed: true,
        certificate_no: 'TPQI-ROB4-2567-0043'
      }
    ]
  },
  {
    id: 'exam-02',
    exam_code: 'EXAM-DSD-2567-02',
    title: 'การทดสอบมาตรฐานฝีมือแรงงานแห่งชาติ: สาขาช่างซ่อมบำรุงรถยนต์ไฟฟ้าแรงดันสูง',
    certification_body: 'DSD_RAYONG',
    target_standard_level: 'สถาบันพัฒนาฝีมือแรงงาน 17 ระยอง - มาตรฐานช่างฝีมือแรงงาน ระดับ 2',
    exam_date: '2026-12-05',
    registration_deadline: '2026-11-25',
    max_seats: 30,
    registered_count: 24,
    status: 'OPEN_FOR_APPLICATION',
    results: []
  }
];

export const initialIncubators: IncubatorProject[] = [
  {
    id: 'incu-01',
    project_code: 'INCU-67-001',
    project_name: 'เครื่องคัดแยกทุเรียนพันธุ์หมอนทองระยองด้วยระบบประมวลผลภาพ AI (Smart Durian Sorter)',
    branch_category: 'เทคโนโลยีสารสนเทศ & เกษตรอัจฉริยะ',
    team_members: ['นายกิตติภูมิ ทรัพย์เจริญ', 'นายธนาธิป เกียรติชัย', 'นางสาวพัชราภรณ์ วิริยะกุล'],
    advisor_teacher: 'อาจารย์ชลธิชา ปัญญารักษ์',
    stage: 'COMMERCIAL_READY',
    maker_space_booked: true,
    maker_space_facility: 'Maker Space Lab 2 (ชุดตัดเลเซอร์และ AI Camera)',
    seed_funding_amount: 80000,
    current_balance: 114500,
    revenue_expenses: [
      { id: 'tx-01', date: '2026-03-01', type: 'INCOME_SALES', amount: 80000, description: 'รับทุนสนับสนุนตั้งต้นจากศูนย์บ่มเพาะ อบจ.ระยอง' },
      { id: 'tx-02', date: '2026-04-10', type: 'EXPENSE_MATERIAL', amount: 35500, description: 'จัดซื้อโมดูลกล้องความเร็วสูงและโครงสร้างอลูมิเนียมโปรไฟล์' },
      { id: 'tx-03', date: '2026-05-18', type: 'INCOME_SALES', amount: 70000, description: 'ส่งมอบเครื่องต้นแบบให้วิสาหกิจชุมชนแปลงใหญ่ทุเรียนเนินพระ' }
    ]
  },
  {
    id: 'incu-02',
    project_code: 'INCU-67-002',
    project_name: 'หุ่นยนต์ทำความสะอาดแผงโซลาร์เซลล์โรงงานแบบอัตโนมัติไร้คนขับ (SolarBot EEC)',
    branch_category: 'หุ่นยนต์และพลังงานสะอาด',
    team_members: ['นายธนากร ปิ่นแก้ว', 'นายสุทธิพงษ์ ใจมั่น'],
    advisor_teacher: 'อาจารย์สมศักดิ์ สายไฟ',
    stage: 'PROTOTYPE_MAKER',
    maker_space_booked: true,
    maker_space_facility: 'Maker Space Lab 1 (CNC & 3D Printer)',
    seed_funding_amount: 60000,
    current_balance: 42000,
    revenue_expenses: [
      { id: 'tx-04', date: '2026-04-01', type: 'INCOME_SALES', amount: 60000, description: 'ทุนสนับสนุนนวัตกรรมอาชีวศึกษา' },
      { id: 'tx-05', date: '2026-04-20', type: 'EXPENSE_MATERIAL', amount: 18000, description: 'จัดซื้อสายพานซิลิโคนและมอเตอร์กันน้ำ IP68' }
    ]
  }
];

// ============================================================================
// PROMPT 17 SEED: e-Saraban, HRIS, Procurement, Facilities
// ============================================================================
export const initialSarabanDocs: SarabanDocument[] = [
  {
    id: 'srb-01',
    doc_number: 'อบจ.รย 0500/ว 142',
    internal_reference: 'รับที่ 892/2567',
    book_type: 'INCOMING',
    subject: 'การจัดสรรงบประมาณเงินอุดหนุนเพื่อยกระดับทักษะหุ่นยนต์อุตสาหกรรม EEC ประจำปีงบประมาณ 2567',
    from_source: 'กองการศึกษา ศาสนาและวัฒนธรรม องค์การบริหารส่วนจังหวัดระยอง',
    to_destination: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    urgency: 'VERY_URGENT',
    secret_level: 'NORMAL',
    status: 'ENDORSED',
    registered_at: '2026-11-08T08:30:00Z',
    endorsement_notes: [
      {
        user_id: 'usr-007',
        user_name: 'นายประวิทย์ ทรัพยากรณ์',
        role_title: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
        comment: 'เรียน ผอ. เพื่อโปรดทราบและพิจารณามอบหมายกลุ่มงานแผนงานและงบประมาณดำเนินการตามขั้นตอน',
        signed_at: '2026-11-08T09:15:00Z'
      },
      {
        user_id: 'usr-001',
        user_name: 'นายสมเกียรติ สว่างอารมณ์',
        role_title: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        comment: 'ทราบ มอบกลุ่มงานแผนงานฯ ประสานงานจัดทำแผนการเบิกจ่ายตามระเบียบพัสดุโดยด่วน',
        signed_at: '2026-11-08T10:30:00Z',
        signature_svg: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="35"><text x="10" y="24" fill="%2310b981" font-family="cursive" font-size="16">Somkiat.S</text></svg>'
      }
    ],
    file_attachment_url: '/saraban/pao-fund-142.pdf'
  },
  {
    id: 'srb-02',
    doc_number: 'อบจ.รย 0501/2567-089',
    book_type: 'OUTGOING',
    subject: 'รายงานผลการประเมินประสิทธิภาพขององค์กรปกครองส่วนท้องถิ่น (LPA) ด้านการศึกษา ประจำปี 2567',
    from_source: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    to_destination: 'นายกองค์การบริหารส่วนจังหวัดระยอง',
    urgency: 'NORMAL',
    secret_level: 'NORMAL',
    status: 'ISSUED',
    registered_at: '2026-11-10T11:00:00Z',
    endorsement_notes: [
      {
        user_id: 'usr-001',
        user_name: 'นายสมเกียรติ สว่างอารมณ์',
        role_title: 'ผู้อำนวยการวิทยาลัยฯ',
        comment: 'อนุมัติลงนามส่งรายงานตัวชี้วัด LPA เรียบร้อยแล้ว',
        signed_at: '2026-11-10T11:30:00Z'
      }
    ]
  }
];

export const initialHrisPersonnel: PersonnelHrisRecord[] = [
  {
    id: 'hr-01',
    employee_id: 'EMP-2558-001',
    full_name: 'นายสมเกียรติ สว่างอารมณ์',
    position: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    department_id: 'dept-strategy',
    employment_type: 'CIVIL_SERVANT',
    today_clock_in: { check_in_time: '07:45', check_out_time: '17:30', status: 'ON_TIME' },
    leave_balance: { sick_leave_days: 30, business_leave_days: 10, vacation_leave_days: 20 },
    leave_requests: []
  },
  {
    id: 'hr-02',
    employee_id: 'EMP-2562-014',
    full_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
    position: 'หัวหน้างานพัฒนาหลักสูตร & ครูผู้สอนสาขาแมคคาทรอนิกส์',
    department_id: 'dept-acad',
    employment_type: 'PAO_GOV_EMPLOYEE',
    today_clock_in: { check_in_time: '07:55', check_out_time: '16:45', status: 'ON_TIME' },
    leave_balance: { sick_leave_days: 28, business_leave_days: 8, vacation_leave_days: 15 },
    leave_requests: [
      {
        id: 'lv-01',
        leave_type: 'BUSINESS',
        start_date: '2026-11-20',
        end_date: '2026-11-21',
        days_count: 2,
        reason: 'ร่วมสัมมนาพัฒนาวิชาชีพครูอาชีวศึกษาภาคตะวันออก ณ พัทยา',
        status: 'APPROVED',
        approved_by: 'นายประสิทธิ์ พรหมดี'
      }
    ]
  },
  {
    id: 'hr-03',
    employee_id: 'EMP-2564-088',
    full_name: 'อาจารย์ธีรภัทร ยานยนต์',
    position: 'ครูผู้สอนสาขาวิชาช่างยนต์และ EV',
    department_id: 'dept-acad',
    employment_type: 'PAO_GOV_EMPLOYEE',
    today_clock_in: { check_in_time: '08:05', status: 'LATE' },
    leave_balance: { sick_leave_days: 25, business_leave_days: 7, vacation_leave_days: 12 },
    leave_requests: []
  }
];

export const initialAssetItems: AssetInventoryItem[] = [
  {
    id: 'ast-01',
    asset_code: 'ครุภัณฑ์ 7110-001-0042/67',
    item_name: 'แขนกลหุ่นยนต์อุตสาหกรรม 6 แกน พร้อมระบบควบคุมอัจฉริยะ',
    serial_number: 'ROB-KUKA-KR6-2026-08',
    department_id: 'dept-acad',
    room_location: 'ห้องปฏิบัติการหุ่นยนต์ EEC 302',
    purchase_price: 850000,
    purchase_date: '2026-02-15',
    status: 'IN_USE',
    qr_code_data: 'TAK-RAYONG://ASSET/7110-001-0042/67'
  },
  {
    id: 'ast-02',
    asset_code: 'ครุภัณฑ์ 7440-003-0105/67',
    item_name: 'เครื่องวิเคราะห์และทดสอบระบบมอเตอร์ไฟฟ้าแรงสูง EV Simulator',
    serial_number: 'EV-TEST-BYD-994',
    department_id: 'dept-acad',
    room_location: 'โรงฝึกงานยานยนต์ EEC 1',
    purchase_price: 650000,
    purchase_date: '2026-03-20',
    status: 'IN_USE',
    qr_code_data: 'TAK-RAYONG://ASSET/7440-003-0105/67'
  }
];

export const initialProcurements: ProcurementRequisition[] = [
  {
    id: 'pr-01',
    pr_number: 'PR-67-0089',
    title: 'ขอจัดซื้อชุดเซนเซอร์และบอร์ดไมโครคอนโทรลเลอร์ Edge AI สำหรับห้องปฏิบัติการไอที',
    requester_name: 'อาจารย์ศิรประภา ดาต้า',
    department_id: 'dept-acad',
    estimated_budget: 140000,
    status: 'INSPECTION_PASSED',
    items_count: 40,
    disbursement_voucher_no: 'ฎีกาที่ 0502/2567-412',
    created_at: '2026-03-15T10:00:00Z'
  }
];

export const initialFacilityBookings: FacilityAndVehicleBooking[] = [
  {
    id: 'fb-01',
    booking_code: 'BK-2567-015',
    category: 'MEETING_ROOM',
    resource_name: 'ห้องประชุมสุพรรณิการ์ 1 (อาคารอำนวยการ ชั้น 3, ความจุ 50 ที่นั่ง)',
    requester_name: 'นายวราวุธ พันธมิตร (กลุ่มงานกลยุทธ์ฯ)',
    start_time: '2026-11-15 09:00',
    end_time: '2026-11-15 12:00',
    objective: 'การประชุมร่วมกับผู้แทนนิคมอุตสาหกรรมมาบตาพุดเพื่อต่อสัญญา MOU ประจำปี',
    status: 'APPROVED'
  },
  {
    id: 'fb-02',
    booking_code: 'BK-2567-016',
    category: 'OFFICIAL_VEHICLE',
    resource_name: 'รถตู้โตโยต้า คอมมิวเตอร์ อบจ.รย 104 (พนักงานขับรถ: นายสมชาย ชำนาญทาง)',
    requester_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
    start_time: '2026-11-18 07:30',
    end_time: '2026-11-18 16:30',
    objective: 'นำนักศึกษาเข้าร่วมการแข่งขันทักษะหุ่นยนต์ระดับภาคตะวันออก ณ มหาวิทยาลัยบูรพา',
    status: 'APPROVED'
  },
  {
    id: 'fb-03',
    booking_code: 'BK-2567-017',
    category: 'MAINTENANCE_REPAIR',
    resource_name: 'ระบบปรับอากาศห้อง Com Lab 405 (อาคารวิทยบริการ)',
    requester_name: 'นางกนกวรรณ จิตต์มั่นคง',
    start_time: '2026-11-12 13:00',
    end_time: '2026-11-12 16:00',
    objective: 'แจ้งซ่อมเครื่องปรับอากาศมีน้ำหยดและเสียงดัง',
    status: 'IN_USE'
  }
];

// ============================================================================
// PROMPT 18 BUILDER: Dynamic Official Order Generator Synced with Bubble Canvas
// ============================================================================
export function generateLiveOfficialOrderData(
  departments: Department[],
  modules: SystemModule[],
  assignments: ModuleAssignment[],
  users: User[],
  documentType: 'APPOINTMENT_ORDER' | 'DUTY_ASSIGNMENT_ORDER' | 'COLLEGE_ANNOUNCEMENT' = 'DUTY_ASSIGNMENT_ORDER',
  scopeDeptId?: string | null
): OfficialOrderDocument {
  const currentYear = 2567;
  const now = new Date();
  const day = now.getDate();
  const monthsTh = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  const dateStr = `สั่ง ณ วันที่ ${day} เดือน ${monthsTh[now.getMonth()]} พ.ศ. ${currentYear}`;

  // Filter departments if scoped
  const targetDepts = scopeDeptId
    ? departments.filter((d) => d.id === scopeDeptId)
    : departments;

  // Build real-time appendix tables from the CURRENT Canvas module assignments!
  const appendix: AppendixDepartmentItem[] = targetDepts.map((dept) => {
    // Find active assignments currently assigned to this department
    const activeDeptAssignments = assignments.filter(
      (a) => a.department_id === dept.id && a.status === 'ACTIVE'
    );
    const assignedModuleIds = new Set(activeDeptAssignments.map((a) => a.module_id));

    // Get the actual module objects
    const deptModules = modules.filter((m) => assignedModuleIds.has(m.id));

    // Find Department Head from users
    const deptHead = users.find(
      (u) => u.department_id === dept.id && (u.role_code === 'DEPARTMENT_ADMIN' || u.role_code === 'DEPUTY_ADMIN')
    );

    return {
      dept_id: dept.id,
      dept_code: dept.code,
      dept_name: dept.name_th,
      head_user_id: deptHead?.id,
      head_name: deptHead ? deptHead.full_name : 'หัวหน้ากลุ่มงาน (อยู่ระหว่างแต่งตั้ง)',
      head_position: deptHead ? (deptHead.position_title || `หัวหน้า${dept.name_th}`) : `หัวหน้า${dept.name_th}`,
      modules: deptModules.map((mod) => {
        const leadUser = users.find((u) => u.id === mod.lead_user_id);
        return {
          module_id: mod.id,
          module_code: mod.code,
          module_name: mod.name_th,
          lead_name: leadUser ? leadUser.full_name : 'ผู้รับผิดชอบงาน',
          personnel_list: [
            leadUser ? leadUser.full_name : 'ผู้รับผิดชอบงานหลัก',
            'เจ้าหน้าที่ประจำงาน 1',
            'เจ้าหน้าที่ประจำงาน 2'
          ],
          mission_scope: mod.description || 'ปฏิบัติหน้าที่ตามขอบข่ายภารกิจที่วิทยาลัยฯ และ อบจ.ระยอง มอบหมาย'
        };
      })
    };
  });

  let title = '';
  let legalRef = '';
  let preamble = '';

  if (documentType === 'APPOINTMENT_ORDER') {
    title = `คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง ที่ ๑๔๑ / ๒๕๖๗\nเรื่อง แต่งตั้งหัวหน้ากลุ่มงานและหัวหน้างาน ประจำปีการศึกษา ๒๕๖๗`;
    legalRef = `อาศัยอำนาจตามความในมาตรา ๓๙ แห่งพระราชบัญญัติระเบียบบริหารราชการกระทรวงศึกษาธิการ พ.ศ. ๒๕๔๖ และที่แก้ไขเพิ่มเติม และระเบียบกระทรวงมหาดไทยว่าด้วยการจัดการศึกษาขององค์กรปกครองส่วนท้องถิ่น พ.ศ. ๒๕๔๘ ประกอบกับมติคณะกรรมการสถานศึกษาและองค์การบริหารส่วนจังหวัดระยอง`;
    preamble = `เพื่อให้การบริหารงานราชการ การจัดการเรียนการสอน และการขับเคลื่อนภารกิจตามนโยบายเขตพัฒนาพิเศษภาคตะวันออก (EEC) ของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง เป็นไปด้วยความเรียบร้อย มีประสิทธิภาพ เกิดผลสัมฤทธิ์สูงสุดแก่ผู้เรียน จึงแต่งตั้งบุคลากรดำรงตำแหน่งและหน้าที่รับผิดชอบตามบัญชีแนบท้ายคำสั่งนี้`;
  } else if (documentType === 'DUTY_ASSIGNMENT_ORDER') {
    title = `คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง ที่ ๑๔๒ / ๒๕๖๗\nเรื่อง มอบหมายหน้าที่และภาระงานรับผิดชอบในกลุ่มงานและงานย่อย ประจำปีการศึกษา ๒๕๖๗`;
    legalRef = `อาศัยอำนาจตามระเบียบกระทรวงมหาดไทยว่าด้วยการจัดการศึกษาขององค์กรปกครองส่วนท้องถิ่น พ.ศ. ๒๕๔๘ ข้อ ๑๘ และพระราชบัญญัติการอาชีวศึกษา พ.ศ. ๒๕๕๑`;
    preamble = `เพื่อให้การดำเนินงานตามโครงสร้างการบริหารจัดการแบบ Decoupled Architecture สอดคล้องกับผังโครงสร้างการปฏิบัติงานจริง และสามารถเชื่อมโยงสายการอนุมัติคำขอ (Approval Workflow) ได้อย่างถูกต้อง รวดเร็ว โปร่งใส จึงมอบหมายหน้าที่และภาระงานรับผิดชอบแก่บุคลากรในสังกัดทั้ง ๕ กลุ่มงาน ตามรายละเอียดบัญชีแนบท้ายคำสั่งนี้`;
  } else {
    title = `ประกาศวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง\nเรื่อง โครงสร้างการแบ่งส่วนราชการและการบริหารจัดการสถานศึกษา ประจำปีการศึกษา ๒๕๖๗`;
    legalRef = `ตามที่องค์การบริหารส่วนจังหวัดระยอง ได้กำหนดกรอบอัตรากำลังและแผนพัฒนาการศึกษาของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง เพื่อรองรับการผลิตกำลังคนวิชาชีพระดับสูงในพื้นที่ EEC`;
    preamble = `วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง จึงประกาศโครงสร้างการบริหารงานทั้ง ๕ กลุ่มงาน และโมดูลงานที่สังกัด เพื่อให้บุคลากร นักเรียน นักศึกษา และสาธารณชนทราบโดยทั่วกัน ตามผังโครงสร้างแนบท้ายประกาศนี้`;
  }

  return {
    id: `ord-${Date.now()}`,
    order_number: '142 / 2567',
    order_year: currentYear,
    document_type: documentType,
    title,
    preamble_text: preamble,
    legal_reference: legalRef,
    scope_department_id: scopeDeptId,
    effective_date_th: dateStr,
    signer_name: 'นายสมเกียรติ สว่างอารมณ์',
    signer_position: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    appendix_data: appendix,
    created_at: now.toISOString(),
    status: 'DRAFT'
  };
}
