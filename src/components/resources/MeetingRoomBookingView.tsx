/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ระบบจองห้องประชุม (Meeting Room Booking)
 * กลุ่มงานบริหารทรัพยากร — ปฏิทินและสถานะห้องประชุมว่าง/ไม่ว่าง, ฟอร์มจองห้องประชุม, และอนุมัติการจอง
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Users,
  Plus,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Building2,
  Monitor,
  Mic,
  Video,
  Coffee,
  Search,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

interface MeetingRoomItem {
  id: string;
  code: string;
  name: string;
  building: string;
  floor: string;
  capacity: number;
  default_equipment: string[];
  is_active: boolean;
}

type BookingApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

interface MeetingRoomBooking {
  id: string;
  booking_code: string;
  room_id: string;
  room_name: string;
  title: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  attendees_count: number;
  requested_equipment: string[];
  department_name: string;
  requester_id: string;
  requester_name: string;
  requester_phone?: string;
  notes?: string;
  status: BookingApprovalStatus;
  approved_by?: string | null;
  approved_at?: string | null;
  approval_remark?: string | null;
  created_at: string;
}

interface MeetingRoomBookingViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const AV_EQUIPMENT_OPTIONS = [
  'โปรเจคเตอร์ / จอ LED',
  'ไมโครโฟนไร้สาย',
  'ระบบประชุมออนไลน์ Zoom/Meet',
  'กล้องบันทึกภาพและเสียง',
  'คอมพิวเตอร์/โน้ตบุ๊กวิทยากร',
  'ชุดกาแฟและอาหารว่าง'
];

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];

const THAI_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

function formatTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatThaiDateShort(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const y = Number(parts[0]) + 543;
  const mIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return `${day} ${THAI_MONTHS[mIdx]?.slice(0, 3) || parts[1]} ${y}`;
}

export const MeetingRoomBookingView: React.FC<MeetingRoomBookingViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [rooms, setRooms] = useState<MeetingRoomItem[]>([]);
  const [bookings, setBookings] = useState<MeetingRoomBooking[]>([]);
  const [canApprove, setCanApprove] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>(() => formatTodayIso());
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showBookingModal, setShowBookingModal] = useState(false);

  // Booking form state
  const [formRoomId, setFormRoomId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(() => formatTodayIso());
  const [formStartTime, setFormStartTime] = useState('09:00');
  const [formEndTime, setFormEndTime] = useState('12:00');
  const [formAttendees, setFormAttendees] = useState(20);
  const [formEquipment, setFormEquipment] = useState<string[]>(['โปรเจคเตอร์ / จอ LED', 'ไมโครโฟนไร้สาย']);
  const [formPhone, setFormPhone] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const fetchMeetingData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/resource-services/meeting-rooms', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลห้องประชุมได้');
      }
      const nextRooms: MeetingRoomItem[] = json.data?.rooms || [];
      setRooms(nextRooms);
      setBookings(json.data?.bookings || []);
      setCanApprove(Boolean(json.data?.can_approve));
      setFormRoomId((prev) => prev || nextRooms[0]?.id || '');
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูลห้องประชุม', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchMeetingData();
  }, [fetchMeetingData]);

  const bookingsByDateMap = useMemo(() => {
    const map = new Map<string, MeetingRoomBooking[]>();
    for (const b of bookings) {
      if (b.status === 'REJECTED' || b.status === 'CANCELLED') continue;
      const list = map.get(b.booking_date) || [];
      list.push(b);
      map.set(b.booking_date, list);
    }
    return map;
  }, [bookings]);

  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { iso: string | null; day: number | null; count: number }[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ iso: null, day: null, count: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        iso,
        day: d,
        count: bookingsByDateMap.get(iso)?.length || 0
      });
    }
    return cells;
  }, [calendarMonth, bookingsByDateMap]);

  const roomStatusOnSelectedDate = useMemo(() => {
    const activeOnDate = bookings.filter(
      (b) => b.booking_date === selectedDate && (b.status === 'APPROVED' || b.status === 'PENDING')
    );
    return rooms.map((room) => {
      const roomBookings = activeOnDate
        .filter((b) => b.room_id === room.id)
        .sort((a, b) => a.start_time.localeCompare(b.start_time));
      const hasApproved = roomBookings.some((b) => b.status === 'APPROVED');
      const hasPending = roomBookings.some((b) => b.status === 'PENDING');
      const availabilityState: 'AVAILABLE' | 'BOOKED' | 'PENDING' = hasApproved
        ? 'BOOKED'
        : hasPending
        ? 'PENDING'
        : 'AVAILABLE';
      return {
        room,
        roomBookings,
        availabilityState
      };
    });
  }, [rooms, bookings, selectedDate]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.room_name.toLowerCase().includes(q) ||
        b.booking_code.toLowerCase().includes(q) ||
        b.requester_name.toLowerCase().includes(q) ||
        b.department_name.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  const summaryCounts = useMemo(() => {
    const availableCount = roomStatusOnSelectedDate.filter((r) => r.availabilityState === 'AVAILABLE').length;
    const bookedCount = roomStatusOnSelectedDate.filter((r) => r.availabilityState !== 'AVAILABLE').length;
    const pendingCount = bookings.filter((b) => b.status === 'PENDING').length;
    const approvedCount = bookings.filter((b) => b.status === 'APPROVED').length;
    return { availableCount, bookedCount, pendingCount, approvedCount };
  }, [roomStatusOnSelectedDate, bookings]);

  const handleToggleEquipment = useCallback((label: string) => {
    setFormEquipment((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  }, []);

  const handleOpenBookingForRoom = useCallback(
    (roomId?: string) => {
      if (roomId) setFormRoomId(roomId);
      setFormDate(selectedDate);
      setShowBookingModal(true);
    },
    [selectedDate]
  );

  const handleSubmitBooking = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      try {
        const res = await fetch('/api/resource-services/meeting-rooms/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            room_id: formRoomId,
            title: formTitle,
            booking_date: formDate,
            start_time: formStartTime,
            end_time: formEndTime,
            attendees_count: Number(formAttendees),
            requested_equipment: formEquipment,
            requester_phone: formPhone,
            notes: formNotes
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถบันทึกคำขอจองห้องประชุมได้');
        }
        onShowToast(json.message || 'ส่งคำขอจองห้องประชุมเรียบร้อยแล้ว', 'success');
        setFormTitle('');
        setFormNotes('');
        setSelectedDate(formDate);
        setShowBookingModal(false);
        await fetchMeetingData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการจองห้องประชุม', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      formRoomId,
      formTitle,
      formDate,
      formStartTime,
      formEndTime,
      formAttendees,
      formEquipment,
      formPhone,
      formNotes,
      fetchMeetingData,
      onShowToast
    ]
  );

  const handleUpdateBookingStatus = useCallback(
    async (bookingId: string, status: BookingApprovalStatus) => {
      setActionId(bookingId);
      try {
        const res = await fetch(`/api/resource-services/meeting-rooms/bookings/${bookingId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ status })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถอัปเดตสถานะการจองได้');
        }
        onShowToast(json.message || 'อัปเดตสถานะการจองเรียบร้อยแล้ว', 'success');
        await fetchMeetingData();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการอัปเดตสถานะ', 'error');
      } finally {
        setActionId(null);
      }
    },
    [fetchMeetingData, onShowToast]
  );

  const handleShiftMonth = useCallback((delta: number) => {
    setCalendarMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }, []);

  const renderStatusText = (status: BookingApprovalStatus) => {
    if (status === 'APPROVED') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          อนุมัติแล้ว
        </span>
      );
    }
    if (status === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          รออนุมัติ
        </span>
      );
    }
    if (status === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          ไม่อนุมัติ
        </span>
      );
    }
    return <span className="text-xs font-medium text-slate-500 whitespace-nowrap">ยกเลิกแล้ว</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            กลุ่มงานบริหารทรัพยากร · งานอาคารสถานที่และโสตทัศนศึกษา
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ระบบจองห้องประชุม (Meeting Room Booking)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            ตรวจสอบปฏิทินและสถานะห้องประชุมว่าง/ไม่ว่าง ยื่นคำขอใช้ห้องพร้อมอุปกรณ์โสตฯ และพิจารณาอนุมัติการจอง
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchMeetingData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
          <button
            type="button"
            onClick={() => handleOpenBookingForRoom()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            จองห้องประชุมใหม่
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ห้องประชุมว่าง ({formatThaiDateShort(selectedDate)})</p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {summaryCounts.availableCount}{' '}
            <span className="text-xs font-normal text-slate-500">/ {rooms.length} ห้อง</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">ห้องที่มีคิวใช้งานวันที่เลือก</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summaryCounts.bookedCount}{' '}
            <span className="text-xs font-normal text-slate-500">ห้อง</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">คำขอรออนุมัติทั้งหมด</p>
          <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {summaryCounts.pendingCount}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">อนุมัติแล้วในระบบ</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summaryCounts.approvedCount}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </p>
        </div>
      </div>

      {/* Main Split: Calendar (Left) + Room Live Status (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Calendar */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">ปฏิทินการจองห้องประชุม</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {THAI_MONTHS[calendarMonth.month]} {calendarMonth.year + 543}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleShiftMonth(-1)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                aria-label="เดือนก่อนหน้า"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCalendarMonth({ year: now.getFullYear(), month: now.getMonth() });
                  setSelectedDate(formatTodayIso());
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                วันนี้
              </button>
              <button
                type="button"
                onClick={() => handleShiftMonth(1)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                aria-label="เดือนถัดไป"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {THAI_WEEKDAYS.map((wd) => (
              <div key={wd} className="text-[11px] font-semibold text-slate-500 py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.iso || !cell.day) {
                return <div key={`empty-${idx}`} className="h-11" />;
              }
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === formatTodayIso();
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso!)}
                  className={`h-11 rounded-lg border text-xs font-semibold tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : isToday
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-white text-slate-700 border-slate-100 hover:bg-slate-50'
                  }`}
                >
                  <span>{cell.day}</span>
                  {cell.count > 0 && (
                    <span
                      className={`text-[10px] leading-none mt-0.5 font-medium ${
                        isSelected ? 'text-emerald-100' : 'text-amber-700'
                      }`}
                    >
                      {cell.count} คิว
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>วันที่กำลังตรวจสอบ: {formatThaiDateShort(selectedDate)}</span>
            <button
              type="button"
              onClick={() => handleOpenBookingForRoom()}
              className="text-emerald-700 font-semibold hover:underline cursor-pointer whitespace-nowrap"
            >
              + จองวันที่เลือก
            </button>
          </div>
        </section>

        {/* Room Status List on Selected Date */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                สถานะห้องประชุมประจำวันที่ {formatThaiDateShort(selectedDate)}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                แสดงห้องประชุมทั้งหมด {rooms.length} ห้อง พร้อมอุปกรณ์โสตฯ ประจำห้องและช่วงเวลาที่มีการจอง
              </p>
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {roomStatusOnSelectedDate.map(({ room, roomBookings, availabilityState }) => (
                <div
                  key={room.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                      <span className="text-xs font-mono text-slate-500">{room.code}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <h3 className="text-sm font-bold text-slate-900">{room.name}</h3>
                    </div>
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {room.building} {room.floor}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        รองรับ {room.capacity} คน
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5">
                      อุปกรณ์ประจำห้อง: {room.default_equipment.join(' · ')}
                    </p>
                    {roomBookings.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {roomBookings.map((b) => (
                          <p key={b.id} className="text-xs text-slate-700 tabular-nums">
                            <span className="font-semibold text-amber-800">
                              {b.start_time}–{b.end_time} น.
                            </span>{' '}
                            {b.title} ({b.requester_name})
                          </p>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    {availabilityState === 'AVAILABLE' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        ว่างทั้งวัน
                      </span>
                    ) : availabilityState === 'BOOKED' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5" />
                        มีคิวจอง ({roomBookings.length} ช่วง)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5" />
                        รออนุมัติ ({roomBookings.length} คิว)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenBookingForRoom(room.id)}
                      className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      จองห้องนี้
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Booking Queue & Approval Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">รายการคำขอจองห้องประชุมและการอนุมัติ</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {canApprove
                ? 'คุณมีสิทธิ์อนุมัติหรือปฏิเสธคำขอจองห้องประชุมในระบบ'
                : 'ติดตามสถานะคำขอจองห้องประชุมของหน่วยงานและบุคลากรทั้งหมด'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาหัวข้อ, ห้อง, ผู้จอง..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 w-52 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'ALL', label: 'ทั้งหมด' },
                  { id: 'PENDING', label: 'รออนุมัติ' },
                  { id: 'APPROVED', label: 'อนุมัติแล้ว' },
                  { id: 'REJECTED', label: 'ไม่อนุมัติ' }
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
            <CalendarDays className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">ยังไม่มีรายการจองห้องประชุมในหมวดที่เลือก</p>
            <p className="text-xs text-slate-500 mt-1">คลิก "จองห้องประชุมใหม่" เพื่อส่งคำขอใช้ห้องประชุม</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">รหัส / วันที่-เวลา</th>
                  <th className="py-3 px-4">ห้องประชุม & หัวข้อการประชุม</th>
                  <th className="py-3 px-4 whitespace-nowrap">ผู้ขอใช้ / กลุ่มงาน</th>
                  <th className="py-3 px-4 whitespace-nowrap">อุปกรณ์โสตฯ ที่ขอ</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBookings.map((b) => {
                  const isOwner = b.requester_id === currentUser.id;
                  const busy = actionId === b.id;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-4 align-top whitespace-nowrap tabular-nums">
                        <div className="font-mono font-semibold text-slate-800">{b.booking_code}</div>
                        <div className="text-slate-600 mt-0.5">{formatThaiDateShort(b.booking_date)}</div>
                        <div className="text-slate-500">{b.start_time} – {b.end_time} น.</div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-slate-900">{b.title}</div>
                        <div className="text-slate-600 mt-0.5">
                          {b.room_name} · <span className="tabular-nums">{b.attendees_count} คน</span>
                        </div>
                        {b.notes && <div className="text-slate-500 mt-1">หมายเหตุ: {b.notes}</div>}
                        {b.approval_remark && (
                          <div className="text-emerald-700 mt-1">ความเห็นผู้อนุมัติ: {b.approval_remark}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{b.requester_name}</div>
                        <div className="text-slate-500 mt-0.5">{b.department_name}</div>
                        {b.requester_phone && (
                          <div className="text-slate-400 tabular-nums mt-0.5">{b.requester_phone}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-[220px]">
                        <span className="text-slate-600 leading-relaxed">
                          {b.requested_equipment.length > 0 ? b.requested_equipment.join(', ') : 'ใช้อุปกรณ์มาตรฐานประจำห้อง'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {renderStatusText(b.status)}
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
                                onClick={() => handleUpdateBookingStatus(b.id, 'APPROVED')}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                อนุมัติ
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleUpdateBookingStatus(b.id, 'REJECTED')}
                                className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                ไม่อนุมัติ
                              </button>
                            </>
                          )}
                          {isOwner && b.status === 'PENDING' && !canApprove && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUpdateBookingStatus(b.id, 'CANCELLED')}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              ยกเลิก
                            </button>
                          )}
                          {b.status !== 'PENDING' && (
                            <span className="text-[11px] text-slate-400">ดำเนินการแล้ว</span>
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

      {/* Booking Modal */}
      {showBookingModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="text-base font-bold text-slate-900">ฟอร์มจองห้องประชุม</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ระบุวันที่ เวลา จำนวนผู้เข้าประชุม และอุปกรณ์โสตฯ ที่ต้องการใช้งาน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitBooking} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เลือกห้องประชุม <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={formRoomId}
                    onChange={(e) => setFormRoomId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} — {r.name} (ความจุ {r.capacity} คน · {r.building})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    หัวข้อการประชุม / กิจกรรม <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="เช่น ประชุมคณะกรรมการพัฒนาหลักสูตรวิชาชีพ"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    วันที่ใช้งาน <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    จำนวนผู้เข้าประชุม (คน) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={formAttendees}
                    onChange={(e) => setFormAttendees(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เวลาเริ่มต้น <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={formStartTime}
                    onChange={(e) => setFormStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เวลาสิ้นสุด <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  อุปกรณ์โสตทัศนูปกรณ์และบริการเสริมที่ต้องการ
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {AV_EQUIPMENT_OPTIONS.map((item) => {
                    const checked = formEquipment.includes(item);
                    const Icon = item.includes('โปรเจคเตอร์')
                      ? Monitor
                      : item.includes('ไมโครโฟน')
                      ? Mic
                      : item.includes('Zoom') || item.includes('กล้อง')
                      ? Video
                      : Coffee;
                    return (
                      <label
                        key={item}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleEquipment(item)}
                          className="accent-emerald-700"
                        />
                        <Icon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{item}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    เบอร์โทรศัพท์ติดต่อผู้ประสานงาน
                  </label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="08x-xxx-xxxx"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    หมายเหตุการจัดโต๊ะ / รายละเอียดเพิ่มเติม
                  </label>
                  <input
                    type="text"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="เช่น จัดโต๊ะแบบตัวยู หรือเตรียมป้ายหน้าห้อง"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังบันทึกคำขอ...' : 'ยืนยันส่งคำขอจองห้องประชุม'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
