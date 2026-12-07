import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  DoorOpen,
  Gauge,
  Wrench,
  Activity,
  Zap,
  OctagonX,
} from 'lucide-react';
import { formatDistance } from '../utils/routeHelpers';

export default function MetroOccConsole({
  nextStop,
  distanceToNextMeters,
  speedKmh,
  effectiveLimitKmh,
  doorsOpenSide,
  boardingRemainingSec,
  occFault,
  speedRestrictionEngaged,
  manualDockActive,
  systemHealth,
  onCyclePsd,
  onEngageSpeedRestriction,
  onRestoreNominalSpeed,
  onManualCrawl,
  onManualBrake,
  onHandBackToAto,
  onSimulateFault,
}) {
  const isFault = occFault !== null;

  let cbtcStatusLabel = 'AUTO - NOMINAL';
  let cbtcStatusClass = 'nominal';
  if (occFault === 'psd_fault') {
    cbtcStatusLabel = 'PSD OBSTRUCTION FAULT';
    cbtcStatusClass = 'fault';
  } else if (occFault === 'speed_zone') {
    cbtcStatusLabel = speedRestrictionEngaged
      ? 'RESTRICTED 40 KM/H'
      : 'CBTC SPEED ADVISORY';
    cbtcStatusClass = 'advisory';
  } else if (occFault === 'manual_dock' || manualDockActive) {
    cbtcStatusLabel = 'MANUAL DOCK OVERRIDE';
    cbtcStatusClass = 'override';
  }

  let psdStatusText = 'PSD LOCKED · SYNC OK';
  if (occFault === 'psd_fault') {
    psdStatusText = 'PSD OBSTRUCTION DETECTED';
  } else if (doorsOpenSide) {
    psdStatusText =
      boardingRemainingSec > 0
        ? `PSD OPEN (${doorsOpenSide.toUpperCase()}) · ${boardingRemainingSec.toFixed(1)}s`
        : `PSD CLOSING (${doorsOpenSide.toUpperCase()})`;
  }

  return (
    <section
      className={`occ-tablet-console ${isFault ? 'has-fault' : ''}`}
      id="metro-occ-console"
      aria-label="Sydney Metro OCC Remote Supervision Console"
    >
      {/* Top Telemetry Strip */}
      <div className="occ-telemetry-grid">
        <div className="occ-cell">
          <span className="occ-label">CBTC AUTOMATION</span>
          <span className={`occ-status-badge ${cbtcStatusClass}`} id="occ-cbtc-status">
            {isFault ? <AlertTriangle size={13} /> : <ShieldCheck size={13} />}
            {cbtcStatusLabel}
          </span>
        </div>

        <div className="occ-cell">
          <span className="occ-label">NEXT STATION / STOP</span>
          <strong className="occ-value">
            {nextStop?.stationName || 'Sydenham'}{' '}
            <span className="occ-mono">({formatDistance(distanceToNextMeters)})</span>
          </strong>
        </div>

        <div className="occ-cell">
          <span className="occ-label">SPEED / CBTC LIMIT</span>
          <strong className="occ-value occ-mono">
            {Math.round(speedKmh)} / {effectiveLimitKmh} km/h
          </strong>
        </div>

        <div className="occ-cell">
          <span className="occ-label">PLATFORM SCREEN DOORS</span>
          <strong
            className={`occ-value ${occFault === 'psd_fault' ? 'occ-text-danger' : ''}`}
            id="occ-psd-status"
          >
            {psdStatusText}
          </strong>
        </div>

        <div className="occ-cell">
          <span className="occ-label">SYSTEM HEALTH</span>
          <strong className="occ-value occ-mono">
            <Activity size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            {systemHealth}%
          </strong>
        </div>
      </div>

      {/* Interactive OCC Fault Response / Supervision Action Bar */}
      <div className="occ-action-bar">
        {occFault === 'psd_fault' && (
          <div className="occ-fault-strip fault">
            <div className="occ-fault-copy">
              <DoorOpen size={16} />
              <span>
                <strong>PSD OBSTRUCTION DETECTED:</strong> Screen door sensor failed to lock at{' '}
                {nextStop?.stationName}. Flag &amp; cycle doors to clear.
              </span>
            </div>
            <button
              id="occ-cycle-psd-btn"
              type="button"
              className="occ-action-btn danger"
              onClick={onCyclePsd}
            >
              Flag &amp; Cycle Doors
            </button>
          </div>
        )}

        {occFault === 'speed_zone' && (
          <div className="occ-fault-strip advisory">
            <div className="occ-fault-copy">
              <Gauge size={16} />
              <span>
                <strong>CBTC SPEED ADVISORY:</strong> Trackside intrusion / trackwork zone ahead.{' '}
                {speedRestrictionEngaged
                  ? '40 km/h Restricted Speed active — restore nominal ATO once clear.'
                  : 'Engage Restricted Speed Mode (40 km/h) immediately.'}
              </span>
            </div>
            {!speedRestrictionEngaged ? (
              <button
                id="occ-restrict-speed-btn"
                type="button"
                className="occ-action-btn warning"
                onClick={onEngageSpeedRestriction}
              >
                Engage Restricted Speed (40 km/h)
              </button>
            ) : (
              <button
                id="occ-restore-speed-btn"
                type="button"
                className="occ-action-btn success"
                onClick={onRestoreNominalSpeed}
              >
                Clear Zone &amp; Restore Nominal ATO
              </button>
            )}
          </div>
        )}

        {occFault === 'manual_dock' && (
          <div className="occ-fault-strip override">
            <div className="occ-fault-copy">
              <Wrench size={16} />
              <span>
                <strong>CONCEALED EMERGENCY OVERRIDE OPEN:</strong> Berth alignment drift near{' '}
                {nextStop?.stationName}. Crawl (&lt;15 km/h) to align with PSDs, then hand back to ATO.
              </span>
            </div>
            <div className="occ-manual-btn-group">
              <button
                id="occ-crawl-btn"
                type="button"
                className="occ-action-btn warning"
                onClick={onManualCrawl}
              >
                Crawl +10 km/h
              </button>
              <button
                id="occ-brake-btn"
                type="button"
                className="occ-action-btn neutral"
                onClick={onManualBrake}
              >
                <OctagonX size={14} />
                Stop
              </button>
              <button
                id="occ-handback-ato-btn"
                type="button"
                className="occ-action-btn success"
                onClick={onHandBackToAto}
              >
                Hand Back to ATO
              </button>
            </div>
          </div>
        )}

        {!occFault && (
          <div className="occ-nominal-strip">
            <span className="occ-nominal-hint">
              GoA4 Autonomous Run Active — Train &amp; Platform Screen Doors operate automatically. Monitor OCC alerts for anomalies.
            </span>
            <button
              id="occ-test-fault-btn"
              type="button"
              className="occ-action-btn teal"
              onClick={onSimulateFault}
            >
              <Zap size={14} />
              Simulate OCC Fault
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
