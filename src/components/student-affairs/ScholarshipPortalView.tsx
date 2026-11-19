/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบยื่นขอทุนการศึกษา (Scholarship Portal)
 * ภายใต้กลุ่มงานพัฒนานักเรียน นักศึกษา และเชื่อมปุ่มทางลัดในหน้า Student Dashboard
 * - แสดงรายการทุนการศึกษา 5 ประเภท (ทุนขาดแคลนทุนทรัพย์, ทุนเรียนดี, ทุนความสามารถพิเศษ, ทุน กยศ., ทุนจากสถานประกอบการ)
 * - ฟอร์มยื่นใบสมัครออนไลน์ กรอกรายได้ครอบครัว แนบหลักฐานเอกสาร และติดตามสถานะการพิจารณาอนุมัติทุน
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type { EnrichedAuthUser } from '../../App.tsx';
import {
  GraduationCap,
  FileText,
  Upload,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  X,
  Plus,
  Send,
  FileDown,
  ClipboardCheck
} from 'lucide-react';

interface ScholarshipPortalViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

type ScholarshipCategory =
  | 'NEED_BASED'
  | 'ACADEMIC_EXCELLENCE'
  | 'SPECIAL_TALENT'
  | 'STUDENT_LOAN_SLF'
  | 'ENTERPRISE_SPONSOR';

type ScholarshipAppStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'INTERVIEW_SCHEDULED'
  | 'APPROVED'
  | 'REJECTED';

interface ScholarshipProgram {
  id: string;
  code: string;
  category: ScholarshipCategory;
  category_label: string;
  title: string;
  sponsor: string;
  amount_label: string;
  quota_total: number;
  quota_remaining: number;
  deadline_date: string;
  eligibility_criteria: string[];
  required_documents: string[];
  status: 'OPEN' | 'CLOSED';
  created_at: string;
}

interface UploadedEvidenceFile {
  label: string;
  file_name: string;
  size_label: string;
  data_url?: string | null;
}

interface ScholarshipApplication {
  id: string;
  app_code: string;
  scholarship_id: string;
  scholarship_title: string;
  scholarship_category: ScholarshipCategory;
  scholarship_category_label: string;
  student_code: string;
  student_name: string;
  study_level: string;
  major_name: string;
  gpa: string;
  phone: string;
  family_income_per_month: number;
  family_members_count: number;
  guardian_occupation: string;
  reason_statement: string;
  evidence_files: UploadedEvidenceFile[];
  status: ScholarshipAppStatus;
  reviewer_note?: string | null;
  submitted_by_user_id: string;
  submitted_at: string;
  updated_at: string;
}

const CATEGORY_TABS: { id: 'ALL' | ScholarshipCategory; label: string }[] = [
  { id: 'ALL', label: 'ทุนทั้งหมด' },
  { id: 'NEED_BASED', label: 'ทุนขาดแคลนทุนทรัพย์' },
  { id: 'ACADEMIC_EXCELLENCE', label: 'ทุนเรียนดี' },
  { id: 'SPECIAL_TALENT', label: 'ทุนความสามารถพิเศษ' },
  { id: 'STUDENT_LOAN_SLF', label: 'ทุน กยศ.' },
  { id: 'ENTERPRISE_SPONSOR', label: 'ทุนจากสถานประกอบการ' }
];

const STATUS_META: Record<ScholarshipAppStatus, { label: string; colorClass: string }> = {
  SUBMITTED: { label: 'ยื่นใบสมัครแล้ว', colorClass: 'text-sky-700 font-semibold' },
  UNDER_REVIEW: { label: 'อยู่ระหว่างพิจารณาคุณสมบัติ', colorClass: 'text-amber-700 font-semibold' },
  INTERVIEW_SCHEDULED: { label: 'นัดสัมภาษณ์', colorClass: 'text-indigo-700 font-semibold' },
  APPROVED: { label: 'อนุมัติทุนการศึกษา', colorClass: 'text-emerald-700 font-bold' },
  REJECTED: { label: 'ไม่ผ่านเกณฑ์พิจารณา', colorClass: 'text-rose-700 font-semibold' }
};

function formatThaiDate(dateStr: string): string {
  try {
    const d = dateStr.length === 10 ? new Date(`${dateStr}T00:00:00`) : new Date(dateStr);
    return d.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

export const ScholarshipPortalView: React.FC<ScholarshipPortalViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // ALL REACT HOOKS STRICTLY AT TOP LEVEL
  const [activeTab, setActiveTab] = useState<'CATALOG' | 'APPLICATIONS'>('CATALOG');
  const [programs, setPrograms] = useState<ScholarshipProgram[]>([]);
  const [applications, setApplications] = useState<ScholarshipApplication[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ScholarshipCategory>('ALL');
  const [appSearch, setAppSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState<'ALL' | ScholarshipAppStatus>('ALL');

  // Apply Modal State
  const [applyingProgram, setApplyingProgram] = useState<ScholarshipProgram | null>(null);
  const [studentCode, setStudentCode] = useState(
    currentUser.role_code === 'STUDENT' ? currentUser.username || '6720101001' : ''
  );
  const [studentName, setStudentName] = useState(
    currentUser.role_code === 'STUDENT' ? currentUser.full_name || '' : ''
  );
  const [studyLevel, setStudyLevel] = useState('ปวช. 1/1');
  const [majorName, setMajorName] = useState('สาขาวิชาช่างยนต์');
  const [gpa, setGpa] = useState('3.45');
  const [phone, setPhone] = useState('');
  const [familyIncome, setFamilyIncome] = useState('12000');
  const [familyMembers, setFamilyMembers] = useState('4');
  const [guardianOccupation, setGuardianOccupation] = useState('');
  const [reasonStatement, setReasonStatement] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<UploadedEvidenceFile[]>([]);
  const [submittingApp, setSubmittingApp] = useState(false);

  // Review Modal State (Staff / Admin)
  const [reviewingApp, setReviewingApp] = useState<ScholarshipApplication | null>(null);
  const [reviewStatus, setReviewStatus] = useState<ScholarshipAppStatus>('UNDER_REVIEW');
  const [reviewNote, setReviewNote] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // New Program Modal State (Staff / Admin)
  const [showAddProgramModal, setShowAddProgramModal] = useState(false);
  const [newProgCategory, setNewProgCategory] = useState<ScholarshipCategory>('NEED_BASED');
  const [newProgTitle, setNewProgTitle] = useState('');
  const [newProgSponsor, setNewProgSponsor] = useState('');
  const [newProgAmount, setNewProgAmount] = useState('5,000 บาท / ภาคเรียน');
  const [newProgQuota, setNewProgQuota] = useState('20');
  const [newProgDeadline, setNewProgDeadline] = useState('2026-12-30');
  const [newProgCriteria, setNewProgCriteria] = useState('');
  const [savingProg, setSavingProg] = useState(false);

  const isStaffReviewer = useMemo(() => {
    if (!currentUser || currentUser.login_mode === 'EXTERNAL_GUEST') return false;
    return !['STUDENT', 'PARENT'].includes(currentUser.role_code);
  }, [currentUser]);

  const fetchScholarships = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/student-affairs/scholarships');
      const json = await res.json();
      if (json.success && json.data) {
        setPrograms(Array.isArray(json.data.programs) ? json.data.programs : []);
        setApplications(Array.isArray(json.data.applications) ? json.data.applications : []);
      }
    } catch {
      onShowToast('ไม่สามารถโหลดข้อมูลระบบยื่นขอทุนการศึกษาได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchScholarships();
  }, [fetchScholarships]);

  const filteredPrograms = useMemo(() => {
    if (categoryFilter === 'ALL') return programs;
    return programs.filter((p) => p.category === categoryFilter);
  }, [programs, categoryFilter]);

  const filteredApplications = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return applications.filter((app) => {
      if (appStatusFilter !== 'ALL' && app.status !== appStatusFilter) return false;
      if (!q) return true;
      return (
        app.app_code.toLowerCase().includes(q) ||
        app.student_code.toLowerCase().includes(q) ||
        app.student_name.toLowerCase().includes(q) ||
        app.scholarship_title.toLowerCase().includes(q) ||
        app.scholarship_category_label.toLowerCase().includes(q)
      );
    });
  }, [applications, appSearch, appStatusFilter]);

  const approvedCount = useMemo(
    () => applications.filter((a) => a.status === 'APPROVED').length,
    [applications]
  );
  const pendingCount = useMemo(
    () =>
      applications.filter((a) =>
        ['SUBMITTED', 'UNDER_REVIEW', 'INTERVIEW_SCHEDULED'].includes(a.status)
      ).length,
    [applications]
  );

  // Handlers
  const openApplyModal = (prog: ScholarshipProgram) => {
    setApplyingProgram(prog);
    if (currentUser.role_code === 'STUDENT') {
      setStudentCode(currentUser.username || '6720101001');
      setStudentName(currentUser.full_name || '');
    }
    setEvidenceFiles([]);
  };

  const handleEvidenceFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.size > 3.8 * 1024 * 1024) {
      onShowToast('ไฟล์เอกสารต้องมีขนาดไม่เกิน 3.8 MB', 'error');
      return;
    }
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEvidenceFiles((prev) => [
          ...prev,
          {
            label: `เอกสารแนบ #${prev.length + 1}`,
            file_name: file.name,
            size_label: sizeLabel,
            data_url: reader.result as string
          }
        ]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingProgram) return;
    if (!studentCode.trim() || !studentName.trim()) {
      onShowToast('กรุณากรอกรหัสนักศึกษาและชื่อ-สกุลให้ครบถ้วน', 'error');
      return;
    }

    setSubmittingApp(true);
    try {
      const res = await fetch('/api/student-affairs/scholarships/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scholarship_id: applyingProgram.id,
          student_code: studentCode.trim(),
          student_name: studentName.trim(),
          study_level: studyLevel.trim(),
          major_name: majorName.trim(),
          gpa: gpa.trim(),
          phone: phone.trim(),
          family_income_per_month: Number(familyIncome) || 0,
          family_members_count: Number(familyMembers) || 1,
          guardian_occupation: guardianOccupation.trim(),
          reason_statement: reasonStatement.trim(),
          evidence_files: evidenceFiles
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ยื่นใบสมัครขอรับทุนการศึกษาไม่สำเร็จ');
      }
      setApplyingProgram(null);
      setReasonStatement('');
      setEvidenceFiles([]);
      setActiveTab('APPLICATIONS');
      onShowToast(`ยื่นใบสมัครทุนการศึกษาสำเร็จ รหัสใบสมัคร ${json.data.app_code}`);
      await fetchScholarships();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingApp) return;
    setSavingReview(true);
    try {
      const res = await fetch(
        `/api/student-affairs/scholarships/applications/${reviewingApp.id}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: reviewStatus,
            reviewer_note: reviewNote.trim()
          })
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกผลการพิจารณาไม่สำเร็จ');
      }
      setReviewingApp(null);
      onShowToast('อัปเดตสถานะการพิจารณาทุนการศึกษาเรียบร้อยแล้ว');
      await fetchScholarships();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSavingReview(false);
    }
  };

  const handleCreateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProgTitle.trim()) {
      onShowToast('กรุณาระบุชื่อทุนการศึกษา', 'error');
      return;
    }
    setSavingProg(true);
    try {
      const res = await fetch('/api/student-affairs/scholarships/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: newProgCategory,
          title: newProgTitle.trim(),
          sponsor: newProgSponsor.trim(),
          amount_label: newProgAmount.trim(),
          quota_total: Number(newProgQuota) || 15,
          deadline_date: newProgDeadline,
          eligibility_criteria: newProgCriteria
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ประกาศทุนใหม่ไม่สำเร็จ');
      setShowAddProgramModal(false);
      setNewProgTitle('');
      setNewProgSponsor('');
      setNewProgCriteria('');
      onShowToast('เปิดรับสมัครทุนการศึกษาใหม่เรียบร้อยแล้ว');
      await fetchScholarships();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSavingProg(false);
    }
  };

  const handleDownloadEvidence = (file: UploadedEvidenceFile) => {
    if (!file.data_url) {
      onShowToast(`ไฟล์ตัวอย่าง "${file.file_name}" ผ่านการตรวจสอบในแฟ้มเอกสารแล้ว`);
      return;
    }
    const a = document.createElement('a');
    a.href = file.data_url;
    a.download = file.file_name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              กลุ่มงานพัฒนานักเรียน นักศึกษา · งานแนะแนวอาชีพและจัดหางาน
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              ระบบยื่นขอทุนการศึกษา (Scholarship Portal)
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              ตรวจสอบรายการทุนการศึกษาครบทั้ง 5 ประเภท (ทุนขาดแคลนทุนทรัพย์, ทุนเรียนดี, ทุนความสามารถพิเศษ, ทุน กยศ. และทุนจากสถานประกอบการ) ยื่นใบสมัครออนไลน์ แนบหลักฐาน และติดตามผลการพิจารณาอนุมัติทุน
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={fetchScholarships}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรชข้อมูล</span>
            </button>
            {isStaffReviewer && (
              <button
                type="button"
                onClick={() => setShowAddProgramModal(true)}
                className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เปิดรับสมัครทุนใหม่</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100 tabular-nums">
          <div>
            <div className="text-xs text-slate-500">ทุนการศึกษาที่เปิดรับสมัคร</div>
            <div className="text-2xl font-bold text-slate-900 font-mono">{programs.length}</div>
            <div className="text-xs text-slate-500">ครอบคลุมครบ 5 ประเภททุน</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">ใบสมัครขอรับทุนทั้งหมด</div>
            <div className="text-2xl font-bold text-[#0F2C59] font-mono">{applications.length}</div>
            <div className="text-xs text-slate-500">ยื่นผ่านระบบออนไลน์</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">อยู่ระหว่างพิจารณา / สัมภาษณ์</div>
            <div className="text-2xl font-bold text-amber-700 font-mono">{pendingCount}</div>
            <div className="text-xs text-slate-500">ตรวจสอบคุณสมบัติและรายได้</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">อนุมัติทุนการศึกษาแล้ว</div>
            <div className="text-2xl font-bold text-emerald-700 font-mono">{approvedCount}</div>
            <div className="text-xs text-slate-500">ประกาศผลผู้มีสิทธิ์รับทุน</div>
          </div>
        </div>

        {/* Primary 2-Tab Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('CATALOG')}
            className={`px-4 py-2 rounded-md text-xs sm:text-sm font-semibold whitespace-nowrap flex items-center gap-2 cursor-pointer ${
              activeTab === 'CATALOG'
                ? 'bg-white text-[#0F2C59] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>1. รายการทุนการศึกษาที่เปิดรับ ({programs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('APPLICATIONS')}
            className={`px-4 py-2 rounded-md text-xs sm:text-sm font-semibold whitespace-nowrap flex items-center gap-2 cursor-pointer ${
              activeTab === 'APPLICATIONS'
                ? 'bg-white text-[#0F2C59] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>2. ติดตามสถานะการพิจารณาทุน ({applications.length})</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: รายการทุนการศึกษา 5 ประเภท                                     */}
      {/* ===================================================================== */}
      {activeTab === 'CATALOG' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {CATEGORY_TABS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-white text-[#0F2C59] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredPrograms.map((prog) => (
              <div
                key={prog.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 tabular-nums">
                        <span className="font-semibold text-[#0F2C59]">{prog.category_label}</span>
                        <span className="mx-1.5">·</span>
                        <span className="font-mono">{prog.code}</span>
                        <span className="mx-1.5">·</span>
                        <span className="text-rose-700 font-semibold">
                          ปิดรับสมัคร {formatThaiDate(prog.deadline_date)}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {prog.title}
                      </h3>
                      <p className="text-xs text-slate-600">ผู้สนับสนุนทุน: {prog.sponsor}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs tabular-nums">
                    <div>
                      <div className="text-slate-500">มูลค่าทุนการศึกษา</div>
                      <div className="font-bold text-emerald-700 mt-0.5">{prog.amount_label}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">จำนวนทุนคงเหลือ</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {prog.quota_remaining} / {prog.quota_total} ทุน
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-800">คุณสมบัติผู้มีสิทธิ์สมัคร</div>
                    <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4 leading-relaxed">
                      {prog.eligibility_criteria.map((crit, idx) => (
                        <li key={idx}>{crit}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-800">เอกสารหลักฐานประกอบการสมัคร</div>
                    <div className="text-xs text-slate-600 leading-relaxed">
                      {prog.required_documents.join(' · ')}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>เปิดรับสมัครออนไลน์</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => openApplyModal(prog)}
                    className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>ยื่นใบสมัครขอรับทุนนี้</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: ติดตามสถานะการพิจารณาอนุมัติทุน                                */}
      {/* ===================================================================== */}
      {activeTab === 'APPLICATIONS' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={appStatusFilter}
                onChange={(e) => setAppStatusFilter(e.target.value as 'ALL' | ScholarshipAppStatus)}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0F2C59]"
              >
                <option value="ALL">ทุกสถานะการพิจารณา</option>
                <option value="SUBMITTED">ยื่นใบสมัครแล้ว</option>
                <option value="UNDER_REVIEW">อยู่ระหว่างพิจารณาคุณสมบัติ</option>
                <option value="INTERVIEW_SCHEDULED">นัดสัมภาษณ์</option>
                <option value="APPROVED">อนุมัติทุนการศึกษา</option>
                <option value="REJECTED">ไม่ผ่านเกณฑ์พิจารณา</option>
              </select>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder="ค้นหารหัสใบสมัคร รหัสนักศึกษา ชื่อ-สกุล..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0F2C59]"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 tabular-nums">
                ทะเบียนใบสมัครและสถานะการพิจารณาทุนการศึกษา ({filteredApplications.length} รายการ)
              </h2>
            </div>

            {filteredApplications.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                ไม่พบใบสมัครขอรับทุนการศึกษาตามเงื่อนไขที่เลือก
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-3 px-4 w-36">รหัสใบสมัคร / วันที่</th>
                      <th className="py-3 px-4">ผู้สมัคร / สาขาวิชา</th>
                      <th className="py-3 px-4">ทุนที่สมัคร / รายได้ครอบครัว</th>
                      <th className="py-3 px-4">หลักฐานแนบ</th>
                      <th className="py-3 px-4 w-52">สถานะการพิจารณา</th>
                      {isStaffReviewer && <th className="py-3 px-4 w-28 text-right">พิจารณา</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredApplications.map((app) => {
                      const meta = STATUS_META[app.status];
                      return (
                        <tr key={app.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 align-top tabular-nums">
                            <div className="font-mono font-bold text-[#0F2C59]">{app.app_code}</div>
                            <div className="text-slate-500 mt-0.5">{formatThaiDate(app.submitted_at)}</div>
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <div className="font-semibold text-slate-900">{app.student_name}</div>
                            <div className="text-slate-500 tabular-nums mt-0.5">
                              รหัส {app.student_code} · {app.study_level} · {app.major_name} · GPA {app.gpa}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <div className="font-semibold text-slate-900">{app.scholarship_category_label}</div>
                            <div className="text-slate-600 line-clamp-1">{app.scholarship_title}</div>
                            <div className="text-slate-500 tabular-nums mt-0.5">
                              รายได้ครอบครัว {app.family_income_per_month.toLocaleString('th-TH')} บาท/เดือน (
                              {app.family_members_count} คน · {app.guardian_occupation})
                            </div>
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            {app.evidence_files.length === 0 ? (
                              <span className="text-slate-400">ไม่มีไฟล์แนบ</span>
                            ) : (
                              <div className="space-y-1">
                                {app.evidence_files.map((f, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleDownloadEvidence(f)}
                                    className="text-[#0F2C59] hover:underline flex items-center gap-1 cursor-pointer text-left"
                                  >
                                    <FileDown className="w-3 h-3 shrink-0" />
                                    <span className="truncate max-w-[160px]">{f.file_name}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <div className={meta.colorClass}>{meta.label}</div>
                            {app.reviewer_note && (
                              <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                {app.reviewer_note}
                              </div>
                            )}
                          </td>
                          {isStaffReviewer && (
                            <td className="py-3.5 px-4 align-top text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewingApp(app);
                                  setReviewStatus(app.status);
                                  setReviewNote(app.reviewer_note || '');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white font-semibold cursor-pointer"
                              >
                                พิจารณา
                              </button>
                            </td>
                          )}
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
      {/* MODAL 1: ฟอร์มยื่นใบสมัครขอรับทุนออนไลน์                              */}
      {/* ===================================================================== */}
      {applyingProgram && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setApplyingProgram(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs font-semibold text-[#0F2C59]">
                  {applyingProgram.category_label} · {applyingProgram.amount_label}
                </div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                  ยื่นใบสมัคร: {applyingProgram.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setApplyingProgram(null)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitApplication} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    รหัสนักศึกษา (10 หลัก) *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    placeholder="เช่น 6720101001"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ชื่อ-นามสกุล นักเรียน/นักศึกษา *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="ระบุคำนำหน้า ชื่อ-นามสกุล"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ระดับชั้น / ห้อง
                  </label>
                  <input
                    type="text"
                    value={studyLevel}
                    onChange={(e) => setStudyLevel(e.target.value)}
                    placeholder="ปวช. 1/1"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    สาขาวิชา
                  </label>
                  <input
                    type="text"
                    value={majorName}
                    onChange={(e) => setMajorName(e.target.value)}
                    placeholder="สาขาวิชาช่างยนต์"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เกรดเฉลี่ยสะสม (GPAX)
                  </label>
                  <input
                    type="text"
                    value={gpa}
                    onChange={(e) => setGpa(e.target.value)}
                    placeholder="3.50"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold text-slate-900">
                  ข้อมูลเศรษฐกิจและรายได้ครอบครัว
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      รายได้ครอบครัวรวม (บาท/เดือน) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={familyIncome}
                      onChange={(e) => setFamilyIncome(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      จำนวนสมาชิกในครอบครัว (คน)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={familyMembers}
                      onChange={(e) => setFamilyMembers(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      เบอร์โทรศัพท์ติดต่อ
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="08x-xxx-xxxx"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    อาชีพผู้ปกครอง
                  </label>
                  <input
                    type="text"
                    value={guardianOccupation}
                    onChange={(e) => setGuardianOccupation(e.target.value)}
                    placeholder="เช่น เกษตรกรรม, รับจ้างทั่วไป, พนักงานบริษัท"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  เหตุผลและความจำเป็นในการขอรับทุนการศึกษา *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reasonStatement}
                  onChange={(e) => setReasonStatement(e.target.value)}
                  placeholder="อธิบายสภาพครอบครัว ความตั้งใจในการเรียน หรือเหตุผลความจำเป็น..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>

              {/* Evidence File Upload */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-[#0F2C59]" />
                    <span>แนบไฟล์หลักฐานประกอบการสมัคร (PDF / รูปภาพ ไม่เกิน 3.8 MB)</span>
                  </div>
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>เพิ่มไฟล์เอกสาร</span>
                    <input
                      type="file"
                      accept="application/pdf,image/*"
                      onChange={handleEvidenceFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {evidenceFiles.length > 0 && (
                  <div className="space-y-1.5">
                    {evidenceFiles.map((f, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <span className="truncate font-medium text-slate-800">
                          {f.file_name} ({f.size_label})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setEvidenceFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-600 hover:underline cursor-pointer shrink-0 ml-2"
                        >
                          ลบ
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setApplyingProgram(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingApp}
                  className="px-5 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submittingApp ? 'กำลังส่งใบสมัคร...' : 'ยืนยันส่งใบสมัครขอรับทุน'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: พิจารณาอนุมัติทุน (Staff / Admin)                             */}
      {/* ===================================================================== */}
      {reviewingApp && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setReviewingApp(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="text-xs font-mono text-[#0F2C59] font-bold">
                  {reviewingApp.app_code}
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  พิจารณาทุน: {reviewingApp.student_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewingApp(null)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveReview} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  สถานะการพิจารณา
                </label>
                <select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as ScholarshipAppStatus)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  <option value="SUBMITTED">ยื่นใบสมัครแล้ว</option>
                  <option value="UNDER_REVIEW">อยู่ระหว่างพิจารณาคุณสมบัติ</option>
                  <option value="INTERVIEW_SCHEDULED">นัดสัมภาษณ์</option>
                  <option value="APPROVED">อนุมัติทุนการศึกษา</option>
                  <option value="REJECTED">ไม่ผ่านเกณฑ์พิจารณา</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  บันทึกผลการพิจารณา / กำหนดการนัดหมาย
                </label>
                <textarea
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReviewingApp(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingReview}
                  className="px-4 py-2 rounded-lg bg-[#0F2C59] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingReview ? 'กำลังบันทึก...' : 'บันทึกผลการพิจารณา'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: เปิดรับสมัครทุนใหม่ (Staff / Admin)                           */}
      {/* ===================================================================== */}
      {showAddProgramModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowAddProgramModal(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">เปิดรับสมัครทุนการศึกษาใหม่</h3>
              <button
                type="button"
                onClick={() => setShowAddProgramModal(false)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateProgram} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภททุน</label>
                  <select
                    value={newProgCategory}
                    onChange={(e) => setNewProgCategory(e.target.value as ScholarshipCategory)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="NEED_BASED">ทุนขาดแคลนทุนทรัพย์</option>
                    <option value="ACADEMIC_EXCELLENCE">ทุนเรียนดี</option>
                    <option value="SPECIAL_TALENT">ทุนความสามารถพิเศษ</option>
                    <option value="STUDENT_LOAN_SLF">ทุน กยศ.</option>
                    <option value="ENTERPRISE_SPONSOR">ทุนจากสถานประกอบการ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">วันปิดรับสมัคร</label>
                  <input
                    type="date"
                    value={newProgDeadline}
                    onChange={(e) => setNewProgDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อทุนการศึกษา *</label>
                <input
                  type="text"
                  required
                  value={newProgTitle}
                  onChange={(e) => setNewProgTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">หน่วยงานผู้สนับสนุน</label>
                  <input
                    type="text"
                    value={newProgSponsor}
                    onChange={(e) => setNewProgSponsor(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">มูลค่าทุน / จำนวนทุน</label>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newProgAmount}
                      onChange={(e) => setNewProgAmount(e.target.value)}
                      className="col-span-2 px-2.5 py-2 text-xs rounded-lg border border-slate-200"
                    />
                    <input
                      type="number"
                      min={1}
                      value={newProgQuota}
                      onChange={(e) => setNewProgQuota(e.target.value)}
                      className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  คุณสมบัติผู้สมัคร (1 บรรทัดต่อ 1 ข้อ)
                </label>
                <textarea
                  rows={3}
                  value={newProgCriteria}
                  onChange={(e) => setNewProgCriteria(e.target.value)}
                  placeholder="ระบุเกณฑ์คุณสมบัติผู้มีสิทธิ์ขอรับทุน..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddProgramModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingProg}
                  className="px-4 py-2 rounded-lg bg-[#0F2C59] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingProg ? 'กำลังบันทึก...' : 'ประกาศทุนการศึกษา'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
