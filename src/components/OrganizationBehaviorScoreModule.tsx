import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Users,
  GraduationCap,
  Briefcase,
  Plus,
  Minus,
  AlertTriangle,
  Printer,
  Download,
  Search,
  MessageSquareWarning,
  BarChart3,
  Upload,
  X,
  CheckCircle2,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface OrganizationBehaviorScoreModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type RoleGroup = 'STUDENT' | 'TEACHER' | 'STAFF';
type MainViewTab = 'scorecards' | 'log_behavior' | 'warning_counseling' | 'analytics_report';
type BehaviorStatusLabel = 'ดีเยี่ยม' | 'ปกติ' | 'เฝ้าระวัง' | 'ต้องปรับปรุง';

interface BehaviorLogEntry {
  id: string;
  date: string;
  type: 'POSITIVE' | 'NEGATIVE';
  category: string;
  points: number;
  detail: string;
  evidenceFile: string;
  recordedBy: string;
}

interface CounselingEntry {
  id: string;
  date: string;
  actionType: 'ตักเตือนด้วยวาจา' | 'ตักเตือนเป็นลายลักษณ์อักษร' | 'ให้คำปรึกษาและติดตามผล';
  counselor: string;
  note: string;
  followUpPlan: string;
}

interface BehaviorPerson {
  id: string;
  code: string;
  fullName: string;
  roleGroup: RoleGroup;
  departmentOrMajor: string;
  initialScore: number;
  currentScore: number;
  logs: BehaviorLogEntry[];
  counselings: CounselingEntry[];
}

const STORAGE_ORG_BEHAVIOR = 'trct_org_behavior_score_v1';

const GROUP_LABELS: Record<RoleGroup, string> = {
  STUDENT: 'นักเรียน/นักศึกษา',
  TEACHER: 'ครูผู้สอน',
  STAFF: 'บุคลากร/เจ้าหน้าที่สนับสนุน',
};

const CATEGORIES_BY_GROUP: Record<RoleGroup, { positive: string[]; negative: string[] }> = {
  STUDENT: {
    positive: ['จิตอาสาและช่วยเหลือสังคม', 'ความซื่อสัตย์สุจริต', 'สร้างชื่อเสียงให้วิทยาลัยฯ'],
    negative: ['มาสาย / ขาดเรียน', 'แต่งกายผิดระเบียบ', 'ฝ่าฝืนกฎระเบียบสถานศึกษา'],
  },
  TEACHER: {
    positive: ['อุทิศเวลาดูแลผู้เรียน/สอนเสริม', 'จรรยาบรรณวิชาชีพดีเด่น', 'พัฒนานวัตกรรมการสอน'],
    negative: ['เข้าสอนล่าช้า/ละทิ้งหน้าที่', 'ไม่ส่งแผน/ผลประเมินตามกำหนด', 'บกพร่องจรรยาบรรณวิชาชีพ'],
  },
  STAFF: {
    positive: ['บริการดีเด่น/จิตบริการ', 'ปฏิบัติราชการรวดเร็วโปร่งใส', 'ช่วยเหลืองานส่วนรวม'],
    negative: ['มาปฏิบัติงานสาย/ละทิ้งเวร', 'บกพร่องวินัยการปฏิบัติราชการ', 'ไม่ปฏิบัติตามระเบียบพัสดุ/เอกสาร'],
  },
};

const INITIAL_PEOPLE: BehaviorPerson[] = [
  {
    id: 'OB-S01',
    code: '6720104001',
    fullName: 'นายกิตติภพ วงศ์สวัสดิ์',
    roleGroup: 'STUDENT',
    departmentOrMajor: 'ปวช.2 ช่างไฟฟ้ากำลัง',
    initialScore: 100,
    currentScore: 100,
    logs: [
      {
        id: 'BL-1',
        date: '2026-02-12',
        type: 'POSITIVE',
        category: 'ความซื่อสัตย์สุจริต',
        points: 10,
        detail: 'เก็บทรัพย์สินส่งคืนเจ้าของผ่านงานปกครอง',
        evidenceFile: 'บันทึกความดี_กิตติภพ.pdf',
        recordedBy: 'อาจารย์ประเสริฐ ชัยมงคล',
      },
    ],
    counselings: [],
  },
  {
    id: 'OB-S02',
    code: '6720104019',
    fullName: 'นายธนากร ศรีประเสริฐ',
    roleGroup: 'STUDENT',
    departmentOrMajor: 'ปวช.2 ช่างยนต์',
    initialScore: 100,
    currentScore: 62,
    logs: [
      {
        id: 'BL-2',
        date: '2026-02-15',
        type: 'NEGATIVE',
        category: 'มาสาย / ขาดเรียน',
        points: 18,
        detail: 'ขาดเรียนติดต่อกันโดยไม่แจ้งเหตุผล 3 วัน',
        evidenceFile: 'ใบเช็กชื่อ_ปวช2.pdf',
        recordedBy: 'อาจารย์สมชาย วิริยะ',
      },
      {
        id: 'BL-3',
        date: '2026-02-20',
        type: 'NEGATIVE',
        category: 'ฝ่าฝืนกฎระเบียบสถานศึกษา',
        points: 20,
        detail: 'ออกนอกบริเวณวิทยาลัยฯ โดยไม่มีบัตร Gate Pass',
        evidenceFile: '',
        recordedBy: 'หัวหน้างานปกครอง',
      },
    ],
    counselings: [
      {
        id: 'CN-1',
        date: '2026-02-22',
        actionType: 'ให้คำปรึกษาและติดตามผล',
        counselor: 'อาจารย์ธีรภัทร พงษ์พิพัฒน์',
        note: 'พูดคุยสอบถามสาเหตุการขาดเรียนและแจ้งผู้ปกครองรับทราบ',
        followUpPlan: 'ติดตามการเข้าเรียนสัปดาห์ละ 2 ครั้ง เป็นเวลา 1 เดือน',
      },
    ],
  },
  {
    id: 'OB-T01',
    code: 'TCH-69-014',
    fullName: 'อาจารย์สมศักดิ์ วิริยะกุล',
    roleGroup: 'TEACHER',
    departmentOrMajor: 'แผนกวิชาช่างไฟฟ้ากำลัง',
    initialScore: 100,
    currentScore: 98,
    logs: [
      {
        id: 'BL-4',
        date: '2026-02-18',
        type: 'POSITIVE',
        category: 'จรรยาบรรณวิชาชีพดีเด่น',
        points: 5,
        detail: 'อุทิศเวลาฝึกซ้อมนักศึกษาแข่งขันทักษะวิชาชีพจนได้รับรางวัลระดับชาติ',
        evidenceFile: 'คำสั่งแต่งตั้ง_ครูผู้ฝึกสอน.pdf',
        recordedBy: 'รองผู้อำนวยการฝ่ายวิชาการ',
      },
    ],
    counselings: [],
  },
  {
    id: 'OB-T02',
    code: 'TCH-69-028',
    fullName: 'นายวรเมธ อินทรวิชัย',
    roleGroup: 'TEACHER',
    departmentOrMajor: 'แผนกวิชาเทคโนโลยีสารสนเทศ',
    initialScore: 100,
    currentScore: 76,
    logs: [
      {
        id: 'BL-5',
        date: '2026-02-19',
        type: 'NEGATIVE',
        category: 'ไม่ส่งแผน/ผลประเมินตามกำหนด',
        points: 24,
        detail: 'ส่งเอกสารแผนการสอนและคะแนนกลางภาคล่าช้ากว่ากำหนด 10 วัน',
        evidenceFile: 'บันทึกแจ้งเตือน_วิชาการ.pdf',
        recordedBy: 'หัวหน้างานพัฒนาหลักสูตร',
      },
    ],
    counselings: [],
  },
  {
    id: 'OB-F01',
    code: 'STF-69-005',
    fullName: 'นางสาวศิริกัญญา มณีรัตน์',
    roleGroup: 'STAFF',
    departmentOrMajor: 'กลุ่มงานบริหารทรัพยากร / งานบุคคล',
    initialScore: 100,
    currentScore: 96,
    logs: [
      {
        id: 'BL-6',
        date: '2026-02-10',
        type: 'POSITIVE',
        category: 'ปฏิบัติราชการรวดเร็วโปร่งใส',
        points: 6,
        detail: 'จัดทำระบบทะเบียนประวัติและเอกสารส่ง อบจ. ได้ครบถ้วนก่อนกำหนด',
        evidenceFile: '',
        recordedBy: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
      },
    ],
    counselings: [],
  },
  {
    id: 'OB-F02',
    code: 'STF-69-019',
    fullName: 'นายเอกพงษ์ ใจมั่น',
    roleGroup: 'STAFF',
    departmentOrMajor: 'งานอาคารสถานที่และยานพาหนะ',
    initialScore: 100,
    currentScore: 74,
    logs: [
      {
        id: 'BL-7',
        date: '2026-02-21',
        type: 'NEGATIVE',
        category: 'มาปฏิบัติงานสาย/ละทิ้งเวร',
        points: 26,
        detail: 'มาปฏิบัติหน้าที่เวรรักษาการณ์ล่าช้ากว่าเวลาที่กำหนด 3 ครั้งในเดือนกุมภาพันธ์',
        evidenceFile: 'รายงานเวร_กพ69.pdf',
        recordedBy: 'หัวหน้างานบริหารทั่วไป',
      },
    ],
    counselings: [],
  },
];

function getBehaviorStatus(score: number): {
  label: BehaviorStatusLabel;
  badgeClass: string;
} {
  if (score >= 95) {
    return {
      label: 'ดีเยี่ยม',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    };
  }
  if (score >= 80) {
    return {
      label: 'ปกติ',
      badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    };
  }
  if (score >= 65) {
    return {
      label: 'เฝ้าระวัง',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    };
  }
  return {
    label: 'ต้องปรับปรุง',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
  };
}

function downloadBehaviorCsv(people: BehaviorPerson[]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const headers = [
    'รหัสประจำตัว',
    'ชื่อ-นามสกุล',
    'กลุ่มบุคคล',
    'สาขา/หน่วยงาน',
    'คะแนนตั้งต้น',
    'คะแนนคงเหลือ',
    'ระดับสถานะ',
    'จำนวนเหตุการณ์ที่บันทึก',
    'จำนวนการตักเตือน/ให้คำปรึกษา',
  ];
  const rows = people.map((p) => [
    p.code,
    p.fullName,
    GROUP_LABELS[p.roleGroup],
    p.departmentOrMajor,
    p.initialScore,
    p.currentScore,
    getBehaviorStatus(p.currentScore).label,
    p.logs.length,
    p.counselings.length,
  ]);
  const csv =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `trct-organization-behavior-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const OrganizationBehaviorScoreModule: React.FC<OrganizationBehaviorScoreModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [mainTab, setMainTab] = useState<MainViewTab>('scorecards');
  const [roleTab, setRoleTab] = useState<RoleGroup>('STUDENT');
  const [people, setPeople] = useState<BehaviorPerson[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ORG_BEHAVIOR);
      return saved ? JSON.parse(saved) : INITIAL_PEOPLE;
    } catch {
      return INITIAL_PEOPLE;
    }
  });
  const [searchTerm, setSearchTerm] = useState('');

  // Behavior logging form
  const [logPersonId, setLogPersonId] = useState(INITIAL_PEOPLE[0].id);
  const [logType, setLogType] = useState<'POSITIVE' | 'NEGATIVE'>('POSITIVE');
  const [logCategory, setLogCategory] = useState(CATEGORIES_BY_GROUP.STUDENT.positive[0]);
  const [logPoints, setLogPoints] = useState('5');
  const [logDetail, setLogDetail] = useState('');
  const [logEvidence, setLogEvidence] = useState('');

  // Counseling / warning modal state
  const [counselTarget, setCounselTarget] = useState<BehaviorPerson | null>(null);
  const [counselType, setCounselType] = useState<CounselingEntry['actionType']>('ให้คำปรึกษาและติดตามผล');
  const [counselNote, setCounselNote] = useState('');
  const [counselPlan, setCounselPlan] = useState('');

  // Print A4 modal state
  const [printPerson, setPrintPerson] = useState<BehaviorPerson | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ORG_BEHAVIOR, JSON.stringify(people));
    } catch {
      // ignore
    }
  }, [people]);

  const filteredByRole = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return people.filter((p) => {
      if (p.roleGroup !== roleTab) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.departmentOrMajor.toLowerCase().includes(q)
      );
    });
  }, [people, roleTab, searchTerm]);

  const watchListPeople = useMemo(
    () => people.filter((p) => p.currentScore < 80).sort((a, b) => a.currentScore - b.currentScore),
    [people]
  );

  const selectedLogPerson = useMemo(
    () => people.find((p) => p.id === logPersonId) || people[0],
    [people, logPersonId]
  );

  const analyticsSummary = useMemo(() => {
    const calcGroupAvg = (grp: RoleGroup) => {
      const list = people.filter((p) => p.roleGroup === grp);
      if (list.length === 0) return { count: 0, avg: 0, atRisk: 0 };
      const sum = list.reduce((acc, p) => acc + p.currentScore, 0);
      return {
        count: list.length,
        avg: sum / list.length,
        atRisk: list.filter((p) => p.currentScore < 80).length,
      };
    };
    return {
      STUDENT: calcGroupAvg('STUDENT'),
      TEACHER: calcGroupAvg('TEACHER'),
      STAFF: calcGroupAvg('STAFF'),
      totalLogs: people.reduce((acc, p) => acc + p.logs.length, 0),
    };
  }, [people]);

  const handleLogPersonChange = (newId: string) => {
    setLogPersonId(newId);
    const found = people.find((p) => p.id === newId);
    if (found) {
      const cats = CATEGORIES_BY_GROUP[found.roleGroup];
      setLogCategory(logType === 'POSITIVE' ? cats.positive[0] : cats.negative[0]);
    }
  };

  const handleLogTypeChange = (nextType: 'POSITIVE' | 'NEGATIVE') => {
    setLogType(nextType);
    const cats = CATEGORIES_BY_GROUP[selectedLogPerson.roleGroup];
    setLogCategory(nextType === 'POSITIVE' ? cats.positive[0] : cats.negative[0]);
  };

  const handleSubmitBehaviorLog = (e: React.FormEvent) => {
    e.preventDefault();
    const pts = Math.max(1, Number(logPoints) || 5);
    if (!logDetail.trim()) {
      onShowToast?.('กรุณากรอกรายละเอียดเหตุการณ์พฤติกรรม', 'error');
      return;
    }
    const newEntry: BehaviorLogEntry = {
      id: `BL-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      type: logType,
      category: logCategory,
      points: pts,
      detail: logDetail.trim(),
      evidenceFile: logEvidence,
      recordedBy: currentUser.full_name,
    };

    setPeople((prev) =>
      prev.map((p) => {
        if (p.id !== logPersonId) return p;
        const nextScore =
          logType === 'POSITIVE'
            ? Math.min(100, p.currentScore + pts)
            : Math.max(0, p.currentScore - pts);
        return {
          ...p,
          currentScore: nextScore,
          logs: [newEntry, ...p.logs],
        };
      })
    );
    setLogDetail('');
    setLogEvidence('');
    onShowToast?.(
      `บันทึกพฤติกรรม${logType === 'POSITIVE' ? 'เชิงบวก (+)' : 'เชิงลบ (-)'} เรียบร้อยแล้ว`,
      'success'
    );
  };

  const handleSaveCounseling = (e: React.FormEvent) => {
    e.preventDefault();
    if (!counselTarget || !counselNote.trim()) {
      onShowToast?.('กรุณากรอกรายละเอียดการตักเตือน/ให้คำปรึกษา', 'error');
      return;
    }
    const entry: CounselingEntry = {
      id: `CN-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      actionType: counselType,
      counselor: currentUser.full_name,
      note: counselNote.trim(),
      followUpPlan: counselPlan.trim() || '-',
    };
    setPeople((prev) =>
      prev.map((p) =>
        p.id === counselTarget.id ? { ...p, counselings: [entry, ...p.counselings] } : p
      )
    );
    setCounselTarget(null);
    setCounselNote('');
    setCounselPlan('');
    onShowToast?.('บันทึกประวัติการตักเตือนและติดตามผลเรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-slate-900 via-indigo-900 to-blue-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-sky-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบันทึกคะแนนพฤติกรรมครู นักเรียน และบุคลากร (Behavior Score)
              </h1>
              <p className="text-sm text-sky-100/90 mt-1">
                ทะเบียนคะแนนแยกตามบทบาท • บันทึกพฤติกรรม +/- • ตักเตือน/ให้คำปรึกษา • รายงานรายบุคคล A4 &amp; CSV | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMainTab('scorecards')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                mainTab === 'scorecards'
                  ? 'bg-white text-indigo-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Users className="w-4 h-4" />
              1. ทะเบียนคะแนน
            </button>
            <button
              type="button"
              onClick={() => setMainTab('log_behavior')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                mainTab === 'log_behavior'
                  ? 'bg-white text-indigo-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Plus className="w-4 h-4" />
              2. บันทึกพฤติกรรม
            </button>
            <button
              type="button"
              onClick={() => setMainTab('warning_counseling')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                mainTab === 'warning_counseling'
                  ? 'bg-white text-indigo-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <MessageSquareWarning className="w-4 h-4" />
              3. ตักเตือน/ติดตาม ({watchListPeople.length})
            </button>
            <button
              type="button"
              onClick={() => setMainTab('analytics_report')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                mainTab === 'analytics_report'
                  ? 'bg-white text-indigo-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              4. สรุป &amp; ส่งออก
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 1: MULTI-ROLE SCORECARDS */}
      {mainTab === 'scorecards' && (
        <div className="print:hidden space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRoleTab('STUDENT')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  roleTab === 'STUDENT'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <GraduationCap className="w-4 h-4" /> นักเรียน/นักศึกษา
              </button>
              <button
                type="button"
                onClick={() => setRoleTab('TEACHER')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  roleTab === 'TEACHER'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Users className="w-4 h-4" /> ครูผู้สอน (จรรยาบรรณ/หน้าที่)
              </button>
              <button
                type="button"
                onClick={() => setRoleTab('STAFF')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  roleTab === 'STAFF'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Briefcase className="w-4 h-4" /> บุคลากร/เจ้าหน้าที่ (วินัยราชการ)
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาชื่อ / รหัส / สังกัด..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredByRole.map((person) => {
              const st = getBehaviorStatus(person.currentScore);
              return (
                <div
                  key={person.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-500">{person.code}</span>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${st.badgeClass}`}
                        >
                          {st.label}
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-base mt-1">{person.fullName}</h3>
                      <div className="text-xs text-slate-600">{person.departmentOrMajor}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-slate-500">
                        ตั้งต้น {person.initialScore} คะแนน
                      </div>
                      <div className="text-2xl font-bold text-slate-900">
                        {person.currentScore} <span className="text-xs font-normal text-slate-500">/ 100</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                    <span className="text-slate-500">
                      ประวัติ {person.logs.length} เหตุการณ์ • ตักเตือน/ปรึกษา {person.counselings.length} ครั้ง
                    </span>
                    <button
                      type="button"
                      onClick={() => setPrintPerson(person)}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> พิมพ์รายงาน A4
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: BEHAVIOR LOGGING & SCORE ADJUSTMENT */}
      {mainTab === 'log_behavior' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitBehaviorLog}
            className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h2 className="font-bold text-slate-900 border-b pb-3">
              แบบฟอร์มบันทึกพฤติกรรมเชิงบวก (+) และเชิงลบ (-)
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">เลือกชื่อบุคคล</label>
              <select
                value={logPersonId}
                onChange={(e) => handleLogPersonChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{GROUP_LABELS[p.roleGroup]}] {p.fullName} (คงเหลือ {p.currentScore})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleLogTypeChange('POSITIVE')}
                className={`py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                  logType === 'POSITIVE'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Plus className="w-4 h-4" /> เพิ่มคะแนนเชิงบวก (+)
              </button>
              <button
                type="button"
                onClick={() => handleLogTypeChange('NEGATIVE')}
                className={`py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                  logType === 'NEGATIVE'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Minus className="w-4 h-4" /> ตัดคะแนนเชิงลบ (-)
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">หมวดหมู่พฤติกรรม</label>
                <select
                  value={logCategory}
                  onChange={(e) => setLogCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {(logType === 'POSITIVE'
                    ? CATEGORIES_BY_GROUP[selectedLogPerson.roleGroup].positive
                    : CATEGORIES_BY_GROUP[selectedLogPerson.roleGroup].negative
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">จำนวนคะแนน</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={logPoints}
                  onChange={(e) => setLogPoints(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                รายละเอียดเหตุการณ์ <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={logDetail}
                onChange={(e) => setLogDetail(e.target.value)}
                placeholder="ระบุข้อเท็จจริง วันเวลา สถานที่..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
                แนบไฟล์หลักฐานประกอบ (ถ้ามี)
              </label>
              <input
                type="file"
                onChange={(e) => setLogEvidence(e.target.files?.[0]?.name || '')}
                className="block w-full text-xs text-slate-600"
              />
              {logEvidence && (
                <div className="text-xs text-emerald-700 mt-1">แนบไฟล์แล้ว: {logEvidence}</div>
              )}
            </div>

            <button
              type="submit"
              className={`w-full py-2.5 rounded-xl text-white font-semibold text-sm ${
                logType === 'POSITIVE'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              บันทึกเหตุการณ์พฤติกรรม
            </button>
          </form>

          <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="font-bold text-slate-900">
              ประวัติเหตุการณ์ของ {selectedLogPerson.fullName} ({selectedLogPerson.logs.length} รายการ)
            </h3>
            <div className="divide-y divide-slate-100">
              {selectedLogPerson.logs.map((l) => (
                <div key={l.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded ${
                          l.type === 'POSITIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {l.type === 'POSITIVE' ? `+${l.points}` : `-${l.points}`} คะแนน
                      </span>
                      <span className="text-xs font-semibold text-slate-800">{l.category}</span>
                      <span className="text-xs text-slate-400">{l.date}</span>
                    </div>
                    <div className="text-xs text-slate-700 mt-1">{l.detail}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      ผู้บันทึก: {l.recordedBy} {l.evidenceFile ? `• หลักฐาน: ${l.evidenceFile}` : ''}
                    </div>
                  </div>
                </div>
              ))}
              {selectedLogPerson.logs.length === 0 && (
                <p className="text-xs text-slate-400 py-4 text-center">ยังไม่มีประวัติเหตุการณ์</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: WARNING & COUNSELING LOG */}
      {mainTab === 'warning_counseling' && (
        <div className="print:hidden space-y-5">
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="text-xs font-semibold text-amber-900">
              คัดกรองอัตโนมัติ: บุคคลที่มีคะแนนต่ำกว่าเกณฑ์เฝ้าระวัง (&lt; 80 คะแนน) จำนวน {watchListPeople.length} ราย
            </div>
          </div>

          <div className="space-y-4">
            {watchListPeople.map((p) => {
              const st = getBehaviorStatus(p.currentScore);
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {GROUP_LABELS[p.roleGroup]}
                        </span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded border ${st.badgeClass}`}>
                          {st.label} ({p.currentScore}/100)
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 mt-1">{p.fullName}</h4>
                      <div className="text-xs text-slate-500">{p.departmentOrMajor}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCounselTarget(p)}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0"
                    >
                      + บันทึกการตักเตือน / ให้คำปรึกษา
                    </button>
                  </div>

                  {p.counselings.length > 0 && (
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                      <div className="text-xs font-bold text-slate-700">ประวัติการตักเตือน/ให้คำปรึกษา:</div>
                      {p.counselings.map((c) => (
                        <div key={c.id} className="text-xs text-slate-700 border-l-2 border-amber-500 pl-2.5">
                          <span className="font-bold">{c.date} [{c.actionType}]</span>: {c.note}{' '}
                          <span className="text-slate-500">(แผนติดตาม: {c.followUpPlan} โดย {c.counselor})</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 4: ANALYTICS & A4 / CSV EXPORT */}
      {mainTab === 'analytics_report' && (
        <div className="print:hidden space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">เฉลี่ย นักเรียน/นักศึกษา</div>
              <div className="text-2xl font-bold text-blue-700 mt-1">
                {analyticsSummary.STUDENT.avg.toFixed(1)} / 100
              </div>
              <div className="text-xs text-slate-500 mt-1">
                ทั้งหมด {analyticsSummary.STUDENT.count} คน • เฝ้าระวัง {analyticsSummary.STUDENT.atRisk} คน
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">เฉลี่ย ครูผู้สอน</div>
              <div className="text-2xl font-bold text-indigo-700 mt-1">
                {analyticsSummary.TEACHER.avg.toFixed(1)} / 100
              </div>
              <div className="text-xs text-slate-500 mt-1">
                ทั้งหมด {analyticsSummary.TEACHER.count} คน • เฝ้าระวัง {analyticsSummary.TEACHER.atRisk} คน
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">เฉลี่ย บุคลากร/เจ้าหน้าที่</div>
              <div className="text-2xl font-bold text-teal-700 mt-1">
                {analyticsSummary.STAFF.avg.toFixed(1)} / 100
              </div>
              <div className="text-xs text-slate-500 mt-1">
                ทั้งหมด {analyticsSummary.STAFF.count} คน • เฝ้าระวัง {analyticsSummary.STAFF.atRisk} คน
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500">ส่งออกข้อมูลทั้งองค์กร</div>
                <div className="text-sm font-bold text-slate-900 mt-1">
                  บันทึกทั้งหมด {analyticsSummary.totalLogs} เหตุการณ์
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  downloadBehaviorCsv(people);
                  onShowToast?.('ส่งออกไฟล์ Excel (.csv) เรียบร้อยแล้ว', 'success');
                }}
                className="mt-3 w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> ส่งออก Excel (.csv)
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="font-bold text-slate-900">
              เลือกรายชื่อเพื่อพิมพ์ใบรายงานประวัติและคะแนนพฤติกรรมรายบุคคล (Print / PDF A4)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-y">
                  <tr>
                    <th className="py-2 px-3">รหัส / ชื่อ-สกุล</th>
                    <th className="py-2 px-3">กลุ่มบุคคล</th>
                    <th className="py-2 px-3 text-center">คะแนนคงเหลือ</th>
                    <th className="py-2 px-3 text-center">สถานะ</th>
                    <th className="py-2 px-3 text-right">พิมพ์รายงาน A4</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {people.map((p) => {
                    const st = getBehaviorStatus(p.currentScore);
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{p.fullName}</div>
                          <div className="text-slate-500">{p.code} • {p.departmentOrMajor}</div>
                        </td>
                        <td className="py-2.5 px-3">{GROUP_LABELS[p.roleGroup]}</td>
                        <td className="py-2.5 px-3 text-center font-bold">{p.currentScore}/100</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full border font-bold ${st.badgeClass}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setPrintPerson(p)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                          >
                            <Printer className="w-3.5 h-3.5" /> พิมพ์ A4
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* COUNSELING MODAL */}
      {counselTarget && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCounseling}
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900">บันทึกการตักเตือนและให้คำปรึกษา</h3>
                <p className="text-xs text-slate-500">
                  {counselTarget.fullName} ({GROUP_LABELS[counselTarget.roleGroup]})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCounselTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">รูปแบบการดำเนินการ</label>
              <select
                value={counselType}
                onChange={(e) => setCounselType(e.target.value as CounselingEntry['actionType'])}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="ให้คำปรึกษาและติดตามผล">ให้คำปรึกษาและติดตามผล</option>
                <option value="ตักเตือนด้วยวาจา">ตักเตือนด้วยวาจา</option>
                <option value="ตักเตือนเป็นลายลักษณ์อักษร">ตักเตือนเป็นลายลักษณ์อักษร</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">บันทึกข้อความการตักเตือน/ปรึกษา</label>
              <textarea
                rows={3}
                value={counselNote}
                onChange={(e) => setCounselNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">แผนการติดตามปรับปรุงพฤติกรรม</label>
              <input
                type="text"
                value={counselPlan}
                onChange={(e) => setCounselPlan(e.target.value)}
                placeholder="เช่น ติดตามผลภายใน 14 วัน"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCounselTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold flex items-center gap-1"
              >
                <CheckCircle2 className="w-4 h-4" /> บันทึกผล
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRINT A4 INDIVIDUAL REPORT */}
      {printPerson && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                ใบรายงานประวัติและคะแนนพฤติกรรมรายบุคคล (Print / PDF A4)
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
                  onClick={() => setPrintPerson(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-slate-900 text-sm border border-slate-300 print:border-0">
              <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-16 h-16 object-contain"
                />
                <div>
                  <h2 className="text-lg font-bold">
                    ใบรายงานประวัติและคะแนนพฤติกรรมรายบุคคล
                  </h2>
                  <p className="text-xs text-slate-600">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (สังกัด อบจ.ระยอง)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded border border-slate-200">
                <div><span className="font-bold">ชื่อ-สกุล:</span> {printPerson.fullName}</div>
                <div><span className="font-bold">รหัสประจำตัว:</span> {printPerson.code}</div>
                <div><span className="font-bold">กลุ่มบุคคล:</span> {GROUP_LABELS[printPerson.roleGroup]}</div>
                <div><span className="font-bold">สาขา/หน่วยงาน:</span> {printPerson.departmentOrMajor}</div>
                <div><span className="font-bold">คะแนนตั้งต้น:</span> {printPerson.initialScore} คะแนน</div>
                <div>
                  <span className="font-bold">คะแนนคงเหลือ:</span>{' '}
                  {printPerson.currentScore} / 100 ({getBehaviorStatus(printPerson.currentScore).label})
                </div>
              </div>

              <div>
                <div className="font-bold text-xs mb-2">1. ประวัติการบันทึกพฤติกรรมเชิงบวกและเชิงลบ</div>
                <table className="w-full border-collapse border border-slate-800 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-800 p-2">วันที่</th>
                      <th className="border border-slate-800 p-2">ประเภท</th>
                      <th className="border border-slate-800 p-2">หมวดหมู่ / รายละเอียด</th>
                      <th className="border border-slate-800 p-2 text-center">คะแนน</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printPerson.logs.map((l) => (
                      <tr key={l.id}>
                        <td className="border border-slate-800 p-2 text-center">{l.date}</td>
                        <td className="border border-slate-800 p-2 text-center">
                          {l.type === 'POSITIVE' ? 'เชิงบวก (+)' : 'เชิงลบ (-)'}
                        </td>
                        <td className="border border-slate-800 p-2">
                          <div className="font-bold">{l.category}</div>
                          <div>{l.detail}</div>
                        </td>
                        <td className="border border-slate-800 p-2 text-center font-bold">
                          {l.type === 'POSITIVE' ? `+${l.points}` : `-${l.points}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {printPerson.counselings.length > 0 && (
                <div>
                  <div className="font-bold text-xs mb-2">2. ประวัติการตักเตือนและให้คำปรึกษา</div>
                  <div className="border border-slate-800 p-3 text-xs space-y-1.5">
                    {printPerson.counselings.map((c) => (
                      <div key={c.id}>
                        • {c.date} [{c.actionType}]: {c.note} (แผนติดตาม: {c.followUpPlan})
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({currentUser.full_name})</div>
                  <div className="text-slate-600">ผู้จัดทำรายงาน / เจ้าหน้าที่งานวินัย</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                  <div className="text-slate-600">ผู้รับรองรายงาน</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
