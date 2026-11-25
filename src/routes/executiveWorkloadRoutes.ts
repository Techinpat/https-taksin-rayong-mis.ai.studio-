/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: ระบบวิเคราะห์ภาระงานและมอบหมายงานผู้บริหาร (Executive Workload & Task Assignment)
 * สงวนสิทธิ์เฉพาะ ผู้อำนวยการ (Director / SUPER_ADMIN) และ แอดมิน (SUPER_ADMIN / DEPUTY_ADMIN)
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  dbListUsers,
  type EnrichedUser,
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface ExecutiveWorkloadRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

export type StaffClassificationType =
  | 'ข้าราชการครู'
  | 'ข้าราชการ อบจ.'
  | 'พนักงานจ้างตามภารกิจ'
  | 'พนักงานจ้างเหมาบริการ';

export type PositionCriterionKey =
  | 'HEAD_GROUP'
  | 'HEAD_SECTION'
  | 'TEACHER'
  | 'SUPPORT_STAFF'
  | 'CONTRACT_STAFF';

export type WorkloadStatusType = 'READY_FOR_TASK' | 'OPTIMAL' | 'OVERLOADED';

export interface PositionTeachingCriterion {
  key: PositionCriterionKey;
  label_th: string;
  min_teaching_hours: number;
  max_teaching_hours: number;
  default_special_hours: number;
  standard_weekly_capacity: number;
  description: string;
}

export interface SpecialDutyItem {
  id: string;
  title: string;
  category: 'หัวหน้ากลุ่มงาน' | 'หัวหน้างาน' | 'เจ้าหน้าที่งาน' | 'คำสั่งพิเศษ';
  hours_equivalent: number;
  order_ref?: string;
}

export interface BaseStaffWorkloadProfile {
  id: string;
  user_id?: string;
  teacher_id?: string;
  full_name: string;
  classification: StaffClassificationType;
  position_title: string;
  position_criterion_key: PositionCriterionKey;
  department_name: string;
  base_teaching_hours: number;
  special_duties: SpecialDutyItem[];
  base_project_count: number;
  updated_at: string;
}

export interface ExecutiveTaskAssignment {
  id: string;
  order_no: string;
  staff_id: string;
  staff_name: string;
  classification: StaffClassificationType;
  department_name: string;
  task_title: string;
  task_type: 'งานโครงการ' | 'หัวหน้างาน/ผู้ช่วยงาน' | 'คำสั่งพิเศษ' | 'งานสอนเสริม/แผนกวิชา';
  workload_hours_weight: number;
  due_date: string;
  priority: 'ปกติ' | 'เร่งด่วน';
  instruction_note: string;
  assigned_by_name: string;
  status: 'มอบหมายแล้ว' | 'กำลังดำเนินการ' | 'เสร็จสิ้น';
  created_at: string;
}

export interface ComputedStaffWorkloadRow extends BaseStaffWorkloadProfile {
  criterion_label: string;
  criterion_min_hours: number;
  criterion_max_hours: number;
  standard_weekly_capacity: number;
  timetable_synced_hours: number;
  actual_teaching_hours: number;
  special_duties_hours: number;
  live_project_count: number;
  project_hours: number;
  active_assigned_tasks: ExecutiveTaskAssignment[];
  assigned_task_hours: number;
  total_non_teaching_hours: number;
  total_effective_hours: number;
  utilization_percent: number;
  teaching_gap_hours: number;
  workload_status: WorkloadStatusType;
  recommendation_score: number;
  recommendation_reason: string;
}

export interface DepartmentBalanceSummary {
  department_name: string;
  staff_count: number;
  avg_teaching_hours: number;
  avg_non_teaching_hours: number;
  avg_total_hours: number;
  standard_capacity: number;
  ready_count: number;
  optimal_count: number;
  overloaded_count: number;
  balance_index_percent: number;
}

interface StoredWorkloadState {
  criteria: PositionTeachingCriterion[];
  staff_profiles: BaseStaffWorkloadProfile[];
  assignments: ExecutiveTaskAssignment[];
  updated_at: string;
  updated_by?: string;
}

const SETTING_KEY_WORKLOAD = 'trct_executive_workload_v1';
const SETTING_KEY_TIMETABLE = 'trct_academic_timetable_dual_checkin_sub_v1';
const SETTING_KEY_PROJECTS = 'trct_project_lifecycle_budget_v1';
const SETTING_KEY_DELEGATIONS = 'role_task_delegations_v1';

export const STAFF_CLASSIFICATIONS: StaffClassificationType[] = [
  'ข้าราชการครู',
  'ข้าราชการ อบจ.',
  'พนักงานจ้างตามภารกิจ',
  'พนักงานจ้างเหมาบริการ',
];

function isDirectorOrAdmin(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (user.role_code === 'SUPER_ADMIN' || user.role_code === 'DEPUTY_ADMIN') {
    return true;
  }
  return false;
}

function buildDefaultCriteria(): PositionTeachingCriterion[] {
  return [
    {
      key: 'HEAD_GROUP',
      label_th: 'หัวหน้ากลุ่มงาน',
      min_teaching_hours: 6,
      max_teaching_hours: 8,
      default_special_hours: 12,
      standard_weekly_capacity: 28,
      description: 'เกณฑ์ชั่วโมงสอน 6-8 ชม./สัปดาห์ ร่วมกับภาระงานบริหารและกำกับดูแลกลุ่มงาน',
    },
    {
      key: 'HEAD_SECTION',
      label_th: 'หัวหน้างาน / หัวหน้าแผนกวิชา',
      min_teaching_hours: 10,
      max_teaching_hours: 12,
      default_special_hours: 8,
      standard_weekly_capacity: 28,
      description: 'เกณฑ์ชั่วโมงสอน 10-12 ชม./สัปดาห์ ร่วมกับงานบริหารหัวหน้างาน/แผนกวิชา',
    },
    {
      key: 'TEACHER',
      label_th: 'ครูผู้สอนทั่วไป',
      min_teaching_hours: 18,
      max_teaching_hours: 20,
      default_special_hours: 4,
      standard_weekly_capacity: 28,
      description: 'เกณฑ์ชั่วโมงสอน 18-20 ชม./สัปดาห์ ตามมาตรฐานสายการสอนอาชีวศึกษา',
    },
    {
      key: 'SUPPORT_STAFF',
      label_th: 'เจ้าหน้าที่งาน / สายสนับสนุน อบจ.',
      min_teaching_hours: 0,
      max_teaching_hours: 4,
      default_special_hours: 16,
      standard_weekly_capacity: 28,
      description: 'เน้นปฏิบัติงานธุรการ พัสดุ การเงิน แผนงาน และสนับสนุนโครงการ (0-4 ชม.สอน/สัปดาห์)',
    },
    {
      key: 'CONTRACT_STAFF',
      label_th: 'พนักงานจ้างตามภารกิจ / จ้างเหมาบริการ',
      min_teaching_hours: 4,
      max_teaching_hours: 10,
      default_special_hours: 12,
      standard_weekly_capacity: 26,
      description: 'ปฏิบัติการช่วยสอน ห้องปฏิบัติการ งานบริการกลาง และคำสั่งพิเศษตามภารกิจ',
    },
  ];
}

function buildSeededWorkloadState(): StoredWorkloadState {
  const nowIso = new Date().toISOString();
  const staff_profiles: BaseStaffWorkloadProfile[] = [
    // 1. ข้าราชการครู (5 คน)
    {
      id: 'wl-stf-01',
      user_id: 'usr-004',
      teacher_id: 'tch-01',
      full_name: 'นายธีรภัทร ชลิตานนท์',
      classification: 'ข้าราชการครู',
      position_title: 'ครู ชำนาญการพิเศษ / หัวหน้ากลุ่มงานวิชาการ',
      position_criterion_key: 'HEAD_GROUP',
      department_name: 'กลุ่มงานวิชาการ',
      base_teaching_hours: 8,
      special_duties: [
        { id: 'sd-01a', title: 'หัวหน้ากลุ่มงานวิชาการ', category: 'หัวหน้ากลุ่มงาน', hours_equivalent: 12, order_ref: 'คำสั่ง อบจ.รย. 112/2569' },
        { id: 'sd-01b', title: 'กรรมการพัฒนาหลักสูตรทวิภาคี', category: 'คำสั่งพิเศษ', hours_equivalent: 4, order_ref: 'คำสั่ง วทอ.ตส. 041/2569' },
      ],
      base_project_count: 2,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-02',
      teacher_id: 'tch-02',
      full_name: 'นายสมชาย วัฒนากูล',
      classification: 'ข้าราชการครู',
      position_title: 'ครู ชำนาญการ / หัวหน้าแผนกวิชาช่างยนต์',
      position_criterion_key: 'HEAD_SECTION',
      department_name: 'กลุ่มงานวิชาการ',
      base_teaching_hours: 12,
      special_duties: [
        { id: 'sd-02a', title: 'หัวหน้าแผนกวิชาช่างยนต์', category: 'หัวหน้างาน', hours_equivalent: 8, order_ref: 'คำสั่ง วทอ.ตส. 018/2569' },
        { id: 'sd-02b', title: 'ผู้รับผิดชอบศูนย์ซ่อมสร้าง Fix It Center', category: 'คำสั่งพิเศษ', hours_equivalent: 5, order_ref: 'คำสั่ง วทอ.ตส. 088/2569' },
      ],
      base_project_count: 2,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-03',
      teacher_id: 'tch-03',
      full_name: 'นางสาวณัฐธิดา สุขเกษม',
      classification: 'ข้าราชการครู',
      position_title: 'ครู / ผู้สอนสาขาวิชาเทคโนโลยีสารสนเทศ',
      position_criterion_key: 'TEACHER',
      department_name: 'กลุ่มงานวิชาการ',
      base_teaching_hours: 14,
      special_duties: [
        { id: 'sd-03a', title: 'ครูที่ปรึกษา ปวส. 1/1 สาขาไอที', category: 'เจ้าหน้าที่งาน', hours_equivalent: 2 },
      ],
      base_project_count: 0,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-04',
      full_name: 'นายกิตติพงษ์ จันทร์เพ็ญ',
      classification: 'ข้าราชการครู',
      position_title: 'ครู คศ.1 / สาขาวิชาช่างไฟฟ้ากำลัง',
      position_criterion_key: 'TEACHER',
      department_name: 'กลุ่มงานวิชาการ',
      base_teaching_hours: 22,
      special_duties: [
        { id: 'sd-04a', title: 'หัวหน้างานอาชีวศึกษาระบบทวิภาคี', category: 'หัวหน้างาน', hours_equivalent: 6, order_ref: 'คำสั่ง วทอ.ตส. 025/2569' },
        { id: 'sd-04b', title: 'คณะกรรมการตรวจรับพัสดุครุภัณฑ์ห้องปฏิบัติการ', category: 'คำสั่งพิเศษ', hours_equivalent: 3 },
      ],
      base_project_count: 2,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-05',
      full_name: 'นางสาวพิมพ์ชนก วรโชติ',
      classification: 'ข้าราชการครู',
      position_title: 'ครูผู้ช่วย / สาขาวิชาการบัญชี',
      position_criterion_key: 'TEACHER',
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      base_teaching_hours: 15,
      special_duties: [
        { id: 'sd-05a', title: 'เจ้าหน้าที่งานกิจกรรมองค์การนักวิชาชีพ (อวท.)', category: 'เจ้าหน้าที่งาน', hours_equivalent: 3 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },

    // 2. ข้าราชการ อบจ. (4 คน)
    {
      id: 'wl-stf-06',
      user_id: 'usr-003',
      full_name: 'นางปราณี กิจวิมลเลิศ',
      classification: 'ข้าราชการ อบจ.',
      position_title: 'นักวิชาการศึกษา ชำนาญการพิเศษ / หัวหน้ากลุ่มงานแผนงานฯ',
      position_criterion_key: 'HEAD_GROUP',
      department_name: 'กลุ่มงานแผนงานและความร่วมมือ',
      base_teaching_hours: 6,
      special_duties: [
        { id: 'sd-06a', title: 'หัวหน้ากลุ่มงานแผนงานและความร่วมมือ', category: 'หัวหน้ากลุ่มงาน', hours_equivalent: 14, order_ref: 'คำสั่ง อบจ.รย. 114/2569' },
        { id: 'sd-06b', title: 'เลขานุการคณะกรรมการประกันคุณภาพภายใน (IQA)', category: 'คำสั่งพิเศษ', hours_equivalent: 4 },
      ],
      base_project_count: 2,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-07',
      full_name: 'นายชวลิต มณีโชติ',
      classification: 'ข้าราชการ อบจ.',
      position_title: 'นักวิชาการศึกษา ชำนาญการ / หัวหน้ากลุ่มงานพัฒนานักเรียนฯ',
      position_criterion_key: 'HEAD_GROUP',
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      base_teaching_hours: 7,
      special_duties: [
        { id: 'sd-07a', title: 'หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา', category: 'หัวหน้ากลุ่มงาน', hours_equivalent: 12 },
        { id: 'sd-07b', title: 'ผู้กำกับนักศึกษาวิชาทหารและงานปกครอง', category: 'คำสั่งพิเศษ', hours_equivalent: 4 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-08',
      full_name: 'นางสาวธัญญาภรณ์ อินทรสุวรรณ',
      classification: 'ข้าราชการ อบจ.',
      position_title: 'นักวิชาการพัสดุ ปฏิบัติการ',
      position_criterion_key: 'SUPPORT_STAFF',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      base_teaching_hours: 0,
      special_duties: [
        { id: 'sd-08a', title: 'หัวหน้างานพัสดุและจัดซื้อจัดจ้าง e-GP', category: 'หัวหน้างาน', hours_equivalent: 18, order_ref: 'คำสั่ง วทอ.ตส. 012/2569' },
        { id: 'sd-08b', title: 'กรรมการตรวจนับครุภัณฑ์ประจำปี', category: 'คำสั่งพิเศษ', hours_equivalent: 4 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-09',
      full_name: 'นายพชรพล ศรีสวัสดิ์',
      classification: 'ข้าราชการ อบจ.',
      position_title: 'นักวิเคราะห์นโยบายและแผน ปฏิบัติการ',
      position_criterion_key: 'SUPPORT_STAFF',
      department_name: 'กลุ่มงานแผนงานและความร่วมมือ',
      base_teaching_hours: 2,
      special_duties: [
        { id: 'sd-09a', title: 'เจ้าหน้าที่งานแผนงานและงบประมาณ', category: 'เจ้าหน้าที่งาน', hours_equivalent: 10 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },

    // 3. พนักงานจ้างตามภารกิจ (4 คน)
    {
      id: 'wl-stf-10',
      full_name: 'นายเอกชัย บุญประเสริฐ',
      classification: 'พนักงานจ้างตามภารกิจ',
      position_title: 'ผู้ช่วยครูฝึกวิชาชีพ (ช่างอิเล็กทรอนิกส์)',
      position_criterion_key: 'CONTRACT_STAFF',
      department_name: 'กลุ่มงานวิชาการ',
      base_teaching_hours: 6,
      special_duties: [
        { id: 'sd-10a', title: 'เจ้าหน้าที่ดูแลห้องปฏิบัติการเมคคาทรอนิกส์', category: 'เจ้าหน้าที่งาน', hours_equivalent: 6 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-11',
      full_name: 'นางสาวศิริกัญญา ทองคำ',
      classification: 'พนักงานจ้างตามภารกิจ',
      position_title: 'ผู้ช่วยนักวิชาการเงินและบัญชี',
      position_criterion_key: 'SUPPORT_STAFF',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      base_teaching_hours: 0,
      special_duties: [
        { id: 'sd-11a', title: 'เจ้าหน้าที่งานการเงินและรับ-จ่ายค่าลงทะเบียน', category: 'เจ้าหน้าที่งาน', hours_equivalent: 18 },
        { id: 'sd-11b', title: 'เจ้าหน้าที่ตรวจสอบเอกสารยืมเงินทดรองโครงการ', category: 'คำสั่งพิเศษ', hours_equivalent: 6 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-12',
      full_name: 'นายวรเมธ ภักดีวงศ์',
      classification: 'พนักงานจ้างตามภารกิจ',
      position_title: 'เจ้าหน้าที่เทคโนโลยีสารสนเทศ (IT Support)',
      position_criterion_key: 'CONTRACT_STAFF',
      department_name: 'กลุ่มงานแผนงานและความร่วมมือ',
      base_teaching_hours: 4,
      special_duties: [
        { id: 'sd-12a', title: 'ผู้ดูแลระบบเครือข่าย Smart-Gate & CCTV', category: 'เจ้าหน้าที่งาน', hours_equivalent: 8 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-13',
      full_name: 'นางสาวอรอนงค์ ใจดี',
      classification: 'พนักงานจ้างตามภารกิจ',
      position_title: 'เจ้าหน้าที่งานแนะแนวและทุนการศึกษา',
      position_criterion_key: 'SUPPORT_STAFF',
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      base_teaching_hours: 2,
      special_duties: [
        { id: 'sd-13a', title: 'เจ้าหน้าที่งานทุนการศึกษาและศิษย์เก่า', category: 'เจ้าหน้าที่งาน', hours_equivalent: 10 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },

    // 4. พนักงานจ้างเหมาบริการ (4 คน)
    {
      id: 'wl-stf-14',
      full_name: 'นายธนกฤต พานิชย์เจริญ',
      classification: 'พนักงานจ้างเหมาบริการ',
      position_title: 'พนักงานขับรถยนต์ส่วนกลางและดูแลอาคาร',
      position_criterion_key: 'CONTRACT_STAFF',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      base_teaching_hours: 0,
      special_duties: [
        { id: 'sd-14a', title: 'พนักงานขับรถยนต์ส่วนกลางประจำศูนย์', category: 'เจ้าหน้าที่งาน', hours_equivalent: 14 },
        { id: 'sd-14b', title: 'เวรรักษาการณ์อาคารวันหยุดราชการ', category: 'คำสั่งพิเศษ', hours_equivalent: 4 },
      ],
      base_project_count: 0,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-15',
      full_name: 'นางสาวกมลชนก แสงจันทร์',
      classification: 'พนักงานจ้างเหมาบริการ',
      position_title: 'เจ้าหน้าที่ธุรการและประชาสัมพันธ์',
      position_criterion_key: 'CONTRACT_STAFF',
      department_name: 'กลุ่มงานอำนวยการ',
      base_teaching_hours: 0,
      special_duties: [
        { id: 'sd-15a', title: 'เจ้าหน้าที่รับ-ส่งหนังสือ E-Saraban', category: 'เจ้าหน้าที่งาน', hours_equivalent: 12 },
      ],
      base_project_count: 0,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-16',
      full_name: 'นายอนุชา รักษาธรรม',
      classification: 'พนักงานจ้างเหมาบริการ',
      position_title: 'ผู้ช่วยช่างซ่อมบำรุงและโสตทัศนูปกรณ์',
      position_criterion_key: 'CONTRACT_STAFF',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      base_teaching_hours: 2,
      special_duties: [
        { id: 'sd-16a', title: 'เจ้าหน้าที่ซ่อมบำรุง Smart Maintenance', category: 'เจ้าหน้าที่งาน', hours_equivalent: 10 },
      ],
      base_project_count: 0,
      updated_at: nowIso,
    },
    {
      id: 'wl-stf-17',
      full_name: 'นางสาวปิยะดา นาคสวัสดิ์',
      classification: 'พนักงานจ้างเหมาบริการ',
      position_title: 'เจ้าหน้าที่ห้องสมุดและศูนย์การเรียนรู้',
      position_criterion_key: 'CONTRACT_STAFF',
      department_name: 'กลุ่มงานวิชาการ',
      base_teaching_hours: 2,
      special_duties: [
        { id: 'sd-17a', title: 'เจ้าหน้าที่บริการห้องสมุด TRCT Smart Library', category: 'เจ้าหน้าที่งาน', hours_equivalent: 16 },
        { id: 'sd-17b', title: 'ผู้ประสานงานค่ายภาษาอังกฤษและกิจกรรมห้องสมุด', category: 'คำสั่งพิเศษ', hours_equivalent: 4 },
      ],
      base_project_count: 1,
      updated_at: nowIso,
    },
  ];

  const assignments: ExecutiveTaskAssignment[] = [
    {
      id: 'asn-exec-01',
      order_no: 'มท.01/2569',
      staff_id: 'wl-stf-02',
      staff_name: 'นายสมชาย วัฒนากูล',
      classification: 'ข้าราชการครู',
      department_name: 'กลุ่มงานวิชาการ',
      task_title: 'จัดเตรียมสนามแข่งขันทักษะวิชาชีพช่างยนต์ระดับจังหวัด',
      task_type: 'งานโครงการ',
      workload_hours_weight: 3,
      due_date: '2026-12-15',
      priority: 'เร่งด่วน',
      instruction_note: 'ประสานงานกับฝ่ายอาคารสถานที่และรายงานความคืบหน้าทุกวันศุกร์',
      assigned_by_name: 'ผู้อำนวยการวิทยาลัยฯ',
      status: 'กำลังดำเนินการ',
      created_at: nowIso,
    },
    {
      id: 'asn-exec-02',
      order_no: 'มท.02/2569',
      staff_id: 'wl-stf-08',
      staff_name: 'นางสาวธัญญาภรณ์ อินทรสุวรรณ',
      classification: 'ข้าราชการ อบจ.',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      task_title: 'เร่งรัดจัดซื้อครุภัณฑ์ห้องปฏิบัติการคอมพิวเตอร์ไตรมาส 1',
      task_type: 'คำสั่งพิเศษ',
      workload_hours_weight: 4,
      due_date: '2026-12-05',
      priority: 'เร่งด่วน',
      instruction_note: 'ตรวจเช็กราคากลางและส่งรายงานผ่าน E-Saraban',
      assigned_by_name: 'ผู้อำนวยการวิทยาลัยฯ',
      status: 'กำลังดำเนินการ',
      created_at: nowIso,
    },
  ];

  return {
    criteria: buildDefaultCriteria(),
    staff_profiles,
    assignments,
    updated_at: nowIso,
    updated_by: 'System Seed',
  };
}

async function loadOrSeedWorkloadState(): Promise<StoredWorkloadState> {
  const saved = await dbGetSetting<StoredWorkloadState | null>(SETTING_KEY_WORKLOAD, null);
  if (
    saved &&
    Array.isArray(saved.criteria) &&
    saved.criteria.length > 0 &&
    Array.isArray(saved.staff_profiles) &&
    saved.staff_profiles.length > 0
  ) {
    return {
      criteria: saved.criteria,
      staff_profiles: saved.staff_profiles,
      assignments: Array.isArray(saved.assignments) ? saved.assignments : [],
      updated_at: saved.updated_at || new Date().toISOString(),
      updated_by: saved.updated_by,
    };
  }
  const seeded = buildSeededWorkloadState();
  await dbSetSetting(SETTING_KEY_WORKLOAD, seeded);
  return seeded;
}

function normalizeNameForMatch(name: string): string {
  return name
    .replace(/^(นาย|นางสาว|นาง|ดร\.|ผศ\.|ว่าที่\s*ร\.ต\.)\s*/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

async function computeFullWorkloadPayload(state: StoredWorkloadState) {
  const [timetableRaw, projectsRaw, usersList] = await Promise.all([
    dbGetSetting<{ slots?: Array<{ active_teacher_id?: string; active_teacher_name?: string; original_teacher_id?: string; original_teacher_name?: string }> } | null>(
      SETTING_KEY_TIMETABLE,
      null
    ),
    dbGetSetting<Array<{ id: string; title: string; responsible_person?: string; approval_status?: string }> | null>(
      SETTING_KEY_PROJECTS,
      null
    ),
    dbListUsers().catch(() => [] as EnrichedUser[]),
  ]);

  // Also ensure delegations key is touched safely if needed later
  void dbGetSetting(SETTING_KEY_DELEGATIONS, {});

  const slots = Array.isArray(timetableRaw?.slots) ? timetableRaw!.slots! : [];
  const projects = Array.isArray(projectsRaw) ? projectsRaw : [];

  const criteriaMap = new Map<PositionCriterionKey, PositionTeachingCriterion>();
  for (const c of state.criteria) {
    criteriaMap.set(c.key, c);
  }

  // Count teaching periods per teacher from timetable
  const slotHoursByTeacherId = new Map<string, number>();
  const slotHoursByName = new Map<string, number>();
  for (const slot of slots) {
    const tid = slot.active_teacher_id || slot.original_teacher_id;
    const tname = slot.active_teacher_name || slot.original_teacher_name;
    if (tid) {
      slotHoursByTeacherId.set(tid, (slotHoursByTeacherId.get(tid) || 0) + 1);
    }
    if (tname) {
      const norm = normalizeNameForMatch(tname);
      slotHoursByName.set(norm, (slotHoursByName.get(norm) || 0) + 1);
    }
  }

  // Count live projects per responsible person
  const projectCountByName = new Map<string, number>();
  for (const p of projects) {
    if (p.responsible_person) {
      const norm = normalizeNameForMatch(p.responsible_person);
      projectCountByName.set(norm, (projectCountByName.get(norm) || 0) + 1);
    }
  }

  // Compute workload for each staff profile
  const rows: ComputedStaffWorkloadRow[] = state.staff_profiles.map((profile) => {
    const criterion =
      criteriaMap.get(profile.position_criterion_key) ||
      criteriaMap.get('TEACHER') ||
      state.criteria[0];

    const normName = normalizeNameForMatch(profile.full_name);

    // Match user_id from users table if not already linked
    const matchedUser = usersList.find(
      (u) =>
        (profile.user_id && u.id === profile.user_id) ||
        normalizeNameForMatch(u.full_name) === normName
    );

    // Timetable hours if present; fallback/combine carefully so realistic weekly hours stay accurate
    const timetablePeriods =
      (profile.teacher_id ? slotHoursByTeacherId.get(profile.teacher_id) || 0 : 0) ||
      slotHoursByName.get(normName) ||
      0;

    // If timetable only holds sample day periods (< 5), use base_teaching_hours + any delta or max
    const actualTeachingHours =
      timetablePeriods >= 6
        ? timetablePeriods
        : Math.max(profile.base_teaching_hours, timetablePeriods);

    const specialDutiesHours = profile.special_duties.reduce(
      (acc, d) => acc + Math.max(0, Number(d.hours_equivalent) || 0),
      0
    );

    const liveProjFromRegistry = projectCountByName.get(normName) || 0;
    const liveProjectCount = Math.max(profile.base_project_count, liveProjFromRegistry);
    // Each active project adds ~2.5 equivalent hours/week
    const projectHours = Number((liveProjectCount * 2.5).toFixed(1));

    const activeAssignedTasks = state.assignments.filter(
      (a) => a.staff_id === profile.id && a.status !== 'เสร็จสิ้น'
    );
    const assignedTaskHours = activeAssignedTasks.reduce(
      (acc, a) => acc + Math.max(0, Number(a.workload_hours_weight) || 0),
      0
    );

    const totalNonTeachingHours = Number(
      (specialDutiesHours + projectHours + assignedTaskHours).toFixed(1)
    );
    const totalEffectiveHours = Number(
      (actualTeachingHours + totalNonTeachingHours).toFixed(1)
    );

    const capacity = Math.max(18, Number(criterion.standard_weekly_capacity) || 28);
    const utilizationPercent = Math.round((totalEffectiveHours / capacity) * 100);
    const teachingGapHours = Number(
      (criterion.min_teaching_hours - actualTeachingHours).toFixed(1)
    );

    // Determine status cleanly
    let workloadStatus: WorkloadStatusType = 'OPTIMAL';
    if (
      totalEffectiveHours > capacity + 1 ||
      actualTeachingHours > criterion.max_teaching_hours + 2
    ) {
      workloadStatus = 'OVERLOADED';
    } else if (
      utilizationPercent < 74 &&
      actualTeachingHours <= criterion.max_teaching_hours
    ) {
      workloadStatus = 'READY_FOR_TASK';
    } else {
      workloadStatus = 'OPTIMAL';
    }

    // Higher score = higher priority to receive additional tasks
    const availabilityRoom = Math.max(0, capacity - totalEffectiveHours);
    const recommendationScore = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          availabilityRoom * 4 +
            (teachingGapHours > 0 ? teachingGapHours * 5 : 0) +
            (liveProjectCount === 0 ? 14 : liveProjectCount === 1 ? 6 : 0)
        )
      )
    );

    let recommendationReason = '';
    if (workloadStatus === 'READY_FOR_TASK') {
      const parts: string[] = [];
      if (teachingGapHours > 0) {
        parts.push(`ชั่วโมงสอนต่ำกว่าเกณฑ์ขั้นต่ำ ${teachingGapHours} ชม.`);
      } else {
        parts.push(`ภาระงานรวมอยู่ที่ ${utilizationPercent}% ของเกณฑ์มาตรฐาน`);
      }
      if (liveProjectCount === 0) {
        parts.push('ยังไม่ถือครองโครงการหลัก');
      } else {
        parts.push(`ถือโครงการ ${liveProjectCount} โครงการ`);
      }
      recommendationReason = parts.join(' · ');
    } else if (workloadStatus === 'OVERLOADED') {
      recommendationReason = `ภาระงานรวมเกินเกณฑ์มาตรฐาน (${totalEffectiveHours}/${capacity} ชม./สัปดาห์) ควรพิจารณาเกลี่ยงาน`;
    } else {
      recommendationReason = `ภาระงานสมดุลตามเกณฑ์ตำแหน่ง (${utilizationPercent}% ของเกณฑ์มาตรฐาน)`;
    }

    return {
      ...profile,
      user_id: matchedUser?.id || profile.user_id,
      criterion_label: criterion.label_th,
      criterion_min_hours: criterion.min_teaching_hours,
      criterion_max_hours: criterion.max_teaching_hours,
      standard_weekly_capacity: capacity,
      timetable_synced_hours: timetablePeriods,
      actual_teaching_hours: actualTeachingHours,
      special_duties_hours: specialDutiesHours,
      live_project_count: liveProjectCount,
      project_hours: projectHours,
      active_assigned_tasks: activeAssignedTasks,
      assigned_task_hours: assignedTaskHours,
      total_non_teaching_hours: totalNonTeachingHours,
      total_effective_hours: totalEffectiveHours,
      utilization_percent: utilizationPercent,
      teaching_gap_hours: teachingGapHours,
      workload_status: workloadStatus,
      recommendation_score: recommendationScore,
      recommendation_reason: recommendationReason,
    };
  });

  // Sort by recommendation score descending (most ready for additional tasks first)
  rows.sort((a, b) => {
    const rankOrder: Record<WorkloadStatusType, number> = {
      READY_FOR_TASK: 0,
      OPTIMAL: 1,
      OVERLOADED: 2,
    };
    if (rankOrder[a.workload_status] !== rankOrder[b.workload_status]) {
      return rankOrder[a.workload_status] - rankOrder[b.workload_status];
    }
    return b.recommendation_score - a.recommendation_score;
  });

  // Compute Department Balance Summary
  const deptMap = new Map<string, ComputedStaffWorkloadRow[]>();
  for (const r of rows) {
    const list = deptMap.get(r.department_name) || [];
    list.push(r);
    deptMap.set(r.department_name, list);
  }

  const department_balance: DepartmentBalanceSummary[] = Array.from(deptMap.entries()).map(
    ([department_name, members]) => {
      const count = members.length || 1;
      const avgTeaching = Number(
        (members.reduce((s, m) => s + m.actual_teaching_hours, 0) / count).toFixed(1)
      );
      const avgNonTeaching = Number(
        (members.reduce((s, m) => s + m.total_non_teaching_hours, 0) / count).toFixed(1)
      );
      const avgTotal = Number(
        (members.reduce((s, m) => s + m.total_effective_hours, 0) / count).toFixed(1)
      );
      const avgCapacity = Number(
        (members.reduce((s, m) => s + m.standard_weekly_capacity, 0) / count).toFixed(1)
      );
      const readyCount = members.filter((m) => m.workload_status === 'READY_FOR_TASK').length;
      const optimalCount = members.filter((m) => m.workload_status === 'OPTIMAL').length;
      const overloadedCount = members.filter((m) => m.workload_status === 'OVERLOADED').length;

      return {
        department_name,
        staff_count: members.length,
        avg_teaching_hours: avgTeaching,
        avg_non_teaching_hours: avgNonTeaching,
        avg_total_hours: avgTotal,
        standard_capacity: avgCapacity,
        ready_count: readyCount,
        optimal_count: optimalCount,
        overloaded_count: overloadedCount,
        balance_index_percent: Math.round((avgTotal / Math.max(1, avgCapacity)) * 100),
      };
    }
  );

  // Summary counters
  const summary = {
    total_staff: rows.length,
    ready_count: rows.filter((r) => r.workload_status === 'READY_FOR_TASK').length,
    optimal_count: rows.filter((r) => r.workload_status === 'OPTIMAL').length,
    overloaded_count: rows.filter((r) => r.workload_status === 'OVERLOADED').length,
    avg_utilization_percent: rows.length
      ? Math.round(rows.reduce((s, r) => s + r.utilization_percent, 0) / rows.length)
      : 0,
    by_classification: STAFF_CLASSIFICATIONS.map((cls) => {
      const group = rows.filter((r) => r.classification === cls);
      return {
        classification: cls,
        count: group.length,
        ready_count: group.filter((g) => g.workload_status === 'READY_FOR_TASK').length,
        optimal_count: group.filter((g) => g.workload_status === 'OPTIMAL').length,
        overloaded_count: group.filter((g) => g.workload_status === 'OVERLOADED').length,
        avg_teaching_hours: group.length
          ? Number((group.reduce((s, g) => s + g.actual_teaching_hours, 0) / group.length).toFixed(1))
          : 0,
        avg_total_hours: group.length
          ? Number((group.reduce((s, g) => s + g.total_effective_hours, 0) / group.length).toFixed(1))
          : 0,
      };
    }),
  };

  return {
    criteria: state.criteria,
    staff_rows: rows,
    assignments: state.assignments,
    department_balance,
    summary,
    updated_at: state.updated_at,
  };
}

export function createExecutiveWorkloadRouter(deps: ExecutiveWorkloadRouterDeps): Router {
  const router = Router();

  // GET /api/executive-workload/state
  router.get('/executive-workload/state', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isDirectorOrAdmin(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สงวนสิทธิ์เฉพาะผู้อำนวยการ (Director) และแอดมิน (Admin) เท่านั้น',
        });
      }

      const state = await loadOrSeedWorkloadState();
      const payload = await computeFullWorkloadPayload(state);
      return res.json({ success: true, ...payload });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลวิเคราะห์ภาระงานได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // PUT /api/executive-workload/criteria (ตั้งค่าเกณฑ์ชั่วโมงสอนมาตรฐานแยกตามตำแหน่ง)
  router.put('/executive-workload/criteria', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isDirectorOrAdmin(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สงวนสิทธิ์เฉพาะผู้อำนวยการ (Director) และแอดมิน (Admin) เท่านั้น',
        });
      }

      const incoming = Array.isArray(req.body?.criteria) ? req.body.criteria : null;
      if (!incoming || incoming.length === 0) {
        return res.status(400).json({ success: false, error: 'ข้อมูลเกณฑ์ชั่วโมงสอนไม่ครบถ้วน' });
      }

      const state = await loadOrSeedWorkloadState();
      const sanitizedCriteria: PositionTeachingCriterion[] = state.criteria.map((existing) => {
        const match = incoming.find((c: Partial<PositionTeachingCriterion>) => c.key === existing.key);
        if (!match) return existing;
        const minH = Math.max(0, Math.min(40, Number(match.min_teaching_hours ?? existing.min_teaching_hours)));
        const maxH = Math.max(minH, Math.min(45, Number(match.max_teaching_hours ?? existing.max_teaching_hours)));
        const specH = Math.max(0, Math.min(35, Number(match.default_special_hours ?? existing.default_special_hours)));
        const capH = Math.max(16, Math.min(50, Number(match.standard_weekly_capacity ?? existing.standard_weekly_capacity)));
        return {
          ...existing,
          min_teaching_hours: minH,
          max_teaching_hours: maxH,
          default_special_hours: specH,
          standard_weekly_capacity: capH,
          description: String(match.description ?? existing.description).trim(),
        };
      });

      const nowIso = new Date().toISOString();
      const nextState: StoredWorkloadState = {
        ...state,
        criteria: sanitizedCriteria,
        updated_at: nowIso,
        updated_by: caller?.full_name || 'Director/Admin',
      };
      await dbSetSetting(SETTING_KEY_WORKLOAD, nextState);

      if (caller) {
        await deps.addAuditLog({
          id: `aud-wl-crit-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'UPDATE_WORKLOAD_CRITERIA',
          target_type: 'CONFIG_UPDATE',
          target_id: 'executive-workload-criteria',
          details: {
            module: 'EXECUTIVE_WORKLOAD',
            summary: 'อัปเดตเกณฑ์ชั่วโมงสอนมาตรฐานและภาระงานแยกตามตำแหน่ง',
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: String(req.headers['user-agent'] || 'TRCT-Platform'),
          severity: 'INFO',
          is_immutable: true,
          created_at: nowIso,
        });
      }

      const payload = await computeFullWorkloadPayload(nextState);
      return res.json({ success: true, ...payload });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกเกณฑ์ชั่วโมงสอนได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/executive-workload/assignments (+ มอบหมายงานเพิ่ม พร้อมแจ้งเตือน)
  router.post('/executive-workload/assignments', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isDirectorOrAdmin(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สงวนสิทธิ์เฉพาะผู้อำนวยการ (Director) และแอดมิน (Admin) เท่านั้น',
        });
      }

      const body = req.body || {};
      const staffId = String(body.staff_id || '').trim();
      const taskTitle = String(body.task_title || '').trim();
      const taskType = String(body.task_type || 'คำสั่งพิเศษ').trim() as ExecutiveTaskAssignment['task_type'];
      const hoursWeight = Math.max(1, Math.min(20, Number(body.workload_hours_weight || 3)));
      const dueDate = String(body.due_date || '').trim() || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
      const priority = body.priority === 'เร่งด่วน' ? 'เร่งด่วน' : 'ปกติ';
      const instructionNote = String(body.instruction_note || '').trim();

      if (!staffId || !taskTitle) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุบุคลากรและชื่องานที่ต้องการมอบหมาย',
        });
      }

      const state = await loadOrSeedWorkloadState();
      const targetStaff = state.staff_profiles.find((s) => s.id === staffId);
      if (!targetStaff) {
        return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลบุคลากรที่ระบุ' });
      }

      const nowIso = new Date().toISOString();
      const orderSeq = state.assignments.length + 1;
      const newAssignment: ExecutiveTaskAssignment = {
        id: `asn-exec-${Date.now()}`,
        order_no: `มท.${String(orderSeq).padStart(2, '0')}/2569`,
        staff_id: targetStaff.id,
        staff_name: targetStaff.full_name,
        classification: targetStaff.classification,
        department_name: targetStaff.department_name,
        task_title: taskTitle,
        task_type: ['งานโครงการ', 'หัวหน้างาน/ผู้ช่วยงาน', 'คำสั่งพิเศษ', 'งานสอนเสริม/แผนกวิชา'].includes(taskType)
          ? taskType
          : 'คำสั่งพิเศษ',
        workload_hours_weight: hoursWeight,
        due_date: dueDate,
        priority,
        instruction_note: instructionNote || 'ปฏิบัติหน้าที่ตามคำสั่งมอบหมายงานเพิ่มเติม',
        assigned_by_name: caller?.full_name || 'ผู้อำนวยการวิทยาลัยฯ',
        status: 'มอบหมายแล้ว',
        created_at: nowIso,
      };

      const nextState: StoredWorkloadState = {
        ...state,
        assignments: [newAssignment, ...state.assignments],
        updated_at: nowIso,
        updated_by: caller?.full_name || 'Director/Admin',
      };
      await dbSetSetting(SETTING_KEY_WORKLOAD, nextState);

      if (caller) {
        await deps.addAuditLog({
          id: `aud-wl-asn-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'ASSIGN_EXECUTIVE_WORKLOAD_TASK',
          target_type: 'DATA_RECORD',
          target_id: newAssignment.id,
          details: {
            module: 'EXECUTIVE_WORKLOAD',
            order_no: newAssignment.order_no,
            staff_name: targetStaff.full_name,
            task_title: taskTitle,
            hours_weight: hoursWeight,
            summary: `ออกคำสั่ง ${newAssignment.order_no} มอบหมาย "${taskTitle}" (+${hoursWeight} ชม./สัปดาห์) ให้ ${targetStaff.full_name}`,
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: String(req.headers['user-agent'] || 'TRCT-Platform'),
          severity: 'INFO',
          is_immutable: true,
          created_at: nowIso,
        });

        await deps.addNotification({
          id: `ntf-wl-asn-${Date.now()}`,
          recipient_user_id: targetStaff.user_id || 'usr-admin',
          title: `คำสั่งมอบหมายงานเพิ่มเติม (${newAssignment.order_no})`,
          message: `${caller.full_name} มอบหมายงาน "${taskTitle}" แก่ ${targetStaff.full_name} (น้ำหนัก ${hoursWeight} ชม./สัปดาห์ · กำหนดส่ง ${dueDate})`,
          type: priority === 'เร่งด่วน' ? 'SYSTEM_ALERT' : 'APPROVAL_PENDING',
          is_read: false,
          created_at: nowIso,
        });
      }

      const payload = await computeFullWorkloadPayload(nextState);
      return res.json({ success: true, assignment: newAssignment, ...payload });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกคำสั่งมอบหมายงานได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // PUT /api/executive-workload/assignments/:id/status
  router.put('/executive-workload/assignments/:id/status', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isDirectorOrAdmin(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สงวนสิทธิ์เฉพาะผู้อำนวยการ (Director) และแอดมิน (Admin) เท่านั้น',
        });
      }

      const { id } = req.params;
      const nextStatus = String(req.body?.status || '').trim() as ExecutiveTaskAssignment['status'];
      if (!['มอบหมายแล้ว', 'กำลังดำเนินการ', 'เสร็จสิ้น'].includes(nextStatus)) {
        return res.status(400).json({ success: false, error: 'สถานะคำสั่งมอบหมายงานไม่ถูกต้อง' });
      }

      const state = await loadOrSeedWorkloadState();
      const idx = state.assignments.findIndex((a) => a.id === id);
      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบคำสั่งมอบหมายงาน' });
      }

      const updatedList = [...state.assignments];
      updatedList[idx] = { ...updatedList[idx], status: nextStatus };

      const nextState: StoredWorkloadState = {
        ...state,
        assignments: updatedList,
        updated_at: new Date().toISOString(),
        updated_by: caller?.full_name || 'Director/Admin',
      };
      await dbSetSetting(SETTING_KEY_WORKLOAD, nextState);

      const payload = await computeFullWorkloadPayload(nextState);
      return res.json({ success: true, ...payload });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสถานะงานได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/executive-workload/staff (เพิ่มบุคลากรเข้าสู่ระบบวิเคราะห์ภาระงาน)
  router.post('/executive-workload/staff', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isDirectorOrAdmin(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สงวนสิทธิ์เฉพาะผู้อำนวยการ (Director) และแอดมิน (Admin) เท่านั้น',
        });
      }

      const body = req.body || {};
      const fullName = String(body.full_name || '').trim();
      const classification = String(body.classification || 'ข้าราชการครู').trim() as StaffClassificationType;
      const positionTitle = String(body.position_title || '').trim();
      const positionCriterionKey = String(body.position_criterion_key || 'TEACHER').trim() as PositionCriterionKey;
      const departmentName = String(body.department_name || 'กลุ่มงานวิชาการ').trim();
      const baseTeachingHours = Math.max(0, Math.min(40, Number(body.base_teaching_hours || 0)));
      const specialTitle = String(body.special_duty_title || '').trim();
      const specialHours = Math.max(0, Math.min(30, Number(body.special_duty_hours || 0)));

      if (!fullName || !positionTitle) {
        return res.status(400).json({ success: false, error: 'กรุณากรอกชื่อ-สกุล และตำแหน่งหน้าที่' });
      }

      const state = await loadOrSeedWorkloadState();
      const nowIso = new Date().toISOString();
      const newProfile: BaseStaffWorkloadProfile = {
        id: `wl-stf-${Date.now()}`,
        full_name: fullName,
        classification: STAFF_CLASSIFICATIONS.includes(classification) ? classification : 'ข้าราชการครู',
        position_title: positionTitle,
        position_criterion_key: ['HEAD_GROUP', 'HEAD_SECTION', 'TEACHER', 'SUPPORT_STAFF', 'CONTRACT_STAFF'].includes(
          positionCriterionKey
        )
          ? positionCriterionKey
          : 'TEACHER',
        department_name: departmentName,
        base_teaching_hours: baseTeachingHours,
        special_duties: specialTitle
          ? [
              {
                id: `sd-${Date.now()}`,
                title: specialTitle,
                category: 'เจ้าหน้าที่งาน',
                hours_equivalent: specialHours,
              },
            ]
          : [],
        base_project_count: Math.max(0, Number(body.base_project_count || 0)),
        updated_at: nowIso,
      };

      const nextState: StoredWorkloadState = {
        ...state,
        staff_profiles: [...state.staff_profiles, newProfile],
        updated_at: nowIso,
        updated_by: caller?.full_name || 'Director/Admin',
      };
      await dbSetSetting(SETTING_KEY_WORKLOAD, nextState);

      const payload = await computeFullWorkloadPayload(nextState);
      return res.json({ success: true, ...payload });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเพิ่มบุคลากรได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  return router;
}
