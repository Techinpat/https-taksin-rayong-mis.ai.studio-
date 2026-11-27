import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Briefcase,
  BookOpen,
  Printer,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Star,
  X,
  UserCheck,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface InternshipManagementModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type InternshipTab = 'partners_mou' | 'matching_letters' | 'logbook_supervision';
type ProgramMode = 'ฝึกประสบการณ์วิชาชีพ' | 'ทวิภาคี (DVE)';
type LetterType = 'REQUEST' | 'DISPATCH';

interface PartnerCompany {
  id: string;
  name: string;
  industrialEstate: string;
  sector: string;
  mouNo: string;
  mouExpiry: string;
  capacity: number;
  contactPerson: string;
}

interface InternshipPlacement {
  id: string;
  studentCode: string;
  studentName: string;
  levelMajor: string;
  programMode: ProgramMode;
  companyId: string;
  supervisorName: string;
  startDate: string;
  endDate: string;
  supervisionNote: string;
  supervisionVisitCount: number;
  satisfactionScore: number | null; // 1.0 - 5.0
}

interface DailyLogEntry {
  id: string;
  placementId: string;
  date: string;
  taskSummary: string;
  hours: number;
}

const STORAGE_COMPANIES = 'trct_dve_companies_v1';
const STORAGE_PLACEMENTS = 'trct_dve_placements_v1';
const STORAGE_LOGS = 'trct_dve_logs_v1';

const INITIAL_COMPANIES: PartnerCompany[] = [
  {
    id: 'CMP-01',
    name: 'บริษัท ไออาร์พีซี จำกัด (มหาชน)',
    industrialEstate: 'เขตประกอบการอุตสาหกรรม ไออาร์พีซี จ.ระยอง',
    sector: 'ปิโตรเคมี / ช่างไฟฟ้า / ช่างกลโรงงาน',
    mouNo: 'MOU-TRCT-2567-01',
    mouExpiry: '2027-09-30',
    capacity: 25,
    contactPerson: 'คุณสุชาติ ฝ่ายพัฒนาบุคลากร',
  },
  {
    id: 'CMP-02',
    name: 'บริษัท พีทีที โกลบอล เคมิคอล จำกัด (มหาชน)',
    industrialEstate: 'นิคมอุตสาหกรรมมาบตาพุด',
    sector: 'อุตสาหกรรมเคมี / อิเล็กทรอนิกส์ / ไอที',
    mouNo: 'MOU-TRCT-2567-08',
    mouExpiry: '2026-12-31',
    capacity: 20,
    contactPerson: 'คุณวิภาวรรณ HRBP',
  },
  {
    id: 'CMP-03',
    name: 'บริษัท ระยอง ออโต้ เซอร์วิส จำกัด',
    industrialEstate: 'อ.เมือง จ.ระยอง (นอกนิคมฯ)',
    sector: 'ช่างยนต์ / เทคนิคเครื่องกล',
    mouNo: 'MOU-TRCT-2566-14',
    mouExpiry: '2026-05-15',
    capacity: 8,
    contactPerson: 'คุณประวิทย์ ผู้จัดการศูนย์บริการ',
  },
];

const INITIAL_PLACEMENTS: InternshipPlacement[] = [
  {
    id: 'PLC-01',
    studentCode: '6730104002',
    studentName: 'นายกิตติศักดิ์ มั่นคง',
    levelMajor: 'ปวส.2 ช่างไฟฟ้ากำลัง',
    programMode: 'ทวิภาคี (DVE)',
    companyId: 'CMP-01',
    supervisorName: 'อาจารย์ธีรภัทร พงษ์พิพัฒน์',
    startDate: '2026-05-01',
    endDate: '2026-09-30',
    supervisionNote: 'นิเทศครั้งที่ 1: ปรับตัวได้ดี ปฏิบัติงานตามมาตรฐานความปลอดภัย',
    supervisionVisitCount: 2,
    satisfactionScore: 4.8,
  },
  {
    id: 'PLC-02',
    studentCode: '6720201011',
    studentName: 'นางสาวแพรวา จันทร์สว่าง',
    levelMajor: 'ปวช.3 การบัญชี',
    programMode: 'ฝึกประสบการณ์วิชาชีพ',
    companyId: 'CMP-02',
    supervisorName: 'อาจารย์พรทิพย์ ศรีวิไล',
    startDate: '2026-03-01',
    endDate: '2026-05-15',
    supervisionNote: 'นิเทศครั้งที่ 1: สามารถจัดทำเอกสารบัญชีเบื้องต้นได้คล่องแคล่ว',
    supervisionVisitCount: 1,
    satisfactionScore: 4.6,
  },
];

const INITIAL_LOGS: DailyLogEntry[] = [
  {
    id: 'LOG-01',
    placementId: 'PLC-01',
    date: '2026-05-04',
    taskSummary: 'ตรวจเช็กมอเตอร์ไฟฟ้า 3 เฟส และบันทึกค่ากระแสไฟฟ้าประจำวัน',
    hours: 8,
  },
  {
    id: 'LOG-02',
    placementId: 'PLC-02',
    date: '2026-03-05',
    taskSummary: 'จัดเรียงใบสำคัญจ่ายและบันทึกข้อมูลลงโปรแกรมบัญชี',
    hours: 8,
  },
];

export const InternshipManagementModule: React.FC<InternshipManagementModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<InternshipTab>('partners_mou');
  const [companies, setCompanies] = useState<PartnerCompany[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_COMPANIES);
      return saved ? JSON.parse(saved) : INITIAL_COMPANIES;
    } catch {
      return INITIAL_COMPANIES;
    }
  });
  const [placements, setPlacements] = useState<InternshipPlacement[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PLACEMENTS);
      return saved ? JSON.parse(saved) : INITIAL_PLACEMENTS;
    } catch {
      return INITIAL_PLACEMENTS;
    }
  });
  const [logs, setLogs] = useState<DailyLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LOGS);
      return saved ? JSON.parse(saved) : INITIAL_LOGS;
    } catch {
      return INITIAL_LOGS;
    }
  });

  // New company form
  const [cmpName, setCmpName] = useState('');
  const [cmpEstate, setCmpEstate] = useState('นิคมอุตสาหกรรมมาบตาพุด');
  const [cmpSector, setCmpSector] = useState('');
  const [cmpMouNo, setCmpMouNo] = useState('');
  const [cmpExpiry, setCmpExpiry] = useState('2028-09-30');
  const [cmpCap, setCmpCap] = useState('10');
  const [cmpContact, setCmpContact] = useState('');

  // Matching form
  const [stuCode, setStuCode] = useState('');
  const [stuName, setStuName] = useState('');
  const [stuMajor, setStuMajor] = useState('ปวส.2 เทคโนโลยีสารสนเทศ');
  const [progMode, setProgMode] = useState<ProgramMode>('ทวิภาคี (DVE)');
  const [matchCompanyId, setMatchCompanyId] = useState(INITIAL_COMPANIES[0].id);
  const [supervisorName, setSupervisorName] = useState('');

  // Daily log form
  const [logPlacementId, setLogPlacementId] = useState(INITIAL_PLACEMENTS[0].id);
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [logTask, setLogTask] = useState('');
  const [logHours, setLogHours] = useState('8');

  // Search & modals
  const [searchTerm, setSearchTerm] = useState('');
  const [printLetter, setPrintLetter] = useState<{
    placement: InternshipPlacement;
    type: LetterType;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COMPANIES, JSON.stringify(companies));
    } catch {
      // ignore
    }
  }, [companies]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLACEMENTS, JSON.stringify(placements));
    } catch {
      // ignore
    }
  }, [placements]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOGS, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }, [logs]);

  const companyMap = useMemo(() => {
    const map: Record<string, PartnerCompany> = {};
    companies.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [companies]);

  const filteredCompanies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return companies.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.industrialEstate.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q)
      );
    });
  }, [companies, searchTerm]);

  const isMouExpired = (dateStr: string) => {
    const today = new Date().toISOString().slice(0, 10);
    return dateStr < today;
  };

  const handleAddCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmpName.trim()) {
      onShowToast?.('กรุณากรอกชื่อสถานประกอบการ', 'error');
      return;
    }
    const item: PartnerCompany = {
      id: `CMP-${Date.now()}`,
      name: cmpName.trim(),
      industrialEstate: cmpEstate.trim(),
      sector: cmpSector.trim() || '-',
      mouNo: cmpMouNo.trim() || `MOU-TRCT-2569-${companies.length + 1}`,
      mouExpiry: cmpExpiry,
      capacity: Math.max(1, Number(cmpCap) || 5),
      contactPerson: cmpContact.trim() || '-',
    };
    setCompanies((prev) => [item, ...prev]);
    setCmpName('');
    setCmpSector('');
    setCmpMouNo('');
    setCmpContact('');
    onShowToast?.(`เพิ่มสถานประกอบการ "${item.name}" เรียบร้อยแล้ว`, 'success');
  };

  const handleAddPlacement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuCode.trim() || !stuName.trim()) {
      onShowToast?.('กรุณากรอกรหัสและชื่อ-สกุลนักศึกษา', 'error');
      return;
    }
    const item: InternshipPlacement = {
      id: `PLC-${Date.now()}`,
      studentCode: stuCode.trim(),
      studentName: stuName.trim(),
      levelMajor: stuMajor.trim(),
      programMode: progMode,
      companyId: matchCompanyId,
      supervisorName: supervisorName.trim() || currentUser.full_name,
      startDate: '2026-05-01',
      endDate: '2026-09-30',
      supervisionNote: 'รอการนิเทศครั้งที่ 1',
      supervisionVisitCount: 0,
      satisfactionScore: null,
    };
    setPlacements((prev) => [item, ...prev]);
    setStuCode('');
    setStuName('');
    setSupervisorName('');
    onShowToast?.(`จับคู่ฝึกงาน ${item.studentName} เรียบร้อยแล้ว`, 'success');
  };

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTask.trim()) {
      onShowToast?.('กรุณาระบุรายละเอียดงานที่ปฏิบัติ', 'error');
      return;
    }
    const item: DailyLogEntry = {
      id: `LOG-${Date.now()}`,
      placementId: logPlacementId,
      date: logDate,
      taskSummary: logTask.trim(),
      hours: Math.max(1, Number(logHours) || 8),
    };
    setLogs((prev) => [item, ...prev]);
    setLogTask('');
    onShowToast?.('บันทึกสมุดฝึกงานรายวันเรียบร้อยแล้ว', 'success');
  };

  const handleUpdateSupervision = (
    id: string,
    note: string,
    scoreStr: string
  ) => {
    const score = scoreStr === '' ? null : Math.min(5, Math.max(1, Number(scoreStr)));
    setPlacements((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              supervisionNote: note,
              satisfactionScore: score,
              supervisionVisitCount: p.supervisionVisitCount + 1,
            }
          : p
      )
    );
    onShowToast?.('บันทึกผลการนิเทศและประเมินความพึงพอใจแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-cyan-900 via-sky-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Briefcase className="w-6 h-6 text-cyan-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการฝึกประสบการณ์วิชาชีพและทวิภาคี (DVE)
              </h1>
              <p className="text-sm text-cyan-100/90 mt-1">
                สถานประกอบการเครือข่าย &amp; MOU • จับคู่ฝึกงาน &amp; หนังสือส่งตัว A4 • สมุดฝึกงาน &amp; นิเทศ | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('partners_mou')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'partners_mou'
                  ? 'bg-white text-cyan-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Building2 className="w-4 h-4" />
              สถานประกอบการ &amp; MOU
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('matching_letters')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'matching_letters'
                  ? 'bg-white text-cyan-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              จับคู่ &amp; หนังสือส่งตัว A4
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logbook_supervision')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'logbook_supervision'
                  ? 'bg-white text-cyan-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              สมุดฝึกงาน &amp; นิเทศ
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: PARTNER COMPANIES & MOU */}
      {activeTab === 'partners_mou' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddCompany}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-600" />
              เพิ่มสถานประกอบการเครือข่าย (MOU)
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อสถานประกอบการ <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={cmpName}
                onChange={(e) => setCmpName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                นิคมอุตสาหกรรม / พื้นที่
              </label>
              <input
                type="text"
                value={cmpEstate}
                onChange={(e) => setCmpEstate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                สาขาวิชาที่รองรับ
              </label>
              <input
                type="text"
                value={cmpSector}
                onChange={(e) => setCmpSector(e.target.value)}
                placeholder="เช่น ช่างไฟฟ้า, ไอที, บัญชี"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เลขที่ MOU</label>
                <input
                  type="text"
                  value={cmpMouNo}
                  onChange={(e) => setCmpMouNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันหมดอายุ MOU</label>
                <input
                  type="date"
                  value={cmpExpiry}
                  onChange={(e) => setCmpExpiry(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">จำนวนรับ (คน)</label>
                <input
                  type="number"
                  min={1}
                  value={cmpCap}
                  onChange={(e) => setCmpCap(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ผู้ประสานงาน HR</label>
                <input
                  type="text"
                  value={cmpContact}
                  onChange={(e) => setCmpContact(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-sm"
            >
              บันทึกสถานประกอบการ
            </button>
          </form>

          <div className="xl:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
              <h2 className="font-bold text-slate-900">
                ฐานข้อมูลสถานประกอบการเครือข่าย ({filteredCompanies.length} แห่ง)
              </h2>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ค้นหาชื่อบริษัท / นิคมฯ..."
                  className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
                />
              </div>
            </div>

            {filteredCompanies.map((c) => {
              const expired = isMouExpired(c.mouExpiry);
              return (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-cyan-100 text-cyan-800">
                        {c.mouNo}
                      </span>
                      {expired ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-rose-100 text-rose-700 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> MOU หมดอายุ ({c.mouExpiry})
                        </span>
                      ) : (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> MOU ใช้งานได้ถึง {c.mouExpiry}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-slate-900 text-base">{c.name}</h3>
                    <div className="text-xs text-slate-600">
                      พื้นที่: {c.industrialEstate} • สาขาที่รับ: {c.sector}
                    </div>
                    <div className="text-xs text-slate-500">
                      ผู้ประสานงาน: {c.contactPerson} • อัตรารับ: {c.capacity} คน
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: MATCHING & OFFICIAL LETTERS A4 */}
      {activeTab === 'matching_letters' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddPlacement}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3">
              จับคู่นักศึกษาฝึกงาน / ทวิภาคี DVE
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">รหัสนักศึกษา</label>
                <input
                  type="text"
                  value={stuCode}
                  onChange={(e) => setStuCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">รูปแบบ</label>
                <select
                  value={progMode}
                  onChange={(e) => setProgMode(e.target.value as ProgramMode)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ทวิภาคี (DVE)">ทวิภาคี (DVE)</option>
                  <option value="ฝึกประสบการณ์วิชาชีพ">ฝึกประสบการณ์วิชาชีพ</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ชื่อ-นามสกุลนักศึกษา</label>
              <input
                type="text"
                value={stuName}
                onChange={(e) => setStuName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ระดับชั้น / สาขาวิชา</label>
              <input
                type="text"
                value={stuMajor}
                onChange={(e) => setStuMajor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สถานประกอบการ</label>
              <select
                value={matchCompanyId}
                onChange={(e) => setMatchCompanyId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ครูนิเทศประจำตัว</label>
              <input
                type="text"
                value={supervisorName}
                onChange={(e) => setSupervisorName(e.target.value)}
                placeholder={currentUser.full_name}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-sm"
            >
              บันทึกการจับคู่ฝึกงาน
            </button>
          </form>

          <div className="xl:col-span-8 space-y-4">
            {placements.map((p) => {
              const comp = companyMap[p.companyId];
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-cyan-700">{p.studentCode}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                        {p.programMode}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900">
                      {p.studentName} ({p.levelMajor})
                    </h4>
                    <div className="text-xs text-slate-700 font-medium">
                      สถานประกอบการ: {comp?.name || '-'}
                    </div>
                    <div className="text-xs text-slate-500">
                      ครูนิเทศ: {p.supervisorName} • ระยะเวลา {p.startDate} ถึง {p.endDate}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPrintLetter({ placement: p, type: 'REQUEST' })}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> หนังสือขอความอนุเคราะห์
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintLetter({ placement: p, type: 'DISPATCH' })}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> หนังสือส่งตัว A4
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: LOGBOOK, SUPERVISION & SATISFACTION */}
      {activeTab === 'logbook_supervision' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddLog}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3">
              บันทึกสมุดฝึกงานรายวัน (Daily Logbook)
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">นักศึกษา</label>
              <select
                value={logPlacementId}
                onChange={(e) => setLogPlacementId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {placements.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.studentName} ({p.studentCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันที่</label>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ชั่วโมงฝึก</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={logHours}
                  onChange={(e) => setLogHours(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                งานที่ปฏิบัติในสถานประกอบการ
              </label>
              <textarea
                rows={3}
                value={logTask}
                onChange={(e) => setLogTask(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-sm"
            >
              บันทึกสมุดฝึกงานรายวัน
            </button>
          </form>

          <div className="xl:col-span-8 space-y-6">
            {/* Supervision & Satisfaction */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900">
                บันทึกผลการนิเทศและประเมินความพึงพอใจสถานประกอบการ
              </h3>
              <div className="space-y-3">
                {placements.map((p) => (
                  <div
                    key={p.id}
                    className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-sm text-slate-900">
                        {p.studentName} • {companyMap[p.companyId]?.name}
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                          นิเทศแล้ว {p.supervisionVisitCount} ครั้ง
                        </span>
                        {p.satisfactionScore !== null && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-bold flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />{' '}
                            {p.satisfactionScore.toFixed(1)} / 5.0
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        defaultValue={p.supervisionNote}
                        id={`sup-note-${p.id}`}
                        className="sm:col-span-8 px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                      />
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        defaultValue={p.satisfactionScore ?? 4.5}
                        id={`sup-score-${p.id}`}
                        className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-center bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const noteEl = document.getElementById(
                            `sup-note-${p.id}`
                          ) as HTMLInputElement | null;
                          const scoreEl = document.getElementById(
                            `sup-score-${p.id}`
                          ) as HTMLInputElement | null;
                          handleUpdateSupervision(
                            p.id,
                            noteEl?.value || p.supervisionNote,
                            scoreEl?.value || '4.5'
                          );
                        }}
                        className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        บันทึกผล
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Logs */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900">
                บันทึกการปฏิบัติงานรายวันล่าสุด ({logs.length} รายการ)
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {logs.map((l) => {
                  const pl = placements.find((x) => x.id === l.placementId);
                  return (
                    <div key={l.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div>
                        <span className="font-bold text-cyan-700 mr-2">{l.date}</span>
                        <span className="font-semibold text-slate-900">{pl?.studentName}:</span>{' '}
                        <span className="text-slate-700">{l.taskSummary}</span>
                      </div>
                      <span className="font-semibold text-slate-600 shrink-0">{l.hours} ชม.</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINT A4: REQUEST / DISPATCH LETTER */}
      {printLetter && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                {printLetter.type === 'REQUEST'
                  ? 'หนังสือขอความอนุเคราะห์รับนักศึกษาฝึกงาน (A4)'
                  : 'หนังสือส่งตัวนักศึกษาเข้าฝึกประสบการณ์วิชาชีพ (A4)'}
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-cyan-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintLetter(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-slate-900 text-sm leading-relaxed">
              <div className="flex items-center justify-between border-b pb-4">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-16 h-16 object-contain"
                />
                <div className="text-right text-xs">
                  <div>ที่ รย 51002.1/ว.{Math.floor(100 + Math.random() * 800)}</div>
                  <div>วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
                  <div>ถ.สุขุมวิท ต.เชิงเนิน อ.เมืองระยอง จ.ระยอง</div>
                </div>
              </div>

              <div>
                <span className="font-bold">เรื่อง:</span>{' '}
                {printLetter.type === 'REQUEST'
                  ? 'ขอความอนุเคราะห์รับนักศึกษาเข้ารับการฝึกประสบการณ์วิชาชีพ / ทวิภาคี'
                  : 'ส่งตัวนักศึกษาเข้ารับการฝึกประสบการณ์วิชาชีพ / ทวิภาคี'}
              </div>
              <div>
                <span className="font-bold">เรียน:</span> ผู้จัดการ / ผู้อำนวยการฝ่ายทรัพยากรบุคคล{' '}
                {companyMap[printLetter.placement.companyId]?.name}
              </div>

              <p className="indent-8">
                ด้วยวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
                ได้จัดส่งนักศึกษาในระบบ <span className="font-bold">{printLetter.placement.programMode}</span>{' '}
                เข้าฝึกประสบการณ์วิชาชีพเพื่อเสริมสร้างทักษะและสมรรถนะอาชีพจริงในสถานประกอบการ
                ระหว่างวันที่ {printLetter.placement.startDate} ถึง {printLetter.placement.endDate} ดังรายชื่อต่อไปนี้:
              </p>

              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2">รหัสนักศึกษา</th>
                    <th className="border border-slate-800 p-2">ชื่อ - นามสกุล</th>
                    <th className="border border-slate-800 p-2">ระดับชั้น / สาขาวิชา</th>
                    <th className="border border-slate-800 p-2">ครูนิเทศ</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-800 p-2 text-center">
                      {printLetter.placement.studentCode}
                    </td>
                    <td className="border border-slate-800 p-2">
                      {printLetter.placement.studentName}
                    </td>
                    <td className="border border-slate-800 p-2">
                      {printLetter.placement.levelMajor}
                    </td>
                    <td className="border border-slate-800 p-2">
                      {printLetter.placement.supervisorName}
                    </td>
                  </tr>
                </tbody>
              </table>

              <p className="indent-8">
                จึงเรียนมาเพื่อโปรดพิจารณาอนุเคราะห์และให้คำแนะนำแก่นักศึกษาในการปฏิบัติงาน
                จักเป็นพระคุณยิ่ง
              </p>

              <div className="pt-8 text-center w-64 ml-auto text-xs space-y-1">
                <div>ขอแสดงความนับถือ</div>
                <div className="h-10" />
                <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                <div className="text-slate-600">งานอาชีวศึกษาระบบทวิภาคีและฝึกประสบการณ์วิชาชีพ</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
