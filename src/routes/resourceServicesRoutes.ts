/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: บริการกลางกลุ่มงานบริหารทรัพยากร (Resource Management Services)
 * 1. ระบบจองห้องประชุม (Meeting Room Booking)
 * 2. ระบบจองยานพาหนะส่วนกลาง (Vehicle Booking)
 * 3. ระบบยืม-คืนพัสดุและครุภัณฑ์ (Equipment Borrowing)
 * 4. ระบบแจ้งซ่อมออนไลน์ (Smart Maintenance — ครอบคลุมพัสดุ, ยานพาหนะ, อาคารสถานที่ และ 10 แผนกวิชา)
 *
 * บันทึกข้อมูลถาวรลง PostgreSQL ผ่าน system_settings + บันทึก Audit Log และ Notification อัตโนมัติ
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface ResourceServicesRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

// ============================================================================
// 1. Meeting Room Booking Types & Seed
// ============================================================================
export interface MeetingRoomItem {
  id: string;
  code: string;
  name: string;
  building: string;
  floor: string;
  capacity: number;
  default_equipment: string[];
  is_active: boolean;
}

export type BookingApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface MeetingRoomBooking {
  id: string;
  booking_code: string;
  room_id: string;
  room_name: string;
  title: string;
  booking_date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string; // HH:mm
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

// ============================================================================
// 2. Vehicle Booking Types & Seed
// ============================================================================
export interface CollegeVehicleItem {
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

export interface CollegeDriverItem {
  id: string;
  full_name: string;
  phone: string;
  license_type: string;
  status: 'READY' | 'ON_DUTY' | 'OFF_DUTY';
}

export type VehicleBookingStatus = 'PENDING' | 'APPROVED' | 'IN_USE' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';

export interface VehicleBooking {
  id: string;
  booking_code: string;
  request_type?: 'OFFICIAL_VEHICLE' | 'VIP_COURTESY_CAR';
  vehicle_id: string;
  vehicle_name: string;
  plate_number: string;
  driver_id: string;
  driver_name: string;
  permit_doc_no: string; // เลขที่หนังสือขออนุญาต
  destination: string;
  purpose: string;
  departure_datetime: string; // ISO or YYYY-MM-DDTHH:mm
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

// ============================================================================
// 3. Equipment Borrowing Types & Seed
// ============================================================================
export interface BorrowableEquipmentItem {
  id: string;
  asset_code: string;
  name: string;
  category: 'AV_MEDIA' | 'PHOTO_VIDEO' | 'IT_DEVICE' | 'TOOL_WORKSHOP' | 'EVENT_GEAR';
  category_label: string;
  total_qty: number;
  unit: string;
  storage_location: string;
  condition_note: string;
}

export type EquipmentBorrowStatus = 'PENDING' | 'BORROWED' | 'RETURNED' | 'REJECTED' | 'CANCELLED';

export interface EquipmentBorrowRecord {
  id: string;
  borrow_code: string;
  equipment_id: string;
  asset_code: string;
  equipment_name: string;
  category_label: string;
  quantity: number;
  unit: string;
  borrow_date: string; // YYYY-MM-DD
  due_return_date: string; // YYYY-MM-DD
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
  created_at: string;
}

// ============================================================================
// 4. Smart Maintenance Types & Seed
// ============================================================================
export type MaintenanceCategory =
  | 'ASSET_EQUIPMENT'
  | 'VEHICLE'
  | 'ROOM_BUILDING'
  | 'MAJOR_MACHINERY';

export type MaintenanceWorkflowStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

export interface MaintenanceTicket {
  id: string;
  ticket_code: string;
  category: MaintenanceCategory;
  category_label: string;
  major_code?: string | null;
  major_name?: string | null;
  title: string;
  asset_or_location: string;
  description: string;
  urgency: 'URGENT' | 'HIGH' | 'NORMAL';
  photo_data_url?: string | null;
  photo_name?: string | null;
  reporter_id: string;
  reporter_name: string;
  department_name: string;
  status: MaintenanceWorkflowStatus;
  assigned_technician?: string | null;
  repair_note?: string | null;
  received_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export const TEN_COLLEGE_MAJORS = [
  { code: '20101', name_th: 'แผนกวิชาช่างยนต์' },
  { code: '20102', name_th: 'แผนกวิชาช่างกลโรงงาน / เทคนิคการผลิต' },
  { code: '20103', name_th: 'แผนกวิชาช่างเชื่อมโลหะ' },
  { code: '20104', name_th: 'แผนกวิชาช่างไฟฟ้ากำลัง / ไฟฟ้า' },
  { code: '20105', name_th: 'แผนกวิชาช่างอิเล็กทรอนิกส์' },
  { code: '20127', name_th: 'แผนกวิชาเมคคาทรอนิกส์และหุ่นยนต์' },
  { code: 'EV01', name_th: 'แผนกวิชาเทคนิคยานยนต์ไฟฟ้า (EV)' },
  { code: '20901', name_th: 'แผนกวิชาเทคโนโลยีสารสนเทศ / ธุรกิจดิจิทัล' },
  { code: '20211', name_th: 'แผนกวิชาการจัดการธุรกิจค้าปลีก / การบัญชี' },
  { code: '20701', name_th: 'แผนกวิชาการท่องเที่ยว / การโรงแรม' }
];

const MAINTENANCE_CATEGORY_LABELS: Record<MaintenanceCategory, string> = {
  ASSET_EQUIPMENT: 'พัสดุและครุภัณฑ์',
  VEHICLE: 'ยานพาหนะส่วนกลาง',
  ROOM_BUILDING: 'ห้องเรียน / อาคารสถานที่',
  MAJOR_MACHINERY: 'เครื่องจักร / อุปกรณ์แผนกวิชา'
};

// Setting keys in PostgreSQL system_settings
const KEY_MEETING_ROOMS = 'resource_meeting_rooms_v1';
const KEY_MEETING_BOOKINGS = 'resource_meeting_bookings_v1';
const KEY_VEHICLES = 'resource_vehicles_v1';
const KEY_DRIVERS = 'resource_drivers_v1';
const KEY_VEHICLE_BOOKINGS = 'resource_vehicle_bookings_v1';
const KEY_EQUIPMENT_CATALOG = 'resource_equipment_catalog_v1';
const KEY_EQUIPMENT_BORROWS = 'resource_equipment_borrows_v1';
const KEY_MAINTENANCE_TICKETS = 'resource_maintenance_tickets_v1';

function todayIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getSeedMeetingRooms(): MeetingRoomItem[] {
  return [
    {
      id: 'room-01',
      code: 'MR-01',
      name: 'ห้องประชุมเฉลิมพระเกียรติฯ (หอประชุมใหญ่)',
      building: 'อาคารวิทยบริการและหอประชุม',
      floor: 'ชั้น 2',
      capacity: 300,
      default_equipment: ['จอ LED Wall 4K', 'ระบบเสียงรอบทิศทาง', 'ไมโครโฟนไร้สาย 4 ตัว', 'ระบบถ่ายทอดสด'],
      is_active: true
    },
    {
      id: 'room-02',
      code: 'MR-02',
      name: 'ห้องประชุมสุนทรภู่',
      building: 'อาคารอำนวยการ',
      floor: 'ชั้น 3',
      capacity: 80,
      default_equipment: ['โปรเจคเตอร์ Laser', 'ไมโครโฟนประชุม 12 ชุด', 'กล้อง Video Conference', 'Wi-Fi ความเร็วสูง'],
      is_active: true
    },
    {
      id: 'room-03',
      code: 'MR-03',
      name: 'ห้องประชุมเกสรชมพู',
      building: 'อาคารอำนวยการ',
      floor: 'ชั้น 2',
      capacity: 40,
      default_equipment: ['สมาร์ททีวี 85 นิ้ว', 'ไมโครโฟนไร้สาย 2 ตัว', 'กระดานไวท์บอร์ดดิจิทัล'],
      is_active: true
    },
    {
      id: 'room-04',
      code: 'MR-04',
      name: 'ห้องประชุมผู้บริหาร (Executive Boardroom)',
      building: 'อาคารอำนวยการ',
      floor: 'ชั้น 2 (ปีกขวา)',
      capacity: 20,
      default_equipment: ['จอ Interactive 75 นิ้ว', 'ระบบ Zoom Room', 'ชุดไมค์ตั้งโต๊ะ'],
      is_active: true
    },
    {
      id: 'room-05',
      code: 'MR-05',
      name: 'ห้องประชุมปฏิบัติการ Smart Classroom',
      building: 'อาคารเทคโนโลยีสารสนเทศ',
      floor: 'ชั้น 4',
      capacity: 50,
      default_equipment: ['โปรเจคเตอร์คู่', 'คอมพิวเตอร์วิทยากร', 'ไมโครโฟนไร้สาย 2 ตัว'],
      is_active: true
    }
  ];
}

function getSeedMeetingBookings(): MeetingRoomBooking[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'mb-seed-01',
      booking_code: 'MRB-2569-001',
      room_id: 'room-02',
      room_name: 'ห้องประชุมสุนทรภู่',
      title: 'ประชุมคณะกรรมการบริหารสถานศึกษา ประจำเดือน',
      booking_date: todayIsoDate(0),
      start_time: '09:00',
      end_time: '12:00',
      attendees_count: 45,
      requested_equipment: ['โปรเจคเตอร์ Laser', 'ไมโครโฟนไร้สาย', 'กล้อง Video Conference', 'ชุดกาแฟและอาหารว่าง'],
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      requester_id: 'usr-dept-resource',
      requester_name: 'นางสาวอารยา ชัยมงคล',
      requester_phone: '081-942-3102',
      notes: 'จัดโต๊ะแบบตัวยู พร้อมป้ายชื่อผู้บริหาร',
      status: 'APPROVED',
      approved_by: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
      approved_at: now,
      approval_remark: 'อนุมัติและแจ้งเจ้าหน้าที่โสตฯ เตรียมความพร้อมแล้ว',
      created_at: now
    },
    {
      id: 'mb-seed-02',
      booking_code: 'MRB-2569-002',
      room_id: 'room-03',
      room_name: 'ห้องประชุมเกสรชมพู',
      title: 'ประชุมจัดทำแผนการสอนทวิภาคี ร่วมกับสถานประกอบการนิคมฯ มาบตาพุด',
      booking_date: todayIsoDate(0),
      start_time: '13:30',
      end_time: '16:00',
      attendees_count: 28,
      requested_equipment: ['สมาร์ททีวี 85 นิ้ว', 'ไมโครโฟนไร้สาย', 'ระบบประชุมออนไลน์ Zoom/Meet'],
      department_name: 'กลุ่มงานวิชาการ',
      requester_id: 'usr-acad-01',
      requester_name: 'นายสมชาย รักษาศิลป์',
      requester_phone: '089-774-2019',
      notes: 'มีผู้แทนบริษัทเข้าร่วมผ่าน Zoom 4 แห่ง',
      status: 'PENDING',
      approved_by: null,
      approved_at: null,
      approval_remark: null,
      created_at: now
    },
    {
      id: 'mb-seed-03',
      booking_code: 'MRB-2569-003',
      room_id: 'room-01',
      room_name: 'ห้องประชุมเฉลิมพระเกียรติฯ (หอประชุมใหญ่)',
      title: 'ปฐมนิเทศนักเรียน นักศึกษาฝึกงานและทวิภาคี ภาคเรียนที่ 2',
      booking_date: todayIsoDate(2),
      start_time: '08:30',
      end_time: '15:30',
      attendees_count: 240,
      requested_equipment: ['จอ LED Wall 4K', 'ไมโครโฟนไร้สาย', 'ระบบบันทึกภาพและเสียง'],
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      requester_id: 'usr-std-01',
      requester_name: 'นางวิไลลักษณ์ สุขเจริญ',
      requester_phone: '086-331-8490',
      notes: 'ขอโต๊ะลงทะเบียนหน้าห้องประชุม 4 ตัว',
      status: 'APPROVED',
      approved_by: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
      approved_at: now,
      approval_remark: 'อนุมัติเรียบร้อย ประสานงานอาคารสถานที่จัดเก้าอี้ 250 ตัว',
      created_at: now
    }
  ];
}

function getSeedVehicles(): CollegeVehicleItem[] {
  return [
    {
      id: 'veh-01',
      plate_number: 'นข 4821 ระยอง',
      vehicle_name: 'รถตู้โดยสารราชการ Toyota Commuter (คันที่ 1)',
      vehicle_type: 'VAN',
      seats: 12,
      fuel_type: 'ดีเซล B7',
      mileage_km: 84320,
      default_driver_id: 'drv-01',
      status: 'AVAILABLE'
    },
    {
      id: 'veh-02',
      plate_number: 'นข 6915 ระยอง',
      vehicle_name: 'รถตู้โดยสารราชการ Toyota Commuter (คันที่ 2)',
      vehicle_type: 'VAN',
      seats: 12,
      fuel_type: 'ดีเซล B7',
      mileage_km: 61240,
      default_driver_id: 'drv-02',
      status: 'IN_USE'
    },
    {
      id: 'veh-03',
      plate_number: 'กท 3390 ระยอง',
      vehicle_name: 'รถยนต์ตรวจการณ์ SUV Isuzu MU-X (รถผู้บริหาร)',
      vehicle_type: 'SUV',
      seats: 7,
      fuel_type: 'ดีเซล B7',
      mileage_km: 42150,
      default_driver_id: 'drv-03',
      status: 'AVAILABLE'
    },
    {
      id: 'veh-04',
      plate_number: 'บฉ 7712 ระยอง',
      vehicle_name: 'รถกระบะ 4 ประตู Toyota Hilux Revo (งานพัสดุ/ช่าง)',
      vehicle_type: 'PICKUP',
      seats: 5,
      fuel_type: 'ดีเซล B7',
      mileage_km: 112580,
      default_driver_id: 'drv-04',
      status: 'AVAILABLE'
    },
    {
      id: 'veh-05',
      plate_number: '40-0418 ระยอง',
      vehicle_name: 'รถบัสปรับอากาศ 42 ที่นั่ง (นำนักเรียนแข่งขัน/ทัศนศึกษา)',
      vehicle_type: 'BUS',
      seats: 42,
      fuel_type: 'ดีเซล B7',
      mileage_km: 95400,
      default_driver_id: 'drv-05',
      status: 'AVAILABLE'
    }
  ];
}

function getSeedDrivers(): CollegeDriverItem[] {
  return [
    { id: 'drv-01', full_name: 'นายประเสริฐ บุญช่วย', phone: '081-452-8810', license_type: 'ใบอนุญาตขับรถสาธารณะ ท.2', status: 'READY' },
    { id: 'drv-02', full_name: 'นายสมพงษ์ ใจมั่น', phone: '089-612-3304', license_type: 'ใบอนุญาตขับรถสาธารณะ ท.2', status: 'ON_DUTY' },
    { id: 'drv-03', full_name: 'นายกิตติพงศ์ ศรีทอง', phone: '086-701-5521', license_type: 'ใบอนุญาตขับรถยนต์ส่วนบุคคล/ราชการ', status: 'READY' },
    { id: 'drv-04', full_name: 'นายธนากร กล้าหาญ', phone: '082-339-1478', license_type: 'ใบอนุญาตขับรถบรรทุก ท.2', status: 'READY' },
    { id: 'drv-05', full_name: 'นายวิเชียร วงศ์สวัสดิ์', phone: '081-984-6620', license_type: 'ใบอนุญาตขับรถโดยสารขนาดใหญ่ ท.3', status: 'READY' }
  ];
}

function getSeedVehicleBookings(): VehicleBooking[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'vb-seed-01',
      booking_code: 'VEH-2569-014',
      vehicle_id: 'veh-02',
      vehicle_name: 'รถตู้โดยสารราชการ Toyota Commuter (คันที่ 2)',
      plate_number: 'นข 6915 ระยอง',
      driver_id: 'drv-02',
      driver_name: 'นายสมพงษ์ ใจมั่น',
      permit_doc_no: 'รย 0614/ว 142',
      destination: 'องค์การบริหารส่วนจังหวัดระยอง (อบจ.ระยอง)',
      purpose: 'เข้าร่วมประชุมชี้แจงงบประมาณรายจ่ายประจำปี และส่งเอกสารโครงการครุภัณฑ์การศึกษา',
      departure_datetime: `${todayIsoDate(0)}T08:00`,
      return_datetime: `${todayIsoDate(0)}T16:00`,
      passenger_count: 6,
      department_name: 'กลุ่มงานแผนและงบประมาณ',
      requester_id: 'usr-plan-01',
      requester_name: 'นางสาวณัฐธิดา พูลทรัพย์',
      status: 'IN_USE',
      approved_by: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
      approved_at: now,
      approval_remark: 'อนุมัติเดินทางและเบิกบัตรน้ำมันราชการเรียบร้อย',
      created_at: now
    },
    {
      id: 'vb-seed-02',
      booking_code: 'VEH-2569-015',
      vehicle_id: 'veh-01',
      vehicle_name: 'รถตู้โดยสารราชการ Toyota Commuter (คันที่ 1)',
      plate_number: 'นข 4821 ระยอง',
      driver_id: 'drv-01',
      driver_name: 'นายประเสริฐ บุญช่วย',
      permit_doc_no: 'รย 0614/ว 148',
      destination: 'นิคมอุตสาหกรรมอีสเทิร์นซีบอร์ด ปลวกแดง จ.ระยอง',
      purpose: 'นิเทศติดตามนักเรียน นักศึกษาฝึกอาชีพ ระบบทวิภาคี สาขาเมคคาทรอนิกส์และช่างยนต์',
      departure_datetime: `${todayIsoDate(1)}T07:30`,
      return_datetime: `${todayIsoDate(1)}T16:30`,
      passenger_count: 8,
      department_name: 'กลุ่มงานวิชาการ',
      requester_id: 'usr-tch-01',
      requester_name: 'นายสุรศักดิ์ พิมพ์ทอง',
      status: 'PENDING',
      approved_by: null,
      approved_at: null,
      approval_remark: null,
      created_at: now
    },
    {
      id: 'vb-seed-03',
      booking_code: 'VEH-2569-016',
      vehicle_id: 'veh-05',
      vehicle_name: 'รถบัสปรับอากาศ 42 ที่นั่ง (นำนักเรียนแข่งขัน/ทัศนศึกษา)',
      plate_number: '40-0418 ระยอง',
      driver_id: 'drv-05',
      driver_name: 'นายวิเชียร วงศ์สวัสดิ์',
      permit_doc_no: 'รย 0614/ว 151',
      destination: 'ศูนย์การประชุมแห่งชาติสิริกิติ์ กรุงเทพมหานคร',
      purpose: 'นำตัวแทนนักเรียนเข้าแข่งขันทักษะวิชาชีพและนวัตกรรมสิ่งประดิษฐ์ระดับภาค',
      departure_datetime: `${todayIsoDate(4)}T06:00`,
      return_datetime: `${todayIsoDate(4)}T19:00`,
      passenger_count: 36,
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      requester_id: 'usr-std-02',
      requester_name: 'นายวรพจน์ กิจเจริญ',
      status: 'APPROVED',
      approved_by: 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      approved_at: now,
      approval_remark: 'อนุมัติ พร้อมให้ตรวจเช็คระบบเบรกและลมยางก่อนเดินทาง 1 วัน',
      created_at: now
    }
  ];
}

function getSeedEquipmentCatalog(): BorrowableEquipmentItem[] {
  return [
    {
      id: 'eq-01',
      asset_code: 'AV-67-001',
      name: 'เครื่องโปรเจคเตอร์ Epson Laser 4,500 Lumens',
      category: 'AV_MEDIA',
      category_label: 'อุปกรณ์โสตทัศนูปกรณ์',
      total_qty: 6,
      unit: 'เครื่อง',
      storage_location: 'ห้องโสตทัศนศึกษา อาคารอำนวยการ ชั้น 1',
      condition_note: 'พร้อมสาย HDMI 10 ม. และรีโมท'
    },
    {
      id: 'eq-02',
      asset_code: 'AV-67-014',
      name: 'ชุดไมโครโฟนไร้สายคู่ Shure UHF พร้อมกล่องรับสัญญาณ',
      category: 'AV_MEDIA',
      category_label: 'อุปกรณ์โสตทัศนูปกรณ์',
      total_qty: 8,
      unit: 'ชุด',
      storage_location: 'ห้องโสตทัศนศึกษา อาคารอำนวยการ ชั้น 1',
      condition_note: 'พร้อมถ่านชาร์จสำรอง 4 ก้อน'
    },
    {
      id: 'eq-03',
      asset_code: 'PH-68-003',
      name: 'กล้องถ่ายภาพ Mirrorless Canon EOS R6 + เลนส์ 24-105mm',
      category: 'PHOTO_VIDEO',
      category_label: 'กล้องและงานประชาสัมพันธ์',
      total_qty: 3,
      unit: 'ชุด',
      storage_location: 'งานประชาสัมพันธ์และสื่อสารองค์กร',
      condition_note: 'พร้อม SD Card 128GB และแบตเตอรี่ 2 ก้อน'
    },
    {
      id: 'eq-04',
      asset_code: 'AV-68-022',
      name: 'ชุดลำโพงเคลื่อนที่บลูทูธ 500W พร้อมไมค์ลอย',
      category: 'AV_MEDIA',
      category_label: 'อุปกรณ์โสตทัศนูปกรณ์',
      total_qty: 5,
      unit: 'ชุด',
      storage_location: 'คลังพัสดุกลาง กลุ่มงานบริหารทรัพยากร',
      condition_note: 'ชาร์จแบตเต็ม 100% ใช้งานต่อเนื่อง 6 ชม.'
    },
    {
      id: 'eq-05',
      asset_code: 'IT-68-011',
      name: 'โน้ตบุ๊กนำเสนองานและจัดอบรม (Core i7 / HDMI)',
      category: 'IT_DEVICE',
      category_label: 'คอมพิวเตอร์และไอที',
      total_qty: 10,
      unit: 'เครื่อง',
      storage_location: 'ศูนย์คอมพิวเตอร์และเครือข่าย',
      condition_note: 'ติดตั้ง Office 365 และ Zoom พร้อมใช้งาน'
    },
    {
      id: 'eq-06',
      asset_code: 'TL-67-008',
      name: 'ชุดเครื่องมือช่างพื้นฐานและดิจิทัลมัลติมิเตอร์ Fluke',
      category: 'TOOL_WORKSHOP',
      category_label: 'เครื่องมือช่างและปฏิบัติการ',
      total_qty: 6,
      unit: 'กล่อง',
      storage_location: 'งานอาคารสถานที่และซ่อมบำรุง',
      condition_note: 'ตรวจนับครบ 32 ชิ้นต่อกล่อง'
    },
    {
      id: 'eq-07',
      asset_code: 'EV-67-005',
      name: 'เต็นท์พับสนาม 3x3 เมตร พร้อมโต๊ะลงทะเบียนพับได้',
      category: 'EVENT_GEAR',
      category_label: 'อุปกรณ์จัดกิจกรรมและพิธีการ',
      total_qty: 12,
      unit: 'ชุด',
      storage_location: 'คลังพัสดุอาคารสถานที่',
      condition_note: 'ผ้าใบกันแดดกันฝน สีกรมท่าตราสัญลักษณ์วิทยาลัย'
    }
  ];
}

function getSeedEquipmentBorrows(): EquipmentBorrowRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'eb-seed-01',
      borrow_code: 'BRW-2569-021',
      equipment_id: 'eq-03',
      asset_code: 'PH-68-003',
      equipment_name: 'กล้องถ่ายภาพ Mirrorless Canon EOS R6 + เลนส์ 24-105mm',
      category_label: 'กล้องและงานประชาสัมพันธ์',
      quantity: 1,
      unit: 'ชุด',
      borrow_date: todayIsoDate(-2),
      due_return_date: todayIsoDate(1),
      actual_return_date: null,
      location_used: 'หอประชุมเฉลิมพระเกียรติฯ และสนามกีฬาวิทยาลัย',
      purpose: 'บันทึกภาพกิจกรรมสัปดาห์วิชาการและนิทรรศการสิ่งประดิษฐ์',
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      borrower_id: 'usr-std-01',
      borrower_name: 'นางวิไลลักษณ์ สุขเจริญ',
      status: 'BORROWED',
      approved_by: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
      return_condition: null,
      return_verified_by: null,
      created_at: now
    },
    {
      id: 'eb-seed-02',
      borrow_code: 'BRW-2569-022',
      equipment_id: 'eq-01',
      asset_code: 'AV-67-001',
      equipment_name: 'เครื่องโปรเจคเตอร์ Epson Laser 4,500 Lumens',
      category_label: 'อุปกรณ์โสตทัศนูปกรณ์',
      quantity: 1,
      unit: 'เครื่อง',
      borrow_date: todayIsoDate(-5),
      due_return_date: todayIsoDate(-1), // เกินกำหนดคืน 1 วัน เพื่อแสดงสถานะติดตามคืน
      actual_return_date: null,
      location_used: 'ห้องปฏิบัติการช่างไฟฟ้า อาคาร 4',
      purpose: 'อบรมเชิงปฏิบัติการความปลอดภัยทางไฟฟ้าสำหรับนักศึกษา ปวส.',
      department_name: 'กลุ่มงานวิชาการ',
      borrower_id: 'usr-tch-elec',
      borrower_name: 'นายเกรียงไกร พลังงาน',
      status: 'BORROWED',
      approved_by: 'เจ้าหน้าที่พัสดุ',
      return_condition: null,
      return_verified_by: null,
      created_at: now
    },
    {
      id: 'eb-seed-03',
      borrow_code: 'BRW-2569-023',
      equipment_id: 'eq-02',
      asset_code: 'AV-67-014',
      equipment_name: 'ชุดไมโครโฟนไร้สายคู่ Shure UHF พร้อมกล่องรับสัญญาณ',
      category_label: 'อุปกรณ์โสตทัศนูปกรณ์',
      quantity: 2,
      unit: 'ชุด',
      borrow_date: todayIsoDate(0),
      due_return_date: todayIsoDate(2),
      actual_return_date: null,
      location_used: 'ลานอเนกประสงค์หน้าอาคารอำนวยการ',
      purpose: 'กิจกรรมหน้าเสาธงและพิธีมอบเกียรติบัตรนักเรียนดีเด่น',
      department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
      borrower_id: 'usr-std-02',
      borrower_name: 'นายวรพจน์ กิจเจริญ',
      status: 'PENDING',
      approved_by: null,
      return_condition: null,
      return_verified_by: null,
      created_at: now
    },
    {
      id: 'eb-seed-04',
      borrow_code: 'BRW-2569-020',
      equipment_id: 'eq-04',
      asset_code: 'AV-68-022',
      equipment_name: 'ชุดลำโพงเคลื่อนที่บลูทูธ 500W พร้อมไมค์ลอย',
      category_label: 'อุปกรณ์โสตทัศนูปกรณ์',
      quantity: 1,
      unit: 'ชุด',
      borrow_date: todayIsoDate(-6),
      due_return_date: todayIsoDate(-4),
      actual_return_date: todayIsoDate(-4),
      location_used: 'ศูนย์บริการวิชาชีพชุมชน ต.ทับมา',
      purpose: 'โครงการศูนย์ซ่อมสร้างเพื่อชุมชน (Fix It Center)',
      department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
      borrower_id: 'usr-strat-01',
      borrower_name: 'นายปิยะพงษ์ กิจประเสริฐ',
      status: 'RETURNED',
      approved_by: 'เจ้าหน้าที่พัสดุ',
      return_condition: 'สภาพสมบูรณ์ 100% อุปกรณ์ครบชุด',
      return_verified_by: 'เจ้าหน้าที่พัสดุ (กลุ่มงานบริหารทรัพยากร)',
      created_at: now
    }
  ];
}

function getSeedMaintenanceTickets(): MaintenanceTicket[] {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 18 * 3600 * 1000).toISOString();
  const twoDaysAgo = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  return [
    {
      id: 'mt-seed-01',
      ticket_code: 'MNT-2569-041',
      category: 'MAJOR_MACHINERY',
      category_label: MAINTENANCE_CATEGORY_LABELS.MAJOR_MACHINERY,
      major_code: '20102',
      major_name: 'แผนกวิชาช่างกลโรงงาน / เทคนิคการผลิต',
      title: 'เครื่องกลึง CNC เครื่องที่ 3 ระบบน้ำหล่อเย็นไม่ทำงาน',
      asset_or_location: 'โรงฝึกงานช่างกลโรงงาน อาคารปฏิบัติการ 2 (เครื่อง CNC-03)',
      description: 'ปั๊มน้ำหล่อเย็นมีเสียงดังผิดปกติและไม่จ่ายน้ำขณะกัดชิ้นงาน ต้องการช่างตรวจสอบมอเตอร์และท่อจ่ายน้ำก่อนเปิดสอนภาคปฏิบัติวันพรุ่งนี้',
      urgency: 'URGENT',
      photo_data_url: null,
      photo_name: null,
      reporter_id: 'usr-tch-mech',
      reporter_name: 'นายอนุชา กลึงโลหะ',
      department_name: 'กลุ่มงานวิชาการ',
      status: 'IN_PROGRESS',
      assigned_technician: 'นายธนากร กล้าหาญ (ช่างเทคนิคงานอาคารสถานที่)',
      repair_note: 'ตรวจสอบเบื้องต้นพบตัวกรองตันและซีลปั๊มเสื่อม กำลังเบิกอะไหล่จากคลังพัสดุ',
      received_at: earlier,
      completed_at: null,
      created_at: twoDaysAgo,
      updated_at: earlier
    },
    {
      id: 'mt-seed-02',
      ticket_code: 'MNT-2569-042',
      category: 'ROOM_BUILDING',
      category_label: MAINTENANCE_CATEGORY_LABELS.ROOM_BUILDING,
      major_code: null,
      major_name: null,
      title: 'เครื่องปรับอากาศห้องเรียน 304 น้ำหยดและไม่เย็น',
      asset_or_location: 'อาคารเรียน 3 ชั้น 3 ห้อง 304 (ฝั่งด้านหลัง)',
      description: 'เครื่องปรับอากาศหมายเลขครุภัณฑ์ AC-304-02 มีน้ำรั่วซึมลงบนโต๊ะเรียนและคอมเพรสเซอร์ตัดบ่อย',
      urgency: 'HIGH',
      photo_data_url: null,
      photo_name: null,
      reporter_id: 'usr-tch-it',
      reporter_name: 'นางสาวปาริชาติ พัฒนากิจ',
      department_name: 'กลุ่มงานวิชาการ',
      status: 'PENDING',
      assigned_technician: null,
      repair_note: null,
      received_at: null,
      completed_at: null,
      created_at: now,
      updated_at: now
    },
    {
      id: 'mt-seed-03',
      ticket_code: 'MNT-2569-043',
      category: 'VEHICLE',
      category_label: MAINTENANCE_CATEGORY_LABELS.VEHICLE,
      major_code: null,
      major_name: null,
      title: 'ตรวจเช็คระยะและเปลี่ยนถ่ายน้ำมันเครื่อง รถกระบะ บฉ 7712 ระยอง',
      asset_or_location: 'รถกระบะ 4 ประตู Toyota Hilux Revo (บฉ 7712 ระยอง)',
      description: 'ครบกำหนดเช็คระยะ 110,000 กม. พร้อมตรวจเช็คผ้าเบรกคู่หน้าและไฟเลี้ยวด้านซ้าย',
      urgency: 'NORMAL',
      photo_data_url: null,
      photo_name: null,
      reporter_id: 'drv-04',
      reporter_name: 'นายธนากร กล้าหาญ',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      status: 'PENDING',
      assigned_technician: null,
      repair_note: null,
      received_at: null,
      completed_at: null,
      created_at: earlier,
      updated_at: earlier
    },
    {
      id: 'mt-seed-04',
      ticket_code: 'MNT-2569-039',
      category: 'ASSET_EQUIPMENT',
      category_label: MAINTENANCE_CATEGORY_LABELS.ASSET_EQUIPMENT,
      major_code: null,
      major_name: null,
      title: 'เครื่องถ่ายเอกสารประจำห้องสารบรรณ กระดาษติดถาด 2',
      asset_or_location: 'ห้องธุรการและสารบรรณ อาคารอำนวยการ ชั้น 1',
      description: 'ลูกยางดึงกระดาษถาดที่ 2 สึกหรอ ทำให้ดึงกระดาษ A4 ซ้อนและแจ้งเตือน Paper Jam',
      urgency: 'NORMAL',
      photo_data_url: null,
      photo_name: null,
      reporter_id: 'usr-dept-resource',
      reporter_name: 'นางสาวอารยา ชัยมงคล',
      department_name: 'กลุ่มงานบริหารทรัพยากร',
      status: 'COMPLETED',
      assigned_technician: 'นายกิตติพงศ์ ศรีทอง (งานซ่อมบำรุงครุภัณฑ์)',
      repair_note: 'เปลี่ยนชุดลูกยางดึงกระดาษถาด 2 และทำความสะอาดเซนเซอร์ ทดสอบถ่ายเอกสาร 50 แผ่นผ่านปกติ',
      received_at: twoDaysAgo,
      completed_at: earlier,
      created_at: twoDaysAgo,
      updated_at: earlier
    },
    {
      id: 'mt-seed-05',
      ticket_code: 'MNT-2569-044',
      category: 'MAJOR_MACHINERY',
      category_label: MAINTENANCE_CATEGORY_LABELS.MAJOR_MACHINERY,
      major_code: 'EV01',
      major_name: 'แผนกวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
      title: 'เครื่องวิเคราะห์แบตเตอรี่แรงดันสูง EV จอแสดงผลกะพริบ',
      asset_or_location: 'ศูนย์ฝึกอบรมยานยนต์ไฟฟ้า (EV Lab) อาคารช่างยนต์',
      description: 'สายเชื่อมต่อหัววัดแรงดันหลวมและหน้าจอแสดงผลกะพริบระหว่างการสาธิตการตรวจเช็คเซลล์แบตเตอรี่',
      urgency: 'HIGH',
      photo_data_url: null,
      photo_name: null,
      reporter_id: 'usr-tch-ev',
      reporter_name: 'นายชัชวาลย์ พลังไฟฟ้า',
      department_name: 'กลุ่มงานวิชาการ',
      status: 'IN_PROGRESS',
      assigned_technician: 'ทีมช่างอิเล็กทรอนิกส์และงานพัสดุครุภัณฑ์',
      repair_note: 'กำลังเปลี่ยนขั้วต่อ Connector และคาริเบรตค่าแรงดันใหม่',
      received_at: earlier,
      completed_at: null,
      created_at: earlier,
      updated_at: now
    }
  ];
}

function canManageResourceService(user: EnrichedUser): boolean {
  if (
    user.role_code === 'SUPER_ADMIN' ||
    user.role_code === 'DEPUTY_ADMIN' ||
    user.role_code === 'DEPARTMENT_ADMIN'
  ) {
    return true;
  }
  if (user.department_id === 'dept-resource') return true;
  if (/บริหารทรัพยากร|พัสดุ|อาคาร|ยานพาหนะ|ซ่อมบำรุง|โสต/i.test(user.position_title || '')) {
    return true;
  }
  return false;
}

function timeRangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA;
}

export function createResourceServicesRouter(deps: ResourceServicesRouterDeps) {
  const router = Router();

  const requireStaff = (req: Request, res: Response): EnrichedUser | null => {
    const caller = deps.getAuthUser(req);
    if (!caller) {
      res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งานบริการกลุ่มงานบริหารทรัพยากร' });
      return null;
    }
    if (
      caller.role_code === 'STUDENT' ||
      caller.role_code === 'PARENT' ||
      caller.login_mode === 'EXTERNAL_GUEST'
    ) {
      res.status(403).json({
        success: false,
        error: 'โมดูลบริการกลางกลุ่มงานบริหารทรัพยากรสงวนสิทธิ์สำหรับบุคลากร ครู และผู้บริหารวิทยาลัยฯ'
      });
      return null;
    }
    return caller;
  };

  // Helper loaders with first-run PostgreSQL seeding
  const loadMeetingData = async () => {
    const [storedRooms, storedBookings] = await Promise.all([
      dbGetSetting<MeetingRoomItem[] | null>(KEY_MEETING_ROOMS, null).catch(() => null),
      dbGetSetting<MeetingRoomBooking[] | null>(KEY_MEETING_BOOKINGS, null).catch(() => null)
    ]);
    let rooms = Array.isArray(storedRooms) && storedRooms.length > 0 ? storedRooms : getSeedMeetingRooms();
    let bookings = Array.isArray(storedBookings) && storedBookings.length > 0 ? storedBookings : getSeedMeetingBookings();
    if (!storedRooms || storedRooms.length === 0) {
      await dbSetSetting(KEY_MEETING_ROOMS, rooms).catch(() => {});
    }
    if (!storedBookings || storedBookings.length === 0) {
      await dbSetSetting(KEY_MEETING_BOOKINGS, bookings).catch(() => {});
    }
    return { rooms, bookings };
  };

  const loadVehicleData = async () => {
    const [storedVehicles, storedDrivers, storedBookings] = await Promise.all([
      dbGetSetting<CollegeVehicleItem[] | null>(KEY_VEHICLES, null).catch(() => null),
      dbGetSetting<CollegeDriverItem[] | null>(KEY_DRIVERS, null).catch(() => null),
      dbGetSetting<VehicleBooking[] | null>(KEY_VEHICLE_BOOKINGS, null).catch(() => null)
    ]);
    const vehicles = Array.isArray(storedVehicles) && storedVehicles.length > 0 ? storedVehicles : getSeedVehicles();
    const drivers = Array.isArray(storedDrivers) && storedDrivers.length > 0 ? storedDrivers : getSeedDrivers();
    const bookings = Array.isArray(storedBookings) && storedBookings.length > 0 ? storedBookings : getSeedVehicleBookings();
    if (!storedVehicles || storedVehicles.length === 0) await dbSetSetting(KEY_VEHICLES, vehicles).catch(() => {});
    if (!storedDrivers || storedDrivers.length === 0) await dbSetSetting(KEY_DRIVERS, drivers).catch(() => {});
    if (!storedBookings || storedBookings.length === 0) await dbSetSetting(KEY_VEHICLE_BOOKINGS, bookings).catch(() => {});
    return { vehicles, drivers, bookings };
  };

  const loadEquipmentData = async () => {
    const [storedCatalog, storedBorrows] = await Promise.all([
      dbGetSetting<BorrowableEquipmentItem[] | null>(KEY_EQUIPMENT_CATALOG, null).catch(() => null),
      dbGetSetting<EquipmentBorrowRecord[] | null>(KEY_EQUIPMENT_BORROWS, null).catch(() => null)
    ]);
    const catalog = Array.isArray(storedCatalog) && storedCatalog.length > 0 ? storedCatalog : getSeedEquipmentCatalog();
    const borrows = Array.isArray(storedBorrows) && storedBorrows.length > 0 ? storedBorrows : getSeedEquipmentBorrows();
    if (!storedCatalog || storedCatalog.length === 0) await dbSetSetting(KEY_EQUIPMENT_CATALOG, catalog).catch(() => {});
    if (!storedBorrows || storedBorrows.length === 0) await dbSetSetting(KEY_EQUIPMENT_BORROWS, borrows).catch(() => {});
    return { catalog, borrows };
  };

  const loadMaintenanceTickets = async (): Promise<MaintenanceTicket[]> => {
    const stored = await dbGetSetting<MaintenanceTicket[] | null>(KEY_MAINTENANCE_TICKETS, null).catch(() => null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    const seeded = getSeedMaintenanceTickets();
    await dbSetSetting(KEY_MAINTENANCE_TICKETS, seeded).catch(() => {});
    return seeded;
  };

  // ==========================================================================
  // MODULE 1: MEETING ROOM BOOKING
  // ==========================================================================
  router.get('/resource-services/meeting-rooms', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const { rooms, bookings } = await loadMeetingData();
      const sorted = [...bookings].sort((a, b) =>
        `${b.booking_date} ${b.start_time}`.localeCompare(`${a.booking_date} ${a.start_time}`)
      );
      return res.json({
        success: true,
        data: {
          rooms,
          bookings: sorted,
          can_approve: canManageResourceService(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลห้องประชุมได้' });
    }
  });

  router.post('/resource-services/meeting-rooms/bookings', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const { rooms, bookings } = await loadMeetingData();
      const roomId = String(req.body?.room_id || '').trim();
      const title = String(req.body?.title || '').trim();
      const bookingDate = String(req.body?.booking_date || '').trim();
      const startTime = String(req.body?.start_time || '').trim();
      const endTime = String(req.body?.end_time || '').trim();
      const attendeesCount = Math.max(1, Number(req.body?.attendees_count || 10));
      const requestedEquipment = Array.isArray(req.body?.requested_equipment)
        ? req.body.requested_equipment.map((x: unknown) => String(x)).filter(Boolean)
        : [];
      const requesterPhone = String(req.body?.requester_phone || '').trim();
      const notes = String(req.body?.notes || '').trim();

      if (!roomId || !title || !bookingDate || !startTime || !endTime) {
        return res.status(400).json({ success: false, error: 'กรุณากรอกข้อมูลห้องประชุม หัวข้อ วันที่ และเวลาให้ครบถ้วน' });
      }
      if (startTime >= endTime) {
        return res.status(400).json({ success: false, error: 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น' });
      }

      const room = rooms.find((r) => r.id === roomId);
      if (!room) {
        return res.status(404).json({ success: false, error: 'ไม่พบห้องประชุมที่เลือก' });
      }
      if (attendeesCount > room.capacity) {
        return res.status(400).json({
          success: false,
          error: `จำนวนผู้เข้าประชุม (${attendeesCount} คน) เกินความจุของ${room.name} (รองรับสูงสุด ${room.capacity} คน)`
        });
      }

      // Check time overlap on same room and date
      const conflict = bookings.find(
        (b) =>
          b.room_id === roomId &&
          b.booking_date === bookingDate &&
          (b.status === 'APPROVED' || b.status === 'PENDING') &&
          timeRangesOverlap(startTime, endTime, b.start_time, b.end_time)
      );
      if (conflict) {
        return res.status(409).json({
          success: false,
          error: `ช่วงเวลา ${startTime}-${endTime} น. ทับซ้อนกับการจอง "${conflict.title}" (${conflict.start_time}-${conflict.end_time} น.)`
        });
      }

      const now = new Date().toISOString();
      const newBooking: MeetingRoomBooking = {
        id: `mb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        booking_code: `MRB-2569-${String(bookings.length + 1).padStart(3, '0')}`,
        room_id: room.id,
        room_name: room.name,
        title,
        booking_date: bookingDate,
        start_time: startTime,
        end_time: endTime,
        attendees_count: attendeesCount,
        requested_equipment: requestedEquipment,
        department_name: caller.department?.name_th || 'กลุ่มงานบริหารทรัพยากร',
        requester_id: caller.id,
        requester_name: caller.full_name,
        requester_phone: requesterPhone,
        notes,
        status: 'PENDING',
        approved_by: null,
        approved_at: null,
        approval_remark: null,
        created_at: now
      };

      await dbSetSetting(KEY_MEETING_BOOKINGS, [newBooking, ...bookings]);

      await deps.addAuditLog({
        id: `log-mrb-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'MEETING_ROOM_BOOKING_CREATED',
        target_type: 'DATA_RECORD',
        target_id: newBooking.id,
        details: { booking_code: newBooking.booking_code, room: room.name, booking_date: bookingDate, time: `${startTime}-${endTime}` },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: `ส่งคำขอจอง "${room.name}" เรียบร้อยแล้ว (${newBooking.booking_code})`,
        data: newBooking
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกการจองห้องประชุมได้' });
    }
  });

  router.patch('/resource-services/meeting-rooms/bookings/:id/status', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const bookingId = String(req.params.id || '').trim();
      const nextStatus = String(req.body?.status || '').toUpperCase() as BookingApprovalStatus;
      const remark = String(req.body?.remark || '').trim();

      if (!['APPROVED', 'REJECTED', 'CANCELLED'].includes(nextStatus)) {
        return res.status(400).json({ success: false, error: 'สถานะการอนุมัติไม่ถูกต้อง' });
      }

      const { bookings } = await loadMeetingData();
      const idx = bookings.findIndex((b) => b.id === bookingId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบรายการจองห้องประชุม' });

      const target = bookings[idx];
      const isOwnerCancelling = nextStatus === 'CANCELLED' && target.requester_id === caller.id;
      if (!canManageResourceService(caller) && !isOwnerCancelling) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์การอนุมัติห้องประชุมสงวนไว้สำหรับกลุ่มงานบริหารทรัพยากรและผู้ดูแลระบบ'
        });
      }

      const now = new Date().toISOString();
      const updated: MeetingRoomBooking = {
        ...target,
        status: nextStatus,
        approved_by: caller.full_name,
        approved_at: now,
        approval_remark:
          remark ||
          (nextStatus === 'APPROVED'
            ? 'อนุมัติการจองและแจ้งเจ้าหน้าที่โสตฯ เตรียมห้องแล้ว'
            : nextStatus === 'REJECTED'
            ? 'ไม่อนุมัติการจอง'
            : 'ยกเลิกการจองโดยผู้ขอใช้')
      };

      const nextList = [...bookings];
      nextList[idx] = updated;
      await dbSetSetting(KEY_MEETING_BOOKINGS, nextList);

      await deps.addNotification({
        id: `ntf-mrb-${Date.now()}`,
        recipient_user_id: target.requester_id,
        title: `อัปเดตสถานะจองห้องประชุม (${target.booking_code})`,
        message: `${target.room_name} วันที่ ${target.booking_date} — สถานะ: ${nextStatus === 'APPROVED' ? 'อนุมัติแล้ว' : nextStatus === 'REJECTED' ? 'ไม่อนุมัติ' : 'ยกเลิก'}`,
        type: 'SYSTEM_ALERT',
        link_url: '/meeting_room_booking',
        is_read: false,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: nextStatus === 'APPROVED' ? 'อนุมัติการจองห้องประชุมเรียบร้อยแล้ว' : 'อัปเดตสถานะการจองเรียบร้อยแล้ว',
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอัปเดตสถานะการจองได้' });
    }
  });

  // ==========================================================================
  // MODULE 2: VEHICLE BOOKING
  // ==========================================================================
  router.get('/resource-services/vehicles', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const { vehicles, drivers, bookings } = await loadVehicleData();
      // Compute live status of vehicles & drivers from IN_USE bookings
      const inUseVehicleIds = new Set(bookings.filter((b) => b.status === 'IN_USE').map((b) => b.vehicle_id));
      const onDutyDriverIds = new Set(bookings.filter((b) => b.status === 'IN_USE').map((b) => b.driver_id));

      const enrichedVehicles = vehicles.map((v) => ({
        ...v,
        status: v.status === 'MAINTENANCE' ? 'MAINTENANCE' : inUseVehicleIds.has(v.id) ? 'IN_USE' : 'AVAILABLE'
      }));
      const enrichedDrivers = drivers.map((d) => ({
        ...d,
        status: onDutyDriverIds.has(d.id) ? 'ON_DUTY' : 'READY'
      }));

      const sortedBookings = [...bookings].sort((a, b) =>
        b.departure_datetime.localeCompare(a.departure_datetime)
      );

      return res.json({
        success: true,
        data: {
          vehicles: enrichedVehicles,
          drivers: enrichedDrivers,
          bookings: sortedBookings,
          can_approve: canManageResourceService(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลยานพาหนะส่วนกลางได้' });
    }
  });

  router.post('/resource-services/vehicles/bookings', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const { vehicles, drivers, bookings } = await loadVehicleData();
      const rawVehicleId = String(req.body?.vehicle_id || 'AUTO_ASSIGN').trim() || 'AUTO_ASSIGN';
      const driverId = String(req.body?.driver_id || '').trim();
      const permitDocNo = String(req.body?.permit_doc_no || '').trim() || 'ขออนุญาตผ่านระบบ MIS';
      const destination = String(req.body?.destination || '').trim();
      const purpose = String(req.body?.purpose || '').trim();
      const departureDatetime = String(req.body?.departure_datetime || '').trim();
      const returnDatetime = String(req.body?.return_datetime || '').trim();
      const passengerCount = Math.max(1, Number(req.body?.passenger_count || 1));
      const requestType: 'OFFICIAL_VEHICLE' | 'VIP_COURTESY_CAR' =
        String(req.body?.request_type || '').toUpperCase() === 'VIP_COURTESY_CAR'
          ? 'VIP_COURTESY_CAR'
          : 'OFFICIAL_VEHICLE';

      const requesterName = String(req.body?.requester_name || caller.full_name || '').trim() || caller.full_name;
      const requesterPosition =
        String(req.body?.requester_position || caller.position_title || caller.role?.name_th || '').trim() ||
        'บุคลากรวิทยาลัย';
      const departmentName =
        String(req.body?.department_name || caller.department?.name_th || '').trim() ||
        'กลุ่มงานบริหารทั่วไป';
      const requesterEmail = String(req.body?.requester_email || caller.email || '').trim();
      const requesterPhone = String(req.body?.requester_phone || caller.phone || '').trim();
      const passengerNames: string[] = Array.isArray(req.body?.passenger_names)
        ? req.body.passenger_names.map((n: unknown) => String(n || '').trim()).filter(Boolean)
        : typeof req.body?.passenger_names === 'string'
        ? req.body.passenger_names
            .split(/\r?\n|,/)
            .map((s: string) => s.trim())
            .filter(Boolean)
        : [];

      if (!destination || !purpose || !departureDatetime || !returnDatetime) {
        return res.status(400).json({
          success: false,
          error: 'กรุณากรอกสถานที่ไปราชการ วัตถุประสงค์ และวันเวลาไป-กลับให้ครบถ้วน'
        });
      }
      if (departureDatetime >= returnDatetime) {
        return res.status(400).json({ success: false, error: 'วันเวลากลับต้องมากกว่าวันเวลาออกเดินทาง' });
      }

      let vehicle: CollegeVehicleItem | undefined;
      if (rawVehicleId === 'AUTO_ASSIGN') {
        const preferredTypes =
          requestType === 'VIP_COURTESY_CAR' ? ['SUV', 'VAN', 'PICKUP', 'BUS'] : ['VAN', 'SUV', 'PICKUP', 'BUS'];
        const nonConflicting = vehicles.filter((v) => {
          if (v.status === 'MAINTENANCE' || v.seats < passengerCount) return false;
          const hasConflict = bookings.some(
            (b) =>
              b.vehicle_id === v.id &&
              ['APPROVED', 'IN_USE', 'PENDING'].includes(b.status) &&
              timeRangesOverlap(departureDatetime, returnDatetime, b.departure_datetime, b.return_datetime)
          );
          return !hasConflict;
        });
        nonConflicting.sort(
          (a, b) => preferredTypes.indexOf(a.vehicle_type) - preferredTypes.indexOf(b.vehicle_type)
        );
        vehicle = nonConflicting[0];
      } else {
        vehicle = vehicles.find((v) => v.id === rawVehicleId);
        if (!vehicle) return res.status(404).json({ success: false, error: 'ไม่พบยานพาหนะที่เลือก' });

        if (passengerCount > vehicle.seats) {
          return res.status(400).json({
            success: false,
            error: `จำนวนผู้โดยสาร (${passengerCount} คน) เกินจำนวนที่นั่งของรถ (${vehicle.seats} ที่นั่ง)`
          });
        }

        const conflict = bookings.find(
          (b) =>
            b.vehicle_id === vehicle!.id &&
            ['APPROVED', 'IN_USE', 'PENDING'].includes(b.status) &&
            timeRangesOverlap(departureDatetime, returnDatetime, b.departure_datetime, b.return_datetime)
        );
        if (conflict) {
          return res.status(409).json({
            success: false,
            error: `รถทะเบียน ${vehicle.plate_number} มีคิวใช้งานทับซ้อนกับภารกิจ "${conflict.destination}" (${conflict.booking_code})`
          });
        }
      }

      const driver = vehicle
        ? drivers.find((d) => d.id === (driverId || vehicle!.default_driver_id)) || drivers[0]
        : null;

      const thaiYear = new Date().getFullYear() + 543;
      const now = new Date().toISOString();
      const newBooking: VehicleBooking = {
        id: `vb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        booking_code: `VEH-${thaiYear}-${String(bookings.length + 1).padStart(3, '0')}`,
        request_type: requestType,
        vehicle_id: vehicle ? vehicle.id : 'PENDING_ASSIGNMENT',
        vehicle_name: vehicle
          ? vehicle.vehicle_name
          : requestType === 'VIP_COURTESY_CAR'
          ? 'รถรับรอง (รอเจ้าหน้าที่จัดสรร)'
          : 'รถยนต์ส่วนกลาง (รอเจ้าหน้าที่จัดสรร)',
        plate_number: vehicle ? vehicle.plate_number : 'รอจัดสรรทะเบียน',
        driver_id: driver ? driver.id : 'PENDING_DRIVER',
        driver_name: driver ? driver.full_name : 'รอจัดสรรพนักงานขับรถ',
        permit_doc_no: permitDocNo,
        destination,
        purpose,
        departure_datetime: departureDatetime,
        return_datetime: returnDatetime,
        passenger_count: passengerCount,
        passenger_names: passengerNames,
        department_name: departmentName,
        requester_id: caller.id,
        requester_name: requesterName,
        requester_position: requesterPosition,
        requester_email: requesterEmail,
        requester_phone: requesterPhone,
        status: 'PENDING',
        approved_by: null,
        approved_at: null,
        approval_remark: null,
        created_at: now
      };

      await dbSetSetting(KEY_VEHICLE_BOOKINGS, [newBooking, ...bookings]);

      await deps.addAuditLog({
        id: `log-veh-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'VEHICLE_BOOKING_REQUESTED',
        target_type: 'DATA_RECORD',
        target_id: newBooking.id,
        details: {
          booking_code: newBooking.booking_code,
          request_type: requestType,
          plate: newBooking.plate_number,
          permit_doc_no: permitDocNo,
          destination
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: `ยื่นคำขออนุญาตใช้${
          requestType === 'VIP_COURTESY_CAR' ? 'รถรับรอง' : 'รถยนต์ส่วนกลาง'
        }เรียบร้อยแล้ว (${newBooking.booking_code})`,
        data: newBooking
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถส่งคำขอใช้ยานพาหนะได้' });
    }
  });

  router.patch('/resource-services/vehicles/bookings/:id/status', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const bookingId = String(req.params.id || '').trim();
      const nextStatus = String(req.body?.status || '').toUpperCase() as VehicleBookingStatus;
      const remark = String(req.body?.remark || '').trim();
      const assignedDriverId = req.body?.driver_id ? String(req.body.driver_id).trim() : null;
      const assignedVehicleId = req.body?.vehicle_id ? String(req.body.vehicle_id).trim() : null;

      if (!['APPROVED', 'IN_USE', 'COMPLETED', 'REJECTED', 'CANCELLED'].includes(nextStatus)) {
        return res.status(400).json({ success: false, error: 'สถานะคำขอใช้รถไม่ถูกต้อง' });
      }

      const { vehicles, drivers, bookings } = await loadVehicleData();
      const idx = bookings.findIndex((b) => b.id === bookingId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบคำขอใช้รถราชการ' });

      const target = bookings[idx];
      const isOwnerCancelling = nextStatus === 'CANCELLED' && target.requester_id === caller.id;
      if (!canManageResourceService(caller) && !isOwnerCancelling) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์การอนุมัติและปล่อยรถราชการสงวนไว้สำหรับกลุ่มงานบริหารทรัพยากรและผู้ดูแลระบบ'
        });
      }

      const nextVehicle = assignedVehicleId ? vehicles.find((v) => v.id === assignedVehicleId) : null;
      const nextDriver = assignedDriverId
        ? drivers.find((d) => d.id === assignedDriverId)
        : nextVehicle
        ? drivers.find((d) => d.id === nextVehicle.default_driver_id)
        : null;
      const now = new Date().toISOString();
      const updated: VehicleBooking = {
        ...target,
        vehicle_id: nextVehicle ? nextVehicle.id : target.vehicle_id,
        vehicle_name: nextVehicle ? nextVehicle.vehicle_name : target.vehicle_name,
        plate_number: nextVehicle ? nextVehicle.plate_number : target.plate_number,
        driver_id: nextDriver ? nextDriver.id : target.driver_id,
        driver_name: nextDriver ? nextDriver.full_name : target.driver_name,
        status: nextStatus,
        approved_by: caller.full_name,
        approved_at: now,
        approval_remark:
          remark ||
          (nextStatus === 'APPROVED'
            ? 'อนุมัติใช้รถราชการและมอบหมายพนักงานขับรถแล้ว'
            : nextStatus === 'IN_USE'
            ? 'ปล่อยรถออกปฏิบัติภารกิจราชการ'
            : nextStatus === 'COMPLETED'
            ? 'กลับถึงวิทยาลัยฯ และตรวจรับรถเรียบร้อย'
            : nextStatus === 'REJECTED'
            ? 'ไม่อนุมัติคำขอใช้รถ'
            : 'ยกเลิกคำขอใช้รถ')
      };

      const nextList = [...bookings];
      nextList[idx] = updated;
      await dbSetSetting(KEY_VEHICLE_BOOKINGS, nextList);

      return res.json({
        success: true,
        message: 'อัปเดตสถานะการจองยานพาหนะส่วนกลางเรียบร้อยแล้ว',
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอัปเดตสถานะคำขอใช้รถได้' });
    }
  });

  // ==========================================================================
  // MODULE 3: EQUIPMENT BORROWING
  // ==========================================================================
  router.get('/resource-services/equipment', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const { catalog, borrows } = await loadEquipmentData();
      const today = todayIsoDate(0);

      const enrichedCatalog = catalog.map((item) => {
        const borrowedQty = borrows
          .filter((b) => b.equipment_id === item.id && b.status === 'BORROWED')
          .reduce((sum, b) => sum + b.quantity, 0);
        const pendingQty = borrows
          .filter((b) => b.equipment_id === item.id && b.status === 'PENDING')
          .reduce((sum, b) => sum + b.quantity, 0);
        return {
          ...item,
          borrowed_qty: borrowedQty,
          pending_qty: pendingQty,
          available_qty: Math.max(0, item.total_qty - borrowedQty)
        };
      });

      const enrichedBorrows = [...borrows]
        .map((b) => ({
          ...b,
          is_overdue: b.status === 'BORROWED' && b.due_return_date < today
        }))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));

      return res.json({
        success: true,
        data: {
          catalog: enrichedCatalog,
          borrows: enrichedBorrows,
          can_approve: canManageResourceService(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลยืม-คืนพัสดุและครุภัณฑ์ได้' });
    }
  });

  router.post('/resource-services/equipment/borrow', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const { catalog, borrows } = await loadEquipmentData();
      const equipmentId = String(req.body?.equipment_id || '').trim();
      const quantity = Math.max(1, Number(req.body?.quantity || 1));
      const borrowDate = String(req.body?.borrow_date || todayIsoDate(0)).trim();
      const dueReturnDate = String(req.body?.due_return_date || '').trim();
      const locationUsed = String(req.body?.location_used || '').trim();
      const purpose = String(req.body?.purpose || '').trim();

      if (!equipmentId || !dueReturnDate || !locationUsed || !purpose) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุอุปกรณ์ กำหนดวันส่งคืน สถานที่นำไปใช้งาน และวัตถุประสงค์ให้ครบถ้วน'
        });
      }
      if (dueReturnDate < borrowDate) {
        return res.status(400).json({ success: false, error: 'กำหนดวันส่งคืนต้องไม่น้อยกว่าวันที่ยืม' });
      }

      const eq = catalog.find((item) => item.id === equipmentId);
      if (!eq) return res.status(404).json({ success: false, error: 'ไม่พบรายการครุภัณฑ์ที่เลือก' });

      const currentBorrowed = borrows
        .filter((b) => b.equipment_id === eq.id && b.status === 'BORROWED')
        .reduce((sum, b) => sum + b.quantity, 0);
      const availableQty = Math.max(0, eq.total_qty - currentBorrowed);

      if (quantity > availableQty) {
        return res.status(409).json({
          success: false,
          error: `จำนวนที่ขอยืม (${quantity} ${eq.unit}) เกินยอดคงเหลือปัจจุบัน (${availableQty} ${eq.unit})`
        });
      }

      const now = new Date().toISOString();
      const newRecord: EquipmentBorrowRecord = {
        id: `eb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        borrow_code: `BRW-2569-${String(borrows.length + 1).padStart(3, '0')}`,
        equipment_id: eq.id,
        asset_code: eq.asset_code,
        equipment_name: eq.name,
        category_label: eq.category_label,
        quantity,
        unit: eq.unit,
        borrow_date: borrowDate,
        due_return_date: dueReturnDate,
        actual_return_date: null,
        location_used: locationUsed,
        purpose,
        department_name: caller.department?.name_th || 'กลุ่มงานวิชาการ',
        borrower_id: caller.id,
        borrower_name: caller.full_name,
        status: 'PENDING',
        approved_by: null,
        return_condition: null,
        return_verified_by: null,
        created_at: now
      };

      await dbSetSetting(KEY_EQUIPMENT_BORROWS, [newRecord, ...borrows]);

      await deps.addAuditLog({
        id: `log-brw-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'EQUIPMENT_BORROW_REQUESTED',
        target_type: 'DATA_RECORD',
        target_id: newRecord.id,
        details: { borrow_code: newRecord.borrow_code, equipment: eq.name, quantity, due_return_date: dueReturnDate },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: `ส่งคำขอยืม "${eq.name}" จำนวน ${quantity} ${eq.unit} เรียบร้อยแล้ว (${newRecord.borrow_code})`,
        data: newRecord
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกคำขอยืมพัสดุได้' });
    }
  });

  router.patch('/resource-services/equipment/borrow/:id/status', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const recordId = String(req.params.id || '').trim();
      const nextStatus = String(req.body?.status || '').toUpperCase() as EquipmentBorrowStatus;
      const returnCondition = String(req.body?.return_condition || '').trim();

      if (!['BORROWED', 'RETURNED', 'REJECTED', 'CANCELLED'].includes(nextStatus)) {
        return res.status(400).json({ success: false, error: 'สถานะการยืม-คืนไม่ถูกต้อง' });
      }

      const { catalog, borrows } = await loadEquipmentData();
      const idx = borrows.findIndex((b) => b.id === recordId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบรายการยืมครุภัณฑ์' });

      const target = borrows[idx];
      const isOwnerCancelling = nextStatus === 'CANCELLED' && target.borrower_id === caller.id;
      if (!canManageResourceService(caller) && !isOwnerCancelling) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์การอนุมัติจ่ายและรับคืนครุภัณฑ์สงวนไว้สำหรับเจ้าหน้าที่พัสดุและผู้ดูแลระบบ'
        });
      }

      if (nextStatus === 'BORROWED') {
        const eq = catalog.find((c) => c.id === target.equipment_id);
        if (eq) {
          const currentBorrowed = borrows
            .filter((b) => b.equipment_id === eq.id && b.status === 'BORROWED' && b.id !== target.id)
            .reduce((sum, b) => sum + b.quantity, 0);
          if (currentBorrowed + target.quantity > eq.total_qty) {
            return res.status(409).json({
              success: false,
              error: `ยอดคงเหลือของ ${eq.name} ไม่เพียงพอสำหรับการอนุมัติจ่ายในขณะนี้`
            });
          }
        }
      }

      const today = todayIsoDate(0);
      const updated: EquipmentBorrowRecord = {
        ...target,
        status: nextStatus,
        approved_by: nextStatus === 'BORROWED' || nextStatus === 'REJECTED' ? caller.full_name : target.approved_by,
        actual_return_date: nextStatus === 'RETURNED' ? today : target.actual_return_date,
        return_condition:
          nextStatus === 'RETURNED'
            ? returnCondition || 'ตรวจรับคืนสภาพปกติ อุปกรณ์ครบถ้วน'
            : target.return_condition,
        return_verified_by: nextStatus === 'RETURNED' ? caller.full_name : target.return_verified_by
      };

      const nextList = [...borrows];
      nextList[idx] = updated;
      await dbSetSetting(KEY_EQUIPMENT_BORROWS, nextList);

      return res.json({
        success: true,
        message:
          nextStatus === 'BORROWED'
            ? 'อนุมัติจ่ายครุภัณฑ์เรียบร้อยแล้ว'
            : nextStatus === 'RETURNED'
            ? 'บันทึกการรับคืนพัสดุ/ครุภัณฑ์เรียบร้อยแล้ว'
            : 'อัปเดตสถานะคำขอยืมเรียบร้อยแล้ว',
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอัปเดตสถานะการยืม-คืนได้' });
    }
  });

  // ==========================================================================
  // MODULE 4: SMART MAINTENANCE (ONLINE REPAIR SYSTEM)
  // ==========================================================================
  router.get('/resource-services/maintenance', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const tickets = await loadMaintenanceTickets();
      const sorted = [...tickets].sort((a, b) => b.created_at.localeCompare(a.created_at));
      return res.json({
        success: true,
        data: {
          tickets: sorted,
          majors: TEN_COLLEGE_MAJORS,
          can_manage: canManageResourceService(caller)
        }
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถโหลดข้อมูลระบบแจ้งซ่อมออนไลน์ได้' });
    }
  });

  router.post('/resource-services/maintenance/tickets', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    try {
      const category = String(req.body?.category || 'ASSET_EQUIPMENT') as MaintenanceCategory;
      const majorCode = req.body?.major_code ? String(req.body.major_code).trim() : null;
      const title = String(req.body?.title || '').trim();
      const assetOrLocation = String(req.body?.asset_or_location || '').trim();
      const description = String(req.body?.description || '').trim();
      const urgency = (['URGENT', 'HIGH', 'NORMAL'].includes(String(req.body?.urgency || '').toUpperCase())
        ? String(req.body.urgency).toUpperCase()
        : 'NORMAL') as 'URGENT' | 'HIGH' | 'NORMAL';
      const photoDataUrl = typeof req.body?.photo_data_url === 'string' && req.body.photo_data_url.startsWith('data:image/')
        ? req.body.photo_data_url.slice(0, 2_500_000)
        : null;
      const photoName = req.body?.photo_name ? String(req.body.photo_name).slice(0, 120) : null;

      if (!MAINTENANCE_CATEGORY_LABELS[category]) {
        return res.status(400).json({ success: false, error: 'หมวดหมู่การแจ้งซ่อมไม่ถูกต้อง' });
      }
      if (!title || !assetOrLocation || !description) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุหัวข้ออาการชำรุด สถานที่/รหัสครุภัณฑ์ และรายละเอียดอาการให้ครบถ้วน'
        });
      }

      const matchedMajor =
        category === 'MAJOR_MACHINERY' && majorCode
          ? TEN_COLLEGE_MAJORS.find((m) => m.code === majorCode) || null
          : null;

      if (category === 'MAJOR_MACHINERY' && !matchedMajor) {
        return res.status(400).json({ success: false, error: 'กรุณาเลือกแผนกวิชาที่เกี่ยวข้อง (ทั้ง 10 สาขา)' });
      }

      const tickets = await loadMaintenanceTickets();
      const now = new Date().toISOString();
      const newTicket: MaintenanceTicket = {
        id: `mt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        ticket_code: `MNT-2569-${String(tickets.length + 40).padStart(3, '0')}`,
        category,
        category_label: MAINTENANCE_CATEGORY_LABELS[category],
        major_code: matchedMajor?.code || null,
        major_name: matchedMajor?.name_th || null,
        title,
        asset_or_location: assetOrLocation,
        description,
        urgency,
        photo_data_url: photoDataUrl,
        photo_name: photoName,
        reporter_id: caller.id,
        reporter_name: caller.full_name,
        department_name: caller.department?.name_th || 'กลุ่มงานวิชาการ',
        status: 'PENDING',
        assigned_technician: null,
        repair_note: null,
        received_at: null,
        completed_at: null,
        created_at: now,
        updated_at: now
      };

      await dbSetSetting(KEY_MAINTENANCE_TICKETS, [newTicket, ...tickets]);

      await deps.addAuditLog({
        id: `log-mnt-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'SMART_MAINTENANCE_TICKET_CREATED',
        target_type: 'DATA_RECORD',
        target_id: newTicket.id,
        details: {
          ticket_code: newTicket.ticket_code,
          category: newTicket.category_label,
          major_name: newTicket.major_name,
          urgency
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: urgency === 'URGENT' ? 'WARNING' : 'INFO',
        is_immutable: true,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message: `เปิดใบแจ้งซ่อมออนไลน์เรียบร้อยแล้ว (${newTicket.ticket_code})`,
        data: newTicket
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถบันทึกใบแจ้งซ่อมได้' });
    }
  });

  router.patch('/resource-services/maintenance/tickets/:id/status', async (req: Request, res: Response) => {
    const caller = requireStaff(req, res);
    if (!caller) return;
    if (!canManageResourceService(caller)) {
      return res.status(403).json({
        success: false,
        error: 'สิทธิ์การรับเรื่องและอัปเดตสถานะงานซ่อมสงวนไว้สำหรับเจ้าหน้าที่งานอาคารสถานที่/พัสดุ และผู้ดูแลระบบ'
      });
    }

    try {
      const ticketId = String(req.params.id || '').trim();
      const nextStatus = String(req.body?.status || '').toUpperCase() as MaintenanceWorkflowStatus;
      const assignedTechnician = String(req.body?.assigned_technician || '').trim();
      const repairNote = String(req.body?.repair_note || '').trim();

      if (!['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(nextStatus)) {
        return res.status(400).json({ success: false, error: 'สถานะงานซ่อมไม่ถูกต้อง' });
      }

      const tickets = await loadMaintenanceTickets();
      const idx = tickets.findIndex((t) => t.id === ticketId);
      if (idx === -1) return res.status(404).json({ success: false, error: 'ไม่พบใบแจ้งซ่อมที่ต้องการอัปเดต' });

      const target = tickets[idx];
      const now = new Date().toISOString();
      const updated: MaintenanceTicket = {
        ...target,
        status: nextStatus,
        assigned_technician: assignedTechnician || target.assigned_technician || `${caller.full_name} (ทีมช่างซ่อมบำรุง)`,
        repair_note:
          repairNote ||
          target.repair_note ||
          (nextStatus === 'IN_PROGRESS'
            ? 'รับเรื่องแจ้งซ่อมและมอบหมายช่างเข้าตรวจสอบหน้างานแล้ว'
            : nextStatus === 'COMPLETED'
            ? 'ดำเนินการซ่อมแซมและทดสอบการใช้งานเรียบร้อยแล้ว'
            : null),
        received_at: nextStatus === 'IN_PROGRESS' && !target.received_at ? now : target.received_at || now,
        completed_at: nextStatus === 'COMPLETED' ? now : null,
        updated_at: now
      };

      const nextList = [...tickets];
      nextList[idx] = updated;
      await dbSetSetting(KEY_MAINTENANCE_TICKETS, nextList);

      await deps.addNotification({
        id: `ntf-mnt-${Date.now()}`,
        recipient_user_id: target.reporter_id,
        title: `อัปเดตงานแจ้งซ่อม ${target.ticket_code}`,
        message: `"${target.title}" — สถานะปัจจุบัน: ${
          nextStatus === 'PENDING' ? 'รอรับเรื่อง' : nextStatus === 'IN_PROGRESS' ? 'กำลังซ่อม' : 'ซ่อมเสร็จสิ้น'
        }`,
        type: 'SYSTEM_ALERT',
        link_url: '/smart_maintenance',
        is_read: false,
        created_at: now
      }).catch(() => {});

      return res.json({
        success: true,
        message:
          nextStatus === 'IN_PROGRESS'
            ? 'รับเรื่องและเปลี่ยนสถานะเป็น "กำลังซ่อม" เรียบร้อยแล้ว'
            : nextStatus === 'COMPLETED'
            ? 'บันทึกสถานะ "ซ่อมเสร็จสิ้น" เรียบร้อยแล้ว'
            : 'อัปเดตสถานะงานแจ้งซ่อมเรียบร้อยแล้ว',
        data: updated
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'ไม่สามารถอัปเดตสถานะงานซ่อมได้' });
    }
  });

  return router;
}
