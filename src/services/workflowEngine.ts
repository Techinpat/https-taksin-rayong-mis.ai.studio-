/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Dynamic Approval Workflow Engine & Notifications (Prompts 6-8)
 */

import type {
  ApprovalWorkflowInstance,
  ApprovalStep,
  SystemNotification,
  WebhookConfig,
  Department,
  User,
  SystemModule
} from '../types/schema.ts';

// Helper to dynamically build approval chain based on the module's ACTIVE department
export function buildDynamicApprovalChain(
  module: SystemModule,
  activeDepartment: Department | null,
  users: User[]
): ApprovalStep[] {
  const fallbackUser: User = users[0] || {
    id: 'usr-admin',
    username: 'admin',
    full_name: 'ผู้ดูแลระบบสูงสุด (Super Admin)',
    position_title: 'ผู้ดูแลระบบสารสนเทศ',
    email: 'admin@trct.ac.th',
    phone: '',
    role_id: 'role-super-admin',
    role_code: 'SUPER_ADMIN',
    is_active: true,
    created_at: new Date().toISOString()
  };

  // 1. Module Lead
  const moduleLeadUser = users.find((u) => u.id === module.lead_user_id) || fallbackUser;

  // 2. Dynamic Department Head (Resolved from the ACTIVE department where module currently lives!)
  let deptHeadUser = users.find((u) => u.department_id === activeDepartment?.id && u.role_code === 'DEPARTMENT_ADMIN');
  if (!deptHeadUser) {
    deptHeadUser = users.find((u) => u.role_code === 'DEPARTMENT_ADMIN') || fallbackUser;
  }

  // 3. College Director (Super Admin)
  const directorUser = users.find((u) => u.role_code === 'SUPER_ADMIN') || fallbackUser;

  return [
    {
      step_number: 1,
      title: `หัวหน้างาน / ผู้รับผิดชอบโมดูล (${module.name_th})`,
      approver_role: 'MODULE_LEAD',
      approver_user_id: moduleLeadUser.id,
      approver_name: moduleLeadUser.full_name,
      approver_position: moduleLeadUser.position_title,
      status: 'APPROVED',
      decision_timestamp: new Date().toISOString(),
      comments: 'ตรวจสอบรายละเอียดเอกสารและงบประมาณเบื้องต้นถูกต้องตามแผนปฏิบัติการ'
    },
    {
      step_number: 2,
      title: `หัวหน้ากลุ่มงาน (${activeDepartment?.name_th || 'กลุ่มงานปัจจุบัน'})`,
      approver_role: 'DEPARTMENT_HEAD',
      approver_user_id: deptHeadUser.id,
      approver_name: deptHeadUser.full_name,
      approver_position: activeDepartment?.head_title || 'หัวหน้ากลุ่มงาน',
      status: 'PENDING'
    },
    {
      step_number: 3,
      title: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      approver_role: 'COLLEGE_DIRECTOR',
      approver_user_id: directorUser.id,
      approver_name: directorUser.full_name,
      approver_position: directorUser.position_title,
      status: 'PENDING'
    }
  ];
}

// Initial Approval Workflows
export const initialWorkflows: ApprovalWorkflowInstance[] = [
  {
    id: 'wf-2567-001',
    document_code: 'REQ-2567-0042',
    module_id: 'mod-acad-01',
    module_name: 'งานพัฒนาหลักสูตรและการจัดการเรียนรู้',
    title: 'ขออนุมัติจัดซื้อชุดฝึกหุ่นยนต์อุตสาหกรรมและแขนกลอัตโนมัติ สำหรับศูนย์ EEC Smart Tech',
    description: 'โครงการพัฒนาสมรรถนะนักศึกษาสาขาแมคคาทรอนิกส์และหุ่นยนต์ เพื่อรองรับมาตรฐานแรงงานในเขตพัฒนาพิเศษภาคตะวันออก (EEC) ประจำปีงบประมาณ 2568',
    creator_user_id: 'usr-008',
    creator_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
    creator_role: 'TEACHER',
    amount: 450000,
    current_step: 2,
    status: 'IN_PROGRESS',
    steps: [
      {
        step_number: 1,
        title: 'ผู้รับผิดชอบโมดูลงานหลักสูตร',
        approver_role: 'MODULE_LEAD',
        approver_user_id: 'usr-008',
        approver_name: 'อาจารย์ชลธิชา ปัญญารักษ์',
        approver_position: 'หัวหน้างานพัฒนาหลักสูตร',
        status: 'APPROVED',
        signature_url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"><text x="10" y="25" fill="%2310b981" font-family="cursive" font-size="16">Cholticha.P</text></svg>',
        pin_verified: true,
        decision_timestamp: '2026-11-10T10:15:00Z',
        comments: 'ตรวจสอบหลักสูตรสอดคล้องกับมาตรฐานอาชีพสถาบันคุณวุฒิวิชาชีพ (TPQI)'
      },
      {
        step_number: 2,
        title: 'หัวหน้ากลุ่มงานวิชาการและจัดการเรียนรู้',
        approver_role: 'DEPARTMENT_HEAD',
        approver_user_id: 'usr-004',
        approver_name: 'นายประสิทธิ์ พรหมดี',
        approver_position: 'หัวหน้ากลุ่มงานวิชาการและจัดการเรียนรู้',
        status: 'PENDING'
      },
      {
        step_number: 3,
        title: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        approver_role: 'COLLEGE_DIRECTOR',
        approver_user_id: 'usr-001',
        approver_name: 'นายสมเกียรติ สว่างอารมณ์',
        approver_position: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        status: 'PENDING'
      }
    ],
    current_department_info: {
      id: 'dept-academic',
      name_th: 'กลุ่มงานวิชาการและจัดการเรียนรู้',
      head_title: 'หัวหน้ากลุ่มงานวิชาการและจัดการเรียนรู้',
      head_user_name: 'นายประสิทธิ์ พรหมดี'
    },
    attachments: [
      'โครงการจัดซื้อชุดฝึกแขนกล_EEC.pdf',
      'ข้อกำหนดทางเทคนิค_TOR.pdf',
      'ตารางเปรียบเทียบราคาพาณิชย์.xlsx'
    ],
    created_at: '2026-11-10T09:00:00Z',
    updated_at: '2026-11-10T10:15:00Z'
  },
  {
    id: 'wf-2567-002',
    document_code: 'REQ-2567-0043',
    module_id: 'mod-plan-02',
    module_name: 'งานงบประมาณและพัสดุ',
    title: 'ขออนุมัติจัดสรรงบประมาณพัฒนาห้องปฏิบัติการคอมพิวเตอร์และระบบเครือข่าย AI Cloud',
    description: 'จัดซื้อเครื่องแม่ข่าย GPU สำหรับงานประมวลผลโมเดลปัญญาประดิษฐ์และเซิร์ฟเวอร์จำลองสถาปัตยกรรม Decoupled',
    creator_user_id: 'usr-003',
    creator_name: 'นายธีรภัทร วัฒนากูล',
    creator_role: 'DEPARTMENT_ADMIN',
    amount: 280000,
    current_step: 3,
    status: 'IN_PROGRESS',
    steps: [
      {
        step_number: 1,
        title: 'หัวหน้างานงบประมาณและพัสดุ',
        approver_role: 'MODULE_LEAD',
        approver_user_id: 'usr-003',
        approver_name: 'นายธีรภัทร วัฒนากูล',
        approver_position: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
        status: 'APPROVED',
        signature_url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"><text x="10" y="25" fill="%2310b981" font-family="cursive" font-size="16">Teerapat.W</text></svg>',
        pin_verified: true,
        decision_timestamp: '2026-11-09T14:20:00Z',
        comments: 'ตรวจสอบเงินงบประมาณ อบจ.ระยอง หมวดค่าครุภัณฑ์เพียงพอ'
      },
      {
        step_number: 2,
        title: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
        approver_role: 'DEPARTMENT_HEAD',
        approver_user_id: 'usr-003',
        approver_name: 'นายธีรภัทร วัฒนากูล',
        approver_position: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
        status: 'APPROVED',
        signature_url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"><text x="10" y="25" fill="%2310b981" font-family="cursive" font-size="16">Teerapat.W</text></svg>',
        pin_verified: true,
        decision_timestamp: '2026-11-09T15:00:00Z',
        comments: 'ผ่านการกลั่นกรองงบประมาณประจำไตรมาสที่ 1'
      },
      {
        step_number: 3,
        title: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        approver_role: 'COLLEGE_DIRECTOR',
        approver_user_id: 'usr-001',
        approver_name: 'นายสมเกียรติ สว่างอารมณ์',
        approver_position: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        status: 'PENDING'
      }
    ],
    current_department_info: {
      id: 'dept-plan',
      name_th: 'กลุ่มงานแผนงานและงบประมาณ',
      head_title: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
      head_user_name: 'นายธีรภัทร วัฒนากูล'
    },
    attachments: [
      'แบบเสนอโครงการปรับปรุงห้องปฏิบัติการ AI.pdf',
      'ใบเสนอราคา_GPU_Server.pdf'
    ],
    created_at: '2026-11-09T11:00:00Z',
    updated_at: '2026-11-09T15:00:00Z'
  },
  {
    id: 'wf-2567-003',
    document_code: 'REQ-2567-0038',
    module_id: 'mod-stud-01',
    module_name: 'งานกิจกรรมนักเรียนนักศึกษา',
    title: 'ขออนุมัติจัดโครงการสัมมนาเตรียมความพร้อมสู่สถานประกอบการและจิตอาสา อบจ.ระยอง',
    description: 'กิจกรรมเสริมหลักสูตรเพื่อปลูกฝังคุณธรรม จริยธรรม และการปรับตัวในการทำงานนิคมอุตสาหกรรมมาบตาพุด',
    creator_user_id: 'usr-005',
    creator_name: 'นางกนกวรรณ จิตต์อารี',
    creator_role: 'DEPARTMENT_ADMIN',
    amount: 75000,
    current_step: 3,
    status: 'APPROVED',
    steps: [
      {
        step_number: 1,
        title: 'หัวหน้างานกิจกรรมนักเรียน',
        approver_role: 'MODULE_LEAD',
        approver_user_id: 'usr-005',
        approver_name: 'นางกนกวรรณ จิตต์อารี',
        approver_position: 'หัวหน้ากลุ่มงานพัฒนากิจการนักเรียน',
        status: 'APPROVED',
        signature_url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"><text x="10" y="25" fill="%2310b981" font-family="cursive" font-size="16">Kanokwan.C</text></svg>',
        pin_verified: true,
        decision_timestamp: '2026-11-06T09:10:00Z',
        comments: 'โครงการผ่านเกณฑ์กิจกรรมพัฒนานักศึกษา'
      },
      {
        step_number: 2,
        title: 'หัวหน้ากลุ่มงานพัฒนากิจการนักเรียน นักศึกษา',
        approver_role: 'DEPARTMENT_HEAD',
        approver_user_id: 'usr-005',
        approver_name: 'นางกนกวรรณ จิตต์อารี',
        approver_position: 'หัวหน้ากลุ่มงานพัฒนากิจการนักเรียน',
        status: 'APPROVED',
        signature_url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"><text x="10" y="25" fill="%2310b981" font-family="cursive" font-size="16">Kanokwan.C</text></svg>',
        pin_verified: true,
        decision_timestamp: '2026-11-06T10:00:00Z',
        comments: 'อนุมัติตามระเบียบกิจกรรมนักศึกษา'
      },
      {
        step_number: 3,
        title: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        approver_role: 'COLLEGE_DIRECTOR',
        approver_user_id: 'usr-001',
        approver_name: 'นายสมเกียรติ สว่างอารมณ์',
        approver_position: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        status: 'APPROVED',
        signature_url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"><text x="10" y="25" fill="%2310b981" font-family="cursive" font-size="16">Somkiat.S</text></svg>',
        pin_verified: true,
        decision_timestamp: '2026-11-06T14:30:00Z',
        comments: 'อนุมัติให้ดำเนินการได้ จัดทำรายงานสรุปเสนอ อบจ.ระยอง หลังเสร็จสิ้น'
      }
    ],
    created_at: '2026-11-05T13:00:00Z',
    updated_at: '2026-11-06T14:30:00Z'
  }
];

// Initial System Notifications
export const initialNotifications: SystemNotification[] = [
  {
    id: 'ntf-001',
    recipient_user_id: 'usr-001',
    title: 'มีเอกสารรอการอนุมัติขั้นสุดท้าย',
    message: 'คำขอ REQ-2567-0043 (งบประมาณพัฒนา AI Cloud 280,000 บาท) ผ่านการกลั่นกรองจากหัวหน้ากลุ่มงานแล้ว รอผู้อำนวยการลงนาม',
    type: 'APPROVAL_PENDING',
    link_url: '#approval',
    is_read: false,
    created_at: '2026-11-09T15:05:00Z'
  },
  {
    id: 'ntf-002',
    recipient_user_id: 'usr-004',
    title: 'เอกสารรอพิจารณาจากกลุ่มงานวิชาการ',
    message: 'คำขอ REQ-2567-0042 (ชุดฝึกหุ่นยนต์อุตสาหกรรม EEC) จากอาจารย์ชลธิชา รอหัวหน้ากลุ่มงานลงนาม',
    type: 'APPROVAL_PENDING',
    link_url: '#approval',
    is_read: false,
    created_at: '2026-11-10T10:16:00Z'
  },
  {
    id: 'ntf-003',
    recipient_user_id: 'usr-001',
    title: 'การย้ายโมดูลข้ามกลุ่มงานสำเร็จ',
    message: 'โมดูลงานโครงการและแผนงาน ถูกปรับโครงสร้างและย้ายสายการอนุมัติไปยังกลุ่มงานแผนงานและงบประมาณแบบ Real-time',
    type: 'MODULE_TRANSFERRED',
    link_url: '#canvas',
    is_read: true,
    created_at: '2026-11-08T11:00:00Z'
  }
];

// Initial Webhook Configuration (LINE Notify / Telegram / Webhook)
export const initialWebhookConfig: WebhookConfig = {
  enabled: true,
  provider: 'LINE_NOTIFY',
  webhook_url: 'https://notify-api.line.me/api/notify',
  secret_token: 'ln_sec_taksin_rayong_pao_token_9876',
  events: {
    on_approval_request: true,
    on_approval_decision: true,
    on_module_transfer: true,
    on_system_alert: true
  },
  last_sent_at: '2026-11-10T10:16:05Z',
  last_status: 'SUCCESS',
  last_response_summary: '200 OK: ส่งข้อความแจ้งเตือนเข้ากลุ่มผู้บริหารและหัวหน้างาน อบจ.ระยอง เรียบร้อย'
};
