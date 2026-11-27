import React, { useState, useEffect, useMemo } from 'react';
import {
  Briefcase,
  FileText,
  ClipboardCheck,
  ShieldCheck,
  Printer,
  Download,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Calculator,
  X,
  Building2,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface ContractorProcurementModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type ProcTab = 'vendors' | 'contracts_penalty' | 'inspection_a4' | 'guarantee_dashboard';
type ProcurementMethod = 'เฉพาะเจาะจง' | 'e-bidding' | 'คัดเลือก';
type PenaltyRatePct = 0.1 | 0.2;

interface VendorRecord {
  id: string;
  name: string;
  taxId: string;
  workType: string;
  phone: string;
  egpRegistered: boolean;
  performanceNote: string;
  rating: number; // 1-5
}

interface ContractMilestone {
  installmentNo: number;
  title: string;
  amount: number;
  inspected: boolean;
  paid: boolean;
}

interface ProcurementContract {
  id: string;
  contractNo: string;
  projectName: string;
  vendorId: string;
  budgetAmount: number;
  method: ProcurementMethod;
  startDate: string;
  dueDate: string;
  deliveredDate: string; // empty if not yet delivered
  penaltyRatePct: PenaltyRatePct; // 0.1% or 0.2% per day
  committeeChair: string;
  committeeMembers: string;
  supervisorName: string;
  milestones: ContractMilestone[];
  guaranteeAmount: number; // 5%
  warrantyEndDate: string;
  guaranteeReturned: boolean;
  status: 'กำลังดำเนินการ' | 'ตรวจรับครบแล้ว';
}

const STORAGE_VENDORS = 'trct_proc_vendors_v1';
const STORAGE_CONTRACTS = 'trct_proc_contracts_v1';

const INITIAL_VENDORS: VendorRecord[] = [
  {
    id: 'VND-01',
    name: 'บริษัท ระยอง สมาร์ท บิลด์ จำกัด',
    taxId: '0215560004812',
    workType: 'งานก่อสร้าง / ปรับปรุงอาคารและโรงฝึกงาน',
    phone: '038-612-889',
    egpRegistered: true,
    performanceNote: 'ส่งมอบงานตรงเวลา คุณภาพงานมาตรฐาน อบจ.',
    rating: 4.8,
  },
  {
    id: 'VND-02',
    name: 'ห้างหุ้นส่วนจำกัด อีอีซี ไอที โซลูชั่น',
    taxId: '0213559001924',
    workType: 'จัดซื้อครุภัณฑ์คอมพิวเตอร์และเครือข่าย',
    phone: '081-774-5520',
    egpRegistered: true,
    performanceNote: 'บริการหลังการขายรวดเร็ว ครบตามสเปก e-GP',
    rating: 4.7,
  },
  {
    id: 'VND-03',
    name: 'นายสมหมาย การช่าง (บุคคลธรรมดา)',
    taxId: '3210100884412',
    workType: 'งานซ่อมบำรุงระบบไฟฟ้าและเครื่องปรับอากาศ',
    phone: '089-554-1122',
    egpRegistered: false,
    performanceNote: 'รับงานซ่อมบำรุงย่อยวงเงินไม่เกิน 100,000 บาท',
    rating: 4.5,
  },
];

const INITIAL_CONTRACTS: ProcurementContract[] = [
  {
    id: 'CNT-01',
    contractNo: 'จ.2569/014',
    projectName: 'จ้างปรับปรุงหลังคาและระบบระบายอากาศโรงฝึกงานช่างยนต์',
    vendorId: 'VND-01',
    budgetAmount: 485000,
    method: 'e-bidding',
    startDate: '2026-01-10',
    dueDate: '2026-02-20',
    deliveredDate: '', // overdue relative to current date if past dueDate
    penaltyRatePct: 0.1,
    committeeChair: 'นายสมศักดิ์ วิริยะกุล',
    committeeMembers: 'นายประเสริฐ ชัยมงคล, นางสาวศิริกัญญา มณีรัตน์',
    supervisorName: 'นายธีรภัทร พงษ์พิพัฒน์',
    milestones: [
      { installmentNo: 1, title: 'งวดที่ 1: รื้อถอนและติดตั้งโครงสร้าง (40%)', amount: 194000, inspected: true, paid: true },
      { installmentNo: 2, title: 'งวดที่ 2: มุงหลังคาและส่งมอบงาน (60%)', amount: 291000, inspected: false, paid: false },
    ],
    guaranteeAmount: 24250,
    warrantyEndDate: '2027-02-20',
    guaranteeReturned: false,
    status: 'กำลังดำเนินการ',
  },
  {
    id: 'CNT-02',
    contractNo: 'ซ.2569/008',
    projectName: 'จัดซื้อครุภัณฑ์เครื่องคอมพิวเตอร์ห้องปฏิบัติการ AI จำนวน 20 ชุด',
    vendorId: 'VND-02',
    budgetAmount: 460000,
    method: 'เฉพาะเจาะจง',
    startDate: '2026-01-05',
    dueDate: '2026-02-05',
    deliveredDate: '2026-02-03',
    penaltyRatePct: 0.2,
    committeeChair: 'อาจารย์กิตติพงษ์ สุวรรณ',
    committeeMembers: 'นางสาวพรทิพย์ ศรีวิไล',
    supervisorName: 'นายวรเมธ อินทรวิชัย',
    milestones: [
      { installmentNo: 1, title: 'งวดเดียว: ติดตั้งและทดสอบระบบครบ 20 ชุด (100%)', amount: 460000, inspected: true, paid: true },
    ],
    guaranteeAmount: 23000,
    warrantyEndDate: '2026-11-20', // already due for return!
    guaranteeReturned: false,
    status: 'ตรวจรับครบแล้ว',
  },
];

function calcLateAndPenalty(contract: ProcurementContract) {
  const refDate = contract.deliveredDate || new Date().toISOString().slice(0, 10);
  const dueMs = new Date(contract.dueDate).getTime();
  const refMs = new Date(refDate).getTime();
  const diffDays = Math.floor((refMs - dueMs) / (1000 * 60 * 60 * 24));
  const lateDays = contract.status === 'ตรวจรับครบแล้ว' && contract.deliveredDate
    ? Math.max(0, diffDays)
    : Math.max(0, diffDays);
  const dailyPenalty = (contract.budgetAmount * contract.penaltyRatePct) / 100;
  const totalPenalty = lateDays * dailyPenalty;
  return { lateDays, dailyPenalty, totalPenalty };
}

export const ContractorProcurementModule: React.FC<ContractorProcurementModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<ProcTab>('vendors');
  const [vendors, setVendors] = useState<VendorRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_VENDORS);
      return saved ? JSON.parse(saved) : INITIAL_VENDORS;
    } catch {
      return INITIAL_VENDORS;
    }
  });
  const [contracts, setContracts] = useState<ProcurementContract[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONTRACTS);
      return saved ? JSON.parse(saved) : INITIAL_CONTRACTS;
    } catch {
      return INITIAL_CONTRACTS;
    }
  });

  // Vendor form
  const [vName, setVName] = useState('');
  const [vTaxId, setVTaxId] = useState('');
  const [vWorkType, setVWorkType] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vEgp, setVEgp] = useState(true);
  const [vSearch, setVSearch] = useState('');

  // Contract form
  const [cNo, setCNo] = useState('');
  const [cProject, setCProject] = useState('');
  const [cVendorId, setCVendorId] = useState(INITIAL_VENDORS[0].id);
  const [cBudget, setCBudget] = useState('350000');
  const [cMethod, setCMethod] = useState<ProcurementMethod>('เฉพาะเจาะจง');
  const [cStart, setCStart] = useState('2026-03-01');
  const [cDue, setCDue] = useState('2026-04-30');
  const [cRate, setCRate] = useState<PenaltyRatePct>(0.1);
  const [cChair, setCChair] = useState('');
  const [cSupervisor, setCSupervisor] = useState('');

  const [printContract, setPrintContract] = useState<ProcurementContract | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VENDORS, JSON.stringify(vendors));
    } catch {
      // ignore
    }
  }, [vendors]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONTRACTS, JSON.stringify(contracts));
    } catch {
      // ignore
    }
  }, [contracts]);

  const vendorMap = useMemo(() => {
    const map: Record<string, VendorRecord> = {};
    vendors.forEach((v) => {
      map[v.id] = v;
    });
    return map;
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    const q = vSearch.trim().toLowerCase();
    return vendors.filter((v) => {
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.taxId.includes(q) ||
        v.workType.toLowerCase().includes(q)
      );
    });
  }, [vendors, vSearch]);

  const dashboardStats = useMemo(() => {
    const totalBudget = contracts.reduce((s, c) => s + c.budgetAmount, 0);
    const activeCount = contracts.filter((c) => c.status === 'กำลังดำเนินการ').length;
    const completedCount = contracts.filter((c) => c.status === 'ตรวจรับครบแล้ว').length;
    const today = new Date().toISOString().slice(0, 10);
    const guaranteeDueCount = contracts.filter(
      (c) => !c.guaranteeReturned && c.warrantyEndDate <= today
    ).length;
    return { totalBudget, activeCount, completedCount, guaranteeDueCount };
  }, [contracts]);

  const handleAddVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim() || !vTaxId.trim()) {
      onShowToast?.('กรุณากรอกชื่อผู้รับจ้าง/ผู้ขาย และเลขประจำตัวผู้เสียภาษี', 'error');
      return;
    }
    const item: VendorRecord = {
      id: `VND-${Date.now()}`,
      name: vName.trim(),
      taxId: vTaxId.trim(),
      workType: vWorkType.trim() || '-',
      phone: vPhone.trim() || '-',
      egpRegistered: vEgp,
      performanceNote: 'ขึ้นทะเบียนใหม่',
      rating: 5.0,
    };
    setVendors((prev) => [item, ...prev]);
    setVName('');
    setVTaxId('');
    setVWorkType('');
    setVPhone('');
    onShowToast?.(`ขึ้นทะเบียนผู้รับจ้าง "${item.name}" เรียบร้อยแล้ว`, 'success');
  };

  const handleAddContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cNo.trim() || !cProject.trim()) {
      onShowToast?.('กรุณากรอกเลขที่สัญญาและชื่อโครงการ', 'error');
      return;
    }
    const budget = Math.max(0, Number(cBudget) || 0);
    const warrantyDate = new Date(cDue);
    warrantyDate.setFullYear(warrantyDate.getFullYear() + 1);
    const item: ProcurementContract = {
      id: `CNT-${Date.now()}`,
      contractNo: cNo.trim(),
      projectName: cProject.trim(),
      vendorId: cVendorId,
      budgetAmount: budget,
      method: cMethod,
      startDate: cStart,
      dueDate: cDue,
      deliveredDate: '',
      penaltyRatePct: cRate,
      committeeChair: cChair.trim() || currentUser.full_name,
      committeeMembers: 'คณะกรรมการตรวจรับพัสดุตามคำสั่งวิทยาลัยฯ',
      supervisorName: cSupervisor.trim() || currentUser.full_name,
      milestones: [
        { installmentNo: 1, title: 'งวดเดียว: ส่งมอบงานครบถ้วน (100%)', amount: budget, inspected: false, paid: false },
      ],
      guaranteeAmount: Math.round(budget * 0.05),
      warrantyEndDate: warrantyDate.toISOString().slice(0, 10),
      guaranteeReturned: false,
      status: 'กำลังดำเนินการ',
    };
    setContracts((prev) => [item, ...prev]);
    setCNo('');
    setCProject('');
    setCChair('');
    setCSupervisor('');
    onShowToast?.(`บันทึกสัญญาเลขที่ ${item.contractNo} เรียบร้อยแล้ว`, 'success');
  };

  const handleToggleMilestone = (
    contractId: string,
    installmentNo: number,
    field: 'inspected' | 'paid'
  ) => {
    setContracts((prev) =>
      prev.map((c) => {
        if (c.id !== contractId) return c;
        const nextMilestones = c.milestones.map((m) =>
          m.installmentNo === installmentNo ? { ...m, [field]: !m[field] } : m
        );
        const allInspected = nextMilestones.every((m) => m.inspected);
        return {
          ...c,
          milestones: nextMilestones,
          status: allInspected ? 'ตรวจรับครบแล้ว' : 'กำลังดำเนินการ',
          deliveredDate: allInspected && !c.deliveredDate ? new Date().toISOString().slice(0, 10) : c.deliveredDate,
        };
      })
    );
  };

  const handleReturnGuarantee = (contractId: string) => {
    setContracts((prev) =>
      prev.map((c) => (c.id === contractId ? { ...c, guaranteeReturned: true } : c))
    );
    onShowToast?.('บันทึกการคืนหลักประกันสัญญา (5%) เรียบร้อยแล้ว', 'success');
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string | number) => {
      const str = String(val ?? '');
      if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
      return str;
    };
    const headers = [
      'เลขที่สัญญา',
      'โครงการ',
      'ผู้รับจ้าง',
      'วิธีจัดจ้าง',
      'วงเงิน(บาท)',
      'วันครบกำหนด',
      'วันล่าช้า(วัน)',
      'ค่าปรับรวม(บาท)',
      'หลักประกัน5%(บาท)',
      'ครบกำหนดคืนหลักประกัน',
      'สถานะสัญญา',
    ];
    const rows = contracts.map((c) => {
      const pen = calcLateAndPenalty(c);
      return [
        c.contractNo,
        c.projectName,
        vendorMap[c.vendorId]?.name || '-',
        c.method,
        c.budgetAmount,
        c.dueDate,
        pen.lateDays,
        pen.totalPenalty.toFixed(2),
        c.guaranteeAmount,
        c.warrantyEndDate,
        c.status,
      ];
    });
    const csv =
      '\uFEFF' +
      [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trct-procurement-contracts-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast?.('ส่งออกไฟล์ Excel (.csv) ข้อมูลสัญญาพัสดุเรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="print:hidden bg-gradient-to-r from-slate-900 via-emerald-900 to-teal-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Briefcase className="w-6 h-6 text-emerald-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการผู้รับจ้างและสัญญาพัสดุภาครัฐ (Contractor &amp; Contract Management)
              </h1>
              <p className="text-sm text-emerald-100/90 mt-1">
                ทะเบียนผู้รับจ้าง e-GP • สัญญา &amp; คำนวณค่าปรับ • คณะกรรมการตรวจรับ A4 • หลักประกันสัญญา 5% &amp; CSV | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('vendors')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'vendors'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Building2 className="w-4 h-4" />
              1. ทะเบียนผู้รับจ้าง
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('contracts_penalty')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'contracts_penalty'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Calculator className="w-4 h-4" />
              2. สัญญา &amp; ค่าปรับ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inspection_a4')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'inspection_a4'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              3. ตรวจรับงาน A4
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guarantee_dashboard')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'guarantee_dashboard'
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              4. หลักประกัน &amp; CSV
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 1: VENDORS */}
      {activeTab === 'vendors' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddVendor}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" />
              ขึ้นทะเบียนผู้รับจ้าง / ผู้ขาย
            </h3>
            <input
              type="text"
              value={vName}
              onChange={(e) => setVName(e.target.value)}
              placeholder="ชื่อบริษัท / ห้างหุ้นส่วน / บุคคลธรรมดา"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              maxLength={13}
              value={vTaxId}
              onChange={(e) => setVTaxId(e.target.value)}
              placeholder="เลขประจำตัวผู้เสียภาษี 13 หลัก"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              value={vWorkType}
              onChange={(e) => setVWorkType(e.target.value)}
              placeholder="ประเภทงานที่รับ (เช่น ก่อสร้าง, ไอที, ครุภัณฑ์)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={vPhone}
              onChange={(e) => setVPhone(e.target.value)}
              placeholder="เบอร์โทรศัพท์ติดต่อ"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={vEgp}
                onChange={(e) => setVEgp(e.target.checked)}
              />
              ขึ้นทะเบียนในระบบจัดซื้อจัดจ้างภาครัฐ (e-GP) แล้ว
            </label>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
            >
              บันทึกทะเบียนผู้รับจ้าง
            </button>
          </form>

          <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900">
                ทะเบียนประวัติผู้รับจ้างและผู้ขาย ({filteredVendors.length} ราย)
              </h3>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={vSearch}
                  onChange={(e) => setVSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ / เลขผู้เสียภาษี..."
                  className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
                />
              </div>
            </div>
            <div className="space-y-3">
              {filteredVendors.map((v) => (
                <div
                  key={v.id}
                  className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-600">Tax ID: {v.taxId}</span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded ${
                          v.egpRegistered
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {v.egpRegistered ? 'e-GP พร้อม' : 'นอกระบบ e-GP'}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900 mt-1">{v.name}</div>
                    <div className="text-xs text-slate-600">
                      ประเภท: {v.workType} • โทร: {v.phone}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      ประวัติปฏิบัติงาน: {v.performanceNote} (คะแนน {v.rating.toFixed(1)}/5.0)
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: CONTRACTS & PENALTY CALCULATOR */}
      {activeTab === 'contracts_penalty' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddContract}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600" />
              บันทึกสัญญาจ้าง / ใบสั่งจ้างใหม่
            </h3>
            <input
              type="text"
              value={cNo}
              onChange={(e) => setCNo(e.target.value)}
              placeholder="เลขที่สัญญา / ใบสั่งจ้าง (เช่น จ.2569/020)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <input
              type="text"
              value={cProject}
              onChange={(e) => setCProject(e.target.value)}
              placeholder="ชื่อโครงการ / รายการพัสดุ"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              required
            />
            <select
              value={cVendorId}
              onChange={(e) => setCVendorId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                value={cBudget}
                onChange={(e) => setCBudget(e.target.value)}
                placeholder="วงเงิน (บาท)"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={cMethod}
                onChange={(e) => setCMethod(e.target.value as ProcurementMethod)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="เฉพาะเจาะจง">เฉพาะเจาะจง</option>
                <option value="e-bidding">e-bidding</option>
                <option value="คัดเลือก">คัดเลือก</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันเริ่มสัญญา</label>
                <input
                  type="date"
                  value={cStart}
                  onChange={(e) => setCStart(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันครบกำหนดส่งมอบ</label>
                <input
                  type="date"
                  value={cDue}
                  onChange={(e) => setCDue(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                อัตราค่าปรับตามระเบียบพัสดุฯ
              </label>
              <select
                value={cRate}
                onChange={(e) => setCRate(Number(e.target.value) as PenaltyRatePct)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value={0.1}>งานจ้างก่อสร้าง / จ้างทำของ (0.10% ต่อวัน)</option>
                <option value={0.2}>งานซื้อขายพัสดุ / ครุภัณฑ์ (0.20% ต่อวัน)</option>
              </select>
            </div>
            <input
              type="text"
              value={cChair}
              onChange={(e) => setCChair(e.target.value)}
              placeholder="ประธานกรรมการตรวจรับพัสดุ"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={cSupervisor}
              onChange={(e) => setCSupervisor(e.target.value)}
              placeholder="ผู้ควบคุมงาน"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
            >
              บันทึกสัญญาจ้าง / ใบสั่งจ้าง
            </button>
          </form>

          <div className="xl:col-span-8 space-y-4">
            {contracts.map((c) => {
              const pen = calcLateAndPenalty(c);
              const isOverdue = pen.lateDays > 0 && c.status !== 'ตรวจรับครบแล้ว';
              return (
                <div
                  key={c.id}
                  className={`bg-white rounded-2xl border shadow-sm p-5 space-y-3 ${
                    isOverdue ? 'border-rose-300' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        {c.contractNo}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {c.method}
                      </span>
                      {isOverdue && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> เลยกำหนดส่งมอบ {pen.lateDays} วัน
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-slate-900">
                      {c.budgetAmount.toLocaleString()} บาท
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900">{c.projectName}</h4>
                  <div className="text-xs text-slate-600">
                    ผู้รับจ้าง: {vendorMap[c.vendorId]?.name || '-'} • เริ่ม {c.startDate} • ครบกำหนด {c.dueDate}
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">อัตราค่าปรับ:</span>{' '}
                      <span className="font-bold">{c.penaltyRatePct}% / วัน</span>
                    </div>
                    <div>
                      <span className="text-slate-500">ค่าปรับรายวัน:</span>{' '}
                      <span className="font-bold">{pen.dailyPenalty.toLocaleString()} ฿/วัน</span>
                    </div>
                    <div>
                      <span className="text-slate-500">ค่าปรับสะสม ({pen.lateDays} วัน):</span>{' '}
                      <span className={`font-bold ${pen.totalPenalty > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        {pen.totalPenalty.toLocaleString()} ฿
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: INSPECTION COMMITTEE & A4 FORM */}
      {activeTab === 'inspection_a4' && (
        <div className="print:hidden space-y-4">
          {contracts.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-emerald-700">
                    {c.contractNo} • {vendorMap[c.vendorId]?.name}
                  </div>
                  <h3 className="font-bold text-slate-900">{c.projectName}</h3>
                  <div className="text-xs text-slate-600 mt-0.5">
                    ประธานกรรมการตรวจรับ: {c.committeeChair} • ผู้ควบคุมงาน: {c.supervisorName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPrintContract(c)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ใบตรวจรับพัสดุ/งานจ้าง A4
                </button>
              </div>

              <div className="space-y-2">
                {c.milestones.map((m) => (
                  <div
                    key={m.installmentNo}
                    className="border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/50 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{m.title}</span> —{' '}
                      <span className="text-slate-600">{m.amount.toLocaleString()} บาท</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleMilestone(c.id, m.installmentNo, 'inspected')}
                        className={`px-3 py-1 rounded-lg font-semibold ${
                          m.inspected
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {m.inspected ? '✓ ตรวจรับแล้ว' : 'รอตรวจรับ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleMilestone(c.id, m.installmentNo, 'paid')}
                        className={`px-3 py-1 rounded-lg font-semibold ${
                          m.paid ? 'bg-blue-100 text-blue-800' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {m.paid ? '✓ เบิกจ่ายแล้ว' : 'รอเบิกจ่าย'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 4: GUARANTEE 5% & DASHBOARD + CSV */}
      {activeTab === 'guarantee_dashboard' && (
        <div className="print:hidden space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">มูลค่างานจ้าง/จัดซื้อรวม</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {dashboardStats.totalBudget.toLocaleString()} ฿
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">กำลังดำเนินการ / ตรวจรับครบ</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                {dashboardStats.activeCount} / {dashboardStats.completedCount} สัญญา
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">หลักประกันครบกำหนดคืน</div>
              <div className="text-2xl font-bold text-amber-600 mt-1">
                {dashboardStats.guaranteeDueCount} สัญญา
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-center">
              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> ส่งออก Excel (.csv)
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="font-bold text-slate-900">ติดตามหลักประกันสัญญา (5%) และกำหนดคืนหลักประกัน</h3>
            <div className="space-y-3">
              {contracts.map((c) => {
                const today = new Date().toISOString().slice(0, 10);
                const dueForReturn = !c.guaranteeReturned && c.warrantyEndDate <= today;
                return (
                  <div
                    key={c.id}
                    className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-emerald-700">{c.contractNo}</span>
                        {dueForReturn && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            ครบกำหนดคืนหลักประกันแล้ว
                          </span>
                        )}
                        {c.guaranteeReturned && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            คืนหลักประกันแล้ว
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-slate-900 text-sm mt-1">{c.projectName}</div>
                      <div className="text-xs text-slate-600">
                        หลักประกันสัญญา 5%: {c.guaranteeAmount.toLocaleString()} บาท • ครบกำหนดค้ำประกัน:{' '}
                        {c.warrantyEndDate}
                      </div>
                    </div>
                    {!c.guaranteeReturned && (
                      <button
                        type="button"
                        onClick={() => handleReturnGuarantee(c.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> บันทึกคืนหลักประกัน
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PRINT A4 OFFICIAL INSPECTION FORM */}
      {printContract && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b pb-3 mb-4">
              <h3 className="font-bold text-slate-900">
                ใบตรวจรับพัสดุ / ใบตรวจรับงานจ้าง (Print / PDF A4)
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintContract(null)}
                  className="p-2 rounded-xl border border-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-slate-900 text-sm leading-relaxed border border-slate-300 print:border-0">
              <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img
                  src={COLLEGE_LOGO_SRC}
                  alt="TRCT Logo"
                  onError={handleCollegeLogoError}
                  className="w-14 h-14 object-contain"
                />
                <div>
                  <h2 className="text-lg font-bold">ใบตรวจรับพัสดุ / ใบตรวจรับงานจ้าง</h2>
                  <p className="text-xs text-slate-600">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (สังกัด อบจ.ระยอง)
                  </p>
                </div>
              </div>

              <div className="text-xs space-y-1">
                <div><span className="font-bold">ตามสัญญา/ใบสั่งจ้างเลขที่:</span> {printContract.contractNo}</div>
                <div><span className="font-bold">โครงการ/รายการ:</span> {printContract.projectName}</div>
                <div><span className="font-bold">ผู้รับจ้าง/ผู้ขาย:</span> {vendorMap[printContract.vendorId]?.name}</div>
                <div><span className="font-bold">วงเงินตามสัญญา:</span> {printContract.budgetAmount.toLocaleString()} บาท (วิธี{printContract.method})</div>
              </div>

              <p className="indent-8 text-xs">
                คณะกรรมการตรวจรับพัสดุและผู้ควบคุมงาน ได้ร่วมกันตรวจรับงานตามสัญญาดังกล่าวแล้ว
                ปรากฏว่าผู้รับจ้างได้ดำเนินการถูกต้องครบถ้วนตามรูปแบบรายการและเงื่อนไขสัญญา จึงมีมติเห็นควรตรวจรับงานและอนุมัติเบิกจ่ายเงินตามระเบียบพัสดุภาครัฐ
              </p>

              <div className="grid grid-cols-2 gap-8 pt-12 text-center text-xs">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({printContract.supervisorName})</div>
                  <div className="text-slate-600">ผู้ควบคุมงาน</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                  <div>({printContract.committeeChair})</div>
                  <div className="text-slate-600">ประธานกรรมการตรวจรับพัสดุ</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
