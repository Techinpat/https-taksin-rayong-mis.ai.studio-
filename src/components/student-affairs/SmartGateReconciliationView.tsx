/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * กลุ่มงานพัฒนานักเรียน นักศึกษา
 * 2. ระบบกระทบยอดเวลาสแกนประตูและเข้าห้องเรียน (Smart-Gate Reconciliation)
 *    - หน้าต่างประมวลผลเปรียบเทียบข้อมูลสแกนบัตรหน้าประตู (Smart-Gate) กับการเช็คชื่อในห้องเรียนประจำวัน
 *    - แยกแสดงรายชื่อผู้ผิดปกติ 3 กลุ่มชัดเจน:
 *      (1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน)
 *      (2) ไม่สแกนประตูแต่มีชื่อในห้อง (ลืมบัตร/ฝากสแกนแทน)
 *      (3) ไม่เคยสแกนบัตรเลยตลอดสัปดาห์
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  DoorOpen,
  AlertTriangle,
  UserX,
  CreditCard,
  CalendarOff,
  RefreshCw,
  CheckCircle2,
  Bell,
  ShieldAlert,
  Search,
  Download,
  Printer,
  Plus,
  X,
  Clock
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

export interface SmartGateReconciliationViewProps {
  currentUser?: EnrichedAuthUser | null;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type GateAnomalyGroup =
  | 'GROUP_1_GATE_IN_CLASS_ABSENT'
  | 'GROUP_2_NO_GATE_CLASS_PRESENT'
  | 'GROUP_3_NEVER_SCANNED_WEEK';

interface SmartGateAnomalyRecord {
  id: string;
  reconcile_code: string;
  date: string;
  anomaly_group: GateAnomalyGroup;
  anomaly_group_label: string;
  student_code: string;
  student_name: string;
  class_room: string;
  major_name: string;
  advisor_name: string;
  parent_phone: string;
  gate_scan_status: 'SCANNED_IN' | 'NO_SCAN_TODAY' | 'ZERO_SCAN_ALL_WEEK';
  gate_scan_time: string | null;
  gate_name: string | null;
  gate_device_method: string | null;
  weekly_gate_scan_days: number;
  weekly_days_matrix: Record<'MON' | 'TUE' | 'WED' | 'THU' | 'FRI', boolean>;
  classroom_status: 'ABSENT' | 'PRESENT' | 'UNRECORDED_WEEK';
  period_label: string;
  course_code: string;
  course_name: string;
  teacher_name: string;
  classroom_check_time: string;
  anomaly_diagnosis: string;
  follow_up_status:
    | 'PENDING_CHECK'
    | 'NOTIFIED_PARENT_ADVISOR'
    | 'VERIFIED_FORGOT_CARD'
    | 'FORWARDED_TO_CONDUCT';
  follow_up_note: string;
  updated_at: string;
}

interface ReconciliationSummary {
  total_students_enrolled: number;
  total_gate_scans_today: number;
  normal_matched_count: number;
  total_anomalies: number;
  group1_truancy_count: number;
  group2_no_gate_scan_count: number;
  group3_never_scanned_week_count: number;
}

function formatThaiDateTime(iso?: string | null): string {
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

function getFollowUpBadge(status: SmartGateAnomalyRecord['follow_up_status']): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'FORWARDED_TO_CONDUCT':
      return {
        label: 'ส่งตัดคะแนนงานปกครองแล้ว (-15)',
        className: 'bg-rose-100 text-rose-900 border-rose-300'
      };
    case 'NOTIFIED_PARENT_ADVISOR':
      return {
        label: 'แจ้งผู้ปกครอง & ครูที่ปรึกษาแล้ว',
        className: 'bg-sky-100 text-sky-900 border-sky-300'
      };
    case 'VERIFIED_FORGOT_CARD':
      return {
        label: 'ยืนยันตัวตนแล้ว (ลืมบัตรประจำตัว)',
        className: 'bg-emerald-100 text-emerald-900 border-emerald-300'
      };
    case 'PENDING_CHECK':
    default:
      return {
        label: 'รอตรวจสอบ / ติดตามผล',
        className: 'bg-amber-100 text-amber-900 border-amber-300'
      };
  }
}

export const SmartGateReconciliationView: React.FC<SmartGateReconciliationViewProps> = ({
  onShowToast
}) => {
  // =========================================================================
  // ALL REACT HOOKS DECLARED STRICTLY AT THE TOP OF THE COMPONENT
  // =========================================================================
  const [loading, setLoading] = useState<boolean>(true);
  const [reconciling, setReconciling] = useState<boolean>(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [reconcileDate, setReconcileDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [lastReconciledAt, setLastReconciledAt] = useState<string>('');
  const [records, setRecords] = useState<SmartGateAnomalyRecord[]>([]);
  const [summary, setSummary] = useState<ReconciliationSummary>({
    total_students_enrolled: 420,
    total_gate_scans_today: 398,
    normal_matched_count: 389,
    total_anomalies: 0,
    group1_truancy_count: 0,
    group2_no_gate_scan_count: 0,
    group3_never_scanned_week_count: 0
  });

  const [activeGroupTab, setActiveGroupTab] = useState<'ALL_3_GROUPS' | GateAnomalyGroup>('ALL_3_GROUPS');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showSimulateModal, setShowSimulateModal] = useState<boolean>(false);
  const [simulateForm, setSimulateForm] = useState<{
    anomaly_group: GateAnomalyGroup;
    student_code: string;
    student_name: string;
    class_room: string;
    major_name: string;
    gate_scan_time: string;
    period_label: string;
    course_code: string;
    course_name: string;
    anomaly_diagnosis: string;
  }>({
    anomaly_group: 'GROUP_1_GATE_IN_CLASS_ABSENT',
    student_code: '6720204015',
    student_name: 'นายธนกฤต พัฒนาระยอง',
    class_room: 'ปวช.2/1',
    major_name: 'สาขาวิชาเทคโนโลยีธุรกิจดิจิทัล',
    gate_scan_time: '07:39 น.',
    period_label: 'คาบที่ 1–2 (08:30 – 10:30 น.)',
    course_code: '20204-2004',
    course_name: 'การเขียนโปรแกรมคอมพิวเตอร์และอัลกอริทึม',
    anomaly_diagnosis: ''
  });

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) onShowToast(msg, type);
    },
    [onShowToast]
  );

  const fetchReconciliationData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/student-affairs/smart-gate-reconciliation', {
        credentials: 'include'
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'โหลดข้อมูลกระทบยอด Smart-Gate ไม่สำเร็จ');
      }
      const data = json.data;
      setRecords(Array.isArray(data.records) ? data.records : []);
      if (data.summary) setSummary(data.summary);
      if (data.last_reconciled_at) setLastReconciledAt(data.last_reconciled_at);
    } catch (err: any) {
      notify(err?.message || 'ไม่สามารถโหลดข้อมูลกระทบยอด Smart-Gate ได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchReconciliationData();
  }, [fetchReconciliationData]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (!q) return true;
      return (
        r.student_name.toLowerCase().includes(q) ||
        r.student_code.toLowerCase().includes(q) ||
        r.class_room.toLowerCase().includes(q) ||
        r.course_code.toLowerCase().includes(q) ||
        r.course_name.toLowerCase().includes(q) ||
        r.reconcile_code.toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery]);

  const group1Records = useMemo(
    () => filteredRecords.filter((r) => r.anomaly_group === 'GROUP_1_GATE_IN_CLASS_ABSENT'),
    [filteredRecords]
  );
  const group2Records = useMemo(
    () => filteredRecords.filter((r) => r.anomaly_group === 'GROUP_2_NO_GATE_CLASS_PRESENT'),
    [filteredRecords]
  );
  const group3Records = useMemo(
    () => filteredRecords.filter((r) => r.anomaly_group === 'GROUP_3_NEVER_SCANNED_WEEK'),
    [filteredRecords]
  );

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const handleRunReconciliation = async () => {
    setReconciling(true);
    try {
      const res = await fetch('/api/student-affairs/smart-gate-reconciliation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reconcile_date: reconcileDate })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ประมวลผลกระทบยอดไม่สำเร็จ');
      }
      setRecords(json.data.records || []);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.last_reconciled_at) setLastReconciledAt(json.data.last_reconciled_at);
      notify(json.message || 'ประมวลผลเปรียบเทียบข้อมูลสแกนประตูกับห้องเรียนสำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการประมวลผลกระทบยอด', 'error');
    } finally {
      setReconciling(false);
    }
  };

  const handleSimulateAnomalySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simulateForm.student_code.trim() || !simulateForm.student_name.trim()) {
      notify('กรุณากรอกรหัสนักเรียนและชื่อ-นามสกุล', 'error');
      return;
    }
    setReconciling(true);
    try {
      const res = await fetch('/api/student-affairs/smart-gate-reconciliation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          reconcile_date: reconcileDate,
          simulate_anomaly: true,
          ...simulateForm
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'บันทึกไม่สำเร็จ');
      setRecords(json.data.records || []);
      if (json.data.summary) setSummary(json.data.summary);
      if (json.data.last_reconciled_at) setLastReconciledAt(json.data.last_reconciled_at);
      setShowSimulateModal(false);
      notify('เพิ่มข้อมูลจำลองและประมวลผลกระทบยอด Smart-Gate สำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'บันทึกไม่สำเร็จ', 'error');
    } finally {
      setReconciling(false);
    }
  };

  const handleFollowUpAction = async (
    rec: SmartGateAnomalyRecord,
    follow_up_status: SmartGateAnomalyRecord['follow_up_status']
  ) => {
    setUpdatingId(rec.id);
    try {
      const res = await fetch(
        `/api/student-affairs/smart-gate-reconciliation/${encodeURIComponent(rec.id)}/action`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ follow_up_status })
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'อัปเดตสถานะไม่สำเร็จ');
      }
      setRecords(json.data.records || []);
      if (json.data.summary) setSummary(json.data.summary);
      notify(json.message || 'อัปเดตสถานะการตรวจสอบเรียบร้อยแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'อัปเดตสถานะไม่สำเร็จ', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportReconciliationCsv = () => {
    const headers = [
      'รหัสกระทบยอด',
      'วันที่',
      'กลุ่มความผิดปกติ (3 กลุ่ม)',
      'รหัสนักเรียน',
      'ชื่อ-นามสกุล',
      'ห้องเรียน',
      'สาขาวิชา',
      'เวลาสแกนประตู Smart-Gate',
      'จุดสแกนประตู',
      'สถานะเช็คชื่อในห้องเรียน',
      'คาบเรียน / รายวิชา',
      'ครูผู้สอน / ครูที่ปรึกษา',
      'ผลการวิเคราะห์ความผิดปกติ',
      'สถานะการติดตามผล'
    ];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...records.map((r) =>
        [
          r.reconcile_code,
          r.date,
          r.anomaly_group_label,
          r.student_code,
          r.student_name,
          r.class_room,
          r.major_name,
          r.gate_scan_time || 'ไม่พบการสแกนบัตร',
          r.gate_name || '-',
          r.classroom_status === 'PRESENT'
            ? 'มีชื่อในห้องเรียน (มาเรียน)'
            : r.classroom_status === 'ABSENT'
            ? 'ขาดเรียนในห้อง'
            : 'ไม่สแกนตลอดสัปดาห์ (0/5 วัน)',
          `${r.period_label} · ${r.course_code} ${r.course_name}`,
          r.teacher_name,
          r.anomaly_diagnosis,
          getFollowUpBadge(r.follow_up_status).label
        ]
          .map(escapeCsvCell)
          .join(',')
      )
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `รายงานกระทบยอด_SmartGate_ห้องเรียน_${reconcileDate}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('ส่งออกรายงานกระทบยอด Smart-Gate (.csv) สำเร็จ', 'success');
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Top Control & Reconciliation Engine Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 print:hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-700">
              <span>กลุ่มงานพัฒนานักเรียน นักศึกษา</span>
              <span>·</span>
              <span>Smart-Gate & Classroom Attendance Reconciliation Engine</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              ระบบกระทบยอดเวลาสแกนประตูและเข้าห้องเรียน (Smart-Gate Reconciliation)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-4xl">
              หน้าต่างประมวลผลเปรียบเทียบข้อมูลสแกนบัตรหน้าประตู (Smart-Gate) กับการเช็คชื่อในห้องเรียนประจำวัน แยกแสดงรายชื่อผู้ผิดปกติ 3 กลุ่มชัดเจน: (1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน), (2) ไม่สแกนประตูแต่มีชื่อในห้อง (ลืมบัตร/ฝากสแกนแทน) และ (3) ไม่เคยสแกนบัตรเลยตลอดสัปดาห์
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="date"
              value={reconcileDate}
              onChange={(e) => setReconcileDate(e.target.value)}
              aria-label="วันที่ประมวลผลกระทบยอด"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs font-semibold text-slate-900"
            />
            <button
              type="button"
              onClick={handleRunReconciliation}
              disabled={reconciling || loading}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${reconciling ? 'animate-spin' : ''}`} />
              <span>
                {reconciling ? 'กำลังประมวลผลกระทบยอด...' : 'ประมวลผลเปรียบเทียบข้อมูล (Reconcile Now)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowSimulateModal(true)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-emerald-700" />
              <span>จำลองข้อมูลผิดปกติ</span>
            </button>
            <button
              type="button"
              onClick={handleExportReconciliationCsv}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>ส่งออก Excel (.csv)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์ PDF</span>
            </button>
          </div>
        </div>

        {/* Reconciliation Summary Cards (3 Anomaly Groups + Normal Matched) */}
        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => setActiveGroupTab('GROUP_1_GATE_IN_CLASS_ABSENT')}
            className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
              activeGroupTab === 'GROUP_1_GATE_IN_CLASS_ABSENT'
                ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-500/20'
                : 'bg-rose-50/60 border-rose-200 hover:border-rose-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-900">
                กลุ่มที่ 1: สแกนเข้าประตูแต่ขาดเรียน
              </span>
              <UserX className="w-4 h-4 text-rose-700" />
            </div>
            <div className="text-2xl font-bold text-rose-800 font-mono tabular-nums mt-1.5">
              {group1Records.length} <span className="text-xs font-sans font-semibold">คน (หนีเรียนรายคาบ)</span>
            </div>
            <div className="text-[11px] text-rose-700 mt-1">
              พบเวลาสแกนบัตรเข้าประตูเช้า แต่ครูเช็คชื่อ "ขาดเรียน" ในห้องเรียน
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveGroupTab('GROUP_2_NO_GATE_CLASS_PRESENT')}
            className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
              activeGroupTab === 'GROUP_2_NO_GATE_CLASS_PRESENT'
                ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-500/20'
                : 'bg-amber-50/60 border-amber-200 hover:border-amber-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-950">
                กลุ่มที่ 2: ไม่สแกนประตูแต่มีชื่อในห้อง
              </span>
              <CreditCard className="w-4 h-4 text-amber-700" />
            </div>
            <div className="text-2xl font-bold text-amber-800 font-mono tabular-nums mt-1.5">
              {group2Records.length}{' '}
              <span className="text-xs font-sans font-semibold">คน (ลืมบัตร / ฝากสแกนแทน)</span>
            </div>
            <div className="text-[11px] text-amber-800 mt-1">
              ไม่มีประวัติแตะบัตรที่ประตู Smart-Gate แต่มีชื่อเช็คชื่อมาเรียนในห้อง
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveGroupTab('GROUP_3_NEVER_SCANNED_WEEK')}
            className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
              activeGroupTab === 'GROUP_3_NEVER_SCANNED_WEEK'
                ? 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-500/20'
                : 'bg-indigo-50/60 border-indigo-200 hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-950">
                กลุ่มที่ 3: ไม่เคยสแกนบัตรเลยตลอดสัปดาห์
              </span>
              <CalendarOff className="w-4 h-4 text-indigo-700" />
            </div>
            <div className="text-2xl font-bold text-indigo-900 font-mono tabular-nums mt-1.5">
              {group3Records.length}{' '}
              <span className="text-xs font-sans font-semibold">คน (สแกน 0/5 วันทำการ)</span>
            </div>
            <div className="text-[11px] text-indigo-800 mt-1">
              ไม่พบการแตะบัตรผ่านประตูตลอดทั้งสัปดาห์ (จันทร์–ศุกร์)
            </div>
          </button>

          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-950">
                ข้อมูลตรงกันปกติ (สแกนประตู + เข้าห้องเรียน)
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="text-2xl font-bold text-emerald-800 font-mono tabular-nums mt-1.5">
              {summary.normal_matched_count}{' '}
              <span className="text-xs font-sans font-semibold">
                / {summary.total_students_enrolled} คน
              </span>
            </div>
            <div className="text-[11px] text-emerald-800 mt-1 font-mono">
              ประมวลผลล่าสุด: {formatThaiDateTime(lastReconciledAt)}
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: 'ALL_3_GROUPS',
                  label: `แสดงครบทั้ง 3 กลุ่มความผิดปกติ (${filteredRecords.length})`
                },
                {
                  id: 'GROUP_1_GATE_IN_CLASS_ABSENT',
                  label: `(1) สแกนเข้าประตูแต่ขาดเรียน (${group1Records.length})`
                },
                {
                  id: 'GROUP_2_NO_GATE_CLASS_PRESENT',
                  label: `(2) ไม่สแกนประตูแต่มีชื่อในห้อง (${group2Records.length})`
                },
                {
                  id: 'GROUP_3_NEVER_SCANNED_WEEK',
                  label: `(3) ไม่เคยสแกนบัตรเลยตลอดสัปดาห์ (${group3Records.length})`
                }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGroupTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition ${
                  activeGroupTab === tab.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัสนักเรียน / ชื่อ / ห้อง / วิชา..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-full sm:w-64 focus:outline-none focus:border-emerald-600"
            />
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* GROUP 1: สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน)                       */}
      {/* ================================================================= */}
      {(activeGroupTab === 'ALL_3_GROUPS' || activeGroupTab === 'GROUP_1_GATE_IN_CLASS_ABSENT') && (
        <div className="bg-white border-2 border-rose-200 rounded-2xl overflow-hidden">
          <div className="p-4 sm:px-6 bg-rose-50 border-b border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-rose-700 text-white flex items-center justify-center shrink-0">
                <UserX className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-rose-950">
                  กลุ่มที่ 1: สแกนเข้าประตูแต่ขาดเรียน — สันนิษฐานหนีเรียนรายคาบ ({group1Records.length} คน)
                </h2>
                <p className="text-xs text-rose-800">
                  มีบันทึกเวลาแตะบัตรผ่านประตู Smart-Gate เข้าวิทยาลัยฯ ช่วงเช้า แต่ครูประจำวิชาเช็คชื่อว่า "ขาดเรียน" ในห้องเรียน
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[960px]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">รหัส / นักเรียน</th>
                  <th className="py-3 px-3">ข้อมูลสแกนประตู (Smart-Gate)</th>
                  <th className="py-3 px-3">ข้อมูลเช็คชื่อห้องเรียน (ขาดเรียน)</th>
                  <th className="py-3 px-3">ผลการเปรียบเทียบความผิดปกติ</th>
                  <th className="py-3 px-3">สถานะติดตามผล</th>
                  <th className="py-3 px-4 text-right print:hidden">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {group1Records.map((rec) => {
                  const badge = getFollowUpBadge(rec.follow_up_status);
                  return (
                    <tr key={rec.id} className="hover:bg-rose-50/30">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{rec.student_name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {rec.student_code} · {rec.class_room}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ผู้ปกครอง: {rec.parent_phone}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-emerald-700 flex items-center gap-1">
                          <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>สแกนเข้า {rec.gate_scan_time}</span>
                        </div>
                        <div className="text-[11px] text-slate-600">{rec.gate_name}</div>
                        <div className="text-[10px] text-slate-400">{rec.gate_device_method}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-rose-700">
                          ขาดเรียน · {rec.period_label}
                        </div>
                        <div className="font-semibold text-slate-800">
                          {rec.course_code} {rec.course_name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ผู้สอน: {rec.teacher_name} (เช็คเมื่อ {rec.classroom_check_time})
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="text-slate-800 font-medium">{rec.anomaly_diagnosis}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{rec.follow_up_note}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-block ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right print:hidden">
                        <div className="flex flex-col sm:flex-row items-end sm:items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={updatingId === rec.id}
                            onClick={() => handleFollowUpAction(rec, 'NOTIFIED_PARENT_ADVISOR')}
                            className="px-2.5 py-1.5 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>แจ้งผู้ปกครอง</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              updatingId === rec.id || rec.follow_up_status === 'FORWARDED_TO_CONDUCT'
                            }
                            onClick={() => handleFollowUpAction(rec, 'FORWARDED_TO_CONDUCT')}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>ส่งตัดคะแนน (-15)</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* GROUP 2: ไม่สแกนประตูแต่มีชื่อในห้อง (ลืมบัตร/ฝากสแกนแทน)          */}
      {/* ================================================================= */}
      {(activeGroupTab === 'ALL_3_GROUPS' || activeGroupTab === 'GROUP_2_NO_GATE_CLASS_PRESENT') && (
        <div className="bg-white border-2 border-amber-200 rounded-2xl overflow-hidden">
          <div className="p-4 sm:px-6 bg-amber-50 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-amber-950">
                  กลุ่มที่ 2: ไม่สแกนประตูแต่มีชื่อในห้อง — ลืมบัตรประจำตัว หรือ ฝากสแกน/ฝากเช็คชื่อแทน ({group2Records.length} คน)
                </h2>
                <p className="text-xs text-amber-900">
                  ไม่พบข้อมูลแตะบัตรผ่านประตู Smart-Gate หน้าวิทยาลัยฯ แต่ปรากฏสถานะ "มาเรียน" ในการเช็คชื่อรายวิชา
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[960px]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">รหัส / นักเรียน</th>
                  <th className="py-3 px-3">ข้อมูลสแกนประตู (Smart-Gate)</th>
                  <th className="py-3 px-3">ข้อมูลเช็คชื่อห้องเรียน (มีชื่อในห้อง)</th>
                  <th className="py-3 px-3">ผลการเปรียบเทียบความผิดปกติ</th>
                  <th className="py-3 px-3">สถานะติดตามผล</th>
                  <th className="py-3 px-4 text-right print:hidden">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {group2Records.map((rec) => {
                  const badge = getFollowUpBadge(rec.follow_up_status);
                  return (
                    <tr key={rec.id} className="hover:bg-amber-50/30">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{rec.student_name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {rec.student_code} · {rec.class_room}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ที่ปรึกษา: {rec.advisor_name}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-amber-800 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>ไม่พบประวัติสแกนเข้าประตูวันนี้</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          สแกนสะสมสัปดาห์นี้: {rec.weekly_gate_scan_days}/5 วัน
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-emerald-700">
                          มีชื่อในห้อง (มาเรียน) · {rec.period_label}
                        </div>
                        <div className="font-semibold text-slate-800">
                          {rec.course_code} {rec.course_name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ผู้สอน: {rec.teacher_name} (เช็คเมื่อ {rec.classroom_check_time})
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="text-slate-800 font-medium">{rec.anomaly_diagnosis}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{rec.follow_up_note}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-block ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right print:hidden">
                        <div className="flex flex-col sm:flex-row items-end sm:items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={updatingId === rec.id}
                            onClick={() => handleFollowUpAction(rec, 'VERIFIED_FORGOT_CARD')}
                            className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>ยืนยันมาเรียนจริง (ลืมบัตร)</span>
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === rec.id}
                            onClick={() => handleFollowUpAction(rec, 'NOTIFIED_PARENT_ADVISOR')}
                            className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>แจ้งตรวจสอบฝากเช็คชื่อ</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* GROUP 3: ไม่เคยสแกนบัตรเลยตลอดสัปดาห์                              */}
      {/* ================================================================= */}
      {(activeGroupTab === 'ALL_3_GROUPS' || activeGroupTab === 'GROUP_3_NEVER_SCANNED_WEEK') && (
        <div className="bg-white border-2 border-indigo-200 rounded-2xl overflow-hidden">
          <div className="p-4 sm:px-6 bg-indigo-50 border-b border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-700 text-white flex items-center justify-center shrink-0">
                <CalendarOff className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-indigo-950">
                  กลุ่มที่ 3: ไม่เคยสแกนบัตรเลยตลอดสัปดาห์ — จันทร์ถึงศุกร์ 0/5 วัน ({group3Records.length} คน)
                </h2>
                <p className="text-xs text-indigo-900">
                  ไม่พบประวัติการสแกนบัตรที่ประตู Smart-Gate เลยตลอดทั้งสัปดาห์ (เสี่ยงขาดเรียนสะสม บัตรชำรุด/สูญหาย หรือหลุดจากระบบ)
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[960px]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">รหัส / นักเรียน</th>
                  <th className="py-3 px-3">ตารางสแกนประตูรายสัปดาห์ (จ.–ศ.)</th>
                  <th className="py-3 px-3">ข้อมูลการเข้าห้องเรียนในสัปดาห์</th>
                  <th className="py-3 px-3">ผลการวิเคราะห์ความเสี่ยง</th>
                  <th className="py-3 px-3">สถานะติดตามผล</th>
                  <th className="py-3 px-4 text-right print:hidden">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {group3Records.map((rec) => {
                  const badge = getFollowUpBadge(rec.follow_up_status);
                  const days: Array<{ key: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI'; label: string }> = [
                    { key: 'MON', label: 'จ.' },
                    { key: 'TUE', label: 'อ.' },
                    { key: 'WED', label: 'พ.' },
                    { key: 'THU', label: 'พฤ.' },
                    { key: 'FRI', label: 'ศ.' }
                  ];
                  return (
                    <tr key={rec.id} className="hover:bg-indigo-50/30">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{rec.student_name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {rec.student_code} · {rec.class_room} · {rec.major_name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ผู้ปกครอง: {rec.parent_phone}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          {days.map((d) => {
                            const scanned = rec.weekly_days_matrix?.[d.key];
                            return (
                              <span
                                key={d.key}
                                className={`px-2 py-1 rounded text-[11px] font-mono font-bold border ${
                                  scanned
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {d.label} ✗
                              </span>
                            );
                          })}
                        </div>
                        <div className="text-[11px] font-bold text-indigo-800 mt-1">
                          สแกนประตูรวม 0 / 5 วันทำการ
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{rec.course_name}</div>
                        <div className="text-[11px] text-slate-500">
                          ครูที่ปรึกษา: {rec.advisor_name}
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="text-slate-800 font-medium">{rec.anomaly_diagnosis}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{rec.follow_up_note}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-block ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right print:hidden">
                        <div className="flex flex-col sm:flex-row items-end sm:items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={updatingId === rec.id}
                            onClick={() => handleFollowUpAction(rec, 'NOTIFIED_PARENT_ADVISOR')}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>แจ้งผู้ปกครอง & ครูที่ปรึกษา</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SIMULATE NEW ANOMALY MODAL                                        */}
      {/* ================================================================= */}
      {showSimulateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                จำลองข้อมูลเปรียบเทียบ Smart-Gate กับห้องเรียน (ทดสอบระบบกระทบยอด)
              </h3>
              <button
                type="button"
                onClick={() => setShowSimulateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSimulateAnomalySubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  เลือกกลุ่มความผิดปกติที่ต้องการทดสอบ *
                </label>
                <select
                  value={simulateForm.anomaly_group}
                  onChange={(e) =>
                    setSimulateForm((p) => ({
                      ...p,
                      anomaly_group: e.target.value as GateAnomalyGroup
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                >
                  <option value="GROUP_1_GATE_IN_CLASS_ABSENT">
                    (1) สแกนเข้าประตูแต่ขาดเรียน (หนีเรียน)
                  </option>
                  <option value="GROUP_2_NO_GATE_CLASS_PRESENT">
                    (2) ไม่สแกนประตูแต่มีชื่อในห้อง (ลืมบัตร/ฝากสแกนแทน)
                  </option>
                  <option value="GROUP_3_NEVER_SCANNED_WEEK">
                    (3) ไม่เคยสแกนบัตรเลยตลอดสัปดาห์ (0/5 วัน)
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">รหัสนักเรียน *</label>
                  <input
                    type="text"
                    required
                    value={simulateForm.student_code}
                    onChange={(e) => setSimulateForm((p) => ({ ...p, student_code: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ชื่อ-นามสกุล *</label>
                  <input
                    type="text"
                    required
                    value={simulateForm.student_name}
                    onChange={(e) => setSimulateForm((p) => ({ ...p, student_name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ห้องเรียน</label>
                  <input
                    type="text"
                    value={simulateForm.class_room}
                    onChange={(e) => setSimulateForm((p) => ({ ...p, class_room: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">รหัสวิชา / คาบเรียน</label>
                  <input
                    type="text"
                    value={simulateForm.course_code}
                    onChange={(e) => setSimulateForm((p) => ({ ...p, course_code: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowSimulateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={reconciling}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold cursor-pointer"
                >
                  {reconciling ? 'กำลังประมวลผล...' : 'บันทึกและประมวลผลกระทบยอด'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default SmartGateReconciliationView;
