/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 16: MOUs, Skill Standards & Business Incubation (กลุ่มงานกลยุทธ์ฯ)
 */

import React, { useState } from 'react';
import {
  Handshake,
  Award,
  Lightbulb,
  Plus,
  FileText
} from 'lucide-react';
import {
  MouAgreement,
  SkillStandardExam,
  IncubatorProject
} from '../../types/phase3ExtendedSchema';
import { User } from '../../types/schema';

interface Prompt16StrategyMouViewProps {
  mous: MouAgreement[];
  exams: SkillStandardExam[];
  incubators: IncubatorProject[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt16StrategyMouView: React.FC<Prompt16StrategyMouViewProps> = ({
  mous,
  exams,
  incubators,
  currentUser,
  onRefresh,
  onShowToast
}) => {
  const [isNewMouModalOpen, setIsNewMouModalOpen] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerType, setPartnerType] = useState<'INDUSTRIAL_ENTERPRISE' | 'GOV_AGENCY' | 'UNIVERSITY_INSTITUTE'>('INDUSTRIAL_ENTERPRISE');
  const [expirationDate, setExpirationDate] = useState('2027-12-31');
  const [objectives, setObjectives] = useState('ร่วมมือพัฒนาหลักสูตรทวิภาคีและรับนักศึกษาฝึกงาน EEC');

  const [isIncuModalOpen, setIsIncuModalOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [branchCategory, setBranchCategory] = useState('หุ่นยนต์และปัญญาประดิษฐ์');
  const [seedFund, setSeedFund] = useState('60000');
  const [makerSpaceBooked, setMakerSpaceBooked] = useState(true);

  const [submitting, setSubmitting] = useState(false);

  const handleCreateMou = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/extended-operations/mous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partner_name: partnerName,
          partner_type: partnerType,
          expiration_date: expirationDate,
          key_objectives: objectives,
          responsible_lead: currentUser.full_name
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsNewMouModalOpen(false);
        setPartnerName('');
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถบันทึก MOU ได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateIncu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/extended-operations/incubators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_name: projectName,
          branch_category: branchCategory,
          seed_funding_amount: Number(seedFund),
          maker_space_booked: makerSpaceBooked,
          advisor_teacher: currentUser.full_name
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsIncuModalOpen(false);
        setProjectName('');
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถขึ้นทะเบียนนวัตกรรมได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* MOUs Management Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[11px] font-bold">
                Prompt 16
              </span>
              <h3 className="text-base font-bold text-slate-900">ระบบบริหารจัดการข้อตกลงความร่วมมือ (MOU) & แจ้งเตือนต่ออายุ</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              จัดเก็บสัญญา MOU วันหมดอายุ แจ้งเตือนสัญญาใกล้หมดอายุ และบันทึกกิจกรรมความร่วมมือกับสถานประกอบการ EEC
            </p>
          </div>
          <button
            onClick={() => setIsNewMouModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>ทำข้อตกลง MOU ใหม่</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {mous.map((m) => {
            const isExpiring = m.status === 'EXPIRING_SOON';
            return (
              <div
                key={m.id}
                className="bg-slate-50 border border-slate-200 hover:border-purple-300 rounded-xl p-4 flex flex-col justify-between transition"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      {m.mou_number}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        isExpiring
                          ? 'bg-amber-50 text-amber-800 border-amber-200 animate-pulse'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {isExpiring ? `ใกล้หมดอายุ (${m.days_remaining} วัน)` : 'สัญญามีผลใช้บังคับ'}
                    </span>
                  </div>

                  <h5 className="text-sm font-bold text-slate-900 mt-2 leading-tight">{m.partner_name}</h5>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2">{m.key_objectives}</p>

                  <div className="mt-3 pt-2.5 border-t border-slate-200 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                    <div>
                      <span className="text-slate-500 block text-[10px]">วันลงนาม:</span>
                      <span className="font-mono text-slate-800 font-medium">{m.signing_date}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">วันหมดอายุ:</span>
                      <span className={`font-mono font-bold ${isExpiring ? 'text-amber-700' : 'text-slate-800'}`}>
                        {m.expiration_date}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">{m.activities?.length || 0} กิจกรรมร่วม</span>
                  <button
                    onClick={() => onShowToast(`เปิดดูสัญญา MOU ${m.mou_number} เรียบร้อยแล้ว`)}
                    className="text-purple-700 hover:text-purple-800 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>ดูเอกสารสัญญา</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Skill Standard Testing Center & Business Incubator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Skill Standard Testing Center */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-600" />
              <span>ศูนย์ทดสอบฝีมือแรงงาน & มาตรฐานคุณวุฒิวิชาชีพ (TPQI)</span>
            </h4>
          </div>

          <div className="space-y-3">
            {exams.map((ex) => (
              <div key={ex.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-emerald-700">{ex.exam_code}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    เปิดรับสมัคร ({ex.registered_count}/{ex.max_seats} ที่นั่ง)
                  </span>
                </div>

                <div className="text-xs font-bold text-slate-900 leading-tight">{ex.title}</div>
                <div className="text-[11px] text-slate-600">{ex.target_standard_level}</div>

                <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-[11px] text-slate-600 font-mono">
                  <span>วันสอบ: {ex.exam_date}</span>
                  <button
                    onClick={() => onShowToast(`ส่งรายชื่อผู้เข้าสอบ ${ex.exam_code} ไปยังสถาบันคุณวุฒิวิชาชีพเรียบร้อยแล้ว`)}
                    className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer"
                  >
                    พิมพ์ใบรับรอง/ผลสอบ
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Business Incubator & Maker Space */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-600" />
              <span>ศูนย์บ่มเพาะผู้ประกอบการอาชีวะ & Maker Space</span>
            </h4>
            <button
              onClick={() => setIsIncuModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ขึ้นทะเบียนนวัตกรรม</span>
            </button>
          </div>

          <div className="space-y-3">
            {incubators.map((inc) => (
              <div key={inc.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {inc.project_code}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {inc.stage === 'COMMERCIAL_READY' ? 'พร้อมจำหน่ายเชิงพาณิชย์' : 'สร้างเครื่องต้นแบบ'}
                  </span>
                </div>

                <div className="text-xs font-bold text-slate-900 leading-tight">{inc.project_name}</div>
                <div className="text-[11px] text-slate-600">หมวด: {inc.branch_category} • ที่ปรึกษา: {inc.advisor_teacher}</div>

                <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] flex justify-between items-center">
                  <span className="text-slate-500">พื้นที่ปฏิบัติงาน:</span>
                  <span className="text-sky-700 font-semibold">{inc.maker_space_facility || 'Maker Space'}</span>
                </div>

                <div className="pt-1 flex justify-between items-center text-[11px]">
                  <span className="text-slate-600">เงินทุนหมุนเวียนคงเหลือ:</span>
                  <span className="font-mono font-bold text-emerald-700">฿{inc.current_balance.toLocaleString()} บาท</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal: New MOU */}
      {isNewMouModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Handshake className="w-5 h-5 text-purple-600" />
              <span>ทำข้อตกลงความร่วมมือ (MOU) ใหม่</span>
            </h4>

            <form onSubmit={handleCreateMou} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อสถานประกอบการ / องค์กรพันธมิตร</label>
                <input
                  type="text"
                  required
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="เช่น บริษัท เอสซีจี เคมิคอลส์ จำกัด (มหาชน)"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภทองค์กร</label>
                  <select
                    value={partnerType}
                    onChange={(e) =>
                      setPartnerType(
                        e.target.value as 'INDUSTRIAL_ENTERPRISE' | 'GOV_AGENCY' | 'UNIVERSITY_INSTITUTE'
                      )
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-purple-500 focus:bg-white"
                  >
                    <option value="INDUSTRIAL_ENTERPRISE">สถานประกอบการอุตสาหกรรม</option>
                    <option value="GOV_AGENCY">หน่วยงานภาครัฐ</option>
                    <option value="UNIVERSITY_INSTITUTE">สถาบันอุดมศึกษา/วิชาการ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">วันหมดอายุสัญญา</label>
                  <input
                    type="date"
                    required
                    value={expirationDate}
                    onChange={(e) => setExpirationDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-purple-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">วัตถุประสงค์ความร่วมมือ</label>
                <textarea
                  rows={3}
                  value={objectives}
                  onChange={(e) => setObjectives(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-purple-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewMouModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'บันทึกสัญญา MOU'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Incubator Project */}
      {isIncuModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-amber-600" />
              <span>ขึ้นทะเบียนโครงงานนวัตกรรม & จอง Maker Space</span>
            </h4>

            <form onSubmit={handleCreateIncu} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อโครงงานนวัตกรรม/สิ่งประดิษฐ์</label>
                <input
                  type="text"
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="เช่น เครื่องตรวจจับแก๊สรั่วไหลในโรงงานปิโตรเคมี"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">หมวดหมู่นวัตกรรม</label>
                  <input
                    type="text"
                    required
                    value={branchCategory}
                    onChange={(e) => setBranchCategory(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">เงินทุนตั้งต้น (บาท)</label>
                  <input
                    type="number"
                    required
                    value={seedFund}
                    onChange={(e) => setSeedFund(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="makerSpace"
                  checked={makerSpaceBooked}
                  onChange={(e) => setMakerSpaceBooked(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-0"
                />
                <label htmlFor="makerSpace" className="text-xs text-slate-700">
                  จองใช้งานพื้นที่ห้อง Maker Space Lab 1 เพื่อสร้างเครื่องต้นแบบ
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsIncuModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'ขึ้นทะเบียนนวัตกรรม'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
