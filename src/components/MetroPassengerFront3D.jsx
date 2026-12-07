import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function MetroPassengerFront3D({
  nextStop,
  distanceToNextMeters,
  manualDockActive = false,
  occFaultType = null,
}) {
  const hatchRef = useRef(null);
  const [pidTexture, setPidTexture] = useState(null);
  const pidCanvasRef = useRef(null);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 64;
    pidCanvasRef.current = canvas;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    setPidTexture(tex);
    return () => {
      tex.dispose();
    };
  }, []);

  useEffect(() => {
    const canvas = pidCanvasRef.current;
    if (!canvas || !pidTexture) return;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#071019';
    ctx.fillRect(0, 0, 512, 64);

    // Sydney Metro teal left accent bar
    ctx.fillStyle = '#168388';
    ctx.fillRect(0, 0, 74, 64);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M1', 37, 33);

    ctx.textAlign = 'left';
    ctx.fillStyle = occFaultType ? '#fbbf24' : '#e2e8f0';
    ctx.font = 'bold 22px JetBrains Mono, monospace';
    const distLabel =
      distanceToNextMeters >= 1000
        ? `${(distanceToNextMeters / 1000).toFixed(2)} km`
        : `${Math.max(0, Math.round(distanceToNextMeters))} m`;
    const msg =
      occFaultType === 'psd_fault'
        ? 'OCC: PSD SENSOR CHECK'
        : occFaultType === 'speed_zone'
        ? 'OCC: 40 KM/H SPEED ZONE'
        : occFaultType === 'manual_dock'
        ? 'OCC: MANUAL BERTH DOCK'
        : `NEXT: ${nextStop?.stationName || 'SYDENHAM'} (${distLabel})`;
    ctx.fillText(msg, 92, 33, 405);

    pidTexture.needsUpdate = true;
  }, [nextStop?.stationName, distanceToNextMeters, occFaultType, pidTexture]);

  // Animate concealed emergency manual override cover flipping open during berth alignment fault
  useFrame((_, delta) => {
    if (hatchRef.current) {
      const targetRot = manualDockActive ? -1.45 : 0;
      hatchRef.current.rotation.x = THREE.MathUtils.lerp(
        hatchRef.current.rotation.x,
        targetRot,
        Math.min(1, delta * 9)
      );
    }
  });

  return (
    <group position={[0, 1.5, -1.45]}>
      {/* Soft clean white/teal passenger saloon interior lighting */}
      <pointLight position={[0, 1.8, 0.9]} intensity={1.8} distance={5.5} color="#f0fdfa" />

      {/* ===== UNOBSTRUCTED PANORAMIC FRONT PASSENGER WINDOW FRAME (NO DRIVER CAB DESK!) ===== */}
      {/* Wide left & right curved saloon pillars */}
      <mesh position={[-2.05, 1.2, -0.2]} castShadow>
        <boxGeometry args={[0.26, 2.75, 0.4]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.4} metalness={0.15} />
      </mesh>
      <mesh position={[2.05, 1.2, -0.2]} castShadow>
        <boxGeometry args={[0.26, 2.75, 0.4]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.4} metalness={0.15} />
      </mesh>

      {/* Overhead passenger saloon header + Sydney Metro teal strip + digital PID */}
      <mesh position={[0, 2.48, -0.15]} castShadow>
        <boxGeometry args={[4.35, 0.34, 0.55]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh position={[0, 2.3, -0.02]}>
        <boxGeometry args={[3.95, 0.06, 0.08]} />
        <meshStandardMaterial color="#168388" emissive="#0d9488" emissiveIntensity={0.45} />
      </mesh>
      {/* Overhead Passenger Information Display (PID) */}
      <mesh position={[0, 2.44, 0.14]}>
        <planeGeometry args={[1.65, 0.2]} />
        {pidTexture ? (
          <meshBasicMaterial key="pid-ready" map={pidTexture} toneMapped={false} />
        ) : (
          <meshBasicMaterial key="pid-init" color="#071019" />
        )}
      </mesh>

      {/* ===== LOW-PROFILE FRONT PASSENGER WINDOW LEDGE & CONCEALED EMERGENCY COVER ===== */}
      <mesh position={[0, 0.28, -0.22]} castShadow receiveShadow>
        <boxGeometry args={[4.1, 0.44, 0.52]} />
        <meshStandardMaterial color="#1e293b" roughness={0.55} metalness={0.25} />
      </mesh>
      {/* Sleek Sydney Metro teal trim edge along window sill */}
      <mesh position={[0, 0.51, 0.02]}>
        <boxGeometry args={[3.9, 0.045, 0.06]} />
        <meshStandardMaterial color="#168388" roughness={0.35} />
      </mesh>

      {/* Concealed Emergency Manual Override Hatch (center of window ledge) */}
      <group position={[0, 0.51, -0.18]}>
        {/* Recessed glowing emergency override bay beneath cover */}
        <mesh position={[0, -0.02, 0]}>
          <boxGeometry args={[0.72, 0.04, 0.28]} />
          <meshStandardMaterial
            color={manualDockActive ? '#f97316' : '#0f172a'}
            emissive={manualDockActive ? '#ea580c' : '#000000'}
            emissiveIntensity={manualDockActive ? 1.2 : 0}
          />
        </mesh>
        {/* Hinged brushed-steel cover that flips open during manual dock fault */}
        <group ref={hatchRef} position={[0, 0.01, -0.14]}>
          <mesh position={[0, 0.015, 0.14]} castShadow>
            <boxGeometry args={[0.76, 0.035, 0.3]} />
            <meshStandardMaterial color="#475569" roughness={0.38} metalness={0.6} />
          </mesh>
        </group>
      </group>

      {/* ===== SIGNATURE FRONT PASSENGER STAINLESS-STEEL HANDRAIL ===== */}
      {/* Horizontal grab bar across panoramic observation glass */}
      <mesh position={[0, 0.88, -0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.026, 0.026, 3.65, 14]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
      </mesh>
      {/* Handrail stanchions */}
      {[-1.55, 0, 1.55].map((x) => (
        <mesh key={x} position={[x, 0.68, -0.02]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.42, 10]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
        </mesh>
      ))}

      {/* ===== FLANKING SYDNEY METRO LONGITUDINAL PASSENGER SEATS (LEFT & RIGHT) ===== */}
      {[-1.72, 1.72].map((sx) => (
        <group key={sx} position={[sx, 0.18, 0.55]}>
          {/* Seat cushion (Sydney Metro teal fabric) */}
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.14, 1.25]} />
            <meshStandardMaterial color="#168388" roughness={0.8} />
          </mesh>
          {/* Backrest */}
          <mesh position={[sx < 0 ? -0.2 : 0.2, 0.54, 0]} castShadow>
            <boxGeometry args={[0.12, 0.62, 1.25]} />
            <meshStandardMaterial color="#0f766e" roughness={0.8} />
          </mesh>
          {/* Charcoal seat base */}
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.44, 0.16, 1.2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
