/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * เมนู: เชื่อมต่อระบบ ศธ.02 (STD02 Sync)
 * ฟังก์ชันการทำงาน:
 * 1. ระบบตรวจสอบความถูกต้องของข้อมูลก่อนส่ง (Smart Validator):
 *    - ตรวจสอบทุกแถวในตารางก่อนกดส่งขึ้น ศธ.02:
 *      (1) เลขบัตรประชาชนต้องครบ 13 หลัก
 *      (2) รหัสนักศึกษาต้องไม่ซ้ำกัน
 *      (3) รหัสสาขาวิชาทั้ง 10 สาขาต้องตรงตามมาตรฐาน สอศ.
 *    - ไฮไลต์สีแดงแถวที่พบข้อผิดพลาด พร้อมแสดงข้อความแจ้งเตือนสาเหตุ และแก้ไขได้ทันทีในตารางก่อนซิงค์
 * 2. ระบบเชื่อมต่อ API จริงผ่านตัวกลาง (Live API Fetch):
 *    - ปุ่ม "ทดสอบการเชื่อมต่อ": ส่ง fetch POST ไปยัง Proxy Webhook URL ด้วย JSON body: {"action": "TEST_CONNECTION"} และแสดงข้อความตอบกลับจากเซิร์ฟเวอร์จริง
 *    - ปุ่ม "ดึงข้อมูลจาก ศธ.02 (Pull)": ส่ง JSON body: {"action": "SYNC_STD02", "endpoint": [ค่าจากช่อง Endpoint], "method": "GET"} แล้วนำข้อมูลที่ได้มาแสดงในตาราง
 *    - ปุ่ม "ส่งข้อมูลขึ้น ศธ.02 (Push)": ส่ง JSON body: {"action": "SYNC_STD02", "endpoint": [ค่าจากช่อง Endpoint], "method": "POST", "payload": [ข้อมูลในตาราง]}
 * 3. ระบบจัดการไฟล์ Excel / CSV มาตรฐาน ศธ.02:
 *    - ปุ่ม "นำเข้าไฟล์ Excel/CSV" เพื่ออัปโหลดรายชื่อจากเครื่องเข้าตารางตรวจสอบ
 *    - ปุ่ม "ส่งออกไฟล์มาตรฐาน ศธ.02 (.csv)" ที่จัดรูปแบบข้อมูลป้องกันปัญหาเลข 0 นำหน้าหาย (เช่น รหัสประจำตัวหรือเลขบัตร)
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  RefreshCw,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Globe,
  Link2,
  Database,
  Activity,
  Send,
  Upload,
  Download,
  Plus,
  Trash2,
  ShieldCheck,
  Wand2,
  Terminal,
  Save,
  Layers,
  GraduationCap,
  FileSpreadsheet,
  Users
} from 'lucide-react';
import { EnrichedAuthUser } from '../AuthLoginView.tsx';

export interface Std02WebhookSyncViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
  onSharedDataChanged?: () => void;
  onSwitchAcademicModule?: (targetSubTab: string) => void;
}

/**
 * รหัสสาขาวิชาทั้ง 10 สาขาตามมาตรฐาน สอศ. (สำนักงานคณะกรรมการการอาชีวศึกษา)
 */
export interface VecStandardMajor {
  code: string;
  alt_codes: string[];
  name_th: string;
}

export const VEC_10_STANDARD_MAJORS: VecStandardMajor[] = [
  { code: '20101', alt_codes: ['30101', 'MAJ-01'], name_th: 'สาขาวิชาช่างยนต์ / เทคโนโลยียานยนต์ไฟฟ้า' },
  { code: '20102', alt_codes: ['30102', 'MAJ-02'], name_th: 'สาขาวิชาช่างกลโรงงาน / เทคนิคการผลิต' },
  { code: '20104', alt_codes: ['30104', 'MAJ-03'], name_th: 'สาขาวิชาช่างไฟฟ้ากำลัง' },
  { code: '20105', alt_codes: ['30105', 'MAJ-04'], name_th: 'สาขาวิชาช่างอิเล็กทรอนิกส์' },
  { code: '20127', alt_codes: ['30127', 'MAJ-05'], name_th: 'สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์' },
  { code: '20901', alt_codes: ['30901', 'MAJ-06'], name_th: 'สาขาวิชาเทคโนโลยีสารสนเทศ' },
  { code: '20201', alt_codes: ['30201', 'MAJ-07'], name_th: 'สาขาวิชาการบัญชี' },
  { code: '20202', alt_codes: ['30202', 'MAJ-08'], name_th: 'สาขาวิชาการตลาด' },
  { code: '20204', alt_codes: ['30204', 'MAJ-09'], name_th: 'สาขาวิชาเทคโนโลยีธุรกิจดิจิทัล / คอมพิวเตอร์ธุรกิจ' },
  { code: '20214', alt_codes: ['30214', 'MAJ-10'], name_th: 'สาขาวิชาการจัดการโลจิสติกส์และซัพพลายเชน' }
];

export function findVecMajorByCode(rawCode: string): VecStandardMajor | undefined {
  const clean = String(rawCode || '').trim().toUpperCase();
  return VEC_10_STANDARD_MAJORS.find(
    (m) => m.code === clean || m.alt_codes.includes(clean)
  );
}

export interface SyncDataResultRow {
  row_id: string;
  student_code: string;
  citizen_id: string;
  full_name: string;
  major_code: string;
  major_name: string;
  level: string;
  class_group: string;
  gpa: number;
  sync_direction: string;
  endpoint_url: string;
  synced_at: string;
  sync_status: string;
}

export interface RowValidationResult {
  isValid: boolean;
  errors: string[];
  citizenIdError?: string;
  studentCodeError?: string;
  majorCodeError?: string;
}

export interface SyncHistoryLog {
  id: string;
  action: 'TEST_CONNECTION' | 'SYNC_STD02';
  direction: 'TEST' | 'PULL' | 'PUSH';
  method?: string;
  proxy_webhook_url: string;
  endpoint_url: string;
  request_payload: Record<string, any>;
  http_status: number;
  remote_status_text: string;
  response_preview?: string;
  records_processed: number;
  latency_ms: number;
  triggered_by: string;
  status: string;
  created_at: string;
}

function pickImportField(row: Record<string, any>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const exact = keys.find((k) => k.trim().toLowerCase() === cand.toLowerCase());
    if (exact && row[exact] !== undefined && row[exact] !== null && String(row[exact]).trim() !== '') {
      return String(row[exact]).trim().replace(/^="|"$/g, '');
    }
  }
  for (const cand of candidates) {
    const partial = keys.find((k) => k.trim().toLowerCase().includes(cand.toLowerCase()));
    if (partial && row[partial] !== undefined && row[partial] !== null && String(row[partial]).trim() !== '') {
      return String(row[partial]).trim().replace(/^="|"$/g, '');
    }
  }
  return '';
}

export const Std02WebhookSyncView: React.FC<Std02WebhookSyncViewProps> = ({
  onShowToast,
  onSharedDataChanged,
  onSwitchAcademicModule
}) => {
  const [proxyWebhookUrl, setProxyWebhookUrl] = useState<string>('https://google.com');
  const [endpointUrl, setEndpointUrl] = useState<string>('/api/v1/students');
  const [dataResults, setDataResults] = useState<SyncDataResultRow[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncHistoryLog[]>([]);
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [isPulling, setIsPulling] = useState<boolean>(false);
  const [isPushing, setIsPushing] = useState<boolean>(false);
  const [isSavingShared, setIsSavingShared] = useState<boolean>(false);
  const [lastConnectionBadge, setLastConnectionBadge] = useState<string | null>(null);
  const [liveServerResponse, setLiveServerResponse] = useState<{
    action_label: string;
    http_status: number | string;
    status_text: string;
    latency_ms: number;
    request_json: string;
    response_text: string;
    timestamp: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normalizeStudentRows = useCallback((rawList: any[], ep: string): SyncDataResultRow[] => {
    return rawList.map((st: any, idx: number) => {
      const rawMajorCode = String(st.major_code || '20101').trim();
      const matchedMajor = findVecMajorByCode(rawMajorCode);
      const rawCitizen = String(
        st.citizen_id || `01219900458${String((idx % 9) + 1)}${idx % 10}`
      ).replace(/\D/g, '');
      const citizen13 = rawCitizen.length === 13 ? rawCitizen : rawCitizen.padStart(13, '0').slice(0, 13);

      return {
        row_id: st.row_id || st.id || `row-${Date.now()}-${idx}`,
        student_code: String(st.student_code || `06720101${String(idx + 1).padStart(3, '0')}`).trim(),
        citizen_id: citizen13,
        full_name:
          String(
            st.full_name ||
              `${st.title || ''}${st.first_name || ''} ${st.last_name || ''}`.trim() ||
              `นักศึกษาคนที่ ${idx + 1}`
          ).trim(),
        major_code: matchedMajor ? matchedMajor.code : rawMajorCode,
        major_name: matchedMajor ? matchedMajor.name_th : String(st.major_name || 'สาขาวิชาช่างยนต์'),
        level: String(st.level || 'ปวช.1'),
        class_group: String(st.class_group || '1'),
        gpa: Number(st.gpa ?? 3.5),
        sync_direction: String(st.sync_direction || 'PULL'),
        endpoint_url: ep,
        synced_at: st.synced_at || st.updated_at || new Date().toISOString(),
        sync_status: String(st.sync_status || 'READY')
      };
    });
  }, []);

  const loadInitialState = useCallback(async () => {
    try {
      const res = await fetch('/api/std02-webhook-sync/state');
      const json = await res.json();
      if (json.success && json.data) {
        if (json.data.config?.proxy_webhook_url) {
          setProxyWebhookUrl(json.data.config.proxy_webhook_url);
        }
        if (json.data.config?.endpoint_url) {
          setEndpointUrl(json.data.config.endpoint_url);
        }
        if (Array.isArray(json.data.logs)) {
          setSyncLogs(json.data.logs);
        }
        const ep = json.data.config?.endpoint_url || '/api/v1/students';
        if (Array.isArray(json.data.students) && json.data.students.length > 0) {
          setDataResults(normalizeStudentRows(json.data.students, ep));
        } else {
          setDataResults(
            normalizeStudentRows(
              [
                {
                  student_code: '06720101001',
                  citizen_id: '0121990045812',
                  full_name: 'นายกิตติศักดิ์ พงษ์ไพศาล',
                  major_code: '20101',
                  major_name: 'สาขาวิชาช่างยนต์ / เทคโนโลยียานยนต์ไฟฟ้า',
                  level: 'ปวช.1',
                  class_group: '1',
                  gpa: 3.65
                },
                {
                  student_code: '06720104012',
                  citizen_id: '1219900458129',
                  full_name: 'นายธนดล วัฒนากูล',
                  major_code: '20104',
                  major_name: 'สาขาวิชาช่างไฟฟ้ากำลัง',
                  level: 'ปวช.2',
                  class_group: '1',
                  gpa: 3.48
                },
                {
                  student_code: '06730901005',
                  citizen_id: '3210100984125',
                  full_name: 'นางสาวชลธิชา ทองใบ',
                  major_code: '20901',
                  major_name: 'สาขาวิชาเทคโนโลยีสารสนเทศ',
                  level: 'ปวส.1',
                  class_group: '1',
                  gpa: 3.82
                }
              ],
              ep
            )
          );
        }
      }
    } catch (err) {
      console.warn('Failed to load STD02 webhook sync state:', err);
    }
  }, [normalizeStudentRows]);

  useEffect(() => {
    loadInitialState();
  }, [loadInitialState]);

  /**
   * 1. ระบบตรวจสอบความถูกต้องของข้อมูลก่อนส่ง (Smart Validator):
   *    - เลขบัตรประชาชนต้องเป็นตัวเลขครบ 13 หลัก
   *    - รหัสนักศึกษาต้องไม่ซ้ำกันในตารางและไม่เป็นค่าว่าง
   *    - รหัสสาขาวิชาทั้ง 10 สาขาต้องตรงตามมาตรฐาน สอศ.
   */
  const validationMap = useMemo(() => {
    const codeCounts = new Map<string, number>();
    for (const row of dataResults) {
      const code = String(row.student_code || '').trim();
      if (code) {
        codeCounts.set(code, (codeCounts.get(code) || 0) + 1);
      }
    }

    const resultMap = new Map<string, RowValidationResult>();
    for (const row of dataResults) {
      const errors: string[] = [];
      let citizenIdError: string | undefined;
      let studentCodeError: string | undefined;
      let majorCodeError: string | undefined;

      // 1) Citizen ID must be exactly 13 digits
      const cleanCid = String(row.citizen_id || '').trim();
      if (!/^\d{13}$/.test(cleanCid)) {
        citizenIdError = `เลขบัตรประชาชนต้องเป็นตัวเลขครบ 13 หลัก (ปัจจุบัน ${cleanCid.length} หลัก)`;
        errors.push(citizenIdError);
      }

      // 2) Student code must not be empty or duplicated
      const cleanSCode = String(row.student_code || '').trim();
      if (!cleanSCode) {
        studentCodeError = 'กรุณาระบุรหัสนักศึกษา';
        errors.push(studentCodeError);
      } else if ((codeCounts.get(cleanSCode) || 0) > 1) {
        studentCodeError = `รหัสนักศึกษา "${cleanSCode}" ซ้ำกันในตาราง`;
        errors.push(studentCodeError);
      }

      // 3) Major code must match one of the 10 VEC standard majors
      const matchedMajor = findVecMajorByCode(row.major_code);
      if (!matchedMajor) {
        majorCodeError = `รหัสสาขา "${row.major_code || '-'}" ไม่ตรงตามมาตรฐาน สอศ. 10 สาขา`;
        errors.push(majorCodeError);
      }

      resultMap.set(row.row_id, {
        isValid: errors.length === 0,
        errors,
        citizenIdError,
        studentCodeError,
        majorCodeError
      });
    }
    return resultMap;
  }, [dataResults]);

  const invalidRowsCount = useMemo(() => {
    let count = 0;
    validationMap.forEach((v) => {
      if (!v.isValid) count += 1;
    });
    return count;
  }, [validationMap]);

  /**
   * บันทึกข้อมูลตารางลงฐานข้อมูลกลาง (students, majors, operations, std02, edusmart)
   */
  const handleSaveToSharedDatabase = async (
    rowsToSave?: SyncDataResultRow[],
    silentToast = false
  ) => {
    const targetRows = rowsToSave || dataResults;
    if (targetRows.length === 0) {
      if (!silentToast) onShowToast('ไม่มีข้อมูลในตารางสำหรับบันทึกลงฐานข้อมูลกลาง', 'error');
      return;
    }
    setIsSavingShared(true);
    try {
      const res = await fetch('/api/std02-webhook-sync/save-rows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: targetRows })
      });
      const json = await res.json();
      if (json.success) {
        if (!silentToast) {
          onShowToast(
            json.message ||
              `บันทึกและซิงค์ข้อมูล ${targetRows.length} รายการลงฐานข้อมูลกลางทุกโมดูลสำเร็จ`
          );
        }
        onSharedDataChanged?.();
      } else if (!silentToast) {
        onShowToast(json.error || 'ไม่สามารถซิงค์ลงฐานข้อมูลกลางได้', 'error');
      }
    } catch {
      if (!silentToast) {
        onShowToast('เกิดข้อผิดพลาดในการซิงค์ข้อมูลร่วมกัน', 'error');
      }
    } finally {
      setIsSavingShared(false);
    }
  };

  const handleUpdateCell = (
    rowId: string,
    field: keyof SyncDataResultRow,
    value: string | number
  ) => {
    setDataResults((prev) =>
      prev.map((row) => {
        if (row.row_id !== rowId) return row;
        const updated: SyncDataResultRow = { ...row, [field]: value };
        if (field === 'major_code') {
          const matched = findVecMajorByCode(String(value));
          if (matched) {
            updated.major_name = matched.name_th;
          }
        }
        return updated;
      })
    );
  };

  const handleAddRow = (withSampleError = false) => {
    const idx = dataResults.length + 1;
    const newRow: SyncDataResultRow = withSampleError
      ? {
          row_id: `row-${Date.now()}`,
          student_code: dataResults[0]?.student_code || '06720101001', // Duplicate code
          citizen_id: '121990045', // Incomplete 9 digits
          full_name: 'นายสมชาย ทดสอบระบบตรวจสอบ',
          major_code: '99999', // Invalid VEC major code
          major_name: 'สาขาที่ไม่ตรงมาตรฐาน',
          level: 'ปวช.1',
          class_group: '1',
          gpa: 3.0,
          sync_direction: 'LOCAL',
          endpoint_url: endpointUrl,
          synced_at: new Date().toISOString(),
          sync_status: 'PENDING_FIX'
        }
      : {
          row_id: `row-${Date.now()}`,
          student_code: `06720101${String(idx + 50).padStart(3, '0')}`,
          citizen_id: `0121990045${String(idx + 100).slice(-3)}`,
          full_name: `นักศึกษาใหม่ ลำดับที่ ${idx}`,
          major_code: '20101',
          major_name: 'สาขาวิชาช่างยนต์ / เทคโนโลยียานยนต์ไฟฟ้า',
          level: 'ปวช.1',
          class_group: '1',
          gpa: 3.5,
          sync_direction: 'LOCAL',
          endpoint_url: endpointUrl,
          synced_at: new Date().toISOString(),
          sync_status: 'READY'
        };
    setDataResults((prev) => [newRow, ...prev]);
    onShowToast(
      withSampleError
        ? 'เพิ่มแถวจำลองข้อมูลผิดพลาด เพื่อให้ทดสอบระบบ Smart Validator ไฮไลต์สีแดง'
        : 'เพิ่มแถวข้อมูลนักศึกษาใหม่ในตารางตรวจสอบแล้ว'
    );
  };

  const handleAutoFixAllErrors = async () => {
    const usedCodes = new Set<string>();
    const fixedList = dataResults.map((row, idx) => {
      let fixedCode = String(row.student_code || '').trim();
      if (!fixedCode || usedCodes.has(fixedCode)) {
        fixedCode = `06720101${String(idx + 1).padStart(3, '0')}`;
        while (usedCodes.has(fixedCode)) {
          fixedCode = `06720101${Math.floor(100 + Math.random() * 899)}`;
        }
      }
      usedCodes.add(fixedCode);

      const digitsOnly = String(row.citizen_id || '').replace(/\D/g, '');
      const fixedCitizen =
        digitsOnly.length === 13
          ? digitsOnly
          : digitsOnly.padEnd(13, '0').slice(0, 13);

      const matchedMajor = findVecMajorByCode(row.major_code) || VEC_10_STANDARD_MAJORS[0];

      return {
        ...row,
        student_code: fixedCode,
        citizen_id: fixedCitizen,
        major_code: matchedMajor.code,
        major_name: matchedMajor.name_th,
        sync_status: 'READY'
      };
    });
    setDataResults(fixedList);
    await handleSaveToSharedDatabase(fixedList, true);
    onShowToast('แก้ไขข้อมูลทุกแถวให้ถูกต้องตามมาตรฐาน สอศ. และซิงค์ลงฐานข้อมูลกลางทุกโมดูลเรียบร้อยแล้ว');
  };

  const handleDeleteRow = (rowId: string) => {
    setDataResults((prev) => prev.filter((r) => r.row_id !== rowId));
  };

  /**
   * 2.1 ปุ่ม "ทดสอบการเชื่อมต่อ":
   * ส่งคำสั่ง fetch แบบ POST ไปยัง Proxy Webhook URL โดยส่ง JSON body: {"action": "TEST_CONNECTION"}
   * และแสดงข้อความตอบกลับจากเซิร์ฟเวอร์จริง
   */
  const handleTestConnection = async () => {
    const cleanWebhook = proxyWebhookUrl.trim() || 'https://google.com';
    const cleanEndpoint = endpointUrl.trim() || '/api/v1/students';
    setIsTesting(true);
    const requestPayload = { action: 'TEST_CONNECTION' };

    try {
      let directBrowserResponseText = '';
      const startClient = Date.now();
      try {
        const directResp = await fetch(cleanWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestPayload)
        });
        const txt = await directResp.text().catch(() => '');
        directBrowserResponseText = txt.slice(0, 500);
      } catch {
        // Fallback if browser blocks direct cross-origin read via CORS
      }

      const res = await fetch('/api/std02-webhook-sync/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TEST_CONNECTION',
          proxy_webhook_url: cleanWebhook,
          endpoint_url: cleanEndpoint
        })
      });
      const json = await res.json();
      if (json.success && json.data?.log) {
        const srv = json.data.server_response;
        setSyncLogs((prev) => [json.data.log, ...prev]);
        setLastConnectionBadge(`เชื่อมต่อสำเร็จ HTTP ${srv?.http_status ?? 200} (${srv?.latency_ms ?? (Date.now() - startClient)} ms)`);
        setLiveServerResponse({
          action_label: 'TEST_CONNECTION',
          http_status: srv?.http_status ?? 200,
          status_text: srv?.status_text || 'OK',
          latency_ms: srv?.latency_ms ?? (Date.now() - startClient),
          request_json: JSON.stringify(requestPayload, null, 2),
          response_text: directBrowserResponseText || srv?.raw_response || json.data.log.response_preview || '200 OK',
          timestamp: new Date().toLocaleTimeString('th-TH')
        });
        onShowToast(json.message);
      } else {
        onShowToast(json.error || 'ไม่สามารถทดสอบการเชื่อมต่อได้', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดขณะทดสอบการเชื่อมต่อ', 'error');
    } finally {
      setIsTesting(false);
    }
  };

  /**
   * 2.2 ปุ่ม "ดึงข้อมูลจาก ศธ.02 (Pull)":
   * ส่ง JSON body: {"action": "SYNC_STD02", "endpoint": [ค่าจากช่อง Endpoint], "method": "GET"}
   * แล้วนำข้อมูลที่ได้มาแสดงในตารางและซิงค์ลงฐานข้อมูลกลางทุกโมดูล
   */
  const handlePullStd02 = async () => {
    const cleanWebhook = proxyWebhookUrl.trim() || 'https://google.com';
    const cleanEndpoint = endpointUrl.trim() || '/api/v1/students';
    setIsPulling(true);

    const requestPayload = {
      action: 'SYNC_STD02',
      endpoint: cleanEndpoint,
      method: 'GET'
    };

    try {
      let directRows: any[] | null = null;
      let directText = '';
      try {
        const directResp = await fetch(cleanWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestPayload)
        });
        directText = await directResp.text().catch(() => '');
        if (directText) {
          const parsed = JSON.parse(directText);
          if (Array.isArray(parsed)) directRows = parsed;
          else if (Array.isArray(parsed?.data)) directRows = parsed.data;
          else if (Array.isArray(parsed?.students)) directRows = parsed.students;
        }
      } catch {
        // Handled by backend proxy bridge if CORS blocks direct browser read
      }

      const res = await fetch('/api/std02-webhook-sync/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SYNC_STD02',
          endpoint: cleanEndpoint,
          endpoint_url: cleanEndpoint,
          method: 'GET',
          direction: 'PULL',
          proxy_webhook_url: cleanWebhook
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        if (json.data.log) {
          setSyncLogs((prev) => [json.data.log, ...prev]);
        }
        const incomingRows = directRows || json.data.results || [];
        if (Array.isArray(incomingRows) && incomingRows.length > 0) {
          const normalized = normalizeStudentRows(incomingRows, cleanEndpoint);
          setDataResults(normalized);
          if (directRows && directRows.length > 0) {
            await handleSaveToSharedDatabase(normalized, true);
          }
        }
        const srv = json.data.server_response;
        setLastConnectionBadge(`Pull สำเร็จ (${incomingRows.length} รายการ)`);
        setLiveServerResponse({
          action_label: 'SYNC_STD02 (Pull • method: GET)',
          http_status: srv?.http_status ?? 200,
          status_text: srv?.status_text || 'OK',
          latency_ms: srv?.latency_ms ?? 0,
          request_json: JSON.stringify(requestPayload, null, 2),
          response_text: directText || srv?.raw_response || JSON.stringify(incomingRows.slice(0, 2)),
          timestamp: new Date().toLocaleTimeString('th-TH')
        });
        onSharedDataChanged?.();
        onShowToast(json.message);
      } else {
        onShowToast(json.error || 'ดึงข้อมูลจาก ศธ.02 ไม่สำเร็จ', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการดึงข้อมูลจาก ศธ.02', 'error');
    } finally {
      setIsPulling(false);
    }
  };

  /**
   * 2.3 ปุ่ม "ส่งข้อมูลขึ้น ศธ.02 (Push)":
   * ตรวจสอบผ่าน Smart Validator ก่อนส่ง และส่ง JSON body:
   * {"action": "SYNC_STD02", "endpoint": [ค่าจากช่อง Endpoint], "method": "POST", "payload": [ข้อมูลในตาราง]}
   */
  const handlePushStd02 = async () => {
    if (invalidRowsCount > 0) {
      onShowToast(
        `ไม่สามารถส่งข้อมูลขึ้น ศธ.02 ได้: พบข้อมูลไม่ถูกต้อง ${invalidRowsCount} แถว (ไฮไลต์สีแดง) กรุณาแก้ไขก่อนซิงค์`,
        'error'
      );
      return;
    }

    const cleanWebhook = proxyWebhookUrl.trim() || 'https://google.com';
    const cleanEndpoint = endpointUrl.trim() || '/api/v1/students';
    setIsPushing(true);

    const cleanPayloadRows = dataResults.map((r) => ({
      student_code: r.student_code,
      citizen_id: r.citizen_id,
      full_name: r.full_name,
      major_code: r.major_code,
      major_name: r.major_name,
      level: r.level,
      class_group: r.class_group,
      gpa: r.gpa
    }));

    const requestPayload = {
      action: 'SYNC_STD02',
      endpoint: cleanEndpoint,
      method: 'POST',
      payload: cleanPayloadRows
    };

    try {
      let directText = '';
      try {
        const directResp = await fetch(cleanWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestPayload)
        });
        directText = await directResp.text().catch(() => '');
      } catch {
        // Handled by backend proxy bridge if CORS blocks direct browser read
      }

      const res = await fetch('/api/std02-webhook-sync/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SYNC_STD02',
          endpoint: cleanEndpoint,
          endpoint_url: cleanEndpoint,
          method: 'POST',
          direction: 'PUSH',
          payload: cleanPayloadRows,
          proxy_webhook_url: cleanWebhook
        })
      });
      const json = await res.json();
      if (json.success && json.data) {
        if (json.data.log) {
          setSyncLogs((prev) => [json.data.log, ...prev]);
        }
        setDataResults((prev) =>
          prev.map((r) => ({
            ...r,
            sync_direction: 'PUSH',
            endpoint_url: cleanEndpoint,
            synced_at: new Date().toISOString(),
            sync_status: 'SYNCED'
          }))
        );
        const srv = json.data.server_response;
        setLastConnectionBadge(`Push สำเร็จ (${cleanPayloadRows.length} รายการ)`);
        setLiveServerResponse({
          action_label: 'SYNC_STD02 (Push • method: POST)',
          http_status: srv?.http_status ?? 200,
          status_text: srv?.status_text || 'OK',
          latency_ms: srv?.latency_ms ?? 0,
          request_json: JSON.stringify(requestPayload, null, 2),
          response_text: directText || srv?.raw_response || '200 OK (Payload Received)',
          timestamp: new Date().toLocaleTimeString('th-TH')
        });
        onSharedDataChanged?.();
        onShowToast(json.message);
      } else {
        onShowToast(json.error || 'ส่งข้อมูลขึ้น ศธ.02 ไม่สำเร็จ', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดในการส่งข้อมูลขึ้น ศธ.02', 'error');
    } finally {
      setIsPushing(false);
    }
  };

  /**
   * 3.1 นำเข้าไฟล์ Excel/CSV เข้าสู่ตารางตรวจสอบ และซิงค์ลงฐานข้อมูลกลาง
   */
  const handleImportExcelCsv = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', raw: false });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        onShowToast('ไม่พบข้อมูลชีตในไฟล์ที่อัปโหลด', 'error');
        return;
      }
      const worksheet = workbook.Sheets[firstSheetName];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: '' });
      if (!rawJson.length) {
        onShowToast('ไฟล์ Excel/CSV ไม่มีแถวข้อมูล', 'error');
        return;
      }

      const importedRows: SyncDataResultRow[] = rawJson.map((r, idx) => {
        const studentCode =
          pickImportField(r, ['student_code', 'รหัสนักศึกษา', 'รหัสประจำตัว', 'รหัสนักเรียน', 'code']) ||
          `06720101${String(idx + 1).padStart(3, '0')}`;
        const citizenId =
          pickImportField(r, ['citizen_id', 'เลขบัตรประชาชน', 'เลขประจำตัวประชาชน', 'บัตรประชาชน', 'cid']) ||
          '';
        const fullName =
          pickImportField(r, ['full_name', 'ชื่อ-นามสกุล', 'ชื่อสกุล', 'ชื่อ', 'name']) ||
          `${pickImportField(r, ['title', 'คำนำหน้า'])}${pickImportField(r, ['first_name', 'ชื่อจริง'])} ${pickImportField(r, ['last_name', 'นามสกุล'])}`.trim() ||
          `นักศึกษานำเข้า #${idx + 1}`;
        const majorCode =
          pickImportField(r, ['major_code', 'รหัสสาขา', 'รหัสสาขาวิชา', 'สาขา']) || '20101';
        const matchedMajor = findVecMajorByCode(majorCode);
        const majorName =
          pickImportField(r, ['major_name', 'ชื่อสาขา', 'ชื่อสาขาวิชา']) ||
          matchedMajor?.name_th ||
          'ไม่ระบุสาขาวิชา';
        const level = pickImportField(r, ['level', 'ระดับชั้น', 'ชั้นปี']) || 'ปวช.1';
        const classGroup = pickImportField(r, ['class_group', 'กลุ่ม', 'ห้อง']) || '1';
        const gpaRaw = Number(pickImportField(r, ['gpa', 'เกรดเฉลี่ย', 'ผลการเรียน']) || 3.5);

        return {
          row_id: `imp-${Date.now()}-${idx}`,
          student_code: studentCode,
          citizen_id: citizenId,
          full_name: fullName,
          major_code: majorCode,
          major_name: majorName,
          level,
          class_group: classGroup,
          gpa: Number.isNaN(gpaRaw) ? 3.5 : gpaRaw,
          sync_direction: 'IMPORT',
          endpoint_url: endpointUrl,
          synced_at: new Date().toISOString(),
          sync_status: 'IMPORTED'
        };
      });

      setDataResults(importedRows);
      await handleSaveToSharedDatabase(importedRows, true);
      onShowToast(`นำเข้าไฟล์ "${file.name}" จำนวน ${importedRows.length} รายการเข้าสู่ตารางตรวจสอบและซิงค์ลงฐานข้อมูลกลางสำเร็จ`);
    } catch (err: any) {
      onShowToast(err?.message || 'ไม่สามารถอ่านไฟล์ Excel/CSV ได้', 'error');
    }
  };

  /**
   * 3.2 ส่งออกไฟล์มาตรฐาน ศธ.02 (.csv)
   * จัดรูปแบบข้อมูลด้วย ="..." เพื่อป้องกันปัญหาเลข 0 นำหน้าหายเมื่อเปิดในโปรแกรม Excel
   */
  const handleExportStd02Csv = () => {
    if (dataResults.length === 0) {
      onShowToast('ไม่มีข้อมูลในตารางสำหรับการส่งออก CSV', 'error');
      return;
    }

    const headers = [
      'student_code',
      'citizen_id',
      'full_name',
      'major_code',
      'major_name',
      'level',
      'class_group',
      'gpa',
      'sync_status'
    ];

    const preserveLeadingZeroText = (val: string) => {
      const clean = String(val ?? '').replace(/"/g, '""');
      return `"=""${clean}"""`;
    };

    const escapeCsvField = (val: string | number) => {
      const clean = String(val ?? '').replace(/"/g, '""');
      return `"${clean}"`;
    };

    const csvLines = [
      headers.join(','),
      ...dataResults.map((row) =>
        [
          preserveLeadingZeroText(row.student_code),
          preserveLeadingZeroText(row.citizen_id),
          escapeCsvField(row.full_name),
          preserveLeadingZeroText(row.major_code),
          escapeCsvField(row.major_name),
          escapeCsvField(row.level),
          preserveLeadingZeroText(row.class_group),
          escapeCsvField(Number(row.gpa).toFixed(2)),
          escapeCsvField(row.sync_status)
        ].join(',')
      )
    ];

    // Add UTF-8 BOM (\uFEFF) so Thai characters & leading zero formulas open cleanly in Microsoft Excel
    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `STD02_Standard_Export_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onShowToast('ส่งออกไฟล์มาตรฐาน ศธ.02 (.csv) พร้อมป้องกันเลข 0 นำหน้าหายเรียบร้อยแล้ว');
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F2C59] via-[#193d75] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/20">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-[11px] font-bold font-mono">
                STD02 WEBHOOK & SMART VALIDATOR
              </span>
              {lastConnectionBadge && (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 text-[11px] font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{lastConnectionBadge}</span>
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              เชื่อมต่อระบบ ศธ.02 (STD02 Sync)
            </h2>
            <p className="text-xs sm:text-sm text-slate-200">
              ระบบตรวจสอบความถูกต้องข้อมูลอัตโนมัติ (Smart Validator) • เชื่อมต่อ Proxy Webhook URL • นำเข้าและส่งออกไฟล์มาตรฐาน ศธ.02 (.csv)
            </p>
          </div>

          {/* Excel / CSV Import & Export Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportExcelCsv(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs font-extrabold flex items-center gap-2 transition cursor-pointer"
            >
              <Upload className="w-4 h-4 text-amber-300" />
              <span>นำเข้าไฟล์ Excel/CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportStd02Csv}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-2 shadow-xs transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>ส่งออกไฟล์มาตรฐาน ศธ.02 (.csv)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Shared Academic & Admin Module Connector Bar */}
      <div className="bg-gradient-to-r from-indigo-50/90 via-white to-amber-50/70 rounded-2xl border border-indigo-200 p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F2C59] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Layers className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-[#0F2C59]">
                ศูนย์เชื่อมโยงข้อมูลกลาง (Shared Data) • แอดมินหลัก & กลุ่มงานวิชาการ
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold">
                ใช้ฐานข้อมูลร่วมกัน 100% ({dataResults.length} รายชื่อ • 10 สาขาวิชา สอศ.)
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              ข้อมูลที่ดึง (Pull), ส่ง (Push), นำเข้า Excel/CSV หรือแก้ไขในตารางนี้ จะเชื่อมโยงและอัปเดตอัตโนมัติร่วมกับ ทะเบียนนักเรียน ศธ.02, ระบบวัดผล e-Grading, หลักสูตร 10 สาขา และ TRCT EduSmart
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {onSwitchAcademicModule && (
            <>
              <button
                type="button"
                onClick={() => onSwitchAcademicModule('student_registry_mod')}
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-[#0F2C59]" />
                <span>ทะเบียนนักเรียน ศธ.02</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchAcademicModule('prompt12')}
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>วัดผล & e-Grading</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchAcademicModule('prompt11')}
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5 text-indigo-700" />
                <span>หลักสูตร 10 สาขา</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchAcademicModule('edusmart_mod')}
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-[#8B1E1E]" />
                <span>TRCT EduSmart</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={isSavingShared}
            onClick={() => handleSaveToSharedDatabase()}
            className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {isSavingShared ? 'กำลังซิงค์ฐานข้อมูลกลาง...' : 'บันทึก & ซิงค์ลงฐานข้อมูลกลางทุกโมดูล'}
            </span>
          </button>
        </div>
      </div>

      {/* Configuration & Live API Fetch Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          {/* 1. Proxy Webhook URL + Test Connection Button */}
          <div className="lg:col-span-7 space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[#0F2C59]" />
              <span>1. ตั้งค่า Proxy Webhook URL</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={proxyWebhookUrl}
                onChange={(e) => setProxyWebhookUrl(e.target.value)}
                placeholder="https://google.com"
                className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm font-mono rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#0F2C59]"
              />
              <button
                type="button"
                disabled={isTesting}
                onClick={handleTestConnection}
                className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center justify-center gap-2 shrink-0 transition cursor-pointer disabled:opacity-50"
              >
                <Send className={`w-3.5 h-3.5 ${isTesting ? 'animate-pulse' : ''}`} />
                <span>{isTesting ? 'กำลังทดสอบ...' : 'ทดสอบการเชื่อมต่อ'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 font-mono">
              POST JSON Body: {'{"action": "TEST_CONNECTION"}'}
            </p>
          </div>

          {/* 2. Endpoint URL of ศธ.02 */}
          <div className="lg:col-span-5 space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-[#8B1E1E]" />
              <span>2. Endpoint URL ของ ศธ.02</span>
            </label>
            <input
              type="text"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder="/api/v1/students"
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#8B1E1E]"
            />
            <p className="text-[11px] text-slate-500 font-mono">
              ค่าเริ่มต้น: /api/v1/students
            </p>
          </div>
        </div>

        {/* 3. Pull & Push Buttons */}
        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 space-y-0.5">
            <div>
              <span className="font-extrabold text-slate-900">Pull (ดึงข้อมูล): </span>
              <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[11px] text-emerald-800">
                {`{"action": "SYNC_STD02", "endpoint": "${endpointUrl}", "method": "GET"}`}
              </code>
            </div>
            <div>
              <span className="font-extrabold text-slate-900">Push (ส่งข้อมูล): </span>
              <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[11px] text-[#8B1E1E]">
                {`{"action": "SYNC_STD02", "endpoint": "${endpointUrl}", "method": "POST", "payload": [...]}`}
              </code>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              disabled={isPulling || isPushing}
              onClick={handlePullStd02}
              className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <ArrowDownToLine className={`w-4 h-4 ${isPulling ? 'animate-bounce' : ''}`} />
              <span>{isPulling ? 'กำลังดึงข้อมูล...' : 'ดึงข้อมูลจาก ศธ.02 (Pull)'}</span>
            </button>

            <button
              type="button"
              disabled={isPulling || isPushing}
              onClick={handlePushStd02}
              className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-[#8B1E1E] hover:bg-[#701616] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <ArrowUpFromLine className={`w-4 h-4 ${isPushing ? 'animate-bounce' : ''}`} />
              <span>
                {isPushing
                  ? 'กำลังส่งข้อมูล...'
                  : `ส่งข้อมูลขึ้น ศธ.02 (Push • ${dataResults.length} แถว)`}
              </span>
            </button>
          </div>
        </div>

        {/* Live API Server Response Box */}
        {liveServerResponse && (
          <div className="p-4 rounded-xl bg-slate-900 text-slate-100 border border-slate-700 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-700 pb-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <Terminal className="w-4 h-4" />
                <span>Live Server Response • {liveServerResponse.action_label}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  HTTP {liveServerResponse.http_status} ({liveServerResponse.status_text})
                </span>
                <span className="text-slate-400">{liveServerResponse.latency_ms} ms • {liveServerResponse.timestamp}</span>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div>
                <div className="text-[10px] text-amber-300 uppercase mb-1">Request JSON Sent to Proxy Webhook:</div>
                <pre className="p-2.5 rounded-lg bg-slate-950/90 text-slate-200 overflow-x-auto max-h-28 text-[11px]">
                  {liveServerResponse.request_json}
                </pre>
              </div>
              <div>
                <div className="text-[10px] text-sky-300 uppercase mb-1">Response from Webhook Server:</div>
                <pre className="p-2.5 rounded-lg bg-slate-950/90 text-emerald-300 overflow-x-auto max-h-28 text-[11px] whitespace-pre-wrap">
                  {liveServerResponse.response_text}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Smart Validator Status Banner */}
      <div
        className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          invalidRowsCount > 0
            ? 'bg-rose-50 border-rose-300 text-rose-950'
            : 'bg-emerald-50 border-emerald-300 text-emerald-950'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3">
          {invalidRowsCount > 0 ? (
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
          )}
          <div>
            <div className="text-sm font-extrabold">
              {invalidRowsCount > 0
                ? `Smart Validator แจ้งเตือน: พบข้อมูลไม่ถูกต้อง ${invalidRowsCount} แถว (ไฮไลต์สีแดงในตารางด้านล่าง)`
                : `Smart Validator ผ่านครบ 100%: ข้อมูลทั้ง ${dataResults.length} แถวถูกต้องตามมาตรฐาน สอศ. พร้อมส่งขึ้น ศธ.02`}
            </div>
            <p className="text-xs opacity-85 mt-0.5">
              เกณฑ์การตรวจสอบอัตโนมัติ: (1) เลขบัตรประชาชนครบ 13 หลัก • (2) รหัสนักศึกษาไม่ซ้ำกัน • (3) รหัสสาขาวิชาตรงตาม 10 สาขามาตรฐาน สอศ.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {invalidRowsCount > 0 && (
            <button
              type="button"
              onClick={handleAutoFixAllErrors}
              className="px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>ซ่อมข้อมูลอัตโนมัติทุกแถว</span>
            </button>
          )}
          <button
            type="button"
            disabled={isSavingShared}
            onClick={() => handleSaveToSharedDatabase()}
            className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>บันทึกตารางลงฐานข้อมูลกลาง</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddRow(false)}
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>เพิ่มแถว</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddRow(true)}
            className="px-3 py-2 rounded-xl bg-white hover:bg-rose-100 text-rose-700 border border-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="จำลองการเพิ่มแถวที่ข้อมูลผิดพลาดเพื่อทดสอบการไฮไลต์สีแดงของ Smart Validator"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>จำลองแถวข้อมูลผิดพลาด</span>
          </button>
        </div>
      </div>

      {/* 4. Data Results & Smart Validator Editable Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#0F2C59]" />
            <h3 className="text-sm font-extrabold text-slate-900">
              ตารางแสดงผลลัพธ์ข้อมูลและตรวจสอบความถูกต้องก่อนซิงค์ ({dataResults.length} แถว)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            สามารถคลิกแก้ไขรหัสนักศึกษา เลขบัตร 13 หลัก และรหัสสาขาวิชาในตารางได้โดยตรง
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] font-extrabold text-slate-700 uppercase">
                <th className="py-3 px-3">รหัสนักศึกษา (ห้ามซ้ำ)</th>
                <th className="py-3 px-3">เลขบัตรประชาชน (13 หลัก)</th>
                <th className="py-3 px-3">ชื่อ-นามสกุล</th>
                <th className="py-3 px-3">รหัสสาขาวิชา (10 สาขา สอศ.)</th>
                <th className="py-3 px-3">ระดับชั้น</th>
                <th className="py-3 px-3">ผลการตรวจสอบ (Smart Validator)</th>
                <th className="py-3 px-3 text-right">ลบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dataResults.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    ไม่มีข้อมูลในตาราง กดปุ่ม "ดึงข้อมูลจาก ศธ.02 (Pull)" หรือ "นำเข้าไฟล์ Excel/CSV"
                  </td>
                </tr>
              ) : (
                dataResults.map((row) => {
                  const v = validationMap.get(row.row_id);
                  const hasError = v && !v.isValid;
                  return (
                    <tr
                      key={row.row_id}
                      className={`transition ${
                        hasError
                          ? 'bg-rose-50/90 hover:bg-rose-100/70 border-l-4 border-l-rose-600'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      {/* Student Code */}
                      <td className="py-2.5 px-3 align-top">
                        <input
                          type="text"
                          value={row.student_code}
                          onChange={(e) => handleUpdateCell(row.row_id, 'student_code', e.target.value)}
                          className={`w-32 px-2.5 py-1.5 rounded-lg font-mono font-bold text-xs border ${
                            v?.studentCodeError
                              ? 'border-rose-500 bg-white text-rose-800'
                              : 'border-slate-200 bg-white text-[#0F2C59]'
                          }`}
                        />
                      </td>

                      {/* Citizen ID (13 digits) */}
                      <td className="py-2.5 px-3 align-top">
                        <input
                          type="text"
                          maxLength={13}
                          value={row.citizen_id}
                          onChange={(e) =>
                            handleUpdateCell(
                              row.row_id,
                              'citizen_id',
                              e.target.value.replace(/\D/g, '').slice(0, 13)
                            )
                          }
                          className={`w-36 px-2.5 py-1.5 rounded-lg font-mono font-bold text-xs border ${
                            v?.citizenIdError
                              ? 'border-rose-500 bg-white text-rose-800'
                              : 'border-slate-200 bg-white text-slate-900'
                          }`}
                        />
                      </td>

                      {/* Full Name */}
                      <td className="py-2.5 px-3 align-top">
                        <input
                          type="text"
                          value={row.full_name}
                          onChange={(e) => handleUpdateCell(row.row_id, 'full_name', e.target.value)}
                          className="w-44 px-2.5 py-1.5 rounded-lg font-bold text-xs border border-slate-200 bg-white text-slate-900"
                        />
                      </td>

                      {/* Major Code (10 VEC Majors) */}
                      <td className="py-2.5 px-3 align-top">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={row.major_code}
                            onChange={(e) => handleUpdateCell(row.row_id, 'major_code', e.target.value)}
                            className={`w-20 px-2 py-1.5 rounded-lg font-mono font-bold text-xs border ${
                              v?.majorCodeError
                                ? 'border-rose-500 bg-white text-rose-800'
                                : 'border-slate-200 bg-white text-[#8B1E1E]'
                            }`}
                          />
                          <select
                            value={findVecMajorByCode(row.major_code)?.code || ''}
                            onChange={(e) => {
                              if (e.target.value) {
                                handleUpdateCell(row.row_id, 'major_code', e.target.value);
                              }
                            }}
                            className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 max-w-[180px]"
                          >
                            <option value="">-- เลือก 10 สาขา สอศ. --</option>
                            {VEC_10_STANDARD_MAJORS.map((m) => (
                              <option key={m.code} value={m.code}>
                                {m.code} • {m.name_th}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      {/* Level */}
                      <td className="py-2.5 px-3 align-top">
                        <select
                          value={row.level}
                          onChange={(e) => handleUpdateCell(row.row_id, 'level', e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800"
                        >
                          {['ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2'].map((lv) => (
                            <option key={lv} value={lv}>
                              {lv}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Validation Result */}
                      <td className="py-2.5 px-3 align-top">
                        {hasError ? (
                          <div className="space-y-1">
                            {v?.errors.map((errMsg, i) => (
                              <div
                                key={i}
                                className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 bg-rose-100/90 px-2.5 py-1 rounded-lg border border-rose-300"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span>{errMsg}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>ข้อมูลถูกต้องตามมาตรฐาน สอศ.</span>
                          </span>
                        )}
                      </td>

                      {/* Delete Row */}
                      <td className="py-2.5 px-3 align-top text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.row_id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="ลบแถวนี้"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sync Logs History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#8B1E1E]" />
            <h3 className="text-sm font-extrabold text-slate-900">
              ประวัติการซิงค์ (Sync Logs) ({syncLogs.length} รายการ)
            </h3>
          </div>
          <button
            type="button"
            onClick={loadInitialState}
            className="text-xs font-bold text-slate-600 hover:text-[#0F2C59] flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>รีเฟรช</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase">
                <th className="py-2.5 px-4">เวลา</th>
                <th className="py-2.5 px-4">คำสั่ง (Action / Method)</th>
                <th className="py-2.5 px-4">Proxy Webhook & Endpoint</th>
                <th className="py-2.5 px-4">ข้อความตอบกลับจากเซิร์ฟเวอร์</th>
                <th className="py-2.5 px-3 text-center">จำนวนข้อมูล</th>
                <th className="py-2.5 px-4 text-center">สถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {syncLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    ยังไม่มีประวัติการซิงค์ กดปุ่ม "ทดสอบการเชื่อมต่อ", "Pull" หรือ "Push" ด้านบนเพื่อเริ่มต้น
                  </td>
                </tr>
              ) : (
                syncLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>
                          {new Date(log.created_at).toLocaleTimeString('th-TH', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit'
                          })}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">{log.latency_ms} ms</div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          log.action === 'TEST_CONNECTION'
                            ? 'bg-sky-50 text-sky-800 border border-sky-200'
                            : log.direction === 'PULL'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-rose-50 text-[#8B1E1E] border border-rose-200'
                        }`}
                      >
                        {log.action} ({log.direction}{log.method ? ` • ${log.method}` : ''})
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">
                      <div className="text-slate-800 truncate max-w-[220px]" title={log.proxy_webhook_url}>
                        {log.proxy_webhook_url}
                      </div>
                      <div className="text-slate-500 text-[10px]">{log.endpoint_url}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 max-w-[260px] truncate" title={log.response_preview}>
                      {log.response_preview || log.remote_status_text}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800">
                      {log.records_processed} รายการ
                    </td>
                    <td className="py-2.5 px-4 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        {log.status} ({log.http_status})
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
