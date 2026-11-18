/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 15: Guidance, GPS Home Visit & Class Advisor Dashboard
 */

import React, { useState } from 'react';
import {
  MapPin,
  Heart,
  Plus,
  CheckCircle2,
  Navigation,
  FileCheck2,
  Sparkles
} from 'lucide-react';
import {
  HomeVisitRecord,
  IndividualEducationPlan,
  ClassAdvisorSummary
} from '../../types/phase3Schema';
import { User } from '../../types/schema';

interface Prompt15GuidanceAdvisorViewProps {
  visits: HomeVisitRecord[];
  ieps: IndividualEducationPlan[];
  advisorSummaries: ClassAdvisorSummary[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt15GuidanceAdvisorView: React.FC<Prompt15GuidanceAdvisorViewProps> = ({
  visits,
  ieps,
  advisorSummaries,
  onRefresh,
  onShowToast
}) => {
  const [isHomeVisitModalOpen, setIsHomeVisitModalOpen] = useState(false);
  const [studentCode, setStudentCode] = useState('6720101015');
  const [studentName, setStudentName] = useState('นายธนาธิป เกียรติชัย');
  const [lat, setLat] = useState('12.6823');
  const [lng, setLng] = useState('101.2816');
  const [locationName, setLocationName] = useState('ต.เนินพระ อ.เมืองระยอง จ.ระยอง');
  const [livingCondition, setLivingCondition] = useState<'STABLE_COMFORT' | 'MODERATE' | 'VULNERABLE_POVERTY' | 'URGENT_ASSISTANCE'>('VULNERABLE_POVERTY');
  const [notes, setNotes] = useState('ที่อยู่อาศัยทรุดโทรม ยานพาหนะชำรุดทำให้มาเรียนสาย แนะนำขอรับทุนการศึกษาพิเศษ อบจ.ระยอง');

  const [isIepModalOpen, setIsIepModalOpen] = useState(false);
  const [iepStudentCode, setIepStudentCode] = useState('6720101015');
  const [iepStudentName, setIepStudentName] = useState('นายธนาธิป เกียรติชัย');
  const [iepFocus, setIepFocus] = useState<'ACADEMIC_REMEDIAL' | 'EMOTIONAL_COUNSELING' | 'CAREER_PATHWAY'>('ACADEMIC_REMEDIAL');
  const [actionStep, setActionStep] = useState('จัดครูพี่เลี้ยงทบทวนเนื้อหาวิชาปฏิบัติและนัดให้คำปรึกษาทุกสัปดาห์');

  const [submitting, setSubmitting] = useState(false);

  const handleRecordHomeVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/guidance/home-visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_code: studentCode,
          student_name: studentName,
          classroom: 'ปวช.2 ช่างยนต์ 1',
          gps_latitude: Number(lat),
          gps_longitude: Number(lng),
          gps_location_name: locationName,
          living_condition: livingCondition,
          notes,
          house_photo_url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=600&auto=format&fit=crop&q=80',
          screening_risks: {
            economic_risk: livingCondition === 'VULNERABLE_POVERTY' || livingCondition === 'URGENT_ASSISTANCE',
            broken_home_risk: true,
            substance_abuse_risk: false,
            chronic_illness_risk: false,
            transportation_hardship: true
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsHomeVisitModalOpen(false);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถบันทึกการเยี่ยมบ้านได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateIep = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/guidance/iep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_code: iepStudentCode,
          student_name: iepStudentName,
          classroom: 'ปวช.2 ช่างยนต์ 1',
          iep_focus: iepFocus,
          action_steps: [
            { step: actionStep, deadline: '2026-12-15', completed: false }
          ],
          monthly_progress_notes: 'เริ่มขั้นตอนการประสานงานช่วยเหลือเฉพาะบุคคล'
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsIepModalOpen(false);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถสร้างแผน IEP ได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Classroom Advisor Dashboard Ribbon */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
                Prompt 15
              </span>
              <h3 className="text-base font-bold text-slate-900">Dashboard ครูที่ปรึกษา & ระบบสร้างรายงานส่งผู้ปกครองรายเดือน</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              แสดงข้อมูลรายห้อง (ผลการเรียน, การเข้าแถว, คะแนนวินัย, ความคืบหน้าการเยี่ยมบ้าน)
            </p>
          </div>
          <button
            onClick={() => onShowToast('จัดทำรายงานสรุปผลการดูแลนักเรียนส่งผู้ปกครองรายเดือนเรียบร้อยแล้ว')}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <FileCheck2 className="w-4 h-4" />
            <span>สร้างรายงานส่งผู้ปกครองรายเดือน</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {advisorSummaries.map((adv, idx) => (
            <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-slate-900">{adv.classroom}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {adv.monthly_report_status === 'APPROVED_BY_DEPT_HEAD' ? 'อนุมัติรายงานแล้ว' : 'ส่งรายงานแล้ว'}
                </span>
              </div>
              <div className="text-xs text-slate-600">ครูที่ปรึกษา: <span className="text-slate-900 font-semibold">{adv.advisor_name}</span></div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 block">เกรดเฉลี่ยห้อง:</span>
                  <span className="font-mono font-bold text-slate-900">{adv.average_gpa.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">มาเข้าแถว:</span>
                  <span className="font-mono font-bold text-emerald-700">{adv.assembly_attendance_rate.toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">กลุ่มเสี่ยงวินัย:</span>
                  <span className="font-mono font-bold text-amber-600">{adv.discipline_risk_students_count} คน</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">เยี่ยมบ้านครบ:</span>
                  <span className="font-mono font-bold text-sky-700">{adv.home_visits_completed_percent}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* GPS Home Visits Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Navigation className="w-5 h-5 text-sky-600" />
              <span>ระบบบันทึกการเยี่ยมบ้านนักเรียน (พิกัด GPS, ภาพถ่าย & คัดกรองความเสี่ยง)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              บันทึกพิกัดจริง อัปโหลดภาพถ่าย และคัดกรองความเสี่ยงด้านครอบครัว เศรษฐกิจ และสุขภาพ
            </p>
          </div>
          <button
            onClick={() => setIsHomeVisitModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>บันทึกการเยี่ยมบ้านใหม่</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visits.map((v) => (
            <div key={v.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900">{v.student_name}</span>
                    <span className="text-[11px] text-slate-500 font-mono ml-1.5">({v.student_code})</span>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                      v.living_condition === 'VULNERABLE_POVERTY'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {v.living_condition === 'VULNERABLE_POVERTY' ? 'กลุ่มเปราะบาง (ยากจน)' : 'สภาพแวดล้อมมั่นคง'}
                  </span>
                </div>

                <div className="text-[11px] text-slate-600 mt-1">
                  ห้องเรียน: {v.classroom} • ครูผู้เยี่ยม: {v.advisor_teacher}
                </div>

                {/* GPS Pin */}
                <div className="mt-2.5 p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <div className="truncate">
                    <span className="text-slate-900 font-semibold">{v.gps_location_name}</span>
                    <div className="font-mono text-[11px] text-slate-500">
                      พิกัด: {v.gps_latitude.toFixed(4)}, {v.gps_longitude.toFixed(4)}
                    </div>
                  </div>
                </div>

                {/* Risk screening pills */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {v.screening_risks.economic_risk && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      เสี่ยงด้านเศรษฐกิจ
                    </span>
                  )}
                  {v.screening_risks.transportation_hardship && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                      การเดินทางลำบาก
                    </span>
                  )}
                  {v.support_grant_recommended && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      เสนอรับทุน อบจ.ระยอง
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-700 mt-2 italic bg-white p-2.5 rounded border border-slate-200">
                  &quot;{v.notes}&quot;
                </p>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-200 flex justify-between items-center text-[11px] text-slate-500">
                <span>บันทึกเมื่อ: {v.visit_date}</span>
                {v.referred_to_guidance && (
                  <span className="text-amber-700 font-semibold flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>ส่งต่อครูแนะแนวแล้ว</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Individual Education Plans (IEP) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-600" />
              <span>แผนช่วยเหลือเฉพาะบุคคล (IEP) & ส่งต่อครูแนะแนว</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              จัดทำแผนช่วยเหลือ ฟื้นฟูการเรียน และติดตามผลร่วมกับผู้ปกครองรายบุคคล
            </p>
          </div>
          <button
            onClick={() => setIsIepModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>เปิดแผน IEP ใหม่</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ieps.map((iep) => (
            <div key={iep.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-900">{iep.student_name}</span>
                  <span className="text-[11px] text-slate-500 font-mono ml-1.5">({iep.student_code})</span>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  อยู่ระหว่างช่วยเหลือ
                </span>
              </div>

              <div className="text-xs text-slate-600">
                ครูแนะแนวผู้ดูแล: <span className="text-slate-900 font-semibold">{iep.counselor_name}</span> ({iep.classroom})
              </div>

              {/* Action steps */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] text-slate-500 uppercase font-semibold">ขั้นตอนการช่วยเหลือ:</span>
                {iep.action_steps.map((st, i) => (
                  <div key={i} className="text-xs flex items-center gap-2 text-slate-700">
                    {st.completed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    ) : (
                      <div className="w-3.5 h-3.5 rounded-full border border-slate-400 flex-shrink-0" />
                    )}
                    <span className={st.completed ? 'line-through text-slate-400' : ''}>{st.step}</span>
                  </div>
                ))}
              </div>

              <div className="text-[11px] text-slate-700 italic bg-white p-2.5 rounded-lg border border-slate-200">
                ความคืบหน้า: {iep.monthly_progress_notes}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal: Record Home Visit */}
      {isHomeVisitModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Navigation className="w-5 h-5 text-sky-600" />
              <span>บันทึกการเยี่ยมบ้านนักเรียน</span>
            </h4>

            <form onSubmit={handleRecordHomeVisit} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">รหัสนักเรียน</label>
                <input
                  type="text"
                  required
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">พิกัด Latitude</label>
                  <input
                    type="text"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">พิกัด Longitude</label>
                  <input
                    type="text"
                    required
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">สถานที่ / ตำบล / อำเภอ</label>
                <input
                  type="text"
                  required
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">สภาพความเป็นอยู่</label>
                <select
                  value={livingCondition}
                  onChange={(e) =>
                    setLivingCondition(
                      e.target.value as 'STABLE_COMFORT' | 'MODERATE' | 'VULNERABLE_POVERTY' | 'URGENT_ASSISTANCE'
                    )
                  }
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                >
                  <option value="STABLE_COMFORT">มั่นคง ปลอดภัย มีความพร้อม</option>
                  <option value="MODERATE">ปานกลาง พออยู่ได้</option>
                  <option value="VULNERABLE_POVERTY">เปราะบาง / ยากจน / เสี่ยง</option>
                  <option value="URGENT_ASSISTANCE">ต้องการความช่วยเหลือเร่งด่วน</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">บันทึกข้อสังเกตและข้อเสนอแนะ</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsHomeVisitModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'บันทึกการเยี่ยมบ้าน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create IEP */}
      {isIepModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-600" />
              <span>เปิดแผนช่วยเหลือเฉพาะบุคคล (IEP)</span>
            </h4>

            <form onSubmit={handleCreateIep} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">รหัสนักศึกษา</label>
                <input
                  type="text"
                  required
                  value={iepStudentCode}
                  onChange={(e) => setIepStudentCode(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  required
                  value={iepStudentName}
                  onChange={(e) => setIepStudentName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ด้านที่ต้องการช่วยเหลือ</label>
                <select
                  value={iepFocus}
                  onChange={(e) =>
                    setIepFocus(e.target.value as 'ACADEMIC_REMEDIAL' | 'EMOTIONAL_COUNSELING' | 'CAREER_PATHWAY')
                  }
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                >
                  <option value="ACADEMIC_REMEDIAL">ฟื้นฟูผลการเรียนและทักษะวิชาชีพ</option>
                  <option value="EMOTIONAL_COUNSELING">สุขภาวะจิตใจและพฤติกรรม</option>
                  <option value="CAREER_PATHWAY">แนะแนวอาชีพและเส้นทางฝึกงาน</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ขั้นตอนการช่วยเหลือเบื้องต้น</label>
                <textarea
                  rows={2}
                  required
                  value={actionStep}
                  onChange={(e) => setActionStep(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsIepModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'เปิดแผน IEP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
