import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageSquareWarning,
  ShieldCheck,
  Search,
  ClipboardList,
  BarChart3,
  Printer,
  Download,
  Lock,
  UserCheck,
  Upload,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface ComplaintGrievanceModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type ComplaintTab = 'submit_form' | 'public_tracking' | 'case_management' | 'ita_analytics';
type ComplaintCategory =
  | 'การเรียนการสอน/บุคลากร'
  | 'อาคารสถานที่/สิ่งอำนวยความสะดวก'
  | 'การทุจริตและประพฤติมิชอบ'
  | 'ความปลอดภัย/สวัสดิการ'
  | 'ข้อเสนอแนะทั่วไป';
type TicketStep = 1 | 2 | 3 | 4;

interface ComplaintTicket {
  id: string;
  ticketId: string;
  isAnonymous: boolean;
  reporterName: string;
  reporterContact: string;
  category: ComplaintCategory;
  subject: string;
  detail: string;
  evidenceFile: string;
  assignedDept: string;
  step: TicketStep;
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_COMPLAINTS = 'trct_ita_complaints_v1';

const STEP_LABELS: Record<TicketStep, string> = {
  1: '1. รับเรื่องแล้ว',
  2: '2. อยู่ระหว่างตรวจสอบ',
  3: '3. ดำเนินการแก้ไข',
  4: '4. ยุติเรื่อง/เสร็จสิ้น',
};

const CATEGORIES_LIST: ComplaintCategory[] = [
  'การเรียนการสอน/บุคลากร',
  'อาคารสถานที่/สิ่งอำนวยความสะดวก',
  'การทุจริตและประพฤติมิชอบ',
  'ความปลอดภัย/สวัสดิการ',
  'ข้อเสนอแนะทั่วไป',
];

const DEPARTMENTS_LIST = [
  'ศูนย์ธรรมาภิบาล / ผู้อำนวยการ',
  'กลุ่มงานบริหารทรัพยากร',
  'กลุ่มงานวิชาการ',
  'กลุ่มงานพัฒนานักเรียน นักศึกษา',
  'กลุ่มงานแผนงานและงบประมาณ',
];

const INITIAL_TICKETS: ComplaintTicket[] = [
  {
    id: 'CMP-01',
    ticketId: 'ITA-69-0001',
    isAnonymous: false,
    reporterName: 'นางสาวณัฐธิดา สุขเจริญ',
    reporterContact: '082-774-1092',
    category: 'อาคารสถานที่/สิ่งอำนวยความสะดวก',
    subject: 'เครื่องปรับอากาศห้องปฏิบัติการไอที LAB-2 ไม่เย็นและมีน้ำหยด',
    detail: 'แอร์ตัวที่ 2 ด้านหลังห้องมีน้ำหยดลงใกล้ปลั๊กไฟ เกรงว่าจะเกิดอันตรายต่อนักศึกษา',
    evidenceFile: 'photo_ac_lab2.jpg',
    assignedDept: 'กลุ่มงานบริหารทรัพยากร',
    step: 4,
    resolutionNote: 'ช่างซ่อมบำรุงเข้าล้างแอร์และเปลี่ยนท่อระบายน้ำทิ้งเรียบร้อยแล้ว ใช้งานได้ปกติ',
    createdAt: '2026-02-10',
    updatedAt: '2026-02-12',
  },
  {
    id: 'CMP-02',
    ticketId: 'ITA-69-0002',
    isAnonymous: true,
    reporterName: 'ผู้แจ้งเบาะแสไม่ระบุตัวตน (Anonymous)',
    reporterContact: 'ไม่ระบุ',
    category: 'การทุจริตและประพฤติมิชอบ',
    subject: 'แจ้งเบาะแสการเรียกเก็บค่าเอกสารเพิ่มเติมโดยไม่มีใบเสร็จรับเงิน',
    detail: 'ขอให้ตรวจสอบการเก็บค่าเอกสารประกอบการเรียนในบางรายวิชาที่ไม่มีใบเสร็จทางการเงิน',
    evidenceFile: 'evidence_slip_blur.png',
    assignedDept: 'ศูนย์ธรรมาภิบาล / ผู้อำนวยการ',
    step: 2,
    resolutionNote: 'คณะกรรมการธรรมาภิบาลอยู่ระหว่างตรวจสอบข้อเท็จจริงและเรียกเอกสารชี้แจง',
    createdAt: '2026-02-19',
    updatedAt: '2026-02-20',
  },
  {
    id: 'CMP-03',
    ticketId: 'ITA-69-0003',
    isAnonymous: false,
    reporterName: 'นายกิตติภพ วงศ์สวัสดิ์',
    reporterContact: '089-412-8891',
    category: 'ความปลอดภัย/สวัสดิการ',
    subject: 'ขอเพิ่มไฟส่องสว่างบริเวณลานจอดรถจักรยานยนต์ช่วงเย็น',
    detail: 'ช่วงเวลา 17:30 น. หลังเลิกเรียน ลานจอดรถด้านข้างอาคาร 4 ค่อนข้างมืด',
    evidenceFile: '',
    assignedDept: 'กลุ่มงานบริหารทรัพยากร',
    step: 3,
    resolutionNote: 'เบิกหลอดไฟ LED สปอร์ตไลท์แล้ว อยู่ระหว่างติดตั้งเพิ่มเติม 2 จุด',
    createdAt: '2026-02-22',
    updatedAt: '2026-02-24',
  },
];

export const ComplaintGrievanceModule: React.FC<ComplaintGrievanceModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<ComplaintTab>('submit_form');
  const [tickets, setTickets] = useState<ComplaintTicket[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_COMPLAINTS);
      return saved ? JSON.parse(saved) : INITIAL_TICKETS;
    } catch {
      return INITIAL_TICKETS;
    }
  });

  // Submit form state
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('อาคารสถานที่/สิ่งอำนวยความสะดวก');
  const [subject, setSubject] = useState('');
  const [detail, setDetail] = useState('');
  const [evidenceFile, setEvidenceFile] = useState('');

  // Public tracking state
  const [trackQuery, setTrackQuery] = useState('ITA-69-0001');

  // Case management modal state
  const [editTicket, setEditTicket] = useState<ComplaintTicket | null>(null);
  const [editDept, setEditDept] = useState('');
  const [editStep, setEditStep] = useState<TicketStep>(1);
  const [editResolution, setEditResolution] = useState('');

  // Print A4 ITA report modal
  const [showPrintItaReport, setShowPrintItaReport] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COMPLAINTS, JSON.stringify(tickets));
    } catch {
      // ignore
    }
  }, [tickets]);

  const trackedTicket = useMemo(() => {
    const q = trackQuery.trim().toUpperCase();
    if (!q) return null;
    return tickets.find((t) => t.ticketId.toUpperCase() === q) || null;
  }, [tickets, trackQuery]);

  const itaStats = useMemo(() => {
    const total = tickets.length;
    const resolved = tickets.filter((t) => t.step === 4).length;
    const rate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    const byCat: Record<ComplaintCategory, number> = {
      'การเรียนการสอน/บุคลากร': 0,
      'อาคารสถานที่/สิ่งอำนวยความสะดวก': 0,
      'การทุจริตและประพฤติมิชอบ': 0,
      'ความปลอดภัย/สวัสดิการ': 0,
      'ข้อเสนอแนะทั่วไป': 0,
    };
    tickets.forEach((t) => {
      byCat[t.category] = (byCat[t.category] || 0) + 1;
    });
    return { total, resolved, pending: total - resolved, rate, byCat };
  }, [tickets]);

  const handleSubmitComplaint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !detail.trim()) {
      onShowToast?.('กรุณากรอกหัวข้อเรื่องและรายละเอียดการแจ้งเรื่อง', 'error');
      return;
    }
    if (!isAnonymous && !reporterName.trim()) {
      onShowToast?.('กรุณาระบุชื่อผู้แจ้ง หรือเลือกแจ้งแบบไม่ระบุตัวตน (Anonymous)', 'error');
      return;
    }
    const nextTicketId = `ITA-69-${String(tickets.length + 1).padStart(4, '0')}`;
    const today = new Date().toISOString().slice(0, 10);
    const newItem: ComplaintTicket = {
      id: `CMP-${Date.now()}`,
      ticketId: nextTicketId,
      isAnonymous,
      reporterName: isAnonymous ? 'ผู้แจ้งเบาะแสไม่ระบุตัวตน (Anonymous)' : reporterName.trim(),
      reporterContact: isAnonymous ? 'ไม่ระบุ (คุ้มครองผู้แจ้งเบาะแส)' : reporterContact.trim() || '-',
      category,
      subject: subject.trim(),
      detail: detail.trim(),
      evidenceFile,
      assignedDept:
        category === 'การทุจริตและประพฤติมิชอบ'
          ? 'ศูนย์ธรรมาภิบาล / ผู้อำนวยการ'
          : 'กลุ่มงานบริหารทรัพยากร',
      step: 1,
      resolutionNote: 'ระบบได้รับเรื่องของท่านแล้ว อยู่ระหว่างคัดกรองส่งต่อกลุ่มงานที่รับผิดชอบ',
      createdAt: today,
      updatedAt: today,
    };
    setTickets((prev) => [newItem, ...prev]);
    setReporterName('');
    setReporterContact('');
    setSubject('');
    setDetail('');
    setEvidenceFile('');
    setTrackQuery(nextTicketId);
    onShowToast?.(`ส่งเรื่องร้องเรียนสำเร็จ รหัสติดตาม: ${nextTicketId}`, 'success');
    setActiveTab('public_tracking');
  };

  const openManageModal = (t: ComplaintTicket) => {
    setEditTicket(t);
    setEditDept(t.assignedDept);
    setEditStep(t.step);
    setEditResolution(t.resolutionNote);
  };

  const handleSaveManage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTicket) return;
    const today = new Date().toISOString().slice(0, 10);
    setTickets((prev) =>
      prev.map((t) =>
        t.id === editTicket.id
          ? {
              ...t,
              assignedDept: editDept,
              step: editStep,
              resolutionNote: editResolution.trim() || t.resolutionNote,
              updatedAt: today,
            }
          : t
      )
    );
    setEditTicket(null);
    onShowToast?.('บันทึกการมอบหมายและอัปเดตสถานะเรื่องร้องเรียนเรียบร้อยแล้ว', 'success');
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string | number) => {
      const str = String(val ?? '');
      if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
      return str;
    };
    const headers = [
      'Ticket ID',
      'วันที่แจ้ง',
      'รูปแบบผู้แจ้ง',
      'หมวดหมู่',
      'หัวข้อเรื่อง',
      'กลุ่มงานผู้รับผิดชอบ',
      'สถานะปัจจุบัน',
      'ผลการตรวจสอบ/แก้ไข',
    ];
    const rows = tickets.map((t) => [
      t.ticketId,
      t.createdAt,
      t.isAnonymous ? 'ไม่ระบุตัวตน (Anonymous)' : t.reporterName,
      t.category,
      t.subject,
      t.assignedDept,
      STEP_LABELS[t.step],
      t.resolutionNote,
    ]);
    const csv =
      '\uFEFF' +
      [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trct-ita-complaints-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast?.('ส่งออกไฟล์ Excel (.csv) รายงาน ITA เรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <MessageSquareWarning className="w-6 h-6 text-amber-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบรับเรื่องร้องเรียน ร้องทุกข์ และแจ้งเบาะแส (Complaint &amp; ITA)
              </h1>
              <p className="text-sm text-sky-100/90 mt-1">
                คุ้มครองผู้แจ้งเบาะแส (Anonymous) • ติดตาม Ticket ID 4 ขั้นตอน • มอบหมายงาน • รายงาน ITA (A4 &amp; CSV) | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('submit_form')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'submit_form'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              1. แจ้งเรื่องร้องเรียน
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('public_tracking')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'public_tracking'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Search className="w-4 h-4" />
              2. ติดตาม Ticket ID
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('case_management')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'case_management'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              3. จัดการเรื่อง ({tickets.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ita_analytics')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'ita_analytics'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              4. สถิติ ITA &amp; A4
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 1: ONLINE COMPLAINT FORM */}
      {activeTab === 'submit_form' && (
        <form
          onSubmit={handleSubmitComplaint}
          className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-3xl mx-auto space-y-5"
        >
          <div className="border-b pb-3">
            <h2 className="font-bold text-slate-900">
              ฟอร์มแจ้งเรื่องร้องเรียน ร้องทุกข์ และแจ้งเบาะแส (มาตรฐาน ITA)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ท่านสามารถเลือกแจ้งแบบเปิดเผยตัวตน หรือไม่ระบุตัวตน (Anonymous) เพื่อความปลอดภัยของผู้แจ้งเบาะแส
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setIsAnonymous(false)}
              className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 transition ${
                !isAnonymous
                  ? 'border-blue-600 bg-blue-50 text-blue-900 font-bold'
                  : 'border-slate-200 text-slate-700'
              }`}
            >
              <UserCheck className="w-5 h-5 text-blue-600 shrink-0" />
              <div className="text-xs">
                <div>แจ้งแบบเปิดเผยตัวตน</div>
                <div className="font-normal text-slate-500">ระบุชื่อและช่องทางติดต่อกลับ</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setIsAnonymous(true)}
              className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 transition ${
                isAnonymous
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold'
                  : 'border-slate-200 text-slate-700'
              }`}
            >
              <Lock className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="text-xs">
                <div>ไม่ระบุตัวตน (Anonymous)</div>
                <div className="font-normal text-slate-500">คุ้มครองผู้แจ้งเบาะแสตามมาตรฐาน ITA</div>
              </div>
            </button>
          </div>

          {!isAnonymous && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ชื่อ-นามสกุลผู้แจ้ง <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required={!isAnonymous}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  เบอร์โทร / อีเมลติดต่อกลับ
                </label>
                <input
                  type="text"
                  value={reporterContact}
                  onChange={(e) => setReporterContact(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              หมวดหมู่เรื่องร้องเรียน (5 ด้าน)
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {CATEGORIES_LIST.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              หัวข้อเรื่องที่แจ้ง <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="สรุปประเด็นที่ต้องการร้องเรียนหรือเสนอแนะ"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              รายละเอียดข้อเท็จจริง / สถานที่ / วันเวลา <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={4}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
          </div>

          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200">
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-indigo-600" />
              แนบภาพถ่าย / ไฟล์หลักฐานประกอบ (ถ้ามี)
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setEvidenceFile(e.target.files?.[0]?.name || '')}
              className="block w-full text-xs text-slate-600"
            />
            {evidenceFile && (
              <div className="text-xs text-emerald-700 mt-1">แนบหลักฐานแล้ว: {evidenceFile}</div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
          >
            ส่งเรื่องและรับรหัสติดตาม (Ticket ID) อัตโนมัติ
          </button>
        </form>
      )}

      {/* SECTION 2: PUBLIC TICKET TRACKING */}
      {activeTab === 'public_tracking' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-3xl mx-auto space-y-5">
          <div className="text-center space-y-1">
            <h2 className="text-lg font-bold text-slate-900">
              ติดตามสถานะเรื่องร้องเรียนสำหรับผู้แจ้ง (Public Ticket Tracking)
            </h2>
            <p className="text-xs text-slate-500">
              กรอกรหัสติดตามเรื่อง (Ticket ID เช่น ITA-69-0001) เพื่อตรวจสอบความคืบหน้า 4 ขั้นตอน
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value)}
              placeholder="กรอก Ticket ID เช่น ITA-69-0001"
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase"
            />
          </div>

          {trackedTicket ? (
            <div className="border border-slate-200 rounded-2xl p-5 space-y-4 bg-slate-50/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded bg-indigo-100 text-indigo-800">
                  {trackedTicket.ticketId}
                </span>
                <span className="text-xs text-slate-500">
                  วันที่แจ้ง: {trackedTicket.createdAt} • อัปเดตล่าสุด: {trackedTicket.updatedAt}
                </span>
              </div>
              <div>
                <div className="text-xs text-slate-500">{trackedTicket.category}</div>
                <h3 className="font-bold text-slate-900 text-base">{trackedTicket.subject}</h3>
                <p className="text-xs text-slate-700 mt-1">{trackedTicket.detail}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([1, 2, 3, 4] as TicketStep[]).map((st) => {
                  const done = trackedTicket.step >= st;
                  return (
                    <div
                      key={st}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                        done
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-white text-slate-400 border-slate-200'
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

              <div className="bg-white rounded-xl p-4 border border-slate-200 text-xs space-y-1">
                <div className="font-bold text-slate-800">
                  คำชี้แจงผลการดำเนินการ ({trackedTicket.assignedDept}):
                </div>
                <div className="text-slate-700">{trackedTicket.resolutionNote}</div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-sm text-rose-600 font-semibold bg-rose-50 rounded-xl border border-rose-200">
              ไม่พบรหัสติดตามเรื่อง "{trackQuery}"
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: CASE MANAGEMENT & RESOLUTION */}
      {activeTab === 'case_management' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h2 className="font-bold text-slate-900">
            บริหารจัดการและมอบหมายงานเรื่องร้องเรียน ({tickets.length} เรื่อง)
          </h2>
          <div className="space-y-3">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                      {t.ticketId}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {t.category}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded ${
                        t.step === 4
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {STEP_LABELS[t.step]}
                    </span>
                  </div>
                  <div className="font-bold text-slate-900 text-sm">{t.subject}</div>
                  <div className="text-xs text-slate-600">
                    ผู้แจ้ง: {t.reporterName} • มอบหมาย: <span className="font-semibold">{t.assignedDept}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openManageModal(t)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
                >
                  มอบหมาย / อัปเดตผล
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: ITA ANALYTICS & PRINT A4 */}
      {activeTab === 'ita_analytics' && (
        <div className="print:hidden space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">เรื่องร้องเรียนทั้งหมด</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{itaStats.total} เรื่อง</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">ดำเนินการยุติเรื่องแล้ว</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                {itaStats.resolved} เรื่อง ({itaStats.rate}%)
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">อยู่ระหว่างดำเนินการ</div>
              <div className="text-2xl font-bold text-amber-600 mt-1">{itaStats.pending} เรื่อง</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col gap-2 justify-center">
              <button
                type="button"
                onClick={() => setShowPrintItaReport(true)}
                className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> รายงาน ITA (A4)
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> ส่งออก Excel (.csv)
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-slate-900">สถิติเรื่องร้องเรียนแยกตามหมวดหมู่ (5 ด้าน)</h3>
            <div className="space-y-3">
              {CATEGORIES_LIST.map((cat) => {
                const count = itaStats.byCat[cat] || 0;
                const pct = Math.round((count / Math.max(1, itaStats.total)) * 100);
                return (
                  <div key={cat}>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>{cat}</span>
                      <span>
                        {count} เรื่อง ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CASE MANAGEMENT MODAL */}
      {editTicket && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveManage}
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900">
                  จัดการเรื่องร้องเรียน {editTicket.ticketId}
                </h3>
                <p className="text-xs text-slate-500">{editTicket.subject}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditTicket(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                มอบหมายกลุ่มงานผู้รับผิดชอบ
              </label>
              <select
                value={editDept}
                onChange={(e) => setEditDept(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {DEPARTMENTS_LIST.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ขั้นตอนการดำเนินการ
              </label>
              <select
                value={editStep}
                onChange={(e) => setEditStep(Number(e.target.value) as TicketStep)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {([1, 2, 3, 4] as TicketStep[]).map((st) => (
                  <option key={st} value={st}>
                    {STEP_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                บันทึกผลการตรวจสอบและคำชี้แจงการแก้ไข
              </label>
              <textarea
                rows={3}
                value={editResolution}
                onChange={(e) => setEditResolution(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditTicket(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
              >
                บันทึกผลการดำเนินการ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRINT A4 ITA SUMMARY REPORT */}
      {showPrintItaReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                รายงานสรุปผลการดำเนินงานจัดการเรื่องร้องเรียน ร้องทุกข์ (ITA / A4)
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintItaReport(false)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-slate-900 text-sm border border-slate-300 print:border-0">
              <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-16 h-16 object-contain"
                />
                <div>
                  <h2 className="text-lg font-bold">
                    รายงานสรุปผลการดำเนินงานจัดการเรื่องร้องเรียน ร้องทุกข์ (ประกอบการประเมิน ITA)
                  </h2>
                  <p className="text-xs text-slate-600">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง | ทั้งหมด {itaStats.total} เรื่อง (แก้ไขสำเร็จ {itaStats.rate}%)
                  </p>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2">Ticket ID</th>
                    <th className="border border-slate-800 p-2 text-left">หมวดหมู่ / หัวข้อเรื่อง</th>
                    <th className="border border-slate-800 p-2 text-left">หน่วยงานรับผิดชอบ</th>
                    <th className="border border-slate-800 p-2 text-center">สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((t) => (
                    <tr key={t.id}>
                      <td className="border border-slate-800 p-2 text-center font-bold">{t.ticketId}</td>
                      <td className="border border-slate-800 p-2">
                        <div className="font-bold">{t.category}</div>
                        <div>{t.subject}</div>
                      </td>
                      <td className="border border-slate-800 p-2">{t.assignedDept}</td>
                      <td className="border border-slate-800 p-2 text-center">{STEP_LABELS[t.step]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({currentUser.full_name})</div>
                  <div className="text-slate-600">เจ้าหน้าที่ศูนย์รับเรื่องร้องเรียนและธรรมาภิบาล</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                  <div className="text-slate-600">ผู้รับรองรายงาน ITA</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
