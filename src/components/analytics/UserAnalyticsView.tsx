/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * เมนู: สถิติและประวัติการเข้าใช้งานระบบ (User Analytics & Inactive Tracker)
 * สิทธิ์การมองเห็น: เฉพาะแอดมินหลัก (Super Admin) เท่านั้น
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Activity,
  Users,
  UserCheck,
  CalendarCheck2,
  UserX,
  BarChart3,
  GraduationCap,
  Building2,
  Search,
  RefreshCw,
  FileSpreadsheet,
  Download,
  Send,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ChevronDown,
  X,
  ShieldAlert,
  FilterX,
  History
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../../constants/brandingAssets.ts';

interface UserAnalyticsRecord {
  id: string;
  user_id: string | null;
  username: string;
  full_name: string;
  role_type: 'ครู' | 'เจ้าหน้าที่' | 'ผู้บริหาร';
  position_title: string;
  department_id: string;
  department_name: string;
  major_code: string | null;
  major_name: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  is_active_today: boolean;
  is_consistent_7d: boolean;
  last_login_at: string | null;
  login_count: number;
  last_action_menu: string;
  last_action_at: string | null;
  reminder_count: number;
  last_reminded_at: string | null;
  last_reminder_message: string | null;
}

interface DepartmentStat {
  id: string;
  name_th: string;
  total: number;
  active: number;
  inactive: number;
  active_today: number;
  rate_percent: number;
}

interface MajorStat {
  code: string;
  name_th: string;
  total: number;
  active: number;
  inactive: number;
  active_today: number;
  rate_percent: number;
}

interface ChatReminderRecord {
  id: string;
  target_id: string;
  target_user_id: string | null;
  target_name: string;
  target_position: string;
  department_name: string;
  message: string;
  sent_by: string;
  sent_at: string;
  channel: string;
}

interface AnalyticsOverviewPayload {
  generated_at: string;
  summary: {
    total_personnel: number;
    teacher_count: number;
    staff_count: number;
    executive_count: number;
    active_today: number;
    consistent_7_days: number;
    active_count: number;
    inactive_count: number;
  };
  department_stats: DepartmentStat[];
  major_stats: MajorStat[];
  records: UserAnalyticsRecord[];
  sent_reminders: ChatReminderRecord[];
}

export interface UserAnalyticsViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

type TrackerTabMode = 'ALL' | 'ACTIVE' | 'INACTIVE';

const REMINDER_TEMPLATES = [
  'เรียน {name} ขอเชิญเข้าสู่ระบบ TRCT E-Management เพื่อตรวจสอบภาระงานและบันทึกข้อมูลประจำกลุ่มงาน/สาขาวิชาของท่านภายในสัปดาห์นี้ครับ',
  'เรียน {name} แจ้งเตือนการเข้าใช้งานระบบสารสนเทศวิทยาลัยฯ (TRCT E-Management) พบว่าท่านยังไม่ได้เข้าสู่ระบบครั้งแรก กรุณาลงชื่อเข้าใช้และตรวจสอบข้อมูลส่วนตัว หากลืมรหัสผ่านสามารถติดต่อแอดมินหลักได้ทันทีครับ',
  'เรียน {name} ขอความร่วมมือเข้าใช้งานระบบ TRCT EduSmart และระบบงานกลุ่มงาน เพื่อบันทึกข้อมูลการปฏิบัติราชการประจำภาคเรียนให้เป็นปัจจุบันครับ'
];

function formatThaiDateTime(isoString: string | null): string {
  if (!isoString) return 'ยังไม่เคยเข้าใช้งาน';
  try {
    const dt = new Date(isoString);
    return dt.toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' น.';
  } catch {
    return isoString;
  }
}

function formatThaiExportTimestamp(isoString: string | null): string {
  if (!isoString) return 'ยังไม่เคยเข้าใช้งาน';
  try {
    const dt = new Date(isoString);
    const pad = (n: number) => String(n).padStart(2, '0');
    const buddhistYear = dt.getFullYear() + 543;
    return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${buddhistYear} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
  } catch {
    return isoString;
  }
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const UserAnalyticsView: React.FC<UserAnalyticsViewProps> = ({
  currentUser,
  onShowToast
}) => {
  const [data, setData] = useState<AnalyticsOverviewPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Table Filters
  const [activeTab, setActiveTab] = useState<TrackerTabMode>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'ครู' | 'เจ้าหน้าที่' | 'ผู้บริหาร'>('ALL');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('ALL');
  const [selectedMajorFilter, setSelectedMajorFilter] = useState<string>('ALL');
  const [quickCardFilter, setQuickCardFilter] = useState<'NONE' | 'TODAY' | 'CONSISTENT_7D'>('NONE');

  // Export Menu
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  // Reminder Modal & History Drawer
  const [reminderTarget, setReminderTarget] = useState<UserAnalyticsRecord | null>(null);
  const [reminderMessage, setReminderMessage] = useState<string>('');
  const [isSendingReminder, setIsSendingReminder] = useState<boolean>(false);
  const [showReminderHistory, setShowReminderHistory] = useState<boolean>(false);

  const tableSectionRef = useRef<HTMLDivElement | null>(null);

  const isSuperAdmin = currentUser.role_code === 'SUPER_ADMIN';

  const fetchAnalytics = useCallback(async (showSpinner = false) => {
    if (!isSuperAdmin) return;
    if (showSpinner) setIsRefreshing(true);
    try {
      const res = await fetch('/api/user-analytics/overview', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลสถิติการใช้งานได้');
      }
      setData(json.data);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'เกิดข้อผิดพลาดในการโหลดสถิติการใช้งานระบบ');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    fetchAnalytics(false);
  }, [fetchAnalytics]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredRecords = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.records.filter((rec) => {
      if (activeTab === 'ACTIVE' && rec.status !== 'ACTIVE') return false;
      if (activeTab === 'INACTIVE' && rec.status !== 'INACTIVE') return false;
      if (quickCardFilter === 'TODAY' && !rec.is_active_today) return false;
      if (quickCardFilter === 'CONSISTENT_7D' && !rec.is_consistent_7d) return false;
      if (roleFilter !== 'ALL' && rec.role_type !== roleFilter) return false;
      if (selectedDeptFilter !== 'ALL' && rec.department_id !== selectedDeptFilter) return false;
      if (selectedMajorFilter !== 'ALL' && rec.major_code !== selectedMajorFilter) return false;
      if (!q) return true;
      return (
        rec.full_name.toLowerCase().includes(q) ||
        rec.position_title.toLowerCase().includes(q) ||
        rec.department_name.toLowerCase().includes(q) ||
        (rec.major_name || '').toLowerCase().includes(q) ||
        rec.last_action_menu.toLowerCase().includes(q) ||
        rec.username.toLowerCase().includes(q)
      );
    });
  }, [
    data,
    activeTab,
    quickCardFilter,
    roleFilter,
    selectedDeptFilter,
    selectedMajorFilter,
    searchQuery
  ]);

  const hasExtraFilters =
    roleFilter !== 'ALL' ||
    selectedDeptFilter !== 'ALL' ||
    selectedMajorFilter !== 'ALL' ||
    quickCardFilter !== 'NONE' ||
    searchQuery.trim().length > 0;

  const clearAllFilters = () => {
    setRoleFilter('ALL');
    setSelectedDeptFilter('ALL');
    setSelectedMajorFilter('ALL');
    setQuickCardFilter('NONE');
    setSearchQuery('');
  };

  const scrollToTable = () => {
    tableSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenReminderModal = (record: UserAnalyticsRecord) => {
    setReminderTarget(record);
    setReminderMessage(REMINDER_TEMPLATES[0].replace('{name}', record.full_name));
  };

  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderTarget) return;
    setIsSendingReminder(true);
    try {
      const res = await fetch('/api/user-analytics/send-reminder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_id: reminderTarget.id,
          target_user_id: reminderTarget.user_id,
          target_name: reminderTarget.full_name,
          target_position: reminderTarget.position_title,
          department_name: reminderTarget.department_name,
          message: reminderMessage.trim()
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถส่งข้อความแจ้งเตือนได้');
      }

      const newReminder: ChatReminderRecord = json.data;
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          records: prev.records.map((r) =>
            r.id === reminderTarget.id
              ? {
                  ...r,
                  reminder_count: r.reminder_count + 1,
                  last_reminded_at: newReminder.sent_at,
                  last_reminder_message: newReminder.message
                }
              : r
          ),
          sent_reminders: [newReminder, ...prev.sent_reminders]
        };
      });

      onShowToast(
        json.message || `ส่งข้อความแจ้งเตือนไปยังกล่องแชทของ ${reminderTarget.full_name} สำเร็จ`
      );
      setReminderTarget(null);
      setReminderMessage('');
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการส่งข้อความแจ้งเตือน', 'error');
    } finally {
      setIsSendingReminder(false);
    }
  };

  // Export CSV (UTF-8 BOM) or XLSX (Microsoft Excel)
  const handleExportReport = (
    scope: 'ALL' | 'INACTIVE' | 'ACTIVE',
    format: 'csv' | 'xlsx'
  ) => {
    if (!data) return;
    setIsExportMenuOpen(false);

    const targetRows =
      scope === 'INACTIVE'
        ? data.records.filter((r) => r.status === 'INACTIVE')
        : scope === 'ACTIVE'
        ? data.records.filter((r) => r.status === 'ACTIVE')
        : data.records;

    const nowDateStamp = new Date().toISOString().slice(0, 10);
    const exportTimestamp = formatThaiExportTimestamp(new Date().toISOString());
    const scopeLabel =
      scope === 'INACTIVE'
        ? 'เฉพาะผู้ยังไม่เคยเข้าใช้งาน_Inactive'
        : scope === 'ACTIVE'
        ? 'เฉพาะผู้เข้าใช้งานแล้ว_Active'
        : 'ประวัติการเข้าใช้งานทั้งหมด';

    const mappedRows = targetRows.map((rec, idx) => ({
      'ลำดับ': idx + 1,
      'ชื่อ-นามสกุล': rec.full_name,
      'ชื่อบัญชี (Username)': rec.username,
      'ประเภทบุคลากร': rec.role_type,
      'ตำแหน่ง': rec.position_title,
      'กลุ่มงานที่สังกัด': rec.department_name,
      'สาขาวิชา': rec.major_name || '-',
      'สถานะการใช้งาน': rec.status === 'ACTIVE' ? 'เข้าใช้งานแล้ว (Active)' : 'ยังไม่เคยเข้าใช้งาน (Inactive)',
      'เข้าใช้งานวันนี้': rec.is_active_today ? 'ใช่' : 'ไม่ใช่',
      'ใช้งานสม่ำเสมอ (7 วัน)': rec.is_consistent_7d ? 'ใช่' : 'ไม่ใช่',
      'วันเวลาที่ล็อกอินล่าสุด': formatThaiExportTimestamp(rec.last_login_at),
      'จำนวนครั้งที่เข้าใช้งาน': rec.login_count,
      'เมนูที่เข้าไปบันทึกข้อมูลล่าสุด': rec.last_action_menu,
      'จำนวนครั้งที่ส่งแจ้งเตือน': rec.reminder_count,
      'ส่งแจ้งเตือนล่าสุดเมื่อ': rec.last_reminded_at ? formatThaiExportTimestamp(rec.last_reminded_at) : '-',
      'วันที่ออกรายงาน': exportTimestamp
    }));

    if (format === 'csv') {
      const headers = Object.keys(
        mappedRows[0] || {
          'ลำดับ': '',
          'ชื่อ-นามสกุล': '',
          'ชื่อบัญชี (Username)': '',
          'ประเภทบุคลากร': '',
          'ตำแหน่ง': '',
          'กลุ่มงานที่สังกัด': '',
          'สาขาวิชา': '',
          'สถานะการใช้งาน': '',
          'เข้าใช้งานวันนี้': '',
          'ใช้งานสม่ำเสมอ (7 วัน)': '',
          'วันเวลาที่ล็อกอินล่าสุด': '',
          'จำนวนครั้งที่เข้าใช้งาน': '',
          'เมนูที่เข้าไปบันทึกข้อมูลล่าสุด': '',
          'จำนวนครั้งที่ส่งแจ้งเตือน': '',
          'ส่งแจ้งเตือนล่าสุดเมื่อ': '',
          'วันที่ออกรายงาน': ''
        }
      );

      const csvLines = [
        headers.map(escapeCsvCell).join(','),
        ...mappedRows.map((row) =>
          headers.map((h) => escapeCsvCell((row as Record<string, unknown>)[h] as string | number)).join(',')
        )
      ];
      // UTF-8 BOM (\uFEFF) ensures Microsoft Excel opens Thai text cleanly with zero garbled characters
      const csvWithBom = '\uFEFF' + csvLines.join('\r\n');
      const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `TRCT_UserAnalytics_${scopeLabel}_${nowDateStamp}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onShowToast(`ส่งออกไฟล์ CSV (UTF-8 BOM) สำเร็จ: ${targetRows.length} รายการ`);
    } else {
      const wb = XLSX.utils.book_new();
      const wsMain = XLSX.utils.json_to_sheet(mappedRows);
      wsMain['!cols'] = [
        { wch: 7 },
        { wch: 28 },
        { wch: 18 },
        { wch: 14 },
        { wch: 36 },
        { wch: 28 },
        { wch: 28 },
        { wch: 24 },
        { wch: 14 },
        { wch: 18 },
        { wch: 22 },
        { wch: 16 },
        { wch: 36 },
        { wch: 16 },
        { wch: 22 },
        { wch: 22 }
      ];
      XLSX.utils.book_append_sheet(wb, wsMain, 'รายงานการใช้งานระบบ');

      const wsDept = XLSX.utils.json_to_sheet(
        data.department_stats.map((d, i) => ({
          'ลำดับ': i + 1,
          'กลุ่มงาน': d.name_th,
          'บุคลากรทั้งหมด (คน)': d.total,
          'เข้าใช้งานแล้ว (คน)': d.active,
          'ยังไม่เคยเข้าใช้งาน (คน)': d.inactive,
          'เข้าใช้งานวันนี้ (คน)': d.active_today,
          'อัตราการเข้าใช้งาน (%)': `${d.rate_percent}%`
        }))
      );
      wsDept['!cols'] = [{ wch: 7 }, { wch: 32 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 18 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, wsDept, 'สรุป 5 กลุ่มงาน');

      const wsMajor = XLSX.utils.json_to_sheet(
        data.major_stats.map((m, i) => ({
          'ลำดับ': i + 1,
          'รหัสสาขา': m.code,
          'สาขาวิชา': m.name_th,
          'ครูผู้สอนทั้งหมด (คน)': m.total,
          'เข้าใช้งานแล้ว (คน)': m.active,
          'ยังไม่เคยเข้าใช้งาน (คน)': m.inactive,
          'เข้าใช้งานวันนี้ (คน)': m.active_today,
          'อัตราการเข้าใช้งาน (%)': `${m.rate_percent}%`
        }))
      );
      wsMajor['!cols'] = [{ wch: 7 }, { wch: 12 }, { wch: 34 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 18 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, wsMajor, 'สรุป 10 สาขาวิชา');

      XLSX.writeFile(wb, `TRCT_UserAnalytics_${scopeLabel}_${nowDateStamp}.xlsx`);
      onShowToast(`ส่งออกไฟล์ Excel (.xlsx) สำเร็จ: ${targetRows.length} รายการ (3 ชีต)`);
    }
  };

  // Strict Super Admin Only Guard
  if (!isSuperAdmin) {
    return (
      <div className="bg-white border border-rose-200 rounded-3xl p-8 text-center max-w-xl mx-auto my-10 shadow-xs space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">
          สงวนสิทธิ์เฉพาะแอดมินหลัก (Super Admin Only)
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          เมนู &quot;สถิติและประวัติการเข้าใช้งานระบบ (User Analytics)&quot; ถูกจำกัดสิทธิ์การเข้าถึงไว้สำหรับแอดมินหลักเท่านั้น
        </p>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-xs space-y-3">
        <div className="w-10 h-10 border-4 border-sky-200 border-t-[#0F2C59] rounded-full animate-spin mx-auto" />
        <p className="text-sm font-bold text-slate-700">
          กำลังประมวลผลสถิติและประวัติการเข้าใช้งานระบบของครูและบุคลากร...
        </p>
      </div>
    );
  }

  const summary = data?.summary || {
    total_personnel: 0,
    teacher_count: 0,
    staff_count: 0,
    executive_count: 0,
    active_today: 0,
    consistent_7_days: 0,
    active_count: 0,
    inactive_count: 0
  };

  const pct = (part: number, total: number) =>
    total > 0 ? Math.round((part / total) * 100) : 0;

  return (
    <div className="space-y-6 font-sans">
      {/* =====================================================================
          Top Institutional Banner (Super Admin Exclusive Analytics)
         ===================================================================== */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-5 sm:p-6 shadow-md border border-slate-200/20">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="flex items-center -space-x-2 shrink-0">
              <img
                src={COLLEGE_LOGO_SRC}
                data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                onError={handleCollegeLogoError}
                alt="โลโก้วิทยาลัยฯ"
                className="w-12 h-12 rounded-full object-cover bg-white border-2 border-amber-300 shadow-md"
              />
              <img
                src={PAO_RAYONG_LOGO_SRC}
                data-supabase-src={SUPABASE_PAO_LOGO_URL}
                onError={handlePaoLogoError}
                alt="โลโก้ อบจ.ระยอง"
                className="w-11 h-11 rounded-full object-cover bg-white border-2 border-sky-200 shadow-md"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold tracking-wide">
                  SUPER ADMIN ONLY • USER ANALYTICS
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-emerald-200 border border-white/20 text-[11px] font-bold">
                  ติดตามกลุ่มครูและบุคลากรเจ้าหน้าที่ 5 กลุ่มงาน • 10 สาขาวิชา
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1 flex items-center gap-2">
                <Activity className="w-6 h-6 text-amber-300 shrink-0" />
                <span>สถิติและประวัติการเข้าใช้งานระบบ (User Analytics)</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                แดชบอร์ดติดตามอัตราการเข้าใช้งานระบบ ประวัติการบันทึกข้อมูลล่าสุด การแจ้งเตือนผู้ยังไม่เคยเข้าใช้งาน และส่งออกรายงาน Excel
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setShowReminderHistory(true)}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <History className="w-4 h-4 text-amber-300" />
              <span>ประวัติส่งแจ้งเตือน ({data?.sent_reminders.length || 0})</span>
            </button>

            <button
              type="button"
              onClick={() => fetchAnalytics(true)}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>อัปเดตสถิติล่าสุด</span>
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-bold flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* =====================================================================
          1. แดชบอร์ดสรุปภาพรวมการใช้งาน: การ์ดตัวเลข 4 การ์ด
         ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: จำนวนครูและบุคลากรทั้งหมด */}
        <button
          type="button"
          onClick={() => {
            clearAllFilters();
            setActiveTab('ALL');
            scrollToTable();
          }}
          className={`text-left p-5 rounded-2xl border bg-white shadow-xs transition hover:shadow-md cursor-pointer ${
            activeTab === 'ALL' && quickCardFilter === 'NONE'
              ? 'border-[#0F2C59] ring-2 ring-[#0F2C59]/15'
              : 'border-slate-200 hover:border-[#0F2C59]/50'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-500">
                1. จำนวนครูและบุคลากรทั้งหมด
              </div>
              <div className="text-3xl font-extrabold text-[#0F2C59] mt-1.5 tabular-nums">
                {summary.total_personnel}{' '}
                <span className="text-sm font-bold text-slate-500">คน</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-sky-50 text-[#0F2C59] border border-sky-200 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-600">
            <span>ครูผู้สอน {summary.teacher_count} คน</span>
            <span>•</span>
            <span>เจ้าหน้าที่ {summary.staff_count} คน</span>
            {summary.executive_count > 0 && (
              <>
                <span>•</span>
                <span>ผู้บริหาร {summary.executive_count}</span>
              </>
            )}
          </div>
        </button>

        {/* Card 2: เข้าใช้งานวันนี้ */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('ACTIVE');
            setQuickCardFilter(quickCardFilter === 'TODAY' ? 'NONE' : 'TODAY');
            scrollToTable();
          }}
          className={`text-left p-5 rounded-2xl border bg-white shadow-xs transition hover:shadow-md cursor-pointer ${
            quickCardFilter === 'TODAY'
              ? 'border-emerald-600 ring-2 ring-emerald-500/20'
              : 'border-slate-200 hover:border-emerald-400'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-500">
                2. เข้าใช้งานวันนี้ (Active Today)
              </div>
              <div className="text-3xl font-extrabold text-emerald-700 mt-1.5 tabular-nums">
                {summary.active_today}{' '}
                <span className="text-sm font-bold text-slate-500">คน</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="font-bold text-emerald-700">
              คิดเป็น {pct(summary.active_today, summary.total_personnel)}% ของบุคลากรทั้งหมด
            </span>
            <span className="text-slate-400 font-semibold">คลิกเพื่อกรอง</span>
          </div>
        </button>

        {/* Card 3: ใช้งานสม่ำเสมอในรอบ 7 วัน */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('ACTIVE');
            setQuickCardFilter(quickCardFilter === 'CONSISTENT_7D' ? 'NONE' : 'CONSISTENT_7D');
            scrollToTable();
          }}
          className={`text-left p-5 rounded-2xl border bg-white shadow-xs transition hover:shadow-md cursor-pointer ${
            quickCardFilter === 'CONSISTENT_7D'
              ? 'border-blue-600 ring-2 ring-blue-500/20'
              : 'border-slate-200 hover:border-blue-400'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-500">
                3. ใช้งานสม่ำเสมอในรอบ 7 วัน
              </div>
              <div className="text-3xl font-extrabold text-blue-700 mt-1.5 tabular-nums">
                {summary.consistent_7_days}{' '}
                <span className="text-sm font-bold text-slate-500">คน</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="font-bold text-blue-700">
              คิดเป็น {pct(summary.consistent_7_days, summary.total_personnel)}% ของบุคลากรทั้งหมด
            </span>
            <span className="text-slate-400 font-semibold">คลิกเพื่อกรอง</span>
          </div>
        </button>

        {/* Card 4: ยังไม่เคยเข้าใช้งานเลย (Inactive) */}
        <button
          type="button"
          onClick={() => {
            setQuickCardFilter('NONE');
            setActiveTab('INACTIVE');
            scrollToTable();
          }}
          className={`text-left p-5 rounded-2xl border shadow-xs transition hover:shadow-md cursor-pointer ${
            activeTab === 'INACTIVE'
              ? 'bg-rose-50 border-rose-600 ring-2 ring-rose-500/25'
              : 'bg-rose-50/50 border-rose-200 hover:border-rose-500'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-rose-700">
                4. ยังไม่เคยเข้าใช้งานเลย (Inactive)
              </div>
              <div className="text-3xl font-extrabold text-rose-700 mt-1.5 tabular-nums">
                {summary.inactive_count}{' '}
                <span className="text-sm font-bold text-rose-600">คน</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 border border-rose-300 flex items-center justify-center shrink-0">
              <UserX className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-rose-200/70 flex items-center justify-between text-[11px]">
            <span className="font-extrabold text-rose-700">
              คิดเป็น {pct(summary.inactive_count, summary.total_personnel)}% • ควรส่งแจ้งเตือน
            </span>
            <span className="text-rose-600 font-bold underline">ดูรายชื่อ</span>
          </div>
        </button>
      </div>

      {/* =====================================================================
          กราฟเปรียบเทียบอัตราการเข้าใช้งานแยกตาม 5 กลุ่มงาน และ 10 สาขาวิชา
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Chart 1: 5 กลุ่มงาน */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2 text-[#0F2C59] font-extrabold text-sm sm:text-base">
                <Building2 className="w-4 h-4 text-[#8B1E1E]" />
                <span>กราฟเปรียบเทียบอัตราการเข้าใช้งานแยกตาม 5 กลุ่มงาน</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                คลิกที่แท่งกราฟกลุ่มงานเพื่อกรองรายชื่อบุคลากรในตารางด้านล่างได้ทันที
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold shrink-0">
              <span className="flex items-center gap-1 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                เข้าใช้งานแล้ว
              </span>
              <span className="flex items-center gap-1 text-rose-600">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-400 inline-block" />
                ยังไม่เข้าใช้
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {(data?.department_stats || []).map((dept) => {
              const isSelected = selectedDeptFilter === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => {
                    setSelectedMajorFilter('ALL');
                    setSelectedDeptFilter(isSelected ? 'ALL' : dept.id);
                  }}
                  className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50/90 border-[#0F2C59] shadow-2xs'
                      : 'bg-slate-50/60 border-slate-100 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="font-extrabold text-slate-800 truncate">
                      {dept.name_th}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[11px] font-bold text-slate-600">
                        {dept.active}/{dept.total} คน
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                          dept.rate_percent >= 80
                            ? 'bg-emerald-100 text-emerald-800'
                            : dept.rate_percent >= 65
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {dept.rate_percent}%
                      </span>
                    </div>
                  </div>

                  {/* Stacked Comparison Bar */}
                  <div className="w-full h-3.5 bg-rose-200/80 rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-gradient-to-r from-[#0F2C59] to-emerald-600 transition-all duration-500 rounded-l-full"
                      style={{ width: `${dept.rate_percent}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5">
                    <span>เข้าใช้งานวันนี้: {dept.active_today} คน</span>
                    <span className={dept.inactive > 0 ? 'text-rose-600 font-bold' : 'text-emerald-700 font-bold'}>
                      {dept.inactive > 0
                        ? `ยังไม่เคยเข้าใช้งาน ${dept.inactive} คน`
                        : 'เข้าใช้งานครบทุกคนแล้ว (100%)'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart 2: 10 สาขาวิชา */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2 text-[#0F2C59] font-extrabold text-sm sm:text-base">
                <GraduationCap className="w-4 h-4 text-[#8B1E1E]" />
                <span>กราฟเปรียบเทียบอัตราการเข้าใช้งานแยกตาม 10 สาขาวิชา</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                เปรียบเทียบการเข้าใช้งานของครูผู้สอนทั้ง 10 สาขาวิชา (คลิกแท่งกราฟเพื่อกรองตาราง)
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-extrabold shrink-0 flex items-center gap-1">
              <BarChart3 className="w-3.5 h-3.5 text-[#0F2C59]" />
              <span>10 สาขาวิชา</span>
            </span>
          </div>

          <div className="space-y-2.5">
            {(data?.major_stats || []).map((maj, idx) => {
              const isSelected = selectedMajorFilter === maj.code;
              return (
                <button
                  key={maj.code}
                  type="button"
                  onClick={() => {
                    setSelectedDeptFilter('ALL');
                    setSelectedMajorFilter(isSelected ? 'ALL' : maj.code);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-amber-50 border-amber-500 shadow-2xs'
                      : 'bg-slate-50/50 border-slate-100 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-bold text-slate-800 truncate">
                      <span className="text-[#8B1E1E] font-extrabold mr-1">{idx + 1}.</span>
                      {maj.name_th}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[11px] text-slate-500 font-semibold">
                        {maj.active}/{maj.total} คน
                        {maj.inactive > 0 ? ` (ยังไม่ใช้ ${maj.inactive})` : ''}
                      </span>
                      <span
                        className={`min-w-[42px] text-center px-1.5 py-0.5 rounded text-[11px] font-extrabold ${
                          maj.rate_percent === 100
                            ? 'bg-emerald-100 text-emerald-800'
                            : maj.rate_percent >= 65
                            ? 'bg-sky-100 text-[#0F2C59]'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {maj.rate_percent}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-rose-200/80 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-l-full transition-all duration-500 ${
                        maj.rate_percent === 100
                          ? 'bg-emerald-600'
                          : maj.rate_percent >= 65
                          ? 'bg-[#0F2C59]'
                          : 'bg-amber-500'
                      }`}
                      style={{ width: `${maj.rate_percent}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* =====================================================================
          2. ตารางประวัติการเข้าใช้งานและรายชื่อผู้ไม่เข้าใช้งาน (Audit Log & Inactive Tracker)
          3. ปุ่มส่งออกรายงานสถิติเป็น Excel (.csv UTF-8 BOM / .xlsx) ที่มุมขวาบนของตาราง
         ===================================================================== */}
      <div
        ref={tableSectionRef}
        className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4"
      >
        {/* Table Header + Export Excel Button at Top-Right */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              ตารางประวัติการเข้าใช้งานและรายชื่อผู้ไม่เข้าใช้งาน (Audit Log &amp; Inactive Tracker)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงข้อมูลการเข้าสู่ระบบล่าสุด จำนวนครั้ง เมนูที่บันทึกข้อมูลล่าสุด และปุ่มส่งข้อความแจ้งเตือนไปยังกล่องแชทผู้ใช้งาน
            </p>
          </div>

          {/* 3. ปุ่ม "ส่งออกรายงานสถิติเป็น Excel" ที่มุมขวาบนของตาราง */}
          <div className="relative self-start lg:self-auto" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setIsExportMenuOpen((prev) => !prev)}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-amber-300" />
              <span>ส่งออกรายงานสถิติเป็น Excel</span>
              <ChevronDown className="w-4 h-4" />
            </button>

            {isExportMenuOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 overflow-hidden py-1.5">
                <div className="px-3.5 py-2 border-b border-slate-100 bg-slate-50">
                  <div className="text-[11px] font-extrabold text-slate-800">
                    เลือกรายงานและรูปแบบไฟล์ที่ต้องการส่งออก
                  </div>
                  <div className="text-[10px] text-slate-500">
                    รองรับ UTF-8 BOM (.csv) และ Excel (.xlsx) ภาษาไทยไม่เพี้ยน 100%
                  </div>
                </div>

                {/* Group 1: เฉพาะกลุ่มที่ยังไม่เข้าใช้งาน (Inactive) */}
                <div className="px-3.5 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                  เฉพาะกลุ่มที่ยังไม่เข้าใช้งาน ({summary.inactive_count} คน)
                </div>
                <button
                  type="button"
                  onClick={() => handleExportReport('INACTIVE', 'xlsx')}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>ส่งออกเฉพาะ Inactive (.xlsx)</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-extrabold">
                    Excel
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportReport('INACTIVE', 'csv')}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-sky-700 shrink-0" />
                    <span>ส่งออกเฉพาะ Inactive (.csv)</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 text-[10px] font-extrabold">
                    UTF-8 BOM
                  </span>
                </button>

                {/* Group 2: ประวัติการเข้าใช้งานทั้งหมดพร้อมวันที่เวลา */}
                <div className="px-3.5 pt-2.5 pb-1 mt-1 border-t border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-[#0F2C59]">
                  ประวัติการเข้าใช้งานทั้งหมดพร้อมวันที่เวลา ({summary.total_personnel} คน)
                </div>
                <button
                  type="button"
                  onClick={() => handleExportReport('ALL', 'xlsx')}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-sky-50 hover:text-[#0F2C59] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>ส่งออกประวัติทั้งหมด (.xlsx + 3 ชีตสรุป)</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-extrabold">
                    Excel
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportReport('ALL', 'csv')}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-sky-50 hover:text-[#0F2C59] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-sky-700 shrink-0" />
                    <span>ส่งออกประวัติทั้งหมด (.csv)</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 text-[10px] font-extrabold">
                    UTF-8 BOM
                  </span>
                </button>

                {/* Group 3: Active Only */}
                <div className="px-3.5 pt-2 pb-1 mt-1 border-t border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                  เฉพาะผู้เข้าใช้งานแล้ว ({summary.active_count} คน)
                </div>
                <button
                  type="button"
                  onClick={() => handleExportReport('ACTIVE', 'csv')}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>ส่งออกเฉพาะ Active (.csv UTF-8 BOM)</span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3 Category Switch Tabs + Search & Dropdown Filters */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* 3-Tab Switcher: [ทั้งหมด] | [เข้าใช้งานแล้ว (Active)] | [ยังไม่เคยเข้าใช้งานเลย (Inactive)] */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setActiveTab('ALL');
                setQuickCardFilter('NONE');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                activeTab === 'ALL'
                  ? 'bg-[#0F2C59] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              ทั้งหมด ({summary.total_personnel})
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('ACTIVE');
                setQuickCardFilter('NONE');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                activeTab === 'ACTIVE'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              เข้าใช้งานแล้ว (Active) ({summary.active_count})
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('INACTIVE');
                setQuickCardFilter('NONE');
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'INACTIVE'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>ยังไม่เคยเข้าใช้งานเลย (Inactive) ({summary.inactive_count})</span>
            </button>
          </div>

          {/* Search & Secondary Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 sm:flex-none sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อ, ตำแหน่ง, เมนูล่าสุด..."
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs text-slate-900 focus:outline-none focus:border-[#0F2C59]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#0F2C59]"
            >
              <option value="ALL">ทุกตำแหน่ง (ครู/เจ้าหน้าที่)</option>
              <option value="ครู">เฉพาะครูผู้สอน</option>
              <option value="เจ้าหน้าที่">เฉพาะเจ้าหน้าที่</option>
              <option value="ผู้บริหาร">เฉพาะผู้บริหาร</option>
            </select>

            <select
              value={selectedDeptFilter}
              onChange={(e) => {
                setSelectedDeptFilter(e.target.value);
                setSelectedMajorFilter('ALL');
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#0F2C59]"
            >
              <option value="ALL">ทุกกลุ่มงาน (5 กลุ่มงาน)</option>
              {(data?.department_stats || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name_th}
                </option>
              ))}
            </select>

            {hasExtraFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <FilterX className="w-3.5 h-3.5" />
                <span>ล้างตัวกรอง</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Filter Pill Indicator */}
        {(selectedMajorFilter !== 'ALL' || quickCardFilter !== 'NONE') && (
          <div className="flex items-center gap-2 flex-wrap text-xs bg-sky-50 border border-sky-200 rounded-xl px-3.5 py-2 text-[#0F2C59] font-bold">
            <span>กำลังกรองข้อมูล:</span>
            {quickCardFilter === 'TODAY' && (
              <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px]">
                เข้าใช้งานวันนี้เท่านั้น
              </span>
            )}
            {quickCardFilter === 'CONSISTENT_7D' && (
              <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[11px]">
                ใช้งานสม่ำเสมอในรอบ 7 วัน
              </span>
            )}
            {selectedMajorFilter !== 'ALL' && (
              <span className="px-2 py-0.5 rounded bg-amber-500 text-white text-[11px]">
                สาขาวิชา:{' '}
                {data?.major_stats.find((m) => m.code === selectedMajorFilter)?.name_th ||
                  selectedMajorFilter}
              </span>
            )}
            <span className="ml-auto text-slate-600">
              พบ {filteredRecords.length} รายการ
            </span>
          </div>
        )}

        {/* Main Audit Log & Inactive Tracker Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold text-slate-600 uppercase">
                <th className="py-3 px-3.5">ชื่อ-สกุล</th>
                <th className="py-3 px-3">ตำแหน่ง (ครู/เจ้าหน้าที่)</th>
                <th className="py-3 px-3">กลุ่มงานที่สังกัด</th>
                <th className="py-3 px-3 whitespace-nowrap">วันเวลาที่ล็อกอินล่าสุด</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">จำนวนครั้งที่เข้าใช้</th>
                <th className="py-3 px-3">เมนูที่เข้าไปบันทึกข้อมูลล่าสุด</th>
                <th className="py-3 px-3.5 text-right whitespace-nowrap">การแจ้งเตือน / สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 font-semibold">
                    ไม่พบรายชื่อครูหรือบุคลากรตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const isInactive = rec.status === 'INACTIVE';
                  return (
                    <tr
                      key={rec.id}
                      className={`transition ${
                        isInactive
                          ? 'bg-rose-50/90 hover:bg-rose-100/75 border-l-4 border-l-rose-600'
                          : 'bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      {/* 1. ชื่อ-สกุล */}
                      <td className="py-3 px-3.5">
                        <div className="font-extrabold text-slate-900 text-xs sm:text-sm flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isInactive
                                ? 'bg-rose-600'
                                : rec.is_active_today
                                ? 'bg-emerald-500'
                                : 'bg-sky-500'
                            }`}
                          />
                          <span>{rec.full_name}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono pl-4">
                          @{rec.username}
                        </div>
                      </td>

                      {/* 2. ตำแหน่ง (ครู/เจ้าหน้าที่) */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                              rec.role_type === 'ครู'
                                ? 'bg-sky-100 text-[#0F2C59]'
                                : rec.role_type === 'ผู้บริหาร'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-slate-200 text-slate-800'
                            }`}
                          >
                            {rec.role_type}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-700 leading-snug max-w-[230px]">
                          {rec.position_title}
                        </div>
                      </td>

                      {/* 3. กลุ่มงานที่สังกัด */}
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#0F2C59] text-xs">
                          {rec.department_name}
                        </div>
                        {rec.major_name && (
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            สาขาวิชา: {rec.major_name}
                          </div>
                        )}
                      </td>

                      {/* 4. วันเวลาที่ล็อกอินล่าสุด */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {isInactive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 border border-rose-300 font-extrabold text-[11px]">
                            <UserX className="w-3.5 h-3.5" />
                            <span>ยังไม่เคยเข้าใช้งานเลย</span>
                          </span>
                        ) : (
                          <div>
                            <div className="font-bold text-slate-800 flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>{formatThaiDateTime(rec.last_login_at)}</span>
                            </div>
                            <div className="flex items-center gap-1 mt-1">
                              {rec.is_active_today && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                  วันนี้
                                </span>
                              )}
                              {rec.is_consistent_7d && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-extrabold">
                                  สม่ำเสมอ 7 วัน
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* 5. จำนวนครั้งที่เข้าใช้งาน */}
                      <td className="py-3 px-3 text-center whitespace-nowrap tabular-nums">
                        <span
                          className={`inline-flex items-center justify-center min-w-[54px] px-2.5 py-1 rounded-lg font-extrabold text-xs ${
                            isInactive
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-slate-100 text-[#0F2C59]'
                          }`}
                        >
                          {rec.login_count} ครั้ง
                        </span>
                      </td>

                      {/* 6. เมนูที่เข้าไปบันทึกข้อมูลล่าสุด */}
                      <td className="py-3 px-3">
                        {isInactive ? (
                          <span className="text-[11px] text-rose-700/80 font-semibold italic">
                            ยังไม่มีประวัติการบันทึกข้อมูล
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-[11px] max-w-[260px]">
                            {rec.last_action_menu}
                          </span>
                        )}
                      </td>

                      {/* 7. ปุ่ม "ส่งข้อความแจ้งเตือน" สำหรับผู้ยังไม่เข้าใช้งาน / สถานะ */}
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        {isInactive ? (
                          <div className="flex flex-col items-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenReminderModal(rec)}
                              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>ส่งข้อความแจ้งเตือน</span>
                            </button>
                            {rec.reminder_count > 0 && (
                              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                ส่งแจ้งเตือนแล้ว {rec.reminder_count} ครั้ง
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Active</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* =====================================================================
          Modal: ส่งข้อความแจ้งเตือนไปยังกล่องแชทของผู้ใช้งาน (Inactive Reminder)
         ===================================================================== */}
      {reminderTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSendReminder}
            className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-extrabold text-rose-700 uppercase flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>ส่งข้อความกระตุ้นเตือนไปยังกล่องแชทผู้ใช้งาน</span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
                  ถึง: {reminderTarget.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  {reminderTarget.position_title} • {reminderTarget.department_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReminderTarget(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Templates */}
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-700">
                เลือกข้อความแจ้งเตือนสำเร็จรูป:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {['เชิญเข้าใช้งานระบบประจำสัปดาห์', 'แจ้งเตือนยังไม่เข้าใช้งานครั้งแรก', 'แจ้งเตือนบันทึกข้อมูล EduSmart'].map(
                  (label, idx) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() =>
                        setReminderMessage(
                          REMINDER_TEMPLATES[idx].replace('{name}', reminderTarget.full_name)
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-50 hover:text-[#0F2C59] text-slate-700 text-[11px] font-bold border border-slate-200 transition cursor-pointer"
                    >
                      {label}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-700">
                ข้อความที่จะส่งไปยังกล่องแชทและศูนย์แจ้งเตือนของ {reminderTarget.full_name}:
              </label>
              <textarea
                rows={4}
                required
                value={reminderMessage}
                onChange={(e) => setReminderMessage(e.target.value)}
                className="w-full p-3 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
                placeholder="พิมพ์ข้อความแจ้งเตือนกระตุ้นการเข้าใช้งานระบบ..."
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReminderTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSendingReminder || !reminderMessage.trim()}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSendingReminder ? 'กำลังส่งข้อความ...' : 'ส่งข้อความไปยังกล่องแชททันที'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =====================================================================
          Modal: ประวัติข้อความแจ้งเตือนที่ส่งไปยังกล่องแชทผู้ใช้งาน
         ===================================================================== */}
      {showReminderHistory && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-[#0F2C59]" />
                  <span>ประวัติการส่งข้อความแจ้งเตือนไปยังกล่องแชท</span>
                </h3>
                <p className="text-xs text-slate-500">
                  บันทึกถาวรในฐานข้อมูล PostgreSQL พร้อมส่งเข้าศูนย์แจ้งเตือนของผู้ใช้งาน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReminderHistory(false)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {!data?.sent_reminders || data.sent_reminders.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  ยังไม่มีประวัติการส่งข้อความแจ้งเตือน
                </div>
              ) : (
                data.sent_reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="font-extrabold text-xs sm:text-sm text-[#0F2C59]">
                        ถึง: {rem.target_name}
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {formatThaiDateTime(rem.sent_at)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {rem.target_position} • {rem.department_name}
                    </div>
                    <p className="text-xs text-slate-800 bg-white border border-slate-200 rounded-xl p-2.5 leading-relaxed">
                      {rem.message}
                    </p>
                    <div className="text-[10px] font-bold text-emerald-700 flex items-center justify-between">
                      <span>ส่งโดย: {rem.sent_by}</span>
                      <span>ช่องทาง: กล่องแชทและศูนย์แจ้งเตือนในระบบ</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
