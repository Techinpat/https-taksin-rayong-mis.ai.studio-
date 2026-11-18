/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 9: Projects, Planning & M&E
 */

import React, { useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Target,
  Download,
  BookOpen,
  ClipboardCheck
} from 'lucide-react';
import { StrategicPlan, ProjectProposal } from '../../types/phase3Schema';
import { User } from '../../types/schema';

interface Prompt9ProjectsViewProps {
  plans: StrategicPlan[];
  projects: ProjectProposal[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt9ProjectsView: React.FC<Prompt9ProjectsViewProps> = ({
  plans,
  projects,
  onRefresh,
  onShowToast
}) => {
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [selectedProjectForReport, setSelectedProjectForReport] = useState<ProjectProposal | null>(null);

  // Form states
  const [newTitle, setNewTitle] = useState('');
  const [newBudget, setNewBudget] = useState('350000');
  const [newTargetParticipants, setNewTargetParticipants] = useState('100');
  const [newAlignment, setNewAlignment] = useState('ยุทธศาสตร์ที่ 1: พัฒนากำลังคนสู่มาตรฐานอุตสาหกรรมเป้าหมาย S-Curve');
  const [submitting, setSubmitting] = useState(false);

  // M&E Report states
  const [actualParticipants, setActualParticipants] = useState('105');
  const [spentBudget, setSpentBudget] = useState('342000');
  const [satisfactionScore, setSatisfactionScore] = useState('4.80');
  const [obstaclesSummary, setObstaclesSummary] = useState('');

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          allocated_budget: Number(newBudget),
          target_group: 'นักศึกษา ปวช. และ ปวส. ทุกสาขาวิชา',
          target_participants: Number(newTargetParticipants),
          strategic_alignment: newAlignment,
          fiscal_year: 2567,
          module_id: 'mod-plan-01'
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsNewProjectModalOpen(false);
        setNewTitle('');
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถสร้างโครงการได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectForReport) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/operations/projects/${selectedProjectForReport.id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actual_participants: Number(actualParticipants),
          spent_budget: Number(spentBudget),
          satisfaction_score: Number(satisfactionScore),
          obstacles_summary: obstaclesSummary || 'การดำเนินโครงการเป็นไปตามวัตถุประสงค์ทุกประการ'
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setSelectedProjectForReport(null);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถส่งรายงานได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Strategic Plans Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs relative overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 flex-shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                    {plan.plan_type === '5_YEAR_DEVELOPMENT' ? 'แผนพัฒนา 5 ปี' : 'แผนปฏิบัติการประจำปี'}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">{plan.title}</h4>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg flex-shrink-0">
                ฿{(plan.total_budget / 1000000).toFixed(1)} ล้านบาท
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-3 line-clamp-2 italic">
              &quot;{plan.vision}&quot;
            </p>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>{plan.milestones_count} ตัวชี้วัดเป้าหมาย</span>
              <span className="text-slate-600 font-semibold">ปีงบประมาณ {plan.fiscal_year}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Projects List Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-bold">
                Prompt 9
              </span>
              <h3 className="text-base font-bold text-slate-900">ระบบยื่นขออนุมัติโครงการ & ติดตามประเมินผล (M&E)</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              ออกรหัสโครงการ (Project Code) ตรวจสอบความสอดคล้องยุทธศาสตร์ อบจ.ระยอง และจัดเก็บรายงานสรุปผล
            </p>
          </div>
          <button
            onClick={() => setIsNewProjectModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white font-semibold text-xs flex items-center gap-2 shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>ยื่นขออนุมัติโครงการใหม่</span>
          </button>
        </div>

        {/* Projects Cards */}
        <div className="space-y-3">
          {projects.map((prj) => {
            const isCompleted = prj.status === 'REPORT_SUBMITTED' || prj.status === 'COMPLETED';
            return (
              <div
                key={prj.id}
                className="bg-slate-50 border border-slate-200 hover:border-sky-300 rounded-xl p-4 transition-all"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                        {prj.project_code}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                          prj.status === 'REPORT_SUBMITTED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : prj.status === 'IN_PROGRESS'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {prj.status === 'REPORT_SUBMITTED'
                          ? 'ส่งรายงาน M&E แล้ว'
                          : prj.status === 'IN_PROGRESS'
                          ? 'กำลังดำเนินการ'
                          : 'อนุมัติแล้ว'}
                      </span>
                      <span className="text-xs text-slate-600">• ผู้เสนอ: {prj.proposer_name}</span>
                    </div>
                    <h5 className="text-sm font-bold text-slate-900">{prj.title}</h5>
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-slate-500" />
                      <span>{prj.strategic_alignment}</span>
                    </div>
                  </div>

                  {/* Budget & Participants Info */}
                  <div className="flex flex-wrap items-center gap-6 text-xs border-y lg:border-y-0 lg:border-l border-slate-200 py-2 lg:py-0 lg:pl-6">
                    <div>
                      <div className="text-[11px] text-slate-500 uppercase font-semibold">งบประมาณโครงการ</div>
                      <div className="font-mono font-bold text-slate-900">
                        ฿{prj.allocated_budget.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        เบิกจ่ายจริง: ฿{prj.spent_budget.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 uppercase font-semibold">กลุ่มเป้าหมาย (คน)</div>
                      <div className="font-mono font-bold text-slate-900">
                        {prj.actual_participants > 0 ? prj.actual_participants : prj.target_participants} / {prj.target_participants}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-medium">
                        {prj.satisfaction_score ? `ความพึงพอใจ: ${prj.satisfaction_score}/5.0` : 'รอดำเนินการประเมิน'}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      {!isCompleted ? (
                        <button
                          onClick={() => {
                            setSelectedProjectForReport(prj);
                            setActualParticipants(String(prj.target_participants + 5));
                            setSpentBudget(String(Math.round(prj.allocated_budget * 0.95)));
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>ส่งผล M&E</span>
                        </button>
                      ) : (
                        <a
                          href={prj.final_report_doc_url || '#'}
                          onClick={(e) => {
                            e.preventDefault();
                            onShowToast(`ดาวน์โหลดรายงานสรุป M&E โครงการ ${prj.project_code} เรียบร้อยแล้ว (Digital Repository)`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>คลังรายงาน PDF</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* KPIs pills */}
                {prj.kpis && prj.kpis.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-slate-500 font-semibold">ตัวชี้วัด (KPIs):</span>
                    {prj.kpis.map((kpi, idx) => (
                      <span
                        key={idx}
                        className={`text-[11px] px-2 py-0.5 rounded-md border flex items-center gap-1 ${
                          kpi.achieved
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {kpi.achieved && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                        <span>{kpi.indicator} ({kpi.actual})</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal: New Project Proposal */}
      {isNewProjectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-5 h-5 text-sky-600" />
              <span>ยื่นขออนุมัติโครงการใหม่ (สร้างรหัสอัตโนมัติ)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              ระบบจะตรวจสอบความสอดคล้องกับแผนพัฒนา 5 ปี และบันทึกธุรกรรม Decoupled Record
            </p>

            <form onSubmit={handleCreateProject} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อโครงการ</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="เช่น โครงการเสริมสร้างทักษะ AI Cloud สำหรับบุคลากร อบจ.ระยอง"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">งบประมาณที่ขอ (บาท)</label>
                  <input
                    type="number"
                    required
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">เป้าหมายผู้เข้าร่วม (คน)</label>
                  <input
                    type="number"
                    required
                    value={newTargetParticipants}
                    onChange={(e) => setNewTargetParticipants(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ยุทธศาสตร์ความสอดคล้อง</label>
                <select
                  value={newAlignment}
                  onChange={(e) => setNewAlignment(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                >
                  <option value="ยุทธศาสตร์ที่ 1: พัฒนากำลังคนสู่มาตรฐานอุตสาหกรรมเป้าหมาย S-Curve">
                    ยุทธศาสตร์ที่ 1: กำลังคนอุตสาหกรรม EEC
                  </option>
                  <option value="ยุทธศาสตร์ที่ 2: เสริมสร้างความเป็นเลิศทางวิชาชีพและนวัตกรรม">
                    ยุทธศาสตร์ที่ 2: ความเป็นเลิศทางวิชาชีพ
                  </option>
                  <option value="ยุทธศาสตร์ที่ 3: ปฏิรูประบบการบริหารจัดการภาครัฐด้วยนวัตกรรมดิจิทัล">
                    ยุทธศาสตร์ที่ 3: ดิจิทัลเพื่อการศึกษา
                  </option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewProjectModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'ยื่นขออนุมัติโครงการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: M&E Report Submission */}
      {selectedProjectForReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-amber-600" />
              <span>ส่งรายงานสรุปผล M&E: {selectedProjectForReport.project_code}</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              บันทึกผลการดำเนินงาน ผู้เข้าร่วมจริง ความพึงพอใจ และปัญหาอุปสรรคเข้าคลังเอกสาร
            </p>

            <form onSubmit={handleSubmitReport} className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ผู้เข้าร่วมจริง (คน)</label>
                  <input
                    type="number"
                    required
                    value={actualParticipants}
                    onChange={(e) => setActualParticipants(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">งบประมาณที่ใช้จริง (บาท)</label>
                  <input
                    type="number"
                    required
                    value={spentBudget}
                    onChange={(e) => setSpentBudget(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  คะแนนประเมินความพึงพอใจเฉลี่ย (เต็ม 5.00)
                </label>
                <input
                  type="number"
                  step="0.01"
                  max="5"
                  min="1"
                  required
                  value={satisfactionScore}
                  onChange={(e) => setSatisfactionScore(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ปัญหา อุปสรรค และข้อเสนอแนะ</label>
                <textarea
                  rows={3}
                  value={obstaclesSummary}
                  onChange={(e) => setObstaclesSummary(e.target.value)}
                  placeholder="ระบุข้อจำกัดหรือปัญหาในการดำเนินกิจกรรมเพื่อนำไปปรับปรุงในรอบถัดไป"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedProjectForReport(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังส่งข้อมูล...' : 'ส่งรายงานเข้าคลังดิจิทัล'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
