import React, { useMemo, useState } from 'react';
import { Play, TrainFront, Compass, Gauge, Layers, Sparkles } from 'lucide-react';
import TrainShowcase3D from './TrainShowcase3D';
import sydneyRailData, {
  ENVIRONMENT_META,
  getLineDestination,
  getLineStops,
  getLineTotalDistanceKm,
  getRollingStock,
} from '../utils/routeHelpers';

export default function ShiftSelect({ onStartShift }) {
  const [selectedLineId, setSelectedLineId] = useState(sydneyRailData.lines[0].id);
  const [selectedExtensionId, setSelectedExtensionId] = useState(null);
  const [selectedTrainId, setSelectedTrainId] = useState(
    sydneyRailData.lines[0].assignedTrainId
  );
  const [enteringCab, setEnteringCab] = useState(false);

  const selectedLine = useMemo(
    () =>
      sydneyRailData.lines.find((line) => line.id === selectedLineId) ||
      sydneyRailData.lines[0],
    [selectedLineId]
  );

  const handleSelectLine = (line) => {
    if (enteringCab) return;
    setSelectedLineId(line.id);
    setSelectedExtensionId(null);
    setSelectedTrainId(line.assignedTrainId);
  };

  const activeStops = useMemo(
    () => getLineStops(selectedLine, selectedExtensionId),
    [selectedLine, selectedExtensionId]
  );

  const activeTrain = useMemo(
    () =>
      getRollingStock(selectedTrainId) ||
      getRollingStock(selectedLine.assignedTrainId),
    [selectedTrainId, selectedLine]
  );

  const destination = getLineDestination(selectedLine, selectedExtensionId);
  const totalDistanceKm = getLineTotalDistanceKm(selectedLine, selectedExtensionId);

  const availableTrainIds = [
    selectedLine.assignedTrainId,
    ...(selectedLine.alternateTrainIds || []),
  ];

  const extensionOptions = selectedLine.optionalExtensions
    ? Object.values(selectedLine.optionalExtensions)
    : [];

  const handleLaunchCab = () => {
    if (enteringCab) return;
    setEnteringCab(true);
    setTimeout(() => {
      onStartShift({
        line: selectedLine,
        train: activeTrain,
        extensionId: selectedExtensionId,
        stops: activeStops,
        destination,
        totalDistanceKm,
      });
    }, 620);
  };

  return (
    <div className={`shift-page ${enteringCab ? 'entering-cab' : ''}`}>
      <header className="shift-header">
        <div className="shift-header-inner">
          <div className="brand-block">
            <div className="tfnsw-roundel" aria-hidden="true">
              T
            </div>
            <div>
              <h1 className="brand-title">Sydney Rail Shift — Choose Your Shift Today</h1>
              <p className="brand-subtitle">{sydneyRailData.metadata.networkName}</p>
            </div>
          </div>

          {/* Official Sydney Transport Network Mode Accents */}
          <div className="network-palette-strip">
            <span className="mode-chip trains">T Sydney Trains</span>
            <span className="mode-chip lightrail">L Light Rail</span>
            <span className="mode-chip metro">M Metro</span>
            <span className="mode-chip trainlink">NSW TrainLink</span>
          </div>
        </div>
      </header>

      <main className="shift-main">
        {/* Left Column: Roster of 4 Authentic Shifts */}
        <section aria-label="Available Sydney Rail Shifts">
          <p className="section-kicker">Authentic Fleet &amp; Line Roster</p>
          <div className="shift-list">
            {sydneyRailData.lines.map((line, index) => {
              const primaryTrain = getRollingStock(line.assignedTrainId);
              const isSelected = line.id === selectedLine.id;
              return (
                <button
                  key={line.id}
                  id={`shift-card-${line.id}`}
                  type="button"
                  className={`shift-card ${isSelected ? 'active' : ''}`}
                  onClick={() => handleSelectLine(line)}
                >
                  <div className="shift-card-top">
                    <span
                      className="line-badge"
                      style={{ backgroundColor: line.badgeColor }}
                    >
                      {line.code}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div className="shift-card-title">
                        {line.name}
                        {index === 0 && (
                          <span className="hero-tag">
                            <Sparkles size={11} /> Hero Shift
                          </span>
                        )}
                      </div>
                      <div className="shift-card-endpoints">
                        {line.origin} → {line.destination}
                      </div>
                    </div>
                  </div>
                  <div className="shift-card-footer">
                    <span className="shift-card-train">{primaryTrain?.name}</span>
                    <span className="shift-card-metrics">
                      {line.stops.length} stops · {line.totalDistanceKm.toFixed(1)} km
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Column: Detailed Shift Briefing, 3D Train Showcase & Station Preview */}
        <section className="shift-detail" aria-label="Selected Shift Briefing">
          <div className="detail-hero">
            <div className="detail-hero-left">
              <span
                className="line-badge"
                style={{
                  backgroundColor: selectedLine.badgeColor,
                  height: '42px',
                  minWidth: '56px',
                  fontSize: '1.08rem',
                }}
              >
                {selectedLine.code}
              </span>
              <div>
                <h2 className="detail-line-title">
                  {selectedLine.origin} → {destination}
                </h2>
                <p className="detail-route-sub">{selectedLine.summary}</p>
              </div>
            </div>

            <button
              id="start-shift-button"
              type="button"
              className="start-shift-btn"
              onClick={handleLaunchCab}
              disabled={enteringCab}
            >
              <Play size={17} fill="currentColor" />
              {enteringCab ? 'Entering Cab...' : 'Enter 3D Cab'}
            </button>
          </div>

          {/* Interactive 3D Roblox-Style Train Turntable Showcase */}
          <TrainShowcase3D
            train={activeTrain}
            line={selectedLine}
            enteringCab={enteringCab}
          />

          {/* Consist & Optional Extension Controls */}
          <div className="config-row">
            <div className="config-group">
              <div className="config-label">
                <TrainFront size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Assigned Rolling Stock Consist
              </div>
              <div className="pill-selector">
                {availableTrainIds.map((trainId, idx) => {
                  const stock = getRollingStock(trainId);
                  if (!stock) return null;
                  return (
                    <button
                      key={trainId}
                      id={`consist-btn-${trainId}`}
                      type="button"
                      className={`pill-btn ${selectedTrainId === trainId ? 'selected' : ''}`}
                      onClick={() => setSelectedTrainId(trainId)}
                    >
                      {stock.name} {idx === 0 ? '(Primary)' : '(Alternate)'}
                    </button>
                  );
                })}
              </div>
            </div>

            {extensionOptions.length > 0 && (
              <div className="config-group">
                <div className="config-label">
                  <Compass size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                  Route Termination Option
                </div>
                <div className="pill-selector">
                  <button
                    id="ext-btn-base"
                    type="button"
                    className={`pill-btn ${selectedExtensionId === null ? 'selected' : ''}`}
                    onClick={() => setSelectedExtensionId(null)}
                  >
                    Standard ({selectedLine.destination})
                  </button>
                  {extensionOptions.map((ext) => (
                    <button
                      key={ext.id}
                      id={`ext-btn-${ext.id}`}
                      type="button"
                      className={`pill-btn ${selectedExtensionId === ext.id ? 'selected' : ''}`}
                      onClick={() => setSelectedExtensionId(ext.id)}
                    >
                      {ext.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Rolling Stock Specs Grid */}
          {activeTrain && (
            <>
              <div className="specs-grid">
                <div className="spec-cell">
                  <div className="spec-label">Train Model &amp; Era</div>
                  <div className="spec-value">
                    {activeTrain.name} ({activeTrain.yearsBuilt})
                  </div>
                </div>
                <div className="spec-cell">
                  <div className="spec-label">Traction System</div>
                  <div className="spec-value">{activeTrain.tractionType}</div>
                </div>
                <div className="spec-cell">
                  <div className="spec-label">Max Speed / Power</div>
                  <div className="spec-value mono">
                    {activeTrain.maxSpeedKmh} km/h · {activeTrain.voltage}
                  </div>
                </div>
                <div className="spec-cell">
                  <div className="spec-label">Consist / Accel</div>
                  <div className="spec-value mono">
                    {activeTrain.lengthMeters}m · {activeTrain.accelerationMs2} m/s²
                  </div>
                </div>
              </div>
              <div className="train-notes-bar">{activeTrain.cabNotes}</div>
            </>
          )}

          {/* Full Station Sequence Preview */}
          <div className="station-table-wrap">
            <div className="station-table-header">
              <span>
                <Layers size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Verified Stop Sequence ({activeStops.length} Stops · {totalDistanceKm} km Total)
              </span>
              <span>
                <Gauge size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Speed Limits &amp; Door Sides
              </span>
            </div>
            <div className="station-table-scroll">
              <table className="station-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Station</th>
                    <th>Segment</th>
                    <th>Environment</th>
                    <th>Limit</th>
                    <th>Doors</th>
                  </tr>
                </thead>
                <tbody>
                  {activeStops.map((stop, index) => {
                    const envMeta =
                      ENVIRONMENT_META[stop.environment] || ENVIRONMENT_META.surface_suburban;
                    return (
                      <tr key={`${stop.stationName}-${index}`}>
                        <td className="mono-cell">{String(index + 1).padStart(2, '0')}</td>
                        <td>
                          <strong>{stop.stationName}</strong>
                          {stop.corridorType && (
                            <span className="corridor-tag">
                              {stop.corridorType === 'street_running'
                                ? 'Street-Running'
                                : 'Dedicated Corridor'}
                            </span>
                          )}
                        </td>
                        <td className="mono-cell">
                          {index === 0
                            ? 'Origin'
                            : `+${stop.distanceFromPrevKm.toFixed(2)} km`}
                        </td>
                        <td>
                          <span
                            className="env-tag"
                            style={{ color: envMeta.color, backgroundColor: envMeta.bg }}
                          >
                            {envMeta.shortLabel}
                          </span>
                        </td>
                        <td className="mono-cell">{stop.maxSpeedKmh} km/h</td>
                        <td>
                          <span className={`platform-pill ${stop.platformSide}`}>
                            {stop.platformSide === 'left' ? '← LEFT' : 'RIGHT →'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
