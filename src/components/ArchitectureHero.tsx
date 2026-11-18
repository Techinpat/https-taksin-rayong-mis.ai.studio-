/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShieldCheck, GitMerge, CheckCircle2, Info, Sparkles, ArrowRightLeft } from 'lucide-react';

interface ArchitectureHeroProps {
  onSimulateClick: () => void;
}

export const ArchitectureHero: React.FC<ArchitectureHeroProps> = ({ onSimulateClick }) => {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div className="bg-gradient-to-br from-white via-sky-50/60 to-emerald-50/40 border border-sky-200/80 rounded-2xl p-5 sm:p-6 mb-7 shadow-sm">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Decoupled Architecture • หลักการสถาปัตยกรรมแบบแยกส่วนอิสระ</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            โครงสร้างฐานข้อมูลเชิงพลวัต (Dynamic Database Schema)
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            ออกแบบสำหรับ <span className="text-amber-700 font-bold">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง</span> โดยแยกส่วนความสัมพันธ์ระหว่าง{' '}
            <span className="text-sky-700 font-mono font-semibold">departments (5 กลุ่มงาน)</span>,{' '}
            <span className="text-indigo-700 font-mono font-semibold">system_modules (26 โมดูล)</span> และ{' '}
            <span className="text-emerald-700 font-mono font-semibold">data_records (ธุรกรรมทั้งหมด)</span> ผ่านตารางเชื่อม{' '}
            <span className="text-purple-700 font-mono font-semibold">module_assignments</span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto shrink-0">
          <button
            onClick={onSimulateClick}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white font-semibold text-xs sm:text-sm shadow-sm shadow-sky-600/20 transition-all"
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>จำลองการย้ายโมดูลข้ามกลุ่มงาน</span>
          </button>
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm border border-slate-200 hover:border-sky-300 transition shadow-xs"
          >
            <Info className="w-4 h-4 text-sky-600" />
            <span>{showDetails ? 'ซ่อนหลักการออกแบบ' : 'ดูหลักการออกแบบ'}</span>
          </button>
        </div>
      </div>

      {/* 3 Core Architecture Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5 pt-5 border-t border-sky-100">
        <div className="bg-white p-4 rounded-xl border border-slate-200 hover:border-sky-300 transition shadow-xs">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-600 border border-sky-200">
              <GitMerge className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">1. Decoupled Mapping</h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            ตาราง <code className="text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-100 font-semibold">module_assignments</code> เก็บสถานะ <span className="text-emerald-700 font-bold">ACTIVE</span> และ <span className="text-amber-700 font-bold">HISTORICAL</span> ทำให้บันทึกประวัติการย้ายสังกัดได้ครบถ้วน
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 hover:border-emerald-300 transition shadow-xs">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-200">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">2. Zero Data Breakage</h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            ข้อมูลธุรกรรมใน <code className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100 font-semibold">data_records</code> (งบประมาณ, เอกสาร, นักเรียน) ผูกกับ <span className="text-sky-700 font-mono font-semibold">module_id</span> เท่านั้น ย้ายกลุ่มงานแล้วข้อมูลไม่สูญหาย 100%
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 hover:border-indigo-300 transition shadow-xs">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 border border-indigo-200">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">3. Immutable Audit Logs</h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            ทุกการย้ายโมดูลหรือแก้ไขสิทธิ์ บันทึกลงใน <code className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 font-semibold">system_audit_logs</code> พร้อม IP, Timestamp, เหตุผลคำสั่ง และ User-Agent ห้ามแก้ไขย้อนหลัง
          </p>
        </div>
      </div>

      {/* Expanded Architecture Details */}
      {showDetails && (
        <div className="mt-5 pt-4 border-t border-sky-100 bg-white/90 p-5 rounded-xl border border-slate-200 text-xs space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-sky-800 flex items-center gap-2">
              <Info className="w-4 h-4 text-sky-600" />
              คำอธิบายเชิงสถาปัตยกรรม (System Architecture Blueprint)
            </h4>
            <span className="text-xs text-slate-500 font-mono">Taksin-Rayong-PAO-MIS-v1.0</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-700 leading-relaxed">
            <div className="space-y-1.5 bg-amber-50/50 p-4 rounded-xl border border-amber-200/70">
              <span className="font-bold text-amber-800 block text-sm">ทำไมต้อง Decoupled Architecture?</span>
              <p>
                ในองค์กรสถานศึกษาขององค์กรปกครองส่วนท้องถิ่น (อปท.) มีการปรับเปลี่ยนโครงสร้างการบริหารงานภายในบ่อยครั้งตามคำสั่งแต่งตั้งประจำปีการศึกษา หากออกแบบฐานข้อมูลแบบดั้งเดิมโดยผูกเอกสารราชการ, งบประมาณ, หรือทะเบียนนักเรียนไว้กับกลุ่มงานโดยตรง (<code className="text-rose-700 font-semibold">data_records.dept_id</code>) เมื่อใดที่มีการโยกย้ายงานย่อยข้ามกลุ่มงาน จะต้องรัน Migration สคริปต์ขนาดใหญ่เพื่ออัปเดต Foreign Keys เสี่ยงต่อข้อมูลสูญหายและระบบล่ม
              </p>
            </div>
            <div className="space-y-1.5 bg-emerald-50/50 p-4 rounded-xl border border-emerald-200/70">
              <span className="font-bold text-emerald-800 block text-sm">กลไก Dynamic Resolution ผ่าน SQL Views</span>
              <p>
                ในระบบนี้ ทุกธุรกรรมระบุเพียง <code className="text-emerald-700 font-semibold">module_id</code> เมื่อต้องการทราบว่าสังกัดกลุ่มงานใด ระบบจะ JOIN ผ่าน <code className="text-purple-700 font-semibold">module_assignments (status = 'ACTIVE')</code> โดยอัตโนมัติ ทำให้การลากย้าย Bubble หรือการออกคำสั่งย้ายโมดูล ใช้เวลาเพียง 1 ธุรกรรม (Transaction) ในการอัปเดตตารางเชื่อมโยง
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
