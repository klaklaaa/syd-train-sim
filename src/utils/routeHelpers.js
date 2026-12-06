import sydneyRailData from '../data/sydneyRailData.json';

export const ENVIRONMENT_META = {
  underground_tunnel: {
    label: 'Underground Tunnel',
    shortLabel: 'TUNNEL',
    color: '#64748B',
    bg: 'rgba(100, 116, 139, 0.22)',
  },
  elevated_viaduct: {
    label: 'Elevated Viaduct',
    shortLabel: 'VIADUCT',
    color: '#0EA5E9',
    bg: 'rgba(14, 165, 233, 0.2)',
  },
  surface_suburban: {
    label: 'Surface Corridor',
    shortLabel: 'SURFACE',
    color: '#22C55E',
    bg: 'rgba(34, 197, 94, 0.18)',
  },
  street_tramway: {
    label: 'Street Tramway',
    shortLabel: 'STREET',
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.2)',
  },
};

export function getRollingStock(trainId) {
  return sydneyRailData.rollingStock[trainId] || null;
}

export function getLineStops(line, extensionId = null) {
  if (!line) return [];
  const baseStops = line.stops || [];
  if (extensionId && line.optionalExtensions && line.optionalExtensions[extensionId]) {
    return [...baseStops, ...line.optionalExtensions[extensionId].stops];
  }
  return baseStops;
}

export function getLineDestination(line, extensionId = null) {
  if (!line) return '';
  if (extensionId && line.optionalExtensions && line.optionalExtensions[extensionId]) {
    return line.optionalExtensions[extensionId].destination;
  }
  return line.destination;
}

export function getLineTotalDistanceKm(line, extensionId = null) {
  const stops = getLineStops(line, extensionId);
  if (stops.length === 0) return 0;
  return Number(stops[stops.length - 1].cumulativeKm.toFixed(2));
}

export function formatDistance(meters) {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.max(0, Math.round(meters))} m`;
}

export default sydneyRailData;
