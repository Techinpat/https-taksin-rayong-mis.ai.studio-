import { inspectSupervisionSchema } from '../db/smartSupervisionRepository.ts';
import { checkSupervisionDriveFolderAccess } from './supervisionDriveService.ts';
import type { SupervisionReadiness, SupervisionReadinessCheck } from '../types/smartSupervision.ts';

export async function getSupervisionReadiness(): Promise<SupervisionReadiness> {
  const [schema, drive] = await Promise.all([
    inspectSupervisionSchema(),
    checkSupervisionDriveFolderAccess()
  ]);
  const checks: SupervisionReadinessCheck[] = [
    schema.status === 'ready'
      ? {
          id: 'database',
          label: 'ฐานข้อมูลและ schema',
          status: 'ready',
          message: 'ตาราง ระบบข้อจำกัดการจอง และ extension ที่จำเป็นพร้อมใช้งาน',
          action: ''
        }
      : schema.status === 'missing'
        ? {
            id: 'database',
            label: 'ฐานข้อมูลและ schema',
            status: 'missing',
            message: 'ยังขาดตารางหรือข้อกำหนดของ Smart Supervision',
            action: 'ให้ผู้ดูแลฐานข้อมูลรัน supabase/migrations/20261230_smart_supervision.sql ผ่านขั้นตอน migration ของ deployment; การตรวจนี้ไม่รัน DDL',
            missingItems: schema.missingItems
          }
        : {
            id: 'database',
            label: 'ฐานข้อมูลและ schema',
            status: 'error',
            message: 'ยังเชื่อมต่อฐานข้อมูลเพื่อตรวจ schema ไม่ได้',
            action: 'ตรวจการเชื่อมต่อฐานข้อมูลของ backend และลองตรวจสอบอีกครั้ง'
          },
    !drive.configured
      ? {
          id: 'drive',
          label: 'Google Shared Drive',
          status: 'missing',
          message: 'ยังไม่ได้ตั้งค่า service account หรือ Shared Drive folder',
          action: 'กำหนด GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY และ GOOGLE_DRIVE_SUPERVISION_FOLDER_ID ใน secret manager; ให้ service account เป็น Contributor ของ Shared Drive'
        }
      : drive.accessible
        ? {
            id: 'drive',
            label: 'Google Shared Drive',
            status: 'ready',
            message: 'service account อ่าน metadata ของ Shared Drive folder ได้',
            action: ''
          }
        : {
            id: 'drive',
            label: 'Google Shared Drive',
            status: 'error',
            message: 'ตั้งค่า Drive แล้ว แต่ยังอ่าน Shared Drive folder ไม่ได้',
            action: 'ตรวจว่าเปิดใช้ Google Drive API, folder ID ถูกต้อง, folder อยู่ใน Shared Drive และแชร์ให้ service account แล้ว'
          },
    {
      id: 'api',
      label: 'API / backend',
      status: 'ready',
      message: 'backend ตอบกลับ readiness request ที่ยืนยันตัวตนแล้ว',
      action: ''
    }
  ];
  return {
    ready: checks.every((check) => check.status === 'ready'),
    checked_at: new Date().toISOString(),
    checks
  };
}

export function getUnavailableSupervisionReadiness(): SupervisionReadiness {
  return {
    ready: false,
    checked_at: new Date().toISOString(),
    checks: [
      {
        id: 'database',
        label: 'ฐานข้อมูลและ schema',
        status: 'error',
        message: 'ตรวจไม่ได้เพราะยังติดต่อ API/backend ไม่สำเร็จ',
        action: 'ตรวจการ deploy backend และการเชื่อมต่อฐานข้อมูล'
      },
      {
        id: 'drive',
        label: 'Google Shared Drive',
        status: 'error',
        message: 'ตรวจไม่ได้เพราะยังติดต่อ API/backend ไม่สำเร็จ',
        action: 'ตรวจการ deploy backend ก่อน แล้วลองตรวจ Drive ใหม่'
      },
      {
        id: 'api',
        label: 'API / backend',
        status: 'missing',
        message: 'ไม่พบ Smart Supervision API ที่ same-origin endpoint',
        action: 'Vercel ปัจจุบัน rewrite /api/* ไป index.html; deploy Express API และตั้ง same-origin proxy/rewrite ไปยัง backend แทน ไม่ควรถือ static rewrite เป็น API'
      }
    ]
  };
}

export function getFailedProbeReadiness(): SupervisionReadiness {
  const unavailable = getUnavailableSupervisionReadiness();
  return {
    ...unavailable,
    checks: unavailable.checks.map((check) =>
      check.id === 'api'
        ? {
            ...check,
            status: 'ready',
            message: 'backend ตอบกลับ แต่การตรวจ readiness บางรายการทำงานไม่สำเร็จ',
            action: ''
          }
        : {
            ...check,
            message: 'ตรวจรายการนี้ไม่สำเร็จ',
            action: 'ลองตรวจสอบอีกครั้ง; หากยังผิดพลาด ให้ผู้ดูแลระบบตรวจ log ฝั่ง backend'
          }
    )
  };
}
