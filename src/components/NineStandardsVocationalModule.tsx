import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  Upload,
  Printer,
  FileCheck2,
  BookOpen,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface NineStandardsVocationalModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface NineStandardItem {
  id: number;
  title: string;
  score: number;
  evidenceFile: string;
  strength: string;
  improvement: string;
}

const STORAGE_NINE_STD = 'trct_nine_standards_voc_v1';

const INITIAL_NINE_STANDARDS: NineStandardItem[] = [
  { id: 1, title: 'มาตรฐานที่ 1 ด้านผู้เรียนและการพัฒนานักเรียน นักศึกษา', score: 4.6, evidenceFile: 'หลักฐาน_มฐ1.pdf', strength: 'ผู้เรียนมีคุณธรรมและทักษะวิชาชีพสูง', improvement: 'เพิ่มการติดตามศิษย์เก่า' },
  { id: 2, title: 'มาตรฐานที่ 2 ด้านหลักสูตรและการจัดการเรียนการสอน', score: 4.5, evidenceFile: 'หลักฐาน_มฐ2.pdf', strength: 'หลักสูตรทันสมัยสอดคล้อง EEC', improvement: 'เพิ่มรายวิชา AI และดิจิทัล' },
  { id: 3, title: 'มาตรฐานที่ 3 ด้านครูและบุคลากรทางการศึกษา', score: 4.7, evidenceFile: 'หลักฐาน_มฐ3.pdf', strength: 'ครูมีวุฒิตรงสาขาและผ่านการอบรมสมรรถนะ', improvement: 'ส่งเสริมผลงานวิชาการ/วิจัย' },
  { id: 4, title: 'มาตรฐานที่ 4 ด้านการบริหารจัดการสถานศึกษา', score: 4.8, evidenceFile: 'หลักฐาน_มฐ4.pdf', strength: 'บริหารด้วยระบบ MIS ดิจิทัลครบวงจร', improvement: 'เชื่อมโยงข้อมูลอัตโนมัติทุกฝ่าย' },
  { id: 5, title: 'มาตรฐานที่ 5 ด้านอาคารสถานที่ สภาพแวดล้อม และแหล่งเรียนรู้', score: 4.5, evidenceFile: 'หลักฐาน_มฐ5.pdf', strength: 'ห้องปฏิบัติการทันสมัยและปลอดภัย', improvement: 'ขยายพื้นที่ Co-working Space' },
  { id: 6, title: 'มาตรฐานที่ 6 ด้านความสัมพันธ์กับชุมชนและสถานประกอบการ', score: 4.8, evidenceFile: 'หลักฐาน_มฐ6.pdf', strength: 'เครือข่าย MOU และทวิภาคีเข้มแข็ง', improvement: 'เพิ่มเครือข่ายต่างประเทศ' },
  { id: 7, title: 'มาตรฐานที่ 7 ด้านการประกันคุณภาพภายในสถานศึกษา', score: 4.6, evidenceFile: 'หลักฐาน_มฐ7.pdf', strength: 'มีวงจร PDCA ต่อเนื่องทุกปี', improvement: 'จัดเก็บหลักฐานดิจิทัลแบบ Real-time' },
  { id: 8, title: 'มาตรฐานที่ 8 ด้านการวิจัย พัฒนานวัตกรรม และสิ่งประดิษฐ์', score: 4.7, evidenceFile: 'หลักฐาน_มฐ8.pdf', strength: 'ได้รับรางวัลระดับชาติและจดสิทธิบัตร', improvement: 'ขยายผลสู่เชิงพาณิชย์' },
  { id: 9, title: 'มาตรฐานที่ 9 ด้านการเงิน งบประมาณ และพัสดุ', score: 4.6, evidenceFile: 'หลักฐาน_มฐ9.pdf', strength: 'โปร่งใส ตรวจสอบได้ตามระเบียบ อบจ.', improvement: 'เพิ่มระบบรายงานพัสดุแบบเรียลไทม์' },
];

export const NineStandardsVocationalModule: React.FC<NineStandardsVocationalModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<'manage' | 'sar_a4'>('manage');
  const [standards, setStandards] = useState<NineStandardItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_NINE_STD);
      return saved ? JSON.parse(saved) : INITIAL_NINE_STANDARDS;
    } catch {
      return INITIAL_NINE_STANDARDS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NINE_STD, JSON.stringify(standards));
    } catch {
      // ignore
    }
  }, [standards]);

  const avgScore = useMemo(
    () => standards.reduce((s, item) => s + item.score, 0) / Math.max(1, standards.length),
    [standards]
  );

  const handleUpdate = (id: number, field: keyof NineStandardItem, val: string | number) => {
    setStandards((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: val } : s))
    );
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden bg-gradient-to-r from-indigo-900 via-blue-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Layers className="w-6 h-6 text-blue-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการ 9 มาตรฐานสถานศึกษาอาชีวศึกษา
              </h1>
              <p className="text-sm text-blue-100/90 mt-1">
                ครบทั้ง 9 ด้าน • อัปโหลดหลักฐานร่องรอย • ประเมินจุดเด่น-จุดควรพัฒนา • เล่ม SAR (A4) | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeTab === 'manage'
                  ? 'bg-white text-indigo-900'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              ประเมินทั้ง 9 มาตรฐาน
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sar_a4')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'sar_a4'
                  ? 'bg-white text-indigo-900'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BookOpen className="w-4 h-4" /> เล่มรายงาน SAR (A4)
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'manage' && (
        <div className="print:hidden space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 font-bold text-slate-900 text-sm">
            คะแนนเฉลี่ยรวม 9 มาตรฐานสถานศึกษาอาชีวศึกษา:{' '}
            <span className="text-indigo-700 text-lg">{avgScore.toFixed(2)} / 5.00</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {standards.map((st) => (
              <div
                key={st.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-slate-900 text-sm">{st.title}</h3>
                  <input
                    type="number"
                    step="0.1"
                    min={1}
                    max={5}
                    value={st.score}
                    onChange={(e) =>
                      handleUpdate(st.id, 'score', Math.min(5, Math.max(1, Number(e.target.value))))
                    }
                    className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-center font-bold text-xs shrink-0"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block font-semibold text-emerald-700 mb-1">จุดเด่น</label>
                    <input
                      type="text"
                      value={st.strength}
                      onChange={(e) => handleUpdate(st.id, 'strength', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-amber-700 mb-1">จุดควรพัฒนา</label>
                    <input
                      type="text"
                      value={st.improvement}
                      onChange={(e) => handleUpdate(st.id, 'improvement', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <FileCheck2 className="w-3.5 h-3.5" /> {st.evidenceFile}
                  </span>
                  <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold">
                    <Upload className="w-3 h-3 inline mr-1" /> แนบหลักฐาน
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0]?.name;
                        if (f) {
                          handleUpdate(st.id, 'evidenceFile', f);
                          onShowToast?.(`อัปโหลดหลักฐานมาตรฐานที่ ${st.id} แล้ว`, 'success');
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'sar_a4' && (
        <div className="space-y-4">
          <div className="print:hidden flex justify-between items-center bg-white rounded-2xl border p-4">
            <span className="font-bold text-slate-900">รายงาน SAR 9 มาตรฐานอาชีวศึกษา (ขนาด A4)</span>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> พิมพ์เล่ม SAR (A4)
            </button>
          </div>
          <div className="bg-white border border-slate-300 p-8 max-w-[210mm] mx-auto space-y-4 text-slate-900 print:border-0 print:p-0">
            <div className="text-center border-b-2 border-slate-800 pb-3">
              <img
                src={COLLEGE_LOGO_SRC}
                alt="TRCT Logo"
                onError={handleCollegeLogoError}
                className="w-14 h-14 object-contain mx-auto mb-2"
              />
              <h2 className="text-lg font-bold">
                รายงานการประเมินตนเอง 9 มาตรฐานสถานศึกษาอาชีวศึกษา (SAR)
              </h2>
              <p className="text-xs">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • คะแนนเฉลี่ยรวม {avgScore.toFixed(2)} / 5.00
              </p>
            </div>
            <table className="w-full border-collapse border border-slate-800 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 p-2 text-left">มาตรฐานทั้ง 9 ด้าน</th>
                  <th className="border border-slate-800 p-2 text-left">จุดเด่น / จุดควรพัฒนา</th>
                  <th className="border border-slate-800 p-2 text-center w-16">คะแนน</th>
                </tr>
              </thead>
              <tbody>
                {standards.map((st) => (
                  <tr key={st.id}>
                    <td className="border border-slate-800 p-2 font-semibold">{st.title}</td>
                    <td className="border border-slate-800 p-2">
                      <div>+ {st.strength}</div>
                      <div className="text-slate-600">- {st.improvement}</div>
                    </td>
                    <td className="border border-slate-800 p-2 text-center font-bold">
                      {st.score.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
