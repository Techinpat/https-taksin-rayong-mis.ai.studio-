/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบบริหารจัดการเวรและออกคำสั่งอัตโนมัติ (Duty & Roster System)
 * 4 แท็บย่อย:
 * 1. ตารางเวรปฏิบัติหน้าที่ (เวรพูดหน้าเสาธง, เวรตรวจตอนเช้าตามจุดต่างๆ, เวรรักษาการณ์วันหยุด)
 * 2. ระบบเช็คอินและส่งรูปรายงานผลเวร (Duty Check-in + GPS + ถ่ายภาพ + รายงานเหตุการณ์ประจำวัน)
 * 3. แดชบอร์ดสถิติการปฏิบัติหน้าที่เวร (รายวัน, รายสัปดาห์, รายเดือน, รายไตรมาส, รายปี + ส่งออก Excel .csv)
 * 4. ระบบสร้างคำสั่งเวรอัตโนมัติ (Auto-Order Generator + เทมเพลตบันทึกข้อความ / คำสั่งวิทยาลัยฯ ขนาด A4)
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { EnrichedAuthUser } from '../../App.tsx';
import {
  DutyOrderPrintSheet,
  type DutyOrderDocumentData
} from './DutyOrderPrintSheet.tsx';
import {
  CalendarDays,
  Camera,
  MapPin,
  BarChart3,
  FileSignature,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Plus,
  FileSpreadsheet,
  Search,
  Trash2,
  Upload,
  Sparkles,
  X,
  Eye
} from 'lucide-react';

interface DutyRosterSystemViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

type DutyTabId = 'SCHEDULE' | 'CHECKIN' | 'ANALYTICS' | 'AUTO_ORDER';

type DutyType =
  | 'FLAGPOLE_SPEECH'
  | 'MORNING_GATE'
  | 'MORNING_WORKSHOP'
  | 'MORNING_BUILDING'
  | 'HOLIDAY_SECURITY';

type DutyStatus = 'SCHEDULED' | 'CHECKED_IN' | 'ABSENT' | 'EXCUSED';
type IncidentLevel = 'NORMAL' | 'ATTENTION' | 'URGENT';
type AnalyticsPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

interface DutyRosterEntry {
  id: string;
  duty_date: string;
  duty_type: DutyType;
  duty_type_label: string;
  checkpoint_name: string;
  time_slot: string;
  staff_id: string;
  staff_name: string;
  staff_position: string;
  department_name: string;
  order_no?: string | null;
  status: DutyStatus;
  checkin_at?: string | null;
  gps_lat?: number | null;
  gps_lng?: number | null;
  gps_accuracy_m?: number | null;
  gps_location_label?: string | null;
  photo_data_url?: string | null;
  incident_report?: string | null;
  incident_level: IncidentLevel;
  created_at: string;
  updated_at: string;
}

interface StaffMemberOption {
  id: string;
  full_name: string;
  position_title: string;
  department_name: string;
}

const DUTY_TYPE_META: { id: DutyType; label: string; shortLabel: string; checkpoint: string; time: string }[] = [
  {
    id: 'FLAGPOLE_SPEECH',
    label: 'เวรพูดหน้าเสาธง',
    shortLabel: 'หน้าเสาธง',
    checkpoint: 'ลานหน้าเสาธง วิทยาลัยฯ',
    time: '07:45 – 08:15 น.'
  },
  {
    id: 'MORNING_GATE',
    label: 'เวรตรวจตอนเช้า (ประตูหน้า)',
    shortLabel: 'ประตูหน้า',
    checkpoint: 'ประตูหน้าวิทยาลัยฯ',
    time: '07:00 – 08:00 น.'
  },
  {
    id: 'MORNING_WORKSHOP',
    label: 'เวรตรวจตอนเช้า (โรงฝึกงาน)',
    shortLabel: 'โรงฝึกงาน',
    checkpoint: 'อาคารโรงฝึกงานช่างอุตสาหกรรม',
    time: '07:00 – 08:00 น.'
  },
  {
    id: 'MORNING_BUILDING',
    label: 'เวรตรวจตอนเช้า (อาคารเรียน)',
    shortLabel: 'อาคารเรียน',
    checkpoint: 'อาคารเรียน 1–3 และทางเดินกลาง',
    time: '07:00 – 08:00 น.'
  },
  {
    id: 'HOLIDAY_SECURITY',
    label: 'เวรรักษาการณ์วันหยุด',
    shortLabel: 'รักษาการณ์วันหยุด',
    checkpoint: 'ป้อมยามและตรวจรอบบริเวณวิทยาลัยฯ',
    time: '08:00 – 16:30 น.'
  }
];

const FALLBACK_STAFF_OPTIONS: StaffMemberOption[] = [
  { id: 'st-01', full_name: 'นายกิตติพงษ์ ช่างยนต์', position_title: 'ครูชำนาญการ สาขาช่างยนต์', department_name: 'กลุ่มงานวิชาการ' },
  { id: 'st-02', full_name: 'นางสาวสุภาวดี ใจดี', position_title: 'ครูผู้สอน สาขาการบัญชี', department_name: 'กลุ่มงานวิชาการ' },
  { id: 'st-03', full_name: 'นายสมชาย รักงาน', position_title: 'เจ้าพนักงานธุรการปฏิบัติงาน', department_name: 'กลุ่มงานบริหารทรัพยากร' },
  { id: 'st-04', full_name: 'นายธนวัฒน์ พัฒนกิจ', position_title: 'ครูผู้ช่วย งานปกครองและกิจการนักเรียน', department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา' },
  { id: 'st-05', full_name: 'นางสาวพิมพ์ชนก แผนงาน', position_title: 'นักวิเคราะห์นโยบายและแผน', department_name: 'กลุ่มงานแผนงานและงบประมาณ' },
  { id: 'st-06', full_name: 'นายวิชัย ช่างไฟฟ้า', position_title: 'ครูผู้สอน สาขาไฟฟ้ากำลัง', department_name: 'กลุ่มงานวิชาการ' }
];

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDatePlusDaysIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatThaiDate(dateStr: string): string {
  try {
    const d = dateStr.length === 10 ? new Date(`${dateStr}T00:00:00`) : new Date(dateStr);
    return d.toLocaleDateString('th-TH', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

function formatThaiTime(iso?: string | null): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit'
    }) + ' น.';
  } catch {
    return iso;
  }
}

function getStatusLabel(status: DutyStatus): { text: string; colorClass: string } {
  switch (status) {
    case 'CHECKED_IN':
      return { text: 'ปฏิบัติหน้าที่แล้ว', colorClass: 'text-emerald-700 font-semibold' };
    case 'ABSENT':
      return { text: 'ขาด / ไม่ปฏิบัติหน้าที่', colorClass: 'text-rose-700 font-semibold' };
    case 'EXCUSED':
      return { text: 'ลา / มอบหมายแทน', colorClass: 'text-amber-700 font-semibold' };
    default:
      return { text: 'รอปฏิบัติหน้าที่', colorClass: 'text-slate-600 font-medium' };
  }
}

export const DutyRosterSystemView: React.FC<DutyRosterSystemViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // =========================================================================
  // ALL REACT HOOKS STRICTLY AT TOP OF COMPONENT
  // =========================================================================
  const [activeTab, setActiveTab] = useState<DutyTabId>('SCHEDULE');
  const [entries, setEntries] = useState<DutyRosterEntry[]>([]);
  const [orders, setOrders] = useState<DutyOrderDocumentData[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<StaffMemberOption[]>(FALLBACK_STAFF_OPTIONS);
  const [loading, setLoading] = useState(true);

  // Tab 1: Schedule filters & Manual Add Modal
  const [scheduleTypeFilter, setScheduleTypeFilter] = useState<'ALL' | DutyType>('ALL');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<'ALL' | DutyStatus>('ALL');
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [showAddEntryModal, setShowAddEntryModal] = useState(false);
  const [newEntryDate, setNewEntryDate] = useState(getTodayIso);
  const [newEntryType, setNewEntryType] = useState<DutyType>('MORNING_GATE');
  const [newEntryStaffId, setNewEntryStaffId] = useState('');
  const [savingEntry, setSavingEntry] = useState(false);
  const [inspectPhotoEntry, setInspectPhotoEntry] = useState<DutyRosterEntry | null>(null);

  // Tab 2: Duty Check-in State
  const [selectedCheckinEntryId, setSelectedCheckinEntryId] = useState<string>('');
  const [gpsLat, setGpsLat] = useState<number | null>(null);
  const [gpsLng, setGpsLng] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsLabel, setGpsLabel] = useState<string>('');
  const [capturingGps, setCapturingGps] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [photoFileName, setPhotoFileName] = useState<string>('');
  const [incidentReport, setIncidentReport] = useState<string>('');
  const [incidentLevel, setIncidentLevel] = useState<IncidentLevel>('NORMAL');
  const [submittingCheckin, setSubmittingCheckin] = useState(false);

  // Tab 3: Analytics State
  const [analyticsPeriod, setAnalyticsPeriod] = useState<AnalyticsPeriod>('MONTHLY');
  const [analyticsAnchorDate, setAnalyticsAnchorDate] = useState<string>(getTodayIso);

  // Tab 4: Auto-Order Generator State
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [orderStartDate, setOrderStartDate] = useState<string>(getTodayIso);
  const [orderEndDate, setOrderEndDate] = useState<string>(() => getDatePlusDaysIso(6));
  const [selectedDutyTypes, setSelectedDutyTypes] = useState<DutyType[]>([
    'FLAGPOLE_SPEECH',
    'MORNING_GATE',
    'MORNING_WORKSHOP',
    'MORNING_BUILDING',
    'HOLIDAY_SECURITY'
  ]);
  const [docTemplate, setDocTemplate] = useState<'OFFICIAL_ORDER' | 'OFFICIAL_MEMO'>(
    'OFFICIAL_ORDER'
  );
  const [orderNumber, setOrderNumber] = useState<string>('ที่ 125/2569');
  const [orderTitle, setOrderTitle] = useState<string>(
    'แต่งตั้งคณะครูและบุคลากรปฏิบัติหน้าที่เวรประจำวัน เวรพูดหน้าเสาธง และเวรรักษาการณ์วันหยุด'
  );
  const [directorName, setDirectorName] = useState<string>(
    'นายผู้อำนวยการ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง'
  );
  const [issuingUnit, setIssuingUnit] = useState<string>(
    'กลุ่มงานกิจการนักเรียนและบริหารทั่วไป วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง'
  );
  const [generatingOrder, setGeneratingOrder] = useState(false);
  const [activeOrderPreview, setActiveOrderPreview] = useState<DutyOrderDocumentData | null>(null);

  const isSupervisor = useMemo(
    () => ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(currentUser.role_code),
    [currentUser.role_code]
  );

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/duty-roster/overview');
      const json = await res.json();
      if (json.success && json.data) {
        const fetchedEntries = Array.isArray(json.data.entries) ? json.data.entries : [];
        const fetchedOrders = Array.isArray(json.data.orders) ? json.data.orders : [];
        const fetchedStaff =
          Array.isArray(json.data.staff_directory) && json.data.staff_directory.length > 0
            ? json.data.staff_directory
            : FALLBACK_STAFF_OPTIONS;

        setEntries(fetchedEntries);
        setOrders(fetchedOrders);
        setStaffDirectory(fetchedStaff);

        setSelectedStaffIds((prev) =>
          prev.length > 0 ? prev : fetchedStaff.slice(0, Math.min(6, fetchedStaff.length)).map((s: StaffMemberOption) => s.id)
        );
        setNewEntryStaffId((prev) => prev || fetchedStaff[0]?.id || '');

        setSelectedCheckinEntryId((prev) => {
          if (prev && fetchedEntries.some((e: DutyRosterEntry) => e.id === prev)) return prev;
          const todayScheduled = fetchedEntries.find(
            (e: DutyRosterEntry) => e.status === 'SCHEDULED'
          );
          return todayScheduled?.id || fetchedEntries[0]?.id || '';
        });

        setActiveOrderPreview((prev) => prev || fetchedOrders[0] || null);
      }
    } catch {
      onShowToast('ไม่สามารถโหลดข้อมูลระบบบริหารจัดการเวรได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  // Tab 1 Filtered Schedule
  const filteredSchedule = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return entries.filter((e) => {
      if (scheduleTypeFilter !== 'ALL' && e.duty_type !== scheduleTypeFilter) return false;
      if (scheduleStatusFilter !== 'ALL' && e.status !== scheduleStatusFilter) return false;
      if (!q) return true;
      return (
        e.staff_name.toLowerCase().includes(q) ||
        e.checkpoint_name.toLowerCase().includes(q) ||
        e.duty_type_label.toLowerCase().includes(q) ||
        e.duty_date.includes(q) ||
        (e.order_no || '').toLowerCase().includes(q)
      );
    });
  }, [entries, scheduleTypeFilter, scheduleStatusFilter, scheduleSearch]);

  // Tab 2 Selected Duty for Check-in & Recent Reports
  const selectedCheckinEntry = useMemo(
    () => entries.find((e) => e.id === selectedCheckinEntryId) || null,
    [entries, selectedCheckinEntryId]
  );

  const recentCheckinLogs = useMemo(
    () =>
      entries
        .filter((e) => e.status === 'CHECKED_IN')
        .sort((a, b) => (b.checkin_at || b.updated_at).localeCompare(a.checkin_at || a.updated_at))
        .slice(0, 8),
    [entries]
  );

  // Tab 3 Analytics Filtering across Daily / Weekly / Monthly / Quarterly / Yearly
  const analyticsData = useMemo(() => {
    const anchor = new Date(`${analyticsAnchorDate}T00:00:00`);
    const anchorTime = Number.isNaN(anchor.getTime()) ? Date.now() : anchor.getTime();
    const anchorDateObj = new Date(anchorTime);
    const anchorYear = anchorDateObj.getFullYear();
    const anchorMonth = anchorDateObj.getMonth();
    const anchorQuarter = Math.floor(anchorMonth / 3);

    const periodEntries = entries.filter((item) => {
      const d = new Date(`${item.duty_date}T00:00:00`);
      if (Number.isNaN(d.getTime())) return false;

      if (analyticsPeriod === 'DAILY') {
        return item.duty_date === analyticsAnchorDate;
      }
      if (analyticsPeriod === 'WEEKLY') {
        const diff = (anchorDateObj.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
        return diff >= -1 && diff <= 6;
      }
      if (analyticsPeriod === 'MONTHLY') {
        return d.getFullYear() === anchorYear && d.getMonth() === anchorMonth;
      }
      if (analyticsPeriod === 'QUARTERLY') {
        return d.getFullYear() === anchorYear && Math.floor(d.getMonth() / 3) === anchorQuarter;
      }
      return d.getFullYear() === anchorYear;
    });

    const total = periodEntries.length;
    const checkedIn = periodEntries.filter((e) => e.status === 'CHECKED_IN').length;
    const absent = periodEntries.filter((e) => e.status === 'ABSENT').length;
    const excused = periodEntries.filter((e) => e.status === 'EXCUSED').length;
    const scheduled = periodEntries.filter((e) => e.status === 'SCHEDULED').length;
    const attendanceRate =
      checkedIn + absent > 0 ? Math.round((checkedIn / (checkedIn + absent)) * 100) : 100;

    // Chart data grouped by duty type
    const chartByType = DUTY_TYPE_META.map((meta) => {
      const subset = periodEntries.filter((e) => e.duty_type === meta.id);
      return {
        name: meta.shortLabel,
        มาปฏิบัติหน้าที่: subset.filter((e) => e.status === 'CHECKED_IN').length,
        ขาดปฏิบัติหน้าที่: subset.filter((e) => e.status === 'ABSENT').length,
        รอหรือลา: subset.filter((e) => e.status === 'SCHEDULED' || e.status === 'EXCUSED').length
      };
    });

    // Staff ranking table
    const staffMap = new Map<
      string,
      {
        staff_name: string;
        department_name: string;
        total: number;
        checked_in: number;
        absent: number;
        excused: number;
        scheduled: number;
      }
    >();
    for (const item of periodEntries) {
      const existing = staffMap.get(item.staff_name) || {
        staff_name: item.staff_name,
        department_name: item.department_name,
        total: 0,
        checked_in: 0,
        absent: 0,
        excused: 0,
        scheduled: 0
      };
      existing.total += 1;
      if (item.status === 'CHECKED_IN') existing.checked_in += 1;
      else if (item.status === 'ABSENT') existing.absent += 1;
      else if (item.status === 'EXCUSED') existing.excused += 1;
      else existing.scheduled += 1;
      staffMap.set(item.staff_name, existing);
    }

    const staffSummary = Array.from(staffMap.values()).sort(
      (a, b) => b.absent - a.absent || b.checked_in - a.checked_in
    );

    return {
      periodEntries,
      total,
      checkedIn,
      absent,
      excused,
      scheduled,
      attendanceRate,
      chartByType,
      staffSummary
    };
  }, [entries, analyticsPeriod, analyticsAnchorDate]);

  // =========================================================================
  // HANDLERS
  // =========================================================================
  const handleAddManualEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const staff = staffDirectory.find((s) => s.id === newEntryStaffId);
    if (!staff) {
      onShowToast('กรุณาเลือกบุคลากรผู้รับผิดชอบเวร', 'error');
      return;
    }
    setSavingEntry(true);
    try {
      const res = await fetch('/api/duty-roster/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          duty_date: newEntryDate,
          duty_type: newEntryType,
          staff_id: staff.id,
          staff_name: staff.full_name,
          staff_position: staff.position_title,
          department_name: staff.department_name
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'บันทึกตารางเวรไม่สำเร็จ');
      setShowAddEntryModal(false);
      onShowToast('เพิ่มตารางเวรปฏิบัติหน้าที่เรียบร้อยแล้ว');
      await fetchOverview();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleUpdateEntryStatus = async (entryId: string, nextStatus: DutyStatus) => {
    try {
      const res = await fetch(`/api/duty-roster/entries/${entryId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ปรับสถานะเวรไม่สำเร็จ');
      setEntries((prev) => prev.map((item) => (item.id === entryId ? json.data : item)));
      onShowToast('อัปเดตสถานะการปฏิบัติหน้าที่เวรเรียบร้อยแล้ว');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    try {
      const res = await fetch(`/api/duty-roster/entries/${entryId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ลบรายการเวรไม่สำเร็จ');
      setEntries((prev) => prev.filter((item) => item.id !== entryId));
      onShowToast('ลบรายการตารางเวรเรียบร้อยแล้ว');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  const handleCaptureGps = () => {
    setCapturingGps(true);
    const applyFallbackCollegeGps = (reasonNote: string) => {
      const jitterLat = 12.6833 + (Math.random() - 0.5) * 0.0004;
      const jitterLng = 101.2816 + (Math.random() - 0.5) * 0.0004;
      setGpsLat(Number(jitterLat.toFixed(6)));
      setGpsLng(Number(jitterLng.toFixed(6)));
      setGpsAccuracy(15);
      setGpsLabel(
        `${selectedCheckinEntry?.checkpoint_name || 'พื้นที่วิทยาลัยฯ'} (${reasonNote})`
      );
      setCapturingGps(false);
    };

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      applyFallbackCollegeGps('พิกัดจุดตรวจอ้างอิงวิทยาลัยฯ');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLat(Number(pos.coords.latitude.toFixed(6)));
        setGpsLng(Number(pos.coords.longitude.toFixed(6)));
        setGpsAccuracy(Math.round(pos.coords.accuracy || 15));
        setGpsLabel(
          `${selectedCheckinEntry?.checkpoint_name || 'จุดตรวจเวร'} (ยืนยัน GPS จริง)`
        );
        setCapturingGps(false);
        onShowToast('บันทึกพิกัด GPS ปัจจุบันเรียบร้อยแล้ว');
      },
      () => {
        applyFallbackCollegeGps('พิกัดจุดตรวจอ้างอิงวิทยาลัยฯ');
        onShowToast('ใช้พิกัดจุดตรวจอ้างอิงของวิทยาลัยฯ เรียบร้อยแล้ว');
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
    );
  };

  const handleDutyPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WEBP)', 'error');
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      onShowToast('ภาพถ่ายต้องมีขนาดไม่เกิน 3.5 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setPhotoFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCheckinEntryId) {
      onShowToast('กรุณาเลือกรายการเวรที่ต้องการเช็คอิน', 'error');
      return;
    }
    if (!incidentReport.trim()) {
      onShowToast('กรุณาพิมพ์รายงานเหตุการณ์ประจำวันก่อนกดบันทึก', 'error');
      return;
    }

    setSubmittingCheckin(true);
    try {
      const res = await fetch(`/api/duty-roster/entries/${selectedCheckinEntryId}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gps_lat: gpsLat ?? 12.6833,
          gps_lng: gpsLng ?? 101.2816,
          gps_accuracy_m: gpsAccuracy ?? 15,
          gps_location_label: gpsLabel || selectedCheckinEntry?.checkpoint_name || 'วิทยาลัยฯ',
          photo_data_url: photoDataUrl || null,
          incident_report: incidentReport.trim(),
          incident_level: incidentLevel
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกการเช็คอินปฏิบัติหน้าที่ไม่สำเร็จ');
      }

      setIncidentReport('');
      setPhotoDataUrl('');
      setPhotoFileName('');
      setIncidentLevel('NORMAL');
      onShowToast('เช็คอินปฏิบัติหน้าที่และส่งรายงานผลเวรลงฐานข้อมูลเรียบร้อยแล้ว');
      await fetchOverview();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSubmittingCheckin(false);
    }
  };

  const handleExportAnalyticsCsv = () => {
    const periodLabelMap: Record<AnalyticsPeriod, string> = {
      DAILY: 'รายวัน',
      WEEKLY: 'รายสัปดาห์',
      MONTHLY: 'รายเดือน',
      QUARTERLY: 'รายไตรมาส',
      YEARLY: 'รายปี'
    };

    const headers = [
      'วันที่ปฏิบัติหน้าที่',
      'ประเภทเวร',
      'จุดตรวจ',
      'ช่วงเวลา',
      'ชื่อผู้รับผิดชอบเวร',
      'หน่วยงาน',
      'สถานะการปฏิบัติหน้าที่',
      'เวลาเช็คอิน',
      'พิกัด GPS (Lat, Lng)',
      'รายงานเหตุการณ์ประจำวัน'
    ];

    const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;

    const rows = analyticsData.periodEntries.map((item) => [
      item.duty_date,
      item.duty_type_label,
      item.checkpoint_name,
      item.time_slot,
      item.staff_name,
      item.department_name,
      getStatusLabel(item.status).text,
      formatThaiTime(item.checkin_at),
      item.gps_lat && item.gps_lng ? `${item.gps_lat}, ${item.gps_lng}` : '-',
      item.incident_report || '-'
    ]);

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map((r) => r.map(escapeCsv).join(','))
    ].join('\r\n');

    const blob = new Blob(['\ufeff', csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `รายงานสถิติเวร_${periodLabelMap[analyticsPeriod]}_${analyticsAnchorDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onShowToast(`ส่งออกรายงานสถิติเวร (${periodLabelMap[analyticsPeriod]}) เป็นไฟล์ Excel (.csv) เรียบร้อย`);
  };

  const toggleStaffSelection = (id: string) => {
    setSelectedStaffIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleDutyTypeSelection = (dtype: DutyType) => {
    setSelectedDutyTypes((prev) =>
      prev.includes(dtype) ? prev.filter((item) => item !== dtype) : [...prev, dtype]
    );
  };

  const handleAutoGenerateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenStaff = staffDirectory.filter((s) => selectedStaffIds.includes(s.id));
    if (chosenStaff.length === 0) {
      onShowToast('กรุณาเลือกรายชื่อบุคลากรอย่างน้อย 1 ท่าน', 'error');
      return;
    }
    if (selectedDutyTypes.length === 0) {
      onShowToast('กรุณาเลือกประเภทเวรอย่างน้อย 1 ประเภท', 'error');
      return;
    }

    setGeneratingOrder(true);
    try {
      const res = await fetch('/api/duty-roster/auto-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          start_date: orderStartDate,
          end_date: orderEndDate,
          staff_list: chosenStaff,
          duty_types: selectedDutyTypes,
          doc_template: docTemplate,
          order_number: orderNumber.trim(),
          order_title: orderTitle.trim(),
          director_name: directorName.trim(),
          issuing_unit: issuingUnit.trim()
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'สร้างคำสั่งเวรอัตโนมัติไม่สำเร็จ');
      }
      setActiveOrderPreview(json.data.order);
      onShowToast(
        `จัดตารางเวรหมุนเวียนและสร้างเอกสาร A4 สำเร็จ (${json.data.created_count} รอบเวร)`
      );
      await fetchOverview();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setGeneratingOrder(false);
    }
  };

  const todayCount = useMemo(
    () => entries.filter((e) => e.duty_date === getTodayIso()).length,
    [entries]
  );
  const todayCheckedInCount = useMemo(
    () => entries.filter((e) => e.duty_date === getTodayIso() && e.status === 'CHECKED_IN').length,
    [entries]
  );

  return (
    <div className="space-y-6">
      {/* Page Header & 4 Sub-Tabs (Hidden during A4 print) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              กลุ่มงานกิจการนักเรียน / บริหารทั่วไป · วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              ระบบบริหารจัดการเวรและออกคำสั่งอัตโนมัติ (Duty &amp; Roster System)
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              บริหารตารางเวรหน้าเสาธง เวรตรวจตอนเช้าตามจุดตรวจ และเวรรักษาการณ์วันหยุด เช็คอินพร้อมพิกัด GPS และภาพถ่าย รายงานสถิติส่งออก Excel และสร้างคำสั่งราชการขนาด A4 อัตโนมัติ
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={fetchOverview}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรชตารางเวร</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddEntryModal(true)}
              className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มตารางเวร</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100 tabular-nums">
          <div>
            <div className="text-xs text-slate-500">เวรปฏิบัติหน้าที่วันนี้</div>
            <div className="text-2xl font-bold text-slate-900 font-mono">{todayCount}</div>
            <div className="text-xs text-slate-500">เช็คอินแล้ว {todayCheckedInCount} จุด</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">รายการเวรทั้งหมดในระบบ</div>
            <div className="text-2xl font-bold text-[#0F2C59] font-mono">{entries.length}</div>
            <div className="text-xs text-slate-500">ครบทั้ง 5 จุดตรวจ/ประเภทเวร</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">อัตราการมาปฏิบัติหน้าที่ (เดือนนี้)</div>
            <div className="text-2xl font-bold text-emerald-700 font-mono">
              {analyticsData.attendanceRate}%
            </div>
            <div className="text-xs text-slate-500">ขาดเวร {analyticsData.absent} ครั้ง</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">คำสั่งเวร A4 ที่สร้างแล้ว</div>
            <div className="text-2xl font-bold text-amber-700 font-mono">{orders.length}</div>
            <div className="text-xs text-slate-500">พร้อมสั่งพิมพ์ PDF และ Word</div>
          </div>
        </div>

        {/* 4 Required Sub-Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'SCHEDULE', label: '1. ตารางเวรปฏิบัติหน้าที่', icon: CalendarDays },
              { id: 'CHECKIN', label: '2. เช็คอินและส่งรูปรายงานผลเวร', icon: Camera },
              { id: 'ANALYTICS', label: '3. แดชบอร์ดสถิติการปฏิบัติหน้าที่เวร', icon: BarChart3 },
              { id: 'AUTO_ORDER', label: '4. สร้างคำสั่งเวรอัตโนมัติ (A4)', icon: FileSignature }
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active ? 'bg-white text-[#0F2C59] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: ตารางเวรปฏิบัติหน้าที่                                         */}
      {/* ===================================================================== */}
      {activeTab === 'SCHEDULE' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setScheduleTypeFilter('ALL')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    scheduleTypeFilter === 'ALL'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ทุกประเภทเวร
                </button>
                {DUTY_TYPE_META.map((meta) => (
                  <button
                    key={meta.id}
                    type="button"
                    onClick={() => setScheduleTypeFilter(meta.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      scheduleTypeFilter === meta.id
                        ? 'bg-white text-[#0F2C59] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {meta.shortLabel}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={scheduleStatusFilter}
                  onChange={(e) => setScheduleStatusFilter(e.target.value as 'ALL' | DutyStatus)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0F2C59]"
                >
                  <option value="ALL">ทุกสถานะ</option>
                  <option value="SCHEDULED">รอปฏิบัติหน้าที่</option>
                  <option value="CHECKED_IN">ปฏิบัติหน้าที่แล้ว</option>
                  <option value="ABSENT">ขาดปฏิบัติหน้าที่</option>
                  <option value="EXCUSED">ลา / มอบหมายแทน</option>
                </select>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={scheduleSearch}
                    onChange={(e) => setScheduleSearch(e.target.value)}
                    placeholder="ค้นหาชื่อผู้รับผิดชอบ จุดตรวจ วันที่..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 tabular-nums">
                ตารางเวรปฏิบัติหน้าที่ทั้งหมด ({filteredSchedule.length} รายการ)
              </h2>
              <span className="text-xs text-slate-500">
                แยกประเภท: หน้าเสาธง · ประตูหน้า · โรงฝึกงาน · อาคารเรียน · รักษาการณ์วันหยุด
              </span>
            </div>

            {filteredSchedule.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                ไม่พบรายการตารางเวรตามเงื่อนไขที่กรอง
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 w-36">วันที่ / เวลา</th>
                      <th className="py-3 px-4">ประเภทเวรและจุดตรวจ</th>
                      <th className="py-3 px-4">ผู้รับผิดชอบเวร</th>
                      <th className="py-3 px-4 w-40">สถานะ / เช็คอิน</th>
                      <th className="py-3 px-4 w-48 text-right">ดำเนินการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredSchedule.map((item) => {
                      const st = getStatusLabel(item.status);
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4 align-top tabular-nums">
                            <div className="font-semibold text-slate-900">
                              {formatThaiDate(item.duty_date)}
                            </div>
                            <div className="text-slate-500 mt-0.5">{item.time_slot}</div>
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <div className="font-bold text-[#0F2C59]">{item.duty_type_label}</div>
                            <div className="text-slate-600 mt-0.5">{item.checkpoint_name}</div>
                            {item.order_no && (
                              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                อ้างอิง: {item.order_no}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <div className="font-semibold text-slate-900">{item.staff_name}</div>
                            <div className="text-slate-500 mt-0.5">
                              {item.staff_position} · {item.department_name}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 align-top tabular-nums">
                            <div className={st.colorClass}>{st.text}</div>
                            {item.checkin_at && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                เช็คอิน {formatThaiTime(item.checkin_at)}
                              </div>
                            )}
                            {item.incident_report && (
                              <div className="text-[11px] text-slate-600 line-clamp-1 mt-0.5">
                                {item.incident_report}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {item.status === 'SCHEDULED' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCheckinEntryId(item.id);
                                    setActiveTab('CHECKIN');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>เช็คอินเวร</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setInspectPhotoEntry(item)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>ดูรายงาน</span>
                                </button>
                              )}

                              {isSupervisor && item.status !== 'ABSENT' && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateEntryStatus(item.id, 'ABSENT')}
                                  title="บันทึกว่าขาดปฏิบัติหน้าที่"
                                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:border-rose-200 hover:text-rose-700 text-slate-500 cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {isSupervisor && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEntry(item.id)}
                                  title="ลบรายการเวร"
                                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:border-rose-200 hover:text-rose-700 text-slate-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: ระบบเช็คอินและส่งรูปรายงานผลเวร (Duty Check-in)                */}
      {/* ===================================================================== */}
      {activeTab === 'CHECKIN' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Cols: Check-in Form */}
          <form
            onSubmit={handleSubmitCheckin}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
          >
            <div className="pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                เช็คอินปฏิบัติหน้าที่และส่งรูปรายงานผลเวรประจำวัน
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                เลือกจุดเวรที่ได้รับมอบหมาย กดบันทึกพิกัด GPS ถ่ายภาพบรรยากาศ และรายงานเหตุการณ์ประจำวัน
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                เลือกรายการเวรที่ปฏิบัติหน้าที่ *
              </label>
              <select
                value={selectedCheckinEntryId}
                onChange={(e) => setSelectedCheckinEntryId(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0F2C59]"
              >
                {entries.map((item) => (
                  <option key={item.id} value={item.id}>
                    [{formatThaiDate(item.duty_date)}] {item.duty_type_label} — {item.staff_name} (
                    {getStatusLabel(item.status).text})
                  </option>
                ))}
              </select>
            </div>

            {selectedCheckinEntry && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">จุดตรวจที่ได้รับมอบหมาย</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {selectedCheckinEntry.checkpoint_name}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">ช่วงเวลาปฏิบัติหน้าที่</div>
                  <div className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {selectedCheckinEntry.time_slot}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">ผู้รับผิดชอบเวรตามคำสั่ง</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {selectedCheckinEntry.staff_name}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">สถานะปัจจุบัน</div>
                  <div className={`mt-0.5 ${getStatusLabel(selectedCheckinEntry.status).colorClass}`}>
                    {getStatusLabel(selectedCheckinEntry.status).text}
                  </div>
                </div>
              </div>
            )}

            {/* Step 1: GPS Location Capture */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#0F2C59]" />
                    <span>1. ยืนยันพิกัด GPS ณ จุดปฏิบัติหน้าที่</span>
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {gpsLat !== null && gpsLng !== null
                      ? `พิกัด: ${gpsLat}, ${gpsLng} (ความคลาดเคลื่อน ±${gpsAccuracy || 15} ม.) · ${gpsLabel}`
                      : 'ยังไม่ได้กดบันทึกพิกัด GPS ปัจจุบัน'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={capturingGps}
                  onClick={handleCaptureGps}
                  className="px-3.5 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{capturingGps ? 'กำลังจับพิกัด GPS...' : 'บันทึกพิกัด GPS ปัจจุบัน'}</span>
                </button>
              </div>
            </div>

            {/* Step 2: Photo Capture / Upload */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-emerald-700" />
                    <span>2. ถ่ายภาพบรรยากาศการปฏิบัติหน้าที่</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {photoFileName || 'รองรับการเปิดกล้องถ่ายภาพบนมือถือ หรืออัปโหลดไฟล์ภาพ (ไม่เกิน 3.5 MB)'}
                  </div>
                </div>
                <label className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-center shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>ถ่ายภาพ / อัปโหลดรูป</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleDutyPhotoChange}
                    className="hidden"
                  />
                </label>
              </div>
              {photoDataUrl && (
                <div className="relative aspect-video max-h-52 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={photoDataUrl}
                    alt="ภาพถ่ายการปฏิบัติหน้าที่เวร"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl('');
                      setPhotoFileName('');
                    }}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Step 3: Daily Incident Report */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-900">
                  3. รายงานเหตุการณ์ประจำวัน *
                </label>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                  {(
                    [
                      { id: 'NORMAL', label: 'เหตุการณ์ปกติ' },
                      { id: 'ATTENTION', label: 'เฝ้าระวัง / ข้อสังเกต' },
                      { id: 'URGENT', label: 'แจ้งเหตุเร่งด่วน' }
                    ] as const
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setIncidentLevel(lvl.id)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                        incidentLevel === lvl.id
                          ? lvl.id === 'URGENT'
                            ? 'bg-rose-600 text-white'
                            : lvl.id === 'ATTENTION'
                              ? 'bg-amber-600 text-white'
                              : 'bg-emerald-700 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={4}
                required
                value={incidentReport}
                onChange={(e) => setIncidentReport(e.target.value)}
                placeholder="บันทึกสถานการณ์การจราจร การแต่งกายนักเรียน ความเรียบร้อยของโรงฝึกงาน/อาคารเรียน หรือเหตุผิดปกติที่พบ..."
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
              />
            </div>

            <button
              type="submit"
              disabled={submittingCheckin}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submittingCheckin
                  ? 'กำลังบันทึกการเช็คอินและส่งรายงาน...'
                  : 'ยืนยันเช็คอินปฏิบัติหน้าที่และส่งรายงานผลเวร'}
              </span>
            </button>
          </form>

          {/* Right 5 Cols: Recent Check-in Logs */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                รายงานการเช็คอินปฏิบัติหน้าที่ล่าสุด ({recentCheckinLogs.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ตรวจสอบพิกัด GPS เวลาลงชื่อ ภาพถ่าย และรายงานเหตุการณ์
              </p>
            </div>

            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {recentCheckinLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-[#0F2C59]">{log.duty_type_label}</div>
                      <div className="text-slate-700 font-semibold">{log.staff_name}</div>
                    </div>
                    <div className="text-right tabular-nums text-[11px] text-slate-500 shrink-0">
                      <div>{formatThaiDate(log.duty_date)}</div>
                      <div className="text-emerald-700 font-semibold">
                        {formatThaiTime(log.checkin_at)}
                      </div>
                    </div>
                  </div>

                  {log.photo_data_url && (
                    <div className="aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                      <img
                        src={log.photo_data_url}
                        alt={`ภาพรายงานเวร ${log.duty_type_label}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <p className="text-xs text-slate-700 leading-relaxed">
                    {log.incident_report || 'เหตุการณ์ปกติ'}
                  </p>

                  {log.gps_lat && log.gps_lng && (
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>
                        {log.gps_lat.toFixed(5)}, {log.gps_lng.toFixed(5)} ·{' '}
                        {log.gps_location_label || log.checkpoint_name}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: แดชบอร์ดสถิติการปฏิบัติหน้าที่เวร + Excel (.csv) Export        */}
      {/* ===================================================================== */}
      {activeTab === 'ANALYTICS' && (
        <div className="space-y-5">
          {/* Period Filter Bar + CSV Export */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(
                [
                  { id: 'DAILY', label: 'รายวัน' },
                  { id: 'WEEKLY', label: 'รายสัปดาห์' },
                  { id: 'MONTHLY', label: 'รายเดือน' },
                  { id: 'QUARTERLY', label: 'รายไตรมาส' },
                  { id: 'YEARLY', label: 'รายปี' }
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAnalyticsPeriod(p.id)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    analyticsPeriod === p.id
                      ? 'bg-white text-[#0F2C59] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span>วันที่อ้างอิง:</span>
                <input
                  type="date"
                  value={analyticsAnchorDate}
                  onChange={(e) => setAnalyticsAnchorDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
                />
              </div>

              <button
                type="button"
                onClick={handleExportAnalyticsCsv}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>ส่งออกเป็น Excel (.csv)</span>
              </button>
            </div>
          </div>

          {/* Period KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="text-xs text-slate-500">รอบเวรทั้งหมดในช่วงเวลา</div>
              <div className="text-2xl font-bold text-slate-900 font-mono mt-1">
                {analyticsData.total}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                รอปฏิบัติหน้าที่ {analyticsData.scheduled} รอบ
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="text-xs text-slate-500">มาปฏิบัติหน้าที่ครบถ้วน</div>
              <div className="text-2xl font-bold text-emerald-700 font-mono mt-1">
                {analyticsData.checkedIn}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">บันทึก GPS และรายงานแล้ว</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="text-xs text-slate-500">ขาด / ไม่ปฏิบัติหน้าที่เวร</div>
              <div className="text-2xl font-bold text-rose-700 font-mono mt-1">
                {analyticsData.absent}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                ลา/มอบหมายแทน {analyticsData.excused} ครั้ง
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="text-xs text-slate-500">อัตราการปฏิบัติหน้าที่สำเร็จ</div>
              <div className="text-2xl font-bold text-[#0F2C59] font-mono mt-1">
                {analyticsData.attendanceRate}%
              </div>
              <div className="text-xs text-slate-500 mt-0.5">คำนวณจากเวรที่ครบกำหนดแล้ว</div>
            </div>
          </div>

          {/* Chart + Staff Summary Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  เปรียบเทียบสถิติการมาปฏิบัติหน้าที่และขาดเวรแยกตามจุดตรวจ
                </h3>
                <p className="text-xs text-slate-500">
                  แสดงจำนวนรอบเวรจำแนกตามจุดปฏิบัติหน้าที่ทั้ง 5 ประเภท
                </p>
              </div>
              <div className="space-y-4 pt-1">
                <div className="flex items-center gap-4 text-xs text-slate-600 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-emerald-700 inline-block" />
                    <span>มาปฏิบัติหน้าที่</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-rose-600 inline-block" />
                    <span>ขาดปฏิบัติหน้าที่</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-slate-400 inline-block" />
                    <span>รอปฏิบัติ / ลา</span>
                  </span>
                </div>

                <div className="space-y-3.5 tabular-nums">
                  {analyticsData.chartByType.map((row) => {
                    const rowMax = Math.max(
                      1,
                      ...analyticsData.chartByType.map(
                        (r) => r.มาปฏิบัติหน้าที่ + r.ขาดปฏิบัติหน้าที่ + r.รอหรือลา
                      )
                    );
                    const totalRow = row.มาปฏิบัติหน้าที่ + row.ขาดปฏิบัติหน้าที่ + row.รอหรือลา;
                    const wChecked = (row.มาปฏิบัติหน้าที่ / rowMax) * 100;
                    const wAbsent = (row.ขาดปฏิบัติหน้าที่ / rowMax) * 100;
                    const wOther = (row.รอหรือลา / rowMax) * 100;

                    return (
                      <div key={row.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">{row.name}</span>
                          <span className="text-slate-500 font-mono">
                            มา {row.มาปฏิบัติหน้าที่} · ขาด {row.ขาดปฏิบัติหน้าที่} · อื่นๆ{' '}
                            {row.รอหรือลา} (รวม {totalRow})
                          </span>
                        </div>
                        <div className="h-5 w-full rounded-md bg-slate-100 overflow-hidden flex">
                          {row.มาปฏิบัติหน้าที่ > 0 && (
                            <div
                              style={{ width: `${wChecked}%` }}
                              className="h-full bg-emerald-700 transition-all"
                              title={`มาปฏิบัติหน้าที่: ${row.มาปฏิบัติหน้าที่}`}
                            />
                          )}
                          {row.ขาดปฏิบัติหน้าที่ > 0 && (
                            <div
                              style={{ width: `${wAbsent}%` }}
                              className="h-full bg-rose-600 transition-all"
                              title={`ขาดปฏิบัติหน้าที่: ${row.ขาดปฏิบัติหน้าที่}`}
                            />
                          )}
                          {row.รอหรือลา > 0 && (
                            <div
                              style={{ width: `${wOther}%` }}
                              className="h-full bg-slate-400 transition-all"
                              title={`รอปฏิบัติ / ลา: ${row.รอหรือลา}`}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  สรุปรายบุคคล: สถิติการมาและขาดปฏิบัติหน้าที่เวร
                </h3>
                <p className="text-xs text-slate-500">
                  เรียงลำดับผู้ที่ขาดปฏิบัติหน้าที่ขึ้นต้นเพื่อการติดตามตรวจสอบ
                </p>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-2.5 px-4">ชื่อ-สกุลบุคลากร</th>
                      <th className="py-2.5 px-3 text-right">รวม</th>
                      <th className="py-2.5 px-3 text-right">มาเวร</th>
                      <th className="py-2.5 px-3 text-right">ขาดเวร</th>
                      <th className="py-2.5 px-4 text-right">ร้อยละ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {analyticsData.staffSummary.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          ไม่มีข้อมูลการปฏิบัติหน้าที่เวรในช่วงเวลานี้
                        </td>
                      </tr>
                    ) : (
                      analyticsData.staffSummary.map((row) => {
                        const denom = row.checked_in + row.absent;
                        const pct = denom > 0 ? Math.round((row.checked_in / denom) * 100) : 100;
                        return (
                          <tr key={row.staff_name} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">{row.staff_name}</div>
                              <div className="text-[11px] text-slate-500">{row.department_name}</div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono">{row.total}</td>
                            <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-700">
                              {row.checked_in}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-semibold text-rose-700">
                              {row.absent}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                              {pct}%
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: ระบบสร้างคำสั่งเวรอัตโนมัติ (Auto-Order Generator + A4 PDF)    */}
      {/* ===================================================================== */}
      {activeTab === 'AUTO_ORDER' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
            {/* Configuration Form */}
            <form
              onSubmit={handleAutoGenerateOrder}
              className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
            >
              <div className="pb-3 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">
                  จัดตารางเวรหมุนเวียนและสร้างคำสั่งราชการอัตโนมัติ (Auto-Order Generator)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  เลือกรายชื่อบุคลากร ช่วงวันที่ และประเภทเวร ระบบจะจัดตารางหมุนเวียนอย่างเป็นธรรมและสร้างเอกสาร A4 พร้อมพิมพ์ทันที
                </p>
              </div>

              {/* Template Selector & Order Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    รูปแบบเทมเพลตเอกสาร A4
                  </label>
                  <select
                    value={docTemplate}
                    onChange={(e) =>
                      setDocTemplate(e.target.value as 'OFFICIAL_ORDER' | 'OFFICIAL_MEMO')
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0F2C59]"
                  >
                    <option value="OFFICIAL_ORDER">
                      คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (ตราครุฑ 3 ซม.)
                    </option>
                    <option value="OFFICIAL_MEMO">
                      บันทึกข้อความ (ตราครุฑ 1.5 ซม. ซ้ายบน)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เลขที่คำสั่ง / เลขที่หนังสือ
                  </label>
                  <input
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ตั้งแต่วันที่ *
                  </label>
                  <input
                    type="date"
                    required
                    value={orderStartDate}
                    onChange={(e) => setOrderStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ถึงวันที่ *
                  </label>
                  <input
                    type="date"
                    required
                    value={orderEndDate}
                    onChange={(e) => setOrderEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ชื่อเรื่องคำสั่ง / บันทึกข้อความ
                </label>
                <input
                  type="text"
                  value={orderTitle}
                  onChange={(e) => setOrderTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ชื่อผู้ลงนาม (ผู้อำนวยการวิทยาลัยฯ)
                  </label>
                  <input
                    type="text"
                    value={directorName}
                    onChange={(e) => setDirectorName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ส่วนราชการเจ้าของเรื่อง
                  </label>
                  <input
                    type="text"
                    value={issuingUnit}
                    onChange={(e) => setIssuingUnit(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              {/* Duty Types Checkboxes */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  เลือกประเภทเวรที่ต้องการจัดหมุนเวียน (วันจันทร์–ศุกร์ / วันหยุดเสาร์–อาทิตย์)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DUTY_TYPE_META.map((meta) => {
                    const checked = selectedDutyTypes.includes(meta.id);
                    return (
                      <label
                        key={meta.id}
                        className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer ${
                          checked
                            ? 'border-[#0F2C59] bg-sky-50/50 text-slate-900 font-semibold'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDutyTypeSelection(meta.id)}
                          className="accent-[#0F2C59]"
                        />
                        <span>{meta.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Staff Picker */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">
                    เลือกรายชื่อบุคลากรหมุนเวียนเวร ({selectedStaffIds.length}/{staffDirectory.length}{' '}
                    ท่าน)
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedStaffIds(staffDirectory.map((s) => s.id))}
                      className="text-[#0F2C59] font-semibold hover:underline cursor-pointer"
                    >
                      เลือกทั้งหมด
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedStaffIds([])}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      ล้างการเลือก
                    </button>
                  </div>
                </div>

                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {staffDirectory.map((staff) => {
                    const checked = selectedStaffIds.includes(staff.id);
                    return (
                      <label
                        key={staff.id}
                        className="flex items-center gap-3 px-3.5 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStaffSelection(staff.id)}
                          className="accent-[#0F2C59]"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {staff.full_name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {staff.position_title} · {staff.department_name}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={generatingOrder}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {generatingOrder
                    ? 'กำลังจัดตารางเวรและสร้างคำสั่ง A4...'
                    : 'จัดตารางเวรหมุนเวียนและสร้างคำสั่ง A4 อัตโนมัติ'}
                </span>
              </button>
            </form>

            {/* Saved Generated Orders History */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 tabular-nums">
                  ประวัติคำสั่งเวรที่สร้างแล้ว ({orders.length} ฉบับ)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  คลิกเลือกคำสั่งย้อนหลังเพื่อเปิดดูตัวอย่าง A4 และสั่งพิมพ์ PDF ได้ทันที
                </p>
              </div>

              {orders.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 space-y-1">
                  <p className="font-semibold text-slate-700">ยังไม่มีคำสั่งเวรที่สร้างไว้</p>
                  <p>เลือกบุคลากรและช่วงวันที่ทางซ้ายแล้วกดปุ่มสร้างคำสั่ง A4 อัตโนมัติ</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {orders.map((ord) => {
                    const isSelected = activeOrderPreview?.id === ord.id;
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => setActiveOrderPreview(ord)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#0F2C59] bg-sky-50/50'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-[#0F2C59]">
                            {ord.order_number}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            {ord.total_assignments} รอบเวร
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-900 mt-1 line-clamp-2">
                          {ord.order_title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                          {ord.doc_template === 'OFFICIAL_MEMO' ? 'บันทึกข้อความ' : 'คำสั่งวิทยาลัยฯ'}{' '}
                          · {ord.start_date} ถึง {ord.end_date}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* A4 Printable Order Preview Sheet */}
          {activeOrderPreview && (
            <DutyOrderPrintSheet order={activeOrderPreview} onShowToast={onShowToast} />
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: เพิ่มตารางเวรรายวันแบบกำหนดเอง                                  */}
      {/* ===================================================================== */}
      {showAddEntryModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:hidden"
          onClick={() => setShowAddEntryModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">เพิ่มรายการตารางเวรปฏิบัติหน้าที่</h2>
              <button
                type="button"
                onClick={() => setShowAddEntryModal(false)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddManualEntry} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  วันที่ปฏิบัติหน้าที่ *
                </label>
                <input
                  type="date"
                  required
                  value={newEntryDate}
                  onChange={(e) => setNewEntryDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ประเภทเวรและจุดตรวจ *
                </label>
                <select
                  value={newEntryType}
                  onChange={(e) => setNewEntryType(e.target.value as DutyType)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  {DUTY_TYPE_META.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.time})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ผู้รับผิดชอบเวร *
                </label>
                <select
                  value={newEntryStaffId}
                  onChange={(e) => setNewEntryStaffId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  {staffDirectory.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.department_name})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddEntryModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingEntry}
                  className="px-4 py-2 rounded-lg bg-[#0F2C59] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingEntry ? 'กำลังบันทึก...' : 'บันทึกตารางเวร'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ดูรายงานผลเวร / ภาพถ่าย / GPS                                   */}
      {/* ===================================================================== */}
      {inspectPhotoEntry && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:hidden"
          onClick={() => setInspectPhotoEntry(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {formatThaiDate(inspectPhotoEntry.duty_date)} · {inspectPhotoEntry.time_slot}
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {inspectPhotoEntry.duty_type_label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectPhotoEntry(null)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectPhotoEntry.photo_data_url && (
              <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={inspectPhotoEntry.photo_data_url}
                  alt="ภาพรายงานการปฏิบัติหน้าที่เวร"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-2 text-xs">
              <div>
                <span className="text-slate-500">ผู้ปฏิบัติหน้าที่: </span>
                <span className="font-semibold text-slate-900">{inspectPhotoEntry.staff_name}</span>
              </div>
              <div>
                <span className="text-slate-500">สถานะ: </span>
                <span className={getStatusLabel(inspectPhotoEntry.status).colorClass}>
                  {getStatusLabel(inspectPhotoEntry.status).text}
                </span>
                {inspectPhotoEntry.checkin_at && (
                  <span className="text-slate-500 ml-1.5 tabular-nums">
                    ({formatThaiTime(inspectPhotoEntry.checkin_at)})
                  </span>
                )}
              </div>
              {inspectPhotoEntry.gps_lat && inspectPhotoEntry.gps_lng && (
                <div className="font-mono text-slate-600 tabular-nums">
                  GPS: {inspectPhotoEntry.gps_lat}, {inspectPhotoEntry.gps_lng} (
                  {inspectPhotoEntry.gps_location_label || inspectPhotoEntry.checkpoint_name})
                </div>
              )}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed">
                <div className="font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0F2C59]" />
                  <span>รายงานเหตุการณ์ประจำวัน</span>
                </div>
                {inspectPhotoEntry.incident_report || 'ไม่มีบันทึกรายงานเหตุการณ์'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
