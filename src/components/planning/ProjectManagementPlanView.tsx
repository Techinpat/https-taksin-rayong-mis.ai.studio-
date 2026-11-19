/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบบริหารจัดการโครงการ (Project Management)
 * กลุ่มงานแผนงานและงบประมาณ — ฟอร์มเสนอขออนุมัติโครงการ, ติดตามความคืบหน้ารายไตรมาส 1-4,
 * ฟอร์มส่งรายงานผลการดำเนินงาน (สรุปผลสำเร็จตามตัวชี้วัดและงบประมาณคงเหลือ) และปุ่มพิมพ์แบบฟอร์มสรุปโครงการ
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ClipboardCheck,
  Plus,
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  Printer,
  FileCheck2,
  BarChart2,
  Search,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

type ProjectApprovalStatus = 'PROPOSED' | 'APPROVED' | 'IN_PROGRESS' | 'REPORTED' | 'REJECTED';

interface CollegeProjectItem {
  id: string;
  project_code: string;
  title: string;
  strategic_alignment: string;
  fiscal_year: string;
  department_name: string;
  project_owner: string;
  owner_id: string;
  start_date: string;
  end_date: string;
  allocated_budget: number;
  spent_budget: number;
  objective: string;
  kpi_target: string;
  target_group: string;
  status: ProjectApprovalStatus;
  q1_percent: number;
  q2_percent: number;
  q3_percent: number;
  q4_percent: number;
  q1_note: string;
  q2_note: string;
  q3_note: string;
  q4_note: string;
  kpi_achieved_summary?: string | null;
  outcome_summary?: string | null;
  obstacles_note?: string | null;
  recommendations?: string | null;
  reported_at?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at: string;
  updated_at: string;
}

interface ProjectManagementPlanViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const DEPT_OPTIONS = [
  'กลุ่มงานแผนและงบประมาณ',
  'กลุ่มงานบริหารทรัพยากร',
  'กลุ่มงานวิชาการ',
  'กลุ่มงานพัฒนานักเรียน นักศึกษา',
  'กลุ่มงานกลยุทธ์และความร่วมมือ'
];

const STRATEGY_OPTIONS = [
  'ยุทธศาสตร์ที่ 1: ยกระดับสมรรถนะกำลังคนอาชีวศึกษา EEC',
  'ยุทธศาสตร์ที่ 2: พัฒนาโครงสร้างพื้นฐานและดิจิทัลสถานศึกษา',
  'ยุทธศาสตร์ที่ 3: เครือข่ายทวิภาคีและความร่วมมือนานาชาติ',
  'ยุทธศาสตร์ที่ 4: พัฒนาคุณธรรม สุขภาวะ และความปลอดภัยผู้เรียน'
];

function formatBaht(n: number): string {
  return `${Math.round(n).toLocaleString('th-TH')} บาท`;
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return '-';
  const dt = new Date(iso.includes('T') ? iso : `${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
}

export const ProjectManagementPlanView: React.FC<ProjectManagementPlanViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [projects, setProjects] = useState<CollegeProjectItem[]>([]);
  const [canApprove, setCanApprove] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'ALL' | ProjectApprovalStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showProposalModal, setShowProposalModal] = useState(false);
  const [quarterTarget, setQuarterTarget] = useState<CollegeProjectItem | null>(null);
  const [reportTarget, setReportTarget] = useState<CollegeProjectItem | null>(null);
  const [printTarget, setPrintTarget] = useState<CollegeProjectItem | null>(null);

  // Proposal Form State
  const [propTitle, setPropTitle] = useState('');
  const [propStrategy, setPropStrategy] = useState(STRATEGY_OPTIONS[0]);
  const [propDept, setPropDept] = useState(currentUser.department?.name_th || 'กลุ่มงานวิชาการ');
  const [propFiscalYear, setPropFiscalYear] = useState('2569');
  const [propStartDate, setPropStartDate] = useState('2026-01-10');
  const [propEndDate, setPropEndDate] = useState('2026-09-15');
  const [propBudget, setPropBudget] = useState(250000);
  const [propObjective, setPropObjective] = useState('');
  const [propKpiTarget, setPropKpiTarget] = useState('');
  const [propTargetGroup, setPropTargetGroup] = useState('');

  // Quarterly Update Form State
  const [q1Pct, setQ1Pct] = useState(0);
  const [q2Pct, setQ2Pct] = useState(0);
  const [q3Pct, setQ3Pct] = useState(0);
  const [q4Pct, setQ4Pct] = useState(0);
  const [q1Note, setQ1Note] = useState('');
  const [q2Note, setQ2Note] = useState('');
  const [q3Note, setQ3Note] = useState('');
  const [q4Note, setQ4Note] = useState('');
  const [qSpentBudget, setQSpentBudget] = useState(0);

  // Performance Report Form State
  const [repSpent, setRepSpent] = useState(0);
  const [repKpiSummary, setRepKpiSummary] = useState('');
  const [repOutcome, setRepOutcome] = useState('');
  const [repObstacles, setRepObstacles] = useState('');
  const [repRecommendations, setRepRecommendations] = useState('');

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/planning-budget/projects', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลโครงการได้');
      }
      setProjects(json.data?.projects || []);
      setCanApprove(Boolean(json.data?.can_approve));
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลโครงการ', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const summary = useMemo(() => {
    const totalAllocated = projects.reduce((s, p) => s + p.allocated_budget, 0);
    const totalSpent = projects.reduce((s, p) => s + p.spent_budget, 0);
    const totalRemaining = Math.max(0, totalAllocated - totalSpent);
    const reportedCount = projects.filter((p) => p.status === 'REPORTED').length;
    const pendingCount = projects.filter((p) => p.status === 'PROPOSED').length;
    return { totalAllocated, totalSpent, totalRemaining, reportedCount, pendingCount };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.project_code.toLowerCase().includes(q) ||
        p.project_owner.toLowerCase().includes(q) ||
        p.department_name.toLowerCase().includes(q)
      );
    });
  }, [projects, statusFilter, searchQuery]);

  const handleSubmitProposal = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/planning-budget/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            title: propTitle,
            strategic_alignment: propStrategy,
            department_name: propDept,
            fiscal_year: propFiscalYear,
            start_date: propStartDate,
            end_date: propEndDate,
            allocated_budget: Number(propBudget),
            objective: propObjective,
            kpi_target: propKpiTarget,
            target_group: propTargetGroup
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถส่งแบบเสนอโครงการได้');
        }
        onShowToast(json.message || 'เสนอขออนุมัติโครงการเรียบร้อยแล้ว', 'success');
        setPropTitle('');
        setPropObjective('');
        setPropKpiTarget('');
        setPropTargetGroup('');
        setShowProposalModal(false);
        await fetchProjects();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการเสนอโครงการ', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      propTitle,
      propStrategy,
      propDept,
      propFiscalYear,
      propStartDate,
      propEndDate,
      propBudget,
      propObjective,
      propKpiTarget,
      propTargetGroup,
      fetchProjects,
      onShowToast
    ]
  );

  const handleApproveDecision = useCallback(
    async (projectId: string, status: 'APPROVED' | 'REJECTED') => {
      setSubmitting(true);
      try {
        const res = await fetch(`/api/planning-budget/projects/${projectId}/approve`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ status })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถพิจารณาอนุมัติโครงการได้');
        }
        onShowToast(json.message || 'อัปเดตสถานะโครงการเรียบร้อยแล้ว', 'success');
        await fetchProjects();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอนุมัติโครงการ', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [fetchProjects, onShowToast]
  );

  const handleOpenQuarterModal = useCallback((project: CollegeProjectItem) => {
    setQuarterTarget(project);
    setQ1Pct(project.q1_percent);
    setQ2Pct(project.q2_percent);
    setQ3Pct(project.q3_percent);
    setQ4Pct(project.q4_percent);
    setQ1Note(project.q1_note);
    setQ2Note(project.q2_note);
    setQ3Note(project.q3_note);
    setQ4Note(project.q4_note);
    setQSpentBudget(project.spent_budget);
  }, []);

  const handleSaveQuarters = useCallback(async () => {
    if (!quarterTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/planning-budget/projects/${quarterTarget.id}/quarters`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          q1_percent: Number(q1Pct),
          q2_percent: Number(q2Pct),
          q3_percent: Number(q3Pct),
          q4_percent: Number(q4Pct),
          q1_note: q1Note,
          q2_note: q2Note,
          q3_note: q3Note,
          q4_note: q4Note,
          spent_budget: Number(qSpentBudget)
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถบันทึกความคืบหน้ารายไตรมาสได้');
      }
      onShowToast(json.message || 'บันทึกความคืบหน้ารายไตรมาสเรียบร้อยแล้ว', 'success');
      setQuarterTarget(null);
      await fetchProjects();
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอัปเดตไตรมาส', 'error');
    } finally {
      setSubmitting(false);
    }
  }, [quarterTarget, q1Pct, q2Pct, q3Pct, q4Pct, q1Note, q2Note, q3Note, q4Note, qSpentBudget, fetchProjects, onShowToast]);

  const handleOpenReportModal = useCallback((project: CollegeProjectItem) => {
    setReportTarget(project);
    setRepSpent(project.spent_budget);
    setRepKpiSummary(project.kpi_achieved_summary || '');
    setRepOutcome(project.outcome_summary || '');
    setRepObstacles(project.obstacles_note || '');
    setRepRecommendations(project.recommendations || '');
  }, []);

  const handleSubmitFinalReport = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!reportTarget) return;
      setSubmitting(true);
      try {
        const res = await fetch(`/api/planning-budget/projects/${reportTarget.id}/report`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            spent_budget: Number(repSpent),
            kpi_achieved_summary: repKpiSummary,
            outcome_summary: repOutcome,
            obstacles_note: repObstacles,
            recommendations: repRecommendations
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถส่งรายงานผลการดำเนินงานได้');
        }
        onShowToast(json.message || 'ส่งรายงานผลการดำเนินงานโครงการเรียบร้อยแล้ว', 'success');
        setReportTarget(null);
        await fetchProjects();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการส่งรายงานผลโครงการ', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [reportTarget, repSpent, repKpiSummary, repOutcome, repObstacles, repRecommendations, fetchProjects, onShowToast]
  );

  const renderStatusLabel = (status: ProjectApprovalStatus) => {
    if (status === 'REPORTED') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" /> รายงานผลเสร็จสิ้น
        </span>
      );
    }
    if (status === 'IN_PROGRESS' || status === 'APPROVED') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 whitespace-nowrap">
          <BarChart2 className="w-3.5 h-3.5" /> อนุมัติ / กำลังดำเนินการ
        </span>
      );
    }
    if (status === 'PROPOSED') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5" /> เสนอขออนุมัติ
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5" /> ส่งกลับแก้ไข
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Screen UI (hidden during official A4 print when printTarget is active) */}
      <div className={printTarget ? 'print:hidden space-y-6' : 'space-y-6'}>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              กลุ่มงานแผนงานและงบประมาณ · งานติดตามและประเมินผลโครงการ
            </p>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
              ระบบบริหารจัดการโครงการ (Project Management)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              เสนอขออนุมัติดำเนินการโครงการ ติดตามความคืบหน้ารายไตรมาส ส่งรายงานสรุปผลตามตัวชี้วัด และพิมพ์แบบฟอร์มสรุปโครงการ
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchProjects}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรช
            </button>
            <button
              type="button"
              onClick={() => setShowProposalModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              เสนอขออนุมัติโครงการ
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">โครงการทั้งหมด / รออนุมัติ</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {projects.length}{' '}
              <span className="text-xs font-semibold text-amber-700">({summary.pendingCount} รออนุมัติ)</span>
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">งบประมาณโครงการรวม</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">{formatBaht(summary.totalAllocated)}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">ใช้จ่ายจริง / งบคงเหลือ</p>
            <p className="text-xl font-bold text-emerald-700 tabular-nums mt-1">{formatBaht(summary.totalSpent)}</p>
            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">คงเหลือ {formatBaht(summary.totalRemaining)}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">ส่งรายงานสรุปผลแล้ว</p>
            <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
              {summary.reportedCount}{' '}
              <span className="text-xs font-normal text-slate-500">/ {projects.length} โครงการ</span>
            </p>
          </div>
        </div>

        {/* Filter Bar + Project Cards */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'ALL', label: 'ทั้งหมด' },
                  { id: 'PROPOSED', label: 'รออนุมัติ' },
                  { id: 'IN_PROGRESS', label: 'กำลังดำเนินการ' },
                  { id: 'REPORTED', label: 'ส่งรายงานผลแล้ว' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อโครงการ, รหัส, ผู้รับผิดชอบ..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 w-60 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-28 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="py-12 text-center">
              <ClipboardCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">ยังไม่มีโครงการในหมวดที่เลือก</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredProjects.map((p) => {
                const remaining = Math.max(0, p.allocated_budget - p.spent_budget);
                const avgQuarter = Math.round((p.q1_percent + p.q2_percent + p.q3_percent + p.q4_percent) / 4);
                return (
                  <div key={p.id} className="p-5 hover:bg-slate-50/50 transition-colors space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center flex-wrap gap-x-2 text-xs">
                          <span className="font-mono font-bold text-slate-800">{p.project_code}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-emerald-800 font-semibold">{p.department_name}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-500">ปีงบประมาณ {p.fiscal_year}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          {renderStatusLabel(p.status)}
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{p.title}</h3>
                        <p className="text-xs text-slate-600">{p.strategic_alignment}</p>
                        <p className="text-xs text-slate-600">
                          ผู้รับผิดชอบ: <span className="font-semibold text-slate-800">{p.project_owner}</span> · ระยะเวลา:{' '}
                          <span className="tabular-nums">
                            {formatDateShort(p.start_date)} – {formatDateShort(p.end_date)}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">ตัวชี้วัดเป้าหมาย: {p.kpi_target}</p>
                      </div>

                      {/* Budget Box */}
                      <div className="lg:text-right shrink-0 space-y-0.5 tabular-nums text-xs">
                        <div className="text-slate-500">งบประมาณได้รับจัดสรร</div>
                        <div className="text-base font-bold text-slate-900">{formatBaht(p.allocated_budget)}</div>
                        <div className="text-emerald-700 font-semibold">เบิกจ่ายแล้ว {formatBaht(p.spent_budget)}</div>
                        <div className="text-slate-500">คงเหลือ {formatBaht(remaining)}</div>
                      </div>
                    </div>

                    {/* Quarterly Tracking Strip (Q1-Q4) */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                      {[
                        { label: 'ไตรมาส 1 (ต.ค.–ธ.ค.)', pct: p.q1_percent, note: p.q1_note },
                        { label: 'ไตรมาส 2 (ม.ค.–มี.ค.)', pct: p.q2_percent, note: p.q2_note },
                        { label: 'ไตรมาส 3 (เม.ย.–มิ.ย.)', pct: p.q3_percent, note: p.q3_note },
                        { label: 'ไตรมาส 4 (ก.ค.–ก.ย.)', pct: p.q4_percent, note: p.q4_note }
                      ].map((q) => (
                        <div key={q.label} className="bg-slate-50/80 border border-slate-200/80 rounded-lg p-3">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                            <span>{q.label}</span>
                            <span className="tabular-nums text-emerald-700">{q.pct}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                            <div
                              className="h-full bg-emerald-600 transition-all"
                              style={{ width: `${q.pct}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1.5 line-clamp-2">{q.note || '-'}</p>
                        </div>
                      ))}
                    </div>

                    {/* Final Report Summary Banner (if reported) */}
                    {p.status === 'REPORTED' && p.kpi_achieved_summary && (
                      <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg px-4 py-3 text-xs space-y-1">
                        <div className="font-bold text-emerald-900">
                          สรุปผลการดำเนินงานตามตัวชี้วัด (ส่งรายงานเมื่อ {formatDateShort(p.reported_at)})
                        </div>
                        <p className="text-emerald-800">{p.kpi_achieved_summary}</p>
                        {p.outcome_summary && <p className="text-slate-700">ผลลัพธ์โครงการ: {p.outcome_summary}</p>}
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <span className="text-xs text-slate-500 tabular-nums">
                        ความคืบหน้าเฉลี่ย 4 ไตรมาส: <span className="font-bold text-slate-800">{avgQuarter}%</span>
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {canApprove && p.status === 'PROPOSED' && (
                          <>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleApproveDecision(p.id, 'APPROVED')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                            >
                              อนุมัติดำเนินการ
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleApproveDecision(p.id, 'REJECTED')}
                              className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer whitespace-nowrap"
                            >
                              ส่งกลับแก้ไข
                            </button>
                          </>
                        )}

                        {p.status !== 'REJECTED' && (
                          <button
                            type="button"
                            onClick={() => handleOpenQuarterModal(p)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                          >
                            <BarChart2 className="w-3.5 h-3.5" /> ติดตามรายไตรมาส
                          </button>
                        )}

                        {p.status !== 'REJECTED' && (
                          <button
                            type="button"
                            onClick={() => handleOpenReportModal(p)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            {p.status === 'REPORTED' ? 'แก้ไขรายงานผลโครงการ' : 'ส่งรายงานผลการดำเนินงาน'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPrintTarget(p)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5" /> พิมพ์แบบฟอร์มสรุปโครงการ
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Proposal Modal */}
      {showProposalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-slate-900">ฟอร์มเสนอขออนุมัติดำเนินการโครงการ</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ระบุความสอดคล้องยุทธศาสตร์ วัตถุประสงค์ ตัวชี้วัด และงบประมาณที่เสนอขอ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowProposalModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitProposal} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ชื่อโครงการ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={propTitle}
                    onChange={(e) => setPropTitle(e.target.value)}
                    placeholder="เช่น โครงการพัฒนาทักษะวิชาชีพดิจิทัลและ AI เพื่ออุตสาหกรรม"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ความสอดคล้องกับแผนยุทธศาสตร์</label>
                  <select
                    value={propStrategy}
                    onChange={(e) => setPropStrategy(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  >
                    {STRATEGY_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">กลุ่มงานเจ้าของโครงการ</label>
                  <select
                    value={propDept}
                    onChange={(e) => setPropDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  >
                    {DEPT_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">งบประมาณที่เสนอขอ (บาท) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={propBudget}
                    onChange={(e) => setPropBudget(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">วันที่เริ่มต้นโครงการ *</label>
                  <input
                    type="date"
                    required
                    value={propStartDate}
                    onChange={(e) => setPropStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">วันที่สิ้นสุดโครงการ *</label>
                  <input
                    type="date"
                    required
                    value={propEndDate}
                    onChange={(e) => setPropEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ปีงบประมาณ</label>
                  <input
                    type="text"
                    value={propFiscalYear}
                    onChange={(e) => setPropFiscalYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">กลุ่มเป้าหมายผู้เข้าร่วม</label>
                  <input
                    type="text"
                    value={propTargetGroup}
                    onChange={(e) => setPropTargetGroup(e.target.value)}
                    placeholder="เช่น นักศึกษา ปวช./ปวส. 150 คน"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">วัตถุประสงค์โครงการ *</label>
                  <textarea
                    rows={2}
                    required
                    value={propObjective}
                    onChange={(e) => setPropObjective(e.target.value)}
                    placeholder="ระบุวัตถุประสงค์หลักของการดำเนินโครงการ"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ตัวชี้วัดความสำเร็จ (KPI Target) *</label>
                  <input
                    type="text"
                    required
                    value={propKpiTarget}
                    onChange={(e) => setPropKpiTarget(e.target.value)}
                    placeholder="เช่น ผู้เข้าร่วมอบรมผ่านเกณฑ์ประเมิน ≥ 85% และความพึงพอใจ ≥ 4.50"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProposalModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังส่งคำขอ...' : 'ยื่นเสนอขออนุมัติโครงการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quarterly Tracking Modal */}
      {quarterTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ติดตามความคืบหน้ารายไตรมาส ({quarterTarget.project_code})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{quarterTarget.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setQuarterTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  งบประมาณเบิกจ่ายสะสมปัจจุบัน (จากวงเงิน {formatBaht(quarterTarget.allocated_budget)})
                </label>
                <input
                  type="number"
                  min={0}
                  value={qSpentBudget}
                  onChange={(e) => setQSpentBudget(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: 'ไตรมาส 1 (ต.ค.–ธ.ค.)', pct: q1Pct, setPct: setQ1Pct, note: q1Note, setNote: setQ1Note },
                  { label: 'ไตรมาส 2 (ม.ค.–มี.ค.)', pct: q2Pct, setPct: setQ2Pct, note: q2Note, setNote: setQ2Note },
                  { label: 'ไตรมาส 3 (เม.ย.–มิ.ย.)', pct: q3Pct, setPct: setQ3Pct, note: q3Note, setNote: setQ3Note },
                  { label: 'ไตรมาส 4 (ก.ค.–ก.ย.)', pct: q4Pct, setPct: setQ4Pct, note: q4Note, setNote: setQ4Note }
                ].map((q) => (
                  <div key={q.label} className="p-3.5 rounded-lg border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">{q.label}</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={q.pct}
                        onChange={(e) => q.setPct(Number(e.target.value))}
                        className="w-16 px-2 py-1 rounded border border-slate-200 text-xs text-right tabular-nums"
                      />
                    </div>
                    <input
                      type="text"
                      value={q.note}
                      onChange={(e) => q.setNote(e.target.value)}
                      placeholder="สรุปผลการดำเนินงานประจำไตรมาส"
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 text-xs text-slate-800"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuarterTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSaveQuarters}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  บันทึกความคืบหน้ารายไตรมาส
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Final Performance Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ฟอร์มส่งรายงานผลการดำเนินงานโครงการ ({reportTarget.project_code})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{reportTarget.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitFinalReport} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs tabular-nums">
                <div>
                  <div className="text-slate-500">งบประมาณได้รับจัดสรร</div>
                  <div className="font-bold text-slate-900 mt-0.5">{formatBaht(reportTarget.allocated_budget)}</div>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">เบิกจ่ายจริงทั้งหมด (บาท)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={repSpent}
                    onChange={(e) => setRepSpent(Number(e.target.value))}
                    className="w-full px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-bold text-emerald-800"
                  />
                </div>
                <div>
                  <div className="text-slate-500">งบประมาณคงเหลือส่งคืน</div>
                  <div className="font-bold text-blue-700 mt-0.5">
                    {formatBaht(Math.max(0, reportTarget.allocated_budget - repSpent))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  สรุปผลสำเร็จตามตัวชี้วัด (KPI Achievement) <span className="text-rose-600">*</span>
                </label>
                <p className="text-[11px] text-slate-500 mb-1.5">เป้าหมายที่กำหนด: {reportTarget.kpi_target}</p>
                <textarea
                  rows={2}
                  required
                  value={repKpiSummary}
                  onChange={(e) => setRepKpiSummary(e.target.value)}
                  placeholder="ระบุร้อยละความสำเร็จ จำนวนผู้เข้าร่วมจริง และคะแนนความพึงพอใจ"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ผลลัพธ์และประโยชน์ที่สถานศึกษา/ผู้เรียนได้รับ <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={repOutcome}
                  onChange={(e) => setRepOutcome(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ปัญหาและอุปสรรค</label>
                  <textarea
                    rows={2}
                    value={repObstacles}
                    onChange={(e) => setRepObstacles(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ข้อเสนอแนะเพื่อพัฒนาต่อ</label>
                  <textarea
                    rows={2}
                    value={repRecommendations}
                    onChange={(e) => setRepRecommendations(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังบันทึกรายงานผล...' : 'ยืนยันส่งรายงานผลการดำเนินงาน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Official A4 Project Summary Sheet */}
      {printTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto p-4 sm:p-8 print:static print:inset-auto print:bg-white print:p-0">
          <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl shadow-2xl print:shadow-none print:border-0 print:rounded-none">
            {/* Toolbar (hidden on print) */}
            <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 rounded-t-xl print:hidden">
              <span className="text-xs font-bold text-slate-800">
                ตัวอย่างก่อนพิมพ์ — แบบฟอร์มสรุปผลการดำเนินงานโครงการ (A4)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> สั่งพิมพ์เอกสาร (Print / PDF)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintTarget(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  ปิด
                </button>
              </div>
            </div>

            {/* Official A4 Document Content */}
            <div className="p-4 sm:p-8 space-y-5 text-slate-900 text-xs leading-relaxed">
              <div className="text-center border-b-2 border-slate-800 pb-4">
                <h2 className="text-base font-bold">แบบสรุปรายงานผลการดำเนินงานโครงการ ประจำปีงบประมาณ พ.ศ. {printTarget.fiscal_year}</h2>
                <p className="text-sm font-semibold mt-1">
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง องค์การบริหารส่วนจังหวัดระยอง
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  กลุ่มงานแผนงานและงบประมาณ · รหัสโครงการ {printTarget.project_code}
                </p>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[500px] border-collapse border border-slate-300 text-xs">
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold p-2.5 w-44">ชื่อโครงการ</td>
                      <td className="border border-slate-300 p-2.5 font-bold">{printTarget.title}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold p-2.5">ความสอดคล้องยุทธศาสตร์</td>
                      <td className="border border-slate-300 p-2.5">{printTarget.strategic_alignment}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold p-2.5">หน่วยงาน / ผู้รับผิดชอบ</td>
                      <td className="border border-slate-300 p-2.5">
                        {printTarget.department_name} · ผู้รับผิดชอบโครงการ: {printTarget.project_owner}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold p-2.5">ระยะเวลาดำเนินการ</td>
                      <td className="border border-slate-300 p-2.5 tabular-nums">
                        {formatDateShort(printTarget.start_date)} ถึง {formatDateShort(printTarget.end_date)}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold p-2.5">วัตถุประสงค์โครงการ</td>
                      <td className="border border-slate-300 p-2.5">{printTarget.objective}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold p-2.5">กลุ่มเป้าหมาย</td>
                      <td className="border border-slate-300 p-2.5">{printTarget.target_group}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 bg-slate-50 font-bold p-2.5">ตัวชี้วัดเป้าหมาย (KPI)</td>
                      <td className="border border-slate-300 p-2.5">{printTarget.kpi_target}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Financial Summary */}
              <div>
                <h3 className="font-bold text-slate-900 mb-2">1. สรุปการใช้งบประมาณโครงการ</h3>
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[500px] border-collapse border border-slate-300 text-xs tabular-nums">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-300 p-2 text-right">งบประมาณที่ได้รับจัดสรร</th>
                        <th className="border border-slate-300 p-2 text-right">เบิกจ่ายจริง</th>
                        <th className="border border-slate-300 p-2 text-right">งบประมาณคงเหลือ</th>
                        <th className="border border-slate-300 p-2 text-right">ร้อยละการเบิกจ่าย</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-slate-300 p-2 text-right font-bold">{formatBaht(printTarget.allocated_budget)}</td>
                        <td className="border border-slate-300 p-2 text-right font-bold">{formatBaht(printTarget.spent_budget)}</td>
                        <td className="border border-slate-300 p-2 text-right font-bold">
                          {formatBaht(Math.max(0, printTarget.allocated_budget - printTarget.spent_budget))}
                        </td>
                        <td className="border border-slate-300 p-2 text-right font-bold">
                          {printTarget.allocated_budget > 0
                            ? `${((printTarget.spent_budget / printTarget.allocated_budget) * 100).toFixed(1)}%`
                            : '0.0%'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quarterly Progress */}
              <div>
                <h3 className="font-bold text-slate-900 mb-2">2. ความคืบหน้าการดำเนินงานรายไตรมาส</h3>
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[500px] border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="border border-slate-300 p-2 text-left w-36">ไตรมาส</th>
                        <th className="border border-slate-300 p-2 text-right w-24">ร้อยละ</th>
                        <th className="border border-slate-300 p-2 text-left">สรุปผลการดำเนินงาน</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { q: 'ไตรมาส 1 (ต.ค.–ธ.ค.)', pct: printTarget.q1_percent, note: printTarget.q1_note },
                        { q: 'ไตรมาส 2 (ม.ค.–มี.ค.)', pct: printTarget.q2_percent, note: printTarget.q2_note },
                        { q: 'ไตรมาส 3 (เม.ย.–มิ.ย.)', pct: printTarget.q3_percent, note: printTarget.q3_note },
                        { q: 'ไตรมาส 4 (ก.ค.–ก.ย.)', pct: printTarget.q4_percent, note: printTarget.q4_note }
                      ].map((row) => (
                        <tr key={row.q}>
                          <td className="border border-slate-300 p-2 font-semibold">{row.q}</td>
                          <td className="border border-slate-300 p-2 text-right tabular-nums">{row.pct}%</td>
                          <td className="border border-slate-300 p-2">{row.note || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Outcome & Evaluation */}
              <div className="space-y-1.5">
                <h3 className="font-bold text-slate-900">3. สรุปผลสำเร็จตามตัวชี้วัดและข้อเสนอแนะ</h3>
                <p>
                  <span className="font-semibold">ผลสำเร็จตามตัวชี้วัด:</span>{' '}
                  {printTarget.kpi_achieved_summary || 'อยู่ระหว่างดำเนินการตามแผนรายไตรมาส'}
                </p>
                <p>
                  <span className="font-semibold">ผลลัพธ์การดำเนินงาน:</span> {printTarget.outcome_summary || '-'}
                </p>
                <p>
                  <span className="font-semibold">ปัญหา/อุปสรรค:</span> {printTarget.obstacles_note || '-'}
                </p>
                <p>
                  <span className="font-semibold">ข้อเสนอแนะ:</span> {printTarget.recommendations || '-'}
                </p>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-8 pt-8 text-center">
                <div className="space-y-1">
                  <p>ลงชื่อ ........................................................</p>
                  <p className="font-semibold">({printTarget.project_owner})</p>
                  <p className="text-slate-600">ผู้รับผิดชอบโครงการ / ผู้รายงาน</p>
                </div>
                <div className="space-y-1">
                  <p>ลงชื่อ ........................................................</p>
                  <p className="font-semibold">(หัวหน้ากลุ่มงานแผนงานและงบประมาณ)</p>
                  <p className="text-slate-600">ผู้ตรวจสอบและรับรองรายงานผล</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
