import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
  Layers,
  UserCheck,
  CheckCircle2,
  XCircle,
  Printer,
  Plus,
  Search,
  ClipboardCheck,
  X,
  ShieldCheck,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface TpqiQualificationModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type TpqiTab = 'standards_uoc' | 'assessment' | 'certificates';
type UocOutcome = 'PENDING' | 'COMPETENT' | 'NOT_YET';

interface UocItem {
  code: string;
  title: string;
}

interface TpqiQualification {
  id: string;
  sector: string;
  occupation: string;
  level: 1 | 2 | 3 | 4 | 5;
  cbCode: string;
  uocs: UocItem[];
}

interface TpqiCandidate {
  id: string;
  regCode: string;
  fullName: string;
  citizenId: string;
  qualificationId: string;
  assessorName: string;
  assessorId: string;
  assessmentDate: string;
  uocResults: Record<string, UocOutcome>;
  evidenceNote: string;
  certNo?: string;
}

const STORAGE_QUALS = 'trct_tpqi_qualifications_v1';
const STORAGE_CANDIDATES = 'trct_tpqi_candidates_v1';

const INITIAL_QUALS: TpqiQualification[] = [
  {
    id: 'TPQI-ICT-3',
    sector: 'เทคโนโลยีสารสนเทศและการสื่อสาร',
    occupation: 'นักพัฒนาซอฟต์แวร์ (Software Developer)',
    level: 3,
    cbCode: 'CB-TRCT-01',
    uocs: [
      { code: 'UOC-ICT-301', title: 'วิเคราะห์ความต้องการและออกแบบโครงสร้างระบบงาน' },
      { code: 'UOC-ICT-302', title: 'พัฒนาโปรแกรมประยุกต์และเชื่อมต่อฐานข้อมูล' },
      { code: 'UOC-ICT-303', title: 'ทดสอบและแก้ไขข้อบกพร่องของซอฟต์แวร์' },
    ],
  },
  {
    id: 'TPQI-ELC-3',
    sector: 'ไฟฟ้าและอิเล็กทรอนิกส์',
    occupation: 'ช่างไฟฟ้าอุตสาหกรรม (Industrial Electrician)',
    level: 3,
    cbCode: 'CB-TRCT-02',
    uocs: [
      { code: 'UOC-ELC-301', title: 'อ่านแบบและวางแผนติดตั้งระบบไฟฟ้ากำลังในโรงงาน' },
      { code: 'UOC-ELC-302', title: 'ติดตั้งและทดสอบตู้ควบคุมมอเตอร์ไฟฟ้า (MCC)' },
      { code: 'UOC-ELC-303', title: 'เขียนโปรแกรมควบคุมอัตโนมัติเบื้องต้น (PLC)' },
    ],
  },
  {
    id: 'TPQI-AUT-2',
    sector: 'ยานยนต์และชิ้นส่วน',
    occupation: 'ช่างซ่อมบำรุงรถยนต์ (Automotive Technician)',
    level: 2,
    cbCode: 'CB-TRCT-03',
    uocs: [
      { code: 'UOC-AUT-201', title: 'ตรวจสอบและบำรุงรักษาระบบเครื่องยนต์ตามระยะ' },
      { code: 'UOC-AUT-202', title: 'ตรวจสอบระบบเบรก ช่วงล่าง และบังคับเลี้ยว' },
    ],
  },
  {
    id: 'TPQI-ACC-4',
    sector: 'การเงินและการบัญชี',
    occupation: 'ผู้ทำบัญชีดิจิทัล (Digital Bookkeeper)',
    level: 4,
    cbCode: 'CB-TRCT-04',
    uocs: [
      { code: 'UOC-ACC-401', title: 'จัดทำสมุดรายวันและบัญชีแยกประเภทด้วยซอฟต์แวร์บัญชี' },
      { code: 'UOC-ACC-402', title: 'ปิดงบการเงินและตรวจสอบความถูกต้องทางภาษีอากร' },
    ],
  },
];

const INITIAL_CANDIDATES: TpqiCandidate[] = [
  {
    id: 'CAN-001',
    regCode: 'TPQI-69-001',
    fullName: 'นายธนกฤต วัฒนากูล',
    citizenId: '1219900512345',
    qualificationId: 'TPQI-ICT-3',
    assessorName: 'อาจารย์กิตติพงษ์ สุวรรณ',
    assessorId: 'ASR-66-109',
    assessmentDate: '2026-03-22',
    uocResults: {
      'UOC-ICT-301': 'COMPETENT',
      'UOC-ICT-302': 'COMPETENT',
      'UOC-ICT-303': 'COMPETENT',
    },
    evidenceNote: 'ผ่านการประเมินจากการสังเกตปฏิบัติจริงและแฟ้มสะสมผลงาน (Portfolio)',
    certNo: 'สคช-TRCT-690012',
  },
  {
    id: 'CAN-002',
    regCode: 'TPQI-69-002',
    fullName: 'นางสาวกมลชนก พูลสวัสดิ์',
    citizenId: '1219900667890',
    qualificationId: 'TPQI-ACC-4',
    assessorName: 'อาจารย์พรทิพย์ ศรีวิไล',
    assessorId: 'ASR-66-214',
    assessmentDate: '2026-03-24',
    uocResults: {
      'UOC-ACC-401': 'COMPETENT',
      'UOC-ACC-402': 'NOT_YET',
    },
    evidenceNote: 'UOC-ACC-402 รอส่งหลักฐานงบกระทบยอดเพิ่มเติม',
  },
];

export const TpqiQualificationModule: React.FC<TpqiQualificationModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<TpqiTab>('standards_uoc');
  const [qualifications, setQualifications] = useState<TpqiQualification[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_QUALS);
      return saved ? JSON.parse(saved) : INITIAL_QUALS;
    } catch {
      return INITIAL_QUALS;
    }
  });
  const [candidates, setCandidates] = useState<TpqiCandidate[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CANDIDATES);
      return saved ? JSON.parse(saved) : INITIAL_CANDIDATES;
    } catch {
      return INITIAL_CANDIDATES;
    }
  });

  // Add UOC form
  const [selectedQualForUoc, setSelectedQualForUoc] = useState(INITIAL_QUALS[0].id);
  const [newUocCode, setNewUocCode] = useState('');
  const [newUocTitle, setNewUocTitle] = useState('');

  // Candidate registration form
  const [candName, setCandName] = useState('');
  const [candCitizenId, setCandCitizenId] = useState('');
  const [candQualId, setCandQualId] = useState(INITIAL_QUALS[0].id);
  const [candAssessorName, setCandAssessorName] = useState('');
  const [candAssessorId, setCandAssessorId] = useState('');
  const [candDate, setCandDate] = useState('2026-04-10');

  // Search & modal
  const [searchTerm, setSearchTerm] = useState('');
  const [assessCandidateId, setAssessCandidateId] = useState<string | null>(null);
  const [printCertCandidate, setPrintCertCandidate] = useState<TpqiCandidate | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_QUALS, JSON.stringify(qualifications));
    } catch {
      // ignore
    }
  }, [qualifications]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CANDIDATES, JSON.stringify(candidates));
    } catch {
      // ignore
    }
  }, [candidates]);

  const qualMap = useMemo(() => {
    const map: Record<string, TpqiQualification> = {};
    qualifications.forEach((q) => {
      map[q.id] = q;
    });
    return map;
  }, [qualifications]);

  const filteredCandidates = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return candidates.filter((c) => {
      if (!q) return true;
      const qual = qualMap[c.qualificationId];
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.regCode.toLowerCase().includes(q) ||
        (qual?.occupation || '').toLowerCase().includes(q)
      );
    });
  }, [candidates, searchTerm, qualMap]);

  const assessCandidate = useMemo(
    () => candidates.find((c) => c.id === assessCandidateId) || null,
    [candidates, assessCandidateId]
  );

  const isAllUocPassed = (cand: TpqiCandidate) => {
    const qual = qualMap[cand.qualificationId];
    if (!qual || qual.uocs.length === 0) return false;
    return qual.uocs.every((u) => cand.uocResults[u.code] === 'COMPETENT');
  };

  const handleAddUoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUocCode.trim() || !newUocTitle.trim()) {
      onShowToast?.('กรุณากรอกรหัสหน่วยสมรรถนะ (UOC) และชื่อหน่วยสมรรถนะ', 'error');
      return;
    }
    setQualifications((prev) =>
      prev.map((q) =>
        q.id === selectedQualForUoc
          ? {
              ...q,
              uocs: [...q.uocs, { code: newUocCode.trim().toUpperCase(), title: newUocTitle.trim() }],
            }
          : q
      )
    );
    setNewUocCode('');
    setNewUocTitle('');
    onShowToast?.('เพิ่มรหัสหน่วยสมรรถนะย่อย (UOC) เรียบร้อยแล้ว', 'success');
  };

  const handleRegisterCandidate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candName.trim() || !candCitizenId.trim()) {
      onShowToast?.('กรุณากรอกชื่อ-สกุล และเลขบัตรประชาชน', 'error');
      return;
    }
    const qual = qualMap[candQualId];
    const initialUocs: Record<string, UocOutcome> = {};
    qual?.uocs.forEach((u) => {
      initialUocs[u.code] = 'PENDING';
    });
    const nextIdx = candidates.length + 1;
    const item: TpqiCandidate = {
      id: `CAN-${Date.now()}`,
      regCode: `TPQI-69-${String(nextIdx).padStart(3, '0')}`,
      fullName: candName.trim(),
      citizenId: candCitizenId.trim(),
      qualificationId: candQualId,
      assessorName: candAssessorName.trim() || currentUser.full_name,
      assessorId: candAssessorId.trim() || 'ASR-69-001',
      assessmentDate: candDate,
      uocResults: initialUocs,
      evidenceNote: '',
    };
    setCandidates((prev) => [item, ...prev]);
    setCandName('');
    setCandCitizenId('');
    setCandAssessorName('');
    setCandAssessorId('');
    onShowToast?.(`ลงทะเบียนผู้เข้ารับการประเมิน ${item.fullName} เรียบร้อยแล้ว`, 'success');
  };

  const handleUpdateUocOutcome = (candId: string, uocCode: string, outcome: UocOutcome) => {
    setCandidates((prev) =>
      prev.map((c) => {
        if (c.id !== candId) return c;
        const nextResults = { ...c.uocResults, [uocCode]: outcome };
        const qual = qualMap[c.qualificationId];
        const allPassed = qual?.uocs.every((u) => nextResults[u.code] === 'COMPETENT');
        return {
          ...c,
          uocResults: nextResults,
          certNo:
            allPassed && !c.certNo
              ? `สคช-TRCT-${690000 + Math.floor(Math.random() * 999)}`
              : c.certNo,
        };
      })
    );
  };

  const handleUpdateEvidenceNote = (candId: string, note: string) => {
    setCandidates((prev) =>
      prev.map((c) => (c.id === candId ? { ...c, evidenceNote: note } : c))
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="print:hidden bg-gradient-to-r from-emerald-900 via-teal-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-emerald-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบประเมินมาตรฐานคุณวุฒิวิชาชีพ (สคช. / TPQI)
              </h1>
              <p className="text-sm text-emerald-100/90 mt-1">
                ทะเบียนสาขาวิชาชีพ • ระดับคุณวุฒิ 1-5 • หน่วยสมรรถนะย่อย (UOC) • ประเมินโดย Assessor | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('standards_uoc')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'standards_uoc'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Layers className="w-4 h-4" />
              สาขาอาชีพ &amp; UOC
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assessment')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'assessment'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              ลงทะเบียน &amp; ประเมินสมรรถนะ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('certificates')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'certificates'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Award className="w-4 h-4" />
              ใบรับรองสมรรถนะ (A4)
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: OCCUPATIONS, LEVELS 1-5 & UOC */}
      {activeTab === 'standards_uoc' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 space-y-4">
            {qualifications.map((q) => (
              <div
                key={q.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 mr-2">
                      ระดับคุณวุฒิ {q.level}
                    </span>
                    <span className="text-xs text-slate-500">
                      สาขาวิชาชีพ: {q.sector} • องค์กรรับรอง: {q.cbCode}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 mt-1">{q.occupation}</h3>
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                  <div className="text-xs font-bold text-slate-700">
                    หน่วยสมรรถนะย่อย (Unit of Competency - UOC): {q.uocs.length} หน่วย
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {q.uocs.map((u) => (
                      <div
                        key={u.code}
                        className="bg-white rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      >
                        <span className="font-bold text-teal-700">{u.code}</span>
                        <div className="text-slate-700 mt-0.5">{u.title}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddUoc}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" />
              เพิ่มหน่วยสมรรถนะย่อย (UOC)
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                คุณวุฒิวิชาชีพ / อาชีพ
              </label>
              <select
                value={selectedQualForUoc}
                onChange={(e) => setSelectedQualForUoc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {qualifications.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.occupation} (ระดับ {q.level})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                รหัสหน่วยสมรรถนะ (UOC Code)
              </label>
              <input
                type="text"
                value={newUocCode}
                onChange={(e) => setNewUocCode(e.target.value)}
                placeholder="เช่น UOC-ICT-304"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อหน่วยสมรรถนะย่อย
              </label>
              <textarea
                rows={3}
                value={newUocTitle}
                onChange={(e) => setNewUocTitle(e.target.value)}
                placeholder="ระบุชื่อหน่วยสมรรถนะตามมาตรฐาน สคช."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
            >
              เพิ่มหน่วยสมรรถนะ (UOC)
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: CANDIDATE REGISTRATION & ASSESSOR SCORING */}
      {activeTab === 'assessment' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleRegisterCandidate}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3">
              ลงทะเบียนผู้เข้ารับการประเมินสมรรถนะ
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อ-นามสกุล <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={candName}
                onChange={(e) => setCandName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                เลขบัตรประชาชน 13 หลัก <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                maxLength={13}
                value={candCitizenId}
                onChange={(e) => setCandCitizenId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                สาขาอาชีพและระดับคุณวุฒิ (1-5)
              </label>
              <select
                value={candQualId}
                onChange={(e) => setCandQualId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {qualifications.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.occupation} (ระดับ {q.level})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  เจ้าหน้าที่สอบ (Assessor)
                </label>
                <input
                  type="text"
                  value={candAssessorName}
                  onChange={(e) => setCandAssessorName(e.target.value)}
                  placeholder={currentUser.full_name}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  รหัส Assessor
                </label>
                <input
                  type="text"
                  value={candAssessorId}
                  onChange={(e) => setCandAssessorId(e.target.value)}
                  placeholder="ASR-69-xxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">วันที่ประเมิน</label>
              <input
                type="date"
                value={candDate}
                onChange={(e) => setCandDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
            >
              ลงทะเบียนผู้รับการประเมิน
            </button>
          </form>

          <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-bold text-slate-900">
                รายชื่อผู้เข้ารับการประเมินรายหน่วยสมรรถนะ ({filteredCandidates.length})
              </h3>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ค้นหาชื่อ / รหัส..."
                  className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
                />
              </div>
            </div>

            <div className="space-y-3">
              {filteredCandidates.map((cand) => {
                const qual = qualMap[cand.qualificationId];
                const passedAll = isAllUocPassed(cand);
                const passedCount =
                  qual?.uocs.filter((u) => cand.uocResults[u.code] === 'COMPETENT').length || 0;
                const totalCount = qual?.uocs.length || 0;
                return (
                  <div
                    key={cand.id}
                    className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-emerald-700">{cand.regCode}</span>
                        <span className="text-xs px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-semibold">
                          ระดับ {qual?.level}
                        </span>
                        {passedAll ? (
                          <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                            ผ่านสมรรถนะครบทุก UOC
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                            ผ่าน {passedCount}/{totalCount} UOC
                          </span>
                        )}
                      </div>
                      <h4 className="font-bold text-slate-900 mt-1">{cand.fullName}</h4>
                      <div className="text-xs text-slate-600">{qual?.occupation}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Assessor: {cand.assessorName} ({cand.assessorId}) • วันที่ {cand.assessmentDate}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setAssessCandidateId(cand.id)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 flex items-center gap-1.5"
                    >
                      <UserCheck className="w-4 h-4" />
                      ประเมินรายหน่วย UOC
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CERTIFICATES LIST */}
      {activeTab === 'certificates' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            รายชื่อผู้ผ่านการประเมินและมีสิทธิ์รับใบรับรองสมรรถนะตามมาตรฐานอาชีพ (สคช.)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">เลขใบรับรอง</th>
                  <th className="py-2.5 px-3">ชื่อ - นามสกุล</th>
                  <th className="py-2.5 px-3">อาชีพ / ระดับคุณวุฒิ</th>
                  <th className="py-2.5 px-3">Assessor</th>
                  <th className="py-2.5 px-3 text-right">พิมพ์ใบรับรอง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {candidates.filter(isAllUocPassed).map((c) => {
                  const qual = qualMap[c.qualificationId];
                  return (
                    <tr key={c.id}>
                      <td className="py-3 px-3 font-bold text-emerald-700 text-xs">
                        {c.certNo || '-'}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900">{c.fullName}</td>
                      <td className="py-3 px-3 text-xs">
                        {qual?.occupation} (ระดับ {qual?.level})
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        {c.assessorName} ({c.assessorId})
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintCertCandidate(c)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          ใบรับรองสมรรถนะ A4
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

      {/* ASSESSOR UOC MODAL */}
      {assessCandidate && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900">
                  บันทึกผลการประเมินรายหน่วยสมรรถนะ (UOC)
                </h3>
                <p className="text-xs text-slate-500">
                  ผู้รับการประเมิน: {assessCandidate.fullName} ({assessCandidate.regCode})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssessCandidateId(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {(qualMap[assessCandidate.qualificationId]?.uocs || []).map((u) => {
                const status = assessCandidate.uocResults[u.code] || 'PENDING';
                return (
                  <div
                    key={u.code}
                    className="border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-bold text-teal-700">{u.code}</div>
                      <div className="text-sm font-medium text-slate-900">{u.title}</div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateUocOutcome(assessCandidate.id, u.code, 'COMPETENT')
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border ${
                          status === 'COMPETENT'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> ผ่านสมรรถนะ
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateUocOutcome(assessCandidate.id, u.code, 'NOT_YET')
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border ${
                          status === 'NOT_YET'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" /> ยังไม่ผ่าน
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                บันทึกหลักฐาน/ร่องรอยการประเมิน (Assessor Note)
              </label>
              <textarea
                rows={2}
                value={assessCandidate.evidenceNote}
                onChange={(e) => handleUpdateEvidenceNote(assessCandidate.id, e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                placeholder="เช่น สังเกตปฏิบัติงานจริง + แฟ้มสะสมผลงาน..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAssessCandidateId(null);
                  onShowToast?.('บันทึกผลการประเมินรายหน่วยสมรรถนะเรียบร้อยแล้ว', 'success');
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINT A4: TPQI CERTIFICATE */}
      {printCertCandidate && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">ใบรับรองสมรรถนะตามมาตรฐานอาชีพ (สคช. / A4)</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintCertCandidate(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-8 border-double border-emerald-800 p-8 space-y-5 text-slate-900 bg-white">
              <div className="text-center space-y-2">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-16 h-16 object-contain mx-auto"
                />
                <div className="text-xs text-slate-500">
                  เลขที่ใบรับรอง: {printCertCandidate.certNo || 'สคช-TRCT-690012'}
                </div>
                <h2 className="text-xl font-bold text-emerald-900">
                  ใบรับรองสมรรถนะบุคคลตามมาตรฐานอาชีพ (TPQI)
                </h2>
                <p className="text-sm font-semibold">
                  องค์กรที่มีหน้าที่รับรองสมรรถนะของบุคคลตามมาตรฐานอาชีพ ({qualMap[printCertCandidate.qualificationId]?.cbCode})
                  <br />
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </p>
              </div>

              <div className="text-center py-2">
                <p className="text-sm">ขอมอบใบรับรองฉบับนี้ให้ไว้เพื่อแสดงว่า</p>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {printCertCandidate.fullName}
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  เลขประจำตัวประชาชน {printCertCandidate.citizenId}
                </p>
                <p className="text-sm mt-3">
                  ได้ผ่านการประเมินสมรรถนะตามมาตรฐานอาชีพ สาขาวิชาชีพ{' '}
                  <span className="font-bold">
                    {qualMap[printCertCandidate.qualificationId]?.sector}
                  </span>
                  <br />
                  อาชีพ{' '}
                  <span className="font-bold">
                    {qualMap[printCertCandidate.qualificationId]?.occupation}
                  </span>{' '}
                  <span className="font-bold">
                    ระดับคุณวุฒิ {qualMap[printCertCandidate.qualificationId]?.level}
                  </span>
                </p>
              </div>

              <div className="border border-slate-300 rounded-lg p-3 text-xs space-y-1">
                <div className="font-bold text-slate-800">หน่วยสมรรถนะย่อย (UOC) ที่ผ่านการประเมิน:</div>
                {(qualMap[printCertCandidate.qualificationId]?.uocs || []).map((u) => (
                  <div key={u.code}>
                    • <span className="font-semibold">{u.code}</span>: {u.title} (ผ่านสมรรถนะ)
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({printCertCandidate.assessorName})</div>
                  <div className="text-slate-600">
                    เจ้าหน้าที่สอบ (Assessor) รหัส {printCertCandidate.assessorId}
                  </div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ประธานองค์กรรับรองสมรรถนะ CB)</div>
                  <div className="text-slate-600">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
