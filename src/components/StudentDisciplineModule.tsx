import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  CalendarDays,
  DoorOpen,
  Printer,
  Plus,
  Minus,
  Search,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface StudentDisciplineModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type DisciplineTab = 'behavior_scores' | 'duty_roster' | 'gate_pass';
type PrintDocMode = 'PARENT_INVITE' | 'PROBATION_BOND';

interface DisciplineStudent {
  id: string;
  studentCode: string;
  fullName: string;
  levelMajor: string;
  parentPhone: string;
  score: number; // initial 100
  logs: { id: string; date: string; type: 'DEDUCT' | 'ADD'; reason: string; points: number }[];
}

interface DisciplineDuty {
  id: string;
  dayLabel: string;
  timeSlot: string;
  checkpoint: string;
  teacherName: string;
}

interface GatePassRecord {
  id: string;
  passNo: string;
  studentCode: string;
  studentName: string;
  levelMajor: string;
  reason: string;
  outTime: string;
  returnTime: string;
  approvedBy: string;
  date: string;
}

const STORAGE_DISC_STUDENTS = 'trct_discipline_students_v1';
const STORAGE_DISC_DUTY = 'trct_discipline_duty_v1';
const STORAGE_GATE_PASS = 'trct_discipline_gatepass_v1';

const OFFENSE_PRESETS = [
  { label: 'มาสายเกินเวลาที่กำหนด (-5)', points: 5 },
  { label: 'แต่งกายผิดระเบียบ/ไม่สวมหมวกกันน็อก (-10)', points: 10 },
  { label: 'หนีเรียน / ขาดเรียนโดยไม่มีเหตุอันควร (-15)', points: 15 },
  { label: 'สูบบุหรี่ / บุหรี่ไฟฟ้าในสถานศึกษา (-30)', points: 30 },
  { label: 'ทะเลาะวิวาท / ก่อเหตุความวุ่นวาย (-40)', points: 40 },
];

const INITIAL_STUDENTS: DisciplineStudent[] = [
  {
    id: 'DS-01',
    studentCode: '6720104012',
    fullName: 'นายธนากร ศรีประเสริฐ',
    levelMajor: 'ปวช.2 ช่างยนต์',
    parentPhone: '081-445-9901',
    score: 45,
    logs: [
      { id: 'L1', date: '2026-02-10', type: 'DEDUCT', reason: 'หนีเรียน (-15)', points: 15 },
      { id: 'L2', date: '2026-02-18', type: 'DEDUCT', reason: 'ทะเลาะวิวาท (-40)', points: 40 },
    ],
  },
  {
    id: 'DS-02',
    studentCode: '6720104025',
    fullName: 'นายพิชิตชัย แสงทอง',
    levelMajor: 'ปวช.3 ช่างไฟฟ้ากำลัง',
    parentPhone: '089-221-7788',
    score: 65,
    logs: [
      { id: 'L3', date: '2026-02-14', type: 'DEDUCT', reason: 'สูบบุหรี่ในสถานศึกษา (-30)', points: 30 },
      { id: 'L4', date: '2026-02-20', type: 'DEDUCT', reason: 'มาสาย (-5)', points: 5 },
    ],
  },
  {
    id: 'DS-03',
    studentCode: '6730901005',
    fullName: 'นางสาวภัทราพร วงศ์ใหญ่',
    levelMajor: 'ปวส.2 เทคโนโลยีสารสนเทศ',
    parentPhone: '086-332-1190',
    score: 100,
    logs: [],
  },
];

const INITIAL_DUTY: DisciplineDuty[] = [
  {
    id: 'DT-01',
    dayLabel: 'จันทร์ - อังคาร',
    timeSlot: '07:15 - 08:15 น.',
    checkpoint: 'ประตูหน้าวิทยาลัยฯ (ตรวจระเบียบ/หมวกกันน็อก)',
    teacherName: 'อาจารย์ประเสริฐ ชัยมงคล, อาจารย์ธีรภัทร พงษ์พิพัฒน์',
  },
  {
    id: 'DT-02',
    dayLabel: 'พุธ - พฤหัสบดี',
    timeSlot: '11:45 - 12:45 น.',
    checkpoint: 'โรงอาหารและอาคารฝึกงาน',
    teacherName: 'อาจารย์สมศักดิ์ วิริยะกุล, อาจารย์พรทิพย์ ศรีวิไล',
  },
  {
    id: 'DT-03',
    dayLabel: 'ศุกร์',
    timeSlot: '15:30 - 16:30 น.',
    checkpoint: 'ประตูทางออกและลานจอดรถนักศึกษา',
    teacherName: 'อาจารย์กิตติพงษ์ สุวรรณ',
  },
];

const INITIAL_GATE_PASSES: GatePassRecord[] = [
  {
    id: 'GP-01',
    passNo: 'GP-69-001',
    studentCode: '6720104025',
    studentName: 'นายพิชิตชัย แสงทอง',
    levelMajor: 'ปวช.3 ช่างไฟฟ้ากำลัง',
    reason: 'พบแพทย์ตามนัดโรงพยาบาลระยอง (มีใบนัด)',
    outTime: '10:30 น.',
    returnTime: '14:00 น.',
    approvedBy: 'อาจารย์ประเสริฐ ชัยมงคล',
    date: '2026-02-25',
  },
];

export const StudentDisciplineModule: React.FC<StudentDisciplineModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<DisciplineTab>('behavior_scores');
  const [students, setStudents] = useState<DisciplineStudent[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_DISC_STUDENTS);
      return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
    } catch {
      return INITIAL_STUDENTS;
    }
  });
  const [dutyList, setDutyList] = useState<DisciplineDuty[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_DISC_DUTY);
      return saved ? JSON.parse(saved) : INITIAL_DUTY;
    } catch {
      return INITIAL_DUTY;
    }
  });
  const [gatePasses, setGatePasses] = useState<GatePassRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_GATE_PASS);
      return saved ? JSON.parse(saved) : INITIAL_GATE_PASSES;
    } catch {
      return INITIAL_GATE_PASSES;
    }
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(INITIAL_STUDENTS[0].id);
  const [actionType, setActionType] = useState<'DEDUCT' | 'ADD'>('DEDUCT');
  const [actionReason, setActionReason] = useState(OFFENSE_PRESETS[0].label);
  const [actionPoints, setActionPoints] = useState('5');

  // Duty form
  const [dutyDay, setDutyDay] = useState('');
  const [dutyTime, setDutyTime] = useState('07:15 - 08:15 น.');
  const [dutyPoint, setDutyPoint] = useState('');
  const [dutyTeacher, setDutyTeacher] = useState('');

  // Gate pass form
  const [gpCode, setGpCode] = useState('');
  const [gpName, setGpName] = useState('');
  const [gpMajor, setGpMajor] = useState('ปวช.2 ช่างยนต์');
  const [gpReason, setGpReason] = useState('');
  const [gpOut, setGpOut] = useState('10:00 น.');
  const [gpReturn, setGpReturn] = useState('13:00 น.');

  const [printDoc, setPrintDoc] = useState<{
    student: DisciplineStudent;
    mode: PrintDocMode;
  } | null>(null);
  const [printGatePass, setPrintGatePass] = useState<GatePassRecord | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DISC_STUDENTS, JSON.stringify(students));
    } catch {
      // ignore
    }
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DISC_DUTY, JSON.stringify(dutyList));
    } catch {
      // ignore
    }
  }, [dutyList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GATE_PASS, JSON.stringify(gatePasses));
    } catch {
      // ignore
    }
  }, [gatePasses]);

  const atRiskStudents = useMemo(
    () => students.filter((s) => s.score < 70),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.levelMajor.toLowerCase().includes(q)
      );
    });
  }, [students, searchTerm]);

  const handleScoreAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    const pts = Math.max(1, Number(actionPoints) || 5);
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== selectedStudentId) return s;
        const nextScore =
          actionType === 'DEDUCT' ? Math.max(0, s.score - pts) : Math.min(100, s.score + pts);
        return {
          ...s,
          score: nextScore,
          logs: [
            {
              id: `L-${Date.now()}`,
              date: new Date().toISOString().slice(0, 10),
              type: actionType,
              reason: actionReason.trim() || '-',
              points: pts,
            },
            ...s.logs,
          ],
        };
      })
    );
    onShowToast?.(
      actionType === 'DEDUCT'
        ? `บันทึกหักคะแนนความประพฤติ -${pts} คะแนนแล้ว`
        : `บันทึกเพิ่มคะแนนบำเพ็ญประโยชน์ +${pts} คะแนนแล้ว`,
      'success'
    );
  };

  const handleAddDuty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dutyDay.trim() || !dutyPoint.trim() || !dutyTeacher.trim()) return;
    setDutyList((prev) => [
      ...prev,
      {
        id: `DT-${Date.now()}`,
        dayLabel: dutyDay.trim(),
        timeSlot: dutyTime.trim(),
        checkpoint: dutyPoint.trim(),
        teacherName: dutyTeacher.trim(),
      },
    ]);
    setDutyDay('');
    setDutyPoint('');
    setDutyTeacher('');
    onShowToast?.('เพิ่มตารางเวรครูฝ่ายปกครองเรียบร้อยแล้ว', 'success');
  };

  const handleIssueGatePass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gpCode.trim() || !gpName.trim() || !gpReason.trim()) {
      onShowToast?.('กรุณากรอกข้อมูลนักศึกษาและเหตุผลการออกนอกบริเวณ', 'error');
      return;
    }
    const item: GatePassRecord = {
      id: `GP-${Date.now()}`,
      passNo: `GP-69-${String(gatePasses.length + 1).padStart(3, '0')}`,
      studentCode: gpCode.trim(),
      studentName: gpName.trim(),
      levelMajor: gpMajor.trim(),
      reason: gpReason.trim(),
      outTime: gpOut,
      returnTime: gpReturn,
      approvedBy: currentUser.full_name,
      date: new Date().toISOString().slice(0, 10),
    };
    setGatePasses((prev) => [item, ...prev]);
    setGpCode('');
    setGpName('');
    setGpReason('');
    onShowToast?.(`ออกใบอนุญาตออกนอกบริเวณ ${item.passNo} เรียบร้อยแล้ว`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-red-900 via-rose-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-rose-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการงานฝ่ายปกครองและพฤติกรรมผู้เรียน
              </h1>
              <p className="text-sm text-rose-100/90 mt-1">
                คะแนนความประพฤติ (100 คะแนน) • แจ้งเตือนกลุ่มเสี่ยง • หนังสือเชิญผู้ปกครอง/ทัณฑ์บน A4 • Gate Pass | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('behavior_scores')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'behavior_scores'
                  ? 'bg-white text-rose-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              คะแนนความประพฤติ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('duty_roster')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'duty_roster'
                  ? 'bg-white text-rose-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              ตารางเวรครูฝ่ายปกครอง
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gate_pass')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'gate_pass'
                  ? 'bg-white text-rose-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <DoorOpen className="w-4 h-4" />
              ใบขออนุญาตออกนอกบริเวณ (Gate Pass)
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: BEHAVIOR SCORES & AT-RISK ALERT */}
      {activeTab === 'behavior_scores' && (
        <div className="print:hidden space-y-6">
          {atRiskStudents.length > 0 && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-rose-900 text-sm">
                    แจ้งเตือนกลุ่มเสี่ยงด้านความประพฤติ ({atRiskStudents.length} คน คะแนนต่ำกว่า 70)
                  </div>
                  <div className="text-xs text-rose-700 mt-0.5">
                    {atRiskStudents.map((s) => `${s.fullName} (${s.score} คะแนน)`).join(' • ')}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <form
              onSubmit={handleScoreAdjust}
              className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
            >
              <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3">
                บันทึกหักคะแนนความผิด / เพิ่มคะแนนบำเพ็ญประโยชน์
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">นักศึกษา</label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} (คงเหลือ {s.score})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActionType('DEDUCT');
                    setActionReason(OFFENSE_PRESETS[0].label);
                    setActionPoints(String(OFFENSE_PRESETS[0].points));
                  }}
                  className={`py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 ${
                    actionType === 'DEDUCT'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  <Minus className="w-3.5 h-3.5" /> หักคะแนนความผิด
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionType('ADD');
                    setActionReason('บำเพ็ญประโยชน์ / จิตอาสาช่วยงานวิทยาลัย');
                    setActionPoints('10');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 ${
                    actionType === 'ADD'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" /> บำเพ็ญประโยชน์
                </button>
              </div>

              {actionType === 'DEDUCT' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    เลือกฐานความผิดมาตรฐาน
                  </label>
                  <select
                    onChange={(e) => {
                      const preset = OFFENSE_PRESETS.find((p) => p.label === e.target.value);
                      if (preset) {
                        setActionReason(preset.label);
                        setActionPoints(String(preset.points));
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    {OFFENSE_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  รายละเอียด / เหตุผล
                </label>
                <input
                  type="text"
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">จำนวนคะแนน</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={actionPoints}
                  onChange={(e) => setActionPoints(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                className={`w-full py-2.5 rounded-xl text-white font-semibold text-sm ${
                  actionType === 'DEDUCT'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                บันทึกคะแนนความประพฤติ
              </button>
            </form>

            <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-bold text-slate-900">
                  บัญชีคะแนนความประพฤตินักศึกษา ({filteredStudents.length} คน)
                </h2>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ค้นหารหัส / ชื่อนักศึกษา..."
                    className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {filteredStudents.map((s) => {
                  const isCritical = s.score < 50;
                  const isWatch = s.score >= 50 && s.score < 70;
                  return (
                    <div
                      key={s.id}
                      className={`border rounded-xl p-4 space-y-2 ${
                        isCritical
                          ? 'border-rose-300 bg-rose-50/40'
                          : isWatch
                            ? 'border-amber-300 bg-amber-50/30'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-500">{s.studentCode}</span>
                            {isCritical && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white">
                                กลุ่มเสี่ยงวิกฤต (&lt; 50)
                              </span>
                            )}
                            {isWatch && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500 text-white">
                                เฝ้าระวัง (&lt; 70)
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-slate-900">{s.fullName}</h4>
                          <div className="text-xs text-slate-600">
                            {s.levelMajor} • โทรผู้ปกครอง: {s.parentPhone}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-[11px] text-slate-500">คะแนนคงเหลือ</div>
                            <div
                              className={`text-2xl font-bold ${
                                isCritical
                                  ? 'text-rose-600'
                                  : isWatch
                                    ? 'text-amber-600'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {s.score}/100
                            </div>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPrintDoc({ student: s, mode: 'PARENT_INVITE' })}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              <Printer className="w-3 h-3" /> เชิญผู้ปกครอง A4
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintDoc({ student: s, mode: 'PROBATION_BOND' })}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              <Printer className="w-3 h-3" /> ใบทำทัณฑ์บน A4
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DUTY ROSTER */}
      {activeTab === 'duty_roster' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddDuty}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b pb-2">เพิ่มเวรครูฝ่ายปกครอง</h3>
            <input
              type="text"
              value={dutyDay}
              onChange={(e) => setDutyDay(e.target.value)}
              placeholder="วันปฏิบัติหน้าที่ (เช่น จันทร์ - พุธ)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              value={dutyTime}
              onChange={(e) => setDutyTime(e.target.value)}
              placeholder="ช่วงเวลา"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={dutyPoint}
              onChange={(e) => setDutyPoint(e.target.value)}
              placeholder="จุดตรวจ / บริเวณ"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              value={dutyTeacher}
              onChange={(e) => setDutyTeacher(e.target.value)}
              placeholder="รายชื่อครูเวรฝ่ายปกครอง"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold"
            >
              เพิ่มตารางเวร
            </button>
          </form>

          <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="font-bold text-slate-900">ตารางเวรครูฝ่ายปกครองประจำสัปดาห์</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-y">
                  <tr>
                    <th className="py-2 px-3">วัน / เวลา</th>
                    <th className="py-2 px-3">จุดปฏิบัติหน้าที่</th>
                    <th className="py-2 px-3">ครูเวรฝ่ายปกครอง</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {dutyList.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{d.dayLabel}</div>
                        <div className="text-slate-500">{d.timeSlot}</div>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{d.checkpoint}</td>
                      <td className="py-2.5 px-3 text-slate-700">{d.teacherName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GATE PASS */}
      {activeTab === 'gate_pass' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleIssueGatePass}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b pb-2">
              ออกใบขออนุญาตออกนอกบริเวณวิทยาลัยฯ (Gate Pass)
            </h3>
            <input
              type="text"
              value={gpCode}
              onChange={(e) => setGpCode(e.target.value)}
              placeholder="รหัสนักศึกษา"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              value={gpName}
              onChange={(e) => setGpName(e.target.value)}
              placeholder="ชื่อ-นามสกุลนักศึกษา"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              value={gpMajor}
              onChange={(e) => setGpMajor(e.target.value)}
              placeholder="ระดับชั้น / สาขาวิชา"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <textarea
              rows={2}
              value={gpReason}
              onChange={(e) => setGpReason(e.target.value)}
              placeholder="เหตุผลการขอออกนอกบริเวณ..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={gpOut}
                onChange={(e) => setGpOut(e.target.value)}
                placeholder="เวลาออก"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="text"
                value={gpReturn}
                onChange={(e) => setGpReturn(e.target.value)}
                placeholder="เวลากลับ"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold"
            >
              ออกใบอนุญาต Gate Pass
            </button>
          </form>

          <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="font-bold text-slate-900">รายการใบอนุญาตออกนอกบริเวณ ({gatePasses.length})</h3>
            <div className="space-y-3">
              {gatePasses.map((g) => (
                <div
                  key={g.id}
                  className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-rose-700">
                      {g.passNo} • {g.date} ({g.outTime} - {g.returnTime})
                    </div>
                    <div className="font-bold text-slate-900">
                      {g.studentName} ({g.studentCode}) • {g.levelMajor}
                    </div>
                    <div className="text-xs text-slate-600">
                      เหตุผล: {g.reason} • ผู้อนุญาต: {g.approvedBy}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintGatePass(g)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" /> พิมพ์ Gate Pass
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PRINT A4: PARENT INVITE / PROBATION BOND */}
      {printDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                {printDoc.mode === 'PARENT_INVITE'
                  ? 'หนังสือเชิญผู้ปกครองนักเรียน นักศึกษา (A4)'
                  : 'บันทึกข้อตกลงและใบทำทัณฑ์บนความประพฤติ (A4)'}
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintDoc(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-slate-900 text-sm leading-relaxed border border-slate-300 print:border-0">
              <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-16 h-16 object-contain"
                />
                <div>
                  <h2 className="text-lg font-bold">
                    {printDoc.mode === 'PARENT_INVITE'
                      ? 'หนังสือเชิญผู้ปกครองมาพบครูฝ่ายปกครอง'
                      : 'ใบทำทัณฑ์บนและบันทึกข้อตกลงความประพฤติ'}
                  </h2>
                  <p className="text-xs text-slate-600">
                    งานปกครอง วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                  </p>
                </div>
              </div>

              <p className="indent-8">
                ด้วย <span className="font-bold">{printDoc.student.fullName}</span> รหัสนักศึกษา{' '}
                <span className="font-bold">{printDoc.student.studentCode}</span> ระดับชั้น/สาขา{' '}
                {printDoc.student.levelMajor} ปัจจุบันมีคะแนนความประพฤติคงเหลือ{' '}
                <span className="font-bold text-rose-700">{printDoc.student.score} / 100 คะแนน</span>
              </p>

              {printDoc.mode === 'PARENT_INVITE' ? (
                <p className="indent-8">
                  ทางงานปกครองจึงขอเชิญท่านผู้ปกครองมาพบหัวหน้างานปกครองและครูที่ปรึกษา
                  เพื่อร่วมหารือแนวทางดูแลและแก้ไขพฤติกรรมของนักเรียน ณ ห้องงานปกครอง
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง ในวันและเวลาราชการ
                </p>
              ) : (
                <p className="indent-8">
                  ข้าพเจ้าขอทำทัณฑ์บนไว้ต่อวิทยาลัยฯ ว่าจะปรับปรุงพฤติกรรมและปฏิบัติตามระเบียบวินัยของวิทยาลัยฯ
                  อย่างเคร่งครัด หากกระทำผิดซ้ำอีก ข้าพเจ้ายินยอมให้วิทยาลัยฯ พิจารณาลงโทษตามระเบียบต่อไป
                </p>
              )}

              <div className="grid grid-cols-2 gap-8 pt-12 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ผู้ปกครอง / นักศึกษา)</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({currentUser.full_name})</div>
                  <div className="text-slate-600">หัวหน้างานปกครอง</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINT GATE PASS */}
      {printGatePass && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">ใบขออนุญาตออกนอกบริเวณวิทยาลัยฯ</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์
                </button>
                <button
                  type="button"
                  onClick={() => setPrintGatePass(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="border-2 border-slate-800 p-6 space-y-3 text-sm text-slate-900">
              <div className="text-center font-bold border-b pb-2">
                ใบอนุญาตออกนอกบริเวณวิทยาลัยฯ (GATE PASS) • {printGatePass.passNo}
              </div>
              <div>ชื่อ-สกุล: {printGatePass.studentName} ({printGatePass.studentCode})</div>
              <div>ชั้น/สาขา: {printGatePass.levelMajor}</div>
              <div>วันที่: {printGatePass.date} • เวลาออก {printGatePass.outTime} - กลับ {printGatePass.returnTime}</div>
              <div>เหตุผล: {printGatePass.reason}</div>
              <div className="pt-6 text-right text-xs">
                ลงชื่อผู้อนุญาต: {printGatePass.approvedBy}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
