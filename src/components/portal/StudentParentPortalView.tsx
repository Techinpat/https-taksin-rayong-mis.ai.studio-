/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Prompt 20: Student & Parent Self-Service Portal (Mobile Responsive)
 */

import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Users,
  Calendar,
  Award,
  ClipboardList,
  Clock,
  AlertCircle,
  FileText,
  Phone,
  ShieldCheck,
  Send,
  PlusCircle,
  CheckCircle2,
  Bell,
  Smartphone,
  Landmark,
  Receipt
} from 'lucide-react';
import {
  StudentProfile,
  StudentTimetableItem,
  StudentGradeItem,
  DailyAssemblyRecord,
  ConductDeductionLog,
  StudentInternshipLog,
  StudentOnlinePetition,
  ParentNotificationItem,
  LoanDetails,
  TuitionReceiptItem
} from '../../types/phase4Schema';
import { EnrichedAuthUser } from '../AuthLoginView';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../../constants/brandingAssets.ts';

interface StudentParentPortalViewProps {
  currentUser?: EnrichedAuthUser | null;
}

export const StudentParentPortalView: React.FC<StudentParentPortalViewProps> = ({ currentUser }) => {
  const isParentSession = currentUser?.role_code === 'PARENT' || currentUser?.login_mode === 'PARENT';
  const isStudentSession = currentUser?.role_code === 'STUDENT' || currentUser?.login_mode === 'STUDENT';
  const isLockedPortalUser = isParentSession || isStudentSession;

  const [activePortalRole, setActivePortalRole] = useState<'STUDENT' | 'PARENT'>(
    isParentSession ? 'PARENT' : 'STUDENT'
  );
  const [activeStudentSubTab, setActiveStudentSubTab] = useState<
    'grades' | 'assembly' | 'gysf_loan' | 'tuition' | 'timetable' | 'internship' | 'petitions'
  >('grades');

  // Student data states
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [timetable, setTimetable] = useState<StudentTimetableItem[]>([]);
  const [grades, setGrades] = useState<StudentGradeItem[]>([]);
  const [assembly, setAssembly] = useState<DailyAssemblyRecord[]>([]);
  const [conduct, setConduct] = useState<ConductDeductionLog[]>([]);
  const [internships, setInternships] = useState<StudentInternshipLog[]>([]);
  const [petitions, setPetitions] = useState<StudentOnlinePetition[]>([]);
  const [parentNotifications, setParentNotifications] = useState<ParentNotificationItem[]>([]);
  const [loanDetails, setLoanDetails] = useState<LoanDetails | null>(null);
  const [tuitionReceipts, setTuitionReceipts] = useState<TuitionReceiptItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Parent mode verification states
  const [parentInputStudentId, setParentInputStudentId] = useState<string>('');
  const [parentVerified, setParentVerified] = useState<boolean>(isParentSession);
  const [parentVerifyError, setParentVerifyError] = useState<string | null>(null);
  const [parentAdvisorMessage, setParentAdvisorMessage] = useState<string>('');
  const [advisorMessageSuccess, setAdvisorMessageSuccess] = useState<string | null>(null);

  // New Petition Modal / Form states
  const [newPetitionType, setNewPetitionType] = useState<string>('ศธ.02_TRANSCRIPT');
  const [newPetitionTitle, setNewPetitionTitle] = useState<string>('');
  const [newPetitionUrgency] = useState<string>('NORMAL');
  const [petitionSuccessMsg, setPetitionSuccessMsg] = useState<string | null>(null);

  // New Internship Log states
  const [newLogTitle, setNewLogTitle] = useState<string>('');
  const [newLogDescription, setNewLogDescription] = useState<string>('');
  const [newLogHours, setNewLogHours] = useState<number>(8);
  const [logSuccessMsg, setLogSuccessMsg] = useState<string | null>(null);

  const fetchPortalData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/portal/student');
      const json = await res.json();
      if (json.success && json.data) {
        setProfile(json.data.profile);
        setTimetable(json.data.timetable || []);
        setGrades(json.data.grades || []);
        setAssembly(json.data.assembly || []);
        setConduct(json.data.conduct || []);
        setInternships(json.data.internships || []);
        setPetitions(json.data.petitions || []);
        setParentNotifications(json.data.parent_notifications || []);
        setLoanDetails(json.data.loan_details || json.data.profile?.loan_details || null);
        setTuitionReceipts(json.data.tuition_receipts || json.data.profile?.tuition_receipts || []);
        if ((isParentSession || isStudentSession) && json.data.profile) {
          setParentVerified(true);
        }
      }
    } catch (err) {
      console.error('Failed to load student portal data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isParentSession) {
      setActivePortalRole('PARENT');
      setParentVerified(true);
    } else if (isStudentSession) {
      setActivePortalRole('STUDENT');
    }
    fetchPortalData();
  }, [currentUser?.id]);

  // Submit Online Petition
  const handleSubmitPetition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPetitionTitle.trim()) return;

    try {
      const res = await fetch('/api/portal/student/petition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          petition_type: newPetitionType,
          petition_title: newPetitionTitle,
          urgency: newPetitionUrgency
        })
      });
      const json = await res.json();
      if (json.success) {
        setPetitions([json.data, ...petitions]);
        setNewPetitionTitle('');
        setPetitionSuccessMsg(json.message);
        setTimeout(() => setPetitionSuccessMsg(null), 4000);
      }
    } catch (err) {
      console.error('Failed to submit petition:', err);
    }
  };

  // Submit Daily Internship Log
  const handleSubmitInternshipLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogTitle.trim() || !newLogDescription.trim()) return;

    try {
      const res = await fetch('/api/portal/student/internship-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_title: newLogTitle,
          work_description: newLogDescription,
          hours_worked: newLogHours
        })
      });
      const json = await res.json();
      if (json.success) {
        setInternships([json.data, ...internships]);
        setNewLogTitle('');
        setNewLogDescription('');
        setLogSuccessMsg(json.message);
        setTimeout(() => setLogSuccessMsg(null), 4000);
      }
    } catch (err) {
      console.error('Failed to submit logbook:', err);
    }
  };

  // Parent Verify
  const handleParentVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentVerifyError(null);
    try {
      const res = await fetch('/api/portal/parent/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: parentInputStudentId.trim() })
      });
      const json = await res.json();
      if (json.success) {
        setParentVerified(true);
        if (json.data) {
          setProfile(json.data);
          setLoanDetails(json.data.loan_details || null);
          setTuitionReceipts(json.data.tuition_receipts || []);
        }
      } else {
        setParentVerifyError(json.error || 'ไม่พบรหัสนักศึกษาในฐานข้อมูล PostgreSQL');
      }
    } catch (err) {
      setParentVerifyError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
      console.error('Parent verify error:', err);
    }
  };

  // Parent Send Message to Advisor
  const handleSendMessageToAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentAdvisorMessage.trim()) return;

    try {
      const res = await fetch('/api/portal/parent/message-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_name: profile?.parent_name || 'ผู้ปกครอง',
          message: parentAdvisorMessage
        })
      });
      const json = await res.json();
      if (json.success) {
        setParentAdvisorMessage('');
        setAdvisorMessageSuccess('ส่งข้อความถึงอาจารย์ที่ปรึกษาเรียบร้อยแล้ว');
        setParentNotifications([json.data, ...parentNotifications]);
        setTimeout(() => setAdvisorMessageSuccess(null), 4000);
      }
    } catch (err) {
      console.error('Message advisor error:', err);
    }
  };

  if (loading && !profile) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-slate-600">
        <div className="w-10 h-10 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold">กำลังโหลดพอร์ทัลบริการนักเรียนและผู้ปกครอง...</p>
      </div>
    );
  }

  const p = profile;

  return (
    <div className="space-y-6">
      {/* Top Banner & Mode Switcher */}
      <div className="bg-gradient-to-br from-white via-emerald-50/50 to-sky-50/50 border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="hidden sm:flex items-center gap-2.5 shrink-0">
              <img
                src={COLLEGE_LOGO_SRC}
                data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                onError={handleCollegeLogoError}
                alt="ตราวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
                className="w-[61px] h-[61px] rounded-full overflow-hidden object-cover bg-white border border-sky-300 shadow-xs shrink-0"
              />
              <img
                src={PAO_RAYONG_LOGO_SRC}
                data-supabase-src={SUPABASE_PAO_LOGO_URL}
                onError={handlePaoLogoError}
                alt="ตราองค์การบริหารส่วนจังหวัดระยอง"
                className="w-[58px] h-[58px] rounded-full overflow-hidden object-cover bg-white border border-amber-300 shadow-xs shrink-0"
              />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5" />
                  Mobile Responsive Self-Service
                </span>
                <span className="text-xs text-slate-600">
                  ระบบบริการตนเองสำหรับนักศึกษาและผู้ปกครอง
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                พอร์ทัลนักเรียน นักศึกษา และผู้ปกครอง (Student & Parent Portal)
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                เข้าถึงตารางเรียน ผลการเรียน (GPA) การเข้าแถว สมุดฝึกงาน และช่องทางติดต่อครูที่ปรึกษา
              </p>
            </div>
          </div>

          {/* Dual Role Switcher */}
          {!isLockedPortalUser ? (
            <div className="inline-flex p-1.5 bg-slate-100 border border-slate-200 rounded-2xl self-start sm:self-auto">
              <button
                onClick={() => setActivePortalRole('STUDENT')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  activePortalRole === 'STUDENT'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                โหมดนักเรียน / นักศึกษา
              </button>
              <button
                onClick={() => setActivePortalRole('PARENT')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  activePortalRole === 'PARENT'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-4 h-4" />
                โหมดผู้ปกครอง (Parent Care)
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-xs text-xs font-bold text-slate-800">
              {activePortalRole === 'PARENT' ? (
                <>
                  <Users className="w-4 h-4 text-amber-600" />
                  <span>บัญชีผู้ปกครอง: {currentUser?.full_name}</span>
                </>
              ) : (
                <>
                  <GraduationCap className="w-4 h-4 text-sky-600" />
                  <span>บัญชีนักเรียน/นักศึกษา: {currentUser?.full_name}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Student Profile Quick Card (Real PostgreSQL Data Only) */}
        {p ? (
          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 p-0.5 shadow-sm flex-shrink-0">
                <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center font-bold text-lg text-sky-700">
                  {p.first_name ? p.first_name[0] : 'น'}
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-base text-slate-900">
                    {p.title}{p.first_name} {p.last_name}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-mono font-bold">
                    รหัส: {p.student_id}
                  </span>
                  {p.national_id_masked && (
                    <span className="text-[11px] text-slate-500">
                      (ปชช: {p.national_id_masked})
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>{p.branch || '-'}</span>
                  <span>•</span>
                  <span>ระดับ: {p.study_level || '-'}</span>
                  <span>•</span>
                  <span className="text-sky-700 font-semibold">ครูที่ปรึกษา: {p.advisor_name || '-'}</span>
                </div>
              </div>
            </div>

            {/* Quick Badges */}
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <div className="bg-white px-3.5 py-2 rounded-xl border border-slate-200 text-center shadow-xs">
                <div className="text-[10px] text-slate-500 font-semibold">เกรดเฉลี่ย (GPAX)</div>
                <div className="text-base font-bold text-amber-600 font-mono">{(p.gpa ?? 0).toFixed(2)}</div>
              </div>
              <div className="bg-white px-3.5 py-2 rounded-xl border border-slate-200 text-center shadow-xs">
                <div className="text-[10px] text-slate-500 font-semibold">คะแนนความประพฤติ</div>
                <div className="text-base font-bold text-emerald-700 font-mono">{p.conduct_points ?? 0} / 100</div>
              </div>
              <div className="bg-white px-3.5 py-2 rounded-xl border border-slate-200 text-center shadow-xs">
                <div className="text-[10px] text-slate-500 font-semibold">การเข้าแถว</div>
                <div className="text-base font-bold text-sky-700 font-mono">{p.attendance_percentage ?? 0}%</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-600 bg-white/80 rounded-xl p-4 border border-dashed border-slate-300">
            ยังไม่มีข้อมูลประวัตินักศึกษารายบุคคลในฐานข้อมูล PostgreSQL (สามารถบันทึกคำร้องออนไลน์หรือบันทึกฝึกงานด้านล่างเพื่อจัดเก็บลงฐานข้อมูลจริงได้ทันที)
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 1. STUDENT VIEW CONTENT                                               */}
      {/* ===================================================================== */}
      {activePortalRole === 'STUDENT' && (
        <div className="space-y-6">
          {/* Sub Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
            {[
              { id: 'grades', label: 'ผลการเรียน & เกรดเฉลี่ย', icon: Award },
              { id: 'assembly', label: 'การเข้าเรียน / เข้าแถว', icon: Clock },
              { id: 'gysf_loan', label: 'สถานะกู้ยืม กยศ.', icon: Landmark },
              { id: 'tuition', label: 'ใบเสร็จค่าเทอม', icon: Receipt },
              { id: 'timetable', label: 'ตารางเรียนรายสัปดาห์', icon: Calendar },
              { id: 'internship', label: 'สมุดบันทึกฝึกงาน', icon: ClipboardList },
              { id: 'petitions', label: 'ยื่นคำร้องออนไลน์', icon: FileText }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeStudentSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveStudentSubTab(tab.id as typeof activeStudentSubTab)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Sub Tab: กยศ. Student Loan Status */}
          {activeStudentSubTab === 'gysf_loan' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-indigo-600" />
                    ข้อมูลสถานะการกู้ยืมเงิน กยศ. / กรอ. จากฐานข้อมูลวิทยาลัยฯ
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    แสดงสถานะสัญญากู้ยืม วงเงินที่ได้รับอนุมัติ และสถานะการโอนเงินเข้าบัญชี
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                  สถานะปัจจุบัน: {loanDetails?.loan_status || p?.loan_status || 'ไม่ได้กู้ยืม'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">ประเภทกองทุน</div>
                  <div className="text-base font-bold text-slate-900 mt-1">
                    {loanDetails?.loan_type || 'กยศ.'}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">เลขที่สัญญา / ปีการศึกษา</div>
                  <div className="text-base font-bold text-sky-700 font-mono mt-1">
                    {loanDetails?.contract_no || '-'} {loanDetails?.academic_year ? `(${loanDetails.academic_year})` : ''}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">วงเงินอนุมัติต่อภาคเรียน</div>
                  <div className="text-base font-bold text-emerald-700 font-mono mt-1">
                    ฿{Number(loanDetails?.approved_amount || 0).toLocaleString()}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500 font-semibold">สถานะการโอนเงิน</div>
                  <div className="text-base font-bold text-amber-700 mt-1">
                    {loanDetails?.disbursed_status || loanDetails?.loan_status || p?.loan_status || 'รอดำเนินการ'}
                  </div>
                </div>
              </div>

              {loanDetails?.remarks && (
                <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 font-medium">
                  หมายเหตุจากงานแนะแนวและทุนการศึกษา: {loanDetails.remarks}
                </div>
              )}
            </div>
          )}

          {/* Sub Tab: Tuition Fee Receipts */}
          {activeStudentSubTab === 'tuition' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-emerald-600" />
                    ประวัติใบเสร็จรับเงินค่าบำรุงการศึกษาและค่าลงทะเบียนเรียน
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ข้อมูลใบเสร็จจริงจากฐานข้อมูล PostgreSQL (ฝ่ายการเงินวิทยาลัยฯ)
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  ทั้งหมด {tuitionReceipts.length} รายการ
                </span>
              </div>

              {tuitionReceipts.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  ยังไม่มีรายการใบเสร็จรับเงินค่าเทอมในระบบสำหรับรหัสนักเรียนนี้
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700 tabular-nums">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase text-[11px]">
                      <tr>
                        <th className="py-3 px-4 font-bold">เลขที่ใบเสร็จ</th>
                        <th className="py-3 px-4 font-bold">ภาคเรียน/ปี</th>
                        <th className="py-3 px-4 font-bold">รายการ</th>
                        <th className="py-3 px-4 font-bold text-right">จำนวนเงิน (บาท)</th>
                        <th className="py-3 px-4 font-bold">วันที่ชำระ</th>
                        <th className="py-3 px-4 font-bold">ช่องทาง</th>
                        <th className="py-3 px-4 font-bold text-right">สถานะ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tuitionReceipts.map((r) => (
                        <tr key={r.id || r.receipt_no} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-mono font-bold text-sky-700">{r.receipt_no}</td>
                          <td className="py-3 px-4 font-semibold">{r.semester}/{r.academic_year}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{r.description}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                            ฿{Number(r.amount || 0).toLocaleString()}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">{r.paid_date || '-'}</td>
                          <td className="py-3 px-4 text-slate-600">{r.payment_method || '-'}</td>
                          <td className="py-3 px-4 text-right">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                r.status === 'PAID'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : r.status === 'WAIVED'
                                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {r.status === 'PAID' ? 'ชำระแล้ว' : r.status === 'WAIVED' ? 'ได้รับการยกเว้น' : 'รอชำระ'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Sub Tab 1: Timetable */}
          {activeStudentSubTab === 'timetable' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-sky-600" />
                    ตารางเรียนรายสัปดาห์ ({p?.study_level || 'ยังไม่มีข้อมูลชั้นเรียน'})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {p?.branch || 'แสดงข้อมูลตารางเรียนจริงจากฐานข้อมูล PostgreSQL'}
                  </p>
                </div>
                <span className="text-xs font-bold text-sky-700 bg-sky-50 px-3 py-1 rounded-lg border border-sky-200">
                  ห้อง {p?.classroom_group || '-'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {timetable.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-white transition group space-y-2 shadow-xs"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="px-2.5 py-0.5 rounded-full font-bold bg-sky-100 text-sky-800 border border-sky-200">
                        วัน{item.day_of_week}
                      </span>
                      <span className="text-slate-500 font-mono text-[11px] font-semibold">{item.period}</span>
                    </div>
                    <div>
                      <div className="text-[11px] font-mono text-slate-500">{item.subject_code}</div>
                      <h4 className="text-xs font-bold text-slate-900 group-hover:text-sky-700 transition line-clamp-2">
                        {item.subject_name}
                      </h4>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                      <span>ห้อง: {item.room}</span>
                      <span className="text-slate-800 font-medium">{item.teacher_name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sub Tab 2: Grades & Transcript */}
          {activeStudentSubTab === 'grades' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-600" />
                    ผลการเรียนและใบรายงานผลสัมฤทธิ์รายภาค (Academic Transcript)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    คำนวณตามเกณฑ์ระดับคะแนนมาตรฐานกระทรวงศึกษาธิการ
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                    เกรดเฉลี่ยสะสม (GPAX): {(p?.gpa ?? 0).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="py-3 px-4 font-bold">รหัสวิชา</th>
                      <th className="py-3 px-4 font-bold">ชื่อรายวิชา</th>
                      <th className="py-3 px-4 font-bold text-center">หน่วยกิต</th>
                      <th className="py-3 px-4 font-bold text-center">ระดับผลการเรียน</th>
                      <th className="py-3 px-4 font-bold text-center">แต้มคะแนน</th>
                      <th className="py-3 px-4 font-bold text-right">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans">
                    {grades.map((g, idx) => (
                      <tr key={idx} className="hover:bg-sky-50/30 transition">
                        <td className="py-3 px-4 font-mono font-bold text-sky-700">{g.subject_code}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{g.subject_name}</td>
                        <td className="py-3 px-4 text-center">{g.credit}</td>
                        <td className="py-3 px-4 text-center font-bold text-amber-700 text-sm font-mono">{g.grade}</td>
                        <td className="py-3 px-4 text-center font-mono">{g.points.toFixed(1)}</td>
                        <td className="py-3 px-4 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            ผ่าน (Passed)
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub Tab 3: Assembly & Discipline */}
          {activeStudentSubTab === 'assembly' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Assembly Log */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 text-sky-600" />
                    ประวัติการเข้าแถวเคารพธงชาติ (เวลา 07:45 - 08:00 น.)
                  </h3>
                  <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-md border border-sky-200">
                    เข้าแถว {p?.attendance_percentage ?? 0}%
                  </span>
                </div>

                <div className="space-y-3">
                  {assembly.map((rec, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono text-slate-500 font-semibold">{rec.date}</span>
                        <span className="text-xs text-slate-800">{rec.notes}</span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          rec.status === 'PRESENT'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : rec.status === 'LATE'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200'
                        }`}
                      >
                        {rec.status === 'PRESENT' ? 'มาตรงเวลา' : rec.status === 'LATE' ? 'มาสาย' : 'ลากิจกิจกรรม'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Conduct Points & Deductions */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    คะแนนความประพฤติ (ระเบียบ ศธ. พ.ศ. 2538)
                  </h3>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 font-mono">
                    {p?.conduct_points ?? 0} / 100 คะแนน
                  </span>
                </div>

                <div className="space-y-3">
                  {conduct.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                      ไม่มีประวัติการถูกตัดคะแนนความประพฤติ
                    </div>
                  ) : (
                    conduct.map((c) => (
                      <div
                        key={c.id}
                        className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-rose-700 flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                            ตัด {c.points_deducted} คะแนน
                          </span>
                          <span className="text-slate-500 font-mono text-[11px]">{c.date}</span>
                        </div>
                        <p className="text-xs text-slate-800">{c.rule_title}</p>
                        <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200 flex justify-between">
                          <span>ผู้บันทึก: {c.reporter_name}</span>
                          <span className="font-mono text-emerald-700 font-bold">คงเหลือ: {c.balance_remaining} คะแนน</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-4 p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-900">
                  * หากคะแนนความประพฤติต่ำกว่า 70 คะแนน ระบบจะส่งหนังสือเชิญผู้ปกครองพบงานปกครองโดยอัตโนมัติ
                </div>
              </div>
            </div>
          )}

          {/* Sub Tab 4: Internship Daily Logbook */}
          {activeStudentSubTab === 'internship' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-sky-600" />
                      สมุดบันทึกการฝึกประสบการณ์วิชาชีพรายวัน (WBL Daily Logbook)
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      สถานประกอบการ: {p?.internship_company || 'ยังไม่ได้ระบุสถานประกอบการ'}
                    </p>
                  </div>
                </div>

                {logSuccessMsg && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{logSuccessMsg}</span>
                  </div>
                )}

                {/* Form to add log */}
                <form onSubmit={handleSubmitInternshipLog} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 mb-6">
                  <h4 className="text-xs font-bold text-sky-700 flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5" />
                    บันทึกการปฏิบัติงานวันนี้ (Daily Entry)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] text-slate-700 font-semibold">หัวข้องานที่ปฏิบัติ:</label>
                      <input
                        type="text"
                        value={newLogTitle}
                        onChange={(e) => setNewLogTitle(e.target.value)}
                        placeholder="เช่น ตรวจเช็กระบบควบคุมแบตเตอรี่ EV โมดูล 4"
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-700 font-semibold">จำนวนชั่วโมง:</label>
                      <input
                        type="number"
                        value={newLogHours}
                        onChange={(e) => setNewLogHours(Number(e.target.value))}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500 font-mono"
                        min="1"
                        max="12"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-700 font-semibold">รายละเอียดงานและเครื่องมือที่ใช้:</label>
                    <textarea
                      value={newLogDescription}
                      onChange={(e) => setNewLogDescription(e.target.value)}
                      placeholder="ระบุขั้นตอนการทำงาน มาตรการความปลอดภัย และผลการทดสอบ..."
                      rows={2}
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500 resize-none"
                      required
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
                    >
                      ส่งบันทึกฝึกงาน
                    </button>
                  </div>
                </form>

                {/* Log history */}
                <div className="space-y-3">
                  {internships.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <h4 className="font-bold text-slate-900 text-xs">{log.work_title}</h4>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {log.status === 'APPROVED' ? 'ครูฝึกตรวจรับรองแล้ว' : 'รอการตรวจ'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{log.work_description}</p>
                      <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>วันที่: {log.date} ({log.hours_worked} ชั่วโมง)</span>
                        <span className="text-emerald-700 font-semibold">ความเห็นครูฝึก: {log.supervisor_feedback}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Sub Tab 5: Online Petitions (One-Stop) */}
          {activeStudentSubTab === 'petitions' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-sky-600" />
                      ระบบบริการยื่นคำร้องออนไลน์ (One-Stop Service)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ขอใบแสดงผลการเรียน (ศธ.02), หนังสือรับรองสภาพนักเรียน และคำร้องอื่นๆ
                    </p>
                  </div>
                </div>

                {petitionSuccessMsg && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{petitionSuccessMsg}</span>
                  </div>
                )}

                {/* Form to submit petition */}
                <form onSubmit={handleSubmitPetition} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 mb-6">
                  <h4 className="text-xs font-bold text-sky-700 flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5" />
                    ยื่นคำร้องใหม่ (New Service Request)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-700 font-semibold">ประเภทคำร้อง:</label>
                      <select
                        value={newPetitionType}
                        onChange={(e) => setNewPetitionType(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                      >
                        <option value="ศธ.02_TRANSCRIPT">ขอใบแสดงผลการเรียน (ศธ.02)</option>
                        <option value="STUDENT_CERTIFICATE">ขอหนังสือรับรองการเป็นนักเรียน</option>
                        <option value="TUITION_FEE_WAIVER">ขอผ่อนผัน/เงินอุดหนุน อบจ.ระยอง</option>
                        <option value="EXAM_RESCHEDULE">ขอสอบชดเชยเนื่องจากฝึกงาน</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] text-slate-700 font-semibold">เหตุผลและรายละเอียดคำร้อง:</label>
                      <input
                        type="text"
                        value={newPetitionTitle}
                        onChange={(e) => setNewPetitionTitle(e.target.value)}
                        placeholder="เช่น ขอใบแสดงผลการเรียนภาษาอังกฤษเพื่อยื่นสมัครงาน"
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                        required
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
                    >
                      ส่งคำร้องออนไลน์
                    </button>
                  </div>
                </form>

                {/* Petitions list */}
                <div className="space-y-3">
                  {petitions.map((pet) => (
                    <div
                      key={pet.id}
                      className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900 text-xs">{pet.petition_title}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            pet.status === 'READY_FOR_PICKUP'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {pet.status === 'READY_FOR_PICKUP' ? 'พร้อมรับเอกสารแล้ว' : 'อยู่ระหว่างดำเนินการ'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{pet.remarks}</p>
                      <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                        ยื่นเมื่อ: {pet.submission_date}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. PARENT VIEW CONTENT                                                */}
      {/* ===================================================================== */}
      {activePortalRole === 'PARENT' && (
        <div className="space-y-6">
          {/* Parent Mode Verification Banner */}
          {!parentVerified ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-lg mx-auto text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto border border-amber-200">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-slate-900">ยืนยันตัวตนผู้ปกครอง (Parent Authentication)</h3>
              <p className="text-xs text-slate-600">
                กรอกรหัสนักเรียน 10 หลัก เพื่อเข้าสู่ระบบดูแลบุตรหลานแบบปลอดภัย
              </p>
              <form onSubmit={handleParentVerify} className="space-y-3">
                <input
                  type="text"
                  value={parentInputStudentId}
                  onChange={(e) => setParentInputStudentId(e.target.value)}
                  placeholder="กรอกรหัสนักศึกษา 10 หลักเพื่อตรวจสอบใน PostgreSQL"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-center text-sm font-mono text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white"
                  required
                />
                {parentVerifyError && (
                  <p className="text-xs text-rose-700 font-semibold">{parentVerifyError}</p>
                )}
                <button
                  type="submit"
                  className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  เข้าสู่ระบบพอร์ทัลผู้ปกครอง
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Parent Summary Card */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Child Status Overview */}
                <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <Users className="w-4 h-4 text-amber-600" />
                        รายงานพฤติกรรมและการเรียนของบุตรหลาน
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        ผู้ปกครอง: {p?.parent_name || '-'} (เบอร์ติดต่อ: {p?.parent_phone || '-'})
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      สถานะ: ปกติ
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                      <div className="text-[11px] text-slate-600 font-semibold">อัตราการเข้าเรียน / เข้าแถว</div>
                      <div className="text-lg font-bold text-sky-700 font-mono mt-1">{p?.attendance_percentage ?? 0}%</div>
                      <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">เกณฑ์มาตรฐาน &gt; 80%</div>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                      <div className="text-[11px] text-slate-600 font-semibold">เกรดเฉลี่ยสะสม (GPA)</div>
                      <div className="text-lg font-bold text-amber-600 font-mono mt-1">{(p?.gpa ?? 0).toFixed(2)}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">ผลการเรียนจากฐานข้อมูลจริง</div>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                      <div className="text-[11px] text-slate-600 font-semibold">สถานะกู้ยืม กยศ.</div>
                      <div className="text-sm font-bold text-indigo-700 mt-1.5">
                        {loanDetails?.loan_status || p?.loan_status || 'ไม่ได้กู้ยืม'}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {loanDetails?.approved_amount ? `฿${Number(loanDetails.approved_amount).toLocaleString()}` : 'กองทุนเงินให้กู้ยืมเพื่อการศึกษา'}
                      </div>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                      <div className="text-[11px] text-slate-600 font-semibold">ใบเสร็จค่าเทอม</div>
                      <div className="text-lg font-bold text-emerald-700 font-mono mt-1">{tuitionReceipts.length} ฉบับ</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">คะแนนความประพฤติ {p?.conduct_points ?? 0}/100</div>
                    </div>
                  </div>

                  {/* Tuition Receipts Summary in Parent View */}
                  {tuitionReceipts.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                        ประวัติใบเสร็จรับเงินค่าเทอมล่าสุด
                      </h4>
                      <div className="space-y-2">
                        {tuitionReceipts.map((r) => (
                          <div
                            key={r.id || r.receipt_no}
                            className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs tabular-nums"
                          >
                            <div>
                              <span className="font-mono font-bold text-sky-700 mr-2">{r.receipt_no}</span>
                              <span className="font-semibold text-slate-900">{r.description}</span>
                              <span className="text-[11px] text-slate-500 ml-2">({r.paid_date || '-'})</span>
                            </div>
                            <span className="font-mono font-bold text-emerald-700">
                              ฿{Number(r.amount || 0).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Attendance notification alerts */}
                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-amber-600" />
                      การแจ้งเตือนจากทางวิทยาลัยฯ ถึงผู้ปกครอง
                    </h4>
                    {parentNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3"
                      >
                        <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Bell className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-900">{notif.title}</span>
                            <span className="text-[10px] text-slate-500 font-mono">{notif.date}</span>
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">{notif.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Direct Contact to Advisor Teacher */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-3">
                      <Phone className="w-4 h-4 text-emerald-600" />
                      ติดต่อครูที่ปรึกษาโดยตรง
                    </h3>
                    
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold flex items-center justify-center text-sm">
                          {p?.advisor_name ? p.advisor_name[0] : 'ค'}
                        </div>
                        <div>
                          <div className="font-bold text-xs text-slate-900">{p?.advisor_name || 'ยังไม่ได้กำหนดครูที่ปรึกษา'}</div>
                          <div className="text-[11px] text-slate-500">{p?.branch || 'อาจารย์ที่ปรึกษาประจำชั้น'}</div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between text-slate-700">
                          <span className="text-slate-500">เบอร์โทรศัพท์:</span>
                          <span className="font-mono font-bold text-emerald-700">{p?.advisor_phone || '-'}</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-700">
                          <span className="text-slate-500">Line Official ID:</span>
                          <span className="font-mono font-bold text-sky-700">{p?.advisor_line_id ? `@${p.advisor_line_id}` : '-'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Send quick message */}
                    <form onSubmit={handleSendMessageToAdvisor} className="mt-4 space-y-2">
                      <label className="text-[11px] font-semibold text-slate-700">ส่งข้อความถึงอาจารย์ที่ปรึกษา:</label>
                      <textarea
                        value={parentAdvisorMessage}
                        onChange={(e) => setParentAdvisorMessage(e.target.value)}
                        placeholder="พิมพ์ข้อความสอบถามเรื่องการเรียน ความประพฤติ หรือการฝึกงาน..."
                        rows={3}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white resize-none"
                        required
                      />
                      {advisorMessageSuccess && (
                        <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {advisorMessageSuccess}
                        </p>
                      )}
                      <button
                        type="submit"
                        className="w-full py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition shadow-xs"
                      >
                        <Send className="w-3.5 h-3.5" />
                        ส่งข้อความ
                      </button>
                    </form>
                  </div>

                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 font-medium">
                    * ข้อความจะถูกส่งตรงเข้าแอปพลิเคชันและการแจ้งเตือนของอาจารย์ที่ปรึกษาทันที
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
