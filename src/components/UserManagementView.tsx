/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Real User Management, Staff Directory & Direct Avatar Upload Console (PostgreSQL + Supabase Storage)
 */

import React, { useState, useMemo, useRef } from 'react';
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
  Upload
} from 'lucide-react';
import {
  AVATAR_FILE_ACCEPT,
  canUserUploadAvatarForAnyone,
  canUserUploadAvatarForUser,
  uploadAvatarDirect
} from '../utils/avatarUpload.ts';
import { AvatarImage } from './AvatarImage.tsx';

interface UserManagementViewProps {
  users: User[];
  roles: Role[];
  departments: Department[];
  currentUser: (User & { role?: { name_th: string; tier_level: number }; department?: { name_th: string; code: string } | null }) | null;
  onOpenCreateUserModal: () => void;
  onRefreshData: () => Promise<void> | void;
  onShowToast: (message: string) => void;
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
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');

  // Inline Edit User Modal
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPosition, setEditPosition] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRoleId, setEditRoleId] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editNewPassword, setEditNewPassword] = useState('');
  const [uploadingModalAvatar, setUploadingModalAvatar] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Quick row avatar upload state
  const quickUploadInputRef = useRef<HTMLInputElement | null>(null);
  const modalAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const [quickUploadingUserId, setQuickUploadingUserId] = useState<string | null>(null);
  const [quickTargetUser, setQuickTargetUser] = useState<User | null>(null);

  // Two-step inline delete confirmation (no window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // RBAC: Super Admin, Deputy Admin, Department Admin, and HR Staff can upload/edit photos for ALL staff
  const canManageUsers = canUserUploadAvatarForAnyone(currentUser);
  const isSuperAdmin = currentUser?.role_code === 'SUPER_ADMIN';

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

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (deptFilter !== 'ALL') {
        if (deptFilter === 'CENTRAL' && u.department_id) return false;
        if (deptFilter !== 'CENTRAL' && u.department_id !== deptFilter) return false;
      }
      if (roleFilter !== 'ALL' && u.role_code !== roleFilter) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.position_title || '').toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, deptFilter, roleFilter]);

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.is_active).length;
    const adminsAndHeads = users.filter((u) =>
      ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(u.role_code)
    ).length;
    const operational = users.filter((u) =>
      ['STAFF', 'MODULE_LEAD', 'TEACHER'].includes(u.role_code)
    ).length;
    return { total, active, adminsAndHeads, operational };
  }, [users]);

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setEditFullName(u.full_name);
    setEditPosition(u.position_title || '');
    setEditPhone(u.phone || '');
    setEditRoleId(u.role_id);
    setEditDeptId(u.department_id || '');
    setEditAvatarUrl(u.avatar_url || '');
    setEditIsActive(u.is_active);
    setEditNewPassword('');
    setEditError(null);
  };

  // Trigger quick row avatar upload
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
      onShowToast(
        `อัปโหลดรูปโปรไฟล์ของ "${target.full_name}" เข้าสู่ Supabase Storage (${result.bucket}/avatars/) และบันทึกลง PostgreSQL สำเร็จ`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'อัปโหลดรูปโปรไฟล์ไม่สำเร็จ');
    } finally {
      setQuickUploadingUserId(null);
      setQuickTargetUser(null);
      e.target.value = '';
    }
  };

  // Upload avatar inside Edit User Modal -> immediately uploads to Supabase Storage and persists to PostgreSQL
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
        avatar_url: editAvatarUrl || null,
        is_active: editIsActive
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

      setEditingUser(null);
      await onRefreshData();
      onShowToast(json.message || 'อัปเดตข้อมูลและรูปโปรไฟล์บุคลากรสำเร็จ');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (u: User) => {
    if (!canManageUsers) return;
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !u.is_active })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onShowToast(json.error || 'เปลี่ยนสถานะบัญชีไม่สำเร็จ');
        return;
      }
      await onRefreshData();
      onShowToast(
        `${u.is_active ? 'ระงับการใช้งาน' : 'เปิดใช้งาน'}บัญชี ${u.full_name} เรียบร้อยแล้ว`
      );
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะบัญชี');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!isSuperAdmin) return;
    setDeletingId(userId);
    try {
      const res = await fetch(`/api/users/${userId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onShowToast(json.error || 'ลบบัญชีไม่สำเร็จ');
        return;
      }
      setConfirmDeleteId(null);
      await onRefreshData();
      onShowToast(json.message || 'ลบบัญชีผู้ใช้งานเรียบร้อยแล้ว');
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการลบบัญชี');
    } finally {
      setDeletingId(null);
    }
  };

  const getRoleBadgeStyle = (code: string) => {
    switch (code) {
      case 'SUPER_ADMIN':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      case 'DEPUTY_ADMIN':
        return 'bg-purple-50 text-purple-800 border-purple-200';
      case 'DEPARTMENT_ADMIN':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'MODULE_LEAD':
        return 'bg-sky-50 text-sky-800 border-sky-200';
      case 'STAFF':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Hidden input for quick row avatar upload */}
      <input
        ref={quickUploadInputRef}
        type="file"
        accept={AVATAR_FILE_ACCEPT}
        className="hidden"
        onChange={handleQuickAvatarFileSelected}
      />

      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold mb-2">
              <Users className="w-4 h-4 text-sky-600" />
              <span>User Management &amp; Direct Avatar Upload (Supabase Storage: college-assets/avatars/)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              ลงทะเบียนและจัดการรายชื่อบุคลากร กำหนดกลุ่มงาน &amp; อัปโหลดรูปโปรไฟล์
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              แอดมินหลัก (Super Admin), แอดมินรอง (Department Admin) และเจ้าหน้าที่งานบุคลากร สามารถอัปโหลดและเปลี่ยนรูปถ่ายให้บุคลากรทุกคนได้ • บุคลากรทั่วไปเปลี่ยนได้เฉพาะรูปของตนเอง
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canManageUsers ? (
              <button
                type="button"
                onClick={onOpenCreateUserModal}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm transition flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>เพิ่มบุคลากร / ตั้งสิทธิ์ใหม่</span>
              </button>
            ) : (
              <div className="px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold">
                สิทธิ์ปัจจุบัน: เปลี่ยนรูปถ่ายโปรไฟล์และแก้ไขข้อมูลของตนเอง
              </div>
            )}
          </div>
        </div>

        {/* Summary KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-100 tabular-nums">
          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200">
            <div className="text-xs text-slate-600 font-semibold">บุคลากรทั้งหมดในระบบ</div>
            <div className="text-2xl font-extrabold text-sky-800 font-mono mt-1">{stats.total}</div>
          </div>
          <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-xs text-slate-600 font-semibold">บัญชีที่เปิดใช้งาน (Active)</div>
            <div className="text-2xl font-extrabold text-emerald-800 font-mono mt-1">{stats.active}</div>
          </div>
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200">
            <div className="text-xs text-slate-600 font-semibold">ผู้บริหาร / หัวหน้ากลุ่มงาน</div>
            <div className="text-2xl font-extrabold text-amber-800 font-mono mt-1">{stats.adminsAndHeads}</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-600 font-semibold">ผู้ปฏิบัติงาน / ครู</div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono mt-1">{stats.operational}</div>
          </div>
        </div>
      </div>

      {/* Filters + Users Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อ-นามสกุล, อีเมล, Username หรือตำแหน่ง..."
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 font-semibold focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">ทุกกลุ่มงาน ({departments.length})</option>
              <option value="CENTRAL">ส่วนกลาง / ผู้บริหารวิทยาลัย</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.code}] {d.name_th}
                </option>
              ))}
            </select>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 font-semibold focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">ทุกระดับสิทธิ์ ({roles.length})</option>
              {roles.map((r) => (
                <option key={r.id} value={r.code}>
                  [ระดับ {r.tier_level}] {r.name_th}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4 font-bold">บุคลากร / รูปถ่ายโปรไฟล์</th>
                <th className="py-3.5 px-4 font-bold">ตำแหน่ง</th>
                <th className="py-3.5 px-4 font-bold">กลุ่มงานที่สังกัด</th>
                <th className="py-3.5 px-4 font-bold">ระดับสิทธิ์การเข้าถึง</th>
                <th className="py-3.5 px-4 font-bold text-center">สถานะบัญชี</th>
                <th className="py-3.5 px-4 font-bold text-right">จัดการข้อมูล / อัปโหลดรูป</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    ไม่พบรายชื่อบุคลากรที่ตรงกับเงื่อนไขการค้นหา
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const dept = u.department_id ? deptById.get(u.department_id) : null;
                  const role = roleById.get(u.role_id);
                  const isSelf = currentUser?.id === u.id;
                  const canEditThisUser = canUserUploadAvatarForUser(currentUser, u.id);
                  const awaitingDelete = confirmDeleteId === u.id;
                  const isUploadingRow = quickUploadingUserId === u.id;

                  return (
                    <tr key={u.id} className="hover:bg-sky-50/30 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            onClick={() => canEditThisUser && handleTriggerQuickAvatarUpload(u)}
                            className={`relative w-11 h-12 rounded-xl overflow-hidden bg-gradient-to-br from-sky-600 to-blue-700 text-white font-bold flex items-center justify-center text-xs shrink-0 border border-slate-200 shadow-2xs ${
                              canEditThisUser ? 'cursor-pointer group' : ''
                            }`}
                            title={
                              canEditThisUser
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
                            {canEditThisUser && (
                              <span className="absolute -bottom-0.5 -right-0.5 bg-sky-600 text-white p-0.5 rounded-tl-md shadow">
                                <Camera className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span>{u.full_name}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                                  คุณ
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {u.email} • @{u.username}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{u.position_title || '-'}</div>
                        {u.phone && <div className="text-[11px] text-slate-500 font-mono">{u.phone}</div>}
                      </td>

                      <td className="py-3.5 px-4">
                        {dept ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                            <Building2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>{dept.name_th}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 font-semibold">
                            ส่วนกลาง / ผู้บริหารรวม
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-bold whitespace-nowrap ${getRoleBadgeStyle(
                            u.role_code
                          )}`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>{role?.name_th || u.role_code}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          disabled={!canManageUsers || isSelf}
                          onClick={() => handleToggleActive(u)}
                          title={
                            isSelf
                              ? 'ไม่สามารถระงับบัญชีตนเอง'
                              : canManageUsers
                                ? 'คลิกเพื่อเปิด/ระงับการใช้งานบัญชี'
                                : undefined
                          }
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
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {canEditThisUser ? (
                          <div className="inline-flex items-center gap-1.5 justify-end flex-wrap">
                            <button
                              type="button"
                              disabled={isUploadingRow}
                              onClick={() => handleTriggerQuickAvatarUpload(u)}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold transition inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-50"
                              title="อัปโหลดรูปถ่ายโปรไฟล์เข้าสู่ Supabase Storage (college-assets/avatars/)"
                            >
                              <Upload className="w-3.5 h-3.5 text-sky-600" />
                              <span>{isUploadingRow ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปถ่ายโปรไฟล์'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 font-semibold transition inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>แก้ไขข้อมูล</span>
                            </button>

                            {isSuperAdmin && !isSelf && (
                              awaitingDelete ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={deletingId === u.id}
                                    onClick={() => handleDeleteUser(u.id)}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold transition whitespace-nowrap cursor-pointer"
                                  >
                                    ยืนยันลบ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition cursor-pointer"
                                  >
                                    ยกเลิก
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(u.id)}
                                  className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 hover:border-rose-300 transition cursor-pointer"
                                  title="ลบบัญชีผู้ใช้งาน"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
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
      </div>

      {/* Edit User Info, Role, Department & Direct Avatar Upload Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-sky-50 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  แก้ไขข้อมูลบุคลากรและรูปถ่ายโปรไฟล์: {editingUser.full_name}
                </h3>
                <p className="text-xs text-slate-500 font-mono">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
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
                    className="w-16 h-20 rounded-xl overflow-hidden bg-gradient-to-br from-sky-600 to-blue-700 text-white font-bold text-base flex items-center justify-center border-2 border-white shadow-sm shrink-0 cursor-pointer"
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
                      รูปถ่ายโปรไฟล์บุคลากร (Supabase Storage)
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      รองรับไฟล์ .jpg, .png, .webp ปรับขนาดอัตโนมัติและบันทึกเข้า Bucket <code className="font-mono text-sky-800">college-assets/avatars/</code> ทันที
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
                    className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingModalAvatar ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปถ่ายโปรไฟล์'}</span>
                  </button>
                  {editAvatarUrl && (
                    <button
                      type="button"
                      onClick={() => setEditAvatarUrl('')}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                      title="ลบรูปโปรไฟล์"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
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
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์โทรศัพท์</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ตำแหน่งทางราชการ</label>
                <input
                  type="text"
                  value={editPosition}
                  onChange={(e) => setEditPosition(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>

              {canManageUsers && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">กำหนดระดับสิทธิ์การเข้าถึง (Role)</label>
                    <select
                      value={editRoleId}
                      onChange={(e) => setEditRoleId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                    >
                      {(isSuperAdmin ? roles : roles.filter((r) => r.code !== 'SUPER_ADMIN')).map((r) => (
                        <option key={r.id} value={r.id}>
                          [ระดับ {r.tier_level}] {r.name_th} ({r.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">กำหนดกลุ่มงานที่สังกัด</label>
                    <select
                      value={editDeptId}
                      onChange={(e) => setEditDeptId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                    >
                      <option value="">-- ส่วนกลาง / ไม่ระบุกลุ่มงาน --</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          [{d.code}] {d.name_th}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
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
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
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
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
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
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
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
