import React, { useState, useEffect, useMemo } from 'react';
import {
  Lightbulb,
  Award,
  ShieldCheck,
  Printer,
  Plus,
  Search,
  Sparkles,
  X,
  CheckCircle2,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface InnovationManagementModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type InnovationCategory = 'สิ่งประดิษฐ์ของคนรุ่นใหม่ (นักศึกษา)' | 'นวัตกรรม/วิจัยในชั้นเรียน (ครู)';
type DevStage = 'แนวคิด' | 'ต้นแบบ' | 'ทดสอบ' | 'นำไปใช้ประโยชน์จริง';
type IpType = 'ไม่มี' | 'สิทธิบัตร' | 'อนุสิทธิบัตร' | 'ลิขสิทธิ์';

interface InnovationProject {
  id: string;
  code: string;
  title: string;
  category: InnovationCategory;
  department: string;
  creators: string;
  advisor: string;
  stage: DevStage;
  ipType: IpType;
  ipRegNo: string;
  awards: string;
  yearBe: number;
}

const STORAGE_KEY_INNOV = 'trct_innovation_projects_v1';
const STAGES_ORDER: DevStage[] = ['แนวคิด', 'ต้นแบบ', 'ทดสอบ', 'นำไปใช้ประโยชน์จริง'];

const INITIAL_PROJECTS: InnovationProject[] = [
  {
    id: 'INN-01',
    code: 'INV-69-001',
    title: 'เครื่องคัดแยกขยะอัจฉริยะด้วยระบบเซนเซอร์และพลังงานแสงอาทิตย์',
    category: 'สิ่งประดิษฐ์ของคนรุ่นใหม่ (นักศึกษา)',
    department: 'ช่างไฟฟ้ากำลัง / อิเล็กทรอนิกส์',
    creators: 'นายธนกฤต วงศ์สวัสดิ์, นายภัทรพล สุขเจริญ',
    advisor: 'อาจารย์ธีรภัทร พงษ์พิพัฒน์',
    stage: 'นำไปใช้ประโยชน์จริง',
    ipType: 'อนุสิทธิบัตร',
    ipRegNo: 'อ.2401003412',
    awards: 'รางวัลชนะเลิศ ระดับภาคตะวันออก และเหรียญทองระดับชาติ อวท.',
    yearBe: 2569,
  },
  {
    id: 'INN-02',
    code: 'RES-69-002',
    title: 'การพัฒนาชุดฝึกปฏิบัติการ PLC ร่วมกับสื่อ AR เพื่อยกระดับผลสัมฤทธิ์ทางการเรียน',
    category: 'นวัตกรรม/วิจัยในชั้นเรียน (ครู)',
    department: 'ช่างไฟฟ้ากำลัง',
    creators: 'อาจารย์สมศักดิ์ วิริยะกุล',
    advisor: '-',
    stage: 'ทดสอบ',
    ipType: 'ลิขสิทธิ์',
    ipRegNo: 'ว.69-00182',
    awards: 'บทความวิจัยดีเด่น การประชุมวิชาการอาชีวศึกษา 2569',
    yearBe: 2569,
  },
  {
    id: 'INN-03',
    code: 'INV-69-003',
    title: 'อุปกรณ์ช่วยถอดประกอบลูกปืนล้อรถจักรยานยนต์ระบบไฮดรอลิกพกพา',
    category: 'สิ่งประดิษฐ์ของคนรุ่นใหม่ (นักศึกษา)',
    department: 'ช่างยนต์',
    creators: 'นายเอกชัย บุญรอด, นายณัฐพล สิงห์ทอง',
    advisor: 'อาจารย์ประเสริฐ ชัยมงคล',
    stage: 'ต้นแบบ',
    ipType: 'ไม่มี',
    ipRegNo: '-',
    awards: 'อยู่ระหว่างส่งประกวดระดับจังหวัดระยอง',
    yearBe: 2569,
  },
];

export const InnovationManagementModule: React.FC<InnovationManagementModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [projects, setProjects] = useState<InnovationProject[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_INNOV);
      return saved ? JSON.parse(saved) : INITIAL_PROJECTS;
    } catch {
      return INITIAL_PROJECTS;
    }
  });

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | InnovationCategory>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<InnovationCategory>('สิ่งประดิษฐ์ของคนรุ่นใหม่ (นักศึกษา)');
  const [department, setDepartment] = useState('เทคโนโลยีสารสนเทศ');
  const [creators, setCreators] = useState('');
  const [advisor, setAdvisor] = useState('');
  const [stage, setStage] = useState<DevStage>('แนวคิด');
  const [ipType, setIpType] = useState<IpType>('ไม่มี');
  const [ipRegNo, setIpRegNo] = useState('');
  const [awards, setAwards] = useState('');

  const [printCertProject, setPrintCertProject] = useState<InnovationProject | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_INNOV, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return projects.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.creators.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [projects, categoryFilter, searchTerm]);

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !creators.trim()) {
      onShowToast?.('กรุณากรอกชื่อผลงานและผู้จัดทำ/ผู้วิจัย', 'error');
      return;
    }
    const prefix = category.startsWith('สิ่งประดิษฐ์') ? 'INV' : 'RES';
    const item: InnovationProject = {
      id: `INN-${Date.now()}`,
      code: `${prefix}-69-${String(projects.length + 1).padStart(3, '0')}`,
      title: title.trim(),
      category,
      department: department.trim(),
      creators: creators.trim(),
      advisor: advisor.trim() || '-',
      stage,
      ipType,
      ipRegNo: ipRegNo.trim() || '-',
      awards: awards.trim() || '-',
      yearBe: 2569,
    };
    setProjects((prev) => [item, ...prev]);
    setTitle('');
    setCreators('');
    setAdvisor('');
    setIpRegNo('');
    setAwards('');
    onShowToast?.(`บันทึกผลงาน "${item.title}" เรียบร้อยแล้ว`, 'success');
  };

  const handleChangeStage = (id: string, nextStage: DevStage) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, stage: nextStage } : p)));
    onShowToast?.(`อัปเดตสถานะการพัฒนาเป็น "${nextStage}" แล้ว`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-violet-900 via-purple-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Lightbulb className="w-6 h-6 text-purple-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการนวัตกรรม สิ่งประดิษฐ์ และงานวิจัย
              </h1>
              <p className="text-sm text-purple-100/90 mt-1">
                สิ่งประดิษฐ์คนรุ่นใหม่ (นักศึกษา) • วิจัยในชั้นเรียน (ครู) • ทรัพย์สินทางปัญญา • หนังสือรับรองผลงาน A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                categoryFilter === 'ALL'
                  ? 'bg-white text-purple-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              ทั้งหมด ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('สิ่งประดิษฐ์ของคนรุ่นใหม่ (นักศึกษา)')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                categoryFilter === 'สิ่งประดิษฐ์ของคนรุ่นใหม่ (นักศึกษา)'
                  ? 'bg-white text-purple-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              สิ่งประดิษฐ์นักศึกษา
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('นวัตกรรม/วิจัยในชั้นเรียน (ครู)')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                categoryFilter === 'นวัตกรรม/วิจัยในชั้นเรียน (ครู)'
                  ? 'bg-white text-purple-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              นวัตกรรม/วิจัยครู
            </button>
          </div>
        </div>
      </div>

      <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Form */}
        <form
          onSubmit={handleAddProject}
          className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
            <Plus className="w-4 h-4 text-purple-600" />
            ขึ้นทะเบียนสิ่งประดิษฐ์ / งานวิจัยใหม่
          </h3>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">หมวดหมู่ผลงาน</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as InnovationCategory)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="สิ่งประดิษฐ์ของคนรุ่นใหม่ (นักศึกษา)">
                สิ่งประดิษฐ์ของคนรุ่นใหม่ (นักศึกษา)
              </option>
              <option value="นวัตกรรม/วิจัยในชั้นเรียน (ครู)">
                นวัตกรรม/วิจัยในชั้นเรียน (ครู)
              </option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              ชื่อผลงาน / ชื่อเรื่องวิจัย <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สาขาวิชา</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สถานะการพัฒนา</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as DevStage)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {STAGES_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              ผู้จัดทำ / ผู้วิจัย <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={creators}
              onChange={(e) => setCreators(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">ครูที่ปรึกษา (ถ้ามี)</label>
            <input
              type="text"
              value={advisor}
              onChange={(e) => setAdvisor(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ทรัพย์สินทางปัญญา</label>
              <select
                value={ipType}
                onChange={(e) => setIpType(e.target.value as IpType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="ไม่มี">ไม่มี</option>
                <option value="สิทธิบัตร">สิทธิบัตร</option>
                <option value="อนุสิทธิบัตร">อนุสิทธิบัตร</option>
                <option value="ลิขสิทธิ์">ลิขสิทธิ์</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">เลขคำขอ / ทะเบียน</label>
              <input
                type="text"
                value={ipRegNo}
                onChange={(e) => setIpRegNo(e.target.value)}
                placeholder="เช่น อ.240100xxxx"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">รางวัลการประกวด</label>
            <input
              type="text"
              value={awards}
              onChange={(e) => setAwards(e.target.value)}
              placeholder="ระบุรางวัลระดับภาค/ชาติ"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-sm"
          >
            บันทึกทะเบียนผลงาน
          </button>
        </form>

        {/* List */}
        <div className="xl:col-span-8 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900">
              คลังผลงานนวัตกรรมและสิ่งประดิษฐ์ ({filteredProjects.length})
            </h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาชื่อผลงาน / ผู้วิจัย..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
              />
            </div>
          </div>

          {filteredProjects.map((p) => {
            const stageIdx = STAGES_ORDER.indexOf(p.stage);
            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                        {p.code}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          p.category.startsWith('สิ่งประดิษฐ์')
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {p.category}
                      </span>
                      {p.ipType !== 'ไม่มี' && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> {p.ipType} ({p.ipRegNo})
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1.5">{p.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      สาขา: {p.department} • ผู้จัดทำ/วิจัย: {p.creators}
                      {p.advisor && p.advisor !== '-' ? ` • ที่ปรึกษา: ${p.advisor}` : ''}
                    </p>
                    {p.awards && p.awards !== '-' && (
                      <p className="text-xs text-amber-700 font-semibold mt-1 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" /> {p.awards}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPrintCertProject(p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" /> หนังสือรับรอง A4
                  </button>
                </div>

                {/* Stage Pipeline */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-semibold text-slate-500 mb-2">
                    ติดตามสถานะการพัฒนา (คลิกเพื่ออัปเดตขั้นตอน):
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {STAGES_ORDER.map((st, idx) => {
                      const active = idx <= stageIdx;
                      const current = p.stage === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleChangeStage(p.id, st)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border text-center transition ${
                            current
                              ? 'bg-purple-600 text-white border-purple-600'
                              : active
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {idx + 1}. {st}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* PRINT A4: INNOVATION CERTIFICATE */}
      {printCertProject && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">หนังสือรับรองผลงานนวัตกรรม สิ่งประดิษฐ์ และวิจัย (A4)</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-purple-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintCertProject(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-8 border-double border-purple-800 p-10 text-center space-y-5 text-slate-900 bg-white">
              <img
                src={COLLEGE_LOGO_SRC}
                alt="TRCT Logo"
                onError={handleCollegeLogoError}
                className="w-20 h-20 object-contain mx-auto"
              />
              <div className="text-xs text-slate-500">เลขทะเบียนผลงาน: {printCertProject.code}</div>
              <h2 className="text-2xl font-bold text-purple-900">
                หนังสือรับรองผลงานนวัตกรรม สิ่งประดิษฐ์ และงานวิจัย
              </h2>
              <p className="text-sm font-semibold">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (สังกัด อบจ.ระยอง)
              </p>
              <p className="text-sm">ขอมอบหนังสือรับรองฉบับนี้เพื่อแสดงว่า</p>
              <div className="text-xl font-bold text-slate-900">{printCertProject.creators}</div>
              <p className="text-sm">
                ได้สร้างสรรค์และพัฒนาผลงานประเภท{' '}
                <span className="font-bold">{printCertProject.category}</span> เรื่อง
              </p>
              <div className="text-lg font-bold text-purple-900 px-6">
                "{printCertProject.title}"
              </div>
              <div className="text-xs text-slate-700 space-y-1">
                <div>สถานะการพัฒนาปัจจุบัน: {printCertProject.stage}</div>
                {printCertProject.ipType !== 'ไม่มี' && (
                  <div>
                    ทรัพย์สินทางปัญญา: {printCertProject.ipType} เลขที่ {printCertProject.ipRegNo}
                  </div>
                )}
                {printCertProject.awards && printCertProject.awards !== '-' && (
                  <div>รางวัลเกียรติยศ: {printCertProject.awards}</div>
                )}
              </div>
              <div className="pt-10 text-sm">
                <div className="border-b border-dotted border-slate-600 w-56 mx-auto mb-1 h-8" />
                <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                <div className="text-xs text-slate-600">ผู้ออกหนังสือรับรอง</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
