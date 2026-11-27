import React, { useState, useEffect, useMemo } from 'react';
import {
  Radar,
  Users,
  ClipboardCheck,
  BarChart3,
  Printer,
  Download,
  Sliders,
  CheckCircle2,
  X,
  Lock,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface Evaluation360ModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type EvalTab = 'hub_weights' | 'assess_form' | 'radar_analysis' | 'report_export';
type TargetGroup = 'TEACHER' | 'STAFF' | 'STUDENT';
type EvaluatorPerspective = 'SUPERVISOR' | 'PEER' | 'CLIENT_STUDENT' | 'SELF';

interface CompetencyScores {
  teamwork: number;
  responsibility: number;
  serviceComm: number;
  ethics: number;
  leadership: number;
}

interface EvalSubmission {
  id: string;
  perspective: EvaluatorPerspective;
  scores: CompetencyScores;
  strengthNote: string;
  improvementNote: string;
  submittedAt: string;
}

interface EvalTargetPerson {
  id: string;
  code: string;
  fullName: string;
  group: TargetGroup;
  departmentOrMajor: string;
  roundName: string;
  submissions: EvalSubmission[];
}

interface PerspectiveWeights {
  SUPERVISOR: number;
  PEER: number;
  CLIENT_STUDENT: number;
  SELF: number;
}

const STORAGE_360_TARGETS = 'trct_eval_360_targets_v1';
const STORAGE_360_WEIGHTS = 'trct_eval_360_weights_v1';

const GROUP_LABELS: Record<TargetGroup, string> = {
  TEACHER: 'ครูผู้สอน',
  STAFF: 'บุคลากรทางการศึกษา/เจ้าหน้าที่สนับสนุน',
  STUDENT: 'นักเรียน/นักศึกษา',
};

const PERSPECTIVE_LABELS: Record<EvaluatorPerspective, string> = {
  SUPERVISOR: 'ผู้บังคับบัญชา / ครูที่ปรึกษา',
  PEER: 'เพื่อนร่วมงาน / เพื่อนร่วมชั้น',
  CLIENT_STUDENT: 'ผู้เรียน / ผู้รับบริการ',
  SELF: 'การประเมินตนเอง',
};

const COMPETENCY_META: { key: keyof CompetencyScores; label: string }[] = [
  { key: 'teamwork', label: 'การทำงานเป็นทีม' },
  { key: 'responsibility', label: 'ความรับผิดชอบต่อหน้าที่' },
  { key: 'serviceComm', label: 'จิตบริการและการสื่อสาร' },
  { key: 'ethics', label: 'คุณธรรมจริยธรรม' },
  { key: 'leadership', label: 'ความเป็นผู้นำ' },
];

const INITIAL_WEIGHTS: PerspectiveWeights = {
  SUPERVISOR: 40,
  PEER: 25,
  CLIENT_STUDENT: 25,
  SELF: 10,
};

const INITIAL_TARGETS: EvalTargetPerson[] = [
  {
    id: 'E360-01',
    code: 'TCH-69-014',
    fullName: 'อาจารย์สมศักดิ์ วิริยะกุล',
    group: 'TEACHER',
    departmentOrMajor: 'แผนกวิชาช่างไฟฟ้ากำลัง',
    roundName: 'รอบประเมิน 2/2569',
    submissions: [
      {
        id: 'SUB-1',
        perspective: 'SUPERVISOR',
        scores: { teamwork: 4.5, responsibility: 5.0, serviceComm: 4.5, ethics: 5.0, leadership: 4.5 },
        strengthNote: 'มีความรับผิดชอบสูงและเป็นแบบอย่างที่ดีด้านจรรยาบรรณ',
        improvementNote: 'ควรถ่ายทอดเทคนิคการสอนเชิงรุกให้ครูรุ่นใหม่เพิ่มเติม',
        submittedAt: '2026-02-20',
      },
      {
        id: 'SUB-2',
        perspective: 'PEER',
        scores: { teamwork: 4.8, responsibility: 4.6, serviceComm: 4.4, ethics: 4.9, leadership: 4.3 },
        strengthNote: 'ประสานงานกับเพื่อนร่วมงานได้ดีมาก',
        improvementNote: 'บริหารเวลาประชุมกลุ่มย่อยให้กระชับขึ้น',
        submittedAt: '2026-02-21',
      },
      {
        id: 'SUB-3',
        perspective: 'CLIENT_STUDENT',
        scores: { teamwork: 4.6, responsibility: 4.8, serviceComm: 4.7, ethics: 4.9, leadership: 4.5 },
        strengthNote: 'อธิบายเนื้อหาปฏิบัติการเข้าใจง่ายและเอาใจใส่นักศึกษา',
        improvementNote: 'อยากให้เพิ่มคลิปทบทวนบทเรียนออนไลน์',
        submittedAt: '2026-02-22',
      },
      {
        id: 'SUB-4',
        perspective: 'SELF',
        scores: { teamwork: 4.0, responsibility: 4.5, serviceComm: 4.0, ethics: 5.0, leadership: 4.0 },
        strengthNote: 'มุ่งมั่นพัฒนางานสอนและการแข่งขันทักษะ',
        improvementNote: 'ต้องการพัฒนาทักษะภาษาอังกฤษเชิงเทคนิคเพิ่มเติม',
        submittedAt: '2026-02-22',
      },
    ],
  },
  {
    id: 'E360-02',
    code: 'STF-69-005',
    fullName: 'นางสาวศิริกัญญา มณีรัตน์',
    group: 'STAFF',
    departmentOrMajor: 'กลุ่มงานบริหารทรัพยากร / งานบุคคล',
    roundName: 'รอบประเมิน 2/2569',
    submissions: [
      {
        id: 'SUB-5',
        perspective: 'SUPERVISOR',
        scores: { teamwork: 4.6, responsibility: 4.8, serviceComm: 4.7, ethics: 4.8, leadership: 4.2 },
        strengthNote: 'จัดทำเอกสารงานบุคคลรวดเร็วและถูกต้อง',
        improvementNote: 'ฝึกทักษะการนำเสนอสรุปผลต่อที่ประชุม',
        submittedAt: '2026-02-20',
      },
      {
        id: 'SUB-6',
        perspective: 'PEER',
        scores: { teamwork: 4.7, responsibility: 4.5, serviceComm: 4.8, ethics: 4.7, leadership: 4.1 },
        strengthNote: 'มีจิตบริการและช่วยเหลือเพื่อนร่วมงานเสมอ',
        improvementNote: '-',
        submittedAt: '2026-02-21',
      },
      {
        id: 'SUB-7',
        perspective: 'SELF',
        scores: { teamwork: 4.5, responsibility: 4.5, serviceComm: 4.5, ethics: 4.8, leadership: 3.8 },
        strengthNote: 'ตั้งใจให้บริการครูและบุคลากรอย่างเต็มที่',
        improvementNote: 'พัฒนาภาวะผู้นำและการตัดสินใจ',
        submittedAt: '2026-02-22',
      },
    ],
  },
  {
    id: 'E360-03',
    code: '6730901005',
    fullName: 'นางสาวภัทราพร วงศ์ใหญ่',
    group: 'STUDENT',
    departmentOrMajor: 'ปวส.2 เทคโนโลยีสารสนเทศ',
    roundName: 'รอบประเมิน 2/2569',
    submissions: [
      {
        id: 'SUB-8',
        perspective: 'SUPERVISOR',
        scores: { teamwork: 4.8, responsibility: 4.7, serviceComm: 4.6, ethics: 4.9, leadership: 4.7 },
        strengthNote: 'มีความเป็นผู้นำในกิจกรรม อวท. และรับผิดชอบงานกลุ่มดีเยี่ยม',
        improvementNote: 'แบ่งเวลาการทำกิจกรรมและโครงงานให้สมดุล',
        submittedAt: '2026-02-21',
      },
      {
        id: 'SUB-9',
        perspective: 'PEER',
        scores: { teamwork: 4.9, responsibility: 4.8, serviceComm: 4.7, ethics: 4.8, leadership: 4.8 },
        strengthNote: 'ช่วยเหลือเพื่อนในห้องเรียนและประสานงานเก่ง',
        improvementNote: '-',
        submittedAt: '2026-02-22',
      },
      {
        id: 'SUB-10',
        perspective: 'SELF',
        scores: { teamwork: 4.5, responsibility: 4.5, serviceComm: 4.2, ethics: 4.8, leadership: 4.4 },
        strengthNote: 'กล้าแสดงออกและพร้อมทำงานร่วมกับผู้อื่น',
        improvementNote: 'ฝึกการสื่อสารภาษาอังกฤษเพื่อเตรียมฝึกงาน',
        submittedAt: '2026-02-22',
      },
    ],
  },
];

function computePerson360Summary(person: EvalTargetPerson, weights: PerspectiveWeights) {
  const byPerspective: Record<EvaluatorPerspective, EvalSubmission[]> = {
    SUPERVISOR: [],
    PEER: [],
    CLIENT_STUDENT: [],
    SELF: [],
  };
  person.submissions.forEach((s) => {
    byPerspective[s.perspective].push(s);
  });

  const avgComp = (list: EvalSubmission[], key: keyof CompetencyScores): number | null => {
    if (list.length === 0) return null;
    return list.reduce((acc, s) => acc + s.scores[key], 0) / list.length;
  };

  const selfComp: Record<keyof CompetencyScores, number> = {
    teamwork: 0,
    responsibility: 0,
    serviceComm: 0,
    ethics: 0,
    leadership: 0,
  };
  const othersComp: Record<keyof CompetencyScores, number> = {
    teamwork: 0,
    responsibility: 0,
    serviceComm: 0,
    ethics: 0,
    leadership: 0,
  };
  const weightedComp: Record<keyof CompetencyScores, number> = {
    teamwork: 0,
    responsibility: 0,
    serviceComm: 0,
    ethics: 0,
    leadership: 0,
  };

  COMPETENCY_META.forEach(({ key }) => {
    const sVal = avgComp(byPerspective.SELF, key);
    selfComp[key] = sVal ?? 0;

    const otherSubs = [
      ...byPerspective.SUPERVISOR,
      ...byPerspective.PEER,
      ...byPerspective.CLIENT_STUDENT,
    ];
    const oVal = avgComp(otherSubs, key);
    othersComp[key] = oVal ?? 0;

    let wSum = 0;
    let wUsed = 0;
    (['SUPERVISOR', 'PEER', 'CLIENT_STUDENT', 'SELF'] as EvaluatorPerspective[]).forEach((p) => {
      const pAvg = avgComp(byPerspective[p], key);
      if (pAvg !== null) {
        wSum += pAvg * weights[p];
        wUsed += weights[p];
      }
    });
    weightedComp[key] = wUsed > 0 ? wSum / wUsed : 0;
  });

  const overallWeighted =
    COMPETENCY_META.reduce((acc, m) => acc + weightedComp[m.key], 0) / COMPETENCY_META.length;

  return {
    selfComp,
    othersComp,
    weightedComp,
    overallWeighted,
  };
}

// Pure SVG Radar Chart comparing Self vs Multi-Rater Average
const RadarComparisonSvg: React.FC<{
  selfComp: Record<keyof CompetencyScores, number>;
  othersComp: Record<keyof CompetencyScores, number>;
}> = ({ selfComp, othersComp }) => {
  const cx = 150;
  const cy = 140;
  const maxR = 95;
  const n = COMPETENCY_META.length;

  const getPoint = (idx: number, score: number) => {
    const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
    const r = (Math.min(5, Math.max(0, score)) / 5) * maxR;
    return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
  };

  const selfPoints = COMPETENCY_META.map((m, i) => getPoint(i, selfComp[m.key])).join(' ');
  const othersPoints = COMPETENCY_META.map((m, i) => getPoint(i, othersComp[m.key])).join(' ');

  return (
    <svg viewBox="0 0 300 280" className="w-full max-w-xs mx-auto">
      {[1, 2, 3, 4, 5].map((lvl) => {
        const pts = COMPETENCY_META.map((_, i) => getPoint(i, lvl)).join(' ');
        return (
          <polygon
            key={lvl}
            points={pts}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1"
            strokeDasharray={lvl < 5 ? '2 2' : undefined}
          />
        );
      })}
      {COMPETENCY_META.map((m, i) => {
        const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
        const lx = cx + (maxR + 24) * Math.cos(angle);
        const ly = cy + (maxR + 18) * Math.sin(angle);
        return (
          <g key={m.key}>
            <line
              x1={cx}
              y1={cy}
              x2={cx + maxR * Math.cos(angle)}
              y2={cy + maxR * Math.sin(angle)}
              stroke="#e2e8f0"
              strokeWidth="1"
            />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-700 text-[9px] font-semibold"
            >
              {m.label}
            </text>
          </g>
        );
      })}
      <polygon points={othersPoints} fill="rgba(37, 99, 235, 0.22)" stroke="#2563eb" strokeWidth="2" />
      <polygon points={selfPoints} fill="rgba(245, 158, 11, 0.20)" stroke="#d97706" strokeWidth="2" />
    </svg>
  );
};

export const Evaluation360Module: React.FC<Evaluation360ModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<EvalTab>('hub_weights');
  const [targets, setTargets] = useState<EvalTargetPerson[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_360_TARGETS);
      return saved ? JSON.parse(saved) : INITIAL_TARGETS;
    } catch {
      return INITIAL_TARGETS;
    }
  });
  const [weights, setWeights] = useState<PerspectiveWeights>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_360_WEIGHTS);
      return saved ? JSON.parse(saved) : INITIAL_WEIGHTS;
    } catch {
      return INITIAL_WEIGHTS;
    }
  });

  const [groupFilter, setGroupFilter] = useState<'ALL' | TargetGroup>('ALL');
  const [selectedPersonId, setSelectedPersonId] = useState(INITIAL_TARGETS[0].id);

  // Assessment form state
  const [formPersonId, setFormPersonId] = useState(INITIAL_TARGETS[0].id);
  const [formPerspective, setFormPerspective] = useState<EvaluatorPerspective>('PEER');
  const [formScores, setFormScores] = useState<CompetencyScores>({
    teamwork: 4,
    responsibility: 4,
    serviceComm: 4,
    ethics: 5,
    leadership: 4,
  });
  const [formStrength, setFormStrength] = useState('');
  const [formImprovement, setFormImprovement] = useState('');

  const [printPerson, setPrintPerson] = useState<EvalTargetPerson | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_360_TARGETS, JSON.stringify(targets));
    } catch {
      // ignore
    }
  }, [targets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_360_WEIGHTS, JSON.stringify(weights));
    } catch {
      // ignore
    }
  }, [weights]);

  const totalWeightPct =
    weights.SUPERVISOR + weights.PEER + weights.CLIENT_STUDENT + weights.SELF;

  const filteredTargets = useMemo(
    () => targets.filter((t) => groupFilter === 'ALL' || t.group === groupFilter),
    [targets, groupFilter]
  );

  const selectedPerson = useMemo(
    () => targets.find((t) => t.id === selectedPersonId) || targets[0],
    [targets, selectedPersonId]
  );

  const selectedSummary = useMemo(
    () => computePerson360Summary(selectedPerson, weights),
    [selectedPerson, weights]
  );

  const handleSubmitAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    const newSub: EvalSubmission = {
      id: `SUB-${Date.now()}`,
      perspective: formPerspective,
      scores: { ...formScores },
      strengthNote: formStrength.trim() || '-',
      improvementNote: formImprovement.trim() || '-',
      submittedAt: new Date().toISOString().slice(0, 10),
    };
    setTargets((prev) =>
      prev.map((t) =>
        t.id === formPersonId ? { ...t, submissions: [newSub, ...t.submissions] } : t
      )
    );
    setFormStrength('');
    setFormImprovement('');
    onShowToast?.('บันทึกแบบประเมิน 360 องศา (ไม่ระบุตัวตนผู้ประเมิน) เรียบร้อยแล้ว', 'success');
    setSelectedPersonId(formPersonId);
    setActiveTab('radar_analysis');
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string | number) => {
      const str = String(val ?? '');
      if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
      return str;
    };
    const headers = [
      'รหัส',
      'ชื่อ-นามสกุล',
      'กลุ่มเป้าหมาย',
      'สังกัด/สาขา',
      'จำนวนผู้ประเมิน',
      'การทำงานเป็นทีม',
      'ความรับผิดชอบ',
      'จิตบริการ/สื่อสาร',
      'คุณธรรมจริยธรรม',
      'ความเป็นผู้นำ',
      'คะแนนเฉลี่ยถ่วงน้ำหนัก(5.00)',
    ];
    const rows = targets.map((t) => {
      const sum = computePerson360Summary(t, weights);
      return [
        t.code,
        t.fullName,
        GROUP_LABELS[t.group],
        t.departmentOrMajor,
        t.submissions.length,
        sum.weightedComp.teamwork.toFixed(2),
        sum.weightedComp.responsibility.toFixed(2),
        sum.weightedComp.serviceComm.toFixed(2),
        sum.weightedComp.ethics.toFixed(2),
        sum.weightedComp.leadership.toFixed(2),
        sum.overallWeighted.toFixed(2),
      ];
    });
    const csv =
      '\uFEFF' +
      [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trct-360-evaluation-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast?.('ส่งออกตารางคะแนนสรุป 360 องศา (.csv) เรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-indigo-950 via-blue-900 to-cyan-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Radar className="w-6 h-6 text-cyan-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบประเมิน 360 องศา (360-Degree Evaluation)
              </h1>
              <p className="text-sm text-cyan-100/90 mt-1">
                ประเมินรอบทิศทาง 4 ฝั่ง • ครู / บุคลากร / นักเรียน • วิเคราะห์ Gap Analysis (Self vs Multi-Rater) • รายงาน A4 &amp; CSV | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('hub_weights')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'hub_weights'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Sliders className="w-4 h-4" />
              1. รอบ &amp; น้ำหนัก 360°
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assess_form')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'assess_form'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              2. แบบประเมินออนไลน์
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('radar_analysis')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'radar_analysis'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              3. วิเคราะห์ Gap / Radar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('report_export')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'report_export'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Printer className="w-4 h-4" />
              4. รายงาน A4 &amp; CSV
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 1: HUB & WEIGHTS */}
      {activeTab === 'hub_weights' && (
        <div className="print:hidden space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-slate-900">
                กำหนดสัดส่วนน้ำหนักคะแนนผู้ประเมินรอบทิศทาง 4 ฝั่ง
              </h2>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full ${
                  totalWeightPct === 100
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                น้ำหนักรวม: {totalWeightPct}% {totalWeightPct === 100 ? '(ครบ 100%)' : '(ควรรวมได้ 100%)'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(['SUPERVISOR', 'PEER', 'CLIENT_STUDENT', 'SELF'] as EvaluatorPerspective[]).map(
                (p) => (
                  <div key={p} className="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {PERSPECTIVE_LABELS[p]}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={weights[p]}
                        onChange={(e) =>
                          setWeights((prev) => ({ ...prev, [p]: Number(e.target.value) || 0 }))
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-bold bg-white"
                      />
                      <span className="text-xs text-slate-600">%</span>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900">
                กลุ่มเป้าหมายการประเมิน 360 องศา ({filteredTargets.length} คน)
              </h3>
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value as 'ALL' | TargetGroup)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="ALL">ทุกกลุ่มเป้าหมาย</option>
                <option value="TEACHER">ครูผู้สอน</option>
                <option value="STAFF">บุคลากร/เจ้าหน้าที่สนับสนุน</option>
                <option value="STUDENT">นักเรียน/นักศึกษา</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {filteredTargets.map((t) => {
                const sum = computePerson360Summary(t, weights);
                return (
                  <div
                    key={t.id}
                    className="border border-slate-200 rounded-2xl p-4 space-y-2 bg-slate-50/40"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                        {GROUP_LABELS[t.group]}
                      </span>
                      <span className="text-xs text-slate-500">{t.roundName}</span>
                    </div>
                    <div className="font-bold text-slate-900">{t.fullName}</div>
                    <div className="text-xs text-slate-600">{t.departmentOrMajor}</div>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                      <span className="font-bold text-blue-700">
                        คะแนนถ่วงน้ำหนัก: {sum.overallWeighted.toFixed(2)} / 5.00
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPersonId(t.id);
                          setActiveTab('radar_analysis');
                        }}
                        className="text-indigo-700 font-semibold hover:underline"
                      >
                        ดูผล Radar →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: ONLINE 360 ASSESSMENT FORM */}
      {activeTab === 'assess_form' && (
        <form
          onSubmit={handleSubmitAssessment}
          className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-3xl mx-auto space-y-5"
        >
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h2 className="font-bold text-slate-900">
                แบบประเมินสมรรถนะ 360 องศาออนไลน์ (Anonymous Feedback)
              </h2>
              <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                ระบบจะซ่อนชื่อผู้ประเมินโดยอัตโนมัติเพื่อความเป็นธรรมในการประเมิน
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ผู้รับการประเมิน
              </label>
              <select
                value={formPersonId}
                onChange={(e) => setFormPersonId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{GROUP_LABELS[t.group]}] {t.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                บทบาทของผู้ประเมิน (4 ฝั่ง)
              </label>
              <select
                value={formPerspective}
                onChange={(e) => setFormPerspective(e.target.value as EvaluatorPerspective)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {(['SUPERVISOR', 'PEER', 'CLIENT_STUDENT', 'SELF'] as EvaluatorPerspective[]).map(
                  (p) => (
                    <option key={p} value={p}>
                      {PERSPECTIVE_LABELS[p]}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="text-xs font-bold text-slate-800">
              ประเมินสมรรถนะรายด้าน (ระดับคะแนน 1 = ต้องปรับปรุง ถึง 5 = ดีเยี่ยม)
            </div>
            {COMPETENCY_META.map((m) => (
              <div
                key={m.key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-3 rounded-xl border border-slate-200"
              >
                <span className="text-sm font-semibold text-slate-800">{m.label}</span>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFormScores((prev) => ({ ...prev, [m.key]: val }))}
                      className={`w-9 h-9 rounded-lg text-sm font-bold border transition ${
                        formScores[m.key] === val
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-emerald-700 mb-1">
                จุดแข็ง / สิ่งที่ปฏิบัติได้ดี
              </label>
              <textarea
                rows={3}
                value={formStrength}
                onChange={(e) => setFormStrength(e.target.value)}
                placeholder="ระบุจุดเด่นเชิงสร้างสรรค์..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-amber-700 mb-1">
                ข้อเสนอแนะเพื่อการพัฒนา
              </label>
              <textarea
                rows={3}
                value={formImprovement}
                onChange={(e) => setFormImprovement(e.target.value)}
                placeholder="ระบุสิ่งที่ควรพัฒนาเพิ่มเติม..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" /> ส่งแบบประเมิน 360 องศา
          </button>
        </form>
      )}

      {/* SECTION 3: RADAR & GAP ANALYSIS */}
      {activeTab === 'radar_analysis' && (
        <div className="print:hidden space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="font-bold text-slate-900 text-sm">
              วิเคราะห์เปรียบเทียบ Self vs Multi-Rater (Gap Analysis):
            </div>
            <select
              value={selectedPerson.id}
              onChange={(e) => setSelectedPersonId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName} ({GROUP_LABELS[t.group]})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-center">
                แผนภาพเปรียบเทียบสมรรถนะ 360° (Radar Chart)
              </h3>
              <RadarComparisonSvg
                selfComp={selectedSummary.selfComp}
                othersComp={selectedSummary.othersComp}
              />
              <div className="flex justify-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-blue-700">
                  <span className="w-3 h-3 rounded bg-blue-600 inline-block" /> เฉลี่ยผู้ประเมินรอบทิศทาง
                </span>
                <span className="flex items-center gap-1.5 text-amber-700">
                  <span className="w-3 h-3 rounded bg-amber-500 inline-block" /> ประเมินตนเอง
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h3 className="font-bold text-slate-900">
                ตารางเปรียบเทียบรายสมรรถนะ (Gap Analysis) — {selectedPerson.fullName}
              </h3>
              <div className="space-y-3">
                {COMPETENCY_META.map((m) => {
                  const selfVal = selectedSummary.selfComp[m.key];
                  const othersVal = selectedSummary.othersComp[m.key];
                  const gap = othersVal - selfVal;
                  return (
                    <div key={m.key} className="border border-slate-200 rounded-xl p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-900">{m.label}</span>
                        <span className={gap >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                          Gap (รอบทิศ - ตนเอง): {gap >= 0 ? `+${gap.toFixed(2)}` : gap.toFixed(2)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <div className="flex justify-between text-blue-700 mb-0.5">
                            <span>ผู้ประเมินรอบทิศทาง</span>
                            <span className="font-bold">{othersVal.toFixed(2)}</span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${(othersVal / 5) * 100}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-amber-700 mb-0.5">
                            <span>ประเมินตนเอง</span>
                            <span className="font-bold">{selfVal.toFixed(2)}</span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-500 rounded-full"
                              style={{ width: `${(selfVal / 5) * 100}%` }}
                            />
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

      {/* SECTION 4: REPORT A4 & CSV EXPORT */}
      {activeTab === 'report_export' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900">
              สรุปผลประเมิน 360 องศา รายบุคคล (พิมพ์รายงาน A4 &amp; ส่งออก Excel .csv)
            </h2>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> ส่งออกตารางสรุป Excel (.csv)
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-y">
                <tr>
                  <th className="py-2.5 px-3">ชื่อ-นามสกุล / กลุ่ม</th>
                  <th className="py-2.5 px-3 text-center">จำนวนผู้ประเมิน</th>
                  <th className="py-2.5 px-3 text-center">คะแนนถ่วงน้ำหนัก (5.00)</th>
                  <th className="py-2.5 px-3 text-right">พิมพ์รายงาน A4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {targets.map((t) => {
                  const sum = computePerson360Summary(t, weights);
                  return (
                    <tr key={t.id}>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 text-sm">{t.fullName}</div>
                        <div className="text-slate-500">
                          {GROUP_LABELS[t.group]} • {t.departmentOrMajor}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-semibold">
                        {t.submissions.length} ฉบับ
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-blue-700 text-sm">
                        {sum.overallWeighted.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintPerson(t)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" /> พิมพ์รายงาน A4
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRINT A4 INDIVIDUAL 360 REPORT */}
      {printPerson && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                รายงานผลการประเมินสมรรถนะแบบ 360 องศา รายบุคคล (Print / PDF A4)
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

            {(() => {
              const sum = computePerson360Summary(printPerson, weights);
              return (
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
                        รายงานผลการประเมินสมรรถนะแบบ 360 องศา รายบุคคล
                      </h2>
                      <p className="text-xs text-slate-600">
                        วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง | {printPerson.roundName}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-4 rounded border border-slate-200">
                    <div><span className="font-bold">ชื่อ-นามสกุล:</span> {printPerson.fullName}</div>
                    <div><span className="font-bold">รหัส:</span> {printPerson.code}</div>
                    <div><span className="font-bold">กลุ่มเป้าหมาย:</span> {GROUP_LABELS[printPerson.group]}</div>
                    <div><span className="font-bold">สังกัด/สาขา:</span> {printPerson.departmentOrMajor}</div>
                    <div className="col-span-2 font-bold text-indigo-900">
                      คะแนนเฉลี่ยถ่วงน้ำหนัก 360° สุทธิ: {sum.overallWeighted.toFixed(2)} / 5.00
                    </div>
                  </div>

                  <table className="w-full border-collapse border border-slate-800 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-800 p-2 text-left">สมรรถนะ</th>
                        <th className="border border-slate-800 p-2 text-center">ประเมินตนเอง</th>
                        <th className="border border-slate-800 p-2 text-center">รอบทิศทาง</th>
                        <th className="border border-slate-800 p-2 text-center">ถ่วงน้ำหนักสุทธิ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {COMPETENCY_META.map((m) => (
                        <tr key={m.key}>
                          <td className="border border-slate-800 p-2 font-semibold">{m.label}</td>
                          <td className="border border-slate-800 p-2 text-center">
                            {sum.selfComp[m.key].toFixed(2)}
                          </td>
                          <td className="border border-slate-800 p-2 text-center">
                            {sum.othersComp[m.key].toFixed(2)}
                          </td>
                          <td className="border border-slate-800 p-2 text-center font-bold">
                            {sum.weightedComp[m.key].toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="border border-slate-300 rounded p-3 text-xs space-y-1.5">
                    <div className="font-bold">สรุปข้อเสนอแนะเชิงสร้างสรรค์ (ไม่ระบุตัวตนผู้ประเมิน):</div>
                    {printPerson.submissions.map((s) => (
                      <div key={s.id}>
                        • [{PERSPECTIVE_LABELS[s.perspective]}] จุดแข็ง: {s.strengthNote} | ข้อเสนอแนะ:{' '}
                        {s.improvementNote}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
                    <div>
                      <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                      <div>({currentUser.full_name})</div>
                      <div className="text-slate-600">งานบุคลากรและพัฒนาคุณภาพ</div>
                    </div>
                    <div>
                      <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                      <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                      <div className="text-slate-600">ผู้รับรองผลประเมิน</div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
