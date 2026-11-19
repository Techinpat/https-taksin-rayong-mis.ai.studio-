/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Client-side shared types, cover image presets, and official document download utilities
 * for ประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (OIT / พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540)
 */

import newsAdmissionCampusImg from '../../assets/images/news_admission_campus_1795065080225.jpg';
import newsVocationalWorkshopImg from '../../assets/images/news_vocational_workshop_1795065080224.jpg';
import newsCollegeCeremonyImg from '../../assets/images/news_college_ceremony_1795065079530.jpg';

export type NewsCategory = 'ADMISSION' | 'ACTIVITY' | 'ORDER' | 'GENERAL';

export interface PrNewsAnnouncement {
  id: string;
  news_code: string;
  category: NewsCategory;
  category_label: string;
  title: string;
  summary: string;
  content: string;
  doc_ref_no?: string | null;
  is_pinned: boolean;
  cover_image_url?: string | null;
  pdf_file_name?: string | null;
  pdf_data_url?: string | null;
  pdf_size_label?: string | null;
  author_id: string;
  author_name: string;
  department_name: string;
  view_count: number;
  download_count: number;
  published_at: string;
  updated_at: string;
}

export type OitCategory =
  | 'ORG_STRUCTURE'
  | 'PLAN_BUDGET'
  | 'PROCUREMENT_EGP'
  | 'RULES_REGULATIONS'
  | 'PERFORMANCE_REPORT';

export type OitLegalSection = 'SECTION_7' | 'SECTION_9';

export interface OitDisclosureItem {
  id: string;
  oit_code: string;
  legal_section: OitLegalSection;
  legal_section_label: string;
  category: OitCategory;
  category_label: string;
  title: string;
  document_no: string;
  fiscal_year: string;
  summary: string;
  responsible_unit: string;
  external_url?: string | null;
  pdf_file_name: string;
  pdf_data_url?: string | null;
  pdf_size_label: string;
  download_count: number;
  published_at: string;
  updated_at: string;
}

export const NEWS_PRESET_IMAGES: Record<string, string> = {
  'preset:admission': newsAdmissionCampusImg,
  'preset:workshop': newsVocationalWorkshopImg,
  'preset:ceremony': newsCollegeCeremonyImg
};

export function resolveNewsCoverImage(url?: string | null): string | null {
  if (!url) return null;
  if (NEWS_PRESET_IMAGES[url]) return NEWS_PRESET_IMAGES[url];
  return url;
}

export function formatThaiDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return iso;
  }
}

export const OIT_CATEGORY_META: {
  id: OitCategory;
  label: string;
  shortLabel: string;
  sectionHint: string;
}[] = [
  {
    id: 'ORG_STRUCTURE',
    label: 'โครงสร้างการบริหารงาน',
    shortLabel: 'โครงสร้างบริหาร',
    sectionHint: 'มาตรา 7(1)-(2) • O1–O3'
  },
  {
    id: 'PLAN_BUDGET',
    label: 'แผนงานและงบประมาณประจำปี',
    shortLabel: 'แผนงาน/งบประมาณ',
    sectionHint: 'มาตรา 9(3) • O14–O16'
  },
  {
    id: 'PROCUREMENT_EGP',
    label: 'ประกาศจัดซื้อจัดจ้าง (E-GP)',
    shortLabel: 'จัดซื้อจัดจ้าง E-GP',
    sectionHint: 'มาตรา 9(8) • O17–O20'
  },
  {
    id: 'RULES_REGULATIONS',
    label: 'กฎระเบียบและข้อบังคับ',
    shortLabel: 'กฎระเบียบ/ข้อบังคับ',
    sectionHint: 'มาตรา 7(3), 9(4) • O4–O6'
  },
  {
    id: 'PERFORMANCE_REPORT',
    label: 'รายงานผลการดำเนินงาน',
    shortLabel: 'รายงานผลการดำเนินงาน',
    sectionHint: 'มาตรา 9(1), 9(3) • O15, O22'
  }
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Downloads an uploaded PDF directly if present; otherwise generates a clean,
 * ready-to-read official Thai institutional document (.doc) with full metadata.
 */
export function triggerOfficialFileDownload(params: {
  fileName: string;
  dataUrl?: string | null;
  documentTitle: string;
  documentNo?: string | null;
  categoryLabel: string;
  subtitle?: string;
  bodyText: string;
  responsibleUnit: string;
  publishedAt: string;
}): void {
  if (params.dataUrl && params.dataUrl.startsWith('data:')) {
    const link = document.createElement('a');
    link.href = params.dataUrl;
    link.download = params.fileName || 'document.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(params.documentTitle)}</title>
<style>
  body { font-family: "TH SarabunPSK", "Sarabun", sans-serif; color: #0f172a; line-height: 1.65; margin: 40px; }
  .header { text-align: center; border-bottom: 2px solid #0f2c59; padding-bottom: 14px; margin-bottom: 22px; }
  .org { font-size: 20px; font-weight: bold; color: #0f2c59; }
  .sub { font-size: 15px; color: #475569; }
  .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 15px; }
  .meta-table td { border: 1px solid #cbd5e1; padding: 8px 12px; }
  .meta-label { width: 28%; background: #f8fafc; font-weight: bold; }
  .content { font-size: 16px; white-space: pre-wrap; margin-top: 16px; }
  .footer { margin-top: 36px; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 13px; color: #64748b; }
</style>
</head>
<body>
  <div class="header">
    <div class="org">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
    <div class="sub">สังกัด กองการศึกษา ศาสนาและวัฒนธรรม องค์การบริหารส่วนจังหวัดระยอง</div>
    <div class="sub">${escapeHtml(params.subtitle || 'เอกสารเผยแพร่ศูนย์ประชาสัมพันธ์และข้อมูลข่าวสาร (OIT)')}</div>
  </div>
  <table class="meta-table">
    <tr><td class="meta-label">เรื่อง</td><td>${escapeHtml(params.documentTitle)}</td></tr>
    <tr><td class="meta-label">หมวดหมู่</td><td>${escapeHtml(params.categoryLabel)}</td></tr>
    <tr><td class="meta-label">เลขที่เอกสาร / อ้างอิง</td><td>${escapeHtml(params.documentNo || '-')}</td></tr>
    <tr><td class="meta-label">หน่วยงานรับผิดชอบ</td><td>${escapeHtml(params.responsibleUnit)}</td></tr>
    <tr><td class="meta-label">วันที่เผยแพร่</td><td>${escapeHtml(formatThaiDate(params.publishedAt))}</td></tr>
  </table>
  <div class="content">${escapeHtml(params.bodyText)}</div>
  <div class="footer">
    เอกสารนี้เผยแพร่ผ่านระบบประชาสัมพันธ์และศูนย์ข้อมูลข่าวสารตาม พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 — วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
  </div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const safeBaseName = (params.fileName || 'official_document')
    .replace(/\.pdf$/i, '')
    .replace(/[\\/:*?"<>|]/g, '_');
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${safeBaseName}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}
