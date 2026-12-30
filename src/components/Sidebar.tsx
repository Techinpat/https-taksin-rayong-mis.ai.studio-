import React from 'react';
import {
  Briefcase,
  BarChart3,
  FolderKanban,
  Building2,
  GitPullRequest,
  Users,
  GraduationCap,
  UserCircle2,
  Settings,
  Radar,
  Network,
  BookOpenCheck,
  BookOpen,
  RefreshCw,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ChevronRight,
  PackageCheck,
  Activity,
  MessageSquare,
  Bell,
  CalendarDays,
  Car,
  Boxes,
  Wrench,
  Landmark,
  ClipboardCheck,
  Award,
  Server,
  QrCode,
  FileDown,
  Zap,
  Megaphone,
  CircleHelp,
  ClipboardList,
  Shield,
  UserPlus,
  UserCog,
  Mail,
  History,
  Camera,
  Database,
  FileText,
  CreditCard,
  Lightbulb,
  Globe,
  Trophy,
} from 'lucide-react';
import { TabType } from './Header';
import type { ExternalAppModuleItem } from './external/ExternalModulesManagerView';
import { NoTranslate, useAppLanguage, translateUiTerm } from './LanguageSelector.tsx';

interface SidebarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  allowedTabs: TabType[];
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  dynamicExternalModules?: ExternalAppModuleItem[];
}

const ALL_SIDEBAR_TABS: {
  id: TabType;
  label: string;
  shortLabel: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'my_workspace', label: 'งานของฉัน (My Workspace)', shortLabel: 'งานของฉัน', group: 'ปฏิบัติการหลัก', icon: Briefcase },
  { id: 'smart_notifications', label: 'แจ้งเตือนสถานะงาน (Smart Notification)', shortLabel: 'แจ้งเตือนสถานะงาน (Smart Notification)', group: 'ปฏิบัติการหลัก', icon: Bell },
  { id: 'direct_chat', label: 'ศูนย์สนทนาและประสานงาน (Direct Chat)', shortLabel: 'ศูนย์สนทนาและประสานงาน (Direct Chat)', group: 'ปฏิบัติการหลัก', icon: MessageSquare },
  { id: 'trct_edusmart', label: 'TRCT EduSmart (ควบคุมการเรียนการสอน)', shortLabel: 'TRCT EduSmart (ควบคุมการเรียนการสอน)', group: 'ปฏิบัติการหลัก', icon: BookOpenCheck },
  { id: 'executive_dashboard', label: 'แดชบอร์ดผู้บริหาร (MIS)', shortLabel: 'แดชบอร์ดผู้บริหาร', group: 'ปฏิบัติการหลัก', icon: BarChart3 },
  { id: 'executive_workload', label: 'วิเคราะห์ภาระงานและมอบหมายงาน (Executive Workload)', shortLabel: 'วิเคราะห์ภาระงาน (Workload)', group: 'ปฏิบัติการหลัก', icon: BarChart3 },
  { id: 'provincial_executive_dashboard', label: 'Executive Dashboard สำหรับต้นสังกัด (กองการศึกษาฯ / สำนักยุทธศาสตร์ฯ)', shortLabel: 'Executive Dashboard สำหรับต้นสังกัด', group: 'ปฏิบัติการหลัก', icon: Landmark },
  { id: 'operations', label: 'ระบบงานกลุ่มงาน', shortLabel: 'ระบบงานกลุ่มงาน', group: 'ปฏิบัติการหลัก', icon: FolderKanban },
  { id: 'org_chart', label: 'ผังโครงสร้างองค์กร', shortLabel: 'ผังโครงสร้างองค์กร', group: 'โครงสร้างและบุคลากร', icon: Network },
  { id: 'personnel_directory', label: 'ทำเนียบผู้บริหารและบุคลากร', shortLabel: 'ทำเนียบผู้บริหารและบุคลากร', group: 'โครงสร้างและบุคลากร', icon: Users },
  { id: 'departments', label: 'โครงสร้าง 5 กลุ่มงาน', shortLabel: 'โครงสร้าง 5 กลุ่มงาน', group: 'โครงสร้างและบุคลากร', icon: Building2 },
  { id: 'workflow', label: 'สายอนุมัติเอกสาร', shortLabel: 'สายอนุมัติเอกสาร', group: 'โครงสร้างและบุคลากร', icon: GitPullRequest },
  { id: 'inventory_online_report', label: 'ระบบควบคุมและรายงานพัสดุออนไลน์', shortLabel: 'ระบบควบคุมและรายงานพัสดุออนไลน์', group: 'กลุ่มงานบริหารทรัพยากร', icon: PackageCheck },
  { id: 'central_vehicle_management', label: 'ระบบบริหารจัดการรถยนต์ส่วนกลาง (กลุ่มงานบริหารทรัพยากร)', shortLabel: 'ระบบบริหารจัดการรถยนต์ส่วนกลาง', group: 'กลุ่มงานบริหารทรัพยากร', icon: Car },
  { id: 'meeting_room_booking', label: 'ระบบจองห้องประชุม (Meeting Room Booking)', shortLabel: 'ระบบจองห้องประชุม (Meeting Room Booking)', group: 'กลุ่มงานบริหารทรัพยากร', icon: CalendarDays },
  { id: 'vehicle_booking', label: 'ระบบจองยานพาหนะส่วนกลาง (Vehicle Booking)', shortLabel: 'ระบบจองยานพาหนะส่วนกลาง (Vehicle Booking)', group: 'กลุ่มงานบริหารทรัพยากร', icon: Car },
  { id: 'equipment_borrowing', label: 'ระบบยืม-คืนพัสดุและครุภัณฑ์ (Equipment Borrowing)', shortLabel: 'ระบบยืม-คืนพัสดุและครุภัณฑ์ (Equipment Borrowing)', group: 'กลุ่มงานบริหารทรัพยากร', icon: Boxes },
  { id: 'smart_maintenance', label: 'ระบบแจ้งซ่อมออนไลน์ (Smart Maintenance)', shortLabel: 'ระบบแจ้งซ่อมออนไลน์ (Smart Maintenance)', group: 'กลุ่มงานบริหารทรัพยากร', icon: Wrench },
  { id: 'campus_layout_simulation', label: 'ระบบจำลองผังพื้นที่ภายนอกและผังห้องเรียน/ห้องปฏิบัติการ', shortLabel: 'จำลองผังพื้นที่ & ห้องเรียน', group: 'กลุ่มงานบริหารทรัพยากร', icon: Building2 },
  { id: 'contractor_procurement', label: 'ระบบบริหารจัดการผู้รับจ้างและสัญญาพัสดุภาครัฐ (Contractor & Contract Management)', shortLabel: 'ผู้รับจ้าง & สัญญาพัสดุภาครัฐ', group: 'กลุ่มงานบริหารทรัพยากร / งานพัสดุและสินทรัพย์', icon: Briefcase },
  { id: 'e_saraban_audit', label: 'ระบบสารบรรณอิเล็กทรอนิกส์ (E-Saraban & Audit Trail)', shortLabel: 'ระบบสารบรรณอิเล็กทรอนิกส์ (E-Saraban)', group: 'กลุ่มงานบริหารทรัพยากร', icon: FileText },
  { id: 'fee_billing_management', label: 'ระบบการเงินและติดตามค่าลงทะเบียน (Fee & Billing Management)', shortLabel: 'ระบบการเงินและติดตามค่าลงทะเบียน', group: 'กลุ่มงานบริหารทรัพยากร', icon: CreditCard },
  { id: 'e_recruitment', label: 'ระบบรับสมัครบุคลากรออนไลน์ (E-Recruitment)', shortLabel: 'ระบบรับสมัครบุคลากรออนไลน์ (E-Recruitment)', group: 'กลุ่มงานบริหารทรัพยากร / งานบุคคล', icon: UserPlus },
  { id: 'hr_self_service', label: 'ระบบอัปเดตข้อมูลทะเบียนประวัติและบัญชีเงินเดือน (HR Self-Service)', shortLabel: 'ระบบอัปเดตข้อมูลทะเบียนประวัติและบัญชีเงินเดือน (HR Self-Service)', group: 'กลุ่มงานบริหารทรัพยากร / งานบุคคล', icon: UserCog },
  { id: 'rayong_teacher_coop', label: 'ระบบรับสมัครสมาชิกสหกรณ์ออมทรัพย์ครูระยอง กลุ่ม 2', shortLabel: 'สหกรณ์ออมทรัพย์ครูระยอง กลุ่ม 2', group: 'กลุ่มงานบริหารทรัพยากร / งานบุคคล', icon: Landmark },
  { id: 'organization_behavior_score', label: 'ระบบบันทึกคะแนนพฤติกรรมครู นักเรียน และบุคลากร (Behavior Score)', shortLabel: 'บันทึกคะแนนพฤติกรรม (Behavior Score)', group: 'กลุ่มงานบริหารทรัพยากร / งานบุคลากรและวินัย', icon: ShieldCheck },
  { id: 'evaluation_360', label: 'ระบบประเมิน 360 องศา (360-Degree Evaluation)', shortLabel: 'ระบบประเมิน 360 องศา', group: 'กลุ่มงานบริหารทรัพยากร / งานบุคลากรและพัฒนาคุณภาพ', icon: Radar },
  { id: 'strategic_budget_plan', label: 'ระบบบริหารแผนยุทธศาสตร์และงบประมาณ', shortLabel: 'ระบบบริหารแผนยุทธศาสตร์และงบประมาณ', group: 'กลุ่มงานแผนงานและงบประมาณ', icon: Landmark },
  { id: 'project_management_plan', label: 'ระบบบริหารจัดการโครงการ (Project Management)', shortLabel: 'ระบบบริหารจัดการโครงการ (Project Management)', group: 'กลุ่มงานแผนงานและงบประมาณ', icon: ClipboardCheck },
  { id: 'project_lifecycle_budget', label: 'ระบบบริหารจัดการโครงการครบวงจร (Project Lifecycle & Budget)', shortLabel: 'บริหารจัดการโครงการครบวงจร (Project Lifecycle)', group: 'กลุ่มงานแผนงานและงบประมาณ', icon: ClipboardCheck },
  { id: 'qa_data_center', label: 'ระบบฐานข้อมูลประกันคุณภาพการศึกษา (QA Data Center)', shortLabel: 'ระบบฐานข้อมูลประกันคุณภาพการศึกษา (QA Data Center)', group: 'กลุ่มงานแผนงานและงบประมาณ', icon: Award },
  { id: 'quality_assurance_iqa', label: 'ระบบประกันคุณภาพการศึกษา (IQA / EQA สมศ.)', shortLabel: 'ประกันคุณภาพ (IQA/สมศ.)', group: 'กลุ่มงานแผนงานและงบประมาณ', icon: ClipboardCheck },
  { id: 'nine_standards_vocational', label: 'ระบบบริหารจัดการ 9 มาตรฐานสถานศึกษาอาชีวศึกษา', shortLabel: '9 มาตรฐานอาชีวศึกษา', group: 'กลุ่มงานแผนงานและงบประมาณ', icon: ClipboardList },
  { id: 'smart_library', label: 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)', shortLabel: 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)', group: 'กลุ่มงานวิชาการ', icon: BookOpen },
  { id: 'admission_recruitment', label: 'ระบบรับสมัครนักเรียน นักศึกษา และบุคลากร', shortLabel: 'รับสมัคร นร./นศ. & บุคลากร', group: 'กลุ่มงานวิชาการ', icon: UserPlus },
  { id: 'skill_standard_testing', label: 'สถาบันทดสอบมาตรฐานฝีมือแรงงานแห่งชาติ', shortLabel: 'ทดสอบมาตรฐานฝีมือแรงงาน', group: 'กลุ่มงานวิชาการ', icon: Wrench },
  { id: 'tpqi_qualification', label: 'ระบบประเมินมาตรฐานคุณวุฒิวิชาชีพ (สคช. / TPQI)', shortLabel: 'มาตรฐานคุณวุฒิวิชาชีพ (TPQI)', group: 'กลุ่มงานวิชาการ', icon: ShieldCheck },
  { id: 'vocational_standard_exam', label: 'ระบบสอบมาตรฐานวิชาชีพ ปวช.3 / ปวส.2', shortLabel: 'สอบมาตรฐานวิชาชีพ ปวช.3/ปวส.2', group: 'กลุ่มงานวิชาการ', icon: GraduationCap },
  { id: 'incubation_center', label: 'ระบบบริหารจัดการศูนย์บ่มเพาะผู้ประกอบการอาชีวศึกษา', shortLabel: 'ศูนย์บ่มเพาะผู้ประกอบการ', group: 'กลุ่มงานวิชาการ', icon: Building2 },
  { id: 'innovation_management', label: 'ระบบบริหารจัดการนวัตกรรม สิ่งประดิษฐ์ และงานวิจัย', shortLabel: 'นวัตกรรม สิ่งประดิษฐ์ & วิจัย', group: 'กลุ่มงานวิชาการ', icon: Lightbulb },
  { id: 'internship_management', label: 'ระบบบริหารจัดการฝึกประสบการณ์วิชาชีพและทวิภาคี DVE', shortLabel: 'ฝึกงานและทวิภาคี (DVE)', group: 'กลุ่มงานวิชาการ', icon: Briefcase },
  { id: 'ecertificate_diploma', label: 'ระบบศูนย์กลางออกเกียรติบัตร ใบประกาศนียบัตร ปวช./ปวส. ออนไลน์', shortLabel: 'ศูนย์กลางเกียรติบัตร & ใบประกาศฯ', group: 'กลุ่มงานวิชาการ', icon: Award },
  { id: 'registrar_service_request', label: 'ระบบคำร้องออนไลน์งานทะเบียน', shortLabel: 'คำร้องออนไลน์งานทะเบียน', group: 'กลุ่มงานวิชาการ', icon: FileText },
  { id: 'network_schools_bridge', label: 'สะพานเชื่อมโยงสถานศึกษาเครือข่าย MOU ทวิศึกษา & แนะแนวสัญจร', shortLabel: 'เครือข่าย MOU ทวิศึกษา & แนะแนว', group: 'กลุ่มงานวิชาการ', icon: Network },
  { id: 'subject_classroom', label: 'ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)', shortLabel: 'ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)', group: 'กลุ่มงานวิชาการ', icon: GraduationCap },
  { id: 'academic_timetable_sub', label: 'ตารางเรียน-ตารางสอน 4 บทบาท, เช็คอิน 2 ทาง (PIN) & มอบการสอนแทน', shortLabel: 'ตารางเรียน-สอน 4 บทบาท & เช็คอิน PIN / สอนแทน', group: 'กลุ่มงานวิชาการ', icon: CalendarDays },
  { id: 'teacher_evaluation_16', label: 'ประเมินการสอนครูผู้สอนและครูที่ปรึกษา (16 ตัวชี้วัด)', shortLabel: 'ประเมินการสอนครู 16 ตัวชี้วัด', group: 'กลุ่มงานวิชาการ', icon: ClipboardCheck },
  { id: 'smart_supervision', label: 'ระบบนิเทศภายในอัจฉริยะ (Smart Supervision)', shortLabel: 'ระบบนิเทศภายในอัจฉริยะ', group: 'กลุ่มงานวิชาการ', icon: Radar },
  { id: 'duty_roster_system', label: 'ระบบบริหารจัดการเวรและออกคำสั่งอัตโนมัติ (Duty & Roster System)', shortLabel: 'ระบบบริหารจัดการเวรและออกคำสั่งอัตโนมัติ (Duty & Roster System)', group: 'กลุ่มงานกิจการนักเรียน / บริหารทั่วไป', icon: ClipboardList },
  { id: 'smart_dress_code_cctv', label: 'ระบบ AI ตรวจจับการแต่งกายและระเบียบวินัย (Smart Dress-Code & CCTV Analytics)', shortLabel: 'ระบบ AI ตรวจจับการแต่งกายและระเบียบวินัย (Smart Dress-Code & CCTV Analytics)', group: 'กลุ่มงานกิจการนักเรียน / งานบุคคล', icon: Camera },
  { id: 'scholarship_portal', label: 'ระบบยื่นขอทุนการศึกษา (Scholarship Portal)', shortLabel: 'ระบบยื่นขอทุนการศึกษา (Scholarship Portal)', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Award },
  { id: 'rotc_registration', label: 'ระบบรับสมัครนักศึกษาวิชาทหาร (รด.)', shortLabel: 'ระบบรับสมัครนักศึกษาวิชาทหาร (รด.)', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Shield },
  { id: 'student_conduct_discipline', label: 'ระบบงานปกครองและคะแนนความประพฤติ (Student Conduct & Discipline)', shortLabel: 'ระบบงานปกครองและคะแนนความประพฤติ', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: ShieldCheck },
  { id: 'smart_gate_reconciliation', label: 'ระบบกระทบยอดเวลาสแกนประตูและเข้าห้องเรียน (Smart-Gate Reconciliation)', shortLabel: 'กระทบยอดสแกนประตู & ห้องเรียน (Smart-Gate)', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Radar },
  { id: 'research_alumni_dormitory', label: 'คลังงานวิจัย สิ่งประดิษฐ์ และระบบศิษย์เก่า/หอพัก (Research, Alumni & Dormitory)', shortLabel: 'คลังงานวิจัย สิ่งประดิษฐ์ & ศิษย์เก่า/หอพัก', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Lightbulb },
  { id: 'intramural_sports', label: 'ระบบบริหารจัดการกีฬาสีและกีฬาภายใน (Intramural Sports & PR)', shortLabel: 'บริหารจัดการกีฬาสี & PR', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Trophy },
  { id: 'fvt_organization', label: 'ระบบบริหารจัดการ อวท. และชมรมวิชาชีพ', shortLabel: 'อวท. และชมรมวิชาชีพ', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Users },
  { id: 'student_discipline', label: 'ระบบบริหารจัดการงานฝ่ายปกครองและพฤติกรรมผู้เรียน', shortLabel: 'ฝ่ายปกครองและพฤติกรรมผู้เรียน', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: ShieldCheck },
  { id: 'rotc_cadets', label: 'ระบบบริหารจัดการงานนักศึกษาวิชาทหาร (นศท. / ROTC)', shortLabel: 'งาน นศท. (ROTC)', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Shield },
  { id: 'external_competitions', label: 'ระบบบริหารจัดการการเข้าร่วมการแข่งขันภายนอก', shortLabel: 'การแข่งขันภายนอก & Hall of Fame', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Trophy },
  { id: 'good_deeds_merit', label: 'ระบบบันทึกคุณงามความดีและเชิดชูเกียรติทั้งองค์กร', shortLabel: 'บันทึกความดี & Wall of Honor', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: Award },
  { id: 'gps_tracking', label: 'ติดตามพิกัด GPS & SOS', shortLabel: 'ติดตามพิกัด GPS & SOS', group: 'ดูแลผู้เรียนและความปลอดภัย', icon: Radar },
  { id: 'vehicle_gate_access', label: 'ระบบลงทะเบียนบัตรผ่าน/QR ยานพาหนะ และเข้า-ออกประตู', shortLabel: 'บัตรผ่าน/QR ยานพาหนะประตูฯ', group: 'ดูแลผู้เรียนและความปลอดภัย', icon: Car },
  { id: 'cctv_request_pdpa', label: 'ระบบยื่นคำร้องขอดู/ขอสำเนาภาพกล้อง CCTV (PDPA)', shortLabel: 'คำร้องขอภาพ CCTV (PDPA)', group: 'ดูแลผู้เรียนและความปลอดภัย', icon: Camera },
  { id: 'fire_safety_system', label: 'ระบบแผนผังปักหมุดถังดับเพลิงและหัวพ่นฝอย Water Mist', shortLabel: 'แผนผังถังดับเพลิง & Water Mist', group: 'ดูแลผู้เรียนและความปลอดภัย', icon: Shield },
  { id: 'student_registry', label: 'ทะเบียนนักเรียน ศธ.02', shortLabel: 'ทะเบียนนักเรียน ศธ.02', group: 'ดูแลผู้เรียนและความปลอดภัย', icon: GraduationCap },
  { id: 'std02_sync', label: 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync)', shortLabel: 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync)', group: 'ดูแลผู้เรียนและความปลอดภัย', icon: RefreshCw },
  { id: 'student_portal', label: 'พอร์ทัลนักเรียน & ผู้ปกครอง', shortLabel: 'พอร์ทัลนักเรียน & ผู้ปกครอง', group: 'ดูแลผู้เรียนและความปลอดภัย', icon: GraduationCap },
  { id: 'multi_email_hub', label: 'ระบบ E-Office & ศูนย์รวมอีเมล (Multi-Email Hub)', shortLabel: 'ระบบ E-Office & ศูนย์รวมอีเมล (Multi-Email Hub)', group: 'บริการกลางและสื่อสารองค์กร', icon: Mail },
  { id: 'rayong_pao_network', label: 'ศูนย์เชื่อมโยงหน่วยงานภายใน อบจ.ระยอง และสถานศึกษาในสังกัด', shortLabel: 'ศูนย์เชื่อมโยง อบจ.ระยอง', group: 'บริการกลางและสื่อสารองค์กร', icon: Landmark },
  { id: 'line_archive_complaints', label: 'คลังประวัติการสนทนาและข้อร้องเรียน LINE (LINE Archive & Complaints)', shortLabel: 'คลังประวัติการสนทนาและข้อร้องเรียน LINE (LINE Archive & Complaints)', group: 'กลุ่มงานสื่อสารองค์กร / บริหารทั่วไป', icon: MessageSquare },
  { id: 'complaint_grievance_ita', label: 'ระบบรับเรื่องร้องเรียน ร้องทุกข์ และแจ้งเบาะแส (Complaint & ITA)', shortLabel: 'รับเรื่องร้องเรียน & ITA', group: 'กลุ่มงานบริหารทั่วไป / ศูนย์รับเรื่องร้องเรียนและธรรมาภิบาล (ITA)', icon: Shield },
  { id: 'it_mis_center', label: 'ศูนย์เทคโนโลยีสารสนเทศ (IT & MIS Center)', shortLabel: 'ศูนย์เทคโนโลยีสารสนเทศ (IT & MIS Center)', group: 'บริการกลางและสื่อสารองค์กร', icon: Server },
  { id: 'line_oa_channels', label: 'ช่องทางติดต่อ LINE OA แยกตามกลุ่มงาน', shortLabel: 'ช่องทางติดต่อ LINE OA แยกตามกลุ่มงาน', group: 'บริการกลางและสื่อสารองค์กร', icon: QrCode },
  { id: 'document_form_center', label: 'ศูนย์ดาวน์โหลดแบบฟอร์มเอกสาร (Document & Form Center)', shortLabel: 'ศูนย์ดาวน์โหลดแบบฟอร์มเอกสาร (Document & Form Center)', group: 'บริการกลางและสื่อสารองค์กร', icon: FileDown },
  { id: 'pr_oit_center', label: 'ประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (OIT / พ.ร.บ. ข้อมูลข่าวสาร)', shortLabel: 'ประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (OIT / พ.ร.บ. ข้อมูลข่าวสาร)', group: 'บริการกลางและสื่อสารองค์กร', icon: Megaphone },
  { id: 'help_center', label: 'คู่มือการใช้งานระบบ (Help Center)', shortLabel: 'คู่มือการใช้งานระบบ (Help Center)', group: 'บริการกลางและสื่อสารองค์กร', icon: CircleHelp },
  { id: 'trct_heritage_timeline', label: 'ประวัติและไทม์ไลน์การก่อตั้งวิทยาลัยฯ (TRCT Heritage & Timeline)', shortLabel: 'ประวัติและไทม์ไลน์การก่อตั้งวิทยาลัยฯ (TRCT Heritage & Timeline)', group: 'ข้อมูลองค์กรและสถิติประจำปี', icon: History },
  { id: 'annual_statistics_archive', label: 'คลังสถิติสรุปประจำปี (Annual Statistics Archive)', shortLabel: 'คลังสถิติสรุปประจำปี (Annual Statistics Archive)', group: 'ข้อมูลองค์กรและสถิติประจำปี', icon: BarChart3 },
  { id: 'campus_management', label: 'จัดการข้อมูลสถานศึกษา / สหวิทยาเขต (Campus Management)', shortLabel: 'จัดการข้อมูลสถานศึกษา / สหวิทยาเขต', group: 'ระบบและบัญชีผู้ใช้', icon: Building2 },
  { id: 'external_modules_manager', label: 'เพิ่ม/จัดการระบบงานภายนอก (External Modules)', shortLabel: 'เพิ่ม/จัดการระบบงานภายนอก (External Modules)', group: 'ระบบและบัญชีผู้ใช้', icon: Globe },
  { id: 'user_analytics', label: 'สถิติและประวัติการเข้าใช้งานระบบ (User Analytics)', shortLabel: 'สถิติและประวัติการเข้าใช้งานระบบ (User Analytics)', group: 'ระบบและบัญชีผู้ใช้', icon: Activity },
  { id: 'backup_recovery', label: 'ระบบสำรองและกู้คืนข้อมูล (Backup & Recovery)', shortLabel: 'ระบบสำรองและกู้คืนข้อมูล (Backup & Recovery)', group: 'ระบบและบัญชีผู้ใช้', icon: Database },
  { id: 'academic_fiscal_calendar', label: 'ปฏิทินการศึกษา ปีงบประมาณ และประกาศเปิด-ปิดภาคเรียน', shortLabel: 'ปฏิทินการศึกษา ปีงบประมาณ และประกาศเปิด-ปิดภาคเรียน', group: 'กลุ่มงานบริหารทั่วไป / ตั้งค่าระบบกลาง', icon: CalendarDays },
  { id: 'server_capacity_calculator', label: 'ประมาณการสเปค Server และทรัพยากร (Sizing & Capacity Calculator)', shortLabel: 'ประมาณการสเปค Server', group: 'กลุ่มงานบริหารทั่วไป / ตั้งค่าระบบกลาง', icon: Server },
  { id: 'alumni_industry_hub', label: 'ศูนย์ข้อมูลศิษย์เก่าและเครือข่ายสถานประกอบการ (Alumni & Industry Hub)', shortLabel: 'ศิษย์เก่า & สถานประกอบการ', group: 'กลุ่มงานพัฒนานักเรียน นักศึกษา', icon: GraduationCap },
  { id: 'smart_inventory_qr', label: 'ระบบตรวจสอบพัสดุด้วย QR Code / RFID (Smart Inventory & Asset)', shortLabel: 'พัสดุ QR Code & RFID', group: 'กลุ่มงานบริหารทรัพยากร', icon: QrCode },
  { id: 'smart_energy_iot', label: 'ระบบมอนิเตอร์พลังงานและสิ่งแวดล้อม (Smart Campus IoT & Energy)', shortLabel: 'มอนิเตอร์พลังงาน & IoT', group: 'กลุ่มงานบริหารทั่วไป / ตั้งค่าระบบกลาง', icon: Zap },
  { id: 'role_task_delegation', label: 'มอบหมายงานและจัดการสิทธิ์ผู้ใช้', shortLabel: 'มอบหมายงานและจัดการสิทธิ์ผู้ใช้', group: 'ระบบและบัญชีผู้ใช้', icon: ShieldCheck },
  { id: 'users', label: 'จัดการผู้ใช้งาน (RBAC)', shortLabel: 'จัดการผู้ใช้งาน', group: 'ระบบและบัญชีผู้ใช้', icon: Users },
  { id: 'profile', label: 'โปรไฟล์ส่วนตัว', shortLabel: 'โปรไฟล์ส่วนตัว', group: 'ระบบและบัญชีผู้ใช้', icon: UserCircle2 },
  { id: 'system_settings', label: 'ตั้งค่าระบบ (Settings)', shortLabel: 'ตั้งค่าระบบ', group: 'ระบบและบัญชีผู้ใช้', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  allowedTabs,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  dynamicExternalModules = [],
}) => {
  const appLanguage = useAppLanguage();
  const combinedTabs = React.useMemo(() => {
    const base = [...ALL_SIDEBAR_TABS];
    for (const ext of dynamicExternalModules) {
      const existingIdx = base.findIndex((t) => t.id === ext.id);
      if (existingIdx !== -1) {
        base[existingIdx] = {
          ...base[existingIdx],
          label: ext.title || base[existingIdx].label,
          shortLabel: ext.short_label || ext.title || base[existingIdx].shortLabel,
          group: ext.group_name || base[existingIdx].group,
        };
      } else {
        base.push({
          id: ext.id,
          label: ext.title,
          shortLabel: ext.short_label || ext.title,
          group: ext.group_name || 'กลุ่มงานบริหารทรัพยากร',
          icon: Globe,
        });
      }
    }
    return base;
  }, [dynamicExternalModules]);

  const visibleTabs = combinedTabs.filter((tab) => allowedTabs.includes(tab.id));
  const groups = Array.from(new Set(visibleTabs.map((t) => t.group)));

  const handleSelectTab = (tabId: TabType) => {
    setActiveTab(tabId);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden print:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`print:hidden bg-white border-r border-slate-200 flex flex-col shrink-0 transition-all duration-200 ease-in-out
          fixed lg:static top-0 left-0 h-dvh lg:h-full z-50 lg:z-20
          ${isMobileOpen ? 'translate-x-0 w-72 shadow-2xl' : '-translate-x-full lg:translate-x-0'}
          ${isCollapsed ? 'lg:w-[76px]' : 'lg:w-68'}
        `}
      >
        {/* Sidebar Top Bar */}
        <div className="flex items-center justify-between px-3.5 py-3 border-b border-slate-100 bg-slate-50/70">
          {!isCollapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
              <span className="text-sm font-bold tracking-wide text-slate-700 truncate">
                {(() => {
                  const tr = translateUiTerm('เมนูระบบบริหารงานวิทยาลัย', appLanguage);
                  return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
                })()}
              </span>
            </div>
          )}

          <div className="flex items-center gap-1 ml-auto">
            {/* Desktop Collapse/Expand Button */}
            <button
              type="button"
              onClick={onToggleCollapse}
              title={isCollapsed ? 'ขยายแถบเมนูด้านซ้าย' : 'ย่อแถบเมนูด้านซ้าย'}
              className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            {/* Mobile Close Button */}
            <button
              type="button"
              onClick={onCloseMobile}
              title="ปิดแถบเมนู"
              className="lg:hidden flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Vertical Menu List */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {groups.map((groupName) => {
            const groupItems = visibleTabs.filter((t) => t.group === groupName);
            return (
              <div key={groupName} className="space-y-1">
                {!isCollapsed && (
                  <div className="px-2.5 py-1 text-sm font-bold text-slate-700 tracking-wide">
                    {(() => {
                      const tr = translateUiTerm(groupName, appLanguage);
                      return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
                    })()}
                  </div>
                )}
                {groupItems.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  const isEduSmart = tab.id === 'trct_edusmart';
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectTab(tab.id)}
                      title={isCollapsed ? tab.label : undefined}
                      className={`w-full flex items-center ${
                        isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                      } rounded-xl text-[13px] font-normal transition-all cursor-pointer group ${
                        isActive
                          ? isEduSmart
                            ? 'bg-gradient-to-r from-[#8B1E1E] to-[#0F2C59] text-white shadow-sm shadow-[#8B1E1E]/25'
                            : 'bg-emerald-700 text-white shadow-sm shadow-emerald-900/15'
                          : isEduSmart
                          ? 'text-[#0F2C59] bg-[#8B1E1E]/5 hover:bg-[#8B1E1E]/15 hover:text-[#8B1E1E] border border-[#8B1E1E]/20'
                          : 'text-slate-700 hover:bg-emerald-50/80 hover:text-emerald-800'
                      }`}
                    >
                      <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3 min-w-0'}`}>
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-105 ${
                            isActive
                              ? 'text-amber-300'
                              : isEduSmart
                              ? 'text-[#8B1E1E]'
                              : tab.id === 'gps_tracking'
                              ? 'text-rose-500'
                              : tab.id === 'org_chart'
                              ? 'text-blue-600'
                              : 'text-slate-400 group-hover:text-emerald-700'
                          }`}
                        />
                        {!isCollapsed && (
                          <span className="truncate text-left leading-snug">
                            {(() => {
                              const tr = translateUiTerm(tab.shortLabel, appLanguage);
                              return tr.isDictionaryHit ? <NoTranslate>{tr.text}</NoTranslate> : tr.text;
                            })()}
                          </span>
                        )}
                      </div>
                      {!isCollapsed && isActive && (
                        <ChevronRight className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        {!isCollapsed && (
          <div className="p-3 border-t border-slate-100 bg-slate-50/60 text-[11px] text-slate-500 flex items-center justify-between">
            <span className="font-semibold text-slate-600">TRCT E-Management</span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[10px]">
              RBAC Active
            </span>
          </div>
        )}
      </aside>
    </>
  );
};
