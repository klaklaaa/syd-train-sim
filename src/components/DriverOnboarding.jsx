import React from 'react';
import {
  DoorOpen,
  Gauge,
  AlertTriangle,
  TrafficCone,
  Play,
  X,
  Cpu,
  ShieldCheck,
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
          icon: <DoorOpen size={20} />,
          accent: '#168388',
          title: '1. Synchronized Train + Platform Screen Doors',
          body: 'At each Sydney Metro station, press L or R to open both the train doors and glass Platform Screen Doors (PSDs) in sync. After the 3-second boarding timer, close doors to lock PSDs and receive CBTC Clear.',
        },
        {
          icon: <Cpu size={20} />,
          accent: '#0ea5e9',
          title: '2. ATO Auto-Drive & Manual Override',
          body: 'Press ATO GO (click the 3D teal dispatch button or press G) to let GoA4 ATO smoothly accelerate and precision-brake into the next station. Toggle Manual Override (M) anytime for full manual throttle/brake (W/S).',
        },
        {
          icon: <ShieldCheck size={20} />,
          accent: '#22c55e',
          title: '3. Panoramic Front View & CBTC Speed Profile',
          body: 'Enjoy the signature unobstructed front observation window of the Alstom Metropolis. The CBTC glass DDU shows live distance to the 6-Car Metro stop, speed limit (up to 100 km/h), and PSD lock status.',
        },
        {
          icon: <TrafficCone size={20} />,
          accent: '#f59e0b',
          title: '4. Skytrain Viaduct to Sydney Harbour Tunnels',
          body: 'Experience transitions from the elevated North West Skytrain viaduct (Tallawong–Bella Vista) into deep-bore tunnels under Epping, Sydney Harbour, and Central before surfacing at Sydenham.',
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
      aria-label="Driver Briefing"
    >
      <div className="onboarding-card">
        <div className="onboarding-header">
          <div>
            <span className="onboarding-kicker">
              {isMetro ? 'SYDNEY METRO GoA4 BRIEFING' : 'DRIVER’S BRIEFING'} · {lineCode}
            </span>
            <h2 className="onboarding-title">Operating the {trainName}</h2>
            <p className="onboarding-sub">
              {lineName} — {isMetro ? 'CBTC Automated Rapid Transit & Manual Override' : 'Standard Transport for NSW Cab Procedures'}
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
            Tip: Toggle <strong>Labels</strong> or <strong>? Help</strong> anytime in the top-right cab bar.
          </span>
          <button
            id="start-shift-briefing-btn"
            type="button"
            className="start-shift-btn"
            onClick={onClose}
          >
            <Play size={16} fill="currentColor" />
            Start Shift
          </button>
        </div>
      </div>
    </div>
  );
}
