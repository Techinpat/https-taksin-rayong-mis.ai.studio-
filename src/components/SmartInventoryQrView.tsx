/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบตรวจสอบและบริหารพัสดุด้วย QR Code / RFID (Smart Inventory & Asset Tracking)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 */

import React, { useState } from 'react';
import {
  HardDrive,
  QrCode,
  Scan,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Tag,
  Printer
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

interface SmartInventoryQrViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

interface AssetItem {
  id: string;
  assetCode: string;
  itemName: string;
  category: string;
  location: string;
  status: 'NORMAL' | 'BORROWED' | 'MAINTENANCE';
  holder: string;
  qrCodeUrl: string;
}

const INITIAL_ASSETS: AssetItem[] = [
  { id: 'ast-1', assetCode: 'TRCT-IT-68-001', itemName: 'MacBook Pro 16" M3 Max', category: 'คอมพิวเตอร์และไอที', location: 'อาคารปฏิบัติการ IT ห้อง 302', status: 'NORMAL', holder: 'ศูนย์เทคโนโลยีสารสนเทศ', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=TRCT-IT-68-001' },
  { id: 'ast-2', assetCode: 'TRCT-MCH-68-014', itemName: 'เครื่องกลึง CNC ประจำห้องปฏิบัติการช่างกล', category: 'เครื่องมือช่างอุตสาหกรรม', location: 'อาคารปฏิบัติการช่างอุตสาหกรรม', status: 'NORMAL', holder: 'แผนกวิชาช่างกลโรงงาน', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=TRCT-MCH-68-014' },
  { id: 'ast-3', assetCode: 'TRCT-LIB-68-088', itemName: 'เครื่องสแกน RFID Security Gate', category: 'อุปกรณ์ห้องสมุด', location: 'ห้องสมุดวิทยาลัยฯ', status: 'NORMAL', holder: 'งานห้องสมุด', qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=TRCT-LIB-68-088' }
];

export const SmartInventoryQrView: React.FC<SmartInventoryQrViewProps> = ({
  currentUser,
  onShowToast
}) => {
  const [assets, setAssets] = useState<AssetItem[]>(INITIAL_ASSETS);
  const [searchQuery, setSearchQuery] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<AssetItem | null>(null);

  const filteredAssets = assets.filter(
    (a) =>
      a.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.assetCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.location.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSimulateScan = () => {
    setScanning(true);
    setTimeout(() => {
      const randomAst = assets[Math.floor(Math.random() * assets.length)];
      setScanResult(randomAst);
      setScanning(false);
      onShowToast(`สแกน QR Code/RFID สำเร็จ: ${randomAst.itemName}`, 'success');
    }, 1200);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/25 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-md">
              <QrCode className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold tracking-wide">
                  งานพัสดุและสินทรัพย์ • Smart Inventory & Asset Tracking
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-amber-200 border border-white/20 text-[11px] font-mono font-bold">
                  QR Code & RFID Integration
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                ระบบตรวจสอบและบริหารพัสดุด้วย QR Code / RFID ประจำปี
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • สแกนตรวจนับครุภัณฑ์ ตรวจสอบสถานะ และพิมพ์ป้ายบาร์โค้ดได้ทันที
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleSimulateScan}
              disabled={scanning}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Scan className={`w-4 h-4 ${scanning ? 'animate-pulse' : ''}`} />
              <span>{scanning ? 'กำลังสแกน...' : 'จำลองสแกน QR / RFID'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scan Result Alert if scanned */}
      {scanResult && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0 shadow-sm">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-emerald-800 uppercase tracking-wide">ผลการสแกนอุปกรณ์ล่าสุด (Scan Verified)</div>
              <div className="text-base font-extrabold text-slate-900 mt-0.5">{scanResult.itemName} <span className="font-mono text-emerald-700 text-sm">({scanResult.assetCode})</span></div>
              <div className="text-xs text-slate-600 mt-0.5">📍 ตำแหน่ง: {scanResult.location} • ผู้ถือครอง: {scanResult.holder}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScanResult(null)}
            className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer self-start sm:self-center"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      )}

      {/* Main Asset Table / Grid */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="ค้นหาชื่อครุภัณฑ์, รหัสรหัสทรัพย์สิน, หรือห้อง..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[#0F2C59]"
            />
          </div>
          <div className="text-xs text-slate-500 font-semibold">
            ครุภัณฑ์ในระบบทั้งหมด <span className="font-bold text-[#0F2C59]">{filteredAssets.length}</span> รายการ
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {filteredAssets.map((ast) => (
            <div key={ast.id} className="bg-slate-50 rounded-2xl p-5 border border-slate-200/80 space-y-4 hover:shadow-md transition">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="px-2.5 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-mono font-extrabold">
                    {ast.assetCode}
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-1.5">{ast.itemName}</h3>
                  <p className="text-xs text-slate-500">{ast.category}</p>
                </div>
                <img
                  src={ast.qrCodeUrl}
                  alt={`QR Code for ${ast.assetCode}`}
                  className="w-16 h-16 rounded-xl border border-slate-200 bg-white p-1 shrink-0 shadow-2xs"
                />
              </div>

              <div className="space-y-1.5 text-xs pt-2 border-t border-slate-200/60">
                <div className="flex items-center gap-2 text-slate-700">
                  <Building2 className="w-3.5 h-3.5 text-[#0F2C59] shrink-0" />
                  <span className="font-semibold">{ast.location}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600">
                  <Tag className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>ผู้รับผิดชอบ: {ast.holder}</span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  สภาพปกติพร้อมใช้งาน
                </span>
                <button
                  type="button"
                  onClick={() => onShowToast(`พิมพ์ป้ายบาร์โค้ด QR สำหรับครุภัณฑ์ ${ast.assetCode} สำเร็จ`, 'success')}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>พิมพ์ป้าย</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
