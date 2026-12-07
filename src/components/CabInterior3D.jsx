import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { ENVIRONMENT_META, formatDistance } from '../utils/routeHelpers';

const NOTCH_LABELS = {
  '-3': 'EMG',
  '-2': 'FULL',
  '-1': 'SVC',
  0: 'COAST',
  1: 'P1',
  2: 'P2',
  3: 'P3',
  4: 'P4',
};

function createGaugeFaceTexture(title, maxVal, step, unit, redZoneStart) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090e17';
  ctx.fillRect(0, 0, 256, 256);

  // Outer dial ring
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  // Red zone arc
  const startAngle = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  if (redZoneStart !== undefined) {
    const redStartFrac = redZoneStart / maxVal;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 96, startAngle + sweep * redStartFrac, startAngle + sweep);
    ctx.stroke();
  }

  // Ticks & numerals
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 17px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let v = 0; v <= maxVal; v += step) {
    const frac = v / maxVal;
    const angle = startAngle + frac * sweep;
    const x1 = 128 + Math.cos(angle) * 102;
    const y1 = 128 + Math.sin(angle) * 102;
    const x2 = 128 + Math.cos(angle) * 86;
    const y2 = 128 + Math.sin(angle) * 86;

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const lx = 128 + Math.cos(angle) * 68;
    const ly = 128 + Math.sin(angle) * 68;
    ctx.fillText(String(v), lx, ly);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px Inter, sans-serif';
  ctx.fillText(title, 128, 174);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px JetBrains Mono, monospace';
  ctx.fillText(unit, 128, 196);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createLabelPlateTexture(text, bg = '#1e293b', fg = '#f8fafc') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = fg;
  ctx.font = 'bold 26px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export default function CabInterior3D({
  line,
  train,
  notch,
  speedKmh,
  brakePressureKpa,
  nextStop,
  distanceToNextMeters,
  doorsOpenSide,
  boardingRemainingSec,
  stationPhase,
  guardBellActive,
  vigilanceWarning,
  vigilanceCountdown,
  interlockBlocked,
  showLabels,
  theme = 'light',
  isMetro = false,
  atoMode = false,
  atoEngaged = false,
  onNotchChange,
  onDoorPress,
  onVigilancePress,
  onHornPress,
  onGuardBellClick,
  onAtoGo,
  onToggleManualOverride,
}) {
  const leverPivotRef = useRef(null);
  const speedNeedleRef = useRef(null);
  const brakeNeedleRef = useRef(null);
  const vigilanceMeshRef = useRef(null);
  const guardLightRef = useRef(null);
  const hornLeverRef = useRef(null);

  const [hoveredControl, setHoveredControl] = useState(null);
  const [hornPressed, setHornPressed] = useState(false);
  const [vigPressed, setVigPressed] = useState(false);
  const dragStateRef = useRef({ active: false, startY: 0, startNotch: 0 });

  useEffect(() => {
    document.body.style.cursor = hoveredControl ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredControl]);

  // Persistent gauge face textures
  const speedGaugeTex = useMemo(
    () => createGaugeFaceTexture('SPEED', 140, 20, 'KM/H', 110),
    []
  );
  const brakeGaugeTex = useMemo(
    () => createGaugeFaceTexture('BRAKE PIPE', 500, 100, 'kPa', 0),
    []
  );
  const doorLeftPlate = useMemo(
    () => createLabelPlateTexture(isMetro ? 'PSD L' : 'DOOR L', '#0f172a', '#7dd3fc'),
    [isMetro]
  );
  const doorRightPlate = useMemo(
    () => createLabelPlateTexture(isMetro ? 'PSD R' : 'DOOR R', '#0f172a', '#fcd34d'),
    [isMetro]
  );
  const vigPlate = useMemo(
    () =>
      createLabelPlateTexture(
        isMetro ? 'ATO GO' : 'VIGILANCE',
        isMetro ? '#0f766e' : '#713f12',
        isMetro ? '#ccfbf1' : '#fef08a'
      ),
    [isMetro]
  );
  const hornPlate = useMemo(() => createLabelPlateTexture('HORN', '#1e293b', '#f8fafc'), []);
  const bellPlate = useMemo(
    () =>
      createLabelPlateTexture(
        isMetro ? 'CBTC / PSD' : 'GUARD BELL',
        isMetro ? '#0f172a' : '#1e293b',
        isMetro ? '#2dd4bf' : '#fbbf24'
      ),
    [isMetro]
  );
  const ctrlPlate = useMemo(
    () =>
      createLabelPlateTexture(
        isMetro ? 'MANUAL CTRL' : 'MASTER CTRL',
        '#1e293b',
        '#e2e8f0'
      ),
    [isMetro]
  );
  const overridePlate = useMemo(
    () => createLabelPlateTexture('OVERRIDE', '#1e293b', '#f8fafc'),
    []
  );

  // Dynamic 3D Cab DDU Screen canvas texture (StrictMode-safe)
  const [dduTexture, setDduTexture] = useState(null);
  const dduCanvasRef = useRef(null);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    dduCanvasRef.current = canvas;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    setDduTexture(tex);
    return () => {
      tex.dispose();
    };
  }, []);

  // Redraw DDU Screen whenever telemetry updates
  useEffect(() => {
    const canvas = dduCanvasRef.current;
    if (!canvas || !dduTexture) return;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#060c17';
    ctx.fillRect(0, 0, 512, 320);

    // Top bar with line badge color
    ctx.fillStyle = line.badgeColor || '#005AA3';
    ctx.fillRect(0, 0, 512, 46);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Inter, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isMetro ? `${line.code} CBTC GoA4 DDU` : `${line.code}  ${train.shortCode} DDU`,
      16,
      24
    );

    const envMeta = ENVIRONMENT_META[nextStop?.environment] || ENVIRONMENT_META.surface_suburban;
    ctx.textAlign = 'right';
    ctx.font = 'bold 16px JetBrains Mono, monospace';
    ctx.fillText(envMeta.shortLabel, 496, 24);

    // Next Station block
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px Inter, sans-serif';
    ctx.fillText('NEXT STOP', 18, 72);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px Inter, sans-serif';
    ctx.fillText(nextStop?.stationName || 'TERMINUS', 18, 106, 310);

    // Distance to stop marker
    ctx.fillStyle = isMetro ? '#2dd4bf' : '#38bdf8';
    ctx.font = 'bold 24px JetBrains Mono, monospace';
    ctx.fillText(`STOP: ${formatDistance(distanceToNextMeters)}`, 18, 144);

    // Speed & Limit box (top right)
    const isOverspeed = speedKmh > (nextStop?.maxSpeedKmh || 80) + 2;
    ctx.fillStyle = isOverspeed ? 'rgba(239,68,68,0.28)' : 'rgba(30,41,59,0.9)';
    ctx.fillRect(346, 62, 150, 96);
    ctx.strokeStyle = isOverspeed ? '#ef4444' : isMetro ? '#168388' : '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(346, 62, 150, 96);

    ctx.fillStyle = isOverspeed ? '#fca5a5' : '#f8fafc';
    ctx.font = 'bold 40px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(speedKmh)), 421, 100);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px JetBrains Mono, monospace';
    ctx.fillText(`LIM ${nextStop?.maxSpeedKmh || 60} KM/H`, 421, 138);

    // Platform side indicator bar (prominent Left/Right doors)
    const isLeft = nextStop?.platformSide === 'left';
    ctx.fillStyle = isLeft ? 'rgba(56, 189, 248, 0.22)' : 'rgba(245, 158, 11, 0.22)';
    ctx.fillRect(18, 174, 478, 56);
    ctx.strokeStyle = isLeft ? '#38bdf8' : '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 174, 478, 56);

    ctx.fillStyle = isLeft ? '#7dd3fc' : '#fcd34d';
    ctx.font = 'bold 24px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      isLeft
        ? isMetro
          ? '◀  PSD + DOORS LEFT'
          : '◀  PLATFORM LEFT SIDE'
        : isMetro
        ? 'PSD + DOORS RIGHT  ▶'
        : 'PLATFORM RIGHT SIDE  ▶',
      257,
      203
    );

    // Bottom status bar: Notch/ATO + Boarding / PSD / Guard Bell
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18, 246, 478, 56);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 246, 478, 56);

    ctx.textAlign = 'left';
    if (isMetro && atoMode) {
      ctx.fillStyle = atoEngaged ? '#2dd4bf' : '#94a3b8';
      ctx.font = 'bold 21px JetBrains Mono, monospace';
      ctx.fillText(atoEngaged ? 'MODE: ATO AUTO' : 'MODE: ATO READY', 32, 275);
    } else {
      ctx.fillStyle = notch > 0 ? '#4ade80' : notch < 0 ? '#fbbf24' : '#cbd5e1';
      ctx.font = 'bold 22px JetBrains Mono, monospace';
      ctx.fillText(`NOTCH: ${NOTCH_LABELS[String(notch)] || 'COAST'}`, 32, 275);
    }

    ctx.textAlign = 'right';
    let statusText = isMetro ? 'CBTC CLEAR' : 'TRACTION READY';
    let statusColor = '#4ade80';
    if (vigilanceWarning) {
      statusText = `VIGILANCE! ${Math.ceil(vigilanceCountdown)}s`;
      statusColor = '#ef4444';
    } else if (stationPhase === 'boarding') {
      statusText = isMetro
        ? `PSD OPEN ${boardingRemainingSec.toFixed(1)}s`
        : `BOARDING ${boardingRemainingSec.toFixed(1)}s`;
      statusColor = '#38bdf8';
    } else if (stationPhase === 'ready_to_close') {
      statusText = isMetro ? 'CLOSE PSD NOW' : 'CLOSE DOORS NOW';
      statusColor = '#fbbf24';
    } else if (doorsOpenSide) {
      statusText = isMetro
        ? `PSD OPEN (${doorsOpenSide.toUpperCase()})`
        : `DOORS OPEN (${doorsOpenSide.toUpperCase()})`;
      statusColor = '#38bdf8';
    } else if (interlockBlocked) {
      statusText = 'INTERLOCK ACTIVE';
      statusColor = '#f59e0b';
    } else if (guardBellActive) {
      statusText = isMetro ? 'PSD LOCKED · CBTC' : 'BELL: RIGHT AWAY';
      statusColor = isMetro ? '#2dd4bf' : '#4ade80';
    }
    ctx.fillStyle = statusColor;
    ctx.font = 'bold 20px JetBrains Mono, monospace';
    ctx.fillText(statusText, 482, 275);

    dduTexture.needsUpdate = true;
  }, [
    line,
    train,
    nextStop,
    distanceToNextMeters,
    speedKmh,
    notch,
    doorsOpenSide,
    boardingRemainingSec,
    stationPhase,
    guardBellActive,
    vigilanceWarning,
    vigilanceCountdown,
    interlockBlocked,
    isMetro,
    atoMode,
    atoEngaged,
    dduTexture,
  ]);

  // Animate 3D lever, rotating gauge needles, and flashing vigilance/guard indicators
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const lerpSpeed = Math.min(1, delta * 14);

    if (leverPivotRef.current) {
      // Forward = Power (negative X rotation), Backward = Brake (positive X rotation)
      const targetRot = -notch * 0.16;
      leverPivotRef.current.rotation.x = THREE.MathUtils.lerp(
        leverPivotRef.current.rotation.x,
        targetRot,
        lerpSpeed
      );
    }

    if (speedNeedleRef.current) {
      // Dial spans 0.75*PI to 2.25*PI clockwise in 2D canvas -> Z rotation in 3D
      const frac = Math.min(1, Math.max(0, speedKmh / 140));
      const targetZ = Math.PI * 0.75 - frac * Math.PI * 1.5;
      speedNeedleRef.current.rotation.z = THREE.MathUtils.lerp(
        speedNeedleRef.current.rotation.z,
        targetZ,
        lerpSpeed
      );
    }

    if (brakeNeedleRef.current) {
      const frac = Math.min(1, Math.max(0, brakePressureKpa / 500));
      const targetZ = Math.PI * 0.75 - frac * Math.PI * 1.5;
      brakeNeedleRef.current.rotation.z = THREE.MathUtils.lerp(
        brakeNeedleRef.current.rotation.z,
        targetZ,
        lerpSpeed
      );
    }

    if (vigilanceMeshRef.current) {
      const flash = vigilanceWarning ? (Math.sin(t * 14) > 0 ? 1.8 : 0.25) : 0.12;
      vigilanceMeshRef.current.material.emissiveIntensity = flash;
      vigilanceMeshRef.current.position.y = vigPressed ? 0.03 : 0.065;
    }

    if (guardLightRef.current) {
      const pulse = guardBellActive ? 1.4 + Math.sin(t * 12) * 0.6 : 0.08;
      guardLightRef.current.material.emissiveIntensity = pulse;
    }

    if (hornLeverRef.current) {
      const targetHorn = hornPressed ? -0.35 : 0;
      hornLeverRef.current.rotation.x = THREE.MathUtils.lerp(
        hornLeverRef.current.rotation.x,
        targetHorn,
        lerpSpeed
      );
    }
  });

  // Pointer drag handlers for the 3D Master Controller lever
  const handleLeverPointerDown = (e) => {
    e.stopPropagation();
    dragStateRef.current = {
      active: true,
      startY: e.clientY,
      startNotch: notch,
    };

    const onMove = (moveEvt) => {
      if (!dragStateRef.current.active) return;
      const dy = dragStateRef.current.startY - moveEvt.clientY;
      const deltaNotches = Math.round(dy / 26);
      const next = Math.max(-3, Math.min(4, dragStateRef.current.startNotch + deltaNotches));
      if (next !== notch) {
        onNotchChange(next);
      }
    };

    const onUp = (upEvt) => {
      const moved = Math.abs(upEvt.clientY - dragStateRef.current.startY);
      dragStateRef.current.active = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);

      // If it was a quick click without dragging, step +1 forward or -1 back
      if (moved < 8) {
        const next = notch < 4 ? notch + 1 : 0;
        onNotchChange(next);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const accentColor = train?.livery?.accent || '#F59E0B';
  const expectedLeft = nextStop?.platformSide === 'left' && distanceToNextMeters < 45;
  const expectedRight = nextStop?.platformSide === 'right' && distanceToNextMeters < 45;

  return (
    <group position={[0, 1.64, -1.42]}>
      {/* Warm cab interior console lighting */}
      <pointLight position={[0, 1.1, 0.7]} intensity={2.2} distance={4.5} color="#fff1d6" />
      <pointLight position={[0.25, 0.5, 0.25]} intensity={1.1} distance={2.5} color="#38bdf8" />

      {/* ===== CHUNKY ROBLOX-STYLE CAB WINDSHIELD FRAME & PILLARS ===== */}
      {/* Left pillar (widened for panoramic Metro observation view) */}
      <mesh position={[isMetro ? -1.82 : -1.45, 1.15, -0.35]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 2.5, 0.32]} />
        <meshStandardMaterial color={isMetro ? '#0f172a' : '#1e293b'} roughness={0.65} metalness={0.25} />
      </mesh>
      {/* Right pillar */}
      <mesh position={[isMetro ? 1.82 : 1.45, 1.15, -0.35]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 2.5, 0.32]} />
        <meshStandardMaterial color={isMetro ? '#0f172a' : '#1e293b'} roughness={0.65} metalness={0.25} />
      </mesh>
      {/* Center windscreen mullion (Tangara/Heavy Rail only — unobstructed panoramic glass on M1 Metro!) */}
      {!isMetro && (
        <mesh position={[0.58, 1.25, -0.45]} castShadow>
          <boxGeometry args={[0.07, 2.2, 0.12]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.4} />
        </mesh>
      )}
      {/* Top cab roof header + livery stripe */}
      <mesh position={[0, isMetro ? 2.3 : 2.15, -0.25]} castShadow>
        <boxGeometry args={[3.9, 0.38, 0.65]} />
        <meshStandardMaterial color="#151e2e" roughness={0.7} metalness={0.2} />
      </mesh>
      <mesh position={[0, isMetro ? 2.12 : 1.98, -0.1]}>
        <boxGeometry args={[3.4, 0.05, 0.08]} />
        <meshStandardMaterial color={accentColor} roughness={0.4} metalness={0.3} />
      </mesh>

      {/* ===== MAIN CHUNKY CAB DESK BASE ===== */}
      <mesh position={[0, 0.16, 0.05]} castShadow receiveShadow>
        <boxGeometry args={[2.95, 0.42, 1.15]} />
        <meshStandardMaterial color="#273244" roughness={0.68} metalness={0.22} />
      </mesh>
      {/* Sloped upper instrument binnacle (classic Tangara hood) */}
      <mesh position={[0, 0.44, -0.22]} rotation={[0.26, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.75, 0.34, 0.62]} />
        <meshStandardMaterial color="#1b2434" roughness={0.6} metalness={0.28} />
      </mesh>
      {/* Front desk trim bar */}
      <mesh position={[0, 0.38, 0.62]}>
        <boxGeometry args={[2.96, 0.06, 0.06]} />
        <meshStandardMaterial color={accentColor} roughness={0.45} metalness={0.35} />
      </mesh>

      {/* ===== 1. MASTER POWER / BRAKE CONTROLLER (3D T-BAR LEVER) ===== */}
      <group position={[-0.78, 0.4, 0.2]}>
        {/* Recessed quadrant housing */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.36, 0.09, 0.56]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.55} />
        </mesh>
        {/* Slot groove */}
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.06, 0.02, 0.44]} />
          <meshStandardMaterial color="#020617" roughness={0.9} />
        </mesh>
        {/* Label plate */}
        <mesh position={[0, 0.052, 0.33]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.32, 0.08]} />
          <meshBasicMaterial map={ctrlPlate} />
        </mesh>

        {/* Animated T-Bar Lever */}
        <group
          ref={leverPivotRef}
          position={[0, 0.04, 0]}
          onPointerDown={handleLeverPointerDown}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredControl('master');
          }}
          onPointerOut={() => setHoveredControl(null)}
        >
          {/* Vertical shaft */}
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.024, 0.028, 0.32, 12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.85} />
          </mesh>
          {/* Chunky Roblox-style T-bar handle */}
          <mesh position={[0, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.046, 0.046, 0.28, 14]} />
            <meshStandardMaterial
              color={notch === -3 ? '#ef4444' : hoveredControl === 'master' ? '#fbbf24' : '#f97316'}
              roughness={0.38}
              metalness={0.2}
            />
          </mesh>
          {/* End caps */}
          <mesh position={[-0.145, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.05, 0.02, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
          <mesh position={[0.145, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.05, 0.02, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} />
          </mesh>
        </group>

        {/* Quick-click notch step buttons beside the quadrant (+ / -) */}
        <mesh
          position={[0.24, 0.055, -0.14]}
          onClick={(e) => {
            e.stopPropagation();
            onNotchChange(Math.min(4, notch + 1));
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredControl('notchUp');
          }}
          onPointerOut={() => setHoveredControl(null)}
          castShadow
        >
          <boxGeometry args={[0.11, 0.05, 0.14]} />
          <meshStandardMaterial
            color="#22c55e"
            emissive="#16a34a"
            emissiveIntensity={hoveredControl === 'notchUp' ? 0.9 : 0.35}
            roughness={0.35}
          />
        </mesh>
        <mesh
          position={[0.24, 0.055, 0.14]}
          onClick={(e) => {
            e.stopPropagation();
            onNotchChange(Math.max(-3, notch - 1));
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredControl('notchDown');
          }}
          onPointerOut={() => setHoveredControl(null)}
          castShadow
        >
          <boxGeometry args={[0.11, 0.05, 0.14]} />
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#d97706"
            emissiveIntensity={hoveredControl === 'notchDown' ? 0.9 : 0.35}
            roughness={0.35}
          />
        </mesh>
      </group>

      {/* ===== 2. RECESSED 3D ANALOG SPEEDOMETER & BRAKE PRESSURE GAUGES ===== */}
      <group position={[-0.4, 0.56, -0.02]} rotation={[-0.36, 0, 0]}>
        {/* Speedometer bezel */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.175, 0.185, 0.07, 24]} />
          <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.65} />
        </mesh>
        {/* Speedometer face */}
        <mesh position={[0, 0, 0.036]}>
          <circleGeometry args={[0.155, 24]} />
          <meshBasicMaterial map={speedGaugeTex} />
        </mesh>
        {/* Rotating 3D speed needle */}
        <group ref={speedNeedleRef} position={[0, 0, 0.044]}>
          <mesh position={[0, 0.055, 0]}>
            <boxGeometry args={[0.014, 0.115, 0.01]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.8} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.018, 0.018, 0.016, 12]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>

        {/* Brake Pipe Pressure Gauge */}
        <group position={[0.37, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.16, 0.07, 24]} />
            <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.65} />
          </mesh>
          <mesh position={[0, 0, 0.036]}>
            <circleGeometry args={[0.132, 24]} />
            <meshBasicMaterial map={brakeGaugeTex} />
          </mesh>
          <group ref={brakeNeedleRef} position={[0, 0, 0.044]}>
            <mesh position={[0, 0.045, 0]}>
              <boxGeometry args={[0.012, 0.095, 0.01]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.015, 0.015, 0.016, 12]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ===== 3. GLOWING 3D CAB DDU DISPLAY SCREEN ===== */}
      <group position={[0.48, 0.75, -0.09]} rotation={[-0.25, -0.08, 0]}>
        {/* Chunky monitor bezel */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.78, 0.5, 0.07]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.45} />
        </mesh>
        {/* Glowing DDU screen plane */}
        <mesh position={[0, 0, 0.039]}>
          <planeGeometry args={[0.71, 0.44]} />
          {dduTexture ? (
            <meshBasicMaterial key="ddu-ready" map={dduTexture} toneMapped={false} />
          ) : (
            <meshBasicMaterial key="ddu-init" color="#060c17" />
          )}
        </mesh>
      </group>

      {/* ===== 4. LEFT & RIGHT DOOR RELEASE / CLOSE 3D PUSH-BUTTONS ===== */}
      <group position={[0.1, 0.4, 0.28]}>
        {/* LEFT DOOR BUTTON */}
        <group position={[-0.16, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.22, 0.055, 0.22]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.5} />
          </mesh>
          <mesh
            position={[0, doorsOpenSide === 'left' ? 0.035 : 0.058, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onDoorPress('left');
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredControl('doorLeft');
            }}
            onPointerOut={() => setHoveredControl(null)}
            castShadow
          >
            <boxGeometry args={[0.16, 0.055, 0.16]} />
            <meshStandardMaterial
              color={doorsOpenSide === 'left' ? '#22c55e' : '#38bdf8'}
              emissive={doorsOpenSide === 'left' ? '#16a34a' : '#0284c7'}
              emissiveIntensity={
                doorsOpenSide === 'left'
                  ? 1.5
                  : expectedLeft
                  ? 1.15
                  : hoveredControl === 'doorLeft'
                  ? 0.8
                  : 0.25
              }
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 0.032, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.2, 0.055]} />
            <meshBasicMaterial map={doorLeftPlate} />
          </mesh>
        </group>

        {/* RIGHT DOOR BUTTON */}
        <group position={[0.16, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.22, 0.055, 0.22]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.5} />
          </mesh>
          <mesh
            position={[0, doorsOpenSide === 'right' ? 0.035 : 0.058, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onDoorPress('right');
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredControl('doorRight');
            }}
            onPointerOut={() => setHoveredControl(null)}
            castShadow
          >
            <boxGeometry args={[0.16, 0.055, 0.16]} />
            <meshStandardMaterial
              color={doorsOpenSide === 'right' ? '#22c55e' : '#f59e0b'}
              emissive={doorsOpenSide === 'right' ? '#16a34a' : '#d97706'}
              emissiveIntensity={
                doorsOpenSide === 'right'
                  ? 1.5
                  : expectedRight
                  ? 1.15
                  : hoveredControl === 'doorRight'
                  ? 0.8
                  : 0.25
              }
              roughness={0.3}
            />
          </mesh>
          <mesh position={[0, 0.032, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.2, 0.055]} />
            <meshBasicMaterial map={doorRightPlate} />
          </mesh>
        </group>
      </group>

      {/* ===== 5. VIGILANCE MUSHROOM BUTTON (OR M1 ATO GO + MANUAL OVERRIDE) ===== */}
      <group position={[0.68, 0.4, 0.28]}>
        {/* Dark base collar */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.12, 0.135, 0.05, 18]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.5} />
        </mesh>
        {/* Chunky yellow Vigilance cap OR glowing teal M1 ATO GO button */}
        <mesh
          ref={vigilanceMeshRef}
          position={[0, 0.065, 0]}
          onClick={(e) => {
            e.stopPropagation();
            setVigPressed(true);
            if (isMetro && onAtoGo) {
              onAtoGo();
            } else {
              onVigilancePress();
            }
            setTimeout(() => setVigPressed(false), 160);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredControl('vigilance');
          }}
          onPointerOut={() => setHoveredControl(null)}
          castShadow
        >
          <cylinderGeometry args={[0.105, 0.08, 0.075, 18]} />
          <meshStandardMaterial
            color={isMetro ? '#14b8a6' : '#facc15'}
            emissive={
              isMetro
                ? atoEngaged
                  ? '#14b8a6'
                  : '#0d9488'
                : vigilanceWarning
                ? '#f59e0b'
                : '#ca8a04'
            }
            emissiveIntensity={isMetro ? (atoEngaged ? 1.5 : 0.65) : 0.25}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0.03, 0.16]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.24, 0.06]} />
          <meshBasicMaterial map={vigPlate} />
        </mesh>

        {/* M1 Manual Override 3D Switch right beside ATO GO */}
        {isMetro && (
          <group position={[0.3, 0, 0.02]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.2, 0.05, 0.2]} />
              <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.5} />
            </mesh>
            <mesh
              position={[0, !atoMode ? 0.045 : 0.065, 0]}
              onClick={(e) => {
                e.stopPropagation();
                if (onToggleManualOverride) onToggleManualOverride();
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredControl('override');
              }}
              onPointerOut={() => setHoveredControl(null)}
              castShadow
            >
              <boxGeometry args={[0.14, 0.05, 0.14]} />
              <meshStandardMaterial
                color={!atoMode ? '#f97316' : '#475569'}
                emissive={!atoMode ? '#ea580c' : '#1e293b'}
                emissiveIntensity={!atoMode ? 1.4 : 0.25}
                roughness={0.3}
              />
            </mesh>
            <mesh position={[0, 0.03, 0.14]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.22, 0.055]} />
              <meshBasicMaterial map={overridePlate} />
            </mesh>
            {(showLabels || hoveredControl === 'override') && (
              <Html position={[0, 0.22, 0]} center distanceFactor={3.5}>
                <div className="cab-3d-callout" data-theme={theme}>M: Manual Override</div>
              </Html>
            )}
          </group>
        )}
      </group>

      {/* ===== 6. GUARD TWO-BELL INDICATOR (OR M1 DIGITAL PSD LOCKED / CBTC CLEAR BEACON) ===== */}
      <group
        position={[1.02, 0.55, 0.06]}
        onClick={(e) => {
          e.stopPropagation();
          if (onGuardBellClick) onGuardBellClick();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredControl('guardBell');
        }}
        onPointerOut={() => setHoveredControl(null)}
      >
        {isMetro ? (
          /* Futuristic digital CBTC / PSD Lock glass beacon */
          <mesh position={[0, 0.06, 0]} castShadow>
            <boxGeometry args={[0.22, 0.14, 0.16]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.6} />
          </mesh>
        ) : (
          /* Brass Guard Two-Bell dome */
          <mesh position={[0, 0.08, 0]} castShadow>
            <sphereGeometry args={[0.09, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#d97706" roughness={0.28} metalness={0.82} />
          </mesh>
        )}
        {/* Glowing indicator jewel */}
        <mesh ref={guardLightRef} position={[0, isMetro ? 0.06 : 0.01, 0.1]}>
          <sphereGeometry args={[0.044, 12, 12]} />
          <meshStandardMaterial
            color={guardBellActive ? (isMetro ? '#2dd4bf' : '#4ade80') : '#475569'}
            emissive={guardBellActive ? (isMetro ? '#14b8a6' : '#22c55e') : '#0f172a'}
            emissiveIntensity={0.2}
          />
        </mesh>
        <mesh position={[0, -0.06, 0.12]} rotation={[-0.4, 0, 0]}>
          <planeGeometry args={[0.24, 0.06]} />
          <meshBasicMaterial map={bellPlate} />
        </mesh>
        {(showLabels || hoveredControl === 'guardBell') && (
          <Html position={[0, 0.22, 0.06]} center distanceFactor={3.5}>
            <div className="cab-3d-callout" data-theme={theme}>
              {isMetro ? 'CBTC / PSD Lock' : 'B: Guard Bell'}
            </div>
          </Html>
        )}
      </group>

      {/* ===== 7. TWO-TONE HORN LEVER / BUTTON ===== */}
      <group position={[-1.16, 0.4, 0.24]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.18, 0.06, 0.22]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.55} />
        </mesh>
        <group
          ref={hornLeverRef}
          position={[0, 0.04, 0]}
          onClick={(e) => {
            e.stopPropagation();
            setHornPressed(true);
            onHornPress();
            setTimeout(() => setHornPressed(false), 380);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredControl('horn');
          }}
          onPointerOut={() => setHoveredControl(null)}
        >
          <mesh position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.02, 0.18, 10]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.19, 0]} castShadow>
            <sphereGeometry args={[0.048, 12, 12]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#b91c1c"
              emissiveIntensity={hornPressed || hoveredControl === 'horn' ? 0.9 : 0.2}
              roughness={0.3}
            />
          </mesh>
        </group>
        <mesh position={[0, 0.032, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.18, 0.055]} />
          <meshBasicMaterial map={hornPlate} />
        </mesh>
        {(showLabels || hoveredControl === 'horn') && (
          <Html position={[0.06, 0.34, 0]} center distanceFactor={3.5}>
            <div className="cab-3d-callout" data-theme={theme}>H: Horn</div>
          </Html>
        )}
      </group>

      {/* Floating 3D Callout Tags for Master Controller, Doors & Vigilance/ATO */}
      {(showLabels || hoveredControl === 'master' || hoveredControl === 'notchUp' || hoveredControl === 'notchDown') && (
        <Html position={[-0.78, 0.85, 0.2]} center distanceFactor={3.5}>
          <div className="cab-3d-callout" data-theme={theme}>
            {isMetro ? 'W/S: Manual Throttle' : 'W/S: Throttle / Brake'}
          </div>
        </Html>
      )}
      {(showLabels || hoveredControl === 'doorLeft' || hoveredControl === 'doorRight') && (
        <Html position={[0.1, 0.62, 0.28]} center distanceFactor={3.5}>
          <div className="cab-3d-callout" data-theme={theme}>
            {isMetro ? 'L/R: Train + PSD Doors' : 'L/R: Platform Doors'}
          </div>
        </Html>
      )}
      {(showLabels || hoveredControl === 'vigilance') && (
        <Html position={[0.68, 0.64, 0.28]} center distanceFactor={3.5}>
          <div className="cab-3d-callout" data-theme={theme}>
            {isMetro ? 'G: ATO Auto-Drive' : 'Space: Vigilance'}
          </div>
        </Html>
      )}
    </group>
  );
}
