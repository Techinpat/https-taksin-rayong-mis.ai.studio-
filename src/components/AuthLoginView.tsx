/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dual-Mode Real PostgreSQL Authentication Portal:
 * 1) Staff / Teacher / Executive Portal (Email / Username + Password + Registration)
 * 2) Student / Parent Portal (Student Code + Citizen ID or Birth Date)
 */

import React, { useState, useEffect } from 'react';
import { Department, User } from '../types/schema.ts';
import { AUTH_TOKEN_STORAGE_KEY } from '../main.tsx';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../constants/brandingAssets.ts';
import {
  LogIn,
  UserPlus,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Building2,
  User as UserIcon,
  Phone,
  Briefcase,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  Users,
  IdCard,
  Hash
} from 'lucide-react';

export type EnrichedAuthUser = User & {
  role?: { name_th: string; tier_level: number };
  department?: { name_th: string; code: string } | null;
};

interface AuthLoginViewProps {
  onAuthenticated: (user: EnrichedAuthUser) => void;
}

export const AuthLoginView: React.FC<AuthLoginViewProps> = ({ onAuthenticated }) => {
  const [portalGroup, setPortalGroup] = useState<'staff' | 'student'>('staff');
  const [staffSubMode, setStaffSubMode] = useState<'login' | 'register'>('login');
  const [departments, setDepartments] = useState<Department[]>([]);

  // Staff Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Student / Parent Login fields
  const [studentLoginType, setStudentLoginType] = useState<'STUDENT' | 'PARENT'>('STUDENT');
  const [studentCode, setStudentCode] = useState('');
  const [studentCredential, setStudentCredential] = useState('');

  // Staff Register fields
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPosition, setRegPosition] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regDepartmentId, setRegDepartmentId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/departments')
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setDepartments(json.data);
        }
      })
      .catch(() => {
        // Handled cleanly if DB temporarily unavailable
      });
  }, []);

  const handleStaffLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!identifier.trim() || !loginPassword) {
      setError('กรุณากรอกอีเมล/ชื่อผู้ใช้งาน และรหัสผ่าน');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password: loginPassword
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'เข้าสู่ระบบไม่สำเร็จ');
      }

      if (json.token) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, json.token);
      }
      onAuthenticated(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStudentLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!studentCode.trim() || !studentCredential.trim()) {
      setError('กรุณากรอกรหัสประจำตัวนักเรียน และเลขบัตรประชาชน หรือวันเดือนปีเกิด');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_code: studentCode.trim(),
          credential: studentCredential.trim(),
          login_type: studentLoginType
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'รหัสประจำตัวนักเรียน หรือเลขบัตรประชาชน/วันเกิดไม่ถูกต้อง');
      }

      if (json.token) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, json.token);
      }
      onAuthenticated(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการตรวจสอบข้อมูลนักเรียน');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!regFullName.trim() || !regEmail.trim() || !regPassword) {
      setError('กรุณากรอกชื่อ-นามสกุล อีเมล และรหัสผ่านให้ครบถ้วน');
      return;
    }
    if (regPassword.length < 6) {
      setError('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: regFullName.trim(),
          username: regUsername.trim() || undefined,
          email: regEmail.trim(),
          position_title: regPosition.trim() || 'ผู้ปฏิบัติงาน / บุคลากร',
          phone: regPhone.trim(),
          department_id: regDepartmentId || null,
          password: regPassword
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'ลงทะเบียนผู้ใช้งานไม่สำเร็จ');
      }

      if (json.token) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, json.token);
      }
      onAuthenticated(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลงทะเบียน');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-emerald-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="h-1.5 fixed top-0 left-0 right-0 bg-gradient-to-r from-amber-500 via-sky-600 to-emerald-500 z-40" />

      <div className="max-w-xl w-full mx-auto space-y-6 pb-14">
        {/* Institutional Dual Logos Header */}
        <div className="text-center space-y-3">
          <div className="flex items-center justify-center gap-4">
            <img
              src={COLLEGE_LOGO_SRC}
              data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
              onError={handleCollegeLogoError}
              alt="ตราสัญลักษณ์ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
              className="w-[82px] h-[82px] sm:w-[101px] sm:h-[101px] rounded-full overflow-hidden object-cover bg-white border-2 border-sky-300 shadow-md shrink-0"
            />
            <img
              src={PAO_RAYONG_LOGO_SRC}
              data-supabase-src={SUPABASE_PAO_LOGO_URL}
              onError={handlePaoLogoError}
              alt="ตราสัญลักษณ์ องค์การบริหารส่วนจังหวัดระยอง"
              className="w-[78px] h-[78px] sm:w-[96px] sm:h-[96px] rounded-full overflow-hidden object-cover bg-white border-2 border-amber-300 shadow-md shrink-0"
            />
          </div>
          <div>
            <span className="inline-block text-xs font-bold tracking-wide text-amber-800 bg-amber-50 px-3 py-1 rounded-md border border-amber-200">
              สังกัด องค์การบริหารส่วนจังหวัดระยอง
            </span>
            <h1 className="text-[clamp(1.1rem,3.6vw,1.75rem)] font-extrabold text-slate-900 mt-2 leading-tight whitespace-nowrap">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
            </h1>
            <p className="text-sm text-slate-600 font-semibold mt-1">
              ระบบสารสนเทศเพื่อการบริหารจัดการสถานศึกษา และบริการนักเรียน/ผู้ปกครอง
            </p>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
          {/* Primary Portal Group Tabs: Staff vs Student/Parent */}
          <div className="grid grid-cols-2 bg-slate-100 border-b border-slate-200 p-1.5 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPortalGroup('staff');
                setError(null);
                setInfoMessage(null);
              }}
              className={`py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                portalGroup === 'staff'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Briefcase className="w-4 h-4 shrink-0" />
              <span>สำหรับบุคลากร</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPortalGroup('student');
                setError(null);
                setInfoMessage(null);
              }}
              className={`py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                portalGroup === 'student'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>สำหรับนักเรียน / ผู้ปกครอง</span>
            </button>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {error && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-semibold flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {infoMessage && (
              <div className="p-3.5 bg-sky-50 border border-sky-200 rounded-xl text-sky-900 text-xs font-semibold flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <span>{infoMessage}</span>
              </div>
            )}

            {/* ============================================================== */}
            {/* GROUP 1: STAFF / TEACHER / EXECUTIVE LOGIN & REGISTRATION      */}
            {/* ============================================================== */}
            {portalGroup === 'staff' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {staffSubMode === 'login'
                        ? 'เข้าสู่ระบบบุคลากร (ครู / เจ้าหน้าที่ / ผู้บริหาร)'
                        : 'ลงทะเบียนบัญชีบุคลากรใหม่'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {staffSubMode === 'login'
                        ? 'ใช้อีเมลองค์กรหรือชื่อผู้ใช้งาน เพื่อเข้าสู่ระบบปฏิบัติการ'
                        : 'สำหรับครูและเจ้าหน้าที่ใหม่ (ผู้ดูแลระบบสามารถกำหนดกลุ่มงานและสิทธิ์เพิ่มเติมได้)'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStaffSubMode(staffSubMode === 'login' ? 'register' : 'login');
                      setError(null);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 bg-slate-50 hover:bg-white text-slate-700 flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {staffSubMode === 'login' ? (
                      <>
                        <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                        <span>ลงทะเบียนใหม่</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-3.5 h-3.5 text-sky-600" />
                        <span>กลับหน้าล็อกอิน</span>
                      </>
                    )}
                  </button>
                </div>

                {staffSubMode === 'login' ? (
                  <form onSubmit={handleStaffLoginSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        อีเมลองค์กร หรือ ชื่อผู้ใช้งาน (Email / Username)
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="เช่น name@trct.ac.th"
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        รหัสผ่าน (Password)
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showLoginPw ? 'text' : 'password'}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="กรอกรหัสผ่าน"
                          className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPw((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                          aria-label="แสดงหรือซ่อนรหัสผ่าน"
                        >
                          {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-700 hover:to-blue-800 text-white text-sm font-bold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>กำลังตรวจสอบสิทธิ์...</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-4 h-4" />
                          <span>เข้าสู่ระบบบุคลากร</span>
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterSubmit} className="space-y-4">
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>
                        บัญชีที่ลงทะเบียนใหม่จะได้รับสิทธิ์ระดับ <strong>เจ้าหน้าที่ผู้ปฏิบัติงาน (STAFF)</strong> เฉพาะกลุ่มงานที่เลือก
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อ-นามสกุล *</label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            required
                            value={regFullName}
                            onChange={(e) => setRegFullName(e.target.value)}
                            placeholder="นางสาวสมหญิง ใจดี"
                            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อผู้ใช้งาน (Username)</label>
                        <input
                          type="text"
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value)}
                          placeholder="เว้นว่างเพื่อใช้ชื่อหน้าอีเมล"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">อีเมลองค์กร (Email) *</label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="name@trct.ac.th"
                            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์โทรศัพท์</label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={regPhone}
                            onChange={(e) => setRegPhone(e.target.value)}
                            placeholder="08X-XXX-XXXX"
                            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">ตำแหน่งงาน</label>
                        <div className="relative">
                          <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={regPosition}
                            onChange={(e) => setRegPosition(e.target.value)}
                            placeholder="เช่น เจ้าหน้าที่บริหารงานทั่วไป"
                            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">สังกัดกลุ่มงาน</label>
                        <div className="relative">
                          <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <select
                            value={regDepartmentId}
                            onChange={(e) => setRegDepartmentId(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                          >
                            <option value="">-- เลือกกลุ่มงาน --</option>
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>
                                [{d.code}] {d.name_th}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">รหัสผ่าน (อย่างน้อย 6 ตัว) *</label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type={showRegPw ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="อย่างน้อย 6 ตัวอักษร"
                            className="w-full pl-9 pr-9 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPw((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          >
                            {showRegPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">ยืนยันรหัสผ่าน *</label>
                        <input
                          type={showRegPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          placeholder="กรอกรหัสผ่านอีกครั้ง"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-bold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>กำลังบันทึกบัญชี...</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4" />
                          <span>ยืนยันลงทะเบียนและเข้าใช้งาน</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* GROUP 2: STUDENT & PARENT PORTAL LOGIN                         */}
            {/* ============================================================== */}
            {portalGroup === 'student' && (
              <form onSubmit={handleStudentLoginSubmit} className="space-y-4">
                <div className="pb-3 border-b border-slate-100">
                  <h2 className="text-base font-bold text-slate-900">
                    เข้าสู่ระบบบริการนักเรียน / ผู้ปกครอง
                  </h2>
                  <p className="text-xs text-slate-500">
                    ตรวจสอบผลการเรียน (GPA) การเข้าเรียน/เข้าแถว สถานะกู้ยืม กยศ. และใบเสร็จค่าเทอม
                  </p>
                </div>

                {/* Toggle Student vs Parent */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStudentLoginType('STUDENT')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 transition cursor-pointer ${
                      studentLoginType === 'STUDENT'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-400 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>นักเรียน / นักศึกษา</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentLoginType('PARENT')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 transition cursor-pointer ${
                      studentLoginType === 'PARENT'
                        ? 'bg-amber-50 text-amber-800 border-amber-400 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>ผู้ปกครองนักเรียน</span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    เลขประจำตัวนักเรียน / นักศึกษา *
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={studentCode}
                      onChange={(e) => setStudentCode(e.target.value)}
                      placeholder="เช่น 6720101001"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    เลขบัตรประชาชน 13 หลัก หรือ วันเดือนปีเกิด *
                  </label>
                  <div className="relative">
                    <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={studentCredential}
                      onChange={(e) => setStudentCredential(e.target.value)}
                      placeholder="เช่น 1219900123456 หรือ 15/05/2551 (ค.ศ. 2008-05-15)"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    รองรับรูปแบบวันเกิด วว/ดด/ปปปป (พ.ศ. หรือ ค.ศ.) และเลขบัตรประชาชน 13 หลักตามทะเบียน ศธ.02
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-bold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>กำลังยืนยันข้อมูลนักเรียน...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>
                        {studentLoginType === 'PARENT'
                          ? 'เข้าสู่พอร์ทัลผู้ปกครอง'
                          : 'เข้าสู่พอร์ทัลนักเรียน / นักศึกษา'}
                      </span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
