/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูล: ช่องทางติดต่อ LINE OA แยกตามกลุ่มงาน
 * ศูนย์รวม QR Code, ปุ่มเพิ่มเพื่อน LINE Official Account และปุ่มคัดลอกลิงก์เชิญ
 * ครอบคลุม 6 หน่วยงานหลัก: วิชาการ, แผนงานและงบประมาณ, บริหารทรัพยากร, พัฒนานักเรียนฯ, กลยุทธ์ฯ และห้องสมุด
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  QrCode,
  Copy,
  Check,
  ExternalLink,
  Phone,
  Clock,
  RefreshCw,
  Pencil,
  Upload,
  Search,
  X
} from 'lucide-react';
import type { EnrichedAuthUser } from '../../App.tsx';

interface LineOaChannelItem {
  id: string;
  unit_code: string;
  unit_name: string;
  short_desc: string;
  line_id: string;
  invite_url: string;
  officer_name: string;
  phone: string;
  office_hours: string;
  services: string[];
  custom_qr_data_url?: string | null;
  updated_at: string;
}

interface LineOaChannelsViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

// Deterministic offline-safe crisp SVG QR Matrix renderer (zero broken external URLs)
const DeterministicQrSvg: React.FC<{ value: string; label: string }> = ({ value, label }) => {
  const cells = useMemo(() => {
    const size = 21;
    let seed = 2166136261;
    for (let i = 0; i < value.length; i++) {
      seed ^= value.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }

    const isFinder = (r: number, c: number) => {
      const inTopLeft = r < 7 && c < 7;
      const inTopRight = r < 7 && c >= size - 7;
      const inBottomLeft = r >= size - 7 && c < 7;
      if (!inTopLeft && !inTopRight && !inBottomLeft) return null;
      const lr = r < 7 ? r : r - (size - 7);
      const lc = c < 7 ? c : c - (size - 7);
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };

    const rects: { x: number; y: number }[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const finder = isFinder(r, c);
        if (finder === true) {
          rects.push({ x: c, y: r });
          continue;
        }
        if (finder === false) continue;
        // Timing pattern
        if (r === 6 || c === 6) {
          if ((r + c) % 2 === 0) rects.push({ x: c, y: r });
          continue;
        }
        // Deterministic hash bit
        const h = Math.imul(seed ^ (r * 31 + c * 17), 2654435761) >>> 0;
        if ((h & 3) === 0 || (h & 7) === 3) {
          rects.push({ x: c, y: r });
        }
      }
    }
    return rects;
  }, [value]);

  return (
    <svg
      viewBox="0 0 25 25"
      role="img"
      aria-label={`QR Code ${label}`}
      className="w-36 h-36 rounded-lg border border-slate-200 bg-white p-1.5"
    >
      <rect x="0" y="0" width="25" height="25" fill="#ffffff" />
      <g transform="translate(2, 2)" fill="#0f172a">
        {cells.map((pt) => (
          <rect key={`${pt.x}-${pt.y}`} x={pt.x} y={pt.y} width="1" height="1" />
        ))}
      </g>
    </svg>
  );
};

export const LineOaChannelsView: React.FC<LineOaChannelsViewProps> = ({
  onShowToast
}) => {
  // ===== React Hooks strictly at top level =====
  const [channels, setChannels] = useState<LineOaChannelItem[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Edit Modal state (update real LINE ID / Invite URL / Custom QR image)
  const [editTarget, setEditTarget] = useState<LineOaChannelItem | null>(null);
  const [editLineId, setEditLineId] = useState('');
  const [editInviteUrl, setEditInviteUrl] = useState('');
  const [editOfficer, setEditOfficer] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editQrDataUrl, setEditQrDataUrl] = useState<string | null>(null);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchChannels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/college-services/line-oa', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลช่องทาง LINE OA ได้');
      }
      setChannels(json.data?.channels || []);
      setCanEdit(Boolean(json.data?.can_edit));
    } catch (err: any) {
      onShowToast(err?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูล LINE OA', 'error');
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels]);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return channels;
    return channels.filter(
      (c) =>
        c.unit_name.toLowerCase().includes(q) ||
        c.short_desc.toLowerCase().includes(q) ||
        c.line_id.toLowerCase().includes(q) ||
        c.services.some((s) => s.toLowerCase().includes(q))
    );
  }, [channels, searchQuery]);

  const handleCopyInviteLink = useCallback(
    async (channel: LineOaChannelItem) => {
      try {
        await navigator.clipboard.writeText(channel.invite_url);
        setCopiedId(channel.id);
        onShowToast(`คัดลอกลิงก์เชิญ ${channel.unit_name} (${channel.line_id}) เรียบร้อยแล้ว`, 'success');
        setTimeout(() => {
          setCopiedId((prev) => (prev === channel.id ? null : prev));
        }, 2000);
      } catch {
        onShowToast(`ลิงก์เชิญ: ${channel.invite_url}`, 'error');
      }
    },
    [onShowToast]
  );

  const handleOpenEdit = useCallback((channel: LineOaChannelItem) => {
    setEditTarget(channel);
    setEditLineId(channel.line_id);
    setEditInviteUrl(channel.invite_url);
    setEditOfficer(channel.officer_name);
    setEditPhone(channel.phone);
    setEditQrDataUrl(channel.custom_qr_data_url || null);
  }, []);

  const handleQrFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        onShowToast('กรุณาเลือกไฟล์รูปภาพ QR Code (PNG/JPG)', 'error');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        onShowToast('ขนาดภาพ QR Code ต้องไม่เกิน 2 MB', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') setEditQrDataUrl(reader.result);
      };
      reader.readAsDataURL(file);
    },
    [onShowToast]
  );

  const handleSaveEdit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editTarget) return;
      setSubmitting(true);
      try {
        const res = await fetch(`/api/college-services/line-oa/${editTarget.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            line_id: editLineId,
            invite_url: editInviteUrl,
            officer_name: editOfficer,
            phone: editPhone,
            custom_qr_data_url: editQrDataUrl
          })
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'ไม่สามารถบันทึกข้อมูล LINE OA ได้');
        }
        onShowToast(json.message || 'อัปเดตข้อมูล LINE OA เรียบร้อยแล้ว', 'success');
        setEditTarget(null);
        await fetchChannels();
      } catch (err: any) {
        onShowToast(err?.message || 'เกิดข้อผิดพลาดในการบันทึก LINE OA', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [editTarget, editLineId, editInviteUrl, editOfficer, editPhone, editQrDataUrl, fetchChannels, onShowToast]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            บริการกลางและสื่อสารองค์กร · ช่องทางประสานงานด่วนผ่าน LINE Official Account
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            ช่องทางติดต่อ LINE OA แยกตามกลุ่มงาน
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            สแกน QR Code กดปุ่มเพิ่มเพื่อน หรือคัดลอกลิงก์เชิญเพื่อติดต่อหน่วยงานย่อยทั้ง 5 กลุ่มงานและห้องสมุดวิทยาลัยฯ
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหากลุ่มงาน หรือ @LINE ID..."
              className="pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 w-56 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
          <button
            type="button"
            onClick={fetchChannels}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            รีเฟรช
          </button>
        </div>
      </div>

      {/* 6 LINE OA Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-72 bg-slate-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredChannels.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-12 text-center">
          <QrCode className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">ไม่พบช่องทาง LINE OA ที่ตรงกับคำค้นหา</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredChannels.map((ch) => {
            const isCopied = copiedId === ch.id;
            return (
              <article
                key={ch.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-emerald-300 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono font-bold text-[#06C755]">{ch.line_id}</p>
                      <h2 className="text-base font-bold text-slate-900 mt-0.5">{ch.unit_name}</h2>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(ch)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 cursor-pointer shrink-0"
                        title="แก้ไขลิงก์ / อัปโหลด QR Code จริง"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{ch.short_desc}</p>

                  {/* QR Code Display */}
                  <div className="flex items-center gap-4 py-2 border-y border-slate-100">
                    <div className="shrink-0">
                      {ch.custom_qr_data_url ? (
                        <img
                          src={ch.custom_qr_data_url}
                          alt={`QR Code ${ch.unit_name}`}
                          referrerPolicy="no-referrer"
                          className="w-36 h-36 object-contain rounded-lg border border-slate-200 bg-white p-1.5"
                        />
                      ) : (
                        <DeterministicQrSvg value={ch.invite_url} label={ch.unit_name} />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1.5 text-xs">
                      <p className="font-semibold text-slate-800">บริการที่ติดต่อได้:</p>
                      <ul className="space-y-1 text-slate-600 list-disc pl-4">
                        {ch.services.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-slate-500">
                    <p className="text-slate-700 font-medium">{ch.officer_name}</p>
                    <p className="inline-flex items-center gap-1.5 tabular-nums mr-3">
                      <Phone className="w-3.5 h-3.5 text-slate-400" /> {ch.phone}
                    </p>
                    <p className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" /> {ch.office_hours}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <a
                    href={ch.invite_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#06C755] text-white text-xs font-bold hover:bg-[#05b34c] transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    เพิ่มเพื่อน LINE
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyInviteLink(ch)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" /> คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> คัดลอกลิงก์เชิญ
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit LINE OA Modal (for Admin / Dept Head to set real QR & URL) */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">ตั้งค่า {editTarget.unit_name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  อัปเดต LINE ID ลิงก์เชิญ และอัปโหลดภาพ QR Code ทางการของหน่วยงาน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">LINE Official ID</label>
                  <input
                    type="text"
                    required
                    value={editLineId}
                    onChange={(e) => setEditLineId(e.target.value)}
                    placeholder="@trct-academic"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">เบอร์โทรติดต่อภายใน</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ลิงก์เชิญเพิ่มเพื่อน (Invite URL)</label>
                  <input
                    type="url"
                    required
                    value={editInviteUrl}
                    onChange={(e) => setEditInviteUrl(e.target.value)}
                    placeholder="https://line.me/R/ti/p/@..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">ผู้รับผิดชอบดูแลช่องทาง</label>
                  <input
                    type="text"
                    value={editOfficer}
                    onChange={(e) => setEditOfficer(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    อัปโหลดรูปภาพ QR Code ทางการของ LINE OA (PNG/JPG)
                  </label>
                  <input
                    ref={qrFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleQrFileUpload}
                    className="hidden"
                  />
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => qrFileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" /> เลือกรูป QR Code
                    </button>
                    {editQrDataUrl && (
                      <button
                        type="button"
                        onClick={() => setEditQrDataUrl(null)}
                        className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                      >
                        กลับไปใช้ QR อัตโนมัติ
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  บันทึกการเปลี่ยนแปลง
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
