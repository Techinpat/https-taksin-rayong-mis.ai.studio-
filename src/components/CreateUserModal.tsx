/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Role, Department, User } from '../types/schema.ts';
import {
  X,
  UserPlus,
  ShieldAlert,
  CheckCircle,
  AlertCircle,
  Lock,
  Eye,
  EyeOff,
  Upload,
  Camera,
  Trash2
} from 'lucide-react';
import {
  AVATAR_FILE_ACCEPT,
  canUserUploadAvatarForAnyone,
  uploadAvatarDirect
} from '../utils/avatarUpload.ts';
import { AvatarImage } from './AvatarImage.tsx';

interface CreateUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  roles: Role[];
  departments: Department[];
  currentUser: (User & { role?: { tier_level: number } }) | null;
  onUserCreated: (newUser: User) => void;
}

export const CreateUserModal: React.FC<CreateUserModalProps> = ({
  isOpen,
  onClose,
  roles,
  departments,
  currentUser,
  onUserCreated
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [positionTitle, setPositionTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen && roles.length > 0 && !selectedRoleId) {
      const preferred =
        roles.find((r) => r.code === 'DEPARTMENT_ADMIN') ||
        roles.find((r) => r.code === 'STAFF') ||
        roles[0];
      if (preferred) setSelectedRoleId(preferred.id);
    }
  }, [isOpen, roles, selectedRoleId]);

  if (!isOpen) return null;

  const canManageUsers = canUserUploadAvatarForAnyone(currentUser);

  const mergedRoles: Role[] = [
    ...roles,
    ...(!roles.some((r) => r.code === 'PAO_EDUCATION')
      ? [
          {
            id: 'role-pao-education',
            code: 'PAO_EDUCATION' as const,
            name_th: 'กองการศึกษา ศาสนา และวัฒนธรรม (ต้นสังกัด อบจ.ระยอง • Read-Only)',
            name_en: 'PAO Division of Education, Religion and Culture (Read-Only Oversight)',
            tier_level: 2 as const,
            description:
              'หน่วยงานต้นสังกัด อบจ.ระยอง (สิทธิ์ Read-Only ดูรายงานสถิติผู้เรียน 10 สาขาวิชา อัตราเข้าเรียน/การสอน ผลสัมฤทธิ์ และงานประกันคุณภาพ IQA/EQA)',
          },
        ]
      : []),
    ...(!roles.some((r) => r.code === 'PAO_STRATEGY')
      ? [
          {
            id: 'role-pao-strategy',
            code: 'PAO_STRATEGY' as const,
            name_th: 'สำนักยุทธศาสตร์และงบประมาณ (ต้นสังกัด อบจ.ระยอง • Read-Only)',
            name_en: 'PAO Bureau of Strategy and Budget (Read-Only Oversight)',
            tier_level: 2 as const,
            description:
              'หน่วยงานต้นสังกัด อบจ.ระยอง (สิทธิ์ Read-Only ดูรายงานแผนพัฒนา 5 ปี แผนปฏิบัติการประจำปี สถานะโครงการรายไตรมาส และการเบิกจ่ายงบประมาณ)',
          },
        ]
      : []),
  ];

  const availableRoles =
    currentUser?.role_code === 'SUPER_ADMIN'
      ? mergedRoles
      : mergedRoles.filter((r) => r.code !== 'SUPER_ADMIN');

  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setError(null);
    try {
      const res = await uploadAvatarDirect(file, {
        leaderName: fullName || undefined,
        width: 360,
        height: 440
      });
      setAvatarUrl(res.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปโหลดรูปโปรไฟล์ไม่สำเร็จ');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageUsers) {
      setError('เฉพาะ Admin หรือเจ้าหน้าที่งานบุคลากรเท่านั้นที่สามารถสร้างบัญชีบุคลากรใหม่ได้');
      return;
    }

    if (!fullName.trim() || !email.trim() || !selectedRoleId) {
      setError('กรุณากรอกชื่อ-นามสกุล อีเมล และระดับสิทธิ์ให้ครบถ้วน');
      return;
    }

    if (!password || password.length < 6) {
      setError('กรุณากำหนดรหัสผ่านเริ่มต้นอย่างน้อย 6 ตัวอักษร');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const resolvedUsername =
        username.trim() || email.trim().split('@')[0] || `user${Date.now()}`;

      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: resolvedUsername,
          password,
          full_name: fullName.trim(),
          position_title: positionTitle.trim(),
          email: email.trim(),
          phone: phone.trim(),
          role_id: selectedRoleId,
          department_id: selectedDeptId || null,
          avatar_url: avatarUrl || null
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'สร้างบัญชีไม่สำเร็จ');
      }

      setUsername('');
      setPassword('');
      setFullName('');
      setPositionTitle('');
      setEmail('');
      setPhone('');
      setAvatarUrl('');
      setSelectedDeptId('');
      onUserCreated(data.data);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างบัญชี');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-sky-50/80 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center border border-sky-200">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">เพิ่มบุคลากร / ตั้งสิทธิ์ผู้ใช้งานใหม่</h3>
              <p className="text-xs text-slate-500">บันทึกลงฐานข้อมูล PostgreSQL พร้อมอัปโหลดรูปเข้า Supabase Storage</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {!canManageUsers && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0" />
              <span>
                คำเตือน: บัญชี <strong>{currentUser?.full_name}</strong> ไม่มีสิทธิ์สร้างผู้ใช้งาน
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Direct Web Avatar Upload Section */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="w-14 h-16 rounded-xl overflow-hidden bg-gradient-to-br from-sky-600 to-blue-700 text-white font-bold text-sm flex items-center justify-center border border-sky-200 shrink-0 cursor-pointer"
              >
                <AvatarImage
                  src={avatarUrl}
                  alt={fullName || 'Preview'}
                  fallbackIcon={<Camera className="w-5 h-5 text-white/90" />}
                  imgClassName="w-full h-full object-cover bg-white"
                  fallbackClassName="w-full h-full flex items-center justify-center text-white"
                />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">รูปถ่ายโปรไฟล์บุคลากร</div>
                <p className="text-[11px] text-slate-500">
                  รองรับ .jpg, .png, .webp (ปรับขนาดอัตโนมัติและอัปโหลดเข้า college-assets/avatars/)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept={AVATAR_FILE_ACCEPT}
                className="hidden"
                onChange={handleAvatarFileSelected}
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingAvatar ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปถ่ายโปรไฟล์'}</span>
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                  title="ลบรูปภาพ"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                อีเมลองค์กร (Email) *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@trct.ac.th"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ชื่อผู้ใช้งาน (Username)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="เว้นว่างเพื่อใช้ชื่อหน้าอีเมล"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ชื่อ-นามสกุล *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="เช่น นายวิชัย รักษ์ความดี"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                รหัสผ่านเริ่มต้น (อย่างน้อย 6 ตัว) *
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กำหนดรหัสผ่าน"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-9 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ตำแหน่งทางราชการ
              </label>
              <input
                type="text"
                value={positionTitle}
                onChange={(e) => setPositionTitle(e.target.value)}
                placeholder="เช่น หัวหน้ากลุ่มงานแผนงานฯ"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                เบอร์โทรศัพท์
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
              />
            </div>
          </div>

          {/* Role Tier Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              สิทธิ์การเข้าถึง (Admin / หัวหน้ากลุ่มงาน / ผู้ปฏิบัติงาน) *
            </label>
            <select
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
            >
              {availableRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  [ระดับ {r.tier_level}] {r.name_th} ({r.code})
                </option>
              ))}
            </select>
          </div>

          {/* Department Attachment */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              สังกัดกลุ่มงานหลัก
            </label>
            <select
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
            >
              <option value="">-- ส่วนกลาง / ผู้บริหารระดับวิทยาลัย --</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.code}] {d.name_th}
                </option>
              ))}
            </select>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !canManageUsers}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white shadow-sm transition disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>กำลังบันทึกลง PostgreSQL...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>ยืนยันเพิ่มบุคลากร</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
