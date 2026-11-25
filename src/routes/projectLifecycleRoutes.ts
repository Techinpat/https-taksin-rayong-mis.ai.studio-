/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: ระบบบริหารจัดการโครงการครบวงจร (Project Lifecycle & Budget)
 * กลุ่มงานแผนงานและความร่วมมือ / งานแผนงานและงบประมาณ
 * ครอบคลุม:
 * 1. ทะเบียนคุมโครงการและแยกประเภท 6 ประเภท
 * 2. เสนอขออนุมัติโครงการ (รออนุมัติ -> อนุมัติโครงการ -> ส่งกลับแก้ไข)
 * 3. ยืมเงิน คืนเงิน และส่งใช้เงินยืมโครงการ + ใบเสร็จ + แจ้งเตือนครบกำหนด
 * 4. คลังรูปภาพระหว่างดำเนินโครงการและติดตามความคืบหน้า (%)
 * 5. ประเมินผลความพึงพอใจ (Mean, S.D., %) และรายงานสรุป A4
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser,
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface ProjectLifecycleRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

export type ProjectCategoryType =
  | 'โครงการกีฬาภายใน'
  | 'โครงการฝึกอบรม'
  | 'โครงการทดสอบมาตรฐานวิชาชีพ'
  | 'โครงการเรียนรู้นอกห้องเรียน'
  | 'โครงการเรียนรู้นอกกรอบ'
  | 'โครงการอื่นๆ';

export type LifecycleApprovalStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REVISION_REQUIRED';

export interface ProjectCashAdvanceItem {
  id: string;
  advance_no: string;
  borrower_name: string;
  borrowed_amount: number;
  borrow_date: string;
  due_date: string;
  purpose: string;
  settlement_status: 'OPEN' | 'SETTLED_RETURNED' | 'SETTLED_REIMBURSED' | 'SETTLED_BALANCED';
  settled_at?: string | null;
  settled_note?: string | null;
}

export interface ProjectExpenseReceiptItem {
  id: string;
  receipt_no: string;
  receipt_date: string;
  vendor_name: string;
  description: string;
  category: string;
  amount: number;
  recorded_by: string;
  created_at: string;
}

export interface ProjectProgressPhotoItem {
  id: string;
  caption: string;
  activity_date: string;
  image_data_url: string;
  uploaded_by: string;
  created_at: string;
}

export interface ProjectEvaluationCriterion {
  id: string;
  topic: string;
  count_5: number;
  count_4: number;
  count_3: number;
  count_2: number;
  count_1: number;
  mean: number;
  sd: number;
  percent: number;
}

export interface ProjectEvaluationSummary {
  respondent_count: number;
  overall_mean: number;
  overall_sd: number;
  overall_percent: number;
  satisfaction_level: string;
  criteria: ProjectEvaluationCriterion[];
  strengths_note: string;
  suggestions_note: string;
  evaluated_at: string;
  evaluated_by: string;
}

export interface LifecycleProjectRecord {
  id: string;
  project_code: string;
  title: string;
  category: ProjectCategoryType;
  department_name: string;
  responsible_person: string;
  owner_id: string;
  fiscal_year: string;
  start_date: string;
  end_date: string;
  kpi_target: string;
  objective: string;
  planned_budget: number;
  approved_budget: number;
  approval_status: LifecycleApprovalStatus;
  approval_note: string;
  approved_by?: string | null;
  approved_at?: string | null;
  progress_percent: number;
  progress_note: string;
  cash_advance: ProjectCashAdvanceItem | null;
  receipts: ProjectExpenseReceiptItem[];
  photos: ProjectProgressPhotoItem[];
  evaluation: ProjectEvaluationSummary | null;
  created_at: string;
  updated_at: string;
}

const SETTING_KEY = 'trct_project_lifecycle_budget_v1';

export const PROJECT_CATEGORIES: ProjectCategoryType[] = [
  'โครงการกีฬาภายใน',
  'โครงการฝึกอบรม',
  'โครงการทดสอบมาตรฐานวิชาชีพ',
  'โครงการเรียนรู้นอกห้องเรียน',
  'โครงการเรียนรู้นอกกรอบ',
  'โครงการอื่นๆ',
];

function computeLikertStats(
  c5: number,
  c4: number,
  c3: number,
  c2: number,
  c1: number
): { total: number; mean: number; sd: number; percent: number } {
  const n5 = Math.max(0, Math.round(Number(c5) || 0));
  const n4 = Math.max(0, Math.round(Number(c4) || 0));
  const n3 = Math.max(0, Math.round(Number(c3) || 0));
  const n2 = Math.max(0, Math.round(Number(c2) || 0));
  const n1 = Math.max(0, Math.round(Number(c1) || 0));
  const total = n5 + n4 + n3 + n2 + n1;
  if (total === 0) {
    return { total: 0, mean: 0, sd: 0, percent: 0 };
  }
  const sum = n5 * 5 + n4 * 4 + n3 * 3 + n2 * 2 + n1 * 1;
  const mean = sum / total;
  const variance =
    (n5 * Math.pow(5 - mean, 2) +
      n4 * Math.pow(4 - mean, 2) +
      n3 * Math.pow(3 - mean, 2) +
      n2 * Math.pow(2 - mean, 2) +
      n1 * Math.pow(1 - mean, 2)) /
    total;
  const sd = Math.sqrt(Math.max(0, variance));
  const percent = (mean / 5) * 100;
  return {
    total,
    mean: Number(mean.toFixed(2)),
    sd: Number(sd.toFixed(2)),
    percent: Number(percent.toFixed(2)),
  };
}

function resolveSatisfactionLevel(mean: number): string {
  if (mean >= 4.5) return 'มากที่สุด';
  if (mean >= 3.5) return 'มาก';
  if (mean >= 2.5) return 'ปานกลาง';
  if (mean >= 1.5) return 'น้อย';
  if (mean > 0) return 'น้อยที่สุด';
  return 'ยังไม่มีข้อมูลประเมิน';
}

function buildSvgPhotoPlaceholder(title: string, bgHex: string, accentHex: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgHex}"/>
        <stop offset="100%" stop-color="${accentHex}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="500" fill="url(#g)"/>
    <rect x="40" y="40" width="720" height="420" rx="20" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
    <text x="400" y="235" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="28" font-weight="bold">${title}</text>
    <text x="400" y="280" text-anchor="middle" fill="rgba(255,255,255,0.88)" font-family="sans-serif" font-size="18">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (อบจ.ระยอง)</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function getInitialProjects(): LifecycleProjectRecord[] {
  const today = new Date();
  const in5Days = new Date(today.getTime() + 5 * 86400000).toISOString().slice(0, 10);
  const past3Days = new Date(today.getTime() - 3 * 86400000).toISOString().slice(0, 10);
  const in20Days = new Date(today.getTime() + 20 * 86400000).toISOString().slice(0, 10);

  const c1 = computeLikertStats(48, 32, 8, 2, 0);
  const c2 = computeLikertStats(52, 28, 7, 3, 0);
  const c3 = computeLikertStats(45, 35, 9, 1, 0);

  return [
    {
      id: 'pl-proj-01',
      project_code: 'PRJ-69-001',
      title: 'โครงการแข่งขันกีฬาภายในตากสินระยองเกมส์ ประจำปี 2569',
      category: 'โครงการกีฬาภายใน',
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      responsible_person: 'นายสมชาย พัฒนากิจ',
      owner_id: 'usr-staff',
      fiscal_year: '2569',
      start_date: '2026-11-01',
      end_date: '2026-11-28',
      kpi_target: 'นักศึกษาเข้าร่วมกิจกรรมกีฬาไม่น้อยกว่าร้อยละ 90 และเกิดความสามัคคีในสถานศึกษา',
      objective: 'ส่งเสริมสุขภาพพลานามัย ความมีน้ำใจนักกีฬา และลดปัญหาพฤติกรรมไม่พึงประสงค์',
      planned_budget: 185000,
      approved_budget: 185000,
      approval_status: 'APPROVED',
      approval_note: 'อนุมัติงบประมาณตามแผนปฏิบัติการประจำปี 2569',
      approved_by: 'ผู้อำนวยการวิทยาลัยฯ',
      approved_at: '2026-10-20T09:30:00.000Z',
      progress_percent: 85,
      progress_note: 'ดำเนินการแข่งขันรอบคัดเลือกและพิธีเปิดแล้วเสร็จ อยู่ระหว่างรวบรวมใบเสร็จส่งใช้เงินยืม',
      cash_advance: {
        id: 'adv-001',
        advance_no: 'ADV-69-014',
        borrower_name: 'นายสมชาย พัฒนากิจ',
        borrowed_amount: 120000,
        borrow_date: '2026-11-01',
        due_date: in5Days,
        purpose: 'ยืมเงินทดรองจ่ายค่าอุปกรณ์กีฬา ค่ากรรมการตัดสิน และค่าเครื่องดื่มนักกีฬา',
        settlement_status: 'OPEN',
        settled_at: null,
        settled_note: null,
      },
      receipts: [
        {
          id: 'rcp-001',
          receipt_no: 'INV-6911-01',
          receipt_date: '2026-11-08',
          vendor_name: 'ร้านระยองสปอร์ต เซ็นเตอร์',
          description: 'จัดซื้อลูกฟุตซอล วอลเลย์บอล และตาข่ายสนาม',
          category: 'ค่าวัสดุอุปกรณ์กีฬา',
          amount: 46500,
          recorded_by: 'นายสมชาย พัฒนากิจ',
          created_at: '2026-11-09T10:00:00.000Z',
        },
        {
          id: 'rcp-002',
          receipt_no: 'INV-6911-09',
          receipt_date: '2026-11-15',
          vendor_name: 'สมาคมกีฬาจังหวัดระยอง',
          description: 'ค่าตอบแทนกรรมการตัดสินและเจ้าหน้าที่สนาม',
          category: 'ค่าตอบแทนและค่าใช้สอย',
          amount: 38000,
          recorded_by: 'นายสมชาย พัฒนากิจ',
          created_at: '2026-11-16T14:20:00.000Z',
        },
      ],
      photos: [
        {
          id: 'pho-001',
          caption: 'พิธีเปิดการแข่งขันกีฬาภายในและขบวนพาเหรดทั้ง 10 สาขาวิชา',
          activity_date: '2026-11-10',
          image_data_url: buildSvgPhotoPlaceholder('พิธีเปิดกีฬาภายในตากสินระยองเกมส์', '#0F2C59', '#1D4ED8'),
          uploaded_by: 'นายสมชาย พัฒนากิจ',
          created_at: '2026-11-10T11:00:00.000Z',
        },
        {
          id: 'pho-002',
          caption: 'การแข่งขันฟุตซอลและวอลเลย์บอลรอบชิงชนะเลิศ',
          activity_date: '2026-11-18',
          image_data_url: buildSvgPhotoPlaceholder('การแข่งขันกีฬาประเภททีมรอบชิงชนะเลิศ', '#065F46', '#059669'),
          uploaded_by: 'นายสมชาย พัฒนากิจ',
          created_at: '2026-11-18T16:30:00.000Z',
        },
      ],
      evaluation: {
        respondent_count: 90,
        overall_mean: Number(((c1.mean + c2.mean + c3.mean) / 3).toFixed(2)),
        overall_sd: Number(((c1.sd + c2.sd + c3.sd) / 3).toFixed(2)),
        overall_percent: Number(((c1.percent + c2.percent + c3.percent) / 3).toFixed(2)),
        satisfaction_level: 'มาก',
        criteria: [
          { id: 'cr-1', topic: '1. ความเหมาะสมของสถานที่และสนามแข่งขัน', count_5: 48, count_4: 32, count_3: 8, count_2: 2, count_1: 0, ...c1 },
          { id: 'cr-2', topic: '2. ความเป็นธรรมของคณะกรรมการและการจัดตารางแข่ง', count_5: 52, count_4: 28, count_3: 7, count_2: 3, count_1: 0, ...c2 },
          { id: 'cr-3', topic: '3. ความพึงพอใจโดยรวมและการส่งเสริมความสามัคคี', count_5: 45, count_4: 35, count_3: 9, count_2: 1, count_1: 0, ...c3 },
        ],
        strengths_note: 'นักศึกษาให้ความร่วมมือดีมาก มีการวางแผนความปลอดภัยและปฐมพยาบาลครบจุด',
        suggestions_note: 'ควรเพิ่มจุดบริการน้ำดื่มและร่มสนามในวันแข่งขันรอบชิงชนะเลิศ',
        evaluated_at: '2026-11-20T15:00:00.000Z',
        evaluated_by: 'นางสาววิภาดา งานแผนงาน',
      },
      created_at: '2026-10-15T08:00:00.000Z',
      updated_at: '2026-11-20T15:00:00.000Z',
    },
    {
      id: 'pl-proj-02',
      project_code: 'PRJ-69-002',
      title: 'โครงการทดสอบมาตรฐานฝีมือแรงงานและมาตรฐานวิชาชีพ V-NET / ทักษะ EEC',
      category: 'โครงการทดสอบมาตรฐานวิชาชีพ',
      department_name: 'กลุ่มงานวิชาการ',
      responsible_person: 'ว่าที่ ร.ต.อนันต์ ช่างกล',
      owner_id: 'usr-teacher',
      fiscal_year: '2569',
      start_date: '2026-10-25',
      end_date: '2026-12-15',
      kpi_target: 'ผู้เรียน ปวช.3 และ ปวส.2 สอบผ่านเกณฑ์มาตรฐานวิชาชีพไม่น้อยกว่าร้อยละ 85',
      objective: 'ยกระดับสมรรถนะวิชาชีพผู้เรียนให้สอดคล้องกับมาตรฐานอุตสาหกรรมเขตพัฒนาพิเศษภาคตะวันออก (EEC)',
      planned_budget: 240000,
      approved_budget: 240000,
      approval_status: 'APPROVED',
      approval_note: 'อนุมัติตามมติคณะกรรมการบริหารงานวิชาการ',
      approved_by: 'รองผู้อำนวยการฝ่ายวิชาการ',
      approved_at: '2026-10-18T11:00:00.000Z',
      progress_percent: 65,
      progress_note: 'ดำเนินการทดสอบภาคทฤษฎีครบ 10 สาขาแล้ว อยู่ระหว่างสอบภาคปฏิบัติ',
      cash_advance: {
        id: 'adv-002',
        advance_no: 'ADV-69-019',
        borrower_name: 'ว่าที่ ร.ต.อนันต์ ช่างกล',
        borrowed_amount: 95000,
        borrow_date: '2026-10-25',
        due_date: past3Days,
        purpose: 'ยืมเงินทดรองจ่ายค่าวัสดุฝึกสอบภาคปฏิบัติและค่าธรรมเนียมผู้ประเมินภายนอก',
        settlement_status: 'OPEN',
        settled_at: null,
        settled_note: null,
      },
      receipts: [
        {
          id: 'rcp-003',
          receipt_no: 'EEC-6911-04',
          receipt_date: '2026-11-02',
          vendor_name: 'บริษัท อีสเทิร์น ทูลส์ จำกัด',
          description: 'วัสดุสิ้นเปลืองงานเชื่อม-ช่างยนต์-อิเล็กทรอนิกส์สำหรับสอบภาคปฏิบัติ',
          category: 'ค่าวัสดุฝึกสอบมาตรฐาน',
          amount: 72400,
          recorded_by: 'ว่าที่ ร.ต.อนันต์ ช่างกล',
          created_at: '2026-11-03T09:15:00.000Z',
        },
      ],
      photos: [
        {
          id: 'pho-003',
          caption: 'การทดสอบมาตรฐานวิชาชีพภาคปฏิบัติ สาขาวิชาช่างไฟฟ้าและเมคคาทรอนิกส์',
          activity_date: '2026-11-12',
          image_data_url: buildSvgPhotoPlaceholder('การทดสอบมาตรฐานวิชาชีพ ภาคปฏิบัติ EEC', '#7C2D12', '#D97706'),
          uploaded_by: 'ว่าที่ ร.ต.อนันต์ ช่างกล',
          created_at: '2026-11-12T13:45:00.000Z',
        },
      ],
      evaluation: null,
      created_at: '2026-10-10T09:00:00.000Z',
      updated_at: '2026-11-12T13:45:00.000Z',
    },
    {
      id: 'pl-proj-03',
      project_code: 'PRJ-69-003',
      title: 'โครงการฝึกอบรมเชิงปฏิบัติการ AI & IoT Smart Factory สำหรับครูและนักศึกษา',
      category: 'โครงการฝึกอบรม',
      department_name: 'กลุ่มงานแผนงานและความร่วมมือ',
      responsible_person: 'นางสาวกนกวรรณ เทคโนโลยี',
      owner_id: 'usr-plan',
      fiscal_year: '2569',
      start_date: '2026-11-15',
      end_date: '2026-12-20',
      kpi_target: 'ผู้เข้าอบรม 120 คน พัฒนาโครงงานต้นแบบ Smart Factory ได้ไม่น้อยกว่า 15 ชิ้นงาน',
      objective: 'พัฒนาทักษะดิจิทัลและระบบอัตโนมัติยุคใหม่ร่วมกับสถานประกอบการในนิคมอุตสาหกรรมระยอง',
      planned_budget: 145000,
      approved_budget: 145000,
      approval_status: 'APPROVED',
      approval_note: 'อนุมัติให้ดำเนินการร่วมกับสถานประกอบการเครือข่าย',
      approved_by: 'ผู้อำนวยการวิทยาลัยฯ',
      approved_at: '2026-11-05T10:15:00.000Z',
      progress_percent: 40,
      progress_note: 'เตรียมวิทยากรและชุดฝึกอบรม PLC/IoT เรียบร้อยแล้ว',
      cash_advance: {
        id: 'adv-003',
        advance_no: 'ADV-69-023',
        borrower_name: 'นางสาวกนกวรรณ เทคโนโลยี',
        borrowed_amount: 60000,
        borrow_date: '2026-11-14',
        due_date: in20Days,
        purpose: 'ยืมเงินทดรองจ่ายค่าอาหารว่าง เอกสารอบรม และค่าวิทยากรผู้เชี่ยวชาญ',
        settlement_status: 'OPEN',
        settled_at: null,
        settled_note: null,
      },
      receipts: [
        {
          id: 'rcp-004',
          receipt_no: 'TRN-6911-12',
          receipt_date: '2026-11-17',
          vendor_name: 'ศูนย์พิมพ์ดิจิทัลระยอง',
          description: 'จัดทำคู่มืออบรมและแฟ้มเอกสารผู้เข้าร่วมอบรม 120 ชุด',
          category: 'ค่าเอกสารและสื่อการอบรม',
          amount: 18500,
          recorded_by: 'นางสาวกนกวรรณ เทคโนโลยี',
          created_at: '2026-11-17T16:00:00.000Z',
        },
      ],
      photos: [],
      evaluation: null,
      created_at: '2026-11-01T08:30:00.000Z',
      updated_at: '2026-11-17T16:00:00.000Z',
    },
    {
      id: 'pl-proj-04',
      project_code: 'PRJ-69-004',
      title: 'โครงการเรียนรู้นอกห้องเรียน ทัศนศึกษาสถานประกอบการอัจฉริยะ EECi วังจันทร์วัลเลย์',
      category: 'โครงการเรียนรู้นอกห้องเรียน',
      department_name: 'กลุ่มงานวิชาการ',
      responsible_person: 'นายธนากร นวัตกรรม',
      owner_id: 'usr-teacher',
      fiscal_year: '2569',
      start_date: '2026-12-01',
      end_date: '2026-12-10',
      kpi_target: 'นักศึกษาเข้าร่วม 180 คน และจัดทำรายงานสรุปการเรียนรู้ครบ 100%',
      objective: 'เปิดโลกทัศน์การเรียนรู้เทคโนโลยีและนวัตกรรมพลังงานสะอาดในพื้นที่ EECi จ.ระยอง',
      planned_budget: 78000,
      approved_budget: 0,
      approval_status: 'PENDING_APPROVAL',
      approval_note: 'รอฝ่ายแผนงานและผู้บริหารพิจารณาอนุมัติโครงการ',
      approved_by: null,
      approved_at: null,
      progress_percent: 10,
      progress_note: 'ยื่นคำขออนุมัติโครงการและหนังสือประสานงานสถานที่แล้ว',
      cash_advance: null,
      receipts: [],
      photos: [],
      evaluation: null,
      created_at: '2026-11-19T11:20:00.000Z',
      updated_at: '2026-11-19T11:20:00.000Z',
    },
    {
      id: 'pl-proj-05',
      project_code: 'PRJ-69-005',
      title: 'โครงการเรียนรู้นอกกรอบ ค่ายนวัตกรอาชีวะสร้างสรรค์ชุมชน (Design Thinking Camp)',
      category: 'โครงการเรียนรู้นอกกรอบ',
      department_name: 'กลุ่มงานแผนงานและความร่วมมือ',
      responsible_person: 'นางสาวปิยะดา สร้างสรรค์',
      owner_id: 'usr-staff',
      fiscal_year: '2569',
      start_date: '2026-12-05',
      end_date: '2026-12-12',
      kpi_target: 'เกิดแนวคิดนวัตกรรมแก้ปัญหาชุมชนจังหวัดระยอง 10 ต้นแบบ',
      objective: 'ส่งเสริมการคิดวิเคราะห์นอกกรอบและการทำงานร่วมกันข้ามสาขาวิชา',
      planned_budget: 92000,
      approved_budget: 0,
      approval_status: 'REVISION_REQUIRED',
      approval_note: 'กรุณาแนบรายละเอียดประมาณการค่าใช้จ่ายรายหมวดและกำหนดการค่ายให้ชัดเจนขึ้น',
      approved_by: 'หัวหน้ากลุ่มงานแผนงานฯ',
      approved_at: '2026-11-21T14:10:00.000Z',
      progress_percent: 5,
      progress_note: 'อยู่ระหว่างปรับปรุงรายละเอียดงบประมาณตามความเห็นผู้พิจารณา',
      cash_advance: null,
      receipts: [],
      photos: [],
      evaluation: null,
      created_at: '2026-11-15T10:00:00.000Z',
      updated_at: '2026-11-21T14:10:00.000Z',
    },
    {
      id: 'pl-proj-06',
      project_code: 'PRJ-69-006',
      title: 'โครงการพัฒนาภูมิทัศน์สิ่งแวดล้อมและวิทยาลัยสีเขียว (Green College)',
      category: 'โครงการอื่นๆ',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      responsible_person: 'นายสุรชัย รักษ์สิ่งแวดล้อม',
      owner_id: 'usr-staff',
      fiscal_year: '2569',
      start_date: '2026-10-05',
      end_date: '2026-11-10',
      kpi_target: 'ปรับปรุงพื้นที่สีเขียวและจุดคัดแยกขยะครบทั้ง 5 อาคารเรียน',
      objective: 'สร้างบรรยากาศการเรียนรู้ที่สะอาด ปลอดภัย และเป็นมิตรต่อสิ่งแวดล้อม',
      planned_budget: 65000,
      approved_budget: 65000,
      approval_status: 'APPROVED',
      approval_note: 'อนุมัติดำเนินการแล้วเสร็จตามแผน',
      approved_by: 'ผู้อำนวยการวิทยาลัยฯ',
      approved_at: '2026-10-02T09:00:00.000Z',
      progress_percent: 100,
      progress_note: 'ดำเนินการครบ 100% และส่งใช้เงินยืมเรียบร้อยแล้ว',
      cash_advance: {
        id: 'adv-006',
        advance_no: 'ADV-69-008',
        borrower_name: 'นายสุรชัย รักษ์สิ่งแวดล้อม',
        borrowed_amount: 50000,
        borrow_date: '2026-10-05',
        due_date: '2026-11-15',
        purpose: 'ยืมเงินทดรองจ่ายค่ากล้าไม้ ดินปลูก และถังคัดแยกขยะ',
        settlement_status: 'SETTLED_RETURNED',
        settled_at: '2026-11-12T15:00:00.000Z',
        settled_note: 'ส่งคืนเงินเหลือจ่ายจำนวน 4,200 บาท เข้าคลังวิทยาลัยฯ แล้ว',
      },
      receipts: [
        {
          id: 'rcp-006',
          receipt_no: 'GRN-6910-21',
          receipt_date: '2026-10-22',
          vendor_name: 'สวนพฤกษาระยอง',
          description: 'กล้าไม้ประดับ ดินปลูก และอุปกรณ์จัดสวน',
          category: 'ค่าวัสดุปรับปรุงภูมิทัศน์',
          amount: 45800,
          recorded_by: 'นายสุรชัย รักษ์สิ่งแวดล้อม',
          created_at: '2026-10-23T11:00:00.000Z',
        },
      ],
      photos: [
        {
          id: 'pho-006',
          caption: 'พื้นที่สีเขียวและจุดคัดแยกขยะอาคาร 1 หลังปรับปรุงแล้วเสร็จ',
          activity_date: '2026-11-05',
          image_data_url: buildSvgPhotoPlaceholder('พื้นที่สีเขียวและจุดคัดแยกขยะ Green College', '#14532D', '#16A34A'),
          uploaded_by: 'นายสุรชัย รักษ์สิ่งแวดล้อม',
          created_at: '2026-11-05T14:00:00.000Z',
        },
      ],
      evaluation: {
        respondent_count: 75,
        overall_mean: 4.62,
        overall_sd: 0.54,
        overall_percent: 92.4,
        satisfaction_level: 'มากที่สุด',
        criteria: [
          {
            id: 'cr-6-1',
            topic: '1. ความร่มรื่นและความสวยงามของภูมิทัศน์',
            count_5: 50,
            count_4: 22,
            count_3: 3,
            count_2: 0,
            count_1: 0,
            ...computeLikertStats(50, 22, 3, 0, 0),
          },
          {
            id: 'cr-6-2',
            topic: '2. ประโยชน์ใช้สอยและความเป็นระเบียบของจุดคัดแยกขยะ',
            count_5: 48,
            count_4: 23,
            count_3: 4,
            count_2: 0,
            count_1: 0,
            ...computeLikertStats(48, 23, 4, 0, 0),
          },
        ],
        strengths_note: 'นักศึกษาและบุคลากรมีส่วนร่วมในการดูแลพื้นที่สีเขียวอย่างต่อเนื่อง',
        suggestions_note: 'ควรขยายพื้นที่พักผ่อนกลางแจ้งเพิ่มในภาคเรียนถัดไป',
        evaluated_at: '2026-11-11T10:30:00.000Z',
        evaluated_by: 'นายสุรชัย รักษ์สิ่งแวดล้อม',
      },
      created_at: '2026-10-01T08:00:00.000Z',
      updated_at: '2026-11-12T15:00:00.000Z',
    },
  ];
}

async function loadProjectsState(): Promise<LifecycleProjectRecord[]> {
  const saved = await dbGetSetting<LifecycleProjectRecord[] | null>(SETTING_KEY, null);
  if (Array.isArray(saved) && saved.length > 0) {
    return saved;
  }
  const seeded = getInitialProjects();
  await dbSetSetting(SETTING_KEY, seeded);
  return seeded;
}

function isWriteAllowed(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (
    user.role_code === 'PAO_EDUCATION' ||
    user.role_code === 'PAO_STRATEGY' ||
    user.role_code === 'STUDENT' ||
    user.role_code === 'PARENT'
  ) {
    return false;
  }
  return true;
}

function canApproveProjects(user: EnrichedUser | null): boolean {
  if (!user) return false;
  return ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(user.role_code);
}

function computeSummary(projects: LifecycleProjectRecord[]) {
  let totalBudget = 0;
  let totalApprovedBudget = 0;
  let totalCashBorrowed = 0;
  let totalActualSpent = 0;
  let totalReturnableRemaining = 0;

  for (const p of projects) {
    totalBudget += Number(p.planned_budget || 0);
    if (p.approval_status === 'APPROVED') {
      totalApprovedBudget += Number(p.approved_budget || p.planned_budget || 0);
    }
    const borrowed = Number(p.cash_advance?.borrowed_amount || 0);
    const receiptsSum = (p.receipts || []).reduce(
      (acc, r) => acc + Number(r.amount || 0),
      0
    );
    totalCashBorrowed += borrowed;
    totalActualSpent += receiptsSum;
    if (borrowed > receiptsSum) {
      totalReturnableRemaining += borrowed - receiptsSum;
    }
  }

  return {
    totalProjects: projects.length,
    totalBudget,
    totalApprovedBudget,
    totalCashBorrowed,
    totalActualSpent,
    totalReturnableRemaining,
  };
}

export function createProjectLifecycleRouter(deps: ProjectLifecycleRouterDeps): Router {
  const router = Router();

  // GET /api/project-lifecycle/state
  router.get('/project-lifecycle/state', async (_req: Request, res: Response) => {
    try {
      const projects = await loadProjectsState();
      return res.json({
        success: true,
        projects,
        summary: computeSummary(projects),
        categories: PROJECT_CATEGORIES,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลโครงการได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/project-lifecycle/projects (เสนอขออนุมัติโครงการใหม่)
  router.post('/project-lifecycle/projects', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isWriteAllowed(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์ผู้ใช้งานปัจจุบันอยู่ในโหมด Read-Only ไม่สามารถสร้างโครงการได้',
        });
      }

      const body = req.body || {};
      const title = String(body.title || '').trim();
      const category = String(body.category || '').trim() as ProjectCategoryType;
      const responsible = String(body.responsible_person || caller?.full_name || '').trim();
      const plannedBudget = Math.max(0, Number(body.planned_budget || 0));

      if (!title || !PROJECT_CATEGORIES.includes(category)) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุชื่อโครงการและเลือกประเภทโครงการให้ครบถ้วน',
        });
      }

      const projects = await loadProjectsState();
      const nextSeq = projects.length + 1;
      const nowIso = new Date().toISOString();

      const newProj: LifecycleProjectRecord = {
        id: `pl-proj-${Date.now()}`,
        project_code: `PRJ-69-${String(nextSeq).padStart(3, '0')}`,
        title,
        category,
        department_name: String(
          body.department_name || 'กลุ่มงานแผนงานและความร่วมมือ'
        ).trim(),
        responsible_person: responsible,
        owner_id: caller?.id || 'usr-staff',
        fiscal_year: String(body.fiscal_year || '2569').trim(),
        start_date: String(body.start_date || nowIso.slice(0, 10)),
        end_date: String(body.end_date || nowIso.slice(0, 10)),
        kpi_target: String(body.kpi_target || 'ดำเนินการบรรลุตามเป้าหมายโครงการ 100%').trim(),
        objective: String(body.objective || '').trim(),
        planned_budget: plannedBudget,
        approved_budget: 0,
        approval_status: 'PENDING_APPROVAL',
        approval_note: 'ยื่นเสนอโครงการใหม่ รอการพิจารณาอนุมัติ',
        approved_by: null,
        approved_at: null,
        progress_percent: 0,
        progress_note: 'รอการอนุมัติโครงการ',
        cash_advance: null,
        receipts: [],
        photos: [],
        evaluation: null,
        created_at: nowIso,
        updated_at: nowIso,
      };

      const nextList = [newProj, ...projects];
      await dbSetSetting(SETTING_KEY, nextList);

      if (caller) {
        await deps.addAuditLog({
          id: `aud-prj-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'CREATE_PROJECT_PROPOSAL',
          target_type: 'DATA_RECORD',
          target_id: newProj.id,
          details: {
            module: 'PROJECT_LIFECYCLE',
            title: newProj.title,
            category: newProj.category,
            planned_budget: plannedBudget,
            summary: `เสนอขออนุมัติโครงการ "${newProj.title}" (${newProj.category}) งบประมาณ ${plannedBudget.toLocaleString()} บาท`,
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: String(req.headers['user-agent'] || 'TRCT-Platform'),
          severity: 'INFO',
          is_immutable: true,
          created_at: nowIso,
        });

        await deps.addNotification({
          id: `ntf-prj-${Date.now()}`,
          recipient_user_id: 'usr-admin',
          title: 'มีคำขออนุมัติโครงการใหม่',
          message: `${caller.full_name} เสนอ "${newProj.title}" (${plannedBudget.toLocaleString()} บาท) เพื่อพิจารณาอนุมัติ`,
          type: 'APPROVAL_PENDING',
          is_read: false,
          created_at: nowIso,
        });
      }

      return res.json({
        success: true,
        project: newProj,
        projects: nextList,
        summary: computeSummary(nextList),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกโครงการได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // PUT /api/project-lifecycle/projects/:id/status (พิจารณาอนุมัติ / ส่งกลับแก้ไข / ยื่นใหม่)
  router.put(
    '/project-lifecycle/projects/:id/status',
    async (req: Request, res: Response) => {
      try {
        const caller = deps.getAuthUser(req);
        if (!isWriteAllowed(caller)) {
          return res.status(403).json({
            success: false,
            error: 'สิทธิ์ผู้ใช้งานปัจจุบันไม่สามารถเปลี่ยนสถานะอนุมัติโครงการได้',
          });
        }

        const { id } = req.params;
        const body = req.body || {};
        const nextStatus = String(body.approval_status || '').trim() as LifecycleApprovalStatus;
        if (!['PENDING_APPROVAL', 'APPROVED', 'REVISION_REQUIRED'].includes(nextStatus)) {
          return res.status(400).json({ success: false, error: 'สถานะการอนุมัติไม่ถูกต้อง' });
        }

        if (
          (nextStatus === 'APPROVED' || nextStatus === 'REVISION_REQUIRED') &&
          !canApproveProjects(caller)
        ) {
          return res.status(403).json({
            success: false,
            error: 'เฉพาะผู้บริหารหรือหัวหน้ากลุ่มงานเท่านั้นที่สามารถอนุมัติหรือส่งกลับแก้ไขโครงการได้',
          });
        }

        const projects = await loadProjectsState();
        const idx = projects.findIndex((p) => p.id === id);
        if (idx === -1) {
          return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลโครงการ' });
        }

        const nowIso = new Date().toISOString();
        const target = projects[idx];
        const approvedBudget =
          nextStatus === 'APPROVED'
            ? Number(
                body.approved_budget !== undefined
                  ? body.approved_budget
                  : target.planned_budget
              )
            : target.approved_budget;

        const updated: LifecycleProjectRecord = {
          ...target,
          approval_status: nextStatus,
          approval_note: String(
            body.approval_note ||
              (nextStatus === 'APPROVED'
                ? 'อนุมัติโครงการให้ดำเนินการตามแผนงบประมาณ'
                : nextStatus === 'REVISION_REQUIRED'
                ? 'ส่งกลับให้ปรับปรุงรายละเอียดโครงการ'
                : 'ส่งเรื่องขออนุมัติโครงการใหม่อีกครั้ง')
          ).trim(),
          approved_budget: approvedBudget,
          approved_by: caller?.full_name || 'ผู้บริหาร',
          approved_at: nowIso,
          updated_at: nowIso,
        };

        const nextList = [...projects];
        nextList[idx] = updated;
        await dbSetSetting(SETTING_KEY, nextList);

        if (caller) {
          await deps.addAuditLog({
            id: `aud-prj-st-${Date.now()}`,
            user_id: caller.id,
            user_name: caller.full_name,
            user_role: caller.role_code,
            action: `PROJECT_${nextStatus}`,
            target_type: 'DATA_RECORD',
            target_id: id,
            details: {
              module: 'PROJECT_LIFECYCLE',
              title: updated.title,
              approval_status: nextStatus,
              approved_budget: updated.approved_budget,
              summary: `ปรับสถานะโครงการ "${updated.title}" เป็น ${nextStatus}`,
            },
            ip_address: req.ip || '127.0.0.1',
            user_agent: String(req.headers['user-agent'] || 'TRCT-Platform'),
            severity: 'INFO',
            is_immutable: true,
            created_at: nowIso,
          });
        }

        return res.json({
          success: true,
          project: updated,
          projects: nextList,
          summary: computeSummary(nextList),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะโครงการได้';
        return res.status(500).json({ success: false, error: msg });
      }
    }
  );

  // POST /api/project-lifecycle/projects/:id/cash-advance (บันทึกคำขอยืมเงินทดรองจ่าย)
  router.post(
    '/project-lifecycle/projects/:id/cash-advance',
    async (req: Request, res: Response) => {
      try {
        const caller = deps.getAuthUser(req);
        if (!isWriteAllowed(caller)) {
          return res.status(403).json({ success: false, error: 'สิทธิ์ปัจจุบันไม่สามารถบันทึกยืมเงินได้' });
        }

        const { id } = req.params;
        const body = req.body || {};
        const borrowedAmount = Math.max(0, Number(body.borrowed_amount || 0));
        const borrowerName = String(body.borrower_name || caller?.full_name || '').trim();
        const borrowDate = String(body.borrow_date || new Date().toISOString().slice(0, 10));
        const dueDate = String(body.due_date || '').trim();
        const purpose = String(body.purpose || '').trim();

        if (borrowedAmount <= 0 || !borrowerName || !dueDate) {
          return res.status(400).json({
            success: false,
            error: 'กรุณาระบุชื่อผู้ยืม จำนวนเงินยืม และวันครบกำหนดส่งใช้เงินยืมให้ครบถ้วน',
          });
        }

        const projects = await loadProjectsState();
        const idx = projects.findIndex((p) => p.id === id);
        if (idx === -1) {
          return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลโครงการ' });
        }

        const nowIso = new Date().toISOString();
        const advanceItem: ProjectCashAdvanceItem = {
          id: projects[idx].cash_advance?.id || `adv-${Date.now()}`,
          advance_no:
            projects[idx].cash_advance?.advance_no ||
            `ADV-69-${String(Math.floor(100 + Math.random() * 900))}`,
          borrower_name: borrowerName,
          borrowed_amount: borrowedAmount,
          borrow_date: borrowDate,
          due_date: dueDate,
          purpose: purpose || `ยืมเงินทดรองจ่ายสำหรับ "${projects[idx].title}"`,
          settlement_status: 'OPEN',
          settled_at: null,
          settled_note: null,
        };

        const updated: LifecycleProjectRecord = {
          ...projects[idx],
          cash_advance: advanceItem,
          updated_at: nowIso,
        };
        const nextList = [...projects];
        nextList[idx] = updated;
        await dbSetSetting(SETTING_KEY, nextList);

        return res.json({
          success: true,
          project: updated,
          projects: nextList,
          summary: computeSummary(nextList),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกคำขอยืมเงินได้';
        return res.status(500).json({ success: false, error: msg });
      }
    }
  );

  // POST /api/project-lifecycle/projects/:id/receipts (บันทึกใบเสร็จค่าใช้จ่ายจริง)
  router.post(
    '/project-lifecycle/projects/:id/receipts',
    async (req: Request, res: Response) => {
      try {
        const caller = deps.getAuthUser(req);
        if (!isWriteAllowed(caller)) {
          return res.status(403).json({ success: false, error: 'สิทธิ์ปัจจุบันไม่สามารถบันทึกใบเสร็จได้' });
        }

        const { id } = req.params;
        const body = req.body || {};
        const amount = Math.max(0, Number(body.amount || 0));
        const description = String(body.description || '').trim();
        const receiptNo = String(body.receipt_no || `RCP-${Date.now().toString().slice(-5)}`).trim();
        const receiptDate = String(body.receipt_date || new Date().toISOString().slice(0, 10));
        const vendorName = String(body.vendor_name || 'ร้านค้า/ผู้รับเงิน').trim();
        const category = String(body.category || 'ค่าใช้สอยและวัสดุโครงการ').trim();

        if (amount <= 0 || !description) {
          return res.status(400).json({
            success: false,
            error: 'กรุณาระบุรายละเอียดรายการใบเสร็จและจำนวนเงินที่จ่ายจริงให้ถูกต้อง',
          });
        }

        const projects = await loadProjectsState();
        const idx = projects.findIndex((p) => p.id === id);
        if (idx === -1) {
          return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลโครงการ' });
        }

        const nowIso = new Date().toISOString();
        const newReceipt: ProjectExpenseReceiptItem = {
          id: `rcp-${Date.now()}`,
          receipt_no: receiptNo,
          receipt_date: receiptDate,
          vendor_name: vendorName,
          description,
          category,
          amount,
          recorded_by: caller?.full_name || 'เจ้าหน้าที่',
          created_at: nowIso,
        };

        const updated: LifecycleProjectRecord = {
          ...projects[idx],
          receipts: [...(projects[idx].receipts || []), newReceipt],
          updated_at: nowIso,
        };
        const nextList = [...projects];
        nextList[idx] = updated;
        await dbSetSetting(SETTING_KEY, nextList);

        return res.json({
          success: true,
          project: updated,
          projects: nextList,
          summary: computeSummary(nextList),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกใบเสร็จได้';
        return res.status(500).json({ success: false, error: msg });
      }
    }
  );

  // PUT /api/project-lifecycle/projects/:id/settlement (ยืนยันการส่งใช้/คืนเงินยืมโครงการ)
  router.put(
    '/project-lifecycle/projects/:id/settlement',
    async (req: Request, res: Response) => {
      try {
        const caller = deps.getAuthUser(req);
        if (!isWriteAllowed(caller)) {
          return res.status(403).json({ success: false, error: 'สิทธิ์ปัจจุบันไม่สามารถบันทึกส่งใช้เงินยืมได้' });
        }

        const { id } = req.params;
        const projects = await loadProjectsState();
        const idx = projects.findIndex((p) => p.id === id);
        if (idx === -1) {
          return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลโครงการ' });
        }
        const target = projects[idx];
        if (!target.cash_advance) {
          return res.status(400).json({ success: false, error: 'โครงการนี้ยังไม่มีรายการยืมเงินทดรอง' });
        }

        const borrowed = Number(target.cash_advance.borrowed_amount || 0);
        const spent = (target.receipts || []).reduce((acc, r) => acc + Number(r.amount || 0), 0);
        const diff = borrowed - spent;
        const nextSettlementStatus =
          diff > 0
            ? 'SETTLED_RETURNED'
            : diff < 0
            ? 'SETTLED_REIMBURSED'
            : 'SETTLED_BALANCED';

        const nowIso = new Date().toISOString();
        const settledNote =
          String(req.body?.settled_note || '').trim() ||
          (diff > 0
            ? `ส่งใช้เงินยืมและคืนเงินเหลือจ่าย ${diff.toLocaleString()} บาท เรียบร้อยแล้ว`
            : diff < 0
            ? `ส่งใช้เงินยืมและขอเบิกเพิ่มเติม ${Math.abs(diff).toLocaleString()} บาท เรียบร้อยแล้ว`
            : 'ส่งใช้เงินยืมตรงตามยอดทดรองจ่ายครบถ้วน');

        const updated: LifecycleProjectRecord = {
          ...target,
          cash_advance: {
            ...target.cash_advance,
            settlement_status: nextSettlementStatus,
            settled_at: nowIso,
            settled_note: settledNote,
          },
          updated_at: nowIso,
        };

        const nextList = [...projects];
        nextList[idx] = updated;
        await dbSetSetting(SETTING_KEY, nextList);

        return res.json({
          success: true,
          project: updated,
          projects: nextList,
          summary: computeSummary(nextList),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกส่งใช้เงินยืมได้';
        return res.status(500).json({ success: false, error: msg });
      }
    }
  );

  // PUT /api/project-lifecycle/projects/:id/progress (อัปเดต % ความคืบหน้า)
  router.put(
    '/project-lifecycle/projects/:id/progress',
    async (req: Request, res: Response) => {
      try {
        const caller = deps.getAuthUser(req);
        if (!isWriteAllowed(caller)) {
          return res.status(403).json({ success: false, error: 'สิทธิ์ปัจจุบันไม่สามารถอัปเดตความคืบหน้าได้' });
        }

        const { id } = req.params;
        const pct = Math.min(100, Math.max(0, Math.round(Number(req.body?.progress_percent || 0))));
        const note = String(req.body?.progress_note || '').trim();

        const projects = await loadProjectsState();
        const idx = projects.findIndex((p) => p.id === id);
        if (idx === -1) {
          return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลโครงการ' });
        }

        const updated: LifecycleProjectRecord = {
          ...projects[idx],
          progress_percent: pct,
          progress_note: note || projects[idx].progress_note,
          updated_at: new Date().toISOString(),
        };

        const nextList = [...projects];
        nextList[idx] = updated;
        await dbSetSetting(SETTING_KEY, nextList);

        return res.json({
          success: true,
          project: updated,
          projects: nextList,
          summary: computeSummary(nextList),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปเดตความคืบหน้าได้';
        return res.status(500).json({ success: false, error: msg });
      }
    }
  );

  // POST /api/project-lifecycle/projects/:id/photos (อัปโหลดรูปภาพระหว่างดำเนินโครงการ)
  router.post(
    '/project-lifecycle/projects/:id/photos',
    async (req: Request, res: Response) => {
      try {
        const caller = deps.getAuthUser(req);
        if (!isWriteAllowed(caller)) {
          return res.status(403).json({ success: false, error: 'สิทธิ์ปัจจุบันไม่สามารถอัปโหลดรูปภาพได้' });
        }

        const { id } = req.params;
        const body = req.body || {};
        const caption = String(body.caption || '').trim();
        const activityDate = String(
          body.activity_date || new Date().toISOString().slice(0, 10)
        );
        const imageDataUrl = String(body.image_data_url || '').trim();

        if (!caption || !imageDataUrl) {
          return res.status(400).json({
            success: false,
            error: 'กรุณาเลือกรูปภาพและกรอกคำบรรยายภาพกิจกรรมให้ครบถ้วน',
          });
        }

        const projects = await loadProjectsState();
        const idx = projects.findIndex((p) => p.id === id);
        if (idx === -1) {
          return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลโครงการ' });
        }

        const nowIso = new Date().toISOString();
        const newPhoto: ProjectProgressPhotoItem = {
          id: `pho-${Date.now()}`,
          caption,
          activity_date: activityDate,
          image_data_url: imageDataUrl,
          uploaded_by: caller?.full_name || 'ผู้รับผิดชอบโครงการ',
          created_at: nowIso,
        };

        const updated: LifecycleProjectRecord = {
          ...projects[idx],
          photos: [newPhoto, ...(projects[idx].photos || [])],
          updated_at: nowIso,
        };

        const nextList = [...projects];
        nextList[idx] = updated;
        await dbSetSetting(SETTING_KEY, nextList);

        return res.json({
          success: true,
          project: updated,
          projects: nextList,
          summary: computeSummary(nextList),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกรูปภาพโครงการได้';
        return res.status(500).json({ success: false, error: msg });
      }
    }
  );

  // DELETE /api/project-lifecycle/projects/:id/photos/:photoId
  router.delete(
    '/project-lifecycle/projects/:id/photos/:photoId',
    async (req: Request, res: Response) => {
      try {
        const caller = deps.getAuthUser(req);
        if (!isWriteAllowed(caller)) {
          return res.status(403).json({ success: false, error: 'สิทธิ์ปัจจุบันไม่สามารถลบรูปภาพได้' });
        }

        const { id, photoId } = req.params;
        const projects = await loadProjectsState();
        const idx = projects.findIndex((p) => p.id === id);
        if (idx === -1) {
          return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลโครงการ' });
        }

        const updated: LifecycleProjectRecord = {
          ...projects[idx],
          photos: (projects[idx].photos || []).filter((ph) => ph.id !== photoId),
          updated_at: new Date().toISOString(),
        };

        const nextList = [...projects];
        nextList[idx] = updated;
        await dbSetSetting(SETTING_KEY, nextList);

        return res.json({
          success: true,
          project: updated,
          projects: nextList,
          summary: computeSummary(nextList),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถลบรูปภาพได้';
        return res.status(500).json({ success: false, error: msg });
      }
    }
  );

  // POST /api/project-lifecycle/projects/:id/evaluations (บันทึกและคำนวณ Mean, S.D., %)
  router.post(
    '/project-lifecycle/projects/:id/evaluations',
    async (req: Request, res: Response) => {
      try {
        const caller = deps.getAuthUser(req);
        if (!isWriteAllowed(caller)) {
          return res.status(403).json({ success: false, error: 'สิทธิ์ปัจจุบันไม่สามารถบันทึกผลประเมินได้' });
        }

        const { id } = req.params;
        const body = req.body || {};
        const rawCriteria = Array.isArray(body.criteria) ? body.criteria : [];
        if (rawCriteria.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'กรุณาระบุหัวข้อและคะแนนการประเมินอย่างน้อย 1 ข้อ',
          });
        }

        const computedCriteria: ProjectEvaluationCriterion[] = rawCriteria.map(
          (item: Record<string, unknown>, i: number) => {
            const c5 = Number(item.count_5 || 0);
            const c4 = Number(item.count_4 || 0);
            const c3 = Number(item.count_3 || 0);
            const c2 = Number(item.count_2 || 0);
            const c1 = Number(item.count_1 || 0);
            const stats = computeLikertStats(c5, c4, c3, c2, c1);
            return {
              id: String(item.id || `cr-${i + 1}`),
              topic: String(item.topic || `ข้อที่ ${i + 1}`).trim(),
              count_5: Math.max(0, Math.round(c5)),
              count_4: Math.max(0, Math.round(c4)),
              count_3: Math.max(0, Math.round(c3)),
              count_2: Math.max(0, Math.round(c2)),
              count_1: Math.max(0, Math.round(c1)),
              mean: stats.mean,
              sd: stats.sd,
              percent: stats.percent,
            };
          }
        );

        const maxRespondents = Math.max(
          ...computedCriteria.map(
            (c) => c.count_5 + c.count_4 + c.count_3 + c.count_2 + c.count_1
          )
        );
        const validCriteria = computedCriteria.filter(
          (c) => c.count_5 + c.count_4 + c.count_3 + c.count_2 + c.count_1 > 0
        );
        const overallMean =
          validCriteria.length > 0
            ? Number(
                (
                  validCriteria.reduce((acc, c) => acc + c.mean, 0) /
                  validCriteria.length
                ).toFixed(2)
              )
            : 0;
        const overallSd =
          validCriteria.length > 0
            ? Number(
                (
                  validCriteria.reduce((acc, c) => acc + c.sd, 0) /
                  validCriteria.length
                ).toFixed(2)
              )
            : 0;
        const overallPercent = Number(((overallMean / 5) * 100).toFixed(2));

        const projects = await loadProjectsState();
        const idx = projects.findIndex((p) => p.id === id);
        if (idx === -1) {
          return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลโครงการ' });
        }

        const nowIso = new Date().toISOString();
        const evaluation: ProjectEvaluationSummary = {
          respondent_count: maxRespondents,
          overall_mean: overallMean,
          overall_sd: overallSd,
          overall_percent: overallPercent,
          satisfaction_level: resolveSatisfactionLevel(overallMean),
          criteria: computedCriteria,
          strengths_note: String(body.strengths_note || '').trim(),
          suggestions_note: String(body.suggestions_note || '').trim(),
          evaluated_at: nowIso,
          evaluated_by: caller?.full_name || 'ผู้รับผิดชอบโครงการ',
        };

        const updated: LifecycleProjectRecord = {
          ...projects[idx],
          evaluation,
          updated_at: nowIso,
        };
        const nextList = [...projects];
        nextList[idx] = updated;
        await dbSetSetting(SETTING_KEY, nextList);

        return res.json({
          success: true,
          project: updated,
          projects: nextList,
          summary: computeSummary(nextList),
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลประเมินได้';
        return res.status(500).json({ success: false, error: msg });
      }
    }
  );

  return router;
}
