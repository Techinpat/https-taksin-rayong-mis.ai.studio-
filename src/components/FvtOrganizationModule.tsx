import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Trophy,
  CalendarDays,
  Printer,
  Plus,
  Award,
  Clock,
  X,
  CheckCircle2,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface FvtOrganizationModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type FvtTab = 'committee_clubs' | 'activities_skills' | 'cert_a4';

interface FvtCommitteeMember {
  id: string;
  studentCode: string;
  fullName: string;
  position: string;
  clubName: string;
  advisorName: string;
  hoursAccumulated: number;
  termYear: string;
}

interface FvtActivity {
  id: string;
  title: string;
  date: string;
  hours: number;
  participantsCount: number;
  clubName: string;
}

interface SkillCompetition {
  id: string;
  skillName: string;
  level: 'ระดับสถานศึกษา' | 'ระดับจังหวัด' | 'ระดับภาคตะวันออก' | 'ระดับชาติ';
  award: string;
  competitors: string;
  coach: string;
}

const STORAGE_FVT_MEMBERS = 'trct_fvt_members_v1';
const STORAGE_FVT_ACTIVITIES = 'trct_fvt_activities_v1';
const STORAGE_FVT_SKILLS = 'trct_fvt_skills_v1';

const CLUB_DIRECTORY = [
  { name: 'ชมรมวิชาชีพช่างไฟฟ้ากำลัง', advisor: 'อาจารย์ธีรภัทร พงษ์พิพัฒน์', members: 145 },
  { name: 'ชมรมวิชาชีพช่างยนต์', advisor: 'อาจารย์ประเสริฐ ชัยมงคล', members: 168 },
  { name: 'ชมรมวิชาชีพเทคโนโลยีสารสนเทศ', advisor: 'อาจารย์กิตติพงษ์ สุวรรณ', members: 112 },
  { name: 'ชมรมวิชาชีพการบัญชี', advisor: 'อาจารย์พรทิพย์ ศรีวิไล', members: 98 },
];

const INITIAL_MEMBERS: FvtCommitteeMember[] = [
  {
    id: 'FVT-01',
    studentCode: '6730104002',
    fullName: 'นายกิตติศักดิ์ มั่นคง',
    position: 'นายกองค์การนักวิชาชีพฯ (อวท.)',
    clubName: 'ชมรมวิชาชีพช่างไฟฟ้ากำลัง',
    advisorName: 'อาจารย์ธีรภัทร พงษ์พิพัฒน์',
    hoursAccumulated: 42,
    termYear: '2569',
  },
  {
    id: 'FVT-02',
    studentCode: '6730901005',
    fullName: 'นางสาวภัทราพร วงศ์ใหญ่',
    position: 'เลขานุการองค์การนักวิชาชีพฯ (อวท.)',
    clubName: 'ชมรมวิชาชีพเทคโนโลยีสารสนเทศ',
    advisorName: 'อาจารย์กิตติพงษ์ สุวรรณ',
    hoursAccumulated: 38,
    termYear: '2569',
  },
];

const INITIAL_ACTIVITIES: FvtActivity[] = [
  {
    id: 'ACT-01',
    title: 'พิธีไหว้ครูและสถาปนาคณะกรรมการ อวท. ประจำปีการศึกษา 2569',
    date: '2026-06-11',
    hours: 6,
    participantsCount: 450,
    clubName: 'ทุกชมรมวิชาชีพ',
  },
  {
    id: 'ACT-02',
    title: 'กิจกรรมจิตอาสาซ่อมสร้างเพื่อชุมชน (Fix It Center)',
    date: '2026-07-18',
    hours: 8,
    participantsCount: 85,
    clubName: 'ชมรมวิชาชีพช่างไฟฟ้ากำลัง / ช่างยนต์',
  },
];

const INITIAL_SKILLS: SkillCompetition[] = [
  {
    id: 'SKL-01',
    skillName: 'ทักษะการเขียนโปรแกรมคอมพิวเตอร์',
    level: 'ระดับภาคตะวันออก',
    award: 'รางวัลชนะเลิศ (เหรียญทอง)',
    competitors: 'นายธนกฤต วงศ์สวัสดิ์',
    coach: 'อาจารย์กิตติพงษ์ สุวรรณ',
  },
  {
    id: 'SKL-02',
    skillName: 'ทักษะการติดตั้งระบบไฟฟ้าในอาคาร',
    level: 'ระดับชาติ',
    award: 'รางวัลรองชนะเลิศอันดับ 1 (เหรียญเงิน)',
    competitors: 'นายภาคิน จันทร์งาม',
    coach: 'อาจารย์สมศักดิ์ วิริยะกุล',
  },
];

export const FvtOrganizationModule: React.FC<FvtOrganizationModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<FvtTab>('committee_clubs');
  const [members, setMembers] = useState<FvtCommitteeMember[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FVT_MEMBERS);
      return saved ? JSON.parse(saved) : INITIAL_MEMBERS;
    } catch {
      return INITIAL_MEMBERS;
    }
  });
  const [activities, setActivities] = useState<FvtActivity[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FVT_ACTIVITIES);
      return saved ? JSON.parse(saved) : INITIAL_ACTIVITIES;
    } catch {
      return INITIAL_ACTIVITIES;
    }
  });
  const [skills, setSkills] = useState<SkillCompetition[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FVT_SKILLS);
      return saved ? JSON.parse(saved) : INITIAL_SKILLS;
    } catch {
      return INITIAL_SKILLS;
    }
  });

  // Add member form
  const [memCode, setMemCode] = useState('');
  const [memName, setMemName] = useState('');
  const [memPosition, setMemPosition] = useState('กรรมการ อวท.');
  const [memClub, setMemClub] = useState(CLUB_DIRECTORY[0].name);
  const [memAdvisor, setMemAdvisor] = useState(CLUB_DIRECTORY[0].advisor);

  // Add activity form
  const [actTitle, setActTitle] = useState('');
  const [actDate, setActDate] = useState(new Date().toISOString().slice(0, 10));
  const [actHours, setActHours] = useState('4');
  const [actClub, setActClub] = useState('ทุกชมรมวิชาชีพ');

  // Add skill competition form
  const [skName, setSkName] = useState('');
  const [skLevel, setSkLevel] = useState<SkillCompetition['level']>('ระดับจังหวัด');
  const [skAward, setSkAward] = useState('');
  const [skCompetitors, setSkCompetitors] = useState('');

  const [printMember, setPrintMember] = useState<FvtCommitteeMember | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FVT_MEMBERS, JSON.stringify(members));
    } catch {
      // ignore
    }
  }, [members]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FVT_ACTIVITIES, JSON.stringify(activities));
    } catch {
      // ignore
    }
  }, [activities]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FVT_SKILLS, JSON.stringify(skills));
    } catch {
      // ignore
    }
  }, [skills]);

  const totalClubMembers = useMemo(
    () => CLUB_DIRECTORY.reduce((sum, c) => sum + c.members, 0),
    []
  );

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memCode.trim() || !memName.trim()) {
      onShowToast?.('กรุณากรอกรหัสนักศึกษาและชื่อ-สกุล', 'error');
      return;
    }
    const item: FvtCommitteeMember = {
      id: `FVT-${Date.now()}`,
      studentCode: memCode.trim(),
      fullName: memName.trim(),
      position: memPosition.trim(),
      clubName: memClub,
      advisorName: memAdvisor.trim() || currentUser.full_name,
      hoursAccumulated: 0,
      termYear: '2569',
    };
    setMembers((prev) => [item, ...prev]);
    setMemCode('');
    setMemName('');
    onShowToast?.(`เพิ่มกรรมการ อวท. "${item.fullName}" เรียบร้อยแล้ว`, 'success');
  };

  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actTitle.trim()) return;
    const hrs = Math.max(1, Number(actHours) || 4);
    const item: FvtActivity = {
      id: `ACT-${Date.now()}`,
      title: actTitle.trim(),
      date: actDate,
      hours: hrs,
      participantsCount: 60,
      clubName: actClub,
    };
    setActivities((prev) => [item, ...prev]);
    setMembers((prev) =>
      prev.map((m) => ({ ...m, hoursAccumulated: m.hoursAccumulated + hrs }))
    );
    setActTitle('');
    onShowToast?.(`บันทึกกิจกรรม อวท. และเพิ่มชั่วโมงกิจกรรม +${hrs} ชม. แล้ว`, 'success');
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skName.trim() || !skAward.trim()) return;
    const item: SkillCompetition = {
      id: `SKL-${Date.now()}`,
      skillName: skName.trim(),
      level: skLevel,
      award: skAward.trim(),
      competitors: skCompetitors.trim() || '-',
      coach: currentUser.full_name,
    };
    setSkills((prev) => [item, ...prev]);
    setSkName('');
    setSkAward('');
    setSkCompetitors('');
    onShowToast?.('บันทึกผลการแข่งขันทักษะวิชาชีพเรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-teal-900 via-emerald-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Users className="w-6 h-6 text-emerald-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการ อวท. และชมรมวิชาชีพ
              </h1>
              <p className="text-sm text-emerald-100/90 mt-1">
                องค์การนักวิชาชีพในอนาคตแห่งประเทศไทย • กิจกรรม &amp; ชั่วโมงสมาชิก • แข่งขันทักษะ • หนังสือรับรอง A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('committee_clubs')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'committee_clubs'
                  ? 'bg-white text-teal-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Users className="w-4 h-4" />
              คณะกรรมการ &amp; ชมรม
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('activities_skills')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'activities_skills'
                  ? 'bg-white text-teal-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Trophy className="w-4 h-4" />
              กิจกรรม &amp; ทักษะวิชาชีพ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cert_a4')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'cert_a4'
                  ? 'bg-white text-teal-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Award className="w-4 h-4" />
              รับรองหน้าที่ อวท. (A4)
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: COMMITTEE & CLUBS */}
      {activeTab === 'committee_clubs' && (
        <div className="print:hidden space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CLUB_DIRECTORY.map((club) => (
              <div
                key={club.name}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1"
              >
                <div className="text-xs font-bold text-teal-700">สมาชิก {club.members} คน</div>
                <div className="font-bold text-slate-900 text-sm">{club.name}</div>
                <div className="text-xs text-slate-500">ที่ปรึกษา: {club.advisor}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <form
              onSubmit={handleAddMember}
              className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
            >
              <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
                <Plus className="w-4 h-4 text-teal-600" />
                แต่งตั้งคณะกรรมการดำเนินงาน อวท.
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">รหัสนักศึกษา</label>
                <input
                  type="text"
                  value={memCode}
                  onChange={(e) => setMemCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  value={memName}
                  onChange={(e) => setMemName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ตำแหน่งใน อวท.</label>
                <input
                  type="text"
                  value={memPosition}
                  onChange={(e) => setMemPosition(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ชมรมวิชาชีพ</label>
                <select
                  value={memClub}
                  onChange={(e) => setMemClub(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {CLUB_DIRECTORY.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ครูที่ปรึกษา</label>
                <input
                  type="text"
                  value={memAdvisor}
                  onChange={(e) => setMemAdvisor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm"
              >
                บันทึกคณะกรรมการ อวท.
              </button>
            </form>

            <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">
                  ทำเนียบคณะกรรมการดำเนินงาน อวท. (สมาชิกชมรมรวม {totalClubMembers} คน)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                    <tr>
                      <th className="py-2 px-3">รหัส / ชื่อ-สกุล</th>
                      <th className="py-2 px-3">ตำแหน่ง / ชมรม</th>
                      <th className="py-2 px-3 text-center">ชั่วโมงกิจกรรม</th>
                      <th className="py-2 px-3 text-right">หนังสือรับรอง</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {members.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 px-3">
                          <div className="text-xs font-bold text-teal-700">{m.studentCode}</div>
                          <div className="font-semibold text-slate-900">{m.fullName}</div>
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          <div className="font-semibold text-slate-800">{m.position}</div>
                          <div className="text-slate-500">{m.clubName}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-emerald-700">
                          {m.hoursAccumulated} ชม.
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setPrintMember(m)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                          >
                            <Printer className="w-3.5 h-3.5" /> พิมพ์ A4
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVITIES & SKILL COMPETITIONS */}
      {activeTab === 'activities_skills' && (
        <div className="print:hidden grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-teal-600" />
              บันทึกกิจกรรม อวท. &amp; เช็กชั่วโมงสมาชิก
            </h3>
            <form onSubmit={handleAddActivity} className="space-y-3 bg-slate-50 p-3.5 rounded-xl">
              <input
                type="text"
                value={actTitle}
                onChange={(e) => setActTitle(e.target.value)}
                placeholder="ชื่อกิจกรรม อวท."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                required
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  className="px-2 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                />
                <input
                  type="number"
                  min={1}
                  value={actHours}
                  onChange={(e) => setActHours(e.target.value)}
                  placeholder="ชั่วโมง"
                  className="px-2 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
                >
                  + บันทึกกิจกรรม
                </button>
              </div>
            </form>
            <div className="divide-y divide-slate-100 text-xs">
              {activities.map((a) => (
                <div key={a.id} className="py-2.5 flex justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">{a.title}</div>
                    <div className="text-slate-500">
                      {a.date} • {a.clubName}
                    </div>
                  </div>
                  <span className="font-bold text-teal-700 shrink-0">+{a.hours} ชม.</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-600" />
              บันทึกผลการแข่งขันทักษะวิชาชีพ / ทักษะพื้นฐาน
            </h3>
            <form onSubmit={handleAddSkill} className="space-y-3 bg-slate-50 p-3.5 rounded-xl">
              <input
                type="text"
                value={skName}
                onChange={(e) => setSkName(e.target.value)}
                placeholder="ชื่อรายการแข่งขันทักษะ"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={skLevel}
                  onChange={(e) => setSkLevel(e.target.value as SkillCompetition['level'])}
                  className="px-2 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="ระดับสถานศึกษา">ระดับสถานศึกษา</option>
                  <option value="ระดับจังหวัด">ระดับจังหวัด</option>
                  <option value="ระดับภาคตะวันออก">ระดับภาคตะวันออก</option>
                  <option value="ระดับชาติ">ระดับชาติ</option>
                </select>
                <input
                  type="text"
                  value={skAward}
                  onChange={(e) => setSkAward(e.target.value)}
                  placeholder="รางวัลที่ได้รับ"
                  className="px-2 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  required
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={skCompetitors}
                  onChange={(e) => setSkCompetitors(e.target.value)}
                  placeholder="ชื่อนักศึกษาผู้เข้าแข่งขัน"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold"
                >
                  + บันทึกรางวัล
                </button>
              </div>
            </form>
            <div className="divide-y divide-slate-100 text-xs">
              {skills.map((s) => (
                <div key={s.id} className="py-2.5 space-y-0.5">
                  <div className="font-bold text-slate-900">
                    {s.skillName}{' '}
                    <span className="text-amber-700 font-semibold">({s.level})</span>
                  </div>
                  <div className="text-emerald-700 font-semibold">{s.award}</div>
                  <div className="text-slate-500">
                    ผู้เข้าแข่งขัน: {s.competitors} • ผู้ควบคุม: {s.coach}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CERTIFICATES LIST */}
      {activeTab === 'cert_a4' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h2 className="font-bold text-slate-900">
            พิมพ์หนังสือรับรองการปฏิบัติหน้าที่คณะกรรมการ อวท. (ขนาด A4)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {members.map((m) => (
              <div
                key={m.id}
                className="border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-slate-900">{m.fullName}</div>
                  <div className="text-xs text-slate-600">{m.position}</div>
                  <div className="text-xs text-slate-500">
                    {m.clubName} • ชั่วโมงกิจกรรม {m.hoursAccumulated} ชม.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPrintMember(m)}
                  className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ A4
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRINT A4 COMMITTEE CERTIFICATE */}
      {printMember && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                หนังสือรับรองการปฏิบัติหน้าที่คณะกรรมการ อวท. (A4)
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintMember(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-8 border-double border-teal-800 p-10 text-center space-y-5 text-slate-900 bg-white">
              <img
                src={COLLEGE_LOGO_SRC}
                alt="TRCT Logo"
                onError={handleCollegeLogoError}
                className="w-20 h-20 object-contain mx-auto"
              />
              <h2 className="text-2xl font-bold text-teal-900">
                หนังสือรับรองการปฏิบัติหน้าที่คณะกรรมการดำเนินงาน อวท.
              </h2>
              <p className="text-sm font-semibold">
                องค์การนักวิชาชีพในอนาคตแห่งประเทศไทย (อวท.)
                <br />
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
              </p>
              <p className="text-sm">ขอมอบหนังสือรับรองฉบับนี้ให้ไว้เพื่อแสดงว่า</p>
              <div className="text-2xl font-bold text-slate-900">{printMember.fullName}</div>
              <p className="text-sm">
                รหัสนักศึกษา {printMember.studentCode} สังกัด {printMember.clubName}
              </p>
              <p className="text-base font-semibold text-teal-900">
                ได้ปฏิบัติหน้าที่ในตำแหน่ง "{printMember.position}" ประจำปีการศึกษา {printMember.termYear}
              </p>
              <p className="text-xs text-slate-600">
                รวมชั่วโมงกิจกรรมที่ปฏิบัติหน้าที่จำนวน {printMember.hoursAccumulated} ชั่วโมง
              </p>
              <div className="grid grid-cols-2 gap-8 pt-10 text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({printMember.advisorName})</div>
                  <div className="text-slate-600">ครูที่ปรึกษาองค์การนักวิชาชีพฯ</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                  <div className="text-slate-600">ผู้ออกหนังสือรับรอง</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
