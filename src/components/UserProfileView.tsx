/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Personal Profile, Direct Avatar Upload & Password Update View (Accessible by All Roles)
 */

import React, { useState, useRef, useEffect } from 'react';
import { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  User as UserIcon,
  Phone,
  Briefcase,
  Building2,
  Mail,
  Lock,
  Save,
  CheckCircle2,
  AlertCircle,
  Camera,
  Upload,
  Trash2
} from 'lucide-react';
import { AVATAR_FILE_ACCEPT, uploadAvatarDirect } from '../utils/avatarUpload.ts';
import { AvatarImage } from './AvatarImage.tsx';
import { NoTranslate } from './LanguageSelector.tsx';

interface UserProfileViewProps {
  currentUser: EnrichedAuthUser;
  onProfileUpdated: (updated: EnrichedAuthUser) => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({ currentUser, onProfileUpdated }) => {
  const [fullName, setFullName] = useState(currentUser.full_name || '');
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [positionTitle, setPositionTitle] = useState(currentUser.position_title || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatar_url || '');
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    setFullName(currentUser.full_name || '');
    setPhone(currentUser.phone || '');
    setPositionTitle(currentUser.position_title || '');
    setAvatarUrl(currentUser.avatar_url || '');
    setAvatarLoadFailed(false);
  }, [
    currentUser.id,
    currentUser.full_name,
    currentUser.phone,
    currentUser.position_title,
    currentUser.avatar_url
  ]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isStudentOrParent = ['STUDENT', 'PARENT'].includes(currentUser.role_code);

  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setMessage(null);
    try {
      const result = await uploadAvatarDirect(file, {
        targetUserId: currentUser.id,
        leaderName: fullName || currentUser.full_name,
        width: 360,
        height: 440
      });
      setAvatarUrl(result.publicUrl);
      onProfileUpdated({
        ...currentUser,
        ...(result.user || {}),
        avatar_url: result.publicUrl
      });
      setMessage({
        text: result.message || 'อัปโหลดรูปถ่ายโปรไฟล์เข้าสู่ Supabase Storage (college-assets/avatars/) สำเร็จ',
        type: 'success'
      });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอัปโหลดรูปถ่ายโปรไฟล์',
        type: 'error'
      });
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    setMessage(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar_url: null })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถลบรูปโปรไฟล์ได้');
      }
      setAvatarUrl('');
      onProfileUpdated({ ...currentUser, avatar_url: undefined });
      setMessage({ text: 'ลบรูปถ่ายโปรไฟล์เรียบร้อยแล้ว', type: 'success' });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลบรูปโปรไฟล์',
        type: 'error'
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (!fullName.trim()) {
      setMessage({ text: 'กรุณากรอกชื่อ-นามสกุล', type: 'error' });
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setMessage({ text: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร', type: 'error' });
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      setMessage({ text: 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim(),
          position_title: isStudentOrParent ? undefined : positionTitle.trim(),
          avatar_url: avatarUrl || null,
          password: newPassword || undefined
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'บันทึกโปรไฟล์ไม่สำเร็จ');
      }
      onProfileUpdated(json.data);
      setNewPassword('');
      setConfirmPassword('');
      setMessage({ text: 'บันทึกข้อมูลโปรไฟล์ส่วนตัวลงฐานข้อมูลเรียบร้อยแล้ว', type: 'success' });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกโปรไฟล์',
        type: 'error'
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-4">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="relative w-20 h-24 rounded-2xl overflow-hidden bg-gradient-to-br from-sky-600 to-blue-700 text-white font-bold text-xl flex items-center justify-center shadow-sm border-2 border-sky-200 shrink-0 cursor-pointer group"
              title="คลิกเพื่ออัปโหลดรูปถ่ายโปรไฟล์"
            >
              <AvatarImage
                src={avatarUrl}
                alt={currentUser.full_name}
                initials={currentUser.full_name.slice(0, 2)}
                imgClassName="w-full h-full object-cover bg-white"
                fallbackClassName="w-full h-full flex items-center justify-center text-xl font-bold text-white"
                onStatusChange={(failed) => setAvatarLoadFailed(failed)}
              />
              <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                <Camera className="w-5 h-5 text-white" />
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">โปรไฟล์ส่วนตัว (My Profile)</h2>
              <div className="flex items-center gap-2 flex-wrap mt-1">
                <NoTranslate className="text-xs font-bold px-2.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                  {currentUser.role?.name_th || currentUser.role_code}
                </NoTranslate>
                {currentUser.department && (
                  <NoTranslate className="text-xs font-semibold px-2.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    {currentUser.department.name_th}
                  </NoTranslate>
                )}
                {currentUser.student_code && (
                  <NoTranslate className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                    รหัสนักเรียน: {currentUser.student_code}
                  </NoTranslate>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                รองรับการอัปโหลดรูปถ่ายโปรไฟล์ (.jpg, .png, .webp) ปรับขนาดอัตโนมัติและเก็บใน Supabase Storage (college-assets/avatars/)
              </p>
              {avatarLoadFailed && avatarUrl && (
                <p className="text-[11px] text-amber-700 font-semibold mt-1">
                  ไม่พบไฟล์รูปเดิมในเซิร์ฟเวอร์ (อาจเป็นไฟล์เก่าก่อนเชื่อม Storage) กรุณากด "อัปโหลดรูปถ่ายโปรไฟล์" ใหม่อีกครั้ง
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingAvatar ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปถ่ายโปรไฟล์'}</span>
            </button>
            {avatarUrl && (
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={handleRemoveAvatar}
                className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                title="ลบรูปโปรไฟล์"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {message && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อผู้ใช้งาน (Username)</label>
              <input
                type="text"
                disabled
                value={currentUser.username}
                className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-600 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">อีเมล</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  disabled
                  value={currentUser.email}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-600 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อ-นามสกุล *</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์โทรศัพท์</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08X-XXX-XXXX"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                />
              </div>
            </div>
          </div>

          {!isStudentOrParent && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">ตำแหน่งงาน</label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={positionTitle}
                  onChange={(e) => setPositionTitle(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>
            </div>
          )}

          {!isStudentOrParent && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-sky-600" />
                <span>เปลี่ยนรหัสผ่าน (เว้นว่างหากไม่ต้องการเปลี่ยน)</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="ยืนยันรหัสผ่านใหม่"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                />
              </div>
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
