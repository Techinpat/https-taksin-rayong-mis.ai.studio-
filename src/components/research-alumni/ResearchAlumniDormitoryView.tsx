/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * คลังงานวิจัย สิ่งประดิษฐ์ และระบบศิษย์เก่า/หอพัก (Research, Alumni & Dormitory)
 * - คลังจัดเก็บและสืบค้นงานวิจัยครูและสิ่งประดิษฐ์คนรุ่นใหม่ของนักศึกษา (นับสถิติยอดเข้าชม/ดาวน์โหลด)
 * - ทะเบียนศิษย์เก่าและภาวะการมีงานทำ (มีงานทำตรงสาขา / ศึกษาต่อ / ธุรกิจส่วนตัว)
 * - ระบบเช็คชื่อเข้า-ออกหอพักนักศึกษา (In Dorm / ลากลับบ้าน / เข้าหอล่าช้าหลังเคอร์ฟิว)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { type EnrichedAuthUser } from '../../App.tsx';
import {
  Lightbulb,
  GraduationCap,
  Building,
  Eye,
  Download,
  Search,
  Plus,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  Home,
  RefreshCw,
  FileText
} from 'lucide-react';

type ResearchInnovationCategory = 'TEACHER_RESEARCH' | 'STUDENT_INNOVATION';

interface ResearchInnovationItem {
  id: string;
  code: string;
  category: ResearchInnovationCategory;
  category_label: string;
  title: string;
  authors: string[];
  advisor_name: string;
  department_major: string;
  academic_year: string;
  award_highlight: string;
  abstract_text: string;
  file_name: string;
  file_size_label: string;
  view_count: number;
  download_count: number;
  published_at: string;
}

type AlumniEmploymentStatus =
  | 'EMPLOYED_IN_FIELD'
  | 'EMPLOYED_OTHER'
  | 'HIGHER_EDUCATION'
  | 'ENTREPRENEUR'
  | 'SEEKING_JOB';

interface AlumniRecord {
  id: string;
  student_code: string;
  full_name: string;
  graduation_year: string;
  graduated_level: 'ปวช.' | 'ปวส.';
  major_name: string;
  employment_status: AlumniEmploymentStatus;
  employment_status_label: string;
  company_or_university: string;
  job_position: string;
  province: string;
  monthly_income: number;
  phone: string;
  email: string;
  updated_at: string;
}

type DormCheckStatus = 'IN_DORM' | 'CHECKED_OUT_HOME' | 'LATE_RETURN' | 'ABSENT_CURFEW';

interface DormResidentRecord {
  id: string;
  building_name: string;
  room_number: string;
  bed_no: string;
  student_code: string;
  student_name: string;
  study_level: string;
  major_name: string;
  parent_phone: string;
  current_status: DormCheckStatus;
  last_check_in_at: string | null;
  last_check_out_at: string | null;
  curfew_note: string;
  updated_by: string;
}

interface DormCheckLog {
  id: string;
  resident_id: string;
  room_number: string;
  student_code: string;
  student_name: string;
  action_type: 'CHECK_IN' | 'CHECK_OUT_HOME' | 'NIGHT_ROLL_CALL_IN' | 'CURFEW_VIOLATION';
  action_label: string;
  recorded_at: string;
  recorded_by_name: string;
  note: string;
}

interface ResearchAlumniDormState {
  research_items: ResearchInnovationItem[];
  alumni_records: AlumniRecord[];
  dorm_residents: DormResidentRecord[];
  dorm_logs: DormCheckLog[];
}

interface ResearchAlumniDormitoryViewProps {
  currentUser: EnrichedAuthUser | null;
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
}

export const ResearchAlumniDormitoryView: React.FC<ResearchAlumniDormitoryViewProps> = ({
  onShowToast
}) => {
  // React Hooks strictly at top level
  const [state, setState] = useState<ResearchAlumniDormState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'research' | 'alumni' | 'dormitory'>('research');

  // Research Filters & Form
  const [researchCatFilter, setResearchCatFilter] = useState<
    'ALL' | ResearchInnovationCategory
  >('ALL');
  const [researchSearch, setResearchSearch] = useState<string>('');
  const [showResearchForm, setShowResearchForm] = useState<boolean>(false);
  const [resCat, setResCat] = useState<ResearchInnovationCategory>('STUDENT_INNOVATION');
  const [resTitle, setResTitle] = useState<string>('');
  const [resAuthors, setResAuthors] = useState<string>('');
  const [resAdvisor, setResAdvisor] = useState<string>('อ.วิชัย เทคโนโลยี');
  const [resMajor, setResMajor] = useState<string>('เทคโนโลยีสารสนเทศ');
  const [resAward, setResAward] = useState<string>(
    'รางวัลชนะเลิศระดับอาชีวศึกษาจังหวัดระยอง พ.ศ. 2569'
  );
  const [resAbstract, setResAbstract] = useState<string>('');

  // Alumni Filters & Form
  const [alumniStatusFilter, setAlumniStatusFilter] = useState<
    'ALL' | AlumniEmploymentStatus
  >('ALL');
  const [alumniSearch, setAlumniSearch] = useState<string>('');
  const [showAlumniForm, setShowAlumniForm] = useState<boolean>(false);
  const [almCode, setAlmCode] = useState<string>('');
  const [almName, setAlmName] = useState<string>('');
  const [almYear, setAlmYear] = useState<string>('2568');
  const [almLevel, setAlmLevel] = useState<'ปวช.' | 'ปวส.'>('ปวส.');
  const [almMajor, setAlmMajor] = useState<string>('ช่างไฟฟ้ากำลัง');
  const [almStatus, setAlmStatus] =
    useState<AlumniEmploymentStatus>('EMPLOYED_IN_FIELD');
  const [almCompany, setAlmCompany] = useState<string>('');
  const [almPosition, setAlmPosition] = useState<string>('');
  const [almIncome, setAlmIncome] = useState<string>('22000');

  // Dormitory Filter
  const [dormBuildingFilter, setDormBuildingFilter] = useState<string>('ALL');

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) onShowToast(msg, type);
    },
    [onShowToast]
  );

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/research-alumni-dorm/state');
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
      }
    } catch {
      notify('ไม่สามารถโหลดข้อมูลคลังงานวิจัย ศิษย์เก่า และหอพักได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const researchItems = useMemo(() => state?.research_items || [], [state]);
  const alumniRecords = useMemo(() => state?.alumni_records || [], [state]);
  const dormResidents = useMemo(() => state?.dorm_residents || [], [state]);
  const dormLogs = useMemo(() => state?.dorm_logs || [], [state]);

  const filteredResearch = useMemo(() => {
    return researchItems.filter((item) => {
      if (researchCatFilter !== 'ALL' && item.category !== researchCatFilter) return false;
      if (researchSearch.trim()) {
        const q = researchSearch.toLowerCase();
        const hit =
          item.title.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.department_major.toLowerCase().includes(q) ||
          item.authors.join(' ').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [researchItems, researchCatFilter, researchSearch]);

  const filteredAlumni = useMemo(() => {
    return alumniRecords.filter((alm) => {
      if (alumniStatusFilter !== 'ALL' && alm.employment_status !== alumniStatusFilter)
        return false;
      if (alumniSearch.trim()) {
        const q = alumniSearch.toLowerCase();
        const hit =
          alm.full_name.toLowerCase().includes(q) ||
          alm.student_code.toLowerCase().includes(q) ||
          alm.major_name.toLowerCase().includes(q) ||
          alm.company_or_university.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [alumniRecords, alumniStatusFilter, alumniSearch]);

  const filteredDormResidents = useMemo(() => {
    return dormResidents.filter((r) => {
      if (dormBuildingFilter !== 'ALL' && r.building_name !== dormBuildingFilter)
        return false;
      return true;
    });
  }, [dormResidents, dormBuildingFilter]);

  const kpiStats = useMemo(() => {
    const totalViews = researchItems.reduce((s, r) => s + r.view_count, 0);
    const totalDownloads = researchItems.reduce((s, r) => s + r.download_count, 0);
    const employedOrStudyCount = alumniRecords.filter(
      (a) => a.employment_status !== 'SEEKING_JOB'
    ).length;
    const employedPct =
      alumniRecords.length > 0
        ? Math.round((employedOrStudyCount / alumniRecords.length) * 100)
        : 0;
    const inDormCount = dormResidents.filter((d) => d.current_status === 'IN_DORM').length;
    return {
      totalViews,
      totalDownloads,
      employedPct,
      inDormCount
    };
  }, [researchItems, alumniRecords, dormResidents]);

  const handleResearchMetric = async (id: string, metric: 'VIEW' | 'DOWNLOAD') => {
    try {
      const resp = await fetch(`/api/research-alumni-dorm/research/${id}/metric`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ metric })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      }
    } catch {
      notify('อัปเดตสถิติไม่สำเร็จ', 'error');
    }
  };

  const handleAddResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim()) {
      notify('กรุณากรอกชื่องานวิจัยหรือสิ่งประดิษฐ์', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/research-alumni-dorm/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: resCat,
          title: resTitle,
          authors: resAuthors || 'ทีมนักศึกษาและครูที่ปรึกษา TRCT',
          advisor_name: resAdvisor,
          department_major: resMajor,
          award_highlight: resAward,
          abstract_text: resAbstract
        })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
        setResTitle('');
        setResAuthors('');
        setResAbstract('');
        setShowResearchForm(false);
      }
    } catch {
      notify('บันทึกผลงานวิจัยไม่สำเร็จ', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddAlumni = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!almCode.trim() || !almName.trim()) {
      notify('กรุณากรอกรหัสนักศึกษาและชื่อ-นามสกุลศิษย์เก่า', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/research-alumni-dorm/alumni', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_code: almCode,
          full_name: almName,
          graduation_year: almYear,
          graduated_level: almLevel,
          major_name: almMajor,
          employment_status: almStatus,
          company_or_university: almCompany,
          job_position: almPosition,
          monthly_income: Number(almIncome || 0)
        })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
        setAlmCode('');
        setAlmName('');
        setAlmCompany('');
        setAlmPosition('');
        setShowAlumniForm(false);
      }
    } catch {
      notify('บันทึกทะเบียนศิษย์เก่าไม่สำเร็จ', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDormCheck = async (
    residentId: string,
    status: DormCheckStatus,
    note?: string
  ) => {
    try {
      const resp = await fetch('/api/research-alumni-dorm/dormitory/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resident_id: residentId,
          status,
          note
        })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      }
    } catch {
      notify('บันทึกการเช็คชื่อหอพักไม่สำเร็จ', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F2C59] via-[#173D75] to-[#1D4E91] rounded-2xl p-5 sm:p-6 text-white shadow-sm border border-slate-800/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/10 border border-white/20 text-xs font-bold text-amber-300">
              <Lightbulb className="w-3.5 h-3.5" />
              <span>กลุ่มงานวิจัย พัฒนานวัตกรรม ศิษย์เก่าสัมพันธ์ และกิจการหอพัก</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              คลังงานวิจัย สิ่งประดิษฐ์ และระบบศิษย์เก่า/หอพัก (Research, Alumni & Dormitory)
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-3xl">
              คลังจัดเก็บและสืบค้นงานวิจัยครูและสิ่งประดิษฐ์คนรุ่นใหม่ของนักศึกษา (พร้อมนับสถิติยอดเข้าชม/ดาวน์โหลดจริง) ทะเบียนศิษย์เก่าและภาวะการมีงานทำ และระบบเช็คชื่อเข้า-ออกหอพักนักศึกษา
            </p>
          </div>

          <button
            type="button"
            onClick={fetchState}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition cursor-pointer self-start lg:self-auto"
            title="รีเฟรชข้อมูล"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">ผลงานวิจัยครู & สิ่งประดิษฐ์</div>
            <div className="text-2xl font-extrabold mt-1 font-mono">
              {researchItems.length} ผลงาน
            </div>
            <div className="text-[11px] text-amber-200 mt-0.5">
              เข้าชมรวม {kpiStats.totalViews.toLocaleString()} ครั้ง
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">สถิติยอดดาวน์โหลดเอกสารวิจัย</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-amber-300">
              {kpiStats.totalDownloads.toLocaleString()} ครั้ง
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              นับสถิติอัตโนมัติทุกครั้งที่กดดาวน์โหลด
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">ภาวะการมีงานทำ/ศึกษาต่อศิษย์เก่า</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-emerald-300">
              {kpiStats.employedPct}%
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              ทะเบียนศิษย์เก่าสะสม {alumniRecords.length} ราย
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">นักศึกษาเข้าพักในหอพักคืนนี้</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-sky-300">
              {kpiStats.inDormCount}/{dormResidents.length} คน
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              ระบบเช็คชื่อเข้า-ออกหอพักนักศึกษา
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center gap-2 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab('research')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'research'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Lightbulb className="w-4 h-4" />
          <span>คลังงานวิจัยครู & สิ่งประดิษฐ์คนรุ่นใหม่ ({researchItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('alumni')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'alumni'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>ทะเบียนศิษย์เก่าและภาวะการมีงานทำ ({alumniRecords.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('dormitory')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'dormitory'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>ระบบเช็คชื่อเข้า-ออกหอพักนักศึกษา ({dormResidents.length})</span>
        </button>
      </div>

      {/* TAB 1: TEACHER RESEARCH & STUDENT INNOVATION REPOSITORY */}
      {activeTab === 'research' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: 'ทั้งหมด' },
                  { id: 'STUDENT_INNOVATION', label: 'สิ่งประดิษฐ์คนรุ่นใหม่ (นักศึกษา)' },
                  { id: 'TEACHER_RESEARCH', label: 'งานวิจัยในชั้นเรียน (ครูผู้สอน)' }
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setResearchCatFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    researchCatFilter === cat.id
                      ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={researchSearch}
                  onChange={(e) => setResearchSearch(e.target.value)}
                  placeholder="สืบค้นชื่องานวิจัย, สิ่งประดิษฐ์, ผู้จัดทำ..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowResearchForm((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มผลงานวิจัย/สิ่งประดิษฐ์</span>
              </button>
            </div>
          </div>

          {showResearchForm && (
            <form
              onSubmit={handleAddResearch}
              className="bg-white border-2 border-[#0F2C59]/20 rounded-2xl p-5 shadow-2xs space-y-4"
            >
              <h3 className="text-base font-extrabold text-slate-900">
                เผยแพร่ผลงานวิจัยครู หรือสิ่งประดิษฐ์คนรุ่นใหม่ของนักศึกษา
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ประเภทผลงาน</label>
                  <select
                    value={resCat}
                    onChange={(e) => setResCat(e.target.value as ResearchInnovationCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="STUDENT_INNOVATION">สิ่งประดิษฐ์คนรุ่นใหม่ (นักศึกษา)</option>
                    <option value="TEACHER_RESEARCH">งานวิจัยในชั้นเรียน (ครูผู้สอน)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">สาขาวิชา / แผนก</label>
                  <input
                    type="text"
                    value={resMajor}
                    onChange={(e) => setResMajor(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ครูที่ปรึกษา / หัวหน้าโครงการ
                  </label>
                  <input
                    type="text"
                    value={resAdvisor}
                    onChange={(e) => setResAdvisor(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชื่อผลงานวิจัย / สิ่งประดิษฐ์ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="ระบุชื่อโครงงานสิ่งประดิษฐ์หรือชื่องานวิจัย..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    คณะผู้จัดทำ (คั่นด้วยเครื่องหมายจุลภาค ,)
                  </label>
                  <input
                    type="text"
                    value={resAuthors}
                    onChange={(e) => setResAuthors(e.target.value)}
                    placeholder="เช่น นายธนภัทร สายชล, นายภูวดล ช่างกล"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  รางวัลที่ได้รับ / การตีพิมพ์เผยแพร่
                </label>
                <input
                  type="text"
                  value={resAward}
                  onChange={(e) => setResAward(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">บทคัดย่อ</label>
                <textarea
                  rows={2}
                  value={resAbstract}
                  onChange={(e) => setResAbstract(e.target.value)}
                  placeholder="สรุปแนวคิดและผลสัมฤทธิ์ของงานวิจัยหรือสิ่งประดิษฐ์..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowResearchForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#0F2C59] text-white text-xs font-extrabold cursor-pointer"
                >
                  บันทึกเข้าสู่คลังงานวิจัยและสิ่งประดิษฐ์
                </button>
              </div>
            </form>
          )}

          {/* Research Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredResearch.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold border ${
                        item.category === 'STUDENT_INNOVATION'
                          ? 'bg-amber-100 text-amber-950 border-amber-300'
                          : 'bg-sky-100 text-sky-950 border-sky-300'
                      }`}
                    >
                      {item.category_label}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-500">
                      รหัส {item.code} | ปีการศึกษา {item.academic_year}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    {item.title}
                  </h3>

                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold">
                    <Award className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>{item.award_highlight}</span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{item.abstract_text}</p>

                  <div className="text-xs text-slate-700 space-y-1 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                    <div>
                      <span className="font-bold">คณะผู้วิจัย/ผู้ประดิษฐ์:</span>{' '}
                      {item.authors.join(', ')}
                    </div>
                    <div>
                      <span className="font-bold">ที่ปรึกษา:</span> {item.advisor_name} |{' '}
                      <span className="font-bold">แผนกวิชา:</span> {item.department_major}
                    </div>
                  </div>
                </div>

                {/* Stats & Action Buttons */}
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-4 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                      <Eye className="w-4 h-4 text-sky-600" />
                      <span>ยอดเข้าชม:</span>
                      <span className="font-mono font-extrabold text-slate-900">
                        {item.view_count.toLocaleString()}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                      <Download className="w-4 h-4 text-emerald-600" />
                      <span>ยอดดาวน์โหลด:</span>
                      <span className="font-mono font-extrabold text-emerald-800">
                        {item.download_count.toLocaleString()}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleResearchMetric(item.id, 'VIEW')}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>เปิดอ่าน (+1 View)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResearchMetric(item.id, 'DOWNLOAD')}
                      className="px-3 py-1.5 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>ดาวน์โหลด PDF ({item.file_size_label})</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: ALUMNI DIRECTORY & EMPLOYMENT TRACKING */}
      {activeTab === 'alumni' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: 'ทุกสถานะภาวะการมีงานทำ' },
                  { id: 'EMPLOYED_IN_FIELD', label: 'มีงานทำตรงสาขา' },
                  { id: 'HIGHER_EDUCATION', label: 'ศึกษาต่อ' },
                  { id: 'ENTREPRENEUR', label: 'ธุรกิจส่วนตัว' }
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setAlumniStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    alumniStatusFilter === st.id
                      ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={alumniSearch}
                  onChange={(e) => setAlumniSearch(e.target.value)}
                  placeholder="ค้นหาชื่อศิษย์เก่า, รหัส, สถานประกอบการ..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowAlumniForm((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>ขึ้นทะเบียนศิษย์เก่าใหม่</span>
              </button>
            </div>
          </div>

          {showAlumniForm && (
            <form
              onSubmit={handleAddAlumni}
              className="bg-white border-2 border-[#0F2C59]/20 rounded-2xl p-5 shadow-2xs space-y-4"
            >
              <h3 className="text-base font-extrabold text-slate-900">
                บันทึกข้อมูลทะเบียนศิษย์เก่าและติดตามภาวะการมีงานทำ
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    รหัสประจำตัวศิษย์เก่า *
                  </label>
                  <input
                    type="text"
                    required
                    value={almCode}
                    onChange={(e) => setAlmCode(e.target.value)}
                    placeholder="เช่น 6530101022"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชื่อ-นามสกุล *
                  </label>
                  <input
                    type="text"
                    required
                    value={almName}
                    onChange={(e) => setAlmName(e.target.value)}
                    placeholder="ระบุชื่อ-นามสกุล..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ปีการศึกษาที่จบ / ระดับ
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={almYear}
                      onChange={(e) => setAlmYear(e.target.value)}
                      className="w-1/2 px-3 py-2 text-sm border border-slate-300 rounded-xl"
                    />
                    <select
                      value={almLevel}
                      onChange={(e) => setAlmLevel(e.target.value as 'ปวช.' | 'ปวส.')}
                      className="w-1/2 px-2 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="ปวช.">ปวช.</option>
                      <option value="ปวส.">ปวส.</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">สาขาวิชาที่จบ</label>
                  <input
                    type="text"
                    value={almMajor}
                    onChange={(e) => setAlmMajor(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ภาวะการมีงานทำ
                  </label>
                  <select
                    value={almStatus}
                    onChange={(e) => setAlmStatus(e.target.value as AlumniEmploymentStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="EMPLOYED_IN_FIELD">มีงานทำตรงสาขา</option>
                    <option value="EMPLOYED_OTHER">มีงานทำนอกสาขา</option>
                    <option value="HIGHER_EDUCATION">ศึกษาต่อระดับอุดมศึกษา</option>
                    <option value="ENTREPRENEUR">ประกอบธุรกิจส่วนตัว</option>
                    <option value="SEEKING_JOB">อยู่ระหว่างหางานทำ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    สถานประกอบการ / มหาวิทยาลัย
                  </label>
                  <input
                    type="text"
                    value={almCompany}
                    onChange={(e) => setAlmCompany(e.target.value)}
                    placeholder="ระบุชื่อบริษัทหรือมหาวิทยาลัย..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ตำแหน่งงาน / คณะที่ศึกษาต่อ
                  </label>
                  <input
                    type="text"
                    value={almPosition}
                    onChange={(e) => setAlmPosition(e.target.value)}
                    placeholder="ระบุตำแหน่งงาน..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    รายได้เฉลี่ยต่อเดือน (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={almIncome}
                    onChange={(e) => setAlmIncome(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAlumniForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#0F2C59] text-white text-xs font-extrabold cursor-pointer"
                >
                  บันทึกข้อมูลศิษย์เก่า
                </button>
              </div>
            </form>
          )}

          {/* Alumni Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 text-xs font-extrabold border-b border-slate-200">
                    <th className="py-3.5 px-4">รหัสนักศึกษา / รุ่นปีที่จบ</th>
                    <th className="py-3.5 px-4">ชื่อ-นามสกุลศิษย์เก่า</th>
                    <th className="py-3.5 px-4">ระดับ / สาขาวิชา</th>
                    <th className="py-3.5 px-4">ภาวะการมีงานทำ</th>
                    <th className="py-3.5 px-4">สถานประกอบการ / มหาวิทยาลัย & ตำแหน่ง</th>
                    <th className="py-3.5 px-4 text-right">เงินเดือนเฉลี่ย</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                  {filteredAlumni.map((alm) => (
                    <tr key={alm.id} className="hover:bg-slate-50/90">
                      <td className="py-3.5 px-4 font-mono">
                        <div className="font-extrabold text-[#0F2C59]">{alm.student_code}</div>
                        <div className="text-xs text-slate-500">รุ่นปี พ.ศ. {alm.graduation_year}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-slate-900">{alm.full_name}</div>
                        <div className="text-xs text-slate-500">
                          โทร. {alm.phone} | {alm.email}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-800">
                        {alm.graduated_level} ({alm.major_name})
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                          <Briefcase className="w-3.5 h-3.5" />
                          <span>{alm.employment_status_label}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-slate-900">
                          {alm.company_or_university}
                        </div>
                        <div className="text-xs text-slate-600">
                          {alm.job_position} (จ.{alm.province})
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-extrabold text-slate-900">
                        {alm.monthly_income > 0
                          ? `฿${alm.monthly_income.toLocaleString()}`
                          : 'ศึกษาต่อ'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STUDENT DORMITORY CHECK-IN / CHECK-OUT */}
      {activeTab === 'dormitory' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                ระบบเช็คชื่อเข้า-ออกหอพักนักศึกษา (Student Dormitory Roll-Call & Curfew Monitor)
              </h2>
              <p className="text-xs text-slate-600">
                บันทึกเวลาเข้าหอพักรอบค่ำ (กำหนดเคอร์ฟิว 20:30 น.) และการขออนุญาตเช็คเอาท์ลากลับบ้านผู้ปกครอง
              </p>
            </div>

            <div className="flex items-center gap-2">
              {(
                [
                  'ALL',
                  'หอพักนักศึกษาชาย อาคารตากสิน 1',
                  'หอพักนักศึกษาหญิง อาคารตากสิน 2'
                ] as const
              ).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setDormBuildingFilter(b)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    dormBuildingFilter === b
                      ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {b === 'ALL' ? 'ทุกอาคารหอพัก' : b}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Residents Table */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="w-full max-w-full overflow-x-auto">
                <table className="w-full min-w-[760px] text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-xs font-extrabold border-b border-slate-200">
                      <th className="py-3 px-4">ห้องพัก / เตียง</th>
                      <th className="py-3 px-4">นักศึกษาหอพัก</th>
                      <th className="py-3 px-4">สถานะปัจจุบัน</th>
                      <th className="py-3 px-4">เวลาเข้า-ออกล่าสุด</th>
                      <th className="py-3 px-4 text-right">บันทึกเช็คชื่อเข้า-ออก</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                    {filteredDormResidents.map((res) => (
                      <tr key={res.id} className="hover:bg-slate-50/90">
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-extrabold text-[#0F2C59]">
                            ห้อง {res.room_number} (เตียง {res.bed_no})
                          </div>
                          <div className="text-[11px] text-slate-500">{res.building_name}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-slate-900">{res.student_name}</div>
                          <div className="text-xs text-slate-500">
                            {res.student_code} | {res.study_level} ({res.major_name})
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          {res.current_status === 'IN_DORM' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>อยู่ในหอพัก</span>
                            </span>
                          )}
                          {res.current_status === 'CHECKED_OUT_HOME' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-sky-100 text-sky-900 border border-sky-300">
                              <Home className="w-3.5 h-3.5" />
                              <span>ลากลับบ้าน</span>
                            </span>
                          )}
                          {res.current_status === 'LATE_RETURN' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                              <Clock className="w-3.5 h-3.5" />
                              <span>เข้าหอล่าช้าหลัง 20:30 น.</span>
                            </span>
                          )}
                          <div className="text-[11px] text-slate-500 mt-1">{res.curfew_note}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                          <div>
                            เข้า:{' '}
                            {res.last_check_in_at
                              ? new Date(res.last_check_in_at).toLocaleString('th-TH', {
                                  dateStyle: 'short',
                                  timeStyle: 'short'
                                })
                              : '-'}
                          </div>
                          <div>
                            ออก:{' '}
                            {res.last_check_out_at
                              ? new Date(res.last_check_out_at).toLocaleString('th-TH', {
                                  dateStyle: 'short',
                                  timeStyle: 'short'
                                })
                              : '-'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDormCheck(res.id, 'IN_DORM')}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                            >
                              เช็คชื่อเข้าหอ
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDormCheck(res.id, 'CHECKED_OUT_HOME')}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                            >
                              ออกกลับบ้าน
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDormCheck(res.id, 'LATE_RETURN')}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                            >
                              บันทึกเข้าสาย
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Dorm Check-In/Out Real-Time Audit Log */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F2C59]" />
                <span>ประวัติการเช็คชื่อเข้า-ออกหอพักล่าสุด</span>
              </h3>
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {dormLogs.map((log) => (
                  <div
                    key={log.id}
                    className="border border-slate-200 rounded-xl p-3 bg-slate-50 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-extrabold text-slate-900">
                      <span>
                        [{log.room_number}] {log.student_name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {new Date(log.recorded_at).toLocaleTimeString('th-TH')}
                      </span>
                    </div>
                    <div className="font-bold text-[#0F2C59]">{log.action_label}</div>
                    <div className="text-slate-600">{log.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
