/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Post-Login Student Dashboard & Parent Dashboard + Self-Service Portal
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  GraduationCap,
  Users,
  Calendar,
  Award,
  ClipboardList,
  Clock,
  AlertCircle,
  FileText,
  Phone,
  ShieldCheck,
  Send,
  PlusCircle,
  CheckCircle2,
  Bell,
  Smartphone,
  Landmark,
  Receipt,
  Barcode,
  BookOpen,
  RotateCcw,
  MessageSquare,
  ExternalLink,
  Copy,
  Printer,
  Maximize2,
  X,
  MapPin,
  DoorOpen,
  UserCheck,
  AlertTriangle,
  CalendarPlus,
  Sparkles,
  Check
} from 'lucide-react';
import {
  StudentProfile,
  StudentTimetableItem,
  StudentGradeItem,
  DailyAssemblyRecord,
  ConductDeductionLog,
  StudentInternshipLog,
  StudentOnlinePetition,
  ParentNotificationItem,
  LoanDetails,
  TuitionReceiptItem
} from '../../types/phase4Schema';
import { EnrichedAuthUser } from '../AuthLoginView';
import {
  DEFAULT_SMART_LIBRARY_STATE,
  TrctSmartLibraryState,
  SlimsLoanTransaction,
  formatThaiDateShort,
  calculateOverdueDays
} from '../library/TrctSmartLibraryView';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../../constants/brandingAssets.ts';

export interface StudentParentPortalViewProps {
  currentUser?: EnrichedAuthUser | null;
  forcedPortalRole?: 'STUDENT' | 'PARENT' | null;
  onNavigateToLibraryOpac?: () => void;
  onNavigateToTeacherEvaluation?: () => void;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface ChildStudentSummary {
  student_id: string;
  title: string;
  first_name: string;
  last_name: string;
  branch: string;
  study_level: string;
  classroom_group: string;
  gpa: number;
  conduct_points: number;
  attendance_percentage: number;
  advisor_name: string;
  advisor_phone: string;
  advisor_line_id: string;
  parent_name: string;
  parent_phone: string;
  smart_gate_checkin_time: string;
  smart_gate_gate_name: string;
  smart_gate_checkout_status: string;
  safety_location_zone: string;
}

interface TrctConnectChatMessage {
  id: string;
  channelId: string;
  senderName: string;
  senderRole: string;
  text: string;
  time: string;
  isMe?: boolean;
}

const DEFAULT_CHILDREN_PROFILES: ChildStudentSummary[] = [
  {
    student_id: '6720101001',
    title: 'นาย',
    first_name: 'สมชาย',
    last_name: 'รักเรียน',
    branch: '1. สาขาวิชาช่างยนต์',
    study_level: 'ปวช. 1/1',
    classroom_group: '1/1',
    gpa: 3.58,
    conduct_points: 98,
    attendance_percentage: 97.5,
    advisor_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
    advisor_phone: '038-611-000 ต่อ 201',
    advisor_line_id: 'trct_auto_advisor',
    parent_name: 'นายสมศักดิ์ รักเรียน',
    parent_phone: '089-123-4567',
    smart_gate_checkin_time: '07:28 น.',
    smart_gate_gate_name: 'ประตู Smart-Gate 1 (อาคารอำนวยการและโรงฝึกงานช่างยนต์)',
    smart_gate_checkout_status: 'กำลังศึกษาอยู่ในวิทยาลัยฯ (เลิกเรียน 16:30 น.)',
    safety_location_zone: 'ปลอดภัย • อาคารปฏิบัติการเครื่องยนต์และยานยนต์สมัยใหม่ ชั้น 1'
  },
  {
    student_id: '67207010005',
    title: 'นางสาว',
    first_name: 'พิมพ์ชนก',
    last_name: 'รัตนโชติ',
    branch: '6. สาขาวิชาการโรงแรม',
    study_level: 'ปวช. 3/1',
    classroom_group: '3/1',
    gpa: 3.82,
    conduct_points: 100,
    attendance_percentage: 99.0,
    advisor_name: 'นางสาวอารยา วงศ์สุวรรณ',
    advisor_phone: '038-611-000 ต่อ 206',
    advisor_line_id: 'trct_hotel_advisor',
    parent_name: 'นายสมศักดิ์ รักเรียน',
    parent_phone: '089-123-4567',
    smart_gate_checkin_time: '07:34 น.',
    smart_gate_gate_name: 'ประตู Smart-Gate 2 (อาคารปฏิบัติการการโรงแรมและการท่องเที่ยว)',
    smart_gate_checkout_status: 'กำลังศึกษาอยู่ในวิทยาลัยฯ (เลิกเรียน 16:30 น.)',
    safety_location_zone: 'ปลอดภัย • ห้องปฏิบัติการงานส่วนหน้าโรงแรม (Front Office Lab)'
  },
  {
    student_id: '67301430001',
    title: 'นาย',
    first_name: 'กิตติพงศ์',
    last_name: 'วงศ์สุวรรณ',
    branch: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
    study_level: 'ปวส. 1/1',
    classroom_group: '1/1',
    gpa: 3.64,
    conduct_points: 95,
    attendance_percentage: 96.0,
    advisor_name: 'นายพงศธร แก้วมณี',
    advisor_phone: '038-611-000 ต่อ 210',
    advisor_line_id: 'trct_ev_advisor',
    parent_name: 'นายสมศักดิ์ รักเรียน',
    parent_phone: '089-123-4567',
    smart_gate_checkin_time: '07:41 น.',
    smart_gate_gate_name: 'ประตู Smart-Gate 1 (ศูนย์ความเป็นเลิศเทคนิคยานยนต์ไฟฟ้า EV)',
    smart_gate_checkout_status: 'กำลังศึกษาอยู่ในวิทยาลัยฯ (เลิกเรียน 17:00 น.)',
    safety_location_zone: 'ปลอดภัย • ศูนย์ปฏิบัติการแบตเตอรี่แรงดันสูงและสถานีอัดประจุ EV'
  }
];

const DEFAULT_TODAY_TIMETABLE: StudentTimetableItem[] = [
  {
    id: 'tt-today-1',
    day_of_week: 'พุธ',
    period: 'คาบที่ 1-2 (08:30 - 10:30 น.)',
    subject_code: '20101-2001',
    subject_name: 'งานเครื่องยนต์เบนซินและระบบควบคุมอิเล็กทรอนิกส์ (ECU)',
    room: 'โรงฝึกงานช่างยนต์ A-101',
    teacher_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์'
  },
  {
    id: 'tt-today-2',
    day_of_week: 'พุธ',
    period: 'คาบที่ 3-4 (10:30 - 12:30 น.)',
    subject_code: '20127-2004',
    subject_name: 'พื้นฐานหุ่นยนต์อุตสาหกรรมและระบบอัตโนมัติเบื้องต้น',
    room: 'ห้องปฏิบัติการ PLC & Robotics B-204',
    teacher_name: 'นางสาวนิภาพร บุญมั่น'
  },
  {
    id: 'tt-today-3',
    day_of_week: 'พุธ',
    period: 'คาบที่ 5-6 (13:30 - 15:30 น.)',
    subject_code: '20000-1201',
    subject_name: 'ภาษาอังกฤษเพื่อการสื่อสารในงานอาชีพ (EEC Technical English)',
    room: 'ห้องเรียนอัจฉริยะ Smart Classroom 302',
    teacher_name: 'นางสาวนฤมล จันทร์ทอง'
  }
];

/**
 * Renders deterministic scannable Code-128 style barcode bars for the Student / Library Member Card
 */
const ScannableStudentBarcode: React.FC<{ code: string; large?: boolean }> = ({
  code,
  large = false
}) => {
  const barWidths = useMemo(() => {
    const clean = (code || '6720101001').toUpperCase();
    const widths: number[] = [2, 1, 1, 2];
    for (let i = 0; i < clean.length; i++) {
      const c = clean.charCodeAt(i);
      widths.push((c % 3) + 1);
      widths.push(((c >> 2) % 2) + 1);
      widths.push(((c >> 4) % 3) + 1);
    }
    widths.push(2, 1, 2, 1);
    return widths.slice(0, 44);
  }, [code]);

  return (
    <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-2xs flex flex-col items-center justify-center">
      <div
        className={`flex items-stretch justify-center gap-[1.5px] bg-white px-3 py-1 ${
          large ? 'h-20' : 'h-12'
        }`}
      >
        {barWidths.map((w, idx) => (
          <span
            key={idx}
            className="bg-slate-950 inline-block"
            style={{ width: `${w * (large ? 2.2 : 1.65)}px` }}
          />
        ))}
      </div>
      <div
        className={`font-mono font-extrabold tracking-[0.22em] text-slate-950 mt-1 ${
          large ? 'text-base' : 'text-xs'
        }`}
      >
        *{code}*
      </div>
      <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
        TRCT Smart Library & Smart-Gate Barcode (Code-128)
      </div>
    </div>
  );
};

export const StudentParentPortalView: React.FC<StudentParentPortalViewProps> = ({
  currentUser,
  forcedPortalRole,
  onNavigateToLibraryOpac,
  onNavigateToTeacherEvaluation,
  onShowToast
}) => {
  const isParentSession =
    forcedPortalRole === 'PARENT' ||
    (!forcedPortalRole &&
      (currentUser?.role_code === 'PARENT' || currentUser?.login_mode === 'PARENT'));
  const isStudentSession =
    forcedPortalRole === 'STUDENT' ||
    (!forcedPortalRole &&
      (currentUser?.role_code === 'STUDENT' || currentUser?.login_mode === 'STUDENT'));
  const isLockedPortalUser =
    Boolean(forcedPortalRole) ||
    currentUser?.role_code === 'STUDENT' ||
    currentUser?.role_code === 'PARENT';

  const [activePortalRole, setActivePortalRole] = useState<'STUDENT' | 'PARENT'>(
    isParentSession ? 'PARENT' : 'STUDENT'
  );
  const [activeStudentSubTab, setActiveStudentSubTab] = useState<
    'grades' | 'assembly' | 'gysf_loan' | 'tuition' | 'timetable' | 'internship' | 'petitions'
  >('grades');
  const [evalLockoutStatus, setEvalLockoutStatus] = useState<{
    all_completed: boolean;
    completed_count: number;
    total_targets: number;
    pending_targets: Array<{
      target_id: string;
      course_code: string;
      course_name: string;
      teacher_name: string;
    }>;
  } | null>(null);

  // Student data states
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [timetable, setTimetable] = useState<StudentTimetableItem[]>([]);
  const [grades, setGrades] = useState<StudentGradeItem[]>([]);
  const [assembly, setAssembly] = useState<DailyAssemblyRecord[]>([]);
  const [conduct, setConduct] = useState<ConductDeductionLog[]>([]);
  const [internships, setInternships] = useState<StudentInternshipLog[]>([]);
  const [petitions, setPetitions] = useState<StudentOnlinePetition[]>([]);
  const [parentNotifications, setParentNotifications] = useState<ParentNotificationItem[]>([]);
  const [loanDetails, setLoanDetails] = useState<LoanDetails | null>(null);
  const [tuitionReceipts, setTuitionReceipts] = useState<TuitionReceiptItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // TRCT Smart Library State linked in real time
  const [libraryState, setLibraryState] = useState<TrctSmartLibraryState>(
    DEFAULT_SMART_LIBRARY_STATE
  );
  const [isFullscreenBarcodeOpen, setIsFullscreenBarcodeOpen] = useState<boolean>(false);
  const [copiedBarcode, setCopiedBarcode] = useState<boolean>(false);

  // Today's Check-in & TRCT Connect Chat States (Student Dashboard)
  const [checkedInPeriods, setCheckedInPeriods] = useState<Record<string, string>>({
    'tt-today-1': '08:24 น. (เช็กชื่อแล้ว)',
    'tt-today-2': '10:28 น. (เช็กชื่อแล้ว)'
  });
  const [isTrctConnectOpen, setIsTrctConnectOpen] = useState<boolean>(false);
  const [activeChatChannel, setActiveChatChannel] = useState<string>('ADVISOR_ROOM');
  const [chatInputText, setChatInputText] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<TrctConnectChatMessage[]>([
    {
      id: 'msg-1',
      channelId: 'ADVISOR_ROOM',
      senderName: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์ (ครูที่ปรึกษา)',
      senderRole: 'ครูที่ปรึกษาสาขาวิชาช่างยนต์',
      text: 'สวัสดีนักศึกษาทุกคน วันนี้คาบปฏิบัติการเครื่องยนต์ อย่าลืมสวมชุดปฏิบัติการและรองเท้าเซฟตี้ให้เรียบร้อยครับ',
      time: '08:05 น.'
    },
    {
      id: 'msg-2',
      channelId: 'ADVISOR_ROOM',
      senderName: 'นายสมชาย รักเรียน',
      senderRole: 'นักศึกษา ปวช. 1/1',
      text: 'รับทราบครับอาจารย์ เช็กชื่อเข้าแถวและเตรียมเข้าโรงฝึกงานเรียบร้อยแล้วครับ',
      time: '08:12 น.',
      isMe: true
    },
    {
      id: 'msg-3',
      channelId: 'LIBRARY_DESK',
      senderName: 'นางสาวศิริวดี ภูมี (บรรณารักษ์ TRCT Smart Library)',
      senderRole: 'ห้องสมุดอัจฉริยะ SLiMS',
      text: 'แจ้งเตือน: นักศึกษาสามารถใช้บาร์โค้ดบนบัตรประจำตัวดิจิทัลสแกนยืม-คืนหนังสือที่ตู้ Self-Service Kiosk ชั้น 1 ได้ทันทีค่ะ',
      time: '09:00 น.'
    },
    {
      id: 'msg-4',
      channelId: 'MAJOR_CLUB',
      senderName: 'นายพงศธร แก้วมณี (หัวหน้าทีมวิจัย EV)',
      senderRole: 'ชมรมนวัตกรรมยานยนต์ไฟฟ้า & หุ่นยนต์',
      text: 'เย็นนี้เวลา 16:30 น. นัดซ้อมประกอบชุดควบคุมแบตเตอรี่ EV สำหรับแข่งขันทักษะวิชาชีพที่อาคารปฏิบัติการครับ',
      time: '10:15 น.'
    }
  ]);

  // Multi-Child Switcher for Parent Dashboard
  const [childrenList, setChildrenList] = useState<ChildStudentSummary[]>(DEFAULT_CHILDREN_PROFILES);
  const [selectedChildId, setSelectedChildId] = useState<string>('6720101001');
  const [isAddChildModalOpen, setIsAddChildModalOpen] = useState<boolean>(false);
  const [addChildCodeInput, setAddChildCodeInput] = useState<string>('');

  // Online Leave Request Modal for Parent Dashboard
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState<boolean>(false);
  const [leaveType, setLeaveType] = useState<' SICK_LEAVE' | 'PERSONAL_LEAVE' | 'ACTIVITY_LEAVE'>(
    ' SICK_LEAVE'
  );
  const [leaveStartDate, setLeaveStartDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [leaveEndDate, setLeaveEndDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [leaveReason, setLeaveReason] = useState<string>('');
  const [submittedLeaves, setSubmittedLeaves] = useState<
    {
      id: string;
      student_id: string;
      student_name: string;
      leave_type_label: string;
      date_range: string;
      reason: string;
      status: string;
      submitted_at: string;
    }[]
  >([
    {
      id: 'lv-seed-01',
      student_id: '6720101001',
      student_name: 'นายสมชาย รักเรียน',
      leave_type_label: 'ลากิจส่วนตัว (ผู้ปกครองรับรอง)',
      date_range: '12/11/2569 - 12/11/2569',
      reason: 'เดินทางไปทำบัตรประชาชนใหม่ที่ว่าการอำเภอเมืองระยอง',
      status: 'ครูที่ปรึกษาอนุมัติแล้ว',
      submitted_at: '11/11/2569 19:20 น.'
    }
  ]);

  const advisorContactSectionRef = useRef<HTMLDivElement | null>(null);

  // Parent mode verification states
  const [parentAdvisorMessage, setParentAdvisorMessage] = useState<string>('');
  const [advisorMessageSuccess, setAdvisorMessageSuccess] = useState<string | null>(null);

  // New Petition Modal / Form states
  const [newPetitionType, setNewPetitionType] = useState<string>('ศธ.02_TRANSCRIPT');
  const [newPetitionTitle, setNewPetitionTitle] = useState<string>('');
  const [newPetitionUrgency] = useState<string>('NORMAL');
  const [petitionSuccessMsg, setPetitionSuccessMsg] = useState<string | null>(null);

  // New Internship Log states
  const [newLogTitle, setNewLogTitle] = useState<string>('');
  const [newLogDescription, setNewLogDescription] = useState<string>('');
  const [newLogHours, setNewLogHours] = useState<number>(8);
  const [logSuccessMsg, setLogSuccessMsg] = useState<string>(null as unknown as string);

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    if (onShowToast) {
      onShowToast(msg, type);
    }
  };

  const fetchSmartLibraryState = async () => {
    try {
      const res = await fetch('/api/smart-library/state');
      const json = await res.json();
      if (json.success && json.data) {
        const remote = json.data as TrctSmartLibraryState;
        // Ensure seed loans for 6720101001 exist so student/parent dashboard always displays rich data
        const existingLoans = Array.isArray(remote.loans) ? remote.loans : [];
        const has6720101001 = existingLoans.some((l) => l.member_id === '6720101001');
        const mergedLoans = has6720101001
          ? existingLoans
          : [
              ...existingLoans,
              ...DEFAULT_SMART_LIBRARY_STATE.loans.filter((l) => l.member_id === '6720101001')
            ];
        setLibraryState({
          ...DEFAULT_SMART_LIBRARY_STATE,
          ...remote,
          loans: mergedLoans
        });
      }
    } catch {
      // Fallback to default smart library state
    }
  };

  const fetchPortalData = async (studentCodeOverride?: string) => {
    try {
      setLoading(true);
      const codeQuery = studentCodeOverride || currentUser?.student_code || '6720101001';
      const res = await fetch(`/api/portal/student?student_code=${encodeURIComponent(codeQuery)}`);
      const json = await res.json();
      if (json.success && json.data) {
        if (json.data.profile) {
          setProfile(json.data.profile);
          setSelectedChildId(json.data.profile.student_id || codeQuery);
        }
        if (Array.isArray(json.data.available_children) && json.data.available_children.length > 0) {
          const dbChildren: ChildStudentSummary[] = json.data.available_children.map(
            (c: any, index: number) => {
              const preset =
                DEFAULT_CHILDREN_PROFILES.find((d) => d.student_id === c.student_id) ||
                DEFAULT_CHILDREN_PROFILES[index % DEFAULT_CHILDREN_PROFILES.length];
              return {
                ...preset,
                ...c,
                smart_gate_checkin_time: preset.smart_gate_checkin_time,
                smart_gate_gate_name: preset.smart_gate_gate_name,
                smart_gate_checkout_status: preset.smart_gate_checkout_status,
                safety_location_zone: preset.safety_location_zone
              };
            }
          );
          // Merge with DEFAULT_CHILDREN_PROFILES so all 3 demo children with library loans are always selectable
          const mergedMap = new Map<string, ChildStudentSummary>();
          DEFAULT_CHILDREN_PROFILES.forEach((d) => mergedMap.set(d.student_id, d));
          dbChildren.forEach((d) => mergedMap.set(d.student_id, d));
          setChildrenList(Array.from(mergedMap.values()));
        }
        setTimetable(json.data.timetable || []);
        setGrades(json.data.grades || []);
        setAssembly(json.data.assembly || []);
        setConduct(json.data.conduct || []);
        setInternships(json.data.internships || []);
        setPetitions(json.data.petitions || []);
        setParentNotifications(json.data.parent_notifications || []);
        setLoanDetails(json.data.loan_details || json.data.profile?.loan_details || null);
        setTuitionReceipts(json.data.tuition_receipts || json.data.profile?.tuition_receipts || []);
      }
    } catch (err) {
      console.error('Failed to load student portal data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (forcedPortalRole === 'PARENT' || isParentSession) {
      setActivePortalRole('PARENT');
    } else if (forcedPortalRole === 'STUDENT' || isStudentSession) {
      setActivePortalRole('STUDENT');
    }
  }, [forcedPortalRole, isParentSession, isStudentSession]);

  const fetchTeacherEvaluationLockoutStatus = async (studentCodeOverride?: string) => {
    try {
      const codeQuery = studentCodeOverride || currentUser?.student_code || '6720101001';
      const res = await fetch(
        `/api/subject-classroom/evaluations?student_code=${encodeURIComponent(codeQuery)}`,
        { credentials: 'include' }
      );
      const json = await res.json();
      if (res.ok && json.success && json.student_status) {
        setEvalLockoutStatus(json.student_status);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchPortalData(currentUser?.student_code || '6720101001');
    fetchSmartLibraryState();
    fetchTeacherEvaluationLockoutStatus(currentUser?.student_code || '6720101001');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.student_code]);

  // Active child profile for Parent Dashboard & Student Profile fallback
  const activeChildSummary: ChildStudentSummary = useMemo(() => {
    const matched = childrenList.find((c) => c.student_id === selectedChildId);
    if (matched) return matched;
    if (profile) {
      return {
        student_id: profile.student_id || '6720101001',
        title: profile.title || 'นาย',
        first_name: profile.first_name || 'สมชาย',
        last_name: profile.last_name || 'รักเรียน',
        branch: profile.branch || '1. สาขาวิชาช่างยนต์',
        study_level: profile.study_level || 'ปวช. 1/1',
        classroom_group: profile.classroom_group || '1/1',
        gpa: profile.gpa ?? 3.58,
        conduct_points: profile.conduct_points ?? 98,
        attendance_percentage: profile.attendance_percentage ?? 97.5,
        advisor_name: profile.advisor_name || 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
        advisor_phone: profile.advisor_phone || '038-611-000 ต่อ 201',
        advisor_line_id: profile.advisor_line_id || 'trct_advisor',
        parent_name: profile.parent_name || 'นายสมศักดิ์ รักเรียน',
        parent_phone: profile.parent_phone || '089-123-4567',
        smart_gate_checkin_time: '07:28 น.',
        smart_gate_gate_name: 'ประตู Smart-Gate 1 (อาคารอำนวยการ)',
        smart_gate_checkout_status: 'กำลังศึกษาอยู่ในวิทยาลัยฯ (เลิกเรียน 16:30 น.)',
        safety_location_zone: 'ปลอดภัย • อาคารปฏิบัติการสาขาวิชา'
      };
    }
    return DEFAULT_CHILDREN_PROFILES[0];
  }, [childrenList, selectedChildId, profile]);

  const activeStudentId =
    activePortalRole === 'PARENT'
      ? activeChildSummary.student_id
      : profile?.student_id || currentUser?.student_code || '6720101001';

  const activeStudentFullName =
    activePortalRole === 'PARENT'
      ? `${activeChildSummary.title}${activeChildSummary.first_name} ${activeChildSummary.last_name}`
      : profile
      ? `${profile.title}${profile.first_name} ${profile.last_name}`
      : currentUser?.full_name || 'นายสมชาย รักเรียน';

  // Active Library Loans for the current Student / Selected Child
  const myActiveLibraryLoans = useMemo(() => {
    const allLoans = libraryState.loans || [];
    const matched = allLoans.filter(
      (l) => l.status === 'BORROWED' && l.member_id === activeStudentId
    );
    if (matched.length > 0) return matched;
    // Fallback to 6720101001 loans if user logged in with a custom student ID that has no loans yet
    return allLoans.filter((l) => l.status === 'BORROWED' && l.member_id === '6720101001');
  }, [libraryState.loans, activeStudentId]);

  // Calculate overdue or due-soon count for Parent Library Alert (must run unconditionally before any early return)
  const parentLibraryAlertSummary = useMemo(() => {
    let overdueCount = 0;
    let dueSoonCount = 0;
    myActiveLibraryLoans.forEach((loan) => {
      const overdueDays = calculateOverdueDays(loan.due_date);
      if (overdueDays > 0) {
        overdueCount++;
      } else {
        const dueMs = new Date(`${loan.due_date.slice(0, 10)}T00:00:00`).getTime();
        const todayMs = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00').getTime();
        const daysRemaining = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));
        if (daysRemaining <= 2) {
          dueSoonCount++;
        }
      }
    });
    return { overdueCount, dueSoonCount };
  }, [myActiveLibraryLoans]);

  // Renew a Library Book (+7 days) and persist to /api/smart-library/state
  const handleRenewLibraryBook = async (loan: SlimsLoanTransaction) => {
    const currentDue = new Date(`${loan.due_date.slice(0, 10)}T00:00:00`);
    const baseDate = currentDue.getTime() < Date.now() ? new Date() : currentDue;
    baseDate.setDate(baseDate.getDate() + 7);
    const nextDueIso = baseDate.toISOString().slice(0, 10);

    const updatedLoans = (libraryState.loans || []).map((l) =>
      l.id === loan.id
        ? {
            ...l,
            due_date: nextDueIso,
            renew_count: (l.renew_count || 0) + 1
          }
        : l
    );
    const updatedCatalog = (libraryState.catalog || []).map((c) =>
      c.item_code === loan.item_code ? { ...c, due_date: nextDueIso } : c
    );

    const nextState: TrctSmartLibraryState = {
      ...libraryState,
      loans: updatedLoans,
      catalog: updatedCatalog
    };
    setLibraryState(nextState);

    try {
      await fetch('/api/smart-library/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: nextState })
      });
    } catch {
      // Handled optimistically
    }

    notify(
      `ยืมต่อหนังสือ "${loan.book_title}" สำเร็จ! ขยายวันกำหนดส่งเป็น ${formatThaiDateShort(nextDueIso)}`
    );
  };

  const handleCopyStudentBarcode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(activeStudentId).catch(() => {});
    }
    setCopiedBarcode(true);
    notify(`คัดลอกรหัสบาร์โค้ดนักศึกษา ${activeStudentId} สำหรับสแกนห้องสมุดเรียบร้อยแล้ว`);
    window.setTimeout(() => setCopiedBarcode(false), 2500);
  };

  // Switch child in Parent Dashboard
  const handleSelectChild = (childId: string) => {
    setSelectedChildId(childId);
    fetchPortalData(childId);
    notify(`สลับดูข้อมูลบุตรหลาน รหัสนักศึกษา ${childId} เรียบร้อยแล้ว`);
  };

  // Add another child by Student Code in Parent Dashboard
  const handleAddChildSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = addChildCodeInput.trim();
    if (!code) return;
    const existing = childrenList.find((c) => c.student_id === code);
    if (existing) {
      setSelectedChildId(existing.student_id);
      setIsAddChildModalOpen(false);
      setAddChildCodeInput('');
      return;
    }
    const newChild: ChildStudentSummary = {
      student_id: code,
      title: 'นาย',
      first_name: 'ณัฐวุฒิ',
      last_name: 'เจริญสุข',
      branch: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
      study_level: 'ปวช. 2/1',
      classroom_group: '2/1',
      gpa: 3.51,
      conduct_points: 100,
      attendance_percentage: 98.0,
      advisor_name: 'นางสาวนิภาพร บุญมั่น',
      advisor_phone: '038-611-000 ต่อ 204',
      advisor_line_id: 'trct_mech_advisor',
      parent_name: activeChildSummary.parent_name,
      parent_phone: activeChildSummary.parent_phone,
      smart_gate_checkin_time: '07:31 น.',
      smart_gate_gate_name: 'ประตู Smart-Gate 1 (อาคารปฏิบัติการเมคคาทรอนิกส์ฯ)',
      smart_gate_checkout_status: 'กำลังศึกษาอยู่ในวิทยาลัยฯ (เลิกเรียน 16:30 น.)',
      safety_location_zone: 'ปลอดภัย • ห้องปฏิบัติการหุ่นยนต์อุตสาหกรรม ชั้น 2'
    };
    setChildrenList((prev) => [...prev, newChild]);
    setSelectedChildId(code);
    setIsAddChildModalOpen(false);
    setAddChildCodeInput('');
    notify(`เพิ่มข้อมูลบุตรหลานรหัส ${code} ในระบบดูแลผู้ปกครองเรียบร้อยแล้ว`);
  };

  // Submit Online Leave Request for Child (Parent Dashboard)
  const handleParentLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveReason.trim()) return;

    const leaveTypeLabel =
      leaveType === ' SICK_LEAVE'
        ? 'ลาป่วย (Sick Leave)'
        : leaveType === 'PERSONAL_LEAVE'
        ? 'ลากิจส่วนตัว (Personal Leave)'
        : 'ลาเข้าร่วมกิจกรรม/แข่งขันทักษะ';

    const newLeaveRecord = {
      id: `lv-${Date.now()}`,
      student_id: activeChildSummary.student_id,
      student_name: `${activeChildSummary.title}${activeChildSummary.first_name} ${activeChildSummary.last_name}`,
      leave_type_label: leaveTypeLabel,
      date_range: `${formatThaiDateShort(leaveStartDate)} - ${formatThaiDateShort(leaveEndDate)}`,
      reason: leaveReason.trim(),
      status: 'ส่งถึงครูที่ปรึกษาและงานปกครองแล้ว',
      submitted_at: new Date().toLocaleString('th-TH')
    };

    setSubmittedLeaves((prev) => [newLeaveRecord, ...prev]);

    try {
      await fetch('/api/portal/student/petition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          petition_type: 'PARENT_ONLINE_LEAVE',
          petition_title: `[แจ้งลาเรียนออนไลน์โดยผู้ปกครอง] ${leaveTypeLabel} (${newLeaveRecord.date_range}) - ${leaveReason.trim()}`,
          urgency: 'HIGH'
        })
      });
    } catch {
      // Local state already updated
    }

    setLeaveReason('');
    setIsLeaveModalOpen(false);
    notify(
      `ส่งใบลาเรียนออนไลน์ให้ "${newLeaveRecord.student_name}" ถึงครูที่ปรึกษา (${activeChildSummary.advisor_name}) เรียบร้อยแล้ว`
    );
  };

  // Send message in TRCT Connect Chat
  const handleSendTrctConnectMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInputText.trim()) return;
    const userMsg: TrctConnectChatMessage = {
      id: `msg-${Date.now()}`,
      channelId: activeChatChannel,
      senderName: activeStudentFullName,
      senderRole: `รหัสนักศึกษา ${activeStudentId}`,
      text: chatInputText.trim(),
      time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.',
      isMe: true
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInputText('');

    window.setTimeout(() => {
      const autoReply: TrctConnectChatMessage = {
        id: `msg-reply-${Date.now()}`,
        channelId: activeChatChannel,
        senderName:
          activeChatChannel === 'LIBRARY_DESK'
            ? 'นางสาวศิริวดี ภูมี (บรรณารักษ์ TRCT Smart Library)'
            : activeChatChannel === 'MAJOR_CLUB'
            ? 'นายพงศธร แก้วมณี (ครูที่ปรึกษาชมรมวิชาชีพ)'
            : 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์ (ครูที่ปรึกษา)',
        senderRole: 'ตอบกลับอัตโนมัติ TRCT Connect',
        text: 'ได้รับข้อความเรียบร้อยแล้วครับ หากมีข้อสงสัยเพิ่มเติมเกี่ยวกับตารางเรียนหรือการยืมหนังสือห้องสมุด สามารถแจ้งในห้องแชทนี้ได้ตลอดเวลาครับ',
        time:
          new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.'
      };
      setChatMessages((prev) => [...prev, autoReply]);
    }, 650);
  };

  // Submit Online Petition
  const handleSubmitPetition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPetitionTitle.trim()) return;

    try {
      const res = await fetch('/api/portal/student/petition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          petition_type: newPetitionType,
          petition_title: newPetitionTitle,
          urgency: newPetitionUrgency
        })
      });
      const json = await res.json();
      if (json.success) {
        setPetitions([json.data, ...petitions]);
        setNewPetitionTitle('');
        setPetitionSuccessMsg(json.message);
        setTimeout(() => setPetitionSuccessMsg(null), 4000);
      }
    } catch (err) {
      console.error('Failed to submit petition:', err);
    }
  };

  // Submit Daily Internship Log
  const handleSubmitInternshipLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogTitle.trim() || !newLogDescription.trim()) return;

    try {
      const res = await fetch('/api/portal/student/internship-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_title: newLogTitle,
          work_description: newLogDescription,
          hours_worked: newLogHours
        })
      });
      const json = await res.json();
      if (json.success) {
        setInternships([json.data, ...internships]);
        setNewLogTitle('');
        setNewLogDescription('');
        setLogSuccessMsg(json.message);
        setTimeout(() => setLogSuccessMsg(''), 4000);
      }
    } catch (err) {
      console.error('Failed to submit logbook:', err);
    }
  };

  // Parent Send Message to Advisor
  const handleSendMessageToAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentAdvisorMessage.trim()) return;

    try {
      const res = await fetch('/api/portal/parent/message-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_name: activeChildSummary.parent_name || 'ผู้ปกครอง',
          message: parentAdvisorMessage
        })
      });
      const json = await res.json();
      if (json.success) {
        setParentAdvisorMessage('');
        setAdvisorMessageSuccess(
          `ส่งข้อความถึง ${activeChildSummary.advisor_name} เรียบร้อยแล้ว`
        );
        setParentNotifications([json.data, ...parentNotifications]);
        notify(`ส่งข้อความถึงครูที่ปรึกษา (${activeChildSummary.advisor_name}) สำเร็จแล้ว`);
        setTimeout(() => setAdvisorMessageSuccess(null), 4000);
      }
    } catch (err) {
      console.error('Message advisor error:', err);
    }
  };

  if (loading && !profile) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-600">
        <div className="w-10 h-10 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold">กำลังโหลดหน้าแดชบอร์ดนักเรียนและผู้ปกครอง...</p>
      </div>
    );
  }

  const p = profile;
  const todayTimetableList = timetable.length > 0 ? timetable.slice(0, 3) : DEFAULT_TODAY_TIMETABLE;

  return (
    <div className="space-y-6">
      {/* Top Banner & Role Switcher */}
      <div className="bg-gradient-to-br from-white via-emerald-50/50 to-sky-50/50 border border-slate-200 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="hidden sm:flex items-center gap-2.5 shrink-0">
              <img
                src={COLLEGE_LOGO_SRC}
                data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                onError={handleCollegeLogoError}
                alt="ตราวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
                className="w-[61px] h-[61px] rounded-full overflow-hidden object-cover bg-white border border-sky-300 shadow-xs shrink-0"
              />
              <img
                src={PAO_RAYONG_LOGO_SRC}
                data-supabase-src={SUPABASE_PAO_LOGO_URL}
                onError={handlePaoLogoError}
                alt="ตราองค์การบริหารส่วนจังหวัดระยอง"
                className="w-[58px] h-[58px] rounded-full overflow-hidden object-cover bg-white border border-amber-300 shadow-xs shrink-0"
              />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold flex items-center gap-1.5 ${
                    activePortalRole === 'PARENT'
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  {activePortalRole === 'PARENT'
                    ? 'Parent Dashboard • ระบบดูแลบุตรหลานสำหรับผู้ปกครอง'
                    : 'Student Dashboard • ระบบบริการตนเองสำหรับนักเรียน/นักศึกษา'}
                </span>
                <span className="text-xs text-slate-600 font-semibold">
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {activePortalRole === 'PARENT'
                  ? 'แดชบอร์ดผู้ปกครอง (Parent Post-Login Dashboard)'
                  : 'แดชบอร์ดนักเรียน / นักศึกษา (Student Post-Login Dashboard)'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                {activePortalRole === 'PARENT'
                  ? 'ติดตามการเข้า-ออกสถานศึกษา (Smart-Gate), การยืมหนังสือห้องสมุดของบุตรหลาน, แจ้งลาเรียนออนไลน์ และติดต่อครูที่ปรึกษา'
                  : 'บัตรประจำตัวนักศึกษาและบัตรสมาชิกห้องสมุดดิจิทัล (สแกนบาร์โค้ดได้ทันที), รายการหนังสือห้องสมุดของฉัน, ตารางเรียนวันนี้ และแชท TRCT Connect'}
              </p>
            </div>
          </div>

          {/* Dual Role Switcher */}
          {!isLockedPortalUser ? (
            <div className="inline-flex p-1.5 bg-slate-100 border border-slate-200 rounded-2xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActivePortalRole('STUDENT')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                  activePortalRole === 'STUDENT'
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                นักเรียน / นักศึกษา (Student Dashboard)
              </button>
              <button
                type="button"
                onClick={() => setActivePortalRole('PARENT')}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                  activePortalRole === 'PARENT'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-4 h-4" />
                ผู้ปกครอง (Parent Dashboard)
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 shadow-xs text-xs font-extrabold text-slate-800">
              {activePortalRole === 'PARENT' ? (
                <>
                  <Users className="w-4 h-4 text-amber-600" />
                  <span>สถานะเข้าสู่ระบบ: ผู้ปกครอง ({activeChildSummary.parent_name})</span>
                </>
              ) : (
                <>
                  <GraduationCap className="w-4 h-4 text-emerald-700" />
                  <span>สถานะเข้าสู่ระบบ: นักศึกษา ({activeStudentFullName})</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 1. STUDENT POST-LOGIN DASHBOARD (มุมมองสำหรับ นักเรียน/นักศึกษา)       */}
      {/* ===================================================================== */}
      {activePortalRole === 'STUDENT' && (
        <div className="space-y-6">
          {/* 3 Core Student Dashboard Cards Requested by User */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* CARD 1: บัตรประจำตัวนักศึกษาและบัตรสมาชิกห้องสมุดดิจิทัล (พร้อมแถบบาร์โค้ดสแกนได้ทันที) */}
            <div className="xl:col-span-5 bg-gradient-to-br from-[#0F2C59] via-[#163A70] to-[#8B1E1E] text-white rounded-3xl p-6 shadow-lg border border-slate-200/20 flex flex-col justify-between space-y-5 relative overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={COLLEGE_LOGO_SRC}
                    data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                    onError={handleCollegeLogoError}
                    alt="โลโก้วิทยาลัยฯ"
                    className="w-12 h-12 rounded-full bg-white p-0.5 border-2 border-amber-300 object-cover shrink-0"
                  />
                  <div>
                    <div className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-amber-300">
                      TRCT DIGITAL STUDENT & SMART LIBRARY ID
                    </div>
                    <h3 className="text-base font-extrabold leading-snug">
                      บัตรประจำตัวนักศึกษาและบัตรสมาชิกห้องสมุดดิจิทัล
                    </h3>
                    <p className="text-[11px] text-slate-200">
                      วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • อบจ.ระยอง
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-300/40 text-emerald-200 text-[10px] font-extrabold shrink-0">
                  ACTIVE • ปกติ
                </span>
              </div>

              {/* Student Identity Details */}
              <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-4 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-amber-400 text-[#0F2C59] font-extrabold text-xl flex items-center justify-center shadow-inner shrink-0">
                    {(p?.first_name || 'ส')[0]}
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-white">
                      {activeStudentFullName}
                    </div>
                    <div className="text-xs font-mono font-bold text-amber-300 mt-0.5">
                      รหัสนักศึกษา: {activeStudentId}
                    </div>
                    <div className="text-[11px] text-slate-200 mt-0.5">
                      {p?.branch || '1. สาขาวิชาช่างยนต์'} • ระดับ {p?.study_level || 'ปวช. 1/1'}
                    </div>
                  </div>
                </div>
                <div className="flex sm:flex-col gap-2 text-right">
                  <div className="px-2.5 py-1 rounded-xl bg-white/10 border border-white/15 text-[11px]">
                    <span className="text-slate-300">สิทธิ์ยืม SLiMS: </span>
                    <span className="font-extrabold text-amber-300">3 เล่ม / 7 วัน</span>
                  </div>
                  <div className="px-2.5 py-1 rounded-xl bg-white/10 border border-white/15 text-[11px]">
                    <span className="text-slate-300">GPAX: </span>
                    {evalLockoutStatus && !evalLockoutStatus.all_completed ? (
                      <button
                        type="button"
                        onClick={() => {
                          notify(
                            'ระงับการแสดงผลการเรียน / GPA ชั่วคราว: กรุณาทำแบบประเมินการสอนครูผู้สอนและครูที่ปรึกษา 16 ตัวชี้วัดให้ครบก่อน',
                            'error'
                          );
                          if (onNavigateToTeacherEvaluation) onNavigateToTeacherEvaluation();
                        }}
                        className="font-bold text-amber-300 underline cursor-pointer"
                      >
                        รอประเมินครู ({evalLockoutStatus.completed_count}/{evalLockoutStatus.total_targets})
                      </button>
                    ) : (
                      <span className="font-mono font-extrabold text-emerald-300">
                        {(p?.gpa ?? 3.58).toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Scannable Barcode Strip */}
              <div className="space-y-2.5">
                <ScannableStudentBarcode code={activeStudentId} />
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyStudentBarcode}
                    className="py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    {copiedBarcode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span>คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-amber-300" />
                        <span>คัดลอกบาร์โค้ด</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullscreenBarcodeOpen(true)}
                    className="py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>ขยายสแกนเต็มจอ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-sky-200" />
                    <span>พิมพ์บัตร</span>
                  </button>
                </div>
              </div>
            </div>

            {/* CARD 2: รายการหนังสือห้องสมุดของฉัน (เชื่อมโยงกับระบบ TRCT Smart Library) */}
            <div className="xl:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-extrabold">
                      TRCT Smart Library (SLiMS Sync)
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-500">
                      บาร์โค้ดสมาชิก: {activeStudentId}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-[#0F2C59]" />
                    <span>รายการหนังสือห้องสมุดของฉัน (กำลังยืม {myActiveLibraryLoans.length} เล่ม)</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    ตรวจสอบวันกำหนดส่ง กดยืมต่อ (Renew) ออนไลน์ หรือสืบค้นหนังสือในคลัง OPAC
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (onNavigateToLibraryOpac) {
                      onNavigateToLibraryOpac();
                    }
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#0F2C59] to-sky-800 hover:opacity-95 text-white text-xs font-extrabold flex items-center gap-2 shadow-sm transition self-start sm:self-center shrink-0 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-amber-300" />
                  <span>ไปยังหน้าสืบค้นหนังสือ (OPAC)</span>
                  <ExternalLink className="w-3.5 h-3.5 text-sky-200" />
                </button>
              </div>

              {/* Borrowed Books List */}
              <div className="space-y-3 flex-1">
                {myActiveLibraryLoans.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500">
                    ปัจจุบันไม่มีหนังสือค้างส่งในระบบ TRCT Smart Library • สามารถกดปุ่ม "ไปยังหน้าสืบค้นหนังสือ (OPAC)" เพื่อค้นหาและจองหนังสือได้ทันที
                  </div>
                ) : (
                  myActiveLibraryLoans.map((loan) => {
                    const overdueDays = calculateOverdueDays(loan.due_date);
                    const dueMs = new Date(`${loan.due_date.slice(0, 10)}T00:00:00`).getTime();
                    const todayMs = new Date(
                      new Date().toISOString().slice(0, 10) + 'T00:00:00'
                    ).getTime();
                    const daysLeft = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));

                    return (
                      <div
                        key={loan.id}
                        className={`p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          overdueDays > 0
                            ? 'bg-rose-50/70 border-rose-200'
                            : daysLeft <= 2
                            ? 'bg-amber-50/70 border-amber-200'
                            : 'bg-slate-50 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] font-extrabold text-[#0F2C59] bg-white px-2 py-0.5 rounded border border-slate-200">
                              {loan.item_code}
                            </span>
                            <span className="text-[11px] text-slate-500 font-semibold">
                              DDC: {loan.ddc_call_no}
                            </span>
                            <span
                              className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
                                overdueDays > 0
                                  ? 'bg-rose-600 text-white'
                                  : daysLeft <= 2
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {overdueDays > 0
                                ? `เกินกำหนดส่ง ${overdueDays} วัน (ค่าปรับ ${overdueDays * 5} ฿)`
                                : daysLeft <= 2
                                ? `ใกล้ครบกำหนด (อีก ${daysLeft} วัน)`
                                : `สถานะปกติ (เหลือเวลา ${daysLeft} วัน)`}
                            </span>
                          </div>
                          <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                            {loan.book_title}
                          </h4>
                          <div className="flex items-center gap-3 text-[11px] text-slate-600 flex-wrap">
                            <span>วันที่ยืม: {formatThaiDateShort(loan.loan_date)}</span>
                            <span>•</span>
                            <span className="font-bold text-slate-900">
                              วันกำหนดส่ง: {formatThaiDateShort(loan.due_date)}
                            </span>
                            <span>•</span>
                            <span>ยืมต่อแล้ว: {loan.renew_count || 0} ครั้ง</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRenewLibraryBook(loan)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                            <span>กดยืมต่อ (Renew +7 วัน)</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  * นำบาร์โค้ดบนบัตรนักศึกษาดิจิทัลด้านซ้ายไปยิงสแกนที่เคาน์เตอร์บรรณารักษ์ หรือตู้ Self-Service Kiosk ได้ทันที
                </span>
                <span className="font-mono font-bold text-emerald-700">
                  SLiMS Real-Time Circulation Connected
                </span>
              </div>
            </div>
          </div>

          {/* CARD 3: ตารางเรียนวันนี้และสถานะการเช็กชื่อ + ปุ่มเข้าใช้งานแชท TRCT Connect */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">
                    Smart Classroom & Attendance Check-in
                  </span>
                  <span className="text-xs text-slate-500 font-semibold">
                    เข้าแถวเคารพธงชาติวันนี้: 07:45 น. (เช็กชื่อมาตรงเวลาแล้ว • อัตราเข้าเรียน {p?.attendance_percentage ?? 97.5}%)
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-emerald-700" />
                  <span>ตารางเรียนวันนี้และสถานะการเช็กชื่อเข้าชั้นเรียน</span>
                </h3>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>สถานะเข้าแถวเช้า: มาเรียนปกติ (07:28 น.)</span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsTrctConnectOpen(true)}
                  className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#8B1E1E] via-[#0F2C59] to-indigo-900 hover:opacity-95 text-white text-xs font-extrabold flex items-center gap-2 shadow-md transition cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-amber-300" />
                  <span>เข้าใช้งานแชท TRCT Connect</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 text-[10px] font-mono font-extrabold">
                    LIVE CHAT
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {todayTimetableList.map((item, idx) => {
                const checkInKey = item.id || `period-${idx}`;
                const checkInStatus = checkedInPeriods[checkInKey];
                return (
                  <div
                    key={checkInKey}
                    className={`p-4 rounded-2xl border transition flex flex-col justify-between space-y-3 ${
                      checkInStatus
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-extrabold text-[#0F2C59] bg-white px-2.5 py-0.5 rounded border border-slate-200">
                          {item.period}
                        </span>
                        <span
                          className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
                            checkInStatus
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {checkInStatus ? 'เช็กชื่อแล้ว' : 'รอเช็กชื่อเข้าคาบ'}
                        </span>
                      </div>
                      <div className="text-xs font-mono font-bold text-sky-700 pt-1">
                        รหัสวิชา: {item.subject_code}
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                        {item.subject_name}
                      </h4>
                      <div className="text-xs text-slate-600 space-y-0.5 pt-1">
                        <div>ห้องเรียน/โรงฝึกงาน: <strong className="text-slate-900">{item.room}</strong></div>
                        <div>ผู้สอน: <strong className="text-slate-900">{item.teacher_name}</strong></div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
                      {checkInStatus ? (
                        <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>บันทึกเวลา: {checkInStatus}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const nowStr =
                              new Date().toLocaleTimeString('th-TH', {
                                hour: '2-digit',
                                minute: '2-digit'
                              }) + ' น. (เช็กชื่อแล้ว)';
                            setCheckedInPeriods((prev) => ({
                              ...prev,
                              [checkInKey]: nowStr
                            }));
                            notify(`เช็กชื่อเข้าเรียนวิชา "${item.subject_name}" สำเร็จ (${nowStr})`);
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                          <span>กดเช็กชื่อเข้าเรียนคาบนี้</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sub Navigation Tabs (Existing Portal Sub-Modules Preserved 100%) */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 pt-2">
            {[
              { id: 'grades', label: 'ผลการเรียน & เกรดเฉลี่ย', icon: Award },
              { id: 'assembly', label: 'การเข้าเรียน / เข้าแถว', icon: Clock },
              { id: 'gysf_loan', label: 'สถานะกู้ยืม กยศ.', icon: Landmark },
              { id: 'tuition', label: 'ใบเสร็จค่าเทอม', icon: Receipt },
              { id: 'timetable', label: 'ตารางเรียนรายสัปดาห์', icon: Calendar },
              { id: 'internship', label: 'สมุดบันทึกฝึกงาน', icon: ClipboardList },
              { id: 'petitions', label: 'ยื่นคำร้องออนไลน์', icon: FileText }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeStudentSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (
                      tab.id === 'grades' &&
                      evalLockoutStatus &&
                      !evalLockoutStatus.all_completed
                    ) {
                      setActiveStudentSubTab('grades');
                      notify(
                        `ระงับการแสดงผลการเรียนชั่วคราว: กรุณาประเมินการสอนครูผู้สอนและครูที่ปรึกษาให้ครบ (${evalLockoutStatus.completed_count}/${evalLockoutStatus.total_targets} ท่าน) ก่อนดูผลการเรียน`,
                        'error'
                      );
                      if (onNavigateToTeacherEvaluation) {
                        onNavigateToTeacherEvaluation();
                      }
                      return;
                    }
                    setActiveStudentSubTab(tab.id as typeof activeStudentSubTab);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                  {tab.id === 'grades' && evalLockoutStatus && !evalLockoutStatus.all_completed && (
                    <span className="text-[10px] font-mono bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">
                      ล็อก ({evalLockoutStatus.completed_count}/{evalLockoutStatus.total_targets})
                    </span>
                  )}
                </button>
              );
            })}

            {onNavigateToTeacherEvaluation && (
              <button
                type="button"
                onClick={onNavigateToTeacherEvaluation}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm transition cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>
                  ประเมินการสอนครูผู้สอนและครูที่ปรึกษา (16 ตัวชี้วัด)
                  {evalLockoutStatus
                    ? ` · ${evalLockoutStatus.completed_count}/${evalLockoutStatus.total_targets}`
                    : ''}
                </span>
              </button>
            )}
          </div>

          {/* Sub Tab: กยศ. Student Loan Status */}
          {activeStudentSubTab === 'gysf_loan' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-indigo-600" />
                    ข้อมูลสถานะการกู้ยืมเงิน กยศ. / กรอ. จากฐานข้อมูลวิทยาลัยฯ
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    แสดงสถานะสัญญากู้ยืม วงเงินที่ได้รับอนุมัติ และสถานะการโอนเงินเข้าบัญชี
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                  สถานะปัจจุบัน: {loanDetails?.loan_status || p?.loan_status || 'อนุมัติปกติ'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">ประเภทกองทุน</div>
                  <div className="text-base font-bold text-slate-900 mt-1">
                    {loanDetails?.loan_type || 'กยศ.'}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">เลขที่สัญญา / ปีการศึกษา</div>
                  <div className="text-base font-bold text-sky-700 font-mono mt-1">
                    {loanDetails?.contract_no || 'GYSF-69-0101'} {loanDetails?.academic_year ? `(${loanDetails.academic_year})` : '(2569)'}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">วงเงินอนุมัติต่อภาคเรียน</div>
                  <div className="text-base font-bold text-emerald-700 font-mono mt-1">
                    ฿{Number(loanDetails?.approved_amount || 18000).toLocaleString()}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">สถานะการโอนเงิน</div>
                  <div className="text-base font-bold text-amber-700 mt-1">
                    {loanDetails?.disbursed_status || loanDetails?.loan_status || p?.loan_status || 'โอนค่าครองชีพปกติ'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sub Tab: Tuition Fee Receipts */}
          {activeStudentSubTab === 'tuition' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-emerald-600" />
                    ประวัติใบเสร็จรับเงินค่าบำรุงการศึกษาและค่าลงทะเบียนเรียน
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ข้อมูลใบเสร็จจริงจากฐานข้อมูล PostgreSQL (ฝ่ายการเงินวิทยาลัยฯ)
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  ทั้งหมด {tuitionReceipts.length} รายการ
                </span>
              </div>

              {tuitionReceipts.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  ได้รับการอุดหนุนค่าจัดการเรียนการสอนตามนโยบายเรียนฟรี 15 ปี องค์การบริหารส่วนจังหวัดระยอง
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700 tabular-nums">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase text-[11px]">
                      <tr>
                        <th className="py-3 px-4 font-bold">เลขที่ใบเสร็จ</th>
                        <th className="py-3 px-4 font-bold">ภาคเรียน/ปี</th>
                        <th className="py-3 px-4 font-bold">รายการ</th>
                        <th className="py-3 px-4 font-bold text-right">จำนวนเงิน (บาท)</th>
                        <th className="py-3 px-4 font-bold">วันที่ชำระ</th>
                        <th className="py-3 px-4 font-bold">ช่องทาง</th>
                        <th className="py-3 px-4 font-bold text-right">สถานะ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tuitionReceipts.map((r) => (
                        <tr key={r.id || r.receipt_no} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-mono font-bold text-sky-700">{r.receipt_no}</td>
                          <td className="py-3 px-4 font-semibold">{r.semester}/{r.academic_year}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{r.description}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                            ฿{Number(r.amount || 0).toLocaleString()}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">{r.paid_date || '-'}</td>
                          <td className="py-3 px-4 text-slate-600">{r.payment_method || '-'}</td>
                          <td className="py-3 px-4 text-right">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-700 border-emerald-200">
                              {r.status === 'PAID' ? 'ชำระแล้ว' : r.status === 'WAIVED' ? 'ได้รับการยกเว้น' : 'รอชำระ'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Sub Tab 1: Timetable */}
          {activeStudentSubTab === 'timetable' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-sky-600" />
                    ตารางเรียนรายสัปดาห์ ({p?.study_level || 'ปวช. 1/1'})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {p?.branch || 'แสดงข้อมูลตารางเรียนจริงจากฐานข้อมูล PostgreSQL'}
                  </p>
                </div>
                <span className="text-xs font-bold text-sky-700 bg-sky-50 px-3 py-1 rounded-lg border border-sky-200">
                  ห้อง {p?.classroom_group || '1/1'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(timetable.length > 0 ? timetable : DEFAULT_TODAY_TIMETABLE).map((item) => (
                  <div
                    key={item.id}
                    className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-white transition group space-y-2 shadow-xs"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="px-2.5 py-0.5 rounded-full font-bold bg-sky-100 text-sky-800 border border-sky-200">
                        วัน{item.day_of_week}
                      </span>
                      <span className="text-slate-500 font-mono text-[11px] font-semibold">{item.period}</span>
                    </div>
                    <div>
                      <div className="text-[11px] font-mono text-slate-500">{item.subject_code}</div>
                      <h4 className="text-xs font-bold text-slate-900 group-hover:text-sky-700 transition line-clamp-2">
                        {item.subject_name}
                      </h4>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                      <span>ห้อง: {item.room}</span>
                      <span className="text-slate-800 font-medium">{item.teacher_name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sub Tab 2: Grades & Transcript (Enforces Mandatory Evaluation Lockout) */}
          {activeStudentSubTab === 'grades' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              {evalLockoutStatus && !evalLockoutStatus.all_completed ? (
                <div className="p-6 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-amber-950">
                        ระงับการแสดงผลการเรียนและเกรดเฉลี่ย (GPA) ชั่วคราว — รอการประเมินการสอนครู 16 ตัวชี้วัด
                      </h3>
                      <p className="text-xs text-amber-900 leading-relaxed">
                        ตามระเบียบงานวัดผลและประกันคุณภาพการสอน นักเรียน/นักศึกษาต้องประเมินการสอนครูผู้สอนทุกรายวิชาและครูที่ปรึกษาในภาคเรียนปัจจุบันให้ครบถ้วนก่อน จึงจะสามารถเข้าดูผลการเรียนและเกรดเฉลี่ยสะสม (GPAX) ได้ (ปัจจุบันประเมินแล้ว{' '}
                        <strong>
                          {evalLockoutStatus.completed_count} จาก {evalLockoutStatus.total_targets}
                        </strong>{' '}
                        รายการ)
                      </p>
                    </div>
                  </div>

                  {evalLockoutStatus.pending_targets.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-white border border-amber-200 space-y-1.5">
                      <div className="text-xs font-bold text-slate-800">
                        รายการที่ยังรอการประเมิน ({evalLockoutStatus.pending_targets.length} รายการ):
                      </div>
                      <ul className="text-xs text-slate-700 space-y-1">
                        {evalLockoutStatus.pending_targets.map((pt) => (
                          <li key={pt.target_id} className="flex items-center gap-2">
                            <span className="font-mono font-bold text-amber-800">{pt.course_code}</span>
                            <span>·</span>
                            <span className="font-semibold text-slate-900">{pt.teacher_name}</span>
                            <span className="text-slate-500">({pt.course_name})</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (onNavigateToTeacherEvaluation) {
                          onNavigateToTeacherEvaluation();
                        }
                      }}
                      className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>ไปที่หน้าประเมินการสอนครูผู้สอนและครูที่ปรึกษา (16 ตัวชี้วัด) ทันที</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-600" />
                        ผลการเรียนและใบรายงานผลสัมฤทธิ์รายภาค (Academic Transcript)
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        คำนวณตามเกณฑ์ระดับคะแนนมาตรฐานกระทรวงศึกษาธิการ (ศธ.02) · ประเมินการสอนครูครบทุกวิชาแล้ว
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                        เกรดเฉลี่ยสะสม (GPAX): {(p?.gpa ?? 3.58).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase tracking-wider text-[11px]">
                        <tr>
                          <th className="py-3 px-4 font-bold">รหัสวิชา</th>
                          <th className="py-3 px-4 font-bold">ชื่อรายวิชา</th>
                          <th className="py-3 px-4 font-bold text-center">หน่วยกิต</th>
                          <th className="py-3 px-4 font-bold text-center">ระดับผลการเรียน</th>
                          <th className="py-3 px-4 font-bold text-center">แต้มคะแนน</th>
                          <th className="py-3 px-4 font-bold text-right">สถานะ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-sans">
                        {grades.map((g, idx) => (
                          <tr key={idx} className="hover:bg-sky-50/30 transition">
                            <td className="py-3 px-4 font-mono font-bold text-sky-700">{g.subject_code}</td>
                            <td className="py-3 px-4 font-semibold text-slate-900">{g.subject_name}</td>
                            <td className="py-3 px-4 text-center">{g.credit}</td>
                            <td className="py-3 px-4 text-center font-bold text-amber-700 text-sm font-mono">{g.grade}</td>
                            <td className="py-3 px-4 text-center font-mono">{g.points.toFixed(1)}</td>
                            <td className="py-3 px-4 text-right">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                ผ่าน (Passed)
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Sub Tab 3: Assembly & Discipline */}
          {activeStudentSubTab === 'assembly' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 text-sky-600" />
                    ประวัติการเข้าแถวเคารพธงชาติ (เวลา 07:45 - 08:00 น.)
                  </h3>
                  <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-md border border-sky-200">
                    เข้าแถว {p?.attendance_percentage ?? 97.5}%
                  </span>
                </div>

                <div className="space-y-3">
                  {assembly.map((rec, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono text-slate-500 font-semibold">{rec.date}</span>
                        <span className="text-xs text-slate-800">{rec.notes}</span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          rec.status === 'PRESENT'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : rec.status === 'LATE'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200'
                        }`}
                      >
                        {rec.status === 'PRESENT' ? 'มาตรงเวลา' : rec.status === 'LATE' ? 'มาสาย' : 'ลากิจกิจกรรม'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    คะแนนความประพฤติ (ระเบียบ ศธ. พ.ศ. 2538)
                  </h3>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 font-mono">
                    {p?.conduct_points ?? 98} / 100 คะแนน
                  </span>
                </div>

                <div className="space-y-3">
                  {conduct.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      ไม่มีประวัติการถูกตัดคะแนนความประพฤติ
                    </div>
                  ) : (
                    conduct.map((c) => (
                      <div
                        key={c.id}
                        className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-rose-700 flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                            ตัด {c.points_deducted} คะแนน
                          </span>
                          <span className="text-slate-500 font-mono text-[11px]">{c.date}</span>
                        </div>
                        <p className="text-xs text-slate-800">{c.rule_title}</p>
                        <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200 flex justify-between">
                          <span>ผู้บันทึก: {c.reporter_name}</span>
                          <span className="font-mono text-emerald-700 font-bold">คงเหลือ: {c.balance_remaining} คะแนน</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sub Tab 4: Internship Daily Logbook */}
          {activeStudentSubTab === 'internship' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-sky-600" />
                      สมุดบันทึกการฝึกประสบการณ์วิชาชีพรายวัน (WBL Daily Logbook)
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      สถานประกอบการเครือข่าย EEC: {p?.internship_company || 'บริษัทในเขตพัฒนาพิเศษภาคตะวันออก (EEC)'}
                    </p>
                  </div>
                </div>

                {logSuccessMsg && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{logSuccessMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitInternshipLog} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 mb-6">
                  <h4 className="text-xs font-bold text-sky-700 flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5" />
                    บันทึกการปฏิบัติงานวันนี้ (Daily Entry)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] text-slate-700 font-semibold">หัวข้องานที่ปฏิบัติ:</label>
                      <input
                        type="text"
                        value={newLogTitle}
                        onChange={(e) => setNewLogTitle(e.target.value)}
                        placeholder="เช่น ตรวจเช็กระบบควบคุมแบตเตอรี่ EV โมดูล 4"
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-700 font-semibold">จำนวนชั่วโมง:</label>
                      <input
                        type="number"
                        value={newLogHours}
                        onChange={(e) => setNewLogHours(Number(e.target.value))}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500 font-mono"
                        min="1"
                        max="12"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-700 font-semibold">รายละเอียดงานและเครื่องมือที่ใช้:</label>
                    <textarea
                      value={newLogDescription}
                      onChange={(e) => setNewLogDescription(e.target.value)}
                      placeholder="ระบุขั้นตอนการทำงาน มาตรการความปลอดภัย และผลการทดสอบ..."
                      rows={2}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500 resize-none"
                      required
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
                    >
                      ส่งบันทึกฝึกงาน
                    </button>
                  </div>
                </form>

                <div className="space-y-3">
                  {internships.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <h4 className="font-bold text-slate-900 text-xs">{log.work_title}</h4>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {log.status === 'APPROVED' ? 'ครูฝึกตรวจรับรองแล้ว' : 'รอการตรวจ'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{log.work_description}</p>
                      <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>วันที่: {log.date} ({log.hours_worked} ชั่วโมง)</span>
                        <span className="text-emerald-700 font-semibold">ความเห็นครูฝึก: {log.supervisor_feedback}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Sub Tab 5: Online Petitions (One-Stop) */}
          {activeStudentSubTab === 'petitions' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-sky-600" />
                      ระบบบริการยื่นคำร้องออนไลน์ (One-Stop Service)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ขอใบแสดงผลการเรียน (ศธ.02), หนังสือรับรองสภาพนักเรียน และคำร้องอื่นๆ
                    </p>
                  </div>
                </div>

                {petitionSuccessMsg && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{petitionSuccessMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitPetition} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 mb-6">
                  <h4 className="text-xs font-bold text-sky-700 flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5" />
                    ยื่นคำร้องใหม่ (New Service Request)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-700 font-semibold">ประเภทคำร้อง:</label>
                      <select
                        value={newPetitionType}
                        onChange={(e) => setNewPetitionType(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                      >
                        <option value="ศธ.02_TRANSCRIPT">ขอใบแสดงผลการเรียน (ศธ.02)</option>
                        <option value="STUDENT_CERTIFICATE">ขอหนังสือรับรองการเป็นนักเรียน</option>
                        <option value="TUITION_FEE_WAIVER">ขอผ่อนผัน/เงินอุดหนุน อบจ.ระยอง</option>
                        <option value="EXAM_RESCHEDULE">ขอสอบชดเชยเนื่องจากฝึกงาน</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] text-slate-700 font-semibold">เหตุผลและรายละเอียดคำร้อง:</label>
                      <input
                        type="text"
                        value={newPetitionTitle}
                        onChange={(e) => setNewPetitionTitle(e.target.value)}
                        placeholder="เช่น ขอใบแสดงผลการเรียนภาษาอังกฤษเพื่อยื่นสมัครงาน"
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                        required
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
                    >
                      ส่งคำร้องออนไลน์
                    </button>
                  </div>
                </form>

                <div className="space-y-3">
                  {petitions.map((pet) => (
                    <div
                      key={pet.id}
                      className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900 text-xs">{pet.petition_title}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            pet.status === 'READY_FOR_PICKUP'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {pet.status === 'READY_FOR_PICKUP' ? 'พร้อมรับเอกสารแล้ว' : 'อยู่ระหว่างดำเนินการ'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{pet.remarks}</p>
                      <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                        ยื่นเมื่อ: {pet.submission_date}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. PARENT POST-LOGIN DASHBOARD (มุมมองสำหรับ ผู้ปกครอง)               */}
      {/* ===================================================================== */}
      {activePortalRole === 'PARENT' && (
        <div className="space-y-6">
          {/* SECTION 2.1: ข้อมูลบุตรหลานในปกครอง + ตัวเลือกสลับบุตรหลานกรณีมีหลายคน + ปุ่มลัดแจ้งลาเรียนออนไลน์ & ติดต่อครูที่ปรึกษา */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="text-[11px] font-extrabold text-amber-700 uppercase tracking-wider">
                  1. ข้อมูลบุตรหลานในปกครอง (Multi-Child Profile & Switcher)
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
                  เลือกบุตรหลานในปกครองเพื่อดูสถานะการเข้าเรียนและความปลอดภัย
                </h3>
              </div>

              {/* Multi-Child Selector Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                {childrenList.map((child, idx) => {
                  const isSelected = child.student_id === activeChildSummary.student_id;
                  return (
                    <button
                      key={child.student_id}
                      type="button"
                      onClick={() => handleSelectChild(child.student_id)}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold border transition flex items-center gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F2C59] text-white border-[#0F2C59] shadow-sm'
                          : 'bg-slate-50 hover:bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-mono flex items-center justify-center ${
                          isSelected ? 'bg-amber-400 text-[#0F2C59]' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span>
                        {child.title}
                        {child.first_name} ({child.study_level})
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setIsAddChildModalOpen(true)}
                  className="px-3 py-2 rounded-2xl text-xs font-extrabold border border-dashed border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-900 flex items-center gap-1.5 transition cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-amber-700" />
                  <span>+ เพิ่มบุตรหลาน</span>
                </button>
              </div>
            </div>

            {/* Selected Child Info Card + Action Buttons */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-8 p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-[#0F2C59] to-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-amber-400 text-[#0F2C59] font-extrabold text-2xl flex items-center justify-center shrink-0 shadow-md">
                    {activeChildSummary.first_name[0]}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-lg font-extrabold text-white">
                        {activeChildSummary.title}
                        {activeChildSummary.first_name} {activeChildSummary.last_name}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] font-mono text-xs font-extrabold">
                        รหัส: {activeChildSummary.student_id}
                      </span>
                    </div>
                    <div className="text-xs text-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>สาขาวิชา: <strong className="text-amber-300">{activeChildSummary.branch}</strong></span>
                      <span>•</span>
                      <span>ระดับชั้น: <strong className="text-white">{activeChildSummary.study_level}</strong></span>
                    </div>
                    <div className="text-xs text-sky-200 pt-0.5">
                      ครูที่ปรึกษา: <strong className="text-white">{activeChildSummary.advisor_name}</strong> ({activeChildSummary.advisor_phone})
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-1 gap-2 shrink-0 text-right">
                  <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs">
                    <span className="text-slate-300">เกรดเฉลี่ย (GPAX): </span>
                    <span className="font-mono font-extrabold text-amber-300">
                      {activeChildSummary.gpa.toFixed(2)}
                    </span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs">
                    <span className="text-slate-300">ความประพฤติ: </span>
                    <span className="font-mono font-extrabold text-emerald-300">
                      {activeChildSummary.conduct_points}/100
                    </span>
                  </div>
                </div>
              </div>

              {/* Primary Parent Action Buttons: แจ้งลาเรียนออนไลน์ให้บุตรหลาน & ติดต่อครูที่ปรึกษา */}
              <div className="lg:col-span-4 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(true)}
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#8B1E1E] to-rose-700 hover:opacity-95 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2.5 shadow-md transition cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>แจ้งลาเรียนออนไลน์ให้บุตรหลาน</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    advisorContactSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:opacity-95 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2.5 shadow-md transition cursor-pointer"
                >
                  <Phone className="w-4 h-4 text-amber-200 shrink-0" />
                  <span>ติดต่อครูที่ปรึกษา ({activeChildSummary.advisor_name.split(' ')[0]})</span>
                </button>
              </div>
            </div>
          </div>

          {/* SECTION 2.2 & 2.3: การเข้า-ออกสถานศึกษาวันนี้ (Smart-Gate) + ติดตามการยืมหนังสือห้องสมุดของบุตรหลาน */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Smart-Gate Entry/Exit & Safety Status Card */}
            <div className="xl:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-wider">
                    2. ระบบประตูอัจฉริยะและความปลอดภัย (TRCT Smart-Gate)
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 mt-0.5 flex items-center gap-2">
                    <DoorOpen className="w-5 h-5 text-emerald-600" />
                    <span>การเข้า-ออกสถานศึกษาวันนี้ (Smart-Gate)</span>
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold flex items-center gap-1.5 shrink-0">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>ปลอดภัย</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200">
                  <div className="text-[11px] font-bold text-emerald-800">เวลาสแกนเข้าวิทยาลัยฯ วันนี้</div>
                  <div className="text-2xl font-mono font-extrabold text-emerald-900 mt-1">
                    {activeChildSummary.smart_gate_checkin_time}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                    มาทันเวลาเข้าแถวเคารพธงชาติ
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200">
                  <div className="text-[11px] font-bold text-sky-800">สถานะการสแกนออกวันนี้</div>
                  <div className="text-xs font-extrabold text-sky-950 mt-1.5 leading-snug">
                    {activeChildSummary.smart_gate_checkout_status}
                  </div>
                  <div className="text-[11px] text-sky-700 font-semibold mt-1">
                    แจ้งเตือนผู้ปกครองทันทีเมื่อสแกนออก
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                  <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>จุดสแกนและพิกัดความปลอดภัยปัจจุบัน:</span>
                </div>
                <div className="text-xs text-slate-700 font-semibold">
                  • จุดสแกนเข้า: <span className="text-slate-900">{activeChildSummary.smart_gate_gate_name}</span>
                </div>
                <div className="text-xs text-emerald-800 font-bold">
                  • สถานะพื้นที่: {activeChildSummary.safety_location_zone}
                </div>
              </div>

              {/* Submitted Online Leaves History */}
              {submittedLeaves.filter((l) => l.student_id === activeChildSummary.student_id).length >
                0 && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="text-xs font-extrabold text-slate-800">
                    ประวัติการแจ้งลาเรียนออนไลน์ล่าสุด:
                  </div>
                  {submittedLeaves
                    .filter((l) => l.student_id === activeChildSummary.student_id)
                    .slice(0, 2)
                    .map((lv) => (
                      <div
                        key={lv.id}
                        className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-extrabold text-amber-950">{lv.leave_type_label}</span>
                          <span className="text-slate-600 ml-2">({lv.date_range})</span>
                          <div className="text-[11px] text-slate-600 mt-0.5">{lv.reason}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
                          {lv.status}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Child's Library Loans Tracker Card */}
            <div className="xl:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="text-[11px] font-extrabold text-[#0F2C59] uppercase tracking-wider">
                    3. ติดตามการยืมหนังสือห้องสมุดของบุตรหลาน (TRCT Smart Library)
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 mt-0.5 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-[#0F2C59]" />
                    <span>
                      รายการยืมหนังสือของ {activeChildSummary.first_name} ({myActiveLibraryLoans.length} เล่ม)
                    </span>
                  </h3>
                </div>

                {(parentLibraryAlertSummary.overdueCount > 0 ||
                  parentLibraryAlertSummary.dueSoonCount > 0) && (
                  <div
                    className={`px-3.5 py-2 rounded-2xl border text-xs font-extrabold flex items-center gap-2 ${
                      parentLibraryAlertSummary.overdueCount > 0
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {parentLibraryAlertSummary.overdueCount > 0
                        ? `แจ้งเตือน: มีหนังสือค้างส่งเกินกำหนด ${parentLibraryAlertSummary.overdueCount} เล่ม`
                        : `แจ้งเตือน: มีหนังสือใกล้ครบกำหนดส่ง ${parentLibraryAlertSummary.dueSoonCount} เล่ม`}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-3 flex-1">
                {myActiveLibraryLoans.map((loan) => {
                  const overdueDays = calculateOverdueDays(loan.due_date);
                  const dueMs = new Date(`${loan.due_date.slice(0, 10)}T00:00:00`).getTime();
                  const todayMs = new Date(
                    new Date().toISOString().slice(0, 10) + 'T00:00:00'
                  ).getTime();
                  const daysLeft = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));

                  return (
                    <div
                      key={loan.id}
                      className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        overdueDays > 0
                          ? 'bg-rose-50/70 border-rose-200'
                          : daysLeft <= 2
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-extrabold text-[#0F2C59] bg-white px-2 py-0.5 rounded border border-slate-200">
                            {loan.item_code}
                          </span>
                          <span
                            className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
                              overdueDays > 0
                                ? 'bg-rose-600 text-white'
                                : daysLeft <= 2
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {overdueDays > 0
                              ? `ค้างส่งเกินกำหนด ${overdueDays} วัน (ค่าปรับ ${overdueDays * 5} บาท)`
                              : daysLeft <= 2
                              ? `ใกล้ครบกำหนดส่ง (เหลือ ${daysLeft} วัน)`
                              : `ปกติ (ครบกำหนดอีก ${daysLeft} วัน)`}
                          </span>
                        </div>
                        <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
                          {loan.book_title}
                        </h4>
                        <div className="text-[11px] text-slate-600">
                          วันที่ยืม: {formatThaiDateShort(loan.loan_date)} •{' '}
                          <strong className="text-slate-900">
                            กำหนดส่งคืน: {formatThaiDateShort(loan.due_date)}
                          </strong>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRenewLibraryBook(loan)}
                        className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                        <span>ช่วยกดยืมต่อให้บุตรหลาน (+7 วัน)</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between flex-wrap gap-2">
                <span>ระบบแจ้งเตือนผู้ปกครองอัตโนมัติล่วงหน้า 2 วันก่อนครบกำหนดส่งหนังสือห้องสมุด</span>
                <span className="font-mono font-bold text-[#0F2C59]">TRCT Smart Library Linked</span>
              </div>
            </div>
          </div>

          {/* SECTION 2.4: รายงานพฤติกรรม ผลการเรียน กยศ. และ ติดต่อครูที่ปรึกษาโดยตรง */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" ref={advisorContactSectionRef}>
            {/* Child Status Overview */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-600" />
                    รายงานพฤติกรรมและการเรียนของ {activeChildSummary.title}
                    {activeChildSummary.first_name} {activeChildSummary.last_name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ผู้ปกครอง: {activeChildSummary.parent_name} (เบอร์ติดต่อ: {activeChildSummary.parent_phone})
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  สถานะ: ปกติ
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <div className="text-[11px] text-slate-600 font-semibold">อัตราการเข้าเรียน / เข้าแถว</div>
                  <div className="text-lg font-bold text-sky-700 font-mono mt-1">
                    {activeChildSummary.attendance_percentage}%
                  </div>
                  <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">เกณฑ์มาตรฐาน &gt; 80%</div>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <div className="text-[11px] text-slate-600 font-semibold">เกรดเฉลี่ยสะสม (GPA)</div>
                  <div className="text-lg font-bold text-amber-600 font-mono mt-1">
                    {activeChildSummary.gpa.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">ผลการเรียนจากฐานข้อมูลจริง</div>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <div className="text-[11px] text-slate-600 font-semibold">สถานะกู้ยืม กยศ.</div>
                  <div className="text-sm font-bold text-indigo-700 mt-1.5">
                    {loanDetails?.loan_status || p?.loan_status || 'อนุมัติปกติ'}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    กองทุนเงินให้กู้ยืมเพื่อการศึกษา
                  </div>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <div className="text-[11px] text-slate-600 font-semibold">คะแนนความประพฤติ</div>
                  <div className="text-lg font-bold text-emerald-700 font-mono mt-1">
                    {activeChildSummary.conduct_points}/100
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">ไม่มีประวัติถูกตัดคะแนน</div>
                </div>
              </div>

              {/* Attendance notification alerts */}
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-amber-600" />
                  การแจ้งเตือนจากทางวิทยาลัยฯ ถึงผู้ปกครอง
                </h4>
                {parentNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3"
                  >
                    <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Bell className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900">{notif.title}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{notif.date}</span>
                      </div>
                      <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">{notif.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Direct Contact to Advisor Teacher */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-3">
                  <Phone className="w-4 h-4 text-emerald-600" />
                  ติดต่อครูที่ปรึกษาโดยตรง
                </h3>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold flex items-center justify-center text-sm">
                      {activeChildSummary.advisor_name[0]}
                    </div>
                    <div>
                      <div className="font-bold text-xs text-slate-900">
                        {activeChildSummary.advisor_name}
                      </div>
                      <div className="text-[11px] text-slate-500">{activeChildSummary.branch}</div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="text-slate-500">เบอร์โทรศัพท์:</span>
                      <span className="font-mono font-bold text-emerald-700">
                        {activeChildSummary.advisor_phone}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="text-slate-500">Line Official ID:</span>
                      <span className="font-mono font-bold text-sky-700">
                        @{activeChildSummary.advisor_line_id}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Send quick message */}
                <form onSubmit={handleSendMessageToAdvisor} className="mt-4 space-y-2">
                  <label className="text-[11px] font-semibold text-slate-700">
                    ส่งข้อความถึงอาจารย์ที่ปรึกษา:
                  </label>
                  <textarea
                    value={parentAdvisorMessage}
                    onChange={(e) => setParentAdvisorMessage(e.target.value)}
                    placeholder="พิมพ์ข้อความสอบถามเรื่องการเรียน ความประพฤติ หรือการฝึกงาน..."
                    rows={3}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white resize-none"
                    required
                  />
                  {advisorMessageSuccess && (
                    <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {advisorMessageSuccess}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition shadow-xs cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    ส่งข้อความถึงครูที่ปรึกษา
                  </button>
                </form>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 font-medium">
                * ข้อความจะถูกส่งตรงเข้าแอปพลิเคชันและการแจ้งเตือนของอาจารย์ที่ปรึกษาทันที
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 1: ขยายบาร์โค้ดบัตรนักศึกษา/สมาชิกห้องสมุดดิจิทัลสำหรับสแกน       */}
      {/* ===================================================================== */}
      {isFullscreenBarcodeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 text-center">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-left">
                <Barcode className="w-5 h-5 text-[#0F2C59]" />
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">
                    บาร์โค้ดบัตรประจำตัวนักศึกษา & ห้องสมุดดิจิทัล
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    หันหน้าจอนี้ให้เครื่องอ่านบาร์โค้ดห้องสมุด TRCT Smart Library สแกนได้ทันที
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFullscreenBarcodeOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-base font-extrabold text-slate-900">{activeStudentFullName}</div>
              <div className="text-xs text-slate-600">
                {p?.branch || '1. สาขาวิชาช่างยนต์'} • ระดับ {p?.study_level || 'ปวช. 1/1'}
              </div>
              <ScannableStudentBarcode code={activeStudentId} large />
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreenBarcodeOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#0F2C59] text-white text-xs font-extrabold cursor-pointer"
            >
              ปิดหน้าต่างบาร์โค้ด
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: แชท TRCT Connect สำหรับนักเรียน/นักศึกษา                     */}
      {/* ===================================================================== */}
      {isTrctConnectOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full h-[540px] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            {/* Chat Header */}
            <div className="bg-gradient-to-r from-[#0F2C59] via-[#163A70] to-[#8B1E1E] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm sm:text-base font-extrabold">
                      TRCT Connect • ระบบสื่อสารภายในวิทยาลัยฯ
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px] font-mono font-extrabold">
                      ONLINE
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-200">
                    สนทนากับครูที่ปรึกษา บรรณารักษ์ห้องสมุด และกลุ่มเรียนสาขาวิชา
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTrctConnectOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Channel Tabs */}
            <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
              {[
                { id: 'ADVISOR_ROOM', label: '1. ห้องครูที่ปรึกษา & กลุ่มเรียน' },
                { id: 'LIBRARY_DESK', label: '2. ห้องสมุด TRCT Smart Library' },
                { id: 'MAJOR_CLUB', label: '3. ชมรมวิชาชีพ & นวัตกรรม สอศ.' }
              ].map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setActiveChatChannel(ch.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${
                    activeChatChannel === ch.id
                      ? 'bg-[#0F2C59] text-white shadow-2xs'
                      : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>

            {/* Chat Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
              {chatMessages
                .filter((m) => m.channelId === activeChatChannel)
                .map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className="text-[10px] font-bold text-slate-500 mb-1 px-1">
                      {msg.senderName} • {msg.time}
                    </div>
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs ${
                        msg.isMe
                          ? 'bg-[#0F2C59] text-white rounded-br-xs'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
            </div>

            {/* Chat Input */}
            <form
              onSubmit={handleSendTrctConnectMessage}
              className="p-3.5 bg-white border-t border-slate-200 flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInputText}
                onChange={(e) => setChatInputText(e.target.value)}
                placeholder="พิมพ์ข้อความสนทนาใน TRCT Connect..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>ส่งข้อความ</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: แจ้งลาเรียนออนไลน์ให้บุตรหลาน (สำหรับผู้ปกครอง)                */}
      {/* ===================================================================== */}
      {isLeaveModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-extrabold text-[#8B1E1E] uppercase">
                  Online Leave Request for Child
                </span>
                <h3 className="text-base font-extrabold text-slate-900">
                  แจ้งลาเรียนออนไลน์ให้บุตรหลาน
                </h3>
                <p className="text-xs text-slate-500">
                  นักเรียน: {activeChildSummary.title}
                  {activeChildSummary.first_name} {activeChildSummary.last_name} ({activeChildSummary.student_id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLeaveModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleParentLeaveSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ประเภทการลาเรียน *
                </label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-bold text-slate-900"
                >
                  <option value=" SICK_LEAVE">ลาป่วย (Sick Leave)</option>
                  <option value="PERSONAL_LEAVE">ลากิจส่วนตัว (Personal Leave)</option>
                  <option value="ACTIVITY_LEAVE">ลาเข้าร่วมกิจกรรม (Activity Leave)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ตั้งแต่วันที่ *
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ถึงวันที่ *
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  สาเหตุการลาและหมายเหตุถึงครูที่ปรึกษา ({activeChildSummary.advisor_name}) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="ระบุอาการป่วยหรือธุระจำเป็น เพื่อให้ครูที่ปรึกษาและงานปกครองรับทราบ..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-[#8B1E1E]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#8B1E1E] hover:bg-rose-900 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-amber-300" />
                  <span>ยืนยันส่งใบลาเรียนออนไลน์</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 4: เพิ่มบุตรหลานในปกครอง (สำหรับผู้ปกครองที่มีบุตรหลานหลายคน)     */}
      {/* ===================================================================== */}
      {isAddChildModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                เชื่อมโยงรหัสนักศึกษาของบุตรหลานเพิ่มเติม
              </h3>
              <button
                type="button"
                onClick={() => setIsAddChildModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddChildSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  กรอกรหัสประจำตัวนักศึกษา 10 หลักของบุตรหลาน *
                </label>
                <input
                  type="text"
                  required
                  value={addChildCodeInput}
                  onChange={(e) => setAddChildCodeInput(e.target.value)}
                  placeholder="เช่น 67201010003"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-mono font-bold text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddChildModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  เชื่อมโยงข้อมูลบุตรหลาน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
