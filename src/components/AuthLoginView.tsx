/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * หน้าเข้าสู่ระบบรวม 4 บทบาท (4-Role Unified Authentication & Sandbox Demo Portal):
 * 1. บุคลากร / ครู / ผู้บริหาร (Staff & Admin)
 * 2. นักเรียน / นักศึกษา (Student Portal)
 * 3. ผู้ปกครอง (Parent Portal)
 * 4. บุคคลภายนอก / ทดลองใช้งาน (Guest / Sandbox Demo)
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
  Hash,
  Sparkles,
  BookOpen,
  MessageSquare,
  CalendarCheck,
  MapPin,
  BellRing,
  Play,
  Database
} from 'lucide-react';
import { HomePinnedPrOitWidget } from './pr/HomePinnedPrOitWidget.tsx';

export type EnrichedAuthUser = User & {
  role?: { name_th: string; tier_level: number };
  department?: { name_th: string; code: string } | null;
};

interface AuthLoginViewProps {
  onAuthenticated: (user: EnrichedAuthUser) => void;
}

type RoleTabId = 'STAFF_ADMIN' | 'STUDENT_PORTAL' | 'PARENT_PORTAL' | 'GUEST_SANDBOX_DEMO';

export const AuthLoginView: React.FC<AuthLoginViewProps> = ({ onAuthenticated }) => {
  const [activeRoleTab, setActiveRoleTab] = useState<RoleTabId>('STAFF_ADMIN');
  const [staffSubMode, setStaffSubMode] = useState<'login' | 'register'>('login');
  const [departments, setDepartments] = useState<Department[]>([]);

  // 1. Staff & Admin Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // 2. Student Portal Login & Register fields
  const [studentSubMode, setStudentSubMode] = useState<'login' | 'register'>('login');
  const [studentCode, setStudentCode] = useState('6720101001');
  const [studentCredential, setStudentCredential] = useState('1219900123456');
  const [studentRegName, setStudentRegName] = useState('');
  const [studentRegMajor, setStudentRegMajor] = useState('สาขาวิชาช่างยนต์');
  const [studentRegLevel, setStudentRegLevel] = useState('ปวช.');

  // 3. Parent Portal Login & Register fields
  const [parentSubMode, setParentSubMode] = useState<'login' | 'register'>('login');
  const [parentStudentCode, setParentStudentCode] = useState('6720101001');
  const [parentCredential, setParentCredential] = useState('1219900123456');
  const [parentRegName, setParentRegName] = useState('');
  const [parentRegPhone, setParentRegPhone] = useState('');

  // 4. Guest / Sandbox Demo Mode persona selection
  const [demoPersona, setDemoPersona] = useState<'FULL_SYSTEM' | 'STUDENT_DEMO' | 'PARENT_DEMO'>(
    'FULL_SYSTEM'
  );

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

  const handleSelectRoleTab = (tab: RoleTabId) => {
    setActiveRoleTab(tab);
    setError(null);
    setInfoMessage(null);
  };

  // Tab 1: Staff & Admin Login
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

      if (json.pending_approval) {
        setInfoMessage(
          json.message ||
            'ลงทะเบียนสำเร็จแล้ว กรุณารอผู้ดูแลระบบ (SUPER_ADMIN) อนุมัติเปิดใช้งานก่อนเข้าสู่ระบบ'
        );
        setStaffSubMode('login');
        return;
      }

      // Rely on HttpOnly; SameSite=Lax Cookie set by server; clear any legacy localStorage token
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      onAuthenticated(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
    } finally {
      setSubmitting(false);
    }
  };

  // Tab 2: Student Portal Login / Register
  const handleStudentLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!studentCode.trim() || !studentCredential.trim()) {
      setError('กรุณากรอกรหัสนักศึกษา และเลขบัตรประชาชน 13 หลัก หรือวันเดือนปีเกิด');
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
          login_type: 'STUDENT',
          is_register: studentSubMode === 'register',
          full_name: studentRegName.trim() || undefined,
          major_name: studentRegMajor,
          level: studentRegLevel
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'รหัสนักศึกษา หรือเลขบัตรประชาชน/วันเกิดไม่ถูกต้อง');
      }

      // Rely on HttpOnly; SameSite=Lax Cookie set by server; clear any legacy localStorage token
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      onAuthenticated({
        ...json.data,
        role_code: 'STUDENT',
        login_mode: 'STUDENT'
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการตรวจสอบข้อมูลนักศึกษา');
    } finally {
      setSubmitting(false);
    }
  };

  // Tab 3: Parent Portal Login / Register
  const handleParentLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!parentStudentCode.trim() || !parentCredential.trim()) {
      setError('กรุณากรอกเลขประจำตัวนักเรียน และเลขบัตรประชาชน 13 หลัก หรือวันเดือนปีเกิดของบุตรหลาน');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_code: parentStudentCode.trim(),
          credential: parentCredential.trim(),
          login_type: 'PARENT',
          is_register: parentSubMode === 'register',
          parent_name: parentRegName.trim() || undefined,
          parent_phone: parentRegPhone.trim() || undefined
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'เลขประจำตัวนักเรียน หรือเลขบัตรประชาชน/วันเกิดไม่ถูกต้อง');
      }

      // Rely on HttpOnly; SameSite=Lax Cookie set by server; clear any legacy localStorage token
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      onAuthenticated({
        ...json.data,
        role_code: 'PARENT',
        login_mode: 'PARENT'
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการตรวจสอบข้อมูลผู้ปกครอง');
    } finally {
      setSubmitting(false);
    }
  };

  // Tab 4: Guest / Sandbox Demo Mode Login
  const handleEnterSandboxDemo = async () => {
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona: demoPersona })
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'ไม่สามารถเปิดโหมดทดลองใช้งานระบบได้');
      }

      if (json.pending_approval) {
        setInfoMessage(
          json.message ||
            'ลงทะเบียนสำเร็จแล้ว กรุณารอผู้ดูแลระบบ (SUPER_ADMIN) อนุมัติเปิดใช้งานก่อนเข้าสู่ระบบ'
        );
        setStaffSubMode('login');
        return;
      }

      // Rely on HttpOnly; SameSite=Lax Cookie set by server; clear any legacy localStorage token
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      onAuthenticated(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเข้าสู่โหมดทดลองใช้งาน');
    } finally {
      setSubmitting(false);
    }
  };

  // Staff Registration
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

      if (json.pending_approval) {
        setInfoMessage(
          json.message ||
            'ลงทะเบียนสำเร็จแล้ว กรุณารอผู้ดูแลระบบ (SUPER_ADMIN) อนุมัติเปิดใช้งานก่อนเข้าสู่ระบบ'
        );
        setStaffSubMode('login');
        return;
      }

      // Rely on HttpOnly; SameSite=Lax Cookie set by server; clear any legacy localStorage token
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      onAuthenticated(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลงทะเบียน');
    } finally {
      setSubmitting(false);
    }
  };

  const ROLE_TABS: {
    id: RoleTabId;
    stepNum: string;
    shortTitle: string;
    subtitle: string;
    activeClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'STAFF_ADMIN',
      stepNum: '1',
      shortTitle: 'บุคลากร / ครู / ผู้บริหาร',
      subtitle: 'Staff & Admin',
      activeClass: 'bg-[#0F2C59] text-white border-[#0F2C59] shadow-md',
      icon: Briefcase
    },
    {
      id: 'STUDENT_PORTAL',
      stepNum: '2',
      shortTitle: 'นักเรียน / นักศึกษา',
      subtitle: 'Student Portal',
      activeClass: 'bg-emerald-700 text-white border-emerald-700 shadow-md',
      icon: GraduationCap
    },
    {
      id: 'PARENT_PORTAL',
      stepNum: '3',
      shortTitle: 'ผู้ปกครอง',
      subtitle: 'Parent Portal',
      activeClass: 'bg-amber-600 text-white border-amber-600 shadow-md',
      icon: Users
    },
    {
      id: 'GUEST_SANDBOX_DEMO',
      stepNum: '4',
      shortTitle: 'บุคคลภายนอก / ทดลองใช้งาน',
      subtitle: 'Guest / Sandbox Demo',
      activeClass: 'bg-[#8B1E1E] text-white border-[#8B1E1E] shadow-md',
      icon: Sparkles
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-emerald-50 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="h-1.5 fixed top-0 left-0 right-0 bg-gradient-to-r from-[#8B1E1E] via-[#0F2C59] to-amber-500 z-40" />

      <div className="max-w-3xl w-full mx-auto space-y-6 pb-14">
        {/* Institutional Dual Logos Header */}
        <div className="text-center space-y-3">
          <div className="flex items-center justify-center gap-4">
            <img
              src={COLLEGE_LOGO_SRC}
              data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
              onError={handleCollegeLogoError}
              alt="ตราสัญลักษณ์ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
              className="w-[80px] h-[80px] sm:w-[94px] sm:h-[94px] rounded-full overflow-hidden object-cover bg-white border-2 border-sky-300 shadow-md shrink-0"
            />
            <img
              src={PAO_RAYONG_LOGO_SRC}
              data-supabase-src={SUPABASE_PAO_LOGO_URL}
              onError={handlePaoLogoError}
              alt="ตราสัญลักษณ์ องค์การบริหารส่วนจังหวัดระยอง"
              className="w-[76px] h-[76px] sm:w-[90px] sm:h-[90px] rounded-full overflow-hidden object-cover bg-white border-2 border-amber-300 shadow-md shrink-0"
            />
          </div>
          <div>
            <span className="inline-block text-xs font-bold tracking-wide text-amber-900 bg-amber-50 px-3 py-1 rounded-md border border-amber-200">
              สังกัด กองการศึกษา ศาสนาและวัฒนธรรม • องค์การบริหารส่วนจังหวัดระยอง
            </span>
            <h1 className="text-[clamp(1.15rem,3.4vw,1.75rem)] font-extrabold text-slate-900 mt-2 leading-tight">
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-semibold mt-1">
              TRCT EduSmart & ERP Platform • เลือกบทบาทผู้ใช้งานเพื่อเข้าสู่ระบบภายในหน้าเดียว
            </p>
          </div>
        </div>

        {/* Main Unified Login Card with 4 Role Tabs */}
        <div className="bg-white border border-slate-200 rounded-3xl shadow-xl overflow-hidden">
          {/* 4-Role Selector Tabs */}
          <div className="p-2.5 bg-slate-100/90 border-b border-slate-200">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {ROLE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeRoleTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectRoleTab(tab.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                      isActive
                        ? tab.activeClass
                        : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200/90'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isActive ? 'bg-white/20 text-amber-300' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`text-[10px] font-mono font-bold uppercase ${
                          isActive ? 'text-amber-200' : 'text-slate-400'
                        }`}
                      >
                        บทบาทที่ {tab.stepNum} • {tab.subtitle}
                      </div>
                      <div className="text-xs font-extrabold leading-snug truncate">
                        {tab.shortTitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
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
            {/* ROLE TAB 1: บุคลากร / ครู / ผู้บริหาร (Staff & Admin)          */}
            {/* ============================================================== */}
            {activeRoleTab === 'STAFF_ADMIN' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="text-[11px] font-bold text-[#0F2C59] uppercase tracking-wider">
                      1. บุคลากร / ครู / ผู้บริหาร (Staff & Admin)
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {staffSubMode === 'login'
                        ? 'เข้าสู่ระบบบริหารงานภายในวิทยาลัยฯ'
                        : 'ลงทะเบียนบัญชีบุคลากรใหม่'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {staffSubMode === 'login'
                        ? 'สำหรับผู้บริหาร ครูผู้สอน 10 สาขาวิชา และเจ้าหน้าที่สายสนับสนุน 5 กลุ่มงาน'
                        : 'สำหรับครูและเจ้าหน้าที่ใหม่เพื่อขอสิทธิ์ปฏิบัติงานในกลุ่มงาน'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setStaffSubMode(staffSubMode === 'login' ? 'register' : 'login');
                      setError(null);
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 bg-slate-50 hover:bg-white text-slate-700 flex items-center gap-1.5 self-start sm:self-center shrink-0 cursor-pointer"
                  >
                    {staffSubMode === 'login' ? (
                      <>
                        <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                        <span>ลงทะเบียนบุคลากรใหม่</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-3.5 h-3.5 text-sky-600" />
                        <span>กลับหน้าเข้าสู่ระบบ</span>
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
                          placeholder="เช่น admin หรือ name@trct.ac.th"
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white font-mono"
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
                          className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59] focus:bg-white font-mono"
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
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0F2C59] to-blue-800 hover:from-[#163A70] hover:to-blue-900 text-white text-sm font-extrabold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>กำลังตรวจสอบสิทธิ์บุคลากร...</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-4 h-4 text-amber-300" />
                          <span>เข้าสู่ระบบบริหารงานภายในวิทยาลัยฯ (Staff & Admin)</span>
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
                            placeholder="เช่น ครูผู้สอน / เจ้าหน้าที่"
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
            {/* ROLE TAB 2: นักเรียน / นักศึกษา (Student Portal)               */}
            {/* ============================================================== */}
            {activeRoleTab === 'STUDENT_PORTAL' && (
              <form onSubmit={handleStudentLoginSubmit} className="space-y-4">
                <div className="pb-3 border-b border-slate-100 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                        2. นักเรียน / นักศึกษา (Student Portal)
                      </div>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                        {studentSubMode === 'login'
                          ? 'เข้าสู่ระบบด้วยรหัสนักศึกษา (ปวช. / ปวส. 10 สาขาวิชา)'
                          : 'สมัครสมาชิกใหม่สำหรับนักเรียน / นักศึกษา'}
                      </h2>
                      <p className="text-xs text-slate-600">
                        เข้าสู่หน้า Student Dashboard ทันที (บัตรนักศึกษาบาร์โค้ดดิจิทัล, ห้องสมุดของฉัน, ตารางเรียนวันนี้ & แชท TRCT Connect)
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setStudentSubMode(studentSubMode === 'login' ? 'register' : 'login');
                        setError(null);
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold border border-emerald-300 bg-emerald-50 hover:bg-white text-emerald-800 flex items-center gap-1.5 self-start sm:self-center shrink-0 cursor-pointer"
                    >
                      {studentSubMode === 'login' ? (
                        <>
                          <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                          <span>สมัครสมาชิกนักศึกษาใหม่</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-3.5 h-3.5 text-emerald-600" />
                          <span>กลับหน้าล็อกอินนักศึกษา</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Feature Badges for Students */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900 flex items-center gap-1.5">
                      <CalendarCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>ตารางเรียน & เช็กชื่อ</span>
                    </div>
                    <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-900 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>บัตรห้องสมุด & OPAC</span>
                    </div>
                    <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-900 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>แชท TRCT Connect</span>
                    </div>
                    <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>ผลการเรียน GPA / กยศ.</span>
                    </div>
                  </div>
                </div>

                {studentSubMode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-2xl">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ชื่อ-นามสกุลนักศึกษา *
                      </label>
                      <input
                        type="text"
                        required
                        value={studentRegName}
                        onChange={(e) => setStudentRegName(e.target.value)}
                        placeholder="เช่น นายสมชาย รักเรียน"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        สาขาวิชา (10 สาขา)
                      </label>
                      <select
                        value={studentRegMajor}
                        onChange={(e) => setStudentRegMajor(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                      >
                        <option value="สาขาวิชาช่างยนต์">1. สาขาวิชาช่างยนต์</option>
                        <option value="สาขาวิชาช่างกลโรงงาน">2. สาขาวิชาช่างกลโรงงาน</option>
                        <option value="สาขาวิชาช่างไฟฟ้ากำลัง">3. สาขาวิชาช่างไฟฟ้ากำลัง</option>
                        <option value="สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์">4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์</option>
                        <option value="สาขาวิชาการจัดการธุรกิจค้าปลีก">5. สาขาวิชาการจัดการธุรกิจค้าปลีก</option>
                        <option value="สาขาวิชาการโรงแรม">6. สาขาวิชาการโรงแรม</option>
                        <option value="สาขาวิชาการท่องเที่ยว">7. สาขาวิชาการท่องเที่ยว</option>
                        <option value="สาขาวิชาเทคนิคการผลิต">8. สาขาวิชาเทคนิคการผลิต</option>
                        <option value="สาขาวิชาไฟฟ้า">9. สาขาวิชาไฟฟ้า</option>
                        <option value="สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)">10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ระดับชั้น
                      </label>
                      <select
                        value={studentRegLevel}
                        onChange={(e) => setStudentRegLevel(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                      >
                        <option value="ปวช.">ปวช. (ประกาศนียบัตรวิชาชีพ)</option>
                        <option value="ปวส.">ปวส. (ประกาศนียบัตรวิชาชีพชั้นสูง)</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    รหัสนักศึกษา (Student ID) *
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={studentCode}
                      onChange={(e) => setStudentCode(e.target.value)}
                      placeholder="เช่น 6720101001"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white font-mono font-bold"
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
                      placeholder="เช่น 1219900123456 หรือ 15/05/2551"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white font-mono"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white text-sm font-extrabold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>กำลังเปิดหน้า Student Dashboard...</span>
                    </>
                  ) : (
                    <>
                      <GraduationCap className="w-4 h-4 text-amber-200" />
                      <span>
                        {studentSubMode === 'register'
                          ? 'ยืนยันสมัครสมาชิกและเข้าสู่ Student Dashboard ทันที'
                          : 'เข้าสู่ระบบ Student Dashboard (พอร์ทัลนักเรียน / นักศึกษา)'}
                      </span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* ============================================================== */}
            {/* ROLE TAB 3: ผู้ปกครอง (Parent Portal)                          */}
            {/* ============================================================== */}
            {activeRoleTab === 'PARENT_PORTAL' && (
              <form onSubmit={handleParentLoginSubmit} className="space-y-4">
                <div className="pb-3 border-b border-slate-100 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
                        3. ผู้ปกครอง (Parent Portal)
                      </div>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                        {parentSubMode === 'login'
                          ? 'เข้าสู่ระบบด้วยเลขประจำตัวนักเรียนของบุตรหลาน'
                          : 'สมัครสมาชิกใหม่สำหรับผู้ปกครอง'}
                      </h2>
                      <p className="text-xs text-slate-600">
                        เข้าสู่หน้า Parent Dashboard ทันที (ติดตามเวลาเข้า-ออก Smart-Gate, ติดตามหนังสือห้องสมุด, แจ้งลาเรียนออนไลน์ & ติดต่อครูที่ปรึกษา)
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setParentSubMode(parentSubMode === 'login' ? 'register' : 'login');
                        setError(null);
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold border border-amber-300 bg-amber-50 hover:bg-white text-amber-900 flex items-center gap-1.5 self-start sm:self-center shrink-0 cursor-pointer"
                    >
                      {parentSubMode === 'login' ? (
                        <>
                          <UserPlus className="w-3.5 h-3.5 text-amber-600" />
                          <span>สมัครสมาชิกผู้ปกครองใหม่</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-3.5 h-3.5 text-amber-600" />
                          <span>กลับหน้าล็อกอินผู้ปกครอง</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Feature Badges for Parents */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                      <CalendarCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>เวลาเข้า-ออกสถานศึกษา (Smart-Gate)</span>
                    </div>
                    <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-900 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>ติดตามการยืมหนังสือห้องสมุด</span>
                    </div>
                    <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-900 flex items-center gap-1.5">
                      <BellRing className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>แจ้งลาเรียนออนไลน์ & ติดต่อครูที่ปรึกษา</span>
                    </div>
                  </div>
                </div>

                {parentSubMode === 'register' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-amber-50/60 border border-amber-200 rounded-2xl">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        ชื่อ-นามสกุลผู้ปกครอง *
                      </label>
                      <input
                        type="text"
                        required
                        value={parentRegName}
                        onChange={(e) => setParentRegName(e.target.value)}
                        placeholder="เช่น นายสมศักดิ์ รักเรียน"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-amber-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        เบอร์โทรศัพท์ติดต่อผู้ปกครอง *
                      </label>
                      <input
                        type="text"
                        required
                        value={parentRegPhone}
                        onChange={(e) => setParentRegPhone(e.target.value)}
                        placeholder="เช่น 089-123-4567"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-amber-600 font-mono"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    เลขประจำตัวนักเรียนของบุตรหลาน *
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={parentStudentCode}
                      onChange={(e) => setParentStudentCode(e.target.value)}
                      placeholder="กรอกเลขประจำตัวนักเรียน เช่น 6720101001"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-amber-600 focus:bg-white font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    เลขบัตรประชาชน 13 หลัก หรือ วันเดือนปีเกิดของนักเรียน *
                  </label>
                  <div className="relative">
                    <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={parentCredential}
                      onChange={(e) => setParentCredential(e.target.value)}
                      placeholder="เช่น 1219900123456 หรือ 15/05/2551"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-amber-600 focus:bg-white font-mono"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white text-sm font-extrabold shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>กำลังเปิดหน้า Parent Dashboard...</span>
                    </>
                  ) : (
                    <>
                      <Users className="w-4 h-4 text-amber-100" />
                      <span>
                        {parentSubMode === 'register'
                          ? 'ยืนยันสมัครสมาชิกและเข้าสู่ Parent Dashboard ทันที'
                          : 'เข้าสู่ระบบ Parent Dashboard (พอร์ทัลผู้ปกครอง)'}
                      </span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* ============================================================== */}
            {/* ROLE TAB 4: บุคคลภายนอก / ทดลองใช้งาน (Guest / Sandbox Demo)   */}
            {/* ============================================================== */}
            {activeRoleTab === 'GUEST_SANDBOX_DEMO' && (
              <div className="space-y-4">
                <div className="pb-3 border-b border-slate-100 space-y-1.5">
                  <div className="text-[11px] font-bold text-[#8B1E1E] uppercase tracking-wider">
                    4. บุคคลภายนอก / ทดลองใช้งาน (Guest / Sandbox Demo)
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    โหมดทดลองใช้งานระบบ (Sandbox Demo Mode) สำหรับผู้เยี่ยมชมและบุคคลภายนอก
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    จำลองข้อมูลตัวอย่างครบทุกโมดูล (TRCT EduSmart, เชื่อมต่อระบบ ศธ.02, ทำเนียบผู้บริหารและบุคลากร, ห้องสมุดอัจฉริยะ SLiMS, พิกัด GPS & SOS และพอร์ทัลผู้เรียน) ให้ทดลองกดดูภาพรวมระบบได้ทันที <strong>โดยไม่กระทบหรือเขียนทับฐานข้อมูลจริงของวิทยาลัยฯ</strong>
                  </p>
                </div>

                {/* Sandbox Isolation Guarantee Banner */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-[#0F2C59] to-[#8B1E1E] text-white space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold flex items-center gap-1">
                      <Database className="w-3.5 h-3.5" />
                      <span>Sandbox Database Protection Active</span>
                    </span>
                    <span className="text-[11px] font-mono text-emerald-300 font-bold">
                      100% Safe Read-Only Simulation
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    ในโหมดทดลองใช้งาน (Demo Mode) ทุกคำสั่งบันทึก แก้ไข หรือลบข้อมูลจะถูกจำลองผลลัพธ์เฉพาะในเซสชันของผู้เยี่ยมชมเท่านั้น ข้อมูลจริงในฐานข้อมูล PostgreSQL ของวิทยาลัยฯ จะปลอดภัย 100%
                  </p>
                </div>

                {/* Optional Persona Selector inside Demo Mode */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    เลือกมุมมองจำลองที่ต้องการเข้าชม (สามารถสลับดูทุกเมนูได้):
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          id: 'FULL_SYSTEM',
                          title: 'มุมมองภาพรวมทั้งระบบ',
                          desc: 'ดูครบทุกโมดูลบริหาร วิชาการ ห้องสมุด SLiMS และ ศธ.02'
                        },
                        {
                          id: 'STUDENT_DEMO',
                          title: 'มุมมองนักศึกษาตัวอย่าง',
                          desc: 'ทดลองดูพอร์ทัลนักศึกษา ตารางเรียน OPAC และแชท'
                        },
                        {
                          id: 'PARENT_DEMO',
                          title: 'มุมมองผู้ปกครองตัวอย่าง',
                          desc: 'ทดลองดูเวลาเข้า-ออกสถานศึกษา พิกัด GPS และแจ้งเตือน'
                        }
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDemoPersona(item.id)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          demoPersona === item.id
                            ? 'bg-rose-50/90 border-[#8B1E1E] text-slate-900 shadow-2xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-[#8B1E1E]">{item.title}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                          {item.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Primary Demo Mode CTA Button */}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleEnterSandboxDemo}
                  className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#8B1E1E] via-[#0F2C59] to-[#8B1E1E] hover:opacity-95 text-white text-sm sm:text-base font-extrabold shadow-lg transition flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>กำลังจำลองสภาพแวดล้อมทดลองใช้งาน...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 text-amber-300 fill-amber-300" />
                      <span>เข้าทดลองใช้งานระบบ (Demo Mode)</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Public Pinned News & OIT Disclosure Hub on First Screen */}
        <HomePinnedPrOitWidget variant="public_home" />
      </div>
    </div>
  );
};
