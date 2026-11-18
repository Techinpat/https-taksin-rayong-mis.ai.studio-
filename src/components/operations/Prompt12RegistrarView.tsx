/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 12: Registrar, e-Grading, Std 02 & Student One-Stop
 */

import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Plus,
  FileCheck2,
  Edit2
} from 'lucide-react';
import {
  StudentAdmissionRecord,
  CourseGradeRecord,
  StudentOneStopRequest
} from '../../types/phase3Schema';
import { User } from '../../types/schema';
import { Std02ApiConnectorPanel } from './Std02ApiConnectorPanel';

interface Prompt12RegistrarViewProps {
  admissions: StudentAdmissionRecord[];
  grades: CourseGradeRecord[];
  requests: StudentOneStopRequest[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt12RegistrarView: React.FC<Prompt12RegistrarViewProps> = ({
  admissions,
  grades,
  requests,
  onRefresh,
  onShowToast
}) => {
  const [selectedGradeForEdit, setSelectedGradeForEdit] = useState<CourseGradeRecord | null>(null);
  const [attendancePercent, setAttendancePercent] = useState('95');
  const [midtermScore, setMidtermScore] = useState('28');
  const [finalScore, setFinalScore] = useState('29');
  const [practicalScore, setPracticalScore] = useState('38');

  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [reqStudentCode, setReqStudentCode] = useState('6720901001');
  const [reqStudentName, setReqStudentName] = useState('นายกิตติภูมิ ทรัพย์เจริญ');
  const [reqType, setReqType] = useState<'TRANSCRIPT_ROB_01' | 'ENROLLMENT_CERTIFICATE' | 'LEAVE_OF_ABSENCE'>('TRANSCRIPT_ROB_01');
  const [reqReason, setReqReason] = useState('ขอเอกสารเพื่อสมัครขอรับทุนการศึกษาต่อ');

  const [submitting, setSubmitting] = useState(false);

  const handleUpdateGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGradeForEdit) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/registrar/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade_id: selectedGradeForEdit.id,
          attendance_percent: Number(attendancePercent),
          score_midterm: Number(midtermScore),
          score_final: Number(finalScore),
          score_practical: Number(practicalScore)
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setSelectedGradeForEdit(null);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถบันทึกเกรดได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/registrar/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_code: reqStudentCode,
          student_name: reqStudentName,
          request_type: reqType,
          reason: reqReason
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsRequestModalOpen(false);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถยื่นคำร้องได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportStd02 = () => {
    const link = document.createElement('a');
    link.href = '/api/std02/export-csv';
    link.download = 'std02_2111012101_2567_s2.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onShowToast('ส่งออกไฟล์ CSV ตามโครงสร้างฐานข้อมูล ศธ.02 สำเร็จ (Standard MoE Format 2567)');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Std 02 (ศธ.02) Bidirectional OpenAPI Gateway Panel */}
      <Std02ApiConnectorPanel onShowToast={onShowToast} onRefreshParent={onRefresh} />

      {/* Student Admissions & Std 02 Export */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                Prompt 12
              </span>
              <h3 className="text-base font-bold text-slate-900">ระบบรับสมัคร & ทะเบียนนักเรียน (โครงสร้าง ศธ.02)</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              ขึ้นทะเบียนประวัตินักศึกษา ออกรหัสประจำตัว ศธ.02 และส่งออกข้อมูลรองรับระบบ สอศ.
            </p>
          </div>
          <button
            onClick={handleExportStd02}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-2 transition cursor-pointer shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>ส่งออกข้อมูล ศธ.02 (CSV/Excel)</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase font-bold">
              <tr>
                <th className="py-2.5 px-3">เลขที่ใบสมัคร</th>
                <th className="py-2.5 px-3">รหัส ศธ.02</th>
                <th className="py-2.5 px-3">ชื่อ-นามสกุล</th>
                <th className="py-2.5 px-3">เลขบัตร ปชช. (Masked)</th>
                <th className="py-2.5 px-3">สาขาวิชาที่สมัคร</th>
                <th className="py-2.5 px-3">ระดับชั้น</th>
                <th className="py-2.5 px-3">เกรดเฉลี่ยเดิม</th>
                <th className="py-2.5 px-3">สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {admissions.map((adm) => (
                <tr key={adm.id} className="hover:bg-sky-50/40 transition">
                  <td className="py-3 px-3 font-mono font-bold text-sky-700">{adm.application_no}</td>
                  <td className="py-3 px-3 font-mono text-emerald-700 font-semibold">
                    {adm.std02_registered_code || '-'}
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-900">{adm.full_name}</td>
                  <td className="py-3 px-3 font-mono text-slate-500">{adm.citizen_id_masked}</td>
                  <td className="py-3 px-3 text-slate-700">{adm.applied_branch}</td>
                  <td className="py-3 px-3 font-medium text-slate-700">{adm.applied_level}</td>
                  <td className="py-3 px-3 font-mono text-slate-900 font-semibold">{adm.gpa_previous.toFixed(2)}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        adm.status === 'ENROLLED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      {adm.status === 'ENROLLED' ? 'ขึ้นทะเบียนแล้ว' : 'ผ่านการคัดเลือก'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* e-Grading & MS Warning Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-sky-600" />
              <span>ระบบบันทึกเวลาเรียน & ตัดเกรด (e-Grading) พร้อมตรวจจับ มส. อัตโนมัติ</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              คำนวณเกรดอัตโนมัติ แจ้งเตือนรายชื่อผู้ไม่มีสิทธิ์สอบ (มส) หากเวลาเรียนต่ำกว่า 80% และระบบยื่นคำร้องสอบแก้ตัว
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase font-bold">
              <tr>
                <th className="py-2.5 px-3">รหัสนักศึกษา</th>
                <th className="py-2.5 px-3">ชื่อ-นามสกุล</th>
                <th className="py-2.5 px-3">ห้องเรียน</th>
                <th className="py-2.5 px-3">รายวิชา</th>
                <th className="py-2.5 px-3">เวลาเรียน (%)</th>
                <th className="py-2.5 px-3">กลางภาค (30)</th>
                <th className="py-2.5 px-3">ปลายภาค (30)</th>
                <th className="py-2.5 px-3">ปฏิบัติ (40)</th>
                <th className="py-2.5 px-3">รวม (100)</th>
                <th className="py-2.5 px-3">เกรด</th>
                <th className="py-2.5 px-3 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {grades.map((g) => (
                <tr
                  key={g.id}
                  className={`hover:bg-sky-50/40 transition ${
                    g.is_ms ? 'bg-rose-50/60' : ''
                  }`}
                >
                  <td className="py-3 px-3 font-mono font-bold text-sky-700">{g.student_code}</td>
                  <td className="py-3 px-3 font-semibold text-slate-900">{g.student_name}</td>
                  <td className="py-3 px-3 text-slate-500 text-[11px]">{g.classroom}</td>
                  <td className="py-3 px-3 text-slate-700">
                    <span className="font-mono text-slate-500 mr-1.5">{g.course_code}</span>
                    <span>{g.course_name}</span>
                  </td>
                  <td className="py-3 px-3 font-mono font-bold">
                    <span
                      className={
                        g.attendance_percent < 80 ? 'text-rose-600 font-bold' : 'text-emerald-700'
                      }
                    >
                      {g.attendance_percent.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-700">{g.score_midterm}</td>
                  <td className="py-3 px-3 font-mono text-slate-700">{g.score_final}</td>
                  <td className="py-3 px-3 font-mono text-slate-700">{g.score_practical}</td>
                  <td className="py-3 px-3 font-mono font-bold text-slate-900">{g.total_score}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`text-xs font-bold font-mono px-2 py-0.5 rounded border ${
                        g.is_ms
                          ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {g.grade_letter}
                    </span>
                    {g.is_ms && (
                      <span className="text-[10px] text-rose-600 font-semibold block mt-0.5">
                        ขาดเรียนเกิน 20%
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={() => {
                        setSelectedGradeForEdit(g);
                        setAttendancePercent(String(g.attendance_percent));
                        setMidtermScore(String(g.score_midterm));
                        setFinalScore(String(g.score_final));
                        setPracticalScore(String(g.score_practical));
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition cursor-pointer border border-slate-300"
                    >
                      แก้ไขคะแนน
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* One-Stop Service Requests */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-indigo-600" />
              <span>ระบบ One-Stop Service นักเรียนออนไลน์ (ใบ รบ., ใบรับรอง, ลาออก, พักการเรียน)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              ยื่นคำร้องขอเอกสารสำคัญทางการศึกษาออนไลน์ พร้อมระบบยกเว้นค่าธรรมเนียมตามสวัสดิการ อบจ.ระยอง
            </p>
          </div>
          <button
            onClick={() => setIsRequestModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>ยื่นคำร้องออนไลน์ใหม่</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {requests.map((req) => (
            <div key={req.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  {req.request_no}
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {req.status === 'ISSUED_DIGITALLY' ? 'ออกเอกสารดิจิทัลแล้ว' : 'พร้อมรับเอกสาร'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-900 font-bold pt-1">
                <span>
                  {req.request_type === 'TRANSCRIPT_ROB_01'
                    ? 'ใบแสดงผลการเรียน (รบ.1 / ปพ.1)'
                    : 'ใบรับรองสถานะภาพนักศึกษา'}
                </span>
                <span className="text-emerald-700 font-mono text-[11px]">ยกเว้นค่าธรรมเนียม (ฟรี)</span>
              </div>

              <div className="text-xs text-slate-600">
                ผู้ยื่น: <span className="text-slate-900 font-semibold">{req.student_name}</span> ({req.student_code})
              </div>
              <div className="text-[11px] text-slate-600 italic bg-white p-2.5 rounded-lg border border-slate-200">
                เหตุผล: {req.reason}
              </div>

              <div className="pt-2 flex justify-between items-center text-[11px] text-slate-500">
                <span>ยื่นเมื่อ: {new Date(req.requested_at).toLocaleDateString('th-TH')}</span>
                <button
                  onClick={() => onShowToast(`ดาวน์โหลดเอกสารดิจิทัลคำร้อง ${req.request_no} สำเร็จ (มีลายน้ำระบบ)`)}
                  className="text-xs text-indigo-700 hover:text-indigo-800 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ดาวน์โหลดไฟล์ PDF</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal: Edit Grade */}
      {selectedGradeForEdit && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Edit2 className="w-5 h-5 text-sky-600" />
              <span>แก้ไขคะแนน & บันทึกเวลาเรียน (e-Grading)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              นักศึกษา: <span className="text-slate-900 font-bold">{selectedGradeForEdit.student_name}</span>
            </p>

            <form onSubmit={handleUpdateGrade} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ร้อยละของเวลาเรียน (ต่ำกว่า 80% ติด มส อัตโนมัติ)
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={attendancePercent}
                  onChange={(e) => setAttendancePercent(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">กลางภาค (30)</label>
                  <input
                    type="number"
                    max="30"
                    min="0"
                    required
                    value={midtermScore}
                    onChange={(e) => setMidtermScore(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">ปลายภาค (30)</label>
                  <input
                    type="number"
                    max="30"
                    min="0"
                    required
                    value={finalScore}
                    onChange={(e) => setFinalScore(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">ปฏิบัติ (40)</label>
                  <input
                    type="number"
                    max="40"
                    min="0"
                    required
                    value={practicalScore}
                    onChange={(e) => setPracticalScore(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedGradeForEdit(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'คำนวณและตัดเกรด'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New One-Stop Request */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-indigo-600" />
              <span>ยื่นคำร้อง One-Stop Service นักเรียน</span>
            </h4>

            <form onSubmit={handleCreateRequest} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">รหัสนักศึกษา</label>
                <input
                  type="text"
                  required
                  value={reqStudentCode}
                  onChange={(e) => setReqStudentCode(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  required
                  value={reqStudentName}
                  onChange={(e) => setReqStudentName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภทคำร้อง</label>
                <select
                  value={reqType}
                  onChange={(e) =>
                    setReqType(
                      e.target.value as 'TRANSCRIPT_ROB_01' | 'ENROLLMENT_CERTIFICATE' | 'LEAVE_OF_ABSENCE'
                    )
                  }
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                >
                  <option value="TRANSCRIPT_ROB_01">ใบแสดงผลการเรียน (รบ.1 / ปพ.1)</option>
                  <option value="ENROLLMENT_CERTIFICATE">ใบรับรองการเป็นนักศึกษา</option>
                  <option value="LEAVE_OF_ABSENCE">คำร้องขอพักการเรียน</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">เหตุผลในการขอ</label>
                <textarea
                  rows={2}
                  required
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRequestModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังยื่นคำร้อง...' : 'ยืนยันยื่นคำร้อง'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
