import React, { useState, useEffect, useMemo } from 'react';
import {
  Car,
  QrCode,
  Plus,
  Clock,
  LogIn,
  LogOut,
  Search,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

interface VehicleGateAccessModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type VehicleType = 'รถจักรยานยนต์' | 'รถยนต์ส่วนบุคคล' | 'รถรับ-ส่งนักเรียน' | 'รถผู้มาติดต่อ';

interface RegisteredVehicle {
  id: string;
  passQrCode: string;
  plateNumber: string;
  vehicleType: VehicleType;
  ownerName: string;
  affiliation: string;
  insideCampus: boolean;
  lastActionTime: string;
}

interface GateLog {
  id: string;
  passQrCode: string;
  plateNumber: string;
  ownerName: string;
  direction: 'IN' | 'OUT';
  timestamp: string;
  gateName: string;
}

const STORAGE_VEHICLES = 'trct_gate_vehicles_v1';
const STORAGE_GATE_LOGS = 'trct_gate_logs_v1';

const INITIAL_VEHICLES: RegisteredVehicle[] = [
  {
    id: 'VH-01',
    passQrCode: 'QR-TRCT-M001',
    plateNumber: '1กข 4521 ระยอง',
    vehicleType: 'รถจักรยานยนต์',
    ownerName: 'นายกิตติภพ วงศ์สวัสดิ์',
    affiliation: 'ปวช.2 ช่างไฟฟ้ากำลัง',
    insideCampus: true,
    lastActionTime: '07:45 น.',
  },
  {
    id: 'VH-02',
    passQrCode: 'QR-TRCT-C014',
    plateNumber: 'กต 8899 ระยอง',
    vehicleType: 'รถยนต์ส่วนบุคคล',
    ownerName: 'อาจารย์สมศักดิ์ วิริยะกุล',
    affiliation: 'แผนกวิชาช่างไฟฟ้ากำลัง',
    insideCampus: true,
    lastActionTime: '07:30 น.',
  },
  {
    id: 'VH-03',
    passQrCode: 'QR-TRCT-V005',
    plateNumber: '30-1124 ระยอง',
    vehicleType: 'รถรับ-ส่งนักเรียน',
    ownerName: 'นายสมชาย ขับรถรับส่ง',
    affiliation: 'สายมาบตาพุด - บ้านฉาง',
    insideCampus: false,
    lastActionTime: '08:10 น.',
  },
];

const INITIAL_LOGS: GateLog[] = [
  {
    id: 'GL-01',
    passQrCode: 'QR-TRCT-M001',
    plateNumber: '1กข 4521 ระยอง',
    ownerName: 'นายกิตติภพ วงศ์สวัสดิ์',
    direction: 'IN',
    timestamp: '2026-03-02 07:45:12',
    gateName: 'ประตู 1 (หน้าวิทยาลัยฯ)',
  },
  {
    id: 'GL-02',
    passQrCode: 'QR-TRCT-V005',
    plateNumber: '30-1124 ระยอง',
    ownerName: 'นายสมชาย ขับรถรับส่ง',
    direction: 'OUT',
    timestamp: '2026-03-02 08:10:05',
    gateName: 'ประตู 1 (หน้าวิทยาลัยฯ)',
  },
];

export const VehicleGateAccessModule: React.FC<VehicleGateAccessModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [vehicles, setVehicles] = useState<RegisteredVehicle[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_VEHICLES);
      return saved ? JSON.parse(saved) : INITIAL_VEHICLES;
    } catch {
      return INITIAL_VEHICLES;
    }
  });
  const [logs, setLogs] = useState<GateLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_GATE_LOGS);
      return saved ? JSON.parse(saved) : INITIAL_LOGS;
    } catch {
      return INITIAL_LOGS;
    }
  });

  const [plate, setPlate] = useState('');
  const [vType, setVType] = useState<VehicleType>('รถจักรยานยนต์');
  const [owner, setOwner] = useState('');
  const [affil, setAffil] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VEHICLES, JSON.stringify(vehicles));
    } catch {
      // ignore
    }
  }, [vehicles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GATE_LOGS, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }, [logs]);

  const filteredVehicles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (!q) return true;
      return (
        v.plateNumber.toLowerCase().includes(q) ||
        v.ownerName.toLowerCase().includes(q) ||
        v.passQrCode.toLowerCase().includes(q)
      );
    });
  }, [vehicles, searchTerm]);

  const handleRegisterVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plate.trim() || !owner.trim()) {
      onShowToast?.('กรุณากรอกเลขทะเบียนรถและชื่อผู้ขับขี่', 'error');
      return;
    }
    const prefix = vType === 'รถจักรยานยนต์' ? 'M' : vType === 'รถยนต์ส่วนบุคคล' ? 'C' : vType === 'รถรับ-ส่งนักเรียน' ? 'V' : 'G';
    const item: RegisteredVehicle = {
      id: `VH-${Date.now()}`,
      passQrCode: `QR-TRCT-${prefix}${String(vehicles.length + 1).padStart(3, '0')}`,
      plateNumber: plate.trim(),
      vehicleType: vType,
      ownerName: owner.trim(),
      affiliation: affil.trim() || '-',
      insideCampus: false,
      lastActionTime: '-',
    };
    setVehicles((prev) => [item, ...prev]);
    setPlate('');
    setOwner('');
    setAffil('');
    onShowToast?.(`ลงทะเบียนบัตรผ่าน/QR ${item.passQrCode} เรียบร้อยแล้ว`, 'success');
  };

  const handleGateScan = (v: RegisteredVehicle, direction: 'IN' | 'OUT') => {
    const now = new Date();
    const timeStr = now.toTimeString().slice(0, 5) + ' น.';
    const fullTs = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 8)}`;

    setVehicles((prev) =>
      prev.map((item) =>
        item.id === v.id
          ? { ...item, insideCampus: direction === 'IN', lastActionTime: timeStr }
          : item
      )
    );
    setLogs((prev) => [
      {
        id: `GL-${Date.now()}`,
        passQrCode: v.passQrCode,
        plateNumber: v.plateNumber,
        ownerName: v.ownerName,
        direction,
        timestamp: fullTs,
        gateName: 'ประตู 1 (หน้าวิทยาลัยฯ)',
      },
      ...prev,
    ]);
    onShowToast?.(
      `บันทึกเวลา ${direction === 'IN' ? 'เข้า' : 'ออก'} ประตูวิทยาลัยฯ (${v.plateNumber}) แล้ว`,
      'success'
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-slate-800 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Car className="w-6 h-6 text-sky-200" />
          </div>
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
              ระบบลงทะเบียนบัตรผ่าน/QR ยานพาหนะ และบันทึกเวลาเข้า-ออกประตูวิทยาลัยฯ
            </h1>
            <p className="text-sm text-sky-100/90 mt-1">
              จยย. • รถยนต์ • รถรับ-ส่ง • รถผู้มาติดต่อ | สแกนบัตรผ่านเข้า-ออกประตูอัตโนมัติ | ผู้ปฏิบัติงาน: {currentUser.full_name}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <form
          onSubmit={handleRegisterVehicle}
          className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5 h-fit"
        >
          <h3 className="font-bold text-slate-900 border-b pb-2 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            ลงทะเบียนบัตรผ่าน / QR ยานพาหนะ
          </h3>
          <select
            value={vType}
            onChange={(e) => setVType(e.target.value as VehicleType)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="รถจักรยานยนต์">รถจักรยานยนต์</option>
            <option value="รถยนต์ส่วนบุคคล">รถยนต์ส่วนบุคคล</option>
            <option value="รถรับ-ส่งนักเรียน">รถรับ-ส่งนักเรียน</option>
            <option value="รถผู้มาติดต่อ">รถผู้มาติดต่อ</option>
          </select>
          <input
            type="text"
            value={plate}
            onChange={(e) => setPlate(e.target.value)}
            placeholder="เลขทะเบียนรถ (เช่น 1กข 1234 ระยอง)"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <input
            type="text"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            placeholder="ชื่อเจ้าของ / ผู้ขับขี่"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            required
          />
          <input
            type="text"
            value={affil}
            onChange={(e) => setAffil(e.target.value)}
            placeholder="สาขา / หน่วยงาน / จุดประสงค์ติดต่อ"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm"
          >
            ออกบัตรผ่าน / QR ยานพาหนะ
          </button>
        </form>

        <div className="xl:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900">
                ทะเบียนยานพาหนะ ({filteredVehicles.length} คัน)
              </h3>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ค้นหาทะเบียน / รหัส QR..."
                  className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-52"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredVehicles.map((v) => (
                <div
                  key={v.id}
                  className="border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 flex items-center gap-1">
                        <QrCode className="w-3 h-3" /> {v.passQrCode}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {v.vehicleType}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          v.insideCampus
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {v.insideCampus ? 'อยู่ภายในวิทยาลัย' : 'ออกนอกวิทยาลัยแล้ว'}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900 mt-1">
                      {v.plateNumber} — {v.ownerName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {v.affiliation} • ล่าสุด: {v.lastActionTime}
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleGateScan(v, 'IN')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <LogIn className="w-3.5 h-3.5" /> สแกนเข้า
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGateScan(v, 'OUT')}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <LogOut className="w-3.5 h-3.5" /> สแกนออก
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              บันทึกเวลาเข้า-ออกประตูวิทยาลัยฯ ล่าสุด
            </h3>
            <div className="divide-y divide-slate-100 text-xs">
              {logs.slice(0, 8).map((l) => (
                <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span
                      className={`font-bold px-2 py-0.5 rounded mr-2 ${
                        l.direction === 'IN'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {l.direction === 'IN' ? 'เข้า' : 'ออก'}
                    </span>
                    <span className="font-semibold text-slate-900">{l.plateNumber}</span> ({l.ownerName})
                  </div>
                  <span className="text-slate-500">{l.timestamp}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
