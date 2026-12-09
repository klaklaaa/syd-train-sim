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
  Map,
} from 'lucide-react';
import CabExperience3D from './CabExperience3D';
import RouteTracker from './RouteTracker';
import DriverOnboarding from './DriverOnboarding';
import MetroOccConsole from './MetroOccConsole';
import NetworkMapModal from './NetworkMapModal';
import { useTheme } from '../context/ThemeContext';
import { trainAudio } from '../audio/trainAudio';
import { ENVIRONMENT_META } from '../utils/routeHelpers';

const BOARDING_DURATION_SEC = 3.0;
const VIGILANCE_INTERVAL_SEC = 30.0;
const VIGILANCE_GRACE_SEC = 5.0;
const OCC_FAULT_SEQUENCE = ['psd_fault', 'speed_zone', 'manual_dock'];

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

  // Heavy Rail / Light Rail Station & Guard Two-Bell State Machine
  const [stationPhase, setStationPhase] = useState('bell_cleared');
  const [doorsOpenSide, setDoorsOpenSide] = useState(null);
  const [boardingRemainingSec, setBoardingRemainingSec] = useState(0);
  const [guardBellActive, setGuardBellActive] = useState(true);
  const [score, setScore] = useState(1000);
  const [statusMessage, setStatusMessage] = useState(
    isMetro
      ? `OCC Connected — ${stops[0].stationName} (GoA4 Autonomous Run Ready).`
      : `Boarded at ${stops[0].stationName}. Guard Two-Bell ready — click 3D Master Controller (or W) to depart.`
  );
  const [statusTone, setStatusTone] = useState('neutral');

  // M1 Sydney Metro OCC Supervision & Fault Response state
  // occFault: null | 'psd_fault' | 'speed_zone' | 'manual_dock'
  const [occFault, setOccFault] = useState(null);
  const [speedRestrictionEngaged, setSpeedRestrictionEngaged] = useState(false);
  const [manualDockActive, setManualDockActive] = useState(false);
  const [systemHealth, setSystemHealth] = useState(100);

  // Vigilance timer (heavy rail only)
  const [vigilanceWarning, setVigilanceWarning] = useState(false);
  const [vigilanceCountdown, setVigilanceCountdown] = useState(VIGILANCE_GRACE_SEC);

  // UI overlays & audio state
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [showNetworkMap, setShowNetworkMap] = useState(false);
  const [shiftComplete, setShiftComplete] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [muted, setMuted] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);

  // Authoritative simulation ref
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
    // M1 GoA4 autonomous & OCC fault refs
    occFault: null,
    speedRestrictionEngaged: false,
    manualDockActive: false,
    occFaultTimer: 0,
    occFaultCycleIdx: 0,
    metroStarted: false,
    paused: true,
  });

  simRef.current.paused = showOnboarding || shiftComplete || showNetworkMap;

  const activeStop = stops[currentStopIndex] || stops[stops.length - 1];
  const effectiveLimitKmh =
    isMetro && speedRestrictionEngaged
      ? Math.min(40, activeStop.maxSpeedKmh)
      : activeStop.maxSpeedKmh;

  const interlockBlocked =
    doorsOpenSide !== null ||
    stationPhase === 'boarding' ||
    stationPhase === 'ready_to_close';

  const showToast = useCallback((msg, tone = 'neutral') => {
    setStatusMessage(msg);
    setStatusTone(tone);
  }, []);

  // ===== M1 SYDNEY METRO OCC FAULT TRIGGER & RESOLUTION HANDLERS =====
  const triggerOccFault = useCallback(
    (faultType) => {
      if (!isMetro) return;
      const s = simRef.current;
      trainAudio.init();
      trainAudio.playVigilanceBeep(true);

      s.occFault = faultType;
      setOccFault(faultType);
      setSystemHealth(faultType === 'psd_fault' ? 88 : faultType === 'speed_zone' ? 92 : 84);

      if (faultType === 'psd_fault') {
        const stop = stops[s.currentStopIndex] || stops[0];
        s.speedKmh = 0;
        s.notch = 0;
        s.doorsOpenSide = stop.platformSide;
        s.stationPhase = 'boarding';
        setSpeedKmh(0);
        setNotch(0);
        setDoorsOpenSide(stop.platformSide);
        showToast(
          `OCC ALERT: PSD OBSTRUCTION DETECTED at ${stop.stationName}! Flag & Cycle Doors to restore lock.`,
          'warning'
        );
      } else if (faultType === 'speed_zone') {
        s.speedRestrictionEngaged = false;
        setSpeedRestrictionEngaged(false);
        showToast(
          'OCC ALERT: CBTC SPEED ADVISORY — Trackside intrusion/work ahead! Engage 40 km/h Restricted Mode.',
          'warning'
        );
      } else if (faultType === 'manual_dock') {
        s.manualDockActive = true;
        s.speedKmh = Math.min(s.speedKmh, 12);
        s.notch = 0;
        if (s.distanceToNextMeters > 55 || s.distanceToNextMeters < 10) {
          s.distanceToNextMeters = 32;
          setDistanceToNextMeters(32);
        }
        setManualDockActive(true);
        setSpeedKmh(s.speedKmh);
        setNotch(0);
        showToast(
          `OCC ALERT: AUTO ALIGNMENT FAULT near ${stops[s.currentStopIndex]?.stationName} — Concealed Emergency Panel open for manual crawl dock!`,
          'warning'
        );
      }
    },
    [isMetro, showToast, stops]
  );

  const handleSimulateFault = useCallback(() => {
    const s = simRef.current;
    const nextFault = OCC_FAULT_SEQUENCE[s.occFaultCycleIdx % OCC_FAULT_SEQUENCE.length];
    s.occFaultCycleIdx += 1;
    s.occFaultTimer = 0;
    triggerOccFault(nextFault);
  }, [triggerOccFault]);

  const handleCyclePsd = useCallback(() => {
    const s = simRef.current;
    trainAudio.init();
    trainAudio.playDoorChime(false);
    trainAudio.playGuardTwoBell();

    s.occFault = null;
    s.doorsOpenSide = null;
    s.stationPhase = 'bell_cleared';
    setOccFault(null);
    setDoorsOpenSide(null);
    setStationPhase('bell_cleared');
    setSystemHealth(100);
    setScore((prev) => prev + 120);

    // Advance to next station if currently at origin or stopped at platform
    if (s.distanceToNextMeters <= 25 && s.currentStopIndex < stops.length - 1) {
      const nextIdx = s.currentStopIndex + 1;
      const leg = stops[nextIdx].distanceFromPrevKm * 1000;
      s.currentStopIndex = nextIdx;
      s.distanceToNextMeters = leg;
      setCurrentStopIndex(nextIdx);
      setDistanceToNextMeters(leg);
    }

    showToast(
      `PSD OBSTRUCTION CLEARED (+120 pts) — PSD LOCKED · Resuming GoA4 Autonomous Run to ${stops[s.currentStopIndex]?.stationName}.`,
      'success'
    );
  }, [showToast, stops]);

  const handleEngageSpeedRestriction = useCallback(() => {
    const s = simRef.current;
    trainAudio.init();
    trainAudio.playClunk(false);
    s.speedRestrictionEngaged = true;
    setSpeedRestrictionEngaged(true);
    setSystemHealth(96);
    setScore((prev) => prev + 100);
    showToast(
      'RESTRICTED SPEED MODE (40 km/h) ENGAGED (+100 pts) — Clear hazard zone when safe.',
      'success'
    );
  }, [showToast]);

  const handleRestoreNominalSpeed = useCallback(() => {
    const s = simRef.current;
    trainAudio.init();
    trainAudio.playGuardTwoBell();
    s.speedRestrictionEngaged = false;
    s.occFault = null;
    setSpeedRestrictionEngaged(false);
    setOccFault(null);
    setSystemHealth(100);
    setScore((prev) => prev + 50);
    showToast(
      'HAZARD ZONE CLEARED (+50 pts) — Nominal GoA4 CBTC line speed restored.',
      'success'
    );
  }, [showToast]);

  const handleManualCrawl = useCallback(() => {
    const s = simRef.current;
    trainAudio.init();
    trainAudio.playClunk(false);
    s.notch = 1;
    setNotch(1);
    showToast('MANUAL CRAWL (+10 km/h) — Aligning with Platform Screen Doors...', 'neutral');
  }, [showToast]);

  const handleManualBrake = useCallback(() => {
    const s = simRef.current;
    trainAudio.init();
    trainAudio.playAirBrakeHiss(0.32, 0.25);
    s.notch = -2;
    setNotch(-2);
    showToast('MANUAL BRAKE APPLIED — Stopping at PSD berth marker.', 'neutral');
  }, [showToast]);

  const handleHandBackToAto = useCallback(() => {
    const s = simRef.current;
    trainAudio.init();
    trainAudio.playGuardTwoBell();
    s.manualDockActive = false;
    s.occFault = null;
    s.notch = 0;
    setManualDockActive(false);
    setOccFault(null);
    setNotch(0);
    setSystemHealth(100);
    setScore((prev) => prev + 150);
    showToast(
      'BERTH ALIGNMENT RESTORED (+150 pts) — Concealed override closed; GoA4 ATO Auto-Drive resumed.',
      'success'
    );
  }, [showToast]);

  // ===== HEAVY RAIL / LIGHT RAIL CONTROLS =====
  const handleNotchChange = useCallback(
    (nextNotch) => {
      if (isMetro) return;
      const clamped = Math.max(-3, Math.min(4, nextNotch));
      trainAudio.init();
      const s = simRef.current;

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
    [isMetro, showToast, stops]
  );

  const handleDoorPress = useCallback(
    (side) => {
      if (isMetro) return;
      const nowMs = Date.now();
      const s = simRef.current;
      if (nowMs - s.lastDoorPressMs < 350) return;
      if (s.doorsOpenSide === null && nowMs - s.lastDoorCloseMs < 1200) return;
      s.lastDoorPressMs = nowMs;

      trainAudio.init();
      const stop = stops[s.currentStopIndex] || stops[stops.length - 1];

      if (s.speedKmh > 1.2) {
        showToast('Cannot release doors while train is moving! Stop first.', 'warning');
        return;
      }

      if (s.doorsOpenSide === side) {
        const remaining = Math.max(0, (s.boardingEndTimeMs - nowMs) / 1000);
        if (s.stationPhase === 'boarding' && remaining > 0.05) {
          showToast(
            `Passengers still boarding (${remaining.toFixed(1)}s remaining)...`,
            'neutral'
          );
          return;
        }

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
            `GUARD TWO-BELL (Ding-Ding)! Doors locked — Right-Away to ${stops[nextIdx].stationName}.`,
            'success'
          );
        } else {
          setShiftComplete(true);
          showToast(
            `GUARD TWO-BELL! Shift complete at ${stop.stationName}. Final Score: ${score} pts`,
            'success'
          );
        }
        return;
      }

      if (s.doorsOpenSide !== null) {
        showToast(`Close ${s.doorsOpenSide.toUpperCase()} doors first!`, 'warning');
        return;
      }

      if (Math.abs(s.distanceToNextMeters) > 65) {
        showToast(
          'Not aligned with station platform! Approach within 65 m of the 8-Car Stop marker.',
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

      trainAudio.playDoorChime(true);
      s.doorsOpenSide = side;
      s.stationPhase = 'boarding';
      s.boardingRemainingSec = BOARDING_DURATION_SEC;
      s.boardingEndTimeMs = nowMs + BOARDING_DURATION_SEC * 1000;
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
          `Doors open (${side.toUpperCase()}) at ${stop.stationName} (+${bonus} pts) — Boarding (3s)...`,
          'success'
        );
      } else {
        showToast(
          `Doors reopened (${side.toUpperCase()}) at ${stop.stationName} — Boarding (3s)...`,
          'neutral'
        );
      }
    },
    [isMetro, score, showToast, stops]
  );

  const handleGuardBellClick = useCallback(() => {
    trainAudio.init();
    trainAudio.playGuardTwoBell();
    setGuardBellActive(true);
    showToast('Guard Two-Bell test chime (ding-ding).', 'success');
  }, [showToast]);

  const handleVigilancePress = useCallback(() => {
    if (isMetro) return;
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
  }, [isMetro, showToast]);

  const handleHornPress = useCallback(() => {
    trainAudio.playTwoToneHorn(isLightRail);
  }, [isLightRail]);

  const handleJumpToStop = useCallback(
    (targetIdx) => {
      trainAudio.init();
      const idx = Math.max(0, Math.min(stops.length - 1, targetIdx));
      const targetStop = stops[idx];
      const approachMeters = idx === 0 ? 0 : 140;
      const newTraveled = Math.max(0, targetStop.cumulativeKm - approachMeters / 1000);

      const s = simRef.current;
      s.currentStopIndex = idx;
      s.distanceToNextMeters = approachMeters;
      s.traveledKm = newTraveled;
      s.speedKmh = idx === 0 ? 0 : Math.min(40, targetStop.maxSpeedKmh * 0.6);
      s.notch = 0;
      s.doorsOpenSide = null;
      s.stationPhase = idx === 0 ? 'bell_cleared' : 'approaching';
      s.boardingRemainingSec = 0;
      s.vigilanceElapsed = 0;
      s.vigilanceWarning = false;
      s.vigilanceCountdown = VIGILANCE_GRACE_SEC;
      s.occFault = null;
      s.manualDockActive = false;
      s.speedRestrictionEngaged = false;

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
      setOccFault(null);
      setManualDockActive(false);
      setSpeedRestrictionEngaged(false);
      setSystemHealth(100);

      showToast(
        `Approaching ${targetStop.stationName} (${ENVIRONMENT_META[targetStop.environment]?.shortLabel}) · Platform ${targetStop.platformSide.toUpperCase()}`,
        'neutral'
      );
    },
    [showToast, stops]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.repeat || simRef.current.paused) return;
      if (isMetro) {
        if (simRef.current.manualDockActive) {
          if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') handleManualCrawl();
          if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') handleManualBrake();
        }
        return;
      }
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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleDoorPress,
    handleGuardBellClick,
    handleHornPress,
    handleManualBrake,
    handleManualCrawl,
    handleNotchChange,
    handleVigilancePress,
    isMetro,
  ]);

  // Main physics, GoA4 autonomous driving, OCC fault generator, boarding timer, & audio loop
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

      // ===== M1 GoA4 100% AUTONOMOUS NOMINAL LOOP =====
      if (isMetro) {
        // Auto-depart from origin once briefing closes
        if (!s.metroStarted && s.currentStopIndex === 0 && stops.length > 1) {
          s.metroStarted = true;
          const leg = stops[1].distanceFromPrevKm * 1000;
          s.currentStopIndex = 1;
          s.distanceToNextMeters = leg;
          s.stationPhase = 'approaching';
          setCurrentStopIndex(1);
          setDistanceToNextMeters(leg);
          setStationPhase('approaching');
          showToast(
            `GoA4 AUTO-NOMINAL: Departing ${stops[0].stationName} → ${stops[1].stationName}.`,
            'success'
          );
        }

        // Periodic automatic OCC anomaly trigger (~22s of nominal running)
        if (!s.occFault && s.doorsOpenSide === null && s.speedKmh > 15) {
          s.occFaultTimer += dt;
          if (s.occFaultTimer >= 22) {
            s.occFaultTimer = 0;
            const fault = OCC_FAULT_SEQUENCE[s.occFaultCycleIdx % OCC_FAULT_SEQUENCE.length];
            s.occFaultCycleIdx += 1;
            triggerOccFault(fault);
          }
        }

        // Handle autonomous station boarding & door close on M1
        if (s.stationPhase === 'boarding' && s.occFault !== 'psd_fault') {
          s.boardingRemainingSec = Math.max(0, (s.boardingEndTimeMs - Date.now()) / 1000);
          if (s.boardingRemainingSec <= 0) {
            // Auto-close Train + Glass PSDs and depart automatically!
            trainAudio.playDoorChime(false);
            s.doorsOpenSide = null;
            setDoorsOpenSide(null);
            setBoardingRemainingSec(0);

            if (s.currentStopIndex < stops.length - 1) {
              const nextIdx = s.currentStopIndex + 1;
              const nextLeg = stops[nextIdx].distanceFromPrevKm * 1000;
              s.currentStopIndex = nextIdx;
              s.distanceToNextMeters = nextLeg;
              s.stationPhase = 'approaching';
              setCurrentStopIndex(nextIdx);
              setDistanceToNextMeters(nextLeg);
              setStationPhase('approaching');
              showToast(
                `PSDs Locked Automatically — GoA4 departing for ${stops[nextIdx].stationName}.`,
                'success'
              );
            } else {
              s.stationPhase = 'bell_cleared';
              setStationPhase('bell_cleared');
              setShiftComplete(true);
            }
          }
        }

        // GoA4 Autonomous traction & precision braking (unless paused by PSD fault or Manual Dock)
        const rawLimit = stops[s.currentStopIndex]?.maxSpeedKmh || 90;
        const limitKmh = s.speedRestrictionEngaged ? Math.min(40, rawLimit) : rawLimit;

        if (s.occFault === 'psd_fault' || s.doorsOpenSide !== null) {
          s.notch = 0;
          s.speedKmh = 0;
        } else if (s.manualDockActive) {
          // Low-speed manual crawl cap (< 15 km/h)
          if (s.notch > 0 && s.speedKmh >= 13) {
            s.notch = 0;
          }
        } else {
          // Autonomous GoA4 cruise & smooth precision station braking
          const vMs = s.speedKmh / 3.6;
          const brakeDist = (vMs * vMs) / (2 * 0.72) + 12;

          if (s.distanceToNextMeters <= 3.5 && s.speedKmh < 4) {
            // Arrived cleanly at station — open Train + Glass PSDs automatically!
            s.speedKmh = 0;
            s.notch = 0;
            const stop = stops[s.currentStopIndex];
            trainAudio.playDoorChime(true);
            s.doorsOpenSide = stop.platformSide;
            s.stationPhase = 'boarding';
            s.boardingRemainingSec = BOARDING_DURATION_SEC;
            s.boardingEndTimeMs = Date.now() + BOARDING_DURATION_SEC * 1000;
            setDoorsOpenSide(stop.platformSide);
            setStationPhase('boarding');
            setBoardingRemainingSec(BOARDING_DURATION_SEC);
            setScore((prev) => prev + 50);
            showToast(
              `Arrived at ${stop.stationName} — Train & Glass PSDs open automatically (+50 pts).`,
              'success'
            );
          } else if (s.distanceToNextMeters <= brakeDist) {
            s.notch = s.speedKmh > 26 ? -2 : -1;
          } else if (s.speedKmh < limitKmh - 2) {
            s.notch = s.speedKmh < limitKmh - 14 ? 4 : 2;
          } else if (s.speedKmh > limitKmh + 1) {
            s.notch = -1;
          } else {
            s.notch = 0;
          }
        }
      } else {
        // ===== HEAVY RAIL / LIGHT RAIL BOARDING COUNTDOWN =====
        if (s.stationPhase === 'boarding') {
          s.boardingRemainingSec = Math.max(0, (s.boardingEndTimeMs - Date.now()) / 1000);
          if (s.boardingRemainingSec <= 0) {
            s.stationPhase = 'ready_to_close';
            setStationPhase('ready_to_close');
            setBoardingRemainingSec(0);
            const sideLabel = (s.doorsOpenSide || 'right').toUpperCase();
            showToast(
              `Boarding complete! Press ${sideLabel} door button to close doors & receive Guard Two-Bell.`,
              'success'
            );
          }
        }
      }

      // Train acceleration / braking physics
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

      const speedCap = isMetro && s.manualDockActive ? 14 : train.maxSpeedKmh;
      const currentMs = s.speedKmh / 3.6;
      const nextMs = Math.max(0, Math.min(speedCap / 3.6, currentMs + accelMs2 * dt));
      s.speedKmh = nextMs * 3.6;

      // Brake pipe pressure
      const targetPressure =
        s.notch >= 0 ? 500 : s.notch === -1 ? 420 : s.notch === -2 ? 320 : 120;
      s.brakePressureKpa += (targetPressure - s.brakePressureKpa) * Math.min(1, dt * 4.5);

      // Advance distance + wheel-on-rail rhythm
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

      // Overspeed & Vigilance checks (heavy rail / light rail only)
      if (!isMetro) {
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

        if (s.speedKmh > 5) {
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
      }

      // Procedural Web Audio traction motor
      trainAudio.updateMotor(s.speedKmh, s.notch, isChopper);

      // Sync React HUD at ~15 Hz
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
    triggerOccFault,
  ]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    trainAudio.setMuted(next);
  };

  return (
    <div className="cab-fullscreen" data-theme={theme}>
      {/* Full-viewport 3D Panoramic Metro Window OR Roblox-Style Driver Cab */}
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
        manualDockActive={manualDockActive}
        occFault={occFault}
        onNotchChange={handleNotchChange}
        onDoorPress={handleDoorPress}
        onVigilancePress={handleVigilancePress}
        onHornPress={handleHornPress}
        onGuardBellClick={handleGuardBellClick}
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
          <strong>{isMetro ? 'Sydney Metro OCC Supervision' : train.name}</strong>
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

        {!isMetro && (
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
        )}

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
          id="cab-network-map-btn"
          type="button"
          className="pill-icon-btn"
          onClick={() => setShowNetworkMap(true)}
          title="Open Sydney Rail Network Schematic Map"
        >
          <Map size={15} />
          <span>Map</span>
        </button>

        <button
          id="open-help-btn"
          type="button"
          className="pill-icon-btn"
          onClick={() => setShowOnboarding(true)}
          title={isMetro ? 'Open OCC Controller Briefing' : "Open Driver's Briefing"}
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
          title={muted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
      </div>

      {/* Subtle Diegetic Status Toast */}
      <div id="cab-status-toast" className={`cab-diegetic-toast ${statusTone}`}>
        {statusMessage}
      </div>

      {/* M1 Sydney Metro OCC Remote Supervision Tablet Console OR Heavy Rail Shortcut Bar */}
      {isMetro ? (
        <MetroOccConsole
          nextStop={activeStop}
          distanceToNextMeters={distanceToNextMeters}
          speedKmh={speedKmh}
          effectiveLimitKmh={effectiveLimitKmh}
          doorsOpenSide={doorsOpenSide}
          boardingRemainingSec={boardingRemainingSec}
          occFault={occFault}
          speedRestrictionEngaged={speedRestrictionEngaged}
          manualDockActive={manualDockActive}
          systemHealth={systemHealth}
          onCyclePsd={handleCyclePsd}
          onEngageSpeedRestriction={handleEngageSpeedRestriction}
          onRestoreNominalSpeed={handleRestoreNominalSpeed}
          onManualCrawl={handleManualCrawl}
          onManualBrake={handleManualBrake}
          onHandBackToAto={handleHandBackToAto}
          onSimulateFault={handleSimulateFault}
        />
      ) : (
        <div className="cab-key-hint">
          Click 3D controls · W/S Throttle/Brake · E Emergency · L/R Doors · Space Vigilance · H Horn · B Guard Bell
        </div>
      )}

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

      {/* Skippable Driver's / OCC Controller Briefing Overlay */}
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

      {/* Interactive Sydney Rail Network Schematic Map (Mid-Shift View) */}
      {showNetworkMap && (
        <NetworkMapModal
          theme={theme}
          activeLineId={line.id}
          activeStationName={activeStop?.stationName}
          inCab={true}
          onClose={() => setShowNetworkMap(false)}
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
