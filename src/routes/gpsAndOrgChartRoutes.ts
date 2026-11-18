/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Decoupled PostgreSQL Routes for:
 * 1) GPS Tracking & Emergency Response (MOD-RESC-07) + Gemini Maps Grounding
 * 2) Official Organization Chart (MOD-RESC-08) + Delegated RBAC & Photo Upload
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { requirePgPool } from '../db/pgRepository.ts';
import type { EnrichedUser } from '../db/pgRepository.ts';
import type { DataRecord, SystemAuditLog, SystemNotification } from '../types/schema.ts';

// Coordinates of Taksin Rayong College of Technology and Vocational Education
export const TAKSIN_RAYONG_CAMPUS_CENTER = {
  lat: 12.690829441227734,
  lng: 101.28576463714279,
  radiusKm: 1.2
};

function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function canUserViewFullGpsDashboard(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (user.role_code === 'SUPER_ADMIN' || user.role_code === 'DEPUTY_ADMIN') {
    return true;
  }
  // Resource management (Vehicle & Facility section) or Student Affairs / Discipline / Class Advisors
  if (user.department_id === 'dept-resource' || user.department_id === 'dept-student') {
    return ['DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF', 'TEACHER'].includes(user.role_code);
  }
  if (user.role_code === 'TEACHER' || user.role_code === 'DEPARTMENT_ADMIN') {
    return true;
  }
  return false;
}

export interface GpsAndOrgRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addDataRecord: (rec: Omit<DataRecord, 'created_at' | 'updated_at'>) => Promise<DataRecord>;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (notif: SystemNotification) => Promise<void>;
}

export function createGpsAndOrgChartRouter(deps: GpsAndOrgRouterDeps) {
  const router = Router();

  // ==========================================================================
  // MODULE 1: GPS TRACKING & EMERGENCY RESPONSE (/api/gps/*)
  // ==========================================================================

  router.get('/gps/overview', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const pool = requirePgPool();
      const canViewAllMap = canUserViewFullGpsDashboard(caller);

      const beaconsQuery = canViewAllMap
        ? await pool.query(`SELECT * FROM gps_tracking_beacons ORDER BY updated_at DESC LIMIT 200`)
        : await pool.query(
            `SELECT * FROM gps_tracking_beacons WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 20`,
            [caller.id]
          );

      const sosQuery = canViewAllMap
        ? await pool.query(`SELECT * FROM gps_sos_alerts ORDER BY created_at DESC LIMIT 100`)
        : await pool.query(
            `SELECT * FROM gps_sos_alerts WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`,
            [caller.id]
          );

      const beaconFilterId = req.query.beacon_id ? String(req.query.beacon_id) : null;
      let routeLogsRes;
      if (canViewAllMap) {
        if (beaconFilterId) {
          routeLogsRes = await pool.query(
            `SELECT * FROM gps_route_logs WHERE beacon_id = $1 ORDER BY recorded_at DESC LIMIT 250`,
            [beaconFilterId]
          );
        } else {
          routeLogsRes = await pool.query(
            `SELECT * FROM gps_route_logs ORDER BY recorded_at DESC LIMIT 250`
          );
        }
      } else {
        routeLogsRes = await pool.query(
          `SELECT * FROM gps_route_logs WHERE user_id = $1 ORDER BY recorded_at DESC LIMIT 100`,
          [caller.id]
        );
      }

      return res.json({
        success: true,
        data: {
          canViewAllMap,
          mapsApiKey: process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '',
          campusCenter: TAKSIN_RAYONG_CAMPUS_CENTER,
          beacons: beaconsQuery.rows,
          sosAlerts: sosQuery.rows,
          routeLogs: routeLogsRes.rows
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถดึงข้อมูลระบบติดตามพิกัด GPS ได้'
      });
    }
  });

  // Live Location Beacon Heartbeat (every 15-30s or immediate check-in)
  router.post('/gps/beacon/ping', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const {
        beacon_id,
        entity_type,
        vehicle_plate,
        vehicle_type,
        phone,
        mission_title,
        latitude,
        longitude,
        speed_kmh,
        battery_level,
        accuracy_m,
        pdpa_consented,
        is_initial_start
      } = req.body || {};

      if (!pdpa_consented) {
        return res.status(400).json({
          success: false,
          error: 'กรุณากดยอมรับเงื่อนไขคุ้มครองข้อมูลส่วนบุคคล (PDPA Consent) ก่อนเริ่มแชร์ตำแหน่งพิกัด'
        });
      }

      const lat = Number(latitude);
      const lng = Number(longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return res.status(400).json({
          success: false,
          error: 'ค่าพิกัดละติจูดหรือลองจิจูดไม่ถูกต้อง'
        });
      }

      const resolvedEntityType: 'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT' =
        entity_type === 'VEHICLE' || entity_type === 'STAFF_TEACHER' || entity_type === 'STUDENT'
          ? entity_type
          : caller.role_code === 'STUDENT' || caller.role_code === 'PARENT'
            ? 'STUDENT'
            : 'STAFF_TEACHER';

      const cleanPlate = String(vehicle_plate || '').trim();
      const targetBeaconId =
        beacon_id && String(beacon_id).trim()
          ? String(beacon_id).trim()
          : resolvedEntityType === 'VEHICLE' && cleanPlate
            ? `beacon-veh-${cleanPlate.replace(/[^a-zA-Z0-9ก-ฮ]/g, '')}`
            : `beacon-usr-${caller.id}`;

      const speedVal = Number.isFinite(Number(speed_kmh)) ? Math.max(0, Number(speed_kmh)) : 0;
      const batteryVal = Number.isFinite(Number(battery_level))
        ? Math.min(100, Math.max(0, Math.round(Number(battery_level))))
        : 100;
      const accuracyVal = Number.isFinite(Number(accuracy_m)) ? Math.max(1, Number(accuracy_m)) : 10;

      const distFromCampus = calculateDistanceKm(
        lat,
        lng,
        TAKSIN_RAYONG_CAMPUS_CENTER.lat,
        TAKSIN_RAYONG_CAMPUS_CENTER.lng
      );
      const zoneStatus =
        distFromCampus <= TAKSIN_RAYONG_CAMPUS_CENTER.radiusKm ? 'IN_CAMPUS' : 'OUT_OF_CAMPUS';

      const pool = requirePgPool();
      const upsertRes = await pool.query(
        `INSERT INTO gps_tracking_beacons (
           id, user_id, user_name, user_role, department_id,
           entity_type, vehicle_plate, vehicle_type, phone,
           latitude, longitude, speed_kmh, battery_level, accuracy_m,
           mission_title, status, pdpa_consented_at, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'SHARING',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET
           user_id = EXCLUDED.user_id,
           user_name = EXCLUDED.user_name,
           user_role = EXCLUDED.user_role,
           department_id = EXCLUDED.department_id,
           entity_type = EXCLUDED.entity_type,
           vehicle_plate = EXCLUDED.vehicle_plate,
           vehicle_type = EXCLUDED.vehicle_type,
           phone = EXCLUDED.phone,
           latitude = EXCLUDED.latitude,
           longitude = EXCLUDED.longitude,
           speed_kmh = EXCLUDED.speed_kmh,
           battery_level = EXCLUDED.battery_level,
           accuracy_m = EXCLUDED.accuracy_m,
           mission_title = EXCLUDED.mission_title,
           status = CASE WHEN gps_tracking_beacons.status = 'SOS' THEN 'SOS' ELSE 'SHARING' END,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          targetBeaconId,
          caller.id,
          caller.full_name,
          caller.role_code,
          caller.department_id || null,
          resolvedEntityType,
          cleanPlate,
          String(vehicle_type || '').trim(),
          String(phone || caller.phone || '').trim(),
          lat,
          lng,
          speedVal,
          batteryVal,
          accuracyVal,
          String(mission_title || 'ปฏิบัติภารกิจ / เดินทางตามปกติ').trim()
        ]
      );

      const logId = `rlog-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      await pool.query(
        `INSERT INTO gps_route_logs (
           id, beacon_id, user_id, user_name, entity_type,
           vehicle_plate, mission_title, latitude, longitude,
           speed_kmh, battery_level, zone_status, recorded_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,CURRENT_TIMESTAMP)`,
        [
          logId,
          targetBeaconId,
          caller.id,
          caller.full_name,
          resolvedEntityType,
          cleanPlate,
          String(mission_title || 'ปฏิบัติภารกิจ / เดินทางตามปกติ').trim(),
          lat,
          lng,
          speedVal,
          batteryVal,
          zoneStatus
        ]
      );

      if (is_initial_start) {
        await deps
          .addDataRecord({
            id: `rec-gps-${Date.now()}`,
            record_code: `GPS-${new Date().getFullYear() + 543}-${Math.floor(1000 + Math.random() * 9000)}`,
            module_id: 'mod-resc-07',
            record_type: 'GPS_BEACON_START',
            title: `เปิดใช้งานส่งพิกัด GPS: ${caller.full_name}${cleanPlate ? ` (${cleanPlate})` : ''}`,
            description: `ภารกิจ: ${mission_title || 'เดินทาง/ปฏิบัติราชการ'} | พิกัดเริ่มต้น (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
            amount: 0,
            payload: {
              beacon_id: targetBeaconId,
              entity_type: resolvedEntityType,
              vehicle_plate: cleanPlate,
              latitude: lat,
              longitude: lng,
              zone_status: zoneStatus,
              pdpa_consented: true
            },
            status: 'APPROVED',
            created_by_user_id: caller.id
          })
          .catch(() => {});
      }

      return res.json({
        success: true,
        message: 'บันทึกพิกัด GPS ปัจจุบันลงฐานข้อมูล PostgreSQL สำเร็จ',
        data: {
          beacon: upsertRes.rows[0],
          zone_status: zoneStatus,
          distance_from_campus_km: Number(distFromCampus.toFixed(2))
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถบันทึกพิกัด GPS ลงฐานข้อมูลได้'
      });
    }
  });

  // Stop sharing GPS location
  router.post('/gps/beacon/stop', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const pool = requirePgPool();
      const beaconId = req.body?.beacon_id ? String(req.body.beacon_id) : `beacon-usr-${caller.id}`;
      const canManageAll = canUserViewFullGpsDashboard(caller);

      const updateRes = canManageAll
        ? await pool.query(
            `UPDATE gps_tracking_beacons
             SET status = 'STOPPED', speed_kmh = 0, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 OR user_id = $2
             RETURNING *`,
            [beaconId, caller.id]
          )
        : await pool.query(
            `UPDATE gps_tracking_beacons
             SET status = 'STOPPED', speed_kmh = 0, updated_at = CURRENT_TIMESTAMP
             WHERE user_id = $1
             RETURNING *`,
            [caller.id]
          );

      return res.json({
        success: true,
        message: 'หยุดการแชร์พิกัด GPS เรียบร้อยแล้ว',
        data: updateRes.rows[0] || null
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถหยุดการแชร์พิกัดได้'
      });
    }
  });

  // SOS Emergency Alert Button
  router.post('/gps/sos', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const {
        beacon_id,
        entity_type,
        vehicle_plate,
        phone,
        incident_type,
        incident_label,
        details,
        latitude,
        longitude
      } = req.body || {};

      const lat = Number(latitude);
      const lng = Number(longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return res.status(400).json({
          success: false,
          error: 'ไม่พบพิกัดปัจจุบันสำหรับการแจ้งเหตุฉุกเฉิน'
        });
      }

      const incidentMap: Record<string, string> = {
        VEHICLE_BREAKDOWN: 'รถเสีย / ยานพาหนะขัดข้อง',
        ACCIDENT: 'อุบัติเหตุทางถนน / ต้องการกู้ภัย',
        ILLNESS: 'เจ็บป่วยฉุกเฉิน / ต้องการรถพยาบาล',
        LOST: 'หลงทาง / พลัดหลงจากคณะ',
        OTHER: 'เหตุฉุกเฉินอื่นๆ ขอความช่วยเหลือด่วน'
      };
      const cleanIncidentType = String(incident_type || 'OTHER').toUpperCase();
      const resolvedLabel =
        String(incident_label || '').trim() ||
        incidentMap[cleanIncidentType] ||
        'แจ้งเหตุฉุกเฉิน SOS';

      const resolvedEntity: 'VEHICLE' | 'STAFF_TEACHER' | 'STUDENT' =
        entity_type === 'VEHICLE' || entity_type === 'STAFF_TEACHER' || entity_type === 'STUDENT'
          ? entity_type
          : caller.role_code === 'STUDENT' || caller.role_code === 'PARENT'
            ? 'STUDENT'
            : 'STAFF_TEACHER';

      const cleanPlate = String(vehicle_plate || '').trim();
      const targetBeaconId =
        beacon_id && String(beacon_id).trim()
          ? String(beacon_id).trim()
          : resolvedEntity === 'VEHICLE' && cleanPlate
            ? `beacon-veh-${cleanPlate.replace(/[^a-zA-Z0-9ก-ฮ]/g, '')}`
            : `beacon-usr-${caller.id}`;

      const pool = requirePgPool();
      const sosId = `sos-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      // Ensure beacon is also updated to SOS state so it flashes on the live map immediately
      await pool.query(
        `INSERT INTO gps_tracking_beacons (
           id, user_id, user_name, user_role, department_id,
           entity_type, vehicle_plate, vehicle_type, phone,
           latitude, longitude, speed_kmh, battery_level, accuracy_m,
           mission_title, status, pdpa_consented_at, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,'',$8,$9,$10,0,100,10,$11,'SOS',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET
           latitude = EXCLUDED.latitude,
           longitude = EXCLUDED.longitude,
           phone = EXCLUDED.phone,
           mission_title = EXCLUDED.mission_title,
           status = 'SOS',
           updated_at = CURRENT_TIMESTAMP`,
        [
          targetBeaconId,
          caller.id,
          caller.full_name,
          caller.role_code,
          caller.department_id || null,
          resolvedEntity,
          cleanPlate,
          String(phone || caller.phone || '').trim(),
          lat,
          lng,
          `[SOS ฉุกเฉิน] ${resolvedLabel}`
        ]
      );

      const sosRes = await pool.query(
        `INSERT INTO gps_sos_alerts (
           id, beacon_id, user_id, user_name, user_role, phone,
           entity_type, vehicle_plate, incident_type, incident_label,
           details, latitude, longitude, status, created_at, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'ACTIVE',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
         RETURNING *`,
        [
          sosId,
          targetBeaconId,
          caller.id,
          caller.full_name,
          caller.role_code,
          String(phone || caller.phone || '').trim(),
          resolvedEntity,
          cleanPlate,
          cleanIncidentType,
          resolvedLabel,
          String(details || '').trim(),
          lat,
          lng
        ]
      );

      // Push real-time notification to Executives & Super Admin
      await deps
        .addNotification({
          id: `notif-sos-${Date.now()}`,
          recipient_user_id: 'user-001',
          title: `แจ้งเหตุฉุกเฉิน SOS: ${resolvedLabel}`,
          message: `${caller.full_name}${cleanPlate ? ` (ทะเบียน ${cleanPlate})` : ''} แจ้งเหตุที่พิกัด ${lat.toFixed(5)}, ${lng.toFixed(5)} ${details ? `— ${details}` : ''}`,
          type: 'SYSTEM_ALERT',
          link_url: '/resource/gps-tracking',
          is_read: false,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      await deps
        .addDataRecord({
          id: `rec-sos-${Date.now()}`,
          record_code: `SOS-${new Date().getFullYear() + 543}-${Math.floor(1000 + Math.random() * 9000)}`,
          module_id: 'mod-resc-07',
          record_type: 'SOS_EMERGENCY_ALERT',
          title: `[SOS ฉุกเฉิน] ${resolvedLabel} — ${caller.full_name}`,
          description: String(details || resolvedLabel),
          amount: 0,
          payload: {
            sos_id: sosId,
            beacon_id: targetBeaconId,
            incident_type: cleanIncidentType,
            incident_label: resolvedLabel,
            vehicle_plate: cleanPlate,
            latitude: lat,
            longitude: lng,
            phone: String(phone || caller.phone || '')
          },
          status: 'PENDING_APPROVAL',
          created_by_user_id: caller.id
        })
        .catch(() => {});

      await deps
        .addAuditLog({
          id: `log-sos-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'TRIGGER_SOS_EMERGENCY_ALERT',
          target_type: 'SECURITY_ALERT',
          target_id: sosId,
          details: {
            incident_type: cleanIncidentType,
            incident_label: resolvedLabel,
            latitude: lat,
            longitude: lng,
            vehicle_plate: cleanPlate
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'CRITICAL',
          is_immutable: true,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      return res.status(201).json({
        success: true,
        message: 'ส่งสัญญาณแจ้งเหตุฉุกเฉิน (SOS) ไปยังผู้บริหารและศูนย์ควบคุมเรียบร้อยแล้ว',
        data: sosRes.rows[0]
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถส่งสัญญาณแจ้งเหตุฉุกเฉินได้'
      });
    }
  });

  // Acknowledge or Resolve SOS Alert
  router.put('/gps/sos/:id/status', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller || !canUserViewFullGpsDashboard(caller)) {
        return res.status(403).json({
          success: false,
          error: 'สิทธิ์ไม่เพียงพอ: เฉพาะผู้บริหาร Super Admin งานยานพาหนะ และงานปกครอง/ครูที่ปรึกษา เท่านั้นที่รับเรื่องเหตุฉุกเฉินได้'
        });
      }

      const nextStatus: 'ACKNOWLEDGED' | 'RESOLVED' =
        req.body?.status === 'RESOLVED' ? 'RESOLVED' : 'ACKNOWLEDGED';
      const resolvedNote = String(req.body?.resolved_note || '').trim();

      const pool = requirePgPool();
      const updatedRes = await pool.query(
        `UPDATE gps_sos_alerts
         SET status = $1,
             resolved_by_name = $2,
             resolved_note = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4
         RETURNING *`,
        [nextStatus, caller.full_name, resolvedNote, req.params.id]
      );

      if (updatedRes.rows.length === 0) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายการแจ้งเหตุฉุกเฉินนี้' });
      }

      const sosRow = updatedRes.rows[0];
      if (nextStatus === 'RESOLVED' && sosRow.beacon_id) {
        await pool.query(
          `UPDATE gps_tracking_beacons
           SET status = 'SHARING', updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND status = 'SOS'`,
          [sosRow.beacon_id]
        );
      }

      return res.json({
        success: true,
        message:
          nextStatus === 'RESOLVED'
            ? 'ปิดเคสเหตุฉุกเฉิน (ดำเนินการช่วยเหลือเสร็จสิ้น) เรียบร้อยแล้ว'
            : 'รับทราบเหตุฉุกเฉินและกำลังประสานงานช่วยเหลือ',
        data: sosRow
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถอัปเดตสถานะเหตุฉุกเฉินได้'
      });
    }
  });

  // Google Maps Grounding via Gemini API (@google/genai) for Nearby Emergency Places
  router.post('/gps/nearby-grounding', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const lat = Number(req.body?.latitude);
      const lng = Number(req.body?.longitude);
      const placeCategory = String(req.body?.category || 'โรงพยาบาล สถานีตำรวจ และหน่วยกู้ภัย').trim();

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุพิกัดละติจูดและลองจิจูด' });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          success: false,
          error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์สำหรับการค้นหาผ่าน Google Maps Grounding'
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const prompt = `ค้นหาสถานที่ "${placeCategory}" ที่อยู่ใกล้พิกัดละติจูด ${lat.toFixed(5)}, ลองจิจูด ${lng.toFixed(5)} มากที่สุด (พร้อมระบุชื่อสถานที่ ระยะทางโดยประมาณ หมายเลขโทรศัพท์ถ้ามี และคำแนะนำการเดินทางฉุกเฉินเป็นภาษาไทยกระชับเข้าใจง่าย)`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleMaps: {} }],
          toolConfig: {
            retrievalConfig: {
              latLng: {
                latitude: lat,
                longitude: lng
              }
            }
          }
        }
      });

      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const places: Array<{ title: string; uri: string; snippets?: string[] }> = [];

      for (const chunk of rawChunks as any[]) {
        if (chunk?.maps?.uri) {
          const snippets: string[] = [];
          const reviewSnippets = chunk.maps?.placeAnswerSources?.reviewSnippets;
          if (Array.isArray(reviewSnippets)) {
            for (const s of reviewSnippets) {
              if (s?.content) snippets.push(String(s.content));
            }
          }
          places.push({
            title: String(chunk.maps.title || 'ดูสถานที่บน Google Maps'),
            uri: String(chunk.maps.uri),
            snippets
          });
        }
      }

      return res.json({
        success: true,
        data: {
          summaryText: response.text || 'พบข้อมูลสถานที่ใกล้เคียงจาก Google Maps Grounding',
          places,
          queriedCategory: placeCategory,
          coordinates: { latitude: lat, longitude: lng }
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'เกิดข้อผิดพลาดในการค้นหาสถานที่ใกล้เคียงผ่าน Google Maps Grounding'
      });
    }
  });

  // ==========================================================================
  // MODULE 2: OFFICIAL ORGANIZATION CHART (/api/org-chart/*)
  // ==========================================================================

  async function computeUserOrgChartPermissions(user: EnrichedUser | null) {
    if (!user) {
      return {
        canManageDelegations: false,
        canEditAll: false,
        editableDepartmentIds: [] as string[],
        editableNodeIds: [] as string[],
        canReorderAny: false
      };
    }

    const pool = requirePgPool();
    const delRes = await pool.query(
      `SELECT * FROM org_chart_delegations WHERE user_id = $1`,
      [user.id]
    );
    const userDelegations = delRes.rows;

    const isSuperOrDeputy =
      user.role_code === 'SUPER_ADMIN' || user.role_code === 'DEPUTY_ADMIN';
    // HR / Resource Management officers & Department Admins in dept-resource can also manage
    const isHrOrResourceAdmin =
      user.department_id === 'dept-resource' &&
      ['DEPARTMENT_ADMIN', 'MODULE_LEAD'].includes(user.role_code);

    const hasGlobalDelegation = userDelegations.some(
      (d) => (!d.department_id || d.department_id === 'ALL') && !d.node_id
    );

    const canEditAll = isSuperOrDeputy || isHrOrResourceAdmin || hasGlobalDelegation;
    const canManageDelegations = isSuperOrDeputy || isHrOrResourceAdmin;

    const editableDepartmentIds = new Set<string>();
    const editableNodeIds = new Set<string>();

    if (user.department_id && ['DEPARTMENT_ADMIN', 'MODULE_LEAD'].includes(user.role_code)) {
      editableDepartmentIds.add(user.department_id);
    }

    for (const d of userDelegations) {
      if (d.department_id && d.department_id !== 'ALL') {
        editableDepartmentIds.add(String(d.department_id));
      }
      if (d.node_id) {
        editableNodeIds.add(String(d.node_id));
      }
    }

    return {
      canManageDelegations,
      canEditAll,
      editableDepartmentIds: Array.from(editableDepartmentIds),
      editableNodeIds: Array.from(editableNodeIds),
      canReorderAny:
        canEditAll ||
        editableDepartmentIds.size > 0 ||
        userDelegations.some((d) => Boolean(d.can_reorder))
    };
  }

  function normalizeOrgNodeRow(r: Record<string, any>) {
    return {
      ...r,
      node_type: r.node_type || r.node_tier || 'SUB_UNIT',
      node_tier: r.node_tier || r.node_type || 'SUB_UNIT',
      leader_photo_url: r.leader_photo_url || r.leader_avatar_url || '',
      leader_avatar_url: r.leader_avatar_url || r.leader_photo_url || '',
      staff_members: Array.isArray(r.staff_members)
        ? r.staff_members
        : typeof r.staff_members === 'string'
          ? (() => {
              try {
                return JSON.parse(r.staff_members);
              } catch {
                return [];
              }
            })()
          : []
    };
  }

  router.get('/org-chart', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      const pool = requirePgPool();

      const [nodesRes, delegationsRes, perms] = await Promise.all([
        pool.query(`SELECT * FROM org_chart_nodes ORDER BY sort_order ASC, id ASC`),
        pool.query(`SELECT * FROM org_chart_delegations ORDER BY updated_at DESC`),
        computeUserOrgChartPermissions(caller)
      ]);

      return res.json({
        success: true,
        data: {
          nodes: nodesRes.rows.map(normalizeOrgNodeRow),
          delegations: delegationsRes.rows.map((d: Record<string, any>) => ({
            ...d,
            full_name: d.full_name || d.user_name || d.user_id
          })),
          can_manage_delegations: perms.canManageDelegations,
          permissions: perms
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถโหลดข้อมูลผังโครงสร้างองค์กรได้'
      });
    }
  });

  // Bulk Save / Sync All Organization Chart Nodes to PostgreSQL
  router.post('/org-chart/save-all', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนบันทึกผังองค์กร' });
      }
      const perms = await computeUserOrgChartPermissions(caller);
      if (!perms.canEditAll && perms.editableDepartmentIds.length === 0) {
        return res.status(403).json({
          success: false,
          error: 'คุณไม่มีสิทธิ์บันทึกผังโครงสร้างองค์กรลงฐานข้อมูล'
        });
      }

      const nodesList = Array.isArray(req.body?.nodes) ? req.body.nodes : [];
      if (nodesList.length === 0) {
        return res.status(400).json({ success: false, error: 'ไม่พบข้อมูลกล่องแผนผังองค์กรที่จะบันทึก' });
      }

      const pool = requirePgPool();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const item of nodesList) {
          const tier = String(item.node_type || item.node_tier || 'SUB_UNIT');
          const photoUrl = String(item.leader_photo_url ?? item.leader_avatar_url ?? '');
          const staffJson = JSON.stringify(Array.isArray(item.staff_members) ? item.staff_members : []);
          await client.query(
            `INSERT INTO org_chart_nodes (
               id, parent_id, node_tier, department_id, module_id,
               title_th, subtitle_th, color_theme, sort_order,
               leader_name, leader_position, leader_phone, leader_avatar_url,
               staff_members, updated_by, updated_at
             )
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15,CURRENT_TIMESTAMP)
             ON CONFLICT (id) DO UPDATE SET
               parent_id = EXCLUDED.parent_id,
               node_tier = EXCLUDED.node_tier,
               department_id = EXCLUDED.department_id,
               title_th = EXCLUDED.title_th,
               subtitle_th = EXCLUDED.subtitle_th,
               color_theme = EXCLUDED.color_theme,
               sort_order = EXCLUDED.sort_order,
               leader_name = EXCLUDED.leader_name,
               leader_position = EXCLUDED.leader_position,
               leader_avatar_url = EXCLUDED.leader_avatar_url,
               staff_members = EXCLUDED.staff_members,
               updated_by = EXCLUDED.updated_by,
               updated_at = CURRENT_TIMESTAMP`,
            [
              String(item.id),
              item.parent_id ? String(item.parent_id) : null,
              tier,
              item.department_id ? String(item.department_id) : null,
              item.module_id ? String(item.module_id) : null,
              String(item.title_th || '').trim(),
              String(item.subtitle_th || '').trim(),
              String(item.color_theme || 'GOLD'),
              Number(item.sort_order || 1),
              String(item.leader_name || '').trim(),
              String(item.leader_position || '').trim(),
              String(item.leader_phone || '').trim(),
              photoUrl,
              staffJson,
              caller.full_name
            ]
          );
        }
        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      const allRes = await pool.query(`SELECT * FROM org_chart_nodes ORDER BY sort_order ASC, id ASC`);
      return res.json({
        success: true,
        message: `บันทึกผังโครงสร้างองค์กรทั้ง ${allRes.rows.length} กล่องลงฐานข้อมูล PostgreSQL (Supabase) สำเร็จแล้ว`,
        data: allRes.rows.map(normalizeOrgNodeRow)
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถบันทึกผังโครงสร้างองค์กรลงฐานข้อมูลได้'
      });
    }
  });

  // Update a node (inline title/subtitle edit, leader info, leader photo, or staff members list)
  router.put('/org-chart/nodes/:id', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนแก้ไขผังองค์กร' });
      }

      const pool = requirePgPool();
      const existingRes = await pool.query(
        `SELECT * FROM org_chart_nodes WHERE id = $1 LIMIT 1`,
        [req.params.id]
      );
      const existingNode = existingRes.rows[0] || null;
      const perms = await computeUserOrgChartPermissions(caller);

      const targetDeptId = req.body?.department_id ?? existingNode?.department_id ?? null;
      const isAllowed =
        perms.canEditAll ||
        perms.editableNodeIds.includes(req.params.id) ||
        (targetDeptId && perms.editableDepartmentIds.includes(String(targetDeptId)));

      if (!isAllowed) {
        return res.status(403).json({
          success: false,
          error: 'คุณไม่มีสิทธิ์แก้ไขกล่องงานในส่วนงานนี้ กรุณาติดต่อผู้ดูแลระบบหรือหัวหน้ากลุ่มงานเพื่อขอรับมอบหมายสิทธิ์'
        });
      }

      const {
        title_th,
        subtitle_th,
        leader_name,
        leader_position,
        leader_phone,
        leader_avatar_url,
        leader_photo_url,
        staff_members,
        sort_order,
        parent_id,
        department_id,
        node_type,
        node_tier,
        color_theme
      } = req.body || {};

      const resolvedPhoto =
        leader_photo_url !== undefined
          ? String(leader_photo_url)
          : leader_avatar_url !== undefined
            ? String(leader_avatar_url)
            : null;

      let savedRow: Record<string, any>;
      if (!existingNode) {
        const insertRes = await pool.query(
          `INSERT INTO org_chart_nodes (
             id, parent_id, node_tier, department_id, title_th, subtitle_th,
             color_theme, sort_order, leader_name, leader_position, leader_phone,
             leader_avatar_url, staff_members, updated_by, updated_at
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,CURRENT_TIMESTAMP)
           RETURNING *`,
          [
            req.params.id,
            parent_id || null,
            String(node_type || node_tier || 'SUB_UNIT'),
            department_id || null,
            String(title_th || 'หน่วยงาน').trim(),
            String(subtitle_th || '').trim(),
            String(color_theme || 'GOLD'),
            Number(sort_order || 1),
            String(leader_name || '').trim(),
            String(leader_position || '').trim(),
            String(leader_phone || '').trim(),
            resolvedPhoto || '',
            JSON.stringify(Array.isArray(staff_members) ? staff_members : []),
            caller.full_name
          ]
        );
        savedRow = insertRes.rows[0];
      } else {
        const updatedRes = await pool.query(
          `UPDATE org_chart_nodes
           SET title_th = COALESCE($1, title_th),
               subtitle_th = COALESCE($2, subtitle_th),
               leader_name = COALESCE($3, leader_name),
               leader_position = COALESCE($4, leader_position),
               leader_phone = COALESCE($5, leader_phone),
               leader_avatar_url = COALESCE($6, leader_avatar_url),
               staff_members = COALESCE($7::jsonb, staff_members),
               sort_order = COALESCE($8, sort_order),
               parent_id = COALESCE($9, parent_id),
               department_id = COALESCE($10, department_id),
               updated_by = $11,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $12
           RETURNING *`,
          [
            title_th !== undefined ? String(title_th).trim() : null,
            subtitle_th !== undefined ? String(subtitle_th).trim() : null,
            leader_name !== undefined ? String(leader_name).trim() : null,
            leader_position !== undefined ? String(leader_position).trim() : null,
            leader_phone !== undefined ? String(leader_phone).trim() : null,
            resolvedPhoto,
            staff_members !== undefined ? JSON.stringify(staff_members) : null,
            sort_order !== undefined ? Number(sort_order) : null,
            parent_id !== undefined ? parent_id : null,
            department_id !== undefined ? department_id : null,
            caller.full_name,
            existingNode.id
          ]
        );
        savedRow = updatedRes.rows[0];
      }

      await deps
        .addAuditLog({
          id: `log-org-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'UPDATE_ORG_CHART_NODE',
          target_type: 'MODULE_TRANSFER',
          target_id: savedRow.id,
          details: {
            node_id: savedRow.id,
            title_th: savedRow?.title_th,
            leader_name: savedRow?.leader_name
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: new Date().toISOString()
        })
        .catch(() => {});

      return res.json({
        success: true,
        message: `บันทึกข้อมูล "${savedRow.title_th}" ลงฐานข้อมูล PostgreSQL สำเร็จ`,
        data: normalizeOrgNodeRow(savedRow)
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถบันทึกการแก้ไขผังองค์กรได้'
      });
    }
  });

  // Add a new sub-unit node under a department
  router.post('/org-chart/nodes', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const {
        parent_id,
        department_id,
        title_th,
        subtitle_th,
        leader_name,
        leader_position,
        leader_phone
      } = req.body || {};

      if (!title_th || !parent_id) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุชื่องานย่อยและกลุ่มงานต้นสังกัด'
        });
      }

      const perms = await computeUserOrgChartPermissions(caller);
      const isAllowed =
        perms.canEditAll ||
        (department_id && perms.editableDepartmentIds.includes(String(department_id)));

      if (!isAllowed) {
        return res.status(403).json({
          success: false,
          error: 'คุณไม่มีสิทธิ์เพิ่มกล่องงานในกลุ่มงานนี้'
        });
      }

      const pool = requirePgPool();
      const maxSortRes = await pool.query(
        `SELECT COALESCE(MAX(sort_order), 0)::int AS max_sort FROM org_chart_nodes WHERE parent_id = $1`,
        [parent_id]
      );
      const nextSort = (maxSortRes.rows[0]?.max_sort || 0) + 1;
      const newId = `org-sub-${Date.now()}`;

      const insertRes = await pool.query(
        `INSERT INTO org_chart_nodes (
           id, parent_id, node_tier, department_id, module_id,
           title_th, subtitle_th, color_theme, sort_order,
           leader_name, leader_position, leader_phone, staff_members, updated_by
         )
         VALUES ($1,$2,'SUB_UNIT',$3,NULL,$4,$5,'GOLD',$6,$7,$8,$9,'[]'::jsonb,$10)
         RETURNING *`,
        [
          newId,
          String(parent_id),
          department_id ? String(department_id) : null,
          String(title_th).trim(),
          String(subtitle_th || '').trim(),
          nextSort,
          String(leader_name || 'หัวหน้างาน').trim(),
          String(leader_position || 'หัวหน้างาน').trim(),
          String(leader_phone || '').trim(),
          caller.full_name
        ]
      );

      return res.status(201).json({
        success: true,
        message: `เพิ่มกล่องงาน "${insertRes.rows[0].title_th}" สำเร็จแล้ว`,
        data: normalizeOrgNodeRow(insertRes.rows[0])
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถเพิ่มกล่องงานได้'
      });
    }
  });

  // Delete a sub-unit node
  router.delete('/org-chart/nodes/:id', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const pool = requirePgPool();
      const existingRes = await pool.query(
        `SELECT * FROM org_chart_nodes WHERE id = $1 LIMIT 1`,
        [req.params.id]
      );
      if (existingRes.rows.length === 0) {
        return res.status(404).json({ success: false, error: 'ไม่พบกล่องงานที่ระบุ' });
      }
      const node = existingRes.rows[0];
      if (node.node_tier !== 'SUB_UNIT') {
        return res.status(400).json({
          success: false,
          error: 'ไม่อนุญาตให้ลบกล่องระดับผู้อำนวยการหรือกล่องระดับกลุ่มงานหลัก (ลบได้เฉพาะงานย่อย)'
        });
      }

      const perms = await computeUserOrgChartPermissions(caller);
      const isAllowed =
        perms.canEditAll ||
        (node.department_id && perms.editableDepartmentIds.includes(node.department_id));

      if (!isAllowed) {
        return res.status(403).json({
          success: false,
          error: 'คุณไม่มีสิทธิ์ลบกล่องงานในส่วนงานนี้'
        });
      }

      await pool.query(`DELETE FROM org_chart_nodes WHERE id = $1`, [node.id]);
      return res.json({
        success: true,
        message: `ลบกล่องงาน "${node.title_th}" เรียบร้อยแล้ว`
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถลบกล่องงานได้'
      });
    }
  });

  // Drag & Drop Reorder / Move Sub-Unit Node
  router.post('/org-chart/reorder', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
      }

      const { updates, dragged_node_id, target_parent_id, target_department_id, ordered_node_ids } = req.body || {};

      const perms = await computeUserOrgChartPermissions(caller);
      if (!perms.canEditAll && !perms.canReorderAny) {
        return res.status(403).json({
          success: false,
          error: 'คุณไม่มีสิทธิ์ลากย้ายตำแหน่งกล่องงานในส่วนงานนี้'
        });
      }

      const pool = requirePgPool();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        if (Array.isArray(updates) && updates.length > 0) {
          for (const u of updates) {
            await client.query(
              `UPDATE org_chart_nodes
               SET parent_id = COALESCE($1, parent_id),
                   department_id = COALESCE($2, department_id),
                   sort_order = $3,
                   updated_by = $4,
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = $5`,
              [
                u.parent_id ? String(u.parent_id) : null,
                u.department_id ? String(u.department_id) : null,
                Number(u.sort_order || 1),
                caller.full_name,
                String(u.id)
              ]
            );
          }
        } else if (dragged_node_id && target_parent_id && Array.isArray(ordered_node_ids)) {
          await client.query(
            `UPDATE org_chart_nodes
             SET parent_id = $1,
                 department_id = COALESCE($2, department_id),
                 updated_by = $3,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $4`,
            [String(target_parent_id), target_department_id || null, caller.full_name, String(dragged_node_id)]
          );

          for (let i = 0; i < ordered_node_ids.length; i++) {
            await client.query(
              `UPDATE org_chart_nodes
               SET sort_order = $1, updated_at = CURRENT_TIMESTAMP
               WHERE id = $2`,
              [i + 1, String(ordered_node_ids[i])]
            );
          }
        } else {
          await client.query('ROLLBACK').catch(() => {});
          return res.status(400).json({
            success: false,
            error: 'ข้อมูลลำดับการจัดเรียงกล่องงานไม่ครบถ้วน'
          });
        }

        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw txErr;
      } finally {
        client.release();
      }

      const updatedAll = await pool.query(
        `SELECT * FROM org_chart_nodes ORDER BY sort_order ASC, id ASC`
      );

      return res.json({
        success: true,
        message: 'จัดเรียงและย้ายตำแหน่งกล่องงานในฐานข้อมูล PostgreSQL สำเร็จ',
        data: updatedAll.rows.map(normalizeOrgNodeRow)
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถย้ายตำแหน่งกล่องงานได้'
      });
    }
  });

  // Grant Delegated Edit Permission (Delegated RBAC)
  router.post('/org-chart/delegations', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      const perms = await computeUserOrgChartPermissions(caller);
      if (!caller || !perms.canManageDelegations) {
        return res.status(403).json({
          success: false,
          error: 'เฉพาะ Super Admin, รองผู้อำนวยการ หรือหัวหน้างานบุคลากร เท่านั้นที่สามารถมอบหมายสิทธิ์แก้ไขผังองค์กรได้'
        });
      }

      const {
        user_id,
        user_name,
        department_id,
        node_id,
        can_edit_text,
        can_upload_photo,
        can_reorder
      } = req.body || {};

      if (!user_id) {
        return res.status(400).json({ success: false, error: 'กรุณาเลือกบุคลากรที่ต้องการมอบหมายสิทธิ์' });
      }

      const pool = requirePgPool();
      const delId = `orgdel-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const insertRes = await pool.query(
        `INSERT INTO org_chart_delegations (
           id, user_id, user_name, department_id, node_id,
           can_edit_text, can_upload_photo, can_reorder, granted_by, updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CURRENT_TIMESTAMP)
         RETURNING *`,
        [
          delId,
          String(user_id),
          String(user_name || '').trim(),
          department_id ? String(department_id) : null,
          node_id ? String(node_id) : null,
          can_edit_text !== false,
          can_upload_photo !== false,
          Boolean(can_reorder),
          caller.full_name
        ]
      );

      return res.status(201).json({
        success: true,
        message: `มอบหมายสิทธิ์แก้ไขผังองค์กรให้ ${user_name || user_id} เรียบร้อยแล้ว`,
        data: insertRes.rows[0]
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถบันทึกการมอบหมายสิทธิ์ได้'
      });
    }
  });

  router.delete('/org-chart/delegations/:id', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      const perms = await computeUserOrgChartPermissions(caller);
      if (!caller || !perms.canManageDelegations) {
        return res.status(403).json({
          success: false,
          error: 'คุณไม่มีสิทธิ์ยกเลิกการมอบหมายสิทธิ์'
        });
      }

      const pool = requirePgPool();
      await pool.query(`DELETE FROM org_chart_delegations WHERE id = $1`, [req.params.id]);
      return res.json({
        success: true,
        message: 'ยกเลิกการมอบหมายสิทธิ์เรียบร้อยแล้ว'
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถยกเลิกสิทธิ์ได้'
      });
    }
  });

  return router;
}
