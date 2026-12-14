/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบบริหารงานกิจการนักเรียนและปกครองอัจฉริยะ (Smart Student Discipline & Attendance)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 */

import React, { useState } from 'react';
import {
  ShieldCheck,
  Users,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Search,
  MessageSquare
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

interface SmartStudentDisciplineModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

interface DisciplineRecord {
  id: string;
  studentCode: string;
  studentName: string;
  major: string;
  violationType: string;
  deductPoints: number;
  dateStr: string;
  status: 'PENDING_PARENT' | 'RESOLVED';
}

const INITIAL_RECORDS: DisciplineRecord[] = [
  { id: 'dc-1', studentCode: '6720101001', studentName: 'นายศรายุทธ มั่นคง', major: 'ช่างยนต์ ปวช.1', violationType: 'มาสายเกินกำหนด (หลัง 08:00 น.)', deductPoints: 5, dateStr: '14 ธ.ค. 2569', status: 'RESOLVED' },
  { id: 'dc-2', studentCode: '6720204012', studentName: 'นางสาวกนกวรรณ ศรีสุข', major: 'การบัญชี ปวช.2', violationType: 'ไม่แต่งกายตามระเบียบวิทยาลัยฯ', deductPoints: 10, dateStr: '13 ธ.ค. 2569', status: 'PENDING_PARENT' }
];

export const SmartStudentDisciplineModule: React.FC<SmartStudentDisciplineModuleProps> = ({
  currentUser,
  onShowToast
}) => {
  const [records, setRecords] = useState<DisciplineRecord[]>(INITIAL_RECORDS);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [studentNameInput, setStudentNameInput] = useState('');
  const [violationInput, setViolationInput] = useState('มาสายเกินกำหนด');
  const [pointsInput, setPointsInput] = useState(5);

  const filteredRecords = records.filter(
    (r) =>
      r.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.studentCode.includes(searchQuery) ||
      r.major.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentNameInput.trim()) return;
    const newItem: DisciplineRecord = {
      id: `dc-${Date.now()}`,
      studentCode: '6720' + Math.floor(100000 + Math.random() * 900000),
      studentName: studentNameInput.trim(),
      major: 'เทคโนโลยีสารสนเทศ ปวช.1',
      violationType: violationInput,
      deductPoints: Number(pointsInput),
      dateStr: new Date().toLocaleDateString('th-TH', { dateStyle: 'medium' }),
      status: 'PENDING_PARENT'
    };
    setRecords([newItem, ...records]);
    setStudentNameInput('');
    setShowAddModal(false);
    onShowToast('บันทึกคะแนนความประพฤติและแจ้งเตือนผู้ปกครองผ่าน LINE สำเร็จ', 'success');
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/25 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-md">
              <ShieldCheck className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold tracking-wide">
                  งานกิจการนักเรียน นักศึกษา • Student Discipline & Behavior
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-amber-200 border border-white/20 text-[11px] font-mono font-bold">
                  LINE OA Parent Notifier
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                ระบบบริหารงานฝ่ายปกครองและพฤติกรรมผู้เรียนอัจฉริยะ
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • บันทึกคะแนนความประพฤติ ตรวจสอบการมาสาย และแจ้งเตือนผู้ปกครองอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>บันทึกพฤติกรรม / ตัดคะแนน</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="ค้นหาชื่อนักเรียน, รหัสนักศึกษา, หรือสาขาวิชา..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[#0F2C59]"
            />
          </div>
          <div className="text-xs text-slate-500 font-semibold">
            บันทึกพฤติกรรมทั้งหมด <span className="font-bold text-[#0F2C59]">{filteredRecords.length}</span> รายการ
          </div>
        </div>

        <div className="space-y-3">
          {filteredRecords.map((rec) => (
            <div key={rec.id} className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {rec.studentCode}
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900">{rec.studentName}</h3>
                  <span className="text-xs text-slate-500">({rec.major})</span>
                </div>
                <div className="text-xs text-slate-700 font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>พฤติกรรม: {rec.violationType} (-{rec.deductPoints} คะแนน)</span>
                  <span className="text-slate-400">• {rec.dateStr}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  rec.status === 'RESOLVED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
                }`}>
                  {rec.status === 'RESOLVED' ? 'ผู้ปกครองรับทราบแล้ว' : 'รอการติดต่อผู้ปกครอง'}
                </span>
                <button
                  type="button"
                  onClick={() => onShowToast(`ส่งข้อความแจ้งเตือนผ่าน LINE ไปยังผู้ปกครองของ ${rec.studentName} สำเร็จ`, 'success')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>แจ้ง LINE ผู้ปกครอง</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal Add */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">บันทึกพฤติกรรมและตัดคะแนนความประพฤติ</h3>
            <form onSubmit={handleCreateRecord} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 mb-1 block">ชื่อ-นามสกุล นักเรียน/นักศึกษา *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น นายอภิสิทธิ์ รักเรียน"
                  value={studentNameInput}
                  onChange={(e) => setStudentNameInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 mb-1 block">ประเภทความผิด / พฤติกรรม</label>
                <select
                  value={violationInput}
                  onChange={(e) => setViolationInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold bg-white"
                >
                  <option value="มาสายเกินกำหนด (หลัง 08:00 น.)">มาสายเกินกำหนด (หลัง 08:00 น.)</option>
                  <option value="ไม่แต่งกายตามระเบียบวิทยาลัยฯ">ไม่แต่งกายตามระเบียบวิทยาลัยฯ</option>
                  <option value="ไม่เข้าแถวเคารพธงชาติ">ไม่เข้าแถวเคารพธงชาติ</option>
                  <option value="สูบบุหรี่/บุหรี่ไฟฟ้าในสถานศึกษา">สูบบุหรี่/บุหรี่ไฟฟ้าในสถานศึกษา</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 mb-1 block">จำนวนคะแนนที่ตัด</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={pointsInput}
                  onChange={(e) => setPointsInput(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#173A73] text-white font-bold cursor-pointer"
                >
                  บันทึก & แจ้งผู้ปกครอง
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
