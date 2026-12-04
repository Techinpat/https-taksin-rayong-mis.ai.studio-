/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 3D School Campus Map Engine (Three.js + React Three Fiber)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (TRCT)
 * โทนสีหลัก: เลือดหมู (#800000), น้ำเงินเข้ม (#0A192F), ทอง (#D4AF37)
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

export const OVERVIEW_CAMERA_POS: [number, number, number] = [38, 42, 68];
export const OVERVIEW_LOOK_AT: [number, number, number] = [0, 0, 4];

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
      minDistance={12}
      maxDistance={125}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI / 2.12}
      onStart={() => {
        isAnimating.current = false;
      }}
    />
  );
}

function createGateSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0A192F';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

    ctx.fillStyle = '#800000';
    ctx.fillRect(22, 22, canvas.width - 44, 24);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 42px Sarabun, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง', canvas.width / 2, 92);

    ctx.fillStyle = '#D4AF37';
    ctx.font = 'bold 26px Sarabun, sans-serif';
    ctx.fillText('TAKSIN RAYONG COLLEGE OF TECHNOLOGY AND VOCATIONAL EDUCATION (TRCT)', canvas.width / 2, 144);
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
    // Mowed striped turf
    const stripeCount = 12;
    const stripeW = canvas.width / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1f7a3d' : '#258a47';
      ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
    }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;

    // Outer touchline
    const pad = 42;
    const pw = canvas.width - pad * 2;
    const ph = canvas.height - pad * 2;
    ctx.strokeRect(pad, pad, pw, ph);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, pad);
    ctx.lineTo(canvas.width / 2, canvas.height - pad);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 74, 0, Math.PI * 2);
    ctx.stroke();

    // Penalty areas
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
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle aggregate texture dots
    ctx.fillStyle = '#3f4f66';
    for (let x = 8; x < canvas.width; x += 28) {
      for (let y = 8; y < canvas.height; y += 28) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Parking bay lines (top & bottom rows)
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    const bays = 8;
    const startX = 64;
    const endX = canvas.width - 64;
    const step = (endX - startX) / bays;

    for (let i = 0; i <= bays; i++) {
      const bx = startX + i * step;
      // Top row
      ctx.beginPath();
      ctx.moveTo(bx, 34);
      ctx.lineTo(bx, 175);
      ctx.stroke();
      // Bottom row
      ctx.beginPath();
      ctx.moveTo(bx, canvas.height - 175);
      ctx.lineTo(bx, canvas.height - 34);
      ctx.stroke();
    }

    // Yellow lane separator
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 4;
    ctx.setLineDash([22, 16]);
    ctx.beginPath();
    ctx.moveTo(40, canvas.height / 2);
    ctx.lineTo(canvas.width - 40, canvas.height / 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const TREE_LOCATIONS: Array<[number, number, number]> = [
  [-12, 34, 1.05],
  [11, 34, 1.1],
  [-38, 28, 1.15],
  [-39, 18, 0.95],
  [-39, 2, 1.1],
  [-39, -12, 1.0],
  [-39, -28, 1.2],
  [38, 28, 1.1],
  [39, 18, 1.0],
  [39, 0, 1.15],
  [39, -18, 1.05],
  [35, -34, 1.2],
  [-12, 6, 0.9],
  [12, 6, 0.95],
  [-10, -16, 1.05],
  [12, -16, 1.0],
  [-9, 39, 0.95],
  [9, 39, 0.95],
  [-24, 21, 0.9],
  [24, 21, 0.9],
  [-8, -32, 1.1],
  [32, -24, 1.0]
];

function InstancedCampusTrees() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyBottomRef = useRef<THREE.InstancedMesh>(null);
  const canopyTopRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const greenA = new THREE.Color('#2f6f3e');
    const greenB = new THREE.Color('#3d854b');

    TREE_LOCATIONS.forEach(([x, z, s], idx) => {
      dummy.position.set(x, 1.1 * s, z);
      dummy.scale.set(s, s, s);
      dummy.rotation.y = (idx * 0.7) % Math.PI;
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 2.75 * s, z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      canopyBottomRef.current?.setMatrixAt(idx, dummy.matrix);
      canopyBottomRef.current?.setColorAt(idx, idx % 2 === 0 ? greenA : greenB);

      dummy.position.set(x, 3.85 * s, z);
      dummy.scale.set(s * 0.72, s * 0.72, s * 0.72);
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
      <instancedMesh ref={trunkRef} args={[undefined, undefined, TREE_LOCATIONS.length]} castShadow>
        <cylinderGeometry args={[0.22, 0.34, 2.2, 8]} />
        <meshStandardMaterial color="#5c4033" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={canopyBottomRef} args={[undefined, undefined, TREE_LOCATIONS.length]} castShadow>
        <dodecahedronGeometry args={[1.55, 1]} />
        <meshStandardMaterial roughness={0.82} />
      </instancedMesh>
      <instancedMesh ref={canopyTopRef} args={[undefined, undefined, TREE_LOCATIONS.length]} castShadow>
        <dodecahedronGeometry args={[1.25, 1]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </group>
  );
}

interface RoadSegment {
  x: number;
  z: number;
  w: number;
  d: number;
  hasDashX?: boolean;
  hasDashZ?: boolean;
}

const ROAD_SEGMENTS: RoadSegment[] = [
  // Main north-south entrance boulevard (gate at z=42 up to flagpole plaza z=22)
  { x: 0, z: 32, w: 6.2, d: 21, hasDashZ: true },
  // Southern east-west ring road (z=36) connecting parking lot & east wing
  { x: -12, z: 36, w: 28, d: 4.8, hasDashX: true },
  { x: 7.5, z: 36, w: 17, d: 4.8, hasDashX: true },
  // Mid-campus east-west avenue (z=21)
  { x: 0, z: 21, w: 34, d: 4.6, hasDashX: true },
  // Central east-west promenade (z=1)
  { x: 0, z: 1, w: 34, d: 4.4, hasDashX: true },
  // Northern perimeter road (z=-22)
  { x: 0, z: -22, w: 34, d: 4.6, hasDashX: true },
  // West longitudinal spine (x=-15, from z=36 to z=-22)
  { x: -15, z: 7, w: 4.8, d: 62, hasDashZ: true },
  // East longitudinal spine (x=15, from z=36 to z=-22)
  { x: 15, z: 7, w: 4.8, d: 62, hasDashZ: true },
  // Short spurs to building entrances
  { x: -18, z: 12, w: 6, d: 3.4 },
  { x: 18, z: 12, w: 6, d: 3.4 },
  { x: -17.5, z: -18, w: 5.5, d: 3.8 },
  { x: 18, z: -10, w: 6, d: 3.6 },
  { x: 0, z: -1, w: 4.4, d: 4 }
];

function CampusTerrainAndRoads({
  isPlacingPin,
  onPlacePinAt
}: {
  isPlacingPin: boolean;
  onPlacePinAt: (pos: [number, number, number]) => void;
}) {
  const gateSignTexture = useMemo(() => createGateSignTexture(), []);
  useEffect(() => {
    return () => gateSignTexture.dispose();
  }, [gateSignTexture]);

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    if (!isPlacingPin) return;
    e.stopPropagation();
    const pt = e.point;
    onPlacePinAt([Number(pt.x.toFixed(2)), 0, Number(pt.z.toFixed(2))]);
  };

  return (
    <group>
      {/* Distant horizon ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[420, 420]} />
        <meshStandardMaterial color="#839c7d" roughness={0.96} />
      </mesh>

      {/* Main TRCT Campus Parcel */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={handleGroundClick}
      >
        <planeGeometry args={[104, 108]} />
        <meshStandardMaterial color="#587b50" roughness={0.92} />
      </mesh>

      {/* Campus Perimeter Wall */}
      <group>
        <mesh position={[0, 0.7, -53]} castShadow receiveShadow>
          <boxGeometry args={[104, 1.4, 0.6]} />
          <meshStandardMaterial color="#e2dcd1" roughness={0.85} />
        </mesh>
        <mesh position={[-52, 0.7, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 1.4, 106]} />
          <meshStandardMaterial color="#e2dcd1" roughness={0.85} />
        </mesh>
        <mesh position={[52, 0.7, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 1.4, 106]} />
          <meshStandardMaterial color="#e2dcd1" roughness={0.85} />
        </mesh>
        {/* Front wall flanking main gate */}
        <mesh position={[-30, 0.75, 45]} castShadow receiveShadow>
          <boxGeometry args={[44, 1.5, 0.6]} />
          <meshStandardMaterial color="#e2dcd1" roughness={0.85} />
        </mesh>
        <mesh position={[30, 0.75, 45]} castShadow receiveShadow>
          <boxGeometry args={[44, 1.5, 0.6]} />
          <meshStandardMaterial color="#e2dcd1" roughness={0.85} />
        </mesh>
      </group>

      {/* Ceremonial Flagpole Plaza in front of Admin Building */}
      <group position={[0, 0.04, 24.5]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[4.4, 4.7, 0.08, 32]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <cylinderGeometry args={[3.2, 3.2, 0.03, 32]} />
          <meshStandardMaterial color="#800000" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.07, 0]} receiveShadow>
          <cylinderGeometry args={[2.1, 2.1, 0.03, 32]} />
          <meshStandardMaterial color="#D4AF37" roughness={0.5} metalness={0.3} />
        </mesh>
        {/* Flagpole */}
        <mesh position={[0, 4.5, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.14, 9, 12]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[0, 9.05, 0]}>
          <sphereGeometry args={[0.18, 12, 12]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* Flag */}
        <mesh position={[0.95, 8.2, 0]} castShadow>
          <boxGeometry args={[1.8, 1.1, 0.06]} />
          <meshStandardMaterial color="#800000" roughness={0.7} />
        </mesh>
        <mesh position={[0.95, 8.2, 0.035]}>
          <boxGeometry args={[1.8, 0.36, 0.02]} />
          <meshStandardMaterial color="#0A192F" roughness={0.7} />
        </mesh>
      </group>

      {/* Road Network */}
      {ROAD_SEGMENTS.map((seg, i) => (
        <group key={`road-${i}`} position={[seg.x, 0.03, seg.z]}>
          <mesh receiveShadow>
            <boxGeometry args={[seg.w, 0.06, seg.d]} />
            <meshStandardMaterial color="#334155" roughness={0.9} />
          </mesh>
          {seg.hasDashZ &&
            Array.from({ length: Math.max(2, Math.floor(seg.d / 3.5)) }).map((_, di) => {
              const step = seg.d / Math.max(2, Math.floor(seg.d / 3.5));
              const dz = -seg.d / 2 + step * (di + 0.5);
              return (
                <mesh key={`dz-${di}`} position={[0, 0.035, dz]}>
                  <boxGeometry args={[0.18, 0.015, 1.5]} />
                  <meshStandardMaterial color="#D4AF37" roughness={0.5} />
                </mesh>
              );
            })}
          {seg.hasDashX &&
            Array.from({ length: Math.max(2, Math.floor(seg.w / 3.5)) }).map((_, di) => {
              const step = seg.w / Math.max(2, Math.floor(seg.w / 3.5));
              const dx = -seg.w / 2 + step * (di + 0.5);
              return (
                <mesh key={`dx-${di}`} position={[dx, 0.035, 0]}>
                  <boxGeometry args={[1.5, 0.015, 0.18]} />
                  <meshStandardMaterial color="#D4AF37" roughness={0.5} />
                </mesh>
              );
            })}
        </group>
      ))}

      {/* Main Entrance Gate (ประตูทางเข้าหลัก) */}
      <group position={[MAIN_GATE_POSITION[0], 0, MAIN_GATE_POSITION[2]]}>
        {/* Left & Right Maroon Pillars */}
        {[-4.4, 4.4].map((px, idx) => (
          <group key={`gate-pillar-${idx}`} position={[px, 0, 0]}>
            <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.4, 4.4, 1.4]} />
              <meshStandardMaterial color="#800000" roughness={0.65} />
            </mesh>
            <mesh position={[0, 4.55, 0]} castShadow>
              <boxGeometry args={[1.65, 0.35, 1.65]} />
              <meshStandardMaterial color="#D4AF37" metalness={0.45} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.3, 0]}>
              <boxGeometry args={[1.65, 0.6, 1.65]} />
              <meshStandardMaterial color="#0A192F" roughness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Overhead Gate Sign Beam */}
        <mesh position={[0, 4.3, 0]} castShadow>
          <boxGeometry args={[10.8, 1.55, 0.9]} />
          <meshStandardMaterial color="#0A192F" roughness={0.5} />
        </mesh>
        {/* Front & Back Signboard CanvasTexture */}
        <mesh position={[0, 4.3, 0.47]}>
          <planeGeometry args={[9.8, 1.35]} />
          <meshStandardMaterial map={gateSignTexture} roughness={0.45} />
        </mesh>
        <mesh position={[0, 4.3, -0.47]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[9.8, 1.35]} />
          <meshStandardMaterial map={gateSignTexture} roughness={0.45} />
        </mesh>

        {/* Security Guardhouse Booth */}
        <group position={[-6.8, 0, 0.6]}>
          <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.2, 2.3, 2.4]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.75} />
          </mesh>
          <mesh position={[0, 2.45, 0]} castShadow>
            <boxGeometry args={[2.6, 0.35, 2.8]} />
            <meshStandardMaterial color="#800000" roughness={0.6} />
          </mesh>
          <mesh position={[0.4, 1.45, 0]}>
            <boxGeometry args={[1.5, 0.85, 1.8]} />
            <meshStandardMaterial color="#0A192F" metalness={0.35} roughness={0.25} />
          </mesh>
        </group>
      </group>

      {/* Instanced Campus Trees */}
      <InstancedCampusTrees />
    </group>
  );
}

function WindowGrid({
  width,
  floors,
  zOffset,
  yStart = 2.0,
  floorHeight = 2.7
}: {
  width: number;
  floors: number;
  zOffset: number;
  yStart?: number;
  floorHeight?: number;
}) {
  const cols = Math.max(3, Math.floor((width - 2) / 2.2));
  const spacing = (width - 2.4) / Math.max(1, cols - 1);
  const startX = -(width - 2.4) / 2;

  return (
    <group>
      {Array.from({ length: floors }).map((_, fi) =>
        Array.from({ length: cols }).map((__, ci) => (
          <mesh
            key={`win-${fi}-${ci}`}
            position={[cols === 1 ? 0 : startX + ci * spacing, yStart + fi * floorHeight, zOffset]}
          >
            <boxGeometry args={[1.3, 1.35, 0.14]} />
            <meshStandardMaterial color="#0A192F" metalness={0.4} roughness={0.2} />
          </mesh>
        ))
      )}
    </group>
  );
}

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

  useEffect(() => {
    return () => {
      footballTex?.dispose();
      parkingTex?.dispose();
    };
  }, [footballTex, parkingTex]);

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
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.58, Math.max(w, d) * 0.64, 48]} />
          <meshStandardMaterial
            color={isSelected ? '#D4AF37' : '#ffffff'}
            emissive={isSelected ? '#D4AF37' : '#ffffff'}
            emissiveIntensity={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* ADMIN BUILDING */}
      {building.visualType === 'ADMIN' && (
        <group>
          {/* Stepped Stone Plinth */}
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 1.2, 0.6, d + 1.2]} />
            <meshStandardMaterial color="#d6d3d1" roughness={0.85} />
          </mesh>
          {/* Main Stucco Body */}
          <mesh position={[0, h / 2 + 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h - 1.2, d]} />
            <meshStandardMaterial color="#f8f5ef" roughness={0.78} />
          </mesh>
          {/* Maroon Portico */}
          <mesh position={[0, 3.6, d / 2 + 0.7]} castShadow>
            <boxGeometry args={[6.4, 6.2, 1.4]} />
            <meshStandardMaterial color="#800000" roughness={0.62} />
          </mesh>
          {/* 4 Gold-trimmed Columns */}
          {[-2.4, -0.9, 0.9, 2.4].map((cx, idx) => (
            <mesh key={`col-${idx}`} position={[cx, 3.4, d / 2 + 1.55]} castShadow>
              <cylinderGeometry args={[0.24, 0.28, 6.2, 12]} />
              <meshStandardMaterial color="#f5e6c8" roughness={0.5} />
            </mesh>
          ))}
          {/* Gold Cornice Trim */}
          <mesh position={[0, h - 0.35, 0]} castShadow>
            <boxGeometry args={[w + 0.8, 0.45, d + 0.8]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.45} roughness={0.35} />
          </mesh>
          {/* Hipped Maroon Roof */}
          <mesh position={[0, h + 1.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[Math.max(w, d) * 0.74, 2.8, 4]} />
            <meshStandardMaterial color="#800000" roughness={0.6} />
          </mesh>
          <WindowGrid width={w} floors={3} zOffset={d / 2 + 0.04} yStart={1.8} floorHeight={2.6} />
          <WindowGrid width={w} floors={3} zOffset={-d / 2 - 0.04} yStart={1.8} floorHeight={2.6} />
        </group>
      )}

      {/* ACADEMIC 1 & ACADEMIC 2 */}
      {(building.visualType === 'ACADEMIC_1' || building.visualType === 'ACADEMIC_2') && (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.9, 0.5, d + 0.9]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
          </mesh>
          <mesh position={[0, h / 2 + 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h - 0.6, d]} />
            <meshStandardMaterial
              color={building.visualType === 'ACADEMIC_1' ? '#f1f5f9' : '#eef2ff'}
              roughness={0.75}
            />
          </mesh>
          {/* Floor Horizontal Sun-Breakers */}
          {[3.1, 5.8, 8.5, 11.2].map((fy, idx) => (
            <mesh key={`slab-${idx}`} position={[0, fy, 0]} castShadow>
              <boxGeometry args={[w + 0.55, 0.24, d + 0.55]} />
              <meshStandardMaterial
                color={building.visualType === 'ACADEMIC_1' ? '#800000' : '#0A192F'}
                roughness={0.65}
              />
            </mesh>
          ))}
          {/* Roof Parapet + Gold Fascia */}
          <mesh position={[0, h + 0.1, 0]} castShadow>
            <boxGeometry args={[w + 0.8, 0.55, d + 0.8]} />
            <meshStandardMaterial color="#0A192F" roughness={0.55} />
          </mesh>
          <mesh position={[0, h + 0.42, 0]}>
            <boxGeometry args={[w + 0.88, 0.16, d + 0.88]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.5} roughness={0.3} />
          </mesh>
          {/* Rooftop Mechanical Core */}
          <mesh position={[0, h + 0.95, 0]} castShadow>
            <boxGeometry args={[w * 0.35, 1.1, d * 0.45]} />
            <meshStandardMaterial color="#800000" roughness={0.65} />
          </mesh>
          <WindowGrid width={w} floors={4} zOffset={d / 2 + 0.04} yStart={1.8} floorHeight={2.7} />
          <WindowGrid width={w} floors={4} zOffset={-d / 2 - 0.04} yStart={1.8} floorHeight={2.7} />
        </group>
      )}

      {/* INDUSTRIAL WORKSHOP */}
      {building.visualType === 'WORKSHOP' && (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 1.1, 0.5, d + 1.1]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h - 1.2, d]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.72} />
          </mesh>
          {/* Maroon Industrial Steel Lower Cladding Band */}
          <mesh position={[0, 1.4, 0]}>
            <boxGeometry args={[w + 0.12, 2.2, d + 0.12]} />
            <meshStandardMaterial color="#800000" roughness={0.65} />
          </mesh>
          {/* Twin Pitched Industrial Bay Roofs */}
          {[-d * 0.24, d * 0.24].map((rz, idx) => (
            <mesh key={`ws-roof-${idx}`} position={[0, h - 0.1, rz]} castShadow>
              <boxGeometry args={[w + 0.7, 1.1, d * 0.48]} />
              <meshStandardMaterial color="#0A192F" roughness={0.5} metalness={0.3} />
            </mesh>
          ))}
          {/* Gold Safety Fascia */}
          <mesh position={[0, h - 0.7, 0]}>
            <boxGeometry args={[w + 0.8, 0.25, d + 0.4]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.45} roughness={0.35} />
          </mesh>
          {/* Rolling Bay Shutter Doors (East Face towards Campus Road) */}
          {[-4, 0, 4].map((dz, idx) => (
            <mesh key={`shutter-${idx}`} position={[w / 2 + 0.08, 2.1, dz]}>
              <boxGeometry args={[0.16, 3.6, 2.8]} />
              <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.4} />
            </mesh>
          ))}
          {/* Rooftop Ventilation Stacks */}
          {[-5, 0, 5].map((vx, idx) => (
            <mesh key={`vent-${idx}`} position={[vx, h + 0.75, 0]} castShadow>
              <cylinderGeometry args={[0.45, 0.55, 1.0, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* SMART LIBRARY */}
      {building.visualType === 'LIBRARY' && (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 1.4, 0.5, d + 1.4]} />
            <meshStandardMaterial color="#d6d3d1" roughness={0.8} />
          </mesh>
          {/* Main Library Hall */}
          <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h - 1.2, d]} />
            <meshStandardMaterial color="#fefce8" roughness={0.72} />
          </mesh>
          {/* Tall Navy Curtain Wall Glazing Front & Back */}
          <mesh position={[0, h / 2, d / 2 + 0.06]}>
            <boxGeometry args={[w * 0.68, h - 2.2, 0.16]} />
            <meshStandardMaterial color="#0A192F" metalness={0.55} roughness={0.18} />
          </mesh>
          <mesh position={[0, h / 2, -d / 2 - 0.06]}>
            <boxGeometry args={[w * 0.68, h - 2.2, 0.16]} />
            <meshStandardMaterial color="#0A192F" metalness={0.55} roughness={0.18} />
          </mesh>
          {/* Gold Ribbon Crown & Maroon Roof */}
          <mesh position={[0, h - 0.45, 0]} castShadow>
            <boxGeometry args={[w + 0.9, 0.35, d + 0.9]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.55} roughness={0.28} />
          </mesh>
          <mesh position={[0, h + 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[Math.max(w, d) * 0.68, 2.0, 4]} />
            <meshStandardMaterial color="#800000" roughness={0.58} />
          </mesh>
        </group>
      )}

      {/* CANTEEN */}
      {building.visualType === 'CANTEEN' && (
        <group>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[w + 1.2, 0.5, d + 1.2]} />
            <meshStandardMaterial color="#e7e5e4" roughness={0.85} />
          </mesh>
          {/* Open-air Column Perimeter */}
          {[-w / 2 + 0.8, 0, w / 2 - 0.8].map((cx, i) =>
            [-d / 2 + 0.8, d / 2 - 0.8].map((cz, j) => (
              <mesh key={`c-col-${i}-${j}`} position={[cx, 2.3, cz]} castShadow>
                <cylinderGeometry args={[0.25, 0.28, 4.2, 10]} />
                <meshStandardMaterial color="#800000" roughness={0.6} />
              </mesh>
            ))
          )}
          {/* Interior Food Counter Core */}
          <mesh position={[2.2, 1.8, 0]} castShadow>
            <boxGeometry args={[w * 0.42, 3.0, d * 0.62]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.7} />
          </mesh>
          {/* Two-Tier Ventilated Roof */}
          <mesh position={[0, 4.6, 0]} castShadow>
            <boxGeometry args={[w + 1.0, 0.55, d + 1.0]} />
            <meshStandardMaterial color="#0A192F" roughness={0.5} />
          </mesh>
          <mesh position={[0, 5.4, 0]} castShadow>
            <boxGeometry args={[w * 0.65, 0.65, d * 0.55]} />
            <meshStandardMaterial color="#800000" roughness={0.6} />
          </mesh>
          <mesh position={[0, 4.92, 0]}>
            <boxGeometry args={[w + 1.1, 0.16, d + 1.1]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.45} roughness={0.35} />
          </mesh>
        </group>
      )}

      {/* FOOTBALL STADIUM */}
      {building.visualType === 'FOOTBALL' && (
        <group>
          {/* Running Track Border */}
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[w, 0.16, d]} />
            <meshStandardMaterial color="#8f2d2d" roughness={0.88} />
          </mesh>
          {/* Turf Pitch Surface */}
          <mesh position={[0, 0.18, 0]} receiveShadow>
            <boxGeometry args={[w - 3.6, 0.08, d - 3.6]} />
            <meshStandardMaterial map={footballTex} roughness={0.85} />
          </mesh>
          {/* Left & Right Goalposts */}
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
          {/* Bleachers Along South Edge */}
          <group position={[0, 0, d / 2 + 1.1]}>
            <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[w * 0.65, 1.0, 2.1]} />
              <meshStandardMaterial color="#0A192F" roughness={0.75} />
            </mesh>
            <mesh position={[0, 1.2, 0.45]} castShadow>
              <boxGeometry args={[w * 0.65, 0.9, 1.1]} />
              <meshStandardMaterial color="#800000" roughness={0.7} />
            </mesh>
            <mesh position={[0, 2.75, 0.5]} castShadow>
              <boxGeometry args={[w * 0.68, 0.22, 2.4]} />
              <meshStandardMaterial color="#D4AF37" metalness={0.45} roughness={0.35} />
            </mesh>
          </group>
          {/* 4 Corner Floodlight Towers */}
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

      {/* PARKING LOT */}
      {building.visualType === 'PARKING' && (
        <group>
          {/* Asphalt Slab with Parking Stalls Texture */}
          <mesh position={[0, 0.1, 0]} receiveShadow>
            <boxGeometry args={[w, 0.2, d]} />
            <meshStandardMaterial map={parkingTex} roughness={0.9} />
          </mesh>
          {/* Twin Shade Canopies */}
          {[-d * 0.29, d * 0.29].map((cz, idx) => (
            <group key={`canopy-${idx}`} position={[0, 0, cz]}>
              {[-w * 0.34, 0, w * 0.34].map((px, pIdx) => (
                <mesh key={`p-post-${pIdx}`} position={[px, 1.5, 0]} castShadow>
                  <cylinderGeometry args={[0.14, 0.18, 2.9, 8]} />
                  <meshStandardMaterial color="#0A192F" metalness={0.5} roughness={0.4} />
                </mesh>
              ))}
              <mesh position={[0, 3.0, 0]} castShadow>
                <boxGeometry args={[w * 0.82, 0.18, 3.3]} />
                <meshStandardMaterial color="#0A192F" roughness={0.45} />
              </mesh>
              <mesh position={[0, 3.12, 0]}>
                <boxGeometry args={[w * 0.84, 0.08, 3.36]} />
                <meshStandardMaterial color="#D4AF37" metalness={0.5} roughness={0.3} />
              </mesh>
            </group>
          ))}
          {/* Parked 3D Cars */}
          {[
            [-5.4, -d * 0.3, '#800000'],
            [-1.8, -d * 0.3, '#e2e8f0'],
            [3.6, -d * 0.3, '#1e293b'],
            [-3.6, d * 0.3, '#D4AF37'],
            [1.8, d * 0.3, '#334155']
          ].map(([cx, cz, col], idx) => (
            <group key={`car-${idx}`} position={[cx as number, 0.2, cz as number]}>
              <mesh position={[0, 0.38, 0]} castShadow>
                <boxGeometry args={[1.55, 0.55, 2.7]} />
                <meshStandardMaterial color={col as string} metalness={0.35} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.8, -0.1]} castShadow>
                <boxGeometry args={[1.32, 0.45, 1.45]} />
                <meshStandardMaterial color="#0A192F" metalness={0.45} roughness={0.2} />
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
              : h + 2.8,
            0
          ]}
          center
          distanceFactor={48}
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
              {infraBadgeText
                ? infraBadgeText
                : `ว่าง ${availableRooms}/${totalRooms} ห้อง`}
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
    const vectors = points.map((p) => new THREE.Vector3(p[0], 0.42, p[2]));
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
      {/* Glowing Golden Navigation Ribbon Tube */}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          color="#D4AF37"
          emissive="#D4AF37"
          emissiveIntensity={0.65}
          roughness={0.25}
          metalness={0.4}
        />
      </mesh>

      {/* Moving Guide Orb along route */}
      <mesh ref={moverRef} castShadow>
        <sphereGeometry args={[0.62, 18, 18]} />
        <meshStandardMaterial
          color="#800000"
          emissive="#D4AF37"
          emissiveIntensity={0.9}
          roughness={0.2}
        />
      </mesh>

      {/* Origin Marker at Main Gate */}
      <mesh position={[MAIN_GATE_POSITION[0], 0.16, MAIN_GATE_POSITION[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.1, 1.55, 28]} />
        <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.6} side={THREE.DoubleSide} />
      </mesh>

      {/* Destination Beacon Ring */}
      {endPt && (
        <group position={[endPt[0], 0.18, endPt[2]]}>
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
        return (
          <group
            key={pin.id}
            position={[pin.position[0], 0, pin.position[2]]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectPin(pin.id);
            }}
          >
            {/* Pin Ground Disc */}
            <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.55, 0.9, 24]} />
              <meshStandardMaterial
                color={selected ? '#D4AF37' : color}
                emissive={selected ? '#D4AF37' : color}
                emissiveIntensity={0.5}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Pin Pole */}
            <mesh position={[0, 1.65, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.12, 3.1, 10]} />
              <meshStandardMaterial color="#0A192F" metalness={0.6} roughness={0.3} />
            </mesh>
            {/* Pin Marker Head */}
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
              <Html position={[0, 4.4, 0]} center distanceFactor={44} zIndexRange={[10, 0]}>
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
          camera={{ position: OVERVIEW_CAMERA_POS, fov: 44, near: 0.5, far: 350 }}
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
          <fog attach="fog" args={['#dbe6f2', 95, 240]} />

          <EnvironmentSetup />
          <CameraRig request={cameraRequest} isSoftwareGl={isSoftwareGl} />

          {/* 3-Point Outdoor Daylight Rig */}
          <hemisphereLight args={['#c8e2ff', '#5c6b57', 0.68]} />
          <directionalLight
            position={[48, 68, 42]}
            intensity={1.65}
            color="#fff6e5"
            castShadow={!isSoftwareGl}
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-60}
            shadow-camera-right={60}
            shadow-camera-top={60}
            shadow-camera-bottom={-60}
            shadow-camera-near={10}
            shadow-camera-far={180}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-42, 24, -36]} intensity={0.45} color="#b4d2f7" />

          {!isSoftwareGl && (
            <ContactShadows position={[0, 0.01, 0]} opacity={0.22} scale={110} blur={2.2} far={14} />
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
