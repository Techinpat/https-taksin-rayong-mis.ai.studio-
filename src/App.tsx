/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Full-Stack PostgreSQL (Supabase) MIS & ERP Platform
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Department,
  SystemModule,
  ModuleAssignment,
  DataRecord,
  User,
  Role,
  AdminPermission,
  SystemAuditLog,
  DatabaseStats,
  SystemConfig
} from './types/schema.ts';
import { AUTH_TOKEN_STORAGE_KEY } from './main.tsx';

import { Header, FontScaleMode } from './components/Header.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { DepartmentModulesView } from './components/DepartmentModulesView.tsx';
import { ModuleTransferModal } from './components/ModuleTransferModal.tsx';
import { NewRecordModal } from './components/NewRecordModal.tsx';
import { CreateUserModal } from './components/CreateUserModal.tsx';
import { ApprovalWorkflowView } from './components/ApprovalWorkflowView.tsx';
import { DynamicModuleBuilderModal } from './components/DynamicModuleBuilderModal.tsx';
import { OperationsConsole } from './components/operations/OperationsConsole.tsx';
import { ExecutiveDashboardView } from './components/executive/ExecutiveDashboardView.tsx';
import { StudentParentPortalView } from './components/portal/StudentParentPortalView.tsx';
import { CookieConsentBanner } from './components/CookieConsentBanner.tsx';
import { AuthLoginView, EnrichedAuthUser } from './components/AuthLoginView.tsx';
import { UserManagementView } from './components/UserManagementView.tsx';
import { MyWorkspaceView } from './components/MyWorkspaceView.tsx';
import { UserProfileView } from './components/UserProfileView.tsx';
import { StudentRegistryView } from './components/StudentRegistryView.tsx';
import { SystemSettingsView } from './components/SystemSettingsView.tsx';
import { DbStatusBadge } from './components/DbStatusBadge.tsx';
import { GpsTrackingEmergencyView } from './components/gps/GpsTrackingEmergencyView.tsx';
import { OfficialOrgChartView } from './components/orgchart/OfficialOrgChartView.tsx';
import { ExecutivePersonnelDirectoryView } from './components/directory/ExecutivePersonnelDirectoryView.tsx';
import { TrctSmartLibraryView } from './components/library/TrctSmartLibraryView.tsx';
import { TrctEduSmartView } from './components/edusmart/TrctEduSmartView.tsx';
import { Std02WebhookSyncView } from './components/std02/Std02WebhookSyncView.tsx';
import {
  RoleTaskDelegationView,
  UserDelegationProfile,
  resolveDelegationForUser
} from './components/delegation/RoleTaskDelegationView.tsx';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from './constants/brandingAssets.ts';
import { canUserUploadAvatarForAnyone } from './utils/avatarUpload.ts';

export function getAllowedTabsForUser(
  user: EnrichedAuthUser | null,
  delegationsMap: Record<string, UserDelegationProfile> = {}
): string[] {
  if (!user) return [];
  const role = user.role_code;
  const userDelegation = resolveDelegationForUser(user, delegationsMap);
  const delegatedTabs = Array.isArray(userDelegation?.assigned_sidebar_tabs)
    ? userDelegation.assigned_sidebar_tabs
    : [];

  // 1. กฎการแสดงผลเมนูด้านข้าง (Strict Menu Visibility):
  // เมนู "TRCT EduSmart (ควบคุมการเรียนการสอน)", "ติดตามพิกัด GPS & SOS",
  // "ทะเบียนนักเรียน ศธ.02" และ "เชื่อมต่อระบบ ศธ.02 (STD02 Sync)"
  // แสดงผลเป็นค่าเริ่มต้นเฉพาะ "แอดมินหลัก (Super Admin)" และ "แอดมินรอง (Deputy Admin)" เท่านั้น
  // ส่วนผู้ใช้งานทั่วไปให้ซ่อนเมนูเหล่านี้ทั้งหมดจนกว่าจะได้รับมอบหมาย
  if (role === 'STUDENT' || role === 'PARENT') {
    return Array.from(
      new Set([
        'student_portal',
        'smart_library',
        'org_chart',
        'personnel_directory',
        'profile',
        ...delegatedTabs
      ])
    );
  }
  if (role === 'SUPER_ADMIN') {
    return [
      'my_workspace',
      'trct_edusmart',
      'executive_dashboard',
      'operations',
      'org_chart',
      'personnel_directory',
      'smart_library',
      'gps_tracking',
      'student_registry',
      'std02_sync',
      'workflow',
      'departments',
      'role_task_delegation',
      'users',
      'student_portal',
      'profile',
      'system_settings'
    ];
  }
  if (role === 'DEPUTY_ADMIN') {
    return [
      'my_workspace',
      'trct_edusmart',
      'executive_dashboard',
      'operations',
      'org_chart',
      'personnel_directory',
      'smart_library',
      'gps_tracking',
      'student_registry',
      'std02_sync',
      'workflow',
      'departments',
      'role_task_delegation',
      'users',
      'profile'
    ];
  }

  const isHrStaff =
    user.department_id === 'dept-resource' ||
    /บุคลากร|บุคคล|ทรัพยากร|hr/i.test(user.position_title || '') ||
    /hr/i.test(user.username || '');
  const isGroupAdmin =
    role === 'DEPARTMENT_ADMIN' || Boolean(userDelegation?.is_group_admin);
  const canAccessDelegationMenu = isHrStaff || isGroupAdmin;

  if (role === 'DEPARTMENT_ADMIN') {
    return Array.from(
      new Set([
        'my_workspace',
        'operations',
        'org_chart',
        'personnel_directory',
        'smart_library',
        'workflow',
        'role_task_delegation',
        'users',
        'profile',
        ...delegatedTabs
      ])
    );
  }

  // STAFF, MODULE_LEAD, TEACHER -> ซ่อน 4 เมนูควบคุมพิเศษเป็นค่าเริ่มต้น จนกว่าจะได้รับมอบหมายใน delegatedTabs
  return Array.from(
    new Set([
      'my_workspace',
      'operations',
      'org_chart',
      'personnel_directory',
      'smart_library',
      ...(canAccessDelegationMenu ? ['role_task_delegation'] : []),
      ...(isHrStaff ? ['users'] : []),
      'profile',
      ...delegatedTabs
    ])
  );
}

export function getDefaultTabForUser(user: EnrichedAuthUser | null): string {
  if (!user) return 'my_workspace';
  if (user.role_code === 'STUDENT' || user.role_code === 'PARENT') {
    return 'student_portal';
  }
  return 'my_workspace';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('my_workspace');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [modules, setModules] = useState<(SystemModule & { current_department?: Department | null; active_assignment_id?: string })[]>([]);
  const [assignments, setAssignments] = useState<ModuleAssignment[]>([]);
  const [records, setRecords] = useState<DataRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<AdminPermission[]>([]);
  const [auditLogs, setAuditLogs] = useState<SystemAuditLog[]>([]);
  const [stats, setStats] = useState<DatabaseStats | null>(null);
  const [systemConfig, setSystemConfig] = useState<SystemConfig | null>(null);
  const [delegationsMap, setDelegationsMap] = useState<Record<string, UserDelegationProfile>>({});

  const [currentUser, setCurrentUser] = useState<EnrichedAuthUser | null>(null);

  const currentUserRef = useRef<EnrichedAuthUser | null>(null);
  currentUserRef.current = currentUser;

  const [loading, setLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Left Sidebar & Font Scale State
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [fontScale, setFontScale] = useState<FontScaleMode>(() => {
    const saved = window.localStorage.getItem('trct_font_scale');
    return saved === 'large' || saved === 'xlarge' ? saved : 'normal';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (fontScale === 'xlarge') {
      root.style.fontSize = '18.5px';
    } else if (fontScale === 'large') {
      root.style.fontSize = '17.2px';
    } else {
      root.style.fontSize = '16px';
    }
    window.localStorage.setItem('trct_font_scale', fontScale);
  }, [fontScale]);

  const handleCycleFontScale = useCallback(() => {
    setFontScale((prev) => {
      if (prev === 'normal') return 'large';
      if (prev === 'large') return 'xlarge';
      return 'normal';
    });
  }, []);

  // Modals
  const [isTransferModalOpen, setIsTransferModalOpen] = useState<boolean>(false);
  const [preselectedModuleId, setPreselectedModuleId] = useState<string | null>(null);
  const [isNewRecordModalOpen, setIsNewRecordModalOpen] = useState<boolean>(false);
  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState<boolean>(false);
  const [isNewModuleModalOpen, setIsNewModuleModalOpen] = useState<boolean>(false);
  const [workflowPreselectedModuleId, setWorkflowPreselectedModuleId] = useState<string | null>(null);
  const [operationsSubTab, setOperationsSubTab] = useState<string>('std02_sync_mod');

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4500);
  }, []);

  const safeJsonFetch = async (url: string) => {
    try {
      const res = await fetch(url);
      return await res.json();
    } catch {
      return { success: false };
    }
  };

  // Load PostgreSQL datasets scoped strictly to caller permissions (stable callback identity)
  const fetchProtectedData = useCallback(async (userOverride?: EnrichedAuthUser | null) => {
    const activeUser = userOverride !== undefined ? userOverride : currentUserRef.current;
    if (!activeUser) return;

    try {
      const isStudentOrParent = activeUser.role_code === 'STUDENT' || activeUser.role_code === 'PARENT';
      const isSuperAdmin = activeUser.role_code === 'SUPER_ADMIN';
      const isManagerOrHr = canUserUploadAvatarForAnyone(activeUser);

      if (isStudentOrParent) {
        const [deptsRes, configRes] = await Promise.all([
          safeJsonFetch('/api/departments'),
          safeJsonFetch('/api/system/config')
        ]);
        if (deptsRes.success) setDepartments(deptsRes.data);
        if (configRes.success) setSystemConfig(configRes.data);
        return;
      }

      const [meRes, deptsRes, modsRes, asgnsRes, recsRes, configRes, delegRes] = await Promise.all([
        safeJsonFetch('/api/auth/current-user'),
        safeJsonFetch('/api/departments'),
        safeJsonFetch('/api/modules'),
        safeJsonFetch('/api/module-assignments'),
        safeJsonFetch('/api/data-records'),
        safeJsonFetch('/api/system/config'),
        safeJsonFetch('/api/role-delegations/state')
      ]);

      if (meRes?.authenticated && meRes?.data) {
        setCurrentUser((prev) => (prev ? { ...prev, ...meRes.data } : meRes.data));
      }
      if (deptsRes.success) setDepartments(deptsRes.data);
      if (modsRes.success) setModules(modsRes.data);
      if (asgnsRes.success) setAssignments(asgnsRes.data);
      if (recsRes.success) setRecords(recsRes.data);
      if (configRes.success) setSystemConfig(configRes.data);
      if (delegRes?.success && delegRes?.data) {
        setDelegationsMap(delegRes.data);
        if (Array.isArray(delegRes.users) && delegRes.users.length > 0) {
          setUsers(delegRes.users);
        }
      }

      if (isManagerOrHr) {
        const [usersRes, rolesRes] = await Promise.all([
          safeJsonFetch('/api/users'),
          safeJsonFetch('/api/roles')
        ]);
        if (usersRes.success) {
          setUsers(usersRes.data);
          const updatedSelf = (usersRes.data as EnrichedAuthUser[]).find((u) => u.id === activeUser.id);
          if (updatedSelf && updatedSelf.avatar_url !== currentUserRef.current?.avatar_url) {
            setCurrentUser((prev) => (prev ? { ...prev, avatar_url: updatedSelf.avatar_url } : prev));
          }
        }
        if (rolesRes.success) setRoles(rolesRes.data);
      }

      if (isSuperAdmin) {
        const [permsRes, logsRes, statsRes] = await Promise.all([
          safeJsonFetch('/api/admin-permissions'),
          safeJsonFetch('/api/audit-logs'),
          safeJsonFetch('/api/db-stats')
        ]);
        if (permsRes.success) setPermissions(permsRes.data);
        if (logsRes.success) setAuditLogs(logsRes.data);
        if (statsRes.success) setStats(statsRes.data);
      }
    } catch (err) {
      console.error('Error fetching PostgreSQL data:', err);
    }
  }, []);

  // Initial auth bootstrap: runs strictly ONCE on mount with 3-second maximum loading cap
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const safetyTimeoutId = window.setTimeout(() => {
      if (active) {
        controller.abort();
        setLoading(false);
      }
    }, 3000);

    (async () => {
      try {
        const res = await fetch('/api/auth/current-user', {
          signal: controller.signal,
          cache: 'no-store'
        });
        const userRes = await res.json();
        if (!active) return;

        if (userRes?.authenticated && userRes?.data) {
          const authedUser = userRes.data as EnrichedAuthUser;
          setCurrentUser(authedUser);
          setActiveTab(getDefaultTabForUser(authedUser));
          setLoading(false);
          // Fetch protected data in background without blocking or resetting loading spinner
          fetchProtectedData(authedUser);
        } else {
          window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
          setCurrentUser(null);
          setLoading(false);
        }
      } catch (err) {
        if (!active) return;
        console.warn('Auth bootstrap skipped or timed out, displaying login view:', err);
        setCurrentUser(null);
        setLoading(false);
      } finally {
        window.clearTimeout(safetyTimeoutId);
      }
    })();

    return () => {
      active = false;
      window.clearTimeout(safetyTimeoutId);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuthenticated = async (user: EnrichedAuthUser) => {
    setCurrentUser(user);
    setActiveTab(getDefaultTabForUser(user));
    setLoading(false);
    await fetchProtectedData(user);
    showToast(`ยินดีต้อนรับ ${user.full_name} เข้าสู่ระบบ`);
  };

  const handleSyncDb = async () => {
    setIsSyncing(true);
    try {
      await fetchProtectedData(currentUser);
      showToast('ซิงค์ข้อมูลล่าสุดจากฐานข้อมูล PostgreSQL (Supabase) สำเร็จแล้ว');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed with local token cleanup even if request fails
    }
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    setCurrentUser(null);
    setUsers([]);
    setRecords([]);
    setAuditLogs([]);
    setPermissions([]);
  };

  // Toggle Global Maintenance Mode (Super Admin only)
  const handleToggleGlobalMaintenance = async (enabled: boolean) => {
    try {
      const res = await fetch('/api/system/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'ไม่สามารถเปิด/ปิดโหมดบำรุงรักษาได้', 'error');
        return;
      }
      setSystemConfig(data.data);
      await fetchProtectedData(currentUser);
      showToast(data.message);
    } catch (err) {
      console.error('Failed to toggle maintenance:', err);
      showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    }
  };

  // Toggle Module Status
  const handleToggleModuleStatus = async (moduleId: string) => {
    try {
      const res = await fetch(`/api/modules/${moduleId}/toggle-maintenance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'ไม่สามารถเปลี่ยนสถานะโมดูลได้', 'error');
        return;
      }
      await fetchProtectedData(currentUser);
      showToast(data.message);
    } catch (err) {
      console.error('Failed to toggle module status:', err);
      showToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะโมดูล', 'error');
    }
  };

  const handleOpenTransferModal = (moduleId?: string) => {
    setPreselectedModuleId(moduleId || null);
    setIsTransferModalOpen(true);
  };

  const handleTransferSuccess = (message: string) => {
    fetchProtectedData(currentUser);
    showToast(message);
  };

  const handleRecordCreated = () => {
    fetchProtectedData(currentUser);
    showToast('บันทึกข้อมูลธุรกรรมลง PostgreSQL สำเร็จแล้ว');
  };

  const handleUserCreated = (newUser: User) => {
    fetchProtectedData(currentUser);
    showToast(`สร้างบัญชี ${newUser.full_name} (${newUser.role_code}) สำเร็จแล้ว`);
  };

  const handleUserDeleted = (_userId: string) => {
    fetchProtectedData(currentUser);
    showToast('ลบบัญชีผู้ใช้งานสำเร็จแล้ว');
  };

  const handleSelectModule = useCallback(
    (mod: SystemModule) => {
      const code = String(mod.code || '').toUpperCase();
      if (code === 'MOD-ACAD-08' || mod.id === 'mod-acad-08') {
        setOperationsSubTab('std02_sync_mod');
        setActiveTab('operations');
      } else if (code === 'MOD-ACAD-09' || mod.id === 'mod-acad-09') {
        setOperationsSubTab('edusmart_mod');
        setActiveTab('operations');
      } else if (code === 'MOD-ACAD-03' || mod.id === 'mod-acad-03') {
        setOperationsSubTab('student_registry_mod');
        setActiveTab('operations');
      } else if (code === 'MOD-ACAD-02' || mod.id === 'mod-acad-02') {
        setOperationsSubTab('prompt12');
        setActiveTab('operations');
      } else if (
        code === 'MOD-ACAD-01' ||
        code === 'MOD-ACAD-06' ||
        code === 'MOD-ACAD-07'
      ) {
        setOperationsSubTab('prompt11');
        setActiveTab('operations');
      } else if (code === 'MOD-ACAD-04' || code === 'MOD-ACAD-05') {
        setOperationsSubTab('prompt13');
        setActiveTab('operations');
      } else if (code === 'MOD-RESC-07' || mod.id === 'mod-resc-07') {
        setActiveTab('gps_tracking');
      } else if (code.startsWith('MOD-PLAN-01')) {
        setOperationsSubTab('prompt9');
        setActiveTab('operations');
      } else if (code.startsWith('MOD-PLAN-')) {
        setOperationsSubTab('prompt10');
        setActiveTab('operations');
      } else if (code === 'MOD-STD-01' || code === 'MOD-STD-02' || code === 'MOD-STD-03') {
        setOperationsSubTab('prompt14');
        setActiveTab('operations');
      } else if (code.startsWith('MOD-STD-')) {
        setOperationsSubTab('prompt15');
        setActiveTab('operations');
      } else if (code.startsWith('MOD-STRAT-')) {
        setOperationsSubTab('prompt16');
        setActiveTab('operations');
      } else if (code.startsWith('MOD-RESC-')) {
        setOperationsSubTab('prompt17');
        setActiveTab('operations');
      } else {
        setActiveTab('operations');
      }
      showToast(`เชื่อมต่อและเปิดใช้งานโมดูล "${mod.name_th}" (${mod.code}) สำเร็จ`);
    },
    [showToast]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-emerald-50 flex flex-col items-center justify-center text-slate-700 p-6 text-center">
        <div className="flex items-center gap-4 mb-5">
          <img
            src={COLLEGE_LOGO_SRC}
            data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
            onError={handleCollegeLogoError}
            alt="ตราสัญลักษณ์ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
            className="w-[82px] h-[82px] rounded-full overflow-hidden object-cover bg-white border-2 border-sky-200 shadow-md shrink-0"
          />
          <img
            src={PAO_RAYONG_LOGO_SRC}
            data-supabase-src={SUPABASE_PAO_LOGO_URL}
            onError={handlePaoLogoError}
            alt="ตราสัญลักษณ์ อบจ.ระยอง"
            className="w-[78px] h-[78px] rounded-full overflow-hidden object-cover bg-white border-2 border-amber-200 shadow-md shrink-0"
          />
        </div>
        <div className="w-10 h-10 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mb-4" />
        <h2 className="font-bold text-xl text-slate-900">กำลังเชื่อมต่อฐานข้อมูล PostgreSQL (Supabase)...</h2>
        <p className="text-[clamp(1rem,2.6vw,1.25rem)] font-bold text-slate-800 mt-1.5 whitespace-nowrap">
          วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
        </p>
        <p className="text-xs text-slate-500 font-semibold mt-0.5">สังกัดองค์การบริหารส่วนจังหวัดระยอง</p>
        <DbStatusBadge />
      </div>
    );
  }

  // Unauthenticated View -> Dual-Mode Login Portal
  if (!currentUser) {
    return (
      <>
        <AuthLoginView onAuthenticated={handleAuthenticated} />
        <DbStatusBadge />
      </>
    );
  }

  const allowedTabs = getAllowedTabsForUser(currentUser, delegationsMap);
  const effectiveTab = allowedTabs.includes(activeTab) ? activeTab : getDefaultTabForUser(currentUser);

  return (
    <div className="h-dvh overflow-hidden print:h-auto print:overflow-visible bg-[#f4f8fc] text-slate-900 flex flex-col font-sans selection:bg-sky-200 selection:text-sky-900">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 bg-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border ${
            toast.type === 'error'
              ? 'border-rose-300 text-rose-900 shadow-rose-900/10'
              : 'border-emerald-300 text-emerald-900 shadow-emerald-900/10'
          }`}
        >
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
              toast.type === 'error' ? 'bg-rose-100' : 'bg-emerald-100'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
          </div>
          <div className="text-sm font-semibold">{toast.message}</div>
        </div>
      )}

      {/* Clean Top Header */}
      <Header
        stats={stats}
        onSyncDb={handleSyncDb}
        activeTab={effectiveTab}
        setActiveTab={setActiveTab}
        allowedTabs={allowedTabs}
        isSyncing={isSyncing}
        currentUser={currentUser}
        onLogout={handleLogout}
        systemConfig={systemConfig}
        onToggleGlobalMaintenance={handleToggleGlobalMaintenance}
        onNavigateToWorkflow={() => {
          if (allowedTabs.includes('workflow')) setActiveTab('workflow');
        }}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebarCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        fontScale={fontScale}
        onCycleFontScale={handleCycleFontScale}
      />

      {/* Body Layout: Collapsible Left Sidebar + Independently Scrollable Main Content Area */}
      <div className="flex-1 flex min-h-0 w-full overflow-hidden print:block print:overflow-visible">
        <Sidebar
          activeTab={effectiveTab}
          setActiveTab={setActiveTab}
          allowedTabs={allowedTabs}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden print:h-auto print:overflow-visible">
          <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 min-h-full flex flex-col">
            <div className="flex-1">
        {effectiveTab === 'my_workspace' && (
          <MyWorkspaceView
            currentUser={currentUser}
            departments={departments}
            modules={modules}
            allowedTabs={allowedTabs}
            onNavigateTab={setActiveTab}
            onSelectModule={handleSelectModule}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'trct_edusmart' && (
          <TrctEduSmartView
            currentUser={currentUser}
            onNavigateTab={setActiveTab}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'executive_dashboard' && (
          <ExecutiveDashboardView
            currentUser={currentUser}
            onNavigateToWorkflow={() => setActiveTab('workflow')}
          />
        )}

        {effectiveTab === 'operations' && (
          <OperationsConsole
            currentUser={currentUser}
            departments={departments}
            modules={modules}
            initialSubTab={operationsSubTab}
            onRefreshParent={() => fetchProtectedData(currentUser)}
            onShowToast={showToast}
            onNavigateTab={setActiveTab}
            onNavigateToCanvas={
              allowedTabs.includes('system_settings') ? () => setActiveTab('system_settings') : undefined
            }
          />
        )}

        {effectiveTab === 'org_chart' && (
          <OfficialOrgChartView
            currentUser={currentUser}
            departments={departments}
            users={users}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'personnel_directory' && (
          <ExecutivePersonnelDirectoryView
            currentUser={currentUser}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'smart_library' && (
          <TrctSmartLibraryView
            currentUser={currentUser}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'gps_tracking' && (
          <GpsTrackingEmergencyView
            currentUser={currentUser}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'student_registry' && (
          <StudentRegistryView onShowToast={showToast} />
        )}

        {effectiveTab === 'std02_sync' && (
          <Std02WebhookSyncView
            currentUser={currentUser}
            onShowToast={showToast}
            onSharedDataChanged={() => fetchProtectedData(currentUser)}
            onSwitchAcademicModule={(targetSubTab) => {
              if (targetSubTab === 'student_registry_mod' && allowedTabs.includes('student_registry')) {
                setActiveTab('student_registry');
              } else if (targetSubTab === 'edusmart_mod' && allowedTabs.includes('trct_edusmart')) {
                setActiveTab('trct_edusmart');
              } else {
                setOperationsSubTab(targetSubTab);
                setActiveTab('operations');
              }
            }}
          />
        )}

        {effectiveTab === 'workflow' && (
          <ApprovalWorkflowView
            currentUser={currentUser}
            modules={modules}
            departments={departments}
            preselectedModuleId={workflowPreselectedModuleId}
            onRefreshData={() => fetchProtectedData(currentUser)}
          />
        )}

        {effectiveTab === 'departments' && (
          <DepartmentModulesView
            departments={departments}
            modules={modules}
            assignments={assignments}
            onOpenTransferModal={handleOpenTransferModal}
            onSelectModule={handleSelectModule}
          />
        )}

        {effectiveTab === 'role_task_delegation' && (
          <RoleTaskDelegationView
            currentUser={currentUser}
            users={users}
            departments={departments}
            modules={modules}
            delegationsMap={delegationsMap}
            onDelegationsUpdated={setDelegationsMap}
            onShowToast={showToast}
          />
        )}

        {effectiveTab === 'users' && (
          <UserManagementView
            users={users}
            roles={roles}
            departments={departments}
            currentUser={currentUser}
            onOpenCreateUserModal={() => setIsCreateUserModalOpen(true)}
            onRefreshData={() => fetchProtectedData(currentUser)}
            onShowToast={(msg) => showToast(msg)}
          />
        )}

        {effectiveTab === 'student_portal' && (
          <StudentParentPortalView currentUser={currentUser} />
        )}

        {effectiveTab === 'profile' && (
          <UserProfileView
            currentUser={currentUser}
            onProfileUpdated={(updated) => {
              setCurrentUser(updated);
              setUsers((prev) =>
                prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u))
              );
              showToast('บันทึกข้อมูลโปรไฟล์ส่วนตัวเรียบร้อยแล้ว');
            }}
          />
        )}

        {effectiveTab === 'system_settings' && currentUser.role_code === 'SUPER_ADMIN' && (
          <SystemSettingsView
            currentUser={currentUser}
            departments={departments}
            modules={modules}
            records={records}
            users={users}
            roles={roles}
            permissions={permissions}
            auditLogs={auditLogs}
            systemConfig={systemConfig}
            onRefreshData={() => fetchProtectedData(currentUser)}
            onShowToast={showToast}
            onOpenNewModuleModal={() => setIsNewModuleModalOpen(true)}
            onOpenNewRecordModal={() => setIsNewRecordModalOpen(true)}
            onOpenTransferModal={handleOpenTransferModal}
            onOpenCreateUserModal={() => setIsCreateUserModalOpen(true)}
            onUserDeleted={handleUserDeleted}
            onToggleModuleStatus={handleToggleModuleStatus}
            onToggleGlobalMaintenance={handleToggleGlobalMaintenance}
            onNavigateToWorkflow={(modId) => {
              setWorkflowPreselectedModuleId(modId || null);
              setActiveTab('workflow');
            }}
          />
        )}
            </div>

            {/* Footer inside scrollable main pane */}
            <footer className="mt-10 border-t border-slate-200 bg-white/80 rounded-2xl py-5 px-4 text-center text-xs text-slate-600 print:hidden">
              <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start">
                  <img
                    src={COLLEGE_LOGO_SRC}
                    data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                    onError={handleCollegeLogoError}
                    alt="วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
                    className="w-[36px] h-[36px] rounded-full overflow-hidden object-cover bg-white border border-sky-200 shrink-0"
                  />
                  <img
                    src={PAO_RAYONG_LOGO_SRC}
                    data-supabase-src={SUPABASE_PAO_LOGO_URL}
                    onError={handlePaoLogoError}
                    alt="อบจ.ระยอง"
                    className="w-[34px] h-[34px] rounded-full overflow-hidden object-cover bg-white border border-amber-200 shrink-0"
                  />
                  <span className="text-sm">
                    <span className="font-bold text-slate-900 whitespace-nowrap">วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</span>{' '}
                    <span>• สังกัดองค์การบริหารส่วนจังหวัดระยอง</span>
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap justify-center">
                  <span>PostgreSQL Real Persistence</span>
                  <span>•</span>
                  <span>Multi-Tier RBAC Engine</span>
                  <span>•</span>
                  <span>PDPA Compliance</span>
                  <span>•</span>
                  <span className="text-sky-700 font-semibold font-mono">Std.02 API Ready</span>
                </div>
              </div>
            </footer>
          </div>
        </main>
      </div>

      {/* Modals */}
      <ModuleTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => {
          setIsTransferModalOpen(false);
          setPreselectedModuleId(null);
        }}
        departments={departments}
        modules={modules}
        initialModuleId={preselectedModuleId}
        onTransferSuccess={handleTransferSuccess}
      />

      <NewRecordModal
        isOpen={isNewRecordModalOpen}
        onClose={() => setIsNewRecordModalOpen(false)}
        modules={modules}
        onRecordCreated={handleRecordCreated}
      />

      <CreateUserModal
        isOpen={isCreateUserModalOpen}
        onClose={() => setIsCreateUserModalOpen(false)}
        roles={roles}
        departments={departments}
        currentUser={currentUser}
        onUserCreated={handleUserCreated}
      />

      <DynamicModuleBuilderModal
        isOpen={isNewModuleModalOpen}
        onClose={() => setIsNewModuleModalOpen(false)}
        departments={departments}
        users={users}
        currentUser={currentUser}
        onModuleCreated={() => {
          fetchProtectedData(currentUser);
          showToast('สร้างโมดูลงานใหม่และเพิ่มลงในผัง Bubble Canvas สำเร็จแล้ว');
        }}
      />

      {/* Persistent Bottom-Left Live PostgreSQL Status Badge */}
      <DbStatusBadge />

      {/* PDPA Cookie Consent Floating Banner */}
      <CookieConsentBanner onConsentSaved={() => fetchProtectedData(currentUser)} />
    </div>
  );
}
