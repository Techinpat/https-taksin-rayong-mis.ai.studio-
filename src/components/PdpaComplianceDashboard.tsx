/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - PDPA Compliance & Cookie Management Dashboard (Prompt 4)
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShieldCheck,
  Eye,
  EyeOff,
  FileCheck2,
  Clock,
  AlertTriangle,
  Printer,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Lock,
  Calendar,
  RefreshCw,
  Cookie,
  Sliders,
  PlusCircle,
  Trash2,
  Check,
  Fingerprint
} from 'lucide-react';
import {
  SensitivePersonnelRecord,
  DataSubjectRequest,
  CookieConsentLog,
  User,
  DsrRequestType,
  DsrRequestStatus
} from '../types/schema';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../constants/brandingAssets.ts';

interface PdpaComplianceDashboardProps {
  currentUser: User;
  onRefreshStats?: () => void;
  onShowAuditLogs?: () => void;
}

export const PdpaComplianceDashboard: React.FC<PdpaComplianceDashboardProps> = ({
  currentUser,
  onRefreshStats
}) => {
  const [activeTab, setActiveTab] = useState<'masking' | 'watermark' | 'dsr' | 'consent_logs'>('masking');
  const [personnelList, setPersonnelList] = useState<SensitivePersonnelRecord[]>([]);
  const [dsrList, setDsrList] = useState<DataSubjectRequest[]>([]);
  const [consentLogs, setConsentLogs] = useState<CookieConsentLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'STUDENT' | 'STAFF' | 'ALUMNI'>('ALL');

  // Unmasking State
  const [unmaskedRecordIds, setUnmaskedRecordIds] = useState<Set<string>>(new Set());
  const [unmaskModalRecord, setUnmaskModalRecord] = useState<SensitivePersonnelRecord | null>(null);
  const [unmaskReason, setUnmaskReason] = useState('ตรวจสอบประวัติเพื่อพิจารณาสิทธิ์ทางการศึกษาหรือราชการ');
  const [unmaskingLoading, setUnmaskingLoading] = useState(false);

  // New DSR Modal State
  const [showNewDsrModal, setShowNewDsrModal] = useState(false);
  const [newDsrForm, setNewDsrForm] = useState({
    requester_name: '',
    requester_type: 'STUDENT' as 'STUDENT' | 'ALUMNI' | 'TEACHER' | 'STAFF' | 'PARENT' | 'EXTERNAL',
    citizen_id: '',
    email: '',
    phone: '',
    request_type: 'ERASURE' as DsrRequestType,
    title: '',
    description: '',
    attached_evidence: ''
  });
  const [submittingDsr, setSubmittingDsr] = useState(false);

  // DPO Review Modal State
  const [reviewModalDsr, setReviewModalDsr] = useState<DataSubjectRequest | null>(null);
  const [dpoNotes, setDpoNotes] = useState('');
  const [reviewingLoading, setReviewingLoading] = useState(false);

  // Watermark Export State
  const [watermarkData, setWatermarkData] = useState<{
    college_name: string;
    affiliation: string;
    downloader_name: string;
    downloader_position: string;
    downloader_role: string;
    downloader_id: string;
    ip_address: string;
    timestamp_th: string;
    watermark_line: string;
    legal_warning: string;
  } | null>(null);

  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const printableAreaRef = useRef<HTMLDivElement>(null);

  const showNotify = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4500);
  };

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [recordsRes, dsrRes, consentRes, watermarkRes] = await Promise.all([
        fetch('/api/pdpa/personnel-records?reveal_raw=true', {
          headers: { 'x-user-id': currentUser.id }
        }),
        fetch('/api/pdpa/dsr-requests'),
        fetch('/api/pdpa/cookie-consent/logs'),
        fetch('/api/pdpa/watermarked-preview', {
          headers: { 'x-user-id': currentUser.id }
        })
      ]);

      const recordsData = await recordsRes.json();
      const dsrData = await dsrRes.json();
      const consentData = await consentRes.json();
      const watermarkInfo = await watermarkRes.json();

      if (recordsData.success) setPersonnelList(recordsData.data);
      if (dsrData.success) setDsrList(dsrData.data);
      if (consentData.success) setConsentLogs(consentData.data);
      if (watermarkInfo.success) setWatermarkData(watermarkInfo.data);
    } catch (err) {
      console.error('Failed to load PDPA datasets', err);
      showNotify('เกิดข้อผิดพลาดในการโหลดข้อมูล PDPA', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [currentUser.id]);

  // Handle Unmasking confirmation
  const handleConfirmUnmask = async () => {
    if (!unmaskModalRecord) return;
    setUnmaskingLoading(true);
    try {
      const res = await fetch('/api/pdpa/unmask-log', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          record_id: unmaskModalRecord.id,
          field_name: 'CITIZEN_ID & SENSITIVE_HEALTH_DATA',
          reason: unmaskReason
        })
      });
      const data = await res.json();
      if (data.success) {
        setUnmaskedRecordIds((prev) => new Set([...prev, unmaskModalRecord.id]));
        showNotify(`บันทึกการเปิดดูข้อมูลจริงของ "${unmaskModalRecord.full_name}" ลงใน Audit Log แล้ว`, 'info');
        setUnmaskModalRecord(null);
        if (onRefreshStats) onRefreshStats();
      } else {
        showNotify(data.error || 'ไม่สามารถปลด Mask ได้', 'error');
      }
    } catch {
      showNotify('เชื่อมต่อเซิร์ฟเวอร์ล้มเหลว', 'error');
    } finally {
      setUnmaskingLoading(false);
    }
  };

  // Handle Submit DSR
  const handleSubmitNewDsr = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDsr(true);
    try {
      const res = await fetch('/api/pdpa/dsr-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify(newDsrForm)
      });
      const data = await res.json();
      if (data.success) {
        showNotify(`ยื่นคำร้องสำเร็จ: ${data.data.ticket_number}`, 'success');
        setShowNewDsrModal(false);
        setNewDsrForm({
          requester_name: '',
          requester_type: 'STUDENT',
          citizen_id: '',
          email: '',
          phone: '',
          request_type: 'ERASURE',
          title: '',
          description: '',
          attached_evidence: ''
        });
        fetchAllData();
        if (onRefreshStats) onRefreshStats();
      } else {
        showNotify(data.error || 'เกิดข้อผิดพลาดในการยื่นคำร้อง', 'error');
      }
    } catch {
      showNotify('การส่งข้อมูลล้มเหลว', 'error');
    } finally {
      setSubmittingDsr(false);
    }
  };

  // Handle DPO Review
  const handleDpoAction = async (newStatus: DsrRequestStatus) => {
    if (!reviewModalDsr) return;
    setReviewingLoading(true);
    try {
      const res = await fetch(`/api/pdpa/dsr-requests/${reviewModalDsr.id}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          status: newStatus,
          decision_notes: dpoNotes || `ดำเนินการโดย ${currentUser.full_name}`
        })
      });
      const data = await res.json();
      if (data.success) {
        showNotify(data.message, 'success');
        setReviewModalDsr(null);
        setDpoNotes('');
        fetchAllData();
        if (onRefreshStats) onRefreshStats();
      } else {
        showNotify(data.error || 'การดำเนินการล้มเหลว', 'error');
      }
    } catch {
      showNotify('เชื่อมต่อระบบล้มเหลว', 'error');
    } finally {
      setReviewingLoading(false);
    }
  };

  // Trigger Print with watermark
  const handlePrintDocument = () => {
    window.print();
  };

  // Filtered personnel records
  const filteredPersonnel = useMemo(() => {
    return personnelList.filter((item) => {
      const matchesSearch =
        item.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.student_or_staff_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.department_or_faculty.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = typeFilter === 'ALL' || item.user_type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [personnelList, searchTerm, typeFilter]);

  const canManageDpo = currentUser.role_code === 'SUPER_ADMIN' || currentUser.role_code === 'DEPUTY_ADMIN';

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
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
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

      {/* Hero & Compliance Status Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-emerald-50/60 to-sky-50/40 border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-emerald-400/15 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 border border-emerald-200 rounded-full text-emerald-800 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA Compliance Engine)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              ศูนย์กำกับดูแลและคุ้มครองข้อมูลส่วนบุคคล (DPO & Privacy Portal)
            </h1>
            <p className="text-slate-600 text-sm leading-relaxed">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง
              ติดตั้งระบบปกปิดข้อมูลส่วนบุคคลอ่อนไหว (Dynamic Data Masking), ระบบสแตมป์ลายน้ำผู้ดาวน์โหลด (Watermark Traceability),
              และระบบบริหารสิทธิของเจ้าของข้อมูล (DSR Portal) ตามหลักธรรมาภิบาลข้อมูลภาครัฐ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                fetchAllData();
                showNotify('อัปเดตข้อมูล PDPA ล่าสุดเรียบร้อย', 'info');
              }}
              className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-300 flex items-center gap-2 transition-colors shadow-xs"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรชข้อมูล
            </button>
            <button
              onClick={() => setShowNewDsrModal(true)}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-2 transition-all hover:scale-[1.02]"
            >
              <PlusCircle className="w-4 h-4" />
              ยื่นคำร้องใช้สิทธิ์ DSR
            </button>
          </div>
        </div>

        {/* 4 Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-200">
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1 font-semibold">
              <span>การปกปิดข้อมูล (Masking)</span>
              <Lock className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">100% Active</div>
            <div className="text-[11px] text-emerald-700 font-semibold mt-1">ปกปิดเลขบัตร/สุขภาพ ม.26</div>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1 font-semibold">
              <span>คำร้อง DSR ทั้งหมด</span>
              <FileCheck2 className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">{dsrList.length} รายการ</div>
            <div className="text-[11px] text-sky-700 font-semibold mt-1">
              รอ DPO ตรวจสอบ {dsrList.filter((d) => d.status === 'PENDING_DPO_REVIEW').length} รายการ
            </div>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1 font-semibold">
              <span>ประวัติยินยอมคุกกี้</span>
              <Cookie className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">{consentLogs.length} เซสชัน</div>
            <div className="text-[11px] text-amber-700 font-semibold mt-1">บันทึก IP & Timestamp ครบ</div>
          </div>

          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1 font-semibold">
              <span>ระบบสแตมป์ลายน้ำ</span>
              <Fingerprint className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">Watermark ON</div>
            <div className="text-[11px] text-purple-700 font-semibold mt-1">ระบุตัวตนผู้พิมพ์/ส่งออก</div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab('masking')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'masking'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>1. การปกปิดข้อมูลและสิทธิ์เข้าถึง (Data Masking)</span>
        </button>

        <button
          onClick={() => setActiveTab('watermark')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'watermark'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>2. เอกสารส่งออกพร้อมลายน้ำ (Watermarked Export)</span>
        </button>

        <button
          onClick={() => setActiveTab('dsr')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'dsr'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          <span>3. ศูนย์คำร้องขอใช้สิทธิ์เจ้าของข้อมูล (DSR Portal)</span>
          {dsrList.filter((d) => d.status === 'PENDING_DPO_REVIEW').length > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] bg-amber-400 text-slate-900 font-bold rounded-full">
              {dsrList.filter((d) => d.status === 'PENDING_DPO_REVIEW').length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('consent_logs')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'consent_logs'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Cookie className="w-4 h-4" />
          <span>4. บันทึกความยินยอมคุกกี้ (Cookie Consent Logs)</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: DATA PRIVACY & DYNAMIC MASKING */}
      {/* ========================================================================= */}
      {activeTab === 'masking' && (
        <div className="space-y-6">
          {/* Security Banner Info */}
          <div className="p-4 bg-white border border-slate-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  กลไกปกปิดข้อมูลส่วนบุคคลตามระดับสิทธิ์ (Role-Based Dynamic Masking)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                  ระบบจะปกปิดเลขบัตรประชาชน 13 หลัก, หมายเลขโทรศัพท์ และข้อมูลสุขภาพอ่อนไหวตามมาตรา 26
                  โดยอัตโนมัติ การขอปลด Mask เพื่อดูข้อมูลจริงจะสงวนไว้เฉพาะ Super Admin และเจ้าหน้าที่ DPO เท่านั้น
                  และทุกการคลิกจะถูกบันทึกลงใน System Audit Log แบบถาวร (Immutable)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-slate-500">สิทธิ์ปัจจุบันของคุณ:</span>
              <span className="px-2.5 py-1 text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200 rounded-lg">
                {currentUser.role_code} (Tier {currentUser.role_code === 'SUPER_ADMIN' ? '1' : currentUser.role_code === 'DEPUTY_ADMIN' ? '2' : '3-4'})
              </span>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="ค้นหาชื่อ, รหัสนักศึกษา/บุคลากร, สาขาวิชา..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition-colors shadow-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-500" />
              <div className="flex bg-white border border-slate-200 p-1 rounded-xl text-xs shadow-xs">
                {(['ALL', 'STUDENT', 'STAFF', 'ALUMNI'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1 rounded-lg font-semibold transition-colors ${
                      typeFilter === t
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t === 'ALL' ? 'ทั้งหมด' : t === 'STUDENT' ? 'นักศึกษา' : t === 'STAFF' ? 'บุคลากร' : 'ศิษย์เก่า'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Personnel Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4">รหัส / สังกัด</th>
                    <th className="py-3.5 px-4">ชื่อ - นามสกุล</th>
                    <th className="py-3.5 px-4">เลขประจำตัวประชาชน (13 หลัก)</th>
                    <th className="py-3.5 px-4">เบอร์โทรศัพท์</th>
                    <th className="py-3.5 px-4">ข้อมูลสุขภาพอ่อนไหว (ม.26)</th>
                    <th className="py-3.5 px-4">ข้อมูลพฤติกรรม/วินัย</th>
                    <th className="py-3.5 px-4 text-right">การจัดการข้อมูล</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPersonnel.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500">
                        ไม่พบข้อมูลตามเงื่อนไขที่ค้นหา
                      </td>
                    </tr>
                  ) : (
                    filteredPersonnel.map((rec) => {
                      const isUnmasked = unmaskedRecordIds.has(rec.id);
                      return (
                        <tr key={rec.id} className="hover:bg-emerald-50/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">{rec.student_or_staff_id}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{rec.department_or_faculty}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{rec.full_name}</div>
                            <span
                              className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-bold rounded-md ${
                                rec.user_type === 'STUDENT'
                                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                  : rec.user_type === 'STAFF'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {rec.user_type}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            {isUnmasked ? (
                              <div className="flex items-center gap-1.5 text-emerald-800 font-bold bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{rec.citizen_id_raw}</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 text-slate-500">
                                <Lock className="w-3.5 h-3.5 text-slate-400" />
                                <span>{rec.citizen_id_masked}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            {isUnmasked ? (
                              <span className="text-emerald-700 font-semibold">{rec.phone_raw}</span>
                            ) : (
                              <span className="text-slate-500">{rec.phone_masked}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            {isUnmasked ? (
                              <span className="text-amber-800 text-[11px] leading-tight block bg-amber-50 p-1.5 rounded border border-amber-200 font-medium">
                                {rec.health_data_raw}
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[11px] italic">
                                {rec.health_data_masked}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 max-w-xs">
                            {isUnmasked ? (
                              <span className="text-slate-800 text-[11px] leading-tight block font-medium">
                                {rec.behavior_records_raw}
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[11px] italic">
                                {rec.behavior_records_masked}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {canManageDpo ? (
                              isUnmasked ? (
                                <button
                                  onClick={() => {
                                    setUnmaskedRecordIds((prev) => {
                                      const next = new Set(prev);
                                      next.delete(rec.id);
                                      return next;
                                    });
                                    showNotify(`กลับมาปกปิด Mask ข้อมูลของ ${rec.full_name} แล้ว`, 'info');
                                  }}
                                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-300 inline-flex items-center gap-1 transition-colors"
                                >
                                  <EyeOff className="w-3 h-3" />
                                  <span>ซ่อน Mask</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => setUnmaskModalRecord(rec)}
                                  className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold rounded-lg inline-flex items-center gap-1.5 transition-all hover:scale-105"
                                >
                                  <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>ปลด Mask (Audit Log)</span>
                                </button>
                              )
                            ) : (
                              <span className="text-[10px] text-slate-500 italic">
                                เฉพาะ Super Admin / DPO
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
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: WATERMARKED EXPORT PREVIEW & PRINT */}
      {/* ========================================================================= */}
      {activeTab === 'watermark' && (
        <div className="space-y-6">
          <div className="p-4 bg-white border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                ระบบส่งออกเอกสารราชการพร้อมลายน้ำกำกับ (Watermarked Document Engine)
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                ไฟล์หรือรายงานที่ส่งออกจากระบบจะถูกประทับลายน้ำกึ่งโปร่งใสแนวทแยง (Diagonal Watermark)
                ประกอบด้วย ชื่อ-สกุลผู้ดาวน์โหลด, ตำแหน่ง, หมายเลข IP, วันที่เวลา และข้อความเตือนความรับผิดชอบตามกฎหมาย PDPA
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handlePrintDocument}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center gap-2 transition-all hover:scale-[1.02]"
              >
                <Printer className="w-4 h-4" />
                พิมพ์เอกสาร / บันทึกเป็น PDF
              </button>
            </div>
          </div>

          {/* Printable Watermarked Document Container */}
          <div
            ref={printableAreaRef}
            className="relative bg-white text-slate-900 p-8 sm:p-12 rounded-2xl shadow-md border border-slate-200 overflow-hidden print:p-0 print:border-none print:shadow-none"
            style={{ minHeight: '650px' }}
          >
            {/* CSS Diagonal Watermark Overlay */}
            <div
              className="absolute inset-0 pointer-events-none z-10 flex flex-wrap items-center justify-around opacity-15 overflow-hidden select-none"
              style={{
                transform: 'rotate(-25deg) scale(1.15)',
                transformOrigin: 'center center'
              }}
            >
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="p-6 text-center text-red-900 font-extrabold text-sm tracking-wider uppercase border border-dashed border-red-500/40 rounded-xl m-4"
                >
                  <p>วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</p>
                  <p className="text-xs">
                    ผู้เรียกดู: {watermarkData?.downloader_name || currentUser.full_name} | IP: {watermarkData?.ip_address || '127.0.0.1'}
                  </p>
                  <p className="text-[10px]">
                    {watermarkData?.timestamp_th || new Date().toLocaleString('th-TH')} | พ.ร.บ. PDPA พ.ศ. 2562
                  </p>
                </div>
              ))}
            </div>

            {/* Official Header with Dual Logos */}
            <div className="relative z-20 pb-6 border-b-2 border-slate-800 text-center space-y-2">
              <div className="flex items-center justify-center gap-3.5 mb-2">
                <img
                  src={COLLEGE_LOGO_SRC}
                  data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                  onError={handleCollegeLogoError}
                  alt="ตราวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
                  className="w-[61px] h-[61px] rounded-full overflow-hidden object-cover bg-white border border-sky-300 shadow-xs shrink-0"
                />
                <img
                  src={PAO_RAYONG_LOGO_SRC}
                  data-supabase-src={SUPABASE_PAO_LOGO_URL}
                  onError={handlePaoLogoError}
                  alt="ตราองค์การบริหารส่วนจังหวัดระยอง"
                  className="w-[58px] h-[58px] rounded-full overflow-hidden object-cover bg-white border border-amber-300 shadow-xs shrink-0"
                />
              </div>
              <h2 className="text-[clamp(1rem,2.5vw,1.5rem)] font-bold text-slate-900 tracking-tight whitespace-nowrap">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
              </h2>
              <p className="text-sm font-semibold text-slate-700">
                สังกัดองค์การบริหารส่วนจังหวัดระยอง (Rayong Provincial Administrative Organization)
              </p>
              <p className="text-xs text-slate-600 font-medium">
                รายงานทะเบียนประวัตินักศึกษาและบุคลากรทางการศึกษา (ควบคุมตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562)
              </p>
            </div>

            {/* Downloader Stamp Box */}
            <div className="relative z-20 my-6 p-4 bg-amber-50 border border-amber-300 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-bold text-amber-900">เอกสารควบคุม (Controlled Document): </span>
                <span className="text-amber-800">
                  ดาวน์โหลดโดย: {watermarkData?.downloader_name || currentUser.full_name} ({watermarkData?.downloader_position || currentUser.position_title})
                </span>
              </div>
              <div className="text-amber-800 font-mono text-[11px]">
                IP Address: {watermarkData?.ip_address || '127.0.0.1'} | {watermarkData?.timestamp_th || new Date().toLocaleString('th-TH')}
              </div>
            </div>

            {/* Sample Export Table */}
            <div className="relative z-20 overflow-x-auto my-6">
              <table className="w-full text-left text-xs border border-slate-300">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                  <tr>
                    <th className="p-3 border-r border-slate-300">ลำดับ</th>
                    <th className="p-3 border-r border-slate-300">รหัสประจำตัว</th>
                    <th className="p-3 border-r border-slate-300">ชื่อ - นามสกุล</th>
                    <th className="p-3 border-r border-slate-300">เลขบัตรประชาชน (Masked)</th>
                    <th className="p-3 border-r border-slate-300">สาขาวิชา / กลุ่มงาน</th>
                    <th className="p-3">สถานะความยินยอม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {personnelList.slice(0, 5).map((rec, idx) => (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="p-3 border-r border-slate-300 font-mono text-center">{idx + 1}</td>
                      <td className="p-3 border-r border-slate-300 font-mono">{rec.student_or_staff_id}</td>
                      <td className="p-3 border-r border-slate-300 font-semibold">{rec.full_name}</td>
                      <td className="p-3 border-r border-slate-300 font-mono text-slate-600">{rec.citizen_id_masked}</td>
                      <td className="p-3 border-r border-slate-300">{rec.department_or_faculty}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 text-[10px] bg-emerald-100 text-emerald-800 font-bold rounded">
                          ยินยอม (Consent)
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Statutory Legal Warning Footer */}
            <div className="relative z-20 pt-6 mt-8 border-t-2 border-slate-800 text-[11px] text-slate-600 space-y-1.5">
              <div className="flex items-center gap-2 text-red-700 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>คำเตือนทางกฎหมายตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562:</span>
              </div>
              <p className="leading-relaxed">
                เอกสารฉบับนี้มีข้อมูลส่วนบุคคลที่ได้รับการคุ้มครองตามกฎหมาย
                จัดทำขึ้นเพื่อการใช้งานภายในวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยองเท่านั้น
                ห้ามมิให้ผู้ใดคัดลอก ทำซ้ำ บันทึกภาพ เผยแพร่ หรือส่งต่อแก่บุคคลภายนอกโดยไม่ได้รับความยินยอมเป็นลายลักษณ์อักษร
                ผู้ใดฝ่าฝืนมีโทษปรับทางปกครองสูงสุด 5,000,000 บาท และโทษทางอาญาจำคุกสูงสุด 1 ปี หรือปรับสูงสุด 1,000,000 บาท
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: DATA SUBJECT RIGHTS (DSR) PORTAL & DPO REVIEW */}
      {/* ========================================================================= */}
      {activeTab === 'dsr' && (
        <div className="space-y-6">
          {/* Header & SLA Policy */}
          <div className="p-4 bg-white border border-slate-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-xl text-sky-700 shrink-0">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ศูนย์บริหารจัดการคำร้องขอใช้สิทธิ์ของเจ้าของข้อมูล (Data Subject Rights - DSR Portal)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                  รองรับสิทธิของนักเรียน นักศึกษา บุคลากร และศิษย์เก่า ทั้ง 5 ประการ: สิทธิเข้าถึง (ม.30),
                  สิทธิแก้ไขให้ถูกต้อง (ม.35), สิทธิขอลบหรือทำลาย (ม.33), สิทธิระงับการใช้ (ม.34) และสิทธิโอนย้าย (ม.31)
                  โดยมีกรอบระยะเวลา SLA ดำเนินการภายใน 30 วันตามกฎหมาย
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowNewDsrModal(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-all flex items-center gap-1.5 shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              ยื่นคำร้องใหม่
            </button>
          </div>

          {/* DSR Requests Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4">หมายเลขติดตาม / วันที่ยื่น</th>
                    <th className="py-3.5 px-4">ผู้ยื่นคำร้อง</th>
                    <th className="py-3.5 px-4">ประเภทสิทธิที่ขอใช้</th>
                    <th className="py-3.5 px-4">หัวข้อและเหตุผลประกอบ</th>
                    <th className="py-3.5 px-4">กรอบเวลา SLA (30 วัน)</th>
                    <th className="py-3.5 px-4">สถานะคำร้อง</th>
                    <th className="py-3.5 px-4 text-right">การพิจารณา DPO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dsrList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500">
                        ยังไม่มีคำร้อง DSR ในระบบ
                      </td>
                    </tr>
                  ) : (
                    dsrList.map((ticket) => {
                      const slaDate = new Date(ticket.sla_deadline);
                      const now = new Date();
                      const daysLeft = Math.ceil((slaDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

                      return (
                        <tr key={ticket.id} className="hover:bg-sky-50/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-mono font-bold text-slate-900 text-[13px]">
                              {ticket.ticket_number}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              <span>{new Date(ticket.submitted_at).toLocaleDateString('th-TH')}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{ticket.requester_name}</div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {ticket.citizen_id_masked}
                            </div>
                            <span className="inline-block mt-1 px-2 py-0.5 text-[9px] font-bold bg-slate-100 text-slate-700 border border-slate-200 rounded">
                              {ticket.requester_type}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border inline-block ${
                                ticket.request_type === 'ERASURE'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : ticket.request_type === 'ACCESS'
                                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                                  : ticket.request_type === 'RECTIFICATION'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-purple-50 text-purple-700 border-purple-200'
                              }`}
                            >
                              {ticket.request_type === 'ERASURE'
                                ? 'ขอลบ/ทำลาย (ม.33)'
                                : ticket.request_type === 'ACCESS'
                                ? 'ขอเข้าถึง/รับสำเนา (ม.30)'
                                : ticket.request_type === 'RECTIFICATION'
                                ? 'ขอแก้ไขข้อมูล (ม.35)'
                                : 'ขอโอนย้ายข้อมูล (ม.31)'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 max-w-sm">
                            <div className="font-semibold text-slate-900 line-clamp-1">{ticket.title}</div>
                            <div className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                              {ticket.description}
                            </div>
                            {ticket.dpo_decision_notes && (
                              <div className="mt-1 text-[10px] text-emerald-800 bg-emerald-50 p-1.5 rounded border border-emerald-200">
                                <strong>บันทึก DPO:</strong> {ticket.dpo_decision_notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span
                                className={`font-bold ${
                                  daysLeft <= 5
                                    ? 'text-rose-600'
                                    : daysLeft <= 15
                                    ? 'text-amber-600'
                                    : 'text-emerald-600'
                                }`}
                              >
                                {daysLeft > 0 ? `เหลือ ${daysLeft} วัน` : 'ครบกำหนดแล้ว'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              ครบ {new Date(ticket.sla_deadline).toLocaleDateString('th-TH')}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-1 text-[10px] font-bold rounded-md border inline-flex items-center gap-1 ${
                                ticket.status === 'PENDING_DPO_REVIEW'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : ticket.status === 'APPROVED'
                                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                                  : ticket.status === 'EXECUTED'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {ticket.status === 'PENDING_DPO_REVIEW' ? (
                                <>
                                  <Clock className="w-3 h-3" />
                                  <span>รอ DPO พิจารณา</span>
                                </>
                              ) : ticket.status === 'APPROVED' ? (
                                <>
                                  <CheckCircle className="w-3 h-3" />
                                  <span>อนุมัติคำร้อง</span>
                                </>
                              ) : ticket.status === 'EXECUTED' ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>ดำเนินการสำเร็จ</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3 h-3" />
                                  <span>ปฏิเสธคำร้อง</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {canManageDpo ? (
                              <button
                                onClick={() => {
                                  setReviewModalDsr(ticket);
                                  setDpoNotes(ticket.dpo_decision_notes || '');
                                }}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 text-[11px] font-semibold rounded-lg border border-slate-300 transition-colors inline-flex items-center gap-1"
                              >
                                <Sliders className="w-3.5 h-3.5 text-sky-600" />
                                <span>พิจารณาคำร้อง</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-500 italic">
                                รอ DPO ตรวจสอบ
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
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: COOKIE CONSENT LOGS (AUDIT PROOF) */}
      {/* ========================================================================= */}
      {activeTab === 'consent_logs' && (
        <div className="space-y-6">
          <div className="p-4 bg-white border border-slate-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 shrink-0">
                <Cookie className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  สมุดบันทึกประวัติความยินยอมคุกกี้ (Cookie Consent Audit Trail)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                  ตามมาตรา 19 แห่ง พ.ร.บ. PDPA ผู้ควบคุมข้อมูลส่วนบุคคลต้องสามารถแสดงหลักฐานได้ว่า
                  เจ้าของข้อมูลส่วนบุคคลได้ให้ความยินยอมโดยชอบด้วยกฎหมาย
                  ระบบจะบันทึกรหัสเซสชัน, IP Address, ตัวเลือกความยินยอม และ Timestamp ทุกครั้ง
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
              บันทึกทั้งหมด: <span className="text-slate-900 font-bold">{consentLogs.length}</span> รายการ
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4">วันที่ / เวลา</th>
                    <th className="py-3.5 px-4">Session ID</th>
                    <th className="py-3.5 px-4">IP Address ขาเข้า</th>
                    <th className="py-3.5 px-4">ประเภทการยินยอม</th>
                    <th className="py-3.5 px-4 text-center">Necessary (จำเป็น)</th>
                    <th className="py-3.5 px-4 text-center">Analytics (วิเคราะห์)</th>
                    <th className="py-3.5 px-4 text-center">Functional (ฟังก์ชัน)</th>
                    <th className="py-3.5 px-4">เบราว์เซอร์ (User-Agent)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {consentLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-amber-50/30 transition-colors">
                      <td className="py-3 px-4 text-slate-600">
                        {new Date(log.timestamp).toLocaleString('th-TH')}
                      </td>
                      <td className="py-3 px-4 text-emerald-700 font-semibold text-[11px]">{log.session_id}</td>
                      <td className="py-3 px-4 text-sky-700 font-semibold">{log.ip_address}</td>
                      <td className="py-3 px-4 font-sans">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded border ${
                            log.consent_type === 'ACCEPT_ALL'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : log.consent_type === 'REJECT_OPTIONAL'
                              ? 'bg-slate-100 text-slate-700 border-slate-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {log.consent_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-emerald-700 font-bold">✓ (เปิด)</span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {log.consent_settings.analytics ? (
                          <span className="text-emerald-700 font-bold">✓ (เปิด)</span>
                        ) : (
                          <span className="text-slate-400">✕ (ปิด)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {log.consent_settings.functional ? (
                          <span className="text-emerald-700 font-bold">✓ (เปิด)</span>
                        ) : (
                          <span className="text-slate-400">✕ (ปิด)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-[10px] max-w-xs truncate font-sans">
                        {log.user_agent}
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
      {/* MODAL: UNMASK CONFIRMATION (AUDIT WARNING) */}
      {/* ========================================================================= */}
      {unmaskModalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-rose-200 flex items-center gap-3 bg-rose-50">
              <div className="p-2 bg-rose-100 border border-rose-200 rounded-xl text-rose-700">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  คำเตือนการเข้าถึงข้อมูลอ่อนไหว (Unmask Warning)
                </h3>
                <p className="text-xs text-rose-700 font-semibold">
                  พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 มาตรา 26
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-700 leading-relaxed">
                ท่านกำลังจะเปิดดูเลขประจำตัวประชาชน 13 หลักและข้อมูลสุขภาพที่แท้จริงของ:
              </p>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="font-bold text-slate-900 text-sm">{unmaskModalRecord.full_name}</div>
                <div className="text-slate-600 mt-0.5">{unmaskModalRecord.student_or_staff_id} ({unmaskModalRecord.department_or_faculty})</div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 leading-relaxed">
                <strong>การแจ้งเตือนความรับผิด:</strong> การเปิดดูข้อมูลจะถูกบันทึกชื่อผู้ใช้งาน ({currentUser.full_name}),
                ตำแหน่ง, วันที่เวลา และ IP Address ลงใน System Audit Log แบบถาวร (Immutable) ทันที
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">ระบุเหตุผลความจำเป็นในการเข้าถึงข้อมูล:</label>
                <input
                  type="text"
                  value={unmaskReason}
                  onChange={(e) => setUnmaskReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  placeholder="เช่น ตรวจสอบความถูกต้องเพื่อส่งเอกสารราชการ อบจ."
                />
              </div>
            </div>

            <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
              <button
                onClick={() => setUnmaskModalRecord(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs rounded-lg transition-colors"
              >
                ยกเลิก
              </button>
              <button
                onClick={handleConfirmUnmask}
                disabled={unmaskingLoading}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
              >
                {unmaskingLoading ? 'กำลังบันทึก Log...' : 'ยืนยันการเปิดดูข้อมูล (Log Access)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: SUBMIT NEW DSR REQUEST */}
      {/* ========================================================================= */}
      {showNewDsrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-emerald-50/70">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-100 border border-emerald-200 rounded-xl text-emerald-700">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    ยื่นคำร้องขอใช้สิทธิ์ของเจ้าของข้อมูล (Data Subject Request)
                  </h3>
                  <p className="text-xs text-slate-600">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowNewDsrModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitNewDsr} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">ชื่อ - นามสกุล ผู้ร้อง *</label>
                  <input
                    type="text"
                    required
                    value={newDsrForm.requester_name}
                    onChange={(e) => setNewDsrForm({ ...newDsrForm, requester_name: e.target.value })}
                    placeholder="เช่น นายธนภัทร สุขสมบูรณ์"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">สถานะของผู้ร้อง *</label>
                  <select
                    value={newDsrForm.requester_type}
                    onChange={(e) => setNewDsrForm({ ...newDsrForm, requester_type: e.target.value as 'STUDENT' | 'ALUMNI' | 'TEACHER' | 'STAFF' | 'PARENT' | 'EXTERNAL' })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    <option value="STUDENT">นักศึกษาปัจจุบัน</option>
                    <option value="ALUMNI">ศิษย์เก่า (สำเร็จการศึกษาแล้ว)</option>
                    <option value="TEACHER">ครู / อาจารย์</option>
                    <option value="STAFF">บุคลากรทางการศึกษา</option>
                    <option value="PARENT">ผู้ปกครอง</option>
                    <option value="EXTERNAL">บุคคลภายนอก</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">เลขบัตรประชาชน 13 หลัก *</label>
                  <input
                    type="text"
                    required
                    maxLength={13}
                    value={newDsrForm.citizen_id}
                    onChange={(e) => setNewDsrForm({ ...newDsrForm, citizen_id: e.target.value })}
                    placeholder="1219900876451"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">อีเมลติดต่อ</label>
                  <input
                    type="email"
                    value={newDsrForm.email}
                    onChange={(e) => setNewDsrForm({ ...newDsrForm, email: e.target.value })}
                    placeholder="student@taksinrayong.ac.th"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700">เบอร์โทรศัพท์</label>
                  <input
                    type="tel"
                    value={newDsrForm.phone}
                    onChange={(e) => setNewDsrForm({ ...newDsrForm, phone: e.target.value })}
                    placeholder="0812345678"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">สิทธิที่ประสงค์จะใช้ตาม พ.ร.บ. PDPA *</label>
                <select
                  value={newDsrForm.request_type}
                  onChange={(e) => setNewDsrForm({ ...newDsrForm, request_type: e.target.value as DsrRequestType })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-medium"
                >
                  <option value="ERASURE">ขอลบหรือทำลายข้อมูลส่วนบุคคล (Right to Erasure / Right to be Forgotten - ม.33)</option>
                  <option value="ACCESS">ขอเข้าถึงและรับสำเนาข้อมูลส่วนบุคคล (Right of Access - ม.30)</option>
                  <option value="RECTIFICATION">ขอให้แก้ไขข้อมูลส่วนบุคคลให้ถูกต้องเป็นปัจจุบัน (Right to Rectification - ม.35)</option>
                  <option value="RESTRICT_PROCESSING">ขอให้ระงับการใช้ข้อมูลส่วนบุคคล (Right to Restriction of Processing - ม.34)</option>
                  <option value="DATA_PORTABILITY">ขอให้โอนย้ายข้อมูลส่วนบุคคลในรูปแบบดิจิทัล (Right to Data Portability - ม.31)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">หัวข้อคำร้อง *</label>
                <input
                  type="text"
                  required
                  value={newDsrForm.title}
                  onChange={(e) => setNewDsrForm({ ...newDsrForm, title: e.target.value })}
                  placeholder="เช่น ขอลบข้อมูลผลตรวจสุขภาพเดิมหลังสำเร็จการศึกษาครบ 3 ปี"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">รายละเอียดเหตุผลและความจำเป็น *</label>
                <textarea
                  required
                  rows={3}
                  value={newDsrForm.description}
                  onChange={(e) => setNewDsrForm({ ...newDsrForm, description: e.target.value })}
                  placeholder="ระบุรายละเอียดข้อมูลที่ต้องการให้ดำเนินการ และเหตุผลทางกฎหมาย..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white resize-none leading-relaxed"
                />
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-[11px] leading-relaxed">
                <strong>การคุ้มครองตาม SLA:</strong> วิทยาลัยฯ จะพิจารณาคำร้องและแจ้งผลให้ท่านทราบภายใน 30 วันนับแต่วันที่ได้รับคำร้องและหลักฐานครบถ้วนตามที่กฎหมายกำหนด
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowNewDsrModal(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs rounded-lg transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingDsr}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
                >
                  {submittingDsr ? 'กำลังส่งคำร้อง...' : 'ยื่นคำร้องอย่างเป็นทางการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DPO REVIEW AND DECISION */}
      {/* ========================================================================= */}
      {reviewModalDsr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-sky-50/70">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-sky-100 border border-sky-200 rounded-xl text-sky-700">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    พิจารณาคำร้อง DSR: {reviewModalDsr.ticket_number}
                  </h3>
                  <p className="text-xs text-slate-600">
                    เจ้าหน้าที่ DPO: {currentUser.full_name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setReviewModalDsr(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{reviewModalDsr.requester_name}</span>
                  <span className="text-slate-500 font-mono">{reviewModalDsr.citizen_id_masked}</span>
                </div>
                <div className="text-emerald-700 font-bold">{reviewModalDsr.title}</div>
                <p className="text-slate-700 text-[11px] leading-relaxed pt-1">
                  {reviewModalDsr.description}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700">
                  บันทึกความเห็นชอบทางกฎหมายของเจ้าหน้าที่ DPO:
                </label>
                <textarea
                  rows={3}
                  value={dpoNotes}
                  onChange={(e) => setDpoNotes(e.target.value)}
                  placeholder="ระบุข้อวินิจฉัย เช่น อนุมัติตามมาตรา 33 หรือปฏิเสธเนื่องจากต้องเก็บหลักฐานตามระเบียบกระทรวงศึกษาธิการ..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white resize-none"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => handleDpoAction('REJECTED')}
                  disabled={reviewingLoading}
                  className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  <span>ปฏิเสธคำร้อง</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDpoAction('APPROVED')}
                    disabled={reviewingLoading}
                    className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>อนุมัติคำร้อง</span>
                  </button>

                  {reviewModalDsr.request_type === 'ERASURE' && (
                    <button
                      type="button"
                      onClick={() => handleDpoAction('EXECUTED')}
                      disabled={reviewingLoading}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-sm transition-all flex items-center gap-1.5"
                      title="ทำลายและลบข้อมูลส่วนบุคคลทันทีตามคำร้อง"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>ดำเนินการลบข้อมูล (Execute)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
