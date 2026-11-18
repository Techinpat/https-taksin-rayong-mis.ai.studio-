/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 17: Back-Office Resource Management (กลุ่มงานบริหารทรัพยากร)
 */

import React, { useState } from 'react';
import {
  Users,
  QrCode,
  Building,
  Plus,
  Calendar,
  PenTool,
  Boxes
} from 'lucide-react';
import {
  SarabanDocument,
  PersonnelHrisRecord,
  AssetInventoryItem,
  ProcurementRequisition,
  FacilityAndVehicleBooking
} from '../../types/phase3ExtendedSchema';
import { User } from '../../types/schema';
import {
  GARUDA_EMBLEM_SRC,
  SUPABASE_GARUDA_LOGO_URL,
  handleGarudaLogoError
} from '../../constants/brandingAssets.ts';

interface Prompt17ResourceBackOfficeViewProps {
  sarabanDocs: SarabanDocument[];
  personnel: PersonnelHrisRecord[];
  assets: AssetInventoryItem[];
  procurements: ProcurementRequisition[];
  bookings: FacilityAndVehicleBooking[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt17ResourceBackOfficeView: React.FC<Prompt17ResourceBackOfficeViewProps> = ({
  sarabanDocs,
  personnel,
  assets,
  bookings,
  onRefresh,
  onShowToast
}) => {
  const [selectedDocForEndorse, setSelectedDocForEndorse] = useState<SarabanDocument | null>(null);
  const [endorseComment, setEndorseComment] = useState('ทราบ ดำเนินการตามระเบียบพัสดุและแจ้งกลุ่มงานที่เกี่ยวข้อง');

  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'BUSINESS' | 'SICK' | 'VACATION'>('BUSINESS');
  const [leaveDays, setLeaveDays] = useState('1');
  const [leaveReason, setLeaveReason] = useState('ติดภารกิจราชการสัมมนาวิชาชีพ');

  const [selectedAssetForQr, setSelectedAssetForQr] = useState<AssetInventoryItem | null>(null);

  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingCategory, setBookingCategory] = useState<'MEETING_ROOM' | 'OFFICIAL_VEHICLE' | 'MAINTENANCE_REPAIR'>('MEETING_ROOM');
  const [resourceName, setResourceName] = useState('ห้องประชุมสุพรรณิการ์ 1 (50 ที่นั่ง)');
  const [bookingObjective, setBookingObjective] = useState('การประชุมคณะกรรมการสถานศึกษาและหัวหน้ากลุ่มงาน');

  const [submitting, setSubmitting] = useState(false);

  const handleEndorse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocForEndorse) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/extended-operations/saraban/endorse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doc_id: selectedDocForEndorse.id,
          comment: endorseComment
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setSelectedDocForEndorse(null);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถเกษียนหนังสือได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/extended-operations/hris/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: 'EMP-2562-014',
          leave_type: leaveType,
          days_count: Number(leaveDays),
          reason: leaveReason
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsLeaveModalOpen(false);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถยื่นใบลาได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/extended-operations/facilities/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: bookingCategory,
          resource_name: resourceName,
          objective: bookingObjective
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsBookingModalOpen(false);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถบันทึกการจองได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 1. e-Saraban Electronic Document System */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                Prompt 17 • e-Saraban
              </span>
              <h3 className="text-base font-bold text-slate-900">ระบบงานสารบรรณอิเล็กทรอนิกส์ (e-Saraban) & เกษียนหนังสือออนไลน์</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              ออกเลขรับ-ส่งหนังสือราชการ เสนอผู้อำนวยการ เกษียนหนังสือด้วยลายเซ็นดิจิทัล และจัดเก็บสารบบดิจิทัล
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sarabanDocs.map((doc) => {
            const isOrderOrExternal = doc.doc_number.includes('คำสั่ง') || doc.subject.includes('คำสั่ง') || doc.subject.includes('ประกาศ');
            return (
            <div key={doc.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={GARUDA_EMBLEM_SRC}
                      data-supabase-src={SUPABASE_GARUDA_LOGO_URL}
                      onError={handleGarudaLogoError}
                      alt="ตราครุฑราชการ"
                      className={`${isOrderOrExternal ? 'h-[3cm]' : 'h-[1.5cm]'} w-auto object-contain mix-blend-multiply shrink-0`}
                    />
                    <span className="font-mono text-xs font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      {doc.doc_number}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                      doc.status === 'ENDORSED'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}
                  >
                    {doc.status === 'ENDORSED' ? 'ผอ. เกษียนแล้ว' : 'ส่งออกแล้ว'}
                  </span>
                </div>

                <h5 className="text-xs font-bold text-slate-900 mt-2 leading-snug">{doc.subject}</h5>
                <div className="text-[11px] text-slate-600 mt-1">
                  จาก: <span className="text-slate-800 font-medium">{doc.from_source}</span>
                </div>

                {/* Endorsement Notes */}
                {doc.endorsement_notes && doc.endorsement_notes.length > 0 && (
                  <div className="mt-3 p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] space-y-1.5">
                    <span className="text-[11px] text-slate-500 uppercase font-semibold">บันทึกเกษียนหนังสือ:</span>
                    {doc.endorsement_notes.map((note, idx) => (
                      <div key={idx} className="border-l-2 border-emerald-500 pl-2">
                        <div className="text-slate-800 italic">&quot;{note.comment}&quot;</div>
                        <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                          {note.user_name} ({new Date(note.signed_at).toLocaleTimeString('th-TH')})
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-200 flex justify-between items-center text-[11px]">
                <span className="text-slate-500">ลงรับ: {new Date(doc.registered_at).toLocaleDateString('th-TH')}</span>
                {doc.status !== 'ENDORSED' && (
                  <button
                    onClick={() => setSelectedDocForEndorse(doc)}
                    className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>เกษียนหนังสือออนไลน์</span>
                  </button>
                )}
              </div>
            </div>
            );
          })}
        </div>
      </div>

      {/* 2. HRIS Personnel Management & Online Leave */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-600" />
              <span>ระบบบริหารงานบุคคล (HRIS), ลงเวลา & ยื่นใบลาออนไลน์</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              ทะเบียนประวัติบุคลากร สถิติการลงเวลาปฏิบัติราชการ สรุปวันลาคงเหลือประกอบการเบิกจ่าย
            </p>
          </div>
          <button
            onClick={() => setIsLeaveModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>ยื่นใบลาออนไลน์</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {personnel.map((p) => (
            <div key={p.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-sky-700">{p.employee_id}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200">
                  {p.employment_type === 'CIVIL_SERVANT' ? 'ข้าราชการครู' : 'พนักงานจ้าง อบจ.'}
                </span>
              </div>

              <div>
                <h5 className="text-xs font-bold text-slate-900">{p.full_name}</h5>
                <div className="text-[11px] text-slate-600 mt-0.5 leading-tight">{p.position}</div>
              </div>

              {/* Clock-in info */}
              <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] flex justify-between items-center">
                <span className="text-slate-600">ลงเวลาวันนี้:</span>
                <span className="font-mono font-bold text-emerald-700">
                  {p.today_clock_in?.check_in_time || '07:50'} น. (ตรงเวลา)
                </span>
              </div>

              {/* Leave Balances */}
              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] pt-1">
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <div className="text-slate-500 text-[10px]">ลาป่วย</div>
                  <div className="font-mono font-bold text-slate-900">{p.leave_balance.sick_leave_days} วัน</div>
                </div>
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <div className="text-slate-500 text-[10px]">ลากิจ</div>
                  <div className="font-mono font-bold text-slate-900">{p.leave_balance.business_leave_days} วัน</div>
                </div>
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <div className="text-slate-500 text-[10px]">พักผ่อน</div>
                  <div className="font-mono font-bold text-slate-900">{p.leave_balance.vacation_leave_days} วัน</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Assets (QR Code) & Facilities/Vehicles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Assets with QR Code */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Boxes className="w-4 h-4 text-emerald-600" />
              <span>ทะเบียนคุมครุภัณฑ์ & สร้าง QR Code ติดครุภัณฑ์</span>
            </h4>
          </div>

          <div className="space-y-3">
            {assets.map((ast) => (
              <div key={ast.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    {ast.asset_code}
                  </span>
                  <span className="font-mono font-bold text-slate-900 text-xs">฿{ast.purchase_price.toLocaleString()}</span>
                </div>

                <div className="text-xs font-bold text-slate-900 leading-tight">{ast.item_name}</div>
                <div className="text-[11px] text-slate-600">
                  Serial: <span className="font-mono text-slate-800">{ast.serial_number}</span> • สถานที่: {ast.room_location}
                </div>

                <div className="pt-2 flex justify-between items-center text-[11px]">
                  <span className="text-slate-500">ตรวจนับประจำปี: พร้อมใช้งาน</span>
                  <button
                    onClick={() => setSelectedAssetForQr(ast)}
                    className="px-2.5 py-1 rounded bg-white hover:bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1 cursor-pointer border border-slate-300"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>พิมพ์ QR Code</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Facility & Vehicle Bookings */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building className="w-4 h-4 text-purple-600" />
              <span>จองห้องประชุม / จองรถราชการ / แจ้งซ่อมบำรุง</span>
            </h4>
            <button
              onClick={() => setIsBookingModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>จอง / แจ้งซ่อม</span>
            </button>
          </div>

          <div className="space-y-3">
            {bookings.map((bk) => (
              <div key={bk.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-purple-700">{bk.booking_code}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    อนุมัติแล้ว
                  </span>
                </div>

                <div className="text-xs font-bold text-slate-900 leading-tight">{bk.resource_name}</div>
                <div className="text-[11px] text-slate-700">{bk.objective}</div>

                <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-[11px] text-slate-500 font-mono">
                  <span>ผู้ขอ: {bk.requester_name}</span>
                  <span>{bk.start_time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal: e-Saraban Endorsement */}
      {selectedDocForEndorse && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <img
                  src={GARUDA_EMBLEM_SRC}
                  data-supabase-src={SUPABASE_GARUDA_LOGO_URL}
                  onError={handleGarudaLogoError}
                  alt="ตราครุฑราชการ"
                  className="h-[1.5cm] w-auto object-contain mix-blend-multiply shrink-0"
                />
                <div>
                  <h4 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                    <PenTool className="w-4 h-4 text-amber-600" />
                    <span>เกษียนหนังสือราชการออนไลน์</span>
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    เลขที่: <span className="text-slate-900 font-bold">{selectedDocForEndorse.doc_number}</span>
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleEndorse} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ความเห็นผู้อำนวยการ / ผู้มีอำนาจ</label>
                <textarea
                  rows={3}
                  required
                  value={endorseComment}
                  onChange={(e) => setEndorseComment(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <span className="text-xs text-slate-700 font-medium">ลายมือชื่ออิเล็กทรอนิกส์:</span>
                <span className="font-mono text-emerald-700 text-xs font-bold">นายสมเกียรติ สว่างอารมณ์</span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedDocForEndorse(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'เกษียนหนังสือ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Online Leave */}
      {isLeaveModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-sky-600" />
              <span>ยื่นใบลาออนไลน์ (HRIS)</span>
            </h4>

            <form onSubmit={handleCreateLeave} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภทการลา</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as 'BUSINESS' | 'SICK' | 'VACATION')}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                >
                  <option value="BUSINESS">ลากิจส่วนตัว</option>
                  <option value="SICK">ลาป่วย</option>
                  <option value="VACATION">ลาพักผ่อนประจำปี</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">จำนวนวันลา</label>
                <input
                  type="number"
                  required
                  value={leaveDays}
                  onChange={(e) => setLeaveDays(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">เหตุผลในการลา</label>
                <textarea
                  rows={2}
                  required
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังยื่น...' : 'ยื่นใบลา'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: QR Code Asset Viewer */}
      {selectedAssetForQr && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 shadow-2xl animate-in zoom-in-95 text-center">
            <h4 className="text-base font-bold text-slate-900">QR Code ทะเบียนคุมครุภัณฑ์</h4>
            <p className="text-xs text-slate-600 mt-1">{selectedAssetForQr.item_name}</p>

            <div className="my-5 p-4 bg-slate-50 border border-slate-200 rounded-2xl inline-block">
              <div className="w-48 h-48 border-4 border-slate-900 bg-white flex flex-col items-center justify-center p-2 text-slate-950 font-mono text-[10px]">
                <QrCode className="w-32 h-32 text-slate-950" />
                <span className="font-bold text-[10px] mt-1">{selectedAssetForQr.asset_code}</span>
              </div>
            </div>

            <div className="text-xs font-mono text-slate-500">{selectedAssetForQr.qr_code_data}</div>

            <div className="mt-5 flex gap-2 justify-center">
              <button
                onClick={() => {
                  onShowToast(`ส่งคำสั่งพิมพ์สติกเกอร์ QR Code ครุภัณฑ์ ${selectedAssetForQr.asset_code} แล้ว`);
                  setSelectedAssetForQr(null);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
              >
                พิมพ์สติกเกอร์ติดครุภัณฑ์
              </button>
              <button
                onClick={() => setSelectedAssetForQr(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Facility / Vehicle Booking */}
      {isBookingModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building className="w-5 h-5 text-purple-600" />
              <span>จองห้องประชุม / รถยนต์ราชการ / แจ้งซ่อม</span>
            </h4>

            <form onSubmit={handleCreateBooking} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภทการขอใช้บริการ</label>
                <select
                  value={bookingCategory}
                  onChange={(e) =>
                    setBookingCategory(
                      e.target.value as 'MEETING_ROOM' | 'OFFICIAL_VEHICLE' | 'MAINTENANCE_REPAIR'
                    )
                  }
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-purple-500 focus:bg-white"
                >
                  <option value="MEETING_ROOM">จองห้องประชุม</option>
                  <option value="OFFICIAL_VEHICLE">จองรถยนต์ราชการพร้อมคนขับ</option>
                  <option value="MAINTENANCE_REPAIR">แจ้งซ่อมบำรุงอาคาร/ระบบไฟฟ้า/แอร์</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อทรัพยากร / สถานที่</label>
                <input
                  type="text"
                  required
                  value={resourceName}
                  onChange={(e) => setResourceName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-purple-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">วัตถุประสงค์การใช้งาน</label>
                <textarea
                  rows={2}
                  required
                  value={bookingObjective}
                  onChange={(e) => setBookingObjective(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-purple-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsBookingModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'ยืนยันการจอง'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
