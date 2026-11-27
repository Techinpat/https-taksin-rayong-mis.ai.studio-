/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบบริหารจัดการรถยนต์ส่วนกลาง (ใบขออนุญาตใช้รถยนต์ส่วนกลาง / รถรับรอง)
 * เชื่อมต่อสิทธิ์ผู้ใช้งานแบบ Single Sign-On (SSO) จากระบบหลักอัตโนมัติ
 * ผสานการทำงานร่วมกับฐานข้อมูลหลัก (/api/resource-services/vehicles) โดยไม่มีแถบ Header ซ้อน 2 ชั้น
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
  RefreshCw,
  Phone,
  Mail,
  Users,
  Search,
  Navigation,
  Printer,
  Send,
  ShieldCheck,
  Calendar,
  Building2,
  Briefcase,
  BadgeCheck,
  ExternalLink,
  Upload,
  Sparkles,
  X,
  FolderKanban
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import type { Department } from '../types/schema.ts';
import type { ExternalAppModuleItem } from './external/ExternalModulesManagerView.tsx';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../constants/brandingAssets.ts';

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

type VehicleBookingStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'IN_USE'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED';

interface VehicleBookingItem {
  id: string;
  booking_code: string;
  request_type?: 'OFFICIAL_VEHICLE' | 'VIP_COURTESY_CAR';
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
  passenger_names?: string[];
  department_name: string;
  requester_id: string;
  requester_name: string;
  requester_position?: string;
  requester_email?: string;
  requester_phone?: string;
  status: VehicleBookingStatus;
  approved_by?: string | null;
  approved_at?: string | null;
  approval_remark?: string | null;
  created_at: string;
}

export interface CentralVehicleManagementViewProps {
  currentUser: EnrichedAuthUser;
  departments: Department[];
  externalModule?: ExternalAppModuleItem;
  onManageExternalModules?: () => void;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

function getTodayDateString(daysOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatThaiDateOnly(dateInput: string): string {
  if (!dateInput) return '-';
  const raw = dateInput.includes('T') ? dateInput.split('T')[0] : dateInput;
  const dt = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function formatThaiDateTimeShort(val: string): string {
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

function formatTime24(val: string, fallback: string): string {
  const cleaned = val.trim().replace(/[^0-9:]/g, '');
  const parts = cleaned.split(':');
  if (parts.length >= 2) {
    const h = Math.min(23, Math.max(0, Number(parts[0]) || 0));
    const m = Math.min(59, Math.max(0, Number(parts[1]) || 0));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  if (/^\d{4}$/.test(cleaned)) {
    const h = Math.min(23, Number(cleaned.slice(0, 2)));
    const m = Math.min(59, Number(cleaned.slice(2, 4)));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return fallback;
}

export const CentralVehicleManagementView: React.FC<CentralVehicleManagementViewProps> = ({
  currentUser,
  departments,
  externalModule,
  onManageExternalModules,
  onShowToast
}) => {
  // ===== React Hooks strictly placed unconditionally at the very top =====
  const [activeSubTab, setActiveSubTab] = useState<'FORM' | 'TRACKING' | 'APPROVAL' | 'FLEET'>('FORM');
  const [vehicles, setVehicles] = useState<CollegeVehicleItem[]>([]);
  const [drivers, setDrivers] = useState<CollegeDriverItem[]>([]);
  const [bookings, setBookings] = useState<VehicleBookingItem[]>([]);
  const [canApprove, setCanApprove] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [actionBookingId, setActionBookingId] = useState<string | null>(null);

  // Derived Single Sign-On profile from active system user
  const resolvedDepartmentName = useMemo(() => {
    if (currentUser.department?.name_th) return currentUser.department.name_th;
    const matched = departments.find((d) => d.id === currentUser.department_id);
    if (matched?.name_th) return matched.name_th;
    return 'กลุ่มงานบริหารทั่วไป';
  }, [currentUser.department, currentUser.department_id, departments]);

  const resolvedPositionTitle = useMemo(() => {
    if (currentUser.position_title && currentUser.position_title.trim()) {
      return currentUser.position_title.trim();
    }
    if (currentUser.role?.name_th && currentUser.role.name_th.trim()) {
      return currentUser.role.name_th.trim();
    }
    return 'บุคลากรวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง';
  }, [currentUser.position_title, currentUser.role?.name_th]);

  // Section 1: Applicant SSO fields
  const [requestType, setRequestType] = useState<'OFFICIAL_VEHICLE' | 'VIP_COURTESY_CAR'>('OFFICIAL_VEHICLE');
  const [applicantName, setApplicantName] = useState<string>(() => currentUser.full_name || '');
  const [positionTitle, setPositionTitle] = useState<string>(() => resolvedPositionTitle);
  const [departmentName, setDepartmentName] = useState<string>(() => resolvedDepartmentName);
  const [phone, setPhone] = useState<string>(() => currentUser.phone || '');
  const [applicantEmail, setApplicantEmail] = useState<string>(() => currentUser.email || '');

  // Section 2: Trip & passengers fields
  const [permitDocNo, setPermitDocNo] = useState<string>('');
  const [destination, setDestination] = useState<string>('');
  const [purpose, setPurpose] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(() => getTodayDateString(1));
  const [endDate, setEndDate] = useState<string>(() => getTodayDateString(1));
  const [startTime, setStartTime] = useState<string>('08:30');
  const [endTime, setEndTime] = useState<string>('16:30');
  const [passengerCount, setPassengerCount] = useState<number>(1);
  const [passengerNamesText, setPassengerNamesText] = useState<string>('');

  // Section 3: Vehicle selection
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('AUTO_ASSIGN');
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');

  // Tracking, filter & print state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | VehicleBookingStatus>('ALL');
  const [printBooking, setPrintBooking] = useState<VehicleBookingItem | null>(null);
  const [approvalVehicleOverrides, setApprovalVehicleOverrides] = useState<Record<string, string>>({});
  const [approvalDriverOverrides, setApprovalDriverOverrides] = useState<Record<string, string>>({});

  // Sync SSO applicant fields whenever logged-in user or department changes
  useEffect(() => {
    setApplicantName(currentUser.full_name || '');
    setPositionTitle(resolvedPositionTitle);
    setDepartmentName(resolvedDepartmentName);
    setApplicantEmail(currentUser.email || '');
    if (currentUser.phone) {
      setPhone(currentUser.phone);
    }
  }, [
    currentUser.id,
    currentUser.full_name,
    currentUser.email,
    currentUser.phone,
    resolvedPositionTitle,
    resolvedDepartmentName
  ]);

  const fetchVehicleData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/resource-services/vehicles', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลระบบบริหารจัดการรถยนต์ส่วนกลางได้');
      }
      setVehicles(json.data?.vehicles || []);
      setDrivers(json.data?.drivers || []);
      setBookings(json.data?.bookings || []);
      setCanApprove(Boolean(json.data?.can_approve));
    } catch (err: any) {
      onShowToast?.(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลยานพาหนะ', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    void fetchVehicleData();
  }, [fetchVehicleData]);

  const handleResetSsoProfile = useCallback(() => {
    setApplicantName(currentUser.full_name || '');
    setPositionTitle(resolvedPositionTitle);
    setDepartmentName(resolvedDepartmentName);
    setApplicantEmail(currentUser.email || '');
    setPhone(currentUser.phone || '');
    onShowToast?.('ดึงข้อมูลผู้ขออนุญาตจากบัญชีระบบหลัก (SSO) เรียบร้อยแล้ว', 'success');
  }, [
    currentUser.full_name,
    currentUser.email,
    currentUser.phone,
    resolvedPositionTitle,
    resolvedDepartmentName,
    onShowToast
  ]);

  const handlePassengerFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l && !/^ลำดับ|^รายชื่อ|^no\.?/i.test(l));
        if (lines.length === 0) {
          onShowToast?.('ไม่พบรายชื่อในไฟล์ที่อัปโหลด', 'error');
          return;
        }
        setPassengerNamesText(lines.join('\n'));
        setPassengerCount(Math.max(1, lines.length));
        onShowToast?.(`นำเข้ารายชื่อผู้ร่วมเดินทาง ${lines.length} คนเรียบร้อยแล้ว`, 'success');
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    },
    [onShowToast]
  );

  const handleSubmitForm = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const sTime = formatTime24(startTime, '08:30');
      const eTime = formatTime24(endTime, '16:30');
      const departureDatetime = `${startDate}T${sTime}`;
      const returnDatetime = `${endDate}T${eTime}`;

      if (!applicantName.trim() || !positionTitle.trim() || !departmentName.trim()) {
        onShowToast?.('กรุณากรอกข้อมูลผู้ขออนุญาตให้ครบถ้วน', 'error');
        return;
      }
      if (!destination.trim() || !purpose.trim()) {
        onShowToast?.('กรุณาระบุสถานที่ไปราชการและวัตถุประสงค์', 'error');
        return;
      }
      if (departureDatetime >= returnDatetime) {
        onShowToast?.('วันและเวลาสิ้นสุดต้องมากกว่าวันและเวลาเริ่มต้นเดินทาง', 'error');
        return;
      }

      setSubmitting(true);
      try {
        const passengerNames = passengerNamesText
          .split(/\r?\n|,/)
          .map((s) => s.trim())
          .filter(Boolean);

        const res = await fetch('/api/resource-services/vehicles/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            request_type: requestType,
            vehicle_id: selectedVehicleId,
            driver_id: selectedDriverId,
            permit_doc_no: permitDocNo.trim() || 'ขออนุญาตใช้รถผ่านระบบกลาง MIS',
            destination: destination.trim(),
            purpose: purpose.trim(),
            departure_datetime: departureDatetime,
            return_datetime: returnDatetime,
            passenger_count: Number(passengerCount) || 1,
            passenger_names: passengerNames,
            requester_name: applicantName.trim(),
            requester_position: positionTitle.trim(),
            department_name: departmentName.trim(),
            requester_email: applicantEmail.trim(),
            requester_phone: phone.trim()
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถยื่นคำขออนุญาตใช้รถยนต์ส่วนกลางได้');
        }
        onShowToast?.(json.message || 'ส่งคำขออนุญาตใช้รถยนต์ส่วนกลางเรียบร้อยแล้ว', 'success');
        setPermitDocNo('');
        setDestination('');
        setPurpose('');
        setPassengerNamesText('');
        setPassengerCount(1);
        await fetchVehicleData();
        setActiveSubTab('TRACKING');
        if (json.data) {
          setPrintBooking(json.data as VehicleBookingItem);
        }
      } catch (err: any) {
        onShowToast?.(err?.message || 'เกิดข้อผิดพลาดในการส่งคำขอ', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      applicantName,
      positionTitle,
      departmentName,
      applicantEmail,
      phone,
      requestType,
      selectedVehicleId,
      selectedDriverId,
      permitDocNo,
      destination,
      purpose,
      startDate,
      endDate,
      startTime,
      endTime,
      passengerCount,
      passengerNamesText,
      fetchVehicleData,
      onShowToast
    ]
  );

  const handleUpdateBookingStatus = useCallback(
    async (bookingId: string, nextStatus: VehicleBookingStatus) => {
      setActionBookingId(bookingId);
      try {
        const overrideVehicle = approvalVehicleOverrides[bookingId];
        const overrideDriver = approvalDriverOverrides[bookingId];
        const res = await fetch(`/api/resource-services/vehicles/bookings/${bookingId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            status: nextStatus,
            vehicle_id: overrideVehicle || undefined,
            driver_id: overrideDriver || undefined
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถอัปเดตสถานะคำขอได้');
        }
        onShowToast?.(json.message || 'อัปเดตสถานะคำขอใช้รถเรียบร้อยแล้ว', 'success');
        await fetchVehicleData();
      } catch (err: any) {
        onShowToast?.(err?.message || 'เกิดข้อผิดพลาดในการอัปเดตสถานะ', 'error');
      } finally {
        setActionBookingId(null);
      }
    },
    [approvalVehicleOverrides, approvalDriverOverrides, fetchVehicleData, onShowToast]
  );

  const summary = useMemo(() => {
    return {
      totalBookings: bookings.length,
      pendingCount: bookings.filter((b) => b.status === 'PENDING').length,
      inUseCount: bookings.filter((b) => b.status === 'IN_USE').length,
      availableVehicles: vehicles.filter((v) => v.status === 'AVAILABLE').length,
      readyDrivers: drivers.filter((d) => d.status === 'READY').length
    };
  }, [bookings, vehicles, drivers]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.booking_code.toLowerCase().includes(q) ||
        b.requester_name.toLowerCase().includes(q) ||
        b.department_name.toLowerCase().includes(q) ||
        b.destination.toLowerCase().includes(q) ||
        b.purpose.toLowerCase().includes(q) ||
        b.plate_number.toLowerCase().includes(q) ||
        b.permit_doc_no.toLowerCase().includes(q)
      );
    });
  }, [bookings, searchQuery, statusFilter]);

  const externalGasSsoUrl = useMemo(() => {
    if (!externalModule?.target_url) return '';
    try {
      const u = new URL(externalModule.target_url);
      u.searchParams.set('embed', '1');
      u.searchParams.set('sso', '1');
      u.searchParams.set('applicantName', applicantName);
      u.searchParams.set('position', positionTitle);
      u.searchParams.set('department', departmentName);
      if (applicantEmail) u.searchParams.set('email', applicantEmail);
      return u.toString();
    } catch {
      return externalModule.target_url;
    }
  }, [externalModule?.target_url, applicantName, positionTitle, departmentName, applicantEmail]);

  const renderStatusBadge = (status: VehicleBookingStatus) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5" /> รอพิจารณาอนุมัติ
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5" /> อนุมัติแล้ว
          </span>
        );
      case 'IN_USE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 whitespace-nowrap">
            <Navigation className="w-3.5 h-3.5" /> กำลังปฏิบัติภารกิจ
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5" /> เสร็จสิ้นภารกิจ
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
            <XCircle className="w-3.5 h-3.5" /> ไม่อนุมัติ
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200 whitespace-nowrap">
            ยกเลิกคำขอ
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Integrated Module Header (No duplicate college logo / no separate login button) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#0F2C59] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Car className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-500">
                  กลุ่มงานบริหารทรัพยากร · งานยานพาหนะส่วนกลาง
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>เชื่อมต่อ Single Sign-On ({currentUser.full_name})</span>
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-1">
                ระบบบริหารจัดการรถยนต์ส่วนกลาง (ใบขออนุญาตใช้รถยนต์ส่วนกลาง / รถรับรอง)
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                ยื่นคำขออนุญาตใช้รถราชการ ติดตามสถานะ พิจารณาอนุมัติจัดสรรรถ และพิมพ์ใบขออนุญาตขนาด A4 ด้วยสิทธิ์ผู้ใช้งานระบบหลักโดยตรง
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchVehicleData()}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรชข้อมูล</span>
            </button>

            {externalGasSsoUrl && (
              <a
                href={externalGasSsoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer"
                title="เปิดระบบ Google Apps Script ภายนอกในแท็บใหม่"
              >
                <ExternalLink className="w-3.5 h-3.5 text-blue-700" />
                <span>เปิดระบบภายนอก (แท็บใหม่)</span>
              </a>
            )}

            {onManageExternalModules && (
              <button
                type="button"
                onClick={onManageExternalModules}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <FolderKanban className="w-3.5 h-3.5 text-amber-700" />
                <span>ตั้งค่าลิงก์ภายนอก</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSubTab('FORM')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
                activeSubTab === 'FORM'
                  ? 'bg-[#0F2C59] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>ยื่นคำขออนุญาตใช้รถ</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('TRACKING')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
                activeSubTab === 'TRACKING'
                  ? 'bg-[#0F2C59] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>ติดตามและพิมพ์คำขอ ({summary.totalBookings})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('APPROVAL')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
                activeSubTab === 'APPROVAL'
                  ? 'bg-[#0F2C59] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>พิจารณาอนุมัติ / จัดสรรรถ</span>
              {summary.pendingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-amber-400 text-slate-900 font-extrabold">
                  {summary.pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('FLEET')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer ${
                activeSubTab === 'FLEET'
                  ? 'bg-[#0F2C59] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Car className="w-4 h-4" />
              <span>สถานะรถและพนักงานขับรถ ({summary.availableVehicles}/{vehicles.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
            <span>รถพร้อมใช้: <b className="text-emerald-700 tabular-nums">{summary.availableVehicles}</b> คัน</span>
            <span>•</span>
            <span>กำลังปฏิบัติภารกิจ: <b className="text-blue-700 tabular-nums">{summary.inUseCount}</b> คัน</span>
            <span>•</span>
            <span>พขร. พร้อม: <b className="text-slate-900 tabular-nums">{summary.readyDrivers}</b> คน</span>
          </div>
        </div>
      </div>

      {/* TAB 1: FORM (ใบขออนุญาตใช้รถยนต์ส่วนกลาง / รถรับรอง) */}
      {activeSubTab === 'FORM' && (
        <form onSubmit={handleSubmitForm} className="space-y-6 print:hidden">
          {/* Request Type Banner (Clean integrated card — no duplicate header or login button) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  แบบฟอร์มใบขออนุญาตใช้รถยนต์ส่วนกลาง / รถรับรอง
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  เลือกประเภทยานพาหนะที่ต้องการขอรับบริการและตรวจสอบข้อมูลผู้ขออนุญาตที่เชื่อมต่อจากบัญชีหลัก
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 self-start">
                <button
                  type="button"
                  onClick={() => setRequestType('OFFICIAL_VEHICLE')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    requestType === 'OFFICIAL_VEHICLE'
                      ? 'bg-white text-[#0F2C59] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  รถยนต์ส่วนกลาง (ไปราชการ)
                </button>
                <button
                  type="button"
                  onClick={() => setRequestType('VIP_COURTESY_CAR')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    requestType === 'VIP_COURTESY_CAR'
                      ? 'bg-white text-[#0F2C59] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  รถรับรอง (ผู้บริหาร / แขกพิเศษ)
                </button>
              </div>
            </div>
          </div>

          {/* Section 1: ข้อมูลผู้ขออนุญาต (Auto-populated via Single Sign-On) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-lg shrink-0">
                  1
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">ข้อมูลผู้ขออนุญาต</h3>
                  <p className="text-xs text-slate-500">
                    ดึงข้อมูล ชื่อ-นามสกุล ตำแหน่ง สังกัด และอีเมลจากผู้ใช้งานระบบหลักปัจจุบันให้อัตโนมัติ (Single Sign-On)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>ซิงค์ข้อมูลบัญชีหลักแล้ว</span>
                </span>
                <button
                  type="button"
                  onClick={handleResetSsoProfile}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                >
                  ดึงข้อมูลบัญชีหลักอีกครั้ง
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ชื่อ-นามสกุล ผู้ขออนุญาต <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="ระบุชื่อ-นามสกุล ผู้ขออนุญาต"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm font-semibold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ตำแหน่ง <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={positionTitle}
                    onChange={(e) => setPositionTitle(e.target.value)}
                    placeholder="เช่น ครู, เจ้าหน้าที่บริหารงานทั่วไป"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm font-semibold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  สังกัด (ฝ่าย / กลุ่มงาน / แผนกวิชา) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={departmentName}
                    onChange={(e) => setDepartmentName(e.target.value)}
                    placeholder="เช่น กลุ่มงานบริหารทรัพยากร, กลุ่มงานวิชาการ"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm font-semibold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  เบอร์โทรศัพท์ติดต่อ
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08x-xxx-xxxx"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  อีเมลสำหรับรับผลการอนุมัติและเอกสาร
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={applicantEmail}
                    onChange={(e) => setApplicantEmail(e.target.value)}
                    placeholder="yourname@trct.ac.th"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/70 focus:bg-white focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm font-semibold text-slate-900"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: วัตถุประสงค์และสถานที่ไปราชการ */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-6">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-lg shrink-0">
                2
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  วัตถุประสงค์และสถานที่ไปราชการ
                </h3>
                <p className="text-xs text-slate-500">
                  ระบุสถานที่ไปราชการ วัตถุประสงค์ วันเวลาไป-กลับ และรายชื่อผู้ร่วมเดินทาง
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    เพื่อไปราชการ ณ (สถานที่) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <textarea
                      rows={2}
                      required
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="ระบุสถานที่ปลายทางและจังหวัด เช่น องค์การบริหารส่วนจังหวัดระยอง, ศูนย์ราชการจังหวัดระยอง"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    เลขที่หนังสือขออนุญาต (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    value={permitDocNo}
                    onChange={(e) => setPermitDocNo(e.target.value)}
                    placeholder="เช่น รย 0614/ว 165"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 text-sm"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    เว้นว่างได้หากขอใช้รถเร่งด่วนภายในวิทยาลัยฯ
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ราชการเกี่ยวกับเรื่อง <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="ระบุวัตถุประสงค์ของภารกิจ เช่น นำนักเรียนนักศึกษาเข้าร่วมแข่งขันทักษะวิชาชีพ, ส่งเอกสารงบประมาณ"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    วันที่เริ่มเดินทาง <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                  <p className="text-[11px] font-semibold text-blue-800 mt-1">
                    {formatThaiDateOnly(startDate)}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    วันที่สิ้นสุด <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                  <p className="text-[11px] font-semibold text-blue-800 mt-1">
                    {formatThaiDateOnly(endDate)}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    เวลาเริ่มต้น (24 ชม.) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    onBlur={(e) => setStartTime(formatTime24(e.target.value, '08:30'))}
                    placeholder="08:30"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    เวลาสิ้นสุด (24 ชม.) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    onBlur={(e) => setEndTime(formatTime24(e.target.value, '16:30'))}
                    placeholder="16:30"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    จำนวนผู้นั่งไปในครั้งนี้ (คน) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Users className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={passengerCount}
                      onChange={(e) => setPassengerCount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 tabular-nums"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      รายชื่อผู้ร่วมเดินทาง (พิมพ์ 1 ชื่อต่อบรรทัด หรืออัปโหลดไฟล์ CSV/TXT)
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>นำเข้าจากไฟล์ (.csv / .txt)</span>
                      <input
                        type="file"
                        accept=".csv,.txt"
                        onChange={handlePassengerFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    value={passengerNamesText}
                    onChange={(e) => setPassengerNamesText(e.target.value)}
                    placeholder="เช่น&#10;1. นายสมชาย ใจดี&#10;2. นางสาววิภา สุขสันต์"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: เลือกยานพาหนะและพนักงานขับรถ */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-7">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-6">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-lg shrink-0">
                3
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  เลือกยานพาหนะส่วนกลาง / รถรับรอง
                </h3>
                <p className="text-xs text-slate-500">
                  ระบุคันรถที่ต้องการหรือให้กลุ่มงานบริหารทรัพยากรจัดสรรให้เหมาะสมกับจำนวนผู้เดินทาง
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ยานพาหนะที่ขออนุญาตใช้
                </label>
                <select
                  value={selectedVehicleId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedVehicleId(nextId);
                    const found = vehicles.find((v) => v.id === nextId);
                    if (found) setSelectedDriverId(found.default_driver_id);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 bg-white"
                >
                  <option value="AUTO_ASSIGN">
                    ให้เจ้าหน้าที่จัดสรรรถให้เหมาะสมโดยอัตโนมัติ (แนะนำ)
                  </option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id} disabled={v.status === 'MAINTENANCE'}>
                      {v.plate_number} — {v.vehicle_name} ({v.seats} ที่นั่ง){' '}
                      {v.status === 'IN_USE'
                        ? '[กำลังใช้งาน]'
                        : v.status === 'MAINTENANCE'
                        ? '[ซ่อมบำรุง]'
                        : '[พร้อมใช้]'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  พนักงานขับรถ (ถ้าต้องการระบุ)
                </label>
                <select
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
                >
                  <option value="">ตามการจัดสรรของงานยานพาหนะ / พขร. ประจำรถ</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} ({d.phone})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-xs text-slate-500">
                ผู้ยื่นคำขอ: <b className="text-slate-900">{applicantName}</b> ({departmentName})
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#0F2C59] hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Send className="w-4 h-4 text-amber-300" />
                <span>{submitting ? 'กำลังส่งคำขออนุญาต...' : 'ส่งคำขออนุญาตใช้รถยนต์ส่วนกลาง'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2 & TAB 3: TRACKING / APPROVAL */}
      {(activeSubTab === 'TRACKING' || activeSubTab === 'APPROVAL') && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5 print:hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                {activeSubTab === 'APPROVAL'
                  ? 'พิจารณาอนุมัติคำขอและจัดสรรรถยนต์ส่วนกลาง'
                  : 'ติดตามคำขออนุญาตใช้รถยนต์ส่วนกลาง / รถรับรอง'}
              </h2>
              <p className="text-xs text-slate-500">
                {activeSubTab === 'APPROVAL'
                  ? canApprove
                    ? 'เลือกคันรถและพนักงานขับรถแล้วกดอนุมัติ ปล่อยรถ หรือบันทึกเสร็จสิ้นภารกิจ'
                    : 'ดูสถานะการพิจารณาอนุมัติคำขอใช้รถของหน่วยงาน (สิทธิ์อนุมัติสงวนสำหรับผู้บริหารและกลุ่มงานบริหารทรัพยากร)'
                  : 'ค้นหาคำขอ ตรวจสอบสถานะ และสั่งพิมพ์ใบขออนุญาตใช้รถยนต์ส่วนกลาง (A4)'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหารหัส / ผู้ขอ / ทะเบียนรถ / สถานที่"
                  className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-64"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | VehicleBookingStatus)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="ALL">ทุกสถานะ</option>
                <option value="PENDING">รออนุมัติ</option>
                <option value="APPROVED">อนุมัติแล้ว</option>
                <option value="IN_USE">กำลังปฏิบัติภารกิจ</option>
                <option value="COMPLETED">เสร็จสิ้นภารกิจ</option>
                <option value="REJECTED">ไม่อนุมัติ</option>
              </select>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl text-slate-500 text-sm">
              ไม่พบรายการคำขออนุญาตใช้รถยนต์ส่วนกลางที่ตรงกับเงื่อนไข
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((b) => {
                const isMine = b.requester_id === currentUser.id;
                const isBusy = actionBookingId === b.id;
                return (
                  <div
                    key={b.id}
                    className="border border-slate-200 rounded-2xl p-4 hover:border-blue-300 transition bg-slate-50/40"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#0F2C59] text-white text-xs font-bold tabular-nums">
                            {b.booking_code}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold">
                            {b.request_type === 'VIP_COURTESY_CAR' ? 'รถรับรอง' : 'รถยนต์ส่วนกลาง'}
                          </span>
                          {renderStatusBadge(b.status)}
                          <span className="text-xs text-slate-500 font-medium">
                            เลขที่หนังสือ: <b className="text-slate-800">{b.permit_doc_no}</b>
                          </span>
                        </div>

                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                          ไปราชการ ณ {b.destination}
                        </h3>
                        <p className="text-xs text-slate-600">{b.purpose}</p>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 pt-1">
                          <span>
                            <b className="text-slate-800">ผู้ขออนุญาต:</b> {b.requester_name}
                            {b.requester_position ? ` (${b.requester_position})` : ''} • {b.department_name}
                          </span>
                          <span>
                            <b className="text-slate-800">วันเวลาไป-กลับ:</b>{' '}
                            {formatThaiDateTimeShort(b.departure_datetime)} –{' '}
                            {formatThaiDateTimeShort(b.return_datetime)}
                          </span>
                          <span>
                            <b className="text-slate-800">ผู้โดยสาร:</b> {b.passenger_count} คน
                          </span>
                          <span>
                            <b className="text-slate-800">รถ/พขร.:</b> {b.plate_number} ({b.driver_name})
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPrintBooking(b)}
                          className="px-3 py-2 rounded-xl bg-white hover:bg-blue-50 text-[#0F2C59] border border-slate-300 hover:border-blue-300 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>พิมพ์ใบขอใช้รถ (A4)</span>
                        </button>

                        {isMine && b.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUpdateBookingStatus(b.id, 'CANCELLED')}
                            className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition cursor-pointer"
                          >
                            ยกเลิกคำขอ
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Approval controls */}
                    {activeSubTab === 'APPROVAL' && canApprove && ['PENDING', 'APPROVED', 'IN_USE'].includes(b.status) && (
                      <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-3">
                        {b.status === 'PENDING' && (
                          <div className="flex flex-wrap items-center gap-2 flex-1">
                            <select
                              value={approvalVehicleOverrides[b.id] || (b.vehicle_id === 'PENDING_ASSIGNMENT' ? '' : b.vehicle_id)}
                              onChange={(e) =>
                                setApprovalVehicleOverrides((prev) => ({ ...prev, [b.id]: e.target.value }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            >
                              <option value="">-- คงรถเดิม ({b.plate_number}) --</option>
                              {vehicles.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.plate_number} - {v.vehicle_name}
                                </option>
                              ))}
                            </select>

                            <select
                              value={approvalDriverOverrides[b.id] || (b.driver_id === 'PENDING_DRIVER' ? '' : b.driver_id)}
                              onChange={(e) =>
                                setApprovalDriverOverrides((prev) => ({ ...prev, [b.id]: e.target.value }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            >
                              <option value="">-- คง พขร. เดิม ({b.driver_name}) --</option>
                              {drivers.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.full_name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                          {b.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleUpdateBookingStatus(b.id, 'APPROVED')}
                                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                              >
                                อนุมัติใช้รถ
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleUpdateBookingStatus(b.id, 'REJECTED')}
                                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                              >
                                ไม่อนุมัติ
                              </button>
                            </>
                          )}
                          {b.status === 'APPROVED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateBookingStatus(b.id, 'IN_USE')}
                              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                            >
                              ปล่อยรถออกปฏิบัติภารกิจ
                            </button>
                          )}
                          {b.status === 'IN_USE' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateBookingStatus(b.id, 'COMPLETED')}
                              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
                            >
                              บันทึกกลับถึงวิทยาลัยฯ
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: FLEET & DRIVERS */}
      {activeSubTab === 'FLEET' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              ยานพาหนะส่วนกลางและรถรับรอง ({vehicles.length} คัน)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {vehicles.map((v) => (
                <div key={v.id} className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#0F2C59] text-white text-xs font-extrabold">
                      {v.plate_number}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        v.status === 'AVAILABLE'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : v.status === 'IN_USE'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {v.status === 'AVAILABLE' ? 'พร้อมใช้งาน' : v.status === 'IN_USE' ? 'กำลังปฏิบัติภารกิจ' : 'ซ่อมบำรุง'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{v.vehicle_name}</p>
                  <p className="text-xs text-slate-600">
                    ความจุ {v.seats} ที่นั่ง • {v.fuel_type} • เลขไมล์ {v.mileage_km.toLocaleString('th-TH')} กม.
                  </p>
                  <button
                    type="button"
                    disabled={v.status === 'MAINTENANCE'}
                    onClick={() => {
                      setSelectedVehicleId(v.id);
                      setSelectedDriverId(v.default_driver_id);
                      setActiveSubTab('FORM');
                    }}
                    className="w-full mt-2 py-2 rounded-xl bg-white hover:bg-blue-50 text-[#0F2C59] border border-slate-300 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    เลือกใช้รถคันนี้
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              พนักงานขับรถราชการ ({drivers.length} คน)
            </h2>
            <div className="space-y-3">
              {drivers.map((d) => (
                <div key={d.id} className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{d.full_name}</p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        d.status === 'READY'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {d.status === 'READY' ? 'พร้อมปฏิบัติงาน' : 'ติดภารกิจ'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">โทร: {d.phone}</p>
                  <p className="text-[11px] text-slate-500">{d.license_type}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* A4 Official Printable Permit Modal */}
      {printBooking && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden print:shadow-none print:rounded-none print:max-w-none">
            <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Calendar className="w-4 h-4 text-[#0F2C59]" />
                <span>ตัวอย่างใบขออนุญาตใช้รถยนต์ส่วนกลาง ({printBooking.booking_code})</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-blue-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-amber-300" />
                  <span>สั่งพิมพ์ / บันทึก PDF (A4)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintBooking(null)}
                  className="p-2 rounded-xl hover:bg-slate-200 text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 sm:p-10 text-slate-900 text-sm leading-relaxed space-y-5 bg-white">
              <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4">
                <img
                  src={COLLEGE_LOGO_SRC}
                  data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                  onError={handleCollegeLogoError}
                  alt="College Logo"
                  className="w-16 h-16 object-contain"
                />
                <div className="text-center flex-1 px-4">
                  <p className="text-lg font-extrabold">ใบขออนุญาตใช้รถยนต์ส่วนกลาง / รถรับรอง</p>
                  <p className="text-xs font-semibold text-slate-700">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    รหัสคำขอ: {printBooking.booking_code} • เลขที่หนังสือ: {printBooking.permit_doc_no}
                  </p>
                </div>
                <img
                  src={PAO_RAYONG_LOGO_SRC}
                  data-supabase-src={SUPABASE_PAO_LOGO_URL}
                  onError={handlePaoLogoError}
                  alt="Rayong PAO Logo"
                  className="w-16 h-16 object-contain"
                />
              </div>

              <div className="space-y-3">
                <p>
                  <b>เรียน</b> ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </p>
                <p className="indent-8">
                  ข้าพเจ้า <b>{printBooking.requester_name}</b> ตำแหน่ง{' '}
                  <b>{printBooking.requester_position || 'บุคลากรวิทยาลัย'}</b> สังกัด{' '}
                  <b>{printBooking.department_name}</b>
                  {printBooking.requester_phone ? ` โทรศัพท์ ${printBooking.requester_phone}` : ''}
                  {printBooking.requester_email ? ` อีเมล ${printBooking.requester_email}` : ''}{' '}
                  มีความประสงค์ขออนุญาตใช้{' '}
                  <b>
                    {printBooking.request_type === 'VIP_COURTESY_CAR'
                      ? 'รถรับรอง'
                      : 'รถยนต์ส่วนกลาง'}
                  </b>{' '}
                  เพื่อเดินทางไปราชการ ณ <b>{printBooking.destination}</b> เรื่อง{' '}
                  <b>{printBooking.purpose}</b>
                </p>
                <p className="indent-8">
                  ตั้งแต่วันที่ <b>{formatThaiDateTimeShort(printBooking.departure_datetime)}</b> ถึงวันที่{' '}
                  <b>{formatThaiDateTimeShort(printBooking.return_datetime)}</b> รวมจำนวนผู้เดินทาง{' '}
                  <b>{printBooking.passenger_count}</b> คน
                </p>
                {printBooking.passenger_names && printBooking.passenger_names.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                    <b>รายชื่อผู้ร่วมเดินทาง:</b> {printBooking.passenger_names.join(', ')}
                  </div>
                )}
              </div>

              <div className="border border-slate-300 rounded-xl p-4 bg-slate-50/50 text-xs grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <b>ยานพาหนะที่จัดสรร:</b> {printBooking.vehicle_name} ({printBooking.plate_number})
                </div>
                <div>
                  <b>พนักงานขับรถ:</b> {printBooking.driver_name}
                </div>
                <div>
                  <b>สถานะคำขอ:</b> {printBooking.status}
                </div>
                <div>
                  <b>ผู้อนุมัติ/ผู้พิจารณา:</b> {printBooking.approved_by || 'อยู่ระหว่างดำเนินการ'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
                <div className="space-y-8">
                  <p>ลงชื่อ ....................................................... ผู้ขออนุญาต</p>
                  <p>({printBooking.requester_name})</p>
                </div>
                <div className="space-y-8">
                  <p>ลงชื่อ ....................................................... ผู้อนุมัติ</p>
                  <p>({printBooking.approved_by || 'หัวหน้ากลุ่มงานบริหารทรัพยากร / ผู้อำนวยการ'})</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
