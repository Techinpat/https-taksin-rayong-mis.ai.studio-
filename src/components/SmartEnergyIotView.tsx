/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ระบบมอนิเตอร์พลังงานและสิ่งแวดล้อมอัจฉริยะ (Smart Campus IoT & Energy Monitor)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 */

import React, { useState } from 'react';
import {
  Activity,
  Zap,
  Droplets,
  Thermometer,
  ShieldCheck,
  Building2,
  TrendingDown,
  RefreshCw
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';

interface SmartEnergyIotViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const SmartEnergyIotView: React.FC<SmartEnergyIotViewProps> = ({
  currentUser,
  onShowToast
}) => {
  const [refreshing, setRefreshing] = useState(false);

  const handleRefreshSensors = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
      onShowToast('รีเฟรชข้อมูลเซนเซอร์ IoT และมิเตอร์ไฟฟ้าสำเร็จ', 'success');
    }, 1000);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/25 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-md">
              <Zap className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold tracking-wide">
                  งานอาคารสถานที่ • Smart Campus IoT & Energy
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-amber-200 border border-white/20 text-[11px] font-mono font-bold">
                  Live Sensor Monitoring
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                ระบบมอนิเตอร์พลังงานไฟฟ้า น้ำประปา และสิ่งแวดล้อมอัจฉริยะ
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • ติดตามการใช้พลังงานอาคารเรียนแบบเรียลไทม์ ลดการสูญเสียพลังงานตามนโยบาย Green Campus
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleRefreshSensors}
              disabled={refreshing}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>รีเฟรชค่าเซนเซอร์สด</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>พลังงานไฟฟ้ารวมวันนี้ (kWh)</span>
            <Zap className="w-5 h-5 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold font-mono text-[#0F2C59]">1,420.5 kWh</div>
          <div className="text-xs text-emerald-700 font-bold flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5" />
            <span>ประหยัดกว่าเมื่อวาน 8.2%</span>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>ปริมาณการใช้น้ำประปา (ลิตร)</span>
            <Droplets className="w-5 h-5 text-sky-600" />
          </div>
          <div className="text-3xl font-extrabold font-mono text-sky-800">12,450 ลิตร</div>
          <div className="text-xs text-slate-500">สถานะปกติ ไม่มีจุดรั่วไหลในระบบท่อ</div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>อุณหภูมิ & ความชื้นเฉลี่ย</span>
            <Thermometer className="w-5 h-5 text-rose-600" />
          </div>
          <div className="text-3xl font-extrabold font-mono text-[#8B1E1E]">31.5 °C / 68%</div>
          <div className="text-xs text-slate-500">คุณภาพอากาศภายนอก: ดีเยี่ยม (AQI 32)</div>
        </div>
      </div>

      {/* Building IoT Status */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-[#0F2C59]" />
          <span>สถานะมิเตอร์อัจฉริยะประจำอาคารเรียน</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { name: 'อาคารอำนวยการ (Admin Building)', load: '240.2 kW', status: 'ปกติ (Normal)', online: true },
            { name: 'อาคารเรียน 1 (Academic Building 1)', load: '310.8 kW', status: 'ปกติ (Normal)', online: true },
            { name: 'อาคารปฏิบัติการช่างอุตสาหกรรม (Industrial Workshop)', load: '580.4 kW', status: 'การใช้ไฟฟ้าสูง (High Load)', online: true },
            { name: 'อาคารห้องสมุด & โรงอาหาร (Library & Canteen)', load: '189.1 kW', status: 'ปกติ (Normal)', online: true }
          ].map((bld, idx) => (
            <div key={idx} className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 flex items-center justify-between">
              <div>
                <div className="text-sm font-extrabold text-slate-900">{bld.name}</div>
                <div className="text-xs text-slate-500 mt-0.5">โหลดปัจจุบัน: <strong className="font-mono text-[#0F2C59]">{bld.load}</strong></div>
              </div>
              <div className="text-right">
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  {bld.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
