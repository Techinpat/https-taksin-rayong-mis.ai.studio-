/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบบริหารแผนยุทธศาสตร์และงบประมาณ
 * กลุ่มงานแผนงานและงบประมาณ — แยก 3 แท็บ:
 * (1) แผนพัฒนาการศึกษา 5 ปี
 * (2) แผนปฏิบัติการประจำปีการศึกษา
 * (3) แผนปฏิบัติการประจำปีงบประมาณ
 * พร้อมกราฟสรุปยอดงบประมาณที่ได้รับจัดสรรและเบิกจ่ายจริง
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Landmark,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Pencil,
  BarChart3,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

type PlanTabType = 'FIVE_YEAR' | 'ACADEMIC_YEAR' | 'FISCAL_YEAR';

interface StrategicPlanItem {
  id: string;
  plan_code: string;
  plan_type: PlanTabType;
  period_label: string;
  strategic_pillar: string;
  title: string;
  responsible_dept: string;
  kpi_target: string;
  allocated_budget: number;
  disbursed_budget: number;
  progress_percent: number;
  status: 'ON_TRACK' | 'AT_RISK' | 'COMPLETED';
  updated_by: string;
  updated_at: string;
}

interface StrategicBudgetPlanViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const PLAN_TABS: { id: PlanTabType; label: string; subtitle: string }[] = [
  {
    id: 'FIVE_YEAR',
    label: '1. แผนพัฒนาการศึกษา 5 ปี',
    subtitle: 'กรอบทิศทางยุทธศาสตร์ระยะยาว พ.ศ. 2566–2570'
  },
  {
    id: 'ACADEMIC_YEAR',
    label: '2. แผนปฏิบัติการประจำปีการศึกษา',
    subtitle: 'แผนงานจัดการเรียนการสอนและพัฒนาผู้เรียน ปีการศึกษา 2569'
  },
  {
    id: 'FISCAL_YEAR',
    label: '3. แผนปฏิบัติการประจำปีงบประมาณ',
    subtitle: 'แผนจัดสรรและเบิกจ่ายงบประมาณรายจ่าย ปีงบประมาณ พ.ศ. 2569'
  }
];

const DEPT_OPTIONS = [
  'กลุ่มงานแผนและงบประมาณ',
  'กลุ่มงานบริหารทรัพยากร',
  'กลุ่มงานวิชาการ',
  'กลุ่มงานพัฒนานักเรียน นักศึกษา',
  'กลุ่มงานกลยุทธ์และความร่วมมือ'
];

function formatBaht(amount: number): string {
  return `${Math.round(amount).toLocaleString('th-TH')} บาท`;
}

function formatMillionShort(amount: number): string {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(2)} ลบ.`;
  if (amount >= 1_000) return `${Math.round(amount / 1_000).toLocaleString('th-TH')} พัน`;
  return `${amount.toLocaleString('th-TH')}`;
}

export const StrategicBudgetPlanView: React.FC<StrategicBudgetPlanViewProps> = ({
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [plans, setPlans] = useState<StrategicPlanItem[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activePlanTab, setActivePlanTab] = useState<PlanTabType>('FIVE_YEAR');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editDisbursementTarget, setEditDisbursementTarget] = useState<StrategicPlanItem | null>(null);

  // Create form state
  const [formPeriod, setFormPeriod] = useState('พ.ศ. 2566–2570');
  const [formPillar, setFormPillar] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDept, setFormDept] = useState('กลุ่มงานแผนและงบประมาณ');
  const [formKpi, setFormKpi] = useState('');
  const [formAllocated, setFormAllocated] = useState(1000000);
  const [formDisbursed, setFormDisbursed] = useState(0);

  // Edit disbursement form state
  const [editDisbursedAmount, setEditDisbursedAmount] = useState(0);
  const [editProgressPercent, setEditProgressPercent] = useState(0);
  const [editStatus, setEditStatus] = useState<'ON_TRACK' | 'AT_RISK' | 'COMPLETED'>('ON_TRACK');

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/planning-budget/plans', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลแผนยุทธศาสตร์และงบประมาณได้');
      }
      setPlans(json.data?.plans || []);
      setCanManage(Boolean(json.data?.can_manage));
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลแผนงบประมาณ', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const activeTabMeta = useMemo(
    () => PLAN_TABS.find((t) => t.id === activePlanTab) || PLAN_TABS[0],
    [activePlanTab]
  );

  const tabPlans = useMemo(
    () => plans.filter((p) => p.plan_type === activePlanTab),
    [plans, activePlanTab]
  );

  const tabTotals = useMemo(() => {
    const allocated = tabPlans.reduce((sum, p) => sum + p.allocated_budget, 0);
    const disbursed = tabPlans.reduce((sum, p) => sum + p.disbursed_budget, 0);
    const remaining = Math.max(0, allocated - disbursed);
    const rate = allocated > 0 ? (disbursed / allocated) * 100 : 0;
    return { allocated, disbursed, remaining, rate };
  }, [tabPlans]);

  const comparisonAcrossAllTabs = useMemo(() => {
    return PLAN_TABS.map((t) => {
      const list = plans.filter((p) => p.plan_type === t.id);
      const allocated = list.reduce((s, p) => s + p.allocated_budget, 0);
      const disbursed = list.reduce((s, p) => s + p.disbursed_budget, 0);
      return {
        id: t.id,
        shortLabel:
          t.id === 'FIVE_YEAR'
            ? 'แผน 5 ปี'
            : t.id === 'ACADEMIC_YEAR'
            ? 'ปีการศึกษา 2569'
            : 'ปีงบประมาณ 2569',
        allocated,
        disbursed,
        rate: allocated > 0 ? Math.round((disbursed / allocated) * 100) : 0
      };
    });
  }, [plans]);

  const maxChartBudget = useMemo(() => {
    const vals = tabPlans.map((p) => Math.max(p.allocated_budget, p.disbursed_budget));
    return Math.max(1, ...vals);
  }, [tabPlans]);

  const handleOpenCreateModal = useCallback(() => {
    setFormPeriod(
      activePlanTab === 'FIVE_YEAR'
        ? 'พ.ศ. 2566–2570'
        : activePlanTab === 'ACADEMIC_YEAR'
        ? 'ปีการศึกษา 2569'
        : 'ปีงบประมาณ 2569'
    );
    setShowCreateModal(true);
  }, [activePlanTab]);

  const handleCreatePlan = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/planning-budget/plans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            plan_type: activePlanTab,
            period_label: formPeriod,
            strategic_pillar: formPillar,
            title: formTitle,
            responsible_dept: formDept,
            kpi_target: formKpi,
            allocated_budget: Number(formAllocated),
            disbursed_budget: Number(formDisbursed)
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถบันทึกรายการแผนได้');
        }
        onShowToast(json.message || 'เพิ่มรายการแผนและงบประมาณเรียบร้อยแล้ว', 'success');
        setFormPillar('');
        setFormTitle('');
        setFormKpi('');
        setFormAllocated(1000000);
        setFormDisbursed(0);
        setShowCreateModal(false);
        await fetchPlans();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการบันทึกรายการแผน', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      activePlanTab,
      formPeriod,
      formPillar,
      formTitle,
      formDept,
      formKpi,
      formAllocated,
      formDisbursed,
      fetchPlans,
      onShowToast
    ]
  );

  const handleOpenEditDisbursement = useCallback((item: StrategicPlanItem) => {
    setEditDisbursementTarget(item);
    setEditDisbursedAmount(item.disbursed_budget);
    setEditProgressPercent(item.progress_percent);
    setEditStatus(item.status);
  }, []);

  const handleSaveDisbursement = useCallback(async () => {
    if (!editDisbursementTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/planning-budget/plans/${editDisbursementTarget.id}/disbursement`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          disbursed_budget: Number(editDisbursedAmount),
          progress_percent: Number(editProgressPercent),
          status: editStatus
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถบันทึกยอดเบิกจ่ายได้');
      }
      onShowToast(json.message || 'อัปเดตยอดเบิกจ่ายจริงเรียบร้อยแล้ว', 'success');
      setEditDisbursementTarget(null);
      await fetchPlans();
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอัปเดตยอดเบิกจ่าย', 'error');
    } finally {
      setSubmitting(false);
    }
  }, [editDisbursementTarget, editDisbursedAmount, editProgressPercent, editStatus, fetchPlans, onShowToast]);

  const renderPlanStatus = (status: StrategicPlanItem['status']) => {
    if (status === 'COMPLETED') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" /> ดำเนินการครบถ้วน
        </span>
      );
    }
    if (status === 'AT_RISK') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5" /> เร่งรัดเบิกจ่าย
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5" /> ตามแผนงาน
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            กลุ่มงานแผนงานและงบประมาณ · งานวางแผนและงบประมาณสถานศึกษา
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ระบบบริหารแผนยุทธศาสตร์และงบประมาณ
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            บริหารจัดการแผนพัฒนาการศึกษา 5 ปี แผนปฏิบัติการประจำปีการศึกษา แผนปฏิบัติการประจำปีงบประมาณ และติดตามการเบิกจ่ายจริง
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchPlans}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
          {canManage && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              เพิ่มรายการแผน / งบประมาณ
            </button>
          )}
        </div>
      </div>

      {/* 3 Plan Category Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {PLAN_TABS.map((tab) => {
          const isActive = activePlanTab === tab.id;
          const summaryItem = comparisonAcrossAllTabs.find((c) => c.id === tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActivePlanTab(tab.id)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="text-sm font-bold">{tab.label}</div>
              <div className={`text-xs mt-1 ${isActive ? 'text-emerald-100' : 'text-slate-500'}`}>
                {tab.subtitle}
              </div>
              {summaryItem && (
                <div
                  className={`mt-3 pt-2.5 border-t text-xs tabular-nums flex items-center justify-between ${
                    isActive ? 'border-emerald-600 text-emerald-50' : 'border-slate-100 text-slate-600'
                  }`}
                >
                  <span>จัดสรร {formatMillionShort(summaryItem.allocated)}</span>
                  <span className="font-bold">เบิกจ่าย {summaryItem.rate}%</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Budget KPI Strip for Selected Tab */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">งบประมาณที่ได้รับจัดสรร ({activeTabMeta.label.slice(3)})</p>
          <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">{formatBaht(tabTotals.allocated)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">เบิกจ่ายจริงสะสม</p>
          <p className="text-xl font-bold text-emerald-700 tabular-nums mt-1">{formatBaht(tabTotals.disbursed)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">งบประมาณคงเหลือ</p>
          <p className="text-xl font-bold text-slate-700 tabular-nums mt-1">{formatBaht(tabTotals.remaining)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">อัตราการเบิกจ่ายงบประมาณ</p>
          <p className="text-xl font-bold text-blue-700 tabular-nums mt-1">{tabTotals.rate.toFixed(1)}%</p>
        </div>
      </div>

      {/* Visual Budget Chart: Allocated vs Actual Disbursed */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-700" />
              กราฟเปรียบเทียบยอดงบประมาณที่ได้รับจัดสรร และยอดเบิกจ่ายจริง
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{activeTabMeta.label} · {activeTabMeta.subtitle}</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-slate-300 inline-block" />
              งบได้รับจัดสรร
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" />
              เบิกจ่ายจริง
            </span>
          </div>
        </div>

        {loading ? (
          <div className="h-44 bg-slate-100 rounded-lg animate-pulse" />
        ) : tabPlans.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">ยังไม่มีข้อมูลงบประมาณในแท็บนี้</div>
        ) : (
          <div className="space-y-4">
            {tabPlans.map((item) => {
              const allocPct = Math.max(4, Math.round((item.allocated_budget / maxChartBudget) * 100));
              const disbPct = Math.max(2, Math.round((item.disbursed_budget / maxChartBudget) * 100));
              const itemRate =
                item.allocated_budget > 0
                  ? Math.round((item.disbursed_budget / item.allocated_budget) * 100)
                  : 0;
              return (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                    <div className="font-semibold text-slate-800 truncate">
                      <span className="font-mono text-slate-500 mr-2">{item.plan_code}</span>
                      {item.title}
                    </div>
                    <div className="tabular-nums text-slate-600 shrink-0">
                      เบิกจ่าย <span className="font-bold text-emerald-700">{formatBaht(item.disbursed_budget)}</span> /{' '}
                      {formatBaht(item.allocated_budget)}{' '}
                      <span className="font-bold text-slate-900">({itemRate}%)</span>
                    </div>
                  </div>

                  {/* Grouped horizontal SVG-precision bars */}
                  <div className="space-y-1">
                    <div className="w-full h-3 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-300 transition-all duration-300"
                        style={{ width: `${allocPct}%` }}
                        title={`จัดสรร: ${formatBaht(item.allocated_budget)}`}
                      />
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${disbPct}%` }}
                        title={`เบิกจ่ายจริง: ${formatBaht(item.disbursed_budget)}`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Detailed Plan Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              ตารางรายละเอียด {activeTabMeta.label} ({tabPlans.length} แผนงาน)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงยุทธศาสตร์ เป้าหมายตัวชี้วัด หน่วยงานรับผิดชอบ ยอดจัดสรร และยอดเบิกจ่ายจริง
            </p>
          </div>
        </div>

        {tabPlans.length === 0 ? (
          <div className="py-12 text-center">
            <Landmark className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">ยังไม่มีรายการแผนงานในหมวดนี้</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">รหัสแผน / ช่วงเวลา</th>
                  <th className="py-3 px-4">ยุทธศาสตร์ / ชื่อแผนงาน & เป้าหมาย KPI</th>
                  <th className="py-3 px-4 whitespace-nowrap">หน่วยงานรับผิดชอบ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ได้รับจัดสรร</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">เบิกจ่ายจริง</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  {canManage && <th className="py-3 px-4 text-right whitespace-nowrap">จัดการ</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {tabPlans.map((item) => {
                  const pct =
                    item.allocated_budget > 0
                      ? ((item.disbursed_budget / item.allocated_budget) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-800">{item.plan_code}</div>
                        <div className="text-slate-500 mt-0.5">{item.period_label}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="text-[11px] font-semibold text-emerald-800">{item.strategic_pillar}</div>
                        <div className="font-bold text-slate-900 mt-0.5">{item.title}</div>
                        <div className="text-slate-500 mt-1">เป้าหมาย KPI: {item.kpi_target}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap text-slate-700">
                        {item.responsible_dept}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap tabular-nums font-semibold text-slate-900">
                        {formatBaht(item.allocated_budget)}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap tabular-nums">
                        <div className="font-bold text-emerald-700">{formatBaht(item.disbursed_budget)}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{pct}% · ก้าวหน้า {item.progress_percent}%</div>
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">{renderPlanStatus(item.status)}</td>
                      {canManage && (
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenEditDisbursement(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> อัปเดตเบิกจ่าย
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create Plan Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-slate-900">เพิ่มรายการ {activeTabMeta.label}</h2>
                <p className="text-xs text-slate-500 mt-0.5">บันทึกกรอบงบประมาณและตัวชี้วัดลงฐานข้อมูล PostgreSQL</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePlan} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ปี / ช่วงระยะเวลาแผน</label>
                  <input
                    type="text"
                    required
                    value={formPeriod}
                    onChange={(e) => setFormPeriod(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">กลุ่มงานรับผิดชอบหลัก</label>
                  <select
                    value={formDept}
                    onChange={(e) => setFormDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  >
                    {DEPT_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ประเด็นยุทธศาสตร์ / หมวดงบประมาณ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formPillar}
                    onChange={(e) => setFormPillar(e.target.value)}
                    placeholder="เช่น ยุทธศาสตร์ที่ 1: ยกระดับสมรรถนะกำลังคนอาชีวศึกษา EEC"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ชื่อแผนงาน / กิจกรรมหลัก <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="ระบุชื่อแผนงานหรือรายการจัดสรรงบประมาณ"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">เป้าหมายตัวชี้วัด (KPI Target)</label>
                  <input
                    type="text"
                    value={formKpi}
                    onChange={(e) => setFormKpi(e.target.value)}
                    placeholder="เช่น เบิกจ่ายงบประมาณไม่น้อยกว่าร้อยละ 90"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    งบประมาณที่ได้รับจัดสรร (บาท) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formAllocated}
                    onChange={(e) => setFormAllocated(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ยอดเบิกจ่ายจริงปัจจุบัน (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formDisbursed}
                    onChange={(e) => setFormDisbursed(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังบันทึก...' : 'บันทึกรายการแผน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Disbursement Modal */}
      {editDisbursementTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                อัปเดตการเบิกจ่ายจริง ({editDisbursementTarget.plan_code})
              </h3>
              <button
                type="button"
                onClick={() => setEditDisbursementTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-xs text-slate-600">
                <p className="font-bold text-slate-900">{editDisbursementTarget.title}</p>
                <p className="mt-1 tabular-nums">
                  วงเงินจัดสรรทั้งหมด: <span className="font-bold">{formatBaht(editDisbursementTarget.allocated_budget)}</span>
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">ยอดเบิกจ่ายจริงสะสม (บาท)</label>
                <input
                  type="number"
                  min={0}
                  value={editDisbursedAmount}
                  onChange={(e) => setEditDisbursedAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">ความคืบหน้าการดำเนินงาน (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editProgressPercent}
                  onChange={(e) => setEditProgressPercent(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">สถานะแผนงาน</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as StrategicPlanItem['status'])}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                >
                  <option value="ON_TRACK">ตามแผนงาน (ON_TRACK)</option>
                  <option value="AT_RISK">เร่งรัดเบิกจ่าย (AT_RISK)</option>
                  <option value="COMPLETED">ดำเนินการครบถ้วน (COMPLETED)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditDisbursementTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSaveDisbursement}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  บันทึกยอดเบิกจ่าย
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
