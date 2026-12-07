import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

function RoofPantograph({ y = 3.92, z = -1.6 }) {
  return (
    <group position={[0, y, z]}>
      {/* Insulator base */}
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[1.1, 0.12, 0.9]} />
        <meshStandardMaterial color="#334155" roughness={0.6} />
      </mesh>
      {/* Lower arm */}
      <mesh position={[0, 0.42, 0.28]} rotation={[0.55, 0, 0]}>
        <boxGeometry args={[0.1, 0.85, 0.08]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Upper arm */}
      <mesh position={[0, 0.88, 0.12]} rotation={[-0.65, 0, 0]}>
        <boxGeometry args={[0.08, 0.85, 0.08]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
      </mesh>
      {/* Contact collector head */}
      <mesh position={[0, 1.18, -0.18]}>
        <boxGeometry args={[1.55, 0.07, 0.2]} />
        <meshStandardMaterial color="#f59e0b" metalness={0.6} roughness={0.35} />
      </mesh>
    </group>
  );
}

function HeavyRailDoubleDeckModel({ trainId, lineColor }) {
  const isTangara = trainId === 'tangara_t_set';
  const isWaratah = trainId === 'waratah_b_set';
  const isMillennium = trainId === 'millennium_m_set';
  const isOscar = trainId === 'oscar_h_set';
  const isMariyung = trainId === 'mariyung_d_set';

  const noseColor = isTangara
    ? '#f97316'
    : isWaratah
    ? '#f97316'
    : isMillennium
    ? '#facc15'
    : isOscar
    ? '#f59e0b'
    : '#f99d1c';

  const stripeColor = isMariyung
    ? '#6b21a8'
    : isTangara
    ? '#facc15'
    : lineColor || '#f97316';

  const noseSlope = isTangara ? 0.32 : isMariyung ? 0.24 : 0.14;

  return (
    <group>
      {/* Main stainless-steel ribbed double-decker body */}
      <mesh position={[0, 2.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.95, 3.65, 11.4]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.62} roughness={0.3} />
      </mesh>

      {/* Roof crown */}
      <mesh position={[0, 3.96, 0]} castShadow>
        <boxGeometry args={[2.55, 0.22, 11.0]} />
        <meshStandardMaterial color="#64748b" metalness={0.4} roughness={0.55} />
      </mesh>

      {/* Iconic front cab nose (sloped for Tangara, angular for Mariyung, curved/bold for Waratah/OSCAR) */}
      <mesh position={[0, 2.02, 5.95]} rotation={[noseSlope, 0, 0]} castShadow>
        <boxGeometry args={[2.92, 3.35, 1.35]} />
        <meshStandardMaterial color="#0f172a" roughness={0.42} metalness={0.35} />
      </mesh>

      {/* Nose livery lower mask / bumper */}
      <mesh position={[0, 0.85, 6.62]} castShadow>
        <boxGeometry args={[2.96, 1.05, 0.45]} />
        <meshStandardMaterial color={noseColor} roughness={0.36} metalness={0.2} />
      </mesh>

      {/* Tangara iconic yellow/orange cab brow or Mariyung gold brow */}
      <mesh position={[0, 3.45, 6.22]}>
        <boxGeometry args={[2.75, 0.28, 0.35]} />
        <meshStandardMaterial color={stripeColor} roughness={0.4} />
      </mesh>

      {/* Illuminated destination board on front */}
      <mesh position={[0, 3.08, 6.45]}>
        <boxGeometry args={[1.45, 0.26, 0.08]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.6} />
      </mesh>

      {/* Side livery band (both sides) */}
      {[-1.49, 1.49].map((x) => (
        <group key={x}>
          <mesh position={[x, 1.15, 0]}>
            <boxGeometry args={[0.05, 0.46, 11.42]} />
            <meshStandardMaterial color={noseColor} roughness={0.38} />
          </mesh>
          <mesh position={[x, 0.82, 0]}>
            <boxGeometry args={[0.05, 0.16, 11.42]} />
            <meshStandardMaterial color={stripeColor} roughness={0.38} />
          </mesh>
          {/* Upper deck windows */}
          <mesh position={[x, 2.95, 0]}>
            <boxGeometry args={[0.05, 0.88, 9.6]} />
            <meshStandardMaterial color="#0f172a" roughness={0.14} metalness={0.85} />
          </mesh>
          {/* Lower deck windows */}
          <mesh position={[x, 1.85, 0]}>
            <boxGeometry args={[0.05, 0.72, 9.6]} />
            <meshStandardMaterial color="#0f172a" roughness={0.14} metalness={0.85} />
          </mesh>
          {/* Stainless ribbed side strips */}
          {[2.4, 1.42].map((ry) => (
            <mesh key={ry} position={[x, ry, 0]}>
              <boxGeometry args={[0.06, 0.07, 11.3]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Twin warm headlights + marker lights */}
      {[-0.82, 0.82].map((hx) => (
        <mesh key={hx} position={[hx, 1.05, 6.86]}>
          <sphereGeometry args={[0.17, 14, 14]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={2.8} />
        </mesh>
      ))}

      {/* Heavy rail bogies & wheels */}
      {[-3.6, 3.6].map((bz) => (
        <group key={bz} position={[0, 0.36, bz]}>
          <mesh castShadow>
            <boxGeometry args={[2.3, 0.62, 2.4]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} />
          </mesh>
        </group>
      ))}

      <RoofPantograph y={4.04} z={-1.8} />
    </group>
  );
}

function UrbosTramModel() {
  return (
    <group>
      {/* 3-module articulated CAF Urbos 3 low-floor tram */}
      {[-4.3, 0, 4.3].map((mz, idx) => (
        <group key={mz} position={[0, 1.55, mz]}>
          {/* Lower red skirt */}
          <mesh position={[0, -0.78, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.68, 0.72, 3.7]} />
            <meshStandardMaterial color="#be1622" roughness={0.36} metalness={0.18} />
          </mesh>
          {/* Upper sleek white/glass body */}
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.65, 1.38, 3.7]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.2} />
          </mesh>
          {/* Red roof header */}
          <mesh position={[0, 1.06, 0]} castShadow>
            <boxGeometry args={[2.62, 0.26, 3.65]} />
            <meshStandardMaterial color="#be1622" roughness={0.4} />
          </mesh>
          {/* Panoramic side windows */}
          {[-1.34, 1.34].map((x) => (
            <mesh key={x} position={[x, 0.22, 0]}>
              <boxGeometry args={[0.04, 1.05, 3.25]} />
              <meshStandardMaterial color="#0f172a" roughness={0.12} metalness={0.85} />
            </mesh>
          ))}
          {/* Front panoramic nose on lead module */}
          {idx === 2 && (
            <group position={[0, 0, 2.05]}>
              <mesh position={[0, 0.15, 0]} rotation={[0.16, 0, 0]} castShadow>
                <boxGeometry args={[2.6, 1.65, 0.65]} />
                <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.6} />
              </mesh>
              <mesh position={[0, -0.75, 0.18]}>
                <boxGeometry args={[2.64, 0.68, 0.45]} />
                <meshStandardMaterial color="#be1622" roughness={0.35} />
              </mesh>
              {[-0.78, 0.78].map((hx) => (
                <mesh key={hx} position={[hx, -0.66, 0.42]}>
                  <sphereGeometry args={[0.13, 12, 12]} />
                  <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={2.6} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      ))}

      {/* Articulated black accordion bellows */}
      {[-2.15, 2.15].map((az) => (
        <mesh key={az} position={[0, 1.55, az]}>
          <boxGeometry args={[2.4, 2.15, 0.65]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
      ))}

      <RoofPantograph y={2.75} z={0} />
    </group>
  );
}

function AlstomMetropolisModel() {
  return (
    <group>
      {/* Sleek single-deck white & Sydney Metro teal body */}
      <mesh position={[0, 1.72, -0.2]} castShadow receiveShadow>
        <boxGeometry args={[2.94, 2.75, 11.4]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.28} metalness={0.18} />
      </mesh>

      {/* Sydney Metro teal roof crown & aerodynamic fairing */}
      <mesh position={[0, 3.22, -0.2]} castShadow>
        <boxGeometry args={[2.68, 0.34, 11.1]} />
        <meshStandardMaterial color="#168388" roughness={0.35} metalness={0.25} />
      </mesh>

      {/* Lower teal skirt & side stripe */}
      {[-1.48, 1.48].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.62, -0.2]}>
            <boxGeometry args={[0.05, 0.56, 11.42]} />
            <meshStandardMaterial color="#168388" roughness={0.36} />
          </mesh>
          {/* Continuous flush dark side windows & flush doors */}
          <mesh position={[x, 1.92, -0.2]}>
            <boxGeometry args={[0.05, 1.18, 10.4]} />
            <meshStandardMaterial color="#0f172a" roughness={0.12} metalness={0.85} />
          </mesh>
          {/* Flush silver door seam accents */}
          {[-3.4, 0.2, 3.6].map((dz) => (
            <mesh key={dz} position={[x, 1.72, dz]}>
              <boxGeometry args={[0.06, 2.15, 0.08]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.25} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Aerodynamic raked white/teal front nose */}
      <mesh position={[0, 1.58, 5.9]} rotation={[0.26, 0, 0]} castShadow>
        <boxGeometry args={[2.9, 2.55, 1.35]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.25} metalness={0.2} />
      </mesh>
      {/* Signature HUGE panoramic front observation window */}
      <mesh position={[0, 1.88, 6.48]} rotation={[0.26, 0, 0]}>
        <boxGeometry args={[2.56, 1.56, 0.26]} />
        <meshStandardMaterial color="#0b1324" roughness={0.08} metalness={0.9} />
      </mesh>
      {/* Teal lower bumper & front accent */}
      <mesh position={[0, 0.68, 6.56]} castShadow>
        <boxGeometry args={[2.92, 0.72, 0.52]} />
        <meshStandardMaterial color="#168388" roughness={0.34} />
      </mesh>
      {/* Sleek LED headlight bar */}
      {[-0.95, 0.95].map((hx) => (
        <mesh key={hx} position={[hx, 0.96, 6.84]}>
          <boxGeometry args={[0.52, 0.12, 0.08]} />
          <meshStandardMaterial color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={2.8} />
        </mesh>
      ))}

      {/* Bogies */}
      {[-3.6, 3.6].map((bz) => (
        <mesh key={bz} position={[0, 0.34, bz]}>
          <boxGeometry args={[2.3, 0.56, 2.3]} />
          <meshStandardMaterial color="#1e293b" roughness={0.75} />
        </mesh>
      ))}

      <RoofPantograph y={3.4} z={-1.8} />
    </group>
  );
}

function ShowcaseScene({ trainId, lineColor, enteringCab, theme = 'light' }) {
  const turntableRef = useRef(null);
  const controlsRef = useRef(null);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05);
    if (enteringCab) {
      // Smoothly zoom camera right into the front cab windshield!
      camera.position.lerp(new THREE.Vector3(0, 2.55, 8.2), Math.min(1, dt * 6.5));
      if (controlsRef.current) {
        controlsRef.current.target.lerp(new THREE.Vector3(0, 2.35, 3.0), Math.min(1, dt * 6.5));
        controlsRef.current.update();
      }
      if (turntableRef.current) {
        turntableRef.current.rotation.y = THREE.MathUtils.lerp(
          turntableRef.current.rotation.y,
          0,
          Math.min(1, dt * 7)
        );
      }
      return;
    }

    if (turntableRef.current) {
      turntableRef.current.rotation.y += dt * 0.28;
    }
  });

  const isTram = trainId === 'caf_urbos_3';
  const isMetro = trainId === 'alstom_metropolis';
  const isLight = theme === 'light';
  const studioBg = isLight ? '#e8eef5' : '#0d1526';

  return (
    <>
      <color attach="background" args={[studioBg]} />
      <fog attach="fog" args={[studioBg, 19, 44]} />
      <ambientLight intensity={isLight ? 1.25 : 0.72} />
      <directionalLight
        position={[10, 16, 12]}
        intensity={isLight ? 2.15 : 1.7}
        color={isLight ? '#ffffff' : '#fff5e0'}
        castShadow
      />
      <directionalLight
        position={[-10, 8, -8]}
        intensity={isLight ? 0.9 : 0.35}
        color={isLight ? '#dbeafe' : '#38bdf8'}
      />
      {!isLight && <pointLight position={[-8, 6, -6]} intensity={1.2} color="#38bdf8" />}

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 2.15}
        target={[0, 1.85, 0]}
      />

      <group ref={turntableRef}>
        {/* Ballast & Track Section */}
        <mesh position={[0, -0.18, 0]} receiveShadow>
          <boxGeometry args={[5.2, 0.36, 18]} />
          <meshStandardMaterial color={isLight ? '#94a3b8' : '#334155'} roughness={0.92} />
        </mesh>
        <mesh position={[-0.72, 0.06, 0]}>
          <boxGeometry args={[0.1, 0.14, 18]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0.72, 0.06, 0]}>
          <boxGeometry args={[0.1, 0.14, 18]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        {Array.from({ length: 11 }, (_, i) => (
          <mesh key={i} position={[0, 0.02, -7.5 + i * 1.5]}>
            <boxGeometry args={[2.5, 0.08, 0.28]} />
            <meshStandardMaterial color={isLight ? '#64748b' : '#475569'} roughness={0.9} />
          </mesh>
        ))}

        {/* Overhead Catenary Masts & Contact Wire */}
        {[-6.5, 6.5].map((mz) => (
          <group key={mz} position={[0, 0, mz]}>
            <mesh position={[-2.6, 2.8, 0]}>
              <boxGeometry args={[0.2, 5.6, 0.2]} />
              <meshStandardMaterial color="#64748b" metalness={0.55} />
            </mesh>
            <mesh position={[2.6, 2.8, 0]}>
              <boxGeometry args={[0.2, 5.6, 0.2]} />
              <meshStandardMaterial color="#64748b" metalness={0.55} />
            </mesh>
            <mesh position={[0, 5.35, 0]}>
              <boxGeometry args={[5.4, 0.18, 0.18]} />
              <meshStandardMaterial color="#64748b" metalness={0.55} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 5.15, 0]}>
          <boxGeometry args={[0.04, 0.04, 18]} />
          <meshBasicMaterial color={isLight ? '#475569' : '#94a3b8'} />
        </mesh>

        {/* Active Train Model */}
        {isTram ? (
          <UrbosTramModel />
        ) : isMetro ? (
          <AlstomMetropolisModel />
        ) : (
          <HeavyRailDoubleDeckModel trainId={trainId} lineColor={lineColor} />
        )}
      </group>
    </>
  );
}

export default function TrainShowcase3D({ train, line, enteringCab, theme = 'light' }) {
  return (
    <div className="showcase-3d-frame" id="train-showcase-3d" data-theme={theme}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [9.2, 4.2, 10.6], fov: 40 }}>
        <ShowcaseScene
          trainId={train?.id || 'tangara_t_set'}
          lineColor={line?.badgeColor}
          enteringCab={enteringCab}
          theme={theme}
        />
      </Canvas>
      <div className="showcase-overlay-badge">
        <span>
          {train?.id === 'alstom_metropolis'
            ? 'GoA4 DRIVERLESS · PANORAMIC FRONT OBSERVATION WINDOW'
            : '3D TURNTABLE · DRAG TO ORBIT'}
        </span>
        <strong>{train?.name}</strong>
      </div>
    </div>
  );
}
