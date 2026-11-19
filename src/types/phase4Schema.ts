/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Phase 4 Schema: Prompts 19, 20, 21
 * - Executive MIS Dashboard & Real-time Analytics
 * - Student & Parent Self-Service Portal
 * - QA Automated Test Suite & Deployment
 */

export interface ExecutiveKpiSummary {
  fiscal_year: number;
  semester: string;
  total_budget_thb: number;
  disbursed_budget_thb: number;
  disbursement_percentage: number;
  budget_by_department: {
    dept_id: string;
    dept_name: string;
    allocated_thb: number;
    disbursed_thb: number;
    percentage: number;
  }[];
  student_stats: {
    total_students: number;
    attendance_rate: number;
    dropout_rate: number;
    at_risk_students_count: number;
    internship_students_count: number;
  };
  academic_achievement: {
    branch_name: string;
    student_count: number;
    avg_gpa: number;
    vnet_pass_rate: number;
    tpqi_certified_rate: number;
  }[];
  pending_approvals: {
    dept_id: string;
    dept_name: string;
    pending_count: number;
    urgent_count: number;
    oldest_pending_days: number;
  }[];
  asset_maintenance_status: {
    total_assets: number;
    normal_count: number;
    maintenance_pending_count: number;
    repairing_count: number;
    disposed_count: number;
  };
}

export interface LoanDetails {
  loan_status: 'ไม่ได้กู้ยืม' | 'รอตรวจสอบ' | 'อนุมัติแล้ว' | 'อยู่ระหว่างโอนเงิน' | string;
  loan_type?: string; // เช่น กยศ. กรอ.
  contract_no?: string;
  academic_year?: string;
  approved_amount?: number;
  disbursed_status?: string;
  remarks?: string;
}

export interface TuitionReceiptItem {
  id: string;
  receipt_no: string;
  semester: string;
  academic_year: string;
  description: string;
  amount: number;
  paid_date: string;
  payment_method: string;
  status: 'PAID' | 'PENDING' | 'WAIVED';
}

export interface MajorProgram {
  id: string;
  major_code: string;
  major_name_th: string;
  level: 'ปวช.' | 'ปวส.' | string;
  year_level: string;
  class_group: string;
  department_id: string;
  advisor_name?: string;
  is_active: boolean;
  student_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface StudentMasterRecord {
  id: string;
  student_code: string;
  citizen_id: string;
  birth_date: string;
  title: string;
  first_name: string;
  last_name: string;
  major_id?: string | null;
  major_code: string;
  major_name: string;
  level: string;
  class_group: string;
  gpa: number;
  attendance_rate: number;
  conduct_points: number;
  parent_name: string;
  parent_phone: string;
  parent_relation?: string;
  loan_status: string;
  loan_details: LoanDetails;
  tuition_receipts: TuitionReceiptItem[];
  grades_json?: StudentGradeItem[];
  user_id?: string | null;
  parent_user_id?: string | null;
  student_status?: string;
  import_source?: string;
  created_at?: string;
  updated_at?: string;
}

export interface StudentProfile {
  student_id: string;
  citizen_id: string;
  national_id_masked: string;
  title: string;
  first_name: string;
  last_name: string;
  branch: string;
  study_level: string; // เช่น 'ปวช. 2' หรือ 'ปวส. 1'
  classroom_group: string;
  gpa: number;
  conduct_points: number; // เต็ม 100
  attendance_percentage: number;
  advisor_name: string;
  advisor_phone: string;
  advisor_line_id: string;
  parent_name: string;
  parent_phone: string;
  is_internship: boolean;
  internship_company?: string;
  birth_date: string; // YYYY-MM-DD สำหรับยืนยันตัวตนผู้ปกครอง
  loan_status?: string;
  loan_details?: LoanDetails;
  tuition_receipts?: TuitionReceiptItem[];
}

export interface StudentTimetableItem {
  id: string;
  day_of_week: 'จันทร์' | 'อังคาร' | 'พุธ' | 'พฤหัสบดี' | 'ศุกร์';
  period: string; // เช่น '08:30 - 10:30 น.'
  subject_code: string;
  subject_name: string;
  room: string;
  teacher_name: string;
}

export interface StudentGradeItem {
  subject_code: string;
  subject_name: string;
  credit: number;
  grade: string;
  points: number;
  semester: string;
  academic_year: number;
}

export interface DailyAssemblyRecord {
  date: string;
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'ACTIVITY_LEAVE';
  notes?: string;
}

export interface ConductDeductionLog {
  id: string;
  date: string;
  rule_title: string;
  points_deducted: number;
  balance_remaining: number;
  reporter_name: string;
}

export interface StudentInternshipLog {
  id: string;
  date: string;
  work_title: string;
  work_description: string;
  hours_worked: number;
  supervisor_feedback: string;
  status: 'PENDING' | 'APPROVED' | 'NEEDS_REVISION';
}

export interface StudentOnlinePetition {
  id: string;
  petition_type: 'ศธ.02_TRANSCRIPT' | 'STUDENT_CERTIFICATE' | 'TUITION_FEE_WAIVER' | 'EXAM_RESCHEDULE' | 'TRANSFER_CREDIT';
  petition_title: string;
  submission_date: string;
  status: 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'READY_FOR_PICKUP';
  urgency: 'NORMAL' | 'URGENT';
  remarks?: string;
}

export interface ParentNotificationItem {
  id: string;
  date: string;
  title: string;
  category: 'ATTENDANCE_ALERT' | 'ACADEMIC_REPORT' | 'ANNOUNCEMENT' | 'FEE_RECEIPT';
  message: string;
  read: boolean;
}

export interface QaScenarioResult {
  scenario_key:
    | 'SCENARIO_A_CANVAS_TRANSFER'
    | 'SCENARIO_B_GEO_IP'
    | 'SCENARIO_C_RBAC_ISOLATION'
    | 'SCENARIO_D_CANVAS_TO_DOCX'
    | 'SCENARIO_E_STD02_API_SYNC';
  scenario_name: string;
  category: string;
  description: string;
  status: 'PENDING' | 'RUNNING' | 'PASSED' | 'FAILED';
  execution_time_ms: number;
  test_logs: string[];
  assertion_details: {
    name: string;
    expected: string;
    actual: string;
    passed: boolean;
  }[];
}
