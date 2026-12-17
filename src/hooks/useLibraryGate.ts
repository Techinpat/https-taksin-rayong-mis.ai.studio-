/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * React Hook สำหรับโมดูลประตูห้องสมุดอัจฉริยะ (RFID Security Gate + Flap Gate + SLiMS)
 * เชื่อมต่อ Supabase โดยตรง (@supabase/supabase-js) รองรับทั้ง Realtime Subscription และ Polling 8 วินาที
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import {
  getSupabaseAuthState,
  getSupabaseClient,
  isLibraryAdminOrLibrarian,
  resolveSupabasePublicConfig
} from '../lib/supabaseClient.ts';
import type { EnrichedAuthUser } from '../components/AuthLoginView.tsx';
import {
  libraryGateService,
  type GateCommandRecord,
  type GateCommandType,
  type GateDeviceRecord,
  type GateEventRecord,
  type GateTodaySummaryRow,
  type TestBookRecord,
  type TestMemberRecord
} from '../services/libraryGateService.ts';

export interface LibraryGateRealtimeAlert {
  id: string;
  event: GateEventRecord;
  receivedAt: string;
}

export function useLibraryGate(currentUser: EnrichedAuthUser) {
  const [devices, setDevices] = useState<GateDeviceRecord[]>([]);
  const [summaryRows, setSummaryRows] = useState<GateTodaySummaryRow[]>([]);
  const [events7Days, setEvents7Days] = useState<GateEventRecord[]>([]);
  const [commands, setCommands] = useState<GateCommandRecord[]>([]);
  const [testBooks, setTestBooks] = useState<TestBookRecord[]>([]);
  const [testMembers, setTestMembers] = useState<TestMemberRecord[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCommandSubmitting, setIsCommandSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [authExpired, setAuthExpired] = useState<boolean>(false);
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(false);
  const [connectionMode, setConnectionMode] = useState<'SUPABASE_REALTIME' | 'SUPABASE_POLL'>('SUPABASE_POLL');

  const [supabaseConfigured, setSupabaseConfigured] = useState<boolean>(false);
  const [supabaseUrl, setSupabaseUrl] = useState<string>('');
  const [supabaseUser, setSupabaseUser] = useState<SupabaseAuthUser | null>(null);
  const [pgConnected, setPgConnected] = useState<boolean>(false);
  const [slimsMode, setSlimsMode] = useState<'SUPABASE_TEST' | 'SLIMS_PRODUCTION'>('SUPABASE_TEST');
  const [slimsBaseUrl, setSlimsBaseUrl] = useState<string>('http://slims.trct.ac.th');

  const [activeAlert, setActiveAlert] = useState<LibraryGateRealtimeAlert | null>(null);
  const lastSeenAlertIdRef = useRef<string | null>(null);

  const canControlGate = useMemo(
    () => isLibraryAdminOrLibrarian(currentUser, supabaseUser),
    [currentUser, supabaseUser]
  );

  const canDirectMutateSupabase = useMemo(
    () => supabaseConfigured && canControlGate,
    [supabaseConfigured, canControlGate]
  );

  const refreshAll = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    setErrorMessage(null);
    setAuthExpired(false);
    try {
      const pubCfg = await resolveSupabasePublicConfig();
      setSupabaseConfigured(pubCfg.configured);
      setSupabaseUrl(pubCfg.supabaseUrl || '');
      setPgConnected(pubCfg.configured);

      if (!pubCfg.configured) {
        setErrorMessage(
          'ยังไม่ได้ตั้งค่า Environment Variables บน Vercel: VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY (หรือ NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)'
        );
        return;
      }

      const results = await Promise.allSettled([
        libraryGateService.fetchDevices(),
        libraryGateService.fetchTodaySummary(),
        libraryGateService.fetchRecentAnd7DayEvents(),
        libraryGateService.fetchCommands(15),
        libraryGateService.fetchTestBooks(),
        libraryGateService.fetchTestMembers(),
        libraryGateService.fetchServerReadiness(),
        getSupabaseAuthState()
      ]);

      const [
        devicesRes,
        summaryRes,
        eventsRes,
        commandsRes,
        booksRes,
        membersRes,
        readinessRes,
        authStateRes
      ] = results;

      if (devicesRes.status === 'fulfilled') setDevices(devicesRes.value);
      if (summaryRes.status === 'fulfilled') setSummaryRows(summaryRes.value);
      if (eventsRes.status === 'fulfilled') setEvents7Days(eventsRes.value);
      if (commandsRes.status === 'fulfilled') setCommands(commandsRes.value);
      if (booksRes.status === 'fulfilled') setTestBooks(booksRes.value);
      if (membersRes.status === 'fulfilled') setTestMembers(membersRes.value);

      const readiness = readinessRes.status === 'fulfilled' ? readinessRes.value : null;
      const authState = authStateRes.status === 'fulfilled' ? authStateRes.value : null;

      if (readiness) {
        setPgConnected(readiness.pgConnected);
        setSlimsMode(readiness.slimsMode);
        setSlimsBaseUrl(readiness.slimsBaseUrl);
      }
      if (authState) {
        setSupabaseUser(authState.user);
      }

      const rejected = results.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected'
      );
      if (rejected.length > 0) {
        const firstMsg = String(
          rejected[0]?.reason?.message || 'ไม่สามารถเชื่อมต่อข้อมูลประตูห้องสมุดจาก Supabase ได้'
        );
        setErrorMessage(firstMsg);
      }

      // Check latest ALARM / MEMBER_DENY event for immediate banner
      if (eventsRes.status === 'fulfilled') {
        const latestCritical = eventsRes.value.find(
          (ev) => ev.event_type === 'ALARM' || ev.event_type === 'MEMBER_DENY'
        );
        if (latestCritical && lastSeenAlertIdRef.current === null) {
          const ageMs = Date.now() - new Date(latestCritical.created_at).getTime();
          lastSeenAlertIdRef.current = latestCritical.id;
          if (ageMs >= 0 && ageMs <= 15 * 60 * 1000) {
            setActiveAlert({
              id: latestCritical.id,
              event: latestCritical,
              receivedAt: latestCritical.created_at
            });
          }
        } else if (latestCritical && lastSeenAlertIdRef.current !== latestCritical.id) {
          lastSeenAlertIdRef.current = latestCritical.id;
          setActiveAlert({
            id: latestCritical.id,
            event: latestCritical,
            receivedAt: new Date().toISOString()
          });
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'ไม่สามารถเชื่อมต่อข้อมูลระบบประตูห้องสมุดได้');
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll(false);
  }, [refreshAll]);

  // Subscribe to Supabase Realtime + background polling fallback every 8s
  useEffect(() => {
    let cleanupChannel: (() => void) | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let authUnsub: (() => void) | null = null;
    let cancelled = false;
    let isRealtimeSub = false;

    const setupRealtime = async () => {
      const client = await getSupabaseClient();
      if (cancelled) return;

      if (client) {
        const { data: authSub } = client.auth.onAuthStateChange((_event, session) => {
          setSupabaseUser(session?.user ?? null);
        });
        authUnsub = () => authSub.subscription.unsubscribe();

        const channel = client
          .channel('trct-library-gate-realtime')
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'gate_events' },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              const normalized: GateEventRecord = {
                id: String(row.id ?? `rt-${Date.now()}`),
                gate_name: String(row.gate_name ?? ''),
                device_type: String(row.device_type ?? 'SECURITY_GATE'),
                event_type: String(row.event_type ?? 'PASS') as GateEventRecord['event_type'],
                barcode_or_card:
                  row.barcode_or_card !== null && row.barcode_or_card !== undefined
                    ? String(row.barcode_or_card)
                    : '',
                item_title: row.item_title ? String(row.item_title) : null,
                detail:
                  row.detail && typeof row.detail === 'object'
                    ? (row.detail as Record<string, unknown>)
                    : null,
                created_at: String(row.created_at || new Date().toISOString())
              };

              setEvents7Days((prev) =>
                [normalized, ...prev.filter((p) => p.id !== normalized.id)].slice(0, 1000)
              );

              if (normalized.event_type === 'ALARM' || normalized.event_type === 'MEMBER_DENY') {
                lastSeenAlertIdRef.current = normalized.id;
                setActiveAlert({
                  id: normalized.id,
                  event: normalized,
                  receivedAt: new Date().toISOString()
                });
              }

              libraryGateService.fetchTodaySummary().then(setSummaryRows).catch(() => {});
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'gate_devices' },
            () => {
              libraryGateService.fetchDevices().then(setDevices).catch(() => {});
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'gate_commands' },
            () => {
              libraryGateService.fetchCommands(15).then(setCommands).catch(() => {});
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'test_books' },
            () => {
              libraryGateService.fetchTestBooks().then(setTestBooks).catch(() => {});
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'test_members' },
            () => {
              libraryGateService.fetchTestMembers().then(setTestMembers).catch(() => {});
            }
          )
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
              isRealtimeSub = true;
              setRealtimeConnected(true);
              setConnectionMode('SUPABASE_REALTIME');
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
              isRealtimeSub = false;
              setRealtimeConnected(false);
              setConnectionMode('SUPABASE_POLL');
            }
          });

        cleanupChannel = () => {
          client.removeChannel(channel);
        };

        // Keep device heartbeats & summary view synced even if Realtime Replication is disabled on some tables
        pollTimer = setInterval(() => {
          if (!isRealtimeSub) {
            refreshAll(true);
          } else {
            libraryGateService.fetchDevices().then(setDevices).catch(() => {});
            libraryGateService.fetchTodaySummary().then(setSummaryRows).catch(() => {});
          }
        }, 8000);
      } else {
        setConnectionMode('SUPABASE_POLL');
        setRealtimeConnected(false);
      }
    };

    setupRealtime();

    return () => {
      cancelled = true;
      cleanupChannel?.();
      authUnsub?.();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [refreshAll]);

  const sendCommand = useCallback(
    async (gateName: string, command: GateCommandType, payload?: Record<string, unknown>) => {
      if (!canControlGate) {
        throw new Error('สิทธิ์ไม่เพียงพอ: เฉพาะบทบาท Admin หรือ Librarian เท่านั้นที่สามารถสั่งงานประตูได้');
      }
      setIsCommandSubmitting(true);
      try {
        const created = await libraryGateService.sendGateCommand({
          gateName,
          command,
          payload,
          fallbackUserId: currentUser.id
        });
        setCommands((prev) => [created, ...prev.filter((c) => c.id !== created.id)].slice(0, 15));
        if (command === 'MUTE') {
          setActiveAlert(null);
        }
        return created;
      } finally {
        setIsCommandSubmitting(false);
      }
    },
    [canControlGate, currentUser.id]
  );

  const simulateGateEvent = useCallback(
    async (params: {
      action: 'COUNT_IN' | 'COUNT_OUT' | 'SCAN_BOOK' | 'SCAN_MEMBER' | 'HEARTBEAT';
      gate_name?: string;
      barcode?: string;
      member_id?: string;
      direction?: 'IN' | 'OUT';
      alsoCountInOut?: boolean;
    }) => {
      if (!canControlGate) {
        throw new Error('สิทธิ์ไม่เพียงพอ: เฉพาะบทบาท Admin หรือ Librarian เท่านั้นที่จำลองเหตุการณ์ได้');
      }
      setIsCommandSubmitting(true);
      try {
        const res = await libraryGateService.simulateGateEvent(params);
        if (res.devices) {
          setDevices(res.devices);
        }
        if (res.events && res.events.length > 0) {
          const critical = res.events.find(
            (ev) => ev.event_type === 'ALARM' || ev.event_type === 'MEMBER_DENY'
          );
          if (critical) {
            lastSeenAlertIdRef.current = critical.id;
            setActiveAlert({
              id: critical.id,
              event: critical,
              receivedAt: new Date().toISOString()
            });
          }
        }
        await refreshAll(true);
        return res;
      } finally {
        setIsCommandSubmitting(false);
      }
    },
    [canControlGate, refreshAll]
  );

  const dismissAlert = useCallback(() => {
    setActiveAlert(null);
  }, []);

  const summaryTotals = useMemo(() => {
    let inCount = 0;
    let outCount = 0;
    let alarmCount = 0;
    let passCount = 0;
    let memberAllowCount = 0;
    let memberDenyCount = 0;

    for (const row of summaryRows) {
      inCount += row.in_count;
      outCount += row.out_count;
      alarmCount += row.alarm_count;
      passCount += row.pass_count;
      memberAllowCount += row.member_allow_count;
      memberDenyCount += row.member_deny_count;
    }

    return {
      inCount,
      outCount,
      estimatedInside: Math.max(0, inCount - outCount),
      alarmCount,
      passCount,
      memberAllowCount,
      memberDenyCount
    };
  }, [summaryRows]);

  return {
    devices,
    summaryRows,
    summaryTotals,
    events7Days,
    recentEvents: events7Days.slice(0, 30),
    commands,
    testBooks,
    testMembers,
    isLoading,
    isCommandSubmitting,
    errorMessage,
    authExpired,
    realtimeConnected,
    connectionMode,
    supabaseConfigured,
    supabaseUrl,
    supabaseUser,
    pgConnected,
    slimsMode,
    slimsBaseUrl,
    activeAlert,
    canControlGate,
    canDirectMutateSupabase,
    refreshAll,
    sendCommand,
    simulateGateEvent,
    dismissAlert,
    setTestBooks,
    setTestMembers
  };
}
