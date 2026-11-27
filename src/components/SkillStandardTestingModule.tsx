import React, { useState, useEffect, useMemo } from 'react';
import {
  Wrench,
  Users,
  CalendarDays,
  Award,
  Printer,
  Plus,
  CheckCircle2,
  XCircle,
  Search,
  ClipboardList,
  X,
  UserCheck,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface SkillStandardTestingModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type SkillTab = 'registry_apply' | 'batches_schedule' | 'scoring_cert';
type ExamineeOrigin = 'นักศึกษา' | 'บุคคลภายนอก';

interface LicensedTrade {
  id: string;
  code: string;
  name: string;
  level: number;
  licenseNo: string;
  expiryDate: string;
  feeBaht: number;
  passTheoryPct: number;
  passPracticePct: number;
}

interface TestBatch {
  id: string;
  batchCode: string;
  tradeId: string;
  testDate: string;
  testTime: string;
  venue: string;
  examinerName: string;
  examinerLicense: string;
  capacity: number;
}

interface SkillExaminee {
  id: string;
  regNo: string;
  fullName: string;
  citizenId: string;
  phone: string;
  origin: ExamineeOrigin;
  affiliation: string;
  tradeId: string;
  batchId: string;
  theoryScore: number | null;
  practiceScore: number | null;
  certNo?: string;
}

const STORAGE_TRADES = 'trct_skill_trades_v1';
const STORAGE_BATCHES = 'trct_skill_batches_v1';
const STORAGE_EXAMINEES = 'trct_skill_examinees_v1';

const INITIAL_TRADES: LicensedTrade[] = [
  {
    id: 'TRD-01',
    code: 'EL-01',
    name: 'ช่างไฟฟ้าภายในอาคาร',
    level: 1,
    licenseNo: 'รย.001/2567',
    expiryDate: '2027-09-30',
    feeBaht: 100,
    passTheoryPct: 70,
    passPracticePct: 70,
  },
  {
    id: 'TRD-02',
    code: 'AU-01',
    name: 'ช่างซ่อมรถยนต์',
    level: 1,
    licenseNo: 'รย.004/2567',
    expiryDate: '2027-09-30',
    feeBaht: 150,
    passTheoryPct: 70,
    passPracticePct: 70,
  },
  {
    id: 'TRD-03',
    code: 'WD-01',
    name: 'ช่างเชื่อมอาร์กโลหะด้วยมือ',
    level: 1,
    licenseNo: 'รย.007/2568',
    expiryDate: '2028-03-31',
    feeBaht: 200,
    passTheoryPct: 70,
    passPracticePct: 70,
  },
  {
    id: 'TRD-04',
    code: 'IT-01',
    name: 'พนักงานการใช้คอมพิวเตอร์ (ประมวลผลคำ)',
    level: 1,
    licenseNo: 'รย.012/2568',
    expiryDate: '2028-06-30',
    feeBaht: 100,
    passTheoryPct: 70,
    passPracticePct: 70,
  },
];

const INITIAL_BATCHES: TestBatch[] = [
  {
    id: 'BCH-01',
    batchCode: 'รย-EL-01/2569',
    tradeId: 'TRD-01',
    testDate: '2026-04-05',
    testTime: '08:30 - 16:30 น.',
    venue: 'โรงฝึกงานไฟฟ้า อาคาร 4',
    examinerName: 'นายสมศักดิ์ วิริยะกุล',
    examinerLicense: 'EX-21045',
    capacity: 20,
  },
  {
    id: 'BCH-02',
    batchCode: 'รย-AU-02/2569',
    tradeId: 'TRD-02',
    testDate: '2026-04-12',
    testTime: '08:30 - 16:30 น.',
    venue: 'โรงฝึกงานช่างยนต์ อาคาร 1',
    examinerName: 'นายประเสริฐ ชัยมงคล',
    examinerLicense: 'EX-21088',
    capacity: 15,
  },
];

const INITIAL_EXAMINEES: SkillExaminee[] = [
  {
    id: 'EXM-01',
    regNo: 'DSD-69-001',
    fullName: 'นายภาคิน จันทร์งาม',
    citizenId: '1219900445511',
    phone: '089-331-2201',
    origin: 'นักศึกษา',
    affiliation: 'ปวส.2 ช่างไฟฟ้ากำลัง',
    tradeId: 'TRD-01',
    batchId: 'BCH-01',
    theoryScore: 84,
    practiceScore: 88,
    certNo: 'รย-มฐ-690001',
  },
  {
    id: 'EXM-02',
    regNo: 'DSD-69-002',
    fullName: 'นายเอกชัย บุญรอด',
    citizenId: '3210400881234',
    phone: '081-992-4411',
    origin: 'บุคคลภายนอก',
    affiliation: 'บริษัท ระยองอิเล็กทริก จำกัด',
    tradeId: 'TRD-01',
    batchId: 'BCH-01',
    theoryScore: 72,
    practiceScore: 65,
  },
  {
    id: 'EXM-03',
    regNo: 'DSD-69-003',
    fullName: 'นายณัฐพล สิงห์ทอง',
    citizenId: '1219800776543',
    phone: '092-118-3322',
    origin: 'นักศึกษา',
    affiliation: 'ปวช.3 ช่างยนต์',
    tradeId: 'TRD-02',
    batchId: 'BCH-02',
    theoryScore: null,
    practiceScore: null,
  },
];

export const SkillStandardTestingModule: React.FC<SkillStandardTestingModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<SkillTab>('registry_apply');
  const [trades] = useState<LicensedTrade[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_TRADES);
      return saved ? JSON.parse(saved) : INITIAL_TRADES;
    } catch {
      return INITIAL_TRADES;
    }
  });
  const [batches, setBatches] = useState<TestBatch[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BATCHES);
      return saved ? JSON.parse(saved) : INITIAL_BATCHES;
    } catch {
      return INITIAL_BATCHES;
    }
  });
  const [examinees, setExaminees] = useState<SkillExaminee[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_EXAMINEES);
      return saved ? JSON.parse(saved) : INITIAL_EXAMINEES;
    } catch {
      return INITIAL_EXAMINEES;
    }
  });

  // Registration form
  const [regName, setRegName] = useState('');
  const [regCitizenId, setRegCitizenId] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regOrigin, setRegOrigin] = useState<ExamineeOrigin>('นักศึกษา');
  const [regAffiliation, setRegAffiliation] = useState('');
  const [regTradeId, setRegTradeId] = useState(INITIAL_TRADES[0].id);
  const [regBatchId, setRegBatchId] = useState(INITIAL_BATCHES[0].id);

  // New batch form
  const [newBatchCode, setNewBatchCode] = useState('');
  const [newBatchTradeId, setNewBatchTradeId] = useState(INITIAL_TRADES[0].id);
  const [newBatchDate, setNewBatchDate] = useState('2026-04-20');
  const [newBatchTime, setNewBatchTime] = useState('08:30 - 16:30 น.');
  const [newBatchVenue, setNewBatchVenue] = useState('โรงฝึกงานมาตรฐานฝีมือแรงงาน');
  const [newBatchExaminer, setNewBatchExaminer] = useState('');
  const [newBatchExaminerLic, setNewBatchExaminerLic] = useState('');

  // Search & print modals
  const [searchTerm, setSearchTerm] = useState('');
  const [printBatchSheet, setPrintBatchSheet] = useState<TestBatch | null>(null);
  const [printCertExaminee, setPrintCertExaminee] = useState<SkillExaminee | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BATCHES, JSON.stringify(batches));
    } catch {
      // ignore
    }
  }, [batches]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXAMINEES, JSON.stringify(examinees));
    } catch {
      // ignore
    }
  }, [examinees]);

  const tradeMap = useMemo(() => {
    const map: Record<string, LicensedTrade> = {};
    trades.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [trades]);

  const batchMap = useMemo(() => {
    const map: Record<string, TestBatch> = {};
    batches.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [batches]);

  const filteredExaminees = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return examinees.filter((ex) => {
      if (!q) return true;
      const tradeName = tradeMap[ex.tradeId]?.name || '';
      return (
        ex.fullName.toLowerCase().includes(q) ||
        ex.regNo.toLowerCase().includes(q) ||
        tradeName.toLowerCase().includes(q)
      );
    });
  }, [examinees, searchTerm, tradeMap]);

  const handleRegisterExaminee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regCitizenId.trim()) {
      onShowToast?.('กรุณากรอกชื่อ-สกุล และเลขบัตรประชาชน', 'error');
      return;
    }
    const nextIdx = examinees.length + 1;
    const newItem: SkillExaminee = {
      id: `EXM-${String(nextIdx).padStart(2, '0')}`,
      regNo: `DSD-69-${String(nextIdx).padStart(3, '0')}`,
      fullName: regName.trim(),
      citizenId: regCitizenId.trim(),
      phone: regPhone.trim() || '-',
      origin: regOrigin,
      affiliation: regAffiliation.trim() || '-',
      tradeId: regTradeId,
      batchId: regBatchId,
      theoryScore: null,
      practiceScore: null,
    };
    setExaminees((prev) => [newItem, ...prev]);
    setRegName('');
    setRegCitizenId('');
    setRegPhone('');
    setRegAffiliation('');
    onShowToast?.(`ลงทะเบียนผู้เข้าทดสอบ ${newItem.fullName} (${newItem.regNo}) เรียบร้อยแล้ว`, 'success');
  };

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatchCode.trim() || !newBatchExaminer.trim()) {
      onShowToast?.('กรุณาระบุรหัสรุ่นสอบและชื่อผู้ทดสอบมาตรฐานฝีมือแรงงาน', 'error');
      return;
    }
    const item: TestBatch = {
      id: `BCH-${Date.now()}`,
      batchCode: newBatchCode.trim(),
      tradeId: newBatchTradeId,
      testDate: newBatchDate,
      testTime: newBatchTime,
      venue: newBatchVenue.trim(),
      examinerName: newBatchExaminer.trim(),
      examinerLicense: newBatchExaminerLic.trim() || '-',
      capacity: 20,
    };
    setBatches((prev) => [item, ...prev]);
    setNewBatchCode('');
    setNewBatchExaminer('');
    setNewBatchExaminerLic('');
    onShowToast?.(`จัดตั้งรุ่นสอบ ${item.batchCode} เรียบร้อยแล้ว`, 'success');
  };

  const handleUpdateScore = (
    id: string,
    field: 'theoryScore' | 'practiceScore',
    val: string
  ) => {
    const num = val === '' ? null : Math.min(100, Math.max(0, Number(val)));
    setExaminees((prev) =>
      prev.map((ex) => {
        if (ex.id !== id) return ex;
        const updated = { ...ex, [field]: num };
        const trade = tradeMap[ex.tradeId];
        if (
          trade &&
          updated.theoryScore !== null &&
          updated.practiceScore !== null &&
          updated.theoryScore >= trade.passTheoryPct &&
          updated.practiceScore >= trade.passPracticePct &&
          !updated.certNo
        ) {
          updated.certNo = `รย-มฐ-${690000 + Math.floor(Math.random() * 999)}`;
        }
        return updated;
      })
    );
  };

  const isPassedExaminee = (ex: SkillExaminee) => {
    const trade = tradeMap[ex.tradeId];
    if (!trade || ex.theoryScore === null || ex.practiceScore === null) return false;
    return ex.theoryScore >= trade.passTheoryPct && ex.practiceScore >= trade.passPracticePct;
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-amber-800 via-orange-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Wrench className="w-6 h-6 text-amber-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                สถาบันทดสอบมาตรฐานฝีมือแรงงานแห่งชาติ (ศูนย์ทดสอบฯ วิทยาลัยตากสินระยอง)
              </h1>
              <p className="text-sm text-amber-100/90 mt-1">
                ทะเบียนสาขาอาชีพที่ได้รับอนุญาต • จัดรุ่นสอบ • บันทึกผลทฤษฎี/ปฏิบัติ • ออกหนังสือรับรอง (A4) | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('registry_apply')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'registry_apply'
                  ? 'bg-white text-amber-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              สาขาอาชีพ &amp; รับสมัคร
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('batches_schedule')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'batches_schedule'
                  ? 'bg-white text-amber-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              รุ่นสอบ &amp; ใบลงทะเบียน A4
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('scoring_cert')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'scoring_cert'
                  ? 'bg-white text-amber-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Award className="w-4 h-4" />
              บันทึกคะแนน &amp; หนังสือรับรอง
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: LICENSED TRADES & EXAMINEE REGISTRATION */}
      {activeTab === 'registry_apply' && (
        <div className="print:hidden space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              ทะเบียนสาขาอาชีพที่ได้รับอนุญาตเป็นศูนย์ทดสอบมาตรฐานฝีมือแรงงาน
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {trades.map((tr) => (
                <div
                  key={tr.id}
                  className="rounded-xl border border-slate-200 p-4 bg-amber-50/40 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                      {tr.code} • ระดับ {tr.level}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">{tr.feeBaht} บาท</span>
                  </div>
                  <div className="font-bold text-slate-900 text-sm">{tr.name}</div>
                  <div className="text-xs text-slate-600">เลขอนุญาต: {tr.licenseNo}</div>
                  <div className="text-xs text-slate-500">
                    เกณฑ์ผ่าน: ทฤษฎี ≥ {tr.passTheoryPct}% | ปฏิบัติ ≥ {tr.passPracticePct}%
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <form
              onSubmit={handleRegisterExaminee}
              className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
            >
              <h3 className="font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Plus className="w-4 h-4 text-amber-600" />
                ฟอร์มรับสมัครผู้เข้าทดสอบ (นักศึกษา / บุคคลภายนอก)
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">ประเภทผู้สมัคร</label>
                  <select
                    value={regOrigin}
                    onChange={(e) => setRegOrigin(e.target.value as ExamineeOrigin)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="นักศึกษา">นักศึกษา</option>
                    <option value="บุคคลภายนอก">บุคคลภายนอก</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    เลขบัตรประชาชน <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={13}
                    value={regCitizenId}
                    onChange={(e) => setRegCitizenId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ชื่อ-นามสกุล <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="ระบุคำนำหน้าและชื่อ-สกุล"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">สาขาชั้นปี / หน่วยงาน</label>
                  <input
                    type="text"
                    value={regAffiliation}
                    onChange={(e) => setRegAffiliation(e.target.value)}
                    placeholder="เช่น ปวส.2 ช่างไฟฟ้า / บริษัท..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">เบอร์โทรศัพท์</label>
                  <input
                    type="text"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">สาขาอาชีพที่ทดสอบ</label>
                <select
                  value={regTradeId}
                  onChange={(e) => setRegTradeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {trades.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} (ระดับ {t.level})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เลือกรุ่นสอบ</label>
                <select
                  value={regBatchId}
                  onChange={(e) => setRegBatchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchCode} ({b.testDate})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm transition"
              >
                ลงทะเบียนผู้เข้าทดสอบ
              </button>
            </form>

            <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold text-slate-900">
                  รายชื่อผู้สมัครทดสอบ ({filteredExaminees.length})
                </h3>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ค้นหาชื่อ / รหัสสมัคร..."
                    className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                    <tr>
                      <th className="py-2 px-3">รหัส / ชื่อ-สกุล</th>
                      <th className="py-2 px-3">ประเภท / สังกัด</th>
                      <th className="py-2 px-3">สาขาอาชีพ</th>
                      <th className="py-2 px-3">รุ่นสอบ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredExaminees.map((ex) => (
                      <tr key={ex.id}>
                        <td className="py-2.5 px-3">
                          <div className="text-xs font-bold text-amber-700">{ex.regNo}</div>
                          <div className="font-semibold text-slate-900">{ex.fullName}</div>
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              ex.origin === 'นักศึกษา'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-purple-50 text-purple-700'
                            }`}
                          >
                            {ex.origin}
                          </span>
                          <div className="text-slate-600 mt-1">{ex.affiliation}</div>
                        </td>
                        <td className="py-2.5 px-3 text-xs font-medium text-slate-800">
                          {tradeMap[ex.tradeId]?.name} (ระดับ {tradeMap[ex.tradeId]?.level})
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600">
                          {batchMap[ex.batchId]?.batchCode || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BATCHES & PRINTABLE REGISTRATION SHEET */}
      {activeTab === 'batches_schedule' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateBatch}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3">
              จัดรุ่นสอบและตารางสอบใหม่
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">รหัสรุ่นสอบ</label>
              <input
                type="text"
                value={newBatchCode}
                onChange={(e) => setNewBatchCode(e.target.value)}
                placeholder="เช่น รย-WD-03/2569"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สาขาอาชีพ</label>
              <select
                value={newBatchTradeId}
                onChange={(e) => setNewBatchTradeId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {trades.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (ระดับ {t.level})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันที่สอบ</label>
                <input
                  type="date"
                  value={newBatchDate}
                  onChange={(e) => setNewBatchDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เวลาสอบ</label>
                <input
                  type="text"
                  value={newBatchTime}
                  onChange={(e) => setNewBatchTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สถานที่ / โรงฝึกงาน</label>
              <input
                type="text"
                value={newBatchVenue}
                onChange={(e) => setNewBatchVenue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ผู้ทดสอบมาตรฐานฯ</label>
                <input
                  type="text"
                  value={newBatchExaminer}
                  onChange={(e) => setNewBatchExaminer(e.target.value)}
                  placeholder="ชื่อผู้ทดสอบ"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เลขผู้ทดสอบ</label>
                <input
                  type="text"
                  value={newBatchExaminerLic}
                  onChange={(e) => setNewBatchExaminerLic(e.target.value)}
                  placeholder="EX-xxxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm"
            >
              บันทึกรุ่นสอบ
            </button>
          </form>

          <div className="xl:col-span-8 space-y-4">
            {batches.map((b) => {
              const trade = tradeMap[b.tradeId];
              const batchMembers = examinees.filter((e) => e.batchId === b.id);
              return (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold">
                        {b.batchCode}
                      </span>
                      <span className="text-xs text-slate-500">
                        ผู้เข้าสอบ {batchMembers.length} / {b.capacity} คน
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900">
                      {trade?.name} (ระดับ {trade?.level})
                    </h4>
                    <div className="text-xs text-slate-600">
                      วันที่ {b.testDate} เวลา {b.testTime} • สถานที่: {b.venue}
                    </div>
                    <div className="text-xs text-slate-600 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                      ผู้ทดสอบมาตรฐานฯ: {b.examinerName} ({b.examinerLicense})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintBatchSheet(b)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
                  >
                    <Printer className="w-4 h-4" />
                    พิมพ์ใบลงทะเบียนสอบ (A4)
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: SCORING & CERTIFICATE */}
      {activeTab === 'scoring_cert' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                บันทึกคะแนนสอบภาคความรู้ (ทฤษฎี) และภาคความสามารถ (ปฏิบัติ)
              </h2>
              <p className="text-xs text-slate-500">
                คำนวณผลผ่าน/ไม่ผ่านอัตโนมัติ (ทฤษฎี ≥ 70% และ ปฏิบัติ ≥ 70%) พร้อมพิมพ์หนังสือรับรอง A4
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">รหัส / ผู้เข้าทดสอบ</th>
                  <th className="py-2.5 px-3">สาขาอาชีพ / รุ่นสอบ</th>
                  <th className="py-2.5 px-3 text-center">ภาคความรู้ (ทฤษฎี %)</th>
                  <th className="py-2.5 px-3 text-center">ภาคความสามารถ (ปฏิบัติ %)</th>
                  <th className="py-2.5 px-3 text-center">ผลการทดสอบ</th>
                  <th className="py-2.5 px-3 text-right">หนังสือรับรอง A4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {examinees.map((ex) => {
                  const passed = isPassedExaminee(ex);
                  const hasScores = ex.theoryScore !== null && ex.practiceScore !== null;
                  return (
                    <tr key={ex.id}>
                      <td className="py-3 px-3">
                        <div className="text-xs font-bold text-amber-700">{ex.regNo}</div>
                        <div className="font-semibold text-slate-900">{ex.fullName}</div>
                        <div className="text-xs text-slate-500">{ex.origin}</div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-semibold text-slate-800">
                          {tradeMap[ex.tradeId]?.name}
                        </div>
                        <div className="text-slate-500">{batchMap[ex.batchId]?.batchCode}</div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={ex.theoryScore ?? ''}
                          onChange={(e) => handleUpdateScore(ex.id, 'theoryScore', e.target.value)}
                          placeholder="-"
                          className="w-20 px-2 py-1 rounded-lg border border-slate-200 text-center text-sm"
                        />
                      </td>
                      <td className="py-3 px-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={ex.practiceScore ?? ''}
                          onChange={(e) => handleUpdateScore(ex.id, 'practiceScore', e.target.value)}
                          placeholder="-"
                          className="w-20 px-2 py-1 rounded-lg border border-slate-200 text-center text-sm"
                        />
                      </td>
                      <td className="py-3 px-3 text-center">
                        {!hasScores ? (
                          <span className="text-xs text-slate-400">รอผลคะแนน</span>
                        ) : passed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> ผ่านมาตรฐาน
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold">
                            <XCircle className="w-3.5 h-3.5" /> ไม่ผ่าน
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {passed ? (
                          <button
                            type="button"
                            onClick={() => setPrintCertExaminee(ex)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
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

      {/* PRINT A4: BATCH REGISTRATION SHEET */}
      {printBatchSheet && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">ใบลงทะเบียนผู้เข้าทดสอบมาตรฐานฝีมือแรงงาน (A4)</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintBatchSheet(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4 text-slate-900">
              <div className="text-center border-b-2 border-slate-800 pb-3">
                <h2 className="text-lg font-bold">
                  ใบลงทะเบียนผู้เข้ารับการทดสอบมาตรฐานฝีมือแรงงานแห่งชาติ
                </h2>
                <p className="text-sm">
                  ศูนย์ทดสอบมาตรฐานฝีมือแรงงาน วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </p>
                <p className="text-xs text-slate-700 mt-1">
                  สาขาอาชีพ: {tradeMap[printBatchSheet.tradeId]?.name} ระดับ{' '}
                  {tradeMap[printBatchSheet.tradeId]?.level} | รุ่นสอบ: {printBatchSheet.batchCode} | วันที่{' '}
                  {printBatchSheet.testDate}
                </p>
              </div>
              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2 w-10">ที่</th>
                    <th className="border border-slate-800 p-2">เลขสมัคร</th>
                    <th className="border border-slate-800 p-2">ชื่อ - นามสกุล</th>
                    <th className="border border-slate-800 p-2">สังกัด</th>
                    <th className="border border-slate-800 p-2 w-28">ลายมือชื่อ (ทฤษฎี)</th>
                    <th className="border border-slate-800 p-2 w-28">ลายมือชื่อ (ปฏิบัติ)</th>
                  </tr>
                </thead>
                <tbody>
                  {examinees
                    .filter((e) => e.batchId === printBatchSheet.id)
                    .map((ex, idx) => (
                      <tr key={ex.id}>
                        <td className="border border-slate-800 p-2 text-center">{idx + 1}</td>
                        <td className="border border-slate-800 p-2 text-center">{ex.regNo}</td>
                        <td className="border border-slate-800 p-2">{ex.fullName}</td>
                        <td className="border border-slate-800 p-2">{ex.affiliation}</td>
                        <td className="border border-slate-800 p-2 h-9" />
                        <td className="border border-slate-800 p-2 h-9" />
                      </tr>
                    ))}
                </tbody>
              </table>
              <div className="pt-8 text-right text-xs">
                <div>ลงชื่อ......................................................ผู้ทดสอบมาตรฐานฝีมือแรงงาน</div>
                <div className="mt-1">
                  ({printBatchSheet.examinerName}) เลขที่ {printBatchSheet.examinerLicense}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINT A4: CERTIFICATE */}
      {printCertExaminee && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">หนังสือรับรองผู้ผ่านการทดสอบมาตรฐานฝีมือแรงงาน (A4)</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintCertExaminee(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-8 border-double border-amber-700 p-10 text-center space-y-5 text-slate-900 bg-amber-50/20">
              <img
                src={COLLEGE_LOGO_SRC}
                alt="TRCT Logo"
                onError={handleCollegeLogoError}
                className="w-20 h-20 object-contain mx-auto"
              />
              <div className="text-xs text-slate-600">
                เลขที่หนังสือรับรอง: {printCertExaminee.certNo || 'รย-มฐ-690001'}
              </div>
              <h2 className="text-2xl font-bold text-amber-900">หนังสือรับรองผู้ผ่านการทดสอบ</h2>
              <p className="text-base font-semibold">
                ศูนย์ทดสอบมาตรฐานฝีมือแรงงาน วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
              </p>
              <p className="text-sm">ขอมอบหนังสือรับรองฉบับนี้ให้ไว้เพื่อแสดงว่า</p>
              <div className="text-2xl font-bold text-slate-900 py-1">
                {printCertExaminee.fullName}
              </div>
              <p className="text-sm">
                เลขประจำตัวประชาชน {printCertExaminee.citizenId}
              </p>
              <p className="text-base">
                ได้ผ่านการทดสอบมาตรฐานฝีมือแรงงานแห่งชาติ สาขาอาชีพ{' '}
                <span className="font-bold">
                  {tradeMap[printCertExaminee.tradeId]?.name} ระดับ{' '}
                  {tradeMap[printCertExaminee.tradeId]?.level}
                </span>
              </p>
              <p className="text-sm text-slate-700">
                (ภาคความรู้ {printCertExaminee.theoryScore}% • ภาคความสามารถ{' '}
                {printCertExaminee.practiceScore}%)
              </p>
              <div className="grid grid-cols-2 gap-8 pt-10 text-sm">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-48 mx-auto mb-1 h-8" />
                  <div>({batchMap[printCertExaminee.batchId]?.examinerName || 'ผู้ทดสอบมาตรฐานฯ'})</div>
                  <div className="text-xs text-slate-600">ผู้ทดสอบมาตรฐานฝีมือแรงงาน</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-48 mx-auto mb-1 h-8" />
                  <div>(ผู้อำนวยการศูนย์ทดสอบมาตรฐานฝีมือแรงงาน)</div>
                  <div className="text-xs text-slate-600">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
