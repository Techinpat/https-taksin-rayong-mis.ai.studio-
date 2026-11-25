import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ClipboardCheck,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Wallet,
  Receipt,
  AlertTriangle,
  Camera,
  Trash2,
  BarChart3,
  Printer,
  FileText,
  X,
  TrendingUp,
  ArrowRightLeft,
  Calendar,
  UserCheck,
  Upload,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import type {
  LifecycleProjectRecord,
  ProjectCategoryType,
  LifecycleApprovalStatus,
  ProjectEvaluationCriterion,
} from '../routes/projectLifecycleRoutes.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError,
} from '../constants/brandingAssets.ts';

interface ProjectManagementModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type ModuleSubTab =
  | 'REGISTRY_APPROVAL'
  | 'CASH_ADVANCE'
  | 'PROGRESS_PHOTOS'
  | 'EVALUATION_REPORT';

const PROJECT_CATEGORY_OPTIONS: ProjectCategoryType[] = [
  'โครงการกีฬาภายใน',
  'โครงการฝึกอบรม',
  'โครงการทดสอบมาตรฐานวิชาชีพ',
  'โครงการเรียนรู้นอกห้องเรียน',
  'โครงการเรียนรู้นอกกรอบ',
  'โครงการอื่นๆ',
];

const DEPARTMENT_OPTIONS = [
  'กลุ่มงานแผนงานและความร่วมมือ',
  'กลุ่มงานวิชาการ',
  'กลุ่มงานพัฒนานักเรียน นักศึกษา',
  'กลุ่มงานบริหารทรัพยากร',
  'กลุ่มงานอำนวยการ',
];

function computeLocalLikertStats(
  c5: number,
  c4: number,
  c3: number,
  c2: number,
  c1: number
): { total: number; mean: number; sd: number; percent: number } {
  const n5 = Math.max(0, Math.round(Number(c5) || 0));
  const n4 = Math.max(0, Math.round(Number(c4) || 0));
  const n3 = Math.max(0, Math.round(Number(c3) || 0));
  const n2 = Math.max(0, Math.round(Number(c2) || 0));
  const n1 = Math.max(0, Math.round(Number(c1) || 0));
  const total = n5 + n4 + n3 + n2 + n1;
  if (total === 0) return { total: 0, mean: 0, sd: 0, percent: 0 };
  const sum = n5 * 5 + n4 * 4 + n3 * 3 + n2 * 2 + n1 * 1;
  const mean = sum / total;
  const variance =
    (n5 * Math.pow(5 - mean, 2) +
      n4 * Math.pow(4 - mean, 2) +
      n3 * Math.pow(3 - mean, 2) +
      n2 * Math.pow(2 - mean, 2) +
      n1 * Math.pow(1 - mean, 2)) /
    total;
  return {
    total,
    mean: Number(mean.toFixed(2)),
    sd: Number(Math.sqrt(Math.max(0, variance)).toFixed(2)),
    percent: Number(((mean / 5) * 100).toFixed(2)),
  };
}

function getSatisfactionLabel(mean: number): string {
  if (mean >= 4.5) return 'มากที่สุด';
  if (mean >= 3.5) return 'มาก';
  if (mean >= 2.5) return 'ปานกลาง';
  if (mean >= 1.5) return 'น้อย';
  if (mean > 0) return 'น้อยที่สุด';
  return '-';
}

function getApprovalLabel(status: LifecycleApprovalStatus): {
  label: string;
  textClass: string;
  bgClass: string;
} {
  switch (status) {
    case 'APPROVED':
      return {
        label: 'อนุมัติโครงการแล้ว',
        textClass: 'text-emerald-800',
        bgClass: 'bg-emerald-50 border-emerald-200',
      };
    case 'REVISION_REQUIRED':
      return {
        label: 'ส่งกลับแก้ไข',
        textClass: 'text-rose-800',
        bgClass: 'bg-rose-50 border-rose-200',
      };
    default:
      return {
        label: 'รออนุมัติโครงการ',
        textClass: 'text-amber-800',
        bgClass: 'bg-amber-50 border-amber-200',
      };
  }
}

function formatThaiDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getDaysUntilDue(dueDateStr?: string | null): number | null {
  if (!dueDateStr) return null;
  const due = new Date(dueDateStr);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - today.getTime()) / 86400000);
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });
}

export const ProjectManagementModule: React.FC<ProjectManagementModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // =========================================================================
  // Strictly place ALL React Hooks at the top of the component
  // =========================================================================
  const [projects, setProjects] = useState<LifecycleProjectRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [activeSubTab, setActiveSubTab] =
    useState<ModuleSubTab>('REGISTRY_APPROVAL');

  // Filters & Selection
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  // Proposal Modal State
  const [isProposalModalOpen, setIsProposalModalOpen] = useState<boolean>(false);
  const [propTitle, setPropTitle] = useState<string>('');
  const [propCategory, setPropCategory] =
    useState<ProjectCategoryType>('โครงการฝึกอบรม');
  const [propDept, setPropDept] = useState<string>(
    'กลุ่มงานแผนงานและความร่วมมือ'
  );
  const [propResponsible, setPropResponsible] = useState<string>(
    currentUser.full_name || ''
  );
  const [propStartDate, setPropStartDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [propEndDate, setPropEndDate] = useState<string>(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [propKpi, setPropKpi] = useState<string>('');
  const [propObjective, setPropObjective] = useState<string>('');
  const [propBudget, setPropBudget] = useState<string>('50000');

  // Approval Action Modal / Note
  const [approvalDecisionNote, setApprovalDecisionNote] = useState<string>('');

  // Cash Advance & Receipt Forms
  const [advBorrower, setAdvBorrower] = useState<string>(
    currentUser.full_name || ''
  );
  const [advAmount, setAdvAmount] = useState<string>('');
  const [advBorrowDate, setAdvBorrowDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [advDueDate, setAdvDueDate] = useState<string>(
    new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );
  const [advPurpose, setAdvPurpose] = useState<string>('');

  const [rcpNo, setRcpNo] = useState<string>('');
  const [rcpDate, setRcpDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [rcpVendor, setRcpVendor] = useState<string>('');
  const [rcpDesc, setRcpDesc] = useState<string>('');
  const [rcpCategory, setRcpCategory] = useState<string>(
    'ค่าวัสดุและอุปกรณ์โครงการ'
  );
  const [rcpAmount, setRcpAmount] = useState<string>('');

  // Progress & Photo Upload State
  const [progressInput, setProgressInput] = useState<number>(0);
  const [progressNoteInput, setProgressNoteInput] = useState<string>('');
  const [photoCaption, setPhotoCaption] = useState<string>('');
  const [photoDate, setPhotoDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [photoPreviewDataUrl, setPhotoPreviewDataUrl] = useState<string>('');
  const [lightboxPhotoUrl, setLightboxPhotoUrl] = useState<string | null>(null);

  // Evaluation Form State
  const [evalCriteria, setEvalCriteria] = useState<ProjectEvaluationCriterion[]>([
    {
      id: 'cr-def-1',
      topic: '1. ความเหมาะสมของระยะเวลา สถานที่ และการจัดเตรียมงาน',
      count_5: 30,
      count_4: 15,
      count_3: 5,
      count_2: 0,
      count_1: 0,
      ...computeLocalLikertStats(30, 15, 5, 0, 0),
    },
    {
      id: 'cr-def-2',
      topic: '2. ความรู้ ความเข้าใจ และประโยชน์ที่ผู้เข้าร่วมได้รับ',
      count_5: 34,
      count_4: 13,
      count_3: 3,
      count_2: 0,
      count_1: 0,
      ...computeLocalLikertStats(34, 13, 3, 0, 0),
    },
    {
      id: 'cr-def-3',
      topic: '3. ความพึงพอใจโดยรวมต่อการดำเนินโครงการ',
      count_5: 32,
      count_4: 14,
      count_3: 4,
      count_2: 0,
      count_1: 0,
      ...computeLocalLikertStats(32, 14, 4, 0, 0),
    },
  ]);
  const [evalStrengths, setEvalStrengths] = useState<string>('');
  const [evalSuggestions, setEvalSuggestions] = useState<string>('');

  // Print Preview Modals (A4 Cash Advance Voucher & A4 Executive Summary Report)
  const [printMode, setPrintMode] = useState<
    'NONE' | 'CASH_SETTLEMENT_A4' | 'EXECUTIVE_REPORT_A4'
  >('NONE');

  const isReadOnlyUser = useMemo(
    () =>
      currentUser.role_code === 'PAO_EDUCATION' ||
      currentUser.role_code === 'PAO_STRATEGY' ||
      currentUser.role_code === 'STUDENT' ||
      currentUser.role_code === 'PARENT',
    [currentUser.role_code]
  );

  const canApprove = useMemo(
    () =>
      ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(
        currentUser.role_code
      ),
    [currentUser.role_code]
  );

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/project-lifecycle/state', {
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.projects)) {
        setProjects(json.projects);
        setSelectedProjectId((prev) =>
          prev && json.projects.some((p: LifecycleProjectRecord) => p.id === prev)
            ? prev
            : json.projects[0]?.id || ''
        );
      } else {
        onShowToast?.(json?.error || 'ไม่สามารถโหลดข้อมูลโครงการได้', 'error');
      }
    } catch {
      onShowToast?.('เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูลโครงการ', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) {
        return false;
      }
      if (
        selectedStatusFilter !== 'ALL' &&
        p.approval_status !== selectedStatusFilter
      ) {
        return false;
      }
      if (q) {
        const haystack =
          `${p.project_code} ${p.title} ${p.category} ${p.responsible_person} ${p.department_name}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [projects, selectedCategory, selectedStatusFilter, searchQuery]);

  const selectedProject = useMemo(
    () =>
      projects.find((p) => p.id === selectedProjectId) ||
      filteredProjects[0] ||
      projects[0] ||
      null,
    [projects, selectedProjectId, filteredProjects]
  );

  // Sync local progress & evaluation editors when switching active project
  useEffect(() => {
    if (!selectedProject) return;
    setProgressInput(selectedProject.progress_percent || 0);
    setProgressNoteInput(selectedProject.progress_note || '');
    setAdvBorrower(
      selectedProject.cash_advance?.borrower_name ||
        selectedProject.responsible_person ||
        currentUser.full_name
    );
    setAdvAmount(
      selectedProject.cash_advance
        ? String(selectedProject.cash_advance.borrowed_amount)
        : ''
    );
    setAdvPurpose(selectedProject.cash_advance?.purpose || '');

    if (selectedProject.evaluation?.criteria?.length) {
      setEvalCriteria(selectedProject.evaluation.criteria);
      setEvalStrengths(selectedProject.evaluation.strengths_note || '');
      setEvalSuggestions(selectedProject.evaluation.suggestions_note || '');
    }
  }, [selectedProject, currentUser.full_name]);

  // 5 KPI Metrics across filtered or all projects
  const kpiSummary = useMemo(() => {
    let totalPlannedBudget = 0;
    let totalApprovedBudget = 0;
    let totalBorrowed = 0;
    let totalActualSpent = 0;
    let totalRemainingToReturn = 0;

    for (const p of filteredProjects) {
      totalPlannedBudget += Number(p.planned_budget || 0);
      if (p.approval_status === 'APPROVED') {
        totalApprovedBudget += Number(p.approved_budget || p.planned_budget || 0);
      }
      const borrowed = Number(p.cash_advance?.borrowed_amount || 0);
      const spent = (p.receipts || []).reduce(
        (acc, r) => acc + Number(r.amount || 0),
        0
      );
      totalBorrowed += borrowed;
      totalActualSpent += spent;
      if (borrowed > spent) {
        totalRemainingToReturn += borrowed - spent;
      }
    }

    return {
      totalPlannedBudget,
      totalApprovedBudget,
      totalBorrowed,
      totalActualSpent,
      totalRemainingToReturn,
    };
  }, [filteredProjects]);

  // Alerts for overdue / soon-due cash advances
  const dueAlerts = useMemo(() => {
    return projects
      .filter((p) => p.cash_advance && p.cash_advance.settlement_status === 'OPEN')
      .map((p) => {
        const daysLeft = getDaysUntilDue(p.cash_advance?.due_date);
        return { project: p, daysLeft };
      })
      .filter((item) => item.daysLeft !== null && item.daysLeft <= 7)
      .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  }, [projects]);

  const selectedProjectReceiptsSum = useMemo(() => {
    if (!selectedProject) return 0;
    return (selectedProject.receipts || []).reduce(
      (acc, r) => acc + Number(r.amount || 0),
      0
    );
  }, [selectedProject]);

  const selectedProjectSettlementDiff = useMemo(() => {
    if (!selectedProject?.cash_advance) return 0;
    return (
      Number(selectedProject.cash_advance.borrowed_amount || 0) -
      selectedProjectReceiptsSum
    );
  }, [selectedProject, selectedProjectReceiptsSum]);

  const liveEvalPreview = useMemo(() => {
    const computed = evalCriteria.map((c) => ({
      ...c,
      ...computeLocalLikertStats(c.count_5, c.count_4, c.count_3, c.count_2, c.count_1),
    }));
    const valid = computed.filter((c) => c.total > 0);
    const mean =
      valid.length > 0
        ? Number(
            (valid.reduce((acc, c) => acc + c.mean, 0) / valid.length).toFixed(2)
          )
        : 0;
    const sd =
      valid.length > 0
        ? Number(
            (valid.reduce((acc, c) => acc + c.sd, 0) / valid.length).toFixed(2)
          )
        : 0;
    const percent = Number(((mean / 5) * 100).toFixed(2));
    const maxN = Math.max(0, ...computed.map((c) => c.total));
    return {
      computed,
      mean,
      sd,
      percent,
      maxN,
      level: getSatisfactionLabel(mean),
    };
  }, [evalCriteria]);

  // =========================================================================
  // API Handlers
  // =========================================================================
  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyUser || saving) return;
    if (!propTitle.trim()) {
      onShowToast?.('กรุณาระบุชื่อโครงการ', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/project-lifecycle/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: propTitle.trim(),
          category: propCategory,
          department_name: propDept,
          responsible_person: propResponsible.trim() || currentUser.full_name,
          start_date: propStartDate,
          end_date: propEndDate,
          kpi_target: propKpi.trim(),
          objective: propObjective.trim(),
          planned_budget: Number(propBudget || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถเสนอโครงการได้');
      }
      setProjects(json.projects);
      setSelectedProjectId(json.project.id);
      setIsProposalModalOpen(false);
      setPropTitle('');
      setPropKpi('');
      setPropObjective('');
      onShowToast?.('เสนอขออนุมัติโครงการใหม่ลงฐานข้อมูลสำเร็จแล้ว');
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างโครงการ',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateApprovalStatus = async (
    projectId: string,
    nextStatus: LifecycleApprovalStatus
  ) => {
    if (isReadOnlyUser || saving) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/project-lifecycle/projects/${projectId}/status`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            approval_status: nextStatus,
            approval_note: approvalDecisionNote.trim() || undefined,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถเปลี่ยนสถานะอนุมัติได้');
      }
      setProjects(json.projects);
      setApprovalDecisionNote('');
      onShowToast?.(
        nextStatus === 'APPROVED'
          ? 'อนุมัติโครงการเรียบร้อยแล้ว'
          : nextStatus === 'REVISION_REQUIRED'
          ? 'ส่งกลับโครงการเพื่อแก้ไขเรียบร้อยแล้ว'
          : 'ยื่นเรื่องขออนุมัติโครงการใหม่เรียบร้อยแล้ว'
      );
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอนุมัติ',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCashAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || isReadOnlyUser || saving) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/project-lifecycle/projects/${selectedProject.id}/cash-advance`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            borrower_name: advBorrower.trim(),
            borrowed_amount: Number(advAmount || 0),
            borrow_date: advBorrowDate,
            due_date: advDueDate,
            purpose: advPurpose.trim(),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถบันทึกคำขอยืมเงินได้');
      }
      setProjects(json.projects);
      onShowToast?.('บันทึกคำขอยืมเงินทดรองจ่ายสำเร็จ');
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'บันทึกคำขอยืมเงินไม่สำเร็จ',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || isReadOnlyUser || saving) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/project-lifecycle/projects/${selectedProject.id}/receipts`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            receipt_no: rcpNo.trim(),
            receipt_date: rcpDate,
            vendor_name: rcpVendor.trim(),
            description: rcpDesc.trim(),
            category: rcpCategory.trim(),
            amount: Number(rcpAmount || 0),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถบันทึกใบเสร็จได้');
      }
      setProjects(json.projects);
      setRcpNo('');
      setRcpVendor('');
      setRcpDesc('');
      setRcpAmount('');
      onShowToast?.('บันทึกรายการใบเสร็จค่าใช้จ่ายจริงและคำนวณยอดคงเหลืออัตโนมัติแล้ว');
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'บันทึกใบเสร็จไม่สำเร็จ',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmSettlement = async () => {
    if (!selectedProject || isReadOnlyUser || saving) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/project-lifecycle/projects/${selectedProject.id}/settlement`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถปิดยอดส่งใช้เงินยืมได้');
      }
      setProjects(json.projects);
      onShowToast?.('บันทึกการส่งใช้เงินยืมโครงการเรียบร้อยแล้ว');
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการส่งใช้เงินยืม',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProgress = async () => {
    if (!selectedProject || isReadOnlyUser || saving) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/project-lifecycle/projects/${selectedProject.id}/progress`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            progress_percent: progressInput,
            progress_note: progressNoteInput.trim(),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถอัปเดตความคืบหน้าได้');
      }
      setProjects(json.projects);
      onShowToast?.(`อัปเดตความคืบหน้าโครงการเป็น ${progressInput}% เรียบร้อยแล้ว`);
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'อัปเดตความคืบหน้าไม่สำเร็จ',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoPreviewDataUrl(compressed);
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดรูปภาพได้',
        'error'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || isReadOnlyUser || saving) return;
    if (!photoPreviewDataUrl || !photoCaption.trim()) {
      onShowToast?.('กรุณาเลือกรูปภาพและกรอกคำบรรยายภาพ', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        `/api/project-lifecycle/projects/${selectedProject.id}/photos`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            caption: photoCaption.trim(),
            activity_date: photoDate,
            image_data_url: photoPreviewDataUrl,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถอัปโหลดรูปภาพได้');
      }
      setProjects(json.projects);
      setPhotoCaption('');
      setPhotoPreviewDataUrl('');
      onShowToast?.('บันทึกรูปภาพกิจกรรมเข้าคลังโครงการสำเร็จ');
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!selectedProject || isReadOnlyUser || saving) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/project-lifecycle/projects/${selectedProject.id}/photos/${photoId}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถลบรูปภาพได้');
      }
      setProjects(json.projects);
      onShowToast?.('ลบรูปภาพออกจากคลังโครงการแล้ว');
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'ลบรูปภาพไม่สำเร็จ',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || isReadOnlyUser || saving) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/project-lifecycle/projects/${selectedProject.id}/evaluations`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            criteria: evalCriteria,
            strengths_note: evalStrengths.trim(),
            suggestions_note: evalSuggestions.trim(),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'ไม่สามารถบันทึกผลประเมินได้');
      }
      setProjects(json.projects);
      onShowToast?.('คำนวณค่าเฉลี่ย S.D. ร้อยละ และบันทึกผลประเมินสำเร็จ');
    } catch (err: unknown) {
      onShowToast?.(
        err instanceof Error ? err.message : 'บันทึกผลประเมินไม่สำเร็จ',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const updateCriterionCount = (
    idx: number,
    field: 'count_5' | 'count_4' | 'count_3' | 'count_2' | 'count_1',
    val: string
  ) => {
    const num = Math.max(0, Math.round(Number(val) || 0));
    setEvalCriteria((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: num } : item))
    );
  };

  const updateCriterionTopic = (idx: number, topic: string) => {
    setEvalCriteria((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, topic } : item))
    );
  };

  const addEvalCriterionRow = () => {
    setEvalCriteria((prev) => [
      ...prev,
      {
        id: `cr-${Date.now()}`,
        topic: `${prev.length + 1}. ประเด็นการประเมินเพิ่มเติม`,
        count_5: 20,
        count_4: 15,
        count_3: 5,
        count_2: 0,
        count_1: 0,
        ...computeLocalLikertStats(20, 15, 5, 0, 0),
      },
    ]);
  };

  // =========================================================================
  // Conditional Loading State (Strictly AFTER all React Hooks above)
  // =========================================================================
  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
        <div className="w-8 h-8 border-4 border-sky-200 border-t-[#0F2C59] rounded-full animate-spin mx-auto" />
        <div className="text-sm font-bold text-slate-700">
          กำลังโหลดข้อมูลระบบบริหารจัดการโครงการครบวงจร...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-500">
              กลุ่มงานแผนงานและความร่วมมือ / งานแผนงานและงบประมาณ
            </div>
            <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 mt-0.5 flex items-center gap-2.5">
              <ClipboardCheck className="w-6 h-6 text-[#0F2C59] shrink-0" />
              <span>ระบบบริหารจัดการโครงการครบวงจร (Project Lifecycle & Budget)</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              ทะเบียนคุมโครงการ 6 ประเภท · เสนอขออนุมัติ · ยืมเงินทดรอง/ใบเสร็จ/ส่งใช้เงินยืม · คลังภาพความคืบหน้า · ประเมินผล & รายงานสรุป A4
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isReadOnlyUser && (
              <button
                type="button"
                data-guide-step="1"
                data-guide-title="เสนอขออนุมัติโครงการใหม่"
                data-guide-text="คลิกปุ่มนี้เพื่อเปิดแบบฟอร์มเสนอขออนุมัติโครงการใหม่ พร้อมระบุประเภทโครงการ ตัวชี้วัด KPI และแผนงบประมาณ"
                onClick={() => setIsProposalModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>เสนอขออนุมัติโครงการใหม่</span>
              </button>
            )}

            {selectedProject && (
              <button
                type="button"
                data-guide-step="5"
                data-guide-title="สร้างเล่มรายงานสรุปโครงการ A4"
                data-guide-text="กดเพื่อดึงข้อมูลโครงการ ยอดเบิกจ่ายจริง ผลประเมิน (Mean/S.D./%) และภาพกิจกรรมมาจัดหน้าเอกสารราชการ A4 พร้อมพิมพ์ทันที"
                onClick={() => setPrintMode('EXECUTIVE_REPORT_A4')}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                <span>สร้างรายงานผลการดำเนินโครงการ (Print / PDF A4)</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Due-Date Alert Banner สำหรับเงินยืมทดรอง */}
      {dueAlerts.length > 0 && (
        <section className="bg-amber-50 border border-amber-300 rounded-2xl p-4 print:hidden">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold text-amber-950">
                แจ้งเตือนวันครบกำหนดส่งใช้เงินยืมทดรองโครงการ ({dueAlerts.length} โครงการ)
              </div>
              <div className="mt-2 space-y-1.5">
                {dueAlerts.map(({ project, daysLeft }) => (
                  <div
                    key={project.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-white/80 border border-amber-200 rounded-xl px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="font-extrabold text-slate-900">
                        [{project.project_code}] {project.title}
                      </span>{' '}
                      <span className="text-slate-600">
                        · ผู้ยืม: {project.cash_advance?.borrower_name} · ครบกำหนด{' '}
                        {formatThaiDate(project.cash_advance?.due_date)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-extrabold ${
                          (daysLeft ?? 0) < 0 ? 'text-rose-700' : 'text-amber-800'
                        }`}
                      >
                        {(daysLeft ?? 0) < 0
                          ? `เกินกำหนด ${Math.abs(daysLeft ?? 0)} วัน`
                          : daysLeft === 0
                          ? 'ครบกำหนดวันนี้'
                          : `เหลือเวลา ${daysLeft} วัน`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(project.id);
                          setActiveSubTab('CASH_ADVANCE');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0F2C59] text-white font-bold cursor-pointer whitespace-nowrap"
                      >
                        จัดการส่งใช้เงินยืม
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 1: การ์ดสรุปยอดงบประมาณ 5 รายการ (tabular-nums, zero-pill clean surface) */}
      <section
        data-guide-step="2"
        data-guide-title="การ์ดสรุปยอดงบประมาณและการเงินโครงการ"
        data-guide-text="แสดงยอดรวมงบประมาณโครงการ ยอดที่อนุมัติแล้ว ยอดยืมเงินทดรอง ยอดเบิกจ่ายตามใบเสร็จจริง และยอดเงินเหลือที่ต้องส่งคืนคลัง"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 print:hidden"
      >
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-bold text-slate-500">1. งบประมาณทั้งหมด</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1 font-mono tabular-nums">
            ฿{kpiSummary.totalPlannedBudget.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            จำนวน {filteredProjects.length} โครงการ
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-bold text-emerald-700">2. ยอดอนุมัติ</div>
          <div className="text-xl font-extrabold text-emerald-800 mt-1 font-mono tabular-nums">
            ฿{kpiSummary.totalApprovedBudget.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            งบประมาณที่อนุมัติให้ดำเนินงาน
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-bold text-sky-700">3. ยอดยืมเงินทดรอง</div>
          <div className="text-xl font-extrabold text-sky-900 mt-1 font-mono tabular-nums">
            ฿{kpiSummary.totalBorrowed.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            สัญญายืมเงินทดรองจ่ายสะสม
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-bold text-amber-800">4. ยอดเบิกจ่ายจริง</div>
          <div className="text-xl font-extrabold text-amber-900 mt-1 font-mono tabular-nums">
            ฿{kpiSummary.totalActualSpent.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            รวมตามใบเสร็จค่าใช้จ่ายจริง
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs font-bold text-rose-700">5. ยอดเงินเหลือคืน</div>
          <div className="text-xl font-extrabold text-rose-800 mt-1 font-mono tabular-nums">
            ฿{kpiSummary.totalRemainingToReturn.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            ส่วนต่างรอส่งคืน / ปิดงวดยืม
          </div>
        </div>
      </section>

      {/* Filter Bar & Category Chips */}
      <section
        data-guide-step="3"
        data-guide-title="ค้นหาและแยกประเภทโครงการ 6 หมวดหมู่"
        data-guide-text="กรองโครงการตามประเภททั้ง 6 หมวดหมู่ (กีฬาภายใน, ฝึกอบรม, ทดสอบมาตรฐานวิชาชีพ, นอกห้องเรียน, นอกกรอบ และอื่นๆ) รวมถึงสถานะอนุมัติ"
        className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 print:hidden"
      >
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัสโครงการ ชื่อโครงการ ผู้รับผิดชอบ หรือกลุ่มงาน..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white"
            />
          </div>

          <select
            value={selectedStatusFilter}
            onChange={(e) => setSelectedStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 cursor-pointer"
          >
            <option value="ALL">ทุกสถานะอนุมัติ</option>
            <option value="PENDING_APPROVAL">รออนุมัติโครงการ</option>
            <option value="APPROVED">อนุมัติโครงการแล้ว</option>
            <option value="REVISION_REQUIRED">ส่งกลับแก้ไข</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              selectedCategory === 'ALL'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            ทุกประเภท ({projects.length})
          </button>
          {PROJECT_CATEGORY_OPTIONS.map((cat) => {
            const count = projects.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-[#0F2C59] text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Workspace: Left Project Registry List + Right Lifecycle Tabs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 print:hidden">
        {/* Left Column: ทะเบียนคุมโครงการ */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <span className="text-sm font-extrabold text-slate-900">
              ทะเบียนคุมโครงการ ({filteredProjects.length})
            </span>
            <span className="text-xs text-slate-500">คลิกเลือกรายการเพื่อจัดการ</span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
            {filteredProjects.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <div>ไม่พบโครงการที่ตรงกับเงื่อนไขการค้นหา</div>
                {!isReadOnlyUser && (
                  <button
                    type="button"
                    onClick={() => setIsProposalModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-[#0F2C59] text-white font-bold cursor-pointer"
                  >
                    + เสนอโครงการใหม่
                  </button>
                )}
              </div>
            ) : (
              filteredProjects.map((proj) => {
                const isSelected = selectedProject?.id === proj.id;
                const statusInfo = getApprovalLabel(proj.approval_status);
                const spent = (proj.receipts || []).reduce(
                  (acc, r) => acc + Number(r.amount || 0),
                  0
                );
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => setSelectedProjectId(proj.id)}
                    className={`w-full text-left p-4 transition cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50/80'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-[#0F2C59]">
                        {proj.project_code} · {proj.category}
                      </span>
                      <span className={`font-bold ${statusInfo.textClass}`}>
                        {statusInfo.label}
                      </span>
                    </div>

                    <div className="text-sm font-extrabold text-slate-900 mt-1 leading-snug">
                      {proj.title}
                    </div>

                    <div className="text-xs text-slate-600 mt-1.5 flex items-center justify-between gap-2">
                      <span className="truncate">
                        ผู้รับผิดชอบ: {proj.responsible_person}
                      </span>
                      <span className="font-mono font-bold text-slate-800 tabular-nums shrink-0">
                        ฿{proj.planned_budget.toLocaleString()}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0F2C59] transition-all"
                          style={{ width: `${proj.progress_percent}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono font-bold text-slate-700 tabular-nums">
                        {proj.progress_percent}%
                      </span>
                      <span className="text-[11px] text-slate-400">·</span>
                      <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                        จ่ายจริง ฿{spent.toLocaleString()}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Lifecycle Detail & 4 Operational Sub-Tabs */}
        <div className="xl:col-span-7 space-y-4">
          {!selectedProject ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              กรุณาเลือกโครงการจากทะเบียนคุมด้านซ้าย
            </div>
          ) : (
            <>
              {/* Segmented Lifecycle Navigation Tabs */}
              <div
                data-guide-step="4"
                data-guide-title="สลับขั้นตอนบริหารโครงการ 4 ด้าน"
                data-guide-text="ใช้แถบเมนูนี้เพื่อสลับทำงานระหว่าง 1) เสนอและอนุมัติโครงการ 2) ยืมเงิน/ใบเสร็จ/ส่งใช้เงินยืม 3) คลังภาพและความคืบหน้า 4) ประเมินผลและรายงาน A4"
                className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center gap-1.5"
              >
                {(
                  [
                    {
                      id: 'REGISTRY_APPROVAL',
                      label: '1. รายละเอียด & อนุมัติโครงการ',
                      icon: UserCheck,
                    },
                    {
                      id: 'CASH_ADVANCE',
                      label: '2. ยืมเงิน / ใบเสร็จ / ส่งใช้เงินยืม',
                      icon: Wallet,
                    },
                    {
                      id: 'PROGRESS_PHOTOS',
                      label: '3. ความคืบหน้า & คลังรูปภาพ',
                      icon: Camera,
                    },
                    {
                      id: 'EVALUATION_REPORT',
                      label: '4. ประเมินผล & รายงาน A4',
                      icon: BarChart3,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveSubTab(tab.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#0F2C59] text-white'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Project Title Strip */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-500">
                      {selectedProject.project_code} · {selectedProject.category} ·{' '}
                      {selectedProject.department_name}
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
                      {selectedProject.title}
                    </h2>
                  </div>
                  <div
                    className={`px-3 py-1 rounded-lg border text-xs font-extrabold whitespace-nowrap shrink-0 ${
                      getApprovalLabel(selectedProject.approval_status).bgClass
                    } ${getApprovalLabel(selectedProject.approval_status).textClass}`}
                  >
                    {getApprovalLabel(selectedProject.approval_status).label}
                  </div>
                </div>
              </div>

              {/* TAB 1: Proposal & Approval Workflow */}
              {activeSubTab === 'REGISTRY_APPROVAL' && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 font-bold text-xs">
                        ผู้รับผิดชอบโครงการ
                      </div>
                      <div className="font-extrabold text-slate-900 mt-0.5">
                        {selectedProject.responsible_person}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 font-bold text-xs flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>ระยะเวลาดำเนินโครงการ</span>
                      </div>
                      <div className="font-extrabold text-slate-900 mt-0.5">
                        {formatThaiDate(selectedProject.start_date)} –{' '}
                        {formatThaiDate(selectedProject.end_date)}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 sm:col-span-2">
                      <div className="text-slate-500 font-bold text-xs">
                        วัตถุประสงค์โครงการ
                      </div>
                      <div className="text-slate-800 mt-1 leading-relaxed">
                        {selectedProject.objective || '-'}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 sm:col-span-2">
                      <div className="text-slate-500 font-bold text-xs">
                        ตัวชี้วัดความสำเร็จ (KPI Target)
                      </div>
                      <div className="text-slate-900 font-semibold mt-1 leading-relaxed">
                        {selectedProject.kpi_target}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 font-bold text-xs">
                        แผนงบประมาณที่เสนอ
                      </div>
                      <div className="font-mono font-extrabold text-slate-900 mt-0.5 tabular-nums">
                        ฿{selectedProject.planned_budget.toLocaleString()}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500 font-bold text-xs">
                        ยอดงบประมาณที่อนุมัติ
                      </div>
                      <div className="font-mono font-extrabold text-emerald-800 mt-0.5 tabular-nums">
                        ฿{selectedProject.approved_budget.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* สายการพิจารณาอนุมัติ */}
                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <div className="text-sm font-extrabold text-slate-900">
                      สายการพิจารณาอนุมัติโครงการ (รออนุมัติ → อนุมัติโครงการ / ส่งกลับแก้ไข)
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                      <div>
                        <span className="font-bold">บันทึกผลการพิจารณา: </span>
                        {selectedProject.approval_note || '-'}
                      </div>
                      {selectedProject.approved_by && (
                        <div>
                          <span className="font-bold">ผู้พิจารณา: </span>
                          {selectedProject.approved_by} (
                          {formatThaiDate(selectedProject.approved_at)})
                        </div>
                      )}
                    </div>

                    {!isReadOnlyUser && (
                      <div className="space-y-3">
                        <input
                          type="text"
                          value={approvalDecisionNote}
                          onChange={(e) => setApprovalDecisionNote(e.target.value)}
                          placeholder="ระบุความเห็น/ข้อเสนอแนะของผู้พิจารณา หรือหมายเหตุการแก้ไข..."
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          {canApprove && (
                            <>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  handleUpdateApprovalStatus(
                                    selectedProject.id,
                                    'APPROVED'
                                  )
                                }
                                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>อนุมัติโครงการ</span>
                              </button>

                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  handleUpdateApprovalStatus(
                                    selectedProject.id,
                                    'REVISION_REQUIRED'
                                  )
                                }
                                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-4 h-4" />
                                <span>ส่งกลับแก้ไข</span>
                              </button>
                            </>
                          )}

                          {selectedProject.approval_status === 'REVISION_REQUIRED' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                handleUpdateApprovalStatus(
                                  selectedProject.id,
                                  'PENDING_APPROVAL'
                                )
                              }
                              className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Clock className="w-4 h-4" />
                              <span>ส่งเรื่องขออนุมัติอีกครั้ง</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: Cash Advance, Receipts & Settlement */}
              {activeSubTab === 'CASH_ADVANCE' && (
                <div className="space-y-4">
                  {/* Settlement Summary Strip */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          สรุปสถานะการยืมเงินและส่งใช้เงินยืมโครงการ
                        </h3>
                        <p className="text-xs text-slate-500">
                          คำนวณยอดเงินคงเหลือส่งคืน หรือขอเบิกเพิ่มจากใบเสร็จรับเงินจริงอัตโนมัติ
                        </p>
                      </div>
                      {selectedProject.cash_advance && (
                        <button
                          type="button"
                          onClick={() => setPrintMode('CASH_SETTLEMENT_A4')}
                          className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="w-4 h-4" />
                          <span>พิมพ์ใบสำคัญส่งใช้เงินยืม (A4)</span>
                        </button>
                      )}
                    </div>

                    {selectedProject.cash_advance ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-xs text-slate-500 font-bold">
                            ยอดเงินยืมทดรอง ({selectedProject.cash_advance.advance_no})
                          </div>
                          <div className="text-lg font-extrabold text-[#0F2C59] font-mono tabular-nums mt-0.5">
                            ฿{selectedProject.cash_advance.borrowed_amount.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-1">
                            ครบกำหนดส่งใช้:{' '}
                            {formatThaiDate(selectedProject.cash_advance.due_date)}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-xs text-slate-500 font-bold">
                            รวมจ่ายจริงตามใบเสร็จ ({selectedProject.receipts.length} ใบ)
                          </div>
                          <div className="text-lg font-extrabold text-amber-800 font-mono tabular-nums mt-0.5">
                            ฿{selectedProjectReceiptsSum.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-1">
                            บันทึกข้อมูลพร้อมใบเสร็จแล้ว
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-xs text-slate-500 font-bold">
                            {selectedProjectSettlementDiff > 0
                              ? 'ยอดเงินเหลือต้องส่งคืนคลัง'
                              : selectedProjectSettlementDiff < 0
                              ? 'ยอดเงินที่ต้องขอเบิกเพิ่ม'
                              : 'ยอดส่งใช้พอดีกับเงินยืม'}
                          </div>
                          <div
                            className={`text-lg font-extrabold font-mono tabular-nums mt-0.5 ${
                              selectedProjectSettlementDiff > 0
                                ? 'text-emerald-800'
                                : selectedProjectSettlementDiff < 0
                                ? 'text-rose-700'
                                : 'text-slate-900'
                            }`}
                          >
                            ฿{Math.abs(selectedProjectSettlementDiff).toLocaleString()}
                          </div>
                          <div className="text-[11px] font-bold mt-1 text-slate-700">
                            {selectedProject.cash_advance.settlement_status === 'OPEN'
                              ? 'สถานะ: อยู่ระหว่างรวบรวมส่งใช้'
                              : selectedProject.cash_advance.settled_note ||
                                'สถานะ: ปิดยอดส่งใช้เงินยืมแล้ว'}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        โครงการนี้ยังไม่มีสัญญาคำขอยืมเงินทดรองจ่าย สามารถบันทึกคำขอยืมเงินได้จากแบบฟอร์มด้านล่าง
                      </div>
                    )}

                    {!isReadOnlyUser &&
                      selectedProject.cash_advance &&
                      selectedProject.cash_advance.settlement_status === 'OPEN' && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={handleConfirmSettlement}
                            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <ArrowRightLeft className="w-4 h-4" />
                            <span>ยืนยันปิดยอดและส่งใช้เงินยืมโครงการ</span>
                          </button>
                        </div>
                      )}
                  </div>

                  {/* Form: บันทึกคำขอยืมเงินทดรองจ่าย */}
                  {!isReadOnlyUser && (
                    <form
                      onSubmit={handleSaveCashAdvance}
                      className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                    >
                      <div className="text-sm font-extrabold text-slate-900">
                        {selectedProject.cash_advance
                          ? 'แก้ไข/อัปเดตสัญญาคำขอยืมเงินทดรองจ่าย'
                          : 'บันทึกคำขอยืมเงินทดรองจ่ายโครงการ'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            ชื่อผู้ขอยืมเงิน
                          </label>
                          <input
                            type="text"
                            required
                            value={advBorrower}
                            onChange={(e) => setAdvBorrower(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            จำนวนเงินยืมทดรอง (บาท)
                          </label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={advAmount}
                            onChange={(e) => setAdvAmount(e.target.value)}
                            placeholder="เช่น 50000"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            วันที่รับเงินยืม
                          </label>
                          <input
                            type="date"
                            required
                            value={advBorrowDate}
                            onChange={(e) => setAdvBorrowDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            วันครบกำหนดส่งใช้เงินยืม
                          </label>
                          <input
                            type="date"
                            required
                            value={advDueDate}
                            onChange={(e) => setAdvDueDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            วัตถุประสงค์การยืมเงิน
                          </label>
                          <input
                            type="text"
                            value={advPurpose}
                            onChange={(e) => setAdvPurpose(e.target.value)}
                            placeholder="เช่น ยืมเงินทดรองจ่ายค่าวัสดุอุปกรณ์และค่าใช้สอยในการดำเนินโครงการ"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        บันทึกคำขอยืมเงินทดรองจ่าย
                      </button>
                    </form>
                  )}

                  {/* Form & List: ใบเสร็จค่าใช้จ่ายจริง */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                    <div className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-[#0F2C59]" />
                      <span>รายการใบเสร็จค่าใช้จ่ายจริง ({selectedProject.receipts.length} รายการ)</span>
                    </div>

                    {!isReadOnlyUser && (
                      <form
                        onSubmit={handleAddReceipt}
                        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200"
                      >
                        <input
                          type="text"
                          value={rcpNo}
                          onChange={(e) => setRcpNo(e.target.value)}
                          placeholder="เลขที่ใบเสร็จ (เช่น INV-001)"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="date"
                          value={rcpDate}
                          onChange={(e) => setRcpDate(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={rcpVendor}
                          onChange={(e) => setRcpVendor(e.target.value)}
                          placeholder="ร้านค้า / ผู้รับเงิน"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={rcpDesc}
                          onChange={(e) => setRcpDesc(e.target.value)}
                          placeholder="รายละเอียดค่าใช้จ่ายตามใบเสร็จ *"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:col-span-2"
                        />
                        <input
                          type="number"
                          min={1}
                          required
                          value={rcpAmount}
                          onChange={(e) => setRcpAmount(e.target.value)}
                          placeholder="จำนวนเงิน (บาท) *"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                        />
                        <input
                          type="text"
                          value={rcpCategory}
                          onChange={(e) => setRcpCategory(e.target.value)}
                          placeholder="หมวดค่าใช้จ่าย"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:col-span-2"
                        />
                        <button
                          type="submit"
                          disabled={saving}
                          className="px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          + เพิ่มใบเสร็จค่าใช้จ่าย
                        </button>
                      </form>
                    )}

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 pr-3 font-bold">เลขที่ / วันที่</th>
                            <th className="py-2 pr-3 font-bold">รายการ / ร้านค้า</th>
                            <th className="py-2 pr-3 font-bold">หมวด</th>
                            <th className="py-2 text-right font-bold">จำนวนเงิน (บาท)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedProject.receipts.length === 0 ? (
                            <tr>
                              <td
                                colSpan={4}
                                className="py-6 text-center text-slate-400"
                              >
                                ยังไม่มีรายการใบเสร็จค่าใช้จ่ายจริง
                              </td>
                            </tr>
                          ) : (
                            selectedProject.receipts.map((rcp) => (
                              <tr key={rcp.id}>
                                <td className="py-2.5 pr-3 whitespace-nowrap">
                                  <div className="font-mono font-bold text-slate-900">
                                    {rcp.receipt_no}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {formatThaiDate(rcp.receipt_date)}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <div className="font-bold text-slate-900">
                                    {rcp.description}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {rcp.vendor_name}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3 text-slate-600">
                                  {rcp.category}
                                </td>
                                <td className="py-2.5 text-right font-mono font-extrabold text-slate-900 tabular-nums">
                                  ฿{rcp.amount.toLocaleString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Progress Tracking & Activity Photo Gallery */}
              {activeSubTab === 'PROGRESS_PHOTOS' && (
                <div className="space-y-4">
                  {/* Progress Updater */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-[#0F2C59]" />
                        <span>อัปเดตความคืบหน้าโครงการ (%)</span>
                      </div>
                      <span className="text-xl font-extrabold font-mono text-[#0F2C59] tabular-nums">
                        {progressInput}%
                      </span>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      disabled={isReadOnlyUser}
                      value={progressInput}
                      onChange={(e) => setProgressInput(Number(e.target.value))}
                      className="w-full accent-[#0F2C59] cursor-pointer"
                    />

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        disabled={isReadOnlyUser}
                        value={progressNoteInput}
                        onChange={(e) => setProgressNoteInput(e.target.value)}
                        placeholder="สรุปรายละเอียดความก้าวหน้าล่าสุด..."
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                      />
                      {!isReadOnlyUser && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleSaveProgress}
                          className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          บันทึกความคืบหน้า
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Activity Photo Upload & Gallery */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                    <div className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#0F2C59]" />
                      <span>
                        คลังรูปภาพระหว่างดำเนินโครงการ ({selectedProject.photos.length} ภาพ)
                      </span>
                    </div>

                    {!isReadOnlyUser && (
                      <form
                        onSubmit={handleUploadPhoto}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-400 bg-white hover:bg-sky-50 text-xs font-bold text-[#0F2C59] cursor-pointer">
                            <Upload className="w-4 h-4" />
                            <span>
                              {photoPreviewDataUrl
                                ? 'เลือกรูปภาพใหม่'
                                : 'อัปโหลดรูปภาพกิจกรรม'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handlePhotoFileChange}
                              className="hidden"
                            />
                          </label>
                          <input
                            type="date"
                            value={photoDate}
                            onChange={(e) => setPhotoDate(e.target.value)}
                            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                          />
                          <input
                            type="text"
                            required
                            value={photoCaption}
                            onChange={(e) => setPhotoCaption(e.target.value)}
                            placeholder="คำบรรยายภาพกิจกรรม *"
                            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                          />
                        </div>

                        {photoPreviewDataUrl && (
                          <div className="flex items-center gap-3">
                            <img
                              src={photoPreviewDataUrl}
                              alt="ตัวอย่างรูปภาพ"
                              referrerPolicy="no-referrer"
                              className="w-24 h-16 object-cover rounded-lg border border-slate-300"
                            />
                            <button
                              type="submit"
                              disabled={saving}
                              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              บันทึกรูปภาพเข้าคลัง
                            </button>
                          </div>
                        )}
                      </form>
                    )}

                    {selectedProject.photos.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">
                        ยังไม่มีรูปภาพกิจกรรมในโครงการนี้
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {selectedProject.photos.map((ph) => (
                          <div
                            key={ph.id}
                            className="border border-slate-200 rounded-xl overflow-hidden bg-white"
                          >
                            <button
                              type="button"
                              onClick={() => setLightboxPhotoUrl(ph.image_data_url)}
                              className="w-full block cursor-pointer"
                            >
                              <img
                                src={ph.image_data_url}
                                alt={ph.caption}
                                referrerPolicy="no-referrer"
                                className="w-full h-44 object-cover bg-slate-100"
                              />
                            </button>
                            <div className="p-3 flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900">
                                  {ph.caption}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  วันที่ {formatThaiDate(ph.activity_date)} · โดย{' '}
                                  {ph.uploaded_by}
                                </div>
                              </div>
                              {!isReadOnlyUser && (
                                <button
                                  type="button"
                                  onClick={() => handleDeletePhoto(ph.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                                  title="ลบรูปภาพ"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: Satisfaction Evaluation (Mean, S.D., %) & Auto A4 Report */}
              {activeSubTab === 'EVALUATION_REPORT' && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        ระบบประเมินผลความพึงพอใจโครงการ (ค่าเฉลี่ย, S.D., ร้อยละ)
                      </h3>
                      <p className="text-xs text-slate-500">
                        ระบุจำนวนผู้ตอบแบบประเมินระดับ 5 ถึง 1 ระบบจะคำนวณค่าสถิติและนำไปสร้างเล่มรายงาน A4 โดยอัตโนมัติ
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrintMode('EXECUTIVE_REPORT_A4')}
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-4 h-4" />
                      <span>สร้างรายงานผลการดำเนินโครงการ (Print / PDF A4)</span>
                    </button>
                  </div>

                  {/* Live Computed Statistical Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-500">
                        ผู้ตอบแบบประเมิน
                      </div>
                      <div className="text-lg font-extrabold text-slate-900 font-mono tabular-nums">
                        {liveEvalPreview.maxN} คน
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-500">
                        ค่าเฉลี่ยรวม (Mean)
                      </div>
                      <div className="text-lg font-extrabold text-[#0F2C59] font-mono tabular-nums">
                        {liveEvalPreview.mean.toFixed(2)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-500">
                        ส่วนเบี่ยงเบน (S.D.)
                      </div>
                      <div className="text-lg font-extrabold text-slate-900 font-mono tabular-nums">
                        {liveEvalPreview.sd.toFixed(2)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-500">
                        ร้อยละ / ระดับผล
                      </div>
                      <div className="text-lg font-extrabold text-emerald-800 font-mono tabular-nums">
                        {liveEvalPreview.percent.toFixed(1)}% ({liveEvalPreview.level})
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleSaveEvaluation} className="space-y-4">
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <tr>
                            <th className="p-2.5 font-bold min-w-[220px]">
                              ประเด็นการประเมิน
                            </th>
                            <th className="p-2 text-center font-bold">5 (มากที่สุด)</th>
                            <th className="p-2 text-center font-bold">4 (มาก)</th>
                            <th className="p-2 text-center font-bold">3 (ปานกลาง)</th>
                            <th className="p-2 text-center font-bold">2 (น้อย)</th>
                            <th className="p-2 text-center font-bold">1 (น้อยสุด)</th>
                            <th className="p-2 text-right font-bold">Mean</th>
                            <th className="p-2 text-right font-bold">S.D.</th>
                            <th className="p-2 text-right font-bold">ร้อยละ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {liveEvalPreview.computed.map((cr, idx) => (
                            <tr key={cr.id}>
                              <td className="p-2">
                                <input
                                  type="text"
                                  disabled={isReadOnlyUser}
                                  value={cr.topic}
                                  onChange={(e) =>
                                    updateCriterionTopic(idx, e.target.value)
                                  }
                                  className="w-full px-2 py-1 rounded border border-slate-200 text-xs"
                                />
                              </td>
                              {(
                                [
                                  'count_5',
                                  'count_4',
                                  'count_3',
                                  'count_2',
                                  'count_1',
                                ] as const
                              ).map((fld) => (
                                <td key={fld} className="p-1.5 text-center">
                                  <input
                                    type="number"
                                    min={0}
                                    disabled={isReadOnlyUser}
                                    value={cr[fld]}
                                    onChange={(e) =>
                                      updateCriterionCount(idx, fld, e.target.value)
                                    }
                                    className="w-14 px-1.5 py-1 rounded border border-slate-200 text-center font-mono text-xs"
                                  />
                                </td>
                              ))}
                              <td className="p-2 text-right font-mono font-bold tabular-nums">
                                {cr.mean.toFixed(2)}
                              </td>
                              <td className="p-2 text-right font-mono tabular-nums">
                                {cr.sd.toFixed(2)}
                              </td>
                              <td className="p-2 text-right font-mono font-bold text-emerald-800 tabular-nums">
                                {cr.percent.toFixed(1)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {!isReadOnlyUser && (
                      <button
                        type="button"
                        onClick={addEvalCriterionRow}
                        className="text-xs font-bold text-[#0F2C59] hover:underline cursor-pointer"
                      >
                        + เพิ่มหัวข้อประเมิน
                      </button>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          จุดเด่น / ผลสำเร็จของโครงการ
                        </label>
                        <textarea
                          rows={2}
                          disabled={isReadOnlyUser}
                          value={evalStrengths}
                          onChange={(e) => setEvalStrengths(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          ข้อเสนอแนะเพื่อพัฒนาต่อยอด
                        </label>
                        <textarea
                          rows={2}
                          disabled={isReadOnlyUser}
                          value={evalSuggestions}
                          onChange={(e) => setEvalSuggestions(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                        />
                      </div>
                    </div>

                    {!isReadOnlyUser && (
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        คำนวณสถิติและบันทึกผลประเมิน
                      </button>
                    )}
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal: เสนอขออนุมัติโครงการใหม่ */}
      {isProposalModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 print:hidden"
          onClick={() => setIsProposalModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#0F2C59] text-white flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                แบบฟอร์มเสนอขออนุมัติโครงการ (Proposal & Approval)
              </h3>
              <button
                type="button"
                onClick={() => setIsProposalModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateProposal}
              className="p-5 overflow-y-auto space-y-3.5 text-xs sm:text-sm"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ชื่อโครงการ *
                </label>
                <input
                  type="text"
                  required
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  placeholder="ระบุชื่อโครงการ..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ประเภทโครงการ *
                  </label>
                  <select
                    value={propCategory}
                    onChange={(e) =>
                      setPropCategory(e.target.value as ProjectCategoryType)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    {PROJECT_CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    กลุ่มงานที่รับผิดชอบ
                  </label>
                  <select
                    value={propDept}
                    onChange={(e) => setPropDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  >
                    {DEPARTMENT_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ผู้รับผิดชอบโครงการ
                  </label>
                  <input
                    type="text"
                    required
                    value={propResponsible}
                    onChange={(e) => setPropResponsible(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    วันที่เริ่มต้น
                  </label>
                  <input
                    type="date"
                    value={propStartDate}
                    onChange={(e) => setPropStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    วันที่สิ้นสุด
                  </label>
                  <input
                    type="date"
                    value={propEndDate}
                    onChange={(e) => setPropEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  แผนงบประมาณ (บาท) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={propBudget}
                  onChange={(e) => setPropBudget(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ตัวชี้วัดความสำเร็จ (KPI) *
                </label>
                <input
                  type="text"
                  required
                  value={propKpi}
                  onChange={(e) => setPropKpi(e.target.value)}
                  placeholder="เช่น ผู้เรียนเข้าร่วมไม่น้อยกว่าร้อยละ 85 และมีความพึงพอใจระดับมากขึ้นไป"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  วัตถุประสงค์ของโครงการ
                </label>
                <textarea
                  rows={2}
                  value={propObjective}
                  onChange={(e) => setPropObjective(e.target.value)}
                  placeholder="อธิบายวัตถุประสงค์และผลที่คาดว่าจะได้รับ..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProposalModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  ยื่นเสนอขออนุมัติโครงการ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Photo Preview */}
      {lightboxPhotoUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4 print:hidden"
          onClick={() => setLightboxPhotoUrl(null)}
        >
          <img
            src={lightboxPhotoUrl}
            alt="ภาพกิจกรรมขนาดใหญ่"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85dvh] rounded-2xl shadow-2xl border border-white/20"
          />
        </div>
      )}

      {/* A4 Print Modal 1: ใบสำคัญส่งใช้เงินยืมโครงการขนาด A4 */}
      {printMode === 'CASH_SETTLEMENT_A4' && selectedProject && selectedProject.cash_advance && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 overflow-y-auto p-3 sm:p-6 print:static print:bg-white print:p-0">
          <div className="max-w-[210mm] mx-auto bg-white rounded-2xl shadow-2xl p-6 sm:p-10 print:shadow-none print:rounded-none print:p-0 text-slate-900">
            <div className="flex justify-end gap-2 mb-4 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-[#0F2C59] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์ใบสำคัญส่งใช้เงินยืม (A4)</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('NONE')}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>

            <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                  onError={handleCollegeLogoError}
                  alt="ตราสัญลักษณ์วิทยาลัยฯ"
                  className="w-14 h-14 object-contain"
                />
                <div>
                  <div className="text-base font-extrabold">
                    ใบสำคัญส่งใช้เงินยืมทดรองจ่ายโครงการ
                  </div>
                  <div className="text-xs text-slate-700">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง · สังกัดองค์การบริหารส่วนจังหวัดระยอง
                  </div>
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="font-mono font-bold">
                  เลขที่สัญญายืม: {selectedProject.cash_advance.advance_no}
                </div>
                <div>รหัสโครงการ: {selectedProject.project_code}</div>
              </div>
            </div>

            <div className="mt-4 text-xs space-y-1.5 leading-relaxed">
              <div>
                <strong>ชื่อโครงการ:</strong> {selectedProject.title}
              </div>
              <div>
                <strong>ผู้ยืมเงิน / ผู้รับผิดชอบ:</strong>{' '}
                {selectedProject.cash_advance.borrower_name} ·{' '}
                <strong>สังกัด:</strong> {selectedProject.department_name}
              </div>
              <div>
                <strong>วันที่ยืม:</strong>{' '}
                {formatThaiDate(selectedProject.cash_advance.borrow_date)} ·{' '}
                <strong>ครบกำหนดส่งใช้:</strong>{' '}
                {formatThaiDate(selectedProject.cash_advance.due_date)}
              </div>
            </div>

            <table className="w-full mt-5 text-xs border border-slate-800 border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 p-2 text-center w-12">ที่</th>
                  <th className="border border-slate-800 p-2 text-left">เลขที่ / วันที่ใบเสร็จ</th>
                  <th className="border border-slate-800 p-2 text-left">รายการค่าใช้จ่ายจริง</th>
                  <th className="border border-slate-800 p-2 text-right w-32">จำนวนเงิน (บาท)</th>
                </tr>
              </thead>
              <tbody>
                {selectedProject.receipts.map((r, i) => (
                  <tr key={r.id}>
                    <td className="border border-slate-800 p-2 text-center">{i + 1}</td>
                    <td className="border border-slate-800 p-2">
                      {r.receipt_no} ({formatThaiDate(r.receipt_date)})
                    </td>
                    <td className="border border-slate-800 p-2">
                      {r.description} — {r.vendor_name}
                    </td>
                    <td className="border border-slate-800 p-2 text-right font-mono tabular-nums">
                      {r.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
                <tr className="font-bold bg-slate-50">
                  <td colSpan={3} className="border border-slate-800 p-2 text-right">
                    1. จำนวนเงินยืมทดรองจ่ายทั้งสิ้น
                  </td>
                  <td className="border border-slate-800 p-2 text-right font-mono tabular-nums">
                    {selectedProject.cash_advance.borrowed_amount.toLocaleString('th-TH', {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
                <tr className="font-bold bg-slate-50">
                  <td colSpan={3} className="border border-slate-800 p-2 text-right">
                    2. รวมค่าใช้จ่ายจริงตามหลักฐานใบเสร็จ
                  </td>
                  <td className="border border-slate-800 p-2 text-right font-mono tabular-nums">
                    {selectedProjectReceiptsSum.toLocaleString('th-TH', {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
                <tr className="font-extrabold bg-slate-100">
                  <td colSpan={3} className="border border-slate-800 p-2 text-right">
                    3.{' '}
                    {selectedProjectSettlementDiff >= 0
                      ? 'คงเหลือเงินสดส่งคืนคลังวิทยาลัยฯ'
                      : 'ขอเบิกเงินทดรองจ่ายเพิ่มเติม'}
                  </td>
                  <td className="border border-slate-800 p-2 text-right font-mono tabular-nums">
                    {Math.abs(selectedProjectSettlementDiff).toLocaleString('th-TH', {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="grid grid-cols-3 gap-6 mt-12 text-center text-xs">
              <div>
                <div className="pt-8 border-t border-slate-500">
                  ({selectedProject.cash_advance.borrower_name})
                </div>
                <div className="text-slate-600 mt-0.5">ผู้ยืม / ผู้ส่งใช้เงินยืม</div>
              </div>
              <div>
                <div className="pt-8 border-t border-slate-500">
                  (....................................................)
                </div>
                <div className="text-slate-600 mt-0.5">เจ้าหน้าที่การเงิน / ผู้ตรวจรับ</div>
              </div>
              <div>
                <div className="pt-8 border-t border-slate-500">
                  (....................................................)
                </div>
                <div className="text-slate-600 mt-0.5">ผู้อำนวยการวิทยาลัยฯ / ผู้อนุมัติ</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A4 Print Modal 2: รายงานผลการดำเนินโครงการ (Auto Report A4) */}
      {printMode === 'EXECUTIVE_REPORT_A4' && selectedProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 overflow-y-auto p-3 sm:p-6 print:static print:bg-white print:p-0">
          <div className="max-w-[210mm] mx-auto bg-white rounded-2xl shadow-2xl p-6 sm:p-10 print:shadow-none print:rounded-none print:p-0 text-slate-900 space-y-5">
            <div className="flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>พิมพ์ / บันทึก PDF (A4)</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('NONE')}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>

            {/* Official Header */}
            <div className="border-b-2 border-[#0F2C59] pb-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                  onError={handleCollegeLogoError}
                  alt="ตราสัญลักษณ์วิทยาลัยฯ"
                  className="w-14 h-14 object-contain"
                />
                <img
                  src={PAO_RAYONG_LOGO_SRC}
                  data-supabase-src={SUPABASE_PAO_LOGO_URL}
                  onError={handlePaoLogoError}
                  alt="ตราสัญลักษณ์ อบจ.ระยอง"
                  className="w-12 h-12 object-contain"
                />
                <div>
                  <div className="text-base font-extrabold text-[#0F2C59]">
                    รายงานผลการดำเนินโครงการ (Executive Project Report)
                  </div>
                  <div className="text-xs text-slate-700">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง · สังกัดองค์การบริหารส่วนจังหวัดระยอง
                  </div>
                </div>
              </div>
              <div className="text-right text-xs font-mono">
                <div className="font-bold">{selectedProject.project_code}</div>
                <div>ปีงบประมาณ {selectedProject.fiscal_year}</div>
              </div>
            </div>

            {/* 1. ข้อมูลโครงการ */}
            <div className="space-y-1.5 text-xs leading-relaxed">
              <div className="text-sm font-extrabold text-[#0F2C59]">
                ส่วนที่ 1 ข้อมูลทั่วไปและผลสำเร็จตามตัวชี้วัด
              </div>
              <div>
                <strong>ชื่อโครงการ:</strong> {selectedProject.title}
              </div>
              <div>
                <strong>ประเภทโครงการ:</strong> {selectedProject.category} ·{' '}
                <strong>กลุ่มงาน:</strong> {selectedProject.department_name}
              </div>
              <div>
                <strong>ผู้รับผิดชอบ:</strong> {selectedProject.responsible_person} ·{' '}
                <strong>ระยะเวลา:</strong> {formatThaiDate(selectedProject.start_date)}{' '}
                – {formatThaiDate(selectedProject.end_date)}
              </div>
              <div>
                <strong>ตัวชี้วัด KPI:</strong> {selectedProject.kpi_target}
              </div>
              <div>
                <strong>ความคืบหน้าการดำเนินงาน:</strong>{' '}
                {selectedProject.progress_percent}% ({selectedProject.progress_note})
              </div>
            </div>

            {/* 2. สรุปงบประมาณและการใช้จ่ายจริง */}
            <div className="space-y-2">
              <div className="text-sm font-extrabold text-[#0F2C59]">
                ส่วนที่ 2 สรุปงบประมาณและการเบิกจ่ายจริง
              </div>
              <table className="w-full text-xs border border-slate-400 border-collapse">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-400 p-2 text-left">รายการงบประมาณ</th>
                    <th className="border border-slate-400 p-2 text-right w-40">จำนวนเงิน (บาท)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-400 p-2">งบประมาณที่เสนอขออนุมัติ</td>
                    <td className="border border-slate-400 p-2 text-right font-mono tabular-nums">
                      {selectedProject.planned_budget.toLocaleString('th-TH', {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 p-2">ยอดงบประมาณที่อนุมัติ</td>
                    <td className="border border-slate-400 p-2 text-right font-mono tabular-nums">
                      {selectedProject.approved_budget.toLocaleString('th-TH', {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-400 p-2">ยอดยืมเงินทดรองจ่าย</td>
                    <td className="border border-slate-400 p-2 text-right font-mono tabular-nums">
                      {(selectedProject.cash_advance?.borrowed_amount || 0).toLocaleString(
                        'th-TH',
                        { minimumFractionDigits: 2 }
                      )}
                    </td>
                  </tr>
                  <tr className="font-bold">
                    <td className="border border-slate-400 p-2">
                      ยอดเบิกจ่ายจริงตามหลักฐานใบเสร็จ ({selectedProject.receipts.length} ใบ)
                    </td>
                    <td className="border border-slate-400 p-2 text-right font-mono tabular-nums">
                      {selectedProjectReceiptsSum.toLocaleString('th-TH', {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 3. สรุปผลการประเมินความพึงพอใจ */}
            <div className="space-y-2">
              <div className="text-sm font-extrabold text-[#0F2C59]">
                ส่วนที่ 3 ผลการประเมินความพึงพอใจโครงการ
              </div>
              {selectedProject.evaluation ? (
                <>
                  <div className="text-xs">
                    ผู้ตอบแบบประเมินจำนวน{' '}
                    <strong>{selectedProject.evaluation.respondent_count} คน</strong> ·
                    ค่าเฉลี่ยรวม{' '}
                    <strong>{selectedProject.evaluation.overall_mean.toFixed(2)}</strong> ·
                    ส่วนเบี่ยงเบนมาตรฐาน (S.D.){' '}
                    <strong>{selectedProject.evaluation.overall_sd.toFixed(2)}</strong> ·
                    คิดเป็นร้อยละ{' '}
                    <strong>{selectedProject.evaluation.overall_percent.toFixed(2)}%</strong>{' '}
                    (ระดับ{selectedProject.evaluation.satisfaction_level})
                  </div>
                  <table className="w-full text-xs border border-slate-400 border-collapse">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="border border-slate-400 p-2 text-left">หัวข้อประเมิน</th>
                        <th className="border border-slate-400 p-2 text-right w-20">ค่าเฉลี่ย</th>
                        <th className="border border-slate-400 p-2 text-right w-20">S.D.</th>
                        <th className="border border-slate-400 p-2 text-right w-20">ร้อยละ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedProject.evaluation.criteria.map((c) => (
                        <tr key={c.id}>
                          <td className="border border-slate-400 p-2">{c.topic}</td>
                          <td className="border border-slate-400 p-2 text-right font-mono tabular-nums">
                            {c.mean.toFixed(2)}
                          </td>
                          <td className="border border-slate-400 p-2 text-right font-mono tabular-nums">
                            {c.sd.toFixed(2)}
                          </td>
                          <td className="border border-slate-400 p-2 text-right font-mono tabular-nums">
                            {c.percent.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              ) : (
                <div className="text-xs text-slate-500">
                  ยังไม่มีการบันทึกผลการประเมินความพึงพอใจในระบบ
                </div>
              )}
            </div>

            {/* 4. ภาพประกอบกิจกรรม */}
            {selectedProject.photos.length > 0 && (
              <div className="space-y-2">
                <div className="text-sm font-extrabold text-[#0F2C59]">
                  ส่วนที่ 4 ภาพกิจกรรมประกอบรายงาน ({selectedProject.photos.length} ภาพ)
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {selectedProject.photos.slice(0, 4).map((ph) => (
                    <div
                      key={ph.id}
                      className="border border-slate-300 rounded-lg overflow-hidden"
                    >
                      <img
                        src={ph.image_data_url}
                        alt={ph.caption}
                        referrerPolicy="no-referrer"
                        className="w-full h-36 object-cover"
                      />
                      <div className="p-2 text-[11px]">
                        <div className="font-bold">{ph.caption}</div>
                        <div className="text-slate-500">
                          วันที่ {formatThaiDate(ph.activity_date)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Signature Blocks */}
            <div className="grid grid-cols-2 gap-10 pt-10 text-center text-xs">
              <div>
                <div className="pt-8 border-t border-slate-500">
                  ({selectedProject.responsible_person})
                </div>
                <div className="text-slate-600 mt-0.5">ผู้รับผิดชอบโครงการ / ผู้รายงาน</div>
              </div>
              <div>
                <div className="pt-8 border-t border-slate-500">
                  (....................................................)
                </div>
                <div className="text-slate-600 mt-0.5">
                  ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
