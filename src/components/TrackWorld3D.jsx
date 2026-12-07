import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

function createStationSignTexture(stationName, lineCode, badgeColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = badgeColor || '#005AA3';
  ctx.fillRect(0, 0, 512, 18);

  // Line badge
  ctx.fillStyle = badgeColor || '#005AA3';
  ctx.fillRect(20, 36, 82, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lineCode || 'T4', 61, 67);

  // Station name
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(stationName, 120, 67, 376);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createStopMarkerTexture(label = '8-CAR STOP') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSpeedBoardTexture(speedKmh) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 46px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(speedKmh), 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const SLEEPER_COUNT = 90;
const SLEEPER_SPACING = 2.4;
const PROP_SPACING = 18;
const TUNNEL_SPACING = 14;

export default function TrackWorld3D({
  environment,
  speedKmh,
  distanceToNextMeters,
  nextStop,
  line,
  doorsOpenSide,
}) {
  const { scene } = useThree();
  const sleeperGroupRef = useRef(null);
  const tunnelPropsRef = useRef(null);
  const suburbanPropsRef = useRef(null);
  const viaductPropsRef = useRef(null);
  const streetPropsRef = useRef(null);
  const scrollRef = useRef(0);
  const psdGroupRef = useRef(null);
  const psdProgressRef = useRef(0);

  const isLightRail = line.mode === 'light_rail';
  const isMetro = line.mode === 'metro';
  const env = environment || 'surface_suburban';

  // Textures
  const stationSignTex = useMemo(
    () =>
      createStationSignTexture(
        nextStop?.stationName || 'Central',
        line.code,
        line.badgeColor
      ),
    [nextStop?.stationName, line.code, line.badgeColor]
  );

  const stopMarkerTex = useMemo(
    () =>
      createStopMarkerTexture(
        isLightRail ? 'TRAM STOP' : isMetro ? '6-CAR METRO' : '8-CAR STOP'
      ),
    [isLightRail, isMetro]
  );

  const speedBoardTex = useMemo(
    () => createSpeedBoardTexture(nextStop?.maxSpeedKmh || 60),
    [nextStop?.maxSpeedKmh]
  );

  useEffect(() => {
    return () => {
      stationSignTex.dispose();
      stopMarkerTex.dispose();
      speedBoardTex.dispose();
    };
  }, [stationSignTex, stopMarkerTex, speedBoardTex]);

  // Update sky background and fog smoothly per environment
  useEffect(() => {
    if (env === 'underground_tunnel') {
      scene.background = new THREE.Color('#070a12');
      scene.fog = new THREE.Fog('#070a12', 18, 130);
    } else if (env === 'elevated_viaduct') {
      scene.background = new THREE.Color('#66b3e0');
      scene.fog = new THREE.Fog('#93cce9', 50, 240);
    } else if (env === 'street_tramway') {
      scene.background = new THREE.Color('#78b7d4');
      scene.fog = new THREE.Fog('#a5d0e3', 45, 220);
    } else {
      scene.background = new THREE.Color('#6db8e6');
      scene.fog = new THREE.Fog('#a8d6f0', 55, 250);
    }
  }, [env, scene]);

  // Precomputed indices for repeating chunky Roblox-style props
  const sleeperIndices = useMemo(
    () => Array.from({ length: SLEEPER_COUNT }, (_, i) => i),
    []
  );
  const propIndices = useMemo(() => Array.from({ length: 16 }, (_, i) => i), []);
  const tunnelIndices = useMemo(() => Array.from({ length: 18 }, (_, i) => i), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const speedMs = (speedKmh || 0) / 3.6;
    scrollRef.current += speedMs * dt;

    if (sleeperGroupRef.current) {
      sleeperGroupRef.current.position.z = scrollRef.current % SLEEPER_SPACING;
    }
    if (tunnelPropsRef.current) {
      tunnelPropsRef.current.position.z = scrollRef.current % TUNNEL_SPACING;
    }
    if (suburbanPropsRef.current) {
      suburbanPropsRef.current.position.z = scrollRef.current % PROP_SPACING;
    }
    if (viaductPropsRef.current) {
      viaductPropsRef.current.position.z = (scrollRef.current * 0.65) % PROP_SPACING;
    }
    if (streetPropsRef.current) {
      streetPropsRef.current.position.z = scrollRef.current % PROP_SPACING;
    }

    // Smoothly animate synchronized glass Platform Screen Doors (PSDs) on Sydney Metro
    if (psdGroupRef.current) {
      const targetOpen = isMetro && doorsOpenSide === nextStop?.platformSide ? 1 : 0;
      psdProgressRef.current = THREE.MathUtils.lerp(
        psdProgressRef.current,
        targetOpen,
        Math.min(1, dt * 4.5)
      );
      psdGroupRef.current.children.forEach((doorPair) => {
        const leftLeaf = doorPair.children[0];
        const rightLeaf = doorPair.children[1];
        if (leftLeaf && rightLeaf) {
          leftLeaf.position.z = -0.58 - psdProgressRef.current * 0.92;
          rightLeaf.position.z = 0.58 + psdProgressRef.current * 0.92;
        }
      });
    }
  });

  // Block signal aspect color
  const signalColor =
    doorsOpenSide || distanceToNextMeters < 18
      ? '#ef4444'
      : distanceToNextMeters < 380
      ? '#facc15'
      : '#22c55e';

  const platformVisible = distanceToNextMeters <= 280 && distanceToNextMeters >= -70;
  const sideSign = nextStop?.platformSide === 'left' ? -1 : 1;

  return (
    <group>
      {/* Dynamic world lighting */}
      <ambientLight intensity={env === 'underground_tunnel' ? 0.45 : 0.95} />
      <directionalLight
        position={[35, 65, 25]}
        intensity={env === 'underground_tunnel' ? 0.25 : 1.45}
        color="#fff6e5"
        castShadow
      />

      {/* Ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, -140]} receiveShadow>
        <planeGeometry args={[240, 360]} />
        <meshStandardMaterial
          color={
            env === 'underground_tunnel'
              ? '#0f172a'
              : env === 'street_tramway'
              ? '#334155'
              : env === 'elevated_viaduct'
              ? '#1e3a5f'
              : '#3f6212'
          }
          roughness={0.95}
        />
      </mesh>

      {/* Ballast bed */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, -140]} receiveShadow>
        <planeGeometry args={[5.4, 360]} />
        <meshStandardMaterial
          color={env === 'underground_tunnel' ? '#1e293b' : '#475569'}
          roughness={1}
        />
      </mesh>

      {/* Standard gauge rails (1435mm) */}
      <mesh position={[-0.72, 0.1, -140]}>
        <boxGeometry args={[0.1, 0.16, 360]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0.72, 0.1, -140]}>
        <boxGeometry args={[0.1, 0.16, 360]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Overhead 1500V / 750V DC contact wire */}
      <mesh position={[0, 5.25, -140]}>
        <boxGeometry args={[0.04, 0.04, 360]} />
        <meshBasicMaterial color="#94a3b8" />
      </mesh>

      {/* Chunky Roblox-style scrolling sleepers */}
      <group ref={sleeperGroupRef}>
        {sleeperIndices.map((i) => (
          <mesh key={i} position={[0, 0.04, -i * SLEEPER_SPACING]} receiveShadow>
            <boxGeometry args={[2.5, 0.1, 0.34]} />
            <meshStandardMaterial color="#64748b" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* ===== ENVIRONMENT: UNDERGROUND TUNNEL (Warm Sodium Lights) ===== */}
      {env === 'underground_tunnel' && (
        <group>
          <mesh
            position={[0, 2.2, -130]}
            rotation={[0, Math.PI / 2, Math.PI / 2]}
          >
            <cylinderGeometry args={[4.6, 4.6, 290, 16, 1, true, 0, Math.PI]} />
            <meshStandardMaterial color="#1e2532" roughness={0.95} side={THREE.BackSide} />
          </mesh>
          <group ref={tunnelPropsRef}>
            {tunnelIndices.map((i) => {
              const z = -i * TUNNEL_SPACING;
              return (
                <group key={i} position={[0, 0, z]}>
                  <mesh position={[-4.2, 2.8, 0]}>
                    <boxGeometry args={[0.55, 5.6, 0.65]} />
                    <meshStandardMaterial color="#111827" roughness={0.85} />
                  </mesh>
                  <mesh position={[4.2, 2.8, 0]}>
                    <boxGeometry args={[0.55, 5.6, 0.65]} />
                    <meshStandardMaterial color="#111827" roughness={0.85} />
                  </mesh>
                  {/* Warm sodium tunnel lamps */}
                  <mesh position={[-3.7, 4.4, 0]}>
                    <boxGeometry args={[0.24, 0.18, 2.6]} />
                    <meshStandardMaterial
                      color="#fde68a"
                      emissive="#f59e0b"
                      emissiveIntensity={2.2}
                    />
                  </mesh>
                  <mesh position={[3.7, 4.4, 0]}>
                    <boxGeometry args={[0.24, 0.18, 2.6]} />
                    <meshStandardMaterial
                      color="#fde68a"
                      emissive="#f59e0b"
                      emissiveIntensity={2.2}
                    />
                  </mesh>
                </group>
              );
            })}
          </group>
        </group>
      )}

      {/* ===== ENVIRONMENT: ELEVATED VIADUCT ===== */}
      {env === 'elevated_viaduct' && (
        <group>
          <mesh position={[-3.3, 0.72, -135]} castShadow receiveShadow>
            <boxGeometry args={[0.55, 1.45, 300]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
          </mesh>
          <mesh position={[3.3, 0.72, -135]} castShadow receiveShadow>
            <boxGeometry args={[0.55, 1.45, 300]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
          </mesh>
          <group ref={viaductPropsRef}>
            {propIndices.map((i) => {
              const z = -i * PROP_SPACING;
              const h = 11 + (i % 4) * 6;
              return (
                <group key={i} position={[0, 0, z]}>
                  {/* Blocky Sydney skyline towers below viaduct */}
                  <mesh position={[-18 - (i % 3) * 5, h / 2 - 11, 0]}>
                    <boxGeometry args={[7, h, 7]} />
                    <meshStandardMaterial color="#475569" roughness={0.75} />
                  </mesh>
                  <mesh position={[19 + (i % 3) * 5, h / 2 - 11, -6]}>
                    <boxGeometry args={[7, h + 3, 7]} />
                    <meshStandardMaterial color="#334155" roughness={0.75} />
                  </mesh>
                </group>
              );
            })}
          </group>
        </group>
      )}

      {/* ===== ENVIRONMENT: SURFACE SUBURBAN ===== */}
      {env === 'surface_suburban' && (
        <group ref={suburbanPropsRef}>
          {propIndices.map((i) => {
            const z = -i * PROP_SPACING;
            return (
              <group key={i} position={[0, 0, z]}>
                {/* Overhead catenary steel gantry */}
                <mesh position={[-3.2, 3.1, 0]} castShadow>
                  <boxGeometry args={[0.28, 6.2, 0.28]} />
                  <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.5} />
                </mesh>
                <mesh position={[3.2, 3.1, 0]} castShadow>
                  <boxGeometry args={[0.28, 6.2, 0.28]} />
                  <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.5} />
                </mesh>
                <mesh position={[0, 5.8, 0]}>
                  <boxGeometry args={[6.8, 0.26, 0.26]} />
                  <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.5} />
                </mesh>

                {/* Chunky Roblox-style Eucalyptus trees */}
                <mesh position={[-8.5, 2.2, -5]} castShadow>
                  <boxGeometry args={[0.65, 4.4, 0.65]} />
                  <meshStandardMaterial color="#6b4f3a" roughness={0.9} />
                </mesh>
                <mesh position={[-8.5, 5.4, -5]} castShadow>
                  <boxGeometry args={[3.4, 3.2, 3.4]} />
                  <meshStandardMaterial color="#2e7d52" roughness={0.85} />
                </mesh>

                <mesh position={[9.2, 2.2, -9]} castShadow>
                  <boxGeometry args={[0.65, 4.4, 0.65]} />
                  <meshStandardMaterial color="#6b4f3a" roughness={0.9} />
                </mesh>
                <mesh position={[9.2, 5.6, -9]} castShadow>
                  <boxGeometry args={[3.8, 3.4, 3.8]} />
                  <meshStandardMaterial color="#3b8c5e" roughness={0.85} />
                </mesh>

                {/* Occasional chunky Sydney terrace / suburban house */}
                {i % 2 === 0 && (
                  <group position={[15.5, 2.4, -2]}>
                    <mesh castShadow>
                      <boxGeometry args={[5.5, 4.8, 7.5]} />
                      <meshStandardMaterial color="#d6d3d1" roughness={0.8} />
                    </mesh>
                    <mesh position={[0, 3.1, 0]}>
                      <boxGeometry args={[6.1, 1.4, 8.0]} />
                      <meshStandardMaterial color="#9a3412" roughness={0.8} />
                    </mesh>
                  </group>
                )}
              </group>
            );
          })}
        </group>
      )}

      {/* ===== ENVIRONMENT: STREET TRAMWAY (L1 Hay Street) ===== */}
      {env === 'street_tramway' && (
        <group ref={streetPropsRef}>
          {propIndices.map((i) => {
            const z = -i * PROP_SPACING;
            const h = 11 + (i % 3) * 4;
            return (
              <group key={i} position={[0, 0, z]}>
                <mesh position={[-10, h / 2, 0]} castShadow>
                  <boxGeometry args={[6.5, h, 13]} />
                  <meshStandardMaterial color={i % 2 === 0 ? '#64748b' : '#78716c'} roughness={0.85} />
                </mesh>
                <mesh position={[10, h / 2, 0]} castShadow>
                  <boxGeometry args={[6.5, h, 13]} />
                  <meshStandardMaterial color={i % 2 === 0 ? '#57534e' : '#475569'} roughness={0.85} />
                </mesh>
                {/* Streetlamps */}
                <mesh position={[-4.1, 2.7, 4]}>
                  <boxGeometry args={[0.18, 5.4, 0.18]} />
                  <meshStandardMaterial color="#334155" metalness={0.6} />
                </mesh>
                <mesh position={[4.1, 2.7, 4]}>
                  <boxGeometry args={[0.18, 5.4, 0.18]} />
                  <meshStandardMaterial color="#334155" metalness={0.6} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* ===== TRACKSIDE COLOUR-LIGHT BLOCK SIGNAL & SPEED BOARD ===== */}
      <group position={[-2.6, 0, -Math.max(14, Math.min(85, distanceToNextMeters * 0.35))]}>
        <mesh position={[0, 2.1, 0]} castShadow>
          <boxGeometry args={[0.18, 4.2, 0.18]} />
          <meshStandardMaterial color="#475569" metalness={0.6} />
        </mesh>
        {/* Signal hood */}
        <mesh position={[0, 3.8, 0.12]}>
          <boxGeometry args={[0.42, 0.95, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
        {/* Glowing aspect lens */}
        <mesh position={[0, 3.9, 0.28]}>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshStandardMaterial
            color={signalColor}
            emissive={signalColor}
            emissiveIntensity={2.2}
          />
        </mesh>
        {/* Trackside Speed Limit Board */}
        <mesh position={[0, 2.6, 0.15]}>
          <planeGeometry args={[0.72, 0.72]} />
          <meshBasicMaterial map={speedBoardTex} />
        </mesh>
      </group>

      {/* ===== BLOCKY ROBLOX-STYLE SYDNEY STATION PLATFORM & 8-CAR STOP MARKER ===== */}
      {platformVisible && (
        <group position={[sideSign * 3.7, 0, -distanceToNextMeters]}>
          {/* Main chunky platform deck */}
          <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.4, 1.24, 84]} />
            <meshStandardMaterial color="#64748b" roughness={0.85} />
          </mesh>
          {/* Bright yellow tactile safety edge */}
          <mesh position={[-sideSign * 2.02, 1.26, 0]}>
            <boxGeometry args={[0.3, 0.05, 84]} />
            <meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.35} />
          </mesh>
          {/* Canopy roof */}
          <mesh position={[0, 4.5, 0]} castShadow>
            <boxGeometry args={[4.6, 0.3, 62]} />
            <meshStandardMaterial color="#1e293b" roughness={0.65} />
          </mesh>
          {/* Line colour fascia trim */}
          <mesh position={[-sideSign * 2.31, 4.5, 0]}>
            <boxGeometry args={[0.06, 0.28, 62]} />
            <meshStandardMaterial color={line.badgeColor} />
          </mesh>
          {/* Canopy pillars */}
          {[-24, -8, 8, 24].map((pz) => (
            <mesh key={pz} position={[sideSign * 0.4, 2.8, pz]} castShadow>
              <boxGeometry args={[0.32, 3.2, 0.32]} />
              <meshStandardMaterial color="#334155" metalness={0.4} />
            </mesh>
          ))}
          {/* TfNSW Station Nameplate Sign */}
          <mesh position={[-sideSign * 0.5, 3.45, 16]}>
            <planeGeometry args={[4.8, 1.2]} />
            <meshBasicMaterial map={stationSignTex} />
          </mesh>
          {/* 8-Car Stop / 6-Car Metro Stop Marker Board right at stopping point */}
          <group position={[-sideSign * 1.9, 2.15, -2]}>
            <mesh position={[0, -0.5, 0]}>
              <boxGeometry args={[0.12, 1.5, 0.12]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <mesh position={[0, 0.35, 0.08]}>
              <planeGeometry args={[1.35, 0.68]} />
              <meshBasicMaterial map={stopMarkerTex} />
            </mesh>
          </group>

          {/* Animated Glass Platform Screen Doors (Sydney Metro M1) */}
          {isMetro && (
            <group position={[-sideSign * 2.02, 1.24, 0]}>
              {/* Top Sydney Metro teal PSD header beam */}
              <mesh position={[0, 2.45, 0]}>
                <boxGeometry args={[0.16, 0.24, 72]} />
                <meshStandardMaterial
                  color="#168388"
                  emissive={doorsOpenSide === nextStop?.platformSide ? '#14b8a6' : '#0f766e'}
                  emissiveIntensity={doorsOpenSide === nextStop?.platformSide ? 0.9 : 0.25}
                  roughness={0.35}
                />
              </mesh>
              {/* Fixed glass mullions between sliding doors */}
              {Array.from({ length: 12 }, (_, idx) => {
                const pz = -33 + idx * 6;
                return (
                  <mesh key={`fixed-${pz}`} position={[0, 1.15, pz]}>
                    <boxGeometry args={[0.08, 2.3, 3.2]} />
                    <meshStandardMaterial
                      color="#94a3b8"
                      transparent
                      opacity={0.36}
                      roughness={0.15}
                      metalness={0.4}
                    />
                  </mesh>
                );
              })}
              {/* Animated sliding glass PSD door pairs */}
              <group ref={psdGroupRef}>
                {Array.from({ length: 11 }, (_, idx) => {
                  const pz = -30 + idx * 6;
                  return (
                    <group key={`psd-pair-${pz}`} position={[0, 1.15, pz]}>
                      <mesh position={[0, 0, -0.58]}>
                        <boxGeometry args={[0.09, 2.25, 1.12]} />
                        <meshStandardMaterial
                          color="#bae6fd"
                          transparent
                          opacity={0.55}
                          roughness={0.12}
                          metalness={0.35}
                        />
                      </mesh>
                      <mesh position={[0, 0, 0.58]}>
                        <boxGeometry args={[0.09, 2.25, 1.12]} />
                        <meshStandardMaterial
                          color="#bae6fd"
                          transparent
                          opacity={0.55}
                          roughness={0.12}
                          metalness={0.35}
                        />
                      </mesh>
                    </group>
                  );
                })}
              </group>
            </group>
          )}
        </group>
      )}
    </group>
  );
}
