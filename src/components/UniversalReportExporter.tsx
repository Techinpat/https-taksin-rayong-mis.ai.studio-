import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import PptxGenJS from 'pptxgenjs';
import {
  X,
  Printer,
  FileText,
  FileSpreadsheet,
  Presentation,
  FileCode2,
  AlignLeft,
  RefreshCw,
  CheckCircle2,
  Type,
  SlidersHorizontal,
  Download,
  Building2,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError,
} from '../constants/brandingAssets.ts';

export type OfficialFontMode = 'TH_SARABUN_PSK' | 'TH_SARABUN_IT9';

export interface CapturedTableData {
  id: string;
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface CapturedKpiMetric {
  label: string;
  value: string;
}

export interface UniversalReportPayload {
  title?: string;
  docNumber?: string;
  departmentName?: string;
  recipient?: string;
  summaryText?: string;
  kpis?: CapturedKpiMetric[];
  tables?: CapturedTableData[];
  notes?: string[];
  signatoryName?: string;
  signatoryPosition?: string;
}

export interface UniversalReportExporterProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  currentUser: EnrichedAuthUser | null;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

export const OPEN_UNIVERSAL_EXPORTER_EVENT = 'trct:open-universal-report-exporter';

export function triggerUniversalReportExporter(payload?: UniversalReportPayload) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OPEN_UNIVERSAL_EXPORTER_EVENT, { detail: payload || null })
  );
}

const THAI_DIGITS = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
const UTF8_BOM = '\uFEFF';

export function toThaiNumerals(input: string): string {
  return String(input ?? '').replace(/[0-9]/g, (digit) => THAI_DIGITS[Number(digit)] || digit);
}

export function formatOfficialNumberDisplay(
  input: string,
  fontMode: OfficialFontMode
): string {
  const str = String(input ?? '');
  return fontMode === 'TH_SARABUN_IT9' ? toThaiNumerals(str) : str;
}

function getCurrentThaiDateLabel(): string {
  const now = new Date();
  const thaiMonths = [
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
    'ธันวาคม',
  ];
  const day = now.getDate();
  const month = thaiMonths[now.getMonth()];
  const yearBe = now.getFullYear() + 543;
  return `${day} ${month} ${yearBe}`;
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCsvCell(raw: string): string {
  const s = String(raw ?? '').replace(/\r?\n/g, ' ');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const TAB_FALLBACK_TITLES: Record<string, string> = {
  my_workspace: 'รายงานภาระงานและเอกสารส่วนตัว (My Workspace)',
  executive_dashboard: 'รายงานผู้บริหารสถานศึกษา (Executive MIS Dashboard)',
  executive_workload: 'รายงานวิเคราะห์ภาระงานบุคลากรและมอบหมายงาน (Executive Workload)',
  project_lifecycle_budget: 'รายงานบริหารจัดการโครงการและงบประมาณครบวงจร',
  project_management_plan: 'รายงานแผนปฏิบัติการและโครงการ (Project Management)',
  strategic_budget_plan: 'รายงานแผนยุทธศาสตร์และงบประมาณประจำปี',
  e_saraban_audit: 'รายงานทะเบียนหนังสือราชการ (E-Saraban & Audit Trail)',
  academic_timetable_sub: 'รายงานตารางเรียน-ตารางสอน และบันทึกการสอนแทน',
  student_registry: 'รายงานทะเบียนข้อมูลนักเรียน นักศึกษา (ศธ.02)',
  std02_sync: 'รายงานผลการตรวจสอบและเชื่อมต่อข้อมูล ศธ.02',
  fee_billing_management: 'รายงานการเงินและติดตามค่าลงทะเบียน',
  inventory_online_report: 'รายงานควบคุมและตรวจสอบพัสดุออนไลน์',
  central_vehicle_management: 'รายงานการบริหารจัดการรถยนต์ส่วนกลาง',
  smart_gate_reconciliation: 'รายงานกระทบยอดเวลาเข้า-ออกสถานศึกษา (Smart-Gate)',
  provincial_executive_dashboard: 'รายงานภาพรวมระดับต้นสังกัด (อบจ.ระยอง)',
};

function cleanExtractedText(el: Element | null): string {
  if (!el) return '';
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}

function captureActivePageContent(activeTab: string): {
  title: string;
  kpis: CapturedKpiMetric[];
  tables: CapturedTableData[];
  notes: string[];
} {
  if (typeof document === 'undefined') {
    return {
      title: TAB_FALLBACK_TITLES[activeTab] || 'รายงานสารสนเทศสถานศึกษา',
      kpis: [],
      tables: [],
      notes: [],
    };
  }

  // Prefer open print/report dialog if one is active (excluding our own exporter dialog)
  const dialogs = Array.from(
    document.querySelectorAll('[role="dialog"]:not([data-universal-exporter="true"])')
  );
  const activeDialog = dialogs.length > 0 ? dialogs[dialogs.length - 1] : null;
  const rootEl =
    activeDialog ||
    document.querySelector('[data-report-export-root="true"]') ||
    document.querySelector('main') ||
    document.body;

  // 1. Extract Heading
  const headingEl = rootEl.querySelector('h1, h2');
  const extractedHeading = cleanExtractedText(headingEl);
  const title =
    extractedHeading && extractedHeading.length >= 4
      ? extractedHeading
      : TAB_FALLBACK_TITLES[activeTab] || 'รายงานข้อมูลสารสนเทศสถานศึกษา';

  // 2. Extract Visible Data Tables
  const tableElements = Array.from(rootEl.querySelectorAll('table')).filter((tbl) => {
    if (tbl.closest('[data-universal-exporter="true"]')) return false;
    if (tbl.closest('[data-guide-internal-ui="true"]')) return false;
    const style = window.getComputedStyle(tbl);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });

  const tables: CapturedTableData[] = [];
  tableElements.forEach((tbl, tIdx) => {
    const headerRow = tbl.querySelector('thead tr') || tbl.querySelector('tr');
    const headers = headerRow
      ? Array.from(headerRow.querySelectorAll('th, td')).map((c) => cleanExtractedText(c))
      : [];

    const bodyRowsEls = Array.from(
      tbl.querySelectorAll('tbody tr').length > 0
        ? tbl.querySelectorAll('tbody tr')
        : Array.from(tbl.querySelectorAll('tr')).slice(1)
    );

    const rows: string[][] = [];
    bodyRowsEls.forEach((tr) => {
      const cells = Array.from(tr.querySelectorAll('td, th')).map((cell) => {
        // Avoid dumping interactive button labels like "รายละเอียด" alone if other text exists
        const clone = cell.cloneNode(true) as HTMLElement;
        clone.querySelectorAll('button, select').forEach((ctrl) => {
          if (ctrl instanceof HTMLSelectElement) {
            const selectedOpt = ctrl.options[ctrl.selectedIndex];
            const span = document.createElement('span');
            span.textContent = selectedOpt ? selectedOpt.text : ctrl.value;
            ctrl.replaceWith(span);
          } else {
            ctrl.remove();
          }
        });
        return cleanExtractedText(clone) || cleanExtractedText(cell);
      });
      if (cells.some((c) => c.length > 0)) {
        rows.push(cells);
      }
    });

    if (headers.length > 0 || rows.length > 0) {
      const nearestPrevHeading = tbl.closest('div')?.parentElement?.querySelector('h2, h3') ?? null;
      const caption =
        cleanExtractedText(tbl.querySelector('caption')) ||
        cleanExtractedText(nearestPrevHeading) ||
        `ตารางข้อมูลที่ ${tIdx + 1}`;
      tables.push({
        id: `tbl-${tIdx + 1}`,
        caption,
        headers,
        rows: rows.slice(0, 120),
      });
    }
  });

  // 3. Extract Summary KPIs / Key Text Snippets (lightweight heuristic)
  const kpis: CapturedKpiMetric[] = [];
  const kpiCandidates = Array.from(
    rootEl.querySelectorAll('.grid > div, [data-kpi-card="true"]')
  ).slice(0, 12);
  kpiCandidates.forEach((box) => {
    if (box.querySelector('table')) return;
    const textParts = Array.from(box.children)
      .map((child) => cleanExtractedText(child))
      .filter((t) => t.length > 0 && t.length <= 70);
    if (textParts.length >= 2 && textParts.length <= 4) {
      const label = textParts[0];
      const value = textParts[1];
      if (
        label &&
        value &&
        /\d/.test(value) &&
        !kpis.some((k) => k.label === label) &&
        kpis.length < 6
      ) {
        kpis.push({ label, value });
      }
    }
  });

  // 4. Extract concise summary paragraphs
  const notes: string[] = [];
  Array.from(rootEl.querySelectorAll('p'))
    .slice(0, 10)
    .forEach((p) => {
      if (p.closest('table') || p.closest('button')) return;
      const txt = cleanExtractedText(p);
      if (txt.length >= 16 && txt.length <= 260 && !notes.includes(txt) && notes.length < 4) {
        notes.push(txt);
      }
    });

  return { title, kpis, tables, notes };
}

function buildOfficialFontFaceCss(fontMode: OfficialFontMode): string {
  const activeStack =
    fontMode === 'TH_SARABUN_IT9'
      ? `'TH Sarabun IT๙', 'TH SarabunIT9', 'TH Sarabun PSK', 'TH SarabunPSK', 'Sarabun', sans-serif`
      : `'TH Sarabun PSK', 'TH SarabunPSK', 'Sarabun', sans-serif`;

  return `
    @font-face {
      font-family: 'TH Sarabun PSK';
      src: local('TH Sarabun PSK'), local('THSarabunPSK'), local('TH Sarabun New'), local('Sarabun');
      font-weight: 400;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: 'TH Sarabun PSK';
      src: local('TH Sarabun PSK Bold'), local('THSarabunPSK-Bold'), local('TH Sarabun New Bold'), local('Sarabun Bold');
      font-weight: 700;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: 'TH Sarabun IT๙';
      src: local('TH Sarabun IT๙'), local('THSarabunIT9'), local('TH Sarabun PSK'), local('THSarabunPSK'), local('Sarabun');
      font-weight: 400;
      font-style: normal;
      font-display: swap;
    }
    @font-face {
      font-family: 'TH Sarabun IT๙';
      src: local('TH Sarabun IT๙ Bold'), local('THSarabunIT9-Bold'), local('TH Sarabun PSK Bold'), local('Sarabun Bold');
      font-weight: 700;
      font-style: normal;
      font-display: swap;
    }
    .official-sarabun-doc, .official-sarabun-doc * {
      font-family: ${activeStack} !important;
      text-rendering: optimizeLegibility;
      font-kerning: normal;
      font-variant-ligatures: normal;
    }
  `;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const UniversalReportExporter: React.FC<UniversalReportExporterProps> = ({
  isOpen,
  onClose,
  activeTab,
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [fontMode, setFontMode] = useState<OfficialFontMode>('TH_SARABUN_PSK');
  const [docTitle, setDocTitle] = useState<string>('');
  const [docNumber, setDocNumber] = useState<string>('ที่ ศธ.ตส.รย 0519/ว.2569');
  const [departmentName, setDepartmentName] = useState<string>(
    'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง'
  );
  const [recipient, setRecipient] = useState<string>('ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง');
  const [thaiDateLabel, setThaiDateLabel] = useState<string>(() => getCurrentThaiDateLabel());
  const [summaryText, setSummaryText] = useState<string>('');
  const [signatoryName, setSignatoryName] = useState<string>(
    currentUser?.full_name || 'ผู้จัดทำรายงาน'
  );
  const [signatoryPosition, setSignatoryPosition] = useState<string>(
    currentUser?.position_title || currentUser?.role?.name_th || 'เจ้าหน้าที่ผู้รับผิดชอบ'
  );

  const [kpis, setKpis] = useState<CapturedKpiMetric[]>([]);
  const [tables, setTables] = useState<CapturedTableData[]>([]);
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [showEditorPanel, setShowEditorPanel] = useState<boolean>(true);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);
  const printSheetRef = useRef<HTMLDivElement | null>(null);

  const refreshFromActiveScreen = useCallback(
    (overridePayload?: UniversalReportPayload | null) => {
      const captured = captureActivePageContent(activeTab);
      const nextTitle = overridePayload?.title || captured.title;
      const nextKpis = overridePayload?.kpis || captured.kpis;
      const nextTables = overridePayload?.tables || captured.tables;
      const nextNotes = overridePayload?.notes || captured.notes;

      setDocTitle(nextTitle);
      if (overridePayload?.docNumber) setDocNumber(overridePayload.docNumber);
      if (overridePayload?.departmentName) setDepartmentName(overridePayload.departmentName);
      if (overridePayload?.recipient) setRecipient(overridePayload.recipient);
      setSummaryText(
        overridePayload?.summaryText ||
          (nextNotes.length > 0
            ? nextNotes.join('\n')
            : `รายงานสรุปข้อมูลผลการดำเนินงานจากระบบ "${nextTitle}" เพื่อประกอบการพิจารณาและจัดเก็บเป็นเอกสารมาตรฐานราชการ`)
      );
      setKpis(nextKpis);
      setTables(nextTables);
      setSelectedTableIds(nextTables.map((t) => t.id));
      if (overridePayload?.signatoryName) setSignatoryName(overridePayload.signatoryName);
      if (overridePayload?.signatoryPosition) {
        setSignatoryPosition(overridePayload.signatoryPosition);
      }
      setThaiDateLabel(getCurrentThaiDateLabel());
    },
    [activeTab]
  );

  // Sync user signatory defaults when user changes
  useEffect(() => {
    if (currentUser?.full_name) setSignatoryName(currentUser.full_name);
    if (currentUser?.position_title || currentUser?.role?.name_th) {
      setSignatoryPosition(currentUser.position_title || currentUser.role?.name_th || '');
    }
  }, [currentUser]);

  // Capture live content whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    refreshFromActiveScreen();
  }, [isOpen, refreshFromActiveScreen]);

  // Escape key close handler
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const fmt = useCallback(
    (text: string) => formatOfficialNumberDisplay(text, fontMode),
    [fontMode]
  );

  const activeTables = useMemo(
    () => tables.filter((t) => selectedTableIds.includes(t.id)),
    [tables, selectedTableIds]
  );

  const fontLabel =
    fontMode === 'TH_SARABUN_IT9'
      ? 'TH Sarabun IT๙ (เลขไทย ๐-๙)'
      : 'TH Sarabun PSK (เลขอารบิก 0-9)';

  const buildDocumentHtml = useCallback(
    (forWord = false) => {
      const activeFontCss = buildOfficialFontFaceCss(fontMode);
      const tDocNumber = fmt(docNumber);
      const tDept = fmt(departmentName);
      const tDate = fmt(thaiDateLabel);
      const tTitle = fmt(docTitle);
      const tRecipient = fmt(recipient);
      const tSummary = fmt(summaryText)
        .split('\n')
        .map((line) => `<p style="margin:0 0 6pt 0; text-indent: 2.5cm;">${escapeHtml(line)}</p>`)
        .join('');
      const tSigName = fmt(signatoryName);
      const tSigPos = fmt(signatoryPosition);

      const kpiHtml =
        kpis.length > 0
          ? `
          <table style="width:100%; border-collapse:collapse; margin: 10pt 0 14pt 0;">
            <tr>
              ${kpis
                .slice(0, 4)
                .map(
                  (k) => `
                  <td style="border:1px solid #94a3b8; background:#f8fafc; padding:6pt 8pt; text-align:center; width:${Math.floor(
                    100 / Math.min(4, kpis.length)
                  )}%;">
                    <div style="font-size:13pt; color:#475569;">${escapeHtml(fmt(k.label))}</div>
                    <div style="font-size:17pt; font-weight:bold; color:#0f172a; margin-top:2pt;">${escapeHtml(
                      fmt(k.value)
                    )}</div>
                  </td>`
                )
                .join('')}
            </tr>
          </table>`
          : '';

      const tablesHtml = activeTables
        .map((tbl) => {
          const headHtml =
            tbl.headers.length > 0
              ? `<thead><tr>${tbl.headers
                  .map(
                    (h) =>
                      `<th style="border:1px solid #334155; background:#e2e8f0; padding:5pt 6pt; text-align:left; font-weight:bold; font-size:14pt;">${escapeHtml(
                        fmt(h)
                      )}</th>`
                  )
                  .join('')}</tr></thead>`
              : '';
          const bodyHtml = tbl.rows
            .map(
              (r) =>
                `<tr>${r
                  .map(
                    (cell) =>
                      `<td style="border:1px solid #64748b; padding:4pt 6pt; vertical-align:top; font-size:14pt;">${escapeHtml(
                        fmt(cell)
                      )}</td>`
                  )
                  .join('')}</tr>`
            )
            .join('');

          return `
            <div style="margin-top:12pt; page-break-inside: avoid;">
              <div style="font-size:16pt; font-weight:bold; margin-bottom:4pt;">${escapeHtml(
                fmt(tbl.caption)
              )}</div>
              <table style="width:100%; border-collapse:collapse;">
                ${headHtml}
                <tbody>${bodyHtml}</tbody>
              </table>
            </div>
          `;
        })
        .join('');

      const wordNamespaces = forWord
        ? `xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"`
        : '';

      const wordXmlHead = forWord
        ? `<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->`
        : '';

      const pageRule = forWord
        ? `@page WordSection1 { size: 21.0cm 29.7cm; margin: 2.0cm 2.0cm 2.0cm 2.5cm; } div.WordSection1 { page: WordSection1; }`
        : `@page { size: A4 portrait; margin: 20mm 20mm 20mm 25mm; }`;

      return `<!DOCTYPE html>
<html lang="th" ${wordNamespaces}>
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
  <title>${escapeHtml(tTitle)}</title>
  ${wordXmlHead}
  ${
    !forWord
      ? `<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin /><link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet" />`
      : ''
  }
  <style>
    ${pageRule}
    ${activeFontCss}
    body {
      margin: 0;
      padding: ${forWord ? '0' : '16mm 18mm'};
      color: #0f172a;
      background: #ffffff;
      font-size: 16pt;
      line-height: 1.5;
    }
    @media print {
      body { padding: 0; background: #ffffff; }
    }
  </style>
</head>
<body class="official-sarabun-doc">
  <div class="${forWord ? 'WordSection1' : ''}">
    <div style="text-align:center; border-bottom:1.5pt solid #0f172a; padding-bottom:8pt; margin-bottom:12pt;">
      <div style="font-size:20pt; font-weight:bold;">บันทึกข้อความ / รายงานสารสนเทศมาตรฐานราชการ</div>
      <div style="font-size:15pt; font-weight:bold; color:#1e293b;">${escapeHtml(tDept)}</div>
    </div>

    <table style="width:100%; border-collapse:collapse; margin-bottom:10pt; font-size:16pt;">
      <tr>
        <td style="width:55%; padding:2pt 0;"><strong>ส่วนราชการ:</strong> ${escapeHtml(tDept)}</td>
        <td style="width:45%; padding:2pt 0;"><strong>ที่:</strong> ${escapeHtml(tDocNumber)}</td>
      </tr>
      <tr>
        <td style="padding:2pt 0;"><strong>วันที่:</strong> ${escapeHtml(tDate)}</td>
        <td style="padding:2pt 0;"><strong>รูปแบบฟอนต์:</strong> ${escapeHtml(fontLabel)}</td>
      </tr>
      <tr>
        <td colspan="2" style="padding:2pt 0;"><strong>เรื่อง:</strong> ${escapeHtml(tTitle)}</td>
      </tr>
      <tr>
        <td colspan="2" style="padding:2pt 0; border-bottom:1px solid #94a3b8;"><strong>เรียน:</strong> ${escapeHtml(
          tRecipient
        )}</td>
      </tr>
    </table>

    <div style="margin:10pt 0; font-size:16pt;">
      ${tSummary}
    </div>

    ${kpiHtml}
    ${tablesHtml}

    <div style="margin-top:28pt; width:100%; text-align:right; page-break-inside: avoid;">
      <div style="display:inline-block; text-align:center; min-width:220pt;">
        <div>ลงชื่อ......................................................ผู้รายงาน</div>
        <div style="margin-top:4pt;">(${escapeHtml(tSigName)})</div>
        <div>${escapeHtml(tSigPos)}</div>
        <div>วันที่ ${escapeHtml(tDate)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
    },
    [
      fontMode,
      fontLabel,
      docNumber,
      departmentName,
      thaiDateLabel,
      docTitle,
      recipient,
      summaryText,
      kpis,
      activeTables,
      signatoryName,
      signatoryPosition,
      fmt,
    ]
  );

  // Export 1: Official A4 Print / Save as PDF via isolated iframe (no window.open needed)
  const handlePrintA4Pdf = useCallback(() => {
    setExportingFormat('PDF');
    try {
      const html = buildDocumentHtml(false);
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc || !iframe.contentWindow) {
        document.body.removeChild(iframe);
        throw new Error('ไม่สามารถเตรียมหน้าพิมพ์ A4 ได้');
      }
      doc.open();
      doc.write(html);
      doc.close();

      window.setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        window.setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1200);
      }, 350);

      onShowToast?.(`เปิดหน้าพิมพ์ / บันทึก PDF A4 (${fontLabel}) เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      onShowToast?.(err instanceof Error ? err.message : 'ไม่สามารถสั่งพิมพ์ได้', 'error');
    } finally {
      setExportingFormat(null);
    }
  }, [buildDocumentHtml, fontLabel, onShowToast]);

  // Export 2: Word (.doc) with UTF-8 BOM + Sarabun PSK/IT9
  const handleExportWord = useCallback(() => {
    setExportingFormat('DOC');
    try {
      const html = buildDocumentHtml(true);
      const blob = new Blob([UTF8_BOM, html], {
        type: 'application/msword;charset=utf-8',
      });
      const safeSlug = (docTitle || 'official-report').slice(0, 40).replace(/[/\\?%*:|"<>]/g, '-');
      triggerBlobDownload(blob, `${safeSlug}_${fontMode === 'TH_SARABUN_IT9' ? 'IT9' : 'PSK'}.doc`);
      onShowToast?.(`ส่งออกไฟล์ Word (.doc) ฟอนต์ ${fontLabel} สำเร็จแล้ว`, 'success');
    } finally {
      setExportingFormat(null);
    }
  }, [buildDocumentHtml, docTitle, fontMode, fontLabel, onShowToast]);

  // Export 3A: Excel (.xls) with UTF-8 BOM + Thai text format preservation
  const handleExportExcel = useCallback(() => {
    setExportingFormat('XLS');
    try {
      const fontCss = buildOfficialFontFaceCss(fontMode);
      const tablesMarkup =
        activeTables.length > 0
          ? activeTables
              .map(
                (tbl) => `
              <table>
                <tr><td colspan="${Math.max(1, tbl.headers.length)}" style="font-weight:bold; font-size:15pt; background:#dbeafe;">${escapeHtml(
                  fmt(tbl.caption)
                )}</td></tr>
                ${
                  tbl.headers.length > 0
                    ? `<tr>${tbl.headers
                        .map(
                          (h) =>
                            `<th style="border:1px solid #475569; background:#e2e8f0; font-weight:bold;">${escapeHtml(
                              fmt(h)
                            )}</th>`
                        )
                        .join('')}</tr>`
                    : ''
                }
                ${tbl.rows
                  .map(
                    (r) =>
                      `<tr>${r
                        .map(
                          (c) =>
                            `<td style="border:1px solid #94a3b8; mso-number-format:'\\@';">${escapeHtml(
                              fmt(c)
                            )}</td>`
                        )
                        .join('')}</tr>`
                  )
                  .join('')}
              </table><br/>`
              )
              .join('')
          : `<table><tr><th>หัวข้อ</th><th>รายละเอียด</th></tr><tr><td>เรื่อง</td><td>${escapeHtml(
              fmt(docTitle)
            )}</td></tr><tr><td>สรุปผล</td><td>${escapeHtml(fmt(summaryText))}</td></tr></table>`;

      const xlsHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
  <style>${fontCss} body, td, th { font-size: 14pt; }</style>
</head>
<body class="official-sarabun-doc">
  <table>
    <tr><td colspan="4" style="font-size:16pt; font-weight:bold;">${escapeHtml(
      fmt(departmentName)
    )}</td></tr>
    <tr><td colspan="4" style="font-size:15pt; font-weight:bold;">เรื่อง: ${escapeHtml(
      fmt(docTitle)
    )}</td></tr>
    <tr><td colspan="4">ที่ ${escapeHtml(fmt(docNumber))} · วันที่ ${escapeHtml(
        fmt(thaiDateLabel)
      )}</td></tr>
  </table>
  <br/>
  ${tablesMarkup}
</body>
</html>`;

      const blob = new Blob([UTF8_BOM, xlsHtml], {
        type: 'application/vnd.ms-excel;charset=utf-8',
      });
      const safeSlug = (docTitle || 'report').slice(0, 40).replace(/[/\\?%*:|"<>]/g, '-');
      triggerBlobDownload(blob, `${safeSlug}.xls`);
      onShowToast?.('ส่งออกไฟล์ Excel (.xls) รองรับภาษาไทย 100% สำเร็จแล้ว', 'success');
    } finally {
      setExportingFormat(null);
    }
  }, [
    fontMode,
    activeTables,
    docTitle,
    summaryText,
    departmentName,
    docNumber,
    thaiDateLabel,
    fmt,
    onShowToast,
  ]);

  // Export 3B: CSV (.csv) with UTF-8 BOM
  const handleExportCsv = useCallback(() => {
    setExportingFormat('CSV');
    try {
      const lines: string[] = [];
      lines.push(escapeCsvCell(fmt(departmentName)));
      lines.push(escapeCsvCell(`${fmt(docNumber)} · ${fmt(thaiDateLabel)}`));
      lines.push(escapeCsvCell(`เรื่อง: ${fmt(docTitle)}`));
      lines.push('');

      if (kpis.length > 0) {
        lines.push('สรุปตัวชี้วัด,ค่า');
        kpis.forEach((k) => {
          lines.push(`${escapeCsvCell(fmt(k.label))},${escapeCsvCell(fmt(k.value))}`);
        });
        lines.push('');
      }

      activeTables.forEach((tbl) => {
        lines.push(escapeCsvCell(fmt(tbl.caption)));
        if (tbl.headers.length > 0) {
          lines.push(tbl.headers.map((h) => escapeCsvCell(fmt(h))).join(','));
        }
        tbl.rows.forEach((r) => {
          lines.push(r.map((c) => escapeCsvCell(fmt(c))).join(','));
        });
        lines.push('');
      });

      const blob = new Blob([UTF8_BOM, lines.join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      });
      const safeSlug = (docTitle || 'report').slice(0, 40).replace(/[/\\?%*:|"<>]/g, '-');
      triggerBlobDownload(blob, `${safeSlug}.csv`);
      onShowToast?.('ส่งออกไฟล์ CSV (UTF-8 BOM) สำเร็จแล้ว', 'success');
    } finally {
      setExportingFormat(null);
    }
  }, [departmentName, docNumber, thaiDateLabel, docTitle, kpis, activeTables, fmt, onShowToast]);

  // Export 4: PowerPoint (.pptx) via PptxGenJS
  const handleExportPptx = useCallback(async () => {
    setExportingFormat('PPTX');
    try {
      const pptx = new PptxGenJS();
      pptx.layout = 'LAYOUT_16x9';
      pptx.author = fmt(signatoryName);
      pptx.title = fmt(docTitle);
      const slideFont = fontMode === 'TH_SARABUN_IT9' ? 'TH Sarabun IT๙' : 'TH Sarabun PSK';

      // Slide 1: Cover Slide
      const cover = pptx.addSlide();
      cover.background = { color: '0F2C59' };
      cover.addText(fmt(departmentName), {
        x: 0.7,
        y: 0.8,
        w: 8.6,
        h: 0.6,
        fontSize: 16,
        color: 'FBBF24',
        bold: true,
        fontFace: slideFont,
      });
      cover.addText(fmt(docTitle), {
        x: 0.7,
        y: 1.8,
        w: 8.6,
        h: 1.5,
        fontSize: 28,
        color: 'FFFFFF',
        bold: true,
        fontFace: slideFont,
      });
      cover.addText(`${fmt(docNumber)}  |  วันที่ ${fmt(thaiDateLabel)}`, {
        x: 0.7,
        y: 3.7,
        w: 8.6,
        h: 0.5,
        fontSize: 16,
        color: 'E2E8F0',
        fontFace: slideFont,
      });
      cover.addText(`ผู้เสนอรายงาน: ${fmt(signatoryName)} (${fmt(signatoryPosition)})`, {
        x: 0.7,
        y: 4.5,
        w: 8.6,
        h: 0.5,
        fontSize: 14,
        color: 'CBD5E1',
        fontFace: slideFont,
      });

      // Slide 2: Executive Summary & KPIs
      const summarySlide = pptx.addSlide();
      summarySlide.background = { color: 'F8FAFC' };
      summarySlide.addText(`สรุปสาระสำคัญ: ${fmt(docTitle)}`, {
        x: 0.5,
        y: 0.4,
        w: 9.0,
        h: 0.55,
        fontSize: 20,
        bold: true,
        color: '0F172A',
        fontFace: slideFont,
      });
      summarySlide.addText(fmt(summaryText), {
        x: 0.5,
        y: 1.1,
        w: 9.0,
        h: 1.9,
        fontSize: 15,
        color: '334155',
        valign: 'top',
        fontFace: slideFont,
      });

      if (kpis.length > 0) {
        const kpiDisplay = kpis.slice(0, 4);
        const cardW = 8.6 / kpiDisplay.length;
        kpiDisplay.forEach((k, idx) => {
          const xPos = 0.5 + idx * (cardW + 0.12);
          summarySlide.addShape('rect', {
            x: xPos,
            y: 3.3,
            w: cardW,
            h: 1.5,
            fill: { color: 'FFFFFF' },
            line: { color: 'CBD5E1', width: 1 },
          });
          summarySlide.addText(fmt(k.label), {
            x: xPos + 0.12,
            y: 3.45,
            w: cardW - 0.24,
            h: 0.5,
            fontSize: 12,
            color: '64748B',
            fontFace: slideFont,
          });
          summarySlide.addText(fmt(k.value), {
            x: xPos + 0.12,
            y: 4.0,
            w: cardW - 0.24,
            h: 0.65,
            fontSize: 18,
            bold: true,
            color: '0369A1',
            fontFace: slideFont,
          });
        });
      }

      // Slide 3+: Paginated Data Table Slides (10 rows per slide)
      activeTables.forEach((tbl) => {
        const chunkSize = 9;
        const rowChunks: string[][][] = tbl.rows.length > 0 ? [] : [[]];
        for (let i = 0; i < tbl.rows.length; i += chunkSize) {
          rowChunks.push(tbl.rows.slice(i, i + chunkSize));
        }

        rowChunks.forEach((chunk, chunkIdx) => {
          const tSlide = pptx.addSlide();
          tSlide.background = { color: 'FFFFFF' };
          tSlide.addText(
            `${fmt(tbl.caption)}${
              rowChunks.length > 1 ? ` (${fmt(String(chunkIdx + 1))}/${fmt(String(rowChunks.length))})` : ''
            }`,
            {
              x: 0.5,
              y: 0.35,
              w: 9.0,
              h: 0.5,
              fontSize: 18,
              bold: true,
              color: '0F2C59',
              fontFace: slideFont,
            }
          );

          const pptRows: Array<Array<{ text: string; options?: Record<string, unknown> }>> = [];
          if (tbl.headers.length > 0) {
            pptRows.push(
              tbl.headers.map((h) => ({
                text: fmt(h),
                options: {
                  bold: true,
                  fill: { color: '0F2C59' },
                  color: 'FFFFFF',
                  fontSize: 11,
                  fontFace: slideFont,
                },
              }))
            );
          }
          chunk.forEach((r) => {
            pptRows.push(
              r.map((cell) => ({
                text: fmt(cell),
                options: {
                  fontSize: 11,
                  color: '1E293B',
                  fontFace: slideFont,
                },
              }))
            );
          });

          if (pptRows.length > 0) {
            tSlide.addTable(pptRows, {
              x: 0.5,
              y: 0.95,
              w: 9.0,
              border: { type: 'solid', pt: 0.75, color: 'CBD5E1' },
              autoPage: false,
            });
          }
        });
      });

      const safeSlug = (docTitle || 'presentation').slice(0, 40).replace(/[/\\?%*:|"<>]/g, '-');
      await pptx.writeFile({ fileName: `${safeSlug}.pptx` });
      onShowToast?.('ส่งออกสไลด์ PowerPoint (.pptx) สำหรับประชุมสรุปผลสำเร็จแล้ว', 'success');
    } catch (err) {
      onShowToast?.(
        err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ PowerPoint ได้',
        'error'
      );
    } finally {
      setExportingFormat(null);
    }
  }, [
    fmt,
    signatoryName,
    signatoryPosition,
    docTitle,
    fontMode,
    departmentName,
    docNumber,
    thaiDateLabel,
    summaryText,
    kpis,
    activeTables,
    onShowToast,
  ]);

  // Export 5: Web HTML (.html) with UTF-8 BOM
  const handleExportHtml = useCallback(() => {
    setExportingFormat('HTML');
    try {
      const html = buildDocumentHtml(false);
      const blob = new Blob([UTF8_BOM, html], { type: 'text/html;charset=utf-8' });
      const safeSlug = (docTitle || 'report').slice(0, 40).replace(/[/\\?%*:|"<>]/g, '-');
      triggerBlobDownload(blob, `${safeSlug}.html`);
      onShowToast?.('ส่งออกไฟล์เว็บ (.html) พร้อม UTF-8 BOM สำเร็จแล้ว', 'success');
    } finally {
      setExportingFormat(null);
    }
  }, [buildDocumentHtml, docTitle, onShowToast]);

  // Export 6: Plain Text (.txt) with UTF-8 BOM
  const handleExportTxt = useCallback(() => {
    setExportingFormat('TXT');
    try {
      const divider = '====================================================================';
      const lines: string[] = [
        divider,
        fmt(departmentName),
        `ที่: ${fmt(docNumber)}    วันที่: ${fmt(thaiDateLabel)}`,
        `เรื่อง: ${fmt(docTitle)}`,
        `เรียน: ${fmt(recipient)}`,
        `ฟอนต์/ตัวเลข: ${fontLabel}`,
        divider,
        '',
        fmt(summaryText),
        '',
      ];

      if (kpis.length > 0) {
        lines.push('[ตัวชี้วัดสรุปผล]');
        kpis.forEach((k) => {
          lines.push(`- ${fmt(k.label)}: ${fmt(k.value)}`);
        });
        lines.push('');
      }

      activeTables.forEach((tbl) => {
        lines.push(`[${fmt(tbl.caption)}]`);
        if (tbl.headers.length > 0) {
          lines.push(tbl.headers.map((h) => fmt(h)).join(' | '));
          lines.push('--------------------------------------------------------------------');
        }
        tbl.rows.forEach((r) => {
          lines.push(r.map((c) => fmt(c)).join(' | '));
        });
        lines.push('');
      });

      lines.push(divider);
      lines.push(`ลงชื่อ: ${fmt(signatoryName)} (${fmt(signatoryPosition)})`);
      lines.push(`วันที่ ${fmt(thaiDateLabel)}`);

      const blob = new Blob([UTF8_BOM, lines.join('\r\n')], {
        type: 'text/plain;charset=utf-8',
      });
      const safeSlug = (docTitle || 'report').slice(0, 40).replace(/[/\\?%*:|"<>]/g, '-');
      triggerBlobDownload(blob, `${safeSlug}.txt`);
      onShowToast?.('ส่งออกไฟล์ข้อความ (.txt) UTF-8 BOM สำเร็จแล้ว', 'success');
    } finally {
      setExportingFormat(null);
    }
  }, [
    departmentName,
    docNumber,
    thaiDateLabel,
    docTitle,
    recipient,
    fontLabel,
    summaryText,
    kpis,
    activeTables,
    signatoryName,
    signatoryPosition,
    fmt,
    onShowToast,
  ]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      data-universal-exporter="true"
      className="fixed inset-0 z-[135] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-2 sm:p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="universal-exporter-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[94vh] bg-slate-100 rounded-2xl shadow-2xl border border-slate-300 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dynamic Font-Face CSS for Preview */}
        <style>{buildOfficialFontFaceCss(fontMode)}</style>

        {/* Top Exporter Toolbar */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-col gap-3 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-900 text-white flex items-center justify-center shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="universal-exporter-title"
                  className="text-base sm:text-lg font-extrabold text-slate-900 truncate"
                >
                  ระบบพรีวิวและส่งออกเอกสารมาตรฐานราชการ (Universal Report Exporter)
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  A4 Print Preview · ฟอนต์ TH Sarabun PSK / IT๙ · UTF-8 BOM ป้องกันสระลอยและภาษาต่างดาว
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => refreshFromActiveScreen()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                title="ดึงตารางและข้อมูลจากหน้าจอปัจจุบันอีกครั้ง"
              >
                <RefreshCw className="w-3.5 h-3.5 text-sky-600" />
                ดึงข้อมูลหน้าจอใหม่
              </button>

              <button
                type="button"
                onClick={() => setShowEditorPanel((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600" />
                {showEditorPanel ? 'ซ่อนแถบปรับแต่ง' : 'ปรับแต่งหัวหนังสือ'}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                aria-label="ปิดหน้าต่างส่งออกเอกสาร"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Font Switcher + Multi-Format Export Action Row */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 pt-2 border-t border-slate-200">
            {/* PSK vs IT9 Official Font Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1 mr-1">
                <Type className="w-3.5 h-3.5 text-sky-700" />
                ฟอนต์ราชการ:
              </span>
              <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200 gap-1">
                <button
                  type="button"
                  onClick={() => setFontMode('TH_SARABUN_PSK')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    fontMode === 'TH_SARABUN_PSK'
                      ? 'bg-white text-sky-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  TH Sarabun PSK (เลขอารบิก 0-9)
                </button>
                <button
                  type="button"
                  onClick={() => setFontMode('TH_SARABUN_IT9')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    fontMode === 'TH_SARABUN_IT9'
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  TH Sarabun IT๙ (เลขไทย ๐-๙)
                </button>
              </div>
            </div>

            {/* Multi-Format Export Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrintA4Pdf}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                พิมพ์ / PDF (A4)
              </button>

              <button
                type="button"
                onClick={handleExportWord}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                Word (.doc)
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel (.xls)
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                .csv
              </button>

              <button
                type="button"
                onClick={handleExportPptx}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <Presentation className="w-3.5 h-3.5" />
                PowerPoint (.pptx)
              </button>

              <button
                type="button"
                onClick={handleExportHtml}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                .html
              </button>

              <button
                type="button"
                onClick={handleExportTxt}
                disabled={exportingFormat !== null}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <AlignLeft className="w-3.5 h-3.5" />
                .txt
              </button>
            </div>
          </div>
        </div>

        {/* Main Workspace: Optional Left Editor + Right A4 Live Preview */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {showEditorPanel && (
            <div className="w-full lg:w-80 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 overflow-y-auto space-y-3.5 shrink-0 max-h-60 lg:max-h-full">
              <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-sky-600" />
                ปรับแต่งรายละเอียดเอกสารราชการ
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ส่วนราชการ</label>
                <input
                  type="text"
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">เลขที่หนังสือ</label>
                  <input
                    type="text"
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">วันที่</label>
                  <input
                    type="text"
                    value={thaiDateLabel}
                    onChange={(e) => setThaiDateLabel(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">เรื่อง</label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">เรียน</label>
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  ข้อความสรุป / บันทึกประกอบรายงาน
                </label>
                <textarea
                  rows={3}
                  value={summaryText}
                  onChange={(e) => setSummaryText(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">ผู้ลงนามรายงาน</label>
                  <input
                    type="text"
                    value={signatoryName}
                    onChange={(e) => setSignatoryName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">ตำแหน่ง</label>
                  <input
                    type="text"
                    value={signatoryPosition}
                    onChange={(e) => setSignatoryPosition(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              {/* Select captured tables to include */}
              <div className="pt-2 border-t border-slate-200">
                <div className="text-xs font-bold text-slate-700 mb-1.5">
                  ตารางข้อมูลที่ดึงจากหน้าจอ ({tables.length} ตาราง)
                </div>
                {tables.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    หน้าจอปัจจุบันไม่มีตารางข้อมูล ระบบจะส่งออกเนื้อหาบันทึกข้อความและตัวชี้วัดสรุปผลให้แทน
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {tables.map((t) => {
                      const checked = selectedTableIds.includes(t.id);
                      return (
                        <label
                          key={t.id}
                          className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedTableIds((prev) =>
                                e.target.checked
                                  ? [...prev, t.id]
                                  : prev.filter((id) => id !== t.id)
                              );
                            }}
                            className="mt-0.5 accent-sky-600 cursor-pointer"
                          />
                          <span className="leading-snug">
                            {t.caption} ({t.rows.length} แถว)
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Right: Live A4 Official Government Paper Preview */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-200/80 flex justify-center">
            <div
              ref={printSheetRef}
              className="official-sarabun-doc w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 shadow-xl border border-slate-300 px-6 sm:px-[22mm] py-8 sm:py-[20mm]"
            >
              {/* Official College & PAO Header */}
              <div className="flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-3 mb-4">
                <div className="flex items-center gap-3">
                  <img
                    src={COLLEGE_LOGO_SRC}
                    data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                    onError={handleCollegeLogoError}
                    alt="ตราสัญลักษณ์วิทยาลัยฯ"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border border-slate-300"
                  />
                  <img
                    src={PAO_RAYONG_LOGO_SRC}
                    data-supabase-src={SUPABASE_PAO_LOGO_URL}
                    onError={handlePaoLogoError}
                    alt="ตราสัญลักษณ์ อบจ.ระยอง"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover border border-slate-300"
                  />
                </div>
                <div className="text-right">
                  <div className="text-xl font-bold leading-tight">
                    {fmt('บันทึกข้อความ / รายงานมาตรฐานราชการ')}
                  </div>
                  <div className="text-sm font-semibold text-slate-700">{fmt(departmentName)}</div>
                </div>
              </div>

              {/* Official Memo Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-base border-b border-slate-400 pb-3 mb-4">
                <div>
                  <strong>ส่วนราชการ:</strong> {fmt(departmentName)}
                </div>
                <div>
                  <strong>ที่:</strong> {fmt(docNumber)}
                </div>
                <div>
                  <strong>วันที่:</strong> {fmt(thaiDateLabel)}
                </div>
                <div className="flex items-center gap-1.5 text-sky-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    <strong>ฟอนต์:</strong> {fontLabel}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <strong>เรื่อง:</strong> {fmt(docTitle)}
                </div>
                <div className="sm:col-span-2">
                  <strong>เรียน:</strong> {fmt(recipient)}
                </div>
              </div>

              {/* Body Narrative */}
              <div className="space-y-2 text-base leading-relaxed mb-5">
                {fmt(summaryText)
                  .split('\n')
                  .map((line, i) => (
                    <p key={i} className="indent-8">
                      {line}
                    </p>
                  ))}
              </div>

              {/* Captured Summary KPI Grid */}
              {kpis.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
                  {kpis.slice(0, 4).map((k, idx) => (
                    <div
                      key={idx}
                      className="border border-slate-400 bg-slate-50 px-3 py-2 text-center"
                    >
                      <div className="text-xs text-slate-600">{fmt(k.label)}</div>
                      <div className="text-lg font-bold text-slate-900 mt-0.5">{fmt(k.value)}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Captured Data Tables */}
              {activeTables.map((tbl) => (
                <div key={tbl.id} className="mb-6">
                  <div className="text-base font-bold text-slate-900 mb-1.5">
                    {fmt(tbl.caption)}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-700 text-sm">
                      {tbl.headers.length > 0 && (
                        <thead>
                          <tr className="bg-slate-200">
                            {tbl.headers.map((h, hIdx) => (
                              <th
                                key={hIdx}
                                className="border border-slate-600 px-2.5 py-1.5 text-left font-bold text-slate-900"
                              >
                                {fmt(h)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody>
                        {tbl.rows.map((r, rIdx) => (
                          <tr key={rIdx}>
                            {r.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="border border-slate-500 px-2.5 py-1.5 align-top text-slate-900"
                              >
                                {fmt(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}

              {/* Official Signature Block */}
              <div className="mt-10 flex justify-end">
                <div className="text-center min-w-[240px] text-base space-y-1">
                  <div>ลงชื่อ......................................................ผู้รายงาน</div>
                  <div>({fmt(signatoryName)})</div>
                  <div>{fmt(signatoryPosition)}</div>
                  <div>วันที่ {fmt(thaiDateLabel)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
