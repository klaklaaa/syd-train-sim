import React from 'react';
import { ENVIRONMENT_META, formatDistance } from '../utils/routeHelpers';

export default function RouteTracker({
  line,
  destination,
  stops,
  currentStopIndex,
  distanceToNextMeters,
  totalDistanceKm,
  traveledKm,
  onJumpToStop,
}) {
  const progressPct =
    totalDistanceKm > 0
      ? Math.min(100, Math.max(0, (traveledKm / totalDistanceKm) * 100))
      : 0;

  return (
    <aside className="tracker-sidebar" aria-label="Route Progress Tracker">
      <div className="tracker-header">
        <div className="tracker-title-row">
          <span className="tracker-title">Route Progress Tracker</span>
          <span
            className="line-badge"
            style={{
              backgroundColor: line.badgeColor,
              minWidth: '34px',
              height: '24px',
              fontSize: '0.76rem',
            }}
          >
            {line.code}
          </span>
        </div>
        <div className="tracker-progress-meta">
          <span>
            {line.origin} → {destination}
          </span>
          <span>
            {traveledKm.toFixed(2)} / {totalDistanceKm.toFixed(2)} km
          </span>
        </div>
        <div className="tracker-progress-bar">
          <div
            className="tracker-progress-fill"
            style={{
              width: `${progressPct}%`,
              backgroundColor: line.badgeColor,
            }}
          />
        </div>
      </div>

      <div className="tracker-list" id="route-tracker-list">
        {stops.map((stop, idx) => {
          const isPassed = idx < currentStopIndex;
          const isCurrent = idx === currentStopIndex;
          const envMeta =
            ENVIRONMENT_META[stop.environment] || ENVIRONMENT_META.surface_suburban;

          return (
            <button
              key={`${stop.stationName}-${idx}`}
              type="button"
              className={`tracker-stop ${isCurrent ? 'current' : ''} ${
                isPassed ? 'passed' : ''
              }`}
              onClick={() => onJumpToStop(idx)}
              title={`Jump to approach for ${stop.stationName}`}
            >
              <div className="tracker-spine">
                <span
                  className="tracker-dot"
                  style={
                    isCurrent
                      ? { borderColor: line.badgeColor }
                      : undefined
                  }
                />
                {idx < stops.length - 1 && (
                  <span
                    className="tracker-line-seg"
                    style={{ backgroundColor: line.badgeColor }}
                  />
                )}
              </div>

              <div>
                <div className="tracker-stop-name">
                  <span>{stop.stationName}</span>
                  <span className={`platform-pill ${stop.platformSide}`}>
                    {stop.platformSide === 'left' ? 'L' : 'R'}
                  </span>
                </div>
                <div className="tracker-stop-meta">
                  <span>
                    {idx === 0
                      ? '0.00 km'
                      : `+${stop.distanceFromPrevKm.toFixed(2)} km`}
                  </span>
                  <span>· {stop.maxSpeedKmh} km/h</span>
                  <span style={{ color: envMeta.color }}>
                    · {envMeta.shortLabel}
                  </span>
                  {stop.corridorType && (
                    <span>
                      · {stop.corridorType === 'street_running' ? 'STREET' : 'CORRIDOR'}
                    </span>
                  )}
                </div>
                {isCurrent && idx > 0 && (
                  <div
                    className="tracker-stop-meta"
                    style={{ color: '#7dd3fc', fontWeight: 600 }}
                  >
                    Next Stop in {formatDistance(distanceToNextMeters)}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
