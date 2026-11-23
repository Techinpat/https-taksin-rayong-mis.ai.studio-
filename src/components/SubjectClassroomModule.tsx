/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education (TRCT MIS)
 * Subject Classroom Module:
 * - 5-Part Score Breakdown & Grade Lock Protocol (งาน/การบ้าน, ทดสอบย่อย, จิตพิสัย, สอบกลางภาค, สอบปลายภาค = 100 คะแนน)
 * - Period Attendance with Duplicate Check Protection
 * - Assignments & Online Student Submissions
 * - Rubric Grading & Telegram/LINE Alerts
 * - 16-Indicator Teacher & Advisor Evaluation (Mandatory Evaluation Lockout + Mean/S.D. Summary & Export)
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  BookOpen,
  Users,
  CheckSquare,
  FileText,
  ClipboardCheck,
  Plus,
  Upload,
  Download,
  Printer,
  Save,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Send,
  Link2,
  Paperclip,
  RotateCcw,
  Bell,
  Settings2,
  Lock,
  Unlock,
  RefreshCw,
  Award,
  Search,
  ExternalLink,
  X,
  UserPlus,
  ShieldAlert,
  Star,
  BarChart3,
  EyeOff
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

export type ClassroomTabId = 'course_grade' | 'attendance' | 'assignments' | 'grading' | 'evaluation';

export interface SubjectClassroomModuleProps {
  currentUser: EnrichedAuthUser;
  forcedRoleMode?: 'TEACHER' | 'STUDENT' | 'PARENT' | null;
  initialTab?: ClassroomTabId;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

/**
 * 5-Part Score Breakdown (รวม 100 คะแนนเต็ม)
 * 1. งาน/การบ้าน (homework)
 * 2. ทดสอบย่อย (quiz)
 * 3. จิตพิสัย (affective)
 * 4. สอบกลางภาค (midterm)
 * 5. สอบปลายภาค (final)
 */
interface GradeWeights {
  homework: number;
  quiz: number;
  affective: number;
  midterm: number;
  final: number;
}

interface ClassroomStudent {
  id: string;
  student_code: string;
  full_name: string;
  class_room: string;
  parent_name?: string;
  parent_contact?: string;
  scores: {
    homework: number;
    quiz: number;
    affective: number;
    midterm: number;
    final: number;
    attendance_manual?: number | null;
    worksheets?: number;
    exercises?: number;
    project?: number;
  };
}

type AttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE'
  | 'PERSONAL_LEAVE'
  | 'SICK_LEAVE'
  | 'ACTIVITY';

interface AttendanceSession {
  id: string;
  course_id: string;
  date: string;
  period_no: number;
  topic: string;
  recorded_by: string;
  recorded_at: string;
  updated_at?: string;
  records: Record<string, AttendanceStatus>;
}

interface RubricCriterion {
  id: string;
  title: string;
  description: string;
  max_score: number;
}

type AssignmentCategory = 'worksheets' | 'exercises' | 'project';

interface ClassroomAssignment {
  id: string;
  course_id: string;
  title: string;
  description: string;
  category: AssignmentCategory;
  due_at: string;
  max_score: number;
  rubric: RubricCriterion[];
  created_by: string;
  created_at: string;
}

type SubmissionStatus =
  | 'NOT_SUBMITTED'
  | 'SUBMITTED'
  | 'LATE_SUBMITTED'
  | 'REVISION_REQUESTED'
  | 'GRADED';

interface ClassroomSubmission {
  id: string;
  course_id: string;
  assignment_id: string;
  student_code: string;
  student_name: string;
  status: SubmissionStatus;
  submitted_at?: string;
  file_name?: string;
  file_type?: string;
  file_size_bytes?: number;
  file_data_url?: string;
  external_link?: string;
  student_note?: string;
  rubric_scores?: Record<string, number>;
  total_score?: number;
  teacher_feedback?: string;
  graded_by?: string;
  graded_at?: string;
  revision_count?: number;
}

interface GradeLockHistoryEntry {
  action: 'LOCKED' | 'UNLOCKED';
  actor_name: string;
  actor_role: string;
  timestamp: string;
  note?: string;
}

interface ClassroomCourse {
  id: string;
  course_code: string;
  course_name: string;
  class_level: string;
  credits: number;
  semester: string;
  teacher_name: string;
  teacher_id?: string;
  weights: GradeWeights;
  students: ClassroomStudent[];
  created_at: string;
  grade_lock_status?: 'UNLOCKED' | 'LOCKED';
  grade_locked_at?: string | null;
  grade_locked_by?: string | null;
  grade_unlocked_at?: string | null;
  grade_unlocked_by?: string | null;
  grade_lock_history?: GradeLockHistoryEntry[];
}

interface ClassroomNotificationConfig {
  telegram_bot_token: string;
  telegram_chat_id: string;
  line_webhook_or_notify_token: string;
  line_channel_mode: 'LINE_NOTIFY' | 'WEBHOOK_URL';
  auto_notify_student_parent: boolean;
}

interface ClassroomNotificationLog {
  id: string;
  sent_at: string;
  channel: 'IN_APP' | 'TELEGRAM' | 'LINE';
  recipient: string;
  message: string;
  status: 'SENT' | 'SKIPPED' | 'FAILED';
  detail?: string;
}

interface SubjectClassroomState {
  courses: ClassroomCourse[];
  attendance_sessions: AttendanceSession[];
  assignments: ClassroomAssignment[];
  submissions: ClassroomSubmission[];
  notification_config: ClassroomNotificationConfig;
  notification_logs: ClassroomNotificationLog[];
  updated_at: string;
}

interface RegistryStudentOption {
  student_code: string;
  full_name: string;
  class_room: string;
  major_name: string;
  parent_name?: string;
  parent_contact?: string;
}

// ============================================================================
// 16-Indicator Teacher & Advisor Evaluation Interfaces
// ============================================================================
interface EvaluationIndicator {
  no: number;
  category: string;
  text: string;
}

interface EvaluationTarget {
  target_id: string;
  target_type: 'COURSE_TEACHER' | 'HOMEROOM_ADVISOR';
  course_id?: string;
  course_code: string;
  course_name: string;
  teacher_name: string;
  semester: string;
  class_level: string;
}

interface StudentEvaluationStatus {
  student_code: string;
  total_targets: number;
  completed_count: number;
  pending_count: number;
  all_completed: boolean;
  grade_view_locked: boolean;
  completed_target_ids: string[];
  pending_targets: EvaluationTarget[];
}

interface IndicatorStatRow {
  no: number;
  category: string;
  text: string;
  count: number;
  mean: number;
  sd: number | null;
  sd_hidden: boolean;
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
}

interface TeacherEvaluationSummary {
  target_id: string;
  target_type: 'COURSE_TEACHER' | 'HOMEROOM_ADVISOR';
  course_code: string;
  course_name: string;
  teacher_name: string;
  semester: string;
  class_level: string;
  respondent_count: number;
  min_respondents_for_sd: number;
  sd_eligible: boolean;
  overall_mean: number;
  overall_sd: number | null;
  quality_level: string;
  indicators: IndicatorStatRow[];
  comments: Array<{ submitted_at: string; comment: string }>;
}

const ATTENDANCE_OPTIONS: Array<{
  value: AttendanceStatus;
  label: string;
  shortLabel: string;
  activeClass: string;
  countsAsPresent: boolean;
}> = [
  { value: 'PRESENT', label: 'มาเรียน', shortLabel: 'มา', activeClass: 'bg-emerald-700 text-white border-emerald-700', countsAsPresent: true },
  { value: 'LATE', label: 'สาย', shortLabel: 'สาย', activeClass: 'bg-amber-600 text-white border-amber-600', countsAsPresent: true },
  { value: 'ACTIVITY', label: 'กิจกรรม', shortLabel: 'กิจกรรม', activeClass: 'bg-sky-700 text-white border-sky-700', countsAsPresent: true },
  { value: 'SICK_LEAVE', label: 'ลาป่วย', shortLabel: 'ป่วย', activeClass: 'bg-indigo-700 text-white border-indigo-700', countsAsPresent: false },
  { value: 'PERSONAL_LEAVE', label: 'ลากิจ', shortLabel: 'กิจ', activeClass: 'bg-slate-700 text-white border-slate-700', countsAsPresent: false },
  { value: 'ABSENT', label: 'ขาด', shortLabel: 'ขาด', activeClass: 'bg-rose-700 text-white border-rose-700', countsAsPresent: false }
];

const CATEGORY_LABELS: Record<AssignmentCategory, string> = {
  worksheets: 'งาน/การบ้าน (ใบงาน)',
  exercises: 'งาน/การบ้าน (แบบฝึกหัด)',
  project: 'ทดสอบย่อย / ชิ้นงานปฏิบัติ'
};

const RATING_LABELS: Array<{ score: number; label: string }> = [
  { score: 5, label: '5 (มากที่สุด)' },
  { score: 4, label: '4 (มาก)' },
  { score: 3, label: '3 (ปานกลาง)' },
  { score: 2, label: '2 (น้อย)' },
  { score: 1, label: '1 (น้อยที่สุด)' }
];

function computeGradeFromScore(total: number): { grade: string; numeric: number; label: string; tone: string } {
  const s = Number.isFinite(total) ? total : 0;
  if (s >= 80) return { grade: '4', numeric: 4.0, label: 'ดีเยี่ยม', tone: 'text-emerald-700' };
  if (s >= 75) return { grade: '3.5', numeric: 3.5, label: 'ดีมาก', tone: 'text-emerald-700' };
  if (s >= 70) return { grade: '3', numeric: 3.0, label: 'ดี', tone: 'text-sky-700' };
  if (s >= 65) return { grade: '2.5', numeric: 2.5, label: 'ค่อนข้างดี', tone: 'text-sky-700' };
  if (s >= 60) return { grade: '2', numeric: 2.0, label: 'ปานกลาง', tone: 'text-slate-700' };
  if (s >= 55) return { grade: '1.5', numeric: 1.5, label: 'พอใช้', tone: 'text-amber-700' };
  if (s >= 50) return { grade: '1', numeric: 1.0, label: 'ผ่านเกณฑ์ขั้นต่ำ', tone: 'text-amber-700' };
  return { grade: '0', numeric: 0.0, label: 'ไม่ผ่านเกณฑ์', tone: 'text-rose-700' };
}

function getSubmissionStatusMeta(status: SubmissionStatus): { label: string; textClass: string } {
  switch (status) {
    case 'GRADED':
      return { label: 'ตรวจแล้ว', textClass: 'text-emerald-700' };
    case 'SUBMITTED':
      return { label: 'ส่งแล้ว (รอตรวจ)', textClass: 'text-sky-700' };
    case 'LATE_SUBMITTED':
      return { label: 'ส่งล่าช้า', textClass: 'text-amber-700' };
    case 'REVISION_REQUESTED':
      return { label: 'ส่งกลับให้แก้ไข', textClass: 'text-rose-700' };
    case 'NOT_SUBMITTED':
    default:
      return { label: 'ยังไม่ส่ง', textClass: 'text-slate-500' };
  }
}

function formatThaiDateTime(iso: string | undefined | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function escapeCsvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function parseCsvLines(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return lines.map((line) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  });
}

function normalizeWeights5Part(raw: any): GradeWeights {
  if (
    raw &&
    typeof raw.homework === 'number' &&
    typeof raw.quiz === 'number' &&
    typeof raw.affective === 'number' &&
    typeof raw.midterm === 'number' &&
    typeof raw.final === 'number'
  ) {
    return {
      homework: Number(raw.homework) || 0,
      quiz: Number(raw.quiz) || 0,
      affective: Number(raw.affective) || 0,
      midterm: Number(raw.midterm) || 0,
      final: Number(raw.final) || 0
    };
  }
  return {
    homework: 25,
    quiz: 15,
    affective: 10,
    midterm: 20,
    final: 30
  };
}

function normalizeStudentScores5Part(raw: any): ClassroomStudent['scores'] {
  if (
    raw &&
    typeof raw.homework === 'number' &&
    typeof raw.quiz === 'number' &&
    typeof raw.affective === 'number'
  ) {
    return {
      homework: Number(raw.homework) || 0,
      quiz: Number(raw.quiz) || 0,
      affective: Number(raw.affective) || 0,
      midterm: Number(raw.midterm) || 0,
      final: Number(raw.final) || 0
    };
  }
  return {
    homework: Number(raw?.worksheets || 0) + Number(raw?.exercises || 0),
    quiz: Number(raw?.project || 0),
    affective: Number(raw?.attendance_manual ?? 9),
    midterm: Number(raw?.midterm || 0),
    final: Number(raw?.final || 0)
  };
}

export const SubjectClassroomModule: React.FC<SubjectClassroomModuleProps> = ({
  currentUser,
  forcedRoleMode = null,
  initialTab = 'course_grade',
  onShowToast
}) => {
  // =========================================================================
  // ALL REACT HOOKS DECLARED STRICTLY AT THE TOP OF THE COMPONENT
  // =========================================================================
  const [state, setState] = useState<SubjectClassroomState | null>(null);
  const [registryStudents, setRegistryStudents] = useState<RegistryStudentOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ClassroomTabId>(initialTab);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedStudentPreviewCode, setSelectedStudentPreviewCode] = useState<string>('');

  // Tab 1: Course & 5-Part Grade Lock Protocol states
  const [showAddCourseModal, setShowAddCourseModal] = useState<boolean>(false);
  const [newCourseForm, setNewCourseForm] = useState({
    course_code: '',
    course_name: '',
    class_level: 'ปวช.1/1',
    credits: 3,
    semester: '2/2568',
    teacher_name: currentUser?.full_name || 'ครูประจำวิชา'
  });
  const [draftWeights, setDraftWeights] = useState<GradeWeights>({
    homework: 25,
    quiz: 15,
    affective: 10,
    midterm: 20,
    final: 30
  });
  const [draftStudents, setDraftStudents] = useState<ClassroomStudent[]>([]);
  const [hasUnsavedCourseChanges, setHasUnsavedCourseChanges] = useState<boolean>(false);
  const [showAddStudentForm, setShowAddStudentForm] = useState<boolean>(false);
  const [newStudentForm, setNewStudentForm] = useState({
    student_code: '',
    full_name: '',
    class_room: '',
    parent_name: '',
    parent_contact: ''
  });
  const [togglingGradeLock, setTogglingGradeLock] = useState<boolean>(false);
  const [gradeLockNote, setGradeLockNote] = useState<string>('');
  const [simulateMeasurementOfficer, setSimulateMeasurementOfficer] = useState<boolean>(false);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  // Tab 2: Period Attendance states
  const [attendanceDate, setAttendanceDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [attendancePeriod, setAttendancePeriod] = useState<number>(1);
  const [attendanceTopic, setAttendanceTopic] = useState<string>('');
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, AttendanceStatus>>({});
  const [allowDuplicateOverwrite, setAllowDuplicateOverwrite] = useState<boolean>(false);
  const [savingAttendance, setSavingAttendance] = useState<boolean>(false);

  // Tab 3: Assignments & Submissions states
  const [showCreateAssignmentModal, setShowCreateAssignmentModal] = useState<boolean>(false);
  const [newAssignmentForm, setNewAssignmentForm] = useState<{
    title: string;
    description: string;
    category: AssignmentCategory;
    due_at: string;
    rubric: RubricCriterion[];
  }>({
    title: '',
    description: '',
    category: 'worksheets',
    due_at: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 16),
    rubric: [
      { id: 'r-1', title: 'ความถูกต้องของเนื้อหา', description: 'ตรงตามจุดประสงค์การเรียนรู้', max_score: 5 },
      { id: 'r-2', title: 'ความสมบูรณ์และความเรียบร้อย', description: 'จัดรูปแบบและอธิบายครบถ้วน', max_score: 3 },
      { id: 'r-3', title: 'การส่งงานตรงเวลา', description: 'ส่งภายในวันเวลาที่กำหนด', max_score: 2 }
    ]
  });
  const [submitModalAssignment, setSubmitModalAssignment] = useState<ClassroomAssignment | null>(null);
  const [submitFileMeta, setSubmitFileMeta] = useState<{
    name: string;
    type: string;
    size: number;
    dataUrl: string;
  } | null>(null);
  const [submitExternalLink, setSubmitExternalLink] = useState<string>('');
  const [submitStudentNote, setSubmitStudentNote] = useState<string>('');
  const [submittingWork, setSubmittingWork] = useState<boolean>(false);

  // Tab 4: Grading & Feedback states
  const [gradingAssignmentId, setGradingAssignmentId] = useState<string>('');
  const [gradingStudentCode, setGradingStudentCode] = useState<string>('');
  const [gradingStatusFilter, setGradingStatusFilter] = useState<'ALL' | SubmissionStatus>('ALL');
  const [gradingSearch, setGradingSearch] = useState<string>('');
  const [rubricScoreDraft, setRubricScoreDraft] = useState<Record<string, number>>({});
  const [feedbackDraft, setFeedbackDraft] = useState<string>('');
  const [notifyInApp, setNotifyInApp] = useState<boolean>(true);
  const [notifyTelegram, setNotifyTelegram] = useState<boolean>(false);
  const [notifyLine, setNotifyLine] = useState<boolean>(false);
  const [submittingGrade, setSubmittingGrade] = useState<boolean>(false);

  // Notification Settings Panel
  const [showNotifConfig, setShowNotifConfig] = useState<boolean>(false);
  const [notifConfigDraft, setNotifConfigDraft] = useState<ClassroomNotificationConfig>({
    telegram_bot_token: '',
    telegram_chat_id: '',
    line_webhook_or_notify_token: '',
    line_channel_mode: 'WEBHOOK_URL',
    auto_notify_student_parent: true
  });
  const [testingChannel, setTestingChannel] = useState<'TELEGRAM' | 'LINE' | null>(null);

  // Tab 5: 16-Indicator Teacher & Advisor Evaluation + Mandatory Lockout states
  const [evalIndicators, setEvalIndicators] = useState<EvaluationIndicator[]>([]);
  const [evalTargets, setEvalTargets] = useState<EvaluationTarget[]>([]);
  const [evalStudentStatus, setEvalStudentStatus] = useState<StudentEvaluationStatus | null>(null);
  const [evalTeacherSummaries, setEvalTeacherSummaries] = useState<TeacherEvaluationSummary[]>([]);
  const [minRespondentsForSd, setMinRespondentsForSd] = useState<number>(5);
  const [selectedEvalTargetId, setSelectedEvalTargetId] = useState<string>('');
  const [selectedSummaryTargetId, setSelectedSummaryTargetId] = useState<string>('');
  const [evalScoresDraft, setEvalScoresDraft] = useState<Record<string, number>>({});
  const [evalCommentDraft, setEvalCommentDraft] = useState<string>('');
  const [submittingEval, setSubmittingEval] = useState<boolean>(false);
  const [evalLockoutNotice, setEvalLockoutNotice] = useState<string | null>(null);

  // Sync activeTab if initialTab prop changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const effectiveMode: 'TEACHER' | 'STUDENT' | 'PARENT' = useMemo(() => {
    if (forcedRoleMode) return forcedRoleMode;
    if (currentUser?.role_code === 'STUDENT') return 'STUDENT';
    if (currentUser?.role_code === 'PARENT') return 'PARENT';
    return 'TEACHER';
  }, [forcedRoleMode, currentUser?.role_code]);

  const isTeacher = effectiveMode === 'TEACHER';

  // Check if current user is Measurement Officer / Admin (or simulated)
  const canUnlockGradebook = useMemo(() => {
    if (simulateMeasurementOfficer) return true;
    const role = String(currentUser?.role_code || '').toUpperCase();
    const pos = String(currentUser?.position_title || '');
    const dept = String(currentUser?.department || '');
    return (
      role === 'SUPER_ADMIN' ||
      role === 'DEPUTY_ADMIN' ||
      role === 'DEPARTMENT_ADMIN' ||
      pos.includes('วัดผล') ||
      dept.includes('วัดผล')
    );
  }, [simulateMeasurementOfficer, currentUser?.role_code, currentUser?.position_title, currentUser?.department]);

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) onShowToast(msg, type);
    },
    [onShowToast]
  );

  const fetchClassroomState = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/subject-classroom/state', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลชั้นเรียนรายวิชาได้');
      }
      const nextState: SubjectClassroomState = json.data;
      setState(nextState);
      setRegistryStudents(Array.isArray(json.registry_students) ? json.registry_students : []);
      if (nextState.notification_config) {
        setNotifConfigDraft(nextState.notification_config);
      }
      if (nextState.courses.length > 0) {
        setSelectedCourseId((prev) =>
          prev && nextState.courses.some((c) => c.id === prev) ? prev : nextState.courses[0].id
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClassroomState();
  }, [fetchClassroomState]);

  const selectedCourse = useMemo(() => {
    if (!state?.courses.length) return null;
    return state.courses.find((c) => c.id === selectedCourseId) || state.courses[0];
  }, [state?.courses, selectedCourseId]);

  const isCourseGradeLocked = selectedCourse?.grade_lock_status === 'LOCKED';

  // Active student code for Student/Parent view
  const activeViewerStudentCode = useMemo(() => {
    if (isTeacher) {
      return selectedStudentPreviewCode || selectedCourse?.students[0]?.student_code || '6720101001';
    }
    if (selectedStudentPreviewCode) return selectedStudentPreviewCode;
    return selectedCourse?.students[0]?.student_code || currentUser.username || '6720101001';
  }, [isTeacher, selectedStudentPreviewCode, selectedCourse?.students, currentUser.username]);

  const fetchEvaluationsData = useCallback(
    async (studentCodeOverride?: string) => {
      try {
        const stCode = studentCodeOverride || activeViewerStudentCode || '6720101001';
        const res = await fetch(
          `/api/subject-classroom/evaluations?student_code=${encodeURIComponent(stCode)}`,
          { credentials: 'include' }
        );
        const json = await res.json();
        if (!res.ok || !json.success) return;

        const indicators: EvaluationIndicator[] = Array.isArray(json.indicators) ? json.indicators : [];
        const targets: EvaluationTarget[] = Array.isArray(json.targets) ? json.targets : [];
        const stStatus: StudentEvaluationStatus | null = json.student_status || null;
        const summaries: TeacherEvaluationSummary[] = Array.isArray(json.teacher_summaries)
          ? json.teacher_summaries
          : [];

        setEvalIndicators(indicators);
        setEvalTargets(targets);
        setEvalStudentStatus(stStatus);
        setEvalTeacherSummaries(summaries);
        if (typeof json.min_respondents_for_sd === 'number') {
          setMinRespondentsForSd(json.min_respondents_for_sd);
        }

        // Default target selection for student form: pick first pending target or first target
        if (targets.length > 0) {
          setSelectedEvalTargetId((prev) => {
            if (prev && targets.some((t) => t.target_id === prev)) return prev;
            const firstPending = stStatus?.pending_targets?.[0]?.target_id;
            return firstPending || targets[0].target_id;
          });
        }
        if (summaries.length > 0) {
          setSelectedSummaryTargetId((prev) =>
            prev && summaries.some((s) => s.target_id === prev) ? prev : summaries[0].target_id
          );
        }
      } catch {
        // non-fatal
      }
    },
    [activeViewerStudentCode]
  );

  useEffect(() => {
    fetchEvaluationsData(activeViewerStudentCode);
  }, [fetchEvaluationsData, activeViewerStudentCode]);

  // Initialize default 16 scores to 5 whenever selectedEvalTargetId or evalIndicators change
  useEffect(() => {
    if (evalIndicators.length === 0) return;
    setEvalScoresDraft((prev) => {
      if (Object.keys(prev).length === evalIndicators.length) return prev;
      const initial: Record<string, number> = {};
      evalIndicators.forEach((ind) => {
        initial[String(ind.no)] = 5;
      });
      return initial;
    });
  }, [evalIndicators, selectedEvalTargetId]);

  // Mandatory Evaluation Lockout Guard:
  // When in STUDENT mode, if the student tries to view grades (activeTab === 'course_grade')
  // while evalStudentStatus.all_completed === false, automatically bounce them to 'evaluation'!
  useEffect(() => {
    if (
      effectiveMode === 'STUDENT' &&
      activeTab === 'course_grade' &&
      evalStudentStatus &&
      !evalStudentStatus.all_completed
    ) {
      setEvalLockoutNotice(
        `ระบบระงับการแสดงผลการเรียน / GPA ชั่วคราว เนื่องจากคุณยังประเมินการสอนครูผู้สอนและครูที่ปรึกษาไม่ครบ (${evalStudentStatus.completed_count}/${evalStudentStatus.total_targets} รายการ) กรุณาทำแบบประเมิน 16 ตัวชี้วัดด้านล่างให้ครบทุกท่าน ระบบจึงจะปลดล็อกผลการเรียนอัตโนมัติ`
      );
      setActiveTab('evaluation');
    }
  }, [effectiveMode, activeTab, evalStudentStatus]);

  // Sync draft weights & students when switching selected course
  useEffect(() => {
    if (!selectedCourse) return;
    setDraftWeights(normalizeWeights5Part(selectedCourse.weights));
    setDraftStudents(
      selectedCourse.students.map((s) => ({
        ...s,
        scores: normalizeStudentScores5Part(s.scores)
      }))
    );
    setHasUnsavedCourseChanges(false);

    // Determine active student code for Student / Parent mode
    if (!isTeacher && selectedCourse.students.length > 0) {
      const match = selectedCourse.students.find(
        (st) =>
          st.student_code === currentUser.username ||
          st.full_name.includes(currentUser.full_name) ||
          (currentUser.full_name && currentUser.full_name.includes(st.full_name))
      );
      setSelectedStudentPreviewCode((prev) =>
        prev && selectedCourse.students.some((s) => s.student_code === prev)
          ? prev
          : match
          ? match.student_code
          : selectedCourse.students[0].student_code
      );
    }
  }, [selectedCourse, isTeacher, currentUser.username, currentUser.full_name]);

  const courseSessions = useMemo(() => {
    if (!state || !selectedCourse) return [];
    return state.attendance_sessions
      .filter((s) => s.course_id === selectedCourse.id)
      .sort((a, b) => `${b.date}-${b.period_no}`.localeCompare(`${a.date}-${a.period_no}`));
  }, [state, selectedCourse]);

  const existingDuplicateSession = useMemo(() => {
    if (!selectedCourse) return null;
    return (
      courseSessions.find((s) => s.date === attendanceDate && s.period_no === attendancePeriod) || null
    );
  }, [courseSessions, selectedCourse, attendanceDate, attendancePeriod]);

  // Initialize attendance draft when course, date, or period changes
  useEffect(() => {
    if (!selectedCourse) return;
    setAllowDuplicateOverwrite(false);
    if (existingDuplicateSession) {
      setAttendanceDraft({ ...existingDuplicateSession.records });
      setAttendanceTopic(existingDuplicateSession.topic || '');
    } else {
      const fresh: Record<string, AttendanceStatus> = {};
      selectedCourse.students.forEach((st) => {
        fresh[st.student_code] = 'PRESENT';
      });
      setAttendanceDraft(fresh);
      setAttendanceTopic('');
    }
  }, [selectedCourse, attendanceDate, attendancePeriod, existingDuplicateSession]);

  const courseAssignments = useMemo(() => {
    if (!state || !selectedCourse) return [];
    return state.assignments.filter((a) => a.course_id === selectedCourse.id);
  }, [state, selectedCourse]);

  const courseSubmissions = useMemo(() => {
    if (!state || !selectedCourse) return [];
    return state.submissions.filter((s) => s.course_id === selectedCourse.id);
  }, [state, selectedCourse]);

  // Keep grading assignment selection valid
  useEffect(() => {
    if (courseAssignments.length === 0) {
      setGradingAssignmentId('');
      return;
    }
    setGradingAssignmentId((prev) =>
      prev && courseAssignments.some((a) => a.id === prev) ? prev : courseAssignments[0].id
    );
  }, [courseAssignments]);

  const selectedGradingAssignment = useMemo(() => {
    return courseAssignments.find((a) => a.id === gradingAssignmentId) || courseAssignments[0] || null;
  }, [courseAssignments, gradingAssignmentId]);

  // Keep grading student selection valid
  useEffect(() => {
    if (!selectedCourse || selectedCourse.students.length === 0) {
      setGradingStudentCode('');
      return;
    }
    setGradingStudentCode((prev) =>
      prev && selectedCourse.students.some((s) => s.student_code === prev)
        ? prev
        : selectedCourse.students[0].student_code
    );
  }, [selectedCourse]);

  // Load current student's rubric scores & feedback when changing grading assignment or student
  useEffect(() => {
    if (!selectedGradingAssignment || !gradingStudentCode) {
      setRubricScoreDraft({});
      setFeedbackDraft('');
      return;
    }
    const existingSub = courseSubmissions.find(
      (s) => s.assignment_id === selectedGradingAssignment.id && s.student_code === gradingStudentCode
    );
    const nextScores: Record<string, number> = {};
    selectedGradingAssignment.rubric.forEach((crit) => {
      nextScores[crit.id] = Number(existingSub?.rubric_scores?.[crit.id] ?? 0);
    });
    setRubricScoreDraft(nextScores);
    setFeedbackDraft(existingSub?.teacher_feedback || '');
  }, [selectedGradingAssignment, gradingStudentCode, courseSubmissions]);

  // Per-student attendance statistics
  const studentAttendanceStats = useMemo(() => {
    const map: Record<
      string,
      {
        total: number;
        present: number;
        late: number;
        activity: number;
        sick: number;
        personal: number;
        absent: number;
        percent: number;
        eligible: boolean;
      }
    > = {};
    const studentsList = selectedCourse?.students || [];
    studentsList.forEach((st) => {
      let total = 0;
      let present = 0;
      let late = 0;
      let activity = 0;
      let sick = 0;
      let personal = 0;
      let absent = 0;

      courseSessions.forEach((sess) => {
        const stStatus = sess.records[st.student_code];
        if (!stStatus) return;
        total++;
        if (stStatus === 'PRESENT') present++;
        else if (stStatus === 'LATE') late++;
        else if (stStatus === 'ACTIVITY') activity++;
        else if (stStatus === 'SICK_LEAVE') sick++;
        else if (stStatus === 'PERSONAL_LEAVE') personal++;
        else if (stStatus === 'ABSENT') absent++;
      });

      const attendedCount = present + late + activity;
      const percent = total > 0 ? Number(((attendedCount / total) * 100).toFixed(1)) : 100;
      map[st.student_code] = {
        total,
        present,
        late,
        activity,
        sick,
        personal,
        absent,
        percent,
        eligible: percent >= 80
      };
    });
    return map;
  }, [selectedCourse?.students, courseSessions]);

  // Sum of 5-part weights must equal 100
  const totalWeightsSum = useMemo(() => {
    return (
      Number(draftWeights.homework || 0) +
      Number(draftWeights.quiz || 0) +
      Number(draftWeights.affective || 0) +
      Number(draftWeights.midterm || 0) +
      Number(draftWeights.final || 0)
    );
  }, [draftWeights]);

  // Compute full 5-part grade rows for every student in draftStudents
  const computedGradeRows = useMemo(() => {
    return draftStudents.map((st) => {
      const attStat = studentAttendanceStats[st.student_code];
      const homework = Math.min(draftWeights.homework, Math.max(0, Number(st.scores.homework || 0)));
      const quiz = Math.min(draftWeights.quiz, Math.max(0, Number(st.scores.quiz || 0)));
      const affective = Math.min(draftWeights.affective, Math.max(0, Number(st.scores.affective || 0)));
      const midterm = Math.min(draftWeights.midterm, Math.max(0, Number(st.scores.midterm || 0)));
      const finalExam = Math.min(draftWeights.final, Math.max(0, Number(st.scores.final || 0)));

      const total = Number((homework + quiz + affective + midterm + finalExam).toFixed(1));
      const gradeInfo = computeGradeFromScore(total);

      return {
        student: st,
        attendancePercent: attStat ? attStat.percent : 100,
        eligibleForExam: attStat ? attStat.eligible : true,
        homework,
        quiz,
        affective,
        midterm,
        finalExam,
        total,
        gradeInfo
      };
    });
  }, [draftStudents, draftWeights, studentAttendanceStats]);

  // Filtered grading student roster
  const filteredGradingStudents = useMemo(() => {
    if (!selectedCourse || !selectedGradingAssignment) return [];
    const q = gradingSearch.trim().toLowerCase();
    return selectedCourse.students
      .map((st) => {
        const sub = courseSubmissions.find(
          (s) => s.assignment_id === selectedGradingAssignment.id && s.student_code === st.student_code
        );
        const status: SubmissionStatus = sub?.status || 'NOT_SUBMITTED';
        return { student: st, submission: sub || null, status };
      })
      .filter((item) => {
        const matchesStatus = gradingStatusFilter === 'ALL' || item.status === gradingStatusFilter;
        const matchesQuery =
          !q ||
          item.student.full_name.toLowerCase().includes(q) ||
          item.student.student_code.toLowerCase().includes(q);
        return matchesStatus && matchesQuery;
      });
  }, [selectedCourse, selectedGradingAssignment, courseSubmissions, gradingStatusFilter, gradingSearch]);

  const selectedEvalTarget = useMemo(() => {
    if (evalTargets.length === 0) return null;
    return evalTargets.find((t) => t.target_id === selectedEvalTargetId) || evalTargets[0];
  }, [evalTargets, selectedEvalTargetId]);

  const selectedSummaryReport = useMemo(() => {
    if (evalTeacherSummaries.length === 0) return null;
    return (
      evalTeacherSummaries.find((s) => s.target_id === selectedSummaryTargetId) || evalTeacherSummaries[0]
    );
  }, [evalTeacherSummaries, selectedSummaryTargetId]);

  const groupedEvalIndicators = useMemo(() => {
    const groups: Array<{ category: string; items: EvaluationIndicator[] }> = [];
    evalIndicators.forEach((ind) => {
      const existing = groups.find((g) => g.category === ind.category);
      if (existing) {
        existing.items.push(ind);
      } else {
        groups.push({ category: ind.category, items: [ind] });
      }
    });
    return groups;
  }, [evalIndicators]);

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const handleTabClick = (targetTab: ClassroomTabId) => {
    if (
      targetTab === 'course_grade' &&
      effectiveMode === 'STUDENT' &&
      evalStudentStatus &&
      !evalStudentStatus.all_completed
    ) {
      setEvalLockoutNotice(
        `ไม่สามารถเปิดดูผลการเรียน / GPA ได้: คุณยังประเมินการสอนครูผู้สอนและครูที่ปรึกษาไม่ครบ (${evalStudentStatus.completed_count}/${evalStudentStatus.total_targets} ท่าน) กรุณาประเมินให้ครบทุกท่านก่อน`
      );
      setActiveTab('evaluation');
      notify(
        'ระงับการแสดงเกรดชั่วคราว: กรุณาทำแบบประเมินครูผู้สอนและครูที่ปรึกษา 16 ตัวชี้วัดให้ครบก่อนดูผลการเรียน',
        'error'
      );
      return;
    }
    setActiveTab(targetTab);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseForm.course_code.trim() || !newCourseForm.course_name.trim()) {
      notify('กรุณากรอกรหัสวิชาและชื่อวิชา', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/subject-classroom/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newCourseForm)
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'เพิ่มรายวิชาไม่สำเร็จ');
      setState(json.data);
      if (json.created_course?.id) {
        setSelectedCourseId(json.created_course.id);
      }
      setShowAddCourseModal(false);
      setNewCourseForm({
        course_code: '',
        course_name: '',
        class_level: 'ปวช.1/1',
        credits: 3,
        semester: '2/2568',
        teacher_name: currentUser?.full_name || 'ครูประจำวิชา'
      });
      fetchEvaluationsData(activeViewerStudentCode);
      notify(json.message || 'เพิ่มรายวิชาสำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการสร้างรายวิชา', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCourseSetup = async () => {
    if (!selectedCourse) return;
    if (isCourseGradeLocked) {
      notify('รายวิชานี้ถูกล็อกผลคะแนนแล้ว ไม่สามารถแก้ไขได้ ต้องให้เจ้าหน้าที่งานวัดผล/แอดมินปลดล็อกก่อน', 'error');
      return;
    }
    if (totalWeightsSum !== 100) {
      notify(`ผลรวมคะแนนเก็บ 5 ส่วนต้องเท่ากับ 100 คะแนนเต็ม (ปัจจุบัน ${totalWeightsSum} คะแนน)`, 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/subject-classroom/courses/${encodeURIComponent(selectedCourse.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          weights: draftWeights,
          students: draftStudents
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'บันทึกไม่สำเร็จ');
      setState(json.data);
      setHasUnsavedCourseChanges(false);
      notify(json.message || 'บันทึกสัดส่วนคะแนน 5 ส่วนและรายชื่อนักเรียนเรียบร้อยแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการบันทึก', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGradeLockToggle = async (action: 'LOCK' | 'UNLOCK') => {
    if (!selectedCourse) return;
    if (action === 'LOCK' && totalWeightsSum !== 100) {
      notify(`ไม่สามารถยืนยันส่งผลคะแนนได้: สัดส่วนคะแนน 5 ส่วนต้องรวมเท่ากับ 100 คะแนน (ปัจจุบัน ${totalWeightsSum})`, 'error');
      return;
    }
    if (action === 'UNLOCK' && !canUnlockGradebook) {
      notify('เฉพาะเจ้าหน้าที่งานวัดผลหรือแอดมินเท่านั้นที่สามารถปลดล็อกคะแนนได้', 'error');
      return;
    }

    setTogglingGradeLock(true);
    try {
      // Save any pending score edits before locking
      if (action === 'LOCK' && hasUnsavedCourseChanges) {
        const saveRes = await fetch(
          `/api/subject-classroom/courses/${encodeURIComponent(selectedCourse.id)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              weights: draftWeights,
              students: draftStudents
            })
          }
        );
        const saveJson = await saveRes.json();
        if (!saveRes.ok || !saveJson.success) {
          throw new Error(saveJson.error || 'บันทึกคะแนนก่อนล็อกไม่สำเร็จ');
        }
      }

      const res = await fetch(
        `/api/subject-classroom/courses/${encodeURIComponent(selectedCourse.id)}/grade-lock`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            action,
            note:
              gradeLockNote.trim() ||
              (action === 'LOCK'
                ? 'ครูผู้สอนยืนยันส่งผลคะแนน 5 ส่วนให้งานวัดผลและประเมินผล'
                : 'เจ้าหน้าที่งานวัดผล/แอดมิน อนุมัติปลดล็อกคะแนนเพื่อให้ครูแก้ไข'),
            actor_role_override: simulateMeasurementOfficer ? 'MEASUREMENT_OFFICER' : undefined
          })
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ดำเนินการล็อก/ปลดล็อกคะแนนไม่สำเร็จ');
      }
      setState(json.data);
      setHasUnsavedCourseChanges(false);
      setGradeLockNote('');
      notify(json.message || 'อัปเดตสถานะการล็อกเกรดสำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการล็อก/ปลดล็อกคะแนน', 'error');
    } finally {
      setTogglingGradeLock(false);
    }
  };

  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isCourseGradeLocked) {
      notify('รายวิชานี้ถูกล็อกผลคะแนนแล้ว ไม่สามารถนำเข้ารายชื่อเพิ่มได้', 'error');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const rows = parseCsvLines(text);
      if (rows.length === 0) {
        notify('ไฟล์ CSV ว่างเปล่าหรือไม่พบข้อมูลนักเรียน', 'error');
        return;
      }
      const startIndex = /รหัส|student|code/i.test(rows[0][0] || '') ? 1 : 0;
      const existingCodes = new Set(draftStudents.map((s) => s.student_code.toLowerCase()));
      const added: ClassroomStudent[] = [];

      for (let i = startIndex; i < rows.length; i++) {
        const [codeRaw, nameRaw, roomRaw, parentRaw, phoneRaw] = rows[i];
        const studentCode = String(codeRaw || '').trim();
        const fullName = String(nameRaw || '').trim();
        if (!studentCode || !fullName) continue;
        if (existingCodes.has(studentCode.toLowerCase())) continue;
        existingCodes.add(studentCode.toLowerCase());
        added.push({
          id: `cls-csv-${Date.now()}-${i}`,
          student_code: studentCode,
          full_name: fullName,
          class_room: roomRaw || selectedCourse?.class_level || 'ปวช.1/1',
          parent_name: parentRaw || '',
          parent_contact: phoneRaw || '',
          scores: { homework: 0, quiz: 0, affective: draftWeights.affective, midterm: 0, final: 0 }
        });
      }

      if (added.length === 0) {
        notify('ไม่พบรายชื่อนักเรียนใหม่ (อาจมีรหัสนักเรียนอยู่ในวิชานี้ครบแล้ว)', 'error');
      } else {
        setDraftStudents((prev) => [...prev, ...added]);
        setHasUnsavedCourseChanges(true);
        notify(`นำเข้านักเรียนจากไฟล์สำเร็จ ${added.length} คน (กรุณากด "บันทึกน้ำหนักและคะแนน")`, 'success');
      }
      if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleImportFromStd02Registry = () => {
    if (isCourseGradeLocked) {
      notify('รายวิชานี้ถูกล็อกผลคะแนนแล้ว ไม่สามารถดึงรายชื่อเพิ่มได้', 'error');
      return;
    }
    if (registryStudents.length === 0) {
      notify('ไม่พบข้อมูลนักเรียนในทะเบียน ศธ.02 ของระบบ', 'error');
      return;
    }
    const existingCodes = new Set(draftStudents.map((s) => s.student_code.toLowerCase()));
    const added: ClassroomStudent[] = [];
    registryStudents.slice(0, 20).forEach((reg, idx) => {
      if (!reg.student_code || existingCodes.has(reg.student_code.toLowerCase())) return;
      existingCodes.add(reg.student_code.toLowerCase());
      added.push({
        id: `cls-reg-${Date.now()}-${idx}`,
        student_code: reg.student_code,
        full_name: reg.full_name || reg.student_code,
        class_room: reg.class_room || selectedCourse?.class_level || 'ปวช.1/1',
        parent_name: reg.parent_name || '',
        parent_contact: reg.parent_contact || '',
        scores: { homework: 0, quiz: 0, affective: draftWeights.affective, midterm: 0, final: 0 }
      });
    });

    if (added.length === 0) {
      notify('นักเรียนจากทะเบียน ศธ.02 ถูกนำเข้าในรายวิชานี้ครบแล้ว', 'error');
      return;
    }
    setDraftStudents((prev) => [...prev, ...added]);
    setHasUnsavedCourseChanges(true);
    notify(`ดึงรายชื่อนักเรียนจากทะเบียน ศธ.02 เพิ่ม ${added.length} คน (กดบันทึกเพื่อยืนยัน)`, 'success');
  };

  const handleAddSingleStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCourseGradeLocked) return;
    const code = newStudentForm.student_code.trim();
    const name = newStudentForm.full_name.trim();
    if (!code || !name) {
      notify('กรุณาระบุรหัสนักเรียนและชื่อ-นามสกุล', 'error');
      return;
    }
    if (draftStudents.some((s) => s.student_code.toLowerCase() === code.toLowerCase())) {
      notify(`มีรหัสนักเรียน ${code} อยู่ในรายวิชานี้แล้ว`, 'error');
      return;
    }
    setDraftStudents((prev) => [
      ...prev,
      {
        id: `cls-man-${Date.now()}`,
        student_code: code,
        full_name: name,
        class_room: newStudentForm.class_room.trim() || selectedCourse?.class_level || 'ปวช.1/1',
        parent_name: newStudentForm.parent_name.trim(),
        parent_contact: newStudentForm.parent_contact.trim(),
        scores: { homework: 0, quiz: 0, affective: draftWeights.affective, midterm: 0, final: 0 }
      }
    ]);
    setNewStudentForm({ student_code: '', full_name: '', class_room: '', parent_name: '', parent_contact: '' });
    setShowAddStudentForm(false);
    setHasUnsavedCourseChanges(true);
    notify(`เพิ่มนักเรียน "${name}" ลงในรายวิชาแล้ว (กดบันทึกเพื่อยืนยัน)`, 'success');
  };

  const handleDownloadSampleCsv = () => {
    const csv =
      '\uFEFFรหัสนักเรียน,ชื่อ-นามสกุล,ห้องเรียน,ชื่อผู้ปกครอง,เบอร์โทรผู้ปกครอง\r\n' +
      '67202040101,นายปวริศร์ ตากสินระยอง,ปวช.2/1,นางสมใจ ตากสินระยอง,081-234-5678\r\n' +
      '67202040102,นางสาวชลธิชา สายชล,ปวช.2/1,นายมานะ สายชล,089-876-5432\r\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ตัวอย่างนำเข้ารายชื่อนักเรียน_TRCT.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportGradesCsv = () => {
    if (!selectedCourse) return;
    const headers = [
      'ลำดับ',
      'รหัสนักเรียน',
      'ชื่อ-นามสกุล',
      'ห้องเรียน',
      'เข้าเรียน (%)',
      `1. งาน/การบ้าน (${draftWeights.homework})`,
      `2. ทดสอบย่อย (${draftWeights.quiz})`,
      `3. จิตพิสัย (${draftWeights.affective})`,
      `4. สอบกลางภาค (${draftWeights.midterm})`,
      `5. สอบปลายภาค (${draftWeights.final})`,
      'คะแนนรวม (100)',
      'เกรด',
      'ผลการประเมิน',
      'สถานะงานวัดผล'
    ];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...computedGradeRows.map((row, idx) =>
        [
          idx + 1,
          row.student.student_code,
          row.student.full_name,
          row.student.class_room,
          `${row.attendancePercent}%`,
          row.homework,
          row.quiz,
          row.affective,
          row.midterm,
          row.finalExam,
          row.total,
          row.gradeInfo.grade,
          row.eligibleForExam ? row.gradeInfo.label : 'มส. (เวลาเรียนไม่ถึง 80%)',
          isCourseGradeLocked ? 'ส่งงานวัดผลแล้ว (Locked)' : 'กำลังบันทึก (Unlocked)'
        ]
          .map(escapeCsvCell)
          .join(',')
      )
    ];
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ใบสรุปผลการเรียน5ส่วน_${selectedCourse.course_code}_${selectedCourse.semester.replace('/', '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('ส่งออกใบสรุปผลการเรียน 5 ส่วนเป็นไฟล์ Excel (.csv) เรียบร้อยแล้ว', 'success');
  };

  const handleSaveAttendance = async () => {
    if (!selectedCourse) return;
    if (existingDuplicateSession && !allowDuplicateOverwrite) {
      notify('คาบเรียนนี้ถูกเช็คชื่อไว้แล้ว กรุณากด "ปลดล็อกแก้ไขคาบเดิม" หากต้องการแก้ไข', 'error');
      return;
    }
    setSavingAttendance(true);
    try {
      const res = await fetch('/api/subject-classroom/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          course_id: selectedCourse.id,
          date: attendanceDate,
          period_no: attendancePeriod,
          topic: attendanceTopic.trim() || `การเรียนการสอนคาบที่ ${attendancePeriod}`,
          records: attendanceDraft,
          allow_overwrite: allowDuplicateOverwrite
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกการเช็คชื่อไม่สำเร็จ');
      }
      setState(json.data);
      setAllowDuplicateOverwrite(false);
      notify(json.message || 'บันทึกการเช็คชื่อรายคาบสำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'บันทึกการเช็คชื่อไม่สำเร็จ', 'error');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleQuickMarkAllAttendance = (status: AttendanceStatus) => {
    if (!selectedCourse) return;
    const next: Record<string, AttendanceStatus> = {};
    selectedCourse.students.forEach((st) => {
      next[st.student_code] = status;
    });
    setAttendanceDraft(next);
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    if (!newAssignmentForm.title.trim()) {
      notify('กรุณากรอกชื่อใบงานหรือชิ้นงาน', 'error');
      return;
    }
    const validRubric = newAssignmentForm.rubric.filter((r) => r.title.trim());
    if (validRubric.length === 0) {
      notify('กรุณากำหนดเกณฑ์การประเมิน (Rubric) อย่างน้อย 1 ข้อ', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/subject-classroom/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          course_id: selectedCourse.id,
          title: newAssignmentForm.title.trim(),
          description: newAssignmentForm.description.trim(),
          category: newAssignmentForm.category,
          due_at: newAssignmentForm.due_at,
          rubric: validRubric
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'สร้างใบงานไม่สำเร็จ');
      setState(json.data);
      setShowCreateAssignmentModal(false);
      setNewAssignmentForm({
        title: '',
        description: '',
        category: 'worksheets',
        due_at: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 16),
        rubric: [
          { id: `r-${Date.now()}-1`, title: 'ความถูกต้องของเนื้อหา', description: 'ตรงตามจุดประสงค์การเรียนรู้', max_score: 5 },
          { id: `r-${Date.now()}-2`, title: 'ความสมบูรณ์และความเรียบร้อย', description: 'จัดรูปแบบและอธิบายครบถ้วน', max_score: 3 },
          { id: `r-${Date.now()}-3`, title: 'การส่งงานตรงเวลา', description: 'ส่งภายในวันเวลาที่กำหนด', max_score: 2 }
        ]
      });
      notify(json.message || 'สร้างใบงานใหม่เรียบร้อยแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'สร้างใบงานไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/subject-classroom/assignments/${encodeURIComponent(assignmentId)}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ลบใบงานไม่สำเร็จ');
      setState(json.data);
      notify('ลบใบงานเรียบร้อยแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'ลบใบงานไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmissionFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      notify('ขนาดไฟล์ต้องไม่เกิน 2 MB (หากไฟล์ใหญ่กว่านี้แนะนำแนบลิงก์ Google Drive)', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSubmitFileMeta({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: String(reader.result || '')
      });
    };
    reader.readAsDataURL(file);
  };

  const handleStudentSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !submitModalAssignment) return;
    if (!submitFileMeta && !submitExternalLink.trim()) {
      notify('กรุณาอัปโหลดไฟล์งาน (PDF, Word, รูปภาพ) หรือแนบลิงก์ผลงานอย่างน้อย 1 ช่องทาง', 'error');
      return;
    }
    const targetStudentCode = isTeacher
      ? selectedCourse.students[0]?.student_code || currentUser.username
      : activeViewerStudentCode;
    const targetStudentObj = selectedCourse.students.find((s) => s.student_code === targetStudentCode);

    setSubmittingWork(true);
    try {
      const res = await fetch('/api/subject-classroom/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          course_id: selectedCourse.id,
          assignment_id: submitModalAssignment.id,
          student_code: targetStudentCode,
          student_name: targetStudentObj?.full_name || currentUser.full_name,
          file_name: submitFileMeta?.name || '',
          file_type: submitFileMeta?.type || '',
          file_size_bytes: submitFileMeta?.size || 0,
          file_data_url: submitFileMeta?.dataUrl || '',
          external_link: submitExternalLink.trim(),
          student_note: submitStudentNote.trim()
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ส่งงานไม่สำเร็จ');
      setState(json.data);
      setSubmitModalAssignment(null);
      setSubmitFileMeta(null);
      setSubmitExternalLink('');
      setSubmitStudentNote('');
      notify(json.message || 'ส่งงานออนไลน์สำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการส่งงาน', 'error');
    } finally {
      setSubmittingWork(false);
    }
  };

  const handleGradeAction = async (action: 'GRADE' | 'RETURN_REVISION') => {
    if (!selectedCourse || !selectedGradingAssignment || !gradingStudentCode) return;
    const stObj = selectedCourse.students.find((s) => s.student_code === gradingStudentCode);
    setSubmittingGrade(true);
    try {
      const res = await fetch('/api/subject-classroom/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          course_id: selectedCourse.id,
          assignment_id: selectedGradingAssignment.id,
          student_code: gradingStudentCode,
          student_name: stObj?.full_name || gradingStudentCode,
          action,
          rubric_scores: rubricScoreDraft,
          teacher_feedback: feedbackDraft,
          notify_in_app: notifyInApp,
          notify_telegram: notifyTelegram,
          notify_line: notifyLine
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'บันทึกผลตรวจไม่สำเร็จ');
      setState(json.data);
      notify(json.message || 'บันทึกผลตรวจงานและแจ้งเตือนสำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'บันทึกผลตรวจงานไม่สำเร็จ', 'error');
    } finally {
      setSubmittingGrade(false);
    }
  };

  const handleSaveNotifConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/subject-classroom/notification-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(notifConfigDraft)
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'บันทึกการตั้งค่าไม่สำเร็จ');
      setState(json.data);
      notify(json.message || 'บันทึกการตั้งค่า Telegram / LINE สำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'บันทึกการตั้งค่าไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTestNotificationChannel = async (channel: 'TELEGRAM' | 'LINE') => {
    setTestingChannel(channel);
    try {
      const res = await fetch('/api/subject-classroom/test-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ channel, config: notifConfigDraft })
      });
      const json = await res.json();
      if (json.data) setState(json.data);
      notify(json.message || 'ทดสอบส่งแจ้งเตือนแล้ว', json.success ? 'success' : 'error');
    } catch (err: any) {
      notify(err?.message || 'ทดสอบส่งแจ้งเตือนล้มเหลว', 'error');
    } finally {
      setTestingChannel(null);
    }
  };

  // =========================================================================
  // 16-INDICATOR TEACHER EVALUATION HANDLERS
  // =========================================================================
  const handleQuickFillEvaluation = (scoreVal: number) => {
    const next: Record<string, number> = {};
    evalIndicators.forEach((ind) => {
      next[String(ind.no)] = scoreVal;
    });
    setEvalScoresDraft(next);
  };

  const handleSubmitTeacherEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvalTarget) return;
    for (let i = 1; i <= 16; i++) {
      const val = Number(evalScoresDraft[String(i)]);
      if (!val || val < 1 || val > 5) {
        notify(`กรุณาให้คะแนนตัวชี้วัดข้อที่ ${i} (ระดับ 1 - 5)`, 'error');
        return;
      }
    }

    const stObj = selectedCourse?.students.find((s) => s.student_code === activeViewerStudentCode);
    setSubmittingEval(true);
    try {
      const res = await fetch('/api/subject-classroom/evaluations/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          target_id: selectedEvalTarget.target_id,
          student_code: activeViewerStudentCode,
          student_name: stObj?.full_name || currentUser.full_name || activeViewerStudentCode,
          scores: evalScoresDraft,
          comment: evalCommentDraft.trim()
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ส่งแบบประเมินไม่สำเร็จ');
      }

      const nextStatus: StudentEvaluationStatus = json.student_status;
      setEvalStudentStatus(nextStatus);
      if (Array.isArray(json.teacher_summaries)) {
        setEvalTeacherSummaries(json.teacher_summaries);
      }
      setEvalCommentDraft('');
      notify(json.message || 'ส่งแบบประเมินสำเร็จ', 'success');

      // Move automatically to the next pending teacher target if any remain
      if (nextStatus?.pending_targets?.length > 0) {
        setSelectedEvalTargetId(nextStatus.pending_targets[0].target_id);
      } else {
        setEvalLockoutNotice(null);
      }
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการส่งแบบประเมิน', 'error');
    } finally {
      setSubmittingEval(false);
    }
  };

  const handleResetStudentEvaluations = async () => {
    setSubmittingEval(true);
    try {
      const res = await fetch('/api/subject-classroom/evaluations/reset-student', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ student_code: activeViewerStudentCode })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'รีเซ็ตไม่สำเร็จ');
      await fetchEvaluationsData(activeViewerStudentCode);
      notify(json.message || 'รีเซ็ตสถานะการประเมินแล้ว (ระบบล็อกการดูเกรดทำงานทันที)', 'success');
    } catch (err: any) {
      notify(err?.message || 'รีเซ็ตไม่สำเร็จ', 'error');
    } finally {
      setSubmittingEval(false);
    }
  };

  const handleUpdateSdThreshold = async (nextThreshold: number) => {
    setMinRespondentsForSd(nextThreshold);
    try {
      const res = await fetch('/api/subject-classroom/evaluations/threshold', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          min_respondents_for_sd: nextThreshold,
          student_code: activeViewerStudentCode
        })
      });
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.teacher_summaries)) {
        setEvalTeacherSummaries(json.teacher_summaries);
        notify(json.message || `ตั้งค่าเกณฑ์ขั้นต่ำการแสดงค่า S.D. เป็น ${nextThreshold} คนแล้ว`, 'success');
      }
    } catch {
      // ignore
    }
  };

  const handleExportEvaluationSummaryCsv = () => {
    if (!selectedSummaryReport) return;
    const headers = [
      'ข้อที่',
      'ด้านการประเมิน',
      'ตัวชี้วัดการประเมินการสอน (16 ตัวชี้วัด)',
      'จำนวนผู้ประเมิน (คน)',
      'ค่าเฉลี่ย (Mean)',
      'ส่วนเบี่ยงเบนมาตรฐาน (S.D.)',
      'ระดับ5',
      'ระดับ4',
      'ระดับ3',
      'ระดับ2',
      'ระดับ1'
    ];
    const lines = [
      `รายงานสรุปผลการประเมินการสอนครู 16 ตัวชี้วัด,${escapeCsvCell(selectedSummaryReport.teacher_name)},${escapeCsvCell(
        `${selectedSummaryReport.course_code} ${selectedSummaryReport.course_name}`
      )},ภาคเรียน ${selectedSummaryReport.semester}`,
      `จำนวนผู้ประเมินทั้งหมด,${selectedSummaryReport.respondent_count} คน,เกณฑ์ขั้นต่ำแสดงค่า S.D.,${selectedSummaryReport.min_respondents_for_sd} คน,ค่าเฉลี่ยรวม (Mean),${selectedSummaryReport.overall_mean.toFixed(
        2
      )},ค่า S.D. รวม,${
        selectedSummaryReport.sd_eligible && selectedSummaryReport.overall_sd !== null
          ? selectedSummaryReport.overall_sd.toFixed(2)
          : 'ซ่อนค่า S.D. (ผู้ประเมินต่ำกว่าเกณฑ์ขั้นต่ำ)'
      }`,
      '',
      headers.map(escapeCsvCell).join(','),
      ...selectedSummaryReport.indicators.map((ind) =>
        [
          ind.no,
          ind.category,
          ind.text,
          ind.count,
          ind.mean.toFixed(2),
          ind.sd_hidden || ind.sd === null
            ? `ซ่อนค่า S.D. (< ${selectedSummaryReport.min_respondents_for_sd} คน)`
            : ind.sd.toFixed(2),
          ind.distribution['5'],
          ind.distribution['4'],
          ind.distribution['3'],
          ind.distribution['2'],
          ind.distribution['1']
        ]
          .map(escapeCsvCell)
          .join(',')
      )
    ];

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `สรุปผลประเมินครู16ตัวชี้วัด_${selectedSummaryReport.course_code}_${selectedSummaryReport.teacher_name}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('ส่งออกรายงานสรุปผลการประเมินครู 16 ตัวชี้วัด (.csv) เรียบร้อยแล้ว', 'success');
  };

  const currentGradingStudentObj = selectedCourse?.students.find((s) => s.student_code === gradingStudentCode) || null;
  const currentGradingSubmission =
    selectedGradingAssignment && gradingStudentCode
      ? courseSubmissions.find(
          (s) => s.assignment_id === selectedGradingAssignment.id && s.student_code === gradingStudentCode
        ) || null
      : null;

  const rubricLiveTotal = useMemo(() => {
    if (!selectedGradingAssignment) return 0;
    return selectedGradingAssignment.rubric.reduce((sum, crit) => {
      return sum + Number(rubricScoreDraft[crit.id] ?? 0);
    }, 0);
  }, [selectedGradingAssignment, rubricScoreDraft]);

  const personalGradeRow = useMemo(() => {
    if (isTeacher || !activeViewerStudentCode) return null;
    return computedGradeRows.find((r) => r.student.student_code === activeViewerStudentCode) || computedGradeRows[0] || null;
  }, [isTeacher, activeViewerStudentCode, computedGradeRows]);

  // =========================================================================
  // RENDER
  // =========================================================================
  return (
    <div className="space-y-6 pb-8">
      {/* Official Print-Only Header (visible only when printing PDF) */}
      {selectedCourse && (
        <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-4">
          <div className="text-center space-y-1">
            <h1 className="text-lg font-bold text-slate-900">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
            </h1>
            <h2 className="text-base font-bold text-slate-800">
              {activeTab === 'evaluation'
                ? 'รายงานสรุปผลการประเมินการสอนครูผู้สอนและครูที่ปรึกษา 16 ตัวชี้วัด (Mean & S.D.)'
                : 'ใบสรุปผลการเรียนและคะแนนเก็บ 5 ส่วน (Grade Lock Protocol Report)'}
            </h2>
            <p className="text-xs text-slate-700">
              รหัสวิชา {selectedCourse.course_code} ชื่อวิชา {selectedCourse.course_name} · ระดับชั้น {selectedCourse.class_level} · {selectedCourse.credits} หน่วยกิต · ภาคเรียนที่ {selectedCourse.semester}
            </p>
            <p className="text-xs text-slate-600">
              ครูผู้สอน: {selectedCourse.teacher_name} · สถานะคะแนน: {isCourseGradeLocked ? 'ส่งงานวัดผลแล้ว (Locked)' : 'กำลังบันทึก (Unlocked)'} · วันที่พิมพ์เอกสาร: {new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
        </div>
      )}

      {/* Main Workspace Header (Screen) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 print:hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
              <span className="text-emerald-700 font-semibold">กลุ่มงานวิชาการ · งานวัดผลและประกันคุณภาพการสอน</span>
              <span aria-hidden="true">·</span>
              <span>
                {effectiveMode === 'STUDENT'
                  ? 'มุมมองนักเรียน/นักศึกษา'
                  : effectiveMode === 'PARENT'
                  ? 'มุมมองผู้ปกครอง (ติดตามผลการเรียนและงานบุตรหลาน)'
                  : 'มุมมองครูผู้สอนและเจ้าหน้าที่งานวัดผล'}
              </span>
              {selectedCourse && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700">ภาคเรียน {selectedCourse.semester}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold inline-flex items-center gap-1 ${
                      isCourseGradeLocked ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {isCourseGradeLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>สถานะคะแนน: Locked (ส่งงานวัดผลแล้ว)</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3.5 h-3.5" />
                        <span>สถานะคะแนน: Unlocked (เปิดแก้ไข)</span>
                      </>
                    )}
                  </span>
                </>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              ระบบจัดการชั้นเรียน คะแนนเก็บ 5 ส่วน (Grade Lock) & ประเมินการสอนครู 16 ตัวชี้วัด
            </h1>
            <p className="text-sm text-slate-600 max-w-4xl">
              บันทึกคะแนนเก็บ 5 ส่วน (งาน/การบ้าน, ทดสอบย่อย, จิตพิสัย, สอบกลางภาค, สอบปลายภาค = 100 คะแนน) พร้อมระบบล็อกเกรดส่งงานวัดผล และระบบประเมินการสอนครูผู้สอน/ครูที่ปรึกษา 16 ตัวชี้วัด (บังคับประเมินก่อนดูผลการเรียน/GPA)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {effectiveMode === 'STUDENT' && (
              <button
                type="button"
                onClick={() => handleTabClick('course_grade')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  evalStudentStatus && !evalStudentStatus.all_completed
                    ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                <Award className="w-4 h-4" />
                <span>
                  ผลการเรียน / GPA{' '}
                  {evalStudentStatus && !evalStudentStatus.all_completed
                    ? `(รอประเมินครู ${evalStudentStatus.completed_count}/${evalStudentStatus.total_targets})`
                    : '(ปลดล็อกแล้ว)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                fetchClassroomState();
                fetchEvaluationsData(activeViewerStudentCode);
              }}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรชข้อมูล</span>
            </button>

            {isTeacher && (
              <button
                type="button"
                onClick={() => setShowAddCourseModal(true)}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มรายวิชาใหม่</span>
              </button>
            )}
          </div>
        </div>

        {/* Course Selector & Active Student Selector */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <label htmlFor="course-selector" className="text-xs font-semibold text-slate-600 shrink-0">
              รายวิชาที่ใช้งาน:
            </label>
            <select
              id="course-selector"
              value={selectedCourse?.id || ''}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white min-w-[260px] max-w-full"
            >
              {(state?.courses || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.course_code} — {c.course_name} ({c.class_level} · {c.credits} นก.)
                  {c.grade_lock_status === 'LOCKED' ? ' [Locked]' : ''}
                </option>
              ))}
            </select>

            {selectedCourse && selectedCourse.students.length > 0 && (
              <div className="flex items-center gap-2">
                <label htmlFor="viewer-student-select" className="text-xs font-semibold text-slate-600 shrink-0">
                  {effectiveMode === 'PARENT'
                    ? 'บุตรหลาน:'
                    : isTeacher
                    ? 'จำลองรหัสนักเรียน (ทดสอบประเมิน):'
                    : 'นักเรียน:'}
                </label>
                <select
                  id="viewer-student-select"
                  value={activeViewerStudentCode}
                  onChange={(e) => setSelectedStudentPreviewCode(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {selectedCourse.students.map((st) => (
                    <option key={st.student_code} value={st.student_code}>
                      {st.student_code} · {st.full_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {selectedCourse && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
              <span>นักเรียน {selectedCourse.students.length} คน</span>
              <span aria-hidden="true">·</span>
              <span>เช็คชื่อแล้ว {courseSessions.length} คาบ</span>
              <span aria-hidden="true">·</span>
              <span>
                ประเมินครูแล้ว{' '}
                <strong className={evalStudentStatus?.all_completed ? 'text-emerald-700' : 'text-amber-700'}>
                  {evalStudentStatus?.completed_count ?? 0}/{evalStudentStatus?.total_targets ?? 0}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* 5 Functional Module Tabs */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              {
                id: 'course_grade',
                label: '1. คะแนนเก็บ 5 ส่วน & ล็อกเกรด (Grade Lock)',
                icon: BookOpen
              },
              { id: 'attendance', label: '2. เช็คชื่อรายคาบ', icon: CheckSquare },
              { id: 'assignments', label: '3. มอบหมายงานและส่งงานออนไลน์', icon: FileText },
              {
                id: 'grading',
                label: isTeacher ? '4. ตรวจงานและให้คะแนน (Rubric)' : '4. ผลตรวจงานและข้อเสนอแนะครู',
                icon: ClipboardCheck
              },
              {
                id: 'evaluation',
                label: isTeacher
                  ? '5. ประเมินการสอนครู 16 ตัวชี้วัด & สรุปผล (Mean / S.D.)'
                  : '5. ประเมินการสอนครูผู้สอนและครูที่ปรึกษา (16 ตัวชี้วัด)',
                icon: Star
              }
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabClick(t.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="mt-4 p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {loading && !selectedCourse ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          กำลังโหลดข้อมูลชั้นเรียนรายวิชาออนไลน์...
        </div>
      ) : !selectedCourse ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <p className="text-sm text-slate-600">ยังไม่มีรายวิชาในระบบจัดการชั้นเรียน</p>
          {isTeacher && (
            <button
              type="button"
              onClick={() => setShowAddCourseModal(true)}
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>สร้างรายวิชาแรก</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* ================================================================= */}
          {/* TAB 1: 5-PART SCORE BREAKDOWN & GRADE LOCK PROTOCOL               */}
          {/* ================================================================= */}
          {activeTab === 'course_grade' && (
            <div className="space-y-6">
              {/* Mandatory Evaluation Lockout Guard for Student Mode */}
              {effectiveMode === 'STUDENT' && evalStudentStatus && !evalStudentStatus.all_completed ? (
                <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-amber-950">
                        ระงับการแสดงผลการเรียน / GPA ชั่วคราว (Mandatory Evaluation Lockout)
                      </h2>
                      <p className="text-xs text-amber-900 leading-relaxed">
                        นักศึกษายังประเมินการสอนครูผู้สอนและครูที่ปรึกษาในภาคเรียนปัจจุบันไม่ครบทุกท่าน (ประเมินแล้ว{' '}
                        <strong>
                          {evalStudentStatus.completed_count}/{evalStudentStatus.total_targets}
                        </strong>{' '}
                        รายการ) กรุณาทำแบบประเมินมาตรฐาน 16 ตัวชี้วัดให้ครบก่อน ระบบจึงจะเปิดให้ดูคะแนนและเกรดเฉลี่ย
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('evaluation')}
                    className="px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Star className="w-4 h-4" />
                    <span>ไปที่หน้าประเมินการสอนครูผู้สอนและครูที่ปรึกษา 16 ตัวชี้วัด</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Student/Parent Personal 5-Part Grade Summary Card */}
                  {!isTeacher && personalGradeRow && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                        <div>
                          <div className="text-xs text-slate-500 font-medium">
                            ผลการเรียนรายวิชา (คะแนนเก็บ 5 ส่วน) · {selectedCourse.course_code} {selectedCourse.course_name}
                          </div>
                          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                            {personalGradeRow.student.full_name} ({personalGradeRow.student.student_code})
                          </h2>
                        </div>
                        <div className="flex items-center gap-5 font-mono tabular-nums">
                          <div>
                            <div className="text-[11px] text-slate-500">คะแนนรวม 5 ส่วน</div>
                            <div className="text-2xl font-bold text-slate-900">{personalGradeRow.total} / 100</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">เกรดรายวิชา</div>
                            <div className={`text-2xl font-bold ${personalGradeRow.gradeInfo.tone}`}>
                              {personalGradeRow.eligibleForExam ? personalGradeRow.gradeInfo.grade : 'มส.'}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {[
                          { label: '1. งาน/การบ้าน', score: personalGradeRow.homework, max: draftWeights.homework },
                          { label: '2. ทดสอบย่อย', score: personalGradeRow.quiz, max: draftWeights.quiz },
                          { label: '3. จิตพิสัย', score: personalGradeRow.affective, max: draftWeights.affective },
                          { label: '4. สอบกลางภาค', score: personalGradeRow.midterm, max: draftWeights.midterm },
                          { label: '5. สอบปลายภาค', score: personalGradeRow.finalExam, max: draftWeights.final }
                        ].map((comp) => (
                          <div key={comp.label} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <div className="text-xs text-slate-500 font-medium">{comp.label}</div>
                            <div className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-1">
                              {comp.score} <span className="text-xs text-slate-400">/ {comp.max}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Grade Lock Protocol Control Banner (Teacher / Measurement Officer / Admin) */}
                  {isTeacher && (
                    <div
                      className={`rounded-2xl border p-5 sm:p-6 space-y-4 print:hidden ${
                        isCourseGradeLocked
                          ? 'bg-rose-50/70 border-rose-200'
                          : 'bg-emerald-50/50 border-emerald-200'
                      }`}
                    >
                      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {isCourseGradeLocked ? (
                              <span className="px-2.5 py-1 rounded-md bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
                                <Lock className="w-3.5 h-3.5" />
                                <span>สถานะ: ล็อกผลคะแนนแล้ว (Locked)</span>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
                                <Unlock className="w-3.5 h-3.5" />
                                <span>สถานะ: เปิดบันทึกคะแนน (Unlocked)</span>
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-700">
                              ระบบล็อกเกรดและส่งผลคะแนนงานวัดผล (Grade Lock Protocol)
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            {isCourseGradeLocked
                              ? `ยืนยันส่งผลคะแนนให้งานวัดผลแล้วเมื่อ ${formatThaiDateTime(
                                  selectedCourse.grade_locked_at
                                )} โดย ${
                                  selectedCourse.grade_locked_by || selectedCourse.teacher_name
                                } — ช่องกรอกคะแนนทั้งหมดถูกล็อก ครูผู้สอนไม่สามารถแก้ไขได้ (เฉพาะเจ้าหน้าที่งานวัดผล/แอดมินเท่านั้นที่ปลดล็อกได้)`
                              : 'เมื่อครูผู้สอนกรอกคะแนนเก็บครบทั้ง 5 ส่วน (รวม 100 คะแนน) และกดปุ่ม "ยืนยันส่งผลคะแนนให้งานวัดผล" ระบบจะล็อกช่องกรอกคะแนนทั้งหมดทันที'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {/* Role simulator toggle so testers can verify Teacher Lock vs Measurement Officer Unlock */}
                          <label className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={simulateMeasurementOfficer}
                              onChange={(e) => setSimulateMeasurementOfficer(e.target.checked)}
                              className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                            />
                            <span>จำลองสิทธิ์เจ้าหน้าที่งานวัดผล/แอดมิน</span>
                          </label>

                          {!isCourseGradeLocked ? (
                            <button
                              type="button"
                              onClick={() => handleGradeLockToggle('LOCK')}
                              disabled={togglingGradeLock || totalWeightsSum !== 100}
                              className="px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
                            >
                              <Lock className="w-4 h-4" />
                              <span>
                                {togglingGradeLock
                                  ? 'กำลังส่งผลคะแนน...'
                                  : 'ยืนยันส่งผลคะแนนให้งานวัดผล (Lock Grades)'}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleGradeLockToggle('UNLOCK')}
                              disabled={togglingGradeLock || !canUnlockGradebook}
                              title={
                                canUnlockGradebook
                                  ? 'คลิกเพื่อปลดล็อกคะแนนให้ครูแก้ไข'
                                  : 'เฉพาะเจ้าหน้าที่งานวัดผลหรือแอดมินเท่านั้นที่กดปลดล็อกได้'
                              }
                              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-40"
                            >
                              <Unlock className="w-4 h-4" />
                              <span>
                                {togglingGradeLock
                                  ? 'กำลังปลดล็อก...'
                                  : 'ปลดล็อกคะแนน (เฉพาะเจ้าหน้าที่งานวัดผล / แอดมิน)'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      {selectedCourse.grade_lock_history && selectedCourse.grade_lock_history.length > 0 && (
                        <div className="pt-3 border-t border-slate-200/70 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                          <span className="font-bold text-slate-800">ประวัติการล็อก/ปลดล็อกล่าสุด:</span>
                          {selectedCourse.grade_lock_history.slice(0, 2).map((h, i) => (
                            <span
                              key={`${h.timestamp}-${i}`}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-mono"
                            >
                              [{h.action}] {h.actor_name} ({formatThaiDateTime(h.timestamp)})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Teacher 5-Part Weight Configuration Panel */}
                  {isTeacher && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 print:hidden">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-bold text-slate-900">
                            ตั้งค่าสัดส่วนคะแนนเก็บ 5 ส่วน (รวม 100 คะแนนเต็ม)
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            แบ่งเป็น 1. งาน/การบ้าน · 2. ทดสอบย่อย · 3. จิตพิสัย · 4. สอบกลางภาค · 5. สอบปลายภาค (ต้องรวมกันได้ 100 คะแนนเต็ม)
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`text-xs font-mono tabular-nums font-bold ${
                              totalWeightsSum === 100 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            ผลรวม 5 ส่วน: {totalWeightsSum} / 100 คะแนน
                          </span>
                          <button
                            type="button"
                            onClick={handleSaveCourseSetup}
                            disabled={saving || totalWeightsSum !== 100 || isCourseGradeLocked}
                            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            <Save className="w-4 h-4" />
                            <span>
                              {isCourseGradeLocked
                                ? 'ล็อกคะแนนแล้ว'
                                : saving
                                ? 'กำลังบันทึก...'
                                : 'บันทึกสัดส่วนและคะแนน'}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {(
                          [
                            { key: 'homework', label: '1. งาน/การบ้าน' },
                            { key: 'quiz', label: '2. ทดสอบย่อย' },
                            { key: 'affective', label: '3. จิตพิสัย' },
                            { key: 'midterm', label: '4. สอบกลางภาค' },
                            { key: 'final', label: '5. สอบปลายภาค' }
                          ] as const
                        ).map((item) => (
                          <div key={item.key} className="space-y-1">
                            <label
                              htmlFor={`weight-${item.key}`}
                              className="block text-xs font-semibold text-slate-700"
                            >
                              {item.label} (คะแนนเต็ม)
                            </label>
                            <input
                              id={`weight-${item.key}`}
                              type="number"
                              min={0}
                              max={100}
                              disabled={isCourseGradeLocked}
                              value={draftWeights[item.key]}
                              onChange={(e) => {
                                const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                setDraftWeights((prev) => ({ ...prev, [item.key]: val }));
                                setHasUnsavedCourseChanges(true);
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-600 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Roster Import & 5-Part Gradebook Table */}
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden print:border-0 print:rounded-none">
                    <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          ตารางบันทึกคะแนนเก็บ 5 ส่วนและคำนวณเกรดอัตโนมัติ (เกรด 0 – 4)
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {selectedCourse.course_code} {selectedCourse.course_name} · {selectedCourse.class_level} · {selectedCourse.credits} หน่วยกิต
                          {hasUnsavedCourseChanges && !isCourseGradeLocked && (
                            <span className="text-amber-700 font-semibold ml-2">
                              (มีการแก้ไขคะแนนที่ยังไม่บันทึก)
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isTeacher && (
                          <>
                            <input
                              ref={csvFileInputRef}
                              type="file"
                              accept=".csv,.txt"
                              onChange={handleImportCsvFile}
                              className="hidden"
                            />
                            <button
                              type="button"
                              disabled={isCourseGradeLocked}
                              onClick={() => csvFileInputRef.current?.click()}
                              className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Upload className="w-3.5 h-3.5 text-emerald-700" />
                              <span>นำเข้า CSV/Excel</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleDownloadSampleCsv}
                              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>ไฟล์ตัวอย่าง CSV</span>
                            </button>
                            <button
                              type="button"
                              disabled={isCourseGradeLocked}
                              onClick={handleImportFromStd02Registry}
                              className="px-3 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>ดึงจากทะเบียน ศธ.02</span>
                            </button>
                            <button
                              type="button"
                              disabled={isCourseGradeLocked}
                              onClick={() => setShowAddStudentForm((v) => !v)}
                              className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>เพิ่มนักเรียน</span>
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={handleExportGradesCsv}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>ส่งออก Excel (.csv)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>พิมพ์ PDF</span>
                        </button>
                      </div>
                    </div>

                    {/* Inline Quick Add Student Row */}
                    {isTeacher && showAddStudentForm && !isCourseGradeLocked && (
                      <form
                        onSubmit={handleAddSingleStudent}
                        className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 print:hidden"
                      >
                        <input
                          type="text"
                          placeholder="รหัสนักเรียน *"
                          value={newStudentForm.student_code}
                          onChange={(e) => setNewStudentForm((p) => ({ ...p, student_code: e.target.value }))}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                          required
                        />
                        <input
                          type="text"
                          placeholder="ชื่อ-นามสกุล *"
                          value={newStudentForm.full_name}
                          onChange={(e) => setNewStudentForm((p) => ({ ...p, full_name: e.target.value }))}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                          required
                        />
                        <input
                          type="text"
                          placeholder="ห้องเรียน (เช่น ปวช.2/1)"
                          value={newStudentForm.class_room}
                          onChange={(e) => setNewStudentForm((p) => ({ ...p, class_room: e.target.value }))}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          placeholder="ชื่อผู้ปกครอง"
                          value={newStudentForm.parent_name}
                          onChange={(e) => setNewStudentForm((p) => ({ ...p, parent_name: e.target.value }))}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          placeholder="เบอร์โทรผู้ปกครอง"
                          value={newStudentForm.parent_contact}
                          onChange={(e) => setNewStudentForm((p) => ({ ...p, parent_contact: e.target.value }))}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="submit"
                            className="flex-1 px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            เพิ่มรายชื่อ
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAddStudentForm(false)}
                            className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-600 cursor-pointer"
                          >
                            ปิด
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs min-w-[940px]">
                        <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4">#</th>
                            <th className="py-3 px-3">รหัสนักเรียน / ชื่อ-นามสกุล</th>
                            <th className="py-3 px-2 text-right">1. งาน/การบ้าน ({draftWeights.homework})</th>
                            <th className="py-3 px-2 text-right">2. ทดสอบย่อย ({draftWeights.quiz})</th>
                            <th className="py-3 px-2 text-right">3. จิตพิสัย ({draftWeights.affective})</th>
                            <th className="py-3 px-2 text-right">4. สอบกลางภาค ({draftWeights.midterm})</th>
                            <th className="py-3 px-2 text-right">5. สอบปลายภาค ({draftWeights.final})</th>
                            <th className="py-3 px-3 text-right">คะแนนรวม (100)</th>
                            <th className="py-3 px-4 text-center">เกรด</th>
                            {isTeacher && <th className="py-3 px-3 text-right print:hidden">จัดการ</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(isTeacher
                            ? computedGradeRows
                            : computedGradeRows.filter((r) => r.student.student_code === activeViewerStudentCode)
                          ).map((row, idx) => (
                            <tr key={row.student.student_code} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{idx + 1}</td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-900">{row.student.full_name}</div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  {row.student.student_code} · {row.student.class_room} · เวลาเรียน {row.attendancePercent}%
                                </div>
                              </td>
                              {(
                                [
                                  { key: 'homework', val: row.homework, max: draftWeights.homework },
                                  { key: 'quiz', val: row.quiz, max: draftWeights.quiz },
                                  { key: 'affective', val: row.affective, max: draftWeights.affective },
                                  { key: 'midterm', val: row.midterm, max: draftWeights.midterm },
                                  { key: 'final', val: row.finalExam, max: draftWeights.final }
                                ] as const
                              ).map((cell) => (
                                <td key={cell.key} className="py-2 px-2 text-right font-mono tabular-nums">
                                  {isTeacher ? (
                                    <input
                                      type="number"
                                      min={0}
                                      max={cell.max}
                                      step="0.5"
                                      disabled={isCourseGradeLocked}
                                      value={row.student.scores[cell.key]}
                                      onChange={(e) => {
                                        const num = Math.max(0, Math.min(cell.max, Number(e.target.value) || 0));
                                        setDraftStudents((prev) =>
                                          prev.map((s) =>
                                            s.student_code === row.student.student_code
                                              ? { ...s, scores: { ...s.scores, [cell.key]: num } }
                                              : s
                                          )
                                        );
                                        setHasUnsavedCourseChanges(true);
                                      }}
                                      className="w-16 px-2 py-1 text-right rounded-lg border border-slate-200 bg-white focus:border-emerald-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed print:border-0"
                                    />
                                  ) : (
                                    <span className="font-semibold text-slate-800">{cell.val}</span>
                                  )}
                                </td>
                              ))}
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                                {row.total}
                              </td>
                              <td className="py-2.5 px-4 text-center font-mono tabular-nums">
                                <span
                                  className={`font-bold text-sm ${
                                    row.eligibleForExam ? row.gradeInfo.tone : 'text-rose-700'
                                  }`}
                                >
                                  {row.eligibleForExam ? row.gradeInfo.grade : 'มส.'}
                                </span>
                                <div className="text-[10px] font-sans text-slate-500">
                                  {row.eligibleForExam ? row.gradeInfo.label : 'เวลาเรียน < 80%'}
                                </div>
                              </td>
                              {isTeacher && (
                                <td className="py-2.5 px-3 text-right print:hidden">
                                  <button
                                    type="button"
                                    disabled={isCourseGradeLocked}
                                    onClick={() => {
                                      setDraftStudents((prev) =>
                                        prev.filter((s) => s.student_code !== row.student.student_code)
                                      );
                                      setHasUnsavedCourseChanges(true);
                                    }}
                                    title="นำนักเรียนออกจากรายวิชา"
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Official Print Signature Footer */}
                    <div className="hidden print:grid grid-cols-3 gap-6 mt-10 pt-6 text-center text-xs text-slate-800">
                      <div className="space-y-8">
                        <div>ลงชื่อ....................................................</div>
                        <div>
                          ({selectedCourse.teacher_name})<br />ครูผู้สอนประจำวิชา
                        </div>
                      </div>
                      <div className="space-y-8">
                        <div>ลงชื่อ....................................................</div>
                        <div>
                          (....................................................)<br />หัวหน้างานวัดผลและประเมินผล
                        </div>
                      </div>
                      <div className="space-y-8">
                        <div>ลงชื่อ....................................................</div>
                        <div>
                          (....................................................)<br />รองผู้อำนวยการฝ่ายวิชาการ
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: PERIOD ATTENDANCE                                          */}
          {/* ================================================================= */}
          {activeTab === 'attendance' && (
            <div className="space-y-6">
              {isTeacher ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                      <div>
                        <label htmlFor="att-date" className="block text-xs font-semibold text-slate-700 mb-1">
                          วันที่เช็คชื่อ
                        </label>
                        <input
                          id="att-date"
                          type="date"
                          value={attendanceDate}
                          onChange={(e) => setAttendanceDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                        />
                      </div>
                      <div>
                        <label htmlFor="att-period" className="block text-xs font-semibold text-slate-700 mb-1">
                          คาบเรียนที่
                        </label>
                        <select
                          id="att-period"
                          value={attendancePeriod}
                          onChange={(e) => setAttendancePeriod(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                            <option key={p} value={p}>
                              คาบที่ {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="att-topic" className="block text-xs font-semibold text-slate-700 mb-1">
                          หัวข้อการสอนประจำคาบ
                        </label>
                        <input
                          id="att-topic"
                          type="text"
                          value={attendanceTopic}
                          onChange={(e) => setAttendanceTopic(e.target.value)}
                          placeholder="เช่น บทที่ 3 โครงสร้างเงื่อนไข if-else"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleQuickMarkAllAttendance('PRESENT')}
                        disabled={Boolean(existingDuplicateSession && !allowDuplicateOverwrite)}
                        className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        มาเรียนทั้งหมด
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAttendance}
                        disabled={
                          savingAttendance || Boolean(existingDuplicateSession && !allowDuplicateOverwrite)
                        }
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        <span>
                          {savingAttendance
                            ? 'กำลังบันทึก...'
                            : existingDuplicateSession
                            ? 'บันทึกการแก้ไขคาบเรียน'
                            : 'บันทึกการเช็คชื่อรายคาบ'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Duplicate Session Guard Banner */}
                  {existingDuplicateSession && (
                    <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 text-xs text-amber-900">
                        <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold">
                            ป้องกันการเช็คชื่อซ้ำ: วันที่ {existingDuplicateSession.date} คาบที่{' '}
                            {existingDuplicateSession.period_no} ถูกบันทึกไว้แล้ว
                          </div>
                          <div className="text-amber-800 mt-0.5">
                            บันทึกโดย {existingDuplicateSession.recorded_by} เมื่อ{' '}
                            {formatThaiDateTime(
                              existingDuplicateSession.updated_at || existingDuplicateSession.recorded_at
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAllowDuplicateOverwrite((v) => !v)}
                        className="px-3.5 py-2 rounded-xl border border-amber-400 bg-white hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {allowDuplicateOverwrite ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>ล็อกการแก้ไข</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            <span>ปลดล็อกแก้ไขคาบเดิม</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Attendance Roster Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[780px]">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4">#</th>
                          <th className="py-3 px-3">รหัสนักเรียน / ชื่อ-นามสกุล</th>
                          <th className="py-3 px-3">สถานะการเข้าเรียนประจำคาบ</th>
                          <th className="py-3 px-3 text-right">สถิติสะสม (มา/สาย/กิจกรรม/ลา/ขาด)</th>
                          <th className="py-3 px-4 text-right">% เวลาเรียน</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedCourse.students.map((st, idx) => {
                          const currentStatus = attendanceDraft[st.student_code] || 'PRESENT';
                          const stat = studentAttendanceStats[st.student_code];
                          const isLocked = Boolean(existingDuplicateSession && !allowDuplicateOverwrite);
                          return (
                            <tr key={st.student_code} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{idx + 1}</td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-900">{st.full_name}</div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  {st.student_code} · {st.class_room}
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {ATTENDANCE_OPTIONS.map((opt) => {
                                    const active = currentStatus === opt.value;
                                    return (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        disabled={isLocked}
                                        onClick={() =>
                                          setAttendanceDraft((prev) => ({
                                            ...prev,
                                            [st.student_code]: opt.value
                                          }))
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                                          active
                                            ? opt.activeClass
                                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                                {stat
                                  ? `${stat.present}/${stat.late}/${stat.activity}/${stat.sick + stat.personal}/${stat.absent}`
                                  : '0/0/0/0/0'}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                                <span
                                  className={`font-bold ${
                                    (stat?.percent ?? 100) >= 80 ? 'text-emerald-700' : 'text-rose-700'
                                  }`}
                                >
                                  {stat ? `${stat.percent}%` : '100%'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {/* Attendance Session History Ledger */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      ประวัติการเช็คชื่อรายคาบ ({courseSessions.length} คาบเรียน)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      คลิกเลือกคาบเรียนเพื่อตรวจสอบหรือแก้ไขข้อมูลย้อนหลัง
                    </p>
                  </div>
                </div>

                {courseSessions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    ยังไม่มีประวัติการเช็คชื่อในรายวิชานี้
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {courseSessions.map((sess) => {
                      const values = Object.values(sess.records);
                      const presentCount = values.filter(
                        (v) => v === 'PRESENT' || v === 'LATE' || v === 'ACTIVITY'
                      ).length;
                      const absentCount = values.filter((v) => v === 'ABSENT').length;
                      const myStatus = sess.records[activeViewerStudentCode];
                      const myOpt = ATTENDANCE_OPTIONS.find((o) => o.value === myStatus);

                      return (
                        <div
                          key={sess.id}
                          className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 text-xs font-mono text-slate-600">
                              <span className="font-bold text-slate-900">{sess.date}</span>
                              <span>·</span>
                              <span className="font-semibold text-emerald-700">คาบที่ {sess.period_no}</span>
                              <span>·</span>
                              <span>ผู้บันทึก: {sess.recorded_by}</span>
                            </div>
                            <div className="text-sm font-semibold text-slate-900">{sess.topic}</div>
                          </div>

                          <div className="flex items-center gap-3">
                            {isTeacher ? (
                              <>
                                <div className="text-xs font-mono tabular-nums text-slate-600">
                                  เข้าเรียน <strong className="text-emerald-700">{presentCount}</strong> · ขาด{' '}
                                  <strong className="text-rose-700">{absentCount}</strong>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttendanceDate(sess.date);
                                    setAttendancePeriod(sess.period_no);
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                                >
                                  ดู/แก้ไขคาบนี้
                                </button>
                              </>
                            ) : (
                              <div className="text-xs font-semibold">
                                สถานะ:{' '}
                                <span className="font-bold text-slate-900">
                                  {myOpt ? myOpt.label : 'ไม่ระบุ'}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: ASSIGNMENTS & ONLINE SUBMISSIONS                           */}
          {/* ================================================================= */}
          {activeTab === 'assignments' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    รายการใบงาน การบ้าน และชิ้นงานในรายวิชา ({courseAssignments.length} ชิ้นงาน)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    รองรับการกำหนดเกณฑ์ Rubric และให้นักเรียนอัปโหลดไฟล์งาน (PDF, Word, รูปภาพ) หรือแนบลิงก์ส่งงานออนไลน์
                  </p>
                </div>
                {isTeacher && (
                  <button
                    type="button"
                    onClick={() => setShowCreateAssignmentModal(true)}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>สร้างใบงาน / มอบหมายงานใหม่</span>
                  </button>
                )}
              </div>

              {courseAssignments.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                  ยังไม่มีใบงานหรือโครงงานที่มอบหมายในรายวิชานี้
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {courseAssignments.map((asg) => {
                    const subsForAsg = courseSubmissions.filter((s) => s.assignment_id === asg.id);
                    const submittedCount = subsForAsg.filter((s) => s.status !== 'NOT_SUBMITTED').length;
                    const gradedCount = subsForAsg.filter((s) => s.status === 'GRADED').length;
                    const mySub = subsForAsg.find((s) => s.student_code === activeViewerStudentCode);
                    const myStatus: SubmissionStatus = mySub?.status || 'NOT_SUBMITTED';
                    const statusMeta = getSubmissionStatusMeta(myStatus);

                    return (
                      <div
                        key={asg.id}
                        className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-emerald-700">
                                  หมวด: {CATEGORY_LABELS[asg.category]}
                                </span>
                                <span className="text-slate-300">·</span>
                                <span className="font-mono text-slate-600">
                                  คะแนนเต็ม {asg.max_score} คะแนน
                                </span>
                              </div>
                              <h3 className="text-base font-bold text-slate-900 mt-1">{asg.title}</h3>
                            </div>

                            {isTeacher ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteAssignment(asg.id)}
                                title="ลบใบงาน"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : (
                              <span className={`text-xs font-bold ${statusMeta.textClass}`}>
                                {statusMeta.label}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed">
                            {asg.description || 'ไม่มีรายละเอียดเพิ่มเติม'}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-mono">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              <span>กำหนดส่ง: {formatThaiDateTime(asg.due_at)}</span>
                            </span>
                          </div>

                          {/* Rubric Criteria Summary */}
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                            <div className="text-[11px] font-bold text-slate-700">
                              เกณฑ์การให้คะแนน (Rubric {asg.rubric.length} ข้อ · รวม {asg.max_score} คะแนน)
                            </div>
                            {asg.rubric.map((r, i) => (
                              <div
                                key={r.id}
                                className="flex items-center justify-between text-xs text-slate-600"
                              >
                                <span>
                                  {i + 1}. {r.title}
                                </span>
                                <span className="font-mono tabular-nums font-semibold text-slate-800">
                                  {r.max_score} คะแนน
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Student / Parent Personal Submission Status */}
                          {!isTeacher && (
                            <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-700">สถานะการส่งงานของคุณ:</span>
                                <span className={`font-bold ${statusMeta.textClass}`}>
                                  {statusMeta.label}
                                  {mySub?.total_score !== undefined
                                    ? ` (${mySub.total_score}/${asg.max_score} คะแนน)`
                                    : ''}
                                </span>
                              </div>
                              {mySub?.file_name && (
                                <div className="text-slate-600 flex items-center gap-1.5">
                                  <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                                  <span>ไฟล์ที่ส่ง: {mySub.file_name}</span>
                                </div>
                              )}
                              {mySub?.external_link && (
                                <div className="text-slate-600 flex items-center gap-1.5 truncate">
                                  <Link2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                  <a
                                    href={mySub.external_link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sky-700 hover:underline truncate"
                                  >
                                    {mySub.external_link}
                                  </a>
                                </div>
                              )}
                              {mySub?.teacher_feedback && (
                                <div className="pt-1.5 border-t border-slate-100 text-slate-700">
                                  <span className="font-semibold text-slate-900">ข้อเสนอแนะครู: </span>
                                  {mySub.teacher_feedback}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          {isTeacher ? (
                            <>
                              <div className="text-xs font-mono tabular-nums text-slate-600">
                                ส่งแล้ว{' '}
                                <strong className="text-slate-900">
                                  {submittedCount}/{selectedCourse.students.length}
                                </strong>{' '}
                                · ตรวจแล้ว <strong className="text-emerald-700">{gradedCount}</strong>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSubmitModalAssignment(asg);
                                    setSubmitFileMeta(null);
                                    setSubmitExternalLink('');
                                    setSubmitStudentNote('');
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  ทดสอบส่งงาน
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGradingAssignmentId(asg.id);
                                    setActiveTab('grading');
                                  }}
                                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  ตรวจงานและให้คะแนน
                                </button>
                              </div>
                            </>
                          ) : effectiveMode === 'STUDENT' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSubmitModalAssignment(asg);
                                setSubmitFileMeta(null);
                                setSubmitExternalLink(mySub?.external_link || '');
                                setSubmitStudentNote(mySub?.student_note || '');
                              }}
                              className="w-full px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Upload className="w-4 h-4" />
                              <span>
                                {myStatus === 'NOT_SUBMITTED'
                                  ? 'อัปโหลดไฟล์ / แนบลิงก์ส่งงาน'
                                  : myStatus === 'REVISION_REQUESTED'
                                  ? 'ส่งงานฉบับแก้ไขใหม่'
                                  : 'อัปเดตไฟล์ส่งงาน'}
                              </span>
                            </button>
                          ) : (
                            <div className="text-xs text-slate-500">
                              อัปเดตล่าสุด:{' '}
                              {formatThaiDateTime(mySub?.graded_at || mySub?.submitted_at || asg.created_at)}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 4: GRADING & FEEDBACK (+ TELEGRAM / LINE ALERTS)              */}
          {/* ================================================================= */}
          {activeTab === 'grading' && (
            <div className="space-y-6">
              {isTeacher ? (
                <>
                  {/* Top Bar: Assignment Selector + Telegram/LINE Settings Toggle */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 flex-1">
                      <label htmlFor="grading-asg-select" className="text-xs font-semibold text-slate-700 shrink-0">
                        เลือกชิ้นงานที่ตรวจ:
                      </label>
                      <select
                        id="grading-asg-select"
                        value={selectedGradingAssignment?.id || ''}
                        onChange={(e) => setGradingAssignmentId(e.target.value)}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white min-w-[260px]"
                      >
                        {courseAssignments.map((a) => (
                          <option key={a.id} value={a.id}>
                            [{CATEGORY_LABELS[a.category]}] {a.title} (เต็ม {a.max_score})
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowNotifConfig((v) => !v)}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Settings2 className="w-4 h-4 text-emerald-700" />
                      <span>ตั้งค่าแจ้งเตือน Telegram / LINE ({state?.notification_logs.length || 0})</span>
                    </button>
                  </div>

                  {/* Collapsible Telegram / LINE Notification Configuration */}
                  {showNotifConfig && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <Bell className="w-4 h-4 text-emerald-700" />
                          <h3 className="text-sm font-bold text-slate-900">
                            ตั้งค่าช่องทางแจ้งเตือนนักเรียนและผู้ปกครอง (Telegram / LINE)
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowNotifConfig(false)}
                          className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          ปิดแผงตั้งค่า
                        </button>
                      </div>

                      <form onSubmit={handleSaveNotifConfig} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900">Telegram Bot Notification</span>
                            <button
                              type="button"
                              onClick={() => handleTestNotificationChannel('TELEGRAM')}
                              disabled={testingChannel === 'TELEGRAM'}
                              className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 text-[11px] font-semibold cursor-pointer"
                            >
                              {testingChannel === 'TELEGRAM' ? 'กำลังส่ง...' : 'ทดสอบส่ง Telegram'}
                            </button>
                          </div>
                          <input
                            type="text"
                            placeholder="Telegram Bot Token (เช่น 123456:ABC-DEF...)"
                            value={notifConfigDraft.telegram_bot_token}
                            onChange={(e) =>
                              setNotifConfigDraft((p) => ({ ...p, telegram_bot_token: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                          />
                          <input
                            type="text"
                            placeholder="Telegram Chat ID / Group ID (เช่น -100123456789)"
                            value={notifConfigDraft.telegram_chat_id}
                            onChange={(e) =>
                              setNotifConfigDraft((p) => ({ ...p, telegram_chat_id: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                          />
                        </div>

                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900">LINE Webhook / LINE Notify</span>
                            <button
                              type="button"
                              onClick={() => handleTestNotificationChannel('LINE')}
                              disabled={testingChannel === 'LINE'}
                              className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-semibold cursor-pointer"
                            >
                              {testingChannel === 'LINE' ? 'กำลังส่ง...' : 'ทดสอบส่ง LINE'}
                            </button>
                          </div>
                          <select
                            value={notifConfigDraft.line_channel_mode}
                            onChange={(e) =>
                              setNotifConfigDraft((p) => ({
                                ...p,
                                line_channel_mode:
                                  e.target.value === 'LINE_NOTIFY' ? 'LINE_NOTIFY' : 'WEBHOOK_URL'
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                          >
                            <option value="WEBHOOK_URL">LINE OA / Apps Script Webhook URL (แนะนำ)</option>
                            <option value="LINE_NOTIFY">LINE Notify Bearer Token</option>
                          </select>
                          <input
                            type="text"
                            placeholder="วาง Webhook URL (https://...) หรือ Token"
                            value={notifConfigDraft.line_webhook_or_notify_token}
                            onChange={(e) =>
                              setNotifConfigDraft((p) => ({
                                ...p,
                                line_webhook_or_notify_token: e.target.value
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                          />
                        </div>

                        <div className="lg:col-span-2 flex justify-end">
                          <button
                            type="submit"
                            disabled={saving}
                            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>บันทึกการตั้งค่า Telegram / LINE</span>
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Two-Zone Split Grading Workspace */}
                  {!selectedGradingAssignment ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                      กรุณาสร้างใบงานในแท็บที่ 3 ก่อนตรวจประเมินผลงาน
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                      {/* Left Column: Student Submissions Roster */}
                      <div className="xl:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                        <div className="p-4 border-b border-slate-200 space-y-2.5">
                          <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={gradingSearch}
                              onChange={(e) => setGradingSearch(e.target.value)}
                              placeholder="ค้นหานักเรียน..."
                              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-emerald-600"
                            />
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {(
                              [
                                { id: 'ALL', label: 'ทั้งหมด' },
                                { id: 'SUBMITTED', label: 'รอตรวจ' },
                                { id: 'GRADED', label: 'ตรวจแล้ว' },
                                { id: 'REVISION_REQUESTED', label: 'แก้ไข' },
                                { id: 'NOT_SUBMITTED', label: 'ยังไม่ส่ง' }
                              ] as const
                            ).map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setGradingStatusFilter(f.id)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                                  gradingStatusFilter === f.id
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                          {filteredGradingStudents.map(({ student, submission, status }) => {
                            const statusMeta = getSubmissionStatusMeta(status);
                            const isSelected = student.student_code === gradingStudentCode;
                            return (
                              <button
                                key={student.student_code}
                                type="button"
                                onClick={() => setGradingStudentCode(student.student_code)}
                                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                  isSelected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate">
                                    {student.full_name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono">
                                    {student.student_code}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className={`text-[11px] font-semibold ${statusMeta.textClass}`}>
                                    {statusMeta.label}
                                  </div>
                                  {submission?.total_score !== undefined && (
                                    <div className="text-[11px] font-mono tabular-nums font-bold text-slate-800">
                                      {submission.total_score}/{selectedGradingAssignment.max_score}
                                    </div>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Right Column: Submission Viewer + Rubric Matrix + Feedback */}
                      <div className="xl:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
                        {currentGradingStudentObj ? (
                          <>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
                              <div>
                                <div className="text-xs text-slate-500">
                                  {selectedGradingAssignment.title}
                                </div>
                                <h3 className="text-lg font-bold text-slate-900">
                                  {currentGradingStudentObj.full_name} ({currentGradingStudentObj.student_code})
                                </h3>
                              </div>
                              <div className="text-right font-mono tabular-nums">
                                <div className="text-[11px] text-slate-500">คะแนนรวมจาก Rubric</div>
                                <div className="text-2xl font-bold text-emerald-700">
                                  {rubricLiveTotal} / {selectedGradingAssignment.max_score}
                                </div>
                              </div>
                            </div>

                            {/* Student Uploaded Work Box */}
                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-800">ผลงานที่นักเรียนส่งมา</span>
                                <span
                                  className={`font-semibold ${
                                    getSubmissionStatusMeta(currentGradingSubmission?.status || 'NOT_SUBMITTED')
                                      .textClass
                                  }`}
                                >
                                  {
                                    getSubmissionStatusMeta(currentGradingSubmission?.status || 'NOT_SUBMITTED')
                                      .label
                                  }
                                </span>
                              </div>

                              {!currentGradingSubmission ? (
                                <p className="text-slate-500">
                                  นักเรียนยังไม่ได้ส่งงานชิ้นนี้ (ครูสามารถให้คะแนนหรือส่งข้อความแจ้งเตือนติดตามงานได้)
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  <div className="text-slate-500 font-mono">
                                    ส่งเมื่อ: {formatThaiDateTime(currentGradingSubmission.submitted_at)}
                                  </div>
                                  {currentGradingSubmission.student_note && (
                                    <div className="text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200">
                                      <span className="font-semibold">หมายเหตุนักเรียน: </span>
                                      {currentGradingSubmission.student_note}
                                    </div>
                                  )}
                                  <div className="flex flex-wrap items-center gap-2.5">
                                    {currentGradingSubmission.file_name &&
                                      (currentGradingSubmission.file_data_url ? (
                                        <a
                                          href={currentGradingSubmission.file_data_url}
                                          download={currentGradingSubmission.file_name}
                                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100"
                                        >
                                          <Paperclip className="w-3.5 h-3.5 text-emerald-700" />
                                          <span>ดาวน์โหลดไฟล์: {currentGradingSubmission.file_name}</span>
                                        </a>
                                      ) : (
                                        <span className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 inline-flex items-center gap-1.5">
                                          <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                                          <span>{currentGradingSubmission.file_name}</span>
                                        </span>
                                      ))}

                                    {currentGradingSubmission.external_link && (
                                      <a
                                        href={currentGradingSubmission.external_link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 font-semibold inline-flex items-center gap-1.5 hover:bg-sky-100"
                                      >
                                        <Link2 className="w-3.5 h-3.5" />
                                        <span>เปิดลิงก์ผลงานภายนอก</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Rubric Scoring Matrix */}
                            <div className="space-y-3">
                              <h4 className="text-xs font-bold text-slate-800">
                                ตารางให้คะแนนตามเกณฑ์ประเมิน (Rubric Assessment)
                              </h4>
                              {selectedGradingAssignment.rubric.map((crit) => {
                                const scoreVal = Number(rubricScoreDraft[crit.id] ?? 0);
                                return (
                                  <div
                                    key={crit.id}
                                    className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div>
                                        <div className="text-xs font-bold text-slate-900">{crit.title}</div>
                                        {crit.description && (
                                          <div className="text-[11px] text-slate-500 mt-0.5">
                                            {crit.description}
                                          </div>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                                        <input
                                          type="number"
                                          min={0}
                                          max={crit.max_score}
                                          step="0.5"
                                          disabled={isCourseGradeLocked}
                                          value={scoreVal}
                                          onChange={(e) => {
                                            const v = Math.max(
                                              0,
                                              Math.min(crit.max_score, Number(e.target.value) || 0)
                                            );
                                            setRubricScoreDraft((prev) => ({ ...prev, [crit.id]: v }));
                                          }}
                                          aria-label={`คะแนน ${crit.title}`}
                                          className="w-16 px-2 py-1 text-right rounded-lg border border-slate-300 text-xs font-bold text-slate-900 disabled:bg-slate-100"
                                        />
                                        <span className="text-xs text-slate-500">/ {crit.max_score}</span>
                                      </div>
                                    </div>
                                    <input
                                      type="range"
                                      min={0}
                                      max={crit.max_score}
                                      step="0.5"
                                      disabled={isCourseGradeLocked}
                                      value={scoreVal}
                                      onChange={(e) =>
                                        setRubricScoreDraft((prev) => ({
                                          ...prev,
                                          [crit.id]: Number(e.target.value)
                                        }))
                                      }
                                      aria-label={`แถบคะแนน ${crit.title}`}
                                      className="w-full accent-emerald-700 cursor-pointer"
                                    />
                                  </div>
                                );
                              })}
                            </div>

                            {/* Teacher Feedback & Notification Channels */}
                            <div className="space-y-3">
                              <label
                                htmlFor="teacher-feedback-textarea"
                                className="block text-xs font-bold text-slate-800"
                              >
                                ข้อเสนอแนะถึงนักเรียนและผู้ปกครอง (Feedback)
                              </label>
                              <textarea
                                id="teacher-feedback-textarea"
                                rows={3}
                                value={feedbackDraft}
                                onChange={(e) => setFeedbackDraft(e.target.value)}
                                placeholder="พิมพ์คำชมเชย จุดที่ควรปรับปรุง หรือคำแนะนำเพิ่มเติม..."
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                              />

                              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 pt-1">
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={notifyInApp}
                                    onChange={(e) => setNotifyInApp(e.target.checked)}
                                    className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                                  />
                                  <span>แจ้งเตือนในระบบ (นักเรียน & ผู้ปกครอง)</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={notifyTelegram}
                                    onChange={(e) => setNotifyTelegram(e.target.checked)}
                                    className="w-4 h-4 rounded border-slate-300 text-sky-700"
                                  />
                                  <span>ส่งแจ้งเตือนเข้า Telegram</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={notifyLine}
                                    onChange={(e) => setNotifyLine(e.target.checked)}
                                    className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                                  />
                                  <span>ส่งแจ้งเตือนเข้า LINE</span>
                                </label>
                              </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => handleGradeAction('RETURN_REVISION')}
                                disabled={submittingGrade || isCourseGradeLocked}
                                className="px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="w-4 h-4" />
                                <span>ส่งกลับให้แก้ไข</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleGradeAction('GRADE')}
                                disabled={submittingGrade || isCourseGradeLocked}
                                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>
                                  {isCourseGradeLocked
                                    ? 'คะแนนถูกล็อกแล้ว'
                                    : submittingGrade
                                    ? 'กำลังบันทึก...'
                                    : `บันทึกคะแนน (${rubricLiveTotal}/${selectedGradingAssignment.max_score}) และแจ้งเตือน`}
                                </span>
                              </button>
                            </div>
                          </>
                        ) : null}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* Student & Parent Grading Feedback Ledger */
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="p-5 sm:p-6 border-b border-slate-200">
                    <h2 className="text-base font-bold text-slate-900">
                      ผลการตรวจงาน คะแนนตามเกณฑ์ Rubric และข้อเสนอแนะจากครู
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      แสดงประวัติการประเมินงานทุกรายการในวิชา {selectedCourse.course_code} {selectedCourse.course_name}
                    </p>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {courseAssignments.map((asg) => {
                      const sub = courseSubmissions.find(
                        (s) => s.assignment_id === asg.id && s.student_code === activeViewerStudentCode
                      );
                      const statusMeta = getSubmissionStatusMeta(sub?.status || 'NOT_SUBMITTED');
                      return (
                        <div key={asg.id} className="p-5 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-emerald-700">
                                {CATEGORY_LABELS[asg.category]}
                              </div>
                              <h3 className="text-sm font-bold text-slate-900">{asg.title}</h3>
                            </div>
                            <div className="text-right font-mono tabular-nums">
                              <div className={`text-xs font-bold ${statusMeta.textClass}`}>
                                {statusMeta.label}
                              </div>
                              {sub?.total_score !== undefined && (
                                <div className="text-base font-bold text-slate-900">
                                  {sub.total_score} / {asg.max_score} คะแนน
                                </div>
                              )}
                            </div>
                          </div>

                          {sub?.rubric_scores && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {asg.rubric.map((crit) => (
                                <div
                                  key={crit.id}
                                  className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2"
                                >
                                  <span className="text-slate-600 truncate">{crit.title}</span>
                                  <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                                    {sub.rubric_scores?.[crit.id] ?? 0}/{crit.max_score}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {sub?.teacher_feedback && (
                            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-slate-800">
                              <span className="font-bold text-emerald-900">
                                ข้อเสนอแนะจากครู ({sub.graded_by || selectedCourse.teacher_name}):{' '}
                              </span>
                              {sub.teacher_feedback}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 5: 16-INDICATOR TEACHER EVALUATION & MEAN/S.D. SUMMARY        */}
          {/* ================================================================= */}
          {activeTab === 'evaluation' && (
            <div className="space-y-6">
              {/* Mandatory Evaluation Lockout Alert Banner */}
              {evalLockoutNotice && (
                <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3 print:hidden">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-amber-950">
                        เงื่อนไขบังคับก่อนดูผลการเรียน / GPA (Mandatory Evaluation Lockout)
                      </div>
                      <p className="text-xs text-amber-900 leading-relaxed">{evalLockoutNotice}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEvalLockoutNotice(null)}
                    className="text-xs text-amber-800 hover:text-amber-950 font-semibold shrink-0 cursor-pointer"
                  >
                    รับทราบ
                  </button>
                </div>
              )}

              {/* Student 16-Indicator Evaluation Form Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 print:hidden">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-emerald-700">
                        แบบประเมินการสอนครูผู้สอนและครูที่ปรึกษา (มาตรฐาน 16 ตัวชี้วัด · ระดับคะแนน 1–5)
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-slate-600">
                        รหัสผู้ประเมิน: {activeViewerStudentCode}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 mt-1">
                      สถานะการประเมินประจำภาคเรียน:{' '}
                      <span
                        className={
                          evalStudentStatus?.all_completed ? 'text-emerald-700' : 'text-amber-700'
                        }
                      >
                        ประเมินแล้ว {evalStudentStatus?.completed_count ?? 0} /{' '}
                        {evalStudentStatus?.total_targets ?? 0} ท่าน
                      </span>
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {evalStudentStatus?.all_completed ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('course_grade')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Award className="w-4 h-4" />
                        <span>ประเมินครบแล้ว · เปิดดูผลการเรียน / GPA</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={handleResetStudentEvaluations}
                      disabled={submittingEval}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>รีเซ็ตสถานะประเมิน (ทดสอบระบบล็อกเกรด)</span>
                    </button>
                  </div>
                </div>

                {/* Target Teacher / Advisor Selector Pills */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">
                    เลือกครูผู้สอนรายวิชา หรือ ครูที่ปรึกษาที่ต้องการประเมิน:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                    {evalTargets.map((t) => {
                      const isDone = evalStudentStatus?.completed_target_ids.includes(t.target_id);
                      const isSelected = selectedEvalTarget?.target_id === t.target_id;
                      return (
                        <button
                          key={t.target_id}
                          type="button"
                          onClick={() => setSelectedEvalTargetId(t.target_id)}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                            isSelected
                              ? 'border-emerald-700 bg-emerald-50/70 ring-2 ring-emerald-700/20'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono font-semibold text-slate-600">
                                {t.target_type === 'HOMEROOM_ADVISOR' ? 'ครูที่ปรึกษา' : t.course_code}
                              </span>
                              <span
                                className={`font-bold ${
                                  isDone ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {isDone ? 'ประเมินแล้ว' : 'รอประเมิน'}
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-900 mt-1 line-clamp-1">
                              {t.teacher_name}
                            </div>
                            <div className="text-[11px] text-slate-500 line-clamp-1">{t.course_name}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 16-Indicator Standard Evaluation Form */}
                {selectedEvalTarget && (
                  <form onSubmit={handleSubmitTeacherEvaluation} className="space-y-5 pt-2">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500">
                          กำลังประเมิน:{' '}
                          {selectedEvalTarget.target_type === 'HOMEROOM_ADVISOR'
                            ? 'ครูที่ปรึกษาประจำชั้น'
                            : `รายวิชา ${selectedEvalTarget.course_code}`}
                        </div>
                        <div className="text-base font-bold text-slate-900">
                          {selectedEvalTarget.teacher_name} — {selectedEvalTarget.course_name}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-slate-500 mr-1">ให้คะแนนด่วนทุกข้อ:</span>
                        {[5, 4, 3].map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => handleQuickFillEvaluation(sc)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            ระดับ {sc} ทุกข้อ
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      {groupedEvalIndicators.map((group) => (
                        <div
                          key={group.category}
                          className="border border-slate-200 rounded-xl overflow-hidden"
                        >
                          <div className="bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-800 border-b border-slate-200">
                            {group.category}
                          </div>
                          <div className="divide-y divide-slate-100">
                            {group.items.map((ind) => {
                              const currentScore = Number(evalScoresDraft[String(ind.no)] ?? 5);
                              return (
                                <div
                                  key={ind.no}
                                  className="p-3.5 sm:px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70"
                                >
                                  <div className="text-xs text-slate-900 font-medium">
                                    <span className="font-mono font-bold text-emerald-800 mr-1.5">
                                      ข้อ {ind.no}.
                                    </span>
                                    {ind.text}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    {RATING_LABELS.map((r) => {
                                      const active = currentScore === r.score;
                                      return (
                                        <button
                                          key={r.score}
                                          type="button"
                                          onClick={() =>
                                            setEvalScoresDraft((prev) => ({
                                              ...prev,
                                              [String(ind.no)]: r.score
                                            }))
                                          }
                                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold cursor-pointer transition-colors ${
                                            active
                                              ? 'bg-emerald-700 text-white border-emerald-700'
                                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                          }`}
                                        >
                                          {r.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="eval-comment" className="block text-xs font-bold text-slate-800">
                        ข้อเสนอแนะเพิ่มเติมต่อครูผู้สอน / ครูที่ปรึกษา (ไม่ระบุตัวตนผู้ประเมินในรายงานครู)
                      </label>
                      <textarea
                        id="eval-comment"
                        rows={2}
                        value={evalCommentDraft}
                        onChange={(e) => setEvalCommentDraft(e.target.value)}
                        placeholder="พิมพ์ข้อเสนอแนะหรือความประทับใจในการจัดการเรียนการสอน..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submittingEval}
                        className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-4 h-4" />
                        <span>
                          {submittingEval
                            ? 'กำลังบันทึกผลประเมิน...'
                            : `ยืนยันส่งผลประเมิน 16 ตัวชี้วัด (${selectedEvalTarget.teacher_name})`}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Teacher / QA Summary Page: Mean (x̄) and S.D. with Minimum Respondent Threshold */}
              {selectedSummaryReport && (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden print:border-0">
                  <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-4 print:hidden">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-emerald-700 font-bold">
                        <BarChart3 className="w-4 h-4" />
                        <span>รายงานสรุปผลประเมินการสอนสำหรับครูผู้สอนและงานประกันคุณภาพ (Mean & S.D.)</span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 mt-1">
                        {selectedSummaryReport.teacher_name} — {selectedSummaryReport.course_code}{' '}
                        {selectedSummaryReport.course_name}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        ระบบคำนวณค่าเฉลี่ย (Mean) และส่วนเบี่ยงเบนมาตรฐาน (S.D.) รายข้อและภาพรวม โดยซ่อนค่า S.D. อัตโนมัติหากจำนวนผู้ประเมินยังไม่ถึงเกณฑ์ขั้นต่ำ
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <select
                        value={selectedSummaryReport.target_id}
                        onChange={(e) => setSelectedSummaryTargetId(e.target.value)}
                        aria-label="เลือกครูหรือรายวิชาที่ต้องการดูสรุปผลประเมิน"
                        className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900"
                      >
                        {evalTeacherSummaries.map((s) => (
                          <option key={s.target_id} value={s.target_id}>
                            {s.course_code} · {s.teacher_name} (ผู้ประเมิน {s.respondent_count} คน)
                          </option>
                        ))}
                      </select>

                      {isTeacher && (
                        <div className="flex items-center gap-1.5 text-xs">
                          <label htmlFor="sd-threshold-select" className="text-slate-600 font-semibold">
                            เกณฑ์ขั้นต่ำแสดง S.D.:
                          </label>
                          <select
                            id="sd-threshold-select"
                            value={minRespondentsForSd}
                            onChange={(e) => handleUpdateSdThreshold(Number(e.target.value))}
                            className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs font-bold text-slate-900"
                          >
                            {[3, 5, 8, 10].map((n) => (
                              <option key={n} value={n}>
                                &ge; {n} คน
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleExportEvaluationSummaryCsv}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>ส่งออกรายงาน Excel (.csv)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>พิมพ์รายงานสรุปผล (PDF)</span>
                      </button>
                    </div>
                  </div>

                  {/* Summary KPI Strip */}
                  <div className="p-5 sm:px-6 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-4 rounded-xl bg-white border border-slate-200">
                      <div className="text-xs text-slate-500">จำนวนผู้ประเมินทั้งหมด</div>
                      <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                        {selectedSummaryReport.respondent_count}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">
                          คน (เกณฑ์ขั้นต่ำ S.D. {selectedSummaryReport.min_respondents_for_sd} คน)
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white border border-slate-200">
                      <div className="text-xs text-slate-500">ค่าเฉลี่ยรวม 16 ตัวชี้วัด (Mean x̄)</div>
                      <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
                        {selectedSummaryReport.overall_mean.toFixed(2)}{' '}
                        <span className="text-xs text-slate-400">/ 5.00</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white border border-slate-200">
                      <div className="text-xs text-slate-500">ส่วนเบี่ยงเบนมาตรฐานรวม (S.D.)</div>
                      {selectedSummaryReport.sd_eligible && selectedSummaryReport.overall_sd !== null ? (
                        <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                          {selectedSummaryReport.overall_sd.toFixed(2)}
                        </div>
                      ) : (
                        <div className="mt-1.5 text-xs font-semibold text-amber-800 inline-flex items-center gap-1.5">
                          <EyeOff className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>
                            ซ่อนค่า S.D. (ผู้ประเมิน {selectedSummaryReport.respondent_count}/
                            {selectedSummaryReport.min_respondents_for_sd} คน ต่ำกว่าเกณฑ์ขั้นต่ำ)
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-xl bg-white border border-slate-200">
                      <div className="text-xs text-slate-500">ระดับคุณภาพการสอน</div>
                      <div className="text-lg font-bold text-slate-900 mt-1.5">
                        {selectedSummaryReport.quality_level}
                      </div>
                    </div>
                  </div>

                  {/* 16-Indicator Statistical Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[820px]">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4 w-14">ข้อที่</th>
                          <th className="py-3 px-3">ตัวชี้วัดการประเมินการสอน (16 ตัวชี้วัด)</th>
                          <th className="py-3 px-3 text-center">ผู้ประเมิน (n)</th>
                          <th className="py-3 px-3 text-right">ค่าเฉลี่ย (Mean x̄)</th>
                          <th className="py-3 px-4 text-right">ส่วนเบี่ยงเบนมาตรฐาน (S.D.)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedSummaryReport.indicators.map((ind) => (
                          <tr key={ind.no} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{ind.no}</td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">{ind.text}</div>
                              <div className="text-[11px] text-slate-500">{ind.category}</div>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-600">
                              {ind.count}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                              {ind.mean.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                              {ind.sd_hidden || ind.sd === null ? (
                                <span className="text-amber-700 font-sans font-semibold text-[11px]">
                                  ซ่อนค่า S.D. (&lt; {selectedSummaryReport.min_respondents_for_sd} คน)
                                </span>
                              ) : (
                                <span className="font-semibold text-slate-800">{ind.sd.toFixed(2)}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Anonymous Student Comments Section */}
                  {selectedSummaryReport.comments.length > 0 && (
                    <div className="p-5 sm:p-6 border-t border-slate-200 space-y-2.5">
                      <h3 className="text-xs font-bold text-slate-800">
                        ข้อเสนอแนะจากผู้เรียน ({selectedSummaryReport.comments.length} ข้อความ · ไม่ระบุตัวตน)
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {selectedSummaryReport.comments.map((c, idx) => (
                          <div
                            key={`${c.submitted_at}-${idx}`}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start justify-between gap-2"
                          >
                            <span>“{c.comment}”</span>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              {formatThaiDateTime(c.submitted_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ================================================================= */}
      {/* MODAL 1: ADD NEW COURSE                                           */}
      {/* ================================================================= */}
      {showAddCourseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">เพิ่มรายวิชาใหม่</h3>
              <button
                type="button"
                onClick={() => setShowAddCourseModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCourse} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">รหัสวิชา *</label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น 20204-2005"
                    value={newCourseForm.course_code}
                    onChange={(e) => setNewCourseForm((p) => ({ ...p, course_code: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ภาคเรียน *</label>
                  <input
                    type="text"
                    required
                    placeholder="2/2568"
                    value={newCourseForm.semester}
                    onChange={(e) => setNewCourseForm((p) => ({ ...p, semester: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ชื่อรายวิชา *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น การพัฒนาเว็บแอปพลิเคชันเบื้องต้น"
                  value={newCourseForm.course_name}
                  onChange={(e) => setNewCourseForm((p) => ({ ...p, course_name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ระดับชั้น / ห้องเรียน</label>
                  <input
                    type="text"
                    value={newCourseForm.class_level}
                    onChange={(e) => setNewCourseForm((p) => ({ ...p, class_level: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">จำนวนหน่วยกิต</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={newCourseForm.credits}
                    onChange={(e) => setNewCourseForm((p) => ({ ...p, credits: Number(e.target.value) || 3 }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">อาจารย์ผู้สอน</label>
                <input
                  type="text"
                  value={newCourseForm.teacher_name}
                  onChange={(e) => setNewCourseForm((p) => ({ ...p, teacher_name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddCourseModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold cursor-pointer"
                >
                  {saving ? 'กำลังสร้าง...' : 'บันทึกรายวิชา'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 2: CREATE ASSIGNMENT WITH RUBRIC                            */}
      {/* ================================================================= */}
      {showCreateAssignmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                สร้างใบงาน / การบ้าน / ทดสอบย่อย พร้อมเกณฑ์การให้คะแนน (Rubric)
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateAssignmentModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">ชื่อใบงาน / ชิ้นงาน *</label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น ใบงานที่ 3 การเขียนโปรแกรมเชื่อมต่อฐานข้อมูล"
                    value={newAssignmentForm.title}
                    onChange={(e) => setNewAssignmentForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">หมวดคะแนนที่เชื่อมโยง</label>
                  <select
                    value={newAssignmentForm.category}
                    onChange={(e) =>
                      setNewAssignmentForm((p) => ({
                        ...p,
                        category: e.target.value as AssignmentCategory
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  >
                    <option value="worksheets">งาน/การบ้าน (ใบงาน)</option>
                    <option value="exercises">งาน/การบ้าน (แบบฝึกหัด)</option>
                    <option value="project">ทดสอบย่อย / ชิ้นงานปฏิบัติ</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">รายละเอียดและคำชี้แจง</label>
                <textarea
                  rows={2}
                  value={newAssignmentForm.description}
                  onChange={(e) => setNewAssignmentForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="ระบุคำสั่ง รูปแบบไฟล์ที่ต้องส่ง หรือเกณฑ์เพิ่มเติม..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">กำหนดวันและเวลาส่งงาน</label>
                <input
                  type="datetime-local"
                  value={newAssignmentForm.due_at}
                  onChange={(e) => setNewAssignmentForm((p) => ({ ...p, due_at: e.target.value }))}
                  className="px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">เกณฑ์การให้คะแนน (Rubric Criteria)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewAssignmentForm((p) => ({
                        ...p,
                        rubric: [
                          ...p.rubric,
                          {
                            id: `r-${Date.now()}`,
                            title: '',
                            description: '',
                            max_score: 5
                          }
                        ]
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold cursor-pointer"
                  >
                    + เพิ่มเกณฑ์ย่อย
                  </button>
                </div>

                {newAssignmentForm.rubric.map((crit, idx) => (
                  <div key={crit.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder={`หัวข้อเกณฑ์ที่ ${idx + 1} *`}
                      value={crit.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewAssignmentForm((p) => ({
                          ...p,
                          rubric: p.rubric.map((item, i) => (i === idx ? { ...item, title: val } : item))
                        }));
                      }}
                      className="col-span-5 px-3 py-2 rounded-lg border border-slate-300"
                      required
                    />
                    <input
                      type="text"
                      placeholder="คำอธิบายเกณฑ์"
                      value={crit.description}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewAssignmentForm((p) => ({
                          ...p,
                          rubric: p.rubric.map((item, i) =>
                            i === idx ? { ...item, description: val } : item
                          )
                        }));
                      }}
                      className="col-span-4 px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={crit.max_score}
                      onChange={(e) => {
                        const val = Math.max(1, Number(e.target.value) || 1);
                        setNewAssignmentForm((p) => ({
                          ...p,
                          rubric: p.rubric.map((item, i) =>
                            i === idx ? { ...item, max_score: val } : item
                          )
                        }));
                      }}
                      className="col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-right"
                    />
                    <button
                      type="button"
                      disabled={newAssignmentForm.rubric.length <= 1}
                      onClick={() =>
                        setNewAssignmentForm((p) => ({
                          ...p,
                          rubric: p.rubric.filter((_, i) => i !== idx)
                        }))
                      }
                      className="col-span-1 p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateAssignmentModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold cursor-pointer"
                >
                  {saving ? 'กำลังบันทึก...' : 'สร้างใบงานและเผยแพร่'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 3: STUDENT ONLINE SUBMISSION                                */}
      {/* ================================================================= */}
      {submitModalAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-emerald-700">ส่งงานออนไลน์</div>
                <h3 className="text-base font-bold text-slate-900">{submitModalAssignment.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSubmitModalAssignment(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStudentSubmitWork} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  1. อัปโหลดไฟล์ผลงาน (PDF, Word, รูปภาพ · ขนาดไม่เกิน 2 MB)
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.zip"
                  onChange={handleSubmissionFilePick}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-emerald-700 file:text-white file:font-semibold file:cursor-pointer"
                />
                {submitFileMeta && (
                  <div className="mt-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between">
                    <span className="truncate font-semibold">{submitFileMeta.name}</span>
                    <span className="font-mono text-[11px] shrink-0">
                      {(submitFileMeta.size / 1024).toFixed(1)} KB
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  2. หรือแนบลิงก์ผลงานภายนอก (Google Drive, Canva, GitHub, Figma)
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/..."
                  value={submitExternalLink}
                  onChange={(e) => setSubmitExternalLink(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  ข้อความหรือหมายเหตุถึงครูผู้สอน
                </label>
                <textarea
                  rows={2}
                  placeholder="ระบุคำอธิบายเพิ่มเติมเกี่ยวกับผลงาน..."
                  value={submitStudentNote}
                  onChange={(e) => setSubmitStudentNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSubmitModalAssignment(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingWork}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingWork ? 'กำลังส่งงาน...' : 'ยืนยันส่งงานออนไลน์'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default SubjectClassroomModule;
