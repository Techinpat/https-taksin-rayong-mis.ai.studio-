/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 13: Quality Assurance (SAR/IQA/EQA) & Dual Vocational Internship
 */

import React, { useState } from 'react';
import {
  Award,
  Building2,
  Smartphone,
  Plus,
  CheckCircle2,
  Star
} from 'lucide-react';
import {
  SarQualityIndicator,
  InternshipPartnerCompany,
  StudentInternshipLogbook
} from '../../types/phase3Schema';
import { User } from '../../types/schema';

interface Prompt13QualityInternshipViewProps {
  indicators: SarQualityIndicator[];
  companies: InternshipPartnerCompany[];
  logbooks: StudentInternshipLogbook[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt13QualityInternshipView: React.FC<Prompt13QualityInternshipViewProps> = ({
  indicators,
  companies,
  logbooks,
  onRefresh,
  onShowToast
}) => {
  const [selectedLogbookForEntry, setSelectedLogbookForEntry] = useState<StudentInternshipLogbook | null>(null);
  const [taskDesc, setTaskDesc] = useState('ตรวจสอบและโปรแกรมแขนกลอุตสาหกรรมในสายการผลิตชิ้นส่วนยานยนต์');
  const [mentorComment, setMentorComment] = useState('ปฏิบัติงานได้ถูกต้องตามระเบียบความปลอดภัยโรงงาน');
  const [submitting, setSubmitting] = useState(false);

  const handleAddLogbook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLogbookForEntry) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/quality/logbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          logbook_id: selectedLogbookForEntry.id,
          task_description: taskDesc,
          supervisor_comment: mentorComment
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setSelectedLogbookForEntry(null);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถบันทึก Logbook ได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* SAR Quality Assurance Indicators */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[11px] font-bold">
                Prompt 13
              </span>
              <h3 className="text-base font-bold text-slate-900">คลังหลักฐาน SAR & ตัวชี้วัดประกันคุณภาพ (IQA / สมศ.)</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              ดึงสถิติผลการเรียนจาก e-Grading และผลโครงการ M&E มาประกอบรายงานประกันคุณภาพภายในและภายนอกอัตโนมัติ
            </p>
          </div>
          <button
            onClick={() => onShowToast('ประมวลผลและสร้างรายงาน SAR ประจำปี 2567 สังเคราะห์จากทุกโมดูลสำเร็จ')}
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Award className="w-4 h-4" />
            <span>ประมวลผลรายงาน SAR อัตโนมัติ</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {indicators.map((ind) => (
            <div
              key={ind.id}
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                    {ind.indicator_code}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {ind.status === 'EXCEEDED' ? 'เกินเป้าหมาย' : 'บรรลุเป้าหมาย'}
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 font-semibold mt-2">{ind.standard_title}</div>
                <h5 className="text-xs font-bold text-slate-900 mt-1 leading-snug">{ind.indicator_name}</h5>

                <div className="mt-3 p-2.5 rounded-lg bg-white border border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">เกณฑ์เป้าหมาย:</span>
                    <span className="font-mono text-slate-800 font-semibold">{ind.target_benchmark}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-800">ผลการประเมินจริง:</span>
                    <span className="font-mono text-emerald-700">{ind.actual_result}</span>
                  </div>
                </div>

                <div className="mt-2.5 text-[11px] text-slate-500">
                  <span className="text-slate-600 font-medium">ซิงค์อัตโนมัติจาก:</span> {ind.auto_synced_from}
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-200 flex justify-between items-center text-[11px]">
                <span className="text-slate-600">หลักฐาน {ind.evidence_doc_count} ฉบับ</span>
                <span className="text-purple-700 font-bold font-mono">ระดับคุณภาพ {ind.evaluation_score}/5</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Internship Enterprises & Student Logbooks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Partner Companies */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-sky-600" />
              <span>ฐานข้อมูลสถานประกอบการทวิภาคี (MOU ระยอง & EEC)</span>
            </h4>
          </div>

          <div className="space-y-3">
            {companies.map((comp) => (
              <div key={comp.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold text-slate-900 leading-tight">{comp.company_name}</h5>
                  <div className="flex items-center gap-1 text-amber-600 font-mono text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    <span>{comp.rating_score}</span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-600">{comp.industry_sector} • {comp.location}</div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-[11px]">
                  <div>
                    <span className="text-slate-500 block text-[10px]">ความจุที่รับ:</span>
                    <span className="text-slate-900 font-mono font-semibold">{comp.current_interns_count}/{comp.active_interns_capacity} คน</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">เบี้ยเลี้ยง:</span>
                    <span className="text-emerald-700 font-mono font-semibold">฿{comp.stipend_daily}/วัน</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">ลงนาม MOU:</span>
                    <span className="text-slate-700 font-mono">{comp.mou_signed_date}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Student Mobile Logbook Simulator */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-600" />
              <span>สมุดบันทึกการฝึกงานรายวัน (Mobile Logbook & หนังสือส่งตัว)</span>
            </h4>
          </div>

          <div className="space-y-3">
            {logbooks.map((log) => (
              <div key={log.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900">{log.student_name}</span>
                    <span className="text-[11px] text-slate-500 ml-2 font-mono">({log.student_code})</span>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    อยู่ระหว่างฝึกงาน ({log.daily_logs_count} วัน)
                  </span>
                </div>

                <div className="text-xs text-slate-700">
                  สถานที่ฝึก: <span className="font-bold text-slate-900">{log.company_name}</span>
                </div>
                <div className="text-[11px] text-sky-700 font-mono font-semibold">
                  เลขที่หนังสือส่งตัว: {log.dispatch_letter_no}
                </div>

                {/* Mobile Log Preview */}
                <div className="bg-white p-3 rounded-lg border border-slate-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>บันทึกล่าสุด: {log.last_log_entry.date}</span>
                    <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>ครูพี่เลี้ยงตรวจแล้ว</span>
                    </span>
                  </div>
                  <p className="text-slate-800">{log.last_log_entry.task_description}</p>
                  {log.last_log_entry.supervisor_comment && (
                    <div className="text-[11px] text-emerald-700 italic pt-1 border-t border-slate-100">
                      ความเห็นพี่เลี้ยง: {log.last_log_entry.supervisor_comment}
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center pt-1">
                  <div className="text-[11px] text-slate-600">
                    คะแนนประเมินสถานประกอบการ: <span className="text-emerald-700 font-bold font-mono">{log.evaluation_mentor_score}/100</span>
                  </div>
                  <button
                    onClick={() => setSelectedLogbookForEntry(log)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>บันทึก Logbook ประจำวัน</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal: New Logbook Entry */}
      {selectedLogbookForEntry && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-emerald-600" />
              <span>บันทึกการฝึกงานรายวัน (Daily Logbook)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              นักศึกษา: <span className="text-slate-900 font-bold">{selectedLogbookForEntry.student_name}</span> ({selectedLogbookForEntry.company_name})
            </p>

            <form onSubmit={handleAddLogbook} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ภาระงาน/สิ่งที่ได้เรียนรู้ประจำวัน
                </label>
                <textarea
                  rows={3}
                  required
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ข้อเสนอแนะของพี่เลี้ยงในสถานประกอบการ
                </label>
                <textarea
                  rows={2}
                  value={mentorComment}
                  onChange={(e) => setMentorComment(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedLogbookForEntry(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'บันทึกผ่านมือถือ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
