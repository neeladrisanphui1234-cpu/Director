/**
 * Reusable mood / lighting / color-grade plaster & paint presets for
 * Compute & Iron's 3D diorama engine. Designed to stay open-ended so future
 * camo skins, factions, and episodes can swap atmosphere via JSON without
 * touching any unit geometry or physics code.
 */
export type DioramaMoodId =
  | 'midnight_port'
  | 'dawn_strike'
  | 'desert_dust'
  | 'arctic_blue'
  | 'storm_front'
  | 'inferno_amber'
  | 'orbital_void';

export interface DioramaMoodPreset {
  id: DioramaMoodId;
  label: string;
  skyTopHex: number;
  skyMidHex: number;
  skyHorizonHex: number;
  horizonGlowHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyHex: number;
  keyIntensity: number;
  rimHex: number;
  rimIntensity: number;
  exposure: number;
}

export const DIORAMA_MOOD_PRESETS: Record<DioramaMoodId, DioramaMoodPreset> = {
  midnight_port: {
    id: 'midnight_port',
    label: 'Midnight Port',
    skyTopHex: 0x0c1e38,
    skyMidHex: 0x1e4666,
    skyHorizonHex: 0x456e87,
    horizonGlowHex: 0xffa84c,
    fogHex: 0x13283d,
    fogDensity: 0.0085,
    hemiSkyHex: 0x5c8fb8,
    hemiGroundHex: 0x13202d,
    hemiIntensity: 1.28,
    keyHex: 0xdbeeff,
    keyIntensity: 1.65,
    rimHex: 0x9ad8f5,
    rimIntensity: 1.38,
    exposure: 1.12,
  },
  dawn_strike: {
    id: 'dawn_strike',
    label: 'Dawn Strike',
    skyTopHex: 0x1d2c4f,
    skyMidHex: 0x5c5b78,
    skyHorizonHex: 0xe39660,
    horizonGlowHex: 0xffcf86,
    fogHex: 0x705b63,
    fogDensity: 0.007,
    hemiSkyHex: 0xffd1a3,
    hemiGroundHex: 0x262936,
    hemiIntensity: 1.18,
    keyHex: 0xffe4bc,
    keyIntensity: 2.05,
    rimHex: 0x9ec4f0,
    rimIntensity: 1.15,
    exposure: 1.08,
  },
  desert_dust: {
    id: 'desert_dust',
    label: 'Desert Dust',
    skyTopHex: 0x3b6891,
    skyMidHex: 0x8ea6b8,
    skyHorizonHex: 0xd9b88c,
    horizonGlowHex: 0xf4cfa0,
    fogHex: 0xc29e70,
    fogDensity: 0.011,
    hemiSkyHex: 0xf5dcb8,
    hemiGroundHex: 0x6e5336,
    hemiIntensity: 1.22,
    keyHex: 0xfff0d4,
    keyIntensity: 2.2,
    rimHex: 0xc7e4ff,
    rimIntensity: 0.95,
    exposure: 1.05,
  },
  arctic_blue: {
    id: 'arctic_blue',
    label: 'Arctic Blue',
    skyTopHex: 0x1a385c,
    skyMidHex: 0x5280a6,
    skyHorizonHex: 0xbdd6e8,
    horizonGlowHex: 0xe1f2ff,
    fogHex: 0x9cb9cf,
    fogDensity: 0.0085,
    hemiSkyHex: 0xd8eeff,
    hemiGroundHex: 0x4b6378,
    hemiIntensity: 1.32,
    keyHex: 0xf0f8ff,
    keyIntensity: 1.95,
    rimHex: 0x7ecfff,
    rimIntensity: 1.25,
    exposure: 1.06,
  },
  storm_front: {
    id: 'storm_front',
    label: 'Storm Front',
    skyTopHex: 0x111a24,
    skyMidHex: 0x2a3b4c,
    skyHorizonHex: 0x536675,
    horizonGlowHex: 0x8ea9ba,
    fogHex: 0x22303c,
    fogDensity: 0.0125,
    hemiSkyHex: 0x6f8596,
    hemiGroundHex: 0x182026,
    hemiIntensity: 1.2,
    keyHex: 0xcce0ed,
    keyIntensity: 1.5,
    rimHex: 0xaad9f2,
    rimIntensity: 1.45,
    exposure: 1.15,
  },
  inferno_amber: {
    id: 'inferno_amber',
    label: 'Inferno Amber',
    skyTopHex: 0x16121c,
    skyMidHex: 0x472324,
    skyHorizonHex: 0xc95a2a,
    horizonGlowHex: 0xffb347,
    fogHex: 0x3b1f1a,
    fogDensity: 0.01,
    hemiSkyHex: 0xff8a4c,
    hemiGroundHex: 0x1a1314,
    hemiIntensity: 1.15,
    keyHex: 0xffcba4,
    keyIntensity: 1.95,
    rimHex: 0xff9b54,
    rimIntensity: 1.5,
    exposure: 1.12,
  },
  orbital_void: {
    id: 'orbital_void',
    label: 'Orbital Void',
    skyTopHex: 0x050912,
    skyMidHex: 0x0a162b,
    skyHorizonHex: 0x1e5c99,
    horizonGlowHex: 0x65c7ff,
    fogHex: 0x050912,
    fogDensity: 0.001,
    hemiSkyHex: 0x4b8ec9,
    hemiGroundHex: 0x080c14,
    hemiIntensity: 0.95,
    keyHex: 0xffffff,
    keyIntensity: 2.35,
    rimHex: 0x6cd4ff,
    rimIntensity: 1.65,
    exposure: 1.1,
  },
};

export interface CamoSkinSlotSpec {
  id: string;
  label: string;
  baseHex: number;
  accentHex: number;
  darkHex: number;
  metalness: number;
  roughness: number;
  /** Optional future pattern hint: solid | splinter | digital | woodland | ghillie_matte */
  patternHint: 'solid' | 'splinter' | 'digital' | 'woodland' | 'ghillie_matte';
}

export const FUTURE_SKIN_SLOTS: CamoSkinSlotSpec[] = [
  { id: 'naval_splinter', label: 'Naval Splinter', baseHex: 0x4a5d6e, accentHex: 0x7b91a3, darkHex: 0x263440, metalness: 0.25, roughness: 0.68, patternHint: 'splinter' },
  { id: 'woodland_camo', label: 'Woodland Camo', baseHex: 0x4a5a3a, accentHex: 0x6e6043, darkHex: 0x263020, metalness: 0.08, roughness: 0.88, patternHint: 'woodland' },
  { id: 'digital_urban', label: 'Digital Urban', baseHex: 0x6c757d, accentHex: 0x9aa4ad, darkHex: 0x343a40, metalness: 0.14, roughness: 0.82, patternHint: 'digital' },
  { id: 'desert_storm', label: 'Desert Storm', baseHex: 0xc9b086, accentHex: 0x9c825d, darkHex: 0x6e5a3f, metalness: 0.08, roughness: 0.88, patternHint: 'solid' },
  { id: 'night_ops', label: 'Night Ops', baseHex: 0x1f2733, accentHex: 0x374557, darkHex: 0x0d121a, metalness: 0.22, roughness: 0.72, patternHint: 'solid' },
  { id: 'ghillie_matte', label: 'Ghillie Matte', baseHex: 0x3f4f2f, accentHex: 0x5c6941, darkHex: 0x242e1b, metalness: 0.02, roughness: 0.96, patternHint: 'ghillie_matte' },
];
