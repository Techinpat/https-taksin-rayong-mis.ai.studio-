/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบรับสมัครบุคลากรออนไลน์ (E-Recruitment) — กลุ่มงานบริหารทรัพยากร / งานบุคคล
 * - แยกหมวดหมู่ตำแหน่ง 3 ประเภท: ครูผู้สอน (แยกตามสาขาวิชา), ผู้เชี่ยวชาญ/วิทยากรพิเศษ, บุคลากรสายงานสนับสนุน
 * - ฟอร์มสมัครงานออนไลน์แนบไฟล์เรซูเม่/วุฒิการศึกษา
 * - หน้าต่างสำหรับแอดมิน/งานบุคคลคัดกรองใบสมัคร นัดสอบสัมภาษณ์ และประกาศรายชื่อผู้ผ่านการคัดเลือก
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Briefcase,
  UserPlus,
  Users,
  Award,
  Search,
  RefreshCw,
  FileUp,
  FileText,
  CalendarDays,
  CheckCircle2,
  Clock,
  XCircle,
  Plus,
  X,
  Printer,
  Eye,
  GraduationCap,
  Sparkles,
  Building2
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

export type RecruitmentCategory =
  | 'TEACHER_BY_MAJOR'
  | 'SPECIALIST_LECTURER'
  | 'SUPPORT_STAFF';

export type RecruitmentStage =
  | 'SUBMITTED'
  | 'SCREENING'
  | 'INTERVIEW_SCHEDULED'
  | 'PASSED_SELECTED'
  | 'NOT_SELECTED';

interface HrUploadedFile {
  label: string;
  file_name: string;
  size_label: string;
  data_url?: string | null;
}

interface RecruitmentJobOpening {
  id: string;
  job_code: string;
  category: RecruitmentCategory;
  category_label: string;
  major_or_unit: string;
  position_title: string;
  employment_type: string;
  salary_range: string;
  positions_count: number;
  deadline_date: string;
  qualifications: string[];
  status: 'OPEN' | 'CLOSED';
  created_at: string;
}

interface RecruitmentApplication {
  id: string;
  app_code: string;
  job_id: string;
  job_code: string;
  job_title: string;
  category: RecruitmentCategory;
  category_label: string;
  major_or_unit: string;
  applicant_name: string;
  citizen_id: string;
  phone: string;
  email: string;
  highest_education: string;
  graduated_major: string;
  institution_name: string;
  experience_years: number;
  teaching_license_no?: string | null;
  cover_note: string;
  resume_file?: HrUploadedFile | null;
  education_file?: HrUploadedFile | null;
  stage: RecruitmentStage;
  interview_date?: string | null;
  interview_time?: string | null;
  interview_location?: string | null;
  hr_note?: string | null;
  submitted_at: string;
  updated_at: string;
}

interface ERecruitmentViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const CATEGORY_TABS: {
  id: 'ALL' | RecruitmentCategory;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'ALL',
    label: 'ทุกหมวดหมู่ตำแหน่ง',
    shortDesc: 'รวมตำแหน่งเปิดรับสมัครทั้งหมด',
    icon: Briefcase
  },
  {
    id: 'TEACHER_BY_MAJOR',
    label: 'ครูผู้สอน (แยกตามสาขาวิชา)',
    shortDesc: 'ช่างยนต์ ไฟฟ้า IT บัญชี และสาขาวิชาชีพ',
    icon: GraduationCap
  },
  {
    id: 'SPECIALIST_LECTURER',
    label: 'ผู้เชี่ยวชาญ / วิทยากรพิเศษ',
    shortDesc: 'ผู้ทรงคุณวุฒิและวิศวกรจากสถานประกอบการ',
    icon: Sparkles
  },
  {
    id: 'SUPPORT_STAFF',
    label: 'บุคลากรสายงานสนับสนุน',
    shortDesc: 'พัสดุ การเงิน สารบรรณ ทะเบียน และไอที',
    icon: Building2
  }
];

const STAGE_META: Record<
  RecruitmentStage,
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  SUBMITTED: {
    label: 'ยื่นใบสมัครแล้ว',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-200',
    icon: Clock
  },
  SCREENING: {
    label: 'อยู่ระหว่างคัดกรองคุณสมบัติ',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: Search
  },
  INTERVIEW_SCHEDULED: {
    label: 'นัดสอบสัมภาษณ์ / สอบสอน',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: CalendarDays
  },
  PASSED_SELECTED: {
    label: 'ผ่านการคัดเลือก (ประกาศรายชื่อ)',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: CheckCircle2
  },
  NOT_SELECTED: {
    label: 'ไม่ผ่านการคัดเลือก',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: XCircle
  }
};

function formatThaiDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ERecruitmentView: React.FC<ERecruitmentViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // All React Hooks strictly at top level
  const [activeSubTab, setActiveSubTab] = useState<'openings' | 'applicants' | 'results'>('openings');
  const [jobs, setJobs] = useState<RecruitmentJobOpening[]>([]);
  const [applications, setApplications] = useState<RecruitmentApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | RecruitmentCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | RecruitmentStage>('ALL');

  // Apply Modal State
  const [applyJob, setApplyJob] = useState<RecruitmentJobOpening | null>(null);
  const [applicantName, setApplicantName] = useState('');
  const [citizenId, setCitizenId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [highestEducation, setHighestEducation] = useState('');
  const [graduatedMajor, setGraduatedMajor] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [experienceYears, setExperienceYears] = useState('1');
  const [teachingLicenseNo, setTeachingLicenseNo] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [resumeFile, setResumeFile] = useState<HrUploadedFile | null>(null);
  const [educationFile, setEducationFile] = useState<HrUploadedFile | null>(null);
  const [isSubmittingApp, setIsSubmittingApp] = useState(false);

  // HR Screening & Interview Modal State
  const [screeningApp, setScreeningApp] = useState<RecruitmentApplication | null>(null);
  const [editStage, setEditStage] = useState<RecruitmentStage>('SCREENING');
  const [interviewDate, setInterviewDate] = useState('');
  const [interviewTime, setInterviewTime] = useState('');
  const [interviewLocation, setInterviewLocation] = useState('');
  const [hrNote, setHrNote] = useState('');
  const [isSavingStage, setIsSavingStage] = useState(false);

  // Detail Preview Modal
  const [previewApp, setPreviewApp] = useState<RecruitmentApplication | null>(null);

  // HR New Job Opening Modal
  const [isNewJobModalOpen, setIsNewJobModalOpen] = useState(false);
  const [newJobCategory, setNewJobCategory] = useState<RecruitmentCategory>('TEACHER_BY_MAJOR');
  const [newJobMajor, setNewJobMajor] = useState('');
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newJobType, setNewJobType] = useState('พนักงานจ้างตามภารกิจ (อบจ.ระยอง)');
  const [newJobSalary, setNewJobSalary] = useState('18,000 – 22,500 บาท/เดือน');
  const [newJobCount, setNewJobCount] = useState('1');
  const [newJobDeadline, setNewJobDeadline] = useState('2026-12-30');
  const [newJobQualText, setNewJobQualText] = useState('');
  const [isCreatingJob, setIsCreatingJob] = useState(false);

  const isHrAdmin = useMemo(() => {
    if (currentUser.login_mode === 'EXTERNAL_GUEST') return false;
    if (['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(currentUser.role_code)) return true;
    if (currentUser.department_id === 'dept-resource') return true;
    return /บุคลากร|บุคคล|ทรัพยากร|hr/i.test(currentUser.position_title || '');
  }, [currentUser]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/hr-portal/recruitment');
      const json = await res.json();
      if (json?.success && json.data) {
        setJobs(Array.isArray(json.data.jobs) ? json.data.jobs : []);
        setApplications(Array.isArray(json.data.applications) ? json.data.applications : []);
      } else {
        onShowToast(json?.error || 'ไม่สามารถโหลดข้อมูลระบบรับสมัครบุคลากรได้', 'error');
      }
    } catch {
      onShowToast('เชื่อมต่อเซิร์ฟเวอร์ E-Recruitment ไม่สำเร็จ', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const openPositions = jobs.reduce((sum, j) => sum + (j.status === 'OPEN' ? j.positions_count : 0), 0);
    const totalApps = applications.length;
    const interviewCount = applications.filter((a) => a.stage === 'INTERVIEW_SCHEDULED').length;
    const selectedCount = applications.filter((a) => a.stage === 'PASSED_SELECTED').length;
    return { openPositions, totalApps, interviewCount, selectedCount };
  }, [jobs, applications]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (selectedCategory !== 'ALL' && job.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        job.job_code.toLowerCase().includes(q) ||
        job.position_title.toLowerCase().includes(q) ||
        job.major_or_unit.toLowerCase().includes(q)
      );
    });
  }, [jobs, selectedCategory, searchQuery]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (selectedCategory !== 'ALL' && app.category !== selectedCategory) return false;
      if (stageFilter !== 'ALL' && app.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        app.app_code.toLowerCase().includes(q) ||
        app.applicant_name.toLowerCase().includes(q) ||
        app.job_title.toLowerCase().includes(q) ||
        app.major_or_unit.toLowerCase().includes(q)
      );
    });
  }, [applications, selectedCategory, stageFilter, searchQuery]);

  const selectedCandidates = useMemo(
    () => applications.filter((a) => a.stage === 'PASSED_SELECTED'),
    [applications]
  );

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    label: string,
    setter: React.Dispatch<React.SetStateAction<HrUploadedFile | null>>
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

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyJob) return;
    if (!applicantName.trim() || !phone.trim() || !highestEducation.trim()) {
      onShowToast('กรุณากรอกชื่อ-นามสกุล เบอร์โทรศัพท์ และวุฒิการศึกษาสูงสุดให้ครบถ้วน', 'error');
      return;
    }

    setIsSubmittingApp(true);
    try {
      const res = await fetch('/api/hr-portal/recruitment/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job_id: applyJob.id,
          applicant_name: applicantName.trim(),
          citizen_id: citizenId.trim(),
          phone: phone.trim(),
          email: email.trim(),
          highest_education: highestEducation.trim(),
          graduated_major: graduatedMajor.trim(),
          institution_name: institutionName.trim(),
          experience_years: Number(experienceYears) || 0,
          teaching_license_no: teachingLicenseNo.trim(),
          cover_note: coverNote.trim(),
          resume_file: resumeFile,
          education_file: educationFile
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setApplications((prev) => [json.data, ...prev]);
        onShowToast(`ส่งใบสมัครงานเรียบร้อยแล้ว (รหัสใบสมัคร ${json.data.app_code})`, 'success');
        setApplyJob(null);
        setApplicantName('');
        setCitizenId('');
        setPhone('');
        setEmail('');
        setHighestEducation('');
        setGraduatedMajor('');
        setInstitutionName('');
        setTeachingLicenseNo('');
        setCoverNote('');
        setResumeFile(null);
        setEducationFile(null);
        setActiveSubTab('applicants');
      } else {
        onShowToast(json?.error || 'ไม่สามารถส่งใบสมัครงานได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการส่งใบสมัครงาน', 'error');
    } finally {
      setIsSubmittingApp(false);
    }
  };

  const openScreeningModal = (app: RecruitmentApplication) => {
    setScreeningApp(app);
    setEditStage(app.stage);
    setInterviewDate(app.interview_date || '');
    setInterviewTime(app.interview_time || '');
    setInterviewLocation(app.interview_location || 'ห้องประชุมตากสิน 1 ชั้น 2 อาคารอำนวยการ');
    setHrNote(app.hr_note || '');
  };

  const handleSaveScreening = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!screeningApp) return;
    setIsSavingStage(true);
    try {
      const res = await fetch(`/api/hr-portal/recruitment/applications/${screeningApp.id}/stage`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage: editStage,
          interview_date: interviewDate.trim(),
          interview_time: interviewTime.trim(),
          interview_location: interviewLocation.trim(),
          hr_note: hrNote.trim()
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setApplications((prev) =>
          prev.map((a) => (a.id === screeningApp.id ? json.data : a))
        );
        onShowToast(`อัปเดตสถานะผู้สมัคร ${screeningApp.applicant_name} เรียบร้อยแล้ว`, 'success');
        setScreeningApp(null);
      } else {
        onShowToast(json?.error || 'ไม่สามารถบันทึกผลคัดกรองได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการบันทึกผลคัดกรอง', 'error');
    } finally {
      setIsSavingStage(false);
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJobTitle.trim() || !newJobMajor.trim()) {
      onShowToast('กรุณาระบุชื่อตำแหน่งและสาขาวิชา/หน่วยงาน', 'error');
      return;
    }
    setIsCreatingJob(true);
    try {
      const qualifications = newJobQualText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/hr-portal/recruitment/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: newJobCategory,
          major_or_unit: newJobMajor.trim(),
          position_title: newJobTitle.trim(),
          employment_type: newJobType.trim(),
          salary_range: newJobSalary.trim(),
          positions_count: Number(newJobCount) || 1,
          deadline_date: newJobDeadline,
          qualifications: qualifications.length > 0 ? qualifications : undefined
        })
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setJobs((prev) => [json.data, ...prev]);
        onShowToast(`เปิดรับสมัครตำแหน่ง ${json.data.position_title} เรียบร้อยแล้ว`, 'success');
        setIsNewJobModalOpen(false);
        setNewJobMajor('');
        setNewJobTitle('');
        setNewJobQualText('');
      } else {
        onShowToast(json?.error || 'ไม่สามารถเปิดรับสมัครตำแหน่งใหม่ได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการสร้างประกาศรับสมัคร', 'error');
    } finally {
      setIsCreatingJob(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Surface */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#0F2C59] text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">
                กลุ่มงานบริหารทรัพยากร / งานบุคคล • ระบบสรรหาและคัดเลือกบุคลากร
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                ระบบรับสมัครบุคลากรออนไลน์ (E-Recruitment)
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                เปิดรับสมัครครูผู้สอนแยกตามสาขาวิชา ผู้เชี่ยวชาญ/วิทยากรพิเศษ และบุคลากรสายงานสนับสนุน พร้อมระบบคัดกรอง นัดสัมภาษณ์ และประกาศผล
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isHrAdmin && (
              <button
                type="button"
                onClick={() => setIsNewJobModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>เปิดประกาศรับสมัครใหม่</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F2C59] hover:bg-slate-50 transition cursor-pointer"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs font-medium text-slate-500">อัตราที่เปิดรับสมัครทั้งหมด</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              {stats.openPositions} <span className="text-xs font-semibold text-slate-500">อัตรา</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {jobs.length} ประกาศตำแหน่งงาน
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs font-medium text-slate-500">ผู้ยื่นใบสมัครออนไลน์</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              {stats.totalApps} <span className="text-xs font-semibold text-slate-500">ราย</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">แนบเรซูเม่และวุฒิการศึกษา</div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <div className="text-xs font-medium text-amber-800">นัดสอบสัมภาษณ์ / สอบสอน</div>
            <div className="text-2xl font-extrabold text-amber-900 tabular-nums mt-1">
              {stats.interviewCount} <span className="text-xs font-semibold text-amber-700">ราย</span>
            </div>
            <div className="text-xs text-amber-700 mt-0.5">รอคณะกรรมการประเมิน</div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="text-xs font-medium text-emerald-800">ผ่านการคัดเลือก (ประกาศรายชื่อ)</div>
            <div className="text-2xl font-extrabold text-emerald-900 tabular-nums mt-1">
              {stats.selectedCount} <span className="text-xs font-semibold text-emerald-700">ราย</span>
            </div>
            <div className="text-xs text-emerald-700 mt-0.5">รอรายงานตัวทำสัญญาจ้าง</div>
          </div>
        </div>

        {/* Sub-Tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveSubTab('openings')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'openings'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>ตำแหน่งที่เปิดรับสมัคร (3 ประเภท)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('applicants')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'applicants'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>คัดกรองใบสมัครและนัดสัมภาษณ์ ({applications.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('results')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'results'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100 border border-emerald-200'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>ประกาศรายชื่อผู้ผ่านการคัดเลือก ({selectedCandidates.length})</span>
          </button>
        </div>
      </div>

      {/* Category Filter Bar + Search (for Openings & Applicants) */}
      {activeSubTab !== 'results' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {CATEGORY_TABS.map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                    active
                      ? 'border-[#0F2C59] bg-[#0F2C59]/5'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0F2C59]' : 'text-slate-500'}`} />
                    <span className={`text-xs font-extrabold ${active ? 'text-[#0F2C59]' : 'text-slate-800'}`}>
                      {cat.label}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">{cat.shortDesc}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeSubTab === 'openings'
                    ? 'ค้นหาชื่อตำแหน่ง หรือสาขาวิชา...'
                    : 'ค้นหาชื่อผู้สมัคร รหัสใบสมัคร หรือสาขาวิชา...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0F2C59]"
              />
            </div>

            {activeSubTab === 'applicants' && (
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'ALL' | RecruitmentStage)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:border-[#0F2C59]"
              >
                <option value="ALL">ทุกขั้นตอนการคัดเลือก</option>
                <option value="SUBMITTED">ยื่นใบสมัครแล้ว</option>
                <option value="SCREENING">อยู่ระหว่างคัดกรองคุณสมบัติ</option>
                <option value="INTERVIEW_SCHEDULED">นัดสอบสัมภาษณ์ / สอบสอน</option>
                <option value="PASSED_SELECTED">ผ่านการคัดเลือก</option>
                <option value="NOT_SELECTED">ไม่ผ่านการคัดเลือก</option>
              </select>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 1: OPENINGS CATALOG */}
      {activeSubTab === 'openings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {isLoading ? (
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              กำลังโหลดตำแหน่งที่เปิดรับสมัคร...
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              ไม่พบตำแหน่งงานที่ตรงกับเงื่อนไขการค้นหา
            </div>
          ) : (
            filteredJobs.map((job) => (
              <div
                key={job.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#0F2C59]">{job.category_label}</span>
                    <span className="tabular-nums font-mono">{job.job_code}</span>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                      {job.position_title}
                    </h3>
                    <div className="text-xs font-semibold text-emerald-800 mt-1">
                      สังกัด / สาขาวิชา: {job.major_or_unit}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <div className="text-slate-500">อัตราค่าตอบแทน</div>
                      <div className="font-bold text-slate-900 tabular-nums mt-0.5">{job.salary_range}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">จำนวนรับ / ปิดรับสมัคร</div>
                      <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                        {job.positions_count} อัตรา · ปิดรับ {formatThaiDate(job.deadline_date)}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                    <div className="font-bold text-slate-800">คุณสมบัติเฉพาะตำแหน่ง:</div>
                    <ul className="list-disc pl-4 space-y-1">
                      {job.qualifications.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-500">{job.employment_type}</span>
                  <button
                    type="button"
                    onClick={() => setApplyJob(job)}
                    className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
                  >
                    ยื่นใบสมัครออนไลน์
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SUB-TAB 2: APPLICANTS SCREENING & INTERVIEW TABLE */}
      {activeSubTab === 'applicants' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[960px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">รหัส / ผู้สมัคร</th>
                  <th className="py-3 px-4">ตำแหน่งและหมวดหมู่</th>
                  <th className="py-3 px-4">คุณวุฒิ / ประสบการณ์</th>
                  <th className="py-3 px-4">ไฟล์แนบ</th>
                  <th className="py-3 px-4">สถานะ / นัดสอบสัมภาษณ์</th>
                  <th className="py-3 px-4 text-right">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredApps.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      ไม่พบข้อมูลใบสมัครงานตามเงื่อนไขที่เลือก
                    </td>
                  </tr>
                ) : (
                  filteredApps.map((app) => {
                    const meta = STAGE_META[app.stage];
                    const StageIcon = meta.icon;
                    return (
                      <tr key={app.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{app.applicant_name}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {app.app_code} · โทร {app.phone}
                          </div>
                          <div className="text-[11px] text-slate-500">{app.email}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-800">{app.job_title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {app.category_label} · {app.major_or_unit}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">{app.highest_education}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {app.graduated_major} · ประสบการณ์ {app.experience_years} ปี
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="space-y-1 text-[11px]">
                            <div className="flex items-center gap-1 text-slate-700">
                              <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span className="truncate max-w-[140px]">
                                {app.resume_file ? app.resume_file.file_name : 'ไม่ได้แนบเรซูเม่'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 text-slate-700">
                              <FileText className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                              <span className="truncate max-w-[140px]">
                                {app.education_file ? app.education_file.file_name : 'ไม่ได้แนบวุฒิฯ'}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                          >
                            <StageIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{meta.label}</span>
                          </span>
                          {app.interview_date && (
                            <div className="text-[11px] text-amber-800 font-semibold mt-1 tabular-nums">
                              นัดสัมภาษณ์: {formatThaiDate(app.interview_date)} {app.interview_time || ''}
                            </div>
                          )}
                          {app.hr_note && (
                            <div className="text-[11px] text-slate-500 mt-0.5 max-w-xs line-clamp-2">
                              {app.hr_note}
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
                              <span>รายละเอียด</span>
                            </button>
                            {isHrAdmin && (
                              <button
                                type="button"
                                onClick={() => openScreeningModal(app)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#163B75] text-white font-bold cursor-pointer whitespace-nowrap"
                              >
                                คัดกรอง / นัดสัมภาษณ์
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

      {/* SUB-TAB 3: OFFICIAL SELECTED CANDIDATES ANNOUNCEMENT */}
      {activeSubTab === 'results' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs font-bold text-emerald-700">
                ประกาศวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (งานบุคลากร)
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                บัญชีรายชื่อผู้ผ่านการคัดเลือกเข้าปฏิบัติงาน (E-Recruitment)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                ผู้มีรายชื่อด้านล่างโปรดนำเอกสารตัวจริงมารายงานตัวและทำสัญญาจ้าง ณ งานบุคลากร ชั้น 2 อาคารอำนวยการ ตามวันเวลาที่กำหนด
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer print:hidden whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์ประกาศรายชื่อ</span>
            </button>
          </div>

          {selectedCandidates.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              ยังไม่มีการประกาศรายชื่อผู้ผ่านการคัดเลือกในรอบนี้
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="bg-emerald-50/70 border-b border-emerald-200 text-xs font-bold text-emerald-900">
                    <th className="py-3 px-4 w-16 text-center">ลำดับ</th>
                    <th className="py-3 px-4">เลขประจำตัวผู้สมัคร</th>
                    <th className="py-3 px-4">ชื่อ - นามสกุล</th>
                    <th className="py-3 px-4">ตำแหน่ง / สาขาวิชาที่ผ่านคัดเลือก</th>
                    <th className="py-3 px-4">หมวดหมู่</th>
                    <th className="py-3 px-4">กำหนดรายงานตัว / หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {selectedCandidates.map((cand, index) => (
                    <tr key={cand.id}>
                      <td className="py-3.5 px-4 text-center font-extrabold text-slate-900 tabular-nums">
                        {index + 1}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700 tabular-nums">
                        {cand.app_code}
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-slate-900">
                        {cand.applicant_name}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">{cand.job_title}</div>
                        <div className="text-[11px] text-slate-500">{cand.major_or_unit}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-semibold">
                        {cand.category_label}
                      </td>
                      <td className="py-3.5 px-4 text-emerald-900 font-medium">
                        {cand.hr_note || 'ติดต่อรายงานตัวที่งานบุคลากร ภายใน 7 วันทำการ'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* APPLY MODAL */}
      {applyJob && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitApplication}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <div className="text-xs font-bold text-[#0F2C59]">
                  {applyJob.job_code} · {applyJob.category_label}
                </div>
                <h3 className="text-base font-extrabold text-slate-900">{applyJob.position_title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setApplyJob(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    คำนำหน้า ชื่อ-นามสกุล <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="เช่น นายสมศักดิ์ พัฒนาการสอน"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">เลขประจำตัวประชาชน 13 หลัก</label>
                  <input
                    type="text"
                    maxLength={13}
                    value={citizenId}
                    onChange={(e) => setCitizenId(e.target.value.replace(/\D/g, ''))}
                    placeholder="1219900XXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    เบอร์โทรศัพท์ติดต่อ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08X-XXX-XXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">อีเมลติดต่อ</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@email.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    วุฒิการศึกษาสูงสุด <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={highestEducation}
                    onChange={(e) => setHighestEducation(e.target.value)}
                    placeholder="เช่น ปริญญาตรี ค.อ.บ. / วศ.บ. / บช.บ."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">สาขาวิชาที่สำเร็จการศึกษา</label>
                  <input
                    type="text"
                    value={graduatedMajor}
                    onChange={(e) => setGraduatedMajor(e.target.value)}
                    placeholder="เช่น วิศวกรรมเครื่องกล / การบัญชี"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">สถาบันการศึกษา</label>
                  <input
                    type="text"
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    placeholder="ชื่อมหาวิทยาลัย / สถาบัน"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ประสบการณ์ (ปี)</label>
                    <input
                      type="number"
                      min={0}
                      max={45}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#0F2C59]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เลขใบประกอบวิชาชีพ (ถ้ามี)</label>
                    <input
                      type="text"
                      value={teachingLicenseNo}
                      onChange={(e) => setTeachingLicenseNo(e.target.value)}
                      placeholder="กรณีตำแหน่งครู"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#0F2C59]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  สรุปประสบการณ์ทำงาน / ความถนัดและผลงานเด่น
                </label>
                <textarea
                  rows={3}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  placeholder="ระบุประสบการณ์สอน ความเชี่ยวชาญเฉพาะทาง หรือความพร้อมในการเริ่มงาน..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              {/* 2 File Uploads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 space-y-2">
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <FileUp className="w-4 h-4 text-[#0F2C59]" />
                    <span>แนบไฟล์เรซูเม่ (Resume / CV)</span>
                  </div>
                  {resumeFile ? (
                    <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="font-bold text-emerald-900 truncate">{resumeFile.file_name}</div>
                        <div className="text-[11px] text-emerald-700">{resumeFile.size_label}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setResumeFile(null)}
                        className="text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="block w-full py-2 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700 text-center cursor-pointer">
                      เลือกไฟล์ PDF / รูปภาพ (≤ 4 MB)
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) => handleFileUpload(e, 'เรซูเม่ (Resume / CV)', setResumeFile)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5 space-y-2">
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <FileUp className="w-4 h-4 text-[#0F2C59]" />
                    <span>แนบไฟล์วุฒิการศึกษา / ใบประกอบวิชาชีพ</span>
                  </div>
                  {educationFile ? (
                    <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="font-bold text-emerald-900 truncate">{educationFile.file_name}</div>
                        <div className="text-[11px] text-emerald-700">{educationFile.size_label}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEducationFile(null)}
                        className="text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="block w-full py-2 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700 text-center cursor-pointer">
                      เลือกไฟล์ PDF / รูปภาพ (≤ 4 MB)
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(e) =>
                          handleFileUpload(e, 'วุฒิการศึกษา / ใบประกอบวิชาชีพ', setEducationFile)
                        }
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setApplyJob(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingApp}
                  className="px-5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#163B75] text-white font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingApp ? 'กำลังส่งใบสมัคร...' : 'ยืนยันส่งใบสมัครงาน'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* DETAIL MODAL */}
      {previewApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#0F2C59] tabular-nums">{previewApp.app_code}</div>
                <h3 className="text-base font-extrabold text-slate-900">{previewApp.applicant_name}</h3>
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
              <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-4 border border-slate-100">
                <div>
                  <div className="text-slate-500">ตำแหน่งที่สมัคร</div>
                  <div className="font-bold text-slate-900 mt-0.5">{previewApp.job_title}</div>
                </div>
                <div>
                  <div className="text-slate-500">หมวดหมู่ / สาขาวิชา</div>
                  <div className="font-bold text-slate-900 mt-0.5">{previewApp.major_or_unit}</div>
                </div>
                <div>
                  <div className="text-slate-500">วุฒิการศึกษา / สาขา</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {previewApp.highest_education} ({previewApp.graduated_major})
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">สถาบัน / ประสบการณ์</div>
                  <div className="font-bold text-slate-900 mt-0.5 tabular-nums">
                    {previewApp.institution_name} · {previewApp.experience_years} ปี
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">เบอร์โทร / อีเมล</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    {previewApp.phone} · {previewApp.email}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">ใบประกอบวิชาชีพ</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    {previewApp.teaching_license_no || '—'}
                  </div>
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-800 mb-1">รายละเอียดประสบการณ์และจุดเด่น</div>
                <p className="text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {previewApp.cover_note}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[previewApp.resume_file, previewApp.education_file].map((f, i) => (
                  <div key={i} className="p-3 rounded-xl border border-slate-200 bg-white">
                    <div className="font-bold text-slate-800">
                      {i === 0 ? 'ไฟล์เรซูเม่ (Resume / CV)' : 'ไฟล์วุฒิการศึกษา'}
                    </div>
                    {f ? (
                      <div className="mt-1">
                        <div className="text-emerald-800 truncate">{f.file_name}</div>
                        <div className="text-[11px] text-slate-500">{f.size_label}</div>
                        {f.data_url && (
                          <a
                            href={f.data_url}
                            download={f.file_name}
                            className="inline-block mt-1 font-bold text-[#0F2C59] underline"
                          >
                            ดาวน์โหลดเอกสาร
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="text-slate-400 mt-1">ไม่ได้แนบไฟล์</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HR SCREENING & INTERVIEW MODAL */}
      {screeningApp && isHrAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveScreening}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#0F2C59]">คัดกรองใบสมัคร / นัดสัมภาษณ์ / ประกาศผล</div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {screeningApp.applicant_name} ({screeningApp.app_code})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScreeningApp(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">สถานะการพิจารณาคัดเลือก</label>
                <select
                  value={editStage}
                  onChange={(e) => setEditStage(e.target.value as RecruitmentStage)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#0F2C59]"
                >
                  <option value="SUBMITTED">ยื่นใบสมัครแล้ว</option>
                  <option value="SCREENING">อยู่ระหว่างคัดกรองคุณสมบัติ</option>
                  <option value="INTERVIEW_SCHEDULED">นัดสอบสัมภาษณ์ / สอบสอน</option>
                  <option value="PASSED_SELECTED">ผ่านการคัดเลือก (ขึ้นบัญชีประกาศรายชื่อ)</option>
                  <option value="NOT_SELECTED">ไม่ผ่านการคัดเลือก</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">วันที่นัดสอบสัมภาษณ์</label>
                  <input
                    type="date"
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">เวลาสอบสัมภาษณ์</label>
                  <input
                    type="text"
                    value={interviewTime}
                    onChange={(e) => setInterviewTime(e.target.value)}
                    placeholder="เช่น 09:30 น."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">สถานที่สอบสัมภาษณ์ / ห้องประชุม</label>
                <input
                  type="text"
                  value={interviewLocation}
                  onChange={(e) => setInterviewLocation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ความเห็นคณะกรรมการ / กำหนดการรายงานตัว
                </label>
                <textarea
                  rows={3}
                  value={hrNote}
                  onChange={(e) => setHrNote(e.target.value)}
                  placeholder="ระบุหมายเหตุการคัดกรอง หรือวันเวลารายงานตัวสำหรับผู้ผ่านคัดเลือก..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setScreeningApp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingStage}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {isSavingStage ? 'กำลังบันทึก...' : 'บันทึกผลการคัดกรอง'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* HR NEW JOB OPENING MODAL */}
      {isNewJobModalOpen && isHrAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateJob}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">เปิดประกาศรับสมัครบุคลากรใหม่</h3>
              <button
                type="button"
                onClick={() => setIsNewJobModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">หมวดหมู่ตำแหน่ง</label>
                <select
                  value={newJobCategory}
                  onChange={(e) => setNewJobCategory(e.target.value as RecruitmentCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#0F2C59]"
                >
                  <option value="TEACHER_BY_MAJOR">ครูผู้สอน (แยกตามสาขาวิชา)</option>
                  <option value="SPECIALIST_LECTURER">ผู้เชี่ยวชาญ / วิทยากรพิเศษ</option>
                  <option value="SUPPORT_STAFF">บุคลากรสายงานสนับสนุน</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  สาขาวิชา / หน่วยงานที่เปิดรับ <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newJobMajor}
                  onChange={(e) => setNewJobMajor(e.target.value)}
                  placeholder="เช่น สาขาวิชาช่างไฟฟ้ากำลัง / งานการเงินและบัญชี"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ชื่อตำแหน่งงาน <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newJobTitle}
                  onChange={(e) => setNewJobTitle(e.target.value)}
                  placeholder="เช่น ครูผู้สอน สาขาวิชาช่างไฟฟ้ากำลัง"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ประเภทการจ้าง</label>
                  <input
                    type="text"
                    value={newJobType}
                    onChange={(e) => setNewJobType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">อัตราค่าตอบแทน</label>
                  <input
                    type="text"
                    value={newJobSalary}
                    onChange={(e) => setNewJobSalary(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">จำนวนอัตราที่รับ</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={newJobCount}
                    onChange={(e) => setNewJobCount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">วันปิดรับสมัคร</label>
                  <input
                    type="date"
                    value={newJobDeadline}
                    onChange={(e) => setNewJobDeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  คุณสมบัติเฉพาะตำแหน่ง (1 บรรทัดต่อ 1 ข้อ)
                </label>
                <textarea
                  rows={3}
                  value={newJobQualText}
                  onChange={(e) => setNewJobQualText(e.target.value)}
                  placeholder="วุฒิปริญญาตรีตรงตามสาขาวิชา&#10;มีใบอนุญาตประกอบวิชาชีพครู"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0F2C59]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewJobModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isCreatingJob}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {isCreatingJob ? 'กำลังประกาศ...' : 'เผยแพร่ประกาศรับสมัคร'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
