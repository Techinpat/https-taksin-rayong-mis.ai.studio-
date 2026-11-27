import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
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

interface QualityAssuranceModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type QaTab = 'indicators' | 'sar_report';

interface QaIndicator {
  id: string;
  standardGroup: string;
  code: string;
  title: string;
  score: number; // 1-5
  evidenceFile: string;
  strengths: string;
  improvements: string;
}

const STORAGE_QA_IQA = 'trct_qa_iqa_eqa_v1';

const INITIAL_INDICATORS: QaIndicator[] = [
  {
    id: 'IQA-1.1',
    standardGroup: 'มาตรฐานที่ 1 คุณลักษณะของผู้สำเร็จการศึกษาอาชีวศึกษา (IQA/สมศ.)',
    code: '1.1',
    title: 'ผู้เรียนมีสมรรถนะวิชาชีพและผ่านการประเมินมาตรฐานวิชาชีพ/มาตรฐานฝีมือแรงงาน',
    score: 4.6,
    evidenceFile: 'รายงานผลสอบมาตรฐานวิชาชีพ_2569.pdf',
    strengths: 'ผู้เรียนร้อยละ 92 ผ่านการประเมินมาตรฐานวิชาชีพและมีสมรรถนะตรงความต้องการสถานประกอบการ',
    improvements: 'ขยายผลให้ผู้เรียนทุกระดับชั้นสอบผ่านมาตรฐานฝีมือแรงงานและ TPQI เพิ่มขึ้น',
  },
  {
    id: 'IQA-2.1',
    standardGroup: 'มาตรฐานที่ 2 การจัดการอาชีวศึกษา (IQA/สมศ.)',
    code: '2.1',
    title: 'การจัดการเรียนการสอนฐานสมรรถนะและการเรียนรู้เชิงรุก (Active Learning / DVE)',
    score: 4.5,
    evidenceFile: 'แผนการสอนฐานสมรรถนะ_MOU_DVE.pdf',
    strengths: 'มีความร่วมมือทวิภาคีกับสถานประกอบการในนิคมอุตสาหกรรมระยองอย่างเข้มแข็ง',
    improvements: 'พัฒนาสื่อดิจิทัลและระบบติดตามการฝึกงานออนไลน์ให้ครอบคลุมทุกสาขา',
  },
  {
    id: 'IQA-3.1',
    standardGroup: 'มาตรฐานที่ 3 การสร้างสังคมแห่งการเรียนรู้ (IQA/สมศ.)',
    code: '3.1',
    title: 'การบริการวิชาชีพ นวัตกรรม สิ่งประดิษฐ์ และงานวิจัยสู่ชุมชน',
    score: 4.7,
    evidenceFile: 'สรุปผลงานสิ่งประดิษฐ์_FixIt_2569.pdf',
    strengths: 'มีผลงานสิ่งประดิษฐ์คนรุ่นใหม่ได้รับรางวัลระดับชาติและจดอนุสิทธิบัตรอย่างต่อเนื่อง',
    improvements: 'ต่อยอดผลงานวิจัยสู่การใช้ประโยชน์เชิงพาณิชย์ผ่านศูนย์บ่มเพาะฯ',
  },
];

export const QualityAssuranceModule: React.FC<QualityAssuranceModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<QaTab>('indicators');
  const [indicators, setIndicators] = useState<QaIndicator[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_QA_IQA);
      return saved ? JSON.parse(saved) : INITIAL_INDICATORS;
    } catch {
      return INITIAL_INDICATORS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_QA_IQA, JSON.stringify(indicators));
    } catch {
      // ignore
    }
  }, [indicators]);

  const avgScore = useMemo(() => {
    if (indicators.length === 0) return 0;
    return indicators.reduce((s, i) => s + i.score, 0) / indicators.length;
  }, [indicators]);

  const handleUpdateField = (
    id: string,
    field: keyof QaIndicator,
    value: string | number
  ) => {
    setIndicators((prev) =>
      prev.map((ind) => (ind.id === id ? { ...ind, [field]: value } : ind))
    );
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6 text-sky-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบประกันคุณภาพการศึกษา (IQA / EQA สมศ. 3 มาตรฐานอาชีวศึกษา)
              </h1>
              <p className="text-sm text-sky-100/90 mt-1">
                อัปโหลดหลักฐานร่องรอยรายตัวบ่งชี้ • ประเมินจุดเด่น-จุดควรพัฒนา • เล่มรายงาน SAR (A4) | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('indicators')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeTab === 'indicators'
                  ? 'bg-white text-blue-900'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              ตัวบ่งชี้ &amp; หลักฐาน
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sar_report')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'sar_report'
                  ? 'bg-white text-blue-900'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BookOpen className="w-4 h-4" /> เล่มรายงาน SAR (A4)
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'indicators' && (
        <div className="print:hidden space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
            <div className="text-sm font-bold text-slate-900">
              คะแนนประเมินเฉลี่ยรวม 3 มาตรฐาน (IQA/สมศ.):{' '}
              <span className="text-blue-700 text-lg">{avgScore.toFixed(2)} / 5.00 (ดีเยี่ยม)</span>
            </div>
          </div>

          {indicators.map((ind) => (
            <div
              key={ind.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-blue-700">{ind.standardGroup}</div>
                  <h3 className="font-bold text-slate-900">
                    ตัวบ่งชี้ {ind.code}: {ind.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-slate-600">คะแนน (1-5):</span>
                  <input
                    type="number"
                    step="0.1"
                    min={1}
                    max={5}
                    value={ind.score}
                    onChange={(e) =>
                      handleUpdateField(ind.id, 'score', Math.min(5, Math.max(1, Number(e.target.value))))
                    }
                    className="w-20 px-2 py-1 rounded-lg border border-slate-300 text-center font-bold text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-emerald-700 mb-1">จุดเด่น</label>
                  <textarea
                    rows={2}
                    value={ind.strengths}
                    onChange={(e) => handleUpdateField(ind.id, 'strengths', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-amber-700 mb-1">จุดควรพัฒนา</label>
                  <textarea
                    rows={2}
                    value={ind.improvements}
                    onChange={(e) => handleUpdateField(ind.id, 'improvements', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                  <FileCheck2 className="w-4 h-4" />
                  หลักฐานร่องรอย: {ind.evidenceFile || 'ยังไม่ได้แนบไฟล์'}
                </div>
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100">
                  <Upload className="w-3.5 h-3.5" /> อัปโหลดหลักฐาน
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]?.name;
                      if (f) {
                        handleUpdateField(ind.id, 'evidenceFile', f);
                        onShowToast?.(`อัปโหลดหลักฐาน ${f} เรียบร้อยแล้ว`, 'success');
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'sar_report' && (
        <div className="space-y-4">
          <div className="print:hidden flex justify-between items-center bg-white rounded-2xl border p-4">
            <span className="font-bold text-slate-900">รายงานการประเมินตนเอง (SAR) ขนาด A4</span>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> พิมพ์เล่ม SAR (A4)
            </button>
          </div>
          <div className="bg-white border border-slate-300 p-8 max-w-[210mm] mx-auto space-y-5 text-slate-900 print:border-0 print:p-0">
            <div className="text-center border-b-2 border-slate-800 pb-4 space-y-2">
              <img
                src={COLLEGE_LOGO_SRC}
                alt="TRCT Logo"
                onError={handleCollegeLogoError}
                className="w-16 h-16 object-contain mx-auto"
              />
              <h2 className="text-xl font-bold">
                รายงานการประเมินตนเองของสถานศึกษา (SAR) ประจำปีการศึกษา 2569
              </h2>
              <p className="text-sm">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง | คะแนนเฉลี่ยรวม {avgScore.toFixed(2)} / 5.00
              </p>
            </div>
            <table className="w-full border-collapse border border-slate-800 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 p-2">ตัวบ่งชี้</th>
                  <th className="border border-slate-800 p-2 text-left">จุดเด่น / จุดควรพัฒนา</th>
                  <th className="border border-slate-800 p-2 text-center w-20">คะแนน</th>
                </tr>
              </thead>
              <tbody>
                {indicators.map((ind) => (
                  <tr key={ind.id}>
                    <td className="border border-slate-800 p-2 font-bold">
                      {ind.code} {ind.title}
                    </td>
                    <td className="border border-slate-800 p-2 space-y-1">
                      <div><span className="font-bold">จุดเด่น:</span> {ind.strengths}</div>
                      <div><span className="font-bold">จุดควรพัฒนา:</span> {ind.improvements}</div>
                      <div className="text-slate-600">หลักฐาน: {ind.evidenceFile}</div>
                    </td>
                    <td className="border border-slate-800 p-2 text-center font-bold">
                      {ind.score.toFixed(1)}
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
