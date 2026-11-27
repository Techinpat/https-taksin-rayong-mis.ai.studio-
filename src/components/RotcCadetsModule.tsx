import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield,
  Users,
  CheckSquare,
  AlertTriangle,
  Printer,
  Plus,
  Search,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface RotcCadetsModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type RotcTab = 'cadets_registry' | 'training_attendance' | 'supervisors_report';
type CadetYear = 1 | 2 | 3 | 4 | 5;

interface RotcCadet {
  id: string;
  rotcId: string;
  fullName: string;
  year: CadetYear;
  trainingUnit: string;
  sorDor9Status: 'มีครบถ้วน' | 'รอส่งเอกสาร';
  deferOrSorDor8: string;
  normalAttended: number;
  normalTotal: number;
  fieldCampPassed: boolean;
}

interface RotcSupervisor {
  id: string;
  rankName: string;
  position: string;
  phone: string;
  unitCode: string;
}

const STORAGE_CADETS = 'trct_rotc_cadets_v1';

const SUPERVISORS: RotcSupervisor[] = [
  {
    id: 'SUP-01',
    rankName: 'ว่าที่ ร.ต. ธีรภัทร พงษ์พิพัฒน์',
    position: 'ผู้กำกับนักศึกษาวิชาทหาร (หัวหน้างาน นศท.)',
    phone: '081-556-7789',
    unitCode: 'นฝ.นศท.มทบ.14',
  },
  {
    id: 'SUP-02',
    rankName: 'จ.ส.อ. สมชาย ใจกล้า',
    position: 'ผู้ช่วยผู้กำกับนักศึกษาวิชาทหาร',
    phone: '089-441-2233',
    unitCode: 'นฝ.นศท.มทบ.14',
  },
];

const INITIAL_CADETS: RotcCadet[] = [
  {
    id: 'RC-01',
    rotcId: '69-14-00102',
    fullName: 'นศท. กิตติภพ วงศ์สวัสดิ์',
    year: 2,
    trainingUnit: 'นฝ.นศท.มทบ.14 (ชลบุรี/ระยอง)',
    sorDor9Status: 'มีครบถ้วน',
    deferOrSorDor8: 'อยู่ระหว่างฝึกชั้นปีที่ 2',
    normalAttended: 18,
    normalTotal: 20,
    fieldCampPassed: true,
  },
  {
    id: 'RC-02',
    rotcId: '69-14-00245',
    fullName: 'นศท. ธนากร ศรีประเสริฐ',
    year: 3,
    trainingUnit: 'นฝ.นศท.มทบ.14 (ชลบุรี/ระยอง)',
    sorDor9Status: 'มีครบถ้วน',
    deferOrSorDor8: 'ยื่นขอรับใบสำคัญ สด.8 แล้ว',
    normalAttended: 14,
    normalTotal: 20, // 70% -> warning < 80%
    fieldCampPassed: false,
  },
  {
    id: 'RC-03',
    rotcId: '69-14-00089',
    fullName: 'นศท.หญิง ณัฐธิดา สุขเจริญ',
    year: 1,
    trainingUnit: 'นฝ.นศท.มทบ.14 (ชลบุรี/ระยอง)',
    sorDor9Status: 'มีครบถ้วน',
    deferOrSorDor8: 'ไม่ต้องขึ้นทะเบียน สด.9 (หญิง)',
    normalAttended: 19,
    normalTotal: 20,
    fieldCampPassed: true,
  },
];

export const RotcCadetsModule: React.FC<RotcCadetsModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<RotcTab>('cadets_registry');
  const [cadets, setCadets] = useState<RotcCadet[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CADETS);
      return saved ? JSON.parse(saved) : INITIAL_CADETS;
    } catch {
      return INITIAL_CADETS;
    }
  });

  const [yearFilter, setYearFilter] = useState<'ALL' | CadetYear>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Add cadet form
  const [rotcId, setRotcId] = useState('');
  const [fullName, setFullName] = useState('');
  const [year, setYear] = useState<CadetYear>(1);
  const [unit, setUnit] = useState('นฝ.นศท.มทบ.14 (ชลบุรี/ระยอง)');
  const [sorDor9, setSorDor9] = useState<'มีครบถ้วน' | 'รอส่งเอกสาร'>('มีครบถ้วน');
  const [deferInfo, setDeferInfo] = useState('ขอผ่อนผันเกณฑ์ทหาร / กำลังศึกษา');

  const [showPrintReport, setShowPrintReport] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CADETS, JSON.stringify(cadets));
    } catch {
      // ignore
    }
  }, [cadets]);

  const filteredCadets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return cadets.filter((c) => {
      if (yearFilter !== 'ALL' && c.year !== yearFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.rotcId.toLowerCase().includes(q)
      );
    });
  }, [cadets, yearFilter, searchTerm]);

  const lowAttendanceCadets = useMemo(
    () =>
      cadets.filter((c) => {
        const pct = c.normalTotal > 0 ? (c.normalAttended / c.normalTotal) * 100 : 100;
        return pct < 80;
      }),
    [cadets]
  );

  const handleAddCadet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rotcId.trim() || !fullName.trim()) {
      onShowToast?.('กรุณากรอกเลขประจำตัว นศท. และชื่อ-สกุล', 'error');
      return;
    }
    const item: RotcCadet = {
      id: `RC-${Date.now()}`,
      rotcId: rotcId.trim(),
      fullName: fullName.trim(),
      year,
      trainingUnit: unit.trim(),
      sorDor9Status: sorDor9,
      deferOrSorDor8: deferInfo.trim(),
      normalAttended: 16,
      normalTotal: 20,
      fieldCampPassed: false,
    };
    setCadets((prev) => [item, ...prev]);
    setRotcId('');
    setFullName('');
    onShowToast?.(`เพิ่มทะเบียน ${item.fullName} เรียบร้อยแล้ว`, 'success');
  };

  const handleIncrementAttendance = (id: string, delta: number) => {
    setCadets((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const nextVal = Math.min(c.normalTotal, Math.max(0, c.normalAttended + delta));
        return { ...c, normalAttended: nextVal };
      })
    );
  };

  const handleToggleFieldCamp = (id: string) => {
    setCadets((prev) =>
      prev.map((c) => (c.id === id ? { ...c, fieldCampPassed: !c.fieldCampPassed } : c))
    );
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-emerald-950 via-green-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6 text-emerald-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการงานนักศึกษาวิชาทหาร (นศท. / ROTC)
              </h1>
              <p className="text-sm text-emerald-100/90 mt-1">
                ทะเบียน นศท. ปี 1-5 • เช็กชื่อภาคปกติ/ภาคสนาม (เกณฑ์ 80%) • สด.9/สด.8 • รายงานส่งหน่วยฝึก A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('cadets_registry')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'cadets_registry'
                  ? 'bg-white text-emerald-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Users className="w-4 h-4" />
              ทะเบียน นศท. &amp; สด.9/สด.8
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('training_attendance')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'training_attendance'
                  ? 'bg-white text-emerald-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <CheckSquare className="w-4 h-4" />
              เช็กชื่อฝึก &amp; เกณฑ์ 80%
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('supervisors_report')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'supervisors_report'
                  ? 'bg-white text-emerald-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Printer className="w-4 h-4" />
              ผู้กำกับ นศท. &amp; รายงาน A4
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: CADETS REGISTRY */}
      {activeTab === 'cadets_registry' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddCadet}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-700" />
              ขึ้นทะเบียนนักศึกษาวิชาทหาร (นศท.)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เลขประจำตัว นศท.</label>
                <input
                  type="text"
                  value={rotcId}
                  onChange={(e) => setRotcId(e.target.value)}
                  placeholder="69-14-xxxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ชั้นปีที่ฝึก (1-5)</label>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) as CadetYear)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {[1, 2, 3, 4, 5].map((y) => (
                    <option key={y} value={y}>
                      นศท. ชั้นปีที่ {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ชื่อ-นามสกุล</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="นศท. ..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">หน่วยฝึกต้นสังกัด</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เอกสาร สด.9</label>
                <select
                  value={sorDor9}
                  onChange={(e) => setSorDor9(e.target.value as 'มีครบถ้วน' | 'รอส่งเอกสาร')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="มีครบถ้วน">มีครบถ้วน</option>
                  <option value="รอส่งเอกสาร">รอส่งเอกสาร</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">สถานะผ่อนผัน / สด.8</label>
                <input
                  type="text"
                  value={deferInfo}
                  onChange={(e) => setDeferInfo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm"
            >
              บันทึกทะเบียน นศท.
            </button>
          </form>

          <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-bold text-slate-900">
                ทะเบียนประวัติ นศท. ({filteredCadets.length} นาย)
              </h2>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ค้นหาเลข นศท. / ชื่อ..."
                    className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-48"
                  />
                </div>
                <select
                  value={yearFilter}
                  onChange={(e) =>
                    setYearFilter(e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as CadetYear))
                  }
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ALL">ทุกชั้นปี (1-5)</option>
                  {[1, 2, 3, 4, 5].map((y) => (
                    <option key={y} value={y}>
                      ชั้นปีที่ {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-y">
                  <tr>
                    <th className="py-2 px-3">เลขประจำตัว / ชื่อ นศท.</th>
                    <th className="py-2 px-3">ชั้นปี / หน่วยฝึก</th>
                    <th className="py-2 px-3">สด.9</th>
                    <th className="py-2 px-3">ผ่อนผัน / สด.8</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredCadets.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-emerald-700">{c.rotcId}</div>
                        <div className="font-semibold text-slate-900 text-sm">{c.fullName}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                          ปี {c.year}
                        </span>
                        <div className="text-slate-600 mt-1">{c.trainingUnit}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`font-semibold ${
                            c.sorDor9Status === 'มีครบถ้วน' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {c.sorDor9Status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{c.deferOrSorDor8}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TRAINING ATTENDANCE (<80% ALERT) */}
      {activeTab === 'training_attendance' && (
        <div className="print:hidden space-y-5">
          {lowAttendanceCadets.length > 0 && (
            <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-rose-900 text-sm">
                  แจ้งเตือน นศท. ที่มีเวลาเข้าฝึกต่ำกว่าเกณฑ์ 80% ({lowAttendanceCadets.length} นาย)
                </div>
                <div className="text-xs text-rose-700 mt-0.5">
                  {lowAttendanceCadets
                    .map(
                      (c) =>
                        `${c.fullName} (${Math.round((c.normalAttended / c.normalTotal) * 100)}%)`
                    )
                    .join(' • ')}
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <h2 className="font-bold text-slate-900 mb-3">
              เช็กชื่อเข้าฝึกภาคปกติ &amp; ภาคสนาม (คำนวณร้อยละอัตโนมัติ)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-y">
                  <tr>
                    <th className="py-2.5 px-3">เลขประจำตัว / นศท.</th>
                    <th className="py-2.5 px-3 text-center">ฝึกภาคปกติ (ครั้ง)</th>
                    <th className="py-2.5 px-3 text-center">ร้อยละเวลาฝึก</th>
                    <th className="py-2.5 px-3 text-center">ฝึกภาคสนาม</th>
                    <th className="py-2.5 px-3 text-center">สถานะเกณฑ์ 80%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cadets.map((c) => {
                    const pct =
                      c.normalTotal > 0 ? Math.round((c.normalAttended / c.normalTotal) * 100) : 0;
                    const pass80 = pct >= 80;
                    return (
                      <tr key={c.id}>
                        <td className="py-3 px-3">
                          <div className="text-xs font-bold text-emerald-700">{c.rotcId}</div>
                          <div className="font-semibold text-slate-900">{c.fullName}</div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleIncrementAttendance(c.id, -1)}
                              className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold"
                            >
                              -
                            </button>
                            <span className="font-bold text-slate-900 w-14">
                              {c.normalAttended}/{c.normalTotal}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleIncrementAttendance(c.id, 1)}
                              className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td
                          className={`py-3 px-3 text-center font-bold ${
                            pass80 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {pct}%
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleFieldCamp(c.id)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                              c.fieldCampPassed
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {c.fieldCampPassed ? 'ผ่านภาคสนามแล้ว' : 'ยังไม่ผ่าน/รอฝึก'}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center">
                          {pass80 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> ผ่านเกณฑ์ (≥80%)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold">
                              <AlertTriangle className="w-3.5 h-3.5" /> ต่ำกว่า 80%
                            </span>
                          )}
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

      {/* TAB 3: SUPERVISORS & PRINTABLE UNIT REPORT */}
      {activeTab === 'supervisors_report' && (
        <div className="space-y-6">
          <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-bold text-slate-900">
                ทำเนียบผู้กำกับนักศึกษาวิชาทหาร &amp; พิมพ์รายงานส่งหน่วยฝึก (A4)
              </h2>
              <button
                type="button"
                onClick={() => setShowPrintReport(true)}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center gap-2"
              >
                <Printer className="w-4 h-4" /> พิมพ์รายงานส่งหน่วยฝึก (A4)
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SUPERVISORS.map((sup) => (
                <div key={sup.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                  <div className="font-bold text-slate-900">{sup.rankName}</div>
                  <div className="text-xs text-slate-700">{sup.position}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    สังกัด: {sup.unitCode} • โทร: {sup.phone}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PRINT A4 REPORT TO TRAINING UNIT */}
      {showPrintReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                รายงานสรุปเวลาฝึกและสถานะ นศท. ส่งหน่วยฝึกต้นสังกัด (A4)
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintReport(false)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 text-slate-900">
              <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-16 h-16 object-contain"
                />
                <div>
                  <h2 className="text-lg font-bold">
                    รายงานสรุปผลการฝึกนักศึกษาวิชาทหาร (นศท.) ส่งหน่วยฝึกต้นสังกัด
                  </h2>
                  <p className="text-xs text-slate-600">
                    สถานศึกษาวิชาทหาร วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                  </p>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2">เลขประจำตัว นศท.</th>
                    <th className="border border-slate-800 p-2 text-left">ชื่อ - นามสกุล</th>
                    <th className="border border-slate-800 p-2 text-center">ชั้นปี</th>
                    <th className="border border-slate-800 p-2 text-center">เวลาฝึก (%)</th>
                    <th className="border border-slate-800 p-2 text-center">ภาคสนาม</th>
                    <th className="border border-slate-800 p-2 text-center">สถานะเกณฑ์ 80%</th>
                  </tr>
                </thead>
                <tbody>
                  {cadets.map((c) => {
                    const pct =
                      c.normalTotal > 0 ? Math.round((c.normalAttended / c.normalTotal) * 100) : 0;
                    return (
                      <tr key={c.id}>
                        <td className="border border-slate-800 p-2 text-center">{c.rotcId}</td>
                        <td className="border border-slate-800 p-2">{c.fullName}</td>
                        <td className="border border-slate-800 p-2 text-center">ปี {c.year}</td>
                        <td className="border border-slate-800 p-2 text-center">{pct}%</td>
                        <td className="border border-slate-800 p-2 text-center">
                          {c.fieldCampPassed ? 'ผ่าน' : 'รอฝึก'}
                        </td>
                        <td className="border border-slate-800 p-2 text-center font-bold">
                          {pct >= 80 ? 'มีสิทธิ์สอบ' : 'ต่ำกว่า 80%'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({SUPERVISORS[0].rankName})</div>
                  <div className="text-slate-600">ผู้กำกับนักศึกษาวิชาทหาร</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ผู้อำนวยการสถานศึกษาวิชาทหาร)</div>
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
