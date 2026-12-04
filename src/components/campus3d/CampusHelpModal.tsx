/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ศูนย์ช่วยเหลือการใช้งานแผนที่วิทยาลัย 3 มิติ (Help Center - ภาษาไทย)
 * สำหรับ นักเรียน/นักศึกษา, ครูและบุคลากร, และผู้มาติดต่อ/ผู้ปกครอง
 */

import React, { useState } from 'react';
import {
  X,
  GraduationCap,
  Briefcase,
  Users,
  MousePointerClick,
  Navigation,
  Search,
  Layers,
  ShieldAlert,
  HelpCircle
} from 'lucide-react';

interface CampusHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type HelpAudienceTab = 'STUDENT' | 'STAFF' | 'VISITOR';

export const CampusHelpModal: React.FC<CampusHelpModalProps> = ({ isOpen, onClose }) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<HelpAudienceTab>('STUDENT');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campus-help-modal-title"
    >
      <div className="bg-white rounded-2xl border-2 border-[#D4AF37] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#0A192F] text-white px-6 py-4 flex items-center justify-between border-b-4 border-[#800000]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#800000] border border-[#D4AF37] flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <div>
              <h2 id="campus-help-modal-title" className="text-lg font-bold text-white">
                ศูนย์ช่วยเหลือการใช้งานแผนที่วิทยาลัย 3 มิติ (TRCT 3D Campus Map)
              </h2>
              <p className="text-xs text-[#D4AF37]">
                คู่มือการใช้งานฉบับสมบูรณ์สำหรับทุกกลุ่มผู้ใช้งาน วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
            aria-label="ปิดหน้าต่างศูนย์ช่วยเหลือ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audience Selector Tabs */}
        <div className="bg-slate-100 px-6 py-3 border-b border-slate-200 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('STUDENT')}
            className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition ${
              activeTab === 'STUDENT'
                ? 'bg-[#800000] text-white shadow'
                : 'bg-white text-[#0A192F] border border-slate-300 hover:border-[#800000]'
            }`}
          >
            <GraduationCap className="w-4 h-4 text-[#D4AF37]" />
            นักเรียน / นักศึกษา
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('STAFF')}
            className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition ${
              activeTab === 'STAFF'
                ? 'bg-[#800000] text-white shadow'
                : 'bg-white text-[#0A192F] border border-slate-300 hover:border-[#800000]'
            }`}
          >
            <Briefcase className="w-4 h-4 text-[#D4AF37]" />
            ครูและบุคลากร
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('VISITOR')}
            className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition ${
              activeTab === 'VISITOR'
                ? 'bg-[#800000] text-white shadow'
                : 'bg-white text-[#0A192F] border border-slate-300 hover:border-[#800000]'
            }`}
          >
            <Users className="w-4 h-4 text-[#D4AF37]" />
            ผู้มาติดต่อ / ผู้ปกครอง
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-800">
          {/* Quick 3D Controls Card */}
          <div className="bg-[#0A192F]/5 border border-[#0A192F]/20 rounded-xl p-4">
            <h3 className="text-sm font-bold text-[#0A192F] flex items-center gap-2 mb-3">
              <MousePointerClick className="w-4 h-4 text-[#800000]" />
              การควบคุมมุมมองแผนที่ 3 มิติ (3D Viewport Controls)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-white p-3 rounded-lg border border-slate-200">
                <div className="font-bold text-[#800000]">หมุนดูรอบวิทยาลัย</div>
                <p className="text-slate-600 mt-1">คลิกซ้ายค้างแล้วลากเมาส์ (หรือใช้นิ้วลากบนหน้าจอสัมผัส)</p>
              </div>
              <div className="bg-white p-3 rounded-lg border border-slate-200">
                <div className="font-bold text-[#800000]">ซูมเข้า - ซูมออก</div>
                <p className="text-slate-600 mt-1">หมุนลูกกลิ้งเมาส์ Scroll Wheel (หรือถ่าง-หุบนิ้ว Pinch)</p>
              </div>
              <div className="bg-white p-3 rounded-lg border border-slate-200">
                <div className="font-bold text-[#800000]">เลื่อนตำแหน่งฉาก</div>
                <p className="text-slate-600 mt-1">คลิกขวาค้างแล้วลาก (หรือใช้สองนิ้วลากพร้อมกัน)</p>
              </div>
            </div>
          </div>

          {activeTab === 'STUDENT' && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-[#800000] border-b border-slate-200 pb-2">
                คู่มือสำหรับนักเรียน / นักศึกษา (ปวช. และ ปวส.)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-bold text-[#0A192F] flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#800000]" />
                    1. ค้นหาห้องเรียน / โรงฝึกงานได้ทันที
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    พิมพ์ชื่อห้อง รหัสห้อง (เช่น <span className="font-bold">W-101</span>, <span className="font-bold">2301</span>) หรือชื่อแผนกวิชาในช่องค้นหาด้านบน ระบบจะเลื่อนกล้องไปยังอาคารที่ตั้งห้องนั้นอัตโนมัติ
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-bold text-[#0A192F] flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-[#800000]" />
                    2. ตรวจสอบสถานะห้องว่าง & นำทาง 3 มิติ
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    คลิกที่อาคารเพื่อดูรายชื่อห้องแยกตาม <span className="font-bold">ชั้น 1, 2, 3, 4</span> พร้อมสถานะสด (<span className="text-emerald-700 font-bold">ว่าง</span> / <span className="text-amber-700 font-bold">กำลังใช้งาน</span>) และกดปุ่ม &quot;นำทางจากประตูหลัก&quot; เพื่อดูเส้นทางสีทองในฉาก 3 มิติ
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'STAFF' && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-[#800000] border-b border-slate-200 pb-2">
                คู่มือสำหรับครู บุคลากร และผู้ดูแลระบบ (Admin Mode)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-bold text-[#0A192F] flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#800000]" />
                    1. สลับชั้นข้อมูลโครงสร้างพื้นฐาน
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    ใช้แถบเครื่องมือด้านล่างเพื่อแสดงข้อมูลกำลังไฟฟ้า (kW), จุดกระจายสัญญาณ Wi-Fi AP และจำนวนกล้องวงจรปิด CCTV ของแต่ละอาคารแบบเรียลไทม์
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-bold text-[#0A192F] flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#800000]" />
                    2. โหมดผู้ดูแลระบบ (Admin Mode) & ส่งออก JSON
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    เปิดสวิตช์ <span className="font-bold">Admin Mode</span> ด้านบน เพื่อแก้ไขชื่อ/รายละเอียดอาคาร สลับสถานะห้อง เพิ่มห้องใหม่ หรือคลิกปักหมุดจุดสนใจ (Pin) ลงบนพื้นแผนที่ 3 มิติ แล้วกดบันทึกลงฐานข้อมูลหรือ Export JSON สำหรับ Supabase ได้ทันที
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'VISITOR' && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-[#800000] border-b border-slate-200 pb-2">
                คู่มือสำหรับผู้มาติดต่อราชการ และผู้ปกครอง
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-bold text-[#0A192F] flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-[#800000]" />
                    1. เส้นทางจากประตูทางเข้าหลัก
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    จุดติดต่อราชการ งานทะเบียน และงานการเงิน อยู่ที่ <span className="font-bold">อาคารอำนวยการ (TRCT-01)</span> ด้านหน้าลานเสาธง ท่านสามารถเลือกอาคารหรือ &quot;ลานจอดรถ&quot; เพื่อดูเส้นทางเดินรถและระยะทางเป็นเมตรได้ทันที
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="font-bold text-[#0A192F] flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#800000]" />
                    2. ค้นหาจุดบริการสำคัญ (Pins)
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    มองหาหมุด 📍 สีทองและสีแดงเลือดหมูบนแผนที่ เช่น ป้อมยามรักษาการณ์ ห้องพยาบาล จุดบริการสหกรณ์ หรือใช้ปุ่มลัดอาคารด้านล่างเพื่อสลับมุมมองอย่างรวดเร็ว
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            TRCT Smart Campus Navigation • สนับสนุนการนำทางและบริหารจัดการพื้นที่วิทยาลัย
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0A192F] text-white text-sm font-bold hover:bg-[#800000] transition border border-[#D4AF37]"
          >
            เข้าใจแล้ว ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
