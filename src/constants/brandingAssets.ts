/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Official Institutional Branding & Supabase Storage Public Asset Registry
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 *
 * Centralizes:
 * 1. College Logo (Left): โลโก้วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (Sized +5% for visual balance, circular crop)
 * 2. Rayong PAO Logo (Right): โลโก้องค์การบริหารส่วนจังหวัดระยอง (Circular crop)
 * 3. Royal Thai Garuda Emblem (Official Documents): ตราครุฑสำหรับเอกสารราชการ (3cm for Orders/Announcements, 1.5cm for Memos, mix-blend-multiply)
 */

import React from 'react';

// Primary Supabase Storage public links configured for the system
export const SUPABASE_COLLEGE_LOGO_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_COLLEGE_LOGO_URL ||
  'https://supabase.co';

export const SUPABASE_PAO_LOGO_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_PAO_LOGO_URL ||
  'https://supabase.co';

export const SUPABASE_GARUDA_LOGO_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GARUDA_LOGO_URL ||
  'https://supabase.co';

// High-resolution verified fallback assets when a bare domain (https://supabase.co) is used
export const FALLBACK_COLLEGE_LOGO_URL = '/assets/aistudio/Logo_e1f22572.jpg';
export const FALLBACK_PAO_LOGO_URL = '/assets/aistudio/PAO_RAYONG_cf733f45.jpg';
export const FALLBACK_GARUDA_LOGO_URL = '/assets/aistudio/garuda_official.svg';

/**
 * Resolves the effective image source so that full Supabase Storage object URLs
 * (e.g. https://<project>.supabase.co/storage/v1/object/public/...) load directly,
 * while bare domain links (https://supabase.co) immediately resolve to the verified image asset
 * and never display a broken image icon.
 */
export function resolveSupabaseAssetUrl(configuredUrl: string, fallbackAssetPath: string): string {
  const trimmed = (configuredUrl || '').trim();
  if (!trimmed || trimmed === 'https://supabase.co' || trimmed === 'https://supabase.co/') {
    return fallbackAssetPath;
  }
  return trimmed;
}

export const COLLEGE_LOGO_SRC = resolveSupabaseAssetUrl(
  SUPABASE_COLLEGE_LOGO_URL,
  FALLBACK_COLLEGE_LOGO_URL
);

export const PAO_RAYONG_LOGO_SRC = resolveSupabaseAssetUrl(
  SUPABASE_PAO_LOGO_URL,
  FALLBACK_PAO_LOGO_URL
);

export const GARUDA_EMBLEM_SRC = resolveSupabaseAssetUrl(
  SUPABASE_GARUDA_LOGO_URL,
  FALLBACK_GARUDA_LOGO_URL
);

/**
 * Mandatory CSS classes for circular logo cropping without excess white square corners:
 * `rounded-full overflow-hidden object-cover bg-white`
 */
export const CIRCULAR_LOGO_BASE_CLASS =
  'rounded-full overflow-hidden object-cover bg-white shrink-0';

export function handleCollegeLogoError(e: React.SyntheticEvent<HTMLImageElement, Event>) {
  const target = e.currentTarget;
  if (target.src && !target.src.endsWith(FALLBACK_COLLEGE_LOGO_URL)) {
    target.src = FALLBACK_COLLEGE_LOGO_URL;
  }
}

export function handlePaoLogoError(e: React.SyntheticEvent<HTMLImageElement, Event>) {
  const target = e.currentTarget;
  if (target.src && !target.src.endsWith(FALLBACK_PAO_LOGO_URL)) {
    target.src = FALLBACK_PAO_LOGO_URL;
  }
}

export function handleGarudaLogoError(e: React.SyntheticEvent<HTMLImageElement, Event>) {
  const target = e.currentTarget;
  if (target.src && !target.src.endsWith(FALLBACK_GARUDA_LOGO_URL)) {
    target.src = FALLBACK_GARUDA_LOGO_URL;
  }
}
