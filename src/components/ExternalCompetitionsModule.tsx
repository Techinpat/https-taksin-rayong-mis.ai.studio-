import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  Medal,
  Users,
  Printer,
  Plus,
  Search,
  Award,
  X,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface ExternalCompetitionsModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type CompTab = 'competitions' | 'hall_of_fame';
type CompCategory =
  | 'ทักษะวิชาชีพ'
  | 'วิชาการ/นวัตกรรม'
  | 'กีฬาภายนอก อปท./อาชีวะเกมส์'
  | 'ศิลปวัฒนธรรม/กิจกรรม';
type CompLevel = 'ระดับจังหวัด' | 'ระดับภาค' | 'ระดับชาติ';
type MedalType = 'NONE' | 'GOLD' | 'SILVER' | 'BRONZE';

interface ExternalCompetition {
  id: string;
  eventName: string;
  category: CompCategory;
  level: CompLevel;
  eventDate: string;
  venue: string;
  teamMembers: string;
  coachName: string;
  medal: MedalType;
  awardNote: string;
  certFile: string;
}

const STORAGE_EXT_COMP = 'trct_external_competitions_v1';

const INITIAL_COMPS: ExternalCompetition[] = [
  {
    id: 'ECMP-01',
    eventName: 'แข่งขันทักษะวิชาชีพ การเขียนโปรแกรมคอมพิวเตอร์',
    category: 'ทักษะวิชาชีพ',
    level: 'ระดับชาติ',
    eventDate: '2026-02-14',
    venue: 'วิทยาลัยเทคนิคสุราษฎร์ธานี',
    teamMembers: 'นายธนกฤต วงศ์สวัสดิ์, น.ส.ณัฐธิดา สุขเจริญ',
    coachName: 'อาจารย์กิตติพงษ์ สุวรรณ',
    medal: 'GOLD',
    awardNote: 'รางวัลชนะเลิศ เหรียญทองระดับชาติ',
    certFile: 'Cert_National_Programming_69.pdf',
  },
  {
    id: 'ECMP-02',
    eventName: 'กีฬา อปท. แห่งประเทศไทย รอบคัดเลือกภาคตะวันออก (ฟุตซอลชาย)',
    category: 'กีฬาภายนอก อปท./อาชีวะเกมส์',
    level: 'ระดับภาค',
    eventDate: '2026-01-22',
    venue: 'สนามกีฬากลางจังหวัดชลบุรี',
    teamMembers: 'ทีมฟุตซอลวิทยาลัยตากสินระยอง (12 คน)',
    coachName: 'อาจารย์ธีรภัทร พงษ์พิพัฒน์',
    medal: 'SILVER',
    awardNote: 'รองชนะเลิศอันดับ 1 เหรียญเงิน',
    certFile: 'Cert_LAO_Futsal_69.pdf',
  },
  {
    id: 'ECMP-03',
    eventName: 'ประกวดนวัตกรรมสิ่งประดิษฐ์คนรุ่นใหม่ ประเภทพลังงานและสิ่งแวดล้อม',
    category: 'วิชาการ/นวัตกรรม',
    level: 'ระดับจังหวัด',
    eventDate: '2026-01-10',
    venue: 'วิทยาลัยเทคนิคระยอง',
    teamMembers: 'นายภาคิน จันทร์งาม, นายเอกชัย บุญรอด',
    coachName: 'อาจารย์สมศักดิ์ วิริยะกุล',
    medal: 'GOLD',
    awardNote: 'ชนะเลิศระดับจังหวัดระยอง',
    certFile: 'Cert_Rayong_Innov_69.pdf',
  },
];

export const ExternalCompetitionsModule: React.FC<ExternalCompetitionsModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<CompTab>('competitions');
  const [comps, setComps] = useState<ExternalCompetition[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_EXT_COMP);
      return saved ? JSON.parse(saved) : INITIAL_COMPS;
    } catch {
      return INITIAL_COMPS;
    }
  });

  const [catFilter, setCatFilter] = useState<'ALL' | CompCategory>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Form
  const [eventName, setEventName] = useState('');
  const [category, setCategory] = useState<CompCategory>('ทักษะวิชาชีพ');
  const [level, setLevel] = useState<CompLevel>('ระดับจังหวัด');
  const [eventDate, setEventDate] = useState('2026-03-20');
  const [venue, setVenue] = useState('');
  const [teamMembers, setTeamMembers] = useState('');
  const [coachName, setCoachName] = useState('');
  const [medal, setMedal] = useState<MedalType>('NONE');
  const [awardNote, setAwardNote] = useState('');
  const [certFile, setCertFile] = useState('');

  const [printTravelMemo, setPrintTravelMemo] = useState<ExternalCompetition | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXT_COMP, JSON.stringify(comps));
    } catch {
      // ignore
    }
  }, [comps]);

  const filteredComps = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return comps.filter((c) => {
      if (catFilter !== 'ALL' && c.category !== catFilter) return false;
      if (!q) return true;
      return (
        c.eventName.toLowerCase().includes(q) ||
        c.teamMembers.toLowerCase().includes(q) ||
        c.coachName.toLowerCase().includes(q)
      );
    });
  }, [comps, catFilter, searchTerm]);

  const medalStats = useMemo(() => {
    return {
      gold: comps.filter((c) => c.medal === 'GOLD').length,
      silver: comps.filter((c) => c.medal === 'SILVER').length,
      bronze: comps.filter((c) => c.medal === 'BRONZE').length,
      total: comps.length,
    };
  }, [comps]);

  const handleAddComp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim() || !teamMembers.trim()) {
      onShowToast?.('กรุณากรอกชื่อรายการแข่งขันและรายชื่อตัวแทน', 'error');
      return;
    }
    const item: ExternalCompetition = {
      id: `ECMP-${Date.now()}`,
      eventName: eventName.trim(),
      category,
      level,
      eventDate,
      venue: venue.trim() || '-',
      teamMembers: teamMembers.trim(),
      coachName: coachName.trim() || currentUser.full_name,
      medal,
      awardNote: awardNote.trim() || '-',
      certFile,
    };
    setComps((prev) => [item, ...prev]);
    setEventName('');
    setVenue('');
    setTeamMembers('');
    setCoachName('');
    setAwardNote('');
    setCertFile('');
    onShowToast?.(`บันทึกรายการแข่งขัน "${item.eventName}" เรียบร้อยแล้ว`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-amber-800 via-yellow-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-yellow-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการการเข้าร่วมการแข่งขันภายนอก
              </h1>
              <p className="text-sm text-amber-100/90 mt-1">
                ทักษะวิชาชีพ • วิชาการ/นวัตกรรม • กีฬา อปท./อาชีวะเกมส์ • ศิลปวัฒนธรรม • บันทึกขอไปราชการ A4 &amp; Hall of Fame
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('competitions')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'competitions'
                  ? 'bg-white text-amber-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Users className="w-4 h-4" />
              ทะเบียนแข่งขัน &amp; ไปราชการ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('hall_of_fame')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'hall_of_fame'
                  ? 'bg-white text-amber-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Medal className="w-4 h-4" />
              Hall of Fame &amp; เกียรติบัตร
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'competitions' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddComp}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
              <Plus className="w-4 h-4 text-amber-600" />
              เพิ่มรายการแข่งขันภายนอก
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ประเภทการแข่งขัน</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CompCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="ทักษะวิชาชีพ">ทักษะวิชาชีพ</option>
                <option value="วิชาการ/นวัตกรรม">วิชาการ/นวัตกรรม</option>
                <option value="กีฬาภายนอก อปท./อาชีวะเกมส์">กีฬาภายนอก อปท./อาชีวะเกมส์</option>
                <option value="ศิลปวัฒนธรรม/กิจกรรม">ศิลปวัฒนธรรม/กิจกรรม</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ชื่อรายการแข่งขัน</label>
              <input
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ระดับ</label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as CompLevel)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ระดับจังหวัด">ระดับจังหวัด</option>
                  <option value="ระดับภาค">ระดับภาค</option>
                  <option value="ระดับชาติ">ระดับชาติ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันที่แข่งขัน</label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="สถานที่จัดการแข่งขัน"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={teamMembers}
              onChange={(e) => setTeamMembers(e.target.value)}
              placeholder="รายชื่อทีมตัวแทนนักเรียน/นักศึกษา"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              value={coachName}
              onChange={(e) => setCoachName(e.target.value)}
              placeholder="ครูผู้ฝึกสอน / ผู้ควบคุมทีม"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={medal}
                onChange={(e) => setMedal(e.target.value as MedalType)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="NONE">รอผล / เข้าร่วม</option>
                <option value="GOLD">เหรียญทอง</option>
                <option value="SILVER">เหรียญเงิน</option>
                <option value="BRONZE">เหรียญทองแดง</option>
              </select>
              <input
                type="text"
                value={awardNote}
                onChange={(e) => setAwardNote(e.target.value)}
                placeholder="รางวัลที่ได้รับ"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">แนบไฟล์เกียรติบัตร</label>
              <input
                type="file"
                accept=".pdf,.jpg,.png"
                onChange={(e) => setCertFile(e.target.files?.[0]?.name || '')}
                className="block w-full text-xs text-slate-600"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm"
            >
              บันทึกรายการแข่งขัน
            </button>
          </form>

          <div className="xl:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'ALL' | CompCategory)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="ALL">ทุกประเภท ({comps.length})</option>
                <option value="ทักษะวิชาชีพ">ทักษะวิชาชีพ</option>
                <option value="วิชาการ/นวัตกรรม">วิชาการ/นวัตกรรม</option>
                <option value="กีฬาภายนอก อปท./อาชีวะเกมส์">กีฬาภายนอก อปท./อาชีวะเกมส์</option>
                <option value="ศิลปวัฒนธรรม/กิจกรรม">ศิลปวัฒนธรรม/กิจกรรม</option>
              </select>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ค้นหารายการ / ตัวแทน..."
                  className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
                />
              </div>
            </div>

            {filteredComps.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                      {c.category}
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {c.level}
                    </span>
                    {c.medal !== 'NONE' && (
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-yellow-100 text-yellow-800">
                        {c.medal === 'GOLD' ? '🥇 เหรียญทอง' : c.medal === 'SILVER' ? '🥈 เหรียญเงิน' : '🥉 เหรียญทองแดง'}
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-slate-900">{c.eventName}</h4>
                  <div className="text-xs text-slate-600">
                    ตัวแทน: {c.teamMembers} • ครูผู้ฝึกสอน: {c.coachName}
                  </div>
                  <div className="text-xs text-slate-500">
                    วันที่ {c.eventDate} • สถานที่: {c.venue} • รางวัล: {c.awardNote}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPrintTravelMemo(c)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" /> บันทึกขอไปราชการ A4
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'hall_of_fame' && (
        <div className="print:hidden space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold">รายการแข่งขันทั้งหมด</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{medalStats.total}</div>
            </div>
            <div className="bg-yellow-50 rounded-2xl border border-yellow-200 p-5 shadow-sm">
              <div className="text-xs text-yellow-800 font-semibold">🥇 เหรียญทอง</div>
              <div className="text-2xl font-bold text-yellow-900 mt-1">{medalStats.gold}</div>
            </div>
            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs text-slate-600 font-semibold">🥈 เหรียญเงิน</div>
              <div className="text-2xl font-bold text-slate-800 mt-1">{medalStats.silver}</div>
            </div>
            <div className="bg-orange-50 rounded-2xl border border-orange-200 p-5 shadow-sm">
              <div className="text-xs text-orange-800 font-semibold">🥉 เหรียญทองแดง</div>
              <div className="text-2xl font-bold text-orange-900 mt-1">{medalStats.bronze}</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-600" />
              Hall of Fame &amp; คลังเกียรติบัตรรางวัล
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {comps
                .filter((c) => c.medal !== 'NONE')
                .map((c) => (
                  <div
                    key={c.id}
                    className="border border-amber-200 bg-amber-50/30 rounded-xl p-4 space-y-1"
                  >
                    <div className="text-xs font-bold text-amber-800">
                      {c.level} • {c.awardNote}
                    </div>
                    <div className="font-bold text-slate-900 text-sm">{c.eventName}</div>
                    <div className="text-xs text-slate-600">ตัวแทน: {c.teamMembers}</div>
                    <div className="text-xs text-slate-500">
                      คลังเกียรติบัตร: {c.certFile || 'รออัปโหลด'}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* PRINT A4 OFFICIAL TRAVEL MEMO */}
      {printTravelMemo && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">บันทึกข้อความขออนุมัติไปราชการ (A4)</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintTravelMemo(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-8 space-y-4 text-slate-900 text-sm leading-relaxed">
              <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-14 h-14 object-contain"
                />
                <h2 className="text-xl font-bold">บันทึกข้อความ</h2>
              </div>
              <div className="text-xs space-y-1">
                <div><span className="font-bold">ส่วนราชการ:</span> วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
                <div><span className="font-bold">เรื่อง:</span> ขออนุมัติเดินทางไปราชการเพื่อนำนักเรียน นักศึกษาเข้าร่วมการแข่งขัน ({printTravelMemo.category})</div>
                <div><span className="font-bold">เรียน:</span> ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
              </div>
              <p className="indent-8">
                ด้วยฝ่ายวิชาการ/กิจการนักเรียน มีความประสงค์ส่งตัวแทนนักเรียน นักศึกษา เข้าร่วมรายการ{' '}
                <span className="font-bold">{printTravelMemo.eventName}</span> ({printTravelMemo.level}) ณ{' '}
                {printTravelMemo.venue} ในวันที่ {printTravelMemo.eventDate} โดยมีครูผู้ควบคุมทีมคือ{' '}
                {printTravelMemo.coachName} และตัวแทนผู้เข้าแข่งขัน ได้แก่ {printTravelMemo.teamMembers}
              </p>
              <p className="indent-8">จึงเรียนมาเพื่อโปรดพิจารณาอนุมัติ</p>
              <div className="pt-10 text-right text-xs">
                <div>ลงชื่อ......................................................ผู้เสนอขออนุมัติ</div>
                <div className="mt-1">({printTravelMemo.coachName})</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
