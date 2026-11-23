/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * กลุ่มงานพัฒนานักเรียน นักศึกษา
 * 1. ระบบงานปกครองและคะแนนความประพฤติ (Student Conduct & Discipline)
 *    - แท็บตั้งค่า "พจนานุกรมความผิดและกิจกรรมบำเพ็ญประโยชน์" (เช่น แต่งกายผิดระเบียบ หัก 10 คะแนน, หนีแถว หัก 5 คะแนน, กิจกรรมจิตอาสา เพิ่ม 10 คะแนน)
 *    - หน้าบันทึกตัดคะแนน/เพิ่มคะแนนความประพฤติรายบุคคล พร้อมระบบแจ้งเตือนผู้ปกครองอัตโนมัติ
 *    - ล็อกสิทธิ์ให้ "เฉพาะครู/เจ้าหน้าที่ผู้บันทึกรายการนั้น" เท่านั้นที่มีสิทธิ์แก้ไขหรือลบรายการของตนเอง
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldAlert,
  BookMarked,
  Bell,
  Plus,
  Edit3,
  Trash2,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  Search,
  RefreshCw,
  Download,
  Printer,
  Send,
  UserCheck,
  Award,
  X,
  Save
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

export interface StudentConductDisciplineViewProps {
  currentUser?: EnrichedAuthUser | null;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface ConductDictionaryItem {
  id: string;
  code: string;
  type: 'DEDUCTION' | 'ADDITION';
  category: string;
  title: string;
  points: number;
  severity_label: string;
  auto_notify_parent: boolean;
  is_active: boolean;
}

interface EnrichedConductStudent {
  student_code: string;
  full_name: string;
  class_room: string;
  major_name: string;
  advisor_name: string;
  parent_name: string;
  parent_phone: string;
  base_score: number;
  total_deducted: number;
  total_added: number;
  net_score: number;
  transaction_count: number;
  status_tier: string;
}

interface ConductTransactionLog {
  id: string;
  log_code: string;
  student_code: string;
  student_name: string;
  class_room: string;
  major_name: string;
  dictionary_id: string;
  dictionary_code: string;
  dictionary_title: string;
  type: 'DEDUCTION' | 'ADDITION';
  points_delta: number;
  incident_date: string;
  incident_location: string;
  remark: string;
  recorded_by_user_id: string;
  recorded_by_username: string;
  recorded_by_name: string;
  recorded_by_role: string;
  parent_notified: boolean;
  parent_notification_channel: string;
  parent_notification_message: string;
  created_at: string;
  updated_at: string;
}

interface ParentConductAlertLog {
  id: string;
  log_id: string;
  student_code: string;
  student_name: string;
  parent_name: string;
  parent_phone: string;
  channel: 'LINE_OA_SMS' | 'IN_APP_PORTAL';
  message: string;
  sent_at: string;
  recorded_by_name: string;
}

type ConductTabId = 'individual_recording' | 'dictionary_settings' | 'parent_notifications';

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

export const StudentConductDisciplineView: React.FC<StudentConductDisciplineViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // =========================================================================
  // ALL REACT HOOKS DECLARED STRICTLY AT THE TOP OF THE COMPONENT
  // =========================================================================
  const [activeTab, setActiveTab] = useState<ConductTabId>('individual_recording');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [dictionary, setDictionary] = useState<ConductDictionaryItem[]>([]);
  const [students, setStudents] = useState<EnrichedConductStudent[]>([]);
  const [logs, setLogs] = useState<ConductTransactionLog[]>([]);
  const [parentAlerts, setParentAlerts] = useState<ParentConductAlertLog[]>([]);

  // Simulated / Active Recorder Identity to easily test Creator-Only Lock
  const [activeRecorderProfileKey, setActiveRecorderProfileKey] = useState<string>('CURRENT_USER');

  // Tab 1: Record Individual Conduct Form states
  const [selectedStudentCode, setSelectedStudentCode] = useState<string>('6720101001');
  const [selectedDictionaryId, setSelectedDictionaryId] = useState<string>('dict-ded-01');
  const [incidentDate, setIncidentDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [incidentLocation, setIncidentLocation] = useState<string>('หน้าประตู Smart-Gate 1 อาคารอำนวยการ');
  const [remark, setRemark] = useState<string>('');
  const [autoNotifyParent, setAutoNotifyParent] = useState<boolean>(true);
  const [logSearchQuery, setLogSearchQuery] = useState<string>('');
  const [logFilterType, setLogFilterType] = useState<'ALL' | 'DEDUCTION' | 'ADDITION' | 'MINE_ONLY'>('ALL');

  // Edit Log Modal (Strictly for Creator Owner)
  const [editingLog, setEditingLog] = useState<ConductTransactionLog | null>(null);
  const [editLogForm, setEditLogForm] = useState({
    dictionary_id: '',
    incident_date: '',
    incident_location: '',
    remark: ''
  });

  // Tab 2: Dictionary Settings Form states
  const [editingDictId, setEditingDictId] = useState<string | null>(null);
  const [dictForm, setDictForm] = useState<{
    code: string;
    type: 'DEDUCTION' | 'ADDITION';
    category: string;
    title: string;
    points: number;
    auto_notify_parent: boolean;
  }>({
    code: '',
    type: 'DEDUCTION',
    category: 'ระเบียบวินัยทั่วไป',
    title: '',
    points: 10,
    auto_notify_parent: true
  });

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) onShowToast(msg, type);
    },
    [onShowToast]
  );

  // Recorder Identity profiles for testing creator-only edit/delete lock
  const recorderOptions = useMemo(() => {
    const myId = currentUser?.id || 'usr-admin-01';
    const myUsername = currentUser?.username || 'admin';
    const myName = currentUser?.full_name || 'ดร.สมเกียรติ ตากสินระยอง (แอดมินหลัก)';
    return [
      {
        key: 'CURRENT_USER',
        id: myId,
        username: myUsername,
        name: `${myName} (บัญชีที่ล็อกอินปัจจุบัน)`
      },
      {
        key: 'TEACHER_KRITSANA',
        id: 'usr-teacher-discipline-02',
        username: 'teacher_kritsana',
        name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์ (ครูเวรฝ่ายปกครอง)'
      },
      {
        key: 'TEACHER_WICHAI',
        id: 'usr-teacher-03',
        username: 'teacher_wichai',
        name: 'อาจารย์วิชัย ใจดี (ครูประจำวิชา/ครูที่ปรึกษา)'
      }
    ];
  }, [currentUser?.id, currentUser?.username, currentUser?.full_name]);

  const activeRecorder = useMemo(() => {
    return recorderOptions.find((r) => r.key === activeRecorderProfileKey) || recorderOptions[0];
  }, [recorderOptions, activeRecorderProfileKey]);

  const fetchConductState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/student-affairs/conduct/state', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'โหลดข้อมูลระบบงานปกครองไม่สำเร็จ');
      }
      const data = json.data;
      const dictList: ConductDictionaryItem[] = Array.isArray(data.dictionary) ? data.dictionary : [];
      const studentList: EnrichedConductStudent[] = Array.isArray(data.enriched_students)
        ? data.enriched_students
        : [];
      setDictionary(dictList);
      setStudents(studentList);
      setLogs(Array.isArray(data.logs) ? data.logs : []);
      setParentAlerts(Array.isArray(data.parent_alerts) ? data.parent_alerts : []);

      if (studentList.length > 0) {
        setSelectedStudentCode((prev) =>
          prev && studentList.some((s) => s.student_code === prev) ? prev : studentList[0].student_code
        );
      }
      if (dictList.length > 0) {
        setSelectedDictionaryId((prev) =>
          prev && dictList.some((d) => d.id === prev) ? prev : dictList[0].id
        );
      }
    } catch (err: any) {
      notify(err?.message || 'ไม่สามารถโหลดข้อมูลระบบงานปกครองได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchConductState();
  }, [fetchConductState]);

  const isLogOwnedByActiveRecorder = useCallback(
    (log: ConductTransactionLog): boolean => {
      return (
        log.recorded_by_user_id === activeRecorder.id ||
        (Boolean(activeRecorder.username) && log.recorded_by_username === activeRecorder.username)
      );
    },
    [activeRecorder]
  );

  const selectedStudentObj = useMemo(() => {
    return students.find((s) => s.student_code === selectedStudentCode) || students[0] || null;
  }, [students, selectedStudentCode]);

  const selectedDictionaryObj = useMemo(() => {
    return dictionary.find((d) => d.id === selectedDictionaryId) || dictionary[0] || null;
  }, [dictionary, selectedDictionaryId]);

  const filteredLogs = useMemo(() => {
    const q = logSearchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (logFilterType === 'DEDUCTION' && log.type !== 'DEDUCTION') return false;
      if (logFilterType === 'ADDITION' && log.type !== 'ADDITION') return false;
      if (logFilterType === 'MINE_ONLY' && !isLogOwnedByActiveRecorder(log)) return false;
      if (!q) return true;
      return (
        log.student_name.toLowerCase().includes(q) ||
        log.student_code.toLowerCase().includes(q) ||
        log.dictionary_title.toLowerCase().includes(q) ||
        log.recorded_by_name.toLowerCase().includes(q) ||
        log.log_code.toLowerCase().includes(q)
      );
    });
  }, [logs, logSearchQuery, logFilterType, isLogOwnedByActiveRecorder]);

  const summaryStats = useMemo(() => {
    const deductionCount = logs.filter((l) => l.type === 'DEDUCTION').length;
    const additionCount = logs.filter((l) => l.type === 'ADDITION').length;
    const myLogsCount = logs.filter((l) => isLogOwnedByActiveRecorder(l)).length;
    return {
      totalLogs: logs.length,
      deductionCount,
      additionCount,
      myLogsCount,
      parentAlertsCount: parentAlerts.length
    };
  }, [logs, parentAlerts.length, isLogOwnedByActiveRecorder]);

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const handleRecordConductTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentCode || !selectedDictionaryId) {
      notify('กรุณาเลือกนักเรียนและรายการความผิดหรือกิจกรรมบำเพ็ญประโยชน์', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/student-affairs/conduct/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          student_code: selectedStudentCode,
          dictionary_id: selectedDictionaryId,
          incident_date: incidentDate,
          incident_location: incidentLocation.trim() || 'ภายในบริเวณวิทยาลัยฯ',
          remark: remark.trim(),
          notify_parent: autoNotifyParent,
          simulated_recorder_id: activeRecorder.id,
          simulated_recorder_username: activeRecorder.username,
          simulated_recorder_name: activeRecorder.name.replace(' (บัญชีที่ล็อกอินปัจจุบัน)', '')
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกรายการไม่สำเร็จ');
      }
      const data = json.data;
      setDictionary(data.dictionary || []);
      setStudents(data.enriched_students || []);
      setLogs(data.logs || []);
      setParentAlerts(data.parent_alerts || []);
      setRemark('');
      notify(json.message || 'บันทึกคะแนนความประพฤติและแจ้งเตือนผู้ปกครองเรียบร้อยแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการบันทึก', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenEditLog = (log: ConductTransactionLog) => {
    if (!isLogOwnedByActiveRecorder(log)) {
      notify(
        `ล็อกสิทธิ์การแก้ไข: รายการนี้บันทึกโดย "${log.recorded_by_name}" เฉพาะผู้บันทึกรายการนี้เท่านั้นที่มีสิทธิ์แก้ไข`,
        'error'
      );
      return;
    }
    setEditingLog(log);
    setEditLogForm({
      dictionary_id: log.dictionary_id,
      incident_date: log.incident_date,
      incident_location: log.incident_location,
      remark: log.remark
    });
  };

  const handleSaveEditLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/student-affairs/conduct/logs/${encodeURIComponent(editingLog.id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            ...editLogForm,
            active_recorder_id: activeRecorder.id,
            active_recorder_username: activeRecorder.username
          })
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'แก้ไขรายการไม่สำเร็จ');
      }
      const data = json.data;
      setStudents(data.enriched_students || []);
      setLogs(data.logs || []);
      setEditingLog(null);
      notify(json.message || 'แก้ไขรายการสำเร็จ', 'success');
    } catch (err: any) {
      notify(err?.message || 'แก้ไขรายการไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = async (log: ConductTransactionLog) => {
    if (!isLogOwnedByActiveRecorder(log)) {
      notify(
        `ล็อกสิทธิ์การลบ: รายการนี้บันทึกโดย "${log.recorded_by_name}" เฉพาะผู้บันทึกรายการนี้เท่านั้นที่มีสิทธิ์ลบ`,
        'error'
      );
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        `/api/student-affairs/conduct/logs/${encodeURIComponent(
          log.id
        )}?active_recorder_id=${encodeURIComponent(
          activeRecorder.id
        )}&active_recorder_username=${encodeURIComponent(activeRecorder.username)}`,
        {
          method: 'DELETE',
          credentials: 'include'
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ลบรายการไม่สำเร็จ');
      }
      const data = json.data;
      setStudents(data.enriched_students || []);
      setLogs(data.logs || []);
      notify(json.message || 'ลบรายการเรียบร้อยแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'ลบรายการไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDictionaryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dictForm.code.trim() || !dictForm.title.trim()) {
      notify('กรุณากรอกรหัสและชื่อฐานความผิดหรือกิจกรรมบำเพ็ญประโยชน์', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/student-affairs/conduct/dictionary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          id: editingDictId || undefined,
          ...dictForm
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกพจนานุกรมไม่สำเร็จ');
      }
      setDictionary(json.data.dictionary || []);
      setEditingDictId(null);
      setDictForm({
        code: '',
        type: 'DEDUCTION',
        category: 'ระเบียบวินัยทั่วไป',
        title: '',
        points: 10,
        auto_notify_parent: true
      });
      notify(json.message || 'บันทึกพจนานุกรมเรียบร้อยแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'บันทึกพจนานุกรมไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDictionaryItem = async (dictId: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/student-affairs/conduct/dictionary/${encodeURIComponent(dictId)}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ลบรายการไม่สำเร็จ');
      setDictionary(json.data.dictionary || []);
      notify(json.message || 'ลบรายการจากพจนานุกรมแล้ว', 'success');
    } catch (err: any) {
      notify(err?.message || 'ลบรายการไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportConductCsv = () => {
    const headers = [
      'รหัสรายการ',
      'วันที่',
      'รหัสนักเรียน',
      'ชื่อ-นามสกุล',
      'ห้องเรียน',
      'ประเภท',
      'รหัสเกณฑ์',
      'รายการความผิด/กิจกรรมบำเพ็ญประโยชน์',
      'คะแนน',
      'สถานที่',
      'ผู้บันทึก (เจ้าของสิทธิ์แก้ไข/ลบ)',
      'สถานะแจ้งผู้ปกครอง'
    ];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...logs.map((l) =>
        [
          l.log_code,
          l.incident_date,
          l.student_code,
          l.student_name,
          l.class_room,
          l.type === 'DEDUCTION' ? 'ตัดคะแนนความผิด' : 'เพิ่มคะแนนจิตอาสา',
          l.dictionary_code,
          l.dictionary_title,
          l.points_delta > 0 ? `+${l.points_delta}` : String(l.points_delta),
          l.incident_location,
          l.recorded_by_name,
          l.parent_notification_channel
        ]
          .map(escapeCsvCell)
          .join(',')
      )
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `รายงานคะแนนความประพฤติ_TRCT_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('ส่งออกรายงานคะแนนความประพฤติ (.csv) สำเร็จ', 'success');
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 print:hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-700">
              <span>กลุ่มงานพัฒนานักเรียน นักศึกษา</span>
              <span>·</span>
              <span>งานปกครองและระเบียบวินัย (Student Conduct & Discipline)</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              ระบบงานปกครองและคะแนนความประพฤติ (Student Conduct & Discipline)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-4xl">
              ตั้งค่าพจนานุกรมความผิดและกิจกรรมบำเพ็ญประโยชน์ บันทึกตัดคะแนน/เพิ่มคะแนนรายบุคคลพร้อมแจ้งเตือนผู้ปกครองอัตโนมัติ และล็อกสิทธิ์ให้เฉพาะครู/เจ้าหน้าที่ผู้บันทึกรายการนั้นเท่านั้นที่แก้ไขหรือลบรายการของตนเองได้
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fetchConductState}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรชข้อมูล</span>
            </button>
            <button
              type="button"
              onClick={handleExportConductCsv}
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
              <span>พิมพ์รายงาน PDF</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">พจนานุกรมความผิด & จิตอาสา</div>
            <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
              {dictionary.length} <span className="text-xs font-sans font-normal text-slate-500">เกณฑ์</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200">
            <div className="text-xs text-rose-700 font-medium">รายการตัดคะแนนความผิด</div>
            <div className="text-xl font-bold text-rose-800 font-mono tabular-nums mt-0.5">
              {summaryStats.deductionCount} <span className="text-xs font-sans font-normal">รายการ</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-xs text-emerald-700 font-medium">รายการเพิ่มคะแนนบำเพ็ญประโยชน์</div>
            <div className="text-xl font-bold text-emerald-800 font-mono tabular-nums mt-0.5">
              {summaryStats.additionCount} <span className="text-xs font-sans font-normal">รายการ</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
            <div className="text-xs text-sky-700 font-medium">แจ้งเตือนผู้ปกครองอัตโนมัติแล้ว</div>
            <div className="text-xl font-bold text-sky-900 font-mono tabular-nums mt-0.5">
              {summaryStats.parentAlertsCount} <span className="text-xs font-sans font-normal">ข้อความ</span>
            </div>
          </div>
        </div>

        {/* Active Recorder Identity Switcher (For Verifying Creator-Only Edit/Delete Lock) */}
        <div className="mt-4 p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-amber-950">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-bold">ระบบล็อกสิทธิ์ผู้บันทึก (Creator-Only Edit/Delete Lock): </span>
              <span>
                เฉพาะครู/เจ้าหน้าที่ผู้บันทึกรายการนั้นเท่านั้นที่มีสิทธิ์แก้ไขหรือลบรายการของตนเอง (รายการของครูท่านอื่นจะถูกล็อก)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="recorder-identity-select" className="text-xs font-bold text-amber-900">
              ครู/เจ้าหน้าที่ผู้ใช้งานขณะนี้:
            </label>
            <select
              id="recorder-identity-select"
              value={activeRecorderProfileKey}
              onChange={(e) => setActiveRecorderProfileKey(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-slate-900"
            >
              {recorderOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              {
                id: 'individual_recording',
                label: '1. บันทึกตัดคะแนน / เพิ่มคะแนนความประพฤติรายบุคคล',
                icon: ShieldAlert
              },
              {
                id: 'dictionary_settings',
                label: '2. ตั้งค่าพจนานุกรมความผิดและกิจกรรมบำเพ็ญประโยชน์',
                icon: BookMarked
              },
              {
                id: 'parent_notifications',
                label: `3. ประวัติการแจ้งเตือนผู้ปกครองอัตโนมัติ (${parentAlerts.length})`,
                icon: Bell
              }
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: INDIVIDUAL CONDUCT RECORDING & CREATOR-LOCKED LEDGER       */}
      {/* ================================================================= */}
      {activeTab === 'individual_recording' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left Column: Record Conduct Deduction/Addition Form */}
            <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 print:hidden">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">
                  บันทึกตัดคะแนน / เพิ่มคะแนนความประพฤติรายบุคคล
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ผู้บันทึกปัจจุบัน: <strong className="text-emerald-800">{activeRecorder.name}</strong>
                </p>
              </div>

              <form onSubmit={handleRecordConductTransaction} className="space-y-4 text-xs">
                <div>
                  <label htmlFor="conduct-student-select" className="block font-bold text-slate-700 mb-1">
                    1. เลือกนักเรียน / นักศึกษา *
                  </label>
                  <select
                    id="conduct-student-select"
                    value={selectedStudentCode}
                    onChange={(e) => setSelectedStudentCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-semibold text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
                  >
                    {students.map((st) => (
                      <option key={st.student_code} value={st.student_code}>
                        {st.student_code} — {st.full_name} ({st.class_room} · คงเหลือ {st.net_score} คะแนน)
                      </option>
                    ))}
                  </select>

                  {selectedStudentObj && (
                    <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-2 font-mono tabular-nums">
                      <div>
                        <div className="text-[11px] font-sans text-slate-500">คะแนนสุทธิ</div>
                        <div className="text-base font-bold text-slate-900">
                          {selectedStudentObj.net_score} คะแนน
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-sans text-slate-500">หักสะสม / เพิ่มสะสม</div>
                        <div className="text-xs font-bold">
                          <span className="text-rose-700">-{selectedStudentObj.total_deducted}</span>
                          {' / '}
                          <span className="text-emerald-700">+{selectedStudentObj.total_added}</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-sans text-slate-500">เบอร์ผู้ปกครอง</div>
                        <div className="text-xs font-bold text-slate-800">
                          {selectedStudentObj.parent_phone}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="conduct-dict-select" className="block font-bold text-slate-700 mb-1">
                    2. เลือกเกณฑ์จากพจนานุกรมความผิด / กิจกรรมบำเพ็ญประโยชน์ *
                  </label>
                  <select
                    id="conduct-dict-select"
                    value={selectedDictionaryId}
                    onChange={(e) => setSelectedDictionaryId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-semibold text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
                  >
                    <optgroup label="หมวดตัดคะแนนความประพฤติ (หักคะแนน)">
                      {dictionary
                        .filter((d) => d.type === 'DEDUCTION')
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            [{d.code}] {d.title} (หัก {d.points} คะแนน)
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="หมวดกิจกรรมบำเพ็ญประโยชน์ / จิตอาสา (เพิ่มคะแนน)">
                      {dictionary
                        .filter((d) => d.type === 'ADDITION')
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            [{d.code}] {d.title} (เพิ่ม +{d.points} คะแนน)
                          </option>
                        ))}
                    </optgroup>
                  </select>

                  {selectedDictionaryObj && (
                    <div
                      className={`mt-2 px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                        selectedDictionaryObj.type === 'DEDUCTION'
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      }`}
                    >
                      <span>หมวด: {selectedDictionaryObj.category}</span>
                      <span className="font-mono font-bold">
                        {selectedDictionaryObj.type === 'DEDUCTION'
                          ? `หัก -${selectedDictionaryObj.points} คะแนน`
                          : `เพิ่ม +${selectedDictionaryObj.points} คะแนน`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="conduct-date" className="block font-bold text-slate-700 mb-1">
                      วันที่เกิดเหตุ / วันที่ทำกิจกรรม
                    </label>
                    <input
                      id="conduct-date"
                      type="date"
                      value={incidentDate}
                      onChange={(e) => setIncidentDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="conduct-location" className="block font-bold text-slate-700 mb-1">
                      สถานที่พบเหตุ / สถานที่บำเพ็ญประโยชน์
                    </label>
                    <input
                      id="conduct-location"
                      type="text"
                      value={incidentLocation}
                      onChange={(e) => setIncidentLocation(e.target.value)}
                      placeholder="เช่น หน้าประตู Smart-Gate 1, ลานเสาธง"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="conduct-remark" className="block font-bold text-slate-700 mb-1">
                    รายละเอียดเพิ่มเติม / หมายเหตุ
                  </label>
                  <textarea
                    id="conduct-remark"
                    rows={2}
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder="ระบุรายละเอียดเหตุการณ์ หรือชื่อกิจกรรมจิตอาสา..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>

                <label className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoNotifyParent}
                    onChange={(e) => setAutoNotifyParent(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-emerald-700"
                  />
                  <div className="text-xs">
                    <div className="font-bold text-sky-950">
                      ส่งแจ้งเตือนผู้ปกครองอัตโนมัติทันที (LINE OA / SMS / พอร์ทัลผู้ปกครอง)
                    </div>
                    <div className="text-sky-800 text-[11px] mt-0.5">
                      แจ้งผู้ปกครอง ({selectedStudentObj?.parent_name} · {selectedStudentObj?.parent_phone}) พร้อมยอดคะแนนคงเหลือทันทีที่บันทึก
                    </div>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className={`w-full py-2.5 px-4 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                    selectedDictionaryObj?.type === 'ADDITION'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-rose-700 hover:bg-rose-800'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'กำลังบันทึกและแจ้งผู้ปกครอง...'
                      : selectedDictionaryObj?.type === 'ADDITION'
                      ? `ยืนยันเพิ่มคะแนนบำเพ็ญประโยชน์ (+${selectedDictionaryObj.points} คะแนน) & แจ้งผู้ปกครอง`
                      : `ยืนยันบันทึกตัดคะแนนความประพฤติ (-${selectedDictionaryObj?.points || 0} คะแนน) & แจ้งผู้ปกครอง`}
                  </span>
                </button>
              </form>
            </div>

            {/* Right Column: Individual Student Conduct Summary Roster */}
            <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    สรุปคะแนนความประพฤตินักเรียนรายบุคคล (ฐาน 100 คะแนน)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    คลิกเลือกนักเรียนในตารางเพื่อบันทึกตัดคะแนนหรือเพิ่มคะแนนจิตอาสา
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">รหัสนักเรียน / ชื่อ-นามสกุล</th>
                      <th className="py-3 px-3">ห้อง / สาขาวิชา</th>
                      <th className="py-3 px-2 text-right">ตั้งต้น</th>
                      <th className="py-3 px-2 text-right">หักสะสม</th>
                      <th className="py-3 px-2 text-right">จิตอาสา</th>
                      <th className="py-3 px-3 text-right">คงเหลือสุทธิ</th>
                      <th className="py-3 px-4">ระดับสถานะ / ผู้ปกครอง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((st) => {
                      const isSelected = st.student_code === selectedStudentCode;
                      return (
                        <tr
                          key={st.student_code}
                          onClick={() => setSelectedStudentCode(st.student_code)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{st.full_name}</div>
                            <div className="text-[11px] font-mono text-slate-500">{st.student_code}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-800">{st.class_room}</div>
                            <div className="text-[11px] text-slate-500">{st.major_name}</div>
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600">
                            {st.base_score}
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums font-bold text-rose-700">
                            -{st.total_deducted}
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums font-bold text-emerald-700">
                            +{st.total_added}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-base text-slate-900">
                            {st.net_score}
                          </td>
                          <td className="py-3 px-4">
                            <div
                              className={`font-bold text-xs ${
                                st.net_score >= 80
                                  ? 'text-emerald-700'
                                  : st.net_score >= 60
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {st.status_tier}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              ผู้ปกครอง: {st.parent_name} ({st.parent_phone})
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Conduct Transaction Ledger with Creator-Only Edit/Delete Lock */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ทะเบียนประวัติการตัดคะแนนและเพิ่มคะแนนความประพฤติ ({filteredLogs.length} รายการ)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ล็อกสิทธิ์การแก้ไขและลบ: เฉพาะครู/เจ้าหน้าที่ผู้บันทึกรายการนั้นเท่านั้นที่สามารถแก้ไขหรือลบรายการของตนเองได้
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={logSearchQuery}
                    onChange={(e) => setLogSearchQuery(e.target.value)}
                    placeholder="ค้นหาชื่อนักเรียน / เกณฑ์ / ผู้บันทึก..."
                    className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-60 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                {(
                  [
                    { id: 'ALL', label: 'ทั้งหมด' },
                    { id: 'DEDUCTION', label: 'ตัดคะแนน (-)' },
                    { id: 'ADDITION', label: 'เพิ่มคะแนน (+)' },
                    { id: 'MINE_ONLY', label: `เฉพาะที่ฉันบันทึก (${summaryStats.myLogsCount})` }
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLogFilterType(f.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                      logFilterType === f.id
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[980px]">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">รหัส / วันที่</th>
                    <th className="py-3 px-3">นักเรียน / ห้อง</th>
                    <th className="py-3 px-3">รายการความผิด / กิจกรรมบำเพ็ญประโยชน์</th>
                    <th className="py-3 px-2 text-right">คะแนน</th>
                    <th className="py-3 px-3">แจ้งเตือนผู้ปกครอง</th>
                    <th className="py-3 px-3">ครู/เจ้าหน้าที่ผู้บันทึก</th>
                    <th className="py-3 px-4 text-right print:hidden">สิทธิ์แก้ไข / ลบรายการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((log) => {
                    const isOwner = isLogOwnedByActiveRecorder(log);
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono tabular-nums">
                          <div className="font-bold text-slate-900">{log.log_code}</div>
                          <div className="text-[11px] text-slate-500">{log.incident_date}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{log.student_name}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {log.student_code} · {log.class_room}
                          </div>
                        </td>
                        <td className="py-3 px-3 max-w-xs">
                          <div className="font-semibold text-slate-900">
                            [{log.dictionary_code}] {log.dictionary_title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            สถานที่: {log.incident_location} {log.remark ? `· หมายเหตุ: ${log.remark}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums">
                          <span
                            className={`text-sm font-bold ${
                              log.type === 'DEDUCTION' ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {log.points_delta > 0 ? `+${log.points_delta}` : log.points_delta}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          {log.parent_notified ? (
                            <div className="text-emerald-700 font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span className="text-[11px]">{log.parent_notification_channel}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">ไม่ส่งแจ้งเตือน</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{log.recorded_by_name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {formatThaiDateTime(log.updated_at)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right print:hidden">
                          {isOwner ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditLog(log)}
                                className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>แก้ไข</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLog(log)}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ลบ</span>
                              </button>
                            </div>
                          ) : (
                            <span
                              title={`เฉพาะผู้บันทึก (${log.recorded_by_name}) เท่านั้นที่มีสิทธิ์แก้ไขหรือลบ`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-500 text-[11px] font-semibold"
                            >
                              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>ล็อกสิทธิ์ (เฉพาะผู้บันทึก)</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: DICTIONARY OF OFFENSES & COMMUNITY SERVICE ACTIVITIES      */}
      {/* ================================================================= */}
      {activeTab === 'dictionary_settings' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Form: Add / Edit Dictionary Item */}
          <div className="xl:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingDictId ? 'แก้ไขเกณฑ์ในพจนานุกรม' : 'เพิ่มเกณฑ์ในพจนานุกรมใหม่'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  กำหนดฐานความผิด (หักคะแนน) หรือกิจกรรมบำเพ็ญประโยชน์ (เพิ่มคะแนน)
                </p>
              </div>
              {editingDictId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDictId(null);
                    setDictForm({
                      code: '',
                      type: 'DEDUCTION',
                      category: 'ระเบียบวินัยทั่วไป',
                      title: '',
                      points: 10,
                      auto_notify_parent: true
                    });
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  ยกเลิกแก้ไข
                </button>
              )}
            </div>

            <form onSubmit={handleSaveDictionaryItem} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ประเภทเกณฑ์ *</label>
                  <select
                    value={dictForm.type}
                    onChange={(e) =>
                      setDictForm((p) => ({
                        ...p,
                        type: e.target.value === 'ADDITION' ? 'ADDITION' : 'DEDUCTION'
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  >
                    <option value="DEDUCTION">ความผิด (หักคะแนน)</option>
                    <option value="ADDITION">บำเพ็ญประโยชน์ (เพิ่มคะแนน)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">รหัสเกณฑ์ *</label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น DIS-105 หรือ MER-304"
                    value={dictForm.code}
                    onChange={(e) => setDictForm((p) => ({ ...p, code: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">หมวดหมู่</label>
                  <input
                    type="text"
                    value={dictForm.category}
                    onChange={(e) => setDictForm((p) => ({ ...p, category: e.target.value }))}
                    placeholder="เช่น ระเบียบการแต่งกาย"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ค่าคะแนน ({dictForm.type === 'DEDUCTION' ? 'หัก' : 'เพิ่ม'}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={dictForm.points}
                    onChange={(e) =>
                      setDictForm((p) => ({ ...p, points: Math.max(1, Number(e.target.value) || 5) }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ชื่อรายการความผิด หรือ กิจกรรมบำเพ็ญประโยชน์ *
                </label>
                <textarea
                  rows={2}
                  required
                  value={dictForm.title}
                  onChange={(e) => setDictForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="เช่น แต่งกายผิดระเบียบ หัก 10 คะแนน, หนีแถว หัก 5 คะแนน, กิจกรรมจิตอาสา เพิ่ม 10 คะแนน"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dictForm.auto_notify_parent}
                  onChange={(e) => setDictForm((p) => ({ ...p, auto_notify_parent: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                />
                <span className="font-semibold text-slate-700">
                  ตั้งค่าแจ้งเตือนผู้ปกครองอัตโนมัติเมื่อใช้เกณฑ์นี้
                </span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{editingDictId ? 'บันทึกการแก้ไขเกณฑ์' : 'เพิ่มลงในพจนานุกรม'}</span>
              </button>
            </form>
          </div>

          {/* Right List: Dictionary Table split by Deductions & Additions */}
          <div className="xl:col-span-8 space-y-5">
            {/* Offense Deductions Card */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-4 sm:px-6 bg-rose-50/70 border-b border-rose-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-rose-950">
                    1. พจนานุกรมฐานความผิดและระเบียบวินัย (รายการหักคะแนน)
                  </h3>
                  <p className="text-xs text-rose-800">
                    เช่น แต่งกายผิดระเบียบ หัก 10 คะแนน, หนีแถว หัก 5 คะแนน, หนีเรียนรายคาบ หัก 15 คะแนน
                  </p>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {dictionary
                  .filter((d) => d.type === 'DEDUCTION')
                  .map((item) => (
                    <div
                      key={item.id}
                      className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-rose-700">{item.code}</span>
                          <span>·</span>
                          <span className="text-slate-500 font-semibold">{item.category}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">{item.title}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums font-bold text-sm text-rose-700">
                          หัก -{item.points} คะแนน
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDictId(item.id);
                            setDictForm({
                              code: item.code,
                              type: item.type,
                              category: item.category,
                              title: item.title,
                              points: item.points,
                              auto_notify_parent: item.auto_notify_parent
                            });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDictionaryItem(item.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Community Service Merit Additions Card */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-4 sm:px-6 bg-emerald-50/70 border-b border-emerald-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-emerald-950">
                    2. พจนานุกรมกิจกรรมบำเพ็ญประโยชน์และจิตอาสา (รายการเพิ่มคะแนน)
                  </h3>
                  <p className="text-xs text-emerald-800">
                    เช่น กิจกรรมจิตอาสาพัฒนาวิทยาลัยฯ เพิ่ม 10 คะแนน, ช่วยงานห้องสมุด เพิ่ม 5 คะแนน
                  </p>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {dictionary
                  .filter((d) => d.type === 'ADDITION')
                  .map((item) => (
                    <div
                      key={item.id}
                      className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-emerald-700">{item.code}</span>
                          <span>·</span>
                          <span className="text-slate-500 font-semibold">{item.category}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">{item.title}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums font-bold text-sm text-emerald-700">
                          เพิ่ม +{item.points} คะแนน
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDictId(item.id);
                            setDictForm({
                              code: item.code,
                              type: item.type,
                              category: item.category,
                              title: item.title,
                              points: item.points,
                              auto_notify_parent: item.auto_notify_parent
                            });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDictionaryItem(item.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: AUTOMATIC PARENT NOTIFICATION LOGS                         */}
      {/* ================================================================= */}
      {activeTab === 'parent_notifications' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              ประวัติการส่งข้อความแจ้งเตือนผู้ปกครองอัตโนมัติ ({parentAlerts.length} รายการ)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ระบบส่งข้อความแจ้งผู้ปกครองผ่าน LINE OA, SMS และพอร์ทัลผู้ปกครองทันทีที่มีการบันทึกตัดคะแนนหรือเพิ่มคะแนนความประพฤติ
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {parentAlerts.map((al) => (
              <div
                key={al.id}
                className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      ผู้ปกครอง: {al.parent_name} ({al.parent_phone})
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-emerald-700">
                      นักเรียน: {al.student_name} ({al.student_code})
                    </span>
                    <span>·</span>
                    <span className="text-slate-500">ผู้บันทึก: {al.recorded_by_name}</span>
                  </div>
                  <div className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    {al.message}
                  </div>
                </div>
                <div className="text-right shrink-0 font-mono text-xs text-emerald-700 font-semibold">
                  <div>ส่งสำเร็จ ({al.channel})</div>
                  <div className="text-[11px] text-slate-400">{formatThaiDateTime(al.sent_at)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* EDIT CONDUCT LOG MODAL (STRICTLY FOR CREATOR OWNER)               */}
      {/* ================================================================= */}
      {editingLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold text-emerald-700">
                  แก้ไขรายการโดยเจ้าของรายการ ({editingLog.recorded_by_name})
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingLog.log_code} · {editingLog.student_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingLog(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditLog} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  เกณฑ์ความผิด / กิจกรรมบำเพ็ญประโยชน์
                </label>
                <select
                  value={editLogForm.dictionary_id}
                  onChange={(e) => setEditLogForm((p) => ({ ...p, dictionary_id: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                >
                  {dictionary.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.code}] {d.title} ({d.type === 'DEDUCTION' ? `-${d.points}` : `+${d.points}`} คะแนน)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">วันที่</label>
                  <input
                    type="date"
                    value={editLogForm.incident_date}
                    onChange={(e) => setEditLogForm((p) => ({ ...p, incident_date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">สถานที่</label>
                  <input
                    type="text"
                    value={editLogForm.incident_location}
                    onChange={(e) => setEditLogForm((p) => ({ ...p, incident_location: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">หมายเหตุ</label>
                <textarea
                  rows={2}
                  value={editLogForm.remark}
                  onChange={(e) => setEditLogForm((p) => ({ ...p, remark: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingLog(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-semibold cursor-pointer"
                >
                  {saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default StudentConductDisciplineView;
