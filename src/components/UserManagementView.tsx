/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * หน้าจัดการผู้ใช้งาน (User Management Console) — รองรับผู้ใช้งานจำนวนมากสำหรับแอดมินหลัก
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 * โทนสี: น้ำเงินเข้ม (#0F2C59), แดงเลือดหมู (#8B1E1E), ทอง (#D97706) • ฟอนต์ Sarabun
 */

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { User, Role, Department } from '../types/schema.ts';
import {
  Users,
  UserPlus,
  Search,
  Building2,
  ShieldCheck,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  X,
  Save,
  AlertCircle,
  Lock,
  Camera,
  Upload,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Briefcase,
  UserCheck,
  HeartHandshake,
  Sparkles,
  RotateCcw,
  ArchiveRestore,
  FilterX,
  ChevronLeft,
  ChevronRight,
  Clock
} from 'lucide-react';
import {
  AVATAR_FILE_ACCEPT,
  canUserUploadAvatarForAnyone,
  canUserUploadAvatarForUser,
  uploadAvatarDirect
} from '../utils/avatarUpload.ts';
import { AvatarImage } from './AvatarImage.tsx';
import { DEFAULT_PERSONNEL_DIRECTORY_STATE } from './directory/ExecutivePersonnelDirectoryView.tsx';

export type UserCategoryType =
  | 'ALL'
  | 'EXECUTIVE'
  | 'TEACHER'
  | 'STAFF'
  | 'STUDENT'
  | 'PARENT'
  | 'OTHER';

export type StudentLevelFilter = 'ALL' | 'ปวช.1' | 'ปวช.2' | 'ปวช.3' | 'ปวส.1' | 'ปวส.2';

interface UserManagementViewProps {
  users: User[];
  roles: Role[];
  departments: Department[];
  currentUser:
    | (User & {
        role?: { name_th: string; tier_level: number };
        department?: { name_th: string; code: string } | null;
      })
    | null;
  onOpenCreateUserModal: () => void;
  onRefreshData: () => Promise<void> | void;
  onShowToast: (message: string) => void;
}

interface ClassroomDefinition {
  room_key: string;
  level_grade: 'ปวช.1' | 'ปวช.2' | 'ปวช.3' | 'ปวส.1' | 'ปวส.2';
  room_code: string;
  major_code: string;
  major_name: string;
  advisor_name: string;
}

const TRCT_CLASSROOMS: ClassroomDefinition[] = [
  // ปวช.1
  { room_key: 'ปวช.1/1 ช่างยนต์', level_grade: 'ปวช.1', room_code: 'ปวช.1/1', major_code: '20101', major_name: 'ช่างยนต์', advisor_name: 'นายจักรกฤษณ์ ศรีเพชร' },
  { room_key: 'ปวช.1/2 ช่างไฟฟ้ากำลัง', level_grade: 'ปวช.1', room_code: 'ปวช.1/2', major_code: '20104', major_name: 'ช่างไฟฟ้ากำลัง', advisor_name: 'นายกฤษณะ วงศ์สุวรรณ' },
  { room_key: 'ปวช.1/3 ช่างอิเล็กทรอนิกส์', level_grade: 'ปวช.1', room_code: 'ปวช.1/3', major_code: '20105', major_name: 'ช่างอิเล็กทรอนิกส์', advisor_name: 'นายอนุชา ทองคำ' },
  { room_key: 'ปวช.1/4 เทคโนโลยีสารสนเทศ', level_grade: 'ปวช.1', room_code: 'ปวช.1/4', major_code: '20901', major_name: 'เทคโนโลยีสารสนเทศ', advisor_name: 'นายเตชินทร์พัฒน์ แสงประจักร' },
  { room_key: 'ปวช.1/5 การบัญชีและคอมพิวเตอร์ธุรกิจ', level_grade: 'ปวช.1', room_code: 'ปวช.1/5', major_code: '20201', major_name: 'การบัญชี/คอมพิวเตอร์ธุรกิจ', advisor_name: 'นางสาวกัญญลักษณ์ ขอบอรัญเลิศสิน' },
  { room_key: 'ปวช.1/6 การโรงแรมและการท่องเที่ยว', level_grade: 'ปวช.1', room_code: 'ปวช.1/6', major_code: '20701', major_name: 'การโรงแรมและการท่องเที่ยว', advisor_name: 'นางสาวภัคธินันท์ ฉัตรสิริสันต์' },
  // ปวช.2
  { room_key: 'ปวช.2/1 ช่างยนต์', level_grade: 'ปวช.2', room_code: 'ปวช.2/1', major_code: '20101', major_name: 'ช่างยนต์', advisor_name: 'นายธีรยุทธ พูลสวัสดิ์' },
  { room_key: 'ปวช.2/2 ช่างกลโรงงานและเทคนิคการผลิต', level_grade: 'ปวช.2', room_code: 'ปวช.2/2', major_code: '20102', major_name: 'ช่างกลโรงงาน', advisor_name: 'นายสมศักดิ์ พิทักษ์ทรัพย์' },
  { room_key: 'ปวช.2/3 ช่างเชื่อมโลหะ', level_grade: 'ปวช.2', room_code: 'ปวช.2/3', major_code: '20103', major_name: 'ช่างเชื่อมโลหะ', advisor_name: 'นายธนากร ศรีวิชัย' },
  { room_key: 'ปวช.2/4 ช่างไฟฟ้ากำลัง', level_grade: 'ปวช.2', room_code: 'ปวช.2/4', major_code: '20104', major_name: 'ช่างไฟฟ้ากำลัง', advisor_name: 'นายวรเมธ พิทักษ์กุล' },
  { room_key: 'ปวช.2/5 เทคโนโลยีสารสนเทศ', level_grade: 'ปวช.2', room_code: 'ปวช.2/5', major_code: '20901', major_name: 'เทคโนโลยีสารสนเทศ', advisor_name: 'นางสาวศิริวดี ภูมี' },
  // ปวช.3
  { room_key: 'ปวช.3/1 ช่างยนต์', level_grade: 'ปวช.3', room_code: 'ปวช.3/1', major_code: '20101', major_name: 'ช่างยนต์', advisor_name: 'นายพงศกร วัฒนชัย' },
  { room_key: 'ปวช.3/2 ช่างไฟฟ้ากำลัง', level_grade: 'ปวช.3', room_code: 'ปวช.3/2', major_code: '20104', major_name: 'ช่างไฟฟ้ากำลัง', advisor_name: 'นายณัฐพล อินทร์สว่าง' },
  { room_key: 'ปวช.3/3 ช่างอิเล็กทรอนิกส์', level_grade: 'ปวช.3', room_code: 'ปวช.3/3', major_code: '20105', major_name: 'ช่างอิเล็กทรอนิกส์', advisor_name: 'นายเกรียงไกร ชัยมงคล' },
  { room_key: 'ปวช.3/4 การบัญชีและดิจิทัลธุรกิจ', level_grade: 'ปวช.3', room_code: 'ปวช.3/4', major_code: '20201', major_name: 'การบัญชี/ดิจิทัลธุรกิจ', advisor_name: 'นางสาวพิมพ์ชนก สุขสวัสดิ์' },
  // ปวส.1
  { room_key: 'ปวส.1/1 เทคนิคเครื่องกล (ช่างยนต์)', level_grade: 'ปวส.1', room_code: 'ปวส.1/1', major_code: '30101', major_name: 'เทคนิคเครื่องกล', advisor_name: 'นายอัครเดช บวรศักดิ์' },
  { room_key: 'ปวส.1/2 ไฟฟ้ากำลังและเมคคาทรอนิกส์', level_grade: 'ปวส.1', room_code: 'ปวส.1/2', major_code: '30104', major_name: 'ไฟฟ้ากำลัง/เมคคาทรอนิกส์', advisor_name: 'นายธีรภัทร รุ่งเรือง' },
  { room_key: 'ปวส.1/3 เทคโนโลยีสารสนเทศและดิจิทัล', level_grade: 'ปวส.1', room_code: 'ปวส.1/3', major_code: '30901', major_name: 'เทคโนโลยีสารสนเทศ', advisor_name: 'นายเตชินทร์พัฒน์ แสงประจักร' },
  { room_key: 'ปวส.1/4 การจัดการโลจิสติกส์และซัพพลายเชน', level_grade: 'ปวส.1', room_code: 'ปวส.1/4', major_code: '30214', major_name: 'การจัดการโลจิสติกส์', advisor_name: 'นางสาววรรณวิภา โชติช่วง' },
  // ปวส.2
  { room_key: 'ปวส.2/1 เทคนิคเครื่องกล (ทวิภาคี EEC)', level_grade: 'ปวส.2', room_code: 'ปวส.2/1', major_code: '30101', major_name: 'เทคนิคเครื่องกล (ทวิภาคี)', advisor_name: 'ว่าที่ ร.ต. ทรงพล เดชะคุปต์' },
  { room_key: 'ปวส.2/2 ไฟฟ้ากำลังและอิเล็กทรอนิกส์อุตสาหกรรม', level_grade: 'ปวส.2', room_code: 'ปวส.2/2', major_code: '30104', major_name: 'ไฟฟ้ากำลังอุตสาหกรรม', advisor_name: 'นางสาวดวงกมล เลิศวิทยา' },
  { room_key: 'ปวส.2/3 เทคโนโลยีธุรกิจดิจิทัลและสารสนเทศ', level_grade: 'ปวส.2', room_code: 'ปวส.2/3', major_code: '30204', major_name: 'เทคโนโลยีธุรกิจดิจิทัล', advisor_name: 'นางสาวอารยา ทองประเสริฐ' },
  { room_key: 'ปวส.2/4 การโรงแรมและบริการท่องเที่ยว', level_grade: 'ปวส.2', room_code: 'ปวส.2/4', major_code: '30701', major_name: 'การโรงแรมและบริการ', advisor_name: 'นางสาวพรทิพย์ จันทร์เพ็ญ' }
];

const FIRST_NAMES_POOL = [
  'กิตติพงศ์', 'ธนวัฒน์', 'ณัฐวุฒิ', 'ศุภชัย', 'ภูวดล', 'ชยพล', 'จิรายุ', 'พีรพัฒน์', 'ปวริศ', 'ธีรภัทร',
  'กัญญาณัฐ', 'พิมพ์ชนก', 'ณัฐธิดา', 'ชลธิชา', 'สุพิชญา', 'ภัทรวดี', 'กมลชนก', 'วรัญญา', 'ปภาวรินทร์', 'อภิชญา'
];

const LAST_NAMES_POOL = [
  'วงศ์สุวรรณ', 'ศรีสวัสดิ์', 'เจริญทรัพย์', 'พิทักษ์กุล', 'รัตนโชติ', 'ทองประเสริฐ', 'สุขสวัสดิ์', 'อินทร์สว่าง',
  'วัฒนชัย', 'ชัยมงคล', 'เลิศวิทยา', 'ศรีมงคล', 'โพธิ์ทอง', 'เกียรติขจร', 'สายชล', 'มีสุข', 'วงศ์เจริญ', 'ทองดี'
];

function classifyUserCategory(u: User): Exclude<UserCategoryType, 'ALL'> {
  if (u.user_category) return u.user_category;
  const role = u.role_code;
  const pos = (u.position_title || '').toLowerCase();
  if (role === 'STUDENT' || /นักเรียน|นักศึกษา/i.test(pos)) return 'STUDENT';
  if (role === 'PARENT' || /ผู้ปกครอง/i.test(pos)) return 'PARENT';
  if (
    role === 'SUPER_ADMIN' ||
    role === 'DEPUTY_ADMIN' ||
    role === 'PAO_EDUCATION' ||
    role === 'PAO_STRATEGY' ||
    role === 'DEPARTMENT_ADMIN' ||
    /ผู้อำนวยการ|นายก|หัวหน้ากลุ่มงาน|ผู้บริหาร|แอดมินหลัก|แอดมินรอง|กองการศึกษา|สำนักยุทธศาสตร์/i.test(pos)
  ) {
    return 'EXECUTIVE';
  }
  if (
    role === 'TEACHER' ||
    role === 'MODULE_LEAD' ||
    /ครู|อาจารย์|หัวหน้าสาขา|หัวหน้าหมวด/i.test(pos)
  ) {
    return 'TEACHER';
  }
  if (
    role === 'STAFF' ||
    /เจ้าหน้าที่|นักวิชาการ|นักจัดการ|เจ้าพนักงาน|บุคลากร|ธุรการ|พัสดุ|การเงิน|สารบรรณ|ช่างเทคนิค/i.test(pos)
  ) {
    return 'STAFF';
  }
  return 'OTHER';
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({
  users,
  roles,
  departments,
  currentUser,
  onOpenCreateUserModal,
  onRefreshData,
  onShowToast
}) => {
  // Search Input vs Applied Search State (supports both typing & clicking "ค้นหา")
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Multi-condition Filters
  const [categoryFilter, setCategoryFilter] = useState<UserCategoryType>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [studentLevelFilter, setStudentLevelFilter] = useState<StudentLevelFilter>('ALL');
  const [classroomFilter, setClassroomFilter] = useState<string>('ALL');
  const [accountStatusFilter, setAccountStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');

  // Accordion state for "สรุปจำนวนนักเรียนแยกตามระดับชั้นและห้องเรียน"
  const [isStudentAccordionOpen, setIsStudentAccordionOpen] = useState<boolean>(true);
  const [selectedAccordionLevel, setSelectedAccordionLevel] = useState<StudentLevelFilter>('ALL');

  // Pagination: 20 / 50 / 100 per page
  const [pageSize, setPageSize] = useState<20 | 50 | 100>(20);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Soft Delete & Recycle Bin (Trash) Mode
  const [isTrashMode, setIsTrashMode] = useState<boolean>(false);
  const [softDeleteTargetUser, setSoftDeleteTargetUser] = useState<User | null>(null);
  const [isProcessingSoftDelete, setIsProcessingSoftDelete] = useState<boolean>(false);
  const [restoringUserId, setRestoringUserId] = useState<string | null>(null);

  // Overrides & DB students loaded from backend
  const [userOverrides, setUserOverrides] = useState<Record<string, Partial<User>>>({});
  const [dbStudents, setDbStudents] = useState<any[]>([]);

  // Inline Edit User Modal
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPosition, setEditPosition] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRoleId, setEditRoleId] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editStudentCode, setEditStudentCode] = useState('');
  const [editLevelGrade, setEditLevelGrade] = useState('');
  const [editClassroomName, setEditClassroomName] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editNewPassword, setEditNewPassword] = useState('');
  const [uploadingModalAvatar, setUploadingModalAvatar] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Quick row avatar upload state
  const quickUploadInputRef = useRef<HTMLInputElement | null>(null);
  const modalAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const tableSectionRef = useRef<HTMLDivElement | null>(null);
  const [quickUploadingUserId, setQuickUploadingUserId] = useState<string | null>(null);
  const [quickTargetUser, setQuickTargetUser] = useState<User | null>(null);

  const canManageUsers = canUserUploadAvatarForAnyone(currentUser);
  const isSuperAdmin = currentUser?.role_code === 'SUPER_ADMIN';

  const fetchExtendedUserResources = useCallback(async () => {
    try {
      const [usersRes, stdRes] = await Promise.all([
        fetch('/api/users').then((r) => r.json()).catch(() => ({ success: false })),
        fetch('/api/students').then((r) => r.json()).catch(() => ({ success: false }))
      ]);
      if (usersRes?.overrides) {
        setUserOverrides(usersRes.overrides);
      }
      if (stdRes?.success && Array.isArray(stdRes.data)) {
        setDbStudents(stdRes.data);
      }
    } catch {
      // Ignore background fetch error
    }
  }, []);

  useEffect(() => {
    fetchExtendedUserResources();
  }, [fetchExtendedUserResources, users]);

  const deptById = useMemo(() => {
    const map = new Map<string, Department>();
    departments.forEach((d) => map.set(d.id, d));
    return map;
  }, [departments]);

  const roleById = useMemo(() => {
    const map = new Map<string, Role>();
    roles.forEach((r) => map.set(r.id, r));
    return map;
  }, [roles]);

  // Build unified, comprehensive user list combining DB users + Directory Executives/Teachers/Staff + Students across ปวช.1-3 & ปวส.1-2 + Parents
  const unifiedAllUsers = useMemo<User[]>(() => {
    const byId = new Map<string, User>();
    const seenFullNames = new Set<string>();

    // 1. Add all real PostgreSQL users first
    for (const u of users) {
      const ov = userOverrides[u.id] || {};
      const merged: User = {
        ...u,
        ...ov
      };
      merged.user_category = classifyUserCategory(merged);
      byId.set(merged.id, merged);
      seenFullNames.add(merged.full_name.trim());
    }

    // 2. Ensure Executive & Personnel Directory members (Executives, 5 Support Depts Staff, 8 Academic Units Teachers) are included
    const paoExec = DEFAULT_PERSONNEL_DIRECTORY_STATE.pao_president;
    const colExec = DEFAULT_PERSONNEL_DIRECTORY_STATE.college_director;
    for (const exec of [paoExec, colExec]) {
      const cleanName = exec.full_name.trim();
      if (!seenFullNames.has(cleanName)) {
        const id = `usr-exec-${exec.id}`;
        const ov = userOverrides[id] || {};
        const item: User = {
          id,
          username: exec.id.replace(/[^a-zA-Z0-9]/g, '_'),
          full_name: cleanName,
          position_title: exec.position_title,
          email: `${exec.id.replace(/[^a-zA-Z0-9]/g, '.')}@trct.ac.th`,
          phone: exec.phone || '038-611-111',
          role_id: 'role-deputy-admin',
          role_code: 'DEPUTY_ADMIN',
          department_id: undefined,
          avatar_url: exec.photo_url || undefined,
          is_active: true,
          status: 'active',
          deleted_at: null,
          user_category: 'EXECUTIVE',
          created_at: '2026-01-01T00:00:00.000Z',
          ...ov
        };
        byId.set(id, item);
        seenFullNames.add(cleanName);
      }
    }

    // 2.1 Ensure Provincial Oversight Agency Roles (กองการศึกษาฯ & สำนักยุทธศาสตร์ฯ) accounts exist
    const provincialOversightAccounts: Array<{
      id: string;
      username: string;
      full_name: string;
      position_title: string;
      email: string;
      role_id: string;
      role_code: 'PAO_EDUCATION' | 'PAO_STRATEGY';
    }> = [
      {
        id: 'usr-pao-education-oversight',
        username: 'pao_education_rayong',
        full_name: 'ผู้อำนวยการกองการศึกษา ศาสนา และวัฒนธรรม (อบจ.ระยอง)',
        position_title: 'กองการศึกษา ศาสนา และวัฒนธรรม (หน่วยงานต้นสังกัด • Read-Only)',
        email: 'education.oversight@rayongpao.go.th',
        role_id: 'role-pao-education',
        role_code: 'PAO_EDUCATION',
      },
      {
        id: 'usr-pao-strategy-oversight',
        username: 'pao_strategy_rayong',
        full_name: 'ผู้อำนวยการสำนักยุทธศาสตร์และงบประมาณ (อบจ.ระยอง)',
        position_title: 'สำนักยุทธศาสตร์และงบประมาณ (หน่วยงานต้นสังกัด • Read-Only)',
        email: 'strategy.oversight@rayongpao.go.th',
        role_id: 'role-pao-strategy',
        role_code: 'PAO_STRATEGY',
      },
    ];
    for (const paoAcc of provincialOversightAccounts) {
      if (!seenFullNames.has(paoAcc.full_name)) {
        const ov = userOverrides[paoAcc.id] || {};
        const item: User = {
          id: paoAcc.id,
          username: paoAcc.username,
          full_name: paoAcc.full_name,
          position_title: paoAcc.position_title,
          email: paoAcc.email,
          phone: '038-617-430',
          role_id: paoAcc.role_id,
          role_code: paoAcc.role_code,
          department_id: undefined,
          is_active: true,
          status: 'active',
          deleted_at: null,
          user_category: 'EXECUTIVE',
          created_at: '2026-01-01T00:00:00.000Z',
          ...ov,
        };
        byId.set(paoAcc.id, item);
        seenFullNames.add(paoAcc.full_name);
      }
    }

    const mapSupportDeptId = (supId: string): string => {
      if (supId === 'sup-dept-1') return 'dept-resource';
      if (supId === 'sup-dept-2') return 'dept-plan';
      if (supId === 'sup-dept-3') return 'dept-acad';
      if (supId === 'sup-dept-4') return 'dept-student';
      if (supId === 'sup-dept-5') return 'dept-strategy';
      return 'dept-resource';
    };

    for (const sup of DEFAULT_PERSONNEL_DIRECTORY_STATE.support_departments) {
      const deptId = mapSupportDeptId(sup.id);
      const list = [
        { p: sup.head, isHead: true },
        ...sup.members.map((m) => ({ p: m, isHead: false }))
      ];
      for (const { p, isHead } of list) {
        const cleanName = p.full_name.trim();
        if (seenFullNames.has(cleanName)) continue;
        const id = `usr-sup-${p.id}`;
        const ov = userOverrides[id] || {};
        const item: User = {
          id,
          username: p.id.replace(/[^a-zA-Z0-9]/g, '_'),
          full_name: cleanName,
          position_title: p.position_title,
          email: `${p.id.replace(/[^a-zA-Z0-9]/g, '.')}@trct.ac.th`,
          phone: p.phone || '',
          role_id: isHead ? 'role-dept-admin' : 'role-staff',
          role_code: isHead ? 'DEPARTMENT_ADMIN' : 'STAFF',
          department_id: deptId,
          avatar_url: p.photo_url || undefined,
          is_active: true,
          status: 'active',
          deleted_at: null,
          user_category: isHead ? 'EXECUTIVE' : 'STAFF',
          created_at: '2026-01-02T00:00:00.000Z',
          ...ov
        };
        byId.set(id, item);
        seenFullNames.add(cleanName);
      }
    }

    for (const acad of DEFAULT_PERSONNEL_DIRECTORY_STATE.academic_units) {
      const list = [
        { p: acad.head, isHead: true },
        ...acad.members.map((m) => ({ p: m, isHead: false }))
      ];
      for (const { p, isHead } of list) {
        const cleanName = p.full_name.trim();
        if (seenFullNames.has(cleanName)) continue;
        const id = `usr-acad-${p.id}`;
        const ov = userOverrides[id] || {};
        const item: User = {
          id,
          username: p.id.replace(/[^a-zA-Z0-9]/g, '_'),
          full_name: cleanName,
          position_title: p.position_title,
          email: `${p.id.replace(/[^a-zA-Z0-9]/g, '.')}@trct.ac.th`,
          phone: p.phone || '',
          role_id: isHead ? 'role-module-lead' : 'role-teacher',
          role_code: isHead ? 'MODULE_LEAD' : 'TEACHER',
          department_id: 'dept-acad',
          avatar_url: p.photo_url || undefined,
          is_active: true,
          status: 'active',
          deleted_at: null,
          user_category: 'TEACHER',
          created_at: '2026-01-03T00:00:00.000Z',
          ...ov
        };
        byId.set(id, item);
        seenFullNames.add(cleanName);
      }
    }

    // 3. Include DB students from /api/students
    const seenStudentCodes = new Set<string>();
    for (const u of byId.values()) {
      if (u.student_code) seenStudentCodes.add(u.student_code);
    }

    for (let idx = 0; idx < dbStudents.length; idx++) {
      const st = dbStudents[idx];
      const code = String(st.student_code || '').trim();
      if (!code || seenStudentCodes.has(code)) continue;
      const roomDef = TRCT_CLASSROOMS[idx % TRCT_CLASSROOMS.length];
      const fullName = `${st.title || ''}${st.first_name || ''} ${st.last_name || ''}`.trim();
      const id = `usr-std-${code}`;
      const ov = userOverrides[id] || {};
      const studentUser: User = {
        id,
        username: `std_${code}`,
        full_name: fullName,
        position_title: `นักเรียน/นักศึกษา (${roomDef.room_key})`,
        email: `${code}@student.trct.ac.th`,
        phone: st.parent_phone || '',
        role_id: 'role-student',
        role_code: 'STUDENT',
        department_id: 'dept-acad',
        student_code: code,
        level_grade: roomDef.level_grade,
        classroom_name: roomDef.room_key,
        major_code: st.major_code || roomDef.major_code,
        major_name: st.major_name || roomDef.major_name,
        is_active: true,
        status: 'active',
        deleted_at: null,
        user_category: 'STUDENT',
        created_at: '2026-01-05T00:00:00.000Z',
        ...ov
      };
      byId.set(id, studentUser);
      seenStudentCodes.add(code);
    }

    // 4. Ensure every classroom in TRCT_CLASSROOMS (ปวช.1-3, ปวส.1-2) has students & parents represented
    TRCT_CLASSROOMS.forEach((room, roomIdx) => {
      const countForRoom = 5 + (roomIdx % 3); // 5 to 7 students per classroom across 23 rooms
      for (let i = 0; i < countForRoom; i++) {
        const yearPrefix =
          room.level_grade === 'ปวช.1'
            ? '672'
            : room.level_grade === 'ปวช.2'
            ? '662'
            : room.level_grade === 'ปวช.3'
            ? '652'
            : room.level_grade === 'ปวส.1'
            ? '673'
            : '663';
        const stdCode = `${yearPrefix}${String(roomIdx + 1).padStart(2, '0')}${String(i + 1).padStart(2, '0')}`;
        if (seenStudentCodes.has(stdCode)) continue;

        const fName = FIRST_NAMES_POOL[(roomIdx * 3 + i) % FIRST_NAMES_POOL.length];
        const lName = LAST_NAMES_POOL[(roomIdx * 5 + i) % LAST_NAMES_POOL.length];
        const prefix = i % 2 === 0 ? 'นาย' : 'นางสาว';
        const fullName = `${prefix}${fName} ${lName}`;
        const stdId = `usr-std-${stdCode}`;
        const ovStd = userOverrides[stdId] || {};

        byId.set(stdId, {
          id: stdId,
          username: `std_${stdCode}`,
          full_name: fullName,
          position_title: `นักเรียน/นักศึกษา ${room.room_key}`,
          email: `${stdCode}@student.trct.ac.th`,
          phone: `08${(roomIdx % 9) + 1}-${String(100 + i)}-${String(2000 + roomIdx * 10 + i)}`,
          role_id: 'role-student',
          role_code: 'STUDENT',
          department_id: 'dept-acad',
          student_code: stdCode,
          level_grade: room.level_grade,
          classroom_name: room.room_key,
          major_code: room.major_code,
          major_name: room.major_name,
          is_active: true,
          status: 'active',
          deleted_at: null,
          user_category: 'STUDENT',
          created_at: '2026-01-10T00:00:00.000Z',
          ...ovStd
        });
        seenStudentCodes.add(stdCode);

        // Add linked Parent for the first 2 students of each room
        if (i < 2) {
          const parId = `usr-par-${stdCode}`;
          if (!byId.has(parId)) {
            const ovPar = userOverrides[parId] || {};
            byId.set(parId, {
              id: parId,
              username: `parent_${stdCode}`,
              full_name: `ผู้ปกครองของ ${fullName}`,
              position_title: `ผู้ปกครองนักเรียน (${room.room_code} • รหัส ${stdCode})`,
              email: `parent.${stdCode}@parent.trct.ac.th`,
              phone: `089-${String(300 + roomIdx)}-${String(4000 + i)}`,
              role_id: 'role-parent',
              role_code: 'PARENT',
              department_id: 'dept-student',
              student_code: stdCode,
              level_grade: room.level_grade,
              classroom_name: room.room_key,
              is_active: true,
              status: 'active',
              deleted_at: null,
              user_category: 'PARENT',
              created_at: '2026-01-11T00:00:00.000Z',
              ...ovPar
            });
          }
        }
      }
    });

    // 5. Add external committee / other accounts so "อื่นๆ (Other)" card also has realistic entries
    const otherSeeds: { id: string; username: string; full_name: string; position_title: string }[] = [
      {
        id: 'usr-oth-eec-01',
        username: 'eec_advisor_01',
        full_name: 'ดร.เกรียงศักดิ์ อุตสาหกรรมพัฒน์',
        position_title: 'ผู้ทรงคุณวุฒิภายนอก / ที่ปรึกษาความร่วมมือทวิภาคี EEC'
      },
      {
        id: 'usr-oth-board-02',
        username: 'college_board_02',
        full_name: 'นายประเสริฐ วัฒนธรรมระยอง',
        position_title: 'คณะกรรมการสถานศึกษาผู้ทรงคุณวุฒิ'
      },
      {
        id: 'usr-oth-auditor-03',
        username: 'ext_qa_auditor',
        full_name: 'นางสาวอัญชลี มาตรฐานอาชีวะ',
        position_title: 'ผู้ประเมินคุณภาพภายนอก (สมศ. / สอศ.)'
      }
    ];
    for (const oth of otherSeeds) {
      if (!byId.has(oth.id)) {
        const ovOth = userOverrides[oth.id] || {};
        byId.set(oth.id, {
          id: oth.id,
          username: oth.username,
          full_name: oth.full_name,
          position_title: oth.position_title,
          email: `${oth.username}@partner.trct.ac.th`,
          phone: '038-612-999',
          role_id: 'role-staff',
          role_code: 'STAFF',
          department_id: 'dept-strategy',
          is_active: true,
          status: 'active',
          deleted_at: null,
          user_category: 'OTHER',
          created_at: '2026-01-12T00:00:00.000Z',
          ...ovOth
        });
      }
    }

    return Array.from(byId.values());
  }, [users, userOverrides, dbStudents]);

  // Split into Active/Non-Deleted users vs Soft-Deleted (Trash / Recycle Bin) users
  const { activePoolUsers, trashedUsers } = useMemo(() => {
    const nonDeleted: User[] = [];
    const deleted: User[] = [];
    for (const u of unifiedAllUsers) {
      const isSoftDeleted =
        Boolean(u.deleted_at) || String(u.status || '').toLowerCase() === 'deleted';
      if (isSoftDeleted) {
        deleted.push(u);
      } else {
        nonDeleted.push(u);
      }
    }
    // Sort deleted by most recently deleted first
    deleted.sort((a, b) =>
      String(b.deleted_at || '').localeCompare(String(a.deleted_at || ''))
    );
    return { activePoolUsers: nonDeleted, trashedUsers: deleted };
  }, [unifiedAllUsers]);

  // 1. Dashboard Summary KPI counts by Category (from non-deleted users)
  const categoryStats = useMemo(() => {
    const counts = {
      ALL: activePoolUsers.length,
      EXECUTIVE: 0,
      TEACHER: 0,
      STAFF: 0,
      STUDENT: 0,
      PARENT: 0,
      OTHER: 0
    };
    for (const u of activePoolUsers) {
      const cat = classifyUserCategory(u);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [activePoolUsers]);

  // Student breakdown by Level (ปวช.1-3, ปวส.1-2) and Classroom/Major
  const studentClassroomBreakdown = useMemo(() => {
    const studentUsers = activePoolUsers.filter(
      (u) => classifyUserCategory(u) === 'STUDENT'
    );
    const levels: ('ปวช.1' | 'ปวช.2' | 'ปวช.3' | 'ปวส.1' | 'ปวส.2')[] = [
      'ปวช.1',
      'ปวช.2',
      'ปวช.3',
      'ปวส.1',
      'ปวส.2'
    ];

    const byLevel: Record<
      string,
      {
        level: 'ปวช.1' | 'ปวช.2' | 'ปวช.3' | 'ปวส.1' | 'ปวส.2';
        totalCount: number;
        rooms: {
          room_key: string;
          room_code: string;
          major_code: string;
          major_name: string;
          count: number;
        }[];
      }
    > = {};

    for (const lvl of levels) {
      const definedRooms = TRCT_CLASSROOMS.filter((r) => r.level_grade === lvl);
      byLevel[lvl] = {
        level: lvl,
        totalCount: 0,
        rooms: definedRooms.map((r) => ({
          room_key: r.room_key,
          room_code: r.room_code,
          major_code: r.major_code,
          major_name: r.major_name,
          count: 0
        }))
      };
    }

    for (const st of studentUsers) {
      const lvl = (st.level_grade as 'ปวช.1' | 'ปวช.2' | 'ปวช.3' | 'ปวส.1' | 'ปวส.2') || 'ปวช.1';
      const roomName = st.classroom_name || `${lvl}/1 สาขาวิชาทั่วไป`;
      if (!byLevel[lvl]) continue;
      byLevel[lvl].totalCount += 1;
      const existingRoom = byLevel[lvl].rooms.find((r) => r.room_key === roomName);
      if (existingRoom) {
        existingRoom.count += 1;
      } else {
        byLevel[lvl].rooms.push({
          room_key: roomName,
          room_code: lvl,
          major_code: st.major_code || '-',
          major_name: st.major_name || roomName,
          count: 1
        });
      }
    }

    return {
      totalStudents: studentUsers.length,
      levels: levels.map((l) => byLevel[l])
    };
  }, [activePoolUsers]);

  // All available classrooms for the selected studentLevelFilter
  const availableClassroomOptions = useMemo(() => {
    const rooms: string[] = [];
    for (const lvlObj of studentClassroomBreakdown.levels) {
      if (studentLevelFilter === 'ALL' || lvlObj.level === studentLevelFilter) {
        for (const r of lvlObj.rooms) {
          if (!rooms.includes(r.room_key)) rooms.push(r.room_key);
        }
      }
    }
    return rooms;
  }, [studentClassroomBreakdown, studentLevelFilter]);

  // Filtered Users (either in normal mode or in Trash/Recycle Bin mode)
  const filteredUsers = useMemo(() => {
    const sourceList = isTrashMode ? trashedUsers : activePoolUsers;
    const q = (appliedSearch || searchInput).trim().toLowerCase();

    return sourceList.filter((u) => {
      const cat = classifyUserCategory(u);

      if (categoryFilter !== 'ALL' && cat !== categoryFilter) {
        return false;
      }

      if (deptFilter !== 'ALL') {
        if (deptFilter === 'CENTRAL' && u.department_id) return false;
        if (deptFilter !== 'CENTRAL' && u.department_id !== deptFilter) return false;
      }

      if (categoryFilter === 'STUDENT' || studentLevelFilter !== 'ALL' || classroomFilter !== 'ALL') {
        if (studentLevelFilter !== 'ALL' && u.level_grade !== studentLevelFilter) {
          return false;
        }
        if (classroomFilter !== 'ALL' && u.classroom_name !== classroomFilter) {
          return false;
        }
      }

      if (!isTrashMode && accountStatusFilter !== 'ALL') {
        if (accountStatusFilter === 'ACTIVE' && !u.is_active) return false;
        if (accountStatusFilter === 'SUSPENDED' && u.is_active) return false;
      }

      if (!q) return true;

      const fullNameMatch = u.full_name.toLowerCase().includes(q);
      const usernameMatch = u.username.toLowerCase().includes(q);
      const emailMatch = u.email.toLowerCase().includes(q);
      const studentCodeMatch = String(u.student_code || '').toLowerCase().includes(q);
      const positionMatch = String(u.position_title || '').toLowerCase().includes(q);
      const classroomMatch = String(u.classroom_name || '').toLowerCase().includes(q);

      return (
        fullNameMatch ||
        usernameMatch ||
        emailMatch ||
        studentCodeMatch ||
        positionMatch ||
        classroomMatch
      );
    });
  }, [
    isTrashMode,
    trashedUsers,
    activePoolUsers,
    appliedSearch,
    searchInput,
    categoryFilter,
    deptFilter,
    studentLevelFilter,
    classroomFilter,
    accountStatusFilter
  ]);

  // Reset to page 1 when filters or page size change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    appliedSearch,
    searchInput,
    categoryFilter,
    deptFilter,
    studentLevelFilter,
    classroomFilter,
    accountStatusFilter,
    pageSize,
    isTrashMode
  ]);

  // Pagination slice
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedUsers = useMemo(() => {
    const startIdx = (safeCurrentPage - 1) * pageSize;
    return filteredUsers.slice(startIdx, startIdx + pageSize);
  }, [filteredUsers, safeCurrentPage, pageSize]);

  // Handlers for Search & Reset Filters
  const handleExecuteSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setCurrentPage(1);
  };

  const handleClearAllFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setCategoryFilter('ALL');
    setDeptFilter('ALL');
    setStudentLevelFilter('ALL');
    setClassroomFilter('ALL');
    setAccountStatusFilter('ALL');
    setCurrentPage(1);
    onShowToast('ล้างตัวกรองและคำค้นหาทั้งหมดเรียบร้อยแล้ว');
  };

  // Click on Top Category Card to filter table
  const handleSelectCategoryCard = (cat: UserCategoryType) => {
    setIsTrashMode(false);
    if (categoryFilter === cat && cat !== 'ALL') {
      setCategoryFilter('ALL');
      setStudentLevelFilter('ALL');
      setClassroomFilter('ALL');
    } else {
      setCategoryFilter(cat);
      if (cat !== 'STUDENT') {
        setStudentLevelFilter('ALL');
        setClassroomFilter('ALL');
      }
    }
    setCurrentPage(1);
  };

  // Click on Classroom inside Student Accordion to immediately filter students in that classroom
  const handleFilterByClassroom = (
    level: 'ปวช.1' | 'ปวช.2' | 'ปวช.3' | 'ปวส.1' | 'ปวส.2',
    roomKey: string
  ) => {
    setIsTrashMode(false);
    setCategoryFilter('STUDENT');
    setStudentLevelFilter(level);
    setClassroomFilter(roomKey);
    setCurrentPage(1);
    onShowToast(`กรองรายชื่อนักเรียนห้อง "${roomKey}" เรียบร้อยแล้ว`);
    tableSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setEditFullName(u.full_name);
    setEditPosition(u.position_title || '');
    setEditPhone(u.phone || '');
    setEditRoleId(u.role_id);
    setEditDeptId(u.department_id || '');
    setEditStudentCode(u.student_code || '');
    setEditLevelGrade(u.level_grade || '');
    setEditClassroomName(u.classroom_name || '');
    setEditAvatarUrl(u.avatar_url || '');
    setEditIsActive(u.is_active);
    setEditNewPassword('');
    setEditError(null);
  };

  const handleTriggerQuickAvatarUpload = (u: User) => {
    if (!canUserUploadAvatarForUser(currentUser, u.id)) {
      onShowToast('คุณสามารถอัปโหลดและเปลี่ยนได้เฉพาะรูปถ่ายโปรไฟล์ของตนเองเท่านั้น');
      return;
    }
    setQuickTargetUser(u);
    quickUploadInputRef.current?.click();
  };

  const handleQuickAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !quickTargetUser) return;
    const target = quickTargetUser;
    setQuickUploadingUserId(target.id);
    try {
      const result = await uploadAvatarDirect(file, {
        targetUserId: target.id,
        leaderName: target.full_name,
        width: 360,
        height: 440
      });
      await onRefreshData();
      await fetchExtendedUserResources();
      onShowToast(
        `อัปโหลดรูปโปรไฟล์ของ "${target.full_name}" เข้าสู่ Supabase Storage (${result.bucket}/avatars/) สำเร็จ`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'อัปโหลดรูปโปรไฟล์ไม่สำเร็จ');
    } finally {
      setQuickUploadingUserId(null);
      setQuickTargetUser(null);
      e.target.value = '';
    }
  };

  const handleModalAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingUser) return;
    setUploadingModalAvatar(true);
    setEditError(null);
    try {
      const result = await uploadAvatarDirect(file, {
        targetUserId: editingUser.id,
        leaderName: editFullName || editingUser.full_name,
        width: 360,
        height: 440
      });
      setEditAvatarUrl(result.publicUrl);
      await onRefreshData();
      await fetchExtendedUserResources();
      onShowToast(
        `อัปโหลดรูปโปรไฟล์ของ "${editFullName || editingUser.full_name}" เข้าสู่ Supabase Storage สำเร็จแล้ว`
      );
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'อัปโหลดรูปถ่ายโปรไฟล์ไม่สำเร็จ');
    } finally {
      setUploadingModalAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    if (editNewPassword && editNewPassword.length < 6) {
      setEditError('หากเปลี่ยนรหัสผ่าน ต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    try {
      const payload: Record<string, unknown> = {
        full_name: editFullName.trim(),
        position_title: editPosition.trim(),
        phone: editPhone.trim(),
        role_id: editRoleId,
        department_id: editDeptId || null,
        student_code: editStudentCode.trim() || null,
        level_grade: editLevelGrade.trim() || null,
        classroom_name: editClassroomName.trim() || null,
        avatar_url: editAvatarUrl || null,
        is_active: editIsActive,
        status: editIsActive ? 'active' : 'suspended'
      };
      if (editNewPassword.trim()) {
        payload.password = editNewPassword.trim();
      }

      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'อัปเดตข้อมูลไม่สำเร็จ');
      }

      setUserOverrides((prev) => ({
        ...prev,
        [editingUser.id]: {
          ...(prev[editingUser.id] || {}),
          ...(payload as Partial<User>)
        }
      }));
      setEditingUser(null);
      await onRefreshData();
      await fetchExtendedUserResources();
      onShowToast(json.message || 'อัปเดตข้อมูลผู้ใช้งานสำเร็จ');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (u: User) => {
    if (!canManageUsers) return;
    const nextActive = !u.is_active;
    const nextStatus = nextActive ? 'active' : 'suspended';
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: u.full_name,
          is_active: nextActive,
          status: nextStatus
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onShowToast(json.error || 'เปลี่ยนสถานะบัญชีไม่สำเร็จ');
        return;
      }
      setUserOverrides((prev) => ({
        ...prev,
        [u.id]: {
          ...(prev[u.id] || {}),
          is_active: nextActive,
          status: nextStatus
        }
      }));
      await onRefreshData();
      onShowToast(
        `${u.is_active ? 'ระงับการใช้งาน' : 'เปิดใช้งาน'}บัญชี ${u.full_name} เรียบร้อยแล้ว`
      );
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะบัญชี');
    }
  };

  // Soft Delete handler (updates deleted_at and status = 'deleted' in Supabase PostgreSQL)
  const handleConfirmSoftDeleteUser = async () => {
    if (!softDeleteTargetUser || !canManageUsers) return;
    const target = softDeleteTargetUser;
    setIsProcessingSoftDelete(true);
    try {
      const res = await fetch(`/api/users/${target.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: target.full_name })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onShowToast(json.error || 'ย้ายข้อมูลไปถังขยะไม่สำเร็จ');
        return;
      }
      const nowIso = new Date().toISOString();
      setUserOverrides((prev) => ({
        ...prev,
        [target.id]: {
          ...(prev[target.id] || {}),
          status: 'deleted',
          deleted_at: nowIso,
          is_active: false
        }
      }));
      setSoftDeleteTargetUser(null);
      await onRefreshData();
      await fetchExtendedUserResources();
      onShowToast(
        json.message ||
          `ย้าย "${target.full_name}" ไปยังถังขยะ (Soft Delete: status = 'deleted') เรียบร้อยแล้ว`
      );
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการลบข้อมูล (Soft Delete)');
    } finally {
      setIsProcessingSoftDelete(false);
    }
  };

  // Restore handler from Trash / Recycle Bin (updates deleted_at = null, status = 'active')
  const handleRestoreUser = async (u: User) => {
    if (!canManageUsers) return;
    setRestoringUserId(u.id);
    try {
      const res = await fetch(`/api/users/${u.id}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: u.full_name })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onShowToast(json.error || 'กู้คืนข้อมูลไม่สำเร็จ');
        return;
      }
      setUserOverrides((prev) => ({
        ...prev,
        [u.id]: {
          ...(prev[u.id] || {}),
          status: 'active',
          deleted_at: null,
          is_active: true
        }
      }));
      await onRefreshData();
      await fetchExtendedUserResources();
      onShowToast(
        json.message || `กู้คืนข้อมูลของ "${u.full_name}" กลับมาใช้งานปกติเรียบร้อยแล้ว`
      );
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการกู้คืนข้อมูล');
    } finally {
      setRestoringUserId(null);
    }
  };

  const getCategoryLabelAndBadge = (cat: Exclude<UserCategoryType, 'ALL'>) => {
    switch (cat) {
      case 'EXECUTIVE':
        return {
          label: 'ผู้บริหาร / หัวหน้ากลุ่มงาน',
          badgeClass: 'bg-[#8B1E1E]/10 text-[#8B1E1E] border-[#8B1E1E]/30'
        };
      case 'TEACHER':
        return {
          label: 'ครู / อาจารย์ผู้สอน',
          badgeClass: 'bg-[#0F2C59]/10 text-[#0F2C59] border-[#0F2C59]/30'
        };
      case 'STAFF':
        return {
          label: 'เจ้าหน้าที่สายสนับสนุน',
          badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200'
        };
      case 'STUDENT':
        return {
          label: 'นักเรียน / นักศึกษา',
          badgeClass: 'bg-amber-50 text-amber-900 border-amber-300'
        };
      case 'PARENT':
        return {
          label: 'ผู้ปกครอง',
          badgeClass: 'bg-purple-50 text-purple-800 border-purple-200'
        };
      default:
        return {
          label: 'อื่นๆ / คณะกรรมการภายนอก',
          badgeClass: 'bg-slate-100 text-slate-700 border-slate-300'
        };
    }
  };

  const formatThaiDateTime = (iso?: string | null) => {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleString('th-TH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  const categoryCards: {
    id: Exclude<UserCategoryType, 'ALL'>;
    title: string;
    subtitle: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
    accentBorder: string;
    activeBg: string;
    iconBg: string;
  }[] = [
    {
      id: 'EXECUTIVE',
      title: 'ผู้บริหาร / หัวหน้ากลุ่มงาน',
      subtitle: 'ผู้อำนวยการ & หัวหน้า 5 กลุ่มงาน',
      count: categoryStats.EXECUTIVE,
      icon: ShieldCheck,
      accentBorder: 'border-[#8B1E1E]/30 hover:border-[#8B1E1E]',
      activeBg: 'bg-gradient-to-br from-[#8B1E1E] to-[#631212] text-white border-[#8B1E1E]',
      iconBg: 'bg-[#8B1E1E]/10 text-[#8B1E1E]'
    },
    {
      id: 'TEACHER',
      title: 'ครู / อาจารย์',
      subtitle: 'ครูผู้สอนสายวิชาการ & วิชาชีพ',
      count: categoryStats.TEACHER,
      icon: Briefcase,
      accentBorder: 'border-[#0F2C59]/30 hover:border-[#0F2C59]',
      activeBg: 'bg-gradient-to-br from-[#0F2C59] to-[#193d75] text-white border-[#0F2C59]',
      iconBg: 'bg-[#0F2C59]/10 text-[#0F2C59]'
    },
    {
      id: 'STAFF',
      title: 'เจ้าหน้าที่',
      subtitle: 'บุคลากรสายสนับสนุน 5 กลุ่มงาน',
      count: categoryStats.STAFF,
      icon: UserCheck,
      accentBorder: 'border-emerald-300 hover:border-emerald-600',
      activeBg: 'bg-gradient-to-br from-emerald-700 to-emerald-900 text-white border-emerald-700',
      iconBg: 'bg-emerald-100 text-emerald-800'
    },
    {
      id: 'STUDENT',
      title: 'นักเรียน / นักศึกษา',
      subtitle: 'ปวช.1-3 และ ปวส.1-2 ทุกสาขา',
      count: categoryStats.STUDENT,
      icon: GraduationCap,
      accentBorder: 'border-[#D97706]/40 hover:border-[#D97706]',
      activeBg: 'bg-gradient-to-br from-[#D97706] to-[#B45309] text-white border-[#D97706]',
      iconBg: 'bg-amber-100 text-[#B45309]'
    },
    {
      id: 'PARENT',
      title: 'ผู้ปกครอง',
      subtitle: 'บัญชีเชื่อมโยงผู้ปกครองนักเรียน',
      count: categoryStats.PARENT,
      icon: HeartHandshake,
      accentBorder: 'border-purple-300 hover:border-purple-600',
      activeBg: 'bg-gradient-to-br from-purple-700 to-purple-900 text-white border-purple-700',
      iconBg: 'bg-purple-100 text-purple-800'
    },
    {
      id: 'OTHER',
      title: 'อื่นๆ',
      subtitle: 'ผู้ทรงคุณวุฒิ / คณะกรรมการ / EEC',
      count: categoryStats.OTHER,
      icon: Sparkles,
      accentBorder: 'border-slate-300 hover:border-slate-600',
      activeBg: 'bg-gradient-to-br from-slate-700 to-slate-900 text-white border-slate-800',
      iconBg: 'bg-slate-100 text-slate-700'
    }
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* Hidden input for quick row avatar upload */}
      <input
        ref={quickUploadInputRef}
        type="file"
        accept={AVATAR_FILE_ACCEPT}
        className="hidden"
        onChange={handleQuickAvatarFileSelected}
      />

      {/* =====================================================================
          1. ส่วน Dashboard สรุปยอดด้านบน (Executive Banner + 6 Clickable Category Cards)
         ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
        {/* Top Institutional Banner */}
        <div className="bg-gradient-to-r from-[#0F2C59] via-[#163A70] to-[#8B1E1E] text-white px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-400 text-[#0F2C59] text-xs font-extrabold mb-2 shadow-2xs">
              <Users className="w-4 h-4" />
              <span>TRCT Enterprise User Management • ระบบบริหารจัดการบัญชีผู้ใช้งานขนาดใหญ่</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              จัดการผู้ใช้งาน (User Management &amp; RBAC Directory)
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 mt-1">
              บริหารจัดการผู้บริหาร ครู เจ้าหน้าที่ นักเรียน/นักศึกษา (ปวช.1-3, ปวส.1-2) และผู้ปกครอง พร้อมระบบ Soft Delete &amp; กู้คืนข้อมูล (Recycle Bin)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectCategoryCard('ALL')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold border transition cursor-pointer flex items-center gap-1.5 ${
                categoryFilter === 'ALL' && !isTrashMode
                  ? 'bg-amber-400 text-[#0F2C59] border-amber-300 shadow-sm'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>แสดงทั้งหมด ({categoryStats.ALL} บัญชี)</span>
            </button>

            {canManageUsers && (
              <button
                type="button"
                onClick={onOpenCreateUserModal}
                className="px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs sm:text-sm font-extrabold shadow-sm transition flex items-center gap-2 whitespace-nowrap cursor-pointer border border-amber-300/40"
              >
                <UserPlus className="w-4 h-4" />
                <span>เพิ่มผู้ใช้งาน / ตั้งสิทธิ์ใหม่</span>
              </button>
            )}
          </div>
        </div>

        {/* 6 Clickable Summary Cards by Category */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-xs sm:text-sm font-extrabold text-[#0F2C59] flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#8B1E1E]" />
              <span>คลิกที่การ์ดเพื่อกรองตารางด้านล่างตามประเภทผู้ใช้งาน (คลิกซ้ำเพื่อดูทั้งหมด)</span>
            </div>
            {categoryFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => handleSelectCategoryCard('ALL')}
                className="text-xs font-extrabold text-[#8B1E1E] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>แสดงทุกประเภท ({categoryStats.ALL})</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 tabular-nums">
            {categoryCards.map((card) => {
              const Icon = card.icon;
              const isSelected = !isTrashMode && categoryFilter === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelectCategoryCard(card.id)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? `${card.activeBg} shadow-md scale-[1.01]`
                      : `bg-slate-50/70 hover:bg-white ${card.accentBorder} text-slate-900 shadow-2xs`
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-white/20 text-white' : card.iconBg
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                        isSelected
                          ? 'bg-amber-300 text-[#0F2C59]'
                          : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {isSelected ? 'กำลังกรอง' : 'คลิกกรอง'}
                    </span>
                  </div>
                  <div className="mt-3">
                    <div className="text-2xl font-extrabold font-mono leading-none">
                      {card.count.toLocaleString()}
                    </div>
                    <div
                      className={`text-xs font-extrabold mt-1.5 leading-snug ${
                        isSelected ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {card.title}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 truncate ${
                        isSelected ? 'text-slate-100' : 'text-slate-500'
                      }`}
                    >
                      {card.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* =====================================================================
              Accordion: สรุปจำนวนนักเรียนแยกตามระดับชั้นและห้องเรียน (ปวช.1-3, ปวส.1-2)
             ===================================================================== */}
          <div className="border border-[#0F2C59]/20 rounded-2xl overflow-hidden bg-slate-50/60">
            <button
              type="button"
              onClick={() => setIsStudentAccordionOpen((prev) => !prev)}
              className="w-full px-5 py-3.5 bg-gradient-to-r from-[#0F2C59]/10 via-white to-[#8B1E1E]/10 hover:from-[#0F2C59]/15 flex items-center justify-between gap-3 text-left transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0F2C59] text-amber-300 flex items-center justify-center shrink-0 shadow-2xs">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold text-[#0F2C59] flex items-center gap-2 flex-wrap">
                    <span>สรุปจำนวนนักเรียนแยกตามระดับชั้นและห้องเรียน</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#8B1E1E] text-white text-xs font-bold">
                      รวม {studentClassroomBreakdown.totalStudents.toLocaleString()} คน
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    แสดงยอดรวมแต่ละระดับชั้น (ปวช.1-3, ปวส.1-2) และแยกย่อยรายห้อง/สาขาวิชา คลิกปุ่มห้องเรียนเพื่อกรองดูรายชื่อนักเรียนทันที
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-xs font-extrabold text-[#0F2C59]">
                <span>{isStudentAccordionOpen ? 'พับเก็บ' : 'ขยายดูรายห้อง'}</span>
                {isStudentAccordionOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </div>
            </button>

            {isStudentAccordionOpen && (
              <div className="p-4 sm:p-5 border-t border-slate-200/80 space-y-4 bg-white">
                {/* Level Summary Pills (ปวช.1, ปวช.2, ปวช.3, ปวส.1, ปวส.2) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAccordionLevel('ALL');
                      setIsTrashMode(false);
                      setCategoryFilter('STUDENT');
                      setStudentLevelFilter('ALL');
                      setClassroomFilter('ALL');
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      selectedAccordionLevel === 'ALL' && categoryFilter === 'STUDENT' && studentLevelFilter === 'ALL'
                        ? 'bg-[#0F2C59] text-white border-[#0F2C59] shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="text-[11px] font-bold opacity-80">ทุกระดับชั้น (รวม)</div>
                    <div className="text-lg font-extrabold font-mono mt-0.5">
                      {studentClassroomBreakdown.totalStudents} คน
                    </div>
                  </button>

                  {studentClassroomBreakdown.levels.map((lvlItem) => {
                    const isActiveLevel =
                      selectedAccordionLevel === lvlItem.level ||
                      studentLevelFilter === lvlItem.level;
                    return (
                      <button
                        key={lvlItem.level}
                        type="button"
                        onClick={() => {
                          setSelectedAccordionLevel(
                            selectedAccordionLevel === lvlItem.level ? 'ALL' : lvlItem.level
                          );
                          setIsTrashMode(false);
                          setCategoryFilter('STUDENT');
                          setStudentLevelFilter(lvlItem.level);
                          setClassroomFilter('ALL');
                        }}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          isActiveLevel
                            ? 'bg-[#8B1E1E] text-white border-[#8B1E1E] shadow-xs'
                            : 'bg-amber-50/50 hover:bg-amber-50 border-amber-200 text-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold">{lvlItem.level}</span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isActiveLevel
                                ? 'bg-amber-300 text-[#0F2C59]'
                                : 'bg-white text-slate-600 border border-slate-200'
                            }`}
                          >
                            {lvlItem.rooms.length} ห้อง
                          </span>
                        </div>
                        <div className="text-lg font-extrabold font-mono mt-0.5">
                          {lvlItem.totalCount} คน
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Classroom Breakdown Grid per Level */}
                <div className="space-y-3">
                  {studentClassroomBreakdown.levels
                    .filter(
                      (lvlItem) =>
                        selectedAccordionLevel === 'ALL' ||
                        lvlItem.level === selectedAccordionLevel
                    )
                    .map((lvlItem) => (
                      <div
                        key={lvlItem.level}
                        className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5"
                      >
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="text-xs font-extrabold text-[#0F2C59] flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-[#0F2C59] text-amber-300">
                              ระดับชั้น {lvlItem.level}
                            </span>
                            <span>
                              ยอดรวม {lvlItem.totalCount} คน ({lvlItem.rooms.length} ห้องเรียน/สาขาวิชา)
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                          {lvlItem.rooms.map((rm) => {
                            const isSelectedRoom =
                              !isTrashMode &&
                              categoryFilter === 'STUDENT' &&
                              classroomFilter === rm.room_key;
                            return (
                              <div
                                key={rm.room_key}
                                className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition ${
                                  isSelectedRoom
                                    ? 'bg-[#0F2C59] text-white border-[#0F2C59] shadow-xs'
                                    : 'bg-white border-slate-200 text-slate-800 hover:border-[#0F2C59]/50'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-extrabold truncate">
                                    {rm.room_key}
                                  </div>
                                  <div
                                    className={`text-[11px] font-bold ${
                                      isSelectedRoom ? 'text-amber-300' : 'text-slate-500'
                                    }`}
                                  >
                                    จำนวน {rm.count} คน
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleFilterByClassroom(lvlItem.level, rm.room_key)
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold shrink-0 transition cursor-pointer ${
                                    isSelectedRoom
                                      ? 'bg-amber-400 text-[#0F2C59]'
                                      : 'bg-[#0F2C59] hover:bg-[#193d75] text-white'
                                  }`}
                                >
                                  {isSelectedRoom ? 'กำลังแสดง' : 'ดูรายชื่อ'}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          2. ระบบค้นหา ตัวกรองหลายเงื่อนไข ปุ่มถังขยะ (Trash) และตารางผู้ใช้งานพร้อม Pagination
         ===================================================================== */}
      <div
        ref={tableSectionRef}
        className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden"
      >
        {/* Top Search & Multi-Filter Bar */}
        <div className="p-5 border-b border-slate-200 bg-slate-50/70 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Box + "ค้นหา" (#0F2C59) + "ล้างตัวกรอง" */}
            <form
              onSubmit={handleExecuteSearch}
              className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-3xl"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="ค้นหาชื่อ, นามสกุล, Username, รหัสนักเรียน หรือตำแหน่ง..."
                  className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setAppliedSearch('');
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs sm:text-sm font-extrabold shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-4 h-4 text-amber-300" />
                  <span>ค้นหา</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearAllFilters}
                  className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-rose-50 text-slate-700 hover:text-[#8B1E1E] border border-slate-300 hover:border-[#8B1E1E]/40 text-xs sm:text-sm font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FilterX className="w-4 h-4 text-[#8B1E1E]" />
                  <span>ล้างตัวกรอง</span>
                </button>
              </div>
            </form>

            {/* Right Toolbar: Trash / Recycle Bin Toggle Button with Badge */}
            <div className="flex items-center gap-2.5 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => {
                  setIsTrashMode((prev) => !prev);
                  setCurrentPage(1);
                }}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold border transition inline-flex items-center gap-2 cursor-pointer ${
                  isTrashMode
                    ? 'bg-[#8B1E1E] text-white border-[#8B1E1E] shadow-sm'
                    : 'bg-white hover:bg-rose-50 text-[#8B1E1E] border-[#8B1E1E]/30'
                }`}
              >
                <Trash2 className="w-4 h-4" />
                <span>ถังขยะ / กู้คืนข้อมูล (Trash)</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                    isTrashMode
                      ? 'bg-amber-300 text-[#0F2C59]'
                      : trashedUsers.length > 0
                      ? 'bg-[#8B1E1E] text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {trashedUsers.length}
                </span>
              </button>
            </div>
          </div>

          {/* Multi-Condition Filter Row: ประเภทผู้ใช้งาน, กลุ่มงาน, ระดับชั้น/ห้องเรียน (แสดงเมื่อเลือกนักเรียน), และสถานะบัญชี */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 pt-2 border-t border-slate-200/70">
            {/* 1. ประเภทผู้ใช้งาน */}
            <div>
              <label className="block text-[11px] font-extrabold text-slate-600 mb-1">
                ประเภทผู้ใช้งาน
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  const nextCat = e.target.value as UserCategoryType;
                  setCategoryFilter(nextCat);
                  if (nextCat !== 'STUDENT') {
                    setStudentLevelFilter('ALL');
                    setClassroomFilter('ALL');
                  }
                }}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 font-bold focus:outline-none focus:border-[#0F2C59]"
              >
                <option value="ALL">ทุกประเภทผู้ใช้งาน ({categoryStats.ALL})</option>
                <option value="EXECUTIVE">ผู้บริหาร / หัวหน้ากลุ่มงาน ({categoryStats.EXECUTIVE})</option>
                <option value="TEACHER">ครู / อาจารย์ ({categoryStats.TEACHER})</option>
                <option value="STAFF">เจ้าหน้าที่ ({categoryStats.STAFF})</option>
                <option value="STUDENT">นักเรียน / นักศึกษา ({categoryStats.STUDENT})</option>
                <option value="PARENT">ผู้ปกครอง ({categoryStats.PARENT})</option>
                <option value="OTHER">อื่นๆ ({categoryStats.OTHER})</option>
              </select>
            </div>

            {/* 2. กลุ่มงาน */}
            <div>
              <label className="block text-[11px] font-extrabold text-slate-600 mb-1">
                กลุ่มงานที่สังกัด
              </label>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 font-bold focus:outline-none focus:border-[#0F2C59]"
              >
                <option value="ALL">ทุกกลุ่มงาน ({departments.length})</option>
                <option value="CENTRAL">ส่วนกลาง / ผู้บริหารสถานศึกษา</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    [{d.code}] {d.name_th}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. ระดับชั้น & ห้องเรียน (แสดงเมื่อเลือกนักเรียน หรือมีการกรองระดับชั้น) */}
            {(categoryFilter === 'STUDENT' ||
              studentLevelFilter !== 'ALL' ||
              classroomFilter !== 'ALL') && (
              <>
                <div>
                  <label className="block text-[11px] font-extrabold text-[#8B1E1E] mb-1">
                    ระดับชั้นเรียน (ปวช.1-3 / ปวส.1-2)
                  </label>
                  <select
                    value={studentLevelFilter}
                    onChange={(e) => {
                      setStudentLevelFilter(e.target.value as StudentLevelFilter);
                      setClassroomFilter('ALL');
                    }}
                    className="w-full px-3 py-2 bg-amber-50/60 border border-amber-300 rounded-xl text-xs text-slate-900 font-extrabold focus:outline-none focus:border-[#8B1E1E]"
                  >
                    <option value="ALL">ทุกระดับชั้น (ปวช.1-3, ปวส.1-2)</option>
                    <option value="ปวช.1">ปวช.1</option>
                    <option value="ปวช.2">ปวช.2</option>
                    <option value="ปวช.3">ปวช.3</option>
                    <option value="ปวส.1">ปวส.1</option>
                    <option value="ปวส.2">ปวส.2</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-[#8B1E1E] mb-1">
                    ห้องเรียน / สาขาวิชา
                  </label>
                  <select
                    value={classroomFilter}
                    onChange={(e) => setClassroomFilter(e.target.value)}
                    className="w-full px-3 py-2 bg-amber-50/60 border border-amber-300 rounded-xl text-xs text-slate-900 font-extrabold focus:outline-none focus:border-[#8B1E1E]"
                  >
                    <option value="ALL">ทุกห้องเรียน / ทุกสาขาวิชา ({availableClassroomOptions.length} ห้อง)</option>
                    {availableClassroomOptions.map((rm) => (
                      <option key={rm} value={rm}>
                        {rm}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* 4. สถานะบัญชี */}
            <div>
              <label className="block text-[11px] font-extrabold text-slate-600 mb-1">
                สถานะบัญชี
              </label>
              <select
                value={accountStatusFilter}
                disabled={isTrashMode}
                onChange={(e) =>
                  setAccountStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'SUSPENDED')
                }
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 font-bold focus:outline-none focus:border-[#0F2C59] disabled:opacity-50"
              >
                <option value="ALL">ทุกสถานะบัญชี</option>
                <option value="ACTIVE">ใช้งานปกติ (Active)</option>
                <option value="SUSPENDED">ระงับชั่วคราว (Suspended)</option>
              </select>
            </div>
          </div>

          {/* Trash Mode Banner */}
          {isTrashMode && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-[#8B1E1E]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-[#8B1E1E] font-bold">
                <ArchiveRestore className="w-5 h-5 shrink-0" />
                <div>
                  <span className="font-extrabold">โหมดถังขยะและกู้คืนข้อมูล (Soft Delete Recycle Bin):</span>{' '}
                  แสดงรายชื่อผู้ใช้งานที่ถูกตั้งค่า <code className="font-mono">status = &apos;deleted&apos;</code> และบันทึกเวลา <code className="font-mono">deleted_at</code> ในฐานข้อมูล สามารถกดปุ่มสีเขียว &ldquo;กู้คืน (Restore)&rdquo; เพื่อนำกลับไปใช้งานปกติได้ทันที
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTrashMode(false)}
                className="px-3.5 py-1.5 rounded-xl bg-[#0F2C59] text-white text-xs font-extrabold shrink-0 cursor-pointer"
              >
                กลับสู่ตารางผู้ใช้งานปกติ
              </button>
            </div>
          )}
        </div>

        {/* Top Pagination & Page Size Selector Bar */}
        <div className="px-5 py-3 bg-white border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div className="font-bold text-slate-800">
            {filteredUsers.length === 0 ? (
              <span>ไม่พบรายการที่ตรงกับเงื่อนไข</span>
            ) : (
              <span>
                แสดงรายการที่{' '}
                <strong className="text-[#0F2C59]">
                  {(safeCurrentPage - 1) * pageSize + 1}
                </strong>{' '}
                -{' '}
                <strong className="text-[#0F2C59]">
                  {Math.min(safeCurrentPage * pageSize, filteredUsers.length)}
                </strong>{' '}
                จากทั้งหมด{' '}
                <strong className="text-[#8B1E1E]">
                  {filteredUsers.length.toLocaleString()}
                </strong>{' '}
                รายการ
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-600">แสดงต่อหน้า:</span>
              {([20, 50, 100] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    setPageSize(sz);
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-extrabold text-xs border transition cursor-pointer ${
                    pageSize === sz
                      ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {sz}
                </button>
              ))}
              <span className="text-slate-500">รายการ</span>
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-[#0F2C59]/5 border-b border-slate-200 text-[#0F2C59] uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4 font-extrabold">ผู้ใช้งาน / รูปโปรไฟล์ / รหัส</th>
                <th className="py-3.5 px-4 font-extrabold">ประเภทผู้ใช้งาน</th>
                <th className="py-3.5 px-4 font-extrabold">ตำแหน่ง / ระดับชั้น-ห้องเรียน</th>
                <th className="py-3.5 px-4 font-extrabold">กลุ่มงานที่สังกัด</th>
                <th className="py-3.5 px-4 font-extrabold text-center">
                  {isTrashMode ? 'วันเวลาที่ลบ (deleted_at)' : 'สถานะบัญชี'}
                </th>
                <th className="py-3.5 px-4 font-extrabold text-right">
                  {isTrashMode ? 'กู้คืนข้อมูล (Restore)' : 'จัดการข้อมูล / ลบ (Soft Delete)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-slate-500">
                    {isTrashMode
                      ? 'ไม่มีรายการผู้ใช้งานในถังขยะ (Trash ว่างเปล่า)'
                      : 'ไม่พบรายชื่อผู้ใช้งานที่ตรงกับเงื่อนไขการค้นหาและตัวกรอง'}
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  const dept = u.department_id ? deptById.get(u.department_id) : null;
                  const role = roleById.get(u.role_id);
                  const isSelf = currentUser?.id === u.id;
                  const canEditThisUser = canUserUploadAvatarForUser(currentUser, u.id);
                  const isUploadingRow = quickUploadingUserId === u.id;
                  const cat = classifyUserCategory(u);
                  const catInfo = getCategoryLabelAndBadge(cat);

                  return (
                    <tr
                      key={u.id}
                      className={`transition ${
                        isTrashMode ? 'bg-rose-50/20 hover:bg-rose-50/50' : 'hover:bg-sky-50/40'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            onClick={() =>
                              !isTrashMode && canEditThisUser && handleTriggerQuickAvatarUpload(u)
                            }
                            className={`relative w-11 h-12 rounded-xl overflow-hidden bg-gradient-to-br from-[#0F2C59] to-[#8B1E1E] text-white font-bold flex items-center justify-center text-xs shrink-0 border border-slate-200 shadow-2xs ${
                              !isTrashMode && canEditThisUser ? 'cursor-pointer group' : ''
                            }`}
                            title={
                              !isTrashMode && canEditThisUser
                                ? 'คลิกเพื่ออัปโหลดรูปถ่ายโปรไฟล์ (.jpg, .png, .webp)'
                                : u.full_name
                            }
                          >
                            <AvatarImage
                              src={u.avatar_url}
                              alt={u.full_name}
                              initials={u.full_name.slice(0, 2)}
                              imgClassName="w-full h-full object-cover bg-white"
                              fallbackClassName="w-full h-full flex items-center justify-center text-sm font-bold text-white"
                            />
                            {!isTrashMode && canEditThisUser && (
                              <span className="absolute -bottom-0.5 -right-0.5 bg-[#0F2C59] text-amber-300 p-0.5 rounded-tl-md shadow">
                                <Camera className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap text-xs sm:text-sm">
                              <span>{u.full_name}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-[#0F2C59] text-[10px] font-extrabold">
                                  คุณ
                                </span>
                              )}
                              {u.student_code && (
                                <span className="px-2 py-0.5 rounded-md bg-[#0F2C59]/10 text-[#0F2C59] font-mono text-[10px] font-extrabold">
                                  รหัส: {u.student_code}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono truncate">
                              @{u.username} • {u.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-extrabold text-[11px] whitespace-nowrap ${catInfo.badgeClass}`}
                        >
                          <span>{catInfo.label}</span>
                        </span>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          สิทธิ์: {role?.name_th || u.role_code}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">{u.position_title || '-'}</div>
                        {u.classroom_name && (
                          <div className="text-[11px] font-bold text-[#8B1E1E] mt-0.5">
                            ห้องเรียน: {u.classroom_name}
                          </div>
                        )}
                        {u.phone && (
                          <div className="text-[11px] text-slate-500 font-mono">{u.phone}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {dept ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 font-bold">
                            <Building2 className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                            <span>{dept.name_th}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 font-semibold">
                            ส่วนกลาง / ผู้บริหารสถานศึกษา
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {isTrashMode ? (
                          <div className="inline-flex flex-col items-center gap-0.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-[#8B1E1E] border border-rose-300 font-extrabold text-[11px]">
                              <Clock className="w-3 h-3" />
                              <span>{formatThaiDateTime(u.deleted_at)}</span>
                            </span>
                            <span className="text-[10px] font-mono text-rose-700">
                              status = &apos;deleted&apos;
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!canManageUsers || isSelf}
                            onClick={() => handleToggleActive(u)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-bold transition whitespace-nowrap disabled:cursor-default ${
                              u.is_active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                            }`}
                          >
                            {u.is_active ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>ใช้งานปกติ</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" />
                                <span>ระงับชั่วคราว</span>
                              </>
                            )}
                          </button>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {isTrashMode ? (
                          <button
                            type="button"
                            disabled={!canManageUsers || restoringUserId === u.id}
                            onClick={() => handleRestoreUser(u)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-2xs transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <ArchiveRestore className="w-4 h-4" />
                            <span>
                              {restoringUserId === u.id ? 'กำลังกู้คืน...' : 'กู้คืน (Restore)'}
                            </span>
                          </button>
                        ) : canEditThisUser ? (
                          <div className="inline-flex items-center gap-1.5 justify-end flex-wrap">
                            <button
                              type="button"
                              disabled={isUploadingRow}
                              onClick={() => handleTriggerQuickAvatarUpload(u)}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0F2C59] border border-sky-200 font-bold transition inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-50"
                              title="อัปโหลดรูปโปรไฟล์"
                            >
                              <Upload className="w-3.5 h-3.5 text-[#0F2C59]" />
                              <span>{isUploadingRow ? 'อัปโหลด...' : 'อัปโหลดรูป'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 font-bold transition inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>แก้ไข</span>
                            </button>

                            {canManageUsers && !isSelf && (
                              <button
                                type="button"
                                onClick={() => setSoftDeleteTargetUser(u)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-[#8B1E1E] text-[#8B1E1E] hover:text-white border border-rose-200 hover:border-[#8B1E1E] transition cursor-pointer"
                                title="ลบข้อมูลแบบ Soft Delete (ย้ายไปถังขยะ)"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">ไม่มีสิทธิ์แก้ไข</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Pagination Bar */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs font-bold text-slate-600">
            หน้า <span className="text-[#0F2C59] font-extrabold">{safeCurrentPage}</span> จากทั้งหมด{' '}
            <span className="text-[#0F2C59] font-extrabold">{totalPages}</span> หน้า (แสดงหน้าละ{' '}
            {pageSize} รายการ)
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage(1)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              หน้าแรก
            </button>
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {Array.from({ length: Math.min(5, totalPages) }, (_, idx) => {
              let pageNum = idx + 1;
              if (totalPages > 5 && safeCurrentPage > 3) {
                pageNum = Math.min(totalPages - 4 + idx, safeCurrentPage - 2 + idx);
              }
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                    safeCurrentPage === pageNum
                      ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                      : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage(totalPages)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              หน้าสุดท้าย
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          3. Modal ยืนยันการลบข้อมูลแบบ Soft Delete (อัปเดต deleted_at & status = 'deleted')
         ===================================================================== */}
      {softDeleteTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-100 text-[#8B1E1E] flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  ยืนยันการลบผู้ใช้งาน (Soft Delete)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  ระบบจะย้ายผู้ใช้งานไปที่ <strong>ถังขยะ (Recycle Bin)</strong> โดยอัปเดตฟิลด์{' '}
                  <code className="font-mono text-[#8B1E1E]">deleted_at</code> และ{' '}
                  <code className="font-mono text-[#8B1E1E]">status = &apos;deleted&apos;</code> ใน Supabase PostgreSQL แทนการลบจริง
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-extrabold text-slate-900 text-sm">
                {softDeleteTargetUser.full_name}
              </div>
              <div className="text-slate-600">{softDeleteTargetUser.position_title}</div>
              <div className="text-slate-500 font-mono">
                @{softDeleteTargetUser.username} • {softDeleteTargetUser.email}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isProcessingSoftDelete}
                onClick={() => setSoftDeleteTargetUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isProcessingSoftDelete}
                onClick={handleConfirmSoftDeleteUser}
                className="px-5 py-2 rounded-xl bg-[#8B1E1E] hover:bg-rose-800 text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {isProcessingSoftDelete ? 'กำลังย้ายไปถังขยะ...' : 'ยืนยันลบ (ย้ายไปถังขยะ)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          4. Edit User Info, Role, Department & Direct Avatar Upload Modal
         ===================================================================== */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-[#0F2C59] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-extrabold text-base">
                  แก้ไขข้อมูลผู้ใช้งานและรูปถ่ายโปรไฟล์: {editingUser.full_name}
                </h3>
                <p className="text-xs text-slate-200 font-mono">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-slate-200 hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 overflow-y-auto">
              {editError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              {/* Direct Web Upload Profile Photo Section */}
              <div className="p-3.5 bg-sky-50/60 border border-sky-200 rounded-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    onClick={() => modalAvatarInputRef.current?.click()}
                    className="w-16 h-20 rounded-xl overflow-hidden bg-gradient-to-br from-[#0F2C59] to-[#8B1E1E] text-white font-bold text-base flex items-center justify-center border-2 border-white shadow-sm shrink-0 cursor-pointer"
                    title="คลิกเพื่ออัปโหลดรูปถ่ายโปรไฟล์"
                  >
                    <AvatarImage
                      src={editAvatarUrl}
                      alt={editFullName}
                      initials={(editFullName || editingUser.full_name).slice(0, 2)}
                      imgClassName="w-full h-full object-cover bg-white"
                      fallbackClassName="w-full h-full flex items-center justify-center text-base font-bold text-white"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900">
                      รูปถ่ายโปรไฟล์ (Supabase Storage)
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      รองรับไฟล์ .jpg, .png, .webp ปรับขนาดอัตโนมัติและบันทึกเข้า Bucket{' '}
                      <code className="font-mono text-[#0F2C59]">college-assets/avatars/</code>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={modalAvatarInputRef}
                    type="file"
                    accept={AVATAR_FILE_ACCEPT}
                    className="hidden"
                    onChange={handleModalAvatarFileSelected}
                  />
                  <button
                    type="button"
                    disabled={uploadingModalAvatar}
                    onClick={() => modalAvatarInputRef.current?.click()}
                    className="px-3 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingModalAvatar ? 'กำลังอัปโหลด...' : 'อัปโหลดรูป'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์โทรศัพท์</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ตำแหน่ง / รายละเอียดผู้ใช้งาน
                </label>
                <input
                  type="text"
                  value={editPosition}
                  onChange={(e) => setEditPosition(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white"
                />
              </div>

              {(editingUser.role_code === 'STUDENT' || editStudentCode) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      รหัสนักเรียน
                    </label>
                    <input
                      type="text"
                      value={editStudentCode}
                      onChange={(e) => setEditStudentCode(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      ระดับชั้น
                    </label>
                    <select
                      value={editLevelGrade}
                      onChange={(e) => setEditLevelGrade(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="">-- ระบุระดับชั้น --</option>
                      <option value="ปวช.1">ปวช.1</option>
                      <option value="ปวช.2">ปวช.2</option>
                      <option value="ปวช.3">ปวช.3</option>
                      <option value="ปวส.1">ปวส.1</option>
                      <option value="ปวส.2">ปวส.2</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      ห้องเรียน/สาขา
                    </label>
                    <input
                      type="text"
                      value={editClassroomName}
                      onChange={(e) => setEditClassroomName(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              )}

              {canManageUsers && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      กำหนดระดับสิทธิ์ (Role)
                    </label>
                    <select
                      value={editRoleId}
                      onChange={(e) => setEditRoleId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white"
                    >
                      {(() => {
                        const baseList = isSuperAdmin
                          ? [...roles]
                          : roles.filter((r) => r.code !== 'SUPER_ADMIN');
                        const requiredOversightRoles: Role[] = [
                          {
                            id: 'role-pao-education',
                            code: 'PAO_EDUCATION',
                            name_th: 'กองการศึกษา ศาสนา และวัฒนธรรม (หน่วยงานต้นสังกัด • Read-Only)',
                            name_en: 'PAO Bureau of Education, Religion and Culture (Read-Only)',
                            tier_level: 2,
                            description: 'สิทธิ์ผู้บริหารหน่วยงานต้นสังกัด (Read-Only)',
                          },
                          {
                            id: 'role-pao-strategy',
                            code: 'PAO_STRATEGY',
                            name_th: 'สำนักยุทธศาสตร์และงบประมาณ (หน่วยงานต้นสังกัด • Read-Only)',
                            name_en: 'PAO Bureau of Strategy and Budget (Read-Only)',
                            tier_level: 2,
                            description: 'สิทธิ์ผู้บริหารหน่วยงานต้นสังกัด (Read-Only)',
                          },
                        ];
                        for (const reqRole of requiredOversightRoles) {
                          if (!baseList.some((r) => r.code === reqRole.code || r.id === reqRole.id)) {
                            baseList.push(reqRole);
                          }
                        }
                        return baseList.map((r) => (
                          <option key={r.id} value={r.id}>
                            [ระดับ {r.tier_level}] {r.name_th}
                          </option>
                        ));
                      })()}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      กำหนดกลุ่มงานที่สังกัด
                    </label>
                    <select
                      value={editDeptId}
                      onChange={(e) => setEditDeptId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white"
                    >
                      <option value="">-- ส่วนกลาง / ไม่ระบุกลุ่มงาน --</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          [{d.code}] {d.name_th}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  รีเซ็ตรหัสผ่านใหม่ (เว้นว่างไว้หากไม่ต้องการเปลี่ยน)
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    minLength={6}
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านใหม่อย่างน้อย 6 ตัวอักษร"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white font-mono"
                  />
                </div>
              </div>

              {canManageUsers && (
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    disabled={currentUser?.id === editingUser.id}
                    className="rounded border-slate-300 text-[#0F2C59]"
                  />
                  <span>เปิดใช้งานบัญชีนี้ (Active Account)</span>
                </label>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || uploadingModalAvatar}
                  className="px-5 py-2 text-xs font-extrabold rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white shadow-sm transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-amber-300" />
                  <span>{savingEdit ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
