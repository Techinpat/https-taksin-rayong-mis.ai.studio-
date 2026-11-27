import React, { useState, useMemo } from 'react';
import {
  Map,
  Building2,
  Layers,
  Wifi,
  Zap,
  ShieldCheck,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

interface CampusLayoutSimulationModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type MapMode = 'EXTERIOR' | 'FLOOR_PLAN';
type InfraLayer = 'NONE' | 'ELECTRICAL' | 'NETWORK' | 'SECURITY';

interface CampusZone {
  id: string;
  name: string;
  code: string;
  areaSqm: number;
  electricalLoadKw: number;
  wifiApCount: number;
  cctvCount: number;
}

interface FloorRoom {
  id: string;
  floor: 1 | 2 | 3;
  roomNo: string;
  name: string;
  capacity: number;
  type: 'ห้องเรียน' | 'ห้องปฏิบัติการ' | 'สำนักงาน';
}

const EXTERIOR_ZONES: CampusZone[] = [
  { id: 'Z1', name: 'อาคาร 1 อำนวยการและบริหาร', code: 'BLD-01', areaSqm: 1850, electricalLoadKw: 120, wifiApCount: 12, cctvCount: 14 },
  { id: 'Z2', name: 'อาคาร 2 เรียนรวมและบัญชี', code: 'BLD-02', areaSqm: 2200, electricalLoadKw: 145, wifiApCount: 16, cctvCount: 12 },
  { id: 'Z3', name: 'อาคาร 3 ศูนย์เทคโนโลยีสารสนเทศ', code: 'BLD-03', areaSqm: 1600, electricalLoadKw: 180, wifiApCount: 20, cctvCount: 10 },
  { id: 'Z4', name: 'โรงฝึกงานช่างอุตสาหกรรม (ยนต์/ไฟฟ้า/เชื่อม)', code: 'WS-01', areaSqm: 3100, electricalLoadKw: 260, wifiApCount: 10, cctvCount: 16 },
  { id: 'Z5', name: 'ลานอเนกประสงค์และสนามกีฬา', code: 'EXT-01', areaSqm: 4500, electricalLoadKw: 35, wifiApCount: 4, cctvCount: 8 },
  { id: 'Z6', name: 'ประตู 1 และป้อมยามรักษาการณ์', code: 'GATE-01', areaSqm: 180, electricalLoadKw: 12, wifiApCount: 2, cctvCount: 6 },
];

const FLOOR_ROOMS: FloorRoom[] = [
  { id: 'R101', floor: 1, roomNo: '1101', name: 'ห้องโถงทะเบียนและบริการนักศึกษา', capacity: 60, type: 'สำนักงาน' },
  { id: 'R102', floor: 1, roomNo: '1102', name: 'โรงฝึกงานช่างยนต์ 1', capacity: 35, type: 'ห้องปฏิบัติการ' },
  { id: 'R103', floor: 1, roomNo: '1103', name: 'ห้องปฏิบัติการเชื่อมโลหะ', capacity: 30, type: 'ห้องปฏิบัติการ' },
  { id: 'R201', floor: 2, roomNo: '2201', name: 'ห้องเรียนทฤษฎี ปวช.1-3', capacity: 45, type: 'ห้องเรียน' },
  { id: 'R202', floor: 2, roomNo: '2202', name: 'ห้องปฏิบัติการไฟฟ้ากำลังและ PLC', capacity: 35, type: 'ห้องปฏิบัติการ' },
  { id: 'R203', floor: 2, roomNo: '2203', name: 'ห้องปฏิบัติการบัญชีดิจิทัล', capacity: 40, type: 'ห้องปฏิบัติการ' },
  { id: 'R301', floor: 3, roomNo: '3301', name: 'ห้องปฏิบัติการคอมพิวเตอร์ LAB-1', capacity: 45, type: 'ห้องปฏิบัติการ' },
  { id: 'R302', floor: 3, roomNo: '3302', name: 'ห้องปฏิบัติการ AI และ IoT', capacity: 35, type: 'ห้องปฏิบัติการ' },
  { id: 'R303', floor: 3, roomNo: '3303', name: 'ห้องประชุมใหญ่ตากสินระยอง', capacity: 150, type: 'สำนักงาน' },
];

export const CampusLayoutSimulationModule: React.FC<CampusLayoutSimulationModuleProps> = ({
  currentUser,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [mapMode, setMapMode] = useState<MapMode>('EXTERIOR');
  const [selectedFloor, setSelectedFloor] = useState<1 | 2 | 3>(1);
  const [infraLayer, setInfraLayer] = useState<InfraLayer>('ELECTRICAL');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('Z1');

  const selectedZone = useMemo(
    () => EXTERIOR_ZONES.find((z) => z.id === selectedZoneId) || EXTERIOR_ZONES[0],
    [selectedZoneId]
  );

  const floorRooms = useMemo(
    () => FLOOR_ROOMS.filter((r) => r.floor === selectedFloor),
    [selectedFloor]
  );

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 via-teal-900 to-slate-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Map className="w-6 h-6 text-teal-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบจำลองผังพื้นที่ภายนอกวิทยาลัยฯ และผังห้องเรียน/ห้องปฏิบัติการ
              </h1>
              <p className="text-sm text-teal-100/90 mt-1">
                ผังอาคารและพื้นที่ภายนอก • ผังห้องเรียนแยกตามชั้น (ชั้น 1-3) • สลับชั้นข้อมูลโครงสร้างพื้นฐาน | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMapMode('EXTERIOR')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                mapMode === 'EXTERIOR' ? 'bg-white text-teal-900' : 'bg-white/10 text-white'
              }`}
            >
              ผังพื้นที่ภายนอก
            </button>
            <button
              type="button"
              onClick={() => setMapMode('FLOOR_PLAN')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                mapMode === 'FLOOR_PLAN' ? 'bg-white text-teal-900' : 'bg-white/10 text-white'
              }`}
            >
              ผังห้องแยกตามชั้น
            </button>
          </div>
        </div>
      </div>

      {/* Infrastructure Layer Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Layers className="w-4 h-4 text-teal-600" />
          สลับชั้นข้อมูลโครงสร้างพื้นฐาน (Infrastructure Layer):
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'NONE', label: 'ผังปกติ', icon: Building2 },
            { id: 'ELECTRICAL', label: 'ระบบไฟฟ้า (kW)', icon: Zap },
            { id: 'NETWORK', label: 'เครือข่าย Wi-Fi AP', icon: Wifi },
            { id: 'SECURITY', label: 'กล้อง CCTV & ความปลอดภัย', icon: ShieldCheck },
          ].map((l) => {
            const Icon = l.icon;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setInfraLayer(l.id as InfraLayer)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                  infraLayer === l.id
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {l.label}
              </button>
            );
          })}
        </div>
      </div>

      {mapMode === 'EXTERIOR' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 bg-slate-100 rounded-2xl border border-slate-300 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {EXTERIOR_ZONES.map((z) => {
              const selected = z.id === selectedZoneId;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedZoneId(z.id)}
                  className={`p-4 rounded-2xl border-2 text-left transition shadow-sm ${
                    selected
                      ? 'border-teal-600 bg-white ring-2 ring-teal-200'
                      : 'border-slate-300 bg-white/90 hover:border-teal-400'
                  }`}
                >
                  <div className="text-xs font-bold text-teal-700">{z.code}</div>
                  <div className="font-bold text-slate-900 text-sm mt-1">{z.name}</div>
                  <div className="text-xs text-slate-500 mt-1">พื้นที่ {z.areaSqm.toLocaleString()} ตร.ม.</div>
                  {infraLayer === 'ELECTRICAL' && (
                    <div className="mt-2 text-xs font-bold text-amber-700 bg-amber-50 px-2 py-1 rounded">
                      ⚡ โหลดไฟฟ้า: {z.electricalLoadKw} kW
                    </div>
                  )}
                  {infraLayer === 'NETWORK' && (
                    <div className="mt-2 text-xs font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded">
                      📶 Wi-Fi AP: {z.wifiApCount} จุด
                    </div>
                  )}
                  {infraLayer === 'SECURITY' && (
                    <div className="mt-2 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded">
                      📹 กล้อง CCTV: {z.cctvCount} ตัว
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 h-fit">
            <h3 className="font-bold text-slate-900 border-b pb-2">รายละเอียดโซนพื้นที่</h3>
            <div className="text-xs font-bold text-teal-700">{selectedZone.code}</div>
            <div className="text-base font-bold text-slate-900">{selectedZone.name}</div>
            <div className="space-y-2 text-xs text-slate-700 pt-2">
              <div>• พื้นที่ใช้สอย: {selectedZone.areaSqm.toLocaleString()} ตารางเมตร</div>
              <div>• กำลังไฟฟ้าติดตั้ง: {selectedZone.electricalLoadKw} kW</div>
              <div>• จุดกระจายสัญญาณ Wi-Fi: {selectedZone.wifiApCount} จุด</div>
              <div>• กล้องวงจรปิด CCTV: {selectedZone.cctvCount} ตัว</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">ผังห้องเรียนและห้องปฏิบัติการแยกตามชั้น</h3>
            <div className="flex gap-2">
              {([1, 2, 3] as const).map((fl) => (
                <button
                  key={fl}
                  type="button"
                  onClick={() => setSelectedFloor(fl)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-bold ${
                    selectedFloor === fl
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  ชั้นที่ {fl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {floorRooms.map((rm) => (
              <div
                key={rm.id}
                className="border-2 border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                    ห้อง {rm.roomNo}
                  </span>
                  <span className="text-xs text-slate-500">{rm.type}</span>
                </div>
                <div className="font-bold text-slate-900 text-sm">{rm.name}</div>
                <div className="text-xs text-slate-600">ความจุ {rm.capacity} ที่นั่ง</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
