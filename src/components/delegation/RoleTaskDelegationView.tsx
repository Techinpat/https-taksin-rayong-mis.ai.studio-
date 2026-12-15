/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * เมนูย่อย: มอบหมายงานและจัดการสิทธิ์ผู้ใช้ (Role & Task Delegation System)
 * สำหรับ แอดมินหลัก (Super Admin), แอดมินรอง (Deputy Admin), บุคลากรงานบุคคล และ แอดมินประจำกลุ่มงาน (Group Admin)
 * รองรับ:
 * 1. กฎการแสดงผลเมนูด้านข้างแบบเข้มงวด (Strict Menu Visibility):
 *    ซ่อนเมนู TRCT EduSmart, ติดตามพิกัด GPS & SOS, ทะเบียนนักเรียน ศธ.02 และ เชื่อมต่อระบบ ศธ.02 (STD02 Sync)
 *    จากผู้ใช้ทั่วไปจนกว่าจะได้รับมอบหมาย (แสดงค่าเริ่มต้นเฉพาะ Super Admin และ Deputy Admin)
 * 2. ติ๊กเลือก "กลุ่มงานที่สังกัด" และ "โมดูลงานที่ได้รับมอบหมาย" ได้หลายรายการพร้อมกัน (Multi-Select)
 *    เพื่อรองรับกรณี 1 คนทำงานควบหลายฝ่าย
 * 3. แต่งตั้งเป็น "แอดมินประจำกลุ่มงาน (Group Admin)" เพื่อให้สามารถเข้าไปกดมอบหมายเมนูงานเฉพาะในกลุ่มงานของตนเองให้ผู้อื่นต่อได้
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  Building2,
  Layers,
  UserCog,
  Lock,
  Unlock,
  X,
  Crown,
  Briefcase,
  BookOpenCheck,
  Radar,
  GraduationCap,
  RefreshCw,
  BookOpen,
  PackageCheck,
  Mail,
  MessageSquare,
  Megaphone,
  Server,
  FileDown,
  QrCode
} from 'lucide-react';
import { Department, SystemModule, User } from '../../types/schema.ts';
import { EnrichedAuthUser } from '../AuthLoginView.tsx';
import { DEFAULT_PERSONNEL_DIRECTORY_STATE } from '../directory/ExecutivePersonnelDirectoryView.tsx';
import { canUserUploadAvatarForAnyone } from '../../utils/avatarUpload.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../../constants/brandingAssets.ts';

export interface UserDelegationProfile {
  person_key: string;
  user_id?: string | null;
  username?: string | null;
  full_name: string;
  position_title: string;
  assigned_department_ids: string[]; // Multi-select กลุ่มงานที่สังกัด (รองรับ 1 คนทำงานควบหลายฝ่าย)
  assigned_sidebar_tabs: string[]; // Multi-select เมนูด้านข้างที่ได้รับมอบหมาย
  assigned_module_codes: string[]; // Multi-select โมดูลงานย่อยที่ได้รับมอบหมาย
  is_group_admin: boolean; // แอดมินประจำกลุ่มงาน (Group Admin)
  group_admin_department_ids: string[]; // กลุ่มงานที่ได้รับสิทธิ์เป็น Group Admin
  updated_by?: string;
  updated_at?: string;
}

export interface UnifiedPersonnelRow {
  person_key: string;
  user_id?: string;
  username?: string;
  email?: string;
  full_name: string;
  position_title: string;
  base_role_code: string;
  base_role_label: string;
  default_department_ids: string[];
  unit_label: string;
}

export const FIVE_CORE_DEPARTMENTS: {
  id: string;
  code: string;
  name_th: string;
  short_name: string;
  head_name: string;
  color: string;
}[] = [
  {
    id: 'dept-resource',
    code: 'DEPT-RESC',
    name_th: '1. กลุ่มงานบริหารทรัพยากร',
    short_name: 'บริหารทรัพยากร (งานบุคคล/สารบรรณ/พัสดุ)',
    head_name: 'นางธนพร สิงห์เสนา',
    color: '#0F2C59'
  },
  {
    id: 'dept-plan',
    code: 'DEPT-PLAN',
    name_th: '2. กลุ่มงานแผนงานและงบประมาณ',
    short_name: 'แผนงานและงบประมาณ (แผน/ศูนย์ข้อมูล)',
    head_name: 'นายเตชินทร์พัฒน์ แสงประจักร',
    color: '#1E3A8A'
  },
  {
    id: 'dept-acad',
    code: 'DEPT-ACAD',
    name_th: '3. กลุ่มงานวิชาการ',
    short_name: 'วิชาการ (หลักสูตร/ทะเบียน/วัดผล/ห้องสมุด)',
    head_name: 'นางสาวศิริวดี ภูมี',
    color: '#8B1E1E'
  },
  {
    id: 'dept-student',
    code: 'DEPT-STD',
    name_th: '4. กลุ่มงานพัฒนานักเรียน นักศึกษา',
    short_name: 'พัฒนานักเรียน นักศึกษา (ปกครอง/แนะแนว)',
    head_name: 'นางสาวกัญญลักษณ์ ขอบอรัญเลิศสิน',
    color: '#065F46'
  },
  {
    id: 'dept-strategy',
    code: 'DEPT-STRAT',
    name_th: '5. กลุ่มงานกลยุทธ์และความร่วมมือ',
    short_name: 'กลยุทธ์และความร่วมมือ (MOU/ทวิภาคี)',
    head_name: 'นางสาวภัคธินันท์ ฉัตรสิริสันต์',
    color: '#7C2D12'
  }
];

export interface DelegatableSidebarMenu {
  tab_id: string;
  label: string;
  description: string;
  dept_id: string;
  dept_name: string;
  is_strict_restricted: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

export const DELEGATABLE_SIDEBAR_MENUS: DelegatableSidebarMenu[] = [
  {
    tab_id: 'trct_edusmart',
    label: 'TRCT EduSmart (ควบคุมการเรียนการสอน)',
    description: 'บอร์ดติดตามการสอนสด 10 สาขา • แผนการสอน 3 ตอน • เช็คอิน GPS • Face Liveness',
    dept_id: 'dept-acad',
    dept_name: 'กลุ่มงานวิชาการ',
    is_strict_restricted: true,
    icon: BookOpenCheck
  },
  {
    tab_id: 'gps_tracking',
    label: 'ติดตามพิกัด GPS & SOS',
    description: 'ศูนย์ควบคุมพิกัดสดยานพาหนะ ครู และนักเรียน พร้อมระบบแจ้งเหตุฉุกเฉิน SOS',
    dept_id: 'dept-resource',
    dept_name: 'กลุ่มงานบริหารทรัพยากร / พัฒนานักเรียนฯ',
    is_strict_restricted: true,
    icon: Radar
  },
  {
    tab_id: 'student_registry',
    label: 'ทะเบียนนักเรียน ศธ.02',
    description: 'ฐานข้อมูลทะเบียนประวัตินักเรียน ปวช./ปวส. 418 คน 10 สาขาวิชา',
    dept_id: 'dept-acad',
    dept_name: 'กลุ่มงานวิชาการ',
    is_strict_restricted: true,
    icon: GraduationCap
  },
  {
    tab_id: 'std02_sync',
    label: 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync)',
    description: 'ดึงข้อมูล (Pull) • ส่งข้อมูล (Push) • Smart Validator 13 หลัก & นำเข้า/ส่งออก CSV',
    dept_id: 'dept-acad',
    dept_name: 'กลุ่มงานวิชาการ',
    is_strict_restricted: true,
    icon: RefreshCw
  },
  {
    tab_id: 'multi_email_hub',
    label: 'ระบบ E-Office & ศูนย์รวมอีเมล (Multi-Email Hub)',
    description: 'ศูนย์รวมกล่องจดหมายหลายบัญชีอีเมลราชการ พร้อมถังขยะสำรองและระบบเรียกคืนประวัติ',
    dept_id: 'dept-resource',
    dept_name: 'กลุ่มงานบริหารทรัพยากร / สารบรรณกลาง',
    is_strict_restricted: true,
    icon: Mail
  },
  {
    tab_id: 'line_archive_complaints',
    label: 'คลังประวัติการสนทนาและข้อร้องเรียน LINE (LINE Archive & Complaints)',
    description: 'จัดเก็บประวัติแชท/รูปภาพกลุ่มไลน์สำคัญ และระบบจัดการเรื่องร้องเรียนผู้ปกครองผ่าน LINE OA',
    dept_id: 'dept-resource',
    dept_name: 'กลุ่มงานสื่อสารองค์กร / บริหารทั่วไป',
    is_strict_restricted: true,
    icon: MessageSquare
  },
  {
    tab_id: 'inventory_online_report',
    label: 'ระบบควบคุมและรายงานพัสดุออนไลน์',
    description: 'เว็บแอปพลิเคชันควบคุมและรายงานพัสดุออนไลน์ (v5.5.0 - กลุ่มงานบริหารทรัพยากร) พิมพ์ใบเบิก A4 & ส่งออกรายงาน Google Sheets',
    dept_id: 'dept-resource',
    dept_name: 'กลุ่มงานบริหารทรัพยากร',
    is_strict_restricted: false,
    icon: PackageCheck
  },
  {
    tab_id: 'smart_library',
    label: 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)',
    description: 'มาตรฐาน SLiMS (OPAC, ยืม-คืน, ลงรายการบรรณานุกรม/บาร์โค้ด, สมาชิก, วารสาร/สต็อก)',
    dept_id: 'dept-acad',
    dept_name: 'กลุ่มงานวิชาการ',
    is_strict_restricted: false,
    icon: BookOpen
  },
  {
    tab_id: 'pr_oit_center',
    label: 'ประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (OIT)',
    description: 'ลงข่าวประชาสัมพันธ์ ปักหมุดหน้าแรก อัปโหลดประกาศ PDF และเผยแพร่ข้อมูล OIT มาตรา 7/9',
    dept_id: 'dept-strategy',
    dept_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ / ประชาสัมพันธ์',
    is_strict_restricted: false,
    icon: Megaphone
  },
  {
    tab_id: 'it_mis_center',
    label: 'ศูนย์เทคโนโลยีสารสนเทศ (IT & MIS Center)',
    description: 'ตรวจสอบสถานะเซิร์ฟเวอร์ รับแจ้งซ่อม/คำขอไอที และจัดการทะเบียนระบบสารสนเทศภายใน',
    dept_id: 'dept-plan',
    dept_name: 'กลุ่มงานแผนงานและงบประมาณ / ศูนย์ไอที',
    is_strict_restricted: false,
    icon: Server
  },
  {
    tab_id: 'server_capacity_calculator',
    label: 'ประมาณการสเปค Server และทรัพยากร',
    description: 'คำนวณและวางแผนทรัพยากรระบบเครือข่ายและเครื่องแม่ข่ายวิทยาลัยฯ',
    dept_id: 'dept-plan',
    dept_name: 'ศูนย์เทคโนโลยีสารสนเทศ',
    is_strict_restricted: false,
    icon: Server
  },
  {
    tab_id: 'line_oa_channels',
    label: 'ช่องทางติดต่อ LINE OA แยกตามกลุ่มงาน',
    description: 'อัปเดตลิงก์เชิญ QR Code และข้อมูลเจ้าหน้าที่ประจำช่องทาง LINE OA',
    dept_id: 'dept-resource',
    dept_name: 'งานประชาสัมพันธ์และสื่อสารองค์กร',
    is_strict_restricted: false,
    icon: QrCode
  },
  {
    tab_id: 'document_form_center',
    label: 'ศูนย์ดาวน์โหลดและแก้ไขแบบฟอร์มเอกสาร',
    description: 'เพิ่ม แก้ไข อัปเดตไฟล์เวอร์ชันใหม่ และจัดการคลังแบบฟอร์มราชการกลาง',
    dept_id: 'dept-resource',
    dept_name: 'กลุ่มงานบริหารทรัพยากร / ส่วนกลาง',
    is_strict_restricted: false,
    icon: FileDown
  },
  {
    tab_id: 'operations',
    label: 'ระบบงานกลุ่มงาน (Operations Console)',
    description: 'ระบบปฏิบัติการภายใน 5 กลุ่มงานหลัก และระบบออกคำสั่งราชการ .docx',
    dept_id: 'ALL',
    dept_name: 'ทุกกลุ่มงาน',
    is_strict_restricted: false,
    icon: Layers
  },
  {
    tab_id: 'workflow',
    label: 'สายอนุมัติเอกสาร (Approval Workflow)',
    description: 'ระบบพิจารณาและอนุมัติเอกสารตามลำดับขั้นของกลุ่มงาน',
    dept_id: 'ALL',
    dept_name: 'ทุกกลุ่มงาน',
    is_strict_restricted: false,
    icon: ShieldCheck
  },
  {
    tab_id: 'departments',
    label: 'โครงสร้าง 5 กลุ่มงาน (Department Modules)',
    description: 'บริหารจัดการและโอนย้ายโมดูลงานระหว่าง 5 กลุ่มงาน',
    dept_id: 'dept-plan',
    dept_name: 'กลุ่มงานแผนงานและงบประมาณ',
    is_strict_restricted: false,
    icon: Building2
  }
];

export const BUILTIN_DEPARTMENT_MODULES: {
  code: string;
  name_th: string;
  dept_id: string;
  linked_tab_id?: string;
}[] = [
  // 1. กลุ่มงานบริหารทรัพยากร (dept-resource)
  { code: 'MOD-RESC-01', name_th: 'งานบุคลากรและทะเบียนประวัติ (HRIS)', dept_id: 'dept-resource' },
  { code: 'MOD-RESC-02', name_th: 'งานสารบรรณอิเล็กทรอนิกส์และคำสั่งวิทยาลัยฯ (e-Saraban)', dept_id: 'dept-resource' },
  { code: 'MOD-RESC-03', name_th: 'งานพัสดุและสินทรัพย์ถาวร (Procurement & Assets)', dept_id: 'dept-resource' },
  { code: 'MOD-RESC-04', name_th: 'งานอาคารสถานที่ ยานพาหนะ และความปลอดภัย', dept_id: 'dept-resource' },
  { code: 'MOD-RESC-05', name_th: 'งานการเงินและบัญชีสถานศึกษา', dept_id: 'dept-resource' },
  { code: 'MOD-RESC-07', name_th: 'ระบบติดตามพิกัดและดูแลความปลอดภัย (GPS Tracking & SOS)', dept_id: 'dept-resource', linked_tab_id: 'gps_tracking' },
  { code: 'MOD-RESC-09', name_th: 'ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0 - กลุ่มงานบริหารทรัพยากร)', dept_id: 'dept-resource', linked_tab_id: 'inventory_online_report' },

  // 2. กลุ่มงานแผนงานและงบประมาณ (dept-plan)
  { code: 'MOD-PLAN-01', name_th: 'งานวางแผนและงบประมาณ (Project & Action Plan)', dept_id: 'dept-plan' },
  { code: 'MOD-PLAN-02', name_th: 'งานคุมงบผูกพันและควบคุมภายใน (Encumbrance & LPA)', dept_id: 'dept-plan' },
  { code: 'MOD-PLAN-03', name_th: 'งานศูนย์ข้อมูลสารสนเทศและคอมพิวเตอร์ (MIS & Data Center)', dept_id: 'dept-plan' },

  // 3. กลุ่มงานวิชาการ (dept-acad)
  { code: 'MOD-ACAD-01', name_th: 'งานพัฒนาหลักสูตรฐานสมรรถนะ 10 สาขาวิชา & ตารางสอน', dept_id: 'dept-acad' },
  { code: 'MOD-ACAD-02', name_th: 'งานวัดผลและประเมินผล e-Grading', dept_id: 'dept-acad' },
  { code: 'MOD-ACAD-03', name_th: 'งานทะเบียนนักเรียน นักศึกษา ศธ.02', dept_id: 'dept-acad', linked_tab_id: 'student_registry' },
  { code: 'MOD-ACAD-04', name_th: 'งานประกันคุณภาพและมาตรฐานการศึกษา (SAR)', dept_id: 'dept-acad' },
  { code: 'MOD-ACAD-05', name_th: 'งานอาชีวศึกษาทวิภาคีและฝึกงาน', dept_id: 'dept-acad' },
  { code: 'MOD-ACAD-06', name_th: 'งานวิทยบริการและห้องสมุดอัจฉริยะ (TRCT Smart Library - SLiMS)', dept_id: 'dept-acad', linked_tab_id: 'smart_library' },
  { code: 'MOD-ACAD-08', name_th: 'ระบบเชื่อมต่อและซิงค์ข้อมูล ศธ.02 (STD02 Sync)', dept_id: 'dept-acad', linked_tab_id: 'std02_sync' },
  { code: 'MOD-ACAD-09', name_th: 'ระบบควบคุมการเรียนการสอนเรียลไทม์ (TRCT EduSmart)', dept_id: 'dept-acad', linked_tab_id: 'trct_edusmart' },

  // 4. กลุ่มงานพัฒนานักเรียน นักศึกษา (dept-student)
  { code: 'MOD-STD-01', name_th: 'งานกิจกรรมนักเรียนนักศึกษาและเช็กชื่อหน้าเสาธง', dept_id: 'dept-student' },
  { code: 'MOD-STD-02', name_th: 'งานปกครองและระเบียบวินัยผู้เรียน', dept_id: 'dept-student' },
  { code: 'MOD-STD-03', name_th: 'งานสวัสดิการพยาบาลและกองทุน กยศ.', dept_id: 'dept-student' },
  { code: 'MOD-STD-04', name_th: 'งานครูที่ปรึกษา แนะแนวอาชีพ และเยี่ยมบ้าน', dept_id: 'dept-student' },

  // 5. กลุ่มงานกลยุทธ์และความร่วมมือ (dept-strategy)
  { code: 'MOD-STRAT-01', name_th: 'งานความร่วมมือภาครัฐ-เอกชน (MOU เขตพัฒนาพิเศษ EEC)', dept_id: 'dept-strategy' },
  { code: 'MOD-STRAT-02', name_th: 'งานศูนย์ทดสอบมาตรฐานฝีมือแรงงานแห่งชาติ', dept_id: 'dept-strategy' },
  { code: 'MOD-STRAT-03', name_th: 'งานศูนย์บ่มเพาะผู้ประกอบการอาชีวศึกษา (Incubator)', dept_id: 'dept-strategy' },
  { code: 'MOD-STRAT-04', name_th: 'งานวิจัยพัฒนานวัตกรรมและสิ่งประดิษฐ์คนรุ่นใหม่', dept_id: 'dept-strategy' },
  { code: 'MOD-STRAT-PR', name_th: 'งานประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (PR & OIT)', dept_id: 'dept-strategy', linked_tab_id: 'pr_oit_center' }
];

export function resolveDelegationForUser(
  user: (Pick<User, 'id' | 'username' | 'full_name'>) | null | undefined,
  delegationsMap: Record<string, UserDelegationProfile>
): UserDelegationProfile | null {
  if (!user || !delegationsMap) return null;
  return (
    delegationsMap[user.id] ||
    (user.username ? delegationsMap[user.username] : undefined) ||
    (user.full_name ? delegationsMap[user.full_name] : undefined) ||
    null
  );
}

export interface RoleTaskDelegationViewProps {
  currentUser: EnrichedAuthUser;
  users: User[];
  departments: Department[];
  modules: SystemModule[];
  delegationsMap: Record<string, UserDelegationProfile>;
  onDelegationsUpdated: (nextMap: Record<string, UserDelegationProfile>) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const RoleTaskDelegationView: React.FC<RoleTaskDelegationViewProps> = ({
  currentUser,
  users,
  delegationsMap,
  onDelegationsUpdated,
  onShowToast
}) => {
  const [localDelegations, setLocalDelegations] =
    useState<Record<string, UserDelegationProfile>>(delegationsMap);
  const [fetchedUsers, setFetchedUsers] = useState<User[]>(users);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterMode, setFilterMode] = useState<
    'ALL' | 'GROUP_ADMIN' | 'MULTI_DEPT' | 'STRICT_MENUS_ASSIGNED'
  >('ALL');
  const [editingRow, setEditingRow] = useState<UnifiedPersonnelRow | null>(null);
  const [modalDraft, setModalDraft] = useState<UserDelegationProfile | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    setLocalDelegations(delegationsMap);
  }, [delegationsMap]);

  const fetchDelegationState = useCallback(async () => {
    try {
      const res = await fetch('/api/role-delegations/state');
      const json = await res.json();
      if (json.success) {
        if (json.data) {
          setLocalDelegations(json.data);
          onDelegationsUpdated(json.data);
        }
        if (Array.isArray(json.users) && json.users.length > 0) {
          setFetchedUsers(json.users);
        }
      }
    } catch (err) {
      console.warn('Failed to load role delegations state:', err);
    }
  }, [onDelegationsUpdated]);

  useEffect(() => {
    fetchDelegationState();
  }, [fetchDelegationState]);

  // Determine current caller's authority level
  const callerDelegation = useMemo(
    () => resolveDelegationForUser(currentUser, localDelegations),
    [currentUser, localDelegations]
  );

  const isSuperOrDeputyOrHr = useMemo(() => {
    if (
      currentUser.role_code === 'SUPER_ADMIN' ||
      currentUser.role_code === 'DEPUTY_ADMIN'
    ) {
      return true;
    }
    const isHrDeptOrTitle =
      currentUser.department_id === 'dept-resource' ||
      /บุคลากร|บุคคล|ทรัพยากร|hr/i.test(currentUser.position_title || '') ||
      /hr/i.test(currentUser.username || '');
    return isHrDeptOrTitle && canUserUploadAvatarForAnyone(currentUser);
  }, [currentUser]);

  const callerManagedDepartmentIds = useMemo<string[]>(() => {
    if (isSuperOrDeputyOrHr) {
      return FIVE_CORE_DEPARTMENTS.map((d) => d.id);
    }
    const set = new Set<string>();
    if (currentUser.department_id) set.add(currentUser.department_id);
    if (callerDelegation?.group_admin_department_ids) {
      callerDelegation.group_admin_department_ids.forEach((d) => set.add(d));
    }
    if (callerDelegation?.assigned_department_ids) {
      callerDelegation.assigned_department_ids.forEach((d) => set.add(d));
    }
    return Array.from(set);
  }, [isSuperOrDeputyOrHr, currentUser.department_id, callerDelegation]);

  // Build unified personnel list (combining database users + 5 Support Depts + 8 Academic Units)
  const allPersonnelRows = useMemo<UnifiedPersonnelRow[]>(() => {
    const byName = new Map<string, UnifiedPersonnelRow>();
    const activeUsers = (fetchedUsers.length > 0 ? fetchedUsers : users).filter(
      (u) => u.role_code !== 'STUDENT' && u.role_code !== 'PARENT'
    );

    for (const u of activeUsers) {
      const cleanName = u.full_name.trim();
      byName.set(cleanName, {
        person_key: u.id,
        user_id: u.id,
        username: u.username,
        email: u.email,
        full_name: cleanName,
        position_title: u.position_title || 'บุคลากรวิทยาลัยฯ',
        base_role_code: u.role_code,
        base_role_label:
          u.role_code === 'SUPER_ADMIN'
            ? 'แอดมินหลัก (Super Admin)'
            : u.role_code === 'DEPUTY_ADMIN'
            ? 'แอดมินรอง (Deputy Admin)'
            : u.role_code === 'DEPARTMENT_ADMIN'
            ? 'แอดมินประจำกลุ่มงาน (Group Admin)'
            : u.role_code === 'MODULE_LEAD'
            ? 'หัวหน้างานประจำโมดูล (Module Lead)'
            : 'บุคลากร / ครูผู้สอน',
        default_department_ids: u.department_id ? [u.department_id] : ['dept-acad'],
        unit_label: u.position_title || 'บุคลากรวิทยาลัยฯ'
      });
    }

    // Map support department IDs from directory
    const mapSupportUnitToDeptId = (unitId: string): string => {
      if (unitId === 'sup-dept-1') return 'dept-resource';
      if (unitId === 'sup-dept-2') return 'dept-plan';
      if (unitId === 'sup-dept-3') return 'dept-acad';
      if (unitId === 'sup-dept-4') return 'dept-student';
      if (unitId === 'sup-dept-5') return 'dept-strategy';
      return 'dept-acad';
    };

    for (const dept of DEFAULT_PERSONNEL_DIRECTORY_STATE.support_departments) {
      const deptId = mapSupportUnitToDeptId(dept.id);
      const people = [
        { person: dept.head, isHead: true },
        ...dept.members.map((m) => ({ person: m, isHead: false }))
      ];
      for (const { person, isHead } of people) {
        const cleanName = person.full_name.trim();
        const existing = byName.get(cleanName);
        if (existing) {
          if (!existing.default_department_ids.includes(deptId)) {
            existing.default_department_ids.push(deptId);
          }
        } else {
          byName.set(cleanName, {
            person_key: person.id,
            full_name: cleanName,
            position_title: person.position_title,
            base_role_code: isHead ? 'DEPARTMENT_ADMIN' : 'STAFF',
            base_role_label: isHead
              ? 'หัวหน้ากลุ่มงาน / แอดมินกลุ่มงาน'
              : 'บุคลากรสายสนับสนุน',
            default_department_ids: [deptId],
            unit_label: dept.name_th
          });
        }
      }
    }

    for (const acad of DEFAULT_PERSONNEL_DIRECTORY_STATE.academic_units) {
      const people = [
        { person: acad.head, isHead: true },
        ...acad.members.map((m) => ({ person: m, isHead: false }))
      ];
      for (const { person, isHead } of people) {
        const cleanName = person.full_name.trim();
        const existing = byName.get(cleanName);
        if (existing) {
          if (!existing.default_department_ids.includes('dept-acad')) {
            existing.default_department_ids.push('dept-acad');
          }
        } else {
          byName.set(cleanName, {
            person_key: person.id,
            full_name: cleanName,
            position_title: person.position_title,
            base_role_code: isHead ? 'MODULE_LEAD' : 'TEACHER',
            base_role_label: isHead ? 'หัวหน้าสาขาวิชา / หัวหน้าหมวด' : 'ครูผู้สอนสายวิชาการ',
            default_department_ids: ['dept-acad'],
            unit_label: acad.name_th
          });
        }
      }
    }

    return Array.from(byName.values());
  }, [fetchedUsers, users]);

  const getEffectiveProfileForRow = useCallback(
    (row: UnifiedPersonnelRow): UserDelegationProfile => {
      const saved =
        localDelegations[row.person_key] ||
        (row.user_id ? localDelegations[row.user_id] : undefined) ||
        localDelegations[row.full_name];

      const isSuperOrDeputy =
        row.base_role_code === 'SUPER_ADMIN' || row.base_role_code === 'DEPUTY_ADMIN';
      const isDefaultGroupAdmin = row.base_role_code === 'DEPARTMENT_ADMIN';
      const isInResourceDept = row.default_department_ids.includes('dept-resource');

      if (saved) {
        const effectiveDepts =
          saved.assigned_department_ids?.length > 0
            ? saved.assigned_department_ids
            : row.default_department_ids;
        const effectiveTabs = Array.isArray(saved.assigned_sidebar_tabs)
          ? [...saved.assigned_sidebar_tabs]
          : [];
        if (
          (isSuperOrDeputy || effectiveDepts.includes('dept-resource')) &&
          !effectiveTabs.includes('inventory_online_report')
        ) {
          effectiveTabs.push('inventory_online_report');
        }
        return {
          ...saved,
          person_key: row.person_key,
          user_id: row.user_id || saved.user_id,
          username: row.username || saved.username,
          full_name: row.full_name,
          position_title: row.position_title,
          assigned_department_ids: effectiveDepts,
          assigned_sidebar_tabs: effectiveTabs
        };
      }

      return {
        person_key: row.person_key,
        user_id: row.user_id || null,
        username: row.username || null,
        full_name: row.full_name,
        position_title: row.position_title,
        assigned_department_ids: row.default_department_ids,
        assigned_sidebar_tabs: isSuperOrDeputy
          ? [
              'trct_edusmart',
              'gps_tracking',
              'student_registry',
              'std02_sync',
              'inventory_online_report',
              'smart_library',
              'operations',
              'workflow',
              'departments'
            ]
          : isInResourceDept
          ? ['inventory_online_report', 'smart_library', 'operations']
          : ['smart_library', 'operations'],
        assigned_module_codes: [],
        is_group_admin: isDefaultGroupAdmin,
        group_admin_department_ids: isDefaultGroupAdmin ? row.default_department_ids : []
      };
    },
    [localDelegations]
  );

  // Filtered personnel rows
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPersonnelRows.filter((row) => {
      const prof = getEffectiveProfileForRow(row);
      if (filterMode === 'GROUP_ADMIN' && !prof.is_group_admin) return false;
      if (filterMode === 'MULTI_DEPT' && prof.assigned_department_ids.length < 2) return false;
      if (
        filterMode === 'STRICT_MENUS_ASSIGNED' &&
        !['trct_edusmart', 'gps_tracking', 'student_registry', 'std02_sync'].some((t) =>
          prof.assigned_sidebar_tabs.includes(t)
        )
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.full_name.toLowerCase().includes(q) ||
        (row.email || '').toLowerCase().includes(q) ||
        (row.username || '').toLowerCase().includes(q) ||
        row.position_title.toLowerCase().includes(q) ||
        row.unit_label.toLowerCase().includes(q)
      );
    });
  }, [allPersonnelRows, searchQuery, filterMode, getEffectiveProfileForRow]);

  const handleOpenDelegationModal = (row: UnifiedPersonnelRow) => {
    const currentProf = getEffectiveProfileForRow(row);
    setEditingRow(row);
    setModalDraft(structuredClone(currentProf));
  };

  const handleToggleDepartmentInDraft = (deptId: string) => {
    if (!modalDraft) return;
    setModalDraft((prev) => {
      if (!prev) return null;
      const exists = prev.assigned_department_ids.includes(deptId);
      const nextDepts = exists
        ? prev.assigned_department_ids.filter((d) => d !== deptId)
        : [...prev.assigned_department_ids, deptId];
      return {
        ...prev,
        assigned_department_ids: nextDepts
      };
    });
  };

  const handleToggleGroupAdminDeptInDraft = (deptId: string) => {
    if (!modalDraft) return;
    setModalDraft((prev) => {
      if (!prev) return null;
      const exists = prev.group_admin_department_ids.includes(deptId);
      const nextAdminDepts = exists
        ? prev.group_admin_department_ids.filter((d) => d !== deptId)
        : [...prev.group_admin_department_ids, deptId];
      const nextAssignedDepts = prev.assigned_department_ids.includes(deptId)
        ? prev.assigned_department_ids
        : [...prev.assigned_department_ids, deptId];
      return {
        ...prev,
        assigned_department_ids: nextAssignedDepts,
        group_admin_department_ids: nextAdminDepts
      };
    });
  };

  const handleToggleSidebarTabInDraft = (tabId: string) => {
    if (!modalDraft) return;
    setModalDraft((prev) => {
      if (!prev) return null;
      const exists = prev.assigned_sidebar_tabs.includes(tabId);
      const nextTabs = exists
        ? prev.assigned_sidebar_tabs.filter((t) => t !== tabId)
        : [...prev.assigned_sidebar_tabs, tabId];
      return {
        ...prev,
        assigned_sidebar_tabs: nextTabs
      };
    });
  };

  const handleToggleModuleCodeInDraft = (code: string, linkedTabId?: string) => {
    if (!modalDraft) return;
    setModalDraft((prev) => {
      if (!prev) return null;
      const exists = prev.assigned_module_codes.includes(code);
      const nextCodes = exists
        ? prev.assigned_module_codes.filter((c) => c !== code)
        : [...prev.assigned_module_codes, code];
      let nextTabs = [...prev.assigned_sidebar_tabs];
      if (!exists && linkedTabId && !nextTabs.includes(linkedTabId)) {
        nextTabs.push(linkedTabId);
      }
      return {
        ...prev,
        assigned_module_codes: nextCodes,
        assigned_sidebar_tabs: nextTabs
      };
    });
  };

  const handleSaveDelegationModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalDraft) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/role-delegations/user', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delegation: modalDraft })
      });
      const json = await res.json();
      if (json.success) {
        const nextMap = json.data || {
          ...localDelegations,
          [modalDraft.person_key]: modalDraft,
          [modalDraft.full_name]: modalDraft
        };
        setLocalDelegations(nextMap);
        onDelegationsUpdated(nextMap);
        setEditingRow(null);
        setModalDraft(null);
        onShowToast(
          json.message ||
            `บันทึกสิทธิ์และการมอบหมายงานของ "${modalDraft.full_name}" เรียบร้อยแล้ว`
        );
      } else {
        onShowToast(json.error || 'ไม่สามารถบันทึกสิทธิ์ได้', 'error');
      }
    } catch {
      const fallbackMap = {
        ...localDelegations,
        [modalDraft.person_key]: modalDraft,
        [modalDraft.full_name]: modalDraft
      };
      setLocalDelegations(fallbackMap);
      onDelegationsUpdated(fallbackMap);
      setEditingRow(null);
      setModalDraft(null);
      onShowToast(`บันทึกสิทธิ์และการมอบหมายงานของ "${modalDraft.full_name}" สำเร็จ`);
    } finally {
      setIsSaving(false);
    }
  };

  const getDeptBadgeLabel = (deptId: string) => {
    const found = FIVE_CORE_DEPARTMENTS.find((d) => d.id === deptId);
    return found ? found.name_th.replace(/^\d+\.\s*/, '') : deptId;
  };

  return (
    <div className="space-y-6 font-sans">
      {/* =====================================================================
          Top Institutional Banner: Role & Task Delegation System
         ===================================================================== */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/20 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="flex items-center -space-x-2 shrink-0">
              <img
                src={COLLEGE_LOGO_SRC}
                data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                onError={handleCollegeLogoError}
                alt="โลโก้วิทยาลัยฯ"
                className="w-13 h-13 rounded-full object-cover bg-white border-2 border-amber-300 shadow-md"
              />
              <img
                src={PAO_RAYONG_LOGO_SRC}
                data-supabase-src={SUPABASE_PAO_LOGO_URL}
                onError={handlePaoLogoError}
                alt="โลโก้ อบจ.ระยอง"
                className="w-12 h-12 rounded-full object-cover bg-white border-2 border-sky-200 shadow-md"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold tracking-wide">
                  Role & Task Delegation System • Multi-Department RBAC
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-emerald-200 border border-white/20 text-[11px] font-bold">
                  {isSuperOrDeputyOrHr
                    ? 'สิทธิ์ระดับสถาบัน (แอดมินหลัก / แอดมินรอง / งานบุคคล)'
                    : 'สิทธิ์แอดมินประจำกลุ่มงาน (Group Admin)'}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                มอบหมายงานและจัดการสิทธิ์ผู้ใช้ (Role & Task Delegation)
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                กำหนดสิทธิ์การแสดงผลเมนูด้านข้าง (Strict Menu Visibility) รองรับ 1 คนสังกัดหลายกลุ่มงาน (Multi-Select) และการแต่งตั้งแอดมินประจำกลุ่มงาน (Group Admin)
              </p>
            </div>
          </div>
        </div>

        {/* Strict Menu Visibility Rule Notice */}
        <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {DELEGATABLE_SIDEBAR_MENUS.filter((m) => m.is_strict_restricted).map((menu) => {
            const Icon = menu.icon;
            return (
              <div
                key={menu.tab_id}
                className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/15 flex items-start gap-2.5"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-[#0F2C59] flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold text-amber-300 uppercase flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>เมนูควบคุมพิเศษ (ซ่อนค่าเริ่มต้น)</span>
                  </div>
                  <div className="text-xs font-extrabold text-white truncate mt-0.5">
                    {menu.label}
                  </div>
                  <div className="text-[11px] text-slate-200">
                    แสดงเฉพาะ Super/Deputy Admin หรือผู้ที่ได้รับมอบหมาย
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          Sidebar Menu Access Permission Matrix (ตารางจัดการสิทธิ์การเข้าถึงเมนู)
         ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-sky-50 text-[#0F2C59] border border-sky-200 text-[11px] font-extrabold uppercase">
                Permission Matrix • ตารางจัดการสิทธิ์การเข้าถึงเมนูด้านข้าง
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
              ตารางจัดการสิทธิ์การเข้าถึงเมนู (Sidebar Menu Permission Matrix)
            </h2>
            <p className="text-xs text-slate-500">
              แสดงรายการเมนูด้านข้าง กฎการแสดงผลค่าเริ่มต้นตามบทบาท/กลุ่มงาน และการมอบหมายสิทธิ์เพิ่มเติมรายบุคคล
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-extrabold text-slate-600 uppercase">
                <th className="py-3 px-3.5 rounded-tl-xl">รายการเมนูด้านข้าง (Sidebar Menu)</th>
                <th className="py-3 px-3">สังกัดกลุ่มงานหลัก</th>
                <th className="py-3 px-3 text-center">แอดมินหลัก (Super Admin)</th>
                <th className="py-3 px-3 text-center">แอดมินรอง (Deputy Admin)</th>
                <th className="py-3 px-3 text-center">บุคลากรกลุ่มงานบริหารทรัพยากร</th>
                <th className="py-3 px-3 text-center">บุคลากรกลุ่มงานอื่น (ค่าเริ่มต้น)</th>
                <th className="py-3 px-3 text-center rounded-tr-xl">ผู้ที่ได้รับมอบหมายสิทธิ์เพิ่มเติม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DELEGATABLE_SIDEBAR_MENUS.map((menu) => {
                const Icon = menu.icon;
                const isInventoryOnline = menu.tab_id === 'inventory_online_report';
                const defaultForResourceStaff =
                  isInventoryOnline || (!menu.is_strict_restricted && (menu.dept_id === 'ALL' || menu.tab_id === 'smart_library'));
                const defaultForOtherStaff =
                  !isInventoryOnline && !menu.is_strict_restricted && (menu.dept_id === 'ALL' || menu.tab_id === 'smart_library');

                return (
                  <tr
                    key={menu.tab_id}
                    className={`hover:bg-slate-50/80 transition ${
                      isInventoryOnline ? 'bg-amber-50/40' : ''
                    }`}
                  >
                    <td className="py-3 px-3.5">
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isInventoryOnline
                              ? 'bg-[#0F2C59] text-amber-300'
                              : menu.is_strict_restricted
                              ? 'bg-[#8B1E1E] text-white'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <span>{menu.label}</span>
                            {isInventoryOnline && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                                v5.5.0 Embedded
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{menu.description}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-sky-50 text-[#0F2C59] border border-sky-200 font-bold text-[11px]">
                        {menu.dept_name}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>ค่าเริ่มต้น</span>
                      </span>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>ค่าเริ่มต้น</span>
                      </span>
                    </td>

                    <td className="py-3 px-3 text-center">
                      {defaultForResourceStaff ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>ค่าเริ่มต้น</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-semibold text-[11px]">
                          <Lock className="w-3 h-3" />
                          <span>ซ่อนค่าเริ่มต้น</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center">
                      {defaultForOtherStaff ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>ค่าเริ่มต้น</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-semibold text-[11px]">
                          <Lock className="w-3 h-3" />
                          <span>ซ่อนค่าเริ่มต้น</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-300 font-extrabold text-[11px]">
                        <Unlock className="w-3 h-3 text-amber-700" />
                        <span>เข้าถึงได้เมื่อได้รับมอบหมาย</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* =====================================================================
          Search & Filter Toolbar
         ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          {(
            [
              { id: 'ALL', label: `บุคลากรทั้งหมด (${allPersonnelRows.length})` },
              {
                id: 'GROUP_ADMIN',
                label: 'แอดมินประจำกลุ่มงาน (Group Admin)'
              },
              {
                id: 'MULTI_DEPT',
                label: 'ทำงานควบหลายกลุ่มงาน (Multi-Dept)'
              },
              {
                id: 'STRICT_MENUS_ASSIGNED',
                label: 'ได้รับมอบหมาย 4 เมนูควบคุมพิเศษ'
              }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                filterMode === tab.id
                  ? 'bg-[#0F2C59] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อบุคลากร, ตำแหน่ง หรือกลุ่มงาน..."
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* =====================================================================
          Personnel Delegation Table / Cards
         ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              รายชื่อบุคลากรทั้งหมดและการมอบหมายโมดูลงาน ({filteredRows.length} คน)
            </h2>
            <p className="text-xs text-slate-500">
              กดปุ่ม "แก้ไขสิทธิ์ / มอบหมายโมดูลงาน" เพื่อติ๊กเลือกกลุ่มงานที่สังกัด (หลายกลุ่มงานได้) เมนูด้านข้าง และแต่งตั้งแอดมินประจำกลุ่มงาน
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-extrabold text-slate-500 uppercase">
                <th className="py-3 px-3.5 rounded-tl-xl">ชื่อ-นามสกุล / ตำแหน่ง</th>
                <th className="py-3 px-3.5">สถานะแอดมินกลุ่มงาน</th>
                <th className="py-3 px-3.5">กลุ่มงานที่สังกัด (Multi-Select)</th>
                <th className="py-3 px-3.5">เมนูด้านข้างและโมดูลงานที่ได้รับมอบหมาย</th>
                <th className="py-3 px-3.5 text-right rounded-tr-xl">การจัดการสิทธิ์</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredRows.map((row) => {
                const prof = getEffectiveProfileForRow(row);
                const isTopAdmin =
                  row.base_role_code === 'SUPER_ADMIN' || row.base_role_code === 'DEPUTY_ADMIN';

                return (
                  <tr key={row.person_key} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-3.5">
                      <div className="font-extrabold text-slate-900 text-sm">
                        {row.full_name}
                      </div>
                      {row.email && (
                        <div className="text-[11px] font-mono font-semibold text-emerald-700">
                          {row.email}
                        </div>
                      )}
                      <div className="text-[11px] font-semibold text-slate-600">
                        {row.position_title}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{row.unit_label}</div>
                    </td>

                    <td className="py-3.5 px-3.5 whitespace-nowrap">
                      {isTopAdmin ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 font-extrabold text-[11px]">
                          <Crown className="w-3.5 h-3.5 text-rose-700" />
                          <span>{row.base_role_label}</span>
                        </span>
                      ) : prof.is_group_admin ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-[11px]">
                            <Crown className="w-3.5 h-3.5 text-amber-700" />
                            <span>แอดมินประจำกลุ่มงาน (Group Admin)</span>
                          </span>
                          <div className="text-[10px] text-amber-800 font-bold">
                            มอบหมายงานต่อให้ผู้อื่นในกลุ่มงานได้
                          </div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          {row.base_role_label}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3.5">
                      <div className="flex flex-wrap gap-1.5 max-w-xs">
                        {prof.assigned_department_ids.map((deptId) => (
                          <span
                            key={deptId}
                            className="px-2 py-0.5 rounded-md bg-sky-50 text-[#0F2C59] border border-sky-200 font-bold text-[11px]"
                          >
                            {getDeptBadgeLabel(deptId)}
                          </span>
                        ))}
                        {prof.assigned_department_ids.length > 1 && (
                          <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 font-extrabold text-[10px]">
                            ควบ {prof.assigned_department_ids.length} กลุ่มงาน
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5">
                      <div className="flex flex-wrap gap-1.5 max-w-md">
                        {isTopAdmin ? (
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold text-[11px]">
                            เข้าถึงได้ทุกเมนูและทุกโมดูลโดยอัตโนมัติ (Default Full Access)
                          </span>
                        ) : (
                          <>
                            {prof.assigned_sidebar_tabs.map((tabId) => {
                              const menuObj = DELEGATABLE_SIDEBAR_MENUS.find(
                                (m) => m.tab_id === tabId
                              );
                              if (!menuObj) return null;
                              return (
                                <span
                                  key={tabId}
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                                    menuObj.is_strict_restricted
                                      ? 'bg-[#8B1E1E] text-white'
                                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  }`}
                                >
                                  <Unlock className="w-3 h-3 shrink-0" />
                                  <span>{menuObj.label}</span>
                                </span>
                              );
                            })}
                            {prof.assigned_module_codes.map((modCode) => (
                              <span
                                key={modCode}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono font-bold text-[10px]"
                              >
                                {modCode}
                              </span>
                            ))}
                            {prof.assigned_sidebar_tabs.length === 0 &&
                              prof.assigned_module_codes.length === 0 && (
                                <span className="text-[11px] text-slate-400">
                                  เฉพาะเมนูพื้นฐาน (ซ่อนเมนูควบคุมพิเศษ)
                                </span>
                              )}
                          </>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenDelegationModal(row)}
                        className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                      >
                        <UserCog className="w-3.5 h-3.5 text-amber-300" />
                        <span>แก้ไขสิทธิ์ / มอบหมายโมดูลงาน</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* =====================================================================
          Modal: แก้ไขสิทธิ์ / มอบหมายโมดูลงาน (Multi-Select Departments, Modules & Group Admin)
         ===================================================================== */}
      {editingRow && modalDraft && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveDelegationModal}
            className="bg-white border border-slate-200 rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-bold text-[#8B1E1E] uppercase">
                  Multi-Department & Module Delegation
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  แก้ไขสิทธิ์ / มอบหมายโมดูลงาน: {editingRow.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  ตำแหน่ง: {editingRow.position_title} ({editingRow.unit_label})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingRow(null);
                  setModalDraft(null);
                }}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. Multi-Select กลุ่มงานที่สังกัด (รองรับ 1 คนทำงานควบหลายฝ่าย) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#0F2C59]" />
                  <span>1. เลือก "กลุ่มงานที่สังกัด" (ติ๊กได้หลายรายการพร้อมกัน รองรับ 1 คนทำงานควบหลายฝ่าย)</span>
                </label>
                <span className="text-xs font-bold text-[#0F2C59]">
                  เลือกแล้ว {modalDraft.assigned_department_ids.length} กลุ่มงาน
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FIVE_CORE_DEPARTMENTS.map((dept) => {
                  const checked = modalDraft.assigned_department_ids.includes(dept.id);
                  return (
                    <label
                      key={dept.id}
                      className={`p-3 rounded-2xl border text-xs flex items-start gap-2.5 cursor-pointer transition ${
                        checked
                          ? 'bg-sky-50/90 border-[#0F2C59] text-slate-900 shadow-2xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleDepartmentInDraft(dept.id)}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <div>
                        <div className="font-extrabold">{dept.name_th}</div>
                        <div className="text-[11px] text-slate-500">
                          หัวหน้ากลุ่มงาน: {dept.head_name}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 2. ตัวเลือกแต่งตั้งเป็น "แอดมินประจำกลุ่มงาน (Group Admin)" */}
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-300 space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isSuperOrDeputyOrHr}
                  checked={modalDraft.is_group_admin}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setModalDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            is_group_admin: checked,
                            group_admin_department_ids:
                              checked && prev.group_admin_department_ids.length === 0
                                ? prev.assigned_department_ids
                                : prev.group_admin_department_ids
                          }
                        : null
                    );
                  }}
                  className="mt-1 rounded border-amber-400"
                />
                <div className="space-y-0.5">
                  <div className="text-xs sm:text-sm font-extrabold text-amber-950 flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-700" />
                    <span>แต่งตั้งเป็น "แอดมินประจำกลุ่มงาน (Group Admin)"</span>
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    เมื่อได้รับสิทธิ์นี้แล้ว บุคลากรท่านนี้จะสามารถเข้าเมนู "มอบหมายงานและจัดการสิทธิ์ผู้ใช้" เพื่อกดมอบหมายเมนูและโมดูลงานเฉพาะในกลุ่มงานของตนเองให้ผู้อื่นต่อได้ทันที
                  </p>
                </div>
              </label>

              {modalDraft.is_group_admin && (
                <div className="pl-6 pt-2 border-t border-amber-200/80 space-y-2">
                  <div className="text-xs font-bold text-amber-900">
                    ระบุกลุ่มงานที่ให้สิทธิ์เป็น Group Admin มอบหมายงานต่อได้:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {FIVE_CORE_DEPARTMENTS.map((dept) => {
                      const isAdminForDept = modalDraft.group_admin_department_ids.includes(
                        dept.id
                      );
                      return (
                        <button
                          key={dept.id}
                          type="button"
                          disabled={!isSuperOrDeputyOrHr}
                          onClick={() => handleToggleGroupAdminDeptInDraft(dept.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            isAdminForDept
                              ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                              : 'bg-white text-slate-700 border-amber-300'
                          }`}
                        >
                          {isAdminForDept ? '✓ ' : ''}
                          {dept.name_th}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Multi-Select เมนูด้านข้างที่ได้รับมอบหมาย (รวม 4 เมนูควบคุมพิเศษ Strict Visibility) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Unlock className="w-4 h-4 text-[#8B1E1E]" />
                  <span>
                    2. ติ๊กเลือก "เมนูด้านข้างที่ได้รับมอบหมาย" (ปลดล็อกเมนูที่ถูกซ่อนให้แสดงบนแถบด้านซ้ายของบุคลากรคนนี้)
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DELEGATABLE_SIDEBAR_MENUS.map((menu) => {
                  const canCallerDelegateMenu =
                    isSuperOrDeputyOrHr ||
                    menu.dept_id === 'ALL' ||
                    callerManagedDepartmentIds.includes(menu.dept_id);
                  const checked = modalDraft.assigned_sidebar_tabs.includes(menu.tab_id);

                  return (
                    <label
                      key={menu.tab_id}
                      className={`p-3 rounded-2xl border text-xs flex items-start gap-2.5 transition ${
                        !canCallerDelegateMenu
                          ? 'opacity-50 cursor-not-allowed bg-slate-100 border-slate-200'
                          : checked
                          ? menu.is_strict_restricted
                            ? 'bg-rose-50/90 border-[#8B1E1E] text-slate-900 cursor-pointer shadow-2xs'
                            : 'bg-emerald-50/90 border-emerald-600 text-slate-900 cursor-pointer shadow-2xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!canCallerDelegateMenu}
                        checked={checked}
                        onChange={() => handleToggleSidebarTabInDraft(menu.tab_id)}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold">{menu.label}</span>
                          {menu.is_strict_restricted && (
                            <span className="px-1.5 py-0.5 rounded bg-[#8B1E1E] text-white text-[10px] font-bold">
                              Strict Menu
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">{menu.description}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 4. Multi-Select โมดูลงานย่อยตาม 5 กลุ่มงานหลัก */}
            <div className="space-y-3">
              <label className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#0F2C59]" />
                <span>
                  3. ติ๊กเลือก "โมดูลงานย่อยที่ได้รับมอบหมาย" (เลือกได้หลายโมดูลข้ามฝ่าย)
                </span>
              </label>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {FIVE_CORE_DEPARTMENTS.map((dept) => {
                  const canManageThisDept =
                    isSuperOrDeputyOrHr || callerManagedDepartmentIds.includes(dept.id);
                  const deptModules = BUILTIN_DEPARTMENT_MODULES.filter(
                    (m) => m.dept_id === dept.id
                  );

                  return (
                    <div
                      key={dept.id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-extrabold text-[#0F2C59]">
                        <span>{dept.name_th}</span>
                        {!canManageThisDept && (
                          <span className="text-[11px] text-rose-600 font-semibold">
                            (เฉพาะแอดมินกลุ่มงานนี้หรือแอดมินหลัก)
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {deptModules.map((mod) => {
                          const checked = modalDraft.assigned_module_codes.includes(mod.code);
                          return (
                            <label
                              key={mod.code}
                              className={`p-2 rounded-xl border text-xs flex items-center gap-2 ${
                                !canManageThisDept
                                  ? 'opacity-50 cursor-not-allowed bg-slate-100 border-slate-200'
                                  : checked
                                  ? 'bg-white border-[#0F2C59] text-slate-900 font-bold cursor-pointer'
                                  : 'bg-white/70 border-slate-200 text-slate-700 cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={!canManageThisDept}
                                checked={checked}
                                onChange={() =>
                                  handleToggleModuleCodeInDraft(mod.code, mod.linked_tab_id)
                                }
                                className="rounded border-slate-300"
                              />
                              <span className="truncate">
                                <span className="font-mono text-[10px] text-[#8B1E1E] mr-1">
                                  [{mod.code}]
                                </span>
                                {mod.name_th}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setEditingRow(null);
                  setModalDraft(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>
                  {isSaving ? 'กำลังบันทึกสิทธิ์...' : 'บันทึกสิทธิ์และการมอบหมายโมดูลงาน'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
