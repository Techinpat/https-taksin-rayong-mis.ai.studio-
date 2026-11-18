/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Phase 3 Extended Schema Types: Prompts 16, 17, 18
 */

// ============================================================================
// PROMPT 16: Strategy, MOUs, Skills Assessment & Business Incubation
// ============================================================================
export interface MouAgreement {
  id: string;
  mou_number: string; // e.g. MOU-RY-2566-012
  partner_name: string;
  partner_type: 'INDUSTRIAL_ENTERPRISE' | 'GOV_AGENCY' | 'UNIVERSITY_INSTITUTE' | 'OVERSEAS_PARTNER';
  signing_date: string;
  expiration_date: string;
  days_remaining: number;
  status: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'RENEWED';
  key_objectives: string;
  responsible_lead: string;
  file_url?: string;
  activities: {
    id: string;
    date: string;
    title: string;
    participants_count: number;
    outcome_summary: string;
  }[];
}

export interface SkillStandardExam {
  id: string;
  exam_code: string; // e.g. EXAM-TPQI-2567-01
  title: string;
  certification_body: 'TPQI' | 'DSD_RAYONG' | 'AUTOMOTIVE_INSTITUTE' | 'TARA_ROBOTICS';
  target_standard_level: string; // e.g. "ช่างควบคุมหุ่นยนต์อุตสาหกรรม ระดับ 4"
  exam_date: string;
  registration_deadline: string;
  max_seats: number;
  registered_count: number;
  status: 'OPEN_FOR_APPLICATION' | 'REGISTRATION_CLOSED' | 'EVALUATION_COMPLETED';
  results: {
    student_code: string;
    student_name: string;
    branch_name: string;
    score: number;
    is_passed: boolean;
    certificate_no?: string;
  }[];
}

export interface IncubatorProject {
  id: string;
  project_code: string; // e.g. INCU-67-003
  project_name: string;
  branch_category: string;
  team_members: string[];
  advisor_teacher: string;
  stage: 'IDEA_STAGE' | 'PROTOTYPE_MAKER' | 'TEST_MARKET' | 'COMMERCIAL_READY';
  maker_space_booked: boolean;
  maker_space_facility?: string;
  seed_funding_amount: number;
  revenue_expenses: {
    id: string;
    date: string;
    type: 'INCOME_SALES' | 'EXPENSE_MATERIAL';
    amount: number;
    description: string;
  }[];
  current_balance: number;
}

// ============================================================================
// PROMPT 17: Back-Office Resource Management (e-Saraban, HRIS, Procurement, Facilities)
// ============================================================================
export interface SarabanDocument {
  id: string;
  doc_number: string; // e.g. อบจ.รย 0500/ว 234
  internal_reference?: string;
  book_type: 'INCOMING' | 'OUTGOING' | 'INTERNAL_MEMO' | 'OFFICIAL_ORDER';
  subject: string;
  from_source: string;
  to_destination: string;
  urgency: 'NORMAL' | 'URGENT' | 'VERY_URGENT' | 'CRITICAL_SPEED';
  secret_level: 'NORMAL' | 'CONFIDENTIAL' | 'TOP_SECRET';
  status: 'DRAFT' | 'PROPOSED_TO_DIRECTOR' | 'ENDORSED' | 'ISSUED' | 'ARCHIVED';
  registered_at: string;
  endorsement_notes: {
    user_id: string;
    user_name: string;
    role_title: string;
    comment: string;
    signed_at: string;
    signature_svg?: string;
  }[];
  file_attachment_url?: string;
}

export interface PersonnelHrisRecord {
  id: string;
  employee_id: string; // e.g. EMP-2560-042
  full_name: string;
  position: string;
  department_id: string;
  employment_type: 'CIVIL_SERVANT' | 'PAO_GOV_EMPLOYEE' | 'SPECIAL_CONTRACT';
  today_clock_in?: {
    check_in_time: string;
    check_out_time?: string;
    status: 'ON_TIME' | 'LATE' | 'LEAVE';
  };
  leave_balance: {
    sick_leave_days: number;
    business_leave_days: number;
    vacation_leave_days: number;
  };
  leave_requests: {
    id: string;
    leave_type: 'SICK' | 'BUSINESS' | 'VACATION';
    start_date: string;
    end_date: string;
    days_count: number;
    reason: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    approved_by?: string;
  }[];
}

export interface AssetInventoryItem {
  id: string;
  asset_code: string; // e.g. ครุภัณฑ์ 7110-001-0042/67
  item_name: string;
  serial_number: string;
  department_id: string;
  room_location: string;
  purchase_price: number;
  purchase_date: string;
  status: 'IN_USE' | 'REPAIRING' | 'SURPLUS_DISPOSED';
  qr_code_data: string; // scan string: "TAK-RAYONG://ASSET/7110-001-0042/67"
}

export interface ProcurementRequisition {
  id: string;
  pr_number: string; // e.g. PR-67-0089
  title: string;
  requester_name: string;
  department_id: string;
  estimated_budget: number;
  status: 'PR_SUBMITTED' | 'APPROVED' | 'INSPECTION_PASSED' | 'DISBURSED';
  items_count: number;
  disbursement_voucher_no?: string; // เลขที่ฎีกาเบิกจ่าย
  created_at: string;
}

export interface FacilityAndVehicleBooking {
  id: string;
  booking_code: string; // e.g. BK-2567-015
  category: 'MEETING_ROOM' | 'OFFICIAL_VEHICLE' | 'MAINTENANCE_REPAIR' | 'CANTEEN_LEASE';
  resource_name: string; // e.g. "ห้องประชุมสุพรรณิการ์ 1 (50 ที่นั่ง)", "รถตู้โตโยต้า คอมมิวเตอร์ อบจ.รย 104"
  requester_name: string;
  start_time: string;
  end_time: string;
  objective: string;
  status: 'PENDING' | 'APPROVED' | 'IN_USE' | 'COMPLETED';
}

// ============================================================================
// PROMPT 18: Official Order & Announcement Generator (.docx Export)
// ============================================================================
export interface AppendixDepartmentItem {
  dept_id: string;
  dept_code: string;
  dept_name: string;
  head_user_id?: string;
  head_name: string;
  head_position: string;
  modules: {
    module_id: string;
    module_code: string;
    module_name: string;
    lead_name: string;
    personnel_list: string[];
    mission_scope: string;
  }[];
}

export interface OfficialOrderDocument {
  id: string;
  order_number: string; // e.g. "142 / 2567"
  order_year: number; // 2567
  document_type: 'APPOINTMENT_ORDER' | 'DUTY_ASSIGNMENT_ORDER' | 'COLLEGE_ANNOUNCEMENT';
  title: string;
  preamble_text: string;
  legal_reference: string;
  scope_department_id?: string | null; // null = all departments
  effective_date_th: string;
  signer_name: string;
  signer_position: string;
  appendix_data: AppendixDepartmentItem[];
  created_at: string;
  status: 'DRAFT' | 'OFFICIAL_SIGNED' | 'EXPORTED_DOCX';
}
