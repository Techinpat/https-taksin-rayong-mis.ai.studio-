import React, { useState, useEffect } from 'react';
import {
  Network,
  GraduationCap,
  CalendarDays,
  Plus,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

interface NetworkSchoolsBridgeModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface NetworkSchool {
  id: string;
  schoolName: string;
  district: string;
  mouNo: string;
  programType: 'โครงการทวิศึกษา' | 'แนะแนวสัญจร' | 'ทวิศึกษา + แนะแนวสัญจร';
  targetStudents: number;
  visitDate: string;
  coordinator: string;
  status: 'ดำเนินการแล้ว' | 'นัดหมายแล้ว';
}

const STORAGE_NET_SCHOOLS = 'trct_network_schools_v1';

const INITIAL_SCHOOLS: NetworkSchool[] = [
  {
    id: 'NS-01',
    schoolName: 'โรงเรียนระยองวิทยาคม',
    district: 'อ.เมืองระยอง',
    mouNo: 'MOU-SCH-69-01',
    programType: 'ทวิศึกษา + แนะแนวสัญจร',
    targetStudents: 120,
    visitDate: '2026-02-15',
    coordinator: 'อาจารย์วรรณภา ใจดี',
    status: 'ดำเนินการแล้ว',
  },
  {
    id: 'NS-02',
    schoolName: 'โรงเรียนมาบตาพุดพันพิทยาคาร',
    district: 'อ.เมืองระยอง',
    mouNo: 'MOU-SCH-69-02',
    programType: 'โครงการทวิศึกษา',
    targetStudents: 85,
    visitDate: '2026-03-05',
    coordinator: 'อาจารย์กิตติพงษ์ สุวรรณ',
    status: 'นัดหมายแล้ว',
  },
  {
    id: 'NS-03',
    schoolName: 'โรงเรียนบ้านฉางกาญจนกุลวิทยา',
    district: 'อ.บ้านฉาง',
    mouNo: 'MOU-SCH-69-03',
    programType: 'แนะแนวสัญจร',
    targetStudents: 150,
    visitDate: '2026-03-12',
    coordinator: 'อาจารย์พรทิพย์ ศรีวิไล',
    status: 'นัดหมายแล้ว',
  },
];

export const NetworkSchoolsBridgeModule: React.FC<NetworkSchoolsBridgeModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [schools, setSchools] = useState<NetworkSchool[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_NET_SCHOOLS);
      return saved ? JSON.parse(saved) : INITIAL_SCHOOLS;
    } catch {
      return INITIAL_SCHOOLS;
    }
  });

  const [schoolName, setSchoolName] = useState('');
  const [district, setDistrict] = useState('อ.เมืองระยอง');
  const [mouNo, setMouNo] = useState('');
  const [progType, setProgType] = useState<NetworkSchool['programType']>('โครงการทวิศึกษา');
  const [targetStudents, setTargetStudents] = useState('60');
  const [visitDate, setVisitDate] = useState('2026-03-25');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NET_SCHOOLS, JSON.stringify(schools));
    } catch {
      // ignore
    }
  }, [schools]);

  const handleAddSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim()) return;
    const item: NetworkSchool = {
      id: `NS-${Date.now()}`,
      schoolName: schoolName.trim(),
      district: district.trim(),
      mouNo: mouNo.trim() || `MOU-SCH-69-${schools.length + 1}`,
      programType: progType,
      targetStudents: Number(targetStudents) || 50,
      visitDate,
      coordinator: currentUser.full_name,
      status: 'นัดหมายแล้ว',
    };
    setSchools((prev) => [item, ...prev]);
    setSchoolName('');
    setMouNo('');
    onShowToast?.(`เพิ่มสถานศึกษาเครือข่าย "${item.schoolName}" เรียบร้อยแล้ว`, 'success');
  };

  const toggleStatus = (id: string) => {
    setSchools((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: s.status === 'ดำเนินการแล้ว' ? 'นัดหมายแล้ว' : 'ดำเนินการแล้ว' }
          : s
      )
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-teal-800 via-cyan-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Network className="w-6 h-6 text-cyan-200" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
              สะพานเชื่อมโยงสถานศึกษาเครือข่าย MOU โครงการทวิศึกษา และแนะแนวสัญจร
            </h1>
            <p className="text-sm text-cyan-100/90 mt-1">
              เครือข่ายโรงเรียนมัธยมในจังหวัดระยอง • โครงการทวิศึกษา • ตารางแนะแนวสัญจร | ผู้ปฏิบัติงาน: {currentUser.full_name}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddSchool}
          className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
            <Plus className="w-4 h-4 text-teal-600" />
            เพิ่มสถานศึกษาเครือข่าย / แนะแนวสัญจร
          </h3>
          <input
            type="text"
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            placeholder="ชื่อโรงเรียนเครือข่าย"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="อำเภอ"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={mouNo}
              onChange={(e) => setMouNo(e.target.value)}
              placeholder="เลขที่ MOU"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <select
            value={progType}
            onChange={(e) => setProgType(e.target.value as NetworkSchool['programType'])}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="โครงการทวิศึกษา">โครงการทวิศึกษา</option>
            <option value="แนะแนวสัญจร">แนะแนวสัญจร</option>
            <option value="ทวิศึกษา + แนะแนวสัญจร">ทวิศึกษา + แนะแนวสัญจร</option>
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              value={targetStudents}
              onChange={(e) => setTargetStudents(e.target.value)}
              placeholder="จำนวนนักเรียนเป้าหมาย"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="date"
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm"
          >
            บันทึกข้อมูลเครือข่าย
          </button>
        </form>

        <div className="xl:col-span-8 space-y-3">
          {schools.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                    {s.mouNo}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-sky-50 text-sky-700">
                    {s.programType}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900">{s.schoolName}</h4>
                <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {s.district}
                  </span>
                  <span className="flex items-center gap-1">
                    <GraduationCap className="w-3.5 h-3.5" /> เป้าหมาย {s.targetStudents} คน
                  </span>
                  <span className="flex items-center gap-1">
                    <CalendarDays className="w-3.5 h-3.5" /> {s.visitDate}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleStatus(s.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 ${
                  s.status === 'ดำเนินการแล้ว'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> {s.status}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
