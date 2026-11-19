/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education (TRCT MIS)
 * Super Admin Backup & Recovery Center View
 * Restricted exclusively to SUPER_ADMIN role.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Database,
  HardDrive,
  Cloud,
  History,
  Download,
  RotateCcw,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileJson,
  FileSpreadsheet,
  Search,
  Save,
  Send,
  Copy,
  Check,
  Code2,
  Lock,
  X,
  FolderSync,
  CalendarClock
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

interface BackupRecoveryCenterViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
  onRefreshData?: () => void;
}

type BackupTriggerCategory =
  | 'AUTO_DAILY'
  | 'AUTO_WEEKLY'
  | 'AUTO_PRE_STD02'
  | 'MANUAL'
  | 'PRE_RESTORE_SAFETY';

interface BackupCategoryCounts {
  students_std02: number;
  personnel: number;
  library: number;
  inventory: number;
  planning_projects: number;
  usage_logs: number;
}

interface BackupSnapshotItem {
  id: string;
  file_name: string;
  created_at: string;
  file_size_bytes: number;
  file_size_formatted: string;
  trigger_type: BackupTriggerCategory;
  trigger_label: string;
  created_by: string;
  created_by_role: string;
  notes: string;
  sha256_checksum: string;
  total_records: number;
  category_counts: BackupCategoryCounts;
  drive_synced: boolean;
  drive_sync_message?: string;
  status: 'READY' | 'VERIFIED' | 'RESTORED';
}

interface BackupRestoreLogItem {
  id: string;
  snapshot_id: string;
  snapshot_file_name: string;
  restored_at: string;
  restored_by: string;
  reason: string;
  pre_restore_snapshot_id: string;
  restored_records: number;
  status: 'SUCCESS' | 'PARTIAL';
  summary: string;
}

interface BackupScheduleConfig {
  auto_daily_0200: boolean;
  auto_weekly: boolean;
  backup_before_std02_sync: boolean;
  google_drive_webhook_url: string;
  google_drive_folder_name: string;
  retention_limit: number;
  last_auto_backup_at: string | null;
  last_manual_backup_at: string | null;
  google_drive_sync_status: 'NOT_CONFIGURED' | 'CONNECTED' | 'SYNCED' | 'ERROR';
  last_drive_sync_at: string | null;
  last_drive_sync_message: string;
}

interface BackupOverviewData {
  health: {
    last_auto_backup_at: string | null;
    last_manual_backup_at: string | null;
    storage: {
      db_bytes: number;
      db_size_formatted: string;
      local_backup_bytes: number;
      local_backup_formatted: string;
      quota_bytes: number;
      quota_formatted: string;
      usage_percent: number;
      engine_label: string;
    };
    google_drive_sync_status: 'NOT_CONFIGURED' | 'CONNECTED' | 'SYNCED' | 'ERROR';
    last_drive_sync_at: string | null;
    last_drive_sync_message: string;
    google_drive_folder_name: string;
    restore_points_count: number;
    total_archive_size_formatted: string;
    total_live_records: number;
  };
  category_counts: BackupCategoryCounts;
  schedule_config: BackupScheduleConfig;
  snapshots: BackupSnapshotItem[];
  restore_logs: BackupRestoreLogItem[];
}

const EXPORT_CATEGORIES: Array<{
  key: keyof BackupCategoryCounts;
  title: string;
  subtitle: string;
}> = [
  {
    key: 'students_std02',
    title: 'ข้อมูลนักเรียน ศธ.02',
    subtitle: 'ทะเบียนนักเรียน เลขประจำตัว สาขาวิชา ระดับชั้น และสถานะผู้เรียน'
  },
  {
    key: 'personnel',
    title: 'ข้อมูลบุคลากร',
    subtitle: 'บัญชีผู้ใช้งาน ทำเนียบผู้บริหาร ครู เจ้าหน้าที่ และกลุ่มงาน'
  },
  {
    key: 'library',
    title: 'ข้อมูลห้องสมุด',
    subtitle: 'ทะเบียนหนังสือ สมาชิก และประวัติการยืม-คืนห้องสมุด'
  },
  {
    key: 'inventory',
    title: 'ข้อมูลพัสดุ',
    subtitle: 'ทะเบียนครุภัณฑ์ การยืม-คืนพัสดุ และรายการแจ้งซ่อม'
  },
  {
    key: 'planning_projects',
    title: 'ข้อมูลแผนงาน/โครงการ',
    subtitle: 'แผนยุทธศาสตร์ 5 ปี โครงการประจำปี และตัวชี้วัดประกันคุณภาพ QA'
  },
  {
    key: 'usage_logs',
    title: 'ประวัติการใช้งาน',
    subtitle: 'ประวัติการเข้าสู่ระบบ (Login Logs) บันทึกตรวจสอบ และแจ้งเตือนงาน'
  }
];

const SUPABASE_APPS_SCRIPT_CODE = `/**
 * ฟังก์ชันสำรองข้อมูลจาก Supabase ลง Google Drive อัตโนมัติ
 * (ตั้งค่า Triggers ให้รันอัตโนมัติทุกวันช่วงตี 2 - ตี 3)
 */
function autoBackupSupabaseToDrive() {
  const SUPABASE_URL = "ใส่_URL_ของ_SUPABASE_ที่นี่";
  const SUPABASE_KEY = "ใส่_ANON_OR_SERVICE_KEY_ที่นี่";
  const FOLDER_NAME = "TRCT_MIS_Auto_Backups";
  
  // รายชื่อตารางสำคัญที่ต้องการสำรองข้อมูล
  const tables = ["users", "students_std02", "library_books", "login_logs", "task_notifications"];
  
  // ค้นหาหรือสร้างโฟลเดอร์เก็บไฟล์สำรองใน Google Drive
  let folder;
  const folders = DriveApp.getFoldersByName(FOLDER_NAME);
  folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
  
  // สร้างไฟล์ Google Sheets ใหม่ตามวันที่ปัจจุบัน
  const dateStr = Utilities.formatDate(new Date(), "GMT+7", "yyyy-MM-dd_HHmm");
  const ss = SpreadsheetApp.create("Backup_TRCT_MIS_" + dateStr);
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  
  tables.forEach((tableName, index) => {
    try {
      const url = \`\${SUPABASE_URL}/rest/v1/\${tableName}?select=*\`;
      const options = {
        method: "get",
        headers: {
          "apikey": SUPABASE_KEY,
          "Authorization": "Bearer " + SUPABASE_KEY
        },
        muteHttpExceptions: true
      };
      
      const response = UrlFetchApp.fetch(url, options);
      if (response.getResponseCode() === 200) {
        const data = JSON.parse(response.getContentText());
        const sheet = index === 0 ? ss.getSheets()[0].setName(tableName) : ss.insertSheet(tableName);
        
        if (data.length > 0) {
          const headers = Object.keys(data[0]);
          sheet.appendRow(headers);
          const rows = data.map(item => headers.map(h => typeof item[h] === 'object' ? JSON.stringify(item[h]) : item[h]));
          sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
        }
      }
    } catch (e) {
      Logger.log("Error backing up table " + tableName + ": " + e.toString());
    }
  });
}`;

const WEBHOOK_RECEIVER_APPS_SCRIPT_CODE = `/**
 * Web App Endpoint (doPost) สำหรับรับไฟล์สำรองอัตโนมัติจากระบบ TRCT MIS
 * วิธีติดตั้ง: Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
 * แล้วนำ URL ที่ได้มาวางในช่อง Google Apps Script Webhook URL ด้านบน
 */
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents || "{}");
    const folderName = payload.folder_name || "TRCT_MIS_Auto_Backups";
    const folders = DriveApp.getFoldersByName(folderName);
    const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

    if (payload.action === "TEST_CONNECTION") {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, folder: folder.getName(), message: "Connected to Google Drive successfully" })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    const dateStr = Utilities.formatDate(new Date(), "GMT+7", "yyyy-MM-dd_HHmm");
    const fileName = payload.file_name || ("Backup_TRCT_MIS_" + dateStr + ".json");
    folder.createFile(fileName, JSON.stringify(payload, null, 2), MimeType.PLAIN_TEXT);

    if (payload.tables && typeof payload.tables === "object") {
      const ss = SpreadsheetApp.create("Backup_TRCT_MIS_" + dateStr);
      DriveApp.getFileById(ss.getId()).moveTo(folder);
      Object.keys(payload.tables).forEach((tableName, idx) => {
        const rowsData = payload.tables[tableName] || [];
        const sheet = idx === 0 ? ss.getSheets()[0].setName(tableName) : ss.insertSheet(tableName);
        if (Array.isArray(rowsData) && rowsData.length > 0) {
          const headers = Object.keys(rowsData[0]);
          sheet.appendRow(headers);
          const rows = rowsData.map(item =>
            headers.map(h => (typeof item[h] === "object" && item[h] !== null ? JSON.stringify(item[h]) : item[h] ?? ""))
          );
          sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
        }
      });
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, saved: fileName, folder: folder.getName() })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}`;

function formatThaiDateTime(iso: string | null | undefined): string {
  if (!iso) return 'ยังไม่มีบันทึก';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'ไม่ระบุเวลา';
  return d.toLocaleString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const BackupRecoveryCenterView: React.FC<BackupRecoveryCenterViewProps> = ({
  currentUser,
  onShowToast,
  onRefreshData
}) => {
  // All React Hooks strictly declared at the top of the component
  const [overview, setOverview] = useState<BackupOverviewData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual Snapshot controls
  const [snapshotNote, setSnapshotNote] = useState<string>('');
  const [syncDriveOnSnapshot, setSyncDriveOnSnapshot] = useState<boolean>(true);
  const [creatingSnapshot, setCreatingSnapshot] = useState<boolean>(false);

  // Export state
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  // History filtering & tabs
  const [historySubTab, setHistorySubTab] = useState<'snapshots' | 'restore_logs'>('snapshots');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [triggerFilter, setTriggerFilter] = useState<'ALL' | BackupTriggerCategory>('ALL');

  // Restore confirmation modal state
  const [restoreTarget, setRestoreTarget] = useState<BackupSnapshotItem | null>(null);
  const [adminConfirmCode, setAdminConfirmCode] = useState<string>('');
  const [restoreReason, setRestoreReason] = useState<string>(
    'กู้คืนข้อมูลกลับสู่สถานะที่ตรวจสอบแล้วโดยแอดมินหลัก'
  );
  const [restoring, setRestoring] = useState<boolean>(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  // Auto-backup schedule form state
  const [scheduleForm, setScheduleForm] = useState<BackupScheduleConfig>({
    auto_daily_0200: true,
    auto_weekly: true,
    backup_before_std02_sync: true,
    google_drive_webhook_url: '',
    google_drive_folder_name: 'TRCT_MIS_Auto_Backups',
    retention_limit: 30,
    last_auto_backup_at: null,
    last_manual_backup_at: null,
    google_drive_sync_status: 'NOT_CONFIGURED',
    last_drive_sync_at: null,
    last_drive_sync_message: ''
  });
  const [savingSchedule, setSavingSchedule] = useState<boolean>(false);
  const [testingWebhook, setTestingWebhook] = useState<boolean>(false);
  const [webhookFeedback, setWebhookFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Google Apps Script snippet viewer
  const [scriptTab, setScriptTab] = useState<'supabase_trigger' | 'webhook_receiver'>(
    'supabase_trigger'
  );
  const [copiedScript, setCopiedScript] = useState<boolean>(false);

  const isSuperAdmin = currentUser?.role_code === 'SUPER_ADMIN';

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) {
        onShowToast(msg, type);
      }
    },
    [onShowToast]
  );

  const fetchOverview = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/backup-recovery-center/overview', {
        credentials: 'include'
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลระบบสำรองและกู้คืนได้');
      }
      setOverview(json.data);
      if (json.data?.schedule_config) {
        setScheduleForm(json.data.schedule_config);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const filteredSnapshots = useMemo(() => {
    const list = overview?.snapshots || [];
    const q = searchTerm.trim().toLowerCase();
    return list.filter((item) => {
      const matchesTrigger = triggerFilter === 'ALL' || item.trigger_type === triggerFilter;
      const matchesSearch =
        !q ||
        item.file_name.toLowerCase().includes(q) ||
        item.created_by.toLowerCase().includes(q) ||
        item.trigger_label.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q);
      return matchesTrigger && matchesSearch;
    });
  }, [overview?.snapshots, searchTerm, triggerFilter]);

  const handleCreateSnapshotNow = async () => {
    if (!isSuperAdmin || creatingSnapshot) return;
    setCreatingSnapshot(true);
    try {
      const res = await fetch('/api/backup-recovery-center/snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          notes: snapshotNote.trim(),
          push_to_drive: syncDriveOnSnapshot && Boolean(scheduleForm.google_drive_webhook_url.trim())
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถสร้างจุดสำรองข้อมูลได้');
      }
      setSnapshotNote('');
      notify(json.message || 'สร้างจุดสำรองข้อมูลเรียบร้อยแล้ว', 'success');
      await fetchOverview();
    } catch (err: any) {
      notify(err?.message || 'การสร้างจุดสำรองข้อมูลล้มเหลว', 'error');
    } finally {
      setCreatingSnapshot(false);
    }
  };

  const triggerAuthenticatedDownload = async (url: string, fallbackName: string, key: string) => {
    if (downloadingKey) return;
    setDownloadingKey(key);
    try {
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || 'ดาวน์โหลดไฟล์ไม่สำเร็จ');
      }
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename = match?.[1] || fallbackName;
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      notify(`ดาวน์โหลดไฟล์ "${filename}" เรียบร้อยแล้ว`, 'success');
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดระหว่างดาวน์โหลดไฟล์', 'error');
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleConfirmRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreTarget || restoring) return;
    if (!adminConfirmCode.trim()) {
      setRestoreError('กรุณากรอกรหัสผ่านแอดมินหลัก หรือรหัสยืนยัน RESTORE-TRCT-ADMIN');
      return;
    }

    setRestoring(true);
    setRestoreError(null);
    try {
      const res = await fetch(
        `/api/backup-recovery-center/snapshots/${encodeURIComponent(restoreTarget.id)}/restore`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            super_admin_code: adminConfirmCode.trim(),
            reason: restoreReason.trim()
          })
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setRestoreError(json.error || 'การยืนยันตัวตนหรือการกู้คืนไม่สำเร็จ');
        return;
      }

      notify(json.message || 'กู้คืนข้อมูลจากจุดคืนค่าที่เลือกสำเร็จแล้ว', 'success');
      setRestoreTarget(null);
      setAdminConfirmCode('');
      await fetchOverview();
      if (onRefreshData) onRefreshData();
    } catch (err: any) {
      setRestoreError(err?.message || 'เชื่อมต่อเซิร์ฟเวอร์ล้มเหลว');
    } finally {
      setRestoring(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || savingSchedule) return;
    setSavingSchedule(true);
    try {
      const res = await fetch('/api/backup-recovery-center/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          auto_daily_0200: scheduleForm.auto_daily_0200,
          auto_weekly: scheduleForm.auto_weekly,
          backup_before_std02_sync: scheduleForm.backup_before_std02_sync,
          google_drive_webhook_url: scheduleForm.google_drive_webhook_url,
          google_drive_folder_name: scheduleForm.google_drive_folder_name,
          retention_limit: scheduleForm.retention_limit
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกตารางเวลาล้มเหลว');
      }
      notify(json.message || 'บันทึกการตั้งค่าตารางเวลาสำรองข้อมูลเรียบร้อยแล้ว', 'success');
      await fetchOverview();
    } catch (err: any) {
      notify(err?.message || 'เกิดข้อผิดพลาดในการบันทึกการตั้งค่า', 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleTestDriveWebhook = async () => {
    if (!isSuperAdmin || testingWebhook) return;
    setTestingWebhook(true);
    setWebhookFeedback(null);
    try {
      const res = await fetch('/api/backup-recovery-center/test-drive-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          google_drive_webhook_url: scheduleForm.google_drive_webhook_url,
          google_drive_folder_name: scheduleForm.google_drive_folder_name
        })
      });
      const json = await res.json();
      setWebhookFeedback({
        ok: Boolean(json.success),
        message: json.message || (json.success ? 'เชื่อมต่อสำเร็จ' : 'เชื่อมต่อไม่สำเร็จ')
      });
      notify(json.message || 'ทดสอบการเชื่อมต่อแล้ว', json.success ? 'success' : 'error');
      await fetchOverview();
    } catch (err: any) {
      const msg = err?.message || 'ไม่สามารถทดสอบเชื่อมต่อ Webhook ได้';
      setWebhookFeedback({ ok: false, message: msg });
      notify(msg, 'error');
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleCopyScript = async () => {
    const code =
      scriptTab === 'supabase_trigger'
        ? SUPABASE_APPS_SCRIPT_CODE
        : WEBHOOK_RECEIVER_APPS_SCRIPT_CODE;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedScript(true);
      notify('คัดลอกโค้ด Google Apps Script ลงคลิปบอร์ดแล้ว', 'success');
      setTimeout(() => setCopiedScript(false), 2200);
    } catch {
      notify('ไม่สามารถคัดลอกข้อความอัตโนมัติได้ กรุณาคัดลอกด้วยตนเอง', 'error');
    }
  };

  // Strict Super Admin Access Guard
  if (!isSuperAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-xl mx-auto my-8">
        <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          จำกัดสิทธิ์เฉพาะแอดมินหลัก (Super Admin)
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          เมนูระบบสำรองและกู้คืนข้อมูล (Backup & Recovery) สงวนสิทธิ์การเข้าถึง การดาวน์โหลดฐานข้อมูล และการกู้คืนระบบไว้สำหรับแอดมินหลักเท่านั้น
        </p>
      </div>
    );
  }

  const health = overview?.health;
  const counts = overview?.category_counts || {
    students_std02: 0,
    personnel: 0,
    library: 0,
    inventory: 0,
    planning_projects: 0,
    usage_logs: 0
  };

  const driveStatusMeta = (() => {
    const status = health?.google_drive_sync_status || 'NOT_CONFIGURED';
    if (status === 'SYNCED') {
      return { label: 'ซิงค์สำเร็จแล้ว', tone: 'text-emerald-700' };
    }
    if (status === 'CONNECTED') {
      return { label: 'พร้อมเชื่อมต่อ Webhook', tone: 'text-sky-700' };
    }
    if (status === 'ERROR') {
      return { label: 'การซิงค์ขัดข้อง', tone: 'text-rose-700' };
    }
    return { label: 'ยังไม่ตั้งค่า Webhook', tone: 'text-amber-700' };
  })();

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
              <span className="text-emerald-700 font-semibold">สิทธิ์เฉพาะแอดมินหลัก (Super Admin)</span>
              <span aria-hidden="true">·</span>
              <span>วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</span>
              <span aria-hidden="true">·</span>
              <span>ฐานข้อมูล {health?.storage.engine_label || 'PostgreSQL (Supabase)'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              ระบบสำรองและกู้คืนข้อมูล (Backup & Recovery)
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
              ศูนย์ควบคุมการสำรองฐานข้อมูลอัตโนมัติ การส่งออกไฟล์สำรองออฟไลน์แยกตามหมวดหมู่ การซิงค์สำเนาขึ้น Google Drive และการกู้คืนระบบย้อนหลังแบบยืนยันตัวตนแอดมินหลัก
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchOverview}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรชสถานะ</span>
            </button>

            <button
              type="button"
              onClick={handleCreateSnapshotNow}
              disabled={creatingSnapshot || loading}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Database className={`w-4 h-4 ${creatingSnapshot ? 'animate-pulse' : ''}`} />
              <span>
                {creatingSnapshot
                  ? 'กำลังสร้างจุดสำรอง...'
                  : 'สำรองข้อมูลเดี๋ยวนี้ (Create Snapshot Now)'}
              </span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* 1. Backup Health Status (4 KPI Cards) */}
      <section aria-label="สถานะการสำรองข้อมูล">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Last Auto Backup */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
              <span>เวลาที่สำรองข้อมูลอัตโนมัติล่าสุด</span>
              <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
            </div>
            <div className="mt-3">
              <div className="text-base sm:text-lg font-bold text-slate-900 font-mono tabular-nums">
                {loading ? 'กำลังโหลด...' : formatThaiDateTime(health?.last_auto_backup_at)}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
                <span className={scheduleForm.auto_daily_0200 ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                  {scheduleForm.auto_daily_0200 ? 'เปิดอัตโนมัติ 02.00 น.' : 'ปิดอัตโนมัติรายวัน'}
                </span>
                <span aria-hidden="true">·</span>
                <span>GMT+7</span>
              </div>
            </div>
          </div>

          {/* Card 2: Current Database Storage */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
              <span>พื้นที่จัดเก็บฐานข้อมูลปัจจุบัน</span>
              <HardDrive className="w-4 h-4 text-slate-700 shrink-0" />
            </div>
            <div className="mt-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-bold text-slate-900 font-mono tabular-nums">
                  {loading ? '...' : health?.storage.db_size_formatted || '0 KB'}
                </span>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  / {health?.storage.quota_formatted || '500 MB'} ({health?.storage.usage_percent ?? 0}%)
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${Math.max(3, Math.min(100, health?.storage.usage_percent || 3))}%` }}
                />
              </div>
              <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                ข้อมูลจริงในระบบ {(health?.total_live_records ?? 0).toLocaleString('th-TH')} รายการ
              </div>
            </div>
          </div>

          {/* Card 3: Google Drive Sync Status */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
              <span>สถานะการซิงค์ไปยัง Google Drive</span>
              <Cloud className="w-4 h-4 text-sky-700 shrink-0" />
            </div>
            <div className="mt-3">
              <div className={`text-base sm:text-lg font-bold ${driveStatusMeta.tone}`}>
                {loading ? 'กำลังตรวจสอบ...' : driveStatusMeta.label}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 truncate">
                โฟลเดอร์: <span className="font-mono text-slate-700">{health?.google_drive_folder_name || 'TRCT_MIS_Auto_Backups'}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                {health?.last_drive_sync_at
                  ? `ซิงค์ล่าสุด ${formatThaiDateTime(health.last_drive_sync_at)}`
                  : 'ตั้งค่า Webhook URL ด้านล่างเพื่อเริ่มซิงค์'}
              </div>
            </div>
          </div>

          {/* Card 4: Available Restore Points */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
              <span>จำนวนจุดคืนค่า (Restore Points)</span>
              <History className="w-4 h-4 text-slate-700 shrink-0" />
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {loading ? '...' : (health?.restore_points_count ?? 0).toLocaleString('th-TH')}
                </span>
                <span className="text-xs font-semibold text-emerald-700">จุดคืนค่าพร้อมใช้งาน</span>
              </div>
              <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                ขนาดไฟล์สำรองสะสม {health?.total_archive_size_formatted || '0 KB'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Manual Backup & Offline Export (.JSON / .CSV) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              สำรองข้อมูลทันทีและดาวน์โหลดออฟไลน์ (Manual Backup & Export)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              บันทึกจุดคืนค่าทั้งระบบทันที หรือดาวน์โหลดฐานข้อมูลเก็บไว้ในเครื่องคอมพิวเตอร์แยกตามหมวดหมู่เป็นไฟล์ .JSON และ .CSV
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                triggerAuthenticatedDownload(
                  '/api/backup-recovery-center/export?category=all&format=json',
                  'TRCT_MIS_Full_Database.json',
                  'all-json'
                )
              }
              disabled={Boolean(downloadingKey)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <FileJson className="w-4 h-4" />
              <span>
                {downloadingKey === 'all-json'
                  ? 'กำลังเตรียมไฟล์...'
                  : 'ดาวน์โหลดฐานข้อมูลทั้งหมด (.JSON)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                triggerAuthenticatedDownload(
                  '/api/backup-recovery-center/export?category=all&format=csv',
                  'TRCT_MIS_Full_Summary.csv',
                  'all-csv'
                )
              }
              disabled={Boolean(downloadingKey)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>
                {downloadingKey === 'all-csv'
                  ? 'กำลังเตรียมไฟล์...'
                  : 'ดาวน์โหลดสรุปรวม (.CSV)'}
              </span>
            </button>
          </div>
        </div>

        {/* Instant Snapshot Form Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="snapshot-note-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              หมายเหตุจุดสำรองข้อมูล (ไม่บังคับ)
            </label>
            <input
              id="snapshot-note-input"
              type="text"
              value={snapshotNote}
              onChange={(e) => setSnapshotNote(e.target.value)}
              placeholder="เช่น สำรองข้อมูลก่อนเปิดภาคเรียนที่ 1/2569 หรือก่อนอัปเดตทะเบียนนักเรียน"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 font-medium lg:mt-5 shrink-0 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={syncDriveOnSnapshot}
              onChange={(e) => setSyncDriveOnSnapshot(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>ส่งสำเนาไป Google Drive ด้วย (ถ้าตั้งค่า Webhook แล้ว)</span>
          </label>

          <button
            type="button"
            onClick={handleCreateSnapshotNow}
            disabled={creatingSnapshot}
            className="px-4 py-2.5 lg:mt-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Database className="w-4 h-4" />
            <span>{creatingSnapshot ? 'กำลังบันทึก...' : 'สร้าง Snapshot ทันที'}</span>
          </button>
        </div>

        {/* 6-Category Export List */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-700">
              ดาวน์โหลดไฟล์สำรองแยกตามหมวดหมู่ข้อมูล (6 หมวดหมู่หลัก)
            </h3>
            <span className="text-xs text-slate-500">
              รองรับภาษาไทย UTF-8 เปิดด้วย Microsoft Excel / Google Sheets ได้ทันที
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {EXPORT_CATEGORIES.map((cat) => {
              const recordCount = counts[cat.key] ?? 0;
              const jsonKey = `${cat.key}-json`;
              const csvKey = `${cat.key}-csv`;
              return (
                <div
                  key={cat.key}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">{cat.title}</h4>
                      <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 shrink-0">
                        {recordCount.toLocaleString('th-TH')} รายการ
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{cat.subtitle}</p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        triggerAuthenticatedDownload(
                          `/api/backup-recovery-center/export?category=${cat.key}&format=json`,
                          `TRCT_${cat.key}.json`,
                          jsonKey
                        )
                      }
                      disabled={Boolean(downloadingKey)}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <FileJson className="w-3.5 h-3.5 text-slate-600" />
                      <span>{downloadingKey === jsonKey ? 'กำลังโหลด...' : '.JSON'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerAuthenticatedDownload(
                          `/api/backup-recovery-center/export?category=${cat.key}&format=csv`,
                          `TRCT_${cat.key}.csv`,
                          csvKey
                        )
                      }
                      disabled={Boolean(downloadingKey)}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{downloadingKey === csvKey ? 'กำลังโหลด...' : '.CSV'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Backup History & One-Click Restore Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              ประวัติการสำรองข้อมูลและระบบกู้คืน (Backup History & One-Click Restore)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงรายการจุดคืนค่าย้อนหลังทั้งหมด พร้อมดาวน์โหลดและกู้คืนข้อมูลด้วยการยืนยันรหัสแอดมินหลัก
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setHistorySubTab('snapshots')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                historySubTab === 'snapshots'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              จุดสำรองข้อมูล ({overview?.snapshots.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setHistorySubTab('restore_logs')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                historySubTab === 'restore_logs'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ประวัติการกู้คืนระบบ ({overview?.restore_logs.length ?? 0})
            </button>
          </div>
        </div>

        {historySubTab === 'snapshots' ? (
          <>
            {/* Search & Filter Toolbar */}
            <div className="px-5 sm:px-6 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ค้นหาชื่อไฟล์สำรอง, ผู้ดำเนินการ หรือหมายเหตุ..."
                  className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                {(
                  [
                    { id: 'ALL', label: 'ทั้งหมด' },
                    { id: 'AUTO_DAILY', label: 'อัตโนมัติรายวัน' },
                    { id: 'MANUAL', label: 'กดสำรองเอง' },
                    { id: 'AUTO_PRE_STD02', label: 'ก่อนซิงค์ ศธ.02' }
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTriggerFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      triggerFilter === opt.id
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Snapshots Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-5">วันที่เวลา / ชื่อชุดสำรอง</th>
                    <th className="py-3 px-4 text-right">ขนาดไฟล์</th>
                    <th className="py-3 px-4">ประเภทการสำรอง</th>
                    <th className="py-3 px-4">ผู้ดำเนินการ</th>
                    <th className="py-3 px-4">สถานะ Google Drive</th>
                    <th className="py-3 px-5 text-right">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        กำลังโหลดประวัติจุดคืนค่า...
                      </td>
                    </tr>
                  ) : filteredSnapshots.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-500">
                        ไม่พบจุดสำรองข้อมูลตามเงื่อนไขที่ค้นหา
                      </td>
                    </tr>
                  ) : (
                    filteredSnapshots.map((snap) => {
                      const dlKey = `snap-${snap.id}`;
                      return (
                        <tr key={snap.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="font-mono font-semibold text-slate-900">
                              {formatThaiDateTime(snap.created_at)}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5 truncate max-w-xs">
                              {snap.file_name}
                            </div>
                            {snap.notes && (
                              <div className="text-[11px] text-slate-600 mt-0.5">{snap.notes}</div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                            <div className="font-semibold text-slate-900">
                              {snap.file_size_formatted}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {snap.total_records.toLocaleString('th-TH')} รายการ
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div
                              className={`font-semibold ${
                                snap.trigger_type === 'MANUAL'
                                  ? 'text-sky-700'
                                  : snap.trigger_type === 'AUTO_PRE_STD02'
                                  ? 'text-amber-700'
                                  : snap.trigger_type === 'PRE_RESTORE_SAFETY'
                                  ? 'text-rose-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {snap.trigger_label}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                              SHA-256: {snap.sha256_checksum.slice(0, 12)}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-slate-700 font-medium">
                            {snap.created_by}
                          </td>

                          <td className="py-3.5 px-4">
                            <div
                              className={`font-semibold ${
                                snap.drive_synced ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              {snap.drive_synced ? 'ซิงค์ Drive แล้ว' : 'เก็บในระบบหลัก'}
                            </div>
                            {snap.drive_sync_message && (
                              <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {snap.drive_sync_message}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  triggerAuthenticatedDownload(
                                    `/api/backup-recovery-center/snapshots/${encodeURIComponent(snap.id)}/download`,
                                    snap.file_name,
                                    dlKey
                                  )
                                }
                                disabled={Boolean(downloadingKey)}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                              >
                                <Download className="w-3.5 h-3.5 text-emerald-700" />
                                <span>{downloadingKey === dlKey ? 'กำลังโหลด...' : 'ดาวน์โหลดไฟล์นี้'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setRestoreTarget(snap);
                                  setAdminConfirmCode('');
                                  setRestoreError(null);
                                }}
                                className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>กู้คืนข้อมูลจากจุดนี้ (Restore)</span>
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
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-5">วันเวลาที่กู้คืน</th>
                  <th className="py-3 px-4">จุดคืนค่าที่เลือก</th>
                  <th className="py-3 px-4">ผู้ดำเนินการ</th>
                  <th className="py-3 px-4">รายละเอียดและเหตุผล</th>
                  <th className="py-3 px-5 text-right">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!overview?.restore_logs.length ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      ยังไม่มีประวัติการสั่งกู้คืนข้อมูลระบบ
                    </td>
                  </tr>
                ) : (
                  overview.restore_logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-mono tabular-nums text-slate-900 font-semibold">
                        {formatThaiDateTime(log.restored_at)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {log.snapshot_file_name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium">{log.restored_by}</td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-900 font-medium">{log.summary}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">เหตุผล: {log.reason}</div>
                      </td>
                      <td className="py-3.5 px-5 text-right font-semibold text-emerald-700">
                        สำเร็จ ({log.restored_records.toLocaleString('th-TH')} รายการ)
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4. Auto-Backup Schedule & Google Apps Script (Google Drive) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Schedule & Webhook Settings Form */}
        <form
          onSubmit={handleSaveSchedule}
          className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-5">
            <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ตั้งค่าตารางเวลาสำรองข้อมูลอัตโนมัติ (Auto-Backup Schedule)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  กำหนดรอบสำรองข้อมูลอัตโนมัติและเชื่อมต่อ Google Apps Script Webhook เพื่อส่งไฟล์ไปเก็บใน Google Drive
                </p>
              </div>
            </div>

            {/* 3 Schedule Options */}
            <div className="space-y-3">
              <label className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    สำรองข้อมูลอัตโนมัติรายวัน เวลา 02.00 น.
                  </span>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    สร้างจุดคืนค่าฐานข้อมูลทั้งหมดทุกวันเวลา 02.00 น. (GMT+7) ในช่วงที่มีผู้ใช้งานน้อยที่สุด
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={scheduleForm.auto_daily_0200}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({ ...prev, auto_daily_0200: e.target.checked }))
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    สำรองข้อมูลอัตโนมัติรายสัปดาห์ (วันอาทิตย์ เวลา 03.00 น.)
                  </span>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    เก็บชุดสำรองประจำสัปดาห์ไว้แยกต่างหากสำหรับการตรวจสอบย้อนหลังระยะยาว
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={scheduleForm.auto_weekly}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({ ...prev, auto_weekly: e.target.checked }))
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-4 p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-slate-900">
                    สำรองข้อมูลอัตโนมัติก่อนการซิงค์ข้อมูล ศธ.02 ทุกครั้ง
                  </span>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    สร้างจุดคืนค่า Pre-STD.02 Snapshot อัตโนมัติทันทีที่เจ้าหน้าที่สั่งดึงหรือส่งข้อมูลในเมนู STD02 Sync
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={scheduleForm.backup_before_std02_sync}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({
                      ...prev,
                      backup_before_std02_sync: e.target.checked
                    }))
                  }
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 shrink-0"
                />
              </label>
            </div>

            {/* Google Apps Script Webhook URL */}
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <FolderSync className="w-4 h-4 text-sky-700" />
                <span>การส่งไฟล์สำรองไปยัง Google Drive อัตโนมัติ (Google Apps Script Webhook)</span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="gas-webhook-url"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Webhook URL ของ Google Apps Script (Web App URL)
                </label>
                <input
                  id="gas-webhook-url"
                  type="url"
                  value={scheduleForm.google_drive_webhook_url}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({
                      ...prev,
                      google_drive_webhook_url: e.target.value
                    }))
                  }
                  placeholder="https://script.google.com/macros/s/AKfycbx.../exec"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="drive-folder-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    ชื่อโฟลเดอร์ปลายทางใน Google Drive
                  </label>
                  <input
                    id="drive-folder-name"
                    type="text"
                    value={scheduleForm.google_drive_folder_name}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({
                        ...prev,
                        google_drive_folder_name: e.target.value
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="retention-limit-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    จำนวนจุดคืนค่าที่เก็บไว้สูงสุด (รายการ)
                  </label>
                  <input
                    id="retention-limit-input"
                    type="number"
                    min={5}
                    max={365}
                    value={scheduleForm.retention_limit}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({
                        ...prev,
                        retention_limit: Number(e.target.value) || 30
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              {webhookFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                    webhookFeedback.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {webhookFeedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  )}
                  <span>{webhookFeedback.message}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleTestDriveWebhook}
              disabled={testingWebhook || !scheduleForm.google_drive_webhook_url.trim()}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 text-sky-700" />
              <span>{testingWebhook ? 'กำลังทดสอบส่ง...' : 'ทดสอบส่งไป Google Drive'}</span>
            </button>

            <button
              type="submit"
              disabled={savingSchedule}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingSchedule ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าตารางเวลา'}</span>
            </button>
          </div>
        </form>

        {/* Right: Ready-to-Use Google Apps Script Code Panel */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-slate-100 text-slate-700 shrink-0">
                  <Code2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    สคริปต์เชื่อมต่อ Google Apps Script → Google Drive
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    คัดลอกไปวางใน script.google.com เพื่อตั้ง Trigger รันตี 2–3 หรือเปิดเป็น Web App รับ Webhook
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyScript}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
              >
                {copiedScript ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>คัดลอกสคริปต์</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
              <button
                type="button"
                onClick={() => setScriptTab('supabase_trigger')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  scriptTab === 'supabase_trigger'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1. สคริปต์ดึง Supabase ลง Google Sheets (Trigger 02:00 น.)
              </button>
              <button
                type="button"
                onClick={() => setScriptTab('webhook_receiver')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  scriptTab === 'webhook_receiver'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2. สคริปต์รับ Webhook (doPost)
              </button>
            </div>

            <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-[340px] overflow-y-auto border border-slate-800">
              <code>
                {scriptTab === 'supabase_trigger'
                  ? SUPABASE_APPS_SCRIPT_CODE
                  : WEBHOOK_RECEIVER_APPS_SCRIPT_CODE}
              </code>
            </pre>
          </div>

          <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
            <div className="font-semibold text-slate-800">ขั้นตอนการติดตั้งบน Google Apps Script</div>
            <div>
              1. เปิด <span className="font-mono text-slate-800">script.google.com</span> สร้างโปรเจกต์ใหม่และวางโค้ดด้านบน
            </div>
            <div>
              2. กรณีใช้สคริปต์แบบ Trigger: ตั้งค่า Triggers → เลือกฟังก์ชัน <span className="font-mono">autoBackupSupabaseToDrive</span> → Time-driven → Day timer → 02:00–03:00 น.
            </div>
            <div>
              3. กรณีใช้ Webhook: กด Deploy → Web app → คัดลอก URL มาวางในช่อง Webhook URL ด้านซ้ายแล้วกดทดสอบ
            </div>
          </div>
        </div>
      </section>

      {/* Super Admin One-Click Restore Confirmation Modal */}
      {restoreTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-50 text-rose-700">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="restore-modal-title" className="text-base font-bold text-slate-900">
                    ยืนยันการกู้คืนข้อมูล (Super Admin Verification)
                  </h3>
                  <p className="text-xs text-slate-500">
                    กรุณาพิมพ์รหัสผ่านแอดมินหลักเพื่อป้องกันการกู้คืนข้อมูลโดยไม่ได้ตั้งใจ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !restoring && setRestoreTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRestore} className="p-6 space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">จุดคืนค่าที่เลือก:</span>
                  <span className="font-mono font-semibold text-slate-900 truncate max-w-[260px]">
                    {restoreTarget.file_name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">วันเวลาที่สำรอง:</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatThaiDateTime(restoreTarget.created_at)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">จำนวนข้อมูล / ขนาด:</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {restoreTarget.total_records.toLocaleString('th-TH')} รายการ ·{' '}
                    {restoreTarget.file_size_formatted}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  ระบบจะสร้าง <strong>จุดสำรองความปลอดภัยก่อนกู้คืน (Pre-Restore Safety Snapshot)</strong> ให้โดยอัตโนมัติก่อนเริ่มเขียนทับข้อมูล เพื่อสามารถย้อนกลับได้เสมอ
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="restore-reason-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  เหตุผลในการกู้คืนข้อมูล (บันทึกใน Audit Log)
                </label>
                <input
                  id="restore-reason-input"
                  type="text"
                  value={restoreReason}
                  onChange={(e) => setRestoreReason(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="super-admin-confirm-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  รหัสยืนยันแอดมินหลัก (พิมพ์รหัสผ่านเข้าสู่ระบบของคุณ หรือพิมพ์{' '}
                  <span className="font-mono text-rose-700">RESTORE-TRCT-ADMIN</span>)
                </label>
                <input
                  id="super-admin-confirm-input"
                  type="password"
                  value={adminConfirmCode}
                  onChange={(e) => {
                    setAdminConfirmCode(e.target.value);
                    setRestoreError(null);
                  }}
                  placeholder="กรอกรหัสผ่านแอดมินหลัก หรือ RESTORE-TRCT-ADMIN"
                  autoComplete="off"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-900 focus:outline-none focus:border-rose-600"
                  required
                />
              </div>

              {restoreError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{restoreError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setRestoreTarget(null)}
                  disabled={restoring}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={restoring || !adminConfirmCode.trim()}
                  className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${restoring ? 'animate-spin' : ''}`} />
                  <span>{restoring ? 'กำลังกู้คืนข้อมูล...' : 'ยืนยันกู้คืนข้อมูลทันที'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
