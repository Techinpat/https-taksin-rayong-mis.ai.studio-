/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: กลุ่มงานแผนงานและงบประมาณ (Planning, Budget, Project & QA Data Center)
 * 1. ระบบบริหารแผนยุทธศาสตร์และงบประมาณ (แผนพัฒนา 5 ปี / แผนปฏิบัติการประจำปีการศึกษา / แผนปฏิบัติการประจำปีงบประมาณ)
 * 2. ระบบบริหารจัดการโครงการ (เสนอขออนุมัติ / ติดตามไตรมาส 1-4 / ส่งรายงานผล & พิมพ์สรุปโครงการ)
 * 3. ระบบฐานข้อมูลประกันคุณภาพการศึกษา (IQA ภายใน / EQA สมศ. ภายนอก + อัปโหลดหลักฐาน + ตารางสรุปคะแนน)
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface PlanningBudgetRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

// ============================================================================
// 1. Strategic & Budget Plan Types
// ============================================================================
export type PlanTabType = 'FIVE_YEAR' | 'ACADEMIC_YEAR' | 'FISCAL_YEAR';

export interface StrategicPlanItem {
  id: string;
  plan_code: string;
  plan_type: PlanTabType;
  period_label: string; // e.g. 'พ.ศ. 2566–2570', 'ปีการศึกษา 2569', 'ปีงบประมาณ 2569'
  strategic_pillar: string;
  title: string;
  responsible_dept: string;
  kpi_target: string;
  allocated_budget: number; // บาท
  disbursed_budget: number; // บาท
  progress_percent: number; // 0-100
  status: 'ON_TRACK' | 'AT_RISK' | 'COMPLETED';
  updated_by: string;
  updated_at: string;
}

// ============================================================================
// 2. Project Management Types
// ============================================================================
export type ProjectApprovalStatus = 'PROPOSED' | 'APPROVED' | 'IN_PROGRESS' | 'REPORTED' | 'REJECTED';

export interface CollegeProjectItem {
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
  // Quarterly tracking
  q1_percent: number;
  q2_percent: number;
  q3_percent: number;
  q4_percent: number;
  q1_note: string;
  q2_note: string;
  q3_note: string;
  q4_note: string;
  // Final performance report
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

// ============================================================================
// 3. QA Data Center Types (IQA & EQA)
// ============================================================================
export type QaScopeType = 'IQA' | 'EQA';

export interface QaEvidenceFile {
  id: string;
  title: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  data_url?: string | null;
  external_url?: string | null;
  uploaded_by: string;
  uploaded_at: string;
}

export interface QaIndicatorItem {
  id: string;
  scope: QaScopeType;
  academic_year: string;
  standard_no: string;
  standard_title: string;
  indicator_code: string;
  indicator_name: string;
  target_metric: string;
  actual_metric: string;
  max_score: number;
  score: number;
  quality_level: string;
  responsible_dept: string;
  evaluator_note?: string | null;
  evidences: QaEvidenceFile[];
  updated_at: string;
}

// PostgreSQL system_settings keys
const KEY_STRATEGIC_PLANS = 'planning_strategic_budget_v1';
const KEY_COLLEGE_PROJECTS = 'planning_college_projects_v1';
const KEY_QA_INDICATORS = 'planning_qa_datacenter_v1';

function computeQualityLevel(score: number, maxScore = 5): string {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 0.9) return 'ยอดเยี่ยม (ระดับ 5)';
  if (ratio >= 0.8) return 'ดีเลิศ (ระดับ 4)';
  if (ratio >= 0.7) return 'ดี (ระดับ 3)';
  if (ratio >= 0.6) return 'ปานกลาง (ระดับ 2)';
  return 'กำลังพัฒนา (ระดับ 1)';
}

function canManagePlanning(user: EnrichedUser): boolean {
  if (
    user.role_code === 'SUPER_ADMIN' ||
    user.role_code === 'DEPUTY_ADMIN' ||
    user.role_code === 'DEPARTMENT_ADMIN'
  ) {
    return true;
  }
  if (user.department_id === 'dept-plan') return true;
  if (/แผนงาน|งบประมาณ|ประกันคุณภาพ|วางแผน|โครงการ/i.test(user.position_title || '')) {
    return true;
  }
  return false;
}

function getSeedStrategicPlans(): StrategicPlanItem[] {
  const now = new Date().toISOString();
  return [
    // (1) แผนพัฒนาการศึกษา 5 ปี (พ.ศ. 2566–2570)
    {
      id: 'pln-5y-01',
      plan_code: 'STR-5Y-01',
      plan_type: 'FIVE_YEAR',
      period_label: 'พ.ศ. 2566–2570',
      strategic_pillar: 'ยุทธศาสตร์ที่ 1: ยกระดับสมรรถนะกำลังคนอาชีวศึกษา EEC',
      title: 'แผนพัฒนาศูนย์ความเป็นเลิศด้านยานยนต์ไฟฟ้า (EV) และระบบอัตโนมัติหุ่นยนต์',
      responsible_dept: 'กลุ่มงานวิชาการ',
      kpi_target: 'ผู้สำเร็จการศึกษาผ่านมาตรฐานสมรรถนะ EEC ≥ 90% ภายในปี 2570',
      allocated_budget: 18500000,
      disbursed_budget: 14250000,
      progress_percent: 78,
      status: 'ON_TRACK',
      updated_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },
    {
      id: 'pln-5y-02',
      plan_code: 'STR-5Y-02',
      plan_type: 'FIVE_YEAR',
      period_label: 'พ.ศ. 2566–2570',
      strategic_pillar: 'ยุทธศาสตร์ที่ 2: พัฒนาโครงสร้างพื้นฐานและดิจิทัลสถานศึกษา',
      title: 'แผนพัฒนา Smart Campus ระบบบริหารจัดการดิจิทัลและห้องปฏิบัติการ 10 สาขาวิชา',
      responsible_dept: 'กลุ่มงานบริหารทรัพยากร',
      kpi_target: 'ห้องปฏิบัติการผ่านมาตรฐาน 100% และบริการดิจิทัลครบ 5 กลุ่มงาน',
      allocated_budget: 14200000,
      disbursed_budget: 11800000,
      progress_percent: 84,
      status: 'ON_TRACK',
      updated_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },
    {
      id: 'pln-5y-03',
      plan_code: 'STR-5Y-03',
      plan_type: 'FIVE_YEAR',
      period_label: 'พ.ศ. 2566–2570',
      strategic_pillar: 'ยุทธศาสตร์ที่ 3: เครือข่ายทวิภาคีและความร่วมมือนานาชาติ',
      title: 'แผนขยายความร่วมมือสถานประกอบการนิคมอุตสาหกรรมระยองและระบบทวิภาคีคุณภาพสูง',
      responsible_dept: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
      kpi_target: 'สัดส่วนผู้เรียนระบบทวิภาคี ≥ 65% และอัตราการมีงานทำ ≥ 95%',
      allocated_budget: 6800000,
      disbursed_budget: 5120000,
      progress_percent: 75,
      status: 'ON_TRACK',
      updated_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },
    {
      id: 'pln-5y-04',
      plan_code: 'STR-5Y-04',
      plan_type: 'FIVE_YEAR',
      period_label: 'พ.ศ. 2566–2570',
      strategic_pillar: 'ยุทธศาสตร์ที่ 4: พัฒนาคุณธรรม สุขภาวะ และความปลอดภัยผู้เรียน',
      title: 'แผนพัฒนาสภาพแวดล้อมปลอดภัย ระบบดูแลช่วยเหลือนักเรียน และกิจกรรม อวท.',
      responsible_dept: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      kpi_target: 'อัตราออกกลางคัน < 2% และความพึงพอใจผู้ปกครอง ≥ 92%',
      allocated_budget: 5400000,
      disbursed_budget: 4680000,
      progress_percent: 87,
      status: 'COMPLETED',
      updated_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },

    // (2) แผนปฏิบัติการประจำปีการศึกษา (ปีการศึกษา 2569)
    {
      id: 'pln-ac-01',
      plan_code: 'ACT-EDU-69-01',
      plan_type: 'ACADEMIC_YEAR',
      period_label: 'ปีการศึกษา 2569',
      strategic_pillar: 'พันธกิจที่ 1: จัดการเรียนการสอนฐานสมรรถนะ',
      title: 'แผนพัฒนาหลักสูตรฐานสมรรถนะและสื่อการสอนดิจิทัล ครบ 10 สาขาวิชา',
      responsible_dept: 'กลุ่มงานวิชาการ',
      kpi_target: 'รายวิชาปรับปรุงหลักสูตรและแผนการสอนครบ 100%',
      allocated_budget: 2450000,
      disbursed_budget: 1890000,
      progress_percent: 80,
      status: 'ON_TRACK',
      updated_by: 'กลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },
    {
      id: 'pln-ac-02',
      plan_code: 'ACT-EDU-69-02',
      plan_type: 'ACADEMIC_YEAR',
      period_label: 'ปีการศึกษา 2569',
      strategic_pillar: 'พันธกิจที่ 2: พัฒนาผู้เรียนและทักษะวิชาชีพ',
      title: 'แผนส่งเสริมการแข่งขันทักษะวิชาชีพ สิ่งประดิษฐ์คนรุ่นใหม่ และกิจกรรม อวท.',
      responsible_dept: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      kpi_target: 'ส่งผลงานเข้าแข่งขันระดับภาค/ชาติ ≥ 15 ผลงาน และได้รับรางวัล ≥ 80%',
      allocated_budget: 1800000,
      disbursed_budget: 1320000,
      progress_percent: 72,
      status: 'ON_TRACK',
      updated_by: 'กลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },
    {
      id: 'pln-ac-03',
      plan_code: 'ACT-EDU-69-03',
      plan_type: 'ACADEMIC_YEAR',
      period_label: 'ปีการศึกษา 2569',
      strategic_pillar: 'พันธกิจที่ 3: การประกันคุณภาพและวิจัยนวัตกรรม',
      title: 'แผนยกระดับผลการประเมินคุณภาพภายใน (IQA) และเตรียมรับการประเมินภายนอก สมศ.',
      responsible_dept: 'กลุ่มงานแผนและงบประมาณ',
      kpi_target: 'ผลการประเมินคุณภาพทุกมาตรฐานอยู่ในระดับดีเลิศถึงยอดเยี่ยม',
      allocated_budget: 950000,
      disbursed_budget: 780000,
      progress_percent: 86,
      status: 'ON_TRACK',
      updated_by: 'กลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },

    // (3) แผนปฏิบัติการประจำปีงบประมาณ (ปีงบประมาณ พ.ศ. 2569)
    {
      id: 'pln-fy-01',
      plan_code: 'ACT-BUD-69-01',
      plan_type: 'FISCAL_YEAR',
      period_label: 'ปีงบประมาณ 2569',
      strategic_pillar: 'หมวดงบลงทุน: ครุภัณฑ์การศึกษาและโรงฝึกงาน',
      title: 'จัดซื้อชุดฝึกปฏิบัติการยานยนต์ไฟฟ้า (EV) และเครื่องกลึง CNC ความละเอียดสูง',
      responsible_dept: 'กลุ่มงานบริหารทรัพยากร',
      kpi_target: 'จัดซื้อและตรวจรับครุภัณฑ์ครบตามแผนภายในไตรมาส 3',
      allocated_budget: 8900000,
      disbursed_budget: 6450000,
      progress_percent: 74,
      status: 'ON_TRACK',
      updated_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },
    {
      id: 'pln-fy-02',
      plan_code: 'ACT-BUD-69-02',
      plan_type: 'FISCAL_YEAR',
      period_label: 'ปีงบประมาณ 2569',
      strategic_pillar: 'หมวดงบดำเนินงาน: ค่าวัสดุฝึกและสาธารณูปโภค',
      title: 'การจัดสรรวัสดุฝึกปฏิบัติการรายหัวทั้ง 10 สาขาวิชา และบำรุงรักษาอาคารสถานที่',
      responsible_dept: 'กลุ่มงานบริหารทรัพยากร',
      kpi_target: 'เบิกจ่ายงบดำเนินงานตามเป้าหมาย ≥ 92% ภายในสิ้นปีงบประมาณ',
      allocated_budget: 6200000,
      disbursed_budget: 5180000,
      progress_percent: 84,
      status: 'ON_TRACK',
      updated_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
      updated_at: now
    },
    {
      id: 'pln-fy-03',
      plan_code: 'ACT-BUD-69-03',
      plan_type: 'FISCAL_YEAR',
      period_label: 'ปีงบประมาณ 2569',
      strategic_pillar: 'หมวดงบอุดหนุน อบจ.ระยอง: พัฒนาบุคลากรและทวิภาคี',
      title: 'งบอุดหนุนพัฒนาศักยภาพครูวิชาชีพ ศูนย์ซ่อมสร้างชุมชน (Fix It) และนิเทศทวิภาคี',
      responsible_dept: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
      kpi_target: 'ครูและบุคลากรได้รับการพัฒนาสมรรถนะ ≥ 95% และบริการชุมชน 6 แห่ง',
      allocated_budget: 3400000,
      disbursed_budget: 2150000,
      progress_percent: 64,
      status: 'AT_RISK',
      updated_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
      updated_at: now
    }
  ];
}

function getSeedProjects(): CollegeProjectItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'prj-seed-01',
      project_code: 'PRJ-69-001',
      title: 'โครงการพัฒนาสมรรถนะผู้เรียนด้านเทคนิคยานยนต์ไฟฟ้า (EV) และระบบอัตโนมัติสู่ EEC',
      strategic_alignment: 'ยุทธศาสตร์ที่ 1: ยกระดับสมรรถนะกำลังคนอาชีวศึกษา EEC',
      fiscal_year: '2569',
      department_name: 'กลุ่มงานวิชาการ',
      project_owner: 'นายสุรศักดิ์ พิมพ์ทอง',
      owner_id: 'usr-tch-01',
      start_date: '2025-10-15',
      end_date: '2026-08-31',
      allocated_budget: 1450000,
      spent_budget: 1120000,
      objective: 'เพื่อพัฒนาทักษะปฏิบัติการซ่อมบำรุงและวิเคราะห์ระบบยานยนต์ไฟฟ้าให้กับนักศึกษา ปวช. และ ปวส. จำนวน 240 คน',
      kpi_target: 'นักศึกษาผ่านการทดสอบมาตรฐานฝีมือแรงงานด้าน EV ไม่น้อยกว่าร้อยละ 85',
      target_group: 'นักศึกษาแผนกวิชาช่างยนต์, เทคนิคยานยนต์ไฟฟ้า และเมคคาทรอนิกส์ จำนวน 240 คน',
      status: 'IN_PROGRESS',
      q1_percent: 100,
      q2_percent: 100,
      q3_percent: 80,
      q4_percent: 25,
      q1_note: 'อนุมัติแผนจัดซื้อชุดฝึกและประสานวิทยากรจากสถานประกอบการ EV',
      q2_note: 'จัดอบรมเชิงปฏิบัติการรุ่นที่ 1–2 เรียบร้อย (140 คน)',
      q3_note: 'อยู่ระหว่างจัดอบรมรุ่นที่ 3 และเตรียมทดสอบมาตรฐานสมรรถนะ',
      q4_note: 'เตรียมสรุปรายงานประเมินผลและส่งมอบชุดสื่อการสอน',
      kpi_achieved_summary: null,
      outcome_summary: null,
      obstacles_note: null,
      recommendations: null,
      reported_at: null,
      approved_by: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      approved_at: now,
      created_at: now,
      updated_at: now
    },
    {
      id: 'prj-seed-02',
      project_code: 'PRJ-69-002',
      title: 'โครงการศูนย์ซ่อมสร้างเพื่อชุมชน (Fix It Center) อาชีวะอาสาจังหวัดระยอง',
      strategic_alignment: 'ยุทธศาสตร์ที่ 3: เครือข่ายทวิภาคีและความร่วมมือนานาชาติ',
      fiscal_year: '2569',
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      project_owner: 'นางวิไลลักษณ์ สุขเจริญ',
      owner_id: 'usr-std-01',
      start_date: '2025-11-01',
      end_date: '2026-05-30',
      allocated_budget: 480000,
      spent_budget: 452000,
      objective: 'ให้บริการซ่อมบำรุงเครื่องใช้ไฟฟ้า เครื่องจักรกลเกษตร และรถจักรยานยนต์แก่ประชาชนในพื้นที่จังหวัดระยอง',
      kpi_target: 'ประชาชนได้รับบริการไม่น้อยกว่า 500 ราย และมีความพึงพอใจร้อยละ 90 ขึ้นไป',
      target_group: 'ประชาชนในเขตเทศบาลและชุมชนรอบวิทยาลัยฯ 6 ตำบล',
      status: 'REPORTED',
      q1_percent: 100,
      q2_percent: 100,
      q3_percent: 100,
      q4_percent: 100,
      q1_note: 'สำรวจพื้นที่และจัดตั้งศูนย์บริการร่วมกับ อปท.',
      q2_note: 'ออกหน่วยให้บริการ 4 ครั้ง มีผู้รับบริการ 360 ราย',
      q3_note: 'ออกหน่วยครบ 6 ครั้ง รวมผู้รับบริการทั้งสิ้น 618 ราย',
      q4_note: 'ส่งรายงานสรุปผลการดำเนินงานและคืนงบประมาณคงเหลือ 28,000 บาท',
      kpi_achieved_summary: 'บรรลุเป้าหมายเกินกว่าที่กำหนด: ให้บริการประชาชนรวม 618 ราย (123.6% ของเป้า) ความพึงพอใจเฉลี่ย 94.8%',
      outcome_summary: 'นักศึกษาได้ฝึกประสบการณ์วิชาชีพจากสถานการณ์จริง ลดภาระค่าใช้จ่ายให้ชุมชนกว่า 320,000 บาท',
      obstacles_note: 'อะไหล่เครื่องจักรกลเกษตรบางรุ่นต้องสั่งจองล่วงหน้า',
      recommendations: 'ควรสำรองชุดอะไหล่พื้นฐานและขยายความร่วมมือกับ อบจ.ระยอง ในปีงบประมาณถัดไป',
      reported_at: now,
      approved_by: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      approved_at: now,
      created_at: now,
      updated_at: now
    },
    {
      id: 'prj-seed-03',
      project_code: 'PRJ-69-003',
      title: 'โครงการยกระดับระบบฐานข้อมูลประกันคุณภาพการศึกษาและห้องสมุดดิจิทัล (Smart Library)',
      strategic_alignment: 'ยุทธศาสตร์ที่ 2: พัฒนาโครงสร้างพื้นฐานและดิจิทัลสถานศึกษา',
      fiscal_year: '2569',
      department_name: 'กลุ่มงานแผนและงบประมาณ',
      project_owner: 'นางสาวณัฐธิดา พูลทรัพย์',
      owner_id: 'usr-plan-01',
      start_date: '2026-01-15',
      end_date: '2026-09-15',
      allocated_budget: 650000,
      spent_budget: 180000,
      objective: 'เพื่อจัดทำคลังข้อมูลหลักฐาน IQA/EQA ดิจิทัลและขยายทรัพยากรการเรียนรู้ห้องสมุดออนไลน์ให้ทันสมัย',
      kpi_target: 'รวบรวมหลักฐานประกันคุณภาพครบทุกตัวบ่งชี้ 100% และมียอดใช้งานห้องสมุดดิจิทัลเพิ่มขึ้น 40%',
      target_group: 'ผู้บริหาร ครู บุคลากร และนักเรียนนักศึกษาทุกคน',
      status: 'PROPOSED',
      q1_percent: 40,
      q2_percent: 20,
      q3_percent: 0,
      q4_percent: 0,
      q1_note: 'ยกร่างข้อกำหนดระบบและเสนอขออนุมัติโครงการ',
      q2_note: 'รออนุมัติจัดสรรวงเงินดำเนินการระยะที่ 2',
      q3_note: '-',
      q4_note: '-',
      kpi_achieved_summary: null,
      outcome_summary: null,
      obstacles_note: null,
      recommendations: null,
      reported_at: null,
      approved_by: null,
      approved_at: null,
      created_at: now,
      updated_at: now
    }
  ];
}

function getSeedQaIndicators(): QaIndicatorItem[] {
  const now = new Date().toISOString();
  return [
    // ===== IQA: การประกันคุณภาพภายใน =====
    {
      id: 'qa-iqa-1-1',
      scope: 'IQA',
      academic_year: '2569',
      standard_no: 'มาตรฐานที่ 1',
      standard_title: 'คุณลักษณะของผู้สำเร็จการศึกษาอาชีวศึกษาที่พึงประสงค์',
      indicator_code: 'IQA-1.1',
      indicator_name: 'ด้านความรู้และทักษะวิชาชีพตามมาตรฐานคุณวุฒิอาชีวศึกษา (V-NET / มาตรฐานฝีมือแรงงาน)',
      target_metric: 'ผู้เรียนสอบผ่านมาตรฐานวิชาชีพ ≥ 85%',
      actual_metric: 'สอบผ่าน 91.4% (เพิ่มจากปีก่อน 4.2%)',
      max_score: 5,
      score: 4.65,
      quality_level: computeQualityLevel(4.65),
      responsible_dept: 'กลุ่มงานวิชาการ',
      evaluator_note: 'ผลสัมฤทธิ์ทางการเรียนและผลการทดสอบมาตรฐานวิชาชีพสูงกว่าค่าเป้าหมายทุกสาขาวิชา',
      evidences: [
        {
          id: 'ev-iqa-01',
          title: 'สรุปผลการทดสอบมาตรฐานวิชาชีพ ประจำปีการศึกษา 2569 (10 สาขาวิชา)',
          file_name: 'TRCT_Vocational_Test_Summary_2569.pdf',
          mime_type: 'application/pdf',
          size_bytes: 482000,
          data_url: null,
          external_url: null,
          uploaded_by: 'หัวหน้ากลุ่มงานวิชาการ',
          uploaded_at: now
        }
      ],
      updated_at: now
    },
    {
      id: 'qa-iqa-1-2',
      scope: 'IQA',
      academic_year: '2569',
      standard_no: 'มาตรฐานที่ 1',
      standard_title: 'คุณลักษณะของผู้สำเร็จการศึกษาอาชีวศึกษาที่พึงประสงค์',
      indicator_code: 'IQA-1.2',
      indicator_name: 'ด้านทักษะการประยุกต์ใช้ นวัตกรรม สิ่งประดิษฐ์ และคุณธรรมจริยธรรมวิชาชีพ',
      target_metric: 'ผลงานนวัตกรรม/สิ่งประดิษฐ์ ≥ 15 ชิ้น และคุณธรรมผ่านเกณฑ์ ≥ 95%',
      actual_metric: 'ส่งประกวด 19 ผลงาน (รางวัลระดับชาติ 4 รางวัล) คุณธรรม 97.2%',
      max_score: 5,
      score: 4.5,
      quality_level: computeQualityLevel(4.5),
      responsible_dept: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      evaluator_note: 'มีผลงานสิ่งประดิษฐ์ด้าน EV และระบบ IoT เกษตรอัจฉริยะได้รับรางวัลระดับภาคและระดับชาติ',
      evidences: [
        {
          id: 'ev-iqa-02',
          title: 'ทำเนียบผลงานสิ่งประดิษฐ์ของคนรุ่นใหม่และเกียรติบัตรรางวัล',
          file_name: 'TRCT_Innovation_Awards_2569.pdf',
          mime_type: 'application/pdf',
          size_bytes: 825000,
          data_url: null,
          external_url: null,
          uploaded_by: 'หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา',
          uploaded_at: now
        }
      ],
      updated_at: now
    },
    {
      id: 'qa-iqa-2-1',
      scope: 'IQA',
      academic_year: '2569',
      standard_no: 'มาตรฐานที่ 2',
      standard_title: 'การจัดการอาชีวศึกษา',
      indicator_code: 'IQA-2.1',
      indicator_name: 'การพัฒนาหลักสูตรฐานสมรรถนะและการจัดการเรียนการสอนระบบทวิภาคีร่วมกับสถานประกอบการ',
      target_metric: 'ปรับปรุงหลักสูตรร่วมกับสถานประกอบการ 100% ของสาขาวิชา',
      actual_metric: 'ครบทั้ง 10 สาขาวิชา มี MOU สถานประกอบการ 42 แห่ง',
      max_score: 5,
      score: 4.4,
      quality_level: computeQualityLevel(4.4),
      responsible_dept: 'กลุ่มงานวิชาการ',
      evaluator_note: 'ควรเพิ่มการติดตามนิเทศออนไลน์ร่วมกับครูฝึกในสถานประกอบการให้ครบทุกเดือน',
      evidences: [
        {
          id: 'ev-iqa-03',
          title: 'รายงานการประชุมพัฒนาหลักสูตรร่วมกับสถานประกอบการนิคมฯ ระยอง',
          file_name: 'MOU_Curriculum_Review_2569.pdf',
          mime_type: 'application/pdf',
          size_bytes: 610000,
          data_url: null,
          external_url: null,
          uploaded_by: 'กลุ่มงานวิชาการ',
          uploaded_at: now
        }
      ],
      updated_at: now
    },
    {
      id: 'qa-iqa-3-1',
      scope: 'IQA',
      academic_year: '2569',
      standard_no: 'มาตรฐานที่ 3',
      standard_title: 'การสร้างสังคมแห่งการเรียนรู้',
      indicator_code: 'IQA-3.1',
      indicator_name: 'ความร่วมมือในการสร้างสังคมแห่งการเรียนรู้ นวัตกรรม และศูนย์บริการวิชาชีพสู่ชุมชน',
      target_metric: 'โครงการบริการชุมชน ≥ 5 โครงการ ความพึงพอใจ ≥ 90%',
      actual_metric: 'จัดบริการ 6 โครงการ (Fix It Center) ความพึงพอใจ 94.8%',
      max_score: 5,
      score: 4.75,
      quality_level: computeQualityLevel(4.75),
      responsible_dept: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
      evaluator_note: 'โดดเด่นด้านการบูรณาการบริการวิชาชีพชุมชนกับรายวิชาปฏิบัติการ',
      evidences: [],
      updated_at: now
    },

    // ===== EQA: การประกันคุณภาพภายนอก (สมศ.) =====
    {
      id: 'qa-eqa-1-1',
      scope: 'EQA',
      academic_year: '2569',
      standard_no: 'ด้านที่ 1 (สมศ.)',
      standard_title: 'คุณภาพผู้เรียนอาชีวศึกษาและผลลัพธ์การเรียนรู้ (EQA รอบที่ 5)',
      indicator_code: 'EQA-01',
      indicator_name: 'อัตราการมีงานทำ ศึกษาต่อ หรือประกอบอาชีพอิสระของผู้สำเร็จการศึกษาภายใน 1 ปี',
      target_metric: 'ผู้สำเร็จการศึกษามีงานทำ/ศึกษาต่อ ≥ 90%',
      actual_metric: 'มีงานทำและศึกษาต่อ 95.6% (มีงานทำตรงสาขา 78.4%)',
      max_score: 5,
      score: 4.8,
      quality_level: computeQualityLevel(4.8),
      responsible_dept: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
      evaluator_note: 'ผลลัพธ์การมีงานทำของบัณฑิตอาชีวศึกษาในพื้นที่ EEC อยู่ในระดับยอดเยี่ยม',
      evidences: [
        {
          id: 'ev-eqa-01',
          title: 'รายงานผลสำรวจภาวะการมีงานทำผู้สำเร็จการศึกษา รุ่นปีการศึกษา 2568',
          file_name: 'EQA_Graduate_Employment_Survey.pdf',
          mime_type: 'application/pdf',
          size_bytes: 530000,
          data_url: null,
          external_url: null,
          uploaded_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
          uploaded_at: now
        }
      ],
      updated_at: now
    },
    {
      id: 'qa-eqa-2-1',
      scope: 'EQA',
      academic_year: '2569',
      standard_no: 'ด้านที่ 2 (สมศ.)',
      standard_title: 'กระบวนการบริหารและการจัดการสถานศึกษา (EQA รอบที่ 5)',
      indicator_code: 'EQA-02',
      indicator_name: 'ระบบสารสนเทศเพื่อการบริหาร (MIS) การบริหารงบประมาณโปร่งใส และการพัฒนาบุคลากร',
      target_metric: 'ใช้ระบบดิจิทัลบริหารงานครบทุกกลุ่มงาน และเบิกจ่ายงบ ≥ 90%',
      actual_metric: 'ใช้งาน TRCT E-Management ครบ 5 กลุ่มงาน ระบบรายงาน SAR ออนไลน์พร้อมตรวจ',
      max_score: 5,
      score: 4.55,
      quality_level: computeQualityLevel(4.55),
      responsible_dept: 'กลุ่มงานแผนและงบประมาณ',
      evaluator_note: 'มีระบบสารสนเทศบูรณาการเชื่อมโยงข้อมูล ศธ.02 พัสดุ และงบประมาณตรวจสอบย้อนกลับได้จริง',
      evidences: [
        {
          id: 'ev-eqa-02',
          title: 'รายงานการประเมินตนเองของสถานศึกษา (SAR) ฉบับส่ง สมศ.',
          file_name: 'TRCT_SAR_Report_EQA_Round5.pdf',
          mime_type: 'application/pdf',
          size_bytes: 1240000,
          data_url: null,
          external_url: null,
          uploaded_by: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
          uploaded_at: now
        }
      ],
      updated_at: now
    },
    {
      id: 'qa-eqa-3-1',
      scope: 'EQA',
      academic_year: '2569',
      standard_no: 'ด้านที่ 3 (สมศ.)',
      standard_title: 'กระบวนการจัดการเรียนการสอนที่เน้นผู้เรียนเป็นสำคัญ (EQA รอบที่ 5)',
      indicator_code: 'EQA-03',
      indicator_name: 'การจัดการเรียนรู้เชิงรุก (Active Learning) ความปลอดภัยโรงฝึกงาน และความพึงพอใจสถานประกอบการ',
      target_metric: 'ความพึงพอใจของสถานประกอบการ ≥ 4.20 / 5.00',
      actual_metric: 'คะแนนความพึงพอใจเฉลี่ยจากสถานประกอบการ 4.62 / 5.00',
      max_score: 5,
      score: 4.6,
      quality_level: computeQualityLevel(4.6),
      responsible_dept: 'กลุ่มงานวิชาการ',
      evaluator_note: 'สถานประกอบการชื่นชมความมีวินัยและทักษะปฏิบัติงานจริงของนักศึกษาทวิภาคี',
      evidences: [],
      updated_at: now
    }
  ];
}

export function createPlanningBudgetRouter(deps: PlanningBudgetRouterDeps) {
  const router = Router();

  const requireStaff = (req: Request, res: Response): EnrichedUser | null => {
    const caller = deps.getAuthUser(req);
    if (!caller) {
      res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งานระบบแผนงานและงบประมาณ' });
      return null;
    }
    if (
      caller.role_code === 'STUDENT' ||
      caller.role_code === 'PARENT' ||
      caller.login_mode === 'EXTERNAL_GUEST'
    ) {
      res.status(403).json({
        success: false,
        error: 'ระบบงานแผนงาน งบประมาณ โครงการ และประกันคุณภาพการศึกษาสงวนสิทธิ์สำหรับบุคลากร ครู และผู้บริหารวิทยาลัยฯ'
      });
      return null;
    }
    return caller;
  };

  const loadPlans = async (): Promise<StrategicPlanItem[]> => {
    const stored = await dbGetSetting<StrategicPlanItem[] | null>(KEY_STRATEGIC_PLANS, null).catch(() => null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = getSeedStrategicPlans();
    await dbSetSetting(KEY_STRATEGIC_PLANS, seeded).catch(() => {});
    return seeded;
  };

  const loadProjects = async (): Promise<CollegeProjectItem[]> => {
    const stored = await dbGetSetting<CollegeProjectItem[] | null>(KEY_COLLEGE_PROJECTS, null).catch(() => null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = getSeedProjects();
    await dbSetSetting(KEY_COLLEGE_PROJECTS, seeded).catch(() => {});
    return seeded;
  };

  const loadQaIndicators = async (): Promise<QaIndicatorItem[]> => {
    const stored = await dbGetSetting<QaIndicatorItem[] | null>(KEY_QA_INDICATORS, null).catch(() => null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = getSeedQaIndicators();
    await dbSetSetting(KEY_QA_INDICATORS, seeded).catch(() => {});
    return seeded;
  };

  // ==========================================================================
  // 1. STRATEGIC & BUDGET PLANS
  // ==========================================================================
  router.get('/planning-budget/plans', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const plans = await loadPlans();
      return res.json({
        success: true,
        data: {
          plans,
          can_manage: canManagePlanning(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลแผนยุทธศาสตร์และงบประมาณได้' });
    }
  });

  router.post('/planning-budget/plans', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!canManagePlanning(caller)) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์การเพิ่มรายการแผนยุทธศาสตร์และงบประมาณสงวนไว้สำหรับกลุ่มงานแผนงานและผู้บริหาร'
      });
    }
    try {
      const planType = String(req.body?.plan_type || 'FISCAL_YEAR') as PlanTabType;
      const periodLabel = String(req.body?.period_label || '').trim();
      const strategicPillar = String(req.body?.strategic_pillar || '').trim();
      const title = String(req.body?.title || '').trim();
      const responsibleDept = String(req.body?.responsible_dept || caller.department?.name_th || 'กลุ่มงานแผนและงบประมาณ').trim();
      const kpiTarget = String(req.body?.kpi_target || '').trim();
      const allocatedBudget = Math.max(0, Number(req.body?.allocated_budget || 0));
      const disbursedBudget = Math.max(0, Math.min(allocatedBudget, Number(req.body?.disbursed_budget || 0)));

      if (!['FIVE_YEAR', 'ACADEMIC_YEAR', 'FISCAL_YEAR'].includes(planType) || !title || !strategicPillar) {
        return res.status(400).json({ success: false, error: 'กรุณากรอกข้อมูลประเภทแผน ยุทธศาสตร์ และชื่อแผนงานให้ครบถ้วน' });
      }

      const plans = await loadPlans();
      const now = new Date().toISOString();
      const prefix = planType === 'FIVE_YEAR' ? 'STR-5Y' : planType === 'ACADEMIC_YEAR' ? 'ACT-EDU-69' : 'ACT-BUD-69';
      const countInType = plans.filter((p) => p.plan_type === planType).length + 1;
      const progress = allocatedBudget > 0 ? Math.round((disbursedBudget / allocatedBudget) * 100) : 0;

      const newPlan: StrategicPlanItem = {
        id: `pln-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        plan_code: `${prefix}-${String(countInType).padStart(2, '0')}`,
        plan_type: planType,
        period_label:
          periodLabel ||
          (planType === 'FIVE_YEAR'
            ? 'พ.ศ. 2566–2570'
            : planType === 'ACADEMIC_YEAR'
            ? 'ปีการศึกษา 2569'
            : 'ปีงบประมาณ 2569'),
        strategic_pillar: strategicPillar,
        title,
        responsible_dept: responsibleDept,
        kpi_target: kpiTarget || 'ดำเนินการแล้วเสร็จตามเป้าหมายที่กำหนด',
        allocated_budget: allocatedBudget,
        disbursed_budget: disbursedBudget,
        progress_percent: progress,
        status: progress >= 100 ? 'COMPLETED' : 'ON_TRACK',
        updated_by: caller.full_name,
        updated_at: now
      };

      await dbSetSetting(KEY_STRATEGIC_PLANS, [newPlan, ...plans]);

      await deps.addAuditLog({
        id: `log-pln-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'STRATEGIC_PLAN_CREATED',
        target_type: 'DATA_RECORD',
        target_id: newPlan.id,
        details: { plan_code: newPlan.plan_code, plan_type: planType, allocated_budget: allocatedBudget },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: `เพิ่มรายการแผน "${newPlan.title}" เรียบร้อยแล้ว (${newPlan.plan_code})`,
        data: newPlan
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกรายการแผนได้' });
    }
  });

  router.patch('/planning-budget/plans/:id/disbursement', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!canManagePlanning(caller)) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์การปรับปรุงยอดเบิกจ่ายงบประมาณสงวนไว้สำหรับกลุ่มงานแผนงานและผู้บริหาร'
      });
    }
    try {
      const planId = String(req.params.id || '').trim();
      const plans = await loadPlans();
      const idx = plans.findIndex((p) => p.id === planId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบรายการแผนยุทธศาสตร์/งบประมาณ' });

      const target = plans[idx];
      const nextDisbursed = Math.max(0, Number(req.body?.disbursed_budget ?? target.disbursed_budget));
      const nextProgress = Math.max(0, Math.min(100, Number(req.body?.progress_percent ?? target.progress_percent)));
      const nextStatus = (['ON_TRACK', 'AT_RISK', 'COMPLETED'].includes(String(req.body?.status))
        ? String(req.body?.status)
        : nextProgress >= 100
        ? 'COMPLETED'
        : 'ON_TRACK') as StrategicPlanItem['status'];

      const updated: StrategicPlanItem = {
        ...target,
        disbursed_budget: nextDisbursed,
        progress_percent: nextProgress,
        status: nextStatus,
        updated_by: caller.full_name,
        updated_at: new Date().toISOString()
      };

      const nextList = [...plans];
      nextList[idx] = updated;
      await dbSetSetting(KEY_STRATEGIC_PLANS, nextList);

      return res.json({
        success: true,
        message: `อัปเดตยอดเบิกจ่ายจริงของ "${target.plan_code}" เรียบร้อยแล้ว`,
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอัปเดตยอดเบิกจ่ายได้' });
    }
  });

  // ==========================================================================
  // 2. PROJECT MANAGEMENT (PROPOSAL / QUARTERLY TRACKING / FINAL REPORT)
  // ==========================================================================
  router.get('/planning-budget/projects', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const projects = await loadProjects();
      return res.json({
        success: true,
        data: {
          projects,
          can_approve: canManagePlanning(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลโครงการได้' });
    }
  });

  router.post('/planning-budget/projects', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const title = String(req.body?.title || '').trim();
      const strategicAlignment = String(req.body?.strategic_alignment || '').trim();
      const fiscalYear = String(req.body?.fiscal_year || '2569').trim();
      const departmentName = String(req.body?.department_name || caller.department?.name_th || 'กลุ่มงานวิชาการ').trim();
      const startDate = String(req.body?.start_date || '').trim();
      const endDate = String(req.body?.end_date || '').trim();
      const allocatedBudget = Math.max(0, Number(req.body?.allocated_budget || 0));
      const objective = String(req.body?.objective || '').trim();
      const kpiTarget = String(req.body?.kpi_target || '').trim();
      const targetGroup = String(req.body?.target_group || '').trim();

      if (!title || !objective || !kpiTarget || !startDate || !endDate) {
        return res.status(400).json({
          success: false,
          error: 'กรุณากรอกชื่อโครงการ วัตถุประสงค์ ตัวชี้วัด และระยะเวลาดำเนินการให้ครบถ้วน'
        });
      }

      const projects = await loadProjects();
      const now = new Date().toISOString();
      const newProject: CollegeProjectItem = {
        id: `prj-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        project_code: `PRJ-${fiscalYear.slice(-2)}-${String(projects.length + 1).padStart(3, '0')}`,
        title,
        strategic_alignment: strategicAlignment || 'ยุทธศาสตร์ที่ 1: ยกระดับสมรรถนะกำลังคนอาชีวศึกษา EEC',
        fiscal_year: fiscalYear,
        department_name: departmentName,
        project_owner: caller.full_name,
        owner_id: caller.id,
        start_date: startDate,
        end_date: endDate,
        allocated_budget: allocatedBudget,
        spent_budget: 0,
        objective,
        kpi_target: kpiTarget,
        target_group: targetGroup || 'นักเรียน นักศึกษา และบุคลากรวิทยาลัยฯ',
        status: 'PROPOSED',
        q1_percent: 0,
        q2_percent: 0,
        q3_percent: 0,
        q4_percent: 0,
        q1_note: 'รออนุมัติเริ่มดำเนินโครงการ',
        q2_note: '-',
        q3_note: '-',
        q4_note: '-',
        kpi_achieved_summary: null,
        outcome_summary: null,
        obstacles_note: null,
        recommendations: null,
        reported_at: null,
        approved_by: null,
        approved_at: null,
        created_at: now,
        updated_at: now
      };

      await dbSetSetting(KEY_COLLEGE_PROJECTS, [newProject, ...projects]);

      await deps.addAuditLog({
        id: `log-prj-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'PROJECT_PROPOSAL_SUBMITTED',
        target_type: 'DATA_RECORD',
        target_id: newProject.id,
        details: { project_code: newProject.project_code, title, allocated_budget: allocatedBudget },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: `เสนอขออนุมัติโครงการ "${newProject.title}" เรียบร้อยแล้ว (${newProject.project_code})`,
        data: newProject
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกคำขออนุมัติโครงการได้' });
    }
  });

  router.patch('/planning-budget/projects/:id/approve', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!canManagePlanning(caller)) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์การอนุมัติโครงการสงวนไว้สำหรับกลุ่มงานแผนงานและผู้บริหาร'
      });
    }
    try {
      const projectId = String(req.params.id || '').trim();
      const decision = String(req.body?.status || 'APPROVED').toUpperCase();
      if (!['APPROVED', 'IN_PROGRESS', 'REJECTED'].includes(decision)) {
        return res.status(400).json({ success: false, error: 'สถานะการอนุมัติไม่ถูกต้อง' });
      }

      const projects = await loadProjects();
      const idx = projects.findIndex((p) => p.id === projectId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบโครงการที่ต้องการอนุมัติ' });

      const now = new Date().toISOString();
      const updated: CollegeProjectItem = {
        ...projects[idx],
        status: decision === 'APPROVED' ? 'IN_PROGRESS' : (decision as ProjectApprovalStatus),
        approved_by: caller.full_name,
        approved_at: now,
        updated_at: now
      };

      const nextList = [...projects];
      nextList[idx] = updated;
      await dbSetSetting(KEY_COLLEGE_PROJECTS, nextList);

      await deps.addNotification({
        id: `ntf-prj-${Date.now()}`,
        recipient_user_id: projects[idx].owner_id,
        title: `ผลการพิจารณาโครงการ ${projects[idx].project_code}`,
        message: `"${projects[idx].title}" — ${decision === 'REJECTED' ? 'ไม่อนุมัติ/ส่งกลับแก้ไข' : 'อนุมัติให้ดำเนินการโครงการแล้ว'}`,
        type: 'SYSTEM_ALERT',
        link_url: '/project_management_plan',
        is_read: false,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: decision === 'REJECTED' ? 'บันทึกไม่อนุมัติโครงการแล้ว' : 'อนุมัติให้ดำเนินการโครงการเรียบร้อยแล้ว',
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอนุมัติโครงการได้' });
    }
  });

  router.patch('/planning-budget/projects/:id/quarters', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const projectId = String(req.params.id || '').trim();
      const projects = await loadProjects();
      const idx = projects.findIndex((p) => p.id === projectId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบโครงการที่ต้องการอัปเดต' });

      const target = projects[idx];
      if (!canManagePlanning(caller) && target.owner_id !== caller.id) {
        return res.status(403).json({ success: false, error: 'คุณไม่มีสิทธิ์แก้ไขความคืบหน้าของโครงการนี้' });
      }

      const clamp = (val: unknown, fallback: number) => {
        const n = Number(val);
        return Number.isNaN(n) ? fallback : Math.max(0, Math.min(100, Math.round(n)));
      };

      const updated: CollegeProjectItem = {
        ...target,
        q1_percent: clamp(req.body?.q1_percent, target.q1_percent),
        q2_percent: clamp(req.body?.q2_percent, target.q2_percent),
        q3_percent: clamp(req.body?.q3_percent, target.q3_percent),
        q4_percent: clamp(req.body?.q4_percent, target.q4_percent),
        q1_note: req.body?.q1_note !== undefined ? String(req.body.q1_note) : target.q1_note,
        q2_note: req.body?.q2_note !== undefined ? String(req.body.q2_note) : target.q2_note,
        q3_note: req.body?.q3_note !== undefined ? String(req.body.q3_note) : target.q3_note,
        q4_note: req.body?.q4_note !== undefined ? String(req.body.q4_note) : target.q4_note,
        spent_budget: Math.max(0, Number(req.body?.spent_budget ?? target.spent_budget)),
        updated_at: new Date().toISOString()
      };

      const nextList = [...projects];
      nextList[idx] = updated;
      await dbSetSetting(KEY_COLLEGE_PROJECTS, nextList);

      return res.json({
        success: true,
        message: `บันทึกความคืบหน้ารายไตรมาสของโครงการ ${target.project_code} เรียบร้อยแล้ว`,
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกความคืบหน้ารายไตรมาสได้' });
    }
  });

  router.patch('/planning-budget/projects/:id/report', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const projectId = String(req.params.id || '').trim();
      const projects = await loadProjects();
      const idx = projects.findIndex((p) => p.id === projectId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบโครงการที่ต้องการส่งรายงานผล' });

      const target = projects[idx];
      const kpiAchievedSummary = String(req.body?.kpi_achieved_summary || '').trim();
      const outcomeSummary = String(req.body?.outcome_summary || '').trim();
      const obstaclesNote = String(req.body?.obstacles_note || '').trim();
      const recommendations = String(req.body?.recommendations || '').trim();
      const finalSpent = Math.max(0, Number(req.body?.spent_budget ?? target.spent_budget));

      if (!kpiAchievedSummary || !outcomeSummary) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุสรุปผลสำเร็จตามตัวชี้วัดและผลลัพธ์การดำเนินงานโครงการ'
        });
      }

      const now = new Date().toISOString();
      const updated: CollegeProjectItem = {
        ...target,
        spent_budget: finalSpent,
        status: 'REPORTED',
        q4_percent: 100,
        kpi_achieved_summary: kpiAchievedSummary,
        outcome_summary: outcomeSummary,
        obstacles_note: obstaclesNote || 'ไม่มีปัญหาอุปสรรคร้ายแรง',
        recommendations: recommendations || 'ดำเนินการต่อเนื่องในปีงบประมาณถัดไป',
        reported_at: now,
        updated_at: now
      };

      const nextList = [...projects];
      nextList[idx] = updated;
      await dbSetSetting(KEY_COLLEGE_PROJECTS, nextList);

      return res.json({
        success: true,
        message: `ส่งรายงานผลการดำเนินงานโครงการ ${target.project_code} เรียบร้อยแล้ว`,
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถส่งรายงานผลการดำเนินงานได้' });
    }
  });

  // ==========================================================================
  // 3. QA DATA CENTER (IQA & EQA)
  // ==========================================================================
  router.get('/planning-budget/qa', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const indicators = await loadQaIndicators();
      return res.json({
        success: true,
        data: {
          indicators,
          can_score: canManagePlanning(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลประกันคุณภาพการศึกษาได้' });
    }
  });

  router.post('/planning-budget/qa/indicators', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!canManagePlanning(caller)) {
      return res.status(403).json({ success: false, error: 'สิทธิ์เพิ่มตัวบ่งชี้ประกันคุณภาพสงวนไว้สำหรับกลุ่มงานแผนงานและผู้บริหาร' });
    }
    try {
      const scope = String(req.body?.scope || 'IQA').toUpperCase() as QaScopeType;
      const standardNo = String(req.body?.standard_no || '').trim();
      const standardTitle = String(req.body?.standard_title || '').trim();
      const indicatorCode = String(req.body?.indicator_code || '').trim();
      const indicatorName = String(req.body?.indicator_name || '').trim();
      const targetMetric = String(req.body?.target_metric || '').trim();
      const actualMetric = String(req.body?.actual_metric || 'อยู่ระหว่างรวบรวมข้อมูล').trim();
      const responsibleDept = String(req.body?.responsible_dept || caller.department?.name_th || 'กลุ่มงานแผนและงบประมาณ').trim();
      const score = Math.max(0, Math.min(5, Number(req.body?.score || 0)));

      if (!['IQA', 'EQA'].includes(scope) || !standardNo || !indicatorCode || !indicatorName) {
        return res.status(400).json({ success: false, error: 'กรุณากรอกข้อมูลมาตรฐาน รหัสตัวบ่งชี้ และชื่อตัวบ่งชี้ให้ครบถ้วน' });
      }

      const indicators = await loadQaIndicators();
      const now = new Date().toISOString();
      const created: QaIndicatorItem = {
        id: `qa-${scope.toLowerCase()}-${Date.now()}`,
        scope,
        academic_year: String(req.body?.academic_year || '2569'),
        standard_no: standardNo,
        standard_title: standardTitle || standardNo,
        indicator_code: indicatorCode,
        indicator_name: indicatorName,
        target_metric: targetMetric || 'ผ่านเกณฑ์ระดับดีขึ้นไป',
        actual_metric: actualMetric,
        max_score: 5,
        score,
        quality_level: computeQualityLevel(score, 5),
        responsible_dept: responsibleDept,
        evaluator_note: null,
        evidences: [],
        updated_at: now
      };

      await dbSetSetting(KEY_QA_INDICATORS, [...indicators, created]);

      return res.json({
        success: true,
        message: `เพิ่มตัวบ่งชี้ ${created.indicator_code} (${scope}) เรียบร้อยแล้ว`,
        data: created
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถเพิ่มตัวบ่งชี้ได้' });
    }
  });

  router.post('/planning-budget/qa/indicators/:id/evidence', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const indicatorId = String(req.params.id || '').trim();
      const title = String(req.body?.title || '').trim();
      const fileName = String(req.body?.file_name || 'evidence_document').trim().slice(0, 160);
      const mimeType = String(req.body?.mime_type || 'application/octet-stream').trim();
      const sizeBytes = Math.max(0, Number(req.body?.size_bytes || 0));
      const dataUrl = typeof req.body?.data_url === 'string' ? req.body.data_url.slice(0, 3_000_000) : null;
      const externalUrl = typeof req.body?.external_url === 'string' && req.body.external_url.trim()
        ? req.body.external_url.trim()
        : null;

      if (!title || (!dataUrl && !externalUrl)) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุชื่อเอกสารหลักฐาน และอัปโหลดไฟล์หรือระบุลิงก์อ้างอิง'
        });
      }

      const indicators = await loadQaIndicators();
      const idx = indicators.findIndex((item) => item.id === indicatorId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบตัวบ่งชี้ประกันคุณภาพที่เลือก' });

      const now = new Date().toISOString();
      const newEvidence: QaEvidenceFile = {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title,
        file_name: fileName,
        mime_type: mimeType,
        size_bytes: sizeBytes,
        data_url: dataUrl,
        external_url: externalUrl,
        uploaded_by: caller.full_name,
        uploaded_at: now
      };

      const nextList = [...indicators];
      nextList[idx] = {
        ...indicators[idx],
        evidences: [newEvidence, ...indicators[idx].evidences],
        updated_at: now
      };
      await dbSetSetting(KEY_QA_INDICATORS, nextList);

      return res.json({
        success: true,
        message: `อัปโหลดหลักฐานประกอบตัวบ่งชี้ ${indicators[idx].indicator_code} เรียบร้อยแล้ว`,
        data: nextList[idx]
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอัปโหลดหลักฐานได้' });
    }
  });

  router.delete('/planning-budget/qa/indicators/:id/evidence/:evId', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const indicatorId = String(req.params.id || '').trim();
      const evId = String(req.params.evId || '').trim();
      const indicators = await loadQaIndicators();
      const idx = indicators.findIndex((item) => item.id === indicatorId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบตัวบ่งชี้' });

      const nextList = [...indicators];
      nextList[idx] = {
        ...indicators[idx],
        evidences: indicators[idx].evidences.filter((e) => e.id !== evId),
        updated_at: new Date().toISOString()
      };
      await dbSetSetting(KEY_QA_INDICATORS, nextList);

      return res.json({ success: true, message: 'ลบไฟล์หลักฐานเรียบร้อยแล้ว', data: nextList[idx] });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถลบไฟล์หลักฐานได้' });
    }
  });

  router.patch('/planning-budget/qa/indicators/:id/score', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!canManagePlanning(caller)) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์บันทึกผลคะแนนประเมิน QA สงวนไว้สำหรับกลุ่มงานแผนงานและผู้บริหาร'
      });
    }
    try {
      const indicatorId = String(req.params.id || '').trim();
      const indicators = await loadQaIndicators();
      const idx = indicators.findIndex((item) => item.id === indicatorId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบตัวบ่งชี้ที่ต้องการบันทึกคะแนน' });

      const target = indicators[idx];
      const nextScore = Math.max(0, Math.min(target.max_score, Number(req.body?.score ?? target.score)));
      const actualMetric = req.body?.actual_metric !== undefined ? String(req.body.actual_metric).trim() : target.actual_metric;
      const evaluatorNote = req.body?.evaluator_note !== undefined ? String(req.body.evaluator_note).trim() : target.evaluator_note;

      const updated: QaIndicatorItem = {
        ...target,
        score: Number(nextScore.toFixed(2)),
        quality_level: computeQualityLevel(nextScore, target.max_score),
        actual_metric: actualMetric || target.actual_metric,
        evaluator_note: evaluatorNote,
        updated_at: new Date().toISOString()
      };

      const nextList = [...indicators];
      nextList[idx] = updated;
      await dbSetSetting(KEY_QA_INDICATORS, nextList);

      return res.json({
        success: true,
        message: `บันทึกผลคะแนนประเมินตัวบ่งชี้ ${target.indicator_code} (${updated.score.toFixed(2)} / ${target.max_score}) เรียบร้อยแล้ว`,
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกผลคะแนนประเมินได้' });
    }
  });

  return router;
}
