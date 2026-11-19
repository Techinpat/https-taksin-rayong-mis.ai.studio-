/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * เมนู: ศูนย์สนทนาและประสานงาน (Direct Chat)
 * - หน้าจอสนทนาแบบ 2 ฝั่ง (Split-Screen Chat)
 * - เชื่อมต่อ WebSocket เรียลไทม์ (/ws/direct-chat) พร้อมสถานะออนไลน์จริงและแจ้งเตือนข้อความยังไม่อ่าน
 * - รองรับแนบไฟล์เอกสาร/รูปภาพ และปุ่ม "ส่งข้อความประกาศด่วนถึงทุกคน (Broadcast)" (เฉพาะแอดมินหลักและหัวหน้ากลุ่มงาน)
 * - เชื่อมต่ออัตโนมัติกับปุ่ม "ส่งข้อความแจ้งเตือน" จากหน้าสถิติผู้ไม่เข้าใช้งาน (User Analytics)
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  MessageSquare,
  Search,
  Send,
  Paperclip,
  Image as ImageIcon,
  Megaphone,
  Users,
  Crown,
  GraduationCap,
  Briefcase,
  Building2,
  FileText,
  Download,
  X,
  BellRing,
  CheckCheck,
  Wifi,
  WifiOff,
  ArrowLeft
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';
import { AUTH_TOKEN_STORAGE_KEY } from '../../main.tsx';

type DirectChatCategory =
  | 'EXECUTIVE_ADMIN'
  | 'TEACHER'
  | 'SUPPORT_STAFF'
  | 'GROUP_ROOM';

interface DirectChatAttachment {
  id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  data_url: string;
  kind: 'image' | 'document';
}

interface DirectChatMessage {
  id: string;
  room_id: string;
  room_type: 'DM' | 'GROUP' | 'BROADCAST';
  sender_id: string;
  sender_key: string;
  sender_name: string;
  sender_role: string;
  sender_position: string;
  recipient_key?: string | null;
  recipient_name?: string | null;
  text: string;
  attachments?: DirectChatAttachment[];
  is_broadcast?: boolean;
  is_system_reminder?: boolean;
  created_at: string;
}

interface DirectChatContact {
  contact_key: string;
  user_id: string | null;
  username: string;
  full_name: string;
  position_title: string;
  department_id: string;
  department_name: string;
  category: DirectChatCategory;
  avatar_url?: string;
  is_group_room: boolean;
  room_id: string;
  member_count?: number;
}

export interface DirectChatViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

const CONTACT_TABS: {
  id: DirectChatCategory;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'EXECUTIVE_ADMIN', label: 'ผู้บริหาร/แอดมิน', shortLabel: 'ผู้บริหาร/แอดมิน', icon: Crown },
  { id: 'TEACHER', label: 'ครูผู้สอน', shortLabel: 'ครูผู้สอน', icon: GraduationCap },
  { id: 'SUPPORT_STAFF', label: 'เจ้าหน้าที่สายสนับสนุน', shortLabel: 'เจ้าหน้าที่', icon: Briefcase },
  { id: 'GROUP_ROOM', label: 'ห้องแชทกลุ่มงาน', shortLabel: 'ห้องกลุ่มงาน', icon: Building2 }
];

function formatShortTime(iso: string): string {
  try {
    const dt = new Date(iso);
    const now = new Date();
    const isSameDay =
      dt.getFullYear() === now.getFullYear() &&
      dt.getMonth() === now.getMonth() &&
      dt.getDate() === now.getDate();
    if (isSameDay) {
      return dt.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    }
    return dt.toLocaleDateString('th-TH', { day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
}

function formatFullTime(iso: string): string {
  try {
    return (
      new Date(iso).toLocaleString('th-TH', {
        day: '2-digit',
        month: 'short',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }) + ' น.'
    );
  } catch {
    return iso;
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getThaiInitials(fullName: string): string {
  const cleaned = (fullName || '')
    .replace(/^(นาย|นางสาว|นาง|ว่าที่ร้อยตรี|ดร\.)\s*/g, '')
    .trim();
  return (cleaned || fullName || 'บ').slice(0, 2);
}

export const DirectChatView: React.FC<DirectChatViewProps> = ({
  currentUser,
  onShowToast
}) => {
  const [selfKey, setSelfKey] = useState<string>(currentUser.full_name.trim());
  const [canBroadcast, setCanBroadcast] = useState<boolean>(false);
  const [contacts, setContacts] = useState<DirectChatContact[]>([]);
  const [messages, setMessages] = useState<DirectChatMessage[]>([]);
  const [readCursors, setReadCursors] = useState<Record<string, string>>({});
  const [onlineKeys, setOnlineKeys] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  // Left pane navigation
  const [activeCategoryTab, setActiveCategoryTab] = useState<DirectChatCategory>('GROUP_ROOM');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('group:all-college');
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(false);

  // Message composer state
  const [messageInput, setMessageInput] = useState<string>('');
  const [pendingAttachments, setPendingAttachments] = useState<DirectChatAttachment[]>([]);
  const [isSending, setIsSending] = useState<boolean>(false);

  // Broadcast modal state
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState<boolean>(false);
  const [broadcastTitle, setBroadcastTitle] = useState<string>('');
  const [broadcastText, setBroadcastText] = useState<string>('');
  const [broadcastAttachments, setBroadcastAttachments] = useState<DirectChatAttachment[]>([]);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState<boolean>(false);

  // Lightbox image preview
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const broadcastFileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const selectedRoomRef = useRef<string>(selectedRoomId);
  selectedRoomRef.current = selectedRoomId;
  const selfKeyRef = useRef<string>(selfKey);
  selfKeyRef.current = selfKey;

  const markRoomRead = useCallback(async (roomId: string) => {
    if (!roomId) return;
    const now = new Date().toISOString();
    setReadCursors((prev) => ({ ...prev, [roomId]: now }));
    try {
      await fetch('/api/direct-chat/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room_id: roomId })
      });
    } catch {
      // Non-fatal
    }
  }, []);

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/direct-chat/bootstrap', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลศูนย์สนทนาได้');
      }
      const payload = json.data;
      setSelfKey(payload.self_key || currentUser.full_name.trim());
      setCanBroadcast(Boolean(payload.can_broadcast));
      setContacts(Array.isArray(payload.contacts) ? payload.contacts : []);
      setMessages(Array.isArray(payload.messages) ? payload.messages : []);
      setReadCursors(payload.read_cursors || {});
      setOnlineKeys(Array.isArray(payload.online_keys) ? payload.online_keys : []);
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดศูนย์สนทนา', 'error');
    } finally {
      setLoading(false);
    }
  }, [currentUser.full_name, onShowToast]);

  // Initial load + real WebSocket connection with auto-reconnect & state sync
  useEffect(() => {
    fetchBootstrap();

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;
    let reconnectAttempt = 0;

    const connectWebSocket = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const token = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || '';
      const wsUrl = `${protocol}//${window.location.host}/ws/direct-chat${
        token ? `?token=${encodeURIComponent(token)}` : ''
      }`;

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        setWsConnected(false);
        return;
      }

      ws.onopen = () => {
        if (disposed) return;
        setWsConnected(true);
        if (reconnectAttempt > 0) {
          // State sync on reconnect
          fetchBootstrap();
        }
        reconnectAttempt = 0;
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const data = JSON.parse(String(event.data || '{}'));
          if (data.type === 'ws:connected' || data.type === 'presence:updated') {
            if (Array.isArray(data.online_keys)) {
              setOnlineKeys(data.online_keys);
            }
          } else if (data.type === 'message:created' || data.type === 'broadcast:created') {
            const incoming: DirectChatMessage | undefined = data.message;
            if (!incoming || !incoming.id) return;

            // Only accept messages belonging to rooms visible to current user
            const isVisible =
              incoming.room_id.startsWith('group:') ||
              incoming.is_broadcast ||
              incoming.sender_key === selfKeyRef.current ||
              incoming.recipient_key === selfKeyRef.current ||
              (incoming.room_id.startsWith('dm:') &&
                incoming.room_id.slice(3).split('||').includes(selfKeyRef.current));

            if (!isVisible) return;

            // Idempotent append (prevents duplicates on optimistic send or reconnect)
            setMessages((prev) =>
              prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
            );

            if (incoming.room_id === selectedRoomRef.current) {
              markRoomRead(incoming.room_id);
            } else if (incoming.sender_key !== selfKeyRef.current) {
              if (incoming.is_broadcast) {
                onShowToast(`ประกาศด่วน (Broadcast) จาก ${incoming.sender_name}`);
              } else if (incoming.is_system_reminder) {
                onShowToast(`ได้รับข้อความแจ้งเตือนใหม่จาก ${incoming.sender_name}`);
              }
            }
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setWsConnected(false);
        reconnectAttempt += 1;
        const delayMs = Math.min(1000 * Math.pow(1.6, reconnectAttempt), 12000);
        reconnectTimer = window.setTimeout(connectWebSocket, delayMs);
      };

      ws.onerror = () => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.close();
        }
      };
    };

    connectWebSocket();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (ws) {
        ws.close();
      }
    };
  }, [fetchBootstrap, markRoomRead, onShowToast]);

  // Compute latest message & unread count per room
  const roomMetaMap = useMemo(() => {
    const map = new Map<
      string,
      { lastMessage: DirectChatMessage | null; unreadCount: number }
    >();

    for (const msg of messages) {
      const existing = map.get(msg.room_id) || { lastMessage: null, unreadCount: 0 };
      if (
        !existing.lastMessage ||
        new Date(msg.created_at).getTime() >= new Date(existing.lastMessage.created_at).getTime()
      ) {
        existing.lastMessage = msg;
      }

      const lastReadIso = readCursors[msg.room_id];
      const isUnread =
        msg.sender_key !== selfKey &&
        (!lastReadIso || new Date(msg.created_at).getTime() > new Date(lastReadIso).getTime());

      if (isUnread) {
        existing.unreadCount += 1;
      }
      map.set(msg.room_id, existing);
    }

    return map;
  }, [messages, readCursors, selfKey]);

  const isContactOnline = useCallback(
    (contact: DirectChatContact): boolean => {
      if (contact.is_group_room) return onlineKeys.length > 0;
      return (
        onlineKeys.includes(contact.contact_key) ||
        (contact.user_id ? onlineKeys.includes(contact.user_id) : false) ||
        onlineKeys.includes(contact.username)
      );
    },
    [onlineKeys]
  );

  // Unread totals per category tab
  const unreadByCategory = useMemo(() => {
    const counts: Record<DirectChatCategory, number> = {
      EXECUTIVE_ADMIN: 0,
      TEACHER: 0,
      SUPPORT_STAFF: 0,
      GROUP_ROOM: 0
    };
    for (const c of contacts) {
      counts[c.category] += roomMetaMap.get(c.room_id)?.unreadCount || 0;
    }
    return counts;
  }, [contacts, roomMetaMap]);

  // Filtered contacts for Left Pane
  const visibleContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = contacts.filter((c) => {
      if (q) {
        return (
          c.full_name.toLowerCase().includes(q) ||
          c.position_title.toLowerCase().includes(q) ||
          c.department_name.toLowerCase().includes(q) ||
          c.username.toLowerCase().includes(q)
        );
      }
      return c.category === activeCategoryTab;
    });

    // Sort: unread first, then latest activity, then online, then Thai alphabetical
    return [...list].sort((a, b) => {
      if (a.room_id === 'group:all-college') return -1;
      if (b.room_id === 'group:all-college') return 1;
      const metaA = roomMetaMap.get(a.room_id);
      const metaB = roomMetaMap.get(b.room_id);
      const unreadDiff = (metaB?.unreadCount || 0) - (metaA?.unreadCount || 0);
      if (unreadDiff !== 0) return unreadDiff;
      const timeA = metaA?.lastMessage ? new Date(metaA.lastMessage.created_at).getTime() : 0;
      const timeB = metaB?.lastMessage ? new Date(metaB.lastMessage.created_at).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      const onlineDiff = Number(isContactOnline(b)) - Number(isContactOnline(a));
      if (onlineDiff !== 0) return onlineDiff;
      return a.full_name.localeCompare(b.full_name, 'th');
    });
  }, [contacts, searchQuery, activeCategoryTab, roomMetaMap, isContactOnline]);

  const selectedContact = useMemo(
    () => contacts.find((c) => c.room_id === selectedRoomId) || contacts[0] || null,
    [contacts, selectedRoomId]
  );

  const activeRoomMessages = useMemo(() => {
    if (!selectedContact) return [];
    return messages.filter((m) => m.room_id === selectedContact.room_id);
  }, [messages, selectedContact]);

  // Auto-scroll to bottom when room or messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeRoomMessages.length, selectedRoomId]);

  const handleSelectContact = (contact: DirectChatContact) => {
    setSelectedRoomId(contact.room_id);
    setMobileShowChat(true);
    markRoomRead(contact.room_id);
  };

  // Read file/image into base64 attachment object
  const handleFilesSelected = async (
    files: FileList | null,
    target: 'chat' | 'broadcast'
  ) => {
    if (!files || files.length === 0) return;
    const maxBytes = 5 * 1024 * 1024; // 5MB per file
    const added: DirectChatAttachment[] = [];

    for (const file of Array.from(files).slice(0, 5)) {
      if (file.size > maxBytes) {
        onShowToast(`ไฟล์ "${file.name}" มีขนาดเกิน 5 MB กรุณาเลือกไฟล์ที่เล็กลง`, 'error');
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (!dataUrl) continue;
      added.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mime_type: file.type || 'application/octet-stream',
        size_bytes: file.size,
        data_url: dataUrl,
        kind: file.type.startsWith('image/') ? 'image' : 'document'
      });
    }

    if (added.length > 0) {
      if (target === 'chat') {
        setPendingAttachments((prev) => [...prev, ...added].slice(0, 5));
      } else {
        setBroadcastAttachments((prev) => [...prev, ...added].slice(0, 5));
      }
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedContact || isSending) return;
    const text = messageInput.trim();
    if (!text && pendingAttachments.length === 0) return;

    setIsSending(true);
    try {
      const res = await fetch('/api/direct-chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room_id: selectedContact.room_id,
          recipient_key: selectedContact.is_group_room ? null : selectedContact.contact_key,
          recipient_name: selectedContact.is_group_room ? null : selectedContact.full_name,
          text,
          attachments: pendingAttachments
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถส่งข้อความได้');
      }

      const savedMsg: DirectChatMessage = json.data;
      setMessages((prev) => (prev.some((m) => m.id === savedMsg.id) ? prev : [...prev, savedMsg]));
      setMessageInput('');
      setPendingAttachments([]);
      markRoomRead(selectedContact.room_id);
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการส่งข้อความ', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canBroadcast || isSendingBroadcast) return;
    if (!broadcastText.trim() && broadcastAttachments.length === 0) return;

    setIsSendingBroadcast(true);
    try {
      const res = await fetch('/api/direct-chat/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: broadcastTitle.trim() || 'ประกาศด่วนถึงบุคลากรทุกคน',
          text: broadcastText.trim(),
          attachments: broadcastAttachments
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถส่งประกาศด่วนได้');
      }

      const savedMsg: DirectChatMessage = json.data;
      setMessages((prev) => (prev.some((m) => m.id === savedMsg.id) ? prev : [...prev, savedMsg]));
      setIsBroadcastModalOpen(false);
      setBroadcastTitle('');
      setBroadcastText('');
      setBroadcastAttachments([]);
      setActiveCategoryTab('GROUP_ROOM');
      setSelectedRoomId('group:all-college');
      setMobileShowChat(true);
      markRoomRead('group:all-college');
      onShowToast(json.message || 'ส่งข้อความประกาศด่วนถึงทุกคน (Broadcast) สำเร็จ');
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการส่งประกาศด่วน', 'error');
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 p-8 text-center">
        <div className="w-10 h-10 border-4 border-sky-200 border-t-[#0F2C59] rounded-full animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-700">
          กำลังเชื่อมต่อศูนย์สนทนาและประสานงาน (Direct Chat)...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex bg-white overflow-hidden font-sans">
      {/* =====================================================================
          LEFT PANE: ช่องค้นหา + 4 แท็บแยกประเภท + รายชื่อบุคลากร/ห้องแชทกลุ่มงาน
         ===================================================================== */}
      <aside
        className={`w-full md:w-[340px] lg:w-[375px] shrink-0 border-r border-slate-200 flex flex-col bg-slate-50/50 h-full ${
          mobileShowChat ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Left Top Header */}
        <div className="p-3.5 bg-gradient-to-r from-[#0F2C59] to-[#173A73] text-white shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-400 text-[#0F2C59] flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold truncate">
                  ศูนย์สนทนาและประสานงาน
                </h1>
                <div className="text-[11px] text-sky-200 truncate">
                  TRCT Direct Chat • เรียลไทม์
                </div>
              </div>
            </div>

            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0 ${
                wsConnected
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                  : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
              }`}
              title={wsConnected ? 'เชื่อมต่อ WebSocket เรียลไทม์แล้ว' : 'กำลังเชื่อมต่อใหม่...'}
            >
              {wsConnected ? (
                <>
                  <Wifi className="w-3 h-3" />
                  <span>ออนไลน์</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3" />
                  <span>กำลังเชื่อมต่อ</span>
                </>
              )}
            </span>
          </div>

          {/* Search Contacts Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารายชื่อบุคลากร, ตำแหน่ง หรือห้องกลุ่มงาน..."
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-white text-slate-900 placeholder-slate-400 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 4 Category Tabs: [ผู้บริหาร/แอดมิน] | [ครูผู้สอน] | [เจ้าหน้าที่สายสนับสนุน] | [ห้องแชทกลุ่มงาน] */}
        <div className="grid grid-cols-2 gap-1.5 p-2 bg-white border-b border-slate-200 shrink-0">
          {CONTACT_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeCategoryTab === tab.id && !searchQuery.trim();
            const unread = unreadByCategory[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategoryTab(tab.id);
                }}
                className={`px-2.5 py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-between gap-1 transition cursor-pointer ${
                  isActive
                    ? 'bg-[#0F2C59] text-white shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  />
                  <span className="truncate">{tab.label}</span>
                </span>
                {unread > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Contact / Group Room List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {visibleContacts.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              ไม่พบรายชื่อบุคลากรหรือห้องสนทนาที่ค้นหา
            </div>
          ) : (
            visibleContacts.map((contact) => {
              const isSelected = selectedContact?.room_id === contact.room_id;
              const online = isContactOnline(contact);
              const meta = roomMetaMap.get(contact.room_id);
              const unreadCount = meta?.unreadCount || 0;
              const lastMsg = meta?.lastMessage || null;

              return (
                <button
                  key={contact.room_id}
                  type="button"
                  onClick={() => handleSelectContact(contact)}
                  className={`w-full text-left p-3 flex items-start gap-3 transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 border-l-4 border-l-[#0F2C59]'
                      : 'bg-white hover:bg-slate-50 border-l-4 border-l-transparent'
                  }`}
                >
                  {/* Avatar + Green Online Dot */}
                  <div className="relative shrink-0 mt-0.5">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center font-extrabold text-xs shadow-2xs ${
                        contact.is_group_room
                          ? contact.room_id === 'group:all-college'
                            ? 'bg-gradient-to-br from-[#8B1E1E] to-[#0F2C59] text-amber-300'
                            : 'bg-emerald-700 text-white'
                          : contact.category === 'EXECUTIVE_ADMIN'
                          ? 'bg-[#0F2C59] text-amber-300'
                          : contact.category === 'TEACHER'
                          ? 'bg-sky-700 text-white'
                          : 'bg-slate-700 text-white'
                      }`}
                    >
                      {contact.is_group_room ? (
                        <Users className="w-5 h-5" />
                      ) : (
                        getThaiInitials(contact.full_name)
                      )}
                    </div>
                    {/* จุดสีเขียวแสดงสถานะออนไลน์ */}
                    <span
                      title={online ? 'ออนไลน์' : 'ออฟไลน์'}
                      className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                        online ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>

                  {/* Contact Info & Latest Message */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-extrabold text-xs text-slate-900 truncate">
                        {contact.full_name}
                      </span>
                      {lastMsg && (
                        <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                          {formatShortTime(lastMsg.created_at)}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {contact.position_title}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span
                        className={`text-[11px] truncate ${
                          unreadCount > 0
                            ? 'font-extrabold text-slate-900'
                            : 'text-slate-500 font-medium'
                        }`}
                      >
                        {lastMsg
                          ? lastMsg.is_system_reminder
                            ? `แจ้งเตือนระบบ: ${lastMsg.text}`
                            : lastMsg.is_broadcast
                            ? `ประกาศด่วน: ${lastMsg.text.replace(/\n/g, ' ')}`
                            : lastMsg.text ||
                              `ส่งไฟล์แนบ (${lastMsg.attachments?.length || 1} รายการ)`
                          : contact.department_name}
                      </span>

                      {unreadCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 shadow-2xs">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* =====================================================================
          RIGHT PANE: หน้าต่างสนทนาแบบเรียลไทม์ + แนบไฟล์/รูปภาพ + ปุ่ม Broadcast
         ===================================================================== */}
      <section
        className={`flex-1 min-w-0 h-full flex flex-col bg-[#f4f7fb] ${
          mobileShowChat ? 'flex' : 'hidden md:flex'
        }`}
      >
        {/* Chat Room Header */}
        <div className="shrink-0 bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          {selectedContact ? (
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileShowChat(false)}
                className="md:hidden p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="relative shrink-0">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center font-extrabold text-xs ${
                    selectedContact.is_group_room
                      ? 'bg-gradient-to-br from-[#0F2C59] to-[#8B1E1E] text-amber-300'
                      : 'bg-[#0F2C59] text-amber-300'
                  }`}
                >
                  {selectedContact.is_group_room ? (
                    <Users className="w-5 h-5" />
                  ) : (
                    getThaiInitials(selectedContact.full_name)
                  )}
                </div>
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                    isContactOnline(selectedContact) ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                />
              </div>

              <div className="min-w-0">
                <div className="font-extrabold text-sm text-slate-900 truncate flex items-center gap-2">
                  <span>{selectedContact.full_name}</span>
                  {selectedContact.is_group_room && selectedContact.member_count && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">
                      สมาชิก {selectedContact.member_count} คน
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 truncate flex items-center gap-1.5">
                  <span
                    className={`font-bold ${
                      isContactOnline(selectedContact) ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  >
                    {selectedContact.is_group_room
                      ? `ออนไลน์ในระบบ ${Math.max(1, Math.floor(onlineKeys.length / 2))} คน`
                      : isContactOnline(selectedContact)
                      ? 'ออนไลน์ขณะนี้'
                      : 'ออฟไลน์'}
                  </span>
                  <span>•</span>
                  <span className="truncate">{selectedContact.position_title}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm font-bold text-slate-500">เลือกผู้ติดต่อเพื่อเริ่มสนทนา</div>
          )}

          {/* ปุ่ม "ส่งข้อความประกาศด่วนถึงทุกคน (Broadcast)" — เฉพาะแอดมินหลักและหัวหน้ากลุ่มงาน */}
          {canBroadcast && (
            <button
              type="button"
              onClick={() => setIsBroadcastModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#8B1E1E] to-rose-700 hover:from-[#721818] hover:to-rose-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
            >
              <Megaphone className="w-4 h-4 text-amber-300" />
              <span>ส่งข้อความประกาศด่วนถึงทุกคน (Broadcast)</span>
            </button>
          )}
        </div>

        {/* Scrollable Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
          {activeRoomMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3 py-12">
              <div className="w-16 h-16 rounded-3xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-[#0F2C59]">
                <MessageSquare className="w-8 h-8" />
              </div>
              <div className="font-extrabold text-sm sm:text-base text-slate-800">
                เริ่มต้นการสนทนาและประสานงานกับ {selectedContact?.full_name}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                ข้อความ เอกสาร และรูปภาพทั้งหมดจะถูกส่งแบบเรียลไทม์และบันทึกประวัติไว้ในฐานข้อมูลของวิทยาลัยฯ โดยอัตโนมัติ
              </p>
            </div>
          ) : (
            activeRoomMessages.map((msg) => {
              const isMine = msg.sender_key === selfKey || msg.sender_id === currentUser.id;

              // Broadcast Announcement Banner Style
              if (msg.is_broadcast) {
                return (
                  <div key={msg.id} className="max-w-2xl mx-auto">
                    <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-white to-rose-50 border-2 border-rose-300 p-4 shadow-xs space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#8B1E1E] text-white text-[11px] font-extrabold">
                          <Megaphone className="w-3.5 h-3.5 text-amber-300" />
                          <span>ประกาศด่วนถึงทุกคน (BROADCAST)</span>
                        </span>
                        <span className="text-[11px] text-slate-500 font-semibold">
                          {formatFullTime(msg.created_at)}
                        </span>
                      </div>

                      <div className="text-xs font-extrabold text-[#0F2C59]">
                        โดย: {msg.sender_name}{' '}
                        <span className="font-medium text-slate-500">({msg.sender_position})</span>
                      </div>

                      <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed bg-white/80 rounded-xl p-3 border border-rose-100">
                        {msg.text}
                      </div>

                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.attachments.map((att) =>
                            att.kind === 'image' ? (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() => setPreviewImageUrl(att.data_url)}
                                className="rounded-xl overflow-hidden border border-slate-200 hover:opacity-90 transition cursor-pointer"
                              >
                                <img
                                  src={att.data_url}
                                  alt={att.name}
                                  className="max-h-44 max-w-[240px] object-cover"
                                />
                              </button>
                            ) : (
                              <a
                                key={att.id}
                                href={att.data_url}
                                download={att.name}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#0F2C59] text-xs font-bold text-slate-800"
                              >
                                <FileText className="w-4 h-4 text-[#8B1E1E] shrink-0" />
                                <span className="truncate max-w-[180px]">{att.name}</span>
                                <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              </a>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              // Standard DM / Group Message or Auto System Reminder from User Analytics
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[72%] space-y-1 ${
                      isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`text-[11px] font-bold px-1 flex items-center gap-1.5 ${
                        isMine ? 'justify-end text-slate-500' : 'text-[#0F2C59]'
                      }`}
                    >
                      <span>{isMine ? 'คุณ' : msg.sender_name}</span>
                      {!isMine && (
                        <span className="text-[10px] font-normal text-slate-400 truncate max-w-[180px]">
                          • {msg.sender_position}
                        </span>
                      )}
                    </div>

                    <div
                      className={`rounded-2xl px-4 py-2.5 shadow-2xs space-y-2 ${
                        msg.is_system_reminder
                          ? 'bg-rose-50 border-2 border-rose-300 text-slate-900'
                          : isMine
                          ? 'bg-[#0F2C59] text-white rounded-tr-sm'
                          : 'bg-white border border-slate-200 text-slate-900 rounded-tl-sm'
                      }`}
                    >
                      {msg.is_system_reminder && (
                        <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-rose-700 pb-1 border-b border-rose-200">
                          <BellRing className="w-3.5 h-3.5 shrink-0" />
                          <span>ข้อความแจ้งเตือนอัตโนมัติจากระบบสถิติผู้ใช้งาน (User Analytics)</span>
                        </div>
                      )}

                      {msg.text && (
                        <p className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed break-words">
                          {msg.text}
                        </p>
                      )}

                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {msg.attachments.map((att) =>
                            att.kind === 'image' ? (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() => setPreviewImageUrl(att.data_url)}
                                className="block rounded-xl overflow-hidden border border-white/20 hover:opacity-95 transition cursor-pointer"
                              >
                                <img
                                  src={att.data_url}
                                  alt={att.name}
                                  className="max-h-56 max-w-full rounded-xl object-cover"
                                />
                              </button>
                            ) : (
                              <a
                                key={att.id}
                                href={att.data_url}
                                download={att.name}
                                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
                                  isMine && !msg.is_system_reminder
                                    ? 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                                    : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-[#0F2C59]'
                                }`}
                              >
                                <FileText className="w-4 h-4 shrink-0 text-amber-400" />
                                <div className="min-w-0 flex-1">
                                  <div className="truncate max-w-[200px]">{att.name}</div>
                                  <div className="text-[10px] opacity-75">
                                    {formatBytes(att.size_bytes)}
                                  </div>
                                </div>
                                <Download className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    <div
                      className={`text-[10px] text-slate-400 px-1 flex items-center gap-1 ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <span>{formatFullTime(msg.created_at)}</span>
                      {isMine && <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Pending Attachment Previews */}
        {pendingAttachments.length > 0 && (
          <div className="shrink-0 bg-slate-100 border-t border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800 shrink-0"
              >
                {att.kind === 'image' ? (
                  <img
                    src={att.data_url}
                    alt={att.name}
                    className="w-7 h-7 rounded-md object-cover"
                  />
                ) : (
                  <FileText className="w-4 h-4 text-[#0F2C59]" />
                )}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() =>
                    setPendingAttachments((prev) => prev.filter((x) => x.id !== att.id))
                  }
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Bottom Message Composer Bar */}
        <form
          onSubmit={handleSendMessage}
          className="shrink-0 bg-white border-t border-slate-200 px-3.5 py-3 flex items-end gap-2"
        >
          {/* Hidden File & Image Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.ppt,.pptx,.zip"
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files, 'chat');
              e.target.value = '';
            }}
          />
          <input
            ref={imageInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files, 'chat');
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="แนบไฟล์เอกสาร (PDF, Word, Excel)"
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-sky-50 text-slate-600 hover:text-[#0F2C59] transition cursor-pointer shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            title="แนบรูปภาพ"
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 transition cursor-pointer shrink-0"
          >
            <ImageIcon className="w-4 h-4" />
          </button>

          <textarea
            rows={1}
            value={messageInput}
            onChange={(e) => setMessageInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder={
              selectedContact
                ? `พิมพ์ข้อความถึง ${selectedContact.full_name}... (กด Enter เพื่อส่ง)`
                : 'เลือกผู้ติดต่อเพื่อเริ่มสนทนา...'
            }
            disabled={!selectedContact}
            className="flex-1 resize-none max-h-28 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
          />

          <button
            type="submit"
            disabled={
              !selectedContact ||
              isSending ||
              (!messageInput.trim() && pendingAttachments.length === 0)
            }
            className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#173A73] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">{isSending ? 'กำลังส่ง...' : 'ส่งข้อความ'}</span>
          </button>
        </form>
      </section>

      {/* =====================================================================
          MODAL: ส่งข้อความประกาศด่วนถึงทุกคน (Broadcast)
         ===================================================================== */}
      {isBroadcastModalOpen && canBroadcast && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSendBroadcast}
            className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-extrabold text-[#8B1E1E] uppercase flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4" />
                  <span>URGENT BROADCAST • ประกาศด่วนถึงทุกคน</span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
                  ส่งข้อความประกาศด่วนถึงบุคลากรและครูทุกคน
                </h3>
                <p className="text-xs text-slate-500">
                  ข้อความนี้จะถูกเผยแพร่แบบเรียลไทม์ไปยังห้องประกาศรวมวิทยาลัยฯ และศูนย์แจ้งเตือนของทุกคนทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsBroadcastModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-700">
                หัวข้อประกาศด่วน:
              </label>
              <input
                type="text"
                required
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder="เช่น แจ้งประชุมด่วนบุคลากรประจำสัปดาห์ / กำหนดส่งแผนการสอน"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#8B1E1E]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-700">
                รายละเอียดข้อความประกาศ:
              </label>
              <textarea
                rows={4}
                required
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                placeholder="พิมพ์รายละเอียดข้อความประกาศด่วนถึงบุคลากรทุกคน..."
                className="w-full p-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#8B1E1E]"
              />
            </div>

            {/* Optional Broadcast Attachments */}
            <div className="space-y-2">
              <input
                ref={broadcastFileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv"
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files, 'broadcast');
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => broadcastFileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>แนบไฟล์เอกสาร / รูปภาพประกอบประกาศ</span>
              </button>

              {broadcastAttachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {broadcastAttachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-bold text-[#0F2C59]"
                    >
                      <span className="truncate max-w-[160px]">{att.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setBroadcastAttachments((prev) => prev.filter((x) => x.id !== att.id))
                        }
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsBroadcastModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSendingBroadcast || !broadcastText.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#8B1E1E] hover:bg-rose-800 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Megaphone className="w-4 h-4 text-amber-300" />
                <span>
                  {isSendingBroadcast ? 'กำลังส่งประกาศ...' : 'ส่งประกาศด่วนถึงทุกคนทันที'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {previewImageUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setPreviewImageUrl(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImageUrl(null)}
              className="absolute -top-3 -right-3 p-2 rounded-full bg-white text-slate-900 shadow-lg hover:bg-rose-50 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImageUrl}
              alt="ตัวอย่างรูปภาพแนบ"
              className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl object-contain bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
