/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education (TRCT MIS)
 * Subject Classroom & Academic Measurement API Routes:
 * - 5-Part Score Breakdown & Grade Lock Protocol (Measurement Office Verification)
 * - 16-Indicator Teacher & Advisor Evaluation System (Mandatory Evaluation Lockout + Mean/S.D. Report)
 * - Period Attendance, Assignments & Rubric Grading with Telegram/LINE Notifications
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  dbListStudents,
  dbAddNotification,
  dbInsertTaskNotification,
  dbAddAuditLog,
  type EnrichedUser
} from '../db/pgRepository.ts';

interface AuthedRequest extends Request {
  authUser?: EnrichedUser | null;
}

/**
 * 5-Part Score Breakdown (บังคับผลรวม = 100 คะแนนเต็ม):
 * 1. homework  (งาน/การบ้าน)
 * 2. quiz      (ทดสอบย่อย)
 * 3. affective (จิตพิสัย)
 * 4. midterm   (สอบกลางภาค)
 * 5. final     (สอบปลายภาค)
 */
export interface GradeWeights5Part {
  homework: number;
  quiz: number;
  affective: number;
  midterm: number;
  final: number;
}

export interface GradeLockHistoryEntry {
  id: string;
  action: 'LOCK' | 'UNLOCK';
  actor_name: string;
  actor_role: string;
  timestamp: string;
  note: string;
}

export interface ClassroomStudent {
  id: string;
  student_code: string;
  full_name: string;
  class_room: string;
  parent_name?: string;
  parent_contact?: string;
  scores: {
    homework: number;
    quiz: number;
    affective: number;
    affective_manual?: number | null;
    midterm: number;
    final: number;
  };
}

export type AttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE'
  | 'PERSONAL_LEAVE'
  | 'SICK_LEAVE'
  | 'ACTIVITY';

export interface AttendanceSession {
  id: string;
  course_id: string;
  date: string; // YYYY-MM-DD
  period_no: number; // 1..8
  topic: string;
  recorded_by: string;
  recorded_at: string;
  updated_at?: string;
  records: Record<string, AttendanceStatus>; // student_code -> status
}

export interface RubricCriterion {
  id: string;
  title: string;
  description: string;
  max_score: number;
}

export type AssignmentCategory = 'homework' | 'quiz' | 'worksheets' | 'exercises' | 'project';

export interface ClassroomAssignment {
  id: string;
  course_id: string;
  title: string;
  description: string;
  category: AssignmentCategory;
  due_at: string;
  max_score: number;
  rubric: RubricCriterion[];
  created_by: string;
  created_at: string;
}

export type SubmissionStatus =
  | 'NOT_SUBMITTED'
  | 'SUBMITTED'
  | 'LATE_SUBMITTED'
  | 'REVISION_REQUESTED'
  | 'GRADED';

export interface ClassroomSubmission {
  id: string;
  course_id: string;
  assignment_id: string;
  student_code: string;
  student_name: string;
  status: SubmissionStatus;
  submitted_at?: string;
  file_name?: string;
  file_type?: string;
  file_size_bytes?: number;
  file_data_url?: string;
  external_link?: string;
  student_note?: string;
  rubric_scores?: Record<string, number>;
  total_score?: number;
  teacher_feedback?: string;
  graded_by?: string;
  graded_at?: string;
  revision_count?: number;
}

export interface ClassroomCourse {
  id: string;
  course_code: string;
  course_name: string;
  class_level: string;
  credits: number;
  semester: string;
  teacher_name: string;
  teacher_id?: string;
  weights: GradeWeights5Part;
  grade_lock_status: 'UNLOCKED' | 'LOCKED';
  grade_locked_at?: string | null;
  grade_locked_by?: string | null;
  grade_unlocked_at?: string | null;
  grade_unlocked_by?: string | null;
  grade_lock_history: GradeLockHistoryEntry[];
  students: ClassroomStudent[];
  created_at: string;
}

export interface ClassroomNotificationConfig {
  telegram_bot_token: string;
  telegram_chat_id: string;
  line_webhook_or_notify_token: string;
  line_channel_mode: 'LINE_NOTIFY' | 'WEBHOOK_URL';
  auto_notify_student_parent: boolean;
}

export interface ClassroomNotificationLog {
  id: string;
  sent_at: string;
  channel: 'IN_APP' | 'TELEGRAM' | 'LINE';
  recipient: string;
  message: string;
  status: 'SENT' | 'SKIPPED' | 'FAILED';
  detail?: string;
}

export interface SubjectClassroomState {
  courses: ClassroomCourse[];
  attendance_sessions: AttendanceSession[];
  assignments: ClassroomAssignment[];
  submissions: ClassroomSubmission[];
  notification_config: ClassroomNotificationConfig;
  notification_logs: ClassroomNotificationLog[];
  updated_at: string;
}

// =============================================================================
// 16-Indicator Teacher & Advisor Evaluation Interfaces
// =============================================================================
export interface EvaluationIndicatorItem {
  id: number;
  section: string;
  title: string;
}

export interface EvaluationTargetItem {
  id: string;
  target_type: 'COURSE_TEACHER' | 'HOMEROOM_ADVISOR';
  course_code: string;
  course_name: string;
  teacher_name: string;
  department_name: string;
  semester: string;
  class_level: string;
}

export interface EvaluationResponseRecord {
  id: string;
  target_id: string;
  student_code: string;
  student_name: string;
  semester: string;
  scores: Record<number, number>; // indicator 1..16 -> score 1..5
  comment: string;
  submitted_at: string;
}

export interface TeacherEvaluationState {
  semester: string;
  min_respondents_for_sd: number;
  targets: EvaluationTargetItem[];
  responses: EvaluationResponseRecord[];
  updated_at: string;
}

export const STANDARD_16_EVALUATION_INDICATORS: EvaluationIndicatorItem[] = [
  {
    id: 1,
    section: 'ด้านที่ 1: การวางแผนและการเตรียมการจัดการเรียนรู้ (ข้อ 1–4)',
    title: '1. ชี้แจงคำอธิบายรายวิชา จุดประสงค์รายวิชา และเกณฑ์การวัดผลประเมินผลชัดเจนตั้งแต่ต้นภาคเรียน'
  },
  {
    id: 2,
    section: 'ด้านที่ 1: การวางแผนและการเตรียมการจัดการเรียนรู้ (ข้อ 1–4)',
    title: '2. เตรียมแผนการจัดการเรียนรู้ เอกสารประกอบการสอน และใบงานอย่างเป็นระบบ'
  },
  {
    id: 3,
    section: 'ด้านที่ 1: การวางแผนและการเตรียมการจัดการเรียนรู้ (ข้อ 1–4)',
    title: '3. เนื้อหาการสอนมีความทันสมัย สอดคล้องกับมาตรฐานวิชาชีพและความต้องการของสถานประกอบการ'
  },
  {
    id: 4,
    section: 'ด้านที่ 1: การวางแผนและการเตรียมการจัดการเรียนรู้ (ข้อ 1–4)',
    title: '4. จัดลำดับเนื้อหาการสอนจากง่ายไปยาก เชื่อมโยงภาคทฤษฎีสู่การปฏิบัติงานจริงได้อย่างเหมาะสม'
  },
  {
    id: 5,
    section: 'ด้านที่ 2: เทคนิคการจัดการเรียนการสอนและสื่อเทคโนโลยี (ข้อ 5–8)',
    title: '5. อธิบายเนื้อหาและสาธิตทักษะปฏิบัติงานอย่างชัดเจน เข้าใจง่าย และเป็นขั้นตอน'
  },
  {
    id: 6,
    section: 'ด้านที่ 2: เทคนิคการจัดการเรียนการสอนและสื่อเทคโนโลยี (ข้อ 5–8)',
    title: '6. ใช้สื่อการสอน เทคโนโลยีดิจิทัล และเครื่องมือครุภัณฑ์ปฏิบัติการอย่างมีประสิทธิภาพ'
  },
  {
    id: 7,
    section: 'ด้านที่ 2: เทคนิคการจัดการเรียนการสอนและสื่อเทคโนโลยี (ข้อ 5–8)',
    title: '7. ส่งเสริมให้ผู้เรียนคิดวิเคราะห์ แก้ปัญหา และฝึกทักษะลงมือปฏิบัติจริง (Active Learning)'
  },
  {
    id: 8,
    section: 'ด้านที่ 2: เทคนิคการจัดการเรียนการสอนและสื่อเทคโนโลยี (ข้อ 5–8)',
    title: '8. เปิดโอกาสให้ผู้เรียนซักถาม แสดงความคิดเห็น และมีส่วนร่วมในกิจกรรมการเรียนรู้'
  },
  {
    id: 9,
    section: 'ด้านที่ 3: การวัดและประเมินผลการเรียนรู้ (ข้อ 9–12)',
    title: '9. วัดและประเมินผลตรงตามจุดประสงค์การเรียนรู้และเกณฑ์ Rubric ที่แจ้งไว้'
  },
  {
    id: 10,
    section: 'ด้านที่ 3: การวัดและประเมินผลการเรียนรู้ (ข้อ 9–12)',
    title: '10. มีความโปร่งใส ยุติธรรม และตรวจสอบได้ในการให้คะแนนเก็บทั้ง 5 ส่วนและการตัดเกรด'
  },
  {
    id: 11,
    section: 'ด้านที่ 3: การวัดและประเมินผลการเรียนรู้ (ข้อ 9–12)',
    title: '11. ตรวจงานและให้ข้อเสนอแนะ (Feedback) เพื่อนำไปพัฒนาปรับปรุงผลงานอย่างสม่ำเสมอ'
  },
  {
    id: 12,
    section: 'ด้านที่ 3: การวัดและประเมินผลการเรียนรู้ (ข้อ 9–12)',
    title: '12. แจ้งคะแนนเก็บ เวลาเรียน และความก้าวหน้าทางการเรียนให้ผู้เรียนรับทราบเป็นระยะ'
  },
  {
    id: 13,
    section: 'ด้านที่ 4: คุณธรรม จริยธรรม และการดูแลผู้เรียน/ครูที่ปรึกษา (ข้อ 13–16)',
    title: '13. ตรงต่อเวลาในการเข้าสอนและเลิกสอน ปฏิบัติหน้าที่ด้วยความทุ่มเทและรับผิดชอบ'
  },
  {
    id: 14,
    section: 'ด้านที่ 4: คุณธรรม จริยธรรม และการดูแลผู้เรียน/ครูที่ปรึกษา (ข้อ 13–16)',
    title: '14. แต่งกายสุภาพ บุคลิกภาพเหมาะสม และใช้วาจาสุภาพเป็นแบบอย่างที่ดีแก่ผู้เรียน'
  },
  {
    id: 15,
    section: 'ด้านที่ 4: คุณธรรม จริยธรรม และการดูแลผู้เรียน/ครูที่ปรึกษา (ข้อ 13–16)',
    title: '15. เอาใจใส่ดูแล ให้คำปรึกษาด้านการเรียน การฝึกงาน ความประพฤติ และสวัสดิภาพผู้เรียน'
  },
  {
    id: 16,
    section: 'ด้านที่ 4: คุณธรรม จริยธรรม และการดูแลผู้เรียน/ครูที่ปรึกษา (ข้อ 13–16)',
    title: '16. สร้างบรรยากาศในชั้นเรียนที่เป็นกัลยาณมิตรและปลูกฝังคุณธรรมจริยธรรมวิชาชีพ'
  }
];

const SUBJECT_CLASSROOM_STATE_KEY = 'trct_subject_classroom_state_v1';
const TEACHER_EVALUATION_STATE_KEY = 'trct_teacher_evaluation_16_v1';

const DEFAULT_NOTIFICATION_CONFIG: ClassroomNotificationConfig = {
  telegram_bot_token: '',
  telegram_chat_id: '',
  line_webhook_or_notify_token: '',
  line_channel_mode: 'WEBHOOK_URL',
  auto_notify_student_parent: true
};

function isTeacherOrAdmin(user: EnrichedUser | null | undefined): boolean {
  if (!user) return false;
  return !['STUDENT', 'PARENT'].includes(user.role_code) && user.login_mode !== 'EXTERNAL_GUEST';
}

function canUnlockLockedGrades(user: EnrichedUser | null | undefined, actingAsMeasurementOfficer?: boolean): boolean {
  if (!user) return false;
  if (['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(user.role_code)) {
    return true;
  }
  if (
    /วัดผล|ทะเบียน|วิชาการ|ประเมินผล/i.test(user.position_title || '') ||
    actingAsMeasurementOfficer === true
  ) {
    return true;
  }
  return false;
}

function normalizeWeightsTo5Part(raw: any): GradeWeights5Part {
  if (!raw || typeof raw !== 'object') {
    return { homework: 25, quiz: 15, affective: 10, midterm: 25, final: 25 };
  }
  if (
    typeof raw.homework === 'number' &&
    typeof raw.quiz === 'number' &&
    typeof raw.affective === 'number'
  ) {
    return {
      homework: Number(raw.homework),
      quiz: Number(raw.quiz),
      affective: Number(raw.affective),
      midterm: Number(raw.midterm ?? 25),
      final: Number(raw.final ?? 25)
    };
  }
  // Migrate from legacy 6-part weights
  const homework = Number(raw.worksheets ?? 15) + Number(raw.project ?? 10);
  const quiz = Number(raw.exercises ?? 15);
  const affective = Number(raw.attendance ?? 10);
  const midterm = Number(raw.midterm ?? 25);
  const final = Number(raw.final ?? 25);
  const sum = homework + quiz + affective + midterm + final;
  if (sum === 100) {
    return { homework, quiz, affective, midterm, final };
  }
  return { homework: 25, quiz: 15, affective: 10, midterm: 25, final: 25 };
}

function normalizeStudentScoresTo5Part(rawScores: any): ClassroomStudent['scores'] {
  if (!rawScores || typeof rawScores !== 'object') {
    return { homework: 0, quiz: 0, affective: 9, affective_manual: null, midterm: 0, final: 0 };
  }
  if (typeof rawScores.homework === 'number' && typeof rawScores.quiz === 'number') {
    return {
      homework: Number(rawScores.homework || 0),
      quiz: Number(rawScores.quiz || 0),
      affective: Number(rawScores.affective ?? 9),
      affective_manual:
        rawScores.affective_manual !== undefined ? rawScores.affective_manual : null,
      midterm: Number(rawScores.midterm || 0),
      final: Number(rawScores.final || 0)
    };
  }
  // Migrate from legacy 6-part student scores
  return {
    homework: Math.min(35, Number(rawScores.worksheets ?? 12) + Math.round(Number(rawScores.project ?? 8) * 0.6)),
    quiz: Number(rawScores.exercises ?? 11),
    affective: Number(rawScores.attendance_manual ?? 9),
    affective_manual:
      rawScores.attendance_manual !== undefined ? rawScores.attendance_manual : null,
    midterm: Number(rawScores.midterm ?? 18),
    final: Number(rawScores.final ?? 18)
  };
}

async function buildInitialStateFromDb(): Promise<SubjectClassroomState> {
  const dbStudents = await dbListStudents().catch(() => []);
  const seededStudents: ClassroomStudent[] =
    dbStudents.length > 0
      ? dbStudents.slice(0, 12).map((st, idx) => ({
          id: `cls-st-${st.student_code || idx + 1}`,
          student_code: String(st.student_code || `6720101${String(idx + 1).padStart(4, '0')}`),
          full_name:
            `${st.title || ''}${st.first_name || ''} ${st.last_name || ''}`.trim() ||
            `นักเรียน ${idx + 1}`,
          class_room: `${st.level || 'ปวช.2'}/${st.class_group || '1'}`,
          parent_name: (st as any).parent_name || 'ผู้ปกครองนักเรียน',
          parent_contact: (st as any).parent_phone || '081-000-0000',
          scores: {
            homework: 20 + (idx % 5),
            quiz: 11 + (idx % 4),
            affective: 9 + (idx % 2),
            affective_manual: 9 + (idx % 2),
            midterm: 19 + (idx % 5),
            final: 20 + ((idx + 2) % 5)
          }
        }))
      : [
          {
            id: 'cls-st-1',
            student_code: '6720101001',
            full_name: 'นายสมชาย รักเรียน',
            class_room: 'ปวช.1/1',
            parent_name: 'นายสมศักดิ์ รักเรียน',
            parent_contact: '089-123-4567',
            scores: { homework: 23, quiz: 13, affective: 10, affective_manual: 10, midterm: 21, final: 22 }
          },
          {
            id: 'cls-st-2',
            student_code: '67202040002',
            full_name: 'นางสาวพิมพ์ชนก ศรีระยอง',
            class_room: 'ปวช.2/1',
            parent_name: 'นายประเสริฐ ศรีระยอง',
            parent_contact: '081-987-6543',
            scores: { homework: 24, quiz: 14, affective: 10, affective_manual: 10, midterm: 22, final: 23 }
          },
          {
            id: 'cls-st-3',
            student_code: '67202040003',
            full_name: 'นายกิตติพงษ์ จันทร์เพ็ญ',
            class_room: 'ปวช.2/1',
            parent_name: 'นางมาลี จันทร์เพ็ญ',
            parent_contact: '086-456-1234',
            scores: { homework: 18, quiz: 10, affective: 8, affective_manual: 8, midterm: 17, final: 18 }
          },
          {
            id: 'cls-st-4',
            student_code: '67202040004',
            full_name: 'นางสาวณัฐริกา แสงทอง',
            class_room: 'ปวช.2/1',
            parent_name: 'นายสุรชัย แสงทอง',
            parent_contact: '092-111-2233',
            scores: { homework: 21, quiz: 13, affective: 9, affective_manual: 9, midterm: 20, final: 21 }
          },
          {
            id: 'cls-st-5',
            student_code: '67202040005',
            full_name: 'นายภาณุวัฒน์ รุ่งเรือง',
            class_room: 'ปวช.2/1',
            parent_name: 'นางวันดี รุ่งเรือง',
            parent_contact: '084-777-8899',
            scores: { homework: 16, quiz: 9, affective: 8, affective_manual: 8, midterm: 15, final: 16 }
          }
        ];

  // Ensure demo student 6720101001 is always in the course roster
  if (!seededStudents.some((s) => s.student_code === '6720101001')) {
    seededStudents.unshift({
      id: 'cls-st-6720101001',
      student_code: '6720101001',
      full_name: 'นายสมชาย รักเรียน',
      class_room: 'ปวช.1/1',
      parent_name: 'นายสมศักดิ์ รักเรียน',
      parent_contact: '089-123-4567',
      scores: { homework: 23, quiz: 13, affective: 10, affective_manual: 10, midterm: 21, final: 22 }
    });
  }

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const yesterdayStr = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const nextWeekIso = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const twoDaysAgoIso = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);

  const course1Id = 'course-20204-2004';
  const course2Id = 'course-20101-2001';

  const attendanceRecordsDay1: Record<string, AttendanceStatus> = {};
  const attendanceRecordsDay2: Record<string, AttendanceStatus> = {};
  seededStudents.forEach((st, idx) => {
    attendanceRecordsDay1[st.student_code] = idx === 2 ? 'LATE' : idx === 4 ? 'ABSENT' : 'PRESENT';
    attendanceRecordsDay2[st.student_code] = idx === 3 ? 'ACTIVITY' : 'PRESENT';
  });

  const assign1Id = 'asg-programming-01';
  const assign2Id = 'asg-programming-02';

  const initialSubmissions: ClassroomSubmission[] = seededStudents.slice(0, 3).map((st, idx) => ({
    id: `sub-seed-${idx + 1}`,
    course_id: course1Id,
    assignment_id: assign1Id,
    student_code: st.student_code,
    student_name: st.full_name,
    status: idx === 0 ? 'GRADED' : idx === 1 ? 'SUBMITTED' : 'LATE_SUBMITTED',
    submitted_at: new Date(now.getTime() - (idx + 1) * 3600 * 1000).toISOString(),
    file_name: `ใบงานที่1_${st.student_code}.pdf`,
    file_type: 'application/pdf',
    file_size_bytes: 248_000 + idx * 15_000,
    external_link: `https://drive.google.com/file/d/trct-demo-work-${st.student_code}/view`,
    student_note: 'ส่งไฟล์ผังงาน Flowchart พร้อมโค้ดตัวอย่างและภาพผลลัพธ์การรันโปรแกรมครบถ้วนครับ/ค่ะ',
    rubric_scores: idx === 0 ? { 'rub-1': 9, 'rub-2': 5, 'rub-3': 4 } : undefined,
    total_score: idx === 0 ? 18 : undefined,
    teacher_feedback:
      idx === 0
        ? 'เขียนผังงานชัดเจน อธิบายขั้นตอนตรรกะถูกต้องครบถ้วน แนะนำเพิ่มการตรวจสอบค่าอินพุตติดลบในครั้งถัดไป'
        : undefined,
    graded_by: idx === 0 ? 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์' : undefined,
    graded_at: idx === 0 ? now.toISOString() : undefined
  }));

  return {
    courses: [
      {
        id: course1Id,
        course_code: '20204-2004',
        course_name: 'หลักการเขียนโปรแกรมคอมพิวเตอร์เบื้องต้น',
        class_level: 'ปวช.2/1 สาขาเทคโนโลยีสารสนเทศ',
        credits: 3,
        semester: '2/2568',
        teacher_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
        weights: {
          homework: 25,
          quiz: 15,
          affective: 10,
          midterm: 25,
          final: 25
        },
        grade_lock_status: 'UNLOCKED',
        grade_locked_at: null,
        grade_locked_by: null,
        grade_unlocked_at: null,
        grade_unlocked_by: null,
        grade_lock_history: [],
        students: seededStudents,
        created_at: now.toISOString()
      },
      {
        id: course2Id,
        course_code: '20101-2001',
        course_name: 'งานเครื่องยนต์แก๊สโซลีนและระบบควบคุมอิเล็กทรอนิกส์',
        class_level: 'ปวช.1/1 สาขาช่างยนต์',
        credits: 3,
        semester: '2/2568',
        teacher_name: 'นางสาวนิภาพร บุญมั่น',
        weights: {
          homework: 20,
          quiz: 20,
          affective: 10,
          midterm: 25,
          final: 25
        },
        grade_lock_status: 'LOCKED',
        grade_locked_at: new Date(now.getTime() - 3 * 3600 * 1000).toISOString(),
        grade_locked_by: 'นางสาวนิภาพร บุญมั่น (ครูผู้สอน)',
        grade_unlocked_at: null,
        grade_unlocked_by: null,
        grade_lock_history: [
          {
            id: 'glh-seed-1',
            action: 'LOCK',
            actor_name: 'นางสาวนิภาพร บุญมั่น',
            actor_role: 'TEACHER',
            timestamp: new Date(now.getTime() - 3 * 3600 * 1000).toISOString(),
            note: 'ยืนยันส่งผลคะแนนเก็บ 5 ส่วนและเกรดปลายภาคให้งานวัดผลและประเมินผล'
          }
        ],
        students: seededStudents.slice(0, Math.min(6, seededStudents.length)).map((s) => ({
          ...s,
          id: `c2-${s.id}`,
          class_room: 'ปวช.1/1'
        })),
        created_at: now.toISOString()
      }
    ],
    attendance_sessions: [
      {
        id: 'att-seed-1',
        course_id: course1Id,
        date: yesterdayStr,
        period_no: 1,
        topic: 'บทที่ 1: โครงสร้างอัลกอริทึมและผังงาน (Flowchart)',
        recorded_by: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
        recorded_at: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
        records: attendanceRecordsDay1
      },
      {
        id: 'att-seed-2',
        course_id: course1Id,
        date: todayStr,
        period_no: 2,
        topic: 'บทที่ 2: ตัวแปร ชนิดข้อมูล และตัวดำเนินการทางตรรกะ',
        recorded_by: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
        recorded_at: now.toISOString(),
        records: attendanceRecordsDay2
      }
    ],
    assignments: [
      {
        id: assign1Id,
        course_id: course1Id,
        title: 'ใบงานที่ 1: ออกแบบผังงาน (Flowchart) ระบบคำนวณเกรด',
        description:
          'ให้นักเรียนออกแบบผังงานและเขียนรหัสเทียม (Pseudocode) สำหรับระบบคำนวณเกรด 0–4 พร้อมแนบไฟล์ PDF/รูปภาพ หรือ Google Drive ลิงก์ผลงาน',
        category: 'homework',
        due_at: twoDaysAgoIso,
        max_score: 20,
        rubric: [
          {
            id: 'rub-1',
            title: 'ความถูกต้องของตรรกะและสัญลักษณ์ Flowchart',
            description: 'ใช้สัญลักษณ์มาตรฐานและเงื่อนไขการตัดเกรดถูกต้องครบถ้วน',
            max_score: 10
          },
          {
            id: 'rub-2',
            title: 'ความสมบูรณ์ของรหัสเทียมและตัวอย่างผลลัพธ์',
            description: 'มีขั้นตอนการทำงานชัดเจน ทดสอบกรณีขอบเขตครบ',
            max_score: 6
          },
          {
            id: 'rub-3',
            title: 'ความเรียบร้อยและการส่งงานตรงเวลา',
            description: 'จัดรูปแบบเอกสารอ่านง่ายและส่งตามกำหนด',
            max_score: 4
          }
        ],
        created_by: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
        created_at: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
      },
      {
        id: assign2Id,
        course_id: course1Id,
        title: 'ทดสอบย่อยที่ 1: การเขียนโปรแกรมตรวจสอบสิทธิ์สอบ',
        description:
          'สร้างโปรแกรมรับข้อมูลจำนวนคาบเรียนและคำนวณเปอร์เซ็นต์การเข้าเรียน แสดงแจ้งเตือนเมื่อต่ำกว่า 80% แนบไฟล์รายงานหรือลิงก์ผลงาน',
        category: 'quiz',
        due_at: nextWeekIso,
        max_score: 15,
        rubric: [
          {
            id: 'rub-p1',
            title: 'การทำงานของโปรแกรมครบตามโจทย์',
            description: 'คำนวณเปอร์เซ็นต์ถูกต้อง แยกสถานะมีสิทธิ์สอบ/หมดสิทธิ์สอบ',
            max_score: 8
          },
          {
            id: 'rub-p2',
            title: 'การออกแบบหน้าจอและความคิดสร้างสรรค์',
            description: 'ใช้งานง่ายและออกแบบเป็นระเบียบ',
            max_score: 4
          },
          {
            id: 'rub-p3',
            title: 'เอกสารสรุปและคู่มือการใช้งาน',
            description: 'อธิบายวิธีใช้งานพร้อมภาพหน้าจอประกอบ',
            max_score: 3
          }
        ],
        created_by: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
        created_at: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString()
      }
    ],
    submissions: initialSubmissions,
    notification_config: DEFAULT_NOTIFICATION_CONFIG,
    notification_logs: [],
    updated_at: now.toISOString()
  };
}

async function loadState(): Promise<SubjectClassroomState> {
  const saved = await dbGetSetting<SubjectClassroomState | null>(SUBJECT_CLASSROOM_STATE_KEY, null);
  if (saved && Array.isArray(saved.courses) && saved.courses.length > 0) {
    const normalizedCourses: ClassroomCourse[] = saved.courses.map((c: any) => ({
      ...c,
      weights: normalizeWeightsTo5Part(c.weights),
      grade_lock_status: c.grade_lock_status === 'LOCKED' ? 'LOCKED' : 'UNLOCKED',
      grade_lock_history: Array.isArray(c.grade_lock_history) ? c.grade_lock_history : [],
      students: Array.isArray(c.students)
        ? c.students.map((st: any) => ({
            ...st,
            scores: normalizeStudentScoresTo5Part(st.scores)
          }))
        : []
    }));

    return {
      ...saved,
      courses: normalizedCourses,
      attendance_sessions: Array.isArray(saved.attendance_sessions) ? saved.attendance_sessions : [],
      assignments: Array.isArray(saved.assignments) ? saved.assignments : [],
      submissions: Array.isArray(saved.submissions) ? saved.submissions : [],
      notification_config: {
        ...DEFAULT_NOTIFICATION_CONFIG,
        ...(saved.notification_config || {})
      },
      notification_logs: Array.isArray(saved.notification_logs) ? saved.notification_logs : []
    };
  }
  const initial = await buildInitialStateFromDb();
  await dbSetSetting(SUBJECT_CLASSROOM_STATE_KEY, initial);
  return initial;
}

async function saveState(state: SubjectClassroomState): Promise<SubjectClassroomState> {
  const next: SubjectClassroomState = {
    ...state,
    updated_at: new Date().toISOString()
  };
  await dbSetSetting(SUBJECT_CLASSROOM_STATE_KEY, next);
  return next;
}

// =============================================================================
// 16-Indicator Teacher & Advisor Evaluation State Management & Statistics
// =============================================================================
function buildSeedScoreMap(baseScore: number, variationSeed: number): Record<number, number> {
  const map: Record<number, number> = {};
  for (let i = 1; i <= 16; i++) {
    const offset = ((i + variationSeed) % 3) === 0 ? -1 : ((i + variationSeed) % 5) === 0 ? 0 : 0;
    map[i] = Math.max(3, Math.min(5, baseScore + offset));
  }
  return map;
}

function buildInitialEvaluationState(courses: ClassroomCourse[]): TeacherEvaluationState {
  const semester = '2/2568';
  const courseTargets: EvaluationTargetItem[] = courses.map((c) => ({
    id: `eval-target-${c.course_code}`,
    target_type: 'COURSE_TEACHER',
    course_code: c.course_code,
    course_name: c.course_name,
    teacher_name: c.teacher_name || 'ครูประจำวิชา',
    department_name: 'กลุ่มงานวิชาการ',
    semester: c.semester || semester,
    class_level: c.class_level || 'ปวช.1/1'
  }));

  // Ensure at least 2 course targets + 1 homeroom advisor target exist
  if (!courseTargets.some((t) => t.course_code === '20000-1201')) {
    courseTargets.push({
      id: 'eval-target-20000-1201',
      target_type: 'COURSE_TEACHER',
      course_code: '20000-1201',
      course_name: 'ภาษาอังกฤษเพื่อการสื่อสารในงานอาชีพ (EEC Technical English)',
      teacher_name: 'นางสาวนฤมล จันทร์ทอง',
      department_name: 'หมวดวิชาสมรรถนะแกนกลาง (กลุ่มงานวิชาการ)',
      semester,
      class_level: 'ปวช.1/1'
    });
  }

  const advisorTarget: EvaluationTargetItem = {
    id: 'eval-target-advisor-01',
    target_type: 'HOMEROOM_ADVISOR',
    course_code: 'ADV-2568-2',
    course_name: 'ครูที่ปรึกษาประจำชั้น (งานครูที่ปรึกษาและดูแลผู้เรียน)',
    teacher_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
    department_name: 'สาขาวิชาช่างยนต์ / เทคโนโลยีสารสนเทศ',
    semester,
    class_level: 'ปวช.1/1 - ปวช.2/1'
  };

  const allTargets = [...courseTargets, advisorTarget];
  const nowIso = new Date().toISOString();

  // Seed responses from other students so Teacher Summary immediately demonstrates:
  // - Target 1 (20204-2004): 7 respondents (>= 5 threshold -> Shows Mean & S.D.)
  // - Target 2 (20101-2001): 3 respondents (< 5 threshold -> Shows Mean, HIDES S.D.)
  // - Target 3 (20000-1201): 6 respondents (>= 5 threshold -> Shows Mean & S.D.)
  // - Advisor Target: 6 respondents (>= 5 threshold -> Shows Mean & S.D.)
  // Note: Demo student 6720101001 has ONLY completed Target 1 initially, leaving Targets 2, 3, and Advisor pending so Mandatory Evaluation Lockout is active!
  const responses: EvaluationResponseRecord[] = [];

  const target1Id = allTargets[0]?.id || 'eval-target-20204-2004';
  const target2Id = allTargets[1]?.id || 'eval-target-20101-2001';
  const target3Id = allTargets[2]?.id || 'eval-target-20000-1201';
  const advisorId = advisorTarget.id;

  const sampleStudents = [
    { code: '6720101001', name: 'นายสมชาย รักเรียน' },
    { code: '67202040002', name: 'นางสาวพิมพ์ชนก ศรีระยอง' },
    { code: '67202040003', name: 'นายกิตติพงษ์ จันทร์เพ็ญ' },
    { code: '67202040004', name: 'นางสาวณัฐริกา แสงทอง' },
    { code: '67202040005', name: 'นายภาณุวัฒน์ รุ่งเรือง' },
    { code: '67202040006', name: 'นางสาวกมลชนก ทองดี' },
    { code: '67202040007', name: 'นายพีรพัฒน์ สายชล' }
  ];

  // Target 1: 7 respondents (including 6720101001)
  sampleStudents.forEach((st, idx) => {
    responses.push({
      id: `ev-res-t1-${idx + 1}`,
      target_id: target1Id,
      student_code: st.code,
      student_name: st.name,
      semester,
      scores: buildSeedScoreMap(5, idx),
      comment:
        idx === 0
          ? 'อาจารย์อธิบายเข้าใจง่าย มีตัวอย่างโค้ดและแล็บปฏิบัติการชัดเจนครับ'
          : 'สื่อการสอนทันสมัยและตรวจงานให้คำแนะนำดีมากค่ะ',
      submitted_at: nowIso
    });
  });

  // Target 2: ONLY 3 respondents (excluding 6720101001) -> triggers S.D. hiding (< 5 respondents)
  sampleStudents.slice(1, 4).forEach((st, idx) => {
    responses.push({
      id: `ev-res-t2-${idx + 1}`,
      target_id: target2Id,
      student_code: st.code,
      student_name: st.name,
      semester,
      scores: buildSeedScoreMap(5, idx + 2),
      comment: 'เครื่องมือฝึกปฏิบัติครบถ้วน Саธิตขั้นตอนความปลอดภัยชัดเจนครับ',
      submitted_at: nowIso
    });
  });

  // Target 3: 6 respondents (excluding 6720101001)
  sampleStudents.slice(1, 7).forEach((st, idx) => {
    responses.push({
      id: `ev-res-t3-${idx + 1}`,
      target_id: target3Id,
      student_code: st.code,
      student_name: st.name,
      semester,
      scores: buildSeedScoreMap(5, idx + 1),
      comment: 'ได้ฝึกสนทนาภาษาอังกฤษในงานอาชีพจริง',
      submitted_at: nowIso
    });
  });

  // Advisor Target: 6 respondents (excluding 6720101001)
  sampleStudents.slice(1, 7).forEach((st, idx) => {
    responses.push({
      id: `ev-res-adv-${idx + 1}`,
      target_id: advisorId,
      student_code: st.code,
      student_name: st.name,
      semester,
      scores: buildSeedScoreMap(5, idx + 3),
      comment: 'ครูที่ปรึกษาดูแลเอาใจใส่เรื่องทุนการศึกษาและการเข้าเรียนดีมากครับ',
      submitted_at: nowIso
    });
  });

  return {
    semester,
    min_respondents_for_sd: 5,
    targets: allTargets,
    responses,
    updated_at: nowIso
  };
}

async function loadEvaluationState(courses: ClassroomCourse[]): Promise<TeacherEvaluationState> {
  const saved = await dbGetSetting<TeacherEvaluationState | null>(TEACHER_EVALUATION_STATE_KEY, null);
  if (saved && Array.isArray(saved.targets) && saved.targets.length > 0) {
    // Sync any newly created courses into targets automatically
    const existingCodes = new Set(saved.targets.map((t) => t.course_code));
    const newCourseTargets: EvaluationTargetItem[] = courses
      .filter((c) => !existingCodes.has(c.course_code))
      .map((c) => ({
        id: `eval-target-${c.course_code}`,
        target_type: 'COURSE_TEACHER',
        course_code: c.course_code,
        course_name: c.course_name,
        teacher_name: c.teacher_name || 'ครูประจำวิชา',
        department_name: 'กลุ่มงานวิชาการ',
        semester: c.semester || saved.semester || '2/2568',
        class_level: c.class_level || 'ปวช.1/1'
      }));

    if (newCourseTargets.length > 0) {
      const updated = {
        ...saved,
        targets: [...saved.targets, ...newCourseTargets],
        updated_at: new Date().toISOString()
      };
      await dbSetSetting(TEACHER_EVALUATION_STATE_KEY, updated);
      return updated;
    }
    return saved;
  }

  const initial = buildInitialEvaluationState(courses);
  await dbSetSetting(TEACHER_EVALUATION_STATE_KEY, initial);
  return initial;
}

function computeTargetEvaluationSummary(
  target: EvaluationTargetItem,
  allResponses: EvaluationResponseRecord[],
  minRespondentsForSd: number
) {
  const targetResponses = allResponses.filter((r) => r.target_id === target.id);
  const respondentCount = targetResponses.length;
  const sdEligible = respondentCount >= minRespondentsForSd;

  const indicatorStats = STANDARD_16_EVALUATION_INDICATORS.map((ind) => {
    const values = targetResponses
      .map((r) => Number(r.scores?.[ind.id] ?? 0))
      .filter((v) => v >= 1 && v <= 5);
    const n = values.length;
    const mean = n > 0 ? values.reduce((a, b) => a + b, 0) / n : 0;
    let sd: number | null = null;
    if (sdEligible && n > 1) {
      const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n - 1);
      sd = Number(Math.sqrt(variance).toFixed(2));
    }
    return {
      indicator_id: ind.id,
      section: ind.section,
      title: ind.title,
      respondent_count: n,
      mean: Number(mean.toFixed(2)),
      sd,
      sd_hidden: !sdEligible
    };
  });

  const allScoresFlat: number[] = [];
  targetResponses.forEach((r) => {
    STANDARD_16_EVALUATION_INDICATORS.forEach((ind) => {
      const v = Number(r.scores?.[ind.id] ?? 0);
      if (v >= 1 && v <= 5) allScoresFlat.push(v);
    });
  });

  const overallMean =
    allScoresFlat.length > 0
      ? Number((allScoresFlat.reduce((a, b) => a + b, 0) / allScoresFlat.length).toFixed(2))
      : 0;

  let overallSd: number | null = null;
  if (sdEligible && allScoresFlat.length > 1) {
    const variance =
      allScoresFlat.reduce((acc, v) => acc + Math.pow(v - overallMean, 2), 0) /
      (allScoresFlat.length - 1);
    overallSd = Number(Math.sqrt(variance).toFixed(2));
  }

  const qualityLabel =
    overallMean >= 4.5
      ? 'ดีมาก (Excellent)'
      : overallMean >= 3.5
      ? 'ดี (Good)'
      : overallMean >= 2.5
      ? 'ปานกลาง (Fair)'
      : overallMean > 0
      ? 'ควรปรับปรุง (Needs Improvement)'
      : 'ยังไม่มีผลประเมิน';

  return {
    target,
    respondent_count: respondentCount,
    min_respondents_for_sd: minRespondentsForSd,
    sd_eligible: sdEligible,
    sd_hidden: !sdEligible,
    overall_mean: overallMean,
    overall_sd: overallSd,
    quality_label: qualityLabel,
    indicator_stats: indicatorStats,
    comments: targetResponses
      .filter((r) => String(r.comment || '').trim().length > 0)
      .map((r) => ({
        id: r.id,
        comment: r.comment,
        submitted_at: r.submitted_at
      }))
  };
}

async function sendExternalNotification(
  channel: 'TELEGRAM' | 'LINE',
  config: ClassroomNotificationConfig,
  message: string
): Promise<{ status: 'SENT' | 'SKIPPED' | 'FAILED'; detail: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    if (channel === 'TELEGRAM') {
      const token = String(config.telegram_bot_token || '').trim();
      const chatId = String(config.telegram_chat_id || '').trim();
      if (!token || !chatId) {
        return { status: 'SKIPPED', detail: 'ยังไม่ได้ตั้งค่า Telegram Bot Token / Chat ID' };
      }
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: message }),
        signal: controller.signal
      });
      if (res.ok) {
        return { status: 'SENT', detail: 'ส่งข้อความเข้า Telegram สำเร็จ' };
      }
      return { status: 'FAILED', detail: `Telegram ตอบกลับ HTTP ${res.status}` };
    }

    const lineTarget = String(config.line_webhook_or_notify_token || '').trim();
    if (!lineTarget) {
      return { status: 'SKIPPED', detail: 'ยังไม่ได้ตั้งค่า LINE Webhook URL หรือ Token' };
    }

    if (config.line_channel_mode === 'WEBHOOK_URL' || /^https?:\/\//i.test(lineTarget)) {
      const res = await fetch(lineTarget, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'TRCT_SUBJECT_CLASSROOM',
          message,
          timestamp: new Date().toISOString()
        }),
        signal: controller.signal
      });
      if (res.ok) {
        return { status: 'SENT', detail: 'ส่งแจ้งเตือนผ่าน LINE Webhook สำเร็จ' };
      }
      return { status: 'FAILED', detail: `LINE Webhook ตอบกลับ HTTP ${res.status}` };
    }

    const res = await fetch('https://notify-api.line.me/api/notify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${lineTarget}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({ message }).toString(),
      signal: controller.signal
    });
    if (res.ok) {
      return { status: 'SENT', detail: 'ส่งแจ้งเตือนเข้า LINE สำเร็จ' };
    }
    return { status: 'FAILED', detail: `LINE ตอบกลับ HTTP ${res.status}` };
  } catch (err: any) {
    return {
      status: 'FAILED',
      detail: err?.name === 'AbortError' ? 'หมดเวลาเชื่อมต่อ (> 7 วินาที)' : err?.message || 'Network error'
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function createSubjectClassroomRouter(): Router {
  const router = Router();

  // 1. Get complete classroom state + available STD.02 student directory
  router.get('/subject-classroom/state', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }
      const [state, registryStudents] = await Promise.all([
        loadState(),
        dbListStudents().catch(() => [])
      ]);

      res.json({
        success: true,
        data: state,
        registry_students_count: registryStudents.length,
        registry_students: registryStudents.slice(0, 120).map((st) => ({
          student_code: st.student_code,
          full_name: `${st.title || ''}${st.first_name || ''} ${st.last_name || ''}`.trim(),
          class_room: `${st.level || 'ปวช.1'}/${st.class_group || '1'}`,
          major_name: st.major_name || '',
          parent_name: (st as any).parent_name || '',
          parent_contact: (st as any).parent_phone || ''
        }))
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'โหลดข้อมูลชั้นเรียนไม่สำเร็จ' });
    }
  });

  // 2. Create Course (with 5-part weights & unlocked grade_lock_status)
  router.post('/subject-classroom/courses', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'เฉพาะครูผู้สอนหรือแอดมินเท่านั้นที่จัดการรายวิชาได้' });
      }

      const body = req.body || {};
      const courseCode = String(body.course_code || '').trim();
      const courseName = String(body.course_name || '').trim();
      if (!courseCode || !courseName) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุรหัสวิชาและชื่อวิชา' });
      }

      const weights = normalizeWeightsTo5Part(body.weights);
      const weightSum =
        weights.homework + weights.quiz + weights.affective + weights.midterm + weights.final;
      if (weightSum !== 100) {
        return res.status(400).json({
          success: false,
          error: `สัดส่วนคะแนนทั้ง 5 ส่วนต้องรวมกันเท่ากับ 100 คะแนนเต็ม (ปัจจุบัน ${weightSum} คะแนน)`
        });
      }

      const state = await loadState();
      const newCourse: ClassroomCourse = {
        id: `course-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        course_code: courseCode,
        course_name: courseName,
        class_level: String(body.class_level || 'ปวช.1/1').trim(),
        credits: Math.max(0.5, Number(body.credits) || 3),
        semester: String(body.semester || '2/2568').trim(),
        teacher_name: String(body.teacher_name || caller!.full_name).trim(),
        teacher_id: caller!.id,
        weights,
        grade_lock_status: 'UNLOCKED',
        grade_locked_at: null,
        grade_locked_by: null,
        grade_unlocked_at: null,
        grade_unlocked_by: null,
        grade_lock_history: [],
        students: Array.isArray(body.students) ? body.students : [],
        created_at: new Date().toISOString()
      };

      const next = await saveState({
        ...state,
        courses: [newCourse, ...state.courses]
      });

      // Also sync into evaluation targets
      await loadEvaluationState(next.courses);

      res.status(201).json({
        success: true,
        message: `เพิ่มรายวิชา ${courseCode} ${courseName} สำเร็จ`,
        data: next,
        created_course: newCourse
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'สร้างรายวิชาไม่สำเร็จ' });
    }
  });

  // 3. Update Course (5-part weights, student list, scores — blocked if LOCKED)
  router.put('/subject-classroom/courses/:courseId', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'เฉพาะครูผู้สอนหรือแอดมินเท่านั้นที่แก้ไขรายวิชาได้' });
      }
      const state = await loadState();
      const idx = state.courses.findIndex((c) => c.id === req.params.courseId);
      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายวิชาที่ระบุ' });
      }

      const existing = state.courses[idx];
      if (existing.grade_lock_status === 'LOCKED') {
        return res.status(423).json({
          success: false,
          error:
            'รายวิชานี้ยืนยันส่งผลคะแนนให้งานวัดผลและถูกล็อกแล้ว (Grade Locked) ครูไม่สามารถแก้ไขคะแนนได้ ต้องให้เจ้าหน้าที่งานวัดผลหรือแอดมินปลดล็อกก่อน'
        });
      }

      const body = req.body || {};
      const nextWeights = body.weights ? normalizeWeightsTo5Part(body.weights) : existing.weights;
      const weightSum =
        nextWeights.homework +
        nextWeights.quiz +
        nextWeights.affective +
        nextWeights.midterm +
        nextWeights.final;

      if (weightSum !== 100) {
        return res.status(400).json({
          success: false,
          error: `ผลรวมสัดส่วนคะแนน 5 ส่วนต้องเท่ากับ 100 คะแนนเต็ม (ปัจจุบันรวมได้ ${weightSum} คะแนน)`
        });
      }

      const updatedCourse: ClassroomCourse = {
        ...existing,
        course_code: body.course_code !== undefined ? String(body.course_code).trim() : existing.course_code,
        course_name: body.course_name !== undefined ? String(body.course_name).trim() : existing.course_name,
        class_level: body.class_level !== undefined ? String(body.class_level).trim() : existing.class_level,
        credits: body.credits !== undefined ? Math.max(0.5, Number(body.credits) || existing.credits) : existing.credits,
        semester: body.semester !== undefined ? String(body.semester).trim() : existing.semester,
        teacher_name: body.teacher_name !== undefined ? String(body.teacher_name).trim() : existing.teacher_name,
        weights: nextWeights,
        students: Array.isArray(body.students)
          ? body.students.map((st: any) => ({
              ...st,
              scores: normalizeStudentScoresTo5Part(st.scores)
            }))
          : existing.students
      };

      const nextCourses = [...state.courses];
      nextCourses[idx] = updatedCourse;
      const next = await saveState({ ...state, courses: nextCourses });

      res.json({
        success: true,
        message: 'บันทึกสัดส่วนคะแนน 5 ส่วนและผลคะแนนนักเรียนเรียบร้อยแล้ว',
        data: next
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'บันทึกรายวิชาไม่สำเร็จ' });
    }
  });

  // 3B. Grade Lock Protocol (Lock by Teacher -> Submit to Measurement Office / Unlock strictly by Measurement Officer or Admin)
  router.post('/subject-classroom/courses/:courseId/grade-lock', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์ดำเนินการล็อกหรือปลดล็อกคะแนน' });
      }

      const state = await loadState();
      const idx = state.courses.findIndex((c) => c.id === req.params.courseId);
      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายวิชาที่ระบุ' });
      }

      const body = req.body || {};
      const action: 'LOCK' | 'UNLOCK' = body.action === 'UNLOCK' ? 'UNLOCK' : 'LOCK';
      const note = String(body.note || '').trim();
      const existing = state.courses[idx];

      // Optional draft weights & students submitted together when locking
      const candidateWeights = body.weights ? normalizeWeightsTo5Part(body.weights) : existing.weights;
      const weightSum =
        candidateWeights.homework +
        candidateWeights.quiz +
        candidateWeights.affective +
        candidateWeights.midterm +
        candidateWeights.final;

      if (action === 'LOCK' && weightSum !== 100) {
        return res.status(400).json({
          success: false,
          error: `ไม่สามารถยืนยันส่งผลคะแนนให้งานวัดผลได้: สัดส่วนคะแนน 5 ส่วนต้องรวมเท่ากับ 100 คะแนนเต็ม (ปัจจุบัน ${weightSum} คะแนน)`
        });
      }

      if (action === 'UNLOCK' && !canUnlockLockedGrades(caller, Boolean(body.acting_as_measurement_officer))) {
        return res.status(403).json({
          success: false,
          error:
            'ปฏิเสธการปลดล็อก: ครูผู้สอนไม่สามารถปลดล็อกคะแนนเองได้ ต้องให้เจ้าหน้าที่งานวัดผลและประเมินผล หรือแอดมินเป็นผู้กดปลดล็อกเท่านั้น'
        });
      }

      const nowIso = new Date().toISOString();
      const actorDisplay = `${caller!.full_name} (${caller!.position_title || caller!.role_code})`;
      const historyEntry: GradeLockHistoryEntry = {
        id: `glh-${Date.now()}`,
        action,
        actor_name: caller!.full_name,
        actor_role: caller!.role_code,
        timestamp: nowIso,
        note:
          note ||
          (action === 'LOCK'
            ? 'ครูผู้สอนยืนยันส่งผลคะแนนเก็บ 5 ส่วนและเกรดปลายภาคให้งานวัดผลและประเมินผล'
            : 'เจ้าหน้าที่งานวัดผล/แอดมิน อนุมัติปลดล็อกช่องกรอกคะแนนให้แก้ไขเพิ่มเติม')
      };

      const updatedCourse: ClassroomCourse = {
        ...existing,
        weights: candidateWeights,
        students:
          action === 'LOCK' && Array.isArray(body.students)
            ? body.students.map((st: any) => ({
                ...st,
                scores: normalizeStudentScoresTo5Part(st.scores)
              }))
            : existing.students,
        grade_lock_status: action === 'LOCK' ? 'LOCKED' : 'UNLOCKED',
        grade_locked_at: action === 'LOCK' ? nowIso : existing.grade_locked_at,
        grade_locked_by: action === 'LOCK' ? actorDisplay : existing.grade_locked_by,
        grade_unlocked_at: action === 'UNLOCK' ? nowIso : existing.grade_unlocked_at,
        grade_unlocked_by: action === 'UNLOCK' ? actorDisplay : existing.grade_unlocked_by,
        grade_lock_history: [historyEntry, ...(existing.grade_lock_history || [])].slice(0, 30)
      };

      const nextCourses = [...state.courses];
      nextCourses[idx] = updatedCourse;
      const next = await saveState({ ...state, courses: nextCourses });

      await dbAddAuditLog({
        id: `aud-grlock-${Date.now()}`,
        user_id: caller!.id,
        user_name: caller!.full_name,
        user_role: caller!.role_code,
        action: action === 'LOCK' ? 'GRADE_LOCK_SUBMIT_MEASUREMENT' : 'GRADE_UNLOCK_BY_MEASUREMENT_ADMIN',
        target_type: 'DATA_RECORD',
        target_id: updatedCourse.id,
        details: {
          course_code: updatedCourse.course_code,
          course_name: updatedCourse.course_name,
          grade_lock_status: updatedCourse.grade_lock_status,
          note: historyEntry.note
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'TRCT-Grade-Lock-Protocol',
        severity: action === 'UNLOCK' ? 'WARNING' : 'INFO',
        is_immutable: true,
        created_at: nowIso
      }).catch(() => null);

      res.json({
        success: true,
        message:
          action === 'LOCK'
            ? `ยืนยันส่งผลคะแนนวิชา ${updatedCourse.course_code} ให้งานวัดผลเรียบร้อยแล้ว (สถานะ: ล็อกช่องกรอกคะแนนทั้งหมด)`
            : `ปลดล็อกคะแนนวิชา ${updatedCourse.course_code} โดยเจ้าหน้าที่งานวัดผล/แอดมินเรียบร้อยแล้ว`,
        data: next,
        course: updatedCourse
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถเปลี่ยนสถานะล็อกคะแนนได้' });
    }
  });

  // 4. Delete Course
  router.delete('/subject-classroom/courses/:courseId', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์ลบรายวิชา' });
      }
      const state = await loadState();
      const courseId = req.params.courseId;
      const next = await saveState({
        ...state,
        courses: state.courses.filter((c) => c.id !== courseId),
        attendance_sessions: state.attendance_sessions.filter((a) => a.course_id !== courseId),
        assignments: state.assignments.filter((a) => a.course_id !== courseId),
        submissions: state.submissions.filter((s) => s.course_id !== courseId)
      });
      res.json({ success: true, message: 'ลบรายวิชาเรียบร้อยแล้ว', data: next });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'ลบรายวิชาไม่สำเร็จ' });
    }
  });

  // 5. Save Period Attendance (with duplicate-period guard)
  router.post('/subject-classroom/attendance', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'เฉพาะครูผู้สอนเท่านั้นที่เช็คชื่อรายคาบได้' });
      }

      const body = req.body || {};
      const courseId = String(body.course_id || '').trim();
      const date = String(body.date || '').trim();
      const periodNo = Number(body.period_no);
      const topic = String(body.topic || '').trim();
      const records = (body.records || {}) as Record<string, AttendanceStatus>;
      const allowOverwrite = Boolean(body.allow_overwrite);

      if (!courseId || !date || !Number.isFinite(periodNo) || periodNo < 1 || periodNo > 12) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุรายวิชา วันที่ และคาบเรียนให้ครบถ้วน' });
      }

      const state = await loadState();
      const existingIdx = state.attendance_sessions.findIndex(
        (s) => s.course_id === courseId && s.date === date && s.period_no === periodNo
      );

      if (existingIdx !== -1 && !allowOverwrite) {
        return res.status(409).json({
          success: false,
          duplicate: true,
          error: `ป้องกันการเช็คชื่อซ้ำ: คาบที่ ${periodNo} วันที่ ${date} ถูกบันทึกไว้แล้ว (หากต้องการแก้ไข กรุณากดปลดล็อกแก้ไขคาบเดิม)`
        });
      }

      const nowIso = new Date().toISOString();
      const nextSessions = [...state.attendance_sessions];
      if (existingIdx !== -1) {
        nextSessions[existingIdx] = {
          ...nextSessions[existingIdx],
          topic: topic || nextSessions[existingIdx].topic,
          records,
          updated_at: nowIso,
          recorded_by: caller!.full_name
        };
      } else {
        nextSessions.unshift({
          id: `att-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          course_id: courseId,
          date,
          period_no: periodNo,
          topic: topic || `การเรียนการสอนคาบที่ ${periodNo}`,
          recorded_by: caller!.full_name,
          recorded_at: nowIso,
          records
        });
      }

      const next = await saveState({
        ...state,
        attendance_sessions: nextSessions
      });

      res.status(existingIdx !== -1 ? 200 : 201).json({
        success: true,
        message:
          existingIdx !== -1
            ? `อัปเดตบันทึกเช็คชื่อคาบที่ ${periodNo} วันที่ ${date} เรียบร้อยแล้ว`
            : `บันทึกเช็คชื่อคาบที่ ${periodNo} วันที่ ${date} สำเร็จเรียบร้อยแล้ว`,
        data: next
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'บันทึกการเช็คชื่อไม่สำเร็จ' });
    }
  });

  // 6. Create Assignment with Rubric
  router.post('/subject-classroom/assignments', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'เฉพาะครูผู้สอนหรือแอดมินเท่านั้นที่สร้างใบงานได้' });
      }

      const body = req.body || {};
      const courseId = String(body.course_id || '').trim();
      const title = String(body.title || '').trim();
      if (!courseId || !title) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุรายวิชาและหัวข้อใบงาน' });
      }

      const rubric: RubricCriterion[] = Array.isArray(body.rubric)
        ? body.rubric
            .filter((r: any) => String(r?.title || '').trim())
            .map((r: any, idx: number) => ({
              id: String(r.id || `rub-${Date.now()}-${idx}`),
              title: String(r.title).trim(),
              description: String(r.description || '').trim(),
              max_score: Math.max(1, Number(r.max_score) || 5)
            }))
        : [];

      const rubricSum = rubric.reduce((sum, r) => sum + r.max_score, 0);
      const maxScore = rubricSum > 0 ? rubricSum : Math.max(1, Number(body.max_score) || 10);

      const newAssignment: ClassroomAssignment = {
        id: `asg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        course_id: courseId,
        title,
        description: String(body.description || '').trim(),
        category: (['homework', 'quiz', 'worksheets', 'exercises', 'project'].includes(body.category)
          ? body.category
          : 'homework') as AssignmentCategory,
        due_at: String(body.due_at || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16)),
        max_score: maxScore,
        rubric:
          rubric.length > 0
            ? rubric
            : [
                {
                  id: `rub-${Date.now()}-0`,
                  title: 'ความถูกต้องและครบถ้วนของชิ้นงาน',
                  description: 'เนื้อหาถูกต้องตามคำชี้แจงใบงาน',
                  max_score: maxScore
                }
              ],
        created_by: caller!.full_name,
        created_at: new Date().toISOString()
      };

      const state = await loadState();
      const next = await saveState({
        ...state,
        assignments: [newAssignment, ...state.assignments]
      });

      res.status(201).json({
        success: true,
        message: `สร้างใบงาน "${title}" สำเร็จ`,
        data: next,
        assignment: newAssignment
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'สร้างใบงานไม่สำเร็จ' });
    }
  });

  // 7. Delete Assignment
  router.delete('/subject-classroom/assignments/:assignmentId', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์ลบใบงาน' });
      }
      const state = await loadState();
      const id = req.params.assignmentId;
      const next = await saveState({
        ...state,
        assignments: state.assignments.filter((a) => a.id !== id),
        submissions: state.submissions.filter((s) => s.assignment_id !== id)
      });
      res.json({ success: true, message: 'ลบใบงานเรียบร้อยแล้ว', data: next });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'ลบใบงานไม่สำเร็จ' });
    }
  });

  // 8. Student Submit Assignment
  router.post('/subject-classroom/submissions', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนส่งงาน' });
      }
      const body = req.body || {};
      const courseId = String(body.course_id || '').trim();
      const assignmentId = String(body.assignment_id || '').trim();
      const studentCode = String(body.student_code || caller.username || caller.id).trim();
      const studentName = String(body.student_name || caller.full_name).trim();

      if (!courseId || !assignmentId || !studentCode) {
        return res.status(400).json({ success: false, error: 'ข้อมูลการส่งงานไม่ครบถ้วน' });
      }

      const fileName = String(body.file_name || '').trim();
      const externalLink = String(body.external_link || '').trim();
      if (!fileName && !externalLink) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาอัปโหลดไฟล์งาน (PDF, Word, รูปภาพ) หรือแนบลิงก์ผลงานอย่างน้อย 1 รายการ'
        });
      }

      const state = await loadState();
      const assignment = state.assignments.find((a) => a.id === assignmentId);
      if (!assignment) {
        return res.status(404).json({ success: false, error: 'ไม่พบใบงานที่ต้องการส่ง' });
      }

      const now = new Date();
      const dueDate = new Date(assignment.due_at);
      const isLate = !Number.isNaN(dueDate.getTime()) && now.getTime() > dueDate.getTime();
      const status: SubmissionStatus = isLate ? 'LATE_SUBMITTED' : 'SUBMITTED';

      const existingIdx = state.submissions.findIndex(
        (s) => s.assignment_id === assignmentId && s.student_code === studentCode
      );

      const nextSubmissions = [...state.submissions];
      const submissionRecord: ClassroomSubmission = {
        id: existingIdx !== -1 ? nextSubmissions[existingIdx].id : `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        course_id: courseId,
        assignment_id: assignmentId,
        student_code: studentCode,
        student_name: studentName,
        status,
        submitted_at: now.toISOString(),
        file_name: fileName || undefined,
        file_type: body.file_type ? String(body.file_type) : undefined,
        file_size_bytes: body.file_size_bytes ? Number(body.file_size_bytes) : undefined,
        file_data_url:
          typeof body.file_data_url === 'string' && body.file_data_url.length <= 2_500_000
            ? body.file_data_url
            : undefined,
        external_link: externalLink || undefined,
        student_note: String(body.student_note || '').trim(),
        revision_count:
          existingIdx !== -1 ? (nextSubmissions[existingIdx].revision_count || 0) + 1 : 0
      };

      if (existingIdx !== -1) {
        nextSubmissions[existingIdx] = submissionRecord;
      } else {
        nextSubmissions.unshift(submissionRecord);
      }

      const next = await saveState({
        ...state,
        submissions: nextSubmissions
      });

      res.status(201).json({
        success: true,
        message: isLate
          ? `ส่งงาน "${assignment.title}" เรียบร้อยแล้ว (สถานะ: ส่งล่าช้า)`
          : `ส่งงาน "${assignment.title}" เรียบร้อยแล้ว`,
        data: next,
        submission: submissionRecord
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'ส่งงานออนไลน์ไม่สำเร็จ' });
    }
  });

  // 9. Teacher Grade Submission
  router.post('/subject-classroom/grade', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'เฉพาะครูผู้สอนเท่านั้นที่ตรวจงานและให้คะแนนได้' });
      }

      const body = req.body || {};
      const courseId = String(body.course_id || '').trim();
      const assignmentId = String(body.assignment_id || '').trim();
      const studentCode = String(body.student_code || '').trim();
      const studentName = String(body.student_name || '').trim();
      const actionType: 'GRADE' | 'RETURN_REVISION' =
        body.action === 'RETURN_REVISION' ? 'RETURN_REVISION' : 'GRADE';
      const rubricScores = (body.rubric_scores || {}) as Record<string, number>;
      const teacherFeedback = String(body.teacher_feedback || '').trim();
      const notifyInApp = body.notify_in_app !== false;
      const notifyTelegram = Boolean(body.notify_telegram);
      const notifyLine = Boolean(body.notify_line);

      const state = await loadState();
      const course = state.courses.find((c) => c.id === courseId);
      const assignment = state.assignments.find((a) => a.id === assignmentId);
      if (!course || !assignment) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายวิชาหรือใบงานที่ระบุ' });
      }

      const totalScore = assignment.rubric.reduce((sum, crit) => {
        const val = Number(rubricScores[crit.id] ?? 0);
        return sum + Math.max(0, Math.min(crit.max_score, Number.isFinite(val) ? val : 0));
      }, 0);

      const nowIso = new Date().toISOString();
      const nextSubmissions = [...state.submissions];
      const existingIdx = nextSubmissions.findIndex(
        (s) => s.assignment_id === assignmentId && s.student_code === studentCode
      );

      const updatedSub: ClassroomSubmission = {
        ...(existingIdx !== -1
          ? nextSubmissions[existingIdx]
          : {
              id: `sub-grd-${Date.now()}`,
              course_id: courseId,
              assignment_id: assignmentId,
              student_code: studentCode,
              student_name: studentName || studentCode
            }),
        status: actionType === 'RETURN_REVISION' ? 'REVISION_REQUESTED' : 'GRADED',
        rubric_scores: rubricScores,
        total_score: actionType === 'RETURN_REVISION' ? undefined : totalScore,
        teacher_feedback: teacherFeedback,
        graded_by: caller!.full_name,
        graded_at: nowIso
      };

      if (existingIdx !== -1) {
        nextSubmissions[existingIdx] = updatedSub;
      } else {
        nextSubmissions.unshift(updatedSub);
      }

      // Map assignment category to 5-part score key (homework or quiz) if course is not locked
      const targetScoreKey: 'homework' | 'quiz' =
        assignment.category === 'quiz' || assignment.category === 'exercises' ? 'quiz' : 'homework';

      const nextCourses = state.courses.map((c) => {
        if (c.id !== courseId || c.grade_lock_status === 'LOCKED') return c;
        const matchingAssignments = state.assignments.filter((a) => {
          if (a.course_id !== courseId) return false;
          const mappedKey = a.category === 'quiz' || a.category === 'exercises' ? 'quiz' : 'homework';
          return mappedKey === targetScoreKey;
        });
        const categoryWeight = c.weights[targetScoreKey] || 0;
        const totalMaxAcrossCat = matchingAssignments.reduce((sum, a) => sum + (a.max_score || 0), 0);

        return {
          ...c,
          students: c.students.map((st) => {
            if (st.student_code !== studentCode) return st;
            if (actionType === 'RETURN_REVISION' || totalMaxAcrossCat <= 0) return st;

            const earnedAcrossCat = matchingAssignments.reduce((sum, a) => {
              const sub = nextSubmissions.find(
                (s) => s.assignment_id === a.id && s.student_code === studentCode && s.status === 'GRADED'
              );
              return sum + Number(sub?.total_score ?? 0);
            }, 0);

            const scaledScore = Number(((earnedAcrossCat / totalMaxAcrossCat) * categoryWeight).toFixed(1));
            return {
              ...st,
              scores: {
                ...st.scores,
                [targetScoreKey]: Math.min(categoryWeight, scaledScore)
              }
            };
          })
        };
      });

      const studentObj = course.students.find((s) => s.student_code === studentCode);
      const displayStudent = studentObj?.full_name || studentName || studentCode;
      const summaryMessage =
        actionType === 'RETURN_REVISION'
          ? `[TRCT Subject Classroom] วิชา ${course.course_code} ${course.course_name}\nนักเรียน: ${displayStudent} (${studentCode})\nงาน: ${assignment.title}\nสถานะ: ครูส่งกลับให้แก้ไข\nข้อเสนอแนะ: ${teacherFeedback || 'กรุณาปรับปรุงผลงานและส่งใหม่'}`
          : `[TRCT Subject Classroom] วิชา ${course.course_code} ${course.course_name}\nนักเรียน: ${displayStudent} (${studentCode})\nงาน: ${assignment.title}\nผลตรวจ: ได้คะแนน ${totalScore}/${assignment.max_score} คะแนน\nข้อเสนอแนะ: ${teacherFeedback || 'ตรวจประเมินเรียบร้อยแล้ว'}`;

      const newLogs: ClassroomNotificationLog[] = [];

      if (notifyInApp) {
        await dbAddNotification({
          id: `ntf-cls-${Date.now()}`,
          recipient_user_id: studentCode || caller!.id,
          title:
            actionType === 'RETURN_REVISION'
              ? `ส่งกลับแก้ไขงาน: ${assignment.title}`
              : `ประกาศคะแนนตรวจงาน: ${assignment.title} (${totalScore}/${assignment.max_score})`,
          message: `${displayStudent} · วิชา ${course.course_code} ${course.course_name} · ${teacherFeedback || 'ตรวจสอบรายละเอียดได้ในระบบจัดการชั้นเรียน'}`,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: nowIso
        }).catch(() => null);

        await dbInsertTaskNotification({
          title:
            actionType === 'RETURN_REVISION'
              ? `[ชั้นเรียน] ส่งกลับแก้ไข: ${assignment.title} (${displayStudent})`
              : `[ชั้นเรียน] ตรวจงานแล้ว: ${assignment.title} (${totalScore}/${assignment.max_score})`,
          description: summaryMessage,
          department: `กลุ่มงานวิชาการ (${course.class_level})`,
          assigned_to_name: `${displayStudent} และผู้ปกครอง`,
          status: actionType === 'RETURN_REVISION' ? 'IN_PROGRESS' : 'COMPLETED',
          priority: actionType === 'RETURN_REVISION' ? 'HIGH' : 'NORMAL'
        }).catch(() => null);

        newLogs.push({
          id: `nlog-app-${Date.now()}`,
          sent_at: nowIso,
          channel: 'IN_APP',
          recipient: `นักเรียน ${displayStudent} และผู้ปกครอง`,
          message: summaryMessage,
          status: 'SENT',
          detail: 'บันทึกแจ้งเตือนในระบบพอร์ทัลนักเรียนและผู้ปกครองแล้ว'
        });
      }

      if (notifyTelegram) {
        const tgRes = await sendExternalNotification('TELEGRAM', state.notification_config, summaryMessage);
        newLogs.push({
          id: `nlog-tg-${Date.now() + 1}`,
          sent_at: nowIso,
          channel: 'TELEGRAM',
          recipient: state.notification_config.telegram_chat_id || 'Telegram Group',
          message: summaryMessage,
          status: tgRes.status,
          detail: tgRes.detail
        });
      }

      if (notifyLine) {
        const lineRes = await sendExternalNotification('LINE', state.notification_config, summaryMessage);
        newLogs.push({
          id: `nlog-line-${Date.now() + 2}`,
          sent_at: nowIso,
          channel: 'LINE',
          recipient: 'LINE ผู้ปกครอง/นักเรียน',
          message: summaryMessage,
          status: lineRes.status,
          detail: lineRes.detail
        });
      }

      const next = await saveState({
        ...state,
        courses: nextCourses,
        submissions: nextSubmissions,
        notification_logs: [...newLogs, ...state.notification_logs].slice(0, 80)
      });

      await dbAddAuditLog({
        id: `aud-cls-grd-${Date.now()}`,
        user_id: caller!.id,
        user_name: caller!.full_name,
        user_role: caller!.role_code,
        action: actionType === 'RETURN_REVISION' ? 'CLASSROOM_RETURN_REVISION' : 'CLASSROOM_GRADE_SUBMISSION',
        target_type: 'DATA_RECORD',
        target_id: updatedSub.id,
        details: {
          course_code: course.course_code,
          assignment: assignment.title,
          student_code: studentCode,
          total_score: updatedSub.total_score
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'TRCT-Subject-Classroom',
        severity: 'INFO',
        is_immutable: true,
        created_at: nowIso
      }).catch(() => null);

      res.json({
        success: true,
        message:
          actionType === 'RETURN_REVISION'
            ? `ส่งกลับงานของ ${displayStudent} ให้แก้ไขและส่งแจ้งเตือนแล้ว`
            : `บันทึกคะแนน ${totalScore}/${assignment.max_score} ให้ ${displayStudent} และส่งแจ้งเตือนแล้ว`,
        data: next,
        notification_results: newLogs
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'บันทึกผลตรวจงานไม่สำเร็จ' });
    }
  });

  // 10. Save & Test Telegram / LINE Notification Config
  router.put('/subject-classroom/notification-config', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์ตั้งค่าช่องทางแจ้งเตือน' });
      }
      const state = await loadState();
      const body = req.body || {};
      const nextConfig: ClassroomNotificationConfig = {
        telegram_bot_token: String(body.telegram_bot_token ?? state.notification_config.telegram_bot_token ?? '').trim(),
        telegram_chat_id: String(body.telegram_chat_id ?? state.notification_config.telegram_chat_id ?? '').trim(),
        line_webhook_or_notify_token: String(
          body.line_webhook_or_notify_token ?? state.notification_config.line_webhook_or_notify_token ?? ''
        ).trim(),
        line_channel_mode: body.line_channel_mode === 'LINE_NOTIFY' ? 'LINE_NOTIFY' : 'WEBHOOK_URL',
        auto_notify_student_parent:
          typeof body.auto_notify_student_parent === 'boolean'
            ? body.auto_notify_student_parent
            : state.notification_config.auto_notify_student_parent
      };

      const next = await saveState({
        ...state,
        notification_config: nextConfig
      });

      res.json({
        success: true,
        message: 'บันทึกการตั้งค่าแจ้งเตือน Telegram / LINE เรียบร้อยแล้ว',
        data: next
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'บันทึกการตั้งค่าแจ้งเตือนไม่สำเร็จ' });
    }
  });

  router.post('/subject-classroom/test-notification', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์ทดสอบส่งแจ้งเตือน' });
      }
      const state = await loadState();
      const channel: 'TELEGRAM' | 'LINE' = req.body?.channel === 'TELEGRAM' ? 'TELEGRAM' : 'LINE';
      const configOverride: ClassroomNotificationConfig = {
        ...state.notification_config,
        ...(req.body?.config || {})
      };
      const testMessage = `[TRCT Subject Classroom] ทดสอบการเชื่อมต่อแจ้งเตือนผลการเรียนและงานรายวิชา โดย ${caller!.full_name} (${new Date().toLocaleString('th-TH')})`;
      const result = await sendExternalNotification(channel, configOverride, testMessage);

      const logItem: ClassroomNotificationLog = {
        id: `nlog-test-${Date.now()}`,
        sent_at: new Date().toISOString(),
        channel,
        recipient: channel === 'TELEGRAM' ? configOverride.telegram_chat_id || 'Telegram' : 'LINE',
        message: testMessage,
        status: result.status,
        detail: result.detail
      };

      const next = await saveState({
        ...state,
        notification_config: configOverride,
        notification_logs: [logItem, ...state.notification_logs].slice(0, 80)
      });

      res.json({
        success: result.status === 'SENT',
        message: result.detail,
        data: next
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'ทดสอบส่งแจ้งเตือนไม่สำเร็จ' });
    }
  });

  // ===========================================================================
  // 11. 16-Indicator Teacher & Advisor Evaluation Endpoints
  // ===========================================================================
  router.get('/subject-classroom/evaluations', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      const classroomState = await loadState();
      const evalState = await loadEvaluationState(classroomState.courses);

      const studentCode = String(
        req.query.student_code ||
          (caller as any)?.student_code ||
          (caller?.role_code === 'STUDENT' ? caller.username : '6720101001') ||
          '6720101001'
      ).trim();

      const studentResponses = evalState.responses.filter((r) => r.student_code === studentCode);
      const completedTargetIds = new Set(studentResponses.map((r) => r.target_id));
      const pendingTargets = evalState.targets.filter((t) => !completedTargetIds.has(t.id));
      const allCompleted = pendingTargets.length === 0 && evalState.targets.length > 0;

      const summaries = evalState.targets.map((target) =>
        computeTargetEvaluationSummary(target, evalState.responses, evalState.min_respondents_for_sd)
      );

      res.json({
        success: true,
        data: {
          semester: evalState.semester,
          min_respondents_for_sd: evalState.min_respondents_for_sd,
          indicators: STANDARD_16_EVALUATION_INDICATORS,
          targets: evalState.targets,
          student_status: {
            student_code: studentCode,
            total_targets: evalState.targets.length,
            completed_count: evalState.targets.length - pendingTargets.length,
            pending_count: pendingTargets.length,
            all_completed: allCompleted,
            grade_view_locked: !allCompleted,
            completed_target_ids: Array.from(completedTargetIds),
            pending_targets: pendingTargets,
            student_responses: studentResponses
          },
          teacher_summaries: summaries
        }
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถโหลดข้อมูลแบบประเมินครูผู้สอน 16 ตัวชี้วัดได้'
      });
    }
  });

  router.post('/subject-classroom/evaluations/submit', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      const body = req.body || {};
      const targetId = String(body.target_id || '').trim();
      const studentCode = String(
        body.student_code ||
          (caller as any)?.student_code ||
          (caller?.role_code === 'STUDENT' ? caller.username : '6720101001') ||
          '6720101001'
      ).trim();
      const studentName = String(body.student_name || caller?.full_name || 'นายสมชาย รักเรียน').trim();
      const rawScores = (body.scores || {}) as Record<string, number>;
      const comment = String(body.comment || '').trim();

      if (!targetId) {
        return res.status(400).json({ success: false, error: 'กรุณาเลือกรายวิชาหรือครูที่ต้องการประเมิน' });
      }

      const validatedScores: Record<number, number> = {};
      for (const ind of STANDARD_16_EVALUATION_INDICATORS) {
        const val = Number(rawScores[ind.id] ?? rawScores[String(ind.id)] ?? 0);
        if (!Number.isFinite(val) || val < 1 || val > 5) {
          return res.status(400).json({
            success: false,
            error: `กรุณาให้คะแนนตัวชี้วัดข้อที่ ${ind.id} (ระดับ 1 ถึง 5) ให้ครบถ้วนทุกข้อ`
          });
        }
        validatedScores[ind.id] = Math.round(val);
      }

      const classroomState = await loadState();
      const evalState = await loadEvaluationState(classroomState.courses);
      const target = evalState.targets.find((t) => t.id === targetId);
      if (!target) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายวิชาหรือครูที่ระบุ' });
      }

      const nowIso = new Date().toISOString();
      const existingIdx = evalState.responses.findIndex(
        (r) => r.target_id === targetId && r.student_code === studentCode
      );

      const nextResponses = [...evalState.responses];
      const record: EvaluationResponseRecord = {
        id: existingIdx !== -1 ? nextResponses[existingIdx].id : `ev-sub-${Date.now()}`,
        target_id: targetId,
        student_code: studentCode,
        student_name: studentName,
        semester: evalState.semester,
        scores: validatedScores,
        comment,
        submitted_at: nowIso
      };

      if (existingIdx !== -1) {
        nextResponses[existingIdx] = record;
      } else {
        nextResponses.push(record);
      }

      const updatedState: TeacherEvaluationState = {
        ...evalState,
        responses: nextResponses,
        updated_at: nowIso
      };
      await dbSetSetting(TEACHER_EVALUATION_STATE_KEY, updatedState);

      const studentResponses = updatedState.responses.filter((r) => r.student_code === studentCode);
      const completedIds = new Set(studentResponses.map((r) => r.target_id));
      const pendingTargets = updatedState.targets.filter((t) => !completedIds.has(t.id));
      const allCompleted = pendingTargets.length === 0;

      res.status(201).json({
        success: true,
        message: allCompleted
          ? `บันทึกผลประเมิน "${target.course_name}" สำเร็จ — คุณประเมินครบทุกรายวิชาแล้ว ระบบปลดล็อกให้ดูผลการเรียน / GPA ทันที!`
          : `บันทึกผลประเมิน "${target.course_name}" สำเร็จ (เหลืออีก ${pendingTargets.length} รายการเพื่อปลดล็อกผลการเรียน / GPA)`,
        all_completed: allCompleted,
        pending_count: pendingTargets.length
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'ส่งแบบประเมินไม่สำเร็จ' });
    }
  });

  router.post('/subject-classroom/evaluations/reset-student', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      const studentCode = String(
        req.body?.student_code ||
          (caller as any)?.student_code ||
          (caller?.role_code === 'STUDENT' ? caller.username : '6720101001') ||
          '6720101001'
      ).trim();

      const classroomState = await loadState();
      const evalState = await loadEvaluationState(classroomState.courses);
      const firstTargetId = evalState.targets[0]?.id;

      // Keep only the first target evaluated for this student so at least 2 remain pending for testing lockout
      const filteredResponses = evalState.responses.filter(
        (r) => r.student_code !== studentCode || r.target_id === firstTargetId
      );

      const updatedState: TeacherEvaluationState = {
        ...evalState,
        responses: filteredResponses,
        updated_at: new Date().toISOString()
      };
      await dbSetSetting(TEACHER_EVALUATION_STATE_KEY, updatedState);

      res.json({
        success: true,
        message: 'รีเซ็ตสถานะการประเมินของนักเรียนเพื่อทดสอบระบบล็อกการดูเกรด (Mandatory Evaluation Lockout) เรียบร้อยแล้ว'
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'รีเซ็ตสถานะไม่สำเร็จ' });
    }
  });

  router.put('/subject-classroom/evaluations/threshold', async (req: Request, res: Response) => {
    try {
      const caller = (req as AuthedRequest).authUser;
      if (!isTeacherOrAdmin(caller)) {
        return res.status(403).json({ success: false, error: 'เฉพาะครูผู้สอนหรือแอดมินเท่านั้นที่ปรับเกณฑ์ขั้นต่ำ S.D. ได้' });
      }
      const minThreshold = Math.max(2, Math.min(50, Number(req.body?.min_respondents_for_sd) || 5));
      const classroomState = await loadState();
      const evalState = await loadEvaluationState(classroomState.courses);
      const updatedState: TeacherEvaluationState = {
        ...evalState,
        min_respondents_for_sd: minThreshold,
        updated_at: new Date().toISOString()
      };
      await dbSetSetting(TEACHER_EVALUATION_STATE_KEY, updatedState);
      res.json({
        success: true,
        message: `ตั้งค่าเกณฑ์จำนวนผู้ประเมินขั้นต่ำในการแสดงค่า S.D. เป็น ${minThreshold} คน เรียบร้อยแล้ว`
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'บันทึกเกณฑ์ขั้นต่ำไม่สำเร็จ' });
    }
  });

  return router;
}
