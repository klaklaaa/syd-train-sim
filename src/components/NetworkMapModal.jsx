import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowRight,
  TrainFront,
  Navigation,
  MapPin,
} from 'lucide-react';
import sydneyRailData, { ENVIRONMENT_META } from '../utils/routeHelpers';

// Official TfNSW schematic colours (L1 bright red #E4022D per TfNSW diagram spec)
const LINE_COLORS = {
  T4: '#005AA3',
  T8: '#00954C',
  L1: '#E4022D',
  BMT: '#F99D1C',
  M1: '#168388',
};

const INTERCHANGE_STATIONS = new Set([
  'Central',
  'Town Hall',
  'Martin Place',
  'Redfern',
  'Sydenham',
  'Wolli Creek',
  'Chatswood',
  'Dulwich Hill',
]);

// Curated 45-degree TfNSW schematic coordinates for key stops along all 5 lines
const SCHEMATIC_ROUTES = {
  BMT: [
    { name: 'Katoomba', x: 90, y: 200, labelPos: 'top' },
    { name: 'Springwood', x: 170, y: 260, labelPos: 'top' },
    { name: 'Glenbrook', x: 235, y: 310, labelPos: 'bottom' },
    { name: 'Penrith', x: 300, y: 350, labelPos: 'top' },
    { name: 'Blacktown', x: 375, y: 350, labelPos: 'top' },
    { name: 'Parramatta', x: 450, y: 350, labelPos: 'top' },
    { name: 'Strathfield', x: 505, y: 350, labelPos: 'top' },
    { name: 'Central', x: 585, y: 390, labelPos: 'right' },
  ],
  M1: [
    { name: 'Tallawong', x: 190, y: 78, labelPos: 'top' },
    { name: 'Rouse Hill', x: 255, y: 78, labelPos: 'bottom' },
    { name: 'Kellyville', x: 320, y: 78, labelPos: 'top' },
    { name: 'Bella Vista', x: 385, y: 78, labelPos: 'bottom' },
    { name: 'Norwest', x: 440, y: 112, labelPos: 'top' },
    { name: 'Castle Hill', x: 495, y: 146, labelPos: 'bottom' },
    { name: 'Epping', x: 550, y: 146, labelPos: 'top' },
    { name: 'Macquarie University', x: 615, y: 146, labelPos: 'top' },
    { name: 'Chatswood', x: 690, y: 146, labelPos: 'right' },
    { name: 'Crows Nest', x: 690, y: 192, labelPos: 'right' },
    { name: 'Victoria Cross', x: 690, y: 232, labelPos: 'right' },
    { name: 'Barangaroo', x: 655, y: 266, labelPos: 'left' },
    { name: 'Martin Place', x: 690, y: 300, labelPos: 'right' },
    { name: 'Gadigal', x: 645, y: 345, labelPos: 'right' },
    { name: 'Central', x: 585, y: 390, labelPos: 'right' },
    { name: 'Waterloo', x: 560, y: 458, labelPos: 'right' },
    { name: 'Sydenham', x: 495, y: 515, labelPos: 'right' },
    { name: 'Marrickville', x: 440, y: 532, labelPos: 'bottom' },
    { name: 'Dulwich Hill', x: 385, y: 548, labelPos: 'top' },
    { name: 'Hurlstone Park', x: 336, y: 566, labelPos: 'bottom' },
    { name: 'Canterbury', x: 294, y: 566, labelPos: 'top' },
    { name: 'Campsie', x: 252, y: 566, labelPos: 'bottom' },
    { name: 'Belmore', x: 210, y: 566, labelPos: 'top' },
    { name: 'Lakemba', x: 168, y: 566, labelPos: 'bottom' },
    { name: 'Wiley Park', x: 126, y: 566, labelPos: 'top' },
    { name: 'Punchbowl', x: 84, y: 566, labelPos: 'bottom' },
    { name: 'Bankstown', x: 42, y: 566, labelPos: 'top' },
  ],
  T4: [
    { name: 'Bondi Junction', x: 965, y: 300, labelPos: 'top' },
    { name: 'Edgecliff', x: 875, y: 300, labelPos: 'bottom' },
    { name: 'Kings Cross', x: 785, y: 300, labelPos: 'top' },
    { name: 'Martin Place', x: 690, y: 300, labelPos: 'right' },
    { name: 'Town Hall', x: 585, y: 322, labelPos: 'left' },
    { name: 'Central', x: 585, y: 390, labelPos: 'right' },
    { name: 'Redfern', x: 530, y: 445, labelPos: 'left' },
    { name: 'Sydenham', x: 495, y: 515, labelPos: 'right' },
    { name: 'Wolli Creek', x: 565, y: 585, labelPos: 'right' },
    { name: 'Rockdale', x: 530, y: 625, labelPos: 'right' },
    { name: 'Kogarah', x: 495, y: 655, labelPos: 'right' },
    { name: 'Hurstville', x: 455, y: 682, labelPos: 'bottom' },
  ],
  T8: [
    { name: 'Central', x: 585, y: 390, labelPos: 'right' },
    { name: 'Green Square', x: 665, y: 445, labelPos: 'right' },
    { name: 'Mascot', x: 700, y: 492, labelPos: 'right' },
    { name: 'Domestic Airport', x: 700, y: 538, labelPos: 'right' },
    { name: 'International Airport', x: 655, y: 585, labelPos: 'right' },
    { name: 'Wolli Creek', x: 565, y: 585, labelPos: 'right' },
    { name: 'Turrella', x: 485, y: 605, labelPos: 'top' },
    { name: 'Kingsgrove', x: 415, y: 625, labelPos: 'top' },
    { name: 'Riverwood', x: 345, y: 645, labelPos: 'top' },
    { name: 'Revesby', x: 275, y: 665, labelPos: 'top' },
    { name: 'Glenfield', x: 205, y: 682, labelPos: 'bottom' },
    { name: 'Campbelltown', x: 140, y: 682, labelPos: 'top' },
    { name: 'Macarthur', x: 85, y: 682, labelPos: 'bottom' },
  ],
  L1: [
    { name: 'Central Grand Concourse', x: 565, y: 396, labelPos: 'bottom' },
    { name: 'Capitol Square', x: 515, y: 405, labelPos: 'top' },
    { name: "Paddy's Markets", x: 468, y: 405, labelPos: 'bottom' },
    { name: 'Exhibition Centre', x: 422, y: 405, labelPos: 'top' },
    { name: 'Pyrmont Bay', x: 380, y: 418, labelPos: 'top' },
    { name: 'The Star', x: 340, y: 434, labelPos: 'top' },
    { name: 'Wentworth Park', x: 305, y: 452, labelPos: 'left' },
    { name: 'Glebe', x: 285, y: 476, labelPos: 'left' },
    { name: 'Lilyfield', x: 285, y: 500, labelPos: 'left' },
    { name: 'Leichhardt North', x: 315, y: 518, labelPos: 'left' },
    { name: 'Lewisham West', x: 350, y: 532, labelPos: 'left' },
    { name: 'Dulwich Hill', x: 385, y: 548, labelPos: 'top' },
  ],
};

function findStopData(lineId, stationName) {
  const line = sydneyRailData.lines.find((l) => l.id === lineId);
  if (!line) return null;
  return line.stops.find((s) => s.stationName === stationName) || null;
}

function getConnectingLines(stationName) {
  const normalized =
    stationName === 'Central Grand Concourse' ? 'Central' : stationName;
  const connected = [];
  sydneyRailData.lines.forEach((line) => {
    const match = line.stops.some(
      (s) =>
        s.stationName === stationName ||
        (normalized === 'Central' &&
          (s.stationName === 'Central' ||
            s.stationName === 'Central Grand Concourse'))
    );
    if (match) connected.push(line.id);
  });
  return connected;
}

export default function NetworkMapModal({
  theme = 'light',
  activeLineId = null,
  activeStationName = null,
  inCab = false,
  onClose,
  onSelectLine,
}) {
  const [filterLine, setFilterLine] = useState(activeLineId || 'ALL');
  const [selectedStation, setSelectedStation] = useState(() => {
    if (activeLineId && activeStationName) {
      const stopData = findStopData(activeLineId, activeStationName);
      if (stopData) {
        return { lineId: activeLineId, stop: stopData };
      }
    }
    const defaultStop = findStopData('T4', 'Central');
    return defaultStop ? { lineId: 'T4', stop: defaultStop } : null;
  });

  // Zoom & Pan state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const isLight = theme === 'light';

  // Find live train marker coordinates when opened mid-shift
  const liveMarker = useMemo(() => {
    if (!inCab || !activeLineId || !activeStationName) return null;
    const pts = SCHEMATIC_ROUTES[activeLineId] || [];
    const exact = pts.find((p) => p.name === activeStationName);
    if (exact) return { x: exact.x, y: exact.y, name: exact.name };
    // Fallback to nearest schematic station by cumulativeKm on that line
    const line = sydneyRailData.lines.find((l) => l.id === activeLineId);
    const activeStop = line?.stops.find((s) => s.stationName === activeStationName);
    if (!line || !activeStop || pts.length === 0) return null;
    let best = pts[0];
    let bestDiff = Infinity;
    pts.forEach((pt) => {
      const s = findStopData(activeLineId, pt.name);
      if (s) {
        const diff = Math.abs(s.cumulativeKm - activeStop.cumulativeKm);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = pt;
        }
      }
    });
    return { x: best.x, y: best.y, name: activeStationName };
  }, [inCab, activeLineId, activeStationName]);

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.14 : -0.14;
    setZoom((z) => Math.max(0.75, Math.min(2.2, Number((z + delta).toFixed(2)))));
  };

  const handlePointerDown = (e) => {
    if (e.target.closest('[data-station-node="true"]')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleStationClick = (lineId, stationName) => {
    const preferredLine =
      filterLine !== 'ALL' && getConnectingLines(stationName).includes(filterLine)
        ? filterLine
        : lineId;
    const stop =
      findStopData(preferredLine, stationName) ||
      findStopData(lineId, stationName);
    if (stop) {
      setSelectedStation({ lineId: preferredLine, stop });
    }
  };

  const inspectedConnecting = selectedStation
    ? getConnectingLines(selectedStation.stop.stationName)
    : [];
  const inspectedEnv = selectedStation
    ? ENVIRONMENT_META[selectedStation.stop.environment] ||
      ENVIRONMENT_META.surface_suburban
    : null;
  const inspectedLineObj = selectedStation
    ? sydneyRailData.lines.find((l) => l.id === selectedStation.lineId)
    : null;

  return (
    <div
      className="network-map-backdrop"
      id="network-map-modal"
      data-theme={theme}
      role="dialog"
      aria-modal="true"
      aria-label="Sydney Rail Network Schematic Map"
    >
      <div className="network-map-shell">
        {/* Top Modal Header + Line Filter Pills */}
        <div className="network-map-header">
          <div className="network-map-title-block">
            <span className="network-map-kicker">
              TRANSPORT FOR NSW · SCHEMATIC CARRIAGE DIAGRAM
            </span>
            <h2 className="network-map-title">Sydney Rail &amp; Metro Network Map</h2>
          </div>

          <div className="network-filter-bar" role="tablist" aria-label="Filter rail line">
            <button
              id="map-filter-ALL"
              type="button"
              className={`map-filter-pill ${filterLine === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterLine('ALL')}
            >
              All Lines
            </button>
            {sydneyRailData.lines.map((line) => (
              <button
                key={line.id}
                id={`map-filter-${line.id}`}
                type="button"
                className={`map-filter-pill ${filterLine === line.id ? 'active' : ''}`}
                style={
                  filterLine === line.id
                    ? { backgroundColor: LINE_COLORS[line.id], color: '#ffffff', borderColor: LINE_COLORS[line.id] }
                    : undefined
                }
                onClick={() => {
                  setFilterLine(line.id);
                  const originStop = line.stops[0];
                  if (originStop) setSelectedStation({ lineId: line.id, stop: originStop });
                }}
              >
                <span
                  className="filter-dot"
                  style={{ backgroundColor: LINE_COLORS[line.id] }}
                />
                {line.code}
              </button>
            ))}
          </div>

          <div className="network-map-actions">
            <button
              type="button"
              className="map-ctrl-btn"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
              title="Zoom In"
            >
              <ZoomIn size={16} />
            </button>
            <button
              type="button"
              className="map-ctrl-btn"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.2).toFixed(2))))}
              title="Zoom Out"
            >
              <ZoomOut size={16} />
            </button>
            <button
              type="button"
              className="map-ctrl-btn"
              onClick={handleResetView}
              title="Reset Pan & Zoom"
            >
              <RotateCcw size={15} />
            </button>
            <button
              id="close-network-map-btn"
              type="button"
              className="map-close-btn"
              onClick={onClose}
              aria-label="Close Network Map"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Main Body: Interactive Zoom/Pan SVG Canvas + Station Inspector Side Card */}
        <div className="network-map-body">
          <div
            className="network-svg-stage"
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          >
            <svg
              id="sydney-network-svg"
              viewBox="0 0 1060 730"
              className="network-svg"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              {/* Subtle Sydney Harbour & Parramatta River Water Band */}
              <path
                d="M 40 278 L 520 278 L 620 250 L 760 250 L 840 220 L 1030 220 L 1030 255 L 850 255 L 770 282 L 625 282 L 530 306 L 40 306 Z"
                fill={isLight ? '#dbeafe' : 'rgba(14, 165, 233, 0.11)'}
              />
              <text
                x="865"
                y="242"
                fontSize="11"
                fontWeight="700"
                letterSpacing="1.6"
                fill={isLight ? '#3b82f6' : 'rgba(125, 211, 252, 0.55)'}
                fontFamily="Inter, sans-serif"
              >
                SYDNEY HARBOUR
              </text>

              {/* Render Each Route's Track Segments (Solid = Surface/Viaduct, Dashed = Underground Tunnel) */}
              {Object.entries(SCHEMATIC_ROUTES).map(([lineId, pts]) => {
                const isDimmed = filterLine !== 'ALL' && filterLine !== lineId;
                const color = LINE_COLORS[lineId];
                return (
                  <g
                    key={`route-${lineId}`}
                    opacity={isDimmed ? 0.16 : 1}
                    style={{ transition: 'opacity 0.2s ease' }}
                  >
                    {pts.slice(0, -1).map((pt, i) => {
                      const next = pts[i + 1];
                      const nextData = findStopData(lineId, next.name);
                      const prevData = findStopData(lineId, pt.name);
                      const isTunnel =
                        nextData?.environment === 'underground_tunnel' ||
                        prevData?.environment === 'underground_tunnel';

                      return (
                        <g key={`${lineId}-seg-${i}`}>
                          {/* Base track line */}
                          <line
                            x1={pt.x}
                            y1={pt.y}
                            x2={next.x}
                            y2={next.y}
                            stroke={color}
                            strokeWidth={lineId === 'L1' ? 5 : 7}
                            strokeLinecap="round"
                            opacity={isTunnel ? 0.32 : 1}
                          />
                          {/* Dashed tunnel casing overlay */}
                          {isTunnel && (
                            <line
                              x1={pt.x}
                              y1={pt.y}
                              x2={next.x}
                              y2={next.y}
                              stroke={color}
                              strokeWidth={lineId === 'L1' ? 4.5 : 6}
                              strokeDasharray="9 6"
                              strokeLinecap="round"
                            />
                          )}
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Render Station Nodes & Interchange Double-Ring Pills */}
              {Object.entries(SCHEMATIC_ROUTES).map(([lineId, pts]) => {
                const isDimmed = filterLine !== 'ALL' && filterLine !== lineId;
                const color = LINE_COLORS[lineId];

                return (
                  <g
                    key={`nodes-${lineId}`}
                    opacity={isDimmed ? 0.22 : 1}
                    style={{ transition: 'opacity 0.2s ease' }}
                  >
                    {pts.map((pt) => {
                      const isInterchange = INTERCHANGE_STATIONS.has(pt.name);
                      // Avoid drawing duplicate interchange pills on multiple lines when ALL is active
                      if (
                        isInterchange &&
                        filterLine === 'ALL' &&
                        ((pt.name === 'Central' && lineId !== 'T4') ||
                          (pt.name === 'Martin Place' && lineId !== 'T4') ||
                          (pt.name === 'Sydenham' && lineId !== 'T4') ||
                          (pt.name === 'Wolli Creek' && lineId !== 'T4') ||
                          (pt.name === 'Dulwich Hill' && lineId !== 'M1'))
                      ) {
                        return null;
                      }

                      const isSelected =
                        selectedStation?.stop?.stationName === pt.name;
                      const labelOffset =
                        pt.labelPos === 'top'
                          ? { dx: 0, dy: -14, anchor: 'middle' }
                          : pt.labelPos === 'bottom'
                          ? { dx: 0, dy: 20, anchor: 'middle' }
                          : pt.labelPos === 'left'
                          ? { dx: -14, dy: 4, anchor: 'end' }
                          : { dx: 14, dy: 4, anchor: 'start' };

                      return (
                        <g
                          key={`${lineId}-node-${pt.name}`}
                          data-station-node="true"
                          className="map-station-node"
                          onClick={() => handleStationClick(lineId, pt.name)}
                        >
                          {isInterchange ? (
                            <>
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isSelected ? 11.5 : 9.5}
                                fill={isLight ? '#ffffff' : '#0f172a'}
                                stroke={isLight ? '#0f172a' : '#f8fafc'}
                                strokeWidth={3}
                              />
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={4.2}
                                fill={isSelected ? '#f97316' : color}
                              />
                            </>
                          ) : (
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isSelected ? 7.5 : 5.5}
                              fill={isLight ? '#ffffff' : '#0f172a'}
                              stroke={isSelected ? '#f97316' : color}
                              strokeWidth={isSelected ? 3.5 : 2.8}
                            />
                          )}

                          <text
                            x={pt.x + labelOffset.dx}
                            y={pt.y + labelOffset.dy}
                            textAnchor={labelOffset.anchor}
                            fontSize={isInterchange ? 11.5 : 9.8}
                            fontWeight={isInterchange || isSelected ? 800 : 600}
                            fill={
                              isSelected
                                ? '#f97316'
                                : isLight
                                ? '#0f172a'
                                : '#e2e8f0'
                            }
                            fontFamily="Inter, sans-serif"
                          >
                            {pt.name === 'Central Grand Concourse'
                              ? 'Central (L1)'
                              : pt.name}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Live Train Position Beacon (when opened mid-shift from Cab HUD) */}
              {liveMarker && (
                <g className="live-train-beacon">
                  <circle
                    cx={liveMarker.x}
                    cy={liveMarker.y}
                    r={16}
                    fill="rgba(249, 115, 22, 0.28)"
                  />
                  <circle
                    cx={liveMarker.x}
                    cy={liveMarker.y}
                    r={7}
                    fill="#f97316"
                    stroke="#ffffff"
                    strokeWidth={2.5}
                  />
                </g>
              )}
            </svg>

            {/* Map Legend Corner Strip */}
            <div className="map-legend-strip">
              <span>
                <i className="legend-line solid" /> Surface / Viaduct
              </span>
              <span>
                <i className="legend-line dashed" /> Underground Tunnel
              </span>
              <span>
                <i className="legend-interchange" /> Major Interchange
              </span>
              {liveMarker && (
                <span>
                  <i className="legend-live" /> Live Train ({activeLineId})
                </span>
              )}
            </div>
          </div>

          {/* Right Station Inspector Card */}
          <aside className="map-inspector-card" id="map-station-inspector">
            {selectedStation ? (
              <>
                <div className="inspector-header">
                  <div className="inspector-kicker">
                    <MapPin size={13} />
                    <span>STATION INSPECTOR</span>
                  </div>
                  <h3 className="inspector-station-name" id="inspector-station-name">
                    {selectedStation.stop.stationName}
                  </h3>

                  <div className="inspector-line-badges">
                    {inspectedConnecting.map((lid) => (
                      <button
                        key={lid}
                        type="button"
                        className={`inspector-line-chip ${
                          selectedStation.lineId === lid ? 'active' : ''
                        }`}
                        style={{ backgroundColor: LINE_COLORS[lid] }}
                        onClick={() => {
                          const s = findStopData(lid, selectedStation.stop.stationName);
                          if (s) setSelectedStation({ lineId: lid, stop: s });
                        }}
                      >
                        {lid}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="inspector-metrics">
                  <div className="inspector-metric-box">
                    <span>CORRIDOR TYPE</span>
                    <strong style={{ color: inspectedEnv?.color }}>
                      {selectedStation.stop.corridorType === 'street_running'
                        ? 'Street Stop (Tramway)'
                        : inspectedEnv?.label}
                    </strong>
                  </div>
                  <div className="inspector-metric-box">
                    <span>PLATFORM DOOR SIDE</span>
                    <strong>
                      {selectedStation.stop.platformSide === 'left'
                        ? '← LEFT SIDE'
                        : 'RIGHT SIDE →'}
                    </strong>
                  </div>
                  <div className="inspector-metric-box">
                    <span>LINE SPEED LIMIT</span>
                    <strong className="occ-mono">
                      {selectedStation.stop.maxSpeedKmh} km/h
                    </strong>
                  </div>
                  <div className="inspector-metric-box">
                    <span>DISTANCE FROM ORIGIN</span>
                    <strong className="occ-mono">
                      {selectedStation.stop.cumulativeKm.toFixed(2)} km
                    </strong>
                  </div>
                </div>

                <p className="inspector-notes">{selectedStation.stop.notes}</p>

                {inspectedLineObj && (
                  <div className="inspector-route-summary">
                    <TrainFront size={15} />
                    <div>
                      <strong>
                        {inspectedLineObj.code} {inspectedLineObj.name}
                      </strong>
                      <span>
                        {inspectedLineObj.origin} → {inspectedLineObj.destination} (
                        {inspectedLineObj.stops.length} stops)
                      </span>
                    </div>
                  </div>
                )}

                <div className="inspector-cta-wrap">
                  {onSelectLine && !inCab ? (
                    <button
                      id="map-drive-line-btn"
                      type="button"
                      className="start-shift-btn"
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => {
                        onSelectLine(selectedStation.lineId);
                        onClose();
                      }}
                    >
                      <span>Drive This Line ({selectedStation.lineId})</span>
                      <ArrowRight size={16} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="start-shift-btn"
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={onClose}
                    >
                      <Navigation size={15} />
                      <span>Return to Active Shift</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="inspector-empty">
                Click any station dot on the Sydney Rail Network diagram to inspect corridor type, platform door side, and connecting lines.
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
