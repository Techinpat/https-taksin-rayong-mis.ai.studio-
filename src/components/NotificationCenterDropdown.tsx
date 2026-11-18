/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Notification Center Dropdown (Prompt 8)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  CheckCircle2,
  FileCheck2,
  Layers,
  AlertTriangle,
  Clock,
  X,
  ExternalLink
} from 'lucide-react';
import { SystemNotification } from '../types/schema';

interface NotificationCenterDropdownProps {
  onNavigateToWorkflow?: () => void;
}

export const NotificationCenterDropdown: React.FC<NotificationCenterDropdownProps> = ({
  onNavigateToWorkflow
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      const data = await res.json();
      if (data.success) {
        setNotifications(data.data);
        setUnreadCount(data.unread_count);
      }
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 12000);
    return () => clearInterval(interval);
  }, []);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await fetch('/api/notifications/read-all', { method: 'PUT' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  const handleNotificationClick = async (notif: SystemNotification) => {
    try {
      await fetch(`/api/notifications/${notif.id}/read`, { method: 'PUT' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      setIsOpen(false);

      if (notif.type === 'APPROVAL_PENDING' && onNavigateToWorkflow) {
        onNavigateToWorkflow();
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl bg-slate-50 hover:bg-sky-50 text-slate-600 hover:text-sky-700 border border-slate-200 hover:border-sky-300 transition-colors"
        title="การแจ้งเตือนงานค้างอนุมัติและระบบ"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-600 text-white font-bold text-[10px] rounded-full flex items-center justify-center shadow-sm">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-fade-in">
          {/* Header */}
          <div className="p-3.5 border-b border-slate-100 flex items-center justify-between bg-sky-50/70">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-sky-600" />
              <span className="font-bold text-slate-900 text-xs">ศูนย์การแจ้งเตือน (Notifications)</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 bg-rose-100 text-rose-700 text-[10px] font-bold rounded-md">
                  ใหม่ {unreadCount}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs text-sky-700 hover:text-sky-800 hover:underline font-semibold"
              >
                อ่านทั้งหมด
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-xs">
                ไม่มีการแจ้งเตือนใหม่ในขณะนี้
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-3 ${
                    !notif.is_read ? 'bg-sky-50/40' : ''
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {notif.type === 'APPROVAL_PENDING' ? (
                      <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg border border-blue-200">
                        <FileCheck2 className="w-3.5 h-3.5" />
                      </div>
                    ) : notif.type === 'MODULE_TRANSFERRED' ? (
                      <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-200">
                        <Layers className="w-3.5 h-3.5" />
                      </div>
                    ) : (
                      <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg border border-amber-200">
                        <AlertTriangle className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className={`font-bold text-xs ${!notif.is_read ? 'text-slate-900' : 'text-slate-700'}`}>
                        {notif.title}
                      </span>
                      {!notif.is_read && (
                        <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {notif.message}
                    </p>
                    <div className="text-[11px] text-slate-400 font-mono pt-1">
                      {new Date(notif.created_at).toLocaleTimeString('th-TH')}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
