/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Direct Web Avatar Upload Utility (Auto-Resize & Supabase Storage `college-assets/avatars/`)
 */

import { User } from '../types/schema.ts';

export const AVATAR_FILE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

/**
 * Checks whether the current user is anHR / Admin role who can upload and change
 * profile photos for ANY staff member across the college:
 * - แอดมินหลัก (SUPER_ADMIN)
 * - รองผู้อำนวยการ (DEPUTY_ADMIN)
 * - แอดมินรอง / หัวหน้ากลุ่มงาน (DEPARTMENT_ADMIN)
 * - เจ้าหน้าที่งานบุคลากร (สังกัดกลุ่มงานบริหารทรัพยากร dept-resource หรือตำแหน่งมีคำว่า "บุคลากร" / "ทรัพยากร")
 */
export function canUserUploadAvatarForAnyone(
  user?: (Pick<User, 'id' | 'role_code' | 'department_id' | 'position_title' | 'username'> & {
    role?: { tier_level?: number };
  }) | null
): boolean {
  if (!user) return false;
  if (
    user.role_code === 'SUPER_ADMIN' ||
    user.role_code === 'DEPUTY_ADMIN' ||
    user.role_code === 'DEPARTMENT_ADMIN' ||
    (user.role?.tier_level ?? 4) <= 3
  ) {
    return true;
  }
  const pos = (user.position_title || '').toLowerCase();
  const uname = (user.username || '').toLowerCase();
  if (
    user.department_id === 'dept-resource' ||
    pos.includes('บุคลากร') ||
    pos.includes('ทรัพยากร') ||
    pos.includes('hr') ||
    uname.includes('hr')
  ) {
    return true;
  }
  return false;
}

/**
 * Checks if `currentUser` can upload/change the profile photo of `targetUser`:
 * - Super Admin, Deputy Admin, Department Admin, and HR Staff can upload for anyone.
 * - General staff can upload/change their own photo only.
 */
export function canUserUploadAvatarForUser(
  currentUser?: (Pick<User, 'id' | 'role_code' | 'department_id' | 'position_title' | 'username'> & {
    role?: { tier_level?: number };
  }) | null,
  targetUserId?: string | null
): boolean {
  if (!currentUser) return false;
  if (canUserUploadAvatarForAnyone(currentUser)) return true;
  if (targetUserId && currentUser.id === targetUserId) return true;
  return false;
}

/**
 * Validates and auto-resizes/center-crops an image file (.jpg, .png, .webp) on the client
 * before sending it to POST /api/upload/avatar.
 */
export async function resizeAndPrepareAvatarFile(
  file: File,
  targetWidth = 360,
  targetHeight = 440
): Promise<{
  base64Data: string;
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileName: string;
}> {
  const lowerName = (file.name || '').toLowerCase();
  const isValidExt =
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.webp');
  const isValidMime =
    file.type === 'image/jpeg' ||
    file.type === 'image/jpg' ||
    file.type === 'image/png' ||
    file.type === 'image/webp';

  if (!isValidExt && !isValidMime) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพนามสกุล .jpg, .png หรือ .webp เท่านั้น');
  }

  const outputMime: 'image/jpeg' | 'image/png' | 'image/webp' =
    file.type === 'image/png' || lowerName.endsWith('.png')
      ? 'image/png'
      : file.type === 'image/webp' || lowerName.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';

  const ext = outputMime === 'image/png' ? 'png' : outputMime === 'image/webp' ? 'webp' : 'jpg';
  const safeBaseName =
    lowerName
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[^a-z0-9_-]/gi, '_')
      .slice(0, 32) || 'avatar';

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถประมวลผลย่อขนาดรูปภาพอัตโนมัติได้'));
          return;
        }

        const srcRatio = img.width / img.height;
        const dstRatio = targetWidth / targetHeight;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcRatio > dstRatio) {
          sw = img.height * dstRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / dstRatio;
          sy = (img.height - sh) / 2;
        }

        if (outputMime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
        } else {
          ctx.clearRect(0, 0, targetWidth, targetHeight);
        }

        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);

        const quality = outputMime === 'image/png' ? undefined : 0.88;
        const dataUrl = canvas.toDataURL(outputMime, quality);
        const commaIdx = dataUrl.indexOf(',');
        const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

        resolve({
          base64Data,
          dataUrl,
          mimeType: outputMime,
          fileName: `${safeBaseName}.${ext}`
        });
      };
      img.onerror = () => reject(new Error('ไม่สามารถอ่านข้อมูลรูปภาพได้ กรุณาเลือกไฟล์ .jpg, .png หรือ .webp ใหม่'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('เกิดข้อผิดพลาดในการอ่านไฟล์รูปภาพ'));
    reader.readAsDataURL(file);
  });
}

export interface UploadAvatarOptions {
  targetUserId?: string;
  targetNodeId?: string;
  targetStaffId?: string;
  leaderName?: string;
  nodePayload?: Record<string, unknown>;
  width?: number;
  height?: number;
}

export interface UploadAvatarResponse {
  success: boolean;
  publicUrl: string;
  storageProvider: 'SUPABASE_STORAGE' | 'LOCAL_STORAGE';
  bucket: string;
  objectPath: string;
  message: string;
  user?: User;
  node?: Record<string, unknown>;
}

/**
 * Resizes the selected image (.jpg, .png, .webp) and uploads it directly to
 * `POST /api/upload/avatar` -> Supabase Storage bucket `college-assets` (`avatars/`)
 * and immediately saves the Public URL in PostgreSQL.
 */
export async function uploadAvatarDirect(
  file: File,
  options: UploadAvatarOptions = {}
): Promise<UploadAvatarResponse> {
  const prepared = await resizeAndPrepareAvatarFile(
    file,
    options.width || 360,
    options.height || 440
  );

  const res = await fetch('/api/upload/avatar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image_base64: prepared.base64Data,
      mime_type: prepared.mimeType,
      file_name: prepared.fileName,
      target_user_id: options.targetUserId,
      target_node_id: options.targetNodeId,
      target_staff_id: options.targetStaffId,
      leader_name: options.leaderName,
      node_payload: options.nodePayload
    })
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'อัปโหลดรูปโปรไฟล์ไปยัง Supabase Storage ไม่สำเร็จ');
  }

  return {
    success: true,
    publicUrl: json.publicUrl || json.data?.publicUrl || prepared.dataUrl,
    storageProvider: json.storageProvider || json.data?.storageProvider || 'SUPABASE_STORAGE',
    bucket: json.bucket || 'college-assets',
    objectPath: json.objectPath || '',
    message: json.message || 'อัปโหลดรูปโปรไฟล์และบันทึกลงฐานข้อมูล PostgreSQL สำเร็จ',
    user: json.data?.user,
    node: json.data?.node
  };
}

/**
 * Extracts a safe /api/avatars/:filename proxy fallback URL when a direct Supabase Storage
 * public URL or /storage/avatars/ URL fails to load in the browser (e.g. private bucket or CDN block).
 */
export function resolveAvatarFallbackUrl(rawUrl?: string | null): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || trimmed.startsWith('data:')) return null;
  const cleanPath = trimmed.split('?')[0];
  const match = cleanPath.match(/\/(?:college-assets\/avatars|storage\/avatars|avatars)\/([a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp))$/i);
  if (!match?.[1]) return null;
  const proxyUrl = `/api/avatars/${match[1]}`;
  return cleanPath === proxyUrl ? null : proxyUrl;
}

