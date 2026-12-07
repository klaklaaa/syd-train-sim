import React from 'react';
import {
  DoorOpen,
  Gauge,
  AlertTriangle,
  TrafficCone,
  Play,
  X,
  Cpu,
  Wrench,
} from 'lucide-react';

export default function DriverOnboarding({
  trainName,
  lineCode,
  lineName,
  isMetro = false,
  onClose,
}) {
  const steps = isMetro
    ? [
        {
          icon: <Cpu size={20} />,
          accent: '#168388',
          title: '1. 100% Autonomous GoA4 Operation (No Driver Cab)',
          body: 'Sydney Metro M1 trains are fully driverless. Enjoy the unobstructed panoramic front passenger window while GoA4 CBTC automatically accelerates, cruises, brakes, and operates Platform Screen Doors.',
        },
        {
          icon: <DoorOpen size={20} />,
          accent: '#ef4444',
          title: '2. PSD Obstruction / Sync Fault Response',
          body: 'Your role is OCC Remote Supervision. If a Platform Screen Door fails to lock (PSD OBSTRUCTION DETECTED), click "Flag & Cycle Doors" on the OCC console to clear the sensor and restore departure.',
        },
        {
          icon: <Gauge size={20} />,
          accent: '#f59e0b',
          title: '3. Trackside Speed Restriction Zones',
          body: 'When OCC flags trackwork or trackside intrusion (CBTC SPEED ADVISORY), engage "Restricted Speed Mode (40 km/h)" through the hazard zone, then restore nominal ATO speed once clear.',
        },
        {
          icon: <Wrench size={20} />,
          accent: '#0ea5e9',
          title: '4. Concealed Emergency Manual Override Docking',
          body: 'If a CBTC Berth Alignment Drift occurs approaching a station, the concealed emergency panel flips open so you can take low-speed manual crawl control (<15 km/h) to align with PSDs, then hand back to ATO.',
        },
      ]
    : [
        {
          icon: <DoorOpen size={20} />,
          accent: '#38bdf8',
          title: '1. Doors & Guard Two-Bell',
          body: 'Stop within 65m of the platform marker and open the matching Left or Right doors (L / R). Wait 3 seconds for boarding, close the doors, and wait for the Guard Two-Bell (ding-ding) before departing.',
        },
        {
          icon: <Gauge size={20} />,
          accent: '#22c55e',
          title: '2. Master Controller (Power & Brake)',
          body: 'Click or drag the 3D T-bar lever forward (Power 1–4) to accelerate, Coast to glide, and pull back (Service / Full / Emergency) to stop smoothly at the 8-Car Stop marker. Backup keys: W / S.',
        },
        {
          icon: <AlertTriangle size={20} />,
          accent: '#facc15',
          title: '3. Vigilance Check (Deadman’s System)',
          body: 'Every 30 seconds while moving, the large yellow 3D Vigilance mushroom button flashes and chimes. Press it within 5 seconds (click or Space / V) or automatic emergency brakes will engage!',
        },
        {
          icon: <TrafficCone size={20} />,
          accent: '#f97316',
          title: '4. Signals & Speed Limits',
          body: 'Obey trackside speed limit boards and colour-light block signals: Green = Proceed, Yellow = Caution / Approaching Stop, Red = Stop. Use H (or the 3D Horn lever) when departing.',
        },
      ];

  return (
    <div
      className="onboarding-backdrop"
      id="driver-onboarding-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isMetro ? 'Sydney Metro OCC Controller Briefing' : 'Driver Briefing'}
    >
      <div className="onboarding-card">
        <div className="onboarding-header">
          <div>
            <span className="onboarding-kicker">
              {isMetro ? 'SYDNEY METRO OCC CONTROLLER BRIEFING' : 'DRIVER’S BRIEFING'} · {lineCode}
            </span>
            <h2 className="onboarding-title">
              {isMetro ? `Remote Supervision: ${trainName}` : `Operating the ${trainName}`}
            </h2>
            <p className="onboarding-sub">
              {lineName} —{' '}
              {isMetro
                ? 'GoA4 Driverless Automation • OCC Fault & Override Procedures'
                : 'Standard Transport for NSW Cab Procedures'}
            </p>
          </div>
          <button
            id="skip-briefing-btn"
            type="button"
            className="onboarding-skip-btn"
            onClick={onClose}
          >
            <X size={15} />
            Skip Briefing
          </button>
        </div>

        <div className="onboarding-grid">
          {steps.map((step) => (
            <div key={step.title} className="onboarding-step">
              <div
                className="onboarding-step-icon"
                style={{ color: step.accent, backgroundColor: `${step.accent}1f` }}
              >
                {step.icon}
              </div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          ))}
        </div>

        <div className="onboarding-footer">
          <span className="onboarding-tip">
            {isMetro
              ? 'Tip: Use "Simulate OCC Fault" on the OCC console anytime to practice PSD, Speed Zone, and Manual Dock overrides.'
              : 'Tip: Toggle Labels or ? Help anytime in the top-right cab bar.'}
          </span>
          <button
            id="start-shift-briefing-btn"
            type="button"
            className="start-shift-btn"
            onClick={onClose}
          >
            <Play size={16} fill="currentColor" />
            {isMetro ? 'Begin OCC Supervision' : 'Start Shift'}
          </button>
        </div>
      </div>
    </div>
  );
}
