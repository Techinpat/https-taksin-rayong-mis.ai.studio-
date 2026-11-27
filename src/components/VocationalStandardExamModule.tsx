import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap,
  CalendarDays,
  ClipboardCheck,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Search,
  Plus,
  Users,
  X,
  FileCheck2,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface VocationalStandardExamModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type ExamModuleTab = 'eligibility' | 'schedule_committee' | 'scoring_cert';
type GradLevel = 'ปวช.3' | 'ปวส.2';
type EligibilityStatus = 'มีสิทธิ์เข้าสอบ' | 'รอตรวจสอบ' | 'ขาดสิทธิ์';

interface GradStudent {
  id: string;
  studentCode: string;
  fullName: string;
  level: GradLevel;
  major: string;
  creditsEarned: number;
  creditsRequired: number;
  activityPassed: boolean;
  internshipPassed: boolean;
  eligibility: EligibilityStatus;
  scheduleId: string;
  scoreKnowledge: number | null; // max 30
  scorePractice: number | null; // max 50
  scoreAttitude: number | null; // max 20
}

interface ExamSchedule {
  id: string;
  level: GradLevel;
  major: string;
  examDate: string;
  examTime: string;
  room: string;
  chairperson: string;
  externalExpert: string;
  internalCommittee: string;
}

const STORAGE_GRAD_STUDENTS = 'trct_voc_std_students_v1';
const STORAGE_EXAM_SCHEDULES = 'trct_voc_std_schedules_v1';

const INITIAL_SCHEDULES: ExamSchedule[] = [
  {
    id: 'VSE-SCH-01',
    level: 'ปวช.3',
    major: 'ช่างไฟฟ้ากำลัง',
    examDate: '2026-03-10',
    examTime: '08:30 - 16:00 น.',
    room: 'อาคารปฏิบัติการไฟฟ้า ห้อง 4101',
    chairperson: 'นายสุรชัย วัฒนเจริญ',
    externalExpert: 'นายสมหมาย อุตสาหกรรม (บมจ.ไออาร์พีซี)',
    internalCommittee: 'นายวิชัย พูลทรัพย์',
  },
  {
    id: 'VSE-SCH-02',
    level: 'ปวส.2',
    major: 'เทคโนโลยีสารสนเทศ',
    examDate: '2026-03-12',
    examTime: '09:00 - 16:00 น.',
    room: 'อาคารไอที ห้อง LAB-2',
    chairperson: 'นางสาวนฤมล เจริญสุข',
    externalExpert: 'นายธนากร โค้ดดิ้ง (บจก.ระยองซอฟต์)',
    internalCommittee: 'นายกิตติพงษ์ สุวรรณ',
  },
];

const INITIAL_STUDENTS: GradStudent[] = [
  {
    id: 'VS-001',
    studentCode: '6620104001',
    fullName: 'นายณัฐวุฒิ ศรีสมบูรณ์',
    level: 'ปวช.3',
    major: 'ช่างไฟฟ้ากำลัง',
    creditsEarned: 103,
    creditsRequired: 103,
    activityPassed: true,
    internshipPassed: true,
    eligibility: 'มีสิทธิ์เข้าสอบ',
    scheduleId: 'VSE-SCH-01',
    scoreKnowledge: 24,
    scorePractice: 42,
    scoreAttitude: 18,
  },
  {
    id: 'VS-002',
    studentCode: '6620104008',
    fullName: 'นายพิชิตชัย แสงทอง',
    level: 'ปวช.3',
    major: 'ช่างไฟฟ้ากำลัง',
    creditsEarned: 100,
    creditsRequired: 103,
    activityPassed: true,
    internshipPassed: true,
    eligibility: 'รอตรวจสอบ',
    scheduleId: 'VSE-SCH-01',
    scoreKnowledge: null,
    scorePractice: null,
    scoreAttitude: null,
  },
  {
    id: 'VS-003',
    studentCode: '6730901005',
    fullName: 'นางสาวภัทราพร วงศ์ใหญ่',
    level: 'ปวส.2',
    major: 'เทคโนโลยีสารสนเทศ',
    creditsEarned: 84,
    creditsRequired: 84,
    activityPassed: true,
    internshipPassed: true,
    eligibility: 'มีสิทธิ์เข้าสอบ',
    scheduleId: 'VSE-SCH-02',
    scoreKnowledge: 26,
    scorePractice: 22,
    scoreAttitude: 17,
  },
];

export const VocationalStandardExamModule: React.FC<VocationalStandardExamModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<ExamModuleTab>('eligibility');
  const [students, setStudents] = useState<GradStudent[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_GRAD_STUDENTS);
      return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
    } catch {
      return INITIAL_STUDENTS;
    }
  });
  const [schedules, setSchedules] = useState<ExamSchedule[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_EXAM_SCHEDULES);
      return saved ? JSON.parse(saved) : INITIAL_SCHEDULES;
    } catch {
      return INITIAL_SCHEDULES;
    }
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [levelFilter, setLevelFilter] = useState<'ALL' | GradLevel>('ALL');

  // New student eligibility form
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newLevel, setNewLevel] = useState<GradLevel>('ปวช.3');
  const [newMajor, setNewMajor] = useState('ช่างไฟฟ้ากำลัง');
  const [newCredits, setNewCredits] = useState('103');

  // New schedule form
  const [schLevel, setSchLevel] = useState<GradLevel>('ปวช.3');
  const [schMajor, setSchMajor] = useState('ช่างยนต์');
  const [schDate, setSchDate] = useState('2026-03-18');
  const [schTime, setSchTime] = useState('08:30 - 16:00 น.');
  const [schRoom, setSchRoom] = useState('');
  const [schChair, setSchChair] = useState('');
  const [schExternal, setSchExternal] = useState('');
  const [schInternal, setSchInternal] = useState('');

  const [printStudentCert, setPrintStudentCert] = useState<GradStudent | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GRAD_STUDENTS, JSON.stringify(students));
    } catch {
      // ignore
    }
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXAM_SCHEDULES, JSON.stringify(schedules));
    } catch {
      // ignore
    }
  }, [schedules]);

  const scheduleMap = useMemo(() => {
    const map: Record<string, ExamSchedule> = {};
    schedules.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [schedules]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      if (levelFilter !== 'ALL' && s.level !== levelFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.major.toLowerCase().includes(q)
      );
    });
  }, [students, searchTerm, levelFilter]);

  const evaluateExamOutcome = (stu: GradStudent) => {
    if (
      stu.scoreKnowledge === null ||
      stu.scorePractice === null ||
      stu.scoreAttitude === null
    ) {
      return { status: 'PENDING' as const, total: 0, retestParts: [] as string[] };
    }
    const total = stu.scoreKnowledge + stu.scorePractice + stu.scoreAttitude;
    const retestParts: string[] = [];
    if (stu.scoreKnowledge < 15) retestParts.push('ภาคความรู้');
    if (stu.scorePractice < 25) retestParts.push('ภาคปฏิบัติ');
    if (stu.scoreAttitude < 10) retestParts.push('คุณลักษณะที่พึงประสงค์');
    if (total < 60 && retestParts.length === 0) retestParts.push('คะแนนรวมต่ำกว่า 60');

    return {
      status: retestParts.length === 0 && total >= 60 ? ('PASSED' as const) : ('RETEST' as const),
      total,
      retestParts,
    };
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) {
      onShowToast?.('กรุณากรอกรหัสนักศึกษาและชื่อ-สกุล', 'error');
      return;
    }
    const reqCredits = newLevel === 'ปวช.3' ? 103 : 84;
    const earned = Number(newCredits) || 0;
    const item: GradStudent = {
      id: `VS-${Date.now()}`,
      studentCode: newCode.trim(),
      fullName: newName.trim(),
      level: newLevel,
      major: newMajor.trim(),
      creditsEarned: earned,
      creditsRequired: reqCredits,
      activityPassed: true,
      internshipPassed: true,
      eligibility: earned >= reqCredits ? 'มีสิทธิ์เข้าสอบ' : 'รอตรวจสอบ',
      scheduleId: schedules[0]?.id || '',
      scoreKnowledge: null,
      scorePractice: null,
      scoreAttitude: null,
    };
    setStudents((prev) => [item, ...prev]);
    setNewCode('');
    setNewName('');
    onShowToast?.(`เพิ่มรายชื่อ ${item.fullName} เข้าสู่ระบบตรวจสอบสิทธิ์แล้ว`, 'success');
  };

  const handleToggleEligibility = (id: string, status: EligibilityStatus) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, eligibility: status } : s))
    );
    onShowToast?.(`อัปเดตสิทธิ์เข้าสอบเป็น "${status}" แล้ว`, 'success');
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schRoom.trim() || !schChair.trim()) {
      onShowToast?.('กรุณาระบุห้องสอบและประธานกรรมการประเมิน', 'error');
      return;
    }
    const item: ExamSchedule = {
      id: `VSE-SCH-${Date.now()}`,
      level: schLevel,
      major: schMajor.trim(),
      examDate: schDate,
      examTime: schTime,
      room: schRoom.trim(),
      chairperson: schChair.trim(),
      externalExpert: schExternal.trim() || '-',
      internalCommittee: schInternal.trim() || '-',
    };
    setSchedules((prev) => [item, ...prev]);
    setSchRoom('');
    setSchChair('');
    setSchExternal('');
    setSchInternal('');
    onShowToast?.('บันทึกตารางสอบและคณะกรรมการประเมินเรียบร้อยแล้ว', 'success');
  };

  const handleUpdateScore = (
    id: string,
    field: 'scoreKnowledge' | 'scorePractice' | 'scoreAttitude',
    raw: string,
    maxVal: number
  ) => {
    const val = raw === '' ? null : Math.min(maxVal, Math.max(0, Number(raw)));
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: val } : s)));
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="print:hidden bg-gradient-to-r from-indigo-900 via-violet-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6 text-violet-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบสอบมาตรฐานวิชาชีพ ปวช.3 / ปวส.2 ก่อนจบการศึกษา
              </h1>
              <p className="text-sm text-violet-100/90 mt-1">
                ตรวจสอบสิทธิ์เข้าสอบ • ตารางสอบและคณะกรรมการ • ประเมิน 3 ด้าน (ความรู้/ปฏิบัติ/คุณลักษณะ) • หนังสือรับรอง A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('eligibility')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'eligibility'
                  ? 'bg-white text-indigo-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <FileCheck2 className="w-4 h-4" />
              ตรวจสอบสิทธิ์เข้าสอบ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('schedule_committee')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'schedule_committee'
                  ? 'bg-white text-indigo-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              ตารางสอบ &amp; กรรมการ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('scoring_cert')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'scoring_cert'
                  ? 'bg-white text-indigo-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              บันทึกคะแนน 3 ด้าน &amp; รับรอง A4
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: ELIGIBILITY CHECK */}
      {activeTab === 'eligibility' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddStudent}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-600" />
              เพิ่มนักศึกษาชั้นปีสุดท้ายตรวจสอบสิทธิ์
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">รหัสนักศึกษา</label>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="เช่น 6620104015"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ชื่อ-นามสกุล</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ระดับชั้น</label>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value as GradLevel)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ปวช.3">ปวช.3</option>
                  <option value="ปวส.2">ปวส.2</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">หน่วยกิตสะสม</label>
                <input
                  type="number"
                  value={newCredits}
                  onChange={(e) => setNewCredits(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สาขาวิชา</label>
              <input
                type="text"
                value={newMajor}
                onChange={(e) => setNewMajor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
            >
              เพิ่มรายชื่อตรวจสอบสิทธิ์
            </button>
          </form>

          <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                บัญชีตรวจสอบสิทธิ์เข้าสอบมาตรฐานวิชาชีพ ({filteredStudents.length} คน)
              </h2>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ค้นหารหัส / ชื่อ..."
                    className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-48"
                  />
                </div>
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value as 'ALL' | GradLevel)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ALL">ปวช.3 &amp; ปวส.2</option>
                  <option value="ปวช.3">ปวช.3</option>
                  <option value="ปวส.2">ปวส.2</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">รหัส / นักศึกษา</th>
                    <th className="py-2.5 px-3">ชั้น / สาขา</th>
                    <th className="py-2.5 px-3 text-center">หน่วยกิต</th>
                    <th className="py-2.5 px-3 text-center">กิจกรรม / ฝึกงาน</th>
                    <th className="py-2.5 px-3">สถานะสิทธิ์เข้าสอบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((stu) => (
                    <tr key={stu.id}>
                      <td className="py-3 px-3">
                        <div className="text-xs font-bold text-indigo-700">{stu.studentCode}</div>
                        <div className="font-semibold text-slate-900">{stu.fullName}</div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <span className="px-2 py-0.5 rounded bg-violet-100 text-violet-800 font-semibold">
                          {stu.level}
                        </span>
                        <div className="text-slate-700 mt-1">{stu.major}</div>
                      </td>
                      <td className="py-3 px-3 text-center text-xs font-semibold">
                        <span
                          className={
                            stu.creditsEarned >= stu.creditsRequired
                              ? 'text-emerald-700'
                              : 'text-rose-600'
                          }
                        >
                          {stu.creditsEarned}/{stu.creditsRequired}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center text-xs">
                        {stu.activityPassed && stu.internshipPassed ? (
                          <span className="text-emerald-700 font-semibold">ผ่านครบเกณฑ์</span>
                        ) : (
                          <span className="text-rose-600 font-semibold">ยังไม่ครบ</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={stu.eligibility}
                          onChange={(e) =>
                            handleToggleEligibility(stu.id, e.target.value as EligibilityStatus)
                          }
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                            stu.eligibility === 'มีสิทธิ์เข้าสอบ'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : stu.eligibility === 'ขาดสิทธิ์'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          <option value="มีสิทธิ์เข้าสอบ">มีสิทธิ์เข้าสอบ</option>
                          <option value="รอตรวจสอบ">รอตรวจสอบ</option>
                          <option value="ขาดสิทธิ์">ขาดสิทธิ์</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCHEDULE & COMMITTEE */}
      {activeTab === 'schedule_committee' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateSchedule}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3">
              จัดตารางสอบและแต่งตั้งคณะกรรมการประเมิน
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ระดับชั้น</label>
                <select
                  value={schLevel}
                  onChange={(e) => setSchLevel(e.target.value as GradLevel)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ปวช.3">ปวช.3</option>
                  <option value="ปวส.2">ปวส.2</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">สาขาวิชา</label>
                <input
                  type="text"
                  value={schMajor}
                  onChange={(e) => setSchMajor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันที่สอบ</label>
                <input
                  type="date"
                  value={schDate}
                  onChange={(e) => setSchDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เวลาสอบ</label>
                <input
                  type="text"
                  value={schTime}
                  onChange={(e) => setSchTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ห้องสอบ / โรงฝึกงาน</label>
              <input
                type="text"
                value={schRoom}
                onChange={(e) => setSchRoom(e.target.value)}
                placeholder="เช่น อาคารปฏิบัติการ 1102"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ประธานกรรมการประเมิน</label>
              <input
                type="text"
                value={schChair}
                onChange={(e) => setSchChair(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                กรรมการผู้ทรงคุณวุฒิ / สถานประกอบการ
              </label>
              <input
                type="text"
                value={schExternal}
                onChange={(e) => setSchExternal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">กรรมการและเลขานุการ</label>
              <input
                type="text"
                value={schInternal}
                onChange={(e) => setSchInternal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
            >
              บันทึกตารางสอบและกรรมการ
            </button>
          </form>

          <div className="xl:col-span-8 space-y-4">
            {schedules.map((sch) => (
              <div
                key={sch.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 text-xs font-bold">
                    {sch.level} • {sch.major}
                  </span>
                  <span className="text-xs text-slate-500">
                    {sch.examDate} ({sch.examTime})
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900">สถานที่สอบ: {sch.room}</div>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 text-xs text-slate-700 space-y-1">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-600" />
                    คณะกรรมการประเมินมาตรฐานวิชาชีพ:
                  </div>
                  <div>1. ประธานกรรมการ: {sch.chairperson}</div>
                  <div>2. กรรมการสถานประกอบการ/ผู้ทรงคุณวุฒิ: {sch.externalExpert}</div>
                  <div>3. กรรมการและเลขานุการ: {sch.internalCommittee}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: 3-ASPECT SCORING & PRINTABLE A4 CERTIFICATE */}
      {activeTab === 'scoring_cert' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              บันทึกคะแนนสอบมาตรฐานวิชาชีพครบ 3 ด้าน
            </h2>
            <p className="text-xs text-slate-500">
              เกณฑ์ผ่าน: คะแนนรวม ≥ 60/100 และแต่ละด้านต้องผ่านเกณฑ์ขั้นต่ำ 50% (ความรู้ ≥ 15/30, ปฏิบัติ ≥ 25/50, คุณลักษณะ ≥ 10/20)
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">รหัส / นักศึกษา</th>
                  <th className="py-2.5 px-3 text-center">ภาคความรู้ (30)</th>
                  <th className="py-2.5 px-3 text-center">ภาคปฏิบัติ (50)</th>
                  <th className="py-2.5 px-3 text-center">คุณลักษณะฯ (20)</th>
                  <th className="py-2.5 px-3 text-center">รวม (100)</th>
                  <th className="py-2.5 px-3 text-center">ผลการประเมิน</th>
                  <th className="py-2.5 px-3 text-right">หนังสือรับรอง A4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((stu) => {
                  const outcome = evaluateExamOutcome(stu);
                  return (
                    <tr key={stu.id}>
                      <td className="py-3 px-3">
                        <div className="text-xs font-bold text-indigo-700">{stu.studentCode}</div>
                        <div className="font-semibold text-slate-900">{stu.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {stu.level} • {stu.major}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={stu.scoreKnowledge ?? ''}
                          onChange={(e) =>
                            handleUpdateScore(stu.id, 'scoreKnowledge', e.target.value, 30)
                          }
                          placeholder="-"
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-center text-sm"
                        />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={stu.scorePractice ?? ''}
                          onChange={(e) =>
                            handleUpdateScore(stu.id, 'scorePractice', e.target.value, 50)
                          }
                          placeholder="-"
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-center text-sm"
                        />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={stu.scoreAttitude ?? ''}
                          onChange={(e) =>
                            handleUpdateScore(stu.id, 'scoreAttitude', e.target.value, 20)
                          }
                          placeholder="-"
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-center text-sm"
                        />
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-900">
                        {outcome.status === 'PENDING' ? '-' : outcome.total}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {outcome.status === 'PENDING' && (
                          <span className="text-xs text-slate-400">รอบันทึกคะแนน</span>
                        )}
                        {outcome.status === 'PASSED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> ผ่านมาตรฐานวิชาชีพ
                          </span>
                        )}
                        {outcome.status === 'RETEST' && (
                          <div className="inline-flex flex-col items-center">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold">
                              <AlertTriangle className="w-3.5 h-3.5" /> สอบซ่อม
                            </span>
                            <span className="text-[11px] text-rose-600 mt-0.5">
                              ซ่อม: {outcome.retestParts.join(', ')}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {outcome.status === 'PASSED' ? (
                          <button
                            type="button"
                            onClick={() => setPrintStudentCert(stu)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                          >
                            <Printer className="w-3.5 h-3.5" /> หนังสือรับรอง A4
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRINT A4: VOCATIONAL STANDARD CERTIFICATE */}
      {printStudentCert && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                หนังสือรับรองผลการประเมินมาตรฐานวิชาชีพ (A4)
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintStudentCert(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-4 border-double border-indigo-900 p-8 space-y-5 text-slate-900 bg-white">
              <div className="text-center space-y-2 border-b border-slate-300 pb-4">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-16 h-16 object-contain mx-auto"
                />
                <h2 className="text-xl font-bold text-indigo-950">
                  หนังสือรับรองผลการประเมินมาตรฐานวิชาชีพ
                </h2>
                <p className="text-sm font-semibold">
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (สังกัด อบจ.ระยอง)
                </p>
              </div>

              <div className="space-y-2 text-sm">
                <p>
                  หนังสือรับรองฉบับนี้ให้ไว้เพื่อแสดงว่า{' '}
                  <span className="font-bold text-base">{printStudentCert.fullName}</span>{' '}
                  รหัสนักศึกษา <span className="font-bold">{printStudentCert.studentCode}</span>
                </p>
                <p>
                  ระดับชั้น <span className="font-bold">{printStudentCert.level}</span> สาขาวิชา{' '}
                  <span className="font-bold">{printStudentCert.major}</span>{' '}
                  ได้เข้ารับการประเมินมาตรฐานวิชาชีพตามหลักสูตรสำนักงานคณะกรรมการการอาชีวศึกษา
                  ปรากฏผลการประเมินดังนี้:
                </p>
              </div>

              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2 text-left">องค์ประกอบการประเมิน (3 ด้าน)</th>
                    <th className="border border-slate-800 p-2 text-center w-24">คะแนนเต็ม</th>
                    <th className="border border-slate-800 p-2 text-center w-24">คะแนนที่ได้</th>
                    <th className="border border-slate-800 p-2 text-center w-24">ผลการประเมิน</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-800 p-2">1. ภาคความรู้ (ทฤษฎี)</td>
                    <td className="border border-slate-800 p-2 text-center">30</td>
                    <td className="border border-slate-800 p-2 text-center">
                      {printStudentCert.scoreKnowledge}
                    </td>
                    <td className="border border-slate-800 p-2 text-center font-bold">ผ่าน</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-800 p-2">2. ภาคปฏิบัติ (ทักษะวิชาชีพ)</td>
                    <td className="border border-slate-800 p-2 text-center">50</td>
                    <td className="border border-slate-800 p-2 text-center">
                      {printStudentCert.scorePractice}
                    </td>
                    <td className="border border-slate-800 p-2 text-center font-bold">ผ่าน</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-800 p-2">3. คุณลักษณะที่พึงประสงค์</td>
                    <td className="border border-slate-800 p-2 text-center">20</td>
                    <td className="border border-slate-800 p-2 text-center">
                      {printStudentCert.scoreAttitude}
                    </td>
                    <td className="border border-slate-800 p-2 text-center font-bold">ผ่าน</td>
                  </tr>
                  <tr className="bg-slate-50 font-bold">
                    <td className="border border-slate-800 p-2">รวมคะแนนสุทธิ</td>
                    <td className="border border-slate-800 p-2 text-center">100</td>
                    <td className="border border-slate-800 p-2 text-center">
                      {(printStudentCert.scoreKnowledge || 0) +
                        (printStudentCert.scorePractice || 0) +
                        (printStudentCert.scoreAttitude || 0)}
                    </td>
                    <td className="border border-slate-800 p-2 text-center text-emerald-700">
                      ผ่านมาตรฐานวิชาชีพ
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>
                    ({scheduleMap[printStudentCert.scheduleId]?.chairperson || 'ประธานกรรมการประเมิน'})
                  </div>
                  <div className="text-slate-600">ประธานกรรมการประเมินมาตรฐานวิชาชีพ</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                  <div className="text-slate-600">ผู้รับรองผลการประเมิน</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
