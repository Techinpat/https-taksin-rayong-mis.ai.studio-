/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Module: ระบบติดตามพิกัดและดูแลความปลอดภัย (GPS Tracking & Emergency Response) (MOD-RESC-07)
 * Built with @vis.gl/react-google-maps (AdvancedMarker, InfoWindow) + Gemini Google Maps Grounding
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap
} from '@vis.gl/react-google-maps';
import { EnrichedAuthUser } from '../AuthLoginView.tsx';
import {
  MapPin,
  Navigation,
  AlertOctagon,
  ShieldCheck,
  Bus,
  GraduationCap,
  Briefcase,
  Phone,
  BatteryCharging,
  Gauge,
  Clock,
  Route as RouteIcon,
  Search,
  CheckCircle2,
  XCircle,
  Radio,
  Square,
  ExternalLink,
  RefreshCw,
  Hospital,
  ShieldAlert,
  Wrench,
  Compass
} from 'lucide-react';

export interface GpsBeaconRecord {
  id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  department_id: string | null;
  entity_type: 'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT';
  vehicle_plate: string;
  vehicle_type: string;
  phone: string;
  latitude: number;
  longitude: number;
  speed_kmh: number;
  battery_level: number;
  accuracy_m: number;
  mission_title: string;
  status: 'SHARING' | 'STOPPED' | 'SOS';
  pdpa_consented_at: string;
  updated_at: string;
}

export interface GpsSosAlertRecord {
  id: string;
  beacon_id: string | null;
  user_id: string;
  user_name: string;
  user_role: string;
  phone: string;
  entity_type: 'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT';
  vehicle_plate: string;
  incident_type: string;
  incident_label: string;
  details: string;
  latitude: number;
  longitude: number;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  resolved_by_name: string;
  resolved_note: string;
  created_at: string;
  updated_at: string;
}

export interface GpsRouteLogRecord {
  id: string;
  beacon_id: string;
  user_id: string;
  user_name: string;
  entity_type: 'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT';
  vehicle_plate: string;
  mission_title: string;
  latitude: number;
  longitude: number;
  speed_kmh: number;
  battery_level: number;
  zone_status: 'IN_CAMPUS' | 'OUT_OF_CAMPUS';
  recorded_at: string;
}

interface GroundingPlaceLink {
  title: string;
  uri: string;
  snippets?: string[];
}

interface RoutePolylineOverlayProps {
  points: Array<{ lat: number; lng: number }>;
}

const RoutePolylineOverlay: React.FC<RoutePolylineOverlayProps> = ({ points }) => {
  const map = useMap();

  useEffect(() => {
    const gMaps = (
      window as unknown as {
        google?: {
          maps?: {
            Polyline?: new (opts: Record<string, unknown>) => { setMap: (m: unknown) => void };
          };
        };
      }
    ).google?.maps;
    if (!map || points.length < 2 || !gMaps?.Polyline) {
      return;
    }
    const polyline = new gMaps.Polyline({
      path: points,
      geodesic: true,
      strokeColor: '#0284c7',
      strokeOpacity: 0.9,
      strokeWeight: 4,
      map
    });

    return () => {
      polyline.setMap(null);
    };
  }, [map, points]);

  return null;
};

interface GpsTrackingEmergencyViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const GpsTrackingEmergencyView: React.FC<GpsTrackingEmergencyViewProps> = ({
  currentUser,
  onShowToast
}) => {
  const [canViewAllMap, setCanViewAllMap] = useState<boolean>(false);
  const [serverMapsApiKey, setServerMapsApiKey] = useState<string>('');
  const [campusCenter, setCampusCenter] = useState<{ lat: number; lng: number }>({
    lat: 12.690829441227734,
    lng: 101.28576463714279
  });

  const [beacons, setBeacons] = useState<GpsBeaconRecord[]>([]);
  const [sosAlerts, setSosAlerts] = useState<GpsSosAlertRecord[]>([]);
  const [routeLogs, setRouteLogs] = useState<GpsRouteLogRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [activeSubView, setActiveSubView] = useState<'beacon' | 'live_map' | 'route_history'>('beacon');
  const hasInitializedSubViewRef = useRef(false);

  // Beacon & Geolocation state
  const defaultEntityType: 'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT' =
    currentUser.role_code === 'STUDENT' || currentUser.role_code === 'PARENT'
      ? 'STUDENT'
      : currentUser.department_id === 'dept-resource'
        ? 'VEHICLE'
        : 'STAFF_TEACHER';

  const [entityType, setEntityType] = useState<'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT'>(defaultEntityType);
  const [vehiclePlate, setVehiclePlate] = useState<string>(
    defaultEntityType === 'VEHICLE' ? 'นข-8821 ระยอง (รถตู้ราชการ)' : ''
  );
  const [vehicleType, setVehicleType] = useState<string>('รถตู้วิทยาลัย 12 ที่นั่ง');
  const [contactPhone, setContactPhone] = useState<string>(currentUser.phone || '081-234-5678');
  const [missionTitle, setMissionTitle] = useState<string>(
    defaultEntityType === 'STUDENT'
      ? 'เดินทางไป-กลับสถานศึกษา / ฝึกงานทวิภาคี'
      : defaultEntityType === 'VEHICLE'
        ? 'นำคณะครูและนักศึกษาเดินทางราชการจังหวัดระยอง'
        : 'นิเทศนักศึกษาฝึกงาน / เยี่ยมบ้านนักเรียน'
  );
  const [pingIntervalSec, setPingIntervalSec] = useState<number>(20);

  // PDPA Consent Modal state
  const [pdpaConsented, setPdpaConsented] = useState<boolean>(false);
  const [isPdpaModalOpen, setIsPdpaModalOpen] = useState<boolean>(false);

  // Live sharing state
  const [isSharingGps, setIsSharingGps] = useState<boolean>(false);
  const [currentCoords, setCurrentCoords] = useState<{
    lat: number;
    lng: number;
    speedKmh: number;
    battery: number;
    accuracy: number;
  }>({
    lat: 12.690829441227734,
    lng: 101.28576463714279,
    speedKmh: 0,
    battery: 100,
    accuracy: 8
  });
  const [lastPingTime, setLastPingTime] = useState<string | null>(null);
  const [geoStatusText, setGeoStatusText] = useState<string>('พร้อมเริ่มต้นส่งพิกัด GPS');

  const watchIdRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const latestCoordsRef = useRef(currentCoords);
  latestCoordsRef.current = currentCoords;

  // SOS Form state
  const [isSosModalOpen, setIsSosModalOpen] = useState<boolean>(false);
  const [sosIncidentType, setSosIncidentType] = useState<string>('VEHICLE_BREAKDOWN');
  const [sosDetails, setSosDetails] = useState<string>('');
  const [sendingSos, setSendingSos] = useState<boolean>(false);

  // Map Filter & Selected Marker state
  const [mapEntityFilter, setMapEntityFilter] = useState<'ALL' | 'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT'>('ALL');
  const [selectedBeacon, setSelectedBeacon] = useState<GpsBeaconRecord | null>(null);
  const [selectedRouteBeaconId, setSelectedRouteBeaconId] = useState<string>('ALL');

  // Google Maps Grounding state
  const [groundingLoading, setGroundingLoading] = useState<boolean>(false);
  const [groundingCategory, setGroundingCategory] = useState<string>('โรงพยาบาลและห้องฉุกเฉินใกล้เคียง');
  const [groundingResult, setGroundingResult] = useState<{
    summaryText: string;
    places: GroundingPlaceLink[];
    queriedCategory: string;
  } | null>(null);

  const resolvedMapsApiKey =
    ((import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY as string) || serverMapsApiKey || '';

  const fetchGpsOverview = useCallback(
    async (routeBeaconId?: string) => {
      try {
        const query =
          routeBeaconId && routeBeaconId !== 'ALL'
            ? `?beacon_id=${encodeURIComponent(routeBeaconId)}`
            : '';
        const res = await fetch(`/api/gps/overview${query}`);
        const json = await res.json();
        if (json.success && json.data) {
          const allowedMap = Boolean(json.data.canViewAllMap);
          setCanViewAllMap(allowedMap);
          if (json.data.mapsApiKey) {
            setServerMapsApiKey(json.data.mapsApiKey);
          }
          if (json.data.campusCenter) {
            setCampusCenter({
              lat: Number(json.data.campusCenter.lat) || 12.690829441227734,
              lng: Number(json.data.campusCenter.lng) || 101.28576463714279
            });
          }
          setBeacons(Array.isArray(json.data.beacons) ? json.data.beacons : []);
          setSosAlerts(Array.isArray(json.data.sosAlerts) ? json.data.sosAlerts : []);
          setRouteLogs(Array.isArray(json.data.routeLogs) ? json.data.routeLogs : []);

          if (!hasInitializedSubViewRef.current) {
            hasInitializedSubViewRef.current = true;
            setActiveSubView(allowedMap ? 'live_map' : 'beacon');
          }
        }
      } catch (err) {
        console.error('Failed to fetch GPS overview:', err);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchGpsOverview(selectedRouteBeaconId);
    const pollId = window.setInterval(() => {
      fetchGpsOverview(selectedRouteBeaconId);
    }, 15000);
    return () => window.clearInterval(pollId);
  }, [fetchGpsOverview, selectedRouteBeaconId]);

  // Read device battery level if supported by browser
  const readBatteryPercentage = async (): Promise<number> => {
    try {
      const nav = navigator as any;
      if (typeof nav.getBattery === 'function') {
        const bat = await nav.getBattery();
        if (bat && typeof bat.level === 'number') {
          return Math.round(bat.level * 100);
        }
      }
    } catch {
      // Fallback if Battery API is unavailable
    }
    return 100;
  };

  // Send single GPS ping to PostgreSQL backend
  const transmitGpsPing = useCallback(
    async (
      coordsOverride?: { lat: number; lng: number; speedKmh: number; battery: number; accuracy: number },
      isInitial = false
    ) => {
      const c = coordsOverride || latestCoordsRef.current;
      try {
        const res = await fetch('/api/gps/beacon/ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            entity_type: entityType,
            vehicle_plate: entityType === 'VEHICLE' ? vehiclePlate : '',
            vehicle_type: entityType === 'VEHICLE' ? vehicleType : '',
            phone: contactPhone,
            mission_title: missionTitle,
            latitude: c.lat,
            longitude: c.lng,
            speed_kmh: c.speedKmh,
            battery_level: c.battery,
            accuracy_m: c.accuracy,
            pdpa_consented: true,
            is_initial_start: isInitial
          })
        });
        const json = await res.json();
        if (json.success) {
          setLastPingTime(new Date().toLocaleTimeString('th-TH'));
          fetchGpsOverview(selectedRouteBeaconId);
        }
      } catch (err) {
        console.error('GPS ping transmit error:', err);
      }
    },
    [
      contactPhone,
      entityType,
      fetchGpsOverview,
      missionTitle,
      selectedRouteBeaconId,
      vehiclePlate,
      vehicleType
    ]
  );

  const stopGpsSharing = useCallback(
    async (notifyUser = true) => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (heartbeatTimerRef.current !== null) {
        window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
      setIsSharingGps(false);
      setGeoStatusText('หยุดการส่งพิกัด GPS แล้ว');

      try {
        await fetch('/api/gps/beacon/stop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
        await fetchGpsOverview(selectedRouteBeaconId);
        if (notifyUser) {
          onShowToast('หยุดแชร์พิกัด GPS และบันทึกสิ้นสุดภารกิจเรียบร้อยแล้ว');
        }
      } catch {
        // Ignore network error on stop
      }
    },
    [fetchGpsOverview, onShowToast, selectedRouteBeaconId]
  );

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (heartbeatTimerRef.current !== null) {
        window.clearInterval(heartbeatTimerRef.current);
      }
    };
  }, []);

  const beginLiveGeolocationSharing = async () => {
    setIsPdpaModalOpen(false);
    setPdpaConsented(true);
    setIsSharingGps(true);
    setGeoStatusText('กำลังดึงพิกัดจาก Browser Geolocation API...');

    const batteryPct = await readBatteryPercentage();

    if ('geolocation' in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const speedMps = pos.coords.speed;
          const speedKmh =
            typeof speedMps === 'number' && Number.isFinite(speedMps) && speedMps >= 0
              ? Math.round(speedMps * 3.6 * 10) / 10
              : 0;
          const accuracy = Math.round(pos.coords.accuracy || 10);
          const bat = await readBatteryPercentage();

          const nextCoords = {
            lat,
            lng,
            speedKmh,
            battery: bat,
            accuracy
          };
          setCurrentCoords(nextCoords);
          latestCoordsRef.current = nextCoords;
          setGeoStatusText('กำลังแชร์พิกัด GPS สด (Live Geolocation Active)');
        },
        (err) => {
          console.warn('Browser geolocation fallback to campus coordinates:', err.message);
          setGeoStatusText('เบราว์เซอร์จำกัดสิทธิ์ GPS ในกรอบแสดงผล: ใช้พิกัดพื้นที่วิทยาลัยตากสินระยอง');
        },
        {
          enableHighAccuracy: true,
          maximumAge: 10000,
          timeout: 10000
        }
      );
    } else {
      setGeoStatusText('อุปกรณ์ไม่รองรับ Geolocation API: ใช้พิกัดมาตรฐานของวิทยาลัย');
    }

    // Immediate first ping
    const initialSnap = {
      ...latestCoordsRef.current,
      battery: batteryPct
    };
    await transmitGpsPing(initialSnap, true);
    onShowToast(`เริ่มส่งพิกัด GPS อัตโนมัติทุกๆ ${pingIntervalSec} วินาที ลงฐานข้อมูล PostgreSQL แล้ว`);

    if (heartbeatTimerRef.current !== null) {
      window.clearInterval(heartbeatTimerRef.current);
    }
    heartbeatTimerRef.current = window.setInterval(() => {
      transmitGpsPing(undefined, false);
    }, pingIntervalSec * 1000);
  };

  const handleRequestStartSharing = () => {
    setIsPdpaModalOpen(true);
  };

  // Helper to simulate vehicle/person movement step along Rayong road for field testing
  const handleSimulateMovementStep = async () => {
    if (!pdpaConsented) {
      setIsPdpaModalOpen(true);
      return;
    }
    const jitterLat = (Math.random() - 0.42) * 0.0035;
    const jitterLng = (Math.random() - 0.42) * 0.0035;
    const simulatedSpeed = Math.round((25 + Math.random() * 35) * 10) / 10;
    const bat = await readBatteryPercentage();
    const next = {
      lat: Number((latestCoordsRef.current.lat + jitterLat).toFixed(6)),
      lng: Number((latestCoordsRef.current.lng + jitterLng).toFixed(6)),
      speedKmh: simulatedSpeed,
      battery: bat,
      accuracy: 6
    };
    setCurrentCoords(next);
    latestCoordsRef.current = next;
    await transmitGpsPing(next, !isSharingGps);
    onShowToast(`ส่งพิกัดอัปเดต (${next.lat.toFixed(4)}, ${next.lng.toFixed(4)}) ความเร็ว ${next.speedKmh} km/h สำเร็จ`);
  };

  // Trigger SOS Alert
  const handleSendSos = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingSos(true);
    try {
      const res = await fetch('/api/gps/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity_type: entityType,
          vehicle_plate: entityType === 'VEHICLE' ? vehiclePlate : '',
          phone: contactPhone,
          incident_type: sosIncidentType,
          details: sosDetails,
          latitude: currentCoords.lat,
          longitude: currentCoords.lng
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ส่งแจ้งเหตุฉุกเฉินไม่สำเร็จ');
      }
      setIsSosModalOpen(false);
      setSosDetails('');
      onShowToast('ส่งสัญญาณแจ้งเหตุฉุกเฉิน (SOS) ไปยังผู้บริหารและผู้ดูแลระบบทันทีแล้ว');
      await fetchGpsOverview(selectedRouteBeaconId);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการส่ง SOS', 'error');
    } finally {
      setSendingSos(false);
    }
  };

  const handleUpdateSosStatus = async (sosId: string, status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    try {
      const res = await fetch(`/api/gps/sos/${sosId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          resolved_note:
            status === 'RESOLVED'
              ? `ดำเนินการช่วยเหลือและตรวจสอบ安全性เรียบร้อยแล้ว โดย ${currentUser.full_name}`
              : `รับเรื่องประสานงานความช่วยเหลือโดย ${currentUser.full_name}`
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'อัปเดตสถานะไม่สำเร็จ');
      }
      onShowToast(json.message);
      await fetchGpsOverview(selectedRouteBeaconId);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ', 'error');
    }
  };

  const handleSearchNearbyGrounding = async (lat: number, lng: number, category: string) => {
    setGroundingLoading(true);
    setGroundingCategory(category);
    try {
      const res = await fetch('/api/gps/nearby-grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: lat,
          longitude: lng,
          category
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถค้นหาสถานที่ใกล้เคียงได้');
      }
      setGroundingResult(json.data);
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการค้นหาผ่าน Google Maps Grounding',
        'error'
      );
    } finally {
      setGroundingLoading(false);
    }
  };

  const filteredBeacons = beacons.filter((b) =>
    mapEntityFilter === 'ALL' ? true : b.entity_type === mapEntityFilter
  );

  const activeSosList = sosAlerts.filter((s) => s.status !== 'RESOLVED');

  const routePolylinePoints = routeLogs
    .filter((r) => (selectedRouteBeaconId === 'ALL' ? true : r.beacon_id === selectedRouteBeaconId))
    .slice(0, 60)
    .map((r) => ({ lat: Number(r.latitude), lng: Number(r.longitude) }));

  const getEntityBadgeMeta = (type: 'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT', status?: string) => {
    if (status === 'SOS') {
      return {
        label: 'แจ้งเหตุฉุกเฉิน SOS',
        bg: 'bg-rose-600 text-white border-rose-700',
        pinBg: '#dc2626',
        Icon: AlertOctagon
      };
    }
    switch (type) {
      case 'VEHICLE':
        return {
          label: 'ยานพาหนะวิทยาลัย',
          bg: 'bg-amber-600 text-white border-amber-700',
          pinBg: '#d97706',
          Icon: Bus
        };
      case 'STAFF_TEACHER':
        return {
          label: 'ครูและบุคลากร',
          bg: 'bg-sky-600 text-white border-sky-700',
          pinBg: '#0284c7',
          Icon: Briefcase
        };
      case 'STUDENT':
      default:
        return {
          label: 'นักเรียน / นักศึกษา',
          bg: 'bg-emerald-600 text-white border-emerald-700',
          pinBg: '#059669',
          Icon: GraduationCap
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
              <span>MOD-RESC-07</span>
              <span>·</span>
              <span>Decoupled PostgreSQL Schema</span>
              <span>·</span>
              <span>PDPA Location Consent Enforced</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
              <Navigation className="w-6 h-6 text-sky-600 shrink-0" />
              <span>ระบบติดตามพิกัดและดูแลความปลอดภัย (GPS Tracking & Emergency Response)</span>
            </h2>
            <p className="text-sm text-slate-600">
              {canViewAllMap
                ? 'ศูนย์ควบคุมพิกัดสดยานพาหนะ ครู และนักเรียน พร้อมระบบรับแจ้งเหตุฉุกเฉิน (SOS) และค้นหาจุดช่วยเหลือผ่าน Google Maps Grounding'
                : 'ระบบส่งพิกัด GPS ระหว่างเดินทางปฏิบัติภารกิจ/ฝึกงาน และปุ่มแจ้งเหตุฉุกเฉิน (SOS) ขอความช่วยเหลือทันที'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {/* Prominent Emergency SOS Trigger Button */}
            <button
              type="button"
              onClick={() => setIsSosModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-sm flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
            >
              <AlertOctagon className="w-4 h-4 shrink-0" />
              <span>แจ้งเหตุฉุกเฉิน / ขอความช่วยเหลือ (SOS)</span>
            </button>

            <button
              type="button"
              onClick={() => fetchGpsOverview(selectedRouteBeaconId)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>รีเฟรชพิกัด</span>
            </button>
          </div>
        </div>

        {/* Active SOS Emergency Banner Alert for Executives & Responders */}
        {activeSosList.length > 0 && (
          <div className="mt-5 p-4 bg-rose-50 border border-rose-300 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-rose-900 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                <span>พบสัญญาณแจ้งเหตุฉุกเฉิน (SOS) ที่กำลังรอการช่วยเหลือ ({activeSosList.length} รายการ)</span>
              </div>
              <span className="text-xs text-rose-700 font-semibold">
                แจ้งเตือนผู้บริหารและงานยานพาหนะ/งานปกครองแล้ว
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeSosList.map((sos) => (
                <div
                  key={sos.id}
                  className="bg-white border border-rose-200 rounded-xl p-3.5 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-rose-700">
                        {sos.incident_label}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {new Date(sos.created_at).toLocaleString('th-TH')}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-1">
                      {sos.user_name}{' '}
                      {sos.vehicle_plate && (
                        <span className="text-xs font-mono text-amber-800">({sos.vehicle_plate})</span>
                      )}
                    </div>
                    {sos.details && (
                      <p className="text-xs text-slate-700 mt-1">{sos.details}</p>
                    )}
                    <div className="text-xs text-slate-500 font-mono mt-1 tabular-nums">
                      พิกัด: {Number(sos.latitude).toFixed(5)}, {Number(sos.longitude).toFixed(5)}
                      {sos.phone && ` · โทร: ${sos.phone}`}
                    </div>
                  </div>

                  {canViewAllMap && (
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSubView('live_map');
                          const match = beacons.find((b) => b.id === sos.beacon_id);
                          if (match) setSelectedBeacon(match);
                          handleSearchNearbyGrounding(
                            Number(sos.latitude),
                            Number(sos.longitude),
                            'โรงพยาบาล สถานีตำรวจ และกู้ภัยใกล้จุดเกิดเหตุ'
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold border border-sky-200 cursor-pointer whitespace-nowrap"
                      >
                        ดูบนแผนที่ & ค้นหาจุดกู้ภัย
                      </button>
                      {sos.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateSosStatus(sos.id, 'ACKNOWLEDGED')}
                          className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          รับเรื่องประสานงาน
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleUpdateSosStatus(sos.id, 'RESOLVED')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        ช่วยเหลือเสร็จสิ้น (ปิดเคส)
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mode Segmented Navigation (Strict RBAC: Live Map & Route History shown only if authorized) */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl mt-5 w-fit max-w-full overflow-x-auto">
          {canViewAllMap && (
            <button
              type="button"
              onClick={() => setActiveSubView('live_map')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeSubView === 'live_map'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="w-4 h-4" />
              <span>แผนที่ติดตามแบบ Real-time ({beacons.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSubView('beacon')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
              activeSubView === 'beacon'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>ส่งพิกัด GPS ของฉัน (Live Location Beacon)</span>
          </button>

          {canViewAllMap && (
            <button
              type="button"
              onClick={() => setActiveSubView('route_history')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeSubView === 'route_history'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <RouteIcon className="w-4 h-4" />
              <span>ประวัติเส้นทางการเดินทาง ({routeLogs.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* SUB-VIEW 1: LIVE LOCATION CHECK-IN / BEACON (FOR ALL USERS)          */}
      {/* ==================================================================== */}
      {(activeSubView === 'beacon' || !canViewAllMap) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ส่งพิกัด GPS ผ่านเว็บเบราว์เซอร์ (Live Location Check-in / Beacon)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  สำหรับพนักงานขับรถ ครูผู้ควบคุม และนักเรียน/นักศึกษา ส่งพิกัดอัตโนมัติทุกๆ 15–30 วินาที
                </p>
              </div>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-lg border whitespace-nowrap ${
                  isSharingGps
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {isSharingGps ? 'กำลังแชร์พิกัดอยู่ (ACTIVE)' : 'หยุดแชร์พิกัด (STANDBY)'}
              </span>
            </div>

            {/* Entity Type Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                ประเภทผู้ส่งพิกัด (แยกสัญลักษณ์หมุดบนแผนที่ 3 ประเภท)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'VEHICLE' as const,
                    label: 'ยานพาหนะวิทยาลัย',
                    sub: 'รถตู้ / รถบัสรับ-ส่ง',
                    Icon: Bus
                  },
                  {
                    id: 'STAFF_TEACHER' as const,
                    label: 'ครูและบุคลากร',
                    sub: 'ครูผู้ควบคุม / เยี่ยมบ้าน',
                    Icon: Briefcase
                  },
                  {
                    id: 'STUDENT' as const,
                    label: 'นักเรียน / นักศึกษา',
                    sub: 'เดินทาง / ฝึกงานทวิภาคี',
                    Icon: GraduationCap
                  }
                ].map((item) => {
                  const ItemIcon = item.Icon;
                  const active = entityType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEntityType(item.id)}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                        active
                          ? 'bg-sky-50 border-sky-500 text-sky-900 shadow-2xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                      }`}
                    >
                      <ItemIcon className={`w-5 h-5 shrink-0 mt-0.5 ${active ? 'text-sky-600' : 'text-slate-400'}`} />
                      <div>
                        <div className="text-xs font-bold">{item.label}</div>
                        <div className="text-[11px] text-slate-500">{item.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {entityType === 'VEHICLE' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ทะเบียนรถราชการ / รถวิทยาลัย *
                  </label>
                  <input
                    type="text"
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    placeholder="เช่น นข-8821 ระยอง"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ประเภทยานพาหนะ
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                  >
                    <option value="รถตู้วิทยาลัย 12 ที่นั่ง">รถตู้วิทยาลัย 12 ที่นั่ง</option>
                    <option value="รถบัสปรับอากาศ อบจ.ระยอง">รถบัสปรับอากาศ อบจ.ระยอง</option>
                    <option value="รถยนต์ตรวจการณ์ราชการ">รถยนต์ตรวจการณ์ราชการ</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  เบอร์โทรศัพท์ติดต่อฉุกเฉิน *
                </label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="08X-XXX-XXXX"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ความถี่การส่งพิกัดอัตโนมัติ
                </label>
                <select
                  value={pingIntervalSec}
                  onChange={(e) => setPingIntervalSec(Number(e.target.value))}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                >
                  <option value={15}>ทุกๆ 15 วินาที (ความละเอียดสูง)</option>
                  <option value={20}>ทุกๆ 20 วินาที (มาตรฐาน)</option>
                  <option value={30}>ทุกๆ 30 วินาที (ประหยัดแบตเตอรี่)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ภารกิจ / เส้นทางการเดินทาง
              </label>
              <input
                type="text"
                value={missionTitle}
                onChange={(e) => setMissionTitle(e.target.value)}
                placeholder="ระบุภารกิจ เช่น รับ-ส่งนักเรียน / นิเทศฝึกงานบริษัทในนิคมมาบตาพุด"
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Action Buttons: Start / Stop GPS Beacon */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {!isSharingGps ? (
                <button
                  type="button"
                  onClick={handleRequestStartSharing}
                  className="flex-1 py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Radio className="w-4 h-4" />
                  <span>เปิดใช้งานการส่งพิกัด GPS</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => stopGpsSharing(true)}
                  className="flex-1 py-3 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                  <span>หยุดแชร์พิกัดเมื่อเสร็จสิ้นภารกิจ</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSimulateMovementStep}
                className="py-3 px-4 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                title="ส่งพิกัดปัจจุบันหรือจำลองการเคลื่อนที่บนเส้นทางทันที"
              >
                <Compass className="w-4 h-4 text-sky-600" />
                <span>ส่งพิกัดอัปเดตทันที</span>
              </button>
            </div>
          </div>

          {/* Right Column: Live Telemetry Readout & Personal Logs */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                ค่าพิกัดและสถานะอุปกรณ์ปัจจุบัน (Live Telemetry)
              </h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {lastPingTime ? `ส่งล่าสุด ${lastPingTime}` : 'ยังไม่ได้ส่งพิกัด'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-[11px] text-slate-500 font-semibold">ละติจูด (Latitude)</div>
                <div className="text-base font-bold text-slate-900 font-mono mt-0.5">
                  {currentCoords.lat.toFixed(6)}
                </div>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-[11px] text-slate-500 font-semibold">ลองจิจูด (Longitude)</div>
                <div className="text-base font-bold text-slate-900 font-mono mt-0.5">
                  {currentCoords.lng.toFixed(6)}
                </div>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500 font-semibold">ความเร็วเคลื่อนที่</div>
                  <div className="text-base font-bold text-sky-700 font-mono mt-0.5">
                    {currentCoords.speedKmh.toFixed(1)} km/h
                  </div>
                </div>
                <Gauge className="w-5 h-5 text-sky-600" />
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500 font-semibold">ระดับแบตเตอรี่</div>
                  <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                    {currentCoords.battery}%
                  </div>
                </div>
                <BatteryCharging className="w-5 h-5 text-emerald-600" />
              </div>
            </div>

            <div className="p-3.5 bg-sky-50/70 border border-sky-200 rounded-xl text-xs text-sky-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0" />
                <span>สถานะสัญญาณ: {geoStatusText}</span>
              </div>
              <p className="text-[11px] text-slate-600">
                ระบบคุ้มครองข้อมูลส่วนบุคคล (PDPA): พิกัดของท่านจะแสดงเฉพาะผู้บริหาร งานยานพาหนะ และครูที่ปรึกษา/งานปกครอง เพื่อการดูแลความปลอดภัยเท่านั้น
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-VIEW 2: GOOGLE MAPS LIVE DASHBOARD (AUTHORIZED ROLES ONLY)       */}
      {/* ==================================================================== */}
      {canViewAllMap && activeSubView === 'live_map' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Map Column (8 cols) */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col">
            {/* Map Filter Bar */}
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'ALL' as const, label: `ทั้งหมด (${beacons.length})` },
                  {
                    id: 'VEHICLE' as const,
                    label: `ยานพาหนะ (${beacons.filter((b) => b.entity_type === 'VEHICLE').length})`
                  },
                  {
                    id: 'STAFF_TEACHER' as const,
                    label: `ครู/บุคลากร (${beacons.filter((b) => b.entity_type === 'STAFF_TEACHER').length})`
                  },
                  {
                    id: 'STUDENT' as const,
                    label: `นักเรียน (${beacons.filter((b) => b.entity_type === 'STUDENT').length})`
                  }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMapEntityFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      mapEntityFilter === tab.id
                        ? 'bg-sky-600 text-white shadow-2xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="text-xs text-slate-500 font-mono tabular-nums">
                ศูนย์กลาง: วิทยาลัยตากสินระยอง ({campusCenter.lat.toFixed(6)}, {campusCenter.lng.toFixed(6)})
              </div>
            </div>

            {/* Interactive Google Map Container (Explicit 520px height per CF2) */}
            <div className="w-full h-[520px] relative bg-slate-100">
              {resolvedMapsApiKey ? (
                <APIProvider apiKey={resolvedMapsApiKey} language="th" region="TH">
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={campusCenter}
                    defaultZoom={16}
                    gestureHandling="greedy"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    style={{ width: '100%', height: '100%' }}
                  >
                    {/* College Main Campus Marker */}
                    <AdvancedMarker
                      position={campusCenter}
                      title="วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (222/4 หมู่ 2 ต.เชิงเนิน อ.เมืองระยอง จ.ระยอง 21000)"
                    >
                      <div className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-[11px] font-bold shadow-md border-2 border-amber-400 flex items-center gap-1.5 whitespace-nowrap">
                        <span>🏫 วิทยาลัยตากสินระยอง</span>
                      </div>
                    </AdvancedMarker>

                    {/* Live Entity Markers (3 Distinct Categories + SOS) */}
                    {filteredBeacons.map((b) => {
                      const meta = getEntityBadgeMeta(b.entity_type, b.status);
                      const MarkerIcon = meta.Icon;
                      return (
                        <AdvancedMarker
                          key={b.id}
                          position={{ lat: Number(b.latitude), lng: Number(b.longitude) }}
                          onClick={() => setSelectedBeacon(b)}
                          title={`${b.user_name} (${meta.label})`}
                        >
                          <div
                            className={`px-2.5 py-1.5 rounded-xl border-2 shadow-lg flex items-center gap-1.5 cursor-pointer transition-transform hover:scale-105 ${meta.bg}`}
                          >
                            <MarkerIcon className="w-4 h-4 shrink-0" />
                            <span className="text-xs font-bold whitespace-nowrap">
                              {b.entity_type === 'VEHICLE' && b.vehicle_plate
                                ? b.vehicle_plate
                                : b.user_name}
                            </span>
                          </div>
                        </AdvancedMarker>
                      );
                    })}

                    {/* Route Polyline when inspecting route */}
                    {routePolylinePoints.length >= 2 && (
                      <RoutePolylineOverlay points={routePolylinePoints} />
                    )}

                    {/* InfoWindow on Selected Marker */}
                    {selectedBeacon && (
                      <InfoWindow
                        position={{
                          lat: Number(selectedBeacon.latitude),
                          lng: Number(selectedBeacon.longitude)
                        }}
                        onCloseClick={() => setSelectedBeacon(null)}
                        maxWidth={300}
                      >
                        <div className="p-1 space-y-1.5 text-slate-900 font-sans">
                          <div className="text-xs font-bold text-sky-700">
                            {getEntityBadgeMeta(selectedBeacon.entity_type, selectedBeacon.status).label}
                          </div>
                          <div className="text-sm font-extrabold">{selectedBeacon.user_name}</div>
                          {selectedBeacon.vehicle_plate && (
                            <div className="text-xs font-semibold text-amber-800">
                              ทะเบียนรถ: {selectedBeacon.vehicle_plate}
                            </div>
                          )}
                          <div className="text-xs text-slate-600">{selectedBeacon.mission_title}</div>
                          <div className="text-xs font-mono text-slate-700 tabular-nums">
                            ความเร็ว: {Number(selectedBeacon.speed_kmh).toFixed(1)} km/h · แบต: {selectedBeacon.battery_level}%
                          </div>
                          {selectedBeacon.phone && (
                            <div className="text-xs font-semibold text-emerald-700">
                              โทร: <a href={`tel:${selectedBeacon.phone}`} className="underline">{selectedBeacon.phone}</a>
                            </div>
                          )}
                          <div className="text-[11px] text-slate-500">
                            อัปเดตล่าสุด: {new Date(selectedBeacon.updated_at).toLocaleTimeString('th-TH')}
                          </div>
                        </div>
                      </InfoWindow>
                    )}
                  </GoogleMap>
                </APIProvider>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-600">
                  <MapPin className="w-10 h-10 text-sky-600 mb-2" />
                  <p className="text-sm font-bold text-slate-900">
                    กำลังเตรียมพร้อมแผนที่ Google Maps Platform
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    คุณสามารถเลือกหมุดจากรายการด้านขวาเพื่อดูพิกัดและค้นหาสถานที่ใกล้เคียงผ่าน Google Maps Grounding ได้ทันที
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column (4 cols): Active Beacons List + Selected Marker Details + Google Maps Grounding */}
          <div className="lg:col-span-4 space-y-4">
            {/* Selected Marker Details & Google Maps Grounding Search */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  ข้อมูลหมุดพิกัด & ค้นหาจุดช่วยเหลือใกล้เคียง
                </h3>
                {selectedBeacon && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRouteBeaconId(selectedBeacon.id);
                      setActiveSubView('route_history');
                    }}
                    className="text-xs font-bold text-sky-700 hover:underline cursor-pointer"
                  >
                    ดูเส้นทางย้อนหลัง
                  </button>
                )}
              </div>

              {selectedBeacon ? (
                <div className="space-y-3">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-sky-800">
                        {getEntityBadgeMeta(selectedBeacon.entity_type, selectedBeacon.status).label}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {new Date(selectedBeacon.updated_at).toLocaleTimeString('th-TH')}
                      </span>
                    </div>
                    <div className="text-base font-bold text-slate-900">{selectedBeacon.user_name}</div>
                    {selectedBeacon.vehicle_plate && (
                      <div className="text-xs font-semibold text-amber-800">
                        ทะเบียนรถ: {selectedBeacon.vehicle_plate} ({selectedBeacon.vehicle_type || 'รถราชการ'})
                      </div>
                    )}
                    <div className="text-xs text-slate-600">ภารกิจ: {selectedBeacon.mission_title}</div>
                    <div className="grid grid-cols-2 gap-2 pt-2 text-xs font-mono tabular-nums">
                      <div className="bg-white p-2 rounded-lg border border-slate-200">
                        ความเร็ว: <strong>{Number(selectedBeacon.speed_kmh).toFixed(1)} km/h</strong>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-slate-200">
                        แบตเตอรี่: <strong>{selectedBeacon.battery_level}%</strong>
                      </div>
                    </div>
                    {selectedBeacon.phone && (
                      <div className="pt-1 flex items-center gap-2 text-xs font-bold text-emerald-700">
                        <Phone className="w-3.5 h-3.5" />
                        <a href={`tel:${selectedBeacon.phone}`} className="underline">
                          โทรติดต่อ: {selectedBeacon.phone}
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Google Maps Grounding Trigger Buttons */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-800">
                      ค้นหาสถานที่ใกล้จุดนี้ผ่าน Google Maps Grounding:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={groundingLoading}
                        onClick={() =>
                          handleSearchNearbyGrounding(
                            Number(selectedBeacon.latitude),
                            Number(selectedBeacon.longitude),
                            'โรงพยาบาลและศูนย์การแพทย์ฉุกเฉินใกล้เคียง'
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Hospital className="w-3.5 h-3.5 shrink-0" />
                        <span>โรงพยาบาลใกล้เคียง</span>
                      </button>

                      <button
                        type="button"
                        disabled={groundingLoading}
                        onClick={() =>
                          handleSearchNearbyGrounding(
                            Number(selectedBeacon.latitude),
                            Number(selectedBeacon.longitude),
                            'สถานีตำรวจและจุดบริการประชาชนใกล้เคียง'
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>สถานีตำรวจใกล้เคียง</span>
                      </button>

                      <button
                        type="button"
                        disabled={groundingLoading}
                        onClick={() =>
                          handleSearchNearbyGrounding(
                            Number(selectedBeacon.latitude),
                            Number(selectedBeacon.longitude),
                            'ศูนย์กู้ภัยและอู่ซ่อมรถยนต์ฉุกเฉินใกล้เคียง'
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 sm:col-span-2"
                      >
                        <Wrench className="w-3.5 h-3.5 shrink-0" />
                        <span>ศูนย์กู้ภัย / อู่ซ่อมรถใกล้จุดเกิดเหตุ</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-5 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200 p-4">
                  คลิกที่หมุดบนแผนที่ หรือเลือกรายชื่อด้านล่าง เพื่อดูรายละเอียดผู้รับผิดชอบ เบอร์โทรศัพท์ และค้นหาโรงพยาบาล/สถานีตำรวจใกล้เคียง
                </div>
              )}

              {/* Grounding Results Box */}
              {groundingLoading && (
                <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900 flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-sky-600 border-t-transparent rounded-full animate-spin shrink-0" />
                  <span>กำลังค้นหา "{groundingCategory}" ผ่าน Google Maps Grounding...</span>
                </div>
              )}

              {groundingResult && !groundingLoading && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-sky-600" />
                    <span>ผลการค้นหา: {groundingResult.queriedCategory}</span>
                  </div>
                  <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed max-h-44 overflow-y-auto">
                    {groundingResult.summaryText}
                  </div>
                  {groundingResult.places.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200">
                      <div className="text-[11px] font-bold text-slate-600">
                        ลิงก์นำทาง Google Maps ที่ยืนยันแล้ว:
                      </div>
                      {groundingResult.places.map((pl, idx) => (
                        <a
                          key={idx}
                          href={pl.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white hover:bg-sky-50 border border-slate-200 text-xs font-bold text-sky-700 transition"
                        >
                          <span className="truncate">{pl.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Active Beacons Roster */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">
                รายการผู้ส่งพิกัดทั้งหมด ({filteredBeacons.length})
              </h3>
              {loading ? (
                <div className="py-6 text-center text-xs text-slate-500">กำลังโหลดพิกัด...</div>
              ) : filteredBeacons.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  ยังไม่มีรายการส่งพิกัดในหมวดหมู่นี้ กดปุ่ม "ส่งพิกัด GPS ของฉัน" เพื่อเริ่มส่งพิกัดจริง
                </div>
              ) : (
                <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                  {filteredBeacons.map((b) => {
                    const meta = getEntityBadgeMeta(b.entity_type, b.status);
                    const ItemIcon = meta.Icon;
                    const isSelected = selectedBeacon?.id === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBeacon(b)}
                        className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'bg-sky-50 border-sky-400'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className={`p-2 rounded-lg shrink-0 ${meta.bg}`}>
                            <ItemIcon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {b.user_name}
                            </div>
                            {b.vehicle_plate && (
                              <div className="text-[11px] font-semibold text-amber-800 truncate">
                                {b.vehicle_plate}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-500 truncate">{b.mission_title}</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono text-[11px] tabular-nums">
                          <div className="font-bold text-slate-800">{Number(b.speed_kmh).toFixed(0)} km/h</div>
                          <div className="text-slate-500">
                            {new Date(b.updated_at).toLocaleTimeString('th-TH')}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-VIEW 3: ROUTE HISTORY & LOGS (AUTHORIZED ROLES ONLY)             */}
      {/* ==================================================================== */}
      {canViewAllMap && activeSubView === 'route_history' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                บันทึกประวัติเส้นทางการเดินทางและเวลาเข้า-ออกพื้นที่วิทยาลัย (Route History & Logs)
              </h3>
              <p className="text-xs text-slate-500">
                สำหรับผู้บริหาร งานยานพาหนะ (กลุ่มงานบริหารทรัพยากร) และกลุ่มงานพัฒนานักเรียนฯ ตรวจสอบย้อนหลัง
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedRouteBeaconId}
                onChange={(e) => setSelectedRouteBeaconId(e.target.value)}
                className="px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800"
              >
                <option value="ALL">แสดงทุกยานพาหนะและบุคลากร</option>
                {beacons.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.user_name} {b.vehicle_plate ? `(${b.vehicle_plate})` : ''}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setActiveSubView('live_map')}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                แสดงเส้นทางบนแผนที่
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-3 px-3 font-bold">วัน-เวลาที่บันทึก</th>
                  <th className="py-3 px-3 font-bold">ผู้รับผิดชอบ / ผู้เดินทาง</th>
                  <th className="py-3 px-3 font-bold">ประเภท / ทะเบียนรถ</th>
                  <th className="py-3 px-3 font-bold">ภารกิจ</th>
                  <th className="py-3 px-3 font-bold">พิกัด (Lat, Lng)</th>
                  <th className="py-3 px-3 font-bold text-right">ความเร็ว</th>
                  <th className="py-3 px-3 font-bold text-right">แบตเตอรี่</th>
                  <th className="py-3 px-3 font-bold">สถานะเข้า-ออกพื้นที่</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {routeLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      ยังไม่มีประวัติเส้นทางการเดินทางในฐานข้อมูล
                    </td>
                  </tr>
                ) : (
                  routeLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        {new Date(log.recorded_at).toLocaleString('th-TH')}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{log.user_name}</td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-700">
                          {getEntityBadgeMeta(log.entity_type).label}
                        </span>
                        {log.vehicle_plate && (
                          <span className="ml-1.5 font-mono text-amber-800">({log.vehicle_plate})</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">
                        {log.mission_title}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-sky-700">
                        {Number(log.latitude).toFixed(5)}, {Number(log.longitude).toFixed(5)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-right">
                        {Number(log.speed_kmh).toFixed(1)} km/h
                      </td>
                      <td className="py-2.5 px-3 font-mono text-right">{log.battery_level}%</td>
                      <td className="py-2.5 px-3">
                        {log.zone_status === 'IN_CAMPUS' ? (
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>อยู่ในเขตวิทยาลัย</span>
                          </span>
                        ) : (
                          <span className="text-amber-700 font-bold flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>ออกปฏิบัติภารกิจนอกพื้นที่</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 1: PDPA LOCATION CONSENT BEFORE SHARING                        */}
      {/* ==================================================================== */}
      {isPdpaModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  คำขอความยินยอมเข้าถึงตำแหน่งพิกัด (PDPA Location Consent)
                </h3>
                <p className="text-xs text-slate-500">
                  ตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 และข้อกำหนด Google Maps Platform
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 space-y-2 leading-relaxed">
              <p>
                <strong>วัตถุประสงค์ในการเก็บข้อมูลพิกัด:</strong> วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง จะจัดเก็บค่าละติจูด ลองจิจูด ความเร็ว และระดับแบตเตอรี่ของท่านในฐานข้อมูล PostgreSQL เฉพาะในช่วงเวลาที่ท่านกดเปิดใช้งานเท่านั้น
              </p>
              <p>
                <strong>ผู้มีสิทธิ์เข้าถึงข้อมูล:</strong> เฉพาะผู้บริหารสถานศึกษา, ผู้ดูแลระบบสูงสุด (Super Admin), เจ้าหน้าที่งานยานพาหนะ และครูที่ปรึกษา/งานปกครอง เพื่อการติดตามความปลอดภัยและการช่วยเหลือฉุกเฉิน
              </p>
              <p>
                <strong>สิทธิ์ในการเพิกถอน:</strong> ท่านสามารถกดปุ่ม <strong>"หยุดแชร์พิกัดเมื่อเสร็จสิ้นภารกิจ"</strong> ได้ทันทีทุกเมื่อ
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsPdpaModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={beginLiveGeolocationSharing}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                ยินยอมและเริ่มส่งพิกัด GPS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2: SOS EMERGENCY REQUEST DIALOG                                */}
      {/* ==================================================================== */}
      {isSosModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSendSos}
            className="bg-white border border-rose-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5 text-rose-700">
                <AlertOctagon className="w-6 h-6 shrink-0" />
                <h3 className="text-base font-extrabold">
                  แจ้งเหตุฉุกเฉิน / ขอความช่วยเหลือด่วน (SOS)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSosModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                ระบุประเภทเหตุฉุกเฉิน *
              </label>
              <select
                value={sosIncidentType}
                onChange={(e) => setSosIncidentType(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
              >
                <option value="VEHICLE_BREAKDOWN">รถเสีย / ยานพาหนะขัดข้องระหว่างเดินทาง</option>
                <option value="ACCIDENT">อุบัติเหตุทางถนน / ต้องการกู้ภัยฉุกเฉิน</option>
                <option value="ILLNESS">เจ็บป่วยกะทันหัน / ต้องการรถพยาบาล</option>
                <option value="LOST">หลงทาง / พลัดหลงจากคณะเดินทาง</option>
                <option value="OTHER">เหตุฉุกเฉินอื่นๆ (ระบุในรายละเอียด)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                เบอร์โทรศัพท์สำหรับติดต่อกลับทันที *
              </label>
              <input
                type="text"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                รายละเอียดอาการ / จุดสังเกตเพิ่มเติม
              </label>
              <textarea
                rows={3}
                value={sosDetails}
                onChange={(e) => setSosDetails(e.target.value)}
                placeholder="ระบุจุดเกิดเหตุ อาการผู้บาดเจ็บ หรือความช่วยเหลือที่ต้องการ..."
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900"
              />
            </div>

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 font-mono tabular-nums">
              พิกัดที่จะส่งแจ้งเหตุทันที: {currentCoords.lat.toFixed(6)}, {currentCoords.lng.toFixed(6)}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsSosModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={sendingSos}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
              >
                {sendingSos ? 'กำลังส่งสัญญาณ SOS...' : 'ยืนยันส่งสัญญาณแจ้งเหตุฉุกเฉินทันที'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
