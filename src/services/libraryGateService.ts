/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Library Gate & SLiMS Test Integration Service
 * เชื่อมต่อตารางจริง: gate_devices, gate_events, gate_commands, gate_today_summary, test_books, test_members
 * รักษาค่าบาร์โค้ดและรหัสบัตรเป็น string เสมอ (ห้ามแปลงเป็น number เพื่อรักษาเลข 0 นำหน้า เช่น '00667')
 */

import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabaseClient.ts';

export type GateDeviceType = 'SECURITY_GATE' | 'FLAP_GATE';

export type GateEventType =
  | 'IN'
  | 'OUT'
  | 'PASS'
  | 'ALARM'
  | 'MEMBER_ALLOW'
  | 'MEMBER_DENY';

export type GateCommandType =
  | 'ALARM'
  | 'WARNING'
  | 'MUTE'
  | 'READER_ON'
  | 'READER_OFF'
  | 'READER_RESTART'
  | 'FLAP_MODE';

export type GateCommandStatus = 'pending' | 'done' | 'error';

export type FlapChannelMode = 'RFID card' | 'Alway open' | 'Alway close';
export type FlapDirectionMode = 'In/Out' | 'In only' | 'Out only';

export interface GateDeviceRecord {
  gate_name: string;
  device_type: GateDeviceType;
  location: string | null;
  is_online: boolean;
  cpu_temp: number | null;
  readers: unknown;
  arduinos: unknown;
  flap_status: Record<string, unknown> | null;
  last_seen_at: string | null;
  updated_at: string | null;
}

export interface GateEventRecord {
  id: string;
  gate_name: string;
  device_type: GateDeviceType | string;
  event_type: GateEventType;
  barcode_or_card: string; // TEXT — รักษาเลข 0 นำหน้าเสมอ
  item_title: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
}

export interface GateCommandRecord {
  id: string;
  gate_name: string;
  command: GateCommandType;
  payload: Record<string, unknown> | null;
  status: GateCommandStatus;
  result: string | null;
  requested_by: string | null;
  created_at: string;
  executed_at: string | null;
}

export interface GateTodaySummaryRow {
  gate_name: string;
  in_count: number;
  out_count: number;
  alarm_count: number;
  pass_count: number;
  member_allow_count: number;
  member_deny_count: number;
}

export interface TestBookRecord {
  barcode: string; // TEXT PK — เช่น '00667'
  title: string;
  is_borrowed: boolean;
  borrower_id: string | null;
  updated_at: string | null;
}

export interface TestMemberRecord {
  member_id: string; // TEXT PK
  member_name: string;
  member_type: string;
  is_active: boolean;
  expire_date: string | null;
  updated_at: string | null;
}

export interface GateEventFilters {
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  gateName?: string; // ALL | SGT10001 | FGT10001
  eventType?: string; // ALL | IN | OUT | PASS | ALARM | MEMBER_ALLOW | MEMBER_DENY
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface GateSystemReadinessInfo {
  supabaseConfigured: boolean;
  supabaseUrl: string;
  supabaseAuthLoggedIn: boolean;
  supabaseUserEmail: string | null;
  supabaseUserId: string | null;
  backendMode: 'SUPABASE_DIRECT' | 'POSTGRES_BRIDGE' | 'PREVIEW_FALLBACK';
  pgConnected: boolean;
  slimsMode: 'SUPABASE_TEST' | 'SLIMS_PRODUCTION';
  slimsBaseUrl: string;
}

function preserveCodeText(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val);
}

function normalizeDevice(row: Record<string, unknown>): GateDeviceRecord {
  return {
    gate_name: String(row.gate_name || ''),
    device_type: (String(row.device_type || 'SECURITY_GATE') as GateDeviceType),
    location: row.location !== null && row.location !== undefined ? String(row.location) : null,
    is_online: Boolean(row.is_online),
    cpu_temp:
      row.cpu_temp !== null && row.cpu_temp !== undefined && Number.isFinite(Number(row.cpu_temp))
        ? Number(row.cpu_temp)
        : null,
    readers: row.readers ?? null,
    arduinos: row.arduinos ?? null,
    flap_status:
      row.flap_status && typeof row.flap_status === 'object'
        ? (row.flap_status as Record<string, unknown>)
        : null,
    last_seen_at: row.last_seen_at ? String(row.last_seen_at) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null
  };
}

function normalizeEvent(row: Record<string, unknown>): GateEventRecord {
  return {
    id: String(row.id ?? ''),
    gate_name: String(row.gate_name ?? ''),
    device_type: String(row.device_type ?? 'SECURITY_GATE'),
    event_type: String(row.event_type ?? 'PASS') as GateEventType,
    barcode_or_card: preserveCodeText(row.barcode_or_card),
    item_title:
      row.item_title !== null && row.item_title !== undefined ? String(row.item_title) : null,
    detail:
      row.detail && typeof row.detail === 'object'
        ? (row.detail as Record<string, unknown>)
        : null,
    created_at: String(row.created_at || new Date().toISOString())
  };
}

function normalizeCommand(row: Record<string, unknown>): GateCommandRecord {
  return {
    id: String(row.id ?? ''),
    gate_name: String(row.gate_name ?? ''),
    command: String(row.command ?? 'MUTE') as GateCommandType,
    payload:
      row.payload && typeof row.payload === 'object'
        ? (row.payload as Record<string, unknown>)
        : null,
    status: String(row.status ?? 'pending') as GateCommandStatus,
    result: row.result !== null && row.result !== undefined ? String(row.result) : null,
    requested_by:
      row.requested_by !== null && row.requested_by !== undefined
        ? String(row.requested_by)
        : null,
    created_at: String(row.created_at || new Date().toISOString()),
    executed_at: row.executed_at ? String(row.executed_at) : null
  };
}

function normalizeSummary(row: Record<string, unknown>): GateTodaySummaryRow {
  return {
    gate_name: String(row.gate_name ?? ''),
    in_count: Number(row.in_count ?? 0) || 0,
    out_count: Number(row.out_count ?? 0) || 0,
    alarm_count: Number(row.alarm_count ?? 0) || 0,
    pass_count: Number(row.pass_count ?? 0) || 0,
    member_allow_count: Number(row.member_allow_count ?? 0) || 0,
    member_deny_count: Number(row.member_deny_count ?? 0) || 0
  };
}

function normalizeTestBook(row: Record<string, unknown>): TestBookRecord {
  return {
    barcode: preserveCodeText(row.barcode),
    title: String(row.title ?? ''),
    is_borrowed: Boolean(row.is_borrowed),
    borrower_id:
      row.borrower_id !== null && row.borrower_id !== undefined
        ? preserveCodeText(row.borrower_id)
        : null,
    updated_at: row.updated_at ? String(row.updated_at) : null
  };
}

function normalizeTestMember(row: Record<string, unknown>): TestMemberRecord {
  return {
    member_id: preserveCodeText(row.member_id),
    member_name: String(row.member_name ?? ''),
    member_type: String(row.member_type ?? 'นักศึกษา'),
    is_active: Boolean(row.is_active),
    expire_date: row.expire_date ? String(row.expire_date).slice(0, 10) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null
  };
}

async function apiFetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {})
    },
    ...options
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.error || `คำขอไม่สำเร็จ (HTTP ${res.status})`);
  }
  return json as T;
}

async function requireSupabaseAuthIfDirect(): Promise<{
  useDirectSupabase: boolean;
  supabaseUser: SupabaseAuthUser | null;
}> {
  const client = await getSupabaseClient();
  if (!client) {
    return { useDirectSupabase: false, supabaseUser: null };
  }
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new Error(
      'กรุณาเข้าสู่ระบบ Supabase Auth ก่อนสั่งงานประตูหรือแก้ไขข้อมูลทดสอบ (เพื่อให้สอดคล้องกับ RLS Policy)'
    );
  }
  return { useDirectSupabase: true, supabaseUser: data.user };
}

export const libraryGateService = {
  async fetchDevices(): Promise<GateDeviceRecord[]> {
    const client = await getSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from('gate_devices')
        .select('*')
        .order('gate_name', { ascending: true });
      if (error) throw new Error(`ไม่สามารถโหลดสถานะอุปกรณ์ gate_devices: ${error.message}`);
      return (data || []).map((r) => normalizeDevice(r as Record<string, unknown>));
    }
    const resp = await apiFetchJson<{ data: Record<string, unknown>[] }>('/api/library-gate/devices');
    return (resp.data || []).map(normalizeDevice);
  },

  async fetchTodaySummary(): Promise<GateTodaySummaryRow[]> {
    const client = await getSupabaseClient();
    if (client) {
      const { data, error } = await client.from('gate_today_summary').select('*');
      if (error) throw new Error(`ไม่สามารถโหลดข้อมูล gate_today_summary: ${error.message}`);
      return (data || []).map((r) => normalizeSummary(r as Record<string, unknown>));
    }
    const resp = await apiFetchJson<{ data: Record<string, unknown>[] }>('/api/library-gate/summary');
    return (resp.data || []).map(normalizeSummary);
  },

  async fetchRecentAnd7DayEvents(): Promise<GateEventRecord[]> {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const sinceIso = sevenDaysAgo.toISOString();

    const client = await getSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from('gate_events')
        .select('*')
        .gte('created_at', sinceIso)
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw new Error(`ไม่สามารถโหลดเหตุการณ์ย้อนหลัง 7 วัน: ${error.message}`);
      return (data || []).map((r) => normalizeEvent(r as Record<string, unknown>));
    }
    const resp = await apiFetchJson<{ data: Record<string, unknown>[] }>(
      `/api/library-gate/events?startDate=${encodeURIComponent(sinceIso.slice(0, 10))}&pageSize=500`
    );
    return (resp.data || []).map(normalizeEvent);
  },

  async fetchFilteredEvents(
    filters: GateEventFilters
  ): Promise<{ rows: GateEventRecord[]; total: number }> {
    const page = Math.max(1, filters.page || 1);
    const pageSize = Math.max(1, Math.min(100, filters.pageSize || 20));
    const searchTrimmed = (filters.search ?? '').trim();

    const client = await getSupabaseClient();
    if (client) {
      let query = client
        .from('gate_events')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (filters.gateName && filters.gateName !== 'ALL') {
        query = query.eq('gate_name', filters.gateName);
      }
      if (filters.eventType && filters.eventType !== 'ALL') {
        query = query.eq('event_type', filters.eventType);
      }
      if (filters.startDate) {
        query = query.gte('created_at', `${filters.startDate}T00:00:00`);
      }
      if (filters.endDate) {
        query = query.lte('created_at', `${filters.endDate}T23:59:59.999`);
      }
      if (searchTrimmed) {
        // รักษาเลข 0 นำหน้าเวลาค้นหาด้วย string filter (ilike)
        const escaped = searchTrimmed.replace(/[%_,()]/g, '');
        if (escaped) {
          query = query.or(`barcode_or_card.ilike.%${escaped}%,item_title.ilike.%${escaped}%`);
        }
      }

      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;
      if (error) throw new Error(`ไม่สามารถค้นหาประวัติ gate_events: ${error.message}`);
      return {
        rows: (data || []).map((r) => normalizeEvent(r as Record<string, unknown>)),
        total: Number(count ?? (data || []).length)
      };
    }

    const params = new URLSearchParams();
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.gateName && filters.gateName !== 'ALL') params.set('gateName', filters.gateName);
    if (filters.eventType && filters.eventType !== 'ALL') params.set('eventType', filters.eventType);
    if (searchTrimmed) params.set('search', searchTrimmed);
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));

    const resp = await apiFetchJson<{ data: Record<string, unknown>[]; total?: number }>(
      `/api/library-gate/events?${params.toString()}`
    );
    return {
      rows: (resp.data || []).map(normalizeEvent),
      total: Number(resp.total ?? (resp.data || []).length)
    };
  },

  async fetchCommands(limit = 15): Promise<GateCommandRecord[]> {
    const client = await getSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from('gate_commands')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw new Error(`ไม่สามารถโหลดประวัติคำสั่ง gate_commands: ${error.message}`);
      return (data || []).map((r) => normalizeCommand(r as Record<string, unknown>));
    }
    const resp = await apiFetchJson<{ data: Record<string, unknown>[] }>(
      `/api/library-gate/commands?limit=${limit}`
    );
    return (resp.data || []).map(normalizeCommand);
  },

  async sendGateCommand(params: {
    gateName: string;
    command: GateCommandType;
    payload?: Record<string, unknown>;
    fallbackUserId?: string;
  }): Promise<GateCommandRecord> {
    const client = await getSupabaseClient();
    if (client) {
      const { supabaseUser } = await requireSupabaseAuthIfDirect();
      const insertRow = {
        gate_name: params.gateName,
        command: params.command,
        payload: params.payload ?? {},
        status: 'pending' as const,
        requested_by: supabaseUser?.id || params.fallbackUserId || null
      };
      const { data, error } = await client
        .from('gate_commands')
        .insert(insertRow)
        .select('*')
        .single();
      if (error) throw new Error(`ไม่สามารถส่งคำสั่ง ${params.command}: ${error.message}`);
      return normalizeCommand(data as Record<string, unknown>);
    }

    const resp = await apiFetchJson<{ data: Record<string, unknown> }>('/api/library-gate/commands', {
      method: 'POST',
      body: JSON.stringify({
        gate_name: params.gateName,
        command: params.command,
        payload: params.payload ?? {}
      })
    });
    return normalizeCommand(resp.data);
  },

  async fetchTestBooks(): Promise<TestBookRecord[]> {
    const client = await getSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from('test_books')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw new Error(`ไม่สามารถโหลดข้อมูล test_books: ${error.message}`);
      return (data || []).map((r) => normalizeTestBook(r as Record<string, unknown>));
    }
    const resp = await apiFetchJson<{ data: Record<string, unknown>[] }>('/api/library-gate/test-books');
    return (resp.data || []).map(normalizeTestBook);
  },

  async upsertTestBook(book: {
    barcode: string;
    title: string;
    is_borrowed: boolean;
    borrower_id?: string | null;
  }): Promise<TestBookRecord> {
    // สำคัญ: รักษาเลข 0 นำหน้าใน barcode เสมอ (ห้าม Number() หรือตัด 0 ออก)
    const barcodeStr = String(book.barcode).trim();
    if (!barcodeStr) throw new Error('กรุณาระบุรหัสบาร์โค้ดหนังสือ (เช่น 00667)');
    if (!book.title.trim()) throw new Error('กรุณาระบุชื่อหนังสือ');

    const payload = {
      barcode: barcodeStr,
      title: book.title.trim(),
      is_borrowed: Boolean(book.is_borrowed),
      borrower_id: book.borrower_id ? String(book.borrower_id).trim() : null,
      updated_at: new Date().toISOString()
    };

    const client = await getSupabaseClient();
    if (client) {
      await requireSupabaseAuthIfDirect();
      const { data, error } = await client
        .from('test_books')
        .upsert(payload, { onConflict: 'barcode' })
        .select('*')
        .single();
      if (error) throw new Error(`บันทึกข้อมูล test_books ไม่สำเร็จ: ${error.message}`);
      return normalizeTestBook(data as Record<string, unknown>);
    }

    const resp = await apiFetchJson<{ data: Record<string, unknown> }>('/api/library-gate/test-books', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    return normalizeTestBook(resp.data);
  },

  async toggleTestBookBorrowed(barcode: string, nextBorrowed: boolean): Promise<TestBookRecord> {
    const barcodeStr = String(barcode).trim();
    const client = await getSupabaseClient();
    if (client) {
      await requireSupabaseAuthIfDirect();
      const { data, error } = await client
        .from('test_books')
        .update({
          is_borrowed: nextBorrowed,
          borrower_id: nextBorrowed ? 'TEST-PATRON' : null,
          updated_at: new Date().toISOString()
        })
        .eq('barcode', barcodeStr)
        .select('*')
        .single();
      if (error) throw new Error(`อัปเดตสถานะการยืมไม่สำเร็จ: ${error.message}`);
      return normalizeTestBook(data as Record<string, unknown>);
    }

    const resp = await apiFetchJson<{ data: Record<string, unknown> }>(
      `/api/library-gate/test-books/${encodeURIComponent(barcodeStr)}/toggle`,
      {
        method: 'PATCH',
        body: JSON.stringify({ is_borrowed: nextBorrowed })
      }
    );
    return normalizeTestBook(resp.data);
  },

  async deleteTestBook(barcode: string): Promise<void> {
    const barcodeStr = String(barcode).trim();
    const client = await getSupabaseClient();
    if (client) {
      await requireSupabaseAuthIfDirect();
      const { error } = await client.from('test_books').delete().eq('barcode', barcodeStr);
      if (error) throw new Error(`ลบข้อมูลหนังสือจำลองไม่สำเร็จ: ${error.message}`);
      return;
    }

    await apiFetchJson(`/api/library-gate/test-books/${encodeURIComponent(barcodeStr)}`, {
      method: 'DELETE'
    });
  },

  async fetchTestMembers(): Promise<TestMemberRecord[]> {
    const client = await getSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from('test_members')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw new Error(`ไม่สามารถโหลดข้อมูล test_members: ${error.message}`);
      return (data || []).map((r) => normalizeTestMember(r as Record<string, unknown>));
    }
    const resp = await apiFetchJson<{ data: Record<string, unknown>[] }>('/api/library-gate/test-members');
    return (resp.data || []).map(normalizeTestMember);
  },

  async upsertTestMember(member: {
    member_id: string;
    member_name: string;
    member_type: string;
    is_active: boolean;
    expire_date?: string | null;
  }): Promise<TestMemberRecord> {
    const memberIdStr = String(member.member_id).trim();
    if (!memberIdStr) throw new Error('กรุณาระบุรหัสสมาชิก');
    if (!member.member_name.trim()) throw new Error('กรุณาระบุชื่อ-นามสกุลสมาชิก');

    const payload = {
      member_id: memberIdStr,
      member_name: member.member_name.trim(),
      member_type: member.member_type.trim() || 'นักศึกษา',
      is_active: Boolean(member.is_active),
      expire_date: member.expire_date ? String(member.expire_date).slice(0, 10) : null,
      updated_at: new Date().toISOString()
    };

    const client = await getSupabaseClient();
    if (client) {
      await requireSupabaseAuthIfDirect();
      const { data, error } = await client
        .from('test_members')
        .upsert(payload, { onConflict: 'member_id' })
        .select('*')
        .single();
      if (error) throw new Error(`บันทึกข้อมูล test_members ไม่สำเร็จ: ${error.message}`);
      return normalizeTestMember(data as Record<string, unknown>);
    }

    const resp = await apiFetchJson<{ data: Record<string, unknown> }>('/api/library-gate/test-members', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
    return normalizeTestMember(resp.data);
  },

  async toggleTestMemberActive(memberId: string, nextActive: boolean): Promise<TestMemberRecord> {
    const memberIdStr = String(memberId).trim();
    const client = await getSupabaseClient();
    if (client) {
      await requireSupabaseAuthIfDirect();
      const { data, error } = await client
        .from('test_members')
        .update({
          is_active: nextActive,
          updated_at: new Date().toISOString()
        })
        .eq('member_id', memberIdStr)
        .select('*')
        .single();
      if (error) throw new Error(`อัปเดตสิทธิ์บัตรสมาชิกไม่สำเร็จ: ${error.message}`);
      return normalizeTestMember(data as Record<string, unknown>);
    }

    const resp = await apiFetchJson<{ data: Record<string, unknown> }>(
      `/api/library-gate/test-members/${encodeURIComponent(memberIdStr)}/toggle`,
      {
        method: 'PATCH',
        body: JSON.stringify({ is_active: nextActive })
      }
    );
    return normalizeTestMember(resp.data);
  },

  async deleteTestMember(memberId: string): Promise<void> {
    const memberIdStr = String(memberId).trim();
    const client = await getSupabaseClient();
    if (client) {
      await requireSupabaseAuthIfDirect();
      const { error } = await client.from('test_members').delete().eq('member_id', memberIdStr);
      if (error) throw new Error(`ลบข้อมูลสมาชิกจำลองไม่สำเร็จ: ${error.message}`);
      return;
    }

    await apiFetchJson(`/api/library-gate/test-members/${encodeURIComponent(memberIdStr)}`, {
      method: 'DELETE'
    });
  },

  async fetchServerReadiness(): Promise<{
    pgConnected: boolean;
    slimsMode: 'SUPABASE_TEST' | 'SLIMS_PRODUCTION';
    slimsBaseUrl: string;
    supabaseConfigured: boolean;
    supabaseUrl: string;
  }> {
    try {
      const resp = await apiFetchJson<{
        data: {
          pgConnected: boolean;
          slimsMode: 'SUPABASE_TEST' | 'SLIMS_PRODUCTION';
          slimsBaseUrl: string;
          supabaseConfigured: boolean;
          supabaseUrl: string;
        };
      }>('/api/library-gate/readiness');
      return resp.data;
    } catch {
      return {
        pgConnected: false,
        slimsMode: 'SUPABASE_TEST',
        slimsBaseUrl: 'http://slims.trct.ac.th',
        supabaseConfigured: false,
        supabaseUrl: ''
      };
    }
  },

  async simulateGateEvent(params: {
    action: 'COUNT_IN' | 'COUNT_OUT' | 'SCAN_BOOK' | 'SCAN_MEMBER' | 'HEARTBEAT';
    gate_name?: string;
    barcode?: string;
    member_id?: string;
    direction?: 'IN' | 'OUT';
    alsoCountInOut?: boolean;
  }): Promise<{ events?: GateEventRecord[]; devices?: GateDeviceRecord[]; allowed?: boolean }> {
    const client = await getSupabaseClient();
    if (client) {
      await requireSupabaseAuthIfDirect();
      const nowIso = new Date().toISOString();

      if (params.action === 'HEARTBEAT') {
        await client
          .from('gate_devices')
          .update({ is_online: true, last_seen_at: nowIso, updated_at: nowIso })
          .in('gate_name', ['SGT10001', 'FGT10001']);
        const devices = await this.fetchDevices();
        return { devices };
      }

      if (params.action === 'COUNT_IN' || params.action === 'COUNT_OUT') {
        const dir = params.action === 'COUNT_OUT' ? 'OUT' : 'IN';
        const gateName = params.gate_name || 'SGT10001';
        const deviceType = gateName === 'FGT10001' ? 'FLAP_GATE' : 'SECURITY_GATE';
        const { data, error } = await client
          .from('gate_events')
          .insert({
            gate_name: gateName,
            device_type: deviceType,
            event_type: dir,
            barcode_or_card: '',
            item_title:
              dir === 'IN'
                ? 'ตรวจนับผู้เข้าห้องสมุดผ่านเซ็นเซอร์ IR (ทดสอบระบบ)'
                : 'ตรวจนับผู้ออกจากห้องสมุดผ่านเซ็นเซอร์ IR (ทดสอบระบบ)',
            detail: { source: 'SIMULATOR', direction: dir }
          })
          .select('*')
          .single();
        if (error) throw new Error(`บันทึกเหตุการณ์นับคน ${dir} ไม่สำเร็จ: ${error.message}`);
        await client
          .from('gate_devices')
          .update({ is_online: true, last_seen_at: nowIso, updated_at: nowIso })
          .eq('gate_name', gateName);
        return { events: [normalizeEvent(data as Record<string, unknown>)] };
      }

      if (params.action === 'SCAN_BOOK') {
        const barcodeStr = String(params.barcode ?? '').trim();
        if (!barcodeStr) throw new Error('กรุณาระบุบาร์โค้ดหนังสือสำหรับทดสอบ');
        const { data: book } = await client
          .from('test_books')
          .select('*')
          .eq('barcode', barcodeStr)
          .maybeSingle();
        const isBorrowed = Boolean(book?.is_borrowed);
        const eventType: GateEventType = isBorrowed ? 'PASS' : 'ALARM';
        const itemTitle = book?.title
          ? String(book.title)
          : `ไม่พบข้อมูลหนังสือรหัส ${barcodeStr} ในตาราง test_books`;
        const { data, error } = await client
          .from('gate_events')
          .insert({
            gate_name: 'SGT10001',
            device_type: 'SECURITY_GATE',
            event_type: eventType,
            barcode_or_card: barcodeStr,
            item_title: itemTitle,
            detail: { source: 'SIMULATOR_RFID', is_borrowed: isBorrowed }
          })
          .select('*')
          .single();
        if (error) throw new Error(`จำลองสแกนหนังสือไม่สำเร็จ: ${error.message}`);
        return { allowed: isBorrowed, events: [normalizeEvent(data as Record<string, unknown>)] };
      }

      if (params.action === 'SCAN_MEMBER') {
        const memberIdStr = String(params.member_id ?? '').trim();
        if (!memberIdStr) throw new Error('กรุณาระบุรหัสสมาชิกสำหรับทดสอบ');
        const { data: member } = await client
          .from('test_members')
          .select('*')
          .eq('member_id', memberIdStr)
          .maybeSingle();
        const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
        const notExpired = !member?.expire_date || String(member.expire_date).slice(0, 10) >= todayKey;
        const allowed = Boolean(member && member.is_active && notExpired);
        const eventType: GateEventType = allowed ? 'MEMBER_ALLOW' : 'MEMBER_DENY';
        const itemTitle = member
          ? `${member.member_name} (${member.member_type})${allowed ? '' : ' — ถูกระงับสิทธิ์หรือบัตรหมดอายุ'}`
          : `ไม่พบข้อมูลบัตรสมาชิก ${memberIdStr} ในระบบ`;
        const dir = params.direction === 'OUT' ? 'OUT' : 'IN';

        const inserted: GateEventRecord[] = [];
        const { data: ev1, error: err1 } = await client
          .from('gate_events')
          .insert({
            gate_name: 'FGT10001',
            device_type: 'FLAP_GATE',
            event_type: eventType,
            barcode_or_card: memberIdStr,
            item_title: itemTitle,
            detail: { source: 'SIMULATOR_FLAP', direction: dir, allowed }
          })
          .select('*')
          .single();
        if (err1) throw new Error(`จำลองสแกนบัตรสมาชิกไม่สำเร็จ: ${err1.message}`);
        inserted.push(normalizeEvent(ev1 as Record<string, unknown>));

        if (allowed && params.alsoCountInOut) {
          const { data: ev2 } = await client
            .from('gate_events')
            .insert({
              gate_name: 'FGT10001',
              device_type: 'FLAP_GATE',
              event_type: dir,
              barcode_or_card: memberIdStr,
              item_title: `${dir === 'IN' ? 'ผ่านประตูเข้า' : 'ผ่านประตูออก'}: ${member?.member_name || memberIdStr}`,
              detail: { source: 'SIMULATOR_FLAP_COUNTER', direction: dir }
            })
            .select('*')
            .single();
          if (ev2) inserted.push(normalizeEvent(ev2 as Record<string, unknown>));
        }
        return { allowed, events: inserted };
      }
    }

    const resp = await apiFetchJson<{
      events?: Record<string, unknown>[];
      devices?: Record<string, unknown>[];
      allowed?: boolean;
    }>('/api/library-gate/simulate', {
      method: 'POST',
      body: JSON.stringify(params)
    });
    return {
      allowed: resp.allowed,
      events: resp.events ? resp.events.map(normalizeEvent) : undefined,
      devices: resp.devices ? resp.devices.map(normalizeDevice) : undefined
    };
  },

  async signInSupabase(email: string, password: string): Promise<SupabaseAuthUser | null> {
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error('ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY');
    }
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`เข้าสู่ระบบ Supabase Auth ไม่สำเร็จ: ${error.message}`);
    return data.user ?? null;
  },

  async signOutSupabase(): Promise<void> {
    const client = await getSupabaseClient();
    if (!client) return;
    await client.auth.signOut();
  }
};
