/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โมดูลวิเคราะห์และประมาณการทรัพยากรระบบเซิร์ฟเวอร์ (Server Capacity & Sizing Calculator)
 * สำหรับวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 * ช่วยให้ผู้บริหาร เจ้าหน้าที่ IT และผู้รับจ้างสามารถประเมินสเปค Server, RAM, CPU, Storage, Bandwidth
 * ตามจำนวนผู้ใช้งานจริง (Active Users / Concurrent Users) ทั้งในปัจจุบันและอนาคต พร้อมคำนวณงบประมาณ
 */

import React, { useState, useMemo } from 'react';
import {
  Server,
  Cpu,
  HardDrive,
  Wifi,
  Users,
  Database,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Download,
  Printer,
  ShieldCheck,
  Building2,
  TrendingUp,
  Layers,
  Sparkles,
  Video,
  MessageSquare
} from 'lucide-react';
import type { EnrichedAuthUser } from '../AuthLoginView.tsx';

interface ServerCapacityCalculatorViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const ServerCapacityCalculatorView: React.FC<ServerCapacityCalculatorViewProps> = ({
  currentUser,
  onShowToast
}) => {
  // Access control check
  const [grantedUsers, setGrantedUsers] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('trct_server_calc_granted_users') || '[]');
    } catch {
      return [];
    }
  });

  const [pendingRequests, setPendingRequests] = useState<Array<{ id: string; name: string; position: string; timestamp: string }>>(() => {
    try {
      return JSON.parse(localStorage.getItem('trct_server_calc_pending_requests') || '[]');
    } catch {
      return [];
    }
  });

  const [hasRequested, setHasRequested] = useState<boolean>(false);

  const isAuthorized = useMemo(() => {
    if (!currentUser) return false;
    const roleCode = (currentUser.role_code || '').toUpperCase();
    const fullName = (currentUser.full_name || '').toLowerCase();
    const position = (currentUser.position_title || '').toLowerCase();
    const deptName = (currentUser.department?.name_th || '').toLowerCase();

    const isAdmin1 = roleCode === 'SUPER_ADMIN' || fullName.includes('แอดมิน 1') || fullName.includes('admin 1');
    const isAdmin2 = roleCode === 'ADMIN' || fullName.includes('แอดมิน 2') || fullName.includes('admin 2');
    const isProcurement = deptName.includes('พัสดุ') || fullName.includes('พัสดุ');
    const isFinance = deptName.includes('การเงิน') || fullName.includes('การเงิน');
    const isDirector = position.includes('ผู้อำนวยการ') || position.includes('ผอ.') || position.includes('director') || fullName.includes('ผู้อำนวยการ');

    const isGranted = grantedUsers.includes(currentUser.id) || grantedUsers.includes(currentUser.username) || grantedUsers.includes(currentUser.full_name || '');

    return isAdmin1 || isAdmin2 || isProcurement || isFinance || isDirector || isGranted || roleCode === 'SUPER_ADMIN';
  }, [currentUser, grantedUsers]);

  const isAdmin1User = useMemo(() => {
    if (!currentUser) return false;
    const roleCode = (currentUser.role_code || '').toUpperCase();
    const fullName = (currentUser.full_name || '').toLowerCase();
    return roleCode === 'SUPER_ADMIN' || fullName.includes('แอดมิน 1') || fullName.includes('admin 1');
  }, [currentUser]);

  const handleRequestAccess = () => {
    if (!currentUser) return;
    const newReq = {
      id: currentUser.id || String(Date.now()),
      name: currentUser.full_name || currentUser.username || 'ผู้ใช้งาน',
      position: currentUser.position_title || currentUser.department?.name_th || 'บุคลากร',
      timestamp: new Date().toLocaleString('th-TH')
    };
    const updated = [...pendingRequests.filter(r => r.id !== newReq.id), newReq];
    setPendingRequests(updated);
    localStorage.setItem('trct_server_calc_pending_requests', JSON.stringify(updated));
    setHasRequested(true);
    onShowToast('ส่งคำขอสิทธิ์การเข้าถึงไปยังแอดมิน 1 เรียบร้อยแล้ว กรุณารอนุมัติ', 'success');
  };

  const handleApproveUser = (userId: string) => {
    const updatedGranted = [...new Set([...grantedUsers, userId])];
    setGrantedUsers(updatedGranted);
    localStorage.setItem('trct_server_calc_granted_users', JSON.stringify(updatedGranted));

    const updatedPending = pendingRequests.filter(r => r.id !== userId);
    setPendingRequests(updatedPending);
    localStorage.setItem('trct_server_calc_pending_requests', JSON.stringify(updatedPending));
    onShowToast('อนุมัติสิทธิ์การเข้าถึงโมดูลประมาณการ Server สำเร็จ', 'success');
  };

  const handleRevokeUser = (userId: string) => {
    const updatedGranted = grantedUsers.filter(id => id !== userId);
    setGrantedUsers(updatedGranted);
    localStorage.setItem('trct_server_calc_granted_users', JSON.stringify(updatedGranted));
    onShowToast('เพิกถอนสิทธิ์สำเร็จ', 'success');
  };
  // Input parameters for sizing estimation
  const [concurrentUsers, setConcurrentUsers] = useState<number>(120); // ผู้ใช้งานพร้อมกันสูงสุด (Peak Concurrent)
  const [totalRegisteredUsers, setTotalRegisteredUsers] = useState<number>(650); // ผู้ใช้งานในระบบทั้งหมด (นักศึกษา ครู บุคลากร ผู้บริหาร)
  const [dailyDocumentUploadsGB, setDailyDocumentUploadsGB] = useState<number>(1.5); // ปริมาณเอกสาร/ไฟล์แนบ/รูปภาพ ต่อวัน (GB)
  const [dailyVideoUploadsGB, setDailyVideoUploadsGB] = useState<number>(3.0); // ปริมาณคลิปวิดีโอการเรียนการสอน/กิจกรรม ต่อวัน (GB)
  const [dailyLineArchiveGB, setDailyLineArchiveGB] = useState<number>(1.0); // ปริมาณบันทึกข้อมูลประวัติแชทและรูปภาพจากกลุ่มไลน์/LINE OA ต่อวัน (GB)
  const [retentionYears, setRetentionYears] = useState<number>(5); // ระยะเวลาจัดเก็บข้อมูลสำรอง (ปี)
  const [useCloudSupabase, setUseCloudSupabase] = useState<boolean>(true); // ใช้ Supabase Cloud (Managed DB) หรือไม่
  const [highAvailabilityHA, setHighAvailabilityHA] = useState<boolean>(false); // ทำระบบ High Availability (Failover Cluster)

  // Calculations
  const sizingReport = useMemo(() => {
    // 1. CPU Sizing (vCPU Cores)
    let baseCpu = 2;
    if (concurrentUsers > 50) {
      baseCpu = Math.ceil(2 + (concurrentUsers - 50) / 75);
    }
    if (dailyVideoUploadsGB > 2) baseCpu += 1; // Extra CPU for video encoding/streaming buffer
    if (highAvailabilityHA) baseCpu *= 2;

    // 2. RAM Sizing (GB)
    let baseRamGB = Math.ceil(2 + (concurrentUsers * 35) / 1024 + (useCloudSupabase ? 1 : 3) + (dailyVideoUploadsGB > 2 ? 2 : 0));
    if (highAvailabilityHA) baseRamGB *= 2;

    // 3. Storage Sizing (GB / TB)
    const dbSizeGB = Math.max(15, Math.ceil((totalRegisteredUsers * 2.5 + dailyDocumentUploadsGB * 365 * retentionYears) / 10) / 10);
    const documentStorageGB = Math.round(dailyDocumentUploadsGB * 365 * retentionYears * 10) / 10;
    const videoStorageGB = Math.round(dailyVideoUploadsGB * 365 * retentionYears * 10) / 10;
    const lineArchiveStorageGB = Math.round(dailyLineArchiveGB * 365 * retentionYears * 10) / 10;
    const backupStorageGB = Math.round((dbSizeGB + documentStorageGB + videoStorageGB + lineArchiveStorageGB) * 2 * 10) / 10; // Full + incremental backups
    const totalStorageGB = Math.round((dbSizeGB + documentStorageGB + videoStorageGB + lineArchiveStorageGB + backupStorageGB) * 10) / 10;

    // 4. Bandwidth / Network Throughput (Mbps)
    const peakRequestsPerSec = Math.ceil((concurrentUsers * 8) / 60);
    const videoStreamingBandwidth = Math.ceil(dailyVideoUploadsGB * 0.6);
    const estimatedBandwidthMbps = Math.max(10, Math.ceil((peakRequestsPerSec * 1.2 * 8) / 10) + videoStreamingBandwidth); // Mbps

    // 5. Cost Estimation
    let monthlyServerCost = 1500;
    if (baseCpu <= 2 && baseRamGB <= 4) monthlyServerCost = 1800;
    else if (baseCpu <= 4 && baseRamGB <= 8) monthlyServerCost = 3800;
    else if (baseCpu <= 8 && baseRamGB <= 16) monthlyServerCost = 7500;
    else monthlyServerCost = 14000;

    if (highAvailabilityHA) monthlyServerCost *= 2.1;

    const monthlyStorageCost = Math.ceil(totalStorageGB * 2.5);
    const estimatedMonthlyTotal = monthlyServerCost + (useCloudSupabase ? 0 : monthlyStorageCost);
    const estimatedAnnualTotal = estimatedMonthlyTotal * 12;

    return {
      recommendedCpu: Math.max(2, baseCpu),
      recommendedRamGB: Math.max(4, baseRamGB),
      dbSizeGB,
      documentStorageGB,
      videoStorageGB,
      lineArchiveStorageGB,
      backupStorageGB,
      totalStorageGB,
      peakRequestsPerSec,
      estimatedBandwidthMbps,
      monthlyServerCost,
      monthlyStorageCost,
      estimatedMonthlyTotal,
      estimatedAnnualTotal
    };
  }, [concurrentUsers, totalRegisteredUsers, dailyDocumentUploadsGB, dailyVideoUploadsGB, dailyLineArchiveGB, retentionYears, useCloudSupabase, highAvailabilityHA]);

  const handleExportReport = () => {
    const reportText = `
=== รายงานประมาณการทรัพยากร Server & Infrastructure (Sizing Specification) ===
วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
วันที่ประเมิน: ${new Date().toLocaleDateString('th-TH', { dateStyle: 'full' })}

[1. ตัวแปรและสมมติฐานการใช้งาน (รวมคลิปวิดีโอ & คลังข้อมูลกลุ่มไลน์)]
- ผู้ใช้งานพร้อมกันสูงสุด (Peak Concurrent Users): ${concurrentUsers} คน
- ผู้ใช้งานในระบบทั้งหมด (Total Registered Users): ${totalRegisteredUsers} คน
- ปริมาณเอกสารและภาพถ่ายใหม่ต่อวัน: ${dailyDocumentUploadsGB} GB/วัน
- ปริมาณคลิปวิดีโอบันทึกการเรียนการสอน/กิจกรรมต่อวัน: ${dailyVideoUploadsGB} GB/วัน
- ปริมาณบันทึกประวัติแชทและสื่อจากกลุ่มไลน์ต่างๆ / LINE OA ต่อวัน: ${dailyLineArchiveGB} GB/วัน
- ระยะเวลาจัดเก็บข้อมูลสำรอง (Retention): ${retentionYears} ปี
- สถาปัตยกรรมฐานข้อมูล: ${useCloudSupabase ? 'Supabase Managed Cloud PostgreSQL (แนะนำ)' : 'Self-Hosted PostgreSQL on Server'}
- ระบบสำรองความพร้อมสูง (High Availability / Failover): ${highAvailabilityHA ? 'เปิดใช้งาน (HA Cluster 2 โหนด)' : 'โหนดเดี่ยว (Standard Single Node)'}

[2. สเปค Server แนะนำสำหรับผู้รับจ้าง / จัดซื้อ]
- หน่วยประมวลผล (CPU): อย่างน้อย ${sizingReport.recommendedCpu} vCPU Cores (รองรับการประมวลผลวิดีโอสตรีมมิ่งและระบบฐานข้อมูล)
- หน่วยความจำหลัก (RAM): อย่างน้อย ${sizingReport.recommendedRamGB} GB RAM (DDR4 / DDR5 ECC)
- พื้นที่จัดเก็บข้อมูล (Storage):
  * พื้นที่ฐานข้อมูล (Database SSD): ${sizingReport.dbSizeGB} GB
  * พื้นที่เอกสารและรูปภาพทั่วไป: ${sizingReport.documentStorageGB} GB
  * พื้นที่จัดเก็บคลิปวิดีโอ (Video Streaming Storage): ${sizingReport.videoStorageGB} GB
  * พื้นที่คลังข้อมูลแชทและสื่อจากกลุ่มไลน์ (LINE Archive Storage): ${sizingReport.lineArchiveStorageGB} GB
  * พื้นที่สำรองข้อมูล (Backup & Snapshot): ${sizingReport.backupStorageGB} GB
  * รวมพื้นที่ขั้นต่ำที่ต้องจัดเตรียม: ${sizingReport.totalStorageGB} GB (แนะนำ NVMe SSD ความเร็วสูง)
- ระบบเครือข่าย (Network Bandwidth): รองรับ Peak Throughput และ Video Streaming ${sizingReport.estimatedBandwidthMbps} Mbps หรือสูงกว่า

[3. ประมาณการงบประมาณค่าใช้จ่ายระบบ (Infrastructure Cost)]
- ค่าเช่า Server / Cloud Compute: ~${sizingReport.monthlyServerCost.toLocaleString()} บาท/เดือน
- ค่าพื้นที่จัดเก็บข้อมูล (Storage SSD สำหรับวิดีโอและคลังไลน์): ~${sizingReport.monthlyStorageCost.toLocaleString()} บาท/เดือน
- ประมาณการรวมค่าใช้จ่ายรายเดือน: ~${sizingReport.estimatedMonthlyTotal.toLocaleString()} บาท/เดือน
- ประมาณการงบประมาณรายปี: ~${sizingReport.estimatedAnnualTotal.toLocaleString()} บาท/ปี
================================================================================
    `.trim();

    const blob = new Blob(['\uFEFF' + reportText], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TRCT_MIS_Server_Sizing_Report_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('ส่งออกเอกสารประมาณการสเปค Server เป็นไฟล์ข้อความสำเร็จ', 'success');
  };

  const handleExportExcel = () => {
    const csvContent = [
      ['=== TRCT MIS Server & Infrastructure Sizing Specification ==='],
      ['วันที่ประเมิน', new Date().toLocaleDateString('th-TH', { dateStyle: 'full' })],
      ['วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง', 'สังกัดองค์การบริหารส่วนจังหวัดระยอง'],
      [],
      ['พารามิเตอร์ / ตัวแปรระบบ', 'ค่าที่กำหนด', 'หน่วย'],
      ['ผู้ใช้งานพร้อมกันสูงสุด (Peak Concurrent Users)', concurrentUsers, 'คน'],
      ['ผู้ใช้งานในระบบทั้งหมด (Total Registered Users)', totalRegisteredUsers, 'บัญชี'],
      ['ปริมาณไฟล์เอกสารและภาพถ่ายต่อวัน', dailyDocumentUploadsGB, 'GB/วัน'],
      ['ปริมาณคลิปวิดีโอการสอน/CCTV ต่อวัน', dailyVideoUploadsGB, 'GB/วัน'],
      ['ปริมาณบันทึกกลุ่มไลน์/LINE OA ต่อวัน', dailyLineArchiveGB, 'GB/วัน'],
      ['ระยะเวลาจัดเก็บข้อมูลสำรอง (Retention)', retentionYears, 'ปี'],
      ['รูปแบบฐานข้อมูล', useCloudSupabase ? 'Supabase Cloud PostgreSQL' : 'Self-Hosted PostgreSQL', '-'],
      ['High Availability (HA Cluster)', highAvailabilityHA ? 'เปิดใช้งาน (2 โหนด)' : 'โหนดเดี่ยว', '-'],
      [],
      ['สเปคฮาร์ดแวร์แนะนำ (Hardware Specifications)', 'ค่าแนะนำ', 'หน่วย'],
      ['หน่วยประมวลผล (CPU vCores)', sizingReport.recommendedCpu, 'vCPU Cores'],
      ['หน่วยความจำหลัก (RAM)', sizingReport.recommendedRamGB, 'GB RAM'],
      ['พื้นที่ฐานข้อมูล (Database SSD)', sizingReport.dbSizeGB, 'GB'],
      ['พื้นที่เอกสารและรูปภาพทั่วไป', sizingReport.documentStorageGB, 'GB'],
      ['พื้นที่จัดเก็บคลิปวิดีโอสตรีมมิ่ง', sizingReport.videoStorageGB, 'GB'],
      ['พื้นที่คลังข้อมูลกลุ่มไลน์ / LINE OA', sizingReport.lineArchiveStorageGB, 'GB'],
      ['พื้นที่สำรองข้อมูล (Backup)', sizingReport.backupStorageGB, 'GB'],
      ['รวมพื้นที่จัดเก็บ SSD ทั้งหมด', sizingReport.totalStorageGB, 'GB'],
      ['ความเร็วเครือข่าย (Bandwidth)', sizingReport.estimatedBandwidthMbps, 'Mbps'],
      [],
      ['ประมาณการงบประมาณ (Infrastructure Cost)', 'มูลค่า', 'หน่วย'],
      ['ค่าเช่า Server / Cloud Compute', sizingReport.monthlyServerCost, 'บาท/เดือน'],
      ['ค่าพื้นที่จัดเก็บ Storage', sizingReport.monthlyStorageCost, 'บาท/เดือน'],
      ['รวมงบประมาณรายเดือน', sizingReport.estimatedMonthlyTotal, 'บาท/เดือน'],
      ['รวมงบประมาณรายปี', sizingReport.estimatedAnnualTotal, 'บาท/ปี']
    ]
      .map((e) => e.join('\t'))
      .join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TRCT_MIS_Server_Sizing_Report_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('ส่งออกไฟล์ Excel (.xls) สำเร็จ', 'success');
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/25 relative overflow-hidden print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-md">
              <Server className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold tracking-wide">
                  งานศูนย์เทคโนโลยีสารสนเทศ • IT Infrastructure & Sizing
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-amber-200 border border-white/20 text-[11px] font-mono font-bold">
                  Server Capacity & Cost Estimator v2.5 (Video & LINE Archive)
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                ระบบคำนวณและประมาณการสเปค Server สำหรับผู้รับจ้างและผู้บริหาร
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • กำหนดสเปคฮาร์ดแวร์ CPU, RAM, Storage, วิดีโอ และคลังกลุ่มไลน์ ได้อย่างแม่นยำ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {isAuthorized && (
              <>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  title="ส่งออกเป็นไฟล์ Excel"
                >
                  <Download className="w-4 h-4" />
                  <span>Excel (.xls)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  title="ส่งออกเป็นไฟล์ข้อความ"
                >
                  <Download className="w-4 h-4" />
                  <span>รายงาน (.txt)</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                  title="พิมพ์ / บันทึก PDF"
                >
                  <Printer className="w-4 h-4" />
                  <span className="text-[11px]">PDF</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {!isAuthorized ? (
        <div className="bg-white rounded-3xl border border-amber-200 p-8 shadow-sm text-center max-w-2xl mx-auto space-y-5 my-10">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600 shadow-inner">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-extrabold text-slate-900">
              จำกัดสิทธิ์การเข้าถึงโมดูลประมาณการสเปค Server
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
              โมดูลนี้สงวนสิทธิ์เฉพาะ <span className="font-bold text-[#0F2C59]">แอดมิน 1, แอดมิน 2, งานพัสดุ, งานการเงิน และผู้อำนวยการสถานศึกษา</span> เท่านั้น เพื่อความปลอดภัยของข้อมูลโครงสร้างพื้นฐานวิทยาลัยฯ
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-left space-y-1.5 max-w-md mx-auto">
            <div className="font-bold text-slate-800">ข้อมูลบัญชีผู้ใช้งานปัจจุบันของคุณ:</div>
            <div>• ชื่อ-นามสกุล: <span className="font-semibold text-slate-900">{currentUser?.full_name || currentUser?.username || 'ผู้ใช้งานทั่วไป'}</span></div>
            <div>• ตำแหน่ง/ฝ่าย: <span className="font-semibold text-slate-900">{currentUser?.position_title || currentUser?.department?.name_th || 'ไม่ระบุ'}</span></div>
            <div>• สิทธิ์ปัจจุบัน: <span className="font-semibold text-amber-700">{currentUser?.role_code || 'USER'}</span></div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              disabled={hasRequested}
              onClick={handleRequestAccess}
              className={`w-full sm:w-auto px-6 py-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm transition ${
                hasRequested
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
                  : 'bg-[#0F2C59] hover:bg-[#173A73] text-white cursor-pointer'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{hasRequested ? 'ส่งคำขอสิทธิ์ไปยังแอดมิน 1 แล้ว (รอการอนุมัติ)' : 'ส่งคำขอสิทธิ์การเข้าถึงไปยังแอดมิน 1'}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {isAdmin1User && pendingRequests.length > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-3xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-amber-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                  คำขอสิทธิ์การเข้าถึงโมดูลประมาณการ Server รอการอนุมัติจากแอดมิน 1 ({pendingRequests.length} รายการ)
                </h3>
              </div>
              <div className="space-y-2">
                {pendingRequests.map((req) => (
                  <div key={req.id} className="bg-white rounded-2xl p-3.5 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div>
                      <div className="text-xs font-bold text-slate-900">{req.name} <span className="font-normal text-slate-500">({req.position})</span></div>
                      <div className="text-[11px] text-slate-400 mt-0.5">ขอสิทธิ์เมื่อ: {req.timestamp}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApproveUser(req.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                      >
                        อนุมัติสิทธิ์ (Approve)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Input Sliders & Parameters */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#0F2C59]" />
              กำหนดตัวแปรภาระงาน (Workload Parameters)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ปรับเลื่อนแถบค่าตัวเลขเพื่อให้ระบบคำนวณสเปค Server ที่เหมาะสมโดยอัตโนมัติ
            </p>
          </div>

          {/* 1. Concurrent Users */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-bold text-slate-800">
                ผู้ใช้งานพร้อมกันสูงสุด (Peak Concurrent Users)
              </label>
              <span className="font-mono font-extrabold text-[#0F2C59] text-sm">
                {concurrentUsers} คน
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="1000"
              step="10"
              value={concurrentUsers}
              onChange={(e) => setConcurrentUsers(Number(e.target.value))}
              className="w-full accent-[#0F2C59] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>20 คน (ปกติ)</span>
              <span>500 คน (ช่วงสอบ/ลงทะเบียน)</span>
              <span>1,000 คน (พีคสูงสุด)</span>
            </div>
          </div>

          {/* 2. Total Registered Users */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-bold text-slate-800">
                จำนวนผู้ใช้งานในระบบทั้งหมด (Total Registered Users)
              </label>
              <span className="font-mono font-extrabold text-[#8B1E1E] text-sm">
                {totalRegisteredUsers} บัญชี
              </span>
            </div>
            <input
              type="range"
              min="100"
              max="5000"
              step="50"
              value={totalRegisteredUsers}
              onChange={(e) => setTotalRegisteredUsers(Number(e.target.value))}
              className="w-full accent-[#8B1E1E] cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">
              รวมนักเรียน นักศึกษา ครู บุคลากร และผู้บริหารทั้งหมดในวิทยาลัยฯ
            </p>
          </div>

          {/* 3. Daily Document Uploads */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-bold text-slate-800">
                ปริมาณไฟล์เอกสารและภาพถ่ายใหม่ต่อวัน (GB / วัน)
              </label>
              <span className="font-mono font-extrabold text-teal-700 text-sm">
                {dailyDocumentUploadsGB} GB/วัน
              </span>
            </div>
            <input
              type="range"
              min="0.2"
              max="15"
              step="0.2"
              value={dailyDocumentUploadsGB}
              onChange={(e) => setDailyDocumentUploadsGB(Number(e.target.value))}
              className="w-full accent-teal-700 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">
              เช่น ไฟล์แนบสารบรรณ, รูปภาพกิจกรรม, เอกสารการเรียนการสอน และรายงานพัสดุ
            </p>
          </div>

          {/* 3.1 Daily Video Uploads (คลิปวิดีโอ) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-bold text-slate-800 flex items-center gap-1.5">
                <Video className="w-4 h-4 text-rose-600" />
                <span>คลิปวิดีโอการเรียนการสอน & CCTV ต่อวัน (GB / วัน)</span>
              </label>
              <span className="font-mono font-extrabold text-rose-700 text-sm">
                {dailyVideoUploadsGB} GB/วัน
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="30"
              step="0.5"
              value={dailyVideoUploadsGB}
              onChange={(e) => setDailyVideoUploadsGB(Number(e.target.value))}
              className="w-full accent-rose-600 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">
              วิดีโอบันทึกการสอน 10 สาขา, คลิปกิจกรรมวิทยาลัยฯ และไฟล์บันทึกภาพกล้องวงจรปิด (CCTV Streams)
            </p>
          </div>

          {/* 3.2 Daily LINE Group & LINE OA Archive (บันทึกกลุ่มไลน์) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-bold text-slate-800 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                <span>บันทึกประวัติแชทและสื่อจากกลุ่มไลน์ต่างๆ / LINE OA (GB / วัน)</span>
              </label>
              <span className="font-mono font-extrabold text-emerald-700 text-sm">
                {dailyLineArchiveGB} GB/วัน
              </span>
            </div>
            <input
              type="range"
              min="0.2"
              max="10"
              step="0.2"
              value={dailyLineArchiveGB}
              onChange={(e) => setDailyLineArchiveGB(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500">
              ข้อความแชท, รูปภาพ, ไฟล์ PDF และเอกสารที่ซิงค์จากกลุ่มไลน์งานวิทยาลัยฯ และ LINE OA
            </p>
          </div>

          {/* 4. Retention Years */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="font-bold text-slate-800">
                ระยะเวลาจัดเก็บข้อมูลและสำรองย้อนหลัง (Retention)
              </label>
              <span className="font-mono font-extrabold text-amber-800 text-sm">
                {retentionYears} ปี
              </span>
            </div>
            <select
              value={retentionYears}
              onChange={(e) => setRetentionYears(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value={1}>1 ปี (เหมาะสำหรับระบบทดสอบ)</option>
              <option value={3}>3 ปี (ตามรอบการประเมินสถานศึกษา)</option>
              <option value={5}>5 ปี (แนะนำมาตรฐานราชการทั่วไป)</option>
              <option value={10}>10 ปี (ระยะยาว / ห้ามสูญหาย)</option>
            </select>
          </div>

          {/* 5. Toggles */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={useCloudSupabase}
                onChange={(e) => setUseCloudSupabase(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#0F2C59]"
              />
              <div>
                <div>ใช้บริการ Supabase Cloud (Managed PostgreSQL)</div>
                <div className="text-[11px] text-slate-400 font-normal">
                  ช่วยลดภาระการดูแล Database บนเซิร์ฟเวอร์เอง มีระบบ Backup และ Auto-Scale อัตโนมัติ
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={highAvailabilityHA}
                onChange={(e) => setHighAvailabilityHA(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#8B1E1E]"
              />
              <div>
                <div>เปิดใช้งาน High Availability (HA Failover Cluster)</div>
                <div className="text-[11px] text-slate-400 font-normal">
                  เพิ่มเซิร์ฟเวอร์สำรอง 2 โหนด เพื่อไม่ให้ระบบล่มแม้ฮาร์ดแวร์ตัวใดตัวหนึ่งขัดข้อง (แนะนำสำหรับหน่วยงานราชการ)
                </div>
              </div>
            </label>
          </div>
        </div>

        {/* Right Column: Recommended Specifications & Cost */}
        <div className="lg:col-span-7 space-y-5">
          {/* Sizing Results Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  สเปค Server แนะนำสำหรับส่งมอบให้ผู้รับจ้าง (Hardware Specifications)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  คำนวณจากสูตรสถาปัตยกรรมระบบ Node.js & PostgreSQL ของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                แนะนำใช้งานจริง
              </span>
            </div>

            {/* Spec Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* CPU */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                  <Cpu className="w-4 h-4 text-[#0F2C59]" />
                  <span>หน่วยประมวลผล (CPU vCores)</span>
                </div>
                <div className="text-2xl font-extrabold font-mono text-[#0F2C59] mt-1">
                  อย่างน้อย {sizingReport.recommendedCpu} vCPU Cores
                </div>
                <p className="text-[11px] text-slate-600">
                  รองรับ {concurrentUsers} Concurrent Users ได้อย่างลื่นไหล ไม่หน่วง
                </p>
              </div>

              {/* RAM */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                  <Server className="w-4 h-4 text-[#8B1E1E]" />
                  <span>หน่วยความจำหลัก (RAM)</span>
                </div>
                <div className="text-2xl font-extrabold font-mono text-[#8B1E1E] mt-1">
                  อย่างน้อย {sizingReport.recommendedRamGB} GB RAM
                </div>
                <p className="text-[11px] text-slate-600">
                  เพียงพอสำหรับ Node.js runtime, Caching และฐานข้อมูล
                </p>
              </div>

              {/* Storage */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                  <HardDrive className="w-4 h-4 text-teal-700" />
                  <span>พื้นที่จัดเก็บข้อมูล (Storage SSD)</span>
                </div>
                <div className="text-2xl font-extrabold font-mono text-teal-800 mt-1">
                  รวมขั้นต่ำ {sizingReport.totalStorageGB} GB
                </div>
                <p className="text-[11px] text-slate-600">
                  DB {sizingReport.dbSizeGB} GB + เอกสาร {sizingReport.documentStorageGB} GB + สำรอง {sizingReport.backupStorageGB} GB
                </p>
              </div>

              {/* Network Bandwidth */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                  <Wifi className="w-4 h-4 text-amber-700" />
                  <span>ความเร็วอินเทอร์เน็ต / แบนด์วิดท์</span>
                </div>
                <div className="text-2xl font-extrabold font-mono text-amber-800 mt-1">
                  {sizingReport.estimatedBandwidthMbps} Mbps (Peak)
                </div>
                <p className="text-[11px] text-slate-600">
                  รองรับ ~{sizingReport.peakRequestsPerSec} HTTP Requests ต่อวินาที
                </p>
              </div>
            </div>

            {/* Cost Breakdown */}
            <div className="bg-gradient-to-br from-slate-900 to-[#0F2C59] text-white rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  ประมาณการงบประมาณค่าใช้จ่าย (Cost Estimation)
                </div>
                <span className="px-2.5 py-0.5 rounded bg-white/15 text-white text-[11px] font-mono">
                  อ้างอิงราคามาตรฐาน Cloud & IDC ไทย
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-slate-300">ค่าเช่า Server / Cloud Compute ({sizingReport.recommendedCpu} vCPU / {sizingReport.recommendedRamGB} GB):</div>
                  <div className="text-lg font-extrabold font-mono text-amber-200 mt-0.5">
                    ~{sizingReport.monthlyServerCost.toLocaleString()} บาท / เดือน
                  </div>
                </div>

                <div>
                  <div className="text-slate-300">ค่าบริการพื้นที่จัดเก็บข้อมูล (SSD Storage):</div>
                  <div className="text-lg font-extrabold font-mono text-emerald-300 mt-0.5">
                    ~{useCloudSupabase ? 'รวมในแพ็กเกจ DB แล้ว' : `${sizingReport.monthlyStorageCost.toLocaleString()} บาท / เดือน`}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-300">รวมงบประมาณโดยประมาณ:</div>
                  <div className="text-xl sm:text-2xl font-extrabold font-mono text-white mt-0.5">
                    ~{sizingReport.estimatedMonthlyTotal.toLocaleString()} บาท/เดือน <span className="text-sm font-normal text-slate-300">(~{sizingReport.estimatedAnnualTotal.toLocaleString()} บาท/ปี)</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>คัดลอกสเปคส่งผู้รับจ้าง</span>
                </button>
              </div>
            </div>

            {/* Checklist for Contractor */}
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950 space-y-2">
              <div className="font-extrabold flex items-center gap-1.5 text-[#0F2C59]">
                <ShieldCheck className="w-4 h-4 text-[#0F2C59]" />
                <span>คำแนะนำสำหรับนำไปชี้แจงผู้รับจ้าง (Scope of Work Specification):</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-700 pl-1">
                <li>ระบุให้ผู้รับจ้างจัดเตรียม Server ที่รองรับ Node.js v20+ และ Docker Container / PM2 ได้</li>
                <li>กำหนดให้มีระบบสำรองข้อมูลอัตโนมัติ (Automated Daily Backup) และเก็บประวัติย้อนหลังไม่น้อยกว่า {retentionYears} ปี</li>
                <li>กรณีเชื่อมต่อฐานข้อมูล แนะนำใช้ Supabase Managed PostgreSQL เพื่อความเสถียรสูงสุดตามสถาปัตยกรรมของระบบปัจจุบัน</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
