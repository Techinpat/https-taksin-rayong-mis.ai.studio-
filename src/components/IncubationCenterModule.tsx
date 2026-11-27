import React, { useState, useEffect, useMemo } from 'react';
import {
  Store,
  Wallet,
  FileText,
  Printer,
  Plus,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  X,
  CheckCircle2,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface IncubationCenterModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type IncubationTab = 'businesses' | 'finance_ledger' | 'report_a4';
type TxType = 'INCOME' | 'EXPENSE';

interface IncubatedBusiness {
  id: string;
  code: string;
  name: string;
  category: string;
  members: string;
  advisor: string;
  businessPlan: string;
  allocatedFund: number;
  repaidFund: number;
  status: 'กำลังดำเนินการ' | 'คืนทุนครบแล้ว';
  createdAt: string;
}

interface DailyTransaction {
  id: string;
  businessId: string;
  date: string;
  type: TxType;
  description: string;
  amount: number;
}

const STORAGE_BIZ = 'trct_incubation_businesses_v1';
const STORAGE_TX = 'trct_incubation_transactions_v1';

const INITIAL_BUSINESSES: IncubatedBusiness[] = [
  {
    id: 'INC-01',
    code: 'BIZ-69-001',
    name: 'Taksin Brew & Bakery',
    category: 'อาหารและเครื่องดื่ม',
    members: 'น.ส.กัญญารัตน์, นายพงศกร, น.ส.ปิยาภรณ์ (ปวช.3 การบัญชี)',
    advisor: 'อาจารย์วรรณภา ใจดี',
    businessPlan: 'จำหน่ายกาแฟสดและเบเกอรี่โฮมเมดหน้าอาคารอำนวยการ และรับจัดเบรกประชุม',
    allocatedFund: 15000,
    repaidFund: 9000,
    status: 'กำลังดำเนินการ',
    createdAt: '2026-01-15',
  },
  {
    id: 'INC-02',
    code: 'BIZ-69-002',
    name: 'TRCT Smart Fix & IoT',
    category: 'บริการซ่อมบำรุงและเทคโนโลยี',
    members: 'นายกิตติธัช, นายธนดล (ปวส.2 ช่างไฟฟ้ากำลัง)',
    advisor: 'อาจารย์สมชาย วิริยะ',
    businessPlan: 'บริการตรวจเช็กซ่อมเครื่องใช้ไฟฟ้า ล้างแอร์ และติดตั้งระบบสมาร์ทโฮมขนาดเล็ก',
    allocatedFund: 20000,
    repaidFund: 20000,
    status: 'คืนทุนครบแล้ว',
    createdAt: '2026-01-20',
  },
];

const INITIAL_TRANSACTIONS: DailyTransaction[] = [
  {
    id: 'TX-01',
    businessId: 'INC-01',
    date: '2026-03-01',
    type: 'INCOME',
    description: 'ยอดขายเครื่องดื่มและเบเกอรี่ประจำวัน + จัดเบรกประชุม',
    amount: 4850,
  },
  {
    id: 'TX-02',
    businessId: 'INC-01',
    date: '2026-03-01',
    type: 'EXPENSE',
    description: 'ซื้อวัตถุดิบเมล็ดกาแฟ นมสด และบรรจุภัณฑ์',
    amount: 2100,
  },
  {
    id: 'TX-03',
    businessId: 'INC-02',
    date: '2026-03-02',
    type: 'INCOME',
    description: 'ค่าบริการล้างแอร์และเปลี่ยนแคปาซิเตอร์ (5 เครื่อง)',
    amount: 6500,
  },
  {
    id: 'TX-04',
    businessId: 'INC-02',
    date: '2026-03-02',
    type: 'EXPENSE',
    description: 'ค่าอะไหล่และน้ำยาทำความสะอาด',
    amount: 1850,
  },
];

export const IncubationCenterModule: React.FC<IncubationCenterModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<IncubationTab>('businesses');
  const [businesses, setBusinesses] = useState<IncubatedBusiness[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BIZ);
      return saved ? JSON.parse(saved) : INITIAL_BUSINESSES;
    } catch {
      return INITIAL_BUSINESSES;
    }
  });
  const [transactions, setTransactions] = useState<DailyTransaction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_TX);
      return saved ? JSON.parse(saved) : INITIAL_TRANSACTIONS;
    } catch {
      return INITIAL_TRANSACTIONS;
    }
  });

  // New business form
  const [bizName, setBizName] = useState('');
  const [bizCategory, setBizCategory] = useState('อาหารและเครื่องดื่ม');
  const [bizMembers, setBizMembers] = useState('');
  const [bizAdvisor, setBizAdvisor] = useState('');
  const [bizPlan, setBizPlan] = useState('');
  const [bizFund, setBizFund] = useState('10000');

  // New transaction form
  const [txBizId, setTxBizId] = useState(INITIAL_BUSINESSES[0].id);
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txType, setTxType] = useState<TxType>('INCOME');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');

  // Repay modal
  const [repayTarget, setRepayTarget] = useState<IncubatedBusiness | null>(null);
  const [repayAmount, setRepayAmount] = useState('1000');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BIZ, JSON.stringify(businesses));
    } catch {
      // ignore
    }
  }, [businesses]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TX, JSON.stringify(transactions));
    } catch {
      // ignore
    }
  }, [transactions]);

  const bizMap = useMemo(() => {
    const map: Record<string, IncubatedBusiness> = {};
    businesses.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [businesses]);

  const financialStats = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    const perBiz: Record<string, { income: number; expense: number; net: number }> = {};

    businesses.forEach((b) => {
      perBiz[b.id] = { income: 0, expense: 0, net: 0 };
    });

    transactions.forEach((tx) => {
      if (!perBiz[tx.businessId]) {
        perBiz[tx.businessId] = { income: 0, expense: 0, net: 0 };
      }
      if (tx.type === 'INCOME') {
        totalIncome += tx.amount;
        perBiz[tx.businessId].income += tx.amount;
      } else {
        totalExpense += tx.amount;
        perBiz[tx.businessId].expense += tx.amount;
      }
    });

    Object.keys(perBiz).forEach((id) => {
      perBiz[id].net = perBiz[id].income - perBiz[id].expense;
    });

    const totalAllocated = businesses.reduce((s, b) => s + b.allocatedFund, 0);
    const totalRepaid = businesses.reduce((s, b) => s + b.repaidFund, 0);

    return {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      totalAllocated,
      totalRepaid,
      perBiz,
    };
  }, [businesses, transactions]);

  const handleCreateBusiness = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizName.trim() || !bizMembers.trim()) {
      onShowToast?.('กรุณากรอกชื่อกิจการและรายชื่อสมาชิก', 'error');
      return;
    }
    const nextIdx = businesses.length + 1;
    const newBiz: IncubatedBusiness = {
      id: `INC-${Date.now()}`,
      code: `BIZ-69-${String(nextIdx).padStart(3, '0')}`,
      name: bizName.trim(),
      category: bizCategory,
      members: bizMembers.trim(),
      advisor: bizAdvisor.trim() || currentUser.full_name,
      businessPlan: bizPlan.trim() || '-',
      allocatedFund: Math.max(0, Number(bizFund) || 0),
      repaidFund: 0,
      status: 'กำลังดำเนินการ',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setBusinesses((prev) => [newBiz, ...prev]);
    setBizName('');
    setBizMembers('');
    setBizAdvisor('');
    setBizPlan('');
    onShowToast?.(`ขึ้นทะเบียนธุรกิจจำลอง "${newBiz.name}" เรียบร้อยแล้ว`, 'success');
  };

  const handleAddTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!txDesc.trim() || !amt || amt <= 0) {
      onShowToast?.('กรุณากรอกรายละเอียดและจำนวนเงินที่ถูกต้อง', 'error');
      return;
    }
    const item: DailyTransaction = {
      id: `TX-${Date.now()}`,
      businessId: txBizId,
      date: txDate,
      type: txType,
      description: txDesc.trim(),
      amount: amt,
    };
    setTransactions((prev) => [item, ...prev]);
    setTxDesc('');
    setTxAmount('');
    onShowToast?.('บันทึกรายการบัญชีรายรับ-รายจ่ายเรียบร้อยแล้ว', 'success');
  };

  const handleConfirmRepay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayTarget) return;
    const amt = Math.max(0, Number(repayAmount) || 0);
    if (amt <= 0) return;

    setBusinesses((prev) =>
      prev.map((b) => {
        if (b.id !== repayTarget.id) return b;
        const nextRepaid = Math.min(b.allocatedFund, b.repaidFund + amt);
        return {
          ...b,
          repaidFund: nextRepaid,
          status: nextRepaid >= b.allocatedFund ? 'คืนทุนครบแล้ว' : 'กำลังดำเนินการ',
        };
      })
    );
    setRepayTarget(null);
    onShowToast?.('บันทึกการคืนเงินทุนหมุนเวียนเรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="print:hidden bg-gradient-to-r from-orange-800 via-amber-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Store className="w-6 h-6 text-amber-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบบริหารจัดการศูนย์บ่มเพาะผู้ประกอบการอาชีวศึกษา
              </h1>
              <p className="text-sm text-amber-100/90 mt-1">
                ทะเบียนธุรกิจจำลอง • แผนธุรกิจ &amp; เงินทุนหมุนเวียน • บัญชีรายรับ-รายจ่าย • รายงานผล A4 | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('businesses')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'businesses'
                  ? 'bg-white text-orange-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Store className="w-4 h-4" />
              ทะเบียนธุรกิจ &amp; แผนธุรกิจ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('finance_ledger')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'finance_ledger'
                  ? 'bg-white text-orange-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Wallet className="w-4 h-4" />
              ทุนหมุนเวียน &amp; บัญชีรายวัน
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('report_a4')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'report_a4'
                  ? 'bg-white text-orange-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Printer className="w-4 h-4" />
              รายงานผลการดำเนินงาน A4
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: BUSINESSES & PLANS */}
      {activeTab === 'businesses' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateBusiness}
            className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <Plus className="w-4 h-4 text-orange-600" />
              ขึ้นทะเบียนธุรกิจจำลองและแผนธุรกิจ
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อกิจการ / ธุรกิจจำลอง <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={bizName}
                onChange={(e) => setBizName(e.target.value)}
                placeholder="เช่น Taksin Eco Craft"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ประเภทธุรกิจ</label>
                <select
                  value={bizCategory}
                  onChange={(e) => setBizCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="อาหารและเครื่องดื่ม">อาหารและเครื่องดื่ม</option>
                  <option value="บริการซ่อมบำรุงและเทคโนโลยี">บริการซ่อมบำรุงและเทคโนโลยี</option>
                  <option value="พาณิชยกรรม/ค้าปลีก">พาณิชยกรรม/ค้าปลีก</option>
                  <option value="หัตถกรรม/นวัตกรรม">หัตถกรรม/นวัตกรรม</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  จัดสรรทุนหมุนเวียน (บาท)
                </label>
                <input
                  type="number"
                  min={0}
                  value={bizFund}
                  onChange={(e) => setBizFund(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                สมาชิกนักศึกษา <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={bizMembers}
                onChange={(e) => setBizMembers(e.target.value)}
                placeholder="ระบุชื่อสมาชิกและสาขาวิชา"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">ครูที่ปรึกษาธุรกิจ</label>
              <input
                type="text"
                value={bizAdvisor}
                onChange={(e) => setBizAdvisor(e.target.value)}
                placeholder={currentUser.full_name}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                สรุปแผนธุรกิจ (Business Plan)
              </label>
              <textarea
                rows={3}
                value={bizPlan}
                onChange={(e) => setBizPlan(e.target.value)}
                placeholder="อธิบายสินค้า/บริการ กลุ่มเป้าหมาย และช่องทางจำหน่าย..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm"
            >
              บันทึกทะเบียนธุรกิจจำลอง
            </button>
          </form>

          <div className="xl:col-span-8 space-y-4">
            {businesses.map((b) => {
              const stat = financialStats.perBiz[b.id] || { income: 0, expense: 0, net: 0 };
              const repayPct =
                b.allocatedFund > 0 ? Math.round((b.repaidFund / b.allocatedFund) * 100) : 100;
              return (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-orange-100 text-orange-800">
                          {b.code}
                        </span>
                        <span className="text-xs text-slate-500">{b.category}</span>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                            b.status === 'คืนทุนครบแล้ว'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {b.status}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-1">{b.name}</h3>
                    </div>
                    {b.repaidFund < b.allocatedFund && (
                      <button
                        type="button"
                        onClick={() => {
                          setRepayTarget(b);
                          setRepayAmount('1000');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
                      >
                        บันทึกการคืนเงินทุน
                      </button>
                    )}
                  </div>

                  <div className="text-xs text-slate-700 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      <span>
                        <span className="font-semibold">สมาชิก:</span> {b.members}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold">ครูที่ปรึกษาธุรกิจ:</span> {b.advisor}
                    </div>
                    <div>
                      <span className="font-semibold">แผนธุรกิจ:</span> {b.businessPlan}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs">
                    <div className="bg-slate-50 p-2.5 rounded-xl">
                      <div className="text-slate-500">ทุนหมุนเวียน (คืนแล้ว/จัดสรร)</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {b.repaidFund.toLocaleString()} / {b.allocatedFund.toLocaleString()} ฿ ({repayPct}%)
                      </div>
                    </div>
                    <div className="bg-emerald-50 p-2.5 rounded-xl">
                      <div className="text-emerald-700">รายรับรวม</div>
                      <div className="font-bold text-emerald-800 mt-0.5">
                        +{stat.income.toLocaleString()} ฿
                      </div>
                    </div>
                    <div className="bg-rose-50 p-2.5 rounded-xl">
                      <div className="text-rose-700">รายจ่ายรวม</div>
                      <div className="font-bold text-rose-800 mt-0.5">
                        -{stat.expense.toLocaleString()} ฿
                      </div>
                    </div>
                    <div className="bg-blue-50 p-2.5 rounded-xl">
                      <div className="text-blue-700">กำไรสุทธิ</div>
                      <div className="font-bold text-blue-900 mt-0.5">
                        {stat.net.toLocaleString()} ฿
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: DAILY FINANCE LEDGER */}
      {activeTab === 'finance_ledger' && (
        <div className="print:hidden space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold">ทุนหมุนเวียนจัดสรรรวม</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {financialStats.totalAllocated.toLocaleString()} บาท
              </div>
              <div className="text-xs text-emerald-700 mt-0.5">
                รับคืนแล้ว {financialStats.totalRepaid.toLocaleString()} บาท
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> รายรับ / ยอดขายรวม
              </div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                +{financialStats.totalIncome.toLocaleString()} บาท
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5 text-rose-600" /> รายจ่ายรวม
              </div>
              <div className="text-xl font-bold text-rose-600 mt-1">
                -{financialStats.totalExpense.toLocaleString()} บาท
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-blue-600" /> กำไรสุทธิรวมทุกกิจการ
              </div>
              <div className="text-xl font-bold text-blue-700 mt-1">
                {financialStats.netProfit.toLocaleString()} บาท
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <form
              onSubmit={handleAddTransaction}
              className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
            >
              <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3">
                บันทึกบัญชีรายรับ-รายจ่ายประจำวัน
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">กิจการ</label>
                <select
                  value={txBizId}
                  onChange={(e) => setTxBizId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">วันที่</label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">ประเภท</label>
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as TxType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="INCOME">รายรับ / ยอดขาย</option>
                    <option value="EXPENSE">รายจ่าย</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">รายการ</label>
                <input
                  type="text"
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                  placeholder="ระบุรายการรายรับหรือรายจ่าย"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">จำนวนเงิน (บาท)</label>
                <input
                  type="number"
                  min={1}
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm"
              >
                บันทึกรายการบัญชี
              </button>
            </form>

            <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h3 className="font-bold text-slate-900 mb-3">
                ประวัติรายรับ-รายจ่ายและยอดขายประจำวัน ({transactions.length} รายการ)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                    <tr>
                      <th className="py-2 px-3">วันที่</th>
                      <th className="py-2 px-3">กิจการ</th>
                      <th className="py-2 px-3">รายการ</th>
                      <th className="py-2 px-3 text-right">จำนวนเงิน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 px-3 text-xs text-slate-600">{tx.date}</td>
                        <td className="py-2.5 px-3 text-xs font-semibold text-slate-800">
                          {bizMap[tx.businessId]?.name || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-700">{tx.description}</td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold ${
                            tx.type === 'INCOME' ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {tx.type === 'INCOME' ? '+' : '-'}
                          {tx.amount.toLocaleString()} ฿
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

      {/* TAB 3: PRINTABLE A4 REPORT */}
      {activeTab === 'report_a4' && (
        <div className="space-y-4">
          <div className="print:hidden flex items-center justify-between bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div>
              <h3 className="font-bold text-slate-900">
                รายงานผลการดำเนินงานศูนย์บ่มเพาะผู้ประกอบการอาชีวศึกษา (ขนาด A4)
              </h3>
              <p className="text-xs text-slate-500">
                สรุปสถานะธุรกิจจำลอง เงินทุนหมุนเวียน รายรับ รายจ่าย และกำไรสุทธิ
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold flex items-center gap-2"
            >
              <Printer className="w-4 h-4" /> พิมพ์รายงาน (A4)
            </button>
          </div>

          <div className="bg-white border border-slate-300 p-8 max-w-[210mm] mx-auto space-y-6 text-slate-900 print:border-0 print:p-0">
            <div className="flex items-center gap-4 border-b-2 border-slate-800 pb-4">
              <img
                src={COLLEGE_LOGO_SRC}
                alt="TRCT Logo"
                onError={handleCollegeLogoError}
                className="w-16 h-16 object-contain"
              />
              <div>
                <h2 className="text-lg font-bold">
                  รายงานผลการดำเนินงานศูนย์บ่มเพาะผู้ประกอบการอาชีวศึกษา
                </h2>
                <p className="text-sm text-slate-700">
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (สังกัด อบจ.ระยอง)
                </p>
              </div>
            </div>

            <table className="w-full border-collapse border border-slate-800 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 p-2">รหัส</th>
                  <th className="border border-slate-800 p-2 text-left">ชื่อธุรกิจจำลอง</th>
                  <th className="border border-slate-800 p-2 text-right">ทุนจัดสรร</th>
                  <th className="border border-slate-800 p-2 text-right">คืนทุนแล้ว</th>
                  <th className="border border-slate-800 p-2 text-right">รายรับ</th>
                  <th className="border border-slate-800 p-2 text-right">รายจ่าย</th>
                  <th className="border border-slate-800 p-2 text-right">กำไรสุทธิ</th>
                </tr>
              </thead>
              <tbody>
                {businesses.map((b) => {
                  const st = financialStats.perBiz[b.id] || { income: 0, expense: 0, net: 0 };
                  return (
                    <tr key={b.id}>
                      <td className="border border-slate-800 p-2 text-center">{b.code}</td>
                      <td className="border border-slate-800 p-2">
                        <div className="font-bold">{b.name}</div>
                        <div className="text-slate-600">ที่ปรึกษา: {b.advisor}</div>
                      </td>
                      <td className="border border-slate-800 p-2 text-right">
                        {b.allocatedFund.toLocaleString()}
                      </td>
                      <td className="border border-slate-800 p-2 text-right">
                        {b.repaidFund.toLocaleString()}
                      </td>
                      <td className="border border-slate-800 p-2 text-right">
                        {st.income.toLocaleString()}
                      </td>
                      <td className="border border-slate-800 p-2 text-right">
                        {st.expense.toLocaleString()}
                      </td>
                      <td className="border border-slate-800 p-2 text-right font-bold">
                        {st.net.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-50 font-bold">
                  <td colSpan={2} className="border border-slate-800 p-2 text-center">
                    รวมทั้งหมด ({businesses.length} กิจการ)
                  </td>
                  <td className="border border-slate-800 p-2 text-right">
                    {financialStats.totalAllocated.toLocaleString()}
                  </td>
                  <td className="border border-slate-800 p-2 text-right">
                    {financialStats.totalRepaid.toLocaleString()}
                  </td>
                  <td className="border border-slate-800 p-2 text-right">
                    {financialStats.totalIncome.toLocaleString()}
                  </td>
                  <td className="border border-slate-800 p-2 text-right">
                    {financialStats.totalExpense.toLocaleString()}
                  </td>
                  <td className="border border-slate-800 p-2 text-right">
                    {financialStats.netProfit.toLocaleString()}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
              <div>
                <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                <div>({currentUser.full_name})</div>
                <div className="text-slate-600">หัวหน้างานศูนย์บ่มเพาะผู้ประกอบการอาชีวศึกษา</div>
              </div>
              <div>
                <div className="border-b border-dotted border-slate-600 w-44 mx-auto mb-1 h-8" />
                <div>(ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)</div>
                <div className="text-slate-600">ผู้อนุมัติรายงาน</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REPAY MODAL */}
      {repayTarget && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmRepay}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900">บันทึกการคืนเงินทุนหมุนเวียน</h3>
              <button
                type="button"
                onClick={() => setRepayTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              กิจการ: <span className="font-bold">{repayTarget.name}</span> (คงเหลือค้างคืน{' '}
              {(repayTarget.allocatedFund - repayTarget.repaidFund).toLocaleString()} บาท)
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                จำนวนเงินที่ส่งคืน (บาท)
              </label>
              <input
                type="number"
                min={1}
                max={repayTarget.allocatedFund - repayTarget.repaidFund}
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRepayTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold flex items-center gap-1"
              >
                <CheckCircle2 className="w-4 h-4" /> ยืนยันการคืนทุน
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
