/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * คลังสถิติสรุปประจำปี (Annual Statistics Archive)
 * - สลับดู 2 รอบเวลาชัดเจน: "สิ้นปี พ.ศ. (31 ธันวาคม)" และ "สิ้นปีงบประมาณ (30 กันยายน)"
 * - เปรียบเทียบย้อนหลังรายปี: บุคลากรแยกสายงาน, นักเรียน/นักศึกษาแยก ปวช./ปวส. และ 10 สาขาวิชา, งบประมาณจัดสรร/เบิกจ่ายจริง
 * - ส่งออกรายงานสรุปประจำปีเป็นไฟล์ Excel (.csv UTF-8 BOM)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart3,
  Download,
  RefreshCw,
  Calendar,
  Users,
  GraduationCap,
  Wallet
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

type StatSnapshotPeriod = 'CALENDAR_DEC31' | 'FISCAL_SEP30';

interface MajorStudentStat {
  major_name: string;
  pvc_count: number;
  pvs_count: number;
}

interface AnnualStatisticsRecord {
  id: string;
  year_be: number;
  period_type: StatSnapshotPeriod;
  cutoff_label: string;
  staff_executives: number;
  staff_teachers: number;
  staff_specialists: number;
  staff_support: number;
  students_pvc_total: number;
  students_pvs_total: number;
  major_breakdown: MajorStudentStat[];
  budget_allocated_baht: number;
  budget_disbursed_baht: number;
  remarks: string;
  updated_at: string;
}

interface AnnualStatisticsArchiveViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

function formatBaht(n: number): string {
  return n.toLocaleString('th-TH', { maximumFractionDigits: 0 });
}

export const AnnualStatisticsArchiveView: React.FC<AnnualStatisticsArchiveViewProps> = ({
  onShowToast
}) => {
  // All React Hooks strictly at top level
  const [periodType, setPeriodType] = useState<StatSnapshotPeriod>('CALENDAR_DEC31');
  const [records, setRecords] = useState<AnnualStatisticsRecord[]>([]);
  const [selectedYearBe, setSelectedYearBe] = useState<number>(2569);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/annual-stats/state');
      const json = await res.json();
      if (json?.success && json.data) {
        const list: AnnualStatisticsRecord[] = Array.isArray(json.data.records) ? json.data.records : [];
        setRecords(list);
        if (list.length > 0) {
          const maxYear = Math.max(...list.map((r) => r.year_be));
          setSelectedYearBe(maxYear);
        }
      } else {
        onShowToast(json?.error || 'ไม่สามารถโหลดคลังสถิติสรุปประจำปีได้', 'error');
      }
    } catch {
      onShowToast('เชื่อมต่อคลังสถิติสรุปประจำปีไม่สำเร็จ', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const periodRecords = useMemo(
    () =>
      records
        .filter((r) => r.period_type === periodType)
        .sort((a, b) => a.year_be - b.year_be),
    [records, periodType]
  );

  const activeSnapshot = useMemo(
    () =>
      periodRecords.find((r) => r.year_be === selectedYearBe) ||
      periodRecords[periodRecords.length - 1] ||
      null,
    [periodRecords, selectedYearBe]
  );

  const maxStudentsAcrossYears = useMemo(() => {
    const vals = periodRecords.map((r) => r.students_pvc_total + r.students_pvs_total);
    return Math.max(1, ...vals);
  }, [periodRecords]);

  const maxBudgetAcrossYears = useMemo(() => {
    const vals = periodRecords.map((r) => r.budget_allocated_baht);
    return Math.max(1, ...vals);
  }, [periodRecords]);

  const handleExportCsv = () => {
    if (periodRecords.length === 0) {
      onShowToast('ไม่มีข้อมูลสถิติสำหรับส่งออก', 'error');
      return;
    }

    const periodTitle =
      periodType === 'CALENDAR_DEC31' ? 'สิ้นปี_พศ_31ธค' : 'สิ้นปีงบประมาณ_30กย';

    const rows: string[][] = [
      [
        'ปี พ.ศ.',
        'รอบข้อมูล',
        'ผู้บริหาร',
        'ครูประจำ',
        'วิทยากร/ผู้เชี่ยวชาญ',
        'สายสนับสนุน',
        'รวมบุคลากร',
        'นักเรียน ปวช.',
        'นักศึกษา ปวส.',
        'รวมผู้เรียนทั้งหมด',
        'งบประมาณได้รับจัดสรร (บาท)',
        'งบประมาณเบิกจ่ายจริง (บาท)',
        'ร้อยละการเบิกจ่าย',
        'หมายเหตุ'
      ]
    ];

    periodRecords.forEach((r) => {
      const totalStaff = r.staff_executives + r.staff_teachers + r.staff_specialists + r.staff_support;
      const totalStudents = r.students_pvc_total + r.students_pvs_total;
      const pct = r.budget_allocated_baht > 0
        ? ((r.budget_disbursed_baht / r.budget_allocated_baht) * 100).toFixed(2)
        : '0.00';
      rows.push([
        String(r.year_be),
        r.cutoff_label,
        String(r.staff_executives),
        String(r.staff_teachers),
        String(r.staff_specialists),
        String(r.staff_support),
        String(totalStaff),
        String(r.students_pvc_total),
        String(r.students_pvs_total),
        String(totalStudents),
        String(r.budget_allocated_baht),
        String(r.budget_disbursed_baht),
        `${pct}%`,
        r.remarks
      ]);
    });

    if (activeSnapshot) {
      rows.push([]);
      rows.push([`รายละเอียดผู้เรียนแยก 10 สาขาวิชา (${activeSnapshot.cutoff_label})`]);
      rows.push(['สาขาวิชา', 'ระดับ ปวช. (คน)', 'ระดับ ปวส. (คน)', 'รวม (คน)']);
      activeSnapshot.major_breakdown.forEach((m) => {
        rows.push([m.major_name, String(m.pvc_count), String(m.pvs_count), String(m.pvc_count + m.pvs_count)]);
      });
    }

    const csvText =
      '\uFEFF' +
      rows
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TRCT_Annual_Statistics_${periodTitle}_${selectedYearBe}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('ส่งออกรายงานสถิติสรุปประจำปีเป็นไฟล์ Excel (.csv) เรียบร้อยแล้ว', 'success');
  };

  const activeTotalStaff = activeSnapshot
    ? activeSnapshot.staff_executives +
      activeSnapshot.staff_teachers +
      activeSnapshot.staff_specialists +
      activeSnapshot.staff_support
    : 0;
  const activeTotalStudents = activeSnapshot
    ? activeSnapshot.students_pvc_total + activeSnapshot.students_pvs_total
    : 0;
  const activeDisbursePct =
    activeSnapshot && activeSnapshot.budget_allocated_baht > 0
      ? ((activeSnapshot.budget_disbursed_baht / activeSnapshot.budget_allocated_baht) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6">
      {/* Header & Period Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#0F2C59] text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500">
                ศูนย์ข้อมูลสารสนเทศและสถิติองค์กร • เปรียบเทียบย้อนหลังรายปี
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                คลังสถิติสรุปประจำปี (Annual Statistics Archive)
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                เปรียบเทียบสถิติบุคลากร นักเรียน/นักศึกษา 10 สาขาวิชา และงบประมาณ แยกสลับ 2 รอบเวลา: สิ้นปี พ.ศ. (31 ธ.ค.) และ สิ้นปีงบประมาณ (30 ก.ย.)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>ส่งออกรายงาน Excel (.csv)</span>
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F2C59] cursor-pointer"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 2 Period Mode Switcher + Year Picker */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setPeriodType('CALENDAR_DEC31')}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                periodType === 'CALENDAR_DEC31'
                  ? 'bg-[#0F2C59] text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>รอบสิ้นปี พ.ศ. (31 ธันวาคม)</span>
            </button>
            <button
              type="button"
              onClick={() => setPeriodType('FISCAL_SEP30')}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                periodType === 'FISCAL_SEP30'
                  ? 'bg-emerald-800 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>รอบสิ้นปีงบประมาณ (30 กันยายน)</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">เจาะลึกปี พ.ศ.:</span>
            <div className="flex items-center gap-1 flex-wrap">
              {periodRecords.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedYearBe(r.year_be)}
                  className={`px-3 py-1.5 rounded-lg font-bold tabular-nums cursor-pointer transition ${
                    activeSnapshot?.year_be === r.year_be
                      ? 'bg-[#0F2C59] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {r.year_be}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Year KPI Strip */}
        {activeSnapshot && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#0F2C59]" />
                <span>ครูและบุคลากรทั้งหมด</span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
                {activeTotalStaff} <span className="text-xs font-semibold text-slate-500">คน</span>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                ผู้บริหาร {activeSnapshot.staff_executives} · ครู {activeSnapshot.staff_teachers} · วิทยากร {activeSnapshot.staff_specialists} · สนับสนุน {activeSnapshot.staff_support}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-emerald-700" />
                <span>นักเรียน / นักศึกษา (10 สาขา)</span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
                {activeTotalStudents} <span className="text-xs font-semibold text-slate-500">คน</span>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                ปวช. {activeSnapshot.students_pvc_total} คน · ปวส. {activeSnapshot.students_pvs_total} คน
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-amber-700" />
                <span>งบประมาณที่ได้รับจัดสรร</span>
              </div>
              <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">
                {formatBaht(activeSnapshot.budget_allocated_baht)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">บาท ({activeSnapshot.cutoff_label})</div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="text-xs text-emerald-800">เบิกจ่ายจริง / ร้อยละเบิกจ่าย</div>
              <div className="text-xl font-extrabold text-emerald-900 tabular-nums mt-1">
                {formatBaht(activeSnapshot.budget_disbursed_baht)}
              </div>
              <div className="text-[11px] font-bold text-emerald-800 tabular-nums mt-0.5">
                เบิกจ่ายแล้ว {activeDisbursePct}% ของงบที่ได้รับจัดสรร
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Multi-Year Comparative Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 1: Students Growth (PVC vs PVS) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-extrabold text-slate-900">
              กราฟเปรียบเทียบจำนวนนักเรียน/นักศึกษาย้อนหลัง (ปวช. vs ปวส.)
            </h2>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {periodType === 'CALENDAR_DEC31' ? 'ข้อมูล ณ 31 ธันวาคม ของทุกปี' : 'ข้อมูล ณ 30 กันยายน (สิ้นปีงบประมาณ)'}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            {periodRecords.map((r) => {
              const total = r.students_pvc_total + r.students_pvs_total;
              const pvcW = Math.round((r.students_pvc_total / maxStudentsAcrossYears) * 100);
              const pvsW = Math.round((r.students_pvs_total / maxStudentsAcrossYears) * 100);
              return (
                <div key={r.id} className="space-y-1">
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="font-bold text-slate-800">พ.ศ. {r.year_be}</span>
                    <span className="text-slate-600">
                      ปวช. {r.students_pvc_total} · ปวส. {r.students_pvs_total} ·{' '}
                      <strong className="text-slate-900">รวม {total} คน</strong>
                    </span>
                  </div>
                  <div className="w-full h-4 rounded-md bg-slate-100 overflow-hidden flex">
                    <div
                      style={{ width: `${pvcW}%` }}
                      className="h-full bg-[#0F2C59] transition-all"
                      title={`ปวช. ${r.students_pvc_total} คน`}
                    />
                    <div
                      style={{ width: `${pvsW}%` }}
                      className="h-full bg-emerald-600 transition-all"
                      title={`ปวส. ${r.students_pvs_total} คน`}
                    />
                  </div>
                </div>
              );
            })}
            <div className="flex items-center gap-4 pt-2 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#0F2C59]" /> ระดับ ปวช.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-600" /> ระดับ ปวส.
              </span>
            </div>
          </div>
        </div>

        {/* Chart 2: Budget Allocated vs Disbursed */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-extrabold text-slate-900">
              กราฟเปรียบเทียบงบประมาณที่ได้รับจัดสรร และเบิกจ่ายจริง (ล้านบาท)
            </h2>
            <div className="text-[11px] text-slate-500 mt-0.5">
              แสดงยอดจัดสรรเทียบยอดเบิกจ่ายสะสมรายปี
            </div>
          </div>

          <div className="space-y-3 text-xs">
            {periodRecords.map((r) => {
              const allocW = Math.round((r.budget_allocated_baht / maxBudgetAcrossYears) * 100);
              const disbW = Math.round((r.budget_disbursed_baht / maxBudgetAcrossYears) * 100);
              const pct = ((r.budget_disbursed_baht / Math.max(1, r.budget_allocated_baht)) * 100).toFixed(1);
              return (
                <div key={r.id} className="space-y-1">
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="font-bold text-slate-800">ปี {r.year_be}</span>
                    <span className="text-slate-600">
                      จัดสรร {(r.budget_allocated_baht / 1_000_000).toFixed(2)} ลบ. · จ่ายจริง{' '}
                      <strong className="text-emerald-800">
                        {(r.budget_disbursed_baht / 1_000_000).toFixed(2)} ลบ. ({pct}%)
                      </strong>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div style={{ width: `${allocW}%` }} className="h-full bg-slate-400" />
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div style={{ width: `${disbW}%` }} className="h-full bg-emerald-700" />
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="flex items-center gap-4 pt-2 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2 rounded-xs bg-slate-400" /> งบประมาณได้รับจัดสรร
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-xs bg-emerald-700" /> ยอดเบิกจ่ายจริง
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Table 1: Historical Multi-Year Summary */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="text-base font-extrabold text-slate-900">
            ตารางเปรียบเทียบสถิติบุคลากร ผู้เรียน และงบประมาณย้อนหลังรายปี
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px] text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                <th className="py-3 px-4">ปี พ.ศ.</th>
                <th className="py-3 px-4 text-right">ผู้บริหาร</th>
                <th className="py-3 px-4 text-right">ครูประจำ</th>
                <th className="py-3 px-4 text-right">วิทยากร</th>
                <th className="py-3 px-4 text-right">สายสนับสนุน</th>
                <th className="py-3 px-4 text-right">รวมบุคลากร</th>
                <th className="py-3 px-4 text-right">ปวช.</th>
                <th className="py-3 px-4 text-right">ปวส.</th>
                <th className="py-3 px-4 text-right">รวมผู้เรียน</th>
                <th className="py-3 px-4 text-right">งบจัดสรร (บาท)</th>
                <th className="py-3 px-4 text-right">เบิกจ่ายจริง (บาท)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {periodRecords.map((r) => {
                const totalStaff =
                  r.staff_executives + r.staff_teachers + r.staff_specialists + r.staff_support;
                const totalStd = r.students_pvc_total + r.students_pvs_total;
                const active = activeSnapshot?.year_be === r.year_be;
                return (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedYearBe(r.year_be)}
                    className={`cursor-pointer transition-colors ${
                      active ? 'bg-[#0F2C59]/5 font-bold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-extrabold text-[#0F2C59]">{r.year_be}</td>
                    <td className="py-3 px-4 text-right">{r.staff_executives}</td>
                    <td className="py-3 px-4 text-right">{r.staff_teachers}</td>
                    <td className="py-3 px-4 text-right">{r.staff_specialists}</td>
                    <td className="py-3 px-4 text-right">{r.staff_support}</td>
                    <td className="py-3 px-4 text-right font-extrabold text-slate-900">{totalStaff}</td>
                    <td className="py-3 px-4 text-right">{r.students_pvc_total}</td>
                    <td className="py-3 px-4 text-right">{r.students_pvs_total}</td>
                    <td className="py-3 px-4 text-right font-extrabold text-emerald-800">{totalStd}</td>
                    <td className="py-3 px-4 text-right">{formatBaht(r.budget_allocated_baht)}</td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-900">
                      {formatBaht(r.budget_disbursed_baht)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Table 2: 10 Vocational Majors Breakdown for Selected Year */}
      {activeSnapshot && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                จำนวนนักเรียนและนักศึกษาแยกตาม 10 สาขาวิชา ({activeSnapshot.cutoff_label})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{activeSnapshot.remarks}</p>
            </div>
            <span className="text-xs font-extrabold text-[#0F2C59] tabular-nums">
              รวมทั้งหมด {activeTotalStudents} คน
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px] text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                  <th className="py-3 px-4 w-14 text-center">ลำดับ</th>
                  <th className="py-3 px-4">สาขาวิชา</th>
                  <th className="py-3 px-4 text-right">ระดับ ปวช. (คน)</th>
                  <th className="py-3 px-4 text-right">ระดับ ปวส. (คน)</th>
                  <th className="py-3 px-4 text-right">รวมผู้เรียน (คน)</th>
                  <th className="py-3 px-4 w-48">สัดส่วน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {activeSnapshot.major_breakdown.map((m, i) => {
                  const total = m.pvc_count + m.pvs_count;
                  const share = activeTotalStudents > 0 ? Math.round((total / activeTotalStudents) * 100) : 0;
                  return (
                    <tr key={m.major_name} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 text-center text-slate-500">{i + 1}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{m.major_name}</td>
                      <td className="py-2.5 px-4 text-right">{m.pvc_count}</td>
                      <td className="py-2.5 px-4 text-right">{m.pvs_count}</td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-[#0F2C59]">{total}</td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div style={{ width: `${Math.min(100, share * 4)}%` }} className="h-full bg-[#0F2C59]" />
                          </div>
                          <span className="text-[11px] text-slate-500 w-9 text-right">{share}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
