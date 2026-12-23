/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Full-Page View: กล่องข้อความแจ้งเตือนสถานะการดำเนินงาน (Smart Notification Center)
 * 1. แยก 3 แท็บชัดเจน: งานที่ดำเนินการเรียบร้อยแล้ว (สีเขียว) | งานที่ค้างอยู่/ยังไม่บันทึกข้อมูล (สีส้ม-แดง) | รายงานสรุปภาพรวม
 * 2. ระบบส่งรายงานตามสายบังคับบัญชา 3 ระดับ (ผู้รับผิดชอบ -> หัวหน้ากลุ่มงานทั้ง 5 กลุ่มงาน -> แอดมินหลัก)
 * 3. ปุ่ม [บันทึกดำเนินการเสร็จสิ้น] เปลี่ยนเป็นสีเขียว + รายงานผลให้หัวหน้ากลุ่มงานและแอดมินหลักทันที
 * 4. ตัวเลือกส่งออกสรุปรายงานแจ้งเตือนเข้า LINE / Telegram สำหรับหัวหน้ากลุ่มงานและแอดมินหลัก
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  BarChart3,
  Send,
  Search,
  RefreshCw,
  Check,
  Copy,
  ExternalLink,
  Plus,
  X,
  ArrowRight,
  Users,
  BookOpenCheck,
  FileSpreadsheet,
  PackageCheck,
  Award,
  Activity,
  ShieldAlert
} from 'lucide-react';
import { EnrichedAuthUser } from '../AuthLoginView.tsx';
import { AUTH_TOKEN_STORAGE_KEY } from '../../main.tsx';
import { SMART_NOTIFICATIONS_UPDATED_EVENT } from './SmartNotificationBell.tsx';
import { triggerTelegramBotHubModal } from '../TelegramBotHubModal.tsx';

type SmartTaskCategory =
  | 'TEACHER_CHECKIN'
  | 'STD02_UPLOAD'
  | 'INVENTORY_PROCUREMENT'
  | 'AVT_DOCUMENT'
  | 'USER_ANALYTICS';

interface EscalationRecipient {
  level: 1 | 2 | 3;
  role_label: string;
  recipient_name: string;
  recipient_username: string;
  notified_at: string;
  status: 'NOTIFIED' | 'REPORTED_COMPLETE';
}

interface SmartNotificationTask {
  id: string;
  task_code: string;
  category: SmartTaskCategory;
  category_label: string;
  title: string;
  description: string;
  status: 'COMPLETED' | 'PENDING' | 'OVERDUE';
  severity: 'HIGH' | 'MEDIUM' | 'NORMAL';
  department_id: string;
  department_name: string;
  assignee_name: string;
  assignee_username: string;
  assignee_position: string;
  department_head_name: string;
  department_head_username: string;
  super_admin_name: string;
  due_date: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  completed_by: string | null;
  completion_note: string | null;
  related_menu_tab: string;
  inactive_names?: string[];
  escalation_chain: EscalationRecipient[];
}

interface DepartmentSummaryItem {
  department_id: string;
  department_name: string;
  head_name: string;
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  pending_and_overdue: number;
  completion_rate: number;
  inactive_personnel_count: number;
}

interface CategorySummaryItem {
  category: SmartTaskCategory;
  label: string;
  related_menu_tab: string;
  total: number;
  completed: number;
  pending_and_overdue: number;
  overdue: number;
}

interface ExportLogItem {
  id: string;
  channel: 'LINE' | 'TELEGRAM';
  scope_label: string;
  department_id: string;
  pending_count: number;
  overdue_count: number;
  completed_count: number;
  delivery_mode: 'API_SENT' | 'READY_TO_SHARE';
  sent_by: string;
  sent_by_role: string;
  sent_at: string;
  message_preview: string;
}

interface SummaryData {
  tasks: SmartNotificationTask[];
  counts: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    pending_and_overdue: number;
    completion_rate: number;
  };
  department_summary: DepartmentSummaryItem[];
  category_summary: CategorySummaryItem[];
  export_logs: ExportLogItem[];
  can_export_external: boolean;
  viewer_scope: 'ALL_COLLEGE' | 'DEPARTMENT_HEAD' | 'STAFF';
  integration_status: {
    line_configured: boolean;
    telegram_configured: boolean;
  };
}

export interface SmartNotificationCenterViewProps {
  currentUser: EnrichedAuthUser;
  onNavigateToTab?: (tabId: string) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const FIVE_DEPARTMENTS = [
  { id: 'ALL', label: 'ทุกกลุ่มงาน (5 กลุ่มงาน)' },
  { id: 'dept-acad', label: 'กลุ่มงานวิชาการ' },
  { id: 'dept-resource', label: 'กลุ่มงานบริหารทรัพยากร' },
  { id: 'dept-plan', label: 'กลุ่มงานแผนและงบประมาณ' },
  { id: 'dept-student', label: 'กลุ่มงานพัฒนานักเรียน นักศึกษา' },
  { id: 'dept-strategy', label: 'กลุ่มงานกลยุทธ์และความร่วมมือ' }
];

const CATEGORY_OPTIONS: { id: 'ALL' | SmartTaskCategory; label: string }[] = [
  { id: 'ALL', label: 'ทุกหมวดหมู่งาน' },
  { id: 'TEACHER_CHECKIN', label: 'เช็คอินการสอนของครู' },
  { id: 'STD02_UPLOAD', label: 'อัปโหลดข้อมูล ศธ.02' },
  { id: 'INVENTORY_PROCUREMENT', label: 'ตรวจรับ/เบิกจ่ายพัสดุ' },
  { id: 'AVT_DOCUMENT', label: 'ส่งเอกสาร อวท.' },
  { id: 'USER_ANALYTICS', label: 'สถิติการเข้าใช้งานระบบ' }
];

function getAuthHeaders(): HeadersInit {
  const token =
    typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

function formatThaiDateTime(iso: string | null): string {
  if (!iso) return '-';
  try {
    return (
      new Date(iso).toLocaleString('th-TH', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }) + ' น.'
    );
  } catch {
    return iso;
  }
}

function CategoryIcon({ category, className }: { category: SmartTaskCategory; className?: string }) {
  switch (category) {
    case 'TEACHER_CHECKIN':
      return <BookOpenCheck className={className} />;
    case 'STD02_UPLOAD':
      return <FileSpreadsheet className={className} />;
    case 'INVENTORY_PROCUREMENT':
      return <PackageCheck className={className} />;
    case 'AVT_DOCUMENT':
      return <Award className={className} />;
    case 'USER_ANALYTICS':
      return <Activity className={className} />;
  }
}

export const SmartNotificationCenterView: React.FC<SmartNotificationCenterViewProps> = ({
  currentUser,
  onNavigateToTab,
  onShowToast
}) => {
  const [data, setData] = useState<SummaryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Main 3 Tabs requested by user
  const [activeTab, setActiveTab] = useState<'PENDING' | 'COMPLETED' | 'OVERVIEW'>('PENDING');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | SmartTaskCategory>('ALL');

  // Action states
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [escalatingId, setEscalatingId] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [expandedNoteTaskId, setExpandedNoteTaskId] = useState<string | null>(null);

  // LINE / Telegram Export Modal
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportChannel, setExportChannel] = useState<'LINE' | 'TELEGRAM'>('LINE');
  const [exportDeptId, setExportDeptId] = useState('ALL');
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{
    delivery_mode: 'API_SENT' | 'READY_TO_SHARE';
    formatted_message: string;
    line_share_url: string;
    telegram_share_url: string;
  } | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  // Create New Task Alert Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [newTaskForm, setNewTaskForm] = useState({
    title: '',
    description: '',
    category: 'TEACHER_CHECKIN' as SmartTaskCategory,
    department_id: currentUser.department_id || 'dept-acad',
    assignee_name: '',
    assignee_position: '',
    severity: 'HIGH' as 'HIGH' | 'MEDIUM'
  });

  const fetchSummary = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/smart-notifications/summary', {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const json = await res.json();
      if (
        json?.success &&
        json.data &&
        typeof json.data === 'object' &&
        !Array.isArray(json.data) &&
        json.data.counts &&
        typeof json.data.counts === 'object'
      ) {
        setData(json.data);
      } else {
        setErrorMsg(json.error || 'ไม่สามารถโหลดข้อมูลการแจ้งเตือนได้');
      }
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์แจ้งเตือนได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
    const syncHandler = () => {
      fetchSummary();
    };
    window.addEventListener(SMART_NOTIFICATIONS_UPDATED_EVENT, syncHandler);
    return () => window.removeEventListener(SMART_NOTIFICATIONS_UPDATED_EVENT, syncHandler);
  }, [fetchSummary]);

  const filteredTasks = useMemo(() => {
    const tasks = Array.isArray(data?.tasks) ? data.tasks : [];
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (activeTab === 'PENDING' && t.status === 'COMPLETED') return false;
      if (activeTab === 'COMPLETED' && t.status !== 'COMPLETED') return false;
      if (selectedDept !== 'ALL' && t.department_id !== selectedDept) return false;
      if (selectedCategory !== 'ALL' && t.category !== selectedCategory) return false;
      if (q) {
        const hay = `${t.task_code} ${t.title} ${t.description} ${t.department_name} ${t.assignee_name} ${t.department_head_name} ${t.category_label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.tasks, activeTab, selectedDept, selectedCategory, searchQuery]);

  const handleMarkCompleted = async (task: SmartNotificationTask) => {
    setCompletingId(task.id);
    try {
      const customNote = (noteInputs[task.id] || '').trim();
      const res = await fetch(`/api/smart-notifications/${encodeURIComponent(task.id)}/complete`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          note:
            customNote ||
            `ดำเนินการบันทึกข้อมูล "${task.category_label}" เสร็จสิ้นครบถ้วนแล้ว โดย ${currentUser.full_name}`
        })
      });
      const json = await res.json();
      if (json.success) {
        onShowToast(
          json.message ||
            `เปลี่ยนสถานะเป็นเสร็จสิ้นและรายงานผลให้หัวหน้า${task.department_name}และแอดมินหลักแล้ว`,
          'success'
        );
        setExpandedNoteTaskId(null);
        await fetchSummary();
        window.dispatchEvent(new CustomEvent(SMART_NOTIFICATIONS_UPDATED_EVENT));
      } else {
        onShowToast(json.error || 'ไม่สามารถบันทึกดำเนินการเสร็จสิ้นได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
      setCompletingId(null);
    }
  };

  const handleReEscalate = async (task: SmartNotificationTask) => {
    setEscalatingId(task.id);
    try {
      const res = await fetch(`/api/smart-notifications/${encodeURIComponent(task.id)}/escalate`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const json = await res.json();
      if (json.success) {
        onShowToast(json.message || 'ส่งแจ้งเตือนติดตามงาน 3 ระดับเรียบร้อยแล้ว', 'success');
        await fetchSummary();
      } else {
        onShowToast(json.error || 'ไม่สามารถส่งแจ้งเตือนซ้ำได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
      setEscalatingId(null);
    }
  };

  const openExportModal = (channel: 'LINE' | 'TELEGRAM') => {
    setExportChannel(channel);
    setExportResult(null);
    setCopiedText(false);
    setExportDeptId(
      currentUser.role_code === 'DEPARTMENT_ADMIN' && currentUser.department_id
        ? currentUser.department_id
        : 'ALL'
    );
    setExportModalOpen(true);
  };

  const handleExecuteExport = async () => {
    setIsExporting(true);
    setCopiedText(false);
    try {
      const res = await fetch('/api/smart-notifications/export', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          channel: exportChannel,
          department_id: exportDeptId
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        setExportResult({
          delivery_mode: json.data.delivery_mode,
          formatted_message: json.data.formatted_message,
          line_share_url: json.data.line_share_url,
          telegram_share_url: json.data.telegram_share_url
        });
        if (navigator.clipboard && json.data.formatted_message) {
          await navigator.clipboard.writeText(json.data.formatted_message).catch(() => {});
          setCopiedText(true);
        }
        onShowToast(json.message || 'ส่งสรุปรายงานแจ้งเตือนสำเร็จแล้ว', 'success');
        await fetchSummary();
      } else {
        onShowToast(json.error || 'ไม่สามารถส่งออกสรุปรายงานได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการส่งสรุปรายงาน', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopySummaryText = async () => {
    if (!exportResult?.formatted_message) return;
    try {
      await navigator.clipboard.writeText(exportResult.formatted_message);
      setCopiedText(true);
      onShowToast('คัดลอกข้อความรายงานสรุปลงคลิปบอร์ดแล้ว', 'success');
    } catch {
      onShowToast('ไม่สามารถคัดลอกข้อความได้', 'error');
    }
  };

  const handleCreateNewTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskForm.title.trim() || !newTaskForm.assignee_name.trim()) {
      onShowToast('กรุณากรอกหัวข้องานและชื่อผู้รับผิดชอบ', 'error');
      return;
    }
    setIsCreatingTask(true);
    try {
      const res = await fetch('/api/smart-notifications/tasks', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(newTaskForm)
      });
      const json = await res.json();
      if (json.success) {
        onShowToast(json.message || 'สร้างรายการติดตามงานพร้อมแจ้งเตือน 3 ระดับแล้ว', 'success');
        setCreateModalOpen(false);
        setNewTaskForm({
          title: '',
          description: '',
          category: 'TEACHER_CHECKIN',
          department_id: currentUser.department_id || 'dept-acad',
          assignee_name: '',
          assignee_position: '',
          severity: 'HIGH'
        });
        setActiveTab('PENDING');
        await fetchSummary();
        window.dispatchEvent(new CustomEvent(SMART_NOTIFICATIONS_UPDATED_EVENT));
      } else {
        onShowToast(json.error || 'ไม่สามารถสร้างรายการได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
      setIsCreatingTask(false);
    }
  };

  const counts = data?.counts || {
    total: 0,
    completed: 0,
    pending: 0,
    overdue: 0,
    pending_and_overdue: 0,
    completion_rate: 0
  };

  const deptsWithPendingCount = (data?.department_summary || []).filter(
    (d) => d.pending_and_overdue > 0
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Title & Executive Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>ระบบติดตามและรายงานผลอัตโนมัติ</span>
            <span aria-hidden="true">·</span>
            <span>แจ้งเตือนสายบังคับบัญชา 3 ระดับ</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-sky-700 shrink-0" />
            <span>กล่องข้อความแจ้งเตือนสถานะการดำเนินงาน (Smart Notification Center)</span>
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            ติดตามสถานะเช็คอินการสอนของครู, อัปโหลด ศธ.02, ตรวจรับ/เบิกจ่ายพัสดุ, ส่งเอกสาร อวท. และสถิติการใช้งานระบบครบทั้ง 5 กลุ่มงาน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {data?.can_export_external && (
            <>
              <button
                type="button"
                onClick={() => openExportModal('LINE')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#06C755] hover:bg-[#05b34c] text-white text-sm font-semibold transition whitespace-nowrap cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>ส่งสรุปรายงานแจ้งเตือนเข้า LINE</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerTelegramBotHubModal({
                    initialDepartmentId:
                      currentUser.role_code === 'DEPARTMENT_ADMIN' && currentUser.department_id
                        ? currentUser.department_id
                        : selectedDept !== 'ALL'
                        ? selectedDept
                        : 'ALL',
                    showQuickSendReport: true
                  })
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition whitespace-nowrap cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>ส่งเข้า Telegram</span>
              </button>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มรายการติดตาม</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={fetchSummary}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition whitespace-nowrap cursor-pointer"
            title="อัปเดตสถานะล่าสุด"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>
      </div>

      {/* 4-Column Metric Summary Strip (Single Elevation, Tabular Numerals) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('PENDING')}
          className="text-left bg-white border border-slate-200 hover:border-rose-300 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">งานค้าง / ยังไม่บันทึกข้อมูล</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-rose-700 tabular-nums">
              {counts.pending_and_overdue}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              เกินกำหนด {counts.overdue} · รอดำเนินการ {counts.pending}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('COMPLETED')}
          className="text-left bg-white border border-slate-200 hover:border-emerald-300 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">งานที่ดำเนินการเรียบร้อยแล้ว</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-700 tabular-nums">
              {counts.completed}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              จากทั้งหมด {counts.total} รายการ
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('OVERVIEW')}
          className="text-left bg-white border border-slate-200 hover:border-amber-300 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">กลุ่มงานที่มีรายการค้างติดตาม</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {deptsWithPendingCount}
            </span>
            <span className="text-xs text-slate-500">จาก 5 กลุ่มงานหลัก</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('OVERVIEW')}
          className="text-left bg-white border border-slate-200 hover:border-sky-300 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">อัตราการบันทึกข้อมูลสำเร็จ</span>
            <BarChart3 className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {counts.completion_rate}%
            </span>
            <span className="text-xs text-slate-500">รายงานสายบังคับบัญชา 3 ระดับ</span>
          </div>
        </button>
      </div>

      {/* Main 3 Tabs + Search & Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* 3 Main Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('PENDING')}
              className={`px-3.5 py-2 rounded-md text-sm font-semibold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'PENDING'
                  ? 'bg-white text-rose-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
              <span>งานที่ค้างอยู่/ยังไม่บันทึกข้อมูล</span>
              <span className="font-mono text-xs tabular-nums">({counts.pending_and_overdue})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('COMPLETED')}
              className={`px-3.5 py-2 rounded-md text-sm font-semibold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'COMPLETED'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>งานที่ดำเนินการเรียบร้อยแล้ว</span>
              <span className="font-mono text-xs tabular-nums">({counts.completed})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('OVERVIEW')}
              className={`px-3.5 py-2 rounded-md text-sm font-semibold transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                activeTab === 'OVERVIEW'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>รายงานสรุปภาพรวม</span>
            </button>
          </div>

          {/* Search & Department/Category Filters (Shown on Task List Tabs) */}
          {activeTab !== 'OVERVIEW' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหางาน ผู้รับผิดชอบ รหัส..."
                  className="pl-9 pr-3 py-1.5 w-56 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>

              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              >
                {FIVE_DEPARTMENTS.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.label}
                  </option>
                ))}
              </select>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as 'ALL' | SmartTaskCategory)}
                className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Error State */}
        {errorMsg && (
          <div className="p-6 text-center">
            <p className="text-sm font-semibold text-rose-700">{errorMsg}</p>
            <button
              type="button"
              onClick={fetchSummary}
              className="mt-3 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
            >
              ลองโหลดใหม่อีกครั้ง
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading && !data && (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        )}

        {/* TAB 1 & TAB 2: Task Status Alert Cards */}
        {!errorMsg && data && activeTab !== 'OVERVIEW' && (
          <div className="divide-y divide-slate-200">
            {filteredTasks.length === 0 ? (
              <div className="p-12 text-center">
                {activeTab === 'PENDING' ? (
                  <>
                    <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                    <p className="text-base font-bold text-slate-900">
                      ไม่พบรายการงานค้างตามเงื่อนไขที่เลือก
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      ทุกภาระงานที่เกี่ยวข้องได้รับการบันทึกดำเนินการเรียบร้อยแล้ว
                    </p>
                  </>
                ) : (
                  <>
                    <Clock className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                    <p className="text-base font-bold text-slate-900">
                      ไม่พบรายการที่ดำเนินการแล้วตามเงื่อนไขที่เลือก
                    </p>
                  </>
                )}
              </div>
            ) : (
              filteredTasks.map((task) => {
                const isDone = task.status === 'COMPLETED';
                const isOverdue = task.status === 'OVERDUE';

                return (
                  <div
                    key={task.id}
                    className={`p-5 transition ${
                      isDone
                        ? 'bg-emerald-50/25 hover:bg-emerald-50/40'
                        : isOverdue
                        ? 'bg-rose-50/25 hover:bg-rose-50/40'
                        : 'bg-amber-50/20 hover:bg-amber-50/35'
                    }`}
                  >
                    <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                      {/* Left Details */}
                      <div className="flex-1 min-w-0 space-y-2.5">
                        {/* Unboxed Metadata Line */}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              isDone
                                ? 'text-emerald-700'
                                : isOverdue
                                ? 'text-rose-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : isOverdue ? (
                              <ShieldAlert className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            {isDone
                              ? 'ดำเนินการเรียบร้อยแล้ว'
                              : isOverdue
                              ? 'เกินกำหนด / เร่งด่วน'
                              : 'งานค้าง / รอบันทึกข้อมูล'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <CategoryIcon category={task.category} className="w-3.5 h-3.5 text-slate-500" />
                            {task.category_label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700">{task.department_name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-500 tabular-nums">{task.task_code}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums text-slate-500">
                            {isDone
                              ? `เสร็จสิ้นเมื่อ ${formatThaiDateTime(task.completed_at)}`
                              : `กำหนดส่ง ${formatThaiDateTime(task.due_date)}`}
                          </span>
                        </div>

                        {/* Title & Description */}
                        <div>
                          <h3 className="text-base font-bold text-slate-900 leading-snug">
                            {task.title}
                          </h3>
                          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                            {task.description}
                          </p>
                        </div>

                        {/* Inactive Staff Names (if User Analytics task) */}
                        {task.inactive_names && task.inactive_names.length > 0 && (
                          <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            <span className="font-bold">รายชื่อผู้ยังไม่บันทึก/ยังไม่เข้าใช้งาน: </span>
                            <span>{task.inactive_names.join(' , ')}</span>
                          </div>
                        )}

                        {/* Completion Note (if completed) */}
                        {isDone && task.completion_note && (
                          <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                            <span className="font-bold">บันทึกรายงานผลเสร็จสิ้น: </span>
                            <span>{task.completion_note}</span>
                            {task.completed_by && (
                              <span className="text-emerald-700"> — บันทึกโดย {task.completed_by}</span>
                            )}
                          </div>
                        )}

                        {/* 3-Level Escalation Chain (สายบังคับบัญชา 3 ระดับ) */}
                        <div className="pt-1">
                          <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                            สายบังคับบัญชาการแจ้งเตือนพร้อมกัน 3 ระดับ:
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {task.escalation_chain.map((step, idx) => (
                              <React.Fragment key={step.level}>
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-800">
                                  <span
                                    className={`font-mono font-bold text-[11px] tabular-nums ${
                                      step.status === 'REPORTED_COMPLETE'
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                    }`}
                                  >
                                    L{step.level}
                                  </span>
                                  <span className="text-slate-500">{step.role_label.replace(/^ระดับ \d: /, '')}:</span>
                                  <span className="font-semibold text-slate-900">
                                    {step.recipient_name}
                                  </span>
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      step.status === 'REPORTED_COMPLETE'
                                        ? 'text-emerald-700'
                                        : 'text-rose-600'
                                    }`}
                                  >
                                    ({step.status === 'REPORTED_COMPLETE' ? 'รับทราบผลแล้ว' : 'แจ้งเตือนแล้ว'})
                                  </span>
                                </div>
                                {idx < task.escalation_chain.length - 1 && (
                                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>

                        {/* Optional Inline Completion Note Input */}
                        {!isDone && expandedNoteTaskId === task.id && (
                          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-2xl">
                            <input
                              type="text"
                              value={noteInputs[task.id] || ''}
                              onChange={(e) =>
                                setNoteInputs((prev) => ({ ...prev, [task.id]: e.target.value }))
                              }
                              placeholder="ระบุหมายเหตุการดำเนินการเสร็จสิ้น (ไม่บังคับ)..."
                              className="flex-1 px-3 py-1.5 text-sm border border-emerald-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                            />
                            <button
                              type="button"
                              onClick={() => handleMarkCompleted(task)}
                              disabled={completingId === task.id}
                              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition whitespace-nowrap cursor-pointer"
                            >
                              {completingId === task.id ? 'กำลังส่งรายงานผล...' : 'ยืนยันเสร็จสิ้น'}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Right Actions */}
                      <div className="flex flex-wrap xl:flex-col items-stretch gap-2 shrink-0 xl:w-56">
                        {!isDone ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                if (expandedNoteTaskId === task.id) {
                                  handleMarkCompleted(task);
                                } else {
                                  setExpandedNoteTaskId(task.id);
                                }
                              }}
                              disabled={completingId === task.id}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition disabled:opacity-50 whitespace-nowrap cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                              <span>
                                {completingId === task.id
                                  ? 'กำลังบันทึก...'
                                  : 'บันทึกดำเนินการเสร็จสิ้น'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleReEscalate(task)}
                              disabled={escalatingId === task.id}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-50 text-amber-800 text-xs font-semibold transition whitespace-nowrap cursor-pointer"
                            >
                              <Bell className="w-3.5 h-3.5" />
                              <span>
                                {escalatingId === task.id
                                  ? 'กำลังส่งแจ้งเตือน...'
                                  : 'แจ้งเตือนซ้ำ 3 ระดับ'}
                              </span>
                            </button>
                          </>
                        ) : (
                          <div className="px-3.5 py-2 rounded-lg bg-emerald-100/70 border border-emerald-200 text-emerald-800 text-xs font-bold text-center flex items-center justify-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>รายงานผลครบ 3 ระดับแล้ว</span>
                          </div>
                        )}

                        {onNavigateToTab && (
                          <button
                            type="button"
                            onClick={() => onNavigateToTab(task.related_menu_tab)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition whitespace-nowrap cursor-pointer"
                          >
                            <span>ไปที่ระบบงานที่เกี่ยวข้อง</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: รายงานสรุปภาพรวม (Overview & 5-Department Table + LINE/Telegram Dispatch History) */}
        {!errorMsg && data && activeTab === 'OVERVIEW' && (
          <div className="p-5 space-y-6">
            {/* 1. Table: 5-Department Operational Status */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    สรุปสถานะการดำเนินงานแยกตามทั้ง 5 กลุ่มงานของวิทยาลัยฯ
                  </h3>
                  <p className="text-xs text-slate-500">
                    เปรียบเทียบจำนวนงานที่ดำเนินการเรียบร้อยแล้วกับงานที่ค้างบันทึกข้อมูล พร้อมรายชื่อหัวหน้ากลุ่มงานผู้กำกับดูแล
                  </p>
                </div>
                {data.can_export_external && (
                  <button
                    type="button"
                    onClick={() => openExportModal('LINE')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-semibold transition whitespace-nowrap cursor-pointer self-start"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>ส่งตารางสรุปนี้เข้า LINE</span>
                  </button>
                )}
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">กลุ่มงาน</th>
                      <th className="px-4 py-3">หัวหน้ากลุ่มงาน (ระดับ 2)</th>
                      <th className="px-4 py-3 text-right">ดำเนินการแล้ว</th>
                      <th className="px-4 py-3 text-right">งานค้าง/เกินกำหนด</th>
                      <th className="px-4 py-3 text-right">ความคืบหน้า</th>
                      <th className="px-4 py-3 text-right">การจัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.department_summary.map((dept) => (
                      <tr key={dept.department_id} className="hover:bg-slate-50/70 transition">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {dept.department_name}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{dept.head_name}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                          {dept.completed}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                          <span
                            className={
                              dept.pending_and_overdue > 0 ? 'text-rose-700' : 'text-slate-400'
                            }
                          >
                            {dept.pending_and_overdue}
                          </span>
                          {dept.overdue > 0 && (
                            <span className="ml-1 text-xs font-normal text-rose-600">
                              (เกินกำหนด {dept.overdue})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2 justify-end">
                            <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  dept.pending_and_overdue === 0
                                    ? 'bg-emerald-600'
                                    : dept.completion_rate >= 50
                                    ? 'bg-amber-500'
                                    : 'bg-rose-600'
                                }`}
                                style={{ width: `${dept.completion_rate}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs font-bold text-slate-700 w-9 tabular-nums">
                              {dept.completion_rate}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDept(dept.department_id);
                              setActiveTab(dept.pending_and_overdue > 0 ? 'PENDING' : 'COMPLETED');
                            }}
                            className="text-xs font-semibold text-sky-700 hover:text-sky-900 hover:underline whitespace-nowrap cursor-pointer"
                          >
                            ดูรายการ
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2. 5 College Operational Alert Categories */}
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-3">
                สรุปแยกตาม 5 หมวดหมู่ภารกิจสำคัญของวิทยาลัยฯ
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
                {data.category_summary.map((cat) => (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.category);
                      setSelectedDept('ALL');
                      setActiveTab(cat.pending_and_overdue > 0 ? 'PENDING' : 'COMPLETED');
                    }}
                    className="text-left p-4 rounded-xl border border-slate-200 bg-white hover:border-sky-300 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <CategoryIcon category={cat.category} className="w-4 h-4 text-sky-700" />
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          cat.pending_and_overdue > 0 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {cat.pending_and_overdue > 0
                          ? `ค้าง ${cat.pending_and_overdue}`
                          : 'ครบถ้วน'}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-2">{cat.label}</div>
                    <div className="text-xs text-slate-500 mt-1 tabular-nums">
                      เสร็จสิ้น {cat.completed} · ทั้งหมด {cat.total} รายการ
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. LINE / Telegram Export History */}
            <div>
              <h3 className="text-base font-bold text-slate-900 mb-3">
                ประวัติการส่งออกสรุปรายงานแจ้งเตือนเข้า LINE / Telegram
              </h3>
              {data.export_logs.length === 0 ? (
                <div className="p-6 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
                  ยังไม่มีประวัติการส่งออกสรุปรายงานแจ้งเตือนเข้า LINE หรือ Telegram
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5">วัน-เวลาที่ส่ง</th>
                        <th className="px-4 py-2.5">ช่องทาง</th>
                        <th className="px-4 py-2.5">ขอบเขตกลุ่มงาน</th>
                        <th className="px-4 py-2.5">ผู้ส่งรายงาน</th>
                        <th className="px-4 py-2.5 text-right">งานค้าง ณ ขณะส่ง</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.export_logs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {formatThaiDateTime(log.sent_at)}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            {log.channel === 'LINE' ? 'LINE กลุ่มผู้บริหาร' : 'Telegram'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700">{log.scope_label}</td>
                          <td className="px-4 py-2.5 text-slate-700">{log.sent_by}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-700 font-semibold">
                            {log.pending_count + log.overdue_count} รายการ
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal: ส่งออกสรุปรายงานแจ้งเตือนเข้า LINE / Telegram */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ส่งสรุปรายงานแจ้งเตือนเข้า {exportChannel === 'LINE' ? 'LINE กลุ่มผู้บริหาร/หัวหน้ากลุ่มงาน' : 'Telegram'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  สรุปรายการงานค้างและรายชื่อผู้ยังไม่บันทึกข้อมูล พร้อมส่งออกในคลิกเดียว
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    เลือกช่องทางการส่งออก
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setExportChannel('LINE');
                        setExportResult(null);
                      }}
                      className={`py-1.5 text-xs font-bold rounded-md transition cursor-pointer ${
                        exportChannel === 'LINE'
                          ? 'bg-[#06C755] text-white'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      LINE
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExportChannel('TELEGRAM');
                        setExportResult(null);
                      }}
                      className={`py-1.5 text-xs font-bold rounded-md transition cursor-pointer ${
                        exportChannel === 'TELEGRAM'
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      Telegram
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ขอบเขตกลุ่มงานที่ต้องการสรุป
                  </label>
                  <select
                    value={exportDeptId}
                    onChange={(e) => {
                      setExportDeptId(e.target.value);
                      setExportResult(null);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-800"
                  >
                    {FIVE_DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {exportChannel === 'TELEGRAM' && (
                <div className="px-3.5 py-2.5 rounded-xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-sky-900 font-semibold">
                    ต้องการกรอก Bot Token, Chat ID ของกลุ่มงาน หรือทดสอบส่งข้อความ?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setExportModalOpen(false);
                      triggerTelegramBotHubModal({
                        initialDepartmentId: exportDeptId,
                        showQuickSendReport: true
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#163B75] text-white font-bold cursor-pointer shrink-0"
                  >
                    เปิดหน้าต่าง Telegram Bot Hub
                  </button>
                </div>
              )}

              {exportResult ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {exportResult.delivery_mode === 'API_SENT'
                        ? `ส่งข้อความเข้า ${exportChannel} ผ่านระบบอัตโนมัติสำเร็จแล้ว`
                        : `สร้างข้อความรายงานสรุปและบันทึกประวัติเรียบร้อยแล้ว${copiedText ? ' (คัดลอกลงคลิปบอร์ดแล้ว)' : ''}`}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySummaryText}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอกข้อความ</span>
                    </button>
                  </div>
                  <pre className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 whitespace-pre-wrap max-h-64 overflow-y-auto font-sans leading-relaxed">
                    {exportResult.formatted_message}
                  </pre>
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <a
                      href={
                        exportChannel === 'LINE'
                          ? exportResult.line_share_url
                          : exportResult.telegram_share_url
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-semibold transition ${
                        exportChannel === 'LINE'
                          ? 'bg-[#06C755] hover:bg-[#05b34c]'
                          : 'bg-sky-600 hover:bg-sky-700'
                      }`}
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>
                        เปิดแอป {exportChannel} เพื่อแชร์ลงกลุ่มทันที
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setExportModalOpen(false)}
                      className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
                    >
                      ปิดหน้าต่าง
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteExport}
                    disabled={isExporting}
                    className={`inline-flex items-center gap-2 px-5 py-2 rounded-lg text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer ${
                      exportChannel === 'LINE'
                        ? 'bg-[#06C755] hover:bg-[#05b34c]'
                        : 'bg-sky-600 hover:bg-sky-700'
                    }`}
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {isExporting
                        ? 'กำลังจัดทำและส่งรายงาน...'
                        : `ส่งสรุปรายงานแจ้งเตือนเข้า ${exportChannel}`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: เพิ่มรายการติดตามงานพร้อมแจ้งเตือน 3 ระดับ */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                เพิ่มรายการติดตามสถานะงาน (แจ้งเตือน 3 ระดับอัตโนมัติ)
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewTask} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  หัวข้อรายการที่ต้องติดตาม *
                </label>
                <input
                  type="text"
                  required
                  value={newTaskForm.title}
                  onChange={(e) => setNewTaskForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="เช่น ค้างส่งเอกสารสรุปโครงการ อวท. ประจำเดือน"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    หมวดหมู่งาน
                  </label>
                  <select
                    value={newTaskForm.category}
                    onChange={(e) =>
                      setNewTaskForm((p) => ({
                        ...p,
                        category: e.target.value as SmartTaskCategory
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {CATEGORY_OPTIONS.filter((c) => c.id !== 'ALL').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    กลุ่มงานที่สังกัด
                  </label>
                  <select
                    value={newTaskForm.department_id}
                    onChange={(e) =>
                      setNewTaskForm((p) => ({ ...p, department_id: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {FIVE_DEPARTMENTS.filter((d) => d.id !== 'ALL').map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ผู้รับผิดชอบงานโดยตรง (ระดับ 1) *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTaskForm.assignee_name}
                    onChange={(e) =>
                      setNewTaskForm((p) => ({ ...p, assignee_name: e.target.value }))
                    }
                    placeholder="ระบุชื่อ-นามสกุลผู้รับผิดชอบ"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ระดับความเร่งด่วน
                  </label>
                  <select
                    value={newTaskForm.severity}
                    onChange={(e) =>
                      setNewTaskForm((p) => ({
                        ...p,
                        severity: e.target.value as 'HIGH' | 'MEDIUM'
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="HIGH">เร่งด่วน / เกินกำหนด (สีแดง)</option>
                    <option value="MEDIUM">รอดำเนินการ (สีส้ม)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รายละเอียดเพิ่มเติม
                </label>
                <textarea
                  rows={3}
                  value={newTaskForm.description}
                  onChange={(e) =>
                    setNewTaskForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="อธิบายรายละเอียดเอกสารหรือข้อมูลที่ต้องดำเนินการ..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isCreatingTask}
                  className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition disabled:opacity-50 cursor-pointer"
                >
                  {isCreatingTask ? 'กำลังบันทึก...' : 'สร้างและแจ้งเตือน 3 ระดับ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
