import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Activity,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Download,
  FileText,
  Filter,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';
import type {
  SupervisionBooking,
  SupervisionCriterion,
  SupervisionDashboard,
  SupervisionEvaluation,
  SupervisionEvaluatorType,
  SupervisionFollowUp,
  SupervisionReadiness,
  SupervisionReadinessCheck
} from '../../types/smartSupervision.ts';

type SupervisionTab = 'dashboard' | 'schedule' | 'evaluation' | 'followups' | 'analytics' | 'reports' | 'settings';
type Person = { id: string; full_name: string; role_code: string; department_id?: string | null };
type ReportRecord = {
  id: string;
  teacher_id: string | null;
  teacher_name: string | null;
  academic_year: number;
  semester: number;
  report_type: 'INDIVIDUAL' | 'INSTITUTION';
  created_at: string;
};

type DriveState = { configured: boolean };
type ScoreState = Record<string, { has_evidence: boolean; score: number; note: string }>;

interface SmartSupervisionViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (message: string, type?: 'success' | 'error') => void;
}

const ADMIN_ROLES = ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'];
const STAFF_ROLES = ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF', 'TEACHER'];
const DEFAULT_DOMAINS = [
  'การวางแผนและเตรียมการจัดการเรียนรู้',
  'การจัดกิจกรรมการเรียนรู้',
  'การใช้สื่อและเทคโนโลยี',
  'การวัดและประเมินผล',
  'การดูแลช่วยเหลือผู้เรียน',
  'การจัดการชั้นเรียน',
  'การสะท้อนผลและพัฒนาวิชาชีพ'
];
const TAB_ITEMS: Array<{ id: SupervisionTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'ภาพรวม', icon: Activity },
  { id: 'schedule', label: 'แผนและปฏิทิน', icon: CalendarDays },
  { id: 'evaluation', label: 'ประเมิน', icon: ClipboardCheck },
  { id: 'followups', label: 'ติดตามผล', icon: CheckCircle2 },
  { id: 'analytics', label: 'วิเคราะห์', icon: Filter },
  { id: 'reports', label: 'รายงาน', icon: FileText },
  { id: 'settings', label: 'ตั้งค่าระบบ / One Click Setup', icon: Settings2 }
];

const emptyDashboard: SupervisionDashboard = {
  total_bookings: 0,
  pending_bookings: 0,
  completed_evaluations: 0,
  average_percentage: 0,
  upcoming: [],
  latest_evaluations: [],
  status_counts: [],
  semester_counts: [],
  calendar: []
};

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/smart-supervision/${path}`, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers
    }
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('API ระบบนิเทศไม่พร้อมใช้งาน กรุณาตรวจสอบการ deploy backend หรือ proxy ของระบบ');
  }
  const json = await response.json();
  if (!response.ok || !json.success) throw new Error(json.error || 'ไม่สามารถดำเนินการได้');
  return json.data as T;
}

function currentAcademicYear() {
  return new Date().getFullYear() + 543;
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
}

function formatDate(value: string | null | undefined) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('th-TH', { dateStyle: 'medium' });
}

function safeHttpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: 'รออนุมัติ',
    APPROVED: 'อนุมัติแล้ว',
    REJECTED: 'ไม่อนุมัติ',
    CANCELLED: 'ยกเลิก',
    COMPLETED: 'เสร็จสิ้น',
    DRAFT: 'ฉบับร่าง',
    SUBMITTED: 'ส่งแล้ว',
    REVIEWED: 'ตรวจแล้ว',
    OPEN: 'รอดำเนินการ',
    IN_PROGRESS: 'กำลังดำเนินการ',
    DONE: 'เสร็จสิ้น'
  };
  return labels[status] || status;
}

function statusClass(status: string) {
  if (['APPROVED', 'COMPLETED', 'DONE', 'REVIEWED'].includes(status)) return 'bg-emerald-50 text-emerald-700';
  if (['REJECTED', 'CANCELLED'].includes(status)) return 'bg-rose-50 text-rose-700';
  if (['IN_PROGRESS', 'SUBMITTED'].includes(status)) return 'bg-sky-50 text-sky-700';
  return 'bg-amber-50 text-amber-800';
}

function readinessStatusLabel(status: SupervisionReadinessCheck['status']) {
  if (status === 'ready') return 'พร้อมใช้งาน';
  if (status === 'missing') return 'ยังไม่ตั้งค่า';
  return 'ตรวจไม่ผ่าน';
}

function readinessStatusClass(status: SupervisionReadinessCheck['status']) {
  if (status === 'ready') return 'bg-emerald-50 text-emerald-700';
  if (status === 'missing') return 'bg-amber-50 text-amber-800';
  return 'bg-rose-50 text-rose-700';
}

function makeDefaultCriteria(): Array<Omit<SupervisionCriterion, 'id'>> {
  return DEFAULT_DOMAINS.map((name, index) => ({
    domain_key: `dimension_${index + 1}`,
    name,
    description: '',
    score_min: 0,
    score_max: 3,
    sort_order: index + 1,
    is_active: true
  }));
}

export const SmartSupervisionView: React.FC<SmartSupervisionViewProps> = ({ currentUser, onShowToast }) => {
  const isAdmin = ADMIN_ROLES.includes(currentUser.role_code);
  const isStaff = STAFF_ROLES.includes(currentUser.role_code);
  const isStudent = currentUser.role_code === 'STUDENT';
  const [activeTab, setActiveTab] = useState<SupervisionTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dashboard, setDashboard] = useState<SupervisionDashboard>(emptyDashboard);
  const [criteria, setCriteria] = useState<SupervisionCriterion[]>([]);
  const [criteriaDraft, setCriteriaDraft] = useState<Array<Omit<SupervisionCriterion, 'id'> & { id?: string }>>(makeDefaultCriteria);
  const [people, setPeople] = useState<Person[]>([]);
  const [bookings, setBookings] = useState<SupervisionBooking[]>([]);
  const [evaluations, setEvaluations] = useState<SupervisionEvaluation[]>([]);
  const [followUps, setFollowUps] = useState<SupervisionFollowUp[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [notifications, setNotifications] = useState<Array<{ id: string; event_type: string; message: string; read_at: string | null }>>([]);
  const [drive, setDrive] = useState<DriveState>({ configured: false });
  const [readiness, setReadiness] = useState<SupervisionReadiness | null>(null);
  const [checkingReadiness, setCheckingReadiness] = useState(false);
  const [academicYear, setAcademicYear] = useState(currentAcademicYear());
  const [semester, setSemester] = useState(1);
  const [bookingTeacher, setBookingTeacher] = useState(currentUser.id);
  const [bookingEvaluator, setBookingEvaluator] = useState('');
  const [bookingStart, setBookingStart] = useState('');
  const [bookingEnd, setBookingEnd] = useState('');
  const [bookingMode, setBookingMode] = useState<'ONSITE' | 'ONLINE'>('ONSITE');
  const [bookingLocation, setBookingLocation] = useState('');
  const [bookingPurpose, setBookingPurpose] = useState('');
  const [evaluationType, setEvaluationType] = useState<SupervisionEvaluatorType>(isStudent ? 'CLIENT_STUDENT' : 'SELF');
  const [evaluationTeacher, setEvaluationTeacher] = useState(currentUser.id);
  const [evaluationScores, setEvaluationScores] = useState<ScoreState>({});
  const [strengths, setStrengths] = useState('');
  const [improvementPlan, setImprovementPlan] = useState('');
  const [followUpEvaluation, setFollowUpEvaluation] = useState('');
  const [followUpAssignee, setFollowUpAssignee] = useState(currentUser.id);
  const [followUpDescription, setFollowUpDescription] = useState('');
  const [followUpDueDate, setFollowUpDueDate] = useState('');
  const [reportType, setReportType] = useState<'INDIVIDUAL' | 'INSTITUTION'>('INDIVIDUAL');
  const [reportTeacher, setReportTeacher] = useState(currentUser.id);
  const [analyticsTeacher, setAnalyticsTeacher] = useState('');
  const fileInput = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashboardData, criteriaData, bookingData, evaluationData, followUpData, reportData, driveData, peopleData, notificationData] =
        await Promise.all([
          requestJson<SupervisionDashboard>('dashboard'),
          requestJson<SupervisionCriterion[]>('criteria'),
          requestJson<SupervisionBooking[]>('bookings'),
          requestJson<SupervisionEvaluation[]>('evaluations'),
          requestJson<SupervisionFollowUp[]>('follow-ups'),
          requestJson<ReportRecord[]>('reports'),
          requestJson<DriveState>('drive/status'),
          isStaff || isStudent ? requestJson<Person[]>('people') : Promise.resolve([] as Person[]),
          requestJson<Array<{ id: string; event_type: string; message: string; read_at: string | null }>>('notifications')
        ]);
      setDashboard(dashboardData);
      setCriteria(criteriaData);
      if (criteriaData.length === 7) {
        setCriteriaDraft(criteriaData.map((item) => ({ ...item })));
        setEvaluationScores((current) =>
          Object.fromEntries(
            criteriaData.map((item) => [
              item.id,
              current[item.id] || { has_evidence: false, score: 0, note: '' }
            ])
          )
        );
      }
      setBookings(bookingData);
      setEvaluations(evaluationData);
      setFollowUps(followUpData);
      setReports(reportData);
      setDrive(driveData);
      setPeople(peopleData);
      setNotifications(notificationData);
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'โหลดข้อมูลระบบนิเทศไม่สำเร็จ', 'error');
    } finally {
      setLoading(false);
    }
  }, [isStaff, onShowToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (isStudent && people.length && !people.some((person) => person.id === evaluationTeacher)) {
      setEvaluationTeacher(people[0].id);
    }
  }, [evaluationTeacher, isStudent, people]);

  const filteredEvaluations = useMemo(
    () =>
      evaluations.filter(
        (evaluation) =>
          evaluation.academic_year === academicYear &&
          evaluation.semester === semester &&
          (!analyticsTeacher || evaluation.teacher_id === analyticsTeacher)
      ),
    [academicYear, analyticsTeacher, evaluations, semester]
  );
  const reportRows = useMemo(
    () =>
      evaluations.filter(
        (evaluation) =>
          evaluation.academic_year === academicYear &&
          evaluation.semester === semester &&
          (reportType === 'INSTITUTION' || evaluation.teacher_id === reportTeacher)
      ),
    [academicYear, evaluations, reportTeacher, reportType, semester]
  );
  const evaluators = useMemo(
    () => people.filter((person) => STAFF_ROLES.includes(person.role_code) && person.id !== bookingTeacher),
    [bookingTeacher, people]
  );
  const evaluationTotal = useMemo(
    () =>
      criteria.reduce((sum, criterion) => {
        const score = evaluationScores[criterion.id];
        return sum + (score?.has_evidence ? Number(score.score) || 0 : 0);
      }, 0),
    [criteria, evaluationScores]
  );
  const evaluationMaximum = useMemo(
    () => criteria.reduce((sum, criterion) => sum + criterion.score_max, 0),
    [criteria]
  );
  const evaluationPercent = evaluationMaximum > 0 ? Math.round((evaluationTotal / evaluationMaximum) * 100) : 0;
  const supervisionProgress = dashboard.total_bookings
    ? Math.round(
        ((dashboard.status_counts.find((item) => item.status === 'COMPLETED')?.count || 0) /
          dashboard.total_bookings) *
          100
      )
    : 0;

  const post = useCallback(
    async <T,>(path: string, body: unknown, method = 'POST'): Promise<T> => {
      return requestJson<T>(path, { method, body: JSON.stringify(body) });
    },
    []
  );

  const changeBookingStatus = async (booking: SupervisionBooking, status: string) => {
    try {
      await post(`bookings/${booking.id}/status`, { status }, 'PATCH');
      onShowToast(`อัปเดตสถานะนัดหมายเป็น${statusLabel(status)}แล้ว`);
      await loadData();
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'อัปเดตนัดหมายไม่สำเร็จ', 'error');
    }
  };

  const submitBooking = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!bookingEvaluator || !bookingStart || !bookingEnd) {
      onShowToast('กรุณาระบุผู้นิเทศและช่วงเวลา', 'error');
      return;
    }
    setBusy(true);
    try {
      await post('bookings', {
        teacher_id: bookingTeacher || currentUser.id,
        evaluator_id: bookingEvaluator,
        starts_at: new Date(bookingStart).toISOString(),
        ends_at: new Date(bookingEnd).toISOString(),
        mode: bookingMode,
        location: bookingMode === 'ONSITE' ? bookingLocation : '',
        meeting_url: bookingMode === 'ONLINE' ? bookingLocation : '',
        purpose: bookingPurpose,
        academic_year: academicYear,
        semester
      });
      onShowToast('ส่งคำขอนัดนิเทศแล้ว');
      setBookingStart('');
      setBookingEnd('');
      setBookingPurpose('');
      await loadData();
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'สร้างนัดนิเทศไม่สำเร็จ', 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitEvaluation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (criteria.length !== 7) {
      onShowToast('ผู้ดูแลระบบต้องตั้งค่าเกณฑ์การนิเทศให้ครบ 7 ด้านก่อน', 'error');
      return;
    }
    setBusy(true);
    try {
      await post('evaluations', {
        teacher_id: evaluationType === 'SELF' ? currentUser.id : evaluationTeacher,
        evaluator_type: evaluationType,
        academic_year: academicYear,
        semester,
        status: 'SUBMITTED',
        strengths,
        improvement_plan: improvementPlan,
        scores: criteria.map((criterion) => ({
          criterion_id: criterion.id,
          has_evidence: Boolean(evaluationScores[criterion.id]?.has_evidence),
          score: evaluationScores[criterion.id]?.has_evidence ? Number(evaluationScores[criterion.id]?.score || 0) : 0,
          note: evaluationScores[criterion.id]?.note || ''
        }))
      });
      onShowToast('บันทึกผลการประเมินแล้ว');
      setStrengths('');
      setImprovementPlan('');
      await loadData();
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'บันทึกผลประเมินไม่สำเร็จ', 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveCriteria = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const saved = await post<SupervisionCriterion[]>('criteria', { criteria: criteriaDraft }, 'PUT');
      setCriteria(saved);
      setCriteriaDraft(saved.map((item) => ({ ...item })));
      onShowToast('บันทึกเกณฑ์ประเมิน 7 ด้านแล้ว');
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'บันทึกเกณฑ์ไม่สำเร็จ', 'error');
    } finally {
      setBusy(false);
    }
  };

  const checkReadiness = async () => {
    setCheckingReadiness(true);
    try {
      setReadiness(await requestJson<SupervisionReadiness>('setup/readiness'));
    } catch {
      setReadiness({
        ready: false,
        checked_at: new Date().toISOString(),
        checks: [
          {
            id: 'database',
            label: 'ฐานข้อมูลและ schema',
            status: 'error',
            message: 'ตรวจไม่ได้เพราะติดต่อ API/backend ไม่สำเร็จ',
            action: 'ตรวจการ deploy backend และการเชื่อมต่อฐานข้อมูล'
          },
          {
            id: 'drive',
            label: 'Google Shared Drive',
            status: 'error',
            message: 'ตรวจไม่ได้เพราะติดต่อ API/backend ไม่สำเร็จ',
            action: 'ตรวจการ deploy backend ก่อน แล้วลองตรวจ Drive ใหม่'
          },
          {
            id: 'api',
            label: 'API / backend',
            status: 'missing',
            message: 'ไม่พบ Smart Supervision API ที่ same-origin endpoint',
            action: 'vercel.json ปัจจุบัน rewrite /api/* ไป index.html; deploy Express API และตั้ง same-origin proxy/rewrite ไปยัง backend'
          }
        ]
      });
    } finally {
      setCheckingReadiness(false);
    }
  };

  const submitFollowUp = async (event: React.FormEvent) => {
    event.preventDefault();
    const target = evaluations.find((evaluation) => evaluation.id === followUpEvaluation);
    if (!target) {
      onShowToast('กรุณาเลือกผลประเมินที่จะติดตาม', 'error');
      return;
    }
    setBusy(true);
    try {
      await post('follow-ups', {
        evaluation_id: target.id,
        teacher_id: target.teacher_id,
        assigned_to: followUpAssignee,
        description: followUpDescription,
        due_date: followUpDueDate || null
      });
      onShowToast('เพิ่มแผนติดตามแล้ว');
      setFollowUpDescription('');
      await loadData();
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'เพิ่มแผนติดตามไม่สำเร็จ', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const rows = filteredEvaluations.map((evaluation) => ({
      'ผู้รับการนิเทศ': evaluation.teacher_name,
      'ผู้ประเมิน': evaluation.evaluator_name,
      'ประเภท': evaluation.evaluator_type,
      'ปีการศึกษา': evaluation.academic_year,
      'ภาคเรียน': evaluation.semester,
      'คะแนน': evaluation.total_score,
      'คะแนนเต็ม': evaluation.max_score,
      'ร้อยละ': evaluation.percentage,
      'สถานะ': statusLabel(evaluation.status)
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const csv = `\uFEFF${XLSX.utils.sheet_to_csv(worksheet)}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `SmartSupervision_${academicYear}_S${semester}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportWorkbook = () => {
    const rows = filteredEvaluations.map((evaluation) => ({
      'ผู้รับการนิเทศ': evaluation.teacher_name,
      'ผู้ประเมิน': evaluation.evaluator_name,
      'ประเภท': evaluation.evaluator_type,
      'ปีการศึกษา': evaluation.academic_year,
      'ภาคเรียน': evaluation.semester,
      'คะแนน': evaluation.total_score,
      'คะแนนเต็ม': evaluation.max_score,
      'ร้อยละ': evaluation.percentage,
      'สถานะ': statusLabel(evaluation.status),
      'จุดเด่น': evaluation.strengths,
      'แผนพัฒนา': evaluation.improvement_plan
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'ผลนิเทศ');
    XLSX.writeFile(workbook, `SmartSupervision_${academicYear}_S${semester}.xlsx`);
  };

  const downloadReport = async (report: ReportRecord) => {
    try {
      const response = await fetch(`/api/smart-supervision/reports/${report.id}/download`, { credentials: 'include' });
      if (!response.ok) {
        const json = await response.json().catch(() => ({}));
        throw new Error(json.error || 'ดาวน์โหลดรายงานไม่สำเร็จ');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `smart-supervision-${report.id}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'ดาวน์โหลดรายงานไม่สำเร็จ', 'error');
    }
  };

  const uploadReportPdf = async (file?: File) => {
    if (!file) return;
    if (file.type !== 'application/pdf' || file.size > 10 * 1024 * 1024) {
      onShowToast('เลือกไฟล์ PDF ขนาดไม่เกิน 10 MiB', 'error');
      return;
    }
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      await post('reports/upload', {
        report_type: reportType,
        teacher_id: reportType === 'INDIVIDUAL' ? reportTeacher : null,
        academic_year: academicYear,
        semester,
        file_name: file.name,
        mime_type: file.type,
        pdf_base64: btoa(binary)
      });
      onShowToast('อัปโหลดรายงาน PDF ไปยัง Google Drive แล้ว');
      await loadData();
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'อัปโหลด PDF ไม่สำเร็จ', 'error');
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const printReport = () => {
    if (!reportRows.length) {
      onShowToast('ไม่มีผลประเมินตามตัวกรองสำหรับพิมพ์รายงาน', 'error');
      return;
    }
    window.print();
  };

  const submitFollowUpStatus = async (followUp: SupervisionFollowUp, status: 'OPEN' | 'IN_PROGRESS' | 'DONE') => {
    try {
      await post(`follow-ups/${followUp.id}`, { status }, 'PATCH');
      await loadData();
    } catch (error) {
      onShowToast(error instanceof Error ? error.message : 'อัปเดตแผนติดตามไม่สำเร็จ', 'error');
    }
  };

  const updateCriteriaDraft = (index: number, patch: Partial<(typeof criteriaDraft)[number]>) => {
    setCriteriaDraft((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const tabItems = TAB_ITEMS.filter((item) =>
    (item.id !== 'settings' || isAdmin) &&
    (!isStudent || ['dashboard', 'evaluation', 'analytics'].includes(item.id))
  );
  const filteredPeople = people.filter((person) => isAdmin || person.id === currentUser.id || person.role_code !== 'STUDENT');
  const eligibleEvaluations = isAdmin ? evaluations : evaluations.filter((evaluation) => evaluation.evaluator_id === currentUser.id);

  if (loading) {
    return <div className="p-8 text-sm text-slate-500 flex items-center gap-2"><RefreshCw className="w-4 h-4 animate-spin" />กำลังโหลดระบบนิเทศ...</div>;
  }

  return (
    <div className="max-w-[1600px] mx-auto p-3 sm:p-6 space-y-5">
      <header className="rounded-3xl bg-gradient-to-br from-[#0F2C59] via-[#174578] to-emerald-800 text-white p-5 sm:p-7 shadow-lg print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-emerald-100 text-xs font-bold uppercase tracking-wider"><ShieldCheck className="w-4 h-4" />ระบบนิเทศภายในอัจฉริยะ</div>
            <h1 className="text-2xl sm:text-3xl font-black mt-2">Smart Supervision</h1>
            <p className="text-sm text-sky-100 mt-2">วางแผนการนิเทศ ประเมินผล และติดตามการพัฒนาการจัดการเรียนรู้</p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <label className="text-xs text-white/80">ปีการศึกษา <input type="number" value={academicYear} onChange={(e) => setAcademicYear(Number(e.target.value))} className="ml-1 w-24 rounded-lg px-2 py-1.5 text-slate-900" /></label>
            <label className="text-xs text-white/80">ภาคเรียน <select value={semester} onChange={(e) => setSemester(Number(e.target.value))} className="ml-1 rounded-lg px-2 py-1.5 text-slate-900"><option value={1}>1</option><option value={2}>2</option></select></label>
            <button type="button" onClick={() => void loadData()} className="rounded-xl border border-white/30 p-2 hover:bg-white/10" aria-label="Refresh"><RefreshCw className="w-4 h-4" /></button>
          </div>
        </div>
        <nav className="mt-6 flex gap-1 overflow-x-auto border-t border-white/20 pt-3">
          {tabItems.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setActiveTab(id)} className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold flex items-center gap-2 ${activeTab === id ? 'bg-white text-[#0F2C59]' : 'text-white/85 hover:bg-white/10'}`}>
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
        </nav>
      </header>

      <div className="hidden print:block">
        <h1>รายงานผลระบบนิเทศภายในอัจฉริยะ</h1>
        <p>ปีการศึกษา {academicYear} ภาคเรียนที่ {semester} · {currentUser.full_name}</p>
        <table className="w-full border-collapse text-sm">
          <thead><tr>{['ผู้รับการนิเทศ', 'ประเภทผู้ประเมิน', 'คะแนน', 'ร้อยละ', 'วันที่'].map((head) => <th key={head} className="border p-2 text-left">{head}</th>)}</tr></thead>
          <tbody>{reportRows.map((item) => <tr key={item.id}><td className="border p-2">{item.teacher_name}</td><td className="border p-2">{item.evaluator_type}</td><td className="border p-2">{item.total_score}/{item.max_score}</td><td className="border p-2">{item.percentage}%</td><td className="border p-2">{formatDate(item.created_at)}</td></tr>)}</tbody>
        </table>
      </div>

      {activeTab === 'dashboard' && (
        <section className="space-y-5 print:hidden">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <KpiCard icon={CalendarDays} label="รายการนัดนิเทศ" value={dashboard.total_bookings} detail="ตามภาคเรียนที่เลือก" />
            <KpiCard icon={Clock3} label="รออนุมัติ" value={dashboard.pending_bookings} detail="คำขอที่ต้องพิจารณา" />
            <KpiCard icon={ClipboardCheck} label="ผลประเมินที่ส่งแล้ว" value={dashboard.completed_evaluations} detail="แบบประเมินสมบูรณ์" />
            <KpiCard icon={Activity} label="คะแนนเฉลี่ย" value={`${dashboard.average_percentage}%`} detail="จากผลประเมินที่ส่งแล้ว" />
          </div>
          <div className="grid xl:grid-cols-3 gap-4">
            <Panel title="ความคืบหน้าการนิเทศ" className="xl:col-span-1">
              <div className="flex items-center gap-5 py-3">
                <div className="w-32 h-32 rounded-full grid place-items-center shrink-0" style={{ background: `conic-gradient(#059669 ${supervisionProgress}%, #e2e8f0 0)` }}>
                  <div className="w-24 h-24 bg-white rounded-full grid place-items-center"><div className="text-center"><b className="text-2xl text-slate-800">{supervisionProgress}%</b><div className="text-[10px] text-slate-500">นัดที่เสร็จสิ้น</div></div></div>
                </div>
                <div className="space-y-2 text-xs">{dashboard.status_counts.map((item) => <div key={item.status} className="flex gap-2 items-center"><span className={`w-2 h-2 rounded-full ${item.status === 'APPROVED' || item.status === 'COMPLETED' ? 'bg-emerald-500' : item.status === 'REJECTED' || item.status === 'CANCELLED' ? 'bg-rose-500' : 'bg-amber-500'}`} /><span className="text-slate-600">{statusLabel(item.status)}</span><b className="text-slate-800">{item.count}</b></div>)}</div>
              </div>
            </Panel>
            <Panel title="เปรียบเทียบภาคเรียน" className="xl:col-span-1">
              <div className="space-y-4 py-2">{dashboard.semester_counts.map((item) => <div key={item.semester}><div className="flex justify-between text-xs mb-1"><span>ภาคเรียน {item.semester} · {item.count} ผลประเมิน</span><b>{item.average_percentage}%</b></div><div className="h-3 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 rounded-full" style={{ width: `${Math.min(100, item.average_percentage)}%` }} /></div></div>)}</div>
            </Panel>
            <Panel title="ปฏิทินนิเทศประจำเดือน" className="xl:col-span-1">
              <div className="grid grid-cols-7 gap-1 text-center text-[10px]">{['อา','จ','อ','พ','พฤ','ศ','ส'].map((day) => <b key={day} className="text-slate-400 py-1">{day}</b>)}{Array.from({ length: new Date().getDay() }, (_, i) => <span key={`empty-${i}`} />)}{dashboard.calendar.map((day) => <div key={day.date} title={`${day.count} นัด`} className={`rounded-lg py-1.5 ${day.count ? 'bg-emerald-100 text-emerald-800 font-black' : 'text-slate-600'}`}>{Number(day.date.slice(-2))}{day.count > 0 && <span className="block text-[8px]">{day.count} นัด</span>}</div>)}</div>
            </Panel>
          </div>
          <Panel title="รายการล่าสุดและนัดที่กำลังจะถึง">
            <div className="grid lg:grid-cols-2 gap-6">
              <div><h3 className="text-xs font-black text-slate-700 mb-2">นัดหมายใกล้ถึง</h3>{dashboard.upcoming.length ? dashboard.upcoming.slice(0, 5).map((booking) => <div key={booking.id} className="py-2.5 border-b border-slate-100 flex justify-between gap-3 text-xs"><div><b>{booking.teacher_name}</b><div className="text-slate-500 mt-1">{formatDateTime(booking.starts_at)} · {booking.evaluator_name}</div></div><StatusBadge status={booking.status} /></div>) : <EmptyState text="ยังไม่มีนัดหมายที่กำลังจะถึง" />}</div>
              <div><h3 className="text-xs font-black text-slate-700 mb-2">ผลประเมินล่าสุด</h3>{dashboard.latest_evaluations.length ? dashboard.latest_evaluations.slice(0, 5).map((item) => <div key={item.id} className="py-2.5 border-b border-slate-100 flex justify-between gap-3 text-xs"><div><b>{item.teacher_name}</b><div className="text-slate-500 mt-1">{item.evaluator_type} · {formatDate(item.created_at)}</div></div><strong className="text-emerald-700">{item.percentage}%</strong></div>) : <EmptyState text="ยังไม่มีผลประเมิน" />}</div>
            </div>
          </Panel>
          <div className="flex flex-wrap gap-2"><QuickAction label="สร้างนัดนิเทศ" icon={Plus} onClick={() => setActiveTab('schedule')} /><QuickAction label="บันทึกการประเมิน" icon={ClipboardCheck} onClick={() => setActiveTab('evaluation')} /><QuickAction label="ดูรายงาน" icon={FileText} onClick={() => setActiveTab('reports')} /></div>
        </section>
      )}

      {activeTab === 'schedule' && (
        <section className="grid xl:grid-cols-[380px_1fr] gap-4 print:hidden">
          {isStaff && <Panel title="สร้างคำขอนัดนิเทศ">
            <form onSubmit={submitBooking} className="space-y-3">
              {isAdmin && <Field label="ครูผู้รับการนิเทศ"><select value={bookingTeacher} onChange={(e) => setBookingTeacher(e.target.value)} className="input"><PeopleOptions people={people} /></select></Field>}
              <Field label="ผู้นิเทศ"><select required value={bookingEvaluator} onChange={(e) => setBookingEvaluator(e.target.value)} className="input"><option value="">เลือกผู้นิเทศ</option>{evaluators.map((p) => <option key={p.id} value={p.id}>{p.full_name} · {p.role_code}</option>)}</select></Field>
              <div className="grid grid-cols-2 gap-2"><Field label="เริ่ม"><input required type="datetime-local" value={bookingStart} onChange={(e) => setBookingStart(e.target.value)} className="input" /></Field><Field label="สิ้นสุด"><input required type="datetime-local" value={bookingEnd} onChange={(e) => setBookingEnd(e.target.value)} className="input" /></Field></div>
              <Field label="รูปแบบ"><select value={bookingMode} onChange={(e) => setBookingMode(e.target.value as 'ONSITE' | 'ONLINE')} className="input"><option value="ONSITE">นิเทศ ณ สถานที่</option><option value="ONLINE">นิเทศออนไลน์</option></select></Field>
              <Field label={bookingMode === 'ONSITE' ? 'สถานที่' : 'ลิงก์ประชุม'}><input value={bookingLocation} onChange={(e) => setBookingLocation(e.target.value)} className="input" placeholder={bookingMode === 'ONSITE' ? 'ห้อง/อาคาร' : 'วางลิงก์ประชุม'} /></Field>
              <Field label="วัตถุประสงค์"><textarea value={bookingPurpose} onChange={(e) => setBookingPurpose(e.target.value)} className="input min-h-20" /></Field>
              <button disabled={busy} className="primary-button w-full"><CalendarDays className="w-4 h-4" />ส่งคำขอ</button>
              <p className="text-[11px] leading-relaxed text-slate-500">ระบบป้องกันเวลาซ้อนกันทั้งครูและผู้นิเทศในระดับฐานข้อมูล รายการรออนุมัติจะกันช่วงเวลาไว้</p>
            </form>
          </Panel>}
          <Panel title="แผนและปฏิทินการนิเทศ">
            {notifications.some((item) => !item.read_at) && <div className="mb-3 space-y-2">{notifications.filter((item) => !item.read_at).slice(0, 4).map((notification) => <div key={notification.id} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center justify-between gap-2"><span>{notification.message}</span><button type="button" onClick={async () => { try { await post(`notifications/${notification.id}/read`, {}); await loadData(); } catch { onShowToast('ทำเครื่องหมายแจ้งเตือนไม่สำเร็จ', 'error'); } }} className="font-bold underline shrink-0">รับทราบ</button></div>)}</div>}
            <div className="space-y-2">{bookings.length ? bookings.map((booking) => <div key={booking.id} className="rounded-xl border border-slate-100 p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex gap-3"><div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 grid place-items-center"><CalendarDays className="w-5 h-5" /></div><div><div className="text-sm font-bold text-slate-800">{booking.teacher_name} <span className="text-slate-400 font-normal">กับ</span> {booking.evaluator_name}</div><div className="text-xs text-slate-500 mt-1">{formatDateTime(booking.starts_at)}–{new Date(booking.ends_at).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'})} · {booking.mode === 'ONLINE' ? 'ออนไลน์' : booking.location || 'สถานที่ยังไม่ระบุ'}</div>{booking.mode === 'ONLINE' && safeHttpsUrl(booking.meeting_url) && <a href={safeHttpsUrl(booking.meeting_url)!} target="_blank" rel="noreferrer" className="text-xs text-sky-700 underline mt-1 inline-block">เข้าร่วมประชุม</a>}<div className="text-xs text-slate-500 mt-1">{booking.purpose || 'ไม่มีรายละเอียด'}</div></div></div>
              <div className="flex items-center gap-2"><StatusBadge status={booking.status} />{booking.status === 'PENDING' && (isAdmin || booking.evaluator_id === currentUser.id) && <><button type="button" onClick={() => void changeBookingStatus(booking, 'APPROVED')} className="small-good">อนุมัติ</button><button type="button" onClick={() => void changeBookingStatus(booking, 'REJECTED')} className="small-bad">ปฏิเสธ</button></>}{['PENDING','APPROVED'].includes(booking.status) && (isAdmin || booking.teacher_id === currentUser.id || booking.booked_by === currentUser.id) && <button type="button" onClick={() => void changeBookingStatus(booking, 'CANCELLED')} className="text-xs text-slate-500 hover:text-rose-600">ยกเลิก</button>}</div>
            </div>) : <EmptyState text="ยังไม่มีนัดนิเทศในระบบ" />}</div>
          </Panel>
        </section>
      )}

      {activeTab === 'evaluation' && (
        <section className="grid xl:grid-cols-[1fr_360px] gap-4 print:hidden">
          <Panel title="แบบบันทึกการนิเทศ · 7 ด้าน">
            {criteria.length !== 7 ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">ยังไม่มีเกณฑ์ประเมินครบ 7 ด้าน กรุณาให้ผู้ดูแลระบบกำหนดชื่อและช่วงคะแนนในแท็บ “ตั้งค่า” ก่อนเริ่มประเมิน</div> : (
              <form onSubmit={submitEvaluation} className="space-y-4">
                <div className="grid md:grid-cols-3 gap-3">
                  <Field label="ประเภทผู้ประเมิน"><select value={evaluationType} onChange={(e) => setEvaluationType(e.target.value as SupervisionEvaluatorType)} className="input">{isStudent && <option value="CLIENT_STUDENT">ผู้เรียน / Client Student</option>}{!isStudent && <><option value="SELF">ประเมินตนเอง</option><option value="PEER">เพื่อนร่วมงาน</option><option value="SUPERVISOR">ผู้นิเทศ</option></>}</select></Field>
                  {evaluationType !== 'SELF' && <Field label="ผู้รับการประเมิน"><select value={evaluationTeacher} onChange={(e) => setEvaluationTeacher(e.target.value)} className="input"><PeopleOptions people={filteredPeople.filter((person) => person.id !== currentUser.id || isStudent)} /></select></Field>}
                  <div className="rounded-xl bg-slate-50 p-3 text-xs"><div className="text-slate-500">คะแนนรวมอัตโนมัติ</div><b className="text-lg text-slate-900">{evaluationTotal} / {evaluationMaximum}</b><span className="ml-2 text-emerald-700 font-bold">{evaluationPercent}%</span></div>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full min-w-[700px] text-xs"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3 text-left">เกณฑ์</th><th className="p-3">มีหลักฐาน/ปฏิบัติ</th><th className="p-3">คะแนน</th><th className="p-3 text-left">บันทึก</th></tr></thead>
                    <tbody>{criteria.map((criterion) => <tr key={criterion.id} className="border-t border-slate-100"><td className="p-3"><b>{criterion.sort_order}. {criterion.name}</b><div className="text-slate-400 mt-1">{criterion.description || `ช่วงคะแนน ${criterion.score_min}–${criterion.score_max}`}</div></td><td className="p-3 text-center"><input type="checkbox" checked={Boolean(evaluationScores[criterion.id]?.has_evidence)} onChange={(e) => setEvaluationScores((old) => ({ ...old, [criterion.id]: { ...old[criterion.id], has_evidence: e.target.checked, score: e.target.checked ? Math.max(criterion.score_min, old[criterion.id]?.score || 0) : 0 } }))} /></td><td className="p-3 text-center"><select disabled={!evaluationScores[criterion.id]?.has_evidence} value={evaluationScores[criterion.id]?.score || 0} onChange={(e) => setEvaluationScores((old) => ({ ...old, [criterion.id]: { ...old[criterion.id], score: Number(e.target.value) } }))} className="input w-20 mx-auto">{Array.from({ length: criterion.score_max - criterion.score_min + 1 }, (_, idx) => criterion.score_min + idx).map((score) => <option key={score} value={score}>{score}</option>)}{criterion.score_min > 0 && <option value={0}>0 · ไม่มีหลักฐาน</option>}</select></td><td className="p-3"><input value={evaluationScores[criterion.id]?.note || ''} onChange={(e) => setEvaluationScores((old) => ({ ...old, [criterion.id]: { ...old[criterion.id], note: e.target.value } }))} className="input" placeholder="หลักฐาน / ข้อสังเกต" /></td></tr>)}</tbody>
                  </table>
                </div>
                <div className="grid md:grid-cols-2 gap-3"><Field label="จุดเด่น"><textarea value={strengths} onChange={(e) => setStrengths(e.target.value)} className="input min-h-24" /></Field><Field label="แนวทางพัฒนา"><textarea value={improvementPlan} onChange={(e) => setImprovementPlan(e.target.value)} className="input min-h-24" /></Field></div>
                <button disabled={busy} className="primary-button"><Save className="w-4 h-4" />ส่งผลประเมิน</button>
              </form>
            )}
          </Panel>
          <Panel title="ผลประเมินล่าสุด"><div className="space-y-2">{evaluations.slice(0, 8).map((item) => <div key={item.id} className="rounded-xl bg-slate-50 p-3"><div className="flex justify-between text-xs"><b>{item.teacher_name}</b><b className="text-emerald-700">{item.percentage}%</b></div><div className="mt-1 text-[11px] text-slate-500">{item.evaluator_type} · {item.total_score}/{item.max_score} · {statusLabel(item.status)}</div></div>)}{!evaluations.length && <EmptyState text="ไม่มีผลประเมิน" />}</div></Panel>
        </section>
      )}

      {activeTab === 'followups' && (
        <section className="grid xl:grid-cols-[400px_1fr] gap-4 print:hidden">
          {isStaff && <Panel title="สร้างแผนติดตามผล">
            <form className="space-y-3" onSubmit={submitFollowUp}>
              <Field label="ผลประเมิน"><select required value={followUpEvaluation} onChange={(e) => setFollowUpEvaluation(e.target.value)} className="input"><option value="">เลือกผลประเมิน</option>{eligibleEvaluations.filter((item) => item.status !== 'DRAFT').map((item) => <option key={item.id} value={item.id}>{item.teacher_name} · {item.percentage}% · {formatDate(item.created_at)}</option>)}</select></Field>
              <Field label="ผู้รับผิดชอบ"><select value={followUpAssignee} onChange={(e) => setFollowUpAssignee(e.target.value)} className="input"><PeopleOptions people={people} /></select></Field>
              <Field label="รายละเอียด"><textarea required value={followUpDescription} onChange={(e) => setFollowUpDescription(e.target.value)} className="input min-h-24" /></Field>
              <Field label="กำหนดติดตาม"><input type="date" value={followUpDueDate} onChange={(e) => setFollowUpDueDate(e.target.value)} className="input" /></Field>
              <button disabled={busy} className="primary-button w-full"><Plus className="w-4 h-4" />เพิ่มแผน</button>
            </form>
          </Panel>}
          <Panel title="รายการติดตามผล">
            <div className="space-y-2">{followUps.map((item) => <div key={item.id} className="rounded-xl border border-slate-100 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><div className="text-sm font-bold">{item.description}</div><div className="text-xs text-slate-500 mt-1">ผู้รับผิดชอบ {item.assigned_name} · ครบกำหนด {formatDate(item.due_date)}</div>{item.completion_note && <div className="text-xs text-slate-600 mt-1">{item.completion_note}</div>}</div><div className="flex items-center gap-2"><StatusBadge status={item.status} />{item.assigned_to === currentUser.id || isAdmin ? <select aria-label="สถานะติดตาม" value={item.status} onChange={(e) => void submitFollowUpStatus(item, e.target.value as 'OPEN'|'IN_PROGRESS'|'DONE')} className="input w-36"><option value="OPEN">รอดำเนินการ</option><option value="IN_PROGRESS">กำลังทำ</option><option value="DONE">เสร็จสิ้น</option></select> : null}</div></div>)}{!followUps.length && <EmptyState text="ยังไม่มีแผนติดตามผล" />}</div>
          </Panel>
        </section>
      )}

      {activeTab === 'analytics' && (
        <section className="space-y-4 print:hidden">
          <Panel title="ตัวกรองผลวิเคราะห์">
            <div className="flex flex-wrap gap-3 items-end">
              {isAdmin && <Field label="ครูผู้รับการนิเทศ"><select value={analyticsTeacher} onChange={(e) => setAnalyticsTeacher(e.target.value)} className="input min-w-56"><option value="">ทุกคน</option><PeopleOptions people={people.filter((person) => STAFF_ROLES.includes(person.role_code))} /></select></Field>}
              <div className="text-xs text-slate-500 pb-2">ปีการศึกษา {academicYear} · ภาคเรียน {semester}</div>
              <button type="button" onClick={exportWorkbook} className="secondary-button ml-auto"><Download className="w-4 h-4" />ส่งออก XLSX</button>
              <button type="button" onClick={exportCsv} className="secondary-button"><Download className="w-4 h-4" />ส่งออก CSV</button>
            </div>
          </Panel>
          <div className="grid md:grid-cols-4 gap-3">
            <KpiCard icon={ClipboardCheck} label="ผลประเมิน" value={filteredEvaluations.length} detail="ตามตัวกรอง" />
            <KpiCard icon={Activity} label="คะแนนเฉลี่ย" value={`${average(filteredEvaluations)}%`} detail="ร้อยละ" />
            <KpiCard icon={Users} label="ผู้ประเมิน" value={new Set(filteredEvaluations.map((item) => item.evaluator_id)).size} detail="จำนวนบัญชี" />
            <KpiCard icon={CheckCircle2} label="แผนติดตามค้าง" value={followUps.filter((item) => item.status !== 'DONE').length} detail="ยังไม่เสร็จสิ้น" />
          </div>
          <div className="grid lg:grid-cols-2 gap-4">
            <BarPanel title="คะแนนเฉลี่ยรายด้าน" rows={criteria.map((criterion) => {
              const items = filteredEvaluations.flatMap((evaluation) => evaluation.scores.filter((score) => score.criterion_id === criterion.id));
              const avg = items.length ? Math.round((items.reduce((sum, score) => sum + score.score, 0) / items.length / criterion.score_max) * 100) : 0;
              return { label: criterion.name, value: avg, suffix: '%' };
            })} />
            <BarPanel title="ผลประเมินแยกตามประเภท" rows={['SUPERVISOR','PEER','CLIENT_STUDENT','SELF'].map((type) => ({ label: type, value: filteredEvaluations.filter((item) => item.evaluator_type === type).length, suffix: '' }))} />
            <BarPanel title="คะแนนเฉลี่ยตามผลลัพธ์" rows={['0–49','50–69','70–84','85–100'].map((range, index) => ({ label: range, value: filteredEvaluations.filter((item) => index === 0 ? Number(item.percentage) < 50 : index === 1 ? Number(item.percentage) >= 50 && Number(item.percentage) < 70 : index === 2 ? Number(item.percentage) >= 70 && Number(item.percentage) < 85 : Number(item.percentage) >= 85).length, suffix: ' ผล' }))} />
            <BarPanel title="ความคืบหน้าแผนติดตาม" rows={['OPEN','IN_PROGRESS','DONE'].map((status) => ({ label: statusLabel(status), value: followUps.filter((item) => item.status === status).length, suffix: ' แผน' }))} />
          </div>
        </section>
      )}

      {activeTab === 'reports' && (
        <section className="grid xl:grid-cols-[400px_1fr] gap-4 print:hidden">
          <Panel title="พิมพ์และจัดเก็บรายงาน PDF">
            <div className="space-y-3">
              <Field label="ขอบเขตรายงาน"><select value={reportType} onChange={(e) => setReportType(e.target.value as 'INDIVIDUAL'|'INSTITUTION')} className="input"><option value="INDIVIDUAL">รายบุคคล</option>{isAdmin && <option value="INSTITUTION">ระดับสถานศึกษา</option>}</select></Field>
              {reportType === 'INDIVIDUAL' && <Field label="ครู"><select value={reportTeacher} onChange={(e) => setReportTeacher(e.target.value)} className="input"><PeopleOptions people={people.filter((person) => isAdmin || person.id === currentUser.id)} /></select></Field>}
              <div className={`rounded-xl p-3 text-xs ${drive.configured ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{drive.configured ? 'Google Drive พร้อมรับไฟล์ ผ่าน Shared Drive ขององค์กร' : 'Google Drive ยังไม่ตั้งค่า จึงยังอัปโหลด/ดาวน์โหลด PDF ไม่ได้'}</div>
              {!drive.configured && <div className="text-[11px] leading-relaxed text-slate-500">ผู้ดูแลต้องตั้งค่า <code>GOOGLE_SERVICE_ACCOUNT_EMAIL</code>, <code>GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY</code> และ <code>GOOGLE_DRIVE_SUPERVISION_FOLDER_ID</code> ใน secret manager ของ deployment แล้วให้ service account เป็น Contributor ของ Shared Drive</div>}
              <button type="button" onClick={printReport} className="secondary-button w-full"><Printer className="w-4 h-4" />พิมพ์ / บันทึกเป็น PDF</button>
              <p className="text-[11px] text-slate-500">เลือก “Save as PDF” ในหน้าต่างพิมพ์ จากนั้นเลือกไฟล์ PDF ที่สร้างเพื่อจัดเก็บในโฟลเดอร์ Drive ขององค์กร</p>
              <input ref={fileInput} className="hidden" type="file" accept="application/pdf,.pdf" onChange={(e) => void uploadReportPdf(e.target.files?.[0])} />
              <button type="button" disabled={!drive.configured || busy} onClick={() => fileInput.current?.click()} className="primary-button w-full"><Download className="w-4 h-4" />เลือก PDF เพื่ออัปโหลด</button>
              <button type="button" onClick={exportWorkbook} className="secondary-button w-full"><Download className="w-4 h-4" />ส่งออกผลวิเคราะห์ XLSX</button>
              <button type="button" onClick={exportCsv} className="secondary-button w-full"><Download className="w-4 h-4" />ส่งออกผลวิเคราะห์ CSV</button>
            </div>
          </Panel>
          <Panel title="รายงาน PDF ที่จัดเก็บใน Drive">
            <div className="space-y-2">{reports.map((report) => <div key={report.id} className="rounded-xl border border-slate-100 p-3 flex flex-wrap items-center justify-between gap-3"><div><b className="text-sm">{report.report_type === 'INSTITUTION' ? 'รายงานระดับสถานศึกษา' : report.teacher_name || 'รายงานรายบุคคล'}</b><div className="text-xs text-slate-500 mt-1">ปี {report.academic_year} ภาคเรียน {report.semester} · บันทึก {formatDate(report.created_at)}</div></div><button type="button" onClick={() => void downloadReport(report)} className="small-good"><Download className="w-3.5 h-3.5" />เปิด PDF</button></div>)}{!reports.length && <EmptyState text="ยังไม่มี PDF จัดเก็บใน Drive" />}</div>
          </Panel>
        </section>
      )}

      {activeTab === 'settings' && isAdmin && (
        <section className="space-y-4 print:hidden">
          <Panel title="ตั้งค่าระบบ / One Click Setup">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-600 max-w-3xl">ตรวจความพร้อมฐานข้อมูล, Shared Drive และ API แบบอ่านอย่างเดียว การตรวจนี้ไม่เขียน secrets และไม่รัน migration</p>
              <button type="button" disabled={checkingReadiness} onClick={() => void checkReadiness()} className="primary-button shrink-0">
                <RefreshCw className={`w-4 h-4 ${checkingReadiness ? 'animate-spin' : ''}`} />{checkingReadiness ? 'กำลังตรวจ...' : 'ตรวจสอบความพร้อม'}
              </button>
            </div>
            {readiness && (
              <div className="mt-4 space-y-3">
                <div className={`rounded-xl px-3 py-2 text-xs font-bold ${readiness.ready ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
                  {readiness.ready ? 'ระบบพร้อมใช้งาน' : 'ยังมีขั้นตอนที่ต้องดำเนินการ'} · ตรวจล่าสุด {formatDateTime(readiness.checked_at)}
                </div>
                <div className="grid lg:grid-cols-3 gap-3">
                  {readiness.checks.map((check) => (
                    <div key={check.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <b className="text-xs text-slate-800">{check.label}</b>
                        <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${readinessStatusClass(check.status)}`}>{readinessStatusLabel(check.status)}</span>
                      </div>
                      <p className="mt-2 text-xs text-slate-600">{check.message}</p>
                      {!!check.missingItems?.length && <p className="mt-2 break-words text-[11px] text-slate-500">ขาด: {check.missingItems.join(', ')}</p>}
                      {!!check.action && <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{check.action}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>
          <div className="grid xl:grid-cols-[1fr_360px] gap-4">
          <Panel title="ตั้งค่าเกณฑ์ประเมินก่อนเริ่มใช้งาน">
            <p className="text-xs text-slate-500 mb-4">กำหนดชื่อ คำอธิบาย และช่วงคะแนน 0–3 ของทั้ง 7 ด้านก่อนบันทึกผลประเมิน</p>
            <form onSubmit={saveCriteria} className="space-y-3">
              {criteriaDraft.map((criterion, index) => <div key={criterion.domain_key} className="grid md:grid-cols-[1fr_1.2fr_120px] gap-2 rounded-xl border border-slate-100 p-3">
                <Field label={`ด้านที่ ${index + 1}`}><input required maxLength={160} value={criterion.name} onChange={(e) => updateCriteriaDraft(index, { name: e.target.value, sort_order: index + 1 })} className="input" /></Field>
                <Field label="คำอธิบาย"><input value={criterion.description} onChange={(e) => updateCriteriaDraft(index, { description: e.target.value })} className="input" /></Field>
                <Field label="ช่วงคะแนน"><select value={criterion.score_max} onChange={(e) => updateCriteriaDraft(index, { score_min: 0, score_max: Number(e.target.value), sort_order: index + 1 })} className="input"><option value={1}>0–1</option><option value={2}>0–2</option><option value={3}>0–3</option></select></Field>
              </div>)}
              <button disabled={busy || criteriaDraft.length !== 7} className="primary-button"><Save className="w-4 h-4" />บันทึกเกณฑ์ทั้ง 7 ด้าน</button>
            </form>
          </Panel>
          <Panel title="การจัดการรายชื่อผู้ใช้">
            <p className="text-sm text-slate-600">ผู้เข้าร่วมระบบนิเทศเลือกจากบัญชีและบทบาทที่มีอยู่ในระบบผู้ใช้เดิม ไม่มีการสร้างบัญชีซ้ำ</p>
            <div className="mt-3 space-y-2">{people.filter((person) => STAFF_ROLES.includes(person.role_code)).slice(0, 12).map((person) => <div key={person.id} className="flex justify-between text-xs border-b border-slate-100 py-2"><span>{person.full_name}</span><b className="text-slate-500">{person.role_code}</b></div>)}</div>
          </Panel>
          </div>
        </section>
      )}
      <style>{`
        .input{width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:9px 10px;font-size:12px;background:white;color:#0f172a}
        .primary-button,.secondary-button,.small-good,.small-bad{display:inline-flex;align-items:center;justify-content:center;gap:7px;border-radius:11px;font-size:12px;font-weight:800;padding:9px 13px;transition:.15s}
        .primary-button{background:#0f2c59;color:white}.primary-button:hover{background:#174578}.primary-button:disabled{opacity:.5}
        .secondary-button{background:white;border:1px solid #cbd5e1;color:#334155}.secondary-button:hover{background:#f8fafc}
        .small-good{background:#ecfdf5;color:#047857}.small-bad{background:#fff1f2;color:#be123c}
        @media print{body *{visibility:hidden!important}.print\\:block,.print\\:block *{visibility:visible!important}.print\\:block{display:block!important;position:absolute;inset:0;padding:24px}.print\\:hidden{display:none!important}}
      `}</style>
    </div>
  );
};

function average(items: SupervisionEvaluation[]) {
  return items.length ? Math.round(items.reduce((sum, item) => sum + Number(item.percentage), 0) / items.length) : 0;
}

function KpiCard({ icon: Icon, label, value, detail }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode; detail: string }) {
  return <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><div className="flex justify-between"><div className="text-xs text-slate-500">{label}</div><Icon className="w-4 h-4 text-sky-700" /></div><div className="text-2xl font-black text-slate-900 mt-2">{value}</div><div className="text-[10px] text-slate-400 mt-1">{detail}</div></div>;
}

function Panel({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-100 bg-white p-4 sm:p-5 shadow-sm ${className}`}><h2 className="font-black text-sm text-slate-800 mb-4">{title}</h2>{children}</div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-bold text-slate-600 space-y-1.5"><span>{label}</span>{children}</label>;
}

function PeopleOptions({ people }: { people: Person[] }) {
  return <>{people.map((person) => <option key={person.id} value={person.id}>{person.full_name} · {person.role_code}</option>)}</>;
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-black ${statusClass(status)}`}>{statusLabel(status)}</span>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-xl bg-slate-50 px-4 py-7 text-center text-xs text-slate-400">{text}</div>;
}

function QuickAction({ label, icon: Icon, onClick }: { label: string; icon: React.ComponentType<{ className?: string }>; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="rounded-xl bg-white border border-slate-200 px-4 py-3 text-xs font-bold text-slate-700 flex items-center gap-2 hover:border-sky-400"><Icon className="w-4 h-4 text-sky-700" />{label}<ChevronRight className="w-3 h-3" /></button>;
}

function BarPanel({ title, rows }: { title: string; rows: Array<{ label: string; value: number; suffix: string }> }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return <Panel title={title}><div className="space-y-3">{rows.map((row) => <div key={row.label}><div className="flex justify-between gap-3 text-xs mb-1"><span className="text-slate-600 truncate">{row.label}</span><b className="text-slate-800 shrink-0">{row.value}{row.suffix}</b></div><div className="h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500" style={{ width: `${Math.max(3, (row.value / max) * 100)}%` }} /></div></div>)}</div></Panel>;
}
