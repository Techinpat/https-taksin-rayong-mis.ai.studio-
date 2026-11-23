import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Car,
  RefreshCw,
  ExternalLink,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Globe,
  ShieldCheck,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  FolderKanban,
  Search,
  Eye,
  Save,
  X,
  Sparkles,
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView';

export interface ExternalAppModuleItem {
  id: string;
  title: string;
  short_label: string;
  group_name: string;
  target_url: string;
  allowed_roles: string[];
  description?: string;
  is_system_default?: boolean;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export const EXTERNAL_MODULES_LOCAL_STORAGE_KEY = 'trct_dynamic_external_modules_v1';

export const DEFAULT_CENTRAL_VEHICLE_URL =
  'https://script.google.com/macros/s/AKfycbzhRWc6EMT0o-cQRlJPVAW4isJwV0hP35e1FEpj6lS8Gntflu8bd3ohB5DVgkNzl5sn/exec';

export const DEFAULT_EXTERNAL_MODULES_LIST: ExternalAppModuleItem[] = [
  {
    id: 'central_vehicle_management',
    title: 'ระบบบริหารจัดการรถยนต์ส่วนกลาง (กลุ่มงานบริหารทรัพยากร)',
    short_label: 'ระบบบริหารจัดการรถยนต์ส่วนกลาง',
    group_name: 'กลุ่มงานบริหารทรัพยากร',
    target_url: DEFAULT_CENTRAL_VEHICLE_URL,
    allowed_roles: [
      'SUPER_ADMIN',
      'DEPUTY_ADMIN',
      'DEPARTMENT_ADMIN',
      'MODULE_LEAD',
      'STAFF',
      'TEACHER',
    ],
    description:
      'ระบบบริหารจัดการรถยนต์ส่วนกลาง ขออนุมัติใช้รถราชการ ตรวจสอบตารางเดินรถ และพิมพ์ใบขออนุญาตใช้รถยนต์ส่วนกลาง',
    is_system_default: true,
    created_by_name: 'ผู้ดูแลระบบสูงสุด (System Default)',
    created_at: '2025-05-01T08:00:00.000Z',
    updated_at: '2025-05-01T08:00:00.000Z',
  },
];

export const SIDEBAR_GROUP_OPTIONS: string[] = [
  'กลุ่มงานบริหารทรัพยากร',
  'กลุ่มงานบริหารทรัพยากร / งานบุคคล',
  'กลุ่มงานแผนงานและงบประมาณ',
  'กลุ่มงานวิชาการ',
  'กลุ่มงานพัฒนานักเรียน นักศึกษา',
  'กลุ่มงานกิจการนักเรียน / บริหารทั่วไป',
  'ดูแลผู้เรียนและความปลอดภัย',
  'บริการกลางและสื่อสารองค์กร',
  'ปฏิบัติการหลัก',
  'โครงสร้างและบุคลากร',
  'ข้อมูลองค์กรและสถิติประจำปี',
  'ระบบและบัญชีผู้ใช้',
];

export const ROLE_PERMISSION_OPTIONS: {
  code: string;
  label: string;
  badgeColor: string;
}[] = [
  {
    code: 'SUPER_ADMIN',
    label: 'แอดมินหลัก (Super Admin)',
    badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  {
    code: 'DEPUTY_ADMIN',
    label: 'แอดมินรอง / รองผู้อำนวยการ (Deputy Admin)',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  {
    code: 'DEPARTMENT_ADMIN',
    label: 'หัวหน้ากลุ่มงาน / หัวหน้าแผนก (Department Admin)',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  {
    code: 'STAFF',
    label: 'เจ้าหน้าที่ / บุคลากรสายสนับสนุน (Staff)',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  {
    code: 'TEACHER',
    label: 'ครูผู้สอน / ครูที่ปรึกษา (Teacher)',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  {
    code: 'STUDENT',
    label: 'นักเรียน / นักศึกษา (Student)',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
  },
  {
    code: 'PARENT',
    label: 'ผู้ปกครอง (Parent)',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
  },
];

export function loadExternalModulesFromLocal(): ExternalAppModuleItem[] {
  try {
    const raw = window.localStorage.getItem(EXTERNAL_MODULES_LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hasDefault = parsed.some(
          (m: ExternalAppModuleItem) => m.id === 'central_vehicle_management'
        );
        if (!hasDefault) {
          return [DEFAULT_EXTERNAL_MODULES_LIST[0], ...parsed];
        }
        return parsed;
      }
    }
  } catch {
    // ignore storage read error
  }
  return DEFAULT_EXTERNAL_MODULES_LIST;
}

export function saveExternalModulesToLocal(items: ExternalAppModuleItem[]): void {
  try {
    window.localStorage.setItem(
      EXTERNAL_MODULES_LOCAL_STORAGE_KEY,
      JSON.stringify(items)
    );
  } catch {
    // ignore storage write error
  }
}

// =============================================================================
// 1. Standardized Full-Screen iFrame Viewer Component (Template สำหรับระบบงานภายนอก)
// =============================================================================
interface ExternalAppIframeViewProps {
  moduleItem: ExternalAppModuleItem;
  currentUser: EnrichedAuthUser;
  onManageExternalModules?: () => void;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

export const ExternalAppIframeView: React.FC<ExternalAppIframeViewProps> = ({
  moduleItem,
  currentUser,
  onManageExternalModules,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [iframeKey, setIframeKey] = useState<number>(0);
  const [isIframeLoading, setIsIframeLoading] = useState<boolean>(true);
  const [isExpandedOverlay, setIsExpandedOverlay] = useState<boolean>(false);

  useEffect(() => {
    setIsIframeLoading(true);
  }, [moduleItem.id, moduleItem.target_url, iframeKey]);

  const handleReloadIframe = useCallback(() => {
    setIsIframeLoading(true);
    setIframeKey((prev) => prev + 1);
    onShowToast?.(`รีเฟรชหน้าจอ "${moduleItem.short_label || moduleItem.title}" เรียบร้อยแล้ว`, 'success');
  }, [moduleItem.short_label, moduleItem.title, onShowToast]);

  const canManage =
    currentUser.role_code === 'SUPER_ADMIN' ||
    currentUser.role_code === 'DEPUTY_ADMIN';

  const displayTitle = useMemo(() => {
    if (moduleItem.id === 'central_vehicle_management') {
      return 'ระบบบริหารจัดการรถยนต์ส่วนกลาง (กลุ่มงานบริหารทรัพยากร)';
    }
    if (moduleItem.title.includes(moduleItem.group_name)) {
      return moduleItem.title;
    }
    return `${moduleItem.title} (${moduleItem.group_name})`;
  }, [moduleItem]);

  return (
    <div
      className={
        isExpandedOverlay
          ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col w-screen h-dvh overflow-hidden'
          : 'flex-1 flex flex-col w-full h-full min-h-[calc(100dvh-76px)] bg-white overflow-hidden'
      }
    >
      {/* Compact Top Toolbar (แถบเครื่องมือเล็กๆ ด้านบน) */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 shadow-2xs z-10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-xs">
            {moduleItem.id === 'central_vehicle_management' ? (
              <Car className="w-4 h-4" />
            ) : (
              <Globe className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                {displayTitle}
              </h1>
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                เชื่อมต่อเว็บแอปพลิเคชันภายนอก (Live iFrame)
              </span>
            </div>
          </div>
        </div>

        {/* Toolbar Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
          <button
            type="button"
            onClick={handleReloadIframe}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-extrabold bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 flex items-center gap-1.5 transition cursor-pointer"
            title="รีเฟรชหน้าจอระบบงานภายนอก"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-emerald-700 ${
                isIframeLoading ? 'animate-spin' : ''
              }`}
            />
            <span>รีเฟรชหน้าจอ (Reload)</span>
          </button>

          <a
            href={moduleItem.target_url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#0F2C59] hover:bg-slate-800 text-white flex items-center gap-1.5 transition shadow-xs cursor-pointer"
            title="เปิดเต็มหน้าจอในแท็บใหม่เพื่อความสะดวกในการสั่งพิมพ์ใบขอใช้รถหรือเอกสารราชการ"
          >
            <ExternalLink className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>เปิดเต็มหน้าจอในแท็บใหม่ (Open Fullscreen)</span>
          </a>

          <button
            type="button"
            onClick={() => setIsExpandedOverlay((prev) => !prev)}
            className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 items-center gap-1 transition cursor-pointer"
            title={isExpandedOverlay ? 'ย่อกลับสู่หน้าจอปกติ' : 'ขยายเต็มหน้าจอปัจจุบัน'}
          >
            {isExpandedOverlay ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">ย่อหน้าจอ</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">ขยายเต็มจอ</span>
              </>
            )}
          </button>

          {canManage && onManageExternalModules && (
            <button
              type="button"
              onClick={onManageExternalModules}
              className="hidden xl:inline-flex px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 items-center gap-1 transition cursor-pointer"
              title="ตั้งค่าหรือเพิ่มลิงก์ระบบงานภายนอก"
            >
              <FolderKanban className="w-3.5 h-3.5 text-amber-700" />
              <span>จัดการลิงก์ภายนอก</span>
            </button>
          )}
        </div>
      </div>

      {/* Full-Screen Borderless iFrame Container (100vh minus Header, width 100%, border 0) */}
      <div className="relative flex-1 w-full h-full bg-slate-50 overflow-hidden flex flex-col">
        {isIframeLoading && (
          <div className="absolute inset-x-0 top-0 z-10 bg-emerald-50/90 border-b border-emerald-200 px-4 py-1.5 flex items-center justify-center gap-2 text-xs font-bold text-emerald-900">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-700" />
            <span>กำลังโหลดหน้าจอระบบ "{moduleItem.short_label || moduleItem.title}"...</span>
          </div>
        )}

        <iframe
          key={`${moduleItem.id}-${iframeKey}`}
          src={moduleItem.target_url}
          title={displayTitle}
          onLoad={() => setIsIframeLoading(false)}
          className="w-full flex-1 border-0 bg-white"
          style={{
            width: '100%',
            height: isExpandedOverlay ? 'calc(100dvh - 48px)' : 'calc(100dvh - 122px)',
            border: 'none',
          }}
          allow="geolocation; microphone; camera; clipboard-read; clipboard-write; fullscreen"
        />
      </div>
    </div>
  );
};

// =============================================================================
// 2. Dynamic External Apps Manager View (สำหรับแอดมินหลัก และ แอดมินรอง)
// =============================================================================
interface ExternalModulesManagerViewProps {
  currentUser: EnrichedAuthUser;
  externalModules: ExternalAppModuleItem[];
  onExternalModulesUpdated: (modules: ExternalAppModuleItem[]) => void;
  onOpenExternalModule: (moduleId: string) => void;
  onShowToast: (message: string, type?: 'success' | 'error') => void;
}

export const ExternalModulesManagerView: React.FC<ExternalModulesManagerViewProps> = ({
  currentUser,
  externalModules,
  onExternalModulesUpdated,
  onOpenExternalModule,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState<string>('');
  const [groupInput, setGroupInput] = useState<string>('กลุ่มงานบริหารทรัพยากร');
  const [urlInput, setUrlInput] = useState<string>('');
  const [descriptionInput, setDescriptionInput] = useState<string>('');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([
    'SUPER_ADMIN',
    'DEPUTY_ADMIN',
    'DEPARTMENT_ADMIN',
    'STAFF',
    'TEACHER',
  ]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('ALL');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const canManage =
    currentUser.role_code === 'SUPER_ADMIN' ||
    currentUser.role_code === 'DEPUTY_ADMIN';

  const resetForm = useCallback(() => {
    setEditingId(null);
    setTitleInput('');
    setGroupInput('กลุ่มงานบริหารทรัพยากร');
    setUrlInput('');
    setDescriptionInput('');
    setSelectedRoles([
      'SUPER_ADMIN',
      'DEPUTY_ADMIN',
      'DEPARTMENT_ADMIN',
      'STAFF',
      'TEACHER',
    ]);
    setIsFormOpen(false);
  }, []);

  const handleOpenAddForm = useCallback(() => {
    setEditingId(null);
    setTitleInput('');
    setGroupInput('กลุ่มงานบริหารทรัพยากร');
    setUrlInput('');
    setDescriptionInput('');
    setSelectedRoles([
      'SUPER_ADMIN',
      'DEPUTY_ADMIN',
      'DEPARTMENT_ADMIN',
      'STAFF',
      'TEACHER',
    ]);
    setIsFormOpen(true);
  }, []);

  const handleOpenEditForm = useCallback((item: ExternalAppModuleItem) => {
    setEditingId(item.id);
    setTitleInput(item.short_label || item.title);
    setGroupInput(item.group_name || 'กลุ่มงานบริหารทรัพยากร');
    setUrlInput(item.target_url);
    setDescriptionInput(item.description || '');
    setSelectedRoles(
      Array.isArray(item.allowed_roles) && item.allowed_roles.length > 0
        ? item.allowed_roles
        : ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN', 'STAFF', 'TEACHER']
    );
    setIsFormOpen(true);
  }, []);

  const handleToggleRole = useCallback((roleCode: string) => {
    if (roleCode === 'SUPER_ADMIN') return; // Super Admin always has visibility
    setSelectedRoles((prev) =>
      prev.includes(roleCode)
        ? prev.filter((r) => r !== roleCode)
        : [...prev, roleCode]
    );
  }, []);

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) {
      onShowToast('เฉพาะแอดมินหลักและแอดมินรองเท่านั้นที่สามารถจัดการระบบงานภายนอกได้', 'error');
      return;
    }

    const cleanTitle = titleInput.trim();
    const cleanGroup = groupInput.trim();
    const cleanUrl = urlInput.trim();

    if (!cleanTitle) {
      onShowToast('กรุณากรอก (1) ชื่อเมนูระบบงานภายนอก', 'error');
      return;
    }
    if (!cleanGroup) {
      onShowToast('กรุณาเลือก (2) กลุ่มงานที่ต้องการให้เมนูไปแสดงใน Sidebar', 'error');
      return;
    }
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
      onShowToast('กรุณาวาง (3) ลิงก์ URL ที่ถูกต้อง (ขึ้นต้นด้วย https:// หรือ http://)', 'error');
      return;
    }

    const finalRoles = Array.from(new Set(['SUPER_ADMIN', ...selectedRoles]));
    setSubmitting(true);

    try {
      const endpoint = editingId
        ? `/api/external-modules/${editingId}`
        : '/api/external-modules';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle,
          short_label: cleanTitle,
          group_name: cleanGroup,
          target_url: cleanUrl,
          allowed_roles: finalRoles,
          description: descriptionInput.trim(),
        }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.modules) {
        saveExternalModulesToLocal(data.modules);
        onExternalModulesUpdated(data.modules);
        onShowToast(
          editingId
            ? `อัปเดตเมนู "${cleanTitle}" ในกลุ่มงาน "${cleanGroup}" สำเร็จแล้ว`
            : `เพิ่มเมนู "${cleanTitle}" เข้าสู่ "${cleanGroup}" ใน Sidebar ทันทีเรียบร้อยแล้ว`,
          'success'
        );
        resetForm();
      } else {
        // Fallback to local update if offline
        const now = new Date().toISOString();
        let nextList: ExternalAppModuleItem[];
        if (editingId) {
          nextList = externalModules.map((m) =>
            m.id === editingId
              ? {
                  ...m,
                  title: cleanTitle,
                  short_label: cleanTitle,
                  group_name: cleanGroup,
                  target_url: cleanUrl,
                  allowed_roles: finalRoles,
                  description: descriptionInput.trim(),
                  updated_at: now,
                }
              : m
          );
        } else {
          const newItem: ExternalAppModuleItem = {
            id: `ext_mod_${Date.now()}`,
            title: cleanTitle,
            short_label: cleanTitle,
            group_name: cleanGroup,
            target_url: cleanUrl,
            allowed_roles: finalRoles,
            description: descriptionInput.trim(),
            is_system_default: false,
            created_by_name: currentUser.full_name,
            created_at: now,
            updated_at: now,
          };
          nextList = [...externalModules, newItem];
        }
        saveExternalModulesToLocal(nextList);
        onExternalModulesUpdated(nextList);
        onShowToast(
          editingId
            ? `บันทึกการแก้ไขเมนู "${cleanTitle}" เรียบร้อยแล้ว`
            : `สร้างเมนู "${cleanTitle}" ไปยังกลุ่มงาน "${cleanGroup}" ใน Sidebar สำเร็จ`,
          'success'
        );
        resetForm();
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการบันทึกระบบงานภายนอก', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteModule = async (item: ExternalAppModuleItem) => {
    if (item.id === 'central_vehicle_management' || item.is_system_default) {
      onShowToast(
        'ไม่สามารถลบระบบบริหารจัดการรถยนต์ส่วนกลาง (ระบบมาตรฐานหลัก) ได้ แต่สามารถกดแก้ไขลิงก์หรือสิทธิ์ได้',
        'error'
      );
      return;
    }

    setDeletingId(item.id);
    try {
      const res = await fetch(`/api/external-modules/${item.id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => null);
      const nextList =
        res.ok && Array.isArray(data?.modules)
          ? data.modules
          : externalModules.filter((m) => m.id !== item.id);

      saveExternalModulesToLocal(nextList);
      onExternalModulesUpdated(nextList);
      onShowToast(`ลบเมนูระบบงานภายนอก "${item.short_label || item.title}" เรียบร้อยแล้ว`, 'success');
    } catch {
      const nextList = externalModules.filter((m) => m.id !== item.id);
      saveExternalModulesToLocal(nextList);
      onExternalModulesUpdated(nextList);
      onShowToast(`ลบเมนู "${item.short_label || item.title}" เรียบร้อยแล้ว`, 'success');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredModules = useMemo(() => {
    return externalModules.filter((m) => {
      const matchesGroup =
        selectedGroupFilter === 'ALL' || m.group_name === selectedGroupFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.short_label.toLowerCase().includes(q) ||
        m.group_name.toLowerCase().includes(q) ||
        m.target_url.toLowerCase().includes(q);
      return matchesGroup && matchesSearch;
    });
  }, [externalModules, selectedGroupFilter, searchQuery]);

  if (!canManage) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center my-6">
        <ShieldCheck className="w-12 h-12 text-rose-600 mx-auto mb-3" />
        <h2 className="text-lg font-extrabold text-slate-900">
          จำกัดสิทธิ์เฉพาะแอดมินหลัก (Super Admin) และแอดมินรอง (Deputy Admin)
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          ระบบจัดการลิงก์โมดูลภายนอก (Dynamic External Apps Manager) อนุญาตให้เฉพาะผู้ดูแลระบบหลักและรองผู้อำนวยการเท่านั้น
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F2C59] via-[#143a75] to-emerald-900 rounded-2xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/15 text-amber-300 text-xs font-extrabold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>DYNAMIC EXTERNAL APPS MANAGER • มาตรฐานการฝังเว็บแอปพลิเคชันภายนอก</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              เพิ่ม/จัดการระบบงานภายนอก (External Modules & iFrame Template)
            </h1>
            <p className="text-xs sm:text-sm text-sky-100 max-w-3xl leading-relaxed">
              บริหารจัดการลิงก์เว็บแอปพลิเคชันภายนอก (เช่น Google Apps Script <code className="bg-white/15 px-1.5 py-0.5 rounded font-mono text-amber-200">/exec</code>, ระบบบริหารจัดการรถยนต์ส่วนกลาง หรือระบบเฉพาะทางของแต่ละกลุ่มงาน) ให้แสดงผลแบบเต็มหน้าจอ (Full-screen iFrame) พร้อมแถบเครื่องมือ Reload / Open Fullscreen และผูกเข้ากับเมนู Sidebar อัตโนมัติโดยไม่ต้องแก้ไขโค้ด
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenExternalModule('central_vehicle_management')}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold flex items-center gap-2 transition cursor-pointer"
            >
              <Car className="w-4 h-4 text-amber-300" />
              <span>เปิดระบบบริหารจัดการรถยนต์ส่วนกลาง</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAddForm}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>+ เพิ่มระบบงานใหม่</span>
            </button>
          </div>
        </div>

        {/* Standard Template Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/15 text-xs">
          <div className="bg-white/10 rounded-xl p-3 flex items-start gap-2.5">
            <Maximize2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-white">1. Full-Screen iFrame (100vh - Header)</div>
              <div className="text-sky-100/90 text-[11px] mt-0.5">
                แสดงผลเต็มพื้นที่ความกว้าง 100% ไร้กรอบซ้อนทับ รองรับทุกอุปกรณ์
              </div>
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3 flex items-start gap-2.5">
            <RefreshCw className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-white">2. Top Toolbar (Reload & Open Fullscreen)</div>
              <div className="text-sky-100/90 text-[11px] mt-0.5">
                มีปุ่มรีเฟรชหน้าจอ และปุ่มเปิดเต็มจอในแท็บใหม่เพื่อสั่งพิมพ์แบบฟอร์มราชการ
              </div>
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold text-white">3. Dynamic Sidebar & RBAC Binding</div>
              <div className="text-sky-100/90 text-[11px] mt-0.5">
                บันทึกปุ๊บ เมนูจะไปปรากฏในกลุ่มงานที่เลือกใน Sidebar ตามสิทธิ์ผู้ใช้งานทันที
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit External Module Form Modal/Card */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveModule}
          className="bg-white border-2 border-emerald-600 rounded-2xl p-5 sm:p-6 shadow-lg space-y-5"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-extrabold">
                {editingId ? <Edit3 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {editingId
                    ? 'แก้ไขข้อมูลระบบงานภายนอก (Edit External Module)'
                    : '+ เพิ่มระบบงานใหม่เข้าสู่เมนู Sidebar อัตโนมัติ'}
                </h2>
                <p className="text-xs text-slate-500">
                  กรอกข้อมูล 4 ส่วนตามมาตรฐานแม่แบบเว็บแอปพลิเคชันภายนอก (บันทึกฐานข้อมูล PostgreSQL & LocalStorage)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* (1) ชื่อเมนู */}
            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                (1) ชื่อเมนูที่แสดงใน Sidebar <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="เช่น ระบบบริหารจัดการรถยนต์ส่วนกลาง"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {/* (2) เลือกกลุ่มงานที่ต้องการให้เมนูไปแสดงใน Sidebar */}
            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                (2) เลือกกลุ่มงานที่ต้องการให้เมนูไปแสดงใน Sidebar{' '}
                <span className="text-rose-600">*</span>
              </label>
              <select
                value={groupInput}
                onChange={(e) => setGroupInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {SIDEBAR_GROUP_OPTIONS.map((grp) => (
                  <option key={grp} value={grp}>
                    {grp}
                  </option>
                ))}
              </select>
            </div>

            {/* (3) วางลิงก์ URL */}
            <div className="md:col-span-2">
              <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                (3) วางลิงก์ URL เว็บแอปพลิเคชันภายนอก (เช่น ลิงก์จาก Google Apps Script{' '}
                <code className="text-emerald-700 font-mono">/exec</code>){' '}
                <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            {/* คำอธิบายเพิ่มเติม (Optional) */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                รายละเอียด/หมายเหตุการใช้งาน (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={descriptionInput}
                onChange={(e) => setDescriptionInput(e.target.value)}
                placeholder="เช่น สำหรับจองใช้รถยนต์ส่วนกลางและพิมพ์ใบขออนุญาตใช้รถราชการ"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {/* (4) เลือกสิทธิ์ผู้ใช้งานที่มองเห็นได้ */}
            <div className="md:col-span-2">
              <label className="block text-xs font-extrabold text-slate-800 mb-2">
                (4) เลือกสิทธิ์ผู้ใช้งานที่มองเห็นได้ (Allowed Roles){' '}
                <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {ROLE_PERMISSION_OPTIONS.map((roleOpt) => {
                  const checked =
                    roleOpt.code === 'SUPER_ADMIN' ||
                    selectedRoles.includes(roleOpt.code);
                  return (
                    <label
                      key={roleOpt.code}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                        checked
                          ? 'bg-emerald-50/80 border-emerald-400 text-emerald-950'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={roleOpt.code === 'SUPER_ADMIN'}
                        onChange={() => handleToggleRole(roleOpt.code)}
                        className="w-4 h-4 rounded text-emerald-700 focus:ring-emerald-600"
                      />
                      <span className="truncate">{roleOpt.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {submitting
                  ? 'กำลังบันทึกข้อมูล...'
                  : editingId
                  ? 'บันทึกการแก้ไขเมนูภายนอก'
                  : 'บันทึกและสร้างเมนูใน Sidebar ทันที'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อเมนูระบบงานภายนอก, กลุ่มงาน หรือ URL..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-slate-500 shrink-0" />
          <select
            value={selectedGroupFilter}
            onChange={(e) => setSelectedGroupFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="ALL">ทุกกลุ่มงานใน Sidebar ({externalModules.length} ระบบ)</option>
            {SIDEBAR_GROUP_OPTIONS.map((grp) => (
              <option key={grp} value={grp}>
                {grp}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* External Modules List Cards / Table */}
      <div className="grid grid-cols-1 gap-4">
        {filteredModules.map((item) => (
          <div
            key={item.id}
            className="bg-white border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 sm:p-5 shadow-2xs transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-200 flex items-center gap-1.5">
                  {item.id === 'central_vehicle_management' ? (
                    <Car className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Globe className="w-3.5 h-3.5 text-emerald-700" />
                  )}
                  <span>{item.group_name}</span>
                </span>

                {item.is_system_default && (
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>ระบบมาตรฐานหลัก (Built-in Template)</span>
                  </span>
                )}

                <span className="text-[11px] font-mono text-slate-400">
                  ID: {item.id}
                </span>
              </div>

              <h3 className="text-base font-extrabold text-slate-900">
                {item.short_label || item.title}
              </h3>

              {item.description && (
                <p className="text-xs text-slate-600">{item.description}</p>
              )}

              <div className="flex items-center gap-1.5 text-xs font-mono text-sky-700 bg-sky-50 border border-sky-100 px-3 py-1.5 rounded-xl truncate">
                <Link2 className="w-3.5 h-3.5 shrink-0 text-sky-600" />
                <span className="truncate">{item.target_url}</span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <span className="text-[11px] font-bold text-slate-500 mr-1">
                  สิทธิ์ที่มองเห็นเมนูนี้:
                </span>
                {item.allowed_roles.map((rCode) => {
                  const found = ROLE_PERMISSION_OPTIONS.find((o) => o.code === rCode);
                  return (
                    <span
                      key={rCode}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                        found?.badgeColor ||
                        'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {found ? found.label : rCode}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
              <button
                type="button"
                onClick={() => onOpenExternalModule(item.id)}
                className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>เปิดใช้งานระบบ (iFrame)</span>
              </button>

              <a
                href={item.target_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
                <span>เปิดแท็บใหม่</span>
              </a>

              <button
                type="button"
                onClick={() => handleOpenEditForm(item)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-900 border border-slate-200 hover:border-amber-300 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>แก้ไข</span>
              </button>

              {!item.is_system_default && item.id !== 'central_vehicle_management' && (
                <button
                  type="button"
                  disabled={deletingId === item.id}
                  onClick={() => handleDeleteModule(item)}
                  className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ลบ</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
