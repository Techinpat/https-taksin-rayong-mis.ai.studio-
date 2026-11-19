/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบรับสมัครนักศึกษาวิชาทหาร (รด.) — กลุ่มงานพัฒนานักเรียน นักศึกษา
 * 1. ฟอร์มสมัครเรียน รด. ชั้นปีที่ 1–3 และรายงานตัวเลื่อนชั้นปี + อัปโหลดเอกสาร 3 รายการ (บัตรประชาชน / ทะเบียนบ้าน / ใบรับรองแพทย์)
 * 2. ตารางตรวจสอบรายชื่อผู้ผ่านเกณฑ์ทดสอบสมรรถภาพร่างกาย (วิดพื้น / ลุกนั่ง / วิ่ง 800 ม.) + โมดัลบันทึกผลสำหรับผู้กำกับ นศท.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Shield,
  FileUp,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  RefreshCw,
  ClipboardCheck,
  UserPlus,
  Activity,
  FileText,
  X,
  Eye,
  Ruler,
  Shirt,
  Footprints,
  Award
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

export type RotcRegistrationType =
  | 'YEAR_1_NEW'
  | 'YEAR_2_PROMOTE'
  | 'YEAR_3_PROMOTE';

export type RotcFitnessStatus =
  | 'PENDING_TEST'
  | 'PASSED'
  | 'FAILED'
  | 'EXEMPT_PROMOTED';

interface UploadedEvidenceFile {
  label: string;
  file_name: string;
  size_label: string;
  data_url?: string | null;
}

interface RotcApplication {
  id: string;
  reg_code: string;
  registration_type: RotcRegistrationType;
  registration_type_label: string;
  student_code: string;
  full_name: string;
  citizen_id: string;
  birth_date: string;
  gender: 'ชาย' | 'หญิง';
  study_level: string;
  major_name: string;
  phone: string;
  guardian_phone: string;
  height_cm: number;
  weight_kg: number;
  chest_cm: number;
  uniform_shirt_size: string;
  uniform_pants_waist: string;
  boot_size_eu: string;
  id_card_doc?: UploadedEvidenceFile | null;
  house_reg_doc?: UploadedEvidenceFile | null;
  medical_cert_doc?: UploadedEvidenceFile | null;
  pushups_score?: number | null;
  situps_score?: number | null;
  run_800m_time?: string | null;
  fitness_status: RotcFitnessStatus;
  officer_note?: string | null;
  submitted_by_user_id: string;
  submitted_at: string;
  updated_at: string;
}

interface RotcRegistrationViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const REG_TYPE_OPTIONS: {
  id: RotcRegistrationType;
  title: string;
  subtitle: string;
  note: string;
}[] = [
  {
    id: 'YEAR_1_NEW',
    title: 'สมัครใหม่ ชั้นปีที่ 1',
    subtitle: 'ต้องเข้ารับการทดสอบสมรรถภาพร่างกาย 3 สถานี',
    note: 'วิดพื้น 22 ครั้ง/2 นาที • ลุกนั่ง 34 ครั้ง/2 นาที • วิ่ง 800 ม. ภายใน 3:15 นาที (เกณฑ์ชาย)'
  },
  {
    id: 'YEAR_2_PROMOTE',
    title: 'รายงานตัวเลื่อนชั้นปีที่ 2',
    subtitle: 'สำหรับ นศท. ที่สอบผ่านชั้นปีที่ 1 แล้ว',
    note: 'อัปเดตขนาดเครื่องแบบและแนบเอกสารยืนยันสิทธิ์รายงานตัวกับศูนย์ฝึก นศท. มทบ.14'
  },
  {
    id: 'YEAR_3_PROMOTE',
    title: 'รายงานตัวเลื่อนชั้นปีที่ 3',
    subtitle: 'สำหรับ นศท. ชั้นปีที่ 2 เพื่อฝึกภาคสนามเขาชนไก่',
    note: 'ตรวจสุขภาพและแนบใบรับรองแพทย์เพื่อเตรียมความพร้อมเข้าฝึกภาคสนาม'
  }
];

const FITNESS_STATUS_META: Record<
  RotcFitnessStatus,
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  PASSED: {
    label: 'ผ่านเกณฑ์ทดสอบสมรรถภาพ',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: CheckCircle2
  },
  EXEMPT_PROMOTED: {
    label: 'รายงานตัวเลื่อนชั้นปี (ผ่านสิทธิ์)',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: Award
  },
  PENDING_TEST: {
    label: 'รอทดสอบสมรรถภาพร่างกาย',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Clock
  },
  FAILED: {
    label: 'ไม่ผ่านเกณฑ์ / รอทดสอบซ่อม',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: XCircle
  }
};

function formatThaiDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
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

function maskCitizenIdDisplay(cid: string): string {
  const digits = cid.replace(/\D/g, '');
  if (digits.length < 13) return cid || '-';
  return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-XXXXX-${digits.slice(10, 12)}-${digits.slice(12)}`;
}

export const RotcRegistrationView: React.FC<RotcRegistrationViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // All React Hooks strictly at top level
  const [activeSubTab, setActiveSubTab] = useState<'register' | 'fitness_list'>('fitness_list');
  const [applications, setApplications] = useState<RotcApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filters for Fitness Verification Table
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | RotcRegistrationType>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | RotcFitnessStatus>('ALL');

  // Registration Form State
  const [regType, setRegType] = useState<RotcRegistrationType>('YEAR_1_NEW');
  const [studentCode, setStudentCode] = useState(
    currentUser.role_code === 'STUDENT' ? currentUser.username || '' : ''
  );
  const [fullName, setFullName] = useState(
    currentUser.role_code === 'STUDENT' ? currentUser.full_name || '' : ''
  );
  const [citizenId, setCitizenId] = useState('');
  const [birthDate, setBirthDate] = useState('2009-05-01');
  const [gender, setGender] = useState<'ชาย' | 'หญิง'>('ชาย');
  const [studyLevel, setStudyLevel] = useState('ปวช. 1/1');
  const [majorName, setMajorName] = useState('สาขาวิชาช่างยนต์');
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [heightCm, setHeightCm] = useState('170');
  const [weightKg, setWeightKg] = useState('60');
  const [chestCm, setChestCm] = useState('84');
  const [shirtSize, setShirtSize] = useState('L');
  const [pantsWaist, setPantsWaist] = useState('30');
  const [bootSizeEu, setBootSizeEu] = useState('42');

  // 3 Required Document Uploads
  const [idCardDoc, setIdCardDoc] = useState<UploadedEvidenceFile | null>(null);
  const [houseRegDoc, setHouseRegDoc] = useState<UploadedEvidenceFile | null>(null);
  const [medicalCertDoc, setMedicalCertDoc] = useState<UploadedEvidenceFile | null>(null);

  // Staff Fitness Scoring Modal & Detail Preview Modal
  const [scoringApp, setScoringApp] = useState<RotcApplication | null>(null);
  const [scorePushups, setScorePushups] = useState('');
  const [scoreSitups, setScoreSitups] = useState('');
  const [scoreRun800m, setScoreRun800m] = useState('');
  const [scoreStatus, setScoreStatus] = useState<RotcFitnessStatus>('PASSED');
  const [scoreNote, setScoreNote] = useState('');
  const [isSavingScore, setIsSavingScore] = useState(false);

  const [previewApp, setPreviewApp] = useState<RotcApplication | null>(null);

  const isStaffOfficer = useMemo(
    () => !['STUDENT', 'PARENT'].includes(currentUser.role_code) && currentUser.login_mode !== 'EXTERNAL_GUEST',
    [currentUser.role_code, currentUser.login_mode]
  );

  const loadRotcData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/student-affairs/rotc');
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        setApplications(json.data);
      } else {
        onShowToast(json?.error || 'ไม่สามารถโหลดข้อมูลสมัครนักศึกษาวิชาทหารได้', 'error');
      }
    } catch {
      onShowToast('เชื่อมต่อเซิร์ฟเวอร์ระบบ รด. ไม่สำเร็จ', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    void loadRotcData();
  }, [loadRotcData]);

  const bmiValue = useMemo(() => {
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!h || !w || h < 100) return null;
    const m = h / 100;
    return (w / (m * m)).toFixed(1);
  }, [heightCm, weightKg]);

  const summaryStats = useMemo(() => {
    const total = applications.length;
    const passed = applications.filter(
      (a) => a.fitness_status === 'PASSED' || a.fitness_status === 'EXEMPT_PROMOTED'
    ).length;
    const pending = applications.filter((a) => a.fitness_status === 'PENDING_TEST').length;
    const year1Count = applications.filter((a) => a.registration_type === 'YEAR_1_NEW').length;
    const promoteCount = applications.filter((a) => a.registration_type !== 'YEAR_1_NEW').length;
    return { total, passed, pending, year1Count, promoteCount };
  }, [applications]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (filterType !== 'ALL' && app.registration_type !== filterType) return false;
      if (filterStatus !== 'ALL' && app.fitness_status !== filterStatus) return false;
      if (!q) return true;
      return (
        app.reg_code.toLowerCase().includes(q) ||
        app.student_code.toLowerCase().includes(q) ||
        app.full_name.toLowerCase().includes(q) ||
        app.major_name.toLowerCase().includes(q) ||
        app.study_level.toLowerCase().includes(q)
      );
    });
  }, [applications, searchQuery, filterType, filterStatus]);

  const handleDocFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    label: string,
    setter: React.Dispatch<React.SetStateAction<UploadedEvidenceFile | null>>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onShowToast('ขนาดไฟล์ต้องไม่เกิน 4 MB กรุณาย่อขนาดไฟล์ก่อนอัปโหลด', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setter({
        label,
        file_name: file.name,
        size_label: formatFileSize(file.size),
        data_url: typeof reader.result === 'string' ? reader.result : null
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentCode.trim() || !fullName.trim() || !citizenId.trim()) {
      onShowToast('กรุณากรอกรหัสนักศึกษา ชื่อ-สกุล และเลขบัตรประชาชนให้ครบถ้วน', 'error');
      return;
    }
    if (Number(heightCm) < 120 || Number(weightKg) < 30) {
      onShowToast('กรุณาระบุส่วนสูง (ซม.) และน้ำหนัก (กก.) ที่ถูกต้อง', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/student-affairs/rotc/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registration_type: regType,
          student_code: studentCode.trim(),
          full_name: fullName.trim(),
          citizen_id: citizenId.trim(),
          birth_date: birthDate,
          gender,
          study_level: studyLevel.trim(),
          major_name: majorName.trim(),
          phone: phone.trim(),
          guardian_phone: guardianPhone.trim(),
          height_cm: Number(heightCm),
          weight_kg: Number(weightKg),
          chest_cm: Number(chestCm) || 0,
          uniform_shirt_size: shirtSize,
          uniform_pants_waist: pantsWaist,
          boot_size_eu: bootSizeEu,
          id_card_doc: idCardDoc,
          house_reg_doc: houseRegDoc,
          medical_cert_doc: medicalCertDoc
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setApplications((prev) => [json.data, ...prev]);
        onShowToast(
          `บันทึกใบสมัคร รด. เรียบร้อย (รหัสอ้างอิง ${json.data.reg_code})`,
          'success'
        );
        setCitizenId('');
        setIdCardDoc(null);
        setHouseRegDoc(null);
        setMedicalCertDoc(null);
        setActiveSubTab('fitness_list');
      } else {
        onShowToast(json?.error || 'ไม่สามารถส่งใบสมัคร รด. ได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเชื่อมต่อเพื่อบันทึกใบสมัคร รด.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openScoringModal = (app: RotcApplication) => {
    setScoringApp(app);
    setScorePushups(app.pushups_score != null ? String(app.pushups_score) : '');
    setScoreSitups(app.situps_score != null ? String(app.situps_score) : '');
    setScoreRun800m(app.run_800m_time || '');
    setScoreStatus(app.fitness_status);
    setScoreNote(app.officer_note || '');
  };

  const handleSaveFitnessScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scoringApp) return;
    setIsSavingScore(true);
    try {
      const res = await fetch(`/api/student-affairs/rotc/${scoringApp.id}/fitness`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pushups_score: scorePushups !== '' ? Number(scorePushups) : undefined,
          situps_score: scoreSitups !== '' ? Number(scoreSitups) : undefined,
          run_800m_time: scoreRun800m.trim(),
          fitness_status: scoreStatus,
          officer_note: scoreNote.trim()
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setApplications((prev) =>
          prev.map((item) => (item.id === scoringApp.id ? json.data : item))
        );
        onShowToast(`อัปเดตผลทดสอบสมรรถภาพของ ${scoringApp.full_name} เรียบร้อยแล้ว`, 'success');
        setScoringApp(null);
      } else {
        onShowToast(json?.error || 'ไม่สามารถบันทึกผลทดสอบสมรรถภาพได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการบันทึกผลทดสอบสมรรถภาพ', 'error');
    } finally {
      setIsSavingScore(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-800 text-white flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                กลุ่มงานพัฒนานักเรียน นักศึกษา • งานนักศึกษาวิชาทหาร (นศท.)
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                ระบบรับสมัครนักศึกษาวิชาทหาร (รด.)
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                รับสมัครชั้นปีที่ 1–3 รายงานตัวเลื่อนชั้นปี อัปโหลดหลักฐานประกอบการสมัคร และตรวจสอบรายชื่อผู้ผ่านเกณฑ์ทดสอบสมรรถภาพร่างกาย
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveSubTab('register')}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
                activeSubTab === 'register'
                  ? 'bg-emerald-800 text-white'
                  : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>ยื่นใบสมัคร / รายงานตัว รด.</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('fitness_list')}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
                activeSubTab === 'fitness_list'
                  ? 'bg-[#0F2C59] text-white'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>ตรวจรายชื่อผลทดสอบสมรรถภาพ</span>
            </button>

            <button
              type="button"
              onClick={() => void loadRotcData()}
              disabled={isLoading}
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-emerald-800 hover:bg-slate-50 transition cursor-pointer"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs font-medium text-slate-500">ผู้สมัครและรายงานตัวทั้งหมด</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              {summaryStats.total} <span className="text-xs font-semibold text-slate-500">คน</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
              ปี 1: {summaryStats.year1Count} • เลื่อนชั้นปี 2–3: {summaryStats.promoteCount}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="text-xs font-medium text-emerald-800">ผ่านเกณฑ์ / ได้สิทธิ์ขึ้นทะเบียน</div>
            <div className="text-2xl font-extrabold text-emerald-900 tabular-nums mt-1">
              {summaryStats.passed} <span className="text-xs font-semibold text-emerald-700">คน</span>
            </div>
            <div className="text-xs text-emerald-700 mt-0.5">ผ่านสมรรถภาพและรายงานตัวเลื่อนชั้น</div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <div className="text-xs font-medium text-amber-800">รอทดสอบสมรรถภาพร่างกาย</div>
            <div className="text-2xl font-extrabold text-amber-900 tabular-nums mt-1">
              {summaryStats.pending} <span className="text-xs font-semibold text-amber-700">คน</span>
            </div>
            <div className="text-xs text-amber-700 mt-0.5">นัดสอบสนามกีฬาวิทยาลัยฯ</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs font-medium text-slate-500">เกณฑ์ทดสอบ รด. ปี 1 (ชาย / หญิง)</div>
            <div className="text-xs font-bold text-slate-800 mt-1.5 leading-relaxed tabular-nums">
              วิดพื้น 22 / 15 ครั้ง • ลุกนั่ง 34 / 25 ครั้ง
              <br />
              วิ่ง 800 ม. ≤ 03:15 / 04:00 นาที
            </div>
          </div>
        </div>
      </div>

      {/* SUB-TAB 1: REGISTRATION FORM (YEAR 1–3 + PROMOTION + 3 DOCUMENTS) */}
      {activeSubTab === 'register' && (
        <form
          onSubmit={handleSubmitRegistration}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              แบบฟอร์มสมัครเรียนนักศึกษาวิชาทหาร (รด.) ชั้นปีที่ 1–3 และรายงานตัวเลื่อนชั้นปี
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              กรุณากรอกข้อมูลให้ตรงตามทะเบียนราษฎรและแนบเอกสารประกอบ 3 รายการ (ไฟล์ PDF, JPG หรือ PNG ขนาดไม่เกิน 4 MB)
            </p>
          </div>

          {/* Step 1: Select Registration Type */}
          <div className="space-y-2.5">
            <label className="block text-sm font-bold text-slate-800">
              1. ประเภทการสมัคร / ชั้นปีนักศึกษาวิชาทหาร <span className="text-rose-600">*</span>
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {REG_TYPE_OPTIONS.map((opt) => {
                const selected = regType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRegType(opt.id)}
                    className={`text-left p-4 rounded-xl border transition cursor-pointer ${
                      selected
                        ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-slate-900">{opt.title}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'border-emerald-700 bg-emerald-700' : 'border-slate-300'
                        }`}
                      >
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-emerald-800 mt-1">{opt.subtitle}</div>
                    <div className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">{opt.note}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Personal & Academic Information */}
          <div className="space-y-3">
            <div className="text-sm font-bold text-slate-800">
              2. ข้อมูลส่วนตัวและข้อมูลการศึกษา
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  รหัสนักศึกษา <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="เช่น 6720101001"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  คำนำหน้า ชื่อ-นามสกุล <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="เช่น นายสมชาย รักเรียน"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  เลขประจำตัวประชาชน 13 หลัก <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={13}
                  value={citizenId}
                  onChange={(e) => setCitizenId(e.target.value.replace(/\D/g, ''))}
                  placeholder="1219900XXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">วัน/เดือน/ปีเกิด</label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">เพศ</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value === 'หญิง' ? 'หญิง' : 'ชาย')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-600"
                >
                  <option value="ชาย">ชาย (นศท. ชาย)</option>
                  <option value="หญิง">หญิง (นศท. หญิง)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ระดับชั้น / ห้อง</label>
                <input
                  type="text"
                  value={studyLevel}
                  onChange={(e) => setStudyLevel(e.target.value)}
                  placeholder="เช่น ปวช. 1/1"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">สาขาวิชา / แผนกวิชา</label>
                <input
                  type="text"
                  value={majorName}
                  onChange={(e) => setMajorName(e.target.value)}
                  placeholder="เช่น สาขาวิชาช่างยนต์"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์โทรศัพท์นักศึกษา</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08X-XXX-XXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์โทรศัพท์ผู้ปกครอง</label>
                <input
                  type="tel"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="08X-XXX-XXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Physical Measurements & Uniform Sizing */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Ruler className="w-4 h-4 text-emerald-700" />
                <span>3. ข้อมูลสรีระร่างกายและขนาดเครื่องแบบ นศท.</span>
              </div>
              {bmiValue && (
                <div className="text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-lg tabular-nums">
                  ค่าดัชนีมวลกาย (BMI): {bmiValue}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ส่วนสูง (ซม.) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={120}
                  max={220}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  น้ำหนัก (กก.) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={30}
                  max={160}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">รอบอก (ซม.)</label>
                <input
                  type="number"
                  min={50}
                  max={150}
                  value={chestCm}
                  onChange={(e) => setChestCm(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Shirt className="w-3.5 h-3.5 text-slate-400" />
                  <span>ไซซ์เสื้อฝึก</span>
                </label>
                <select
                  value={shirtSize}
                  onChange={(e) => setShirtSize(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-600"
                >
                  {['SS', 'S', 'M', 'L', 'XL', '2XL', '3XL'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">รอบเอวกางเกง (นิ้ว)</label>
                <input
                  type="text"
                  value={pantsWaist}
                  onChange={(e) => setPantsWaist(e.target.value)}
                  placeholder="30"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Footprints className="w-3.5 h-3.5 text-slate-400" />
                  <span>รองเท้าคอมแบท (EU)</span>
                </label>
                <select
                  value={bootSizeEu}
                  onChange={(e) => setBootSizeEu(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white tabular-nums focus:outline-none focus:border-emerald-600"
                >
                  {['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'].map((s) => (
                    <option key={s} value={s}>
                      เบอร์ {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Step 4: Upload 3 Required Documents */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FileUp className="w-4 h-4 text-emerald-700" />
              <span>4. อัปโหลดเอกสารประกอบการสมัคร รด. (3 รายการ)</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Doc 1: ID Card */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-slate-900">1) สำเนาบัตรประจำตัวประชาชน</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    รับรองสำเนาถูกต้องพร้อมลงชื่อ (PDF / JPG / PNG)
                  </p>
                </div>
                {idCardDoc ? (
                  <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-900 truncate">{idCardDoc.file_name}</div>
                      <div className="text-[11px] text-emerald-700">{idCardDoc.size_label}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIdCardDoc(null)}
                      className="text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="w-full py-2 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 text-center cursor-pointer transition">
                    เลือกไฟล์สำเนาบัตรประชาชน
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => handleDocFileChange(e, 'สำเนาบัตรประชาชน', setIdCardDoc)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Doc 2: House Registration */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-slate-900">2) สำเนาทะเบียนบ้าน</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    หน้าที่มีรายชื่อผู้สมัครชัดเจน (PDF / JPG / PNG)
                  </p>
                </div>
                {houseRegDoc ? (
                  <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-900 truncate">{houseRegDoc.file_name}</div>
                      <div className="text-[11px] text-emerald-700">{houseRegDoc.size_label}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHouseRegDoc(null)}
                      className="text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="w-full py-2 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 text-center cursor-pointer transition">
                    เลือกไฟล์สำเนาทะเบียนบ้าน
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => handleDocFileChange(e, 'สำเนาทะเบียนบ้าน', setHouseRegDoc)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Doc 3: Medical Certificate */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-slate-900">3) ใบรับรองแพทย์</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    ตรวจสุขภาพร่างกายแข็งแรง ไม่เป็นโรคต้องห้ามฝึก รด.
                  </p>
                </div>
                {medicalCertDoc ? (
                  <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-900 truncate">{medicalCertDoc.file_name}</div>
                      <div className="text-[11px] text-emerald-700">{medicalCertDoc.size_label}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMedicalCertDoc(null)}
                      className="text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="w-full py-2 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 text-center cursor-pointer transition">
                    เลือกไฟล์ใบรับรองแพทย์
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => handleDocFileChange(e, 'ใบรับรองแพทย์', setMedicalCertDoc)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActiveSubTab('fitness_list')}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              กลับไปหน้ารายชื่อผู้สมัคร
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-extrabold flex items-center gap-2 disabled:opacity-50 cursor-pointer transition"
            >
              <Shield className="w-4 h-4" />
              <span>{isSubmitting ? 'กำลังบันทึกใบสมัคร...' : 'ยืนยันส่งใบสมัคร รด.'}</span>
            </button>
          </div>
        </form>
      )}

      {/* SUB-TAB 2: PHYSICAL FITNESS TEST VERIFICATION TABLE */}
      {activeSubTab === 'fitness_list' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-700" />
                <span>ตารางตรวจสอบรายชื่อผู้ผ่านเกณฑ์ทดสอบสมรรถภาพร่างกาย (รด.)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ค้นหาด้วยรหัสนักศึกษา ชื่อ-สกุล หรือเลขที่ใบสมัคร เพื่อตรวจสอบความครบถ้วนของเอกสารและผลทดสอบทั้ง 3 สถานี
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหารหัส นศ. / ชื่อ-สกุล..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs w-56 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as 'ALL' | RotcRegistrationType)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:border-emerald-600"
              >
                <option value="ALL">ทุกชั้นปี รด.</option>
                <option value="YEAR_1_NEW">สมัครใหม่ ชั้นปีที่ 1</option>
                <option value="YEAR_2_PROMOTE">รายงานตัวเลื่อนชั้นปีที่ 2</option>
                <option value="YEAR_3_PROMOTE">รายงานตัวเลื่อนชั้นปีที่ 3</option>
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as 'ALL' | RotcFitnessStatus)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:border-emerald-600"
              >
                <option value="ALL">ทุกสถานะสมรรถภาพ</option>
                <option value="PASSED">ผ่านเกณฑ์ทดสอบสมรรถภาพ</option>
                <option value="EXEMPT_PROMOTED">รายงานตัวเลื่อนชั้นปี (ผ่านสิทธิ์)</option>
                <option value="PENDING_TEST">รอทดสอบสมรรถภาพร่างกาย</option>
                <option value="FAILED">ไม่ผ่านเกณฑ์ / รอสอบซ่อม</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[960px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">เลขที่สมัคร / นักศึกษา</th>
                  <th className="py-3 px-4">ประเภท / ชั้นปี</th>
                  <th className="py-3 px-4">เอกสาร 3 รายการ</th>
                  <th className="py-3 px-4 text-center">วิดพื้น (ครั้ง)</th>
                  <th className="py-3 px-4 text-center">ลุกนั่ง (ครั้ง)</th>
                  <th className="py-3 px-4 text-center">วิ่ง 800 ม.</th>
                  <th className="py-3 px-4">ผลการพิจารณาสมรรถภาพ</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      กำลังโหลดรายชื่อนักศึกษาวิชาทหาร...
                    </td>
                  </tr>
                ) : filteredApplications.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      ไม่พบรายชื่อผู้สมัครที่ตรงกับเงื่อนไขการค้นหา
                    </td>
                  </tr>
                ) : (
                  filteredApplications.map((app) => {
                    const meta = FITNESS_STATUS_META[app.fitness_status];
                    const StatusIcon = meta.icon;
                    const docCount = [
                      app.id_card_doc,
                      app.house_reg_doc,
                      app.medical_cert_doc
                    ].filter(Boolean).length;

                    return (
                      <tr key={app.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{app.full_name}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {app.reg_code} • รหัส {app.student_code} • {app.study_level}
                          </div>
                          <div className="text-[11px] text-slate-500">{app.major_name}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-800">{app.registration_type_label}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            สูง {app.height_cm} ซม. / หนัก {app.weight_kg} กก. • เสื้อ {app.uniform_shirt_size}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-700 tabular-nums">
                            <FileText className="w-3.5 h-3.5 text-emerald-700" />
                            <span>แนบแล้ว {docCount}/3 รายการ</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {app.id_card_doc ? 'บัตร ปชช.' : 'ขาดบัตรฯ'} •{' '}
                            {app.house_reg_doc ? 'ทะเบียนบ้าน' : 'ขาดทะเบียนบ้าน'} •{' '}
                            {app.medical_cert_doc ? 'ใบรับรองแพทย์' : 'ขาดใบแพทย์'}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-center font-bold text-slate-800 tabular-nums">
                          {app.pushups_score != null ? app.pushups_score : '—'}
                        </td>

                        <td className="py-3.5 px-4 text-center font-bold text-slate-800 tabular-nums">
                          {app.situps_score != null ? app.situps_score : '—'}
                        </td>

                        <td className="py-3.5 px-4 text-center font-bold text-slate-800 tabular-nums">
                          {app.run_800m_time || '—'}
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                          >
                            <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{meta.label}</span>
                          </span>
                          {app.officer_note && (
                            <div className="text-[11px] text-slate-500 mt-1 max-w-xs line-clamp-2">
                              {app.officer_note}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewApp(app)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>ดูข้อมูล</span>
                            </button>
                            {isStaffOfficer && (
                              <button
                                type="button"
                                onClick={() => openScoringModal(app)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#163B75] text-white font-bold cursor-pointer"
                              >
                                บันทึกผลสอบ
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
      )}

      {/* DETAIL MODAL */}
      {previewApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-emerald-700 tabular-nums">{previewApp.reg_code}</div>
                <h3 className="text-base font-extrabold text-slate-900">{previewApp.full_name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewApp(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-4 border border-slate-100">
                <div>
                  <div className="text-slate-500">ประเภทสมัคร</div>
                  <div className="font-bold text-slate-900 mt-0.5">{previewApp.registration_type_label}</div>
                </div>
                <div>
                  <div className="text-slate-500">รหัสนักศึกษา</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">{previewApp.student_code}</div>
                </div>
                <div>
                  <div className="text-slate-500">เลขบัตรประชาชน</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    {maskCitizenIdDisplay(previewApp.citizen_id)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">ชั้น / สาขาวิชา</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {previewApp.study_level} • {previewApp.major_name}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">สรีระ (สูง/หนัก/อก)</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    {previewApp.height_cm} ซม. / {previewApp.weight_kg} กก. / {previewApp.chest_cm} ซม.
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">เครื่องแบบ (เสื้อ/เอว/รองเท้า)</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    เสื้อ {previewApp.uniform_shirt_size} / เอว {previewApp.uniform_pants_waist}" / คอมแบท {previewApp.boot_size_eu}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-slate-800">หลักฐานเอกสารแนบ</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { title: 'สำเนาบัตรประชาชน', doc: previewApp.id_card_doc },
                    { title: 'สำเนาทะเบียนบ้าน', doc: previewApp.house_reg_doc },
                    { title: 'ใบรับรองแพทย์', doc: previewApp.medical_cert_doc }
                  ].map((item) => (
                    <div
                      key={item.title}
                      className={`p-3 rounded-xl border ${
                        item.doc
                          ? 'border-emerald-200 bg-emerald-50/50'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="font-bold text-slate-800">{item.title}</div>
                      {item.doc ? (
                        <div className="mt-1">
                          <div className="text-emerald-800 truncate">{item.doc.file_name}</div>
                          <div className="text-[11px] text-slate-500">{item.doc.size_label}</div>
                          {item.doc.data_url && (
                            <a
                              href={item.doc.data_url}
                              download={item.doc.file_name}
                              className="inline-block mt-1.5 text-[11px] font-bold text-[#0F2C59] underline"
                            >
                              ดาวน์โหลดไฟล์แนบ
                            </a>
                          )}
                        </div>
                      ) : (
                        <div className="text-slate-400 mt-1">ยังไม่ได้แนบไฟล์</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="font-bold text-slate-800">ผลการทดสอบสมรรถภาพร่างกาย</div>
                <div className="grid grid-cols-3 gap-3 text-center tabular-nums">
                  <div className="p-2.5 rounded-lg bg-slate-50">
                    <div className="text-slate-500">วิดพื้น</div>
                    <div className="text-base font-extrabold text-slate-900 mt-0.5">
                      {previewApp.pushups_score != null ? `${previewApp.pushups_score} ครั้ง` : '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50">
                    <div className="text-slate-500">ลุกนั่ง</div>
                    <div className="text-base font-extrabold text-slate-900 mt-0.5">
                      {previewApp.situps_score != null ? `${previewApp.situps_score} ครั้ง` : '—'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50">
                    <div className="text-slate-500">วิ่ง 800 ม.</div>
                    <div className="text-base font-extrabold text-slate-900 mt-0.5">
                      {previewApp.run_800m_time || '—'}
                    </div>
                  </div>
                </div>
                {previewApp.officer_note && (
                  <div className="text-slate-600 pt-1">
                    <span className="font-bold text-slate-800">หมายเหตุผู้กำกับ นศท.:</span> {previewApp.officer_note}
                  </div>
                )}
                <div className="text-[11px] text-slate-400 tabular-nums">
                  ยื่นสมัครเมื่อ {formatThaiDateTime(previewApp.submitted_at)} • อัปเดตล่าสุด {formatThaiDateTime(previewApp.updated_at)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAFF FITNESS SCORING MODAL */}
      {scoringApp && isStaffOfficer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveFitnessScore}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#0F2C59]">บันทึกผลทดสอบสมรรถภาพร่างกาย รด.</div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {scoringApp.full_name} ({scoringApp.student_code})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScoringApp(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">วิดพื้น (ครั้ง/2 นาที)</label>
                  <input
                    type="number"
                    min={0}
                    max={150}
                    value={scorePushups}
                    onChange={(e) => setScorePushups(e.target.value)}
                    placeholder="22"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ลุกนั่ง (ครั้ง/2 นาที)</label>
                  <input
                    type="number"
                    min={0}
                    max={150}
                    value={scoreSitups}
                    onChange={(e) => setScoreSitups(e.target.value)}
                    placeholder="34"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">วิ่ง 800 ม. (นาที:วินาที)</label>
                  <input
                    type="text"
                    value={scoreRun800m}
                    onChange={(e) => setScoreRun800m(e.target.value)}
                    placeholder="03:05"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">สรุปผลการพิจารณาสมรรถภาพ</label>
                <select
                  value={scoreStatus}
                  onChange={(e) => setScoreStatus(e.target.value as RotcFitnessStatus)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-600"
                >
                  <option value="PASSED">ผ่านเกณฑ์ทดสอบสมรรถภาพ</option>
                  <option value="EXEMPT_PROMOTED">รายงานตัวเลื่อนชั้นปี (ผ่านสิทธิ์ขึ้นทะเบียน)</option>
                  <option value="PENDING_TEST">รอทดสอบสมรรถภาพร่างกาย</option>
                  <option value="FAILED">ไม่ผ่านเกณฑ์ / นัดทดสอบซ่อม</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">หมายเหตุผู้กำกับ นศท.</label>
                <textarea
                  rows={3}
                  value={scoreNote}
                  onChange={(e) => setScoreNote(e.target.value)}
                  placeholder="ระบุคำแนะนำหรือกำหนดการรับชุดฝึก/ขึ้นทะเบียน มทบ.14..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setScoringApp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingScore}
                  className="px-5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {isSavingScore ? 'กำลังบันทึก...' : 'บันทึกผลทดสอบสมรรถภาพ'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
