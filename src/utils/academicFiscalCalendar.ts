import { useState, useEffect, useCallback } from 'react';

export interface SemesterTermConfig {
  id: string;
  academicYearBe: number;
  semester: '1' | '2' | '3';
  label: string;
  startDate: string;
  endDate: string;
  midtermStartDate: string;
  midtermEndDate: string;
  finalStartDate: string;
  finalEndDate: string;
  notes?: string;
}

export interface AcademicHolidayItem {
  id: string;
  date: string; // YYYY-MM-DD (Gregorian ISO)
  title: string;
  type: 'NATIONAL' | 'ROYAL' | 'BUDDHIST' | 'COLLEGE_SPECIAL';
  academicYearBe: number;
  isHoliday: boolean;
}

export interface AcademicFiscalCalendarConfig {
  rangeStartBe: number;
  futureYearsAhead: number;
  activeAcademicYearBe: number;
  activeSemester: '1' | '2' | '3';
  activeFiscalYearBe: number;
  announcementDocNo: string;
  announcementTitle: string;
  announcementPreamble: string;
  directorName: string;
  directorPosition: string;
  terms: SemesterTermConfig[];
  holidays: AcademicHolidayItem[];
  updatedAt: string;
}

export interface FiscalMonthInfo {
  orderIndex: number; // 1..12 (Oct = 1 .. Sep = 12)
  monthNumber: number; // 1..12 calendar month
  thaiName: string;
  shortThaiName: string;
  yearBe: number;
  yearAd: number;
  quarter: 1 | 2 | 3 | 4;
  daysInMonth: number;
  startDateIso: string;
  endDateIso: string;
}

export interface FiscalQuarterInfo {
  quarter: 1 | 2 | 3 | 4;
  label: string;
  shortLabel: string;
  dateRangeTh: string;
  startDateIso: string;
  endDateIso: string;
  months: FiscalMonthInfo[];
}

export const TRCT_ACADEMIC_CALENDAR_UPDATED_EVENT = 'trct:academic-calendar-updated';
const LOCAL_CACHE_KEY = 'trct_academic_fiscal_calendar_cache_v1';

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม'
];

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.'
];

export function getCurrentThaiBeYear(date: Date = new Date()): number {
  return date.getFullYear() + 543;
}

/**
 * Thai Government Fiscal Year starts Oct 1 and ends Sep 30.
 * Example: Oct 2569 (2026) belongs to Fiscal Year 2570.
 */
export function getCurrentThaiFiscalYear(date: Date = new Date()): number {
  const be = getCurrentThaiBeYear(date);
  const month = date.getMonth() + 1; // 1..12
  return month >= 10 ? be + 1 : be;
}

export function getCurrentThaiFiscalQuarter(date: Date = new Date()): 1 | 2 | 3 | 4 {
  const month = date.getMonth() + 1;
  if (month >= 10) return 1;
  if (month <= 3) return 2;
  if (month <= 6) return 3;
  return 4;
}

export function getCurrentThaiAcademicYear(date: Date = new Date()): number {
  const be = getCurrentThaiBeYear(date);
  const month = date.getMonth() + 1;
  return month >= 5 ? be : be - 1;
}

export function getCurrentThaiSemester(date: Date = new Date()): '1' | '2' | '3' {
  const month = date.getMonth() + 1;
  if (month >= 5 && month <= 10) return '1';
  if (month === 4) return '3';
  return '2';
}

export function formatThaiDate(isoDate?: string): string {
  if (!isoDate) return '-';
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  const yearAd = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const yearBe = yearAd + 543;
  const monthName = THAI_MONTHS_FULL[monthIdx] || '';
  return `${day} ${monthName} ${yearBe}`;
}

export function formatThaiDateShort(isoDate?: string): string {
  if (!isoDate) return '-';
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  const yearAd = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const yearBe = yearAd + 543;
  const monthName = THAI_MONTHS_SHORT[monthIdx] || '';
  return `${day} ${monthName} ${yearBe}`;
}

export function getFiscalYearMonths(fiscalYearBe: number): FiscalMonthInfo[] {
  const fyAd = fiscalYearBe - 543;
  // Fiscal sequence: Oct(10), Nov(11), Dec(12) of (fyAd - 1), then Jan(1)..Sep(9) of fyAd
  const sequence = [10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  return sequence.map((monthNum, idx) => {
    const yearAd = monthNum >= 10 ? fyAd - 1 : fyAd;
    const yearBe = yearAd + 543;
    const daysInMonth = new Date(yearAd, monthNum, 0).getDate();
    const mm = String(monthNum).padStart(2, '0');
    const ddEnd = String(daysInMonth).padStart(2, '0');
    const quarter = (Math.floor(idx / 3) + 1) as 1 | 2 | 3 | 4;
    return {
      orderIndex: idx + 1,
      monthNumber: monthNum,
      thaiName: THAI_MONTHS_FULL[monthNum - 1],
      shortThaiName: THAI_MONTHS_SHORT[monthNum - 1],
      yearBe,
      yearAd,
      quarter,
      daysInMonth,
      startDateIso: `${yearAd}-${mm}-01`,
      endDateIso: `${yearAd}-${mm}-${ddEnd}`
    };
  });
}

export function getFiscalQuarters(fiscalYearBe: number): FiscalQuarterInfo[] {
  const months = getFiscalYearMonths(fiscalYearBe);
  const fyPrev = fiscalYearBe - 1;
  const defs: Array<{ q: 1 | 2 | 3 | 4; label: string; shortLabel: string; rangeTh: string }> = [
    {
      q: 1,
      label: `ไตรมาสที่ 1 (ต.ค. ${fyPrev} – ธ.ค. ${fyPrev})`,
      shortLabel: 'ไตรมาส 1 (Q1)',
      rangeTh: `1 ต.ค. ${fyPrev} – 31 ธ.ค. ${fyPrev}`
    },
    {
      q: 2,
      label: `ไตรมาสที่ 2 (ม.ค. ${fiscalYearBe} – มี.ค. ${fiscalYearBe})`,
      shortLabel: 'ไตรมาส 2 (Q2)',
      rangeTh: `1 ม.ค. ${fiscalYearBe} – 31 มี.ค. ${fiscalYearBe}`
    },
    {
      q: 3,
      label: `ไตรมาสที่ 3 (เม.ย. ${fiscalYearBe} – มิ.ย. ${fiscalYearBe})`,
      shortLabel: 'ไตรมาส 3 (Q3)',
      rangeTh: `1 เม.ย. ${fiscalYearBe} – 30 มิ.ย. ${fiscalYearBe}`
    },
    {
      q: 4,
      label: `ไตรมาสที่ 4 (ก.ค. ${fiscalYearBe} – ก.ย. ${fiscalYearBe})`,
      shortLabel: 'ไตรมาส 4 (Q4)',
      rangeTh: `1 ก.ค. ${fiscalYearBe} – 30 ก.ย. ${fiscalYearBe}`
    }
  ];

  return defs.map((d) => {
    const qMonths = months.filter((m) => m.quarter === d.q);
    return {
      quarter: d.q,
      label: d.label,
      shortLabel: d.shortLabel,
      dateRangeTh: d.rangeTh,
      startDateIso: qMonths[0].startDateIso,
      endDateIso: qMonths[qMonths.length - 1].endDateIso,
      months: qMonths
    };
  });
}

export function buildDefaultTermsForYear(academicYearBe: number): SemesterTermConfig[] {
  const y1 = academicYearBe - 543;
  const y2 = y1 + 1;
  return [
    {
      id: `term-${academicYearBe}-1`,
      academicYearBe,
      semester: '1',
      label: `ภาคเรียนที่ 1/${academicYearBe}`,
      startDate: `${y1}-05-16`,
      midtermStartDate: `${y1}-07-20`,
      midtermEndDate: `${y1}-07-24`,
      finalStartDate: `${y1}-09-21`,
      finalEndDate: `${y1}-09-25`,
      endDate: `${y1}-10-05`,
      notes: 'เปิดภาคเรียนปกติระดับ ปวช. และ ปวส.'
    },
    {
      id: `term-${academicYearBe}-2`,
      academicYearBe,
      semester: '2',
      label: `ภาคเรียนที่ 2/${academicYearBe}`,
      startDate: `${y1}-10-26`,
      midtermStartDate: `${y1}-12-21`,
      midtermEndDate: `${y1}-12-25`,
      finalStartDate: `${y2}-02-22`,
      finalEndDate: `${y2}-02-26`,
      endDate: `${y2}-03-15`,
      notes: 'ภาคเรียนที่ 2 รวมช่วงฝึกประสบการณ์วิชาชีพและสอบมาตรฐานวิชาชีพ'
    },
    {
      id: `term-${academicYearBe}-3`,
      academicYearBe,
      semester: '3',
      label: `ภาคเรียนฤดูร้อน/${academicYearBe}`,
      startDate: `${y2}-03-23`,
      midtermStartDate: `${y2}-04-07`,
      midtermEndDate: `${y2}-04-09`,
      finalStartDate: `${y2}-04-27`,
      finalEndDate: `${y2}-04-29`,
      endDate: `${y2}-05-05`,
      notes: 'ภาคเรียนฤดูร้อน / แก้ผลการเรียน / ปรับพื้นฐาน'
    }
  ];
}

export function buildDefaultThaiHolidaysForYear(academicYearBe: number): AcademicHolidayItem[] {
  const y1 = academicYearBe - 543;
  const y2 = y1 + 1;
  return [
    { id: `hol-${academicYearBe}-01`, date: `${y1}-06-03`, title: 'วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าฯ พระบรมราชินี', type: 'ROYAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-02`, date: `${y1}-07-28`, title: 'วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอยู่หัว', type: 'ROYAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-03`, date: `${y1}-08-12`, title: 'วันเฉลิมพระชนมพรรษาสมเด็จพระบรมราชชนนีพันปีหลวง และวันแม่แห่งชาติ', type: 'ROYAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-04`, date: `${y1}-10-13`, title: 'วันนวมินทรมหาราช', type: 'ROYAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-05`, date: `${y1}-10-23`, title: 'วันปิยมหาราช', type: 'ROYAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-06`, date: `${y1}-12-05`, title: 'วันคล้ายวันพระบรมราชสมภพ ร.9 วันชาติ และวันพ่อแห่งชาติ', type: 'ROYAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-07`, date: `${y1}-12-10`, title: 'วันรัฐธรรมนูญ', type: 'NATIONAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-08`, date: `${y1}-12-31`, title: 'วันสิ้นปี', type: 'NATIONAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-09`, date: `${y2}-01-01`, title: 'วันขึ้นปีใหม่', type: 'NATIONAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-10`, date: `${y2}-04-06`, title: 'วันจักรี', type: 'ROYAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-11`, date: `${y2}-04-13`, title: 'วันสงกรานต์ (วันผู้สูงอายุแห่งชาติ)', type: 'NATIONAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-12`, date: `${y2}-04-14`, title: 'วันสงกรานต์ (วันครอบครัว)', type: 'NATIONAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-13`, date: `${y2}-04-15`, title: 'วันสงกรานต์', type: 'NATIONAL', academicYearBe, isHoliday: true },
    { id: `hol-${academicYearBe}-14`, date: `${y2}-05-04`, title: 'วันฉัตรมงคล', type: 'ROYAL', academicYearBe, isHoliday: true }
  ];
}

export function buildDefaultCalendarConfig(referenceDate: Date = new Date()): AcademicFiscalCalendarConfig {
  const currentAcademicYear = getCurrentThaiAcademicYear(referenceDate);
  const currentFiscalYear = getCurrentThaiFiscalYear(referenceDate);
  const currentSemester = getCurrentThaiSemester(referenceDate);
  const rangeStartBe = Math.min(2560, currentAcademicYear - 8);

  return {
    rangeStartBe,
    futureYearsAhead: 5,
    activeAcademicYearBe: currentAcademicYear,
    activeSemester: currentSemester,
    activeFiscalYearBe: currentFiscalYear,
    announcementDocNo: `ที่ รย ๕๑๐๐๒/ว ${currentAcademicYear}`,
    announcementTitle: `ประกาศวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง เรื่อง กำหนดการเปิด-ปิดภาคเรียน การสอบ และวันหยุดราชการ ประจำปีการศึกษา ${currentAcademicYear}`,
    announcementPreamble:
      'เพื่อให้การบริหารจัดการเรียนการสอน การวัดผลประเมินผล และการดำเนินงานตามปฏิทินการศึกษาของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง เป็นไปด้วยความเรียบร้อยและมีประสิทธิภาพ จึงประกาศกำหนดการประจำปีการศึกษาไว้ดังต่อไปนี้',
    directorName: 'นางสาวสุปราณี เสาวคนธ์',
    directorPosition: 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา',
    terms: [
      ...buildDefaultTermsForYear(currentAcademicYear),
      ...buildDefaultTermsForYear(currentAcademicYear + 1)
    ],
    holidays: [
      ...buildDefaultThaiHolidaysForYear(currentAcademicYear),
      ...buildDefaultThaiHolidaysForYear(currentAcademicYear + 1)
    ],
    updatedAt: referenceDate.toISOString()
  };
}

export function generateDynamicYearList(
  config?: Partial<AcademicFiscalCalendarConfig> | null,
  referenceDate: Date = new Date(),
  mode: 'ACADEMIC' | 'FISCAL' = 'ACADEMIC'
): number[] {
  const currentRef =
    mode === 'FISCAL'
      ? getCurrentThaiFiscalYear(referenceDate)
      : getCurrentThaiAcademicYear(referenceDate);
  const startBe = Math.max(2500, Math.min(Number(config?.rangeStartBe) || 2560, currentRef - 5));
  const ahead = Math.max(1, Math.min(20, Number(config?.futureYearsAhead) || 5));
  const endBe = Math.max(
    currentRef + ahead,
    Number(config?.activeAcademicYearBe) || currentRef,
    Number(config?.activeFiscalYearBe) || currentRef
  );

  const years: number[] = [];
  for (let y = endBe; y >= startBe; y -= 1) {
    years.push(y);
  }
  return years;
}

function readCachedCalendar(): AcademicFiscalCalendarConfig {
  const fallback = buildDefaultCalendarConfig();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      window.localStorage.removeItem(LOCAL_CACHE_KEY);
      return fallback;
    }
    return {
      ...fallback,
      ...parsed,
      terms: Array.isArray(parsed.terms) && parsed.terms.length > 0 ? parsed.terms : fallback.terms,
      holidays: Array.isArray(parsed.holidays) ? parsed.holidays : fallback.holidays
    };
  } catch {
    return fallback;
  }
}

export function cacheAcademicFiscalCalendar(config: AcademicFiscalCalendarConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent(TRCT_ACADEMIC_CALENDAR_UPDATED_EVENT, { detail: config }));
  } catch {
    // Ignore storage quota errors
  }
}

export function useAcademicFiscalCalendar() {
  const [config, setConfig] = useState<AcademicFiscalCalendarConfig>(() => readCachedCalendar());
  const [loading, setLoading] = useState<boolean>(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/system/academic-fiscal-calendar');
      if (res.ok) {
        const json = await res.json();
        if (
          json?.success &&
          json.data &&
          typeof json.data === 'object' &&
          !Array.isArray(json.data) &&
          (typeof json.data.activeAcademicYearBe === 'number' || Array.isArray(json.data.terms))
        ) {
          const fallback = buildDefaultCalendarConfig();
          const merged: AcademicFiscalCalendarConfig = {
            ...fallback,
            ...json.data,
            terms:
              Array.isArray(json.data.terms) && json.data.terms.length > 0
                ? json.data.terms
                : fallback.terms,
            holidays: Array.isArray(json.data.holidays) ? json.data.holidays : fallback.holidays
          };
          setConfig(merged);
          try {
            window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // Keep cached/default dynamic calendar if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const handler = (e: Event) => {
      const custom = e as CustomEvent<AcademicFiscalCalendarConfig | undefined>;
      if (custom.detail) {
        setConfig(custom.detail);
      } else {
        setConfig(readCachedCalendar());
      }
    };
    window.addEventListener(TRCT_ACADEMIC_CALENDAR_UPDATED_EVENT, handler);
    return () => {
      window.removeEventListener(TRCT_ACADEMIC_CALENDAR_UPDATED_EVENT, handler);
    };
  }, [reload]);

  const now = new Date();
  const currentAcademicYear = config.activeAcademicYearBe || getCurrentThaiAcademicYear(now);
  const currentFiscalYear = config.activeFiscalYearBe || getCurrentThaiFiscalYear(now);
  const currentSemester = config.activeSemester || getCurrentThaiSemester(now);
  const currentQuarter = getCurrentThaiFiscalQuarter(now);
  const academicYears = generateDynamicYearList(config, now, 'ACADEMIC');
  const fiscalYears = generateDynamicYearList(config, now, 'FISCAL');

  return {
    config,
    loading,
    reload,
    academicYears,
    fiscalYears,
    currentAcademicYear,
    currentFiscalYear,
    currentSemester,
    currentQuarter
  };
}
