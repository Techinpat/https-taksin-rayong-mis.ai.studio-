/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: ระบบตารางเรียน-ตารางสอน 4 บทบาท, เช็คอิน 2 ทาง (ครู + นักเรียน PIN 4 หลัก) และระบบมอบ-รับมอบการสอนแทน
 * ภายใต้ "กลุ่มงานวิชาการ" (Academic Timetable, Dual Check-In & Substitute Teaching)
 *
 * 1. ตารางเรียนและตารางสอนครบ 4 บทบาท:
 *    - ครูผู้สอน: ดูตารางสอนของตนเอง และตารางสอนรวมแผนกวิชา
 *    - ครูที่ปรึกษา: ดูตารางเรียนห้องในที่ปรึกษา
 *    - นักเรียน: ดูตารางเรียนของตนเอง และค้นหาตารางสอนครูทุกคนได้
 *    - ผู้ปกครอง: ดูตารางเรียนของบุตรหลานได้
 * 2. ระบบเช็คอิน 2 ทาง (ครู + นักเรียน):
 *    - ครูกดเช็คอินเริ่มสอน -> สุ่มรหัส PIN 4 หลักประจำคาบ
 *    - นักเรียนกดปุ่ม "เช็คอินเข้าเรียน" ในหน้า StudentDashboard / โมดูลตารางเรียน
 *    - ระบบแจ้งเตือนสีส้ม-แดงเมื่อนักเรียนลืมเช็คอิน และปุ่มยื่นคำร้องเช็คอินย้อนหลัง
 * 3. ระบบมอบ-รับมอบการสอนแทน (Substitute Teaching):
 *    - ปุ่มมอบการสอนแทนในตารางสอน ค้นหาครูคาบว่างในแผนก
 *    - ส่งแจ้งเตือนให้ครูผู้รับมอบกดยืนยันเพื่อรับสิทธิ์เช็คอินสอนแทน
 *    - สร้างเอกสารบันทึกข้อความ มอบ-รับมอบการสอนแทน ขนาด A4 สั่งพิมพ์ PDF ได้ทันที
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface AcademicTimetableRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

export type DayOfWeekCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI';

export interface AcademicTeacherProfile {
  teacher_id: string;
  teacher_code: string;
  full_name: string;
  position_title: string;
  department_name: string;
  advisor_classroom: string | null;
  phone: string;
}

export interface StudentCheckInEntry {
  student_code: string;
  student_name: string;
  classroom: string;
  status: 'CHECKED_IN' | 'FORGOT_CHECKIN_WARNING' | 'RETRO_REQUESTED' | 'RETRO_APPROVED';
  checked_in_at: string | null;
  retro_reason?: string;
  retro_requested_at?: string | null;
}

export interface TimetablePeriodSlot {
  id: string;
  day_code: DayOfWeekCode;
  day_label: string;
  period_no: number; // คาบที่ 1..8
  time_range: string; // เช่น "08:30 - 09:30"
  subject_code: string;
  subject_name: string;
  department_name: string;
  classroom: string; // เช่น "ปวช. 1/1 (ช่างยนต์)"
  room_no: string;
  original_teacher_id: string;
  original_teacher_name: string;
  active_teacher_id: string;
  active_teacher_name: string;
  is_substituted: boolean;
  substitute_request_id: string | null;
  // Dual Check-In State
  teacher_checked_in: boolean;
  teacher_checked_in_at: string | null;
  teacher_checked_in_by_name: string | null;
  active_pin_4digit: string | null;
  student_checkins: StudentCheckInEntry[];
}

export type SubstituteRequestStatus = 'PENDING_ACCEPTANCE' | 'ACCEPTED' | 'DECLINED';

export interface SubstituteTeachingRequest {
  id: string;
  doc_no: string; // เลขที่บันทึกข้อความ เช่น ศธ.ตส.รย 0519/พ.2569-042
  slot_id: string;
  day_code: DayOfWeekCode;
  day_label: string;
  period_no: number;
  time_range: string;
  teaching_date: string;
  subject_code: string;
  subject_name: string;
  classroom: string;
  room_no: string;
  department_name: string;
  assigner_teacher_id: string;
  assigner_teacher_name: string;
  assigner_position: string;
  substitute_teacher_id: string;
  substitute_teacher_name: string;
  substitute_position: string;
  reason: string;
  teaching_plan_note: string;
  status: SubstituteRequestStatus;
  created_at: string;
  responded_at: string | null;
}

export interface AcademicTimetableSubState {
  teachers: AcademicTeacherProfile[];
  classrooms: Array<{
    classroom: string;
    department_name: string;
    advisor_id: string;
    advisor_name: string;
  }>;
  child_mappings: Array<{
    parent_label: string;
    student_code: string;
    student_name: string;
    classroom: string;
    department_name: string;
    advisor_name: string;
  }>;
  slots: TimetablePeriodSlot[];
  substitute_requests: SubstituteTeachingRequest[];
}

const KEY_ACADEMIC_TIMETABLE_SUB = 'trct_academic_timetable_dual_checkin_sub_v1';

const DEFAULT_TEACHERS: AcademicTeacherProfile[] = [
  {
    teacher_id: 'tch-auto-01',
    teacher_code: 'TRCT-T101',
    full_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
    position_title: 'ครูชำนาญการ / ครูที่ปรึกษา ปวช. 1/1 (ช่างยนต์)',
    department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
    advisor_classroom: 'ปวช. 1/1 (ช่างยนต์)',
    phone: '081-412-7890'
  },
  {
    teacher_id: 'tch-auto-02',
    teacher_code: 'TRCT-T102',
    full_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่',
    position_title: 'ครูผู้สอนสาขาวิชาช่างยนต์ (EV & Hybrid)',
    department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
    advisor_classroom: 'ปวส. 1/1 (เทคนิคยานยนต์ไฟฟ้า)',
    phone: '089-552-3311'
  },
  {
    teacher_id: 'tch-auto-03',
    teacher_code: 'TRCT-T103',
    full_name: 'อ.พงศกร เครื่องมือกล',
    position_title: 'ครูผู้สอนสาขาวิชาช่างกลโรงงาน',
    department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
    advisor_classroom: null,
    phone: '086-711-2233'
  },
  {
    teacher_id: 'tch-it-01',
    teacher_code: 'TRCT-T201',
    full_name: 'อ.วิชัย เทคโนโลยี',
    position_title: 'หัวหน้าแผนกวิชาเทคโนโลยีสารสนเทศ / ครูที่ปรึกษา ปวช. 2/1 (IT)',
    department_name: 'แผนกวิชาเทคโนโลยีสารสนเทศและดิจิทัล',
    advisor_classroom: 'ปวช. 2/1 (เทคโนโลยีสารสนเทศ)',
    phone: '084-901-4455'
  },
  {
    teacher_id: 'tch-it-02',
    teacher_code: 'TRCT-T202',
    full_name: 'อ.พิมพ์มาดา ดิจิทัลมีเดีย',
    position_title: 'ครูผู้สอนสาขาวิชาเทคโนโลยีสารสนเทศ',
    department_name: 'แผนกวิชาเทคโนโลยีสารสนเทศและดิจิทัล',
    advisor_classroom: null,
    phone: '082-304-8899'
  },
  {
    teacher_id: 'tch-acc-01',
    teacher_code: 'TRCT-T301',
    full_name: 'อ.ศิริพร การบัญชี',
    position_title: 'หัวหน้าแผนกวิชาการบัญชี / ครูที่ปรึกษา ปวส. 1/1 (การบัญชี)',
    department_name: 'แผนกวิชาการบัญชีและบริหารธุรกิจ',
    advisor_classroom: 'ปวส. 1/1 (การบัญชี)',
    phone: '085-667-1122'
  },
  {
    teacher_id: 'tch-gen-01',
    teacher_code: 'TRCT-T401',
    full_name: 'อ.นภัสสร วินัยเด่น',
    position_title: 'ครูหมวดวิชาสามัญสัมพันธ์ (ภาษาอังกฤษและทักษะชีวิต)',
    department_name: 'แผนกวิชาสามัญสัมพันธ์',
    advisor_classroom: null,
    phone: '081-889-5544'
  }
];

const DEFAULT_STUDENTS_FOR_CHECKIN = [
  {
    student_code: '6720101001',
    student_name: 'นายสมชาย รักเรียน',
    classroom: 'ปวช. 1/1 (ช่างยนต์)'
  },
  {
    student_code: '6720101002',
    student_name: 'นายธนภัทร สายชล',
    classroom: 'ปวช. 1/1 (ช่างยนต์)'
  },
  {
    student_code: '6720101003',
    student_name: 'นางสาวกมลชนก รักเรียน',
    classroom: 'ปวช. 1/1 (ช่างยนต์)'
  },
  {
    student_code: '6720102005',
    student_name: 'นายภูวดล ช่างกล',
    classroom: 'ปวช. 1/1 (ช่างยนต์)'
  }
];

function buildInitialState(): AcademicTimetableSubState {
  const mkStudentCheckins = (
    primaryStatus: StudentCheckInEntry['status'],
    checkedAt: string | null,
    retroReason?: string
  ): StudentCheckInEntry[] => {
    return DEFAULT_STUDENTS_FOR_CHECKIN.map((stu, idx) => {
      if (idx === 0) {
        return {
          student_code: stu.student_code,
          student_name: stu.student_name,
          classroom: stu.classroom,
          status: primaryStatus,
          checked_in_at: checkedAt,
          retro_reason: retroReason,
          retro_requested_at: primaryStatus === 'RETRO_REQUESTED' ? '2026-11-23T09:40:00.000Z' : null
        };
      }
      return {
        student_code: stu.student_code,
        student_name: stu.student_name,
        classroom: stu.classroom,
        status: idx % 2 === 1 ? 'CHECKED_IN' : 'FORGOT_CHECKIN_WARNING',
        checked_in_at: idx % 2 === 1 ? '2026-11-23T08:35:00.000Z' : null
      };
    });
  };

  return {
    teachers: DEFAULT_TEACHERS,
    classrooms: [
      {
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        advisor_id: 'tch-auto-01',
        advisor_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน'
      },
      {
        classroom: 'ปวส. 1/1 (เทคนิคยานยนต์ไฟฟ้า)',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        advisor_id: 'tch-auto-02',
        advisor_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่'
      },
      {
        classroom: 'ปวช. 2/1 (เทคโนโลยีสารสนเทศ)',
        department_name: 'แผนกวิชาเทคโนโลยีสารสนเทศและดิจิทัล',
        advisor_id: 'tch-it-01',
        advisor_name: 'อ.วิชัย เทคโนโลยี'
      },
      {
        classroom: 'ปวส. 1/1 (การบัญชี)',
        department_name: 'แผนกวิชาการบัญชีและบริหารธุรกิจ',
        advisor_id: 'tch-acc-01',
        advisor_name: 'อ.ศิริพร การบัญชี'
      }
    ],
    child_mappings: [
      {
        parent_label: 'บุตรหลานคนที่ 1: นายสมชาย รักเรียน (6720101001) — ปวช. 1/1 (ช่างยนต์)',
        student_code: '6720101001',
        student_name: 'นายสมชาย รักเรียน',
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        advisor_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน'
      },
      {
        parent_label: 'บุตรหลานคนที่ 2: นางสาวกมลชนก รักเรียน (6720101003) — ปวช. 2/1 (เทคโนโลยีสารสนเทศ)',
        student_code: '6720101003',
        student_name: 'นางสาวกมลชนก รักเรียน',
        classroom: 'ปวช. 2/1 (เทคโนโลยีสารสนเทศ)',
        department_name: 'แผนกวิชาเทคโนโลยีสารสนเทศและดิจิทัล',
        advisor_name: 'อ.วิชัย เทคโนโลยี'
      }
    ],
    slots: [
      {
        id: 'slot-mon-1',
        day_code: 'MON',
        day_label: 'วันจันทร์',
        period_no: 1,
        time_range: '08:30 - 10:30',
        subject_code: '20101-2001',
        subject_name: 'งานเครื่องยนต์แก๊สโซลีนและระบบฉีดเชื้อเพลิงอิเล็กทรอนิกส์',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        room_no: 'อาคารปฏิบัติการช่างยนต์ ห้อง AUTO-101',
        original_teacher_id: 'tch-auto-01',
        original_teacher_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
        active_teacher_id: 'tch-auto-01',
        active_teacher_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
        is_substituted: false,
        substitute_request_id: null,
        teacher_checked_in: true,
        teacher_checked_in_at: '2026-11-23T08:31:00.000Z',
        teacher_checked_in_by_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
        active_pin_4digit: '4829',
        student_checkins: mkStudentCheckins('FORGOT_CHECKIN_WARNING', null)
      },
      {
        id: 'slot-mon-2',
        day_code: 'MON',
        day_label: 'วันจันทร์',
        period_no: 2,
        time_range: '10:30 - 12:30',
        subject_code: '20101-2005',
        subject_name: 'งานระบบส่งกำลังรถยนต์และเกียร์อัตโนมัติ',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        room_no: 'อาคารปฏิบัติการช่างยนต์ ห้อง AUTO-102',
        original_teacher_id: 'tch-auto-01',
        original_teacher_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
        active_teacher_id: 'tch-auto-02',
        active_teacher_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่',
        is_substituted: true,
        substitute_request_id: 'sub-req-001',
        teacher_checked_in: true,
        teacher_checked_in_at: '2026-11-23T10:32:00.000Z',
        teacher_checked_in_by_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่ (สอนแทน)',
        active_pin_4digit: '7391',
        student_checkins: mkStudentCheckins('CHECKED_IN', '2026-11-23T10:35:00.000Z')
      },
      {
        id: 'slot-mon-3',
        day_code: 'MON',
        day_label: 'วันจันทร์',
        period_no: 3,
        time_range: '13:30 - 15:30',
        subject_code: '20000-1201',
        subject_name: 'ภาษาอังกฤษเพื่อการสื่อสารในงานอาชีพ',
        department_name: 'แผนกวิชาสามัญสัมพันธ์',
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        room_no: 'อาคารเรียนรวม ห้อง GEN-304',
        original_teacher_id: 'tch-gen-01',
        original_teacher_name: 'อ.นภัสสร วินัยเด่น',
        active_teacher_id: 'tch-gen-01',
        active_teacher_name: 'อ.นภัสสร วินัยเด่น',
        is_substituted: false,
        substitute_request_id: null,
        teacher_checked_in: true,
        teacher_checked_in_at: '2026-11-23T13:30:00.000Z',
        teacher_checked_in_by_name: 'อ.นภัสสร วินัยเด่น',
        active_pin_4digit: '6154',
        student_checkins: mkStudentCheckins('FORGOT_CHECKIN_WARNING', null)
      },
      {
        id: 'slot-tue-1',
        day_code: 'TUE',
        day_label: 'วันอังคาร',
        period_no: 1,
        time_range: '08:30 - 10:30',
        subject_code: '20101-2102',
        subject_name: 'งานไฟฟ้าและอิเล็กทรอนิกส์ยานยนต์เบื้องต้น',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        room_no: 'ห้องปฏิบัติการยานยนต์ไฟฟ้า EV-Lab 1',
        original_teacher_id: 'tch-auto-02',
        original_teacher_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่',
        active_teacher_id: 'tch-auto-02',
        active_teacher_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่',
        is_substituted: false,
        substitute_request_id: null,
        teacher_checked_in: false,
        teacher_checked_in_at: null,
        teacher_checked_in_by_name: null,
        active_pin_4digit: null,
        student_checkins: mkStudentCheckins('FORGOT_CHECKIN_WARNING', null)
      },
      {
        id: 'slot-tue-2',
        day_code: 'TUE',
        day_label: 'วันอังคาร',
        period_no: 2,
        time_range: '10:30 - 12:30',
        subject_code: '20102-2001',
        subject_name: 'งานเครื่องมือกลเบื้องต้นและงานวัดละเอียด',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        room_no: 'โรงฝึกงานเครื่องมือกล MACH-101',
        original_teacher_id: 'tch-auto-03',
        original_teacher_name: 'อ.พงศกร เครื่องมือกล',
        active_teacher_id: 'tch-auto-03',
        active_teacher_name: 'อ.พงศกร เครื่องมือกล',
        is_substituted: false,
        substitute_request_id: null,
        teacher_checked_in: false,
        teacher_checked_in_at: null,
        teacher_checked_in_by_name: null,
        active_pin_4digit: null,
        student_checkins: mkStudentCheckins('FORGOT_CHECKIN_WARNING', null)
      },
      {
        id: 'slot-wed-1',
        day_code: 'WED',
        day_label: 'วันพุธ',
        period_no: 1,
        time_range: '08:30 - 10:30',
        subject_code: '20901-2002',
        subject_name: 'การเขียนโปรแกรมคอมพิวเตอร์และพัฒนาระบบฐานข้อมูล',
        department_name: 'แผนกวิชาเทคโนโลยีสารสนเทศและดิจิทัล',
        classroom: 'ปวช. 2/1 (เทคโนโลยีสารสนเทศ)',
        room_no: 'ศูนย์คอมพิวเตอร์ ห้อง IT-Lab 401',
        original_teacher_id: 'tch-it-01',
        original_teacher_name: 'อ.วิชัย เทคโนโลยี',
        active_teacher_id: 'tch-it-01',
        active_teacher_name: 'อ.วิชัย เทคโนโลยี',
        is_substituted: false,
        substitute_request_id: null,
        teacher_checked_in: true,
        teacher_checked_in_at: '2026-11-23T08:32:00.000Z',
        teacher_checked_in_by_name: 'อ.วิชัย เทคโนโลยี',
        active_pin_4digit: '9042',
        student_checkins: mkStudentCheckins('CHECKED_IN', '2026-11-23T08:36:00.000Z')
      },
      {
        id: 'slot-wed-2',
        day_code: 'WED',
        day_label: 'วันพุธ',
        period_no: 2,
        time_range: '10:30 - 12:30',
        subject_code: '20901-2006',
        subject_name: 'การออกแบบกราฟิกและสื่อมัลติมีเดียเพื่อธุรกิจดิจิทัล',
        department_name: 'แผนกวิชาเทคโนโลยีสารสนเทศและดิจิทัล',
        classroom: 'ปวช. 2/1 (เทคโนโลยีสารสนเทศ)',
        room_no: 'ศูนย์คอมพิวเตอร์ ห้อง IT-Lab 402',
        original_teacher_id: 'tch-it-02',
        original_teacher_name: 'อ.พิมพ์มาดา ดิจิทัลมีเดีย',
        active_teacher_id: 'tch-it-02',
        active_teacher_name: 'อ.พิมพ์มาดา ดิจิทัลมีเดีย',
        is_substituted: false,
        substitute_request_id: null,
        teacher_checked_in: false,
        teacher_checked_in_at: null,
        teacher_checked_in_by_name: null,
        active_pin_4digit: null,
        student_checkins: mkStudentCheckins('FORGOT_CHECKIN_WARNING', null)
      },
      {
        id: 'slot-thu-1',
        day_code: 'THU',
        day_label: 'วันพฤหัสบดี',
        period_no: 1,
        time_range: '08:30 - 10:30',
        subject_code: '30201-2001',
        subject_name: 'การบัญชีชั้นกลาง 1 และระบบภาษีอากรอิเล็กทรอนิกส์',
        department_name: 'แผนกวิชาการบัญชีและบริหารธุรกิจ',
        classroom: 'ปวส. 1/1 (การบัญชี)',
        room_no: 'อาคารบริหารธุรกิจ ห้อง ACC-201',
        original_teacher_id: 'tch-acc-01',
        original_teacher_name: 'อ.ศิริพร การบัญชี',
        active_teacher_id: 'tch-acc-01',
        active_teacher_name: 'อ.ศิริพร การบัญชี',
        is_substituted: false,
        substitute_request_id: null,
        teacher_checked_in: true,
        teacher_checked_in_at: '2026-11-23T08:29:00.000Z',
        teacher_checked_in_by_name: 'อ.ศิริพร การบัญชี',
        active_pin_4digit: '5518',
        student_checkins: mkStudentCheckins('CHECKED_IN', '2026-11-23T08:34:00.000Z')
      },
      {
        id: 'slot-fri-1',
        day_code: 'FRI',
        day_label: 'วันศุกร์',
        period_no: 1,
        time_range: '08:30 - 10:30',
        subject_code: '30101-2104',
        subject_name: 'เทคโนโลยีแบตเตอรี่แรงดันสูงและระบบขับเคลื่อนยานยนต์ไฟฟ้า (EV)',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        classroom: 'ปวส. 1/1 (เทคนิคยานยนต์ไฟฟ้า)',
        room_no: 'ศูนย์ฝึกยานยนต์ไฟฟ้า EEC ห้อง EV-Center',
        original_teacher_id: 'tch-auto-02',
        original_teacher_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่',
        active_teacher_id: 'tch-auto-02',
        active_teacher_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่',
        is_substituted: false,
        substitute_request_id: null,
        teacher_checked_in: false,
        teacher_checked_in_at: null,
        teacher_checked_in_by_name: null,
        active_pin_4digit: null,
        student_checkins: mkStudentCheckins('FORGOT_CHECKIN_WARNING', null)
      }
    ],
    substitute_requests: [
      {
        id: 'sub-req-001',
        doc_no: 'ศธ.ตส.รย 0519/พ.2569-041',
        slot_id: 'slot-mon-2',
        day_code: 'MON',
        day_label: 'วันจันทร์',
        period_no: 2,
        time_range: '10:30 - 12:30',
        teaching_date: '2026-11-23',
        subject_code: '20101-2005',
        subject_name: 'งานระบบส่งกำลังรถยนต์และเกียร์อัตโนมัติ',
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        room_no: 'อาคารปฏิบัติการช่างยนต์ ห้อง AUTO-102',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        assigner_teacher_id: 'tch-auto-01',
        assigner_teacher_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
        assigner_position: 'ครูชำนาญการ แผนกวิชาช่างยนต์และเครื่องกล',
        substitute_teacher_id: 'tch-auto-02',
        substitute_teacher_name: 'อ.กิตติศักดิ์ ยานยนต์สมัยใหม่',
        substitute_position: 'ครูผู้สอนสาขาวิชาช่างยนต์ (EV & Hybrid)',
        reason: 'ไปราชการประชุมคณะกรรมการประเมินมาตรฐานวิชาชีพ ณ สำนักการศึกษา อบจ.ระยอง',
        teaching_plan_note: 'มอบหมายใบงานปฏิบัติการถอดประกอบชุดคลัตช์และตรวจสอบแรงดันไฮดรอลิกเกียร์อัตโนมัติ (ใบงานที่ 4)',
        status: 'ACCEPTED',
        created_at: '2026-11-22T15:20:00.000Z',
        responded_at: '2026-11-22T16:05:00.000Z'
      },
      {
        id: 'sub-req-002',
        doc_no: 'ศธ.ตส.รย 0519/พ.2569-042',
        slot_id: 'slot-mon-1',
        day_code: 'MON',
        day_label: 'วันจันทร์',
        period_no: 1,
        time_range: '08:30 - 10:30',
        teaching_date: '2026-11-30',
        subject_code: '20101-2001',
        subject_name: 'งานเครื่องยนต์แก๊สโซลีนและระบบฉีดเชื้อเพลิงอิเล็กทรอนิกส์',
        classroom: 'ปวช. 1/1 (ช่างยนต์)',
        room_no: 'อาคารปฏิบัติการช่างยนต์ ห้อง AUTO-101',
        department_name: 'แผนกวิชาช่างยนต์และเครื่องกล',
        assigner_teacher_id: 'tch-auto-01',
        assigner_teacher_name: 'อ.ธีรพงษ์ ช่างกลโรงงาน',
        assigner_position: 'ครูชำนาญการ แผนกวิชาช่างยนต์และเครื่องกล',
        substitute_teacher_id: 'tch-auto-03',
        substitute_teacher_name: 'อ.พงศกร เครื่องมือกล',
        substitute_position: 'ครูผู้สอนสาขาวิชาช่างกลโรงงาน',
        reason: 'นำนักศึกษาเข้าแข่งขันทักษะวิชาชีพสิ่งประดิษฐ์คนรุ่นใหม่ ระดับจังหวัดระยอง',
        teaching_plan_note: 'ให้นักศึกษาทำแบบฝึกหัดวิเคราะห์รหัสปัญหา OBD-II และตรวจเช็คหัวฉีดเชื้อเพลิง',
        status: 'PENDING_ACCEPTANCE',
        created_at: '2026-11-23T08:00:00.000Z',
        responded_at: null
      }
    ]
  };
}

async function getTimetableSubState(): Promise<AcademicTimetableSubState> {
  const saved = await dbGetSetting<AcademicTimetableSubState | null>(
    KEY_ACADEMIC_TIMETABLE_SUB,
    null
  );
  if (saved && Array.isArray(saved.slots) && saved.slots.length > 0) {
    return saved;
  }
  const initial = buildInitialState();
  await dbSetSetting(KEY_ACADEMIC_TIMETABLE_SUB, initial);
  return initial;
}

async function saveTimetableSubState(
  state: AcademicTimetableSubState
): Promise<AcademicTimetableSubState> {
  await dbSetSetting(KEY_ACADEMIC_TIMETABLE_SUB, state);
  return state;
}

export function createAcademicTimetableSubRouter(
  deps: AcademicTimetableRouterDeps
): Router {
  const router = Router();

  // GET full state + free teachers helper
  router.get('/academic/timetable-sub/state', async (_req: Request, res: Response) => {
    try {
      const state = await getTimetableSubState();
      res.json({ success: true, data: state });
    } catch (err) {
      res.status(500).json({
        success: false,
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดข้อมูลระบบตารางเรียน-ตารางสอนและการสอนแทนได้'
      });
    }
  });

  // Teacher Check-In to Start Class -> Generates Random 4-Digit PIN
  router.post(
    '/academic/timetable-sub/slots/:slotId/teacher-checkin',
    async (req: Request, res: Response) => {
      try {
        const user = deps.getAuthUser(req);
        const state = await getTimetableSubState();
        const slot = state.slots.find((s) => s.id === req.params.slotId);
        if (!slot) {
          res.status(404).json({ success: false, error: 'ไม่พบคาบเรียนในตารางสอน' });
          return;
        }

        const now = new Date().toISOString();
        const pin4 = String(Math.floor(1000 + Math.random() * 9000));
        const teacherName =
          String(req.body?.teacher_name || '').trim() ||
          slot.active_teacher_name ||
          user?.full_name ||
          'อ.ธีรพงษ์ ช่างกลโรงงาน';

        slot.teacher_checked_in = true;
        slot.teacher_checked_in_at = now;
        slot.teacher_checked_in_by_name = teacherName;
        slot.active_pin_4digit = pin4;

        await saveTimetableSubState(state);

        await deps.addNotification({
          id: `ntf-pin-${Date.now()}`,
          recipient_user_id: 'ALL',
          title: `ครูเช็คอินเริ่มสอนแล้ว: วิชา ${slot.subject_code} (PIN: ${pin4})`,
          message: `${teacherName} เช็คอินเริ่มสอนวิชา ${slot.subject_name} (${slot.classroom}) รหัส PIN 4 หลักประจำคาบคือ ${pin4}`,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: now
        });

        res.json({
          success: true,
          message: `เช็คอินเริ่มสอนวิชา "${slot.subject_name}" สำเร็จ! ระบบสุ่มรหัส PIN 4 หลักประจำคาบคือ [ ${pin4} ] ให้นักเรียนใช้กดเช็คอินเข้าเรียน`,
          pin_code: pin4,
          data: state
        });
      } catch (err) {
        res.status(500).json({
          success: false,
          error: err instanceof Error ? err.message : 'ไม่สามารถเช็คอินเริ่มการสอนได้'
        });
      }
    }
  );

  // Student Check-In with 4-Digit PIN
  router.post(
    '/academic/timetable-sub/slots/:slotId/student-checkin',
    async (req: Request, res: Response) => {
      try {
        const state = await getTimetableSubState();
        const slot = state.slots.find((s) => s.id === req.params.slotId);
        if (!slot) {
          res.status(404).json({ success: false, error: 'ไม่พบคาบเรียนที่ระบุ' });
          return;
        }

        if (!slot.teacher_checked_in || !slot.active_pin_4digit) {
          res.status(400).json({
            success: false,
            error: 'ครูผู้สอนยังไม่ได้กดเช็คอินเปิดรหัส PIN ประจำคาบเรียนนี้'
          });
          return;
        }

        const enteredPin = String(req.body?.pin_code || '').trim();
        if (enteredPin !== slot.active_pin_4digit) {
          res.status(400).json({
            success: false,
            error: `รหัส PIN 4 หลักไม่ถูกต้อง (กรุณาตรวจสอบรหัส PIN ประจำคาบจากครูผู้สอน: ${slot.active_pin_4digit})`
          });
          return;
        }

        const studentCode = String(req.body?.student_code || '6720101001').trim();
        const studentName = String(req.body?.student_name || 'นายสมชาย รักเรียน').trim();
        const now = new Date().toISOString();

        const existing = slot.student_checkins.find((c) => c.student_code === studentCode);
        if (existing) {
          existing.status = 'CHECKED_IN';
          existing.checked_in_at = now;
        } else {
          slot.student_checkins.unshift({
            student_code: studentCode,
            student_name: studentName,
            classroom: slot.classroom,
            status: 'CHECKED_IN',
            checked_in_at: now
          });
        }

        await saveTimetableSubState(state);
        res.json({
          success: true,
          message: `เช็คอินเข้าเรียนวิชา "${slot.subject_name}" ด้วยรหัส PIN ${enteredPin} สำเร็จ!`,
          data: state
        });
      } catch (err) {
        res.status(500).json({
          success: false,
          error: err instanceof Error ? err.message : 'ไม่สามารถเช็คอินเข้าเรียนได้'
        });
      }
    }
  );

  // Student Retroactive Check-In Request (ยื่นคำร้องเช็คอินย้อนหลังเมื่อลืมเช็คอิน)
  router.post(
    '/academic/timetable-sub/slots/:slotId/retro-request',
    async (req: Request, res: Response) => {
      try {
        const state = await getTimetableSubState();
        const slot = state.slots.find((s) => s.id === req.params.slotId);
        if (!slot) {
          res.status(404).json({ success: false, error: 'ไม่พบคาบเรียนที่ระบุ' });
          return;
        }

        const studentCode = String(req.body?.student_code || '6720101001').trim();
        const studentName = String(req.body?.student_name || 'นายสมชาย รักเรียน').trim();
        const reason =
          String(req.body?.reason || '').trim() ||
          'เข้าเรียนตามปกติแต่โทรศัพท์แบตเตอรี่หมด/ลืมกดเช็คอินในคาบเรียน';
        const now = new Date().toISOString();

        const existing = slot.student_checkins.find((c) => c.student_code === studentCode);
        if (existing) {
          existing.status = 'RETRO_REQUESTED';
          existing.retro_reason = reason;
          existing.retro_requested_at = now;
        } else {
          slot.student_checkins.unshift({
            student_code: studentCode,
            student_name: studentName,
            classroom: slot.classroom,
            status: 'RETRO_REQUESTED',
            checked_in_at: null,
            retro_reason: reason,
            retro_requested_at: now
          });
        }

        await saveTimetableSubState(state);

        await deps.addNotification({
          id: `ntf-retro-${Date.now()}`,
          recipient_user_id: 'ALL',
          title: `คำร้องขอเช็คอินเข้าเรียนย้อนหลัง (${studentName})`,
          message: `${studentName} (${studentCode}) ยื่นคำร้องเช็คอินย้อนหลังวิชา ${slot.subject_code} ${slot.subject_name}: "${reason}"`,
          type: 'APPROVAL_PENDING',
          is_read: false,
          created_at: now
        });

        res.json({
          success: true,
          message: `ส่งคำร้องขอเช็คอินย้อนหลังวิชา "${slot.subject_name}" ไปยัง ${slot.active_teacher_name} เรียบร้อยแล้ว`,
          data: state
        });
      } catch (err) {
        res.status(500).json({
          success: false,
          error: err instanceof Error ? err.message : 'ไม่สามารถส่งคำร้องเช็คอินย้อนหลังได้'
        });
      }
    }
  );

  // Teacher Approves Student Retroactive Check-In Request
  router.post(
    '/academic/timetable-sub/slots/:slotId/approve-retro',
    async (req: Request, res: Response) => {
      try {
        const state = await getTimetableSubState();
        const slot = state.slots.find((s) => s.id === req.params.slotId);
        if (!slot) {
          res.status(404).json({ success: false, error: 'ไม่พบคาบเรียนที่ระบุ' });
          return;
        }

        const studentCode = String(req.body?.student_code || '6720101001').trim();
        const entry = slot.student_checkins.find((c) => c.student_code === studentCode);
        if (!entry) {
          res.status(404).json({ success: false, error: 'ไม่พบรายการคำร้องของนักเรียน' });
          return;
        }

        const now = new Date().toISOString();
        entry.status = 'RETRO_APPROVED';
        entry.checked_in_at = now;

        await saveTimetableSubState(state);
        res.json({
          success: true,
          message: `อนุมัติคำร้องเช็คอินย้อนหลังของ ${entry.student_name} เรียบร้อยแล้ว`,
          data: state
        });
      } catch (err) {
        res.status(500).json({
          success: false,
          error: err instanceof Error ? err.message : 'ไม่สามารถอนุมัติคำร้องเช็คอินย้อนหลังได้'
        });
      }
    }
  );

  // Create Substitute Teaching Request (มอบการสอนแทน)
  router.post('/academic/timetable-sub/substitute-requests', async (req: Request, res: Response) => {
    try {
      const state = await getTimetableSubState();
      const slot = state.slots.find((s) => s.id === req.body?.slot_id);
      if (!slot) {
        res.status(404).json({ success: false, error: 'ไม่พบคาบสอนที่ต้องการมอบการสอนแทน' });
        return;
      }

      const subTeacher = state.teachers.find(
        (t) => t.teacher_id === req.body?.substitute_teacher_id
      );
      if (!subTeacher) {
        res.status(400).json({ success: false, error: 'กรุณาเลือกครูผู้รับมอบการสอนแทน' });
        return;
      }

      const assignerTeacher =
        state.teachers.find((t) => t.teacher_id === slot.original_teacher_id) ||
        state.teachers[0];

      const now = new Date().toISOString();
      const seq = String(state.substitute_requests.length + 42).padStart(3, '0');
      const newReq: SubstituteTeachingRequest = {
        id: `sub-req-${Date.now()}`,
        doc_no: `ศธ.ตส.รย 0519/พ.2569-${seq}`,
        slot_id: slot.id,
        day_code: slot.day_code,
        day_label: slot.day_label,
        period_no: slot.period_no,
        time_range: slot.time_range,
        teaching_date: String(req.body?.teaching_date || now.slice(0, 10)),
        subject_code: slot.subject_code,
        subject_name: slot.subject_name,
        classroom: slot.classroom,
        room_no: slot.room_no,
        department_name: slot.department_name,
        assigner_teacher_id: assignerTeacher.teacher_id,
        assigner_teacher_name: assignerTeacher.full_name,
        assigner_position: assignerTeacher.position_title,
        substitute_teacher_id: subTeacher.teacher_id,
        substitute_teacher_name: subTeacher.full_name,
        substitute_position: subTeacher.position_title,
        reason:
          String(req.body?.reason || '').trim() ||
          'ติดราชการด่วนตามคำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        teaching_plan_note:
          String(req.body?.teaching_plan_note || '').trim() ||
          'ดำเนินการสอนตามแผนการจัดการเรียนรู้และใบงานประจำสัปดาห์',
        status: 'PENDING_ACCEPTANCE',
        created_at: now,
        responded_at: null
      };

      state.substitute_requests.unshift(newReq);
      await saveTimetableSubState(state);

      await deps.addNotification({
        id: `ntf-sub-${Date.now()}`,
        recipient_user_id: 'ALL',
        title: `แจ้งเตือนขออนุมัติมอบการสอนแทน (${newReq.doc_no})`,
        message: `${newReq.assigner_teacher_name} ขอมอบการสอนแทนวิชา ${newReq.subject_code} ${newReq.subject_name} (${newReq.classroom}) ให้แก่ ${newReq.substitute_teacher_name} กรุณากดยืนยันรับมอบการสอนแทน`,
        type: 'APPROVAL_PENDING',
        is_read: false,
        created_at: now
      });

      res.status(201).json({
        success: true,
        message: `ส่งคำขอมอบการสอนแทน (${newReq.doc_no}) และแจ้งเตือนไปยัง "${subTeacher.full_name}" เพื่อกดยืนยันรับสิทธิ์เช็คอินสอนแทนแล้ว`,
        data: state
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถสร้างรายการมอบการสอนแทนได้'
      });
    }
  });

  // Substitute Teacher Accepts or Declines Request -> Grants Check-In Authority
  router.patch(
    '/academic/timetable-sub/substitute-requests/:id/respond',
    async (req: Request, res: Response) => {
      try {
        const state = await getTimetableSubState();
        const subReq = state.substitute_requests.find((r) => r.id === req.params.id);
        if (!subReq) {
          res.status(404).json({ success: false, error: 'ไม่พบรายการมอบการสอนแทนที่ระบุ' });
          return;
        }

        const decision =
          req.body?.decision === 'DECLINED' ? 'DECLINED' : ('ACCEPTED' as SubstituteRequestStatus);
        const now = new Date().toISOString();
        subReq.status = decision;
        subReq.responded_at = now;

        const slot = state.slots.find((s) => s.id === subReq.slot_id);
        if (slot && decision === 'ACCEPTED') {
          slot.active_teacher_id = subReq.substitute_teacher_id;
          slot.active_teacher_name = subReq.substitute_teacher_name;
          slot.is_substituted = true;
          slot.substitute_request_id = subReq.id;
        } else if (slot && decision === 'DECLINED' && slot.substitute_request_id === subReq.id) {
          slot.active_teacher_id = slot.original_teacher_id;
          slot.active_teacher_name = slot.original_teacher_name;
          slot.is_substituted = false;
          slot.substitute_request_id = null;
        }

        await saveTimetableSubState(state);

        await deps.addNotification({
          id: `ntf-sub-resp-${Date.now()}`,
          recipient_user_id: 'ALL',
          title:
            decision === 'ACCEPTED'
              ? `ยืนยันรับมอบการสอนแทนแล้ว (${subReq.doc_no})`
              : `ปฏิเสธการรับมอบการสอนแทน (${subReq.doc_no})`,
          message:
            decision === 'ACCEPTED'
              ? `${subReq.substitute_teacher_name} กดยืนยันรับมอบการสอนแทนวิชา ${subReq.subject_name} (${subReq.classroom}) และได้รับสิทธิ์เช็คอินสอนแทนเรียบร้อยแล้ว`
              : `${subReq.substitute_teacher_name} ไม่สะดวกสอนแทนในคาบดังกล่าว`,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: now
        });

        res.json({
          success: true,
          message:
            decision === 'ACCEPTED'
              ? `${subReq.substitute_teacher_name} ยืนยันรับมอบการสอนแทนและได้รับสิทธิ์กดเช็คอินเริ่มสอนแทนเรียบร้อยแล้ว!`
              : `บันทึกการปฏิเสธคำขอมอบการสอนแทนแล้ว`,
          data: state
        });
      } catch (err) {
        res.status(500).json({
          success: false,
          error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกผลการตอบรับการสอนแทนได้'
        });
      }
    }
  );

  return router;
}
