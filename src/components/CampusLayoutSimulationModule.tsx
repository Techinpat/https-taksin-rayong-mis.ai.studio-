/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบแผนที่วิทยาลัยสามมิติแบบโต้ตอบได้ (3D School Campus Map)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (TRCT)
 * ใช้ React, Tailwind CSS, Three.js (@react-three/fiber + @react-three/drei)
 * ฟอนต์ Sarabun | โทนสีหลัก: เลือดหมู (#800000), น้ำเงินเข้ม (#0A192F), ทอง (#D4AF37)
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Layers,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wifi,
  X,
  Zap
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  computeCampusNavigationPath,
  createDefaultCampusMapSchema,
  type CampusBuildingData,
  type CampusMapSchema,
  type CampusPinData,
  type CampusRoom,
  type PinCategory,
  type RoomStatus
} from './campus3d/campusMapData.ts';
import {
  CAMERA_PRESETS,
  CampusScene3D,
  OVERVIEW_CAMERA_POS,
  OVERVIEW_LOOK_AT,
  type CameraTargetRequest,
  type InfraOverlayLayer
} from './campus3d/CampusScene3D.tsx';
import { CampusHelpModal } from './campus3d/CampusHelpModal.tsx';

interface CampusLayoutSimulationModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

interface SearchCandidate {
  id: string;
  kind: 'BUILDING' | 'ROOM' | 'PIN';
  title: string;
  subtitle: string;
  buildingId?: string;
  floorNumber?: number;
  pinId?: string;
  searchBlob: string;
}

const PIN_CATEGORY_LABELS: Record<PinCategory, string> = {
  ENTRANCE: 'ประตู / จุดเข้า-ออก',
  SERVICE: 'จุดบริการ / กิจกรรม',
  SAFETY: 'ความปลอดภัย / พยาบาล',
  PARKING: 'จุดจอดรถ / ยานพาหนะ',
  CUSTOM: 'จุดสนใจเพิ่มเติม'
};

export const CampusLayoutSimulationModule: React.FC<CampusLayoutSimulationModuleProps> = ({
  currentUser,
  onShowToast
}) => {
  // Strictly place all React Hooks at the top of the component
  const [campusSchema, setCampusSchema] = useState<CampusMapSchema>(() =>
    createDefaultCampusMapSchema()
  );
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>('bld-admin');
  const [selectedFloorNumber, setSelectedFloorNumber] = useState<number>(1);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);

  const [infraLayer, setInfraLayer] = useState<InfraOverlayLayer>('NONE');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'3D' | 'SATELLITE'>('3D');
  const [activePresetId, setActivePresetId] = useState<string>('overview');

  const [navigationRoute, setNavigationRoute] = useState<{
    targetLabel: string;
    points: [number, number, number][];
    distanceMeters: number;
  } | null>(null);

  const [cameraRequest, setCameraRequest] = useState<CameraTargetRequest>({
    position: OVERVIEW_CAMERA_POS,
    lookAt: OVERVIEW_LOOK_AT,
    version: 0
  });

  const [isAdminMode, setIsAdminMode] = useState<boolean>(false);
  const [isPlacingPin, setIsPlacingPin] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);

  // Admin inline Add Room state
  const [newRoomCode, setNewRoomCode] = useState<string>('');
  const [newRoomName, setNewRoomName] = useState<string>('');
  const [newRoomDept, setNewRoomDept] = useState<string>('');
  const [newRoomCapacity, setNewRoomCapacity] = useState<number>(40);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canEditAdmin = useMemo(
    () =>
      ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF'].includes(
        currentUser.role_code
      ),
    [currentUser.role_code]
  );

  // Load persisted 3D campus data from PostgreSQL / Supabase backend
  useEffect(() => {
    let active = true;
    const loadMap = async () => {
      setIsLoadingData(true);
      try {
        const res = await fetch('/api/campus-3d-map', { credentials: 'include' });
        if (!res.ok) return;
        const json = await res.json();
        if (active && json?.success && json?.data?.buildings) {
          setCampusSchema(json.data as CampusMapSchema);
        }
      } catch {
        // Keep built-in default TRCT schema on network fallback
      } finally {
        if (active) setIsLoadingData(false);
      }
    };
    loadMap();
    return () => {
      active = false;
    };
  }, []);

  const selectedBuilding = useMemo(
    () => campusSchema.buildings.find((b) => b.id === selectedBuildingId) || null,
    [campusSchema.buildings, selectedBuildingId]
  );

  const selectedPin = useMemo(
    () => campusSchema.pins.find((p) => p.id === selectedPinId) || null,
    [campusSchema.pins, selectedPinId]
  );

  const currentFloor = useMemo(() => {
    if (!selectedBuilding || selectedBuilding.floors.length === 0) return null;
    return (
      selectedBuilding.floors.find((f) => f.floorNumber === selectedFloorNumber) ||
      selectedBuilding.floors[0]
    );
  }, [selectedBuilding, selectedFloorNumber]);

  // Flatten searchable index across buildings, rooms, departments, and pins
  const searchCandidates = useMemo<SearchCandidate[]>(() => {
    const items: SearchCandidate[] = [];
    for (const b of campusSchema.buildings) {
      items.push({
        id: `b-${b.id}`,
        kind: 'BUILDING',
        title: `${b.name} (${b.code})`,
        subtitle: b.category,
        buildingId: b.id,
        searchBlob: `${b.code} ${b.name} ${b.shortName} ${b.category} ${b.description}`.toLowerCase()
      });
      for (const fl of b.floors) {
        for (const rm of fl.rooms) {
          items.push({
            id: `r-${rm.id}`,
            kind: 'ROOM',
            title: `ห้อง ${rm.roomCode} • ${rm.name}`,
            subtitle: `${b.shortName} · ${fl.floorLabel} · ${rm.departmentOrGroup}`,
            buildingId: b.id,
            floorNumber: fl.floorNumber,
            searchBlob: `${rm.roomCode} ${rm.name} ${rm.departmentOrGroup} ${rm.roomType} ${b.name} ${b.shortName}`.toLowerCase()
          });
        }
      }
    }
    for (const pin of campusSchema.pins) {
      items.push({
        id: `p-${pin.id}`,
        kind: 'PIN',
        title: `📍 ${pin.title}`,
        subtitle: `${PIN_CATEGORY_LABELS[pin.category]} · ${pin.description}`,
        pinId: pin.id,
        buildingId: pin.linkedBuildingId,
        searchBlob: `${pin.title} ${pin.description} ${PIN_CATEGORY_LABELS[pin.category]}`.toLowerCase()
      });
    }
    return items;
  }, [campusSchema]);

  const filteredSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return searchCandidates.slice(0, 8);
    return searchCandidates.filter((c) => c.searchBlob.includes(q)).slice(0, 12);
  }, [searchCandidates, searchQuery]);

  const campusTotals = useMemo(() => {
    let roomsTotal = 0;
    let roomsAvailable = 0;
    let totalKw = 0;
    let totalWifi = 0;
    let totalCctv = 0;
    for (const b of campusSchema.buildings) {
      totalKw += b.electricalLoadKw;
      totalWifi += b.wifiApCount;
      totalCctv += b.cctvCount;
      for (const fl of b.floors) {
        for (const rm of fl.rooms) {
          roomsTotal += 1;
          if (rm.status === 'AVAILABLE') roomsAvailable += 1;
        }
      }
    }
    return { roomsTotal, roomsAvailable, totalKw, totalWifi, totalCctv };
  }, [campusSchema.buildings]);

  const focusBuildingCamera = useCallback((b: CampusBuildingData) => {
    setCameraRequest((prev) => ({
      position: [
        b.position[0] + b.cameraOffset[0],
        b.cameraOffset[1],
        b.position[2] + b.cameraOffset[2]
      ],
      lookAt: [b.position[0], 2.5, b.position[2]],
      version: prev.version + 1
    }));
  }, []);

  const focusPinCamera = useCallback((pin: CampusPinData) => {
    setCameraRequest((prev) => ({
      position: [pin.position[0] + 14, 14, pin.position[2] + 18],
      lookAt: [pin.position[0], 1.5, pin.position[2]],
      version: prev.version + 1
    }));
  }, []);

  const handleResetOverview = useCallback(() => {
    setActivePresetId('overview');
    setViewMode('3D');
    setCameraRequest((prev) => ({
      position: OVERVIEW_CAMERA_POS,
      lookAt: OVERVIEW_LOOK_AT,
      version: prev.version + 1
    }));
  }, []);

  const handleSelectCameraPreset = useCallback((presetId: string) => {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setViewMode('3D');
    setCameraRequest((prev) => ({
      position: preset.position,
      lookAt: preset.lookAt,
      version: prev.version + 1
    }));
  }, []);

  const triggerNavigationToBuilding = useCallback((b: CampusBuildingData) => {
    const route = computeCampusNavigationPath(b.entrancePoint);
    setNavigationRoute({
      targetLabel: b.name,
      points: route.points,
      distanceMeters: route.distanceMeters
    });
  }, []);

  const triggerNavigationToPin = useCallback((pin: CampusPinData) => {
    const route = computeCampusNavigationPath(pin.position);
    setNavigationRoute({
      targetLabel: pin.title,
      points: route.points,
      distanceMeters: route.distanceMeters
    });
  }, []);

  const handleSelectBuilding = useCallback(
    (buildingId: string, preferredFloor?: number) => {
      const target = campusSchema.buildings.find((b) => b.id === buildingId);
      if (!target) return;
      setSelectedPinId(null);
      setSelectedBuildingId(buildingId);
      setSelectedFloorNumber(preferredFloor ?? target.floors[0]?.floorNumber ?? 1);
      focusBuildingCamera(target);
    },
    [campusSchema.buildings, focusBuildingCamera]
  );

  const handleSelectPin = useCallback(
    (pinId: string) => {
      const pin = campusSchema.pins.find((p) => p.id === pinId);
      if (!pin) return;
      setSelectedBuildingId(null);
      setSelectedPinId(pinId);
      focusPinCamera(pin);
    },
    [campusSchema.pins, focusPinCamera]
  );

  const handlePickSearchResult = (item: SearchCandidate) => {
    setIsSearchFocused(false);
    setSearchQuery(item.title);
    if (item.kind === 'PIN' && item.pinId) {
      const pin = campusSchema.pins.find((p) => p.id === item.pinId);
      if (pin) {
        handleSelectPin(pin.id);
        triggerNavigationToPin(pin);
      }
      return;
    }
    if (item.buildingId) {
      const b = campusSchema.buildings.find((bld) => bld.id === item.buildingId);
      if (b) {
        handleSelectBuilding(b.id, item.floorNumber);
        triggerNavigationToBuilding(b);
      }
    }
  };

  const handlePlacePinAt = useCallback(
    (position: [number, number, number]) => {
      if (!isAdminMode || !isPlacingPin) return;
      const newPin: CampusPinData = {
        id: `pin-${Date.now()}`,
        title: `จุดสนใจใหม่ #${campusSchema.pins.length + 1}`,
        category: 'CUSTOM',
        description: 'ปักหมุดโดยผู้ดูแลระบบ (สามารถแก้ไขรายละเอียดได้จากแถบด้านขวา)',
        position,
        createdBy: currentUser.full_name,
        createdAt: new Date().toISOString()
      };
      setCampusSchema((prev) => ({
        ...prev,
        updated_at: new Date().toISOString(),
        pins: [...prev.pins, newPin]
      }));
      setIsPlacingPin(false);
      setSelectedBuildingId(null);
      setSelectedPinId(newPin.id);
      setHasUnsavedChanges(true);
      onShowToast?.('ปักหมุดจุดสนใจลงบนแผนที่ 3 มิติเรียบร้อย กรุณากดบันทึกเพื่ออัปเดตฐานข้อมูล', 'success');
    },
    [isAdminMode, isPlacingPin, campusSchema.pins.length, currentUser.full_name, onShowToast]
  );

  const handleToggleRoomStatus = (buildingId: string, floorNumber: number, roomId: string) => {
    setCampusSchema((prev) => ({
      ...prev,
      updated_at: new Date().toISOString(),
      buildings: prev.buildings.map((b) => {
        if (b.id !== buildingId) return b;
        return {
          ...b,
          floors: b.floors.map((fl) => {
            if (fl.floorNumber !== floorNumber) return fl;
            return {
              ...fl,
              rooms: fl.rooms.map((rm) => {
                if (rm.id !== roomId) return rm;
                const nextStatus: RoomStatus = rm.status === 'AVAILABLE' ? 'IN_USE' : 'AVAILABLE';
                return { ...rm, status: nextStatus };
              })
            };
          })
        };
      })
    }));
    setHasUnsavedChanges(true);
  };

  const handleAddRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBuilding || !currentFloor) return;
    if (!newRoomCode.trim() || !newRoomName.trim()) {
      onShowToast?.('กรุณาระบุรหัสห้องและชื่อห้องให้ครบถ้วน', 'error');
      return;
    }
    const created: CampusRoom = {
      id: `rm-${Date.now()}`,
      roomCode: newRoomCode.trim(),
      name: newRoomName.trim(),
      departmentOrGroup: newRoomDept.trim() || 'ส่วนกลางวิทยาลัยฯ',
      capacity: Math.max(1, Number(newRoomCapacity) || 30),
      status: 'AVAILABLE',
      roomType: 'ห้องเรียน'
    };
    setCampusSchema((prev) => ({
      ...prev,
      updated_at: new Date().toISOString(),
      buildings: prev.buildings.map((b) => {
        if (b.id !== selectedBuilding.id) return b;
        return {
          ...b,
          floors: b.floors.map((fl) => {
            if (fl.floorNumber !== currentFloor.floorNumber) return fl;
            return { ...fl, rooms: [...fl.rooms, created] };
          })
        };
      })
    }));
    setNewRoomCode('');
    setNewRoomName('');
    setNewRoomDept('');
    setHasUnsavedChanges(true);
    onShowToast?.(`เพิ่มห้อง ${created.roomCode} ใน${selectedBuilding.shortName} แล้ว`, 'success');
  };

  const handleUpdateBuildingMeta = (
    buildingId: string,
    patch: Partial<Pick<CampusBuildingData, 'name' | 'description'>>
  ) => {
    setCampusSchema((prev) => ({
      ...prev,
      updated_at: new Date().toISOString(),
      buildings: prev.buildings.map((b) => (b.id === buildingId ? { ...b, ...patch } : b))
    }));
    setHasUnsavedChanges(true);
  };

  const handleUpdatePin = (pinId: string, patch: Partial<CampusPinData>) => {
    setCampusSchema((prev) => ({
      ...prev,
      updated_at: new Date().toISOString(),
      pins: prev.pins.map((p) => (p.id === pinId ? { ...p, ...patch } : p))
    }));
    setHasUnsavedChanges(true);
  };

  const handleDeletePin = (pinId: string) => {
    setCampusSchema((prev) => ({
      ...prev,
      updated_at: new Date().toISOString(),
      pins: prev.pins.filter((p) => p.id !== pinId)
    }));
    setSelectedPinId(null);
    setHasUnsavedChanges(true);
    onShowToast?.('ลบหมุดจุดสนใจออกจากแผนที่แล้ว', 'success');
  };

  const handleSaveToDatabase = async () => {
    if (!canEditAdmin) {
      onShowToast?.('สิทธิ์ไม่เพียงพอสำหรับการบันทึกข้อมูลแผนที่ลงฐานข้อมูล', 'error');
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch('/api/campus-3d-map', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(campusSchema)
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        onShowToast?.(json?.error || 'บันทึกข้อมูลแผนที่ 3 มิติไม่สำเร็จ', 'error');
        return;
      }
      setCampusSchema(json.data as CampusMapSchema);
      setHasUnsavedChanges(false);
      onShowToast?.('บันทึกข้อมูลแผนที่ 3 มิติและหมุดลงฐานข้อมูล Supabase/PostgreSQL เรียบร้อยแล้ว', 'success');
    } catch {
      onShowToast?.('เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportSupabaseJson = () => {
    const exportPayload = {
      ...campusSchema,
      exported_at: new Date().toISOString(),
      supabase_table_hint: 'system_settings (key: trct_campus_3d_map_v3_clean_trct)'
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trct-campus-3d-map-supabase-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.('ส่งออกไฟล์ JSON สำหรับเชื่อมต่อ Supabase เรียบร้อยแล้ว', 'success');
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<CampusMapSchema>;
        if (!Array.isArray(parsed.buildings) || parsed.buildings.length === 0) {
          onShowToast?.('โครงสร้างไฟล์ JSON ไม่ถูกต้อง (ไม่พบรายการ buildings)', 'error');
          return;
        }
        setCampusSchema({
          ...createDefaultCampusMapSchema(),
          ...parsed,
          buildings: parsed.buildings,
          pins: Array.isArray(parsed.pins) ? parsed.pins : []
        });
        setHasUnsavedChanges(true);
        onShowToast?.('นำเข้าข้อมูล JSON สำเร็จ กรุณากดปุ่มบันทึกเพื่อจัดเก็บลงฐานข้อมูล', 'success');
      } catch {
        onShowToast?.('ไม่สามารถอ่านไฟล์ JSON ได้', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmResetDefault = () => {
    const fresh = createDefaultCampusMapSchema();
    setCampusSchema(fresh);
    setSelectedBuildingId('bld-admin');
    setSelectedPinId(null);
    setNavigationRoute(null);
    setConfirmResetOpen(false);
    setHasUnsavedChanges(true);
    handleResetOverview();
    onShowToast?.('คืนค่าข้อมูลแผนที่มาตรฐานวิทยาลัยแล้ว (กดบันทึกเพื่อยืนยันลงฐานข้อมูล)', 'success');
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Top TRCT Branded Bar + Search + Admin Mode + Help Center */}
      <div className="bg-[#0A192F] text-white rounded-2xl border-b-4 border-[#800000] shadow-lg p-4 lg:p-5">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#800000] border-2 border-[#D4AF37] flex items-center justify-center shrink-0 shadow">
              <Compass className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg lg:text-xl font-bold tracking-tight text-white">
                  ระบบแผนที่วิทยาลัยสามมิติแบบโต้ตอบได้ (TRCT 3D Campus Map)
                </h1>
                <span className="px-2.5 py-0.5 rounded-md bg-[#800000] border border-[#D4AF37]/70 text-[11px] font-bold text-[#D4AF37]">
                  3D Interactive
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง · ห้องพร้อมใช้ {campusTotals.roomsAvailable}/{campusTotals.roomsTotal} ห้อง · ไฟฟ้า {campusTotals.totalKw} kW · Wi-Fi {campusTotals.totalWifi} AP · CCTV {campusTotals.totalCctv} ตัว
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Box with Auto-complete Dropdown */}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#D4AF37] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setTimeout(() => setIsSearchFocused(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchFocused(true);
                }}
                placeholder="ค้นหาอาคาร, รหัสห้อง, แผนกวิชา, จุดสนใจ..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-white text-[#0A192F] text-sm font-medium border-2 border-[#D4AF37]/70 focus:outline-none focus:border-[#D4AF37]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#800000]"
                  aria-label="ล้างคำค้นหา"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {isSearchFocused && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl border-2 border-[#D4AF37] shadow-2xl z-40 max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {filteredSearchResults.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      ไม่พบอาคารหรือห้องที่ตรงกับคำค้นหา &quot;{searchQuery}&quot;
                    </div>
                  ) : (
                    filteredSearchResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handlePickSearchResult(item);
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#800000]/5 flex items-start justify-between gap-2 transition"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#0A192F]">{item.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{item.subtitle}</div>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0A192F] text-[#D4AF37]">
                          นำทาง 3D
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Admin Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                if (!canEditAdmin) {
                  onShowToast?.(
                    'โหมดแก้ไขแผนที่สงวนสิทธิ์เฉพาะผู้ดูแลระบบและเจ้าหน้าที่ที่ได้รับมอบหมาย',
                    'error'
                  );
                  return;
                }
                setIsAdminMode((v) => !v);
                setIsPlacingPin(false);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                isAdminMode
                  ? 'bg-[#D4AF37] text-[#0A192F] border-white shadow'
                  : 'bg-[#800000] text-white border-[#D4AF37]/70 hover:bg-[#991b1b]'
              }`}
            >
              <Edit3 className="w-4 h-4" />
              {isAdminMode ? 'ปิด Admin Mode' : 'Admin Mode'}
            </button>

            {/* Thai Help Center Button */}
            <button
              type="button"
              onClick={() => setIsHelpOpen(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-[#0A192F] border border-[#D4AF37] hover:bg-amber-50 flex items-center gap-1.5 transition"
            >
              <HelpCircle className="w-4 h-4 text-[#800000]" />
              ศูนย์ช่วยเหลือ
            </button>
          </div>
        </div>
      </div>

      {/* Admin Toolbar (Active only when Admin Mode is ON) */}
      {isAdminMode && (
        <div className="bg-amber-50 border-2 border-[#D4AF37] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#800000] px-2.5 py-1 rounded-lg bg-white border border-[#D4AF37]">
              โหมดผู้ดูแลระบบ (Admin Mode)
            </span>
            <button
              type="button"
              onClick={() => setIsPlacingPin((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition ${
                isPlacingPin
                  ? 'bg-[#800000] text-white border-[#800000]'
                  : 'bg-white text-[#0A192F] border-slate-300 hover:border-[#800000]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
              {isPlacingPin
                ? 'คลิกบนพื้นแผนที่ 3 มิติเพื่อวางหมุด...'
                : 'ปักหมุดจุดสนใจ (Pin) บนแผนที่'}
            </button>

            {hasUnsavedChanges && (
              <span className="text-xs font-bold text-[#800000]">
                · มีรายการแก้ไขที่ยังไม่บันทึกลงฐานข้อมูล
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveToDatabase}
              className="px-3.5 py-1.5 rounded-lg bg-[#0A192F] text-white text-xs font-bold hover:bg-[#800000] transition flex items-center gap-1.5 border border-[#D4AF37] disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5 text-[#D4AF37]" />
              {isSaving ? 'กำลังบันทึก...' : 'บันทึกลงฐานข้อมูล (Supabase/PG)'}
            </button>

            <button
              type="button"
              onClick={handleExportSupabaseJson}
              className="px-3 py-1.5 rounded-lg bg-white text-[#0A192F] border border-slate-300 hover:border-[#0A192F] text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#800000]" />
              ส่งออก JSON (Supabase)
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-white text-[#0A192F] border border-slate-300 hover:border-[#0A192F] text-xs font-bold flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-[#800000]" />
              นำเข้า JSON
            </button>

            {!confirmResetOpen ? (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 text-xs font-bold flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                คืนค่าเริ่มต้น
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-rose-300">
                <span className="text-[11px] font-bold text-rose-800">ยืนยันรีเซ็ต?</span>
                <button
                  type="button"
                  onClick={handleConfirmResetDefault}
                  className="px-2 py-0.5 rounded bg-rose-700 text-white text-[11px] font-bold"
                >
                  ตกลง
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[11px] font-bold"
                >
                  ยกเลิก
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Layout: 3D Viewport + Right Inspector Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* 3D Canvas Container */}
        <div
          className={`${
            selectedBuilding || selectedPin ? 'xl:col-span-8' : 'xl:col-span-12'
          } flex flex-col bg-white rounded-2xl border-2 border-[#0A192F]/15 shadow-lg overflow-hidden`}
        >
          {/* Active 3D / Google Satellite Viewport */}
          <div className="relative h-[540px] lg:h-[620px] w-full bg-[#dbe6f2]">
            {viewMode === 'SATELLITE' ? (
              <iframe
                title="แผนที่ดาวเทียมจริง วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (Google Maps)"
                src="https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d714.9641573201447!2d101.2852917719513!3d12.690633783659395!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e1!3m2!1sth!2sth!4v1797240230678!5m2!1sth!2sth"
                className="w-full h-full border-0"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <>
                {isLoadingData && (
                  <div className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-[#0A192F] text-white text-xs font-bold border border-[#D4AF37]">
                    กำลังซิงค์ข้อมูลแผนที่ 3 มิติ...
                  </div>
                )}

                {isPlacingPin && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-xl bg-[#800000] text-white text-xs font-bold border-2 border-[#D4AF37] shadow-lg">
                    โหมดปักหมุดทำงาน: คลิกบนพื้นสนามหรือถนนในฉาก 3 มิติเพื่อวางจุดสนใจใหม่
                  </div>
                )}

                {/* Active Navigation Status Banner (No backdrop-blur over WebGL) */}
                {navigationRoute && (
                  <div className="absolute top-3 right-3 z-20 max-w-sm bg-[#0A192F] text-white rounded-xl border-2 border-[#D4AF37] px-3.5 py-2.5 shadow-xl flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <Navigation className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] text-[#D4AF37] font-bold">
                          เส้นทางนำทาง 3 มิติ (จากประตูทางเข้าหลัก)
                        </div>
                        <div className="text-xs font-bold text-white">
                          ปลายทาง: {navigationRoute.targetLabel}
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">
                          ระยะทางประมาณ {navigationRoute.distanceMeters} เมตร · เดิน{' '}
                          {Math.max(1, Math.ceil(navigationRoute.distanceMeters / 70))} นาที
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNavigationRoute(null)}
                      className="p-1 rounded-lg bg-white/10 hover:bg-[#800000] text-white transition"
                      aria-label="ปิดเส้นทางนำทาง"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <CampusScene3D
                  buildings={campusSchema.buildings}
                  pins={campusSchema.pins}
                  selectedBuildingId={selectedBuildingId}
                  selectedPinId={selectedPinId}
                  navigationPoints={navigationRoute?.points || null}
                  cameraRequest={cameraRequest}
                  infraLayer={infraLayer}
                  showLabels={showLabels}
                  isAdminMode={isAdminMode}
                  isPlacingPin={isPlacingPin}
                  onSelectBuilding={(id) => handleSelectBuilding(id)}
                  onSelectPin={(id) => handleSelectPin(id)}
                  onPlacePinAt={handlePlacePinAt}
                />
              </>
            )}
          </div>

          {/* Bottom Control Dock & Infrastructure Layers */}
          <div className="bg-[#0A192F] text-white px-4 py-3 border-t-2 border-[#D4AF37] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetOverview}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition ${
                    viewMode === '3D' && activePresetId === 'overview'
                      ? 'bg-[#800000] text-white border-[#D4AF37]'
                      : 'bg-white/10 hover:bg-[#800000] text-white border-white/20'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 text-[#D4AF37]" />
                  มุมมองภาพรวม 3D
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode((v) => (v === '3D' ? 'SATELLITE' : '3D'))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition ${
                    viewMode === 'SATELLITE'
                      ? 'bg-[#D4AF37] text-[#0A192F] border-white'
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  {viewMode === 'SATELLITE' ? 'กลับสู่มุมมอง 3 มิติ' : 'เทียบภาพดาวเทียมจริง (Google Maps)'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowLabels((v) => !v)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 flex items-center gap-1.5 transition"
                >
                  {showLabels ? <Eye className="w-3.5 h-3.5 text-[#D4AF37]" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {showLabels ? 'ซ่อนป้ายชื่ออาคาร 3D' : 'แสดงป้ายชื่ออาคาร 3D'}
                </button>
              </div>

              {/* Infrastructure Layer Switcher */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#D4AF37] flex items-center gap-1 mr-1">
                  <Layers className="w-3.5 h-3.5" />
                  ชั้นข้อมูล:
                </span>
                {[
                  { id: 'NONE', label: 'ปกติ', icon: Building2 },
                  { id: 'ELECTRICAL', label: 'ไฟฟ้า (kW)', icon: Zap },
                  { id: 'NETWORK', label: 'Wi-Fi AP', icon: Wifi },
                  { id: 'SECURITY', label: 'CCTV', icon: ShieldCheck }
                ].map((layer) => {
                  const Icon = layer.icon;
                  const active = infraLayer === layer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setInfraLayer(layer.id as InfraOverlayLayer)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition ${
                        active
                          ? 'bg-[#D4AF37] text-[#0A192F] border-white'
                          : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      {layer.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real Street-View Camera Presets Strip */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-white/10">
              <span className="text-[11px] text-[#D4AF37] font-bold flex items-center gap-1 mr-1">
                <Camera className="w-3.5 h-3.5" />
                มุมกล้องจำลองตามสถานที่จริง:
              </span>
              {CAMERA_PRESETS.map((preset) => {
                const isActive = viewMode === '3D' && activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectCameraPreset(preset.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition border ${
                      isActive
                        ? 'bg-[#D4AF37] text-[#0A192F] border-white'
                        : 'bg-white/10 text-slate-100 border-white/15 hover:bg-[#800000] hover:border-[#D4AF37]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Quick Building Navigation Strip */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-white/10">
              <span className="text-[11px] text-slate-300 font-bold mr-1">ทางลัดอาคาร:</span>
              {campusSchema.buildings.map((b) => {
                const selected = b.id === selectedBuildingId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setViewMode('3D');
                      handleSelectBuilding(b.id);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition border ${
                      selected
                        ? 'bg-[#D4AF37] text-[#0A192F] border-white'
                        : 'bg-white/10 text-slate-100 border-white/15 hover:bg-[#800000] hover:border-[#D4AF37]'
                    }`}
                  >
                    {b.shortName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right-Hand Building / Pin Sidebar */}
        {(selectedBuilding || selectedPin) && (
          <aside className="xl:col-span-4 bg-white rounded-2xl border-2 border-[#0A192F]/15 shadow-lg flex flex-col max-h-[710px] overflow-hidden">
            {selectedBuilding && (
              <>
                {/* Building Sidebar Header */}
                <div className="bg-[#0A192F] text-white p-4 border-b-4 border-[#800000]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#D4AF37] text-[#0A192F] text-[11px] font-bold">
                          {selectedBuilding.code}
                        </span>
                        <span className="text-[11px] text-slate-300">{selectedBuilding.category}</span>
                      </div>
                      <h2 className="text-base font-bold text-white mt-1.5">{selectedBuilding.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedBuildingId(null)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                      aria-label="ปิดแถบข้อมูลอาคาร"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-slate-200 mt-2 leading-relaxed">
                    {selectedBuilding.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => triggerNavigationToBuilding(selectedBuilding)}
                      className="flex-1 px-3 py-2 rounded-xl bg-[#800000] hover:bg-[#991b1b] text-white text-xs font-bold border border-[#D4AF37] flex items-center justify-center gap-1.5 transition"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#D4AF37]" />
                      แสดงเส้นทาง 3 มิติจากประตูหลัก
                    </button>
                  </div>
                </div>

                {/* Infrastructure Stats */}
                <div className="grid grid-cols-4 divide-x divide-slate-200 bg-slate-50 border-b border-slate-200 text-center py-2.5 text-[11px]">
                  <div>
                    <div className="text-slate-500">พื้นที่</div>
                    <div className="font-bold text-[#0A192F]">{selectedBuilding.areaSqm.toLocaleString()} ตร.ม.</div>
                  </div>
                  <div>
                    <div className="text-slate-500">ไฟฟ้า</div>
                    <div className="font-bold text-amber-700">{selectedBuilding.electricalLoadKw} kW</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Wi-Fi AP</div>
                    <div className="font-bold text-blue-700">{selectedBuilding.wifiApCount} จุด</div>
                  </div>
                  <div>
                    <div className="text-slate-500">CCTV</div>
                    <div className="font-bold text-emerald-700">{selectedBuilding.cctvCount} ตัว</div>
                  </div>
                </div>

                {/* Floor Selector & Room Directory */}
                <div className="p-4 overflow-y-auto space-y-4 flex-1">
                  {/* Admin Building Metadata Editor */}
                  {isAdminMode && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-[#D4AF37] space-y-2">
                      <div className="text-xs font-bold text-[#800000]">แก้ไขข้อมูลอาคาร (Admin)</div>
                      <input
                        type="text"
                        value={selectedBuilding.name}
                        onChange={(e) =>
                          handleUpdateBuildingMeta(selectedBuilding.id, { name: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-[#0A192F] bg-white"
                      />
                      <textarea
                        rows={2}
                        value={selectedBuilding.description}
                        onChange={(e) =>
                          handleUpdateBuildingMeta(selectedBuilding.id, { description: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-700 bg-white"
                      />
                    </div>
                  )}

                  {/* Floor Tabs */}
                  <div>
                    <div className="text-xs font-bold text-[#0A192F] mb-2">
                      เลือกชั้นเพื่อดูรายชื่อห้อง / แผนก ({selectedBuilding.floors.length} ชั้น)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedBuilding.floors.map((fl) => {
                        const active = currentFloor?.floorNumber === fl.floorNumber;
                        return (
                          <button
                            key={fl.floorNumber}
                            type="button"
                            onClick={() => setSelectedFloorNumber(fl.floorNumber)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                              active
                                ? 'bg-[#800000] text-white border-[#D4AF37]'
                                : 'bg-slate-100 text-[#0A192F] border-slate-200 hover:border-[#800000]'
                            }`}
                          >
                            ชั้น {fl.floorNumber} ({fl.rooms.length})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Rooms List */}
                  {currentFloor && (
                    <div className="space-y-2.5">
                      <div className="text-xs font-bold text-[#800000] border-b border-slate-200 pb-1">
                        {currentFloor.floorLabel}
                      </div>

                      {currentFloor.rooms.map((rm) => {
                        const isAvailable = rm.status === 'AVAILABLE';
                        return (
                          <div
                            key={rm.id}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-[#D4AF37] transition space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2 py-0.5 rounded bg-[#0A192F] text-[#D4AF37] text-[11px] font-bold">
                                  {rm.roomCode}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-500">
                                  {rm.roomType}
                                </span>
                              </div>

                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 shrink-0 ${
                                  isAvailable
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {isAvailable ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3" /> ว่าง
                                  </>
                                ) : (
                                  <>
                                    <Clock className="w-3 h-3" /> กำลังใช้งาน
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="text-xs font-bold text-[#0A192F]">{rm.name}</div>
                            <div className="flex items-center justify-between text-[11px] text-slate-600">
                              <span>{rm.departmentOrGroup}</span>
                              <span className="flex items-center gap-1 font-semibold">
                                <Users className="w-3 h-3 text-[#800000]" />
                                {rm.capacity} ที่นั่ง
                              </span>
                            </div>

                            {rm.currentActivity && (
                              <div className="text-[11px] text-[#800000] bg-white px-2 py-1 rounded border border-slate-200">
                                กิจกรรม: {rm.currentActivity}
                              </div>
                            )}

                            {isAdminMode && (
                              <div className="pt-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleRoomStatus(
                                      selectedBuilding.id,
                                      currentFloor.floorNumber,
                                      rm.id
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#0A192F] text-white text-[11px] font-bold hover:bg-[#800000] transition"
                                >
                                  สลับสถานะเป็น: {isAvailable ? 'กำลังใช้งาน' : 'ว่าง'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Admin Quick Add Room Form */}
                      {isAdminMode && (
                        <form
                          onSubmit={handleAddRoom}
                          className="p-3 rounded-xl bg-slate-100 border border-slate-300 space-y-2 mt-3"
                        >
                          <div className="text-xs font-bold text-[#0A192F] flex items-center gap-1">
                            <Plus className="w-3.5 h-3.5 text-[#800000]" />
                            เพิ่มห้องใหม่ใน{currentFloor.floorLabel}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={newRoomCode}
                              onChange={(e) => setNewRoomCode(e.target.value)}
                              placeholder="รหัสห้อง (เช่น 204)"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            />
                            <input
                              type="number"
                              min={1}
                              value={newRoomCapacity}
                              onChange={(e) => setNewRoomCapacity(Number(e.target.value))}
                              placeholder="ความจุ (ที่นั่ง)"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <input
                            type="text"
                            value={newRoomName}
                            onChange={(e) => setNewRoomName(e.target.value)}
                            placeholder="ชื่อห้อง / ห้องปฏิบัติการ"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                          <input
                            type="text"
                            value={newRoomDept}
                            onChange={(e) => setNewRoomDept(e.target.value)}
                            placeholder="แผนกวิชา / กลุ่มงานที่รับผิดชอบ"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                          <button
                            type="submit"
                            className="w-full py-1.5 rounded-lg bg-[#800000] text-white text-xs font-bold hover:bg-[#991b1b] transition"
                          >
                            + เพิ่มห้องลงชั้น {currentFloor.floorNumber}
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Pin Inspector Sidebar */}
            {selectedPin && !selectedBuilding && (
              <>
                <div className="bg-[#0A192F] text-white p-4 border-b-4 border-[#D4AF37]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="px-2 py-0.5 rounded bg-[#800000] text-[#D4AF37] text-[11px] font-bold border border-[#D4AF37]/60">
                        {PIN_CATEGORY_LABELS[selectedPin.category]}
                      </span>
                      <h2 className="text-base font-bold text-white mt-1.5">
                        📍 {selectedPin.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPinId(null)}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                      aria-label="ปิดข้อมูลจุดสนใจ"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-200 mt-2">{selectedPin.description}</p>
                  <div className="text-[11px] text-[#D4AF37] mt-2">
                    พิกัด 3 มิติ: X = {selectedPin.position[0]}, Z = {selectedPin.position[2]}
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerNavigationToPin(selectedPin)}
                    className="mt-3 w-full px-3 py-2 rounded-xl bg-[#800000] hover:bg-[#991b1b] text-white text-xs font-bold border border-[#D4AF37] flex items-center justify-center gap-1.5 transition"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#D4AF37]" />
                    แสดงเส้นทาง 3 มิติมายังหมุดนี้
                  </button>
                </div>

                <div className="p-4 space-y-4 overflow-y-auto flex-1">
                  {selectedPin.linkedBuildingId && (
                    <button
                      type="button"
                      onClick={() => handleSelectBuilding(selectedPin.linkedBuildingId!)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A192F] text-xs font-bold border border-slate-300"
                    >
                      เปิดดูข้อมูลอาคารที่เชื่อมโยง →
                    </button>
                  )}

                  {isAdminMode && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-[#D4AF37] space-y-3">
                      <div className="text-xs font-bold text-[#800000]">
                        แก้ไขหมุดจุดสนใจ (Admin Mode)
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          ชื่อจุดสนใจ
                        </label>
                        <input
                          type="text"
                          value={selectedPin.title}
                          onChange={(e) => handleUpdatePin(selectedPin.id, { title: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          หมวดหมู่
                        </label>
                        <select
                          value={selectedPin.category}
                          onChange={(e) =>
                            handleUpdatePin(selectedPin.id, {
                              category: e.target.value as PinCategory
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        >
                          {Object.entries(PIN_CATEGORY_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          รายละเอียด
                        </label>
                        <textarea
                          rows={3}
                          value={selectedPin.description}
                          onChange={(e) =>
                            handleUpdatePin(selectedPin.id, { description: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePin(selectedPin.id)}
                        className="w-full py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        ลบหมุดจุดสนใจนี้
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      {/* Help Center Modal (ภาษาไทย) */}
      <CampusHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  );
};
