/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 3D School Campus Map Engine (Three.js + React Three Fiber)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (TRCT)
 * จำลองสถาปัตยกรรมและผังอาคารจริงริมถนนบายพาส 36 และซอย 222 ถนนบายพาส 36
 */

import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  MAIN_GATE_POSITION,
  type CampusBuildingData,
  type CampusPinData,
  type PinCategory
} from './campusMapData.ts';

export type InfraOverlayLayer = 'NONE' | 'ELECTRICAL' | 'NETWORK' | 'SECURITY';

export interface CameraTargetRequest {
  position: [number, number, number];
  lookAt: [number, number, number];
  version: number;
}

export interface CampusScene3DProps {
  buildings: CampusBuildingData[];
  pins: CampusPinData[];
  selectedBuildingId: string | null;
  selectedPinId: string | null;
  navigationPoints: [number, number, number][] | null;
  cameraRequest: CameraTargetRequest;
  infraLayer: InfraOverlayLayer;
  showLabels: boolean;
  isAdminMode: boolean;
  isPlacingPin: boolean;
  onSelectBuilding: (buildingId: string) => void;
  onSelectPin: (pinId: string) => void;
  onPlacePinAt: (position: [number, number, number]) => void;
}

export const OVERVIEW_CAMERA_POS: [number, number, number] = [56, 32, 66];
export const OVERVIEW_LOOK_AT: [number, number, number] = [5, 4, 8];

export const CAMERA_PRESETS: Array<{
  id: string;
  label: string;
  position: [number, number, number];
  lookAt: [number, number, number];
}> = [
  {
    id: 'overview',
    label: 'ภาพรวมวิทยาลัยฯ',
    position: OVERVIEW_CAMERA_POS,
    lookAt: OVERVIEW_LOOK_AT
  },
  {
    id: 'bypass36',
    label: 'มุมถนนบายพาส 36 (ป้ายหน้าวิทยาลัย)',
    position: [4, 7.5, 62],
    lookAt: [5, 8.5, 25]
  },
  {
    id: 'corner222',
    label: 'มุมสี่แยกป้ายรับสมัคร (ตึก 6 ชั้น)',
    position: [48, 7.2, 50],
    lookAt: [10, 9.5, 24]
  },
  {
    id: 'courtyard',
    label: 'มุมซอย 222 (อาคารอำนวยการ-ลานจอดรถ)',
    position: [52, 7.2, 16],
    lookAt: [10, 6.5, 4]
  },
  {
    id: 'sidegate',
    label: 'มุมโค้งซอย 222 (ซุ้มป้ายอิฐส้ม)',
    position: [52, 7.5, -24],
    lookAt: [18, 6.0, -2]
  }
];

let cachedSoftwareGl: boolean | null = null;
function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Microsoft Basic Render/i.test(renderer);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = isSoft;
    return isSoft;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<
  { children: React.ReactNode; onFallback?: () => void },
  WebGLErrorBoundaryState
> {
  state: WebGLErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onFallback?.();
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#0A192F] text-white p-6 text-center">
          <div className="text-lg font-bold text-[#D4AF37]">
            ไม่สามารถเริ่มต้นมุมมอง 3 มิติ (WebGL) บนอุปกรณ์นี้ได้ชั่วคราว
          </div>
          <p className="text-sm text-slate-300 mt-2 max-w-md">
            กรุณาตรวจสอบการเปิดใช้งาน Hardware Acceleration ในเบราว์เซอร์ หรือกดรีเฟรชหน้าเว็บ
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function EnvironmentSetup() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const renderTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = renderTarget.texture;
    return () => {
      scene.environment = null;
      renderTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function CameraRig({
  request,
  isSoftwareGl
}: {
  request: CameraTargetRequest;
  isSoftwareGl: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...request.position));
  const desiredTarget = useRef(new THREE.Vector3(...request.lookAt));
  const isAnimating = useRef(false);
  const lastVersion = useRef(-1);

  useEffect(() => {
    if (request.version !== lastVersion.current) {
      lastVersion.current = request.version;
      desiredPos.current.set(...request.position);
      desiredTarget.current.set(...request.lookAt);
      isAnimating.current = true;
    }
  }, [request]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls || !isAnimating.current) return;
    const clampedDelta = Math.min(delta, 0.05);
    const lambda = 5.5;

    camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPos.current.x, lambda, clampedDelta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPos.current.y, lambda, clampedDelta);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPos.current.z, lambda, clampedDelta);

    controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.current.x, lambda, clampedDelta);
    controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.current.y, lambda, clampedDelta);
    controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.current.z, lambda, clampedDelta);
    controls.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.15 &&
      controls.target.distanceTo(desiredTarget.current) < 0.15
    ) {
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      minDistance={10}
      maxDistance={135}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI / 2.06}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
}

/* ============================================================================
   Procedural CanvasTextures matching real TRCT Street View signage & surfaces
   ============================================================================ */

function createMainSignWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Light grey/white architectural concrete sign panel
    ctx.fillStyle = '#d4d6d9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle vertical panel seam lines
    ctx.strokeStyle = '#b4b8be';
    ctx.lineWidth = 2;
    for (let x = 256; x < canvas.width; x += 256) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }

    // Bottom dark maroon plinth trim
    ctx.fillStyle = '#5c1822';
    ctx.fillRect(0, canvas.height - 16, canvas.width, 16);

    // Two circular emblems centered above the college title (like the real photo)
    const drawEmblem = (cx: number, cy: number, outer: string, inner: string) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fillStyle = outer;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#d4af37';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fillStyle = inner;
      ctx.fill();
    };
    drawEmblem(canvas.width / 2 - 44, 52, '#7c1d24', '#f8fafc');
    drawEmblem(canvas.width / 2 + 44, 52, '#1e3a8a', '#fbbf24');

    // College Thai Name
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 46px Sarabun, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง', canvas.width / 2, 126);

    // College English Subtitle
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 28px Sarabun, sans-serif';
    ctx.fillText('TAKSIN RAYONG COLLEGE OF TECHNOLOGY', canvas.width / 2, 182);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAdmissionBillboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.65, '#e2e8f0');
    grad.addColorStop(1, '#dbeafe');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top college header bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, 62);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px Sarabun, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง', canvas.width / 2, 40);

    // Headline "เปิดรับสมัคร"
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '900 72px Sarabun, sans-serif';
    ctx.fillText('เปิดรับสมัคร', canvas.width / 2, 145);

    ctx.fillStyle = '#7c1d24';
    ctx.font = 'bold 42px Sarabun, sans-serif';
    ctx.fillText('นักเรียน นักศึกษา ปีการศึกษา 2570', canvas.width / 2, 212);

    // Maroon & Navy pill block
    ctx.fillStyle = '#800000';
    ctx.fillRect(140, 245, canvas.width - 280, 68);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Sarabun, sans-serif';
    ctx.fillText('ระดับ ปวช. / ปวส.', canvas.width / 2, 288);

    // Student silhouette badges
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(48, 345, 180, 140);
    ctx.fillStyle = '#7c1d24';
    ctx.fillRect(540, 345, 180, 140);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px Sarabun, sans-serif';
    ctx.fillText('สายอาชีพ สร้างอนาคต', canvas.width / 2, 400);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'bold 22px Sarabun, sans-serif';
    ctx.fillText('038-626-733', canvas.width / 2, 445);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAdminBlueSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px Sarabun, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง', canvas.width / 2, 62);

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 24px Sarabun, sans-serif';
    ctx.fillText('TAKSIN RAYONG COLLEGE OF TECHNOLOGY · อาคารอำนวยการ', canvas.width / 2, 114);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSideEntranceSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Terracotta brick wall pattern
    ctx.fillStyle = '#8b4536';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#6d3326';
    ctx.lineWidth = 3;
    for (let y = 0; y < canvas.height; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
      const offset = (y / 24) % 2 === 0 ? 0 : 28;
      for (let x = offset; x < canvas.width; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 24);
        ctx.stroke();
      }
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px Sarabun, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('วิทยาลัยเทคโนโลยีและอาชีวศึกษา', canvas.width / 2, 145);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 46px Sarabun, sans-serif';
    ctx.fillText('ตากสินระยอง', canvas.width / 2, 210);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 22px Sarabun, sans-serif';
    ctx.fillText('ซอย 222 ถนนบายพาส 36', canvas.width / 2, 275);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCorrugatedMetalTexture(baseColor: string, ribColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 12) {
      ctx.fillStyle = ribColor;
      ctx.fillRect(x, 0, 5, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.anisotropy = 4;
  return tex;
}

function createBypass36RoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Concrete highway surface
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle concrete joint grid
    ctx.strokeStyle = '#8b939f';
    ctx.lineWidth = 2;
    for (let x = 0; x < canvas.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }

    // Yellow median lines & diagonal hatching (like Photo 1)
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, canvas.height / 2 - 14, canvas.width, 4);
    ctx.fillRect(0, canvas.height / 2 + 10, canvas.width, 4);
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    for (let x = 20; x < canvas.width - 180; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, canvas.height / 2 - 12);
      ctx.lineTo(x + 24, canvas.height / 2 + 12);
      ctx.stroke();
    }
    ctx.restore();

    // White edge lines
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 12, canvas.width, 4);
    ctx.fillRect(0, canvas.height - 16, canvas.width, 4);

    // Crosswalk zebra stripes near intersection right
    ctx.fillStyle = '#f8fafc';
    for (let y = 26; y < canvas.height - 26; y += 22) {
      ctx.fillRect(canvas.width - 150, y, 52, 12);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createFootballPitchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const stripeCount = 12;
    const stripeW = canvas.width / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1f7a3d' : '#258a47';
      ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    const pad = 42;
    const pw = canvas.width - pad * 2;
    const ph = canvas.height - pad * 2;
    ctx.strokeRect(pad, pad, pw, ph);
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, pad);
    ctx.lineTo(canvas.width / 2, canvas.height - pad);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(pad, canvas.height / 2 - 125, 130, 250);
    ctx.strokeRect(canvas.width - pad - 130, canvas.height / 2 - 125, 130, 250);
    ctx.strokeRect(pad, canvas.height / 2 - 60, 52, 120);
    ctx.strokeRect(canvas.width - pad - 52, canvas.height / 2 - 60, 52, 120);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createParkingLotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Real poured courtyard concrete look (not black asphalt)
    ctx.fillStyle = '#aba89f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#949188';
    ctx.lineWidth = 2;
    for (let x = 0; x < canvas.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    const bays = 6;
    const startX = 72;
    const endX = canvas.width - 72;
    const step = (endX - startX) / bays;
    for (let i = 0; i <= bays; i++) {
      const bx = startX + i * step;
      ctx.beginPath();
      ctx.moveTo(bx, 34);
      ctx.lineTo(bx, 180);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx, canvas.height - 180);
      ctx.lineTo(bx, canvas.height - 34);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ============================================================================
   Botanical Trees: Palm Row (Bypass 36), Giant Rain Tree, Tropical Side Trees
   ============================================================================ */

const PALM_LOCATIONS: Array<[number, number, number]> = [
  [-6, 38.2, 1.05],
  [-1, 38.2, 1.1],
  [4, 38.2, 1.0],
  [9, 38.2, 1.08],
  [14, 38.2, 0.96],
  [18.5, 38.2, 1.02],
  [-24, 38.2, 0.95]
];

const TROPICAL_TREE_LOCATIONS: Array<[number, number, number]> = [
  // Tall tropical trees along NE Soi 222 corner (Photo 3)
  [34, 24, 1.25],
  [34.5, 19, 1.35],
  [35, 13, 1.15],
  [35, 5, 1.2],
  [33, -17, 1.3],
  [28, -22, 1.25],
  // Rear & West campus perimeter trees
  [-38, 32, 1.15],
  [-41, 18, 1.05],
  [-41, 2, 1.15],
  [-41, -14, 1.1],
  [-41, -30, 1.2],
  [-32, -38, 1.1],
  [6, -42, 1.15],
  [32, -34, 1.15]
];

function PalmTreesRow() {
  return (
    <group>
      {PALM_LOCATIONS.map(([x, z, s], idx) => (
        <group key={`palm-${idx}`} position={[x, 0, z]} scale={[s, s, s]}>
          {/* Slender ringed palm trunk */}
          <mesh position={[0, 3.3, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.24, 6.6, 8]} />
            <meshStandardMaterial color="#78685a" roughness={0.9} />
          </mesh>
          {/* Fan-palm frond crown */}
          {[0, 1, 2, 3, 4, 5].map((fi) => {
            const angle = (fi / 6) * Math.PI * 2 + idx * 0.4;
            return (
              <mesh
                key={`frond-${fi}`}
                position={[Math.cos(angle) * 0.9, 6.5, Math.sin(angle) * 0.9]}
                rotation={[0.45 * Math.sin(angle), angle, -0.45 * Math.cos(angle)]}
                castShadow
              >
                <coneGeometry args={[0.65, 2.1, 5]} />
                <meshStandardMaterial color={fi % 2 === 0 ? '#2e6f3a' : '#3d8247'} roughness={0.82} />
              </mesh>
            );
          })}
          <mesh position={[0, 6.85, 0]} castShadow>
            <dodecahedronGeometry args={[1.05, 0]} />
            <meshStandardMaterial color="#34753f" roughness={0.82} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function GiantRainTree() {
  // Iconic massive spreading Rain Tree (ต้นจามจุรี) at SE intersection corner behind billboard
  return (
    <group position={[24.5, 0, 34]}>
      <mesh position={[0, 2.8, 0]} castShadow>
        <cylinderGeometry args={[0.45, 0.72, 5.6, 10]} />
        <meshStandardMaterial color="#4e392d" roughness={0.92} />
      </mesh>
      {/* Spreading major limbs */}
      {[
        [-1.8, 5.8, 0.8, 0.4, 0.55],
        [1.9, 6.1, -0.6, -0.35, -0.5],
        [0.4, 6.2, 1.9, 0.5, -0.2]
      ].map(([bx, by, bz, rx, rz], idx) => (
        <mesh key={`limb-${idx}`} position={[bx, by, bz]} rotation={[rx, 0, rz]} castShadow>
          <cylinderGeometry args={[0.18, 0.34, 4.4, 8]} />
          <meshStandardMaterial color="#574134" roughness={0.9} />
        </mesh>
      ))}
      {/* Wide umbrella-shaped green Rain Tree canopy */}
      {[
        [0, 8.6, 0, 4.8, 2.2, 4.4, '#2d6a38'],
        [-2.8, 7.6, 1.6, 3.2, 1.9, 3.0, '#367c42'],
        [2.9, 7.8, -1.2, 3.3, 1.9, 3.2, '#2a6234'],
        [1.2, 8.1, 2.4, 3.0, 1.8, 2.9, '#3a8447']
      ].map(([cx, cy, cz, sx, sy, sz, col], idx) => (
        <mesh
          key={`rt-canopy-${idx}`}
          position={[cx as number, cy as number, cz as number]}
          scale={[sx as number, sy as number, sz as number]}
          castShadow
        >
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={col as string} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function InstancedCampusTrees() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyBottomRef = useRef<THREE.InstancedMesh>(null);
  const canopyTopRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const greenA = new THREE.Color('#2c6b39');
    const greenB = new THREE.Color('#3a7d44');

    TROPICAL_TREE_LOCATIONS.forEach(([x, z, s], idx) => {
      dummy.position.set(x, 2.2 * s, z);
      dummy.scale.set(s, s * 1.6, s);
      dummy.rotation.y = (idx * 0.7) % Math.PI;
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 4.9 * s, z);
      dummy.scale.set(s * 1.15, s * 1.3, s * 1.15);
      dummy.updateMatrix();
      canopyBottomRef.current?.setMatrixAt(idx, dummy.matrix);
      canopyBottomRef.current?.setColorAt(idx, idx % 2 === 0 ? greenA : greenB);

      dummy.position.set(x, 6.4 * s, z);
      dummy.scale.set(s * 0.85, s * 1.0, s * 0.85);
      dummy.updateMatrix();
      canopyTopRef.current?.setMatrixAt(idx, dummy.matrix);
      canopyTopRef.current?.setColorAt(idx, idx % 2 === 0 ? greenB : greenA);
    });

    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (canopyBottomRef.current) {
      canopyBottomRef.current.instanceMatrix.needsUpdate = true;
      if (canopyBottomRef.current.instanceColor) canopyBottomRef.current.instanceColor.needsUpdate = true;
    }
    if (canopyTopRef.current) {
      canopyTopRef.current.instanceMatrix.needsUpdate = true;
      if (canopyTopRef.current.instanceColor) canopyTopRef.current.instanceColor.needsUpdate = true;
    }
  }, []);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, TROPICAL_TREE_LOCATIONS.length]} castShadow>
        <cylinderGeometry args={[0.2, 0.34, 2.8, 8]} />
        <meshStandardMaterial color="#5c4033" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={canopyBottomRef} args={[undefined, undefined, TROPICAL_TREE_LOCATIONS.length]} castShadow>
        <dodecahedronGeometry args={[1.6, 1]} />
        <meshStandardMaterial roughness={0.84} />
      </instancedMesh>
      <instancedMesh ref={canopyTopRef} args={[undefined, undefined, TROPICAL_TREE_LOCATIONS.length]} castShadow>
        <dodecahedronGeometry args={[1.3, 1]} />
        <meshStandardMaterial roughness={0.82} />
      </instancedMesh>
    </group>
  );
}

/* ============================================================================
   Instanced Black Iron Picket Fence along Side Street (Soi 222)
   ============================================================================ */

function InstancedSoi222BlackFence() {
  const picketRef = useRef<THREE.InstancedMesh>(null);
  const postRef = useRef<THREE.InstancedMesh>(null);

  // Fence runs along x = +38 from z = -5 to z = +41 (approx 46m)
  const picketCount = 115;
  const postCount = 14;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    for (let i = 0; i < picketCount; i++) {
      const z = -4.5 + i * 0.4;
      dummy.position.set(38, 1.9, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      picketRef.current?.setMatrixAt(i, dummy.matrix);
    }
    for (let j = 0; j < postCount; j++) {
      const z = -4.5 + j * 3.5;
      dummy.position.set(38, 1.95, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postRef.current?.setMatrixAt(j, dummy.matrix);
    }
    if (picketRef.current) picketRef.current.instanceMatrix.needsUpdate = true;
    if (postRef.current) postRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      {/* Low white concrete base wall */}
      <mesh position={[38, 0.52, 18.2]} castShadow receiveShadow>
        <boxGeometry args={[0.45, 1.04, 46.2]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.82} />
      </mesh>
      {/* Top horizontal black steel rails */}
      <mesh position={[38, 2.75, 18.2]}>
        <boxGeometry args={[0.1, 0.08, 46]} />
        <meshStandardMaterial color="#18181b" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[38, 1.25, 18.2]}>
        <boxGeometry args={[0.1, 0.08, 46]} />
        <meshStandardMaterial color="#18181b" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Vertical black steel pickets */}
      <instancedMesh ref={picketRef} args={[undefined, undefined, picketCount]} castShadow>
        <boxGeometry args={[0.05, 1.85, 0.05]} />
        <meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.45} />
      </instancedMesh>
      {/* Square black posts */}
      <instancedMesh ref={postRef} args={[undefined, undefined, postCount]} castShadow>
        <boxGeometry args={[0.16, 2.0, 0.16]} />
        <meshStandardMaterial color="#111827" metalness={0.5} roughness={0.38} />
      </instancedMesh>
      {/* Trimmed green/gold hedge shrubs inside the black fence (Photos 2 & 4) */}
      <mesh position={[37.1, 0.55, 22]} castShadow>
        <boxGeometry args={[0.9, 1.05, 36]} />
        <meshStandardMaterial color="#3b6e34" roughness={0.9} />
      </mesh>
    </group>
  );
}

/* ============================================================================
   Campus Terrain, Concrete Courtyard, Bypass Road 36 & Soi 222 Streetscape
   ============================================================================ */

interface RoadSegment {
  x: number;
  z: number;
  w: number;
  d: number;
}

const INTERNAL_CONCRETE_ROADS: RoadSegment[] = [
  // Main Gate driveway entering along west side of 6-storey bld-edu1
  { x: -16, z: 30, w: 6.2, d: 24 },
  // Central concrete courtyard connecting L-buildings, parking lot, and Admin
  { x: 9, z: 9, w: 34, d: 22 },
  // Drive from courtyard to Side Entrance (Soi 222)
  { x: 27, z: -8, w: 18, d: 6.2 }
];

function CampusTerrainAndRoads({
  isPlacingPin,
  onPlacePinAt
}: {
  isPlacingPin: boolean;
  onPlacePinAt: (pos: [number, number, number]) => void;
}) {
  const mainSignTexture = useMemo(() => createMainSignWallTexture(), []);
  const billboardTexture = useMemo(() => createAdmissionBillboardTexture(), []);
  const bypassRoadTexture = useMemo(() => createBypass36RoadTexture(), []);
  const sideSignTexture = useMemo(() => createSideEntranceSignTexture(), []);

  useEffect(() => {
    return () => {
      mainSignTexture.dispose();
      billboardTexture.dispose();
      bypassRoadTexture.dispose();
      sideSignTexture.dispose();
    };
  }, [mainSignTexture, billboardTexture, bypassRoadTexture, sideSignTexture]);

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    if (!isPlacingPin) return;
    e.stopPropagation();
    const pt = e.point;
    onPlacePinAt([Number(pt.x.toFixed(2)), 0, Number(pt.z.toFixed(2))]);
  };

  return (
    <group>
      {/* Surrounding Rayong landscape horizon */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <planeGeometry args={[460, 460]} />
        <meshStandardMaterial color="#8ba382" roughness={0.96} />
      </mesh>

      {/* Main TRCT Campus Parcel */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, -2]}
        receiveShadow
        onClick={handleGroundClick}
      >
        <planeGeometry args={[102, 102]} />
        <meshStandardMaterial color="#67865b" roughness={0.92} />
      </mesh>

      {/* Bypass Road 36 (ถนนบายพาส 36) running E-W in front of college */}
      <mesh position={[0, 0.04, 49.5]} receiveShadow>
        <boxGeometry args={[136, 0.08, 12.5]} />
        <meshStandardMaterial map={bypassRoadTexture} roughness={0.86} />
      </mesh>
      {/* Green roadside grass verge along Bypass 36 */}
      <mesh position={[0, 0.02, 42.8]} receiveShadow>
        <boxGeometry args={[124, 0.04, 2.2]} />
        <meshStandardMaterial color="#4f7942" roughness={0.94} />
      </mesh>

      {/* Side Street: 222 Bypass 36 (ซอย 222 ด้านข้างตะวันออก) */}
      <mesh position={[44, 0.04, 15]} receiveShadow>
        <boxGeometry args={[10.5, 0.08, 80]} />
        <meshStandardMaterial color="#aeb3ba" roughness={0.88} />
      </mesh>
      {/* Curved NE bend of Soi 222 (Photo 3) */}
      <mesh position={[35, 0.04, -30]} rotation={[0, 0.42, 0]} receiveShadow>
        <boxGeometry args={[10.5, 0.08, 28]} />
        <meshStandardMaterial color="#aeb3ba" roughness={0.88} />
      </mesh>

      {/* Intersection Traffic Signal Pole & Highway Streetlamps (Photo 1) */}
      <group position={[39.5, 0, 43.2]}>
        <mesh position={[0, 3.6, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 7.2, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[-2.2, 6.8, 0]} castShadow>
          <boxGeometry args={[4.8, 0.16, 0.16]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[-3.2, 6.2, 0]}>
          <boxGeometry args={[0.45, 1.15, 0.35]} />
          <meshStandardMaterial color="#18181b" />
        </mesh>
        <mesh position={[-3.2, 6.5, 0.19]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[-3.2, 6.2, 0.19]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[-3.2, 5.9, 0.19]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.8} />
        </mesh>
      </group>

      {/* Internal Concrete Courtyard & Campus Driveways */}
      {INTERNAL_CONCRETE_ROADS.map((seg, i) => (
        <mesh key={`road-${i}`} position={[seg.x, 0.04, seg.z]} receiveShadow>
          <boxGeometry args={[seg.w, 0.08, seg.d]} />
          <meshStandardMaterial color="#b4b1a9" roughness={0.88} />
        </mesh>
      ))}

      {/* Back & West Perimeter Walls */}
      <mesh position={[0, 0.75, -49]} castShadow receiveShadow>
        <boxGeometry args={[96, 1.5, 0.5]} />
        <meshStandardMaterial color="#e5e2db" roughness={0.85} />
      </mesh>
      <mesh position={[-48, 0.75, -3.5]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 1.5, 91]} />
        <meshStandardMaterial color="#e5e2db" roughness={0.85} />
      </mesh>

      {/* =====================================================================
          FRONT PERIMETER FENCE & ICONIC SIGN WALL ALONG BYPASS 36 (z = +41.6)
          Matches Photo 1: Maroon pillars + white wall + main sign wall + sliding steel gate
          ===================================================================== */}
      <group position={[0, 0, 41.6]}>
        {/* Left wall segment (west of main gate) */}
        <mesh position={[-34.5, 0.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[25, 1.8, 0.45]} />
          <meshStandardMaterial color="#eef0f2" roughness={0.82} />
        </mesh>
        {/* Wall connecting gate to main sign */}
        <mesh position={[-7.8, 0.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.8, 1.8, 0.45]} />
          <meshStandardMaterial color="#eef0f2" roughness={0.82} />
        </mesh>
        {/* Wall right of main sign up to corner */}
        <mesh position={[26.2, 0.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[23.6, 1.8, 0.45]} />
          <meshStandardMaterial color="#eef0f2" roughness={0.82} />
        </mesh>

        {/* Maroon vertical brick pillars along Bypass 36 wall */}
        {[-46, -40, -34, -28, -22, -10.6, -5.2, 16.5, 22, 27.5, 33, 38].map((px, idx) => (
          <group key={`front-pillar-${idx}`} position={[px, 0, 0]}>
            <mesh position={[0, 1.18, 0]} castShadow>
              <boxGeometry args={[0.68, 2.36, 0.68]} />
              <meshStandardMaterial color="#6b1d28" roughness={0.75} />
            </mesh>
            <mesh position={[0, 2.42, 0]}>
              <boxGeometry args={[0.8, 0.14, 0.8]} />
              <meshStandardMaterial color="#d6d3d1" roughness={0.7} />
            </mesh>
          </group>
        ))}

        {/* LONG MAIN COLLEGE SIGN WALL ("วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง") */}
        <group position={[5.8, 0, 0]}>
          {/* Main wall core */}
          <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[18.8, 2.9, 0.85]} />
            <meshStandardMaterial color="#d4d6d9" roughness={0.68} />
          </mesh>
          {/* Maroon end blocks (Photo 1) */}
          <mesh position={[-9.7, 1.45, 0]} castShadow>
            <boxGeometry args={[1.1, 2.95, 0.98]} />
            <meshStandardMaterial color="#6b1d28" roughness={0.7} />
          </mesh>
          <mesh position={[9.7, 1.45, 0]} castShadow>
            <boxGeometry args={[1.1, 2.95, 0.98]} />
            <meshStandardMaterial color="#6b1d28" roughness={0.7} />
          </mesh>
          {/* Signboard Texture Front & Back */}
          <mesh position={[0, 1.45, 0.44]}>
            <planeGeometry args={[18.2, 2.75]} />
            <meshStandardMaterial map={mainSignTexture} roughness={0.48} />
          </mesh>
          <mesh position={[0, 1.45, -0.44]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[18.2, 2.75]} />
            <meshStandardMaterial map={mainSignTexture} roughness={0.48} />
          </mesh>
        </group>

        {/* Main Sliding Metal Gate (left of sign wall at x = MAIN_GATE_POSITION[0] = -16) */}
        <group position={[MAIN_GATE_POSITION[0], 0, 0]}>
          {[-4.8, 4.8].map((gx, gi) => (
            <mesh key={`mg-post-${gi}`} position={[gx, 1.25, 0]} castShadow>
              <boxGeometry args={[0.75, 2.5, 0.75]} />
              <meshStandardMaterial color="#6b1d28" roughness={0.7} />
            </mesh>
          ))}
          {/* Sliding silver-grey steel picket gate slightly open */}
          <mesh position={[-1.4, 1.0, 0.08]} castShadow>
            <boxGeometry args={[6.2, 1.9, 0.1]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.35} />
          </mesh>
          {/* Security guardhouse just inside gate */}
          <group position={[-6.4, 0, -2.2]}>
            <mesh position={[0, 1.15, 0]} castShadow>
              <boxGeometry args={[2.0, 2.3, 2.2]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.75} />
            </mesh>
            <mesh position={[0, 2.4, 0]} castShadow>
              <boxGeometry args={[2.4, 0.3, 2.6]} />
              <meshStandardMaterial color="#6b1d28" roughness={0.6} />
            </mesh>
          </group>
        </group>
      </group>

      {/* =====================================================================
          CORNER ADMISSION BILLBOARD (Photos 1 & 2) at SE Corner [33.5, 0, 38]
          ===================================================================== */}
      <group position={[33.5, 0, 38]} rotation={[0, Math.PI / 5.5, 0]}>
        {/* Steel support posts */}
        {[-2.2, 2.2].map((bx, i) => (
          <mesh key={`bb-post-${i}`} position={[bx, 2.8, -0.15]} castShadow>
            <cylinderGeometry args={[0.14, 0.16, 5.6, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.35} />
          </mesh>
        ))}
        {/* Steel frame */}
        <mesh position={[0, 3.6, 0]} castShadow>
          <boxGeometry args={[6.4, 4.1, 0.25]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.4} />
        </mesh>
        {/* Billboard graphic */}
        <mesh position={[0, 3.6, 0.14]}>
          <planeGeometry args={[6.1, 3.85]} />
          <meshStandardMaterial map={billboardTexture} roughness={0.4} />
        </mesh>
        <mesh position={[0, 3.6, -0.14]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[6.1, 3.85]} />
          <meshStandardMaterial map={billboardTexture} roughness={0.4} />
        </mesh>
      </group>

      {/* =====================================================================
          SOI 222 BLACK IRON FENCE + GEOMETRIC BRICK SIDE SIGN (Photos 2, 3, 4)
          ===================================================================== */}
      <InstancedSoi222BlackFence />

      {/* Side Entrance Geometric White & Terracotta Brick Monument (Photo 3) */}
      <group position={[37.8, 0, -10]} rotation={[0, -0.18, 0]}>
        {/* Terracotta brick sign wall */}
        <mesh position={[0, 1.55, 2.5]} castShadow receiveShadow>
          <boxGeometry args={[0.8, 3.1, 6.2]} />
          <meshStandardMaterial color="#8b4536" roughness={0.78} />
        </mesh>
        <mesh position={[0.42, 1.55, 2.5]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[6.0, 2.9]} />
          <meshStandardMaterial map={sideSignTexture} roughness={0.65} />
        </mesh>
        {/* White geometric concrete portal frames */}
        <mesh position={[0.1, 1.85, -1.6]} castShadow>
          <boxGeometry args={[1.1, 3.7, 2.2]} />
          <meshStandardMaterial color="#eef0f2" roughness={0.75} />
        </mesh>
        <mesh position={[0.1, 1.95, 6.3]} castShadow>
          <boxGeometry args={[1.1, 3.9, 1.6]} />
          <meshStandardMaterial color="#eef0f2" roughness={0.75} />
        </mesh>
      </group>

      {/* =====================================================================
          CEREMONIAL FLAGPOLES IN FRONT OF ADMIN BUILDING
          ===================================================================== */}
      <group position={[15, 0, 5.2]}>
        {[-1.4, 0, 1.4].map((fx, idx) => (
          <group key={`fp-${idx}`} position={[fx, 0, 0]}>
            <mesh position={[0, 4.6, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.09, 9.2, 8]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.65} roughness={0.28} />
            </mesh>
            <mesh position={[0.55, 8.6 - idx * 0.15, 0]}>
              <boxGeometry args={[1.05, 0.65, 0.04]} />
              <meshStandardMaterial
                color={idx === 1 ? '#1d4ed8' : idx === 0 ? '#dc2626' : '#f8fafc'}
                roughness={0.7}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Botanical Trees */}
      <PalmTreesRow />
      <GiantRainTree />
      <InstancedCampusTrees />
    </group>
  );
}

/* ============================================================================
   Reusable Building Subcomponents (Windows, AC Units, Arched & Gable Roofs)
   ============================================================================ */

function RealisticWindowRow({
  span,
  floors,
  offset,
  axis,
  yStart = 2.0,
  floorHeight = 3.0,
  includeAcUnits = false
}: {
  span: number;
  floors: number;
  offset: number;
  axis: 'x' | 'z';
  yStart?: number;
  floorHeight?: number;
  includeAcUnits?: boolean;
}) {
  const cols = Math.max(3, Math.floor((span - 2.4) / 2.6));
  const step = (span - 3.0) / Math.max(1, cols - 1);
  const start = -(span - 3.0) / 2;

  return (
    <group>
      {Array.from({ length: floors }).map((_, fi) =>
        Array.from({ length: cols }).map((__, ci) => {
          const along = cols === 1 ? 0 : start + ci * step;
          const y = yStart + fi * floorHeight;
          const pos: [number, number, number] =
            axis === 'z' ? [along, y, offset] : [offset, y, along];
          const winSize: [number, number, number] =
            axis === 'z' ? [1.7, 1.45, 0.12] : [0.12, 1.45, 1.7];
          const acOffset = offset > 0 ? offset + 0.28 : offset - 0.28;
          const acPos: [number, number, number] =
            axis === 'z'
              ? [along + 0.55, y - 0.55, acOffset]
              : [acOffset, y - 0.55, along + 0.55];

          return (
            <group key={`w-${axis}-${fi}-${ci}`}>
              <mesh position={pos}>
                <boxGeometry args={winSize} />
                <meshStandardMaterial color="#111827" metalness={0.55} roughness={0.18} />
              </mesh>
              {includeAcUnits && fi >= 1 && ci % 2 === 0 && (
                <mesh position={acPos} castShadow>
                  <boxGeometry args={[0.42, 0.36, 0.24]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
                </mesh>
              )}
            </group>
          );
        })
      )}
    </group>
  );
}

function CurvedTerracottaRoof({
  width,
  depth,
  baseY,
  archHeight = 2.0,
  alongZ = false
}: {
  width: number;
  depth: number;
  baseY: number;
  archHeight?: number;
  alongZ?: boolean;
}) {
  const roofGeo = useMemo(() => {
    const span = alongZ ? width : depth;
    const len = alongZ ? depth : width;
    const half = span / 2 + 0.55;
    const shape = new THREE.Shape();
    shape.moveTo(-half, 0);
    shape.quadraticCurveTo(0, archHeight * 1.45, half, 0);
    shape.lineTo(half, -0.25);
    shape.quadraticCurveTo(0, archHeight * 1.45 - 0.28, -half, -0.25);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: len + 0.8,
      bevelEnabled: false,
      curveSegments: 16
    });
    geo.translate(0, 0, -(len + 0.8) / 2);
    return geo;
  }, [width, depth, archHeight, alongZ]);

  useEffect(() => {
    return () => {
      roofGeo.dispose();
    };
  }, [roofGeo]);

  return (
    <mesh
      geometry={roofGeo}
      position={[0, baseY, 0]}
      rotation={[0, alongZ ? 0 : Math.PI / 2, 0]}
      castShadow
    >
      <meshStandardMaterial color="#b44637" roughness={0.58} metalness={0.15} />
    </mesh>
  );
}

function AdminGableRoof({ width, depth, baseY }: { width: number; depth: number; baseY: number }) {
  const gableGeo = useMemo(() => {
    const halfD = depth / 2 + 0.85;
    const peakH = 3.5;
    const shape = new THREE.Shape();
    shape.moveTo(-halfD, 0);
    shape.lineTo(0, peakH);
    shape.lineTo(halfD, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width + 1.4,
      bevelEnabled: false
    });
    geo.translate(0, 0, -(width + 1.4) / 2);
    return geo;
  }, [width, depth]);

  useEffect(() => {
    return () => {
      gableGeo.dispose();
    };
  }, [gableGeo]);

  return (
    <mesh geometry={gableGeo} position={[0, baseY, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
      <meshStandardMaterial color="#b84435" roughness={0.62} metalness={0.12} />
    </mesh>
  );
}

/**
 * สะพานเชื่อมชั้น 2 โครงสร้างสีดำ + หลังคาสีแดง เชื่อมระหว่างอาคารเรียน 2 (6 ชั้น) และอาคารอำนวยการ (4 ชั้น)
 */
function SkybridgeConnector3D({
  onSelectSkybridge
}: {
  onSelectSkybridge: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  const spanLength = 9.0; // Connects x = -5.0 (ACADEMIC_2) to x = +3.5 (ADMIN)
  const bridgeWidth = 3.6;

  const redRoofGeo = useMemo(() => {
    const halfW = bridgeWidth / 2 + 0.55;
    const peakH = 1.35;
    const shape = new THREE.Shape();
    shape.moveTo(-halfW, 0);
    shape.lineTo(0, peakH);
    shape.lineTo(halfW, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: spanLength + 0.4,
      bevelEnabled: false
    });
    geo.translate(0, 0, -(spanLength + 0.4) / 2);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      redRoofGeo.dispose();
    };
  }, [redRoofGeo]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = 'pointer';
      return () => {
        document.body.style.cursor = 'auto';
      };
    }
    return undefined;
  }, [hovered]);

  return (
    <group
      position={[-0.75, 0, -1.0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectSkybridge();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Supporting Black Steel Columns anchored to courtyard */}
      {[-3.1, 3.1].map((px, i) =>
        [-bridgeWidth / 2 + 0.25, bridgeWidth / 2 - 0.25].map((pz, j) => (
          <group key={`sb-col-${i}-${j}`} position={[px, 0, pz]}>
            <mesh position={[0, 1.55, 0]} castShadow>
              <boxGeometry args={[0.26, 3.1, 0.26]} />
              <meshStandardMaterial color="#18181b" metalness={0.55} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.15, 0]} receiveShadow>
              <boxGeometry args={[0.45, 0.3, 0.45]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.85} />
            </mesh>
          </group>
        ))
      )}

      {/* Black Structural Steel Underside Girder & 2F Deck */}
      <mesh position={[0, 3.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[spanLength, 0.44, bridgeWidth]} />
        <meshStandardMaterial color="#18181b" metalness={0.5} roughness={0.45} />
      </mesh>

      {/* Walkable Interior Floor Surface (2nd floor level y=3.45) */}
      <mesh position={[0, 3.47, 0]} receiveShadow>
        <boxGeometry args={[spanLength - 0.1, 0.08, bridgeWidth - 0.35]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
      </mesh>

      {/* Black Side Balustrade Walls (+Z and -Z faces) */}
      {[-bridgeWidth / 2 + 0.12, bridgeWidth / 2 - 0.12].map((pz, idx) => (
        <group key={`sb-side-${idx}`} position={[0, 0, pz]}>
          {/* Solid lower black safety wall */}
          <mesh position={[0, 4.02, 0]} castShadow>
            <boxGeometry args={[spanLength, 1.12, 0.18]} />
            <meshStandardMaterial color={hovered ? '#27272a' : '#18181b'} metalness={0.45} roughness={0.45} />
          </mesh>
          {/* Upper black steel eave beam */}
          <mesh position={[0, 5.95, 0]} castShadow>
            <boxGeometry args={[spanLength + 0.2, 0.24, 0.24]} />
            <meshStandardMaterial color="#111827" metalness={0.5} roughness={0.4} />
          </mesh>
          {/* Vertical black steel mullions along walkway */}
          {[-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6].map((mx, mi) => (
            <mesh key={`sb-mull-${mi}`} position={[mx, 5.2, 0]} castShadow>
              <boxGeometry args={[0.14, 1.45, 0.14]} />
              <meshStandardMaterial color="#18181b" metalness={0.5} roughness={0.4} />
            </mesh>
          ))}
          {/* Subtle tinted glass upper rail */}
          <mesh position={[0, 5.15, 0]}>
            <boxGeometry args={[spanLength - 0.3, 1.15, 0.05]} />
            <meshStandardMaterial color="#0f172a" transparent opacity={0.28} metalness={0.6} roughness={0.15} />
          </mesh>
        </group>
      ))}

      {/* Building Entrance Portal Frames at both 2nd-floor connections */}
      {[-spanLength / 2 + 0.15, spanLength / 2 - 0.15].map((ex, idx) => (
        <mesh key={`sb-portal-${idx}`} position={[ex, 4.7, 0]}>
          <boxGeometry args={[0.25, 2.5, bridgeWidth - 0.4]} />
          <meshStandardMaterial color="#111827" roughness={0.6} />
        </mesh>
      ))}

      {/* Red Pitched Roof (หลังคาสีแดง) spanning entire skybridge */}
      <mesh geometry={redRoofGeo} position={[0, 6.07, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <meshStandardMaterial color="#c0392b" roughness={0.55} metalness={0.14} />
      </mesh>
    </group>
  );
}

/* ============================================================================
   Main Campus Building Mesh Switcher
   ============================================================================ */

function CampusBuildingMesh({
  building,
  isSelected,
  infraLayer,
  showLabels,
  onSelect
}: {
  building: CampusBuildingData;
  isSelected: boolean;
  infraLayer: InfraOverlayLayer;
  showLabels: boolean;
  onSelect: (id: string) => void;
}) {
  const [hovered, setHovered] = useState(false);

  const footballTex = useMemo(
    () => (building.visualType === 'FOOTBALL' ? createFootballPitchTexture() : null),
    [building.visualType]
  );
  const parkingTex = useMemo(
    () => (building.visualType === 'PARKING' ? createParkingLotTexture() : null),
    [building.visualType]
  );
  const adminSignTex = useMemo(
    () => (building.visualType === 'ADMIN' ? createAdminBlueSignTexture() : null),
    [building.visualType]
  );
  const charcoalCorrugatedTex = useMemo(
    () =>
      building.visualType === 'LIBRARY'
        ? createCorrugatedMetalTexture('#2e363e', '#20262d')
        : null,
    [building.visualType]
  );

  useEffect(() => {
    return () => {
      footballTex?.dispose();
      parkingTex?.dispose();
      adminSignTex?.dispose();
      charcoalCorrugatedTex?.dispose();
    };
  }, [footballTex, parkingTex, adminSignTex, charcoalCorrugatedTex]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = 'pointer';
      return () => {
        document.body.style.cursor = 'auto';
      };
    }
    return undefined;
  }, [hovered]);

  const [w, h, d] = building.size;
  const activeHighlight = isSelected || hovered;

  const infraBadgeText = useMemo(() => {
    if (infraLayer === 'ELECTRICAL') return `⚡ ${building.electricalLoadKw} kW`;
    if (infraLayer === 'NETWORK') return `📶 ${building.wifiApCount} AP`;
    if (infraLayer === 'SECURITY') return `📹 ${building.cctvCount} CCTV`;
    return null;
  }, [infraLayer, building]);

  const availableRooms = useMemo(
    () => building.floors.reduce((acc, fl) => acc + fl.rooms.filter((r) => r.status === 'AVAILABLE').length, 0),
    [building.floors]
  );
  const totalRooms = useMemo(
    () => building.floors.reduce((acc, fl) => acc + fl.rooms.length, 0),
    [building.floors]
  );

  return (
    <group
      position={building.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(building.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Selection / Hover Gold Ground Ring */}
      {activeHighlight && (
        <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.56, Math.max(w, d) * 0.61, 48]} />
          <meshStandardMaterial
            color={isSelected ? '#D4AF37' : '#ffffff'}
            emissive={isSelected ? '#D4AF37' : '#ffffff'}
            emissiveIntensity={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* ===================================================================
          ADMIN BUILDING — 4-Storey Elongated Sky-Blue & White with Terracotta Gable Roof
          + Semi-Circular Cantilevered Corner Balcony (Photos 3 & 4)
          =================================================================== */}
      {building.visualType === 'ADMIN' && (
        <group>
          {/* Base concrete plinth */}
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 1.0, 0.5, d + 1.0]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
          </mesh>
          {/* 4-storey off-white elongated body */}
          <mesh position={[0, 6.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 12.1, d]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.78} />
          </mesh>
          {/* Vivid Sky-Blue Horizontal Floor Fascia Bands (Floors 2, 3, 4 & Eave Trim) */}
          {[3.4, 6.4, 9.4, 12.4].map((by, i) => (
            <mesh key={`admin-blue-band-${i}`} position={[0, by, 0]} castShadow>
              <boxGeometry args={[w + 0.55, 0.62, d + 0.55]} />
              <meshStandardMaterial color="#38bdf8" roughness={0.55} />
            </mesh>
          ))}
          {/* Long Deep-Blue College Signboard across 2nd floor courtyard front (+z) */}
          <mesh position={[-1.0, 4.95, d / 2 + 0.34]}>
            <planeGeometry args={[w * 0.68, 1.35]} />
            <meshStandardMaterial map={adminSignTex} roughness={0.45} />
          </mesh>
          {/* Large Terracotta-Red Pitched Gable Roof */}
          <AdminGableRoof width={w} depth={d} baseY={12.7} />
          {/* Iconic Semi-Circular Cantilevered Corner Balcony on +x/+z corner */}
          <group position={[w / 2 - 0.6, 0, d / 2 - 0.6]}>
            <mesh position={[0, 9.45, 0]} castShadow>
              <cylinderGeometry args={[2.35, 2.35, 0.9, 24]} />
              <meshStandardMaterial color="#38bdf8" roughness={0.55} />
            </mesh>
            <mesh position={[0, 10.35, 0]}>
              <cylinderGeometry args={[2.05, 2.05, 1.35, 24]} />
              <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.2} />
            </mesh>
            <mesh position={[0, 11.5, 0]} castShadow>
              <cylinderGeometry args={[1.4, 2.55, 0.85, 24]} />
              <meshStandardMaterial color="#b84435" roughness={0.58} />
            </mesh>
          </group>
          {/* 4-floor dark aluminum window grids */}
          <RealisticWindowRow span={w} floors={4} offset={d / 2 + 0.05} axis="z" yStart={1.9} floorHeight={3.0} />
          <RealisticWindowRow span={w} floors={4} offset={-d / 2 - 0.05} axis="z" yStart={1.9} floorHeight={3.0} />
        </group>
      )}

      {/* ===================================================================
          ACADEMIC_1 & ACADEMIC_2 — 6-Storey Grey & White Complex (L-Shape)
          Deep Cantilevered Horizontal Floor Ledges + AC Condensers + Curved Red Roof
          =================================================================== */}
      {(building.visualType === 'ACADEMIC_1' || building.visualType === 'ACADEMIC_2') && (
        <group>
          {/* Ground floor plinth */}
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.8, 0.5, d + 0.8]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          {/* 6-storey light-grey concrete structural body */}
          <mesh position={[0, 9.6, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 18.7, d]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.78} />
          </mesh>
          {/* Wrap-around cantilevered white concrete sunshade slabs for all 6 storeys */}
          {[3.4, 6.4, 9.4, 12.4, 15.4, 18.5].map((fy, idx) => (
            <mesh key={`ledge-${idx}`} position={[0, fy, 0]} castShadow receiveShadow>
              <boxGeometry args={[w + 1.2, 0.28, d + 1.2]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.72} />
            </mesh>
          ))}
          {/* Rooftop parapet & Curved Terracotta-Red Metal Roof (Photos 2 & 4) */}
          <mesh position={[0, 19.2, 0]} castShadow>
            <boxGeometry args={[w + 0.4, 0.9, d + 0.4]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
          </mesh>
          <CurvedTerracottaRoof
            width={w}
            depth={d}
            baseY={19.65}
            archHeight={1.8}
            alongZ={building.visualType === 'ACADEMIC_2'}
          />
          {/* Window grids + AC condenser units on all 4 facades */}
          <RealisticWindowRow
            span={w}
            floors={6}
            offset={d / 2 + 0.05}
            axis="z"
            yStart={1.9}
            floorHeight={3.0}
            includeAcUnits
          />
          <RealisticWindowRow
            span={w}
            floors={6}
            offset={-d / 2 - 0.05}
            axis="z"
            yStart={1.9}
            floorHeight={3.0}
            includeAcUnits
          />
          <RealisticWindowRow
            span={d}
            floors={6}
            offset={w / 2 + 0.05}
            axis="x"
            yStart={1.9}
            floorHeight={3.0}
            includeAcUnits
          />
          <RealisticWindowRow
            span={d}
            floors={6}
            offset={-w / 2 - 0.05}
            axis="x"
            yStart={1.9}
            floorHeight={3.0}
          />
        </group>
      )}

      {/* ===================================================================
          LIBRARY — Dark Charcoal/Black Vertical Corrugated Modern Hall (Photos 3 & 4)
          =================================================================== */}
      {building.visualType === 'LIBRARY' && (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.7, 0.5, d + 0.7]} />
            <meshStandardMaterial color="#64748b" roughness={0.85} />
          </mesh>
          {/* Main sleek dark charcoal corrugated box */}
          <mesh position={[0, h / 2 + 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h - 0.3, d]} />
            <meshStandardMaterial
              map={charcoalCorrugatedTex}
              color="#333b44"
              metalness={0.42}
              roughness={0.52}
            />
          </mesh>
          {/* Upper horizontal dark ventilation louver band (visible in Photo 4) */}
          <mesh position={[0, h * 0.62, 0]}>
            <boxGeometry args={[w + 0.14, 1.35, d * 0.72]} />
            <meshStandardMaterial color="#181c20" metalness={0.5} roughness={0.45} />
          </mesh>
          {/* Glass lobby entrance facing courtyard */}
          <mesh position={[-w / 2 - 0.06, 2.1, 0]}>
            <boxGeometry args={[0.14, 3.6, d * 0.55]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.18} />
          </mesh>
          {/* Clean dark roof coping trim */}
          <mesh position={[0, h + 0.15, 0]} castShadow>
            <boxGeometry args={[w + 0.35, 0.28, d + 0.35]} />
            <meshStandardMaterial color="#1f2937" metalness={0.45} roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* ===================================================================
          WORKSHOP — Industrial Technical Bays
          =================================================================== */}
      {building.visualType === 'WORKSHOP' && (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 1.0, 0.5, d + 1.0]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h - 1.2, d]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.75} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <boxGeometry args={[w + 0.12, 2.2, d + 0.12]} />
            <meshStandardMaterial color="#6b1d28" roughness={0.65} />
          </mesh>
          {[-d * 0.24, d * 0.24].map((rz, idx) => (
            <mesh key={`ws-roof-${idx}`} position={[0, h - 0.1, rz]} castShadow>
              <boxGeometry args={[w + 0.7, 1.1, d * 0.48]} />
              <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.3} />
            </mesh>
          ))}
          {[-4, 0, 4].map((dz, idx) => (
            <mesh key={`shutter-${idx}`} position={[w / 2 + 0.08, 2.1, dz]}>
              <boxGeometry args={[0.16, 3.6, 2.8]} />
              <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.4} />
            </mesh>
          ))}
          {[-5, 0, 5].map((vx, idx) => (
            <mesh key={`vent-${idx}`} position={[vx, h + 0.75, 0]} castShadow>
              <cylinderGeometry args={[0.45, 0.55, 1.0, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* ===================================================================
          CANTEEN — Open-Air Pavilion with Terracotta Roof (Photo 3 right edge)
          =================================================================== */}
      {building.visualType === 'CANTEEN' && (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 1.0, 0.5, d + 1.0]} />
            <meshStandardMaterial color="#e7e5e4" roughness={0.85} />
          </mesh>
          {[-w / 2 + 0.8, 0, w / 2 - 0.8].map((cx, i) =>
            [-d / 2 + 0.8, d / 2 - 0.8].map((cz, j) => (
              <mesh key={`c-col-${i}-${j}`} position={[cx, 2.2, cz]} castShadow>
                <cylinderGeometry args={[0.24, 0.28, 4.0, 10]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
              </mesh>
            ))
          )}
          <mesh position={[2.2, 1.75, 0]} castShadow>
            <boxGeometry args={[w * 0.42, 2.9, d * 0.62]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.72} />
          </mesh>
          <AdminGableRoof width={w} depth={d} baseY={4.2} />
        </group>
      )}

      {/* ===================================================================
          FOOTBALL STADIUM
          =================================================================== */}
      {building.visualType === 'FOOTBALL' && (
        <group>
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[w, 0.16, d]} />
            <meshStandardMaterial color="#8f2d2d" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.18, 0]} receiveShadow>
            <boxGeometry args={[w - 3.6, 0.08, d - 3.6]} />
            <meshStandardMaterial map={footballTex} roughness={0.85} />
          </mesh>
          {[-1, 1].map((dir) => (
            <group key={`goal-${dir}`} position={[dir * ((w - 4.4) / 2), 0.25, 0]}>
              <mesh position={[0, 0.85, -1.6]}>
                <cylinderGeometry args={[0.07, 0.07, 1.7, 8]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
              <mesh position={[0, 0.85, 1.6]}>
                <cylinderGeometry args={[0.07, 0.07, 1.7, 8]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
              <mesh position={[0, 1.7, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.07, 0.07, 3.25, 8]} />
                <meshStandardMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}
          <group position={[0, 0, d / 2 + 1.1]}>
            <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.65, 1.0, 2.1]} />
              <meshStandardMaterial color="#0A192F" roughness={0.75} />
            </mesh>
            <mesh position={[0, 1.2, 0.45]} castShadow>
              <boxGeometry args={[w * 0.65, 0.9, 1.1]} />
              <meshStandardMaterial color="#800000" roughness={0.7} />
            </mesh>
          </group>
          {[
            [-w / 2 + 0.6, -d / 2 + 0.6],
            [w / 2 - 0.6, -d / 2 + 0.6],
            [-w / 2 + 0.6, d / 2 - 0.6],
            [w / 2 - 0.6, d / 2 - 0.6]
          ].map(([fx, fz], idx) => (
            <group key={`flood-${idx}`} position={[fx, 0, fz]}>
              <mesh position={[0, 3.2, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.22, 6.4, 8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
              </mesh>
              <mesh position={[0, 6.4, 0]}>
                <boxGeometry args={[1.1, 0.45, 0.45]} />
                <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={0.4} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* ===================================================================
          PARKING LOT — Open Concrete Courtyard Parking (No Carport Tents)
          =================================================================== */}
      {building.visualType === 'PARKING' && (
        <group>
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[w, 0.16, d]} />
            <meshStandardMaterial map={parkingTex} roughness={0.9} />
          </mesh>

          {/* Parked College Vans & Vehicles in open parking bays */}
          {[
            [4.5, -4.2, '#f8fafc', true],
            [4.5, 0, '#e2e8f0', true],
            [4.5, 4.2, '#f1f5f9', false],
            [-3.2, -3.0, '#f8fafc', false],
            [-3.2, 1.5, '#cbd5e1', true]
          ].map(([cx, cz, col, isVan], idx) => (
            <group key={`van-${idx}`} position={[cx as number, 0.18, cz as number]}>
              <mesh position={[0, isVan ? 0.8 : 0.5, 0]} castShadow>
                <boxGeometry args={[3.4, isVan ? 1.45 : 0.85, 1.75]} />
                <meshStandardMaterial color={col as string} metalness={0.28} roughness={0.38} />
              </mesh>
              <mesh position={[isVan ? -0.4 : -0.2, isVan ? 1.05 : 0.95, 0]}>
                <boxGeometry args={[isVan ? 2.5 : 1.5, 0.55, 1.62]} />
                <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.2} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Floating Campus Building / Infrastructure Label */}
      {showLabels && (
        <Html
          position={[
            0,
            building.visualType === 'FOOTBALL' || building.visualType === 'PARKING'
              ? 4.8
              : h + 3.2,
            0
          ]}
          center
          distanceFactor={52}
          zIndexRange={[10, 0]}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(building.id);
            }}
            className={`px-2.5 py-1 rounded-lg border text-left shadow-md transition whitespace-nowrap select-none ${
              isSelected
                ? 'bg-[#800000] text-white border-[#D4AF37] ring-2 ring-[#D4AF37]/60'
                : 'bg-[#0A192F] text-white border-[#D4AF37]/70 hover:bg-[#800000]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold leading-tight">
              <span className="text-[#D4AF37]">{building.code}</span>
              <span>{building.shortName}</span>
            </div>
            <div className="text-[10px] text-slate-200 leading-tight mt-0.5">
              {infraBadgeText ? infraBadgeText : `ว่าง ${availableRooms}/${totalRooms} ห้อง`}
            </div>
          </button>
        </Html>
      )}
    </group>
  );
}

function NavigationPath3D({ points }: { points: [number, number, number][] }) {
  const moverRef = useRef<THREE.Mesh>(null);

  const { curve, tubeGeo } = useMemo(() => {
    const vectors = points.map((p) => new THREE.Vector3(p[0], Math.max(0.42, p[1]), p[2]));
    const c = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.12);
    const geo = new THREE.TubeGeometry(c, Math.max(32, vectors.length * 16), 0.34, 10, false);
    return { curve: c, tubeGeo: geo };
  }, [points]);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  useFrame((state) => {
    if (!moverRef.current) return;
    const t = (state.clock.getElapsedTime() * 0.24) % 1;
    const pos = curve.getPointAt(t);
    moverRef.current.position.set(pos.x, pos.y + 0.55, pos.z);
  });

  const endPt = points[points.length - 1];

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          color="#D4AF37"
          emissive="#D4AF37"
          emissiveIntensity={0.65}
          roughness={0.25}
          metalness={0.4}
        />
      </mesh>
      <mesh ref={moverRef} castShadow>
        <sphereGeometry args={[0.62, 18, 18]} />
        <meshStandardMaterial
          color="#800000"
          emissive="#D4AF37"
          emissiveIntensity={0.9}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[MAIN_GATE_POSITION[0], 0.16, MAIN_GATE_POSITION[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.1, 1.55, 28]} />
        <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.6} side={THREE.DoubleSide} />
      </mesh>
      {endPt && (
        <group position={[endPt[0], Math.max(0.18, endPt[1] - 0.1), endPt[2]]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.15, 1.75, 32]} />
            <meshStandardMaterial color="#800000" emissive="#D4AF37" emissiveIntensity={0.75} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <coneGeometry args={[0.55, 1.4, 12]} />
            <meshStandardMaterial color="#800000" emissive="#D4AF37" emissiveIntensity={0.5} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function getPinColor(category: PinCategory): string {
  switch (category) {
    case 'ENTRANCE':
      return '#0A192F';
    case 'SAFETY':
      return '#dc2626';
    case 'PARKING':
      return '#475569';
    case 'SERVICE':
      return '#800000';
    case 'CUSTOM':
    default:
      return '#D4AF37';
  }
}

function CampusPinsLayer({
  pins,
  selectedPinId,
  showLabels,
  isAdminMode,
  onSelectPin
}: {
  pins: CampusPinData[];
  selectedPinId: string | null;
  showLabels: boolean;
  isAdminMode: boolean;
  onSelectPin: (id: string) => void;
}) {
  return (
    <group>
      {pins.map((pin) => {
        const selected = pin.id === selectedPinId;
        const color = getPinColor(pin.category);
        const baseY = Math.max(0, pin.position[1]);
        return (
          <group
            key={pin.id}
            position={[pin.position[0], baseY, pin.position[2]]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectPin(pin.id);
            }}
          >
            <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.55, 0.9, 24]} />
              <meshStandardMaterial
                color={selected ? '#D4AF37' : color}
                emissive={selected ? '#D4AF37' : color}
                emissiveIntensity={0.5}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 1.65, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.12, 3.1, 10]} />
              <meshStandardMaterial color="#0A192F" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0, 3.4, 0]} castShadow>
              <octahedronGeometry args={[0.68, 0]} />
              <meshStandardMaterial
                color={color}
                emissive={selected ? '#D4AF37' : color}
                emissiveIntensity={selected ? 0.65 : 0.25}
                roughness={0.35}
                metalness={0.3}
              />
            </mesh>
            {(showLabels || selected || isAdminMode) && (
              <Html position={[0, 4.4, 0]} center distanceFactor={46} zIndexRange={[10, 0]}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPin(pin.id);
                  }}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap shadow ${
                    selected
                      ? 'bg-[#D4AF37] text-[#0A192F] border-[#800000]'
                      : 'bg-white text-[#0A192F] border-[#D4AF37]'
                  }`}
                >
                  📍 {pin.title}
                </button>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

export const CampusScene3D: React.FC<CampusScene3DProps> = ({
  buildings,
  pins,
  selectedBuildingId,
  selectedPinId,
  navigationPoints,
  cameraRequest,
  infraLayer,
  showLabels,
  isAdminMode,
  isPlacingPin,
  onSelectBuilding,
  onSelectPin,
  onPlacePinAt
}) => {
  const [contextLost, setContextLost] = useState(false);
  const [isSoftwareGl] = useState(() => detectSoftwareWebGL());

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0A192F] text-white p-6 text-center">
        <div className="text-base font-bold text-[#D4AF37]">
          บริบทการแสดงผล 3 มิติถูกพักชั่วคราว (WebGL Context Lost)
        </div>
        <button
          type="button"
          onClick={() => setContextLost(false)}
          className="mt-4 px-4 py-2 rounded-lg bg-[#800000] text-white text-sm font-bold border border-[#D4AF37]"
        >
          โหลดฉากแผนที่ 3 มิติใหม่
        </button>
      </div>
    );
  }

  return (
    <SceneErrorBoundary>
      <div
        className={`w-full h-full relative ${isPlacingPin ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
      >
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 1.75]}
          camera={{ position: OVERVIEW_CAMERA_POS, fov: 44, near: 0.5, far: 380 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.02;
            const handleLost = (ev: Event) => {
              ev.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => {
              setContextLost(false);
            };
            gl.domElement.addEventListener('webglcontextlost', handleLost, false);
            gl.domElement.addEventListener('webglcontextrestored', handleRestored, false);
          }}
        >
          <color attach="background" args={['#dbe6f2']} />
          <fog attach="fog" args={['#dbe6f2', 110, 270]} />

          <EnvironmentSetup />
          <CameraRig request={cameraRequest} isSoftwareGl={isSoftwareGl} />

          {/* Outdoor Daylight Rig matching Rayong sunny-overcast photography */}
          <hemisphereLight args={['#d8ebff', '#626f5d', 0.72]} />
          <directionalLight
            position={[54, 72, 48]}
            intensity={1.68}
            color="#fff7ea"
            castShadow={!isSoftwareGl}
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-65}
            shadow-camera-right={65}
            shadow-camera-top={65}
            shadow-camera-bottom={-65}
            shadow-camera-near={10}
            shadow-camera-far={200}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-44, 26, -38]} intensity={0.48} color="#bed8f8" />

          {!isSoftwareGl && (
            <ContactShadows position={[0, 0.01, 0]} opacity={0.22} scale={115} blur={2.2} far={16} />
          )}

          <CampusTerrainAndRoads isPlacingPin={isPlacingPin} onPlacePinAt={onPlacePinAt} />

          {buildings.map((building) => (
            <CampusBuildingMesh
              key={building.id}
              building={building}
              isSelected={building.id === selectedBuildingId}
              infraLayer={infraLayer}
              showLabels={showLabels}
              onSelect={onSelectBuilding}
            />
          ))}

          {/* 2nd-Floor Black Steel & Red-Roof Skybridge connecting ACADEMIC_2 and ADMIN */}
          <SkybridgeConnector3D onSelectSkybridge={() => onSelectPin('pin-skybridge')} />

          <CampusPinsLayer
            pins={pins}
            selectedPinId={selectedPinId}
            showLabels={showLabels}
            isAdminMode={isAdminMode}
            onSelectPin={onSelectPin}
          />

          {navigationPoints && navigationPoints.length >= 2 && (
            <NavigationPath3D points={navigationPoints} />
          )}
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
};
