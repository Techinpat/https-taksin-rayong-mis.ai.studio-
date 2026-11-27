import React, { useState, useEffect, useMemo } from 'react';
import {
  Flame,
  AlertTriangle,
  CheckCircle2,
  Printer,
  Plus,
  Droplets,
  X,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface FireSafetySystemModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type EquipmentType = 'ถังดับเพลิง ABC' | 'ถังดับเพลิง CO2' | 'หัวพ่นฝอย/สปริงเกอร์ (Water Mist)';

interface FireEquipment {
  id: string;
  assetCode: string;
  type: EquipmentType;
  locationZone: string;
  pinX: number; // % on floor map
  pinY: number; // % on floor map
  expiryDate: string;
  pressureOk: boolean;
  lastCheckedDate: string;
  inspector: string;
}

const STORAGE_FIRE_EQ = 'trct_fire_safety_eq_v1';

const INITIAL_EQUIPMENT: FireEquipment[] = [
  {
    id: 'FE-01',
    assetCode: 'FE-ABC-001',
    type: 'ถังดับเพลิง ABC',
    locationZone: 'อาคาร 1 โถงชั้น 1 หน้างานทะเบียน',
    pinX: 22,
    pinY: 35,
    expiryDate: '2027-06-30',
    pressureOk: true,
    lastCheckedDate: '2026-02-28',
    inspector: 'นายสมศักดิ์ วิริยะกุล',
  },
  {
    id: 'FE-02',
    assetCode: 'FE-CO2-004',
    type: 'ถังดับเพลิง CO2',
    locationZone: 'อาคาร 3 ห้อง Server & LAB-1',
    pinX: 68,
    pinY: 28,
    expiryDate: '2026-04-15',
    pressureOk: true,
    lastCheckedDate: '2026-02-28',
    inspector: 'นายกิตติพงษ์ สุวรรณ',
  },
  {
    id: 'FE-03',
    assetCode: 'WM-SPR-002',
    type: 'หัวพ่นฝอย/สปริงเกอร์ (Water Mist)',
    locationZone: 'โรงฝึกงานช่างยนต์และเชื่อมโลหะ',
    pinX: 45,
    pinY: 72,
    expiryDate: '2028-01-31',
    pressureOk: true,
    lastCheckedDate: '2026-02-28',
    inspector: 'นายประเสริฐ ชัยมงคล',
  },
];

export const FireSafetySystemModule: React.FC<FireSafetySystemModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [equipments, setEquipments] = useState<FireEquipment[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FIRE_EQ);
      return saved ? JSON.parse(saved) : INITIAL_EQUIPMENT;
    } catch {
      return INITIAL_EQUIPMENT;
    }
  });

  const [eqType, setEqType] = useState<EquipmentType>('ถังดับเพลิง ABC');
  const [locationZone, setLocationZone] = useState('');
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [pinX, setPinX] = useState('50');
  const [pinY, setPinY] = useState('50');
  const [showPrintReport, setShowPrintReport] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FIRE_EQ, JSON.stringify(equipments));
    } catch {
      // ignore
    }
  }, [equipments]);

  const expiringSoonCount = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + 90);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    return equipments.filter((e) => e.expiryDate <= cutoffStr).length;
  }, [equipments]);

  const handleAddEquipment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationZone.trim()) return;
    const prefix = eqType.includes('ABC') ? 'FE-ABC' : eqType.includes('CO2') ? 'FE-CO2' : 'WM-SPR';
    const item: FireEquipment = {
      id: `FE-${Date.now()}`,
      assetCode: `${prefix}-${String(equipments.length + 1).padStart(3, '0')}`,
      type: eqType,
      locationZone: locationZone.trim(),
      pinX: Math.min(92, Math.max(8, Number(pinX) || 50)),
      pinY: Math.min(90, Math.max(10, Number(pinY) || 50)),
      expiryDate,
      pressureOk: true,
      lastCheckedDate: new Date().toISOString().slice(0, 10),
      inspector: currentUser.full_name,
    };
    setEquipments((prev) => [item, ...prev]);
    setLocationZone('');
    onShowToast?.(`ปักหมุด ${item.assetCode} บนแผนผังเรียบร้อยแล้ว`, 'success');
  };

  const handleMonthlyCheck = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setEquipments((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, lastCheckedDate: today, inspector: currentUser.full_name, pressureOk: true }
          : e
      )
    );
    onShowToast?.('บันทึกผลการตรวจเช็กประจำเดือนเรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden bg-gradient-to-r from-red-900 via-orange-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Flame className="w-6 h-6 text-orange-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบแผนผังปักหมุดถังดับเพลิง (ABC, CO2) และหัวพ่นฝอย Water Mist
              </h1>
              <p className="text-sm text-orange-100/90 mt-1">
                ทะเบียนแจ้งเตือนวันหมดอายุ • ตรวจเช็กประจำเดือน • แบบบันทึกตรวจเช็กประจำเดือน (A4) | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPrintReport(true)}
            className="px-4 py-2 rounded-xl bg-white text-red-900 text-sm font-semibold flex items-center gap-2 shrink-0"
          >
            <Printer className="w-4 h-4" /> แบบบันทึกตรวจเช็กประจำเดือน A4
          </button>
        </div>
      </div>

      {expiringSoonCount > 0 && (
        <div className="print:hidden rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="text-xs font-semibold text-amber-900">
            แจ้งเตือน: มีอุปกรณ์ดับเพลิงจำนวน {expiringSoonCount} รายการ ที่ใกล้หมดอายุหรือถึงกำหนดตรวจเช็กสารเคมีภายใน 90 วัน
          </div>
        </div>
      )}

      <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Interactive Pin Map + Add Form */}
        <div className="xl:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-2">
            <div className="text-sm font-bold text-slate-900">แผนผังปักหมุดจุดติดตั้งอุปกรณ์ดับเพลิง</div>
            <div className="relative h-64 rounded-xl bg-slate-100 border-2 border-dashed border-slate-300 overflow-hidden">
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-2 gap-1 p-2 opacity-40 pointer-events-none">
                <div className="border border-slate-400 rounded flex items-center justify-center text-[10px]">อาคาร 1</div>
                <div className="border border-slate-400 rounded flex items-center justify-center text-[10px]">อาคาร 2</div>
                <div className="border border-slate-400 rounded flex items-center justify-center text-[10px]">อาคาร 3</div>
                <div className="col-span-3 border border-slate-400 rounded flex items-center justify-center text-[10px]">โรงฝึกงานช่างอุตสาหกรรม</div>
              </div>
              {equipments.map((eq) => (
                <div
                  key={eq.id}
                  title={`${eq.assetCode}: ${eq.locationZone}`}
                  style={{ left: `${eq.pinX}%`, top: `${eq.pinY}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded-full text-[10px] font-bold text-white shadow cursor-pointer flex items-center gap-1 ${
                    eq.type.includes('Water') ? 'bg-blue-600' : eq.type.includes('CO2') ? 'bg-slate-800' : 'bg-red-600'
                  }`}
                >
                  {eq.type.includes('Water') ? <Droplets className="w-3 h-3" /> : <Flame className="w-3 h-3" />}
                  {eq.assetCode}
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleAddEquipment}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
          >
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-red-600" /> ปักหมุดอุปกรณ์ดับเพลิงใหม่
            </h3>
            <select
              value={eqType}
              onChange={(e) => setEqType(e.target.value as EquipmentType)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="ถังดับเพลิง ABC">ถังดับเพลิง ABC</option>
              <option value="ถังดับเพลิง CO2">ถังดับเพลิง CO2</option>
              <option value="หัวพ่นฝอย/สปริงเกอร์ (Water Mist)">หัวพ่นฝอย/สปริงเกอร์ (Water Mist)</option>
            </select>
            <input
              type="text"
              value={locationZone}
              onChange={(e) => setLocationZone(e.target.value)}
              placeholder="ตำแหน่งที่ติดตั้ง (อาคาร/ชั้น/ห้อง)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="px-2 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="number"
                min={10}
                max={90}
                value={pinX}
                onChange={(e) => setPinX(e.target.value)}
                placeholder="X%"
                className="px-2 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="number"
                min={10}
                max={90}
                value={pinY}
                onChange={(e) => setPinY(e.target.value)}
                placeholder="Y%"
                className="px-2 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm"
            >
              ปักหมุดและลงทะเบียน
            </button>
          </form>
        </div>

        {/* Registry Table */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h3 className="font-bold text-slate-900">
            ทะเบียนอุปกรณ์ดับเพลิงและระบบ Water Mist ({equipments.length} จุด)
          </h3>
          <div className="space-y-3">
            {equipments.map((eq) => (
              <div
                key={eq.id}
                className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-red-100 text-red-800">
                      {eq.assetCode}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">{eq.type}</span>
                  </div>
                  <div className="font-bold text-slate-900 text-sm mt-1">{eq.locationZone}</div>
                  <div className="text-xs text-slate-500">
                    วันหมดอายุ: {eq.expiryDate} • ตรวจล่าสุด: {eq.lastCheckedDate} ({eq.inspector})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleMonthlyCheck(eq.id)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> ตรวจเช็กเดือนนี้
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* PRINT A4 MONTHLY CHECKLIST */}
      {showPrintReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">แบบบันทึกการตรวจเช็กอุปกรณ์ดับเพลิงประจำเดือน (A4)</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold flex items-center gap-1.5"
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
            <div className="p-6 space-y-4 text-slate-900">
              <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-14 h-14 object-contain"
                />
                <div>
                  <h2 className="text-lg font-bold">
                    แบบบันทึกการตรวจเช็กถังดับเพลิงและระบบ Water Mist ประจำเดือน
                  </h2>
                  <p className="text-xs text-slate-600">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</p>
                </div>
              </div>
              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2">รหัสอุปกรณ์</th>
                    <th className="border border-slate-800 p-2">ประเภท</th>
                    <th className="border border-slate-800 p-2">จุดติดตั้ง</th>
                    <th className="border border-slate-800 p-2">วันหมดอายุ</th>
                    <th className="border border-slate-800 p-2">ตรวจล่าสุด</th>
                    <th className="border border-slate-800 p-2">ผู้ตรวจ</th>
                  </tr>
                </thead>
                <tbody>
                  {equipments.map((eq) => (
                    <tr key={eq.id}>
                      <td className="border border-slate-800 p-2 text-center font-bold">{eq.assetCode}</td>
                      <td className="border border-slate-800 p-2">{eq.type}</td>
                      <td className="border border-slate-800 p-2">{eq.locationZone}</td>
                      <td className="border border-slate-800 p-2 text-center">{eq.expiryDate}</td>
                      <td className="border border-slate-800 p-2 text-center">{eq.lastCheckedDate}</td>
                      <td className="border border-slate-800 p-2">{eq.inspector}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
