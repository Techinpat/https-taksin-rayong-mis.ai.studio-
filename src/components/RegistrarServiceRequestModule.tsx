import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  Printer,
  Plus,
  Search,
  BookOpen,
  Shield,
  GraduationCap,
  X,
  ArrowRight,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface RegistrarServiceRequestModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type RegistrarTab = 'submit_request' | 'track_process' | 'doc_registry';
type RequestType =
  | 'หนังสือรับรองสถานภาพการเป็นนักศึกษา'
  | 'ใบแสดงผลการเรียน (รบ./ปพ.1) และหนังสือรับรองผลการเรียน'
  | 'หนังสือขอผ่อนผันการตรวจเลือกทหารกองประจำการ';

type StepNumber = 1 | 2 | 3 | 4;

interface RegistrarRequest {
  id: string;
  requestNo: string;
  docRegNo: string;
  type: RequestType;
  studentCode: string;
  studentName: string;
  citizenId: string;
  levelMajor: string;
  academicYear: string;
  purpose: string;
  // Type 2 fields
  gpax?: string;
  copies?: number;
  // Type 3 (Military deferment) fields
  sorDor9No?: string;
  sorDor35No?: string;
  militaryDomicile?: string;
  deferYearBe?: string;
  step: StepNumber;
  createdAt: string;
}

const STORAGE_REG_REQ = 'trct_registrar_requests_v1';

const STEP_LABELS: Record<StepNumber, string> = {
  1: '1. ยื่นคำร้องออนไลน์',
  2: '2. ตรวจหลักฐานงานทะเบียน',
  3: '3. เสนอผู้บริหารลงนาม',
  4: '4. ออกเลขทะเบียน/พร้อมรับ',
};

const INITIAL_REQUESTS: RegistrarRequest[] = [
  {
    id: 'REG-01',
    requestNo: 'REQ-69-001',
    docRegNo: 'ทบ.2569/0001',
    type: 'หนังสือรับรองสถานภาพการเป็นนักศึกษา',
    studentCode: '6720104005',
    studentName: 'นายกิตติภพ วงศ์สวัสดิ์',
    citizenId: '1219900451234',
    levelMajor: 'ปวช.2 ช่างไฟฟ้ากำลัง',
    academicYear: '2569',
    purpose: 'ใช้ประกอบการยื่นขอทุนการศึกษา / กยศ.',
    step: 4,
    createdAt: '2026-02-15',
  },
  {
    id: 'REG-02',
    requestNo: 'REQ-69-002',
    docRegNo: 'ทบ.2569/0002',
    type: 'ใบแสดงผลการเรียน (รบ./ปพ.1) และหนังสือรับรองผลการเรียน',
    studentCode: '6630901012',
    studentName: 'นางสาวณัฐธิดา สุขเจริญ',
    citizenId: '1219900782345',
    levelMajor: 'ปวส.2 เทคโนโลยีสารสนเทศ',
    academicYear: '2569',
    purpose: 'ใช้สมัครงาน / ศึกษาต่อระดับปริญญาตรี',
    gpax: '3.68',
    copies: 2,
    step: 4,
    createdAt: '2026-02-18',
  },
  {
    id: 'REG-03',
    requestNo: 'REQ-69-003',
    docRegNo: '',
    type: 'หนังสือขอผ่อนผันการตรวจเลือกทหารกองประจำการ',
    studentCode: '6630101009',
    studentName: 'นายธนากร ศรีประเสริฐ',
    citizenId: '1219900913456',
    levelMajor: 'ปวส.1 ช่างยนต์',
    academicYear: '2569',
    purpose: 'ขอผ่อนผันการตรวจเลือกทหารกองประจำการ ประจำปี 2569',
    sorDor9No: 'รย.1204/2567',
    sorDor35No: '35-69-00841',
    militaryDomicile: 'อ.เมืองระยอง จ.ระยอง',
    deferYearBe: '2569',
    step: 2,
    createdAt: '2026-02-21',
  },
];

export const RegistrarServiceRequestModule: React.FC<RegistrarServiceRequestModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<RegistrarTab>('submit_request');
  const [requests, setRequests] = useState<RegistrarRequest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_REG_REQ);
      return saved ? JSON.parse(saved) : INITIAL_REQUESTS;
    } catch {
      return INITIAL_REQUESTS;
    }
  });

  // Form states
  const [reqType, setReqType] = useState<RequestType>('หนังสือรับรองสถานภาพการเป็นนักศึกษา');
  const [stuCode, setStuCode] = useState('');
  const [stuName, setStuName] = useState('');
  const [citizenId, setCitizenId] = useState('');
  const [levelMajor, setLevelMajor] = useState('ปวช.2 ช่างไฟฟ้ากำลัง');
  const [purpose, setPurpose] = useState('');
  const [gpax, setGpax] = useState('3.25');
  const [copies, setCopies] = useState('1');
  const [sorDor9No, setSorDor9No] = useState('');
  const [sorDor35No, setSorDor35No] = useState('');
  const [militaryDomicile, setMilitaryDomicile] = useState('อ.เมืองระยอง จ.ระยอง');
  const [deferYearBe, setDeferYearBe] = useState('2569');

  const [searchTerm, setSearchTerm] = useState('');
  const [printReq, setPrintReq] = useState<RegistrarRequest | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REG_REQ, JSON.stringify(requests));
    } catch {
      // ignore
    }
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return requests.filter((r) => {
      if (!q) return true;
      return (
        r.requestNo.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        r.studentCode.toLowerCase().includes(q) ||
        r.docRegNo.toLowerCase().includes(q)
      );
    });
  }, [requests, searchTerm]);

  const issuedDocs = useMemo(() => requests.filter((r) => r.docRegNo), [requests]);

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuCode.trim() || !stuName.trim()) {
      onShowToast?.('กรุณากรอกรหัสนักศึกษาและชื่อ-สกุล', 'error');
      return;
    }
    if (
      reqType === 'หนังสือขอผ่อนผันการตรวจเลือกทหารกองประจำการ' &&
      (!sorDor9No.trim() || !militaryDomicile.trim())
    ) {
      onShowToast?.('กรุณากรอกเลข สด.9 และภูมิลำเนาทหารสำหรับการขอผ่อนผันทหาร', 'error');
      return;
    }
    const nextIdx = requests.length + 1;
    const newItem: RegistrarRequest = {
      id: `REG-${Date.now()}`,
      requestNo: `REQ-69-${String(nextIdx).padStart(3, '0')}`,
      docRegNo: '',
      type: reqType,
      studentCode: stuCode.trim(),
      studentName: stuName.trim(),
      citizenId: citizenId.trim() || '-',
      levelMajor: levelMajor.trim(),
      academicYear: '2569',
      purpose: purpose.trim() || '-',
      gpax: reqType.includes('รบ.') ? gpax : undefined,
      copies: reqType.includes('รบ.') ? Number(copies) || 1 : undefined,
      sorDor9No: reqType.includes('ทหาร') ? sorDor9No.trim() : undefined,
      sorDor35No: reqType.includes('ทหาร') ? sorDor35No.trim() : undefined,
      militaryDomicile: reqType.includes('ทหาร') ? militaryDomicile.trim() : undefined,
      deferYearBe: reqType.includes('ทหาร') ? deferYearBe : undefined,
      step: 1,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setRequests((prev) => [newItem, ...prev]);
    setStuCode('');
    setStuName('');
    setCitizenId('');
    setPurpose('');
    setSorDor9No('');
    setSorDor35No('');
    onShowToast?.(`ยื่นคำร้องเลขที่ ${newItem.requestNo} เรียบร้อยแล้ว`, 'success');
    setActiveTab('track_process');
  };

  const handleAdvanceStep = (id: string) => {
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== id || r.step >= 4) return r;
        const nextStep = (r.step + 1) as StepNumber;
        const nextDocNo =
          nextStep === 4 && !r.docRegNo
            ? `ทบ.2569/${String(issuedDocs.length + 1).padStart(4, '0')}`
            : r.docRegNo;
        return { ...r, step: nextStep, docRegNo: nextDocNo };
      })
    );
    onShowToast?.('อัปเดตขั้นตอนคำร้องงานทะเบียนเรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-sky-900 via-blue-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <FileText className="w-6 h-6 text-sky-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบคำร้องออนไลน์งานทะเบียน (Online Registrar Service)
              </h1>
              <p className="text-sm text-sky-100/90 mt-1">
                รับรองสถานภาพ • รบ./ปพ.1 • ผ่อนผันทหาร (สด.9/สด.35) • ติดตาม 4 ขั้นตอน &amp; พิมพ์ A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('submit_request')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'submit_request'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Plus className="w-4 h-4" />
              ยื่นคำร้องออนไลน์
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('track_process')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'track_process'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Clock className="w-4 h-4" />
              ติดตามสถานะ 4 ขั้นตอน ({requests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('doc_registry')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'doc_registry'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              ทะเบียนคุมเลขที่ออก ({issuedDocs.length})
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: SUBMIT REQUEST */}
      {activeTab === 'submit_request' && (
        <form
          onSubmit={handleSubmitRequest}
          className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-3xl mx-auto space-y-5"
        >
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            แบบฟอร์มยื่นคำร้องออนไลน์งานทะเบียน (เลือกประเภทคำร้อง)
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(
              [
                {
                  type: 'หนังสือรับรองสถานภาพการเป็นนักศึกษา',
                  icon: GraduationCap,
                  short: '1. รับรองสถานภาพนักศึกษา',
                },
                {
                  type: 'ใบแสดงผลการเรียน (รบ./ปพ.1) และหนังสือรับรองผลการเรียน',
                  icon: FileText,
                  short: '2. ขอ รบ./ปพ.1 & รับรองผล',
                },
                {
                  type: 'หนังสือขอผ่อนผันการตรวจเลือกทหารกองประจำการ',
                  icon: Shield,
                  short: '3. ขอผ่อนผันทหาร (สด.9/35)',
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = reqType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setReqType(opt.type)}
                  className={`p-3.5 rounded-xl border text-left transition flex items-center gap-2.5 ${
                    selected
                      ? 'border-blue-600 bg-blue-50 text-blue-900 font-bold'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0 text-blue-600" />
                  <span className="text-xs">{opt.short}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                รหัสนักศึกษา <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={stuCode}
                onChange={(e) => setStuCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อ-นามสกุล <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={stuName}
                onChange={(e) => setStuName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                เลขบัตรประชาชน 13 หลัก
              </label>
              <input
                type="text"
                maxLength={13}
                value={citizenId}
                onChange={(e) => setCitizenId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ระดับชั้น / สาขาวิชา
              </label>
              <input
                type="text"
                value={levelMajor}
                onChange={(e) => setLevelMajor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          {reqType === 'ใบแสดงผลการเรียน (รบ./ปพ.1) และหนังสือรับรองผลการเรียน' && (
            <div className="grid grid-cols-2 gap-4 bg-blue-50/50 p-4 rounded-xl border border-blue-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เกรดเฉลี่ยสะสม (GPAX)
                </label>
                <input
                  type="text"
                  value={gpax}
                  onChange={(e) => setGpax(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  จำนวนชุดที่ขอ
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={copies}
                  onChange={(e) => setCopies(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                />
              </div>
            </div>
          )}

          {reqType === 'หนังสือขอผ่อนผันการตรวจเลือกทหารกองประจำการ' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-amber-50/60 p-4 rounded-xl border border-amber-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เลขใบสำคัญ สด.9 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={sorDor9No}
                  onChange={(e) => setSorDor9No(e.target.value)}
                  placeholder="เช่น รย.1204/2567"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  เลขหมายเรียก สด.35 (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={sorDor35No}
                  onChange={(e) => setSorDor35No(e.target.value)}
                  placeholder="เช่น 35-69-xxxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ภูมิลำเนาทหาร (อำเภอ/จังหวัด) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={militaryDomicile}
                  onChange={(e) => setMilitaryDomicile(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ปี พ.ศ. ที่ขอผ่อนผัน
                </label>
                <input
                  type="text"
                  value={deferYearBe}
                  onChange={(e) => setDeferYearBe(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              วัตถุประสงค์ในการนำไปใช้
            </label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="เช่น ใช้ประกอบการสมัครงาน / ศึกษาต่อ / กยศ."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm"
          >
            ยื่นคำร้องออนไลน์เข้าสู่งานทะเบียน
          </button>
        </form>
      )}

      {/* TAB 2: 4-STEP TRACKING */}
      {activeTab === 'track_process' && (
        <div className="print:hidden space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900">
              ติดตามสถานะคำร้อง 4 ขั้นตอน ({filteredRequests.length} รายการ)
            </h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาเลขคำร้อง / ชื่อ..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
              />
            </div>
          </div>

          {filteredRequests.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-blue-100 text-blue-800">
                      {req.requestNo}
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {req.type}
                    </span>
                    {req.docRegNo && (
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        เลขที่ออก: {req.docRegNo}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 mt-1.5">
                    {req.studentName} ({req.studentCode}) • {req.levelMajor}
                  </h3>
                  <p className="text-xs text-slate-600">วัตถุประสงค์: {req.purpose}</p>
                  {req.sorDor9No && (
                    <p className="text-xs text-amber-800 mt-0.5">
                      สด.9: {req.sorDor9No} • สด.35: {req.sorDor35No || '-'} • ภูมิลำเนาทหาร:{' '}
                      {req.militaryDomicile}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {req.step < 4 && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceStep(req.id)}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <ArrowRight className="w-3.5 h-3.5" /> ดำเนินการขั้นถัดไป
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPrintReq(req)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" /> พิมพ์หนังสือรับรอง A4
                  </button>
                </div>
              </div>

              {/* 4 Steps Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
                {([1, 2, 3, 4] as StepNumber[]).map((st) => {
                  const done = req.step >= st;
                  return (
                    <div
                      key={st}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                        done
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-50 text-slate-400 border-slate-200'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          done ? 'text-emerald-600' : 'text-slate-300'
                        }`}
                      />
                      <span>{STEP_LABELS[st]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: DOCUMENT CONTROL REGISTRY */}
      {activeTab === 'doc_registry' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h2 className="font-bold text-slate-900">
            ทะเบียนคุมเลขที่ออกหนังสือรับรองงานทะเบียน ({issuedDocs.length} ฉบับ)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">เลขทะเบียนคุม</th>
                  <th className="py-2.5 px-3">วันที่ออก</th>
                  <th className="py-2.5 px-3">นักศึกษา</th>
                  <th className="py-2.5 px-3">ประเภทเอกสาร</th>
                  <th className="py-2.5 px-3 text-right">พิมพ์</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issuedDocs.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 px-3 font-bold text-emerald-700 text-xs">{d.docRegNo}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{d.createdAt}</td>
                    <td className="py-2.5 px-3 text-xs">
                      <div className="font-semibold text-slate-900">{d.studentName}</div>
                      <div className="text-slate-500">{d.studentCode}</div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700">{d.type}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setPrintReq(d)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                      >
                        <Printer className="w-3.5 h-3.5" /> A4
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRINT A4 CERTIFICATE MODAL (3 TYPES) */}
      {printReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">{printReq.type} (ขนาด A4)</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintReq(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-10 space-y-6 text-slate-900 text-sm leading-relaxed border border-slate-300 print:border-0">
              <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-16 h-16 object-contain"
                />
                <div className="text-center flex-1">
                  <h2 className="text-lg font-bold">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                  </h2>
                  <p className="text-xs text-slate-600">
                    สังกัดองค์การบริหารส่วนจังหวัดระยอง | งานทะเบียนและวัดผล
                  </p>
                </div>
                <div className="text-right text-xs">
                  <div>เลขที่ออก: {printReq.docRegNo || 'ฉบับร่าง (รอออกเลข)'}</div>
                  <div>วันที่: {printReq.createdAt}</div>
                </div>
              </div>

              <h3 className="text-center text-lg font-bold underline underline-offset-4">
                {printReq.type}
              </h3>

              <p className="indent-10">
                หนังสือฉบับนี้ให้ไว้เพื่อรับรองว่า{' '}
                <span className="font-bold">{printReq.studentName}</span> รหัสนักศึกษา{' '}
                <span className="font-bold">{printReq.studentCode}</span> เลขประจำตัวประชาชน{' '}
                {printReq.citizenId} เป็นนักเรียน/นักศึกษาของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                ระดับชั้น/สาขาวิชา <span className="font-bold">{printReq.levelMajor}</span> ประจำปีการศึกษา{' '}
                {printReq.academicYear} จริง
              </p>

              {printReq.type === 'ใบแสดงผลการเรียน (รบ./ปพ.1) และหนังสือรับรองผลการเรียน' && (
                <div className="bg-slate-50 border border-slate-300 p-4 rounded text-xs space-y-1">
                  <div className="font-bold">ข้อมูลผลการเรียนที่รับรอง:</div>
                  <div>• คะแนนเฉลี่ยสะสม (GPAX): {printReq.gpax || '3.25'}</div>
                  <div>• จำนวนเอกสารประกอบ (รบ./ปพ.1): {printReq.copies || 1} ชุด</div>
                </div>
              )}

              {printReq.type === 'หนังสือขอผ่อนผันการตรวจเลือกทหารกองประจำการ' && (
                <div className="bg-slate-50 border border-slate-300 p-4 rounded text-xs space-y-1">
                  <div className="font-bold">ข้อมูลการขอผ่อนผันการตรวจเลือกทหารกองประจำการ:</div>
                  <div>• ใบสำคัญทหารกองเกิน (สด.9) เลขที่: {printReq.sorDor9No}</div>
                  <div>• หมายเรียกเข้ารับราชการทหาร (สด.35) เลขที่: {printReq.sorDor35No || '-'}</div>
                  <div>• ภูมิลำเนาทหาร: {printReq.militaryDomicile}</div>
                  <div>• ปี พ.ศ. ที่ขอผ่อนผัน: {printReq.deferYearBe || '2569'}</div>
                </div>
              )}

              <p className="indent-10">
                ทั้งนี้ เพื่อนำไปใช้ในการ{printReq.purpose} ให้ไว้ ณ วันที่ {printReq.createdAt}
              </p>

              <div className="grid grid-cols-2 gap-8 pt-12 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(หัวหน้างานทะเบียนและวัดผล)</div>
                  <div className="text-slate-600">ผู้ตรวจสอบ</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                  <div className="text-slate-600">ผู้มีอำนาจลงนาม</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
