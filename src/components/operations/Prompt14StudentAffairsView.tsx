/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 14: Student Affairs, Discipline 2538 & Welfare
 */

import React, { useState } from 'react';
import {
  Flag,
  ShieldAlert,
  HeartHandshake,
  Plus,
  Mail
} from 'lucide-react';
import {
  FlagAssemblyDailyRecord,
  StudentDisciplineRecord,
  StudentWelfareClaim
} from '../../types/phase3Schema';
import { User } from '../../types/schema';

interface Prompt14StudentAffairsViewProps {
  flagRecords: FlagAssemblyDailyRecord[];
  disciplineRecords: StudentDisciplineRecord[];
  claims: StudentWelfareClaim[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt14StudentAffairsView: React.FC<Prompt14StudentAffairsViewProps> = ({
  flagRecords,
  disciplineRecords,
  claims,
  onRefresh,
  onShowToast
}) => {
  const [isDisciplineModalOpen, setIsDisciplineModalOpen] = useState(false);
  const [studentCode, setStudentCode] = useState('6720101015');
  const [studentName, setStudentName] = useState('นายธนาธิป เกียรติชัย');
  const [classroom, setClassroom] = useState('ปวช.2 ช่างยนต์ 1');
  const [infraction, setInfraction] = useState<'LATE_ATTENDANCE' | 'UNIFORM_VIOLATION' | 'SMOKING_SUBSTANCE' | 'QUARREL_FIGHTING'>('LATE_ATTENDANCE');
  const [demeritPoints, setDemeritPoints] = useState('10');

  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [claimStudentCode, setClaimStudentCode] = useState('6720901001');
  const [claimStudentName, setClaimStudentName] = useState('นายกิตติภูมิ ทรัพย์เจริญ');
  const [claimType, setClaimType] = useState<'ACCIDENT_INSURANCE' | 'UNIFORM_SUBSIDY' | 'BOOK_MATERIAL_SUBSIDY'>('ACCIDENT_INSURANCE');
  const [claimAmount, setClaimAmount] = useState('3200');
  const [hospitalName, setHospitalName] = useState('โรงพยาบาลระยอง');
  const [claimDesc, setClaimDesc] = useState('อุบัติเหตุหกล้มขณะเดินทาง ส่งทำแผลและรับยา');

  const [submitting, setSubmitting] = useState(false);

  const handleRecordDiscipline = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/student-affairs/discipline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_code: studentCode,
          student_name: studentName,
          classroom,
          infraction_category: infraction,
          demerit_points: Number(demeritPoints)
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsDisciplineModalOpen(false);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถตัดคะแนนความประพฤติได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/student-affairs/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_code: claimStudentCode,
          student_name: claimStudentName,
          claim_type: claimType,
          amount: Number(claimAmount),
          hospital_clinic: hospitalName,
          incident_description: claimDesc
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsClaimModalOpen(false);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถเบิกจ่ายสวัสดิการได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Daily Flag Assembly Attendance */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                Prompt 14
              </span>
              <h3 className="text-base font-bold text-slate-900">ระบบเช็คชื่อเข้าแถวหน้าเสาธงรายวัน & กิจกรรม อวท./ลูกเสือ/รด.</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              สถิติการมาแถวหน้าเสาธงรายวัน กิจกรรมสวนสนามลูกเสือวิสามัญ และนักศึกษาวิชาทหาร (รด.)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {flagRecords.map((rec) => (
            <div key={rec.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-900">วันที่: {rec.assembly_date}</span>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  มาเข้าแถว: {rec.attendance_percent.toFixed(1)}%
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center text-xs pt-1">
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500">มาเรียน (คน)</div>
                  <div className="font-bold font-mono text-emerald-700 mt-0.5">{rec.present_count}</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500">สาย (คน)</div>
                  <div className="font-bold font-mono text-amber-600 mt-0.5">{rec.late_count}</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500">ขาด (คน)</div>
                  <div className="font-bold font-mono text-rose-600 mt-0.5">{rec.absent_count}</div>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-200">
                  <div className="text-[11px] text-slate-500">ลา/ป่วย</div>
                  <div className="font-bold font-mono text-sky-700 mt-0.5">{rec.sick_count}</div>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 flex justify-between pt-1">
                <span>ครูเวร: {rec.duty_teacher}</span>
                <span className="text-slate-500">{rec.weather_condition}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Disciplinary Infractions & Parental Summons */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-600" />
              <span>งานปกครอง: ตัดคะแนนความประพฤติ (ระเบียบ ศธ. พ.ศ. 2538) & เชิญผู้ปกครอง</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              ระบบตัดคะแนนวินัยอัตโนมัติ และออกหนังสือเชิญผู้ปกครองราชการเมื่อคะแนนคงเหลือต่ำกว่า 70 คะแนน
            </p>
          </div>
          <button
            onClick={() => setIsDisciplineModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>บันทึกตัดคะแนนวินัย</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase font-bold">
              <tr>
                <th className="py-2.5 px-3">รหัสนักศึกษา</th>
                <th className="py-2.5 px-3">ชื่อ-นามสกุล</th>
                <th className="py-2.5 px-3">ห้องเรียน</th>
                <th className="py-2.5 px-3">พฤติกรรมที่กระทำผิด</th>
                <th className="py-2.5 px-3">ตัดคะแนน</th>
                <th className="py-2.5 px-3">คะแนนคงเหลือ (เต็ม 100)</th>
                <th className="py-2.5 px-3">มาตรการลงโทษตามระเบียบ ศธ.</th>
                <th className="py-2.5 px-3">หนังสือเชิญผู้ปกครอง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {disciplineRecords.map((disc) => (
                <tr key={disc.id} className="hover:bg-rose-50/30 transition">
                  <td className="py-3 px-3 font-mono font-bold text-sky-700">{disc.student_code}</td>
                  <td className="py-3 px-3 font-semibold text-slate-900">{disc.student_name}</td>
                  <td className="py-3 px-3 text-slate-700">{disc.classroom}</td>
                  <td className="py-3 px-3 text-slate-700">
                    {disc.infraction_category === 'LATE_ATTENDANCE'
                      ? 'มาสายสะสมต่อเนื่อง'
                      : disc.infraction_category === 'UNIFORM_VIOLATION'
                      ? 'แต่งกายผิดระเบียบ'
                      : 'พฤติกรรมไม่เหมาะสม'}
                  </td>
                  <td className="py-3 px-3 font-mono text-rose-600 font-bold">-{disc.demerit_points}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`font-mono font-bold px-2 py-0.5 rounded border ${
                        disc.remaining_points < 70
                          ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                          : 'bg-slate-50 text-slate-900 border-slate-200'
                      }`}
                    >
                      {disc.remaining_points} คะแนน
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <span className="text-[11px] font-semibold text-slate-700">
                      {disc.disciplinary_action === 'PARENT_SUMMONS'
                        ? 'ทำทัณฑ์บน & เชิญผู้ปกครอง'
                        : 'ตักเตือนเป็นลายลักษณ์อักษร'}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    {disc.parental_letter_issued ? (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1 w-max">
                        <Mail className="w-3 h-3 text-rose-600" />
                        <span>ออกหนังสือเชิญแล้ว ({disc.parental_letter_no})</span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Welfare & Accident Insurance Claims */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-emerald-600" />
              <span>ระบบสวัสดิการนักเรียน & ประกันอุบัติเหตุ (อบจ.ระยอง)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              ทะเบียนเบิกจ่ายเงินอุดหนุนเครื่องแบบ/อุปกรณ์ และติดตามเคลมค่ารักษาพยาบาลจากอุบัติเหตุ
            </p>
          </div>
          <button
            onClick={() => setIsClaimModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>เบิกจ่ายสวัสดิการ / เคลมประกัน</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {claims.map((clm) => (
            <div key={clm.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{clm.student_name} ({clm.student_code})</span>
                <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-xs">
                  ฿{clm.amount.toLocaleString()}
                </span>
              </div>

              <div className="text-xs text-sky-700 font-semibold">
                ประเภท: {clm.claim_type === 'ACCIDENT_INSURANCE' ? 'ประกันอุบัติเหตุและรักษาพยาบาล' : 'เงินอุดหนุนเครื่องแบบ/อุปกรณ์'}
              </div>

              <div className="text-[11px] text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200">
                {clm.incident_description}
                {clm.hospital_clinic && (
                  <div className="text-slate-500 text-[11px] mt-0.5">สถานพยาบาล: {clm.hospital_clinic}</div>
                )}
              </div>

              <div className="pt-2 flex justify-between items-center text-[11px] text-slate-500 font-mono">
                <span>เลขที่เบิกจ่าย: {clm.pao_receipt_no}</span>
                <span className="text-emerald-700 font-semibold">โอนจ่ายสำเร็จ ({clm.disbursement_date})</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal: Discipline Point Deduction */}
      {isDisciplineModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-600" />
              <span>บันทึกตัดคะแนนความประพฤติ (ศธ. 2538)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              หากคะแนนคงเหลือต่ำกว่า 70 คะแนน ระบบจะออกหนังสือเชิญผู้ปกครองอัตโนมัติ
            </p>

            <form onSubmit={handleRecordDiscipline} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">รหัสนักเรียน</label>
                <input
                  type="text"
                  required
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ห้องเรียน</label>
                <input
                  type="text"
                  required
                  value={classroom}
                  onChange={(e) => setClassroom(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภทการกระทำผิด</label>
                  <select
                    value={infraction}
                    onChange={(e) =>
                      setInfraction(
                        e.target.value as
                          | 'LATE_ATTENDANCE'
                          | 'UNIFORM_VIOLATION'
                          | 'SMOKING_SUBSTANCE'
                          | 'QUARREL_FIGHTING'
                      )
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                  >
                    <option value="LATE_ATTENDANCE">มาสายสะสมต่อเนื่อง</option>
                    <option value="UNIFORM_VIOLATION">แต่งกายผิดระเบียบ</option>
                    <option value="SMOKING_SUBSTANCE">บุหรี่/สารเสพติด</option>
                    <option value="QUARREL_FIGHTING">ทะเลาะวิวาท</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">คะแนนที่ตัด</label>
                  <input
                    type="number"
                    required
                    value={demeritPoints}
                    onChange={(e) => setDemeritPoints(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDisciplineModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'ตัดคะแนนความประพฤติ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Welfare Claim */}
      {isClaimModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-emerald-600" />
              <span>เบิกจ่ายสวัสดิการ / เคลมประกันอุบัติเหตุ</span>
            </h4>

            <form onSubmit={handleRecordClaim} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">รหัสนักศึกษา</label>
                <input
                  type="text"
                  required
                  value={claimStudentCode}
                  onChange={(e) => setClaimStudentCode(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  required
                  value={claimStudentName}
                  onChange={(e) => setClaimStudentName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภทสวัสดิการ</label>
                  <select
                    value={claimType}
                    onChange={(e) =>
                      setClaimType(
                        e.target.value as 'ACCIDENT_INSURANCE' | 'UNIFORM_SUBSIDY' | 'BOOK_MATERIAL_SUBSIDY'
                      )
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    <option value="ACCIDENT_INSURANCE">ประกันอุบัติเหตุ</option>
                    <option value="UNIFORM_SUBSIDY">เงินอุดหนุนเครื่องแบบ</option>
                    <option value="BOOK_MATERIAL_SUBSIDY">เงินอุดหนุนอุปกรณ์การเรียน</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">จำนวนเงิน (บาท)</label>
                  <input
                    type="number"
                    required
                    value={claimAmount}
                    onChange={(e) => setClaimAmount(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">สถานพยาบาล (กรณีอุบัติเหตุ)</label>
                <input
                  type="text"
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">รายละเอียดการเบิกจ่าย</label>
                <textarea
                  rows={2}
                  value={claimDesc}
                  onChange={(e) => setClaimDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsClaimModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'อนุมัติการเบิกจ่าย'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
