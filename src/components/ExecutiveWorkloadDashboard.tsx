import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  SlidersHorizontal,
  Search,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Plus,
  X,
  BarChart3,
  Clock,
  Briefcase,
  FolderKanban,
  Send,
  FileText,
  UserPlus,
  RefreshCw,
  ShieldAlert,
  Eye,
} from 'lucide-react';
import { AUTH_TOKEN_STORAGE_KEY } from '../main.tsx';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import type {
  StaffClassificationType,
  PositionCriterionKey,
  WorkloadStatusType,
  PositionTeachingCriterion,
  ComputedStaffWorkloadRow,
  ExecutiveTaskAssignment,
  DepartmentBalanceSummary,
} from '../routes/executiveWorkloadRoutes.ts';

interface ExecutiveWorkloadDashboardProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type ClassificationTab = 'ALL' | StaffClassificationType;
type StatusFilter = 'ALL' | WorkloadStatusType;

interface WorkloadSummaryPayload {
  total_staff: number;
  ready_count: number;
  optimal_count: number;
  overloaded_count: number;
  avg_utilization_percent: number;
  by_classification: Array<{
    classification: StaffClassificationType;
    count: number;
    ready_count: number;
    optimal_count: number;
    overloaded_count: number;
    avg_teaching_hours: number;
    avg_total_hours: number;
  }>;
}

const CLASSIFICATION_TABS: Array<{ id: ClassificationTab; label: string }> = [
  { id: 'ALL', label: 'ภาพรวมทั้งหมด' },
  { id: 'ข้าราชการครู', label: 'ข้าราชการครู' },
  { id: 'ข้าราชการ อบจ.', label: 'ข้าราชการ อบจ.' },
  { id: 'พนักงานจ้างตามภารกิจ', label: 'พนักงานจ้างตามภารกิจ' },
  { id: 'พนักงานจ้างเหมาบริการ', label: 'พนักงานจ้างเหมาบริการ' },
];

const DEPARTMENT_LIST = [
  'กลุ่มงานวิชาการ',
  'กลุ่มงานแผนงานและความร่วมมือ',
  'กลุ่มงานบริหารทรัพยากร',
  'กลุ่มงานพัฒนานักเรียน นักศึกษา',
  'กลุ่มงานอำนวยการ',
];

function getAuthHeaders(): Record<string, string> {
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export const ExecutiveWorkloadDashboard: React.FC<ExecutiveWorkloadDashboardProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [criteria, setCriteria] = useState<PositionTeachingCriterion[]>([]);
  const [staffRows, setStaffRows] = useState<ComputedStaffWorkloadRow[]>([]);
  const [assignments, setAssignments] = useState<ExecutiveTaskAssignment[]>([]);
  const [departmentBalance, setDepartmentBalance] = useState<DepartmentBalanceSummary[]>([]);
  const [summary, setSummary] = useState<WorkloadSummaryPayload | null>(null);

  // Filters & Tabs
  const [activeClassTab, setActiveClassTab] = useState<ClassificationTab>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showFormulaInfo, setShowFormulaInfo] = useState<boolean>(false);

  // Modals
  const [isCriteriaModalOpen, setIsCriteriaModalOpen] = useState<boolean>(false);
  const [draftCriteria, setDraftCriteria] = useState<PositionTeachingCriterion[]>([]);

  const [assignModalStaff, setAssignModalStaff] = useState<ComputedStaffWorkloadRow | null>(null);
  const [assignTaskTitle, setAssignTaskTitle] = useState<string>('');
  const [assignTaskType, setAssignTaskType] =
    useState<ExecutiveTaskAssignment['task_type']>('คำสั่งพิเศษ');
  const [assignHoursWeight, setAssignHoursWeight] = useState<number>(3);
  const [assignDueDate, setAssignDueDate] = useState<string>(() =>
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [assignPriority, setAssignPriority] = useState<'ปกติ' | 'เร่งด่วน'>('ปกติ');
  const [assignNote, setAssignNote] = useState<string>('');

  const [detailModalStaff, setDetailModalStaff] = useState<ComputedStaffWorkloadRow | null>(null);

  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState<boolean>(false);
  const [newStaffName, setNewStaffName] = useState<string>('');
  const [newStaffClass, setNewStaffClass] = useState<StaffClassificationType>('ข้าราชการครู');
  const [newStaffPosition, setNewStaffPosition] = useState<string>('');
  const [newStaffCritKey, setNewStaffCritKey] = useState<PositionCriterionKey>('TEACHER');
  const [newStaffDept, setNewStaffDept] = useState<string>('กลุ่มงานวิชาการ');
  const [newStaffTeachHours, setNewStaffTeachHours] = useState<number>(14);
  const [newStaffDutyTitle, setNewStaffDutyTitle] = useState<string>('');
  const [newStaffDutyHours, setNewStaffDutyHours] = useState<number>(2);

  const isAuthorized =
    currentUser.role_code === 'SUPER_ADMIN' || currentUser.role_code === 'DEPUTY_ADMIN';

  const applyServerPayload = useCallback(
    (json: {
      criteria?: PositionTeachingCriterion[];
      staff_rows?: ComputedStaffWorkloadRow[];
      assignments?: ExecutiveTaskAssignment[];
      department_balance?: DepartmentBalanceSummary[];
      summary?: WorkloadSummaryPayload;
    }) => {
      if (Array.isArray(json.criteria)) setCriteria(json.criteria);
      if (Array.isArray(json.staff_rows)) setStaffRows(json.staff_rows);
      if (Array.isArray(json.assignments)) setAssignments(json.assignments);
      if (Array.isArray(json.department_balance)) setDepartmentBalance(json.department_balance);
      if (json.summary) setSummary(json.summary);
    },
    []
  );

  const fetchWorkloadState = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/executive-workload/state', {
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลวิเคราะห์ภาระงานได้');
      }
      applyServerPayload(json);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูล';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, applyServerPayload]);

  useEffect(() => {
    fetchWorkloadState();
  }, [fetchWorkloadState]);

  const filteredStaffRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffRows.filter((row) => {
      if (activeClassTab !== 'ALL' && row.classification !== activeClassTab) {
        return false;
      }
      if (statusFilter !== 'ALL' && row.workload_status !== statusFilter) {
        return false;
      }
      if (departmentFilter !== 'ALL' && row.department_name !== departmentFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          row.full_name,
          row.position_title,
          row.department_name,
          row.classification,
          row.criterion_label,
          ...row.special_duties.map((d) => d.title),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [staffRows, activeClassTab, statusFilter, departmentFilter, searchQuery]);

  const activeScopeStats = useMemo(() => {
    const scope =
      activeClassTab === 'ALL'
        ? staffRows
        : staffRows.filter((r) => r.classification === activeClassTab);
    const total = scope.length;
    const ready = scope.filter((r) => r.workload_status === 'READY_FOR_TASK').length;
    const optimal = scope.filter((r) => r.workload_status === 'OPTIMAL').length;
    const overloaded = scope.filter((r) => r.workload_status === 'OVERLOADED').length;
    const avgUtil = total
      ? Math.round(scope.reduce((acc, r) => acc + r.utilization_percent, 0) / total)
      : 0;
    const avgTeach = total
      ? (scope.reduce((acc, r) => acc + r.actual_teaching_hours, 0) / total).toFixed(1)
      : '0.0';
    return { total, ready, optimal, overloaded, avgUtil, avgTeach };
  }, [staffRows, activeClassTab]);

  const handleOpenCriteriaModal = useCallback(() => {
    setDraftCriteria(criteria.map((c) => ({ ...c })));
    setIsCriteriaModalOpen(true);
  }, [criteria]);

  const handleSaveCriteria = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSaving(true);
      try {
        const res = await fetch('/api/executive-workload/criteria', {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({ criteria: draftCriteria }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'บันทึกเกณฑ์ชั่วโมงสอนไม่สำเร็จ');
        }
        applyServerPayload(json);
        setIsCriteriaModalOpen(false);
        onShowToast?.('อัปเดตเกณฑ์ชั่วโมงสอนมาตรฐานและคำนวณภาระงานใหม่เรียบร้อยแล้ว', 'success');
      } catch (err) {
        onShowToast?.(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก', 'error');
      } finally {
        setSaving(false);
      }
    },
    [draftCriteria, applyServerPayload, onShowToast]
  );

  const handleOpenAssignModal = useCallback((staff: ComputedStaffWorkloadRow) => {
    setAssignModalStaff(staff);
    setAssignTaskTitle('');
    setAssignTaskType('คำสั่งพิเศษ');
    setAssignHoursWeight(3);
    setAssignDueDate(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    setAssignPriority('ปกติ');
    setAssignNote('');
  }, []);

  const handleSubmitAssignment = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!assignModalStaff || !assignTaskTitle.trim()) {
        onShowToast?.('กรุณาระบุชื่องานหรือคำสั่งที่ต้องการมอบหมาย', 'error');
        return;
      }
      setSaving(true);
      try {
        const res = await fetch('/api/executive-workload/assignments', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            staff_id: assignModalStaff.id,
            task_title: assignTaskTitle.trim(),
            task_type: assignTaskType,
            workload_hours_weight: assignHoursWeight,
            due_date: assignDueDate,
            priority: assignPriority,
            instruction_note: assignNote.trim(),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'บันทึกคำสั่งมอบหมายงานไม่สำเร็จ');
        }
        applyServerPayload(json);
        setAssignModalStaff(null);
        onShowToast?.(
          `ออกคำสั่งมอบหมายงานให้ ${assignModalStaff.full_name} พร้อมส่งแจ้งเตือนเรียบร้อยแล้ว`,
          'success'
        );
      } catch (err) {
        onShowToast?.(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก', 'error');
      } finally {
        setSaving(false);
      }
    },
    [
      assignModalStaff,
      assignTaskTitle,
      assignTaskType,
      assignHoursWeight,
      assignDueDate,
      assignPriority,
      assignNote,
      applyServerPayload,
      onShowToast,
    ]
  );

  const handleUpdateAssignmentStatus = useCallback(
    async (assignmentId: string, nextStatus: ExecutiveTaskAssignment['status']) => {
      setSaving(true);
      try {
        const res = await fetch(`/api/executive-workload/assignments/${assignmentId}/status`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify({ status: nextStatus }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'อัปเดตสถานะงานไม่สำเร็จ');
        }
        applyServerPayload(json);
        onShowToast?.(`อัปเดตสถานะคำสั่งเป็น "${nextStatus}" เรียบร้อยแล้ว`, 'success');
      } catch (err) {
        onShowToast?.(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
      } finally {
        setSaving(false);
      }
    },
    [applyServerPayload, onShowToast]
  );

  const handleAddStaff = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newStaffName.trim() || !newStaffPosition.trim()) {
        onShowToast?.('กรุณากรอกชื่อ-สกุล และตำแหน่งหน้าที่ของบุคลากร', 'error');
        return;
      }
      setSaving(true);
      try {
        const res = await fetch('/api/executive-workload/staff', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            full_name: newStaffName.trim(),
            classification: newStaffClass,
            position_title: newStaffPosition.trim(),
            position_criterion_key: newStaffCritKey,
            department_name: newStaffDept,
            base_teaching_hours: newStaffTeachHours,
            special_duty_title: newStaffDutyTitle.trim(),
            special_duty_hours: newStaffDutyHours,
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'เพิ่มข้อมูลบุคลากรไม่สำเร็จ');
        }
        applyServerPayload(json);
        setIsAddStaffModalOpen(false);
        setNewStaffName('');
        setNewStaffPosition('');
        setNewStaffDutyTitle('');
        onShowToast?.('เพิ่มข้อมูลบุคลากรเข้าสู่ระบบวิเคราะห์ภาระงานเรียบร้อยแล้ว', 'success');
      } catch (err) {
        onShowToast?.(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
      } finally {
        setSaving(false);
      }
    },
    [
      newStaffName,
      newStaffClass,
      newStaffPosition,
      newStaffCritKey,
      newStaffDept,
      newStaffTeachHours,
      newStaffDutyTitle,
      newStaffDutyHours,
      applyServerPayload,
      onShowToast,
    ]
  );

  // Guard: Director & Admin only
  if (!isAuthorized) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-8 text-center max-w-xl mx-auto mt-8">
        <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">
          สงวนสิทธิ์เฉพาะผู้อำนวยการและแอดมิน
        </h2>
        <p className="text-sm text-slate-600 mt-1.5">
          โมดูลวิเคราะห์ภาระงานและมอบหมายงานผู้บริหารเปิดให้เข้าถึงเฉพาะบัญชีระดับผู้อำนวยการสถานศึกษาและผู้ดูแลระบบเท่านั้น
        </p>
      </div>
    );
  }

  const firstReadyStaffId =
    filteredStaffRows.find((r) => r.workload_status === 'READY_FOR_TASK')?.id || null;

  return (
    <div className="space-y-6 pb-8">
      {/* Top Executive Header Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500 flex flex-wrap items-center gap-2">
              <span>ผู้บริหารสถานศึกษา &amp; แอดมิน</span>
              <span aria-hidden="true">/</span>
              <span className="text-sky-700 font-bold">วิเคราะห์ภาระงาน 4 ประเภทบุคลากร</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-1">
              วิเคราะห์ภาระงานและมอบหมายงาน (Executive Workload)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              วิเคราะห์ชั่วโมงสอนจริงจากตารางสอนร่วมกับภาระงานตำแหน่งพิเศษและโครงการ เพื่อจัดลำดับและมอบหมายงานอย่างเป็นธรรม
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowFormulaInfo((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Clock className="w-4 h-4 text-sky-600" />
              สูตรคำนวณภาระงาน
            </button>

            <button
              type="button"
              onClick={handleOpenCriteriaModal}
              data-guide-step="2"
              data-guide-text="คลิกเพื่อตั้งค่าเกณฑ์ชั่วโมงสอนมาตรฐานแยกตามตำแหน่ง เช่น หัวหน้ากลุ่มงาน 6-8 ชม. หรือครูผู้สอน 18-20 ชม./สัปดาห์"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-sky-700" />
              ตั้งค่าเกณฑ์ชั่วโมงสอนมาตรฐาน
            </button>

            <button
              type="button"
              onClick={() => setIsAddStaffModalOpen(true)}
              data-guide-step="5"
              data-guide-text="เพิ่มบุคลากรใหม่พร้อมระบุประเภทบุคลากร 4 กลุ่ม และภาระงานเริ่มต้นเข้าสู่ตารางวิเคราะห์"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              เพิ่มบุคลากร
            </button>
          </div>
        </div>

        {/* Collapsible Smart Workload Formula Explanation */}
        {showFormulaInfo && (
          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-slate-700">
            <div>
              <div className="font-extrabold text-slate-900">1. สูตรภาระงานรวมสุทธิ (ชม./สัปดาห์)</div>
              <p className="mt-1 text-slate-600 leading-relaxed">
                ชั่วโมงสอนจริงจากตารางสอน + ภาระงานพิเศษ (หัวหน้ากลุ่มงาน / หัวหน้างาน / คำสั่งพิเศษ) + (จำนวนโครงการ × 2.5 ชม.) + งานมอบหมายผู้บริหาร
              </p>
            </div>
            <div>
              <div className="font-extrabold text-slate-900">2. เกณฑ์จัดสถานะอัตโนมัติ</div>
              <p className="mt-1 text-slate-600 leading-relaxed">
                <span className="font-bold text-emerald-700">พร้อมรับงานเพิ่ม</span> (&lt;74% ของเกณฑ์) ·{' '}
                <span className="font-bold text-sky-700">เหมาะสม</span> (74%–100%) ·{' '}
                <span className="font-bold text-rose-700">เกินเกณฑ์</span> (&gt;100% หรือสอนเกินเพดานตำแหน่ง)
              </p>
            </div>
            <div>
              <div className="font-extrabold text-slate-900">3. เชื่อมข้อมูลจริงอัตโนมัติ</div>
              <p className="mt-1 text-slate-600 leading-relaxed">
                เชื่อมชั่วโมงสอนจากตารางสอนและจำนวนโครงการจากระบบบริหารจัดการโครงการ หากปรับเกณฑ์ตำแหน่ง ระบบจะคำนวณอันดับใหม่ทันที
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-rose-800 font-semibold">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={fetchWorkloadState}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-800 text-xs font-bold hover:bg-rose-100 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            ลองใหม่
          </button>
        </div>
      )}

      {/* 1. 4 Staff Classification Tabs + Overall View */}
      <div
        className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4"
        data-guide-step="1"
        data-guide-text="สลับแท็บเพื่อวิเคราะห์และเปรียบเทียบภาระงานของบุคลากรทั้ง 4 ประเภท ได้แก่ ข้าราชการครู, ข้าราชการ อบจ., พนักงานจ้างตามภารกิจ และพนักงานจ้างเหมาบริการ"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <span className="text-xs font-bold text-slate-500">
            จำแนกตามประเภทบุคลากร 4 กลุ่ม (Staff Classification)
          </span>
          {summary && (
            <span className="text-xs text-slate-500 tabular-nums">
              บุคลากรในระบบทั้งหมด {summary.total_staff} คน · สมดุลเฉลี่ย {summary.avg_utilization_percent}%
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
          {CLASSIFICATION_TABS.map((tab) => {
            const isActive = activeClassTab === tab.id;
            const clsStat =
              tab.id === 'ALL'
                ? {
                    count: summary?.total_staff ?? staffRows.length,
                    ready_count: summary?.ready_count ?? 0,
                  }
                : summary?.by_classification.find((b) => b.classification === tab.id);

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveClassTab(tab.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs sm:text-sm font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  ({clsStat?.count ?? 0})
                </span>
              </button>
            );
          })}
        </div>

        {/* Single-Elevation KPI Strip (5 Metrics) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-4 pt-4 border-t border-slate-200">
          <div className="px-2 py-1">
            <div className="text-xs font-semibold text-slate-500">บุคลากรในกลุ่มที่เลือก</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {activeScopeStats.total} <span className="text-xs font-semibold text-slate-500">คน</span>
            </div>
          </div>

          <div className="px-2 py-1">
            <div className="text-xs font-semibold text-emerald-700">พร้อมรับงานเพิ่ม</div>
            <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
              {activeScopeStats.ready} <span className="text-xs font-semibold text-slate-500">คน</span>
            </div>
          </div>

          <div className="px-2 py-1">
            <div className="text-xs font-semibold text-sky-700">ภาระงานเหมาะสม</div>
            <div className="text-2xl font-extrabold text-sky-700 tabular-nums mt-0.5">
              {activeScopeStats.optimal} <span className="text-xs font-semibold text-slate-500">คน</span>
            </div>
          </div>

          <div className="px-2 py-1">
            <div className="text-xs font-semibold text-rose-700">ภาระงานเกินเกณฑ์</div>
            <div className="text-2xl font-extrabold text-rose-700 tabular-nums mt-0.5">
              {activeScopeStats.overloaded}{' '}
              <span className="text-xs font-semibold text-slate-500">คน</span>
            </div>
          </div>

          <div className="px-2 py-1 col-span-2 sm:col-span-1">
            <div className="text-xs font-semibold text-slate-500">สอนเฉลี่ย / ใช้กำลังคน</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {activeScopeStats.avgTeach}{' '}
              <span className="text-xs font-semibold text-slate-500">
                ชม. ({activeScopeStats.avgUtil}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Department Workload Balance Chart */}
      <div
        className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6"
        data-guide-step="3"
        data-guide-text="กราฟเปรียบเทียบความสมดุลภาระงานของแต่ละกลุ่มงาน แสดงสัดส่วนชั่วโมงสอนกับภาระงานพิเศษเทียบเกณฑ์มาตรฐาน"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-sky-600 shrink-0" />
              กราฟเปรียบเทียบความสมดุลภาระงานของแต่ละกลุ่มงาน
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              เปรียบเทียบชั่วโมงสอนเฉลี่ยกับชั่วโมงภาระงานพิเศษ/โครงการต่อสัปดาห์ เทียบเกณฑ์มาตรฐาน 100%
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-sky-600 inline-block" />
              ชั่วโมงสอนเฉลี่ย
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block" />
              งานพิเศษและโครงการเฉลี่ย
            </span>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : departmentBalance.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500">ยังไม่มีข้อมูลกลุ่มงาน</div>
        ) : (
          <div className="space-y-4">
            {departmentBalance.map((dept) => {
              const scaleMax = Math.max(dept.standard_capacity * 1.25, dept.avg_total_hours, 35);
              const teachPct = Math.min(100, (dept.avg_teaching_hours / scaleMax) * 100);
              const nonTeachPct = Math.min(
                100 - teachPct,
                (dept.avg_non_teaching_hours / scaleMax) * 100
              );
              const capacityMarkerPct = Math.min(100, (dept.standard_capacity / scaleMax) * 100);
              const isOver = dept.balance_index_percent > 100;
              const isLow = dept.balance_index_percent < 74;

              return (
                <div key={dept.department_name} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-slate-900 truncate">
                        {dept.department_name}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums shrink-0">
                        · {dept.staff_count} คน (พร้อมรับเพิ่ม {dept.ready_count} · เหมาะสม{' '}
                        {dept.optimal_count} · เกินเกณฑ์ {dept.overloaded_count})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums shrink-0">
                      <span className="text-xs font-mono text-slate-600">
                        สอน {dept.avg_teaching_hours} + พิเศษ {dept.avg_non_teaching_hours} ={' '}
                        <strong className="text-slate-900">{dept.avg_total_hours}</strong> /{' '}
                        {dept.standard_capacity} ชม.
                      </span>
                      <span
                        className={`text-xs font-extrabold ${
                          isOver
                            ? 'text-rose-700'
                            : isLow
                            ? 'text-emerald-700'
                            : 'text-sky-700'
                        }`}
                      >
                        {dept.balance_index_percent}%
                      </span>
                    </div>
                  </div>

                  {/* Stacked Horizontal Bar with Standard Benchmark Marker */}
                  <div className="relative h-6 bg-slate-100 rounded-md overflow-hidden border border-slate-200 flex">
                    <div
                      className="h-full bg-sky-600 transition-all duration-300"
                      style={{ width: `${teachPct}%` }}
                      title={`ชั่วโมงสอนเฉลี่ย ${dept.avg_teaching_hours} ชม./สัปดาห์`}
                    />
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${nonTeachPct}%` }}
                      title={`ภาระงานพิเศษ/โครงการเฉลี่ย ${dept.avg_non_teaching_hours} ชม./สัปดาห์`}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-900/70"
                      style={{ left: `${capacityMarkerPct}%` }}
                      title={`เกณฑ์มาตรฐาน ${dept.standard_capacity} ชม./สัปดาห์`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Task Assignment Recommendation Ranking Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-slate-200 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                ตารางจัดอันดับผู้ที่สมควรได้รับมอบหมายงานเพิ่มเติม (Task Assignment Recommendation)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                จัดลำดับความพร้อมในการรับงานเพิ่มจากมากไปน้อย พร้อมปุ่ม "+ มอบหมายงานเพิ่ม" สำหรับผู้ที่มีสถานะพร้อมรับงาน
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อ, ตำแหน่ง, กลุ่มงาน..."
                  className="pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 w-56 sm:w-64"
                />
              </div>

              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                aria-label="กรองตามกลุ่มงาน"
                className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="ALL">ทุกกลุ่มงาน</option>
                {DEPARTMENT_LIST.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                aria-label="กรองตามสถานะภาระงาน"
                className="px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="ALL">ทุกสถานะภาระงาน</option>
                <option value="READY_FOR_TASK">พร้อมรับงานเพิ่ม</option>
                <option value="OPTIMAL">ภาระงานเหมาะสม</option>
                <option value="OVERLOADED">ภาระงานเกินเกณฑ์</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">อันดับ</th>
                <th className="py-3 px-4 whitespace-nowrap">บุคลากร / ประเภท</th>
                <th className="py-3 px-4 whitespace-nowrap">ตำแหน่งหน้าที่ &amp; กลุ่มงาน</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  ชั่วโมงสอนจริง / เกณฑ์
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">
                  ภาระงานพิเศษ &amp; โครงการ
                </th>
                <th className="py-3 px-4 whitespace-nowrap text-right">ภาระงานรวมสุทธิ</th>
                <th className="py-3 px-4 whitespace-nowrap">สถานะภาระงาน</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">มอบหมายงาน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                [1, 2, 3, 4, 5].map((i) => (
                  <tr key={i}>
                    <td colSpan={8} className="py-4 px-4">
                      <div className="h-6 bg-slate-100 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredStaffRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-slate-500">
                    ไม่พบรายชื่อบุคลากรตามตัวกรองที่เลือก
                  </td>
                </tr>
              ) : (
                filteredStaffRows.map((row, idx) => {
                  const isReady = row.workload_status === 'READY_FOR_TASK';
                  const isOverloaded = row.workload_status === 'OVERLOADED';

                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-slate-500 whitespace-nowrap">
                        #{idx + 1}
                      </td>

                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="font-bold text-slate-900">{row.full_name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span>{row.classification}</span>
                          <span aria-hidden="true"> · </span>
                          <span>เกณฑ์ {row.criterion_label}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[220px]">
                        <div className="text-slate-800 font-medium">{row.position_title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{row.department_name}</div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-900">
                          {row.actual_teaching_hours} / {row.criterion_min_hours}–
                          {row.criterion_max_hours} ชม.
                        </div>
                        <div className="text-xs text-slate-500">
                          {row.teaching_gap_hours > 0
                            ? `ต่ำกว่าเกณฑ์ ${row.teaching_gap_hours} ชม.`
                            : row.actual_teaching_hours > row.criterion_max_hours
                            ? `เกินเพดาน ${Number(
                                (row.actual_teaching_hours - row.criterion_max_hours).toFixed(1)
                              )} ชม.`
                            : 'ตรงตามเกณฑ์สอน'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-800">
                          {row.special_duties.length + row.active_assigned_tasks.length} งาน ·{' '}
                          {row.live_project_count} โครงการ
                        </div>
                        <div className="text-xs text-slate-500">
                          เทียบเท่า +{row.total_non_teaching_hours} ชม./สัปดาห์
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-extrabold text-slate-900">
                          {row.total_effective_hours} / {row.standard_weekly_capacity} ชม.
                        </div>
                        <div className="flex items-center justify-end gap-2 mt-1">
                          <div className="w-20 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                isOverloaded
                                  ? 'bg-rose-600'
                                  : isReady
                                  ? 'bg-emerald-600'
                                  : 'bg-sky-600'
                              }`}
                              style={{ width: `${Math.min(100, row.utilization_percent)}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-600">{row.utilization_percent}%</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[180px]">
                        <div
                          className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                            isReady
                              ? 'text-emerald-700'
                              : isOverloaded
                              ? 'text-rose-700'
                              : 'text-sky-700'
                          }`}
                        >
                          {isReady ? (
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          ) : isOverloaded ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>
                            {isReady
                              ? 'พร้อมรับงานเพิ่ม'
                              : isOverloaded
                              ? 'ภาระงานเกินเกณฑ์'
                              : 'ภาระงานเหมาะสม'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                          {row.recommendation_reason}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {isReady && (
                            <button
                              type="button"
                              onClick={() => handleOpenAssignModal(row)}
                              data-guide-step={row.id === firstReadyStaffId ? '4' : undefined}
                              data-guide-text={
                                row.id === firstReadyStaffId
                                  ? 'คลิกปุ่ม "+ มอบหมายงานเพิ่ม" เพื่อออกคำสั่งมอบหมายงานให้บุคลากรที่พร้อมรับงานได้ทันที'
                                  : undefined
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              มอบหมายงานเพิ่ม
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailModalStaff(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
                            title="ดูรายละเอียดภาระงานทั้งหมด"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            รายละเอียด
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Recent Executive Task Assignments History */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-slate-700" />
              ทะเบียนคำสั่งมอบหมายงานเพิ่มเติมจากผู้บริหาร
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ติดตามสถานะคำสั่งมอบหมายงานที่สั่งการผ่านระบบวิเคราะห์ภาระงาน (อัปเดตภาระงานรวมอัตโนมัติ)
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            ทั้งหมด {assignments.length} คำสั่ง
          </span>
        </div>

        {assignments.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            ยังไม่มีคำสั่งมอบหมายงานเพิ่มเติมในระบบ
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                  <th className="py-2.5 px-3 whitespace-nowrap">เลขที่คำสั่ง</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">ผู้รับมอบหมาย</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">ภารกิจ / งานที่มอบหมาย</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">น้ำหนักงาน</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">กำหนดส่ง</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">สถานะดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {assignments.map((asn) => (
                  <tr key={asn.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap">
                      {asn.order_no}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{asn.staff_name}</div>
                      <div className="text-xs text-slate-500">
                        {asn.classification} · {asn.department_name}
                      </div>
                    </td>
                    <td className="py-3 px-3 max-w-md">
                      <div className="font-semibold text-slate-900">{asn.task_title}</div>
                      <div className="text-xs text-slate-500">
                        {asn.task_type} · ความเร่งด่วน: {asn.priority}
                        {asn.instruction_note ? ` · ${asn.instruction_note}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                      +{asn.workload_hours_weight} ชม./สัปดาห์
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {asn.due_date}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <select
                        value={asn.status}
                        disabled={saving}
                        onChange={(e) =>
                          handleUpdateAssignmentStatus(
                            asn.id,
                            e.target.value as ExecutiveTaskAssignment['status']
                          )
                        }
                        aria-label={`เปลี่ยนสถานะคำสั่ง ${asn.order_no}`}
                        className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-800 cursor-pointer"
                      >
                        <option value="มอบหมายแล้ว">มอบหมายแล้ว</option>
                        <option value="กำลังดำเนินการ">กำลังดำเนินการ</option>
                        <option value="เสร็จสิ้น">เสร็จสิ้น</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal A: Configure Standard Teaching Hours Criteria by Position */}
      {isCriteriaModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsCriteriaModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  ตั้งค่าเกณฑ์ชั่วโมงสอนมาตรฐานแยกตามตำแหน่ง
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  ปรับชั่วโมงสอนขั้นต่ำ-ขั้นสูง และเพดานภาระงานรวมต่อสัปดาห์ ระบบจะคำนวณสถานะทุกคนใหม่ทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCriteriaModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCriteria} className="flex-1 overflow-y-auto p-5 space-y-4">
              {draftCriteria.map((item, index) => (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-200 p-4 bg-slate-50/60 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-extrabold text-slate-900 text-sm">{item.label_th}</div>
                    <div className="text-xs text-slate-500">{item.description}</div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        สอนขั้นต่ำ (ชม./สัปดาห์)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={item.min_teaching_hours}
                        onChange={(e) => {
                          const val = Number(e.target.value || 0);
                          setDraftCriteria((prev) =>
                            prev.map((c, i) =>
                              i === index ? { ...c, min_teaching_hours: val } : c
                            )
                          );
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        สอนสูงสุด (ชม./สัปดาห์)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={45}
                        value={item.max_teaching_hours}
                        onChange={(e) => {
                          const val = Number(e.target.value || 0);
                          setDraftCriteria((prev) =>
                            prev.map((c, i) =>
                              i === index ? { ...c, max_teaching_hours: val } : c
                            )
                          );
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        งานพิเศษอ้างอิง (ชม.)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={35}
                        value={item.default_special_hours}
                        onChange={(e) => {
                          const val = Number(e.target.value || 0);
                          setDraftCriteria((prev) =>
                            prev.map((c, i) =>
                              i === index ? { ...c, default_special_hours: val } : c
                            )
                          );
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        เพดานภาระงานรวม (ชม.)
                      </label>
                      <input
                        type="number"
                        min={16}
                        max={50}
                        value={item.standard_weekly_capacity}
                        onChange={(e) => {
                          const val = Number(e.target.value || 28);
                          setDraftCriteria((prev) =>
                            prev.map((c, i) =>
                              i === index ? { ...c, standard_weekly_capacity: val } : c
                            )
                          );
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCriteriaModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'กำลังบันทึก...' : 'บันทึกเกณฑ์มาตรฐาน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal B: Assign Additional Task (+ มอบหมายงานเพิ่ม) */}
      {assignModalStaff && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAssignModalStaff(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  ออกคำสั่งมอบหมายงานเพิ่มเติม
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {assignModalStaff.full_name} · {assignModalStaff.classification} ·{' '}
                  {assignModalStaff.department_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalStaff(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAssignment} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Workload Impact Preview */}
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs sm:text-sm space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-emerald-950">
                  <span>ภาระงานปัจจุบัน: {assignModalStaff.total_effective_hours} ชม./สัปดาห์</span>
                  <span className="font-mono tabular-nums">
                    หลังมอบหมาย:{' '}
                    {Number((assignModalStaff.total_effective_hours + assignHoursWeight).toFixed(1))}{' '}
                    / {assignModalStaff.standard_weekly_capacity} ชม. (
                    {Math.round(
                      ((assignModalStaff.total_effective_hours + assignHoursWeight) /
                        assignModalStaff.standard_weekly_capacity) *
                        100
                    )}
                    %)
                  </span>
                </div>
                <div className="text-xs text-emerald-800">
                  ชั่วโมงสอนจริง {assignModalStaff.actual_teaching_hours} ชม. · งานพิเศษ{' '}
                  {assignModalStaff.special_duties_hours} ชม. · โครงการ{' '}
                  {assignModalStaff.live_project_count} โครงการ
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ชื่องาน / ภารกิจที่มอบหมาย *
                </label>
                <input
                  type="text"
                  required
                  value={assignTaskTitle}
                  onChange={(e) => setAssignTaskTitle(e.target.value)}
                  placeholder="เช่น คณะทำงานจัดงานวันวิชาการและเปิดบ้านอาชีวศึกษา"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ประเภทภารกิจ</label>
                  <select
                    value={assignTaskType}
                    onChange={(e) =>
                      setAssignTaskType(e.target.value as ExecutiveTaskAssignment['task_type'])
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="คำสั่งพิเศษ">คำสั่งพิเศษ</option>
                    <option value="งานโครงการ">งานโครงการ</option>
                    <option value="หัวหน้างาน/ผู้ช่วยงาน">หัวหน้างาน/ผู้ช่วยงาน</option>
                    <option value="งานสอนเสริม/แผนกวิชา">งานสอนเสริม/แผนกวิชา</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    น้ำหนักภาระงาน (ชม./สัปดาห์)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={assignHoursWeight}
                    onChange={(e) => setAssignHoursWeight(Math.max(1, Number(e.target.value || 1)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">กำหนดส่งงาน</label>
                  <input
                    type="date"
                    value={assignDueDate}
                    onChange={(e) => setAssignDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ระดับความเร่งด่วน</label>
                  <select
                    value={assignPriority}
                    onChange={(e) => setAssignPriority(e.target.value as 'ปกติ' | 'เร่งด่วน')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="ปกติ">ปกติ</option>
                    <option value="เร่งด่วน">เร่งด่วน</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  รายละเอียดข้อสั่งการ / หมายเหตุ
                </label>
                <textarea
                  rows={3}
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="ระบุขอบเขตงาน ผู้ประสานงาน หรือแนวทางรายงานผล..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignModalStaff(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {saving ? 'กำลังส่งคำสั่ง...' : 'ยืนยันมอบหมายงาน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal C: Staff Workload Detail Breakdown */}
      {detailModalStaff && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailModalStaff(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  รายละเอียดภาระงานรายบุคคล
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {detailModalStaff.full_name} · {detailModalStaff.classification}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalStaff(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl border border-slate-200 p-3.5">
                <div>
                  <div className="text-xs text-slate-500">ชั่วโมงสอนจริง / เกณฑ์ตำแหน่ง</div>
                  <div className="font-extrabold text-slate-900 font-mono tabular-nums mt-0.5">
                    {detailModalStaff.actual_teaching_hours} / {detailModalStaff.criterion_min_hours}–
                    {detailModalStaff.criterion_max_hours} ชม.
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">ภาระงานรวมสุทธิ</div>
                  <div className="font-extrabold text-slate-900 font-mono tabular-nums mt-0.5">
                    {detailModalStaff.total_effective_hours} / {detailModalStaff.standard_weekly_capacity}{' '}
                    ชม. ({detailModalStaff.utilization_percent}%)
                  </div>
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-900 flex items-center gap-1.5 mb-2">
                  <Briefcase className="w-4 h-4 text-sky-600" />
                  ตำแหน่งและภาระงานพิเศษ ({detailModalStaff.special_duties.length} รายการ)
                </div>
                {detailModalStaff.special_duties.length === 0 ? (
                  <p className="text-xs text-slate-500">ยังไม่มีภาระงานพิเศษที่บันทึกไว้</p>
                ) : (
                  <ul className="space-y-2">
                    {detailModalStaff.special_duties.map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-800">{d.title}</div>
                          <div className="text-slate-500">
                            {d.category}
                            {d.order_ref ? ` · ${d.order_ref}` : ''}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-slate-700 shrink-0">
                          +{d.hours_equivalent} ชม.
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="font-bold text-slate-900 flex items-center gap-1.5 mb-2">
                  <FolderKanban className="w-4 h-4 text-emerald-600" />
                  โครงการที่รับผิดชอบและงานมอบหมายจากผู้บริหาร
                </div>
                <div className="text-xs text-slate-600 mb-2">
                  ถือครองโครงการในระบบ: <strong>{detailModalStaff.live_project_count} โครงการ</strong>{' '}
                  (เทียบเท่า +{detailModalStaff.project_hours} ชม./สัปดาห์)
                </div>
                {detailModalStaff.active_assigned_tasks.length > 0 && (
                  <ul className="space-y-1.5">
                    {detailModalStaff.active_assigned_tasks.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-amber-50 border border-amber-200 text-xs"
                      >
                        <div>
                          <div className="font-bold text-amber-950">
                            {t.order_no}: {t.task_title}
                          </div>
                          <div className="text-amber-800">
                            สถานะ: {t.status} · กำหนดส่ง {t.due_date}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-amber-900 shrink-0">
                          +{t.workload_hours_weight} ชม.
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between gap-2">
              {detailModalStaff.workload_status === 'READY_FOR_TASK' ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailModalStaff;
                    setDetailModalStaff(null);
                    handleOpenAssignModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  มอบหมายงานเพิ่มให้บุคลากรนี้
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setDetailModalStaff(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal D: Add Staff to Workload Registry */}
      {isAddStaffModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsAddStaffModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                เพิ่มบุคลากรเข้าสู่ระบบวิเคราะห์ภาระงาน
              </h3>
              <button
                type="button"
                onClick={() => setIsAddStaffModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddStaff} className="flex-1 overflow-y-auto p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อ-สกุล *</label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="เช่น นายวิทยา เจริญสุข"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ประเภทบุคลากร (4 กลุ่ม)
                  </label>
                  <select
                    value={newStaffClass}
                    onChange={(e) => setNewStaffClass(e.target.value as StaffClassificationType)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="ข้าราชการครู">ข้าราชการครู</option>
                    <option value="ข้าราชการ อบจ.">ข้าราชการ อบจ.</option>
                    <option value="พนักงานจ้างตามภารกิจ">พนักงานจ้างตามภารกิจ</option>
                    <option value="พนักงานจ้างเหมาบริการ">พนักงานจ้างเหมาบริการ</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    กลุ่มเกณฑ์ตำแหน่ง
                  </label>
                  <select
                    value={newStaffCritKey}
                    onChange={(e) => setNewStaffCritKey(e.target.value as PositionCriterionKey)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {criteria.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label_th}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ตำแหน่งหน้าที่ *</label>
                  <input
                    type="text"
                    required
                    value={newStaffPosition}
                    onChange={(e) => setNewStaffPosition(e.target.value)}
                    placeholder="เช่น ครู / ช่างกลโรงงาน"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">กลุ่มงานสังกัด</label>
                  <select
                    value={newStaffDept}
                    onChange={(e) => setNewStaffDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    {DEPARTMENT_LIST.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชั่วโมงสอน/สัปดาห์
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={newStaffTeachHours}
                    onChange={(e) => setNewStaffTeachHours(Math.max(0, Number(e.target.value || 0)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชม.ภาระงานพิเศษ
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={newStaffDutyHours}
                    onChange={(e) => setNewStaffDutyHours(Math.max(0, Number(e.target.value || 0)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  หน้าที่พิเศษ / คำสั่งเพิ่มเติม (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={newStaffDutyTitle}
                  onChange={(e) => setNewStaffDutyTitle(e.target.value)}
                  placeholder="เช่น ครูที่ปรึกษา ปวช. 1/2 หรือ เจ้าหน้าที่งานทะเบียน"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddStaffModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'กำลังบันทึก...' : 'เพิ่มบุคลากร'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
