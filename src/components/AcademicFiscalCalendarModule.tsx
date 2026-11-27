/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Module: ปฏิทินการศึกษา ปีงบประมาณ และประกาศเปิด-ปิดภาคเรียน (Dynamic Academic & Fiscal Calendar)
 * Standalone Component in /src/components/
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  CalendarDays,
  CalendarRange,
  FileText,
  Printer,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  Clock,
  Layers,
  Award,
  AlertCircle
} from 'lucide-react';
import { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  type AcademicFiscalCalendarConfig,
  type AcademicHolidayItem,
  type SemesterTermConfig,
  buildDefaultCalendarConfig,
  buildDefaultTermsForYear,
  buildDefaultThaiHolidaysForYear,
  cacheAcademicFiscalCalendar,
  formatThaiDate,
  formatThaiDateShort,
  generateDynamicYearList,
  getCurrentThaiAcademicYear,
  getCurrentThaiFiscalQuarter,
  getCurrentThaiFiscalYear,
  getCurrentThaiSemester,
  getFiscalQuarters
} from '../utils/academicFiscalCalendar.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../constants/brandingAssets.ts';

interface AcademicFiscalCalendarModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (message: string, type?: 'success' | 'error') => void;
}

type CalendarSubTab = 'TERMS' | 'FISCAL_QUARTERS' | 'HOLIDAYS' | 'ANNOUNCEMENT';

const HOLIDAY_TYPE_LABELS: Record<AcademicHolidayItem['type'], string> = {
  NATIONAL: 'วันหยุดราชการประจำปี',
  ROYAL: 'วันสำคัญเกี่ยวกับสถาบันพระมหากษัตริย์',
  BUDDHIST: 'วันสำคัญทางพระพุทธศาสนา',
  COLLEGE_SPECIAL: 'วันหยุด/กิจกรรมพิเศษของวิทยาลัยฯ'
};

export const AcademicFiscalCalendarModule: React.FC<AcademicFiscalCalendarModuleProps> = ({
  currentUser,
  onShowToast
}) => {
  // Strictly place ALL React Hooks unconditionally at the top of the component
  const [config, setConfig] = useState<AcademicFiscalCalendarConfig>(() => buildDefaultCalendarConfig());
  const [subTab, setSubTab] = useState<CalendarSubTab>('TERMS');
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<number>(() =>
    getCurrentThaiAcademicYear()
  );
  const [selectedFiscalYear, setSelectedFiscalYear] = useState<number>(() =>
    getCurrentThaiFiscalYear()
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  // New Holiday Form State
  const [newHolidayDate, setNewHolidayDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [newHolidayTitle, setNewHolidayTitle] = useState<string>('');
  const [newHolidayType, setNewHolidayType] = useState<AcademicHolidayItem['type']>('COLLEGE_SPECIAL');
  const [newHolidayIsOff, setNewHolidayIsOff] = useState<boolean>(true);

  const canEditCalendar = useMemo(() => {
    const role = currentUser.role_code;
    if (role === 'SUPER_ADMIN' || role === 'DEPUTY_ADMIN' || role === 'DEPARTMENT_ADMIN') {
      return true;
    }
    if (
      currentUser.department_id === 'dept-resource' ||
      currentUser.department_id === 'dept-acad' ||
      currentUser.department_id === 'dept-plan'
    ) {
      return true;
    }
    return /บุคลากร|บุคคล|ทะเบียน|วิชาการ|แผน|บริหาร|hr/i.test(
      `${currentUser.position_title || ''} ${currentUser.username || ''}`
    );
  }, [currentUser]);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/system/academic-fiscal-calendar');
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setConfig(json.data);
        setSelectedAcademicYear(
          Number(json.data.activeAcademicYearBe) || getCurrentThaiAcademicYear()
        );
        setSelectedFiscalYear(
          Number(json.data.activeFiscalYearBe) || getCurrentThaiFiscalYear()
        );
        cacheAcademicFiscalCalendar(json.data);
      }
    } catch {
      // Keep default real-time calendar if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const dynamicAcademicYears = useMemo(
    () => generateDynamicYearList(config, new Date(), 'ACADEMIC'),
    [config]
  );

  const dynamicFiscalYears = useMemo(
    () => generateDynamicYearList(config, new Date(), 'FISCAL'),
    [config]
  );

  const fiscalQuarters = useMemo(
    () => getFiscalQuarters(selectedFiscalYear),
    [selectedFiscalYear]
  );

  const termsForSelectedYear = useMemo(() => {
    const existing = config.terms.filter((t) => t.academicYearBe === selectedAcademicYear);
    if (existing.length > 0) {
      return [...existing].sort((a, b) => Number(a.semester) - Number(b.semester));
    }
    return buildDefaultTermsForYear(selectedAcademicYear);
  }, [config.terms, selectedAcademicYear]);

  const holidaysForSelectedYear = useMemo(() => {
    return config.holidays
      .filter((h) => h.academicYearBe === selectedAcademicYear)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [config.holidays, selectedAcademicYear]);

  const realTimeQuarter = useMemo(() => getCurrentThaiFiscalQuarter(), []);
  const realTimeAcademicYear = useMemo(() => getCurrentThaiAcademicYear(), []);
  const realTimeFiscalYear = useMemo(() => getCurrentThaiFiscalYear(), []);
  const realTimeSemester = useMemo(() => getCurrentThaiSemester(), []);

  const handleSaveConfig = async (overrideConfig?: AcademicFiscalCalendarConfig) => {
    const targetConfig = overrideConfig || config;
    setSaving(true);
    try {
      const res = await fetch('/api/system/academic-fiscal-calendar', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetConfig)
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'ไม่สามารถบันทึกปฏิทินกลางได้');
      }
      setConfig(json.data);
      cacheAcademicFiscalCalendar(json.data);
      onShowToast(
        json.message || 'บันทึกปฏิทินการศึกษา ปีงบประมาณ และซิงค์ทุกโมดูลเรียบร้อยแล้ว'
      );
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกปฏิทิน',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateTermField = (
    semester: '1' | '2' | '3',
    field: keyof SemesterTermConfig,
    value: string
  ) => {
    setConfig((prev) => {
      const hasYearTerms = prev.terms.some((t) => t.academicYearBe === selectedAcademicYear);
      const baseTerms = hasYearTerms
        ? prev.terms
        : [...prev.terms, ...buildDefaultTermsForYear(selectedAcademicYear)];

      return {
        ...prev,
        terms: baseTerms.map((t) =>
          t.academicYearBe === selectedAcademicYear && t.semester === semester
            ? { ...t, [field]: value }
            : t
        )
      };
    });
  };

  const handleGenerateYearDefaults = () => {
    const generatedTerms = buildDefaultTermsForYear(selectedAcademicYear);
    setConfig((prev) => {
      const otherTerms = prev.terms.filter((t) => t.academicYearBe !== selectedAcademicYear);
      return {
        ...prev,
        terms: [...otherTerms, ...generatedTerms]
      };
    });
    onShowToast(`สร้างเทมเพลตกำหนดการ 3 ภาคเรียน ประจำปีการศึกษา ${selectedAcademicYear} แล้ว (กดบันทึกเพื่อยืนยัน)`);
  };

  const handlePopulateStandardHolidays = () => {
    const stdHolidays = buildDefaultThaiHolidaysForYear(selectedAcademicYear);
    setConfig((prev) => {
      const existingKeys = new Set(
        prev.holidays.map((h) => `${h.academicYearBe}-${h.date}-${h.title}`)
      );
      const toAdd = stdHolidays.filter(
        (h) => !existingKeys.has(`${h.academicYearBe}-${h.date}-${h.title}`)
      );
      return {
        ...prev,
        holidays: [...prev.holidays, ...toAdd]
      };
    });
    onShowToast(`เพิ่มวันหยุดราชการมาตรฐานประจำปีการศึกษา ${selectedAcademicYear} เรียบร้อยแล้ว`);
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayDate || !newHolidayTitle.trim()) return;

    const item: AcademicHolidayItem = {
      id: `hol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: newHolidayDate,
      title: newHolidayTitle.trim(),
      type: newHolidayType,
      academicYearBe: selectedAcademicYear,
      isHoliday: newHolidayIsOff
    };

    setConfig((prev) => ({
      ...prev,
      holidays: [...prev.holidays, item]
    }));
    setNewHolidayTitle('');
    onShowToast('เพิ่มวันหยุด/วันสำคัญในรายการแล้ว (กดบันทึกเพื่อเก็บลงฐานข้อมูล)');
  };

  const handleDeleteHoliday = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      holidays: prev.holidays.filter((h) => h.id !== id)
    }));
  };

  const handlePrintAnnouncement = () => {
    setSubTab('ANNOUNCEMENT');
    window.setTimeout(() => {
      window.print();
    }, 180);
  };

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 14mm 16mm;
          }
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          .a4-announcement-sheet {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
          }
        }
      `}</style>

      {/* Top Hero Header */}
      <div className="no-print bg-gradient-to-br from-[#0F2C59] via-[#133b76] to-[#1e3a8a] text-white rounded-2xl p-6 shadow-md relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-64 h-64 bg-amber-400/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400 text-slate-950 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Dynamic Real-Time Calendar Hub
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/15 border border-white/25">
                กลุ่มงานบริหารทั่วไป / ตั้งค่าระบบกลาง
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              ปฏิทินการศึกษา ปีงบประมาณ และประกาศเปิด-ปิดภาคเรียน
            </h2>
            <p className="text-xs sm:text-sm text-sky-100 mt-1">
              สร้างช่วงปีการศึกษาและปีงบประมาณ (1 ต.ค. – 30 ก.ย.) อัตโนมัติตามเวลาจริง รองรับอดีต-อนาคตไม่จำกัด 3 ปี และซิงค์ไปยังทุกหน้าจอของระบบ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={loadCalendar}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>

            <button
              type="button"
              onClick={handlePrintAnnouncement}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-sm flex items-center gap-1.5 transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>ออกประกาศวิทยาลัยฯ เรื่อง กำหนดการเปิด-ปิดภาคเรียน (Print / PDF A4)</span>
            </button>

            {canEditCalendar && (
              <button
                type="button"
                onClick={() => handleSaveConfig()}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-sm flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'กำลังบันทึก...' : 'บันทึกและซิงค์ทั้งระบบ'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 Live Dynamic Status Cards */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span>ปีการศึกษาปัจจุบัน (ระบบกลาง)</span>
            <CalendarDays className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            พ.ศ. {config.activeAcademicYearBe}
          </div>
          <div className="text-xs text-sky-700 font-semibold mt-1">
            ภาคเรียนที่ {config.activeSemester} • เวลาจริง: {realTimeSemester}/{realTimeAcademicYear}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span>ปีงบประมาณ (1 ต.ค. – 30 ก.ย.)</span>
            <Layers className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            พ.ศ. {config.activeFiscalYearBe}
          </div>
          <div className="text-xs text-emerald-700 font-semibold mt-1">
            ขณะนี้อยู่ในไตรมาสที่ {realTimeQuarter} (Q{realTimeQuarter}) • ปีจริง {realTimeFiscalYear}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span>ช่วงปีอัตโนมัติ (Dynamic Range)</span>
            <CalendarRange className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {dynamicAcademicYears[dynamicAcademicYears.length - 1]} – {dynamicAcademicYears[0]}
          </div>
          <div className="text-xs text-indigo-700 font-semibold mt-1">
            ครอบคลุม {dynamicAcademicYears.length} ปี (อดีตถึงอนาคตอัตโนมัติ)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1">
            <span>วันหยุด/กำหนดการปี {selectedAcademicYear}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {holidaysForSelectedYear.length} รายการ
          </div>
          <div className="text-xs text-amber-700 font-semibold mt-1">
            กำหนดการภาคเรียน: {termsForSelectedYear.length} ภาคเรียน
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs + Active Selector Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('TERMS')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'TERMS'
                ? 'bg-[#0F2C59] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>เปิด-ปิดภาคเรียน & วันสอบ</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('FISCAL_QUARTERS')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'FISCAL_QUARTERS'
                ? 'bg-[#0F2C59] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" />
            <span>รอบปีงบประมาณ 12 เดือน & ไตรมาส 1–4</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('HOLIDAYS')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'HOLIDAYS'
                ? 'bg-[#0F2C59] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>วันหยุดราชการและวันสำคัญ</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('ANNOUNCEMENT')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'ANNOUNCEMENT'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>ร่างประกาศเปิด-ปิดภาคเรียน (PDF A4)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="font-semibold text-slate-600">ปีการศึกษาที่จัดการ:</label>
          <select
            value={selectedAcademicYear}
            onChange={(e) => setSelectedAcademicYear(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 font-bold text-slate-900 tabular-nums"
          >
            {dynamicAcademicYears.map((y) => (
              <option key={y} value={y}>
                ปีการศึกษา {y} {y === realTimeAcademicYear ? '(ปีปัจจุบัน)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* =====================================================================
          SUB-TAB 1: TERMS & EXAM DATES + GLOBAL ACTIVE YEAR SETTINGS
         ===================================================================== */}
      {subTab === 'TERMS' && (
        <div className="no-print space-y-5">
          {/* Global Active Period & Dynamic Year Range Settings */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ตั้งค่าปีการศึกษา/ปีงบประมาณหลัก และช่วงปีอัตโนมัติ (Active System Period)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  ค่านี้จะถูกนำไปใช้เป็นตัวเลือกเริ่มต้นใน Executive Console, รายงาน อบจ.ระยอง และโมดูลงานต่างๆ
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateYearDefaults}
                disabled={!canEditCalendar}
                className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>สร้างกำหนดการ 3 ภาคเรียนปี {selectedAcademicYear} อัตโนมัติ</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ปีการศึกษาปัจจุบัน (Active)
                </label>
                <select
                  disabled={!canEditCalendar}
                  value={config.activeAcademicYearBe}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      activeAcademicYearBe: Number(e.target.value)
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-900 tabular-nums"
                >
                  {dynamicAcademicYears.map((y) => (
                    <option key={y} value={y}>
                      พ.ศ. {y}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ภาคเรียนปัจจุบัน (Active)
                </label>
                <select
                  disabled={!canEditCalendar}
                  value={config.activeSemester}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      activeSemester: e.target.value as '1' | '2' | '3'
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-900"
                >
                  <option value="1">ภาคเรียนที่ 1</option>
                  <option value="2">ภาคเรียนที่ 2</option>
                  <option value="3">ภาคเรียนฤดูร้อน</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ปีงบประมาณปัจจุบัน (Active)
                </label>
                <select
                  disabled={!canEditCalendar}
                  value={config.activeFiscalYearBe}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      activeFiscalYearBe: Number(e.target.value)
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-900 tabular-nums"
                >
                  {dynamicFiscalYears.map((y) => (
                    <option key={y} value={y}>
                      ปีงบประมาณ {y}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ปีเริ่มต้นในตัวเลือกย้อนหลัง (พ.ศ.)
                </label>
                <input
                  type="number"
                  min={2540}
                  max={realTimeAcademicYear}
                  disabled={!canEditCalendar}
                  value={config.rangeStartBe}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      rangeStartBe: Number(e.target.value) || 2560
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-900 tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  เผื่อปีล่วงหน้าอัตโนมัติ (จำนวนปี)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  disabled={!canEditCalendar}
                  value={config.futureYearsAhead}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      futureYearsAhead: Math.max(1, Math.min(20, Number(e.target.value) || 5))
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-900 tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* 3 Semester Cards for Selected Academic Year */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {termsForSelectedYear.map((term) => (
              <div
                key={`${term.academicYearBe}-${term.semester}`}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3.5"
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                      ปีการศึกษา {term.academicYearBe}
                    </span>
                    <h4 className="text-base font-bold text-slate-900 mt-1">{term.label}</h4>
                  </div>
                  {config.activeAcademicYearBe === term.academicYearBe &&
                    config.activeSemester === term.semester && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>ภาคเรียนปัจจุบัน</span>
                      </span>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">วันเปิดภาคเรียน</label>
                    <input
                      type="date"
                      disabled={!canEditCalendar}
                      value={term.startDate}
                      onChange={(e) =>
                        handleUpdateTermField(term.semester, 'startDate', e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">วันปิดภาคเรียน</label>
                    <input
                      type="date"
                      disabled={!canEditCalendar}
                      value={term.endDate}
                      onChange={(e) =>
                        handleUpdateTermField(term.semester, 'endDate', e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">เริ่มสอบกลางภาค</label>
                    <input
                      type="date"
                      disabled={!canEditCalendar}
                      value={term.midtermStartDate}
                      onChange={(e) =>
                        handleUpdateTermField(term.semester, 'midtermStartDate', e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">สิ้นสุดสอบกลางภาค</label>
                    <input
                      type="date"
                      disabled={!canEditCalendar}
                      value={term.midtermEndDate}
                      onChange={(e) =>
                        handleUpdateTermField(term.semester, 'midtermEndDate', e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">เริ่มสอบปลายภาค</label>
                    <input
                      type="date"
                      disabled={!canEditCalendar}
                      value={term.finalStartDate}
                      onChange={(e) =>
                        handleUpdateTermField(term.semester, 'finalStartDate', e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">สิ้นสุดสอบปลายภาค</label>
                    <input
                      type="date"
                      disabled={!canEditCalendar}
                      value={term.finalEndDate}
                      onChange={(e) =>
                        handleUpdateTermField(term.semester, 'finalEndDate', e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    หมายเหตุ / กิจกรรมสำคัญประจำภาคเรียน
                  </label>
                  <input
                    type="text"
                    disabled={!canEditCalendar}
                    value={term.notes || ''}
                    onChange={(e) =>
                      handleUpdateTermField(term.semester, 'notes', e.target.value)
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800"
                  />
                </div>

                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600 space-y-0.5 tabular-nums">
                  <div>
                    • เปิด-ปิดเรียน: <strong className="text-slate-900">{formatThaiDateShort(term.startDate)} – {formatThaiDateShort(term.endDate)}</strong>
                  </div>
                  <div>
                    • สอบกลางภาค: <strong>{formatThaiDateShort(term.midtermStartDate)} – {formatThaiDateShort(term.midtermEndDate)}</strong>
                  </div>
                  <div>
                    • สอบปลายภาค: <strong>{formatThaiDateShort(term.finalStartDate)} – {formatThaiDateShort(term.finalEndDate)}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 2: FISCAL YEAR 12 MONTHS & QUARTERS 1-4
         ===================================================================== */}
      {subTab === 'FISCAL_QUARTERS' && (
        <div className="no-print space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                รอบปีงบประมาณ พ.ศ. {selectedFiscalYear} (1 ตุลาคม {selectedFiscalYear - 1} – 30 กันยายน {selectedFiscalYear})
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                แสดงโครงสร้างรายไตรมาส (ไตรมาสที่ 1–4) และรายเดือนครบทั้ง 12 เดือน ตามปีงบประมาณภาครัฐและ อปท. (อบจ.ระยอง)
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <label className="font-semibold text-slate-700">เลือกปีงบประมาณ:</label>
              <select
                value={selectedFiscalYear}
                onChange={(e) => setSelectedFiscalYear(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-bold text-slate-900 tabular-nums"
              >
                {dynamicFiscalYears.map((fy) => (
                  <option key={fy} value={fy}>
                    ปีงบประมาณ {fy} {fy === realTimeFiscalYear ? '(ปัจจุบัน)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fiscalQuarters.map((q) => {
              const isCurrentQ = selectedFiscalYear === realTimeFiscalYear && q.quarter === realTimeQuarter;
              return (
                <div
                  key={q.quarter}
                  className={`bg-white rounded-2xl p-5 border shadow-xs space-y-3 ${
                    isCurrentQ ? 'border-emerald-400 ring-2 ring-emerald-100' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#0F2C59] text-white text-xs font-bold tabular-nums">
                          {q.shortLabel}
                        </span>
                        {isCurrentQ && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                            ไตรมาสปัจจุบันตามเวลาจริง
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 mt-1.5">{q.label}</h4>
                    </div>
                    <span className="text-xs font-semibold text-slate-600 tabular-nums">
                      {q.dateRangeTh}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {q.months.map((m) => {
                      const monthHolidays = config.holidays.filter(
                        (h) => h.date >= m.startDateIso && h.date <= m.endDateIso
                      );
                      return (
                        <div
                          key={m.orderIndex}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-sky-700 tabular-nums">
                              เดือนที่ {m.orderIndex}/12
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {m.daysInMonth} วัน
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {m.thaiName} {m.yearBe}
                          </div>
                          <div className="text-[11px] text-slate-600 tabular-nums">
                            วันหยุด/สำคัญ: {monthHolidays.length} วัน
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 3: HOLIDAYS & SPECIAL DATES MANAGER
         ===================================================================== */}
      {subTab === 'HOLIDAYS' && (
        <div className="no-print space-y-5">
          {canEditCalendar && (
            <form
              onSubmit={handleAddHoliday}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  เพิ่มวันหยุดราชการ / วันสำคัญ / วันหยุดพิเศษของวิทยาลัยฯ (ปีการศึกษา {selectedAcademicYear})
                </h3>
                <button
                  type="button"
                  onClick={handlePopulateStandardHolidays}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>โหลดวันหยุดราชการไทยมาตรฐานของปี {selectedAcademicYear}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs items-end">
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">วันที่</label>
                  <input
                    type="date"
                    required
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 tabular-nums"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block font-semibold text-slate-700 mb-1">ชื่อวันสำคัญ / วันหยุด</label>
                  <input
                    type="text"
                    required
                    value={newHolidayTitle}
                    onChange={(e) => setNewHolidayTitle(e.target.value)}
                    placeholder="เช่น วันสถาปนาวิทยาลัยฯ หรือ วันหยุดชดเชย..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">ประเภท</label>
                  <select
                    value={newHolidayType}
                    onChange={(e) =>
                      setNewHolidayType(e.target.value as AcademicHolidayItem['type'])
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                  >
                    {Object.entries(HOLIDAY_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newHolidayIsOff}
                      onChange={(e) => setNewHolidayIsOff(e.target.checked)}
                    />
                    <span>งดการเรียน</span>
                  </label>
                  <button
                    type="submit"
                    className="ml-auto px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่ม</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">
                รายการวันหยุดราชการและวันสำคัญ ประจำปีการศึกษา {selectedAcademicYear} ({holidaysForSelectedYear.length} รายการ)
              </h3>
              <span className="text-xs text-slate-500">
                อย่าลืมกด &ldquo;บันทึกและซิงค์ทั้งระบบ&rdquo; ด้านบนหลังแก้ไข
              </span>
            </div>

            {holidaysForSelectedYear.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl space-y-2">
                <AlertCircle className="w-6 h-6 text-slate-400 mx-auto" />
                <p>ยังไม่มีข้อมูลวันหยุดสำหรับปีการศึกษา {selectedAcademicYear}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-bold">วันที่ (พ.ศ.)</th>
                      <th className="py-2.5 px-3 font-bold">ชื่อวันสำคัญ / วันหยุด</th>
                      <th className="py-2.5 px-3 font-bold">ประเภท</th>
                      <th className="py-2.5 px-3 font-bold text-center">สถานะการเรียนการสอน</th>
                      {canEditCalendar && <th className="py-2.5 px-3 font-bold text-right">จัดการ</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {holidaysForSelectedYear.map((hol) => (
                      <tr key={hol.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatThaiDate(hol.date)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-800">{hol.title}</td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {HOLIDAY_TYPE_LABELS[hol.type] || hol.type}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              hol.isHoliday
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {hol.isHoliday ? 'หยุดราชการ / งดเรียน' : 'วันสำคัญ (เปิดเรียนปกติ)'}
                          </span>
                        </td>
                        {canEditCalendar && (
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteHoliday(hol.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="ลบรายการ"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 4: OFFICIAL PRINTABLE A4 ANNOUNCEMENT
         ===================================================================== */}
      {subTab === 'ANNOUNCEMENT' && (
        <div className="space-y-4">
          {canEditCalendar && (
            <div className="no-print bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  ปรับแต่งข้อความประกาศราชการก่อนสั่งพิมพ์ (A4 Portrait)
                </h3>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#8B1E1E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>สั่งพิมพ์ / บันทึกเป็น PDF A4</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">เลขที่หนังสือประกาศ</label>
                  <input
                    type="text"
                    value={config.announcementDocNo}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, announcementDocNo: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">หัวเรื่องประกาศ</label>
                  <input
                    type="text"
                    value={config.announcementTitle}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, announcementTitle: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ชื่อผู้ลงนามประกาศ</label>
                  <input
                    type="text"
                    value={config.directorName}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, directorName: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">ตำแหน่งผู้ลงนาม</label>
                  <input
                    type="text"
                    value={config.directorPosition}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, directorPosition: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">ข้อความอารัมภบทประกาศ</label>
                  <textarea
                    rows={2}
                    value={config.announcementPreamble}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, announcementPreamble: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Official A4 Sheet */}
          <div className="a4-announcement-sheet bg-white border border-slate-300 rounded-2xl shadow-sm max-w-[820px] mx-auto p-8 sm:p-12 text-slate-900 space-y-5">
            <div className="text-center space-y-1.5 pb-4 border-b-2 border-slate-800">
              <div className="flex items-center justify-center gap-4 mb-2">
                <img
                  src={COLLEGE_LOGO_SRC}
                  data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                  onError={handleCollegeLogoError}
                  alt="ตราวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
                  className="w-[62px] h-[62px] rounded-full object-cover bg-white border border-sky-300"
                />
                <img
                  src={PAO_RAYONG_LOGO_SRC}
                  data-supabase-src={SUPABASE_PAO_LOGO_URL}
                  onError={handlePaoLogoError}
                  alt="ตราองค์การบริหารส่วนจังหวัดระยอง"
                  className="w-[58px] h-[58px] rounded-full object-cover bg-white border border-amber-300"
                />
              </div>
              <div className="text-xs font-semibold text-slate-600">{config.announcementDocNo}</div>
              <h2 className="text-lg font-bold text-slate-950">
                ประกาศวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
              </h2>
              <p className="text-sm font-bold text-slate-800">
                เรื่อง กำหนดการเปิด-ปิดภาคเรียน การสอบ และวันหยุดราชการ ประจำปีการศึกษา {selectedAcademicYear}
              </p>
              <p className="text-xs text-slate-600">
                สังกัดองค์การบริหารส่วนจังหวัดระยอง • กรมส่งเสริมการปกครองท้องถิ่น กระทรวงมหาดไทย
              </p>
            </div>

            <p className="text-sm leading-relaxed indent-8 text-slate-800">
              {config.announcementPreamble}
            </p>

            {/* Terms Table */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                1. กำหนดการเปิด-ปิดภาคเรียน และตารางสอบ ประจำปีการศึกษา {selectedAcademicYear}
              </h3>
              <table className="w-full text-xs border border-slate-400 border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-900">
                    <th className="p-2 border border-slate-400 text-left font-bold">ภาคเรียน</th>
                    <th className="p-2 border border-slate-400 text-center font-bold">เปิดภาคเรียน</th>
                    <th className="p-2 border border-slate-400 text-center font-bold">สอบกลางภาค</th>
                    <th className="p-2 border border-slate-400 text-center font-bold">สอบปลายภาค</th>
                    <th className="p-2 border border-slate-400 text-center font-bold">ปิดภาคเรียน</th>
                  </tr>
                </thead>
                <tbody>
                  {termsForSelectedYear.map((t) => (
                    <tr key={t.id}>
                      <td className="p-2 border border-slate-400 font-semibold">{t.label}</td>
                      <td className="p-2 border border-slate-400 text-center tabular-nums">
                        {formatThaiDateShort(t.startDate)}
                      </td>
                      <td className="p-2 border border-slate-400 text-center tabular-nums">
                        {formatThaiDateShort(t.midtermStartDate)} – {formatThaiDateShort(t.midtermEndDate)}
                      </td>
                      <td className="p-2 border border-slate-400 text-center tabular-nums">
                        {formatThaiDateShort(t.finalStartDate)} – {formatThaiDateShort(t.finalEndDate)}
                      </td>
                      <td className="p-2 border border-slate-400 text-center tabular-nums">
                        {formatThaiDateShort(t.endDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Holidays Summary */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                2. วันหยุดราชการและวันสำคัญ ประจำปีการศึกษา {selectedAcademicYear}
              </h3>
              {holidaysForSelectedYear.length === 0 ? (
                <p className="text-xs text-slate-600 pl-4">- ตามประกาศวันหยุดราชการประจำปีของคณะรัฐมนตรี</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs pl-2">
                  {holidaysForSelectedYear.map((h) => (
                    <div key={h.id} className="flex items-baseline gap-2">
                      <span className="font-semibold tabular-nums shrink-0">
                        • {formatThaiDateShort(h.date)}
                      </span>
                      <span className="text-slate-800">{h.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Signature */}
            <div className="pt-8 flex justify-end">
              <div className="text-center text-xs space-y-1 w-72">
                <p className="text-slate-700 pb-6">
                  ประกาศ ณ วันที่ {formatThaiDate(new Date().toISOString().slice(0, 10))}
                </p>
                <p className="font-bold text-slate-950">({config.directorName})</p>
                <p className="text-slate-700">{config.directorPosition}</p>
                <p className="text-slate-600">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
