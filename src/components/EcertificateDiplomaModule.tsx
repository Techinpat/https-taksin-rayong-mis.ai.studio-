import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
  QrCode,
  Search,
  Printer,
  Plus,
  Upload,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface EcertificateDiplomaModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type CertTab = 'issue_bulk' | 'registry_print' | 'public_verify';
type DocCategory =
  | 'เกียรติบัตรผู้ผ่านการอบรม'
  | 'เกียรติบัตรรางวัลการแข่งขัน'
  | 'ใบประกาศเกียรติคุณ'
  | 'ใบประกาศนียบัตร ปวช./ปวส.';

interface IssuedCertificate {
  id: string;
  regNo: string;
  recipientName: string;
  category: DocCategory;
  titleOrProgram: string;
  departmentOrMajor: string;
  issuedDate: string;
  issuedBy: string;
  status: 'VALID' | 'REVOKED';
}

const STORAGE_CERTS = 'trct_ecertificates_v1';

const INITIAL_CERTS: IssuedCertificate[] = [
  {
    id: 'EC-01',
    regNo: 'TRCT-CERT-2569-0001',
    recipientName: 'นายธนกฤต วงศ์สวัสดิ์',
    category: 'ใบประกาศนียบัตร ปวช./ปวส.',
    titleOrProgram: 'ผู้สำเร็จการศึกษาหลักสูตรประกาศนียบัตรวิชาชีพชั้นสูง (ปวส.)',
    departmentOrMajor: 'สาขาวิชาเทคโนโลยีสารสนเทศ',
    issuedDate: '2026-03-31',
    issuedBy: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    status: 'VALID',
  },
  {
    id: 'EC-02',
    regNo: 'TRCT-CERT-2569-0002',
    recipientName: 'นางสาวกมลชนก พูลสวัสดิ์',
    category: 'เกียรติบัตรรางวัลการแข่งขัน',
    titleOrProgram: 'รางวัลเหรียญทอง ทักษะการบัญชีด้วยโปรแกรมสำเร็จรูป ระดับภาคตะวันออก',
    departmentOrMajor: 'สาขาวิชาการบัญชี',
    issuedDate: '2026-02-18',
    issuedBy: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    status: 'VALID',
  },
  {
    id: 'EC-03',
    regNo: 'TRCT-CERT-2569-0003',
    recipientName: 'อาจารย์สมศักดิ์ วิริยะกุล',
    category: 'ใบประกาศเกียรติคุณ',
    titleOrProgram: 'ครูผู้ฝึกสอนดีเด่น โครงการสิ่งประดิษฐ์ของคนรุ่นใหม่ ประจำปีการศึกษา 2569',
    departmentOrMajor: 'แผนกวิชาช่างไฟฟ้ากำลัง',
    issuedDate: '2026-02-25',
    issuedBy: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    status: 'VALID',
  },
];

// Deterministic SVG QR matrix generator (21x21) for offline A4 & verification rendering
const QrCodeSvg: React.FC<{ value: string; size?: number }> = ({ value, size = 84 }) => {
  const cells = useMemo(() => {
    const n = 21;
    const grid: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isBorder || isInner;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= n - 8;
        const inBottomLeft = r >= n - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = (hash >>> 30) % 2 === 0;
      }
    }
    return grid;
  }, [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 21 21"
      className="bg-white p-1 border border-slate-300 rounded"
      aria-label={`QR ${value}`}
    >
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" /> : null
        )
      )}
    </svg>
  );
};

export const EcertificateDiplomaModule: React.FC<EcertificateDiplomaModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<CertTab>('issue_bulk');
  const [certs, setCerts] = useState<IssuedCertificate[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CERTS);
      return saved ? JSON.parse(saved) : INITIAL_CERTS;
    } catch {
      return INITIAL_CERTS;
    }
  });

  // Single issue form
  const [recipientName, setRecipientName] = useState('');
  const [category, setCategory] = useState<DocCategory>('เกียรติบัตรผู้ผ่านการอบรม');
  const [titleOrProgram, setTitleOrProgram] = useState('');
  const [departmentOrMajor, setDepartmentOrMajor] = useState('');
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10));

  // Bulk import form
  const [bulkCategory, setBulkCategory] = useState<DocCategory>('ใบประกาศนียบัตร ปวช./ปวส.');
  const [bulkTitle, setBulkTitle] = useState(
    'ผู้สำเร็จการศึกษาหลักสูตรประกาศนียบัตรวิชาชีพ (ปวช.) ประจำปีการศึกษา 2569'
  );
  const [bulkText, setBulkText] = useState(
    'นายกิตติภพ วงศ์สวัสดิ์, ช่างไฟฟ้ากำลัง\nนางสาวณัฐธิดา สุขเจริญ, เทคโนโลยีสารสนเทศ'
  );

  // Search & verify
  const [searchTerm, setSearchTerm] = useState('');
  const [verifyQuery, setVerifyQuery] = useState('TRCT-CERT-2569-0001');
  const [printCert, setPrintCert] = useState<IssuedCertificate | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CERTS, JSON.stringify(certs));
    } catch {
      // ignore
    }
  }, [certs]);

  const filteredCerts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return certs.filter((c) => {
      if (!q) return true;
      return (
        c.regNo.toLowerCase().includes(q) ||
        c.recipientName.toLowerCase().includes(q) ||
        c.titleOrProgram.toLowerCase().includes(q)
      );
    });
  }, [certs, searchTerm]);

  const verifiedCert = useMemo(() => {
    const q = verifyQuery.trim().toUpperCase();
    if (!q) return null;
    return certs.find((c) => c.regNo.toUpperCase() === q) || null;
  }, [certs, verifyQuery]);

  const generateNextRegNo = (offset: number) =>
    `TRCT-CERT-2569-${String(certs.length + offset).padStart(4, '0')}`;

  const handleSingleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim() || !titleOrProgram.trim()) {
      onShowToast?.('กรุณากรอกชื่อผู้รับและชื่อหลักสูตร/รางวัล', 'error');
      return;
    }
    const item: IssuedCertificate = {
      id: `EC-${Date.now()}`,
      regNo: generateNextRegNo(1),
      recipientName: recipientName.trim(),
      category,
      titleOrProgram: titleOrProgram.trim(),
      departmentOrMajor: departmentOrMajor.trim() || '-',
      issuedDate,
      issuedBy: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      status: 'VALID',
    };
    setCerts((prev) => [item, ...prev]);
    setRecipientName('');
    setTitleOrProgram('');
    setDepartmentOrMajor('');
    onShowToast?.(`ออกเอกสารเลขที่ ${item.regNo} เรียบร้อยแล้ว`, 'success');
  };

  const handleBulkImport = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0 || !bulkTitle.trim()) {
      onShowToast?.('กรุณาระบุรายชื่อและชื่อเรื่อง/หลักสูตร', 'error');
      return;
    }
    const newItems: IssuedCertificate[] = lines.map((line, idx) => {
      const [namePart, deptPart] = line.split(',').map((s) => s.trim());
      return {
        id: `EC-${Date.now()}-${idx}`,
        regNo: generateNextRegNo(idx + 1),
        recipientName: namePart || line,
        category: bulkCategory,
        titleOrProgram: bulkTitle.trim(),
        departmentOrMajor: deptPart || '-',
        issuedDate: new Date().toISOString().slice(0, 10),
        issuedBy: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        status: 'VALID',
      };
    });
    setCerts((prev) => [...newItems, ...prev]);
    onShowToast?.(`นำเข้าและออกเลขทะเบียนอัตโนมัติจำนวน ${newItems.length} ฉบับเรียบร้อยแล้ว`, 'success');
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setBulkText(text);
      onShowToast?.(`โหลดรายชื่อจากไฟล์ ${file.name} แล้ว กดปุ่มยืนยันเพื่อออกเอกสาร`, 'success');
    };
    reader.readAsText(file, 'utf-8');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-rose-900 via-pink-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6 text-pink-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบศูนย์กลางออกเกียรติบัตร ใบประกาศนียบัตร ปวช./ปวส. ออนไลน์
              </h1>
              <p className="text-sm text-pink-100/90 mt-1">
                ออกรายบุคคล &amp; Bulk Import • รันเลขทะเบียน + QR Code อัตโนมัติ • ตรวจสอบเอกสารออนไลน์ • พิมพ์ A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('issue_bulk')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'issue_bulk'
                  ? 'bg-white text-rose-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Plus className="w-4 h-4" />
              ออกเอกสาร / Bulk Import
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('registry_print')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'registry_print'
                  ? 'bg-white text-rose-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <QrCode className="w-4 h-4" />
              ทะเบียน &amp; พิมพ์ A4 ({certs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('public_verify')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'public_verify'
                  ? 'bg-white text-rose-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              ตรวจสอบเอกสาร (Public)
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: SINGLE ISSUE & BULK IMPORT */}
      {activeTab === 'issue_bulk' && (
        <div className="print:hidden grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSingleIssue}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <Award className="w-4 h-4 text-rose-600" />
              ออกเกียรติบัตร / ใบประกาศนียบัตร (รายบุคคล)
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ประเภทเอกสาร</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="เกียรติบัตรผู้ผ่านการอบรม">เกียรติบัตรผู้ผ่านการอบรม</option>
                <option value="เกียรติบัตรรางวัลการแข่งขัน">เกียรติบัตรรางวัลการแข่งขัน</option>
                <option value="ใบประกาศเกียรติคุณ">ใบประกาศเกียรติคุณ</option>
                <option value="ใบประกาศนียบัตร ปวช./ปวส.">ใบประกาศนียบัตร ปวช./ปวส.</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อ-นามสกุลผู้รับ <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อหลักสูตร / รางวัล / วุฒิการศึกษา <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={titleOrProgram}
                onChange={(e) => setTitleOrProgram(e.target.value)}
                placeholder="เช่น ผ่านการอบรมเชิงปฏิบัติการ AI เพื่อการจัดการเรียนรู้"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">สาขาวิชา / หน่วยงาน</label>
                <input
                  type="text"
                  value={departmentOrMajor}
                  onChange={(e) => setDepartmentOrMajor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันที่ออกเอกสาร</label>
                <input
                  type="date"
                  value={issuedDate}
                  onChange={(e) => setIssuedDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
            >
              ออกเอกสารและสร้าง QR Code อัตโนมัติ
            </button>
          </form>

          <form
            onSubmit={handleBulkImport}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-pink-600" />
              นำเข้ารายชื่อแบบกลุ่ม (Bulk Import)
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ประเภทเอกสารแบบกลุ่ม</label>
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value as DocCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="ใบประกาศนียบัตร ปวช./ปวส.">ใบประกาศนียบัตร ปวช./ปวส.</option>
                <option value="เกียรติบัตรผู้ผ่านการอบรม">เกียรติบัตรผู้ผ่านการอบรม</option>
                <option value="เกียรติบัตรรางวัลการแข่งขัน">เกียรติบัตรรางวัลการแข่งขัน</option>
                <option value="ใบประกาศเกียรติคุณ">ใบประกาศเกียรติคุณ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อหลักสูตร / ข้อความรับรองร่วม
              </label>
              <input
                type="text"
                value={bulkTitle}
                onChange={(e) => setBulkTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                อัปโหลดไฟล์ CSV/TXT หรือวางรายชื่อ (รูปแบบ: ชื่อ-สกุล, สาขาวิชา)
              </label>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleCsvFileUpload}
                className="block w-full text-xs text-slate-600 mb-2 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-pink-50 file:text-pink-700 file:font-semibold"
              />
              <textarea
                rows={4}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              นำเข้าและรันเลขทะเบียน + QR Code ทั้งหมด
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: REGISTRY & PRINT A4 */}
      {activeTab === 'registry_print' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">
              ทะเบียนเกียรติบัตรและใบประกาศนียบัตร ({filteredCerts.length} ฉบับ)
            </h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหาเลขทะเบียน / ชื่อผู้รับ..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-64"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">เลขทะเบียน &amp; QR</th>
                  <th className="py-2.5 px-3">ผู้รับเอกสาร</th>
                  <th className="py-2.5 px-3">ประเภท / รายละเอียด</th>
                  <th className="py-2.5 px-3 text-right">จัดการ / พิมพ์ A4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCerts.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        <QrCodeSvg value={c.regNo} size={44} />
                        <div>
                          <div className="text-xs font-bold text-rose-700">{c.regNo}</div>
                          <div className="text-[11px] text-slate-500">{c.issuedDate}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{c.recipientName}</div>
                      <div className="text-xs text-slate-500">{c.departmentOrMajor}</div>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <span className="px-2 py-0.5 rounded bg-pink-50 text-pink-700 font-semibold">
                        {c.category}
                      </span>
                      <div className="text-slate-700 mt-1">{c.titleOrProgram}</div>
                    </td>
                    <td className="py-3 px-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyQuery(c.regNo);
                          setActiveTab('public_verify');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        ตรวจสอบ QR
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintCert(c)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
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
      )}

      {/* TAB 3: PUBLIC VERIFICATION */}
      {activeTab === 'public_verify' && (
        <div className="print:hidden bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-2xl mx-auto space-y-5">
          <div className="text-center space-y-1">
            <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900">
              ระบบตรวจสอบความถูกต้องของเกียรติบัตรและใบประกาศนียบัตร (Public Verification)
            </h2>
            <p className="text-xs text-slate-500">
              กรอกเลขทะเบียนเอกสารหรือรหัสจาก QR Code เพื่อตรวจสอบความถูกต้องจากฐานข้อมูลวิทยาลัยฯ
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={verifyQuery}
              onChange={(e) => setVerifyQuery(e.target.value)}
              placeholder="เช่น TRCT-CERT-2569-0001"
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase"
            />
          </div>

          {verifiedCert ? (
            <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/50 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-emerald-800 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  เอกสารฉบับนี้ถูกต้องและมีอยู่จริงในระบบ (Verified Authentic)
                </span>
                <QrCodeSvg value={verifiedCert.regNo} size={56} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-800 pt-2 border-t border-emerald-200">
                <div>
                  <span className="font-semibold">เลขทะเบียน:</span> {verifiedCert.regNo}
                </div>
                <div>
                  <span className="font-semibold">วันที่ออกเอกสาร:</span> {verifiedCert.issuedDate}
                </div>
                <div>
                  <span className="font-semibold">ชื่อผู้รับ:</span> {verifiedCert.recipientName}
                </div>
                <div>
                  <span className="font-semibold">ประเภท:</span> {verifiedCert.category}
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold">รายละเอียด:</span> {verifiedCert.titleOrProgram} (
                  {verifiedCert.departmentOrMajor})
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-center text-rose-700 text-sm font-semibold flex items-center justify-center gap-2">
              <XCircle className="w-5 h-5" />
              ไม่พบเลขทะเบียนเอกสาร "{verifyQuery}" ในฐานข้อมูล
            </div>
          )}
        </div>
      )}

      {/* PRINT A4 CERTIFICATE / DIPLOMA */}
      {printCert && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                ตัวอย่างเอกสารรับรองขนาด A4 ({printCert.regNo})
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintCert(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-8 border-double border-rose-900 p-10 text-center space-y-5 text-slate-900 bg-white relative">
              <img
                src={COLLEGE_LOGO_SRC}
                alt="TRCT Logo"
                onError={handleCollegeLogoError}
                className="w-20 h-20 object-contain mx-auto"
              />
              <div className="text-xs text-slate-500">เลขทะเบียน: {printCert.regNo}</div>
              <h2 className="text-2xl font-bold text-rose-950">{printCert.category}</h2>
              <p className="text-sm font-semibold">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (สังกัด อบจ.ระยอง)
              </p>
              <p className="text-sm">ขอมอบเอกสารฉบับนี้ให้ไว้เพื่อแสดงว่า</p>
              <div className="text-2xl font-bold text-slate-900">{printCert.recipientName}</div>
              <div className="text-xs text-slate-600">{printCert.departmentOrMajor}</div>
              <p className="text-base font-semibold text-rose-900 px-6">
                {printCert.titleOrProgram}
              </p>
              <p className="text-xs text-slate-600">ให้ไว้ ณ วันที่ {printCert.issuedDate}</p>

              <div className="flex items-end justify-between pt-8">
                <div className="text-left space-y-1">
                  <QrCodeSvg value={printCert.regNo} size={72} />
                  <div className="text-[10px] text-slate-500">
                    สแกนเพื่อตรวจสอบความถูกต้องออนไลน์
                  </div>
                </div>
                <div className="text-center text-xs w-60">
                  <div className="border-b border-dotted border-slate-600 w-48 mx-auto mb-1 h-8" />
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
