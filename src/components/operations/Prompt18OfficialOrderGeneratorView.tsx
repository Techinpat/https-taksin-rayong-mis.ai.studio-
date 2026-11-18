/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 18: Official Order & Announcement Generator (.docx Export)
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  RefreshCw,
  Sparkles,
  Move,
  Printer
} from 'lucide-react';
import { OfficialOrderDocument } from '../../types/phase3ExtendedSchema';
import { Department, SystemModule, User } from '../../types/schema';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  GARUDA_EMBLEM_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  SUPABASE_GARUDA_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError,
  handleGarudaLogoError
} from '../../constants/brandingAssets.ts';

interface Prompt18OfficialOrderGeneratorViewProps {
  currentUser: User;
  departments: Department[];
  modules: SystemModule[];
  onShowToast: (msg: string) => void;
  onNavigateToCanvas?: () => void;
}

export const Prompt18OfficialOrderGeneratorView: React.FC<Prompt18OfficialOrderGeneratorViewProps> = ({
  currentUser,
  departments,
  onShowToast,
  onNavigateToCanvas
}) => {
  const [docType, setDocType] = useState<
    'APPOINTMENT_ORDER' | 'DUTY_ASSIGNMENT_ORDER' | 'COLLEGE_ANNOUNCEMENT' | 'OFFICIAL_MEMO'
  >('DUTY_ASSIGNMENT_ORDER');
  const [selectedDeptScope, setSelectedDeptScope] = useState<string>('ALL');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Live order document state
  const [orderDoc, setOrderDoc] = useState<OfficialOrderDocument | null>(null);

  // Editable text states
  const [customTitle, setCustomTitle] = useState('');
  const [customLegalRef, setCustomLegalRef] = useState('');
  const [customPreamble, setCustomPreamble] = useState('');
  const [customSignerName, setCustomSignerName] = useState('นายสมเกียรติ สว่างอารมณ์');
  const [customSignerPosition, setCustomSignerPosition] = useState('ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง');
  const [customEffectiveDate, setCustomEffectiveDate] = useState('สั่ง ณ วันที่ ๑๕ พฤศจิกายน พ.ศ. ๒๕๖๗');

  // Check RBAC Scope
  const isDeptAdmin = currentUser.role_code === 'DEPARTMENT_ADMIN';

  const fetchLiveSyncedOrder = useCallback(async () => {
    setLoading(true);
    try {
      const scopeParam = isDeptAdmin && currentUser.department_id ? currentUser.department_id : selectedDeptScope === 'ALL' ? '' : selectedDeptScope;
      const syncType = docType === 'OFFICIAL_MEMO' ? 'DUTY_ASSIGNMENT_ORDER' : docType;
      const res = await fetch(`/api/official-orders/live-sync?type=${syncType}${scopeParam ? `&department_id=${scopeParam}` : ''}`);
      const json = await res.json();
      if (json.success && json.data) {
        const d: OfficialOrderDocument = json.data;
        setOrderDoc(d);
        setCustomTitle(
          docType === 'OFFICIAL_MEMO'
            ? 'บันทึกข้อความ — เรื่อง ขออนุมัติมอบหมายงานและแนวทางปฏิบัติราชการตามโครงสร้างกลุ่มงาน'
            : d.title
        );
        setCustomLegalRef(d.legal_reference);
        setCustomPreamble(d.preamble_text);
        setCustomSignerName(d.signer_name);
        setCustomSignerPosition(d.signer_position);
        setCustomEffectiveDate(d.effective_date_th);
      }
    } catch (err) {
      console.error('Failed to sync live official order:', err);
    } finally {
      setLoading(false);
    }
  }, [docType, selectedDeptScope, isDeptAdmin, currentUser.department_id]);

  useEffect(() => {
    fetchLiveSyncedOrder();
  }, [fetchLiveSyncedOrder]);

  const handleExportDocx = async () => {
    setExporting(true);
    try {
      const payload = {
        title: customTitle,
        legal_reference: customLegalRef,
        preamble_text: customPreamble,
        signer_name: customSignerName,
        signer_position: customSignerPosition,
        effective_date_th: customEffectiveDate,
        appendix_data: orderDoc?.appendix_data || []
      };

      const res = await fetch('/api/official-orders/export-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error('เกิดข้อผิดพลาดในการสร้างไฟล์ .docx');
      }

      // Download binary .docx file stream
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `คำสั่งวิทยาลัยตากสินระยอง-${docType === 'APPOINTMENT_ORDER' ? 'แต่งตั้ง' : 'มอบหมายงาน'}-2567.docx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      onShowToast('ส่งออกไฟล์ Microsoft Word (.docx) มาตรฐานราชการสำเร็จ สามารถเปิดแก้ไขใน Word ได้ทันที');
    } catch (err: unknown) {
      console.error(err);
      const message = err instanceof Error ? err.message : 'ไม่สามารถส่งออกไฟล์ .docx ได้';
      onShowToast(message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Control Ribbon */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                Prompt 18
              </span>
              <h3 className="text-base font-bold text-slate-900 flex flex-wrap items-center gap-2">
                <span>ระบบจัดทำคำสั่งแต่งตั้งและมอบหมายหน้าที่ราชการ (.docx Export)</span>
                <span className="flex items-center gap-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full font-bold">
                  <Sparkles className="w-3 h-3 text-emerald-600 animate-spin" />
                  <span>Dynamic Sync จาก Canvas 100%</span>
                </span>
              </h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              ดึงรายชื่อกลุ่มงาน หัวหน้างาน และงานย่อยที่ย้ายข้ามกลุ่มงานในหน้า Bubble Canvas มาจัดเรียงในเอกสารคำสั่งราชการอัตโนมัติ
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <button
              onClick={() => {
                fetchLiveSyncedOrder();
                onShowToast('ดึงข้อมูลผังโครงสร้างและรายชื่อบุคลากรล่าสุดจาก Canvas แล้ว');
              }}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-600 ${loading ? 'animate-spin' : ''}`} />
              <span>ซิงค์จาก Canvas</span>
            </button>

            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์เอกสารราชการ</span>
            </button>

            <button
              onClick={handleExportDocx}
              disabled={exporting}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white font-bold text-xs flex items-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? 'กำลังสร้าง .docx...' : 'ส่งออกไฟล์ Word (.docx)'}</span>
            </button>
          </div>
        </div>

        {/* Configuration Filters */}
        <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ประเภทเอกสารราชการ (ระเบียบสำนักนายกรัฐมนตรี)
            </label>
            <select
              value={docType}
              onChange={(e) =>
                setDocType(
                  e.target.value as
                    | 'APPOINTMENT_ORDER'
                    | 'DUTY_ASSIGNMENT_ORDER'
                    | 'COLLEGE_ANNOUNCEMENT'
                    | 'OFFICIAL_MEMO'
                )
              }
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
            >
              <option value="DUTY_ASSIGNMENT_ORDER">คำสั่งมอบหมายงานในหน้าที่ราชการ (ตราครุฑ 3 ซม.)</option>
              <option value="APPOINTMENT_ORDER">คำสั่งแต่งตั้งหัวหน้ากลุ่มงานและหัวหน้างาน (ตราครุฑ 3 ซม.)</option>
              <option value="COLLEGE_ANNOUNCEMENT">ประกาศวิทยาลัยฯ โครงสร้างการบริหารงาน (ตราครุฑ 3 ซม.)</option>
              <option value="OFFICIAL_MEMO">บันทึกข้อความราชการภายใน (ตราครุฑ 1.5 ซม.)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              ขอบเขตกลุ่มงาน (RBAC Scope)
            </label>
            <select
              value={isDeptAdmin && currentUser.department_id ? currentUser.department_id : selectedDeptScope}
              disabled={isDeptAdmin}
              onChange={(e) => setSelectedDeptScope(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white disabled:opacity-60"
            >
              <option value="ALL">รวมทุกกลุ่มงานทั้ง 5 กลุ่มงาน (ระดับวิทยาลัย)</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  เฉพาะ: {d.name_th}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            {onNavigateToCanvas && (
              <button
                onClick={onNavigateToCanvas}
                className="w-full py-2 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Move className="w-3.5 h-3.5" />
                <span>ไปทดสอบลากย้าย Bubble ใน Canvas</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live A4 Document Preview Mockup */}
      <div className="bg-slate-100 border border-slate-200 rounded-3xl p-6 sm:p-10 shadow-inner overflow-x-auto">
        <div className="text-center mb-4">
          <span className="text-[11px] text-slate-600 uppercase tracking-widest font-mono font-bold bg-white px-3 py-1 rounded-full border border-slate-200 shadow-xs">
            ••• LIVE OFFICIAL DOCUMENT PREVIEW (THAI GOVERNMENT STANDARD A4 • SARABUN) •••
          </span>
        </div>

        {/* Realistic Thai Gov Paper Frame */}
        <div className="max-w-[780px] mx-auto bg-white text-slate-950 rounded-lg shadow-xl p-8 sm:p-14 font-sans space-y-5 border border-slate-300 min-h-[1050px] relative">
          {/* Top Agency Header with College Logo (Left) + Official Royal Garuda + Rayong PAO Logo (Right) */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <img
                src={COLLEGE_LOGO_SRC}
                data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                onError={handleCollegeLogoError}
                alt="ตราสัญลักษณ์ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
                className="w-[61px] h-[61px] rounded-full overflow-hidden object-cover bg-white border border-sky-300 shrink-0"
              />
              <div className="text-left leading-tight">
                <div className="text-[11px] font-bold text-slate-900 whitespace-nowrap">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
                <div className="text-[10px] text-slate-500">รหัสสถานศึกษา ศธ. 2111012101</div>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center text-center">
              <img
                src={GARUDA_EMBLEM_SRC}
                data-supabase-src={SUPABASE_GARUDA_LOGO_URL}
                onError={handleGarudaLogoError}
                alt="ตราครุฑราชการ"
                className={`${
                  docType === 'OFFICIAL_MEMO' ? 'h-[1.5cm]' : 'h-[3cm]'
                } w-auto object-contain mix-blend-multiply select-none`}
              />
              <span className="text-[10px] text-slate-500 font-mono mt-1">
                {docType === 'OFFICIAL_MEMO'
                  ? '[ ตราครุฑบันทึกข้อความ ขนาด ๑.๕ ซม. ]'
                  : '[ ตราครุฑคำสั่ง/ประกาศ ขนาด ๓ ซม. ]'}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="text-right leading-tight">
                <div className="text-[11px] font-bold text-slate-800 whitespace-nowrap">องค์การบริหารส่วนจังหวัดระยอง</div>
                <div className="text-[10px] text-slate-500">กองการศึกษา ศาสนาและวัฒนธรรม</div>
              </div>
              <img
                src={PAO_RAYONG_LOGO_SRC}
                data-supabase-src={SUPABASE_PAO_LOGO_URL}
                onError={handlePaoLogoError}
                alt="ตราสัญลักษณ์ อบจ.ระยอง"
                className="w-[58px] h-[58px] rounded-full overflow-hidden object-cover bg-white border border-amber-300 shrink-0"
              />
            </div>
          </div>

          {/* Title (Editable) */}
          <div className="text-center space-y-1">
            <textarea
              rows={2}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="w-full text-center font-bold text-base sm:text-lg text-slate-900 bg-transparent border border-dashed border-slate-300 hover:border-slate-500 rounded p-1.5 focus:outline-none focus:bg-amber-50 leading-snug"
              title="คลิกเพื่อแก้ไขชื่อคำสั่ง"
            />
          </div>

          {/* Legal Reference & Preamble (Editable) */}
          <div className="space-y-3 text-sm leading-relaxed text-slate-800 text-justify">
            <textarea
              rows={3}
              value={customLegalRef}
              onChange={(e) => setCustomLegalRef(e.target.value)}
              className="w-full bg-transparent border border-dashed border-slate-300 hover:border-slate-500 rounded p-2 focus:outline-none focus:bg-amber-50 text-sm leading-relaxed"
              title="คลิกเพื่อแก้ไขฐานอำนาจกฎหมาย"
            />

            <textarea
              rows={3}
              value={customPreamble}
              onChange={(e) => setCustomPreamble(e.target.value)}
              className="w-full bg-transparent border border-dashed border-slate-300 hover:border-slate-500 rounded p-2 focus:outline-none focus:bg-amber-50 text-sm leading-relaxed"
              title="คลิกเพื่อแก้ไขเนื้อหาคำสั่ง"
            />
          </div>

          {/* Effective Date (Editable) */}
          <div className="pt-2">
            <input
              type="text"
              value={customEffectiveDate}
              onChange={(e) => setCustomEffectiveDate(e.target.value)}
              className="w-full bg-transparent border border-dashed border-slate-300 hover:border-slate-500 rounded px-2 py-1 text-sm font-semibold focus:outline-none focus:bg-amber-50"
            />
          </div>

          {/* Director Signature Block */}
          <div className="pt-8 flex flex-col items-end text-center space-y-1 pr-6">
            <div className="text-slate-500 text-xs italic">
              (ลงชื่อ)........................................................
            </div>
            <input
              type="text"
              value={customSignerName}
              onChange={(e) => setCustomSignerName(e.target.value)}
              className="bg-transparent border border-dashed border-slate-300 hover:border-slate-500 rounded px-2 py-0.5 text-center font-bold text-sm focus:outline-none focus:bg-amber-50"
            />
            <input
              type="text"
              value={customSignerPosition}
              onChange={(e) => setCustomSignerPosition(e.target.value)}
              className="bg-transparent border border-dashed border-slate-300 hover:border-slate-500 rounded px-2 py-0.5 text-center text-xs text-slate-700 focus:outline-none focus:bg-amber-50"
            />
          </div>

          {/* Appendix Section */}
          <div className="pt-10 border-t-2 border-slate-900 space-y-3">
            <div className="text-center font-bold text-sm text-slate-900">
              บัญชีแนบท้ายคำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
              <div className="text-xs text-slate-600 font-normal mt-0.5">
                (จัดเรียงตามผังโครงสร้าง Decoupled Architecture ที่ซิงค์จาก Bubble Canvas ล่าสุด)
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-400 text-xs text-slate-900">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-400 text-center font-bold text-[11px]">
                    <th className="border border-slate-400 p-2 w-10">ที่</th>
                    <th className="border border-slate-400 p-2 w-44">กลุ่มงาน / หัวหน้ากลุ่มงาน</th>
                    <th className="border border-slate-400 p-2">งานย่อยในสังกัด (ซิงค์จาก Canvas)</th>
                    <th className="border border-slate-400 p-2 w-36">ผู้รับผิดชอบงาน</th>
                    <th className="border border-slate-400 p-2 w-20">หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody>
                  {orderDoc?.appendix_data && orderDoc.appendix_data.length > 0 ? (
                    orderDoc.appendix_data.map((dept, dIdx) => {
                      const mods = dept.modules || [];
                      if (mods.length === 0) {
                        return (
                          <tr key={dept.dept_id}>
                            <td className="border border-slate-400 p-2 text-center font-mono">{dIdx + 1}</td>
                            <td className="border border-slate-400 p-2 font-semibold">
                              {dept.dept_name}
                              <div className="text-[10px] text-slate-600 font-normal">({dept.head_name})</div>
                            </td>
                            <td className="border border-slate-400 p-2 italic text-slate-400">(ไม่มีโมดูลงานสังกัด)</td>
                            <td className="border border-slate-400 p-2 text-center">-</td>
                            <td className="border border-slate-400 p-2 text-center font-mono text-[10px]">Active</td>
                          </tr>
                        );
                      }
                      return mods.map((mod, mIdx) => (
                        <tr key={mod.module_id} className="hover:bg-slate-50">
                          {mIdx === 0 && (
                            <>
                              <td rowSpan={mods.length} className="border border-slate-400 p-2 text-center font-mono font-bold align-top">
                                {dIdx + 1}
                              </td>
                              <td rowSpan={mods.length} className="border border-slate-400 p-2 font-bold text-slate-950 align-top bg-slate-50/50">
                                {dept.dept_name}
                                <div className="text-[11px] font-normal text-slate-700 mt-1">
                                  {dept.head_name}
                                </div>
                                <div className="text-[10px] text-slate-500 font-normal">
                                  {dept.head_position}
                                </div>
                              </td>
                            </>
                          )}
                          <td className="border border-slate-400 p-2">
                            <span className="font-semibold text-slate-900">{mod.module_name}</span>
                            <span className="text-[10px] text-slate-500 font-mono ml-1.5">({mod.module_code})</span>
                            <div className="text-[10px] text-slate-600 mt-0.5 line-clamp-1">{mod.mission_scope}</div>
                          </td>
                          <td className="border border-slate-400 p-2 font-medium text-slate-800">
                            {mod.lead_name}
                          </td>
                          <td className="border border-slate-400 p-2 text-center text-[10px] text-slate-600">
                            มอบหมาย
                          </td>
                        </tr>
                      ));
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-slate-500">
                        กำลังซิงค์ข้อมูลจาก Canvas...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
