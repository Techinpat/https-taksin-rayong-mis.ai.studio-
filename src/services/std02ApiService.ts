/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Std 02 (ศธ.02 - VEC Central System) API Connector & Schema Transformation Engine
 */

import type {
  Std02ApiConfig,
  Std02StudentMapping,
  Std02SyncJob,
  Std02EndpointSpec,
  Std02DatasetType
} from '../types/std02Schema.ts';
import type { StudentAdmissionRecord, CourseGradeRecord } from '../types/phase3Schema.ts';
import {
  getEnvString,
  getEnvStringOrDefault,
  isEnvExplicitlyDisabled
} from '../utils/envHelper.ts';

const std02BaseUrlEnv = getEnvString('STD02_API_BASE_URL');
const std02SchoolCodeEnv = getEnvStringOrDefault('STD02_SCHOOL_CODE', '2111012101');
const std02ClientIdEnv = getEnvString('STD02_CLIENT_ID');
const std02ClientSecretEnv = getEnvString('STD02_CLIENT_SECRET');
export const isStd02IntegrationSkipped =
  isEnvExplicitlyDisabled('STD02_API_BASE_URL') ||
  isEnvExplicitlyDisabled('STD02_CLIENT_ID') ||
  isEnvExplicitlyDisabled('STD02_CLIENT_SECRET') ||
  isEnvExplicitlyDisabled('STD02_SCHOOL_CODE');

export const initialStd02Config: Std02ApiConfig = {
  school_code: std02SchoolCodeEnv,
  school_name_th: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
  api_base_url: isStd02IntegrationSkipped
    ? 'https://sandbox-std02.local/v2'
    : std02BaseUrlEnv || 'https://api-std02.vec.go.th/v2',
  auth_type: 'OAUTH2_CLIENT_CREDENTIALS',
  client_id: isStd02IntegrationSkipped
    ? 'sandbox-disabled'
    : std02ClientIdEnv || 'vec-pao-rayong-2111012101',
  client_secret_masked: std02ClientSecretEnv
    ? maskSecretValue(std02ClientSecretEnv, 'vec_sec_')
    : 'vec_sec_••••••••••••••••9a4f',
  webhook_secret_masked: 'whsec_••••••••••••••••c82b',
  sync_mode: 'BIDIRECTIONAL',
  auto_sync_enabled: !isStd02IntegrationSkipped,
  auto_sync_cron: '0 */6 * * *',
  tls_verify: true,
  sandbox_fallback: true,
  connection_status: isStd02IntegrationSkipped ? 'SANDBOX_MODE' : 'CONNECTED',
  last_heartbeat_at: new Date().toISOString(),
  last_latency_ms: isStd02IntegrationSkipped ? 0 : 42,
  last_token_expires_at: new Date(Date.now() + 3600 * 1000).toISOString()
};

export const initialStd02Mappings: Std02StudentMapping[] = [
  {
    student_code: '6720901001',
    std02_id: 'STD02-67-2111012101-0001',
    citizen_id_masked: '1-2199-XXXXX-01',
    full_name: 'นายกิตติภูมิ ทรัพย์เจริญ',
    curriculum_code: '20101-2567',
    branch_code: '20101-01 (ยานยนต์ไฟฟ้า EV)',
    academic_year: 2567,
    semester: '2',
    sync_status: 'SYNCED',
    last_synced_at: new Date(Date.now() - 1800 * 1000).toISOString()
  },
  {
    student_code: '6720901002',
    std02_id: 'STD02-67-2111012101-0002',
    citizen_id_masked: '1-2199-XXXXX-42',
    full_name: 'นางสาวธันย์ชนก ศรีระยอง',
    curriculum_code: '30101-2567',
    branch_code: '30101-04 (AI & Cloud)',
    academic_year: 2567,
    semester: '2',
    sync_status: 'SYNCED',
    last_synced_at: new Date(Date.now() - 1800 * 1000).toISOString()
  },
  {
    student_code: '6720101015',
    std02_id: 'STD02-67-2111012101-0015',
    citizen_id_masked: '1-2199-XXXXX-15',
    full_name: 'นายภาณุพงศ์ รักชาติ',
    curriculum_code: '20102-2567',
    branch_code: '20102-02 (แมคคาทรอนิกส์)',
    academic_year: 2567,
    semester: '2',
    sync_status: 'PENDING_PUSH',
    last_synced_at: new Date(Date.now() - 86400 * 1000).toISOString()
  }
];

export const initialStd02SyncJobs: Std02SyncJob[] = [
  {
    id: 'job-std02-01',
    job_code: 'SYNC-STD02-2567-088',
    direction: 'PUSH_TO_STD02',
    dataset_type: 'GRADES',
    endpoint_called: 'POST /v2/schools/2111012101/grades/batch',
    http_status: 200,
    records_processed: 48,
    records_succeeded: 48,
    records_failed: 0,
    status: 'SUCCESS',
    duration_ms: 184,
    executed_by: 'ระบบอัตโนมัติ (Scheduled Cron)',
    executed_at: new Date(Date.now() - 3600 * 1000).toISOString(),
    payload_preview: {
      school_code: '2111012101',
      academic_year: '2567',
      semester: '2',
      batch_count: 48,
      schema: 'vec-std02-grade-v2.4'
    }
  },
  {
    id: 'job-std02-02',
    job_code: 'SYNC-STD02-2567-087',
    direction: 'PULL_FROM_STD02',
    dataset_type: 'CURRICULUM',
    endpoint_called: 'GET /v2/curriculums?year=2567&zone=EEC',
    http_status: 200,
    records_processed: 7,
    records_succeeded: 7,
    records_failed: 0,
    status: 'SUCCESS',
    duration_ms: 96,
    executed_by: 'ดร.สมเกียรติ สว่างอารมณ์',
    executed_at: new Date(Date.now() - 7200 * 1000).toISOString(),
    payload_preview: {
      curriculum_year: 2567,
      programs_synced: 7,
      standard: 'หลักสูตรอาชีวศึกษา พ.ศ. 2567'
    }
  }
];

export const std02EndpointCatalog: Std02EndpointSpec[] = [
  {
    method: 'POST',
    path: '/v2/oauth/token',
    description_th: 'ขอ Access Token (OAuth 2.0 Client Credentials) สำหรับยืนยันตัวตนสถานศึกษา',
    schema_version: 'RFC-6749',
    last_status: 200
  },
  {
    method: 'GET',
    path: '/v2/schools/{school_code}/students',
    description_th: 'ดึงข้อมูลทะเบียนประวัตินักศึกษา และตรวจสอบสถานะการย้าย/พ้นสภาพจากส่วนกลาง ศธ.02',
    schema_version: 'VEC-STD-2.4',
    last_status: 200
  },
  {
    method: 'POST',
    path: '/v2/schools/{school_code}/students/enroll',
    description_th: 'ส่งข้อมูลการขึ้นทะเบียนผู้เรียนใหม่เพื่อออกเลขประจำตัว ศธ.02 อัตโนมัติ',
    schema_version: 'VEC-STD-2.4',
    last_status: 201
  },
  {
    method: 'POST',
    path: '/v2/schools/{school_code}/grades/batch',
    description_th: 'นำส่งผลการเรียนรายวิชา (e-Grading) พร้อมรหัส มส / ขร ตามระเบียบวัดผลฯ สอศ.',
    schema_version: 'VEC-GRD-2.4',
    last_status: 200
  },
  {
    method: 'GET',
    path: '/v2/curriculums/vocational-2567',
    description_th: 'ซิงค์โครงสร้างรายวิชาและรหัสมาตรฐานสมรรถนะหลักสูตร ปวช./ปวส. 2567',
    schema_version: 'VEC-CUR-2.4',
    last_status: 200
  },
  {
    method: 'POST',
    path: '/v2/schools/{school_code}/transcripts/ro01',
    description_th: 'ขอรับรองรหัสตรวจสอบเอกสาร รบ.1 / ศธ.02 ฉบับดิจิทัล (QR Verification)',
    schema_version: 'VEC-TRN-2.4',
    last_status: 200
  }
];

export function buildStd02ExportPayload(
  config: Std02ApiConfig,
  admissions: StudentAdmissionRecord[],
  grades: CourseGradeRecord[]
) {
  return {
    schema_standard: 'MOE-VEC-STD02-OPENAPI-V2',
    exported_at: new Date().toISOString(),
    school_profile: {
      school_code: config.school_code,
      school_name_th: config.school_name_th,
      affiliation: 'องค์การบริหารส่วนจังหวัดระยอง',
      province_code: '21'
    },
    academic_term: {
      academic_year: 2567,
      semester: 2
    },
    students_registry: admissions.map((a) => ({
      std02_student_code: a.std02_registered_code || a.application_no,
      citizen_id_masked: a.citizen_id_masked,
      full_name: a.full_name,
      vocational_level: a.applied_level,
      branch_name: a.applied_branch,
      previous_gpa: a.gpa_previous,
      enrollment_status: a.status
    })),
    course_grades: grades.map((g) => ({
      std02_student_code: g.student_code,
      student_name: g.student_name,
      classroom: g.classroom,
      subject_code: g.course_code,
      subject_name: g.course_name,
      attendance_percentage: g.attendance_percent,
      midterm_score: g.score_midterm,
      final_score: g.score_final,
      practical_score: g.score_practical,
      total_score: g.total_score,
      final_grade: g.grade_letter,
      ms_ineligible_flag: g.is_ms
    }))
  };
}

export function buildStd02CsvString(
  config: Std02ApiConfig,
  admissions: StudentAdmissionRecord[],
  grades: CourseGradeRecord[]
): string {
  const header = [
    'SCHOOL_CODE',
    'ACADEMIC_YEAR',
    'SEMESTER',
    'STD02_STUDENT_CODE',
    'STUDENT_NAME',
    'COURSE_CODE',
    'COURSE_NAME',
    'ATTENDANCE_PCT',
    'TOTAL_SCORE',
    'GRADE_LETTER',
    'MS_FLAG'
  ].join(',');

  const rows = grades.map((g) => {
    const matchedAdm = admissions.find((a) => a.std02_registered_code === g.student_code);
    const safeName = `"${(g.student_name || matchedAdm?.full_name || '').replace(/"/g, '""')}"`;
    const safeCourse = `"${g.course_name.replace(/"/g, '""')}"`;
    return [
      config.school_code,
      '2567',
      '2',
      g.student_code,
      safeName,
      g.course_code,
      safeCourse,
      g.attendance_percent.toFixed(1),
      g.total_score,
      g.grade_letter,
      g.is_ms ? '1' : '0'
    ].join(',');
  });

  // Add UTF-8 BOM for Microsoft Excel Thai character compatibility
  return '\uFEFF' + [header, ...rows].join('\r\n');
}

export function maskSecretValue(rawSecret: string, prefix = 'vec_sec_'): string {
  if (!rawSecret || rawSecret.length < 6) return `${prefix}••••••••••••`;
  const tail = rawSecret.slice(-4);
  return `${prefix}••••••••••••${tail}`;
}

export function getStd02DatasetLabel(dataset: Std02DatasetType): string {
  switch (dataset) {
    case 'STUDENTS':
      return 'ทะเบียนประวัตินักศึกษา (Student Registry)';
    case 'GRADES':
      return 'ผลการเรียนรายวิชา (e-Grading & มส)';
    case 'CURRICULUM':
      return 'โครงสร้างหลักสูตร สอศ. 2567';
    case 'GRADUATION_RO_01':
      return 'ใบแสดงผลการเรียน รบ.1 / จบการศึกษา';
    default:
      return dataset;
  }
}
