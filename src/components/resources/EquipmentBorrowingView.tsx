/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบยืม-คืนพัสดุและครุภัณฑ์ (Equipment Borrowing)
 * กลุ่มงานบริหารทรัพยากร — ฟอร์มขอยืมอุปกรณ์โสตฯ/ครุภัณฑ์ พร้อมกำหนดวันส่งคืนและระบบติดตามสถานะการคืน
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Boxes,
  Plus,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Search,
  RotateCcw,
  Package,
  MapPin,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

interface BorrowableEquipmentItem {
  id: string;
  asset_code: string;
  name: string;
  category: 'AV_MEDIA' | 'PHOTO_VIDEO' | 'IT_DEVICE' | 'TOOL_WORKSHOP' | 'EVENT_GEAR';
  category_label: string;
  total_qty: number;
  borrowed_qty: number;
  pending_qty: number;
  available_qty: number;
  unit: string;
  storage_location: string;
  condition_note: string;
}

type EquipmentBorrowStatus = 'PENDING' | 'BORROWED' | 'RETURNED' | 'REJECTED' | 'CANCELLED';

interface EquipmentBorrowRecord {
  id: string;
  borrow_code: string;
  equipment_id: string;
  asset_code: string;
  equipment_name: string;
  category_label: string;
  quantity: number;
  unit: string;
  borrow_date: string;
  due_return_date: string;
  actual_return_date?: string | null;
  location_used: string;
  purpose: string;
  department_name: string;
  borrower_id: string;
  borrower_name: string;
  status: EquipmentBorrowStatus;
  approved_by?: string | null;
  return_condition?: string | null;
  return_verified_by?: string | null;
  is_overdue?: boolean;
  created_at: string;
}

interface EquipmentBorrowingViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

function isoDateOffset(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatThaiShort(isoDate?: string | null): string {
  if (!isoDate) return '-';
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
}

export const EquipmentBorrowingView: React.FC<EquipmentBorrowingViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [catalog, setCatalog] = useState<BorrowableEquipmentItem[]>([]);
  const [borrows, setBorrows] = useState<EquipmentBorrowRecord[]>([]);
  const [canApprove, setCanApprove] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'BORROWED' | 'OVERDUE' | 'RETURNED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [returnTarget, setReturnTarget] = useState<EquipmentBorrowRecord | null>(null);
  const [returnConditionNote, setReturnConditionNote] = useState('สภาพสมบูรณ์ 100% อุปกรณ์ครบชุด');

  // Form states
  const [formEquipmentId, setFormEquipmentId] = useState('');
  const [formQuantity, setFormQuantity] = useState(1);
  const [formBorrowDate, setFormBorrowDate] = useState(() => isoDateOffset(0));
  const [formDueReturnDate, setFormDueReturnDate] = useState(() => isoDateOffset(2));
  const [formLocationUsed, setFormLocationUsed] = useState('');
  const [formPurpose, setFormPurpose] = useState('');

  const fetchEquipmentData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/resource-services/equipment', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลยืม-คืนพัสดุและครุภัณฑ์ได้');
      }
      const nextCatalog: BorrowableEquipmentItem[] = json.data?.catalog || [];
      setCatalog(nextCatalog);
      setBorrows(json.data?.borrows || []);
      setCanApprove(Boolean(json.data?.can_approve));
      setFormEquipmentId((prev) => prev || nextCatalog[0]?.id || '');
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลครุภัณฑ์', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchEquipmentData();
  }, [fetchEquipmentData]);

  const selectedEquipmentItem = useMemo(
    () => catalog.find((item) => item.id === formEquipmentId) || null,
    [catalog, formEquipmentId]
  );

  const summary = useMemo(() => {
    const totalAvailableUnits = catalog.reduce((sum, item) => sum + item.available_qty, 0);
    const activeBorrows = borrows.filter((b) => b.status === 'BORROWED').length;
    const overdueBorrows = borrows.filter((b) => b.is_overdue).length;
    const pendingBorrows = borrows.filter((b) => b.status === 'PENDING').length;
    return { totalAvailableUnits, activeBorrows, overdueBorrows, pendingBorrows };
  }, [catalog, borrows]);

  const filteredBorrows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return borrows.filter((b) => {
      if (statusFilter === 'OVERDUE' && !b.is_overdue) return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'OVERDUE' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.equipment_name.toLowerCase().includes(q) ||
        b.asset_code.toLowerCase().includes(q) ||
        b.borrow_code.toLowerCase().includes(q) ||
        b.borrower_name.toLowerCase().includes(q) ||
        b.location_used.toLowerCase().includes(q)
      );
    });
  }, [borrows, statusFilter, searchQuery]);

  const handleOpenBorrowFor = useCallback((equipmentId?: string) => {
    if (equipmentId) setFormEquipmentId(equipmentId);
    setFormQuantity(1);
    setShowBorrowModal(true);
  }, []);

  const handleSubmitBorrow = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/resource-services/equipment/borrow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            equipment_id: formEquipmentId,
            quantity: Number(formQuantity),
            borrow_date: formBorrowDate,
            due_return_date: formDueReturnDate,
            location_used: formLocationUsed,
            purpose: formPurpose
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถส่งคำขอยืมครุภัณฑ์ได้');
        }
        onShowToast(json.message || 'ส่งคำขอยืมครุภัณฑ์เรียบร้อยแล้ว', 'success');
        setFormLocationUsed('');
        setFormPurpose('');
        setShowBorrowModal(false);
        await fetchEquipmentData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการบันทึกคำขอยืม', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      formEquipmentId,
      formQuantity,
      formBorrowDate,
      formDueReturnDate,
      formLocationUsed,
      formPurpose,
      fetchEquipmentData,
      onShowToast
    ]
  );

  const handleUpdateBorrowStatus = useCallback(
    async (recordId: string, status: EquipmentBorrowStatus, returnCondition?: string) => {
      setActionId(recordId);
      try {
        const res = await fetch(`/api/resource-services/equipment/borrow/${recordId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ status, return_condition: returnCondition })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถอัปเดตสถานะการยืม-คืนได้');
        }
        onShowToast(json.message || 'อัปเดตสถานะเรียบร้อยแล้ว', 'success');
        setReturnTarget(null);
        await fetchEquipmentData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอัปเดตสถานะ', 'error');
      } finally {
        setActionId(null);
      }
    },
    [fetchEquipmentData, onShowToast]
  );

  const renderBorrowStatus = (rec: EquipmentBorrowRecord) => {
    if (rec.is_overdue) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5" /> เกินกำหนดคืน
        </span>
      );
    }
    if (rec.status === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5" /> รออนุมัติจ่าย
        </span>
      );
    }
    if (rec.status === 'BORROWED') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap">
          <Package className="w-3.5 h-3.5" /> กำลังยืมใช้งาน
        </span>
      );
    }
    if (rec.status === 'RETURNED') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" /> ส่งคืนแล้ว
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5" /> {rec.status === 'REJECTED' ? 'ไม่อนุมัติ' : 'ยกเลิก'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            กลุ่มงานบริหารทรัพยากร · งานพัสดุและโสตทัศนศึกษา
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ระบบยืม-คืนพัสดุและครุภัณฑ์ (Equipment Borrowing)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ตรวจสอบยอดคงเหลืออุปกรณ์โสตฯ กล้องถ่ายภาพ เครื่องมือช่าง ส่งคำขอยืมพร้อมกำหนดวันส่งคืน และติดตามการรับคืน
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchEquipmentData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
          <button
            type="button"
            onClick={() => handleOpenBorrowFor()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            ขอยืมอุปกรณ์ / ครุภัณฑ์
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">อุปกรณ์พร้อมให้ยืมในคลัง</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {summary.totalAvailableUnits}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ/ชิ้น</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">คำขอยืมรออนุมัติ</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {summary.pendingBorrows}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">กำลังถูกยืมใช้งาน</p>
          <p className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {summary.activeBorrows}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">เกินกำหนดวันส่งคืน</p>
          <p className="text-2xl font-bold text-rose-700 tabular-nums mt-1">
            {summary.overdueBorrows}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
      </div>

      {/* Equipment Catalog Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900">รายการพัสดุและครุภัณฑ์กลางที่เปิดให้ยืม</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            แสดงยอดคงเหลือแบบเรียลไทม์ หักยอดอัตโนมัติเมื่อจ่ายออกและคืนยอดทันทีเมื่อรับคืน
          </p>
        </div>

        {loading ? (
          <div className="p-5 space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">รหัสครุภัณฑ์</th>
                  <th className="py-3 px-4">รายการอุปกรณ์ / หมวดหมู่</th>
                  <th className="py-3 px-4 whitespace-nowrap">จุดจัดเก็บ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ทั้งหมด</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ถูกยืม</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">คงเหลือพร้อมยืม</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {catalog.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-700 whitespace-nowrap">
                      {item.asset_code}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{item.name}</div>
                      <div className="text-slate-500 mt-0.5">
                        {item.category_label} · {item.condition_note}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{item.storage_location}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-700 whitespace-nowrap">
                      {item.total_qty} {item.unit}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-blue-700 whitespace-nowrap">
                      {item.borrowed_qty} {item.unit}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold whitespace-nowrap">
                      <span className={item.available_qty > 0 ? 'text-emerald-700' : 'text-rose-700'}>
                        {item.available_qty} {item.unit}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={item.available_qty <= 0}
                        onClick={() => handleOpenBorrowFor(item.id)}
                        className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                      >
                        {item.available_qty > 0 ? 'ขอยืมรายการนี้' : 'ยืมหมดแล้ว'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Borrow & Return Tracking Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">ทะเบียนติดตามการยืม-คืนครุภัณฑ์</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ติดตามกำหนดวันส่งคืน รายการเกินกำหนด และบันทึกตรวจรับคืนสภาพอุปกรณ์
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาอุปกรณ์, ผู้ยืม, รหัส..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 w-52 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'ALL', label: 'ทั้งหมด' },
                  { id: 'PENDING', label: 'รออนุมัติ' },
                  { id: 'BORROWED', label: 'กำลังยืม' },
                  { id: 'OVERDUE', label: 'เกินกำหนดคืน' },
                  { id: 'RETURNED', label: 'คืนแล้ว' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredBorrows.length === 0 ? (
          <div className="py-12 text-center">
            <Boxes className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">ไม่พบรายการยืม-คืนในหมวดที่เลือก</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">รหัสใบยืม / ผู้ยืม</th>
                  <th className="py-3 px-4">รายการครุภัณฑ์ & สถานที่นำไปใช้งาน</th>
                  <th className="py-3 px-4 whitespace-nowrap">วันที่ยืม / กำหนดคืน</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะการคืน</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBorrows.map((rec) => {
                  const busy = actionId === rec.id;
                  const isOwner = rec.borrower_id === currentUser.id;
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-800">{rec.borrow_code}</div>
                        <div className="font-semibold text-slate-900 mt-0.5">{rec.borrower_name}</div>
                        <div className="text-slate-500">{rec.department_name}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-slate-900">
                          {rec.equipment_name}{' '}
                          <span className="font-mono text-emerald-800 tabular-nums">
                            ({rec.quantity} {rec.unit})
                          </span>
                        </div>
                        <div className="text-slate-600 mt-0.5 inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          {rec.location_used}
                        </div>
                        <div className="text-slate-500 mt-0.5">{rec.purpose}</div>
                        {rec.return_condition && (
                          <div className="text-emerald-700 mt-1">
                            ผลตรวจรับคืน: {rec.return_condition}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap tabular-nums">
                        <div className="text-slate-700">ยืม: {formatThaiShort(rec.borrow_date)}</div>
                        <div className={rec.is_overdue ? 'text-rose-700 font-bold mt-0.5' : 'text-slate-600 mt-0.5'}>
                          กำหนดคืน: {formatThaiShort(rec.due_return_date)}
                        </div>
                        {rec.actual_return_date && (
                          <div className="text-emerald-700 mt-0.5">
                            คืนจริง: {formatThaiShort(rec.actual_return_date)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {renderBorrowStatus(rec)}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canApprove && rec.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleUpdateBorrowStatus(rec.id, 'BORROWED')}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                              >
                                อนุมัติจ่ายของ
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleUpdateBorrowStatus(rec.id, 'REJECTED')}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                              >
                                ไม่อนุมัติ
                              </button>
                            </>
                          )}
                          {canApprove && rec.status === 'BORROWED' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setReturnTarget(rec);
                                setReturnConditionNote('สภาพสมบูรณ์ 100% อุปกรณ์ครบชุด');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> บันทึกรับคืน
                            </button>
                          )}
                          {!canApprove && isOwner && rec.status === 'PENDING' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUpdateBorrowStatus(rec.id, 'CANCELLED')}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                            >
                              ยกเลิกคำขอ
                            </button>
                          )}
                          {(rec.status === 'RETURNED' || rec.status === 'REJECTED' || rec.status === 'CANCELLED') && (
                            <span className="text-[11px] text-slate-400">ปิดรายการแล้ว</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Borrow Request Modal */}
      {showBorrowModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-slate-900">ฟอร์มขอยืมพัสดุและครุภัณฑ์</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  เลือกอุปกรณ์โสตฯ/ครุภัณฑ์ จำนวน กำหนดวันส่งคืน และสถานที่นำไปใช้งาน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBorrowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitBorrow} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  เลือกพัสดุ / ครุภัณฑ์ที่ต้องการยืม <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={formEquipmentId}
                  onChange={(e) => setFormEquipmentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                >
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id} disabled={item.available_qty <= 0}>
                      {item.asset_code} — {item.name} (คงเหลือ {item.available_qty} {item.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    จำนวน ({selectedEquipmentItem?.unit || 'ชิ้น'}) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, selectedEquipmentItem?.available_qty || 1)}
                    required
                    value={formQuantity}
                    onChange={(e) => setFormQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    วันที่รับของ/ยืม <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formBorrowDate}
                    onChange={(e) => setFormBorrowDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    กำหนดวันส่งคืน <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formDueReturnDate}
                    onChange={(e) => setFormDueReturnDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  สถานที่นำไปใช้งาน <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formLocationUsed}
                  onChange={(e) => setFormLocationUsed(e.target.value)}
                  placeholder="เช่น ห้องปฏิบัติการคอมพิวเตอร์ 2 หรือหอประชุมใหญ่"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  วัตถุประสงค์การใช้งาน <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={formPurpose}
                  onChange={(e) => setFormPurpose(e.target.value)}
                  placeholder="ระบุโครงการหรือกิจกรรมการเรียนการสอนที่ใช้งาน"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowBorrowModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังส่งคำขอยืม...' : 'ยืนยันส่งคำขอยืมพัสดุ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Verification Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                ยืนยันรับคืนครุภัณฑ์ ({returnTarget.borrow_code})
              </h3>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-xs text-slate-600 space-y-1">
                <p className="font-bold text-slate-900">{returnTarget.equipment_name}</p>
                <p>ผู้ยืม: {returnTarget.borrower_name} · จำนวน {returnTarget.quantity} {returnTarget.unit}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  บันทึกสภาพครุภัณฑ์เมื่อตรวจรับคืน
                </label>
                <textarea
                  rows={2}
                  value={returnConditionNote}
                  onChange={(e) => setReturnConditionNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={actionId === returnTarget.id}
                  onClick={() => handleUpdateBorrowStatus(returnTarget.id, 'RETURNED', returnConditionNote)}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  ยืนยันรับคืนเข้าคลัง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
