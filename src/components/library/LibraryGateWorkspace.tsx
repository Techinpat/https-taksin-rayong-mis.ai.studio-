/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ศูนย์ควบคุมประตูห้องสมุดอัจฉริยะ (RFID Security Gate + Flap Gate) และระบบเสนายัน (SLiMS)
 * ประกอบด้วย 5 แท็บหลัก:
 * 1. แดชบอร์ดภาพรวมห้องสมุด (Real-time Overview)
 * 2. ควบคุมประตูและอุปกรณ์ (Gate Control & Hardware Monitor)
 * 3. ประวัติการเข้า-ออกและรายงาน (Logs & Reports)
 * 4. ข้อมูลหนังสือ & สมาชิกจำลอง (test_books & test_members)
 * 5. ตั้งค่าการเชื่อมต่อระบบ (SLiMS & Server Readiness)
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Edit3,
  KeyRound,
  Lock,
  LogOut,
  Play,
  Plus,
  Power,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';
import { useLibraryGate } from '../../hooks/useLibraryGate.ts';
import {
  libraryGateService,
  type FlapChannelMode,
  type FlapDirectionMode,
  type GateCommandType,
  type GateDeviceRecord,
  type GateEventRecord,
  type TestBookRecord,
  type TestMemberRecord
} from '../../services/libraryGateService.ts';
import {
  formatThaiDateTime,
  getEventTypeMeta,
  LibraryGateRealtimeFeed,
  LibraryGateTrafficCharts,
  LiveGateAlertBanner,
  renderEventTypeIcon
} from './LibraryGateChartsAndFeed.tsx';

export type LibraryGateTabId = 'OVERVIEW' | 'CONTROL' | 'LOGS' | 'TEST_DATA' | 'SETTINGS';

interface LibraryGateWorkspaceProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

function isDeviceStale(device: GateDeviceRecord | undefined): {
  online: boolean;
  staleSeconds: number | null;
  reason: string;
} {
  if (!device) return { online: false, staleSeconds: null, reason: 'ไม่พบข้อมูลอุปกรณ์' };
  if (!device.is_online) return { online: false, staleSeconds: null, reason: 'อุปกรณ์สถานะ Offline' };
  if (!device.last_seen_at) return { online: true, staleSeconds: 0, reason: 'เชื่อมต่อปกติ' };

  const diffSec = Math.floor((Date.now() - new Date(device.last_seen_at).getTime()) / 1000);
  if (diffSec > 60) {
    return {
      online: false,
      staleSeconds: diffSec,
      reason: `ขาดการเชื่อมต่อเกิน 60 วินาที (${diffSec} วินาที)`
    };
  }
  return { online: true, staleSeconds: Math.max(0, diffSec), reason: 'เชื่อมต่อปกติ' };
}

function formatJsonListItems(raw: unknown): Array<{ label: string; detail: string; status: string }> {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item, idx) => {
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        return {
          label: String(obj.name || obj.id || `โมดูล ${idx + 1}`),
          detail: String(obj.port || obj.role || (obj.power_dbm ? `กำลังส่ง ${obj.power_dbm} dBm` : '')),
          status: String(obj.status || 'OK')
        };
      }
      return { label: `รายการ ${idx + 1}`, detail: String(item), status: 'OK' };
    });
  }
  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, unknown>).map(([k, v]) => ({
      label: k,
      detail: typeof v === 'object' ? JSON.stringify(v) : String(v),
      status: String(v)
    }));
  }
  return [];
}

export const LibraryGateWorkspace: React.FC<LibraryGateWorkspaceProps> = ({
  currentUser,
  onShowToast
}) => {
  // Strictly place all React Hooks at the top of the component
  const {
    devices,
    summaryTotals,
    events7Days,
    recentEvents,
    commands,
    testBooks,
    testMembers,
    isLoading,
    isCommandSubmitting,
    errorMessage,
    authExpired,
    realtimeConnected,
    connectionMode,
    supabaseConfigured,
    supabaseUrl,
    supabaseUser,
    pgConnected,
    slimsMode,
    slimsBaseUrl,
    activeAlert,
    canControlGate,
    canDirectMutateSupabase,
    refreshAll,
    sendCommand,
    simulateGateEvent,
    dismissAlert,
    setTestBooks,
    setTestMembers
  } = useLibraryGate(currentUser);

  const [activeTab, setActiveTab] = useState<LibraryGateTabId>('OVERVIEW');

  // Interactive Test Bench states (สำหรับทดสอบนับจำนวนคนเข้า-ออก, สแกนหนังสือ และสแกนบัตร)
  const [showTestBench, setShowTestBench] = useState<boolean>(true);
  const [simBarcode, setSimBarcode] = useState<string>('00668');
  const [simMemberId, setSimMemberId] = useState<string>('67301430001');
  const [simDirection, setSimDirection] = useState<'IN' | 'OUT'>('IN');
  const [simAlsoCountInOut, setSimAlsoCountInOut] = useState<boolean>(true);

  // Supabase Auth inline modal/panel states
  const [showSupaAuthForm, setShowSupaAuthForm] = useState<boolean>(false);
  const [supaEmail, setSupaEmail] = useState<string>(currentUser.email || '');
  const [supaPassword, setSupaPassword] = useState<string>('');
  const [isSupaAuthLoading, setIsSupaAuthLoading] = useState<boolean>(false);

  // Tab 2: Gate Control states
  const [confirmCommandModal, setConfirmCommandModal] = useState<{
    gateName: string;
    command: GateCommandType;
    title: string;
    description: string;
  } | null>(null);
  const [flapMode, setFlapMode] = useState<FlapChannelMode>('RFID card');
  const [flapDirection, setFlapDirection] = useState<FlapDirectionMode>('In/Out');

  // Tab 3: Logs & Reports filters + pagination (ใช้เขตเวลาประเทศไทย Asia/Bangkok)
  const [logStartDate, setLogStartDate] = useState<string>(() => {
    const d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  });
  const [logEndDate, setLogEndDate] = useState<string>(() =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })
  );
  const [logGateFilter, setLogGateFilter] = useState<string>('ALL');
  const [logEventTypeFilter, setLogEventTypeFilter] = useState<string>('ALL');
  const [logSearch, setLogSearch] = useState<string>('');
  const [logPage, setLogPage] = useState<number>(1);
  const [logRows, setLogRows] = useState<GateEventRecord[]>([]);
  const [logTotal, setLogTotal] = useState<number>(0);
  const [isLogsLoading, setIsLogsLoading] = useState<boolean>(false);
  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false);

  // Tab 4: Test Books & Test Members CRUD states
  const [testSubTab, setTestSubTab] = useState<'BOOKS' | 'MEMBERS'>('BOOKS');
  const [bookSearch, setBookSearch] = useState<string>('');
  const [bookForm, setBookForm] = useState<{
    barcode: string;
    title: string;
    is_borrowed: boolean;
    borrower_id: string;
  }>({
    barcode: '',
    title: '',
    is_borrowed: false,
    borrower_id: ''
  });
  const [editingBookBarcode, setEditingBookBarcode] = useState<string | null>(null);
  const [isBookSubmitting, setIsBookSubmitting] = useState<boolean>(false);

  const [memberSearch, setMemberSearch] = useState<string>('');
  const [memberForm, setMemberForm] = useState<{
    member_id: string;
    member_name: string;
    member_type: string;
    is_active: boolean;
    expire_date: string;
  }>({
    member_id: '',
    member_name: '',
    member_type: 'นักศึกษา ปวช.',
    is_active: true,
    expire_date: '2027-03-31'
  });
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [isMemberSubmitting, setIsMemberSubmitting] = useState<boolean>(false);

  const sgtDevice = useMemo(
    () => devices.find((d) => d.gate_name === 'SGT10001'),
    [devices]
  );
  const fgtDevice = useMemo(
    () => devices.find((d) => d.gate_name === 'FGT10001'),
    [devices]
  );

  // Sync flap selector defaults from FGT10001 flap_status
  useEffect(() => {
    const fs = fgtDevice?.flap_status;
    if (!fs) return;
    if (fs.mode === 'RFID card' || fs.mode === 'Alway open' || fs.mode === 'Alway close') {
      setFlapMode(fs.mode);
    }
    if (fs.direction === 'In/Out' || fs.direction === 'In only' || fs.direction === 'Out only') {
      setFlapDirection(fs.direction);
    }
  }, [fgtDevice?.flap_status]);

  const loadFilteredLogs = useCallback(async () => {
    setIsLogsLoading(true);
    try {
      const res = await libraryGateService.fetchFilteredEvents({
        startDate: logStartDate,
        endDate: logEndDate,
        gateName: logGateFilter,
        eventType: logEventTypeFilter,
        search: logSearch,
        page: logPage,
        pageSize: 20
      });
      setLogRows(res.rows);
      setLogTotal(res.total);
    } catch (err: any) {
      onShowToast(err?.message || 'ไม่สามารถโหลดประวัติการเข้า-ออกได้', 'error');
    } finally {
      setIsLogsLoading(false);
    }
  }, [logStartDate, logEndDate, logGateFilter, logEventTypeFilter, logSearch, logPage, onShowToast]);

  useEffect(() => {
    if (activeTab === 'LOGS') {
      loadFilteredLogs();
    }
  }, [activeTab, loadFilteredLogs]);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return testBooks;
    return testBooks.filter(
      (b) =>
        b.barcode.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        (b.borrower_id || '').toLowerCase().includes(q)
    );
  }, [testBooks, bookSearch]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return testMembers;
    return testMembers.filter(
      (m) =>
        m.member_id.toLowerCase().includes(q) ||
        m.member_name.toLowerCase().includes(q) ||
        m.member_type.toLowerCase().includes(q)
    );
  }, [testMembers, memberSearch]);

  const handleDispatchCommand = async (
    gateName: string,
    command: GateCommandType,
    payload?: Record<string, unknown>,
    successMsg?: string
  ) => {
    if (!canControlGate) {
      onShowToast('สิทธิ์ไม่เพียงพอ: เฉพาะ Role Admin หรือ Librarian เท่านั้น', 'error');
      return;
    }
    try {
      await sendCommand(gateName, command, payload);
      onShowToast(successMsg || `ส่งคำสั่ง ${command} ไปยัง ${gateName} สำเร็จ`, 'success');
    } catch (err: any) {
      onShowToast(err?.message || `ส่งคำสั่ง ${command} ไม่สำเร็จ`, 'error');
    }
  };

  const handleSimulate = async (
    params: {
      action: 'COUNT_IN' | 'COUNT_OUT' | 'SCAN_BOOK' | 'SCAN_MEMBER' | 'HEARTBEAT';
      gate_name?: string;
      barcode?: string;
      member_id?: string;
      direction?: 'IN' | 'OUT';
      alsoCountInOut?: boolean;
    },
    successMsg: string
  ) => {
    if (!canControlGate) {
      onShowToast('สิทธิ์ไม่เพียงพอ: เฉพาะ Role Admin หรือ Librarian เท่านั้น', 'error');
      return;
    }
    try {
      const result = await simulateGateEvent(params);
      if (params.action === 'SCAN_BOOK') {
        onShowToast(
          result.allowed
            ? `PASS: หนังสือรหัส ${params.barcode} ยืมแล้ว ผ่านเสาได้ปกติ`
            : `ALARM: หนังสือรหัส ${params.barcode} ยังไม่ได้ทำรายการยืม!`,
          result.allowed ? 'success' : 'error'
        );
      } else if (params.action === 'SCAN_MEMBER') {
        onShowToast(
          result.allowed
            ? `MEMBER_ALLOW: อนุญาตสมาชิก ${params.member_id} ผ่านประตู (${params.direction || 'IN'})`
            : `MEMBER_DENY: ปฏิเสธการผ่านประตูของบัตร ${params.member_id}`,
          result.allowed ? 'success' : 'error'
        );
      } else {
        onShowToast(successMsg, 'success');
      }
    } catch (err: any) {
      onShowToast(err?.message || 'จำลองเหตุการณ์ไม่สำเร็จ', 'error');
    }
  };

  const handleExportLogsCsv = async () => {
    setIsExportingCsv(true);
    try {
      const exportData = await libraryGateService.fetchFilteredEvents({
        startDate: logStartDate,
        endDate: logEndDate,
        gateName: logGateFilter,
        eventType: logEventTypeFilter,
        search: logSearch,
        page: 1,
        pageSize: 500
      });

      const headers = [
        'วัน-เวลา',
        'อุปกรณ์ (Gate)',
        'ประเภทอุปกรณ์',
        'ประเภทเหตุการณ์',
        'รหัสบาร์โค้ด/บัตรสมาชิก',
        'ชื่อหนังสือ / รายละเอียดสมาชิก',
        'ข้อมูลเพิ่มเติม (JSON)'
      ];

      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
      // ใช้ ="00667" สำหรับคอลัมน์บาร์โค้ดเพื่อให้ Excel เปิดแล้วไม่ตัดเลข 0 นำหน้า
      const preserveExcelBarcode = (code: string) =>
        code ? `="${code.replace(/"/g, '""')}"` : '""';

      const csvLines = [
        headers.map(escapeCsv).join(','),
        ...exportData.rows.map((ev) =>
          [
            escapeCsv(formatThaiDateTime(ev.created_at)),
            escapeCsv(ev.gate_name),
            escapeCsv(String(ev.device_type)),
            escapeCsv(getEventTypeMeta(ev.event_type).label),
            preserveExcelBarcode(ev.barcode_or_card),
            escapeCsv(ev.item_title || '-'),
            escapeCsv(ev.detail ? JSON.stringify(ev.detail) : '{}')
          ].join(',')
        )
      ];

      // UTF-8 with BOM (\uFEFF) เพื่อเปิดภาษาไทยใน Excel ได้ถูกต้องไม่เพี้ยน
      const csvBlob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
        type: 'text/csv;charset=utf-8;'
      });
      const url = URL.createObjectURL(csvBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trct-library-gate-logs-${logStartDate}_to_${logEndDate}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onShowToast(`ส่งออกประวัติ ${exportData.rows.length} รายการเป็นไฟล์ Excel CSV เรียบร้อย`, 'success');
    } catch (err: any) {
      onShowToast(err?.message || 'ส่งออกไฟล์ CSV ไม่สำเร็จ', 'error');
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canControlGate) {
      onShowToast('สิทธิ์ไม่เพียงพอ: เฉพาะ Admin หรือ Librarian เท่านั้น', 'error');
      return;
    }
    setIsBookSubmitting(true);
    try {
      const saved = await libraryGateService.upsertTestBook({
        barcode: bookForm.barcode,
        title: bookForm.title,
        is_borrowed: bookForm.is_borrowed,
        borrower_id: bookForm.borrower_id || null
      });
      setTestBooks((prev) => [saved, ...prev.filter((b) => b.barcode !== saved.barcode)]);
      setBookForm({ barcode: '', title: '', is_borrowed: false, borrower_id: '' });
      setEditingBookBarcode(null);
      onShowToast(`บันทึกหนังสือรหัส "${saved.barcode}" สำเร็จ (รักษาเลข 0 นำหน้าครบถ้วน)`, 'success');
    } catch (err: any) {
      onShowToast(err?.message || 'บันทึกข้อมูลหนังสือจำลองไม่สำเร็จ', 'error');
    } finally {
      setIsBookSubmitting(false);
    }
  };

  const handleToggleBook = async (book: TestBookRecord) => {
    if (!canControlGate) {
      onShowToast('สิทธิ์ไม่เพียงพอ: เฉพาะ Admin หรือ Librarian เท่านั้น', 'error');
      return;
    }
    try {
      const updated = await libraryGateService.toggleTestBookBorrowed(book.barcode, !book.is_borrowed);
      setTestBooks((prev) => prev.map((b) => (b.barcode === updated.barcode ? updated : b)));
      onShowToast(
        `สลับสถานะหนังสือ ${updated.barcode} เป็น "${updated.is_borrowed ? 'ยืมแล้ว (ผ่านเสาได้)' : 'ยังไม่ยืม (เสาจะร้องเตือน)'}" แล้ว`,
        'success'
      );
    } catch (err: any) {
      onShowToast(err?.message || 'สลับสถานะไม่สำเร็จ', 'error');
    }
  };

  const handleDeleteBook = async (barcode: string) => {
    if (!canControlGate) return;
    try {
      await libraryGateService.deleteTestBook(barcode);
      setTestBooks((prev) => prev.filter((b) => b.barcode !== barcode));
      onShowToast(`ลบข้อมูลหนังสือ ${barcode} ออกจากตารางทดสอบแล้ว`, 'success');
    } catch (err: any) {
      onShowToast(err?.message || 'ลบข้อมูลหนังสือไม่สำเร็จ', 'error');
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canControlGate) {
      onShowToast('สิทธิ์ไม่เพียงพอ: เฉพาะ Admin หรือ Librarian เท่านั้น', 'error');
      return;
    }
    setIsMemberSubmitting(true);
    try {
      const saved = await libraryGateService.upsertTestMember(memberForm);
      setTestMembers((prev) => [saved, ...prev.filter((m) => m.member_id !== saved.member_id)]);
      setMemberForm({
        member_id: '',
        member_name: '',
        member_type: 'นักศึกษา ปวช.',
        is_active: true,
        expire_date: '2027-03-31'
      });
      setEditingMemberId(null);
      onShowToast(`บันทึกสมาชิกจำลอง "${saved.member_id}" สำเร็จ`, 'success');
    } catch (err: any) {
      onShowToast(err?.message || 'บันทึกสมาชิกจำลองไม่สำเร็จ', 'error');
    } finally {
      setIsMemberSubmitting(false);
    }
  };

  const handleToggleMember = async (member: TestMemberRecord) => {
    if (!canControlGate) {
      onShowToast('สิทธิ์ไม่เพียงพอ: เฉพาะ Admin หรือ Librarian เท่านั้น', 'error');
      return;
    }
    try {
      const updated = await libraryGateService.toggleTestMemberActive(
        member.member_id,
        !member.is_active
      );
      setTestMembers((prev) =>
        prev.map((m) => (m.member_id === updated.member_id ? updated : m))
      );
      onShowToast(
        `${updated.is_active ? 'เปิดสิทธิ์' : 'ระงับสิทธิ์'}บัตรสมาชิก ${updated.member_id} สำเร็จ`,
        'success'
      );
    } catch (err: any) {
      onShowToast(err?.message || 'สลับสิทธิ์บัตรไม่สำเร็จ', 'error');
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    if (!canControlGate) return;
    try {
      await libraryGateService.deleteTestMember(memberId);
      setTestMembers((prev) => prev.filter((m) => m.member_id !== memberId));
      onShowToast(`ลบสมาชิกจำลอง ${memberId} สำเร็จ`, 'success');
    } catch (err: any) {
      onShowToast(err?.message || 'ลบสมาชิกไม่สำเร็จ', 'error');
    }
  };

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSupaAuthLoading(true);
    try {
      await libraryGateService.signInSupabase(supaEmail.trim(), supaPassword);
      setSupaPassword('');
      setShowSupaAuthForm(false);
      await refreshAll(true);
      onShowToast('ยืนยันตัวตน Supabase Auth สำเร็จ พร้อมสั่งงานประตูห้องสมุด', 'success');
    } catch (err: any) {
      onShowToast(err?.message || 'เข้าสู่ระบบ Supabase Auth ไม่สำเร็จ', 'error');
    } finally {
      setIsSupaAuthLoading(false);
    }
  };

  const totalLogPages = Math.max(1, Math.ceil(logTotal / 20));
  const sgtHealth =
    !sgtDevice && authExpired
      ? { online: false, staleSeconds: null, reason: 'รอยืนยันตัวตนเข้าสู่ระบบใหม่เพื่อโหลดสถานะอุปกรณ์' }
      : isDeviceStale(sgtDevice);
  const fgtHealth =
    !fgtDevice && authExpired
      ? { online: false, staleSeconds: null, reason: 'รอยืนยันตัวตนเข้าสู่ระบบใหม่เพื่อโหลดสถานะอุปกรณ์' }
      : isDeviceStale(fgtDevice);

  const tabs: Array<{ id: LibraryGateTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'OVERVIEW', label: '1. แดชบอร์ดภาพรวม (Real-time)', icon: Activity },
    { id: 'CONTROL', label: '2. ควบคุมประตูและอุปกรณ์', icon: Sliders },
    { id: 'LOGS', label: '3. ประวัติการเข้า-ออกและรายงาน', icon: Search },
    { id: 'TEST_DATA', label: '4. ข้อมูลหนังสือ & สมาชิกจำลอง', icon: BookOpen },
    { id: 'SETTINGS', label: '5. ตั้งค่าการเชื่อมต่อ (SLiMS)', icon: Settings }
  ];

  return (
    <div className="space-y-5 font-sans">
      {/* Live ALARM / MEMBER_DENY Alert Banner */}
      {activeAlert && (
        <LiveGateAlertBanner
          event={activeAlert.event}
          canMute={canControlGate}
          isSubmitting={isCommandSubmitting}
          onMuteNow={(gateName) =>
            handleDispatchCommand(
              gateName,
              'MUTE',
              { source: 'LIVE_ALERT_BANNER', event_id: activeAlert.event.id },
              `ส่งคำสั่งปิดเสียงเตือน (MUTE) ไปยัง ${gateName} แล้ว`
            )
          }
          onDismiss={dismissAlert}
        />
      )}

      {/* Optional Supabase Auth Session Bar (Shown only when user isn't signed into Supabase Auth yet — helpful if RLS restricts anon writes) */}
      {supabaseConfigured && !supabaseUser && canControlGate && (
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 text-[#0F2C59] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                เชื่อมต่อฐานข้อมูล Supabase โดยตรงพร้อมใช้งาน (รองรับสั่งงาน SGT10001 / FGT10001)
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                หากตาราง <code className="font-mono">gate_commands</code> หรือ <code className="font-mono">test_books</code> เปิดใช้ RLS เฉพาะผู้ใช้ที่ล็อกอิน (Authenticated) สามารถกดยืนยันตัวตน Supabase Auth เพิ่มเติมได้ที่นี่
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowSupaAuthForm((v) => !v)}
            className="px-4 py-2 rounded-lg bg-[#0F2C59] text-white text-xs font-bold hover:bg-[#8B1E1E] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showSupaAuthForm ? 'ซ่อนฟอร์ม' : 'ล็อกอิน Supabase Auth (ถ้าจำเป็น)'}
          </button>
        </div>
      )}

      {showSupaAuthForm && supabaseConfigured && !supabaseUser && (
        <form
          onSubmit={handleSupabaseLogin}
          className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              อีเมล Supabase Auth
            </label>
            <input
              type="email"
              required
              value={supaEmail}
              onChange={(e) => setSupaEmail(e.target.value)}
              placeholder="librarian@trct.ac.th"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">รหัสผ่าน</label>
            <input
              type="password"
              required
              value={supaPassword}
              onChange={(e) => setSupaPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={isSupaAuthLoading}
            className="px-4 py-2 rounded-lg bg-[#8B1E1E] hover:bg-[#701616] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
          >
            {isSupaAuthLoading ? 'กำลังตรวจสอบ...' : 'ยืนยันสิทธิ์ Supabase Auth'}
          </button>
        </form>
      )}

      {/* Sub-Navigation Bar (5 Clear Tabs) + Connection Status */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F2C59] text-white'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-300' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 text-xs text-slate-600 shrink-0">
          <span className="flex items-center gap-1.5 font-medium">
            <Radio
              className={`w-3.5 h-3.5 ${
                realtimeConnected ? 'text-emerald-600' : 'text-amber-600'
              }`}
            />
            {!supabaseConfigured
              ? 'รอตั้งค่า Supabase Env'
              : connectionMode === 'SUPABASE_REALTIME' && realtimeConnected
              ? 'Supabase Realtime เชื่อมต่อแล้ว'
              : 'ซิงก์ Supabase สด (Polling 8 วินาที)'}
          </span>
          <button
            type="button"
            onClick={() => refreshAll(false)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
        </div>
      </div>

      {/* Error Message Banner if any */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-3">
          <span>{errorMessage}</span>
          <div className="flex items-center gap-2 shrink-0">
            {authExpired && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('trct:session-expired'))}
                className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-slate-800 text-white font-bold cursor-pointer"
              >
                เข้าสู่ระบบใหม่อีกครั้ง
              </button>
            )}
            <button
              type="button"
              onClick={() => refreshAll(false)}
              className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold cursor-pointer"
            >
              ลองใหม่อีกครั้ง
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 1: แดชบอร์ดภาพรวมห้องสมุด (Real-time Overview)
         =================================================================== */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-5">
          {/* Today Summary KPI Cards (from gate_today_summary) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">
                จำนวนผู้เข้าห้องสมุดวันนี้ (IN)
              </div>
              <div className="text-2xl font-bold text-[#0F2C59] tabular-nums mt-1">
                {summaryTotals.inCount.toLocaleString()} <span className="text-sm font-medium text-slate-500">ครั้ง</span>
              </div>
              <div className="text-xs text-slate-600 mt-1.5 tabular-nums">
                ผู้ออก {summaryTotals.outCount.toLocaleString()} ครั้ง · ประมาณการอยู่ภายใน{' '}
                <strong className="text-emerald-700">{summaryTotals.estimatedInside.toLocaleString()} คน</strong>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">
                แจ้งเตือนหนังสือยังไม่ยืมวันนี้ (ALARM)
              </div>
              <div
                className={`text-2xl font-bold tabular-nums mt-1 ${
                  summaryTotals.alarmCount > 0 ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {summaryTotals.alarmCount.toLocaleString()} <span className="text-sm font-medium text-slate-500">ครั้ง</span>
              </div>
              <div className="text-xs text-slate-600 mt-1.5 tabular-nums">
                หนังสือผ่านเสาปกติ (PASS):{' '}
                <strong className="text-emerald-700">{summaryTotals.passCount.toLocaleString()} เล่ม</strong>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">
                สแกนบัตรประตูบานกั้น (FGT10001)
              </div>
              <div className="text-2xl font-bold text-teal-700 tabular-nums mt-1">
                {summaryTotals.memberAllowCount.toLocaleString()}{' '}
                <span className="text-sm font-medium text-slate-500">อนุญาต</span>
              </div>
              <div className="text-xs text-slate-600 mt-1.5 tabular-nums">
                ปฏิเสธการผ่าน (DENY):{' '}
                <strong className={summaryTotals.memberDenyCount > 0 ? 'text-amber-700' : 'text-slate-700'}>
                  {summaryTotals.memberDenyCount.toLocaleString()} ครั้ง
                </strong>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs font-semibold text-slate-500">
                สถานะเสา RFID & ประตูบานกั้น
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-800">SGT10001</span>
                  <span className={`font-semibold ${sgtHealth.online ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {sgtHealth.online ? 'ออนไลน์ปกติ' : 'ออฟไลน์ / ขาดสัญญาณ'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-800">FGT10001</span>
                  <span className={`font-semibold ${fgtHealth.online ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {fgtHealth.online ? 'ออนไลน์ปกติ' : 'ออฟไลน์ / ขาดสัญญาณ'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Gate & People Counter Test Bench (Admin / Librarian Only) */}
          {canControlGate && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Play className="w-4 h-4 text-[#8B1E1E]" />
                    แผงทดสอบระบบนับจำนวนคนเข้า-ออก และสแกนประตู (โหมดทดสอบก่อนเชื่อมฮาร์ดแวร์จริง)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    กดทดสอบเพื่อบันทึกลงตาราง <code className="font-mono">gate_events</code> จริง และอัปเดตตัวเลขสรุปวันนี้ + กราฟทันที
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTestBench((v) => !v)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer self-start sm:self-auto"
                >
                  {showTestBench ? 'ซ่อนแผงทดสอบ' : 'เปิดแผงทดสอบ'}
                </button>
              </div>

              {showTestBench && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
                  {/* 1. ทดสอบนับจำนวนคนเข้า-ออก (SGT10001 IR Counter) */}
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-3">
                    <div className="text-xs font-bold text-[#0F2C59]">
                      1) ทดสอบนับคนเข้า-ออกห้องสมุด (IR Counter)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isCommandSubmitting}
                        onClick={() =>
                          handleSimulate(
                            { action: 'COUNT_IN', gate_name: 'SGT10001' },
                            'บันทึกผู้เข้าห้องสมุด (+1 IN) เรียบร้อยแล้ว'
                          )
                        }
                        className="px-3 py-2.5 rounded-lg bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <ArrowDownLeft className="w-4 h-4 text-emerald-300" />
                        +1 คนเดินเข้า (IN)
                      </button>
                      <button
                        type="button"
                        disabled={isCommandSubmitting}
                        onClick={() =>
                          handleSimulate(
                            { action: 'COUNT_OUT', gate_name: 'SGT10001' },
                            'บันทึกผู้ออกจากห้องสมุด (+1 OUT) เรียบร้อยแล้ว'
                          )
                        }
                        className="px-3 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <ArrowUpRight className="w-4 h-4 text-amber-300" />
                        +1 คนเดินออก (OUT)
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={isCommandSubmitting}
                      onClick={() =>
                        handleSimulate(
                          { action: 'HEARTBEAT' },
                          'อัปเดตสัญญาณชีพ SGT10001 และ FGT10001 ออนไลน์แล้ว'
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                      ส่งสัญญาณชีพอุปกรณ์ออนไลน์ (Heartbeat)
                    </button>
                  </div>

                  {/* 2. ทดสอบสแกนหนังสือผ่านเสา RFID */}
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-[#8B1E1E]">
                      2) ทดสอบสแกนหนังสือผ่านเสา (SGT10001)
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={simBarcode}
                        onChange={(e) => setSimBarcode(e.target.value)}
                        list="trct-test-books-list"
                        placeholder="เช่น 00667 หรือ 00668"
                        className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                      />
                      <datalist id="trct-test-books-list">
                        {testBooks.map((b) => (
                          <option key={b.barcode} value={b.barcode}>
                            {b.title} ({b.is_borrowed ? 'ยืมแล้ว' : 'ยังไม่ยืม'})
                          </option>
                        ))}
                      </datalist>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {testBooks.slice(0, 3).map((b) => (
                        <button
                          key={b.barcode}
                          type="button"
                          onClick={() => setSimBarcode(b.barcode)}
                          className={`px-2 py-0.5 rounded border text-[11px] font-mono cursor-pointer ${
                            b.is_borrowed
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-rose-50 border-rose-200 text-rose-800'
                          }`}
                        >
                          {b.barcode} ({b.is_borrowed ? 'ยืมแล้ว' : 'ยังไม่ยืม'})
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={isCommandSubmitting || !simBarcode.trim()}
                      onClick={() =>
                        handleSimulate(
                          { action: 'SCAN_BOOK', barcode: simBarcode.trim() },
                          'ทดสอบสแกนหนังสือแล้ว'
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#8B1E1E] hover:bg-rose-900 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      จำลองนำหนังสือผ่านเสา RFID
                    </button>
                  </div>

                  {/* 3. ทดสอบสแกนบัตรสมาชิกประตูบานกั้น FGT10001 */}
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-teal-800">
                      3) ทดสอบสแกนบัตรสมาชิก Flap Gate (FGT10001)
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={simMemberId}
                        onChange={(e) => setSimMemberId(e.target.value)}
                        list="trct-test-members-list"
                        placeholder="เช่น 67301430001"
                        className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                      />
                      <select
                        value={simDirection}
                        onChange={(e) => setSimDirection(e.target.value as 'IN' | 'OUT')}
                        className="px-2 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      >
                        <option value="IN">เข้า (IN)</option>
                        <option value="OUT">ออก (OUT)</option>
                      </select>
                      <datalist id="trct-test-members-list">
                        {testMembers.map((m) => (
                          <option key={m.member_id} value={m.member_id}>
                            {m.member_name} ({m.is_active ? 'Active' : 'Inactive'})
                          </option>
                        ))}
                      </datalist>
                    </div>
                    <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={simAlsoCountInOut}
                        onChange={(e) => setSimAlsoCountInOut(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>เมื่ออนุญาตให้ผ่าน ให้นับยอดเข้า-ออก ({simDirection}) ร่วมด้วย</span>
                    </label>
                    <button
                      type="button"
                      disabled={isCommandSubmitting || !simMemberId.trim()}
                      onClick={() =>
                        handleSimulate(
                          {
                            action: 'SCAN_MEMBER',
                            member_id: simMemberId.trim(),
                            direction: simDirection,
                            alsoCountInOut: simAlsoCountInOut
                          },
                          'ทดสอบสแกนบัตรสมาชิกแล้ว'
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      จำลองสแกนบัตรผ่านประตูบานกั้น
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Hourly Today & 7-Day Charts */}
          <LibraryGateTrafficCharts events7Days={events7Days} isLoading={isLoading} />

          {/* Real-time Event Feed (20-30 latest) */}
          <LibraryGateRealtimeFeed events={recentEvents} isLoading={isLoading} />
        </div>
      )}

      {/* ===================================================================
          TAB 2: ควบคุมประตูและอุปกรณ์ (Gate Control & Hardware Monitor)
         =================================================================== */}
      {activeTab === 'CONTROL' && (
        <div className="space-y-5">
          {!canControlGate && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3 text-xs text-slate-700">
              <Lock className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                คุณกำลังดูข้อมูลในสิทธิ์อ่านอย่างเดียว (Read-Only) — ปุ่มสั่งงานควบคุมประตูจำกัดสิทธิ์เฉพาะ Role{' '}
                <strong>Admin</strong> และ <strong>Librarian</strong> เท่านั้น
              </span>
            </div>
          )}

          {/* Hardware Device Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* SGT10001 Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-mono font-bold text-[#8B1E1E]">
                    SGT10001 · SECURITY_GATE
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">
                    เสาตรวจจับหนังสือ RFID (Security Gate)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {sgtDevice?.location || 'ประตูทางเข้า-ออก อาคารห้องสมุด ชั้น 1'}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md border text-xs font-bold flex items-center gap-1.5 shrink-0 ${
                    sgtHealth.online
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {sgtHealth.online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                  {sgtHealth.online ? 'Online' : 'Offline'}
                </span>
              </div>

              {!sgtHealth.online && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>แจ้งเตือนการเชื่อมต่อ: {sgtHealth.reason}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <div className="text-slate-500 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5" /> อุณหภูมิ CPU
                  </div>
                  <div className="text-base font-bold text-slate-900 tabular-nums mt-1">
                    {sgtDevice?.cpu_temp !== null && sgtDevice?.cpu_temp !== undefined
                      ? `${sgtDevice.cpu_temp.toFixed(1)} °C`
                      : '-'}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <div className="text-slate-500">อัปเดตล่าสุด (Last Seen)</div>
                  <div className="text-xs font-semibold text-slate-900 tabular-nums mt-1">
                    {formatThaiDateTime(sgtDevice?.last_seen_at)}
                  </div>
                </div>
              </div>

              {/* Readers & Arduinos Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-700">สถานะ RFID Readers</div>
                  {formatJsonListItems(sgtDevice?.readers).length === 0 ? (
                    <div className="text-slate-400">ไม่มีข้อมูล Reader</div>
                  ) : (
                    formatJsonListItems(sgtDevice?.readers).map((r, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded border border-slate-100"
                      >
                        <span className="truncate font-medium text-slate-800">{r.label}</span>
                        <span className="text-emerald-700 font-bold shrink-0 ml-2">{r.status}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="font-bold text-slate-700">สถานะ Arduinos / Sensors</div>
                  {formatJsonListItems(sgtDevice?.arduinos).length === 0 ? (
                    <div className="text-slate-400">ไม่มีข้อมูล Arduino</div>
                  ) : (
                    formatJsonListItems(sgtDevice?.arduinos).map((a, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded border border-slate-100"
                      >
                        <span className="truncate font-medium text-slate-800">{a.label}</span>
                        <span className="text-sky-700 font-bold shrink-0 ml-2">{a.status}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* SGT10001 Command Controls */}
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="text-xs font-bold text-slate-800">
                  แผงควบคุมเสา RFID (`SGT10001`)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={!canControlGate || isCommandSubmitting}
                    onClick={() =>
                      handleDispatchCommand(
                        'SGT10001',
                        'MUTE',
                        { source: 'GATE_CONTROL' },
                        'ส่งคำสั่งปิดเสียงเตือน (MUTE) แล้ว'
                      )
                    }
                    className="px-3 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    ปิดเสียงเตือน (MUTE)
                  </button>

                  <button
                    type="button"
                    disabled={!canControlGate || isCommandSubmitting}
                    onClick={() =>
                      handleDispatchCommand(
                        'SGT10001',
                        'ALARM',
                        { test: true },
                        'ส่งคำสั่งทดสอบเสียง Alarm แล้ว'
                      )
                    }
                    className="px-3 py-2.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    ทดสอบ Alarm
                  </button>

                  <button
                    type="button"
                    disabled={!canControlGate || isCommandSubmitting}
                    onClick={() =>
                      handleDispatchCommand(
                        'SGT10001',
                        'WARNING',
                        { test: true },
                        'ส่งคำสั่งเสียงเตือนเข้า-ออก (WARNING) แล้ว'
                      )
                    }
                    className="px-3 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    เสียงเตือนเข้า-ออก
                  </button>

                  <button
                    type="button"
                    disabled={!canControlGate || isCommandSubmitting}
                    onClick={() =>
                      handleDispatchCommand(
                        'SGT10001',
                        'READER_ON',
                        {},
                        'ส่งคำสั่งเปิด Reader (READER_ON) แล้ว'
                      )
                    }
                    className="px-3 py-2.5 rounded-lg bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    เปิด Reader
                  </button>

                  <button
                    type="button"
                    disabled={!canControlGate || isCommandSubmitting}
                    onClick={() =>
                      setConfirmCommandModal({
                        gateName: 'SGT10001',
                        command: 'READER_OFF',
                        title: 'ยืนยันการปิดเครื่องอ่าน RFID (READER_OFF)',
                        description:
                          'เมื่อปิด Reader เสาจะหยุดตรวจจับหนังสือที่ยังไม่ยืมชั่วคราว ต้องการดำเนินการต่อหรือไม่?'
                      })
                    }
                    className="px-3 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Power className="w-3.5 h-3.5" />
                    ปิด Reader
                  </button>

                  <button
                    type="button"
                    disabled={!canControlGate || isCommandSubmitting}
                    onClick={() =>
                      setConfirmCommandModal({
                        gateName: 'SGT10001',
                        command: 'READER_RESTART',
                        title: 'ยืนยันการรีสตาร์ท Reader (READER_RESTART)',
                        description:
                          'ระบบจะรีสตาร์ทโมดูลเสาตรวจจับ RFID SGT10001 ใช้เวลาประมาณ 10–15 วินาที ยืนยันหรือไม่?'
                      })
                    }
                    className="px-3 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    รีสตาร์ท Reader
                  </button>
                </div>
              </div>
            </div>

            {/* FGT10001 Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-mono font-bold text-[#0F2C59]">
                    FGT10001 · FLAP_GATE
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">
                    ประตูบานกั้นสแกนบัตรสมาชิก (Flap Gate)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {fgtDevice?.location || 'ช่องทางสแกนบัตรสมาชิกเข้าห้องสมุด'}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md border text-xs font-bold flex items-center gap-1.5 shrink-0 ${
                    fgtHealth.online
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {fgtHealth.online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                  {fgtHealth.online ? 'Online' : 'Offline'}
                </span>
              </div>

              {!fgtHealth.online && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>แจ้งเตือนการเชื่อมต่อ: {fgtHealth.reason}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <div className="text-slate-500 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5" /> อุณหภูมิ CPU
                  </div>
                  <div className="text-base font-bold text-slate-900 tabular-nums mt-1">
                    {fgtDevice?.cpu_temp !== null && fgtDevice?.cpu_temp !== undefined
                      ? `${fgtDevice.cpu_temp.toFixed(1)} °C`
                      : '-'}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                  <div className="text-slate-500">อัปเดตล่าสุด (Last Seen)</div>
                  <div className="text-xs font-semibold text-slate-900 tabular-nums mt-1">
                    {formatThaiDateTime(fgtDevice?.last_seen_at)}
                  </div>
                </div>
              </div>

              {/* flap_status JSONB view */}
              <div className="space-y-1.5 text-xs">
                <div className="font-bold text-slate-700">สถานะบานกั้นปัจจุบัน (flap_status)</div>
                <div className="grid grid-cols-2 gap-2">
                  {formatJsonListItems(fgtDevice?.flap_status).length === 0 ? (
                    <div className="col-span-2 text-slate-400">ไม่มีข้อมูลสถานะบานกั้น</div>
                  ) : (
                    formatJsonListItems(fgtDevice?.flap_status).map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded border border-slate-100"
                      >
                        <span className="text-slate-600">{item.label}</span>
                        <span className="font-mono font-bold text-[#0F2C59]">{item.detail}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Flap Mode Control Form */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="text-xs font-bold text-slate-800">
                  ตั้งค่าโหมดการทำงานประตูบานกั้น (`FLAP_MODE`)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      โหมดช่องทาง (Channel Mode)
                    </label>
                    <select
                      value={flapMode}
                      disabled={!canControlGate}
                      onChange={(e) => setFlapMode(e.target.value as FlapChannelMode)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                    >
                      <option value="RFID card">RFID card (สแกนบัตรสมาชิกปกติ)</option>
                      <option value="Alway open">Alway open (เปิดบานกั้นค้างตลอด)</option>
                      <option value="Alway close">Alway close (ล็อกปิดบานกั้นตลอด)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      ทิศทางเข้า-ออก (Direction)
                    </label>
                    <select
                      value={flapDirection}
                      disabled={!canControlGate}
                      onChange={(e) => setFlapDirection(e.target.value as FlapDirectionMode)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                    >
                      <option value="In/Out">In/Out (เข้าและออกได้ทั้งสองทาง)</option>
                      <option value="In only">In only (เข้าได้อย่างเดียว)</option>
                      <option value="Out only">Out only (ออกได้อย่างเดียว)</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canControlGate || isCommandSubmitting}
                  onClick={() =>
                    handleDispatchCommand(
                      'FGT10001',
                      'FLAP_MODE',
                      { mode: flapMode, direction: flapDirection },
                      `ส่งคำสั่งเปลี่ยนโหมดประตูเป็น "${flapMode}" (${flapDirection}) แล้ว`
                    )
                  }
                  className="w-full py-2.5 rounded-lg bg-[#0F2C59] hover:bg-[#8B1E1E] text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                >
                  บันทึกและส่งคำสั่งโหมดประตู (FLAP_MODE)
                </button>
              </div>
            </div>
          </div>

          {/* Inline Confirm Dialog for READER_OFF / READER_RESTART */}
          {confirmCommandModal && (
            <div
              role="dialog"
              aria-modal="true"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            >
              <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900">{confirmCommandModal.title}</h4>
                  <button
                    type="button"
                    onClick={() => setConfirmCommandModal(null)}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {confirmCommandModal.description}
                </p>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmCommandModal(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const target = confirmCommandModal;
                      setConfirmCommandModal(null);
                      await handleDispatchCommand(target.gateName, target.command, {
                        confirmed: true
                      });
                    }}
                    className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                  >
                    ยืนยันส่งคำสั่ง
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Command History Table (15 latest) */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ประวัติคำสั่งควบคุมอุปกรณ์ล่าสุด (gate_commands 15 รายการ)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  ติดตามสถานะ pending (รอทำงาน) / done (สำเร็จ) / error (ผิดพลาด) แบบ Real-time
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">เวลาที่สั่ง</th>
                    <th className="px-4 py-3 font-semibold">อุปกรณ์</th>
                    <th className="px-4 py-3 font-semibold">คำสั่ง (Command)</th>
                    <th className="px-4 py-3 font-semibold">พารามิเตอร์</th>
                    <th className="px-4 py-3 font-semibold">สถานะ</th>
                    <th className="px-4 py-3 font-semibold">ผลลัพธ์ / เวลาที่ทำงานเสร็จ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {commands.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        ยังไม่มีประวัติคำสั่งที่ส่งไปยังประตู
                      </td>
                    </tr>
                  ) : (
                    commands.slice(0, 15).map((cmd) => (
                      <tr key={cmd.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 tabular-nums text-slate-600 whitespace-nowrap">
                          {formatThaiDateTime(cmd.created_at)}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {cmd.gate_name}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-[#0F2C59] whitespace-nowrap">
                          {cmd.command}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                          {cmd.payload && Object.keys(cmd.payload).length > 0
                            ? JSON.stringify(cmd.payload)
                            : '-'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                              cmd.status === 'done'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : cmd.status === 'error'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {cmd.status === 'done'
                              ? 'สำเร็จ (done)'
                              : cmd.status === 'error'
                              ? 'ผิดพลาด (error)'
                              : 'รอทำงาน (pending)'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <div>{cmd.result || '-'}</div>
                          {cmd.executed_at && (
                            <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                              เสร็จเมื่อ: {formatThaiDateTime(cmd.executed_at)}
                            </div>
                          )}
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

      {/* ===================================================================
          TAB 3: ประวัติการเข้า-ออกและรายงาน (Logs & Reports)
         =================================================================== */}
      {activeTab === 'LOGS' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ค้นหาและส่งออกประวัติเหตุการณ์ประตูห้องสมุด (gate_events)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  รักษาเลข 0 นำหน้าเวลาค้นหาและส่งออกไฟล์ CSV/Excel (เช่น 00667)
                </p>
              </div>
              <button
                type="button"
                disabled={isExportingCsv}
                onClick={handleExportLogsCsv}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                {isExportingCsv ? 'กำลังสร้างไฟล์...' : 'ส่งออก Excel CSV (UTF-8 BOM)'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ตั้งแต่วันที่
                </label>
                <input
                  type="date"
                  value={logStartDate}
                  onChange={(e) => {
                    setLogStartDate(e.target.value);
                    setLogPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ถึงวันที่
                </label>
                <input
                  type="date"
                  value={logEndDate}
                  onChange={(e) => {
                    setLogEndDate(e.target.value);
                    setLogPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">อุปกรณ์</label>
                <select
                  value={logGateFilter}
                  onChange={(e) => {
                    setLogGateFilter(e.target.value);
                    setLogPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  <option value="ALL">อุปกรณ์ทั้งหมด</option>
                  <option value="SGT10001">SGT10001 (เสา RFID)</option>
                  <option value="FGT10001">FGT10001 (ประตูบานกั้น)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ประเภทเหตุการณ์
                </label>
                <select
                  value={logEventTypeFilter}
                  onChange={(e) => {
                    setLogEventTypeFilter(e.target.value);
                    setLogPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  <option value="ALL">เหตุการณ์ทั้งหมด</option>
                  <option value="IN">IN (เดินเข้า)</option>
                  <option value="OUT">OUT (เดินออก)</option>
                  <option value="PASS">PASS (หนังสือผ่านปกติ)</option>
                  <option value="ALARM">ALARM (แจ้งเตือนยังไม่ยืม)</option>
                  <option value="MEMBER_ALLOW">MEMBER_ALLOW (อนุญาตบัตร)</option>
                  <option value="MEMBER_DENY">MEMBER_DENY (ปฏิเสธบัตร)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ค้นหาบาร์โค้ด / รหัสสมาชิก / ชื่อเรื่อง
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => {
                      setLogSearch(e.target.value);
                      setLogPage(1);
                    }}
                    placeholder="เช่น 00667 หรือชื่อหนังสือ"
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Logs Data Table + Pagination */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">วัน-เวลา</th>
                    <th className="px-4 py-3 font-semibold">อุปกรณ์</th>
                    <th className="px-4 py-3 font-semibold">ประเภทเหตุการณ์</th>
                    <th className="px-4 py-3 font-semibold">บาร์โค้ด / รหัสบัตร</th>
                    <th className="px-4 py-3 font-semibold">รายการ / ชื่อหนังสือ / สมาชิก</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLogsLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        กำลังโหลดข้อมูลประวัติการเข้า-ออก...
                      </td>
                    </tr>
                  ) : logRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        ไม่พบข้อมูลที่ตรงกับเงื่อนไขการค้นหา
                      </td>
                    </tr>
                  ) : (
                    logRows.map((ev) => {
                      const meta = getEventTypeMeta(ev.event_type);
                      return (
                        <tr key={ev.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 tabular-nums text-slate-600 whitespace-nowrap">
                            {formatThaiDateTime(ev.created_at)}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                            {ev.gate_name}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-bold ${meta.badgeClass}`}
                            >
                              {renderEventTypeIcon(ev.event_type)}
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-[#0F2C59] tabular-nums whitespace-nowrap">
                            {ev.barcode_or_card || '-'}
                          </td>
                          <td className="px-4 py-3 text-slate-700">{ev.item_title || '-'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span className="tabular-nums">
                ทั้งหมด {logTotal.toLocaleString()} รายการ · หน้า {logPage} / {totalLogPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={logPage <= 1}
                  onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 font-semibold cursor-pointer"
                >
                  ก่อนหน้า
                </button>
                <button
                  type="button"
                  disabled={logPage >= totalLogPages}
                  onClick={() => setLogPage((p) => Math.min(totalLogPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 font-semibold cursor-pointer"
                >
                  ถัดไป
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 4: ข้อมูลหนังสือ & สมาชิกจำลอง (ช่วงทดสอบก่อนเชื่อม SLiMS จริง)
         =================================================================== */}
      {activeTab === 'TEST_DATA' && (
        <div className="space-y-4">
          {!canControlGate && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3 text-xs text-slate-700">
              <Lock className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                ตารางจำลองสำหรับทดสอบประตู (test_books & test_members) แก้ไขได้เฉพาะ Admin และ Librarian
              </span>
            </div>
          )}

          {/* Switcher between test_books and test_members */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTestSubTab('BOOKS')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 border cursor-pointer ${
                testSubTab === 'BOOKS'
                  ? 'bg-[#8B1E1E] text-white border-[#8B1E1E]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              หนังสือจำลอง (test_books · {testBooks.length})
            </button>
            <button
              type="button"
              onClick={() => setTestSubTab('MEMBERS')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 border cursor-pointer ${
                testSubTab === 'MEMBERS'
                  ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Users className="w-4 h-4" />
              สมาชิกจำลอง (test_members · {testMembers.length})
            </button>
          </div>

          {testSubTab === 'BOOKS' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Add / Edit Book Form */}
              <form
                onSubmit={handleSaveBook}
                className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-3"
              >
                <div className="text-sm font-bold text-slate-900 flex items-center justify-between">
                  <span>
                    {editingBookBarcode ? `แก้ไขหนังสือ ${editingBookBarcode}` : 'เพิ่มหนังสือทดสอบใหม่'}
                  </span>
                  {editingBookBarcode && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBookBarcode(null);
                        setBookForm({ barcode: '', title: '', is_borrowed: false, borrower_id: '' });
                      }}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      ยกเลิก
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    รหัสบาร์โค้ด (barcode · เก็บเป็น TEXT รักษาเลข 0 หน้า)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canControlGate || Boolean(editingBookBarcode)}
                    value={bookForm.barcode}
                    onChange={(e) => setBookForm((f) => ({ ...f, barcode: e.target.value }))}
                    placeholder="เช่น 00667"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ชื่อหนังสือ (title)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canControlGate}
                    value={bookForm.title}
                    onChange={(e) => setBookForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="ระบุชื่อหนังสือ"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    รหัสผู้ยืม (borrower_id · ถ้ามี)
                  </label>
                  <input
                    type="text"
                    disabled={!canControlGate}
                    value={bookForm.borrower_id}
                    onChange={(e) => setBookForm((f) => ({ ...f, borrower_id: e.target.value }))}
                    placeholder="เช่น 67301430001"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canControlGate}
                    checked={bookForm.is_borrowed}
                    onChange={(e) => setBookForm((f) => ({ ...f, is_borrowed: e.target.checked }))}
                    className="rounded border-slate-300"
                  />
                  <span>สถานะยืมแล้ว (is_borrowed = true)</span>
                </label>

                <button
                  type="submit"
                  disabled={!canControlGate || isBookSubmitting}
                  className="w-full py-2.5 rounded-lg bg-[#8B1E1E] hover:bg-[#701616] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {isBookSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูลหนังสือ'}
                </button>
              </form>

              {/* Books Table */}
              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      รายการหนังสือทดสอบเสา RFID (test_books)
                    </div>
                    <p className="text-xs text-slate-500">
                      กดปุ่มสลับสถานะได้ทันทีเพื่อทดสอบเดินผ่านเสา SGT10001
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={bookSearch}
                      onChange={(e) => setBookSearch(e.target.value)}
                      placeholder="ค้นหาบาร์โค้ด เช่น 00667..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 font-semibold">บาร์โค้ด</th>
                        <th className="px-4 py-3 font-semibold">ชื่อหนังสือ</th>
                        <th className="px-4 py-3 font-semibold">สถานะทดสอบ</th>
                        <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBooks.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                            ยังไม่มีรายการหนังสือจำลองใน test_books
                          </td>
                        </tr>
                      ) : (
                        filteredBooks.map((book) => (
                          <tr key={book.barcode} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono font-bold text-[#0F2C59] tabular-nums whitespace-nowrap">
                              {book.barcode}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900">{book.title}</div>
                              {book.borrower_id && (
                                <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                                  ผู้ยืม: {book.borrower_id}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <button
                                type="button"
                                disabled={!canControlGate}
                                onClick={() => handleToggleBook(book)}
                                className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                                  book.is_borrowed
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                }`}
                              >
                                {book.is_borrowed
                                  ? 'ยืมแล้ว (คลิกสลับเป็นยังไม่ยืม)'
                                  : 'ยังไม่ยืม (คลิกสลับเป็นยืมแล้ว)'}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                disabled={!canControlGate}
                                onClick={() => {
                                  setEditingBookBarcode(book.barcode);
                                  setBookForm({
                                    barcode: book.barcode,
                                    title: book.title,
                                    is_borrowed: book.is_borrowed,
                                    borrower_id: book.borrower_id || ''
                                  });
                                }}
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0F2C59] disabled:opacity-40 cursor-pointer"
                                title="แก้ไข"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={!canControlGate}
                                onClick={() => handleDeleteBook(book.barcode)}
                                className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                                title="ลบ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Add / Edit Member Form */}
              <form
                onSubmit={handleSaveMember}
                className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-3"
              >
                <div className="text-sm font-bold text-slate-900 flex items-center justify-between">
                  <span>
                    {editingMemberId ? `แก้ไขสมาชิก ${editingMemberId}` : 'เพิ่มสมาชิกทดสอบใหม่'}
                  </span>
                  {editingMemberId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMemberId(null);
                        setMemberForm({
                          member_id: '',
                          member_name: '',
                          member_type: 'นักศึกษา ปวช.',
                          is_active: true,
                          expire_date: '2027-03-31'
                        });
                      }}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      ยกเลิก
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    รหัสบัตรสมาชิก (member_id)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canControlGate || Boolean(editingMemberId)}
                    value={memberForm.member_id}
                    onChange={(e) => setMemberForm((f) => ({ ...f, member_id: e.target.value }))}
                    placeholder="เช่น 67301430001 หรือ 00991"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ชื่อ-นามสกุล (member_name)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canControlGate}
                    value={memberForm.member_name}
                    onChange={(e) => setMemberForm((f) => ({ ...f, member_name: e.target.value }))}
                    placeholder="ระบุชื่อสมาชิก"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ประเภทสมาชิก (member_type)
                  </label>
                  <select
                    disabled={!canControlGate}
                    value={memberForm.member_type}
                    onChange={(e) => setMemberForm((f) => ({ ...f, member_type: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="นักศึกษา ปวช.">นักศึกษา ปวช.</option>
                    <option value="นักศึกษา ปวส.">นักศึกษา ปวส.</option>
                    <option value="ครูและบุคลากร">ครูและบุคลากร</option>
                    <option value="สมาชิกบุคคลภายนอก">สมาชิกบุคคลภายนอก</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    วันหมดอายุบัตร (expire_date)
                  </label>
                  <input
                    type="date"
                    disabled={!canControlGate}
                    value={memberForm.expire_date}
                    onChange={(e) => setMemberForm((f) => ({ ...f, expire_date: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canControlGate}
                    checked={memberForm.is_active}
                    onChange={(e) => setMemberForm((f) => ({ ...f, is_active: e.target.checked }))}
                    className="rounded border-slate-300"
                  />
                  <span>เปิดใช้งานสิทธิ์ผ่านประตู (is_active = true)</span>
                </label>

                <button
                  type="submit"
                  disabled={!canControlGate || isMemberSubmitting}
                  className="w-full py-2.5 rounded-lg bg-[#0F2C59] hover:bg-[#8B1E1E] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {isMemberSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูลสมาชิก'}
                </button>
              </form>

              {/* Members Table */}
              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      รายชื่อสมาชิกทดสอบประตูบานกั้น Flap Gate (test_members)
                    </div>
                    <p className="text-xs text-slate-500">
                      คลิกปุ่มสลับสิทธิ์เพื่อทดสอบการผ่านประตู FGT10001 (อนุญาต/ปฏิเสธ)
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="ค้นหารหัสหรือชื่อสมาชิก..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 font-semibold">รหัสสมาชิก</th>
                        <th className="px-4 py-3 font-semibold">ชื่อ-นามสกุล / ประเภท</th>
                        <th className="px-4 py-3 font-semibold">วันหมดอายุ</th>
                        <th className="px-4 py-3 font-semibold">สิทธิ์ผ่านประตู</th>
                        <th className="px-4 py-3 font-semibold text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMembers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                            ยังไม่มีสมาชิกจำลองใน test_members
                          </td>
                        </tr>
                      ) : (
                        filteredMembers.map((m) => (
                          <tr key={m.member_id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono font-bold text-[#0F2C59] tabular-nums whitespace-nowrap">
                              {m.member_id}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-slate-900">{m.member_name}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">{m.member_type}</div>
                            </td>
                            <td className="px-4 py-3 tabular-nums text-slate-600 whitespace-nowrap">
                              {m.expire_date || '-'}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <button
                                type="button"
                                disabled={!canControlGate}
                                onClick={() => handleToggleMember(m)}
                                className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                                  m.is_active
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                    : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                }`}
                              >
                                {m.is_active ? 'เปิดสิทธิ์ (Active)' : 'ระงับสิทธิ์ (Inactive)'}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                disabled={!canControlGate}
                                onClick={() => {
                                  setEditingMemberId(m.member_id);
                                  setMemberForm({
                                    member_id: m.member_id,
                                    member_name: m.member_name,
                                    member_type: m.member_type,
                                    is_active: m.is_active,
                                    expire_date: m.expire_date || '2027-03-31'
                                  });
                                }}
                                className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#0F2C59] disabled:opacity-40 cursor-pointer"
                                title="แก้ไข"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={!canControlGate}
                                onClick={() => handleDeleteMember(m.member_id)}
                                className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                                title="ลบ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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
        </div>
      )}

      {/* ===================================================================
          TAB 5: ตั้งค่าการเชื่อมต่อระบบ (SLiMS & Server Readiness)
         =================================================================== */}
      {activeTab === 'SETTINGS' && (
        <div className="space-y-5">
          {/* Operating Mode & Connection Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#0F2C59]" />
                    สถานะโหมดการทำงานปัจจุบัน (SLiMS & Supabase)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    แสดงความพร้อมของระบบเชื่อมโยงฐานข้อมูลระหว่างช่วงทดสอบและระบบจริง
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md border text-xs font-bold shrink-0 ${
                    slimsMode === 'SLIMS_PRODUCTION'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-sky-50 text-sky-800 border-sky-200'
                  }`}
                >
                  {slimsMode === 'SLIMS_PRODUCTION'
                    ? 'โหมดเชื่อม SLiMS จริง'
                    : 'โหมดทดสอบ Supabase'}
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-600">การเชื่อมต่อ Supabase Frontend (Client SDK)</span>
                  <span className={`font-bold ${supabaseConfigured ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {supabaseConfigured ? 'Connected to Supabase (พร้อมใช้งาน)' : 'ยังไม่ได้ตั้งค่า ENV'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-600">สถานะการอัปเดตข้อมูลสด (Realtime / Polling)</span>
                  <span className={`font-bold ${realtimeConnected ? 'text-emerald-700' : 'text-sky-700'}`}>
                    {connectionMode === 'SUPABASE_REALTIME' && realtimeConnected
                      ? 'Supabase Realtime Active'
                      : 'Supabase Auto-Polling (8s)'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-600">การยืนยันตัวตน Supabase Auth</span>
                  <div className="flex items-center gap-2">
                    <span className={`font-bold ${supabaseUser ? 'text-emerald-700' : 'text-slate-600'}`}>
                      {supabaseUser ? supabaseUser.email || 'Authenticated' : 'ยังไม่ล็อกอิน Supabase Auth'}
                    </span>
                    {supabaseUser && (
                      <button
                        type="button"
                        onClick={() => libraryGateService.signOutSupabase().then(() => refreshAll(true))}
                        className="text-rose-700 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" /> ออก
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-600">สิทธิ์ควบคุมประตูใน MIS ปัจจุบัน</span>
                  <span className="font-bold text-[#0F2C59]">
                    {currentUser.role_code} ({canControlGate ? 'อนุญาตสั่งงาน' : 'อ่านอย่างเดียว'})
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-600">SLiMS Server URL เป้าหมาย</span>
                  <span className="font-mono font-semibold text-slate-800">{slimsBaseUrl}</span>
                </div>
                {supabaseUrl && (
                  <div className="flex items-center justify-between py-2 border-t border-slate-100">
                    <span className="text-slate-600">Supabase Project URL</span>
                    <span className="font-mono text-slate-700 truncate max-w-[260px]">
                      {supabaseUrl}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Hardware Controller Endpoint Reference */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Server className="w-4 h-4 text-[#8B1E1E]" />
                  รายการ Endpoint ที่อุปกรณ์ประตูห้องสมุดเรียกใช้
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  สำหรับตรวจสอบการเชื่อมต่อระหว่างเสา RFID / Flap Gate กับ SLiMS Server ของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </p>
              </div>

              <div className="space-y-3 text-xs">
                {[
                  {
                    method: 'GET',
                    path: '/gate/GetCheckoutStatus/{barcode}',
                    device: 'SGT10001 (RFID Security Gate)',
                    desc: 'ตรวจสอบสถานะการยืมหนังสือตามบาร์โค้ด (รักษาเลข 0 นำหน้า เช่น 00667) หากยังไม่ยืมจะส่งสัญญาณ ALARM'
                  },
                  {
                    method: 'POST',
                    path: '/gate/countInout/{direction}',
                    device: 'SGT10001 (IR Counter)',
                    desc: 'บันทึกจำนวนผู้เดินเข้า (IN) และเดินออก (OUT) ห้องสมุดลงตาราง gate_events'
                  },
                  {
                    method: 'GET',
                    path: '/flap/CHECK_MEMBER/{member_id}',
                    device: 'FGT10001 (Flap Gate)',
                    desc: 'ตรวจสอบสิทธิ์สมาชิกที่สแกนบัตรผ่านประตูบานกั้น (is_active และวันหมดอายุบัตร)'
                  },
                  {
                    method: 'POST',
                    path: '/flap/IN_OUT/{direction}/{member_id}',
                    device: 'FGT10001 (Flap Gate)',
                    desc: 'บันทึกเหตุการณ์ MEMBER_ALLOW หรือ MEMBER_DENY พร้อมรหัสสมาชิกหลังสแกนบัตร'
                  }
                ].map((ep) => (
                  <div
                    key={ep.path}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code className="font-mono font-bold text-[#0F2C59]">
                        {ep.method} {ep.path}
                      </code>
                      <span className="text-[11px] font-semibold text-[#8B1E1E]">{ep.device}</span>
                    </div>
                    <p className="text-slate-600">{ep.desc}</p>
                  </div>
                ))}
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <strong>ความพร้อมสำหรับการ Deploy บน Vercel:</strong> ส่วนหน้าเว็บเชื่อมต่อ Supabase โดยตรงด้วย{' '}
                  <code className="font-mono">@supabase/supabase-js</code> ผ่าน{' '}
                  <code className="font-mono">VITE_SUPABASE_URL</code> (หรือ <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>) และ{' '}
                  <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> โดยไม่ต้องพึ่งพา Express Server
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
