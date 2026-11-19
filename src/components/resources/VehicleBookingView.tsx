/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบจองยานพาหนะส่วนกลาง (Vehicle Booking)
 * กลุ่มงานบริหารทรัพยากร — แสดงรายการรถราชการและพนักงานขับรถ, ฟอร์มขอใช้รถไปราชการ (ระบุจุดหมาย, วันเวลาไป-กลับ, เลขที่หนังสือขออนุญาต) พร้อมสถานะการอนุมัติ
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Car,
  UserCheck,
  MapPin,
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  RefreshCw,
  Phone,
  Users,
  Search,
  Navigation,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

interface CollegeVehicleItem {
  id: string;
  plate_number: string;
  vehicle_name: string;
  vehicle_type: 'VAN' | 'PICKUP' | 'SUV' | 'BUS';
  seats: number;
  fuel_type: string;
  mileage_km: number;
  default_driver_id: string;
  status: 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE';
}

interface CollegeDriverItem {
  id: string;
  full_name: string;
  phone: string;
  license_type: string;
  status: 'READY' | 'ON_DUTY' | 'OFF_DUTY';
}

type VehicleBookingStatus = 'PENDING' | 'APPROVED' | 'IN_USE' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';

interface VehicleBooking {
  id: string;
  booking_code: string;
  vehicle_id: string;
  vehicle_name: string;
  plate_number: string;
  driver_id: string;
  driver_name: string;
  permit_doc_no: string;
  destination: string;
  purpose: string;
  departure_datetime: string;
  return_datetime: string;
  passenger_count: number;
  department_name: string;
  requester_id: string;
  requester_name: string;
  status: VehicleBookingStatus;
  approved_by?: string | null;
  approved_at?: string | null;
  approval_remark?: string | null;
  created_at: string;
}

interface VehicleBookingViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

function defaultDateTimeLocal(daysOffset: number, hour: string): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}T${hour}`;
}

function formatDateTimeTh(val: string): string {
  if (!val) return '-';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return val.replace('T', ' ');
  return dt.toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const VehicleBookingView: React.FC<VehicleBookingViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [vehicles, setVehicles] = useState<CollegeVehicleItem[]>([]);
  const [drivers, setDrivers] = useState<CollegeDriverItem[]>([]);
  const [bookings, setBookings] = useState<VehicleBooking[]>([]);
  const [canApprove, setCanApprove] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'IN_USE' | 'COMPLETED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRequestModal, setShowRequestModal] = useState(false);

  // Form states
  const [formVehicleId, setFormVehicleId] = useState('');
  const [formDriverId, setFormDriverId] = useState('');
  const [formPermitDocNo, setFormPermitDocNo] = useState('');
  const [formDestination, setFormDestination] = useState('');
  const [formPurpose, setFormPurpose] = useState('');
  const [formDeparture, setFormDeparture] = useState(() => defaultDateTimeLocal(1, '08:00'));
  const [formReturn, setFormReturn] = useState(() => defaultDateTimeLocal(1, '16:30'));
  const [formPassengers, setFormPassengers] = useState(4);

  const fetchVehicleData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/resource-services/vehicles', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลยานพาหนะส่วนกลางได้');
      }
      const nextVehicles: CollegeVehicleItem[] = json.data?.vehicles || [];
      const nextDrivers: CollegeDriverItem[] = json.data?.drivers || [];
      setVehicles(nextVehicles);
      setDrivers(nextDrivers);
      setBookings(json.data?.bookings || []);
      setCanApprove(Boolean(json.data?.can_approve));
      setFormVehicleId((prev) => prev || nextVehicles[0]?.id || '');
      setFormDriverId((prev) => prev || nextVehicles[0]?.default_driver_id || nextDrivers[0]?.id || '');
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลรถราชการ', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchVehicleData();
  }, [fetchVehicleData]);

  const driverMap = useMemo(() => {
    const map = new Map<string, CollegeDriverItem>();
    drivers.forEach((d) => map.set(d.id, d));
    return map;
  }, [drivers]);

  const summary = useMemo(() => {
    return {
      availableVehicles: vehicles.filter((v) => v.status === 'AVAILABLE').length,
      inUseVehicles: vehicles.filter((v) => v.status === 'IN_USE').length,
      readyDrivers: drivers.filter((d) => d.status === 'READY').length,
      pendingRequests: bookings.filter((b) => b.status === 'PENDING').length
    };
  }, [vehicles, drivers, bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.destination.toLowerCase().includes(q) ||
        b.plate_number.toLowerCase().includes(q) ||
        b.permit_doc_no.toLowerCase().includes(q) ||
        b.requester_name.toLowerCase().includes(q) ||
        b.driver_name.toLowerCase().includes(q) ||
        b.booking_code.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  const handleOpenModalForVehicle = useCallback(
    (vehicle?: CollegeVehicleItem) => {
      if (vehicle) {
        setFormVehicleId(vehicle.id);
        setFormDriverId(vehicle.default_driver_id);
      }
      setShowRequestModal(true);
    },
    []
  );

  const handleSubmitRequest = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/resource-services/vehicles/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            vehicle_id: formVehicleId,
            driver_id: formDriverId,
            permit_doc_no: formPermitDocNo,
            destination: formDestination,
            purpose: formPurpose,
            departure_datetime: formDeparture,
            return_datetime: formReturn,
            passenger_count: Number(formPassengers)
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถส่งคำขอใช้รถราชการได้');
        }
        onShowToast(json.message || 'ส่งคำขอใช้รถราชการเรียบร้อยแล้ว', 'success');
        setFormPermitDocNo('');
        setFormDestination('');
        setFormPurpose('');
        setShowRequestModal(false);
        await fetchVehicleData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการส่งคำขอใช้รถ', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      formVehicleId,
      formDriverId,
      formPermitDocNo,
      formDestination,
      formPurpose,
      formDeparture,
      formReturn,
      formPassengers,
      fetchVehicleData,
      onShowToast
    ]
  );

  const handleUpdateStatus = useCallback(
    async (bookingId: string, status: VehicleBookingStatus) => {
      setActionId(bookingId);
      try {
        const res = await fetch(`/api/resource-services/vehicles/bookings/${bookingId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ status })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถอัปเดตสถานะได้');
        }
        onShowToast(json.message || 'อัปเดตสถานะคำขอใช้รถเรียบร้อยแล้ว', 'success');
        await fetchVehicleData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอัปเดตสถานะ', 'error');
      } finally {
        setActionId(null);
      }
    },
    [fetchVehicleData, onShowToast]
  );

  const renderBookingStatus = (status: VehicleBookingStatus) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5" /> รออนุมัติ
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5" /> อนุมัติแล้ว
          </span>
        );
      case 'IN_USE':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap">
            <Navigation className="w-3.5 h-3.5" /> กำลังปฏิบัติภารกิจ
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5" /> กลับถึงวิทยาลัยแล้ว
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap">
            <XCircle className="w-3.5 h-3.5" /> ไม่อนุมัติ
          </span>
        );
      default:
        return <span className="text-xs text-slate-500 whitespace-nowrap">ยกเลิกแล้ว</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            กลุ่มงานบริหารทรัพยากร · งานยานพาหนะส่วนกลางและจัดส่งราชการ
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ระบบจองยานพาหนะส่วนกลาง (Vehicle Booking)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ตรวจสอบรถตู้/รถยนต์ราชการและพนักงานขับรถที่พร้อมปฏิบัติงาน ยื่นคำขอใช้รถไปราชการพร้อมเลขที่หนังสือขออนุญาต
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchVehicleData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
          <button
            type="button"
            onClick={() => handleOpenModalForVehicle()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            ขอใช้รถไปราชการ
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">รถราชการพร้อมใช้งาน</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {summary.availableVehicles}{' '}
            <span className="text-xs font-normal text-slate-500">/ {vehicles.length} คัน</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">กำลังออกปฏิบัติภารกิจ</p>
          <p className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {summary.inUseVehicles}{' '}
            <span className="text-xs font-normal text-slate-500">คัน</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">พนักงานขับรถพร้อมปฏิบัติงาน</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summary.readyDrivers}{' '}
            <span className="text-xs font-normal text-slate-500">/ {drivers.length} คน</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">คำขอใช้รถรออนุมัติ</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {summary.pendingRequests}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
      </div>

      {/* Fleet & Drivers Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Vehicles List */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">รายการรถตู้และรถยนต์ราชการของวิทยาลัยฯ</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงทะเบียนรถ ประเภท ที่นั่ง เลขไมล์สะสม และพนักงานขับรถประจำคัน
            </p>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {vehicles.map((v) => {
                const defaultDrv = driverMap.get(v.default_driver_id);
                return (
                  <div
                    key={v.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-x-2">
                        <span className="font-mono text-xs font-bold text-emerald-800">{v.plate_number}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <h3 className="text-sm font-bold text-slate-900">{v.vehicle_name}</h3>
                      </div>
                      <div className="flex items-center flex-wrap gap-x-2 text-xs text-slate-500 mt-1 tabular-nums">
                        <span>{v.seats} ที่นั่ง</span>
                        <span aria-hidden="true">·</span>
                        <span>{v.fuel_type}</span>
                        <span aria-hidden="true">·</span>
                        <span>เลขไมล์ {v.mileage_km.toLocaleString()} กม.</span>
                      </div>
                      {defaultDrv && (
                        <p className="text-xs text-slate-600 mt-1">
                          พขร. ประจำรถ: <span className="font-semibold">{defaultDrv.full_name}</span> ({defaultDrv.phone})
                        </p>
                      )}
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      {v.status === 'AVAILABLE' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" /> พร้อมใช้งาน
                        </span>
                      ) : v.status === 'IN_USE' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap">
                          <Navigation className="w-3.5 h-3.5" /> ติดภารกิจราชการ
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap">
                          <XCircle className="w-3.5 h-3.5" /> ส่งซ่อมบำรุง
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenModalForVehicle(v)}
                        className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                      >
                        ขอใช้รถคันนี้
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Drivers Directory */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">รายชื่อพนักงานขับรถราชการ</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              สังกัดงานยานพาหนะ กลุ่มงานบริหารทรัพยากร
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {drivers.map((d) => (
              <div key={d.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
                    <p className="text-sm font-semibold text-slate-900 truncate">{d.full_name}</p>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{d.license_type}</p>
                  <p className="text-xs text-slate-500 tabular-nums mt-0.5 inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {d.phone}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap ${
                    d.status === 'READY' ? 'text-emerald-700' : 'text-blue-700'
                  }`}
                >
                  {d.status === 'READY' ? 'พร้อมปฏิบัติงาน' : 'ติดภารกิจขับรถ'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Trip Requests Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">รายการคำขอใช้รถไปราชการและสถานะอนุมัติ</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ตรวจสอบเลขที่หนังสือขออนุญาต จุดหมายปลายทาง วันเวลาเดินทาง และอนุมัติปล่อยรถ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาจุดหมาย, ทะเบียน, เลขหนังสือ..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 w-56 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'ALL', label: 'ทั้งหมด' },
                  { id: 'PENDING', label: 'รออนุมัติ' },
                  { id: 'APPROVED', label: 'อนุมัติแล้ว' },
                  { id: 'IN_USE', label: 'กำลังเดินทาง' },
                  { id: 'COMPLETED', label: 'เสร็จสิ้น' }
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

        {filteredBookings.length === 0 ? (
          <div className="py-12 text-center">
            <Car className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">ยังไม่มีรายการขอใช้รถในหมวดที่เลือก</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">รหัส / เลขที่หนังสือ</th>
                  <th className="py-3 px-4">จุดหมายปลายทาง & ภารกิจราชการ</th>
                  <th className="py-3 px-4 whitespace-nowrap">รถราชการ / พขร.</th>
                  <th className="py-3 px-4 whitespace-nowrap">วันเวลาไป-กลับ</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBookings.map((b) => {
                  const busy = actionId === b.id;
                  const isOwner = b.requester_id === currentUser.id;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-800">{b.booking_code}</div>
                        <div className="text-emerald-800 font-semibold mt-0.5 inline-flex items-center gap-1">
                          <FileText className="w-3 h-3" /> {b.permit_doc_no}
                        </div>
                        <div className="text-slate-500 mt-0.5">{b.requester_name}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-slate-900 inline-flex items-start gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                          <span>{b.destination}</span>
                        </div>
                        <p className="text-slate-600 mt-1">{b.purpose}</p>
                        <p className="text-slate-500 mt-0.5 tabular-nums">
                          {b.department_name} · ผู้โดยสาร {b.passenger_count} คน
                        </p>
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-800">{b.plate_number}</div>
                        <div className="text-slate-600 mt-0.5">{b.driver_name}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap tabular-nums text-slate-700">
                        <div>ไป: {formatDateTimeTh(b.departure_datetime)}</div>
                        <div className="text-slate-500 mt-0.5">กลับ: {formatDateTimeTh(b.return_datetime)}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {renderBookingStatus(b.status)}
                        {b.approved_by && (
                          <div className="text-[11px] text-slate-400 mt-0.5">โดย {b.approved_by}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canApprove && b.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleUpdateStatus(b.id, 'APPROVED')}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                              >
                                อนุมัติ
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleUpdateStatus(b.id, 'REJECTED')}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                              >
                                ไม่อนุมัติ
                              </button>
                            </>
                          )}
                          {canApprove && b.status === 'APPROVED' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUpdateStatus(b.id, 'IN_USE')}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                            >
                              ปล่อยรถออกเดินทาง
                            </button>
                          )}
                          {canApprove && b.status === 'IN_USE' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUpdateStatus(b.id, 'COMPLETED')}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
                            >
                              รับรถกลับคืน
                            </button>
                          )}
                          {!canApprove && isOwner && b.status === 'PENDING' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUpdateStatus(b.id, 'CANCELLED')}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          )}
                          {(b.status === 'COMPLETED' || b.status === 'REJECTED' || b.status === 'CANCELLED') && (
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

      {/* Request Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-slate-900">ฟอร์มขอใช้รถไปราชการ</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ระบุจุดหมายปลายทาง วันเวลาไป-กลับ และเลขที่หนังสือขออนุญาตไปราชการ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRequestModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRequest} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เลือกยานพาหนะส่วนกลาง <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={formVehicleId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setFormVehicleId(nextId);
                      const v = vehicles.find((x) => x.id === nextId);
                      if (v) setFormDriverId(v.default_driver_id);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.plate_number} — {v.vehicle_name} ({v.seats} ที่นั่ง)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    พนักงานขับรถที่ขอรับบริการ
                  </label>
                  <select
                    value={formDriverId}
                    onChange={(e) => setFormDriverId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  >
                    {drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.full_name} ({d.phone})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เลขที่หนังสือขออนุญาตไปราชการ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formPermitDocNo}
                    onChange={(e) => setFormPermitDocNo(e.target.value)}
                    placeholder="เช่น รย 0614/ว 165"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    สถานที่ / จุดหมายปลายทาง <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formDestination}
                    onChange={(e) => setFormDestination(e.target.value)}
                    placeholder="เช่น สำนักงานคณะกรรมการการอาชีวศึกษา กรุงเทพมหานคร"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    วัตถุประสงค์ / รายละเอียดภารกิจราชการ <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={formPurpose}
                    onChange={(e) => setFormPurpose(e.target.value)}
                    placeholder="ระบุรายละเอียดการไปราชการหรือการนำนักเรียนเข้าร่วมกิจกรรม"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    วันเวลาออกเดินทาง <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formDeparture}
                    onChange={(e) => setFormDeparture(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    วันเวลากลับถึงวิทยาลัยฯ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formReturn}
                    onChange={(e) => setFormReturn(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    จำนวนผู้ร่วมเดินทาง (คน) <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <Users className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={1}
                      max={45}
                      required
                      value={formPassengers}
                      onChange={(e) => setFormPassengers(Number(e.target.value))}
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังส่งคำขอ...' : 'ส่งคำขอใช้รถไปราชการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
