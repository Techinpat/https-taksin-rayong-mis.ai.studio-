/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Supabase Browser Client (Uses SUPABASE_ANON_KEY / VITE_SUPABASE_ANON_KEY ONLY)
 * Never use service_role key on the frontend.
 */

import { createClient, type Session, type SupabaseClient, type User as SupabaseAuthUser } from '@supabase/supabase-js';
import type { EnrichedAuthUser } from '../components/AuthLoginView.tsx';

export interface SupabasePublicConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  configured: boolean;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !value.includes('YOUR_PROJECT_REF') &&
      parsed.hostname !== 'supabase.co'
    );
  } catch {
    return false;
  }
}

function isValidAnonKey(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('YOUR_SUPABASE_ANON_KEY')) return false;
  return trimmed.length >= 20;
}

export function getEnvSupabasePublicConfig(): SupabasePublicConfig {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
  const rawUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const rawAnonKey = (env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '').trim();

  const configured = isValidHttpUrl(rawUrl) && isValidAnonKey(rawAnonKey);
  return {
    supabaseUrl: configured ? rawUrl : '',
    supabaseAnonKey: configured ? rawAnonKey : '',
    configured
  };
}

let fetchedPublicConfig: SupabasePublicConfig | null = null;

export async function resolveSupabasePublicConfig(): Promise<SupabasePublicConfig> {
  const fromEnv = getEnvSupabasePublicConfig();
  if (fromEnv.configured) return fromEnv;
  if (fetchedPublicConfig) return fetchedPublicConfig;

  try {
    const res = await fetch('/api/library-gate/public-config', { credentials: 'include' });
    if (res.ok) {
      const json = await res.json();
      const rawUrl = String(json?.data?.supabaseUrl || '').trim().replace(/\/+$/, '');
      const rawAnon = String(json?.data?.supabaseAnonKey || '').trim();
      const configured = isValidHttpUrl(rawUrl) && isValidAnonKey(rawAnon);
      fetchedPublicConfig = {
        supabaseUrl: configured ? rawUrl : '',
        supabaseAnonKey: configured ? rawAnon : '',
        configured
      };
      return fetchedPublicConfig;
    }
  } catch {
    // Fallback gracefully when backend public-config isn't reachable
  }

  fetchedPublicConfig = { supabaseUrl: '', supabaseAnonKey: '', configured: false };
  return fetchedPublicConfig;
}

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  const cfg = await resolveSupabasePublicConfig();
  if (!cfg.configured) return null;

  const key = `${cfg.supabaseUrl}::${cfg.supabaseAnonKey}`;
  if (cachedClient && cachedConfigKey === key) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true
    },
    realtime: {
      params: {
        eventsPerSecond: 10
      }
    }
  });
  cachedConfigKey = key;
  return cachedClient;
}

export function getCachedSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const fromEnv = getEnvSupabasePublicConfig();
  if (!fromEnv.configured) return null;
  cachedClient = createClient(fromEnv.supabaseUrl, fromEnv.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true
    }
  });
  cachedConfigKey = `${fromEnv.supabaseUrl}::${fromEnv.supabaseAnonKey}`;
  return cachedClient;
}

export async function getSupabaseAuthState(): Promise<{
  session: Session | null;
  user: SupabaseAuthUser | null;
}> {
  const client = await getSupabaseClient();
  if (!client) return { session: null, user: null };
  const { data } = await client.auth.getSession();
  return {
    session: data.session ?? null,
    user: data.session?.user ?? null
  };
}

/**
 * ตรวจสอบสิทธิ์ Role admin หรือ librarian (รองรับทั้ง Supabase Auth metadata และ TRCT MIS currentUser)
 */
export function isLibraryAdminOrLibrarian(
  misUser: EnrichedAuthUser | null | undefined,
  supabaseUser?: SupabaseAuthUser | null
): boolean {
  if (supabaseUser) {
    const appRole = String(
      (supabaseUser.app_metadata as Record<string, unknown> | undefined)?.role || ''
    ).toLowerCase();
    const userRole = String(
      (supabaseUser.user_metadata as Record<string, unknown> | undefined)?.role || ''
    ).toLowerCase();
    if (
      appRole === 'admin' ||
      appRole === 'librarian' ||
      userRole === 'admin' ||
      userRole === 'librarian'
    ) {
      return true;
    }
  }

  if (!misUser) return false;
  if (misUser.login_mode === 'EXTERNAL_GUEST') return false;

  const roleCode = String(misUser.role_code || '').toUpperCase();
  if (['SUPER_ADMIN', 'DEPUTY_ADMIN', 'ADMIN', 'LIBRARIAN'].includes(roleCode)) {
    return true;
  }

  const posAndUser = `${misUser.position_title || ''} ${misUser.username || ''} ${misUser.full_name || ''}`;
  const isLibrarianTitle = /บรรณารักษ์|ห้องสมุด|วิทยบริการ|librarian|library/i.test(posAndUser);
  const isAcademicStaff =
    misUser.department_id === 'dept-acad' &&
    ['DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF'].includes(roleCode);

  if (isLibrarianTitle && ['DEPARTMENT_ADMIN', 'MODULE_LEAD', 'STAFF', 'TEACHER'].includes(roleCode)) {
    return true;
  }

  return isAcademicStaff;
}
