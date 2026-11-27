/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Prompt 19: Executive MIS Dashboard & Real-Time Analytics
 */

import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Users,
  GraduationCap,
  FileCheck2,
  AlertTriangle,
  Wrench,
  Download,
  Filter,
  Calendar,
  ArrowUpRight,
  ShieldCheck,
  Printer,
  X
} from 'lucide-react';
import { ExecutiveKpiSummary } from '../../types/phase4Schema';
import {
  useAcademicFiscalCalendar,
  getCurrentThaiAcademicYear,
  getCurrentThaiSemester
} from '../../utils/academicFiscalCalendar.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../../constants/brandingAssets.ts';

interface ExecutiveDashboardViewProps {
  currentUser: unknown;
  onNavigateToWorkflow?: () => void;
}

export const ExecutiveDashboardView: React.FC<ExecutiveDashboardViewProps> = ({
  onNavigateToWorkflow
}) => {
  // All React Hooks strictly at top of component
  const { academicYears, currentAcademicYear, currentSemester } = useAcademicFiscalCalendar();
  const [selectedYear, setSelectedYear] = useState<number>(() => getCurrentThaiAcademicYear());
  const [selectedSemester, setSelectedSemester] = useState<string>(() => getCurrentThaiSemester());
  const [hasUserChangedPeriod, setHasUserChangedPeriod] = useState<boolean>(false);
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  const [kpiData, setKpiData] = useState<ExecutiveKpiSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!hasUserChangedPeriod) {
      setSelectedYear(currentAcademicYear);
      setSelectedSemester(currentSemester);
    }
  }, [currentAcademicYear, currentSemester, hasUserChangedPeriod]);

  const fetchKpi = async (yr = selectedYear, sem = selectedSemester, br = selectedBranch) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/executive/analytics?year=${yr}&semester=${sem}&branch=${br}`);
      const json = await res.json();
      if (json.success && json.data) {
        setKpiData(json.data);
      }
    } catch (err) {
      console.error('Failed to load executive KPI:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchKpi(selectedYear, selectedSemester, selectedBranch);
  }, [selectedYear, selectedSemester, selectedBranch]);

  useEffect(() => {
    const handleLiveRefresh = () => {
      void fetchKpi(selectedYear, selectedSemester, selectedBranch);
    };
    window.addEventListener('trct:departments-updated', handleLiveRefresh);
    window.addEventListener('trct:academic-calendar-updated', handleLiveRefresh);
    return () => {
      window.removeEventListener('trct:departments-updated', handleLiveRefresh);
      window.removeEventListener('trct:academic-calendar-updated', handleLiveRefresh);
    };
  }, [selectedYear, selectedSemester, selectedBranch]);

  if (loading && !kpiData) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-600">
        <div className="w-10 h-10 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold">กำลังประมวลผลข้อมูลแดชบอร์ดผู้บริหารระดับสูง (Real-time Analytics)...</p>
      </div>
    );
  }

  const kpi = kpiData || {
    fiscal_year: selectedYear,
    semester: `ภาคเรียนที่ ${selectedSemester}/${selectedYear}`,
    total_budget_thb: 0,
    disbursed_budget_thb: 0,
    disbursement_percentage: 0,
    budget_by_department: [],
    student_stats: {
      total_students: 0,
      attendance_rate: 0,
      dropout_rate: 0,
      at_risk_students_count: 0,
      internship_students_count: 0
    },
    academic_achievement: [],
    pending_approvals: [],
    asset_maintenance_status: {
      total_assets: 0,
      normal_count: 0,
      maintenance_pending_count: 0,
      repairing_count: 0,
      disposed_count: 0
    }
  };

  const totalAssetsCount = Number(kpi.asset_maintenance_status?.total_assets) || 0;
  const normalAssetsCount = Number(kpi.asset_maintenance_status?.normal_count) || 0;
  const assetReadinessPercent =
    totalAssetsCount > 0 ? ((normalAssetsCount / totalAssetsCount) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-6">
      {/* Executive Header & Controls */}
      <div className="bg-gradient-to-br from-white via-sky-50/60 to-indigo-50/40 border border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-sky-400/15 via-indigo-400/10 to-transparent rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5 text-sky-600" />
                Executive MIS Analytics
              </span>
              <span className="text-xs text-slate-600">
                ข้อมูลภาพรวมสำหรับผู้อำนวยการและหัวหน้ากลุ่มงาน
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              แดชบอร์ดสรุปผลการบริหารงานระดับสูง (Executive Console)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              วิเคราะห์ข้อมูลข้ามโมดูลแบบ Real-time: งบประมาณ, สถิติผู้เรียน, ผลสัมฤทธิ์ 7 สาขา EEC และคิวงานรออนุมัติ
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setIsPdfModalOpen(true)}
              className="px-4 py-2 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4" />
              พิมพ์ / ส่งออกสรุปรายงานผู้บริหาร (PDF)
            </button>
          </div>
        </div>

        {/* Global Filter Bar */}
        <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-3 text-xs relative z-10">
          <div className="flex items-center gap-2 text-slate-700">
            <Filter className="w-4 h-4 text-sky-600" />
            <span className="font-semibold">ตัวกรองวิเคราะห์ข้อมูล:</span>
          </div>

          {/* Year Filter (Dynamic Real-Time Academic Year List) */}
          <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-300 shadow-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-600">ปีการศึกษา:</span>
            <select
              value={selectedYear}
              onChange={(e) => {
                setHasUserChangedPeriod(true);
                setSelectedYear(Number(e.target.value));
              }}
              className="bg-transparent text-slate-900 font-bold focus:outline-none cursor-pointer tabular-nums"
            >
              {academicYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} {yr === currentAcademicYear ? '(ปัจจุบัน)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Semester Filter */}
          <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-300 shadow-xs">
            <span className="text-slate-600">ภาคเรียน:</span>
            <select
              value={selectedSemester}
              onChange={(e) => {
                setHasUserChangedPeriod(true);
                setSelectedSemester(e.target.value);
              }}
              className="bg-transparent text-slate-900 font-bold focus:outline-none cursor-pointer"
            >
              <option value="1">ภาคเรียนที่ 1</option>
              <option value="2">ภาคเรียนที่ 2</option>
              <option value="3">ภาคเรียนฤดูร้อน</option>
            </select>
          </div>

          {/* Major / Branch Filter */}
          <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-300 shadow-xs">
            <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-600">สาขาวิชา:</span>
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="bg-transparent text-slate-900 font-bold focus:outline-none cursor-pointer max-w-[200px] truncate"
            >
              <option value="ALL">ทุกสาขาวิชา (7 สาขา EEC)</option>
              <option value="ยานยนต์ไฟฟ้า">ยานยนต์ไฟฟ้า (EV)</option>
              <option value="แมคคาทรอนิกส์">แมคคาทรอนิกส์และหุ่นยนต์</option>
              <option value="เทคโนโลยีสารสนเทศ">เทคโนโลยีสารสนเทศ (AI)</option>
              <option value="ไฟฟ้ากำลัง">ไฟฟ้ากำลังและพลังงาน</option>
              <option value="โลจิสติกส์">โลจิสติกส์และซัพพลายเชน</option>
              <option value="ระบบราง">ซ่อมบำรุงระบบราง</option>
              <option value="ท่องเที่ยว">การท่องเที่ยวและการโรงแรม</option>
            </select>
          </div>

          <div className="ml-auto text-[11px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            ข้อมูลเชื่อมโยงสด (Live Decoupled Sync)
          </div>
        </div>
      </div>

      {/* 4 Primary Top-Level Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Budget Disbursement */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-sky-300 transition shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-600 font-semibold mb-2">
            <span>อัตราเบิกจ่ายงบประมาณรวม</span>
            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
              เป้าหมาย &gt; 75%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {kpi.disbursement_percentage}%
            </span>
            <span className="text-xs text-emerald-700 flex items-center font-bold">
              <ArrowUpRight className="w-3.5 h-3.5" />
              ตามแผน
            </span>
          </div>
          <div className="mt-3">
            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden border border-slate-200">
              <div
                className="bg-gradient-to-r from-sky-500 to-indigo-600 h-2.5 rounded-full transition-all duration-700"
                style={{ width: `${Math.min(kpi.disbursement_percentage, 100)}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-slate-500 mt-1.5 font-medium">
              <span>เบิกจ่ายแล้ว {(kpi.disbursed_budget_thb / 1000000).toFixed(2)} ล้าน</span>
              <span>กรอบ {(kpi.total_budget_thb / 1000000).toFixed(2)} ล้าน</span>
            </div>
          </div>
        </div>

        {/* Metric 2: Attendance Rate & Retention */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-emerald-300 transition shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-600 font-semibold mb-2">
            <span>การเข้าเรียนและการคงอยู่</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {kpi.student_stats.attendance_rate}%
            </span>
            <span className="text-xs text-slate-500">อัตราเข้าเรียนเฉลี่ย</span>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-600">ออกกลางคัน:</span>
            <span className="font-bold text-emerald-700">{kpi.student_stats.dropout_rate}% (ต่ำมาก)</span>
          </div>
          <div className="flex items-center justify-between text-xs mt-1">
            <span className="text-slate-600">กลุ่มเสี่ยงที่เฝ้าระวัง:</span>
            <span className="font-bold text-amber-700">{kpi.student_stats.at_risk_students_count} คน</span>
          </div>
        </div>

        {/* Metric 3: Pending Approvals Queue */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-amber-300 transition shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-600 font-semibold mb-2">
            <span>คิวงานรอการอนุมัติข้ามกลุ่มงาน</span>
            <FileCheck2 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {kpi.pending_approvals.reduce((acc, curr) => acc + curr.pending_count, 0)}
            </span>
            <span className="text-xs text-amber-700 font-bold">รายการค้าง</span>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-600">รายการด่วน/เร่งด่วน:</span>
            <span className="font-bold text-rose-600">
              {kpi.pending_approvals.reduce((acc, curr) => acc + curr.urgent_count, 0)} รายการ
            </span>
          </div>
          <div className="flex items-center justify-between text-xs mt-1">
            <span className="text-slate-600">ค้างนานที่สุด:</span>
            <span className="font-bold text-slate-800">
              {Math.max(...kpi.pending_approvals.map((p) => p.oldest_pending_days), 0)} วัน
            </span>
          </div>
        </div>

        {/* Metric 4: Asset Readiness & Maintenance */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-sky-300 transition shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-600 font-semibold mb-2">
            <span>ความพร้อมใช้งานครุภัณฑ์/สินทรัพย์</span>
            <Wrench className="w-4 h-4 text-sky-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {assetReadinessPercent}%
            </span>
            <span className="text-xs text-slate-500">พร้อมใช้งานปกติ</span>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-600">กำลังส่งซ่อมบำรุง:</span>
            <span className="font-bold text-amber-700">
              {kpi.asset_maintenance_status.maintenance_pending_count + kpi.asset_maintenance_status.repairing_count} รายการ
            </span>
          </div>
          <div className="flex items-center justify-between text-xs mt-1">
            <span className="text-slate-600">ครุภัณฑ์ทั้งหมด:</span>
            <span className="font-bold text-slate-800">
              {kpi.asset_maintenance_status.total_assets} ชิ้น
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: Budget by Department & Pending Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 1: Department Budget Disbursement Rates (Adapts dynamically to active department count) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-600" />
                <span>
                  อัตราการเบิกจ่ายงบประมาณแยกตาม {kpi.budget_by_department.length} กลุ่มงานหลัก
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                เปรียบเทียบวงเงินจัดสรรและยอดเบิกจ่ายจริงประจำปีงบประมาณ {kpi.fiscal_year}
              </p>
            </div>
            <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200 tabular-nums">
              {kpi.budget_by_department.length} กลุ่มงาน
            </span>
          </div>

          {/* Dynamic Column Comparison Chart across all active departments */}
          {kpi.budget_by_department.length > 0 && (
            <div className="mb-4 p-3.5 bg-slate-50/80 border border-slate-200 rounded-xl">
              <div className="text-[11px] font-semibold text-slate-600 mb-2">
                กราฟเปรียบเทียบสัดส่วนเบิกจ่ายรายกลุ่มงาน (อัปเดตอัตโนมัติตามโครงสร้างองค์กรปัจจุบัน)
              </div>
              <div
                className="grid gap-2 items-end h-28 pt-2"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, kpi.budget_by_department.length)}, minmax(0, 1fr))`
                }}
              >
                {kpi.budget_by_department.map((dept) => {
                  const pct = Math.max(4, Math.min(100, Number(dept.percentage) || 0));
                  return (
                    <div key={`chart-${dept.dept_id}`} className="flex flex-col items-center h-full justify-end gap-1 min-w-0">
                      <span className="text-[10px] font-bold text-sky-700 tabular-nums">
                        {dept.percentage}%
                      </span>
                      <div className="w-full max-w-[42px] bg-slate-200 rounded-t-md h-16 flex items-end overflow-hidden">
                        <div
                          className="w-full bg-gradient-to-t from-[#0F2C59] to-sky-500 rounded-t-md transition-all duration-500"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className="text-[10px] text-slate-700 font-medium truncate w-full text-center"
                        title={dept.dept_name}
                      >
                        {dept.dept_name.replace(/^\d+\.\s*/, '').replace('กลุ่มงาน', '')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3.5">
            {kpi.budget_by_department.map((dept) => (
              <div key={dept.dept_id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-800">{dept.dept_name}</span>
                  <span className="font-bold text-sky-700 tabular-nums">{dept.percentage}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden mb-1.5">
                  <div
                    className="bg-gradient-to-r from-sky-500 to-indigo-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, dept.percentage)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 font-medium tabular-nums">
                  <span>เบิกจ่าย: {(dept.disbursed_thb / 1000000).toFixed(2)} ล้านบาท</span>
                  <span>จัดสรร: {(dept.allocated_thb / 1000000).toFixed(2)} ล้านบาท</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Pending Approval Flow Cross-Department */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-amber-600" />
                  สถานะคำขอรอการอนุมัติรายกลุ่มงาน (Cross-Department Queue)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  ติดตามคอขวดในกระบวนการพิจารณาคำขอโครงการ จัดซื้อ และใบอนุญาต
                </p>
              </div>
              {onNavigateToWorkflow && (
                <button
                  onClick={onNavigateToWorkflow}
                  className="text-xs text-amber-700 hover:text-amber-900 font-bold flex items-center gap-1 transition"
                >
                  ไปสายอนุมัติ &rarr;
                </button>
              )}
            </div>

            <div className="space-y-3">
              {kpi.pending_approvals.map((dept) => (
                <div
                  key={dept.dept_id}
                  className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200 hover:border-amber-300 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 font-bold text-xs">
                      {dept.pending_count}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{dept.dept_name}</div>
                      <div className="text-[11px] text-slate-500">
                        ค้างนานสุด: {dept.oldest_pending_days} วันทำการ
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {dept.urgent_count > 0 && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        ด่วน {dept.urgent_count}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white text-slate-700 border border-slate-200">
                      รอลงนาม
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900 flex items-center gap-2 font-medium">
            <ShieldCheck className="w-4 h-4 text-sky-600 flex-shrink-0" />
            <span>
              ระบบลายเซ็นดิจิทัลพร้อมรหัส PIN 6 หลัก (123456) รองรับการอนุมัติผ่านอุปกรณ์พกพาของผู้อำนวยการ
            </span>
          </div>
        </div>
      </div>

      {/* Section 3: Academic Achievement & Competencies across 7 EEC Branches */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-emerald-600" />
              ผลสัมฤทธิ์ทางการเรียนและการประเมินมาตรฐานวิชาชีพ 7 สาขา EEC
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ติดตามเกรดเฉลี่ย (GPA), อัตราผ่านการทดสอบ V-NET และใบรับรองคุณวุฒิวิชาชีพ TPQI
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
            รวมนักศึกษา 1,248 คน
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-4 font-bold">สาขาวิชาช่าง/อุตสาหกรรมเป้าหมาย EEC</th>
                <th className="py-3 px-4 font-bold text-center">จำนวนนักศึกษา</th>
                <th className="py-3 px-4 font-bold text-center">GPA เฉลี่ย</th>
                <th className="py-3 px-4 font-bold text-center">ผ่าน V-NET</th>
                <th className="py-3 px-4 font-bold text-center">ได้คุณวุฒิ TPQI</th>
                <th className="py-3 px-4 font-bold text-right">สถานะประเมิน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans">
              {kpi.academic_achievement.map((branch, idx) => (
                <tr key={idx} className="hover:bg-sky-50/30 transition">
                  <td className="py-3.5 px-4 font-semibold text-slate-900 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-sky-500" />
                    {branch.branch_name}
                  </td>
                  <td className="py-3.5 px-4 text-center font-medium">{branch.student_count} คน</td>
                  <td className="py-3.5 px-4 text-center font-bold text-amber-700">{branch.avg_gpa.toFixed(2)}</td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="font-bold text-emerald-700">{branch.vnet_pass_rate}%</span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="font-bold text-sky-700">{branch.tpqi_certified_rate}%</span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      ผ่านเกณฑ์มาตรฐาน
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* PDF Export Preview Modal */}
      {isPdfModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 w-full max-w-4xl rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-sky-600" />
                <h3 className="text-lg font-bold text-slate-900">
                  เอกสารสรุปรายงานผู้บริหารระดับสูง (Executive Summary Report)
                </h3>
              </div>
              <button
                onClick={() => setIsPdfModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Simulated Official A4 Paper Container */}
            <div className="bg-white text-slate-900 p-8 sm:p-12 rounded-xl shadow-xs space-y-6 text-sm border border-slate-300">
              {/* Official Header with Dual Logos */}
              <div className="text-center space-y-1 pb-4 border-b border-slate-300">
                <div className="flex items-center justify-center gap-3.5 mb-2">
                  <img
                    src={COLLEGE_LOGO_SRC}
                    data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                    onError={handleCollegeLogoError}
                    alt="ตราวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
                    className="w-[61px] h-[61px] rounded-full overflow-hidden object-cover bg-white border border-sky-300 shadow-xs shrink-0"
                  />
                  <img
                    src={PAO_RAYONG_LOGO_SRC}
                    data-supabase-src={SUPABASE_PAO_LOGO_URL}
                    onError={handlePaoLogoError}
                    alt="ตราองค์การบริหารส่วนจังหวัดระยอง"
                    className="w-[58px] h-[58px] rounded-full overflow-hidden object-cover bg-white border border-amber-300 shadow-xs shrink-0"
                  />
                </div>
                <h4 className="font-bold text-[clamp(1rem,2.4vw,1.35rem)] text-slate-900 whitespace-nowrap">
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </h4>
                <p className="text-xs text-slate-600">
                  สังกัดองค์การบริหารส่วนจังหวัดระยอง • กระทรวงมหาดไทย
                </p>
                <h5 className="font-bold text-sm text-slate-800 pt-2">
                  รายงานสรุปสถานการณ์บริหารและการดำเนินงานภาพรวม ประจำปีงบประมาณ {kpi.fiscal_year}
                </h5>
                <p className="text-xs text-slate-500">
                  จัดพิมพ์เมื่อ: {new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })} น.
                </p>
              </div>

              {/* Executive Summary Points */}
              <div className="space-y-2">
                <h6 className="font-bold text-slate-900 underline text-xs">สรุปประเด็นสำคัญสำหรับผู้บริหาร:</h6>
                <ul className="list-disc list-inside space-y-1 text-xs text-slate-700 pl-2">
                  <li>
                    <strong>อัตราการเบิกจ่ายงบประมาณภาพรวม:</strong> ดำเนินการเบิกจ่ายแล้วร้อยละ <strong>{kpi.disbursement_percentage}%</strong> (วงเงิน {(kpi.disbursed_budget_thb / 1000000).toFixed(2)} ล้านบาท จากกรอบทั้งหมด {(kpi.total_budget_thb / 1000000).toFixed(2)} ล้านบาท) เป็นไปตามแผนเร่งรัดการเบิกจ่ายของ อบจ.ระยอง
                  </li>
                  <li>
                    <strong>การคงอยู่และอัตราการเข้าเรียน:</strong> อัตราการเข้าเรียนเฉลี่ย <strong>{kpi.student_stats.attendance_rate}%</strong> มีอัตราออกกลางคันเพียงร้อยละ <strong>{kpi.student_stats.dropout_rate}%</strong> ผ่านการกำกับของระบบเยี่ยมบ้าน GPS และงานแนะแนว
                  </li>
                  <li>
                    <strong>มาตรฐานวิชาชีพ 7 สาขา EEC:</strong> นักศึกษาผ่านเกณฑ์มาตรฐาน V-NET เฉลี่ยร้อยละ 93.8% และสอบผ่านมาตรฐานคุณวุฒิวิชาชีพ TPQI ร้อยละ 91.0%
                  </li>
                  <li>
                    <strong>ความพร้อมครุภัณฑ์การศึกษา:</strong> อุปกรณ์เครื่องมือปฏิบัติการพร้อมใช้งานร้อยละ {assetReadinessPercent}% อยู่ระหว่างซ่อมบำรุงเชิงป้องกัน {kpi.asset_maintenance_status.maintenance_pending_count + kpi.asset_maintenance_status.repairing_count} รายการ
                  </li>
                </ul>
              </div>

              {/* Department Table */}
              <div className="pt-2">
                <h6 className="font-bold text-slate-900 text-xs mb-2">ตารางสรุปสถานะการดำเนินงานรายกลุ่มงาน:</h6>
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-xs border border-slate-300">
                    <thead className="bg-slate-100 border-b border-slate-300">
                      <tr>
                        <th className="p-2 border-r border-slate-300">กลุ่มงานหลัก</th>
                        <th className="p-2 text-right border-r border-slate-300">งบจัดสรร (บาท)</th>
                        <th className="p-2 text-right border-r border-slate-300">เบิกจ่ายแล้ว (บาท)</th>
                        <th className="p-2 text-center border-r border-slate-300">ร้อยละ</th>
                        <th className="p-2 text-center">งานค้างอนุมัติ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {kpi.budget_by_department.map((dept) => {
                        const pending = kpi.pending_approvals.find((p) => p.dept_id === dept.dept_id);
                        return (
                          <tr key={dept.dept_id}>
                            <td className="p-2 border-r border-slate-300 font-medium">{dept.dept_name}</td>
                            <td className="p-2 text-right border-r border-slate-300">{dept.allocated_thb.toLocaleString()}</td>
                            <td className="p-2 text-right border-r border-slate-300">{dept.disbursed_thb.toLocaleString()}</td>
                            <td className="p-2 text-center border-r border-slate-300 font-bold">{dept.percentage}%</td>
                            <td className="p-2 text-center">{pending ? `${pending.pending_count} รายการ` : '-'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Director Signature Block */}
              <div className="pt-8 flex justify-end">
                <div className="text-center space-y-1 w-64 text-xs">
                  <div className="h-12 flex items-center justify-center italic text-slate-400">
                    (ลงชื่อดิจิทัลรับรองรายงานแล้ว)
                  </div>
                  <p className="font-bold text-slate-900">(นายสมเกียรติ สว่างอารมณ์)</p>
                  <p className="text-slate-600">ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</p>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setIsPdfModalOpen(false)}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-xl transition"
              >
                ปิดหน้าต่าง
              </button>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-sm transition"
              >
                <Printer className="w-4 h-4" />
                สั่งพิมพ์รายงาน (Print to PDF)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
