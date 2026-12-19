import type {
  CaptionPositionMode,
  Faction,
  FactionTheme,
  HistoricalEra,
  MaterialDebrisStyle,
  SceneSpec,
  StylePreset,
  OutcomeVariant,
  VisualFilterMode,
} from './types';
import {
  drawCountryRoundel,
  resolveCountryHardware,
  type CountryHardwareProfile,
} from './countryHardware';
import {
  drawCoalitionFlagCluster,
  getCoalitionLandmarkLabel,
  getCountryAssetPack,
  resolveAttackerDefender,
  type CoalitionSide,
} from './coalitionUtils';
import { drawTacticalBallisticMap2D } from './worldMapData';
import {
  drawMastFlag,
  drawMountedFlag,
  drawTurretFlag,
  drawWavingFlag,
  fillPathWithFlag,
  shadeHex,
  withAlpha,
} from './factionFlags';
import {
  STAGE_GROUND_Y,
  applyCameraRig,
  applyVisualFilterPass,
  drawCelShadedShape,
  drawContactShadow,
  drawForegroundSilhouette,
  drawGrounded,
  spawnMaterialDebris,
} from './smart2d';
import {
  CINEMATIC_PALETTE,
  drawCameraBreath,
  drawGroundedShadow,
  drawImpactBloom,
  drawLayeredHorizon,
  drawRimStroke,
} from './cinematicPolish';
import {
  getDestroyerRigImages,
  getEnvLayerImage,
  getFighterAirframeImage,
  getFighterMissileImage,
  getHypersonicRigImages,
  getHypersonicWarheadImage,
  getIfvRigImages,
  getMlrsLauncherImages,
  getMlrsRocketImage,
  getSamLauncherImages,
  getSamMissileImage,
  getSatelliteRigImages,
  getTankRigImages,
  type EnvLayerKey,
  type FighterRigFamily,
  type TankRigFamily,
} from './rigLoader';

/**
 * Reusable scene archetypes. Every archetype receives BOTH faction themes and
 * injects their colors, unit skins and mounted waving flags automatically.
 * Subjects are kept inside the central ~70% of the 1080×1920 frame so the
 * focal action always has breathing room; the only chrome is a thin
 * lower-third caption.
 */

import { MW4_SILHOUETTE_SCENES } from './scenes/mw4SilhouetteCinema';
import { WW2_THEATER_SCENES } from './scenes/ww2Theater';
import { CYBERPUNK_FRONTLINE_SCENES } from './scenes/cyberpunkFrontline';
import { ORBITAL_SUBSEA_SCENES } from './scenes/orbitalSubsea';
import { COLD_WAR_THEATER_SCENES } from './scenes/coldWarTheater';
import { createAirOrbitalDrawers } from './scenes/airOrbital';
import { createNavalDrawers } from './scenes/naval';
import { createArmorDrawers } from './scenes/armor';
import { createUrbanSpecOpsDrawers } from './scenes/urbanSpecOps';
import { createCyberEconomyDrawers } from './scenes/cyberEconomy';
import { createAftermathDrawers } from './scenes/aftermath';
import { createExpansion200Drawers } from './scenes/expansion200Cinematic';
import { createExpansion150Drawers } from './scenes/expansion150';
import { createVoxMapDrawers } from './scenes/voxMaps';

export { STAGE_GROUND_Y, drawGrounded };

export const SCENE_W = 1080;
export const SCENE_H = 1920;
export const SAFE_ZONE_TOP_Y = 192;
export const SAFE_ZONE_BOTTOM_Y = 1410;
export const SAFE_ZONE_RIGHT_X = 918;
const INK = '#090d16';
const CX = 540;
const CY = 860;

export type Themes = Record<Faction, FactionTheme>;
export type LightPreset = 'day' | 'dawn' | 'dusk' | 'night' | 'thermal' | 'storm' | 'deep' | 'overcast';

export type ArchetypeKind =
  | 'war_room_speech'
  | 'ww2_europe'
  | 'ww2_pacific'
  | 'cyber_city'
  | 'orbital'
  | 'subsea'
  | 'cleanroom'
  | 'coldwar'

  | 'air_orbital'
  | 'naval_chokepoint'
  | 'armor_mountain'
  | 'spec_ops_urban'
  | 'cyber_economy'
  | 'marching_columns'
  | 'border_flag'
  | 'war_room_palace'
  | 'industry_civilian'
  | 'aftermath_map';

export interface SceneParams {
  variant: string;
  light: LightPreset;
  title: string;
  subtitle: string;
}

export interface SceneRenderOptions {
  /** Apply Beat 1 opening framing: mid-action start, slower push-in, bright focal lock & hook badge. */
  isBeatOne?: boolean;
  /** Optional progress offset when isBeatOne is true (default 0.38). */
  progressOffset?: number;
  /** Optional short hook badge override displayed during the first 2s. */
  hookLabel?: string;
  /** Whether to burn in captions (default true). */
  burnInCaptions?: boolean;
  /** Visual Style Pack applied natively to terrain, units, outlines, and post-FX. */
  stylePreset?: StylePreset;
  /** Optional dynamic 2.5D composition spec for self-built custom scenes. */
  sceneSpec?: SceneSpec;
  /** Optional beat narration used to engage tactical modes (e.g., mortar grid barrage). */
  narration?: string;
  /** Optional active camera mode hint. */
  cameraMode?: string;
  /** Historical era for hardware & equipment rendering (default 'MODERN'). */
  era?: HistoricalEra;
  /** Visual filter post-pass ('none' | 'nvg_green' | 'thermal_flir' | 'gritty_16mm' | 'comic_contrast' | 'desaturated_flashback'). */
  visualFilter?: VisualFilterMode;
  /** Material debris style for impact explosions. */
  debrisStyle?: MaterialDebrisStyle;
  /** Shorts caption vertical placement ('top' at y=0.15 below HUD by default, or 'bottom' at y=0.67). */
  captionPos?: CaptionPositionMode;
  /** Opt-in CRT/scanline glitch flag (strictly false by default). */
  glitch?: boolean;
  /** Per-beat tactical outcome override ('auto' | 'lock' | 'pass_by' | 'intercepted' | 'direct_hit' | 'miss'). */
  outcomeVariant?: OutcomeVariant;
  /** Optional multi-country ISO codes on Slot A (e.g. ['JP', 'KR', 'US']). */
  coalitionA?: string[];
  /** Optional multi-country ISO codes on Slot B (e.g. ['KP', 'CN', 'RU']). */
  coalitionB?: string[];
  /** Explicit attacker side ('A' | 'B') so scenes never flip attacker/defender flags. */
  attackerSide?: CoalitionSide;
  /** Unified reel lighting mood continuity override ('auto' | 'dark_dusk' | 'midnight'). */
  moodPalette?: 'auto' | 'dark_dusk' | 'midnight';
  /** Optional per-beat ISO flag override (e.g. 'JP', 'KR', 'KP', 'US') without changing theater faction. */
  flagOverride?: string;
}

type C = CanvasRenderingContext2D;
interface S {
  c: C;
  t: number;
  u: number;
  duration: number;
  b: FactionTheme;
  r: FactionTheme;
  p: SceneParams;
  stylePreset: StylePreset;
  narration?: string;
  cameraMode?: string;
  era: HistoricalEra;
  visualFilter?: VisualFilterMode;
  debrisStyle?: MaterialDebrisStyle;
  captionPos?: CaptionPositionMode;
  glitch?: boolean;
  outcomeVariant?: OutcomeVariant;
  coalitionA?: string[];
  coalitionB?: string[];
  attackerSide?: CoalitionSide;
  moodPalette?: 'auto' | 'dark_dusk' | 'midnight';
  /** Optional per-beat ISO flag override (e.g. 'JP', 'KR', 'KP', 'US') without changing theater faction. */
  flagOverride?: string;
}

/**
 * Smooth, damped sine-decay impact impulse triggered only by explosions or cannon blasts.
 * Decays cleanly to exact 0 within 0.25s with zero per-frame random jitter.
 */

export function resolveBeatFlagCode(s: Pick<S, 'flagOverride' | 'coalitionA' | 'coalitionB'>, fallbackSide: 'A' | 'B' = 'A'): string | undefined {
  if (s.flagOverride && s.flagOverride.trim()) return s.flagOverride.trim().toUpperCase();
  const list = fallbackSide === 'A' ? s.coalitionA : s.coalitionB;
  return list && list.length > 0 ? list[0].toUpperCase() : undefined;
}

function dampedImpactOffset(dtSec: number, amp: number, axis: 'x' | 'y' = 'x'): number {
  if (dtSec <= 0 || dtSec >= 0.25) return 0;
  const p = dtSec / 0.25;
  const env = (1 - p) * (1 - p) * Math.exp(-p * 2.2);
  const cycles = axis === 'x' ? 3.0 : 2.5;
  return Math.sin(p * Math.PI * cycles) * amp * env;
}

function sideOf(s: S, th: FactionTheme): Faction {
  return th === s.b ? 'blue' : 'red';
}

const LIGHTS: Record<LightPreset, { top: string; bot: string; glow: string; ground: string }> = {
  day: { top: '#5e9fd4', bot: '#d6ebf7', glow: '#fff3c4', ground: '#4d6a47' },
  dawn: { top: '#33466e', bot: '#f2b98a', glow: '#ffd9a0', ground: '#3a4636' },
  dusk: { top: '#231d4a', bot: '#e8805a', glow: '#ffb070', ground: '#2c2a3a' },
  night: { top: '#03060d', bot: '#142342', glow: '#7fb4ff', ground: '#0d1420' },
  thermal: { top: '#12051f', bot: '#6a1b3a', glow: '#ffb347', ground: '#240a22' },
  storm: { top: '#1c2430', bot: '#56667a', glow: '#c8d6e6', ground: '#2a323c' },
  deep: { top: '#04243f', bot: '#0b5d86', glow: '#6fd6ff', ground: '#0a2230' },
  overcast: { top: '#2b333d', bot: '#8c969f', glow: '#cfd6dc', ground: '#393f37' },
};

// ───────────────────────── style pack helpers & shared primitives ─────────────────────────

let _activeStyle: StylePreset = 'BORDERLANDS_INK';

function styleInk(preset: StylePreset = _activeStyle): string {
  switch (preset) {
    case 'WAR_DOC_MUTED':
      return '#26303d';
    case 'BLOOD_DRAGON_NEON':
      return '#050816';
    case 'FLIR_RECON':
      return '#1a2332';
    default:
      return INK;
  }
}

function styleLwScale(preset: StylePreset = _activeStyle): number {
  switch (preset) {
    case 'WAR_DOC_MUTED':
      return 0.82;
    case 'BLOOD_DRAGON_NEON':
      return 0.94;
    case 'FLIR_RECON':
      return 0.86;
    default:
      return 1.0;
  }
}

function styleTheme(s: S, th: FactionTheme): FactionTheme {
  const side = sideOf(s, th);
  if (s.stylePreset === 'BLOOD_DRAGON_NEON') {
    const isBlue = side === 'blue';
    return {
      ...th,
      primary: isBlue ? '#00f5ff' : '#ff2a85',
      highlight: isBlue ? '#7ef9ff' : '#ff7ab8',
      shadow: isBlue ? '#0b1838' : '#2c0b2e',
      armor: isBlue ? '#131d3d' : '#261238',
      armorHighlight: isBlue ? '#1f3b6e' : '#4a1959',
      armorShadow: isBlue ? '#0a1026' : '#160824',
      visor: isBlue ? '#00f5ff' : '#ff2a85',
      tracer: isBlue ? '#00f5ff' : '#ff2a85',
    };
  }
  if (s.stylePreset === 'WAR_DOC_MUTED') {
    const isBlue = side === 'blue';
    return {
      ...th,
      primary: isBlue ? '#5b718a' : '#855852',
      highlight: isBlue ? '#9fb0c2' : '#c2928a',
      shadow: '#1e242c',
      armor: isBlue ? '#495563' : '#574848',
      armorHighlight: isBlue ? '#6e7c8c' : '#7b6868',
      armorShadow: '#2a3038',
      visor: '#f59e0b',
      tracer: '#fbbf24',
    };
  }
  if (s.stylePreset === 'FLIR_RECON') {
    const isBlue = side === 'blue';
    return {
      ...th,
      primary: isBlue ? '#cbd5e1' : '#ffb020',
      highlight: '#fef3c7',
      shadow: '#090d14',
      armor: isBlue ? '#283444' : '#3a2d24',
      armorHighlight: isBlue ? '#475569' : '#6b4c2e',
      armorShadow: '#111824',
      visor: '#fde047',
      tracer: '#ffb020',
    };
  }
  return th;
}

function fs(c: C, fill: string, lw = 3) {
  c.fillStyle = fill;
  c.fill();
  if (lw > 0) {
    c.strokeStyle = styleInk();
    c.lineWidth = lw * styleLwScale();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke();
  }
}

function poly(c: C, pts: number[][], fill: string, lw = 3) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  fs(c, fill, lw);
}

function rrect(c: C, x: number, y: number, w: number, h: number, r: number, fill: string, lw = 3) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  fs(c, fill, lw);
}

// ───────────────────────── 60fps Offscreen Render Caches ─────────────────────────

const glowSpriteCache = new Map<string, HTMLCanvasElement>();
const MAX_GLOW_SPRITES = 48;

function getCachedGlowSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = glowSpriteCache.get(color);
  if (cached) return cached;
  const size = 128;
  const half = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const gctx = canvas.getContext('2d');
  if (!gctx) return null;
  const g = gctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, withAlpha(color, 1));
  g.addColorStop(0.42, withAlpha(color, 0.45));
  g.addColorStop(1, withAlpha(color, 0));
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  if (glowSpriteCache.size >= MAX_GLOW_SPRITES) {
    const oldest = glowSpriteCache.keys().next().value;
    if (oldest !== undefined) glowSpriteCache.delete(oldest);
  }
  glowSpriteCache.set(color, canvas);
  return canvas;
}

const backdropStaticCache = new Map<string, HTMLCanvasElement>();
const MAX_BACKDROP_CACHE = 2;

function getCachedBackdropLayer(
  stylePreset: StylePreset,
  light: LightPreset,
  horizon: number,
  era: HistoricalEra,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${stylePreset}|${light}|${horizon.toFixed(3)}|${era === 'WWI' ? 'WWI' : 'STD'}`;
  const cached = backdropStaticCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = SCENE_W;
  canvas.height = SCENE_H;
  const bctx = canvas.getContext('2d');
  if (!bctx) return null;

  const L = LIGHTS[light];
  const hy = SCENE_H * horizon;

  if (stylePreset === 'BLOOD_DRAGON_NEON') {
    const g = bctx.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, '#070216');
    g.addColorStop(Math.max(0.08, horizon * 0.45), '#0b0320');
    g.addColorStop(Math.max(0.15, horizon - 0.14), '#2a0948');
    g.addColorStop(horizon, '#ff2a85');
    g.addColorStop(Math.min(0.98, horizon + 0.08), '#100526');
    g.addColorStop(1, '#050110');
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, SCENE_W, SCENE_H);

    const sunX = light === 'dawn' ? 300 : light === 'dusk' ? 780 : CX;
    const sunY = hy - 34;
    const sunR = 165;
    glowAt(bctx, sunX, sunY, 520, '#ff2a85', 0.34);
    bctx.save();
    bctx.beginPath();
    bctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    bctx.clip();
    const sg = bctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sg.addColorStop(0, '#fde047');
    sg.addColorStop(0.45, '#ff6b35');
    sg.addColorStop(1, '#ff2a85');
    bctx.fillStyle = sg;
    bctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    bctx.fillStyle = '#180533';
    for (let bar = 0; bar < 7; bar++) {
      const by = sunY + 12 + bar * 22;
      bctx.fillRect(sunX - sunR, by, sunR * 2, 4 + bar * 1.9);
    }
    bctx.restore();
  } else if (stylePreset === 'WAR_DOC_MUTED') {
    const g = bctx.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, '#181e26');
    g.addColorStop(Math.max(0.08, horizon * 0.44), '#2c3540');
    g.addColorStop(Math.max(0.15, horizon - 0.14), '#545e6a');
    g.addColorStop(horizon, '#948e82');
    g.addColorStop(Math.min(0.98, horizon + 0.08), '#2e3338');
    g.addColorStop(1, '#15181c');
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, SCENE_W, SCENE_H);
    const sunX = light === 'dawn' ? 240 : light === 'dusk' ? 840 : CX;
    glowAt(bctx, sunX, hy, 520, '#f59e0b', 0.18);
  } else if (stylePreset === 'FLIR_RECON') {
    const g = bctx.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, '#04070d');
    g.addColorStop(Math.max(0.08, horizon * 0.45), '#0a101a');
    g.addColorStop(Math.max(0.15, horizon - 0.14), '#16202e');
    g.addColorStop(horizon, '#2a3748');
    g.addColorStop(Math.min(0.98, horizon + 0.08), '#0c1118');
    g.addColorStop(1, '#04060a');
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, SCENE_W, SCENE_H);
    glowAt(bctx, CX, hy, 480, '#ffb020', 0.12);
  } else {
    const g = bctx.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, shadeHex(L.top, -0.18));
    g.addColorStop(Math.max(0.08, horizon * 0.42), L.top);
    g.addColorStop(Math.max(0.15, horizon - 0.14), L.bot);
    g.addColorStop(horizon, L.glow);
    g.addColorStop(Math.min(0.98, horizon + 0.08), L.ground);
    g.addColorStop(1, shadeHex(L.ground, -0.32));
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, SCENE_W, SCENE_H);

    const sunX = light === 'dawn' ? 240 : light === 'dusk' ? 840 : CX;
    glowAt(bctx, sunX, hy, 560, L.glow, light === 'night' || light === 'deep' ? 0.16 : 0.34);

    const haze = bctx.createLinearGradient(0, hy - 220, 0, hy + 140);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(0.55, withAlpha(L.glow, light === 'night' ? 0.08 : 0.22));
    haze.addColorStop(1, 'rgba(255,255,255,0)');
    bctx.fillStyle = haze;
    bctx.fillRect(0, hy - 220, SCENE_W, 360);

    if (era === 'WWI') {
      const mist = bctx.createLinearGradient(0, hy - 140, 0, hy + 180);
      mist.addColorStop(0, 'rgba(138, 108, 74, 0)');
      mist.addColorStop(0.55, 'rgba(138, 108, 74, 0.24)');
      mist.addColorStop(1, 'rgba(72, 56, 40, 0.14)');
      bctx.fillStyle = mist;
      bctx.fillRect(0, hy - 140, SCENE_W, 320);
    }
  }

  if (backdropStaticCache.size >= MAX_BACKDROP_CACHE) {
    const oldest = backdropStaticCache.keys().next().value;
    if (oldest !== undefined) {
      const oldCanvas = backdropStaticCache.get(oldest);
      if (oldCanvas) { oldCanvas.width = 0; oldCanvas.height = 0; }
      backdropStaticCache.delete(oldest);
    }
  }
  backdropStaticCache.set(key, canvas);
  return canvas;
}

const vignetteCache = new Map<string, HTMLCanvasElement>();
const MAX_VIGNETTE_CACHE = 2;

function getCachedVignetteCanvas(key: string, drawFn: (vctx: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = vignetteCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = SCENE_W;
  canvas.height = SCENE_H;
  const vctx = canvas.getContext('2d');
  if (!vctx) return null;
  drawFn(vctx);
  if (vignetteCache.size >= MAX_VIGNETTE_CACHE) {
    const oldest = vignetteCache.keys().next().value;
    if (oldest !== undefined) {
      const oldCanvas = vignetteCache.get(oldest);
      if (oldCanvas) { oldCanvas.width = 0; oldCanvas.height = 0; }
      vignetteCache.delete(oldest);
    }
  }
  vignetteCache.set(key, canvas);
  return canvas;
}

const stripGradCache = new Map<string, HTMLCanvasElement>();
const MAX_STRIP_CACHE = 4;

function getCachedVerticalStrip(
  key: string,
  height: number,
  stops: ReadonlyArray<readonly [number, string]>,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = stripGradCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = height;
  const sctx = canvas.getContext('2d');
  if (!sctx) return null;
  const g = sctx.createLinearGradient(0, 0, 0, height);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 1, height);
  if (stripGradCache.size >= MAX_STRIP_CACHE) {
    const oldest = stripGradCache.keys().next().value;
    if (oldest !== undefined) {
      const oldCanvas = stripGradCache.get(oldest);
      if (oldCanvas) { oldCanvas.width = 0; oldCanvas.height = 0; }
      stripGradCache.delete(oldest);
    }
  }
  stripGradCache.set(key, canvas);
  return canvas;
}

function backdrop(s: S, horizon = 0.62) {
  const { c, p, t, stylePreset } = s;
  const L = LIGHTS[p.light];
  const hy = SCENE_H * horizon;

  const cachedSky = getCachedBackdropLayer(stylePreset, p.light, horizon, s.era);
  if (cachedSky) {
    c.drawImage(cachedSky, 0, 0);
  }

  if (stylePreset === 'BLOOD_DRAGON_NEON') {
    if (!cachedSky) {
      const g = c.createLinearGradient(0, 0, 0, SCENE_H);
      g.addColorStop(0, '#070216');
      g.addColorStop(Math.max(0.08, horizon * 0.45), '#0b0320');
      g.addColorStop(Math.max(0.15, horizon - 0.14), '#2a0948');
      g.addColorStop(horizon, '#ff2a85');
      g.addColorStop(Math.min(0.98, horizon + 0.08), '#100526');
      g.addColorStop(1, '#050110');
      c.fillStyle = g;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
    }

    // Neon stars (animated twinkle)
    for (let i = 0; i < 88; i++) {
      const x = (i * 197 + 31) % SCENE_W;
      const y = (i * 331 + 17) % (hy * 0.84);
      const tw = 0.45 + 0.55 * Math.sin(t * (2.1 + (i % 4) * 0.5) + i);
      c.fillStyle = i % 3 === 0 ? '#00f5ff' : i % 5 === 0 ? '#ff2a85' : '#e0f2fe';
      c.globalAlpha = 0.25 + tw * 0.7;
      c.fillRect(x, y, i % 7 === 0 ? 3.5 : 2, i % 7 === 0 ? 3.5 : 2);
    }
    c.globalAlpha = 1;
    return;
  }

  if (stylePreset === 'WAR_DOC_MUTED') {
    if (!cachedSky) {
      const g = c.createLinearGradient(0, 0, 0, SCENE_H);
      g.addColorStop(0, '#181e26');
      g.addColorStop(Math.max(0.08, horizon * 0.44), '#2c3540');
      g.addColorStop(Math.max(0.15, horizon - 0.14), '#545e6a');
      g.addColorStop(horizon, '#948e82');
      g.addColorStop(Math.min(0.98, horizon + 0.08), '#2e3338');
      g.addColorStop(1, '#15181c');
      c.fillStyle = g;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
    }
    // Heavy documentary drifting ash & smoke veil
    for (let i = 0; i < 24; i++) {
      const px = ((i * 163 + t * (22 + (i % 4) * 7)) % (SCENE_W + 60)) - 30;
      const py = hy - 320 + ((i * 97 + Math.sin(t * 0.7 + i) * 38) % 620);
      c.fillStyle = `rgba(203,213,225,${0.12 + (i % 3) * 0.05})`;
      c.beginPath();
      c.arc(px, py, 2 + (i % 3) * 1.1, 0, Math.PI * 2);
      c.fill();
    }
    return;
  }

  if (stylePreset === 'FLIR_RECON') {
    if (!cachedSky) {
      const g = c.createLinearGradient(0, 0, 0, SCENE_H);
      g.addColorStop(0, '#04070d');
      g.addColorStop(Math.max(0.08, horizon * 0.45), '#0a101a');
      g.addColorStop(Math.max(0.15, horizon - 0.14), '#16202e');
      g.addColorStop(horizon, '#2a3748');
      g.addColorStop(Math.min(0.98, horizon + 0.08), '#0c1118');
      g.addColorStop(1, '#04060a');
      c.fillStyle = g;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      glowAt(c, CX, hy, 480, '#ffb020', 0.12);
    }
    return;
  }

  if (!cachedSky) {
    const g = c.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, shadeHex(L.top, -0.18));
    g.addColorStop(Math.max(0.08, horizon * 0.42), L.top);
    g.addColorStop(Math.max(0.15, horizon - 0.14), L.bot);
    g.addColorStop(horizon, L.glow);
    g.addColorStop(Math.min(0.98, horizon + 0.08), L.ground);
    g.addColorStop(1, shadeHex(L.ground, -0.32));
    c.fillStyle = g;
    c.fillRect(0, 0, SCENE_W, SCENE_H);
    const sunX = p.light === 'dawn' ? 240 : p.light === 'dusk' ? 840 : CX;
    glowAt(c, sunX, hy, 560, L.glow, p.light === 'night' || p.light === 'deep' ? 0.16 : 0.34);
  }

  if (p.light === 'night' || p.light === 'deep' || p.light === 'thermal') {
    for (let i = 0; i < 82; i++) {
      const x = (i * 197 + 31) % SCENE_W;
      const y = (i * 331 + 17) % (SCENE_H * 0.54);
      const tw = 0.5 + 0.5 * Math.sin(t * (1.8 + (i % 4) * 0.5) + i);
      const sz = i % 7 === 0 ? 3.2 : 1.8;
      c.fillStyle = i % 9 === 0 ? '#bae6fd' : '#ffffff';
      c.globalAlpha = 0.2 + tw * 0.65;
      c.fillRect(x, y, sz, sz);
    }
    c.globalAlpha = 1;
  }

  // Subtle floating atmospheric heat/dust particles
  for (let i = 0; i < 18; i++) {
    const px = ((i * 179 + t * (14 + (i % 5) * 6)) % (SCENE_W + 40)) - 20;
    const py = hy - 260 + ((i * 89 + Math.sin(t * 0.8 + i) * 32) % 520);
    const pa = 0.1 + 0.14 * (0.5 + 0.5 * Math.sin(t * 1.9 + i));
    c.fillStyle = withAlpha(L.glow, pa);
    c.beginPath();
    c.arc(px, py, 1.5 + (i % 3) * 0.8, 0, Math.PI * 2);
    c.fill();
  }

  // Era sky ambiance: WWII sweeping AA searchlight cones + distant flak
  if (s.era === 'WWII') {
    for (let i = 0; i < 4; i++) {
      const originX = 140 + i * 265;
      const sweep = Math.sin(t * (0.55 + i * 0.12) + i * 1.7) * 0.32;
      const beamTopX = originX + Math.sin(sweep) * (hy + 120);
      const bg = c.createLinearGradient(originX, hy + 20, beamTopX, 60);
      bg.addColorStop(0, 'rgba(226, 232, 240, 0.14)');
      bg.addColorStop(1, 'rgba(226, 232, 240, 0)');
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(originX - 10, hy + 20);
      c.lineTo(originX + 10, hy + 20);
      c.lineTo(beamTopX + 95, 40);
      c.lineTo(beamTopX - 95, 40);
      c.closePath();
      c.fill();
    }
    for (let f = 0; f < 5; f++) {
      const fp = (t * 0.45 + f * 0.21) % 1;
      const fx = 160 + ((f * 227) % 760);
      const fy = 260 + ((f * 139) % (hy - 320));
      c.fillStyle = `rgba(24, 24, 27, ${0.38 * (1 - fp)})`;
      c.beginPath();
      c.arc(fx, fy, 12 + fp * 22, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function glowAt(c: C, x: number, y: number, r: number, color: string, a = 0.6) {
  if (r <= 0 || a <= 0.005) return;
  const sprite = getCachedGlowSprite(color);
  c.save();
  c.globalCompositeOperation = 'lighter';
  if (sprite) {
    c.globalAlpha *= Math.min(1, a);
    c.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  } else {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, withAlpha(color, Math.min(1, a)));
    g.addColorStop(0.42, withAlpha(color, Math.min(0.7, a * 0.45)));
    g.addColorStop(1, withAlpha(color, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.restore();
}

function contactShadow(c: C, x: number, y: number, rx: number, ry: number, a = 0.45) {
  // 2.5D dual-pass contact + angled directional ground shadow
  c.save();
  c.fillStyle = `rgba(0,0,0,${a * 0.55})`;
  c.beginPath();
  c.ellipse(x + rx * 0.24, y + ry * 0.35, rx * 1.16, ry * 0.88, -0.06, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = `rgba(0,0,0,${a})`;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function muzzleFlash(c: C, x: number, y: number, ang: number, k: number, t: number, color = '#ffbe55') {
  const flick = 0.88 + 0.18 * Math.sin(t * 36);
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(k * flick, k * flick);
  glowAt(c, 18, 0, 88, color, 0.78);
  glowAt(c, 12, 0, 42, '#fff9d6', 0.62);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = withAlpha(color, 0.92);
  c.beginPath();
  c.moveTo(0, -5.5);
  c.lineTo(46, -15);
  c.lineTo(29, -4.5);
  c.lineTo(68, 0);
  c.lineTo(29, 4.5);
  c.lineTo(46, 15);
  c.lineTo(0, 5.5);
  c.closePath();
  c.fill();
  c.fillStyle = '#fff9d6';
  c.beginPath();
  c.moveTo(0, -3.2);
  c.lineTo(38, 0);
  c.lineTo(0, 3.2);
  c.closePath();
  c.fill();
  // Subtle concentric muzzle shockwave ring
  c.strokeStyle = withAlpha('#fff7d6', 0.42);
  c.lineWidth = 2.2;
  c.beginPath();
  c.ellipse(16, 0, 8, 22, 0, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

function clouds(s: S, y: number, n = 5, alpha = 0.18) {
  const { c, t, p } = s;
  const L = LIGHTS[p.light];
  const rimCol = p.light === 'night' || p.light === 'deep' ? '#7fb4ff' : L.glow;
  const baseCol = p.light === 'night' || p.light === 'storm' ? '#243044' : '#e6eef8';
  for (let i = 0; i < n; i++) {
    const speed = 10 + (i % 3) * 8;
    const x = ((i * 310 + t * speed) % (SCENE_W + 460)) - 230;
    const yy = y + ((i * 97) % 260);
    const sc = 0.82 + (i % 3) * 0.22;

    c.save();
    c.translate(x, yy);
    c.scale(sc, sc);
    // Shaded cloud underside
    c.fillStyle = withAlpha(shadeHex(baseCol, -0.32), alpha * 0.9);
    c.beginPath();
    c.ellipse(0, 8, 152, 26, 0, 0, Math.PI * 2);
    c.ellipse(68, -4, 94, 24, 0, 0, Math.PI * 2);
    c.ellipse(-64, 4, 82, 20, 0, 0, Math.PI * 2);
    c.fill();
    // Main soft body
    c.fillStyle = withAlpha(baseCol, alpha * 1.05);
    c.beginPath();
    c.ellipse(0, 0, 146, 26, 0, 0, Math.PI * 2);
    c.ellipse(62, -16, 86, 24, 0, 0, Math.PI * 2);
    c.ellipse(-52, -10, 74, 20, 0, 0, Math.PI * 2);
    c.fill();
    // Sunlit top rim
    c.strokeStyle = withAlpha(rimCol, Math.min(0.65, alpha * 1.9));
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(62, -16, 82, 22, 0, Math.PI * 1.15, Math.PI * 1.85);
    c.stroke();
    c.restore();
  }
}

/** Reusable zero-allocation ambient particles (dust, embers, rain mist) for cinematic depth. */
function drawAmbientMotes(
  c: CanvasRenderingContext2D,
  t: number,
  count: number,
  rgb: string,
  yMin: number,
  yMax: number,
  speedX = 12,
  speedY = -6,
  maxAlpha = 0.28,
) {
  const spanY = Math.max(40, yMax - yMin);
  for (let i = 0; i < count; i++) {
    const px = ((i * 197 + t * (speedX + (i % 4) * 5)) % (SCENE_W + 80) + (SCENE_W + 80)) % (SCENE_W + 80) - 40;
    const py = yMin + (((i * 113 + t * (speedY + (i % 3) * 3) + Math.sin(t * 1.1 + i) * 16) % spanY) + spanY) % spanY;
    const a = maxAlpha * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7)));
    c.fillStyle = `rgba(${rgb},${a.toFixed(3)})`;
    c.beginPath();
    c.arc(px, py, 1.3 + (i % 3) * 0.9, 0, Math.PI * 2);
    c.fill();
  }
}

const envTintCache = new Map<string, HTMLCanvasElement>();

function getTintedEnvLayer(img: HTMLImageElement, tintHex: string, tintStrength: number): CanvasImageSource {
  if (typeof document === 'undefined' || tintStrength <= 0.01) return img;
  const key = `${img.src}|${tintHex}|${tintStrength.toFixed(2)}`;
  const cached = envTintCache.get(key);
  if (cached) return cached;

  const w = Math.min(1920, img.naturalWidth || img.width);
  const h = Math.max(1, Math.round((w * (img.naturalHeight || img.height)) / Math.max(1, img.naturalWidth || img.width)));
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return img;

  octx.drawImage(img, 0, 0, w, h);
  octx.save();
  octx.globalCompositeOperation = 'source-atop';
  octx.fillStyle = tintHex;
  octx.globalAlpha = Math.min(0.75, tintStrength);
  octx.fillRect(0, 0, w, h);
  octx.restore();

  if (envTintCache.size >= 32) {
    const oldest = envTintCache.keys().next().value;
    if (oldest) envTintCache.delete(oldest);
  }
  envTintCache.set(key, off);
  return off;
}

function resolveEnvMoodTint(s: S, overrideTint?: string, extraStrength = 0): { color: string; strength: number } {
  const light = s.p.light;
  const muted = s.stylePreset === 'WAR_DOC_MUTED';
  let baseCol = '#3b4e63';
  let baseStr = 0.12;
  if (light === 'night' || light === 'deep') {
    baseCol = '#0b162c';
    baseStr = 0.5;
  } else if (light === 'storm') {
    baseCol = '#1e2d3f';
    baseStr = 0.36;
  } else if (light === 'dusk') {
    baseCol = '#47262d';
    baseStr = 0.28;
  } else if (light === 'dawn') {
    baseCol = '#4d3338';
    baseStr = 0.22;
  } else if (light === 'thermal') {
    baseCol = '#2c221a';
    baseStr = 0.34;
  }
  if (muted) {
    baseCol = overrideTint || '#373e47';
    baseStr = Math.max(baseStr, 0.34);
  } else if (overrideTint) {
    baseCol = overrideTint;
  }
  return { color: baseCol, strength: Math.min(0.72, baseStr + extraStrength) };
}

function drawEnvLayer(
  s: S,
  layer: EnvLayerKey,
  baseY: number,
  opts?: {
    targetHeight?: number;
    parallaxSpeed?: number;
    seed?: number;
    alpha?: number;
    tintColor?: string;
    tintStrength?: number;
  },
): boolean {
  const { c, t, stylePreset } = s;
  if (stylePreset === 'BLOOD_DRAGON_NEON' || stylePreset === 'FLIR_RECON') return false;
  const rawImg = getEnvLayerImage(layer);
  if (!rawImg) return false;

  const natW = rawImg.naturalWidth || rawImg.width || 1920;
  const natH = rawImg.naturalHeight || rawImg.height || 438;
  const targetHeight = opts?.targetHeight ?? Math.round(SCENE_W * (natH / 1280));
  const mood = resolveEnvMoodTint(s, opts?.tintColor, opts?.tintStrength ?? 0);
  const srcImg = getTintedEnvLayer(rawImg, mood.color, mood.strength);
  const srcW = Math.min(natW - 180, Math.round(natW * 0.64));
  const maxPan = Math.max(0, natW - 160 - srcW);
  const panFrac = 0.5 + 0.5 * Math.sin(t * (opts?.parallaxSpeed ?? 0.05) + (opts?.seed ?? 1.0));
  const sx = Math.round(40 + panFrac * Math.max(0, maxPan - 40));

  c.save();
  c.globalAlpha = opts?.alpha ?? 0.94;
  c.drawImage(srcImg, sx, 0, srcW, natH, 0, baseY - targetHeight + 6, SCENE_W, targetHeight);
  c.restore();
  return true;
}

function mountains(s: S, base: number, rawColor: string, amp: number, seed: number, snow = false) {
  const { c, t, p, stylePreset } = s;
  const L = LIGHTS[p.light];
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const color = isNeon
    ? '#120630'
    : stylePreset === 'WAR_DOC_MUTED'
      ? '#353e48'
      : isFlir
        ? '#16202e'
        : rawColor;

  const variantId = String(p.variant || '');
  const isDesertBiome = /DESERT/i.test(variantId) || rawColor === '#8c6239' || rawColor === '#6e523a';
  const isSnowBiome = /FROZEN|ARCTIC/i.test(variantId);
  const isBorderOrDmz = /BORDER|DMZ|SILO_HATCH|SENTRY|CHECKPOINT|PATROL|RAILWAY|ANTI_TANK|CREEK/i.test(variantId);
  const isGroundArmorSamIfv = /TANK|ARMORED|SAM_|IFV|MLRS|HOWITZER|MORTAR|TRENCH|BRIDGE|TROOP|CONVOY|PATRIOT|INFANTRY|MOBILE_SAM|FENDER_CAM/i.test(
    variantId,
  );

  if (!isNeon && !isFlir) {
    const mtnH = Math.max(240, Math.min(430, Math.round(amp * 1.4)));
    const mtnDrawn = drawEnvLayer(s, 'mountain', base + 8, {
      targetHeight: mtnH,
      seed,
      parallaxSpeed: 0.04,
      alpha: 0.92,
      tintColor: isDesertBiome ? '#8c6239' : isSnowBiome ? '#6d829c' : undefined,
      tintStrength: isDesertBiome ? 0.34 : isSnowBiome ? 0.24 : 0,
    });
    if (mtnDrawn) {
      // Soft atmospheric mist band between far mountain range and midground ridge
      const midMist = c.createLinearGradient(0, base - mtnH * 0.52, 0, base + 14);
      midMist.addColorStop(0, 'rgba(255,255,255,0)');
      midMist.addColorStop(0.62, withAlpha(L.glow, p.light === 'night' ? 0.1 : 0.2));
      midMist.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = midMist;
      c.fillRect(0, base - mtnH * 0.52, SCENE_W, mtnH * 0.52 + 14);

      if ((isBorderOrDmz || isGroundArmorSamIfv) && !isDesertBiome && !isSnowBiome && seed < 5.8) {
        drawEnvLayer(s, 'forest', base + 10, {
          targetHeight: Math.max(155, Math.min(240, Math.round(amp * 0.78))),
          seed: seed + 1.9,
          parallaxSpeed: 0.07,
          alpha: 0.95,
        });
      }

      const mist = c.createLinearGradient(0, base - 72, 0, base + 18);
      mist.addColorStop(0, 'rgba(255,255,255,0)');
      mist.addColorStop(0.7, withAlpha(L.glow, p.light === 'night' ? 0.1 : 0.22));
      mist.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = mist;
      c.fillRect(0, base - 72, SCENE_W, 90);
      return;
    }
  }

  // Plane 2: Distant smoking city / airfield / industrial port silhouettes with warm amber horizon glow
  if (!isFlir) {
    c.save();
    const cityY = base - amp * 0.24;
    const silCol = isNeon ? 'rgba(20, 8, 48, 0.72)' : withAlpha(shadeHex(color, -0.45), 0.56);
    c.fillStyle = silCol;
    for (let i = 0; i < 11; i++) {
      const bx = 42 + i * 96;
      const bw = 28 + ((i * 29) % 34);
      const bh = 22 + ((i * 41) % 44);
      c.fillRect(bx, cityY - bh, bw, bh + 30);
      if (i % 3 === 0) {
        // Distant radar spire / hangar dome silhouette
        c.fillRect(bx + bw * 0.4, cityY - bh - 18, 4, 18);
      }
      if (i % 4 === 1) {
        glowAt(c, bx + bw * 0.5, cityY - bh * 0.5, 42, isNeon ? '#ff2a85' : '#f59e0b', 0.22);
      }
    }
    // Gentle distant smoke columns rising behind mountain valleys
    for (let sm = 0; sm < 3; sm++) {
      const sx = 210 + sm * 330;
      const f = (t * 0.16 + sm * 0.34) % 1;
      c.fillStyle = isNeon ? `rgba(147,51,234,${0.18 * (1 - f)})` : `rgba(28,32,40,${0.22 * (1 - f)})`;
      c.beginPath();
      c.arc(sx + f * 38, cityY - 18 - f * 96, 14 + f * 24, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  // Plane 3A: Distant parallax hazy mountain ridge
  c.beginPath();
  c.moveTo(0, base);
  for (let x = 0; x <= SCENE_W + 100; x += 100) {
    const h = amp * 1.18 * (0.45 + 0.55 * Math.abs(Math.sin(x * 0.0054 + seed * 1.9) * Math.cos(x * 0.0029 + seed)));
    c.lineTo(x, base - h);
  }
  c.lineTo(SCENE_W + 100, base);
  c.closePath();
  c.fillStyle = isNeon
    ? 'rgba(26, 7, 66, 0.72)'
    : withAlpha(shadeHex(color, 0.22), 0.48);
  c.fill();
  if (isNeon) {
    c.strokeStyle = 'rgba(0, 245, 255, 0.5)';
    c.lineWidth = 2;
    c.stroke();
  }

  // Soft horizontal mist band separating far ridge from foreground ridge
  const midMist = c.createLinearGradient(0, base - amp * 0.85, 0, base - amp * 0.12);
  midMist.addColorStop(0, 'rgba(255,255,255,0)');
  midMist.addColorStop(
    0.55,
    withAlpha(
      isNeon ? '#c084fc' : isFlir ? '#64748b' : L.glow,
      p.light === 'night' ? 0.1 : 0.22,
    ),
  );
  midMist.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = midMist;
  c.fillRect(0, base - amp * 0.85, SCENE_W, amp * 0.73);

  // Plane 3B: Primary foreground mountain range with crisp 2.5–3px ink & cel-shaded ridge facets
  c.beginPath();
  c.moveTo(0, base);
  const pts: number[][] = [];
  for (let x = 0; x <= SCENE_W + 84; x += 84) {
    const h = amp * (0.52 + 0.48 * Math.abs(Math.sin(x * 0.0071 + seed) * Math.cos(x * 0.0033 + seed * 2)));
    pts.push([x, base - h]);
    c.lineTo(x, base - h);
  }
  c.lineTo(SCENE_W + 84, base);
  c.closePath();
  const mg = c.createLinearGradient(0, base - amp, 0, base);
  if (isNeon) {
    mg.addColorStop(0, '#1e0b48');
    mg.addColorStop(0.65, '#11062b');
    mg.addColorStop(1, '#08021a');
  } else {
    mg.addColorStop(0, shadeHex(color, 0.16));
    mg.addColorStop(0.6, color);
    mg.addColorStop(1, shadeHex(color, -0.3));
  }
  c.fillStyle = mg;
  c.fill();
  c.strokeStyle = isNeon ? '#ff2a85' : styleInk(stylePreset);
  c.lineWidth = isNeon ? 3 : 3.2 * styleLwScale(stylePreset);
  c.lineJoin = 'round';
  c.stroke();

  if (isNeon) {
    // Synthwave wireframe triangulation ribs
    c.strokeStyle = 'rgba(0, 245, 255, 0.48)';
    c.lineWidth = 1.6;
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, py] = pts[i];
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + 28, base);
      c.moveTo(px, py);
      c.lineTo(px - 36, base - (base - py) * 0.45);
      c.stroke();
    }
    return;
  }

  // Faceted cel shadow slopes & backlit rim highlights on peaks
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i];
    const [nx, ny] = pts[i + 1];
    if (py < pts[i - 1][1] && py <= ny) {
      c.fillStyle = stylePreset === 'WAR_DOC_MUTED' ? 'rgba(10,14,20,0.22)' : 'rgba(6,10,18,0.3)';
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(nx, ny);
      c.lineTo(px + 28, base);
      c.lineTo(px - 10, base);
      c.closePath();
      c.fill();

      c.strokeStyle = isFlir ? 'rgba(255,176,32,0.52)' : withAlpha(L.glow, 0.42);
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(pts[i - 1][0], pts[i - 1][1]);
      c.lineTo(px, py);
      c.stroke();
    }
  }

  if (snow && !isFlir) {
    pts.forEach(([x, y], i) => {
      if (i === 0 || i === pts.length - 1) return;
      c.fillStyle = stylePreset === 'WAR_DOC_MUTED' ? 'rgba(218,225,232,0.72)' : 'rgba(244,250,255,0.88)';
      c.beginPath();
      c.moveTo(x - 36, y + 36);
      c.lineTo(x, y);
      c.lineTo(x + 36, y + 36);
      c.lineTo(x + 12, y + 26);
      c.lineTo(x, y + 40);
      c.lineTo(x - 14, y + 26);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(148,182,216,0.45)';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 36, y + 36);
      c.lineTo(x + 12, y + 26);
      c.lineTo(x, y + 40);
      c.closePath();
      c.fill();
    });
  }

  // Foot-of-mountain horizontal atmospheric mist band
  const mist = c.createLinearGradient(0, base - 76, 0, base + 18);
  mist.addColorStop(0, 'rgba(255,255,255,0)');
  mist.addColorStop(0.7, withAlpha(isFlir ? '#64748b' : L.glow, p.light === 'night' ? 0.1 : 0.22));
  mist.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = mist;
  c.fillRect(0, base - 76, SCENE_W, 94);
}

function sea(s: S, y: number, rawTop: string, rawBot: string, amp = 8) {
  const { c, t, p, stylePreset } = s;
  const L = LIGHTS[p.light];
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const top = isNeon
    ? '#160738'
    : stylePreset === 'WAR_DOC_MUTED'
      ? '#2d3d4a'
      : isFlir
        ? '#0b131e'
        : rawTop;
  const bot = isNeon
    ? '#060214'
    : stylePreset === 'WAR_DOC_MUTED'
      ? '#121921'
      : isFlir
        ? '#04070c'
        : rawBot;

  // Plane 2: Distant port cranes / headland docks / escort silhouettes on the far horizon (`y`)
  if (p.light !== 'deep' && !isFlir) {
    c.save();
    const portCol = isNeon ? 'rgba(22, 9, 54, 0.8)' : 'rgba(14, 22, 34, 0.56)';
    c.fillStyle = portCol;
    c.strokeStyle = portCol;
    for (const px of [95, 220, 845, 965]) {
      const h = px % 2 === 0 ? 44 : 32;
      c.fillRect(px - 22, y - h * 0.45, 44, h * 0.45 + 2);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(px - 8, y - h * 0.45);
      c.lineTo(px - 2, y - h);
      c.lineTo(px + 22, y - h + 8);
      c.stroke();
      glowAt(c, px, y - h * 0.3, 36, isNeon ? '#ff2a85' : '#f59e0b', 0.2);
    }
    // Distant drifting smoke plume on far horizon
    for (let sm = 0; sm < 2; sm++) {
      const sx = sm === 0 ? 155 : 915;
      const sf = (t * 0.18 + sm * 0.45) % 1;
      c.fillStyle = `rgba(30, 36, 46, ${0.24 * (1 - sf)})`;
      c.beginPath();
      c.arc(sx + sf * 44, y - 16 - sf * 74, 12 + sf * 22, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  const g = c.createLinearGradient(0, y, 0, SCENE_H);
  g.addColorStop(0, shadeHex(top, 0.16));
  g.addColorStop(0.24, top);
  g.addColorStop(0.68, bot);
  g.addColorStop(1, shadeHex(bot, -0.35));
  c.fillStyle = g;
  c.fillRect(0, y, SCENE_W, SCENE_H - y);

  if (isNeon) {
    c.strokeStyle = 'rgba(0, 245, 255, 0.25)';
    c.lineWidth = 1.6;
    for (let i = -8; i <= 8; i++) {
      c.beginPath();
      c.moveTo(CX + i * 24, y);
      c.lineTo(CX + i * 160, SCENE_H);
      c.stroke();
    }
    c.strokeStyle = '#ff2a85';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(SCENE_W, y);
    c.stroke();
  }

  // Horizon water glint & soft horizontal sea mist band (cached 1px vertical gradient strips)
  const sheenColor = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : L.glow;
  const sheenAlpha = p.light === 'night' ? 0.2 : 0.36;
  const sheenStrip = getCachedVerticalStrip(`sheen|${sheenColor}|${sheenAlpha}`, 110, [
    [0, 'rgba(255,255,255,0)'],
    [0.2, withAlpha(sheenColor, sheenAlpha)],
    [1, 'rgba(255,255,255,0)'],
  ]);
  if (sheenStrip) {
    c.drawImage(sheenStrip, 0, y - 14, SCENE_W, 110);
  } else {
    const sheen = c.createLinearGradient(0, y - 14, 0, y + 96);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.2, withAlpha(sheenColor, sheenAlpha));
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sheen;
    c.fillRect(0, y - 14, SCENE_W, 110);
  }

  const seaMistStrip = getCachedVerticalStrip(`seaMist|${isNeon ? 'neon' : 'std'}`, 30, [
    [0, 'rgba(255,255,255,0)'],
    [0.5, withAlpha(isNeon ? '#00f5ff' : '#cbd5e1', 0.11)],
    [1, 'rgba(255,255,255,0)'],
  ]);

  // Plane 3 & 4: Layered waves separated by soft mist bands + trailing surface wake foam streaks
  for (let k = 0; k < 7; k++) {
    const wy = y + 24 + k * 48;
    const wAmp = amp * (0.65 + k * 0.12);
    if (k === 2 || k === 4) {
      if (seaMistStrip) {
        c.drawImage(seaMistStrip, 0, wy - 14, SCENE_W, 30);
      } else {
        const seaMist = c.createLinearGradient(0, wy - 14, 0, wy + 16);
        seaMist.addColorStop(0, 'rgba(255,255,255,0)');
        seaMist.addColorStop(0.5, withAlpha(isNeon ? '#00f5ff' : '#cbd5e1', 0.11));
        seaMist.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = seaMist;
        c.fillRect(0, wy - 14, SCENE_W, 30);
      }
    }

    c.strokeStyle = 'rgba(4,12,24,0.36)';
    c.lineWidth = 3.2;
    c.beginPath();
    for (let x = 0; x <= SCENE_W; x += 28) {
      const yy = wy + 6 + Math.sin(x * 0.018 + t * (1.4 + k * 0.15) + k * 1.4) * wAmp;
      if (x === 0) c.moveTo(x, yy);
      else c.lineTo(x, yy);
    }
    c.stroke();

    c.strokeStyle = isNeon
      ? withAlpha(k % 2 === 0 ? '#00f5ff' : '#ff2a85', 0.34)
      : isFlir
        ? 'rgba(148,163,184,0.22)'
        : withAlpha('#e6f4ff', 0.18 + (k % 2) * 0.12);
    c.lineWidth = 2.4;
    c.beginPath();
    for (let x = 0; x <= SCENE_W; x += 24) {
      const yy = wy + Math.sin(x * 0.02 + t * (1.6 + k * 0.12) + k) * wAmp;
      if (x === 0) c.moveTo(x, yy);
      else c.lineTo(x, yy);
    }
    c.stroke();

    // Wake foam ribbons & sparkling specular crest glints
    for (let gIdx = 0; gIdx < 5; gIdx++) {
      const gx = ((gIdx * 237 + k * 93 + t * (18 + k * 6)) % (SCENE_W - 60)) + 30;
      const gy = wy + Math.sin(gx * 0.02 + t * 1.6 + k) * wAmp;
      c.fillStyle = withAlpha(
        isNeon ? '#00f5ff' : isFlir ? '#ffb020' : '#f1f5f9',
        0.24 + 0.18 * Math.sin(t * 4 + gIdx + k),
      );
      c.fillRect(gx, gy - 1.5, 24 + k * 5, 2.8);
    }
  }
}

/** YouTube Shorts safe-zone caption block: default 'top' at y=0.15 (288px below HUD) or 'bottom' at y=0.67 (1280px). */
function caption(s: S) {
  const { c, p, b, r } = s;
  const hasTitle = p.title.trim().length > 0;
  const hasSub = p.subtitle.trim().length > 0;
  if (!hasTitle && !hasSub) return;

  const x = 64;
  const w = 840; // stays <= 904px so right-side Like/Comment/Share buttons stay clear
  const h = hasSub ? 140 : 104;
  const isBottom = s.captionPos === 'bottom';
  const y = isBottom ? (hasSub ? 1380 : 1410) : Math.round(SCENE_H * 0.15);
  c.save();
  c.fillStyle = 'rgba(5, 8, 14, 0.66)';
  c.beginPath();
  c.roundRect(x, y, w, h, 10);
  c.fill();

  const bw = w / 2;
  c.fillStyle = b.primary;
  c.fillRect(x, y, bw, 6);
  c.fillStyle = r.primary;
  c.fillRect(x + bw, y, bw, 6);

  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.lineJoin = 'round';

  if (hasTitle) {
    c.font = '800 66px "Barlow Condensed", sans-serif';
    c.lineWidth = 8;
    c.strokeStyle = INK;
    const ty = hasSub ? y + 68 : y + 74;
    c.strokeText(p.title, x + 24, ty, w - 48);
    c.fillStyle = '#f5c542';
    c.fillText(p.title, x + 24, ty, w - 48);
  }

  if (hasSub) {
    c.font = '700 28px "JetBrains Mono", monospace';
    c.lineWidth = 5;
    c.strokeStyle = INK;
    c.strokeText(p.subtitle, x + 24, y + 116, w - 48);
    c.fillStyle = '#f1f5f9';
    c.fillText(p.subtitle, x + 24, y + 116, w - 48);
  }
  c.restore();
}

function drawBeatOneHook(s: S, realT: number, opts: SceneRenderOptions) {
  const { c } = s;
  if (opts.burnInCaptions === false) return;
  if (realT >= 2.0) return;
  const alpha = realT > 1.55 ? Math.max(0, 1 - (realT - 1.55) / 0.45) : 1;
  const burstFade = Math.max(0.18, 1 - realT / 1.9);

  c.save();
  c.globalAlpha = alpha;
  // Subtle opening focal bloom
  glowAt(c, CX, 820, 360, '#f59e0b', 0.16 * burstFade);
  c.restore();
}

function vignette(c: C, a = 0.55) {
  const key = `vig|${a.toFixed(2)}`;
  const cached = getCachedVignetteCanvas(key, (vctx) => {
    const g = vctx.createRadialGradient(CX, CY, 490, CX, CY, 1280);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.58, 'rgba(4,8,16,0.06)');
    g.addColorStop(0.84, `rgba(4,8,16,${a * 0.55})`);
    g.addColorStop(1, `rgba(2,5,12,${a})`);
    vctx.fillStyle = g;
    vctx.fillRect(0, 0, SCENE_W, SCENE_H);
  });
  if (cached) {
    c.drawImage(cached, 0, 0);
    return;
  }
  const g = c.createRadialGradient(CX, CY, 490, CX, CY, 1280);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.58, 'rgba(4,8,16,0.06)');
  g.addColorStop(0.84, `rgba(4,8,16,${a * 0.55})`);
  g.addColorStop(1, `rgba(2,5,12,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, SCENE_W, SCENE_H);
}

// ───────────────────────── 2.5D Parallax & Raw Chaos Helpers ─────────────────────────

function angledShadow25D(c: C, x: number, y: number, rx: number, ry: number, tiltX = 24, a = 0.48) {
  c.save();
  c.fillStyle = `rgba(2,5,12,${a * 0.52})`;
  c.beginPath();
  c.ellipse(x + tiltX, y + ry * 0.42, rx * 1.18, ry * 0.85, -0.08, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = `rgba(2,5,12,${a})`;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function explosionLightSpill25D(
  c: C,
  ex: number,
  ey: number,
  radius: number,
  groundY: number,
  color: string,
  intensity = 0.72,
) {
  if (intensity <= 0.01) return;
  glowAt(c, ex, ey, radius * 1.15, color, intensity * 0.85);
  glowAt(c, ex, ey, radius * 0.42, '#fff7d6', intensity * 0.94);
  if (groundY > 0 && groundY < SCENE_H) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const spillRx = radius * 1.55;
    const spillRy = Math.max(26, radius * 0.26);
    const rg = c.createRadialGradient(ex, groundY, 4, ex, groundY, spillRx);
    rg.addColorStop(0, withAlpha(color, Math.min(0.68, intensity * 0.72)));
    rg.addColorStop(0.45, withAlpha('#ff8c38', intensity * 0.3));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rg;
    c.beginPath();
    c.ellipse(ex, groundY, spillRx, spillRy, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
}

function recoilOffset(t: number, rateHz = 1.6, kick = 14): number {
  const phase = (t * rateHz) % 1;
  return phase < 0.14 ? -kick * (1 - phase / 0.14) : 0;
}

function parallaxMidground25D(
  s: S,
  horizonY: number,
  opts: { samSilhouettes?: boolean; smokePlumes?: number; shiftDir?: number; isArctic?: boolean } = {},
) {
  const { c, t, p, stylePreset } = s;
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
  const isFlir = stylePreset === 'FLIR_RECON';
  const shiftDir = opts.shiftDir ?? 1;
  const farShift = ((t * 14 * shiftDir) % 360) - 180;
  const midShift = ((t * 38 * shiftDir) % 420) - 210;
  const L = LIGHTS[p.light];

  // Plane 2: Distant smoking city / airfield / port silhouettes with warm amber horizon glow
  c.save();
  if (!isFlir) {
    c.fillStyle = isNeon ? 'rgba(20, 8, 48, 0.78)' : 'rgba(16, 22, 34, 0.54)';
    for (let i = 0; i < 9; i++) {
      const bx = 55 + i * 116 + farShift * 0.15;
      const bw = 38 + ((i * 23) % 34);
      const bh = 34 + ((i * 37) % 52);
      c.fillRect(bx, horizonY - bh - 12, bw, bh + 18);
      if (i % 3 === 1) {
        glowAt(c, bx + bw * 0.5, horizonY - bh * 0.45, 48, isNeon ? '#ff2a85' : '#f59e0b', 0.25);
      }
    }
  }

  // Layer (a) 0.2x far atmospheric horizon ridge silhouette + soft horizontal mist band
  c.fillStyle = isNeon
    ? 'rgba(28, 10, 62, 0.72)'
    : isFlir
      ? 'rgba(18, 26, 36, 0.72)'
      : isWarDoc
        ? withAlpha('#485260', 0.48)
        : withAlpha(opts.isArctic ? '#6f859f' : shadeHex(L.bot, -0.35), 0.42);
  c.beginPath();
  c.moveTo(-220, horizonY);
  for (let x = -220; x <= SCENE_W + 240; x += 120) {
    const h = 110 + 75 * Math.abs(Math.sin((x + farShift * 0.2) * 0.0058));
    c.lineTo(x, horizonY - h);
  }
  c.lineTo(SCENE_W + 240, horizonY);
  c.closePath();
  c.fill();
  if (isNeon) {
    c.strokeStyle = 'rgba(255, 42, 133, 0.75)';
    c.lineWidth = 2.2;
    c.stroke();
  }

  // Soft horizontal mist band separating distant silhouette from midground ridge
  const bandMist = c.createLinearGradient(0, horizonY - 96, 0, horizonY - 12);
  bandMist.addColorStop(0, 'rgba(255,255,255,0)');
  bandMist.addColorStop(0.5, withAlpha(isNeon ? '#c084fc' : isFlir ? '#64748b' : L.glow, p.light === 'night' ? 0.1 : 0.22));
  bandMist.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = bandMist;
  c.fillRect(0, horizonY - 96, SCENE_W, 84);

  // Layer (b) 0.6x midground ridge silhouette + distant SAM launchers / radar towers & smoke plumes
  const midCol = isNeon
    ? '#12052c'
    : isFlir
      ? '#0d141d'
      : isWarDoc
        ? '#353e4a'
        : opts.isArctic
          ? '#4d6076'
          : shadeHex(L.ground, -0.26);
  c.fillStyle = withAlpha(midCol, isNeon || isFlir ? 0.88 : 0.74);
  c.beginPath();
  c.moveTo(-240, horizonY + 12);
  for (let x = -240; x <= SCENE_W + 260; x += 90) {
    const h = 44 + 62 * Math.abs(Math.sin((x + midShift * 0.6) * 0.0085 + 1.4));
    c.lineTo(x, horizonY - h);
  }
  c.lineTo(SCENE_W + 260, horizonY + 12);
  c.closePath();
  c.fill();
  if (isNeon) {
    c.strokeStyle = 'rgba(0, 245, 255, 0.72)';
    c.lineWidth = 2;
    c.stroke();
  }

  if (opts.samSilhouettes !== false) {
    for (const sx of [165, 515, 865]) {
      const rx = sx + midShift * 0.12;
      const ry = horizonY - 38;
      c.fillStyle = isNeon ? '#1e0a42' : isFlir ? '#1e293b' : 'rgba(12,18,28,0.68)';
      c.fillRect(rx - 14, ry, 28, 22);
      c.strokeStyle = isNeon ? '#00f5ff' : isFlir ? '#ffb020' : 'rgba(12,18,28,0.72)';
      c.lineWidth = isNeon ? 2.8 : 4;
      c.beginPath();
      c.moveTo(rx - 6, ry + 4);
      c.lineTo(rx - 22, ry - 18);
      c.moveTo(rx + 6, ry + 4);
      c.lineTo(rx + 22, ry - 18);
      c.stroke();
    }
  }

  const plumes = (opts.smokePlumes ?? 3) + (isWarDoc ? 2 : 0);
  for (let i = 0; i < plumes; i++) {
    const px = 190 + i * (isWarDoc ? 225 : 310) + midShift * 0.18;
    glowAt(c, px, horizonY - 12, 46, isNeon ? '#ff2a85' : '#f97316', 0.24);
    for (let k = 0; k < 5; k++) {
      const f = (t * 0.22 + i * 0.29 + k * 0.2) % 1;
      c.fillStyle = isNeon
        ? `rgba(147,51,234,${0.26 * (1 - f)})`
        : isFlir
          ? `rgba(255,176,32,${0.26 * (1 - f)})`
          : isWarDoc
            ? `rgba(54,60,68,${0.38 * (1 - f)})`
            : `rgba(22,26,34,${0.28 * (1 - f)})`;
      c.beginPath();
      c.arc(px + f * 48, horizonY - 14 - f * 175, 18 + f * 38, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

function isStrayTracerSuppressedVariant(variant: string): boolean {
  return (
    variant === 'AWACS_SWEEP' ||
    variant === 'SAM_DISH_LOCK' ||
    variant === 'DOGFIGHT_FLARES' ||
    variant === 'SILO_HATCH_UNSEAL' ||
    variant === 'SATELLITE_RECON_ORBIT' ||
    variant === 'RADAR_JAMMING_BLACKOUT' ||
    variant === 'STOCK_MARKET_CRASH_BOARD' ||
    variant === 'PEACE_SUMMIT_SIGNING' ||
    variant === 'BOMBER_CARPET_RUN' ||
    variant === 'CRUISE_MISSILE_LOW_ALT' ||
    variant === 'DESTROYER_CIWS_INTERCEPT' ||
    variant === 'HARBOR_BLOCKADE_MINES' ||
    variant === 'CITY_NIGHT_CURFEW_SEARCHLIGHTS' ||
    variant === 'FATHER_DAUGHTER_BUNKER_RADIO' ||
    variant === 'MEDIC_RAIN_STRETCHER_CARRY' ||
    variant === 'MEMORIAL_BOOTS_HELMET_FIELD' ||
    variant === 'SURRENDER_WHITE_FLAG_RUINS' ||
    variant === 'CITY_CAPTURE_FLAG_RAISE' ||
    variant === 'SIM_CHOPPER_MAYDAY' ||
    variant === 'SIM_NIGHT_VISION' ||
    variant === 'OIL_REFINERY_INFERNO' ||
    variant === 'URBAN_BREACH_CONVOY' ||
    variant === 'TROOP_MARCH_MOBILIZATION' ||
    variant === 'INFANTRY_BATTALION_MARCH' ||
    variant === 'ARMORED_COLUMN_ADVANCE' ||
    variant === 'PARATROOPER_PARADE_LOAD' ||
    variant === 'AIR_MOBILIZATION' ||
    variant === 'MOUNTAIN_TROOP_COLUMN' ||
    variant === 'MECH_IFV_CONVOY' ||
    variant === 'TANK_COLUMN_ROLLOUT' ||
    variant === 'RESERVIST_MOBILIZATION' ||
    variant.startsWith('LIFE_')
  );
}

function chaosTracersAndDebris25D(s: S, groundY: number, intensity = 0.85, seed = 1) {
  const { c, t, stylePreset, p } = s;
  if (isStrayTracerSuppressedVariant(p.variant)) return;
  const sb = styleTheme(s, s.b);
  const sr = styleTheme(s, s.r);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  c.save();
  // Rapid tracer bursts crossing between Blue (left) and Red (right)
  const tracerCount = Math.max(4, Math.round(8 * intensity));
  for (let i = 0; i < tracerCount; i++) {
    const fromBlue = i % 2 === 0;
    const prog = (t * (1.85 + (i % 3) * 0.45) + i * 0.23 + seed * 0.17) % 1;
    const x0 = fromBlue ? 120 + (i % 3) * 75 : SCENE_W - 120 - (i % 3) * 75;
    const x1 = fromBlue ? 880 - (i % 2) * 140 : 190 + (i % 2) * 140;
    const y0 = groundY - 48 - (i % 4) * 32;
    const y1 = groundY - 76 - ((i * 37) % 140);
    const hx = lerp(x0, x1, prog);
    const hy = lerp(y0, y1, prog) - Math.sin(prog * Math.PI) * (32 + (i % 3) * 16);
    const tx = lerp(x0, x1, Math.max(0, prog - 0.11));
    const ty = lerp(y0, y1, Math.max(0, prog - 0.11)) - Math.sin(Math.max(0, prog - 0.11) * Math.PI) * (32 + (i % 3) * 16);
    const col = fromBlue ? sb.tracer : sr.tracer;
    if (isNeon) {
      c.strokeStyle = withAlpha(col, 0.35);
      c.lineWidth = 8.5;
      c.beginPath();
      c.moveTo(tx, ty);
      c.lineTo(hx, hy);
      c.stroke();
    }
    c.strokeStyle = withAlpha(col, isFlir ? 0.92 : 0.85);
    c.lineWidth = isNeon ? 3.2 : 3.6;
    c.beginPath();
    c.moveTo(tx, ty);
    c.lineTo(hx, hy);
    c.stroke();
    c.fillStyle = isNeon ? '#ffffff' : isFlir ? '#fef08a' : '#fffce0';
    c.beginPath();
    c.arc(hx, hy, isNeon ? 4.2 : 3.2, 0, Math.PI * 2);
    c.fill();
  }

  // Tumbling shrapnel/debris shards kicked up by impacts
  const shardCount = Math.max(5, Math.round(10 * intensity));
  for (let i = 0; i < shardCount; i++) {
    const phase = (t * (0.95 + (i % 3) * 0.25) + i * 0.31) % 1;
    const originX = 320 + ((i * 173 + seed * 41) % 440);
    const vx = ((i % 2 === 0 ? 1 : -1) * (45 + (i % 4) * 35));
    const sx = originX + vx * phase;
    const sy = groundY - 12 - Math.sin(phase * Math.PI) * (85 + (i % 5) * 34);
    c.save();
    c.translate(sx, sy);
    c.rotate(t * 7 + i * 1.4);
    c.fillStyle = isNeon
      ? i % 2 === 0 ? '#00f5ff' : '#ff2a85'
      : isFlir
        ? i % 3 === 0 ? '#fde047' : '#ffb020'
        : i % 3 === 0 ? '#f97316' : '#334155';
    c.strokeStyle = styleInk();
    c.lineWidth = 1.6 * styleLwScale();
    c.fillRect(-5, -2.5, 10, 5);
    c.strokeRect(-5, -2.5, 10, 5);
    c.restore();
  }
  c.restore();
}

function foregroundChaos25D(s: S, intensity = 0.72, isNightOptics = false) {
  const { c, t, b, r, p } = s;
  c.save();
  // Layer (d) 1.3x parallax drifting dust & ember sparks near camera
  const motes = Math.round(18 * intensity);
  for (let i = 0; i < motes; i++) {
    const px = ((i * 193 + t * 185 * (1.1 + (i % 3) * 0.22)) % (SCENE_W + 120)) - 60;
    const py = 460 + ((i * 137 + Math.sin(t * 1.8 + i) * 44 - t * 38) % 1080 + 1080) % 1080;
    const isEmber = i % 3 === 0 && p.light !== 'day';
    c.fillStyle = isEmber
      ? `rgba(255,${140 + (i % 5) * 20},48,${0.48 * intensity})`
      : `rgba(220,210,195,${0.14 * intensity})`;
    c.beginPath();
    c.ellipse(px, py, isEmber ? 3.2 : 18 + (i % 4) * 7, isEmber ? 2.2 : 6 + (i % 3) * 3, -0.2, 0, Math.PI * 2);
    c.fill();
  }

  // Stray edge-to-edge foreground bullets disabled here; combat tracers must originate from active firing weapons only.

  if (isNightOptics || p.light === 'night' || p.light === 'thermal') {
    const key = `optics|${isNightOptics ? 'nvg' : 'std'}`;
    const cached = getCachedVignetteCanvas(key, (vctx) => {
      const og = vctx.createRadialGradient(CX, CY, 520, CX, CY, 1180);
      og.addColorStop(0, 'rgba(0,0,0,0)');
      og.addColorStop(1, isNightOptics ? 'rgba(4,28,12,0.34)' : 'rgba(2,6,14,0.28)');
      vctx.fillStyle = og;
      vctx.fillRect(0, 0, SCENE_W, SCENE_H);
    });
    if (cached) {
      c.drawImage(cached, 0, 0);
    } else {
      const og = c.createRadialGradient(CX, CY, 520, CX, CY, 1180);
      og.addColorStop(0, 'rgba(0,0,0,0)');
      og.addColorStop(1, isNightOptics ? 'rgba(4,28,12,0.34)' : 'rgba(2,6,14,0.28)');
      c.fillStyle = og;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
    }
  }
  c.restore();
}

function isQuietOrInteriorVariant(variant: string): boolean {
  return (
    variant.startsWith('WAR_ROOM') ||
    variant.startsWith('EMERGENCY_CABINET') ||
    variant.startsWith('RED_PHONE') ||
    variant.startsWith('GENERAL_MAP_PIN') ||
    variant.startsWith('UN_COUNCIL') ||
    variant.startsWith('TICKER_') ||
    variant.startsWith('SWIFT_') ||
    variant.startsWith('CLEANROOM_') ||
    variant.startsWith('SANCTIONS_') ||
    variant.startsWith('BREAKING_NEWS') ||
    variant.startsWith('TIMELINE_WAR') ||
    variant.startsWith('CEASEFIRE_') ||
    variant.startsWith('COMMAND_BUNKER') ||
    variant.startsWith('DEFCON_') ||
    variant.startsWith('METRO_BUNKER') ||
    variant.startsWith('AIS_TRANSPONDER') ||
    variant.startsWith('SAT_COMMS_DISH_JAM') ||
    variant.startsWith('LNG_VALVE') ||
    variant.startsWith('CYBER_OPS') ||
    variant.startsWith('LIFE_') ||
    variant.startsWith('NEWSPAPER_') ||
    variant.startsWith('STAT_BAR') ||
    variant.startsWith('ESCALATION_') ||
    variant === 'COVERT_OPS_WAR_ROOM' ||
    variant === 'SUBMARINE_TORPEDO_AMBUSH' ||
    variant === 'CYBER_GRID_BREACH' ||
    variant === 'SATELLITE_RECON_ORBIT' ||
    variant === 'RADAR_JAMMING_BLACKOUT' ||
    variant === 'STOCK_MARKET_CRASH_BOARD' ||
    variant === 'PEACE_SUMMIT_SIGNING' ||
    variant === 'AIRPORT_EVACUATION_CHAOS' ||
    variant === 'CITY_NIGHT_CURFEW_SEARCHLIGHTS' ||
    variant === 'NIGHT_CURFEW_BLACKOUT' ||
    variant === 'MAP_PIN_STRIKE' ||
    variant === 'FATHER_DAUGHTER_BUNKER_RADIO' ||
    variant === 'MEMORIAL_BOOTS_HELMET_FIELD' ||
    variant === 'SURRENDER_WHITE_FLAG_RUINS' ||
    variant === 'AWACS_SWEEP' ||
    variant === 'SAM_DISH_LOCK' ||
    variant === 'DOGFIGHT_FLARES' ||
    variant === 'SILO_HATCH_UNSEAL' ||
    variant === 'CUTSCENE_HOME_FRONT_WAIT' ||
    variant === 'CUTSCENE_LAST_TRANSMISSION' ||
    variant === 'CUTSCENE_WAR_ROOM_SATIRE' ||
    variant === 'CUTSCENE_EMPTY_OUTPOST_DAWN'
  );
}

// ───────────────────────── unit silhouettes (faction-skinned) ─────────────────────────

function resolveFighterRigFamily(rawTh: FactionTheme, hw: CountryHardwareProfile): FighterRigFamily {
  const iso = (rawTh.id || '').trim().toUpperCase();
  if (WESTERN_NATO_ISOS.has(iso)) return 'f35';
  if (EASTERN_SOVIET_ISOS.has(iso) || PLA_CHINESE_ISOS.has(iso)) return 'su30';

  if (
    hw.key === 'RUSSIA' ||
    hw.key === 'INDIA' ||
    hw.key === 'NORTH_KOREA' ||
    hw.key === 'UKRAINE' ||
    hw.key === 'CHINA' ||
    hw.key === 'PAKISTAN' ||
    hw.key === 'IRAN' ||
    hw.fighter === 'twin_flanker' ||
    hw.fighter === 'canard_stealth'
  ) {
    return 'su30';
  }
  return 'f35';
}

function drawFighterMissile(
  s: S,
  rawTh: FactionTheme,
  x: number,
  y: number,
  ang: number,
  k: number,
  body = '#e8edf5',
  flame = true,
) {
  const { c, t, stylePreset, era } = s;
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const hw = resolveCountryHardware(rawTh);
  const fighterFamily = resolveFighterRigFamily(rawTh, hw);
  const missileImg = era === 'MODERN' && !isNeon && !isFlir ? getFighterMissileImage(fighterFamily) : null;

  if (missileImg) {
    const mW = 108;
    const mH = mW * (fighterFamily === 'su30' ? 182 / 900 : 159 / 900);
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.scale(k, k);
    if (flame) {
      const flen = 96 + Math.sin(t * 58) * 16;
      glowAt(c, -mW * 0.56, 0, 52, '#ff8a2a', 0.58);
      const g = c.createLinearGradient(-mW * 0.45, 0, -mW * 0.45 - flen, 0);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, 'rgba(255,165,45,0.92)');
      g.addColorStop(1, 'rgba(255,80,20,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-mW * 0.45, -7);
      c.lineTo(-mW * 0.45 - flen, 0);
      c.lineTo(-mW * 0.45, 7);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(-mW * 0.45, -2.8);
      c.lineTo(-mW * 0.45 - 26, 0);
      c.lineTo(-mW * 0.45, 2.8);
      c.closePath();
      c.fill();
    }
    c.drawImage(missileImg, -mW * 0.5, -mH * 0.5, mW, mH);
    c.restore();
    return;
  }

  missile(c, x, y, ang, k, body, t, flame, rawTh);
}

/** Country-accurate 2.5D fighter silhouette: Tejas/Rafale delta-canard, J-20 canard-stealth, F-35/F-22 stealth-chine, Su-35/Su-30MKI twin-flanker, or JF-17/F-16 multirole. */
function jet(s: S, rawTh: FactionTheme, x: number, y: number, k: number, flip = false, burn = 1) {
  const { c, t, stylePreset, era } = s;
  const side = sideOf(s, rawTh);
  const th = styleTheme(s, rawTh);
  const hw = resolveCountryHardware(rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const flicker = 0.85 + 0.25 * Math.sin(t * 28);
  const tremor = Math.sin(t * 1.6 + x * 0.03) * 1.4;

  // Historical Era: WWI Biplane or WWII Prop Fighter (spinning propeller blur, zero jet afterburners)
  if (era === 'WWI') {
    c.save();
    c.translate(x, y + tremor * 1.4);
    c.scale(flip ? -k : k, k);
    const wingCol = isFlir ? '#fbbf24' : shadeHex(th.armorHighlight, 0.06);
    const fuseCol = isFlir ? '#f59e0b' : th.armor;
    const strutCol = '#47301d';

    // Tail skid + wire bracing
    c.strokeStyle = styleInk();
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-48, 8);
    c.lineTo(-56, 17);
    c.stroke();

    // Far upper wingtip extension + vertical tailfin with flag livery
    poly(c, [[-12, -24], [30, -24], [24, -36], [-18, -36]], th.armorShadow, 2.2);
    const wwiFin = new Path2D();
    wwiFin.moveTo(-42, -5);
    wwiFin.lineTo(-58, -28);
    wwiFin.lineTo(-66, -24);
    wwiFin.lineTo(-60, 4);
    wwiFin.closePath();
    fillPathWithFlag(c, rawTh, wwiFin, -66, -28, 24, 32, side);
    c.strokeStyle = styleInk();
    c.lineWidth = 2.2 * styleLwScale();
    c.stroke(wwiFin);

    // Tapered fabric-and-wood fuselage
    poly(
      c,
      [[42, -10], [48, -2], [46, 9], [16, 11], [-58, 4], [-58, -5], [14, -10]],
      fuseCol,
      3 * styleLwScale(),
    );
    // Open cockpit + goggled pilot head
    c.fillStyle = '#0f172a';
    c.beginPath();
    c.ellipse(0, -10, 9, 4.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#92400e';
    c.beginPath();
    c.arc(-1, -14, 5.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = styleInk();
    c.lineWidth = 2;
    c.stroke();

    // Upper & lower biplane wings + wooden interplane struts & rigging X-wires
    rrect(c, -22, -28, 60, 10, 4, wingCol, 2.6);
    rrect(c, -18, 6, 52, 9, 4, th.armorHighlight, 2.5);
    c.strokeStyle = strutCol;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-10, -18);
    c.lineTo(-8, 6);
    c.moveTo(22, -18);
    c.lineTo(20, 6);
    c.stroke();
    c.strokeStyle = 'rgba(226,232,240,0.45)';
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(-10, -18);
    c.lineTo(20, 6);
    c.moveTo(22, -18);
    c.lineTo(-8, 6);
    c.stroke();

    // Blunt rotary cowling + spinning wooden propeller disc
    rrect(c, 40, -11, 12, 21, 5, '#64748b', 2.4);
    const propAng = t * 44;
    c.fillStyle = 'rgba(226, 232, 240, 0.34)';
    c.beginPath();
    c.ellipse(54, -1, 4.5, 30, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#78350f';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(54, -Math.sin(propAng) * 28);
    c.lineTo(54, Math.sin(propAng) * 28);
    c.stroke();
    if (!isFlir) drawCountryRoundel(c, hw, -22, 0, 4.6);

    c.restore();
    return;
  }

  if (era === 'WWII') {
    c.save();
    c.translate(x, y + tremor);
    c.scale(flip ? -k : k, k);
    const wingShade = th.armorShadow;
    const bodyCol = isNeon ? th.armor : th.armor;

    // Wingtip vapor whispers (prop wash)
    for (const tipY of [-26, 26]) {
      const trailLen = 62 + Math.sin(t * 16 + tipY) * 12;
      const vGrad = c.createLinearGradient(-22, tipY, -22 - trailLen, tipY);
      vGrad.addColorStop(0, 'rgba(235, 245, 255, 0.45)');
      vGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
      c.strokeStyle = vGrad;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-18, tipY);
      c.lineTo(-18 - trailLen, tipY + Math.cos(t * 9) * 2.5);
      c.stroke();
    }

    // Far tapered wing
    poly(c, [[-10, -5], [-16, -28], [6, -26], [24, -6]], wingShade, 2.3);

    // Classic rounded WWII vertical tailfin with flag livery
    const ww2Fin = new Path2D();
    ww2Fin.moveTo(-30, -6);
    ww2Fin.quadraticCurveTo(-48, -38, -62, -32);
    ww2Fin.lineTo(-56, -4);
    ww2Fin.closePath();
    fillPathWithFlag(c, rawTh, ww2Fin, -62, -36, 32, 32, side);
    c.strokeStyle = isNeon ? th.primary : styleInk();
    c.lineWidth = 2.3 * styleLwScale();
    c.stroke(ww2Fin);

    // Sleek inline-nose fuselage (P-51 Mustang / Spitfire / Bf-109 silhouette)
    poly(
      c,
      [[58, -4], [64, 2], [54, 9], [16, 11], [-58, 6], [-58, -5], [14, -10], [42, -9]],
      bodyCol,
      2.9 * styleLwScale(),
    );
    // Exhaust manifold stubs along nose
    c.fillStyle = '#334155';
    for (let ex = 24; ex <= 46; ex += 7) {
      c.fillRect(ex, -2, 4, 3);
    }

    // Near tapered elliptical/trapezoidal wing + gun fairings + invasion stripe
    poly(c, [[-12, 4], [-18, 28], [6, 28], [26, 6]], th.armorHighlight, 2.6);
    c.fillStyle = '#f8fafc';
    c.fillRect(-4, 14, 14, 3.5);
    c.fillStyle = INK;
    c.fillRect(0, 14, 3, 3.5);
    c.fillRect(6, 14, 3, 3.5);

    // Bubble / greenhouse framed cockpit canopy
    c.beginPath();
    c.moveTo(-8, -8);
    c.quadraticCurveTo(8, -22, 26, -7.5);
    c.closePath();
    fs(c, isNeon ? th.visor : '#bae6fd', 2.1);
    c.strokeStyle = styleInk();
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(4, -15);
    c.lineTo(4, -8);
    c.moveTo(15, -14);
    c.lineTo(14, -7.5);
    c.stroke();

    // Spinner cone + high-RPM spinning propeller blur disc
    poly(c, [[58, -5], [71, 1], [58, 7]], th.primary, 2.2);
    const propSpin = t * 58;
    c.fillStyle = 'rgba(226, 232, 240, 0.36)';
    c.beginPath();
    c.ellipse(66, 1, 5.5, 34, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    c.lineWidth = 2.8;
    c.beginPath();
    c.moveTo(66, -Math.abs(Math.sin(propSpin)) * 32 - 4);
    c.lineTo(66, Math.abs(Math.sin(propSpin)) * 32 + 4);
    c.stroke();
    if (!isNeon && !isFlir) drawCountryRoundel(c, hw, -28, 1, 4.8);

    c.restore();
    return;
  }

  const fighterFamily = resolveFighterRigFamily(rawTh, hw);
  const airframeImg = !isNeon && !isFlir ? getFighterAirframeImage(fighterFamily) : null;
  if (airframeImg) {
    const airW = fighterFamily === 'su30' ? 168 : 158;
    const airH = airW * (fighterFamily === 'su30' ? 240 / 900 : 221 / 900);
    const tintedAirframe = getTintedRigPart(airframeImg, th.armor, rawTh.id ? 0.16 : 0);

    c.save();
    c.translate(x, y + tremor);
    c.scale(flip ? -k : k, k);

    for (const tipY of [-16, 16]) {
      const trailLen = 90 + Math.sin(t * 18 + tipY) * 16;
      const vGrad = c.createLinearGradient(-48, tipY, -48 - trailLen, tipY);
      vGrad.addColorStop(0, 'rgba(235, 245, 255, 0.58)');
      vGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.2)');
      vGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
      c.strokeStyle = vGrad;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(-48, tipY);
      c.quadraticCurveTo(-48 - trailLen * 0.5, tipY + Math.sin(t * 11 + tipY) * 2.2, -48 - trailLen, tipY + Math.cos(t * 9) * 3.0);
      c.stroke();
    }

    if (burn > 0) {
      const exhaustX = fighterFamily === 'su30' ? -68 : -61;
      const nozzles = fighterFamily === 'su30' ? [8.5, 11.5] : [7.1];
      const glowY = fighterFamily === 'su30' ? 10 : 7.1;
      glowAt(c, exhaustX - 10, glowY, 54 * burn, '#fb923c', 0.36 * Math.min(1.2, burn));
      for (const nozzleY of nozzles) {
        const plumeLen = 54 * burn * flicker;
        const g = c.createLinearGradient(exhaustX, nozzleY, exhaustX - plumeLen, nozzleY);
        g.addColorStop(0, '#fff9d6');
        g.addColorStop(0.42, 'rgba(251, 146, 60, 0.92)');
        g.addColorStop(1, 'rgba(251, 146, 60, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(exhaustX, nozzleY - 4);
        c.lineTo(exhaustX - plumeLen, nozzleY);
        c.lineTo(exhaustX, nozzleY + 4);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(56, 189, 248, 0.9)';
        c.beginPath();
        c.moveTo(exhaustX, nozzleY - 2.2);
        c.lineTo(exhaustX - plumeLen * 0.65, nozzleY);
        c.lineTo(exhaustX, nozzleY + 2.2);
        c.closePath();
        c.fill();
      }
    }

    c.drawImage(tintedAirframe, -airW * 0.5, -airH * 0.5, airW, airH);
    drawCountryRoundel(c, hw, -28, 3, 4.4);
    c.restore();
    return;
  }

  const isDeltaCanard = hw.fighter === 'delta_canard' || hw.fighter === 'canard_stealth';
  const isStealthChine = hw.fighter === 'stealth_chine' || hw.fighter === 'canard_stealth';
  const isTwinFlanker = hw.fighter === 'twin_flanker';

  c.save();
  c.translate(x, y + tremor);
  c.scale(flip ? -k : k, k);

  // 1. Wingtip aerodynamic condensation / plasma trails
  for (const tipY of [-30, 30]) {
    const trailLen = 96 + Math.sin(t * 18 + tipY) * 18;
    const vGrad = c.createLinearGradient(-44, tipY, -44 - trailLen, tipY);
    vGrad.addColorStop(0, isNeon ? withAlpha(th.primary, 0.85) : 'rgba(235, 245, 255, 0.65)');
    vGrad.addColorStop(0.55, isNeon ? withAlpha(th.primary, 0.28) : 'rgba(226, 232, 240, 0.22)');
    vGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    c.strokeStyle = vGrad;
    c.lineWidth = isNeon ? 3.2 : 2.6;
    c.beginPath();
    c.moveTo(-42, tipY);
    c.quadraticCurveTo(-42 - trailLen * 0.5, tipY + Math.sin(t * 11 + tipY) * 2.5, -42 - trailLen, tipY + Math.cos(t * 9) * 3.5);
    c.stroke();
  }

  // 2. Afterburner plumes + Mach shock diamonds
  if (burn > 0) {
    const burnGlow = isNeon ? th.primary : isFlir ? '#fff3c4' : '#fb923c';
    glowAt(c, -60, 0, (isFlir ? 74 : 56) * burn, burnGlow, isFlir ? 0.62 : 0.36 * Math.min(1.2, burn));
    const nozzles = hw.fighter === 'light_multirole' ? [0] : [-4.5, 4.5];
    for (const nozzleY of nozzles) {
      const plumeLen = 58 * burn * flicker;
      const g = c.createLinearGradient(-46, nozzleY, -46 - plumeLen, nozzleY);
      g.addColorStop(0, isNeon ? '#ffffff' : isFlir ? '#ffffff' : '#fff9d6');
      g.addColorStop(0.42, isNeon ? withAlpha(th.primary, 0.92) : isFlir ? 'rgba(255, 196, 60, 0.95)' : 'rgba(251, 146, 60, 0.92)');
      g.addColorStop(1, 'rgba(251, 146, 60, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-46, nozzleY - 4.2);
      c.lineTo(-46 - plumeLen, nozzleY);
      c.lineTo(-46, nozzleY + 4.2);
      c.closePath();
      c.fill();

      c.fillStyle = isNeon ? withAlpha(th.highlight, 0.95) : 'rgba(56, 189, 248, 0.92)';
      c.beginPath();
      c.moveTo(-46, nozzleY - 2.4);
      c.lineTo(-46 - plumeLen * 0.68, nozzleY);
      c.lineTo(-46, nozzleY + 2.4);
      c.closePath();
      c.fill();

      for (let d = 0; d < 3; d++) {
        const dx = -52 - d * (12 * flicker);
        const dw = 4.8 - d * 0.9;
        const dh = 2.4 - d * 0.4;
        c.fillStyle = d === 0 ? '#ffffff' : isNeon ? th.primary : '#fef08a';
        c.beginPath();
        c.moveTo(dx + dw, nozzleY);
        c.lineTo(dx, nozzleY - dh);
        c.lineTo(dx - dw, nozzleY);
        c.lineTo(dx, nozzleY + dh);
        c.closePath();
        c.fill();
      }
    }
  }

  // 3. Far wing (country-accurate planform)
  if (isNeon) {
    poly(c, [[-28, -4], [-54, -34], [-18, -32], [22, -5]], th.armorShadow, 2.5);
  } else if (isDeltaCanard) {
    // Broad cropped delta wing + forward canard foreplane
    poly(c, [[-34, -4], [-40, -34], [-12, -32], [18, -5]], th.armorShadow, 2.5);
    poly(c, [[20, -6], [10, -19], [24, -18], [34, -6]], th.armorShadow, 2.2);
  } else if (isStealthChine) {
    poly(c, [[-26, -4], [-38, -32], [-10, -32], [22, -5]], th.armorShadow, 2.5);
  } else {
    poly(c, [[-22, -4], [-44, -30], [-28, -30], [16, -5]], th.armorShadow, 2.5);
  }

  // 4. Vertical tail fin(s) with faction flag livery
  if (isTwinFlanker || isStealthChine) {
    // Far canted/twin stabilizer
    poly(c, [[-30, -8], [-48, -38], [-58, -38], [-48, -8]], th.armorShadow, 2.1);
  }
  const fin = new Path2D();
  if (isStealthChine) {
    // Outward-canted F-35/F-22/J-20 stealth tail
    fin.moveTo(-22, -8);
    fin.lineTo(-42, -36);
    fin.lineTo(-56, -34);
    fin.lineTo(-46, -8);
  } else if (isTwinFlanker) {
    // Tall swept Flanker fin + rear tailboom sting
    fin.moveTo(-22, -8);
    fin.lineTo(-44, -46);
    fin.lineTo(-56, -46);
    fin.lineTo(-48, -8);
  } else {
    // Single swept fin (Tejas / Rafale / JF-17 / F-16)
    fin.moveTo(-24, -8);
    fin.lineTo(-48, -44);
    fin.lineTo(-60, -44);
    fin.lineTo(-52, -8);
  }
  fin.closePath();
  fillPathWithFlag(c, rawTh, fin, -60, -46, 38, 38, side);
  c.strokeStyle = isNeon ? th.primary : styleInk();
  c.lineWidth = 2.4 * styleLwScale();
  c.stroke(fin);

  // 5. Country-accurate fuselage (stealth chine vs Flanker LERX + tail sting vs delta)
  const body = new Path2D();
  if (isStealthChine) {
    body.moveTo(78, 1);
    body.lineTo(42, -6);
    body.lineTo(14, -9.5);
    body.lineTo(-30, -10);
    body.lineTo(-48, -6.5);
    body.lineTo(-44, 6);
    body.lineTo(-24, 8);
    body.lineTo(36, 7);
  } else if (isTwinFlanker) {
    body.moveTo(80, 3);
    body.lineTo(44, -7.5);
    body.lineTo(12, -10);
    body.lineTo(-32, -9.5);
    body.lineTo(-58, -4);
    body.lineTo(-58, 3);
    body.lineTo(-34, 8);
    body.lineTo(32, 7.5);
  } else {
    body.moveTo(74, 1.5);
    body.lineTo(36, -6.5);
    body.lineTo(14, -9);
    body.lineTo(-28, -9.5);
    body.lineTo(-46, -6);
    body.lineTo(-46, 6);
    body.lineTo(-26, 8);
    body.lineTo(28, 7.5);
  }
  body.closePath();
  c.fillStyle = th.armor;
  c.fill(body);
  c.strokeStyle = isNeon ? th.primary : styleInk();
  c.lineWidth = 3 * styleLwScale();
  c.lineJoin = 'round';
  c.stroke(body);

  // Panel seam lines & top rim highlight
  c.strokeStyle = isNeon ? th.highlight : isFlir ? '#ffb020' : 'rgba(255,255,255,0.58)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-26, -8.5);
  c.lineTo(35, -5.8);
  c.lineTo(68, 0.5);
  c.stroke();

  c.fillStyle = isFlir ? '#ffb020' : '#0f172a';
  c.fillRect(-48, -6.8, 5, 4.6);
  c.fillRect(-48, 2.2, 5, 4.6);
  c.fillStyle = th.armorHighlight;
  c.fillRect(-26, -7, 48, 2.8);
  c.fillStyle = th.primary;
  c.fillRect(-24, 0, 24, 3.8);

  // 6. Near wing + canards + country roundel + missiles/plasma emitters
  if (isNeon) {
    poly(c, [[-26, 4], [-52, 34], [-14, 32], [22, 5]], th.armorHighlight, 2.6);
    c.strokeStyle = th.primary;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-48, 32);
    c.lineTo(16, 6);
    c.stroke();
    c.fillStyle = th.visor;
    c.fillRect(-38, 29, 22, 4);
  } else if (isDeltaCanard) {
    poly(c, [[-34, 4], [-40, 34], [-8, 32], [18, 5]], th.armorHighlight, 2.8);
    // Forward delta canard foreplane (Tejas/Rafale/J-20)
    poly(c, [[20, 4], [10, 18], [24, 17], [34, 5]], th.armorHighlight, 2.4);
    c.fillStyle = '#f8fafc';
    c.fillRect(-16, 16, 26, 3.6);
    c.fillStyle = th.tracer;
    c.fillRect(5, 16, 5, 3.6);
  } else {
    poly(c, [[-20, 4], [-42, 30], [-26, 30], [16, 5]], th.armorHighlight, 2.8);
    c.strokeStyle = 'rgba(9,13,22,0.45)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-34, 24);
    c.lineTo(-4, 6);
    c.stroke();
    c.fillStyle = '#f8fafc';
    c.fillRect(-16, 13.5, 28, 3.6);
    c.fillStyle = th.tracer;
    c.fillRect(7, 13.5, 5, 3.6);
  }

  // Country Roundel / National Insignia on fuselage & wing
  if (!isNeon && !isFlir) {
    drawCountryRoundel(c, hw, -20, 17, 5.2);
  }

  // 7. Canopy
  const canopyGrad = c.createLinearGradient(6, -18, 36, -4);
  if (isNeon) {
    canopyGrad.addColorStop(0, th.shadow);
    canopyGrad.addColorStop(0.5, th.visor);
    canopyGrad.addColorStop(1, '#ffffff');
  } else if (isFlir) {
    canopyGrad.addColorStop(0, '#92400e');
    canopyGrad.addColorStop(0.6, '#fde047');
    canopyGrad.addColorStop(1, '#ffffff');
  } else {
    canopyGrad.addColorStop(0, '#92400e');
    canopyGrad.addColorStop(0.45, '#f59e0b');
    canopyGrad.addColorStop(0.8, '#fde047');
    canopyGrad.addColorStop(1, '#b45309');
  }
  c.beginPath();
  c.moveTo(4, -7.5);
  c.quadraticCurveTo(20, -21, 38, -4.5);
  c.lineTo(10, -4.5);
  c.closePath();
  fs(c, isNeon ? th.visor : '#f59e0b', 2.2);
  c.fillStyle = canopyGrad;
  c.fill();

  c.restore();
}

function dampedBarrelRecoil(ageSec: number, peakPx = 15, durationSec = 0.35): number {
  if (ageSec < 0 || ageSec > durationSec) return 0;
  if (ageSec < 0.045) return lerp(0, peakPx, ease(ageSec / 0.045));
  const r = clamp01((ageSec - 0.045) / Math.max(0.01, durationSec - 0.045));
  return Math.max(0, peakPx * Math.pow(1 - r, 1.85) * Math.cos(r * Math.PI * 0.45));
}

interface TankRigSpec {
  hullW: number;
  hullRatio: number;
  ringXFrac: number;
  ringYFrac: number;
  turretW: number;
  turretRatio: number;
  turretPivotXFrac: number;
  turretPivotYFrac: number;
  mantletXFrac: number;
  mantletYFrac: number;
  barrelW: number;
  barrelRatio: number;
  barrelPivotXFrac: number;
  barrelPivotYFrac: number;
  barrelBoreEndFrac: number;
}

const TANK_RIG_SPECS: Record<TankRigFamily, TankRigSpec> = {
  t90: {
    hullW: 216,
    hullRatio: 275 / 900,
    ringXFrac: 0.49,
    ringYFrac: 0.145,
    turretW: 142,
    turretRatio: 458 / 900,
    turretPivotXFrac: 0.51,
    turretPivotYFrac: 0.945,
    mantletXFrac: 0.82,
    mantletYFrac: 0.66,
    barrelW: 128,
    barrelRatio: 131 / 900,
    barrelPivotXFrac: 0.06,
    barrelPivotYFrac: 0.508,
    barrelBoreEndFrac: 0.9922,
  },
  abrams: {
    hullW: 218,
    hullRatio: 285 / 900,
    ringXFrac: 0.465,
    ringYFrac: 0.145,
    turretW: 160,
    turretRatio: 421 / 900,
    turretPivotXFrac: 0.582,
    turretPivotYFrac: 0.965,
    mantletXFrac: 0.915,
    mantletYFrac: 0.625,
    barrelW: 138,
    barrelRatio: 141 / 900,
    barrelPivotXFrac: 0.095,
    barrelPivotYFrac: 0.5,
    barrelBoreEndFrac: 0.9922,
  },
  type99a: {
    hullW: 216,
    hullRatio: 274 / 900,
    ringXFrac: 0.48,
    ringYFrac: 0.145,
    turretW: 156,
    turretRatio: 549 / 900,
    turretPivotXFrac: 0.582,
    turretPivotYFrac: 0.968,
    mantletXFrac: 0.885,
    mantletYFrac: 0.715,
    barrelW: 132,
    barrelRatio: 131 / 899,
    barrelPivotXFrac: 0.065,
    barrelPivotYFrac: 0.5,
    barrelBoreEndFrac: 0.9922,
  },
};

const EASTERN_SOVIET_ISOS = new Set(['RU', 'IN', 'KP', 'UA']);
const WESTERN_NATO_ISOS = new Set(['US', 'JP', 'KR', 'DE', 'FR', 'GB', 'CA', 'IL', 'TW']);
const PLA_CHINESE_ISOS = new Set(['CN', 'PK']);

function resolveTankRigFamily(rawTh: FactionTheme, hw: CountryHardwareProfile): TankRigFamily {
  const iso = (rawTh.id || '').trim().toUpperCase();
  if (EASTERN_SOVIET_ISOS.has(iso)) return 't90';
  if (WESTERN_NATO_ISOS.has(iso)) return 'abrams';
  if (PLA_CHINESE_ISOS.has(iso)) return 'type99a';

  if (hw.key === 'RUSSIA' || hw.key === 'INDIA' || hw.key === 'NORTH_KOREA' || hw.key === 'UKRAINE' || hw.key === 'IRAN') {
    return 't90';
  }
  if (hw.key === 'CHINA' || hw.key === 'PAKISTAN' || hw.tank === 'ztz_wedge' || hw.tank === 'alkhalid_wedge') {
    return 'type99a';
  }
  if (
    hw.key === 'USA' ||
    hw.key === 'NATO' ||
    hw.key === 'JAPAN' ||
    hw.key === 'SOUTH_KOREA' ||
    hw.key === 'TAIWAN' ||
    hw.key === 'ISRAEL' ||
    hw.tank === 'abrams_angular' ||
    rawTh.id === 'cyan_gold' ||
    rawTh.id === 'nato'
  ) {
    return 'abrams';
  }
  return 't90';
}

const rigTintCache = new Map<string, HTMLCanvasElement>();

function getTintedRigPart(img: HTMLImageElement, armorHex: string, tintStrength = 0.24): CanvasImageSource {
  if (typeof document === 'undefined' || tintStrength <= 0) return img;
  const key = `${img.src}|${armorHex}|${tintStrength.toFixed(2)}`;
  const cached = rigTintCache.get(key);
  if (cached) return cached;

  const w = Math.min(540, img.naturalWidth || img.width);
  const h = Math.max(1, Math.round((w * (img.naturalHeight || img.height)) / Math.max(1, img.naturalWidth || img.width)));
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return img;

  octx.drawImage(img, 0, 0, w, h);
  octx.save();
  // Shift midtone hue gently toward national armor camo while preserving black Borderlands ink
  octx.globalCompositeOperation = 'source-atop';
  octx.fillStyle = armorHex;
  octx.globalAlpha = tintStrength * 0.26;
  octx.fillRect(0, 0, w, h);
  octx.globalCompositeOperation = 'color';
  octx.globalAlpha = Math.min(0.45, tintStrength * 1.15);
  octx.fillRect(0, 0, w, h);
  // Restore original sprite alpha mask so transparent pixels never pick up a rectangular color box
  octx.globalCompositeOperation = 'destination-in';
  octx.globalAlpha = 1;
  octx.drawImage(img, 0, 0, w, h);
  octx.restore();

  if (rigTintCache.size >= 12) {
    const oldest = rigTintCache.keys().next().value;
    if (oldest) {
      const oldCanvas = rigTintCache.get(oldest);
      if (oldCanvas) { oldCanvas.width = 0; oldCanvas.height = 0; }
      rigTintCache.delete(oldest);
    }
  }
  rigTintCache.set(key, off);
  return off;
}

function getTankMuzzleWorldPos(
  s: S,
  rawTh: FactionTheme,
  x: number,
  y: number,
  k: number,
  flip = false,
  gun = 0,
  recoil = 0,
): { x: number; y: number; angle: number } {
  const { t, stylePreset, era } = s;
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const vibe = isNeon ? Math.sin(t * 2.2 + x * 0.04) * 1.8 : Math.sin(t * 2.4 + x * 0.04) * 1.0;
  const recoilSlide = Math.min(0, -Math.abs(recoil));
  const hw = resolveCountryHardware(rawTh);
  const rigFamily = resolveTankRigFamily(rawTh, hw);
  const tankRig = !isNeon && !isFlir ? getTankRigImages(rigFamily) : null;
  let lx = 0;
  let ly = 0;
  let effGun = gun;

  if (era === 'WWI') {
    const rockPitch = Math.sin(t * 2.4 + x * 0.018) * 0.042;
    const sponsonCyc = (t * 0.44 + Math.abs(x) * 0.002) % 1;
    const sponsonRec = sponsonCyc < 0.18 ? -6 * (1 - sponsonCyc / 0.18) : 0;
    const px = 18 + sponsonRec + Math.cos(gun * 0.7) * 52;
    const py = -12 + Math.sin(gun * 0.7) * 52;
    const cR = Math.cos(rockPitch);
    const sR = Math.sin(rockPitch);
    lx = px * cR - py * sR;
    ly = vibe + Math.abs(rockPitch) * 24 + px * sR + py * cR;
    effGun = gun * 0.7 + rockPitch;
  } else if (era === 'WWII') {
    const shotCyc = (t * 0.56 + Math.abs(x) * 0.0027) % 1;
    const gunRecoil = shotCyc < 0.22 ? -13 * (1 - shotCyc / 0.22) : 0;
    const hullPitch = shotCyc < 0.22 ? -0.024 * (1 - shotCyc / 0.22) : 0;
    const px = 10 + gunRecoil + Math.cos(gun) * 131 - Math.sin(gun) * -0.5;
    const py = -34 + Math.sin(gun) * 131 + Math.cos(gun) * -0.5;
    const cR = Math.cos(hullPitch);
    const sR = Math.sin(hullPitch);
    lx = px * cR - py * sR;
    ly = vibe + px * sR + py * cR;
    effGun = gun + hullPitch;
  } else if (tankRig) {
    const spec = TANK_RIG_SPECS[rigFamily];
    const hullH = spec.hullW * spec.hullRatio;
    const hullX = -spec.hullW * 0.5;
    const hullY = 41 - hullH;
    const ringX = hullX + spec.ringXFrac * spec.hullW;
    const ringY = hullY + spec.ringYFrac * hullH;
    const turretH = spec.turretW * spec.turretRatio;
    const turretX = ringX - spec.turretPivotXFrac * spec.turretW;
    const turretY = ringY - spec.turretPivotYFrac * turretH;
    const mantletX = turretX + spec.mantletXFrac * spec.turretW;
    const mantletY = turretY + spec.mantletYFrac * turretH;
    const localTipX = (spec.barrelBoreEndFrac - spec.barrelPivotXFrac) * spec.barrelW + recoilSlide;
    lx = mantletX + Math.cos(gun) * localTipX;
    ly = vibe + mantletY + Math.sin(gun) * localTipX;
  } else if (isNeon) {
    const localTipX = 126 + recoilSlide;
    lx = 14 + Math.cos(gun) * localTipX - Math.sin(gun) * -1;
    ly = vibe - 32 + Math.sin(gun) * localTipX + Math.cos(gun) * -1;
  } else {
    const localTipX = 137 + recoilSlide;
    lx = 14 + Math.cos(gun) * localTipX - Math.sin(gun) * -0.5;
    ly = vibe - 32 + Math.sin(gun) * localTipX + Math.cos(gun) * -0.5;
  }

  return {
    x: x + (flip ? -1 : 1) * k * lx,
    y: y + k * ly,
    angle: flip ? Math.PI - effGun : effGun,
  };
}

function tank(s: S, rawTh: FactionTheme, x: number, y: number, k: number, flip = false, gun = 0, flag = true, recoil = 0, moving = true) {
  const { c, t, stylePreset, era } = s;
  const th = styleTheme(s, rawTh);
  const hw = resolveCountryHardware(rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const vibe = isNeon ? Math.sin(t * 2.2 + x * 0.04) * 1.8 : Math.sin(t * 2.4 + x * 0.04) * 1.0;
  const wheelAng = moving ? t * 8.5 : 0;

  // Historical Era: WWI Mark V Rhomboid Tank (heavy rocking mud crawl + slower cleats + sponson fire)
  if (era === 'WWI') {
    const rockPitch = Math.sin(t * 2.4 + x * 0.018) * 0.042;
    const sponsonCyc = (t * 0.44 + Math.abs(x) * 0.002) % 1;
    const sponsonRec = sponsonCyc < 0.18 ? -6 * (1 - sponsonCyc / 0.18) : 0;
    c.save();
    c.translate(x, y);
    c.scale(flip ? -k : k, k);
    contactShadow(c, 0, 40, 102, 13, 0.48);
    c.translate(0, vibe + Math.abs(rockPitch) * 24);
    c.rotate(rockPitch);

    // Full wrap-around Mark V rhomboid track loop frame
    const treadPts: Array<[number, number]> = [
      [-86, 12],
      [-74, -22],
      [-34, -44],
      [42, -44],
      [88, -16],
      [78, 30],
      [-68, 36],
    ];
    poly(c, treadPts, '#1e242c', 4 * styleLwScale());
    // Slower heavy track cleats rolling around perimeter
    const cleOff = moving ? (t * 16) % 18 : 0;
    c.strokeStyle = '#64748b';
    c.lineWidth = 2.4;
    for (let tx = -56 + cleOff; tx <= 66; tx += 18) {
      c.beginPath();
      c.moveTo(tx, -44);
      c.lineTo(tx, -38);
      c.moveTo(tx - 6, 30);
      c.lineTo(tx - 6, 36);
      c.stroke();
    }
    // Inner riveted rhomboid hull plates + 2-tone cel shadow/highlight bevel
    poly(
      c,
      [[-70, 8], [-58, -16], [-28, -32], [36, -32], [72, -12], [62, 20], [-56, 22]],
      th.armor,
      3 * styleLwScale(),
    );
    poly(c, [[-64, 4], [64, 4], [60, 20], [-54, 21]], 'rgba(0,0,0,0.26)', 0);
    c.strokeStyle = 'rgba(255,255,255,0.48)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-26, -30);
    c.lineTo(35, -30);
    c.stroke();
    // Unditching beam / exhaust pipe on top deck
    rrect(c, -24, -48, 56, 7, 2, '#5c4632', 2.4);

    // Side gun sponson + short protruding 6-pounder cannon with recoil & flash
    c.save();
    c.translate(18 + sponsonRec, -12);
    c.rotate(gun * 0.7);
    rrect(c, 8, -5, 42, 9, 2, '#334155', 2.4);
    if (sponsonCyc < 0.11) {
      muzzleFlash(c, 52, 0, 0, 0.56, t + x, '#ffad42');
    }
    c.restore();
    poly(c, [[-12, -24], [24, -24], [30, -4], [24, 12], [-12, 12]], th.armorHighlight, 2.8);
    c.fillStyle = th.primary;
    c.fillRect(-52, -10, 32, 14);
    if (!isFlir) drawCountryRoundel(c, hw, -36, -3, 4.4);
    c.restore();
    if (flag) {
      const dir = flip ? -1 : 1;
      drawTurretFlag(c, rawTh, x - dir * 18 * k, y - 48 * k + vibe * k, k, t, flip, sideOf(s, rawTh));
    }
    return;
  }

  // Historical Era: WWII Tank (Sherman/T-34 rounded cast turret or Tiger boxy mantlet + muzzle-brake recoil fire)
  if (era === 'WWII') {
    const isHeavyBoxy = hw.key === 'RUSSIA' || hw.key === 'CHINA';
    const ww2WheelAng = moving ? t * 5.8 : 0;
    const shotCyc = (t * 0.56 + Math.abs(x) * 0.0027) % 1;
    const gunRecoil = shotCyc < 0.22 ? -13 * (1 - shotCyc / 0.22) : 0;
    const hullPitch = shotCyc < 0.22 ? -0.024 * (1 - shotCyc / 0.22) : 0;
    c.save();
    c.translate(x, y);
    c.scale(flip ? -k : k, k);
    contactShadow(c, 0, 39, 96, 12, 0.46);
    c.translate(0, vibe);
    c.rotate(hullPitch);

    // WWII exposed track frame & larger spoked roadwheels
    rrect(c, -84, 5, 168, 35, 16, '#1b2028', 3.0);
    for (let i = -64; i <= 64; i += 25) {
      c.beginPath();
      c.arc(i, 23, 12, 0, Math.PI * 2);
      fs(c, '#374151', 2.4);
      c.strokeStyle = '#6b7280';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(i + Math.cos(ww2WheelAng) * 8, 23 + Math.sin(ww2WheelAng) * 8);
      c.lineTo(i - Math.cos(ww2WheelAng) * 8, 23 - Math.sin(ww2WheelAng) * 8);
      c.stroke();
    }
    // Tall welded WWII hull + sloped glacis + 2-tone cel shadow/highlight bevel
    poly(c, [[-82, 6], [-72, -21], [54, -21], [86, 2], [78, 12], [-78, 12]], th.armor, 3.0);
    poly(c, [[-78, 1], [82, 1], [77, 11], [-77, 11]], 'rgba(0,0,0,0.24)', 0);
    c.strokeStyle = 'rgba(255,255,255,0.52)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-70, -19.5);
    c.lineTo(52, -19.5);
    c.stroke();
    c.fillStyle = th.primary;
    c.fillRect(-66, -15, 36, 7);

    // Gun barrel with prominent WWII slotted muzzle brake & recoil kick
    c.save();
    c.translate(10 + gunRecoil, -34);
    c.rotate(gun);
    rrect(c, 20, -4.5, 96, 8, 2, shadeHex(th.armor, -0.35), 2.6);
    rrect(c, 112, -8, 18, 15, 3, '#111827', 2.5);
    c.fillStyle = '#030712';
    c.fillRect(117, -6, 4, 11);
    c.fillRect(123, -6, 4, 11);
    if (shotCyc < 0.11) {
      muzzleFlash(c, 131, -0.5, 0, 0.85, t + x, '#ffba52');
    }
    c.restore();

    // Cast rounded Sherman/T-34 turret or boxy heavy turret + commander cupola
    if (isHeavyBoxy) {
      poly(c, [[-48, -21], [-42, -52], [32, -52], [44, -21]], th.armorHighlight, 3.4);
    } else {
      c.beginPath();
      c.moveTo(-48, -21);
      c.quadraticCurveTo(-46, -54, 4, -54);
      c.quadraticCurveTo(44, -52, 46, -21);
      c.closePath();
      fs(c, th.armorHighlight, 3.4);
    }
    rrect(c, -18, -62, 24, 10, 3, shadeHex(th.armor, -0.18), 2.4);
    if (!isFlir) drawCountryRoundel(c, hw, -14, -36, 5);
    c.restore();
    if (flag) {
      const dir = flip ? -1 : 1;
      drawTurretFlag(c, rawTh, x - dir * 24 * k, y - 54 * k + vibe * k, k, t, flip, sideOf(s, rawTh));
    }
    return;
  }

  const rigFamily = resolveTankRigFamily(rawTh, hw);
  const tankRig = !isNeon && !isFlir ? getTankRigImages(rigFamily) : null;
  if (tankRig) {
    const spec = TANK_RIG_SPECS[rigFamily];
    const tintStrength = rawTh.id ? 0.24 : 0;
    const hullImg = getTintedRigPart(tankRig.hull, th.armor, tintStrength);
    const turretImg = getTintedRigPart(tankRig.turret, th.armor, tintStrength);
    const barrelImg = getTintedRigPart(tankRig.barrel, th.armor, tintStrength * 0.85);

    c.save();
    c.translate(x, y);
    c.scale(flip ? -k : k, k);

    const suspBounce = Math.sin(t * 7.2 + x * 0.09) * 1.4 + Math.cos(t * 11.4 + x * 0.05) * 0.6;
    const suspPitch = Math.sin(t * 4.8 + x * 0.04) * 0.014;
    contactShadow(c, 0, 39, 102, 13, 0.5);
    c.translate(0, vibe + suspBounce);
    c.rotate(suspPitch);

    // 1. Hull grounded on terrain
    const hullW = spec.hullW;
    const hullH = hullW * spec.hullRatio;
    const hullX = -hullW * 0.5;
    const hullY = 41 - hullH;
    c.drawImage(hullImg, hullX, hullY, hullW, hullH);

    // Animated tread-scroll lugs along lower track run
    const trScroll = ((flip ? -t : t) * 78) % 16;
    c.save();
    c.globalAlpha = 0.42;
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 2.4;
    for (let tx = -72 + trScroll; tx <= 72; tx += 16) {
      c.beginPath();
      c.moveTo(tx, 34);
      c.lineTo(tx + 5, 34);
      c.stroke();
    }
    c.restore();

    // 2. Turret seated on the hull turret ring
    const ringX = hullX + spec.ringXFrac * hullW;
    const ringY = hullY + spec.ringYFrac * hullH;
    const turretW = spec.turretW;
    const turretH = turretW * spec.turretRatio;
    const turretX = ringX - spec.turretPivotXFrac * turretW;
    const turretY = ringY - spec.turretPivotYFrac * turretH;
    c.drawImage(turretImg, turretX, turretY, turretW, turretH);

    // 3. Barrel anchored to front turret mantlet, rotating by elevation & sliding back along bore axis on recoil
    const mantletX = turretX + spec.mantletXFrac * turretW;
    const mantletY = turretY + spec.mantletYFrac * turretH;
    const barrelW = spec.barrelW;
    const barrelH = barrelW * spec.barrelRatio;
    const recoilSlide = Math.min(0, -Math.abs(recoil));
    c.save();
    c.translate(mantletX, mantletY);
    c.rotate(gun);
    c.drawImage(
      barrelImg,
      -spec.barrelPivotXFrac * barrelW + recoilSlide,
      -spec.barrelPivotYFrac * barrelH,
      barrelW,
      barrelH,
    );
    c.restore();

    c.restore();
    if (flag) {
      const dir = flip ? -1 : 1;
      drawTurretFlag(c, rawTh, x - dir * 32 * k, y - 54 * k + vibe * k, k, t, flip, sideOf(s, rawTh));
    }
    return;
  }

  const isAbrams = hw.tank === 'abrams_angular';
  const isArmata = hw.tank === 't14_armata';
  const isWedge = hw.tank === 'ztz_wedge' || hw.tank === 'alkhalid_wedge';
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Grounded contact shadow beneath hull/tracks
  contactShadow(c, 0, 39, 98, 12, isNeon ? 0.35 : 0.48);
  if (isNeon) {
    glowAt(c, -48, 32, 42, th.primary, 0.5);
    glowAt(c, 48, 32, 42, th.primary, 0.5);
  } else if (isFlir) {
    glowAt(c, -62, 6, 48, '#ffb020', 0.55);
  }

  c.translate(0, vibe);

  if (isNeon) {
    for (const px of [-54, 48]) {
      rrect(c, px - 34, 8, 68, 22, 10, '#120a2c', 2.8);
      c.fillStyle = th.primary;
      c.fillRect(px - 22, 24, 44, 5);
    }
    poly(c, [[-88, 6], [-72, -20], [74, -20], [96, 4], [78, 14], [-80, 14]], th.armor, 3);
    c.strokeStyle = th.primary;
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-72, -20);
    c.lineTo(74, -20);
    c.lineTo(96, 4);
    c.stroke();

    c.save();
    c.translate(14, -32);
    c.rotate(gun);
    rrect(c, 18, -9, 108, 6, 2, '#1f294a', 2.2);
    rrect(c, 18, 1, 108, 6, 2, '#1f294a', 2.2);
    c.fillStyle = th.primary;
    c.fillRect(24, -2, 98, 3);
    for (const cx of [44, 74, 104]) {
      c.fillStyle = th.highlight;
      c.fillRect(cx, -10, 6, 18);
    }
    c.restore();

    poly(c, [[-50, -18], [-32, -48], [40, -48], [56, -24], [46, -18]], th.armorHighlight, 3);
    c.fillStyle = th.visor;
    c.fillRect(-10, -40, 26, 7);
    c.strokeStyle = th.primary;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-32, -48);
    c.lineTo(40, -48);
    c.stroke();
  } else {
    rrect(c, -88, 6, 176, 34, 17, '#1b2028', 3.5);
    const treadShift = (t * 48) % 14;
    c.strokeStyle = '#3a4250';
    c.lineWidth = 2.4;
    for (let tx = -74 + treadShift; tx < 74; tx += 14) {
      c.beginPath();
      c.moveTo(tx, 7);
      c.lineTo(tx, 12);
      c.moveTo(74 - (tx + 74), 34);
      c.lineTo(74 - (tx + 74), 39);
      c.stroke();
    }

    for (let i = -66; i <= 66; i += 22) {
      c.beginPath();
      c.arc(i, 24, 10, 0, Math.PI * 2);
      fs(c, '#323a46', 2.2);
      c.strokeStyle = '#687385';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(i + Math.cos(wheelAng) * 7, 24 + Math.sin(wheelAng) * 7);
      c.lineTo(i - Math.cos(wheelAng) * 7, 24 - Math.sin(wheelAng) * 7);
      c.moveTo(i - Math.sin(wheelAng) * 7, 24 + Math.cos(wheelAng) * 7);
      c.lineTo(i + Math.sin(wheelAng) * 7, 24 - Math.cos(wheelAng) * 7);
      c.stroke();
      c.fillStyle = '#141820';
      c.beginPath();
      c.arc(i, 24, 3.2, 0, Math.PI * 2);
      c.fill();
    }

    // Multi-layer 2D bevel gradient on hull glacis & side skirts
    const hullPts: [number, number][] = [[-86, 8], [-74, -18], [76, -18], [92, 6], [82, 12], [-84, 12]];
    const hullGrad = c.createLinearGradient(-86, -18, 92, 14);
    hullGrad.addColorStop(0, th.armorHighlight);
    hullGrad.addColorStop(0.45, th.armor);
    hullGrad.addColorStop(1, shadeHex(th.armor, -0.26));
    c.fillStyle = hullGrad;
    c.strokeStyle = styleInk();
    c.lineWidth = 3.5 * styleLwScale();
    c.beginPath();
    hullPts.forEach(([px, py], idx) => (idx === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
    c.closePath();
    c.fill();
    c.stroke();

    // Sloped upper glacis specular bevel
    poly(c, [[-72, -16], [74, -16], [84, -4], [-78, -4]], withAlpha(th.armorHighlight, 0.45), 0);

    c.fillStyle = shadeHex(th.armor, -0.22);
    c.fillRect(-76, -1, 148, 12);
    c.strokeStyle = styleInk();
    c.lineWidth = 2 * styleLwScale();
    c.strokeRect(-76, -1, 148, 12);
    for (let sx = -52; sx <= 52; sx += 26) {
      c.beginPath();
      c.moveTo(sx, -1);
      c.lineTo(sx, 11);
      c.stroke();
    }
    c.fillStyle = th.primary;
    c.fillRect(-70, -14, 44, 6);
    c.fillStyle = '#fff5cc';
    c.fillRect(80, -8, 8, 5);

    c.save();
    c.translate(14, -32);
    c.rotate(gun);
    c.translate(Math.min(0, -Math.abs(recoil)), 0);
    const barrelCol = isFlir ? '#f59e0b' : shadeHex(th.armor, -0.4);
    rrect(c, 22, -5.5, 108, 10, 3, barrelCol, 2.8);
    rrect(c, 58, -8, 28, 15, 4, isFlir ? '#fbbf24' : shadeHex(th.armor, -0.22), 2.5);
    rrect(c, 122, -7.5, 15, 14, 3, isFlir ? '#fef08a' : '#1a2029', 2.4);
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(26, -3.5);
    c.lineTo(118, -3.5);
    c.stroke();
    c.restore();

    // Country-accurate MBT turret silhouette (Abrams bustle vs T-14 Armata unmanned + Afghanit APS vs Wedge ERA vs T-90M/Arjun dome)
    if (isAbrams) {
      poly(c, [[-66, -18], [-62, -46], [32, -46], [62, -25], [48, -18]], th.armorHighlight, 3.5);
      poly(c, [[24, -44], [32, -46], [62, -25], [48, -18], [26, -18]], shadeHex(th.armor, -0.22), 2);
      // Rear turret bustle rack bars
      rrect(c, -68, -42, 16, 20, 2, '#1e2632', 2);
    } else if (isArmata) {
      // T-14 Armata: low-profile unmanned angular turret + Afghanit APS canisters + EO mast
      poly(c, [[-50, -18], [-42, -43], [28, -43], [58, -28], [46, -18]], th.armorHighlight, 3.5);
      poly(c, [[24, -42], [58, -28], [46, -18], [26, -18]], shadeHex(th.armor, -0.24), 2.2);
      // Afghanit hard-kill APS canisters along turret base
      for (const ax of [-26, -12, 4, 20]) {
        rrect(c, ax, -26, 9, 8, 2, '#1f2937', 1.8);
      }
      // Elevated EO / radar sensor mast
      rrect(c, -26, -58, 12, 16, 2, '#334155', 2);
      c.fillStyle = th.visor;
      c.fillRect(-23, -55, 6, 4);
    } else if (isWedge) {
      poly(c, [[-48, -18], [-40, -45], [32, -45], [64, -30], [48, -18]], th.armorHighlight, 3.5);
      poly(c, [[30, -44], [64, -30], [48, -18], [28, -18]], shadeHex(th.armor, -0.2), 2.2);
    } else {
      // Arjun / T-90M: low dome/Relikt ERA cheeks + Shtora IR dazzlers
      poly(c, [[-46, -18], [-34, -46], [36, -46], [54, -26], [46, -18]], th.armorHighlight, 3.5);
      poly(c, [[24, -44], [36, -46], [54, -26], [46, -18], [26, -18]], shadeHex(th.armor, -0.22), 2);
      rrect(c, 34, -36, 9, 8, 2, '#ef4444', 1.5);
    }
    if (!isArmata) {
      rrect(c, -62, -39, 20, 16, 3, '#252c38', 2.4);
    }
    rrect(c, -18, -54, 24, 9, 3, shadeHex(th.armor, -0.15), 2.4);
    c.fillStyle = th.visor;
    c.fillRect(-10, -40, 22, 6);
    c.strokeStyle = styleInk();
    c.lineWidth = 1.6 * styleLwScale();
    c.strokeRect(-10, -40, 22, 6);
    if (!isFlir) drawCountryRoundel(c, hw, -28, -32, 4.6);
    c.strokeStyle = isFlir ? '#ffb020' : 'rgba(255,255,255,0.68)';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-32, -44.5);
    c.lineTo(34, -44.5);
    c.moveTo(-72, -16.5);
    c.lineTo(74, -16.5);
    c.stroke();
  }

  c.restore();
  if (flag) {
    const dir = flip ? -1 : 1;
    drawTurretFlag(c, rawTh, x - dir * 26 * k, y - 46 * k + vibe * k, k, t, flip, sideOf(s, rawTh));
  }
}

const DESTROYER_HULL_W = 410;
const DESTROYER_HULL_H = DESTROYER_HULL_W * (155 / 1000);
const DESTROYER_HULL_X = -DESTROYER_HULL_W * 0.48;
const DESTROYER_HULL_Y = 22 - DESTROYER_HULL_H;
const DESTROYER_BRIDGE_W = DESTROYER_HULL_W * 0.495;
const DESTROYER_BRIDGE_H = DESTROYER_BRIDGE_W * (545 / 1000);
const DESTROYER_BRIDGE_X = DESTROYER_HULL_X + 0.165 * DESTROYER_HULL_W;
const DESTROYER_BRIDGE_Y = DESTROYER_HULL_Y + 0.25 * DESTROYER_HULL_H - DESTROYER_BRIDGE_H;
const DESTROYER_TURRET_W = DESTROYER_HULL_W * 0.275;
const DESTROYER_TURRET_H = DESTROYER_TURRET_W * (333 / 1000);
const DESTROYER_TURRET_X = DESTROYER_HULL_X + 0.645 * DESTROYER_HULL_W;
const DESTROYER_TURRET_Y = DESTROYER_HULL_Y + 0.42 * DESTROYER_HULL_H - DESTROYER_TURRET_H;

function getDestroyerWeaponWorldPos(
  s: S,
  rawTh: FactionTheme,
  x: number,
  y: number,
  k: number,
  flip: boolean,
  mount: 'ciws' | 'ciws_pivot' | 'turret' | 'vls',
  forceDestroyer = false,
): { x: number; y: number } {
  const { t, stylePreset, era } = s;
  const hw = resolveCountryHardware(rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const isCarrier = !forceDestroyer && era === 'MODERN' && (hw.ship === 'vikrant_ski_carrier' || hw.ship === 'ford_flat_carrier');
  const bob = Math.sin(t * 2.4 + x * 0.01) * 3;
  const pitch = Math.cos(t * 2.1 + x * 0.01) * 0.012;
  const useRig = era === 'MODERN' && !isCarrier && !isNeon && !isFlir && getDestroyerRigImages() !== null;

  let lx = 0;
  let ly = 0;
  if (useRig) {
    if (mount === 'ciws_pivot') {
      lx = DESTROYER_TURRET_X + 0.205 * DESTROYER_TURRET_W;
      ly = DESTROYER_TURRET_Y + 0.375 * DESTROYER_TURRET_H;
    } else if (mount === 'ciws') {
      lx = DESTROYER_TURRET_X + 0.268 * DESTROYER_TURRET_W;
      ly = DESTROYER_TURRET_Y + 0.375 * DESTROYER_TURRET_H;
    } else if (mount === 'turret') {
      lx = DESTROYER_TURRET_X + 0.99 * DESTROYER_TURRET_W;
      ly = DESTROYER_TURRET_Y + 0.408 * DESTROYER_TURRET_H;
    } else {
      lx = DESTROYER_HULL_X + 0.725 * DESTROYER_HULL_W;
      ly = DESTROYER_HULL_Y + 0.32 * DESTROYER_HULL_H;
    }
  } else {
    if (mount === 'ciws_pivot' || mount === 'ciws') {
      lx = 70;
      ly = -46;
    } else if (mount === 'turret') {
      lx = 148;
      ly = -36;
    } else {
      lx = 74;
      ly = -24;
    }
  }

  const sx = (flip ? -k : k) * lx;
  const sy = k * ly;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  return {
    x: x + sx * cosP - sy * sinP,
    y: y + bob + sx * sinP + sy * cosP,
  };
}

function ship(
  s: S,
  rawTh: FactionTheme,
  x: number,
  y: number,
  k: number,
  flip = false,
  shipOpts?: { forceDestroyer?: boolean },
) {
  const { c, t, stylePreset, era } = s;
  const th = styleTheme(s, rawTh);
  const hw = resolveCountryHardware(rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const bob = Math.sin(t * 2.4 + x * 0.01) * 3;
  const pitch = Math.cos(t * 2.1 + x * 0.01) * 0.012;
  const isCarrier = !shipOpts?.forceDestroyer && era === 'MODERN' && (hw.ship === 'vikrant_ski_carrier' || hw.ship === 'ford_flat_carrier');
  const isSkiCarrier = hw.ship === 'vikrant_ski_carrier';
  const isStealthDDG = era === 'MODERN' && hw.ship === 'type055_stealth_ddg';

  c.save();
  c.translate(x, y + bob);
  c.rotate(pitch);
  c.scale(flip ? -k : k, k);

  contactShadow(c, 10, 26, 178, 12, 0.42);
  for (let w = 0; w < 5; w++) {
    const wf = (t * 0.9 + w * 0.2) % 1;
    c.fillStyle = isNeon
      ? withAlpha(th.primary, 0.55 * (1 - wf))
      : isFlir
        ? `rgba(255,176,32,${0.4 * (1 - wf)})`
        : `rgba(235,248,255,${0.52 * (1 - wf)})`;
    c.beginPath();
    c.ellipse(-168 - wf * 115, 19 + (w % 2) * 4, 24 + wf * 26, 5 + wf * 4, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = isNeon ? withAlpha(th.visor, 0.72) : isFlir ? 'rgba(255,176,32,0.52)' : 'rgba(240,250,255,0.72)';
  c.beginPath();
  c.ellipse(174, 14, 22 + Math.sin(t * 9) * 4, 7, -0.25, 0, Math.PI * 2);
  c.fill();

  if (era === 'WWI') {
    // WWI Dreadnought Battleship: plumb/ram bow, twin lattice cage masts, tall coal funnels with smoke, twin gun turrets
    poly(c, [[-178, -20], [164, -20], [186, -34], [176, 8], [140, 22], [-156, 22]], th.armor, 3.0);
    poly(c, [[-162, 12], [150, 12], [140, 22], [-156, 22]], isFlir ? '#1e293b' : '#4b1f24', 2.5);
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-174, -18.5);
    c.lineTo(162, -18.5);
    c.stroke();
    // Fore & aft twin main battery turrets
    for (const [tx, dir] of [[86, 1], [-108, -1]] as const) {
      rrect(c, tx - 22, -36, 44, 16, 5, th.armorHighlight, 2.8);
      c.strokeStyle = styleInk();
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(tx + dir * 22, -31);
      c.lineTo(tx + dir * 68, -36);
      c.moveTo(tx + dir * 22, -25);
      c.lineTo(tx + dir * 64, -30);
      c.stroke();
    }
    // Tall coal smokestacks billowing dark soot
    for (const fx of [-22, 18]) {
      rrect(c, fx - 12, -96, 24, 76, 3, '#334155', 2.8);
      c.fillStyle = INK;
      c.fillRect(fx - 13, -96, 26, 12);
      for (let sm = 0; sm < 4; sm++) {
        const sf = ((t * 0.6 + sm * 0.25) % 1);
        c.fillStyle = `rgba(30, 35, 42, ${0.58 * (1 - sf)})`;
        c.beginPath();
        c.arc(fx - 18 - sf * 95, -104 - sf * 38, 12 + sf * 22, 0, Math.PI * 2);
        c.fill();
      }
    }
    // Iconic Dreadnought tripod / lattice cage masts
    for (const mx of [-52, 50]) {
      c.strokeStyle = styleInk();
      c.lineWidth = 3.0;
      c.beginPath();
      c.moveTo(mx - 12, -20);
      c.lineTo(mx, -124);
      c.lineTo(mx + 12, -20);
      c.moveTo(mx - 16, -98);
      c.lineTo(mx + 16, -98);
      c.stroke();
    }
    rrect(c, 32, -68, 34, 48, 3, th.armorHighlight, 2.8);
    c.restore();
    drawMastFlag(c, rawTh, x + (flip ? -1 : 1) * 50 * k, y + bob - 118 * k, k, t, flip, sideOf(s, rawTh));
    return;
  }

  if (era === 'WWII') {
    // WWII Battleship: long raked bow, heavy triple main turrets fore & aft, tiered conning tower, twin funnels
    poly(c, [[-182, -22], [156, -22], [208, -48], [186, -4], [140, 22], [-162, 22]], th.armor, 3.0);
    poly(c, [[-166, 12], [154, 12], [140, 22], [-162, 22]], isFlir ? '#1e293b' : '#4b1f24', 2.5);
    c.strokeStyle = 'rgba(255,255,255,0.48)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-176, -20.5);
    c.lineTo(154, -20.5);
    c.stroke();
    // Superfiring A & B bow turrets + X stern turret
    for (const [tx, ty, dir] of [[104, -22, 1], [64, -36, 1], [-116, -22, -1]] as const) {
      rrect(c, tx - 20, ty - 15, 40, 15, 4, th.armorHighlight, 2.6);
      c.strokeStyle = styleInk();
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(tx + dir * 18, ty - 10);
      c.lineTo(tx + dir * 68, ty - 16);
      c.moveTo(tx + dir * 18, ty - 5);
      c.lineTo(tx + dir * 64, ty - 11);
      c.stroke();
    }
    // Tiered armored pagoda/bridge superstructure + twin raked funnels
    poly(c, [[-68, -22], [-50, -84], [38, -84], [54, -22]], th.armorHighlight, 2.9);
    rrect(c, -4, -112, 34, 28, 3, th.armor, 2.8);
    rrect(c, -46, -98, 20, 44, 3, '#334155', 2.6);
    if (!isFlir) drawCountryRoundel(c, hw, -115, -6, 5.5);
    c.strokeStyle = styleInk();
    c.lineWidth = 3.0;
    c.beginPath();
    c.moveTo(14, -112);
    c.lineTo(14, -138);
    c.stroke();
    c.restore();
    drawMastFlag(c, rawTh, x + (flip ? -1 : 1) * 14 * k, y + bob - 116 * k, k, t, flip, sideOf(s, rawTh));
    return;
  }

  const destroyerRig = !isCarrier && !isNeon && !isFlir ? getDestroyerRigImages() : null;
  if (destroyerRig) {
    // 1. Destroyer hull grounded at waterline (bottom at local y = +22)
    c.drawImage(destroyerRig.hull, DESTROYER_HULL_X, DESTROYER_HULL_Y, DESTROYER_HULL_W, DESTROYER_HULL_H);
    // 2. Superstructure bridge & phased-array mast seated on mid-deck mount
    c.drawImage(destroyerRig.bridge, DESTROYER_BRIDGE_X, DESTROYER_BRIDGE_Y, DESTROYER_BRIDGE_W, DESTROYER_BRIDGE_H);
    // 3. Forward Phalanx CIWS + 5-inch deck gun platform seated on foredeck mount
    c.drawImage(destroyerRig.turret, DESTROYER_TURRET_X, DESTROYER_TURRET_Y, DESTROYER_TURRET_W, DESTROYER_TURRET_H);
    drawCountryRoundel(c, hw, DESTROYER_HULL_X + 0.12 * DESTROYER_HULL_W, DESTROYER_HULL_Y + 0.65 * DESTROYER_HULL_H, 5.5);

    c.restore();
    const mastLocalX = DESTROYER_BRIDGE_X + 0.652 * DESTROYER_BRIDGE_W;
    const mastLocalY = DESTROYER_BRIDGE_Y + 0.08 * DESTROYER_BRIDGE_H;
    const sx = (flip ? -k : k) * mastLocalX;
    const sy = k * mastLocalY;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    drawMastFlag(
      c,
      rawTh,
      x + sx * cosP - sy * sinP,
      y + bob + sx * sinP + sy * cosP,
      k,
      t,
      flip,
      sideOf(s, rawTh),
    );
    return;
  }

  if (isCarrier) {
    // INS Vikrant (STOBAR ski-jump ramp) OR USS Ford (flush EMALS deck)
    const bowY = isSkiCarrier ? -46 : -26;
    poly(c, [[-184, -24], [150, -24], [212, bowY], [186, -4], [140, 22], [-164, 22]], th.armor, 3.0);
    poly(c, [[-174, -6], [184, -6], [160, 12], [-168, 12]], 'rgba(0,0,0,0.22)', 0);
    poly(c, [[-170, 12], [154, 12], [140, 22], [-164, 22]], isNeon ? '#1a0b38' : isFlir ? '#1e293b' : '#4b1f24', 2.5);
    // Flight deck top line + yellow catapult stripe
    c.strokeStyle = '#facc15';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-176, -24);
    c.lineTo(150, -24);
    c.lineTo(208, bowY + 2);
    c.stroke();
    // Carrier Island (aft-shifted on Ford, mid-aft on Vikrant)
    const ix = isSkiCarrier ? -36 : -88;
    poly(c, [[ix - 38, -24], [ix - 28, -86], [ix + 34, -86], [ix + 48, -24]], th.armorHighlight, 3.0);
    rrect(c, ix - 16, -74, 34, 14, 3, th.visor, 2.2);
    c.strokeStyle = styleInk();
    c.lineWidth = 3.0;
    c.beginPath();
    c.moveTo(ix + 6, -86);
    c.lineTo(ix + 6, -120);
    c.stroke();
    if (!isNeon && !isFlir) drawCountryRoundel(c, hw, 84, -10, 6.2);
  } else {
    poly(c, [[-174, -22], [156, -22], [202, -52], [182, -6], [130, 22], [-156, 22]], th.armor, 3.0);
    poly(c, [[-166, -4], [176, -4], [156, 12], [-160, 12]], 'rgba(0,0,0,0.22)', 0);
    poly(c, [[-160, 12], [146, 12], [130, 22], [-156, 22]], isNeon ? '#1a0b38' : isFlir ? '#1e293b' : '#4b1f24', 2.5);
    c.fillStyle = th.primary;
    c.fillRect(-162, -9, 312, 6);

    rrect(c, 82, -34, 34, 14, 4, th.armorHighlight, 2.6);
    c.strokeStyle = isNeon ? th.visor : styleInk();
    c.lineWidth = (isNeon ? 3.5 : 4.5) * styleLwScale();
    c.beginPath();
    c.moveTo(114, -28);
    c.lineTo(isNeon ? 158 : 148, -36);
    c.stroke();

    if (isStealthDDG) {
      // Type 055 Renhai enclosed faceted stealth mast & pyramidal bridge
      poly(c, [[-94, -22], [-70, -76], [54, -76], [76, -22]], th.armorHighlight, 3.2);
      poly(c, [[-26, -76], [-8, -118], [16, -118], [32, -76]], th.armor, 3);
      c.fillStyle = th.visor;
      for (let i = -46; i < 48; i += 18) c.fillRect(i, -62, 11, 6);
    } else {
      poly(c, [[-82, -22], [-64, -70], [46, -70], [72, -22]], th.armorHighlight, 3.2);
      poly(c, [[-34, -70], [-22, -100], [28, -100], [40, -70]], th.armor, 3);
      rrect(c, -8, -62, 22, 16, 3, isNeon ? th.shadow : isFlir ? '#f59e0b' : '#3c495c', 2);
      poly(c, [[-64, -70], [-58, -94], [-38, -94], [-36, -70]], isFlir ? '#fde047' : '#202733', 2.5);
      if (isFlir) glowAt(c, -48, -90, 46, '#ffb020', 0.65);
      c.strokeStyle = styleInk();
      c.lineWidth = 4 * styleLwScale();
      c.beginPath();
      c.moveTo(2, -100);
      c.lineTo(2, -126);
      c.moveTo(-16, -114);
      c.lineTo(20, -114);
      c.stroke();
      c.fillStyle = th.visor;
      for (let i = -54; i < 48; i += 17) c.fillRect(i, -58, 10, 6);
    }
    if (!isNeon && !isFlir) drawCountryRoundel(c, hw, -115, -6, 5.5);
  }

  c.strokeStyle = isNeon ? th.visor : isFlir ? '#fef08a' : 'rgba(255,255,255,0.62)';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-62, -68.5);
  c.lineTo(44, -68.5);
  c.moveTo(156, -23);
  c.lineTo(199, -50);
  c.stroke();

  c.restore();
  const mx = x + (flip ? -1 : 1) * (isCarrier ? -36 : 4) * k;
  drawMastFlag(c, rawTh, mx, y + bob - 102 * k, k, t, flip, sideOf(s, rawTh));
}

function springWave(theta: number): number {
  const s = Math.sin(theta);
  return s * (0.78 + 0.22 * Math.abs(s));
}

function drawArticulatedLimb25D(
  c: C,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  fillCol: string,
  inkCol: string,
) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = inkCol;
  c.lineWidth = (width + 4.5) * styleLwScale();
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();

  c.strokeStyle = fillCol;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

export interface ArticulatedPersonOpts {
  x: number;
  y: number;
  scale?: number;
  phase?: number;
  flip?: boolean;
  walkSpeed?: number;
  torsoTilt?: number;
  torsoColor?: string;
  pantsColor?: string;
  skinColor?: string;
  hairColor?: string;
  apronColor?: string;
  frontArmTarget?: [number, number];
  backArmTarget?: [number, number];
  headTilt?: number;
  squat?: number;
}

/**
 * 3-joint articulated 2.5D character rig:
 * - Pelvis pivot + torso tilt + subtle breathing idle
 * - Neck + head bob
 * - Articulated upper/lower arms (shoulder -> elbow -> hand)
 * - Articulated upper/lower legs (hip -> knee -> ankle)
 */
function articulatedPerson25D(s: S, opts: ArticulatedPersonOpts) {
  const { c, t, stylePreset } = s;
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const k = opts.scale ?? 1;
  const ph = opts.phase ?? 0;
  const walk = opts.walkSpeed ?? 0;
  const squat = opts.squat ?? 0;

  const stride = walk > 0 ? springWave(t * walk + ph) : 0;
  const sw = stride * 12;
  const bounce = walk > 0 ? Math.abs(stride) * 3.2 : 0;
  const breath = Math.sin(t * 2.6 + ph) * 1.6;
  const torsoTilt = (opts.torsoTilt ?? 0) + (walk > 0 ? 0.08 + Math.sin(t * walk * 2 + ph) * 0.025 : breath * 0.014);
  const headBob = Math.sin(t * (walk > 0 ? walk * 2 : 2.6) + ph + 0.5) * 1.4;

  const ink = isNeon ? '#00f5ff' : styleInk();
  const bodyCol = isFlir ? '#f59e0b' : (opts.torsoColor ?? '#3b82f6');
  const pantsCol = isFlir ? '#d97706' : (opts.pantsColor ?? '#1e293b');
  const skinCol = isFlir ? '#fef08a' : (opts.skinColor ?? '#d9b08c');
  const hairCol = isFlir ? '#f59e0b' : (opts.hairColor ?? '#1e1b18');

  const hipY = -32 - bounce + squat * 10;

  c.save();
  c.translate(opts.x, opts.y);
  c.scale(opts.flip ? -k : k, k);

  contactShadow(c, 0, 2, 22, 6, 0.42);

  // Back leg (hip -> knee -> ankle)
  const backFootX = -sw - 3;
  const backFootY = -stride > 0 ? -3.5 : 0;
  const backKneeX = backFootX * 0.52 + 3 + squat * 6;
  const backKneeY = hipY * 0.52 - (-stride > 0 ? 3 : 0);
  drawArticulatedLimb25D(c, -3, hipY, backKneeX, backKneeY, backFootX, backFootY, 7.5, shadeHex(pantsCol, -0.22), ink);
  rrect(c, backFootX - 4, backFootY - 5, 13, 6, 2.5, '#141820', 2);

  // Front leg (hip -> knee -> ankle)
  const frontFootX = sw + 3;
  const frontFootY = stride > 0 ? -3.5 : 0;
  const frontKneeX = frontFootX * 0.52 + 4 + squat * 7;
  const frontKneeY = hipY * 0.52 - (stride > 0 ? 3 : 0);
  drawArticulatedLimb25D(c, 3, hipY, frontKneeX, frontKneeY, frontFootX, frontFootY, 7.5, pantsCol, ink);
  rrect(c, frontFootX - 4, frontFootY - 5, 13, 6, 2.5, '#1e293b', 2);

  // Pelvis-pivoted torso + shoulders
  c.save();
  c.translate(0, hipY);
  c.rotate(torsoTilt);
  c.translate(0, breath * 0.7);

  // Back arm (shoulder -> elbow -> hand)
  const bHand = opts.backArmTarget ?? [-sw * 0.65 - 6, 4];
  const bElbowX = (-4 + bHand[0]) * 0.5 - 5;
  const bElbowY = (-38 + bHand[1]) * 0.5 + 4;
  drawArticulatedLimb25D(c, -4, -38, bElbowX, bElbowY, bHand[0], bHand[1], 6, shadeHex(bodyCol, -0.22), ink);
  c.beginPath();
  c.arc(bHand[0], bHand[1], 4.2, 0, Math.PI * 2);
  fs(c, skinCol, 1.8);

  // Torso body
  rrect(c, -14, -46, 28, 48, 9, bodyCol, 2.8);
  if (opts.apronColor) {
    poly(c, [[-11, -34], [11, -34], [13, 4], [-13, 4]], opts.apronColor, 2.2);
  }
  c.strokeStyle = isNeon ? '#00f5ff' : 'rgba(255,255,255,0.45)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-11, -44);
  c.lineTo(11, -44);
  c.stroke();

  // Articulated neck + head bob
  c.save();
  c.translate(1, -48 + headBob);
  c.rotate(opts.headTilt ?? Math.sin(t * 1.9 + ph) * 0.04);
  rrect(c, -4, -6, 8, 9, 2, skinCol, 1.8);
  c.beginPath();
  c.arc(0, -14, 12.5, 0, Math.PI * 2);
  fs(c, skinCol, 2.6);
  c.fillStyle = hairCol;
  c.beginPath();
  c.arc(-1, -17.5, 13, Math.PI * 0.88, Math.PI * 2.04);
  c.closePath();
  c.fill();
  c.restore();

  // Front arm (shoulder -> elbow -> hand)
  const fHand = opts.frontArmTarget ?? [sw * 0.65 + 8, 5];
  const fElbowX = (4 + fHand[0]) * 0.5 - 4;
  const fElbowY = (-38 + fHand[1]) * 0.5 + 5;
  drawArticulatedLimb25D(c, 4, -38, fElbowX, fElbowY, fHand[0], fHand[1], 6.4, bodyCol, ink);
  c.beginPath();
  c.arc(fHand[0], fHand[1], 4.5, 0, Math.PI * 2);
  fs(c, skinCol, 1.8);

  c.restore();
  c.restore();
}

export type SoldierStance =
  | 'idle'
  | 'guard'
  | 'low_ready'
  | 'aim'
  | 'braced'
  | 'crouch'
  | 'kneel'
  | 'patrol'
  | 'march'
  | 'fire';

/** Global human-to-vehicle/architecture scale lock (1.0x standing soldier ≈ 108px tall). */
export const SCALE_LOCK = {
  soldierPx: 108,
  tankRatioH: 1.38, // Modern MBT (~2.48m) ≈ 1.38x soldier (1.8m)
  ifvRatioH: 1.62,  // IFV / 8x8 (~2.92m) ≈ 1.62x soldier (1.8m)
  doorRatioH: 1.22, // Standard breach door (~2.2m) ≈ 1.22x soldier (1.8m) — was 2.6x castle-gate bug
  tankRefPx: 104,
  ifvRefPx: 114,
  truckRefPx: 125,
} as const;

export function lockedSoldierScale(
  refKind: 'tank' | 'ifv' | 'truck' | 'door',
  refScaleOrPx: number,
): number {
  if (refKind === 'tank') {
    return (SCALE_LOCK.tankRefPx * refScaleOrPx) / (SCALE_LOCK.tankRatioH * SCALE_LOCK.soldierPx);
  }
  if (refKind === 'ifv') {
    return (SCALE_LOCK.ifvRefPx * refScaleOrPx) / (SCALE_LOCK.ifvRatioH * SCALE_LOCK.soldierPx);
  }
  if (refKind === 'truck') {
    return (SCALE_LOCK.truckRefPx * refScaleOrPx) / (SCALE_LOCK.ifvRatioH * SCALE_LOCK.soldierPx);
  }
  return refScaleOrPx / (SCALE_LOCK.doorRatioH * SCALE_LOCK.soldierPx);
}

interface SoldierRenderOpts {
  noFire?: boolean;
  stance?: SoldierStance;
  moving?: boolean;
  syncCadencePhase?: number;
  depthTintAlpha?: number;
}

function soldier(
  s: S,
  rawTh: FactionTheme,
  x: number,
  y: number,
  k: number,
  ph: number,
  carry: 'rifle' | 'port_arms' | 'flag' | 'none' | 'idle' | 'patrol' | 'march' | 'low_ready' = 'rifle',
  flip = false,
  opts?: SoldierRenderOpts,
) {
  const { c, t, stylePreset, era } = s;
  const side = sideOf(s, rawTh);
  const th = styleTheme(s, rawTh);
  const hw = resolveCountryHardware(rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const isWWI = era === 'WWI';
  const isWWII = era === 'WWII';
  const depthFade = clamp01(opts?.depthTintAlpha ?? 0);

  const rawBodyCol = isFlir
    ? '#e2e8f0'
    : isWWI
      ? shadeHex(th.armor, -0.1)
      : th.armor;
  const rawHeadCol = isFlir ? '#fef08a' : th.armorHighlight;
  const bodyCol = depthFade > 0 ? shadeHex(rawBodyCol, -depthFade * 0.42) : rawBodyCol;
  const headCol = depthFade > 0 ? shadeHex(rawHeadCol, -depthFade * 0.36) : rawHeadCol;

  const explicitSuppress =
    Boolean(opts?.noFire) ||
    isQuietOrInteriorVariant(s.p.variant) ||
    isNonCombatEditorialVariant(s.p.variant);
  const requestedStance: SoldierStance =
    opts?.stance ??
    (carry === 'idle' || carry === 'patrol' || carry === 'march' || carry === 'low_ready'
      ? carry
      : carry === 'port_arms'
        ? 'march'
        : 'low_ready');
  const stance: SoldierStance = explicitSuppress && requestedStance === 'fire' ? 'low_ready' : requestedStance;

  // Guard, sentry, curfew, aim, crouch, kneel, low_ready, idle, and stationary fire stand PLANTED (never walk in place).
  // Leg walk-cycle runs ONLY for explicit march/marching columns or callers passing opts.moving = true.
  const isWalking =
    opts?.moving === true ||
    (opts?.moving !== false && (stance === 'march' || opts?.syncCadencePhase !== undefined));

  // Era march cadence & weight: heavy boot stomp in WWI -> brisk column in WWII -> agile sprint in Modern
  const cadence = isWWI ? 4.4 : isWWII ? 6.0 : 7.2;
  const phaseAngle = opts?.syncCadencePhase !== undefined ? opts.syncCadencePhase : t * cadence + ph;
  const stride = isWalking ? springWave(phaseAngle) : 0;
  const isWideBraced = stance === 'fire' || stance === 'braced' || stance === 'aim' || stance === 'crouch' || stance === 'kneel';
  const staticSpread = isWideBraced ? 9.5 : 7.5;
  const sw = isWalking ? stride * (isWWI ? 11.5 : 13) : staticSpread;
  const bounce = isWalking ? Math.abs(stride) * (isWWI ? 4.4 : 3.3) : 0;
  const breath = Math.sin(t * 3.2 + (opts?.syncCadencePhase !== undefined ? 0 : ph)) * 1.25;
  const isCarryingRifle = carry !== 'flag' && carry !== 'none';
  const torsoTilt =
    (stance === 'fire' || stance === 'braced' || stance === 'aim' ? 0.08 : stance === 'idle' || stance === 'guard' ? 0.015 : 0.04) +
    (isWalking ? Math.sin(phaseAngle * 2) * 0.02 : 0) +
    breath * 0.008;
  const headBob = isWalking ? Math.sin(phaseAngle * 2 + 0.5) * 1.15 : breath * 0.4;
  const ink = isNeon ? th.primary : styleInk();

  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Grounded contact shadow beneath boots
  contactShadow(c, 0, 2, 21, 5.5, 0.46);

  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Articulated two-segment legs (hip -> knee -> ankle + armored knee pad + angular tactical combat boot)
  for (const d of [-1, 1]) {
    const lx = d * sw;
    const kneeX = lx * 0.56 + (d > 0 ? 4.5 : -2);
    const kneeY = -16 - (isWalking && d * stride > 0 ? 3 : 0);
    const footY = isWalking && d * stride > 0 ? -3 : 0;
    const legCol = isFlir ? '#cbd5e1' : d < 0 ? shadeHex(bodyCol, -0.34) : shadeHex(bodyCol, -0.18);
    drawArticulatedLimb25D(c, d * 4, -32 - bounce, kneeX, kneeY, lx, footY, 7.2, legCol, ink);
    if (!isWWI && !isWWII) {
      // Tactical articulated knee pad
      poly(
        c,
        [[kneeX - 3.5, kneeY - 3.5], [kneeX + 4.5, kneeY - 3.5], [kneeX + 5.5, kneeY + 3.5], [kneeX - 3.5, kneeY + 3.5]],
        '#1b222e',
        1.7,
      );
    }
    // Crisp angled combat boot silhouette (toe box + sole)
    poly(
      c,
      [[lx - 5, footY - 5.5], [lx + 4, footY - 5.5], [lx + 9, footY - 1.8], [lx + 9, footY + 0.8], [lx - 5, footY + 0.8]],
      '#12161e',
      1.9,
    );
  }

  // Pelvis-pivoted torso tilt + breathing
  c.save();
  c.translate(0, -32 - bounce);
  c.rotate(torsoTilt);
  c.translate(0, 32 + breath);

  // Articulated 2-segment rear/off-hand arm behind torso
  const backArmAngle = isCarryingRifle ? 0.15 : isWalking ? -sw * 0.04 : 0.08;
  const bElbowX = -5 - Math.sin(backArmAngle) * 10;
  const bElbowY = -55 + Math.cos(backArmAngle) * 2;
  const bHandX = isCarryingRifle ? (stance === 'fire' || stance === 'aim' ? 10 : 9) : isWalking ? -sw * 0.75 : -6;
  const bHandY = isCarryingRifle ? (stance === 'fire' || stance === 'aim' ? -58 : -52) : -38;
  drawArticulatedLimb25D(c, -2, -68, bElbowX, bElbowY, bHandX, bHandY, 5.2, shadeHex(bodyCol, -0.25), ink);

  if (isWWI) {
    // WWI Canvas bedroll & boxy knapsack + sharp angular wool greatcoat & tunic silhouette
    poly(c, [[-22, -76], [-11, -78], [-11, -46], [-22, -46]], '#6e5c45', 2.4);
    poly(c, [[-16, -42], [16, -42], [19, -15], [-19, -15]], shadeHex(bodyCol, -0.14), 2.4);
    poly(
      c,
      [[-14, -76], [-8, -80], [8, -80], [14, -76], [15, -42], [13, -31], [-13, -31], [-15, -42]],
      bodyCol,
      2.9,
    );
    c.strokeStyle = '#4a3520';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-11, -74);
    c.lineTo(10, -40);
    c.stroke();
    c.fillStyle = '#3b2816';
    c.fillRect(-15, -42, 30, 5.5);
    c.fillStyle = '#d4af37';
    c.fillRect(-3, -42, 6, 5.5);
  } else if (isWWII) {
    // WWII canvas haversack + crisp chamfered field jacket & chest ammo pouches (no potato blobs)
    poly(c, [[-21, -74], [-11, -76], [-11, -42], [-21, -44]], '#5c5342', 2.3);
    poly(
      c,
      [[-14.5, -76], [-8, -80], [8, -80], [14.5, -76], [15.5, -42], [13, -30], [-13, -30], [-15.5, -42]],
      bodyCol,
      3.0,
    );
    poly(c, [[-11, -72], [11, -72], [10, -54], [-10, -54]], shadeHex(bodyCol, 0.1), 1.8);
    c.fillStyle = '#5c4d38';
    c.fillRect(-15, -41, 30, 5.5);
    c.fillStyle = isFlir ? '#ffb020' : th.primary;
    c.fillRect(-12, -64, 8, 4.5);
  } else {
    // MODERN Tactical assault pack + radio whip + beveled chamfered SAPI plate carrier
    poly(
      c,
      [[-22, -73], [-13, -76], [-11, -41], [-21, -40]],
      isFlir ? '#94a3b8' : shadeHex(bodyCol, -0.36),
      2.4,
    );
    c.strokeStyle = isNeon ? th.primary : '#0f172a';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-16, -74);
    c.lineTo(-19, -93);
    c.stroke();
    // Angled plate-carrier shoulder & tapered waist silhouette
    poly(
      c,
      [[-15, -76], [-8.5, -81], [8.5, -81], [15, -76], [15.5, -42], [13, -29], [-13, -29], [-15.5, -42]],
      bodyCol,
      3.0,
    );
    // Crisp beveled front ballistic SAPI plate & shoulder strap highlights
    poly(
      c,
      [[-10.5, -74], [-6.5, -77], [6.5, -77], [10.5, -74], [11, -45], [-11, -45]],
      isFlir ? '#fde68a' : shadeHex(bodyCol, -0.17),
      2.0,
    );
    c.strokeStyle = 'rgba(255,255,255,0.28)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-8, -79.5);
    c.lineTo(8, -79.5);
    c.stroke();
    c.strokeStyle = 'rgba(15,23,42,0.5)';
    c.lineWidth = 1.3;
    for (const my of [-65, -59, -53]) {
      c.beginPath();
      c.moveTo(-9, my);
      c.lineTo(9, my);
      c.stroke();
    }
    // Admin patch & tactical mag pouches + gun belt
    c.fillStyle = isNeon ? th.primary : isFlir ? '#ffb020' : th.primary;
    c.fillRect(-9.5, -70, 11, 4);
    poly(c, [[-11.5, -51], [11.5, -51], [11.5, -42], [-11.5, -42]], shadeHex(bodyCol, -0.3), 1.6);
    c.fillStyle = '#151b24';
    c.fillRect(-14.5, -39, 29, 5.5);
  }

  // Sharp faceted angular neck/jawline & era-accurate Helmet (zero potato circles)
  const hy = -90 + headBob;
  poly(
    c,
    [[-8, hy - 3], [9, hy - 3], [11.5, hy + 4], [7.5, hy + 10.5], [-3, hy + 10.5], [-9, hy + 5]],
    isFlir ? '#fde68a' : shadeHex(headCol, -0.36),
    2.4,
  );
  if (isWWI) {
    if (hw.key === 'RUSSIA' || hw.key === 'CHINA') {
      // Faceted Adrian-crest field helmet
      poly(c, [[-15, hy - 1], [-10, hy - 14], [1, hy - 16], [12, hy - 14], [16, hy - 1], [11, hy + 1], [-11, hy + 1]], headCol, 2.6);
      rrect(c, -4, hy - 18, 9, 3.5, 1.5, shadeHex(headCol, 0.18), 1.6);
    } else {
      // Crisp Brodie / doughboy wide-brim steel helmet
      poly(c, [[-19, hy - 1], [-12, hy - 12], [0, hy - 15], [12, hy - 12], [19, hy - 1], [14, hy + 1], [-14, hy + 1]], headCol, 2.7);
      c.strokeStyle = ink;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(-21, hy - 1);
      c.lineTo(21, hy - 1);
      c.stroke();
    }
  } else if (isWWII) {
    // Crisp faceted WWII M1 / SSh-40 steel pot helmet with flared front brim & chinstrap (no potato dome)
    poly(
      c,
      [[-15.5, hy + 2], [-14, hy - 10], [-6, hy - 16.5], [7, hy - 16.5], [14.5, hy - 9], [16.5, hy - 1], [6, hy + 0.5], [-4, hy + 2]],
      shadeHex(headCol, 0.08),
      2.7,
    );
    c.strokeStyle = ink;
    c.lineWidth = 2.0;
    c.beginPath();
    c.moveTo(-5, hy + 2);
    c.lineTo(3, hy + 10.5);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-10, hy - 11);
    c.lineTo(6, hy - 14.5);
    c.stroke();
  } else {
    // MODERN Angular High-Cut FAST ballistic helmet + NVG mount & tube + angled tactical visor + comms cup
    poly(
      c,
      [[-14, hy + 3.5], [-13.5, hy - 9.5], [-5.5, hy - 16.5], [7.5, hy - 16], [15.5, hy - 7.5], [15.5, hy - 2.5], [4.5, hy - 2], [0, hy + 4.5]],
      headCol,
      2.8,
    );
    // Sharp NVG shroud + articulated forward mount arm & mono/bino tube silhouette
    poly(c, [[10, hy - 12], [16.5, hy - 12], [16.5, hy - 5.5], [10.5, hy - 5.5]], '#18202c', 1.6);
    poly(c, [[15.5, hy - 10.5], [20.5, hy - 10], [20.5, hy - 7], [15.5, hy - 7.5]], '#273244', 1.4);
    // Angled tactical ballistic visor lens
    poly(c, [[3.5, hy - 4.2], [13.8, hy - 4.2], [14.5, hy + 0.5], [4.5, hy + 0.5]], th.visor, 1.5);
    // Ear-pro headset cup & side ARC rail
    poly(c, [[-6.5, hy - 2.5], [1.5, hy - 2.5], [2, hy + 3.5], [-6, hy + 3.5]], '#1e293b', 1.6);
    c.strokeStyle = 'rgba(255,255,255,0.68)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-10, hy - 11);
    c.lineTo(7, hy - 14.2);
    c.stroke();
  }

  // Articulated 2-segment front arm & era-accurate firearm
  // Strict stance discipline: ONLY stance === 'fire' fires bursts/muzzle flashes/recoil.
  // 'idle', 'patrol', 'march', 'low_ready' carry the rifle lowered diagonally across the chest with ZERO gunfire.
  if (isCarryingRifle) {
    const isFiring = stance === 'fire';
    let isFlash = false;
    let recoilKick = 0;
    if (isFiring) {
      const cycleDur = isWWI ? 1.85 : isWWII ? 1.15 : 0.84;
      const localShotT = (t + ph * 0.37) % cycleDur;
      const burstOffsets = isWWI ? [0.06] : isWWII ? [0.06, 0.24] : [0.06, 0.20, 0.34];
      for (const off of burstOffsets) {
        const dtShot = localShotT - off;
        if (dtShot >= 0 && dtShot < 0.038) {
          isFlash = true;
        }
        if (dtShot >= 0 && dtShot < 0.14) {
          const decay = Math.exp(-dtShot * 24) * Math.sin(Math.min(1, dtShot / 0.03) * Math.PI * 0.5);
          recoilKick = Math.max(recoilKick, decay);
        }
      }
    }
    const recoilRot = isFiring ? recoilKick * (isWWI ? -0.18 : -0.11) : 0;
    const recoilPushX = isFiring ? -recoilKick * (isWWI ? 4.5 : 3.2) : 0;
    const aimBob = isFiring
      ? Math.sin(t * (isWWI ? 2.8 : 4.5) + ph) * 0.032 + recoilRot
      : stance === 'idle'
        ? -0.62
        : stance === 'patrol'
          ? -0.52 + Math.sin(phaseAngle * 2) * 0.02
          : -0.56 + Math.sin(phaseAngle * 2) * 0.024;

    c.save();
    c.translate((isFiring ? 4 : 1) + recoilPushX, isFiring ? -64 : -57);
    c.rotate(aimBob);
    drawArticulatedLimb25D(c, -6, -4, 14, 5, 26, -1, 5.2, isFlir ? '#f1f5f9' : shadeHex(bodyCol, 0.05), ink);

    if (isWWI) {
      // Long wooden Lee-Enfield / Mauser bolt-action rifle + steel bayonet
      poly(c, [[-23, -3], [-6, -5], [40, -4.5], [40, 2], [-22, 6]], '#6b4226', 2);
      rrect(c, 36, -3.6, 20, 3.2, 1, '#1e293b', 1.5);
      poly(c, [[52, 0.5], [70, 0.5], [72, 2.5], [52, 3]], '#cbd5e1', 1.3);
      if (isFlash) {
        muzzleFlash(c, 58, -2, 0, 0.48, t + ph, '#ffbe44');
      }
    } else if (isWWII) {
      // WWII M1 Garand / Kar98k wooden stock rifle
      poly(c, [[-22, -3.5], [-6, -5], [32, -4], [32, 2], [-21, 5.5]], '#7c4d2b', 2);
      rrect(c, 30, -3.5, 19, 3.4, 1, '#1f2937', 1.6);
      rrect(c, 8, -7, 8, 3, 1, '#334155', 1.4);
      if (isFlash) {
        muzzleFlash(c, 51, -2, 0, 0.44, t + ph, '#ffbe44');
      }
    } else {
      // MODERN tapered tactical M-LOK carbine (angled stock, curved PMAG, holographic optic, PEQ box & suppressor)
      poly(c, [[-23, -4.5], [-8, -5], [-8, 3.5], [-21, 7.5], [-23, 5]], '#181e28', 2);
      poly(c, [[-8, -5.5], [17, -5.5], [17, 2.7], [-8, 2.7]], '#222936', 2.0);
      poly(c, [[-4, 2.8], [2.5, 2.8], [-1, 13], [-7, 12]], '#141922', 1.8);
      poly(c, [[17, -5.2], [38, -4.5], [38, 1.4], [17, 1.8]], '#2b3444', 1.9);
      rrect(c, 26, -8.2, 8, 3.2, 1, '#1b222e', 1.3);
      poly(c, [[37, -3.4], [50, -3.0], [50, 0.2], [37, 0.2]], isNeon ? th.primary : '#11161d', 1.5);
      poly(c, [[49, -4.2], [59, -3.8], [59, 0.8], [49, 1.2]], isNeon ? th.primary : '#1b2330', 1.5);
      if (isNeon) {
        c.fillStyle = th.primary;
        c.fillRect(10, -2.5, 24, 3);
      } else {
        poly(c, [[6, 3], [13, 3], [16.5, 13], [14, 19.5], [7, 18.5], [8, 12]], '#2c3442', 1.8);
      }
      poly(c, [[2, -11.5], [14, -11.5], [14, -5.5], [2, -5.5]], '#1e293b', 1.6);
      c.fillStyle = isNeon ? th.primary : '#38bdf8';
      c.fillRect(10, -10, 2.5, 3);
      if (isFlash) {
        muzzleFlash(c, 61, -1.6, 0, 0.42, t + ph, isNeon ? th.primary : '#ffbe44');
      }
    }
    c.restore();
  } else {
    const fHandX = carry === 'flag' ? 19 : sw * 0.72;
    const fHandY = carry === 'flag' ? -56 : -39;
    const fElbowX = carry === 'flag' ? 7 : sw * 0.32 - 3;
    const fElbowY = carry === 'flag' ? -52 : -52;
    drawArticulatedLimb25D(c, 2, -68, fElbowX, fElbowY, fHandX, fHandY, 5.2, bodyCol, ink);
  }

  c.restore();
  c.restore();
  if (carry === 'flag') {
    const dir = flip ? -1 : 1;
    drawMountedFlag(c, rawTh, x + dir * 22 * k, y - 10 * k, 54 * k, t, { mount: 'pole', staffHeight: 190 * k, flip, side });
  }
}

/** Distinct non-helmeted 3-joint articulated civilian rig (no combat helmet or tactical visor). */
function civilian(
  s: S,
  x: number,
  y: number,
  k: number,
  ph: number,
  style: 'coat' | 'suit' | 'medic' | 'pack',
  flip = false,
  seed = 0,
) {
  const { c, t } = s;
  const jacketColors = ['#475569', '#854d0e', '#3f6212', '#7c2d12', '#1e3a5f'];
  const coat = style === 'suit' ? '#1f2937' : style === 'medic' ? '#f8fafc' : jacketColors[Math.abs(seed) % jacketColors.length];
  const pants = style === 'suit' ? '#111827' : '#334155';
  const hair = ['#1e1b18', '#4a3525', '#785a3a', '#2c2520'][Math.abs(seed) % 4];
  const stride = springWave(t * 5.2 + ph);
  const sw = stride * 10.5;
  const bounce = Math.abs(stride) * 2.8;
  const breath = Math.sin(t * 2.8 + ph) * 1.4;
  const torsoTilt = 0.05 + Math.sin(t * 10.4 + ph) * 0.02 + breath * 0.012;
  const headBob = Math.sin(t * 10.4 + ph + 0.5) * 1.2;

  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Grounded contact shadow
  contactShadow(c, 0, 2, 19, 5, 0.42);

  // 2-segment articulated legs (hip -> knee -> ankle)
  for (const d of [-1, 1]) {
    const lx = d * sw;
    const kneeX = lx * 0.52 + (d > 0 ? 3.5 : -2);
    const kneeY = -14 - (d * stride > 0 ? 2.5 : 0);
    const footY = d * stride > 0 ? -2.5 : 0;
    drawArticulatedLimb25D(c, d * 3, -28 - bounce, kneeX, kneeY, lx, footY, 6.5, d < 0 ? shadeHex(pants, -0.22) : pants, INK);
    rrect(c, lx - 4, footY - 4, 11, 5, 2, '#141820', 1.8);
  }

  c.save();
  c.translate(0, -28 - bounce);
  c.rotate(torsoTilt);
  c.translate(0, 28 + breath * 0.7);

  // Articulated 2-segment back arm
  drawArticulatedLimb25D(c, -4, -68, -7 - sw * 0.35, -52, -sw * 0.75, -36, 5.2, shadeHex(coat, -0.22), INK);

  if (style === 'pack') {
    rrect(c, -22, -74, 14, 34, 4, '#6b5344', 2.5);
  }
  // Distinct articulated neck connecting torso to head
  const hy = -89 + headBob;
  rrect(c, -4.5, -82 + headBob * 0.4, 9, 10, 3, '#d9b896', 2);

  // Tapered shoulder & collar jacket silhouette
  poly(
    c,
    [[-16, -71], [-8, -77], [8, -77], [16, -71], [12.5, -28], [-12.5, -28]],
    coat,
    2.9,
  );
  poly(c, [[-7, -77], [0, -64], [7, -77]], shadeHex(coat, 0.16), 1.8);
  c.strokeStyle = 'rgba(15,23,42,0.45)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, -64);
  c.lineTo(0, -29);
  c.stroke();

  if (style === 'suit') {
    poly(c, [[-5, -74], [5, -74], [0, -56]], '#f8fafc', 1.5);
    c.fillStyle = '#dc2626';
    c.fillRect(-1.5, -70, 3, 16);
    rrect(c, 10, -34, 18, 14, 3, '#422006', 2);
  } else if (style === 'medic') {
    c.fillStyle = '#dc2626';
    c.fillRect(-6, -63, 12, 4);
    c.fillRect(-2, -67, 4, 12);
  }
  // Rim highlight on tapered shoulder
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-14, -71);
  c.lineTo(-8, -76);
  c.lineTo(8, -76);
  c.lineTo(14, -71);
  c.stroke();

  // Natural head & hair silhouette with head bob & rim glint
  c.beginPath();
  c.arc(0, hy, 12, 0, Math.PI * 2);
  fs(c, '#d9b896', 2.8);
  c.fillStyle = hair;
  c.beginPath();
  c.arc(-1, hy - 4, 12.5, Math.PI * 0.92, Math.PI * 2.02);
  c.closePath();
  c.fill();

  // Articulated 2-segment front arm
  const fHandX = style === 'suit' ? 14 : sw * 0.72 + 4;
  const fHandY = style === 'suit' ? -35 : -37;
  drawArticulatedLimb25D(c, 5, -68, 7 + sw * 0.3, -52, fHandX, fHandY, 5.5, coat, INK);

  c.restore();
  c.restore();
}

function missile(
  c: C,
  x: number,
  y: number,
  ang: number,
  k: number,
  body: string,
  t: number,
  flame = true,
  rawThOrHw?: FactionTheme | CountryHardwareProfile,
) {
  const isNeon = _activeStyle === 'BLOOD_DRAGON_NEON';
  const isFlir = _activeStyle === 'FLIR_RECON';
  const hw =
    rawThOrHw && 'missile' in rawThOrHw
      ? rawThOrHw
      : rawThOrHw
        ? resolveCountryHardware(rawThOrHw)
        : undefined;
  const mShape = hw?.missile ?? 'kalibr_slender';
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(k, k);
  if (flame) {
    const flen = 98 + Math.sin(t * 58) * 16;
    const plumeGlow = isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#ff8a2a';
    glowAt(c, -46, 0, isFlir ? 72 : 54, plumeGlow, isFlir ? 0.78 : 0.58);
    const g = c.createLinearGradient(-30, 0, -30 - flen, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, isNeon ? 'rgba(0,245,255,0.92)' : isFlir ? 'rgba(255,190,48,0.95)' : 'rgba(255,165,45,0.92)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-30, -7.5);
    c.lineTo(-30 - flen, 0);
    c.lineTo(-30, 7.5);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-30, -3);
    c.lineTo(-56, 0);
    c.lineTo(-30, 3);
    c.closePath();
    c.fill();
  }
  poly(c, [[-30, -9], [-16, -9], [-24, -24], [-35, -24]], isNeon ? '#00f5ff' : '#cfd5df', 2.4);
  poly(c, [[-30, 9], [-16, 9], [-24, 24], [-35, 24]], isNeon ? '#00f5ff' : '#cfd5df', 2.4);

  if (mShape === 'brahmos_ramjet') {
    // BrahMos: annular ramjet nose cowl + protruding shock cone + saffron/emerald stripe
    c.beginPath();
    c.roundRect(-34, -9.5, 62, 19, 4);
    fs(c, isNeon ? '#1e0b48' : isFlir ? '#f59e0b' : body, 2.8);
    poly(c, [[28, -9.5], [40, -5], [40, 5], [28, 9.5]], '#1e293b', 2.2);
    poly(c, [[38, -4.5], [58, 0], [38, 4.5]], isNeon ? '#ff2a85' : '#ff9933', 2.2);
    c.fillStyle = '#138808';
    c.fillRect(-10, -8, 12, 16);
  } else if (mShape === 'df21_biconic') {
    // DF-21/DF-26: elongated biconic MaRV nose + mid-body control fins
    poly(c, [[-4, -10], [8, -22], [14, -10]], '#cfd5df', 2.1);
    poly(c, [[-4, 10], [8, 22], [14, 10]], '#cfd5df', 2.1);
    c.beginPath();
    c.roundRect(-34, -9, 54, 18, 4);
    fs(c, isNeon ? '#1e0b48' : isFlir ? '#f59e0b' : body, 2.8);
    poly(c, [[20, -9], [40, -5], [64, 0], [40, 5], [20, 9]], isNeon ? '#ff2a85' : '#de2910', 2.6);
  } else if (mShape === 'jassm_stealth') {
    // Faceted chined stealth JASSM / Storm Shadow
    poly(c, [[-34, -7], [26, -8], [54, 0], [26, 8], [-34, 7]], isNeon ? '#1e0b48' : isFlir ? '#f59e0b' : '#334155', 2.8);
    poly(c, [[-8, -7], [-22, -26], [-12, -26], [4, -7]], '#475569', 2);
  } else {
    c.beginPath();
    c.roundRect(-34, -8.5, 62, 17, 5);
    fs(c, isNeon ? '#1e0b48' : isFlir ? '#f59e0b' : body, 2.8);
    poly(c, [[28, -8.5], [54, 0], [28, 8.5]], isNeon ? '#ff2a85' : isFlir ? '#fef08a' : '#e8edf5', 2.6);
  }

  c.strokeStyle = isNeon ? '#00f5ff' : 'rgba(255,255,255,0.72)';
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(-30, -6);
  c.lineTo(44, -2);
  c.stroke();
  c.restore();
}

function satellite(s: S, th: FactionTheme, x: number, y: number, k: number, rot: number) {
  const { c, t, stylePreset } = s;
  const side = sideOf(s, th);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const satRig = !isNeon && !isFlir ? getSatelliteRigImages() : null;

  if (satRig) {
    const busW = 114;
    const busH = busW * (581 / 900);
    const solarW = 104;
    const solarH = solarW * (284 / 900);

    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(k, k);

    // Truss arms connecting flanking solar wings to spacecraft bus
    c.strokeStyle = '#9aa8bd';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-48, -2);
    c.lineTo(-30, -2);
    c.moveTo(30, -2);
    c.lineTo(48, -2);
    c.stroke();

    // Left solar wing (mirrored cleanly outward)
    c.save();
    c.translate(-78, -2);
    c.scale(-1, 1);
    c.drawImage(satRig.solar, -solarW * 0.5, -solarH * 0.5, solarW, solarH);
    c.restore();

    // Right solar wing drawn behind lens/bus
    c.save();
    c.translate(78, -2);
    c.drawImage(satRig.solar, -solarW * 0.5, -solarH * 0.5, solarW, solarH);
    c.restore();

    // Gold thermal-foil optical recon satellite bus
    c.drawImage(satRig.bus, -busW * 0.5, -busH * 0.5, busW, busH);

    // Faction status beacon anchored to vertical antenna mast tip
    glowAt(c, -37.4, -25.5, 20, th.visor, 0.55);
    c.fillStyle = th.visor;
    c.beginPath();
    c.arc(-37.4, -25.5, 5.2 + Math.sin(t * 3.5) * 1.1, 0, Math.PI * 2);
    c.fill();

    c.restore();
    return;
  }

  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(k, k);
  // Truss arms & segmented solar arrays with blue glint
  for (const d of [-1, 1]) {
    c.strokeStyle = '#9aa8bd';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(d * 26, 0);
    c.lineTo(d * 42, 0);
    c.stroke();

    c.save();
    c.translate(d * 78, 0);
    rrect(c, -48, -20, 96, 40, 3, '#132444', 2.8);
    c.strokeStyle = 'rgba(130,200,255,0.62)';
    c.lineWidth = 1.5;
    for (let i = -32; i <= 32; i += 16) {
      c.beginPath();
      c.moveTo(i, -20);
      c.lineTo(i, 20);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-48, 0);
    c.lineTo(48, 0);
    c.stroke();
    c.fillStyle = 'rgba(180,225,255,0.16)';
    c.fillRect(-46, -18, 92, 10);
    c.restore();
  }
  // Gold thermal-foil bus + armored core
  rrect(c, -30, -28, 60, 56, 8, '#c89b32', 3.2);
  rrect(c, -26, -24, 52, 48, 6, th.armor, 2.5);
  const hullBadge = new Path2D();
  hullBadge.rect(-22, -11, 44, 22);
  fillPathWithFlag(c, th, hullBadge, -22, -11, 44, 22, side);
  // Optical sensor dish & status beacon
  c.beginPath();
  c.arc(0, 32, 14, Math.PI, 0);
  fs(c, '#cfd7e4', 2.5);
  glowAt(c, 0, -34, 22, th.visor, 0.55);
  c.fillStyle = th.visor;
  c.beginPath();
  c.arc(0, -34, 7 + Math.sin(t * 3.5) * 1.2, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function building(c: C, x: number, y: number, w: number, h: number, color: string, lit: string, litChance: number, seed = 0) {
  const isNeon = _activeStyle === 'BLOOD_DRAGON_NEON';
  const isMuted = _activeStyle === 'WAR_DOC_MUTED';
  const isFlir = _activeStyle === 'FLIR_RECON';
  const bColor = isNeon ? '#10072b' : isMuted ? '#303742' : isFlir ? '#0f1724' : color;
  const bLit = isNeon ? (seed % 2 === 0 ? '#00f5ff' : '#ff2a85') : isFlir ? '#ffb020' : isMuted ? '#f59e0b' : lit;
  rrect(c, x, y - h, w, h, 3, bColor, 2.8);
  // Side architectural shadow strip & top rim highlight
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.fillRect(x + w * 0.72, y - h + 2, w * 0.28 - 2, h - 4);
  c.strokeStyle = isNeon ? '#00f5ff' : 'rgba(255,255,255,0.2)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + 2, y - h + 2);
  c.lineTo(x + w - 2, y - h + 2);
  c.stroke();
  if (seed % 3 === 0) {
    c.fillStyle = shadeHex(bColor, -0.2);
    c.fillRect(x + w * 0.22, y - h - 10, w * 0.34, 10);
  }
  if (seed % 5 === 0) {
    c.strokeStyle = isNeon ? '#ff2a85' : styleInk();
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x + w * 0.5, y - h);
    c.lineTo(x + w * 0.5, y - h - 28);
    c.stroke();
  }
  for (let wy = y - h + 14; wy < y - 14; wy += 24) {
    for (let wx = x + 10; wx < x + w - 12; wx += 20) {
      const on = ((wx * 13 + wy * 7 + seed) % 100) / 100 < (isFlir ? litChance * 0.45 : litChance);
      c.fillStyle = on ? bLit : 'rgba(0,0,0,0.38)';
      c.fillRect(wx, wy, 10, 12);
    }
  }
}

function skyline(s: S, base: number, litChance: number, tint: string) {
  const { c, stylePreset } = s;
  const effTint =
    stylePreset === 'BLOOD_DRAGON_NEON'
      ? '#120733'
      : stylePreset === 'WAR_DOC_MUTED'
        ? '#2c333d'
        : stylePreset === 'FLIR_RECON'
          ? '#0f1724'
          : tint;

  if (
    drawEnvLayer(s, 'city', base + 6, {
      targetHeight: 345,
      alpha: 0.94,
      tintColor: effTint,
      tintStrength: s.p.light === 'night' ? 0.14 : 0.08,
      seed: base * 0.01,
      parallaxSpeed: 0.04,
    })
  ) {
    if (litChance > 0.08 && s.p.light === 'night') {
      const haze = c.createLinearGradient(0, base - 160, 0, base + 10);
      haze.addColorStop(0, 'rgba(255,217,138,0)');
      haze.addColorStop(1, `rgba(255,217,138,${Math.min(0.22, litChance * 0.35)})`);
      c.fillStyle = haze;
      c.fillRect(0, base - 160, SCENE_W, 170);
    }
    return;
  }

  // Distant background skyline silhouette layer for atmospheric depth
  let bx = -10;
  let bi = 0;
  while (bx < SCENE_W) {
    const bw = 64 + ((bi * 43) % 58);
    const bh = 180 + ((bi * 97) % 290);
    c.fillStyle = withAlpha(shadeHex(effTint, 0.16), 0.52);
    c.fillRect(bx, base - bh, bw, bh);
    bx += bw + 12;
    bi++;
  }
  // Foreground inked skyline layer
  let x = -20;
  let i = 0;
  while (x < SCENE_W) {
    const w = 70 + ((i * 37) % 60);
    const h = 150 + ((i * 83) % 250);
    building(c, x, base, w, h, effTint, '#ffd98a', litChance, i * 11);
    x += w + 6;
    i++;
  }
}

function ring(c: C, x: number, y: number, r: number, color: string, a: number, lw = 3) {
  const effA = Math.max(0, Math.min(1, a));
  if (effA <= 0.005 || r <= 1) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  // Primary outer additive shockwave ring
  c.strokeStyle = withAlpha(color, effA);
  c.lineWidth = lw;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  // Inner secondary concentric pressure ring + crisp specular core wave
  if (r > 12) {
    c.strokeStyle = withAlpha('#fff7d6', effA * 0.55);
    c.lineWidth = Math.max(1.2, lw * 0.55);
    c.beginPath();
    c.arc(x, y, r * 0.72, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = withAlpha(color, effA * 0.35);
    c.lineWidth = Math.max(1, lw * 0.4);
    c.beginPath();
    c.arc(x, y, r * 0.46, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

function brackets(c: C, x: number, y: number, r: number, color: string, lw = 4) {
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'round';
  const a = r * 0.45;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    c.beginPath();
    c.moveTo(x + sx * r, y + sy * (r - a));
    c.lineTo(x + sx * r, y + sy * r);
    c.lineTo(x + sx * (r - a), y + sy * r);
    c.stroke();
  }
}

function sparks(c: C, x: number, y: number, t: number, n: number, color: string, spread = 90) {
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + Math.floor(t * 12) * 0.7;
    const d = ((t * 140 + i * 31) % spread);
    c.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 4, 4);
  }
}

/**
 * High-impact mid-air / target intercept shatter:
 * hides the destroyed PNG behind an immediate oversized bright impact bloom (0..0.24),
 * expanding concentric shockwaves, dense dark smoke plume, 14 spinning jagged vector shards
 * flying outward along the impact vector with trailing smoke arcs, and orange-white spark streaks.
 */
function drawInterceptShatter25D(
  c: C,
  x: number,
  y: number,
  prog: number,
  impactAng: number,
  primaryHex: string,
  armorHex: string,
  scale = 1,
  seed = 1,
  t = 0,
) {
  const p = Math.max(0, Math.min(1, prog));
  if (p >= 1) return;

  c.save();
  // 1. Immediate oversized bright impact bloom + jagged starburst masking sprite disappearance (~0.15-0.25s peak)
  if (p < 0.42) {
    const f = p / 0.42;
    const bloomR = (175 + f * 95) * scale;
    const flashA = f < 0.25 ? 1.0 : Math.max(0, 1 - (f - 0.25) / 0.75);
    glowAt(c, x, y, bloomR * 1.15, '#ff8a1e', 0.94 * flashA);
    glowAt(c, x, y, bloomR * 0.62, '#fff8c8', 0.98 * flashA);
    if (f < 0.55) {
      const starA = 1 - f / 0.55;
      c.save();
      c.translate(x, y);
      c.rotate(seed * 0.6 + f * 0.4);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = withAlpha('#ffffff', 0.95 * starA);
      c.beginPath();
      const spikes = 12;
      for (let si = 0; si < spikes * 2; si++) {
        const ang = (si / (spikes * 2)) * Math.PI * 2;
        const rad = (si % 2 === 0 ? 128 : 34) * scale * (0.7 + f * 0.55);
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (si === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
      c.restore();
    }
  }

  // 2. Concentric expanding shockwaves
  ring(c, x, y, (28 + p * 270) * scale, '#fde047', 0.95 * (1 - p), 5.5 * scale);
  ring(c, x, y, (14 + p * 185) * scale, '#ffffff', 0.85 * (1 - p), 3.4 * scale);

  // 3. Dense dark smoke plume billowing outward & upward
  const plumeCount = 9;
  for (let i = 0; i < plumeCount; i++) {
    const a = impactAng + Math.sin(i * 1.73 + seed) * 1.85;
    const dist = (14 + Math.pow(p, 0.72) * (58 + (i % 3) * 34)) * scale;
    const px = x + Math.cos(a) * dist + Math.sin(seed + i) * 12 * scale;
    const py = y + Math.sin(a) * dist - p * (36 + (i % 4) * 12) * scale;
    const pr = ((26 + (i % 3) * 14) + p * 54) * scale;
    const sa = (p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.86)) * 0.72;
    if (sa <= 0.02) continue;
    c.fillStyle = i % 3 === 0 ? `rgba(15, 23, 42, ${sa})` : i % 2 === 0 ? `rgba(30, 41, 59, ${sa})` : `rgba(51, 65, 85, ${sa * 0.85})`;
    c.beginPath();
    c.arc(px, py, pr, 0, Math.PI * 2);
    c.fill();
  }

  // 4. Orange-white velocity spark streaks radiating outward
  const sparkCount = 10;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  for (let i = 0; i < sparkCount; i++) {
    const spread = ((i / (sparkCount - 1)) - 0.5) * 3.1 + Math.sin(seed * 2.1 + i) * 0.25;
    const ang = impactAng + spread;
    const speedMult = 155 + (i % 4) * 75;
    const headD = Math.pow(p, 0.75) * speedMult * scale;
    const tailD = Math.max(0, headD - (36 + (1 - p) * 28) * scale);
    const sa = Math.max(0, 1 - p * 1.15);
    if (sa <= 0.02) continue;
    c.strokeStyle = i % 2 === 0 ? withAlpha('#fb923c', sa) : withAlpha('#fde047', sa);
    c.lineWidth = (4.2 - p * 2.4) * scale;
    c.beginPath();
    c.moveTo(x + Math.cos(ang) * tailD, y + Math.sin(ang) * tailD);
    c.lineTo(x + Math.cos(ang) * headD, y + Math.sin(ang) * headD);
    c.stroke();
    c.strokeStyle = withAlpha('#ffffff', sa * 0.9);
    c.lineWidth = Math.max(1.2, (2.0 - p * 1.2) * scale);
    c.beginPath();
    c.moveTo(x + Math.cos(ang) * lerp(tailD, headD, 0.5), y + Math.sin(ang) * lerp(tailD, headD, 0.5));
    c.lineTo(x + Math.cos(ang) * headD, y + Math.sin(ang) * headD);
    c.stroke();
  }
  c.restore();

  // 5. 14 spinning angular vector debris shards with trailing smoke arcs along impact vector
  const shardCount = 14;
  const shardColors = [primaryHex, armorHex, '#334155', '#1e293b', '#94a3b8'];
  for (let i = 0; i < shardCount; i++) {
    const hash = Math.sin(seed * 17.3 + i * 3.17);
    const cone = hash * 1.45 + ((i % 5 === 0 ? 1 : 0) * Math.PI * (hash > 0 ? 0.65 : -0.65));
    const ang = impactAng + cone;
    const speed = (155 + Math.abs(Math.cos(seed + i * 2.3)) * 185) * scale;
    const travel = Math.pow(p, 0.78) * speed;
    const grav = p * p * (82 + (i % 3) * 26) * scale;
    const sx = x + Math.cos(ang) * travel;
    const sy = y + Math.sin(ang) * travel + grav;
    const tailTravel = Math.max(0, travel * 0.45);
    const tailGrav = (p * 0.45) * (p * 0.45) * (82 + (i % 3) * 26) * scale;
    const tx0 = x + Math.cos(ang) * tailTravel;
    const ty0 = y + Math.sin(ang) * tailTravel + tailGrav;
    const shardA = p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
    if (shardA <= 0.02) continue;

    // Trailing smoke arc behind shard
    c.save();
    c.strokeStyle = `rgba(30, 41, 59, ${0.42 * shardA})`;
    c.lineWidth = Math.max(2, (7.5 - p * 4.5) * scale);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(tx0, ty0);
    c.quadraticCurveTo(lerp(tx0, sx, 0.5), lerp(ty0, sy, 0.5) - 10 * scale, sx, sy);
    c.stroke();

    // Jagged cel-shaded angular vector shard
    c.globalAlpha = shardA;
    c.translate(sx, sy);
    c.rotate((i * 0.85 + seed) + p * (8 + (i % 5) * 3.5) * (i % 2 === 0 ? 1 : -1) + t * 0.2);
    const sSz = (9 + (i % 4) * 3.5) * scale;
    c.fillStyle = shardColors[i % shardColors.length];
    c.strokeStyle = INK;
    c.lineWidth = Math.max(1.8, 2.5 * scale);
    c.beginPath();
    if (i % 3 === 0) {
      c.moveTo(-sSz * 1.15, -sSz * 0.28);
      c.lineTo(sSz * 0.45, -sSz * 0.62);
      c.lineTo(sSz * 1.25, sSz * 0.14);
      c.lineTo(-sSz * 0.35, sSz * 0.52);
    } else if (i % 3 === 1) {
      c.moveTo(-sSz, sSz * 0.42);
      c.lineTo(0, -sSz * 0.82);
      c.lineTo(sSz * 1.12, -sSz * 0.15);
      c.lineTo(sSz * 0.3, sSz * 0.68);
    } else {
      c.moveTo(-sSz * 1.05, 0);
      c.lineTo(-sSz * 0.2, -sSz * 0.58);
      c.lineTo(sSz * 1.18, 0.1 * sSz);
      c.lineTo(-sSz * 0.15, sSz * 0.44);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  c.restore();
}

const ease = (v: number) => v * v * (3 - 2 * v);
const springEase = (v: number) => {
  const c = clamp01(v);
  const smooth = c * c * (3 - 2 * c);
  return smooth + Math.sin(c * Math.PI) * 0.08 * (1 - c);
};
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ───────────────────────── 1. AIR / ORBITAL ─────────────────────────

function airOrbital(s: S) {
  const { c, t, u, b, r, p } = s;
  backdrop(s, 0.7);
  switch (p.variant) {
    case 'AWACS_SWEEP': {
      drawLayeredHorizon(c, 1360, SCENE_W, SCENE_H, t, {
        skyTop: '#060B14',
        skyMid: '#0F1B2C',
        horizonGlow: '#1F344D',
        groundTop: '#101824',
        groundBottom: '#070B12',
        ridgeFar: '#121E2D',
        ridgeMid: '#0B131E',
        accentColor: '#2CE8F5',
        accentAlpha: 0.11,
        ridgeAmplitude: 96,
        showSky: false,
      });
      clouds(s, 540, 4, 0.14);
      clouds(s, 1140, 5, 0.22);
      const bob = Math.sin(t * 2.1) * 7;
      const dx = CX - 8;
      const dy = CY + 42 + bob - 86;

      // Volumetric sweeping radar beam behind foreground aircraft (#2CE8F5 friendly/tech accent)
      const ang = -0.35 + Math.sin(t * 1.8) * 0.52;
      c.save();
      c.translate(dx, dy);
      c.rotate(ang);
      const beamG = c.createLinearGradient(0, 0, 620, 0);
      beamG.addColorStop(0, withAlpha('#2CE8F5', 0.54));
      beamG.addColorStop(0.55, withAlpha('#2CE8F5', 0.16));
      beamG.addColorStop(1, withAlpha('#2CE8F5', 0));
      c.fillStyle = beamG;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(620, -86);
      c.lineTo(620, 86);
      c.closePath();
      c.fill();
      c.strokeStyle = withAlpha('#2CE8F5', 0.78);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(620, 0);
      c.stroke();
      c.restore();

      // Detailed AWACS E-3 airframe with contrails, turbofans, panel seams & crisp rim lighting
      c.save();
      c.translate(CX, CY + 42 + bob);
      c.scale(2.2, 2.2);
      // Twin engine contrails
      for (const ey of [22, 36]) {
        const ct = c.createLinearGradient(-56, ey, -220, ey);
        ct.addColorStop(0, 'rgba(220,238,255,0.52)');
        ct.addColorStop(1, 'rgba(220,238,255,0)');
        c.strokeStyle = ct;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(-56, ey);
        c.lineTo(-220, ey);
        c.stroke();
      }
      // Swept wing & underwing turbofan pods
      poly(c, [[-34, 4], [34, 4], [-22, 54], [-66, 54]], b.armor, 2.4);
      rrect(c, -20, 16, 30, 11, 4, '#252e3d', 2);
      rrect(c, -44, 31, 28, 10, 4, '#252e3d', 2);
      // Tail fin with faction livery
      const awacsFin = new Path2D();
      awacsFin.moveTo(-114, -4);
      awacsFin.lineTo(-98, -54);
      awacsFin.lineTo(-82, -54);
      awacsFin.lineTo(-86, -4);
      awacsFin.closePath();
      fillPathWithFlag(c, b, awacsFin, -114, -54, 32, 50, 'blue');
      c.strokeStyle = INK;
      c.lineWidth = 2.2;
      c.stroke(awacsFin);
      // Main fuselage with shaded belly & cockpit glazing
      poly(c, [[-122, 0], [-102, -16], [92, -14], [134, 2], [92, 13], [-112, 13]], b.armorHighlight, 2.6);
      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.fillRect(-108, 4, 210, 8);
      c.fillStyle = '#2CE8F5';
      c.fillRect(-102, -2, 198, 4.0);
      poly(c, [[94, -12], [116, -6], [112, -1], [94, -2]], '#bfe4ff', 1.8);
      // Crisp dorsal cyan/steel directional rim highlight
      drawRimStroke(c, [[-102, -15.5], [92, -13.5], [132, 1]], 'rgba(44, 232, 245, 0.72)', 1.5);
      // Rotodome struts
      rrect(c, -18, -36, 10, 22, 2, '#2a3140', 2);
      rrect(c, 4, -36, 10, 22, 2, '#2a3140', 2);
      c.restore();

      // Spinning striped radome disc + radar beacon glow
      glowAt(c, dx, dy, 120, '#2CE8F5', 0.25);
      c.beginPath();
      c.ellipse(dx, dy, 102, 23, 0, 0, Math.PI * 2);
      fs(c, '#dde4ee', 3.5);
      c.save();
      c.clip();
      c.fillStyle = '#1b2434';
      const stripeX = dx + (((t * 1.1) % 1) * 240) - 120;
      c.fillRect(stripeX - 24, dy - 26, 48, 52);
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fillRect(dx - 104, dy - 22, 208, 7);
      c.restore();
      c.strokeStyle = 'rgba(44, 232, 245, 0.75)';
      c.lineWidth = 1.8;
      c.beginPath();
      c.ellipse(dx, dy, 102, 23, Math.PI, Math.PI, Math.PI * 2);
      c.stroke();

      // Tracked enemy interceptors with datalink vectors (#E23E3E threat accent) & amber focus pulse
      for (let i = 0; i < 3; i++) {
        const bx = 740 + i * 74;
        const by = 410 + i * 94 + Math.sin(t * 1.5 + i) * 14;
        c.strokeStyle = withAlpha('#E23E3E', 0.36);
        c.setLineDash([8, 8]);
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(dx, dy);
        c.lineTo(bx, by);
        c.stroke();
        c.setLineDash([]);
        jet(s, r, bx, by, 0.56, true, 0.7);
        brackets(c, bx, by, 48 + Math.sin(t * 6 + i) * 4, i === 0 ? '#F5C542' : '#E23E3E', 3.2);
      }
      break;
    }
    case 'STEALTH_BAY_OPEN': {
      clouds(s, 360, 4, 0.14);
      clouds(s, 1180, 5, 0.2);
      const open = ease(clamp01(u * 1.55));
      const drop = clamp01((u - 0.35) / 0.65);
      const shake = 0;

      c.save();
      c.translate(CX, CY - 20 + Math.sin(t * 1.8) * 5);

      // Wingtip condensation trails
      for (const d of [-1, 1]) {
        const vt = c.createLinearGradient(d * 392, 168, d * 430, 390);
        vt.addColorStop(0, 'rgba(230,242,255,0.48)');
        vt.addColorStop(1, 'rgba(230,242,255,0)');
        c.strokeStyle = vt;
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(d * 392, 168);
        c.lineTo(d * 425, 380);
        c.stroke();
      }

      // Country-accurate bomber airframe (USA B-2 flying wing vs Russia Tu-160 variable-sweep vs stealth delta)
      const bomberHw = resolveCountryHardware(b);
      if (bomberHw.bomber === 'tu160_variable') {
        poly(c, [[0, -350], [26, -150], [34, 150], [0, 250], [-34, 150], [-26, -150]], shadeHex(b.armor, -0.15), 4.2);
        poly(c, [[-26, -80], [-370, 120], [-345, 165], [-26, 45]], shadeHex(b.armor, -0.35), 3.8);
        poly(c, [[26, -80], [370, 120], [345, 165], [26, 45]], shadeHex(b.armor, -0.35), 3.8);
      } else {
        const wing = new Path2D();
        wing.moveTo(0, -340);
        wing.lineTo(395, 168);
        wing.lineTo(295, 142);
        wing.lineTo(215, 198);
        wing.lineTo(120, 162);
        wing.lineTo(0, 236);
        wing.lineTo(-120, 162);
        wing.lineTo(-215, 198);
        wing.lineTo(-295, 142);
        wing.lineTo(-395, 168);
        wing.closePath();
        const wingG = c.createLinearGradient(0, -340, 0, 236);
        wingG.addColorStop(0, shadeHex(b.armor, -0.22));
        wingG.addColorStop(0.5, shadeHex(b.armor, -0.48));
        wingG.addColorStop(1, shadeHex(b.armor, -0.68));
        c.fillStyle = wingG;
        c.fill(wing);
        c.strokeStyle = INK;
        c.lineWidth = 4.5;
        c.stroke(wing);
      }

      // Stealth RAM panel seams & leading-edge rim highlights
      c.strokeStyle = withAlpha(b.armorHighlight, 0.65);
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(-388, 162);
      c.lineTo(0, -334);
      c.lineTo(388, 162);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.16)';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(0, -290);
      c.lineTo(210, 150);
      c.moveTo(0, -290);
      c.lineTo(-210, 150);
      c.stroke();

      // Internal illuminated rotary weapons bay + hinged hydraulic bay doors
      const bayW = 76;
      rrect(c, -bayW, -54, bayW * 2, 206, 6, '#141923', 3.5);
      if (open > 0.04) {
        glowAt(c, 0, 48, 250 * open + 10, '#ff9c3b', 0.62 * open);
        rrect(c, -bayW + 8, -46, (bayW - 8) * 2, 190, 4, '#2d1a10', 2);
        c.fillStyle = withAlpha('#ffb24a', 0.45 * open);
        for (let ry = -30; ry <= 120; ry += 36) c.fillRect(-bayW + 14, ry, (bayW - 14) * 2, 8);
      }
      const doorW = bayW * (1 - open * 0.78);
      rrect(c, -bayW - open * 28, -54, doorW + 16, 206, 4, shadeHex(b.armor, -0.35), 3);
      rrect(c, bayW + open * 28 - (doorW + 16), -54, doorW + 16, 206, 4, shadeHex(b.armor, -0.35), 3);

      // Released precision cruise missile igniting below bay (country-accurate missile)
      if (drop > 0.02) {
        const my = 40 + ease(drop) * 430;
        const ignited = drop > 0.35;
        missile(c, 0, my, Math.PI / 2, 1.15, b.primary, t, ignited, b);
        if (ignited) sparks(c, 0, my - 56, t, 8, '#ffd478', 48);
      }
      c.restore();

      // Faction wing livery patches
      for (const d of [-1, 1]) {
        const patch = new Path2D();
        patch.moveTo(CX + shake + d * 245, CY + 96);
        patch.lineTo(CX + shake + d * 328, CY + 132);
        patch.lineTo(CX + shake + d * 296, CY + 78);
        patch.closePath();
        fillPathWithFlag(c, b, patch, CX + shake + 245 * d - (d < 0 ? 83 : 0), CY + 78, 83, 54, 'blue');
      }
      break;
    }
    case 'CARRIER_CATAPULT': {
      parallaxMidground25D(s, 960, { samSilhouettes: false, smokePlumes: 2, shiftDir: -1 });
      clouds(s, 420, 4, 0.2);
      sea(s, 1080, shadeHex(b.shadow, -0.2), '#05111d', 7);

      const deckY = 1015;
      const launch = Math.pow(u, 1.65);
      const jx = 300 + launch * 640;
      const lift = Math.max(0, u - 0.56) * 2.3 * 125;
      const climbAngle = Math.max(0, u - 0.56) * -0.26;
      c.save();

      // Carrier hull side & overhanging flight deck with perspective markings
      poly(c, [[40, deckY + 52], [1040, deckY + 52], [1000, deckY + 120], [80, deckY + 120]], '#252c38', 4);
      poly(c, [[30, deckY], [1050, deckY], [1020, deckY + 62], [60, deckY + 62]], '#3e4654', 4.5);
      c.strokeStyle = 'rgba(255,255,255,0.38)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(36, deckY + 3);
      c.lineTo(1044, deckY + 3);
      c.stroke();
      c.strokeStyle = '#f5c542';
      c.lineWidth = 3.5;
      c.setLineDash([28, 18]);
      c.beginPath();
      c.moveTo(270, deckY + 24);
      c.lineTo(1010, deckY + 24);
      c.stroke();
      c.setLineDash([]);

      // Detailed carrier island aft-left with angled deck shadow
      angledShadow25D(c, 190, deckY + 8, 105, 16, 26, 0.42);
      poly(c, [[76, deckY], [96, deckY - 126], [238, deckY - 126], [262, deckY]], b.armorHighlight, 3.8);
      rrect(c, 114, deckY - 108, 96, 18, 3, '#102438', 2.5);
      c.fillStyle = b.visor;
      c.fillRect(118, deckY - 104, 88, 10);
      rrect(c, 146, deckY - 178, 34, 52, 4, b.armor, 3);
      c.fillStyle = '#dfe6f0';
      c.fillRect(163 - Math.abs(Math.cos(t * 4)) * 34, deckY - 186, Math.abs(Math.cos(t * 4)) * 68 + 8, 7);
      drawMastFlag(c, b, 198, deckY - 126, 1.15, t, false, 'blue');

      // Raised Jet Blast Deflector (JBD) + radial afterburner light-spill onto wet flight deck
      poly(c, [[236, deckY], [254, deckY - 34], [274, deckY - 34], [268, deckY]], '#262d38', 3);
      explosionLightSpill25D(c, jx - 76, deckY - 34 - lift, 145, deckY + 16, '#ff8828', 0.65);

      // Swirling pressurized catapult steam plume along track
      for (let i = 0; i < 12; i++) {
        const px = 265 + ((i * 68 + t * 175) % Math.max(90, jx - 230));
        const rSteam = 16 + (i % 3) * 11;
        c.fillStyle = `rgba(240,248,255,${0.36 - (i % 4) * 0.06})`;
        c.beginPath();
        c.arc(px, deckY - 6 - (i % 3) * 10, rSteam, 0, Math.PI * 2);
        c.fill();
      }
      if (lift < 48) angledShadow25D(c, jx, deckY + 14, 92 * (1 - lift / 58), 12, 24, 0.48 * (1 - lift / 58));

      c.save();
      c.translate(jx, deckY - 40 - lift);
      c.rotate(climbAngle);
      jet(s, b, 0, 0, 1.28, false, 1.6);
      c.restore();
      sparks(c, jx - 86, deckY - 32 - lift * 0.4, t, 14, '#ffae42', 85);
      c.restore();
      break;
    }
    case 'DOGFIGHT_FLARES': {
      clouds(s, 420, 4, 0.16);
      clouds(s, 1080, 5, 0.2);
      const isHistAir = s.era === 'WWI' || s.era === 'WWII';
      const bankSpeed = s.era === 'WWI' ? 0.55 : s.era === 'WWII' ? 0.78 : 1.0;
      const ax = 365 + Math.sin(t * 1.1 * bankSpeed) * (s.era === 'WWI' ? 28 : 42);
      const ay = 985 + Math.cos(t * 1.4 * bankSpeed) * 26;
      const bx = 720 - Math.sin(t * 1.1 * bankSpeed) * (s.era === 'WWI' ? 28 : 42);
      const by = 665 + Math.sin(t * 1.5 * bankSpeed) * 24;
      const flybyDrift = Math.sin(t * 1.4) * 2.5;

      c.save();
      c.translate(flybyDrift, -flybyDrift * 0.6);

      if (isHistAir) {
        // Era Air Combat: Biplanes (WWI) or Prop Fighters (WWII) with nose/wing MG tracer bursts & smoke ribbon (NO IR flares)
        const ang = Math.atan2(by - ay, bx - ax);
        c.strokeStyle = 'rgba(226, 232, 240, 0.36)';
        c.lineWidth = s.era === 'WWI' ? 6 : 8;
        c.beginPath();
        c.moveTo(bx + 30, by + 18);
        c.quadraticCurveTo(bx + 150, by - 25, bx + 280, by - 55);
        c.stroke();

        // Dotted MG tracer streams from pursuer's nose/wings toward lead aircraft
        const tracerSpeed = s.era === 'WWI' ? 42 : 68;
        for (let tr = 0; tr < 9; tr++) {
          const tf = ((t * (s.era === 'WWI' ? 1.4 : 2.1) + tr * 0.11) % 1);
          const dist = tf * Math.hypot(bx - ax, by - ay);
          const tx = ax + 72 + Math.cos(ang) * dist;
          const ty = ay - 14 + Math.sin(ang) * dist + Math.sin(tr * 1.9 + t * tracerSpeed * 0.1) * 5;
          c.strokeStyle = s.era === 'WWI' ? '#fde047' : '#fb923c';
          c.lineWidth = s.era === 'WWI' ? 3 : 4;
          c.beginPath();
          c.moveTo(tx - Math.cos(ang) * 20, ty - Math.sin(ang) * 20);
          c.lineTo(tx, ty);
          c.stroke();
        }
        muzzleFlash(c, ax + 68, ay - 16, ang, s.era === 'WWI' ? 0.36 : 0.48, t, '#ffce54');

        c.save();
        c.translate(bx, by);
        c.rotate((s.era === 'WWI' ? -0.1 : -0.18) + Math.sin(t * 1.3 * bankSpeed) * 0.06);
        jet(s, r, 0, 0, 1.35, true, 0.9);
        c.restore();

        c.save();
        c.translate(ax, ay);
        c.rotate((s.era === 'WWI' ? -0.18 : -0.26) + Math.cos(t * 1.2 * bankSpeed) * 0.05);
        jet(s, b, 0, 0, 1.35, false, 1.0);
        c.restore();
      } else {
        // MODERN: Chasing IR missile locks onto decoy flare cascade and stops/detonates short of the jet
        const decoyT = clamp01((u - 0.36) / 0.36);
        const mk = clamp01(u * 1.15);
        const hitDecoy = u >= 0.72;
        const flareX = bx + 98;
        const flareY = by + 188;
        const chaseX = 445 + mk * 215;
        const chaseY = 945 - mk * 155;
        const mx = lerp(chaseX, flareX, decoyT * decoyT);
        const my = lerp(chaseY, flareY, decoyT * decoyT);
        const mAng = Math.atan2(my - (chaseY - 12), mx - (chaseX - 18));

        c.strokeStyle = 'rgba(235,242,250,0.45)';
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(435, 955);
        c.quadraticCurveTo(505, 895, mx, my);
        c.stroke();

        c.save();
        c.translate(bx, by);
        c.rotate(-0.14 + Math.sin(t * 1.3) * 0.06);
        jet(s, r, 0, 0, 1.4, true, 1.25);
        c.restore();

        c.save();
        c.translate(ax, ay);
        c.rotate(-0.22 + Math.cos(t * 1.2) * 0.05);
        jet(s, b, 0, 0, 1.4, false, 1.3);
        c.restore();

        for (let i = 0; i < 11; i++) {
          const k = (t * 0.95 + i * 0.09) % 1;
          const fx = bx + 42 + k * 145 + Math.sin(i * 2.1) * 28;
          const fy = by + 26 + k * 360 + Math.cos(i) * 18;
          c.strokeStyle = `rgba(245,240,230,${0.45 * (1 - k)})`;
          c.lineWidth = 5 * (1 - k * 0.4);
          c.beginPath();
          c.moveTo(fx, fy);
          c.quadraticCurveTo(fx - 34 * k, fy - 48 * k, fx - 82 * k, fy - 102 * k);
          c.stroke();
          glowAt(c, fx, fy, 46 * (1 - k) + 10, '#ffb838', 0.92 * (1 - k));
          c.fillStyle = '#fffce0';
          c.beginPath();
          c.arc(fx, fy, 5 * (1 - k) + 2, 0, Math.PI * 2);
          c.fill();
        }

        if (!hitDecoy) {
          drawFighterMissile(s, b, mx, my, decoyT > 0.1 ? mAng : -0.66, 0.96, '#e8edf5', true);
        } else {
          const puffP = clamp01((u - 0.72) / 0.28);
          glowAt(c, flareX, flareY, 92 * (1 - puffP * 0.35), '#ffbe4a', 0.9 * (1 - puffP));
          c.fillStyle = `rgba(240, 244, 248, ${0.65 * (1 - puffP)})`;
          c.beginPath();
          c.arc(flareX, flareY, 26 + puffP * 68, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = `rgba(55, 65, 81, ${0.55 * (1 - puffP)})`;
          c.beginPath();
          c.arc(flareX + 18 * puffP, flareY - 12 * puffP, 18 + puffP * 44, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
      break;
    }
    case 'HYPERSONIC_DROP': {
      const outcome = s.outcomeVariant ?? 'auto';
      const allowGroundImpact = outcome === 'direct_hit' || outcome === 'auto';
      const cutPreImpact = outcome === 'abort_pre_impact' || outcome === 'pass_by' || outcome === 'lock';
      const combatants = resolveAttackerDefender(b, r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
      const atk = combatants.attackerTheme;
      const def = combatants.defenderTheme;
      const defLandmark = getCoalitionLandmarkLabel(combatants.defenderCodes);

      const impact = allowGroundImpact ? clamp01((u - 0.74) * 3.85) : 0;
      const blastAge = allowGroundImpact ? (u - 0.74) * s.duration : -1;
      const impactShakeX = allowGroundImpact ? dampedImpactOffset(blastAge, 11, 'x') : 0;
      const impactShakeY = allowGroundImpact ? dampedImpactOffset(blastAge, 8, 'y') : 0;

      // High-stratosphere Earth limb curvature & target ridge below
      c.beginPath();
      c.arc(CX, 2240, 1180, Math.PI * 1.15, Math.PI * 1.85);
      c.strokeStyle = s.stylePreset === 'BLOOD_DRAGON_NEON' ? 'rgba(0,245,255,0.65)' : 'rgba(110,195,255,0.55)';
      c.lineWidth = 10;
      c.stroke();
      clouds(s, 1100, 5, 0.16);
      mountains(s, 1265, shadeHex(def.shadow, -0.35), 180, 3.6);
      ground(s, 1255, -0.15);

      // Defender fortified command/radar compound (NEVER hardcoded to Slot B!)
      const tx = 815;
      const ty = 1235;
      angledShadow25D(c, tx, ty + 28, 125, 16, 28, 0.5);
      rrect(c, tx - 86, ty - 34, 172, 58, 6, '#2e3542', 3.5);
      rrect(c, tx - 44, ty - 62, 88, 30, 5, def.armor, 3);
      if (defLandmark) {
        c.fillStyle = 'rgba(245, 197, 66, 0.85)';
        c.font = 'bold 18px monospace';
        c.textAlign = 'right';
        c.fillText(defLandmark, tx + 86, ty + 56);
      }

      // Attacker launch carrier banking away at upper left
      c.save();
      c.translate(235 - u * 45, 425 - u * 25);
      c.rotate(-0.14);
      jet(s, atk, 0, 0, 0.78, false, 0.7);
      c.restore();

      const isInterceptedHypersonic = outcome === 'intercepted';
      const kMax = cutPreImpact ? 0.66 : isInterceptedHypersonic ? 0.58 : 1.0;
      const k = Math.min(kMax, ease(clamp01(u / 0.76)));
      const gx = lerp(355, tx - 14, k);
      const gy = lerp(485, ty - 28, k);
      const ang = Math.atan2(ty - 28 - 485, tx - 14 - 355);
      const interceptProg = isInterceptedHypersonic ? clamp01((u - 0.48) / 0.52) : 0;

      c.save();
      c.translate(impactShakeX, impactShakeY);
      if (impact < 0.08 && interceptProg <= 0.02) {
        // Ionized orange-white hypersonic plasma trail & shock rings
        for (let i = 0; i < 16; i++) {
          const q = i / 16;
          const px = gx - Math.cos(ang) * q * 340;
          const py = gy - Math.sin(ang) * q * 340;
          glowAt(
            c,
            px,
            py,
            82 * (1 - q) + 12,
            s.stylePreset === 'BLOOD_DRAGON_NEON' ? '#00f5ff' : q < 0.25 ? '#fff1b8' : '#ff6a22',
            0.58 * (1 - q),
          );
        }

        // Mach bow-shock cone & sleek faceted hypersonic glide vehicle
        c.save();
        c.translate(gx, gy);
        c.rotate(ang);
        const coneG = c.createLinearGradient(76, 0, -140, 0);
        coneG.addColorStop(0, 'rgba(255,248,210,0.88)');
        coneG.addColorStop(0.4, s.stylePreset === 'BLOOD_DRAGON_NEON' ? 'rgba(0,245,255,0.48)' : 'rgba(255,120,40,0.42)');
        coneG.addColorStop(1, 'rgba(255,80,20,0)');
        c.strokeStyle = coneG;
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(-135, -88);
        c.quadraticCurveTo(65, -16, 86, 0);
        c.quadraticCurveTo(65, 16, -135, 88);
        c.stroke();

        const hyperWarhead =
          s.stylePreset !== 'BLOOD_DRAGON_NEON' && s.stylePreset !== 'FLIR_RECON'
            ? getHypersonicWarheadImage()
            : null;
        if (hyperWarhead) {
          const whW = 224;
          const whH = whW * (256 / 900);
          c.drawImage(hyperWarhead, -whW * 0.5, -whH * 0.5, whW, whH);
          glowAt(c, whW * 0.45, 0, 34, '#fff5cc', 0.92);
        } else {
          c.scale(1.65, 1.65);
          poly(c, [[66, 0], [-18, -17], [-54, -36], [-44, 0], [-54, 36], [-18, 17]], r.armor, 3.2);
          poly(c, [[66, 0], [-18, -17], [-44, 0]], r.armorHighlight, 2);
          c.fillStyle = r.primary;
          c.fillRect(-32, -3.5, 54, 7);
          glowAt(c, 58, 0, 32, '#fff5cc', 0.92);
        }
        c.restore();

        sparks(c, gx - Math.cos(ang) * 45, gy - Math.sin(ang) * 45, t, 12, '#ffd070', 75);
      }

      if (interceptProg > 0) {
        drawInterceptShatter25D(c, gx, gy, interceptProg, ang, atk.primary, atk.armor, 1.35, 3, t);
      }

      if (impact > 0) {
        // Kinetic impact fireball, Mach shockwave rings & debris burst on target compound
        explosionLightSpill25D(
          c,
          tx,
          ty - 20,
          310 * (0.55 + impact * 0.65),
          ty + 34,
          s.stylePreset === 'BLOOD_DRAGON_NEON' ? '#ff2a85' : '#ff7b24',
          1.0 - impact * 0.25,
        );
        drawInterceptShatter25D(c, tx, ty - 20, impact, ang, atk.primary, def.armor, 1.3, 4, t);
      }
      c.restore();
      break;
    }
    case 'DRONE_HIVE_RELEASE': {
      clouds(s, 440, 4, 0.14);
      clouds(s, 1140, 4, 0.18);
      const bob = Math.sin(t * 2.3) * 6;
      const spread = ease(clamp01(u * 1.25));

      // Heavy tactical cargo mothership with open illuminated rear ramp
      c.save();
      c.translate(295, 565 + bob);
      c.scale(2.15, 2.15);
      // Warm amber cargo bay glow spilling out the lowered ramp
      glowAt(c, 112, 18, 66, '#ff9c3b', 0.45);
      // Swept high wing & spinning turboprop discs
      poly(c, [[24, -14], [-64, 54], [-78, 14]], b.armor, 2.5);
      for (const px of [-16, -48]) {
        rrect(c, px - 12, 8, 22, 10, 3, '#252d3a', 2);
        c.fillStyle = 'rgba(225,240,255,0.52)';
        c.beginPath();
        c.ellipse(px + 12, 13, 3, 18, 0, 0, Math.PI * 2);
        c.fill();
      }
      // Tail fin with flag livery
      const tailFin = new Path2D();
      tailFin.moveTo(-124, -2);
      tailFin.lineTo(-108, -68);
      tailFin.lineTo(-88, -68);
      tailFin.lineTo(-92, -2);
      tailFin.closePath();
      fillPathWithFlag(c, b, tailFin, -124, -68, 36, 66, 'blue');
      c.strokeStyle = INK;
      c.lineWidth = 2.4;
      c.stroke(tailFin);
      // Main cargo hull + open ramp + top rim highlight
      poly(c, [[-132, 0], [-110, -24], [84, -24], [148, 2], [96, 20], [-122, 20]], b.armorHighlight, 2.6);
      poly(c, [[94, 18], [134, 34], [128, 39], [86, 20]], '#1f2633', 2);
      c.fillStyle = '#ff9c3b';
      c.fillRect(86, 4, 24, 12);
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-106, -22.5);
      c.lineTo(82, -22.5);
      c.stroke();
      c.restore();

      // Synchronized quad-rotor swarm with datalink mesh & glowing optical eyes
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 24; i++) {
        const row = i % 6;
        const col = Math.floor(i / 6);
        const hx = 520 + spread * (col * 112 + 30) + Math.sin(t * 3.6 + i) * 8;
        const hy = 615 + spread * (row * 108 - 70) + Math.cos(t * 2.8 + i) * 7;
        pts.push([hx, hy]);
      }
      // Faint cyan datalink mesh lines between adjacent drones
      c.strokeStyle = withAlpha(b.tracer, 0.24 * spread);
      c.lineWidth = 1.5;
      for (let i = 0; i < pts.length - 1; i++) {
        if ((i + 1) % 6 !== 0) {
          c.beginPath();
          c.moveTo(pts[i][0], pts[i][1]);
          c.lineTo(pts[i + 1][0], pts[i + 1][1]);
          c.stroke();
        }
      }
      pts.forEach(([hx, hy], i) => {
        c.save();
        c.translate(hx, hy);
        c.strokeStyle = INK;
        c.lineWidth = 6.5;
        c.beginPath();
        c.moveTo(-17, -14);
        c.lineTo(17, 14);
        c.moveTo(17, -14);
        c.lineTo(-17, 14);
        c.stroke();
        c.strokeStyle = b.armorHighlight;
        c.lineWidth = 2.6;
        c.stroke();
        // Spinning micro-rotor discs
        c.fillStyle = 'rgba(220,240,255,0.45)';
        for (const [rx, ry] of [[-17, -14], [17, -14], [-17, 14], [17, 14]]) {
          c.beginPath();
          c.ellipse(rx, ry, 9, 3, 0, 0, Math.PI * 2);
          c.fill();
        }
        c.beginPath();
        c.arc(0, 0, 8, 0, Math.PI * 2);
        fs(c, b.armor, 2.2);
        c.fillStyle = i % 3 === 0 ? '#ff4242' : b.visor;
        c.beginPath();
        c.arc(3, 0, 3, 0, Math.PI * 2);
        c.fill();
        c.restore();
      });
      break;
    }
    case 'SEAD_RADAR_LOCK': {
      const m = clamp01((u - 0.16) * 1.32);
      const impact = clamp01((u - 0.82) * 5.5);
      const blastAge = (u - 0.82) * s.duration;
      const shakeX = dampedImpactOffset(blastAge, 9, 'x');
      const shakeY = dampedImpactOffset(blastAge, 6, 'y');

      c.save();
      c.translate(shakeX, shakeY);
      clouds(s, 360, 4, 0.14);
      parallaxMidground25D(s, 1290, { samSilhouettes: true, smokePlumes: 3, shiftDir: -1 });
      mountains(s, 1340, shadeHex(r.shadow, -0.42), 290, 1.3);
      ground(s, 1290, -0.15);

      // Enemy SAM radar bunker revetment with angled 2.5D shadow & spinning dish
      const dx = 785;
      const dy = 1205;
      angledShadow25D(c, dx, dy + 56, 112, 18, 32, 0.52);
      poly(c, [[dx - 92, dy + 54], [dx - 68, dy - 6], [dx + 68, dy - 6], [dx + 92, dy + 54]], '#2d3440', 4);
      rrect(c, dx - 48, dy - 2, 96, 48, 6, '#3b4352', 3.2);
      c.save();
      c.translate(dx, dy - 10);
      c.rotate(-0.68 + Math.sin(t * 2.4) * 0.42);
      c.beginPath();
      c.ellipse(0, -54, 24, 92, 0, 0, Math.PI * 2);
      fs(c, r.armorHighlight, 3.5);
      c.strokeStyle = 'rgba(255,255,255,0.55)';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(-4, -54, 15, 76, 0, Math.PI * 0.7, Math.PI * 1.3);
      c.stroke();
      c.restore();

      for (let i = 0; i < 4; i++) {
        const k = (t * 0.78 + i / 4) % 1;
        ring(c, dx, dy - 62, 42 + k * 340, r.tracer, 0.75 * (1 - k), 3.2);
      }

      // HARM missile launch from Wild Weasel jet against radiating SAM site (no stray ground bullets)

      // Wild Weasel Blue jet launching anti-radiation HARM missile
      const jx = 290 + u * 115;
      const jy = 500 + Math.sin(t * 1.8) * 10;
      angledShadow25D(c, jx, 1295, 74, 10, 26, 0.22);
      jet(s, b, jx, jy, 1.26, false, 1.2);

      if (m > 0 && u < 0.84) {
        const mx = jx + 86 + m * (dx - jx - 100);
        const my = jy + 26 + m * (dy - 64 - jy);
        c.strokeStyle = 'rgba(240,245,255,0.6)';
        c.lineWidth = 6.5;
        c.beginPath();
        c.moveTo(jx + 82, jy + 26);
        c.lineTo(mx, my);
        c.stroke();
        drawFighterMissile(s, b, mx, my, Math.atan2(dy - 64 - jy, dx - jx - 100), 0.96, '#f5c542', true);
        if (m < 0.22) muzzleFlash(c, jx + 86, jy + 26, 0.55, 0.95, t, '#ffd066');
      }
      if (impact > 0) {
        explosionLightSpill25D(c, dx, dy - 26, 260 * (0.6 + impact * 0.5), dy + 58, '#ff7b24', 0.96 * (1 - impact * 0.3));
        drawInterceptShatter25D(c, dx, dy - 26, impact, Math.atan2(dy - 64 - jy, dx - jx - 100), r.primary, r.armor, 1.25, 5, t);
      }
      // Radiation lock-on vector & snapping red brackets
      c.strokeStyle = withAlpha('#ff4242', 0.45);
      c.setLineDash([12, 10]);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(jx + 60, jy + 14);
      c.lineTo(dx, dy - 62);
      c.stroke();
      c.setLineDash([]);
      brackets(c, dx, dy - 62, 74 + (1 - m) * 46, '#ff4545', 4.5);
      c.restore();
      break;
    }
    case 'MISSILE_TRACER_CAM': {
      drawLayeredHorizon(c, 1180, SCENE_W, SCENE_H, t, {
        skyTop: '#060B14',
        skyMid: '#0F1A2B',
        horizonGlow: '#26384E',
        groundTop: '#161F2C',
        groundBottom: '#080C14',
        ridgeFar: '#141E2D',
        ridgeMid: '#0E1622',
        accentColor: '#E23E3E',
        accentAlpha: 0.12,
        ridgeAmplitude: 165,
        showSky: s.stylePreset !== 'BLOOD_DRAGON_NEON' && s.stylePreset !== 'FLIR_RECON',
      });
      clouds(s, 420, 6, 0.22);
      // Perspective ground terrain speed ribs & distant target complex
      const tx = 580 + Math.sin(t * 0.9) * 24;
      const ty = 1235;
      c.strokeStyle = 'rgba(44, 232, 245, 0.14)';
      c.lineWidth = 2.5;
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        c.moveTo(tx + i * 32, 1180);
        c.lineTo(CX + i * 260, SCENE_H);
        c.stroke();
      }
      drawGroundedShadow(c, tx, ty + 2, 178, 0.62);
      rrect(c, tx - 70, ty - 46, 140, 48, 4, '#182231', 3.5);
      drawRimStroke(c, [[tx - 68, ty - 46], [tx + 68, ty - 46]], CINEMATIC_PALETTE.rimCrimson, 1.8);
      glowAt(c, tx, ty - 24, 90, '#E23E3E', 0.45 + 0.2 * Math.sin(t * 10));
      brackets(c, tx, ty - 24, 58 + (1 - u) * 70, '#E23E3E', 4);
      // Diving cruise/ballistic missile tracer POV
      const mx = lerp(280, tx - 26, clamp01(u * 0.86));
      const my = lerp(520, ty - 86, clamp01(u * 0.86));
      const ang = Math.atan2(ty - 24 - my, tx - mx);
      c.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(mx - Math.cos(ang) * 420, my - Math.sin(ang) * 420);
      c.lineTo(mx, my);
      c.stroke();
      glowAt(c, mx - Math.cos(ang) * 28, my - Math.sin(ang) * 28, 86, '#F5C542', 0.85);
      drawFighterMissile(s, b, mx, my, ang, 1.55, '#F5C542', true);
      if (u > 0.78) {
        const imp = clamp01((u - 0.78) * 4.5);
        explosionLightSpill25D(c, tx, ty - 24, 280 * (0.6 + imp * 0.5), ty + 48, '#E23E3E', 0.92 * (1 - imp * 0.3));
        drawImpactBloom(c, tx, ty - 24, 240, '#E23E3E', imp);
        drawInterceptShatter25D(c, tx, ty - 24, imp, ang, r.primary, r.armor, 1.35, 6, t);
      }
      break;
    }
    case 'JET_DOGFIGHT_3D': {
      backdrop(s, 0.64);
      clouds(s, 360, 7, 0.28);
      clouds(s, 1180, 5, 0.22);
      // Leading red bandit weaving across upper-right sky
      const rx = 640 + Math.sin(t * 2.1) * 95 + u * 60;
      const ry = 640 + Math.cos(t * 1.7) * 52;
      // Pursuing blue interceptor banking from lower-left
      const bx = 340 + u * 110 + Math.sin(t * 1.9 + 0.8) * 42;
      const by = 1040 + Math.cos(t * 1.5) * 34;
      // Contrails
      c.strokeStyle = 'rgba(232, 242, 255, 0.42)';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(rx - 320, ry + 110);
      c.quadraticCurveTo(rx - 140, ry + 70, rx, ry);
      c.moveTo(bx - 360, by + 170);
      c.quadraticCurveTo(bx - 160, by + 100, bx, by);
      c.stroke();
      // Decoy flares dropped by bandit
      for (let i = 0; i < 4; i++) {
        const fp = (t * 1.6 + i * 0.24) % 1;
        const fx = rx - 40 - fp * 190;
        const fy = ry + 18 + fp * fp * 210;
        glowAt(c, fx, fy, 34 * (1 - fp * 0.5), '#fde047', 0.85 * (1 - fp));
      }
      // Tracer cannon burst from blue nose toward bandit
      c.strokeStyle = withAlpha(b.tracer, 0.9);
      c.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const tp = (t * 4.2 + i * 0.25) % 1;
        const x0 = lerp(bx + 70, rx - 30, Math.max(0, tp - 0.16));
        const y0 = lerp(by - 20, ry + 12, Math.max(0, tp - 0.16));
        const x1 = lerp(bx + 70, rx - 30, tp);
        const y1 = lerp(by - 20, ry + 12, tp);
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
      }
      jet(s, r, rx, ry, 1.05, false, -0.35);
      jet(s, b, bx, by, 1.42, false, -0.42);
      brackets(c, rx, ry, 72, '#ff4545', 3.5);
      break;
    }
    default: {
      // ASAT_ORBIT_ALIGN — 4-layer orbital depth, debris drift, RCS thrust & terminal kinetic flash
      const hitPhase = clamp01((u - 0.78) * 4.5);
      const blastAge = (u - 0.78) * s.duration;
      const shakeX = dampedImpactOffset(blastAge, 10, 'x');
      const shakeY = dampedImpactOffset(blastAge, 6, 'y');
      c.save();
      c.translate(shakeX, shakeY);

      glowAt(c, CX, 1580, 960, '#38bdf8', 0.44);
      c.beginPath();
      c.arc(CX, 2140, 1040, 0, Math.PI * 2);
      const eg = c.createRadialGradient(CX - 180, 1340, 120, CX, 2140, 1040);
      eg.addColorStop(0, '#3b82f6');
      eg.addColorStop(0.45, '#133b6e');
      eg.addColorStop(1, '#051024');
      c.fillStyle = eg;
      c.fill();
      c.strokeStyle = 'rgba(125,211,252,0.92)';
      c.lineWidth = 9;
      c.stroke();

      // Layer (a/b) 0.2x/0.6x drifting orbital cloud & city light bands
      for (let i = 0; i < 28; i++) {
        const cx = 180 + ((i * 89 + t * 8) % 720);
        const cy = 1140 + ((i * 37) % 160);
        c.fillStyle = `rgba(255,214,120,${0.25 + 0.35 * Math.sin(t * 2 + i)})`;
        c.fillRect(cx, cy, 4, 3);
      }

      c.setLineDash([16, 12]);
      c.strokeStyle = 'rgba(186,230,253,0.45)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.ellipse(CX, 930, 420, 215, -0.08, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      const targetX = CX + Math.cos(Math.PI * 1.15) * 420;
      const targetY = 930 + Math.sin(Math.PI * 1.15) * 215;
      const a1 = -Math.PI * 0.82 + ease(clamp01(u / 0.8)) * 0.94;
      const huntX = CX + Math.cos(a1) * 420;
      const huntY = 930 + Math.sin(a1) * 215;

      if (hitPhase <= 0.02) {
        glowAt(c, huntX - 42, huntY + 12, 58, '#67e8f9', 0.68);
        satellite(s, r, targetX, targetY, 1.08, 0.22);
        satellite(s, b, huntX, huntY, 1.08, -0.2);
      }
      if (hitPhase > 0) {
        const impX = lerp(huntX, targetX, 0.72);
        const impY = lerp(huntY, targetY, 0.72);
        explosionLightSpill25D(c, impX, impY, 320, 1220, '#38bdf8', 0.9 * (1 - hitPhase * 0.35));
        drawInterceptShatter25D(c, impX, impY, hitPhase, Math.atan2(targetY - huntY, targetX - huntX), b.primary, r.armor, 1.45, 7, t);
      }

      c.strokeStyle = withAlpha('#ff4d4d', 0.65);
      c.setLineDash([10, 8]);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(huntX, huntY);
      c.lineTo(targetX, targetY);
      c.stroke();
      c.setLineDash([]);
      c.restore();
      break;
    }
  }
}

// ───────────────────────── 2. NAVAL / CHOKEPOINT ─────────────────────────

function naval(s: S) {
  const { c, t, u, b, r, p } = s;
  switch (p.variant) {
    case 'SUB_PERISCOPE_RISE': {
      backdrop(s, 0.5);
      clouds(s, 420, 4, 0.16);
      const wy = 960;
      sea(s, wy, '#11638f', '#031524', 6);

      // Underwater volumetric caustic light rays below the surface
      for (let i = 0; i < 5; i++) {
        const rx = 180 + i * 195 + Math.sin(t * 0.9 + i) * 22;
        const rayG = c.createLinearGradient(rx, wy, rx + 70, wy + 460);
        rayG.addColorStop(0, 'rgba(130,220,255,0.22)');
        rayG.addColorStop(1, 'rgba(130,220,255,0)');
        c.fillStyle = rayG;
        c.beginPath();
        c.moveTo(rx - 28, wy);
        c.lineTo(rx + 28, wy);
        c.lineTo(rx + 120, wy + 460);
        c.lineTo(rx + 18, wy + 460);
        c.closePath();
        c.fill();
      }

      const rise = ease(clamp01(u * 1.45));
      const top = wy + 80 - rise * 270;

      // Submerged submarine silhouette beneath the waterline
      sub(s, b, CX, wy + 225, 1.35, false, 0.88);

      // Rising cavitation bubbles around breaching periscope
      for (let i = 0; i < 10; i++) {
        const bf = (t * 0.9 + i * 0.1) % 1;
        c.fillStyle = `rgba(210,245,255,${0.55 * (1 - bf)})`;
        c.beginPath();
        c.arc(CX + Math.sin(t * 4 + i * 2) * 26, wy + 180 - bf * 190, 3 + (i % 3) * 2.5, 0, Math.PI * 2);
        c.fill();
      }

      // Breaching steel periscope mast with lens glint
      c.strokeStyle = INK;
      c.lineWidth = 20;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(CX, wy + 135);
      c.lineTo(CX, top);
      c.lineTo(CX + 40, top);
      c.stroke();
      c.strokeStyle = b.armorHighlight;
      c.lineWidth = 10;
      c.stroke();
      // Periscope optical lens & specular glint
      glowAt(c, CX + 40, top, 24, '#7dd3fc', 0.65);
      c.fillStyle = '#bae6fd';
      c.beginPath();
      c.arc(CX + 40, top, 6, 0, Math.PI * 2);
      c.fill();

      // Foaming water breach collar at waterline
      ring(c, CX, wy + 8, 34 + Math.sin(t * 4) * 6, '#e0f4ff', 0.72, 4);
      ring(c, CX, wy + 8, 76 + Math.sin(t * 3.5) * 10, '#bae6fd', 0.36, 2.5);

      // Enemy surface warship seated cleanly at waterline
      ship(s, r, 805, wy - 2, 0.56, true);
      break;
    }
    case 'SONAR_PING_CONTACT': {
      // Deep abyssal ocean trench with drifting marine snow & surface shafts
      const g = c.createLinearGradient(0, 0, 0, SCENE_H);
      g.addColorStop(0, '#093454');
      g.addColorStop(0.45, '#041a30');
      g.addColorStop(1, '#020b16');
      c.fillStyle = g;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      for (let i = 0; i < 4; i++) {
        const rx = 180 + i * 240;
        const sg = c.createLinearGradient(rx, 0, rx + 90, 960);
        sg.addColorStop(0, 'rgba(90,195,255,0.16)');
        sg.addColorStop(1, 'rgba(90,195,255,0)');
        c.fillStyle = sg;
        c.beginPath();
        c.moveTo(rx - 40, 0);
        c.lineTo(rx + 40, 0);
        c.lineTo(rx + 180, 960);
        c.lineTo(rx + 20, 960);
        c.closePath();
        c.fill();
      }
      // Abyssal seabed ridges
      mountains(s, 1460, '#041322', 220, 4.4);
      // Drifting underwater particulates
      for (let i = 0; i < 28; i++) {
        const px = (i * 137 + t * 14) % SCENE_W;
        const py = (i * 211 + Math.sin(t + i) * 20) % 1400;
        c.fillStyle = 'rgba(150,225,255,0.22)';
        c.fillRect(px, py, 3, 3);
      }

      const sx = 255;
      const sy = 885;
      sub(s, b, sx, sy, 1.25, false);

      // Sweeping active sonar ping arcs illuminating the dark water
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.55 + i / 4) % 1;
        c.strokeStyle = withAlpha(b.tracer, 0.85 * (1 - k));
        c.lineWidth = 4.5;
        c.beginPath();
        c.arc(sx + 130, sy, 44 + k * 660, -0.68, 0.68);
        c.stroke();
      }
      const contact = clamp01((u - 0.18) * 2.8);
      if (contact > 0) glowAt(c, 800, 1005, 195, r.tracer, 0.22 * contact);
      sub(s, r, 800, 1005, 0.94, true, 0.25 + 0.75 * contact);
      break;
    }
    case 'TORPEDO_FLOOD_FIRE': {
      if (u < 0.56) {
        const cu = u / 0.56;
        const fireP = clamp01((cu - 0.58) / 0.42);
        const launchAge = (u - 0.56 * 0.58) * s.duration;
        const launchShakeX = dampedImpactOffset(launchAge, 8, 'x');
        const launchShakeY = dampedImpactOffset(launchAge, 5, 'y');

        c.save();
        c.translate(launchShakeX, launchShakeY);
        const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
        bg.addColorStop(0, '#0a1019');
        bg.addColorStop(0.5, '#151e2c');
        bg.addColorStop(1, '#080c12');
        c.fillStyle = bg;
        c.fillRect(-20, -20, SCENE_W + 40, SCENE_H + 40);

        glowAt(c, CX, 560, 420, '#ff3a2a', 0.18 + 0.12 * Math.sin(t * 8));
        rrect(c, 84, 680, 912, 340, 34, '#242f3f', 5.5);
        c.fillStyle = '#536278';
        for (let rx = 128; rx <= 952; rx += 54) {
          c.beginPath();
          c.arc(rx, 700, 5, 0, Math.PI * 2);
          c.arc(rx, 1000, 5, 0, Math.PI * 2);
          c.fill();
        }
        const plaque = new Path2D();
        plaque.roundRect(128, 608, 124, 58, 6);
        fillPathWithFlag(c, b, plaque, 128, 608, 124, 58, 'blue');
        c.strokeStyle = styleInk();
        c.lineWidth = 3;
        c.stroke(plaque);

        const fill = ease(clamp01(cu * 1.9));
        c.save();
        c.beginPath();
        c.roundRect(118, 720, 844, 260, 22);
        fs(c, '#0b1622', 4);
        c.clip();

        const waterTop = 980 - fill * 260;
        const wg = c.createLinearGradient(0, waterTop, 0, 980);
        wg.addColorStop(0, 'rgba(64,196,255,0.88)');
        wg.addColorStop(1, 'rgba(10,72,118,0.95)');
        c.fillStyle = wg;
        c.beginPath();
        c.moveTo(118, 980);
        for (let x = 118; x <= 962; x += 24) {
          c.lineTo(x, waterTop + Math.sin(x * 0.04 + t * 9) * 8);
        }
        c.lineTo(962, 980);
        c.closePath();
        c.fill();

        const tx = 195 + Math.pow(fireP, 1.3) * 820;
        if (fireP > 0.02) {
          for (let i = 0; i < 12; i++) {
            const bx = tx - 20 - i * 28;
            const by = 850 + Math.sin(t * 22 + i * 1.9) * (16 + i * 2);
            c.fillStyle = `rgba(225,248,255,${Math.max(0.08, 0.72 - i * 0.05)})`;
            c.beginPath();
            c.arc(bx, by, 10 + (i % 4) * 5, 0, Math.PI * 2);
            c.fill();
          }
        }
        c.save();
        c.translate(tx, 850);
        rrect(c, -22, -22, 24, 44, 5, '#c89b32', 2.5);
        rrect(c, 0, -28, 240, 56, 24, b.armorHighlight, 3.8);
        c.fillStyle = b.primary;
        c.fillRect(92, -28, 22, 56);
        c.fillStyle = '#f5c542';
        c.fillRect(184, -28, 14, 56);
        poly(c, [[236, -18], [274, 0], [236, 18]], '#eef3fa', 3);
        c.restore();
        c.restore();

        rrect(c, 102, 792, 84, 116, 8, '#384354', 3.5);
        const hatchShift = ease(clamp01((cu - 0.36) / 0.18)) * 120;
        rrect(c, 916, 754 - hatchShift, 62, 192, 8, shadeHex(b.armor, -0.18), 4);
        c.restore();
      } else {
        // Cut 2: Underwater torpedo chase view slamming into Red surface warship hull keel
        const cu = (u - 0.56) / 0.44;
        const hitP = clamp01((cu - 0.62) / 0.38);
        const blastAge = (u - (0.56 + 0.44 * 0.62)) * s.duration;
        const shakeX = dampedImpactOffset(blastAge, 10, 'x');
        const shakeY = dampedImpactOffset(blastAge, 6.5, 'y');

        c.save();
        c.translate(shakeX, shakeY);
        backdrop(s, 0.36);
        clouds(s, 290, 3, 0.14);
        sea(s, 690, '#135c84', '#021220', 7);

        // Red warship on surface above underwater chase camera
        const sx = 760;
        const sy = 682 - hitP * 14;
        ship(s, r, sx, sy, 0.96, true);
        // Submerged keel silhouette beneath waterline
        poly(c, [[sx - 165, 704], [sx + 150, 704], [sx + 115, 756], [sx - 135, 756]], '#2d1a20', 3);

        // Chasing heavyweight torpedo rising along bubbling wake toward hull keel
        const chaseK = ease(clamp01(cu / 0.65));
        const torpX = lerp(180, sx - 25, chaseK);
        const torpY = lerp(1080, 752, chaseK);
        const ang = Math.atan2(752 - 1080, sx - 25 - 180);

        if (hitP < 0.18) {
          for (let i = 0; i < 14; i++) {
            const q = i / 14;
            const bx = torpX - Math.cos(ang) * q * 320 + Math.sin(t * 16 + i) * 6;
            const by = torpY - Math.sin(ang) * q * 320 + Math.cos(t * 14 + i) * 6;
            c.fillStyle = `rgba(210,245,255,${0.62 * (1 - q)})`;
            c.beginPath();
            c.arc(bx, by, 5 + q * 11, 0, Math.PI * 2);
            c.fill();
          }
          c.save();
          c.translate(torpX, torpY);
          c.rotate(ang);
          rrect(c, -64, -12, 128, 24, 10, b.armorHighlight, 3);
          poly(c, [[62, -10], [86, 0], [62, 10]], '#f5c542', 2.5);
          c.restore();
        }

        if (hitP > 0) {
          // Massive underwater hull-breach shockwave + surface water geyser plume
          explosionLightSpill25D(c, sx - 18, 742, 260, 760, '#67e8f9', 0.85 * (1 - hitP * 0.35));
          glowAt(c, sx - 18, 725, 195, '#ff8a2a', 0.88 * (1 - hitP * 0.3));
          ring(c, sx - 18, 742, 32 + hitP * 290, '#bae6fd', 0.9 * (1 - hitP), 5.5);
          for (let g = 0; g < 10; g++) {
            const gf = clamp01(hitP * 1.4 - g * 0.04);
            const gx = sx - 45 + g * 10 + Math.sin(g * 2.1) * 28 * gf;
            const gy = 695 - Math.sin(gf * Math.PI) * (220 + (g % 3) * 65);
            c.fillStyle = `rgba(235,248,255,${0.78 * (1 - gf)})`;
            c.beginPath();
            c.arc(gx, gy, 14 + (g % 4) * 7, 0, Math.PI * 2);
            c.fill();
          }
          sparks(c, sx - 18, 720, t, 22, '#ffd066', 165);
        }
        c.restore();
      }
      break;
    }
    case 'COASTAL_BATTERY_HATCH': {
      backdrop(s, 0.55);
      clouds(s, 390, 4, 0.16);
      mountains(s, 920, '#363d49', 165, 2.2);
      sea(s, 920, '#1e6e96', '#052236', 6);
      ship(s, r, 875, 1045, 0.54, true);

      const open = ease(clamp01(u * 1.6));

      c.save();
      // Reinforced concrete coastal cliff casemate
      poly(c, [[165, 1265], [225, 810], [775, 810], [835, 1265]], '#3e4450', 4.5);
      // Armored bay recess
      rrect(c, 255, 845, 490, 215, 6, '#131820', 4.5);
      glowAt(c, 500, 955, 220 * open + 20, '#ff8e3b', 0.32 * open);

      // Elevating twin anti-ship missile canister battery
      c.save();
      c.translate(485, 975);
      c.rotate(-0.32 * open);
      // Hydraulic elevation ram
      c.strokeStyle = '#9aa8bd';
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(40, 46);
      c.lineTo(130, 12);
      c.stroke();
      rrect(c, -26, -34, 140, 68, 10, b.armor, 3.8);
      rrect(c, 94, -26, 345 * Math.max(0.25, open), 22, 5, b.armorHighlight, 3);
      rrect(c, 94, 4, 345 * Math.max(0.25, open), 22, 5, shadeHex(b.armorHighlight, -0.14), 3);
      c.restore();

      // Heavy sliding concrete blast hatch with hazard stripes
      const hy = 805 - open * 105;
      rrect(c, 240, hy, 520, 62, 8, '#5a6372', 4.5);
      c.fillStyle = '#f5c542';
      for (let hx = 264; hx < 720; hx += 64) c.fillRect(hx, hy + 46, 32, 10);

      // Hydraulic steam venting from hatch seams
      if (open > 0.08 && open < 0.96) {
        for (let i = 0; i < 6; i++) {
          const sf = (t * 1.4 + i / 6) % 1;
          c.fillStyle = `rgba(235,245,255,${0.48 * (1 - sf)})`;
          c.beginPath();
          c.arc(255 + (i % 2) * 490, hy + 56 - sf * 55, 14 + sf * 24, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
      break;
    }
    case 'CIWS_SPIN_UP': {
      backdrop(s, 0.58);
      clouds(s, 420, 4, 0.18);
      drawEnvLayer(s, 'naval', 1228, { targetHeight: 184, alpha: 0.68, seed: 3.1, parallaxSpeed: 0.06 });
      sea(s, 1220, '#27678a', '#081f32', 6);

      const firing = u > 0.38;

      c.save();
      // Destroyer deck & rear superstructure silhouette
      poly(c, [[40, 1185], [1040, 1185], [1040, 1275], [40, 1275]], b.armor, 4.5);
      c.strokeStyle = 'rgba(255,255,255,0.42)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(45, 1190);
      c.lineTo(1035, 1190);
      c.stroke();

      const ex = CX - 40;
      contactShadow(c, ex, 1200, 128, 16, 0.48);

      // Phalanx / Goalkeeper CIWS armored pedestal & white radar dome
      rrect(c, ex - 92, 975, 184, 215, 14, b.armorHighlight, 4.5);
      c.fillStyle = b.primary;
      c.fillRect(ex - 88, 1085, 176, 14);
      // White R2-D2 search/track radome with rim shading
      c.beginPath();
      c.arc(ex, 975, 102, Math.PI, 0);
      fs(c, '#e8edf5', 4.5);
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(ex, 975, 94, Math.PI * 1.15, Math.PI * 1.6);
      c.stroke();

      // Spinning 6-barrel 20mm rotary Gatling gun
      const spin = t * (5 + u * 36);
      c.save();
      c.translate(ex + 32, 945);
      c.rotate(-0.46);
      rrect(c, -28, -28, 70, 56, 8, '#283140', 3.5);
      for (let i = 0; i < 6; i++) {
        const a = spin + (i * Math.PI) / 3;
        c.fillStyle = i % 2 === 0 ? '#1b2029' : '#3d4759';
        c.fillRect(36, Math.sin(a) * 19 - 4, 155, 8);
      }
      // Barrel clamp rings
      rrect(c, 112, -24, 14, 48, 3, '#4c576b', 2.5);
      rrect(c, 168, -24, 14, 48, 3, '#4c576b', 2.5);
      if (firing) {
        muzzleFlash(c, 192, 0, 0, 1.35, t, '#ffbe44');
        sparks(c, 198, 0, t, 12, '#ffe08a', 85);
      }
      c.restore();

      drawMastFlag(c, b, 155, 1185, 1.3, t, false, 'blue');

      // Incoming sea-skimming red missile & blazing CIWS tracer stream
      const mk = clamp01(u * 1.18);
      const mx = 960 - mk * 240;
      const my = 415 + mk * 315;
      missile(c, mx, my, 2.55, 0.98, r.primary, t, true);

      if (firing) {
        glowAt(c, ex + 195, 862, 160, '#ffb840', 0.45);
        c.strokeStyle = withAlpha('#ffe699', 0.95);
        c.lineWidth = 4.5;
        c.setLineDash([28, 16]);
        c.lineDashOffset = -t * 420;
        c.beginPath();
        c.moveTo(ex + 195, 862);
        c.lineTo(mx, my);
        c.stroke();
        c.setLineDash([]);
        if (u > 0.78) {
          glowAt(c, mx, my, 150, '#ff8828', 0.8);
          sparks(c, mx, my, t, 14, '#fff2b0', 110);
        }
      }
      c.restore();
      break;
    }
    case 'MINEFIELD_DRIFT': {
      backdrop(s, 0.44);
      clouds(s, 320, 4, 0.18);
      sea(s, 790, '#19698e', '#031526', 8);

      // Blue frigate cautiously steaming along the sunlit surface above
      ship(s, b, 260 + u * 340, 796, 0.62, false);

      // Tethered naval contact mines swaying in dark underwater currents
      for (let i = 0; i < 7; i++) {
        const mx = 140 + i * 134 + Math.sin(t * 0.9 + i * 1.3) * 20;
        const my = 910 + ((i * 97) % 320) + Math.sin(t * 1.7 + i) * 12;
        // Heavy anchor chain down to seabed
        c.strokeStyle = 'rgba(20,30,42,0.85)';
        c.lineWidth = 4.5;
        c.setLineDash([8, 6]);
        c.beginPath();
        c.moveTo(mx, my + 32);
        c.quadraticCurveTo(mx + 14, my + 160, mx + 6, 1540);
        c.stroke();
        c.setLineDash([]);

        // Contact horns
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + Math.sin(t * 0.8 + i) * 0.08;
          c.strokeStyle = INK;
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(mx + Math.cos(a) * 32, my + Math.sin(a) * 32);
          c.lineTo(mx + Math.cos(a) * 50, my + Math.sin(a) * 50);
          c.stroke();
        }
        // Rusted steel mine sphere with rim highlight
        c.beginPath();
        c.arc(mx, my, 35, 0, Math.PI * 2);
        fs(c, shadeHex(r.armor, -0.22), 3.8);
        c.strokeStyle = 'rgba(140,220,255,0.45)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(mx, my, 29, Math.PI * 1.15, Math.PI * 1.75);
        c.stroke();
        // Pulsing armed crimson beacon
        const blink = 0.35 + 0.65 * Math.abs(Math.sin(t * 3.5 + i));
        glowAt(c, mx, my - 36, 26, '#ff3030', blink * 0.7);
        c.fillStyle = withAlpha('#ff4848', blink);
        c.beginPath();
        c.arc(mx, my - 36, 5.5, 0, Math.PI * 2);
        c.fill();
      }
      break;
    }
    case 'TANKER_BLOCKADE_HALT': {
      backdrop(s, 0.55);
      clouds(s, 380, 4, 0.16);
      sea(s, 1060, '#287ba3', '#072235', 7);

      // Patrol helicopter hovering above blockade line
      heli(s, b, 340 + Math.sin(t * 1.2) * 18, 670, 0.85, false);

      // Massive double-hull supertanker slowing to a halt
      const halt = ease(clamp01(u * 1.8));
      const tx = 815 - (1 - halt) * 45;
      c.save();
      c.translate(tx, 1052 + Math.sin(t * 1.8) * 3);
      c.scale(-1, 1);
      contactShadow(c, 0, 38, 285, 14, 0.42);
      poly(c, [[-260, -32], [248, -32], [298, -4], [238, 36], [-248, 36]], shadeHex(r.armor, -0.18), 4.5);
      poly(c, [[-248, 20], [250, 20], [238, 36], [-248, 36]], '#592020', 2.5);
      c.fillStyle = r.primary;
      c.fillRect(-248, -8, 496, 10);
      // Deck pipelines & manifold cranes
      c.strokeStyle = '#9aa8bd';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-180, -38);
      c.lineTo(180, -38);
      c.stroke();
      for (let i = -190; i < 170; i += 68) rrect(c, i, -54, 52, 24, 6, '#aeb7c4', 2.8);
      // White tiered bridge accommodation tower
      rrect(c, -238, -108, 78, 76, 6, '#dfe6f0', 3.5);
      c.fillStyle = '#182436';
      c.fillRect(-228, -96, 58, 12);
      c.restore();
      drawMastFlag(c, r, tx + 185, 955, 0.95, t, true, 'red');

      // Intercepting Blue destroyer with spotlight beam
      const bx = 265 + (1 - halt) * 105;
      ship(s, b, bx, 1120, 0.8, false);
      const spotG = c.createLinearGradient(bx + 40, 1060, tx - 140, 1040);
      spotG.addColorStop(0, 'rgba(255,245,200,0.48)');
      spotG.addColorStop(1, 'rgba(255,245,200,0)');
      c.fillStyle = spotG;
      c.beginPath();
      c.moveTo(bx + 36, 1056);
      c.lineTo(tx - 150, 975);
      c.lineTo(tx - 150, 1100);
      c.closePath();
      c.fill();

      // Pulsing amber maritime exclusion line
      c.strokeStyle = withAlpha('#ffd24a', 0.5 + 0.45 * halt);
      c.lineWidth = 5.5;
      c.setLineDash([24, 14]);
      c.lineDashOffset = -t * 65;
      c.beginPath();
      c.moveTo(CX, 740);
      c.lineTo(CX, 1270);
      c.stroke();
      c.setLineDash([]);
      break;
    }
    default: {
      // AMPHIBIOUS_APPROACH — stormed beachhead, bunker tracer bursts, churning geyser splashes & lowering ramp
      backdrop(s, 0.5);
      clouds(s, 360, 4, 0.18);
      sea(s, 980, '#2a85ad', '#08314a', 8);

      // Sloping beachhead with wet shoreline & anti-tank Czech hedgehogs + Red coastal bunker
      poly(c, [[520, 995], [SCENE_W, 950], [SCENE_W, 1320], [450, 1320]], '#c9b082', 3.5);
      poly(c, [[520, 995], [575, 990], [515, 1320], [450, 1320]], '#9e8860', 2);
      // Red coastal concrete pillbox firing tracers toward landing craft
      rrect(c, 855, 915, 165, 68, 8, '#3d4452', 3.8);
      c.fillStyle = INK;
      c.fillRect(865, 938, 62, 12);
      if (Math.sin(t * 28) > -0.1) {
        muzzleFlash(c, 862, 944, Math.PI - 0.08, 0.85, t, r.tracer);
      }

      for (const [hx, hy] of [[680, 1080], [790, 1125], [875, 1060]]) {
        contactShadow(c, hx, hy + 18, 28, 7, 0.4);
        c.strokeStyle = styleInk();
        c.lineWidth = 9;
        c.beginPath();
        c.moveTo(hx - 22, hy + 18);
        c.lineTo(hx + 22, hy - 18);
        c.moveTo(hx + 22, hy + 18);
        c.lineTo(hx - 22, hy - 18);
        c.moveTo(hx, hy - 22);
        c.lineTo(hx, hy + 20);
        c.stroke();
        c.strokeStyle = '#5c6674';
        c.lineWidth = 4;
        c.stroke();
      }

      const lx = 135 + ease(u) * 345;
      const ly = 1105 + Math.sin(t * 3.8) * 4;
      const rampDrop = ease(clamp01((u - 0.65) / 0.35));

      // Heavy churning white stern wake foam
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.9 + i / 6) % 1;
        c.fillStyle = `rgba(240,250,255,${0.65 * (1 - k)})`;
        c.beginPath();
        c.arc(lx - 178 - k * 110, ly + 28 + Math.sin(i * 2) * 14, 15 + k * 24, 0, Math.PI * 2);
        c.fill();
      }

      c.save();
      c.translate(lx, ly);
      contactShadow(c, 10, 48, 195, 14, 0.42);
      poly(c, [[-178, -28], [142, -28], [192, -2], [156, 44], [-178, 44]], b.armor, 4.2);
      c.fillStyle = b.primary;
      c.fillRect(-168, -4, 304, 8);
      c.save();
      c.translate(152, 22);
      c.rotate(rampDrop * 0.95);
      poly(c, [[0, 0], [-10, -52], [14, -48], [22, 0]], '#343c48', 3.5);
      c.restore();
      c.restore();

      for (let i = 0; i < 5; i++) {
        soldier(s, b, lx - 122 + i * 46, ly - 24, 0.5, i * 1.4, i === 2 ? 'flag' : 'rifle', false, {
          stance: i === 2 ? 'low_ready' : 'fire',
        });
      }
      if (u > 0.3 && Math.sin(t * 24) > 0.2) {
        muzzleFlash(c, lx + 88, ly - 58, -0.05, 0.62, t, b.tracer);
      }

      // Incoming artillery splash geysers & tracer bursts around landing craft
      if (u > 0.14) {
        for (const [sx, phase] of [[310, 0.1], [460, 0.55], [610, 0.3]] as const) {
          const gf = (t * 1.1 + phase) % 1;
          if (gf < 0.72) {
            const k = gf / 0.72;
            const sy = 1045;
            for (let pIdx = 0; pIdx < 6; pIdx++) {
              const py = sy - Math.sin(k * Math.PI) * (95 + pIdx * 24);
              const px = sx + (pIdx - 2.5) * 14 * k;
              c.fillStyle = `rgba(232,248,255,${0.72 * (1 - k)})`;
              c.beginPath();
              c.arc(px, py, 12 + k * 14, 0, Math.PI * 2);
              c.fill();
            }
            ring(c, sx, sy + 10, 18 + k * 65, '#bae6fd', 0.65 * (1 - k), 3);
          }
        }
        if (u > 0.3) {
          // Weapon-originated tracer bolts only when landing-craft squad & bunker exchange fire
          for (let ti = 0; ti < 3; ti++) {
            const tp = (t * 3.1 + ti * 0.33) % 1;
            const bx0 = 862;
            const by0 = 944;
            const bx1 = lx + 95;
            const by1 = ly - 48 + (ti - 1) * 12;
            c.strokeStyle = withAlpha(r.tracer, 0.85 * (1 - tp * 0.3));
            c.lineWidth = 3.4;
            c.beginPath();
            c.moveTo(lerp(bx0, bx1, Math.max(0, tp - 0.12)), lerp(by0, by1, Math.max(0, tp - 0.12)));
            c.lineTo(lerp(bx0, bx1, tp), lerp(by0, by1, tp));
            c.stroke();

            const qp = (t * 3.4 + ti * 0.31 + 0.18) % 1;
            const sx0 = lx + 88;
            const sy0 = ly - 58;
            c.strokeStyle = withAlpha(b.tracer, 0.85 * (1 - qp * 0.3));
            c.beginPath();
            c.moveTo(lerp(sx0, 865, Math.max(0, qp - 0.12)), lerp(sy0, 946, Math.max(0, qp - 0.12)));
            c.lineTo(lerp(sx0, 865, qp), lerp(sy0, 946, qp));
            c.stroke();
          }
        }
      }
      break;
    }
  }
}

function sub(s: S, rawTh: FactionTheme, x: number, y: number, k: number, flip: boolean, alpha = 1) {
  const { c, t, stylePreset } = s;
  const th = styleTheme(s, rawTh);
  const hw = resolveCountryHardware(rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const isBorei = hw.sub === 'borei_humpback';
  const bob = Math.sin(t * 1.8 + x * 0.01) * 4;
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y + bob);
  c.scale(flip ? -k : k, k);

  for (let i = 0; i < 7; i++) {
    const bf = (t * 0.8 + i / 7) % 1;
    c.fillStyle = isNeon
      ? withAlpha(th.visor, 0.55 * (1 - bf))
      : isFlir
        ? `rgba(255,176,32,${0.48 * (1 - bf)})`
        : `rgba(180,235,255,${0.48 * (1 - bf)})`;
    c.beginPath();
    c.arc(-225 - bf * 95, Math.sin(t * 5 + i) * 10 - bf * 14, 3 + bf * 5, 0, Math.PI * 2);
    c.fill();
  }
  if (isFlir) glowAt(c, -210, 0, 62, '#ffb020', 0.55);

  poly(c, [[-190, 0], [-234, -36], [-216, -36], [-170, -6]], th.armor, 3.2);
  poly(c, [[-190, 0], [-234, 36], [-216, 36], [-170, 6]], th.armor, 3.2);

  // Borei-class SSBN raised SLBM missile turtleback deck aft of sail
  if (isBorei) {
    poly(c, [[-155, -26], [-125, -48], [-12, -48], [6, -26]], shadeHex(th.armor, -0.14), 3);
  }

  c.beginPath();
  c.ellipse(0, 0, 212, 42, 0, 0, Math.PI * 2);
  fs(c, th.armor, 3.8);
  c.save();
  c.clip();
  c.fillStyle = 'rgba(0,0,0,0.32)';
  c.fillRect(-220, 6, 440, 44);
  c.strokeStyle = isNeon ? withAlpha(th.primary, 0.55) : 'rgba(9,13,22,0.45)';
  c.lineWidth = 2;
  for (let px = -120; px <= 120; px += 60) {
    c.beginPath();
    c.moveTo(px, -42);
    c.lineTo(px, 42);
    c.stroke();
  }
  c.restore();

  rrect(c, isBorei ? 14 : -32, -68, 84, 52, 12, th.armorHighlight, 3.5);
  rrect(c, isBorei ? 54 : 8, -48, 36, 8, 3, isNeon ? th.visor : '#1e2736', 2);
  c.strokeStyle = styleInk();
  c.lineWidth = 4 * styleLwScale();
  c.beginPath();
  c.moveTo(isBorei ? 42 : -4, -68);
  c.lineTo(isBorei ? 42 : -4, -92);
  c.moveTo(isBorei ? 60 : 14, -68);
  c.lineTo(isBorei ? 60 : 14, -84);
  c.stroke();

  c.fillStyle = th.primary;
  c.fillRect(-150, -6, 286, 9);

  c.strokeStyle = isNeon ? th.visor : isFlir ? '#fef08a' : 'rgba(140,225,255,0.68)';
  c.lineWidth = 2.6;
  c.beginPath();
  c.ellipse(0, -2, 200, 36, 0, Math.PI * 1.15, Math.PI * 1.85);
  c.stroke();
  c.restore();
}

// ───────────────────────── 3. ARMOR / MOUNTAIN ─────────────────────────

function armor(s: S) {
  const { c, t, u, b, r, p } = s;
  switch (p.variant) {
    case 'AUTOLOADER_CHAMBER': {
      const ram = ease(clamp01(u * 1.45));

      c.save();
      // Dark armored turret interior cabin
      const bg = c.createRadialGradient(CX, 900, 120, CX, 900, 740);
      bg.addColorStop(0, '#232a36');
      bg.addColorStop(1, '#090d14');
      c.fillStyle = bg;
      c.fillRect(-20, -20, SCENE_W + 40, SCENE_H + 40);

      // Heavy bolted circular turret ring & armored shell
      c.beginPath();
      c.ellipse(CX, 900, 448, 336, 0, 0, Math.PI * 2);
      fs(c, shadeHex(b.armor, -0.22), 6);
      c.beginPath();
      c.ellipse(CX, 900, 384, 286, 0, 0, Math.PI * 2);
      fs(c, '#141a24', 4.5);
      // Ring bolts
      c.fillStyle = '#606d82';
      for (let i = 0; i < 16; i++) {
        const ba = (i / 16) * Math.PI * 2;
        c.beginPath();
        c.arc(CX + Math.cos(ba) * 416, 900 + Math.sin(ba) * 310, 6, 0, Math.PI * 2);
        c.fill();
      }
      glowAt(c, CX, 900, 360, '#ff9836', 0.28);

      // Rotating 120mm carousel rack with gleaming brass sabot rounds
      for (let i = 0; i < 8; i++) {
        const a = t * 0.65 + (i * Math.PI) / 4;
        const sx = CX - 130 + Math.cos(a) * 145;
        const sy = 900 + Math.sin(a) * 142;
        rrect(c, sx - 15, sy - 50, 30, 100, 8, i === 0 ? r.primary : '#9e7738', 3.2);
        poly(c, [[sx - 15, sy - 50], [sx, sy - 80], [sx + 15, sy - 50]], '#e5b84b', 2.4);
        c.fillStyle = 'rgba(255,245,200,0.45)';
        c.fillRect(sx - 8, sy - 44, 5, 86);
      }

      // Hydraulic rammer driving gleaming APFSDS round into heavy steel breech block
      rrect(c, 505 + ram * 125, 868, 224, 64, 10, '#8e99aa', 4);
      // Sabot round
      rrect(c, 390 + ram * 235, 884, 152, 32, 8, '#e3b342', 3.2);
      poly(c, [[542 + ram * 235, 884], [588 + ram * 235, 900], [542 + ram * 235, 916]], '#eef3fa', 3);
      // Heavy steel breech block with amber status lamp
      rrect(c, 706, 848, 208, 104, 8, '#232a36', 4.5);
      c.fillStyle = ram > 0.9 ? '#2ee59d' : '#ff9a3a';
      c.beginPath();
      c.arc(870, 874, 9, 0, Math.PI * 2);
      c.fill();
      if (ram > 0.88) {
        glowAt(c, 706, 900, 110, '#ffd478', 0.65);
        sparks(c, 712, 900, t, 10, '#ffe08a', 70);
      }
      c.restore();
      break;
    }
    case 'LASER_PAINT_TANK': {
      backdrop(s, 0.5);
      clouds(s, 360, 4, 0.12);
      mountains(s, 1190, '#1a0c22', 260, 3);
      ground(s, 1180, -0.2);

      // Thermal/IR ambient heat haze around moving enemy tank
      const tx = 695 - Math.sin(u * Math.PI) * 35;
      glowAt(c, tx, 1125, 360, '#ff7a30', 0.34);
      dust(c, tx + 110, 1215, 1.35, 6);
      tank(s, r, tx, 1175, 1.65, true, 0.08, true);

      // Overhead tactical reconnaissance quadcopter with spinning rotors & gimbal camera
      const dx = 235 + Math.sin(t * 1.4) * 14;
      const dy = 430 + Math.cos(t * 2.1) * 10;
      c.save();
      c.translate(dx, dy);
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(-72, -24);
      c.lineTo(72, 24);
      c.moveTo(-72, 24);
      c.lineTo(72, -24);
      c.stroke();
      for (const [rx, ry] of [[-72, -24], [72, -24], [-72, 24], [72, 24]]) {
        c.fillStyle = 'rgba(220,240,255,0.45)';
        c.beginPath();
        c.ellipse(rx, ry - 4, 28, 5, 0, 0, Math.PI * 2);
        c.fill();
      }
      rrect(c, -48, -18, 96, 36, 12, b.armorHighlight, 3.5);
      c.beginPath();
      c.arc(0, 22, 14, 0, Math.PI * 2);
      fs(c, '#1c2432', 2.5);
      c.restore();

      // Pulsating crimson laser designator beam locking onto turret
      const pulse = 0.6 + 0.4 * Math.sin(t * 18);
      const ltx = tx - 14;
      const lty = 1126;
      c.strokeStyle = withAlpha('#ff3030', 0.32);
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(dx, dy + 24);
      c.lineTo(ltx, lty);
      c.stroke();
      c.strokeStyle = '#ff6b6b';
      c.lineWidth = 3;
      c.stroke();
      glowAt(c, ltx, lty, 46 + pulse * 26, '#ff3030', 0.95);
      break;
    }
    case 'MLRS_POD_ELEVATE': {
      backdrop(s, 0.58);
      clouds(s, 360, 4, 0.16);
      mountains(s, 1185, '#343e48', 280, 0.7);
      ground(s, 1180, 0.04);

      const elev = ease(clamp01(u / 0.44));
      const fireP = clamp01((u - 0.44) / 0.56);
      const salvoAge = (u - 0.44) * s.duration;
      const salvoShakeX = dampedImpactOffset(salvoAge, 5, 'x');
      const salvoShakeY = dampedImpactOffset(salvoAge, 4, 'y');
      const podAng = -elev * 0.88;
      const mlrsX = CX + salvoShakeX;
      const mlrsY = 1175 + salvoShakeY;

      drawMlrsRig(s, b, mlrsX, mlrsY, 1.9, podAng, false, elev > 0.85, false);

      // Staggered 4-rocket MLRS salvo ignition & billowing ground exhaust smoke
      if (fireP > 0) {
        const mlrsGeom = getMlrsLaunchGeometry(mlrsX, mlrsY, 1.9, podAng, false, s.stylePreset, s.era);
        const launchBaseX = mlrsGeom.muzzleX;
        const launchBaseY = mlrsGeom.muzzleY;
        const exhaustX = mlrsGeom.exhaustX;
        const exhaustY = mlrsGeom.exhaustY;
        explosionLightSpill25D(c, exhaustX, exhaustY, 210, 1245, '#ff8b2c', 0.85 * (1 - fireP * 0.4));
        for (let sk = 0; sk < 8; sk++) {
          const sf = (fireP * 1.8 + sk * 0.12) % 1;
          c.fillStyle = `rgba(226,232,240,${0.48 * (1 - sf)})`;
          c.beginPath();
          c.arc(exhaustX - sf * 165, exhaustY + 45 - sf * 45, 24 + sf * 52, 0, Math.PI * 2);
          c.fill();
        }
        for (let rIdx = 0; rIdx < 4; rIdx++) {
          const rf = clamp01((fireP - rIdx * 0.16) * 2.1);
          if (rf > 0) {
            const dist = rf * 920;
            const rx = launchBaseX + Math.cos(podAng) * dist;
            const ry = launchBaseY + Math.sin(podAng) * dist + rIdx * 10;
            c.strokeStyle = 'rgba(244,248,255,0.58)';
            c.lineWidth = 7;
            c.beginPath();
            c.moveTo(launchBaseX, launchBaseY + rIdx * 8);
            c.lineTo(rx, ry);
            c.stroke();
            drawMlrsRocket(s, b, rx, ry, podAng, 0.86, rIdx);
          }
        }
      }

      break;
    }
    case 'FROZEN_RIDGE_AMBUSH': {
      const blastPhase = clamp01((u - 0.42) * 2.2);
      const blastAge = (u - 0.42) * s.duration;
      const impactShakeX = dampedImpactOffset(blastAge, 7.5, 'x');
      const impactShakeY = dampedImpactOffset(blastAge, 5, 'y');

      c.save();
      c.translate(impactShakeX, impactShakeY);
      backdrop(s, 0.56);
      clouds(s, 360, 4, 0.22);
      // 4-Layer 2.5D Parallax: (a) 0.2x far alpine silhouettes, (b) 0.6x midground ridges + SAM & smoke plumes
      mountains(s, 1020, '#6c7e96', 460, 4.2, true);
      parallaxMidground25D(s, 1185, { samSilhouettes: true, smokePlumes: 3, shiftDir: -1, isArctic: true });
      mountains(s, 1185, '#99abc2', 310, 1.1, true);
      // Snow valley floor
      const sg = c.createLinearGradient(0, 1165, 0, SCENE_H);
      sg.addColorStop(0, '#eef4fb');
      sg.addColorStop(0.45, '#d2dfee');
      sg.addColorStop(1, '#9fb3ca');
      c.fillStyle = sg;
      c.fillRect(0, 1165, SCENE_W, 755);

      // Winding Red armored column down in snow pass with barrel-only recoil & actual PNG muzzle tip
      for (let i = 0; i < 4; i++) {
        const cycleAge = (t + i * 0.35) % 1.25;
        const rec = dampedBarrelRecoil(cycleAge, 14, 0.35);
        const tx = 135 + i * 112 + u * 62;
        const ty = 1235 - i * 10;
        const gunAng = -0.08 + (i % 2) * 0.04;
        angledShadow25D(c, tx, ty + 24, 54, 9, 18, 0.44);
        dust(c, tx - 45, ty + 16, 0.55, 4);
        tank(s, r, tx, ty, 0.5, false, gunAng, i === 0, rec, false);
        if (cycleAge < 0.14) {
          const mPos = getTankMuzzleWorldPos(s, r, tx, ty, 0.5, false, gunAng, rec);
          muzzleFlash(c, mPos.x, mPos.y, mPos.angle, 0.48, t, '#ff9c38');
        }
      }

      // Rocket ambush impact & radial light-spill onto snow basin
      if (blastPhase > 0.04) {
        const ex = 295;
        const ey = 1205;
        explosionLightSpill25D(c, ex, ey, 195, 1245, '#ff7a22', 0.92 * (1 - blastPhase * 0.35));
        ring(c, ex, ey, 24 + blastPhase * 155, '#ffd066', 0.85 * (1 - blastPhase), 4);
        sparks(c, ex, ey, t, 20, '#ffae42', 135);
      }

      // Rifle tracers tied directly to firing ridge ambush squad aiming down into armor column
      if (u >= 0.25) {
        for (let i = 0; i < 4; i++) {
          const sx = 635 + i * 76 - 30;
          const sy = 1188 + (i % 2) * 14 - 50;
          const tp = (t * 3.6 + i * 0.27) % 1;
          const tx = 190 + (i % 3) * 110 + u * 62;
          const ty = 1222;
          c.strokeStyle = withAlpha(b.tracer, 0.88 * (1 - tp * 0.25));
          c.lineWidth = 3.4;
          c.beginPath();
          c.moveTo(lerp(sx, tx, Math.max(0, tp - 0.12)), lerp(sy, ty, Math.max(0, tp - 0.12)));
          c.lineTo(lerp(sx, tx, tp), lerp(sy, ty, tp));
          c.stroke();
        }
      }

      // Foreground rocky alpine ambush ridge overlooking valley
      angledShadow25D(c, 810, 1298, 260, 22, 24, 0.42);
      poly(c, [[520, 1300], [595, 1170], [740, 1140], [920, 1165], [1080, 1130], [1080, 1340]], '#3c4959', 4);
      poly(c, [[595, 1170], [740, 1140], [920, 1165], [1080, 1130], [1080, 1152], [740, 1166]], '#eef5fc', 2);

      for (let i = 0; i < 4; i++) {
        const sx = 635 + i * 76;
        const sy = 1188 + (i % 2) * 14;
        angledShadow25D(c, sx, sy + 28, 22, 6, 14, 0.45);
        soldier(s, b, sx, sy, 0.62, i * 1.1, i === 1 ? 'flag' : 'rifle', true, { stance: 'fire' });
      }

      // Layer (d) 1.3x driving diagonal alpine blizzard snow streaks
      c.strokeStyle = 'rgba(255,255,255,0.68)';
      c.lineWidth = 2.2;
      for (let i = 0; i < 82; i++) {
        const sx = (i * 89 + t * 245) % (SCENE_W + 60) - 30;
        const sy = (i * 143 + t * 290) % 1460;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - 14, sy + 11);
        c.stroke();
      }
      c.restore();
      break;
    }
    case 'SAM_DISH_LOCK': {
      if (s.era === 'WWII' || s.era === 'WWI') {
        const isWwi = s.era === 'WWI';
        const elev = ease(clamp01(u * 2.5));
        const jx = 765 - u * 96;
        const jy = 535 + Math.sin(t * 2.2) * 14;
        const recKick = Math.max(0, Math.sin(t * 18)) * 7;

        c.save();
        backdrop(s, 0.58);
        clouds(s, 360, 4, 0.16);
        mountains(s, 1215, isWwi ? '#3f382f' : '#35404d', 340, 2.7, true);
        ground(s, 1205, -0.05);

        const gx = CX + 28;
        const gy = 1192;
        const barrelAng = -0.58 - elev * 0.42;

        // Trench sandbags or Flak AA cruciform carriage
        if (isWwi) {
          for (let sb = 0; sb < 5; sb++) {
            rrect(c, gx - 190 + sb * 52, gy + 12, 56, 26, 10, '#8f7d60', 3);
          }
          // Heavy spoked carriage wheels & trail spade
          poly(c, [[gx - 150, gy + 28], [gx - 16, gy - 6], [gx + 10, gy + 12]], '#3e4234', 3.4);
          c.save();
          c.translate(gx - 8, gy - 26);
          c.rotate(barrelAng);
          const bxRec = -recKick * 2.2;
          rrect(c, -26 + bxRec, -11, 210, 20, 4, '#2f3530', 3.2);
          rrect(c, -40 + bxRec, -14, 34, 26, 4, '#92400e', 2.8);
          c.restore();
          c.beginPath();
          c.arc(gx - 8, gy + 6, 46, 0, Math.PI * 2);
          fs(c, '#57422d', 4.5);
          c.strokeStyle = '#92704a';
          c.lineWidth = 3;
          for (let sp = 0; sp < 8; sp++) {
            const a = (sp * Math.PI) / 4;
            c.beginPath();
            c.moveTo(gx - 8, gy + 6);
            c.lineTo(gx - 8 + Math.cos(a) * 42, gy + 6 + Math.sin(a) * 42);
            c.stroke();
          }
          // Curved riveted gun shield
          poly(c, [[gx + 16, gy - 84], [gx + 34, gy - 80], [gx + 22, gy + 16], [gx - 4, gy + 16]], r.armorHighlight, 3.4);
        } else {
          // WWII Twin-Barrel Flak AA Gun on cruciform outriggers + optical stereo rangefinder
          poly(c, [[gx - 175, gy + 26], [gx + 175, gy + 26], [gx + 130, gy - 4], [gx - 130, gy - 4]], '#272e3a', 3.4);
          rrect(c, gx - 56, gy - 36, 112, 36, 6, r.armor, 3.2);
          c.save();
          c.translate(gx, gy - 48);
          c.rotate(barrelAng);
          for (const dy of [-11, 11]) {
            const bxRec = dy < 0 ? -recKick * 2.1 : -Math.max(0, -Math.sin(t * 18)) * 12;
            rrect(c, -24 + bxRec, dy - 6, 224, 12, 3, '#1f2937', 3);
            rrect(c, 186 + bxRec, dy - 7, 16, 14, 2, '#0f172a', 2.5);
          }
          poly(c, [[-34, -44], [30, -34], [24, 24], [-38, 24]], r.armorHighlight, 3.4);
          c.restore();
        }

        // Optical Rangefinder tripod instead of radar dish
        const rx = 230;
        const ry = 1140;
        c.strokeStyle = styleInk();
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(rx - 26, ry + 80);
        c.lineTo(rx, ry);
        c.lineTo(rx + 26, ry + 80);
        c.stroke();
        rrect(c, rx - 62, ry - 18, 124, 20, 5, r.armorHighlight, 3);

        // Rapid flak/artillery tracer streams + dark charcoal flak airburst puffs around target aircraft
        const muzX = gx + Math.cos(barrelAng) * 185;
        const muzY = (isWwi ? gy - 26 : gy - 48) + Math.sin(barrelAng) * 185;
        if (recKick > 2) {
          muzzleFlash(c, muzX, muzY, barrelAng, 0.95, t, '#fb923c');
        }
        const bursts = isWwi ? 3 : 5;
        for (let bIdx = 0; bIdx < bursts; bIdx++) {
          const cycle = (u * 1.65 + bIdx / bursts) % 1;
          const tx = jx + (bIdx - 2) * 64 + Math.sin(bIdx * 3.1) * 32;
          const ty = jy + ((bIdx % 3) - 1) * 48;
          if (cycle < 0.55) {
            const pT = cycle / 0.55;
            const px = lerp(muzX, tx, pT);
            const py = lerp(muzY, ty, pT) - Math.sin(pT * Math.PI) * (isWwi ? 85 : 22);
            c.strokeStyle = '#fde047';
            c.lineWidth = isWwi ? 5 : 4;
            c.beginPath();
            c.moveTo(lerp(muzX, px, 0.8), lerp(muzY, py, 0.8));
            c.lineTo(px, py);
            c.stroke();
            glowAt(c, px, py, 20, '#fb923c', 0.85);
          } else {
            const puffP = (cycle - 0.55) / 0.45;
            const puffR = 24 + puffP * (isWwi ? 62 : 52);
            c.fillStyle = `rgba(30, 34, 42, ${0.84 * (1 - puffP * 0.7)})`;
            c.beginPath();
            c.arc(tx, ty, puffR, 0, Math.PI * 2);
            c.fill();
            if (puffP < 0.35) {
              glowAt(c, tx, ty, puffR * 0.95, '#ff7b24', 0.85 * (1 - puffP / 0.35));
            }
          }
        }

        jet(s, b, jx, jy, 0.84, true, 0.9);
        brackets(c, jx, jy, 95, '#ff4545', 4.2);
        c.restore();
        break;
      }
      const samOutcome = s.outcomeVariant ?? 'auto';
      const samAllowIntercept = samOutcome === 'auto' || samOutcome === 'intercepted' || samOutcome === 'direct_hit';
      const samCombatants = resolveAttackerDefender(b, r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
      const samAtk = samCombatants.attackerTheme;
      const samDef = samCombatants.defenderTheme;
      const samHw = resolveCountryHardware(samDef);
      const elev = ease(clamp01(u * 3.1));

      // Three staggered interceptor launch windows honoring outcomeVariant (no phantom kills!)
      const salvoSchedule = [
        { launchU: 0.14, hitU: 0.56, railOffset: -24, spreadX: -28, intercept: false },
        { launchU: 0.32, hitU: 0.74, railOffset: 0, spreadX: 8, intercept: samAllowIntercept },
        { launchU: 0.50, hitU: 0.88, railOffset: 24, spreadX: 34, intercept: samAllowIntercept },
      ];
      let activeFirePulse = 0;
      let blastImpulseX = 0;
      let blastImpulseY = 0;
      for (const m of salvoSchedule) {
        const dtLaunch = u - m.launchU;
        if (dtLaunch >= 0 && dtLaunch < 0.18) {
          activeFirePulse = Math.max(activeFirePulse, 1 - dtLaunch / 0.18);
        }
        const launchAge = dtLaunch * s.duration;
        blastImpulseX += dampedImpactOffset(launchAge, 5.5, 'x');
        blastImpulseY += dampedImpactOffset(launchAge, 3.5, 'y');
        if (m.intercept) {
          const hitAge = (u - m.hitU) * s.duration;
          blastImpulseX += dampedImpactOffset(hitAge, 8.5, 'x');
          blastImpulseY += dampedImpactOffset(hitAge, 5.5, 'y');
        }
      }
      const peakIntercept = Math.max(
        0,
        clamp01((u - 0.72) * 5.2),
        clamp01((u - 0.86) * 5.5),
      );

      c.save();
      c.translate(blastImpulseX, blastImpulseY);
      backdrop(s, 0.58);
      clouds(s, 360, 4, 0.16);
      drawEnvLayer(s, 'city', 1206, { targetHeight: 230, alpha: 0.48, seed: 3.4, parallaxSpeed: 0.04 });
      parallaxMidground25D(s, 1205, { samSilhouettes: true, smokePlumes: 3, shiftDir: 1 });
      mountains(s, 1215, '#35404d', 340, 2.7, true);
      ground(s, 1205, -0.05);

      const jx = 765 - u * 82;
      const jy = 525 + Math.sin(t * 2.1) * 14;
      const jetAlive = u < 0.88;

      const launcherX = CX + 20;
      const launcherY = 1190 + (activeFirePulse > 0.35 ? 5 : 0);
      const samLauncherImgs = s.stylePreset !== 'BLOOD_DRAGON_NEON' && s.stylePreset !== 'FLIR_RECON' ? getSamLauncherImages() : null;
      const samMissileImg = s.stylePreset !== 'BLOOD_DRAGON_NEON' && s.stylePreset !== 'FLIR_RECON' ? getSamMissileImage() : null;
      const useSamRig = samLauncherImgs !== null;
      const elevAng = useSamRig
        ? -elev * 0.78
        : -elev * (samHw.sam === 's400_quad_tel' || samHw.sam === 'hq9_quad_canister' ? 1.15 : 0.92);

      // Geometry constants for modular SAM PNG rig (chassis grounded at y=+34, pod pivoted on hydraulic ring)
      const samChassisW = 312;
      const samChassisH = samChassisW * (349 / 960);
      const samChassisX = -samChassisW * 0.5;
      const samChassisY = 34 - samChassisH;
      const samRingX = samChassisX + 0.275 * samChassisW;
      const samRingY = samChassisY + 0.43 * samChassisH;
      const samPodW = 192;
      const samPodH = samPodW * (359 / 959);

      const pivotX = launcherX + (useSamRig ? samRingX : -22) * 1.75;
      const pivotY = launcherY + (useSamRig ? samRingY : -34) * 1.75;

      c.save();
      c.translate(launcherX, launcherY + 10);
      c.scale(1.75, 1.75);
      angledShadow25D(c, 0, 34, 174, 15, 24, 0.58);
      if (samLauncherImgs) {
        c.drawImage(samLauncherImgs.chassis, samChassisX, samChassisY, samChassisW, samChassisH);
        c.save();
        c.translate(samRingX, samRingY);
        c.rotate(elevAng);
        c.drawImage(samLauncherImgs.pod, -0.38 * samPodW, -0.86 * samPodH, samPodW, samPodH);
        c.restore();
      } else if (samHw.sam === 'akash_tri_rail') {
        rrect(c, -142, 0, 284, 32, 14, '#1e232c', 3.4);
        rrect(c, -124, -30, 248, 32, 8, samDef.armor, 3.4);
        c.save();
        c.translate(-12, -32);
        c.rotate(elevAng);
        for (let i = 0; i < 3; i++) {
          rrect(c, -10, -34 + i * 18, 168, 12, 4, '#f1f5f9', 2.4);
          if (u < salvoSchedule[i].launchU + 0.04) {
            poly(c, [[158, -34 + i * 18], [182, -28 + i * 18], [158, -22 + i * 18]], '#ff9933', 2.2);
          }
        }
        c.restore();
        rrect(c, 72, -76, 62, 42, 8, samDef.armorHighlight, 3.4);
        c.fillStyle = samDef.visor;
        c.fillRect(102, -68, 24, 12);
      } else if (samHw.sam === 'patriot_box_array') {
        rrect(c, -150, 0, 300, 28, 10, '#1e232c', 3.4);
        rrect(c, -132, -32, 264, 34, 8, samDef.armor, 3.4);
        c.save();
        c.translate(-22, -34);
        c.rotate(elevAng);
        rrect(c, -8, -42, 182, 54, 4, samDef.armorHighlight, 3.2);
        for (let j = 0; j < 2; j++) {
          c.fillStyle = '#0f172a';
          c.fillRect(160, -34 + j * 24, 14, 18);
        }
        c.restore();
        rrect(c, 72, -76, 62, 42, 8, samDef.armorHighlight, 3.4);
        c.fillStyle = samDef.visor;
        c.fillRect(102, -68, 24, 12);
      } else {
        rrect(c, -150, 0, 300, 30, 12, '#1e232c', 3.4);
        rrect(c, -132, -34, 264, 36, 8, samDef.armor, 3.4);
        c.save();
        c.translate(-22, -34);
        c.rotate(elevAng);
        for (let i = 0; i < 2; i++) {
          rrect(c, 0, -24 + i * 26, 174, 20, 6, '#dce2eb', 3);
          poly(c, [[174, -24 + i * 26], [200, -14 + i * 26], [174, -4 + i * 26]], samDef.primary, 2.6);
        }
        c.restore();
        rrect(c, 72, -76, 62, 42, 8, samDef.armorHighlight, 3.4);
        c.fillStyle = samDef.visor;
        c.fillRect(102, -68, 24, 12);
      }
      c.restore();

      // Radar dish & sweeping target-lock beam
      const rx = 240;
      const ry = 1130;
      angledShadow25D(c, rx, ry + 84, 62, 13, 18, 0.48);
      rrect(c, rx - 14, ry, 28, 84, 4, '#363f4e', 3);
      c.save();
      c.translate(rx, ry);
      const radA = -0.32 + Math.sin(t * 2.8) * 0.25;
      c.rotate(radA);
      const rBeam = c.createLinearGradient(0, -56, 540, -500);
      rBeam.addColorStop(0, withAlpha(samDef.tracer, 0.46));
      rBeam.addColorStop(1, withAlpha(samDef.tracer, 0));
      c.fillStyle = rBeam;
      c.beginPath();
      c.moveTo(0, -56);
      c.lineTo(440, -520);
      c.lineTo(620, -330);
      c.closePath();
      c.fill();
      c.beginPath();
      c.ellipse(0, -58, 22, 82, 0, 0, Math.PI * 2);
      fs(c, samDef.armorHighlight, 3.4);
      c.restore();

      // Launch exhaust clouds & 2-3 upward-curving SAM interceptors
      const muzzleDist = 255;
      const baseMuzzleX = pivotX + Math.cos(elevAng) * muzzleDist;
      const baseMuzzleY = pivotY + Math.sin(elevAng) * muzzleDist;
      const cosE = Math.cos(elevAng);
      const sinE = Math.sin(elevAng);

      for (let mi = 0; mi < salvoSchedule.length; mi++) {
        const m = salvoSchedule[mi];
        const mProg = clamp01((u - m.launchU) / (m.hitU - m.launchU));
        if (u < m.launchU) continue;

        let sx = baseMuzzleX + m.railOffset * 0.55;
        let sy = baseMuzzleY - Math.abs(m.railOffset) * 0.25;
        if (useSamRig) {
          const canLocalX = (0.90 - 0.38) * samPodW;
          const canLocalY = (0.44 - 0.86) * samPodH + m.railOffset * 0.28;
          sx = pivotX + (canLocalX * cosE - canLocalY * sinE) * 1.75;
          sy = pivotY + (canLocalX * sinE + canLocalY * cosE) * 1.75;
        }
        const tx = jx + m.spreadX;
        const ty = jy + (mi === 0 ? -24 : 0);

        // Launcher tube ignition flash & billowing booster exhaust smoke puffs
        const boostP = clamp01((u - m.launchU) / 0.22);
        if (boostP < 1) {
          explosionLightSpill25D(c, sx - 16, sy + 20, 185 * (1 - boostP * 0.4), 1240, '#ff9838', 0.85 * (1 - boostP));
          for (let sm = 0; sm < 6; sm++) {
            const pOff = (sm / 6) * 0.4 + boostP;
            c.fillStyle = `rgba(226, 232, 240, ${(1 - boostP) * 0.52})`;
            c.beginPath();
            c.arc(
              sx - Math.cos(elevAng) * (35 + pOff * 115) + Math.sin(sm * 2.1 + t) * 18,
              sy - Math.sin(elevAng) * (35 + pOff * 115) + pOff * 42,
              18 + pOff * 38,
              0,
              Math.PI * 2,
            );
            c.fill();
          }
        }

        if (mProg < 1) {
          // Proportional-navigation upward curve from launcher rail toward aircraft
          const ctrlX = sx + Math.cos(elevAng) * 260;
          const ctrlY = sy + Math.sin(elevAng) * 280;
          const inv = 1 - mProg;
          const mx = inv * inv * sx + 2 * inv * mProg * ctrlX + mProg * mProg * tx;
          const my = inv * inv * sy + 2 * inv * mProg * ctrlY + mProg * mProg * ty;
          const dmx = 2 * inv * (ctrlX - sx) + 2 * mProg * (tx - ctrlX);
          const dmy = 2 * inv * (ctrlY - sy) + 2 * mProg * (ty - ctrlY);
          const ang = Math.atan2(dmy, dmx);

          // Crisp smoke trail with hot core
          c.strokeStyle = 'rgba(241, 245, 249, 0.72)';
          c.lineWidth = 10;
          c.beginPath();
          c.moveTo(sx, sy);
          c.quadraticCurveTo(ctrlX, ctrlY, mx, my);
          c.stroke();

          c.strokeStyle = withAlpha('#fb923c', 0.85);
          c.lineWidth = 4;
          c.beginPath();
          const tailU = Math.max(0, mProg - 0.16);
          const tInv = 1 - tailU;
          const tailX = tInv * tInv * sx + 2 * tInv * tailU * ctrlX + tailU * tailU * tx;
          const tailY = tInv * tInv * sy + 2 * tInv * tailU * ctrlY + tailU * tailU * ty;
          c.moveTo(tailX, tailY);
          c.lineTo(mx, my);
          c.stroke();

          glowAt(c, tailX, tailY, 24, '#fde047', 0.75);
          if (samMissileImg) {
            const mw = 136;
            const mh = mw * (176 / 960);
            const flen = 96 + Math.sin(t * 58 + mi) * 16;
            c.save();
            c.translate(mx, my);
            c.rotate(ang);
            glowAt(c, -mw * 0.56, 0, 52, '#ff8a2a', 0.68);
            const plumeG = c.createLinearGradient(-mw * 0.46, 0, -mw * 0.46 - flen, 0);
            plumeG.addColorStop(0, '#ffffff');
            plumeG.addColorStop(0.35, 'rgba(255, 165, 45, 0.94)');
            plumeG.addColorStop(1, 'rgba(255, 80, 20, 0)');
            c.fillStyle = plumeG;
            c.beginPath();
            c.moveTo(-mw * 0.46, -8);
            c.lineTo(-mw * 0.46 - flen, 0);
            c.lineTo(-mw * 0.46, 8);
            c.closePath();
            c.fill();
            c.fillStyle = '#ffffff';
            c.beginPath();
            c.moveTo(-mw * 0.46, -3.5);
            c.lineTo(-mw * 0.46 - 26, 0);
            c.lineTo(-mw * 0.46, 3.5);
            c.closePath();
            c.fill();
            c.drawImage(samMissileImg, -mw * 0.5, -mh * 0.5, mw, mh);
            c.restore();
          } else {
            missile(c, mx, my, ang, 0.96, samDef.primary, t, true, samDef);
          }
        }
      }

      if (jetAlive) {
        jet(s, samAtk, jx, jy, 0.78, true, 0.9);
        brackets(c, jx, jy, 92 + (1 - u) * 58, '#ff4545', 4.5);
        // Decoy flares popped when first SAM closes in
        if (u > 0.38 && u < 0.72) {
          for (let fl = 0; fl < 4; fl++) {
            const fp = ((u - 0.38) * 3.2 + fl * 0.18) % 1;
            glowAt(c, jx + 55 + fp * 95, jy + 18 + fp * 115, 22 * (1 - fp) + 6, '#fde047', 0.9 * (1 - fp));
          }
        }
      }

      // Draw mid-air intercept explosion blooms + spinning angular debris shatter ON TOP so target vanish is masked
      for (let mi = 0; mi < salvoSchedule.length; mi++) {
        const m = salvoSchedule[mi];
        if (u < m.hitU) continue;
        const tx = jx + m.spreadX;
        const ty = jy + (mi === 0 ? -24 : 0);
        const isFinalBlow = m.intercept && mi === salvoSchedule.length - 1;
        const detP = isFinalBlow
          ? clamp01((u - m.hitU) / Math.max(0.08, 1 - m.hitU))
          : clamp01((u - m.hitU) * 4.2);
        if (detP > 0 && detP < 1) {
          explosionLightSpill25D(c, tx, ty, (isFinalBlow ? 275 : 225) * (0.55 + detP * 0.55), 1205, '#ff7b24', 0.92 * (1 - detP * 0.45));
          drawInterceptShatter25D(
            c,
            tx,
            ty,
            detP,
            -0.55,
            isFinalBlow ? samAtk.primary : samDef.primary,
            samAtk.armor,
            isFinalBlow ? 1.42 : m.intercept ? 1.1 : 0.82,
            11 + mi,
            t,
          );
        }
      }
      c.restore();
      break;
    }
    case 'BRIDGE_CHARGE_ARM': {
      backdrop(s, 0.58);
      clouds(s, 380, 4, 0.16);
      mountains(s, 1120, '#364652', 220, 3.3);
      sea(s, 1150, '#27687e', '#072230', 5);

      // Masonry bridge piers with dark water reflections
      for (const x of [240, 540, 840]) {
        c.fillStyle = 'rgba(0,0,0,0.34)';
        c.fillRect(x - 32, 1150, 64, 150);
        rrect(c, x - 30, 1020, 60, 235, 4, '#6d7582', 3.8);
        c.fillStyle = 'rgba(0,0,0,0.22)';
        c.fillRect(x + 8, 1024, 20, 228);
      }

      // Steel truss span & road deck
      rrect(c, 36, 985, 1008, 48, 6, '#8f98a6', 4.5);
      c.strokeStyle = INK;
      c.lineWidth = 4.5;
      for (let x = 80; x < 980; x += 64) {
        c.beginPath();
        c.moveTo(x, 985);
        c.lineTo(x + 32, 932);
        c.lineTo(x + 64, 985);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(112, 932);
      c.lineTo(968, 932);
      c.stroke();

      // Rigged C4 demolition charges arming sequentially with glowing LEDs & wires
      const armed = clamp01(u * 2.8);
      c.strokeStyle = '#1a1f28';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(240, 1120);
      c.quadraticCurveTo(390, 1165, 540, 1120);
      c.quadraticCurveTo(690, 1165, 840, 1120);
      c.stroke();
      [240, 540, 840].forEach((x, i) => {
        rrect(c, x - 20, 1102, 40, 54, 6, '#7a2020', 3.2);
        c.fillStyle = '#252b34';
        c.fillRect(x - 14, 1112, 28, 16);
        const on = armed > i / 3 && Math.sin(t * 10 + i * 1.2) > -0.1;
        c.fillStyle = on ? '#ff3838' : '#3a1010';
        c.beginPath();
        c.arc(x, 1120, 6.5, 0, Math.PI * 2);
        c.fill();
        if (on) glowAt(c, x, 1120, 74, '#ff3838', 0.72);
      });

      // Rival tanks facing off across bridgeheads
      tank(s, b, 195, 962, 0.5, false, 0.04, true);
      tank(s, r, 885, 962, 0.5, true, 0.02, true);
      break;
    }
    case 'BUNKER_BUSTER_DROP': {
      backdrop(s, 0.38);
      clouds(s, 290, 3, 0.16);
      const by = 220 + ease(clamp01(u * 1.15)) * 870;
      const impact = clamp01((by - 980) / 110);
      const blastAge = (u - 0.68) * s.duration;
      const shakeX = dampedImpactOffset(blastAge, 10, 'x');
      const shakeY = dampedImpactOffset(blastAge, 8, 'y');

      c.save();
      c.translate(shakeX, shakeY);
      // Multi-layered geological earth & bedrock cross-section
      const strata = ['#766149', '#5e4c3a', '#483a2e', '#342b23'];
      strata.forEach((col, i) => {
        c.fillStyle = col;
        c.fillRect(-20, 660 + i * 145, SCENE_W + 40, 155);
      });
      // Concrete reinforced bunker roof slab + deep illuminated bunker interior
      rrect(c, CX - 260, 1020, 520, 44, 4, '#6b7280', 4.5);
      rrect(c, CX - 235, 1064, 470, 198, 6, '#1c222c', 5);
      glowAt(c, CX, 1165, 220, '#ffae42', 0.25);
      // Bunker server racks & stenciled enemy wall plaque
      rrect(c, CX - 205, 1110, 68, 128, 4, '#2a3342', 2.8);
      rrect(c, CX + 137, 1110, 68, 128, 4, '#2a3342', 2.8);
      const plaque = new Path2D();
      plaque.roundRect(CX - 56, 1126, 112, 68, 4);
      fillPathWithFlag(c, r, plaque, CX - 56, 1126, 112, 68, 'red');
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.stroke(plaque);

      // Supersonic wake tunnel & friction sparks behind plummeting GBU-57 bunker buster
      const wakeG = c.createLinearGradient(CX, 160, CX, by);
      wakeG.addColorStop(0, 'rgba(255,210,140,0)');
      wakeG.addColorStop(1, 'rgba(255,180,90,0.55)');
      c.strokeStyle = wakeG;
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(CX, 160);
      c.lineTo(CX, by - 40);
      c.stroke();

      c.save();
      c.translate(CX, by);
      c.rotate(Math.PI / 2);
      // Tail stabilizer fins
      poly(c, [[-86, -24], [-64, -24], [-78, -42], [-94, -42]], '#4b5563', 3);
      poly(c, [[-86, 24], [-64, 24], [-78, 42], [-94, 42]], '#4b5563', 3);
      rrect(c, -86, -23, 172, 46, 18, '#6f7987', 4.2);
      poly(c, [[86, -23], [142, 0], [86, 23]], '#3e4654', 3.5);
      c.fillStyle = b.primary;
      c.fillRect(-30, -23, 22, 46);
      c.fillStyle = '#f5c542';
      c.fillRect(42, -23, 12, 46);
      c.restore();

      if (by > 640) sparks(c, CX, Math.min(by + 70, 1040), t, 14, '#ffd070', 110);
      if (impact > 0.05) {
        glowAt(c, CX, 1090, 290 * impact + 40, '#ff9430', 0.9 * impact);
        ring(c, CX, 1060, 60 + impact * 220, '#ffd478', impact, 5);
      }
      c.restore();
      break;
    }
    default: {
      // CONVOY_BLACKOUT_HALT — moonlit mountain highway with headlights extinguishing into stealth blackout
      backdrop(s, 0.56);
      mountains(s, 1110, '#101826', 370, 5.5);
      ground(s, 1110, -0.35);
      roadBand(s, 1145, 130);

      for (let i = 0; i < 4; i++) {
        const x = 135 + i * 245;
        const y = 1192;
        const lightsOn = u < 0.22 + i * 0.2;
        truck(s, b, x, y, 0.72, false, i % 2 === 0 ? 'troops' : 'fuel', 0.4, false);
        if (lightsOn) {
          const hx = x + 94;
          const hy = y - 10;
          const g = c.createLinearGradient(hx, hy, hx + 250, hy);
          g.addColorStop(0, 'rgba(255,244,195,0.75)');
          g.addColorStop(0.55, 'rgba(255,235,165,0.22)');
          g.addColorStop(1, 'rgba(255,235,165,0)');
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(hx, hy - 8);
          c.lineTo(hx + 250, hy - 48);
          c.lineTo(hx + 250, hy + 54);
          c.lineTo(hx, hy + 10);
          c.closePath();
          c.fill();
          glowAt(c, hx, hy, 28, '#fff7cc', 0.85);
        } else {
          // Stealth blackout amber slit marker & dim red tail glow
          glowAt(c, x + 92, y - 10, 14, '#ff9f2e', 0.48);
          glowAt(c, x - 86, y - 4, 16, '#ff2a2a', 0.45);
        }
      }
      break;
    }
  }
}

// ───────────────────────── 4. SPEC-OPS / URBAN ─────────────────────────

function specOps(s: S) {
  const { c, t, u, b, r, p } = s;
  switch (p.variant) {
    case 'HALO_NIGHT_DROP': {
      backdrop(s, 0.82);
      glowAt(c, 840, 260, 340, '#a8cbff', 0.22);

      // 2.5D zooming city lights rising closer as diver plunges toward drop zone
      const cityZoom = 0.82 + ease(u) * 0.38;
      c.save();
      c.translate(CX, 1840);
      c.scale(cityZoom, cityZoom);
      c.translate(-CX, -1840);
      skyline(s, 1840, 0.58, '#0b1324');
      c.restore();
      glowAt(c, CX, 1780, 520, '#ffae52', 0.14 + u * 0.12);

      clouds(s, 960 - ((t * 46) % 240), 6, 0.14);
      clouds(s, 1340 - ((t * 78) % 280), 4, 0.1);

      const chuteOpen = ease(clamp01((u - 0.76) / 0.22));
      const fallX = Math.sin(t * 2.4) * 14;
      const fallY = 720 + u * 115 - chuteOpen * 95 + Math.cos(t * 3.1) * 8;
      const tilt = (0.16 + Math.sin(t * 2.1) * 0.04) * (1 - chuteOpen * 0.65);
      const blink = Math.sin(t * 10) > 0.35;

      // High-speed slipstream wind streaks
      for (let i = 0; i < 24; i++) {
        const x = (i * 53 + 29) % SCENE_W;
        const speed = (780 + (i % 5) * 210) * (1 - chuteOpen * 0.55);
        const len = 70 + (i % 4) * 38;
        const y = SCENE_H - ((i * 173 + t * speed) % (SCENE_H + 220));
        c.strokeStyle = i % 3 === 0 ? 'rgba(185,220,255,0.22)' : 'rgba(255,255,255,0.12)';
        c.lineWidth = i % 3 === 0 ? 2.5 : 1.6;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y + len);
        c.stroke();
      }

      // Secondary parallax wingman diver at 0.62x depth scale
      c.save();
      c.translate(230 + Math.sin(t * 1.9) * 12, 540 + u * 85);
      c.rotate(0.22);
      c.scale(0.62, 0.62);
      rrect(c, -32, -52, 64, 102, 16, b.armorShadow, 3.5);
      c.beginPath();
      c.arc(0, -76, 22, 0, Math.PI * 2);
      fs(c, b.armor, 3);
      if (blink) glowAt(c, 0, -98, 42, '#ff3535', 0.75);
      c.restore();

      c.save();
      c.translate(CX + fallX, fallY);
      c.rotate(tilt);

      // Deploying ram-air parachute canopy pop at u >= 0.76
      if (chuteOpen > 0.02) {
        const cw = 215 * chuteOpen;
        const ch = 128 * chuteOpen;
        c.strokeStyle = 'rgba(226,232,240,0.72)';
        c.lineWidth = 2.4;
        for (const rx of [-cw * 0.78, -cw * 0.35, cw * 0.35, cw * 0.78]) {
          c.beginPath();
          c.moveTo(rx * 0.25, -45);
          c.lineTo(rx, -185 - ch * 0.35);
          c.stroke();
        }
        poly(
          c,
          [[-cw, -185 - ch * 0.35], [-cw * 0.62, -235 - ch * 0.55], [0, -245 - ch * 0.58], [cw * 0.62, -235 - ch * 0.55], [cw, -185 - ch * 0.35], [cw * 0.75, -172 - ch * 0.25], [-cw * 0.75, -172 - ch * 0.25]],
          b.armorHighlight,
          4,
        );
      }

      poly(c, [[-34, -52], [-108, -86], [-96, -24], [-34, 42]], shadeHex(b.armor, -0.35), 3.5);
      poly(c, [[34, -52], [108, -86], [96, -24], [34, 42]], shadeHex(b.armor, -0.35), 3.5);
      poly(c, [[-26, 46], [-62, 136], [62, 136], [26, 46]], shadeHex(b.armor, -0.4), 3.5);

      for (const side of [-1, 1]) {
        const wave = Math.sin(t * 28 + side) * 14;
        c.strokeStyle = styleInk();
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(side * 24, -40);
        c.quadraticCurveTo(side * 40 + wave, -90, side * 30 - wave * 0.6, -134);
        c.stroke();
        c.strokeStyle = '#c8cfd9';
        c.lineWidth = 3;
        c.stroke();
      }

      const limbs: Array<[number, number, number, number]> = [
        [-26, -42, -96, -82],
        [26, -42, 96, -82],
        [-20, 48, -56, 134],
        [20, 48, 56, 134],
      ];
      c.lineCap = 'round';
      for (const [x0, y0, x1, y1] of limbs) {
        c.strokeStyle = styleInk();
        c.lineWidth = 26;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
        c.strokeStyle = b.armor;
        c.lineWidth = 17;
        c.stroke();
        c.strokeStyle = withAlpha('#d8ebff', 0.45);
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x0, y0 - 5);
        c.lineTo(x1, y1 - 5);
        c.stroke();
      }

      rrect(c, -40, -64, 80, 126, 22, shadeHex(b.armor, -0.15), 4.5);
      rrect(c, -30, -50, 60, 96, 14, b.armorHighlight, 3);
      rrect(c, -26, -24, 52, 22, 5, b.primary, 2.5);
      c.strokeStyle = styleInk();
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-36, 12);
      c.lineTo(36, 12);
      c.moveTo(-26, -50);
      c.lineTo(-26, 46);
      c.moveTo(26, -50);
      c.lineTo(26, 46);
      c.stroke();

      rrect(c, -82, -78, 18, 12, 3, '#102418', 2);
      c.fillStyle = '#48ff98';
      c.fillRect(-79, -75, 12, 6);
      glowAt(c, -73, -72, 28, '#48ff98', 0.5);

      c.beginPath();
      c.arc(0, -88, 28, 0, Math.PI * 2);
      fs(c, b.armor, 4);
      c.strokeStyle = 'rgba(186,222,255,0.65)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -88, 24, -Math.PI * 0.85, -Math.PI * 0.15);
      c.stroke();
      rrect(c, -18, -96, 36, 12, 4, b.visor, 2.5);
      poly(c, [[-10, -82], [10, -82], [7, -64], [-7, -64]], '#1c232e', 2.5);
      c.strokeStyle = styleInk();
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(4, -66);
      c.quadraticCurveTo(26, -50, 12, -28);
      c.stroke();
      c.strokeStyle = '#5e6b7c';
      c.lineWidth = 4.5;
      c.stroke();

      rrect(c, -8, -118, 16, 8, 2, blink ? '#ff4444' : '#582020', 2);
      if (blink) {
        glowAt(c, 0, -114, 92, '#ff3535', 0.92);
      }
      c.restore();

      clouds(s, 620 - ((t * 140) % 420), 2, 0.08);
      break;
    }
    case 'SNIPER_WINDAGE_DIAL': {
      backdrop(s, 0.55);
      // Subtle scope breathing micro-sway
      const swayX = Math.sin(t * 1.45) * 7;
      const swayY = Math.cos(t * 1.1) * 5;

      // Dark matte rifle optic chassis framing the glass
      const bgGrad = c.createRadialGradient(CX, 780, 320, CX, 820, 760);
      bgGrad.addColorStop(0, '#18202c');
      bgGrad.addColorStop(1, '#070a10');
      c.fillStyle = bgGrad;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Scope lens interior vista
      c.save();
      c.beginPath();
      c.arc(CX, 770, 412, 0, Math.PI * 2);
      c.clip();
      const sky = c.createLinearGradient(0, 358, 0, 1182);
      sky.addColorStop(0, '#78abc9');
      sky.addColorStop(0.45, '#e2cfa8');
      sky.addColorStop(0.54, '#7c8656');
      sky.addColorStop(1, '#39452a');
      c.fillStyle = sky;
      c.fillRect(100, 340, 880, 860);

      // Sunlit distant ridge silhouettes inside scope
      poly(
        c,
        [
          [120, 820 + swayY * 0.4],
          [320 + swayX * 0.3, 660 + swayY * 0.4],
          [520 + swayX * 0.3, 730 + swayY * 0.4],
          [760 + swayX * 0.3, 620 + swayY * 0.4],
          [980, 790 + swayY * 0.4],
          [980, 1200],
          [120, 1200],
        ],
        '#556343',
        3,
      );
      poly(
        c,
        [
          [120, 920 + swayY * 0.6],
          [420 + swayX * 0.6, 790 + swayY * 0.6],
          [690 + swayX * 0.6, 850 + swayY * 0.6],
          [980, 760 + swayY * 0.6],
          [980, 1200],
          [120, 1200],
        ],
        '#3d4a2f',
        3,
      );

      // Enemy bunker ridge outpost & wind-whipped enemy flag
      rrect(c, 580 + swayX, 825 + swayY, 170, 56, 6, '#484d46', 3.5);
      rrect(c, 610 + swayX, 842 + swayY, 82, 16, 3, '#14171c', 2);
      drawMountedFlag(c, r, 710 + swayX, 830 + swayY, 92, t, {
        mount: 'pole',
        staffHeight: 240,
        wind: 1.55 + Math.sin(u * 4) * 0.45,
      });

      // Wind-blown mirage dust streaks across the lens
      for (let i = 0; i < 14; i++) {
        const wy = 460 + i * 48;
        const wx = ((t * (260 + (i % 3) * 80) + i * 130) % 920) + 80;
        c.strokeStyle = 'rgba(255,244,210,0.22)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(wx, wy);
        c.lineTo(wx + 65, wy - 4);
        c.stroke();
      }

      // Subtle green/blue optical lens coating reflection
      const glare = c.createLinearGradient(240, 420, 740, 960);
      glare.addColorStop(0, 'rgba(130,220,255,0.22)');
      glare.addColorStop(0.35, 'rgba(255,255,255,0)');
      glare.addColorStop(0.85, 'rgba(80,255,170,0.08)');
      glare.addColorStop(1, 'rgba(0,0,0,0.35)');
      c.fillStyle = glare;
      c.fillRect(120, 350, 840, 840);
      c.restore();

      // Machined scope bezel ring with metallic specular edge
      c.beginPath();
      c.arc(CX, 770, 424, 0, Math.PI * 2);
      c.strokeStyle = '#2d3646';
      c.lineWidth = 34;
      c.stroke();
      c.beginPath();
      c.arc(CX, 770, 412, 0, Math.PI * 2);
      c.strokeStyle = INK;
      c.lineWidth = 14;
      c.stroke();
      c.beginPath();
      c.arc(CX, 770, 438, -Math.PI * 0.85, -Math.PI * 0.15);
      c.strokeStyle = 'rgba(195,220,255,0.45)';
      c.lineWidth = 4;
      c.stroke();

      // Illuminated Mil-Dot First-Focal-Plane Reticle
      const windAdj = (u - 0.5) * 44;
      c.strokeStyle = '#090d14';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(CX - 408, 770);
      c.lineTo(CX + 408, 770);
      c.moveTo(CX, 362);
      c.lineTo(CX, 1178);
      c.stroke();
      // Heavy outer duplex stadia bars
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(CX - 408, 770);
      c.lineTo(CX - 230, 770);
      c.moveTo(CX + 230, 770);
      c.lineTo(CX + 408, 770);
      c.moveTo(CX, 1000);
      c.lineTo(CX, 1178);
      c.stroke();
      // Mil-dot hash ticks & illuminated red center chevron
      c.strokeStyle = '#121822';
      c.lineWidth = 2.5;
      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue;
        const h = i % 2 === 0 ? 14 : 8;
        c.beginPath();
        c.moveTo(CX + i * 38, 770 - h);
        c.lineTo(CX + i * 38, 770 + h);
        c.moveTo(CX - h, 770 + i * 38);
        c.lineTo(CX + h, 770 + i * 38);
        c.stroke();
      }
      // Illuminated red center holdover dot compensating for windage
      glowAt(c, CX + windAdj * 0.35, 770, 26, '#ff3535', 0.75);
      c.fillStyle = '#ff4a4a';
      c.beginPath();
      c.arc(CX + windAdj * 0.35, 770, 5.5, 0, Math.PI * 2);
      c.fill();

      // Machined knurled brass/steel windage turret dial (positioned cleanly above Shorts lower caption)
      const dialY = 1230;
      const clicks = Math.floor(u * 14);
      const clickAngle = -1.1 + (clicks / 14) * 1.85;
      c.save();
      c.translate(CX, dialY);
      // Turret housing shadow & collar
      contactShadow(c, 0, 24, 118, 28, 0.55);
      c.beginPath();
      c.arc(0, 0, 112, 0, Math.PI * 2);
      fs(c, '#1d2430', 5);
      // Knurled outer grip ridges rotating with clicks
      c.save();
      c.rotate(clickAngle);
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        c.strokeStyle = i % 2 === 0 ? '#5c677a' : '#2c3442';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(Math.cos(a) * 92, Math.sin(a) * 92);
        c.lineTo(Math.cos(a) * 108, Math.sin(a) * 108);
        c.stroke();
      }
      c.beginPath();
      c.arc(0, 0, 88, 0, Math.PI * 2);
      fs(c, '#2b3342', 4);
      // Engraved brass/white elevation ticks
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        c.strokeStyle = i % 4 === 0 ? '#f0c45a' : '#cfd7e6';
        c.lineWidth = i % 4 === 0 ? 3 : 1.6;
        c.beginPath();
        c.moveTo(Math.cos(a) * 66, Math.sin(a) * 66);
        c.lineTo(Math.cos(a) * 82, Math.sin(a) * 82);
        c.stroke();
      }
      // Center locking cap & pointer
      c.beginPath();
      c.arc(0, 0, 30, 0, Math.PI * 2);
      fs(c, '#b88f3a', 3.5);
      c.strokeStyle = b.highlight;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(0, -14);
      c.lineTo(0, -76);
      c.stroke();
      c.restore();
      // Fixed red index triangle at 12 o'clock
      poly(c, [[0, -114], [-11, -132], [11, -132]], '#ff4444', 2.5);
      c.restore();
      break;
    }
    case 'BREACH_COUNTDOWN': {
      backdrop(s, 0.5);
      // Perspective concrete tactical corridor
      const wallGrad = c.createLinearGradient(0, 0, 0, SCENE_H);
      wallGrad.addColorStop(0, '#141922');
      wallGrad.addColorStop(0.6, '#232a36');
      wallGrad.addColorStop(1, '#151a24');
      c.fillStyle = wallGrad;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Perspective corridor side walls & overhead beams
      poly(c, [[0, 0], [230, 390], [230, 1340], [0, 1680]], '#1b212d', 4);
      poly(c, [[SCENE_W, 0], [850, 390], [850, 1340], [SCENE_W, 1680]], '#191f2a', 4);
      // Concrete floor with grit
      poly(c, [[0, 1680], [230, 1340], [850, 1340], [SCENE_W, 1680], [SCENE_W, SCENE_H], [0, SCENE_H]], '#2c323e', 4);

      // Overhead flickering fluorescent tactical light cone
      const flicker = Math.sin(t * 27) > -0.65 ? 1 : 0.45;
      rrect(c, CX - 130, 290, 260, 24, 6, flicker > 0.7 ? '#e6f4ff' : '#6c7a8c', 3);
      c.save();
      const cone = c.createLinearGradient(CX, 310, CX, 1380);
      cone.addColorStop(0, `rgba(200,232,255,${0.26 * flicker})`);
      cone.addColorStop(1, 'rgba(200,232,255,0)');
      c.fillStyle = cone;
      poly(c, [[CX - 120, 314], [CX + 120, 314], [CX + 410, 1380], [CX - 410, 1380]], 'rgba(0,0,0,0)', 0);
      c.fill();
      c.restore();

      // Reinforced steel vault/breach door with rivets & heavy frame
      rrect(c, CX - 196, 520, 392, 820, 8, '#1d222c', 5);
      rrect(c, CX - 172, 544, 344, 796, 5, '#4c463d', 5);
      // Steel cross-bracing & rivet seams
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.strokeRect(CX - 144, 580, 288, 310);
      c.strokeRect(CX - 144, 920, 288, 380);
      for (const rx of [CX - 156, CX + 156]) {
        for (let ry = 570; ry <= 1300; ry += 90) {
          c.fillStyle = '#252a32';
          c.beginPath();
          c.arc(rx, ry, 5, 0, Math.PI * 2);
          c.fill();
        }
      }
      // Door rim highlight along top frame
      c.strokeStyle = 'rgba(210,235,255,0.45)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(CX - 170, 548);
      c.lineTo(CX + 170, 548);
      c.stroke();

      // C4 frame breaching charge with det-cord & sparking primer
      rrect(c, CX - 118, 860, 236, 18, 4, '#b8a878', 3);
      rrect(c, CX - 118, 1080, 236, 18, 4, '#b8a878', 3);
      rrect(c, CX - 38, 916, 76, 126, 8, '#8d2a2a', 3.5);
      rrect(c, CX - 26, 932, 52, 34, 4, '#141920', 2);
      // Blinking detonator LED + sparks
      const digit = Math.max(1, 3 - Math.floor(u * 3));
      const pulse = Math.sin(t * 14) > 0;
      c.fillStyle = pulse ? '#ff3a3a' : '#7a1c1c';
      c.fillRect(CX - 14, 944, 28, 10);
      glowAt(c, CX, 950, pulse ? 130 : 70, '#ff3030', pulse ? 0.65 : 0.25);
      if (u > 0.65) sparks(c, CX + 34, 976, t, 8, '#ffd468');

      // Glowing red LED countdown readout spilling light onto top wall
      glowAt(c, CX, 462, 190, '#ff2e2e', pulse ? 0.5 : 0.25);
      rrect(c, CX - 78, 396, 156, 114, 10, '#12161f', 4);
      c.fillStyle = pulse ? '#ff4242' : '#d82a2a';
      c.font = '800 104px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.fillText(String(digit), CX, 488);
      c.textAlign = 'left';

      // Stacked Blue breach team on left & right walls with grounded shadows (low-ready pre-detonation, zero gunfire)
      for (let i = 0; i < 3; i++) {
        soldier(s, b, 150 + i * 68, 1365 - i * 18, 1.08 - i * 0.07, i * 0.6, 'rifle', false, {
          stance: 'low_ready',
          noFire: true,
        });
      }
      for (let i = 0; i < 3; i++) {
        soldier(s, b, 930 - i * 68, 1365 - i * 18, 1.08 - i * 0.07, i * 0.6 + 1, 'rifle', true, {
          stance: 'low_ready',
          noFire: true,
        });
      }
      break;
    }
    case 'TUNNEL_THERMAL_SWEEP': {
      backdrop(s, 0.5);
      // Crisp FLIR deep purple-black tunnel base
      const tGrad = c.createRadialGradient(CX, CY - 40, 40, CX, CY, 920);
      tGrad.addColorStop(0, '#2a0d45');
      tGrad.addColorStop(0.5, '#130624');
      tGrad.addColorStop(1, '#070210');
      c.fillStyle = tGrad;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Perspective subterranean concrete tunnel arches & overhead conduit pipes
      for (let i = 0; i < 9; i++) {
        const k = i / 9;
        const w = 130 + (1 - k) * 860;
        const h = 150 + (1 - k) * 980;
        const ax = CX - w / 2;
        const ay = CY - 40 - h / 2;
        c.strokeStyle = `rgba(255,${95 + k * 90},${50 + k * 40},${0.16 + k * 0.42})`;
        c.lineWidth = 5 + (1 - k) * 4;
        c.beginPath();
        c.moveTo(ax, ay + h);
        c.lineTo(ax, ay + w * 0.32);
        c.arc(CX, ay + w * 0.32, w / 2, Math.PI, 0);
        c.lineTo(ax + w, ay + h);
        c.stroke();
      }
      // Converging floor & conduit rails
      c.strokeStyle = 'rgba(255,130,70,0.22)';
      c.lineWidth = 3;
      for (const bx of [80, 320, 760, 1000]) {
        c.beginPath();
        c.moveTo(bx, SCENE_H);
        c.lineTo(CX + (bx - CX) * 0.14, CY + 40);
        c.stroke();
      }

      // Thermal ambient bloom down-tunnel
      glowAt(c, CX, CY - 20, 380, '#ff6d2e', 0.36);

      // Sweeping volumetric weapon thermal illuminator beam from foreground Blue pointman
      const sweepA = Math.sin(t * 1.9) * 0.38;
      c.save();
      c.translate(CX + 18, 1180);
      c.rotate(sweepA);
      const beam = c.createLinearGradient(0, 0, 0, -640);
      beam.addColorStop(0, withAlpha(b.tracer, 0.52));
      beam.addColorStop(0.55, withAlpha('#ffcf6a', 0.24));
      beam.addColorStop(1, 'rgba(255,210,110,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(-14, 0);
      c.lineTo(-195, -640);
      c.lineTo(195, -640);
      c.lineTo(14, 0);
      c.closePath();
      c.fill();
      c.restore();

      // White/yellow-hot advancing hostile heat signatures with rifle silhouettes
      for (let i = 0; i < 3; i++) {
        const sx = 370 + i * 165 + Math.sin(t * 2 + i * 1.7) * 14;
        const sy = 885 + i * 24;
        const sc = 1.05 - i * 0.14;
        c.save();
        c.translate(sx, sy);
        c.scale(sc, sc);
        // Thermal bloom & floor heat reflection
        glowAt(c, 0, -48, 145, '#ff8e30', 0.45);
        glowAt(c, 0, -64, 82, '#fff6b0', 0.65);
        contactShadow(c, 0, 16, 36, 10, 0.4);
        // Legs
        c.strokeStyle = '#ffbc48';
        c.lineWidth = 14;
        c.lineCap = 'round';
        const stride = Math.sin(t * 5 + i * 2) * 12;
        c.beginPath();
        c.moveTo(-10, -10);
        c.lineTo(-14 + stride, 16);
        c.moveTo(10, -10);
        c.lineTo(14 - stride, 16);
        c.stroke();
        // Hot torso & weapon silhouette
        rrect(c, -24, -92, 48, 86, 16, '#ffe588', 2.5);
        rrect(c, -16, -78, 32, 54, 10, '#fffce0', 0);
        // Aimed rifle thermal silhouette
        c.strokeStyle = '#ff9838';
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(-14, -60);
        c.lineTo(44, -52);
        c.stroke();
        // Head
        c.beginPath();
        c.arc(0, -112, 20, 0, Math.PI * 2);
        c.fillStyle = '#fff9d0';
        c.fill();
        c.restore();
      }

      // Subtle FLIR scanlines
      c.fillStyle = 'rgba(255,255,255,0.03)';
      for (let y = 340; y < 1460; y += 10) {
        c.fillRect(0, y, SCENE_W, 2);
      }

      // Foreground Blue pointman advancing into tunnel (positioned cleanly above y=1280 caption)
      soldier(s, b, CX, 1256, 1.18, t * 0.4, 'rifle', false, { stance: 'low_ready', noFire: true });
      break;
    }
    case 'EW_SIGNAL_BLACKOUT': {
      backdrop(s, 0.62);
      skyline(s, STAGE_GROUND_Y, 0.42 - u * 0.32, '#0f182a');
      ground(s, STAGE_GROUND_Y, -0.18);
      roadBand(s, STAGE_GROUND_Y - 12, 175);

      // Detailed steel lattice communications tower with microwave dishes & blinking warning beacon
      c.save();
      c.strokeStyle = INK;
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(CX - 92, 1480);
      c.lineTo(CX - 18, 630);
      c.moveTo(CX + 92, 1480);
      c.lineTo(CX + 18, 630);
      c.stroke();
      c.strokeStyle = '#6f7c92';
      c.lineWidth = 6;
      c.stroke();
      // Cross lattice bracing
      for (let i = 0; i < 7; i++) {
        const y0 = 680 + i * 110;
        const y1 = y0 + 110;
        const w0 = 22 + i * 10;
        const w1 = 22 + (i + 1) * 10;
        c.strokeStyle = INK;
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(CX - w0, y0);
        c.lineTo(CX + w1, y1);
        c.moveTo(CX + w0, y0);
        c.lineTo(CX - w1, y1);
        c.moveTo(CX - w0, y0);
        c.lineTo(CX + w0, y0);
        c.stroke();
        c.strokeStyle = '#8b98ae';
        c.lineWidth = 2;
        c.stroke();
      }
      // Microwave transceiver drums
      rrect(c, CX - 64, 780, 34, 44, 6, '#cfd7e4', 3);
      rrect(c, CX + 30, 860, 34, 44, 6, '#cfd7e4', 3);
      // Mast pinnacle & blinking aircraft warning light
      c.strokeStyle = '#c8d2e2';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(CX, 630);
      c.lineTo(CX, 560);
      c.stroke();
      const beaconOn = Math.sin(t * 7) > 0;
      if (beaconOn) glowAt(c, CX, 560, 82, '#ff3535', 0.85);
      c.fillStyle = beaconOn ? '#ff5555' : '#661a1a';
      c.beginPath();
      c.arc(CX, 560, 8, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Enemy EW jamming vehicle radiating distorted crimson interference pulses
      const jx = 855;
      const jy = 1480;
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.85 + i / 5) % 1;
        ring(c, jx, jy - 60, 36 + k * 480, r.tracer, 0.85 * (1 - k), 5.5);
      }
      glowAt(c, jx, jy - 60, 140, r.tracer, 0.32 + 0.12 * Math.sin(t * 14));
      truck(s, r, jx, jy, 0.92, true, 'troops');
      // Rotating EW dish atop truck
      c.save();
      c.translate(jx - 10, jy - 88);
      c.rotate(Math.sin(t * 3) * 0.45);
      poly(c, [[-34, -26], [34, -26], [16, 6], [-16, 6]], '#cfd6e2', 3);
      c.restore();

      // Collapsing signal-strength bars in top-left tactical frame
      rrect(c, 92, 378, 194, 152, 10, 'rgba(10,16,28,0.78)', 3);
      const bars = Math.max(0, 4 - Math.floor(u * 5));
      for (let i = 0; i < 4; i++) {
        const active = i < bars;
        c.fillStyle = active ? b.highlight : 'rgba(255,80,80,0.18)';
        rrect(c, 122 + i * 36, 482 - i * 24, 22, 26 + i * 24, 3, active ? b.highlight : '#34242b', 2);
      }

      // Glitching horizontal static interference bands
      for (let i = 0; i < 9; i++) {
        const gy = (i * 233 + t * 420) % SCENE_H;
        const gw = 180 + ((i * 197) % 620);
        const gx = ((i * 311 + Math.floor(t * 18) * 97) % (SCENE_W - gw));
        c.fillStyle = i % 3 === 0 ? withAlpha(r.tracer, 0.14 + u * 0.16) : `rgba(255,255,255,${0.06 + u * 0.14})`;
        c.fillRect(gx, gy, gw, i % 2 === 0 ? 5 : 9);
      }
      break;
    }
    case 'MANPADS_SHOULDER_LOCK': {
      backdrop(s, 0.66);
      clouds(s, 360, 4, 0.16);
      // Layered mountain overlook
      mountains(s, 1180, shadeHex(LIGHTS[p.light].ground, -0.22), 260, 3.1, true);
      mountains(s, 1460, '#2c373f', 220, 6.2);
      // Foreground rocky ridge ledge
      poly(c, [[0, 1430], [240, 1385], [520, 1420], [720, 1510], [SCENE_W, 1560], [SCENE_W, SCENE_H], [0, SCENE_H]], '#252d34', 4.5);
      // Rim highlight on rocky ridge
      c.strokeStyle = 'rgba(220,235,250,0.35)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 1432);
      c.lineTo(240, 1387);
      c.lineTo(520, 1422);
      c.stroke();

      // Grounded Blue MANPADS specialist with shoulder-mounted launcher seated at shoulder height
      soldier(s, b, 310, 1435, 2.05, 0, 'none');
      c.save();
      c.translate(324, 1294);
      c.rotate(-0.56);
      // Launch tube main body with Borderlands ink, panel bands & rim light
      rrect(c, -90, -18, 390, 36, 10, shadeHex(b.armor, -0.22), 4.5);
      c.fillStyle = withAlpha('#ffffff', 0.22);
      c.fillRect(-78, -14, 355, 7);
      // Rear exhaust venturi cone
      poly(c, [[-90, -18], [-126, -26], [-126, 26], [-90, 18]], '#2a303c', 3.5);
      // Front IR seeker cover + cooling BCU battery cylinder
      rrect(c, 276, -24, 42, 48, 7, '#1d222c', 3.5);
      rrect(c, 180, 18, 36, 44, 6, '#3b4656', 3);
      // Folded IFF antenna grid & optical iron sight
      rrect(c, 195, -52, 44, 34, 4, '#242c38', 3);
      c.strokeStyle = '#b4c2d6';
      c.lineWidth = 2.5;
      c.strokeRect(202, -46, 30, 22);
      // Trigger gripstock
      rrect(c, 84, 16, 28, 42, 5, '#1e242e', 3);
      // Seeker nose glint
      glowAt(c, 318, 0, 38, '#ffd452', 0.55 + 0.3 * Math.sin(t * 14));
      c.restore();

      // Banking Red strike jet crossing high sky
      const jx = 840 - u * 110;
      const jy = 530 + Math.sin(u * 2.5) * 26;
      jet(s, r, jx, jy, 0.88, true, 0.72);

      // IR Seeker acquisition box & tone lock line
      const lock = clamp01(u * 1.75);
      const locked = lock > 0.9;
      const lockCol = locked ? '#ff3a3a' : '#ffd24a';
      brackets(c, jx, jy, 138 - lock * 64, lockCol, 4.5);
      if (locked) {
        ring(c, jx, jy, 44 + Math.sin(t * 18) * 6, '#ff3a3a', 0.85, 3);
        glowAt(c, jx, jy, 90, '#ff4040', 0.35);
      }
      c.strokeStyle = withAlpha(lockCol, locked ? 0.75 : 0.42);
      c.setLineDash([16, 12]);
      c.lineDashOffset = -t * 70;
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(324 + Math.cos(-0.56) * 318, 1294 + Math.sin(-0.56) * 318);
      c.lineTo(jx, jy);
      c.stroke();
      c.setLineDash([]);
      break;
    }
    case 'BLACKHAWK_FAST_ROPE': {
      backdrop(s, 0.62);
      skyline(s, 1480, 0.48, '#161f33');

      // 2.5D steeper push-in toward contested rooftop raid
      const raidZoom = 1 + ease(u) * 0.08;
      c.save();
      c.translate(CX, 1080);
      c.scale(raidZoom, raidZoom);
      c.translate(-CX, -1080);

      // Foreground target concrete rooftop with parapet, HVAC units & enemy defenders
      rrect(c, 90, 1230, 900, 300, 6, '#2d3545', 5);
      rrect(c, 90, 1222, 900, 22, 4, '#434d60', 4);
      rrect(c, 150, 1170, 110, 56, 5, '#4c566a', 3.5);
      rrect(c, 710, 1184, 78, 42, 4, '#3d4658', 3);
      // Red rooftop defenders returning fire from parapet
      soldier(s, r, 795, 1222, 0.72, 1.2, 'rifle', true, { stance: 'fire' });
      if (u > 0.22 && Math.sin(t * 34) > 0.15) {
        muzzleFlash(c, 756, 1178, -2.15, 0.68, t, r.tracer);
      }

      const hx = CX - 50 + Math.sin(t * 1.3) * 14;
      const hy = 560 + Math.sin(t * 2.8) * 10;

      const searchAng = Math.sin(t * 1.4) * 0.2;
      c.save();
      c.translate(hx + 90, hy + 46);
      c.rotate(searchAng);
      const beam = c.createLinearGradient(0, 0, 0, 720);
      beam.addColorStop(0, 'rgba(220,242,255,0.48)');
      beam.addColorStop(0.7, 'rgba(195,230,255,0.16)');
      beam.addColorStop(1, 'rgba(195,230,255,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(-14, 0);
      c.lineTo(-220, 720);
      c.lineTo(220, 720);
      c.lineTo(14, 0);
      c.closePath();
      c.fill();
      c.restore();
      glowAt(c, hx + 90, hy + 46, 52, '#e6f6ff', 0.85);

      for (let i = 0; i < 8; i++) {
        const k = (t * 0.9 + i / 8) % 1;
        const dir = i % 2 === 0 ? -1 : 1;
        c.fillStyle = `rgba(175,186,204,${0.28 * (1 - k)})`;
        c.beginPath();
        c.ellipse(hx + dir * (40 + k * 340), 1226 - k * 24, 46 + k * 60, 14 + k * 14, 0, 0, Math.PI * 2);
        c.fill();
      }

      for (let i = 0; i < 2; i++) {
        const rx = hx - 30 + i * 86;
        const sway = Math.sin(t * 4.5 + i * 1.8) * 9;
        c.strokeStyle = styleInk();
        c.lineWidth = 9;
        c.beginPath();
        c.moveTo(rx, hy + 28);
        c.quadraticCurveTo(rx + sway, (hy + 1230) / 2, rx + sway * 0.6, 1230);
        c.stroke();
        c.strokeStyle = '#d4c9a8';
        c.lineWidth = 4.5;
        c.stroke();

        const pSlide = (u * 1.25 + i * 0.45) % 1;
        const sy = hy + 110 + pSlide * (1215 - hy - 110);
        const sx = rx + sway * Math.sin(pSlide * Math.PI) * 0.65;
        soldier(s, b, sx, sy, 0.78, i + 0.5, 'rifle', false, { stance: 'fire' });
        if (u > 0.35 && Math.sin(t * 26 + i * 2) > 0.35) {
          muzzleFlash(c, sx + 34, sy - 48, 0.42, 0.62, t, b.tracer);
        }
      }

      // Weapon-originated crossfire tracers strictly during active firing phases
      if (u > 0.22) {
        const dp = (t * 3.4) % 1;
        c.strokeStyle = withAlpha(r.tracer, 0.88);
        c.lineWidth = 3.4;
        c.beginPath();
        c.moveTo(lerp(756, hx + 20, Math.max(0, dp - 0.14)), lerp(1178, hy + 48, Math.max(0, dp - 0.14)));
        c.lineTo(lerp(756, hx + 20, dp), lerp(1178, hy + 48, dp));
        c.stroke();
      }
      if (u > 0.35) {
        for (let i = 0; i < 2; i++) {
          const rx0 = hx - 30 + i * 86;
          const pSlide = (u * 1.25 + i * 0.45) % 1;
          const sy0 = hy + 110 + pSlide * (1215 - hy - 110) - 48;
          const fp = (t * 3.8 + i * 0.41) % 1;
          c.strokeStyle = withAlpha(b.tracer, 0.88);
          c.lineWidth = 3.2;
          c.beginPath();
          c.moveTo(lerp(rx0 + 34, 770, Math.max(0, fp - 0.14)), lerp(sy0, 1184, Math.max(0, fp - 0.14)));
          c.lineTo(lerp(rx0 + 34, 770, fp), lerp(sy0, 1184, fp));
          c.stroke();
        }
      }
      heli(s, b, hx, hy, 1.85, false);
      c.restore();
      break;
    }
    case 'FPS_BREACH_3D': {
      // Tactical NVG corridor breach in 2D mode (never blank sky)
      const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
      bg.addColorStop(0, '#040a07');
      bg.addColorStop(0.55, '#0b1b12');
      bg.addColorStop(1, '#040806');
      c.fillStyle = bg;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      // Perspective corridor walls, ceiling, and concrete floor
      poly(c, [[0, 0], [340, 520], [340, 1220], [0, 1580]], '#102418', 3.5);
      poly(c, [[SCENE_W, 0], [740, 520], [740, 1220], [SCENE_W, 1580]], '#0e2016', 3.5);
      poly(c, [[0, 1580], [340, 1220], [740, 1220], [SCENE_W, 1580], [SCENE_W, SCENE_H], [0, SCENE_H]], '#162d1f', 3);
      // Blasted breach doorway at far center
      rrect(c, 420, 660, 240, 560, 6, '#050b07', 5);
      const blast = Math.max(0, 1 - Math.abs(u - 0.32) * 5.2);
      glowAt(c, 540, 940, 260 + blast * 220, blast > 0.2 ? '#fbbf24' : '#4ade80', 0.36 + blast * 0.5);
      // Advancing tactical breachers anchored via drawGrounded
      const step = Math.sin(t * 7.5) * 6;
      for (const [ox, flip, sc] of [[310, false, 1.12], [770, true, 1.06]] as const) {
        drawGrounded(c, ox, 1390 + step, (g) => {
          poly(g, [[-48, -280], [48, -280], [64, -130], [42, 0], [10, 0], [4, -105], [-8, -105], [-16, 0], [-48, 0], [-62, -135]], '#1d3b29', 4);
          g.fillStyle = '#2b523a';
          g.beginPath();
          g.arc(0, -318, 38, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = INK;
          g.lineWidth = 4;
          g.stroke();
          // Rifle + dual NVG goggles glow
          rrect(g, 18, -238, 126, 20, 4, '#0c1811', 3);
          g.fillStyle = '#54ff7e';
          g.fillRect(10, -326, 18, 8);
          // IR laser sight toward breach doorway
          g.strokeStyle = 'rgba(84, 255, 126, 0.72)';
          g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(142, -228);
          g.lineTo(290, -295 + Math.sin(t * 3.1) * 18);
          g.stroke();
        }, { scale: sc, flipX: flip, shadowRx: 78, shadowRy: 18, shadowAlpha: 0.6 });
      }
      // Subtle NVG reticle & scanlines
      brackets(c, 540, 940, 88, 'rgba(84,255,126,0.75)', 3);
      c.fillStyle = 'rgba(0,0,0,0.16)';
      for (let sy = 0; sy < SCENE_H; sy += 6) {
        c.fillRect(0, sy, SCENE_W, 2);
      }
      break;
    }
    default: {
      backdrop(s, 0.6);
      skyline(s, 1320, 0.22, '#131b2b');
      ground(s, 1320, -0.14);
      roadBand(s, 1308, 175);
      // Grounded urban overwatch patrol fallback so no variant renders empty sky
      const px = 380 + u * 85;
      ifv(s, b, px, 1350, 0.96, false, false);
      drawGrounded(c, 730, 1410, (g) => {
        poly(g, [[-26, -155], [26, -155], [34, -72], [22, 0], [4, 0], [0, -58], [-4, -58], [-10, 0], [-26, 0], [-34, -72]], b.primary, 3.5);
        g.fillStyle = b.armor;
        g.beginPath();
        g.arc(0, -176, 20, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.stroke();
      }, { flipX: true, shadowRx: 44, shadowRy: 11, shadowAlpha: 0.52 });
      brackets(c, px + 60, 1290, 68, b.highlight, 3);
    }
  }
}

// ───────────────────────── 5. CYBER / ECONOMY ─────────────────────────

function cyber(s: S) {
  const { c, t, u, b, r, p } = s;
  switch (p.variant) {
    case 'SUBSEA_CABLE_SEVER': {
      backdrop(s, 0.5);
      // Deep abyssal ocean gradient
      const ocean = c.createLinearGradient(0, 0, 0, SCENE_H);
      ocean.addColorStop(0, '#041426');
      ocean.addColorStop(0.6, '#07223a');
      ocean.addColorStop(1, '#04101c');
      c.fillStyle = ocean;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Volumetric abyssal blue light shafts from surface
      for (let i = 0; i < 4; i++) {
        const sx = 140 + i * 260 + Math.sin(t * 0.5 + i) * 35;
        const shaft = c.createLinearGradient(sx, 0, sx + 90, 1280);
        shaft.addColorStop(0, 'rgba(90,190,255,0.14)');
        shaft.addColorStop(1, 'rgba(90,190,255,0)');
        c.fillStyle = shaft;
        poly(c, [[sx - 40, 0], [sx + 70, 0], [sx + 210, 1280], [sx + 10, 1280]], 'rgba(0,0,0,0)', 0);
        c.fill();
      }

      // Distant seabed ridges & foreground silty ocean floor
      mountains(s, 1260, '#0b2944', 170, 8.2);
      c.fillStyle = '#061a2d';
      c.fillRect(0, 1240, SCENE_W, 680);

      const cut = u > 0.55;
      const cutAge = cut ? (u - 0.55) / 0.45 : 0;

      c.save();

      // Armored trans-oceanic fiber-optic trunk cable with cast shadow on seabed
      const drawCableSeg = (x1: number, x2: number, sag: number) => {
        // Seabed shadow
        c.strokeStyle = 'rgba(0,0,0,0.45)';
        c.lineWidth = 26;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x1, 1208);
        c.quadraticCurveTo((x1 + x2) / 2, 1208 + sag, x2, 1208);
        c.stroke();
        // Heavy ink jacket
        c.strokeStyle = INK;
        c.lineWidth = 26;
        c.beginPath();
        c.moveTo(x1, 1185);
        c.quadraticCurveTo((x1 + x2) / 2, 1185 + sag, x2, 1185);
        c.stroke();
        // Braided steel armor sheathing
        c.strokeStyle = '#7c8a9e';
        c.lineWidth = 14;
        c.stroke();
        // Top rim sheen
        c.strokeStyle = 'rgba(200,232,255,0.45)';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x1, 1180);
        c.quadraticCurveTo((x1 + x2) / 2, 1180 + sag, x2, 1180);
        c.stroke();
      };

      if (!cut) {
        drawCableSeg(-20, 1100, 56);
      } else {
        drawCableSeg(-20, 494, 48);
        drawCableSeg(586, 1100, 48);
      }

      // Pulsing cyan/red fiber data light packets
      for (let i = 0; i < 7; i++) {
        const k = (t * 0.65 + i / 7) % 1;
        const x = -20 + k * (cut ? 500 : 1120);
        const y = 1185 + Math.sin(k * Math.PI) * (cut ? 24 : 28);
        glowAt(c, x, y, 28, cut ? r.tracer : b.tracer, 0.9);
      }

      // Tethered subsea sabotage ROV with twin LED floodlights & hydraulic shears
      const rx = cut ? 540 : 395 + ease(u / 0.55) * 145;
      const ry = 1020 + Math.sin(t * 2.4) * 10;

      // Tether umbilical cable rising into abyss
      c.strokeStyle = INK;
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(rx, ry - 48);
      c.quadraticCurveTo(rx - 30, 760, rx + 10, 320);
      c.stroke();
      c.strokeStyle = '#d4b44a';
      c.lineWidth = 3.5;
      c.stroke();

      // ROV twin floodlight cones
      const flood = c.createLinearGradient(rx, ry + 20, rx, 1240);
      flood.addColorStop(0, 'rgba(210,245,255,0.42)');
      flood.addColorStop(1, 'rgba(130,220,255,0)');
      c.fillStyle = flood;
      poly(c, [[rx - 62, ry + 34], [rx + 62, ry + 34], [rx + 180, 1240], [rx - 180, 1240]], 'rgba(0,0,0,0)', 0);
      c.fill();

      // ROV chassis
      c.save();
      c.translate(rx, ry);
      // Articulated hydraulic shear arm reaching down to cable
      c.strokeStyle = INK;
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(0, 38);
      c.lineTo(0, 134);
      c.stroke();
      c.strokeStyle = '#9aa6b8';
      c.lineWidth = 7;
      c.stroke();
      // Shear jaws snapping shut on cut
      const jawOpen = cut ? 0.06 : 0.42 - u * 0.25;
      for (const dir of [-1, 1]) {
        c.save();
        c.translate(0, 132);
        c.rotate(dir * jawOpen);
        poly(c, [[0, 0], [dir * 16, 36], [0, 44]], '#e4eaf2', 3);
        c.restore();
      }
      // ROV buoyancy hull, thruster shrouds & rim highlight
      rrect(c, -96, -50, 192, 92, 22, r.armor, 4.5);
      rrect(c, -86, -42, 172, 26, 10, r.armorHighlight, 2.5);
      rrect(c, -112, -16, 24, 42, 6, '#242c38', 3);
      rrect(c, 88, -16, 24, 42, 6, '#242c38', 3);
      // Twin LED headlights
      glowAt(c, -56, 32, 34, '#d8f4ff', 0.9);
      glowAt(c, 56, 32, 34, '#d8f4ff', 0.9);
      c.restore();

      // Electric arc flash, sparks & sediment plume when cable snaps
      if (cut) {
        const arc = Math.max(0.25, 1 - cutAge * 0.9);
        glowAt(c, 540, 1185, 190 * arc, '#8ee8ff', 0.85 * arc);
        glowAt(c, 540, 1185, 95 * arc, '#ffe47a', 0.9 * arc);
        sparks(c, 540, 1185, t, 18, '#ffe690');
        // Rising bubbles & disturbed seabed silt
        for (let i = 0; i < 12; i++) {
          const bk = (t * 0.8 + i / 12) % 1;
          c.fillStyle = `rgba(180,235,255,${0.55 * (1 - bk)})`;
          c.beginPath();
          c.arc(540 + Math.sin(i * 3.1 + t * 3) * 46, 1180 - bk * 340, 4 + (i % 4) * 2.5, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
      break;
    }
    case 'TICKER_FLASH_CRASH': {
      backdrop(s, 0.5);
      // Financial war-room glass screen backdrop
      const bg = c.createLinearGradient(0, 0, 0, SCENE_H);
      bg.addColorStop(0, '#070d1a');
      bg.addColorStop(0.55, '#0d1729');
      bg.addColorStop(1, '#070b14');
      c.fillStyle = bg;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      const crashPhase = clamp01((u - 0.45) / 0.55);

      // Ambient crimson crash wash spilling across glass panel
      if (crashPhase > 0) {
        glowAt(c, CX, 840, 560, '#ff2640', 0.24 * crashPhase);
      }

      c.save();

      // Framed glass financial terminal board
      rrect(c, 74, 470, 932, 720, 16, 'rgba(13,22,38,0.92)', 4.5);
      c.strokeStyle = 'rgba(140,200,255,0.22)';
      c.lineWidth = 2;
      c.strokeRect(86, 482, 908, 696);

      // Subtle terminal grid
      c.strokeStyle = 'rgba(130,190,255,0.09)';
      c.lineWidth = 1.5;
      for (let i = 0; i <= 6; i++) {
        const gy = 530 + i * 82;
        c.beginPath();
        c.moveTo(190, gy);
        c.lineTo(890, gy);
        c.stroke();
      }
      for (let i = 0; i <= 10; i++) {
        const gx = 190 + i * 70;
        c.beginPath();
        c.moveTo(gx, 530);
        c.lineTo(gx, 1022);
        c.stroke();
      }

      // Flanked faction flags
      drawMountedFlag(c, b, 134, 740, 62, t, { mount: 'pole', staffHeight: 205, side: 'blue' });
      drawMountedFlag(c, r, 946, 740, 62, t, { mount: 'pole', staffHeight: 205, flip: true, side: 'red' });

      // Glowing candlestick series + volume histogram bars
      const N = 24;
      const shown = Math.floor(N * clamp01(u * 1.2 + 0.14));
      let prev = 635;
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < shown; i++) {
        const crash = i > 12;
        const ny = Math.min(995, crash ? prev + 36 + (i % 3) * 14 : prev + Math.sin(i * 1.7) * 28 - 5);
        const x = 212 + i * 28;
        const up = ny < prev;
        const col = up ? '#2ee59d' : '#ff3d54';
        pts.push([x, ny]);
        // Volume bar at bottom of chart
        const volH = crash ? 54 + (i % 4) * 24 : 18 + (i % 3) * 12;
        c.fillStyle = withAlpha(col, 0.25);
        c.fillRect(x - 9, 1020 - volH, 18, volH);
        // Candle wick & body
        c.strokeStyle = col;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x, Math.min(prev, ny) - 14);
        c.lineTo(x, Math.max(prev, ny) + 14);
        c.stroke();
        c.fillStyle = col;
        c.fillRect(x - 8, Math.min(prev, ny), 16, Math.max(5, Math.abs(ny - prev)));
        prev = ny;
      }

      // Glowing moving-average crash curve overlay
      if (pts.length > 1) {
        c.strokeStyle = crashPhase > 0.15 ? '#ff5568' : '#64f0b8';
        c.lineWidth = 4;
        c.beginPath();
        pts.forEach(([px, py], idx) => (idx === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
        c.stroke();
        const [lx, ly] = pts[pts.length - 1];
        glowAt(c, lx, ly, 54, crashPhase > 0.15 ? '#ff354a' : '#2ee59d', 0.85);
      }

      // Big headline % readout
      const isDown = u > 0.48;
      c.fillStyle = isDown ? '#ff465a' : '#2ee59d';
      c.font = '800 94px "Barlow Condensed", sans-serif';
      c.textAlign = 'center';
      c.fillText(isDown ? '▼ −' + Math.floor(u * 38) + '%' : '▲ +0.4%', CX, 1138);
      c.textAlign = 'left';

      // Crisp scrolling commodity ticker tape
      rrect(c, 84, 1206, 912, 52, 8, '#10192b', 3.5);
      c.save();
      c.beginPath();
      c.rect(90, 1210, 900, 44);
      c.clip();
      c.fillStyle = 'rgba(232,244,255,0.92)';
      c.font = '700 26px "JetBrains Mono", monospace';
      const ticker = 'OIL 91.4 ▼   LNG 22.8 ▼   CHIPS 4012 ▼   GOLD 2411 ▲   ';
      const tw = c.measureText(ticker).width;
      const off = (t * 155) % tw;
      c.fillText(ticker + ticker, 94 - off, 1241);
      c.restore();

      c.restore();
      break;
    }
    case 'GPS_SPOOF_DRIFT': {
      backdrop(s, 0.5);
      // Maritime tactical chart backdrop
      const bg = c.createRadialGradient(CX, 840, 100, CX, 840, 820);
      bg.addColorStop(0, '#10314e');
      bg.addColorStop(1, '#071726');
      c.fillStyle = bg;
      c.fillRect(0, 0, SCENE_W, SCENE_H);

      // Glowing nautical lat/lon grid & range rings
      c.strokeStyle = 'rgba(110,195,255,0.16)';
      c.lineWidth = 2;
      for (let i = 0; i <= 10; i++) {
        c.beginPath();
        c.moveTo(90 + i * 90, 420);
        c.lineTo(90 + i * 90, 1280);
        c.moveTo(90, 420 + i * 86);
        c.lineTo(990, 420 + i * 86);
        c.stroke();
      }
      ring(c, CX, 850, 220, '#6dc6ff', 0.18, 2);
      ring(c, CX, 850, 390, '#6dc6ff', 0.12, 2);

      // Orbiting Blue (true GPS) and Red (spoofing) satellites overhead
      const bxSat = 825 + Math.sin(t * 0.9) * 14;
      const rxSat = 245 + Math.cos(t * 0.9) * 14;
      satellite(s, b, bxSat, 330, 0.58, 0.28);
      satellite(s, r, rxSat, 350, 0.58, -0.28);

      // True GNSS beam vs Red spoofing interference wave pulses
      const d = clamp01(u * 1.2);
      const tx = 180 + d * 680;
      const ty = 1170 - d * 540;
      const sx = tx + d * 145;
      const sy = ty + d * 195;

      c.strokeStyle = withAlpha(b.tracer, 0.25);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(bxSat, 355);
      c.lineTo(tx, ty);
      c.stroke();

      for (let i = 0; i < 4; i++) {
        const pk = (t * 0.9 + i / 4) % 1;
        ring(c, rxSat, 375, 24 + pk * 240, r.tracer, 0.65 * (1 - pk), 3.5);
      }
      c.strokeStyle = withAlpha(r.tracer, 0.45);
      c.setLineDash([10, 8]);
      c.lineDashOffset = -t * 60;
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(rxSat, 375);
      c.lineTo(sx, sy);
      c.stroke();
      c.setLineDash([]);

      // Dashed intended true course
      c.setLineDash([18, 12]);
      c.strokeStyle = '#92d6ff';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(180, 1170);
      c.lineTo(860, 630);
      c.stroke();
      c.setLineDash([]);

      // Curving crimson spoofed drift track pulling Blue vessel off-course
      c.strokeStyle = withAlpha(r.primary, 0.92);
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(180, 1170);
      c.quadraticCurveTo(180 + (sx - 180) * 0.45, 1170 - (1170 - sy) * 0.65, sx, sy);
      c.stroke();

      // Ghost true-position waypoint marker
      ring(c, tx, ty, 28 + Math.sin(t * 6) * 5, '#b8e6ff', 0.75, 3);

      // Drifting Blue vessel with warning glow
      glowAt(c, sx, sy, 85, r.tracer, 0.32);
      ship(s, b, sx, sy, 0.44, false);
      break;
    }
    case 'AIR_RAID_SIREN_SPIN': {
      backdrop(s, 0.66);
      clouds(s, 420, 5, 0.16);
      // Sweeping anti-aircraft searchlights in dusk/storm sky
      for (const [bx, phase] of [[180, 0], [880, 2.2]] as const) {
        const ang = Math.sin(t * 0.8 + phase) * 0.42;
        c.save();
        c.translate(bx, 1480);
        c.rotate(ang);
        const lg = c.createLinearGradient(0, 0, 0, -1250);
        lg.addColorStop(0, 'rgba(215,235,255,0.28)');
        lg.addColorStop(1, 'rgba(215,235,255,0)');
        c.fillStyle = lg;
        poly(c, [[-18, 0], [-140, -1250], [140, -1250], [18, 0]], 'rgba(0,0,0,0)', 0);
        c.fill();
        c.restore();
      }

      skyline(s, 1500, 0.38, '#231b30');

      // Heavy steel lattice siren tower with bolted catwalk
      c.strokeStyle = INK;
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(CX - 54, 1500);
      c.lineTo(CX - 16, 860);
      c.moveTo(CX + 54, 1500);
      c.lineTo(CX + 16, 860);
      c.stroke();
      c.strokeStyle = '#7e889b';
      c.lineWidth = 7;
      c.stroke();
      for (let y = 940; y <= 1420; y += 96) {
        const w = 18 + ((y - 860) / 640) * 34;
        c.strokeStyle = INK;
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(CX - w, y);
        c.lineTo(CX + w, y);
        c.stroke();
      }
      rrect(c, CX - 56, 854, 112, 18, 4, '#555e6e', 3.5);

      // Rotating dual-horn civil defense siren head with rim highlight
      const a = t * 3.4;
      const pulse = 0.5 + 0.5 * Math.sin(t * 8);
      glowAt(c, CX, 804, 300, '#ff3a3a', 0.24 + pulse * 0.22);

      // Pulsing acoustic shockwave arcs
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.95 + i / 6) % 1;
        c.strokeStyle = withAlpha(i % 2 === 0 ? '#ffd24a' : '#ff5548', 0.78 * (1 - k));
        c.lineWidth = 6 * (1 - k * 0.4);
        c.beginPath();
        c.arc(CX, 804, 125 + k * 390, -0.85, 0.85);
        c.stroke();
        c.beginPath();
        c.arc(CX, 804, 125 + k * 390, Math.PI - 0.85, Math.PI + 0.85);
        c.stroke();
      }

      c.save();
      c.translate(CX, 804);
      c.rotate(Math.sin(a) * 0.58);
      // Left & right flared acoustic horns
      poly(c, [[-86, -34], [-174, -68], [-174, 68], [-86, 34]], shadeHex(r.armor, -0.1), 4);
      poly(c, [[86, -34], [174, -68], [174, 68], [86, 34]], r.armor, 4);
      // Central motor housing
      rrect(c, -92, -38, 184, 76, 18, r.armorHighlight, 4.5);
      // Specular rim & bolt line
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.fillRect(-76, -32, 152, 8);
      // Top red strobe beacon
      rrect(c, -16, -62, 32, 24, 6, pulse > 0.5 ? '#ff4242' : '#702020', 3);
      if (pulse > 0.5) glowAt(c, 0, -52, 72, '#ff3535', 0.85);
      c.restore();
      break;
    }
    default: {
      backdrop(s, 0.6);
      // Command console / cyber-signal fallback so no cyber/media variant renders blank sky
      rrect(c, 92, 420, 896, 660, 16, '#0b1220', 4.5);
      c.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      c.lineWidth = 2;
      for (let gx = 152; gx < 960; gx += 80) {
        c.beginPath();
        c.moveTo(gx, 460);
        c.lineTo(gx, 1040);
        c.stroke();
      }
      for (let gy = 500; gy < 1040; gy += 80) {
        c.beginPath();
        c.moveTo(132, gy);
        c.lineTo(948, gy);
        c.stroke();
      }
      // Animated telemetry trace
      c.strokeStyle = b.highlight;
      c.lineWidth = 4.5;
      c.beginPath();
      for (let x = 140; x <= 940; x += 20) {
        const y = 760 + Math.sin(x * 0.018 - t * 4.5) * 95 * (0.55 + 0.45 * Math.cos(x * 0.007 + t));
        if (x === 140) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
      ring(c, CX, 760, 120 + (t * 90) % 140, r.tracer, 0.5, 3);
      ground(s, 1260, -0.2);
      rrect(c, 160, 1140, 760, 150, 12, '#141e30', 4);
      break;
    }
  }
}

// ───────────────────────── 6. MARCHING COLUMNS ─────────────────────────

function marching(s: S) {
  const { c, t, u, b, r, p } = s;
  const isArmor = p.variant !== 'INFANTRY_BATTALION_MARCH';

  c.save();
  backdrop(s, 0.62);
  clouds(s, 330, 5, 0.18);
  parallaxMidground25D(s, 1015, { samSilhouettes: false, smokePlumes: 3, shiftDir: -1 });
  mountains(s, 1015, shadeHex(LIGHTS[p.light].ground, -0.22), 235, 2.4, true);
  ground(s, 1015, 0);

  if (!isArmor) {
    // 2.5D converging perspective military avenue with synchronized 58-soldier battalion (ZERO gunfire)
    const vpX = CX;
    const roadTopY = 1015;
    const roadBotY = 1525;
    poly(
      c,
      [[vpX - 115, roadTopY], [vpX + 115, roadTopY], [vpX + 540, roadBotY], [vpX - 540, roadBotY]],
      s.stylePreset === 'BLOOD_DRAGON_NEON' ? '#140633' : '#2d333d',
      3,
    );

    const marchFreq = s.era === 'WWI' ? 4.4 : s.era === 'WWII' ? 6.0 : 7.2;
    const eraSpeed = s.era === 'WWI' ? 0.5 : s.era === 'WWII' ? 0.76 : 1.0;

    // 5 staggered depth rows x 11-12 soldiers = 58 synchronized troops (shared cadence, zero gunfire)
    const ranks = [
      { depth: 0.12, k: 0.44, y: 1055, count: 12 },
      { depth: 0.30, k: 0.58, y: 1118, count: 12 },
      { depth: 0.52, k: 0.75, y: 1196, count: 12 },
      { depth: 0.76, k: 0.96, y: 1295, count: 11 },
      { depth: 1.00, k: 1.20, y: 1410, count: 11 },
    ];
    ranks.forEach((rank, ri) => {
      const spread = lerp(34, 82, rank.depth);
      const depthTintAlpha = (1 - rank.depth) * 0.52;
      const syncCadencePhase = t * marchFreq + ri * 0.15;
      const forwardShift = ((t * 42 * eraSpeed) % 36) * rank.depth;
      for (let i = 0; i < rank.count; i++) {
        const offsetIdx = i - (rank.count - 1) / 2;
        const staggerX = (ri % 2 === 0 ? 1 : -1) * spread * 0.22;
        const sx = vpX + offsetIdx * spread + staggerX;
        const sy = rank.y + forwardShift;
        if (i % 3 === 0) {
          dust(c, sx - 12 * rank.k, sy + 6, rank.k * 0.42, 2);
        }
        const carryMode = ri === 3 && i === 5 ? 'flag' : 'port_arms';
        soldier(s, b, sx, sy, rank.k, i * 0.2, carryMode, false, {
          noFire: true,
          syncCadencePhase,
          depthTintAlpha,
        });
      }
    });
  } else {
    const eraSpeed = s.era === 'WWI' ? 0.44 : s.era === 'WWII' ? 0.74 : 1.0;
    roadBand(s, 1090, 210);
    for (let i = 0; i < 3; i++) {
      tank(s, r, 890 - i * 128, 1022, 0.34, true, 0, i === 0);
    }
    for (let i = 0; i < 4; i++) {
      const k = 0.54 + i * 0.19;
      const x = ((u * 520 * eraSpeed + 90 + i * 240) % 1340) - 120;
      const y = 1095 + i * 58;
      dust(c, x - 145 * k, y + 16 * k, k * 1.1, 6);
      tank(s, b, x, y, k * 1.22, false, Math.sin(t * 1.4 + i) * 0.05, true);
    }
  }

  if (!isArmor) {
    // Synchronized battalion march column — no redundant corner battle flags
    c.restore();
    return;
  }
  drawMountedFlag(c, b, 92, 1068, 60, t, { mount: 'pole', staffHeight: 240, side: 'blue' });
  drawMountedFlag(c, r, 988, 1068, 60, t, { mount: 'pole', staffHeight: 240, flip: true, side: 'red' });
  c.restore();
}

// ───────────────────────── 7. BORDER / FLAG ─────────────────────────

function borderFlag(s: S) {
  const { c, t, u, b, r, p } = s;
  const isSilo = p.variant === 'SILO_HATCH_UNSEAL';
  const open = ease(clamp01(u * 1.45));

  c.save();

  if (isSilo && s.era === 'MODERN') {
    const comb = resolveAttackerDefender(b, r, s.attackerSide ?? 'B', s.coalitionA, s.coalitionB);
    const launchTheme = comb.attackerTheme;
    const origIso = comb.attackerCodes[0] || launchTheme.id || 'KP';
    const origPack = getCountryAssetPack(origIso);
    const cityLabel = getCoalitionLandmarkLabel(comb.attackerCodes) || origPack?.name?.toUpperCase() || launchTheme.name.toUpperCase();

    // Moody dusk/midnight alpine silo sky gradient (replaces bright/brown pyramid desert completely)
    const skyG = c.createLinearGradient(0, 0, 0, 1185);
    skyG.addColorStop(0, '#070b14');
    skyG.addColorStop(0.42, '#101829');
    skyG.addColorStop(0.76, '#1f2338');
    skyG.addColorStop(0.94, '#592e28');
    skyG.addColorStop(1, '#7c3f26');
    c.fillStyle = skyG;
    c.fillRect(0, 0, SCENE_W, 1220);

    // Crisp cold-night stars in upper sky
    for (let st = 0; st < 56; st++) {
      const sx = (st * 197 + 41) % SCENE_W;
      const sy = (st * 149 + 29) % 690;
      const tw = 0.35 + 0.55 * Math.sin(t * 2.1 + st * 1.3);
      c.fillStyle = st % 5 === 0 ? '#bae6fd' : '#f8fafc';
      c.globalAlpha = tw * 0.72;
      c.fillRect(sx, sy, st % 7 === 0 ? 3 : 2, st % 7 === 0 ? 3 : 2);
    }
    c.globalAlpha = 1;

    // Backlit horizon rim bloom & dramatic Borderlands dark ink mountain ridges
    glowAt(c, CX, 1135, 620, '#f97316', 0.24 + 0.14 * open);
    clouds(s, 360, 4, 0.12);
    mountains(s, 1130, '#182235', 270, 3.8, true);
    mountains(s, 1185, '#0c121e', 180, 6.2, false);

    // Concrete plateau terrace (cool slate concrete deck instead of yellow desert floor)
    const platG = c.createLinearGradient(0, 1175, 0, SCENE_H);
    platG.addColorStop(0, '#222936');
    platG.addColorStop(0.35, '#151a24');
    platG.addColorStop(1, '#090c12');
    c.fillStyle = platG;
    c.fillRect(0, 1175, SCENE_W, SCENE_H - 1175);

    // Distant perimeter watchtower silhouettes flanking the launch ridge
    for (const tx of [125, 955]) {
      poly(c, [[tx - 16, 1178], [tx - 9, 1072], [tx + 9, 1072], [tx + 16, 1178]], '#0d131f', 2.5);
      rrect(c, tx - 14, 1054, 28, 18, 2, '#172030', 2.2);
      glowAt(c, tx, 1062, 42, '#fb923c', 0.35);
    }

    // Reinforced blast-hardened concrete missile silo apron with Borderlands cel ink & hazard stripes
    poly(c, [[190, 1185], [890, 1185], [990, 1360], [90, 1360]], '#3b4352', 5);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.fillRect(210, 1188, 660, 10);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 === 0 ? '#eab308' : '#181c24';
      c.fillRect(195 + i * 69, 1334, 69, 18);
    }

    // Deep dark silo shaft mouth & fiery backlit ignition glow
    c.fillStyle = '#070a10';
    c.beginPath();
    c.ellipse(CX, 1252, 180, 46, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 5.5;
    c.stroke();
    glowAt(c, CX, 1246, 265, '#ff6b2c', 0.42 + 0.52 * open);

    // Dual massive armored concrete-and-steel blast doors parting left & right on rails
    const doorShift = open * 172;
    for (const dir of [-1, 1]) {
      const dx = dir < 0 ? CX - 188 - doorShift : CX + 6 + doorShift;
      rrect(c, dx, 1208, 182, 40, 5, '#5b6575', 4.5);
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fillRect(dx + 8, 1212, 166, 7);
      // Heavy steel hinge ribs & warning bar
      c.fillStyle = '#1f2937';
      c.fillRect(dx + 14, 1222, 154, 6);
      c.fillStyle = '#eab308';
      c.fillRect(dir < 0 ? dx + 152 : dx + 12, 1214, 18, 28);
    }

    // Warning strobe bollards flanking silo collar
    const warnOn = Math.sin(t * 10) > 0;
    for (const bx of [CX - 235, CX + 235]) {
      rrect(c, bx - 13, 1208, 26, 40, 4, '#1e2532', 3);
      c.fillStyle = warnOn ? '#fb923c' : '#6c3410';
      c.beginPath();
      c.arc(bx, 1202, 10, 0, Math.PI * 2);
      c.fill();
      if (warnOn) glowAt(c, bx, 1202, 85, '#ff8a24', 0.78);
    }

    // Tall, slender multi-stage ICBM rising out of grounded silo aperture with retracting gantry clamps
    const clampOpen = springEase(clamp01((u - 0.14) / 0.36));
    c.save();
    c.beginPath();
    c.rect(CX - 180, 340, 360, 912);
    c.clip();
    const my = 1235 - open * 555;
    if (open > 0.16) {
      glowAt(c, CX, 1238, 185, '#ffae42', 0.9 * open);
      glowAt(c, CX, my + 490, 120, '#ffd875', 0.7 * open);
    }
    // Flared rocket nozzle bell & fiery exhaust core at ICBM base
    const hyperRig =
      s.stylePreset !== 'BLOOD_DRAGON_NEON' && s.stylePreset !== 'FLIR_RECON'
        ? getHypersonicRigImages()
        : null;
    if (!hyperRig) {
      poly(c, [[CX - 26, my + 432], [CX + 26, my + 432], [CX + 40, my + 480], [CX - 40, my + 480]], '#293242', 4);
    }
    if (open > 0.18) {
      const jetLen = 90 + open * 170 + Math.sin(t * 36) * 18;
      const flamG = c.createLinearGradient(0, my + 478, 0, my + 478 + jetLen);
      flamG.addColorStop(0, '#fff7d6');
      flamG.addColorStop(0.35, '#fbbf24');
      flamG.addColorStop(0.75, '#f97316');
      flamG.addColorStop(1, 'rgba(234,88,12,0)');
      c.fillStyle = flamG;
      c.beginPath();
      c.moveTo(CX - 34, my + 478);
      c.quadraticCurveTo(CX - 46, my + 478 + jetLen * 0.45, CX, my + 478 + jetLen);
      c.quadraticCurveTo(CX + 46, my + 478 + jetLen * 0.45, CX + 34, my + 478);
      c.closePath();
      c.fill();
    }

    if (hyperRig) {
      const boostW = 440;
      const boostH = boostW * (250 / 900);
      const warW = 328;
      const warH = warW * (256 / 900);
      c.save();
      c.translate(CX, my + 480);
      c.rotate(-Math.PI / 2);
      c.drawImage(hyperRig.booster, 0, -boostH * 0.5, boostW, boostH);
      c.drawImage(hyperRig.warhead, boostW - 18, -warH * 0.5, warW, warH);
      c.restore();
    } else {
      // Multi-layer cylindrical gradient fuselage (78 x 510 px)
      const bodyGrad = c.createLinearGradient(CX - 39, 0, CX + 39, 0);
      bodyGrad.addColorStop(0, '#64748b');
      bodyGrad.addColorStop(0.24, '#e2e8f0');
      bodyGrad.addColorStop(0.38, '#ffffff');
      bodyGrad.addColorStop(0.68, '#94a3b8');
      bodyGrad.addColorStop(1, '#334155');
      c.fillStyle = bodyGrad;
      c.strokeStyle = INK;
      c.lineWidth = 4.5;
      c.beginPath();
      c.roundRect(CX - 39, my - 76, 78, 510, 10);
      c.fill();
      c.stroke();

      c.fillStyle = 'rgba(255,255,255,0.44)';
      c.fillRect(CX - 26, my - 70, 10, 496);
      c.fillStyle = 'rgba(15,23,42,0.28)';
      c.fillRect(CX + 14, my - 70, 22, 496);

      // Tapered MIRV warhead cone colored to the ACTUAL launching coalition/attacker
      const coneGrad = c.createLinearGradient(CX - 39, 0, CX + 39, 0);
      coneGrad.addColorStop(0, shadeHex(launchTheme.primary, -0.28));
      coneGrad.addColorStop(0.32, launchTheme.highlight);
      coneGrad.addColorStop(0.75, launchTheme.primary);
      coneGrad.addColorStop(1, shadeHex(launchTheme.primary, -0.38));
      c.fillStyle = coneGrad;
      c.beginPath();
      c.moveTo(CX - 39, my - 74);
      c.lineTo(CX - 8, my - 252);
      c.lineTo(CX + 8, my - 252);
      c.lineTo(CX + 39, my - 74);
      c.closePath();
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 4.5;
      c.stroke();
      poly(c, [[CX - 8, my - 252], [CX, my - 270], [CX + 8, my - 252]], '#cbd5e1', 3);

      // Interstage separation collars & tactical faction band
      for (const cy of [my + 36, my + 190, my + 332]) {
        c.fillStyle = '#1e293b';
        c.fillRect(CX - 40, cy, 80, 12);
        c.fillStyle = 'rgba(255,255,255,0.25)';
        c.fillRect(CX - 36, cy + 2, 72, 3);
      }
      c.fillStyle = launchTheme.primary;
      c.fillRect(CX - 39, my + 62, 78, 22);
    }
    c.restore();

    // Grounded retracting steel gantry / umbilical clamp arms anchored to silo collar
    for (const sideDir of [-1, 1]) {
      c.save();
      c.translate(CX + sideDir * 98, 1236);
      c.rotate(sideDir * clampOpen * 0.45);
      rrect(c, sideDir < 0 ? -18 : -6, -162, 24, 162, 4, '#334155', 3.5);
      rrect(c, sideDir < 0 ? 0 : -52, -134, 52, 16, 4, '#475569', 3);
      c.fillStyle = '#f59e0b';
      c.fillRect(sideDir < 0 ? 4 : -48, -130, 18, 5);
      c.restore();
    }

    // Dense billowing cryogenic LOX steam & launch exhaust clouds
    for (let i = 0; i < 16; i++) {
      const k = (t * 0.64 + i / 16) % 1;
      const sideDir = (i % 2 === 0 ? -1 : 1) * (36 + k * 155);
      c.fillStyle = `rgba(226,236,248,${0.56 * (1 - k) * (0.38 + open * 0.62)})`;
      c.beginPath();
      c.arc(CX + sideDir + Math.sin(i * 2.1 + t) * 24, 1244 - k * 340 * open, 32 + k * 66, 0, Math.PI * 2);
      c.fill();
    }

    // Coalition origin flags on bunker flanks + crisp origin ISO/city badge
    drawCoalitionFlagCluster(c, launchTheme, comb.attackerCodes, 148, 1256, 62, t, {
      staffHeight: 265,
      maxFlags: 4,
    });
    drawCoalitionFlagCluster(c, launchTheme, comb.attackerCodes, 932, 1256, 62, t, {
      staffHeight: 265,
      maxFlags: 4,
      flip: true,
    });

    // Origin telemetry tag on concrete parapet
    const badgeW = 390;
    const badgeX = CX - badgeW / 2;
    const badgeY = 1384;
    c.save();
    rrect(c, badgeX, badgeY, badgeW, 50, 8, 'rgba(9,13,22,0.9)', 2.5);
    c.strokeStyle = launchTheme.primary;
    c.lineWidth = 2.2;
    c.strokeRect(badgeX + 2, badgeY + 2, badgeW - 4, 46);
    drawWavingFlag(c, launchTheme, badgeX + 16, badgeY + 11, 42, 28, t);
    c.fillStyle = '#f8fafc';
    c.font = 'bold 18px ui-monospace, monospace';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(`${origIso} · ${cityLabel}`.slice(0, 30), badgeX + 70, badgeY + 25);
    c.restore();

    c.restore();
    return;
  }

  backdrop(s, 0.62);
  clouds(s, 340, 4, 0.16);
  mountains(s, 1180, shadeHex(LIGHTS[p.light].ground, -0.22), 230, 5.1, true);
  ground(s, 1180, 0);

  if (!isSilo) {
    // Demarcation border line
    c.strokeStyle = 'rgba(235,242,250,0.85)';
    c.lineWidth = 6;
    c.setLineDash([30, 22]);
    c.lineDashOffset = -t * 22;
    c.beginPath();
    c.moveTo(CX, 420);
    c.lineTo(CX, 1680);
    c.stroke();
    c.setLineDash([]);
    drawMountedFlag(c, b, 245, 1240, 90, t, { mount: 'pole', staffHeight: 360 });
    drawMountedFlag(c, r, 835, 1240, 90, t, { mount: 'pole', staffHeight: 360, flip: true });
  } else {
    const isWwi = s.era === 'WWI';
    const fireP = clamp01(u * 1.4);
    // WWII: V-2 (A4) Ballistic Rocket Launch Pad | WWI: Reinforced Heavy Siege Howitzer Emplacement
    poly(c, [[210, 1190], [870, 1190], [960, 1345], [120, 1345]], '#4a5058', 4.5);
    if (isWwi) {
      // Sandbagged siege howitzer pit & massive elevated Paris-Gun / Big Bertha barrel
      for (let sb = 0; sb < 10; sb++) {
        rrect(c, 190 + sb * 70, 1270, 74, 34, 12, '#8b7a5e', 3.4);
      }
      rrect(c, CX - 135, 1185, 270, 86, 8, '#334155', 4);
      c.save();
      c.translate(CX - 36, 1165);
      c.rotate(-0.76 - fireP * 0.14);
      const rec = fireP > 0.55 && fireP < 0.72 ? -18 : 0;
      rrect(c, -45 + rec, -26, 420, 52, 10, '#2c323b', 4.5);
      rrect(c, -70 + rec, -32, 95, 64, 8, shadeHex(b.armor, -0.2), 4);
      if (fireP > 0.55 && fireP < 0.85) {
        muzzleFlash(c, 375 + rec, 0, 0, 1.85, t, '#ff9f43');
      }
      c.restore();
      c.beginPath();
      c.arc(CX - 30, 1210, 62, 0, Math.PI * 2);
      fs(c, '#57412b', 5);
    } else {
      // Concrete V-2 blast deflector table & retracted Meillerwagen steel erector arm
      poly(c, [[CX - 140, 1228], [CX + 140, 1228], [CX + 185, 1310], [CX - 185, 1310]], '#334155', 4);
      c.save();
      c.translate(CX - 115, 1236);
      c.rotate(-0.42 * ease(clamp01(u * 2.2)));
      rrect(c, -18, -420, 28, 420, 4, '#475569', 3.8);
      c.restore();

      const liftY = 1222 - Math.pow(clamp01((u - 0.32) / 0.68), 1.65) * 560;
      if (u > 0.22) {
        glowAt(c, CX, liftY + 26, 175, '#ff8c24', 0.85);
      }
      c.save();
      c.translate(CX, liftY);
      // Iconic WWII V-2 swept cruciform tail fins + tapering black-and-white checkered body
      poly(c, [[-64, 0], [-32, -110], [32, -110], [64, 0]], '#1f2937', 3.5);
      c.beginPath();
      c.moveTo(-30, -32);
      c.quadraticCurveTo(-42, -240, 0, -455);
      c.quadraticCurveTo(42, -240, 30, -32);
      c.closePath();
      fs(c, '#e2e8f0', 4.5);
      // Checkered black A4 roll-pattern quadrants
      c.save();
      c.clip();
      c.fillStyle = '#0f172a';
      c.fillRect(-45, -180, 45, 155);
      c.fillRect(0, -330, 45, 150);
      c.fillRect(-45, -455, 45, 125);
      c.restore();
      c.restore();

      // Thick V-2 alcohol-LOX exhaust smoke rolling off blast apron
      for (let i = 0; i < 12; i++) {
        const k = (t * 0.72 + i / 12) % 1;
        const side = (i % 2 === 0 ? -1 : 1) * (42 + k * 175);
        c.fillStyle = `rgba(232,238,245,${0.55 * (1 - k)})`;
        c.beginPath();
        c.arc(CX + side, 1265 - k * 140, 32 + k * 58, 0, Math.PI * 2);
        c.fill();
      }
    }
    drawMountedFlag(c, b, 150, 1255, 76, t, { mount: 'pole', staffHeight: 300, side: 'blue' });
    drawMountedFlag(c, b, 930, 1255, 76, t, { mount: 'pole', staffHeight: 300, flip: true, side: 'blue' });
  }
  c.restore();
}

// ───────────────────────── 8. WAR ROOM / PALACE ─────────────────────────

function warRoom(s: S) {
  const { c, t, u, b, r } = s;
  const close = ease(clamp01(u * 1.38));

  c.save();

  // Heavy concrete bunker bulkhead frame
  c.fillStyle = '#0e131b';
  c.fillRect(0, 0, SCENE_W, SCENE_H);

  // Interior command hall visible through closing doors
  c.save();
  c.beginPath();
  c.rect(90, 380, 900, 960);
  c.clip();

  const hall = c.createLinearGradient(0, 380, 0, 1340);
  hall.addColorStop(0, '#141c28');
  hall.addColorStop(1, '#202938');
  c.fillStyle = hall;
  c.fillRect(90, 380, 900, 960);

  // Overhead red alert beacon light cone
  const alertPulse = 0.5 + 0.5 * Math.sin(t * 7);
  glowAt(c, CX, 415, 340, '#ff3535', 0.14 + alertPulse * 0.16);

  // Glowing holographic tactical map table
  poly(c, [[165, 1085], [915, 1085], [990, 1255], [90, 1255]], '#1d3228', 4.5);
  glowAt(c, CX, 1125, 430, '#5ef0a8', 0.25);
  c.strokeStyle = 'rgba(130,255,200,0.42)';
  c.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.moveTo(185 + i * 88, 1085);
    c.lineTo(130 + i * 102, 1255);
    c.stroke();
  }
  c.setLineDash([14, 10]);
  c.lineDashOffset = -t * 45;
  c.strokeStyle = b.highlight;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(290, 1210);
  c.lineTo(525, 1145);
  c.lineTo(710, 1122);
  c.stroke();
  c.setLineDash([]);

  drawMountedFlag(c, b, 245, 995, 70, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
  drawMountedFlag(c, b, 835, 995, 70, t, { mount: 'pole', staffHeight: 330, flip: true, side: 'blue' });

  // Live telemetry wall screens
  for (let i = 0; i < 3; i++) {
    const sx = 205 + i * 240;
    rrect(c, sx, 475, 214, 134, 8, '#0c2434', 4);
    c.strokeStyle = withAlpha(i === 1 ? b.highlight : b.tracer, 0.8);
    c.lineWidth = 3.5;
    c.beginPath();
    for (let x = 0; x < 190; x += 10) {
      c.lineTo(sx + 12 + x, 542 + Math.sin(x * 0.2 + t * 3.5 + i) * 30);
    }
    c.stroke();
  }

  // Massive riveted steel blast doors grinding shut with diagonal hazard stripes
  const dw = 450 * close;
  for (const side of [0, 1]) {
    const dx = side === 0 ? 90 : 990 - dw;
    const doorGrad = c.createLinearGradient(dx, 380, dx + dw, 380);
    doorGrad.addColorStop(0, '#3c4552');
    doorGrad.addColorStop(0.5, '#525c6c');
    doorGrad.addColorStop(1, '#2f3744');
    c.fillStyle = doorGrad;
    c.fillRect(dx, 380, dw, 960);

    // Recessed structural steel panels & rivets
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.strokeRect(dx, 380, dw, 960);
    if (dw > 40) {
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.lineWidth = 4;
      c.strokeRect(dx + 22, 420, Math.max(0, dw - 44), 390);
      c.strokeRect(dx + 22, 845, Math.max(0, dw - 44), 455);
      // Hazard chevron edge band
      const edgeX = side === 0 ? dx + dw - 34 : dx;
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 === 0 ? '#f0be38' : '#181c24';
        c.fillRect(edgeX, 380 + i * 60, 34, 60);
      }
      // Locking hydraulic bolts along seam
      c.fillStyle = '#a8b3c4';
      for (const by of [540, 860, 1140]) {
        rrect(c, side === 0 ? dx + dw - 46 : dx + 26, by, 20, 42, 4, '#929eb0', 2.5);
      }
    }
  }
  c.restore();

  // Heavy concrete door frame & top warning strobe
  c.strokeStyle = '#333b49';
  c.lineWidth = 22;
  c.strokeRect(80, 370, 920, 980);
  c.strokeStyle = INK;
  c.lineWidth = 6;
  c.strokeRect(90, 380, 900, 960);
  rrect(c, CX - 42, 324, 84, 30, 8, alertPulse > 0.5 ? '#ff4444' : '#581a1a', 3.5);
  if (alertPulse > 0.5) glowAt(c, CX, 338, 120, '#ff3535', 0.65);

  c.restore();
}

// ───────────────────────── 9. INDUSTRY / CIVILIAN ─────────────────────────

function industry(s: S) {
  const { c, t, u, b, r, p } = s;
  backdrop(s, 0.65);
  switch (p.variant) {
    case 'CLEANROOM_POWER_TRIP': {
      // Semiconductor lithography bay walls & anti-static floor
      const dark = clamp01(u * 1.45);
      const bay = c.createLinearGradient(0, 0, 0, SCENE_H);
      bay.addColorStop(0, '#d8e3ef');
      bay.addColorStop(0.7, '#c2cfde');
      bay.addColorStop(1, '#98a6b8');
      c.fillStyle = bay;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      // Perspective cleanroom floor grid
      c.fillStyle = '#aebbc9';
      c.fillRect(0, 1140, SCENE_W, 780);
      c.strokeStyle = 'rgba(40,56,78,0.22)';
      c.lineWidth = 2;
      for (let i = 0; i <= 8; i++) {
        c.beginPath();
        c.moveTo(i * 135, 1140);
        c.lineTo(CX + (i * 135 - CX) * 1.7, SCENE_H);
        c.stroke();
      }

      // Overhead ceiling light banks tripping off sequentially with spark pops
      for (let i = 0; i < 6; i++) {
        const threshold = (i + 1) / 6;
        const lit = dark < threshold;
        const tripping = Math.abs(dark - threshold) < 0.08;
        const lx = 100 + i * 152;
        rrect(c, lx, 315, 124, 32, 6, lit ? '#fffef0' : '#4a5362', 3.5);
        if (lit) {
          glowAt(c, lx + 62, 355, 150, '#eef7ff', 0.35);
        } else if (tripping) {
          sparks(c, lx + 62, 345, t, 8, '#ffe680');
        }
      }

      // EUV Lithography wafer chambers with spinning silicon wafers & status LEDs
      for (let i = 0; i < 3; i++) {
        const wx = 240 + i * 300;
        const unitLit = dark < 0.3 + i * 0.28;
        contactShadow(c, wx, 1150, 108, 22, 0.35);
        rrect(c, wx - 100, 690, 200, 455, 12, '#99a7b8', 4.5);
        rrect(c, wx - 84, 712, 168, 92, 8, '#262f3e', 3.5);
        // Illuminated silicon wafer vacuum viewport
        c.beginPath();
        c.arc(wx, 935, 68, 0, Math.PI * 2);
        fs(c, '#1e2736', 4.5);
        c.strokeStyle = unitLit ? b.tracer : '#5a242c';
        c.lineWidth = 2.5;
        for (let k = 1; k < 4; k++) {
          c.beginPath();
          c.arc(wx, 935, k * 16, 0, Math.PI * 2);
          c.stroke();
        }
        if (unitLit) glowAt(c, wx, 935, 86, b.tracer, 0.45);
        // Status strip
        rrect(c, wx - 56, 1038, 112, 16, 4, unitLit ? '#34f0a0' : '#ff3a3a', 2);
      }

      drawMountedFlag(c, b, 940, 1340, 56, t, { mount: 'pole', staffHeight: 220, flip: true, side: 'blue' });

      // Blackout curtain + pulsing red emergency backup lights
      c.fillStyle = `rgba(6,10,20,${dark * 0.78})`;
      c.fillRect(0, 0, SCENE_W, SCENE_H);
      if (dark > 0.35) {
        const em = (0.45 + 0.55 * Math.sin(t * 7)) * clamp01((dark - 0.35) * 2);
        glowAt(c, 140, 460, 240, '#ff2e2e', 0.45 * em);
        glowAt(c, 940, 460, 240, '#ff2e2e', 0.45 * em);
      }
      break;
    }
    case 'LNG_VALVE_SHUTOFF': {
      clouds(s, 360, 4, 0.16);
      mountains(s, 1180, shadeHex(LIGHTS[p.light].ground, -0.2), 180, 4.4);
      ground(s, 1180, 0);

      // Ribbed spherical cryogenic LNG storage tank on steel legs with vent steam
      for (const lx of [175, 295, 415]) {
        c.strokeStyle = INK;
        c.lineWidth = 18;
        c.beginPath();
        c.moveTo(lx, 1050);
        c.lineTo(lx, 1220);
        c.stroke();
        c.strokeStyle = '#6c7688';
        c.lineWidth = 10;
        c.stroke();
      }
      contactShadow(c, 295, 1226, 190, 30, 0.42);
      const tankGrad = c.createRadialGradient(240, 860, 30, 295, 920, 200);
      tankGrad.addColorStop(0, '#eef4fc');
      tankGrad.addColorStop(0.6, '#c6d0de');
      tankGrad.addColorStop(1, '#798598');
      c.beginPath();
      c.arc(295, 920, 194, 0, Math.PI * 2);
      c.fillStyle = tankGrad;
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.stroke();
      // Equatorial catwalk & structural rib seams
      rrect(c, 94, 910, 402, 18, 4, '#545f70', 3);

      // Heavy flanged industrial pipeline
      rrect(c, 450, 992, 540, 68, 12, '#7d889a', 5);
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.fillRect(462, 1000, 516, 12);
      for (const fx of [530, 660, 790, 920]) {
        rrect(c, fx, 982, 22, 88, 4, '#566072', 3.5);
      }

      // Valve bonnet & spinning crimson handwheel with hydraulic hiss steam
      rrect(c, 704, 938, 42, 62, 5, '#3b4352', 3.5);
      if (u < 0.85) {
        for (let i = 0; i < 6; i++) {
          const sk = (t * 1.4 + i / 6) % 1;
          c.fillStyle = `rgba(235,245,255,${0.45 * (1 - sk) * (1 - u)})`;
          c.beginPath();
          c.arc(725 + Math.sin(i * 2) * 32, 936 - sk * 150, 12 + sk * 28, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.save();
      c.translate(725, 920);
      c.rotate(ease(clamp01(u * 1.15)) * Math.PI * 3.2);
      c.beginPath();
      c.arc(0, 0, 102, 0, Math.PI * 2);
      c.strokeStyle = INK;
      c.lineWidth = 24;
      c.stroke();
      c.strokeStyle = r.primary;
      c.lineWidth = 14;
      c.stroke();
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 4);
        c.strokeStyle = INK;
        c.lineWidth = 18;
        c.beginPath();
        c.moveTo(-98, 0);
        c.lineTo(98, 0);
        c.stroke();
        c.strokeStyle = r.primary;
        c.lineWidth = 10;
        c.stroke();
      }
      c.beginPath();
      c.arc(0, 0, 22, 0, Math.PI * 2);
      fs(c, '#d8dfe8', 3.5);
      c.restore();

      // Detailed circular pressure dial dropping from HIGH to ZERO
      c.beginPath();
      c.arc(540, 620, 82, 0, Math.PI * 2);
      fs(c, '#2d3544', 5);
      c.beginPath();
      c.arc(540, 620, 68, 0, Math.PI * 2);
      fs(c, '#eef2f7', 3);
      // Danger red arc & graduated ticks
      c.strokeStyle = '#e53935';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(540, 620, 52, -0.5, 0.7);
      c.stroke();
      for (let i = 0; i < 11; i++) {
        const a = 2.5 - (i / 10) * 3.2;
        c.strokeStyle = '#1d2430';
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(540 + Math.cos(a) * 48, 620 + Math.sin(a) * 48);
        c.lineTo(540 + Math.cos(a) * 60, 620 + Math.sin(a) * 60);
        c.stroke();
      }
      const needleA = -0.3 + ease(clamp01(u * 1.1)) * 2.85;
      c.strokeStyle = '#e53935';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(540, 620);
      c.lineTo(540 + Math.cos(needleA) * 52, 620 + Math.sin(needleA) * 52);
      c.stroke();
      c.beginPath();
      c.arc(540, 620, 9, 0, Math.PI * 2);
      fs(c, '#1c222c', 2);

      drawMountedFlag(c, r, 940, 1290, 70, t, { mount: 'pole', staffHeight: 270, flip: true });
      drawMountedFlag(c, b, 120, 1290, 70, t, { mount: 'pole', staffHeight: 270 });
      break;
    }
    default: {
      // GRID_ARC_FLASH
      const flash = u > 0.34 ? Math.max(0, 1 - Math.abs(u - 0.44) * 7.5) : 0;

      c.save();

      clouds(s, 360, 5, 0.16);
      skyline(s, 1480, u > 0.48 ? 0.0 : 0.55, '#131a29');
      ground(s, 1420, 0);

      // Towering steel high-voltage transmission pylons with lattice bracing & ceramic insulators
      for (const x of [210, 540, 870]) {
        c.strokeStyle = INK;
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(x - 94, 1450);
        c.lineTo(x - 16, 630);
        c.lineTo(x + 16, 630);
        c.lineTo(x + 94, 1450);
        c.moveTo(x - 148, 755);
        c.lineTo(x + 148, 755);
        c.moveTo(x - 122, 895);
        c.lineTo(x + 122, 895);
        c.stroke();
        c.strokeStyle = '#8b96a8';
        c.lineWidth = 5.5;
        c.stroke();
        // Diagonal cross braces
        for (let i = 0; i < 4; i++) {
          const y0 = 755 + i * 160;
          const w0 = 26 + i * 16;
          c.strokeStyle = '#5c6678';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(x - w0, y0);
          c.lineTo(x + w0 + 16, y0 + 160);
          c.moveTo(x + w0, y0);
          c.lineTo(x - w0 - 16, y0 + 160);
          c.stroke();
        }
        // Ceramic insulator stacks
        for (const ix of [x - 134, x + 134]) {
          rrect(c, ix - 7, 755, 14, 28, 3, '#cbd4e2', 2);
        }
      }

      // Sagging catenary power transmission lines
      c.strokeStyle = '#151b24';
      c.lineWidth = 4;
      for (const ly of [782, 916]) {
        c.beginPath();
        c.moveTo(0, ly + 22);
        c.quadraticCurveTo(105, ly + 62, 210, ly);
        c.quadraticCurveTo(375, ly + 84, 540, ly);
        c.quadraticCurveTo(705, ly + 84, 870, ly);
        c.quadraticCurveTo(975, ly + 62, SCENE_W, ly + 22);
        c.stroke();
      }

      // Violent branching blue-white plasma arc flash & sparks
      if (flash > 0.02) {
        glowAt(c, 540, 775, 480 * flash + 60, '#78c8ff', 0.85 * flash);
        glowAt(c, 540, 775, 220 * flash + 40, '#ffffff', 0.95 * flash);
        for (let k = 0; k < 6; k++) {
          c.strokeStyle = k % 2 === 0 ? `rgba(255,255,255,${flash})` : `rgba(120,215,255,${flash})`;
          c.lineWidth = k % 2 === 0 ? 5.5 : 3;
          c.beginPath();
          c.moveTo(540, 765);
          for (let j = 1; j <= 7; j++) {
            c.lineTo(
              540 + (k - 2.5) * 44 * (j / 3) + Math.sin(t * 95 + j * 2.1 + k) * 28,
              765 + j * 22 + Math.cos(t * 80 + j + k) * 14,
            );
          }
          c.stroke();
        }
        sparks(c, 540, 780, t, 20, '#b8ecff');
      }

      drawMountedFlag(c, b, 150, 1475, 64, t, { mount: 'pole', staffHeight: 240 });
      drawMountedFlag(c, r, 930, 1475, 64, t, { mount: 'pole', staffHeight: 240, flip: true });
      c.restore();
      break;
    }
  }
}

// ───────────────────────── 10. AFTERMATH / MAP ─────────────────────────

function aftermath(s: S) {
  const { c, t, u, b, r } = s;
  backdrop(s, 0.64);

  // Sunlit crepuscular god-rays piercing smoke from upper left
  for (let i = 0; i < 4; i++) {
    const rx = 120 + i * 210;
    const ray = c.createLinearGradient(rx, 0, rx + 260, 1340);
    ray.addColorStop(0, 'rgba(255,222,164,0.16)');
    ray.addColorStop(1, 'rgba(255,222,164,0)');
    c.fillStyle = ray;
    poly(c, [[rx - 30, 0], [rx + 60, 0], [rx + 360, 1340], [rx + 180, 1340]], 'rgba(0,0,0,0)', 0);
    c.fill();
  }

  // Far ruined silhouette layer
  let fx = 0;
  let fi = 0;
  while (fx < SCENE_W) {
    const w = 84 + ((fi * 53) % 72);
    const h = 160 + ((fi * 79) % 240);
    poly(
      c,
      [[fx, 1310], [fx, 1310 - h], [fx + w * 0.45, 1310 - h + 38], [fx + w, 1310 - h * 0.72], [fx + w, 1310]],
      '#252b36',
      2.5,
    );
    fx += w + 8;
    fi++;
  }

  // Rising layered smoke plumes from ruins
  for (let k = 0; k < 5; k++) {
    const baseX = 140 + k * 200;
    glowAt(c, baseX, 1240, 110, '#ff6824', 0.28 + 0.1 * Math.sin(t * 5 + k));
    for (let d = 0; d < 7; d++) {
      const rise = (t * 28 + d * 78) % 520;
      const frac = rise / 520;
      c.fillStyle = `rgba(48,50,58,${0.36 * (1 - frac)})`;
      c.beginPath();
      c.arc(baseX + Math.sin(t * 0.8 + d + k) * 28 + frac * 35, 1230 - rise, 36 + frac * 74, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Foreground shattered concrete buildings with exposed rebar & cel-shaded rubble
  let x = 26;
  let i = 0;
  while (x < SCENE_W) {
    const w = 96 + ((i * 41) % 64);
    const h = 135 + ((i * 67) % 235);
    const jag = 34 + ((i * 17) % 44);
    poly(
      c,
      [[x, 1330], [x, 1330 - h], [x + w * 0.48, 1330 - h + jag], [x + w, 1330 - h * 0.58], [x + w, 1330]],
      '#3e4552',
      3.5,
    );
    // Rim highlight on jagged upper concrete edge
    c.strokeStyle = 'rgba(255,214,162,0.32)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x + 2, 1330 - h + 2);
    c.lineTo(x + w * 0.48, 1330 - h + jag + 2);
    c.stroke();
    // Exposed twisted rebar rods poking from ruin crest
    c.strokeStyle = INK;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x + w * 0.3, 1330 - h + jag * 0.5);
    c.lineTo(x + w * 0.22, 1330 - h - 18);
    c.moveTo(x + w * 0.58, 1330 - h + jag);
    c.lineTo(x + w * 0.68, 1330 - h + jag - 22);
    c.stroke();
    x += w + 12;
    i++;
  }

  // Rubble ground plane
  const rubble = c.createLinearGradient(0, 1315, 0, SCENE_H);
  rubble.addColorStop(0, '#2e333c');
  rubble.addColorStop(1, '#191d24');
  c.fillStyle = rubble;
  c.fillRect(0, 1315, SCENE_W, SCENE_H - 1315);

  // Drifting glowing ash embers floating upward
  for (let e = 0; e < 24; e++) {
    const ex = (e * 73 + Math.sin(t * 1.4 + e) * 40 + t * 22) % SCENE_W;
    const ey = 1360 - ((t * (55 + (e % 4) * 20) + e * 97) % 1080);
    c.fillStyle = e % 3 === 0 ? '#ff9d3b' : '#ffd27a';
    c.beginPath();
    c.arc(ex, ey, 2.2 + (e % 3), 0, Math.PI * 2);
    c.fill();
  }

  // Victorious Blue flag rising cleanly while Red flag fades
  const claim = ease(clamp01(u * 1.3));
  glowAt(c, 300, 1350 - (340 * claim + 80), 140, b.highlight, 0.25 * claim);
  drawMountedFlag(c, b, 300, 1350, 90, t, { mount: 'pole', staffHeight: 340 * claim + 80 });
  drawMountedFlag(c, r, 800, 1350, 90, t, { mount: 'pole', staffHeight: 260, flip: true, alpha: 1 - claim * 0.55 });
}

// ───────────────────────── dispatcher ─────────────────────────

export const ARCHETYPE_DRAWERS: Record<ArchetypeKind, (s: S) => void> = {
  war_room_speech: warRoom,
  ww2_europe: armor,
  ww2_pacific: naval,
  cyber_city: specOps,
  orbital: airOrbital,
  subsea: naval,
  cleanroom: cyber,
  coldwar: armor,
  air_orbital: airOrbital,
  naval_chokepoint: naval,
  armor_mountain: armor,
  spec_ops_urban: specOps,
  cyber_economy: cyber,
  marching_columns: marching,
  border_flag: borderFlag,
  war_room_palace: warRoom,
  industry_civilian: industry,
  aftermath_map: aftermath,
};

/**
 * Draw one archetype frame. `t` = seconds since scene start, `duration` = scene
 * length (used to derive normalized progress `u`).
 */
function easeOutBack(v: number): number {
  const x = clamp01(v);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function samLauncher25D(s: S, rawTh: FactionTheme, x: number, y: number, k: number, flip = false) {
  const { c, t, u, era } = s;
  const th = styleTheme(s, rawTh);
  const hw = resolveCountryHardware(rawTh);
  const elev = ease(clamp01(u * 1.4));
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  angledShadow25D(c, 0, 34, 120, 11, 20, 0.48);

  if (era === 'WWI') {
    // WWI Spoked-wheel trench field gun
    poly(c, [[-115, 22], [18, 0], [32, 12], [-108, 28]], '#3e4234', 3);
    c.save();
    c.translate(-8, -14);
    c.rotate(-0.42 - elev * 0.28);
    rrect(c, -22, -7, 138, 13, 3, '#2f3530', 2.8);
    c.restore();
    c.beginPath();
    c.arc(-8, 6, 30, 0, Math.PI * 2);
    fs(c, '#57422d', 3.4);
    poly(c, [[10, -48], [24, -44], [14, 14], [-4, 14]], th.armorHighlight, 2.8);
    c.restore();
    return;
  }

  if (era === 'WWII') {
    // WWII Twin-barrel Flak AA Gun on cruciform base
    poly(c, [[-112, 22], [112, 22], [82, 0], [-82, 0]], '#272e3a', 3);
    rrect(c, -40, -24, 80, 24, 5, th.armor, 2.8);
    c.save();
    c.translate(0, -30);
    c.rotate(-0.55 - elev * 0.35);
    for (const dy of [-7, 7]) {
      rrect(c, -16, dy - 4, 142, 8, 2, '#1f2937', 2.4);
    }
    poly(c, [[-24, -30], [20, -24], [16, 16], [-26, 16]], th.armorHighlight, 2.8);
    c.restore();
    c.restore();
    return;
  }

  rrect(c, -110, 0, 220, 24, 10, '#1e232c', 3);
  rrect(c, -96, -26, 192, 28, 7, th.armor, 3);
  c.save();
  c.translate(-12, -26);
  c.rotate(-elev * (hw.sam === 's400_quad_tel' || hw.sam === 'hq9_quad_canister' ? 1.15 : 0.88));
  if (hw.sam === 'akash_tri_rail') {
    for (let i = 0; i < 3; i++) {
      rrect(c, 0, -26 + i * 14, 132, 10, 3, '#f1f5f9', 2.2);
      poly(c, [[132, -26 + i * 14], [150, -21 + i * 14], [132, -16 + i * 14]], '#ff9933', 2);
    }
  } else if (hw.sam === 'patriot_box_array') {
    rrect(c, 0, -34, 138, 42, 4, th.armorHighlight, 2.8);
    c.fillStyle = '#0f172a';
    c.fillRect(122, -28, 12, 12);
    c.fillRect(122, -10, 12, 12);
  } else {
    for (let i = 0; i < 2; i++) {
      rrect(c, 0, -20 + i * 22, 140, 16, 5, '#dce2eb', 2.6);
      poly(c, [[140, -20 + i * 22], [160, -12 + i * 22], [140, -4 + i * 22]], th.primary, 2.2);
    }
  }
  c.restore();
  rrect(c, 52, -58, 48, 34, 6, th.armorHighlight, 3);
  c.fillStyle = th.visor;
  c.fillRect(74, -52, 18, 10);
  c.restore();
}

/**
 * Dynamic 2.5D scene composer for self-built custom scenes (`sceneSpec` / keyword synthesis).
 * Renders 3-plane parallax (far 0.35x, mid 1.0x with countryHardware + 3-joint articulated rigs,
 * fore 1.28x FX) with easeOutBack pop-in easing.
 */
function drawCustomSceneSpec25D(s: S, spec: SceneSpec): void {
  const { c, t, u, b, r } = s;
  const actors = spec.actors?.length ? spec.actors : [{ kind: 'tank' as const, faction: 'blue', xNorm: 0.36, yNorm: 0.63 }];
  const hasNavalActor = actors.some((a) => a.kind === 'ship' || a.kind === 'sub');
  const env = hasNavalActor ? 'ocean' : spec.environment ?? 'mountain';
  const parShift = Math.sin(u * Math.PI) * 28;

  // Plane 1 (Far, 0.35x parallax)
  if (env === 'war_room' || env === 'bunker') {
    warBase(s);
  } else if (env === 'domestic') {
    backdrop(s, 0.56);
    rrect(c, 80, 310, SCENE_W - 160, 1020, 18, '#231d19', 4);
    rrect(c, 180, 390, 320, 290, 8, '#fde68a', 3.5);
    c.fillStyle = 'rgba(253, 224, 71, 0.14)';
    poly(c, [[180, 680], [500, 680], [640, 1260], [110, 1260]], 'rgba(253,224,71,0.12)', 0);
  } else if (env === 'space') {
    backdrop(s, 0.65);
    glowAt(c, CX, 1580, 920, '#38bdf8', 0.38);
    c.beginPath();
    c.arc(CX, 2140, 1020, 0, Math.PI * 2);
    fs(c, '#0f294a', 6);
  } else if (env === 'ocean') {
    backdrop(s, 0.56);
    clouds(s, 360, 4, 0.18);
    sea(s, 960, shadeHex(b.shadow, -0.2), '#041222', 8);
  } else if (env === 'air') {
    backdrop(s, 0.68);
    c.save();
    c.translate(-parShift * 0.35, 0);
    clouds(s, 420, 5, 0.16);
    clouds(s, 1060, 5, 0.22);
    mountains(s, 1340, '#2a3444', 180, 1.9);
    c.restore();
  } else if (env === 'urban') {
    backdrop(s, 0.58);
    c.save();
    c.translate(-parShift * 0.35, 0);
    clouds(s, 380, 4, 0.14);
    skyline(s, 1220, 0.48, b.primary);
    c.restore();
    ground(s, 1210, -0.05);
  } else {
    backdrop(s, 0.56);
    c.save();
    c.translate(-parShift * 0.35, 0);
    clouds(s, 360, 4, 0.16);
    mountains(s, 1185, env === 'desert' ? '#6e523a' : '#3a4654', 280, 2.4, env === 'mountain');
    c.restore();
    ground(s, 1200, 0.04);
  }

  // Plane 2 (Mid, 1.0x actors with easeOutBack pop-in)
  const popK = Math.max(0.15, easeOutBack(Math.min(1, u * 3.8)));

  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    const sideStr = String(a.faction ?? (i % 2 === 0 ? 'blue' : 'red')).toLowerCase();
    const th = sideStr === 'red' || sideStr === 'b' || sideStr === '2' ? r : b;
    const ax = (a.xNorm ?? 0.32 + i * 0.28) * SCENE_W;
    const ay = (a.yNorm ?? (a.kind === 'jet' || a.kind === 'missile' || a.kind === 'chopper' ? 0.42 : 0.63)) * SCENE_H;
    const sc = (a.scale ?? 1.0) * (0.85 + 0.15 * popK);
    const flip = Boolean(a.flip);

    if (a.kind === 'jet') {
      const flyX = ax + Math.sin(t * 1.3 + i) * 28;
      const flyY = ay + Math.cos(t * 1.6 + i) * 14;
      jet(s, th, flyX, flyY, sc * 1.28, flip, 1.25);
    } else if (a.kind === 'tank') {
      const fireAge = a.action === 'fire' ? (t + i * 0.5) % 1.3 : 99;
      const rec = a.action === 'fire' ? dampedBarrelRecoil(fireAge, 15, 0.35) : 0;
      const tankScale = sc * 1.15;
      tank(s, th, ax, ay, tankScale, flip, -0.06, true, rec);
      if (a.action === 'fire' && fireAge < 0.14) {
        const mPos = getTankMuzzleWorldPos(s, th, ax, ay, tankScale, flip, -0.06, rec);
        muzzleFlash(c, mPos.x, mPos.y, mPos.angle, 0.85 * sc, t, '#ffad42');
      }
    } else if (a.kind === 'sam') {
      samLauncher25D(s, th, ax, ay, sc * 1.15, flip);
    } else if (a.kind === 'missile') {
      const launchProg = ease(clamp01(u * 1.25));
      const mx = ax + (flip ? -1 : 1) * launchProg * 360;
      const my = ay + 140 - launchProg * 380;
      c.strokeStyle = 'rgba(240,245,255,0.52)';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(ax, ay + 140);
      c.lineTo(mx, my);
      c.stroke();
      missile(c, mx, my, flip ? -2.45 : -0.7, sc * 1.05, th.primary, t, true, th);
    } else if (a.kind === 'ship') {
      const shipY = env === 'ocean' ? Math.max(ay, 1005) : ay;
      ship(s, th, ax, shipY, sc * 1.1, flip);
    } else if (a.kind === 'sub') {
      const subY = env === 'ocean' ? Math.max(ay, 1060) : ay;
      sub(s, th, ax, subY, sc * 1.05, flip, 0.96);
    } else if (a.kind === 'chopper') {
      heli(s, th, ax + Math.sin(t * 1.4) * 22, ay + Math.cos(t * 2) * 10, sc * 1.15, flip);
    } else if (a.kind === 'radar') {
      angledShadow25D(c, ax, ay + 64, 54, 11, 16, 0.46);
      rrect(c, ax - 12, ay - 6, 24, 72, 4, '#363f4e', 3);
      c.save();
      c.translate(ax, ay - 8);
      c.rotate(-0.35 + Math.sin(t * 2.5) * 0.4);
      c.beginPath();
      c.ellipse(0, -48, 20, 70, 0, 0, Math.PI * 2);
      fs(c, th.armorHighlight, 3.2);
      c.restore();
    } else if (a.kind === 'soldier') {
      const isMarchingActor = a.action === 'march' || a.action === 'walk';
      const walkX = isMarchingActor ? Math.sin(t * 0.8 + i) * 26 : 0;
      const defaultCarry = isMarchingActor ? 'port_arms' : 'rifle';
      let soldierK = sc * 1.15;
      for (const other of actors) {
        const osc = other.scale ?? 1.0;
        const oKind = other.kind as string;
        if (oKind === 'tank') soldierK = Math.min(soldierK, lockedSoldierScale('tank', osc * 1.15));
        else if (oKind === 'sam') soldierK = Math.min(soldierK, lockedSoldierScale('truck', osc * 1.15));
        else if (oKind === 'ifv') soldierK = Math.min(soldierK, lockedSoldierScale('ifv', osc * 1.1));
        else if (oKind === 'truck') soldierK = Math.min(soldierK, lockedSoldierScale('truck', osc * 1.15));
      }
      soldier(s, th, ax + walkX, ay, soldierK, i * 1.2, a.carry ?? (i === 0 ? 'flag' : defaultCarry), flip, {
        stance: a.action === 'fire' ? 'fire' : isMarchingActor ? 'march' : 'low_ready',
        noFire: a.action !== 'fire',
        syncCadencePhase: isMarchingActor ? t * 6.8 + i * 0.15 : undefined,
      });
    } else {
      const stirOffset = a.action === 'stir' ? Math.sin(t * 4.5 + i) * 12 : 0;
      articulatedPerson25D(s, {
        x: ax,
        y: ay,
        scale: sc * 1.42,
        phase: i * 1.3,
        flip,
        walkSpeed: a.action === 'walk' || a.action === 'march' ? 5.2 : 0,
        torsoColor: th.armor,
        pantsColor: '#1e293b',
        frontArmTarget: a.action === 'stir' ? [22 + stirOffset, -16] : undefined,
      });
    }
  }

  // Plane 3 (Fore, 1.28x parallax FX)
  const fxList = spec.fx ?? [];
  c.save();
  c.translate(parShift * 0.35, 0);
  if (fxList.includes('explosion') || fxList.includes('shockwave')) {
    const expK = clamp01((u - 0.3) * 2.4);
    if (expK > 0) {
      explosionLightSpill25D(c, CX + 90, 1140, 220, 1220, '#ff862c', 0.88 * (1 - expK * 0.4));
      ring(c, CX + 90, 1140, 32 + expK * 210, '#fde047', 0.85 * (1 - expK), 4.5);
      sparks(c, CX + 90, 1140, t, 18, '#ffd066', 150);
    }
  }
  if (fxList.includes('smoke')) {
    for (let sm = 0; sm < 5; sm++) {
      const rise = (t * 45 + sm * 80) % 320;
      c.fillStyle = `rgba(148,163,184,${0.26 * (1 - rise / 320)})`;
      c.beginPath();
      c.arc(240 + sm * 150 + Math.sin(t + sm) * 18, 1180 - rise, 26 + (rise / 320) * 44, 0, Math.PI * 2);
      c.fill();
    }
  }
  if (fxList.includes('steam')) {
    for (let st = 0; st < 8; st++) {
      const rise = (t * 55 + st * 45) % 240;
      c.fillStyle = `rgba(241,245,249,${0.32 * (1 - rise / 240)})`;
      c.beginPath();
      c.arc(460 + Math.sin(t * 2 + st) * 22, 1140 - rise, 14 + (rise / 240) * 28, 0, Math.PI * 2);
      c.fill();
    }
  }
  if (fxList.includes('flares')) {
    for (let fl = 0; fl < 6; fl++) {
      const k = (t * 0.9 + fl * 0.15) % 1;
      const fx = 620 + k * 140;
      const fy = 780 + k * 240;
      glowAt(c, fx, fy, 36 * (1 - k) + 8, '#ffb838', 0.85 * (1 - k));
    }
  }
  if (fxList.includes('radar_sweep')) {
    for (let rk = 0; rk < 3; rk++) {
      const pulse = (t * 0.8 + rk / 3) % 1;
      ring(c, CX, 1060, 48 + pulse * 360, b.tracer, 0.55 * (1 - pulse), 3);
    }
  }
  if (fxList.includes('tracers') && actors.some((a) => a.action === 'fire')) {
    chaosTracersAndDebris25D(s, 1200, 0.72, 9);
  }
  if (fxList.includes('searchlight')) {
    const beamX = CX + Math.sin(t * 1.2) * 240;
    const beamG = c.createLinearGradient(beamX, 1280, beamX + 120, 440);
    beamG.addColorStop(0, 'rgba(255,250,210,0.28)');
    beamG.addColorStop(1, 'rgba(255,250,210,0)');
    c.fillStyle = beamG;
    poly(c, [[beamX - 24, 1280], [beamX + 24, 1280], [beamX + 160, 440], [beamX - 80, 440]], 'rgba(0,0,0,0)', 0);
    c.fill();
  }
  c.restore();
}

type CinemaProfileKind =
  | 'sicario_dusk'
  | 'crimson_tide'
  | 'top_gun_86'
  | 'patlabor_eva'
  | 'spec_ops_noir'
  | 'shinkai_slice';

function resolveCinemaProfile(
  s: S,
  kind: ArchetypeKind,
  sceneSpec?: SceneSpec,
): CinemaProfileKind {
  const hint = (sceneSpec?.cinematography ?? '').toLowerCase();
  if (hint.includes('sicario') || hint.includes('dusk_rim')) return 'sicario_dusk';
  if (hint.includes('crimson') || hint.includes('sonar')) return 'crimson_tide';
  if (hint.includes('top_gun') || hint.includes('86') || hint.includes('speed')) return 'top_gun_86';
  if (hint.includes('patlabor') || hint.includes('eva') || hint.includes('blackout')) return 'patlabor_eva';
  if (hint.includes('shinkai') || hint.includes('slice')) return 'shinkai_slice';

  const v = s.p.variant;
  if (
    v.startsWith('LIFE_') ||
    v === 'CUTSCENE_HOME_FRONT_WAIT' ||
    v === 'FATHER_DAUGHTER_BUNKER_RADIO' ||
    sceneSpec?.environment === 'domestic'
  ) {
    return 'shinkai_slice';
  }
  if (
    v === 'SUBMARINE_TORPEDO_AMBUSH' ||
    v === 'SONAR_PING_CONTACT' ||
    v === 'TORPEDO_FLOOD_FIRE' ||
    v === 'SUB_PERISCOPE_RISE' ||
    v === 'SUB_VLS_HATCH_OPEN' ||
    v === 'DEFCON_BOARD_FLIP' ||
    v === 'COMMAND_BUNKER_SEAL' ||
    v === 'COVERT_OPS_WAR_ROOM' ||
    v === 'WAR_ROOM_TABLE_SLAM' ||
    v === 'EMERGENCY_CABINET_HUDDLE' ||
    v === 'RED_PHONE_HOTLINE' ||
    v === 'GENERAL_MAP_PIN_STRIKE' ||
    kind === 'war_room_palace' ||
    (kind === 'naval_chokepoint' && (s.p.light === 'deep' || s.p.light === 'night')) ||
    sceneSpec?.environment === 'war_room' ||
    sceneSpec?.environment === 'bunker'
  ) {
    return 'crimson_tide';
  }
  if (
    kind === 'cyber_economy' ||
    v === 'AWACS_SWEEP' ||
    v === 'EW_SIGNAL_BLACKOUT' ||
    v === 'RADAR_BORDER_WALL' ||
    v === 'GRID_ARC_FLASH' ||
    v === 'CLEANROOM_POWER_TRIP' ||
    v === 'CYBER_GRID_BREACH' ||
    v === 'CYBER_OPS_WALL' ||
    v === 'CITY_NIGHT_CURFEW_SEARCHLIGHTS' ||
    sceneSpec?.fx?.includes('radar_sweep')
  ) {
    return 'patlabor_eva';
  }
  if (
    kind === 'air_orbital' ||
    v === 'SAM_DISH_LOCK' ||
    v === 'MANPADS_SHOULDER_LOCK' ||
    v === 'AIRSPACE_INTERCEPT_ESCORT' ||
    v === 'FIGHTER_WING_FLYPAST' ||
    v === 'SIM_DOGFIGHT_JET_GIMBAL' ||
    v === 'CUTSCENE_LAST_TRANSMISSION' ||
    sceneSpec?.environment === 'air' ||
    sceneSpec?.environment === 'space' ||
    Boolean(sceneSpec?.actors?.some((a) => a.kind === 'jet' || a.kind === 'missile'))
  ) {
    return 'top_gun_86';
  }
  if (
    kind === 'armor_mountain' ||
    kind === 'marching_columns' ||
    kind === 'border_flag' ||
    kind === 'aftermath_map' ||
    kind === 'naval_chokepoint' ||
    sceneSpec?.environment === 'mountain' ||
    sceneSpec?.environment === 'desert'
  ) {
    return 'sicario_dusk';
  }
  return 'spec_ops_noir';
}

interface KineticCameraState {
  dx: number;
  dy: number;
  rot: number;
  zoomAdd: number;
  flashAlpha: number;
  flashColor: string;
  inkInvertAlpha: number;
  streakBoost: number;
  impactOriginY: number;
}

function isNonCombatEditorialVariant(variant: string): boolean {
  return (
    variant.startsWith('LIFE_') ||
    variant.startsWith('NEWSPAPER_') ||
    variant.startsWith('STAT_BAR') ||
    variant.startsWith('ESCALATION_') ||
    variant.startsWith('CEASEFIRE_') ||
    variant === 'STOCK_MARKET_CRASH_BOARD' ||
    variant === 'PEACE_SUMMIT_SIGNING' ||
    variant === 'AIRPORT_EVACUATION_CHAOS' ||
    variant === 'CITY_NIGHT_CURFEW_SEARCHLIGHTS' ||
    variant === 'NIGHT_CURFEW_BLACKOUT' ||
    variant === 'MAP_PIN_STRIKE' ||
    variant === 'FATHER_DAUGHTER_BUNKER_RADIO' ||
    variant === 'MEMORIAL_BOOTS_HELMET_FIELD' ||
    variant === 'SURRENDER_WHITE_FLAG_RUINS' ||
    variant === 'CUTSCENE_HOME_FRONT_WAIT' ||
    variant === 'CUTSCENE_EMPTY_OUTPOST_DAWN'
  );
}

function computeKineticCameraMotion(
  s: S,
  _kind: ArchetypeKind,
  profile: CinemaProfileKind,
  rawU: number,
  duration: number,
  sceneSpec?: SceneSpec,
): KineticCameraState {
  const zero: KineticCameraState = {
    dx: 0,
    dy: 0,
    rot: 0,
    zoomAdd: 0,
    flashAlpha: 0,
    flashColor: '#fffbeb',
    inkInvertAlpha: 0,
    streakBoost: profile === 'top_gun_86' ? 0.55 : 0,
    impactOriginY: 860,
  };
  if (profile === 'shinkai_slice' || isNonCombatEditorialVariant(s.p.variant) || s.p.variant === 'MEDIC_RAIN_STRETCHER_CARRY') {
    return zero;
  }

  const v = s.p.variant;
  const hasExplosionSpec = Boolean(
    sceneSpec?.fx?.some((f) => f === 'explosion' || f === 'shockwave'),
  );

  // Impact impulse triggers strictly on real explosion / cannon-blast moments
  let triggers: Array<{ u: number; dirX: number; dirY: number; amp: number; originY: number }> = [];
  if (v === 'SUBMARINE_TORPEDO_AMBUSH') {
    triggers = [{ u: 0.78, dirX: 1, dirY: -0.65, amp: 14, originY: 640 }];
  } else if (v === 'TORPEDO_FLOOD_FIRE') {
    triggers = [{ u: 0.83, dirX: 1, dirY: -0.5, amp: 14, originY: 740 }];
  } else if (v === 'HYPERSONIC_DROP') {
    triggers = [{ u: 0.74, dirX: 1, dirY: 0.6, amp: 16, originY: 1200 }];
  } else if (v === 'SEAD_RADAR_LOCK') {
    triggers = [{ u: 0.82, dirX: 1, dirY: 0.4, amp: 14, originY: 1180 }];
  } else if (v === 'ASAT_ORBIT_ALIGN' || v === 'EXOATMOSPHERE_INTERCEPT') {
    triggers = [{ u: v === 'EXOATMOSPHERE_INTERCEPT' ? 0.64 : 0.78, dirX: 1, dirY: -0.35, amp: 14, originY: 760 }];
  } else if (v === 'BUNKER_BUSTER_DROP') {
    triggers = [{ u: 0.68, dirX: 0.4, dirY: 1, amp: 15, originY: 1060 }];
  } else if (v === 'FROZEN_RIDGE_AMBUSH') {
    triggers = [{ u: 0.42, dirX: -1, dirY: 0.35, amp: 12, originY: 1200 }];
  } else if (v === 'SIM_CHOPPER_MAYDAY') {
    triggers = [
      { u: 0.44, dirX: -1, dirY: -0.6, amp: 14, originY: 700 },
      { u: 0.86, dirX: 0.6, dirY: 1, amp: 15, originY: 1080 },
    ];
  } else if (v === 'CITY_CAPTURE_FLAG_RAISE') {
    triggers = [{ u: 0.56, dirX: 0.2, dirY: 1, amp: 8, originY: 1040 }];
  } else if (
    v === 'TANK_FENDER_CAM' ||
    v === 'TANK_DUEL_DESERT' ||
    v === 'TRENCH_MORTAR_BARRAGE' ||
    v === 'BRIDGE_CROSSING_ASSAULT' ||
    v === 'DESTROYER_CIWS_INTERCEPT' ||
    v === 'URBAN_BREACH_CONVOY' ||
    v === 'SIM_NIGHT_VISION'
  ) {
    triggers = [
      { u: 0.25, dirX: -1, dirY: 0.35, amp: 9, originY: 960 },
      { u: 0.60, dirX: 1, dirY: -0.4, amp: 12, originY: 920 },
    ];
  } else if (v === 'OIL_REFINERY_INFERNO') {
    triggers = [{ u: 0.60, dirX: 0.8, dirY: -0.5, amp: 14, originY: 920 }];
  } else if (
    v === 'ANTI_TANK_AMBUSH' ||
    v === 'AMPHIBIOUS_BEACH_ASSAULT' ||
    v === 'HELICOPTER_GUNSHIP_STRIKE' ||
    v === 'BOMBER_CARPET_RUN' ||
    v === 'DRONE_SWARM_STRIKE' ||
    v === 'CRUISE_MISSILE_LOW_ALT' ||
    v === 'RAILWAY_SUPPLY_STRIKE' ||
    hasExplosionSpec
  ) {
    triggers = [{ u: 0.58, dirX: 1, dirY: -0.35, amp: 12, originY: 940 }];
  }

  let dx = 0;
  let dy = 0;
  let rot = 0;
  let zoomAdd = 0;
  let streakBoost = profile === 'top_gun_86' ? 0.55 : 0;
  let impactOriginY = 860;

  const safeDur = Math.max(1.2, duration);
  for (const trig of triggers) {
    const dtSec = (rawU - trig.u) * safeDur;
    if (dtSec > 0 && dtSec < 0.25) {
      const pNorm = dtSec / 0.25;
      const env = (1 - pNorm) * (1 - pNorm) * Math.exp(-pNorm * 2.2);
      const waveX = Math.sin(pNorm * Math.PI * 3.0) * env;
      const waveY = Math.sin(pNorm * Math.PI * 2.5) * env;
      dx += trig.dirX * trig.amp * waveX;
      dy += trig.dirY * (trig.amp * 0.6) * waveY;
      rot += trig.dirX * 0.004 * waveX;
      zoomAdd += 0.015 * env * Math.sin(pNorm * Math.PI);
      streakBoost = Math.max(streakBoost, env);
      impactOriginY = trig.originY;
    }
  }

  return {
    dx,
    dy,
    rot,
    zoomAdd,
    flashAlpha: 0,
    flashColor: '#fffbeb',
    inkInvertAlpha: 0,
    streakBoost,
    impactOriginY,
  };
}

/**
 * Top Gun / 86 style directional speed-line streaks on fast intercepts, dogfights, and missile runs.
 * Keeps center subject and y=0.15 / y=0.67 Shorts caption safe zones unobstructed.
 */
function drawCinematicSpeedLines(
  s: S,
  profile: CinemaProfileKind,
  streakStrength: number,
): void {
  if (streakStrength <= 0.05) return;
  const { c, t, b, r, p } = s;
  const isHorizontalSweep =
    profile === 'top_gun_86' ||
    p.variant === 'TROOP_MARCH_MOBILIZATION' ||
    p.variant === 'ARMORED_COLUMN_ADVANCE';
  if (!isHorizontalSweep) return;

  const isFast = profile === 'top_gun_86';
  const count = isFast ? 22 : 10;
  const alphaBase = (isFast ? 0.28 : 0.15) * Math.min(1.15, streakStrength);
  const slant = isFast ? -0.24 : -0.05;

  c.save();
  for (let i = 0; i < count; i++) {
    // Place speed needles strictly outside y=0.15 (220..360) and y=0.67 (1230..1450)
    const band = i % 2 === 0 ? 410 + ((i * 73) % 740) : 1475 + ((i * 59) % 300);
    const edgeSide = i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2;
    const rawX = ((t * (1350 + (i % 5) * 260) + i * 211) % (SCENE_W + 420)) - 210;
    const len = 110 + (i % 4) * 65;

    // Keep central silhouette window (x 230..850) relatively uncluttered unless streaking past flanks
    const xStart =
      edgeSide === 0 ? Math.min(rawX, 240) : edgeSide === 1 ? Math.max(rawX, 820) : rawX;
    const yStart = band;
    const xEnd = xStart + len;
    const yEnd = yStart + len * slant;

    const strokeCol =
      i % 5 === 0 ? b.highlight : i % 7 === 0 ? r.highlight : '#e2f1ff';
    c.strokeStyle = withAlpha(strokeCol, alphaBase * (0.55 + (i % 3) * 0.22));
    c.lineWidth = i % 4 === 0 ? 3.2 : 1.8;
    c.beginPath();
    c.moveTo(xStart, yStart);
    c.lineTo(xEnd, yEnd);
    c.stroke();

    if (i % 4 === 0) {
      c.strokeStyle = withAlpha(styleInk(), alphaBase * 0.65);
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(xStart + 8, yStart + 4);
      c.lineTo(xEnd - 12, yEnd + 4);
      c.stroke();
    }
  }
  c.restore();
}

/**
 * Brief 2–3 frame graphic-novel / anime impact-frame contrast flash on hits and artillery fire.
 * Draws crisp radiating ink wedges centered away from y=0.15 & y=0.67 caption bands.
 */
function drawImpactFrameFlash(_c: C, _kinetic: KineticCameraState): void {
  // Intentionally disabled so scene cuts and impacts stay clean without abrupt contrast flashes.
}

/**
 * Patlabor 2 / Evangelion style stark tactical geometry brackets & blackout cascades
 * strictly constrained outside y=0.15 and y=0.67 safe zones.
 */
function drawPatlaborTacticalGeometry(s: S, profile: CinemaProfileKind): void {
  if (profile !== 'patlabor_eva' && profile !== 'crimson_tide') return;
  const { c, t, u, b, r, p } = s;
  const isEva = profile === 'patlabor_eva';
  const accent = isEva
    ? u > 0.45 && (p.variant.includes('BLACKOUT') || p.variant.includes('BREACH') || p.variant.includes('GRID'))
      ? '#f59e0b'
      : '#38bdf8'
    : '#22d3ee';

  c.save();
  // Perimeter corner framing L-brackets safely inside y = 390..1195
  const topY = 392;
  const botY = 1196;
  const leftX = 36;
  const rightX = SCENE_W - 36;
  const leg = 48;

  c.strokeStyle = withAlpha(INK, 0.72);
  c.lineWidth = 6;
  for (const [cx, cy, sx, sy] of [
    [leftX, topY, 1, 1],
    [rightX, topY, -1, 1],
    [leftX, botY, 1, -1],
    [rightX, botY, -1, -1],
  ]) {
    c.beginPath();
    c.moveTo(cx + sx * leg, cy);
    c.lineTo(cx, cy);
    c.lineTo(cx, cy + sy * leg);
    c.stroke();
  }

  c.strokeStyle = withAlpha(accent, isEva ? 0.78 : 0.54);
  c.lineWidth = 2.4;
  for (const [cx, cy, sx, sy] of [
    [leftX, topY, 1, 1],
    [rightX, topY, -1, 1],
    [leftX, botY, 1, -1],
    [rightX, botY, -1, -1],
  ]) {
    c.beginPath();
    c.moveTo(cx + sx * leg, cy);
    c.lineTo(cx, cy);
    c.lineTo(cx, cy + sy * leg);
    c.stroke();
  }

  // Stark side azimuth calibration ticks (y = 450..1130)
  for (let tick = 0; tick <= 12; tick++) {
    const ty = 450 + tick * 56;
    const isMajor = tick % 3 === 0;
    const tickW = isMajor ? 18 : 9;
    c.strokeStyle = withAlpha(isMajor ? accent : '#94a3b8', isMajor ? 0.58 : 0.28);
    c.lineWidth = isMajor ? 2 : 1.2;
    c.beginPath();
    c.moveTo(22, ty);
    c.lineTo(22 + tickW, ty);
    c.moveTo(SCENE_W - 22, ty);
    c.lineTo(SCENE_W - 22 - tickW, ty);
    c.stroke();
  }

  // Power-grid / cyber blackout cascade shutter slats + Evangelion hazard ticks
  if (isEva) {
    const isBlackoutCue =
      p.variant.includes('BLACKOUT') ||
      p.variant.includes('BREACH') ||
      p.variant.includes('GRID') ||
      p.variant.includes('POWER') ||
      p.variant.includes('CUTOFF');
    if (isBlackoutCue) {
      const sweepY = 395 + ((t * 210) % 780);
      const shutterAlpha = 0.16 + 0.12 * Math.abs(Math.sin(t * 4.5));
      for (let band = 0; band < 4; band++) {
        const by = sweepY + band * 26;
        if (by > 1185) continue;
        c.fillStyle = `rgba(3, 6, 14, ${shutterAlpha * (1 - band * 0.2)})`;
        c.fillRect(0, by, SCENE_W, 11);
      }
      // Descending alert chevron markers on extreme side edges
      const pulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 7.2));
      c.fillStyle = withAlpha(r.primary, pulse);
      for (let k = 0; k < 3; k++) {
        const cy = 480 + k * 240;
        poly(c, [[12, cy - 10], [28, cy], [12, cy + 10]], withAlpha(r.primary, pulse), 0);
        poly(c, [[SCENE_W - 12, cy - 10], [SCENE_W - 28, cy], [SCENE_W - 12, cy + 10]], withAlpha(b.primary, pulse), 0);
      }
    }
  }
  c.restore();
}

/**
 * Dramatic movie-grade rim-lighting and atmospheric silhouette contrast layer:
 * - Sicario dusk-horizon glow behind armored columns
 * - Crimson Tide deep red / cyan sonar wash in submarines & war rooms
 * - Top Gun / 86 high-altitude golden-cyan shafts
 * - Spec-ops noir cool steel rim / Shinkai warm domestic rim
 */
function drawCinematicRimAndMood25D(
  s: S,
  profile: CinemaProfileKind,
): void {
  const { c, t, stylePreset } = s;
  if (stylePreset === 'FLIR_RECON') return;
  c.save();

  if (profile === 'sicario_dusk') {
    c.globalCompositeOperation = 'screen';
    const cachedRim = getCachedVignetteCanvas('rim|sicario_dusk', (vctx) => {
      const rim = vctx.createRadialGradient(CX, 1020, 40, CX, 1020, 620);
      rim.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
      rim.addColorStop(0.5, 'rgba(234, 88, 12, 0.11)');
      rim.addColorStop(1, 'rgba(0, 0, 0, 0)');
      vctx.fillStyle = rim;
      vctx.fillRect(0, 420, SCENE_W, 790);
    });
    if (cachedRim) {
      c.drawImage(cachedRim, 0, 420, SCENE_W, 790, 0, 420, SCENE_W, 790);
    }

    c.globalCompositeOperation = 'source-over';
    const footStrip = getCachedVerticalStrip('rim|sicario_foot', SCENE_H - 1500, [
      [0, 'rgba(5, 8, 15, 0)'],
      [1, 'rgba(5, 8, 15, 0.42)'],
    ]);
    if (footStrip) {
      c.drawImage(footStrip, 0, 1500, SCENE_W, SCENE_H - 1500);
    }
  } else if (profile === 'crimson_tide') {
    c.globalCompositeOperation = 'screen';
    const cachedCyan = getCachedVignetteCanvas('rim|crimson_cyan', (vctx) => {
      const cyanUnder = vctx.createRadialGradient(CX, 900, 50, CX, 900, 520);
      cyanUnder.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
      cyanUnder.addColorStop(0.6, 'rgba(6, 182, 212, 0.06)');
      cyanUnder.addColorStop(1, 'rgba(0, 0, 0, 0)');
      vctx.fillStyle = cyanUnder;
      vctx.fillRect(0, 400, SCENE_W, 820);
    });
    if (cachedCyan) {
      c.drawImage(cachedCyan, 0, 400, SCENE_W, 820, 0, 400, SCENE_W, 820);
    }

    const redPulse = 0.08 + 0.16 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.9), 2);
    const leftWash = c.createLinearGradient(0, 0, 290, 0);
    leftWash.addColorStop(0, `rgba(220, 38, 38, ${redPulse})`);
    leftWash.addColorStop(1, 'rgba(220, 38, 38, 0)');
    c.fillStyle = leftWash;
    c.fillRect(0, 370, 290, 860);

    const rightWash = c.createLinearGradient(SCENE_W, 0, SCENE_W - 290, 0);
    rightWash.addColorStop(0, `rgba(220, 38, 38, ${redPulse})`);
    rightWash.addColorStop(1, 'rgba(220, 38, 38, 0)');
    c.fillStyle = rightWash;
    c.fillRect(SCENE_W - 290, 370, 290, 860);
  } else if (profile === 'top_gun_86') {
    c.globalCompositeOperation = 'screen';
    const sx = 240 + Math.sin(t * 0.45) * 90;
    const shaft = c.createLinearGradient(sx, 380, sx + 480, 1180);
    shaft.addColorStop(0, 'rgba(253, 224, 71, 0.11)');
    shaft.addColorStop(0.5, 'rgba(125, 211, 252, 0.09)');
    shaft.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = shaft;
    c.beginPath();
    c.moveTo(sx - 90, 380);
    c.lineTo(sx + 160, 380);
    c.lineTo(sx + 640, 1180);
    c.lineTo(sx + 210, 1180);
    c.closePath();
    c.fill();
  } else if (profile === 'patlabor_eva') {
    c.globalCompositeOperation = 'screen';
    const cachedCool = getCachedVignetteCanvas('rim|patlabor_eva', (vctx) => {
      const coolRim = vctx.createRadialGradient(CX, 790, 60, CX, 790, 560);
      coolRim.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
      coolRim.addColorStop(0.65, 'rgba(245, 158, 11, 0.05)');
      coolRim.addColorStop(1, 'rgba(0, 0, 0, 0)');
      vctx.fillStyle = coolRim;
      vctx.fillRect(0, 380, SCENE_W, 830);
    });
    if (cachedCool) {
      c.drawImage(cachedCool, 0, 380, SCENE_W, 830, 0, 380, SCENE_W, 830);
    }
  } else if (profile === 'shinkai_slice') {
    c.globalCompositeOperation = 'screen';
    const cachedShinkai = getCachedVignetteCanvas('rim|shinkai_slice', (vctx) => {
      const warmShaft = vctx.createLinearGradient(120, 390, 840, 1150);
      warmShaft.addColorStop(0, 'rgba(254, 240, 138, 0.12)');
      warmShaft.addColorStop(1, 'rgba(254, 240, 138, 0)');
      vctx.fillStyle = warmShaft;
      vctx.fillRect(0, 380, SCENE_W, 820);
    });
    if (cachedShinkai) {
      c.drawImage(cachedShinkai, 0, 380, SCENE_W, 820, 0, 380, SCENE_W, 820);
    }
  } else {
    c.globalCompositeOperation = 'screen';
    const cachedSteel = getCachedVignetteCanvas('rim|default_steel', (vctx) => {
      const steelRim = vctx.createRadialGradient(CX, 920, 60, CX, 920, 540);
      steelRim.addColorStop(0, 'rgba(148, 163, 184, 0.11)');
      steelRim.addColorStop(1, 'rgba(0, 0, 0, 0)');
      vctx.fillStyle = steelRim;
      vctx.fillRect(0, 390, SCENE_W, 820);
    });
    if (cachedSteel) {
      c.drawImage(cachedSteel, 0, 390, SCENE_W, 820, 0, 390, SCENE_W, 820);
    }
  }

  c.restore();
}

/**
 * Ambient lighting + dust mote + rim glow pass for interior war rooms, bunkers, diplomatic & domestic scenes.
 * Adds volumetric overhead light cones, subtle drifting dust motes, and console rim bounce without touching captions.
 */
function drawInteriorAtmosphere25D(s: S, profile: CinemaProfileKind): void {
  const { c, t, stylePreset } = s;
  if (stylePreset === 'FLIR_RECON') return;
  const v = s.p.variant;
  const isWarm =
    profile === 'shinkai_slice' ||
    v === 'PEACE_SUMMIT_SIGNING' ||
    v === 'UN_COUNCIL_VETO' ||
    v === 'RED_PHONE_HOTLINE';
  const col = isWarm ? '#fde68a' : stylePreset === 'BLOOD_DRAGON_NEON' ? '#00f5ff' : '#7dd3fc';

  c.save();
  // Soft volumetric cone from upper frame center-top onto characters/desks
  c.globalCompositeOperation = 'lighter';
  const cone = c.createLinearGradient(CX, 260, CX, 1180);
  cone.addColorStop(0, withAlpha(col, 0.14));
  cone.addColorStop(0.55, withAlpha(col, 0.05));
  cone.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = cone;
  c.beginPath();
  c.moveTo(CX - 110, 260);
  c.lineTo(CX + 110, 260);
  c.lineTo(CX + 380, 1180);
  c.lineTo(CX - 380, 1180);
  c.closePath();
  c.fill();

  // Monitor / radio / console rim-light upward glow reflecting onto characters & desk front
  const deskGlow = c.createRadialGradient(CX, 1120, 20, CX, 1120, 380);
  deskGlow.addColorStop(0, withAlpha(isWarm ? '#f59e0b' : col, 0.16));
  deskGlow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = deskGlow;
  c.fillRect(140, 780, SCENE_W - 280, 420);

  // Subtle slow drifting interior dust motes inside beam
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 16; i++) {
    const mx = 140 + ((i * 191 + t * (8 + (i % 4) * 2.5)) % 800);
    const my = 390 + ((i * 107 + Math.sin(t * 0.85 + i) * 24) % 720);
    const alpha = 0.14 + 0.14 * (0.5 + 0.5 * Math.sin(t * 1.9 + i * 1.2));
    c.fillStyle = withAlpha(col, alpha);
    c.beginPath();
    c.arc(mx, my, 1.3 + (i % 3) * 0.7, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/**
 * Plane 5: Dark foreground framing silhouettes along the extreme bottom edge (y = 0.90 to 1.0, i.e., 1728..1920),
 * safely clear of both Shorts caption zones (y=0.15 and y=0.67).
 */
function drawForegroundFrame25D(s: S, kind: ArchetypeKind, isInterior: boolean): void {
  const { c, t, stylePreset } = s;
  const v = s.p.variant;
  if (
    v.startsWith('NEWSPAPER_') ||
    v.startsWith('STAT_BAR') ||
    v.startsWith('ESCALATION_') ||
    v === 'STOCK_MARKET_CRASH_BOARD' ||
    v === 'CYBER_GRID_BREACH' ||
    v === 'SATELLITE_RECON_ORBIT' ||
    v === 'EXOATMOSPHERE_INTERCEPT' ||
    v === 'MAP_PIN_STRIKE'
  ) {
    return;
  }

  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const darkCol = isNeon ? '#050112' : '#070a10';
  const rimCol = isNeon ? '#00f5ff' : stylePreset === 'FLIR_RECON' ? '#ffb020' : 'rgba(148,163,184,0.34)';

  c.save();
  // Subtle lower depth shadow anchor gradient along y = 1728..1920 (cached 1px vertical strip)
  const footStrip = getCachedVerticalStrip('fg|foot_anchor', SCENE_H - 1728, [
    [0, 'rgba(4,6,12,0)'],
    [0.55, 'rgba(4,6,12,0.52)'],
    [1, 'rgba(3,5,10,0.88)'],
  ]);
  if (footStrip) {
    c.drawImage(footStrip, 0, 1728, SCENE_W, SCENE_H - 1728);
  } else {
    const footGrad = c.createLinearGradient(0, 1728, 0, SCENE_H);
    footGrad.addColorStop(0, 'rgba(4,6,12,0)');
    footGrad.addColorStop(0.55, 'rgba(4,6,12,0.52)');
    footGrad.addColorStop(1, 'rgba(3,5,10,0.88)');
    c.fillStyle = footGrad;
    c.fillRect(0, 1728, SCENE_W, SCENE_H - 1728);
  }

  if (isInterior) {
    // Dark foreground desk / console / window-sill silhouettes with glowing indicator rim
    poly(c, [[0, 1765], [270, 1805], [340, 1920], [0, 1920]], darkCol, 3);
    poly(c, [[SCENE_W, 1765], [SCENE_W - 270, 1805], [SCENE_W - 340, 1920], [SCENE_W, 1920]], darkCol, 3);
    c.strokeStyle = rimCol;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 1766);
    c.lineTo(270, 1806);
    c.moveTo(SCENE_W, 1766);
    c.lineTo(SCENE_W - 270, 1806);
    c.stroke();
    // Subtle backlit desk console LED ticks on lower edge
    for (const bx of [82, 130, 178, SCENE_W - 178, SCENE_W - 130, SCENE_W - 82]) {
      const lit = Math.sin(t * 2.5 + bx) > 0;
      c.fillStyle = lit ? (isNeon ? '#00f5ff' : '#38bdf8') : '#ef4444';
      c.fillRect(bx - 10, 1848, 20, 5);
    }
    c.restore();
    return;
  }

  if (kind === 'air_orbital' || v === 'FIGHTER_WING_FLYPAST' || v === 'DOGFIGHT_FLARES' || v === 'BOMBER_CARPET_RUN') {
    // Swept foreground stealth wingtip / canopy corner framing silhouettes + nav beacons
    poly(c, [[0, 1738], [245, 1825], [295, 1920], [0, 1920]], darkCol, 3);
    poly(c, [[SCENE_W, 1738], [SCENE_W - 245, 1825], [SCENE_W - 295, 1920], [SCENE_W, 1920]], darkCol, 3);
    c.strokeStyle = rimCol;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(0, 1739);
    c.lineTo(245, 1826);
    c.moveTo(SCENE_W, 1739);
    c.lineTo(SCENE_W - 245, 1826);
    c.stroke();
    if (Math.sin(t * 5.2) > -0.2) {
      glowAt(c, 232, 1826, 26, '#ef4444', 0.72);
      glowAt(c, SCENE_W - 232, 1826, 26, '#22c55e', 0.72);
    }
    c.restore();
    return;
  }

  if (kind === 'naval_chokepoint' || v === 'AMPHIBIOUS_BEACH_ASSAULT' || v === 'HARBOR_BLOCKADE_MINES' || v === 'BRIDGE_CROSSING_ASSAULT') {
    // Dark foreground harbor buoys, timber pilings & foreground dark swell crest
    poly(
      c,
      [[0, 1820], [190, 1790], [380, 1835], [580, 1805], [780, 1838], [940, 1796], [SCENE_W, 1822], [SCENE_W, 1920], [0, 1920]],
      darkCol,
      0,
    );
    // Left channel buoy silhouette + blinking beacon
    poly(c, [[88, 1860], [108, 1758], [134, 1758], [154, 1860]], darkCol, 2.5);
    c.strokeStyle = rimCol;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(108, 1758);
    c.lineTo(134, 1758);
    c.stroke();
    if (Math.sin(t * 3.8) > 0.1) glowAt(c, 121, 1754, 34, '#f59e0b', 0.8);
    // Right wooden piling silhouette
    rrect(c, SCENE_W - 148, 1752, 34, 168, 4, darkCol, 2.5);
    rrect(c, SCENE_W - 196, 1785, 28, 135, 4, darkCol, 2.5);
    c.restore();
    return;
  }

  // Outdoor ground / armor / border / march / spec-ops: Dark craggy rock silhouettes + barbed wire coils along y=0.90..1.0
  poly(c, [[0, 1732], [115, 1762], [235, 1828], [320, 1920], [0, 1920]], darkCol, 3);
  poly(c, [[SCENE_W, 1740], [SCENE_W - 135, 1768], [SCENE_W - 255, 1835], [SCENE_W - 335, 1920], [SCENE_W, 1920]], darkCol, 3);
  c.strokeStyle = rimCol;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 1734);
  c.lineTo(115, 1763);
  c.lineTo(235, 1829);
  c.moveTo(SCENE_W, 1742);
  c.lineTo(SCENE_W - 135, 1769);
  c.lineTo(SCENE_W - 255, 1836);
  c.stroke();

  // Foreground fence stakes & barbed-wire coils spanning extreme bottom margin
  c.strokeStyle = isNeon ? '#ff2a85' : '#11161f';
  c.lineWidth = 3.2;
  for (let wx = 190; wx <= SCENE_W - 190; wx += 42) {
    c.beginPath();
    c.arc(wx, 1858, 22, 0, Math.PI * 2);
    c.stroke();
  }
  for (const sx of [210, 430, 650, 870]) {
    rrect(c, sx - 5, 1812, 10, 108, 2, darkCol, 2);
  }
  c.restore();
}


function drawOutcomeVariantOverlay(
  _c: CanvasRenderingContext2D,
  _outcome: OutcomeVariant,
  _u: number,
  _effT: number,
): void {
  return;
}

export function drawArchetype(
  kind: ArchetypeKind,
  c: CanvasRenderingContext2D,
  t: number,
  duration: number,
  themes: Themes,
  p: SceneParams,
  opts: SceneRenderOptions = {},
): void {
  const prevStyle = _activeStyle;
  const activeStyle: StylePreset = opts.stylePreset ?? 'BORDERLANDS_INK';
  _activeStyle = activeStyle;

  try {
    const isBeatOne = Boolean(opts.isBeatOne);
    const isSmart2dBrick =
      p.variant === 'TANK_FENDER_CAM' ||
      p.variant === 'TANK_DUEL_DESERT' ||
      p.variant === 'TRENCH_MORTAR_BARRAGE' ||
      p.variant === 'BRIDGE_CROSSING_ASSAULT' ||
      p.variant === 'SIM_CHOPPER_MAYDAY' ||
      p.variant === 'DESTROYER_CIWS_INTERCEPT' ||
      p.variant === 'OIL_REFINERY_INFERNO' ||
      p.variant === 'SIM_NIGHT_VISION' ||
      p.variant === 'URBAN_BREACH_CONVOY' ||
      p.variant === 'CITY_CAPTURE_FLAG_RAISE' ||
      p.variant === 'MEDIC_RAIN_STRETCHER_CARRY';
    const effectiveVisualFilter =
      p.variant === 'SIM_NIGHT_VISION' && (!opts.visualFilter || opts.visualFilter === 'none')
        ? 'nvg_green'
        : (opts.visualFilter ?? 'none');
    const baseOffset = isBeatOne && !isSmart2dBrick ? clamp01(opts.progressOffset ?? 0.38) : 0;
    const rawU = clamp01(t / Math.max(0.001, duration));
    const activeOutcome: OutcomeVariant = opts.outcomeVariant ?? 'auto';
    const baseU = isBeatOne && !isSmart2dBrick ? clamp01(baseOffset + rawU * (1 - baseOffset)) : rawU;
    const u =
      activeOutcome === 'lock'
        ? Math.min(baseU, 0.30)
        : activeOutcome === 'pass_by' || activeOutcome === 'abort_pre_impact'
          ? Math.min(baseU, 0.62)
          : activeOutcome === 'direct_hit'
            ? Math.min(1, baseU * 1.15)
            : baseU;
    const effLight: LightPreset =
      opts.moodPalette === 'midnight' &&
      (p.light === 'day' || p.light === 'dawn' || p.light === 'dusk' || p.light === 'storm')
        ? 'night'
        : opts.moodPalette === 'dark_dusk' && (p.light === 'day' || p.light === 'dawn')
          ? 'dusk'
          : p.light;
    const effP: SceneParams = effLight === p.light ? p : { ...p, light: effLight };
    const effT = isBeatOne && !isSmart2dBrick ? t + 1.25 : t;
    const s: S = {
      c,
      t: effT,
      u,
      duration: Math.max(0.5, duration),
      b: themes.blue,
      r: themes.red,
      p: effP,
      stylePreset: activeStyle,
      narration: opts.narration,
      cameraMode: opts.cameraMode,
      era: opts.era ?? 'MODERN',
      visualFilter: effectiveVisualFilter,
      debrisStyle: opts.debrisStyle,
      captionPos: opts.captionPos ?? 'top',
      glitch: Boolean(opts.glitch),
      outcomeVariant: activeOutcome,
      coalitionA: opts.coalitionA,
      coalitionB: opts.coalitionB,
      attackerSide: opts.attackerSide ?? 'B',
      moodPalette: opts.moodPalette,
    };

    const cinemaProfile = resolveCinemaProfile(s, kind, opts.sceneSpec);
    const kinetic = computeKineticCameraMotion(
      s,
      kind,
      cinemaProfile,
      u,
      duration,
      opts.sceneSpec,
    );

    c.save();
    try {
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';

    const entryWarmup = ease(clamp01(t / 0.45));
    const hhFloatX = Math.sin(effT * 0.62) * 2.4 * entryWarmup;
    const hhFloatY = Math.cos(effT * 0.50) * 1.8 * entryWarmup;
    const hhFloatRot = Math.sin(effT * 0.42) * 0.0016 * entryWarmup;
    const kDx = kinetic.dx * entryWarmup;
    const kDy = kinetic.dy * entryWarmup;
    const kRot = kinetic.rot * entryWarmup;
    const kZoom = kinetic.zoomAdd * entryWarmup;

    const renderSceneBody = () => {
      const dedicated = PASS3[p.variant];
      if (dedicated) {
        dedicated(s);
        return;
      }
      if (opts.sceneSpec) {
        drawCustomSceneSpec25D(s, opts.sceneSpec);
        return;
      }
      ARCHETYPE_DRAWERS[kind](s);
    };

    if (isSmart2dBrick) {
      const brickZoom =
        p.variant === 'TANK_DUEL_DESERT' ||
        p.variant === 'DESTROYER_CIWS_INTERCEPT' ||
        p.variant === 'CITY_CAPTURE_FLAG_RAISE'
          ? 1.26
          : p.variant === 'TANK_FENDER_CAM' || p.variant === 'SIM_NIGHT_VISION' || p.variant === 'URBAN_BREACH_CONVOY'
            ? 1.24
            : 1.22;
      const brickFocusX = p.variant === 'DESTROYER_CIWS_INTERCEPT' ? 520 : CX;
      const brickFocusY =
        p.variant === 'SIM_CHOPPER_MAYDAY'
          ? 850
          : p.variant === 'DESTROYER_CIWS_INTERCEPT'
            ? 890
            : p.variant === 'OIL_REFINERY_INFERNO' || p.variant === 'CITY_CAPTURE_FLAG_RAISE'
              ? 910
              : p.variant === 'TRENCH_MORTAR_BARRAGE'
                ? 920
                : p.variant === 'MEDIC_RAIN_STRETCHER_CARRY'
                  ? 960
                  : 940;
      const brickImpacts =
        p.variant === 'SIM_CHOPPER_MAYDAY'
          ? [0.44, 0.86]
          : p.variant === 'OIL_REFINERY_INFERNO'
            ? [0.6]
            : p.variant === 'CITY_CAPTURE_FLAG_RAISE'
              ? [0.56]
              : p.variant === 'MEDIC_RAIN_STRETCHER_CARRY'
                ? []
                : [0.25, 0.6];
      const brickShake =
        p.variant === 'MEDIC_RAIN_STRETCHER_CARRY'
          ? 0
          : p.variant === 'OIL_REFINERY_INFERNO' || p.variant === 'SIM_CHOPPER_MAYDAY'
            ? 10
            : p.variant === 'CITY_CAPTURE_FLAG_RAISE' || p.variant === 'SIM_NIGHT_VISION'
              ? 7
              : 8.5;
      c.save();
      try {
        applyCameraRig(c, SCENE_W, SCENE_H, effT, s.duration, {
          zoom: brickZoom,
          focusX: brickFocusX,
          focusY: brickFocusY,
          panTravelX: 16,
          panTravelY: 10,
          shakeAmp: brickShake,
          impactTimes: brickImpacts,
          glitch: Boolean(opts.glitch),
          visualFilter: effectiveVisualFilter,
        });
        renderSceneBody();
      } finally {
        c.restore();
      }
    } else if (isBeatOne) {
      const pushK = clamp01(t / 1.8);
      const zoom = 1.028 + ease(pushK) * 0.062 + kZoom;
      c.save();
      try {
        c.translate(CX + hhFloatX + kDx, CY + hhFloatY + kDy);
        c.rotate(hhFloatRot + kRot);
        c.scale(zoom, zoom);
        c.translate(-CX, -CY);
        renderSceneBody();
      } finally {
        c.restore();
      }
    } else {
      const zoom = 1.028 + kZoom;
      c.save();
      try {
        c.translate(CX + hhFloatX + kDx, CY + hhFloatY + kDy);
        c.rotate(hhFloatRot + kRot);
        c.scale(zoom, zoom);
        c.translate(-CX, -CY);
        renderSceneBody();
      } finally {
        c.restore();
      }
    }

    // Layer (d) 1.3x foreground 2.5D dust/embers/tracers for action archetypes
    const isInterior = isQuietOrInteriorVariant(p.variant);
    if (!isInterior) {
      const isCombatHeavy =
        kind === 'armor_mountain' ||
        kind === 'air_orbital' ||
        kind === 'spec_ops_urban' ||
        kind === 'naval_chokepoint' ||
        p.variant === 'CUTSCENE_FALLEN_BROTHER' ||
        p.variant === 'CUTSCENE_EVAC_LAST_SEAT';
      foregroundChaos25D(s, isCombatHeavy ? 0.74 : 0.45, effLight === 'thermal' || effLight === 'night');
    } else if (
      cinemaProfile === 'crimson_tide' ||
      cinemaProfile === 'shinkai_slice' ||
      p.variant.startsWith('WAR_ROOM') ||
      p.variant.startsWith('PEACE_SUMMIT') ||
      p.variant.startsWith('UN_COUNCIL')
    ) {
      drawInteriorAtmosphere25D(s, cinemaProfile);
    }

    // Plane 5: Dark foreground framing silhouettes (y = 0.90..1.0) safely clear of caption zones
    drawForegroundFrame25D(s, kind, isInterior && kind !== 'naval_chokepoint' && kind !== 'air_orbital');

    // Movie & anime cinematography polish layer (rim-lighting, speed lines, tactical geometry, impact frames)
    drawCinematicRimAndMood25D(s, cinemaProfile);
    drawCinematicSpeedLines(s, cinemaProfile, kinetic.streakBoost);
    drawPatlaborTacticalGeometry(s, cinemaProfile);
    drawImpactFrameFlash(c, kinetic);
    if (p.variant !== 'MAP_PIN_STRIKE') {
      drawOutcomeVariantOverlay(c, activeOutcome, u, effT);
    }

    // Native Style Pack finishing pass (CRT scanlines, FLIR reticle, halftone border, doc ash)
    if (activeStyle === 'BLOOD_DRAGON_NEON') {
      c.fillStyle = 'rgba(11, 3, 32, 0.2)';
      for (let sy = 0; sy < SCENE_H; sy += 6) {
        c.fillRect(0, sy, SCENE_W, 1.5);
      }
    } else if (activeStyle === 'FLIR_RECON') {
      c.strokeStyle = 'rgba(255, 176, 32, 0.56)';
      c.lineWidth = 2;
      const rx = CX;
      const ry = CY + Math.sin(effT * 1.8) * 3;
      c.beginPath();
      c.arc(rx, ry, 86, 0, Math.PI * 2);
      c.moveTo(rx - 118, ry);
      c.lineTo(rx - 52, ry);
      c.moveTo(rx + 52, ry);
      c.lineTo(rx + 118, ry);
      c.moveTo(rx, ry - 118);
      c.lineTo(rx, ry - 52);
      c.moveTo(rx, ry + 52);
      c.lineTo(rx, ry + 118);
      c.stroke();
    } else if (activeStyle === 'BORDERLANDS_INK') {
      c.fillStyle = 'rgba(9, 13, 22, 0.14)';
      for (let hx = 36; hx < SCENE_W; hx += 64) {
        for (const hy of [140, 196, SCENE_H - 196, SCENE_H - 140]) {
          c.beginPath();
          c.arc(hx, hy, 4, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    vignette(c, effLight === 'day' && activeStyle === 'BORDERLANDS_INK' ? 0.3 : 0.52);
    applyVisualFilterPass(c, SCENE_W, SCENE_H, effT, effectiveVisualFilter, Boolean(opts.glitch));
    if (isBeatOne && t < 2.0) {
      drawBeatOneHook(s, t, opts);
    }
    if (opts.burnInCaptions) {
      caption(s);
    }
    } finally {
      c.restore();
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      if ('filter' in c) {
        c.filter = 'none';
      }
      c.shadowBlur = 0;
      c.shadowColor = 'transparent';
      c.shadowOffsetX = 0;
      c.shadowOffsetY = 0;
      c.setLineDash([]);
      c.lineDashOffset = 0;
    }
  } finally {
    _activeStyle = prevStyle;
  }
}

// ═════════════════════════ PASS 3 — scenes 43–83 ═════════════════════════

function ground(s: S, y: number, k = 0) {
  const { c, p, stylePreset } = s;
  if (stylePreset === 'BLOOD_DRAGON_NEON') {
    const g = c.createLinearGradient(0, y, 0, SCENE_H);
    g.addColorStop(0, '#18053b');
    g.addColorStop(0.35, '#0d0324');
    g.addColorStop(1, '#04010c');
    c.fillStyle = g;
    c.fillRect(0, y, SCENE_W, SCENE_H - y);

    // Perspective neon synthwave grid floor
    c.save();
    c.beginPath();
    c.rect(0, y, SCENE_W, SCENE_H - y);
    c.clip();
    c.strokeStyle = 'rgba(255, 42, 133, 0.52)';
    c.lineWidth = 2;
    for (let i = -12; i <= 12; i++) {
      c.beginPath();
      c.moveTo(CX + i * 26, y);
      c.lineTo(CX + i * 195, SCENE_H);
      c.stroke();
    }
    c.strokeStyle = 'rgba(0, 245, 255, 0.42)';
    c.lineWidth = 1.8;
    const hSpan = SCENE_H - y;
    for (let row = 1; row <= 11; row++) {
      const gy = y + Math.pow(row / 11, 1.85) * hSpan;
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(SCENE_W, gy);
      c.stroke();
    }
    c.strokeStyle = '#ff2a85';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(SCENE_W, y);
    c.stroke();
    c.restore();
    return;
  }

  const base =
    stylePreset === 'WAR_DOC_MUTED'
      ? shadeHex('#3a4046', k * 0.5)
      : stylePreset === 'FLIR_RECON'
        ? shadeHex('#0d141e', k * 0.5)
        : s.era === 'WWI'
          ? shadeHex('#4a3a2b', k * 0.4)
          : s.era === 'WWII'
            ? shadeHex('#343d2c', k * 0.4)
            : shadeHex(LIGHTS[p.light].ground, k);
  const g = c.createLinearGradient(0, y, 0, SCENE_H);
  g.addColorStop(0, shadeHex(base, 0.14));
  g.addColorStop(0.28, base);
  g.addColorStop(1, shadeHex(base, -0.34));
  c.fillStyle = g;
  c.fillRect(0, y, SCENE_W, SCENE_H - y);
  c.fillStyle = withAlpha(
    stylePreset === 'FLIR_RECON' ? '#64748b' : stylePreset === 'WAR_DOC_MUTED' ? '#94a3b8' : LIGHTS[p.light].glow,
    p.light === 'night' ? 0.06 : 0.14,
  );
  c.fillRect(0, y, SCENE_W, 24);
  c.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 6; i++) {
    c.fillRect(0, y + 48 + i * 78, SCENE_W, 14 + i * 3);
  }

  // Era ground ambiance: WWI craters, barbed wire, sandbag trench & swaying poppies; WWII bocage hedgerows & ruins
  if (s.era === 'WWI') {
    const tNow = s.t;
    // Muddy waterlogged shell craters
    for (let cr = 0; cr < 5; cr++) {
      const cx0 = 120 + cr * 220;
      const cy0 = y + 58 + (cr % 2) * 105;
      c.fillStyle = '#2b2017';
      c.beginPath();
      c.ellipse(cx0, cy0, 48 + (cr % 3) * 14, 15, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(56, 74, 88, 0.55)';
      c.beginPath();
      c.ellipse(cx0 + 2, cy0 + 2, 30 + (cr % 2) * 8, 8, 0, 0, Math.PI * 2);
      c.fill();
    }
    // Coiled barbed wire along trench parapet
    c.strokeStyle = 'rgba(30, 36, 42, 0.78)';
    c.lineWidth = 2.4;
    for (let wx = 40; wx < SCENE_W - 40; wx += 36) {
      c.beginPath();
      c.arc(wx, y + 32, 16, 0, Math.PI * 2);
      c.stroke();
    }
    // Swaying red poppy / tulip blossoms in the mud fringe
    for (let pp = 0; pp < 16; pp++) {
      const px = 48 + pp * 68;
      const py = y + 42 + ((pp * 53) % 90);
      const sway = Math.sin(tNow * 2.3 + pp * 0.7) * 5;
      c.strokeStyle = '#365314';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(px, py + 12);
      c.quadraticCurveTo(px + sway * 0.5, py + 4, px + sway, py - 4);
      c.stroke();
      c.fillStyle = '#dc2626';
      c.beginPath();
      c.arc(px + sway, py - 6, 4.5, 0, Math.PI * 2);
      c.fill();
    }
  } else if (s.era === 'WWII') {
    // Dark green Normandy bocage hedgerows & shattered brick ruin silhouettes along horizon
    for (let hx = 30; hx < SCENE_W; hx += 120) {
      c.fillStyle = '#1e2c1a';
      c.beginPath();
      c.arc(hx, y + 6, 36 + (hx % 18), Math.PI, Math.PI * 2);
      c.arc(hx + 45, y + 6, 28, Math.PI, Math.PI * 2);
      c.fill();
    }
    poly(c, [[40, y + 18], [40, y - 38], [68, y - 22], [95, y - 48], [116, y + 18]], '#262320', 2);
    poly(c, [[945, y + 18], [958, y - 44], [990, y - 28], [1022, y - 54], [1044, y + 18]], '#262320', 2);
  } else {
    // Modern Plane 4 tactical revetment berm stones & low scrub bevels
    for (let bx = 65; bx < SCENE_W; bx += 235) {
      poly(
        c,
        [[bx - 22, y + 48], [bx - 10, y + 36], [bx + 14, y + 38], [bx + 24, y + 48]],
        shadeHex(base, -0.24),
        2.2,
      );
    }
  }
}

function roadBand(s: S, y: number, h: number) {
  const { c, t, stylePreset, era } = s;
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const eraSpeed = era === 'WWI' ? 68 : era === 'WWII' ? 105 : 145;
  c.fillStyle = 'rgba(20,18,16,0.38)';
  c.fillRect(0, y - 10, SCENE_W, h + 20);
  const rg = c.createLinearGradient(0, y, 0, y + h);
  if (era === 'WWI' && !isNeon) {
    rg.addColorStop(0, '#4e3c2a');
    rg.addColorStop(0.5, '#3b2d1f');
    rg.addColorStop(1, '#261d14');
  } else if (era === 'WWII' && !isNeon) {
    rg.addColorStop(0, '#4f4e48');
    rg.addColorStop(0.5, '#393834');
    rg.addColorStop(1, '#262623');
  } else {
    rg.addColorStop(0, isNeon ? '#1a0b3a' : '#444a56');
    rg.addColorStop(0.5, isNeon ? '#0f0526' : '#313640');
    rg.addColorStop(1, isNeon ? '#080217' : '#232730');
  }
  c.fillStyle = rg;
  c.fillRect(0, y, SCENE_W, h);
  c.fillStyle = 'rgba(0,0,0,0.16)';
  c.fillRect(0, y + h * 0.22, SCENE_W, h * 0.16);
  c.fillRect(0, y + h * 0.62, SCENE_W, h * 0.16);

  if (era === 'WWI' && !isNeon) {
    // Weathered timber corduroy planks & muddy ruts scrolling backward
    const off = (t * eraSpeed) % 72;
    c.fillStyle = 'rgba(92, 68, 42, 0.55)';
    for (let px = -72 - off; px < SCENE_W + 72; px += 72) {
      c.fillRect(px, y + 22, 26, h - 44);
    }
    // Plane 4: Stacked sandbags along WWI road parapet
    const sbOff = (t * eraSpeed) % 64;
    for (let sx = -64 - sbOff; sx < SCENE_W + 64; sx += 64) {
      rrect(c, sx, y - 15, 56, 14, 5, '#786346', 2.4);
      rrect(c, sx + 12, y - 24, 44, 11, 4, '#8a7354', 2);
    }
  } else if (era === 'WWII' && !isNeon) {
    // Worn cobblestone/stone slab military road
    const off = (t * eraSpeed) % 90;
    c.strokeStyle = 'rgba(203, 213, 225, 0.2)';
    c.lineWidth = 2.5;
    for (let sx = -90 - off; sx < SCENE_W + 90; sx += 90) {
      c.beginPath();
      c.moveTo(sx, y + 18);
      c.lineTo(sx - 18, y + h - 18);
      c.stroke();
    }
    // Plane 4: Stone curbing & wooden roadside posts
    const pOff = (t * eraSpeed) % 140;
    c.fillStyle = '#47463e';
    c.fillRect(0, y - 8, SCENE_W, 8);
    for (let px = -140 - pOff; px < SCENE_W + 140; px += 140) {
      rrect(c, px, y - 28, 10, 26, 2, '#5c4b37', 2.2);
    }
  } else {
    c.fillStyle = isNeon ? '#00f5ff' : 'rgba(235,240,248,0.34)';
    c.fillRect(0, y + 6, SCENE_W, 3);
    c.fillRect(0, y + h - 9, SCENE_W, 3);
    c.strokeStyle = isNeon ? '#ff2a85' : isFlir ? 'rgba(255,176,32,0.55)' : 'rgba(255,214,102,0.65)';
    c.lineWidth = 4.5;
    c.setLineDash([42, 30]);
    c.lineDashOffset = t * eraSpeed;
    c.beginPath();
    c.moveTo(0, y + h / 2);
    c.lineTo(SCENE_W, y + h / 2);
    c.stroke();
    c.setLineDash([]);

    // Plane 4: Steel highway guardrail + concrete Jersey barriers along upper shoulder
    const gOff = (t * eraSpeed) % 160;
    for (let gx = -160 - gOff; gx < SCENE_W + 160; gx += 160) {
      rrect(c, gx + 4, y - 24, 9, 22, 2, '#334155', 2);
    }
    rrect(c, -4, y - 22, SCENE_W + 8, 9, 2, isNeon ? '#1e0a42' : '#7c8798', 2.4);
    c.fillStyle = isNeon ? 'rgba(0,245,255,0.6)' : 'rgba(255,255,255,0.35)';
    c.fillRect(0, y - 20, SCENE_W, 2.5);
    // Concrete Jersey barrier blocks along foreground lower shoulder edge
    const jbOff = (t * eraSpeed) % 240;
    for (let jx = -240 - jbOff; jx < SCENE_W + 240; jx += 240) {
      poly(
        c,
        [[jx, y + h + 6], [jx + 94, y + h + 6], [jx + 86, y + h - 12], [jx + 8, y + h - 12]],
        isNeon ? '#1e0a42' : '#647082',
        2.5,
      );
      c.fillStyle = isNeon ? '#ff2a85' : '#f59e0b';
      c.fillRect(jx + 16, y + h - 10, 14, 4);
    }
  }
}

function dust(c: C, x: number, y: number, k: number, n = 6) {
  for (let d = 0; d < n; d++) {
    c.fillStyle =
      _activeStyle === 'WAR_DOC_MUTED'
        ? `rgba(148,156,168,${Math.max(0.05, 0.34 - d * 0.04)})`
        : `rgba(175,154,122,${Math.max(0.03, 0.24 - d * 0.036)})`;
    c.beginPath();
    c.arc(x - d * 34 * k, y - d * 5, (20 + d * 7) * k, 0, Math.PI * 2);
    c.fill();
  }
}

function heli(s: S, rawTh: FactionTheme, x: number, y: number, k: number, flip = false) {
  const { c, t, stylePreset } = s;
  const th = styleTheme(s, rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const hover = Math.sin(t * 3.6 + x * 0.02) * 5;
  c.save();
  c.translate(x, y + hover);
  c.scale(flip ? -k : k, k);

  if (isFlir) glowAt(c, -20, -24, 58, '#ffb020', 0.65);

  c.strokeStyle = isNeon ? th.primary : styleInk();
  c.lineWidth = 5 * styleLwScale();
  c.beginPath();
  c.moveTo(-34, 28);
  c.lineTo(38, 28);
  c.moveTo(-18, 16);
  c.lineTo(-22, 28);
  c.moveTo(18, 16);
  c.lineTo(22, 28);
  c.stroke();

  poly(c, [[-68, -2], [-146, -10], [-146, 2], [-64, 12]], th.armor, 3.2);
  poly(c, [[-144, -10], [-154, -38], [-138, -38], [-128, -8]], th.armor, 2.5);
  poly(c, [[-146, -18], [-150, -27], [-134, -27], [-130, -18]], th.primary, 0);
  c.fillStyle = isNeon ? withAlpha(th.primary, 0.35) : 'rgba(225,238,250,0.42)';
  c.beginPath();
  c.arc(-146, -24, 18, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.6)';
  c.lineWidth = 2;
  c.beginPath();
  const trA = t * 42;
  c.moveTo(-146 + Math.cos(trA) * 16, -24 + Math.sin(trA) * 16);
  c.lineTo(-146 - Math.cos(trA) * 16, -24 - Math.sin(trA) * 16);
  c.stroke();

  poly(c, [[-74, 0], [-30, -25], [46, -20], [64, 6], [22, 22], [-62, 16]], th.armor, 3.4);
  rrect(c, -40, -30, 56, 12, 5, isFlir ? '#f59e0b' : th.armorHighlight, 2.5);
  rrect(c, -18, 4, 34, 10, 4, shadeHex(th.armor, -0.25), 2.2);
  poly(c, [[16, -18], [46, -15], [56, 3], [16, 5]], isNeon ? th.visor : isFlir ? '#fef08a' : '#b9e2ff', 2.4);
  c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(24, -13);
  c.lineTo(42, -11);
  c.stroke();
  c.beginPath();
  c.arc(58, 12, 7, 0, Math.PI * 2);
  fs(c, '#1e2634', 2);
  if (Math.sin(t * 9) > 0.3) glowAt(c, -144, -38, 22, '#ff3b3b', 0.85);

  c.strokeStyle = styleInk();
  c.lineWidth = 6 * styleLwScale();
  c.beginPath();
  c.moveTo(-10, -28);
  c.lineTo(-10, -42);
  c.stroke();
  c.fillStyle = isNeon ? withAlpha(th.primary, 0.3) : 'rgba(225,238,250,0.28)';
  c.beginPath();
  c.ellipse(-10, -42, 148, 8, 0, 0, Math.PI * 2);
  c.fill();
  const sw = Math.cos(t * 58) * 144;
  c.fillStyle = isNeon ? th.primary : 'rgba(255,255,255,0.72)';
  c.fillRect(-10 - Math.abs(sw) - 18, -44.5, (Math.abs(sw) + 18) * 2, 4.5);

  c.restore();
}

function truck(
  s: S,
  rawTh: FactionTheme,
  x: number,
  y: number,
  k: number,
  flip: boolean,
  cargo: 'gun' | 'fuel' | 'missile' | 'troops' | 'tank',
  ang = 0.4,
  flag = true,
  moving = true,
) {
  const { c, t, stylePreset } = s;
  const th = styleTheme(s, rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const vibe = Math.sin(t * 2.4 + x * 0.04) * 1.0;
  const wheelA = moving ? t * 9.5 : 0;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  contactShadow(c, 5, 39, 134, 11, 0.48);
  if (isFlir) glowAt(c, 92, -20, 48, '#ffb020', 0.52);

  c.translate(0, vibe);
  rrect(c, -122, -6, 254, 22, 8, '#20252e', 3.4);
  for (const wx of [-90, -50, 50, 100]) {
    c.beginPath();
    c.arc(wx, 20, 19.5, 0, Math.PI * 2);
    fs(c, '#161a22', 3);
    c.beginPath();
    c.arc(wx, 20, 8.5, 0, Math.PI * 2);
    fs(c, isNeon ? th.primary : '#6b7482', 2);
    c.strokeStyle = '#1b2028';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(wx + Math.cos(wheelA) * 7, 20 + Math.sin(wheelA) * 7);
    c.lineTo(wx - Math.cos(wheelA) * 7, 20 - Math.sin(wheelA) * 7);
    c.stroke();
  }
  poly(c, [[60, -6], [60, -64], [102, -64], [130, -24], [130, -6]], th.armorHighlight, 3.4);
  poly(c, [[74, -55], [99, -55], [116, -28], [74, -28]], isNeon ? th.visor : '#bce3ff', 2.2);
  c.strokeStyle = 'rgba(255,255,255,0.72)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(64, -62);
  c.lineTo(100, -62);
  c.stroke();
  c.fillStyle = '#fff3b0';
  c.fillRect(123, -18, 7, 6);

  rrect(c, -120, -16, 174, 14, 4, shadeHex(th.armor, -0.3), 3);
  if (cargo === 'fuel') {
    c.beginPath();
    c.roundRect(-114, -68, 162, 54, 26);
    fs(c, th.armor, 3.5);
    c.fillStyle = th.primary;
    c.fillRect(-60, -68, 14, 54);
  } else if (cargo === 'troops') {
    poly(c, [[-116, -16], [-116, -78], [-30, -86], [52, -78], [52, -16]], shadeHex(th.armor, -0.1), 3.5);
    c.fillStyle = th.primary;
    c.fillRect(-116, -48, 168, 6);
  } else if (cargo === 'gun') {
    rrect(c, -92, -42, 92, 30, 6, th.armor, 3.2);
    c.save();
    c.translate(-30, -34);
    c.rotate(-ang);
    rrect(c, -10, -8, 194, 15, 5, isFlir ? '#f59e0b' : shadeHex(th.armor, -0.38), 3);
    c.restore();
  } else if (cargo === 'missile') {
    rrect(c, -112, -34, 152, 22, 6, th.armor, 3.2);
    c.save();
    c.translate(-100, -34);
    c.rotate(-ang);
    rrect(c, 0, -22, 222, 40, 14, isNeon ? '#1a0a3d' : '#d8dde6', 3.5);
    poly(c, [[222, -22], [264, -2], [222, 18]], th.primary, 3);
    c.fillStyle = th.primary;
    c.fillRect(110, -22, 16, 40);
    c.restore();
  } else {
    rrect(c, -116, -26, 170, 16, 4, '#3a424e', 3);
    c.save();
    c.translate(-30, -26);
    c.scale(0.5, 0.5);
    poly(c, [[-80, 0], [-70, -22], [70, -22], [84, 0]], th.armor, 4);
    poly(c, [[-30, -22], [-20, -46], [30, -46], [40, -22]], th.armorHighlight, 4);
    rrect(c, 20, -40, 110, 10, 3, shadeHex(th.armor, -0.4), 3);
    c.restore();
  }
  c.restore();
  if (flag) {
    const dir = flip ? -1 : 1;
    drawMountedFlag(c, rawTh, x + dir * 92 * k, y + vibe * k - 64 * k, 30 * k, t, {
      mount: 'turret',
      staffHeight: 70 * k,
      flip,
      side: sideOf(s, rawTh),
    });
  }
}

const IFV_RIG_SPEC = {
  hullW: 224,
  hullRatio: 301 / 900,
  ringXFrac: 0.495,
  ringYFrac: 0.19,
  turretW: 118,
  turretRatio: 495 / 900,
  turretPivotXFrac: 0.47,
  turretPivotYFrac: 0.955,
  mantletXFrac: 0.805,
  mantletYFrac: 0.625,
  barrelW: 114,
  barrelRatio: 138 / 900,
  barrelPivotXFrac: 0.11,
  barrelPivotYFrac: 0.46,
  barrelBoreEndFrac: 0.985,
} as const;

const MLRS_RIG_SPEC = {
  chassisW: 326,
  chassisRatio: 374 / 900,
  ringXFrac: 0.292,
  ringYFrac: 0.445,
  podW: 204,
  podRatio: 365 / 900,
  podPivotXFrac: 0.34,
  podPivotYFrac: 0.9,
  podMuzzleXFrac: 0.88,
  podMuzzleYFrac: 0.56,
  podExhaustXFrac: 0.04,
  podExhaustYFrac: 0.56,
  rocketW: 112,
  rocketRatio: 186 / 900,
} as const;

function getMlrsLaunchGeometry(
  x: number,
  y: number,
  k: number,
  podAng: number,
  flip = false,
  stylePreset: StylePreset = 'BORDERLANDS_INK',
  era: HistoricalEra = 'MODERN',
): { muzzleX: number; muzzleY: number; exhaustX: number; exhaustY: number; angle: number } {
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const mlrsLauncher = era === 'MODERN' && !isNeon && !isFlir ? getMlrsLauncherImages() : null;
  let ringX = -64;
  let ringY = -32;
  let localMuzzleX = 148;
  let localMuzzleY = -16;
  let localExhaustX = -24;
  let localExhaustY = -16;

  if (mlrsLauncher) {
    const chW = MLRS_RIG_SPEC.chassisW;
    const chH = chW * MLRS_RIG_SPEC.chassisRatio;
    const chX = -chW * 0.5;
    const chY = 47 - chH;
    ringX = chX + MLRS_RIG_SPEC.ringXFrac * chW;
    ringY = chY + MLRS_RIG_SPEC.ringYFrac * chH;
    const podW = MLRS_RIG_SPEC.podW;
    const podH = podW * MLRS_RIG_SPEC.podRatio;
    localMuzzleX = (MLRS_RIG_SPEC.podMuzzleXFrac - MLRS_RIG_SPEC.podPivotXFrac) * podW;
    localMuzzleY = (MLRS_RIG_SPEC.podMuzzleYFrac - MLRS_RIG_SPEC.podPivotYFrac) * podH;
    localExhaustX = (MLRS_RIG_SPEC.podExhaustXFrac - MLRS_RIG_SPEC.podPivotXFrac) * podW;
    localExhaustY = (MLRS_RIG_SPEC.podExhaustYFrac - MLRS_RIG_SPEC.podPivotYFrac) * podH;
  }

  const cosA = Math.cos(podAng);
  const sinA = Math.sin(podAng);
  const lxM = ringX + localMuzzleX * cosA - localMuzzleY * sinA;
  const lyM = ringY + localMuzzleX * sinA + localMuzzleY * cosA;
  const lxE = ringX + localExhaustX * cosA - localExhaustY * sinA;
  const lyE = ringY + localExhaustX * sinA + localExhaustY * cosA;
  const dir = flip ? -1 : 1;

  return {
    muzzleX: x + dir * k * lxM,
    muzzleY: y + k * lyM,
    exhaustX: x + dir * k * lxE,
    exhaustY: y + k * lyE,
    angle: flip ? Math.PI - podAng : podAng,
  };
}

function drawMlrsRocket(s: S, rawTh: FactionTheme, x: number, y: number, ang: number, k: number, tIdx = 0) {
  const { c, t, stylePreset, era } = s;
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const rocketImg = era === 'MODERN' && !isNeon && !isFlir ? getMlrsRocketImage() : null;

  if (rocketImg) {
    const rW = MLRS_RIG_SPEC.rocketW;
    const rH = rW * MLRS_RIG_SPEC.rocketRatio;
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.scale(k, k);
    const flen = 92 + Math.sin((t + tIdx) * 58) * 15;
    glowAt(c, -rW * 0.56, 0, 50, '#ff8a2a', 0.62);
    const g = c.createLinearGradient(-rW * 0.45, 0, -rW * 0.45 - flen, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, 'rgba(255,165,45,0.92)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-rW * 0.45, -7);
    c.lineTo(-rW * 0.45 - flen, 0);
    c.lineTo(-rW * 0.45, 7);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-rW * 0.45, -2.8);
    c.lineTo(-rW * 0.45 - 24, 0);
    c.lineTo(-rW * 0.45, 2.8);
    c.closePath();
    c.fill();
    c.drawImage(rocketImg, -rW * 0.5, -rH * 0.5, rW, rH);
    c.restore();
    return;
  }

  missile(c, x, y, ang, k, rawTh.primary, t + tIdx, true, rawTh);
}

function drawMlrsRig(
  s: S,
  rawTh: FactionTheme,
  x: number,
  y: number,
  k: number,
  podAng: number,
  flip = false,
  armedGlow = false,
  flag = false,
) {
  const { c, t, stylePreset, era } = s;
  const th = styleTheme(s, rawTh);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const mlrsLauncher = era === 'MODERN' && !isNeon && !isFlir ? getMlrsLauncherImages() : null;

  if (mlrsLauncher) {
    const chW = MLRS_RIG_SPEC.chassisW;
    const chH = chW * MLRS_RIG_SPEC.chassisRatio;
    const chX = -chW * 0.5;
    const chY = 47 - chH;
    const ringX = chX + MLRS_RIG_SPEC.ringXFrac * chW;
    const ringY = chY + MLRS_RIG_SPEC.ringYFrac * chH;
    const podW = MLRS_RIG_SPEC.podW;
    const podH = podW * MLRS_RIG_SPEC.podRatio;
    const tintStrength = rawTh.id ? 0.2 : 0;
    const chassisImg = getTintedRigPart(mlrsLauncher.chassis, th.armor, tintStrength);
    const podImg = getTintedRigPart(mlrsLauncher.pod, th.armor, tintStrength);

    c.save();
    c.translate(x, y);
    c.scale(flip ? -k : k, k);
    contactShadow(c, 0, 44, 168, 12, 0.5);

    c.drawImage(chassisImg, chX, chY, chW, chH);

    c.save();
    c.translate(ringX, ringY);
    c.rotate(podAng);
    c.drawImage(
      podImg,
      -MLRS_RIG_SPEC.podPivotXFrac * podW,
      -MLRS_RIG_SPEC.podPivotYFrac * podH,
      podW,
      podH,
    );
    if (armedGlow) {
      glowAt(
        c,
        (MLRS_RIG_SPEC.podMuzzleXFrac - MLRS_RIG_SPEC.podPivotXFrac) * podW,
        (MLRS_RIG_SPEC.podMuzzleYFrac - MLRS_RIG_SPEC.podPivotYFrac) * podH,
        24,
        '#ff4a4a',
        0.45,
      );
    }
    c.restore();

    c.restore();
    if (flag) {
      const dir = flip ? -1 : 1;
      drawMountedFlag(c, rawTh, x + dir * 92 * k, y - 84 * k, 30 * k, t, {
        mount: 'turret',
        staffHeight: 70 * k,
        flip,
        side: sideOf(s, rawTh),
      });
    }
    return;
  }

  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  contactShadow(c, 0, 44, 168, 12, 0.5);

  rrect(c, -154, 0, 308, 28, 12, '#202630', 3.4);
  for (let i = -112; i <= 112; i += 45) {
    c.beginPath();
    c.arc(i, 30, 16, 0, Math.PI * 2);
    fs(c, '#181c24', 3);
    c.beginPath();
    c.arc(i, 30, 6.5, 0, Math.PI * 2);
    fs(c, '#606b7d', 2);
  }
  rrect(c, -152, -32, 304, 34, 8, th.armor, 3.4);
  rrect(c, 70, -78, 78, 48, 8, th.armorHighlight, 3.4);
  c.fillStyle = th.visor;
  c.fillRect(112, -68, 28, 15);
  rrect(c, -148, 18, 12, 24, 2, '#5a6475', 2);
  rrect(c, 136, 18, 12, 24, 2, '#5a6475', 2);

  c.save();
  c.translate(-64, -32);
  c.strokeStyle = '#aeb8c6';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(78, 2);
  c.lineTo(Math.cos(podAng) * 86, Math.sin(podAng) * 86);
  c.stroke();

  c.rotate(podAng);
  rrect(c, -14, -44, 178, 56, 8, th.armor, 3.8);
  c.strokeStyle = 'rgba(255,255,255,0.6)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-10, -42);
  c.lineTo(158, -42);
  c.stroke();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      const tx = 148 - i * 18;
      const ty = -28 + j * 24;
      c.fillStyle = '#0c121e';
      c.beginPath();
      c.arc(tx, ty, 6.5, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = armedGlow ? '#ff4a4a' : th.armorHighlight;
      c.lineWidth = 1.8;
      c.stroke();
    }
  }
  c.restore();
  c.restore();
  if (flag) {
    const dir = flip ? -1 : 1;
    drawMountedFlag(c, rawTh, x + dir * 92 * k, y - 78 * k, 30 * k, t, {
      mount: 'turret',
      staffHeight: 70 * k,
      flip,
      side: sideOf(s, rawTh),
    });
  }
}

function getIfvMuzzleWorldPos(
  s: S,
  _rawTh: FactionTheme,
  x: number,
  y: number,
  k: number,
  flip = false,
  gun = 0,
  recoil = 0,
): { x: number; y: number; angle: number } {
  const { t, stylePreset, era } = s;
  const vibe = Math.sin(t * 2.6 + x * 0.05) * 1.0;
  const recoilSlide = Math.min(0, -Math.abs(recoil));
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const ifvRig = era === 'MODERN' && !isNeon && !isFlir ? getIfvRigImages() : null;
  let lx = 0;
  let ly = 0;

  if (ifvRig) {
    const hullH = IFV_RIG_SPEC.hullW * IFV_RIG_SPEC.hullRatio;
    const hullX = -IFV_RIG_SPEC.hullW * 0.5;
    const hullY = 41 - hullH;
    const ringX = hullX + IFV_RIG_SPEC.ringXFrac * IFV_RIG_SPEC.hullW;
    const ringY = hullY + IFV_RIG_SPEC.ringYFrac * hullH;
    const turretH = IFV_RIG_SPEC.turretW * IFV_RIG_SPEC.turretRatio;
    const turretX = ringX - IFV_RIG_SPEC.turretPivotXFrac * IFV_RIG_SPEC.turretW;
    const turretY = ringY - IFV_RIG_SPEC.turretPivotYFrac * turretH;
    const mantletX = turretX + IFV_RIG_SPEC.mantletXFrac * IFV_RIG_SPEC.turretW;
    const mantletY = turretY + IFV_RIG_SPEC.mantletYFrac * turretH;
    const localTipX = (IFV_RIG_SPEC.barrelBoreEndFrac - IFV_RIG_SPEC.barrelPivotXFrac) * IFV_RIG_SPEC.barrelW + recoilSlide;
    lx = mantletX + Math.cos(gun) * localTipX;
    ly = vibe + mantletY + Math.sin(gun) * localTipX;
  } else {
    const localTipX = 104 + recoilSlide;
    lx = 34 + Math.cos(gun) * localTipX;
    ly = vibe - 51.5 + Math.sin(gun) * localTipX;
  }

  return {
    x: x + (flip ? -1 : 1) * k * lx,
    y: y + k * ly,
    angle: flip ? Math.PI - gun : gun,
  };
}

function ifv(s: S, th: FactionTheme, x: number, y: number, k: number, flip = false, flag = true, gun = 0, recoil = 0, moving = true) {
  const { c, t, stylePreset, era } = s;
  const themed = styleTheme(s, th);
  const vibe = Math.sin(t * 2.6 + x * 0.05) * 1.0;
  const wheelA = moving ? t * 10 : 0;
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isFlir = stylePreset === 'FLIR_RECON';
  const ifvRig = era === 'MODERN' && !isNeon && !isFlir ? getIfvRigImages() : null;

  if (ifvRig) {
    const tintStrength = th.id ? 0.2 : 0;
    const hullImg = getTintedRigPart(ifvRig.hull, themed.armor, tintStrength);
    const turretImg = getTintedRigPart(ifvRig.turret, themed.armor, tintStrength);
    const barrelImg = getTintedRigPart(ifvRig.barrel, themed.armor, tintStrength * 0.85);
    const hullW = IFV_RIG_SPEC.hullW;
    const hullH = hullW * IFV_RIG_SPEC.hullRatio;
    const hullX = -hullW * 0.5;
    const hullY = 41 - hullH;
    const ringX = hullX + IFV_RIG_SPEC.ringXFrac * hullW;
    const ringY = hullY + IFV_RIG_SPEC.ringYFrac * hullH;
    const turretW = IFV_RIG_SPEC.turretW;
    const turretH = turretW * IFV_RIG_SPEC.turretRatio;
    const turretX = ringX - IFV_RIG_SPEC.turretPivotXFrac * turretW;
    const turretY = ringY - IFV_RIG_SPEC.turretPivotYFrac * turretH;
    const mantletX = turretX + IFV_RIG_SPEC.mantletXFrac * turretW;
    const mantletY = turretY + IFV_RIG_SPEC.mantletYFrac * turretH;
    const barrelW = IFV_RIG_SPEC.barrelW;
    const barrelH = barrelW * IFV_RIG_SPEC.barrelRatio;
    const recoilSlide = Math.min(0, -Math.abs(recoil));

    c.save();
    c.translate(x, y);
    c.scale(flip ? -k : k, k);
    const ifvBounce = Math.sin(t * 8.4 + x * 0.11) * 1.2 + Math.cos(t * 13.0 + x * 0.06) * 0.5;
    const ifvPitch = Math.sin(t * 5.2 + x * 0.05) * 0.011;
    contactShadow(c, 0, 40, 114, 11, 0.48);
    c.translate(0, vibe + ifvBounce);
    c.rotate(ifvPitch);

    // 1. Hull grounded on road
    c.drawImage(hullImg, hullX, hullY, hullW, hullH);

    // Animated road-wheel/tread scroll shimmer along lower suspension band
    const ifvScroll = ((flip ? -t : t) * 92) % 20;
    c.save();
    c.globalAlpha = 0.36;
    c.strokeStyle = '#e2e8f0';
    c.lineWidth = 2.2;
    for (let tx = -78 + ifvScroll; tx <= 78; tx += 20) {
      c.beginPath();
      c.moveTo(tx, 35);
      c.lineTo(tx + 6, 35);
      c.stroke();
    }
    c.restore();
    // 2. Turret seated on turret ring
    c.drawImage(turretImg, turretX, turretY, turretW, turretH);
    // 3. Autocannon barrel anchored to mantlet with damped recoil slide
    c.save();
    c.translate(mantletX, mantletY);
    c.rotate(gun);
    c.drawImage(
      barrelImg,
      -IFV_RIG_SPEC.barrelPivotXFrac * barrelW + recoilSlide,
      -IFV_RIG_SPEC.barrelPivotYFrac * barrelH,
      barrelW,
      barrelH,
    );
    c.restore();

    c.restore();
    if (flag) {
      drawTurretFlag(c, th, x + (flip ? 14 : -14) * k, y + vibe * k - 68 * k, k, t, flip, sideOf(s, th));
    }
    return;
  }

  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Grounded contact shadow beneath 8x8 tires
  contactShadow(c, 0, 40, 112, 11, 0.48);

  c.translate(0, vibe);
  poly(c, [[-102, 0], [-94, -36], [70, -36], [108, -8], [102, 14], [-98, 14]], th.armor, 3.6);
  // Panel seam lines & side reactive plates
  c.strokeStyle = 'rgba(9,13,22,0.45)';
  c.lineWidth = 2;
  for (let px = -56; px <= 40; px += 48) {
    c.beginPath();
    c.moveTo(px, -34);
    c.lineTo(px, 12);
    c.stroke();
  }
  // Autocannon turret + twin ATGM pod
  poly(c, [[-32, -36], [-22, -64], [42, -64], [54, -36]], th.armorHighlight, 3.5);
  rrect(c, -22, -74, 34, 12, 3, shadeHex(th.armor, -0.25), 2.4);
  const recoilSlide = Math.min(0, -Math.abs(recoil));
  c.save();
  c.translate(34 + recoilSlide, -51.5);
  c.rotate(gun);
  rrect(c, 0, -4.5, 104, 9, 3, shadeHex(th.armor, -0.45), 2.6);
  c.restore();
  c.fillStyle = th.visor;
  c.fillRect(-62, -26, 14, 8);
  c.fillRect(-38, -26, 14, 8);
  c.fillRect(62, -26, 16, 7);

  // Directional top rim highlight
  c.strokeStyle = 'rgba(255,255,255,0.65)';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(-20, -62.5);
  c.lineTo(40, -62.5);
  c.moveTo(-90, -34.5);
  c.lineTo(68, -34.5);
  c.stroke();

  for (const wx of [-70, -22, 26, 74]) {
    c.beginPath();
    c.arc(wx, 20, 20, 0, Math.PI * 2);
    fs(c, '#161b23', 3);
    c.beginPath();
    c.arc(wx, 20, 8.5, 0, Math.PI * 2);
    fs(c, '#586272', 2);
    c.strokeStyle = '#141820';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(wx + Math.cos(wheelA) * 7, 20 + Math.sin(wheelA) * 7);
    c.lineTo(wx - Math.cos(wheelA) * 7, 20 - Math.sin(wheelA) * 7);
    c.stroke();
  }
  c.fillStyle = th.primary;
  c.fillRect(-96, -8, 194, 6);
  c.restore();
  if (flag) {
    drawTurretFlag(c, th, x + (flip ? 14 : -14) * k, y + vibe * k - 64 * k, k, t, flip, sideOf(s, th));
  }
}

function officer(
  s: S,
  th: FactionTheme,
  x: number,
  y: number,
  k: number,
  arm: number,
  flip = false,
  opts?: { lean?: number; rimColor?: string; pose?: 'slam' | 'diplomat' | 'idle'; hideArm?: boolean }
) {
  const { c } = s;
  const lean = opts?.lean ?? 0;
  const rimColor = opts?.rimColor ?? '#b8d8ff';
  const pose = opts?.pose ?? 'idle';
  const hideArm = opts?.hideArm ?? false;
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);

  // Ground/table cast shadow behind/under torso
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.beginPath();
  c.ellipse(6, 18, 56, 16, 0, 0, Math.PI * 2);
  c.fill();

  const breath = Math.sin(s.t * 2.4 + x * 0.015) * 1.4;
  c.save();
  c.translate(0, breath);
  c.rotate(lean);

  // Back shoulder layer for silhouette depth
  rrect(c, -52, -108, 104, 126, 26, shadeHex(th.armor, -0.32), 3.5);

  // Structured uniform / diplomatic jacket torso
  const bodyGrad = c.createLinearGradient(-48, -112, 48, 16);
  bodyGrad.addColorStop(0, shadeHex(th.armor, 0.08));
  bodyGrad.addColorStop(0.55, th.armor);
  bodyGrad.addColorStop(1, shadeHex(th.armor, -0.34));
  rrect(c, -48, -112, 96, 130, 22, th.armor, 4);
  c.save();
  c.beginPath();
  c.roundRect(-48, -112, 96, 130, 22);
  c.clip();
  c.fillStyle = bodyGrad;
  c.fillRect(-48, -112, 96, 130);
  // Subtle right-side shadow fold
  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.fillRect(10, -112, 40, 130);
  c.restore();

  // Crisp shirt collar & tie + jacket lapels
  poly(c, [[-16, -112], [16, -112], [6, -72], [-6, -72]], '#eef2f7', 2);
  poly(c, [[-5, -108], [5, -108], [7, -64], [0, -56], [-7, -64]], th.primary, 1.5);
  poly(c, [[-34, -110], [-14, -110], [-8, -62], [-24, -76]], shadeHex(th.armor, -0.18), 2);
  poly(c, [[34, -110], [14, -110], [8, -62], [24, -76]], shadeHex(th.armor, -0.24), 2);

  // Gold epaulettes & chest ribbon rack (military) or lapel pin (diplomat)
  if (pose !== 'diplomat') {
    rrect(c, -48, -113, 24, 9, 3, '#e5b84b', 2);
    rrect(c, 24, -113, 24, 9, 3, '#c89b32', 2);
    // Ribbon bar
    c.fillStyle = th.primary;
    c.fillRect(-34, -84, 8, 7);
    c.fillStyle = '#f2c14e';
    c.fillRect(-26, -84, 8, 7);
    c.fillStyle = '#d9483b';
    c.fillRect(-18, -84, 8, 7);
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.strokeRect(-34, -84, 24, 7);
    // Belt & brass buckle
    c.fillStyle = '#181c24';
    c.fillRect(-46, -24, 92, 11);
    c.fillStyle = '#e5b84b';
    c.fillRect(-8, -25, 16, 13);
  } else {
    // Diplomatic faction lapel pin
    c.fillStyle = th.primary;
    c.beginPath();
    c.arc(-20, -82, 4.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#f2c14e';
    c.lineWidth = 1.5;
    c.stroke();
  }

  // Neck + sculpted head with shading
  rrect(c, -11, -126, 22, 20, 6, '#c49d7a', 2.5);
  c.beginPath();
  c.ellipse(0, -142, 24, 28, 0, 0, Math.PI * 2);
  fs(c, '#dbb997', 3.5);
  // Shadow half of face
  c.save();
  c.beginPath();
  c.ellipse(0, -142, 24, 28, 0, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = 'rgba(20,16,24,0.22)';
  c.fillRect(-26, -172, 22, 60);
  c.restore();
  // Brow, eye & determined jaw hint
  c.strokeStyle = '#241a16';
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(4, -146);
  c.lineTo(17, -144);
  c.moveTo(-12, -145);
  c.lineTo(-2, -146);
  c.stroke();
  c.fillStyle = '#1a1514';
  c.beginPath();
  c.arc(10, -140, 2.3, 0, Math.PI * 2);
  c.arc(-7, -140, 2.1, 0, Math.PI * 2);
  c.fill();

  if (pose !== 'diplomat') {
    // Peaked officer visor cap
    poly(c, [[-28, -156], [-32, -174], [30, -178], [26, -156]], th.armorHighlight, 3);
    c.fillStyle = '#141923';
    c.fillRect(-26, -161, 52, 7);
    // Glossy visor brim
    poly(c, [[6, -156], [34, -152], [28, -146], [2, -152]], '#0e121a', 2.5);
    // Gold cap emblem
    c.fillStyle = '#f2c14e';
    c.beginPath();
    c.arc(4, -168, 5, 0, Math.PI * 2);
    c.fill();
  } else {
    // Sculpted diplomatic hair
    c.beginPath();
    c.arc(0, -149, 25, Math.PI * 0.92, Math.PI * 2.08);
    c.lineTo(22, -142);
    c.lineTo(-22, -142);
    c.closePath();
    fs(c, '#252a36', 2.5);
  }

  // Crisp overhead/key rim highlight along shoulder & cap/head
  c.strokeStyle = withAlpha(rimColor, 0.72);
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-45, -94);
  c.quadraticCurveTo(-44, -112, -18, -113);
  c.moveTo(-26, -172);
  c.lineTo(24, -176);
  c.stroke();

  // Articulated arm: raised (arm=1) or slammed/forward (arm=0)
  if (!hideArm) {
    c.save();
    c.translate(38, -92);
    const upperAng = pose === 'slam' ? -0.95 + (1 - arm) * 1.45 : -0.75 + (1 - arm) * 1.25;
    const foreAng = pose === 'slam' ? (arm > 0.5 ? -0.55 : 0.35) : 0.25;
    c.rotate(upperAng);

    // Upper arm
    c.lineCap = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 28;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(42, 0);
    c.stroke();
    c.strokeStyle = th.armor;
    c.lineWidth = 20;
    c.stroke();

    // Elbow pivot -> forearm
    c.translate(42, 0);
    c.rotate(foreAng);
    c.strokeStyle = INK;
    c.lineWidth = 25;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(42, 0);
    c.stroke();
    c.strokeStyle = shadeHex(th.armor, 0.06);
    c.lineWidth = 17;
    c.stroke();

    // Cuff gold rank bands + rim highlight
    c.strokeStyle = '#e5b84b';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(30, -8);
    c.lineTo(30, 8);
    c.moveTo(35, -8);
    c.lineTo(35, 8);
    c.stroke();

    c.strokeStyle = withAlpha(rimColor, 0.6);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(4, -9);
    c.lineTo(38, -9);
    c.stroke();

    // Clenched fist / hand
    rrect(c, 39, -11, 22, 22, 7, '#dbb997', 3);
    c.strokeStyle = 'rgba(20,16,24,0.35)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(46, -9);
    c.lineTo(46, 9);
    c.moveTo(52, -9);
    c.lineTo(52, 9);
    c.stroke();
    c.restore();
  }

  c.restore();
  c.restore();
}

function posterDoc(c: C, x: number, y: number, w: number, h: number) {
  rrect(c, x, y, w, h, 4, '#f3efe4', 4);
  c.fillStyle = 'rgba(60,60,70,0.5)';
  for (let i = 0; i < Math.floor(h / 26) - 1; i++) c.fillRect(x + 20, y + 26 + i * 26, w - 40 - ((i * 37) % 80), 6);
}

function renderArtilleryOrBarrageScene(s: S, forceGridMode: boolean): void {
  const { c, t, u, b, r } = s;
  const narText = `${s.narration ?? ''} ${s.p.subtitle ?? ''}`;
  const isGridBarrage =
    forceGridMode ||
    /\b(mortar|mortars|artillery\s+barrage|barrage|shelling)\b/i.test(narText) ||
    s.cameraMode === 'BIRDS_EYE_OVERWATCH' ||
    s.cameraMode === 'TACTICAL_MAP';

  if (isGridBarrage) {
    // Zoomed-out tactical "box/grid" barrage mode showing terrain mortar & artillery impacts
    backdrop(s, 0.48);
    clouds(s, 300, 4, 0.14);
    mountains(s, 760, shadeHex(LIGHTS[s.p.light].ground, -0.26), 240, 2.3, true);
    ground(s, 760, 0.04);

    // Tactical grid lines & boxed sector coordinates across terrain (y = 770..1210, clear of safe zones)
    c.save();
    c.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    c.lineWidth = 1.6;
    for (let gx = -120; gx <= SCENE_W + 180; gx += 110) {
      c.beginPath();
      c.moveTo(gx + 55, 765);
      c.lineTo(gx - 95, 1225);
      c.stroke();
    }
    for (let gy = 785; gy <= 1205; gy += 68) {
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(SCENE_W, gy);
      c.stroke();
    }
    c.restore();

    const targets = [
      { tx: 490, ty: 865, sx: 145, sy: 1095, rate: 0.72, phase: 0.05 },
      { tx: 665, ty: 940, sx: 215, sy: 1135, rate: 0.72, phase: 0.30 },
      { tx: 815, ty: 830, sx: 165, sy: 1105, rate: 0.72, phase: 0.56 },
      { tx: 935, ty: 985, sx: 255, sy: 1165, rate: 0.72, phase: 0.80 },
    ];

    // Draw boxed target sector brackets on the terrain
    for (let i = 0; i < targets.length; i++) {
      const tg = targets[i];
      const boxW = 104;
      const boxH = 54;
      const bx = tg.tx - boxW / 2;
      const by = tg.ty - boxH / 2;
      const pulse = (t * tg.rate + tg.phase) % 1;
      const isHot = pulse > 0.78;
      c.save();
      c.fillStyle = isHot ? 'rgba(239, 68, 68, 0.24)' : 'rgba(245, 158, 11, 0.12)';
      c.fillRect(bx, by, boxW, boxH);
      c.strokeStyle = isHot ? '#f87171' : 'rgba(251, 191, 36, 0.65)';
      c.lineWidth = 2.4;
      const cl = 14;
      c.beginPath();
      c.moveTo(bx, by + cl); c.lineTo(bx, by); c.lineTo(bx + cl, by);
      c.moveTo(bx + boxW - cl, by); c.lineTo(bx + boxW, by); c.lineTo(bx + boxW, by + cl);
      c.moveTo(bx, by + boxH - cl); c.lineTo(bx, by + boxH); c.lineTo(bx + cl, by + boxH);
      c.moveTo(bx + boxW - cl, by + boxH); c.lineTo(bx + boxW, by + boxH); c.lineTo(bx + boxW, by + boxH - cl);
      c.stroke();
      c.restore();
    }

    // Firing mortar/howitzer battery positions in lower-left staging sector
    for (let bi = 0; bi < 2; bi++) {
      const bx = 135 + bi * 115;
      const by = 1110 + bi * 58;
      const fireCyc = (t * 0.72 + bi * 0.28) % 1;
      const rec = fireCyc < 0.2 ? -9 * (1 - fireCyc / 0.2) : 0;
      truck(s, b, bx + rec, by, 0.56, false, 'gun', 0.72);
      if (fireCyc < 0.16) {
        const tipX = bx + rec + 48;
        const tipY = by - 58;
        muzzleFlash(c, tipX, tipY, -0.72, 0.78, t + bi, '#ffad42');
        ring(c, tipX + 8, tipY - 8, 12 + (fireCyc / 0.16) * 32, 'rgba(226,232,240,0.68)', 1 - fireCyc / 0.16, 3);
      }
    }

    // High-arcing glowing shells & terrain mortar blasts across grid boxes
    for (let i = 0; i < targets.length; i++) {
      const tg = targets[i];
      const cyc = (t * tg.rate + tg.phase) % 1;
      const flightEnd = 0.76;

      // Dashed parabolic trajectory preview
      c.save();
      c.strokeStyle = 'rgba(251, 191, 36, 0.28)';
      c.lineWidth = 2;
      c.setLineDash([8, 10]);
      c.beginPath();
      c.moveTo(tg.sx, tg.sy);
      c.quadraticCurveTo((tg.sx + tg.tx) * 0.5 - 30, Math.min(tg.sy, tg.ty) - 430, tg.tx, tg.ty);
      c.stroke();
      c.restore();

      if (cyc < flightEnd) {
        const p = cyc / flightEnd;
        const cxCtrl = (tg.sx + tg.tx) * 0.5 - 30;
        const cyCtrl = Math.min(tg.sy, tg.ty) - 430;
        const inv = 1 - p;
        const px = inv * inv * tg.sx + 2 * inv * p * cxCtrl + p * p * tg.tx;
        const py = inv * inv * tg.sy + 2 * inv * p * cyCtrl + p * p * tg.ty;
        const pTail = Math.max(0, p - 0.12);
        const tInv = 1 - pTail;
        const ptx = tInv * tInv * tg.sx + 2 * tInv * pTail * cxCtrl + pTail * pTail * tg.tx;
        const pty = tInv * tInv * tg.sy + 2 * tInv * pTail * cyCtrl + pTail * pTail * tg.ty;

        c.strokeStyle = '#fb923c';
        c.lineWidth = 4.5;
        c.beginPath();
        c.moveTo(ptx, pty);
        c.lineTo(px, py);
        c.stroke();
        glowAt(c, px, py, 20, '#fde047', 0.9);
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(px, py, 5.5, 0, Math.PI * 2);
        c.fill();
      } else {
        const impP = (cyc - flightEnd) / (1 - flightEnd);
        explosionLightSpill25D(c, tg.tx, tg.ty - 14, 155 * (0.6 + impP * 0.5), tg.ty + 18, '#ff7b24', 0.92 * (1 - impP * 0.45));
        ring(c, tg.tx, tg.ty, 18 + impP * 115, '#fde047', 0.9 * (1 - impP), 4);
        sparks(c, tg.tx, tg.ty - 10, t + i, 14, '#ffd066', 110);
        // Rising terrain blast plume (extra heavy mud & earth clods in WWI)
        for (let sm = 0; sm < 4; sm++) {
          const rise = impP * ((s.era === 'WWI' ? 115 : 75) + sm * 28);
          c.fillStyle = s.era === 'WWI'
            ? `rgba(62, 45, 29, ${(1 - impP) * 0.78})`
            : `rgba(38, 44, 54, ${(1 - impP) * 0.62})`;
          c.beginPath();
          c.arc(tg.tx + (sm - 1.5) * 14, tg.ty - rise, 16 + impP * 28, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    return;
  }

  // Road / Ridge Firing Howitzer Battery (staggered bursts, recoil, muzzle flash, smoke rings, arcing shells & horizon plumes)
  const gunRate = s.era === 'WWI' ? 0.56 : 0.74;
  const moveSpeed = s.era === 'WWI' ? 130 : s.era === 'WWII' ? 215 : 290;
  let burstX = 0;
  let burstY = 0;
  for (let i = 0; i < 3; i++) {
    const cyc = (t * gunRate + i * 0.34) % 1;
    const blastAge = cyc / gunRate;
    burstX += dampedImpactOffset(blastAge, 5.5, 'x');
    burstY += dampedImpactOffset(blastAge, 4.0, 'y');
  }

  c.save();
  c.translate(burstX, burstY);
  marchBase(s, 1000);

  // Distant horizon impact plumes on far right ridge
  const impactSites = [670, 825, 965];
  for (let i = 0; i < impactSites.length; i++) {
    const impX = impactSites[i];
    const impY = 982 - (i % 2) * 12;
    const cyc = (t * gunRate + i * 0.34 + 0.58) % 1;
    if (cyc < 0.46) {
      const p = cyc / 0.46;
      explosionLightSpill25D(c, impX, impY - 26, 130 * (0.5 + p * 0.6), 1008, '#ff7b24', 0.88 * (1 - p * 0.5));
      ring(c, impX, impY - 12, 18 + p * 85, '#fde047', 0.85 * (1 - p), 3.6);
      sparks(c, impX, impY - 18, t + i, 12, '#ffd066', 90);
      if (s.era === 'WWI') {
        for (let md = 0; md < 4; md++) {
          c.fillStyle = `rgba(58, 42, 26, ${0.72 * (1 - p)})`;
          c.beginPath();
          c.arc(impX + (md - 1.5) * 18, impY - p * (110 + md * 24), 14 + p * 24, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    // Persistent distant artillery smoke columns
    for (let k = 0; k < 4; k++) {
      const f = (t * 0.28 + i * 0.31 + k * 0.25) % 1;
      c.fillStyle = s.era === 'WWI'
        ? `rgba(62, 46, 32, ${0.5 * (1 - f)})`
        : `rgba(34, 40, 50, ${0.42 * (1 - f)})`;
      c.beginPath();
      c.arc(impX + f * 34, impY - 14 - f * 145, 16 + f * 32, 0, Math.PI * 2);
      c.fill();
    }
  }

  const barrelAng = 0.64;
  for (let i = 0; i < 3; i++) {
    const k = 0.82 + i * 0.26;
    const baseX = ((u * moveSpeed + 135 + i * 320) % 1220) - 100;
    const baseY = 1150 + i * 105;
    const cyc = (t * gunRate + i * 0.34) % 1;
    const isRecoiling = cyc < 0.24;
    const recFrac = isRecoiling ? 1 - cyc / 0.24 : 0;
    const recoilX = -22 * k * recFrac;
    const x = baseX + recoilX;
    const y = baseY + recFrac * 3.5 * k;

    dust(c, x - 135 * k, y + 34 * k, k * 1.15, 7);
    c.save();
    if (isRecoiling) {
      c.translate(x, y);
      c.rotate(-0.038 * recFrac);
      c.translate(-x, -y);
    }
    truck(s, b, x, y, k, false, 'gun', barrelAng);
    c.restore();

    // Compute exact muzzle tip in world coords: local pivot (-30, -34) + length 186 along -barrelAng
    const tipX = x + (-30 + Math.cos(-barrelAng) * 186) * k;
    const tipY = y + (-34 + Math.sin(-barrelAng) * 186) * k;

    if (cyc < 0.22) {
      const mP = cyc / 0.22;
      explosionLightSpill25D(c, tipX, tipY, 185 * k, y + 36 * k, '#ff8b2c', 0.86 * (1 - mP));
      if (cyc < 0.14) {
        muzzleFlash(c, tipX, tipY, -barrelAng, 1.15 * k * (1 - cyc / 0.14 * 0.4), t + i, '#ffad42');
      }
      // Expanding muzzle blast smoke ring
      const ringDist = mP * 68 * k;
      c.save();
      c.translate(tipX + Math.cos(-barrelAng) * ringDist, tipY + Math.sin(-barrelAng) * ringDist);
      c.rotate(-barrelAng);
      c.strokeStyle = `rgba(226, 232, 240, ${(1 - mP) * 0.72})`;
      c.lineWidth = (4.5 - mP * 2) * k;
      c.beginPath();
      c.ellipse(0, 0, (10 + mP * 22) * k, (22 + mP * 38) * k, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // High-arcing glowing artillery shell soaring upward and off-frame
    if (cyc >= 0.02 && cyc < 0.68) {
      const sP = (cyc - 0.02) / 0.66;
      const sx = tipX + sP * 920;
      const sy = tipY + Math.sin(-barrelAng) * 1120 * sP + 260 * sP * sP;
      const prevP = Math.max(0, sP - 0.08);
      const px = tipX + prevP * 920;
      const py = tipY + Math.sin(-barrelAng) * 1120 * prevP + 260 * prevP * prevP;

      c.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      c.lineWidth = 6 * k;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(sx, sy);
      c.stroke();

      glowAt(c, sx, sy, 26 * k, '#fde047', 0.88);
      c.fillStyle = '#ffffff';
      c.strokeStyle = styleInk();
      c.lineWidth = 2;
      c.beginPath();
      c.arc(sx, sy, 5.5 * k, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }

  c.restore();
}

const PASS3_HELPERS: Record<string, any> = { building,
  CINEMATIC_PALETTE, CX, CY, INK, LIGHTS, SCENE_H, SCENE_W, STAGE_GROUND_Y, angledShadow25D, articulatedPerson25D, backdrop, borderBase, brackets, civilian, clamp01, clouds, contactShadow, dampedBarrelRecoil, dampedImpactOffset, drawAmbientMotes, drawArticulatedLimb25D, drawCameraBreath, drawCelShadedShape, drawContactShadow, drawCountryRoundel, drawEnvLayer, drawForegroundSilhouette, drawGrounded, drawGroundedShadow, drawImpactBloom, drawInterceptShatter25D, drawLayeredHorizon, drawMastFlag, drawMlrsRig, drawMlrsRocket, drawMountedFlag, drawRimStroke, drawTacticalBallisticMap2D, drawTurretFlag, drawWavingFlag, dust, ease, easeOutBack, explosionLightSpill25D, fillPathWithFlag, fs, getDestroyerRigImages, getDestroyerWeaponWorldPos, getHypersonicWarheadImage, getIfvMuzzleWorldPos, getMlrsLaunchGeometry, getMlrsLauncherImages, getTankMuzzleWorldPos, glowAt, ground, heli, ifv, jet, lerp, lockedSoldierScale, marchBase, missile, mountains, muzzleFlash, officer, parallaxMidground25D, poly, posterDoc, renderArtilleryOrBarrageScene, resolveAttackerDefender, resolveCountryHardware, ring, roadBand, rrect, satellite, sea, shadeHex, ship, skyline, soldier, sparks, spawnMaterialDebris, springWave, styleInk, styleLwScale, styleTheme, sub, tank, truck, warBase, withAlpha,
};

const PASS3: Record<string, (s: S) => void> = {
  // ─── MW4 Silhouette Cinema Pack (modular: ./scenes/mw4SilhouetteCinema.ts) ───
  AERIAL_SQUARE_SCALE: (s) => MW4_SILHOUETTE_SCENES.AERIAL_SQUARE_SCALE(s),
  MOTORCADE_STREET_TRACK: (s) => MW4_SILHOUETTE_SCENES.MOTORCADE_STREET_TRACK(s),
  GENERALS_BALCONY_SYMMETRY: (s) => MW4_SILHOUETTE_SCENES.GENERALS_BALCONY_SYMMETRY(s),
  PODIUM_SILHOUETTE_CLOSEUP: (s) => MW4_SILHOUETTE_SCENES.PODIUM_SILHOUETTE_CLOSEUP(s),
  OTS_SQUARE_REVEAL: (s) => MW4_SILHOUETTE_SCENES.OTS_SQUARE_REVEAL(s),
  // ─── Historical, Cyberpunk, Orbital & Cold War Packs (16 scenes) ───
  ...WW2_THEATER_SCENES,
  ...CYBERPUNK_FRONTLINE_SCENES,
  ...ORBITAL_SUBSEA_SCENES,
  ...COLD_WAR_THEATER_SCENES,
  // ─── Modular PASS3 Domain Packs (6 modules, 108 drawers) ───
  ...createAirOrbitalDrawers(PASS3_HELPERS),
  ...createNavalDrawers(PASS3_HELPERS),
  ...createArmorDrawers(PASS3_HELPERS),
  ...createUrbanSpecOpsDrawers(PASS3_HELPERS),
  ...createCyberEconomyDrawers(PASS3_HELPERS),
  ...createAftermathDrawers(PASS3_HELPERS),
  ...createExpansion200Drawers(PASS3_HELPERS),
  ...createExpansion150Drawers(PASS3_HELPERS),
  ...createVoxMapDrawers(PASS3_HELPERS),
};

function marchBase(s: S, horizon: number) {
  const { c, p, t, stylePreset } = s;
  if (stylePreset === 'BLOOD_DRAGON_NEON' || stylePreset === 'FLIR_RECON') {
    backdrop(s, 0.62);
    clouds(s, 330, 5, 0.18);
    mountains(s, horizon, shadeHex(LIGHTS[p.light].ground, -0.22), 235, 2.4, true);
    ground(s, horizon, 0.03);
  } else {
    drawLayeredHorizon(c, horizon, SCENE_W, SCENE_H, t, {
      skyTop: '#070D17',
      skyMid: '#132033',
      horizonGlow: '#2A3C52',
      groundTop: '#1A232D',
      groundBottom: '#0A0F16',
      ridgeFar: '#162130',
      ridgeMid: '#101822',
      accentColor: '#F5C542',
      accentAlpha: 0.09,
      ridgeAmplitude: 185,
      seed: 2.4,
    });
    clouds(s, 330, 5, 0.14);
  }
  roadBand(s, 1180, 380);
  c.fillStyle = 'rgba(0,0,0,0.08)';
  c.fillRect(0, horizon, SCENE_W, 38);
}

function borderBase(s: S) {
  const { c, t, stylePreset } = s;
  if (stylePreset === 'BLOOD_DRAGON_NEON' || stylePreset === 'FLIR_RECON') {
    backdrop(s, 0.62);
    clouds(s, 350, 4, 0.16);
    mountains(s, 1080, '#4f5a6b', 265, 3.8, true);
    ground(s, 1080, 0.05);
  } else {
    drawLayeredHorizon(c, 1080, SCENE_W, SCENE_H, t, {
      skyTop: '#070D17',
      skyMid: '#121E30',
      horizonGlow: '#263950',
      groundTop: '#1A2430',
      groundBottom: '#0A1018',
      ridgeFar: '#15202E',
      ridgeMid: '#0F1722',
      accentColor: '#F5C542',
      accentAlpha: 0.09,
      ridgeAmplitude: 205,
      seed: 3.8,
    });
    clouds(s, 350, 4, 0.12);
  }
  c.strokeStyle = 'rgba(245, 197, 66, 0.78)';
  c.lineWidth = 6;
  c.setLineDash([30, 22]);
  c.lineDashOffset = -t * 22;
  c.beginPath();
  c.moveTo(CX, 1080);
  c.lineTo(CX, 1680);
  c.stroke();
  c.setLineDash([]);
  drawGroundedShadow(c, 84, 1298, 56, 0.54);
  drawGroundedShadow(c, 996, 1298, 56, 0.54);
  drawMountedFlag(c, s.b, 84, 1295, 56, t, { mount: 'pole', staffHeight: 330, side: 'blue' });
  drawMountedFlag(c, s.r, 996, 1295, 56, t, { mount: 'pole', staffHeight: 330, flip: true, side: 'red' });
}

function warBase(s: S) {
  const { c, t, stylePreset } = s;
  const b = styleTheme(s, s.b);
  const isNeon = stylePreset === 'BLOOD_DRAGON_NEON';
  const isWarDoc = stylePreset === 'WAR_DOC_MUTED';
  const isFlir = stylePreset === 'FLIR_RECON';
  // Deep bunker shell
  c.fillStyle = isNeon ? '#0b0320' : isFlir ? '#04070b' : '#090d14';
  c.fillRect(0, 0, SCENE_W, SCENE_H);

  // Command room back wall
  const wallG = c.createLinearGradient(0, 260, 0, 1520);
  if (isNeon) {
    wallG.addColorStop(0, '#1e0a42');
    wallG.addColorStop(0.58, '#12052c');
    wallG.addColorStop(1, '#090218');
  } else if (isFlir) {
    wallG.addColorStop(0, '#0e1520');
    wallG.addColorStop(0.58, '#080d14');
    wallG.addColorStop(1, '#04060a');
  } else if (isWarDoc) {
    wallG.addColorStop(0, '#252b34');
    wallG.addColorStop(0.58, '#1a1f26');
    wallG.addColorStop(1, '#101318');
  } else {
    wallG.addColorStop(0, '#1a2333');
    wallG.addColorStop(0.58, '#111824');
    wallG.addColorStop(1, '#090c12');
  }
  c.fillStyle = wallG;
  c.fillRect(52, 260, SCENE_W - 104, 1260);

  // Wall paneling grid & deep cel-shaded 2-tone bevels
  for (let i = 0; i < 4; i++) {
    const px = 76 + i * 238;
    rrect(c, px, 315, 214, 460, 4, isNeon ? '#160934' : isFlir ? '#0b1017' : '#161f2e', 3);
    // Hard-edge recessed inner top-left shadow & bottom-right catchlight bevel
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.fillRect(px + 6, 321, 202, 12);
    c.fillRect(px + 6, 321, 10, 448);
    c.strokeStyle = isNeon ? 'rgba(0,245,255,0.28)' : isFlir ? 'rgba(255,176,32,0.18)' : 'rgba(180,205,240,0.16)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(px + 12, 767);
    c.lineTo(px + 206, 767);
    c.lineTo(px + 206, 327);
    c.stroke();
    c.strokeStyle = isNeon ? 'rgba(0,245,255,0.18)' : isFlir ? 'rgba(255,176,32,0.12)' : 'rgba(180,205,240,0.08)';
    c.strokeRect(px + 12, 327, 190, 434);
  }

  // Lower wainscot paneling + chair rail + glowing command console rim bounce
  c.fillStyle = isNeon ? '#12052c' : isFlir ? '#070b11' : '#1c1511';
  c.fillRect(52, 795, SCENE_W - 104, 340);
  for (let i = 0; i < 6; i++) {
    const wx = 72 + i * 158;
    rrect(c, wx, 818, 142, 240, 3, isNeon ? '#1a0a3c' : isFlir ? '#0d131c' : '#241a14', 2.8);
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.fillRect(wx + 5, 822, 132, 9);
    c.strokeStyle = isNeon ? 'rgba(255,42,133,0.22)' : 'rgba(215,175,120,0.15)';
    c.lineWidth = 1.6;
    c.strokeRect(wx + 8, 828, 126, 222);
  }
  c.fillStyle = isNeon ? '#00f5ff' : isFlir ? '#334155' : '#364152';
  c.fillRect(52, 788, SCENE_W - 104, isNeon ? 5 : 12);
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fillRect(52, 788, SCENE_W - 104, 3);

  // Subtle single-nation illuminated command accent strip on top wall
  c.fillStyle = withAlpha(b.primary, 0.35);
  c.fillRect(360, 290, 360, 6);
  glowAt(c, CX, 294, 210, b.highlight, 0.22);

  // Overhead spotlight fixture bar & volumetric additive spotlight cones
  rrect(c, 220, 264, 640, 20, 6, isNeon ? '#261447' : '#1c222d', 3);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const sx of [320, CX, 760]) {
    c.fillStyle = isNeon ? '#00f5ff' : isFlir ? '#fef08a' : '#fff1cc';
    c.beginPath();
    c.ellipse(sx, 284, 24, 6, 0, 0, Math.PI * 2);
    c.fill();
    const beamG = c.createLinearGradient(sx, 284, sx, 1140);
    beamG.addColorStop(
      0,
      isNeon ? 'rgba(0,245,255,0.22)' : isFlir ? 'rgba(255,176,32,0.18)' : 'rgba(255,232,185,0.2)',
    );
    beamG.addColorStop(0.55, isNeon ? 'rgba(255,42,133,0.09)' : 'rgba(180,210,255,0.07)');
    beamG.addColorStop(1, 'rgba(180,210,255,0)');
    c.fillStyle = beamG;
    c.beginPath();
    c.moveTo(sx - 24, 284);
    c.lineTo(sx + 24, 284);
    c.lineTo(sx + 225, 1140);
    c.lineTo(sx - 225, 1140);
    c.closePath();
    c.fill();
  }
  c.restore();

  // ONE nation's command room: faction b flag ONLY (with grounded shadow)
  c.fillStyle = 'rgba(0,0,0,0.48)';
  c.beginPath();
  c.ellipse(152, 956, 52, 13, 0, 0, Math.PI * 2);
  c.fill();
  drawMountedFlag(c, s.b, 152, 952, 62, t, { mount: 'pole', staffHeight: 345, side: 'blue' });

  // Ambient floating dust motes drifting through the overhead spotlight cones
  for (let i = 0; i < 24; i++) {
    const mx = 180 + ((i * 173 + t * (9 + (i % 4) * 3)) % 720);
    const my = 340 + ((i * 97 + Math.sin(t * 0.9 + i) * 28) % 690);
    const ma = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.1 + i * 1.3));
    c.fillStyle = isNeon ? `rgba(0,245,255,${ma})` : isFlir ? `rgba(255,176,32,${ma})` : `rgba(255,238,200,${ma})`;
    c.beginPath();
    c.arc(mx, my, 1.4 + (i % 3) * 0.9, 0, Math.PI * 2);
    c.fill();
  }
}
