/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education (TRCT MIS)
 * Subject Classroom Management API Routes (Course Setup, Period Attendance,
 * Assignments & Submissions, Rubric Grading & Telegram/LINE Notifications)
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

export interface GradeWeights {
  attendance: number;
  worksheets: number;
  exercises: number;
  project: number;
  midterm: number;
  final: number;
}

export interface ClassroomStudent {
  id: string;
  student_code: string;
  full_name: string;
  class_room: string;
  parent_name?: string;
  parent_contact?: string;
  scores: {
    attendance_manual?: number | null;
    worksheets: number;
    exercises: number;
    project: number;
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

export type AssignmentCategory = 'worksheets' | 'exercises' | 'project';

export interface ClassroomAssignment {
  id: string;
  course_id: string;
  title: string;
  description: string;
  category: AssignmentCategory;
  due_at: string; // ISO string or YYYY-MM-DDTHH:mm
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
  weights: GradeWeights;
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

const SUBJECT_CLASSROOM_STATE_KEY = 'trct_subject_classroom_state_v1';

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

async function buildInitialStateFromDb(): Promise<SubjectClassroomState> {
  const dbStudents = await dbListStudents().catch(() => []);
  const seededStudents: ClassroomStudent[] =
    dbStudents.length > 0
      ? dbStudents.slice(0, 12).map((st, idx) => ({
          id: `cls-st-${st.student_code || idx + 1}`,
          student_code: String(st.student_code || `6720101${String(idx + 1).padStart(4, '0')}`),
          full_name: `${st.title || ''}${st.first_name || ''} ${st.last_name || ''}`.trim() || `นักเรียน ${idx + 1}`,
          class_room: `${st.level || 'ปวช.2'}/${st.class_group || '1'}`,
          parent_name: (st as any).parent_name || 'ผู้ปกครองนักเรียน',
          parent_contact: (st as any).parent_phone || '081-000-0000',
          scores: {
            attendance_manual: null,
            worksheets: 15 + (idx % 5),
            exercises: 11 + (idx % 4),
            project: 12 + (idx % 4),
            midterm: 14 + (idx % 6),
            final: 14 + ((idx + 2) % 6)
          }
        }))
      : [
          {
            id: 'cls-st-1',
            student_code: '67202040001',
            full_name: 'นายธนกฤต วงศ์สุวรรณ',
            class_room: 'ปวช.2/1',
            parent_name: 'นางสมหญิง วงศ์สุวรรณ',
            parent_contact: '089-234-5678',
            scores: { attendance_manual: null, worksheets: 18, exercises: 13, project: 14, midterm: 17, final: 18 }
          },
          {
            id: 'cls-st-2',
            student_code: '67202040002',
            full_name: 'นางสาวพิมพ์ชนก ศรีระยอง',
            class_room: 'ปวช.2/1',
            parent_name: 'นายประเสริฐ ศรีระยอง',
            parent_contact: '081-987-6543',
            scores: { attendance_manual: null, worksheets: 19, exercises: 14, project: 15, midterm: 18, final: 19 }
          },
          {
            id: 'cls-st-3',
            student_code: '67202040003',
            full_name: 'นายกิตติพงษ์ จันทร์เพ็ญ',
            class_room: 'ปวช.2/1',
            parent_name: 'นางมาลี จันทร์เพ็ญ',
            parent_contact: '086-456-1234',
            scores: { attendance_manual: null, worksheets: 14, exercises: 10, project: 11, midterm: 13, final: 14 }
          },
          {
            id: 'cls-st-4',
            student_code: '67202040004',
            full_name: 'นางสาวณัฐริกา แสงทอง',
            class_room: 'ปวช.2/1',
            parent_name: 'นายสุรชัย แสงทอง',
            parent_contact: '092-111-2233',
            scores: { attendance_manual: null, worksheets: 17, exercises: 13, project: 13, midterm: 16, final: 17 }
          },
          {
            id: 'cls-st-5',
            student_code: '67202040005',
            full_name: 'นายภาณุวัฒน์ รุ่งเรือง',
            class_room: 'ปวช.2/1',
            parent_name: 'นางวันดี รุ่งเรือง',
            parent_contact: '084-777-8899',
            scores: { attendance_manual: null, worksheets: 12, exercises: 9, project: 10, midterm: 11, final: 12 }
          }
        ];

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
    graded_by: idx === 0 ? 'อ.สมชาย วิชาการดี' : undefined,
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
        teacher_name: 'ครูประจำวิชา (กลุ่มงานวิชาการ)',
        weights: {
          attendance: 10,
          worksheets: 20,
          exercises: 15,
          project: 15,
          midterm: 20,
          final: 20
        },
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
        teacher_name: 'ครูแผนกวิชาช่างยนต์',
        weights: {
          attendance: 10,
          worksheets: 15,
          exercises: 15,
          project: 20,
          midterm: 20,
          final: 20
        },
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
        recorded_by: 'ครูประจำวิชา',
        recorded_at: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
        records: attendanceRecordsDay1
      },
      {
        id: 'att-seed-2',
        course_id: course1Id,
        date: todayStr,
        period_no: 2,
        topic: 'บทที่ 2: ตัวแปร ชนิดข้อมูล และตัวดำเนินการทางตรรกะ',
        recorded_by: 'ครูประจำวิชา',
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
        category: 'worksheets',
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
        created_by: 'ครูประจำวิชา',
        created_at: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
      },
      {
        id: assign2Id,
        course_id: course1Id,
        title: 'โครงงานย่อยที่ 1: พัฒนาแอปคำนวณเวลาเรียนและเช็คสิทธิ์สอบ',
        description:
          'สร้างโปรแกรมรับข้อมูลจำนวนคาบเรียนและคำนวณเปอร์เซ็นต์การเข้าเรียน แสดงแจ้งเตือนเมื่อต่ำกว่า 80% แนบไฟล์รายงานหรือลิงก์ผลงาน',
        category: 'project',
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
        created_by: 'ครูประจำวิชา',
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
    return {
      ...saved,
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

    // LINE channel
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

  // 1. Get complete classroom state + available STD.02 student directory for quick import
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

  // 2. Create or Update Course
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
        weights: {
          attendance: Number(body.weights?.attendance ?? 10),
          worksheets: Number(body.weights?.worksheets ?? 20),
          exercises: Number(body.weights?.exercises ?? 15),
          project: Number(body.weights?.project ?? 15),
          midterm: Number(body.weights?.midterm ?? 20),
          final: Number(body.weights?.final ?? 20)
        },
        students: Array.isArray(body.students) ? body.students : [],
        created_at: new Date().toISOString()
      };

      const next = await saveState({
        ...state,
        courses: [newCourse, ...state.courses]
      });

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

  // 3. Update Course (weights, metadata, student list, scores)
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

      const body = req.body || {};
      const existing = state.courses[idx];
      const updatedCourse: ClassroomCourse = {
        ...existing,
        course_code: body.course_code !== undefined ? String(body.course_code).trim() : existing.course_code,
        course_name: body.course_name !== undefined ? String(body.course_name).trim() : existing.course_name,
        class_level: body.class_level !== undefined ? String(body.class_level).trim() : existing.class_level,
        credits: body.credits !== undefined ? Math.max(0.5, Number(body.credits) || existing.credits) : existing.credits,
        semester: body.semester !== undefined ? String(body.semester).trim() : existing.semester,
        teacher_name: body.teacher_name !== undefined ? String(body.teacher_name).trim() : existing.teacher_name,
        weights: body.weights ? { ...existing.weights, ...body.weights } : existing.weights,
        students: Array.isArray(body.students) ? body.students : existing.students
      };

      const nextCourses = [...state.courses];
      nextCourses[idx] = updatedCourse;
      const next = await saveState({ ...state, courses: nextCourses });

      res.json({
        success: true,
        message: 'บันทึกข้อมูลรายวิชาและคะแนนเรียบร้อยแล้ว',
        data: next
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'บันทึกรายวิชาไม่สำเร็จ' });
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

  // 5. Save Period Attendance (with strict duplicate-period guard unless allow_overwrite=true)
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
        category: (['worksheets', 'exercises', 'project'].includes(body.category)
          ? body.category
          : 'worksheets') as AssignmentCategory,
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

  // 8. Student Submit Assignment (File upload DataURL or External Link)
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

  // 9. Teacher Grade Submission (Rubric scoring, Feedback, Return for Revision + Student/Parent/Telegram/LINE Notifications)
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

      // Sync graded assignment category score into student's course gradebook
      const nextCourses = state.courses.map((c) => {
        if (c.id !== courseId) return c;
        const categoryAssignments = state.assignments.filter(
          (a) => a.course_id === courseId && a.category === assignment.category
        );
        const categoryWeight = c.weights[assignment.category] || 0;
        const totalMaxAcrossCat = categoryAssignments.reduce((sum, a) => sum + (a.max_score || 0), 0);

        return {
          ...c,
          students: c.students.map((st) => {
            if (st.student_code !== studentCode) return st;
            if (actionType === 'RETURN_REVISION' || totalMaxAcrossCat <= 0) return st;

            const earnedAcrossCat = categoryAssignments.reduce((sum, a) => {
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
                [assignment.category]: Math.min(categoryWeight, scaledScore)
              }
            };
          })
        };
      });

      // Build notification message for Student & Parent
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

  return router;
}
