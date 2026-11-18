/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Automated Backup & Disaster Recovery Dashboard (Prompt 5)
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Archive,
  RotateCcw,
  ShieldCheck,
  HardDrive,
  Cloud,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Download,
  Search,
  Filter,
  Lock,
  RefreshCw,
  Server,
  FileCheck2,
  Sliders,
  Play,
  Copy,
  Check,
  Radio,
  History,
  Activity
} from 'lucide-react';
import {
  BackupArchive,
  BackupConfig,
  RestoreOperation,
  User,
  BackupType,
  StorageDestination
} from '../types/schema';

interface BackupRecoveryDashboardProps {
  currentUser: User;
  onRefreshStats?: () => void;
  onShowAuditLogs?: () => void;
}

export const BackupRecoveryDashboard: React.FC<BackupRecoveryDashboardProps> = ({
  currentUser,
  onRefreshStats
}) => {
  const [activeTab, setActiveTab] = useState<'archives' | 'config' | 'restore_history'>('archives');
  const [archives, setArchives] = useState<BackupArchive[]>([]);
  const [config, setConfig] = useState<BackupConfig | null>(null);
  const [restoreHistory, setRestoreHistory] = useState<RestoreOperation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | BackupType>('ALL');

  // Manual Backup Modal State
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    backup_type: 'FULL_DATABASE' as BackupType,
    destination: 'S3_OFFSITE' as StorageDestination,
    include_encryption: true,
    notes: 'สำรองข้อมูลแบบ One-Click Manual Backup ก่อนปรับปรุงโครงสร้าง'
  });
  const [creatingBackup, setCreatingBackup] = useState(false);

  // Restore Modal State
  const [restoreTargetArchive, setRestoreTargetArchive] = useState<BackupArchive | null>(null);
  const [confirmationCode, setConfirmationCode] = useState('');
  const [restoreReason, setRestoreReason] = useState('กู้คืนข้อมูลระบบ Point-in-Time Recovery กรณีฉุกเฉิน');
  const [restoringLoading, setRestoringLoading] = useState(false);

  // Checksum Verification State
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [copiedChecksum, setCopiedChecksum] = useState<string | null>(null);

  // Offsite Connection Test State
  const [testingTarget, setTestingTarget] = useState<'S3' | 'NAS' | null>(null);
  const [testResult, setTestResult] = useState<{
    target: string;
    endpoint: string;
    latency_ms: number;
    message: string;
  } | null>(null);

  // Notification Toast
  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showNotify = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const isSuperAdmin = currentUser.role_code === 'SUPER_ADMIN';

  const fetchAllBackupData = async () => {
    setLoading(true);
    try {
      const [archivesRes, configRes, historyRes] = await Promise.all([
        fetch('/api/backups/archives'),
        fetch('/api/backups/config'),
        fetch('/api/backups/restore-history')
      ]);

      const archivesData = await archivesRes.json();
      const configData = await configRes.json();
      const historyData = await historyRes.json();

      if (archivesData.success) setArchives(archivesData.data);
      if (configData.success) setConfig(configData.data);
      if (historyData.success) setRestoreHistory(historyData.data);
    } catch (err) {
      console.error('Failed to load backup data', err);
      showNotify('เกิดข้อผิดพลาดในการโหลดข้อมูลสำรองระบบ', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllBackupData();
  }, []);

  // One-Click Manual Backup
  const handleTriggerManualBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBackup(true);
    try {
      const res = await fetch('/api/backups/trigger-manual', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(manualForm)
      });
      const data = await res.json();
      if (data.success) {
        showNotify(`สร้างไฟล์สำรองสำเร็จ: ${data.data.file_name}`, 'success');
        setShowManualModal(false);
        fetchAllBackupData();
        if (onRefreshStats) onRefreshStats();
      } else {
        showNotify(data.error || 'เกิดข้อผิดพลาดในการสำรองข้อมูล', 'error');
      }
    } catch {
      showNotify('การเชื่อมต่อล้มเหลว', 'error');
    } finally {
      setCreatingBackup(false);
    }
  };

  // Checksum Verification
  const handleVerifyChecksum = async (archiveId: string) => {
    setVerifyingId(archiveId);
    try {
      const res = await fetch(`/api/backups/${archiveId}/verify-checksum`, {
        method: 'POST',
        headers: {
          'x-user-id': currentUser.id
        }
      });
      const data = await res.json();
      if (data.success) {
        showNotify(data.message, 'success');
        setArchives((prev) =>
          prev.map((a) => (a.id === archiveId ? data.data : a))
        );
        if (onRefreshStats) onRefreshStats();
      } else {
        showNotify(data.error || 'การตรวจสอบความสมบูรณ์ล้มเหลว', 'error');
      }
    } catch {
      showNotify('เชื่อมต่อเซิร์ฟเวอร์ล้มเหลว', 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  // Point-in-Time Restore Execution
  const handleExecuteRestore = async () => {
    if (!restoreTargetArchive) return;
    if (confirmationCode !== 'RESTORE-CONFIRM') {
      showNotify('กรุณาพิมพ์รหัสยืนยัน "RESTORE-CONFIRM" ให้ถูกต้อง', 'error');
      return;
    }

    setRestoringLoading(true);
    try {
      const res = await fetch(`/api/backups/${restoreTargetArchive.id}/restore`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          confirmation_code: confirmationCode,
          reason: restoreReason
        })
      });
      const data = await res.json();
      if (data.success) {
        showNotify(data.message, 'success');
        setRestoreTargetArchive(null);
        setConfirmationCode('');
        fetchAllBackupData();
        if (onRefreshStats) onRefreshStats();
      } else {
        showNotify(data.error || 'การกู้คืนระบบล้มเหลว', 'error');
      }
    } catch {
      showNotify('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
      setRestoringLoading(false);
    }
  };

  // Test Offsite Connectivity
  const handleTestConnection = async (target: 'S3' | 'NAS') => {
    setTestingTarget(target);
    try {
      const res = await fetch('/api/backups/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: target === 'S3' ? 'S3_OFFSITE' : 'RAYONG_PAO_NAS' })
      });
      const data = await res.json();
      if (data.success) {
        setTestResult(data.data);
        showNotify(data.data.message, 'info');
      } else {
        showNotify('ทดสอบการเชื่อมต่อล้มเหลว', 'error');
      }
    } catch {
      showNotify('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ปลายทางได้', 'error');
    } finally {
      setTestingTarget(null);
    }
  };

  // Save Policy Form
  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    try {
      const res = await fetch('/api/backups/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(config)
      });
      const data = await res.json();
      if (data.success) {
        showNotify(data.message, 'success');
        fetchAllBackupData();
        if (onRefreshStats) onRefreshStats();
      } else {
        showNotify(data.error || 'บันทึกนโยบายล้มเหลว', 'error');
      }
    } catch {
      showNotify('เชื่อมต่อล้มเหลว', 'error');
    }
  };

  // Copy Checksum Helper
  const handleCopyChecksum = (checksum: string) => {
    navigator.clipboard.writeText(checksum);
    setCopiedChecksum(checksum);
    setTimeout(() => setCopiedChecksum(null), 2000);
  };

  // Filtered Archives
  const filteredArchives = useMemo(() => {
    return archives.filter((a) => {
      const matchesSearch =
        a.file_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.sha256_checksum.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.created_by.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = typeFilter === 'ALL' || a.backup_type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [archives, searchTerm, typeFilter]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-sm shadow-sm transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : notification.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-sky-50 border-sky-200 text-sky-900'
          }`}
        >
          <div className="flex items-center gap-3 font-medium">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : notification.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-sky-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-slate-500 hover:text-slate-900 ml-4 text-xs font-semibold"
          >
            ปิด
          </button>
        </div>
      )}

      {/* Hero & Disaster Recovery Status Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-indigo-50/60 to-sky-50/40 border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-indigo-400/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 border border-indigo-200 rounded-full text-indigo-800 text-xs font-bold">
              <Archive className="w-4 h-4 text-indigo-600" />
              <span>ระบบสำรองข้อมูลอัตโนมัติและแผนกู้คืนระบบ (Disaster Recovery Engine)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              การบริหารจัดการสำรองข้อมูลและกู้คืนระบบ (Backup & Disaster Recovery)
            </h1>
            <p className="text-slate-600 text-sm leading-relaxed">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง
              ติดตั้งระบบ Scheduled Backup อัตโนมัติ บีบอัดและเข้ารหัสไฟล์ด้วย AES-256-GCM
              พร้อมซิงค์ไปยัง Off-site Storage (S3 Cloud / Rayong PAO NAS),
              ระบบตรวจสอบความสมบูรณ์ไฟล์ (SHA-256 Checksum) และระบบกู้คืนข้อมูล Point-in-Time Restore
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                fetchAllBackupData();
                showNotify('อัปเดตสถานะไฟล์สำรองล่าสุดเรียบร้อย', 'info');
              }}
              className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-300 flex items-center gap-2 transition-colors shadow-xs"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรชข้อมูล
            </button>
            {isSuperAdmin && (
              <button
                onClick={() => setShowManualModal(true)}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-2 transition-all hover:scale-[1.02]"
              >
                <Play className="w-4 h-4 fill-current" />
                สำรองข้อมูลทันที (One-Click)
              </button>
            )}
          </div>
        </div>

        {/* 4 DR Objective Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-200">
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1 font-semibold">
              <span>เป้าหมาย RPO (ข้อมูลสูญหาย)</span>
              <Clock className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">&lt; 15 นาที</div>
            <div className="text-[11px] text-emerald-700 font-semibold mt-1">Scheduled Daily + WAL Sync</div>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1 font-semibold">
              <span>เป้าหมาย RTO (เวลากู้คืน)</span>
              <Activity className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">&lt; 10 นาที</div>
            <div className="text-[11px] text-sky-700 font-semibold mt-1">Point-in-Time Automated</div>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1 font-semibold">
              <span>ความปลอดภัยการเข้ารหัส</span>
              <Lock className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">AES-256-GCM</div>
            <div className="text-[11px] text-purple-700 font-semibold mt-1">PBKDF2 Key Derivation</div>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1 font-semibold">
              <span>Off-site Storage ซิงค์</span>
              <Cloud className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">S3 + PAO NAS</div>
            <div className="text-[11px] text-amber-700 font-semibold mt-1">จัดเก็บแยก 2 สถานที่ปลอดภัย</div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab('archives')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'archives'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Archive className="w-4 h-4" />
          <span>1. รายการไฟล์สำรองและตรวจ Checksum (Archives & Verification)</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
            activeTab === 'archives' ? 'bg-indigo-500 text-white' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
          }`}>
            {archives.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('config')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'config'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>2. นโยบายตั้งเวลาสำรองและ Off-site Storage (Schedule & Cloud)</span>
        </button>

        <button
          onClick={() => setActiveTab('restore_history')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'restore_history'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <History className="w-4 h-4" />
          <span>3. ประวัติการกู้คืนระบบ (Point-in-Time Restore Log)</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
            activeTab === 'restore_history' ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-700 border border-slate-200'
          }`}>
            {restoreHistory.length}
          </span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: BACKUP ARCHIVES & CHECKSUM VERIFICATION */}
      {/* ========================================================================= */}
      {activeTab === 'archives' && (
        <div className="space-y-6">
          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ค้นหาชื่อไฟล์, Checksum, ผู้สร้าง..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-colors shadow-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-500" />
              <div className="flex bg-white border border-slate-200 p-1 rounded-xl text-xs shadow-xs">
                {(['ALL', 'FULL_DATABASE', 'DOCUMENTS_AND_ATTACHMENTS', 'SYSTEM_FULL_IMAGE'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                      typeFilter === t
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t === 'ALL'
                      ? 'ทั้งหมด'
                      : t === 'FULL_DATABASE'
                      ? 'ฐานข้อมูล'
                      : t === 'DOCUMENTS_AND_ATTACHMENTS'
                      ? 'เอกสารแนบ'
                      : 'อิมเมจระบบ'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Archives Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4">ชื่อไฟล์สำรอง / วันที่สร้าง</th>
                    <th className="py-3.5 px-4">ประเภท & ความถี่</th>
                    <th className="py-3.5 px-4">ขนาดไฟล์</th>
                    <th className="py-3.5 px-4">การจัดเก็บ Off-site</th>
                    <th className="py-3.5 px-4">SHA-256 Checksum</th>
                    <th className="py-3.5 px-4">สถานะความสมบูรณ์</th>
                    <th className="py-3.5 px-4 text-right">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredArchives.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500">
                        ไม่พบไฟล์สำรองข้อมูลตามเงื่อนไขที่ระบุ
                      </td>
                    </tr>
                  ) : (
                    filteredArchives.map((archive) => {
                      const isVerifying = verifyingId === archive.id;
                      const isCopied = copiedChecksum === archive.sha256_checksum;

                      return (
                        <tr key={archive.id} className="hover:bg-indigo-50/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-mono font-bold text-slate-900 text-[12px] flex items-center gap-1.5">
                              <Archive className="w-4 h-4 text-indigo-600 shrink-0" />
                              <span className="truncate max-w-xs">{archive.file_name}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                              <span>{new Date(archive.created_at).toLocaleString('th-TH')}</span>
                              <span>•</span>
                              <span className="text-slate-600">{archive.created_by}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold rounded-md border inline-block ${
                                archive.backup_type === 'FULL_DATABASE'
                                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                                  : archive.backup_type === 'DOCUMENTS_AND_ATTACHMENTS'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-purple-50 text-purple-700 border-purple-200'
                              }`}
                            >
                              {archive.backup_type === 'FULL_DATABASE'
                                ? 'Full Database SQL'
                                : archive.backup_type === 'DOCUMENTS_AND_ATTACHMENTS'
                                ? 'เอกสารแนบ (Docs)'
                                : 'Full System Image'}
                            </span>
                            <div className="text-[10px] text-slate-500 font-mono mt-1">
                              {archive.frequency} • {archive.total_records} รายการ
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                            {archive.file_size_formatted}
                            <div className="text-[10px] text-emerald-700 font-sans font-semibold mt-0.5 flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              <span>{archive.encryption_algorithm.slice(0, 11)}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5">
                              {archive.storage_destination === 'S3_OFFSITE' ? (
                                <span className="px-2 py-0.5 text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 rounded flex items-center gap-1">
                                  <Cloud className="w-3 h-3" />
                                  <span>AWS S3 Vault</span>
                                </span>
                              ) : archive.storage_destination === 'RAYONG_PAO_NAS' ? (
                                <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded flex items-center gap-1">
                                  <HardDrive className="w-3 h-3" />
                                  <span>PAO NAS Fiber</span>
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded flex items-center gap-1">
                                  <Server className="w-3 h-3" />
                                  <span>Local Server</span>
                                </span>
                              )}
                            </div>
                            {archive.offsite_synced && (
                              <div className="text-[10px] text-emerald-700 font-semibold mt-1 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Synced Off-site</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600 max-w-xs">
                            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded border border-slate-200">
                              <span className="truncate">{archive.sha256_checksum.slice(0, 18)}...</span>
                              <button
                                onClick={() => handleCopyChecksum(archive.sha256_checksum)}
                                className="text-slate-500 hover:text-slate-900 p-1"
                                title="คัดลอก SHA-256 Checksum"
                              >
                                {isCopied ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {archive.verification_status === 'HEALTHY' ? (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded flex items-center gap-1 w-fit">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>สมบูรณ์ (Healthy)</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded flex items-center gap-1 w-fit">
                                <Clock className="w-3 h-3" />
                                <span>รอการตรวจ</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Verify Checksum button */}
                              <button
                                onClick={() => handleVerifyChecksum(archive.id)}
                                disabled={isVerifying}
                                className="px-2.5 py-1.5 bg-white hover:bg-sky-50 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-300 flex items-center gap-1 transition-colors"
                                title="ตรวจสอบ SHA-256 Checksum และความสมบูรณ์ไฟล์"
                              >
                                <FileCheck2 className={`w-3.5 h-3.5 text-sky-600 ${isVerifying ? 'animate-spin' : ''}`} />
                                <span className="hidden sm:inline">ตรวจ Checksum</span>
                              </button>

                              {/* Download Backup Dump button */}
                              <a
                                href={archive.download_url || `/api/backups/download/${archive.id}`}
                                download
                                className="px-2.5 py-1.5 bg-white hover:bg-emerald-50 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-300 flex items-center gap-1 transition-colors"
                                title="ดาวน์โหลดไฟล์สำรองข้อมูลลงเครื่อง"
                              >
                                <Download className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="hidden sm:inline">ดาวน์โหลด</span>
                              </a>

                              {/* Restore button (Super Admin only) */}
                              {isSuperAdmin && (
                                <button
                                  onClick={() => {
                                    setRestoreTargetArchive(archive);
                                    setConfirmationCode('');
                                  }}
                                  className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold rounded-lg flex items-center gap-1 transition-colors"
                                  title="กู้คืนระบบจากจุดนี้ (Point-in-Time Restore)"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                                  <span>กู้คืน</span>
                                </button>
                              )}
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
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: BACKUP POLICY CONFIGURATION & OFFSITE STORAGE */}
      {/* ========================================================================= */}
      {activeTab === 'config' && config && (
        <div className="space-y-6">
          <form onSubmit={handleSavePolicy} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Schedule and Retention Policy */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
                  <div className="p-2 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-700">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      การตั้งเวลาสำรองข้อมูลอัตโนมัติ (Automated Schedule)
                    </h3>
                    <p className="text-xs text-slate-500">
                      รอบเวลาและการบีบอัดไฟล์ตามมาตรฐานศูนย์ข้อมูล อบจ.ระยอง
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <span className="font-bold text-slate-900 block">เปิดใช้งาน Scheduled Backup</span>
                      <span className="text-slate-500 text-[11px]">สำรองข้อมูลอัตโนมัติตามเวลาที่กำหนด</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.auto_backup_enabled}
                        onChange={(e) => setConfig({ ...config, auto_backup_enabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-700">ความถี่ในการสำรองข้อมูล:</label>
                      <select
                        value={config.frequency_label}
                        onChange={(e) => setConfig({ ...config, frequency_label: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white"
                      >
                        <option value="ทุกวัน เวลา 02:00 น.">ทุกวัน (Daily at 02:00 AM)</option>
                        <option value="ทุก 6 ชั่วโมง">ทุก 6 ชั่วโมง (Every 6 Hours)</option>
                        <option value="ทุกสัปดาห์ (วันอาทิตย์ 03:00 น.)">ทุกสัปดาห์ (Weekly Sunday)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-700">ระยะเวลาเก็บไฟล์สำรอง (วัน):</label>
                      <input
                        type="number"
                        min={7}
                        max={365}
                        value={config.retention_days}
                        onChange={(e) => setConfig({ ...config, retention_days: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono text-xs focus:outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-700">ระดับการบีบอัด (Compression):</label>
                      <select
                        value={config.compression_level}
                        onChange={(e) => setConfig({ ...config, compression_level: e.target.value as BackupConfig['compression_level'] })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white font-mono"
                      >
                        <option value="GZIP_MAX">GZIP Maximum (อัตราส่วนย่อสูง)</option>
                        <option value="GZIP_FAST">GZIP Fast (ความเร็วสูง)</option>
                        <option value="STANDARD_ZIP">Standard ZIP Archive</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-700">อัลกอริทึมเข้ารหัส (Encryption):</label>
                      <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 font-bold font-mono text-xs flex items-center justify-between">
                        <span>AES-256-GCM (PBKDF2)</span>
                        <Lock className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Off-site Storage Configuration */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
                  <div className="p-2 bg-sky-50 border border-sky-200 rounded-xl text-sky-700">
                    <Cloud className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      การจัดเก็บข้อมูลแยกสถานที่ (Off-site Cloud & NAS Storage)
                    </h3>
                    <p className="text-xs text-slate-500">
                      กระจายสำเนาไฟล์สำรองไปยังศูนย์ข้อมูลสำรองเพื่อป้องกันอุบัติภัย
                    </p>
                  </div>
                </div>

                <div className="space-y-4 text-xs">
                  {/* S3 Storage Box */}
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Cloud className="w-4 h-4 text-sky-600" />
                        <span className="font-bold text-slate-900">AWS S3 / S3-Compatible Cloud Vault</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTestConnection('S3')}
                        disabled={testingTarget === 'S3'}
                        className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-semibold rounded-lg transition-colors flex items-center gap-1"
                      >
                        <Radio className={`w-3 h-3 ${testingTarget === 'S3' ? 'animate-ping' : ''}`} />
                        <span>{testingTarget === 'S3' ? 'กำลังทดสอบ...' : 'ทดสอบเชื่อมต่อ'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
                      <input
                        type="text"
                        value={config.offsite_s3_bucket}
                        onChange={(e) => setConfig({ ...config, offsite_s3_bucket: e.target.value })}
                        className="px-3 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-[11px]"
                        placeholder="S3 Bucket Name"
                      />
                      <input
                        type="text"
                        value={config.offsite_s3_endpoint}
                        onChange={(e) => setConfig({ ...config, offsite_s3_endpoint: e.target.value })}
                        className="px-3 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-[11px]"
                        placeholder="Endpoint / Region"
                      />
                    </div>
                  </div>

                  {/* Rayong PAO NAS Box */}
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <HardDrive className="w-4 h-4 text-emerald-600" />
                        <span className="font-bold text-slate-900">Rayong PAO On-Premise NAS (Fiber LAN)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTestConnection('NAS')}
                        disabled={testingTarget === 'NAS'}
                        className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold rounded-lg transition-colors flex items-center gap-1"
                      >
                        <Radio className={`w-3 h-3 ${testingTarget === 'NAS' ? 'animate-ping' : ''}`} />
                        <span>{testingTarget === 'NAS' ? 'กำลังทดสอบ...' : 'ทดสอบเชื่อมต่อ'}</span>
                      </button>
                    </div>
                    <div className="font-mono">
                      <input
                        type="text"
                        value={config.offsite_nas_host}
                        onChange={(e) => setConfig({ ...config, offsite_nas_host: e.target.value })}
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded text-slate-800 text-[11px]"
                        placeholder="NAS IP / Hostname"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Test Connection Result Box */}
            {testResult && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-xs text-emerald-800">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <span className="font-bold">ผลการทดสอบการเชื่อมต่อ Off-site: </span>
                  <span>{testResult.message}</span>
                </div>
              </div>
            )}

            {isSuperAdmin && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all hover:scale-[1.02]"
                >
                  บันทึกการตั้งค่านโยบายสำรองข้อมูล
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: POINT-IN-TIME RESTORE & DISASTER RECOVERY HISTORY */}
      {/* ========================================================================= */}
      {activeTab === 'restore_history' && (
        <div className="space-y-6">
          <div className="p-4 bg-white border border-slate-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  กลไกกู้คืนระบบแบบ Point-in-Time Recovery และประวัติการกู้คืน
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                  เมื่อระบบเกิดความเสียหายหรือไฟล์เสียหาย Super Admin สามารถเลือกจุดย้อนเวลากลับไปยังไฟล์สำรองใดก็ได้
                  ระบบจะสร้าง Safety Pre-Restore Snapshot อัตโนมัติก่อนเริ่มกู้คืน และบันทึกประวัติการกู้คืนลงใน System Audit Log แบบถาวร
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
              บันทึกการกู้คืน: <span className="text-slate-900 font-bold">{restoreHistory.length}</span> ครั้ง
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4">วันที่ / เวลาที่กู้คืน</th>
                    <th className="py-3.5 px-4">ไฟล์สำรองต้นทาง</th>
                    <th className="py-3.5 px-4">ผู้สั่งการกู้คืน</th>
                    <th className="py-3.5 px-4">จำนวนระเบียนที่กู้คืน</th>
                    <th className="py-3.5 px-4">ระยะเวลาที่ใช้ (RTO)</th>
                    <th className="py-3.5 px-4">สถานะ</th>
                    <th className="py-3.5 px-4">หมายเหตุและบันทึกเหตุผล</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {restoreHistory.map((op) => (
                    <tr key={op.id} className="hover:bg-rose-50/20 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-slate-600">
                        {new Date(op.timestamp).toLocaleString('th-TH')}
                        <div className="text-[10px] text-slate-400">{op.id}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {op.backup_file_name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        {op.initiated_by_user_name}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-emerald-700 font-bold">
                        {op.restored_records_count.toLocaleString()} รายการ
                      </td>
                      <td className="py-3.5 px-4 font-mono text-sky-700 font-semibold">
                        {op.duration_seconds} วินาที
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded flex items-center gap-1 w-fit">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{op.status}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-xs text-[11px] leading-relaxed">
                        {op.notes || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ONE-CLICK MANUAL BACKUP */}
      {/* ========================================================================= */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-indigo-50/70">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-100 border border-indigo-200 rounded-xl text-indigo-700">
                  <Play className="w-5 h-5 fill-current" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    สั่งสำรองข้อมูลทันที (One-Click Manual Backup)
                  </h3>
                  <p className="text-xs text-slate-600">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowManualModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleTriggerManualBackup} className="p-6 space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">ขอบเขตข้อมูลที่ต้องการสำรอง (Backup Scope):</label>
                <select
                  value={manualForm.backup_type}
                  onChange={(e) => setManualForm({ ...manualForm, backup_type: e.target.value as BackupType })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white font-medium"
                >
                  <option value="FULL_DATABASE">ฐานข้อมูลทั้งหมด (Full Database SQL Dump + Relational Tables)</option>
                  <option value="DOCUMENTS_AND_ATTACHMENTS">เอกสารแนบและไฟล์สารบรรณทั้งหมด (Documents & Attachments)</option>
                  <option value="AUDIT_SECURITY_LOGS">บันทึกความปลอดภัยและ Audit Logs (Security & Immutable Logs)</option>
                  <option value="SYSTEM_FULL_IMAGE">อิมเมจระบบแบบครบวงจร (Full System Image & Configurations)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">สถานที่จัดเก็บปลายทาง (Destination):</label>
                <select
                  value={manualForm.destination}
                  onChange={(e) => setManualForm({ ...manualForm, destination: e.target.value as StorageDestination })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white font-medium"
                >
                  <option value="S3_OFFSITE">AWS S3 Cloud Storage (rayong-pao-dr-vault)</option>
                  <option value="RAYONG_PAO_NAS">Rayong PAO On-Premise NAS (10.10.20.15)</option>
                  <option value="LOCAL_SERVER">จัดเก็บบนเครื่องแม่ข่ายหลักเท่านั้น (Local Only)</option>
                </select>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 block">การเข้ารหัสความปลอดภัย AES-256-GCM</span>
                  <span className="text-slate-500 text-[11px]">คำนวณ Checksum SHA-256 อัตโนมัติ</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualForm.include_encryption}
                    onChange={(e) => setManualForm({ ...manualForm, include_encryption: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">บันทึกเหตุผลประกอบ:</label>
                <input
                  type="text"
                  value={manualForm.notes}
                  onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs rounded-lg transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={creatingBackup}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
                >
                  {creatingBackup ? 'กำลังประมวลผลสำรองข้อมูล...' : 'เริ่มกระบวนการสำรองข้อมูล'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: POINT-IN-TIME RESTORE CONFIRMATION (CRITICAL SAFEGUARD) */}
      {/* ========================================================================= */}
      {restoreTargetArchive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-rose-300 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-rose-200 flex items-center gap-3 bg-rose-50">
              <div className="p-2 bg-rose-100 border border-rose-200 rounded-xl text-rose-700">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  คำเตือนการกู้คืนระบบ (Point-in-Time System Restore)
                </h3>
                <p className="text-xs text-rose-700 font-semibold">
                  การย้อนสถานะฐานข้อมูลกลับไปยังจุดสำรอง (Disaster Recovery)
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <div className="font-bold text-slate-900 text-sm">{restoreTargetArchive.file_name}</div>
                <div className="text-slate-600 font-mono text-[11px]">
                  สร้างเมื่อ: {new Date(restoreTargetArchive.created_at).toLocaleString('th-TH')}
                </div>
                <div className="text-slate-600 font-mono text-[11px]">
                  ขนาดไฟล์: {restoreTargetArchive.file_size_formatted} | ระเบียนทั้งหมด: {restoreTargetArchive.total_records} รายการ
                </div>
                <div className="text-slate-500 font-mono text-[10px] truncate">
                  SHA-256: {restoreTargetArchive.sha256_checksum}
                </div>
              </div>

              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 leading-relaxed space-y-1.5">
                <p className="font-bold">กลไกความปลอดภัยในการกู้คืน (Automatic Safeguards):</p>
                <ul className="list-disc list-inside space-y-1 text-[11px] text-rose-800">
                  <li>ระบบจะทำการสร้าง <strong>Safety Pre-Restore Snapshot</strong> ให้โดยอัตโนมัติก่อนเริ่มกู้คืน</li>
                  <li>คำสั่งกู้คืนจะถูกบันทึกเป็นหลักฐานใน <strong>System Audit Log (Severity: CRITICAL)</strong></li>
                  <li>ผู้ดำเนินการ: <strong>{currentUser.full_name} ({currentUser.role_code})</strong></li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-800">
                  พิมพ์รหัสยืนยัน <span className="text-rose-700 font-mono font-bold">"RESTORE-CONFIRM"</span> เพื่อปลดล็อก:
                </label>
                <input
                  type="text"
                  value={confirmationCode}
                  onChange={(e) => setConfirmationCode(e.target.value)}
                  placeholder="RESTORE-CONFIRM"
                  className="w-full px-3 py-2 bg-white border border-rose-300 rounded-lg text-slate-900 font-mono text-center tracking-wider text-xs focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">ระบุเหตุผลในการกู้คืนระบบ:</label>
                <input
                  type="text"
                  value={restoreReason}
                  onChange={(e) => setRestoreReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>
            </div>

            <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRestoreTargetArchive(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs rounded-lg transition-colors"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleExecuteRestore}
                disabled={restoringLoading || confirmationCode !== 'RESTORE-CONFIRM'}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${restoringLoading ? 'animate-spin' : ''}`} />
                <span>{restoringLoading ? 'กำลังกู้คืนระบบ...' : 'ยืนยันการกู้คืนระบบทันที'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
