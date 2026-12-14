/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ศูนย์ข้อมูลศิษย์เก่าและเครือข่ายสถานประกอบการ (Alumni & Industry Partnership Hub)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 */

import React, { useState } from 'react';
import {
  GraduationCap,
  Briefcase,
  Building2,
  Users,
  Search,
  Plus,
  Award,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  TrendingUp,
  Download
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

interface AlumniIndustryHubViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

interface AlumniRecord {
  id: string;
  fullName: string;
  major: string;
  graduationYear: string;
  currentCompany: string;
  position: string;
  salaryRange: string;
  contactEmail: string;
}

interface PartnerCompany {
  id: string;
  companyName: string;
  industryType: string;
  address: string;
  activeInternsCount: number;
  mouStatus: string;
  contactPerson: string;
  phone: string;
}

const INITIAL_ALUMNI: AlumniRecord[] = [
  { id: 'al-1', fullName: 'นายกิตติ ภาคภูมิ', major: 'เทคโนโลยีสารสนเทศ (IT)', graduationYear: '2567', currentCompany: 'PTT Global Chemical (มาบตาพุด)', position: 'Junior Cloud & Network Engineer', salaryRange: '25,000 - 30,000 บาท', contactEmail: 'kitti.p@email.com' },
  { id: 'al-2', fullName: 'นางสาวสุชาดา เจริญสุข', major: 'การบัญชี', graduationYear: '2566', currentCompany: 'SCG Chemicals (ระยอง)', position: 'Accounting Officer', salaryRange: '22,000 - 25,000 บาท', contactEmail: 'suchada.j@email.com' },
  { id: 'al-3', fullName: 'นายธนดล ช่างเหล็ก', major: 'ช่างกลโรงงาน', graduationYear: '2565', currentCompany: 'BLCP Power (นิคมมาบตาพุด)', position: 'Mechanical Maintenance Tech', salaryRange: '28,000 - 35,000 บาท', contactEmail: 'thanadol.c@email.com' }
];

const INITIAL_PARTNERS: PartnerCompany[] = [
  { id: 'pt-1', companyName: 'PTT Global Chemical Public Company Limited', industryType: 'ปิโตรเคมีและเคมีภัณฑ์', address: 'นิคมอุตสาหกรรมมาบตาพุด จ.ระยอง', activeInternsCount: 14, mouStatus: 'ลงนามความร่วมมือ (MOU 5 ปี)', contactPerson: 'คุณวิชัย สวัสดิ์ผล (ฝ่าย HR)', phone: '038-123456' },
  { id: 'pt-2', companyName: 'SCG Chemicals (SCGC)', industryType: 'อุตสาหกรรมปิโตรเคมี', address: 'ถ.สุขุมวิท อ.มาบตาพุด จ.ระยอง', activeInternsCount: 18, mouStatus: 'ลงนามความร่วมมือ (MOU)', contactPerson: 'คุณนภาวรรณ รุ่งเรือง', phone: '038-987654' },
  { id: 'pt-3', companyName: 'WHA Industrial Development', industryType: 'พัฒนานิคมอุตสาหกรรมและโลจิสติกส์', address: 'อ.ปลัดขวาง จ.ระยอง', activeInternsCount: 8, mouStatus: 'กำลังประสานงาน MOU', contactPerson: 'คุณสมชาย ใจดี', phone: '038-555111' }
];

export const AlumniIndustryHubView: React.FC<AlumniIndustryHubViewProps> = ({
  currentUser,
  onShowToast
}) => {
  const [activeTab, setActiveTab] = useState<'alumni' | 'partners'>('alumni');
  const [searchQuery, setSearchQuery] = useState('');
  const [alumniList, setAlumniList] = useState<AlumniRecord[]>(INITIAL_ALUMNI);
  const [partnerList, setPartnerList] = useState<PartnerCompany[]>(INITIAL_PARTNERS);

  // New alumni modal state
  const [showAddAlumni, setShowAddAlumni] = useState(false);
  const [newAlumniName, setNewAlumniName] = useState('');
  const [newAlumniMajor, setNewAlumniMajor] = useState('เทคโนโลยีสารสนเทศ (IT)');
  const [newAlumniYear, setNewAlumniYear] = useState('2568');
  const [newAlumniCompany, setNewAlumniCompany] = useState('');

  const filteredAlumni = alumniList.filter(
    (a) =>
      a.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.currentCompany.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.major.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredPartners = partnerList.filter(
    (p) =>
      p.companyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.industryType.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateAlumni = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlumniName.trim() || !newAlumniCompany.trim()) {
      onShowToast('กรุณากรอกชื่อและสถานประกอบการให้ครบถ้วน', 'error');
      return;
    }
    const item: AlumniRecord = {
      id: `al-${Date.now()}`,
      fullName: newAlumniName.trim(),
      major: newAlumniMajor,
      graduationYear: newAlumniYear,
      currentCompany: newAlumniCompany.trim(),
      position: 'พนักงาน / เจ้าหน้าที่',
      salaryRange: '20,000 - 25,000 บาท',
      contactEmail: 'contact@alumni.trct.ac.th'
    };
    setAlumniList([item, ...alumniList]);
    setNewAlumniName('');
    setNewAlumniCompany('');
    setShowAddAlumni(false);
    onShowToast('บันทึกข้อมูลศิษย์เก่าสำเร็จ', 'success');
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/25 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-md">
              <GraduationCap className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold tracking-wide">
                  ศูนย์กำลังคนอาชีวศึกษา • TRCT Alumni & Industry Hub
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-amber-200 border border-white/20 text-[11px] font-mono font-bold">
                  Employment & MOU Tracking
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                ศูนย์ข้อมูลศิษย์เก่าและเครือข่ายสถานประกอบการ (มาบตาพุด-ระยอง)
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • ติดตามการมีงานทำ ศิษย์เก่าดีเด่น และสถานประกอบการร่วมพัฒนาหลักสูตรทวิภาคี
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setShowAddAlumni(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ขึ้นทะเบียนศิษย์เก่า / บัณฑิตใหม่</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs max-w-md">
        <button
          type="button"
          onClick={() => setActiveTab('alumni')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'alumni'
              ? 'bg-[#0F2C59] text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>ทำเนียบศิษย์เก่า ({alumniList.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('partners')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'partners'
              ? 'bg-[#0F2C59] text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>เครือข่ายสถานประกอบการ MOU ({partnerList.length})</span>
        </button>
      </div>

      {/* Search and Content */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder={activeTab === 'alumni' ? 'ค้นหาชื่อศิษย์เก่า, สาขาวิชา, หรือบริษัท...' : 'ค้นหาชื่อสถานประกอบการ หรือประเภทอุตสาหกรรม...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[#0F2C59]"
            />
          </div>
          <div className="text-xs text-slate-500 font-semibold">
            แสดงผลข้อมูลทั้งสิ้น <span className="font-bold text-[#0F2C59]">{activeTab === 'alumni' ? filteredAlumni.length : filteredPartners.length}</span> รายการ
          </div>
        </div>

        {activeTab === 'alumni' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAlumni.map((al) => (
              <div key={al.id} className="bg-slate-50 rounded-2xl p-5 border border-slate-200/80 space-y-3 hover:shadow-md transition">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-800 font-bold flex items-center justify-center text-sm">
                      {al.fullName.charAt(0)}
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{al.fullName}</h3>
                      <p className="text-xs text-slate-500">{al.major} (รุ่นปี {al.graduationYear})</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    มีงานทำแล้ว
                  </span>
                </div>

                <div className="space-y-1.5 text-xs pt-2 border-t border-slate-200/60">
                  <div className="flex items-center gap-2 text-slate-700">
                    <Briefcase className="w-3.5 h-3.5 text-[#0F2C59] shrink-0" />
                    <span className="font-semibold truncate">{al.currentCompany}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>ตำแหน่ง: {al.position}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>รายได้: {al.salaryRange}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPartners.map((pt) => (
              <div key={pt.id} className="bg-slate-50 rounded-2xl p-5 border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:shadow-md transition">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-extrabold text-slate-900">{pt.companyName}</h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                      {pt.mouStatus}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex items-center gap-4 flex-wrap">
                    <span>🏢 ประเภท: <strong className="text-slate-800">{pt.industryType}</strong></span>
                    <span>📍 ที่ตั้ง: <strong className="text-slate-800">{pt.address}</strong></span>
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-3">
                    <span>👥 นักศึกษาฝึกงานปัจจุบัน: <strong className="text-emerald-700 font-mono">{pt.activeInternsCount} คน</strong></span>
                    <span>📞 ผู้ประสานงาน: {pt.contactPerson} ({pt.phone})</span>
                  </div>
                </div>

                <div className="shrink-0">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-100 text-sky-800 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 text-sky-700" />
                    <span>สถานะความร่วมมือสมบูรณ์</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Add Alumni */}
      {showAddAlumni && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
            <h3 className="text-lg font-extrabold text-slate-900">ขึ้นทะเบียนศิษย์เก่า / บัณฑิตใหม่</h3>
            <form onSubmit={handleCreateAlumni} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 mb-1 block">ชื่อ-นามสกุล *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น นายสมชาย ใจดี"
                  value={newAlumniName}
                  onChange={(e) => setNewAlumniName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 mb-1 block">สาขาวิชา</label>
                  <select
                    value={newAlumniMajor}
                    onChange={(e) => setNewAlumniMajor(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold bg-white"
                  >
                    <option value="เทคโนโลยีสารสนเทศ (IT)">เทคโนโลยีสารสนเทศ (IT)</option>
                    <option value="ช่างยนต์">ช่างยนต์</option>
                    <option value="ช่างกลโรงงาน">ช่างกลโรงงาน</option>
                    <option value="การบัญชี">การบัญชี</option>
                    <option value="การตลาด">การตลาด</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 mb-1 block">ปีที่สำเร็จการศึกษา</label>
                  <select
                    value={newAlumniYear}
                    onChange={(e) => setNewAlumniYear(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold bg-white"
                  >
                    <option value="2568">พ.ศ. 2568</option>
                    <option value="2567">พ.ศ. 2567</option>
                    <option value="2566">พ.ศ. 2566</option>
                    <option value="2565">พ.ศ. 2565</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 mb-1 block">สถานประกอบการปัจจุบัน *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น PTT, SCG, WHA"
                  value={newAlumniCompany}
                  onChange={(e) => setNewAlumniCompany(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAlumni(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#173A73] text-white font-bold cursor-pointer"
                >
                  บันทึกข้อมูล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
