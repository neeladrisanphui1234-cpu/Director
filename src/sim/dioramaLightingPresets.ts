import type { ActionCameraMode, RegisteredTerrainId } from './dioramaRegistry';
import type { WorldAtmospherePreset } from './dioramaWorldAssets';

export type LightingMoodId =
  | 'midnight_port'
  | 'dawn_strike'
  | 'desert_dust'
  | 'arctic_blue'
  | 'storm_front'
  | 'inferno_amber'
  | 'orbital_void';

export interface LightingMoodPreset extends WorldAtmospherePreset {
  id: LightingMoodId;
  label: string;
  swatchHex: string;
  hemiIntensity: number;
  rimHex: number;
  rimIntensity: number;
  exposure: number;
}

export const LIGHTING_MOOD_ORDER: ReadonlyArray<LightingMoodId> = [
  'midnight_port',
  'dawn_strike',
  'desert_dust',
  'arctic_blue',
  'storm_front',
  'inferno_amber',
  'orbital_void',
];

export const LIGHTING_MOOD_PRESETS: Record<LightingMoodId, LightingMoodPreset> = {
  midnight_port: {
    id: 'midnight_port',
    label: 'Midnight Port',
    swatchHex: '#1f4863',
    skyTopHex: 0x0b1d36,
    skyMidHex: 0x1f4863,
    skyHorizonHex: 0x456b80,
    horizonGlowHex: 0xd19b63,
    fogHex: 0x1d3c52,
    fogDensity: 0.0132,
    hemiSkyHex: 0x8bc0de,
    hemiGroundHex: 0x1b3a4d,
    hemiIntensity: 1.05,
    keyHex: 0xe6f4ff,
    keyIntensity: 1.85,
    rimHex: 0xa8dbf5,
    rimIntensity: 1.32,
    exposure: 1.08,
  },
  dawn_strike: {
    id: 'dawn_strike',
    label: 'Dawn Strike',
    swatchHex: '#d98a55',
    skyTopHex: 0x182542,
    skyMidHex: 0x524563,
    skyHorizonHex: 0xc2774f,
    horizonGlowHex: 0xffc67d,
    fogHex: 0x6f5553,
    fogDensity: 0.0136,
    hemiSkyHex: 0xffc99e,
    hemiGroundHex: 0x2f2536,
    hemiIntensity: 1.12,
    keyHex: 0xffdfa8,
    keyIntensity: 2.05,
    rimHex: 0x99c8ff,
    rimIntensity: 1.25,
    exposure: 1.12,
  },
  desert_dust: {
    id: 'desert_dust',
    label: 'Desert Dust',
    swatchHex: '#c89b6e',
    skyTopHex: 0x2a3142,
    skyMidHex: 0x615246,
    skyHorizonHex: 0x9f7f5e,
    horizonGlowHex: 0xe8c08d,
    fogHex: 0x7a634b,
    fogDensity: 0.016,
    hemiSkyHex: 0xe8c69e,
    hemiGroundHex: 0x453221,
    hemiIntensity: 1.15,
    keyHex: 0xffe4bc,
    keyIntensity: 2.0,
    rimHex: 0xd4e2f2,
    rimIntensity: 1.05,
    exposure: 1.1,
  },
  arctic_blue: {
    id: 'arctic_blue',
    label: 'Arctic Blue',
    swatchHex: '#7eb6db',
    skyTopHex: 0x102742,
    skyMidHex: 0x2d587c,
    skyHorizonHex: 0x6e9ab8,
    horizonGlowHex: 0xd8eefc,
    fogHex: 0x4c7391,
    fogDensity: 0.0142,
    hemiSkyHex: 0xcbe8ff,
    hemiGroundHex: 0x2b4559,
    hemiIntensity: 1.22,
    keyHex: 0xf0f8ff,
    keyIntensity: 1.92,
    rimHex: 0x9ee6ff,
    rimIntensity: 1.38,
    exposure: 1.12,
  },
  storm_front: {
    id: 'storm_front',
    label: 'Storm Front',
    swatchHex: '#3f5260',
    skyTopHex: 0x0e141c,
    skyMidHex: 0x23303b,
    skyHorizonHex: 0x435663,
    horizonGlowHex: 0x8aa1b0,
    fogHex: 0x2c3b47,
    fogDensity: 0.0175,
    hemiSkyHex: 0x89a0b0,
    hemiGroundHex: 0x162029,
    hemiIntensity: 0.96,
    keyHex: 0xc7dce8,
    keyIntensity: 1.58,
    rimHex: 0x7fd4ff,
    rimIntensity: 1.4,
    exposure: 1.04,
  },
  inferno_amber: {
    id: 'inferno_amber',
    label: 'Inferno Amber',
    swatchHex: '#cf5b2e',
    skyTopHex: 0x1c1014,
    skyMidHex: 0x4b1d18,
    skyHorizonHex: 0x993e24,
    horizonGlowHex: 0xff9a3d,
    fogHex: 0x522218,
    fogDensity: 0.0155,
    hemiSkyHex: 0xffa66b,
    hemiGroundHex: 0x2b110d,
    hemiIntensity: 1.05,
    keyHex: 0xffcfa1,
    keyIntensity: 2.1,
    rimHex: 0xff7a45,
    rimIntensity: 1.48,
    exposure: 1.1,
  },
  orbital_void: {
    id: 'orbital_void',
    label: 'Orbital Void',
    swatchHex: '#0f2f5c',
    skyTopHex: 0x02050b,
    skyMidHex: 0x061124,
    skyHorizonHex: 0x123866,
    horizonGlowHex: 0x54b7ff,
    fogHex: 0x050c18,
    fogDensity: 0.0045,
    hemiSkyHex: 0x7bc2ff,
    hemiGroundHex: 0x0b1a2e,
    hemiIntensity: 0.92,
    keyHex: 0xf4f9ff,
    keyIntensity: 2.2,
    rimHex: 0x5cc6ff,
    rimIntensity: 1.55,
    exposure: 1.08,
  },
};

export const LIGHTING_MOOD_LIST: ReadonlyArray<LightingMoodPreset> = LIGHTING_MOOD_ORDER.map(
  (id) => LIGHTING_MOOD_PRESETS[id],
);

export function isLightingMoodId(value?: string | null): value is LightingMoodId {
  if (!value) return false;
  return Object.prototype.hasOwnProperty.call(LIGHTING_MOOD_PRESETS, value);
}

export function normalizeLightingMoodId(value?: string | null): LightingMoodId | undefined {
  if (!value) return undefined;
  const norm = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return isLightingMoodId(norm) ? norm : undefined;
}

export function resolveLightingMood(
  moodId: string | undefined,
  fallbackAtm: WorldAtmospherePreset,
): LightingMoodPreset {
  const norm = normalizeLightingMoodId(moodId);
  if (norm) return LIGHTING_MOOD_PRESETS[norm];
  return {
    id: 'midnight_port',
    label: 'Midnight Port',
    swatchHex: `#${fallbackAtm.skyMidHex.toString(16).padStart(6, '0')}`,
    ...fallbackAtm,
    hemiIntensity: 1.05,
    rimHex: 0xa8dbf5,
    rimIntensity: 1.28,
    exposure: 1.08,
  };
}

export function defaultMoodForTerrain(terrain: RegisteredTerrainId): LightingMoodId {
  switch (terrain) {
    case 'desert_dunes':
      return 'desert_dust';
    case 'snow_ridges':
      return 'arctic_blue';
    case 'orbital_earth':
      return 'orbital_void';
    case 'muddy_plains':
      return 'storm_front';
    case 'runway_tarmac':
      return 'dawn_strike';
    case 'ocean':
    default:
      return 'midnight_port';
  }
}

export function normalizeDioramaCameraMode(
  rawMode: string | undefined,
  fallback: ActionCameraMode = 'auto',
): ActionCameraMode {
  if (!rawMode) return fallback;
  const norm = rawMode.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'dome') return 'orbit';
  if (
    norm === 'auto' ||
    norm === 'orbit' ||
    norm === 'chase' ||
    norm === 'flyby' ||
    norm === 'topdown' ||
    norm === 'low_angle' ||
    norm === 'manual' ||
    norm === 'spline'
  ) {
    return norm;
  }
  return fallback;
}

export function clampDioramaSpeed(speed?: number): number {
  if (typeof speed !== 'number' || !Number.isFinite(speed)) return 1.0;
  return Math.max(0.5, Math.min(1.5, Number(speed.toFixed(2))));
}

export function clampDioramaDuration(durationSec?: number, fallback = 4.5): number {
  if (typeof durationSec !== 'number' || !Number.isFinite(durationSec)) return fallback;
  return Math.max(2.5, Math.min(8.0, Number(durationSec.toFixed(1))));
}

export function clampDioramaFov(fov?: number, fallback = 42): number {
  if (typeof fov !== 'number' || !Number.isFinite(fov)) return fallback;
  return Math.max(28, Math.min(65, Math.round(fov)));
}
