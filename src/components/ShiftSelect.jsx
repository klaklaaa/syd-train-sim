import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Play, TrainFront, Compass, Gauge, Layers, Sparkles } from 'lucide-react';
import sydneyRailData, {
  ENVIRONMENT_META,
  getLineDestination,
  getLineStops,
  getLineTotalDistanceKm,
  getRollingStock,
} from '../utils/routeHelpers';

function ChunkyTangaraShowcase({ accentColor }) {
  const groupRef = useRef(null);
  const trackRef = useRef(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.position.y = 0.04 + Math.sin(t * 2.2) * 0.03;
      groupRef.current.rotation.y = -0.35 + Math.sin(t * 0.35) * 0.08;
    }
    if (trackRef.current) {
      trackRef.current.position.z = (t * 8) % 2.4;
    }
  });

  return (
    <>
      <color attach="background" args={['#0b1220']} />
      <fog attach="fog" args={['#0b1220', 14, 48]} />
      <ambientLight intensity={0.65} />
      <directionalLight position={[12, 18, 10]} intensity={1.6} color="#fff4de" castShadow />
      <pointLight position={[-6, 4, 6]} intensity={1.4} color="#38bdf8" />

      {/* Scrolling viaduct & rails */}
      <mesh position={[0, -0.45, -8]} receiveShadow>
        <boxGeometry args={[6.4, 0.7, 64]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
      <mesh position={[-0.72, -0.04, -8]}>
        <boxGeometry args={[0.1, 0.12, 64]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0.72, -0.04, -8]}>
        <boxGeometry args={[0.1, 0.12, 64]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
      <group ref={trackRef}>
        {Array.from({ length: 24 }, (_, i) => (
          <mesh key={i} position={[0, -0.07, 8 - i * 2.4]}>
            <boxGeometry args={[2.5, 0.08, 0.3]} />
            <meshStandardMaterial color="#475569" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Chunky Roblox-style Double-Deck Sydney Train Showcase */}
      <group ref={groupRef} position={[2.2, 0.04, -4.5]}>
        {/* Main stainless-steel double-deck body */}
        <mesh position={[0, 2.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.9, 3.6, 13.5]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.32} />
        </mesh>
        {/* Sloped Tangara nose */}
        <mesh position={[0, 1.9, 7.1]} rotation={[0.22, 0, 0]} castShadow>
          <boxGeometry args={[2.86, 3.2, 1.4]} />
          <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.3} />
        </mesh>
        {/* Sydney Trains orange/accent front bumper */}
        <mesh position={[0, 0.75, 7.72]}>
          <boxGeometry args={[2.88, 0.9, 0.42]} />
          <meshStandardMaterial color={accentColor} roughness={0.35} />
        </mesh>
        {/* Side livery band */}
        <mesh position={[-1.47, 1.15, 0]}>
          <boxGeometry args={[0.06, 0.52, 13.52]} />
          <meshStandardMaterial color={accentColor} roughness={0.35} />
        </mesh>
        {/* Upper & lower tinted windows */}
        <mesh position={[-1.47, 2.9, 0]}>
          <boxGeometry args={[0.06, 0.85, 11.4]} />
          <meshStandardMaterial color="#0f172a" roughness={0.18} metalness={0.8} />
        </mesh>
        <mesh position={[-1.47, 1.8, 0]}>
          <boxGeometry args={[0.06, 0.75, 11.4]} />
          <meshStandardMaterial color="#0f172a" roughness={0.18} metalness={0.8} />
        </mesh>
        {/* Twin warm headlights */}
        <mesh position={[-0.75, 0.95, 7.95]}>
          <sphereGeometry args={[0.16, 12, 12]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={2.6} />
        </mesh>
        <mesh position={[0.75, 0.95, 7.95]}>
          <sphereGeometry args={[0.16, 12, 12]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={2.6} />
        </mesh>
        {/* Bogies */}
        {[-4.2, 4.2].map((bz) => (
          <mesh key={bz} position={[0, 0.35, bz]}>
            <boxGeometry args={[2.2, 0.65, 2.4]} />
            <meshStandardMaterial color="#1e293b" roughness={0.75} />
          </mesh>
        ))}
      </group>
    </>
  );
}

export default function ShiftSelect({ onStartShift }) {
  const [selectedLineId, setSelectedLineId] = useState(sydneyRailData.lines[0].id);
  const [selectedExtensionId, setSelectedExtensionId] = useState(null);
  const [selectedTrainId, setSelectedTrainId] = useState(
    sydneyRailData.lines[0].assignedTrainId
  );

  const selectedLine = useMemo(
    () =>
      sydneyRailData.lines.find((line) => line.id === selectedLineId) ||
      sydneyRailData.lines[0],
    [selectedLineId]
  );

  const handleSelectLine = (line) => {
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

  return (
    <div className="shift-page">
      {/* Live 3D Roblox-Style Backdrop */}
      <div className="shift-3d-backdrop" aria-hidden="true">
        <Canvas shadows dpr={[1, 1.5]} camera={{ position: [-6.5, 3.6, 8.2], fov: 46 }}>
          <ChunkyTangaraShowcase accentColor={selectedLine.badgeColor} />
        </Canvas>
      </div>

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

        {/* Right Column: Detailed Shift Briefing & Station Preview */}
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
              onClick={() =>
                onStartShift({
                  line: selectedLine,
                  train: activeTrain,
                  extensionId: selectedExtensionId,
                  stops: activeStops,
                  destination,
                  totalDistanceKm,
                })
              }
            >
              <Play size={17} fill="currentColor" />
              Enter 3D Cab
            </button>
          </div>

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
