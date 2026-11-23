/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบการเงินและติดตามค่าลงทะเบียน (Fee & Billing Management)
 * - กำหนดรายการค่าลงทะเบียน/ค่าบำรุงการศึกษารายภาคเรียน
 * - บันทึกสถานะการชำระเงินรายบุคคล (ชำระครบแล้ว / ผ่อนชำระบางส่วน / ค้างชำระ)
 * - พิมพ์ใบแจ้งชำระเงิน (Official Invoice & Payment Slip Modal)
 * - ส่งรายชื่อนักเรียนค้างชำระแจ้งเตือนไปยังครูที่ปรึกษา
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { type EnrichedAuthUser } from '../../App.tsx';
import {
  CreditCard,
  Printer,
  BellRing,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Plus,
  Search,
  RefreshCw,
  Receipt,
  X,
  Send,
  Settings,
  Users
} from 'lucide-react';

type BillingPaymentStatus = 'PAID' | 'PARTIAL' | 'UNPAID_OVERDUE';

interface FeeStructureItem {
  id: string;
  semester: string;
  study_level: 'ปวช.' | 'ปวส.';
  major_group: string;
  title: string;
  tuition_fee: number;
  maintenance_fee: number;
  lab_practice_fee: number;
  insurance_welfare_fee: number;
  total_amount: number;
  due_date: string;
  updated_at: string;
}

interface StudentBillingRecord {
  id: string;
  invoice_no: string;
  semester: string;
  student_code: string;
  student_name: string;
  study_level: string;
  classroom: string;
  major_name: string;
  advisor_id: string;
  advisor_name: string;
  parent_phone: string;
  fee_structure_id: string;
  fee_title: string;
  total_due: number;
  amount_paid: number;
  balance_remaining: number;
  status: BillingPaymentStatus;
  payment_method:
    | 'CASH_COUNTER'
    | 'KRUSTB_QR_PROMPTPAY'
    | 'BANK_TRANSFER'
    | 'SCHOLARSHIP_WAIVER'
    | '-';
  receipt_no: string | null;
  paid_at: string | null;
  due_date: string;
  advisor_notified_count: number;
  last_advisor_notified_at: string | null;
  remark: string;
  updated_at: string;
}

interface AdvisorOverdueNotificationLog {
  id: string;
  semester: string;
  advisor_name: string;
  classroom: string;
  overdue_students_count: number;
  total_overdue_amount: number;
  student_names: string[];
  sent_by_name: string;
  sent_at: string;
  message: string;
}

interface FeeBillingState {
  fee_structures: FeeStructureItem[];
  student_bills: StudentBillingRecord[];
  advisor_alert_logs: AdvisorOverdueNotificationLog[];
}

interface FeeBillingManagementViewProps {
  currentUser: EnrichedAuthUser | null;
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
}

export const FeeBillingManagementView: React.FC<FeeBillingManagementViewProps> = ({
  onShowToast
}) => {
  // React Hooks strictly at top of component
  const [state, setState] = useState<FeeBillingState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<
    'student_bills' | 'fee_structures' | 'advisor_notifications'
  >('student_bills');

  // Filter states
  const [statusFilter, setStatusFilter] = useState<'ALL' | BillingPaymentStatus>('ALL');
  const [advisorFilter, setAdvisorFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Payment Record Modal
  const [editingBill, setEditingBill] = useState<StudentBillingRecord | null>(null);
  const [payAmountInput, setPayAmountInput] = useState<string>('');
  const [payMethodInput, setPayMethodInput] =
    useState<StudentBillingRecord['payment_method']>('KRUSTB_QR_PROMPTPAY');
  const [payRemarkInput, setPayRemarkInput] = useState<string>('');

  // Printable Invoice Modal
  const [printingBill, setPrintingBill] = useState<StudentBillingRecord | null>(null);

  // New Fee Structure Form
  const [structSemester, setStructSemester] = useState<string>('2/2569');
  const [structLevel, setStructLevel] = useState<'ปวช.' | 'ปวส.'>('ปวส.');
  const [structMajorGroup, setStructMajorGroup] = useState<string>(
    'ประเภทวิชาเทคโนโลยีสารสนเทศและการสื่อสาร'
  );
  const [structTitle, setStructTitle] = useState<string>('');
  const [structTuition, setStructTuition] = useState<string>('2200');
  const [structMaintenance, setStructMaintenance] = useState<string>('1500');
  const [structLab, setStructLab] = useState<string>('1200');
  const [structInsurance, setStructInsurance] = useState<string>('400');
  const [structDueDate, setStructDueDate] = useState<string>('2026-11-30');

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) onShowToast(msg, type);
    },
    [onShowToast]
  );

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/fee-billing/state');
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
      }
    } catch {
      notify('ไม่สามารถโหลดข้อมูลระบบการเงินและค่าลงทะเบียนได้', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const bills = useMemo(() => state?.student_bills || [], [state]);
  const feeStructures = useMemo(() => state?.fee_structures || [], [state]);
  const advisorLogs = useMemo(() => state?.advisor_alert_logs || [], [state]);

  const distinctAdvisors = useMemo(() => {
    return Array.from(new Set(bills.map((b) => b.advisor_name)));
  }, [bills]);

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (advisorFilter !== 'ALL' && b.advisor_name !== advisorFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          b.student_code.toLowerCase().includes(q) ||
          b.student_name.toLowerCase().includes(q) ||
          b.invoice_no.toLowerCase().includes(q) ||
          b.major_name.toLowerCase().includes(q) ||
          b.advisor_name.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [bills, statusFilter, advisorFilter, searchQuery]);

  const financialStats = useMemo(() => {
    const totalExpected = bills.reduce((sum, b) => sum + b.total_due, 0);
    const totalCollected = bills.reduce((sum, b) => sum + b.amount_paid, 0);
    const totalOutstanding = bills.reduce((sum, b) => sum + b.balance_remaining, 0);
    const overdueStudentsCount = bills.filter((b) => b.balance_remaining > 0).length;
    const paidCount = bills.filter((b) => b.status === 'PAID').length;
    return {
      totalExpected,
      totalCollected,
      totalOutstanding,
      overdueStudentsCount,
      paidCount
    };
  }, [bills]);

  const openPaymentModal = (bill: StudentBillingRecord) => {
    setEditingBill(bill);
    setPayAmountInput(String(bill.total_due));
    setPayMethodInput(
      bill.payment_method === '-' ? 'KRUSTB_QR_PROMPTPAY' : bill.payment_method
    );
    setPayRemarkInput(bill.remark || 'ชำระค่าลงทะเบียนภาคเรียนที่ 2/2569');
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBill) return;
    setSubmitting(true);
    try {
      const resp = await fetch(`/api/fee-billing/bills/${editingBill.id}/payment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount_paid: Number(payAmountInput || 0),
          payment_method: payMethodInput,
          remark: payRemarkInput
        })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
        setEditingBill(null);
      } else {
        notify(json.error || 'บันทึกการชำระเงินไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการบันทึกการชำระเงิน', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNotifyAdvisors = async (targetAdvisor = 'ALL') => {
    setSubmitting(true);
    try {
      const resp = await fetch('/api/fee-billing/notify-advisors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ advisor_name: targetAdvisor })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
      } else {
        notify(json.error || 'ส่งแจ้งเตือนครูที่ปรึกษาไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการส่งแจ้งเตือนครูที่ปรึกษา', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFeeStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!structTitle.trim()) {
      notify('กรุณาระบุชื่อรายการค่าลงทะเบียน/ค่าบำรุงการศึกษา', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/fee-billing/structures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          semester: structSemester,
          study_level: structLevel,
          major_group: structMajorGroup,
          title: structTitle,
          tuition_fee: Number(structTuition || 0),
          maintenance_fee: Number(structMaintenance || 0),
          lab_practice_fee: Number(structLab || 0),
          insurance_welfare_fee: Number(structInsurance || 0),
          due_date: structDueDate
        })
      });
      const json = await resp.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message, 'success');
        setStructTitle('');
      } else {
        notify(json.error || 'สร้างรายการค่าลงทะเบียนไม่สำเร็จ', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการบันทึกรายการค่าลงทะเบียน', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F2C59] via-[#133A6C] to-[#1A4D8F] rounded-2xl p-5 sm:p-6 text-white shadow-sm border border-slate-800/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/10 border border-white/20 text-xs font-bold text-amber-300">
              <CreditCard className="w-3.5 h-3.5" />
              <span>กลุ่มงานบริหารทรัพยากร / งานการเงินและบัญชี</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              ระบบการเงินและติดตามค่าลงทะเบียน (Fee & Billing Management)
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-3xl">
              กำหนดรายการค่าลงทะเบียนและค่าบำรุงการศึกษารายภาคเรียน บันทึกสถานะการชำระเงินรายบุคคล พิมพ์ใบแจ้งชำระเงิน และส่งรายชื่อนักเรียนค้างชำระแจ้งเตือนไปยังครูที่ปรึกษาทันที
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleNotifyAdvisors('ALL')}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              <BellRing className="w-4 h-4" />
              <span>ส่งรายชื่อค้างชำระแจ้งครูที่ปรึกษาทุกคน</span>
            </button>
            <button
              type="button"
              onClick={fetchState}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition cursor-pointer"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Financial KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">ยอดค่าลงทะเบียนรวมทั้งภาคเรียน</div>
            <div className="text-2xl font-extrabold mt-1 font-mono">
              ฿{financialStats.totalExpected.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              นักเรียนทั้งหมด {bills.length} ราย
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">ชำระเงินแล้ว (รับจริงสะสม)</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-emerald-300">
              ฿{financialStats.totalCollected.toLocaleString()}
            </div>
            <div className="text-[11px] text-emerald-200 mt-0.5">
              ชำระครบแล้ว {financialStats.paidCount} ราย
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">ยอดค้างชำระคงเหลือรวม</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-amber-300">
              ฿{financialStats.totalOutstanding.toLocaleString()}
            </div>
            <div className="text-[11px] text-amber-200 mt-0.5">
              นักเรียนค้างชำระ {financialStats.overdueStudentsCount} ราย
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-3.5">
            <div className="text-xs text-slate-300 font-semibold">ประวัติส่งแจ้งเตือนครูที่ปรึกษา</div>
            <div className="text-2xl font-extrabold mt-1 font-mono text-sky-300">
              {advisorLogs.length} ครั้ง
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              ประสานครูที่ปรึกษาติดตามรายห้อง
            </div>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center gap-2 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab('student_bills')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'student_bills'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>ทะเบียนชำระเงินรายบุคคล & พิมพ์ใบแจ้งชำระเงิน ({bills.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('fee_structures')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'fee_structures'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>กำหนดรายการค่าลงทะเบียน/ค่าบำรุงการศึกษารายภาคเรียน ({feeStructures.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('advisor_notifications')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'advisor_notifications'
              ? 'bg-[#0F2C59] text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <BellRing className="w-4 h-4" />
          <span>ส่งรายชื่อนักเรียนค้างชำระแจ้งครูที่ปรึกษา ({advisorLogs.length})</span>
        </button>
      </div>

      {/* TAB 1: STUDENT BILLING LEDGER & INVOICE PRINT */}
      {activeTab === 'student_bills' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: 'ทุกสถานะการชำระ' },
                  { id: 'PAID', label: 'ชำระครบแล้ว' },
                  { id: 'PARTIAL', label: 'ผ่อนชำระบางส่วน' },
                  { id: 'UNPAID_OVERDUE', label: 'ค้างชำระ' }
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st.label}
                </button>
              ))}

              <select
                value={advisorFilter}
                onChange={(e) => setAdvisorFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 text-slate-800"
              >
                <option value="ALL">ครูที่ปรึกษาทุกท่าน</option>
                {distinctAdvisors.map((adv) => (
                  <option key={adv} value={adv}>
                    ครูที่ปรึกษา: {adv}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหารหัสนักเรียน, ชื่อ, เลขใบแจ้งหนี้..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          {/* Student Billing Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[860px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 text-xs font-extrabold border-b border-slate-200">
                    <th className="py-3.5 px-4">เลขใบแจ้งหนี้ / ภาคเรียน</th>
                    <th className="py-3.5 px-4">รหัสนักเรียน / ชื่อ-นามสกุล</th>
                    <th className="py-3.5 px-4">ระดับชั้น / ครูที่ปรึกษา</th>
                    <th className="py-3.5 px-4 text-right">ยอดเรียกเก็บ</th>
                    <th className="py-3.5 px-4 text-right">ชำระแล้ว</th>
                    <th className="py-3.5 px-4 text-right">คงค้างชำระ</th>
                    <th className="py-3.5 px-4">สถานะการชำระเงิน</th>
                    <th className="py-3.5 px-4 text-right">จัดการ / พิมพ์ใบแจ้ง</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                  {filteredBills.map((bill) => (
                    <tr key={bill.id} className="hover:bg-slate-50/90">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-extrabold text-[#0F2C59]">
                          {bill.invoice_no}
                        </div>
                        <div className="text-xs text-slate-500">
                          ภาคเรียน {bill.semester} | กำหนดชำระ {bill.due_date}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-slate-900">{bill.student_name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          รหัส {bill.student_code} | ผู้ปกครอง {bill.parent_phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">
                          {bill.classroom} ({bill.major_name})
                        </div>
                        <div className="text-xs text-slate-600">
                          ที่ปรึกษา: {bill.advisor_name}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-800">
                        ฿{bill.total_due.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700">
                        ฿{bill.amount_paid.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-extrabold text-rose-700">
                        ฿{bill.balance_remaining.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        {bill.status === 'PAID' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>ชำระครบแล้ว</span>
                          </span>
                        )}
                        {bill.status === 'PARTIAL' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                            <Clock className="w-3.5 h-3.5" />
                            <span>ผ่อนชำระบางส่วน</span>
                          </span>
                        )}
                        {bill.status === 'UNPAID_OVERDUE' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-extrabold bg-rose-100 text-rose-900 border border-rose-300">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>ค้างชำระ</span>
                          </span>
                        )}
                        {bill.advisor_notified_count > 0 && (
                          <div className="text-[11px] text-amber-800 font-bold mt-1">
                            แจ้งครูที่ปรึกษาแล้ว {bill.advisor_notified_count} ครั้ง
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPaymentModal(bill)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-bold cursor-pointer"
                          >
                            บันทึกชำระเงิน
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintingBill(bill)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>พิมพ์ใบแจ้ง</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FEE STRUCTURES BY SEMESTER */}
      {activeTab === 'fee_structures' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form to Add Semester Fee Structure */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#0F2C59]" />
              <span>กำหนดรายการค่าลงทะเบียน/ค่าบำรุงการศึกษาใหม่</span>
            </h2>
            <form onSubmit={handleCreateFeeStructure} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ภาคเรียน</label>
                  <input
                    type="text"
                    value={structSemester}
                    onChange={(e) => setStructSemester(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ระดับชั้น</label>
                  <select
                    value={structLevel}
                    onChange={(e) => setStructLevel(e.target.value as 'ปวช.' | 'ปวส.')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="ปวช.">ระดับ ปวช.</option>
                    <option value="ปวส.">ระดับ ปวส.</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ชื่อรายการค่าลงทะเบียน/ค่าบำรุงการศึกษา <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={structTitle}
                  onChange={(e) => setStructTitle(e.target.value)}
                  placeholder="เช่น ค่าลงทะเบียนเรียน ปวส. สาขาเทคโนโลยีดิจิทัล 2/2569"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ประเภทวิชา / กลุ่มสาขาวิชา
                </label>
                <input
                  type="text"
                  value={structMajorGroup}
                  onChange={(e) => setStructMajorGroup(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ค่าหน่วยกิต/ลงทะเบียน (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={structTuition}
                    onChange={(e) => setStructTuition(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ค่าบำรุงการศึกษา (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={structMaintenance}
                    onChange={(e) => setStructMaintenance(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ค่าวัสดุฝึกปฏิบัติการ (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={structLab}
                    onChange={(e) => setStructLab(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ค่าประกันและสวัสดิการ (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={structInsurance}
                    onChange={(e) => setStructInsurance(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  วันครบกำหนดชำระ
                </label>
                <input
                  type="date"
                  value={structDueDate}
                  onChange={(e) => setStructDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                บันทึกรายการค่าลงทะเบียนประจำภาคเรียน
              </button>
            </form>
          </div>

          {/* Existing Fee Structures List */}
          <div className="lg:col-span-2 space-y-3">
            {feeStructures.map((fs) => (
              <div
                key={fs.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-extrabold bg-[#0F2C59] text-white">
                      ภาคเรียนที่ {fs.semester}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
                      ระดับ {fs.study_level}
                    </span>
                  </div>
                  <div className="text-lg font-extrabold font-mono text-[#0F2C59]">
                    รวม ฿{fs.total_amount.toLocaleString()} / ภาคเรียน
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-slate-900">{fs.title}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{fs.major_group}</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div>
                    <div className="text-slate-500">ค่าหน่วยกิต</div>
                    <div className="font-mono font-bold text-slate-900">
                      ฿{fs.tuition_fee.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">ค่าบำรุงการศึกษา</div>
                    <div className="font-mono font-bold text-slate-900">
                      ฿{fs.maintenance_fee.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">ค่าวัสดุฝึกปฏิบัติการ</div>
                    <div className="font-mono font-bold text-slate-900">
                      ฿{fs.lab_practice_fee.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">ค่าประกัน/สวัสดิการ</div>
                    <div className="font-mono font-bold text-slate-900">
                      ฿{fs.insurance_welfare_fee.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ADVISOR OVERDUE NOTIFICATIONS */}
      {activeTab === 'advisor_notifications' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#0F2C59]" />
                  <span>สรุปรายชื่อนักเรียนค้างชำระแยกตามครูที่ปรึกษา</span>
                </h2>
                <p className="text-xs text-slate-600">
                  กดส่งรายชื่อนักเรียนค้างชำระให้ครูที่ปรึกษาแต่ละท่าน หรือส่งแจ้งเตือนครูที่ปรึกษาทุกคนพร้อมกัน
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleNotifyAdvisors('ALL')}
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>ส่งแจ้งเตือนครูที่ปรึกษาทุกห้องที่มีนักเรียนค้างชำระ</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {distinctAdvisors.map((adv) => {
                const advOverdue = bills.filter(
                  (b) => b.advisor_name === adv && b.balance_remaining > 0
                );
                const advTotalBalance = advOverdue.reduce(
                  (sum, b) => sum + b.balance_remaining,
                  0
                );
                return (
                  <div
                    key={adv}
                    className="border border-slate-200 rounded-2xl p-4 bg-slate-50/70 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">{adv}</div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        นักเรียนค้างชำระ:{' '}
                        <span className="font-extrabold text-rose-700">
                          {advOverdue.length} ราย
                        </span>{' '}
                        | ยอดค้างรวม:{' '}
                        <span className="font-mono font-extrabold text-rose-700">
                          ฿{advTotalBalance.toLocaleString()}
                        </span>
                      </div>
                      <ul className="mt-2 space-y-1 text-xs text-slate-700">
                        {advOverdue.map((st) => (
                          <li key={st.id} className="flex items-center justify-between">
                            <span>
                              • {st.student_name} ({st.classroom})
                            </span>
                            <span className="font-mono font-bold text-rose-700">
                              ฿{st.balance_remaining.toLocaleString()}
                            </span>
                          </li>
                        ))}
                        {advOverdue.length === 0 && (
                          <li className="text-emerald-700 font-bold">
                            ✓ นักเรียนในที่ปรึกษาชำระครบทุกคนแล้ว
                          </li>
                        )}
                      </ul>
                    </div>

                    {advOverdue.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleNotifyAdvisors(adv)}
                        disabled={submitting}
                        className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>ส่งบัญชีค้างชำระแจ้ง {adv}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* History Log of Sent Notifications */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              ประวัติการส่งรายชื่อนักเรียนค้างชำระแจ้งเตือนครูที่ปรึกษา
            </h3>
            <div className="space-y-2.5">
              {advisorLogs.map((log) => (
                <div
                  key={log.id}
                  className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                      ถึงครูที่ปรึกษา: {log.advisor_name} ({log.classroom}) — ค้างชำระ{' '}
                      {log.overdue_students_count} ราย (฿
                      {log.total_overdue_amount.toLocaleString()})
                    </div>
                    <div className="text-xs text-slate-600">{log.message}</div>
                    <div className="text-[11px] text-slate-500">
                      รายชื่อ: {log.student_names.join(', ')}
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-500 shrink-0 font-mono">
                    <div>{new Date(log.sent_at).toLocaleString('th-TH')}</div>
                    <div className="font-sans">ผู้ส่ง: {log.sent_by_name}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: RECORD INDIVIDUAL STUDENT PAYMENT */}
      {editingBill && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  บันทึกสถานะการชำระเงินรายบุคคล
                </h3>
                <p className="text-xs text-slate-500">
                  {editingBill.student_name} ({editingBill.student_code}) — ใบแจ้งหนี้{' '}
                  {editingBill.invoice_no}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBill(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-600">รายการ:</span>
                  <span className="font-bold text-slate-900">{editingBill.fee_title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">ยอดเรียกเก็บทั้งหมด:</span>
                  <span className="font-mono font-extrabold text-[#0F2C59]">
                    ฿{editingBill.total_due.toLocaleString()}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ยอดเงินที่รับชำระสะสม (บาท)
                </label>
                <input
                  type="number"
                  min={0}
                  max={editingBill.total_due}
                  value={payAmountInput}
                  onChange={(e) => setPayAmountInput(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl font-mono font-bold"
                />
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setPayAmountInput(String(editingBill.total_due))}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-bold cursor-pointer"
                  >
                    ชำระเต็มจำนวน (฿{editingBill.total_due.toLocaleString()})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPayAmountInput(String(Math.round(editingBill.total_due / 2)))
                    }
                    className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer"
                  >
                    แบ่งชำระครึ่งหนึ่ง (50%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayAmountInput('0')}
                    className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold cursor-pointer"
                  >
                    ตั้งค่าเป็นค้างชำระ (฿0)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ช่องทางการชำระเงิน
                </label>
                <select
                  value={payMethodInput}
                  onChange={(e) =>
                    setPayMethodInput(
                      e.target.value as StudentBillingRecord['payment_method']
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="KRUSTB_QR_PROMPTPAY">
                    สแกน QR PromptPay บัญชีวิทยาลัยฯ (กรุงไทย)
                  </option>
                  <option value="CASH_COUNTER">ชำระเงินสด ณ ห้องการเงินวิทยาลัยฯ</option>
                  <option value="BANK_TRANSFER">โอนผ่านเคาน์เตอร์ธนาคารกรุงไทย</option>
                  <option value="SCHOLARSHIP_WAIVER">หักจากทุนการศึกษา / ผ่อนผัน</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  หมายเหตุใบเสร็จ / การติดตาม
                </label>
                <input
                  type="text"
                  value={payRemarkInput}
                  onChange={(e) => setPayRemarkInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBill(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold cursor-pointer"
                >
                  บันทึกสถานะการชำระเงิน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: PRINTABLE OFFICIAL INVOICE / BILLING SLIP */}
      {printingBill && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-300 space-y-5">
            <div className="flex items-start justify-between border-b-2 border-[#0F2C59] pb-4">
              <div>
                <div className="text-xs font-extrabold text-[#0F2C59] uppercase tracking-wider">
                  องค์การบริหารส่วนจังหวัดระยอง
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  ใบแจ้งชำระเงินค่าลงทะเบียนและค่าบำรุงการศึกษา (Official Billing Slip)
                </h3>
                <p className="text-xs text-slate-600">
                  วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (งานการเงินและบัญชี)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintingBill(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer print:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <span className="text-slate-500">เลขที่ใบแจ้งชำระเงิน:</span>{' '}
                <span className="font-mono font-extrabold text-slate-900">
                  {printingBill.invoice_no}
                </span>
              </div>
              <div>
                <span className="text-slate-500">ประจำภาคเรียนที่:</span>{' '}
                <span className="font-extrabold text-slate-900">{printingBill.semester}</span>
              </div>
              <div>
                <span className="text-slate-500">ชื่อ-นามสกุลผู้เรียน:</span>{' '}
                <span className="font-extrabold text-slate-900">
                  {printingBill.student_name}
                </span>
              </div>
              <div>
                <span className="text-slate-500">รหัสประจำตัวนักเรียน:</span>{' '}
                <span className="font-mono font-bold text-slate-900">
                  {printingBill.student_code}
                </span>
              </div>
              <div>
                <span className="text-slate-500">ระดับชั้น / สาขาวิชา:</span>{' '}
                <span className="font-bold text-slate-900">
                  {printingBill.classroom} ({printingBill.major_name})
                </span>
              </div>
              <div>
                <span className="text-slate-500">ครูที่ปรึกษา:</span>{' '}
                <span className="font-bold text-slate-900">
                  {printingBill.advisor_name}
                </span>
              </div>
            </div>

            <div className="w-full max-w-full overflow-x-auto rounded-xl border border-slate-300">
              <table className="w-full min-w-[460px] text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 font-extrabold text-slate-800">
                    <th className="py-2.5 px-3 text-left">รายการค่าลงทะเบียน / ค่าบำรุงการศึกษา</th>
                    <th className="py-2.5 px-3 text-right">จำนวนเงิน (บาท)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      {printingBill.fee_title}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                      {printingBill.total_due.toLocaleString()}.00
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 text-emerald-800 font-bold">
                      หัก ชำระแล้ว ({printingBill.receipt_no || 'ยังไม่มีใบเสร็จ'})
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                      -{printingBill.amount_paid.toLocaleString()}.00
                    </td>
                  </tr>
                  <tr className="bg-amber-50 font-extrabold text-slate-950">
                    <td className="py-3 px-3">
                      ยอดคงเหลือที่ต้องชำระทั้งสิ้น (กำหนดชำระภายใน {printingBill.due_date})
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-base text-rose-700">
                      ฿{printingBill.balance_remaining.toLocaleString()}.00
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 print:hidden">
              <span className="text-xs text-slate-500">
                สามารถนำใบแจ้งชำระเงินนี้ติดต่อห้องการเงิน หรือสแกนชำระผ่านระบบ Krungthai NEXT
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193f7a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>สั่งพิมพ์ใบแจ้งชำระเงิน (Print / PDF)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintingBill(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
