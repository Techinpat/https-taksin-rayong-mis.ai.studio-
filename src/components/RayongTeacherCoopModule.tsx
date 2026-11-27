import React, { useState, useEffect } from 'react';
import {
  Landmark,
  Printer,
  Plus,
  X,
  Calculator,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface RayongTeacherCoopModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface CoopApplication {
  id: string;
  memberNo: string;
  fullName: string;
  citizenId: string;
  position: string;
  salary: number;
  monthlyShareBaht: number; // multiples of 10 baht
  shareUnits: number;
  beneficiary: string;
  createdAt: string;
}

const STORAGE_COOP = 'trct_rayong_teacher_coop_v1';

const INITIAL_APPS: CoopApplication[] = [
  {
    id: 'COOP-01',
    memberNo: 'G2-69-001',
    fullName: 'ว่าที่ ร.ต. ธีรภัทร พงษ์พิพัฒน์',
    citizenId: '1219800112233',
    position: 'ครูผู้ช่วย (ข้าราชการ อบจ. กลุ่ม 2)',
    salary: 21500,
    monthlyShareBaht: 1500,
    shareUnits: 150,
    beneficiary: 'นางสาวกัญญา พงษ์พิพัฒน์ (มารดา)',
    createdAt: '2026-02-10',
  },
];

export const RayongTeacherCoopModule: React.FC<RayongTeacherCoopModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [apps, setApps] = useState<CoopApplication[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_COOP);
      return saved ? JSON.parse(saved) : INITIAL_APPS;
    } catch {
      return INITIAL_APPS;
    }
  });

  const [fullName, setFullName] = useState('');
  const [citizenId, setCitizenId] = useState('');
  const [position, setPosition] = useState('ครูผู้ช่วย (สังกัด อบจ.ระยอง)');
  const [salary, setSalary] = useState('20000');
  const [sharePct, setSharePct] = useState('5');
  const [beneficiary, setBeneficiary] = useState('');

  const [printApp, setPrintApp] = useState<{
    app: CoopApplication;
    mode: 'APPLICATION' | 'SALARY_DEDUCT';
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COOP, JSON.stringify(apps));
    } catch {
      // ignore
    }
  }, [apps]);

  const calculatedShareBaht = Math.max(
    100,
    Math.round(((Number(salary) || 0) * (Number(sharePct) || 5)) / 100 / 100) * 100
  );
  const calculatedShareUnits = Math.floor(calculatedShareBaht / 10);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !citizenId.trim()) {
      onShowToast?.('กรุณากรอกชื่อ-สกุล และเลขบัตรประชาชน', 'error');
      return;
    }
    const item: CoopApplication = {
      id: `COOP-${Date.now()}`,
      memberNo: `G2-69-${String(apps.length + 1).padStart(3, '0')}`,
      fullName: fullName.trim(),
      citizenId: citizenId.trim(),
      position: position.trim(),
      salary: Number(salary) || 15000,
      monthlyShareBaht: calculatedShareBaht,
      shareUnits: calculatedShareUnits,
      beneficiary: beneficiary.trim() || '-',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setApps((prev) => [item, ...prev]);
    setFullName('');
    setCitizenId('');
    setBeneficiary('');
    onShowToast?.(`บันทึกใบสมัครสมาชิกสหกรณ์ฯ กลุ่ม 2 ของ ${item.fullName} เรียบร้อยแล้ว`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Landmark className="w-6 h-6 text-emerald-200" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
              ระบบรับสมัครสมาชิกสหกรณ์ออมทรัพย์ครูระยอง กลุ่ม 2
            </h1>
            <p className="text-sm text-emerald-100/90 mt-1">
              คำนวณค่าหุ้นรายเดือน • พิมพ์ใบสมัครสมาชิก &amp; หนังสือรับรองเงินเดือน/ยินยอมหักเงิน ณ ที่จ่าย (A4) | ผู้ปฏิบัติงาน: {currentUser.full_name}
            </p>
          </div>
        </div>
      </div>

      <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" />
            ยื่นสมัครสมาชิกสหกรณ์ออมทรัพย์ครูระยอง (กลุ่ม 2)
          </h3>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="ชื่อ-นามสกุลผู้สมัคร"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              maxLength={13}
              value={citizenId}
              onChange={(e) => setCitizenId(e.target.value)}
              placeholder="เลขบัตรประชาชน"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder="ตำแหน่ง"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">เงินเดือนปัจจุบัน (บาท)</label>
              <input
                type="number"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สัดส่วนส่งค่าหุ้น (%)</label>
              <input
                type="number"
                min={3}
                max={25}
                value={sharePct}
                onChange={(e) => setSharePct(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-900 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-emerald-600" />
              ค่าหุ้นรายเดือนที่คำนวณได้:
            </span>
            <span className="font-bold text-emerald-800 text-sm">
              {calculatedShareBaht.toLocaleString()} บาท/เดือน ({calculatedShareUnits} หุ้น)
            </span>
          </div>

          <input
            type="text"
            value={beneficiary}
            onChange={(e) => setBeneficiary(e.target.value)}
            placeholder="ผู้รับผลประโยชน์ (ระบุชื่อและความสัมพันธ์)"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
          >
            บันทึกใบสมัครสมาชิกสหกรณ์ฯ
          </button>
        </form>

        <div className="xl:col-span-7 space-y-3">
          {apps.map((a) => (
            <div
              key={a.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <div className="text-xs font-bold text-emerald-700">{a.memberNo} • สมัครวันที่ {a.createdAt}</div>
                <div className="font-bold text-slate-900">{a.fullName}</div>
                <div className="text-xs text-slate-600">
                  {a.position} • เงินเดือน {a.salary.toLocaleString()} ฿
                </div>
                <div className="text-xs text-emerald-700 font-semibold mt-0.5">
                  ส่งค่าหุ้นรายเดือน {a.monthlyShareBaht.toLocaleString()} บาท ({a.shareUnits} หุ้น)
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPrintApp({ app: a, mode: 'APPLICATION' })}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" /> ใบสมัคร A4
                </button>
                <button
                  type="button"
                  onClick={() => setPrintApp({ app: a, mode: 'SALARY_DEDUCT' })}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" /> รับรองเงินเดือน/หัก ณ ที่จ่าย A4
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PRINT A4 */}
      {printApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                {printApp.mode === 'APPLICATION'
                  ? 'ใบสมัครสมาชิกสหกรณ์ออมทรัพย์ครูระยอง กลุ่ม 2 (A4)'
                  : 'หนังสือรับรองเงินเดือนและยินยอมให้หักเงิน ณ ที่จ่าย (A4)'}
              </h3>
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
                  onClick={() => setPrintApp(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-slate-900 text-sm leading-relaxed border border-slate-300 print:border-0">
              <div className="text-center border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-14 h-14 object-contain mx-auto mb-2"
                />
                <h2 className="text-lg font-bold">
                  {printApp.mode === 'APPLICATION'
                    ? 'ใบสมัครสมาชิกสหกรณ์ออมทรัพย์ครูระยอง จำกัด (กลุ่ม 2)'
                    : 'หนังสือรับรองเงินเดือนและหนังสือยินยอมให้หักเงิน ณ ที่จ่าย'}
                </h2>
                <p className="text-xs text-slate-600">
                  หน่วยสังกัด: วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (อบจ.ระยอง)
                </p>
              </div>

              <p className="indent-8">
                ข้าพเจ้า <span className="font-bold">{printApp.app.fullName}</span> เลขประจำตัวประชาชน{' '}
                {printApp.app.citizenId} ตำแหน่ง {printApp.app.position} สังกัดวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                ได้รับอัตราเงินเดือนปัจจุบันจำนวน{' '}
                <span className="font-bold">{printApp.app.salary.toLocaleString()} บาท</span>
              </p>

              {printApp.mode === 'APPLICATION' ? (
                <p className="indent-8">
                  มีความประสงค์ขอสมัครเข้าเป็นสมาชิกสหกรณ์ออมทรัพย์ครูระยอง จำกัด (กลุ่ม 2)
                  โดยยินยอมส่งค่าหุ้นรายเดือนเป็นจำนวนเงิน{' '}
                  <span className="font-bold">
                    {printApp.app.monthlyShareBaht.toLocaleString()} บาท/เดือน ({printApp.app.shareUnits} หุ้น)
                  </span>{' '}
                  และระบุผู้รับผลประโยชน์คือ {printApp.app.beneficiary}
                </p>
              ) : (
                <p className="indent-8">
                  ขอรับรองว่าบุคคลดังกล่าวเป็นบุคลากรในสังกัดจริง และข้าพเจ้ายินยอมให้เจ้าหน้าที่การเงินหักเงินเดือน ณ ที่จ่าย
                  เพื่อนำส่งค่าหุ้นรายเดือนให้สหกรณ์ออมทรัพย์ครูระยอง จำกัด เป็นจำนวน{' '}
                  <span className="font-bold">{printApp.app.monthlyShareBaht.toLocaleString()} บาท/เดือน</span>{' '}
                  ทุกเดือนจนกว่าจะมีการเปลี่ยนแปลง
                </p>
              )}

              <div className="grid grid-cols-2 gap-8 pt-12 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({printApp.app.fullName})</div>
                  <div className="text-slate-600">ผู้สมัคร / ผู้ให้ความยินยอม</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                  <div className="text-slate-600">ผู้รับรอง</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
