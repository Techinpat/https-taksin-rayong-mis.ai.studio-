/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบตารางเรียน-ตารางสอน 4 บทบาท, เช็คอิน 2 ทาง (ครู + นักเรียน PIN 4 หลัก) และระบบมอบ-รับมอบการสอนแทน
 * ภายใต้ "กลุ่มงานวิชาการ" (Academic Timetable, Dual Check-In & Substitute Teaching)
 *
 * กฎสำคัญ: วาง React Hooks ไว้ด้านบนสุดของ Component เสมอ
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { type EnrichedAuthUser } from '../../App.tsx';
import {
  CalendarDays,
  KeyRound,
  UserCheck,
  AlertTriangle,
  Printer,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  ArrowRightLeft,
  Users,
  GraduationCap,
  FileText,
  X,
  Send,
  ShieldCheck,
  Building2
} from 'lucide-react';
import {
  COLLEGE_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  handleCollegeLogoError
} from '../../constants/brandingAssets.ts';

type DayOfWeekCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI';

interface AcademicTeacherProfile {
  teacher_id: string;
  teacher_code: string;
  full_name: string;
  position_title: string;
  department_name: string;
  advisor_classroom: string | null;
  phone: string;
}

interface StudentCheckInEntry {
  student_code: string;
  student_name: string;
  classroom: string;
  status: 'CHECKED_IN' | 'FORGOT_CHECKIN_WARNING' | 'RETRO_REQUESTED' | 'RETRO_APPROVED';
  checked_in_at: string | null;
  retro_reason?: string;
  retro_requested_at?: string | null;
}

interface TimetablePeriodSlot {
  id: string;
  day_code: DayOfWeekCode;
  day_label: string;
  period_no: number;
  time_range: string;
  subject_code: string;
  subject_name: string;
  department_name: string;
  classroom: string;
  room_no: string;
  original_teacher_id: string;
  original_teacher_name: string;
  active_teacher_id: string;
  active_teacher_name: string;
  is_substituted: boolean;
  substitute_request_id: string | null;
  teacher_checked_in: boolean;
  teacher_checked_in_at: string | null;
  teacher_checked_in_by_name: string | null;
  active_pin_4digit: string | null;
  student_checkins: StudentCheckInEntry[];
}

type SubstituteRequestStatus = 'PENDING_ACCEPTANCE' | 'ACCEPTED' | 'DECLINED';

interface SubstituteTeachingRequest {
  id: string;
  doc_no: string;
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

interface AcademicTimetableSubState {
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

export type TimetableRoleMode = 'TEACHER' | 'ADVISOR' | 'STUDENT' | 'PARENT';

export interface AcademicTimetableSubstituteViewProps {
  currentUser: EnrichedAuthUser | null;
  forcedRoleMode?: TimetableRoleMode;
  embeddedInStudentDashboard?: boolean;
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
}

export const AcademicTimetableSubstituteView: React.FC<
  AcademicTimetableSubstituteViewProps
> = ({
  currentUser,
  forcedRoleMode,
  embeddedInStudentDashboard = false,
  onShowToast
}) => {
  // =========================================================================
  // ALL REACT HOOKS STRICTLY AT THE TOP OF THE COMPONENT
  // =========================================================================
  const [state, setState] = useState<AcademicTimetableSubState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const defaultRoleMode: TimetableRoleMode = useMemo(() => {
    if (forcedRoleMode) return forcedRoleMode;
    if (currentUser?.role_code === 'STUDENT') return 'STUDENT';
    if (currentUser?.role_code === 'PARENT') return 'PARENT';
    return 'TEACHER';
  }, [forcedRoleMode, currentUser]);

  const [roleView, setRoleView] = useState<TimetableRoleMode>(defaultRoleMode);
  const [mainSection, setMainSection] = useState<
    'timetable' | 'dual_checkin' | 'substitute_center'
  >(embeddedInStudentDashboard ? 'dual_checkin' : 'timetable');

  // Role 1 (Teacher) filters: Own Schedule vs Department Schedule
  const [teacherViewScope, setTeacherViewScope] = useState<'MY_SCHEDULE' | 'DEPT_SCHEDULE'>(
    'MY_SCHEDULE'
  );
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('tch-auto-01');
  const [selectedDeptName, setSelectedDeptName] = useState<string>(
    'แผนกวิชาช่างยนต์และเครื่องกล'
  );

  // Role 2 (Advisor) filter: Advisory Classroom
  const [selectedAdvisorClassroom, setSelectedAdvisorClassroom] = useState<string>(
    'ปวช. 1/1 (ช่างยนต์)'
  );

  // Role 3 (Student) filter: My Classroom vs Search Any Teacher Schedule
  const [studentViewScope, setStudentViewScope] = useState<
    'MY_CLASS_TIMETABLE' | 'SEARCH_ALL_TEACHERS'
  >('MY_CLASS_TIMETABLE');
  const [studentOwnClassroom, setStudentOwnClassroom] = useState<string>(
    'ปวช. 1/1 (ช่างยนต์)'
  );
  const [teacherSearchQuery, setTeacherSearchQuery] = useState<string>('');
  const [searchedTeacherId, setSearchedTeacherId] = useState<string>('ALL');

  // Role 4 (Parent) filter: Child selector
  const [selectedChildStudentCode, setSelectedChildStudentCode] =
    useState<string>('6720101001');

  // Student PIN 4-Digit Input Map per slotId
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});

  // Retroactive Check-in Modal State
  const [retroModalSlot, setRetroModalSlot] = useState<TimetablePeriodSlot | null>(null);
  const [retroReasonInput, setRetroReasonInput] = useState<string>(
    'เข้าเรียนในห้องปฏิบัติการตามปกติ แต่ลืมกดเช็คอินรหัส PIN ภายในเวลาคาบเรียน'
  );

  // Assign Substitute Teaching Modal State
  const [subModalSlot, setSubModalSlot] = useState<TimetablePeriodSlot | null>(null);
  const [subSelectedTeacherId, setSubSelectedTeacherId] = useState<string>('');
  const [subTeachingDate, setSubTeachingDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [subReasonInput, setSubReasonInput] = useState<string>(
    'ไปราชการประชุมวิชาการและประเมินมาตรฐานวิชาชีพตามคำสั่งวิทยาลัยฯ'
  );
  const [subPlanInput, setSubPlanInput] = useState<string>(
    'มอบหมายใบงานปฏิบัติการประจำสัปดาห์และแบบทดสอบท้ายบทเรียนในระบบ Subject Classroom'
  );

  // A4 Official Substitute Memo Print Modal
  const [printingSubReq, setPrintingSubReq] =
    useState<SubstituteTeachingRequest | null>(null);

  useEffect(() => {
    if (forcedRoleMode) {
      setRoleView(forcedRoleMode);
    }
  }, [forcedRoleMode]);

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) onShowToast(msg, type);
    },
    [onShowToast]
  );

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/academic/timetable-sub/state');
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
      }
    } catch {
      notify('ไม่สามารถโหลดข้อมูลระบบตารางเรียน-ตารางสอนได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const teachers = useMemo(() => state?.teachers || [], [state]);
  const classrooms = useMemo(() => state?.classrooms || [], [state]);
  const childMappings = useMemo(() => state?.child_mappings || [], [state]);
  const slots = useMemo(() => state?.slots || [], [state]);
  const substituteRequests = useMemo(() => state?.substitute_requests || [], [state]);

  const distinctDepartments = useMemo(() => {
    return Array.from(new Set(teachers.map((t) => t.department_name)));
  }, [teachers]);

  const activeStudentIdentity = useMemo(() => {
    const code = currentUser?.student_code || '6720101001';
    const name =
      currentUser?.role_code === 'STUDENT'
        ? currentUser.full_name.replace(/\s*\(มุมมองทดสอบ.*\)/, '')
        : 'นายสมชาย รักเรียน';
    return { student_code: code, student_name: name };
  }, [currentUser]);

  // Filtered slots depending on active 4-Role mode
  const filteredTimetableSlots = useMemo(() => {
    if (roleView === 'TEACHER') {
      if (teacherViewScope === 'MY_SCHEDULE') {
        return slots.filter(
          (s) =>
            s.original_teacher_id === selectedTeacherId ||
            s.active_teacher_id === selectedTeacherId
        );
      }
      return slots.filter((s) => s.department_name === selectedDeptName);
    }

    if (roleView === 'ADVISOR') {
      return slots.filter((s) => s.classroom === selectedAdvisorClassroom);
    }

    if (roleView === 'STUDENT') {
      if (studentViewScope === 'MY_CLASS_TIMETABLE') {
        return slots.filter((s) => s.classroom === studentOwnClassroom);
      }
      // Search All Teachers Schedule
      return slots.filter((s) => {
        if (
          searchedTeacherId !== 'ALL' &&
          s.active_teacher_id !== searchedTeacherId &&
          s.original_teacher_id !== searchedTeacherId
        ) {
          return false;
        }
        if (teacherSearchQuery.trim()) {
          const q = teacherSearchQuery.toLowerCase();
          const hit =
            s.active_teacher_name.toLowerCase().includes(q) ||
            s.original_teacher_name.toLowerCase().includes(q) ||
            s.subject_name.toLowerCase().includes(q) ||
            s.subject_code.toLowerCase().includes(q) ||
            s.department_name.toLowerCase().includes(q) ||
            s.room_no.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
    }

    // PARENT role: view child's classroom timetable
    const child =
      childMappings.find((c) => c.student_code === selectedChildStudentCode) ||
      childMappings[0];
    if (!child) return slots;
    return slots.filter((s) => s.classroom === child.classroom);
  }, [
    roleView,
    teacherViewScope,
    selectedTeacherId,
    selectedDeptName,
    selectedAdvisorClassroom,
    studentViewScope,
    studentOwnClassroom,
    searchedTeacherId,
    teacherSearchQuery,
    selectedChildStudentCode,
    childMappings,
    slots
  ]);

  // Free Teachers Finder in same department for Substitute Teaching Modal
  const availableDepartmentTeachersForSub = useMemo(() => {
    if (!subModalSlot) return [];
    const busyTeacherIdsInSamePeriod = new Set(
      slots
        .filter(
          (s) =>
            s.day_code === subModalSlot.day_code &&
            s.period_no === subModalSlot.period_no
        )
        .flatMap((s) => [s.original_teacher_id, s.active_teacher_id])
    );

    return teachers.map((t) => {
      const isSameDept = t.department_name === subModalSlot.department_name;
      const isBusy = busyTeacherIdsInSamePeriod.has(t.teacher_id);
      const isSelf = t.teacher_id === subModalSlot.original_teacher_id;
      return {
        ...t,
        isSameDept,
        isFreeInPeriod: !isBusy && !isSelf,
        isSelf
      };
    });
  }, [subModalSlot, slots, teachers]);

  // Student's own slots that have forgot-checkin warning or active PIN
  const studentCheckinSlots = useMemo(() => {
    return slots.filter((s) => s.classroom === 'ปวช. 1/1 (ช่างยนต์)');
  }, [slots]);

  const studentForgotCheckinAlerts = useMemo(() => {
    return studentCheckinSlots.filter((s) => {
      if (!s.teacher_checked_in) return false;
      const myRecord = s.student_checkins.find(
        (c) => c.student_code === activeStudentIdentity.student_code
      );
      return !myRecord || myRecord.status === 'FORGOT_CHECKIN_WARNING';
    });
  }, [studentCheckinSlots, activeStudentIdentity.student_code]);

  // Handlers
  const handleTeacherCheckIn = async (slot: TimetablePeriodSlot) => {
    setSubmitting(true);
    try {
      const resp = await fetch(
        `/api/academic/timetable-sub/slots/${slot.id}/teacher-checkin`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            teacher_name: slot.active_teacher_name
          })
        }
      );
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      } else {
        notify(json.error || 'เช็คอินเริ่มสอนไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการเช็คอินเริ่มสอน', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStudentCheckInWithPin = async (
    slot: TimetablePeriodSlot,
    overridePin?: string
  ) => {
    const pinToUse = (overridePin ?? pinInputs[slot.id] ?? '').trim();
    if (!pinToUse || pinToUse.length !== 4) {
      notify('กรุณากรอกรหัส PIN 4 หลักประจำคาบที่ได้รับจากครูผู้สอน', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch(
        `/api/academic/timetable-sub/slots/${slot.id}/student-checkin`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pin_code: pinToUse,
            student_code: activeStudentIdentity.student_code,
            student_name: activeStudentIdentity.student_name
          })
        }
      );
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      } else {
        notify(json.error || 'รหัส PIN 4 หลักไม่ถูกต้อง', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการเช็คอินเข้าเรียน', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitRetroRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retroModalSlot) return;
    setSubmitting(true);
    try {
      const resp = await fetch(
        `/api/academic/timetable-sub/slots/${retroModalSlot.id}/retro-request`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            student_code: activeStudentIdentity.student_code,
            student_name: activeStudentIdentity.student_name,
            reason: retroReasonInput
          })
        }
      );
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
        setRetroModalSlot(null);
      } else {
        notify(json.error || 'ยื่นคำร้องเช็คอินย้อนหลังไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการยื่นคำร้องเช็คอินย้อนหลัง', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRetroCheckIn = async (slotId: string, studentCode: string) => {
    setSubmitting(true);
    try {
      const resp = await fetch(
        `/api/academic/timetable-sub/slots/${slotId}/approve-retro`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ student_code: studentCode })
        }
      );
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      }
    } catch {
      notify('อนุมัติคำร้องเช็คอินย้อนหลังไม่สำเร็จ', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openSubstituteModal = (slot: TimetablePeriodSlot) => {
    setSubModalSlot(slot);
    // Pre-select first free teacher in same department
    const busyIds = new Set(
      slots
        .filter((s) => s.day_code === slot.day_code && s.period_no === slot.period_no)
        .flatMap((s) => [s.original_teacher_id, s.active_teacher_id])
    );
    const freeSameDept = teachers.find(
      (t) =>
        t.department_name === slot.department_name &&
        !busyIds.has(t.teacher_id) &&
        t.teacher_id !== slot.original_teacher_id
    );
    setSubSelectedTeacherId(
      freeSameDept?.teacher_id ||
        teachers.find((t) => t.teacher_id !== slot.original_teacher_id)?.teacher_id ||
        ''
    );
  };

  const handleCreateSubstituteRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subModalSlot || !subSelectedTeacherId) {
      notify('กรุณาเลือกครูคาบว่างผู้รับมอบการสอนแทน', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/academic/timetable-sub/substitute-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot_id: subModalSlot.id,
          substitute_teacher_id: subSelectedTeacherId,
          teaching_date: subTeachingDate,
          reason: subReasonInput,
          teaching_plan_note: subPlanInput
        })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
        setSubModalSlot(null);
        setMainSection('substitute_center');
      } else {
        notify(json.error || 'สร้างคำขอมอบการสอนแทนไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการส่งคำขอมอบการสอนแทน', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespondSubstitute = async (
    reqId: string,
    decision: 'ACCEPTED' | 'DECLINED'
  ) => {
    setSubmitting(true);
    try {
      const resp = await fetch(
        `/api/academic/timetable-sub/substitute-requests/${reqId}/respond`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision })
        }
      );
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการยืนยันรับมอบการสอนแทน', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================================
  // RENDER
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Top Banner (Hidden when embedded as a compact widget inside StudentDashboard) */}
      {!embeddedInStudentDashboard && (
        <div className="bg-gradient-to-r from-[#0F2C59] via-[#153A70] to-[#1D4E91] rounded-2xl p-5 sm:p-6 text-white shadow-sm border border-slate-800/30">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/10 border border-white/20 text-xs font-bold text-amber-300">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>กลุ่มงานวิชาการ / งานพัฒนาหลักสูตรและการจัดการเรียนการสอน</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                ระบบตารางเรียน-ตารางสอน 4 บทบาท, เช็คอิน 2 ทาง (PIN 4 หลัก) และระบบมอบ-รับมอบการสอนแทน
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 max-w-3xl">
                เชื่อมโยงตารางสอนครูผู้สอน ตารางสอนรวมแผนกวิชา ตารางเรียนห้องที่ปรึกษา นักเรียน และผู้ปกครอง พร้อมระบบเช็คอิน 2 ทางด้วยรหัส PIN 4 หลัก แจ้งเตือนลืมเช็คอิน และระบบมอบ-รับมอบการสอนแทนพร้อมพิมพ์บันทึกข้อความ A4
              </p>
            </div>

            <button
              type="button"
              onClick={fetchState}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition cursor-pointer self-start lg:self-auto"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* ORANGE-RED WARNING BANNER WHEN STUDENT FORGOT TO CHECK-IN */}
      {studentForgotCheckinAlerts.length > 0 && (
        <div className="bg-gradient-to-r from-orange-600 via-rose-600 to-red-700 text-white rounded-2xl p-4 sm:p-5 shadow-md border-2 border-amber-300">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-amber-200 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-300 text-slate-950 text-xs font-extrabold">
                  แจ้งเตือนด่วน: นักเรียนยังไม่ได้กดเช็คอินเข้าเรียน ({studentForgotCheckinAlerts.length} คาบเรียนที่ครูเปิด PIN แล้ว)
                </div>
                <h3 className="text-base sm:text-lg font-extrabold">
                  ตรวจพบคาบเรียนที่ครูผู้สอนกดเช็คอินเริ่มสอนแล้ว แต่นักเรียนยังไม่ได้เช็คอินหรือลืมเช็คอิน!
                </h3>
                <p className="text-xs sm:text-sm text-orange-100">
                  กรุณากรอกรหัส PIN 4 หลักประจำคาบเพื่อกดปุ่ม &ldquo;เช็คอินเข้าเรียน&rdquo; ทันที หรือหากหมดเวลาคาบเรียนแล้วสามารถกดปุ่ม &ldquo;ยื่นคำร้องเช็คอินย้อนหลัง&rdquo; เพื่อให้ครูผู้สอนอนุมัติ
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMainSection('dual_checkin')}
                className="px-4 py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <KeyRound className="w-4 h-4" />
                <span>ไปที่หน้าเช็คอินเข้าเรียน / ยื่นคำร้องย้อนหลัง</span>
              </button>
            </div>
          </div>

          {/* Quick Action Cards inside Orange-Red Alert */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
            {studentForgotCheckinAlerts.map((slot) => (
              <div
                key={slot.id}
                className="bg-slate-950/35 border border-white/25 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-amber-300">
                    {slot.day_label} คาบที่ {slot.period_no} ({slot.time_range}) • รหัส PIN ประจำคาบ:{' '}
                    <span className="font-mono text-sm bg-amber-300 text-slate-950 px-2 py-0.5 rounded font-extrabold">
                      {slot.active_pin_4digit}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-white">
                    {slot.subject_code} {slot.subject_name}
                  </div>
                  <div className="text-xs text-orange-100">
                    ผู้สอน: {slot.active_teacher_name} | ห้อง {slot.room_no}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      handleStudentCheckInWithPin(
                        slot,
                        slot.active_pin_4digit || '4829'
                      )
                    }
                    disabled={submitting}
                    className="px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>เช็คอินเข้าเรียน (PIN {slot.active_pin_4digit})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRetroModalSlot(slot)}
                    className="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white border border-white/30 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>ยื่นคำร้องเช็คอินย้อนหลัง</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Module Section Switcher + 4-Role Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-2xs flex flex-col gap-3">
        {/* 3 Core Feature Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMainSection('timetable')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
              mainSection === 'timetable'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <CalendarDays className="w-4 h-4 shrink-0" />
            <span>1. ตารางเรียนและตารางสอนครบ 4 บทบาท</span>
          </button>

          <button
            type="button"
            onClick={() => setMainSection('dual_checkin')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
              mainSection === 'dual_checkin'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>2. ระบบเช็คอิน 2 ทาง (ครูสุ่ม PIN 4 หลัก + นักเรียนเช็คอิน/ยื่นย้อนหลัง)</span>
          </button>

          <button
            type="button"
            onClick={() => setMainSection('substitute_center')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
              mainSection === 'substitute_center'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-amber-50 text-amber-950 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <ArrowRightLeft className="w-4 h-4 shrink-0" />
            <span>
              3. ระบบมอบ-รับมอบการสอนแทน &amp; พิมพ์บันทึกข้อความ A4 ({substituteRequests.length})
            </span>
          </button>
        </div>

        {/* 4-Role Perspective Selector */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
          <span className="text-xs font-extrabold text-slate-600 mr-1 shrink-0">มุมมอง 4 บทบาท:</span>
          {(
            [
              {
                id: 'TEACHER',
                label: '1. ครูผู้สอน',
                title: '1. ครูผู้สอน (ตารางตัวเอง & แผนก)'
              },
              {
                id: 'ADVISOR',
                label: '2. ครูที่ปรึกษา',
                title: '2. ครูที่ปรึกษา (ตารางห้องที่ปรึกษา)'
              },
              {
                id: 'STUDENT',
                label: '3. นักเรียน/นักศึกษา',
                title: '3. นักเรียน/นักศึกษา (ตารางเรียน & ค้นตารางครู)'
              },
              {
                id: 'PARENT',
                label: '4. ผู้ปกครอง',
                title: '4. ผู้ปกครอง (ตารางเรียนบุตรหลาน)'
              }
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              title={r.title}
              onClick={() => {
                setRoleView(r.id);
                setMainSection('timetable');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer whitespace-nowrap ${
                roleView === r.id
                  ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* =====================================================================
          SECTION 1: ตารางเรียนและตารางสอนครบ 4 บทบาท (4-ROLE TIMETABLE)
         ===================================================================== */}
      {mainSection === 'timetable' && (
        <div className="space-y-4">
          {/* Role-Specific Filter Panel */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
            {/* ROLE 1: TEACHER */}
            {roleView === 'TEACHER' && (
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F2C59]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>บทบาทที่ 1: มุมมองครูผู้สอน (ตารางสอนของตนเอง & ตารางสอนรวมแผนกวิชา)</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    ครูสามารถสลับดูตารางสอนของตนเอง หรือดูตารางสอนรวมของครูทุกคนในแผนกวิชา พร้อมกดปุ่ม &ldquo;เช็คอินเริ่มสอน (สุ่ม PIN 4 หลัก)&rdquo; หรือ &ldquo;มอบการสอนแทน&rdquo;
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTeacherViewScope('MY_SCHEDULE')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                      teacherViewScope === 'MY_SCHEDULE'
                        ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    ตารางสอนของตนเอง
                  </button>
                  <button
                    type="button"
                    onClick={() => setTeacherViewScope('DEPT_SCHEDULE')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                      teacherViewScope === 'DEPT_SCHEDULE'
                        ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    ตารางสอนรวมแผนกวิชา
                  </button>

                  {teacherViewScope === 'MY_SCHEDULE' ? (
                    <select
                      value={selectedTeacherId}
                      onChange={(e) => setSelectedTeacherId(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white text-slate-900"
                    >
                      {teachers.map((t) => (
                        <option key={t.teacher_id} value={t.teacher_id}>
                          ครูผู้สอน: {t.full_name} ({t.department_name})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={selectedDeptName}
                      onChange={(e) => setSelectedDeptName(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white text-slate-900"
                    >
                      {distinctDepartments.map((d) => (
                        <option key={d} value={d}>
                          รวมทั้งแผนก: {d}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}

            {/* ROLE 2: ADVISOR */}
            {roleView === 'ADVISOR' && (
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                    <Users className="w-4 h-4" />
                    <span>บทบาทที่ 2: มุมมองครูที่ปรึกษา (ดูตารางเรียนห้องในที่ปรึกษา & ติดตามการเช็คอินรายคาบ)</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    ตรวจสอบตารางเรียนของกลุ่มเรียนในที่ปรึกษา ดูว่าคาบใดครูเช็คอินเปิดสอนแล้ว และนักเรียนในที่ปรึกษาคนใดลืมเช็คอิน
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-700">เลือกห้องในที่ปรึกษา:</span>
                  <select
                    value={selectedAdvisorClassroom}
                    onChange={(e) => setSelectedAdvisorClassroom(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-extrabold bg-emerald-50 text-emerald-950"
                  >
                    {classrooms.map((c) => (
                      <option key={c.classroom} value={c.classroom}>
                        ห้อง {c.classroom} — ครูที่ปรึกษา: {c.advisor_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* ROLE 3: STUDENT */}
            {roleView === 'STUDENT' && (
              <div className="space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-800">
                      <GraduationCap className="w-4 h-4" />
                      <span>
                        บทบาทที่ 3: มุมมองนักเรียน/นักศึกษา (ดูตารางเรียนของตนเอง & ค้นหาตารางสอนครูทุกคนได้)
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      ดูตารางเรียนประจำสัปดาห์ของตนเอง พร้อมปุ่มเช็คอินเข้าเรียนด้วยรหัส PIN 4 หลัก หรือสลับไปค้นหาตารางสอนและห้องสอนของครูทุกคนในวิทยาลัยฯ
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setStudentViewScope('MY_CLASS_TIMETABLE')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                        studentViewScope === 'MY_CLASS_TIMETABLE'
                          ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      ตารางเรียนของตนเอง ({studentOwnClassroom})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentViewScope('SEARCH_ALL_TEACHERS')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                        studentViewScope === 'SEARCH_ALL_TEACHERS'
                          ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      ค้นหาตารางสอนครูทุกคนในวิทยาลัยฯ
                    </button>
                  </div>
                </div>

                {studentViewScope === 'MY_CLASS_TIMETABLE' ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs font-bold text-slate-700">กลุ่มเรียนของนักเรียน:</span>
                    <select
                      value={studentOwnClassroom}
                      onChange={(e) => setStudentOwnClassroom(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                    >
                      {classrooms.map((c) => (
                        <option key={c.classroom} value={c.classroom}>
                          {c.classroom} ({c.department_name})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-sky-50/70 border border-sky-200 rounded-xl p-3">
                    <div>
                      <label className="block text-xs font-bold text-sky-950 mb-1">
                        เลือกชื่อครูผู้สอนที่ต้องการดูตารางสอน
                      </label>
                      <select
                        value={searchedTeacherId}
                        onChange={(e) => setSearchedTeacherId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-sky-300 text-xs font-bold bg-white"
                      >
                        <option value="ALL">แสดงตารางสอนของครูทุกคนในวิทยาลัยฯ ({teachers.length} ท่าน)</option>
                        {teachers.map((t) => (
                          <option key={t.teacher_id} value={t.teacher_id}>
                            {t.full_name} — {t.department_name} (โทร. {t.phone})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-sky-950 mb-1">
                        ค้นหาชื่อครู / รหัสวิชา / ห้องปฏิบัติการ
                      </label>
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={teacherSearchQuery}
                          onChange={(e) => setTeacherSearchQuery(e.target.value)}
                          placeholder="พิมพ์ชื่อครูผู้สอน, ชื่อวิชา หรือหมายเลขห้อง..."
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-sky-300 text-xs bg-white"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ROLE 4: PARENT */}
            {roleView === 'PARENT' && (
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
                    <Users className="w-4 h-4" />
                    <span>
                      บทบาทที่ 4: มุมมองผู้ปกครอง (ดูตารางเรียนของบุตรหลาน & ตรวจสอบสถานะการเช็คอินเข้าเรียนรายคาบ)
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    ผู้ปกครองสามารถเลือกดูตารางเรียนของบุตรหลานในปกครอง พร้อมตรวจสอบว่าแต่ละคาบเรียนบุตรหลานได้กดเช็คอินเข้าเรียนเรียบร้อยหรือไม่
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-700">เลือกบุตรหลานในปกครอง:</span>
                  <select
                    value={selectedChildStudentCode}
                    onChange={(e) => setSelectedChildStudentCode(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-amber-300 text-xs font-extrabold bg-amber-50 text-amber-950"
                  >
                    {childMappings.map((c) => (
                      <option key={c.student_code} value={c.student_code}>
                        {c.parent_label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Timetable Table (Responsive Horizontal Scroll inside Container) */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[960px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 text-xs font-extrabold border-b border-slate-200">
                    <th className="py-3.5 px-4">วัน / คาบเวลา</th>
                    <th className="py-3.5 px-4">รหัสวิชา / ชื่อรายวิชา</th>
                    <th className="py-3.5 px-4">กลุ่มเรียน / ห้องเรียน</th>
                    <th className="py-3.5 px-4">ครูผู้สอนประจำวิชา / ครูสอนแทน</th>
                    <th className="py-3.5 px-4">สถานะเช็คอิน 2 ทาง & รหัส PIN 4 หลัก</th>
                    <th className="py-3.5 px-4 text-right">การดำเนินการ (ตามบทบาท)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                  {filteredTimetableSlots.map((slot) => {
                    const myStuEntry = slot.student_checkins.find(
                      (c) => c.student_code === activeStudentIdentity.student_code
                    );
                    const checkedInCount = slot.student_checkins.filter(
                      (c) => c.status === 'CHECKED_IN' || c.status === 'RETRO_APPROVED'
                    ).length;

                    return (
                      <tr key={slot.id} className="hover:bg-slate-50/90">
                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-[#0F2C59]">
                            {slot.day_label} • คาบที่ {slot.period_no}
                          </div>
                          <div className="text-xs font-mono text-slate-500">
                            เวลา {slot.time_range} น.
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-mono text-xs font-extrabold text-sky-800">
                            {slot.subject_code}
                          </div>
                          <div className="font-extrabold text-slate-900">
                            {slot.subject_name}
                          </div>
                          <div className="text-xs text-slate-500">{slot.department_name}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{slot.classroom}</div>
                          <div className="text-xs text-slate-600">{slot.room_no}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-slate-900">
                            {slot.active_teacher_name}
                          </div>
                          {slot.is_substituted ? (
                            <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold">
                              <ArrowRightLeft className="w-3 h-3" />
                              <span>รับมอบสอนแทน ({slot.original_teacher_name})</span>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-500">ครูผู้สอนประจำรายวิชา</div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {slot.teacher_checked_in ? (
                            <div className="space-y-1">
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>ครูเช็คอินแล้ว • PIN:</span>
                                <span className="font-mono text-sm bg-emerald-800 text-white px-1.5 rounded">
                                  {slot.active_pin_4digit}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600">
                                นักเรียนเช็คอินแล้ว {checkedInCount}/{slot.student_checkins.length} คน
                              </div>
                              {(roleView === 'STUDENT' || roleView === 'PARENT') && myStuEntry && (
                                <div className="pt-0.5">
                                  {myStuEntry.status === 'CHECKED_IN' ||
                                  myStuEntry.status === 'RETRO_APPROVED' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">
                                      ✓ นักเรียนเช็คอินเข้าเรียนแล้ว
                                    </span>
                                  ) : myStuEntry.status === 'RETRO_REQUESTED' ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold">
                                      ⏳ ยื่นคำร้องเช็คอินย้อนหลังแล้ว (รอครูอนุมัติ)
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-extrabold">
                                      ⚠ แจ้งเตือน: ลืมเช็คอินเข้าเรียน!
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-xs font-bold">
                              <Clock className="w-3.5 h-3.5" />
                              <span>รอครูผู้สอนเช็คอินเปิดรหัส PIN</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {roleView === 'TEACHER' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleTeacherCheckIn(slot)}
                                  disabled={submitting}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  <span>
                                    {slot.teacher_checked_in
                                      ? 'สุ่ม PIN ใหม่'
                                      : 'เช็คอินเริ่มสอน (สุ่ม PIN)'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openSubstituteModal(slot)}
                                  className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                  <span>มอบการสอนแทน</span>
                                </button>
                              </>
                            )}

                            {roleView === 'STUDENT' && (
                              <>
                                {slot.teacher_checked_in &&
                                  myStuEntry?.status !== 'CHECKED_IN' &&
                                  myStuEntry?.status !== 'RETRO_APPROVED' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setMainSection('dual_checkin');
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
                                      >
                                        เช็คอินเข้าเรียน (PIN)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setRetroModalSlot(slot)}
                                        className="px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold cursor-pointer"
                                      >
                                        ยื่นเช็คอินย้อนหลัง
                                      </button>
                                    </>
                                  )}
                              </>
                            )}

                            {(roleView === 'ADVISOR' || roleView === 'PARENT') && (
                              <button
                                type="button"
                                onClick={() => setMainSection('dual_checkin')}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold cursor-pointer"
                              >
                                ดูรายละเอียดเช็คอินรายคาบ
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SECTION 2: ระบบเช็คอิน 2 ทาง (ครู + นักเรียน PIN 4 หลัก & คำร้องย้อนหลัง)
         ===================================================================== */}
      {mainSection === 'dual_checkin' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* LEFT CARD: TEACHER CHECK-IN & PIN GENERATOR + RETRO APPROVAL */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-xs font-extrabold text-[#0F2C59] uppercase">
                  ฝั่งที่ 1: ครูผู้สอน / ครูผู้รับมอบการสอนแทน
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  เช็คอินเริ่มสอนเพื่อสุ่มรหัส PIN 4 หลัก & อนุมัติคำร้องย้อนหลัง
                </h2>
              </div>
              <KeyRound className="w-6 h-6 text-[#0F2C59]" />
            </div>

            <div className="space-y-3">
              {slots.slice(0, 5).map((slot) => {
                const retroPendingList = slot.student_checkins.filter(
                  (c) => c.status === 'RETRO_REQUESTED'
                );
                return (
                  <div
                    key={slot.id}
                    className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-[#0F2C59]">
                          {slot.day_label} คาบที่ {slot.period_no} ({slot.time_range}) •{' '}
                          {slot.classroom}
                        </div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {slot.subject_code} {slot.subject_name}
                        </div>
                        <div className="text-xs text-slate-600">
                          ผู้สอนที่มีสิทธิ์เช็คอิน: <span className="font-bold">{slot.active_teacher_name}</span>
                          {slot.is_substituted && (
                            <span className="ml-1 text-amber-800 font-extrabold">
                              (รับมอบสอนแทน {slot.original_teacher_name})
                            </span>
                          )}
                        </div>
                      </div>

                      {slot.teacher_checked_in ? (
                        <div className="text-right">
                          <div className="text-[11px] font-bold text-emerald-700">
                            รหัส PIN 4 หลักประจำคาบ
                          </div>
                          <div className="text-2xl font-mono font-extrabold tracking-widest bg-emerald-700 text-white px-3 py-1 rounded-xl inline-block">
                            {slot.active_pin_4digit}
                          </div>
                        </div>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold">
                          ยังไม่ได้เปิด PIN
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleTeacherCheckIn(slot)}
                        disabled={submitting}
                        className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>
                          {slot.teacher_checked_in
                            ? 'กดสุ่มรหัส PIN 4 หลักใหม่ประจำคาบ'
                            : 'ครูกดเช็คอินเริ่มสอน (สุ่มรหัส PIN 4 หลัก)'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openSubstituteModal(slot)}
                        className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>มอบการสอนแทน</span>
                      </button>
                    </div>

                    {/* Pending Retroactive Requests for this slot */}
                    {retroPendingList.length > 0 && (
                      <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2">
                        <div className="text-xs font-extrabold text-amber-950">
                          คำร้องขอเช็คอินย้อนหลังจากนักเรียน ({retroPendingList.length} รายการ):
                        </div>
                        {retroPendingList.map((req) => (
                          <div
                            key={req.student_code}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-2.5 rounded-lg border border-amber-200 text-xs"
                          >
                            <div>
                              <div className="font-extrabold text-slate-900">
                                {req.student_name} ({req.student_code})
                              </div>
                              <div className="text-slate-600">เหตุผล: {req.retro_reason}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleApproveRetroCheckIn(slot.id, req.student_code)
                              }
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold cursor-pointer shrink-0"
                            >
                              อนุมัติเช็คอินย้อนหลัง
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT CARD: STUDENT PIN CHECK-IN & FORGOT CHECK-IN WARNING + RETRO REQUEST */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-xs font-extrabold text-emerald-800 uppercase">
                  ฝั่งที่ 2: นักเรียน / นักศึกษา ({activeStudentIdentity.student_name})
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  กดปุ่ม &ldquo;เช็คอินเข้าเรียน&rdquo; ด้วยรหัส PIN 4 หลัก & ยื่นคำร้องเช็คอินย้อนหลัง
                </h2>
              </div>
              <UserCheck className="w-6 h-6 text-emerald-700" />
            </div>

            <div className="space-y-3">
              {studentCheckinSlots.map((slot) => {
                const myEntry = slot.student_checkins.find(
                  (c) => c.student_code === activeStudentIdentity.student_code
                );
                const isForgotWarning =
                  slot.teacher_checked_in &&
                  (!myEntry || myEntry.status === 'FORGOT_CHECKIN_WARNING');

                return (
                  <div
                    key={slot.id}
                    className={`rounded-xl p-4 border-2 transition space-y-3 ${
                      isForgotWarning
                        ? 'bg-gradient-to-r from-orange-50 to-rose-50 border-rose-400'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-slate-700">
                          {slot.day_label} คาบที่ {slot.period_no} ({slot.time_range})
                        </div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {slot.subject_code} {slot.subject_name}
                        </div>
                        <div className="text-xs text-slate-600">
                          ครูผู้สอน: {slot.active_teacher_name} | ห้อง {slot.room_no}
                        </div>
                      </div>

                      {myEntry?.status === 'CHECKED_IN' ||
                      myEntry?.status === 'RETRO_APPROVED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {myEntry.status === 'RETRO_APPROVED'
                              ? 'อนุมัติเช็คอินย้อนหลังแล้ว'
                              : 'เช็คอินเข้าเรียนสำเร็จ'}
                          </span>
                        </span>
                      ) : myEntry?.status === 'RETRO_REQUESTED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold">
                          <Clock className="w-3.5 h-3.5" />
                          <span>ส่งคำร้องเช็คอินย้อนหลังแล้ว</span>
                        </span>
                      ) : isForgotWarning ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-orange-600 to-rose-600 text-white text-xs font-extrabold shadow-xs">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>แจ้งเตือนสีส้ม-แดง: ลืมเช็คอินเข้าเรียน!</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold">
                          รอครูเปิด PIN
                        </span>
                      )}
                    </div>

                    {slot.teacher_checked_in && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={4}
                            value={pinInputs[slot.id] ?? slot.active_pin_4digit ?? ''}
                            onChange={(e) =>
                              setPinInputs((prev) => ({
                                ...prev,
                                [slot.id]: e.target.value.replace(/\D/g, '').slice(0, 4)
                              }))
                            }
                            placeholder="PIN 4 หลัก"
                            className="w-28 px-3 py-1.5 rounded-xl border border-slate-300 font-mono text-sm font-extrabold text-center bg-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleStudentCheckInWithPin(
                                slot,
                                pinInputs[slot.id] ?? slot.active_pin_4digit ?? ''
                              )
                            }
                            disabled={submitting}
                            className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>เช็คอินเข้าเรียน</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setRetroModalSlot(slot)}
                          className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>ยื่นคำร้องเช็คอินย้อนหลัง</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SECTION 3: ระบบมอบ-รับมอบการสอนแทน & พิมพ์บันทึกข้อความ A4
         ===================================================================== */}
      {mainSection === 'substitute_center' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-[#0F2C59]" />
                <span>
                  ศูนย์บริหารการมอบ-รับมอบการสอนแทน (Substitute Teaching & Official A4 Memo)
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                ค้นหาครูคาบว่างในแผนกวิชา ส่งแจ้งเตือนให้ครูผู้รับมอบกดยืนยันเพื่อรับสิทธิ์เช็คอินสอนแทน และสร้างเอกสารบันทึกข้อความ มอบ-รับมอบการสอนแทน ขนาด A4 สั่งพิมพ์ PDF ได้ทันที
              </p>
            </div>
            <button
              type="button"
              onClick={() => openSubstituteModal(slots[0])}
              className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer shrink-0"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>สร้างรายการมอบการสอนแทนใหม่</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[940px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 text-xs font-extrabold border-b border-slate-200">
                    <th className="py-3.5 px-4">เลขที่บันทึกข้อความ / วันที่สอนแทน</th>
                    <th className="py-3.5 px-4">รายวิชา / ห้องเรียน</th>
                    <th className="py-3.5 px-4">ครูผู้มอบหมาย (ผู้ขอสอนแทน)</th>
                    <th className="py-3.5 px-4">ครูผู้รับมอบการสอนแทน (ครูคาบว่าง)</th>
                    <th className="py-3.5 px-4">สถานะการรับมอบ & สิทธิ์เช็คอิน</th>
                    <th className="py-3.5 px-4 text-right">ยืนยันรับมอบ / พิมพ์บันทึกข้อความ A4</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                  {substituteRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/90">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-extrabold text-[#0F2C59]">
                          {req.doc_no}
                        </div>
                        <div className="text-xs text-slate-500">
                          วันที่สอนแทน: {req.teaching_date} ({req.day_label} คาบ {req.period_no})
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-slate-900">
                          {req.subject_code} {req.subject_name}
                        </div>
                        <div className="text-xs text-slate-600">
                          {req.classroom} | {req.room_no}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">
                          {req.assigner_teacher_name}
                        </div>
                        <div className="text-xs text-slate-500">{req.reason}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-emerald-900">
                          {req.substitute_teacher_name}
                        </div>
                        <div className="text-xs text-slate-500">{req.substitute_position}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        {req.status === 'ACCEPTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>ยืนยันรับมอบแล้ว (โอนสิทธิ์เช็คอินสอนแทนแล้ว)</span>
                          </span>
                        )}
                        {req.status === 'PENDING_ACCEPTANCE' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold">
                            <Clock className="w-3.5 h-3.5" />
                            <span>รอครูผู้รับมอบกดยืนยัน</span>
                          </span>
                        )}
                        {req.status === 'DECLINED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-100 text-rose-900 border border-rose-300 text-xs font-extrabold">
                            <span>ไม่สะดวกรับสอนแทน</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {req.status === 'PENDING_ACCEPTANCE' && (
                            <button
                              type="button"
                              onClick={() => handleRespondSubstitute(req.id, 'ACCEPTED')}
                              disabled={submitting}
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
                            >
                              กดยืนยันรับมอบสอนแทน
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPrintingSubReq(req)}
                            className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>พิมพ์บันทึกข้อความ A4 (PDF)</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 1: ยื่นคำร้องขอเช็คอินเข้าเรียนย้อนหลัง (STUDENT RETRO CHECK-IN)
         ===================================================================== */}
      {retroModalSlot && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ยื่นคำร้องขอเช็คอินเข้าเรียนย้อนหลัง
                </h3>
                <p className="text-xs text-slate-500">
                  วิชา {retroModalSlot.subject_code} {retroModalSlot.subject_name} (
                  {retroModalSlot.day_label} คาบ {retroModalSlot.period_no})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRetroModalSlot(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRetroRequest} className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 space-y-1">
                <div className="font-extrabold">
                  ผู้ยื่นคำร้อง: {activeStudentIdentity.student_name} (
                  {activeStudentIdentity.student_code})
                </div>
                <div>
                  ส่งถึงครูผู้สอนประจำคาบ: <span className="font-bold">{retroModalSlot.active_teacher_name}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ระบุเหตุผลที่ลืมกดเช็คอินรหัส PIN ในคาบเรียน *
                </label>
                <textarea
                  rows={3}
                  required
                  value={retroReasonInput}
                  onChange={(e) => setRetroReasonInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRetroModalSlot(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ส่งคำร้องเช็คอินย้อนหลังให้ครูอนุมัติ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: มอบการสอนแทน & ค้นหาครูคาบว่างในแผนกวิชา (SUBSTITUTE MODAL)
         ===================================================================== */}
      {subModalSlot && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  มอบการสอนแทน & ค้นหาครูคาบว่างในแผนกวิชาอัตโนมัติ
                </h3>
                <p className="text-xs text-slate-500">
                  คาบสอน: {subModalSlot.day_label} คาบที่ {subModalSlot.period_no} (
                  {subModalSlot.time_range}) — วิชา {subModalSlot.subject_code}{' '}
                  {subModalSlot.subject_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubModalSlot(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubstituteRequest} className="space-y-4">
              {/* Slot Selection if user wants to change slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    คาบสอนที่ต้องการมอบการสอนแทน
                  </label>
                  <select
                    value={subModalSlot.id}
                    onChange={(e) => {
                      const found = slots.find((s) => s.id === e.target.value);
                      if (found) openSubstituteModal(found);
                    }}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl bg-slate-50"
                  >
                    {slots.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.day_label} คาบ {s.period_no}] {s.subject_code} {s.subject_name} (
                        {s.original_teacher_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    วันที่มอบหมายให้สอนแทน
                  </label>
                  <input
                    type="date"
                    value={subTeachingDate}
                    onChange={(e) => setSubTeachingDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              {/* Automatic Free Teachers in Department Finder */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#0F2C59]">
                  ระบบค้นหาครูคาบว่างในแผนกวิชา ({subModalSlot.department_name}) ประจำ
                  {subModalSlot.day_label} คาบที่ {subModalSlot.period_no}:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {availableDepartmentTeachersForSub
                    .filter((t) => !t.isSelf)
                    .map((t) => (
                      <label
                        key={t.teacher_id}
                        className={`p-3 rounded-xl border-2 cursor-pointer transition flex items-start gap-2.5 ${
                          subSelectedTeacherId === t.teacher_id
                            ? 'border-[#0F2C59] bg-sky-50/70'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="sub_teacher"
                          checked={subSelectedTeacherId === t.teacher_id}
                          onChange={() => setSubSelectedTeacherId(t.teacher_id)}
                          className="mt-1"
                        />
                        <div className="text-xs space-y-0.5">
                          <div className="font-extrabold text-slate-900">{t.full_name}</div>
                          <div className="text-slate-500">{t.department_name}</div>
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {t.isFreeInPeriod ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-extrabold text-[11px]">
                                ✓ คาบว่าง (พร้อมรับสอนแทน)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 font-bold text-[11px]">
                                มีตารางสอนคาบนี้
                              </span>
                            )}
                            {t.isSameDept && (
                              <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-bold text-[11px]">
                                แผนกเดียวกัน
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  สาเหตุการขอมอบการสอนแทน (ระบุในบันทึกข้อความราชการ) *
                </label>
                <input
                  type="text"
                  required
                  value={subReasonInput}
                  onChange={(e) => setSubReasonInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  แนวทางการจัดการเรียนการสอน / ใบงานที่มอบหมาย
                </label>
                <textarea
                  rows={2}
                  value={subPlanInput}
                  onChange={(e) => setSubPlanInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSubModalSlot(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ส่งแจ้งเตือนให้ครูผู้รับมอบกดยืนยัน & สร้างบันทึกข้อความ A4</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: เอกสารบันทึกข้อความ มอบ-รับมอบการสอนแทน ขนาด A4 สั่งพิมพ์ PDF
         ===================================================================== */}
      {printingSubReq && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 sm:p-10 shadow-2xl border border-slate-300 my-8 space-y-6">
            {/* Toolbar (hidden on print) */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#0F2C59]" />
                <span className="text-sm font-extrabold text-slate-900">
                  ตัวอย่างเอกสารบันทึกข้อความ มอบ-รับมอบการสอนแทน (ขนาดมาตรฐาน A4)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>สั่งพิมพ์เอกสาร A4 / บันทึกเป็น PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintingSubReq(null)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>

            {/* Official A4 Thai Government Memo Layout (บันทึกข้อความ) */}
            <div className="border border-slate-300 p-6 sm:p-10 rounded-xl bg-white text-slate-900 space-y-5 leading-relaxed text-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={COLLEGE_LOGO_SRC}
                    data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                    onError={handleCollegeLogoError}
                    alt="ตราวิทยาลัยฯ"
                    className="w-16 h-16 rounded-full object-cover border border-slate-300"
                  />
                  <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-slate-950">
                      บันทึกข้อความ
                    </h2>
                    <div className="text-xs font-bold text-slate-600">
                      วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
                    </div>
                  </div>
                </div>
                <div className="text-right text-xs font-mono">
                  <div className="font-bold">แบบ กวช. มอบการสอนแทน (A4)</div>
                  <div>เลขที่อ้างอิง: {printingSubReq.doc_no}</div>
                </div>
              </div>

              <div className="space-y-1.5 text-sm border-t border-b border-slate-300 py-3">
                <div>
                  <span className="font-extrabold">ส่วนราชการ:</span>{' '}
                  {printingSubReq.department_name} กลุ่มงานวิชาการ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="font-extrabold">ที่:</span> {printingSubReq.doc_no}
                  </div>
                  <div>
                    <span className="font-extrabold">วันที่:</span> {printingSubReq.teaching_date}
                  </div>
                </div>
                <div>
                  <span className="font-extrabold">เรื่อง:</span> ขออนุมัติมอบ-รับมอบการสอนแทนรายวิชา{' '}
                  {printingSubReq.subject_code} {printingSubReq.subject_name}
                </div>
                <div>
                  <span className="font-extrabold">เรียน:</span> ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (ผ่านหัวหน้าแผนกวิชาและรองผู้อำนวยการฝ่ายวิชาการ)
                </div>
              </div>

              <div className="space-y-3 text-sm indent-8">
                <p>
                  ด้วยข้าพเจ้า <span className="font-extrabold">{printingSubReq.assigner_teacher_name}</span>{' '}
                  ตำแหน่ง {printingSubReq.assigner_position} สังกัด{printingSubReq.department_name}{' '}
                  มีความจำเป็นไม่สามารถเข้าทำการเรียนการสอนตามตารางสอนปกติได้ เนื่องจาก{' '}
                  <span className="font-bold underline">{printingSubReq.reason}</span>
                </p>
                <p>
                  ในการนี้ เพื่อให้การจัดการเรียนการสอนเป็นไปด้วยความเรียบร้อยและไม่เกิดความเสียหายแก่ผู้เรียน ข้าพเจ้าจึงได้ประสานงานมอบหมายการสอนแทนให้แก่{' '}
                  <span className="font-extrabold">{printingSubReq.substitute_teacher_name}</span>{' '}
                  ({printingSubReq.substitute_position}) ซึ่งเป็นครูผู้สอนคาบว่างในแผนกวิชา เข้าทำการสอนแทนและรับสิทธิ์เช็คอินเปิดรหัส PIN ประจำคาบเรียน ดังรายละเอียดต่อไปนี้:
                </p>
              </div>

              <div className="w-full max-w-full overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse border border-slate-400 text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-100 font-extrabold text-slate-900">
                      <th className="border border-slate-400 py-2 px-3">วัน / วันที่สอนแทน</th>
                      <th className="border border-slate-400 py-2 px-3">คาบ / เวลา</th>
                      <th className="border border-slate-400 py-2 px-3">รหัสวิชา - ชื่อรายวิชา</th>
                      <th className="border border-slate-400 py-2 px-3">กลุ่มเรียน / ห้องเรียน</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-400 py-2.5 px-3 font-bold">
                        {printingSubReq.day_label} ({printingSubReq.teaching_date})
                      </td>
                      <td className="border border-slate-400 py-2.5 px-3 font-mono">
                        คาบที่ {printingSubReq.period_no} ({printingSubReq.time_range})
                      </td>
                      <td className="border border-slate-400 py-2.5 px-3 font-bold">
                        {printingSubReq.subject_code} {printingSubReq.subject_name}
                      </td>
                      <td className="border border-slate-400 py-2.5 px-3">
                        {printingSubReq.classroom} ({printingSubReq.room_no})
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg p-3">
                <span className="font-extrabold">รายละเอียดแผนการสอนและใบงานที่มอบหมาย:</span>{' '}
                {printingSubReq.teaching_plan_note}
              </div>

              <p className="indent-8 text-sm">
                จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ
              </p>

              {/* 4 Signatures Grid */}
              <div className="grid grid-cols-2 gap-6 pt-6 text-center text-xs sm:text-sm">
                <div className="space-y-2 border border-slate-200 rounded-xl p-4">
                  <div className="font-bold text-slate-700">ลงชื่อครูผู้มอบการสอนแทน</div>
                  <div className="py-2 font-extrabold text-[#0F2C59]">
                    ( {printingSubReq.assigner_teacher_name} )
                  </div>
                  <div className="text-xs text-slate-500">{printingSubReq.assigner_position}</div>
                </div>

                <div className="space-y-2 border border-slate-200 rounded-xl p-4">
                  <div className="font-bold text-slate-700">ลงชื่อครูผู้รับมอบการสอนแทน</div>
                  <div className="py-2 font-extrabold text-emerald-800">
                    ( {printingSubReq.substitute_teacher_name} )
                  </div>
                  <div className="text-xs text-emerald-700 font-bold">
                    {printingSubReq.status === 'ACCEPTED'
                      ? '✓ ยืนยันรับมอบการสอนแทนในระบบอิเล็กทรอนิกส์แล้ว'
                      : 'อยู่ระหว่างรอยืนยันรับมอบ'}
                  </div>
                </div>

                <div className="space-y-2 border border-slate-200 rounded-xl p-4">
                  <div className="font-bold text-slate-700">ความเห็นหัวหน้าแผนกวิชา</div>
                  <div className="py-2 font-bold text-slate-800">เห็นควรอนุมัติ</div>
                  <div className="text-xs text-slate-500">{printingSubReq.department_name}</div>
                </div>

                <div className="space-y-2 border border-slate-200 rounded-xl p-4">
                  <div className="font-bold text-slate-700">คำสั่งรองผู้อำนวยการฝ่ายวิชาการ / ผู้อำนวยการ</div>
                  <div className="py-2 font-extrabold text-emerald-800">[ ✓ ] อนุมัติให้สอนแทนได้</div>
                  <div className="text-xs text-slate-500">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
