import React, { useState, useEffect, useMemo } from 'react';
import {
  HeartHandshake,
  Award,
  CheckCircle2,
  Printer,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface GoodDeedsMeritModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type MeritGroup = 'นักเรียน/นักศึกษา' | 'ครู' | 'บุคลากร/เจ้าหน้าที่';
type MeritCategory = 'ความซื่อสัตย์' | 'จิตอาสา' | 'ช่วยเหลือสังคม';

interface MeritRecord {
  id: string;
  nomineeName: string;
  group: MeritGroup;
  departmentOrMajor: string;
  category: MeritCategory;
  description: string;
  points: number;
  approved: boolean;
  date: string;
}

const STORAGE_MERIT = 'trct_good_deeds_merit_v1';

const INITIAL_MERITS: MeritRecord[] = [
  {
    id: 'MR-01',
    nomineeName: 'นายกิตติภพ วงศ์สวัสดิ์',
    group: 'นักเรียน/นักศึกษา',
    departmentOrMajor: 'ปวช.2 ช่างไฟฟ้ากำลัง',
    category: 'ความซื่อสัตย์',
    description: 'เก็บกระเป๋าสตางค์พร้อมเงินสด 4,500 บาท บริเวณโรงอาหารส่งคืนเจ้าของครบถ้วน',
    points: 50,
    approved: true,
    date: '2026-02-12',
  },
  {
    id: 'MR-02',
    nomineeName: 'อาจารย์สมศักดิ์ วิริยะกุล',
    group: 'ครู',
    departmentOrMajor: 'แผนกวิชาช่างไฟฟ้ากำลัง',
    category: 'จิตอาสา',
    description: 'นำทีม Fix It Center ลงพื้นที่ซ่อมเครื่องใช้ไฟฟ้าให้ผู้ประสบภัยชุมชนมาบตาพุด',
    points: 40,
    approved: true,
    date: '2026-02-18',
  },
  {
    id: 'MR-03',
    nomineeName: 'นางสาวศิริกัญญา มณีรัตน์',
    group: 'บุคลากร/เจ้าหน้าที่',
    departmentOrMajor: 'งานบริหารทรัพยากร',
    category: 'ช่วยเหลือสังคม',
    description: 'บริจาคโลหิตและจัดกิจกรรมรับบริจาคสิ่งของเพื่อผู้สูงอายุ จ.ระยอง',
    points: 30,
    approved: false,
    date: '2026-02-22',
  },
];

export const GoodDeedsMeritModule: React.FC<GoodDeedsMeritModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [merits, setMerits] = useState<MeritRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MERIT);
      return saved ? JSON.parse(saved) : INITIAL_MERITS;
    } catch {
      return INITIAL_MERITS;
    }
  });
  const [groupFilter, setGroupFilter] = useState<'ALL' | MeritGroup>('ALL');

  const [nomineeName, setNomineeName] = useState('');
  const [group, setGroup] = useState<MeritGroup>('นักเรียน/นักศึกษา');
  const [dept, setDept] = useState('');
  const [category, setCategory] = useState<MeritCategory>('ความซื่อสัตย์');
  const [desc, setDesc] = useState('');
  const [points, setPoints] = useState('30');

  const [printMeritCert, setPrintMeritCert] = useState<MeritRecord | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MERIT, JSON.stringify(merits));
    } catch {
      // ignore
    }
  }, [merits]);

  const wallOfHonor = useMemo(() => {
    const map: Record<string, { name: string; group: MeritGroup; totalPoints: number; dept: string }> = {};
    merits
      .filter((m) => m.approved)
      .forEach((m) => {
        if (!map[m.nomineeName]) {
          map[m.nomineeName] = {
            name: m.nomineeName,
            group: m.group,
            totalPoints: 0,
            dept: m.departmentOrMajor,
          };
        }
        map[m.nomineeName].totalPoints += m.points;
      });
    return Object.values(map).sort((a, b) => b.totalPoints - a.totalPoints);
  }, [merits]);

  const filteredMerits = useMemo(
    () => merits.filter((m) => groupFilter === 'ALL' || m.group === groupFilter),
    [merits, groupFilter]
  );

  const handleSubmitMerit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomineeName.trim() || !desc.trim()) {
      onShowToast?.('กรุณากรอกชื่อผู้ทำความดีและรายละเอียด', 'error');
      return;
    }
    const item: MeritRecord = {
      id: `MR-${Date.now()}`,
      nomineeName: nomineeName.trim(),
      group,
      departmentOrMajor: dept.trim() || '-',
      category,
      description: desc.trim(),
      points: Math.max(5, Number(points) || 20),
      approved: false,
      date: new Date().toISOString().slice(0, 10),
    };
    setMerits((prev) => [item, ...prev]);
    setNomineeName('');
    setDept('');
    setDesc('');
    onShowToast?.(`เสนอชื่อความดีของ ${item.nomineeName} เรียบร้อยแล้ว`, 'success');
  };

  const handleApproveMerit = (id: string) => {
    setMerits((prev) => prev.map((m) => (m.id === id ? { ...m, approved: true } : m)));
    onShowToast?.('อนุมัติรับรองความดีและเพิ่มแต้มเข้าทำเนียบคนดีศรีตากสินระยองแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-pink-900 via-rose-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <HeartHandshake className="w-6 h-6 text-pink-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบันทึกคุณงามความดีและเชิดชูเกียรติทั้งองค์กร
              </h1>
              <p className="text-sm text-pink-100/90 mt-1">
                นักเรียน/นักศึกษา • ครู • บุคลากร | ทำเนียบคนดีศรีตากสินระยอง (Wall of Honor) &amp; เกียรติบัตร A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Wall of Honor */}
      <div className="print:hidden bg-white rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50/60 to-white p-5 shadow-sm space-y-3">
        <h2 className="font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-600" />
          ทำเนียบคนดีศรีตากสินระยอง (Wall of Honor)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {wallOfHonor.map((w, idx) => (
            <div
              key={w.name}
              className="rounded-xl border border-amber-200 bg-white p-4 flex items-center justify-between gap-3"
            >
              <div>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                  #{idx + 1} • {w.group}
                </span>
                <div className="font-bold text-slate-900 mt-1">{w.name}</div>
                <div className="text-xs text-slate-500">{w.dept}</div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-rose-700">{w.totalPoints}</div>
                <div className="text-[11px] text-slate-500">แต้มความดี</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmitMerit}
          className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
            <Plus className="w-4 h-4 text-rose-600" />
            เสนอชื่อ / บันทึกคุณงามความดี
          </h3>
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value as MeritGroup)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="นักเรียน/นักศึกษา">นักเรียน/นักศึกษา</option>
            <option value="ครู">ครู</option>
            <option value="บุคลากร/เจ้าหน้าที่">บุคลากร/เจ้าหน้าที่</option>
          </select>
          <input
            type="text"
            value={nomineeName}
            onChange={(e) => setNomineeName(e.target.value)}
            placeholder="ชื่อ-นามสกุลผู้ทำความดี"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <input
            type="text"
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            placeholder="สาขาวิชา / กลุ่มงาน"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MeritCategory)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="ความซื่อสัตย์">ความซื่อสัตย์</option>
              <option value="จิตอาสา">จิตอาสา</option>
              <option value="ช่วยเหลือสังคม">ช่วยเหลือสังคม</option>
            </select>
            <input
              type="number"
              min={5}
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              placeholder="แต้มความดี"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <textarea
            rows={3}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="รายละเอียดความดีที่กระทำ..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
          >
            บันทึกเสนอชื่อความดี
          </button>
        </form>

        <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900">รายการบันทึกคุณงามความดี ({filteredMerits.length})</h3>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value as 'ALL' | MeritGroup)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="ALL">ทุกกลุ่ม</option>
              <option value="นักเรียน/นักศึกษา">นักเรียน/นักศึกษา</option>
              <option value="ครู">ครู</option>
              <option value="บุคลากร/เจ้าหน้าที่">บุคลากร/เจ้าหน้าที่</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredMerits.map((m) => (
              <div
                key={m.id}
                className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                      {m.category} (+{m.points} แต้ม)
                    </span>
                    <span className="text-xs text-slate-500">{m.group} • {m.date}</span>
                  </div>
                  <div className="font-bold text-slate-900">
                    {m.nomineeName} <span className="text-xs font-normal text-slate-500">({m.departmentOrMajor})</span>
                  </div>
                  <div className="text-xs text-slate-700">{m.description}</div>
                </div>
                <div className="flex gap-2 shrink-0">
                  {!m.approved ? (
                    <button
                      type="button"
                      onClick={() => handleApproveMerit(m.id)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> อนุมัติรับรอง
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPrintMeritCert(m)}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> เกียรติบัตร A4
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* PRINT A4 CERTIFICATE */}
      {printMeritCert && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">เกียรติบัตรเชิดชูเกียรติ "คนดีศรีตากสินระยอง" (A4)</h3>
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
                  onClick={() => setPrintMeritCert(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="border-8 border-double border-rose-800 p-10 text-center space-y-5 text-slate-900 bg-white">
              <img
                src={COLLEGE_LOGO_SRC}
                alt="TRCT Logo"
                onError={handleCollegeLogoError}
                className="w-20 h-20 object-contain mx-auto"
              />
              <h2 className="text-2xl font-bold text-rose-900">
                เกียรติบัตรเชิดชูเกียรติ "คนดีศรีตากสินระยอง"
              </h2>
              <p className="text-sm font-semibold">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</p>
              <p className="text-sm">ขอมอบเกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า</p>
              <div className="text-2xl font-bold text-slate-900">{printMeritCert.nomineeName}</div>
              <p className="text-xs text-slate-600">
                {printMeritCert.group} • {printMeritCert.departmentOrMajor}
              </p>
              <p className="text-sm px-6">
                เป็นผู้มีคุณธรรม จริยธรรม ด้าน <span className="font-bold">{printMeritCert.category}</span>{' '}
                ({printMeritCert.description})
              </p>
              <div className="pt-10 text-sm">
                <div className="border-b border-dotted border-slate-600 w-56 mx-auto mb-1 h-8" />
                <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
