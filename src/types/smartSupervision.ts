export type SupervisionEvaluatorType = 'SUPERVISOR' | 'PEER' | 'CLIENT_STUDENT' | 'SELF';
export type SupervisionBookingStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type SupervisionMode = 'ONSITE' | 'ONLINE';
export type SupervisionReadinessStatus = 'ready' | 'missing' | 'error';

export interface SupervisionReadinessCheck {
  id: 'database' | 'drive' | 'api';
  label: string;
  status: SupervisionReadinessStatus;
  message: string;
  action: string;
  missingItems?: string[];
}

export interface SupervisionReadiness {
  ready: boolean;
  checked_at: string;
  checks: SupervisionReadinessCheck[];
}

export interface SupervisionCriterion {
  id: string;
  domain_key: string;
  name: string;
  description: string;
  score_min: number;
  score_max: number;
  sort_order: number;
  is_active: boolean;
}

export interface SupervisionBooking {
  id: string;
  teacher_id: string;
  teacher_name: string;
  evaluator_id: string;
  evaluator_name: string;
  booked_by: string;
  starts_at: string;
  ends_at: string;
  mode: SupervisionMode;
  location: string;
  meeting_url: string;
  purpose: string;
  academic_year: number;
  semester: number;
  status: SupervisionBookingStatus;
  approval_note: string;
  created_at: string;
}

export interface SupervisionEvaluationScore {
  criterion_id: string;
  criterion_name: string;
  has_evidence: boolean;
  score: number;
  note: string;
}

export interface SupervisionEvaluation {
  id: string;
  booking_id: string | null;
  teacher_id: string;
  teacher_name: string;
  evaluator_id: string;
  evaluator_name: string;
  evaluator_type: SupervisionEvaluatorType;
  academic_year: number;
  semester: number;
  status: 'DRAFT' | 'SUBMITTED' | 'REVIEWED';
  total_score: number;
  max_score: number;
  percentage: number;
  strengths: string;
  improvement_plan: string;
  scores: SupervisionEvaluationScore[];
  drive_file_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupervisionFollowUp {
  id: string;
  evaluation_id: string;
  teacher_id: string;
  assigned_to: string;
  assigned_name: string;
  description: string;
  due_date: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'DONE';
  completion_note: string;
  created_at: string;
}

export interface SupervisionDashboard {
  total_bookings: number;
  pending_bookings: number;
  completed_evaluations: number;
  average_percentage: number;
  upcoming: SupervisionBooking[];
  latest_evaluations: SupervisionEvaluation[];
  status_counts: Array<{ status: string; count: number }>;
  semester_counts: Array<{ semester: number; count: number; average_percentage: number }>;
  calendar: Array<{ date: string; count: number }>;
}
