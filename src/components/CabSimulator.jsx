import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  List,
  FastForward,
  Award,
  X,
} from 'lucide-react';
import CabExperience3D from './CabExperience3D';
import RouteTracker from './RouteTracker';
import { trainAudio } from '../audio/trainAudio';
import { ENVIRONMENT_META } from '../utils/routeHelpers';

export default function CabSimulator({ shift, onExitShift }) {
  const { line, train, stops, destination, totalDistanceKm } = shift;
  const isChopper = train.id === 'tangara_t_set';
  const isLightRail = line.mode === 'light_rail';

  // Simulation state
  const [notch, setNotch] = useState(0); // -3 EMG, -2 FULL, -1 SVC, 0 COAST, 1..4 POWER
  const [speedKmh, setSpeedKmh] = useState(0);
  const [brakePressureKpa, setBrakePressureKpa] = useState(500);
  const [currentStopIndex, setCurrentStopIndex] = useState(0);
  const [distanceToNextMeters, setDistanceToNextMeters] = useState(0);
  const [traveledKm, setTraveledKm] = useState(0);

  // Operational safety & interlock state
  const [doorsOpenSide, setDoorsOpenSide] = useState(null); // null | 'left' | 'right'
  const [stationServed, setStationServed] = useState(false);
  const [awaitingGuardBell, setAwaitingGuardBell] = useState(false);
  const [guardBellActive, setGuardBellActive] = useState(true); // Cleared to depart origin initially
  const [score, setScore] = useState(1000);
  const [statusMessage, setStatusMessage] = useState(
    `Boarded at ${stops[0].stationName}. Click the 3D Master Controller (or press W) to depart.`
  );
  const [statusTone, setStatusTone] = useState('neutral'); // neutral | success | warning

  // Vigilance timer (triggers every 30s of movement)
  const [vigilanceWarning, setVigilanceWarning] = useState(false);
  const [vigilanceCountdown, setVigilanceCountdown] = useState(7);

  // UI drawer & audio state
  const [muted, setMuted] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);

  // Refs for smooth animation loop
  const simRef = useRef({
    notch: 0,
    speedKmh: 0,
    brakePressureKpa: 500,
    currentStopIndex: 0,
    distanceToNextMeters: 0,
    traveledKm: 0,
    doorsOpenSide: null,
    awaitingGuardBell: false,
    vigilanceElapsed: 0,
    vigilanceWarning: false,
    vigilanceCountdown: 7,
    lastVigBeep: 0,
    overspeedTimer: 0,
  });

  // Sync key React states into ref
  simRef.current.notch = notch;
  simRef.current.doorsOpenSide = doorsOpenSide;
  simRef.current.awaitingGuardBell = awaitingGuardBell;
  simRef.current.currentStopIndex = currentStopIndex;

  const activeStop = stops[currentStopIndex] || stops[stops.length - 1];
  const interlockBlocked = doorsOpenSide !== null || awaitingGuardBell;

  const showToast = useCallback((msg, tone = 'neutral') => {
    setStatusMessage(msg);
    setStatusTone(tone);
  }, []);

  // Master Controller handler with traction interlock
  const handleNotchChange = useCallback(
    (nextNotch) => {
      const clamped = Math.max(-3, Math.min(4, nextNotch));
      trainAudio.init();

      // Traction interlock: cannot apply power while doors open or awaiting guard two-bell
      if (clamped > 0 && (simRef.current.doorsOpenSide !== null || simRef.current.awaitingGuardBell)) {
        trainAudio.playClunk(true);
        showToast(
          simRef.current.doorsOpenSide
            ? 'TRACTION INTERLOCK: Close doors before applying power!'
            : 'TRACTION INTERLOCK: Wait for Guard Two-Bell clearance!',
          'warning'
        );
        return;
      }

      if (clamped !== simRef.current.notch) {
        trainAudio.playClunk(clamped === -3);
        if (clamped < simRef.current.notch && clamped < 0) {
          trainAudio.playAirBrakeHiss(clamped === -3 ? 0.65 : 0.32, clamped === -3 ? 0.48 : 0.26);
        }
        simRef.current.notch = clamped;
        setNotch(clamped);

        // If departing origin (index 0) and moving forward, advance target to stop 1
        if (clamped > 0 && simRef.current.currentStopIndex === 0 && stops.length > 1) {
          const legMeters = stops[1].distanceFromPrevKm * 1000;
          simRef.current.currentStopIndex = 1;
          simRef.current.distanceToNextMeters = legMeters;
          setCurrentStopIndex(1);
          setDistanceToNextMeters(legMeters);
          setStationServed(false);
          setGuardBellActive(false);
          showToast(
            `Departing ${stops[0].stationName} → Next stop: ${stops[1].stationName} (${stops[1].platformSide.toUpperCase()} doors)`,
            'neutral'
          );
        }
      }
    },
    [showToast, stops]
  );

  // Left / Right 3D Door Push-Buttons
  const handleDoorPress = useCallback(
    (side) => {
      trainAudio.init();
      const s = simRef.current;

      if (s.speedKmh > 1.2) {
        showToast('Cannot release doors while train is moving! Stop first.', 'warning');
        return;
      }

      // Closing currently open doors
      if (s.doorsOpenSide === side) {
        trainAudio.playDoorChime(false);
        setDoorsOpenSide(null);
        s.doorsOpenSide = null;

        if (currentStopIndex < stops.length - 1) {
          setAwaitingGuardBell(true);
          s.awaitingGuardBell = true;
          showToast('Doors closed — awaiting Guard Two-Bell...', 'neutral');

          // Guard Two-Bell chime after 1.1s
          setTimeout(() => {
            trainAudio.playGuardTwoBell();
            setAwaitingGuardBell(false);
            simRef.current.awaitingGuardBell = false;
            setGuardBellActive(true);

            // Advance target to next station
            const nextIdx = Math.min(stops.length - 1, simRef.current.currentStopIndex + 1);
            if (nextIdx > simRef.current.currentStopIndex) {
              const nextLeg = stops[nextIdx].distanceFromPrevKm * 1000;
              simRef.current.currentStopIndex = nextIdx;
              simRef.current.distanceToNextMeters = nextLeg;
              setCurrentStopIndex(nextIdx);
              setDistanceToNextMeters(nextLeg);
              setStationServed(false);
              showToast(
                `GUARD TWO-BELL (Ding-Ding)! Right-Away to ${stops[nextIdx].stationName}.`,
                'success'
              );
            }
          }, 1100);
        } else {
          showToast(`Shift complete at ${activeStop.stationName}! Final Score: ${score} pts`, 'success');
        }
        return;
      }

      // Opening doors when stopped near platform
      if (s.distanceToNextMeters > 65) {
        showToast('Not aligned with station platform! Approach within 65 m of stop marker.', 'warning');
        return;
      }

      const expectedSide = activeStop.platformSide;
      if (side !== expectedSide) {
        trainAudio.playVigilanceBeep(true);
        setScore((prev) => Math.max(0, prev - 75));
        showToast(
          `WRONG PLATFORM SIDE! ${activeStop.stationName} platform is on the ${expectedSide.toUpperCase()} (-75 pts)`,
          'warning'
        );
        return;
      }

      // Correct platform side opened!
      trainAudio.playDoorChime(true);
      setDoorsOpenSide(side);
      s.doorsOpenSide = side;
      setGuardBellActive(false);

      if (!stationServed) {
        const stopAccuracy = Math.abs(s.distanceToNextMeters);
        const bonus = stopAccuracy <= 15 ? 100 : stopAccuracy <= 35 ? 60 : 30;
        setStationServed(true);
        setScore((prev) => prev + bonus);
        showToast(
          `Doors open (${side.toUpperCase()}) at ${activeStop.stationName} — Boarding (+${bonus} pts). Press ${side.toUpperCase()} again to close.`,
          'success'
        );
      }
    },
    [activeStop, currentStopIndex, score, showToast, stationServed, stops]
  );

  // Yellow 3D Vigilance Mushroom Button
  const handleVigilancePress = useCallback(() => {
    trainAudio.init();
    trainAudio.playClunk(false);
    simRef.current.vigilanceElapsed = 0;
    simRef.current.vigilanceWarning = false;
    simRef.current.vigilanceCountdown = 7;
    setVigilanceWarning(false);
    setVigilanceCountdown(7);
    if (vigilanceWarning) {
      setScore((prev) => prev + 25);
      showToast('Vigilance acknowledged (+25 pts).', 'success');
    } else {
      showToast('Vigilance timer reset.', 'neutral');
    }
  }, [showToast, vigilanceWarning]);

  // Two-Tone Horn
  const handleHornPress = useCallback(() => {
    trainAudio.playTwoToneHorn(isLightRail);
  }, [isLightRail]);

  // Jump near a specific station approach (for testing transitions & L/R doors)
  const handleJumpToStop = useCallback(
    (targetIdx) => {
      trainAudio.init();
      const idx = Math.max(0, Math.min(stops.length - 1, targetIdx));
      const targetStop = stops[idx];
      const approachMeters = idx === 0 ? 0 : 190;
      const newTraveled = Math.max(0, targetStop.cumulativeKm - approachMeters / 1000);

      simRef.current.currentStopIndex = idx;
      simRef.current.distanceToNextMeters = approachMeters;
      simRef.current.traveledKm = newTraveled;
      simRef.current.speedKmh = idx === 0 ? 0 : Math.min(48, targetStop.maxSpeedKmh * 0.7);
      simRef.current.notch = 0;
      simRef.current.doorsOpenSide = null;
      simRef.current.awaitingGuardBell = false;
      simRef.current.vigilanceElapsed = 0;
      simRef.current.vigilanceWarning = false;

      setCurrentStopIndex(idx);
      setDistanceToNextMeters(approachMeters);
      setTraveledKm(newTraveled);
      setSpeedKmh(simRef.current.speedKmh);
      setNotch(0);
      setDoorsOpenSide(null);
      setAwaitingGuardBell(false);
      setStationServed(false);
      setVigilanceWarning(false);

      showToast(
        `Approaching ${targetStop.stationName} (${ENVIRONMENT_META[targetStop.environment]?.shortLabel}) · Platform ${targetStop.platformSide.toUpperCase()}`,
        'neutral'
      );
    },
    [showToast, stops]
  );

  // Keyboard backup controls
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.repeat) return;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        handleNotchChange(simRef.current.notch + 1);
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        handleNotchChange(simRef.current.notch - 1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleNotchChange(-3);
      } else if (e.key === 'l' || e.key === 'L') {
        handleDoorPress('left');
      } else if (e.key === 'r' || e.key === 'R') {
        handleDoorPress('right');
      } else if (e.key === 'v' || e.key === 'V') {
        handleVigilancePress();
      } else if (e.key === 'h' || e.key === 'H') {
        handleHornPress();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDoorPress, handleHornPress, handleNotchChange, handleVigilancePress]);

  // Main physics & vigilance loop
  useEffect(() => {
    let frameId = 0;
    let lastTime = performance.now();
    let uiSyncAccum = 0;

    const tick = (now) => {
      frameId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const s = simRef.current;
      const maxAccel = train.accelerationMs2 || 0.85;
      const maxDecel = train.decelerationMs2 || 1.0;

      let accelMs2 = 0;
      if (s.notch > 0) {
        accelMs2 = (s.notch / 4) * maxAccel;
      } else if (s.notch === 0) {
        // Gentle aerodynamic & rolling resistance
        accelMs2 = s.speedKmh > 0.2 ? -0.05 : 0;
      } else if (s.notch === -1) {
        accelMs2 = -0.45 * maxDecel;
      } else if (s.notch === -2) {
        accelMs2 = -0.95 * maxDecel;
      } else if (s.notch === -3) {
        accelMs2 = -1.6 * maxDecel;
      }

      const currentMs = s.speedKmh / 3.6;
      const nextMs = Math.max(0, Math.min(train.maxSpeedKmh / 3.6, currentMs + accelMs2 * dt));
      s.speedKmh = nextMs * 3.6;

      // Brake pipe pressure simulation (500 kPa release -> drops to 0 in emergency)
      const targetPressure =
        s.notch >= 0 ? 500 : s.notch === -1 ? 420 : s.notch === -2 ? 320 : 120;
      s.brakePressureKpa += (targetPressure - s.brakePressureKpa) * Math.min(1, dt * 4.5);

      // Advance distance
      const deltaMeters = nextMs * dt;
      if (deltaMeters > 0) {
        s.distanceToNextMeters -= deltaMeters;
        s.traveledKm = Math.min(totalDistanceKm, s.traveledKm + deltaMeters / 1000);
      }

      // Overspeed penalty check
      const segLimit = stops[s.currentStopIndex]?.maxSpeedKmh || 80;
      if (s.speedKmh > segLimit + 5) {
        s.overspeedTimer += dt;
        if (s.overspeedTimer >= 2.0) {
          s.overspeedTimer = 0;
          setScore((prev) => Math.max(0, prev - 25));
          showToast(`OVERSPEED! Limit is ${segLimit} km/h (-25 pts)`, 'warning');
        }
      } else {
        s.overspeedTimer = 0;
      }

      // Vigilance 30-second cycle while moving
      if (s.speedKmh > 5) {
        s.vigilanceElapsed += dt;
        if (s.vigilanceElapsed >= 30 && !s.vigilanceWarning) {
          s.vigilanceWarning = true;
          s.vigilanceCountdown = 7;
          setVigilanceWarning(true);
          showToast('VIGILANCE ALERT! Press yellow 3D mushroom button (or V)!', 'warning');
        }
        if (s.vigilanceWarning) {
          s.vigilanceCountdown -= dt;
          if (now - s.lastVigBeep > 700) {
            s.lastVigBeep = now;
            trainAudio.playVigilanceBeep(s.vigilanceCountdown < 3);
          }
          if (s.vigilanceCountdown <= 0) {
            // Automatic Emergency Brake!
            s.vigilanceWarning = false;
            s.vigilanceElapsed = 0;
            s.notch = -3;
            setNotch(-3);
            setVigilanceWarning(false);
            setScore((prev) => Math.max(0, prev - 100));
            trainAudio.playAirBrakeHiss(0.75, 0.5);
            showToast('VIGILANCE TIMEOUT — EMERGENCY BRAKE APPLIED (-100 pts)!', 'warning');
          }
        }
      }

      // Update Web Audio traction motor
      trainAudio.updateMotor(s.speedKmh, s.notch, isChopper);

      // Sync React HUD / 3D DDU at ~15 Hz
      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.065) {
        uiSyncAccum = 0;
        setSpeedKmh(s.speedKmh);
        setBrakePressureKpa(s.brakePressureKpa);
        setDistanceToNextMeters(s.distanceToNextMeters);
        setTraveledKm(s.traveledKm);
        if (s.vigilanceWarning) {
          setVigilanceCountdown(Math.max(0, s.vigilanceCountdown));
        }
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frameId);
      trainAudio.updateMotor(0, 0, isChopper);
    };
  }, [isChopper, showToast, stops, totalDistanceKm, train.accelerationMs2, train.decelerationMs2, train.maxSpeedKmh]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    trainAudio.setMuted(next);
  };

  return (
    <div className="cab-fullscreen">
      {/* Full-viewport 3D Roblox-Style Cab & Track World */}
      <CabExperience3D
        line={line}
        train={train}
        environment={activeStop.environment}
        notch={notch}
        speedKmh={speedKmh}
        brakePressureKpa={brakePressureKpa}
        nextStop={activeStop}
        distanceToNextMeters={distanceToNextMeters}
        doorsOpenSide={doorsOpenSide}
        guardBellActive={guardBellActive}
        vigilanceWarning={vigilanceWarning}
        vigilanceCountdown={vigilanceCountdown}
        interlockBlocked={interlockBlocked}
        onNotchChange={handleNotchChange}
        onDoorPress={handleDoorPress}
        onVigilancePress={handleVigilancePress}
        onHornPress={handleHornPress}
      />

      {/* Minimal Diegetic Corner Status Pill (Top Left) */}
      <div className="diegetic-pill top-left">
        <button
          id="exit-shift-btn"
          type="button"
          className="pill-icon-btn"
          onClick={onExitShift}
          title="Return to Shift Select"
        >
          <ArrowLeft size={16} />
          <span>Shifts</span>
        </button>

        <span
          className="line-badge"
          style={{ backgroundColor: line.badgeColor, minWidth: 38, height: 26, fontSize: '0.8rem' }}
        >
          {line.code}
        </span>

        <div className="pill-route-meta">
          <strong>{train.name}</strong>
          <span>
            {line.origin} → {destination}
          </span>
        </div>

        <div className="pill-score" id="shift-score-display">
          <Award size={14} />
          <span>{score} pts</span>
        </div>
      </div>

      {/* Minimal Action Pill (Top Right) */}
      <div className="diegetic-pill top-right">
        <button
          id="jump-next-station-btn"
          type="button"
          className="pill-icon-btn accent"
          onClick={() =>
            handleJumpToStop(
              currentStopIndex < stops.length - 1 ? currentStopIndex + 1 : 0
            )
          }
          title="Jump to approach of next station"
        >
          <FastForward size={15} />
          <span>Next Approach</span>
        </button>

        <button
          id="toggle-tracker-btn"
          type="button"
          className="pill-icon-btn"
          onClick={() => setTrackerOpen((prev) => !prev)}
          title="Toggle Route Progress Tracker"
        >
          {trackerOpen ? <X size={15} /> : <List size={15} />}
          <span>Route ({currentStopIndex + 1}/{stops.length})</span>
        </button>

        <button
          id="toggle-audio-btn"
          type="button"
          className="pill-icon-btn"
          onClick={handleToggleMute}
          title={muted ? 'Unmute Cab Audio' : 'Mute Cab Audio'}
        >
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
      </div>

      {/* Subtle Diegetic Cab Status Toast (Bottom Center, above 3D console) */}
      <div
        id="cab-status-toast"
        className={`cab-diegetic-toast ${statusTone}`}
      >
        {statusMessage}
      </div>

      {/* Subtle Keyboard Hint */}
      <div className="cab-key-hint">
        Click 3D levers &amp; buttons · Keys: W/S Power · Space EMG · L/R Doors · V Vigilance · H Horn
      </div>

      {/* Collapsible Route Progress Tracker Drawer */}
      {trackerOpen && (
        <div className="tracker-drawer-overlay">
          <RouteTracker
            line={line}
            destination={destination}
            stops={stops}
            currentStopIndex={currentStopIndex}
            distanceToNextMeters={distanceToNextMeters}
            totalDistanceKm={totalDistanceKm}
            traveledKm={traveledKm}
            onJumpToStop={(idx) => {
              handleJumpToStop(idx);
              setTrackerOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
