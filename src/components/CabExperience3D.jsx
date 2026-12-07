import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import CabInterior3D from './CabInterior3D';
import MetroPassengerFront3D from './MetroPassengerFront3D';
import TrackWorld3D from './TrackWorld3D';

function CameraRig({ speedKmh, isLightRail, isMetro }) {
  const baseY = isLightRail ? 2.45 : isMetro ? 2.52 : 2.65;
  const jointTimer = useRef(0);

  useFrame(({ camera, clock }, delta) => {
    const t = clock.elapsedTime;
    const speedMs = (speedKmh || 0) / 3.6;

    // Subtle lateral sway + periodic track-joint vibration (extra smooth on Metro continuous welded rail)
    const swayScale = isMetro ? 0.0005 : 0.001;
    const swayX = speedMs > 0.5 ? Math.sin(t * 3.4) * Math.min(0.022, speedMs * swayScale) : 0;
    jointTimer.current += speedMs * delta;
    const jointPulse =
      !isMetro && speedMs > 2 && jointTimer.current % 18 < 0.7 ? Math.sin(t * 48) * 0.012 : 0;

    camera.position.x = swayX;
    camera.position.y = baseY + jointPulse;
    camera.position.z = 0.05;
    camera.rotation.z = -swayX * 0.3;
    camera.lookAt(swayX * 0.3, isMetro ? baseY - 0.14 : baseY - 0.38, -25);
  });

  return null;
}

export default function CabExperience3D({
  line,
  train,
  environment,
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
  theme,
  isMetro = false,
  manualDockActive = false,
  occFault = null,
  onNotchChange,
  onDoorPress,
  onVigilancePress,
  onHornPress,
  onGuardBellClick,
}) {
  const isLightRail = line.mode === 'light_rail';

  return (
    <div className="cab-canvas-mount" id="cab-3d-viewport">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [0, isLightRail ? 2.45 : isMetro ? 2.52 : 2.65, 0.05],
          fov: isMetro ? 66 : 62,
          near: 0.08,
          far: 380,
        }}
      >
        <CameraRig speedKmh={speedKmh} isLightRail={isLightRail} isMetro={isMetro} />
        <TrackWorld3D
          environment={environment}
          speedKmh={speedKmh}
          distanceToNextMeters={distanceToNextMeters}
          nextStop={nextStop}
          line={line}
          doorsOpenSide={doorsOpenSide}
        />
        {isMetro ? (
          <MetroPassengerFront3D
            nextStop={nextStop}
            distanceToNextMeters={distanceToNextMeters}
            manualDockActive={manualDockActive}
            occFaultType={occFault}
          />
        ) : (
          <CabInterior3D
            line={line}
            train={train}
            notch={notch}
            speedKmh={speedKmh}
            brakePressureKpa={brakePressureKpa}
            nextStop={nextStop}
            distanceToNextMeters={distanceToNextMeters}
            doorsOpenSide={doorsOpenSide}
            boardingRemainingSec={boardingRemainingSec}
            stationPhase={stationPhase}
            guardBellActive={guardBellActive}
            vigilanceWarning={vigilanceWarning}
            vigilanceCountdown={vigilanceCountdown}
            interlockBlocked={interlockBlocked}
            showLabels={showLabels}
            theme={theme}
            onNotchChange={onNotchChange}
            onDoorPress={onDoorPress}
            onVigilancePress={onVigilancePress}
            onHornPress={onHornPress}
            onGuardBellClick={onGuardBellClick}
          />
        )}
      </Canvas>
    </div>
  );
}
