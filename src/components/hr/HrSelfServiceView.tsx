/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบอัปเดตข้อมูลทะเบียนประวัติและบัญชีเงินเดือน (HR Self-Service)
 * - ครูและบุคลากรอัปเดตข้อมูลส่วนตัว: เลขที่บัญชีธนาคารเงินเดือน, เบอร์โทร, ที่อยู่ปัจจุบัน, ผู้ติดต่อฉุกเฉิน, วุฒิการศึกษาเพิ่มเติม
 * - เก็บประวัติการแก้ไข (Change Log) เปรียบเทียบค่าเดิม -> ค่าใหม่ และแจ้งเตือนงานบุคคลตรวจสอบความถูกต้อง
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserCog,
  Landmark,
  Phone,
  MapPin,
  ShieldAlert,
  GraduationCap,
  History,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Trash2,
  FileUp,
  Save,
  RefreshCw,
  ClipboardCheck,
  X,
  ArrowRight
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

interface HrUploadedFile {
  label: string;
  file_name: string;
  size_label: string;
  data_url?: string | null;
}

interface AdditionalEducationEntry {
  id: string;
  degree_level: string;
  major: string;
  institution: string;
  graduated_year: string;
  certificate_file?: HrUploadedFile | null;
}

interface StaffSelfServiceProfile {
  user_id: string;
  employee_code: string;
  full_name: string;
  position_title: string;
  department_name: string;
  bank_name: string;
  bank_branch: string;
  bank_account_no: string;
  bank_account_name: string;
  bookbank_file?: HrUploadedFile | null;
  phone: string;
  email: string;
  current_address: string;
  emergency_contact_name: string;
  emergency_contact_relation: string;
  emergency_contact_phone: string;
  additional_education: AdditionalEducationEntry[];
  last_updated_at: string;
  hr_verification_status: 'VERIFIED' | 'PENDING_HR_VERIFY' | 'NEEDS_REVISION';
}

interface ProfileFieldDiff {
  field_key: string;
  field_label: string;
  old_value: string;
  new_value: string;
}

interface HrSelfServiceChangeLog {
  id: string;
  log_code: string;
  user_id: string;
  employee_code: string;
  staff_name: string;
  department_name: string;
  changed_fields: ProfileFieldDiff[];
  staff_note?: string | null;
  status: 'PENDING_HR_VERIFY' | 'VERIFIED' | 'NEEDS_REVISION';
  hr_reviewer_name?: string | null;
  hr_review_note?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

interface HrSelfServiceViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const THAI_BANKS = [
  'ธนาคารกรุงไทย (KTB)',
  'ธนาคารออมสิน (GSB)',
  'ธนาคารกสิกรไทย (KBANK)',
  'ธนาคารไทยพาณิชย์ (SCB)',
  'ธนาคารกรุงเทพ (BBL)',
  'ธนาคารกรุงศรีอยุธยา (BAY)',
  'ธนาคารทหารไทยธนชาต (ttb)',
  'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.)'
];

const VERIFY_META: Record<
  'VERIFIED' | 'PENDING_HR_VERIFY' | 'NEEDS_REVISION',
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  VERIFIED: {
    label: 'งานบุคคลตรวจสอบแล้ว',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: CheckCircle2
  },
  PENDING_HR_VERIFY: {
    label: 'รอเจ้าหน้าที่งานบุคคลตรวจสอบ',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Clock
  },
  NEEDS_REVISION: {
    label: 'งานบุคคลขอให้ตรวจสอบแก้ไขเพิ่มเติม',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: AlertTriangle
  }
};

function formatDateTimeTh(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const HrSelfServiceView: React.FC<HrSelfServiceViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // All React Hooks strictly at top level
  const [activeSubTab, setActiveSubTab] = useState<'my_profile' | 'my_changelog' | 'hr_queue'>('my_profile');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [profile, setProfile] = useState<StaffSelfServiceProfile | null>(null);
  const [myChangeLogs, setMyChangeLogs] = useState<HrSelfServiceChangeLog[]>([]);
  const [allChangeLogs, setAllChangeLogs] = useState<HrSelfServiceChangeLog[]>([]);
  const [canVerifyHr, setCanVerifyHr] = useState(false);

  // Editable Form Fields
  const [bankName, setBankName] = useState(THAI_BANKS[0]);
  const [bankBranch, setBankBranch] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bookbankFile, setBookbankFile] = useState<HrUploadedFile | null>(null);

  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [currentAddress, setCurrentAddress] = useState('');

  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');

  const [educationList, setEducationList] = useState<AdditionalEducationEntry[]>([]);
  const [staffNote, setStaffNote] = useState('');

  // HR Verification Modal
  const [verifyingLog, setVerifyingLog] = useState<HrSelfServiceChangeLog | null>(null);
  const [verifyDecision, setVerifyDecision] = useState<'VERIFIED' | 'NEEDS_REVISION'>('VERIFIED');
  const [verifyNote, setVerifyNote] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [queueFilter, setQueueFilter] = useState<'ALL' | 'PENDING_HR_VERIFY' | 'VERIFIED' | 'NEEDS_REVISION'>('ALL');

  const hydrateForm = useCallback((p: StaffSelfServiceProfile) => {
    setBankName(p.bank_name || THAI_BANKS[0]);
    setBankBranch(p.bank_branch || '');
    setBankAccountNo(p.bank_account_no || '');
    setBankAccountName(p.bank_account_name || p.full_name || '');
    setBookbankFile(p.bookbank_file || null);
    setPhone(p.phone || '');
    setEmail(p.email || '');
    setCurrentAddress(p.current_address || '');
    setEmergencyName(p.emergency_contact_name || '');
    setEmergencyRelation(p.emergency_contact_relation || '');
    setEmergencyPhone(p.emergency_contact_phone || '');
    setEducationList(Array.isArray(p.additional_education) ? p.additional_education : []);
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/hr-portal/self-service');
      const json = await res.json();
      if (json?.success && json.data) {
        const myProf = json.data.my_profile as StaffSelfServiceProfile;
        setProfile(myProf);
        hydrateForm(myProf);
        setMyChangeLogs(Array.isArray(json.data.my_change_logs) ? json.data.my_change_logs : []);
        setCanVerifyHr(Boolean(json.data.can_verify_hr));
        setAllChangeLogs(Array.isArray(json.data.all_change_logs) ? json.data.all_change_logs : []);
      } else {
        onShowToast(json?.error || 'ไม่สามารถโหลดข้อมูล HR Self-Service ได้', 'error');
      }
    } catch {
      onShowToast('เชื่อมต่อเซิร์ฟเวอร์ HR Self-Service ไม่สำเร็จ', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [hydrateForm, onShowToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const pendingHrCount = useMemo(
    () => allChangeLogs.filter((l) => l.status === 'PENDING_HR_VERIFY').length,
    [allChangeLogs]
  );

  const filteredHrQueue = useMemo(() => {
    if (queueFilter === 'ALL') return allChangeLogs;
    return allChangeLogs.filter((l) => l.status === queueFilter);
  }, [allChangeLogs, queueFilter]);

  const handleBookbankUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onShowToast('ขนาดไฟล์ต้องไม่เกิน 4 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setBookbankFile({
        label: 'สำเนาหน้าสมุดบัญชีธนาคาร',
        file_name: file.name,
        size_label: formatFileSize(file.size),
        data_url: typeof reader.result === 'string' ? reader.result : null
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAddEducationRow = () => {
    setEducationList((prev) => [
      ...prev,
      {
        id: `edu-${Date.now()}`,
        degree_level: 'ปริญญาโท',
        major: '',
        institution: '',
        graduated_year: '2569',
        certificate_file: null
      }
    ]);
  };

  const handleUpdateEducationRow = (
    id: string,
    field: keyof Omit<AdditionalEducationEntry, 'id' | 'certificate_file'>,
    value: string
  ) => {
    setEducationList((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleEduCertUpload = (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onShowToast('ขนาดไฟล์วุฒิบัตรต้องไม่เกิน 4 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const uploaded: HrUploadedFile = {
        label: 'หลักฐานวุฒิการศึกษาเพิ่มเติม',
        file_name: file.name,
        size_label: formatFileSize(file.size),
        data_url: typeof reader.result === 'string' ? reader.result : null
      };
      setEducationList((prev) =>
        prev.map((row) => (row.id === id ? { ...row, certificate_file: uploaded } : row))
      );
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveEducationRow = (id: string) => {
    setEducationList((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch('/api/hr-portal/self-service/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bank_name: bankName,
          bank_branch: bankBranch,
          bank_account_no: bankAccountNo,
          bank_account_name: bankAccountName,
          bookbank_file: bookbankFile,
          phone,
          email,
          current_address: currentAddress,
          emergency_contact_name: emergencyName,
          emergency_contact_relation: emergencyRelation,
          emergency_contact_phone: emergencyPhone,
          additional_education: educationList,
          staff_note: staffNote
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setProfile(json.data.profile);
        setMyChangeLogs((prev) => [json.data.change_log, ...prev]);
        if (canVerifyHr) {
          setAllChangeLogs((prev) => [json.data.change_log, ...prev]);
        }
        setStaffNote('');
        onShowToast(
          `บันทึกการแก้ไขข้อมูลและแจ้งเตือนงานบุคคลเรียบร้อย (${json.data.change_log.log_code})`,
          'success'
        );
      } else {
        onShowToast(json?.error || 'ไม่สามารถบันทึกการเปลี่ยนแปลงได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเชื่อมต่อเพื่อบันทึกข้อมูล', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const openVerifyModal = (log: HrSelfServiceChangeLog) => {
    setVerifyingLog(log);
    setVerifyDecision('VERIFIED');
    setVerifyNote(log.hr_review_note || '');
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyingLog) return;
    setIsVerifying(true);
    try {
      const res = await fetch(`/api/hr-portal/self-service/change-logs/${verifyingLog.id}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: verifyDecision,
          hr_review_note: verifyNote
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setAllChangeLogs((prev) => prev.map((l) => (l.id === verifyingLog.id ? json.data : l)));
        setMyChangeLogs((prev) => prev.map((l) => (l.id === verifyingLog.id ? json.data : l)));
        if (profile && profile.user_id === verifyingLog.user_id) {
          setProfile({ ...profile, hr_verification_status: verifyDecision });
        }
        onShowToast(`บันทึกผลการตรวจสอบ ${verifyingLog.log_code} เรียบร้อยแล้ว`, 'success');
        setVerifyingLog(null);
      } else {
        onShowToast(json?.error || 'ไม่สามารถบันทึกผลการตรวจสอบได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการบันทึกผลการตรวจสอบ', 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  const currentStatusMeta = VERIFY_META[profile?.hr_verification_status || 'VERIFIED'];
  const CurrentStatusIcon = currentStatusMeta.icon;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0">
              <UserCog className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">
                กลุ่มงานบริหารทรัพยากร / งานบุคคล • บริการข้อมูลบุคลากรด้วยตนเอง
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                ระบบอัปเดตข้อมูลทะเบียนประวัติและบัญชีเงินเดือน (HR Self-Service)
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                ปรับปรุงเลขที่บัญชีธนาคารรับเงินเดือน เบอร์โทรศัพท์ ที่อยู่ปัจจุบัน ผู้ติดต่อฉุกเฉิน และวุฒิการศึกษาเพิ่มเติม พร้อมบันทึก Change Log แจ้งเตือนงานบุคคลตรวจสอบ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {profile && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${currentStatusMeta.badgeClass}`}
              >
                <CurrentStatusIcon className="w-4 h-4 shrink-0" />
                <span>{currentStatusMeta.label}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-emerald-800 hover:bg-slate-50 transition cursor-pointer"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Staff Identity Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-slate-500">ชื่อ-นามสกุลผู้ใช้งาน</div>
            <div className="text-sm font-extrabold text-slate-900 mt-1 truncate">
              {profile?.full_name || currentUser.full_name}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
              รหัสบุคลากร: {profile?.employee_code || currentUser.username}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-slate-500">ตำแหน่ง / สังกัด</div>
            <div className="text-sm font-bold text-slate-900 mt-1 truncate">
              {profile?.position_title || currentUser.position_title || 'ครู / บุคลากร'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              {profile?.department_name || currentUser.department?.name_th || 'กลุ่มงานบริหารทรัพยากร'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-slate-500">บัญชีเงินเดือนปัจจุบัน</div>
            <div className="text-sm font-extrabold text-slate-900 tabular-nums mt-1 truncate">
              {profile?.bank_account_no || 'ยังไม่ได้ระบุเลขบัญชี'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              {profile?.bank_name || THAI_BANKS[0]}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-slate-500">ประวัติการแก้ไขข้อมูลของฉัน</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {myChangeLogs.length} <span className="text-xs font-semibold text-slate-500">ครั้ง</span>
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              อัปเดตล่าสุด {profile ? formatDateTimeTh(profile.last_updated_at) : '—'}
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveSubTab('my_profile')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'my_profile'
                ? 'bg-emerald-800 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>อัปเดตข้อมูลทะเบียนประวัติและบัญชีเงินเดือน</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('my_changelog')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'my_changelog'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>ประวัติการแก้ไขของฉัน (Change Log: {myChangeLogs.length})</span>
          </button>

          {canVerifyHr && (
            <button
              type="button"
              onClick={() => setActiveSubTab('hr_queue')}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                activeSubTab === 'hr_queue'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>คิวตรวจสอบสำหรับงานบุคคล (รอตรวจ {pendingHrCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* SUB-TAB 1: EDIT MY PROFILE FORM */}
      {activeSubTab === 'my_profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-5">
          {/* Section A: Payroll Bank Account */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Landmark className="w-5 h-5 text-emerald-700" />
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  1. ข้อมูลบัญชีธนาคารสำหรับรับเงินเดือนและค่าตอบแทน
                </h2>
                <p className="text-xs text-slate-500">
                  กรุณาตรวจสอบเลขที่บัญชีให้ถูกต้องตรงตามหน้าสมุดบัญชีธนาคารเพื่อป้องกันความผิดพลาดในการโอนเงินเดือน
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">ธนาคาร</label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-600"
                >
                  {THAI_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">สาขาธนาคาร</label>
                <input
                  type="text"
                  value={bankBranch}
                  onChange={(e) => setBankBranch(e.target.value)}
                  placeholder="เช่น สาขาระยอง"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">เลขที่บัญชีธนาคารเงินเดือน</label>
                <input
                  type="text"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                  placeholder="เช่น 218-0-XXXXX-X"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ชื่อบัญชี (ตรงตามหน้าสมุดบัญชี)</label>
                <input
                  type="text"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="ชื่อ-นามสกุลเจ้าของบัญชี"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="pt-2">
              <div className="text-xs font-bold text-slate-700 mb-1.5">
                แนบไฟล์สำเนาหน้าสมุดบัญชีธนาคาร (Bookbank) เพื่อยืนยันกับงานการเงิน/งานบุคคล
              </div>
              {bookbankFile ? (
                <div className="inline-flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2 text-xs">
                  <FileUp className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-emerald-900">{bookbankFile.file_name}</span>
                  <span className="text-emerald-700">({bookbankFile.size_label})</span>
                  <button
                    type="button"
                    onClick={() => setBookbankFile(null)}
                    className="text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer transition">
                  <FileUp className="w-4 h-4 text-slate-500" />
                  <span>อัปโหลดภาพ/PDF หน้าสมุดบัญชีธนาคาร (≤ 4 MB)</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={handleBookbankUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Section B & C: Contact, Address & Emergency Contact */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Phone className="w-5 h-5 text-[#0F2C59]" />
                <h2 className="text-base font-extrabold text-slate-900">
                  2. เบอร์โทรศัพท์ติดต่อและที่อยู่ปัจจุบัน
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">เบอร์โทรศัพท์มือถือปัจจุบัน</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08X-XXX-XXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">อีเมลติดต่อ</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@trct.ac.th"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>ที่อยู่ปัจจุบันที่สามารถติดต่อได้</span>
                </label>
                <textarea
                  rows={3}
                  value={currentAddress}
                  onChange={(e) => setCurrentAddress(e.target.value)}
                  placeholder="บ้านเลขที่ หมู่ ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <ShieldAlert className="w-5 h-5 text-rose-600" />
                <h2 className="text-base font-extrabold text-slate-900">
                  3. ข้อมูลผู้ติดต่อกรณีฉุกเฉิน
                </h2>
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ชื่อ-นามสกุลผู้ติดต่อฉุกเฉิน</label>
                  <input
                    type="text"
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                    placeholder="เช่น นางสมหญิง รักดี"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ความสัมพันธ์</label>
                    <input
                      type="text"
                      value={emergencyRelation}
                      onChange={(e) => setEmergencyRelation(e.target.value)}
                      placeholder="เช่น คู่สมรส / บิดา / มารดา / พี่น้อง"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เบอร์โทรศัพท์ผู้ติดต่อฉุกเฉิน</label>
                    <input
                      type="tel"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="08X-XXX-XXXX"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    หมายเหตุถึงเจ้าหน้าที่งานบุคคล (ระบุเหตุผลการแก้ไข)
                  </label>
                  <input
                    type="text"
                    value={staffNote}
                    onChange={(e) => setStaffNote(e.target.value)}
                    placeholder="เช่น เปลี่ยนบัญชีรับเงินเดือนใหม่ / ย้ายที่อยู่ / สำเร็จการศึกษาเพิ่มเติม"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section D: Additional Education */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#0F2C59]" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    4. วุฒิการศึกษาเพิ่มเติม / อบรมคุณวุฒิวิชาชีพ
                  </h2>
                  <p className="text-xs text-slate-500">
                    เพิ่มวุฒิการศึกษาที่สำเร็จใหม่เพื่อปรับปรุงทะเบียนประวัติบุคลากร (ก.พ.7 / อปท.)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddEducationRow}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มรายการวุฒิการศึกษา</span>
              </button>
            </div>

            {educationList.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                ยังไม่มีรายการวุฒิการศึกษาเพิ่มเติม คลิกปุ่ม &ldquo;เพิ่มรายการวุฒิการศึกษา&rdquo; หากต้องการบันทึกวุฒิใหม่
              </div>
            ) : (
              <div className="space-y-3">
                {educationList.map((edu, index) => (
                  <div
                    key={edu.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-slate-800">วุฒิการศึกษาเพิ่มเติม #{index + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveEducationRow(edu.id)}
                        className="text-rose-600 hover:text-rose-800 inline-flex items-center gap-1 font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบรายการ</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">ระดับวุฒิ / ปริญญา</label>
                        <input
                          type="text"
                          value={edu.degree_level}
                          onChange={(e) => handleUpdateEducationRow(edu.id, 'degree_level', e.target.value)}
                          placeholder="เช่น ปริญญาโท (ค.อ.ม.)"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">สาขาวิชา</label>
                        <input
                          type="text"
                          value={edu.major}
                          onChange={(e) => handleUpdateEducationRow(edu.id, 'major', e.target.value)}
                          placeholder="เช่น บริหารการศึกษา"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">สถาบันการศึกษา</label>
                        <input
                          type="text"
                          value={edu.institution}
                          onChange={(e) => handleUpdateEducationRow(edu.id, 'institution', e.target.value)}
                          placeholder="ชื่อมหาวิทยาลัย"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">ปี พ.ศ. ที่สำเร็จ</label>
                        <input
                          type="text"
                          value={edu.graduated_year}
                          onChange={(e) => handleUpdateEducationRow(edu.id, 'graduated_year', e.target.value)}
                          placeholder="2568"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {edu.certificate_file ? (
                        <span className="text-emerald-800 font-bold">
                          แนบหลักฐานแล้ว: {edu.certificate_file.file_name} ({edu.certificate_file.size_label})
                        </span>
                      ) : (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700 cursor-pointer">
                          <FileUp className="w-3.5 h-3.5" />
                          <span>แนบสำเนาปริญญาบัตร / Transcript</span>
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            onChange={(e) => handleEduCertUpload(edu.id, e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="text-xs text-slate-500">
                ทุกการเปลี่ยนแปลงจะถูกบันทึกในประวัติการแก้ไข (Change Log) และแจ้งเตือนงานบุคคลตรวจสอบทันที
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-extrabold flex items-center gap-2 disabled:opacity-50 cursor-pointer transition"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'กำลังบันทึกและแจ้งเตือนงานบุคคล...' : 'บันทึกการอัปเดตข้อมูล'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* SUB-TAB 2: MY CHANGE LOG */}
      {activeSubTab === 'my_changelog' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-[#0F2C59]" />
              <span>ประวัติการแก้ไขข้อมูลทะเบียนประวัติของฉัน (Change Log)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงรายละเอียดข้อมูลก่อนและหลังการแก้ไข พร้อมสถานะการตรวจสอบจากเจ้าหน้าที่งานบุคคล
            </p>
          </div>

          {myChangeLogs.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              ยังไม่มีประวัติการแก้ไขข้อมูลในระบบ
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myChangeLogs.map((log) => {
                const meta = VERIFY_META[log.status];
                const Icon = meta.icon;
                return (
                  <div key={log.id} className="p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-[#0F2C59] tabular-nums">
                          {log.log_code}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 tabular-nums">{formatDateTimeTh(log.created_at)}</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold ${meta.badgeClass}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{meta.label}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {log.changed_fields.map((diff, i) => (
                        <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                          <div className="font-bold text-slate-800">{diff.field_label}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                            <span className="text-slate-500 line-through">{diff.old_value}</span>
                            <ArrowRight className="w-3 h-3 text-emerald-700 shrink-0" />
                            <span className="font-bold text-emerald-900">{diff.new_value}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {log.staff_note && (
                      <div className="text-slate-600">
                        <span className="font-bold text-slate-800">หมายเหตุผู้แก้ไข:</span> {log.staff_note}
                      </div>
                    )}
                    {log.hr_review_note && (
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 text-emerald-900">
                        <span className="font-bold">ความเห็นงานบุคคล ({log.hr_reviewer_name || 'เจ้าหน้าที่'}):</span>{' '}
                        {log.hr_review_note}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: HR VERIFICATION QUEUE (HR / ADMIN ONLY) */}
      {activeSubTab === 'hr_queue' && canVerifyHr && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-amber-600" />
                <span>คิวตรวจสอบการแก้ไขทะเบียนประวัติและบัญชีเงินเดือน (งานบุคคล)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ตรวจสอบความถูกต้องของข้อมูลที่ครูและบุคลากรยื่นแก้ไข เปรียบเทียบค่าเดิมกับค่าใหม่ และกดยืนยันปรับฐานข้อมูล
              </p>
            </div>

            <select
              value={queueFilter}
              onChange={(e) =>
                setQueueFilter(e.target.value as 'ALL' | 'PENDING_HR_VERIFY' | 'VERIFIED' | 'NEEDS_REVISION')
              }
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="ALL">แสดงทุกรายการ ({allChangeLogs.length})</option>
              <option value="PENDING_HR_VERIFY">รอตรวจสอบ ({pendingHrCount})</option>
              <option value="VERIFIED">ตรวจสอบแล้ว</option>
              <option value="NEEDS_REVISION">ขอแก้ไขเพิ่มเติม</option>
            </select>
          </div>

          {filteredHrQueue.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              ไม่มีรายการแก้ไขข้อมูลตามตัวกรองที่เลือก
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredHrQueue.map((log) => {
                const meta = VERIFY_META[log.status];
                const Icon = meta.icon;
                return (
                  <div key={log.id} className="p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-sm text-slate-900">{log.staff_name}</span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono font-bold text-[#0F2C59] tabular-nums">{log.log_code}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500">{log.department_name}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          แก้ไขเมื่อ {formatDateTimeTh(log.created_at)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold ${meta.badgeClass}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{meta.label}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => openVerifyModal(log)}
                          className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#163B75] text-white font-bold cursor-pointer whitespace-nowrap"
                        >
                          ตรวจสอบ / ยืนยัน
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {log.changed_fields.map((diff, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                          <div className="font-bold text-slate-800">{diff.field_label}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                            <span className="text-slate-500 line-through">{diff.old_value}</span>
                            <ArrowRight className="w-3 h-3 text-emerald-700 shrink-0" />
                            <span className="font-bold text-emerald-900">{diff.new_value}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {log.staff_note && (
                      <div className="text-slate-600">
                        <span className="font-bold text-slate-800">หมายเหตุจากบุคลากร:</span> {log.staff_note}
                      </div>
                    )}
                    {log.hr_review_note && (
                      <div className="text-emerald-800 font-medium">
                        บันทึกงานบุคคล ({log.hr_reviewer_name || 'HR'}): {log.hr_review_note}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* HR VERIFY MODAL */}
      {verifyingLog && canVerifyHr && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitVerification}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#0F2C59] tabular-nums">{verifyingLog.log_code}</div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ตรวจสอบข้อมูลของ {verifyingLog.staff_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyingLog(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {verifyingLog.changed_fields.map((d, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="font-bold text-slate-800">{d.field_label}</div>
                    <div className="text-[11px] mt-0.5">
                      <span className="text-slate-500 line-through">{d.old_value}</span> →{' '}
                      <span className="font-bold text-emerald-900">{d.new_value}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ผลการตรวจสอบของงานบุคคล</label>
                <select
                  value={verifyDecision}
                  onChange={(e) =>
                    setVerifyDecision(e.target.value === 'NEEDS_REVISION' ? 'NEEDS_REVISION' : 'VERIFIED')
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-600"
                >
                  <option value="VERIFIED">ตรวจสอบถูกต้อง — ยืนยันปรับฐานข้อมูลทะเบียนประวัติ/เงินเดือน</option>
                  <option value="NEEDS_REVISION">ขอให้บุคลากรตรวจสอบแก้ไขหรือแนบหลักฐานเพิ่มเติม</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">บันทึกความเห็นเจ้าหน้าที่งานบุคคล</label>
                <textarea
                  rows={3}
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                  placeholder="ระบุหมายเหตุการตรวจสอบหรือเอกสารที่ต้องการเพิ่มเติม..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVerifyingLog(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isVerifying}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {isVerifying ? 'กำลังบันทึก...' : 'ยืนยันผลการตรวจสอบ'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
