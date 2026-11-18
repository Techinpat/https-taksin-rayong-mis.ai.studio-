/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Phase 3 Data Types: Prompts 9-15
 */

// ============================================================================
// PROMPT 9: Projects, Planning, & M&E (กลุ่มงานแผนงานและงบประมาณ)
// ============================================================================
export interface StrategicPlan {
  id: string;
  plan_type: '5_YEAR_DEVELOPMENT' | 'ANNUAL_ACTION_PLAN' | 'ACADEMIC_CALENDAR';
  fiscal_year: number;
  title: string;
  vision: string;
  total_budget: number;
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
  milestones_count: number;
  created_at: string;
}

export interface ProjectProposal {
  id: string;
  project_code: string; // e.g. PRJ-2567-001
  title: string;
  module_id: string; // Decoupled reference
  fiscal_year: number;
  strategic_alignment: string; // ความสอดคล้องกับแผน 5 ปี
  proposer_user_id: string;
  proposer_name: string;
  target_group: string;
  target_participants: number;
  actual_participants: number;
  allocated_budget: number;
  spent_budget: number;
  status: 'PROPOSED' | 'APPROVED' | 'IN_PROGRESS' | 'COMPLETED' | 'REPORT_SUBMITTED';
  kpis: {
    indicator: string;
    target: string;
    actual: string;
    achieved: boolean;
  }[];
  satisfaction_score?: number; // e.g. 4.85 / 5.00
  obstacles_summary?: string;
  final_report_doc_url?: string;
  created_at: string;
}

// ============================================================================
// PROMPT 10: Budget, Encumbrance, Internal Control & LPA (กลุ่มงานแผนงานและงบประมาณ)
// ============================================================================
export interface BudgetEncumbrance {
  id: string;
  budget_code: string; // e.g. BG-67-0102
  budget_name: string;
  total_allocated: number;
  encumbered_amount: number; // เงินที่กันไว้สำหรับคำขอที่กำลังอนุมัติ
  disbursed_amount: number;  // เงินที่เบิกจ่ายจริง
  remaining_usable: number;  // เงินคงเหลือที่เบิกได้
  fiscal_year: number;
  quarter: number;
  related_module_id: string;
  status: 'NORMAL' | 'WARNING_LOW' | 'EXHAUSTED';
}

export interface MaterialRequisitionSurvey {
  id: string;
  survey_code: string;
  department_branch: string; // e.g. ช่างยนต์ / แมคคาทรอนิกส์ EEC
  item_name: string;
  item_type: 'WORKSHOP_MATERIAL' | 'TRAINING_EQUIPMENT' | 'HARDWARE_TOOL';
  quantity: number;
  unit: string;
  estimated_unit_price: number;
  total_estimated_price: number;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  justification: string;
  procurement_status: 'SURVEYED' | 'FORWARDED_TO_PROCUREMENT' | 'PR_ISSUED' | 'PROCURED';
  created_at: string;
}

export interface InternalControlPKDocument {
  id: string;
  form_type: 'PK_1' | 'PK_4' | 'PK_5' | 'LPA_EVIDENCE'; // แบบ ปค.1, ปค.4, ปค.5, LPA
  document_number: string;
  title: string;
  fiscal_year: number;
  department_id?: string;
  risk_assessment: {
    risk_factor: string;
    likelihood: 'HIGH' | 'MEDIUM' | 'LOW';
    impact: 'HIGH' | 'MEDIUM' | 'LOW';
    mitigation_measure: string;
    responsible_person: string;
  }[];
  lpa_category?: 'ORGANIZATION_EFFICIENCY' | 'FINANCIAL_GOVERNANCE' | 'EDUCATIONAL_QUALITY';
  lpa_score?: number; // 0-100
  submitted_to_rayong_pao: boolean;
  submission_date?: string;
  status: 'DRAFT' | 'VERIFIED' | 'SUBMITTED_TO_PAO';
}

// ============================================================================
// PROMPT 11: Curriculum, Timetable, Teaching Supervision & Library (กลุ่มงานวิชาการ)
// ============================================================================
export interface CurriculumProgram {
  id: string;
  branch_code: string; // e.g. AUTO-EEC, POWER, MECHA, IT-AI, LOGIS, ACCT, ELEC
  branch_name_th: string;
  level: 'Vocational' | 'High_Vocational'; // ปวช. หรือ ปวส.
  standards_accreditation: string; // สอดคล้อง TPQI / สอศ.
  total_credits: number;
  active_students_count: number;
  lead_teacher: string;
}

export interface TeacherScheduleSlot {
  id: string;
  day_of_week: 'จันทร์' | 'อังคาร' | 'พุธ' | 'พฤหัสบดี' | 'ศุกร์';
  period_time: string; // e.g. 08:30 - 10:30
  course_code: string;
  course_name: string;
  teacher_id: string;
  teacher_name: string;
  classroom_lab: string;
  student_group: string;
  is_substituted?: boolean;
  substitute_teacher_name?: string;
  substitute_reason?: string;
}

export interface TeachingSupervisionRecord {
  id: string;
  supervision_code: string;
  teacher_id: string;
  teacher_name: string;
  course_code: string;
  course_name: string;
  supervisor_name: string;
  observation_date: string;
  rubric_scores: {
    lesson_planning: number; // /10
    active_learning_delivery: number; // /10
    classroom_management: number; // /10
    media_technology_use: number; // /10
    learning_assessment: number; // /10
  };
  total_score: number; // /50
  rating: 'EXCELLENT' | 'VERY_GOOD' | 'GOOD' | 'NEEDS_IMPROVEMENT';
  feedback_notes: string;
  follow_up_action: string;
}

export interface DigitalLibraryAndResearch {
  id: string;
  item_type: 'E_BOOK' | 'CLASSROOM_RESEARCH' | 'INSTITUTIONAL_RESEARCH' | 'TEACHING_PLAN';
  title: string;
  author: string;
  category: string;
  download_count: number;
  doi_or_call_number: string;
  abstract: string;
  file_url: string;
  published_year: number;
}

// ============================================================================
// PROMPT 12: Registrar, e-Grading, Std 02 & Student One-Stop (กลุ่มงานวิชาการ)
// ============================================================================
export interface StudentAdmissionRecord {
  id: string;
  admission_id: string;
  application_no: string;
  citizen_id_masked: string;
  full_name: string;
  applied_branch: string;
  applied_level: 'ปวช.1' | 'ปวส.1';
  gpa_previous: number;
  status: 'APPLICATION_SUBMITTED' | 'EXAM_PASSED' | 'ENROLLED';
  std02_registered_code?: string; // รหัส ศธ.02 เช่น 6720901001
  registration_date: string;
}

export interface CourseGradeRecord {
  id: string;
  student_id: string;
  student_code: string;
  student_name: string;
  classroom: string;
  course_code: string;
  course_name: string;
  attendance_percent: number; // if < 80% => is_ms = true
  is_ms: boolean; // ไม่มีสิทธิ์สอบ (ขาดเรียนเกิน 20%)
  score_midterm: number;
  score_final: number;
  score_practical: number;
  total_score: number;
  grade_letter: '4.0' | '3.5' | '3.0' | '2.5' | '2.0' | '1.5' | '1.0' | '0' | 'มส' | 'ขส';
  retest_status?: 'NONE' | 'REQUESTED' | 'APPROVED' | 'COMPLETED_GRADE_1';
}

export interface StudentOneStopRequest {
  id: string;
  request_no: string;
  student_code: string;
  student_name: string;
  request_type: 'TRANSCRIPT_ROB_01' | 'ENROLLMENT_CERTIFICATE' | 'LEAVE_OF_ABSENCE' | 'RESIGNATION';
  reason: string;
  status: 'PENDING_DOCUMENT' | 'IN_PROCESSING' | 'READY_FOR_PICKUP' | 'ISSUED_DIGITALLY';
  digital_copy_url?: string;
  fee_amount: number;
  payment_status: 'PAID' | 'WAIVED_PAO_WELFARE';
  requested_at: string;
}

// ============================================================================
// PROMPT 13: Quality Assurance (SAR/IQA/EQA) & Dual Vocational Internship (กลุ่มงานวิชาการ)
// ============================================================================
export interface SarQualityIndicator {
  id: string;
  standard_no: number;
  standard_title: string;
  indicator_code: string;
  indicator_name: string;
  target_benchmark: string;
  actual_result: string;
  evaluation_score: number; // 1 to 5
  auto_synced_from: string; // e.g. "โมดูล e-Grading & ทะเบียน" / "โมดูลโครงการและแผนงาน"
  evidence_doc_count: number;
  responsible_unit: string;
  status: 'MET_TARGET' | 'EXCEEDED' | 'NEEDS_DEVELOPMENT';
}

export interface InternshipPartnerCompany {
  id: string;
  company_name: string;
  industry_sector: string; // e.g. ปิโตรเคมีมาบตาพุด / ยานยนต์ไฟฟ้า EEC / โลจิสติกส์ท่าเรือมาบตาพุด
  location: string;
  mou_signed_date: string;
  active_interns_capacity: number;
  current_interns_count: number;
  stipend_daily: number; // เบี้ยเลี้ยงรายวัน
  contact_person: string;
  contact_phone: string;
  rating_score: number; // 4.9 / 5.0
}

export interface StudentInternshipLogbook {
  id: string;
  student_code: string;
  student_name: string;
  company_name: string;
  training_branch: string;
  dispatch_letter_no: string; // หนังสือส่งตัว เช่น อบจ.รย 0501/2567
  period_start: string;
  period_end: string;
  daily_logs_count: number;
  last_log_entry: {
    date: string;
    task_description: string;
    supervisor_comment?: string;
    verified_by_mentor: boolean;
  };
  evaluation_mentor_score?: number; // /100
  evaluation_teacher_score?: number; // /100
  overall_status: 'IN_TRAINING' | 'COMPLETED_SUCCESS' | 'TERMINATED';
}

// ============================================================================
// PROMPT 14: Student Affairs, Discipline 2538 & Welfare (กลุ่มงานพัฒนานักเรียนฯ)
// ============================================================================
export interface FlagAssemblyDailyRecord {
  id: string;
  assembly_date: string;
  total_students: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  sick_count: number;
  activity_type: 'MORNING_ASSEMBLY' | 'SCOUT_DRILL' | 'ROTCS_MILITARY' | 'AWAT_VOLUNTEER';
  attendance_percent: number;
  weather_condition: string;
  duty_teacher: string;
}

export interface StudentDisciplineRecord {
  id: string;
  student_code: string;
  student_name: string;
  classroom: string;
  incident_date: string;
  infraction_category: 'LATE_ATTENDANCE' | 'UNIFORM_VIOLATION' | 'SMOKING_SUBSTANCE' | 'QUARREL_FIGHTING' | 'LEAVING_CAMPUS';
  demerit_points: number; // ตัดคะแนนความประพฤติ
  remaining_points: number; // เริ่มต้น 100 คะแนน
  legal_framework: string; // ระเบียบกระทรวงศึกษาธิการว่าด้วยการลงโทษนักเรียนและนักศึกษา พ.ศ. 2538
  disciplinary_action: 'VERBAL_WARNING' | 'WRITTEN_REPRIMAND' | 'PROBATION' | 'PARENT_SUMMONS' | 'COMMUNITY_SERVICE';
  parental_letter_issued: boolean;
  parental_letter_no?: string;
  resolved: boolean;
}

export interface StudentWelfareClaim {
  id: string;
  student_code: string;
  student_name: string;
  claim_type: 'UNIFORM_SUBSIDY' | 'BOOK_MATERIAL_SUBSIDY' | 'ACCIDENT_INSURANCE' | 'LUNCH_FUND';
  amount: number;
  incident_description?: string;
  hospital_clinic?: string;
  claim_status: 'APPROVED' | 'DISBURSED' | 'PENDING_AUDIT';
  disbursement_date: string;
  pao_receipt_no: string;
}

// ============================================================================
// PROMPT 15: Guidance, GPS Home Visit & Class Advisor Dashboard (กลุ่มงานพัฒนานักเรียนฯ)
// ============================================================================
export interface HomeVisitRecord {
  id: string;
  student_code: string;
  student_name: string;
  classroom: string;
  advisor_teacher: string;
  visit_date: string;
  gps_latitude: number;
  gps_longitude: number;
  gps_location_name: string;
  house_photo_url: string;
  living_condition: 'STABLE_COMFORT' | 'MODERATE' | 'VULNERABLE_POVERTY' | 'URGENT_ASSISTANCE';
  screening_risks: {
    economic_risk: boolean;
    broken_home_risk: boolean;
    substance_abuse_risk: boolean;
    chronic_illness_risk: boolean;
    transportation_hardship: boolean;
  };
  notes: string;
  referred_to_guidance: boolean;
  support_grant_recommended: boolean;
}

export interface IndividualEducationPlan {
  id: string;
  student_code: string;
  student_name: string;
  classroom: string;
  counselor_name: string;
  iep_focus: 'ACADEMIC_REMEDIAL' | 'EMOTIONAL_COUNSELING' | 'CAREER_PATHWAY' | 'SPECIAL_TALENT_BOOST';
  action_steps: {
    step: string;
    deadline: string;
    completed: boolean;
  }[];
  monthly_progress_notes: string;
  status: 'ACTIVE_INTERVENTION' | 'MONITORING' | 'RESOLVED_GOAL_ACHIEVED';
  created_at: string;
}

export interface ClassAdvisorSummary {
  classroom: string; // e.g. ปวช.1 ช่างยนต์ 1 (EEC)
  advisor_name: string;
  total_students: number;
  average_gpa: number;
  assembly_attendance_rate: number;
  discipline_risk_students_count: number;
  home_visits_completed_percent: number;
  monthly_report_status: 'SUBMITTED' | 'DRAFT' | 'APPROVED_BY_DEPT_HEAD';
}
