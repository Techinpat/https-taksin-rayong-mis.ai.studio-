/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { User, Role, AdminPermission, SystemModule, Department } from '../types/schema.ts';
import {
  ShieldCheck,
  UserCheck,
  Key,
  Lock,
  CheckCircle2,
  XCircle,
  Search,
  Sparkles,
  UserPlus,
  Trash2,
  Power,
  AlertTriangle,
  Layers,
  Save,
  RotateCcw,
  Check,
  Sliders,
  Users
} from 'lucide-react';

interface RbacPermissionsViewProps {
  users: User[];
  roles: Role[];
  permissions: AdminPermission[];
  modules: (SystemModule & { current_department?: Department | null })[];
  departments: Department[];
  currentUser: (User & { role?: { name_th: string; tier_level: number }; department?: { name_th: string; code: string } | null }) | null;
  onOpenCreateUserModal: () => void;
  onUserDeleted: (userId: string) => void;
  onToggleModuleStatus: (moduleId: string) => void;
  onPermissionsUpdated: () => void;
}

export const RbacPermissionsView: React.FC<RbacPermissionsViewProps> = ({
  users,
  roles,
  permissions,
  modules,
  departments,
  currentUser,
  onOpenCreateUserModal,
  onUserDeleted,
  onToggleModuleStatus,
  onPermissionsUpdated
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'matrix' | 'users' | 'toggle'>('matrix');
  const [selectedRoleCode, setSelectedRoleCode] = useState<string>('DEPUTY_ADMIN');
  const [searchModule, setSearchModule] = useState<string>('');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');

  // Local editable permissions matrix state
  // Key: moduleId, Value: { can_create, can_read, can_update, can_delete, can_approve, can_configure }
  const [matrixState, setMatrixState] = useState<Record<string, {
    can_create: boolean;
    can_read: boolean;
    can_update: boolean;
    can_delete: boolean;
    can_approve: boolean;
    can_configure: boolean;
  }>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [rbacError, setRbacError] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Initialize or synchronize local matrix state when role changes or permissions update
  React.useEffect(() => {
    const targetRole = roles.find((r) => r.code === selectedRoleCode);
    const targetRoleId = targetRole?.id;

    // Find permissions for this role or role users
    const initialMap: Record<string, {
      can_create: boolean;
      can_read: boolean;
      can_update: boolean;
      can_delete: boolean;
      can_approve: boolean;
      can_configure: boolean;
    }> = {};

    modules.forEach((mod) => {
      // Check if there is a wildcard rule for this role
      const wildcardRule = permissions.find((p) => p.role_id === targetRoleId && p.module_id === '*');
      // Or specific module rule
      const specificRule = permissions.find((p) => p.role_id === targetRoleId && p.module_id === mod.id);

      const rule = specificRule || wildcardRule;

      if (rule) {
        initialMap[mod.id] = {
          can_create: rule.can_create,
          can_read: rule.can_read,
          can_update: rule.can_update,
          can_delete: rule.can_delete,
          can_approve: rule.can_approve,
          can_configure: rule.can_configure
        };
      } else {
        // Defaults based on role
        if (selectedRoleCode === 'SUPER_ADMIN') {
          initialMap[mod.id] = { can_create: true, can_read: true, can_update: true, can_delete: true, can_approve: true, can_configure: true };
        } else if (selectedRoleCode === 'DEPUTY_ADMIN') {
          initialMap[mod.id] = { can_create: true, can_read: true, can_update: true, can_delete: false, can_approve: true, can_configure: false };
        } else if (selectedRoleCode === 'DEPARTMENT_ADMIN') {
          // If department admin, by default full permissions on their own modules
          initialMap[mod.id] = { can_create: true, can_read: true, can_update: true, can_delete: false, can_approve: true, can_configure: true };
        } else {
          initialMap[mod.id] = { can_create: false, can_read: true, can_update: false, can_delete: false, can_approve: false, can_configure: false };
        }
      }
    });

    setMatrixState(initialMap);
  }, [selectedRoleCode, permissions, modules, roles]);

  const isSuperAdmin = currentUser?.role_code === 'SUPER_ADMIN';

  const handleCheckboxToggle = (moduleId: string, field: 'can_create' | 'can_read' | 'can_update' | 'can_delete' | 'can_approve' | 'can_configure') => {
    if (!isSuperAdmin) {
      setRbacError('เฉพาะ Super Admin (ผู้อำนวยการวิทยาลัยฯ) เท่านั้นที่สามารถแก้ไขสิทธิ์ในตาราง RBAC ได้');
      return;
    }
    setRbacError(null);

    setMatrixState((prev) => ({
      ...prev,
      [moduleId]: {
        ...(prev[moduleId] || {
          can_create: false,
          can_read: true,
          can_update: false,
          can_delete: false,
          can_approve: false,
          can_configure: false
        }),
        [field]: !prev[moduleId]?.[field]
      }
    }));
  };

  const handleBatchSetAll = (flag: boolean) => {
    if (!isSuperAdmin) {
      setRbacError('เฉพาะ Super Admin เท่านั้นที่สามารถแก้ไขสิทธิ์ได้');
      return;
    }
    setRbacError(null);

    const updated: typeof matrixState = {};
    modules.forEach((mod) => {
      updated[mod.id] = {
        can_create: flag,
        can_read: true,
        can_update: flag,
        can_delete: flag,
        can_approve: flag,
        can_configure: flag
      };
    });
    setMatrixState(updated);
  };

  const handleBatchReadOnly = () => {
    if (!isSuperAdmin) {
      setRbacError('เฉพาะ Super Admin เท่านั้นที่สามารถแก้ไขสิทธิ์ได้');
      return;
    }
    setRbacError(null);

    const updated: typeof matrixState = {};
    modules.forEach((mod) => {
      updated[mod.id] = {
        can_create: false,
        can_read: true,
        can_update: false,
        can_delete: false,
        can_approve: false,
        can_configure: false
      };
    });
    setMatrixState(updated);
  };

  const handleSavePermissions = async () => {
    if (!isSuperAdmin) {
      setRbacError('เฉพาะ Super Admin เท่านั้นที่สามารถบันทึกตารางสิทธิ์ได้');
      return;
    }
    setRbacError(null);

    setIsSaving(true);
    const targetRole = roles.find((r) => r.code === selectedRoleCode);

    try {
      const payloadPermissions = Object.entries(matrixState).map(([moduleId, perms]) => ({
        module_id: moduleId,
        ...perms
      }));

      const res = await fetch('/api/admin-permissions/granular-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'ROLE',
          targetId: targetRole?.id,
          updatedPermissions: payloadPermissions,
          requesterUserId: currentUser?.id
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update permissions');
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      onPermissionsUpdated();
    } catch (err: unknown) {
      setRbacError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกสิทธิ์');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!isSuperAdmin) {
      setRbacError('เฉพาะ Super Admin เท่านั้นที่สามารถลบบัญชีผู้ใช้งานได้');
      return;
    }
    setRbacError(null);

    try {
      const res = await fetch(`/api/users/${userId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete user');
      }
      setConfirmDeleteUserId(null);
      onUserDeleted(userId);
    } catch (err: unknown) {
      setRbacError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลบบัญชี');
    }
  };

  const getTierBadge = (tier: number) => {
    switch (tier) {
      case 1:
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 2:
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 3:
        return 'bg-amber-50 text-amber-800 border-amber-200';
      default:
        return 'bg-sky-50 text-sky-700 border-sky-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md text-xs font-bold tracking-wider uppercase bg-sky-50 text-sky-700 border border-sky-200">
              Prompt 2: Multi-Tier RBAC &amp; Granular Control
            </span>
            <span className="text-xs text-slate-500">ระบบสิทธิ์ 4 ระดับและรายโมดูล</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 mt-1">
            ระบบจัดการสิทธิ์ผู้ดูแลระบบ 4 ระดับ และสิทธิ์รายโมดูล (Granular RBAC)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 max-w-3xl leading-relaxed">
            แบ่งสิทธิ์ออกเป็น Super Admin (จัดการได้ทุกอย่าง), Deputy Admin (ช่วยภาพรวม), Department Admin (ควบคุมเฉพาะโมดูลในกลุ่มงานตนเอง), และ Module Lead/Staff/Teacher/Student พร้อมกำหนดสิทธิ์แบบติ๊กเลือกได้ละเอียด 6 มิติ
          </p>
        </div>

        {isSuperAdmin ? (
          <button
            onClick={onOpenCreateUserModal}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 text-white shadow-sm transition shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>เพิ่มแอดมิน / บุคลากร</span>
          </button>
        ) : (
          <div className="text-xs text-slate-700 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1.5 font-semibold">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>ล็อกอินในฐานะ: {currentUser?.role?.name_th}</span>
          </div>
        )}
      </div>

      {/* Sub Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 flex-wrap">
        <button
          onClick={() => setActiveSubTab('matrix')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition ${
            activeSubTab === 'matrix'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
          }`}
        >
          <Key className="w-4 h-4" />
          <span>ตารางกำหนดสิทธิ์รายโมดูล (Granular RBAC Matrix)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('users')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition ${
            activeSubTab === 'users'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>จัดการผู้ดูแลระบบทั้ง 4 ระดับ ({users.length} บัญชี)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('toggle')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition ${
            activeSubTab === 'toggle'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200'
          }`}
        >
          <Power className="w-4 h-4" />
          <span>เปิด-ปิดระบบชั่วคราวรายโมดูล (Department Scope Test)</span>
        </button>
      </div>

      {/* SUB-TAB 1: GRANULAR PERMISSION MATRIX */}
      {activeSubTab === 'matrix' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Controls Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 shadow-xs">
            {/* Target Role Selector */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-700">เลือกบทบาทเป้าหมาย:</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {roles.map((r) => (
                  <button
                    key={r.code}
                    onClick={() => setSelectedRoleCode(r.code)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition ${
                      selectedRoleCode === r.code
                        ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {r.name_th.split('(')[0].trim()}
                  </button>
                ))}
              </div>
            </div>

            {/* Batch Actions & Save */}
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {isSuperAdmin && (
                <>
                  <button
                    onClick={() => handleBatchSetAll(true)}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition"
                    title="เลือกทุกสิทธิ์ทุกโมดูล"
                  >
                    เลือกทั้งหมด
                  </button>
                  <button
                    onClick={handleBatchReadOnly}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition"
                    title="กำหนดให้อ่านได้อย่างเดียว"
                  >
                    อ่านอย่างเดียว
                  </button>
                  <button
                    onClick={() => handleBatchSetAll(false)}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition"
                    title="ล้างสิทธิ์ทั้งหมด"
                  >
                    ล้างสิทธิ์
                  </button>
                  <button
                    onClick={handleSavePermissions}
                    disabled={isSaving}
                    className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50"
                  >
                    {isSaving ? (
                      <span>กำลังบันทึก...</span>
                    ) : saveSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>บันทึกสำเร็จแล้ว!</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>บันทึกตารางสิทธิ์</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Search & Filter */}
          <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 text-xs shadow-xs flex-wrap">
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="ค้นหาชื่อโมดูล หรือรหัส..."
                value={searchModule}
                onChange={(e) => setSearchModule(e.target.value)}
                className="w-full bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-semibold">กรองตามกลุ่มงาน:</span>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 font-medium focus:outline-none focus:border-sky-500"
              >
                <option value="ALL">ทุกกลุ่มงาน (5 กลุ่มงาน)</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name_th}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Granular Matrix Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-700 bg-slate-50 font-bold">
                    <th className="py-3 px-4 min-w-[240px]">โมดูลงาน (26 โมดูล)</th>
                    <th className="py-3 px-3 text-center">กลุ่มงานที่สังกัด</th>
                    <th className="py-3 px-3 text-center">Create (สร้าง)</th>
                    <th className="py-3 px-3 text-center">Read (อ่าน)</th>
                    <th className="py-3 px-3 text-center">Update (แก้ไข)</th>
                    <th className="py-3 px-3 text-center">Delete (ลบ)</th>
                    <th className="py-3 px-3 text-center">Approve (อนุมัติ)</th>
                    <th className="py-3 px-3 text-center">Configure (ตั้งค่า)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {modules
                    .filter((m) => {
                      const matchesSearch =
                        m.name_th.toLowerCase().includes(searchModule.toLowerCase()) ||
                        m.code.toLowerCase().includes(searchModule.toLowerCase());
                      const matchesDept = deptFilter === 'ALL' || m.current_department?.id === deptFilter;
                      return matchesSearch && matchesDept;
                    })
                    .map((mod) => {
                      const rowPerms = matrixState[mod.id] || {
                        can_create: false,
                        can_read: true,
                        can_update: false,
                        can_delete: false,
                        can_approve: false,
                        can_configure: false
                      };

                      return (
                        <tr key={mod.id} className="hover:bg-sky-50/30 transition">
                          <td className="py-2.5 px-4">
                            <span className="font-mono font-bold text-sky-700 text-xs block">
                              {mod.code}
                            </span>
                            <span className="text-slate-900 font-semibold text-xs">
                              {mod.name_th}
                            </span>
                            <span className="text-[11px] text-slate-500 block truncate max-w-xs">
                              {mod.description}
                            </span>
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            {mod.current_department ? (
                              <span
                                className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold border bg-white"
                                style={{
                                  backgroundColor: `${mod.current_department.color}12`,
                                  borderColor: `${mod.current_department.color}45`,
                                  color: mod.current_department.color
                                }}
                              >
                                {mod.current_department.name_th}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-xs">-</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={rowPerms.can_create}
                              onChange={() => handleCheckboxToggle(mod.id, 'can_create')}
                              disabled={!isSuperAdmin}
                              className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-0 focus:outline-none cursor-pointer disabled:opacity-50"
                            />
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={rowPerms.can_read}
                              onChange={() => handleCheckboxToggle(mod.id, 'can_read')}
                              disabled={!isSuperAdmin}
                              className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-0 focus:outline-none cursor-pointer disabled:opacity-50"
                            />
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={rowPerms.can_update}
                              onChange={() => handleCheckboxToggle(mod.id, 'can_update')}
                              disabled={!isSuperAdmin}
                              className="w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-0 focus:outline-none cursor-pointer disabled:opacity-50"
                            />
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={rowPerms.can_delete}
                              onChange={() => handleCheckboxToggle(mod.id, 'can_delete')}
                              disabled={!isSuperAdmin}
                              className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-0 focus:outline-none cursor-pointer disabled:opacity-50"
                            />
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={rowPerms.can_approve}
                              onChange={() => handleCheckboxToggle(mod.id, 'can_approve')}
                              disabled={!isSuperAdmin}
                              className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-0 focus:outline-none cursor-pointer disabled:opacity-50"
                            />
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={rowPerms.can_configure}
                              onChange={() => handleCheckboxToggle(mod.id, 'can_configure')}
                              disabled={!isSuperAdmin}
                              className="w-4 h-4 rounded border-slate-300 text-purple-600 focus:ring-0 focus:outline-none cursor-pointer disabled:opacity-50"
                            />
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

      {/* SUB-TAB 2: USERS & ADMIN ACCOUNTS MANAGEMENT */}
      {activeSubTab === 'users' && (
        <div className="space-y-6 animate-in fade-in">
          {/* Tier Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white border border-rose-200 p-4 rounded-xl shadow-xs">
              <div className="flex items-center justify-between text-rose-700 font-bold text-xs uppercase mb-1">
                <span>Tier 1: Super Admin</span>
              </div>
              <div className="text-lg font-bold text-slate-900">ผู้อำนวยการวิทยาลัยฯ</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                สิทธิ์สูงสุด: ลากย้ายโมดูล, เปิด-ปิดระบบ, สร้าง/ลบแอดมินรอง และเข้าถึง Backup/Logs
              </p>
            </div>

            <div className="bg-white border border-purple-200 p-4 rounded-xl shadow-xs">
              <div className="flex items-center justify-between text-purple-700 font-bold text-xs uppercase mb-1">
                <span>Tier 2: Deputy Admin</span>
              </div>
              <div className="text-lg font-bold text-slate-900">รองผู้อำนวยการฯ</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                ดูแลภาพรวม อนุมัติการปรับปรุงโครงสร้าง และกำกับติดตามตามที่ได้รับมอบหมาย
              </p>
            </div>

            <div className="bg-white border border-amber-200 p-4 rounded-xl shadow-xs">
              <div className="flex items-center justify-between text-amber-700 font-bold text-xs uppercase mb-1">
                <span>Tier 3: Dept Admins</span>
              </div>
              <div className="text-lg font-bold text-slate-900">หัวหน้ากลุ่มงาน (5 กลุ่ม)</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                ควบคุมเฉพาะโมดูลที่สังกัดอยู่ในกลุ่มงานของตนเองเท่านั้น ห้ามก้าวก่ายข้ามกลุ่มงาน
              </p>
            </div>

            <div className="bg-white border border-sky-200 p-4 rounded-xl shadow-xs">
              <div className="flex items-center justify-between text-sky-700 font-bold text-xs uppercase mb-1">
                <span>Tier 4: Staff &amp; Users</span>
              </div>
              <div className="text-lg font-bold text-slate-900">หัวหน้างาน / ครู / นร.</div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                บันทึกคะแนน e-Grading, เยี่ยมบ้าน GPS, ออกเลขสารบรรณ, ดูเกรดตามบทบาท
              </p>
            </div>
          </div>

          {/* User List Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-sky-600" />
                <span>รายชื่อผู้ใช้งานและบทบาทในระบบทั้งหมด ({users.length} บัญชี)</span>
              </h4>
              <span className="text-xs text-slate-500 font-mono">Taksin Rayong Identity &amp; Access</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 bg-slate-50/50 font-bold">
                    <th className="py-3 px-4">ชื่อ-นามสกุล / ตำแหน่ง</th>
                    <th className="py-3 px-3">ชื่อบัญชี (Username)</th>
                    <th className="py-3 px-3">ระดับบทบาท (Role)</th>
                    <th className="py-3 px-3">สังกัดกลุ่มงาน</th>
                    <th className="py-3 px-3">อีเมล / โทรศัพท์</th>
                    <th className="py-3 px-3 text-center">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {users.map((u) => {
                    const dept = departments.find((d) => d.id === u.department_id);
                    const role = roles.find((r) => r.id === u.role_id);
                    const isSelf = currentUser?.id === u.id;

                    return (
                      <tr key={u.id} className="hover:bg-sky-50/30 transition">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                            <span>{u.full_name}</span>
                            {isSelf && (
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                คุณ
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">{u.position_title}</div>
                        </td>

                        <td className="py-3 px-3 font-mono font-semibold text-sky-700">
                          {u.username}
                        </td>

                        <td className="py-3 px-3">
                          <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${getTierBadge(role?.tier_level || 4)}`}>
                            {role?.name_th || u.role_code}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          {dept ? (
                            <span
                              className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold border"
                              style={{
                                backgroundColor: `${dept.color}12`,
                                borderColor: `${dept.color}45`,
                                color: dept.color
                              }}
                            >
                              {dept.name_th}
                            </span>
                          ) : (
                            <span className="text-slate-500 font-sans text-xs">ส่วนกลางวิทยาลัยฯ</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-slate-700 font-mono text-xs">
                          <div>{u.email}</div>
                          <div className="text-slate-500 text-[11px]">{u.phone}</div>
                        </td>

                        <td className="py-3 px-3 text-center">
                          {isSuperAdmin && !isSelf && u.role_code !== 'SUPER_ADMIN' ? (
                            confirmDeleteUserId === u.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(u.id)}
                                  className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-bold"
                                >
                                  ยืนยัน
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[11px] font-bold"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUserId(u.id)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 transition"
                                title="ลบบัญชีผู้ใช้งานนี้"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          ) : (
                            <span className="text-slate-400 font-mono text-xs">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {rbacError && (
              <div className="m-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-semibold">
                {rbacError}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: MODULE MAINTENANCE TOGGLE & DEPARTMENT SCOPE ENFORCEMENT */}
      {activeSubTab === 'toggle' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Interactive Instructions */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 text-xs text-slate-700 leading-relaxed space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-amber-800 text-sm">
              <Sliders className="w-4 h-4 text-amber-600" />
              <span>ขอบเขตสิทธิ์แอดมินประจำกลุ่มงาน (Department Admin Scope Enforcement)</span>
            </div>
            <p>
              <strong>Department Admin (หัวหน้ากลุ่มงานทั้ง 5 กลุ่ม)</strong> มีสิทธิ์เปิด-ปิดการใช้งานหรือปรับปรุง <strong>เฉพาะโมดูลที่สังกัดอยู่ในกลุ่มงานของตนเองเท่านั้น</strong> ไม่สามารถแก้ไขข้ามกลุ่มงานได้
            </p>
            <p className="text-slate-600">
              * สามารถทดสอบได้จริงโดยสร้างบัญชีหัวหน้ากลุ่มงานในหน้า &quot;จัดการผู้ใช้งาน &amp; ลงทะเบียน&quot; แล้วเข้าสู่ระบบด้วยบัญชีนั้น
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {modules.map((mod) => {
              const isMaintenance = mod.status === 'MAINTENANCE';
              const currentDept = mod.current_department;

              return (
                <div
                  key={mod.id}
                  className={`p-4 rounded-xl border transition flex flex-col justify-between shadow-xs ${
                    isMaintenance
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-white border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono font-bold text-xs text-sky-700">{mod.code}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          isMaintenance
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {mod.status}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 leading-snug">{mod.name_th}</h4>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                      {mod.description}
                    </p>

                    <div className="mt-3">
                      <span className="text-[11px] text-slate-500 block mb-0.5">สังกัดกลุ่มงานปัจจุบัน:</span>
                      {currentDept ? (
                        <span
                          className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold border"
                          style={{
                            backgroundColor: `${currentDept.color}12`,
                            borderColor: `${currentDept.color}45`,
                            color: currentDept.color
                          }}
                        >
                          {currentDept.name_th}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 font-mono truncate max-w-[140px]">
                      {mod.route_path}
                    </span>

                    <button
                      onClick={() => onToggleModuleStatus(mod.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        isMaintenance
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                      }`}
                      title="กดเพื่อสลับสถานะโมดูล (ตรวจสอบสิทธิ์ตามกลุ่มงานของผู้ล็อกอิน)"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{isMaintenance ? 'เปิดระบบ' : 'ปิดปรับปรุง'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
