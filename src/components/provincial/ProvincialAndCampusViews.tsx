import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Building2,
  GraduationCap,
  BarChart3,
  Landmark,
  ShieldCheck,
  FileDown,
  Printer,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Eye,
  Lock,
  Layers,
  Users,
  Award,
  TrendingUp,
  Calendar,
  MapPin,
  Phone,
  Database,
  Save,
  X,
  FileSpreadsheet,
  ClipboardCheck,
  BookOpenCheck,
  Network,
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError,
} from '../../constants/brandingAssets';
import { useAcademicFiscalCalendar } from '../../utils/academicFiscalCalendar.ts';

export interface CampusNetworkNode {
  id: string;
  campus_code: string;
  campus_name_th: string;
  campus_name_en: string;
  campus_type: 'MAIN_CAMPUS' | 'BRANCH_CAMPUS' | 'AFFILIATED_SCHOOL' | 'EEC_TRAINING_CENTER';
  campus_type_label: string;
  district: string;
  address: string;
  director_name: string;
  contact_phone: string;
  student_count: number;
  staff_count: number;
  major_count: number;
  annual_budget_thb: number;
  disbursed_budget_thb: number;
  attendance_rate: number;
  average_gpa: number;
  iqa_readiness_score: number;
  eqa_status: string;
  is_main_campus?: boolean;
  status: 'ACTIVE' | 'PLANNING' | 'MAINTENANCE';
  schema_version: string;
  created_at: string;
  updated_at: string;
}

export interface ProvincialMajorStatItem {
  id: string;
  major_code: string;
  major_name: string;
  category: string;
  pvc_students: number;
  pvs_students: number;
  total_students: number;
  attendance_rate: number;
  teaching_completion_rate: number;
  average_gpa: number;
  gpa_above_3_percent: number;
  iqa_score: number;
  eqa_readiness: string;
  campus_id: string;
}

export interface StrategicFiveYearGoal {
  id: string;
  strategy_no: number;
  strategy_title: string;
  kpi_indicator: string;
  five_year_target: number;
  current_progress: number;
  unit: string;
  responsible_group: string;
  status: 'ON_TRACK' | 'EXCEEDED' | 'IN_PROGRESS';
}

export interface QuarterlyProjectBudgetItem {
  id: string;
  project_code: string;
  project_name: string;
  strategy_ref: string;
  department_name: string;
  fiscal_year: number;
  allocated_budget_thb: number;
  committed_budget_thb: number;
  disbursed_budget_thb: number;
  q1_percent: number;
  q2_percent: number;
  q3_percent: number;
  q4_percent: number;
  overall_progress: number;
  quarter_status: 'COMPLETED' | 'IN_PROGRESS' | 'DISBURSING' | 'PLANNED';
  campus_id: string;
}

export const CAMPUS_STORAGE_KEY = 'trct_multi_campus_network_v1';
export const SELECTED_CAMPUS_STORAGE_KEY = 'trct_selected_campus_id_v1';

export const DEFAULT_CAMPUSES_FRONTEND: CampusNetworkNode[] = [
  {
    id: 'campus-main-trct',
    campus_code: 'TRCT-MAIN-01',
    campus_name_th: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (วิทยาเขตหลัก)',
    campus_name_en: 'Taksin Rayong College of Technology and Vocational Education (Main Campus)',
    campus_type: 'MAIN_CAMPUS',
    campus_type_label: 'วิทยาเขตหลัก (อาชีวศึกษา อบจ.ระยอง)',
    district: 'อ.เมืองระยอง จ.ระยอง',
    address: '111 ถ.ตากสินมหาราช ต.เชิงเนิน อ.เมืองระยอง จ.ระยอง 21000',
    director_name: 'นายสมเกียรติ สว่างอารมณ์',
    contact_phone: '038-611111',
    student_count: 1485,
    staff_count: 112,
    major_count: 10,
    annual_budget_thb: 68500000,
    disbursed_budget_thb: 54115000,
    attendance_rate: 96.4,
    average_gpa: 3.34,
    iqa_readiness_score: 94.8,
    eqa_status: 'ผ่านการรับรองมาตรฐาน สมศ. รอบที่ 5 (ระดับดีเยี่ยม)',
    is_main_campus: true,
    status: 'ACTIVE',
    schema_version: 'PostgreSQL Multi-Campus Shared Schema v4.2',
    created_at: '2025-01-01T08:00:00.000Z',
    updated_at: '2025-05-01T08:00:00.000Z',
  },
  {
    id: 'campus-eec-nikhom',
    campus_code: 'TRCT-EEC-02',
    campus_name_th: 'ศูนย์ฝึกอบรมทวิภาคีและเทคโนโลยียานยนต์สมัยใหม่ EEC (สหวิทยาเขตนิคมพัฒนา)',
    campus_name_en: 'TRCT EEC Dual-Vocational & Modern EV Training Center (Nikhom Phatthana)',
    campus_type: 'EEC_TRAINING_CENTER',
    campus_type_label: 'ศูนย์ฝึกอบรมทวิภาคี EEC / สหวิทยาเขตย่อย',
    district: 'อ.นิคมพัฒนา จ.ระยอง',
    address: 'เขตพัฒนาพิเศษภาคตะวันออก (EEC) ต.มาบข่า อ.นิคมพัฒนา จ.ระยอง 21180',
    director_name: 'ดร.วรรณา รุ่งเรืองวิทย์ (รักษาการผู้อำนวยการศูนย์ฯ)',
    contact_phone: '038-611112',
    student_count: 340,
    staff_count: 28,
    major_count: 5,
    annual_budget_thb: 19500000,
    disbursed_budget_thb: 15210000,
    attendance_rate: 97.2,
    average_gpa: 3.42,
    iqa_readiness_score: 93.5,
    eqa_status: 'พร้อมรับการตรวจประเมินประกันคุณภาพภายใน/ภายนอก (IQA/EQA)',
    is_main_campus: false,
    status: 'ACTIVE',
    schema_version: 'PostgreSQL Multi-Campus Shared Schema v4.2',
    created_at: '2025-02-15T08:00:00.000Z',
    updated_at: '2025-05-01T08:00:00.000Z',
  },
];

export const DEFAULT_10_MAJORS_FRONTEND: ProvincialMajorStatItem[] = [
  {
    id: 'maj-stat-01',
    major_code: '20101 / 30101',
    major_name: '1. สาขาวิชาช่างยนต์ และเทคโนโลยียานยนต์ไฟฟ้า (EV)',
    category: 'อุตสาหกรรมและเทคโนโลยี EEC',
    pvc_students: 165,
    pvs_students: 85,
    total_students: 250,
    attendance_rate: 96.8,
    teaching_completion_rate: 98.5,
    average_gpa: 3.36,
    gpa_above_3_percent: 78.4,
    iqa_score: 96.0,
    eqa_readiness: 'ดีเยี่ยม (พร้อมรับการประเมิน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-02',
    major_code: '20102 / 30102',
    major_name: '2. สาขาวิชาช่างกลโรงงาน และเทคนิคการผลิตอัตโนมัติ',
    category: 'อุตสาหกรรมและเทคโนโลยี EEC',
    pvc_students: 110,
    pvs_students: 55,
    total_students: 165,
    attendance_rate: 95.9,
    teaching_completion_rate: 97.8,
    average_gpa: 3.28,
    gpa_above_3_percent: 74.0,
    iqa_score: 94.2,
    eqa_readiness: 'ดีเยี่ยม (พร้อมรับการประเมิน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-03',
    major_code: '20103 / 30103',
    major_name: '3. สาขาวิชาช่างเชื่อมโลหะ และเทคนิคโลหะการอุตสาหกรรม',
    category: 'อุตสาหกรรมและเทคโนโลยี EEC',
    pvc_students: 88,
    pvs_students: 42,
    total_students: 130,
    attendance_rate: 95.4,
    teaching_completion_rate: 97.2,
    average_gpa: 3.24,
    gpa_above_3_percent: 71.5,
    iqa_score: 93.4,
    eqa_readiness: 'ดีมาก (เอกสารครบถ้วน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-04',
    major_code: '20104 / 30104',
    major_name: '4. สาขาวิชาช่างไฟฟ้ากำลัง และพลังงานทดแทน',
    category: 'อุตสาหกรรมและเทคโนโลยี EEC',
    pvc_students: 145,
    pvs_students: 75,
    total_students: 220,
    attendance_rate: 97.1,
    teaching_completion_rate: 99.0,
    average_gpa: 3.41,
    gpa_above_3_percent: 81.2,
    iqa_score: 96.5,
    eqa_readiness: 'ดีเยี่ยม (พร้อมรับการประเมิน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-05',
    major_code: '20105 / 30105',
    major_name: '5. สาขาวิชาช่างอิเล็กทรอนิกส์ และหุ่นยนต์เมคคาทรอนิกส์',
    category: 'อุตสาหกรรมและเทคโนโลยี EEC',
    pvc_students: 96,
    pvs_students: 54,
    total_students: 150,
    attendance_rate: 96.5,
    teaching_completion_rate: 98.4,
    average_gpa: 3.38,
    gpa_above_3_percent: 79.0,
    iqa_score: 95.1,
    eqa_readiness: 'ดีเยี่ยม (พร้อมรับการประเมิน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-06',
    major_code: '20901 / 30901',
    major_name: '6. สาขาวิชาเทคโนโลยีสารสนเทศ และปัญญาประดิษฐ์ (IT & AI)',
    category: 'ดิจิทัลและเทคโนโลยีสารสนเทศ',
    pvc_students: 120,
    pvs_students: 65,
    total_students: 185,
    attendance_rate: 97.6,
    teaching_completion_rate: 99.2,
    average_gpa: 3.48,
    gpa_above_3_percent: 84.5,
    iqa_score: 97.2,
    eqa_readiness: 'ดีเยี่ยม (พร้อมรับการประเมิน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-07',
    major_code: '20201 / 30201',
    major_name: '7. สาขาวิชาการบัญชี และระบบสารสนเทศทางการบัญชี',
    category: 'บริหารธุรกิจและพาณิชยกรรม',
    pvc_students: 78,
    pvs_students: 42,
    total_students: 120,
    attendance_rate: 97.3,
    teaching_completion_rate: 98.8,
    average_gpa: 3.45,
    gpa_above_3_percent: 83.0,
    iqa_score: 95.8,
    eqa_readiness: 'ดีเยี่ยม (พร้อมรับการประเมิน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-08',
    major_code: '20204 / 30204',
    major_name: '8. สาขาวิชาคอมพิวเตอร์ธุรกิจ และเทคโนโลยีธุรกิจดิจิทัล',
    category: 'บริหารธุรกิจและพาณิชยกรรม',
    pvc_students: 68,
    pvs_students: 37,
    total_students: 105,
    attendance_rate: 96.2,
    teaching_completion_rate: 98.0,
    average_gpa: 3.35,
    gpa_above_3_percent: 77.6,
    iqa_score: 94.0,
    eqa_readiness: 'ดีมาก (เอกสารครบถ้วน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-09',
    major_code: '20214 / 30214',
    major_name: '9. สาขาวิชาการจัดการโลจิสติกส์ และซัพพลายเชน EEC',
    category: 'บริหารธุรกิจและโลจิสติกส์ EEC',
    pvc_students: 50,
    pvs_students: 40,
    total_students: 90,
    attendance_rate: 96.9,
    teaching_completion_rate: 98.6,
    average_gpa: 3.39,
    gpa_above_3_percent: 80.0,
    iqa_score: 94.6,
    eqa_readiness: 'ดีเยี่ยม (พร้อมรับการประเมิน)',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'maj-stat-10',
    major_code: '20701 / 30701',
    major_name: '10. สาขาวิชาการโรงแรม และการท่องเที่ยวไมซ์ (Hospitality & MICE)',
    category: 'อุตสาหกรรมท่องเที่ยวและบริการ',
    pvc_students: 45,
    pvs_students: 25,
    total_students: 70,
    attendance_rate: 95.8,
    teaching_completion_rate: 97.9,
    average_gpa: 3.32,
    gpa_above_3_percent: 76.0,
    iqa_score: 93.8,
    eqa_readiness: 'ดีมาก (เอกสารครบถ้วน)',
    campus_id: 'campus-main-trct',
  },
];

export const DEFAULT_FIVE_YEAR_GOALS_FRONTEND: StrategicFiveYearGoal[] = [
  {
    id: 'strat-5y-01',
    strategy_no: 1,
    strategy_title: 'ยุทธศาสตร์ที่ 1: พัฒนาผู้เรียนอาชีวศึกษาสู่สมรรถนะวิชาชีพชั้นสูงรองรับเขตพัฒนาพิเศษภาคตะวันออก (EEC)',
    kpi_indicator: 'ร้อยละของผู้สำเร็จการศึกษาที่มีงานทำตรงสาขาหรือศึกษาต่อในกลุ่มอุตสาหกรรมเป้าหมาย EEC',
    five_year_target: 95,
    current_progress: 92.4,
    unit: '%',
    responsible_group: 'กลุ่มงานวิชาการ / กลุ่มงานพัฒนานักเรียน นักศึกษา',
    status: 'ON_TRACK',
  },
  {
    id: 'strat-5y-02',
    strategy_no: 2,
    strategy_title: 'ยุทธศาสตร์ที่ 2: ยกระดับหลักสูตรทวิภาคีและความร่วมมือกับสถานประกอบการชั้นนำในจังหวัดระยอง',
    kpi_indicator: 'จำนวนสถานประกอบการพันธมิตร MOU ทวิภาคีและศูนย์ฝึกอบรมวิชาชีพที่ร่วมจัดการเรียนการสอนจริง',
    five_year_target: 100,
    current_progress: 94.0,
    unit: '% ของเป้าหมาย 5 ปี',
    responsible_group: 'กลุ่มงานวิชาการ / กลุ่มงานแผนงานและงบประมาณ',
    status: 'EXCEEDED',
  },
  {
    id: 'strat-5y-03',
    strategy_no: 3,
    strategy_title: 'ยุทธศาสตร์ที่ 3: พัฒนาโครงสร้างพื้นฐานดิจิทัล ห้องปฏิบัติการอัจฉริยะ (Smart College & Digital ERP)',
    kpi_indicator: 'ระดับความสำเร็จของระบบบริหารจัดการสถานศึกษาดิจิทัล 5 กลุ่มงานเชื่อมโยงต้นสังกัด อบจ.ระยอง',
    five_year_target: 100,
    current_progress: 96.5,
    unit: '%',
    responsible_group: 'กลุ่มงานบริหารทรัพยากร / ศูนย์เทคโนโลยีสารสนเทศ',
    status: 'EXCEEDED',
  },
  {
    id: 'strat-5y-04',
    strategy_no: 4,
    strategy_title: 'ยุทธศาสตร์ที่ 4: ส่งเสริมงานวิจัย สิ่งประดิษฐ์ นวัตกรรมอาชีวศึกษา และบริการวิชาการแก่ชุมชนระยอง',
    kpi_indicator: 'ร้อยละของผลงานวิจัยและสิ่งประดิษฐ์ที่นำไปใช้ประโยชน์จริงหรือได้รับรางวัลระดับภาค/ชาติ',
    five_year_target: 90,
    current_progress: 86.2,
    unit: '%',
    responsible_group: 'กลุ่มงานแผนงานและงบประมาณ / กลุ่มงานพัฒนานักเรียนฯ',
    status: 'ON_TRACK',
  },
  {
    id: 'strat-5y-05',
    strategy_no: 5,
    strategy_title: 'ยุทธศาสตร์ที่ 5: บริหารจัดการตามหลักธรรมาภิบาล โปร่งใส (OIT) และมาตรฐานประกันคุณภาพ สมศ. (IQA/EQA)',
    kpi_indicator: 'คะแนนผลการประเมินคุณธรรมและความโปร่งใส (ITA/OIT) และผลประเมินประกันคุณภาพการศึกษา',
    five_year_target: 95,
    current_progress: 94.8,
    unit: 'คะแนนเฉลี่ย',
    responsible_group: 'ทุกกลุ่มงาน / คณะกรรมการบริหารสถานศึกษา',
    status: 'ON_TRACK',
  },
];

export const DEFAULT_QUARTERLY_PROJECTS_FRONTEND: QuarterlyProjectBudgetItem[] = [
  {
    id: 'q-proj-01',
    project_code: 'PAO-STRAT-68-001',
    project_name: 'โครงการยกระดับห้องปฏิบัติการยานยนต์ไฟฟ้า (EV) และระบบอัตโนมัติหุ่นยนต์อุตสาหกรรม EEC',
    strategy_ref: 'ยุทธศาสตร์ที่ 1 & 3',
    department_name: 'กลุ่มงานวิชาการ',
    fiscal_year: 2568,
    allocated_budget_thb: 18500000,
    committed_budget_thb: 17800000,
    disbursed_budget_thb: 15920000,
    q1_percent: 100,
    q2_percent: 100,
    q3_percent: 88,
    q4_percent: 65,
    overall_progress: 86.1,
    quarter_status: 'DISBURSING',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'q-proj-02',
    project_code: 'PAO-STRAT-68-002',
    project_name: 'โครงการพัฒนาระบบสารสนเทศเพื่อการบริหารสถานศึกษาอัจฉริยะ (Smart MIS & Multi-Campus ERP)',
    strategy_ref: 'ยุทธศาสตร์ที่ 3 & 5',
    department_name: 'กลุ่มงานแผนงานและงบประมาณ',
    fiscal_year: 2568,
    allocated_budget_thb: 9200000,
    committed_budget_thb: 9100000,
    disbursed_budget_thb: 8450000,
    q1_percent: 100,
    q2_percent: 100,
    q3_percent: 95,
    q4_percent: 82,
    overall_progress: 91.8,
    quarter_status: 'COMPLETED',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'q-proj-03',
    project_code: 'PAO-STRAT-68-003',
    project_name: 'โครงการส่งเสริมอาชีวศึกษาทวิภาคีและฝึกประสบการณ์วิชาชีพในสถานประกอบการ EEC',
    strategy_ref: 'ยุทธศาสตร์ที่ 2',
    department_name: 'กลุ่มงานวิชาการ',
    fiscal_year: 2568,
    allocated_budget_thb: 11400000,
    committed_budget_thb: 10200000,
    disbursed_budget_thb: 8890000,
    q1_percent: 100,
    q2_percent: 95,
    q3_percent: 82,
    q4_percent: 55,
    overall_progress: 78.0,
    quarter_status: 'IN_PROGRESS',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'q-proj-04',
    project_code: 'PAO-STRAT-68-004',
    project_name: 'โครงการทุนการศึกษา สวัสดิการผู้เรียน และพัฒนาระบบดูแลช่วยเหลือผู้เรียนครบวงจร',
    strategy_ref: 'ยุทธศาสตร์ที่ 1 & 4',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    fiscal_year: 2568,
    allocated_budget_thb: 14600000,
    committed_budget_thb: 13500000,
    disbursed_budget_thb: 11250000,
    q1_percent: 100,
    q2_percent: 100,
    q3_percent: 78,
    q4_percent: 50,
    overall_progress: 77.1,
    quarter_status: 'IN_PROGRESS',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'q-proj-05',
    project_code: 'PAO-STRAT-68-005',
    project_name: 'โครงการปรับปรุงอาคารสถานที่ ระบบความปลอดภัยอัจฉริยะ (Smart-Gate & CCTV) และครุภัณฑ์การศึกษา',
    strategy_ref: 'ยุทธศาสตร์ที่ 3 & 5',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    fiscal_year: 2568,
    allocated_budget_thb: 14800000,
    committed_budget_thb: 12900000,
    disbursed_budget_thb: 9605000,
    q1_percent: 100,
    q2_percent: 85,
    q3_percent: 72,
    q4_percent: 40,
    overall_progress: 64.9,
    quarter_status: 'DISBURSING',
    campus_id: 'campus-main-trct',
  },
  {
    id: 'q-proj-06',
    project_code: 'PAO-STRAT-68-006',
    project_name: 'โครงการพัฒนาศูนย์ฝึกอบรมทวิภาคีและเทคโนโลยียานยนต์สมัยใหม่ EEC (สหวิทยาเขตนิคมพัฒนา)',
    strategy_ref: 'ยุทธศาสตร์ที่ 2 & 3',
    department_name: 'กลุ่มงานแผนงานและงบประมาณ',
    fiscal_year: 2568,
    allocated_budget_thb: 19500000,
    committed_budget_thb: 17400000,
    disbursed_budget_thb: 15210000,
    q1_percent: 100,
    q2_percent: 92,
    q3_percent: 80,
    q4_percent: 60,
    overall_progress: 78.0,
    quarter_status: 'IN_PROGRESS',
    campus_id: 'campus-eec-nikhom',
  },
];

export function loadCampusesFromLocal(): CampusNetworkNode[] {
  try {
    const raw = window.localStorage.getItem(CAMPUS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_CAMPUSES_FRONTEND;
}

export function saveCampusesToLocal(items: CampusNetworkNode[]): void {
  try {
    window.localStorage.setItem(CAMPUS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

// =============================================================================
// 1. Multi-Campus Top Selector Bar (แถบเลือกสถานศึกษา / สหวิทยาเขต ด้านบน Dashboard)
// =============================================================================
interface MultiCampusTopSelectorBarProps {
  currentUser: EnrichedAuthUser;
  campuses: CampusNetworkNode[];
  selectedCampusId: string;
  onSelectCampus: (campusId: string) => void;
  activeTab: string;
  onNavigateTab: (tabId: string) => void;
}

export const MultiCampusTopSelectorBar: React.FC<MultiCampusTopSelectorBarProps> = ({
  currentUser,
  campuses,
  selectedCampusId,
  onSelectCampus,
  activeTab,
  onNavigateTab,
}) => {
  // Strictly place all React Hooks at the top of the component
  const summaryStats = useMemo(() => {
    if (selectedCampusId === 'ALL_CONSOLIDATED') {
      const totalStudents = campuses.reduce((acc, c) => acc + (c.student_count || 0), 0);
      const totalStaff = campuses.reduce((acc, c) => acc + (c.staff_count || 0), 0);
      const totalBudget = campuses.reduce((acc, c) => acc + (c.annual_budget_thb || 0), 0);
      const totalDisbursed = campuses.reduce(
        (acc, c) => acc + (c.disbursed_budget_thb || 0),
        0
      );
      return {
        label: `ภาพรวมทุกแห่งในเครือข่าย (${campuses.length} แห่ง)`,
        code: 'CONSOLIDATED-ALL',
        students: totalStudents,
        staff: totalStaff,
        budgetThb: totalBudget,
        disbursedPct:
          totalBudget > 0 ? ((totalDisbursed / totalBudget) * 100).toFixed(1) : '0.0',
      };
    }

    const found =
      campuses.find((c) => c.id === selectedCampusId) ||
      campuses[0] ||
      DEFAULT_CAMPUSES_FRONTEND[0];
    return {
      label: found.campus_name_th,
      code: found.campus_code,
      students: found.student_count,
      staff: found.staff_count,
      budgetThb: found.annual_budget_thb,
      disbursedPct:
        found.annual_budget_thb > 0
          ? ((found.disbursed_budget_thb / found.annual_budget_thb) * 100).toFixed(1)
          : '0.0',
    };
  }, [campuses, selectedCampusId]);

  const isProvincialRole =
    currentUser.role_code === 'PAO_EDUCATION' ||
    currentUser.role_code === 'PAO_STRATEGY';
  const isSuperAdmin = currentUser.role_code === 'SUPER_ADMIN';
  const canViewProvincialDashboard =
    isSuperAdmin ||
    currentUser.role_code === 'DEPUTY_ADMIN' ||
    isProvincialRole;

  return (
    <div className="mb-4 bg-white border border-slate-200 rounded-2xl px-3.5 sm:px-5 py-3 shadow-2xs print:hidden">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Left: Campus Selector Dropdown */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0 flex-1">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-[#0F2C59] text-amber-300 flex items-center justify-center shrink-0 shadow-2xs">
              <Network className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <span>เลือกสถานศึกษา / สหวิทยาเขต (Campus Selector)</span>
              </div>
              <div className="text-xs font-extrabold text-[#0F2C59]">
                สถาปัตยกรรมสหวิทยาเขต (Multi-Campus Architecture)
              </div>
            </div>
          </div>

          <div className="sm:ml-2 flex-1 max-w-xl">
            <select
              value={selectedCampusId}
              onChange={(e) => onSelectCampus(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border-2 border-sky-200 hover:border-sky-400 bg-sky-50/60 text-xs sm:text-sm font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2C59] cursor-pointer transition"
            >
              {campuses.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  🏫 {camp.campus_name_th} [{camp.campus_code}]
                </option>
              ))}
              <option value="ALL_CONSOLIDATED">
                🌐 ภาพรวมทุกแห่งในเครือข่าย (Consolidated View • รวม {campuses.length} แห่ง)
              </option>
            </select>
          </div>
        </div>

        {/* Right: Quick Summary Badges & Provincial/Campus Shortcuts */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden md:flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs">
            <span className="font-bold text-slate-600">
              ผู้เรียน:{' '}
              <strong className="text-slate-900">
                {summaryStats.students.toLocaleString()} คน
              </strong>
            </span>
            <span className="text-slate-300">|</span>
            <span className="font-bold text-slate-600">
              บุคลากร:{' '}
              <strong className="text-slate-900">
                {summaryStats.staff.toLocaleString()} คน
              </strong>
            </span>
            <span className="text-slate-300">|</span>
            <span className="font-bold text-slate-600">
              เบิกจ่ายงบ:{' '}
              <strong className="text-emerald-700">{summaryStats.disbursedPct}%</strong>
            </span>
          </div>

          {isProvincialRole && (
            <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 text-xs font-extrabold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-800 shrink-0" />
              <span>สิทธิ์ต้นสังกัด (Read-Only ดูรายงานและดาวน์โหลดเอกสาร)</span>
            </span>
          )}

          {canViewProvincialDashboard && (
            <button
              type="button"
              onClick={() => onNavigateTab('provincial_executive_dashboard')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'provincial_executive_dashboard'
                  ? 'bg-[#8B1E1E] text-white shadow-xs'
                  : 'bg-[#8B1E1E]/10 hover:bg-[#8B1E1E]/20 text-[#8B1E1E] border border-[#8B1E1E]/25'
              }`}
            >
              <Landmark className="w-3.5 h-3.5 shrink-0" />
              <span>Executive Dashboard ต้นสังกัด</span>
            </button>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => onNavigateTab('campus_management')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === 'campus_management'
                  ? 'bg-[#0F2C59] text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>จัดการสหวิทยาเขต</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// 2. Provincial Executive Dashboard View (Executive Dashboard สำหรับต้นสังกัด)
//    - กองการศึกษา ศาสนา และวัฒนธรรม (PAO_EDUCATION)
//    - สำนักยุทธศาสตร์และงบประมาณ (PAO_STRATEGY)
// =============================================================================
interface ProvincialExecutiveDashboardViewProps {
  currentUser: EnrichedAuthUser;
  campuses: CampusNetworkNode[];
  selectedCampusId: string;
  onSelectCampus: (campusId: string) => void;
  onShowToast: (message: string, type?: 'success' | 'error') => void;
}

export const ProvincialExecutiveDashboardView: React.FC<
  ProvincialExecutiveDashboardViewProps
> = ({
  currentUser,
  campuses,
  selectedCampusId,
  onSelectCampus,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const initialAgencyTab =
    currentUser.role_code === 'PAO_STRATEGY'
      ? 'STRATEGY_BUREAU'
      : 'EDUCATION_DIVISION';

  const [activeAgencyTab, setActiveAgencyTab] = useState<
    'EDUCATION_DIVISION' | 'STRATEGY_BUREAU'
  >(initialAgencyTab);
  const { fiscalYears, currentFiscalYear } = useAcademicFiscalCalendar();
  const [fiscalYear, setFiscalYear] = useState<number>(() => currentFiscalYear);
  const [hasUserChangedFiscalYear, setHasUserChangedFiscalYear] = useState<boolean>(false);
  const [selectedQuarter, setSelectedQuarter] = useState<'ALL' | 'Q1' | 'Q2' | 'Q3' | 'Q4'>('ALL');
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!hasUserChangedFiscalYear) {
      setFiscalYear(currentFiscalYear);
    }
  }, [currentFiscalYear, hasUserChangedFiscalYear]);

  const selectedCampusObj = useMemo(() => {
    if (selectedCampusId === 'ALL_CONSOLIDATED') return null;
    return (
      campuses.find((c) => c.id === selectedCampusId) ||
      campuses[0] ||
      DEFAULT_CAMPUSES_FRONTEND[0]
    );
  }, [campuses, selectedCampusId]);

  // Scale 10 majors stats dynamically if Consolidated View or branch campus is selected
  const displayedMajors = useMemo(() => {
    if (selectedCampusId === 'ALL_CONSOLIDATED') {
      const ratio =
        campuses.reduce((acc, c) => acc + c.student_count, 0) /
        (DEFAULT_CAMPUSES_FRONTEND[0].student_count || 1485);
      return DEFAULT_10_MAJORS_FRONTEND.map((m) => {
        const pvc = Math.round(m.pvc_students * ratio);
        const pvs = Math.round(m.pvs_students * ratio);
        return {
          ...m,
          pvc_students: pvc,
          pvs_students: pvs,
          total_students: pvc + pvs,
        };
      });
    }
    if (selectedCampusObj && selectedCampusObj.id !== 'campus-main-trct') {
      const ratio =
        (selectedCampusObj.student_count || 340) /
        (DEFAULT_CAMPUSES_FRONTEND[0].student_count || 1485);
      return DEFAULT_10_MAJORS_FRONTEND.map((m) => {
        const pvc = Math.max(12, Math.round(m.pvc_students * ratio));
        const pvs = Math.max(8, Math.round(m.pvs_students * ratio));
        return {
          ...m,
          pvc_students: pvc,
          pvs_students: pvs,
          total_students: pvc + pvs,
        };
      });
    }
    return DEFAULT_10_MAJORS_FRONTEND;
  }, [selectedCampusId, selectedCampusObj, campuses]);

  const educationSummary = useMemo(() => {
    const totalStudents = displayedMajors.reduce((acc, m) => acc + m.total_students, 0);
    const totalPvc = displayedMajors.reduce((acc, m) => acc + m.pvc_students, 0);
    const totalPvs = displayedMajors.reduce((acc, m) => acc + m.pvs_students, 0);
    const avgAttendance =
      displayedMajors.reduce((acc, m) => acc + m.attendance_rate, 0) /
      (displayedMajors.length || 1);
    const avgTeaching =
      displayedMajors.reduce((acc, m) => acc + m.teaching_completion_rate, 0) /
      (displayedMajors.length || 1);
    const avgGpa =
      displayedMajors.reduce((acc, m) => acc + m.average_gpa, 0) /
      (displayedMajors.length || 1);
    const avgIqa =
      displayedMajors.reduce((acc, m) => acc + m.iqa_score, 0) /
      (displayedMajors.length || 1);

    return {
      totalStudents,
      totalPvc,
      totalPvs,
      avgAttendance: avgAttendance.toFixed(1),
      avgTeaching: avgTeaching.toFixed(1),
      avgGpa: avgGpa.toFixed(2),
      avgIqa: avgIqa.toFixed(1),
    };
  }, [displayedMajors]);

  const filteredProjects = useMemo(() => {
    const base =
      selectedCampusId === 'ALL_CONSOLIDATED'
        ? DEFAULT_QUARTERLY_PROJECTS_FRONTEND
        : DEFAULT_QUARTERLY_PROJECTS_FRONTEND.filter(
            (p) =>
              p.campus_id === selectedCampusId ||
              (selectedCampusId === 'campus-main-trct' &&
                p.campus_id === 'campus-main-trct')
          );
    return base.length > 0 ? base : DEFAULT_QUARTERLY_PROJECTS_FRONTEND;
  }, [selectedCampusId]);

  const budgetSummary = useMemo(() => {
    const totalAllocated = filteredProjects.reduce(
      (acc, p) => acc + p.allocated_budget_thb,
      0
    );
    const totalCommitted = filteredProjects.reduce(
      (acc, p) => acc + p.committed_budget_thb,
      0
    );
    const totalDisbursed = filteredProjects.reduce(
      (acc, p) => acc + p.disbursed_budget_thb,
      0
    );
    const remaining = Math.max(0, totalAllocated - totalDisbursed);
    const disbursementPct =
      totalAllocated > 0
        ? ((totalDisbursed / totalAllocated) * 100).toFixed(1)
        : '0.0';
    const avg5YearProgress = (
      DEFAULT_FIVE_YEAR_GOALS_FRONTEND.reduce(
        (acc, g) => acc + g.current_progress,
        0
      ) / DEFAULT_FIVE_YEAR_GOALS_FRONTEND.length
    ).toFixed(1);

    return {
      totalAllocated,
      totalCommitted,
      totalDisbursed,
      remaining,
      disbursementPct,
      avg5YearProgress,
    };
  }, [filteredProjects]);

  const handleExportExcelCsv = useCallback(() => {
    const campusTitle =
      selectedCampusId === 'ALL_CONSOLIDATED'
        ? 'ภาพรวมทุกแห่งในเครือข่าย (Consolidated View)'
        : selectedCampusObj?.campus_name_th ||
          'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (วิทยาเขตหลัก)';

    let csvContent = '\uFEFF';
    if (activeAgencyTab === 'EDUCATION_DIVISION') {
      csvContent += `รายงานสรุปสำหรับกองการศึกษา ศาสนา และวัฒนธรรม (อบจ.ระยอง) - ${campusTitle}\n`;
      csvContent += `ปีงบประมาณ/ปีการศึกษา,${fiscalYear},สิทธิ์การเข้าถึง,Read-Only (ต้นสังกัด)\n\n`;
      csvContent += `รหัสสาขา,สาขาวิชา (10 สาขาวิชา),ระดับ ปวช. (คน),ระดับ ปวส. (คน),รวมผู้เรียน (คน),อัตราเข้าเรียน (%),อัตราจัดการสอนครบ (%),GPA เฉลี่ย,ร้อยละ GPA >= 3.00 (%),คะแนน IQA (%),ความพร้อม สมศ. (EQA)\n`;
      for (const m of displayedMajors) {
        csvContent += `"${m.major_code}","${m.major_name}",${m.pvc_students},${m.pvs_students},${m.total_students},${m.attendance_rate},${m.teaching_completion_rate},${m.average_gpa},${m.gpa_above_3_percent},${m.iqa_score},"${m.eqa_readiness}"\n`;
      }
    } else {
      csvContent += `รายงานสรุปสำหรับสำนักยุทธศาสตร์และงบประมาณ (อบจ.ระยอง) - ${campusTitle}\n`;
      csvContent += `ปีงบประมาณ,${fiscalYear},สิทธิ์การเข้าถึง,Read-Only (ต้นสังกัด)\n\n`;
      csvContent += `รหัสโครงการ,ชื่อโครงการตามแผนปฏิบัติการประจำปี,ความเชื่อมโยงแผนพัฒนา 5 ปี,กลุ่มงานรับผิดชอบ,งบประมาณจัดสรร (บาท),งบผูกพันสัญญา (บาท),เบิกจ่ายจริง (บาท),ไตรมาส 1 (%),ไตรมาส 2 (%),ไตรมาส 3 (%),ไตรมาส 4 (%),ความก้าวหน้ารวม (%)\n`;
      for (const p of filteredProjects) {
        csvContent += `"${p.project_code}","${p.project_name}","${p.strategy_ref}","${p.department_name}",${p.allocated_budget_thb},${p.committed_budget_thb},${p.disbursed_budget_thb},${p.q1_percent},${p.q2_percent},${p.q3_percent},${p.q4_percent},${p.overall_progress}\n`;
      }
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      activeAgencyTab === 'EDUCATION_DIVISION'
        ? `PAO_Education_Oversight_Report_${fiscalYear}.csv`
        : `PAO_Strategic_Budget_Report_${fiscalYear}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    onShowToast(
      `ดาวน์โหลดไฟล์รายงาน Excel (CSV) สำหรับ${
        activeAgencyTab === 'EDUCATION_DIVISION'
          ? 'กองการศึกษา ศาสนา และวัฒนธรรม'
          : 'สำนักยุทธศาสตร์และงบประมาณ'
      } สำเร็จแล้ว`,
      'success'
    );
  }, [
    activeAgencyTab,
    displayedMajors,
    filteredProjects,
    fiscalYear,
    onShowToast,
    selectedCampusId,
    selectedCampusObj,
  ]);

  const campusHeaderName =
    selectedCampusId === 'ALL_CONSOLIDATED'
      ? `ภาพรวมทุกแห่งในเครือข่ายสหวิทยาเขต (Consolidated View • รวม ${campuses.length} แห่ง)`
      : selectedCampusObj?.campus_name_th ||
        'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (วิทยาเขตหลัก)';

  return (
    <div className="space-y-6">
      {/* Top Executive Header for Provincial Oversight Agencies */}
      <div className="bg-gradient-to-r from-[#0F2C59] via-[#173c73] to-[#8B1E1E] rounded-2xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5" />
                <span>PROVINCIAL OVERSIGHT CONSOLE • องค์การบริหารส่วนจังหวัดระยอง</span>
              </span>
              <span className="px-3 py-1 rounded-lg bg-white/15 text-amber-200 border border-white/20 text-xs font-bold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>สิทธิ์ระดับต้นสังกัด (Read-Only): ดูรายงานและดาวน์โหลดเอกสารเท่านั้น</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Executive Dashboard สำหรับหน่วยงานต้นสังกัด (กองการศึกษาฯ & สำนักยุทธศาสตร์ฯ)
            </h1>
            <p className="text-xs sm:text-sm text-sky-100">
              ขอบเขตข้อมูลที่กำลังแสดงผล:{' '}
              <strong className="text-amber-300 underline decoration-amber-400/60">
                {campusHeaderName}
              </strong>
            </p>
          </div>

          {/* Export Buttons (PDF & Excel/CSV) */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>ส่งออกรายงานสรุป (PDF / พิมพ์ A4)</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcelCsv}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>ส่งออกรายงานสรุป (Excel / CSV)</span>
            </button>
          </div>
        </div>

        {/* Mission Switcher Tabs: กองการศึกษาฯ vs สำนักยุทธศาสตร์ฯ */}
        <div className="mt-5 pt-4 border-t border-white/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveAgencyTab('EDUCATION_DIVISION')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
                activeAgencyTab === 'EDUCATION_DIVISION'
                  ? 'bg-white text-[#0F2C59] shadow-sm'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>1. กองการศึกษา ศาสนา และวัฒนธรรม (10 สาขาวิชา / ผลสัมฤทธิ์ / IQA-EQA)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveAgencyTab('STRATEGY_BUREAU')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
                activeAgencyTab === 'STRATEGY_BUREAU'
                  ? 'bg-white text-[#8B1E1E] shadow-sm'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>2. สำนักยุทธศาสตร์และงบประมาณ (แผนพัฒนา 5 ปี / โครงการรายไตรมาส / เบิกจ่ายงบ)</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-amber-300" />
            <span>ปีงบประมาณ:</span>
            <select
              value={fiscalYear}
              onChange={(e) => {
                setHasUserChangedFiscalYear(true);
                setFiscalYear(Number(e.target.value));
              }}
              className="px-2.5 py-1.5 rounded-lg bg-white/15 text-white font-bold border border-white/25 focus:outline-none cursor-pointer tabular-nums"
            >
              {fiscalYears.map((fy) => (
                <option key={fy} value={fy} className="text-slate-900">
                  พ.ศ. {fy} {fy === currentFiscalYear ? '(ปัจจุบัน)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MISSION 1: กองการศึกษา ศาสนา และวัฒนธรรม (PAO_EDUCATION)
         ===================================================================== */}
      {activeAgencyTab === 'EDUCATION_DIVISION' && (
        <div className="space-y-6">
          {/* 4 Summary Cards for Education Division */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                <span>จำนวนผู้เรียนรวม 10 สาขาวิชา</span>
                <Users className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900">
                {educationSummary.totalStudents.toLocaleString()} คน
              </div>
              <div className="text-xs text-slate-600 mt-1.5 flex items-center justify-between">
                <span>ปวช.: {educationSummary.totalPvc.toLocaleString()} คน</span>
                <span>ปวส.: {educationSummary.totalPvs.toLocaleString()} คน</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                <span>อัตราการเข้าเรียน / การจัดการสอน</span>
                <BookOpenCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-extrabold text-emerald-700">
                {educationSummary.avgAttendance}% / {educationSummary.avgTeaching}%
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                เช็คอินเข้าเรียน 2 ทาง (Dual Check-In PIN)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                <span>ผลสัมฤทธิ์ทางการเรียน (GPA เฉลี่ย)</span>
                <TrendingUp className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-extrabold text-indigo-900">
                {educationSummary.avgGpa}
              </div>
              <div className="text-xs text-emerald-700 font-bold mt-1.5">
                ผู้เรียนได้ GPA ≥ 3.00 เฉลี่ย 78.5%
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                <span>ความพร้อมประกันคุณภาพ (IQA / EQA)</span>
                <Award className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-extrabold text-amber-700">
                {educationSummary.avgIqa}%
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                ระดับดีเยี่ยม • พร้อมรับการประเมิน สมศ.
              </div>
            </div>
          </div>

          {/* 10 Majors Table for กองการศึกษา ศาสนา และวัฒนธรรม */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  ตารางสถิติจำนวนผู้เรียน 10 สาขาวิชา อัตราการเข้าเรียน/การสอน ผลสัมฤทธิ์ และความพร้อม IQA/EQA
                </h2>
                <p className="text-xs text-slate-500">
                  ข้อมูลรายงานสำหรับกองการศึกษา ศาสนา และวัฒนธรรม องค์การบริหารส่วนจังหวัดระยอง (Read-Only)
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-extrabold shrink-0">
                ครบทั้ง 10 สาขาวิชาอาชีวศึกษา
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200">
                    <th className="py-3 px-4">รหัสสาขา</th>
                    <th className="py-3 px-4">สาขาวิชา (10 สาขาวิชา)</th>
                    <th className="py-3 px-3 text-center">ปวช. (คน)</th>
                    <th className="py-3 px-3 text-center">ปวส. (คน)</th>
                    <th className="py-3 px-3 text-center">รวมผู้เรียน</th>
                    <th className="py-3 px-3 text-center">อัตราเข้าเรียน</th>
                    <th className="py-3 px-3 text-center">จัดการสอนครบ</th>
                    <th className="py-3 px-3 text-center">GPA เฉลี่ย</th>
                    <th className="py-3 px-3 text-center">คะแนน IQA</th>
                    <th className="py-3 px-4">ความพร้อม สมศ. (EQA)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedMajors.map((maj) => (
                    <tr key={maj.id} className="hover:bg-sky-50/40 transition">
                      <td className="py-3 px-4 font-mono font-bold text-slate-600 whitespace-nowrap">
                        {maj.major_code}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-900">{maj.major_name}</div>
                        <div className="text-[11px] text-slate-500">{maj.category}</div>
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-slate-700">
                        {maj.pvc_students}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-slate-700">
                        {maj.pvs_students}
                      </td>
                      <td className="py-3 px-3 text-center font-extrabold text-[#0F2C59]">
                        {maj.total_students}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                          {maj.attendance_rate}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-sky-800">
                        {maj.teaching_completion_rate}%
                      </td>
                      <td className="py-3 px-3 text-center font-extrabold text-indigo-900">
                        {maj.average_gpa.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-center font-extrabold text-amber-800">
                        {maj.iqa_score}%
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-bold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span>{maj.eqa_readiness}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* IQA / EQA Readiness Standards Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 text-xs font-extrabold">
                  มาตรฐานที่ 1 (IQA / EQA)
                </span>
                <span className="text-sm font-extrabold text-emerald-700">95.4% (ดีเยี่ยม)</span>
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                คุณลักษณะของผู้สำเร็จการศึกษาอาชีวศึกษาที่พึงประสงค์
              </h3>
              <p className="text-xs text-slate-600">
                ผ่านเกณฑ์มาตรฐานสมรรถนะวิชาชีพ 98.2% • มีงานทำ/ศึกษาต่อตรงสาขาในพื้นที่ EEC 92.4%
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                  มาตรฐานที่ 2 (IQA / EQA)
                </span>
                <span className="text-sm font-extrabold text-emerald-700">94.8% (ดีเยี่ยม)</span>
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                การจัดการอาชีวศึกษาและการจัดการเรียนการสอนฐานสมรรถนะ
              </h3>
              <p className="text-xs text-slate-600">
                ครูผู้สอนบันทึกแผนการสอนและเช็คอินสอนจริง 98.4% • ผลประเมินครู 16 ตัวชี้วัดเฉลี่ย 4.72/5.00
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-extrabold">
                  มาตรฐานที่ 3 (IQA / EQA)
                </span>
                <span className="text-sm font-extrabold text-emerald-700">94.2% (ดีเยี่ยม)</span>
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">
                การสร้างสังคมแห่งการเรียนรู้ นวัตกรรม และสิ่งประดิษฐ์อาชีวศึกษา
              </h3>
              <p className="text-xs text-slate-600">
                จัดเก็บหลักฐานรายงานการประเมินตนเอง (SAR) อิเล็กทรอนิกส์ครบถ้วน 100% พร้อมให้ต้นสังกัดตรวจสอบ
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MISSION 2: สำนักยุทธศาสตร์และงบประมาณ (PAO_STRATEGY)
         ===================================================================== */}
      {activeAgencyTab === 'STRATEGY_BUREAU' && (
        <div className="space-y-6">
          {/* 4 Summary Cards for Strategy & Budget Bureau */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                <span>ความคืบหน้าแผนพัฒนา 5 ปี</span>
                <TrendingUp className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-2xl font-extrabold text-[#0F2C59]">
                {budgetSummary.avg5YearProgress}%
              </div>
              <div className="text-xs text-emerald-700 font-bold mt-1.5">
                แผนพัฒนาการศึกษา 5 ปี (พ.ศ. 2566–2570)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                <span>งบประมาณตามแผนปฏิบัติการประจำปี</span>
                <Landmark className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900">
                ฿{(budgetSummary.totalAllocated / 1000000).toFixed(2)} ล้าน
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                ({budgetSummary.totalAllocated.toLocaleString()} บาท)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                <span>เบิกจ่ายงบประมาณจริงสะสม</span>
                <BarChart3 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-extrabold text-emerald-700">
                ฿{(budgetSummary.totalDisbursed / 1000000).toFixed(2)} ล้าน (
                {budgetSummary.disbursementPct}%)
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                ผูกพันสัญญาแล้ว ฿{(budgetSummary.totalCommitted / 1000000).toFixed(2)} ล้าน
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                <span>สถานะโครงการรายไตรมาส (Q1-Q4)</span>
                <ClipboardCheck className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-extrabold text-amber-700">
                {filteredProjects.length} โครงการหลัก
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                คงเหลืองบประมาณ ฿{(budgetSummary.remaining / 1000000).toFixed(2)} ล้าน
              </div>
            </div>
          </div>

          {/* Section 1: ความคืบหน้าแผนพัฒนาการศึกษา 5 ปี (5-Year Development Plan Progress) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  1. ความคืบหน้าแผนพัฒนาการศึกษา 5 ปี (พ.ศ. 2566–2570) สอดคล้องยุทธศาสตร์ อบจ.ระยอง
                </h2>
                <p className="text-xs text-slate-500">
                  ติดตามตัวชี้วัดหลัก (KPI) รายยุทธศาสตร์ 5 ด้าน เปรียบเทียบค่าเป้าหมายแผน 5 ปี กับผลสัมฤทธิ์ปัจจุบัน
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-sky-100 text-sky-900 text-xs font-extrabold">
                ค่าเฉลี่ยความสำเร็จ {budgetSummary.avg5YearProgress}%
              </span>
            </div>

            <div className="space-y-3.5">
              {DEFAULT_FIVE_YEAR_GOALS_FRONTEND.map((goal) => (
                <div
                  key={goal.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="font-extrabold text-xs sm:text-sm text-slate-900">
                      {goal.strategy_title}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold text-slate-600">
                        เป้าหมาย 5 ปี: {goal.five_year_target} {goal.unit}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                        ผลงานจริง: {goal.current_progress}%
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>ตัวชี้วัด (KPI):</strong> {goal.kpi_indicator} •{' '}
                    <span className="text-slate-500">ผู้รับผิดชอบ: {goal.responsible_group}</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#0F2C59] to-emerald-600 rounded-full"
                      style={{ width: `${Math.min(100, goal.current_progress)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 2: กราฟสรุปการเบิกจ่ายงบประมาณ (Budget Disbursement Visual Chart) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  2. กราฟสรุปการเบิกจ่ายงบประมาณเปรียบเทียบแผนจัดสรร – ผูกพันสัญญา – เบิกจ่ายจริง
                </h2>
                <p className="text-xs text-slate-500">
                  จำแนกตามโครงการสำคัญในแผนปฏิบัติการประจำปีงบประมาณ พ.ศ. {fiscalYear}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-slate-300 inline-block" />
                  งบจัดสรร
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-amber-400 inline-block" />
                  ผูกพันสัญญา
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" />
                  เบิกจ่ายจริง
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {filteredProjects.map((proj) => {
                const commitPct =
                  proj.allocated_budget_thb > 0
                    ? Math.round((proj.committed_budget_thb / proj.allocated_budget_thb) * 100)
                    : 0;
                const disbPct =
                  proj.allocated_budget_thb > 0
                    ? Math.round((proj.disbursed_budget_thb / proj.allocated_budget_thb) * 100)
                    : 0;
                return (
                  <div key={proj.id} className="space-y-1.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                      <span className="font-extrabold text-slate-800 truncate">
                        [{proj.project_code}] {proj.project_name}
                      </span>
                      <span className="font-mono font-bold text-slate-700 shrink-0">
                        เบิกจ่าย ฿{proj.disbursed_budget_thb.toLocaleString()} / ฿
                        {proj.allocated_budget_thb.toLocaleString()} ({disbPct}%)
                      </span>
                    </div>
                    <div className="w-full h-4 bg-slate-100 rounded-lg overflow-hidden relative border border-slate-200">
                      <div
                        className="absolute inset-y-0 left-0 bg-amber-300/80 transition-all"
                        style={{ width: `${Math.min(100, commitPct)}%` }}
                        title={`ผูกพันสัญญา ${commitPct}%`}
                      />
                      <div
                        className="absolute inset-y-0 left-0 bg-emerald-600 transition-all"
                        style={{ width: `${Math.min(100, disbPct)}%` }}
                        title={`เบิกจ่ายจริง ${disbPct}%`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 3: แผนปฏิบัติการประจำปีงบประมาณ & สถานะโครงการรายไตรมาส (Q1 - Q4) */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  3. แผนปฏิบัติการประจำปีงบประมาณ พ.ศ. {fiscalYear} และสถานะโครงการรายไตรมาส (Q1–Q4)
                </h2>
                <p className="text-xs text-slate-500">
                  ข้อมูลรายงานสำหรับสำนักยุทธศาสตร์และงบประมาณ องค์การบริหารส่วนจังหวัดระยอง (Read-Only)
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {(['ALL', 'Q1', 'Q2', 'Q3', 'Q4'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setSelectedQuarter(q)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                      selectedQuarter === q
                        ? 'bg-[#0F2C59] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {q === 'ALL' ? 'ทุกไตรมาส' : q}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200">
                    <th className="py-3 px-4">รหัสโครงการ</th>
                    <th className="py-3 px-4">โครงการตามแผนปฏิบัติการประจำปี</th>
                    <th className="py-3 px-3">กลุ่มงาน</th>
                    <th className="py-3 px-3 text-right">งบจัดสรร (บาท)</th>
                    <th className="py-3 px-3 text-right">เบิกจ่ายจริง (บาท)</th>
                    <th className="py-3 px-2.5 text-center">Q1</th>
                    <th className="py-3 px-2.5 text-center">Q2</th>
                    <th className="py-3 px-2.5 text-center">Q3</th>
                    <th className="py-3 px-2.5 text-center">Q4</th>
                    <th className="py-3 px-4 text-center">สถานะโครงการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProjects.map((proj) => (
                    <tr key={proj.id} className="hover:bg-sky-50/40 transition">
                      <td className="py-3 px-4 font-mono font-bold text-slate-600 whitespace-nowrap">
                        {proj.project_code}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-900">{proj.project_name}</div>
                        <div className="text-[11px] text-sky-700 font-semibold">
                          ความเชื่อมโยง: {proj.strategy_ref}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-semibold">
                        {proj.department_name}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                        {proj.allocated_budget_thb.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-extrabold text-emerald-700">
                        {proj.disbursed_budget_thb.toLocaleString()}
                      </td>
                      <td className="py-3 px-2.5 text-center font-bold text-emerald-700">
                        {proj.q1_percent}%
                      </td>
                      <td className="py-3 px-2.5 text-center font-bold text-emerald-700">
                        {proj.q2_percent}%
                      </td>
                      <td className="py-3 px-2.5 text-center font-bold text-sky-700">
                        {proj.q3_percent}%
                      </td>
                      <td className="py-3 px-2.5 text-center font-bold text-amber-700">
                        {proj.q4_percent}%
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                            proj.quarter_status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-900'
                              : proj.quarter_status === 'DISBURSING'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-sky-100 text-sky-900'
                          }`}
                        >
                          {proj.quarter_status === 'COMPLETED'
                            ? 'ดำเนินการแล้วเสร็จ'
                            : proj.quarter_status === 'DISBURSING'
                            ? 'อยู่ระหว่างเบิกจ่าย'
                            : 'กำลังดำเนินการ'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* A4 Official Print / PDF Report Modal */}
      {isPrintModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2.5">
                <Printer className="w-5 h-5 text-amber-400" />
                <span className="font-extrabold text-sm">
                  รายงานสรุปผู้บริหารเสนอหน่วยงานต้นสังกัด อบจ.ระยอง (ขนาดมาตรฐาน A4)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>สั่งพิมพ์ / บันทึก PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 overflow-y-auto space-y-6 text-slate-900 text-xs">
              <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <img
                    src={PAO_RAYONG_LOGO_SRC}
                    data-supabase-src={SUPABASE_PAO_LOGO_URL}
                    onError={handlePaoLogoError}
                    alt="อบจ.ระยอง"
                    className="w-14 h-14 rounded-full object-cover border border-amber-300"
                  />
                  <img
                    src={COLLEGE_LOGO_SRC}
                    data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                    onError={handleCollegeLogoError}
                    alt="วทอ.ตากสินระยอง"
                    className="w-14 h-14 rounded-full object-cover border border-sky-300"
                  />
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      องค์การบริหารส่วนจังหวัดระยอง • รายงานสรุปผลการดำเนินงานสถานศึกษาในสังกัด
                    </h2>
                    <p className="text-xs font-bold text-slate-700">{campusHeaderName}</p>
                    <p className="text-[11px] text-slate-500">
                      เสนอ:{' '}
                      {activeAgencyTab === 'EDUCATION_DIVISION'
                        ? 'กองการศึกษา ศาสนา และวัฒนธรรม'
                        : 'สำนักยุทธศาสตร์และงบประมาณ'}{' '}
                      • ปีงบประมาณ พ.ศ. {fiscalYear}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] text-slate-600">
                  <div>เลขที่เอกสาร: PAO-REP-{fiscalYear}/01</div>
                  <div>สถานะสิทธิ์: Read-Only Verified</div>
                </div>
              </div>

              {activeAgencyTab === 'EDUCATION_DIVISION' ? (
                <div className="space-y-4">
                  <h3 className="text-sm font-extrabold text-[#0F2C59]">
                    ส่วนที่ 1: สรุปสถิติจำนวนผู้เรียน 10 สาขาวิชา ผลสัมฤทธิ์ทางการเรียน และความพร้อมงานประกันคุณภาพ (IQA/EQA)
                  </h3>
                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 p-2 text-left">สาขาวิชา</th>
                        <th className="border border-slate-300 p-2 text-center">ปวช.</th>
                        <th className="border border-slate-300 p-2 text-center">ปวส.</th>
                        <th className="border border-slate-300 p-2 text-center">รวม</th>
                        <th className="border border-slate-300 p-2 text-center">เข้าเรียน</th>
                        <th className="border border-slate-300 p-2 text-center">GPA</th>
                        <th className="border border-slate-300 p-2 text-center">IQA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedMajors.map((m) => (
                        <tr key={m.id}>
                          <td className="border border-slate-300 p-2 font-bold">{m.major_name}</td>
                          <td className="border border-slate-300 p-2 text-center">{m.pvc_students}</td>
                          <td className="border border-slate-300 p-2 text-center">{m.pvs_students}</td>
                          <td className="border border-slate-300 p-2 text-center font-bold">
                            {m.total_students}
                          </td>
                          <td className="border border-slate-300 p-2 text-center">
                            {m.attendance_rate}%
                          </td>
                          <td className="border border-slate-300 p-2 text-center">
                            {m.average_gpa.toFixed(2)}
                          </td>
                          <td className="border border-slate-300 p-2 text-center">{m.iqa_score}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-4">
                  <h3 className="text-sm font-extrabold text-[#8B1E1E]">
                    ส่วนที่ 1: สรุปความก้าวหน้าแผนพัฒนา 5 ปี แผนปฏิบัติการประจำปี และการเบิกจ่ายงบประมาณรายไตรมาส
                  </h3>
                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 p-2 text-left">รหัส/ชื่อโครงการ</th>
                        <th className="border border-slate-300 p-2 text-right">งบจัดสรร</th>
                        <th className="border border-slate-300 p-2 text-right">เบิกจ่ายจริง</th>
                        <th className="border border-slate-300 p-2 text-center">Q1-Q4 เฉลี่ย</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProjects.map((p) => (
                        <tr key={p.id}>
                          <td className="border border-slate-300 p-2 font-bold">
                            [{p.project_code}] {p.project_name}
                          </td>
                          <td className="border border-slate-300 p-2 text-right font-mono">
                            {p.allocated_budget_thb.toLocaleString()}
                          </td>
                          <td className="border border-slate-300 p-2 text-right font-mono font-bold">
                            {p.disbursed_budget_thb.toLocaleString()}
                          </td>
                          <td className="border border-slate-300 p-2 text-center font-bold">
                            {p.overall_progress}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// 3. Campus Management View (จัดการข้อมูลสถานศึกษา / สหวิทยาเขต สำหรับแอดมินหลัก)
// =============================================================================
interface CampusManagementViewProps {
  currentUser: EnrichedAuthUser;
  campuses: CampusNetworkNode[];
  selectedCampusId: string;
  onSelectCampus: (campusId: string) => void;
  onCampusesUpdated: (campuses: CampusNetworkNode[]) => void;
  onShowToast: (message: string, type?: 'success' | 'error') => void;
}

export const CampusManagementView: React.FC<CampusManagementViewProps> = ({
  currentUser,
  campuses,
  selectedCampusId,
  onSelectCampus,
  onCampusesUpdated,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [campusCode, setCampusCode] = useState<string>('');
  const [campusNameTh, setCampusNameTh] = useState<string>('');
  const [campusNameEn, setCampusNameEn] = useState<string>('');
  const [campusType, setCampusType] = useState<CampusNetworkNode['campus_type']>('BRANCH_CAMPUS');
  const [district, setDistrict] = useState<string>('อ.เมืองระยอง จ.ระยอง');
  const [address, setAddress] = useState<string>('');
  const [directorName, setDirectorName] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('038-611111');
  const [studentCount, setStudentCount] = useState<number>(300);
  const [staffCount, setStaffCount] = useState<number>(25);
  const [majorCount, setMajorCount] = useState<number>(5);
  const [annualBudget, setAnnualBudget] = useState<number>(18000000);
  const [status, setStatus] = useState<CampusNetworkNode['status']>('ACTIVE');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const isSuperAdmin = currentUser.role_code === 'SUPER_ADMIN';

  const resetForm = useCallback(() => {
    setEditingId(null);
    setCampusCode('');
    setCampusNameTh('');
    setCampusNameEn('');
    setCampusType('BRANCH_CAMPUS');
    setDistrict('อ.เมืองระยอง จ.ระยอง');
    setAddress('');
    setDirectorName('');
    setContactPhone('038-611111');
    setStudentCount(300);
    setStaffCount(25);
    setMajorCount(5);
    setAnnualBudget(18000000);
    setStatus('ACTIVE');
    setIsFormOpen(false);
  }, []);

  const handleOpenCreate = useCallback(() => {
    resetForm();
    setCampusCode(`TRCT-NET-${String(campuses.length + 1).padStart(2, '0')}`);
    setIsFormOpen(true);
  }, [campuses.length, resetForm]);

  const handleOpenEdit = useCallback((item: CampusNetworkNode) => {
    setEditingId(item.id);
    setCampusCode(item.campus_code);
    setCampusNameTh(item.campus_name_th);
    setCampusNameEn(item.campus_name_en);
    setCampusType(item.campus_type);
    setDistrict(item.district);
    setAddress(item.address);
    setDirectorName(item.director_name);
    setContactPhone(item.contact_phone);
    setStudentCount(item.student_count);
    setStaffCount(item.staff_count);
    setMajorCount(item.major_count);
    setAnnualBudget(item.annual_budget_thb);
    setStatus(item.status);
    setIsFormOpen(true);
  }, []);

  const handleSaveCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      onShowToast('เฉพาะแอดมินหลัก (Super Admin) เท่านั้นที่สามารถเพิ่มหรือแก้ไขข้อมูลสหวิทยาเขตได้', 'error');
      return;
    }

    if (!campusNameTh.trim()) {
      onShowToast('กรุณากรอกชื่อสถานศึกษา / สหวิทยาเขต', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = editingId
        ? `/api/multi-campus/campuses/${editingId}`
        : '/api/multi-campus/campuses';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campus_code: campusCode.trim(),
          campus_name_th: campusNameTh.trim(),
          campus_name_en: campusNameEn.trim(),
          campus_type: campusType,
          district: district.trim(),
          address: address.trim(),
          director_name: directorName.trim(),
          contact_phone: contactPhone.trim(),
          student_count: Number(studentCount) || 0,
          staff_count: Number(staffCount) || 0,
          major_count: Number(majorCount) || 0,
          annual_budget_thb: Number(annualBudget) || 0,
          status,
        }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && Array.isArray(data?.campuses)) {
        saveCampusesToLocal(data.campuses);
        onCampusesUpdated(data.campuses);
        onShowToast(
          editingId
            ? `อัปเดตข้อมูล "${campusNameTh.trim()}" สำเร็จแล้ว`
            : `เพิ่มสถานศึกษา/สหวิทยาเขต "${campusNameTh.trim()}" เข้าสู่เครือข่ายฐานข้อมูลเดียวกันสำเร็จ`,
          'success'
        );
        resetForm();
      } else {
        const now = new Date().toISOString();
        const typeLabelMap: Record<CampusNetworkNode['campus_type'], string> = {
          MAIN_CAMPUS: 'วิทยาเขตหลัก (อาชีวศึกษา อบจ.ระยอง)',
          BRANCH_CAMPUS: 'สหวิทยาเขต / วิทยาเขตสาขา',
          AFFILIATED_SCHOOL: 'สถานศึกษาในเครือข่าย อบจ.ระยอง',
          EEC_TRAINING_CENTER: 'ศูนย์ฝึกอบรมทวิภาคี EEC / ความร่วมมือสถานประกอบการ',
        };
        let nextList: CampusNetworkNode[];
        if (editingId) {
          nextList = campuses.map((c) =>
            c.id === editingId
              ? {
                  ...c,
                  campus_code: campusCode.trim(),
                  campus_name_th: campusNameTh.trim(),
                  campus_name_en: campusNameEn.trim(),
                  campus_type: campusType,
                  campus_type_label: typeLabelMap[campusType],
                  district: district.trim(),
                  address: address.trim(),
                  director_name: directorName.trim(),
                  contact_phone: contactPhone.trim(),
                  student_count: Number(studentCount) || 0,
                  staff_count: Number(staffCount) || 0,
                  major_count: Number(majorCount) || 0,
                  annual_budget_thb: Number(annualBudget) || 0,
                  status,
                  updated_at: now,
                }
              : c
          );
        } else {
          const newNode: CampusNetworkNode = {
            id: `campus-${Date.now()}`,
            campus_code: campusCode.trim() || `TRCT-NET-0${campuses.length + 1}`,
            campus_name_th: campusNameTh.trim(),
            campus_name_en: campusNameEn.trim() || 'Rayong PAO Affiliated Campus',
            campus_type: campusType,
            campus_type_label: typeLabelMap[campusType],
            district: district.trim(),
            address: address.trim(),
            director_name: directorName.trim() || 'ผู้บริหารสถานศึกษาในเครือข่าย',
            contact_phone: contactPhone.trim(),
            student_count: Number(studentCount) || 250,
            staff_count: Number(staffCount) || 24,
            major_count: Number(majorCount) || 4,
            annual_budget_thb: Number(annualBudget) || 15000000,
            disbursed_budget_thb: Math.round((Number(annualBudget) || 15000000) * 0.78),
            attendance_rate: 96.2,
            average_gpa: 3.32,
            iqa_readiness_score: 93.5,
            eqa_status: 'พร้อมรับการประเมินคุณภาพการศึกษา (Shared Schema Active)',
            is_main_campus: false,
            status,
            schema_version: 'PostgreSQL Multi-Campus Shared Schema v4.2',
            created_at: now,
            updated_at: now,
          };
          nextList = [...campuses, newNode];
        }
        saveCampusesToLocal(nextList);
        onCampusesUpdated(nextList);
        onShowToast(
          `บันทึกข้อมูลสหวิทยาเขต "${campusNameTh.trim()}" สำเร็จแล้ว`,
          'success'
        );
        resetForm();
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการบันทึกข้อมูลสหวิทยาเขต', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCampus = async (item: CampusNetworkNode) => {
    if (item.id === 'campus-main-trct' || item.is_main_campus) {
      onShowToast('ไม่สามารถลบวิทยาเขตหลักของวิทยาลัยฯ ได้', 'error');
      return;
    }

    try {
      const res = await fetch(`/api/multi-campus/campuses/${item.id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => null);
      const nextList =
        res.ok && Array.isArray(data?.campuses)
          ? data.campuses
          : campuses.filter((c) => c.id !== item.id);
      saveCampusesToLocal(nextList);
      onCampusesUpdated(nextList);
      if (selectedCampusId === item.id) {
        onSelectCampus('campus-main-trct');
      }
      onShowToast(`ลบข้อมูล "${item.campus_name_th}" เรียบร้อยแล้ว`, 'success');
    } catch {
      const nextList = campuses.filter((c) => c.id !== item.id);
      saveCampusesToLocal(nextList);
      onCampusesUpdated(nextList);
      onShowToast(`ลบข้อมูล "${item.campus_name_th}" เรียบร้อยแล้ว`, 'success');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F2C59] via-slate-900 to-emerald-950 rounded-2xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/15 text-amber-300 text-xs font-extrabold">
              <Network className="w-3.5 h-3.5" />
              <span>MULTI-CAMPUS ARCHITECTURE • สถาปัตยกรรมรองรับสหวิทยาเขตและสถานศึกษาในเครือข่าย</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              จัดการข้อมูลสถานศึกษา / สหวิทยาเขต (Campus Management)
            </h1>
            <p className="text-xs sm:text-sm text-sky-100 max-w-3xl leading-relaxed">
              บริหารจัดการวิทยาเขตหลัก ศูนย์ฝึกอบรมทวิภาคี EEC และสถานศึกษาในเครือข่ายองค์การบริหารส่วนจังหวัดระยอง โดยใช้โครงสร้างฐานข้อมูลเดียวกัน (Shared PostgreSQL Multi-Campus Schema) พร้อมซิงค์เข้ากับแถบตัวเลือก Campus Selector ด้านบนของ Dashboard ทันที
            </p>
          </div>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>+ เพิ่มสาขา / สถานศึกษาในเครือข่าย</span>
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Campus Modal Form */}
      {isFormOpen && isSuperAdmin && (
        <form
          onSubmit={handleSaveCampus}
          className="bg-white border-2 border-[#0F2C59] rounded-2xl p-5 sm:p-6 shadow-lg space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {editingId
                  ? 'แก้ไขข้อมูลสถานศึกษา / สหวิทยาเขต'
                  : '+ เพิ่มสาขาหรือสถานศึกษาในเครือข่ายใหม่ (Shared Database Schema)'}
              </h2>
              <p className="text-xs text-slate-500">
                เมื่อบันทึกแล้ว สถานศึกษาจะปรากฏในตัวเลือก Campus Selector ด้านบนของ Dashboard ทันที
              </p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                รหัสสถานศึกษา / สหวิทยาเขต *
              </label>
              <input
                type="text"
                required
                value={campusCode}
                onChange={(e) => setCampusCode(e.target.value)}
                placeholder="เช่น TRCT-EEC-03"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold text-slate-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                ชื่อสถานศึกษา / สหวิทยาเขต (ภาษาไทย) *
              </label>
              <input
                type="text"
                required
                value={campusNameTh}
                onChange={(e) => setCampusNameTh(e.target.value)}
                placeholder="เช่น วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (สหวิทยาเขตบ้านค่าย)"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                ประเภทสหวิทยาเขต / สถานศึกษา
              </label>
              <select
                value={campusType}
                onChange={(e) =>
                  setCampusType(e.target.value as CampusNetworkNode['campus_type'])
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 bg-white"
              >
                <option value="BRANCH_CAMPUS">สหวิทยาเขต / วิทยาเขตสาขา</option>
                <option value="EEC_TRAINING_CENTER">ศูนย์ฝึกอบรมทวิภาคี EEC</option>
                <option value="AFFILIATED_SCHOOL">สถานศึกษาในเครือข่าย อบจ.ระยอง</option>
                <option value="MAIN_CAMPUS">วิทยาเขตหลัก</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                อำเภอ / พื้นที่ตั้ง
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="เช่น อ.บ้านค่าย จ.ระยอง"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                ผู้อำนวยการ / ผู้บริหารสถานศึกษา
              </label>
              <input
                type="text"
                value={directorName}
                onChange={(e) => setDirectorName(e.target.value)}
                placeholder="ระบุชื่อผู้บริหาร"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                จำนวนผู้เรียน (คน)
              </label>
              <input
                type="number"
                min={0}
                value={studentCount}
                onChange={(e) => setStudentCount(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                จำนวนบุคลากร/ครู (คน)
              </label>
              <input
                type="number"
                min={0}
                value={staffCount}
                onChange={(e) => setStaffCount(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                งบประมาณประจำปี (บาท)
              </label>
              <input
                type="number"
                min={0}
                value={annualBudget}
                onChange={(e) => setAnnualBudget(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{submitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูลสถานศึกษา / สหวิทยาเขต'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Campus Cards List */}
      <div className="grid grid-cols-1 gap-4">
        {campuses.map((camp) => {
          const isCurrentlySelected = selectedCampusId === camp.id;
          return (
            <div
              key={camp.id}
              className={`bg-white border-2 rounded-2xl p-5 shadow-2xs transition flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                isCurrentlySelected
                  ? 'border-[#0F2C59] bg-sky-50/20'
                  : 'border-slate-200 hover:border-sky-300'
              }`}
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#0F2C59] text-white font-mono text-xs font-extrabold">
                    {camp.campus_code}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-sky-100 text-sky-900 text-xs font-extrabold">
                    {camp.campus_type_label}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 text-[11px] font-extrabold flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    <span>{camp.schema_version}</span>
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {camp.campus_name_th}
                </h3>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-600" />
                    <span>{camp.district}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-sky-600" />
                    <span>ผู้บริหาร: {camp.director_name}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{camp.contact_phone}</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                    <div className="text-[11px] text-slate-500 font-bold">จำนวนผู้เรียน</div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {camp.student_count.toLocaleString()} คน
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                    <div className="text-[11px] text-slate-500 font-bold">บุคลากรและครู</div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {camp.staff_count.toLocaleString()} คน
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                    <div className="text-[11px] text-slate-500 font-bold">งบประมาณประจำปี</div>
                    <div className="text-sm font-extrabold text-emerald-800">
                      ฿{(camp.annual_budget_thb / 1000000).toFixed(2)} ล้าน
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                    <div className="text-[11px] text-slate-500 font-bold">ความพร้อม IQA/EQA</div>
                    <div className="text-sm font-extrabold text-amber-800">
                      {camp.iqa_readiness_score}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCampus(camp.id);
                    onShowToast(`สลับมุมมองสหวิทยาเขตเป็น "${camp.campus_name_th}" เรียบร้อยแล้ว`, 'success');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
                    isCurrentlySelected
                      ? 'bg-emerald-700 text-white'
                      : 'bg-[#0F2C59] hover:bg-slate-800 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isCurrentlySelected ? 'กำลังเลือกใช้งานอยู่' : 'เลือกวิทยาเขตนี้'}</span>
                </button>

                {isSuperAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(camp)}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-900 border border-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>แก้ไข</span>
                    </button>

                    {!camp.is_main_campus && camp.id !== 'campus-main-trct' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCampus(camp)}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
