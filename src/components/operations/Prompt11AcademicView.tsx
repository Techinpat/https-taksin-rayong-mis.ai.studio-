/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 11: Curriculum (7 Majors), Timetable, Supervision & Library
 */

import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  BookOpen,
  Award,
  Plus,
  Download
} from 'lucide-react';
import {
  CurriculumProgram,
  TeacherScheduleSlot,
  TeachingSupervisionRecord,
  DigitalLibraryAndResearch
} from '../../types/phase3Schema';
import { User } from '../../types/schema';

interface Prompt11AcademicViewProps {
  programs: CurriculumProgram[];
  slots: TeacherScheduleSlot[];
  supervisions: TeachingSupervisionRecord[];
  libraryItems: DigitalLibraryAndResearch[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt11AcademicView: React.FC<Prompt11AcademicViewProps> = ({
  programs,
  slots,
  supervisions,
  libraryItems,
  onRefresh,
  onShowToast
}) => {
  const [selectedSlotForSubstitute, setSelectedSlotForSubstitute] = useState<TeacherScheduleSlot | null>(null);
  const [substituteTeacher, setSubstituteTeacher] = useState('อาจารย์ศิรประภา ดาต้า');
  const [substituteReason, setSubstituteReason] = useState('ติดภารกิจราชการวิทยาลัยและประชุม อบจ.ระยอง');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isSupervisionModalOpen, setIsSupervisionModalOpen] = useState(false);
  const [teacherName, setTeacherName] = useState('อาจารย์ธีรภัทร ยานยนต์');
  const [courseName, setCourseName] = useState('งานระบบส่งกำลังยานยนต์และระบบขับเคลื่อนไฟฟ้า');
  const [activeDeliveryScore, setActiveDeliveryScore] = useState('10');
  const [feedback, setFeedback] = useState('จัดกิจกรรมการเรียนรู้แบบ Active Learning ดีเด่น ผู้เรียนได้ลงมือปฏิบัติจริง');

  const handleSubstitute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlotForSubstitute) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/operations/academic/substitute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot_id: selectedSlotForSubstitute.id,
          substitute_teacher_name: substituteTeacher,
          substitute_reason: substituteReason
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setSelectedSlotForSubstitute(null);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถแจ้งสอนแทนได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSupervision = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/operations/academic/supervision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacher_name: teacherName,
          course_name: courseName,
          rubric_scores: {
            lesson_planning: 10,
            active_learning_delivery: Number(activeDeliveryScore),
            classroom_management: 9,
            media_technology_use: 10,
            learning_assessment: 9
          },
          feedback_notes: feedback
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsSupervisionModalOpen(false);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถบันทึกผลการนิเทศได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 7 Majors Curriculum Grid */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold">
                Prompt 11
              </span>
              <h3 className="text-base font-bold text-slate-900">หลักสูตรสถานศึกษา หมวดวิชา 7 สาขา (มาตรฐานอาชีวะ EEC)</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              แผนการเรียนรายสาขาวิชา เชื่อมโยงมาตรฐานคุณวุฒิวิชาชีพ (TPQI) และสถาบันมาตรฐานอุตสาหกรรม
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {programs.map((prog) => (
            <div
              key={prog.id}
              className="bg-slate-50 border border-slate-200 hover:border-blue-300 rounded-xl p-3.5 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {prog.branch_code}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-600">
                    {prog.level === 'High_Vocational' ? 'ปวส.' : 'ปวช.'}
                  </span>
                </div>
                <h5 className="text-xs font-bold text-slate-900 mt-2 leading-tight">{prog.branch_name_th}</h5>
                <div className="text-[11px] text-slate-600 mt-1 line-clamp-2">{prog.standards_accreditation}</div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between text-[11px]">
                <span className="text-slate-600">{prog.total_credits} หน่วยกิต</span>
                <span className="text-emerald-700 font-mono font-bold">{prog.active_students_count} คน</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Timetable & Substitute Teaching */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-indigo-600" />
              <span>ตารางสอนครู / ห้องปฏิบัติการ & ระบบแจ้งสอนแทนออนไลน์</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              ตารางเรียนภาคปฏิบัติห้อง Lab EEC แจ้งสอนแทนและแลกคาบเรียนออนไลน์แบบ Real-time
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {slots.map((s) => (
            <div
              key={s.id}
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded">
                    วัน{s.day_of_week} ({s.period_time})
                  </span>
                  {s.is_substituted ? (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      แจ้งสอนแทนแล้ว
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      สอนตามปกติ
                    </span>
                  )}
                </div>

                <div className="text-xs font-mono font-semibold text-sky-700 mt-2">{s.course_code}</div>
                <h5 className="text-sm font-bold text-slate-900 mt-0.5">{s.course_name}</h5>

                <div className="text-xs text-slate-600 mt-2 space-y-1">
                  <div>ผู้สอน: <span className="text-slate-900 font-medium">{s.teacher_name}</span></div>
                  <div>ห้องเรียน/แล็บ: <span className="text-slate-900 font-medium">{s.classroom_lab}</span></div>
                  <div>กลุ่มผู้เรียน: <span className="text-slate-900 font-medium">{s.student_group}</span></div>
                </div>

                {s.is_substituted && (
                  <div className="mt-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    <span className="font-bold">ผู้สอนแทน:</span> {s.substitute_teacher_name}
                    <div className="text-[11px] text-amber-800 mt-0.5">{s.substitute_reason}</div>
                  </div>
                )}
              </div>

              {!s.is_substituted && (
                <button
                  onClick={() => setSelectedSlotForSubstitute(s)}
                  className="mt-4 w-full py-1.5 rounded-lg bg-white hover:bg-amber-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border border-slate-300"
                >
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>แจ้งสอนแทน / แลกคาบ</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Teaching Supervision & Digital Library */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Supervision */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-600" />
              <span>งานนิเทศการจัดการเรียนรู้ (Rubric Scores)</span>
            </h4>
            <button
              onClick={() => setIsSupervisionModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>บันทึกนิเทศใหม่</span>
            </button>
          </div>

          <div className="space-y-3">
            {supervisions.map((sup) => (
              <div key={sup.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-emerald-700">{sup.supervision_code}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {sup.rating === 'EXCELLENT' ? 'ดีเด่น (Excellent)' : 'ดีมาก'} ({sup.total_score}/50)
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-900">{sup.teacher_name}</div>
                <div className="text-[11px] text-slate-600">{sup.course_name}</div>
                <p className="text-[11px] text-slate-700 italic bg-white p-2.5 rounded-lg border border-slate-200">
                  &quot;{sup.feedback_notes}&quot;
                </p>
                <div className="text-[11px] text-slate-500 flex justify-between pt-1">
                  <span>ผู้นิเทศ: {sup.supervisor_name}</span>
                  <span>วันที่: {sup.observation_date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Digital Library & Classroom Research */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-600" />
              <span>ห้องสมุดดิจิทัล & คลังงานวิจัยในชั้นเรียน</span>
            </h4>
          </div>

          <div className="space-y-3">
            {libraryItems.map((item) => (
              <div key={item.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                    {item.item_type === 'CLASSROOM_RESEARCH' ? 'วิจัยในชั้นเรียน' : 'E-Book / ตำรา'}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">{item.doi_or_call_number}</span>
                </div>
                <div className="text-xs font-bold text-slate-900 leading-tight">{item.title}</div>
                <div className="text-[11px] text-slate-600">ผู้แต่ง/คณะวิจัย: {item.author} ({item.published_year})</div>
                <p className="text-[11px] text-slate-600 line-clamp-2">{item.abstract}</p>

                <div className="pt-2 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">ดาวน์โหลดแล้ว {item.download_count} ครั้ง</span>
                  <button
                    onClick={() => onShowToast(`เปิดดูเอกสารวิจัย ${item.doi_or_call_number} ในคลังสถาบันสำเร็จ`)}
                    className="text-xs text-sky-700 hover:text-sky-800 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ดาวน์โหลด PDF</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal: Substitute Teacher */}
      {selectedSlotForSubstitute && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              <span>แจ้งสอนแทน / แลกคาบสอน</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              วิชา: <span className="text-slate-900 font-bold">{selectedSlotForSubstitute.course_name}</span>
            </p>

            <form onSubmit={handleSubstitute} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่ออาจารย์ผู้สอนแทน</label>
                <input
                  type="text"
                  required
                  value={substituteTeacher}
                  onChange={(e) => setSubstituteTeacher(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">เหตุผลในการสอนแทน</label>
                <textarea
                  rows={2}
                  required
                  value={substituteReason}
                  onChange={(e) => setSubstituteReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedSlotForSubstitute(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {isSubmitting ? 'กำลังบันทึก...' : 'ยืนยันแจ้งสอนแทน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Teaching Supervision */}
      {isSupervisionModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600" />
              <span>บันทึกผลการนิเทศการจัดการเรียนรู้</span>
            </h4>

            <form onSubmit={handleSupervision} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่ออาจารย์ผู้รับการนิเทศ</label>
                <input
                  type="text"
                  required
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">รายวิชา</label>
                <input
                  type="text"
                  required
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  คะแนนการจัดกิจกรรมแบบ Active Learning (เต็ม 10)
                </label>
                <input
                  type="number"
                  max="10"
                  min="1"
                  required
                  value={activeDeliveryScore}
                  onChange={(e) => setActiveDeliveryScore(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ข้อคิดเห็นและข้อเสนอแนะเพื่อพัฒนา</label>
                <textarea
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSupervisionModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกคะแนนนิเทศ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
