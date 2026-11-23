/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education (TRCT MIS)
 * Subject Classroom Module (Course & Grade Setup, Period Attendance,
 * Assignments & Online Submissions, Rubric Grading & Telegram/LINE Alerts)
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
  UserPlus
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

export interface SubjectClassroomModuleProps {
  currentUser: EnrichedAuthUser;
  forcedRoleMode?: 'TEACHER' | 'STUDENT' | 'PARENT' | null;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface GradeWeights {
  attendance: number;
  worksheets: number;
  exercises: number;
  project: number;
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
    attendance_manual?: number | null;
    worksheets: number;
    exercises: number;
    project: number;
    midterm: number;
    final: number;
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

type ClassroomTabId = 'course_grade' | 'attendance' | 'assignments' | 'grading';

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
  worksheets: 'ใบงาน',
  exercises: 'แบบฝึกหัด',
  project: 'โครงงาน'
};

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

export const SubjectClassroomModule: React.FC<SubjectClassroomModuleProps> = ({
  currentUser,
  forcedRoleMode = null,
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

  const [activeTab, setActiveTab] = useState<ClassroomTabId>('course_grade');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedStudentPreviewCode, setSelectedStudentPreviewCode] = useState<string>('');

  // Tab 1: Course & Grade Setup states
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
    attendance: 10,
    worksheets: 20,
    exercises: 15,
    project: 15,
    midterm: 20,
    final: 20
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

  const effectiveMode: 'TEACHER' | 'STUDENT' | 'PARENT' = useMemo(() => {
    if (forcedRoleMode) return forcedRoleMode;
    if (currentUser?.role_code === 'STUDENT') return 'STUDENT';
    if (currentUser?.role_code === 'PARENT') return 'PARENT';
    return 'TEACHER';
  }, [forcedRoleMode, currentUser?.role_code]);

  const isTeacher = effectiveMode === 'TEACHER';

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

  // Sync draft weights & students when switching selected course
  useEffect(() => {
    if (!selectedCourse) return;
    setDraftWeights({ ...selectedCourse.weights });
    setDraftStudents(selectedCourse.students.map((s) => ({ ...s, scores: { ...s.scores } })));
    setHasUnsavedCourseChanges(false);

    // Determine active student code for Student / Parent mode
    if (!isTeacher && selectedCourse.students.length > 0) {
      const match = selectedCourse.students.find(
        (st) =>
          st.student_code === currentUser.username ||
          st.full_name.includes(currentUser.full_name) ||
          (currentUser.full_name && currentUser.full_name.includes(st.full_name))
      );
      setSelectedStudentPreviewCode(match ? match.student_code : selectedCourse.students[0].student_code);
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

  const totalWeightsSum = useMemo(() => {
    return (
      Number(draftWeights.attendance || 0) +
      Number(draftWeights.worksheets || 0) +
      Number(draftWeights.exercises || 0) +
      Number(draftWeights.project || 0) +
      Number(draftWeights.midterm || 0) +
      Number(draftWeights.final || 0)
    );
  }, [draftWeights]);

  // Compute full grade rows for every student in draftStudents
  const computedGradeRows = useMemo(() => {
    return draftStudents.map((st) => {
      const attStat = studentAttendanceStats[st.student_code];
      const autoAttendanceScore = Number(
        (((attStat ? attStat.percent : 100) / 100) * Number(draftWeights.attendance || 0)).toFixed(1)
      );
      const attendanceScore =
        st.scores.attendance_manual !== null && st.scores.attendance_manual !== undefined
          ? Math.min(draftWeights.attendance, Math.max(0, Number(st.scores.attendance_manual)))
          : autoAttendanceScore;

      const worksheets = Math.min(draftWeights.worksheets, Math.max(0, Number(st.scores.worksheets || 0)));
      const exercises = Math.min(draftWeights.exercises, Math.max(0, Number(st.scores.exercises || 0)));
      const project = Math.min(draftWeights.project, Math.max(0, Number(st.scores.project || 0)));
      const midterm = Math.min(draftWeights.midterm, Math.max(0, Number(st.scores.midterm || 0)));
      const finalExam = Math.min(draftWeights.final, Math.max(0, Number(st.scores.final || 0)));

      const total = Number(
        (attendanceScore + worksheets + exercises + project + midterm + finalExam).toFixed(1)
      );
      const gradeInfo = computeGradeFromScore(total);

      return {
        student: st,
        attendancePercent: attStat ? attStat.percent : 100,
        eligibleForExam: attStat ? attStat.eligible : true,
        attendanceScore,
        worksheets,
        exercises,
        project,
        midterm,
        finalExam,
        total,
        gradeInfo
      };
    });
  }, [draftStudents, draftWeights, studentAttendanceStats]);

  // Active student code for Student/Parent view
  const activeViewerStudentCode = useMemo(() => {
    if (isTeacher) return '';
    if (selectedStudentPreviewCode) return selectedStudentPreviewCode;
    return selectedCourse?.students[0]?.student_code || currentUser.username || '';
  }, [isTeacher, selectedStudentPreviewCode, selectedCourse?.students, currentUser.username]);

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

  // =========================================================================
  // HANDLERS
  // =========================================================================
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
      notify(json.message || 'เพิ่มรายวิชาสำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการสร้างรายวิชา', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCourseSetup = async () => {
    if (!selectedCourse) return;
    if (totalWeightsSum !== 100) {
      notify(`ผลรวมน้ำหนักคะแนนต้องเท่ากับ 100 คะแนน (ปัจจุบัน ${totalWeightsSum} คะแนน)`, 'error');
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
      notify(json.message || 'บันทึกสัดส่วนคะแนนและรายชื่อนักเรียนเรียบร้อยแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการบันทึก', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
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
          scores: { attendance_manual: null, worksheets: 0, exercises: 0, project: 0, midterm: 0, final: 0 }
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
        scores: { attendance_manual: null, worksheets: 0, exercises: 0, project: 0, midterm: 0, final: 0 }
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
        scores: { attendance_manual: null, worksheets: 0, exercises: 0, project: 0, midterm: 0, final: 0 }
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
      `คะแนนเข้าเรียน (${draftWeights.attendance})`,
      `ใบงาน (${draftWeights.worksheets})`,
      `แบบฝึกหัด (${draftWeights.exercises})`,
      `โครงงาน (${draftWeights.project})`,
      `สอบกลางภาค (${draftWeights.midterm})`,
      `สอบปลายภาค (${draftWeights.final})`,
      'คะแนนรวม (100)',
      'เกรด',
      'ผลการประเมิน'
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
          row.attendanceScore,
          row.worksheets,
          row.exercises,
          row.project,
          row.midterm,
          row.finalExam,
          row.total,
          row.gradeInfo.grade,
          row.eligibleForExam ? row.gradeInfo.label : 'มส. (เวลาเรียนไม่ถึง 80%)'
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
    a.download = `ใบสรุปผลการเรียน_${selectedCourse.course_code}_${selectedCourse.semester.replace('/', '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('ส่งออกใบสรุปผลการเรียนเป็นไฟล์ Excel (.csv) เรียบร้อยแล้ว', 'success');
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
      {/* Official Print-Only Grade Summary Header (visible only when printing PDF) */}
      {selectedCourse && (
        <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-4">
          <div className="text-center space-y-1">
            <h1 className="text-lg font-bold text-slate-900">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
            </h1>
            <h2 className="text-base font-bold text-slate-800">
              ใบสรุปผลการเรียนและประเมินผลรายวิชา (Subject Classroom Grade Report)
            </h2>
            <p className="text-xs text-slate-700">
              รหัสวิชา {selectedCourse.course_code} ชื่อวิชา {selectedCourse.course_name} · ระดับชั้น {selectedCourse.class_level} · {selectedCourse.credits} หน่วยกิต · ภาคเรียนที่ {selectedCourse.semester}
            </p>
            <p className="text-xs text-slate-600">
              ครูผู้สอน: {selectedCourse.teacher_name} · วันที่พิมพ์เอกสาร: {new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
        </div>
      )}

      {/* Main Workspace Header (Screen) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 print:hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
              <span className="text-emerald-700 font-semibold">กลุ่มงานวิชาการ</span>
              <span aria-hidden="true">·</span>
              <span>
                {effectiveMode === 'STUDENT'
                  ? 'มุมมองนักเรียน/นักศึกษา'
                  : effectiveMode === 'PARENT'
                  ? 'มุมมองผู้ปกครอง (ติดตามผลการเรียนและงานบุตรหลาน)'
                  : 'มุมมองครูผู้สอนและผู้บริหารวิชาการ'}
              </span>
              {selectedCourse && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700">ภาคเรียน {selectedCourse.semester}</span>
                </>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              บริหารรายวิชา สัดส่วนคะแนนและคำนวณเกรดอัตโนมัติ เช็คชื่อรายคาบพร้อมกันเช็คซ้ำ มอบหมายและส่งงานออนไลน์ และตรวจประเมินตามเกณฑ์ Rubric พร้อมแจ้งเตือนนักเรียนและผู้ปกครอง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchClassroomState}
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

        {/* Course Selector & Active Student Selector (for Student/Parent) */}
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
                </option>
              ))}
            </select>

            {!isTeacher && selectedCourse && selectedCourse.students.length > 0 && (
              <div className="flex items-center gap-2">
                <label htmlFor="viewer-student-select" className="text-xs font-semibold text-slate-600 shrink-0">
                  {effectiveMode === 'PARENT' ? 'บุตรหลาน:' : 'นักเรียน:'}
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
              <span>ใบงาน/โครงงาน {courseAssignments.length} ชิ้น</span>
            </div>
          )}
        </div>

        {/* 4 Functional Module Tabs */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'course_grade', label: '1. รายวิชาและสัดส่วนคะแนน', icon: BookOpen },
              { id: 'attendance', label: '2. เช็คชื่อรายคาบ', icon: CheckSquare },
              { id: 'assignments', label: '3. มอบหมายงานและส่งงานออนไลน์', icon: FileText },
              {
                id: 'grading',
                label: isTeacher ? '4. ตรวจงานและให้คะแนน (Rubric)' : '4. ผลตรวจงานและข้อเสนอแนะครู',
                icon: ClipboardCheck
              }
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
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
          {/* TAB 1: COURSE & GRADE SETUP                                       */}
          {/* ================================================================= */}
          {activeTab === 'course_grade' && (
            <div className="space-y-6">
              {/* Student/Parent Personal Grade Summary Card */}
              {!isTeacher && personalGradeRow && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="text-xs text-slate-500 font-medium">
                        ผลการเรียนปัจจุบัน · {selectedCourse.course_code} {selectedCourse.course_name}
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                        {personalGradeRow.student.full_name} ({personalGradeRow.student.student_code})
                      </h2>
                    </div>
                    <div className="flex items-center gap-5 font-mono tabular-nums">
                      <div>
                        <div className="text-[11px] text-slate-500">คะแนนรวม</div>
                        <div className="text-2xl font-bold text-slate-900">{personalGradeRow.total} / 100</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">เกรดคาดการณ์</div>
                        <div className={`text-2xl font-bold ${personalGradeRow.gradeInfo.tone}`}>
                          {personalGradeRow.eligibleForExam ? personalGradeRow.gradeInfo.grade : 'มส.'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { label: 'เข้าเรียน', score: personalGradeRow.attendanceScore, max: draftWeights.attendance },
                      { label: 'ใบงาน', score: personalGradeRow.worksheets, max: draftWeights.worksheets },
                      { label: 'แบบฝึกหัด', score: personalGradeRow.exercises, max: draftWeights.exercises },
                      { label: 'โครงงาน', score: personalGradeRow.project, max: draftWeights.project },
                      { label: 'สอบกลางภาค', score: personalGradeRow.midterm, max: draftWeights.midterm },
                      { label: 'สอบปลายภาค', score: personalGradeRow.finalExam, max: draftWeights.final }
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

              {/* Teacher Weight Configuration Panel */}
              {isTeacher && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 print:hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        ตั้งค่าน้ำหนักคะแนนรายองค์ประกอบ (รวม 100 คะแนน)
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        คะแนนเข้าเรียนคำนวณจากเปอร์เซ็นต์เช็คชื่อรายคาบอัตโนมัติ และคะแนนใบงาน/แบบฝึกหัด/โครงงานซิงค์จากผลการตรวจ Rubric
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-xs font-mono tabular-nums font-bold ${
                          totalWeightsSum === 100 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        ผลรวม: {totalWeightsSum} / 100 คะแนน
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveCourseSetup}
                        disabled={saving || totalWeightsSum !== 100}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        <span>{saving ? 'กำลังบันทึก...' : 'บันทึกน้ำหนักและคะแนน'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {(
                      [
                        { key: 'attendance', label: 'เข้าเรียน' },
                        { key: 'worksheets', label: 'ใบงาน' },
                        { key: 'exercises', label: 'แบบฝึกหัด' },
                        { key: 'project', label: 'โครงงาน' },
                        { key: 'midterm', label: 'สอบกลางภาค' },
                        { key: 'final', label: 'สอบปลายภาค' }
                      ] as const
                    ).map((item) => (
                      <div key={item.key} className="space-y-1">
                        <label
                          htmlFor={`weight-${item.key}`}
                          className="block text-xs font-semibold text-slate-700"
                        >
                          {item.label} (%)
                        </label>
                        <input
                          id={`weight-${item.key}`}
                          type="number"
                          min={0}
                          max={100}
                          value={draftWeights[item.key]}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                            setDraftWeights((prev) => ({ ...prev, [item.key]: val }));
                            setHasUnsavedCourseChanges(true);
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-600"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Roster Import & Gradebook Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden print:border-0 print:rounded-none">
                <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      ตารางคะแนนและคำนวณเกรดอัตโนมัติ (เกรด 0 – 4)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {selectedCourse.course_code} {selectedCourse.course_name} · {selectedCourse.class_level} · {selectedCourse.credits} หน่วยกิต
                      {hasUnsavedCourseChanges && (
                        <span className="text-amber-700 font-semibold ml-2">
                          (มีการแก้ไขที่ยังไม่บันทึก)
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
                          onClick={() => csvFileInputRef.current?.click()}
                          className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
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
                          onClick={handleImportFromStd02Registry}
                          className="px-3 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>ดึงจากทะเบียน ศธ.02</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAddStudentForm((v) => !v)}
                          className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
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
                {isTeacher && showAddStudentForm && (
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
                  <table className="w-full text-left text-xs min-w-[920px]">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">#</th>
                        <th className="py-3 px-3">รหัสนักเรียน / ชื่อ-นามสกุล</th>
                        <th className="py-3 px-2 text-right">เข้าเรียน ({draftWeights.attendance})</th>
                        <th className="py-3 px-2 text-right">ใบงาน ({draftWeights.worksheets})</th>
                        <th className="py-3 px-2 text-right">แบบฝึกหัด ({draftWeights.exercises})</th>
                        <th className="py-3 px-2 text-right">โครงงาน ({draftWeights.project})</th>
                        <th className="py-3 px-2 text-right">กลางภาค ({draftWeights.midterm})</th>
                        <th className="py-3 px-2 text-right">ปลายภาค ({draftWeights.final})</th>
                        <th className="py-3 px-3 text-right">รวม (100)</th>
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
                              {row.student.student_code} · {row.student.class_room} · เข้าเรียน {row.attendancePercent}%
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-slate-800">
                            {row.attendanceScore}
                          </td>
                          {(
                            [
                              { key: 'worksheets', val: row.worksheets, max: draftWeights.worksheets },
                              { key: 'exercises', val: row.exercises, max: draftWeights.exercises },
                              { key: 'project', val: row.project, max: draftWeights.project },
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
                                  className="w-16 px-2 py-1 text-right rounded-lg border border-slate-200 bg-white focus:border-emerald-600 focus:outline-none print:border-0"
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
                            <span className={`font-bold text-sm ${row.eligibleForExam ? row.gradeInfo.tone : 'text-rose-700'}`}>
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
                                onClick={() => {
                                  setDraftStudents((prev) =>
                                    prev.filter((s) => s.student_code !== row.student.student_code)
                                  );
                                  setHasUnsavedCourseChanges(true);
                                }}
                                title="นำนักเรียนออกจากรายวิชา"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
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
                    <div>({selectedCourse.teacher_name})<br />ครูผู้สอนประจำวิชา</div>
                  </div>
                  <div className="space-y-8">
                    <div>ลงชื่อ....................................................</div>
                    <div>(....................................................)<br />หัวหน้าแผนกวิชา</div>
                  </div>
                  <div className="space-y-8">
                    <div>ลงชื่อ....................................................</div>
                    <div>(....................................................)<br />รองผู้อำนวยการฝ่ายวิชาการ</div>
                  </div>
                </div>
              </div>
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
                        onClick={() => handleQuickMarkAllAttendance('ACTIVITY')}
                        disabled={Boolean(existingDuplicateSession && !allowDuplicateOverwrite)}
                        className="px-3 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        กิจกรรมทั้งหมด
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAttendance}
                        disabled={savingAttendance || Boolean(existingDuplicateSession && !allowDuplicateOverwrite)}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        <span>
                          {savingAttendance
                            ? 'กำลังบันทึก...'
                            : existingDuplicateSession && allowDuplicateOverwrite
                            ? 'อัปเดตคาบเรียนนี้'
                            : 'บันทึกเช็คชื่อคาบนี้'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Duplicate-Period Guard Banner */}
                  {existingDuplicateSession && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
                      <div className="flex items-start gap-2.5">
                        {allowDuplicateOverwrite ? (
                          <Unlock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        ) : (
                          <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="font-bold">
                            {allowDuplicateOverwrite
                              ? `ปลดล็อกโหมดแก้ไขคาบที่ ${attendancePeriod} (${attendanceDate}) แล้ว`
                              : `ระบบป้องกันการเช็คชื่อซ้ำ: คาบที่ ${attendancePeriod} วันที่ ${attendanceDate} ถูกบันทึกไว้แล้ว`}
                          </div>
                          <div className="text-amber-800 mt-0.5">
                            บันทึกโดย {existingDuplicateSession.recorded_by} เมื่อ {formatThaiDateTime(existingDuplicateSession.recorded_at)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAllowDuplicateOverwrite((v) => !v)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {allowDuplicateOverwrite ? 'ล็อกกลับคืน' : 'ปลดล็อกแก้ไขคาบเดิม'}
                      </button>
                    </div>
                  )}

                  {/* Student Period Check-in List */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[760px]">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4">#</th>
                          <th className="py-3 px-3">รหัสนักเรียน / ชื่อ-นามสกุล</th>
                          <th className="py-3 px-4">เลือกสถานะการเข้าเรียน (คาบที่ {attendancePeriod})</th>
                          <th className="py-3 px-4 text-right">สถิติสะสม</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedCourse.students.map((st, idx) => {
                          const currentVal = attendanceDraft[st.student_code] || 'PRESENT';
                          const stat = studentAttendanceStats[st.student_code];
                          const isLocked = Boolean(existingDuplicateSession && !allowDuplicateOverwrite);
                          return (
                            <tr key={st.student_code} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{idx + 1}</td>
                              <td className="py-3 px-3">
                                <div className="font-semibold text-slate-900">{st.full_name}</div>
                                <div className="text-[11px] text-slate-500 font-mono">{st.student_code}</div>
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {ATTENDANCE_OPTIONS.map((opt) => {
                                    const active = currentVal === opt.value;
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
                                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                                          active
                                            ? opt.activeClass
                                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                <span className={`font-bold ${stat?.eligible ? 'text-emerald-700' : 'text-rose-700'}`}>
                                  {stat?.percent ?? 100}%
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

              {/* Individual Attendance Percentage Summary Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      สรุปเปอร์เซ็นต์การเข้าเรียนรายบุคคล (ทั้งหมด {courseSessions.length} คาบ)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      เกณฑ์มีสิทธิ์สอบไม่น้อยกว่า 80% (นับรวมสถานะ มาเรียน, สาย และกิจกรรม)
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[740px]">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">รหัสนักเรียน / ชื่อ-นามสกุล</th>
                        <th className="py-3 px-3 text-right">มาเรียน</th>
                        <th className="py-3 px-3 text-right">สาย</th>
                        <th className="py-3 px-3 text-right">กิจกรรม</th>
                        <th className="py-3 px-3 text-right">ลาป่วย/ลากิจ</th>
                        <th className="py-3 px-3 text-right">ขาด</th>
                        <th className="py-3 px-4 text-right">ร้อยละเข้าเรียน</th>
                        <th className="py-3 px-4 text-right">สถานะสิทธิ์สอบ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(isTeacher
                        ? selectedCourse.students
                        : selectedCourse.students.filter((s) => s.student_code === activeViewerStudentCode)
                      ).map((st) => {
                        const stat = studentAttendanceStats[st.student_code];
                        return (
                          <tr key={st.student_code} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">{st.full_name}</div>
                              <div className="text-[11px] text-slate-500 font-mono">{st.student_code}</div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                              {stat?.present ?? 0}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700">
                              {stat?.late ?? 0}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-sky-700">
                              {stat?.activity ?? 0}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                              {(stat?.sick ?? 0) + (stat?.personal ?? 0)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-700 font-semibold">
                              {stat?.absent ?? 0}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                              {stat?.percent ?? 100}%
                            </td>
                            <td className="py-3 px-4 text-right font-semibold">
                              <span className={stat?.eligible ? 'text-emerald-700' : 'text-rose-700'}>
                                {stat?.eligible ? 'มีสิทธิ์สอบ' : 'เสี่ยง มส. (< 80%)'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Recent Sessions History Strip */}
                {courseSessions.length > 0 && (
                  <div className="p-4 bg-slate-50 border-t border-slate-200">
                    <div className="text-xs font-bold text-slate-700 mb-2">ประวัติคาบเรียนที่บันทึกแล้ว</div>
                    <div className="flex flex-wrap gap-2">
                      {courseSessions.slice(0, 12).map((sess) => {
                        const viewerStatus = !isTeacher ? sess.records[activeViewerStudentCode] : null;
                        const viewerOpt = ATTENDANCE_OPTIONS.find((o) => o.value === viewerStatus);
                        return (
                          <button
                            key={sess.id}
                            type="button"
                            onClick={() => {
                              if (isTeacher) {
                                setAttendanceDate(sess.date);
                                setAttendancePeriod(sess.period_no);
                              }
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-400 text-left text-xs transition-colors cursor-pointer"
                          >
                            <div className="font-mono font-semibold text-slate-900">
                              {sess.date} · คาบ {sess.period_no}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                              {viewerOpt ? `สถานะ: ${viewerOpt.label}` : sess.topic}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: ASSIGNMENTS & ONLINE SUBMISSIONS                           */}
          {/* ================================================================= */}
          {activeTab === 'assignments' && (
            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    รายการใบงาน แบบฝึกหัด และโครงงาน ({courseAssignments.length} ชิ้นงาน)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isTeacher
                      ? 'สร้างใบงาน กำหนดวันส่ง คะแนนเต็ม และเกณฑ์ Rubric พร้อมติดตามสถานะการส่งงานของนักเรียนทุกคน'
                      : 'เปิดดูคำสั่งงาน เกณฑ์ Rubric ส่งไฟล์งาน (PDF, Word, รูปภาพ) หรือแนบลิงก์ผลงาน และติดตามผลตรวจ'}
                  </p>
                </div>

                {isTeacher && (
                  <button
                    type="button"
                    onClick={() => setShowCreateAssignmentModal(true)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>สร้างใบงาน / มอบหมายงานใหม่</span>
                  </button>
                )}
              </div>

              {courseAssignments.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                  ยังไม่มีการมอบหมายงานในรายวิชานี้
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {courseAssignments.map((asg) => {
                    const asgSubs = courseSubmissions.filter((s) => s.assignment_id === asg.id);
                    const submittedCount = asgSubs.filter((s) => s.status !== 'NOT_SUBMITTED').length;
                    const gradedCount = asgSubs.filter((s) => s.status === 'GRADED').length;

                    const mySub = !isTeacher
                      ? asgSubs.find((s) => s.student_code === activeViewerStudentCode) || null
                      : null;
                    const myStatus: SubmissionStatus = mySub?.status || 'NOT_SUBMITTED';
                    const myStatusMeta = getSubmissionStatusMeta(myStatus);

                    return (
                      <div
                        key={asg.id}
                        className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                <span className="font-semibold text-emerald-700">
                                  {CATEGORY_LABELS[asg.category]}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">เต็ม {asg.max_score} คะแนน</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  กำหนดส่ง {formatThaiDateTime(asg.due_at)}
                                </span>
                              </div>
                              <h3 className="text-base font-bold text-slate-900 mt-1">{asg.title}</h3>
                            </div>

                            {isTeacher && (
                              <button
                                type="button"
                                onClick={() => handleDeleteAssignment(asg.id)}
                                title="ลบใบงาน"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed">{asg.description}</p>

                          {/* Rubric Criteria Summary */}
                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                            <div className="text-xs font-bold text-slate-800">
                              เกณฑ์การประเมิน (Rubric {asg.rubric.length} ข้อ)
                            </div>
                            <div className="space-y-1">
                              {asg.rubric.map((crit) => (
                                <div
                                  key={crit.id}
                                  className="flex items-center justify-between gap-2 text-xs text-slate-600"
                                >
                                  <span className="truncate">{crit.title}</span>
                                  <span className="font-mono tabular-nums font-semibold text-slate-800 shrink-0">
                                    {crit.max_score} คะแนน
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Student/Parent Personal Submission Status */}
                          {!isTeacher && (
                            <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 font-medium">สถานะงาน:</span>
                                <span className={`font-bold ${myStatusMeta.textClass}`}>
                                  {myStatusMeta.label}
                                  {mySub?.total_score !== undefined
                                    ? ` (${mySub.total_score}/${asg.max_score} คะแนน)`
                                    : ''}
                                </span>
                              </div>
                              {mySub?.file_name && (
                                <div className="text-slate-600 flex items-center gap-1.5">
                                  <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                                  <span className="truncate">{mySub.file_name}</span>
                                </div>
                              )}
                              {mySub?.external_link && (
                                <a
                                  href={mySub.external_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-sky-700 hover:underline inline-flex items-center gap-1"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>เปิดลิงก์ผลงานที่ส่ง</span>
                                </a>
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
                                ส่งแล้ว <strong className="text-slate-900">{submittedCount}/{selectedCourse.students.length}</strong> · ตรวจแล้ว <strong className="text-emerald-700">{gradedCount}</strong>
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
                              อัปเดตล่าสุด: {formatThaiDateTime(mySub?.graded_at || mySub?.submitted_at || asg.created_at)}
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

                      {state && state.notification_logs.length > 0 && (
                        <div className="pt-3 border-t border-slate-100">
                          <div className="text-xs font-bold text-slate-700 mb-2">ประวัติการส่งแจ้งเตือนล่าสุด</div>
                          <div className="space-y-1.5 max-h-40 overflow-y-auto">
                            {state.notification_logs.slice(0, 8).map((nlog) => (
                              <div
                                key={nlog.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono font-bold text-slate-800">{nlog.channel}</span>
                                  <span className="text-slate-600 truncate">{nlog.recipient}</span>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-slate-500 truncate">{nlog.detail}</span>
                                </div>
                                <span
                                  className={`font-semibold shrink-0 ${
                                    nlog.status === 'SENT'
                                      ? 'text-emerald-700'
                                      : nlog.status === 'FAILED'
                                      ? 'text-rose-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {nlog.status} · {formatThaiDateTime(nlog.sent_at)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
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
                                    {currentGradingSubmission.file_name && (
                                      currentGradingSubmission.file_data_url ? (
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
                                      )
                                    )}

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

                                  {currentGradingSubmission.file_data_url &&
                                    currentGradingSubmission.file_type?.startsWith('image/') && (
                                      <img
                                        src={currentGradingSubmission.file_data_url}
                                        alt={currentGradingSubmission.file_name || 'ผลงานนักเรียน'}
                                        className="max-h-56 rounded-xl border border-slate-200 object-contain bg-white"
                                      />
                                    )}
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
                                          value={scoreVal}
                                          onChange={(e) => {
                                            const v = Math.max(
                                              0,
                                              Math.min(crit.max_score, Number(e.target.value) || 0)
                                            );
                                            setRubricScoreDraft((prev) => ({ ...prev, [crit.id]: v }));
                                          }}
                                          aria-label={`คะแนน ${crit.title}`}
                                          className="w-16 px-2 py-1 text-right rounded-lg border border-slate-300 text-xs font-bold text-slate-900"
                                        />
                                        <span className="text-xs text-slate-500">/ {crit.max_score}</span>
                                      </div>
                                    </div>
                                    <input
                                      type="range"
                                      min={0}
                                      max={crit.max_score}
                                      step="0.5"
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
                                disabled={submittingGrade}
                                className="px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="w-4 h-4" />
                                <span>ส่งกลับให้แก้ไข</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleGradeAction('GRADE')}
                                disabled={submittingGrade}
                                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>
                                  {submittingGrade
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
                              <span className="font-bold text-emerald-900">ข้อเสนอแนะจากครู ({sub.graded_by || selectedCourse.teacher_name}): </span>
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
                    min={0.5}
                    max={12}
                    step="0.5"
                    value={newCourseForm.credits}
                    onChange={(e) => setNewCourseForm((p) => ({ ...p, credits: Number(e.target.value) || 3 }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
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
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                >
                  {saving ? 'กำลังสร้าง...' : 'บันทึกรายวิชา'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 2: CREATE ASSIGNMENT WITH RUBRIC BUILDER                    */}
      {/* ================================================================= */}
      {showCreateAssignmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-slate-900">สร้างใบงานและเกณฑ์การประเมิน (Rubric)</h3>
              <button
                type="button"
                onClick={() => setShowCreateAssignmentModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAssignment} className="p-6 space-y-4 text-xs overflow-y-auto">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ชื่อใบงาน / ชิ้นงาน *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ใบงานที่ 2: ออกแบบฐานข้อมูล ERD"
                  value={newAssignmentForm.title}
                  onChange={(e) => setNewAssignmentForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">องค์ประกอบคะแนน</label>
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
                    <option value="worksheets">ใบงาน</option>
                    <option value="exercises">แบบฝึกหัด</option>
                    <option value="project">โครงงาน</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">วัน-เวลาครบกำหนดส่ง</label>
                  <input
                    type="datetime-local"
                    value={newAssignmentForm.due_at}
                    onChange={(e) => setNewAssignmentForm((p) => ({ ...p, due_at: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">คำอธิบาย / คำชี้แจงงาน</label>
                <textarea
                  rows={3}
                  value={newAssignmentForm.description}
                  onChange={(e) => setNewAssignmentForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="ระบุรายละเอียด สิ่งที่ต้องส่ง และรูปแบบไฟล์ที่อนุญาต..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              {/* Dynamic Rubric Builder */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    เกณฑ์การประเมิน (Rubric) — รวม{' '}
                    <span className="font-mono text-emerald-700">
                      {newAssignmentForm.rubric.reduce((s, r) => s + Number(r.max_score || 0), 0)} คะแนน
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewAssignmentForm((p) => ({
                        ...p,
                        rubric: [
                          ...p.rubric,
                          {
                            id: `rub-${Date.now()}`,
                            title: '',
                            description: '',
                            max_score: 5
                          }
                        ]
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold cursor-pointer"
                  >
                    + เพิ่มข้อเกณฑ์
                  </button>
                </div>

                {newAssignmentForm.rubric.map((crit, idx) => (
                  <div key={crit.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder={`หัวข้อเกณฑ์ที่ ${idx + 1}`}
                      value={crit.title}
                      onChange={(e) =>
                        setNewAssignmentForm((p) => ({
                          ...p,
                          rubric: p.rubric.map((r) => (r.id === crit.id ? { ...r, title: e.target.value } : r))
                        }))
                      }
                      className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-300"
                    />
                    <input
                      type="text"
                      placeholder="คำอธิบายเกณฑ์"
                      value={crit.description}
                      onChange={(e) =>
                        setNewAssignmentForm((p) => ({
                          ...p,
                          rubric: p.rubric.map((r) =>
                            r.id === crit.id ? { ...r, description: e.target.value } : r
                          )
                        }))
                      }
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300"
                    />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={crit.max_score}
                      onChange={(e) =>
                        setNewAssignmentForm((p) => ({
                          ...p,
                          rubric: p.rubric.map((r) =>
                            r.id === crit.id ? { ...r, max_score: Math.max(1, Number(e.target.value) || 1) } : r
                          )
                        }))
                      }
                      className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 font-mono text-right"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setNewAssignmentForm((p) => ({
                          ...p,
                          rubric: p.rubric.filter((r) => r.id !== crit.id)
                        }))
                      }
                      disabled={newAssignmentForm.rubric.length <= 1}
                      className="col-span-1 p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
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
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                >
                  {saving ? 'กำลังบันทึก...' : 'มอบหมายงานทันที'}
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
                <h3 className="text-base font-bold text-slate-900">ส่งงานออนไลน์</h3>
                <p className="text-xs text-slate-500">{submitModalAssignment.title}</p>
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
                <label className="block font-semibold text-slate-700 mb-1">
                  อัปโหลดไฟล์ผลงาน (PDF, Word .doc/.docx, รูปภาพ .png/.jpg สูงสุด 2 MB)
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                  onChange={handleSubmissionFilePick}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs"
                />
                {submitFileMeta && (
                  <div className="mt-1.5 text-emerald-700 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      เลือกไฟล์แล้ว: {submitFileMeta.name} ({(submitFileMeta.size / 1024).toFixed(1)} KB)
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  หรือแนบลิงก์ผลงาน (Google Drive / Canva / GitHub / YouTube)
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/d/..."
                  value={submitExternalLink}
                  onChange={(e) => setSubmitExternalLink(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">หมายเหตุถึงครูผู้สอน</label>
                <textarea
                  rows={2}
                  value={submitStudentNote}
                  onChange={(e) => setSubmitStudentNote(e.target.value)}
                  placeholder="ระบุคำอธิบายเพิ่มเติมเกี่ยวกับงานที่ส่ง..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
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
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingWork ? 'กำลังส่งงาน...' : 'ยืนยันส่งงาน'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
