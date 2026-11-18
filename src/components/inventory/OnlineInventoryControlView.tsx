/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูลฝังตัว: ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0 - กลุ่มงานบริหารทรัพยากร)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 */

import React, { useState } from 'react';
import {
  PackageCheck,
  RefreshCw,
  ExternalLink,
  Printer,
  FileSpreadsheet
} from 'lucide-react';

export const ONLINE_INVENTORY_GAS_URL =
  'https://script.google.com/macros/s/AKfycbyNDvbTCKPJgnYbPq_p6es5K0jsq9CUl2BTBMvr1ecJ5y5xtG0nxMWks1TLV1G1elcR/exec';

export interface OnlineInventoryControlViewProps {
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
}

export const OnlineInventoryControlView: React.FC<OnlineInventoryControlViewProps> = ({
  onShowToast
}) => {
  const [iframeReloadKey, setIframeReloadKey] = useState<number>(1);
  const [isReloading, setIsReloading] = useState<boolean>(false);

  const handleReloadIframe = () => {
    setIsReloading(true);
    setIframeReloadKey((prev) => prev + 1);
    if (onShowToast) {
      onShowToast('กำลังรีเฟรชข้อมูล ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0)...');
    }
    window.setTimeout(() => {
      setIsReloading(false);
    }, 900);
  };

  return (
    <div className="w-full h-full flex flex-col bg-white overflow-hidden">
      {/* Compact Toolbar ด้านบนสุดของเฟรม */}
      <div className="shrink-0 bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white px-3.5 py-2 border-b border-slate-800/30 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-amber-400 text-[#0F2C59] flex items-center justify-center shrink-0 shadow-2xs">
            <PackageCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <h1 className="text-xs sm:text-sm font-extrabold tracking-tight text-white truncate">
              ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0 - กลุ่มงานบริหารทรัพยากร)
            </h1>
            <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/15 text-amber-200 text-[10px] font-bold border border-white/15">
              <Printer className="w-3 h-3" />
              <span>รองรับพิมพ์ใบเบิกพัสดุ A4</span>
              <span>•</span>
              <FileSpreadsheet className="w-3 h-3" />
              <span>ส่งออกรายงาน Google Sheets</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <button
            type="button"
            onClick={handleReloadIframe}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
            title="รีเฟรชข้อมูลจากระบบควบคุมและรายงานพัสดุออนไลน์"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-300 ${isReloading ? 'animate-spin' : ''}`} />
            <span>รีเฟรชข้อมูล (Reload)</span>
          </button>

          <a
            href={ONLINE_INVENTORY_GAS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            title="เปิดในแท็บใหม่เพื่อสั่งพิมพ์ใบเบิกพัสดุขนาด A4 หรือส่งออกรายงาน Google Sheets ได้อย่างสะดวก"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>เปิดในแท็บใหม่ (Open Fullscreen)</span>
          </a>
        </div>
      </div>

      {/* Full-Height Embedded Iframe (ความสูงเต็มหน้าจอ 100vh ลบความสูง Header, ความกว้าง 100%, ไม่มีขอบเส้น Border) */}
      <div className="flex-1 w-full min-h-0 relative bg-white">
        <iframe
          key={iframeReloadKey}
          src={ONLINE_INVENTORY_GAS_URL}
          title="ระบบควบคุมและรายงานพัสดุออนไลน์ (v5.5.0 - กลุ่มงานบริหารทรัพยากร)"
          className="w-full h-full border-0 block"
          allow="clipboard-read; clipboard-write; fullscreen"
        />
      </div>
    </div>
  );
};
