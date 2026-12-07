import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  List,
  FastForward,
  Award,
  X,
  HelpCircle,
  Tag,
  Sun,
  Moon,
  RotateCcw,
} from 'lucide-react';
import CabExperience3D from './CabExperience3D';
import RouteTracker from './RouteTracker';
import DriverOnboarding from './DriverOnboarding';
import { useTheme } from '../context/ThemeContext';
import { trainAudio } from '../audio/trainAudio';
import { ENVIRONMENT_META } from '../utils/routeHelpers';

const BOARDING_DURATION_SEC = 3.0;
const VIGILANCE_INTERVAL_SEC = 30.0;
const VIGILANCE_GRACE_SEC = 5.0;

export default function CabSimulator({ shift, onExitShift }) {
  const { theme, toggleTheme } = useTheme();
  const { line, train, stops, destination, totalDistanceKm } = shift;
  const isChopper = train.id === 'tangara_t_set';
  const isLightRail = line.mode === 'light_rail';
  const isMetro = line.mode === 'metro';

  // Simulation telemetry state
  const [notch, setNotch] = useState(0); // -3 EMG, -2 FULL, -1 SVC, 0 COAST, 1..4 POWER
  const [speedKmh, setSpeedKmh] = useState(0);
  const [brakePressureKpa, setBrakePressureKpa] = useState(500);
  const [currentStopIndex, setCurrentStopIndex] = useState(0);
  const [distanceToNextMeters, setDistanceToNextMeters] = useState(0);
  const [traveledKm, setTraveledKm] = useState(0);

  // M1 Sydney Metro GoA4 ATO & Manual Override state
  const [atoMode, setAtoMode] = useState(isMetro);
  const [atoEngaged, setAtoEngaged] = useState(false);

  // Deterministic Station & Guard Two-Bell / CBTC PSD State Machine
  const [stationPhase, setStationPhase] = useState('bell_cleared');
  const [doorsOpenSide, setDoorsOpenSide] = useState(null); // null | 'left' | 'right'
  const [boardingRemainingSec, setBoardingRemainingSec] = useState(0);
  const [guardBellActive, setGuardBellActive] = useState(true);
  const [score, setScore] = useState(1000);
  const [statusMessage, setStatusMessage] = useState(
    isMetro
      ? `At ${stops[0].stationName} (PSDs Locked · CBTC Clear). Press ATO GO (G) to auto-drive or M for Manual Override.`
      : `Boarded at ${stops[0].stationName}. Guard Two-Bell ready — click 3D Master Controller (or W) to depart.`
  );
  const [statusTone, setStatusTone] = useState('neutral');

  // Vigilance timer (triggers every 30s of movement on heavy rail, 5s grace window)
  const [vigilanceWarning, setVigilanceWarning] = useState(false);
  const [vigilanceCountdown, setVigilanceCountdown] = useState(VIGILANCE_GRACE_SEC);

  // UI overlays & audio state
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [shiftComplete, setShiftComplete] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [muted, setMuted] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);

  // Authoritative simulation ref (prevents stale closures in RAF loop & key handlers)
  const simRef = useRef({
    notch: 0,
    speedKmh: 0,
    brakePressureKpa: 500,
    currentStopIndex: 0,
    distanceToNextMeters: 0,
    traveledKm: 0,
    stationPhase: 'bell_cleared',
    doorsOpenSide: null,
    boardingRemainingSec: 0,
    boardingEndTimeMs: 0,
    lastDoorPressMs: 0,
    lastDoorCloseMs: 0,
    stationServedIndex: -1,
    vigilanceElapsed: 0,
    vigilanceWarning: false,
    vigilanceCountdown: VIGILANCE_GRACE_SEC,
    lastVigBeep: 0,
    overspeedTimer: 0,
    railJointAccumMeters: 0,
    atoMode: isMetro,
    atoEngaged: false,
    paused: true,
  });

  simRef.current.paused = showOnboarding;

  const activeStop = stops[currentStopIndex] || stops[stops.length - 1];
  const interlockBlocked =
    doorsOpenSide !== null ||
    stationPhase === 'boarding' ||
    stationPhase === 'ready_to_close';

  const showToast = useCallback((msg, tone = 'neutral') => {
    setStatusMessage(msg);
    setStatusTone(tone);
  }, []);

  // Master Controller handler with pneumatic air-release & traction interlock
  const handleNotchChange = useCallback(
    (nextNotch) => {
      const clamped = Math.max(-3, Math.min(4, nextNotch));
      trainAudio.init();
      const s = simRef.current;

      // Traction interlock: prevent applying power while doors are open or boarding
      if (
        clamped > 0 &&
        (s.doorsOpenSide !== null ||
          s.stationPhase === 'boarding' ||
          s.stationPhase === 'ready_to_close')
      ) {
        trainAudio.playClunk(true);
        showToast(
          s.stationPhase === 'boarding'
            ? `TRACTION INTERLOCK: Boarding in progress (${s.boardingRemainingSec.toFixed(1)}s left)!`
            : 'TRACTION INTERLOCK: Close doors and receive Guard Two-Bell before applying power!',
          'warning'
        );
        return;
      }

      if (clamped !== s.notch) {
        const prevNotch = s.notch;
        trainAudio.playClunk(clamped === -3);

        // Pneumatic air brake application hiss vs sharp air-release psshhh from stop
        if (clamped < prevNotch && clamped < 0) {
          trainAudio.playAirBrakeHiss(
            clamped === -3 ? 0.65 : 0.35,
            clamped === -3 ? 0.45 : 0.28
          );
        } else if (prevNotch < 0 && clamped >= 0 && s.speedKmh < 4) {
          trainAudio.playAirBrakeRelease();
        }

        s.notch = clamped;
        setNotch(clamped);

        // Departing origin (index 0) advances target to stop 1
        if (clamped > 0 && s.currentStopIndex === 0 && stops.length > 1) {
          const legMeters = stops[1].distanceFromPrevKm * 1000;
          s.currentStopIndex = 1;
          s.distanceToNextMeters = legMeters;
          s.stationPhase = 'approaching';
          setCurrentStopIndex(1);
          setDistanceToNextMeters(legMeters);
          setStationPhase('approaching');
          setGuardBellActive(false);
          showToast(
            `Departing ${stops[0].stationName} → Next stop: ${stops[1].stationName} (${stops[1].platformSide.toUpperCase()} doors)`,
            'neutral'
          );
        } else if (clamped > 0 && s.stationPhase === 'bell_cleared') {
          s.stationPhase = 'approaching';
          setStationPhase('approaching');
          setGuardBellActive(false);
        }
      }
    },
    [showToast, stops]
  );

  // Left / Right 3D Door Push-Buttons with 3s wall-clock boarding timer & immediate Guard Two-Bell
  const handleDoorPress = useCallback(
    (side) => {
      const nowMs = Date.now();
      const s = simRef.current;
      // Debounce rapid double-triggers & ignore stray presses right after door-close Guard Bell
      if (nowMs - s.lastDoorPressMs < 350) return;
      if (s.doorsOpenSide === null && nowMs - s.lastDoorCloseMs < 1200) return;
      s.lastDoorPressMs = nowMs;

      trainAudio.init();
      const stop = stops[s.currentStopIndex] || stops[stops.length - 1];

      if (s.speedKmh > 1.2) {
        showToast('Cannot release doors while train is moving! Stop first.', 'warning');
        return;
      }

      // Case 1: Doors are currently open on this side -> attempt to close
      if (s.doorsOpenSide === side) {
        const remaining = Math.max(0, (s.boardingEndTimeMs - nowMs) / 1000);
        if (s.stationPhase === 'boarding' && remaining > 0.05) {
          showToast(
            `Passengers still boarding (${remaining.toFixed(1)}s remaining)...`,
            'neutral'
          );
          return;
        }

        // Close doors & IMMEDIATELY trigger Guard Two-Bell (ding-ding) + unlock traction!
        trainAudio.playDoorChime(false);
        s.doorsOpenSide = null;
        s.lastDoorCloseMs = nowMs;
        setDoorsOpenSide(null);

        trainAudio.playGuardTwoBell();
        s.stationPhase = 'bell_cleared';
        setStationPhase('bell_cleared');
        setGuardBellActive(true);

        if (s.currentStopIndex < stops.length - 1) {
          const nextIdx = s.currentStopIndex + 1;
          const nextLeg = stops[nextIdx].distanceFromPrevKm * 1000;
          s.currentStopIndex = nextIdx;
          s.distanceToNextMeters = nextLeg;
          setCurrentStopIndex(nextIdx);
          setDistanceToNextMeters(nextLeg);
          showToast(
            isMetro
              ? `PSD LOCKED · CBTC CLEAR! Press ATO GO (G) or apply power to depart for ${stops[nextIdx].stationName}.`
              : `GUARD TWO-BELL (Ding-Ding)! Doors locked — Right-Away to ${stops[nextIdx].stationName}.`,
            'success'
          );
        } else {
          setShiftComplete(true);
          showToast(
            isMetro
              ? `PSD LOCKED! Metro shift complete at ${stop.stationName}. Final Score: ${score} pts`
              : `GUARD TWO-BELL! Shift complete at ${stop.stationName}. Final Score: ${score} pts`,
            'success'
          );
        }
        return;
      }

      // Case 2: Other side is open -> remind to close open side first
      if (s.doorsOpenSide !== null) {
        showToast(
          `Close ${s.doorsOpenSide.toUpperCase()} doors first!`,
          'warning'
        );
        return;
      }

      // Case 3: Opening doors at a station platform
      if (Math.abs(s.distanceToNextMeters) > 65) {
        showToast(
          isMetro
            ? 'Not aligned with Platform Screen Doors! Approach within 65 m of the 6-Car Metro marker.'
            : 'Not aligned with station platform! Approach within 65 m of the 8-Car Stop marker.',
          'warning'
        );
        return;
      }

      const expectedSide = stop.platformSide;
      if (side !== expectedSide) {
        trainAudio.playVigilanceBeep(true);
        setScore((prev) => Math.max(0, prev - 75));
        showToast(
          `WRONG PLATFORM SIDE! ${stop.stationName} platform is on the ${expectedSide.toUpperCase()} (-75 pts)`,
          'warning'
        );
        return;
      }

      // Correct platform side opened -> start 3-second wall-clock boarding timer!
      trainAudio.playDoorChime(true);
      s.doorsOpenSide = side;
      s.stationPhase = 'boarding';
      s.boardingRemainingSec = BOARDING_DURATION_SEC;
      s.boardingEndTimeMs = nowMs + BOARDING_DURATION_SEC * 1000;
      s.atoEngaged = false;
      setAtoEngaged(false);
      setDoorsOpenSide(side);
      setStationPhase('boarding');
      setBoardingRemainingSec(BOARDING_DURATION_SEC);
      setGuardBellActive(false);

      if (s.stationServedIndex !== s.currentStopIndex) {
        s.stationServedIndex = s.currentStopIndex;
        const stopAccuracy = Math.abs(s.distanceToNextMeters);
        const bonus = stopAccuracy <= 15 ? 100 : stopAccuracy <= 35 ? 60 : 30;
        setScore((prev) => prev + bonus);
        showToast(
          isMetro
            ? `Train + Glass PSDs open (${side.toUpperCase()}) at ${stop.stationName} (+${bonus} pts) — Boarding (3s)...`
            : `Doors open (${side.toUpperCase()}) at ${stop.stationName} (+${bonus} pts) — Boarding (3s)...`,
          'success'
        );
      } else {
        showToast(
          isMetro
            ? `Train + Glass PSDs reopened (${side.toUpperCase()}) at ${stop.stationName} — Boarding (3s)...`
            : `Doors reopened (${side.toUpperCase()}) at ${stop.stationName} — Boarding (3s)...`,
          'neutral'
        );
      }
    },
    [isMetro, score, showToast, stops]
  );

  // M1 Sydney Metro: Engage GoA4 ATO Auto-Drive
  const handleAtoGo = useCallback(() => {
    if (!isMetro) return;
    trainAudio.init();
    const s = simRef.current;

    if (
      s.doorsOpenSide !== null ||
      s.stationPhase === 'boarding' ||
      s.stationPhase === 'ready_to_close'
    ) {
      trainAudio.playClunk(true);
      showToast('CBTC INTERLOCK: Close Train + Platform Screen Doors before ATO GO!', 'warning');
      return;
    }

    s.atoMode = true;
    s.atoEngaged = true;
    setAtoMode(true);
    setAtoEngaged(true);
    trainAudio.playGuardTwoBell();

    if (s.currentStopIndex === 0 && stops.length > 1) {
      const legMeters = stops[1].distanceFromPrevKm * 1000;
      s.currentStopIndex = 1;
      s.distanceToNextMeters = legMeters;
      s.stationPhase = 'approaching';
      setCurrentStopIndex(1);
      setDistanceToNextMeters(legMeters);
      setStationPhase('approaching');
      setGuardBellActive(false);
    } else if (s.stationPhase === 'bell_cleared') {
      s.stationPhase = 'approaching';
      setStationPhase('approaching');
      setGuardBellActive(false);
    }

    const targetName = stops[s.currentStopIndex]?.stationName || destination;
    showToast(`ATO AUTO-DRIVE ENGAGED — CBTC cruising to ${targetName}.`, 'success');
  }, [destination, isMetro, showToast, stops]);

  // M1 Sydney Metro: Toggle Manual Override Switch
  const handleToggleManualOverride = useCallback(() => {
    if (!isMetro) return;
    trainAudio.init();
    trainAudio.playClunk(false);
    const s = simRef.current;
    const nextAtoMode = !s.atoMode;
    s.atoMode = nextAtoMode;
    if (!nextAtoMode) {
      s.atoEngaged = false;
      setAtoEngaged(false);
      showToast('MANUAL OVERRIDE ACTIVE — Full manual throttle & brake (W / S).', 'neutral');
    } else {
      showToast('ATO MODE STANDBY — Press ATO GO (G) to engage automated driving.', 'success');
    }
    setAtoMode(nextAtoMode);
  }, [isMetro, showToast]);

  // Direct clickable Guard Bell / CBTC PSD Beacon test
  const handleGuardBellClick = useCallback(() => {
    trainAudio.init();
    trainAudio.playGuardTwoBell();
    setGuardBellActive(true);
    showToast(
      isMetro ? 'CBTC / PSD Lock check confirmed.' : 'Guard Two-Bell test chime (ding-ding).',
      'success'
    );
  }, [isMetro, showToast]);

  // Yellow 3D Vigilance Mushroom Button (Space / V / Click)
  const handleVigilancePress = useCallback(() => {
    trainAudio.init();
    trainAudio.playClunk(false);
    const wasWarning = simRef.current.vigilanceWarning;
    simRef.current.vigilanceElapsed = 0;
    simRef.current.vigilanceWarning = false;
    simRef.current.vigilanceCountdown = VIGILANCE_GRACE_SEC;
    setVigilanceWarning(false);
    setVigilanceCountdown(VIGILANCE_GRACE_SEC);
    if (wasWarning) {
      setScore((prev) => prev + 25);
      showToast('Vigilance acknowledged (+25 pts).', 'success');
    } else {
      showToast('Vigilance timer reset.', 'neutral');
    }
  }, [showToast]);

  // Two-Tone Horn
  const handleHornPress = useCallback(() => {
    trainAudio.playTwoToneHorn(isLightRail);
  }, [isLightRail]);

  // Jump cleanly to any station approach (or directly aligned at platform if stopped)
  const handleJumpToStop = useCallback(
    (targetIdx) => {
      trainAudio.init();
      const idx = Math.max(0, Math.min(stops.length - 1, targetIdx));
      const targetStop = stops[idx];
      const approachMeters = idx === 0 ? 0 : 120;
      const newTraveled = Math.max(0, targetStop.cumulativeKm - approachMeters / 1000);

      const s = simRef.current;
      s.currentStopIndex = idx;
      s.distanceToNextMeters = approachMeters;
      s.traveledKm = newTraveled;
      s.speedKmh = idx === 0 ? 0 : Math.min(36, targetStop.maxSpeedKmh * 0.6);
      s.notch = 0;
      s.doorsOpenSide = null;
      s.stationPhase = idx === 0 ? 'bell_cleared' : 'approaching';
      s.boardingRemainingSec = 0;
      s.vigilanceElapsed = 0;
      s.vigilanceWarning = false;
      s.vigilanceCountdown = VIGILANCE_GRACE_SEC;

      setCurrentStopIndex(idx);
      setDistanceToNextMeters(approachMeters);
      setTraveledKm(newTraveled);
      setSpeedKmh(s.speedKmh);
      setNotch(0);
      setDoorsOpenSide(null);
      setStationPhase(s.stationPhase);
      setBoardingRemainingSec(0);
      setGuardBellActive(idx === 0);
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
      if (e.repeat || simRef.current.paused) return;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        handleNotchChange(simRef.current.notch + 1);
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        handleNotchChange(simRef.current.notch - 1);
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'x' || e.key === 'X') {
        handleNotchChange(-3);
      } else if (e.code === 'Space' || e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        handleVigilancePress();
      } else if (e.key === 'l' || e.key === 'L') {
        handleDoorPress('left');
      } else if (e.key === 'r' || e.key === 'R') {
        handleDoorPress('right');
      } else if (e.key === 'h' || e.key === 'H') {
        handleHornPress();
      } else if (e.key === 'b' || e.key === 'B') {
        handleGuardBellClick();
      } else if (isMetro && (e.key === 'g' || e.key === 'G')) {
        handleAtoGo();
      } else if (isMetro && (e.key === 'm' || e.key === 'M')) {
        handleToggleManualOverride();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleAtoGo,
    handleDoorPress,
    handleGuardBellClick,
    handleHornPress,
    handleNotchChange,
    handleToggleManualOverride,
    handleVigilancePress,
    isMetro,
  ]);

  // Main physics, ATO GoA4 controller, boarding timer, wheel-on-rail rhythm, and vigilance loop
  useEffect(() => {
    let frameId = 0;
    let lastTime = performance.now();
    let uiSyncAccum = 0;

    const tick = (now) => {
      frameId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const s = simRef.current;
      if (s.paused) {
        trainAudio.updateMotor(0, 0, isChopper);
        return;
      }

      // 1. Boarding 3-second wall-clock countdown
      if (s.stationPhase === 'boarding') {
        s.boardingRemainingSec = Math.max(0, (s.boardingEndTimeMs - Date.now()) / 1000);
        if (s.boardingRemainingSec <= 0) {
          s.stationPhase = 'ready_to_close';
          setStationPhase('ready_to_close');
          setBoardingRemainingSec(0);
          const sideLabel = (s.doorsOpenSide || 'right').toUpperCase();
          showToast(
            isMetro
              ? `Boarding complete! Press ${sideLabel} door button to close Train + PSDs & lock CBTC.`
              : `Boarding complete! Press ${sideLabel} door button to close doors & receive Guard Two-Bell.`,
            'success'
          );
        }
      }

      // 2. M1 GoA4 ATO Auto-Drive controller (smooth accelerate + precision station braking)
      const segLimit = stops[s.currentStopIndex]?.maxSpeedKmh || 80;
      if (isMetro && s.atoMode && s.atoEngaged && s.doorsOpenSide === null) {
        const vMs = s.speedKmh / 3.6;
        const brakingDist = (vMs * vMs) / (2 * 0.72) + 12;
        if (s.distanceToNextMeters <= 4 && s.speedKmh < 3.5) {
          // Arrived accurately at 6-Car Metro PSD marker!
          s.speedKmh = 0;
          s.notch = 0;
          s.atoEngaged = false;
          setNotch(0);
          setAtoEngaged(false);
          const stop = stops[s.currentStopIndex];
          showToast(
            `ATO stopped at ${stop.stationName}. Press ${stop.platformSide.toUpperCase()} (${stop.platformSide === 'left' ? 'L' : 'R'}) to open Train + Glass PSDs.`,
            'success'
          );
        } else if (s.distanceToNextMeters <= brakingDist) {
          const desiredNotch = s.speedKmh > 28 ? -2 : -1;
          if (s.notch !== desiredNotch) {
            s.notch = desiredNotch;
            setNotch(desiredNotch);
          }
        } else if (s.speedKmh < segLimit - 3) {
          const desiredNotch = s.speedKmh < segLimit - 16 ? 4 : 2;
          if (s.notch !== desiredNotch) {
            s.notch = desiredNotch;
            setNotch(desiredNotch);
          }
        } else if (s.speedKmh > segLimit - 1) {
          if (s.notch !== 0) {
            s.notch = 0;
            setNotch(0);
          }
        }
      }

      // 3. Train acceleration / braking physics
      const maxAccel = train.accelerationMs2 || 0.85;
      const maxDecel = train.decelerationMs2 || 1.0;

      let accelMs2 = 0;
      if (s.notch > 0) {
        accelMs2 = (s.notch / 4) * maxAccel;
      } else if (s.notch === 0) {
        accelMs2 = s.speedKmh > 0.2 ? -0.05 : 0;
      } else if (s.notch === -1) {
        accelMs2 = -0.55 * maxDecel;
      } else if (s.notch === -2) {
        accelMs2 = -1.15 * maxDecel;
      } else if (s.notch === -3) {
        accelMs2 = -1.9 * maxDecel;
      }

      const currentMs = s.speedKmh / 3.6;
      const nextMs = Math.max(0, Math.min(train.maxSpeedKmh / 3.6, currentMs + accelMs2 * dt));
      s.speedKmh = nextMs * 3.6;

      // Brake pipe pressure (500 kPa release -> drops to 120 kPa in emergency)
      const targetPressure =
        s.notch >= 0 ? 500 : s.notch === -1 ? 420 : s.notch === -2 ? 320 : 120;
      s.brakePressureKpa += (targetPressure - s.brakePressureKpa) * Math.min(1, dt * 4.5);

      // 4. Advance distance + trigger steel wheel-on-rail joint rhythm (ba-dum... ba-dum)
      const deltaMeters = nextMs * dt;
      if (deltaMeters > 0) {
        s.distanceToNextMeters -= deltaMeters;
        s.traveledKm = Math.min(totalDistanceKm, s.traveledKm + deltaMeters / 1000);
        s.railJointAccumMeters += deltaMeters;
        if (s.railJointAccumMeters >= 18) {
          s.railJointAccumMeters -= 18;
          trainAudio.playTrackJointClack(s.speedKmh);
        }
      }

      // 5. Overspeed penalty check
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

      // 6. Vigilance 30s cycle (heavy rail / manual mode only — GoA4 Metro ATO is driverless!)
      if (!isMetro && s.speedKmh > 5) {
        s.vigilanceElapsed += dt;
        if (s.vigilanceElapsed >= VIGILANCE_INTERVAL_SEC && !s.vigilanceWarning) {
          s.vigilanceWarning = true;
          s.vigilanceCountdown = VIGILANCE_GRACE_SEC;
          setVigilanceWarning(true);
          showToast('VIGILANCE ALERT! Press yellow 3D mushroom button (or Space) within 5s!', 'warning');
        }
        if (s.vigilanceWarning) {
          s.vigilanceCountdown -= dt;
          if (now - s.lastVigBeep > 650) {
            s.lastVigBeep = now;
            trainAudio.playVigilanceBeep(s.vigilanceCountdown < 2.2);
          }
          if (s.vigilanceCountdown <= 0) {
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

      // 7. Update procedural Web Audio traction motor & brake-shoe friction
      trainAudio.updateMotor(s.speedKmh, s.notch, isChopper);

      // Sync React HUD & 3D DDU at ~15 Hz
      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.065) {
        uiSyncAccum = 0;
        setSpeedKmh(s.speedKmh);
        setBrakePressureKpa(s.brakePressureKpa);
        setDistanceToNextMeters(s.distanceToNextMeters);
        setTraveledKm(s.traveledKm);
        if (s.stationPhase === 'boarding') {
          setBoardingRemainingSec(s.boardingRemainingSec);
        }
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
  }, [
    isChopper,
    isMetro,
    showToast,
    stops,
    totalDistanceKm,
    train.accelerationMs2,
    train.decelerationMs2,
    train.maxSpeedKmh,
  ]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    trainAudio.setMuted(next);
  };

  return (
    <div className="cab-fullscreen" data-theme={theme}>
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
        boardingRemainingSec={boardingRemainingSec}
        stationPhase={stationPhase}
        guardBellActive={guardBellActive}
        vigilanceWarning={vigilanceWarning}
        vigilanceCountdown={vigilanceCountdown}
        interlockBlocked={interlockBlocked}
        showLabels={showLabels}
        theme={theme}
        isMetro={isMetro}
        atoMode={atoMode}
        atoEngaged={atoEngaged}
        onNotchChange={handleNotchChange}
        onDoorPress={handleDoorPress}
        onVigilancePress={handleVigilancePress}
        onHornPress={handleHornPress}
        onGuardBellClick={handleGuardBellClick}
        onAtoGo={handleAtoGo}
        onToggleManualOverride={handleToggleManualOverride}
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
          style={{
            backgroundColor: line.badgeColor,
            minWidth: 38,
            height: 26,
            fontSize: '0.8rem',
          }}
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
        {isMetro && (
          <>
            <button
              id="metro-ato-go-btn"
              type="button"
              className={`pill-icon-btn ${atoEngaged ? 'accent' : ''}`}
              onClick={handleAtoGo}
              title="Engage GoA4 ATO Auto-Drive (G)"
            >
              <span>{atoEngaged ? 'ATO Active' : 'ATO Go (G)'}</span>
            </button>
            <button
              id="metro-override-btn"
              type="button"
              className={`pill-icon-btn ${!atoMode ? 'accent' : ''}`}
              onClick={handleToggleManualOverride}
              title="Toggle Manual Override (M)"
            >
              <span>{atoMode ? 'Manual (M)' : 'Manual ON'}</span>
            </button>
          </>
        )}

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
          id="toggle-labels-btn"
          type="button"
          className={`pill-icon-btn ${showLabels ? 'accent' : ''}`}
          onClick={() => setShowLabels((prev) => !prev)}
          title="Toggle 3D Cab Control Callout Labels"
        >
          <Tag size={14} />
          <span>Labels</span>
        </button>

        <button
          id="toggle-tracker-btn"
          type="button"
          className="pill-icon-btn"
          onClick={() => setTrackerOpen((prev) => !prev)}
          title="Toggle Route Progress Tracker"
        >
          {trackerOpen ? <X size={15} /> : <List size={15} />}
          <span>
            Route ({currentStopIndex + 1}/{stops.length})
          </span>
        </button>

        <button
          id="open-help-btn"
          type="button"
          className="pill-icon-btn"
          onClick={() => setShowOnboarding(true)}
          title="Open Driver's Briefing & Controls Guide"
        >
          <HelpCircle size={15} />
          <span>?</span>
        </button>

        <button
          id="cab-theme-toggle-btn"
          type="button"
          className="pill-icon-btn"
          onClick={toggleTheme}
          title={`Switch UI to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          aria-label={`Switch UI to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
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

      {/* Subtle Diegetic Cab Status Toast */}
      <div id="cab-status-toast" className={`cab-diegetic-toast ${statusTone}`}>
        {statusMessage}
      </div>

      {/* Subtle Keyboard Shortcut Bar */}
      <div className="cab-key-hint">
        {isMetro
          ? 'Click 3D controls · G ATO Go · M Manual Override · W/S Manual Throttle · L/R Train + PSD Doors · H Horn'
          : 'Click 3D controls · W/S Throttle/Brake · E Emergency · L/R Doors · Space Vigilance · H Horn · B Guard Bell'}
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

      {/* Skippable Driver's Briefing Overlay */}
      {showOnboarding && (
        <DriverOnboarding
          trainName={train.name}
          lineCode={line.code}
          lineName={line.name}
          isMetro={isMetro}
          onClose={() => {
            trainAudio.init();
            setShowOnboarding(false);
          }}
        />
      )}

      {/* Shift Complete Summary Modal */}
      {shiftComplete && (
        <div className="onboarding-backdrop" id="shift-complete-modal" role="dialog" aria-modal="true">
          <div className="onboarding-card summary-card">
            <div className="onboarding-header">
              <div>
                <span className="onboarding-kicker">SHIFT COMPLETE · {line.code}</span>
                <h2 className="onboarding-title">Arrived at {destination}</h2>
                <p className="onboarding-sub">
                  {train.name} · {stops.length} stops · {totalDistanceKm.toFixed(1)} km completed
                </p>
              </div>
              <div className="pill-score" style={{ fontSize: '1rem', padding: '8px 14px' }}>
                <Award size={18} />
                <span>{score} pts</span>
              </div>
            </div>
            <div className="onboarding-footer">
              <button
                type="button"
                className="onboarding-skip-btn"
                onClick={() => {
                  setShiftComplete(false);
                  handleJumpToStop(0);
                }}
              >
                <RotateCcw size={15} />
                Drive Shift Again
              </button>
              <button
                type="button"
                className="start-shift-btn"
                onClick={onExitShift}
              >
                <ArrowLeft size={16} />
                Return to Shifts
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
