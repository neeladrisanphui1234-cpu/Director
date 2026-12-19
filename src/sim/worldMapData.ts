import { geoMercator, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';

const NATURAL_EARTH_COUNTRIES = feature(
  worldAtlas as unknown as Parameters<typeof feature>[0],
  (worldAtlas as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects.countries,
);

import { getCountryAssetPack } from './coalitionUtils';
import { resolveCountryHardware, type CountryHardwareProfile } from './countryHardware';
import { drawStaticFlagRect, withAlpha } from './factionFlags';
import { resolveFactionTheme } from './factionThemes';
import type { Faction, FactionTheme, MapSpec, MapUnitKind, OutcomeVariant, StylePreset } from './types';

export type MapRegionKey =
  | 'INDIA'
  | 'PAKISTAN'
  | 'USA'
  | 'EUROPE'
  | 'CHINA'
  | 'TAIWAN'
  | 'RUSSIA'
  | 'UKRAINE'
  | 'IRAN'
  | 'ISRAEL';

export interface MapRegionPolygon {
  key: MapRegionKey;
  label: string;
  center: [number, number]; // [lon, lat]
  color: string;
  polygons: Array<Array<[number, number]>>; // rings of [lon, lat]
}

// Simplified recognizable editorial polygons ([lon, lat]) for featured geopolitical flashpoints
export const WORLD_COUNTRY_POLYGONS: Record<MapRegionKey, MapRegionPolygon> = {
  INDIA: {
    key: 'INDIA',
    label: 'INDIA',
    center: [79.0, 22.0],
    color: '#ff9933',
    polygons: [
      [
        [72.5, 34.8], [76.2, 35.6], [79.2, 34.1], [78.6, 31.2], [81.0, 30.2],
        [84.5, 28.0], [88.6, 27.6], [92.2, 27.9], [96.8, 28.4], [95.0, 25.0],
        [92.8, 23.8], [89.1, 22.0], [86.8, 20.5], [82.6, 16.8], [80.3, 13.0],
        [77.5, 8.1], [75.8, 11.2], [73.2, 16.5], [72.6, 20.4], [69.0, 22.5],
        [68.4, 23.8], [70.9, 26.8], [73.9, 30.2], [74.4, 32.6],
      ],
    ],
  },
  PAKISTAN: {
    key: 'PAKISTAN',
    label: 'PAKISTAN',
    center: [69.3, 30.0],
    color: '#16a34a',
    polygons: [
      [
        [61.6, 25.2], [62.5, 29.5], [66.5, 31.4], [69.4, 33.8], [71.5, 36.8],
        [74.8, 36.6], [74.4, 32.7], [73.9, 30.2], [70.9, 26.8], [68.4, 24.0],
        [66.8, 24.8],
      ],
    ],
  },
  USA: {
    key: 'USA',
    label: 'USA',
    center: [-97.5, 39.0],
    color: '#3b82f6',
    polygons: [
      [
        [-124.6, 48.4], [-117.0, 49.0], [-104.0, 49.0], [-95.0, 49.0], [-84.5, 46.5],
        [-75.5, 45.0], [-67.2, 47.2], [-70.2, 41.8], [-74.0, 40.5], [-76.0, 36.8],
        [-80.8, 32.0], [-80.2, 25.2], [-82.8, 27.6], [-88.5, 30.3], [-97.1, 26.0],
        [-101.2, 29.6], [-106.4, 31.8], [-117.1, 32.5], [-120.6, 34.5], [-124.2, 40.5],
      ],
      [
        [-166.0, 60.0], [-162.0, 66.5], [-156.0, 71.2], [-141.0, 69.6], [-141.0, 60.2],
        [-152.0, 58.2], [-161.0, 55.6],
      ],
    ],
  },
  EUROPE: {
    key: 'EUROPE',
    label: 'EUROPE / NATO',
    center: [11.5, 49.5],
    color: '#2563eb',
    polygons: [
      [
        [-9.2, 38.6], [-9.0, 43.2], [-1.8, 43.4], [-4.6, 48.2], [2.4, 51.0],
        [8.5, 54.8], [14.2, 54.0], [22.8, 54.4], [24.0, 50.0], [28.6, 45.2],
        [26.2, 41.2], [22.5, 37.8], [18.5, 40.2], [15.5, 38.0], [12.4, 41.8],
        [9.0, 44.4], [4.0, 43.3], [-5.5, 36.1],
      ],
      [
        [-5.6, 50.1], [-5.2, 58.6], [-1.8, 57.6], [1.7, 52.5], [-1.0, 50.7],
      ],
      [
        [5.0, 60.2], [10.8, 64.5], [20.5, 70.0], [29.0, 70.5], [28.2, 60.5],
        [18.2, 59.3], [12.6, 55.6], [8.5, 57.1],
      ],
    ],
  },
  CHINA: {
    key: 'CHINA',
    label: 'CHINA',
    center: [104.5, 35.5],
    color: '#ef4444',
    polygons: [
      [
        [75.2, 39.5], [82.0, 44.8], [90.5, 47.6], [103.5, 42.2], [116.5, 44.8],
        [121.0, 52.8], [134.5, 48.2], [130.8, 42.5], [124.2, 39.8], [119.5, 39.2],
        [122.4, 37.0], [121.8, 31.2], [120.5, 27.0], [114.2, 22.3], [108.0, 21.5],
        [102.2, 22.5], [97.5, 24.5], [96.8, 28.4], [88.6, 27.6], [81.0, 30.2],
        [78.5, 34.4],
      ],
    ],
  },
  TAIWAN: {
    key: 'TAIWAN',
    label: 'TAIWAN',
    center: [120.9, 23.7],
    color: '#38bdf8',
    polygons: [
      [
        [120.2, 22.1], [120.0, 23.5], [120.8, 24.8], [121.9, 25.2], [121.6, 23.4], [120.9, 22.0],
      ],
    ],
  },
  RUSSIA: {
    key: 'RUSSIA',
    label: 'RUSSIA',
    center: [62.0, 58.0],
    color: '#dc2626',
    polygons: [
      [
        [28.5, 59.8], [32.0, 69.2], [44.0, 68.2], [64.0, 72.5], [92.0, 76.2],
        [135.0, 71.5], [174.0, 66.2], [162.0, 58.5], [142.0, 53.5], [134.5, 48.2],
        [120.8, 52.8], [105.0, 50.2], [87.5, 49.5], [75.0, 54.5], [56.0, 51.2],
        [44.5, 45.8], [39.0, 44.2], [38.2, 47.4], [32.4, 52.2], [28.0, 56.4],
      ],
    ],
  },
  UKRAINE: {
    key: 'UKRAINE',
    label: 'UKRAINE',
    center: [31.2, 48.8],
    color: '#facc15',
    polygons: [
      [
        [22.4, 48.4], [24.2, 51.5], [32.4, 52.2], [38.4, 49.8], [38.2, 47.2],
        [35.2, 45.2], [33.0, 44.5], [30.2, 46.2], [28.2, 45.4], [26.4, 48.1],
      ],
    ],
  },
  IRAN: {
    key: 'IRAN',
    label: 'IRAN',
    center: [53.8, 32.4],
    color: '#dc2626',
    polygons: [
      [
        [44.2, 39.4], [48.6, 38.4], [54.0, 37.2], [61.2, 36.2], [61.6, 25.2],
        [56.8, 26.8], [52.2, 27.6], [48.5, 30.0], [45.4, 34.4],
      ],
    ],
  },
  ISRAEL: {
    key: 'ISRAEL',
    label: 'ISRAEL',
    center: [35.0, 31.4],
    color: '#38bdf8',
    polygons: [
      [
        [34.2, 31.2], [34.8, 32.8], [35.7, 33.3], [35.5, 31.4], [34.9, 29.5],
      ],
    ],
  },
};

// Broad ambient continental silhouettes so the curved tactical globe feels geographically anchored
const AMBIENT_CONTINENTS: Array<Array<[number, number]>> = [
  // Africa + Arabia backdrop
  [
    [-17.0, 14.8], [-6.0, 35.8], [10.5, 37.0], [32.4, 31.4], [35.0, 31.0],
    [40.0, 29.5], [59.5, 22.5], [52.0, 15.0], [43.5, 12.6], [51.2, 11.8],
    [40.5, -10.5], [33.0, -26.0], [20.0, -34.8], [14.5, -22.5], [9.2, 4.0], [-7.5, 4.5],
  ],
  // South America
  [
    [-77.5, 9.5], [-61.5, 10.6], [-50.0, 1.5], [-35.0, -6.5], [-40.5, -22.0],
    [-53.0, -33.5], [-67.5, -54.8], [-74.5, -45.5], [-71.5, -18.0], [-81.2, -4.6],
  ],
  // Australia
  [
    [114.2, -21.8], [129.0, -14.8], [142.5, -10.8], [153.5, -28.0], [149.8, -37.5],
    [138.0, -35.5], [115.2, -34.0],
  ],
  // Southeast Asia / Indochina + Japan arc
  [
    [97.5, 24.5], [102.2, 22.5], [108.0, 21.5], [109.2, 12.0], [103.8, 1.4],
    [100.2, 7.5], [98.5, 16.0],
  ],
  [
    [130.5, 31.5], [136.5, 35.0], [141.5, 41.2], [145.0, 44.5], [140.2, 43.2], [133.0, 34.5],
  ],
];

const REGION_ALIAS_TO_KEY: Record<string, MapRegionKey> = {
  INDIA: 'INDIA',
  IN: 'INDIA',
  IND: 'INDIA',
  LADAKH: 'INDIA',
  DELHI: 'INDIA',
  NEW_DELHI: 'INDIA',
  PAKISTAN: 'PAKISTAN',
  PK: 'PAKISTAN',
  PAK: 'PAKISTAN',
  ISLAMABAD: 'PAKISTAN',
  USA: 'USA',
  US: 'USA',
  UNITED_STATES: 'USA',
  AMERICA: 'USA',
  WASHINGTON: 'USA',
  EUROPE: 'EUROPE',
  EU: 'EUROPE',
  NATO: 'EUROPE',
  BRUSSELS: 'EUROPE',
  UK: 'EUROPE',
  FRANCE: 'EUROPE',
  GERMANY: 'EUROPE',
  POLAND: 'EUROPE',
  CHINA: 'CHINA',
  CN: 'CHINA',
  CHN: 'CHINA',
  PRC: 'CHINA',
  BEIJING: 'CHINA',
  TAIWAN: 'TAIWAN',
  TW: 'TAIWAN',
  TWN: 'TAIWAN',
  TAIPEI: 'TAIWAN',
  RUSSIA: 'RUSSIA',
  RU: 'RUSSIA',
  RUS: 'RUSSIA',
  MOSCOW: 'RUSSIA',
  UKRAINE: 'UKRAINE',
  UA: 'UKRAINE',
  UKR: 'UKRAINE',
  KYIV: 'UKRAINE',
  IRAN: 'IRAN',
  IR: 'IRAN',
  IRN: 'IRAN',
  TEHRAN: 'IRAN',
  HORMUZ: 'IRAN',
  ISRAEL: 'ISRAEL',
  IL: 'ISRAEL',
  ISR: 'ISRAEL',
};

export function resolveMapRegionKey(input?: string): MapRegionKey {
  if (!input) return 'INDIA';
  const norm = input.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (REGION_ALIAS_TO_KEY[norm]) return REGION_ALIAS_TO_KEY[norm];
  for (const [k, v] of Object.entries(REGION_ALIAS_TO_KEY)) {
    if (norm.includes(k)) return v;
  }
  return 'EUROPE';
}

const DEG2RAD = Math.PI / 180;

function slerpLonLat(
  from: [number, number],
  to: [number, number],
  frac: number,
): [number, number] {
  const lon1 = from[0] * DEG2RAD;
  const lat1 = from[1] * DEG2RAD;
  const lon2 = to[0] * DEG2RAD;
  const lat2 = to[1] * DEG2RAD;

  const x1 = Math.cos(lat1) * Math.cos(lon1);
  const y1 = Math.cos(lat1) * Math.sin(lon1);
  const z1 = Math.sin(lat1);

  const x2 = Math.cos(lat2) * Math.cos(lon2);
  const y2 = Math.cos(lat2) * Math.sin(lon2);
  const z2 = Math.sin(lat2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);
  if (omega < 0.0001) return [from[0], from[1]];

  const sinO = Math.sin(omega);
  const w1 = Math.sin((1 - frac) * omega) / sinO;
  const w2 = Math.sin(frac * omega) / sinO;

  const x = w1 * x1 + w2 * x2;
  const y = w1 * y1 + w2 * y2;
  const z = w1 * z1 + w2 * z2;

  const lat = Math.atan2(z, Math.hypot(x, y)) / DEG2RAD;
  const lon = Math.atan2(y, x) / DEG2RAD;
  return [lon, lat];
}

function greatCircleDistanceDeg(a: [number, number], b: [number, number]): number {
  const lon1 = a[0] * DEG2RAD;
  const lat1 = a[1] * DEG2RAD;
  const lon2 = b[0] * DEG2RAD;
  const lat2 = b[1] * DEG2RAD;
  const dot = Math.max(
    -1,
    Math.min(1, Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(lon2 - lon1)),
  );
  return Math.acos(dot) / DEG2RAD;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
  cosC: number;
}

function projectGlobePoint(
  lonDeg: number,
  latDeg: number,
  centerLonDeg: number,
  centerLatDeg: number,
  globeRadiusPx: number,
  cx: number,
  cy: number,
): ProjectedPoint {
  const lam = lonDeg * DEG2RAD;
  const phi = latDeg * DEG2RAD;
  const lam0 = centerLonDeg * DEG2RAD;
  const phi0 = centerLatDeg * DEG2RAD;

  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosPhi0 = Math.cos(phi0);
  const sinPhi0 = Math.sin(phi0);
  const dLam = lam - lam0;
  const cosDLam = Math.cos(dLam);
  const sinDLam = Math.sin(dLam);

  const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam;
  const x = cx + globeRadiusPx * cosPhi * sinDLam;
  const y = cy - globeRadiusPx * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);
  return { x, y, visible: cosC > -0.15, cosC };
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Smooth History-Lore style cubic-bezier camera easing (p1x, p1y, p2x, p2y). */
function cubicBezierEase(t: number, x1 = 0.42, y1 = 0.0, x2 = 0.2, y2 = 1.0): number {
  const u = Math.max(0, Math.min(1, t));
  let s = u;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - s;
    const x = 3 * inv * inv * s * x1 + 3 * inv * s * s * x2 + s * s * s;
    const dx = 3 * inv * inv * x1 + 6 * inv * s * (x2 - x1) + 3 * s * s * (1 - x2);
    if (Math.abs(dx) < 1e-5) break;
    s = Math.max(0, Math.min(1, s - (x - u) / dx));
  }
  const inv = 1 - s;
  return 3 * inv * inv * s * y1 + 3 * inv * s * s * y2 + s * s * s;
}

function resolveWaypointLonLat(wp: string | [number, number]): [number, number] {
  if (Array.isArray(wp) && wp.length >= 2) {
    return [Number(wp[0]) || 0, Number(wp[1]) || 0];
  }
  const key = resolveMapRegionKey(String(wp));
  return WORLD_COUNTRY_POLYGONS[key].center;
}

function buildRoutePath(fromReg: MapRegionPolygon, toReg: MapRegionPolygon, mapSpec: MapSpec): Array<[number, number]> {
  const midPts = (mapSpec.waypoints ?? []).map(resolveWaypointLonLat);
  return [fromReg.center, ...midPts, toReg.center];
}

function sampleSlerpPath(points: Array<[number, number]>, frac: number): [number, number] {
  if (points.length === 0) return [0, 0];
  if (points.length === 1) return points[0];
  const u = Math.max(0, Math.min(1, frac));
  const segCount = points.length - 1;
  const scaled = u * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localFrac = scaled - idx;
  // Smooth blend near segment corners for silky multi-waypoint pan
  const pPrev = points[Math.max(0, idx - 1)];
  const p0 = points[idx];
  const p1 = points[idx + 1];
  const pNext = points[Math.min(segCount, idx + 2)];
  const basePt = slerpLonLat(p0, p1, localFrac);
  if (segCount > 1) {
    const t2 = localFrac * localFrac;
    const t3 = t2 * localFrac;
    const crLon =
      0.5 *
      ((2 * p0[0]) +
        (-pPrev[0] + p1[0]) * localFrac +
        (2 * pPrev[0] - 5 * p0[0] + 4 * p1[0] - pNext[0]) * t2 +
        (-pPrev[0] + 3 * p0[0] - 3 * p1[0] + pNext[0]) * t3);
    const crLat =
      0.5 *
      ((2 * p0[1]) +
        (-pPrev[1] + p1[1]) * localFrac +
        (2 * pPrev[1] - 5 * p0[1] + 4 * p1[1] - pNext[1]) * t2 +
        (-pPrev[1] + 3 * p0[1] - 3 * p1[1] + pNext[1]) * t3);
    return [basePt[0] * 0.25 + crLon * 0.75, basePt[1] * 0.25 + crLat * 0.75];
  }
  return basePt;
}

function tracePolyOnGlobe(
  ctx: CanvasRenderingContext2D,
  ring: Array<[number, number]>,
  centerLon: number,
  centerLat: number,
  R: number,
  cx: number,
  cy: number,
  offsetX = 0,
  offsetY = 0,
): boolean {
  let started = false;
  let visibleCount = 0;
  ctx.beginPath();
  for (let i = 0; i < ring.length; i++) {
    const pt = projectGlobePoint(ring[i][0], ring[i][1], centerLon, centerLat, R, cx, cy);
    if (pt.visible) visibleCount++;
    const px = pt.x + offsetX;
    const py = pt.y + offsetY;
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  return visibleCount >= 2;
}

function resolveRegionTheme(key: MapRegionKey, fallbackThemes: Record<Faction, FactionTheme>, side: Faction): FactionTheme {
  const byKey: Record<MapRegionKey, string> = {
    INDIA: 'INDIA',
    PAKISTAN: 'PAKISTAN',
    USA: 'USA',
    EUROPE: 'NATO',
    CHINA: 'CHINA',
    TAIWAN: 'TAIWAN',
    RUSSIA: 'RUSSIA',
    UKRAINE: 'UKRAINE',
    IRAN: 'IRAN',
    ISRAEL: 'ISRAEL',
  };
  return resolveFactionTheme(byKey[key]) ?? fallbackThemes[side];
}

function drawUnitOnGlobe(
  ctx: CanvasRenderingContext2D,
  unit: MapUnitKind,
  x: number,
  y: number,
  ang: number,
  hw: CountryHardwareProfile,
  primary: string,
  t: number,
): void {
  ctx.save();
  ctx.translate(x, y);

  if (unit === 'radar_sweep') {
    for (let r = 0; r < 3; r++) {
      const pulse = ((t * 1.15 + r * 0.33) % 1);
      ctx.strokeStyle = withAlpha(primary, (1 - pulse) * 0.78);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + pulse * 115, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(t * 2.2);
    const sweepGrad = ctx.createLinearGradient(0, 0, 115, 0);
    sweepGrad.addColorStop(0, withAlpha(primary, 0.55));
    sweepGrad.addColorStop(1, withAlpha(primary, 0));
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 118, -0.35, 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  // Contact shadow on globe curvature
  ctx.fillStyle = 'rgba(2, 6, 14, 0.58)';
  ctx.beginPath();
  ctx.ellipse(8, 16, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(ang);
  if (unit === 'carrier') {
    // Carrier / Naval group icon scaled from country hardware
    const isSki = hw.ship === 'vikrant_ski_carrier';
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-32, -8);
    ctx.lineTo(24, -10);
    ctx.lineTo(isSki ? 38 : 34, 0);
    ctx.lineTo(24, 10);
    ctx.lineTo(-32, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = primary;
    ctx.fillRect(-16, -2, 34, 4);
    ctx.restore();
    return;
  }

  if (unit === 'missile') {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(-42 - Math.sin(t * 36) * 8, 0);
    ctx.lineTo(-14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, -5);
    ctx.lineTo(18, -5);
    ctx.lineTo(30, 0);
    ctx.lineTo(18, 5);
    ctx.lineTo(-16, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = primary;
    ctx.fillRect(-6, -3, 14, 6);
    ctx.restore();
    return;
  }

  // troop_jet: authentic silhouette hint (delta-canard vs stealth-chine vs twin-flanker vs light)
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  if (hw.fighter === 'delta_canard' || hw.fighter === 'canard_stealth') {
    ctx.moveTo(32, 0);
    ctx.lineTo(14, -6);
    ctx.lineTo(6, -15);
    ctx.lineTo(2, -6);
    ctx.lineTo(-22, -26);
    ctx.lineTo(-28, -26);
    ctx.lineTo(-22, -4);
    ctx.lineTo(-22, 4);
    ctx.lineTo(-28, 26);
    ctx.lineTo(-22, 26);
    ctx.lineTo(2, 6);
    ctx.lineTo(6, 15);
    ctx.lineTo(14, 6);
  } else if (hw.fighter === 'stealth_chine') {
    ctx.moveTo(32, 0);
    ctx.lineTo(8, -7);
    ctx.lineTo(-10, -25);
    ctx.lineTo(-22, -24);
    ctx.lineTo(-28, -14);
    ctx.lineTo(-20, 0);
    ctx.lineTo(-28, 14);
    ctx.lineTo(-22, 24);
    ctx.lineTo(-10, 25);
    ctx.lineTo(8, 7);
  } else {
    ctx.moveTo(32, 0);
    ctx.lineTo(10, -5);
    ctx.lineTo(-14, -26);
    ctx.lineTo(-24, -26);
    ctx.lineTo(-18, -6);
    ctx.lineTo(-26, -11);
    ctx.lineTo(-26, 11);
    ctx.lineTo(-18, 6);
    ctx.lineTo(-24, 26);
    ctx.lineTo(-14, 26);
    ctx.lineTo(10, 5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(-4, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export interface GlobeTargetAnchor {
  x: number;
  y: number;
}

/** Computes the exact screen-space target pin coordinate at progress `u` for match-cut zooming. */
export function computeVoxGlobeCamera(
  width: number,
  height: number,
  mapSpec: MapSpec,
  u: number,
): {
  fromReg: MapRegionPolygon;
  toReg: MapRegionPolygon;
  routePath: Array<[number, number]>;
  centerLon: number;
  centerLat: number;
  R: number;
  cx: number;
  cy: number;
  toScreen: ProjectedPoint;
} {
  const fromKey = resolveMapRegionKey(mapSpec.from);
  const toKey = resolveMapRegionKey(mapSpec.to);
  const fromReg = WORLD_COUNTRY_POLYGONS[fromKey];
  const toReg = WORLD_COUNTRY_POLYGONS[toKey];

  const routePath = buildRoutePath(fromReg, toReg, mapSpec);
  const distDeg = greatCircleDistanceDeg(fromReg.center, toReg.center);
  const isLocalBorder = distDeg < 18 && routePath.length <= 2;
  const smoothU = cubicBezierEase(u, 0.42, 0.0, 0.18, 1.0);

  const [centerLon, centerLat] = sampleSlerpPath(routePath, 0.14 + smoothU * 0.86);

  // Use Math.min(width, height) so both 9:16 (1080x1920) and 16:9 (1920x1080) frame the globe cleanly
  const refDim = Math.min(width, height);
  const zoomMult = Math.max(0.55, Math.min(1.85, mapSpec.zoomLevel ?? 1.0));
  const baseRadius =
    (isLocalBorder ? refDim * 2.15 : Math.max(refDim * 0.72, refDim * (1.28 - Math.min(0.56, distDeg / 160)))) *
    zoomMult;
  const zoomCurve =
    1.0 +
    (isLocalBorder
      ? smoothU * 0.52
      : Math.sin(smoothU * Math.PI) * -0.14 + Math.pow(smoothU, 1.45) * 0.58);
  const R = baseRadius * zoomCurve;
  const cx = width * 0.5;
  const cy = height * (width > height ? 0.51 : 0.49);

  const toScreen = projectGlobePoint(toReg.center[0], toReg.center[1], centerLon, centerLat, R, cx, cy);
  return { fromReg, toReg, routePath, centerLon, centerLat, R, cx, cy, toScreen };
}

/**
 * Renders a curved Vox-style tactical globe map beat:
 * - Dark ocean grid & curved lat/lon graticule
 * - Extruded country shadow cutouts + flag/highlight tints + glowing tactical borders
 * - Animated dashed great-circle arc + moving hardware silhouette + overshoot pins + target reticle lock
 */
export function renderVoxGlobeMapBeat(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mapSpec: MapSpec,
  localT: number,
  duration: number,
  themes: Record<Faction, FactionTheme>,
  stylePreset: StylePreset = 'BORDERLANDS_INK',
): GlobeTargetAnchor {
  const u = Math.max(0, Math.min(1, localT / Math.max(0.5, duration)));
  const popU = easeOutBack(Math.min(1, u * 3.4));
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const isMuted = stylePreset === 'WAR_DOC_MUTED';

  const { fromReg, toReg, routePath, centerLon, centerLat, R, cx, cy, toScreen } = computeVoxGlobeCamera(
    width,
    height,
    mapSpec,
    u,
  );
  const fromTheme = resolveRegionTheme(fromReg.key, themes, 'blue');
  const toTheme = resolveRegionTheme(toReg.key, themes, 'red');
  const fromHw = resolveCountryHardware(fromTheme);

  ctx.save();

  // Plane 1 (Far, 0.5x parallax): Deep space + globe horizon atmosphere + ocean fill
  ctx.fillStyle = isNeon ? '#050114' : isFlir ? '#04070d' : '#060c17';
  ctx.fillRect(0, 0, width, height);

  // Subtle starfield outside globe curvature
  for (let i = 0; i < 48; i++) {
    const sx = ((i * 197 + 41) % width);
    const sy = ((i * 313 + 29) % height);
    ctx.fillStyle = isNeon && i % 3 === 0 ? 'rgba(0,245,255,0.45)' : 'rgba(226,232,240,0.32)';
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Globe sphere clip & curved dark ocean gradient
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  const oceanGrad = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.25, R * 0.1, cx, cy, R);
  if (isNeon) {
    oceanGrad.addColorStop(0, '#130b36');
    oceanGrad.addColorStop(0.75, '#090420');
    oceanGrad.addColorStop(1, '#04010f');
  } else if (isFlir) {
    oceanGrad.addColorStop(0, '#141e2b');
    oceanGrad.addColorStop(1, '#05080f');
  } else {
    oceanGrad.addColorStop(0, '#0f253d');
    oceanGrad.addColorStop(0.68, '#091829');
    oceanGrad.addColorStop(1, '#040b14');
  }
  ctx.fillStyle = oceanGrad;
  ctx.fill();

  // Natural Earth 110m base landmasses projected via d3-geo
  const neProj = geoOrthographic()
    .scale(R)
    .center([0, 0])
    .rotate([-centerLon, -centerLat, 0])
    .translate([cx, cy]);
  const nePath = geoPath(neProj, ctx);
  ctx.beginPath();
  nePath(NATURAL_EARTH_COUNTRIES as unknown as Parameters<typeof nePath>[0]);
  ctx.fillStyle = isNeon ? 'rgba(30, 18, 66, 0.85)' : isFlir ? 'rgba(30, 41, 59, 0.85)' : 'rgba(26, 42, 64, 0.9)';
  ctx.fill();
  ctx.strokeStyle = isNeon ? 'rgba(0, 245, 255, 0.25)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fill();

  // Glowing limb atmospheric halo along curved Earth horizon
  ctx.strokeStyle = isNeon ? 'rgba(0,245,255,0.58)' : isFlir ? 'rgba(255,176,32,0.45)' : 'rgba(56,189,248,0.48)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.clip();

  // Curved tactical lat/lon graticule grid
  ctx.strokeStyle = isNeon ? 'rgba(255, 42, 133, 0.2)' : 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1.4;
  for (let lon = -165; lon <= 180; lon += 15) {
    ctx.beginPath();
    let started = false;
    for (let lat = -75; lat <= 75; lat += 6) {
      const pt = projectGlobePoint(lon, lat, centerLon, centerLat, R, cx, cy);
      if (!pt.visible) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(pt.x, pt.y);
        started = true;
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    }
    ctx.stroke();
  }
  for (let lat = -60; lat <= 75; lat += 15) {
    ctx.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 6) {
      const pt = projectGlobePoint(lon, lat, centerLon, centerLat, R, cx, cy);
      if (!pt.visible) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(pt.x, pt.y);
        started = true;
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    }
    ctx.stroke();
  }

  // Background landmass silhouettes (dark slate cutouts)
  for (const ring of AMBIENT_CONTINENTS) {
    if (tracePolyOnGlobe(ctx, ring, centerLon, centerLat, R, cx, cy, 6, 8)) {
      ctx.fillStyle = 'rgba(2, 6, 12, 0.55)';
      ctx.fill();
    }
    if (tracePolyOnGlobe(ctx, ring, centerLon, centerLat, R, cx, cy)) {
      ctx.fillStyle = isMuted ? '#1e2631' : '#142334';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Plane 2 (Mid, 1.0x): All named regions in dark muted cutout first, then featured `from` & `to` lifted cutouts
  const regions = Object.values(WORLD_COUNTRY_POLYGONS);
  for (const reg of regions) {
    const isActive = reg.key === fromReg.key || reg.key === toReg.key;
    if (isActive) continue;
    for (const poly of reg.polygons) {
      if (tracePolyOnGlobe(ctx, poly, centerLon, centerLat, R, cx, cy, 5, 7)) {
        ctx.fillStyle = 'rgba(2, 6, 12, 0.55)';
        ctx.fill();
      }
      if (tracePolyOnGlobe(ctx, poly, centerLon, centerLat, R, cx, cy)) {
        ctx.fillStyle = isMuted ? '#242d3a' : '#182b3f';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
  }

  // Featured `from` & `to` Vox cutout blocks (shadow extrusion + tint fill + glowing border)
  const featured: Array<{ reg: MapRegionPolygon; theme: FactionTheme; isDest: boolean }> = [
    { reg: fromReg, theme: fromTheme, isDest: false },
    ...(toReg.key !== fromReg.key ? [{ reg: toReg, theme: toTheme, isDest: true }] : []),
  ];
  for (const { reg, theme, isDest } of featured) {
    const liftY = -4 * Math.min(1.1, popU);
    const accent = isNeon ? (isDest ? '#ff2a85' : '#00f5ff') : isFlir ? '#ffb020' : theme.primary;
    const borderCol = isNeon ? accent : isDest ? '#fca5a5' : '#7dd3fc';
    for (const poly of reg.polygons) {
      // Deep drop shadow cutout beneath lifted country tile
      if (tracePolyOnGlobe(ctx, poly, centerLon, centerLat, R, cx, cy, 12, 18)) {
        ctx.fillStyle = 'rgba(3, 6, 12, 0.85)';
        ctx.fill();
      }
      if (tracePolyOnGlobe(ctx, poly, centerLon, centerLat, R, cx, cy, 0, liftY)) {
        ctx.fillStyle = withAlpha(accent, isDest ? 0.38 : 0.44);
        ctx.fill();

        // Vox editorial subtle diagonal hatch inside highlighted country
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = withAlpha(theme.highlight, 0.2);
        ctx.lineWidth = 3;
        for (let hx = -width; hx < width * 2; hx += 18) {
          ctx.beginPath();
          ctx.moveTo(hx, 0);
          ctx.lineTo(hx + height * 0.4, height);
          ctx.stroke();
        }
        ctx.restore();

        // Outer neon/glowing stroke + crisp ink border
        ctx.shadowColor = accent;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = 3.6;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
  }

  // Plane 3 (Fore, 1.2x): History-Lore multi-waypoint spline arc, glowing pincer arrows & contested frontline
  const arcSteps = 56;
  const routePts: ProjectedPoint[] = [];
  const arcSpan = Math.max(0.05, Math.min(1, cubicBezierEase(u * 1.15, 0.25, 0.1, 0.25, 1.0)));
  for (let i = 0; i <= arcSteps; i++) {
    const f = (i / arcSteps) * arcSpan;
    const [lon, lat] = sampleSlerpPath(routePath, f);
    const pt = projectGlobePoint(lon, lat, centerLon, centerLat, R, cx, cy);
    // Elevate arc subtly upward in mid-flight to mimic high-altitude trajectory curve
    const arcLift = Math.sin((i / arcSteps) * arcSpan * Math.PI) * Math.min(105, R * 0.12);
    routePts.push({ x: pt.x, y: pt.y - arcLift, visible: pt.visible, cosC: pt.cosC });
  }

  // Ground shadow arc on globe surface
  ctx.strokeStyle = 'rgba(2, 6, 12, 0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i <= arcSteps; i++) {
    const f = (i / arcSteps) * arcSpan;
    const [lon, lat] = sampleSlerpPath(routePath, f);
    const pt = projectGlobePoint(lon, lat, centerLon, centerLat, R, cx, cy);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.stroke();

  // Animated curved dashed trajectory line
  const arcColor = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : '#facc15';
  ctx.save();
  ctx.strokeStyle = arcColor;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.setLineDash([18, 12]);
  ctx.lineDashOffset = -localT * 65;
  ctx.shadowColor = arcColor;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  routePts.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();
  ctx.restore();

  // History-Lore glowing animated twin flanking pincer arrows along offensive corridor
  const showPincers = mapSpec.pincers !== false && (mapSpec.pincers === true || mapSpec.unit !== 'radar_sweep');
  if (showPincers && routePts.length >= 4) {
    const pHead = routePts[0];
    const pTail = routePts[routePts.length - 1];
    const dx = pTail.x - pHead.x;
    const dy = pTail.y - pHead.y;
    const chordLen = Math.hypot(dx, dy);
    if (chordLen > 40) {
      const nx = -dy / chordLen;
      const ny = dx / chordLen;
      const bowOff = Math.min(95, chordLen * 0.24);
      const pincerColor = isNeon ? '#ff2a85' : isFlir ? '#fde047' : '#ef4444';
      const pincerP = Math.max(0.08, Math.min(1, cubicBezierEase(u * 1.12, 0.35, 0.0, 0.2, 1.0)));

      for (const sideDir of [-1, 1]) {
        const ctrlX = (pHead.x + pTail.x) * 0.5 + nx * bowOff * sideDir;
        const ctrlY = (pHead.y + pTail.y) * 0.5 + ny * bowOff * sideDir;
        const endT = pincerP;
        const inv = 1 - endT;
        const tipX = inv * inv * pHead.x + 2 * inv * endT * ctrlX + endT * endT * pTail.x;
        const tipY = inv * inv * pHead.y + 2 * inv * endT * ctrlY + endT * endT * pTail.y;
        const tanX = 2 * inv * (ctrlX - pHead.x) + 2 * endT * (pTail.x - ctrlX);
        const tanY = 2 * inv * (ctrlY - pHead.y) + 2 * endT * (pTail.y - ctrlY);
        const ang = Math.atan2(tanY, tanX);

        ctx.save();
        ctx.strokeStyle = withAlpha(pincerColor, 0.85);
        ctx.shadowColor = pincerColor;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const segN = 20;
        for (let k = 0; k <= segN; k++) {
          const tt = (k / segN) * endT;
          const iv = 1 - tt;
          const qx = iv * iv * pHead.x + 2 * iv * tt * ctrlX + tt * tt * pTail.x;
          const qy = iv * iv * pHead.y + 2 * iv * tt * ctrlY + tt * tt * pTail.y;
          if (k === 0) ctx.moveTo(qx, qy);
          else ctx.lineTo(qx, qy);
        }
        ctx.stroke();

        // Crisp glowing pincer arrowhead
        ctx.translate(tipX, tipY);
        ctx.rotate(ang);
        ctx.fillStyle = pincerColor;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-10, -8);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-10, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Animated glowing contested frontline zone arc (explicit points or midpoint battle line)
  if (mapSpec.frontline !== false) {
    const flPts: ProjectedPoint[] = [];
    if (Array.isArray(mapSpec.frontline) && mapSpec.frontline.length >= 2) {
      const coords = mapSpec.frontline.map(resolveWaypointLonLat);
      for (let i = 0; i <= 24; i++) {
        const [lon, lat] = sampleSlerpPath(coords, i / 24);
        flPts.push(projectGlobePoint(lon, lat, centerLon, centerLat, R, cx, cy));
      }
    } else {
      const [midLon, midLat] = slerpLonLat(fromReg.center, toReg.center, 0.52);
      const dLon = toReg.center[0] - fromReg.center[0];
      const dLat = toReg.center[1] - fromReg.center[1];
      const len = Math.max(0.01, Math.hypot(dLon, dLat));
      const pLon = (-dLat / len) * 6.5;
      const pLat = (dLon / len) * 6.5;
      for (let i = -10; i <= 10; i++) {
        const f = i / 10;
        flPts.push(projectGlobePoint(midLon + pLon * f, midLat + pLat * f, centerLon, centerLat, R, cx, cy));
      }
    }
    if (flPts.length >= 2) {
      const flPulse = 0.55 + 0.45 * Math.sin(localT * 6.5);
      ctx.save();
      ctx.strokeStyle = withAlpha('#fb7185', 0.65 + flPulse * 0.25);
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = localT * 32;
      ctx.beginPath();
      flPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }
  }

  // Origin & Destination Overshoot Pop-in Pins + Country Flags
  const fromPt = projectGlobePoint(fromReg.center[0], fromReg.center[1], centerLon, centerLat, R, cx, cy);
  const pins: Array<{ pt: ProjectedPoint; reg: MapRegionPolygon; theme: FactionTheme; isTarget: boolean }> = [
    { pt: fromPt, reg: fromReg, theme: fromTheme, isTarget: false },
    { pt: toScreen, reg: toReg, theme: toTheme, isTarget: true },
  ];

  for (const pin of pins) {
    if (!pin.pt.visible) continue;
    const pinScale = Math.max(0.01, easeOutBack(Math.min(1, u * (pin.isTarget ? 2.4 : 4.0))));
    ctx.save();
    ctx.translate(pin.pt.x, pin.pt.y);
    ctx.scale(pinScale, pinScale);

    // Pin pulse ring
    if (pin.isTarget) {
      const lockR = 34 + Math.sin(localT * 8) * 5;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, lockR, 0, Math.PI * 2);
      ctx.stroke();
      // Rotating tactical lock brackets
      ctx.save();
      ctx.rotate(localT * 1.4);
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(lockR - 8, -14);
        ctx.lineTo(lockR + 10, -14);
        ctx.lineTo(lockR + 10, -4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Center dot
    ctx.fillStyle = pin.isTarget ? '#ef4444' : fromTheme.primary;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Vox-style floating country label + mini flag tag
    const tagW = 196;
    const tagH = 44;
    const tagY = pin.isTarget ? -72 : 24;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.92)';
    ctx.beginPath();
    ctx.roundRect(-tagW * 0.5, tagY, tagW, tagH, 8);
    ctx.fill();
    ctx.strokeStyle = pin.isTarget ? '#ef4444' : pin.theme.highlight;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    drawStaticFlagRect(ctx, pin.theme, -tagW * 0.5 + 10, tagY + 10, 36, 24, pin.isTarget ? 'red' : 'blue');
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.reg.label.slice(0, 12), -tagW * 0.5 + 54, tagY + tagH * 0.5);
    ctx.restore();
  }

  // Moving unit silhouette along the great-circle route
  const head = routePts[routePts.length - 1];
  const prev = routePts[Math.max(0, routePts.length - 3)];
  const moveAng = Math.atan2(head.y - prev.y, head.x - prev.x);
  const unitKind: MapUnitKind = mapSpec.unit ?? 'troop_jet';
  drawUnitOnGlobe(
    ctx,
    unitKind,
    unitKind === 'radar_sweep' ? toScreen.x : head.x,
    unitKind === 'radar_sweep' ? toScreen.y : head.y,
    moveAng,
    fromHw,
    fromTheme.primary,
    localT,
  );

  ctx.restore(); // end globe clip

  // Optional clean route label chip in lower safe area (respects both 9:16 Shorts and 16:9 framing)
  if (mapSpec.label) {
    const labelScale = Math.max(0.01, easeOutBack(Math.min(1, u * 3.0)));
    ctx.save();
    ctx.translate(width * 0.5, height * (width > height ? 0.85 : 0.77));
    ctx.scale(labelScale, labelScale);
    const txt = mapSpec.label.toUpperCase();
    ctx.font = '800 26px "JetBrains Mono", monospace';
    const tw = Math.min(width - 120, Math.max(320, ctx.measureText(txt).width + 64));
    ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
    ctx.beginPath();
    ctx.roundRect(-tw * 0.5, -28, tw, 56, 12);
    ctx.fill();
    ctx.strokeStyle = isNeon ? '#00f5ff' : '#facc15';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, 0, 1, tw - 32);
    ctx.restore();
  }

  ctx.restore();
  return { x: toScreen.x, y: toScreen.y };
}

function haversineDistanceKm(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * DEG2RAD;
  const dLon = (lon2 - lon1) * DEG2RAD;
  const a =
    Math.sin(dLat * 0.5) * Math.sin(dLat * 0.5) +
    Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * Math.sin(dLon * 0.5) * Math.sin(dLon * 0.5);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a))));
}

function resolveCountryCityEndpoint(
  theme: FactionTheme,
  isoHint?: string,
  narration?: string,
  fallbackReg?: MapRegionPolygon,
): { iso: string; city: string; lat: number; lon: number } {
  const candidateCodes = [
    isoHint,
    theme.id,
    theme.name,
  ].filter((x): x is string => Boolean(x && x.trim()));

  for (const code of candidateCodes) {
    const pack = getCountryAssetPack(code);
    if (pack && pack.cities.length > 0) {
      let chosen = pack.cities[0];
      if (narration) {
        const lower = narration.toLowerCase();
        const mentioned = pack.cities.find((c) => lower.includes(c.city.toLowerCase().split('/')[0].trim()));
        if (mentioned) chosen = mentioned;
      }
      return {
        iso: pack.code,
        city: chosen.city.split('/')[0].trim().toUpperCase(),
        lat: chosen.lat,
        lon: chosen.lon,
      };
    }
  }

  const reg = fallbackReg ?? WORLD_COUNTRY_POLYGONS[resolveMapRegionKey(isoHint ?? theme.id ?? theme.name)];
  return {
    iso: (isoHint || theme.id || reg.key).slice(0, 2).toUpperCase(),
    city: reg.label,
    lat: reg.center[1],
    lon: reg.center[0],
  };
}

/**
 * Animated dark 2D tactical ballistic trajectory map for MAP_PIN_STRIKE
 * using real city lat/lon coordinates from WORLD_MASTER_COUNTRY_ASSETS.
 */
export function drawTacticalBallisticMap2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: {
    u: number;
    t: number;
    attackerTheme: FactionTheme;
    defenderTheme: FactionTheme;
    attackerIso?: string;
    defenderIso?: string;
    narration?: string;
    outcomeVariant?: OutcomeVariant;
    stylePreset?: StylePreset;
  },
): void {
  const {
    u,
    t,
    attackerTheme,
    defenderTheme,
    attackerIso,
    defenderIso,
    narration,
    outcomeVariant = 'auto',
    stylePreset = 'BORDERLANDS_INK',
  } = opts;

  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';

  const orig = resolveCountryCityEndpoint(
    attackerTheme,
    attackerIso,
    narration,
    WORLD_COUNTRY_POLYGONS[resolveMapRegionKey(attackerIso ?? attackerTheme.id)],
  );
  const dest = resolveCountryCityEndpoint(
    defenderTheme,
    defenderIso,
    narration,
    WORLD_COUNTRY_POLYGONS[resolveMapRegionKey(defenderIso ?? defenderTheme.id)],
  );

  const distKm = Math.max(120, haversineDistanceKm(orig.lon, orig.lat, dest.lon, dest.lat));
  const midLon = (orig.lon + dest.lon) * 0.5;
  const midLat = (orig.lat + dest.lat) * 0.5;
  const angSpan = Math.max(8, greatCircleDistanceDeg([orig.lon, orig.lat], [dest.lon, dest.lat]));

  const cx = width * 0.5;
  const cy = height * 0.49;
  const baseDim = Math.min(width, height * 0.62);
  const projScale = Math.max(240, Math.min(2200, (baseDim * 42) / angSpan));

  const proj = geoMercator()
    .center([midLon, midLat])
    .scale(projScale)
    .translate([cx, cy]);

  ctx.save();

  // Dark-military slate command-map background (#0D131A -> #26323F)
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(width, height) * 0.72);
  bg.addColorStop(0, isNeon ? '#14082c' : isFlir ? '#0b121c' : '#26323F');
  bg.addColorStop(0.55, isNeon ? '#080318' : '#16202B');
  bg.addColorStop(1, '#0D131A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Fine tactical grid overlay with continuous subtle drift
  const gridOff = (t * 14) % 54;
  ctx.strokeStyle = isNeon ? 'rgba(0, 245, 255, 0.08)' : isFlir ? 'rgba(255, 176, 32, 0.07)' : 'rgba(44, 232, 245, 0.075)';
  ctx.lineWidth = 1;
  for (let gx = -54 + gridOff; gx < width + 54; gx += 54) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 0; gy < height; gy += 54) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Natural Earth real-world coastline landmasses
  const nePath = geoPath(proj, ctx);
  ctx.save();
  ctx.translate(6, 9);
  ctx.beginPath();
  nePath(NATURAL_EARTH_COUNTRIES as unknown as Parameters<typeof nePath>[0]);
  ctx.fillStyle = 'rgba(4, 8, 14, 0.75)';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  nePath(NATURAL_EARTH_COUNTRIES as unknown as Parameters<typeof nePath>[0]);
  ctx.fillStyle = isNeon ? '#1b113d' : isFlir ? '#15202e' : '#172330';
  ctx.fill();
  ctx.strokeStyle = isNeon ? 'rgba(0, 245, 255, 0.42)' : isFlir ? 'rgba(255, 176, 32, 0.4)' : 'rgba(195, 212, 230, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Lat/lon tactical graticule lines
  ctx.strokeStyle = isNeon ? 'rgba(255, 42, 133, 0.14)' : 'rgba(148, 163, 184, 0.11)';
  ctx.lineWidth = 1.1;
  const minLon = Math.floor((midLon - 45) / 5) * 5;
  const maxLon = Math.ceil((midLon + 45) / 5) * 5;
  const minLat = Math.max(-75, Math.floor((midLat - 35) / 5) * 5);
  const maxLat = Math.min(75, Math.ceil((midLat + 35) / 5) * 5);
  for (let lon = minLon; lon <= maxLon; lon += 5) {
    const pTop = proj([lon, maxLat]);
    const pBot = proj([lon, minLat]);
    if (pTop && pBot) {
      ctx.beginPath();
      ctx.moveTo(pTop[0], pTop[1]);
      ctx.lineTo(pBot[0], pBot[1]);
      ctx.stroke();
    }
  }
  for (let lat = minLat; lat <= maxLat; lat += 5) {
    const pLeft = proj([minLon, lat]);
    const pRight = proj([maxLon, lat]);
    if (pLeft && pRight) {
      ctx.beginPath();
      ctx.moveTo(pLeft[0], pLeft[1]);
      ctx.lineTo(pRight[0], pRight[1]);
      ctx.stroke();
    }
  }

  const origXY = proj([orig.lon, orig.lat]) ?? [width * 0.28, height * 0.44];
  const destXY = proj([dest.lon, dest.lat]) ?? [width * 0.72, height * 0.56];
  const ox = origXY[0];
  const oy = origXY[1];
  const dx = destXY[0];
  const dy = destXY[1];
  const chord = Math.max(40, Math.hypot(dx - ox, dy - oy));
  const arcHeight = Math.min(260, Math.max(95, chord * 0.44));

  // Expanding concentric origin & target radar pulses + rotating radar sweep cone
  const origCol = isNeon ? '#00f5ff' : isFlir ? '#fbbf24' : '#2CE8F5';
  const destCol = isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#E23E3E';
  const amberCol = '#F5C542';

  const sweepAng = t * 1.45;
  ctx.save();
  ctx.translate(dx, dy);
  ctx.rotate(sweepAng);
  const sweepG = ctx.createRadialGradient(0, 0, 8, 0, 0, 130);
  sweepG.addColorStop(0, withAlpha(origCol, 0.3));
  sweepG.addColorStop(1, 'rgba(44, 232, 245, 0)');
  ctx.fillStyle = sweepG;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 130, -0.45, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  for (let ri = 0; ri < 3; ri++) {
    const p0 = (t * 0.65 + ri / 3) % 1;
    ctx.strokeStyle = withAlpha(origCol, 0.75 * (1 - p0));
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ox, oy, 12 + p0 * 88, 0, Math.PI * 2);
    ctx.stroke();

    const p1 = (t * 0.8 + ri / 3 + 0.15) % 1;
    ctx.strokeStyle = withAlpha(destCol, 0.82 * (1 - p1));
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(dx, dy, 14 + p1 * 110, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Faint predicted ballistic corridor dotted guide
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const f = i / 48;
    const [lon, lat] = slerpLonLat([orig.lon, orig.lat], [dest.lon, dest.lat], f);
    const pt = proj([lon, lat]) ?? [ox + (dx - ox) * f, oy + (dy - oy) * f];
    const py = pt[1] - Math.sin(f * Math.PI) * arcHeight;
    if (i === 0) ctx.moveTo(pt[0], py);
    else ctx.lineTo(pt[0], py);
  }
  ctx.stroke();
  ctx.restore();

  // Compute flight progression according to outcomeVariant
  const maxFlight =
    outcomeVariant === 'lock'
      ? 0.22
      : outcomeVariant === 'abort_pre_impact' || outcomeVariant === 'pass_by'
        ? 0.62
        : outcomeVariant === 'intercepted'
          ? 0.66
          : outcomeVariant === 'miss'
            ? 1.08
            : 0.9;
  const flightP = Math.min(maxFlight, Math.max(0.06, easeInOutCubic(Math.min(1, u * 1.12)) * maxFlight));

  // Ground-track shadow arc on Earth surface
  ctx.strokeStyle = 'rgba(2, 6, 12, 0.62)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i <= 44; i++) {
    const f = (i / 44) * flightP;
    const [lon, lat] = slerpLonLat([orig.lon, orig.lat], [dest.lon, dest.lat], f);
    const pt = proj([lon, lat]) ?? [ox + (dx - ox) * f, oy + (dy - oy) * f];
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
  }
  ctx.stroke();

  // Glowing animated dashed ballistic trajectory arc
  const arcPts: Array<[number, number]> = [];
  for (let i = 0; i <= 48; i++) {
    const f = (i / 48) * flightP;
    const [lon, lat] = slerpLonLat([orig.lon, orig.lat], [dest.lon, dest.lat], f);
    const pt = proj([lon, lat]) ?? [ox + (dx - ox) * f, oy + (dy - oy) * f];
    const lift = Math.sin(Math.min(1, f) * Math.PI) * arcHeight;
    arcPts.push([pt[0], pt[1] - lift]);
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.setLineDash([18, 11]);
  ctx.lineDashOffset = -t * 72;
  // Clean layered additive aura (replaces shadowBlur)
  ctx.strokeStyle = withAlpha(isNeon ? '#00f5ff' : isFlir ? '#ffb020' : amberCol, 0.28);
  ctx.lineWidth = 14;
  ctx.beginPath();
  arcPts.forEach(([px, py], idx) => {
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : destCol;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  arcPts.forEach(([px, py], idx) => {
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();

  const head = arcPts[arcPts.length - 1];
  const prev = arcPts[Math.max(0, arcPts.length - 3)];
  const headAng = Math.atan2(head[1] - prev[1], head[0] - prev[0]);

  // Defensive SM-3 / interceptor counter-arc if outcomeVariant === 'intercepted'
  if (outcomeVariant === 'intercepted' && u > 0.42) {
    const ip = Math.min(1, (u - 0.42) / 0.36);
    const ix = dx + (head[0] - dx) * ip;
    const iy = dy + (head[1] - dy) * ip;
    ctx.save();
    ctx.strokeStyle = withAlpha(origCol, 0.32);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(ix, iy);
    ctx.stroke();
    ctx.strokeStyle = origCol;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(ix, iy);
    ctx.stroke();
    if (ip > 0.88) {
      const bp = Math.min(1, (u - 0.7) / 0.3);
      ctx.strokeStyle = withAlpha(amberCol, 1 - bp);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(head[0], head[1], 16 + bp * 72, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Moving warhead chevron marker
  ctx.save();
  ctx.translate(head[0], head[1]);
  ctx.rotate(headAng);
  ctx.fillStyle = amberCol;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-14, -10);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Origin & Target floating country pin cards
  const pinConfigs = [
    { x: ox, y: oy, info: orig, theme: attackerTheme, isDest: false, accent: origCol },
    { x: dx, y: dy, info: dest, theme: defenderTheme, isDest: true, accent: destCol },
  ];
  for (const pin of pinConfigs) {
    ctx.save();
    ctx.translate(pin.x, pin.y);
    // Center dot
    ctx.fillStyle = pin.accent;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flag + City badge clear of arc overlap
    const cardW = 216;
    const cardH = 48;
    const offsetY = pin.isDest ? 28 : 28;
    const offsetX = pin.x > width * 0.72 ? -cardW + 24 : pin.x < width * 0.28 ? -24 : -cardW * 0.5;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
    ctx.beginPath();
    ctx.roundRect(offsetX, offsetY, cardW, cardH, 8);
    ctx.fill();
    ctx.strokeStyle = pin.accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    drawStaticFlagRect(ctx, pin.theme, offsetX + 10, offsetY + 12, 36, 24, pin.isDest ? 'blue' : 'red');
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${pin.info.iso} · ${pin.info.city}`.slice(0, 16), offsetX + 54, offsetY + cardH * 0.5 + 1);
    ctx.restore();
  }

  // Bottom tactical distance & T+ flight time readout panel (safely clear of lower vignette & top HUD)
  const totalEstSec = Math.max(180, Math.min(900, Math.round(distKm / 2.25)));
  const elapsedSec = Math.round(totalEstSec * Math.min(1, flightP));
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');
  const distStr = distKm.toLocaleString('en-US');

  const panelW = Math.min(width - 96, 860);
  const panelH = 82;
  const panelX = (width - panelW) * 0.5;
  const panelY = height > width ? 1380 : height - 150;

  ctx.fillStyle = 'rgba(13, 19, 26, 0.94)';
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 12);
  ctx.fill();
  ctx.strokeStyle = isNeon ? '#00f5ff' : 'rgba(195, 212, 230, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#2CE8F5';
  ctx.textAlign = 'left';
  ctx.fillText(`RANGE: ${distStr} KM`, panelX + 26, panelY + panelH * 0.5 + 1);

  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.fillText(`${orig.iso} → ${dest.iso}`, panelX + panelW * 0.52, panelY + panelH * 0.5 + 1);

  ctx.fillStyle = outcomeVariant === 'intercepted' ? '#2CE8F5' : '#F5C542';
  ctx.textAlign = 'right';
  ctx.fillText(`T+ ${mm}:${ss}`, panelX + panelW - 26, panelY + panelH * 0.5 + 1);

  ctx.restore();
}

