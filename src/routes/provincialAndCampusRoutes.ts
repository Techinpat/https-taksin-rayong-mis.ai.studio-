import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser,
} from '../db/pgRepository.ts';
import type { SystemAuditLog } from '../types/schema.ts';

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
  eqa_readiness: 'ดีเยี่ยม (พร้อมรับการประเมิน)' | 'ดีมาก (เอกสารครบถ้วน)' | 'กำลังดำเนินการ';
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

export interface ProvincialCampusRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
}

const CAMPUS_NETWORK_SETTING_KEY = 'trct_multi_campus_network_v1';

export const DEFAULT_CAMPUS_NODES: CampusNetworkNode[] = [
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

export const DEFAULT_10_MAJORS_STATS: ProvincialMajorStatItem[] = [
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

export const DEFAULT_FIVE_YEAR_STRATEGIC_GOALS: StrategicFiveYearGoal[] = [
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

export const DEFAULT_QUARTERLY_PROJECTS: QuarterlyProjectBudgetItem[] = [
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

async function loadCampusNodes(): Promise<CampusNetworkNode[]> {
  try {
    const raw = await dbGetSetting<CampusNetworkNode[] | string | null>(
      CAMPUS_NETWORK_SETTING_KEY,
      null
    );
    if (raw) {
      const parsed: CampusNetworkNode[] =
        typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hasMain = parsed.some((c) => c.id === 'campus-main-trct');
        if (!hasMain) {
          const merged = [DEFAULT_CAMPUS_NODES[0], ...parsed];
          await dbSetSetting(CAMPUS_NETWORK_SETTING_KEY, merged);
          return merged;
        }
        return parsed;
      }
    }
  } catch (err) {
    console.error('[provincialAndCampusRoutes] Failed to load campuses:', err);
  }
  await dbSetSetting(CAMPUS_NETWORK_SETTING_KEY, DEFAULT_CAMPUS_NODES).catch(() => {});
  return DEFAULT_CAMPUS_NODES;
}

async function saveCampusNodes(items: CampusNetworkNode[]): Promise<void> {
  await dbSetSetting(CAMPUS_NETWORK_SETTING_KEY, items);
}

export function createProvincialAndCampusRouter(deps: ProvincialCampusRouterDeps) {
  const router = Router();

  // GET /api/multi-campus/state
  router.get('/multi-campus/state', async (_req: Request, res: Response) => {
    try {
      const campuses = await loadCampusNodes();
      return res.json({
        success: true,
        status: 'ok',
        campuses,
        majors_stats: DEFAULT_10_MAJORS_STATS,
        five_year_goals: DEFAULT_FIVE_YEAR_STRATEGIC_GOALS,
        quarterly_projects: DEFAULT_QUARTERLY_PROJECTS,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถโหลดข้อมูลสหวิทยาเขตและรายงานต้นสังกัดได้',
      });
    }
  });

  // POST /api/multi-campus/campuses (Super Admin Only)
  router.post('/multi-campus/campuses', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!user || user.role_code !== 'SUPER_ADMIN') {
        return res.status(403).json({
          success: false,
          error:
            'เฉพาะแอดมินหลัก (Super Admin) เท่านั้นที่สามารถเพิ่มหรือจัดการข้อมูลสถานศึกษา / สหวิทยาเขตในเครือข่ายได้',
        });
      }

      const {
        campus_code,
        campus_name_th,
        campus_name_en,
        campus_type,
        district,
        address,
        director_name,
        contact_phone,
        student_count,
        staff_count,
        major_count,
        annual_budget_thb,
        disbursed_budget_thb,
        status,
      } = req.body || {};

      if (!campus_name_th || !String(campus_name_th).trim()) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุชื่อสถานศึกษา / สหวิทยาเขต',
        });
      }

      const campuses = await loadCampusNodes();
      const now = new Date().toISOString();
      const typeVal: CampusNetworkNode['campus_type'] =
        campus_type === 'BRANCH_CAMPUS' ||
        campus_type === 'AFFILIATED_SCHOOL' ||
        campus_type === 'EEC_TRAINING_CENTER'
          ? campus_type
          : 'BRANCH_CAMPUS';

      const typeLabelMap: Record<CampusNetworkNode['campus_type'], string> = {
        MAIN_CAMPUS: 'วิทยาเขตหลัก (อาชีวศึกษา อบจ.ระยอง)',
        BRANCH_CAMPUS: 'สหวิทยาเขต / วิทยาเขตสาขา',
        AFFILIATED_SCHOOL: 'สถานศึกษาในเครือข่าย อบจ.ระยอง',
        EEC_TRAINING_CENTER: 'ศูนย์ฝึกอบรมทวิภาคี EEC / ความร่วมมือสถานประกอบการ',
      };

      const allocBudget = Number(annual_budget_thb) || 15000000;
      const disbBudget =
        disbursed_budget_thb !== undefined
          ? Number(disbursed_budget_thb)
          : Math.round(allocBudget * 0.78);

      const newCampus: CampusNetworkNode = {
        id: `campus-${Date.now()}`,
        campus_code:
          campus_code && String(campus_code).trim()
            ? String(campus_code).trim().toUpperCase()
            : `TRCT-NET-${String(campuses.length + 1).padStart(2, '0')}`,
        campus_name_th: String(campus_name_th).trim(),
        campus_name_en:
          campus_name_en && String(campus_name_en).trim()
            ? String(campus_name_en).trim()
            : 'Rayong PAO Affiliated Educational Campus',
        campus_type: typeVal,
        campus_type_label: typeLabelMap[typeVal],
        district:
          district && String(district).trim()
            ? String(district).trim()
            : 'อ.เมืองระยอง จ.ระยอง',
        address:
          address && String(address).trim()
            ? String(address).trim()
            : 'จังหวัดระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง',
        director_name:
          director_name && String(director_name).trim()
            ? String(director_name).trim()
            : 'ผู้บริหารสถานศึกษาในเครือข่าย',
        contact_phone:
          contact_phone && String(contact_phone).trim()
            ? String(contact_phone).trim()
            : '038-611111',
        student_count: Number(student_count) || 250,
        staff_count: Number(staff_count) || 24,
        major_count: Number(major_count) || 4,
        annual_budget_thb: allocBudget,
        disbursed_budget_thb: disbBudget,
        attendance_rate: 96.2,
        average_gpa: 3.31,
        iqa_readiness_score: 93.0,
        eqa_status: 'พร้อมรับการประเมินคุณภาพการศึกษา (Shared Schema Active)',
        is_main_campus: false,
        status:
          status === 'PLANNING' || status === 'MAINTENANCE' ? status : 'ACTIVE',
        schema_version: 'PostgreSQL Multi-Campus Shared Schema v4.2',
        created_at: now,
        updated_at: now,
      };

      const updated = [...campuses, newCampus];
      await saveCampusNodes(updated);

      await deps
        .addAuditLog({
          id: `log-campus-add-${Date.now()}`,
          user_id: user.id,
          user_name: user.full_name,
          user_role: user.role_code,
          action: 'CREATE_CAMPUS_NODE',
          target_type: 'CONFIG_UPDATE',
          target_id: newCampus.id,
          details: {
            campus_code: newCampus.campus_code,
            campus_name_th: newCampus.campus_name_th,
            campus_type: newCampus.campus_type,
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: now,
        })
        .catch(() => {});

      return res.json({
        success: true,
        status: 'ok',
        campus: newCampus,
        campuses: updated,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถบันทึกข้อมูลสถานศึกษา / สหวิทยาเขตได้',
      });
    }
  });

  // PUT /api/multi-campus/campuses/:id (Super Admin Only)
  router.put('/multi-campus/campuses/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!user || user.role_code !== 'SUPER_ADMIN') {
        return res.status(403).json({
          success: false,
          error: 'เฉพาะแอดมินหลัก (Super Admin) เท่านั้นที่สามารถแก้ไขข้อมูลสหวิทยาเขตได้',
        });
      }

      const targetId = String(req.params.id || '').trim();
      const campuses = await loadCampusNodes();
      const idx = campuses.findIndex((c) => c.id === targetId);
      if (idx === -1) {
        return res.status(404).json({
          success: false,
          error: 'ไม่พบข้อมูลสถานศึกษา / สหวิทยาเขตที่ต้องการแก้ไข',
        });
      }

      const existing = campuses[idx];
      const body = req.body || {};
      const now = new Date().toISOString();

      const updatedNode: CampusNetworkNode = {
        ...existing,
        campus_code: body.campus_code ? String(body.campus_code).trim() : existing.campus_code,
        campus_name_th: body.campus_name_th
          ? String(body.campus_name_th).trim()
          : existing.campus_name_th,
        campus_name_en:
          body.campus_name_en !== undefined
            ? String(body.campus_name_en).trim()
            : existing.campus_name_en,
        district: body.district ? String(body.district).trim() : existing.district,
        address: body.address ? String(body.address).trim() : existing.address,
        director_name: body.director_name
          ? String(body.director_name).trim()
          : existing.director_name,
        contact_phone: body.contact_phone
          ? String(body.contact_phone).trim()
          : existing.contact_phone,
        student_count:
          body.student_count !== undefined
            ? Number(body.student_count)
            : existing.student_count,
        staff_count:
          body.staff_count !== undefined ? Number(body.staff_count) : existing.staff_count,
        major_count:
          body.major_count !== undefined ? Number(body.major_count) : existing.major_count,
        annual_budget_thb:
          body.annual_budget_thb !== undefined
            ? Number(body.annual_budget_thb)
            : existing.annual_budget_thb,
        disbursed_budget_thb:
          body.disbursed_budget_thb !== undefined
            ? Number(body.disbursed_budget_thb)
            : existing.disbursed_budget_thb,
        status:
          body.status === 'ACTIVE' ||
          body.status === 'PLANNING' ||
          body.status === 'MAINTENANCE'
            ? body.status
            : existing.status,
        updated_at: now,
      };

      const updatedList = [...campuses];
      updatedList[idx] = updatedNode;
      await saveCampusNodes(updatedList);

      return res.json({
        success: true,
        status: 'ok',
        campus: updatedNode,
        campuses: updatedList,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถอัปเดตข้อมูลสถานศึกษา / สหวิทยาเขตได้',
      });
    }
  });

  // DELETE /api/multi-campus/campuses/:id (Super Admin Only)
  router.delete('/multi-campus/campuses/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!user || user.role_code !== 'SUPER_ADMIN') {
        return res.status(403).json({
          success: false,
          error: 'เฉพาะแอดมินหลัก (Super Admin) เท่านั้นที่สามารถลบสหวิทยาเขตได้',
        });
      }

      const targetId = String(req.params.id || '').trim();
      if (targetId === 'campus-main-trct') {
        return res.status(400).json({
          success: false,
          error: 'ไม่สามารถลบวิทยาเขตหลัก (วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง) ได้',
        });
      }

      const campuses = await loadCampusNodes();
      const filtered = campuses.filter((c) => c.id !== targetId);
      await saveCampusNodes(filtered);

      return res.json({
        success: true,
        status: 'ok',
        campuses: filtered,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถลบข้อมูลสถานศึกษา / สหวิทยาเขตได้',
      });
    }
  });

  return router;
}
